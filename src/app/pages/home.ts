/* Inicio: condiciones ahora en tu playa, tus deportes, avisos, feed, quedadas y artículos */
import { Component, computed, inject, resource } from '@angular/core';
import { DecimalPipe } from '@angular/common';
import { RouterLink } from '@angular/router';
import { AlertsService } from '../core/alerts.service';
import { AuthService } from '../core/auth.service';
import { ConditionsService, byDay, scoreForecast } from '../core/conditions';
import { ContentService } from '../core/content.service';
import { SPORT, levelOf, windSide, windSideLabel } from '../core/scoring';
import { SessionsService } from '../core/sessions.service';
import { SocialService } from '../core/social.service';
import { SpotsService } from '../core/spots.service';
import { UiService } from '../core/ui.service';
import { dirName, fmtDate, knots, weather, wetsuit } from '../core/utils';
import { WeatherService } from '../core/weather.service';
import { PostCard } from '../shared/post-card';
import { Cover, DirArrow, Gauge, Icon, ScorePill } from '../shared/ui';

@Component({
  selector: 'app-home',
  imports: [RouterLink, Icon, Gauge, ScorePill, DirArrow, Cover, PostCard, DecimalPipe],
  template: `
    <section class="hero">
      <div class="hero-top">
        <div>
          <p class="eyebrow">Ahora en</p>
          <button class="hero-spot" (click)="ui.locationPickerOpen.set(true)">{{ loc().name }} <app-icon name="edit" [size]="16" /></button>
          @if (!loc().spotId && loc().orientation == null) { <p class="small hero-note">Playa sin orientación conocida: el viento terral no se tiene en cuenta.</p> }
        </div>
        <a class="btn btn-sm hero-btn" routerLink="/prevision">Previsión 7 días <app-icon name="back" [size]="14" class="flip" /></a>
      </div>
      @if (fc.isLoading() && !fc.hasValue()) { <div class="loading-box light"><span class="spinner"></span> Leyendo el mar…</div> }
      @else if (fc.error()) { <p>No se pudo cargar la previsión. <button class="btn btn-sm" (click)="fc.reload()">Reintentar</button></p> }
      @else if (now(); as n) {
        <div class="now-grid">
          <div class="now-item big"><small>🌊 Olas</small><b>{{ n.waveH != null ? (n.waveH | number: '1.1-1') + ' m' : '—' }}</b>
            <span>{{ n.swellPeriod ?? n.wavePeriod | number: '1.0-0' }} s · {{ dir(n.swellDir ?? n.waveDir) }} <app-dir [deg]="n.swellDir ?? n.waveDir" /></span></div>
          <div class="now-item big"><small>💨 Viento</small><b>{{ n.wind | number: '1.0-0' }} km/h</b>
            <span>{{ kn(n.wind) }} kn · {{ dir(n.windDir) }} <app-dir [deg]="n.windDir" /> {{ side() }}</span></div>
          <div class="now-item"><small>💧 Agua</small><b>{{ n.sst != null ? (n.sst | number: '1.0-0') + ' °C' : '—' }}</b><span>{{ suit(n.sst) }}</span></div>
          <div class="now-item"><small>{{ wx(n.code).icon }} Aire</small><b>{{ n.temp | number: '1.0-0' }} °C</b><span>{{ wx(n.code).text }}</span></div>
        </div>
        @if (!fc.value()!.marine) { <p class="small hero-note">⚠️ Sin datos de oleaje en este punto (¿interior?). Elige una playa.</p> }
      }
    </section>

    @if (alerts.hits().length) {
      <section class="card alert-hit">
        <div class="card-title"><h3>🔔 Tus avisos se cumplen</h3><a routerLink="/alertas" class="small">Gestionar</a></div>
        @for (h of alerts.hits().slice(0, 3); track h.alert.id) { <p class="hit-line">{{ describe(h) }}</p> }
      </section>
    }

    <div class="section-title"><h2>Tus deportes ahora</h2><a routerLink="/ajustes" class="small">Cambiar deportes</a></div>
    <div class="sport-cards">
      @for (c of sportCards(); track c.id) {
        <a class="card sport-card" [routerLink]="['/prevision']" [queryParams]="{ deporte: c.id }" [style.--c]="c.color">
          <div class="sc-head"><span class="sc-emoji">{{ c.emoji }}</span><b>{{ c.name }}</b>@if (c.personal) { <span class="tag ok" title="Ajustado a lo que te gusta">⭐ para ti</span> }</div>
          <app-gauge [score]="c.now" [small]="true" [loading]="fc.isLoading() && !fc.hasValue()" />
          <p class="small sc-reason">{{ c.reason }}</p>
          @if (c.next; as nx) { <p class="small"><b>Mejor:</b> {{ nx.label }} <app-score [score]="nx.score" /></p> }
        </a>
      }
    </div>

    @if (auth.isLoggedIn() && learnedCount() === 0) {
      <div class="card learn-teaser mt">
        <div class="row"><span class="big-emoji">🧠</span><div><b>Enséñale a Be Water lo que te gusta</b>
          <p class="small muted">Registra tus sesiones y valóralas. Con 3 sesiones buenas de un deporte, la previsión y los avisos se ajustan a tus condiciones ideales.</p></div></div>
        <div class="row"><a class="btn btn-primary btn-sm" routerLink="/sesion/nueva">Registrar sesión</a><a class="btn btn-ghost btn-sm" routerLink="/alertas">Crear aviso</a></div>
      </div>
    } @else if (!auth.isLoggedIn()) {
      <div class="card learn-teaser mt">
        <div class="row"><span class="big-emoji">🔔</span><div><b>Que te avise cuando haya olas (o viento) de verdad</b>
          <p class="small muted">Crea tu cuenta gratis: registra sesiones, la app aprende tus condiciones ideales y te manda una notificación cuando se repitan.</p></div></div>
        <a class="btn btn-accent btn-sm" routerLink="/login">Crear cuenta gratis</a>
      </div>
    }

    <div class="layout-2 mt">
      <div>
        <div class="section-title"><h2>De la comunidad</h2><a routerLink="/feed" class="small">Ver feed →</a></div>
        @for (p of posts.value() ?? []; track p.id) { <app-post-card [post]="p" /> }
        @if (posts.isLoading()) { <div class="skeleton" style="height:160px"></div> }
        @if (posts.hasValue() && !posts.value().length) { <div class="card empty"><p>Aún no hay publicaciones. ¡Sé el primero!</p><a class="btn btn-primary btn-sm" routerLink="/publicar">Publicar</a></div> }
      </div>
      <div>
        <div class="section-title"><h2>Spots cerca</h2><a routerLink="/mapa" class="small">Mapa →</a></div>
        <div class="card list-card">
          @for (s of nearby(); track s.id) {
            <a class="list-row" [routerLink]="['/spot', s.id]"><span class="lr-ico">📍</span><span class="lr-main"><b>{{ s.name }}</b><small class="muted">{{ s.distKm! | number: '1.0-0' }} km · {{ sportsOf(s.sports) }}</small></span></a>
          } @empty { <p class="muted small">Cargando spots…</p> }
        </div>

        <div class="section-title"><h2>Próximas quedadas</h2><a routerLink="/comunidad" [queryParams]="{ tab: 'quedadas' }" class="small">Todas →</a></div>
        <div class="card list-card">
          @for (e of (events.value() ?? []).slice(0, 3); track e.id) {
            <a class="list-row" routerLink="/comunidad" [queryParams]="{ tab: 'quedadas' }"><span class="lr-ico">{{ sp(e.sport).emoji }}</span>
              <span class="lr-main"><b>{{ e.title }}</b><small class="muted">{{ date(e.starts_at) }} · {{ e.spot_name }}</small></span></a>
          } @empty { <p class="muted small">No hay quedadas. <a routerLink="/comunidad" [queryParams]="{ tab: 'quedadas', nueva: 1 }">Crea una</a></p> }
        </div>

        <div class="section-title"><h2>Para leer</h2><a routerLink="/articulos" class="small">Artículos →</a></div>
        @for (a of content.articleList().slice(0, 3); track a.id) {
          <a class="card mini-article" [routerLink]="['/articulo', a.slug]"><app-cover [url]="a.cover_url" [sport]="a.sport" [title]="a.title" />
            <div><b>{{ a.title }}</b><small class="muted">{{ a.read_min }} min</small></div></a>
        }
      </div>
    </div>`
})
export class HomePage {
  protected ui = inject(UiService);
  protected auth = inject(AuthService);
  protected alerts = inject(AlertsService);
  protected content = inject(ContentService);
  private spots = inject(SpotsService);
  private wxs = inject(WeatherService);
  private cond = inject(ConditionsService);
  private social = inject(SocialService);
  private sessions = inject(SessionsService);

