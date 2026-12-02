/* Elegir el spot activo: playa más cercana (GPS), buscar spots o lugares, favoritos */
import { Component, computed, inject, output, signal } from '@angular/core';
import { DecimalPipe } from '@angular/common';
import { RouterLink } from '@angular/router';
import { Loc, Spot } from '../core/models';
import { SpotsService } from '../core/spots.service';
import { UiService } from '../core/ui.service';
import { WeatherService } from '../core/weather.service';
import { Icon, Modal } from '../shared/ui';

@Component({
  selector: 'app-location-picker',
  imports: [Modal, Icon, RouterLink, DecimalPipe],
  template: `
    <app-modal title="📍 Elige tu spot" (closed)="closed.emit()">
      <button class="btn btn-primary" style="width:100%" [disabled]="spots.locating()" (click)="gps()">
        @if (spots.locating()) { <span class="spinner sm"></span> Buscando la playa más cercana… } @else { <app-icon name="target" /> Playa más cercana a mí }
      </button>
      <div class="field mt">
        <label for="pl-q">Buscar spot o lugar</label>
        <input id="pl-q" placeholder="Ej. Zarautz, Tarifa, San Juan…" autocomplete="off" (input)="search($any($event.target).value)">
      </div>
      @if (q()) {
        <div class="pick-list">
          @for (s of spotResults(); track s.id) { <button class="btn btn-ghost btn-sm" (click)="chooseSpot(s)">🏄 {{ s.name }} <span class="muted small">· {{ s.region }}</span></button> }
          @if (searching()) { <div class="loading-box"><span class="spinner"></span> Buscando lugares…</div> }
          @for (r of places(); track r.name) { <button class="btn btn-ghost btn-sm" (click)="choosePlace(r)">🔎 {{ r.name }}</button> }
        </div>
      }
      @if (spots.favorites().length) {
        <h3 class="mt">⭐ Mis spots</h3>
        <div class="pick-list">@for (s of spots.favorites(); track s.id) { <button class="btn btn-ghost btn-sm" (click)="chooseSpot(s)">{{ s.name }}</button> }</div>
      }
      @if (near().length) {
        <h3 class="mt">Cerca de {{ spots.active().name }}</h3>
        <div class="pick-list">@for (s of near(); track s.id) { <button class="btn btn-ghost btn-sm" (click)="chooseSpot(s)">📌 {{ s.name }} <span class="muted small">· {{ s.distKm! < 1 ? 'aquí' : (s.distKm! | number: '1.0-0') + ' km' }}</span></button> }</div>
      }
      <div class="modal-actions"><a class="btn" routerLink="/mapa" (click)="closed.emit()"><app-icon name="map" /> Elegir en el mapa</a></div>
    </app-modal>`
})
export class LocationPicker {
  readonly closed = output<void>();
  protected spots = inject(SpotsService);
  private ui = inject(UiService);
  private wx = inject(WeatherService);
  protected q = signal('');
  protected places = signal<Loc[]>([]);
  protected searching = signal(false);
  protected spotResults = computed(() => this.spots.search(this.q()));
  protected near = computed(() => this.spots.nearest(this.spots.active(), 6).filter(s => s.id !== this.spots.active().spotId));
  private timer: ReturnType<typeof setTimeout> | undefined;

  chooseSpot(s: Spot) { this.spots.setActiveSpot(s); this.ui.toast('Spot: ' + s.name); this.closed.emit(); }
  choosePlace(l: Loc) {
    // Un lugar buscado: si hay un spot a menos de 15 km, mejor el spot (tiene orientación)
    const s = this.spots.nearest(l, 1, null, 15)[0];
    if (s) this.chooseSpot(s);
    else { this.spots.setActive({ ...l, orientation: null }); this.ui.toast('Ubicación: ' + l.name); this.closed.emit(); }
  }
  async gps() {
    try { const l = await this.spots.locate(); this.ui.toast('📍 ' + l.name, 'ok'); this.closed.emit(); }
    catch { this.ui.toast('No se pudo obtener tu ubicación. Revisa los permisos del navegador', 'err'); }
  }
  search(v: string) {
    this.q.set(v.trim());
    clearTimeout(this.timer);
    if (v.trim().length < 3) { this.places.set([]); return; }
    this.timer = setTimeout(async () => {
      this.searching.set(true);
      try { this.places.set(await this.wx.geocode(v.trim())); } catch { /* sin conexión */ }
      finally { this.searching.set(false); }
    }, 400);
  }
}
