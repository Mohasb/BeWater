/* Estadísticas y "lo que la app ha aprendido de ti" */
import { DecimalPipe } from '@angular/common';
import { Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ChartConfiguration } from 'chart.js';
import { achievements } from '../core/achievements';
import { SportId } from '../core/models';
import { LearnedProfile, SPORT, windSideLabel } from '../core/scoring';
import { SessionsService, sessionHours } from '../core/sessions.service';
import { MONTHS, cssVar } from '../core/utils';
import { ChartView } from '../shared/chart';
import { Empty } from '../shared/ui';

@Component({
  selector: 'app-stats',
  imports: [DecimalPipe, RouterLink, ChartView, Empty],
  template: `
    <div class="page-head"><div><h1>Estadísticas</h1><p>Tus números en el agua y lo que Be Water ha aprendido de ti.</p></div></div>
    @if (!s.mine().length && s.loaded()) {
      <app-empty icon="📊" title="Todavía no hay datos" text="Registra sesiones para ver tus estadísticas."><a class="btn btn-accent" routerLink="/sesion/nueva">Registrar sesión</a></app-empty>
    } @else {
      <div class="kpis">
        <div class="kpi"><div class="label">Sesiones</div><div class="value">{{ s.mine().length }}</div><div class="sub">{{ thisYear() }} este año</div></div>
        <div class="kpi"><div class="label">Horas en el agua</div><div class="value">{{ hours() | number: '1.0-0' }}</div></div>
        <div class="kpi"><div class="label">Deportes</div><div class="value">{{ bySport().length }}</div></div>
        <div class="kpi"><div class="label">Logros</div><div class="value">{{ achDone() }}/{{ ach().length }}</div></div>
      </div>

      <div class="section-title"><h2>🧠 Lo que he aprendido de ti</h2></div>
      <div class="cards">
        @for (l of learned(); track l.sport) {
          <div class="card learned" [style.--c]="sp(l.sport).color">
            <h3>{{ sp(l.sport).emoji }} {{ sp(l.sport).name }}</h3>
            <p class="small muted">De {{ l.nGood }} sesiones buenas (de {{ l.n }}). Pesa un {{ l.weight * 100 | number: '1.0-0' }} % en tu previsión.</p>
            <ul class="learned-list">
              @if (l.ideal.waveH != null) { <li>🌊 Olas de <b>{{ l.ideal.waveH | number: '1.1-1' }} m</b> <span class="muted">(±{{ l.tol.waveH | number: '1.1-1' }})</span></li> }
              @if (l.ideal.period != null) { <li>⏱️ Periodo de <b>{{ l.ideal.period | number: '1.0-0' }} s</b></li> }
              @if (l.ideal.wind != null) { <li>💨 Viento de <b>{{ l.ideal.wind | number: '1.0-0' }} km/h</b> <span class="muted">(±{{ l.tol.wind | number: '1.0-0' }})</span></li> }
              @if (l.ideal.side != null) { <li>🧭 Viento <b>{{ side(l.ideal.side) }}</b></li> }
              @if (l.ideal.sst != null) { <li>💧 Agua a <b>{{ l.ideal.sst | number: '1.0-0' }} °C</b></li> }
            </ul>
          </div>
        } @empty {
          <div class="card"><p>Aún no tengo suficiente información. Necesito <b>3 sesiones valoradas con 4 o 5 estrellas</b> de un mismo deporte (con condiciones) para aprender tus gustos.</p>
            @for (p of progress(); track p.id) { <p class="small">{{ p.emoji }} {{ p.name }}: {{ p.good }}/3 sesiones buenas</p> }</div>
        }
      </div>

      <div class="grid-2 mt analytics-grid">
        <div class="card"><h3>Sesiones por mes</h3><app-chart [config]="monthly()" label="Sesiones por mes" /></div>
        <div class="card"><h3>Por deporte</h3>
          <div class="bars-h">@for (b of bySport(); track b.id) {
            <div class="bar-h"><span class="lbl">{{ b.emoji }} {{ b.name }}</span><span class="track"><i [style.width.%]="b.n / maxSport() * 100" [style.background]="b.color"></i></span><span class="val">{{ b.n }}</span></div> }</div>
          <h3 class="mt">Spots favoritos</h3>
          <div class="bars-h">@for (b of topSpots(); track b[0]) {
            <div class="bar-h"><span class="lbl">{{ b[0] }}</span><span class="track"><i [style.width.%]="b[1] / topSpots()[0][1] * 100"></i></span><span class="val">{{ b[1] }}</span></div> }</div>
        </div>
      </div>

      <div class="section-title"><h2>🏅 Logros</h2></div>
      <div class="ach-grid">
        @for (a of ach(); track a.id) { <div class="ach" [class.locked]="!a.done"><span class="a-ico">{{ a.icon }}</span><div><b>{{ a.name }}</b><small class="muted">{{ a.desc }}@if (!a.done && a.progress) { · {{ a.progress }} }</small></div></div> }
      </div>
    }`
})
export class StatsPage {
  protected s = inject(SessionsService);
  constructor() { this.s.loadMine(); }
  protected sp = (id: string) => SPORT[id as SportId] ?? SPORT.surf;
  protected side = (v: number) => windSideLabel(v) || 'lateral';
  protected hours = computed(() => this.s.mine().reduce((a, x) => a + sessionHours(x), 0));
  protected thisYear = computed(() => this.s.mine().filter(x => x.date.startsWith(String(new Date().getFullYear()))).length);
  protected learned = computed(() => Object.values(this.s.learned()) as LearnedProfile[]);
  protected progress = computed(() => this.bySport().map(b => ({ ...b, good: this.s.mine().filter(x => x.sport === b.id && x.rating >= 4).length })));
  protected ach = computed(() => achievements(this.s.mine()));
  protected achDone = computed(() => this.ach().filter(a => a.done).length);
  protected bySport = computed(() => {
    const m = new Map<SportId, number>();
    this.s.mine().forEach(x => m.set(x.sport, (m.get(x.sport) || 0) + 1));
    return [...m.entries()].map(([id, n]) => ({ ...SPORT[id], n })).sort((a, b) => b.n - a.n);
  });
  protected maxSport = computed(() => Math.max(1, ...this.bySport().map(b => b.n)));
  protected topSpots = computed(() => {
    const m = new Map<string, number>();
    this.s.mine().forEach(x => x.spot_name && m.set(x.spot_name, (m.get(x.spot_name) || 0) + 1));
    return [...m.entries()].sort((a, b) => b[1] - a[1]).slice(0, 6);
  });
  protected monthly = computed<ChartConfiguration>(() => {
    const now = new Date();
    const keys = Array.from({ length: 12 }, (_, i) => { const d = new Date(now.getFullYear(), now.getMonth() - 11 + i, 1); return [`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`, MONTHS[d.getMonth()]]; });
    const counts = keys.map(([k]) => this.s.mine().filter(x => x.date.startsWith(k)).length);
    return {
      type: 'bar',
      data: { labels: keys.map(k => k[1]), datasets: [{ label: 'Sesiones', data: counts, backgroundColor: cssVar('--s1'), borderRadius: 6 }] },
      options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { display: false } }, scales: { x: { grid: { display: false }, ticks: { color: cssVar('--muted') } }, y: { beginAtZero: true, ticks: { precision: 0, color: cssVar('--muted') }, grid: { color: cssVar('--border') } } } }
    };
  });
}
