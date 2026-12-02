/* Entrar, crear cuenta (con deportes favoritos) y recuperar contraseña */
import { Component, inject, input, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { AVATARS, USERNAME_RE } from '../core/auth/auth-provider';
import { AuthService } from '../core/auth.service';
import { SportId } from '../core/models';
import { UiService } from '../core/ui.service';
import { SportPicker } from '../shared/ui';

type Tab = 'login' | 'register' | 'reset';

@Component({
  selector: 'app-login',
  imports: [FormsModule, RouterLink, SportPicker],
  template: `
    <div class="login">
      <div class="login-card" [class.shake]="shake()">
        <a routerLink="/inicio" class="login-logo"><img src="img/logo.svg" alt="Be Water"></a>
        <p class="claim">La comunidad de los deportes de agua 🌊</p>
        @if (motivo()) { <p class="callout small">Crea tu cuenta o entra para <b>{{ motivo() }}</b>.</p> }

        @if (tab() !== 'reset') {
          <div class="tabs login-tabs">
            <button [class.active]="tab() === 'login'" (click)="tab.set('login'); error.set('')">Entrar</button>
            <button [class.active]="tab() === 'register'" (click)="tab.set('register'); error.set('')">Crear cuenta</button>
          </div>
        }

        @switch (tab()) {
          @case ('login') {
            <form (ngSubmit)="login()">
              <div class="field"><label for="l-e">{{ cloud ? 'Email' : 'Usuario o email' }}</label>
                <input id="l-e" name="e" [(ngModel)]="email" [type]="cloud ? 'email' : 'text'" autocomplete="username" required></div>
              <div class="field"><label for="l-p">Contraseña</label>
                <input id="l-p" name="p" type="password" [(ngModel)]="password" autocomplete="current-password" required></div>
              <div class="login-error">{{ error() }}</div>
              <button class="btn btn-primary" [disabled]="busy()">{{ busy() ? 'Entrando…' : 'Entrar' }}</button>
              @if (cloud) { <button type="button" class="link-btn center" (click)="tab.set('reset'); error.set('')">¿Has olvidado la contraseña?</button> }
            </form>
            @if (!cloud) { <p class="login-hint">Modo demo local: prueba con <b>demo / demo</b> o <b>admin / admin</b> (administrador).</p> }
          }
          @case ('register') {
            <form (ngSubmit)="register()">
              <div class="grid-2">
                <div class="field"><label for="r-n">Nombre</label><input id="r-n" name="n" [(ngModel)]="name" maxlength="40" required></div>
                <div class="field"><label for="r-u">Usuario</label>
                  <input id="r-u" name="u" [(ngModel)]="username" (blur)="checkUser()" maxlength="20" autocapitalize="off" placeholder="tu_usuario" required></div>
              </div>
              @if (userErr()) { <p class="hint-err">{{ userErr() }}</p> }
              <div class="field"><label for="r-e">Email</label><input id="r-e" name="e" type="email" [(ngModel)]="email" autocomplete="email" required></div>
              <div class="field"><label for="r-p">Contraseña (mínimo 6)</label><input id="r-p" name="p" type="password" [(ngModel)]="password" minlength="6" autocomplete="new-password" required></div>
              <div class="field"><label>Avatar</label>
                <div class="avatar-pick">@for (a of avatars; track a) { <button type="button" [class.on]="avatar === a" (click)="avatar = a">{{ a }}</button> }</div></div>
              <div class="field"><label>¿Qué deportes practicas? <span class="muted">(tu feed y tu previsión se adaptan)</span></label>
                <app-sport-picker [multi]="true" [value]="sports()" (changed)="sports.set($event)" /></div>
              <label class="check small"><input type="checkbox" name="t" [(ngModel)]="terms"> Acepto las <a routerLink="/legal" target="_blank">normas de la comunidad y la privacidad</a></label>
              <div class="login-error">{{ error() }}</div>
              <button class="btn btn-primary" [disabled]="busy() || !terms">{{ busy() ? 'Creando…' : 'Crear cuenta gratis' }}</button>
            </form>
          }
          @case ('reset') {
            <form (ngSubmit)="reset()">
              <p>Te enviaremos un email con un enlace para cambiar la contraseña.</p>
              <div class="field"><label for="x-e">Email</label><input id="x-e" name="e" type="email" [(ngModel)]="email" required></div>
              <div class="login-error">{{ error() }}</div>
              <button class="btn btn-primary" [disabled]="busy()">Enviar enlace</button>
              <button type="button" class="link-btn center" (click)="tab.set('login')">Volver</button>
            </form>
          }
        }
        <a class="guest-link" routerLink="/inicio">Seguir sin cuenta →</a>
      </div>
    </div>`
})
export class LoginPage {
  readonly redirect = input<string>('');
  readonly motivo = input<string>('');
  private auth = inject(AuthService);
  private router = inject(Router);
  private ui = inject(UiService);
  protected cloud = this.auth.mode === 'cloud';
  protected tab = signal<Tab>('login');
  protected busy = signal(false);
  protected error = signal('');
  protected userErr = signal('');
  protected shake = signal(false);
  protected sports = signal<SportId[]>([]);
  protected avatars = AVATARS;
  email = ''; password = ''; name = ''; username = ''; avatar = AVATARS[0]; terms = false;

  private fail(msg: string) { this.error.set(msg); this.shake.set(true); setTimeout(() => this.shake.set(false), 450); }
  private done() { this.router.navigateByUrl(this.redirect() || '/inicio'); }

  async login() {
    this.busy.set(true); this.error.set('');
    try { await this.auth.login(this.email, this.password); this.done(); }
    catch (e) { this.fail(e instanceof Error ? e.message : 'No se pudo entrar'); }
    finally { this.busy.set(false); }
  }

  async checkUser() {
    const u = this.username.trim().toLowerCase();
    this.username = u;
    if (!u) return this.userErr.set('');
    if (!USERNAME_RE.test(u)) return this.userErr.set('3-20 caracteres: letras minúsculas, números, punto o _');
    this.userErr.set((await this.auth.isUsernameFree(u)) ? '' : 'Ese usuario ya existe');
  }

  async register() {
    await this.checkUser();
    if (this.userErr()) return this.fail(this.userErr());
    if (!this.name.trim()) return this.fail('Escribe tu nombre');
    if (this.password.length < 6) return this.fail('La contraseña debe tener al menos 6 caracteres');
    if (!this.sports().length) return this.fail('Elige al menos un deporte');
    this.busy.set(true); this.error.set('');
    try {
      const r = await this.auth.register({ username: this.username, name: this.name.trim(), avatar: this.avatar, email: this.email.trim(), password: this.password, sports: this.sports() });
      if (r.needsConfirmation) { this.ui.toast('📧 Revisa tu email para confirmar la cuenta', 'ok'); this.tab.set('login'); }
      else { this.ui.toast('¡Bienvenid@ a Be Water! 🌊', 'ok'); this.done(); }
    } catch (e) { this.fail(e instanceof Error ? e.message : 'No se pudo crear la cuenta'); }
    finally { this.busy.set(false); }
  }

  async reset() {
    this.busy.set(true); this.error.set('');
    try { await this.auth.resetPassword(this.email); this.ui.toast('📧 Te hemos enviado el enlace', 'ok'); this.tab.set('login'); }
    catch (e) { this.fail(e instanceof Error ? e.message : 'No se pudo enviar'); }
    finally { this.busy.set(false); }
  }
}
