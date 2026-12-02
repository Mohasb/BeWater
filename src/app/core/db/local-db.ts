/*
 * Backend LOCAL (modo demo): imita la base de datos en el navegador.
 *  - Tablas en localStorage (JSON), imágenes en IndexedDB (URLs "idb:<ruta>").
 *  - Emula los triggers de Supabase: contadores de "me gusta"/comentarios y
 *    notificaciones.
 * Sirve para probar la web entera sin configurar nada. Cada navegador tiene
 * sus propios datos y no se comparten con nadie.
 */
import { Db, Filter, Query, Val } from './db';

const KEY = (t: string) => 'bw:db:' + t;
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Row = Record<string, any>;

const uuid = () => (crypto.randomUUID ? crypto.randomUUID() : 'x' + Date.now().toString(36) + Math.random().toString(36).slice(2));

/** Columnas con valor por defecto en cada tabla (como en setup.sql) */
const DEFAULTS: Record<string, () => Row> = {
  posts: () => ({ likes_count: 0, comments_count: 0, hidden: false, pinned: false, photos: [] }),
  notifications: () => ({ read: false }),
  messages: () => ({ read: false }),
  spots: () => ({ approved: false, sports: [] }),
  reports: () => ({ status: 'abierta' }),
  articles: () => ({ published: false, featured: false, tags: [] }),
  alerts: () => ({ active: true }),
  profiles: () => ({ verified: false, prefs: {}, sports: [], bio: '', location: '', instagram: '', website: '', avatar_url: null, level: '' })
};
const NO_ID = new Set(['likes', 'follows', 'saves', 'event_attendees', 'blocked', 'push_subscriptions', 'user_prefs', 'admins']);

function like(v: unknown, pattern: string) {
  const re = new RegExp('^' + pattern.toLowerCase().replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/%/g, '.*').replace(/_/g, '.') + '$', 's');
  return re.test(String(v ?? '').toLowerCase());
}
function match(r: Row, f: Filter): boolean {
  switch (f[0]) {
    case 'eq': return r[f[1]] === f[2] || (r[f[1]] == null && f[2] == null);
    case 'neq': return r[f[1]] !== f[2];
    case 'gt': return r[f[1]] > (f[2] as Val & number);
    case 'gte': return r[f[1]] >= (f[2] as Val & number);
    case 'lt': return r[f[1]] < (f[2] as Val & number);
    case 'lte': return r[f[1]] <= (f[2] as Val & number);
    case 'in': return f[2].includes(r[f[1]]);
    case 'ilike': return like(r[f[1]], f[2]);
    case 'contains': return Array.isArray(r[f[1]]) && f[2].every(v => r[f[1]].includes(v));
    case 'overlaps': return Array.isArray(r[f[1]]) && f[2].some(v => r[f[1]].includes(v));
    case 'is': return f[2] === null ? r[f[1]] == null : r[f[1]] === f[2];
    case 'or': return f[1].some(x => match(r, x));
  }
}
const matchAll = (r: Row, where: Filter[] = []) => where.every(f => match(r, f));

export class LocalDb extends Db {
  readonly kind = 'local' as const;
  /** usuario con sesión (lo pone AuthService): actor de los "triggers" */
  uid: string | null = null;

  read(table: string): Row[] {
    try { return JSON.parse(localStorage.getItem(KEY(table)) || '[]'); } catch { return []; }
  }
  write(table: string, rows: Row[]) {
    try { localStorage.setItem(KEY(table), JSON.stringify(rows)); }
    catch { throw new Error('El almacenamiento del navegador está lleno (modo demo local)'); }
  }

  async select<T>(table: string, q: Query = {}): Promise<T[]> {
    let rows = this.read(table).filter(r => matchAll(r, q.where));
    for (const o of [...(q.order || [])].reverse()) {
      rows = [...rows].sort((a, b) => {
        const x = a[o.col], y = b[o.col];
        const c = x == null ? -1 : y == null ? 1 : x < y ? -1 : x > y ? 1 : 0;
        return o.asc ? c : -c;
      });
    }
    // Primero los fijados si se ordena por fecha en publicaciones (como en la nube con order pinned)
    const off = q.offset || 0;
    if (q.limit != null) rows = rows.slice(off, off + q.limit);
    return structuredClone(rows) as T[];
  }

  async count(table: string, where: Filter[] = []) { return this.read(table).filter(r => matchAll(r, where)).length; }

