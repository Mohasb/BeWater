/*
 * Spots: los de la base de datos (aprobados por el admin) + playas cercanas de
 * OpenStreetMap (Overpass API) cuando no hay ningún spot cerca de ti.
 * También guarda la "ubicación activa" (spot de la previsión) y la detecta
 * automáticamente la primera vez: GPS → spot más cercano → playa de OSM.
 */
import { Injectable, computed, inject, signal } from '@angular/core';
import { AuthService } from './auth.service';
import { Db, eq } from './db/db';
import { Loc, Spot, SportId } from './models';
import { distKm, geolocate, normalize } from './utils';

const LOC_KEY = 'bw:loc';
export const DEFAULT_LOC: Loc = { name: 'Alicante · Playa de San Juan', lat: 38.395, lng: -0.418, orientation: 115 };

@Injectable({ providedIn: 'root' })
export class SpotsService {
  private db = inject(Db);
  private auth = inject(AuthService);

  readonly spots = signal<Spot[]>([]);
  readonly loaded = signal(false);
  private loading: Promise<void> | null = null;

  /** Ubicación activa (spot que se muestra en inicio y previsión) */
  readonly active = signal<Loc>(this.readLoc() ?? DEFAULT_LOC);
  readonly locating = signal(false);
  readonly favorites = computed(() => {
    const ids = this.auth.profile()?.prefs?.favSpots || [];
    return this.spots().filter(s => ids.includes(s.id));
  });

  private readLoc(): Loc | null { try { return JSON.parse(localStorage.getItem(LOC_KEY) || 'null'); } catch { return null; } }

  /** Carga los spots aprobados (una vez; `force` para recargar) */
  load(force = false): Promise<void> {
    if (this.loading && !force) return this.loading;
    this.loading = this.db.select<Spot>('spots', { where: [eq('approved', true)], order: [{ col: 'name', asc: true }], limit: 2000 })
      .then(rows => { this.spots.set(rows); this.loaded.set(true); })
      .catch(e => { console.error(e); this.loaded.set(true); });
    return this.loading;
  }

  byId(id: string | null | undefined) { return id ? this.spots().find(s => s.id === id) ?? null : null; }
  async fetch(id: string): Promise<Spot | null> {
    await this.load();
    return this.byId(id) ?? (await this.db.one<Spot>('spots', [eq('id', id)]));
  }

  setActive(l: Loc) {
    this.active.set(l);
    try { localStorage.setItem(LOC_KEY, JSON.stringify(l)); } catch { /* sin almacenamiento */ }
  }
  setActiveSpot(s: Spot) { this.setActive({ name: s.name, lat: s.lat, lng: s.lng, spotId: s.osm ? null : s.id, orientation: s.orientation }); }

  /** Spots más cercanos a un punto (opcionalmente de un deporte) */
  nearest(p: { lat: number; lng: number }, n = 5, sport?: SportId | null, maxKm = Infinity): Spot[] {
    return this.spots()
      .filter(s => !sport || s.sports.includes(sport))
      .map(s => ({ ...s, distKm: distKm(p, s) }))
      .filter(s => s.distKm! <= maxKm)
      .sort((a, b) => a.distKm! - b.distKm!)
      .slice(0, n);
  }

  search(q: string, n = 12): Spot[] {
    const t = normalize(q.trim());
    if (!t) return [];
    return this.spots().filter(s => normalize(s.name + ' ' + s.region).includes(t)).slice(0, n);
  }

  /** Playas reales de OpenStreetMap cerca de un punto */
  async osmBeaches(p: { lat: number; lng: number }, radiusM = 20000): Promise<Spot[]> {
    const q = `[out:json][timeout:20];(way["natural"="beach"](around:${radiusM},${p.lat},${p.lng});relation["natural"="beach"](around:${radiusM},${p.lat},${p.lng});node["natural"="beach"](around:${radiusM},${p.lat},${p.lng}););out center 40;`;
    const r = await fetch('https://overpass-api.de/api/interpreter', { method: 'POST', body: 'data=' + encodeURIComponent(q), headers: { 'Content-Type': 'application/x-www-form-urlencoded' } });
    if (!r.ok) throw new Error('No se pudieron buscar playas');
    const d = await r.json();
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    return (d.elements || []).map((e: any) => {
      const lat = e.center?.lat ?? e.lat, lng = e.center?.lon ?? e.lon;
      return {
        id: 'osm-' + e.id, name: e.tags?.name || 'Playa sin nombre', lat, lng, sports: [], orientation: null,
        description: 'Playa de OpenStreetMap', difficulty: 'todos', region: '', photo_url: null, created_by: null, approved: true,
        created_at: '', osm: true, distKm: distKm(p, { lat, lng })
      } as Spot;
    }).filter((s: Spot) => s.lat != null).sort((a: Spot, b: Spot) => a.distKm! - b.distKm!);
  }

  /**
   * Detecta la playa más cercana a ti: GPS → spot de Be Water a menos de 25 km
   * → playa de OpenStreetMap → tu propia ubicación.
   */
  async locate(): Promise<Loc> {
    this.locating.set(true);
    try {
      const p = await geolocate();
      await this.load();
      const near = this.nearest(p, 1, null, 25)[0];
      if (near) { this.setActiveSpot(near); return this.active(); }
      const beach = (await this.osmBeaches(p).catch(() => []))[0];
      if (beach) { this.setActiveSpot(beach); return this.active(); }
      this.setActive({ name: 'Mi ubicación', ...p, orientation: null });
      return this.active();
    } finally { this.locating.set(false); }
  }

  /** Primera visita: intenta localizar sin molestar si el usuario dice que no */
  async autoLocateOnce() {
    if (this.readLoc()) return;
    try { await this.locate(); } catch { /* permiso denegado: se queda el spot por defecto */ }
  }

  /* ---- Favoritos (ajustes privados del perfil) ---- */
  isFav(id: string) { return (this.auth.profile()?.prefs?.favSpots || []).includes(id); }
  async toggleFav(id: string) {
    const p = this.auth.profile();
    if (!p) throw new Error('Inicia sesión para guardar spots');
    const fav = p.prefs.favSpots || [];
    await this.auth.updateProfile({ prefs: { ...p.prefs, favSpots: fav.includes(id) ? fav.filter(x => x !== id) : [...fav, id] } });
  }

  /* ---- Proponer / editar spots ---- */
  async suggest(s: Partial<Spot>): Promise<Spot> {
    const [row] = await this.db.insert<Spot>('spots', { ...s, created_by: this.auth.uid(), approved: false });
    return row;
  }
  async save(id: string, patch: Partial<Spot>) {
    await this.db.update<Spot>('spots', [eq('id', id)], patch);
    await this.load(true);
  }
  async remove(id: string) {
    await this.db.remove('spots', [eq('id', id)]);
    this.spots.update(l => l.filter(s => s.id !== id));
  }
}
