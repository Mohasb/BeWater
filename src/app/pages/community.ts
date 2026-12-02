/* Comunidad: descubrir gente, ranking, quedadas y preguntas */
import { DecimalPipe } from '@angular/common';
import { Component, computed, effect, inject, input, linkedSignal, resource, signal, untracked } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { AdminService } from '../core/admin.service';
import { AuthService } from '../core/auth.service';
import { ContentService } from '../core/content.service';
import { EventItem, Profile, SportId } from '../core/models';
import { ProfilesService } from '../core/profiles.service';
import { SPORT } from '../core/scoring';
import { SessionsService, sessionHours } from '../core/sessions.service';
import { SocialService } from '../core/social.service';
import { SpotsService } from '../core/spots.service';
import { UiService } from '../core/ui.service';
import { isoDate } from '../core/utils';
import { PostCard } from '../shared/post-card';
import { SpotSelect } from '../shared/spot-select';
import { Avatar, Empty, Icon, Modal, SportPicker, SportTag, UserLine } from '../shared/ui';

type Tab = 'gente' | 'ranking' | 'quedadas' | 'preguntas';

@Component({
  selector: 'app-community',
  imports: [DecimalPipe, FormsModule, RouterLink, Icon, Avatar, UserLine, SportTag, SportPicker, Empty, Modal, SpotSelect, PostCard],
  template: `
    <div class="page-head"><div><h1>Comunidad</h1><p>Gente, quedadas y ranking de los deportes de agua.</p></div></div>
    <div class="tabs">
      <button [class.active]="tab() === 'gente'" (click)="go('gente')">👋 Gente</button>
      <button [class.active]="tab() === 'quedadas'" (click)="go('quedadas')">📅 Quedadas</button>
      <button [class.active]="tab() === 'ranking'" (click)="go('ranking')">🏆 Ranking</button>
      <button [class.active]="tab() === 'preguntas'" (click)="go('preguntas')">❓ Preguntas</button>
    </div>

    @switch (tab()) {
      @case ('gente') {
        <input class="search-input" placeholder="🔎 Buscar por nombre o usuario…" [ngModel]="q()" (ngModelChange)="q.set($event)">
        <h3 class="mt">{{ q() ? 'Resultados' : 'Gente que hace tus deportes' }}</h3>
        <div class="people-grid">
          @for (p of people.value() ?? []; track p.id) {
            <div class="card person-card">
              <a [routerLink]="['/u', p.username]" class="pc-top"><app-avatar [profile]="p" [size]="64" /><b>{{ p.name }}</b><small class="muted">&#64;{{ p.username }}</small></a>
              <div class="pc-sports">@for (s of p.sports.slice(0, 3); track s) { <span [title]="sp(s).name">{{ sp(s).emoji }}</span> }</div>
              @if (p.location) { <small class="muted">📍 {{ p.location }}</small> }
              @if (p.id !== auth.uid()) {
                <button class="btn btn-sm" [class.btn-primary]="!social.isFollowing(p.id)" [class.btn-ghost]="social.isFollowing(p.id)" (click)="follow(p)">{{ social.isFollowing(p.id) ? 'Siguiendo' : 'Seguir' }}</button>
              }
            </div>
          } @empty { @if (!people.isLoading()) { <app-empty icon="🔍" title="No hemos encontrado a nadie" /> } }
        </div>
      }

      @case ('quedadas') {
        <div class="row between"><p class="muted">Queda con gente para ir al agua. ¡Más seguro y más divertido!</p>
          <button class="btn btn-accent btn-sm" (click)="newEvent()"><app-icon name="plus" [size]="16" /> Crear quedada</button></div>
        <div class="cards mt">
          @for (e of events.value() ?? []; track e.id) {
            <div class="card event-card" [style.--c]="sp(e.sport).color">
              <div class="ev-date"><b>{{ day(e.starts_at) }}</b><span>{{ month(e.starts_at) }}</span></div>
              <div class="ev-body">
                <app-sport-tag [sport]="e.sport" />
                <h3>{{ e.title }}</h3>
                <p class="small muted">🕒 {{ time(e.starts_at) }} · 📍 @if (e.spot_id) { <a [routerLink]="['/spot', e.spot_id]">{{ e.spot_name }}</a> } @else { {{ e.spot_name }} }</p>
                @if (e.description) { <p class="small">{{ e.description }}</p> }
                <div class="row between">
                  <div class="avatars-stack">@for (a of goers(e.id).slice(0, 6); track a) { <app-avatar [profile]="profiles.get(a)" [size]="28" [badge]="false" /> }
                    <small class="muted">{{ goers(e.id).length }}@if (e.max_people) { /{{ e.max_people }} } van</small></div>
                  @if (goers(e.id).includes(auth.uid() ?? '')) {
                    @if (e.user_id !== auth.uid()) { <button class="btn btn-ghost btn-sm" (click)="join(e, false)">✓ Voy (no ir)</button> }
                  } @else { <button class="btn btn-primary btn-sm" [disabled]="!!e.max_people && goers(e.id).length >= e.max_people" (click)="join(e, true)">¡Me apunto!</button> }
                </div>
                <div class="row small ev-foot"><span class="muted">Organiza</span> <app-user-line [profile]="profiles.get(e.user_id)" [size]="22" />
                  @if (e.user_id === auth.uid() || admin.isAdmin()) { <button class="link-btn danger small" (click)="removeEvent(e)">Cancelar quedada</button> }
                  @else { <a class="link-btn small" [routerLink]="['/mensajes', profiles.get(e.user_id)?.username]">Escribir</a> }</div>
              </div>
            </div>
          } @empty { @if (!events.isLoading()) { <app-empty icon="📅" title="No hay quedadas próximas" text="¡Crea la primera!" /> } }
        </div>
      }

      @case ('ranking') {
        <div class="row">
          <select [ngModel]="period()" (ngModelChange)="period.set($event)" aria-label="Periodo"><option value="month">Este mes</option><option value="year">Este año</option><option value="all">Siempre</option></select>
          <select [ngModel]="metric()" (ngModelChange)="metric.set($event)" aria-label="Medida"><option value="hours">Horas en el agua</option><option value="sessions">Sesiones</option><option value="spots">Spots distintos</option></select>
        </div>
        <div class="mt"><app-sport-picker [value]="rankSport()" [allowAll]="true" [scroll]="true" (changed)="rankSport.set($event)" /></div>
        <div class="card mt">
          @for (r of ranking(); track r.id; let i = $index) {
            <div class="rank-row" [class.me]="r.id === auth.uid()">
              <span class="pos">{{ i < 3 ? ['🥇', '🥈', '🥉'][i] : i + 1 }}</span>
              <app-user-line [profile]="profiles.get(r.id)" [size]="36" />
              <span class="val">{{ r.value | number: '1.0-1' }}<small> {{ metric() === 'hours' ? 'h' : metric() === 'sessions' ? 'ses.' : 'spots' }}</small></span>
            </div>
          } @empty { <p class="muted">Aún no hay sesiones públicas en este periodo.</p> }
          <p class="small muted mt">Cuenta las sesiones públicas registradas en Be Water.</p>
        </div>
      }

      @case ('preguntas') {
        <div class="row between"><p class="muted">Pregunta lo que quieras: material, spots, técnica, seguridad…</p>
          <a class="btn btn-accent btn-sm" routerLink="/publicar" [queryParams]="{ tipo: 'pregunta' }">❓ Preguntar</a></div>
        <div class="narrow-left mt">
          @for (p of questions.value() ?? []; track p.id) { <app-post-card [post]="p" /> } @empty { <app-empty icon="❓" title="No hay preguntas todavía" /> }
        </div>
      }
    }

    @if (evDraft(); as d) {
      <app-modal title="📅 Nueva quedada" (closed)="evDraft.set(null)">
        <form (ngSubmit)="saveEvent()">
          <div class="field"><label for="ev-t">Título</label><input id="ev-t" name="t" [(ngModel)]="d.title" maxlength="80" placeholder="Ej. Skim al atardecer" required></div>
          <div class="field"><label>Deporte</label><app-sport-picker [value]="[d.sport!]" [scroll]="true" (changed)="d.sport = $event[0] || d.sport" /></div>
          <div class="field"><label>Spot</label><app-spot-select [value]="d.spot_name ? { id: d.spot_id ?? null, name: d.spot_name } : null" [sport]="d.sport ?? null" (picked)="pickEvSpot($event)" /></div>
          <div class="grid-3">
            <div class="field"><label for="ev-d">Día</label><input id="ev-d" name="d" type="date" [(ngModel)]="evDay" [min]="today" required></div>
            <div class="field"><label for="ev-h">Hora</label><input id="ev-h" name="h" type="time" [(ngModel)]="evTime" required></div>
            <div class="field"><label for="ev-m">Plazas</label><input id="ev-m" name="m" type="number" min="2" max="200" [(ngModel)]="d.max_people" placeholder="Sin límite"></div>
          </div>
          <div class="field"><label for="ev-x">Detalles</label><textarea id="ev-x" name="x" [(ngModel)]="d.description" maxlength="1000" placeholder="Punto de encuentro, nivel, material…"></textarea></div>
          <div class="modal-actions"><button type="button" class="btn btn-ghost" (click)="evDraft.set(null)">Cancelar</button><button class="btn btn-primary" [disabled]="!d.title?.trim() || !d.spot_name">Crear quedada</button></div>
        </form>
      </app-modal>
    }`
})
export class CommunityPage {
  readonly tabParam = input<string>('', { alias: 'tab' });
  readonly nueva = input<string>('');
  protected auth = inject(AuthService);
  protected social = inject(SocialService);
  protected profiles = inject(ProfilesService);
  protected admin = inject(AdminService);
  private content = inject(ContentService);
  private sessions = inject(SessionsService);
  private spots = inject(SpotsService);
  private ui = inject(UiService);
  private router = inject(Router);
  protected tab = linkedSignal<Tab>(() => (['gente', 'ranking', 'quedadas', 'preguntas'].includes(this.tabParam()) ? this.tabParam() as Tab : 'gente'));
  protected q = signal('');
  protected today = isoDate();
  protected evDraft = signal<Partial<EventItem> | null>(null);
  evDay = isoDate(); evTime = '10:00';

