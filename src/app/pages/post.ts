/* Detalle de publicación con comentarios */
import { Component, inject, input, resource, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { AdminService } from '../core/admin.service';
import { AuthService } from '../core/auth.service';
import { Comment, Profile } from '../core/models';
import { ProfilesService } from '../core/profiles.service';
import { SocialService } from '../core/social.service';
import { UiService } from '../core/ui.service';
import { PostCard } from '../shared/post-card';
import { AgoPipe, Avatar, Empty, Icon, Modal, RichPipe, UserLine } from '../shared/ui';

@Component({
  selector: 'app-post',
  imports: [FormsModule, RouterLink, PostCard, Avatar, Icon, RichPipe, AgoPipe, Empty, Modal, UserLine],
  template: `
    <div class="narrow">
      <button class="btn btn-ghost btn-sm back" (click)="back()"><app-icon name="back" [size]="16" /> Volver</button>
      @if (post.isLoading()) { <div class="card skeleton" style="height:300px"></div> }
      @else if (post.value(); as p) {
        <app-post-card [post]="p" [detail]="true" (removed)="router.navigateByUrl('/feed')" />
        @if (p.likes_count) { <button class="link-btn" (click)="showLikers()">❤️ Ver a quién le gusta ({{ p.likes_count }})</button> }

        <section class="card comments" id="comentarios">
          <h3>Comentarios ({{ comments().length }})</h3>
          @for (c of comments(); track c.id) {
            <div class="comment">
              <a [routerLink]="['/u', profiles.get(c.user_id)?.username]"><app-avatar [profile]="profiles.get(c.user_id)" [size]="34" /></a>
              <div class="c-body">
                <div class="c-head"><a [routerLink]="['/u', profiles.get(c.user_id)?.username]"><b>{{ profiles.get(c.user_id)?.name || '…' }}</b></a>
                  <span class="muted small">{{ c.created_at | ago }}</span>
                  @if (c.user_id === p.user_id) { <span class="tag">autor</span> }</div>
                <div class="c-text" [innerHTML]="c.text | rich"></div>
                <div class="c-actions">
                  @if (auth.isLoggedIn()) { <button class="link-btn small" (click)="reply(c)">Responder</button> }
                  @if (c.user_id === auth.uid() || admin.isAdmin() || p.user_id === auth.uid()) { <button class="link-btn small danger" (click)="remove(c)">Eliminar</button> }
                  @else if (auth.isLoggedIn()) { <button class="link-btn small" (click)="report(c)">Denunciar</button> }
                </div>
              </div>
            </div>
          } @empty { <p class="muted">Sé el primero en comentar 💬</p> }

          @if (auth.isLoggedIn()) {
            <form class="comment-form" (ngSubmit)="send()">
              <app-avatar [profile]="auth.profile()" [size]="34" />
              <textarea name="t" [(ngModel)]="text" placeholder="Escribe un comentario…" maxlength="1000" rows="1" (keydown.enter)="$any($event).ctrlKey && send()"></textarea>
              <button class="btn btn-primary btn-icon" [disabled]="!text.trim() || sending()" aria-label="Enviar"><app-icon name="send" [size]="18" /></button>
            </form>
          } @else { <a class="btn btn-primary btn-sm" routerLink="/login" [queryParams]="{ redirect: '/post/' + id(), motivo: 'comentar' }">Entra para comentar</a> }
        </section>
      } @else { <app-empty icon="🫧" title="Esta publicación no existe o se ha eliminado" /> }
    </div>

    @if (likers(); as list) {
      <app-modal title="❤️ Les gusta" (closed)="likers.set(null)">
        @for (u of list; track u.id) { <div class="list-row"><app-user-line [profile]="u" /></div> }
      </app-modal>
    }`
})
export class PostPage {
  readonly id = input.required<string>();
  protected auth = inject(AuthService);
  protected admin = inject(AdminService);
  protected profiles = inject(ProfilesService);
  protected router = inject(Router);
  private social = inject(SocialService);
  private ui = inject(UiService);
  protected comments = signal<Comment[]>([]);
  protected likers = signal<Profile[] | null>(null);
  protected sending = signal(false);
  text = '';

  protected post = resource({
    params: () => this.id(),
    loader: async ({ params }) => {
      const [p, c] = await Promise.all([this.social.post(params), this.social.comments(params)]);
      this.comments.set(c);
      if (p) this.social.trackInterest(p.sport, 1);
      return p;
    }
  });

  back() { history.length > 1 ? history.back() : this.router.navigateByUrl('/feed'); }
  reply(c: Comment) { const u = this.profiles.get(c.user_id); if (u) this.text = `@${u.username} ` + this.text; document.querySelector<HTMLTextAreaElement>('.comment-form textarea')?.focus(); }

  async send() {
    const p = this.post.value();
    if (!p || !this.text.trim()) return;
    this.sending.set(true);
    try { const c = await this.social.addComment(p, this.text); this.comments.update(l => [...l, c]); this.text = ''; }
    catch (e) { this.ui.error(e); }
    finally { this.sending.set(false); }
  }
  async remove(c: Comment) {
    if (!(await this.ui.confirm('¿Eliminar el comentario?', { ok: 'Eliminar', danger: true }))) return;
    try { await this.social.removeComment(c, this.post.value() ?? undefined); this.comments.update(l => l.filter(x => x.id !== c.id)); } catch (e) { this.ui.error(e); }
  }
  async report(c: Comment) {
    const r = await this.ui.prompt('¿Por qué denuncias este comentario?', { ok: 'Denunciar' });
    if (r?.trim()) { try { await this.social.report('comment', c.id, r); this.ui.toast('Gracias, lo revisaremos 🙏', 'ok'); } catch (e) { this.ui.error(e); } }
  }
  async showLikers() { try { this.likers.set(await this.social.likers(this.id())); } catch (e) { this.ui.error(e); } }
}
