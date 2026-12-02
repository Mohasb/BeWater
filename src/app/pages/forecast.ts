/* Previsión 7 días por horas para un spot y un deporte */
import { DecimalPipe } from '@angular/common';
import { Component, computed, effect, inject, input, linkedSignal, resource } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { ChartConfiguration } from 'chart.js';
import { AuthService } from '../core/auth.service';
import { ConditionsService, byDay, scoreForecast } from '../core/conditions';
import { SportId } from '../core/models';
import { SPORT, levelOf, windSide, windSideLabel } from '../core/scoring';
import { SpotsService } from '../core/spots.service';
import { UiService } from '../core/ui.service';
import { cssVar, dayName, dirName, knots, weather, wetsuit } from '../core/utils';
import { WeatherService } from '../core/weather.service';
import { ChartView } from '../shared/chart';
import { DirArrow, Icon, ScorePill, SportPicker } from '../shared/ui';

@Component({
  selector: 'app-forecast',
  imports: [DecimalPipe, RouterLink, Icon, ScorePill, DirArrow, SportPicker, ChartView],
  template: `
    <div class="page-head">
      <div>
        <h1>Previsión</h1>
        <button class="link-btn spot-switch" (click)="ui.locationPickerOpen.set(true)">📍 {{ loc().name }} <app-icon name="edit" [size]="14" /></button>
      </div>
      <div class="row">
        @if (loc().spotId) { <a class="btn btn-ghost btn-sm" [routerLink]="['/spot', loc().spotId]">Ver spot</a> }
        <a class="btn btn-primary btn-sm" routerLink="/alertas" [queryParams]="{ nuevo: 1, deporte: sport() }"><app-icon name="bell" [size]="16" /> Avisarme</a>
      </div>
    </div>

    <app-sport-picker [value]="[sport()]" [scroll]="true" (changed)="setSport($event[0])" />

    @if (fc.isLoading() && !fc.hasValue()) { <div class="skeleton mt" style="height:320px"></div> }
    @else if (fc.error()) { <div class="card mt"><p>No se pudo cargar la previsión.</p><button class="btn" (click)="fc.reload()">Reintentar</button></div> }
    @else if (fc.hasValue()) {
      <div class="days mt">
        @for (d of days(); track d.date; let i = $index) {
          <button class="day" [class.active]="i === dayIdx()" (click)="dayIdx.set(i)">
            <span class="d-name">{{ i === 0 ? 'Hoy' : dn(d.date) }}</span>
            <span class="d-icon">{{ wx(fc.value()!.days[i]?.code).icon }}</span>
            <app-score [score]="d.best" />
            <span class="d-sub">{{ fc.value()!.days[i]?.waveMax != null ? (fc.value()!.days[i].waveMax! | number: '1.1-1') + ' m' : '' }} · {{ fc.value()!.days[i]?.windMax | number: '1.0-0' }} km/h</span>
          </button>
        }
      </div>

      @if (day(); as d) {
        <div class="layout-2 mt">
          <div>
            <div class="card day-summary" [style.--c]="level(d.best).color">
              <div class="card-title"><h3>{{ def().emoji }} {{ def().name }} · {{ dayIdx() === 0 ? 'hoy' : dn(d.date, false) }}</h3><app-score [score]="d.best" [showLabel]="true" /></div>
              @if (d.window && d.best >= 25) {
                <p><b>Mejor franja:</b> {{ hour(d.window.start) }}–{{ hour(d.window.end) + 1 }}:00 (pico a las {{ hour(d.window.peak) }}:00)</p>
                <ul class="reasons">@for (r of peak()?.r?.reasons ?? []; track r) { <li>{{ r }}</li> }</ul>
              } @else { <p class="muted">Día flojo para {{ def().name.toLowerCase() }}. {{ peak()?.r?.reasons?.[0] }}</p> }
              @if (profile(); as p) { <p class="small learned-note">⭐ Ajustado a ti: aprendido de {{ p.nGood }} sesiones buenas de {{ def().name.toLowerCase() }}.</p> }
              @else if (auth.isLoggedIn()) { <p class="small muted">Registra y valora sesiones de {{ def().name.toLowerCase() }} para que la previsión se ajuste a tus gustos.</p> }
            </div>

            <div class="card">
              <div class="card-title"><h3>Hora a hora</h3>
                <div class="legend"><span><i style="background:var(--s1)"></i>Olas (m)</span><span><i style="background:var(--s2)"></i>Viento (km/h)</span><span><i style="background:var(--s3)"></i>Puntuación</span></div></div>
              <app-chart [config]="chart()" label="Olas, viento y puntuación por horas" />
            </div>

            <div class="card table-card">
              <div class="table-wrap">
                <table class="tbl hourly">
                  <thead><tr><th>Hora</th><th>Nota</th><th>Olas</th><th>Periodo</th><th>Viento</th><th>Rachas</th><th>Tiempo</th><th>Agua</th><th>Marea</th></tr></thead>
                  <tbody>
                    @for (h of d.hours; track h.time) {
                      <tr [class.hl]="h.time === d.window?.peak" [class.night]="!h.isDay">
                        <td><b>{{ hour(h.time) }}h</b></td>
                        <td><app-score [score]="h.r.score" /></td>
                        <td>{{ h.waveH != null ? (h.waveH | number: '1.1-1') + ' m' : '—' }} <app-dir [deg]="h.swellDir ?? h.waveDir" /></td>
                        <td>{{ (h.swellPeriod ?? h.wavePeriod) != null ? ((h.swellPeriod ?? h.wavePeriod)! | number: '1.0-0') + ' s' : '—' }}</td>
                        <td>{{ h.wind | number: '1.0-0' }} <small class="muted">({{ kn(h.wind) }} kn)</small> <app-dir [deg]="h.windDir" /> <small class="muted">{{ sideOf(h.windDir, h.wind) }}</small></td>
                        <td>{{ h.gust | number: '1.0-0' }}</td>
                        <td>{{ wx(h.code).icon }} {{ h.temp | number: '1.0-0' }}°</td>
                        <td>{{ h.sst != null ? (h.sst | number: '1.0-0') + '°' : '—' }}</td>
                        <td>{{ h.seaLevel != null ? (h.seaLevel | number: '1.2-2') : '—' }}</td>
                      </tr>
                    }
                  </tbody>
                </table>
              </div>
              <p class="small muted table-note">Viento en km/h (nudos). Flechas: hacia dónde va. Marea = nivel del mar aproximado (m) del modelo. Horas nocturnas atenuadas.</p>
            </div>
          </div>

          <div>
            @if (fc.value()!.days[dayIdx()]; as dw) {
              <div class="card">
                <h3>☀️ El día</h3>
                <dl class="kv">
                  <dt>Tiempo</dt><dd>{{ wx(dw.code).icon }} {{ wx(dw.code).text }}, {{ dw.tmin | number: '1.0-0' }}–{{ dw.tmax | number: '1.0-0' }} °C</dd>
                  <dt>Sol</dt><dd>🌅 {{ hm(dw.sunrise) }} · 🌇 {{ hm(dw.sunset) }}</dd>
                  <dt>Viento máx.</dt><dd>{{ dw.windMax | number: '1.0-0' }} km/h ({{ kn(dw.windMax) }} kn) del {{ dir(dw.windDir) }}, rachas {{ dw.gustMax | number: '1.0-0' }}</dd>
                  <dt>Olas máx.</dt><dd>{{ dw.waveMax != null ? (dw.waveMax | number: '1.1-1') + ' m' : 'sin datos' }}</dd>
                  <dt>Agua</dt><dd>{{ dw.sst != null ? (dw.sst | number: '1.0-0') + ' °C · ' + suit(dw.sst) : '—' }}</dd>
                  <dt>UV</dt><dd>{{ dw.uv ?? '—' }} @if ((dw.uv ?? 0) >= 6) { <span class="tag accent">Crema y lycra</span> }</dd>
                  @if ((dw.precip ?? 0) > 0) { <dt>Lluvia</dt><dd>{{ dw.precip }} mm</dd> }
                </dl>
              </div>
            }
            <div class="card">
              <h3>🧭 Cómo puntuamos {{ def().name.toLowerCase() }}</h3>
              <p class="small">{{ def().short }}</p>
              <p class="small muted">Tenemos en cuenta la orientación de la playa
                @if (loc().orientation != null) { (mira al {{ dir(loc().orientation) }}) } @else { (desconocida en este punto) }
                para saber si el viento es terral o de mar y si el swell entra. De noche y con tormenta la nota baja a casi cero.</p>
              <a class="small" [routerLink]="['/articulo', 'como-leer-un-parte-de-olas']">Cómo leer un parte de olas →</a>
            </div>
            <div class="card">
              <h3>🏄 Comparar deportes hoy</h3>
              <div class="compare">
                @for (c of compare(); track c.id) {
                  <button class="compare-row" (click)="setSport(c.id)"><span>{{ c.emoji }} {{ c.name }}</span><app-score [score]="c.best" /></button>
                }
              </div>
            </div>
          </div>
        </div>
      }
      <p class="footer-note">Datos: Open-Meteo (modelos meteorológicos y de oleaje). La previsión es orientativa: mira siempre el mar antes de entrar.</p>
    }`
})
export class ForecastPage {
  readonly deporte = input<string>('');
  protected ui = inject(UiService);
  protected auth = inject(AuthService);
  private spots = inject(SpotsService);
  private wxs = inject(WeatherService);
  private cond = inject(ConditionsService);
  private router = inject(Router);

