/* Estructura: barra lateral (escritorio), barra superior y navegación inferior (móvil) */
import { Component, computed, inject, signal } from '@angular/core';
import { Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { AdminService } from '../core/admin.service';
import { AuthService } from '../core/auth.service';
import { ContentService } from '../core/content.service';
import { InboxService } from '../core/inbox.service';
import { SpotsService } from '../core/spots.service';
import { UiService } from '../core/ui.service';
import { Avatar, Icon } from '../shared/ui';
import { LocationPicker } from './location-picker';

interface NavItem { path: string; icon: string; label: string; user?: boolean; badge?: 'n' | 'm'; }
export const NAV: NavItem[] = [
  { path: '/inicio', icon: 'home', label: 'Inicio' },
  { path: '/prevision', icon: 'wave', label: 'Previsión' },
  { path: '/mapa', icon: 'map', label: 'Mapa' },
  { path: '/feed', icon: 'grid', label: 'Feed' },
  { path: '/comunidad', icon: 'users', label: 'Comunidad' },
  { path: '/sesiones', icon: 'book', label: 'Mis sesiones', user: true },
  { path: '/alertas', icon: 'bell', label: 'Avisos de olas', user: true },
  { path: '/estadisticas', icon: 'chart', label: 'Estadísticas', user: true },
  { path: '/articulos', icon: 'news', label: 'Artículos' },
  { path: '/deportes', icon: 'drop', label: 'Deportes' },
  { path: '/mensajes', icon: 'chat', label: 'Mensajes', user: true, badge: 'm' },
  { path: '/notificaciones', icon: 'heart', label: 'Notificaciones', user: true, badge: 'n' },
  { path: '/guardados', icon: 'bookmark', label: 'Guardados', user: true },
  { path: '/ajustes', icon: 'settings', label: 'Ajustes', user: true }
];

@Component({
  selector: 'app-shell',
  imports: [RouterOutlet, RouterLink, RouterLinkActive, Icon, Avatar, LocationPicker],
  template: `
    <div class="shell">
      <aside class="sidebar">
        <a class="brand" routerLink="/inicio"><img src="img/icon.svg" alt=""><span class="brand-name">BE<span>WATER</span></span></a>
        <button class="btn btn-accent btn-new" (click)="create.set(true)"><app-icon name="plus" /> Crear</button>
        @for (n of nav(); track n.path) {
          <a class="nav-link" [routerLink]="n.path" routerLinkActive="active"><app-icon [name]="n.icon" /> {{ n.label }}
            @if (badge(n); as b) { <span class="nbadge">{{ b }}</span> }</a>
        }
        @if (admin.isAdmin()) { <a class="nav-link admin-link" routerLink="/admin" routerLinkActive="active"><app-icon name="shield" /> Administración</a> }
        <div class="sidebar-foot">
          @if (auth.profile(); as u) {
            <a class="user-chip" [routerLink]="['/u', u.username]"><app-avatar [profile]="u" [size]="38" />
              <span><b>{{ u.name }}</b><span class="muted small">&#64;{{ u.username }}</span></span></a>
            <button class="btn btn-ghost btn-sm" style="width:100%" (click)="logout()"><app-icon name="logout" [size]="16" /> Cerrar sesión</button>
          } @else {
            <p class="small muted">Únete gratis: guarda tus sesiones, recibe avisos de olas y comparte con la comunidad.</p>
            <a class="btn btn-primary btn-sm" style="width:100%" routerLink="/login">Entrar / Crear cuenta</a>
          }
          <a class="small muted legal-link" routerLink="/legal">Privacidad y normas</a>
        </div>
      </aside>

      <div class="main">
        <header class="topbar">
          <a class="brand" routerLink="/inicio"><img src="img/icon.svg" alt="Be Water"><span class="brand-name">BE<span>WATER</span></span></a>
          <button class="loc-pill" title="Cambiar spot" (click)="ui.locationPickerOpen.set(true)">
            @if (spots.locating()) { <span class="spinner sm"></span> } @else { <app-icon name="pin" [size]="16" /> }
            <span>{{ spots.active().name }}</span></button>
          <span class="spacer"></span>
          <a class="btn btn-ghost btn-icon" routerLink="/buscar" title="Buscar" aria-label="Buscar"><app-icon name="search" [size]="19" /></a>
          @if (auth.isLoggedIn()) {
            <a class="btn btn-ghost btn-icon ibadge" routerLink="/mensajes" title="Mensajes" aria-label="Mensajes"><app-icon name="chat" [size]="19" />
              @if (inbox.unreadMessages()) { <span class="dot">{{ inbox.unreadMessages() }}</span> }</a>
            <a class="btn btn-ghost btn-icon ibadge" routerLink="/notificaciones" title="Notificaciones" aria-label="Notificaciones"><app-icon name="bell" [size]="19" />
              @if (inbox.unreadNotifs()) { <span class="dot">{{ inbox.unreadNotifs() }}</span> }</a>
          } @else { <a class="btn btn-primary btn-sm guest-login" routerLink="/login">Entrar</a> }
          <button class="btn btn-ghost btn-icon hide-sm" title="Cambiar tema" aria-label="Cambiar tema" (click)="toggleTheme()"><app-icon [name]="ui.isDark() ? 'sun' : 'moon'" [size]="19" /></button>
        </header>
        @if (announcement(); as a) {
          <div class="announcement" [attr.data-level]="a.level">
            <span>{{ a.level === 'aviso' ? '⚠️' : a.level === 'evento' ? '🎉' : '📣' }} {{ a.message }}</span>
            <button class="btn btn-ghost btn-icon btn-sm" aria-label="Cerrar" (click)="dismiss(a.id)"><app-icon name="x" [size]="16" /></button>
          </div>
        }
        @if (auth.blocked()) { <div class="announcement" data-level="aviso">⛔ Tu cuenta está bloqueada por moderación: puedes ver contenido pero no publicar.</div> }
        <main class="view"><router-outlet /></main>
      </div>

      <nav class="bottom-nav" aria-label="Navegación">
        <a routerLink="/inicio" routerLinkActive="active"><app-icon name="home" [size]="22" />Inicio</a>
        <a routerLink="/prevision" routerLinkActive="active"><app-icon name="wave" [size]="22" />Previsión</a>
        <button (click)="create.set(true)" aria-label="Crear"><span class="fab-mini"><app-icon name="plus" [size]="26" /></span></button>
        <a routerLink="/feed" routerLinkActive="active"><app-icon name="grid" [size]="22" />Feed</a>
        <button (click)="more.set(true)" [class.active]="false"><span class="ibadge"><app-icon name="more" [size]="22" />@if (inbox.unreadNotifs() + inbox.unreadMessages()) { <span class="dot sm"></span> }</span>Más</button>
      </nav>
    </div>

    @if (more()) {
      <div class="sheet-back" (click)="more.set(false)"></div>
      <div class="sheet" role="dialog" aria-label="Más secciones">
        <div class="sheet-handle"></div>
        @if (auth.profile(); as u) {
          <a class="sheet-user" [routerLink]="['/u', u.username]" (click)="more.set(false)"><app-avatar [profile]="u" [size]="44" /><span><b>{{ u.name }}</b><br><span class="muted small">Ver mi perfil</span></span></a>
        }
        <div class="grid">
          @for (n of moreNav(); track n.path) {
            <a [routerLink]="n.path" (click)="more.set(false)"><span class="ibadge"><app-icon [name]="n.icon" [size]="24" />@if (badge(n); as b) { <span class="dot">{{ b }}</span> }</span>{{ n.label }}</a>
          }
          @if (admin.isAdmin()) { <a routerLink="/admin" (click)="more.set(false)"><app-icon name="shield" [size]="24" />Admin</a> }
          <a href="" (click)="$event.preventDefault(); toggleTheme()"><app-icon [name]="ui.isDark() ? 'sun' : 'moon'" [size]="24" />Tema</a>
          @if (auth.isLoggedIn()) { <a href="" (click)="$event.preventDefault(); more.set(false); logout()"><app-icon name="logout" [size]="24" />Salir</a> }
          @else { <a routerLink="/login" (click)="more.set(false)"><app-icon name="user" [size]="24" />Entrar</a> }
        </div>
      </div>
    }

    @if (create()) {
      <div class="sheet-back" (click)="create.set(false)"></div>
      <div class="sheet create-sheet" role="dialog" aria-label="Crear">
        <div class="sheet-handle"></div>
        <h3>¿Qué quieres hacer?</h3>
        <div class="create-list">
          <a routerLink="/publicar" (click)="create.set(false)"><span>📸</span><b>Publicar</b><small>Fotos, vídeo (enlace) o un comentario</small></a>
          <a routerLink="/sesion/nueva" (click)="create.set(false)"><span>📓</span><b>Registrar sesión</b><small>La app aprende qué condiciones te gustan</small></a>
          <a routerLink="/publicar" [queryParams]="{ tipo: 'pregunta' }" (click)="create.set(false)"><span>❓</span><b>Preguntar</b><small>Pide consejo a la comunidad</small></a>
          <a routerLink="/comunidad" [queryParams]="{ tab: 'quedadas', nueva: 1 }" (click)="create.set(false)"><span>📅</span><b>Crear quedada</b><small>Queda con gente para ir al agua</small></a>
          <a routerLink="/alertas" (click)="create.set(false)"><span>🔔</span><b>Nuevo aviso</b><small>Te avisamos cuando haya buenas condiciones</small></a>
        </div>
      </div>
    }

    @if (ui.locationPickerOpen()) { <app-location-picker (closed)="ui.locationPickerOpen.set(false)" /> }`
})
export class Shell {
  protected auth = inject(AuthService);
  protected spots = inject(SpotsService);
  protected ui = inject(UiService);
  protected admin = inject(AdminService);
  protected inbox = inject(InboxService);
  private content = inject(ContentService);
  private router = inject(Router);
  protected more = signal(false);
  protected create = signal(false);

  protected nav = computed(() => NAV.filter(n => !n.user || this.auth.isLoggedIn()));
  protected moreNav = computed(() => this.nav().filter(n => !['/inicio', '/prevision', '/feed'].includes(n.path)));
  private dismissed = signal<string>(this.readDismissed());
  protected announcement = computed(() => { const a = this.content.activeAnnouncement(); return a && a.id !== this.dismissed() ? a : null; });

  constructor() {
    this.spots.load();
    this.spots.autoLocateOnce();
  }

  private readDismissed() { try { return localStorage.getItem('bw:annDismissed') || ''; } catch { return ''; } }
  dismiss(id: string) { try { localStorage.setItem('bw:annDismissed', id); } catch { /* nada */ } this.dismissed.set(id); }
  badge(n: NavItem): number { return n.badge === 'n' ? this.inbox.unreadNotifs() : n.badge === 'm' ? this.inbox.unreadMessages() : 0; }
  toggleTheme() { this.ui.setTheme(this.ui.isDark() ? 'light' : 'dark'); }

  async logout() {
    if (!(await this.ui.confirm('¿Cerrar sesión?', { ok: 'Salir' }))) return;
    await this.auth.logout();
    this.router.navigateByUrl('/inicio');
  }
}
