/*
 * Administración. La web solo enseña el panel si eres admin, pero la seguridad
 * real está en la base de datos: cada política y función comprueba is_admin()
 * en el servidor (supabase/setup.sql). Los admins solo se dan de alta desde el
 * SQL Editor de Supabase.
 */
import { Injectable, computed, inject, resource } from '@angular/core';
import { isSupabaseConfigured } from '../config';
import { AuthService } from './auth.service';
import { Db, Filter, eq } from './db/db';
import { supabaseClient } from './db/supabase-client';
import { MediaService } from './media.service';
import { Announcement, Comment, Post, Report, Spot } from './models';

export interface AdminUser {
  user_id: string; email: string; username: string | null; name: string | null; avatar: string | null;
  created_at: string; last_sign_in_at: string | null; confirmed: boolean; blocked: boolean; verified: boolean;
  is_admin: boolean; posts: number; sessions: number;
}
export interface Visit {
  id: number; created_at: string; session_id: string; path: string; referrer: string; user_agent: string;
  kind: string; agent: string; device: string; browser: string; os: string; lang: string; tz: string;
  screen: string; country: string | null; username: string | null;
}

@Injectable({ providedIn: 'root' })
export class AdminService {
  private db = inject(Db);
  private auth = inject(AuthService);
  private media = inject(MediaService);

  readonly isAdminRes = resource({
    params: () => ({ u: this.auth.uid() }),
    loader: async ({ params }) => (params.u ? !!(await this.db.rpc<boolean>('is_admin').catch(() => false)) : false)
  });
  readonly isAdmin = computed(() => this.isAdminRes.hasValue() && this.isAdminRes.value() === true);

  async checkAdmin(): Promise<boolean> {
    if (!this.auth.uid()) return false;
    return !!(await this.db.rpc<boolean>('is_admin').catch(() => false));
  }

  /* ---------- Resumen ---------- */
  async stats() {
    const since = new Date(Date.now() - 7 * 86400_000).toISOString();
    const c = (t: string, w: Filter[] = []) => this.db.count(t, w).catch(() => 0);
    const [users, users7, posts, posts7, sessions, comments, events, reports, pendingSpots, subs] = await Promise.all([
      c('profiles'), c('profiles', [['gte', 'created_at', since]]), c('posts'), c('posts', [['gte', 'created_at', since]]),
      c('sessions'), c('comments'), c('events'), c('reports', [eq('status', 'abierta')]), c('spots', [eq('approved', false)]), c('push_subscriptions')
    ]);
    return { users, users7, posts, posts7, sessions, comments, events, reports, pendingSpots, subs };
  }
  /** Fechas de creación (para gráficos de actividad) */
  async createdSince(table: string, days: number, extra = ''): Promise<{ created_at: string; sport?: string }[]> {
    const since = new Date(Date.now() - days * 86400_000).toISOString();
    return this.db.select(table, { select: 'created_at' + extra, where: [['gte', 'created_at', since]], limit: 20000 });
  }

  /* ---------- Usuarios ---------- */
  users() { return this.db.rpc<AdminUser[]>('admin_users'); }
  setBlocked(userId: string, blocked: boolean, reason?: string) { return this.db.rpc('admin_set_blocked', { p_user: userId, p_blocked: blocked, p_reason: reason ?? null }); }
  setVerified(userId: string, verified: boolean) { return this.db.rpc('admin_set_verified', { p_user: userId, p_verified: verified }); }
  async deleteUser(userId: string) {
    const posts = await this.db.select<Post>('posts', { select: 'id,photos', where: [eq('user_id', userId)], limit: 5000 });
    await this.media.remove(posts.flatMap(p => p.photos || []));
    await this.db.rpc('admin_delete_user', { p_user: userId });
  }

  /* ---------- Contenido ---------- */
  posts(q = '', onlyHidden = false) {
    const where: Filter[] = [];
    if (q) where.push(['ilike', 'text', `%${q.replace(/[%,()]/g, '')}%`]);
    if (onlyHidden) where.push(eq('hidden', true));
    return this.db.select<Post>('posts', { where, order: [{ col: 'created_at' }], limit: 200 });
  }
  setPost(id: string, patch: Partial<Post>) { return this.db.update<Post>('posts', [eq('id', id)], patch); }
  async deletePost(p: Post) { await this.db.remove('posts', [eq('id', p.id)]); await this.media.remove(p.photos); }
  comments() { return this.db.select<Comment>('comments', { order: [{ col: 'created_at' }], limit: 200 }); }
  deleteComment(id: string) { return this.db.remove('comments', [eq('id', id)]); }

  /* ---------- Denuncias ---------- */
  reports(status: Report['status'] | null) {
    return this.db.select<Report>('reports', { where: status ? [eq('status', status)] : [], order: [{ col: 'created_at' }], limit: 300 });
  }
  setReport(id: string, status: Report['status']) { return this.db.update('reports', [eq('id', id)], { status }); }

  /* ---------- Spots ---------- */
  allSpots() { return this.db.select<Spot>('spots', { order: [{ col: 'approved', asc: true }, { col: 'created_at' }], limit: 3000 }); }
  createSpot(s: Partial<Spot>) { return this.db.insert<Spot>('spots', { ...s, approved: true, created_by: this.auth.uid() }); }

  /* ---------- Anuncios ---------- */
  createAnnouncement(message: string, level: Announcement['level']) { return this.db.insert('announcements', { message, level, active: true }); }
  setAnnouncement(id: string, active: boolean) { return this.db.update('announcements', [eq('id', id)], { active }); }
  deleteAnnouncement(id: string) { return this.db.remove('announcements', [eq('id', id)]); }

  /* ---------- Notificación a todos ---------- */
  /** Notificación en la web a todos + push a quien lo tenga activado (si la función está desplegada) */
  async broadcast(title: string, body: string, link: string | null): Promise<string> {
    if (isSupabaseConfigured()) {
      const { data, error } = await (await supabaseClient()).functions.invoke('push', { body: { type: 'broadcast', title, body, link } });
      if (!error) return `Enviado: ${data?.notified ?? '?'} notificaciones y ${data?.pushed ?? 0} push`;
    }
    const n = await this.db.rpc<number>('admin_broadcast', { p_title: title, p_body: body, p_link: link });
    return `Notificación creada para ${n} usuarios (sin push: la función "push" no está desplegada)`;
  }

  /* ---------- Analíticas ---------- */
  visits(sinceDays: number) {
    const since = new Date(Date.now() - sinceDays * 86_400_000).toISOString();
    return this.db.select<Visit>('visits', { where: [['gte', 'created_at', since]], order: [{ col: 'created_at' }], limit: 10000 });
  }
  purgeVisits() { return this.db.remove('visits', [['lt', 'created_at', new Date().toISOString()]]); }
}
