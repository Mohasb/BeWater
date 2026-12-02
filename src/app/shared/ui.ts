/* Componentes, directivas y pipes reutilizables (standalone + signals) */
import { Component, Directive, ElementRef, Pipe, PipeTransform, computed, effect, inject, input, output, signal } from '@angular/core';
import { DomSanitizer, SafeHtml } from '@angular/platform-browser';
import { RouterLink } from '@angular/router';
import { Db } from '../core/db/db';
import { LocalDb } from '../core/db/local-db';
import { Profile } from '../core/models';
import { SPORT, SportId, levelOf, sportOf } from '../core/scoring';
import { clamp, markdown, richText, timeAgo } from '../core/utils';
import { VideoInfo, parseVideo } from '../core/video';

const P = (d: string) => `<path d="${d}"/>`;
const ICONS: Record<string, string> = {
  home: P('M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6h-6v6H4a1 1 0 0 1-1-1z'),
  wave: P('M2 15c2.5 0 2.5-2 5-2s2.5 2 5 2 2.5-2 5-2 2.5 2 5 2') + P('M2 20c2.5 0 2.5-2 5-2s2.5 2 5 2 2.5-2 5-2 2.5 2 5 2') + P('M4 10c0-4 3-7 7-7 3 0 5 2 5 4.5S14 11 12 11'),
  map: '<polygon points="1 6 1 22 8 18 16 22 23 18 23 2 16 6 8 2 1 6"/><line x1="8" y1="2" x2="8" y2="18"/><line x1="16" y1="6" x2="16" y2="22"/>',
  book: P('M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z') + P('M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z'),
  users: P('M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2') + '<circle cx="9" cy="7" r="4"/>' + P('M23 21v-2a4 4 0 0 0-3-3.87') + P('M16 3.13a4 4 0 0 1 0 7.75'),
  news: P('M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z') + '<polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/>',
  user: P('M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2') + '<circle cx="12" cy="7" r="4"/>',
  plus: '<line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/>',
  logout: P('M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4') + '<polyline points="16 17 21 12 16 7"/><line x1="21" y1="12" x2="9" y2="12"/>',
  pin: P('M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z') + '<circle cx="12" cy="10" r="3"/>',
  camera: P('M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z') + '<circle cx="12" cy="13" r="4"/>',
  trash: '<polyline points="3 6 5 6 21 6"/>' + P('M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2'),
  edit: P('M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7') + P('M18.5 2.5a2.12 2.12 0 0 1 3 3L12 15l-4 1 1-4z'),
  target: '<circle cx="12" cy="12" r="10"/><circle cx="12" cy="12" r="3"/><line x1="12" y1="2" x2="12" y2="5"/><line x1="12" y1="19" x2="12" y2="22"/><line x1="2" y1="12" x2="5" y2="12"/><line x1="19" y1="12" x2="22" y2="12"/>',
  x: '<line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>',
  share: '<circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><line x1="8.59" y1="13.51" x2="15.42" y2="17.49"/><line x1="15.41" y1="6.51" x2="8.59" y2="10.49"/>',
  sun: '<circle cx="12" cy="12" r="4"/>' + P('M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4'),
  moon: P('M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z'),
  bell: P('M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9') + P('M13.73 21a2 2 0 0 1-3.46 0'),
  chat: P('M21 11.5a8.4 8.4 0 0 1-9 8.5 9 9 0 0 1-4-1L3 20l1.3-4A8.4 8.4 0 0 1 3 11.5 8.5 8.5 0 0 1 12 3a8.5 8.5 0 0 1 9 8.5z'),
  heart: P('M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1-1.1a5.5 5.5 0 0 0-7.8 7.8l1 1.1L12 21l7.8-7.5 1-1.1a5.5 5.5 0 0 0 0-7.8z'),
  bookmark: P('M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z'),
  comment: P('M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z'),
  send: '<line x1="22" y1="2" x2="11" y2="13"/><polygon points="22 2 15 22 11 13 2 9 22 2"/>',
  search: '<circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/>',
  settings: '<circle cx="12" cy="12" r="3"/>' + P('M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06A1.65 1.65 0 0 0 4.68 15a1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06A1.65 1.65 0 0 0 9 4.68a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06A1.65 1.65 0 0 0 19.4 9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z'),
  more: '<circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/><circle cx="5" cy="12" r="1"/>',
  grid: '<rect x="3" y="3" width="7" height="7"/><rect x="14" y="3" width="7" height="7"/><rect x="14" y="14" width="7" height="7"/><rect x="3" y="14" width="7" height="7"/>',
  back: '<line x1="19" y1="12" x2="5" y2="12"/><polyline points="12 19 5 12 12 5"/>',
  play: '<polygon points="6 3 20 12 6 21 6 3"/>',
  link: P('M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71') + P('M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71'),
  flag: P('M4 15s1-1 4-1 5 2 8 2 4-1 4-1V3s-1 1-4 1-5-2-8-2-4 1-4 1z') + '<line x1="4" y1="22" x2="4" y2="15"/>',
  calendar: '<rect x="3" y="4" width="18" height="18" rx="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/>',
  check: '<polyline points="20 6 9 17 4 12"/>',
  star: '<polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/>',
  wind: P('M9.59 4.59A2 2 0 1 1 11 8H2m10.59 11.41A2 2 0 1 0 14 16H2m15.73-8.27A2.5 2.5 0 1 1 19.5 12H2'),
  drop: P('M12 2.7l5.7 5.7a8 8 0 1 1-11.3 0z'),
  chart: '<line x1="18" y1="20" x2="18" y2="10"/><line x1="12" y1="20" x2="12" y2="4"/><line x1="6" y1="20" x2="6" y2="14"/>',
  shield: P('M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z'),
  image: '<rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8.5" cy="8.5" r="1.5"/><polyline points="21 15 16 10 5 21"/>',
  globe: '<circle cx="12" cy="12" r="10"/><line x1="2" y1="12" x2="22" y2="12"/>' + P('M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z'),
  external: P('M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6') + '<polyline points="15 3 21 3 21 9"/><line x1="10" y1="14" x2="21" y2="3"/>',
  download: P('M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4') + '<polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/>',
  refresh: '<polyline points="23 4 23 10 17 10"/><polyline points="1 20 1 14 7 14"/>' + P('M3.51 9a9 9 0 0 1 14.85-3.36L23 10M1 14l4.64 4.36A9 9 0 0 0 20.49 15'),
  trophy: P('M8 21h8M12 17v4M7 4h10v5a5 5 0 0 1-10 0z') + P('M17 5h3v2a3 3 0 0 1-3 3M7 5H4v2a3 3 0 0 0 3 3'),
  thermo: P('M14 14.76V3.5a2.5 2.5 0 0 0-5 0v11.26a4.5 4.5 0 1 0 5 0z'),
  compass: '<circle cx="12" cy="12" r="10"/><polygon points="16.24 7.76 14.12 14.12 7.76 16.24 9.88 9.88 16.24 7.76"/>'
};

