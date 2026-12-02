/* Ajustes: perfil, deportes, material, notificaciones, apariencia, cuenta */
import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { AlertsService } from '../core/alerts.service';
import { AuthService } from '../core/auth.service';
import { AVATARS } from '../core/auth/auth-provider';
import { MediaService } from '../core/media.service';
import { Prefs, Profile, QuiverItem, SportId } from '../core/models';
import { SPORT } from '../core/scoring';
import { SessionsService } from '../core/sessions.service';
import { SocialService } from '../core/social.service';
import { SpotsService } from '../core/spots.service';
import { UiService } from '../core/ui.service';
import { download, uid } from '../core/utils';
import { Avatar, Icon, SportPicker } from '../shared/ui';

const LEVELS = [['iniciacion', '🐣 Iniciación'], ['intermedio', '🌊 Intermedio'], ['avanzado', '🔥 Avanzado'], ['pro', '🏆 Pro / competición']];
const NOTIFY: { k: keyof NonNullable<Prefs['notify']>; label: string }[] = [
  { k: 'alerts', label: '🌊 Avisos de olas / condiciones' }, { k: 'messages', label: '✉️ Mensajes privados' },
  { k: 'comments', label: '💬 Comentarios en tus publicaciones' }, { k: 'likes', label: '❤️ Me gusta' }, { k: 'follows', label: '👋 Nuevos seguidores' }
];