  protected people = resource({
    params: () => ({ q: this.q(), t: this.tab() === 'gente', me: this.auth.uid() }),
    loader: async ({ params }) => {
      if (!params.t) return [] as Profile[];
      await new Promise(r => setTimeout(r, params.q ? 300 : 0));
      return params.q ? this.profiles.search(params.q) : this.profiles.suggested(this.auth.profile()?.sports ?? [], [params.me ?? ''], 24);
    }
  });

  protected events = resource({ params: () => this.tab() === 'quedadas', loader: async ({ params }) => (params ? this.content.events() : []) });
  private att = resource({ params: () => (this.events.value() ?? []).map(e => e.id), loader: ({ params }) => this.content.attendees(params) });
  goers(id: string) { return (this.att.value() ?? []).filter(a => a.event_id === id).map(a => a.user_id); }

  protected questions = resource({ params: () => this.tab() === 'preguntas', loader: ({ params }) => (params ? this.social.feed('explorar', null, 0, '', 'pregunta') : Promise.resolve([])) });

  protected period = signal<'month' | 'year' | 'all'>('month');
  protected metric = signal<'hours' | 'sessions' | 'spots'>('hours');
  protected rankSport = signal<SportId[]>([]);
  private rankData = resource({
    params: () => ({ p: this.period(), t: this.tab() === 'ranking' }),
    loader: async ({ params }) => {
      if (!params.t) return [];
      const now = new Date();
      const since = params.p === 'month' ? isoDate(new Date(now.getFullYear(), now.getMonth(), 1)) : params.p === 'year' ? `${now.getFullYear()}-01-01` : '2000-01-01';
      const rows = await this.sessions.recent([['gte', 'date', since]], 5000);
      await this.profiles.load(rows.map(r => r.user_id));
      return rows;
    }
  });
  protected ranking = computed(() => {
    const sport = this.rankSport()[0];
    const m = new Map<string, { h: number; n: number; spots: Set<string> }>();
    for (const s of this.rankData.value() ?? []) {
      if (sport && s.sport !== sport) continue;
      const r = m.get(s.user_id) || { h: 0, n: 0, spots: new Set<string>() };
      r.h += sessionHours(s); r.n++; r.spots.add(s.spot_name);
      m.set(s.user_id, r);
    }
    const k = this.metric();
    return [...m.entries()].map(([id, r]) => ({ id, value: k === 'hours' ? r.h : k === 'sessions' ? r.n : r.spots.size })).sort((a, b) => b.value - a.value).slice(0, 50);
  });