  protected loc = this.spots.active;
  protected sport = linkedSignal<SportId>(() => (this.deporte() in SPORT ? (this.deporte() as SportId) : this.cond.mySports()[0]));
  protected def = computed(() => SPORT[this.sport()]);
  protected profile = computed(() => this.cond.profileFor(this.sport()));
  protected fc = resource({ params: () => this.loc(), loader: ({ params }) => this.wxs.forecast(params) });
  protected hours = computed(() => { const f = this.fc.value(); return f ? scoreForecast(f, this.sport(), this.loc().orientation, this.profile()) : []; });
  protected days = computed(() => byDay(this.hours()));
  protected dayIdx = linkedSignal({ source: () => this.loc(), computation: () => 0 });
  protected day = computed(() => this.days()[this.dayIdx()] ?? null);
  protected peak = computed(() => { const d = this.day(); return d?.hours.find(h => h.time === d.window?.peak) ?? null; });
  protected compare = computed(() => {
    const f = this.fc.value(), d = this.day();
    if (!f || !d) return [];
    const ids = [...new Set([...this.cond.mySports(), 'surf', 'skimboard', 'kitesurf', 'wingfoil', 'sup', 'snorkel'] as SportId[])];
    return ids.map(id => {
      const hs = scoreForecast(f, id, this.loc().orientation, this.cond.profileFor(id)).filter(h => h.time.startsWith(d.date));
      return { ...SPORT[id], best: Math.max(0, ...hs.map(h => h.r.score)) };
    }).sort((a, b) => b.best - a.best);
  });

