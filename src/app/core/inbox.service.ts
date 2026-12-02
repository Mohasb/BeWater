/*
 * Notificaciones (me gusta, comentarios, seguidores, avisos de olas…) y
 * mensajes privados. Se consultan cada `pollMs` y al volver a la pestaña.
 */
import { Injectable, computed, inject, signal } from '@angular/core';
import { APP_CONFIG } from '../config';
import { AuthService } from './auth.service';
import { Db, eq } from './db/db';
import { AppNotification, Message } from './models';
import { ProfilesService } from './profiles.service';

export interface Conversation { userId: string; last: Message; unread: number; }

@Injectable({ providedIn: 'root' })
export class InboxService {
  private db = inject(Db);
  private auth = inject(AuthService);
  private profiles = inject(ProfilesService);

  readonly notifications = signal<AppNotification[]>([]);
  readonly messages = signal<Message[]>([]);
  readonly unreadNotifs = computed(() => this.notifications().filter(n => !n.read).length);
  readonly unreadMessages = computed(() => { const me = this.auth.uid(); return this.messages().filter(m => m.to_id === me && !m.read).length; });
  private timer: ReturnType<typeof setInterval> | null = null;

  start() {
    if (this.timer) return;
    this.refresh();
    this.timer = setInterval(() => { if (document.visibilityState === 'visible') this.refresh(); }, APP_CONFIG.pollMs);
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') this.refresh(); });
  }

  async refresh() {
    const me = this.auth.uid();
    if (!me) { this.notifications.set([]); this.messages.set([]); return; }
    try {
      const [n, m] = await Promise.all([
        this.db.select<AppNotification>('notifications', { where: [eq('user_id', me)], order: [{ col: 'created_at' }], limit: 80 }),
        this.db.select<Message>('messages', { where: [['or', [eq('from_id', me), eq('to_id', me)]]], order: [{ col: 'created_at' }], limit: 500 })
      ]);
      this.notifications.set(n);
      this.messages.set(m);
      await this.profiles.load([...n.map(x => x.actor_id), ...m.map(x => x.from_id), ...m.map(x => x.to_id)]);
    } catch (e) { console.error(e); }
  }

  async markAllRead() {
    const me = this.auth.uid();
    if (!me || !this.unreadNotifs()) return;
    this.notifications.update(l => l.map(n => ({ ...n, read: true })));
    await this.db.update('notifications', [eq('user_id', me), eq('read', false)], { read: true }).catch(() => undefined);
  }
  async clearNotifications() {
    const me = this.auth.uid();
    if (!me) return;
    await this.db.remove('notifications', [eq('user_id', me)]);
    this.notifications.set([]);
  }

  /* ---------- Mensajes ---------- */
  readonly conversations = computed<Conversation[]>(() => {
    const me = this.auth.uid();
    const map = new Map<string, Conversation>();
    for (const m of this.messages()) {
      const other = m.from_id === me ? m.to_id : m.from_id;
      const c = map.get(other) || { userId: other, last: m, unread: 0 };
      if (m.created_at >= c.last.created_at) c.last = m;
      if (m.to_id === me && !m.read) c.unread++;
      map.set(other, c);
    }
    return [...map.values()].sort((a, b) => b.last.created_at.localeCompare(a.last.created_at));
  });

  thread(userId: string) {
    const me = this.auth.uid();
    return this.messages().filter(m => (m.from_id === me && m.to_id === userId) || (m.to_id === me && m.from_id === userId))
      .sort((a, b) => a.created_at.localeCompare(b.created_at));
  }

  async send(to: string, text: string) {
    const me = this.auth.uid();
    if (!me) throw new Error('Inicia sesión');
    if (this.auth.blocked()) throw new Error('Tu cuenta está bloqueada');
    const t = text.trim().slice(0, 2000);
    if (!t) return;
    const [m] = await this.db.insert<Message>('messages', { from_id: me, to_id: to, text: t });
    this.messages.update(l => [m, ...l]);
  }

  async markThreadRead(userId: string) {
    const me = this.auth.uid();
    if (!me || !this.thread(userId).some(m => m.to_id === me && !m.read)) return;
    this.messages.update(l => l.map(m => (m.from_id === userId && m.to_id === me ? { ...m, read: true } : m)));
    await this.db.update('messages', [eq('from_id', userId), eq('to_id', me), eq('read', false)], { read: true }).catch(() => undefined);
  }
}
