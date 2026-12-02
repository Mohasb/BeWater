/* Caché de perfiles públicos (para pintar autores de publicaciones, comentarios…) */
import { Injectable, inject, signal } from '@angular/core';
import { Db, Filter, eq, inList } from './db/db';
import { Profile, SportId } from './models';

/** Columnas públicas (nunca hace falta más para pintar a otra persona) */
const COLS = 'id,username,name,avatar,avatar_url,bio,sports,level,location,instagram,website,verified,created_at';

@Injectable({ providedIn: 'root' })
export class ProfilesService {
  private db = inject(Db);
  private readonly cache = signal<Record<string, Profile>>({});
  private loading = new Set<string>();

  put(p: Profile) { this.cache.update(c => ({ ...c, [p.id]: p })); }

  /** Perfil desde la caché (reactivo: se actualiza al cargar) */
  get(id: string | null | undefined): Profile | null {
    return id ? this.cache()[id] ?? null : null;
  }

  /** Carga en bloque los perfiles que falten */
  async load(ids: (string | null | undefined)[]) {
    const c = this.cache();
    const missing = [...new Set(ids.filter((x): x is string => !!x && !c[x] && !this.loading.has(x)))];
    if (!missing.length) return;
    missing.forEach(id => this.loading.add(id));
    try {
      for (let i = 0; i < missing.length; i += 100) {
        const rows = await this.db.select<Profile>('profiles', { select: COLS, where: [inList('id', missing.slice(i, i + 100))] });
        this.cache.update(cc => ({ ...cc, ...Object.fromEntries(rows.map(r => [r.id, r])) }));
      }
    } catch (e) { console.error(e); }
    finally { missing.forEach(id => this.loading.delete(id)); }
  }

  async byUsername(username: string): Promise<Profile | null> {
    const p = await this.db.one<Profile>('profiles', [eq('username', username.toLowerCase())]);
    if (p) this.put(p);
    return p;
  }

  async search(q: string, limit = 20): Promise<Profile[]> {
    const t = q.trim().replace(/[%,()]/g, '');
    if (!t) return [];
    const rows = await this.db.select<Profile>('profiles', { select: COLS, where: [['or', [['ilike', 'username', `%${t}%`], ['ilike', 'name', `%${t}%`]]]], limit });
    rows.forEach(r => this.put(r));
    return rows;
  }

  /** Gente que hace tus deportes (para "a quién seguir") */
  async suggested(sports: SportId[], exclude: string[], limit = 12): Promise<Profile[]> {
    const where: Filter[] = sports.length ? [['overlaps', 'sports', sports]] : [];
    const rows = await this.db.select<Profile>('profiles', { select: COLS, where, order: [{ col: 'created_at' }], limit: limit + exclude.length + 10 });
    rows.forEach(r => this.put(r));
    return rows.filter(r => !exclude.includes(r.id)).slice(0, limit);
  }
}
