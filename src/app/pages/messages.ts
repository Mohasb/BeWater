/* Mensajes privados (conversaciones 1 a 1) */
import { Component, ElementRef, computed, effect, inject, input, resource, signal, viewChild } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { AuthService } from '../core/auth.service';
import { InboxService } from '../core/inbox.service';
import { ProfilesService } from '../core/profiles.service';
import { UiService } from '../core/ui.service';
import { AgoPipe, Avatar, Empty, Icon, RichPipe } from '../shared/ui';

@Component({
  selector: 'app-messages',
  imports: [FormsModule, RouterLink, Avatar, Icon, AgoPipe, RichPipe, Empty],
  template: `
    <div class="messages" [class.has-thread]="!!username()">
      <aside class="conv-list card">
        <h2>Mensajes</h2>
        @for (c of inbox.conversations(); track c.userId) {
          <a class="conv" [class.active]="other()?.id === c.userId" [routerLink]="['/mensajes', profiles.get(c.userId)?.username]">
            <app-avatar [profile]="profiles.get(c.userId)" [size]="44" />
            <span class="conv-main"><b>{{ profiles.get(c.userId)?.name || '…' }}</b>
              <small class="muted">{{ c.last.from_id === auth.uid() ? 'Tú: ' : '' }}{{ c.last.text.slice(0, 50) }}</small></span>
            <span class="conv-meta"><small class="muted">{{ c.last.created_at | ago }}</small>@if (c.unread) { <span class="dot">{{ c.unread }}</span> }</span>
          </a>
        } @empty { <app-empty icon="💬" title="Sin conversaciones" text="Escribe a alguien desde su perfil." /> }
      </aside>

      <section class="thread card">
        @if (other(); as o) {
          <header class="thread-head">
            <a class="btn btn-ghost btn-icon back-sm" routerLink="/mensajes" aria-label="Volver"><app-icon name="back" /></a>
            <a [routerLink]="['/u', o.username]" class="row"><app-avatar [profile]="o" [size]="38" /><span><b>{{ o.name }}</b><br><small class="muted">&#64;{{ o.username }}</small></span></a>
          </header>
          <div class="thread-body" #body>
            @for (m of thread(); track m.id) {
              <div class="bubble" [class.mine]="m.from_id === auth.uid()"><div [innerHTML]="m.text | rich"></div><small>{{ m.created_at | ago }}</small></div>
            } @empty { <p class="muted center">Saluda a {{ o.name.split(' ')[0] }} 👋</p> }
          </div>
          <form class="thread-form" (ngSubmit)="send()">
            <textarea name="t" [(ngModel)]="text" placeholder="Escribe un mensaje…" rows="1" maxlength="2000" (keydown.enter)="onEnter($any($event))"></textarea>
            <button class="btn btn-primary btn-icon" [disabled]="!text.trim() || sending()" aria-label="Enviar"><app-icon name="send" [size]="18" /></button>
          </form>
        } @else if (username() && otherRes.isLoading()) { <div class="loading-box"><span class="spinner"></span></div> }
        @else if (username()) { <app-empty icon="🤷" title="Usuario no encontrado" /> }
        @else { <app-empty icon="💬" title="Elige una conversación" /> }
      </section>
    </div>`
})
export class MessagesPage {
  readonly username = input<string>('');
  protected auth = inject(AuthService);
  protected inbox = inject(InboxService);
  protected profiles = inject(ProfilesService);
  private ui = inject(UiService);
  private router = inject(Router);
  private body = viewChild<ElementRef<HTMLElement>>('body');
  protected sending = signal(false);
  text = '';

  protected otherRes = resource({ params: () => this.username(), loader: ({ params }) => (params ? this.profiles.byUsername(params) : Promise.resolve(null)) });
  protected other = computed(() => this.otherRes.value() ?? null);
  protected thread = computed(() => { const o = this.other(); return o ? this.inbox.thread(o.id) : []; });

  constructor() {
    this.inbox.refresh();
    effect(() => {
      const o = this.other();
      const n = this.thread().length;
      if (o) {
        if (o.id === this.auth.uid()) { this.router.navigateByUrl('/mensajes'); return; }
        this.inbox.markThreadRead(o.id);
        if (n >= 0) setTimeout(() => { const b = this.body()?.nativeElement; if (b) b.scrollTop = b.scrollHeight; });
      }
    });
  }

  onEnter(e: KeyboardEvent) { if (!e.shiftKey && matchMedia('(min-width: 961px)').matches) { e.preventDefault(); this.send(); } }
  async send() {
    const o = this.other();
    if (!o || !this.text.trim()) return;
    this.sending.set(true);
    try { await this.inbox.send(o.id, this.text); this.text = ''; } catch (e) { this.ui.error(e); }
    finally { this.sending.set(false); }
  }
}
