/* Mapa de spots por deporte + playas de OpenStreetMap + proponer spots */
import { Component, ElementRef, OnDestroy, afterNextRender, computed, effect, inject, input, linkedSignal, signal, viewChild } from '@angular/core';
import { Router } from '@angular/router';
import * as L from 'leaflet';
import { AuthService } from '../core/auth.service';
import { Spot, SportId } from '../core/models';
import { SPORT, sportOf } from '../core/scoring';
import { SpotsService } from '../core/spots.service';
import { UiService } from '../core/ui.service';
import { esc, geolocate } from '../core/utils';
import { SpotDraft, SpotEditor } from '../shared/spot-editor';
import { Icon, SportPicker } from '../shared/ui';

const pin = (color: string, txt: string, cls = '') =>
  L.divIcon({ className: '', html: `<div class="pin ${cls}" style="background:${color}"><span>${txt}</span></div>`, iconSize: [34, 34], iconAnchor: [17, 34], popupAnchor: [0, -30] });

@Component({
  selector: 'app-map',
  imports: [Icon, SportPicker, SpotEditor],
  template: `
    <div class="page-head compact"><h1>Mapa de spots</h1><span class="muted small">{{ visible().length }} spots</span></div>
    <app-sport-picker [value]="filter()" [allowAll]="true" [scroll]="true" (changed)="filter.set($event)" />
    <div class="map-page mt">
      <div #map id="map"></div>
      <div class="map-tools">
        <button class="btn btn-sm map-btn" (click)="me()" title="Mi ubicación"><app-icon name="target" [size]="18" /> Cerca de mí</button>
        <button class="btn btn-sm map-btn" (click)="beaches()" [disabled]="searching()" title="Buscar playas en OpenStreetMap">
          @if (searching()) { <span class="spinner sm"></span> } @else { 🏖️ } Playas aquí</button>
        <button class="btn btn-sm map-btn" (click)="toggleSat()">{{ sat() ? '🗺️ Mapa' : '🛰️ Satélite' }}</button>
      </div>
      <div class="map-hint">Toca un spot para ver su previsión. Mantén pulsado (o clic) en el mapa para proponer uno nuevo.</div>
    </div>
    @if (draft(); as d) { <app-spot-editor [draft]="d" (closed)="draft.set(null)" (saved)="suggest($event)" /> }`
})
export class MapPage implements OnDestroy {
  private el = viewChild.required<ElementRef<HTMLElement>>('map');
  private spots = inject(SpotsService);
  private ui = inject(UiService);
  private auth = inject(AuthService);
  private router = inject(Router);
  private map: L.Map | null = null;
  private layer = L.layerGroup();
  private osmLayer = L.layerGroup();
  private base!: { osm: L.TileLayer; sat: L.TileLayer };
  readonly deporte = input<string>('');
  protected filter = linkedSignal<SportId[]>(() => (this.deporte() in SPORT ? [this.deporte() as SportId] : []));
  protected sat = signal(false);
  protected searching = signal(false);
  protected draft = signal<SpotDraft | null>(null);
  protected visible = computed(() => { const f = this.filter()[0]; return this.spots.spots().filter(s => !f || s.sports.includes(f)); });

  constructor() {
    afterNextRender(() => this.init());
    effect(() => { const v = this.visible(); if (this.map) this.draw(v); });
  }

