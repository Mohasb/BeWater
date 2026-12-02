/* Lectura de un artículo */
import { Component, computed, effect, inject, input, resource } from '@angular/core';
import { Title } from '@angular/platform-browser';
import { RouterLink } from '@angular/router';
import { AdminService } from '../core/admin.service';
import { ContentService } from '../core/content.service';
import { ProfilesService } from '../core/profiles.service';
import { SocialService } from '../core/social.service';
import { UiService } from '../core/ui.service';
import { fmtDate } from '../core/utils';
import { Cover, Empty, Icon, MarkdownPipe, SportTag, UserLine } from '../shared/ui';

@Component({
  selector: 'app-article',
  imports: [RouterLink, Cover, Empty, Icon, MarkdownPipe, SportTag, UserLine],
  template: `
    @if (res.isLoading()) { <div class="loading-box"><span class="spinner"></span></div> }
    @else if (art(); as a) {
      <article class="article narrow">
        <a class="btn btn-ghost btn-sm back" routerLink="/articulos"><app-icon name="back" [size]="16" /> Artículos</a>
        <app-cover [url]="a.cover_url" [sport]="a.sport" [title]="a.title" />
        <header class="article-head">
          <div class="row wrap">@if (a.sport !== 'general') { <app-sport-tag [sport]="a.sport" /> }
            @for (t of a.tags; track t) { <a class="tag" routerLink="/buscar" [queryParams]="{ q: '#' + t }">#{{ t }}</a> }</div>
          <h1>{{ a.title }}</h1>
          @if (a.subtitle) { <p class="lead">{{ a.subtitle }}</p> }
          <p class="small muted">{{ date(a.created_at) }} · {{ a.read_min }} min de lectura
            @if (!a.published) { · <b class="warn">Borrador (solo lo ves tú)</b> }</p>
          @if (author(); as au) { <app-user-line [profile]="au" sub="Autor" /> }
        </header>
        <div class="prose" [innerHTML]="a.body | md"></div>
        <footer class="article-foot row between">
          <button class="btn btn-ghost" (click)="share()"><app-icon name="share" [size]="16" /> Compartir</button>
          @if (admin.isAdmin()) { <a class="btn btn-ghost" routerLink="/admin" [queryParams]="{ tab: 'articulos', q: a.slug }"><app-icon name="edit" [size]="16" /> Editar</a> }
        </footer>
        @if (related().length) {
          <h3 class="mt">Sigue leyendo</h3>
          <div class="related">
            @for (r of related(); track r.id) { <a class="card related-card" [routerLink]="['/articulo', r.slug]"><b>{{ r.title }}</b><small class="muted">{{ r.read_min }} min</small></a> }
          </div>
        }
      </article>
    } @else { <app-empty icon="🤷" title="Artículo no encontrado"><a class="btn btn-primary" routerLink="/articulos">Ver artículos</a></app-empty> }`
})
export class ArticlePage {
  readonly slug = input<string>('');
  private content = inject(ContentService);
  private profiles = inject(ProfilesService);
  private social = inject(SocialService);
  private ui = inject(UiService);
  private title = inject(Title);
  protected admin = inject(AdminService);

  protected res = resource({
    params: () => this.slug(),
    loader: async ({ params }) => {
      const a = await this.content.article(params);
      if (a?.author_id) await this.profiles.load([a.author_id]);
      return a;
    }
  });
  protected art = computed(() => this.res.value() ?? null);
  protected author = computed(() => this.profiles.get(this.art()?.author_id));
  protected related = computed(() => {
    const a = this.art();
    if (!a) return [];
    return this.content.articleList().filter(x => x.id !== a.id && (x.sport === a.sport || x.tags.some(t => a.tags.includes(t)))).slice(0, 4);
  });

  constructor() {
    effect(() => {
      const a = this.art();
      if (a) {
        this.title.setTitle(`${a.title} · Be Water`);
        if (a.sport !== 'general') this.social.trackInterest(a.sport, 1);
        window.scrollTo({ top: 0 });
      }
    });
  }
  protected date = (iso: string) => fmtDate(iso);
  share() { const a = this.art(); if (a) this.ui.share(a.title, `/articulo/${a.slug}`, a.subtitle); }
}