@Component({
  selector: 'app-icon',
  template: '<span class="ic-wrap" [innerHTML]="svg()"></span>',
  host: { 'aria-hidden': 'true', style: 'display:inline-flex' }
})
export class Icon {
  readonly name = input.required<string>();
  readonly size = input(20);
  readonly fill = input(false);
  private s = inject(DomSanitizer);
  protected svg = computed(() => this.s.bypassSecurityTrustHtml(
    `<svg class="ic" width="${this.size()}" height="${this.size()}" viewBox="0 0 24 24" fill="${this.fill() ? 'currentColor' : 'none'}" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${ICONS[this.name()] || ''}</svg>`));
}

/** HTML generado por la propia app (SVG, iconos) */
@Pipe({ name: 'safeHtml' })
export class SafeHtmlPipe implements PipeTransform {
  private s = inject(DomSanitizer);
  transform(v: string | null | undefined): SafeHtml { return this.s.bypassSecurityTrustHtml(v || ''); }
}
/** Texto de usuario: se escapa TODO y solo se añaden enlaces, #hashtags y @menciones */
@Pipe({ name: 'rich' })
export class RichPipe implements PipeTransform {
  private s = inject(DomSanitizer);
  transform(v: string | null | undefined): SafeHtml { return this.s.bypassSecurityTrustHtml(richText(v || '')); }
}
/** Markdown de artículos (se escapa el HTML antes de convertir) */
@Pipe({ name: 'md' })
export class MarkdownPipe implements PipeTransform {
  private s = inject(DomSanitizer);
  transform(v: string | null | undefined): SafeHtml { return this.s.bypassSecurityTrustHtml(markdown(v || '')); }
}
@Pipe({ name: 'ago' })
export class AgoPipe implements PipeTransform { transform(v: string | null | undefined) { return v ? timeAgo(v) : ''; } }

