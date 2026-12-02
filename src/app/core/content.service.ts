/* Artículos, quedadas (eventos) y anuncios */
import { Injectable, computed, inject, resource, signal } from '@angular/core';
import { AuthService } from './auth.service';
import { Db, eq, inList } from './db/db';
import { Announcement, Article, EventAttendee, EventItem } from './models';
import { ProfilesService } from './profiles.service';

@Injectable({ providedIn: 'root' })
export class ContentService {
  private db = inject(Db);
  private auth = inject(AuthService);
  private profiles = inject(ProfilesService);

  /* ---------- Artículos ---------- */
  private artTick = signal(0);
  readonly articles = resource({
    params: () => ({ t: this.artTick() }),
    loader: () => this.db.select<Article>('articles', { where: [eq('published', true)], order: [{ col: 'featured' }, { col: 'created_at' }], limit: 300 })
      .catch(e => { console.error(e); return [] as Article[]; })
  });
  readonly articleList = computed(() => (this.articles.hasValue() ? this.articles.value() : []));
  refreshArticles() { this.artTick.update(v => v + 1); }

  async article(slugOrId: string): Promise<Article | null> {
    return (await this.db.one<Article>('articles', [eq('slug', slugOrId)])) ?? (/^[0-9a-f-]{36}$/.test(slugOrId) ? await this.db.one<Article>('articles', [eq('id', slugOrId)]) : null);
  }
  allArticles() { return this.db.select<Article>('articles', { order: [{ col: 'created_at' }], limit: 500 }); }
  async saveArticle(a: Partial<Article>): Promise<Article> {
    const row = a.id ? (await this.db.update<Article>('articles', [eq('id', a.id)], a))[0] : (await this.db.insert<Article>('articles', { ...a, author_id: this.auth.uid() }))[0];
    this.refreshArticles();
    return row;
  }
  async deleteArticle(id: string) { await this.db.remove('articles', [eq('id', id)]); this.refreshArticles(); }

  /* ---------- Quedadas ---------- */
  async events(upcomingOnly = true): Promise<EventItem[]> {
    const since = new Date(Date.now() - 3 * 3600_000).toISOString();
    const rows = await this.db.select<EventItem>('events', { where: upcomingOnly ? [['gte', 'starts_at', since]] : [], order: [{ col: 'starts_at', asc: upcomingOnly }], limit: 200 });
    await this.profiles.load(rows.map(r => r.user_id));
    return rows;
  }
  async attendees(eventIds: string[]): Promise<EventAttendee[]> {
    if (!eventIds.length) return [];
    const rows = await this.db.select<EventAttendee>('event_attendees', { where: [inList('event_id', eventIds)], limit: 5000 });
    await this.profiles.load(rows.map(r => r.user_id));
    return rows;
  }
  async createEvent(e: Partial<EventItem>) {
    const uid = this.auth.uid();
    if (!uid) throw new Error('Inicia sesión');
    if (this.auth.blocked()) throw new Error('Tu cuenta está bloqueada');
    const [row] = await this.db.insert<EventItem>('events', { ...e, user_id: uid });
    await this.db.insert('event_attendees', { event_id: row.id, user_id: uid });
    return row;
  }
  async deleteEvent(id: string) { await this.db.remove('events', [eq('id', id)]); }
  async join(eventId: string, on: boolean) {
    const uid = this.auth.uid();
    if (!uid) throw new Error('Inicia sesión para apuntarte');
    if (on) await this.db.insert('event_attendees', { event_id: eventId, user_id: uid });
    else await this.db.remove('event_attendees', [eq('event_id', eventId), eq('user_id', uid)]);
  }

  /* ---------- Anuncios ---------- */
  private annTick = signal(0);
  readonly announcements = resource({
    params: () => ({ t: this.annTick(), u: this.auth.uid() }),
    loader: () => this.db.select<Announcement>('announcements', { order: [{ col: 'created_at' }], limit: 50 }).catch(() => [] as Announcement[])
  });
  readonly activeAnnouncement = computed(() => (this.announcements.hasValue() ? this.announcements.value().find(a => a.active) ?? null : null));
  refreshAnnouncements() { this.annTick.update(v => v + 1); }
}
