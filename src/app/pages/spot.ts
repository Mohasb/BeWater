/* Ficha de spot: info, previsión por deportes, publicaciones y sesiones de la comunidad */
import { DecimalPipe } from '@angular/common';
import { Component, computed, inject, input, resource } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { AuthService } from '../core/auth.service';
import { ConditionsService, byDay, scoreForecast } from '../core/conditions';
import { ProfilesService } from '../core/profiles.service';
import { SPORT } from '../core/scoring';
import { SessionsService } from '../core/sessions.service';
import { SocialService } from '../core/social.service';
import { SpotsService } from '../core/spots.service';
import { UiService } from '../core/ui.service';
import { dayName, dirName, fmtDate } from '../core/utils';
import { WeatherService } from '../core/weather.service';
import { PostCard } from '../shared/post-card';
import { Empty, Icon, ScorePill, SportTag, UserLine } from '../shared/ui';
import { eq } from '../core/db/db';

@Component({
  selector: 'app-spot',
  imports: [DecimalPipe, RouterLink, Icon, ScorePill, SportTag, UserLine, PostCard, Empty],
  template: `
    @if (spot.isLoading()) { <div class="skeleton" style="height:200px"></div> }
    @else if (spot.value(); as s) {
      <section class="spot-hero" [style.--c]="color()">
        <div>
          <p class="eyebrow">{{ s.region }} · {{ diff(s.difficulty) }}</p>
          <h1>{{ s.name }}</h1>
          <div class="chips">@for (x of s.sports; track x) { <app-sport-tag [sport]="x" /> }</div>
        </div>
        <div class="row">
          <button class="btn btn-sm" (click)="useIt()"><app-icon name="wave" [size]="16" /> Ver previsión</button>
          @if (auth.isLoggedIn()) { <button class="btn btn-sm" (click)="fav()">{{ spots.isFav(s.id) ? '★ En mis spots' : '☆ Guardar' }}</button> }
          <a class="btn btn-sm" [routerLink]="['/alertas']" [queryParams]="{ nuevo: 1, spot: s.id }"><app-icon name="bell" [size]="16" /> Aviso</a>
          <button class="btn btn-sm btn-icon" (click)="share()" aria-label="Compartir"><app-icon name="share" [size]="16" /></button>
        </div>
      </section>

      <div class="layout-2 mt">
        <div>
          <div class="card">
            <div class="card-title"><h3>Próximos días</h3>@if (fc.isLoading()) { <span class="spinner sm"></span> }</div>
            @if (table().length) {
              <div class="table-wrap">
                <table class="tbl">
                  <thead><tr><th></th>@for (d of table()[0].days; track d.date) { <th>{{ $index === 0 ? 'Hoy' : dn(d.date) }}</th> }</tr></thead>
                  <tbody>
                    @for (row of table(); track row.id) {
                      <tr><td><b>{{ row.emoji }} {{ row.name }}</b></td>@for (d of row.days; track d.date) { <td><app-score [score]="d.best" /></td> }</tr>
                    }
                  </tbody>
                </table>
              </div>
            } @else if (fc.error()) { <p class="muted">Sin previsión ahora mismo.</p> }
          </div>
          <div class="section-title"><h2>Publicaciones aquí</h2><a class="btn btn-sm btn-primary" routerLink="/publicar" [queryParams]="{ spot: s.id }">Publicar</a></div>
          @for (p of posts.value() ?? []; track p.id) { <app-post-card [post]="p" /> }
          @if (posts.hasValue() && !posts.value().length) { <app-empty icon="📸" title="Nadie ha publicado aún desde aquí" text="¿Has estado? Comparte tus fotos o un vídeo." /> }
        </div>
        <div>
          <div class="card">
            <h3>Sobre el spot</h3>
            <p>{{ s.description || 'Sin descripción todavía.' }}</p>
            <dl class="kv">
              <dt>Orientación</dt><dd>{{ s.orientation != null ? 'Mira al ' + dir(s.orientation) + ' (' + s.orientation + '°)' : 'Desconocida' }}</dd>
              <dt>Terral</dt><dd>{{ s.orientation != null ? 'Viento del ' + dir(s.orientation + 180) : '—' }}</dd>
              <dt>Nivel</dt><dd>{{ diff(s.difficulty) }}</dd>
              <dt>Coordenadas</dt><dd>{{ s.lat | number: '1.4-4' }}, {{ s.lng | number: '1.4-4' }}</dd>
            </dl>
            <div class="row mt">
              <a class="btn btn-ghost btn-sm" [href]="'https://www.google.com/maps/dir/?api=1&destination=' + s.lat + ',' + s.lng" target="_blank" rel="noopener"><app-icon name="external" [size]="16" /> Cómo llegar</a>
              @if (auth.isLoggedIn()) { <button class="btn btn-ghost btn-sm" (click)="report()"><app-icon name="flag" [size]="16" /> Corregir / denunciar</button> }
            </div>
          </div>
          <div class="card">
            <h3>Últimas sesiones aquí</h3>
            @for (x of sessions.value() ?? []; track x.id) {
              <a class="list-row" [routerLink]="['/sesion', x.id]">
                <app-user-line [profile]="profiles.get(x.user_id)" [size]="32" [sub]="sp(x.sport).emoji + ' ' + date(x.date) + ' · ' + '★'.repeat(x.rating)" />
              </a>
            } @empty { <p class="muted small">Aún no hay sesiones registradas aquí.</p> }
            <a class="btn btn-sm btn-primary mt" routerLink="/sesion/nueva" [queryParams]="{ spot: s.id }">Registrar una sesión aquí</a>
          </div>
        </div>
      </div>
    } @else { <app-empty icon="🏝️" title="Spot no encontrado" /> }`
})
export class SpotPage {
  readonly id = input.required<string>();
  protected auth = inject(AuthService);
  protected spots = inject(SpotsService);
  protected profiles = inject(ProfilesService);
  private ui = inject(UiService);
  private wxs = inject(WeatherService);
  private cond = inject(ConditionsService);
  private social = inject(SocialService);
  private sess = inject(SessionsService);
  private router = inject(Router);