/** <img [bwSrc]="url">: URLs normales o imágenes del modo demo local (idb:) */
@Directive({ selector: 'img[bwSrc]', host: { loading: 'lazy', decoding: 'async' } })
export class BwSrc {
  readonly bwSrc = input<string | null | undefined>(null);
  private el = inject<ElementRef<HTMLImageElement>>(ElementRef);
  private db = inject(Db);
  constructor() {
    effect(() => {
      const url = this.bwSrc();
      if (!url) { this.el.nativeElement.removeAttribute('src'); return; }
      if (url.startsWith('idb:') && this.db instanceof LocalDb) {
        this.db.resolve(url).then(u => { if (u && this.bwSrc() === url) this.el.nativeElement.src = u; });
      } else this.el.nativeElement.src = url;
    });
  }
}

@Component({
  selector: 'app-avatar',
  imports: [BwSrc],
  template: `
    <span class="avatar" [style.width.px]="size()" [style.height.px]="size()" [style.font-size.px]="size() * 0.52">
      @if (profile()?.avatar_url) { <img [bwSrc]="profile()!.avatar_url" alt=""> } @else { {{ profile()?.avatar || '🌊' }} }
      @if (badge() && profile()?.verified) { <span class="verified" title="Cuenta verificada">✓</span> }
    </span>`,
  host: { style: 'display:inline-flex;flex:none' }
})
export class Avatar {
  readonly profile = input<Pick<Profile, 'avatar' | 'avatar_url' | 'verified'> | null>(null);
  readonly size = input(40);
  readonly badge = input(true);
}

/** Nombre + @usuario enlazados al perfil */
@Component({
  selector: 'app-user-line',
  imports: [Avatar, RouterLink],
  template: `
    @if (profile(); as p) {
      <a class="user-line" [routerLink]="['/u', p.username]">
        <app-avatar [profile]="p" [size]="size()" />
        <span class="ul-txt"><b>{{ p.name }} @if (p.verified) { <span class="verified-inline" title="Verificado">✓</span> }</b>
          @if (sub()) { <small class="muted">{{ sub() }}</small> } @else { <small class="muted">&#64;{{ p.username }}</small> }</span>
      </a>
    } @else { <span class="user-line"><span class="avatar skeleton" [style.width.px]="size()" [style.height.px]="size()"></span><span class="muted small">…</span></span> }`
})
export class UserLine {
  readonly profile = input<Profile | null>(null);
  readonly size = input(40);
  readonly sub = input('');
}

@Component({
  selector: 'app-sport-tag',
  template: `<span class="sport-tag" [style.--c]="def().color">{{ def().emoji }} {{ def().name }}</span>`,
  host: { style: 'display:inline-flex' }
})
export class SportTag {
  readonly sport = input.required<string>();
  protected def = computed(() => sportOf(this.sport()));
}

