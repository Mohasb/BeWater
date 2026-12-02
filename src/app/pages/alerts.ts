/* Avisos de condiciones + notificaciones push */
import { Component, computed, inject, input, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { AlertsService } from '../core/alerts.service';
import { AuthService } from '../core/auth.service';
import { SportId, WaveAlert } from '../core/models';
import { LEVELS, SPORT } from '../core/scoring';
import { SessionsService } from '../core/sessions.service';
import { SpotsService } from '../core/spots.service';
import { UiService } from '../core/ui.service';
import { SpotSelect } from '../shared/spot-select';
import { Empty, Icon, Modal, ScorePill, SportPicker } from '../shared/ui';

const THRESHOLDS = [{ v: 45, label: '👍 Decente' }, { v: 65, label: '🤙 Bueno' }, { v: 80, label: '🔥 Épico' }];

@Component({
  selector: 'app-alerts',
  imports: [FormsModule, RouterLink, Icon, Modal, SportPicker, SpotSelect, Empty, ScorePill],
  template: `
    <div class="page-head"><div><h1>🔔 Avisos</h1><p>Te avisamos cuando tu spot tenga condiciones a tu gusto.</p></div>
      <button class="btn btn-accent btn-sm" (click)="openNew()"><app-icon name="plus" [size]="16" /> Nuevo aviso</button></div>

    <div class="card push-card" [attr.data-state]="alerts.pushState()">
      @switch (alerts.pushState()) {
        @case ('on') { <div class="row between"><div><b>✅ Notificaciones push activadas</b><p class="small muted">Te llegarán al móvil aunque tengas la web cerrada.</p></div>
          <div class="row"><button class="btn btn-ghost btn-sm" (click)="test()">Probar</button><button class="btn btn-ghost btn-sm" (click)="alerts.disablePush()">Desactivar</button></div></div> }
        @case ('off') { <div class="row between"><div><b>📲 Activa las notificaciones</b><p class="small muted">Para recibir los avisos en el móvil con la web cerrada.</p></div><button class="btn btn-primary btn-sm" (click)="enable()">Activar</button></div> }
        @case ('working') { <p><span class="spinner sm"></span> Activando…</p> }
        @case ('denied') { <p>🚫 Has bloqueado las notificaciones para esta web. Actívalas en los ajustes del navegador (icono del candado junto a la dirección).</p> }
        @case ('unsupported') { <p>📱 Tu navegador no admite notificaciones push aquí. <b>En iPhone:</b> pulsa Compartir → «Añadir a pantalla de inicio» y abre Be Water desde ese icono. Mientras, verás los avisos al abrir la web.</p> }
        @case ('not-configured') { <p>ℹ️ Las notificaciones push aún no están configuradas en esta web: verás los avisos dentro de la web (inicio y esta página).</p> }
      }
    </div>

    @if (alerts.hits().length) {
      <div class="card alert-hit"><h3>Se cumplen ahora</h3>
        @for (h of alerts.hits(); track h.alert.id) { <p class="hit-line">{{ describe(h) }}</p> }</div>
    }

    <div class="cards mt">
      @for (a of alerts.alerts(); track a.id) {
        <div class="card alert-card" [class.off]="!a.active" [style.--c]="sp(a.sport).color">
          <div class="row between"><b>{{ sp(a.sport).emoji }} {{ sp(a.sport).name }}</b>
            <label class="switch"><input type="checkbox" [checked]="a.active" (change)="toggle(a)"><span></span></label></div>
          <p class="muted">📍 {{ a.spot_name }}</p>
          <p class="small">@if (a.mode === 'auto') { 🧠 <b>Automático</b>: cuando se parezca a tus mejores sesiones
            @if (!learned()[a.sport]) { <span class="muted">(mientras aprendo: «bueno» general)</span> } }
            @else { Cuando la nota sea <app-score [score]="a.min_score" [showLabel]="true" /> o más }
            · hasta {{ a.days_ahead === 0 ? 'hoy' : a.days_ahead + ' días vista' }}</p>
          @if (a.last_notified_at) { <p class="small muted">Último aviso: {{ fmt(a.last_notified_at) }}</p> }
          <div class="row"><button class="btn btn-ghost btn-sm" (click)="edit(a)"><app-icon name="edit" [size]="14" /> Editar</button>
            <button class="btn btn-danger btn-sm" (click)="remove(a)"><app-icon name="trash" [size]="14" /></button></div>
        </div>
      } @empty { <app-empty icon="🔔" title="No tienes avisos" text="Crea uno para tu spot favorito y olvídate de mirar el parte cada día."><button class="btn btn-accent" (click)="openNew()">Crear aviso</button></app-empty> }
    </div>
    <p class="small muted mt">El servidor revisa la previsión cada hora y te avisa como mucho una vez al día por aviso. <a routerLink="/articulo/como-leer-un-parte-de-olas">¿Cómo puntuamos?</a></p>

    @if (draft(); as d) {
      <app-modal [title]="d.id ? 'Editar aviso' : 'Nuevo aviso'" (closed)="draft.set(null)">
        <form (ngSubmit)="save()">
          <div class="field"><label>Deporte</label><app-sport-picker [value]="[d.sport!]" [scroll]="true" (changed)="patch({ sport: $event[0] || d.sport })" /></div>
          <div class="field"><label>Spot</label><app-spot-select [value]="d.spot_name ? { id: d.spot_id ?? null, name: d.spot_name } : null" [sport]="d.sport ?? null" [clearable]="false" (picked)="$event && patch({ spot_id: $event.osm ? null : $event.id, spot_name: $event.name, lat: $event.lat, lng: $event.lng, orientation: $event.orientation })" /></div>
          <div class="field"><label>¿Cuándo te aviso?</label>
            <div class="chips">
              <button type="button" class="chip" [class.active]="d.mode === 'auto'" (click)="patch({ mode: 'auto' })">🧠 Automático (aprende de mí)</button>
              @for (t of thresholds; track t.v) { <button type="button" class="chip" [class.active]="d.mode === 'manual' && d.min_score === t.v" (click)="patch({ mode: 'manual', min_score: t.v })">{{ t.label }} ({{ t.v }}+)</button> }
            </div>
            @if (d.mode === 'auto') { <p class="small muted">Usa tus sesiones valoradas con 4-5 ⭐. @if (!learned()[d.sport!]) { Aún no tengo bastantes de {{ sp(d.sport!).name.toLowerCase() }}: hasta entonces aviso con nota «buena» (65+). } </p> }
          </div>
          <div class="field"><label for="al-d">Con cuánta antelación</label>
            <select id="al-d" name="dd" [ngModel]="d.days_ahead" (ngModelChange)="patch({ days_ahead: +$event })">
              <option [ngValue]="0">Solo hoy</option><option [ngValue]="1">Hoy y mañana</option><option [ngValue]="2">Hasta 2 días</option><option [ngValue]="3">Hasta 3 días</option>
            </select></div>
          <div class="modal-actions"><button type="button" class="btn btn-ghost" (click)="draft.set(null)">Cancelar</button>
            <button class="btn btn-primary" [disabled]="!d.spot_name || busy()">Guardar aviso</button></div>
        </form>
      </app-modal>
    }`
})
export class AlertsPage {
  readonly nuevo = input<string>('');
  readonly deporte = input<string>('');
  readonly spot = input<string>('');
  protected alerts = inject(AlertsService);
  private auth = inject(AuthService);
  private sessions = inject(SessionsService);
  private spots = inject(SpotsService);
  private ui = inject(UiService);
  protected thresholds = THRESHOLDS;
  protected levels = LEVELS;
  protected draft = signal<Partial<WaveAlert> | null>(null);
  protected busy = signal(false);
  protected learned = this.sessions.learned;
  protected describe = AlertsService.describe;

  async ngOnInit() {
    await Promise.all([this.alerts.load(), this.sessions.loadMine(), this.spots.load()]);
    this.alerts.refreshPushState();
    this.alerts.check();
    if (this.nuevo()) {
      await this.openNew();
      const sp = this.spot() ? this.spots.byId(this.spot()) : null;
      if (sp) this.patch({ spot_id: sp.id, spot_name: sp.name, lat: sp.lat, lng: sp.lng, orientation: sp.orientation });
      if (this.deporte() in SPORT) this.patch({ sport: this.deporte() as SportId });
    }
  }

  async openNew() {
    const a = this.spots.active();
    this.draft.set({ sport: (this.auth.profile()?.sports?.[0] ?? 'surf') as SportId, spot_id: a.spotId ?? null, spot_name: a.name, lat: a.lat, lng: a.lng, orientation: a.orientation ?? null, mode: 'auto', min_score: 65, days_ahead: 1, active: true });
  }
  edit(a: WaveAlert) { this.draft.set({ ...a }); }
  patch(p: Partial<WaveAlert>) { this.draft.update(d => ({ ...d, ...p })); }

  async save() {
    const d = this.draft();
    if (!d) return;
    this.busy.set(true);
    try {
      const { learned, ...rest } = d;
      void learned;
      await this.alerts.save(rest);
      this.draft.set(null);
      this.ui.toast('Aviso guardado 🔔', 'ok');
      if (this.alerts.pushState() === 'off') this.ui.toast('Activa las notificaciones para recibirlo en el móvil');
      this.alerts.check();
    } catch (e) { this.ui.error(e); }
    finally { this.busy.set(false); }
  }
  async toggle(a: WaveAlert) { try { await this.alerts.save({ id: a.id, active: !a.active }); } catch (e) { this.ui.error(e); } }
  async remove(a: WaveAlert) {
    if (!(await this.ui.confirm('¿Eliminar este aviso?', { ok: 'Eliminar', danger: true }))) return;
    try { await this.alerts.remove(a.id); } catch (e) { this.ui.error(e); }
  }
  async enable() { try { await this.alerts.enablePush(); this.ui.toast('¡Notificaciones activadas! 📲', 'ok'); } catch (e) { this.ui.error(e); } }
  async test() { try { await this.alerts.testPush(); this.ui.toast('Enviada. Debería llegarte en unos segundos 📲', 'ok'); } catch (e) { this.ui.error(e); } }
  protected sp = (id: string) => SPORT[id as SportId] ?? SPORT.surf;
  protected fmt = (iso: string) => new Date(iso).toLocaleString('es-ES', { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
  protected hits = computed(() => this.alerts.hits());
}