  protected loc = this.spots.active;
  protected fc = resource({ params: () => this.loc(), loader: ({ params }) => this.wxs.forecast(params) });
  protected now = computed(() => { const f = this.fc.value(); return f ? f.hours[WeatherService.nowIndex(f)] : null; });
  protected side = computed(() => { const n = this.now(); return n && n.wind && n.wind >= 5 ? windSideLabel(windSide(n.windDir, this.loc().orientation)) : ''; });
  protected learnedCount = computed(() => Object.keys(this.sessions.learned()).length);

  protected sportCards = computed(() => {
    const f = this.fc.value();
    return this.cond.mySports().slice(0, 6).map(id => {
      const d = SPORT[id];
      const prof = this.cond.profileFor(id);
      if (!f) return { ...d, now: 0, reason: '', next: null, personal: false };
      const hours = scoreForecast(f, id, this.loc().orientation, prof);
      const i = WeatherService.nowIndex(f);
      const nowH = hours[i];
      const ahead = byDay(hours.slice(i)).slice(0, 3).filter(x => x.window).sort((a, b) => b.best - a.best)[0];
      const next = ahead?.window ? { score: ahead.window.score, label: this.whenLabel(ahead.window.peak) } : null;
      return { ...d, now: nowH?.r.score ?? 0, reason: nowH?.r.reasons.slice(0, 2).join(' · ') ?? '', next, personal: !!prof };
    });
  });

