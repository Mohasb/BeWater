/*
 * Red social: publicaciones, "me gusta", guardados, comentarios, seguidores y
 * denuncias. El feed "Para ti" se ordena con un algoritmo sencillo y
 * transparente que aprende lo que te gusta:
 *   puntuación = frescura × popularidad × afinidad por deporte × (sigues al autor)
 * La afinidad sale de los deportes de tu perfil + lo que miras, te gusta,
 * comentas y guardas (se recuerda en este dispositivo).
 */
import { Injectable, computed, inject, signal } from '@angular/core';
import { AuthService } from './auth.service';
import { Db, Filter, eq, inList } from './db/db';
import { MediaService } from './media.service';
import { Comment, Follow, Post, PostKind, Profile, ReportTarget, SportId } from './models';
import { ProfilesService } from './profiles.service';

export type FeedMode = 'parati' | 'siguiendo' | 'explorar';
const AFF_KEY = 'bw:affinity';
const PAGE = 20;

export interface NewPost {
  text: string; sport: SportId | null; kind: PostKind; photos: Blob[]; video_url: string | null;
  spot_id: string | null; spot_name: string | null; session_id?: string | null; photoUrls?: string[];
}

@Injectable({ providedIn: 'root' })
export class SocialService {
  private db = inject(Db);
  private auth = inject(AuthService);
  private media = inject(MediaService);
  private profiles = inject(ProfilesService);

  readonly liked = signal<Set<string>>(new Set());
  readonly saved = signal<Set<string>>(new Set());
  readonly following = signal<Set<string>>(new Set());
  private followingFor: string | null = null;

  /* ---------- Afinidad ("aprende lo que te gusta") ---------- */
  private readonly interactions = signal<Record<string, number>>(this.readAff());
  private readAff(): Record<string, number> { try { return JSON.parse(localStorage.getItem(AFF_KEY) || '{}'); } catch { return {}; } }
  /** Suma interés por un deporte (ver un vídeo, dar like, comentar, guardar…) */
  trackInterest(sport: SportId | null | undefined, w = 1) {
    if (!sport) return;
    this.interactions.update(a => {
      const n = { ...a, [sport]: Math.min(200, (a[sport] || 0) + w) };
      try { localStorage.setItem(AFF_KEY, JSON.stringify(n)); } catch { /* sin almacenamiento */ }
      return n;
    });
  }
  /** Peso 0-1 de cada deporte para ti */
  readonly affinity = computed<Record<string, number>>(() => {
    const out: Record<string, number> = {};
    for (const s of this.auth.profile()?.sports || []) out[s] = 6;
    for (const [s, n] of Object.entries(this.interactions())) out[s] = (out[s] || 0) + n;
    const max = Math.max(1, ...Object.values(out));
    for (const k in out) out[k] = out[k] / max;
    return out;
  });
  readonly topInterests = computed(() => Object.entries(this.affinity()).sort((a, b) => b[1] - a[1]).map(([k]) => k as SportId));

  /* ---------- Seguidos ---------- */
  async loadFollowing(force = false) {
    const uid = this.auth.uid();
    if (!uid) { this.following.set(new Set()); this.followingFor = null; return; }
    if (!force && this.followingFor === uid) return;
    this.followingFor = uid;
    const rows = await this.db.select<Follow>('follows', { where: [eq('follower_id', uid)], limit: 5000 });
    this.following.set(new Set(rows.map(r => r.following_id)));
  }

  /* ---------- Feed ---------- */
  async feed(mode: FeedMode, sport: SportId | null, offset = 0, q = '', kind: PostKind | null = null): Promise<Post[]> {
    const base: Filter[] = [eq('hidden', false)];
    if (sport) base.push(eq('sport', sport));
    if (kind) base.push(eq('kind', kind));
    if (q) base.push(['ilike', 'text', `%${q.replace(/[%,()]/g, '')}%`]);
    let rows: Post[];
    if (mode === 'siguiendo') {
      await this.loadFollowing();
      const ids = [...this.following(), this.auth.uid()].filter((x): x is string => !!x);
      if (!ids.length) return [];
      rows = await this.db.select<Post>('posts', { where: [...base, inList('user_id', ids)], order: [{ col: 'created_at' }], limit: PAGE, offset });
    } else if (mode === 'explorar' || q) {
      rows = await this.db.select<Post>('posts', { where: base, order: [{ col: 'created_at' }], limit: PAGE, offset });
    } else {
      // Para ti: candidatos recientes ordenados por relevancia para ti
      await this.loadFollowing();
      if (offset > 0) return [];
      const cand = await this.db.select<Post>('posts', { where: base, order: [{ col: 'created_at' }], limit: 150 });
      rows = this.rank(cand);
    }
    // Publicaciones fijadas por el admin, arriba del todo
    if (offset === 0 && mode !== 'parati') rows = [...rows.filter(p => p.pinned), ...rows.filter(p => !p.pinned)];
    await this.loadMeta(rows);
    return rows;
  }

