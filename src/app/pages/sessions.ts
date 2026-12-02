/* Mis sesiones (diario) */
import { DecimalPipe } from '@angular/common';
import { Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { SportId } from '../core/models';
import { SPORT } from '../core/scoring';
import { SessionsService, sessionHours } from '../core/sessions.service';
import { fmtDate } from '../core/utils';
import { Empty, Icon, SportPicker } from '../shared/ui';

@Component({
  selector: 'app-sessions',
  imports: [DecimalPipe, RouterLink, Icon, SportPicker, Empty],
  template: `
    <div class="page-head"><div><h1>Mis sesiones</h1><p>Tu diario en el agua. Cada sesión valorada enseña a la app lo que te gusta.</p></div>
      <div class="row"><a class="btn btn-ghost btn-sm" routerLink="/estadisticas"><app-icon name="chart" [size]="16" /> Estadísticas</a>
        <a class="btn btn-accent btn-sm" routerLink="/sesion/nueva"><app-icon name="plus" [size]="16" /> Nueva</a></div></div>
    <div class="kpis">
      <div class="kpi"><div class="label">Sesiones</div><div class="value">{{ list().length }}</div></div>
      <div class="kpi"><div class="label">Horas</div><div class="value">{{ hours() | number: '1.0-0' }}</div></div>
      <div class="kpi"><div class="label">Spots</div><div class="value">{{ spots() }}</div></div>
      <div class="kpi"><div class="label">Valoración media</div><div class="value">{{ avg() | number: '1.1-1' }} ★</div></div>
    </div>
    <div class="mt"><app-sport-picker [value]="filter()" [allowAll]="true" [scroll]="true" [only]="used()" (changed)="filter.set($event)" /></div>
    <div class="cards mt">
      @for (s of list(); track s.id) {
        <a class="card session-mini" [routerLink]="['/sesion', s.id]" [style.--c]="sp(s.sport).color">
          <div class="row between"><b>{{ sp(s.sport).emoji }} {{ s.spot_name || 'Sin spot' }}</b><span class="stars">{{ '★'.repeat(s.rating) }}</span></div>
          <small class="muted">{{ date(s.date) }} · {{ s.start_time }}–{{ s.end_time }} @if (s.visibility === 'private') { · 🔒 }</small>
          <small>🌊 {{ s.cond?.waveH ?? '—' }} m · {{ s.cond?.swellPeriod ?? s.cond?.wavePeriod ?? '—' }} s · 💨 {{ s.cond?.wind ?? '—' }} km/h</small>
          @if (s.photos.length) { <small>📸 {{ s.photos.length }}</small> }
        </a>
      } @empty {
        @if (sessions.loaded()) { <app-empty icon="📓" title="Aún no has registrado sesiones" text="Apunta tu próxima salida: la app rellena sola las olas, el viento y el agua de ese momento."><a class="btn btn-accent" routerLink="/sesion/nueva">Registrar sesión</a></app-empty> }
        @else { <div class="skeleton" style="height:120px"></div> }
      }
    </div>`
})
export class SessionsPage {
  protected sessions = inject(SessionsService);
  protected filter = signal<SportId[]>([]);
  protected used = computed(() => [...new Set(this.sessions.mine().map(s => s.sport))]);
  protected list = computed(() => { const f = this.filter()[0]; return this.sessions.mine().filter(s => !f || s.sport === f); });
  protected hours = computed(() => this.list().reduce((a, s) => a + sessionHours(s), 0));
  protected spots = computed(() => new Set(this.list().map(s => s.spot_name)).size);
  protected avg = computed(() => (this.list().length ? this.list().reduce((a, s) => a + s.rating, 0) / this.list().length : 0));
  constructor() { this.sessions.loadMine(); }
  protected sp = (id: string) => SPORT[id as SportId] ?? SPORT.surf;
  protected date = (d: string) => fmtDate(d);
}