@Component({
  selector: 'app-settings',
  imports: [FormsModule, RouterLink, Avatar, Icon, SportPicker],
  template: `
    <div class="narrow settings">
      <div class="page-head compact"><h1>⚙️ Ajustes</h1>
        @if (auth.profile(); as me) { <a class="btn btn-ghost btn-sm" [routerLink]="['/u', me.username]">Ver mi perfil</a> }</div>

      @if (draft(); as d) {
        <section class="card">
          <h2>Perfil</h2>
          <div class="avatar-edit">
            <app-avatar [profile]="d" [size]="84" />
            <div class="col">
              <label class="btn btn-ghost btn-sm"><app-icon name="camera" [size]="16" /> {{ d.avatar_url ? 'Cambiar foto' : 'Subir foto' }}
                <input type="file" accept="image/*" hidden (change)="photo($any($event.target))"></label>
              @if (d.avatar_url) { <button class="btn btn-ghost btn-sm" (click)="patch({ avatar_url: null })">Usar emoji</button> }
            </div>
          </div>
          @if (!d.avatar_url) {
            <div class="emoji-pick">@for (a of avatars; track a) { <button type="button" [class.active]="d.avatar === a" (click)="patch({ avatar: a })">{{ a }}</button> }</div>
          }
          <div class="field"><label for="s-n">Nombre</label><input id="s-n" [ngModel]="d.name" (ngModelChange)="patch({ name: $event })" maxlength="50"></div>
          <div class="field"><label>Usuario</label><input [value]="'@' + d.username" disabled><small class="muted">El nombre de usuario no se puede cambiar.</small></div>
          <div class="field"><label for="s-b">Bio</label><textarea id="s-b" rows="3" [ngModel]="d.bio" (ngModelChange)="patch({ bio: $event })" maxlength="300" placeholder="Quién eres, dónde sueles meterte al agua…"></textarea></div>
          <div class="grid-2">
            <div class="field"><label for="s-l">Zona</label><input id="s-l" [ngModel]="d.location" (ngModelChange)="patch({ location: $event })" maxlength="60" placeholder="Ej. Alicante"></div>
            <div class="field"><label for="s-lv">Nivel</label><select id="s-lv" [ngModel]="d.level" (ngModelChange)="patch({ level: $event })">
              @for (l of levels; track l[0]) { <option [value]="l[0]">{{ l[1] }}</option> }</select></div>
            <div class="field"><label for="s-i">Instagram</label><input id="s-i" [ngModel]="d.instagram" (ngModelChange)="patch({ instagram: $event.replace('@', '').trim() })" maxlength="40" placeholder="usuario"></div>
            <div class="field"><label for="s-w">Web</label><input id="s-w" type="url" [ngModel]="d.website" (ngModelChange)="patch({ website: $event })" maxlength="120" placeholder="https://"></div>
          </div>
          <div class="field"><label>Mis deportes <small class="muted">(personalizan tu feed, la previsión y el inicio)</small></label>
            <app-sport-picker [value]="d.sports" [multi]="true" (changed)="patch({ sports: $event })" /></div>
          <div class="row end"><button class="btn btn-primary" [disabled]="busy() || !dirty()" (click)="save()">Guardar perfil</button></div>
        </section>

        <section class="card">
          <h2>🏄 Mi material (quiver)</h2>
          <p class="small muted">Tus tablas, cometas, velas… Podrás elegirlas al registrar una sesión y ver con cuál vas mejor.</p>
          @for (q of quiver(); track q.id) {
            <div class="quiver-row"><span>{{ sp(q.sport).emoji }}</span><span><b>{{ q.name }}</b>@if (q.notes) { <small class="muted"> · {{ q.notes }}</small> }</span>
              <button class="btn btn-ghost btn-icon btn-sm" (click)="removeQuiver(q)" aria-label="Quitar"><app-icon name="trash" [size]="14" /></button></div>
          } @empty { <p class="muted small">Aún no has añadido material.</p> }
          <form class="quiver-form" (ngSubmit)="addQuiver()">
            <select name="qs" [(ngModel)]="qSport" aria-label="Deporte">@for (s of mySports(); track s) { <option [value]="s">{{ sp(s).emoji }} {{ sp(s).name }}</option> }</select>
            <input name="qn" [(ngModel)]="qName" placeholder="Ej. Skim Victoria 50" maxlength="60" aria-label="Nombre">
            <input name="qo" [(ngModel)]="qNotes" placeholder="Notas (medidas, litros…)" maxlength="80" aria-label="Notas">
            <button class="btn btn-ghost" [disabled]="!qName.trim()">Añadir</button>
          </form>
        </section>

        <section class="card">
          <h2>🔔 Notificaciones</h2>
          <div class="row between push-line">
            <span>📲 Push en este dispositivo: <b>{{ pushLabel() }}</b></span>
            @if (alerts.pushState() === 'off') { <button class="btn btn-primary btn-sm" (click)="enablePush()">Activar</button> }
            @if (alerts.pushState() === 'on') { <button class="btn btn-ghost btn-sm" (click)="alerts.disablePush()">Desactivar</button> }
          </div>
          <p class="small muted">Elige qué te llega como notificación push (dentro de la web las verás siempre en la campana):</p>
          @for (n of notify; track n.k) {
            <label class="switch-row"><span>{{ n.label }}</span><span class="switch"><input type="checkbox" [checked]="notifyOn(n.k)" (change)="setNotify(n.k, $any($event.target).checked)"><span></span></span></label>
          }
          <a class="btn btn-ghost btn-sm mt" routerLink="/alertas">Gestionar mis avisos de olas →</a>
        </section>

        <section class="card">
          <h2>📍 Ubicación</h2>
          <p>Spot por defecto: <b>{{ spots.active().name }}</b></p>
          <div class="row wrap">
            <button class="btn btn-ghost btn-sm" (click)="ui.locationPickerOpen.set(true)">Cambiar spot</button>
            <button class="btn btn-ghost btn-sm" (click)="saveHome()">Guardar como mi playa de casa</button>
          </div>
          @if (prefs().homeLoc; as h) { <p class="small muted">Playa de casa: {{ h.name }}</p> }
        </section>

        <section class="card">
          <h2>🎨 Apariencia</h2>
          <div class="chips">
            <button class="chip" [class.active]="ui.theme() === 'auto'" (click)="ui.setTheme('auto')">📱 Automático</button>
            <button class="chip" [class.active]="ui.theme() === 'light'" (click)="ui.setTheme('light')">☀️ Claro</button>
            <button class="chip" [class.active]="ui.theme() === 'dark'" (click)="ui.setTheme('dark')">🌙 Oscuro</button>
          </div>
        </section>

        <section class="card">
          <h2>🔐 Cuenta</h2>
          <p class="small muted">Correo: {{ auth.user()?.email }}</p>
          <form class="row wrap" (ngSubmit)="changePassword()">
            <input type="password" name="pw" [(ngModel)]="pw" placeholder="Nueva contraseña (mín. 6)" autocomplete="new-password" minlength="6" aria-label="Nueva contraseña">
            <button class="btn btn-ghost btn-sm" [disabled]="pw.length < 6">Cambiar contraseña</button>
          </form>
          <div class="row wrap mt">
            <button class="btn btn-ghost btn-sm" (click)="exportData()"><app-icon name="download" [size]="14" /> Descargar mis datos</button>
            <button class="btn btn-ghost btn-sm" (click)="logout()"><app-icon name="logout" [size]="14" /> Cerrar sesión</button>
            <button class="btn btn-danger btn-sm" (click)="deleteAccount()">Eliminar mi cuenta</button>
          </div>
          <p class="small muted mt"><a routerLink="/legal">Privacidad y normas de la comunidad</a></p>
        </section>
      }
    </div>`
})
export class SettingsPage {
  protected auth = inject(AuthService);
  protected alerts = inject(AlertsService);
  protected spots = inject(SpotsService);
  protected ui = inject(UiService);
  private media = inject(MediaService);
  private sessions = inject(SessionsService);
  private social = inject(SocialService);
  private router = inject(Router);

  protected avatars = AVATARS;
  protected levels = LEVELS;
  protected notify = NOTIFY;
  protected draft = signal<Profile | null>(this.auth.profile() ? { ...this.auth.profile()! } : null);
  protected dirty = signal(false);
  protected busy = signal(false);
  protected pw = '';
  protected qSport: SportId = (this.auth.profile()?.sports?.[0] ?? 'surf') as SportId;
  protected qName = '';
  protected qNotes = '';

  constructor() { this.alerts.refreshPushState(); }

