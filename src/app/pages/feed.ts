/* Feed: Para ti (personalizado), Siguiendo y Explorar, con filtros por deporte y tipo */
import { Component, computed, effect, inject, input, linkedSignal, signal, untracked } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { AuthService } from '../core/auth.service';
import { Post, PostKind, SportId } from '../core/models';
import { SPORT } from '../core/scoring';
import { FeedMode, SocialService } from '../core/social.service';
import { UiService } from '../core/ui.service';
import { PostCard } from '../shared/post-card';
import { Avatar, Empty, Icon, SportPicker } from '../shared/ui';

const KINDS: { id: PostKind | null; label: string }[] = [
  { id: null, label: 'Todo' }, { id: 'video', label: '🎬 Vídeos' }, { id: 'foto', label: '📸 Fotos' }, { id: 'pregunta', label: '❓ Preguntas' }, { id: 'sesion', label: '📓 Sesiones' }
];

@Component({
  selector: 'app-feed',
  imports: [RouterLink, PostCard, SportPicker, Empty, Icon, Avatar],
  template: `
    <div class="feed-wrap">
      <div class="tabs feed-tabs">
        <button [class.active]="mode() === 'parati'" (click)="setMode('parati')">✨ Para ti</button>
        <button [class.active]="mode() === 'siguiendo'" (click)="setMode('siguiendo')">👥 Siguiendo</button>
        <button [class.active]="mode() === 'explorar'" (click)="setMode('explorar')">🌍 Explorar</button>
      </div>
      <app-sport-picker [value]="sport() ? [sport()!] : []" [allowAll]="true" [scroll]="true" (changed)="setSport($event[0] ?? null)" />
      <div class="chips kind-chips">
        @for (k of kinds; track k.label) { <button class="chip" [class.active]="kind() === k.id" (click)="kind.set(k.id)">{{ k.label }}</button> }
      </div>

      @if (mode() === 'parati' && !sport()) {
        <p class="small muted feed-explain">Tu feed se basa en
          @for (s of interests(); track s) { <span>{{ emoji(s) }}</span> } @empty { <span>lo más reciente</span> }
          y en lo que miras, te gusta y guardas. <a routerLink="/ajustes">Cambiar mis deportes</a></p>
      }

      @if (auth.profile(); as me) {
        <a class="card composer-cta" routerLink="/publicar"><app-avatar [profile]="me" [size]="38" /><span class="muted">¿Qué tal el agua hoy, {{ me.name.split(' ')[0] }}?</span><app-icon name="camera" /></a>
      }

      @for (p of posts(); track p.id) { <app-post-card [post]="p" (removed)="drop($event)" /> }
      @if (loading()) { @for (i of [1, 2]; track i) { <div class="card skeleton" style="height:220px"></div> } }
      @if (!loading() && !posts().length) {
        @if (mode() === 'siguiendo') { <app-empty icon="👥" title="Aún no sigues a nadie" text="Busca gente que haga tus deportes en Comunidad."><a class="btn btn-primary" routerLink="/comunidad">Descubrir gente</a></app-empty> }
        @else { <app-empty icon="🌊" title="No hay publicaciones con estos filtros" text="¡Sé el primero en publicar!"><a class="btn btn-primary" routerLink="/publicar">Publicar</a></app-empty> }
      }
      @if (more() && posts().length && !loading()) { <button class="btn btn-ghost load-more" (click)="load(false)">Cargar más</button> }
    </div>`
})
export class FeedPage {
  readonly deporte = input<string>('');
  readonly tab = input<string>('');
  protected auth = inject(AuthService);
  private social = inject(SocialService);
  private ui = inject(UiService);
  private router = inject(Router);
  protected kinds = KINDS;
  protected mode = linkedSignal<FeedMode>(() => (['parati', 'siguiendo', 'explorar'].includes(this.tab()) ? this.tab() as FeedMode : this.auth.isLoggedIn() ? 'parati' : 'explorar'));
  protected sport = linkedSignal<SportId | null>(() => (this.deporte() in SPORT ? (this.deporte() as SportId) : null));
  protected kind = signal<PostKind | null>(null);
  protected posts = signal<Post[]>([]);
  protected loading = signal(false);
  protected more = signal(true);
  protected interests = computed(() => this.social.topInterests().slice(0, 5));

  constructor() {
    effect(() => { this.mode(); this.sport(); this.kind(); untracked(() => this.load(true)); });
  }

  async load(reset: boolean) {
    this.loading.set(true);
    try {
      const off = reset ? 0 : this.posts().length;
      const rows = await this.social.feed(this.mode(), this.sport(), off, '', this.kind());
      this.posts.set(reset ? rows : [...this.posts(), ...rows.filter(r => !this.posts().some(p => p.id === r.id))]);
      this.more.set(this.mode() !== 'parati' && rows.length >= 20);
    } catch (e) { this.ui.error(e, 'No se pudo cargar el feed'); }
    finally { this.loading.set(false); }
  }
  setMode(m: FeedMode) {
    if (m !== 'explorar' && !this.auth.isLoggedIn()) { this.router.navigate(['/login'], { queryParams: { redirect: '/feed', motivo: 'tener tu feed personalizado' } }); return; }
    this.mode.set(m);
  }
  setSport(s: SportId | null) { this.sport.set(s); this.router.navigate([], { queryParams: { deporte: s }, replaceUrl: true }); }
  drop(id: string) { this.posts.update(l => l.filter(p => p.id !== id)); }
  protected emoji = (s: string) => SPORT[s as SportId]?.emoji ?? '';
}