  protected nearby = computed(() => this.spots.nearest(this.loc(), 5));
  protected posts = resource({ params: () => ({ u: this.auth.uid() }), loader: async () => (await this.social.feed('parati', null)).slice(0, 3) });
  protected events = resource({ loader: () => this.content.events() });

  constructor() {
    if (this.auth.isLoggedIn()) {
      this.sessions.loadMine().then(() => this.alerts.syncLearned()).then(() => this.alerts.check()).catch(() => undefined);
    }
  }

  private whenLabel(t: string) {
    const d = new Date(t), today = new Date();
    const tm = new Date(); tm.setDate(today.getDate() + 1);
    const day = d.toDateString() === today.toDateString() ? 'hoy' : d.toDateString() === tm.toDateString() ? 'mañana' : d.toLocaleDateString('es-ES', { weekday: 'long' });
    return `${day} ${d.getHours()}h`;
  }
  protected describe = AlertsService.describe;
  protected dir = dirName;
  protected kn = knots;
  protected suit = wetsuit;
  protected wx = weather;
  protected sp = (id: string) => SPORT[id as keyof typeof SPORT] ?? SPORT.surf;
  protected level = levelOf;
  protected sportsOf = (ids: string[]) => ids.slice(0, 4).map(i => this.sp(i).emoji).join(' ');
  protected date = (iso: string) => fmtDate(new Date(iso), { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
}