  async insert<T>(table: string, input: Partial<T> | Partial<T>[]): Promise<T[]> {
    const rows = this.read(table);
    const now = new Date().toISOString();
    const added = (Array.isArray(input) ? input : [input]).map(r => ({
      ...(NO_ID.has(table) ? {} : { id: uuid() }), created_at: now, ...(DEFAULTS[table]?.() || {}), ...(r as Row)
    }));
    this.write(table, [...rows, ...added]);
    for (const r of added) this.afterInsert(table, r);
    return structuredClone(added) as T[];
  }

  async update<T>(table: string, where: Filter[], patch: Partial<T>): Promise<T[]> {
    const out: Row[] = [];
    const rows = this.read(table).map(r => { if (!matchAll(r, where)) return r; const n = { ...r, ...(patch as Row) }; out.push(n); return n; });
    this.write(table, rows);
    return structuredClone(out) as T[];
  }

  async upsert<T>(table: string, input: Partial<T> | Partial<T>[], onConflict = 'id'): Promise<T[]> {
    const keys = onConflict.split(',').map(s => s.trim());
    const out: T[] = [];
    for (const r of Array.isArray(input) ? input : [input]) {
      const where = keys.filter(k => (r as Row)[k] != null).map(k => ['eq', k, (r as Row)[k]] as Filter);
      const exists = where.length === keys.length && (await this.count(table, where)) > 0;
      out.push(...(exists ? await this.update<T>(table, where, r) : await this.insert<T>(table, r)));
    }
    return out;
  }

  async remove(table: string, where: Filter[]): Promise<void> {
    if (!where.length) throw new Error('remove sin filtro');
    const all = this.read(table);
    const gone = all.filter(r => matchAll(r, where));
    this.write(table, all.filter(r => !matchAll(r, where)));
    for (const r of gone) this.afterDelete(table, r);
  }

  /* ---------- "Triggers" ---------- */
  private bump(table: string, id: string, col: string, d: number) {
    this.write(table, this.read(table).map(r => (r['id'] === id ? { ...r, [col]: Math.max(0, (r[col] || 0) + d) } : r)));
  }
  private notify(user_id: string, type: string, text: string, post_id: string | null = null, link: string | null = null) {
    if (!user_id || user_id === this.uid) return;
    const rows = this.read('notifications');
    rows.push({ id: uuid(), user_id, actor_id: this.uid, type, post_id, text, link, read: false, created_at: new Date().toISOString() });
    this.write('notifications', rows);
  }
  private afterInsert(table: string, r: Row) {
    const post = (id: string) => this.read('posts').find(p => p['id'] === id);
    if (table === 'likes') { this.bump('posts', r['post_id'], 'likes_count', 1); const p = post(r['post_id']); if (p) this.notify(p['user_id'], 'like', 'le ha gustado tu publicación', p['id']); }
    if (table === 'comments') { this.bump('posts', r['post_id'], 'comments_count', 1); const p = post(r['post_id']); if (p) this.notify(p['user_id'], 'comment', 'ha comentado: ' + String(r['text']).slice(0, 80), p['id']); }
    if (table === 'follows') this.notify(r['following_id'], 'follow', 'ha empezado a seguirte');
    if (table === 'event_attendees') {
      const ev = this.read('events').find(e => e['id'] === r['event_id']);
      if (ev) this.notify(ev['user_id'], 'event', 'se apunta a tu quedada «' + ev['title'] + '»', null, '/comunidad?tab=quedadas');
    }
  }
  private afterDelete(table: string, r: Row) {
    if (table === 'likes') this.bump('posts', r['post_id'], 'likes_count', -1);
    if (table === 'comments') this.bump('posts', r['post_id'], 'comments_count', -1);
    if (table === 'posts') { this.write('comments', this.read('comments').filter(c => c['post_id'] !== r['id'])); this.write('likes', this.read('likes').filter(c => c['post_id'] !== r['id'])); }
  }