/** Selector de deportes (uno o varios) con chips */
@Component({
  selector: 'app-sport-picker',
  template: `
    <div class="chips sport-chips" [class.scroll]="scroll()">
      @if (allowAll()) { <button type="button" class="chip" [class.active]="!value().length" (click)="changed.emit([])">🌊 Todos</button> }
      @for (s of sports(); track s.id) {
        <button type="button" class="chip" [class.active]="value().includes(s.id)" [style.--c]="s.color" (click)="toggle(s.id)">{{ s.emoji }} {{ s.name }}</button>
      }
    </div>`
})
export class SportPicker {
  readonly value = input<SportId[]>([]);
  readonly multi = input(false);
  readonly allowAll = input(false);
  readonly scroll = input(false);
  readonly only = input<SportId[] | null>(null);
  readonly changed = output<SportId[]>();
  protected sports = computed(() => { const o = this.only(); return Object.values(SPORT).filter(s => !o || o.includes(s.id)); });
  toggle(id: SportId) {
    const v = this.value();
    if (!this.multi()) { this.changed.emit(v.length === 1 && v[0] === id && this.allowAll() ? [] : [id]); return; }
    this.changed.emit(v.includes(id) ? v.filter(x => x !== id) : [...v, id]);
  }
}

@Component({
  selector: 'app-score',
  template: `<span class="score-pill" [style.--c]="lvl().color" [title]="lvl().label">{{ score() }}<small>{{ showLabel() ? ' ' + lvl().label : '' }}</small></span>`,
  host: { style: 'display:inline-flex' }
})
export class ScorePill {
  readonly score = input(0);
  readonly showLabel = input(false);
  protected lvl = computed(() => levelOf(this.score()));
}

@Component({
  selector: 'app-gauge',
  template: `
    <div class="gauge" [class.sm]="small()">
      <svg viewBox="0 0 100 100">
        <circle cx="50" cy="50" r="42" fill="none" stroke="rgba(255,255,255,.22)" stroke-width="9" />
        <circle cx="50" cy="50" r="42" fill="none" [attr.stroke]="lvl().color" stroke-width="9" stroke-linecap="round" [attr.stroke-dasharray]="loading() ? '0 999' : dash()" />
      </svg>
      <div class="gauge-val">@if (loading()) { <span class="spinner"></span> } @else { <div class="num">{{ score() }}</div><div class="lbl">{{ lvl().emoji }} {{ lvl().label }}</div> }</div>
    </div>`
})
export class Gauge {
  readonly score = input(0);
  readonly small = input(false);
  readonly loading = input(false);
  protected lvl = computed(() => levelOf(this.score()));
  protected dash = computed(() => { const c = 2 * Math.PI * 42; return `${c * clamp(this.score(), 0, 100) / 100} ${c}`; });
}

/** Flecha que apunta hacia donde VA el viento/ola (dirección de origen + 180°) */
@Component({
  selector: 'app-dir',
  template: `<span class="dir-arrow" [style.transform]="'rotate(' + ((deg() ?? 0) + 180) + 'deg)'" [title]="'Viene del ' + (deg() ?? '—') + '°'">↑</span>`,
  host: { style: 'display:inline-flex' }
})
export class DirArrow { readonly deg = input<number | null | undefined>(null); }

@Component({
  selector: 'app-modal',
  imports: [Icon],
  template: `
    <div class="modal-back" (click)="closed.emit()">
      <div class="modal" [class.wide]="wide()" [class.sheet-mode]="true" role="dialog" aria-modal="true" (click)="$event.stopPropagation()">
        @if (title()) {
          <div class="modal-head"><h2>{{ title() }}</h2>
            <button class="btn btn-icon btn-ghost" (click)="closed.emit()" aria-label="Cerrar"><app-icon name="x" /></button></div>
        }
        <ng-content />
      </div>
    </div>`,
  host: { '(document:keydown.escape)': 'closed.emit()' }
})
export class Modal {
  readonly title = input('');
  readonly wide = input(false);
  readonly closed = output<void>();
}