  protected chart = computed<ChartConfiguration>(() => {
    const hs = this.day()?.hours ?? [];
    const [c1, c2, c3, grid, txt] = [cssVar('--s1'), cssVar('--s2'), cssVar('--s3'), cssVar('--border'), cssVar('--muted')];
    return {
      type: 'bar',
      data: {
        labels: hs.map(h => this.hour(h.time) + 'h'),
        datasets: [
          { type: 'bar', label: 'Olas (m)', data: hs.map(h => h.waveH ?? 0), backgroundColor: c1, borderRadius: 4, yAxisID: 'y' },
          { type: 'line', label: 'Viento (km/h)', data: hs.map(h => h.wind ?? 0), borderColor: c2, backgroundColor: c2, tension: 0.35, pointRadius: 0, borderWidth: 2, yAxisID: 'y1' },
          { type: 'line', label: 'Puntuación', data: hs.map(h => h.r.score), borderColor: c3, backgroundColor: c3, tension: 0.35, pointRadius: 0, borderWidth: 2, borderDash: [5, 4], yAxisID: 'y2' }
        ]
      },
      options: {
        responsive: true, maintainAspectRatio: false, interaction: { mode: 'index', intersect: false },
        plugins: { legend: { display: false } },
        scales: {
          x: { grid: { display: false }, ticks: { color: txt, maxRotation: 0, autoSkip: true, maxTicksLimit: 12 } },
          y: { beginAtZero: true, grid: { color: grid }, ticks: { color: txt }, title: { display: true, text: 'm', color: txt } },
          y1: { beginAtZero: true, position: 'right', grid: { display: false }, ticks: { color: txt }, title: { display: true, text: 'km/h', color: txt } },
          y2: { display: false, min: 0, max: 100 }
        }
      }
    };
  });

  constructor() {
    // Si el día elegido desaparece al cambiar de spot, vuelve a hoy
    effect(() => { if (this.dayIdx() >= this.days().length && this.days().length) this.dayIdx.set(0); });
  }

  setSport(id: SportId | undefined) {
    if (!id) return;
    this.sport.set(id);
    this.router.navigate([], { queryParams: { deporte: id }, replaceUrl: true });
  }
  protected sideOf(deg: number | null, wind: number | null) { return wind != null && wind >= 5 ? windSideLabel(windSide(deg, this.loc().orientation)) : ''; }
  protected hour = (t: string) => +t.slice(11, 13);
  protected hm = (t: string | null) => (t ? t.slice(11, 16) : '—');
  protected dn = (d: string, short = true) => dayName(d, short);
  protected wx = weather;
  protected dir = dirName;
  protected kn = knots;
  protected suit = wetsuit;
  protected level = levelOf;
}