  protected prefs = () => this.auth.profile()?.prefs ?? {};
  protected quiver = () => this.prefs().quiver ?? [];
  protected mySports = () => { const s = this.auth.profile()?.sports ?? []; return (s.length ? s : ['surf', 'skimboard']) as SportId[]; };
  protected sp = (id: string) => SPORT[id as SportId] ?? SPORT.surf;
  protected pushLabel = () => ({ on: 'activadas', off: 'desactivadas', denied: 'bloqueadas en el navegador', unsupported: 'no disponibles en este navegador', 'not-configured': 'no configuradas en la web', working: 'activando…' })[this.alerts.pushState()];

  patch(p: Partial<Profile>) { this.draft.update(d => (d ? { ...d, ...p } : d)); this.dirty.set(true); }

  async photo(input: HTMLInputElement) {
    const f = input.files?.[0];
    input.value = '';
    if (!f) return;
    this.busy.set(true);
    try {
      const old = this.draft()?.avatar_url;
      const url = await this.media.uploadImage(f, 'avatars', 400);
      this.patch({ avatar_url: url });
      await this.save();
      if (old) this.media.remove([old]);
    } catch (e) { this.ui.error(e); }
    finally { this.busy.set(false); }
  }

  async save() {
    const d = this.draft();
    if (!d) return;
    if (!d.name.trim()) { this.ui.toast('Pon un nombre', 'err'); return; }
    if (d.website && !/^https?:\/\//.test(d.website)) d.website = 'https://' + d.website;
    this.busy.set(true);
    try {
      await this.auth.updateProfile({ name: d.name.trim(), avatar: d.avatar, avatar_url: d.avatar_url, bio: d.bio, location: d.location, level: d.level, instagram: d.instagram, website: d.website, sports: d.sports });
      this.dirty.set(false);
      this.ui.toast('Perfil guardado', 'ok');
    } catch (e) { this.ui.error(e); }
    finally { this.busy.set(false); }
  }

  private savePrefs(p: Partial<Prefs>) { return this.auth.updateProfile({ prefs: { ...this.prefs(), ...p } }).catch(e => this.ui.error(e)); }

  addQuiver() {
    const item: QuiverItem = { id: uid(), sport: this.qSport, name: this.qName.trim(), notes: this.qNotes.trim() };
    this.savePrefs({ quiver: [...this.quiver(), item] });
    this.qName = ''; this.qNotes = '';
  }
  removeQuiver(q: QuiverItem) { this.savePrefs({ quiver: this.quiver().filter(x => x.id !== q.id) }); }

  notifyOn(k: string) { return (this.prefs().notify as Record<string, boolean> | undefined)?.[k] !== false; }
  setNotify(k: string, on: boolean) { this.savePrefs({ notify: { ...this.prefs().notify, [k]: on } }); }

  async enablePush() { try { await this.alerts.enablePush(); this.ui.toast('¡Notificaciones activadas!', 'ok'); } catch (e) { this.ui.error(e); } }

  saveHome() { this.savePrefs({ homeLoc: this.spots.active() }).then(() => this.ui.toast('Guardada como tu playa de casa', 'ok')); }

  async changePassword() {
    try { await this.auth.updatePassword(this.pw); this.pw = ''; this.ui.toast('Contraseña cambiada', 'ok'); } catch (e) { this.ui.error(e); }
  }

  async exportData() {
    const me = this.auth.profile();
    if (!me) return;
    try {
      await this.sessions.loadMine(true);
      await this.alerts.load(true);
      const posts = await this.social.byUser(me.id, 0);
      download(`bewater-${me.username}.json`, JSON.stringify({ exportado: new Date().toISOString(), perfil: me, sesiones: this.sessions.mine(), avisos: this.alerts.alerts(), publicaciones: posts }, null, 2));
    } catch (e) { this.ui.error(e); }
  }

  async logout() { await this.auth.logout(); this.router.navigateByUrl('/inicio'); }

  async deleteAccount() {
    const me = this.auth.profile();
    if (!me) return;
    const t = await this.ui.prompt(`Esto borra tu cuenta, sesiones, publicaciones, mensajes y fotos para siempre. Escribe tu usuario (${me.username}) para confirmar:`, { ok: 'Eliminar para siempre', placeholder: me.username });
    if (t?.trim().toLowerCase() !== me.username) { if (t != null) this.ui.toast('El usuario no coincide', 'err'); return; }
    try {
      // Primero las fotos (Storage), luego los datos (RPC en la base de datos)
      await this.sessions.loadMine(true);
      const posts = await this.social.byUser(me.id, 0).catch(() => []);
      await this.media.remove([me.avatar_url, ...posts.flatMap(p => p.photos || []), ...this.sessions.mine().flatMap(s => s.photos || [])]).catch(() => undefined);
      await this.auth.deleteAccount(); this.ui.toast('Cuenta eliminada. ¡Hasta pronto! 🌊'); this.router.navigateByUrl('/inicio'); } catch (e) { this.ui.error(e); }
  }
}
