/* Buscador global: gente, spots, publicaciones (#hashtags) y artículos */
import { Component, computed, effect, inject, input, linkedSignal, resource, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { ContentService } from '../core/content.service';
import { ProfilesService } from '../core/profiles.service';
import { SocialService } from '../core/social.service';
import { SpotsService } from '../core/spots.service';
import { SPORTS } from '../core/scoring';
import { normalize } from '../core/utils';
import { PostCard } from '../shared/post-card';
import { Empty, Icon, UserLine } from '../shared/ui';

type Tab = 'todo' | 'gente' | 'spots' | 'posts' | 'articulos';

@Component({
  selector: 'app-search',
  imports: [FormsModule, RouterLink, PostCard, Empty, Icon, UserLine],
  template: `
    <div class="narrow">
      <form class="search-box big" (ngSubmit)="go()"><app-icon name="search" [size]="20" />
        <input type="search" name="q" [(ngModel)]="text" placeholder="Busca gente, spots, #hashtags, artículos…" aria-label="Buscar" autofocus></form>
      <div class="tabs scroll-x">
        @for (t of tabs; track t.id) { <button [class.active]="tab() === t.id" (click)="tab.set(t.id)">{{ t.label }}</button> }
      </div>

      @if (!q()) {
        <h3>Deportes</h3>
        <div class="chips">@for (s of sports; track s.id) { <a class="chip" [routerLink]="['/deportes', s.id]">{{ s.emoji }} {{ s.name }}</a> }</div>
        <h3 class="mt">Hashtags populares</h3>
        <div class="chips">@for (h of hashtags; track h) { <a class="chip" routerLink="/buscar" [queryParams]="{ q: '#' + h }">#{{ h }}</a> }</div>
      } @else {
        @if (show('gente')) {
          <section><h3>Gente</h3>
            @for (p of people.value() ?? []; track p.id) { <div class="card list-row"><app-user-line [profile]="p" [sub]="'@' + p.username" /></div> }
            @empty { @if (!people.isLoading()) { <p class="muted small">Nadie con ese nombre.</p> } }
          </section>
        }
        @if (show('spots')) {
          <section><h3>Spots</h3>
            @for (s of spotHits(); track s.id) { <a class="card list-row" [routerLink]="['/spot', s.id]"><b>📍 {{ s.name }}</b><small class="muted">{{ s.region }}</small></a> }
            @empty { <p class="muted small">Ningún spot coincide.</p> }
          </section>
        }
        @if (show('articulos')) {
          <section><h3>Artículos</h3>
            @for (a of artHits(); track a.id) { <a class="card list-row" [routerLink]="['/articulo', a.slug]"><b>📚 {{ a.title }}</b><small class="muted">{{ a.subtitle }}</small></a> }
            @empty { <p class="muted small">Ningún artículo coincide.</p> }
          </section>
        }
        @if (show('posts')) {
          <section><h3>Publicaciones</h3>
            @for (p of posts.value() ?? []; track p.id) { <app-post-card [post]="p" /> }
            @empty { @if (posts.isLoading()) { <div class="loading-box"><span class="spinner"></span></div> } @else { <app-empty icon="🔍" title="Sin publicaciones" [text]="'Nadie ha publicado sobre «' + q() + '» todavía.'" /> } }
          </section>
        }
      }
    </div>`
})
export class SearchPage {
  readonly qParam = input<string>('', { alias: 'q' });
  private router = inject(Router);
  private profiles = inject(ProfilesService);
  private social = inject(SocialService);
  private spots = inject(SpotsService);
  private content = inject(ContentService);
  protected sports = SPORTS;
  protected hashtags = ['skimboard', 'surf', 'kitesurf', 'paddlesurf', 'wingfoil', 'snorkel', 'mediterraneo', 'costablanca', 'principiantes', 'material'];
  protected tabs: { id: Tab; label: string }[] = [
    { id: 'todo', label: 'Todo' }, { id: 'gente', label: '👤 Gente' }, { id: 'spots', label: '📍 Spots' }, { id: 'posts', label: '💬 Publicaciones' }, { id: 'articulos', label: '📚 Artículos' }
  ];
  protected tab = signal<Tab>('todo');
  protected q = computed(() => this.qParam().trim());
  protected text = '';

  protected people = resource({
    params: () => (this.show('gente') && this.q() && !this.q().startsWith('#') ? this.q().replace(/^@/, '') : undefined),
    loader: ({ params }) => this.profiles.search(params, 20)
  });
  protected posts = resource({
    params: () => (this.show('posts') && this.q() ? this.q() : undefined),
    loader: ({ params }) => this.social.feed('explorar', null, 0, params)
  });
  protected spotHits = computed(() => (this.q().startsWith('#') ? [] : this.spots.search(this.q(), 10)));
  protected artHits = computed(() => {
    const n = normalize(this.q().replace(/^#/, ''));
    return this.content.articleList().filter(a => normalize(`${a.title} ${a.subtitle} ${a.tags.join(' ')}`).includes(n)).slice(0, 8);
  });

  constructor() {
    this.spots.load();
    effect(() => { this.text = this.q(); });
  }
  protected show(t: Tab) { return this.tab() === 'todo' || this.tab() === t; }
  go() { this.router.navigate(['/buscar'], { queryParams: { q: this.text.trim() || null } }); }
}
