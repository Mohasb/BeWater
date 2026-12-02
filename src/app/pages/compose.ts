/* Publicar: texto, fotos (se suben comprimidas), vídeo por enlace, deporte y spot */
import { Component, OnDestroy, computed, inject, input, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { AuthService } from '../core/auth.service';
import { MAX_PHOTOS } from '../core/media.service';
import { SportId } from '../core/models';
import { SocialService } from '../core/social.service';
import { SpotsService } from '../core/spots.service';
import { UiService } from '../core/ui.service';
import { SUPPORTED_VIDEO_HINT, parseVideo } from '../core/video';
import { SpotSelect } from '../shared/spot-select';
import { Avatar, Icon, SportPicker, VideoEmbed } from '../shared/ui';

@Component({
  selector: 'app-compose',
  imports: [FormsModule, Avatar, Icon, SportPicker, VideoEmbed, SpotSelect],
  template: `
    <div class="narrow">
      <div class="page-head compact"><h1>{{ question() ? '❓ Preguntar' : 'Publicar' }}</h1></div>
      <div class="card">
        <div class="row composer-head">
          <app-avatar [profile]="auth.profile()" [size]="42" />
          <div class="tabs small-tabs">
            <button type="button" [class.active]="!question()" (click)="question.set(false)">📸 Publicación</button>
            <button type="button" [class.active]="question()" (click)="question.set(true)">❓ Pregunta</button>
          </div>
        </div>
        <textarea class="composer-text" [(ngModel)]="text" maxlength="2000" [placeholder]="question() ? '¿Qué quieres preguntar a la comunidad? Ej. ¿Qué tabla de skim me compro con 70 kg?' : 'Cuenta qué tal el agua… Usa #hashtags y menciona con @usuario'"></textarea>
        <div class="small muted right">{{ text.length }}/2000</div>

        @if (previews().length) {
          <div class="photo-prev">
            @for (p of previews(); track p; let i = $index) { <div class="ph"><img [src]="p" alt=""><button type="button" (click)="removePhoto(i)" aria-label="Quitar foto">✕</button></div> }
          </div>
        }

        <div class="field mt">
          <label for="c-v">🎬 Enlace de vídeo <span class="muted">(opcional)</span></label>
          <input id="c-v" [(ngModel)]="video" type="url" inputmode="url" [placeholder]="'Pega un enlace de ' + hint">
          @if (video.trim() && !videoOk()) { <p class="hint-err">No reconocemos ese enlace. Admite {{ hint }}.</p> }
          @if (videoOk()) { <app-video [url]="video" /> }
          <p class="small muted">Los vídeos no se suben a Be Water: se ven desde la red social original.</p>
        </div>

        <div class="field"><label>Deporte</label><app-sport-picker [value]="sport() ? [sport()!] : []" [scroll]="true" (changed)="sport.set($event[0] ?? null)" /></div>
        <div class="field"><label>Spot <span class="muted">(opcional)</span></label>
          <app-spot-select [value]="spot()" [sport]="sport()" placeholder="Añadir spot" (picked)="spot.set($event ? { id: $event.osm ? null : $event.id, name: $event.name } : null)" /></div>

        <div class="composer-actions">
          <label class="btn btn-ghost" [class.disabled]="files().length >= max">
            <app-icon name="image" /> Fotos ({{ files().length }}/{{ max }})
            <input type="file" accept="image/*" multiple hidden (change)="addPhotos($event)">
          </label>
          <span class="spacer"></span>
          <button class="btn btn-primary" [disabled]="!canPost() || busy()" (click)="publish()">
            @if (busy()) { <span class="spinner sm"></span> {{ status() }} } @else { <app-icon name="send" [size]="18" /> Publicar }</button>
        </div>
      </div>
      <p class="small muted center mt">Publica contenido propio y respetuoso. Sin datos personales de otros. <a href="#/legal">Normas de la comunidad</a></p>
    </div>`
})
export class ComposePage implements OnDestroy {
  readonly tipo = input<string>('');
  readonly spotId = input<string>('', { alias: 'spot' });
  protected auth = inject(AuthService);
  private social = inject(SocialService);
  private spots = inject(SpotsService);
  private ui = inject(UiService);
  private router = inject(Router);
  protected max = MAX_PHOTOS;
  protected hint = SUPPORTED_VIDEO_HINT;
  protected question = signal(false);
  protected sport = signal<SportId | null>(this.auth.profile()?.sports?.[0] ?? null);
  protected spot = signal<{ id: string | null; name: string } | null>(null);
  protected files = signal<File[]>([]);
  protected previews = signal<string[]>([]);
  protected busy = signal(false);
  protected status = signal('');
  text = '';
  video = '';
  protected videoOk = () => !!parseVideo(this.video);
  protected canPost = () => !!(this.text.trim() || this.files().length || this.videoOk()) && (!this.video.trim() || this.videoOk());

  ngOnInit() {
    this.question.set(this.tipo() === 'pregunta');
    if (this.spotId()) this.spots.fetch(this.spotId()).then(s => s && this.spot.set({ id: s.id, name: s.name }));
  }

  addPhotos(ev: Event) {
    const input = ev.target as HTMLInputElement;
    const list = [...(input.files || [])].filter(f => f.type.startsWith('image/'));
    const room = MAX_PHOTOS - this.files().length;
    if (list.length > room) this.ui.toast(`Máximo ${MAX_PHOTOS} fotos`);
    const add = list.slice(0, room);
    this.files.update(f => [...f, ...add]);
    this.previews.update(p => [...p, ...add.map(f => URL.createObjectURL(f))]);
    input.value = '';
  }
  removePhoto(i: number) {
    URL.revokeObjectURL(this.previews()[i]);
    this.files.update(f => f.filter((_, j) => j !== i));
    this.previews.update(p => p.filter((_, j) => j !== i));
  }

  async publish() {
    if (!this.canPost()) return;
    this.busy.set(true);
    this.status.set(this.files().length ? 'Subiendo fotos…' : 'Publicando…');
    try {
      const p = await this.social.create({
        text: this.text, sport: this.sport(), kind: this.question() ? 'pregunta' : 'texto', photos: this.files(),
        video_url: this.videoOk() ? parseVideo(this.video)!.url : null, spot_id: this.spot()?.id ?? null, spot_name: this.spot()?.name ?? null
      });
      this.ui.toast('¡Publicado! 🌊', 'ok');
      this.router.navigate(['/post', p.id], { replaceUrl: true });
    } catch (e) { this.ui.error(e, 'No se pudo publicar'); }
    finally { this.busy.set(false); }
  }

  ngOnDestroy() { this.previews().forEach(u => URL.revokeObjectURL(u)); }
}
