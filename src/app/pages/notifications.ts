/* Notificaciones */
import { Component, OnDestroy, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { InboxService } from '../core/inbox.service';
import { AppNotification } from '../core/models';
import { ProfilesService } from '../core/profiles.service';
import { UiService } from '../core/ui.service';
import { AgoPipe, Avatar, Empty } from '../shared/ui';

const ICON: Record<string, string> = { like: '❤️', comment: '💬', follow: '👋', message: '✉️', alert: '🌊', event: '📅', system: '📣' };

@Component({
  selector: 'app-notifications',
  imports: [RouterLink, Avatar, AgoPipe, Empty],
  template: `
    <div class="narrow">
      <div class="page-head compact"><h1>Notificaciones</h1>
        @if (inbox.notifications().length) { <button class="btn btn-ghost btn-sm" (click)="clear()">Borrar todas</button> }</div>
      <div class="card list-card">
        @for (n of inbox.notifications(); track n.id) {
          <a class="notif" [class.unread]="!n.read" [routerLink]="link(n)">
            <span class="n-av">@if (n.actor_id) { <app-avatar [profile]="profiles.get(n.actor_id)" [size]="42" [badge]="false" /> } @else { <span class="avatar" style="width:42px;height:42px">{{ icon[n.type] }}</span> }
              <span class="n-ico">{{ icon[n.type] }}</span></span>
            <span class="n-txt">@if (n.actor_id) { <b>{{ profiles.get(n.actor_id)?.name || 'Alguien' }}</b> } {{ n.text }}<small class="muted">{{ n.created_at | ago }}</small></span>
          </a>
        } @empty { <app-empty icon="🔔" title="No tienes notificaciones" text="Aquí verás los me gusta, comentarios, seguidores y avisos de olas." /> }
      </div>
    </div>`
})
export class NotificationsPage implements OnDestroy {
  protected inbox = inject(InboxService);
  protected profiles = inject(ProfilesService);
  private ui = inject(UiService);
  protected icon = ICON;
  constructor() { this.inbox.refresh().then(() => setTimeout(() => this.inbox.markAllRead(), 1500)); }
  link(n: AppNotification) {
    if (n.link) return n.link.split('?')[0];
    if (n.post_id) return ['/post', n.post_id];
    if (n.actor_id) { const u = this.profiles.get(n.actor_id); if (u) return ['/u', u.username]; }
    return ['/notificaciones'];
  }
  async clear() {
    if (await this.ui.confirm('¿Borrar todas las notificaciones?', { ok: 'Borrar', danger: true })) this.inbox.clearNotifications().catch(e => this.ui.error(e));
  }
  ngOnDestroy() { this.inbox.markAllRead(); }
}