  private rank(posts: Post[]): Post[] {
    const aff = this.affinity(), fol = this.following(), me = this.auth.uid();
    const hasAff = Object.keys(aff).length > 0;
    const score = (p: Post) => {
      const hours = (Date.now() - new Date(p.created_at).getTime()) / 3600_000;
      const fresh = 1 / Math.pow(1 + hours / 24, 1.2);
      const pop = 1 + Math.log1p(p.likes_count) * 0.45 + Math.log1p(p.comments_count) * 0.35;
      const a = !p.sport ? 0.7 : hasAff ? 0.35 + (aff[p.sport] ?? 0) : 1;
      const social = fol.has(p.user_id) ? 1.7 : p.user_id === me ? 1.1 : 1;
      const media = p.photos?.length || p.video_url ? 1.15 : 1;
      return (p.pinned ? 1000 : 0) + fresh * pop * a * social * media;
    };
    return posts.map(p => [p, score(p)] as const).sort((x, y) => y[1] - x[1]).map(([p]) => p);
  }

  /** Autores, mis "me gusta" y guardados de un bloque de publicaciones */
  async loadMeta(posts: Post[]) {
    const uid = this.auth.uid();
    const ids = posts.map(p => p.id);
    await Promise.all([
      this.profiles.load(posts.map(p => p.user_id)),
      uid && ids.length ? this.db.select<{ post_id: string }>('likes', { where: [eq('user_id', uid), inList('post_id', ids)] })
        .then(r => this.liked.update(s => new Set([...s, ...r.map(x => x.post_id)]))) : null,
      uid && ids.length ? this.db.select<{ post_id: string }>('saves', { where: [eq('user_id', uid), inList('post_id', ids)] })
        .then(r => this.saved.update(s => new Set([...s, ...r.map(x => x.post_id)]))) : null
    ]);
  }

  async post(id: string): Promise<Post | null> {
    const p = await this.db.one<Post>('posts', [eq('id', id)]);
    if (p) await this.loadMeta([p]);
    return p;
  }
  async byUser(userId: string, offset = 0) {
    const rows = await this.db.select<Post>('posts', { where: [eq('user_id', userId)], order: [{ col: 'created_at' }], limit: 30, offset });
    await this.loadMeta(rows);
    return rows;
  }
  async bySpot(spotId: string) {
    const rows = await this.db.select<Post>('posts', { where: [eq('spot_id', spotId), eq('hidden', false)], order: [{ col: 'created_at' }], limit: 30 });
    await this.loadMeta(rows);
    return rows;
  }
  async savedPosts(): Promise<Post[]> {
    const uid = this.auth.uid();
    if (!uid) return [];
    const s = await this.db.select<{ post_id: string }>('saves', { where: [eq('user_id', uid)], order: [{ col: 'created_at' }], limit: 200 });
    if (!s.length) return [];
    const rows = await this.db.select<Post>('posts', { where: [inList('id', s.map(x => x.post_id))] });
    const order = new Map(s.map((x, i) => [x.post_id, i]));
    rows.sort((a, b) => (order.get(a.id) ?? 0) - (order.get(b.id) ?? 0));
    await this.loadMeta(rows);
    return rows;
  }

  /* ---------- Publicar ---------- */
  private requireUser() {
    const uid = this.auth.uid();
    if (!uid) throw new Error('Inicia sesión para participar');
    if (this.auth.blocked()) throw new Error('Tu cuenta está bloqueada: no puedes publicar');
    return uid;
  }

  async create(n: NewPost): Promise<Post> {
    const uid = this.requireUser();
    const photos = [...(n.photoUrls || []), ...(n.photos.length ? await this.media.uploadMany(n.photos) : [])];
    const kind: PostKind = n.kind === 'pregunta' || n.kind === 'sesion' ? n.kind : n.video_url ? 'video' : photos.length ? 'foto' : 'texto';
    const [row] = await this.db.insert<Post>('posts', {
      user_id: uid, text: n.text.trim(), sport: n.sport, kind, photos, video_url: n.video_url || null,
      spot_id: n.spot_id, spot_name: n.spot_name, session_id: n.session_id ?? null
    });
    this.trackInterest(n.sport, 2);
    return row;
  }

