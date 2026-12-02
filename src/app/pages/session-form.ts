/* Registrar / editar sesión. Las condiciones del mar se rellenan solas para esa fecha y hora */
import { Component, computed, inject, input, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { AlertsService } from '../core/alerts.service';
import { AuthService } from '../core/auth.service';
import { MAX_PHOTOS, MediaService } from '../core/media.service';
import { Session, SessionCond, SportId, Visibility } from '../core/models';
import { SPORT } from '../core/scoring';
import { SessionsService } from '../core/sessions.service';
import { SocialService } from '../core/social.service';
import { SpotsService } from '../core/spots.service';
import { UiService } from '../core/ui.service';
import { DIRS, geolocate, isoDate, num, pad } from '../core/utils';
import { parseVideo, SUPPORTED_VIDEO_HINT } from '../core/video';
import { WeatherService } from '../core/weather.service';
import { SpotSelect } from '../shared/spot-select';
import { BwSrc, Icon, SportPicker } from '../shared/ui';

const CROWD = [['vacío', '🏝️ Vacío'], ['poca', '🙂 Poca gente'], ['normal', '😐 Normal'], ['mucha', '😵 Mucha gente']];
const RATING = ['', 'Mala', 'Floja', 'Normal', 'Buena', '¡Épica!'];

@Component({
  selector: 'app-session-form',
  imports: [FormsModule, SportPicker, SpotSelect, Icon, BwSrc],
  template: `
    <div class="narrow">
      <div class="page-head compact"><h1>{{ id() ? 'Editar sesión' : 'Nueva sesión' }}</h1></div>
      @if (ready()) {
        <form (ngSubmit)="save()">
          <section class="card form-section">
            <h3><span class="step">1</span> ¿Qué y dónde?</h3>
            <app-sport-picker [value]="[s.sport]" [scroll]="true" (changed)="s.sport = $event[0] || s.sport" />
            <div class="field mt"><label>Spot</label>
              <app-spot-select [value]="s.spot_name ? { id: s.spot_id, name: s.spot_name } : null" [sport]="s.sport" placeholder="Elegir spot" (picked)="pickSpot($event)" />
              <button type="button" class="link-btn small" (click)="gps()">📍 Usar mi ubicación actual</button></div>
            <div class="grid-3">
              <div class="field"><label for="sf-d">Fecha</label><input id="sf-d" name="d" type="date" [(ngModel)]="s.date" [max]="today" (change)="autoCond()" required></div>
              <div class="field"><label for="sf-s">Desde</label><input id="sf-s" name="s" type="time" [(ngModel)]="s.start_time" (change)="autoCond()" required></div>
              <div class="field"><label for="sf-e">Hasta</label><input id="sf-e" name="e" type="time" [(ngModel)]="s.end_time" required></div>
            </div>
          </section>

          <section class="card form-section">
            <h3><span class="step">2</span> ¿Qué tal fue?</h3>
            <div class="rating-input" role="radiogroup" aria-label="Valoración">
              @for (n of [1, 2, 3, 4, 5]; track n) { <button type="button" [class.on]="n <= s.rating" (click)="s.rating = n" [attr.aria-label]="n + ' estrellas'">★</button> }
              <span class="rating-label">{{ ratingLabel[s.rating] }}</span>
            </div>
            <p class="small muted">Tu valoración es lo que enseña a la app qué condiciones te gustan.</p>
            <div class="field"><label>Gente en el agua</label>
              <div class="chips">@for (c of crowd; track c[0]) { <button type="button" class="chip" [class.active]="s.crowd === c[0]" (click)="s.crowd = c[0]">{{ c[1] }}</button> }</div></div>
            <div class="field"><label for="sf-b">Tabla / material</label>
              <input id="sf-b" name="b" [(ngModel)]="s.board" list="quiver" maxlength="80" placeholder="Ej. Fish 5'10'', cometa 9 m…">
              <datalist id="quiver">@for (q of quiver(); track q.id) { <option [value]="q.name"></option> }</datalist></div>
            <div class="field"><label for="sf-n">Notas</label><textarea id="sf-n" name="n" [(ngModel)]="s.notes" maxlength="2000" placeholder="Cómo estaba el pico, qué has trabajado, qué mejorar…"></textarea></div>
          </section>

          <section class="card form-section">
            <h3><span class="step">3</span> Condiciones
              <button type="button" class="btn btn-ghost btn-sm" (click)="autoCond(true)" [disabled]="loadingCond()">@if (loadingCond()) { <span class="spinner sm"></span> } @else { <app-icon name="refresh" [size]="14" /> } Rellenar solas</button></h3>
            @if (condMsg()) { <p class="small muted">{{ condMsg() }}</p> }
            <div class="grid-3">
              <div class="field"><label for="c-w">Olas (m)</label><input id="c-w" name="cw" inputmode="decimal" [ngModel]="c.waveH" (ngModelChange)="setC('waveH', $event)"></div>
              <div class="field"><label for="c-p">Periodo (s)</label><input id="c-p" name="cp" inputmode="decimal" [ngModel]="c.swellPeriod ?? c.wavePeriod" (ngModelChange)="setC('swellPeriod', $event)"></div>
              <div class="field"><label for="c-v">Viento (km/h)</label><input id="c-v" name="cv" inputmode="decimal" [ngModel]="c.wind" (ngModelChange)="setC('wind', $event)"></div>
              <div class="field"><label for="c-d">Viento del</label>
                <select id="c-d" name="cd" [ngModel]="dirKey(c.windDir)" (ngModelChange)="c.windDir = $event; s.cond_auto = false"><option [ngValue]="null">—</option>@for (d of dirs; track d[0]) { <option [ngValue]="d[1]">{{ d[0] }}</option> }</select></div>
              <div class="field"><label for="c-t">Agua (°C)</label><input id="c-t" name="ct" inputmode="decimal" [ngModel]="c.sst" (ngModelChange)="setC('sst', $event)"></div>
              <div class="field"><label for="c-a">Aire (°C)</label><input id="c-a" name="ca" inputmode="decimal" [ngModel]="c.temp" (ngModelChange)="setC('temp', $event)"></div>
            </div>
          </section>

          <section class="card form-section">
            <h3><span class="step">4</span> Fotos y vídeo</h3>
            <div class="photo-prev">
              @for (p of s.photos; track p; let i = $index) { <div class="ph"><img [bwSrc]="p" alt=""><button type="button" (click)="removeOld(i)">✕</button></div> }
              @for (p of previews(); track p; let i = $index) { <div class="ph"><img [src]="p" alt=""><button type="button" (click)="removeNew(i)">✕</button></div> }
              <label class="ph add-ph"><app-icon name="camera" [size]="26" /><input type="file" accept="image/*" multiple hidden (change)="addPhotos($event)"></label>
            </div>
            <div class="field mt"><label for="sf-v">Enlace de vídeo</label><input id="sf-v" name="v" type="url" [(ngModel)]="video" [placeholder]="'Enlace de ' + hint">
              @if (video.trim() && !parse(video)) { <p class="hint-err">Enlace no reconocido</p> }</div>
          </section>

          <section class="card form-section">
            <h3><span class="step">5</span> Privacidad</h3>
            <div class="chips">
              @for (v of vis; track v[0]) { <button type="button" class="chip" [class.active]="s.visibility === v[0]" (click)="s.visibility = $any(v[0])">{{ v[1] }}</button> }
            </div>
            @if (!id()) { <label class="check mt"><input type="checkbox" name="pub" [(ngModel)]="publish" [disabled]="s.visibility === 'private'"> Publicarla también en el feed</label> }
          </section>

          <div class="sticky-actions">
            <button type="button" class="btn btn-ghost" (click)="cancel()">Cancelar</button>
            <button class="btn btn-accent" [disabled]="busy()">@if (busy()) { <span class="spinner sm"></span> } Guardar sesión</button>
          </div>
        </form>
      } @else { <div class="skeleton" style="height:400px"></div> }
    </div>`
})
export class SessionFormPage {
  readonly id = input<string>('');
  readonly spotParam = input<string>('', { alias: 'spot' });
  private auth = inject(AuthService);
  private sessions = inject(SessionsService);
  private spots = inject(SpotsService);
  private wx = inject(WeatherService);
  private media = inject(MediaService);
  private social = inject(SocialService);
  private alerts = inject(AlertsService);
  private ui = inject(UiService);
  private router = inject(Router);
  protected crowd = CROWD;
  protected ratingLabel = RATING;
  protected dirs = DIRS;
  protected hint = SUPPORTED_VIDEO_HINT;
  protected vis: [Visibility, string][] = [['public', '🌍 Pública'], ['followers', '👥 Solo seguidores'], ['private', '🔒 Solo yo']];
  protected today = isoDate();
  protected parse = parseVideo;
  protected ready = signal(false);
  protected busy = signal(false);
  protected loadingCond = signal(false);
  protected condMsg = signal('');
  protected files = signal<File[]>([]);
  protected previews = signal<string[]>([]);
  protected quiver = computed(() => this.auth.profile()?.prefs?.quiver ?? []);
  private removedPhotos: string[] = [];
  publish = true;
  video = '';
  protected s!: Session;
  protected get c(): SessionCond { return this.s.cond; }

  async ngOnInit() {
    await this.spots.load();
    if (this.id()) {
      const s = await this.sessions.get(this.id());
      if (!s || s.user_id !== this.auth.uid()) { this.ui.toast('No puedes editar esta sesión', 'err'); this.router.navigateByUrl('/sesiones'); return; }
      this.s = structuredClone(s);
      this.s.cond ||= {};
      this.video = s.video_url || '';
    } else {
      const now = new Date();
      const a = this.spots.active();
      const sp = this.spotParam() ? await this.spots.fetch(this.spotParam()) : null;
      const sport = (this.auth.profile()?.sports?.[0] ?? 'surf') as SportId;
      this.s = {
        id: '', user_id: '', sport, spot_id: sp?.id ?? a.spotId ?? null, spot_name: sp?.name ?? a.name, lat: sp?.lat ?? a.lat, lng: sp?.lng ?? a.lng,
        orientation: sp?.orientation ?? a.orientation ?? null, date: isoDate(), start_time: `${pad(Math.max(0, now.getHours() - 2))}:00`, end_time: `${pad(now.getHours())}:00`,
        rating: 3, crowd: 'poca', board: '', notes: '', cond: {}, cond_auto: true, photos: [], video_url: null, visibility: 'public', created_at: ''
      };
      this.autoCond();
    }
    this.ready.set(true);
  }

  pickSpot(sp: { id: string; name: string; lat: number; lng: number; orientation: number | null; osm?: boolean; sports: SportId[] } | null) {
    if (!sp) { this.s.spot_id = null; this.s.spot_name = ''; return; }
    this.s.spot_id = sp.osm ? null : sp.id; this.s.spot_name = sp.name; this.s.lat = sp.lat; this.s.lng = sp.lng; this.s.orientation = sp.orientation;
    this.autoCond();
  }
  async gps() {
    try {
      const p = await geolocate();
      const near = this.spots.nearest(p, 1, null, 3)[0];
      if (near) this.pickSpot(near);
      else { Object.assign(this.s, { spot_id: null, spot_name: 'Mi ubicación', lat: p.lat, lng: p.lng, orientation: null }); this.autoCond(); }
    } catch { this.ui.toast('No se pudo obtener tu ubicación', 'err'); }
  }

  setC(k: keyof SessionCond, v: unknown) { (this.s.cond as Record<string, unknown>)[k] = num(v); this.s.cond_auto = false; }
  protected dirKey(d: number | null | undefined) { return d == null ? null : DIRS[Math.round((((d % 360) + 360) % 360) / 45) % 8][1]; }

  async autoCond(force = false) {
    if (this.s.lat == null || this.s.lng == null) return;
    if (!force && !this.s.cond_auto && Object.keys(this.s.cond).length) return;
    this.loadingCond.set(true);
    try {
      this.s.cond = await this.wx.at(this.s.lat, this.s.lng, this.s.orientation, this.s.date, this.s.start_time);
      this.s.cond_auto = true;
      this.condMsg.set('✅ Condiciones del modelo para esa hora. Puedes corregirlas si no cuadran con lo que viste.');
    } catch (e) { this.condMsg.set('No hay datos automáticos para esa fecha: ' + (e instanceof Error ? e.message : '')); }
    finally { this.loadingCond.set(false); }
  }

  addPhotos(ev: Event) {
    const input = ev.target as HTMLInputElement;
    const room = MAX_PHOTOS - this.s.photos.length - this.files().length;
    const add = [...(input.files || [])].filter(f => f.type.startsWith('image/')).slice(0, Math.max(0, room));
    this.files.update(f => [...f, ...add]);
    this.previews.update(p => [...p, ...add.map(f => URL.createObjectURL(f))]);
    input.value = '';
  }
  removeNew(i: number) { this.files.update(f => f.filter((_, j) => j !== i)); this.previews.update(p => p.filter((_, j) => j !== i)); }
  removeOld(i: number) { this.removedPhotos.push(this.s.photos[i]); this.s.photos = this.s.photos.filter((_, j) => j !== i); }

  async save() {
    if (this.s.end_time <= this.s.start_time) { this.ui.toast('La hora de fin debe ser posterior al inicio', 'err'); return; }
    if (this.video.trim() && !parseVideo(this.video)) { this.ui.toast('El enlace de vídeo no es válido', 'err'); return; }
    this.busy.set(true);
    try {
      const uploaded = this.files().length ? await this.media.uploadMany(this.files(), 'sessions') : [];
      const { id, created_at, user_id, ...rest } = this.s;
      void created_at; void user_id;
      const row = await this.sessions.save({ ...(id ? { id } : {}), ...rest, photos: [...this.s.photos, ...uploaded], video_url: parseVideo(this.video)?.url ?? null });
      if (this.removedPhotos.length) await this.media.remove(this.removedPhotos);
      if (!id && this.publish && this.s.visibility !== 'private') {
        const d = SPORT[row.sport];
        const text = `${d.emoji} Sesión de ${d.name.toLowerCase()}${row.spot_name ? ' en ' + row.spot_name : ''} · ${'★'.repeat(row.rating)}${row.notes ? '\n\n' + row.notes.slice(0, 500) : ''}`;
        await this.social.create({ text, sport: row.sport, kind: 'sesion', photos: [], photoUrls: row.photos, video_url: row.video_url, spot_id: row.spot_id, spot_name: row.spot_name, session_id: row.id }).catch(() => undefined);
      }
      this.alerts.syncLearned().catch(() => undefined);
      this.ui.toast('Sesión guardada 🤙', 'ok');
      this.router.navigate(['/sesion', row.id], { replaceUrl: true });
    } catch (e) { this.ui.error(e, 'No se pudo guardar'); }
    finally { this.busy.set(false); }
  }
  cancel() { history.back(); }
}