  /* ---------- Funciones (equivalentes locales de las RPC de setup.sql) ---------- */
  async rpc<T>(fn: string, args: Record<string, unknown> = {}): Promise<T> {
    const profiles = this.read('profiles');
    const me = profiles.find(p => p['id'] === this.uid);
    const isAdmin = !!me && (me['username'] === 'admin' || this.read('admins').some(a => a['user_id'] === this.uid));
    const needAdmin = () => { if (!isAdmin) throw new Error('Solo administradores'); };
    switch (fn) {
      case 'username_taken':
        return profiles.some(p => String(p['username']).toLowerCase() === String(args['p_username']).toLowerCase()) as T;
      case 'is_admin': return isAdmin as T;
      case 'is_blocked': return this.read('blocked').some(b => b['user_id'] === (args['p_user'] ?? this.uid)) as T;
      case 'track': return undefined as T;
      case 'admin_users': {
        needAdmin();
        const users: Row[] = JSON.parse(localStorage.getItem('bw:local:users') || '[]');
        const blocked = new Set(this.read('blocked').map(b => b['user_id']));
        const posts = this.read('posts'), sessions = this.read('sessions');
        return profiles.map(p => ({
          user_id: p['id'], email: users.find(u => u['id'] === p['id'])?.['email'] || '(demo)', username: p['username'], name: p['name'],
          avatar: p['avatar'], created_at: p['created_at'], last_sign_in_at: null, confirmed: true, blocked: blocked.has(p['id']),
          verified: !!p['verified'], is_admin: p['username'] === 'admin',
          posts: posts.filter(x => x['user_id'] === p['id']).length, sessions: sessions.filter(x => x['user_id'] === p['id']).length
        })) as T;
      }
      case 'admin_set_blocked': {
        needAdmin();
        const b = this.read('blocked').filter(x => x['user_id'] !== args['p_user']);
        if (args['p_blocked']) b.push({ user_id: args['p_user'], reason: args['p_reason'] ?? null, created_at: new Date().toISOString() });
        this.write('blocked', b);
        return undefined as T;
      }
      case 'admin_set_verified':
        needAdmin();
        await this.update('profiles', [['eq', 'id', args['p_user'] as string]], { verified: !!args['p_verified'] });
        return undefined as T;
      case 'delete_my_account':
      case 'admin_delete_user': {
        if (fn === 'admin_delete_user') needAdmin();
        const id = (fn === 'delete_my_account' ? this.uid : args['p_user']) as string;
        if (!id) throw new Error('Inicia sesión');
        for (const [t, c] of [['posts', 'user_id'], ['comments', 'user_id'], ['likes', 'user_id'], ['sessions', 'user_id'], ['follows', 'follower_id'], ['follows', 'following_id'],
          ['events', 'user_id'], ['event_attendees', 'user_id'], ['alerts', 'user_id'], ['notifications', 'user_id'], ['messages', 'from_id'], ['messages', 'to_id'], ['saves', 'user_id'], ['user_prefs', 'user_id'], ['push_subscriptions', 'user_id'], ['profiles', 'id']])
          this.write(t, this.read(t).filter(r => r[c] !== id));
        localStorage.setItem('bw:local:users', JSON.stringify(JSON.parse(localStorage.getItem('bw:local:users') || '[]').filter((u: Row) => u['id'] !== id)));
        return undefined as T;
      }
      case 'admin_broadcast': {
        needAdmin();
        const rows = this.read('notifications');
        for (const p of profiles) rows.push({ id: uuid(), user_id: p['id'], actor_id: null, type: 'system', post_id: null, text: String(args['p_title'] || '') + ': ' + String(args['p_body'] || ''), link: (args['p_link'] as string) || null, read: false, created_at: new Date().toISOString() });
        this.write('notifications', rows);
        return profiles.length as T;
      }
    }
    throw new Error(`Función ${fn} no disponible en modo local`);
  }

  /* ---------- Archivos en IndexedDB ---------- */
  private dbp: Promise<IDBDatabase> | null = null;
  private idb(): Promise<IDBDatabase> {
    this.dbp ??= new Promise((res, rej) => {
      const r = indexedDB.open('bewater-media', 1);
      r.onupgradeneeded = () => r.result.createObjectStore('files');
      r.onsuccess = () => res(r.result);
      r.onerror = () => rej(r.error);
    });
    return this.dbp;
  }
  private async tx<T>(mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest): Promise<T> {
    const db = await this.idb();
    return new Promise((res, rej) => {
      const t = db.transaction('files', mode);
      const req = fn(t.objectStore('files'));
      t.oncomplete = () => res(req.result as T);
      t.onerror = () => rej(t.error);
    });
  }
  async upload(path: string, blob: Blob): Promise<string> {
    await this.tx('readwrite', s => s.put(blob, path));
    return 'idb:' + path;
  }
  async removeFiles(urls: string[]) {
    for (const u of urls) if (u.startsWith('idb:')) await this.tx('readwrite', s => s.delete(u.slice(4))).catch(() => undefined);
  }
  /** Para <img [bwSrc]>: convierte "idb:ruta" en una URL de objeto */
  async resolve(url: string): Promise<string | null> {
    const blob = await this.tx<Blob | undefined>('readonly', s => s.get(url.slice(4))).catch(() => undefined);
    return blob ? URL.createObjectURL(blob) : null;
  }
}
