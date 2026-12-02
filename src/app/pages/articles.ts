/* Artículos: guías, técnica, seguridad y spots */
import { Component, computed, inject, input, linkedSignal, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { AdminService } from '../core/admin.service';
import { ContentService } from '../core/content.service';
import { SportId } from '../core/models';
import { SPORT } from '../core/scoring';
import { normalize } from '../core/utils';
import { Cover, Empty, Icon, SportPicker, SportTag } from '../shared/ui';

@Component({
  selector: 'app-articles',
  imports: [FormsModule, RouterLink, Cover, Empty, Icon, SportPicker, SportTag],
  template: `
    <div class="page-head"><div><h1>📚 Artículos</h1><p>Guías, técnica, seguridad y los mejores spots.</p></div>
      @if (admin.isAdmin()) { <a class="btn btn-ghost btn-sm" routerLink="/admin" [queryParams]="{ tab: 'articulos' }"><app-icon name="edit" [size]="14" /> Gestionar</a> }</div>
    <div class="search-box"><app-icon name="search" [size]="18" /><input type="search" [ngModel]="qs()" (ngModelChange)="qs.set($event)" placeholder="Buscar artículos…" aria-label="Buscar artículos"></div>
    <app-sport-picker [value]="sport() ? [sport()!] : []" [allowAll]="true" [scroll]="true" (changed)="sport.set($event[0] ?? null)" />

    @if (content.articles.isLoading() && !list().length) { <div class="article-grid">@for (i of [1, 2, 3]; track i) { <div class="card skeleton" style="height:260px"></div> }</div> }
    @else {
      @if (featured(); as f) {
        <a class="article-hero card" [routerLink]="['/articulo', f.slug]">
          <app-cover [url]="f.cover_url" [sport]="f.sport" [title]="f.title" />
          <div class="article-hero-body"><span class="badge">Destacado</span><h2>{{ f.title }}</h2><p class="muted">{{ f.subtitle }}</p>
            <small class="muted">@if (f.sport !== 'general') { <app-sport-tag [sport]="f.sport" /> } {{ f.read_min }} min de lectura</small></div>
        </a>
      }
      <div class="article-grid">
        @for (a of rest(); track a.id) {
          <a class="article-card card" [routerLink]="['/articulo', a.slug]">
            <app-cover [url]="a.cover_url" [sport]="a.sport" [title]="a.title" />
            <div class="article-card-body"><h3>{{ a.title }}</h3><p class="muted small">{{ a.subtitle }}</p>
              <small class="muted">@if (a.sport !== 'general') { <app-sport-tag [sport]="a.sport" /> } {{ a.read_min }} min</small></div>
          </a>
        } @empty { @if (!featured()) { <app-empty icon="📚" title="No hay artículos con estos filtros" /> } }
      </div>
    }`
})
export class ArticlesPage {
  readonly deporte = input<string>('');
  protected content = inject(ContentService);
  protected admin = inject(AdminService);
  protected sport = linkedSignal<SportId | null>(() => (this.deporte() in SPORT ? (this.deporte() as SportId) : null));
  protected qs = signal('');

  protected list = computed(() => {
    const s = this.sport(), q = normalize(this.qs());
    return this.content.articleList().filter(a => (!s || a.sport === s || (a.sport === 'general' && a.tags.includes(s)))
      && (!q || normalize(`${a.title} ${a.subtitle} ${a.tags.join(' ')}`).includes(q)));
  });
  protected featured = computed(() => (this.qs() ? null : this.list().find(a => a.featured) ?? null));
  protected rest = computed(() => this.list().filter(a => a !== this.featured()));
}
