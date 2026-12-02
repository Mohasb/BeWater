import { Component, effect, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterOutlet } from '@angular/router';
import { SwUpdate, VersionReadyEvent } from '@angular/service-worker';
import { filter } from 'rxjs';
import { AnalyticsService } from './core/analytics.service';
import { AuthService } from './core/auth.service';
import { InboxService } from './core/inbox.service';
import { SocialService } from './core/social.service';
import { UiService } from './core/ui.service';
import { BwSrc, Icon, Modal } from './shared/ui';

/** Raíz: router + capas globales (toasts, diálogos, visor de fotos, nueva contraseña) */
@Component({
  selector: 'app-root',
  imports: [RouterOutlet, Modal, Icon, BwSrc, FormsModule],
  template: `
    <router-outlet />

    <div class="toasts" aria-live="polite">
      @for (t of ui.toasts(); track t.id) { <div class="toast" [class]="'toast ' + t.type">{{ t.msg }}</div> }
    </div>

    @if (ui.confirmReq(); as c) {
      <app-modal (closed)="ui.answer(false)">
        <p class="dialog-msg">{{ c.msg }}</p>
        <div class="modal-actions">
          <button class="btn btn-ghost" (click)="ui.answer(false)">Cancelar</button>
          <button class="btn" [class.btn-danger]="c.danger" [class.btn-primary]="!c.danger" (click)="ui.answer(true)">{{ c.ok }}</button>
        </div>
      </app-modal>
    }

    @if (ui.promptReq(); as p) {
      <app-modal (closed)="ui.answerPrompt(null)">
        <form (ngSubmit)="ui.answerPrompt(promptText)">
          <p class="dialog-msg">{{ p.msg }}</p>
          @if (p.multiline) { <textarea name="pt" [(ngModel)]="promptText" [placeholder]="p.placeholder" maxlength="2000" autofocus></textarea> }
          @else { <input name="pt" [(ngModel)]="promptText" [placeholder]="p.placeholder" autofocus> }
          <div class="modal-actions">
            <button type="button" class="btn btn-ghost" (click)="ui.answerPrompt(null)">Cancelar</button>
            <button class="btn btn-primary" [disabled]="!promptText.trim()">{{ p.ok }}</button>
          </div>
        </form>
      </app-modal>
    }

    @if (ui.lightbox(); as lb) {
      <div class="lightbox" (click)="ui.lightbox.set(null)" (keydown.escape)="ui.lightbox.set(null)" tabindex="-1">
        <img [bwSrc]="lb.photos[lb.index]" alt="Foto" (click)="$event.stopPropagation()">
        <button class="lb-close" aria-label="Cerrar"><app-icon name="x" [size]="26" /></button>
        @if (lb.photos.length > 1) {
          <button class="lb-nav prev" aria-label="Anterior" (click)="$event.stopPropagation(); go(-1)">‹</button>
          <button class="lb-nav next" aria-label="Siguiente" (click)="$event.stopPropagation(); go(1)">›</button>
          <span class="lb-count">{{ lb.index + 1 }} / {{ lb.photos.length }}</span>
        }
      </div>
    }

    @if (auth.recovering()) {
      <app-modal title="🔑 Nueva contraseña" (closed)="auth.recovering.set(false)">
        <form (ngSubmit)="savePassword()">
          <div class="field"><label for="np">Escribe tu nueva contraseña</label>
            <input id="np" name="np" type="password" minlength="6" autocomplete="new-password" [(ngModel)]="newPass" required></div>
          <div class="modal-actions"><button class="btn btn-primary" [disabled]="newPass.length < 6 || saving()">Guardar contraseña</button></div>
        </form>
      </app-modal>
    }`
})
export class App {
  protected ui = inject(UiService);
  protected auth = inject(AuthService);
  private sw = inject(SwUpdate);
  private inbox = inject(InboxService);
  private social = inject(SocialService);
  protected promptText = '';
  protected newPass = '';
  protected saving = signal(false);

  constructor() {
    inject(AnalyticsService).start();
    effect(() => { const p = this.ui.promptReq(); this.promptText = p?.value || ''; });
    // Al entrar/salir: notificaciones, mensajes y a quién sigues
    effect(() => {
      if (this.auth.uid()) { this.inbox.start(); this.inbox.refresh(); this.social.loadFollowing().catch(() => undefined); }
    });
    if (this.sw.isEnabled) {
      this.sw.versionUpdates.pipe(filter((e): e is VersionReadyEvent => e.type === 'VERSION_READY')).subscribe(() => {
        this.ui.toast('Nueva versión de Be Water. Actualizando… 🌊', 'ok');
        setTimeout(() => document.location.reload(), 1200);
      });
      document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') this.sw.checkForUpdate().catch(() => undefined); });
      setInterval(() => this.sw.checkForUpdate().catch(() => undefined), 30 * 60_000);
    }
  }

  go(d: number) {
    this.ui.lightbox.update(l => (l ? { ...l, index: (l.index + d + l.photos.length) % l.photos.length } : l));
  }

  async savePassword() {
    this.saving.set(true);
    try { await this.auth.updatePassword(this.newPass); this.newPass = ''; this.ui.toast('Contraseña cambiada ✅', 'ok'); }
    catch (e) { this.ui.error(e); }
    finally { this.saving.set(false); }
  }
}