  constructor() {
    effect(() => { if (this.nueva() && this.tab() === 'quedadas') untracked(() => this.newEvent()); });
  }

  go(t: Tab) { this.tab.set(t); this.router.navigate([], { queryParams: { tab: t }, replaceUrl: true }); }
  async follow(p: Profile) {
    if (!this.auth.isLoggedIn()) { this.router.navigate(['/login'], { queryParams: { redirect: '/comunidad', motivo: 'seguir a gente' } }); return; }
    try { await this.social.toggleFollow(p.id); } catch (e) { this.ui.error(e); }
  }
  newEvent() {
    if (!this.auth.isLoggedIn()) { this.router.navigate(['/login'], { queryParams: { redirect: '/comunidad?tab=quedadas', motivo: 'crear quedadas' } }); return; }
    const a = this.spots.active();
    this.evDay = isoDate(new Date(Date.now() + 86400_000)); this.evTime = '10:00';
    this.evDraft.set({ title: '', sport: (this.auth.profile()?.sports?.[0] ?? 'surf') as SportId, spot_id: a.spotId ?? null, spot_name: a.name, lat: a.lat, lng: a.lng, description: '', max_people: null });
  }
  pickEvSpot(s: { id: string; name: string; lat: number; lng: number; osm?: boolean } | null) {
    if (s) this.evDraft.update(d => ({ ...d, spot_id: s.osm ? null : s.id, spot_name: s.name, lat: s.lat, lng: s.lng }));
  }
  async saveEvent() {
    const d = this.evDraft();
    if (!d) return;
    try {
      await this.content.createEvent({ ...d, title: d.title!.trim(), max_people: d.max_people || null, starts_at: new Date(`${this.evDay}T${this.evTime}`).toISOString() });
      this.evDraft.set(null);
      this.events.reload();
      this.ui.toast('Quedada creada 📅', 'ok');
    } catch (e) { this.ui.error(e); }
  }
  async join(e: EventItem, on: boolean) {
    try { await this.content.join(e.id, on); this.att.reload(); if (on) this.ui.toast('¡Apuntad@! 🤙', 'ok'); }
    catch (err) { if (!this.auth.isLoggedIn()) this.router.navigate(['/login']); else this.ui.error(err); }
  }
  async removeEvent(e: EventItem) {
    if (!(await this.ui.confirm('¿Cancelar esta quedada?', { ok: 'Cancelar quedada', danger: true }))) return;
    try { await this.content.deleteEvent(e.id); this.events.reload(); } catch (err) { this.ui.error(err); }
  }
  protected sp = (id: string) => SPORT[id as SportId] ?? SPORT.surf;
  protected day = (iso: string) => new Date(iso).getDate();
  protected month = (iso: string) => new Date(iso).toLocaleDateString('es-ES', { month: 'short' });
  protected time = (iso: string) => new Date(iso).toLocaleString('es-ES', { weekday: 'long', hour: '2-digit', minute: '2-digit' });
}