  async update(p: Post, patch: Partial<Post>) {
    await this.db.update<Post>('posts', [eq('id', p.id)], patch);
  }

  async remove(p: Post) {
    await this.db.remove('posts', [eq('id', p.id)]);
    await this.media.remove(p.photos);
  }

  /* ---------- Me gusta y guardados ---------- */
  async toggleLike(p: Post) {
    const uid = this.requireUser();
    const on = this.liked().has(p.id);
    this.liked.update(s => { const n = new Set(s); if (on) n.delete(p.id); else n.add(p.id); return n; });
    p.likes_count = Math.max(0, p.likes_count + (on ? -1 : 1));
    try {
      if (on) await this.db.remove('likes', [eq('post_id', p.id), eq('user_id', uid)]);
      else { await this.db.insert('likes', { post_id: p.id, user_id: uid }); this.trackInterest(p.sport, 3); }
    } catch (e) {
      this.liked.update(s => { const n = new Set(s); if (on) n.add(p.id); else n.delete(p.id); return n; });
      p.likes_count += on ? 1 : -1;
      throw e;
    }
  }

  async toggleSave(p: Post) {
    const uid = this.requireUser();
    const on = this.saved().has(p.id);
    this.saved.update(s => { const n = new Set(s); if (on) n.delete(p.id); else n.add(p.id); return n; });
    if (on) await this.db.remove('saves', [eq('post_id', p.id), eq('user_id', uid)]);
    else { await this.db.insert('saves', { post_id: p.id, user_id: uid }); this.trackInterest(p.sport, 3); }
    return !on;
  }

  async likers(postId: string): Promise<Profile[]> {
    const rows = await this.db.select<{ user_id: string }>('likes', { where: [eq('post_id', postId)], limit: 300 });
    await this.profiles.load(rows.map(r => r.user_id));
    return rows.map(r => this.profiles.get(r.user_id)).filter((p): p is Profile => !!p);
  }

  /* ---------- Comentarios ---------- */
  async comments(postId: string): Promise<Comment[]> {
    const rows = await this.db.select<Comment>('comments', { where: [eq('post_id', postId)], order: [{ col: 'created_at', asc: true }], limit: 500 });
    await this.profiles.load(rows.map(r => r.user_id));
    return rows;
  }
  async addComment(p: Post, text: string): Promise<Comment> {
    const uid = this.requireUser();
    const [c] = await this.db.insert<Comment>('comments', { post_id: p.id, user_id: uid, text: text.trim().slice(0, 1000) });
    p.comments_count++;
    this.trackInterest(p.sport, 2);
    return c;
  }
  async removeComment(c: Comment, p?: Post) {
    await this.db.remove('comments', [eq('id', c.id)]);
    if (p) p.comments_count = Math.max(0, p.comments_count - 1);
  }

  /* ---------- Seguir ---------- */
  isFollowing(userId: string) { return this.following().has(userId); }
  async toggleFollow(userId: string) {
    const uid = this.requireUser();
    if (uid === userId) return;
    const on = this.following().has(userId);
    this.following.update(s => { const n = new Set(s); if (on) n.delete(userId); else n.add(userId); return n; });
    if (on) await this.db.remove('follows', [eq('follower_id', uid), eq('following_id', userId)]);
    else await this.db.insert('follows', { follower_id: uid, following_id: userId });
  }
  async counts(userId: string) {
    const [followers, following, posts, sessions] = await Promise.all([
      this.db.count('follows', [eq('following_id', userId)]),
      this.db.count('follows', [eq('follower_id', userId)]),
      this.db.count('posts', [eq('user_id', userId)]),
      this.db.count('sessions', [eq('user_id', userId)])
    ]);
    return { followers, following, posts, sessions };
  }
  async followList(userId: string, kind: 'followers' | 'following'): Promise<Profile[]> {
    const rows = await this.db.select<Follow>('follows', { where: [eq(kind === 'followers' ? 'following_id' : 'follower_id', userId)], limit: 1000 });
    const ids = rows.map(r => (kind === 'followers' ? r.follower_id : r.following_id));
    await this.profiles.load(ids);
    return ids.map(id => this.profiles.get(id)).filter((p): p is Profile => !!p);
  }

  /* ---------- Denuncias ---------- */
  async report(target_type: ReportTarget, target_id: string, reason: string) {
    const uid = this.requireUser();
    await this.db.insert('reports', { reporter_id: uid, target_type, target_id, reason: reason.slice(0, 500) });
  }
}
