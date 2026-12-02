/* Detalle de una sesión */
import { DecimalPipe } from '@angular/common';
import { Component, computed, inject, input, resource } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { AuthService } from '../core/auth.service';
import { ProfilesService } from '../core/profiles.service';
import { SPORT, scoreHour } from '../core/scoring';
import { SessionsService, sessionHours } from '../core/sessions.service';
import { UiService } from '../core/ui.service';
import { dirName, fmtDate, knots, wetsuit } from '../core/utils';
import { Empty, Icon, PhotoGrid, ScorePill, SportTag, UserLine, VideoEmbed } from '../shared/ui';

@Component({
  selector: 'app-session-detail',
  imports: [DecimalPipe, RouterLink, Icon, SportTag, UserLine, PhotoGrid, VideoEmbed, Empty, ScorePill],
  template: `
    <div class="narrow">
      <button class="btn btn-ghost btn-sm back" (click)="back()"><app-icon name="back" [size]="16" /> Volver</button>
      @if (res.isLoading()) { <div class="skeleton" style="height:300px"></div> }
      @else if (res.value(); as s) {
        <article class="card session-detail" [style.--c]="def().color">
          <div class="row between"><app-user-line [profile]="profiles.get(s.user_id)" [sub]="date()" />
            @if (mine()) { <div class="row"><a class="btn btn-ghost btn-sm" [routerLink]="['/sesion', s.id, 'editar']"><app-icon name="edit" [size]="16" /> Editar</a>
              <button class="btn btn-danger btn-sm btn-icon" (click)="remove()" aria-label="Eliminar"><app-icon name="trash" [size]="16" /></button></div> }</div>
          <h1>{{ def().emoji }} {{ s.spot_name || 'Sesión' }}</h1>
          <div class="row"><app-sport-tag [sport]="s.sport" /><span class="stars big">{{ '★'.repeat(s.rating) }}{{ '☆'.repeat(5 - s.rating) }}</span>
            <span class="muted">{{ s.start_time }}–{{ s.end_time }} · {{ hours() | number: '1.0-1' }} h · {{ s.crowd }}</span>
            @if (s.visibility !== 'public') { <span class="tag">{{ s.visibility === 'private' ? '🔒 Privada' : '👥 Seguidores' }}</span> }</div>

          @if (s.notes) { <p class="notes">{{ s.notes }}</p> }
          <app-photos [photos]="s.photos" (open)="ui.openPhotos(s.photos, $event)" />
          @if (s.video_url) { <app-video [url]="s.video_url" /> }

          <h3 class="mt">Condiciones @if (s.cond_auto) { <span class="tag">automáticas</span> } @if (score() != null) { <app-score [score]="score()!" [showLabel]="true" /> }</h3>
          <div class="metrics">
            <div class="metric"><span class="m-label">🌊 Olas</span><span class="m-val">{{ s.cond.waveH ?? '—' }} m</span><span class="m-sub">{{ s.cond.swellPeriod ?? s.cond.wavePeriod ?? '—' }} s · {{ dir(s.cond.swellDir ?? s.cond.waveDir) }}</span></div>
            <div class="metric"><span class="m-label">💨 Viento</span><span class="m-val">{{ s.cond.wind ?? '—' }} km/h</span><span class="m-sub">{{ kn(s.cond.wind) ?? '—' }} kn · {{ dir(s.cond.windDir) }}</span></div>
            <div class="metric"><span class="m-label">💧 Agua</span><span class="m-val">{{ s.cond.sst ?? '—' }} °C</span><span class="m-sub">{{ suit(s.cond.sst) }}</span></div>
            <div class="metric"><span class="m-label">🌡️ Aire</span><span class="m-val">{{ s.cond.temp ?? '—' }} °C</span></div>
          </div>
          @if (s.board) { <p class="mt"><b>Material:</b> {{ s.board }}</p> }
          <div class="row mt">
            @if (s.spot_id) { <a class="btn btn-ghost btn-sm" [routerLink]="['/spot', s.spot_id]">📍 Ver spot</a> }
            <button class="btn btn-ghost btn-sm" (click)="share()"><app-icon name="share" [size]="16" /> Compartir</button>
          </div>
        </article>
      } @else { <app-empty icon="🔒" title="Sesión no encontrada o privada" /> }
    </div>`
})
export class SessionDetailPage {
  readonly id = input.required<string>();
  protected ui = inject(UiService);
  protected profiles = inject(ProfilesService);
  private auth = inject(AuthService);
  private sessions = inject(SessionsService);
  private router = inject(Router);
  protected res = resource({ params: () => this.id(), loader: async ({ params }) => { const s = await this.sessions.get(params); if (s) { s.cond ||= {}; await this.profiles.load([s.user_id]); } return s; } });
  protected def = computed(() => SPORT[this.res.value()?.sport ?? 'surf'] ?? SPORT.surf);
  protected mine = computed(() => this.res.value()?.user_id === this.auth.uid());
  protected hours = computed(() => { const s = this.res.value(); return s ? sessionHours(s) : 0; });
  protected date = computed(() => { const s = this.res.value(); return s ? fmtDate(s.date, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }) : ''; });
  /** Nota "objetiva" de las condiciones (para comparar con tu valoración) */
  protected score = computed(() => {
    const s = this.res.value();
    if (!s || (s.cond.waveH == null && s.cond.wind == null)) return null;
    const c = { time: '', isDay: true, waveH: null, wavePeriod: null, waveDir: null, swellH: null, swellPeriod: null, swellDir: null, windWaveH: null, wind: null, gust: null, windDir: null, sst: null, temp: null, precip: null, pop: null, code: null, cloud: null, seaLevel: null, ...s.cond };
    return scoreHour(c, s.sport, s.orientation).score;
  });

  back() { history.length > 1 ? history.back() : this.router.navigateByUrl('/sesiones'); }
  share() { this.ui.share('Sesión en Be Water', '/sesion/' + this.id()); }
  async remove() {
    const s = this.res.value();
    if (!s || !(await this.ui.confirm('¿Eliminar esta sesión?', { ok: 'Eliminar', danger: true }))) return;
    try { await this.sessions.remove(s); this.ui.toast('Sesión eliminada'); this.router.navigateByUrl('/sesiones'); } catch (e) { this.ui.error(e); }
  }
  protected dir = dirName;
  protected kn = knots;
  protected suit = wetsuit;
}
