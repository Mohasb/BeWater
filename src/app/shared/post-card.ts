/* Tarjeta de publicación (feed, perfil, spot, detalle) */
import { Component, computed, inject, input, output, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { AdminService } from '../core/admin.service';
import { AuthService } from '../core/auth.service';
import { Post } from '../core/models';
import { ProfilesService } from '../core/profiles.service';
import { SocialService } from '../core/social.service';
import { UiService } from '../core/ui.service';
import { AgoPipe, Icon, PhotoGrid, RichPipe, SportTag, UserLine, VideoEmbed } from './ui';

@Component({
  selector: 'app-post-card',
  imports: [RouterLink, Icon, UserLine, SportTag, RichPipe, PhotoGrid, VideoEmbed],
  template: `
    @let p = post();
    <article class="card post" [class.pinned]="p.pinned" [class.hidden-post]="p.hidden">
      <header class="post-head">
        <app-user-line [profile]="author()" [sub]="sub()" />
        <div class="post-menu">
          <button class="btn btn-ghost btn-icon btn-sm" (click)="menu.set(!menu())" aria-label="Opciones"><app-icon name="more" /></button>
          @if (menu()) {
            <div class="dropdown" (click)="menu.set(false)">
              <button (click)="share()"><app-icon name="share" [size]="16" /> Compartir</button>
              @if (!detail()) { <a [routerLink]="['/post', p.id]"><app-icon name="external" [size]="16" /> Abrir</a> }
              @if (mine()) { <button (click)="edit()"><app-icon name="edit" [size]="16" /> Editar texto</button> }
              @if (mine() || admin.isAdmin()) { <button class="danger" (click)="remove()"><app-icon name="trash" [size]="16" /> Eliminar</button> }
              @if (!mine()) { <button (click)="report()"><app-icon name="flag" [size]="16" /> Denunciar</button> }
            </div>
          }
        </div>
      </header>

      @if (p.pinned) { <div class="pin-note">📌 Fijado por Be Water</div> }
      @if (p.hidden) { <div class="pin-note warn">🙈 Oculta por moderación: solo la ves tú (o el admin)</div> }
      @if (p.kind === 'pregunta') { <div class="q-badge">❓ Pregunta a la comunidad</div> }

      @if (p.text) { <div class="post-text" [class.clamp]="!detail() && !expanded()" [innerHTML]="p.text | rich"></div>
        @if (!detail() && p.text.length > 280 && !expanded()) { <button class="link-btn" (click)="expanded.set(true)">Ver más</button> } }

      <app-photos [photos]="p.photos" (open)="ui.openPhotos(p.photos, $event)" />
      @if (p.video_url) { <app-video [url]="p.video_url" (played)="social.trackInterest(p.sport, 2)" /> }

      <div class="post-tags">
        @if (p.sport) { <a [routerLink]="['/feed']" [queryParams]="{ deporte: p.sport }"><app-sport-tag [sport]="p.sport" /></a> }
        @if (p.spot_id) { <a class="tag" [routerLink]="['/spot', p.spot_id]">📍 {{ p.spot_name }}</a> }
        @if (p.session_id) { <a class="tag ok" [routerLink]="['/sesion', p.session_id]">📓 Ver sesión</a> }
      </div>

      <footer class="post-actions">
        <button class="act" [class.on]="liked()" (click)="like()" [attr.aria-pressed]="liked()" aria-label="Me gusta">
          <app-icon name="heart" [fill]="liked()" /> <span>{{ p.likes_count || '' }}</span></button>
        <a class="act" [routerLink]="['/post', p.id]" fragment="comentarios" aria-label="Comentarios"><app-icon name="comment" /> <span>{{ p.comments_count || '' }}</span></a>
        <button class="act" (click)="share()" aria-label="Compartir"><app-icon name="send" /></button>
        <span class="spacer"></span>
        <button class="act" [class.on]="saved()" (click)="save()" aria-label="Guardar"><app-icon name="bookmark" [fill]="saved()" /></button>
      </footer>
    </article>`
})
export class PostCard {
  readonly post = input.required<Post>();
  readonly detail = input(false);
  readonly removed = output<string>();
  protected social = inject(SocialService);
  protected ui = inject(UiService);
  protected admin = inject(AdminService);
  private auth = inject(AuthService);
  private profiles = inject(ProfilesService);
  private router = inject(Router);
  protected menu = signal(false);
  protected expanded = signal(false);

  protected author = computed(() => this.profiles.get(this.post().user_id));
  protected sub = computed(() => { const a = this.author(); return a ? `@${a.username} · ${new AgoPipe().transform(this.post().created_at)}` : ''; });
  protected mine = computed(() => this.post().user_id === this.auth.uid());
  protected liked = computed(() => this.social.liked().has(this.post().id));
  protected saved = computed(() => this.social.saved().has(this.post().id));

  private needLogin() {
    if (this.auth.isLoggedIn()) return false;
    this.router.navigate(['/login'], { queryParams: { redirect: this.router.url, motivo: 'participar en la comunidad' } });
    return true;
  }
  async like() { if (this.needLogin()) return; try { await this.social.toggleLike(this.post()); } catch (e) { this.ui.error(e); } }
  async save() {
    if (this.needLogin()) return;
    try { this.ui.toast((await this.social.toggleSave(this.post())) ? 'Guardado 🔖' : 'Quitado de guardados'); } catch (e) { this.ui.error(e); }
  }
  share() { const a = this.author(); this.ui.share(a ? `${a.name} en Be Water` : 'Be Water', '/post/' + this.post().id, this.post().text.slice(0, 100)); }
  async edit() {
    const t = await this.ui.prompt('Editar texto de la publicación', { value: this.post().text, ok: 'Guardar' });
    if (t == null || !t.trim()) return;
    try { await this.social.update(this.post(), { text: t.trim() }); this.post().text = t.trim(); this.ui.toast('Publicación actualizada', 'ok'); } catch (e) { this.ui.error(e); }
  }
  async remove() {
    if (!(await this.ui.confirm('¿Eliminar esta publicación? No se puede deshacer.', { ok: 'Eliminar', danger: true }))) return;
    try { await this.social.remove(this.post()); this.removed.emit(this.post().id); this.ui.toast('Publicación eliminada'); } catch (e) { this.ui.error(e); }
  }
  async report() {
    if (this.needLogin()) return;
    const r = await this.ui.prompt('¿Por qué denuncias esta publicación? (spam, ofensiva, peligrosa…)', { ok: 'Denunciar' });
    if (!r?.trim()) return;
    try { await this.social.report('post', this.post().id, r); this.ui.toast('Gracias. El equipo de Be Water lo revisará 🙏', 'ok'); } catch (e) { this.ui.error(e); }
  }
}