/** Vídeo por enlace: miniatura ligera y el reproductor solo al pulsar */
@Component({
  selector: 'app-video',
  imports: [Icon],
  template: `
    @if (info(); as v) {
      @if (v.embed) {
        <div class="video" [class.vertical]="v.vertical" [attr.data-p]="v.provider">
          @if (playing()) {
            <iframe [src]="safeEmbed()" title="Vídeo de {{ v.label }}" loading="lazy" allow="autoplay; encrypted-media; picture-in-picture; fullscreen; clipboard-write" allowfullscreen referrerpolicy="strict-origin-when-cross-origin"></iframe>
          } @else {
            <button class="video-cover" (click)="play()" [attr.aria-label]="'Reproducir vídeo de ' + v.label">
              @if (v.thumb) { <img [src]="v.thumb" alt="" loading="lazy"> }
              <span class="play"><app-icon name="play" [size]="30" [fill]="true" /></span>
              <span class="prov">{{ v.label }}</span>
            </button>
          }
        </div>
      } @else {
        <a class="video-link" [href]="v.url" target="_blank" rel="noopener nofollow"><app-icon name="play" /> Ver vídeo en {{ v.label }} <app-icon name="external" [size]="16" /></a>
      }
    }`
})
export class VideoEmbed {
  readonly url = input<string | null>(null);
  readonly played = output<void>();
  protected info = computed<VideoInfo | null>(() => parseVideo(this.url()));
  protected playing = signal(false);
  private s = inject(DomSanitizer);
  // Solo URLs construidas por parseVideo (dominios oficiales de inserción)
  protected safeEmbed = computed(() => this.s.bypassSecurityTrustResourceUrl(this.info()?.embed || 'about:blank'));
  play() { this.playing.set(true); this.played.emit(); }
}

/** Rejilla de fotos de una publicación */
@Component({
  selector: 'app-photos',
  imports: [BwSrc],
  template: `
    @if (photos().length) {
      <div class="photo-grid" [attr.data-n]="Math.min(photos().length, 4)">
        @for (p of photos().slice(0, 4); track p; let i = $index) {
          <button class="ph" (click)="open.emit(i)" [attr.aria-label]="'Ver foto ' + (i + 1)">
            <img [bwSrc]="p" alt="Foto">
            @if (i === 3 && photos().length > 4) { <span class="more">+{{ photos().length - 4 }}</span> }
          </button>
        }
      </div>
    }`
})
export class PhotoGrid {
  readonly photos = input<string[]>([]);
  readonly open = output<number>();
  protected Math = Math;
}

/** Portada generada (para artículos sin imagen) */
@Component({
  selector: 'app-cover',
  imports: [BwSrc],
  template: `
    @if (url()) { <img class="cover-img" [bwSrc]="url()" [alt]="title()"> }
    @else {
      <div class="cover-gen" [style.--c]="def().color">
        <svg viewBox="0 0 400 210" preserveAspectRatio="none" aria-hidden="true">
          <path d="M0 140 C60 120 100 160 160 140 S260 110 320 135 S380 150 400 140 V210 H0Z" fill="rgba(255,255,255,.18)"/>
          <path d="M0 165 C70 150 110 185 180 165 S290 145 340 165 S385 175 400 168 V210 H0Z" fill="rgba(255,255,255,.28)"/>
        </svg>
        <span class="cg-emoji">{{ def().emoji }}</span>
        @if (showTitle()) { <span class="cg-title">{{ title() }}</span> }
      </div>
    }`,
  host: { style: 'display:block' }
})
export class Cover {
  readonly url = input<string | null>(null);
  readonly sport = input<string>('general');
  readonly title = input('');
  readonly showTitle = input(false);
  protected def = computed(() => (this.sport() === 'general' ? { color: '#0e7490', emoji: '🌊' } : sportOf(this.sport())));
}

@Component({
  selector: 'app-empty',
  template: `<div class="empty"><div class="big">{{ icon() }}</div><p><b>{{ title() }}</b></p>@if (text()) { <p class="muted">{{ text() }}</p> }<ng-content /></div>`
})
export class Empty {
  readonly icon = input('🌊');
  readonly title = input('');
  readonly text = input('');
}

export const UI = [Icon, SafeHtmlPipe, RichPipe, MarkdownPipe, AgoPipe, BwSrc, Avatar, UserLine, SportTag, SportPicker, ScorePill, Gauge, DirArrow, Modal, VideoEmbed, PhotoGrid, Cover, Empty] as const;
