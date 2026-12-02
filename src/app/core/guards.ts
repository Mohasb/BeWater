import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { AdminService } from './admin.service';
import { AuthService } from './auth.service';

/** Motivos que se muestran en el login cuando una sección necesita cuenta */
const REASONS: [RegExp, string][] = [
  [/^\/publicar/, 'publicar fotos, vídeos y preguntas'],
  [/^\/sesion/, 'registrar tus sesiones'],
  [/^\/estadisticas/, 'ver tus estadísticas y lo que la app aprende de ti'],
  [/^\/alertas/, 'recibir avisos cuando haya buenas condiciones'],
  [/^\/mensajes/, 'enviar mensajes'],
  [/^\/notificaciones/, 'ver tus notificaciones'],
  [/^\/guardados/, 'guardar publicaciones'],
  [/^\/ajustes/, 'editar tu perfil']
];

/** Rutas que necesitan cuenta: si no hay sesión, al login (y luego de vuelta) */
export const userGuard: CanActivateFn = (_r, state) => {
  if (inject(AuthService).isLoggedIn()) return true;
  const motivo = REASONS.find(([re]) => re.test(state.url))?.[1] ?? '';
  return inject(Router).createUrlTree(['/login'], { queryParams: { redirect: state.url, motivo } });
};

/** Solo administradores (el servidor lo vuelve a comprobar en cada acción) */
export const adminGuard: CanActivateFn = async () =>
  (await inject(AdminService).checkAdmin()) ? true : inject(Router).createUrlTree(['/inicio']);

export const loginGuard: CanActivateFn = () => (inject(AuthService).isLoggedIn() ? inject(Router).createUrlTree(['/inicio']) : true);
