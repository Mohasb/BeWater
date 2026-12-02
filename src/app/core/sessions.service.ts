/*
 * Diario de sesiones + "la app aprende de ti".
 * `learned` es un computed: cada vez que cambian tus sesiones recalcula, por
 * deporte, tus condiciones ideales (ver learnProfile en scoring.ts). Esos
 * perfiles personalizan la previsión y se copian a tus avisos para que el
 * servidor de notificaciones puntúe igual que la web.
 */
import { Injectable, computed, inject, signal } from '@angular/core';
import { AuthService } from './auth.service';
import { Db, Filter, eq } from './db/db';
import { MediaService } from './media.service';
import { Session, SportId } from './models';
import { LearnedProfile, SPORTS, learnProfile } from './scoring';

@Injectable({ providedIn: 'root' })
export class SessionsService {
  private db = inject(Db);
  private auth = inject(AuthService);
  private media = inject(MediaService);

  /** Mis sesiones (más recientes primero) */
  readonly mine = signal<Session[]>([]);
  readonly loaded = signal(false);
  private loadedFor: string | null = null;

  async loadMine(force = false) {
    const uid = this.auth.uid();
    if (!uid) { this.mine.set([]); this.loaded.set(true); this.loadedFor = null; return; }
    if (!force && this.loadedFor === uid) return;
    this.loadedFor = uid;
    const rows = await this.db.select<Session>('sessions', { where: [eq('user_id', uid)], order: [{ col: 'date' }, { col: 'start_time' }], limit: 2000 });
    this.mine.set(rows);
    this.loaded.set(true);
  }

  /** Perfiles aprendidos por deporte */
  readonly learned = computed<Partial<Record<SportId, LearnedProfile>>>(() => {
    const samples = this.mine().map(s => ({ sport: s.sport, rating: s.rating, cond: s.cond || {}, orientation: s.orientation }));
    const out: Partial<Record<SportId, LearnedProfile>> = {};
    for (const sp of SPORTS) { const p = learnProfile(samples, sp.id); if (p) out[sp.id] = p; }
    return out;
  });

  /** Sesiones de un usuario (las que RLS te deje ver) */
  byUser(userId: string, limit = 100) {
    return this.db.select<Session>('sessions', { where: [eq('user_id', userId)], order: [{ col: 'date' }], limit });
  }
  get(id: string) { return this.db.one<Session>('sessions', [eq('id', id)]); }

  /** Sesiones recientes públicas (ranking, spot) */
  recent(where: Filter[] = [], limit = 500) {
    return this.db.select<Session>('sessions', { where: [eq('visibility', 'public'), ...where], order: [{ col: 'date' }], limit });
  }

  async save(s: Partial<Session>): Promise<Session> {
    const uid = this.auth.uid();
    if (!uid) throw new Error('Inicia sesión');
    let row: Session;
    if (s.id) { [row] = await this.db.update<Session>('sessions', [eq('id', s.id)], s); }
    else { [row] = await this.db.insert<Session>('sessions', { ...s, user_id: uid }); }
    row ??= s as Session;
    this.mine.update(l => [row, ...l.filter(x => x.id !== row.id)].sort((a, b) => (b.date + b.start_time).localeCompare(a.date + a.start_time)));
    return row;
  }

  async remove(s: Session) {
    await this.db.remove('sessions', [eq('id', s.id)]);
    await this.media.remove(s.photos);
    this.mine.update(l => l.filter(x => x.id !== s.id));
  }
}

/** Horas de agua de una sesión */
export function sessionHours(s: Pick<Session, 'start_time' | 'end_time'>): number {
  const toMin = (t: string) => { const [h, m] = (t || '0:0').split(':').map(Number); return h * 60 + (m || 0); };
  const d = toMin(s.end_time) - toMin(s.start_time);
  return d > 0 ? d / 60 : 1.5;
}