  private init() {
    const loc = this.spots.active();
    const map = (this.map = L.map(this.el().nativeElement, { zoomControl: true }).setView([loc.lat, loc.lng], 10));
    this.base = {
      osm: L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, attribution: '© OpenStreetMap' }).addTo(map),
      sat: L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}', { maxZoom: 19, attribution: 'Imágenes © Esri' })
    };
    this.layer.addTo(map);
    this.osmLayer.addTo(map);
    L.marker([loc.lat, loc.lng], { icon: pin('#16a34a', '★', 'active-loc'), zIndexOffset: 1000 }).bindPopup(`<b>${esc(loc.name)}</b><br><small>Spot activo</small>`).addTo(map);
    map.on('contextmenu', e => this.newSpot(e.latlng));
    map.on('click', e => {
      L.popup().setLatLng(e.latlng).setContent(`<div class="pop"><b>📍 ${e.latlng.lat.toFixed(4)}, ${e.latlng.lng.toFixed(4)}</b><div class="btns">
        <button class="btn btn-sm btn-primary" data-act="here">Previsión aquí</button><button class="btn btn-sm" data-act="new">Proponer spot</button></div></div>`).openOn(map);
      this.bindPopup(e.latlng, null);
    });
    this.draw(this.visible());
    setTimeout(() => map.invalidateSize(), 200);
  }

  private bindPopup(ll: L.LatLng, s: Spot | null) {
    setTimeout(() => {
      document.querySelectorAll<HTMLButtonElement>('.leaflet-popup [data-act]').forEach(b => b.onclick = () => {
        const act = b.dataset['act'];
        this.map?.closePopup();
        if (act === 'here') { this.spots.setActive({ name: s?.name || 'Punto del mapa', lat: ll.lat, lng: ll.lng, spotId: s && !s.osm ? s.id : null, orientation: s?.orientation ?? null }); this.router.navigate(['/prevision']); }
        if (act === 'spot' && s) this.router.navigate(['/spot', s.id]);
        if (act === 'new') this.newSpot(ll, s?.name);
        if (act === 'fav' && s) this.spots.toggleFav(s.id).then(() => this.ui.toast(this.spots.isFav(s.id) ? '⭐ Guardado en tus spots' : 'Quitado de tus spots')).catch(e => this.ui.error(e));
      });
    });
  }

  private draw(list: Spot[]) {
    this.layer.clearLayers();
    for (const s of list) {
      const d = sportOf(s.sports[0]);
      const m = L.marker([s.lat, s.lng], { icon: pin(d.color, d.emoji), title: s.name });
      m.bindPopup(`<div class="pop"><h4>${esc(s.name)}</h4><div class="small">${esc(s.region)} · ${s.sports.map(x => SPORT[x]?.emoji ?? '').join(' ')}</div>
        <p class="small">${esc(s.description.slice(0, 140))}${s.description.length > 140 ? '…' : ''}</p>
        <div class="btns"><button class="btn btn-sm btn-primary" data-act="here">Previsión</button><button class="btn btn-sm" data-act="spot">Ver spot</button>
        ${this.auth.isLoggedIn() ? `<button class="btn btn-sm" data-act="fav">${this.spots.isFav(s.id) ? '★' : '☆'}</button>` : ''}</div></div>`);
      m.on('popupopen', () => this.bindPopup(L.latLng(s.lat, s.lng), s));
      m.addTo(this.layer);
    }
  }

  toggleSat() {
    if (!this.map) return;
    const on = !this.sat();
    this.sat.set(on);
    if (on) { this.map.removeLayer(this.base.osm); this.base.sat.addTo(this.map); }
    else { this.map.removeLayer(this.base.sat); this.base.osm.addTo(this.map); }
  }

  async me() {
    try { const p = await geolocate(); this.map?.setView([p.lat, p.lng], 12); L.circleMarker([p.lat, p.lng], { radius: 8, color: '#fff', fillColor: '#2563eb', fillOpacity: 1 }).addTo(this.osmLayer); }
    catch { this.ui.toast('No se pudo obtener tu ubicación', 'err'); }
  }

  async beaches() {
    if (!this.map) return;
    const c = this.map.getCenter();
    this.searching.set(true);
    try {
      const list = await this.spots.osmBeaches({ lat: c.lat, lng: c.lng }, 15000);
      this.osmLayer.clearLayers();
      for (const b of list.slice(0, 40)) {
        const m = L.marker([b.lat, b.lng], { icon: pin('#64748b', '🏖️', 'osm') });
        m.bindPopup(`<div class="pop"><h4>${esc(b.name)}</h4><div class="small">Playa de OpenStreetMap</div><div class="btns"><button class="btn btn-sm btn-primary" data-act="here">Previsión</button><button class="btn btn-sm" data-act="new">Proponer como spot</button></div></div>`);
        m.on('popupopen', () => this.bindPopup(L.latLng(b.lat, b.lng), b));
        m.addTo(this.osmLayer);
      }
      this.ui.toast(list.length ? `${list.length} playas encontradas` : 'No hay playas en esta zona');
    } catch { this.ui.toast('No se pudo consultar OpenStreetMap', 'err'); }
    finally { this.searching.set(false); }
  }

  private newSpot(ll: L.LatLng, name = '') {
    if (!this.auth.isLoggedIn()) { this.ui.toast('Inicia sesión para proponer spots'); return; }
    this.draft.set({ name, lat: ll.lat, lng: ll.lng, sports: [], orientation: null, description: '', difficulty: 'todos', region: '' });
  }

  async suggest(d: SpotDraft) {
    try { await this.spots.suggest(d); this.draft.set(null); this.ui.toast('¡Gracias! Lo revisaremos y lo publicaremos pronto 🙌', 'ok'); }
    catch (e) { this.ui.error(e); }
  }

  ngOnDestroy() { this.map?.remove(); }
}