  protected spot = resource({ params: () => this.id(), loader: ({ params }) => this.spots.fetch(params) });
  protected color = computed(() => SPORT[this.spot.value()?.sports[0] ?? 'surf']?.color ?? '#0ea5c6');
  protected fc = resource({ params: () => this.spot.value(), loader: ({ params }) => (params ? this.wxs.forecast(params) : Promise.resolve(null)) });
  protected table = computed(() => {
    const f = this.fc.value(), s = this.spot.value();
    if (!f || !s) return [];
    return (s.sports.length ? s.sports : this.cond.mySports()).map(id => ({ ...SPORT[id], days: byDay(scoreForecast(f, id, s.orientation, this.cond.profileFor(id))).slice(0, 7) }));
  });
  protected posts = resource({ params: () => this.id(), loader: ({ params }) => this.social.bySpot(params) });
  protected sessions = resource({
    params: () => this.id(),
    loader: async ({ params }) => { const r = await this.sess.recent([eq('spot_id', params)], 8); await this.profiles.load(r.map(x => x.user_id)); return r; }
  });

  useIt() { const s = this.spot.value(); if (s) { this.spots.setActiveSpot(s); this.router.navigate(['/prevision']); } }
  async fav() { try { await this.spots.toggleFav(this.id()); this.ui.toast(this.spots.isFav(this.id()) ? '⭐ Guardado en tus spots' : 'Quitado de tus spots'); } catch (e) { this.ui.error(e); } }
  share() { this.ui.share(this.spot.value()?.name ?? 'Spot', '/spot/' + this.id()); }
  async report() {
    const r = await this.ui.prompt('¿Qué hay que corregir de este spot? (ubicación, orientación, deportes…)', { ok: 'Enviar' });
    if (r?.trim()) { try { await this.social.report('spot', this.id(), r); this.ui.toast('Gracias, lo revisaremos 🙏', 'ok'); } catch (e) { this.ui.error(e); } }
  }
  protected dir = dirName;
  protected dn = (d: string) => dayName(d);
  protected sp = (id: string) => SPORT[id as keyof typeof SPORT] ?? SPORT.surf;
  protected date = (d: string) => fmtDate(d, { day: 'numeric', month: 'short' });
  protected diff = (d: string) => ({ todos: 'Todos los niveles', intermedio: 'Intermedio', avanzado: 'Avanzado' })[d] ?? d;
}
