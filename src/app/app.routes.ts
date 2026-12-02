import { Injectable, inject } from '@angular/core';
import { Title } from '@angular/platform-browser';
import { RouterStateSnapshot, Routes, TitleStrategy } from '@angular/router';
import { adminGuard, loginGuard, userGuard } from './core/guards';
import { Shell } from './layout/shell';

export const routes: Routes = [
  { path: 'login', canActivate: [loginGuard], title: 'Entrar', loadComponent: () => import('./pages/login').then(m => m.LoginPage) },
  {
    path: '', component: Shell,
    children: [
      { path: '', pathMatch: 'full', redirectTo: 'inicio' },
      { path: 'inicio', title: 'Inicio', loadComponent: () => import('./pages/home').then(m => m.HomePage) },
      { path: 'prevision', title: 'Previsión', loadComponent: () => import('./pages/forecast').then(m => m.ForecastPage) },
      { path: 'mapa', title: 'Mapa de spots', loadComponent: () => import('./pages/map').then(m => m.MapPage) },
      { path: 'spot/:id', title: 'Spot', loadComponent: () => import('./pages/spot').then(m => m.SpotPage) },
      { path: 'feed', title: 'Feed', loadComponent: () => import('./pages/feed').then(m => m.FeedPage) },
      { path: 'publicar', title: 'Publicar', canActivate: [userGuard], loadComponent: () => import('./pages/compose').then(m => m.ComposePage) },
      { path: 'post/:id', title: 'Publicación', loadComponent: () => import('./pages/post').then(m => m.PostPage) },
      { path: 'u/:username', title: 'Perfil', loadComponent: () => import('./pages/user').then(m => m.UserPage) },
      { path: 'sesiones', title: 'Mis sesiones', canActivate: [userGuard], loadComponent: () => import('./pages/sessions').then(m => m.SessionsPage) },
      { path: 'sesion/nueva', title: 'Nueva sesión', canActivate: [userGuard], loadComponent: () => import('./pages/session-form').then(m => m.SessionFormPage) },
      { path: 'sesion/:id', title: 'Sesión', loadComponent: () => import('./pages/session-detail').then(m => m.SessionDetailPage) },
      { path: 'sesion/:id/editar', title: 'Editar sesión', canActivate: [userGuard], loadComponent: () => import('./pages/session-form').then(m => m.SessionFormPage) },
      { path: 'estadisticas', title: 'Estadísticas', canActivate: [userGuard], loadComponent: () => import('./pages/stats').then(m => m.StatsPage) },
      { path: 'alertas', title: 'Avisos', canActivate: [userGuard], loadComponent: () => import('./pages/alerts').then(m => m.AlertsPage) },
      { path: 'comunidad', title: 'Comunidad', loadComponent: () => import('./pages/community').then(m => m.CommunityPage) },
      { path: 'mensajes', title: 'Mensajes', canActivate: [userGuard], loadComponent: () => import('./pages/messages').then(m => m.MessagesPage) },
      { path: 'mensajes/:username', title: 'Mensajes', canActivate: [userGuard], loadComponent: () => import('./pages/messages').then(m => m.MessagesPage) },
      { path: 'notificaciones', title: 'Notificaciones', canActivate: [userGuard], loadComponent: () => import('./pages/notifications').then(m => m.NotificationsPage) },
      { path: 'articulos', title: 'Artículos', loadComponent: () => import('./pages/articles').then(m => m.ArticlesPage) },
      { path: 'articulo/:slug', title: 'Artículo', loadComponent: () => import('./pages/article').then(m => m.ArticlePage) },
      { path: 'deportes', title: 'Deportes', loadComponent: () => import('./pages/sports').then(m => m.SportsPage) },
      { path: 'deportes/:id', title: 'Deportes', loadComponent: () => import('./pages/sports').then(m => m.SportsPage) },
      { path: 'buscar', title: 'Buscar', loadComponent: () => import('./pages/search').then(m => m.SearchPage) },
      { path: 'guardados', title: 'Guardados', canActivate: [userGuard], loadComponent: () => import('./pages/saved').then(m => m.SavedPage) },
      { path: 'ajustes', title: 'Ajustes', canActivate: [userGuard], loadComponent: () => import('./pages/settings').then(m => m.SettingsPage) },
      { path: 'legal', title: 'Privacidad y normas', loadComponent: () => import('./pages/legal').then(m => m.LegalPage) },
      { path: 'admin', title: 'Administración', canActivate: [adminGuard], loadComponent: () => import('./pages/admin').then(m => m.AdminPage) }
    ]
  },
  { path: '**', redirectTo: '' }
];

@Injectable({ providedIn: 'root' })
export class BwTitleStrategy extends TitleStrategy {
  private title = inject(Title);
  override updateTitle(snapshot: RouterStateSnapshot) {
    const t = this.buildTitle(snapshot);
    this.title.setTitle(t ? `${t} · Be Water` : 'Be Water · Deportes de agua');
  }
}
