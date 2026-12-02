/* Perfil público de un usuario */
import { Component, computed, inject, input, resource, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { AdminService } from '../core/admin.service';
import { achievements } from '../core/achievements';
import { AuthService } from '../core/auth.service';
import { Post, Profile, Session } from '../core/models';
import { ProfilesService } from '../core/profiles.service';
import { SPORT } from '../core/scoring';
import { SessionsService } from '../core/sessions.service';
import { SocialService } from '../core/social.service';
import { UiService } from '../core/ui.service';
import { fmtDate } from '../core/utils';
import { PostCard } from '../shared/post-card';
import { Avatar, Empty, Icon, Modal, SportTag, UserLine } from '../shared/ui';

type Tab = 'posts' | 'sesiones' | 'logros';

@Component({
  selector: 'app-user',
  imports: [RouterLink, Avatar, Icon, SportTag, PostCard, Empty, Modal, UserLine],
  template: `
    @if (prof.isLoading()) { <div class="skeleton" style="height:220px"></div> }
    @else if (prof.value(); as u) {
      <section class="card profile-head">
        <app-avatar [profile]="u" [size]="92" />
        <div class="ph-main">
          <h1>{{ u.name }} @if (u.verified) { <span class="verified-inline" title="Cuenta verificada">✓</span> }</h1>
          <p class="muted">&#64;{{ u.username }} @if (u.location) { · 📍 {{ u.location }} } @if (u.level) { · {{ u.level }} }</p>
          @if (u.bio) { <p class="bio">{{ u.bio }}</p> }
          <div class="chips">@for (s of u.sports; track s) { <app-sport-tag [sport]="s" /> }</div>
          <div class="row links">
            @if (u.instagram) { <a [href]="'https://instagram.com/' + u.instagram.replace('@', '')" target="_blank" rel="noopener nofollow">📷 Instagram</a> }
            @if (safeWeb(u.website); as w) { <a [href]="w" target="_blank" rel="noopener nofollow ugc">🔗 Web</a> }
          </div>
        </div>
        <div class="ph-stats">
          <div><b>{{ counts.value()?.posts ?? '·' }}</b><small>publicaciones</small></div>
          <button (click)="showList('followers')"><b>{{ counts.value()?.followers ?? '·' }}</b><small>seguidores</small></button>
          <button (click)="showList('following')"><b>{{ counts.value()?.following ?? '·' }}</b><small>siguiendo</small></button>
          <div><b>{{ counts.value()?.sessions ?? '·' }}</b><small>sesiones</small></div>
        </div>
        <div class="ph-actions">
          @if (isMe()) {
            <a class="btn btn-primary btn-sm" routerLink="/ajustes"><app-icon name="edit" [size]="16" /> Editar perfil</a>
          } @else {
            <button class="btn btn-sm" [class.btn-primary]="!following()" [class.btn-ghost]="following()" (click)="follow()">{{ following() ? 'Siguiendo ✓' : 'Seguir' }}</button>
            <a class="btn btn-ghost btn-sm" [routerLink]="['/mensajes', u.username]"><app-icon name="chat" [size]="16" /> Mensaje</a>
          }
          <button class="btn btn-ghost btn-sm btn-icon" (click)="share()" aria-label="Compartir perfil"><app-icon name="share" [size]="16" /></button>
          @if (!isMe() && auth.isLoggedIn()) { <button class="btn btn-ghost btn-sm btn-icon" (click)="report()" aria-label="Denunciar"><app-icon name="flag" [size]="16" /></button> }
          @if (admin.isAdmin() && !isMe()) { <a class="btn btn-ghost btn-sm" routerLink="/admin" [queryParams]="{ tab: 'usuarios', q: u.username }">🛡️ Moderar</a> }
        </div>
      </section>

      <div class="tabs mt">
        <button [class.active]="tab() === 'posts'" (click)="tab.set('posts')">Publicaciones</button>
        <button [class.active]="tab() === 'sesiones'" (click)="tab.set('sesiones')">Sesiones</button>
        <button [class.active]="tab() === 'logros'" (click)="tab.set('logros')">Logros ({{ doneCount() }})</button>
      </div>

      @switch (tab()) {
        @case ('posts') {
          <div class="narrow-left">
            @for (p of posts(); track p.id) { <app-post-card [post]="p" (removed)="posts.set(posts().filter(x => x.id !== $event))" /> }
            @empty { <app-empty icon="📸" title="Sin publicaciones todavía" /> }
          </div>
        }
        @case ('sesiones') {
          <div class="cards">
            @for (s of sessions.value() ?? []; track s.id) {
              <a class="card session-mini" [routerLink]="['/sesion', s.id]" [style.--c]="sp(s.sport).color">
                <div class="row between"><b>{{ sp(s.sport).emoji }} {{ s.spot_name || 'Sin spot' }}</b><span class="stars">{{ '★'.repeat(s.rating) }}</span></div>
                <small class="muted">{{ date(s.date) }} · {{ s.start_time }}–{{ s.end_time }}</small>
                @if (s.cond.waveH != null || s.cond.wind != null) { <small>🌊 {{ s.cond.waveH ?? '—' }} m · 💨 {{ s.cond.wind ?? '—' }} km/h</small> }
              </a>
            } @empty { <app-empty icon="📓" title="No hay sesiones públicas" /> }
          </div>
        }
        @case ('logros') {
          <div class="ach-grid">
            @for (a of ach(); track a.id) {
              <div class="ach" [class.locked]="!a.done" [title]="a.desc"><span class="a-ico">{{ a.icon }}</span><div><b>{{ a.name }}</b><small class="muted">{{ a.desc }}@if (!a.done && a.progress) { · {{ a.progress }} }</small></div></div>
            }
          </div>
        }
      }
    } @else { <app-empty icon="🤷" title="Este usuario no existe" /> }

    @if (list(); as l) {
      <app-modal [title]="l.title" (closed)="list.set(null)">
        @for (p of l.people; track p.id) { <div class="list-row"><app-user-line [profile]="p" /></div> } @empty { <p class="muted">Nadie todavía.</p> }
      </app-modal>
    }`
})
export class UserPage {
  readonly username = input.required<string>();
  protected auth = inject(AuthService);
  protected admin = inject(AdminService);
  private profiles = inject(ProfilesService);
  private social = inject(SocialService);
  private sess = inject(SessionsService);
  private ui = inject(UiService);
  private router = inject(Router);
  protected tab = signal<Tab>('posts');
  protected posts = signal<Post[]>([]);
  protected list = signal<{ title: string; people: Profile[] } | null>(null);

  protected prof = resource({ params: () => this.username(), loader: ({ params }) => this.profiles.byUsername(params) });
  protected isMe = computed(() => this.prof.value()?.id === this.auth.uid());
  protected following = computed(() => { const u = this.prof.value(); return !!u && this.social.following().has(u.id); });
  protected counts = resource({ params: () => this.prof.value()?.id, loader: ({ params }) => (params ? this.social.counts(params) : Promise.resolve(undefined)) });
  protected sessions = resource({ params: () => this.prof.value()?.id, loader: ({ params }) => (params ? this.sess.byUser(params) : Promise.resolve([] as Session[])) });
  protected ach = computed(() => achievements(this.sessions.value() ?? []));
  protected doneCount = computed(() => this.ach().filter(a => a.done).length);
  private postsRes = resource({ params: () => this.prof.value()?.id, loader: async ({ params }) => { this.posts.set(params ? await this.social.byUser(params) : []); return true; } });

  async follow() {
    const u = this.prof.value();
    if (!u) return;
    if (!this.auth.isLoggedIn()) { this.router.navigate(['/login'], { queryParams: { redirect: '/u/' + u.username, motivo: 'seguir a ' + u.name } }); return; }
    try { await this.social.toggleFollow(u.id); this.counts.reload(); } catch (e) { this.ui.error(e); }
  }
  async showList(kind: 'followers' | 'following') {
    const u = this.prof.value();
    if (!u) return;
    try { this.list.set({ title: kind === 'followers' ? 'Seguidores' : 'Siguiendo', people: await this.social.followList(u.id, kind) }); } catch (e) { this.ui.error(e); }
  }
  share() { const u = this.prof.value(); if (u) this.ui.share(`${u.name} en Be Water`, '/u/' + u.username); }
  async report() {
    const u = this.prof.value();
    const r = await this.ui.prompt('¿Por qué denuncias a este usuario?', { ok: 'Denunciar' });
    if (u && r?.trim()) { try { await this.social.report('user', u.id, r); this.ui.toast('Gracias, lo revisaremos 🙏', 'ok'); } catch (e) { this.ui.error(e); } }
  }
  protected safeWeb = (w: string) => (/^https?:\/\//i.test(w || '') ? w : w ? 'https://' + w : '');
  protected sp = (id: string) => SPORT[id as keyof typeof SPORT] ?? SPORT.surf;
  protected date = (d: string) => fmtDate(d);
}
