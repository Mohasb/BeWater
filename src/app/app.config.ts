import { registerLocaleData } from '@angular/common';
import localeEs from '@angular/common/locales/es';
import { ApplicationConfig, LOCALE_ID, inject, isDevMode, provideAppInitializer, provideBrowserGlobalErrorListeners } from '@angular/core';
import { TitleStrategy, provideRouter, withComponentInputBinding, withHashLocation, withInMemoryScrolling } from '@angular/router';
import { provideServiceWorker } from '@angular/service-worker';
import { BwTitleStrategy, routes } from './app.routes';
import { isSupabaseConfigured } from './config';
import { AuthService } from './core/auth.service';
import { AuthProvider } from './core/auth/auth-provider';
import { LocalAuthProvider } from './core/auth/local-auth';
import { SupabaseAuthProvider } from './core/auth/supabase-auth';
import { Db } from './core/db/db';
import { LocalDb } from './core/db/local-db';
import { SupabaseDb } from './core/db/supabase-db';

registerLocaleData(localeEs);

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    { provide: LOCALE_ID, useValue: 'es' },
    // Hash routing (#/ruta): funciona en GitHub Pages sin configurar redirecciones
    provideRouter(routes, withHashLocation(), withComponentInputBinding(), withInMemoryScrolling({ scrollPositionRestoration: 'top', anchorScrolling: 'enabled' })),
    { provide: TitleStrategy, useClass: BwTitleStrategy },

    // Capas intercambiables: Supabase si está configurado en config.ts; si no, modo demo local
    { provide: Db, useFactory: () => (isSupabaseConfigured() ? new SupabaseDb() : new LocalDb()) },
    { provide: AuthProvider, useFactory: () => (isSupabaseConfigured() ? new SupabaseAuthProvider() : new LocalAuthProvider(inject(Db) as LocalDb)) },
    provideAppInitializer(() => inject(AuthService).init()),

    provideServiceWorker('ngsw-worker.js', { enabled: !isDevMode(), registrationStrategy: 'registerWhenStable:30000' })
  ]
};
