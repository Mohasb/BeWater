/*
 * Sesión y perfil del usuario (signals). Delega en un AuthProvider (local o
 * Supabase) y lee/escribe su fila de `profiles`.
 */
import { Injectable, computed, inject, signal } from '@angular/core';
import { AuthProvider, AuthUser, RegisterRequest, RegisterResult } from './auth/auth-provider';
import { Db, eq } from './db/db';
import { LocalDb } from './db/local-db';
import { Prefs, Profile } from './models';
import { ProfilesService } from './profiles.service';
import { seedLocalDemo } from './seed';

@Injectable({ providedIn: 'root' })
export class AuthService {
  private provider = inject(AuthProvider);
  private db = inject(Db);
  private profiles = inject(ProfilesService);

  readonly user = signal<AuthUser | null>(null);
  readonly profile = signal<Profile | null>(null);
  readonly isLoggedIn = computed(() => !!this.user());
  readonly uid = computed(() => this.user()?.id ?? null);
  readonly mode = this.provider.mode;
  /** El usuario ha vuelto del email de "recuperar contraseña" */
  readonly recovering = signal(false);
  readonly blocked = signal(false);

  /** Se ejecuta al arrancar (provideAppInitializer) */
  async init() {
    try {
      if (this.db instanceof LocalDb) await seedLocalDemo(this.db);
      this.provider.onRecovery(() => this.recovering.set(true));
      await this.setUser(await this.provider.restore());
    } catch (e) { console.error(e); this.user.set(null); }
  }

  private async setUser(u: AuthUser | null) {
    if (this.db instanceof LocalDb) this.db.uid = u?.id ?? null;
    this.user.set(u);
    if (!u) { this.profile.set(null); this.blocked.set(false); return; }
    await this.loadProfile();
    this.db.rpc<boolean>('is_blocked', { p_user: u.id }).then(b => this.blocked.set(!!b)).catch(() => undefined);
  }

  async loadProfile() {
    const u = this.user();
    if (!u) return;
    let p = await this.db.one<Profile>('profiles', [eq('id', u.id)]);
    if (!p) {
      // Red de seguridad: si el trigger no creó el perfil, lo creamos ahora
      const [row] = await this.db.insert<Profile>('profiles', { id: u.id, username: u.username, name: u.username, avatar: '🌊', sports: ['surf'] });
      p = row;
    }
    // Ajustes privados en su propia tabla (solo los puede leer su dueño)
    const pr = await this.db.one<{ prefs: Prefs }>('user_prefs', [eq('user_id', u.id)]).catch(() => null);
    p.prefs = pr?.prefs || {};
    p.sports ||= [];
    this.profile.set(p);
    this.profiles.put(p);
  }

  async login(email: string, password: string) {
    await this.setUser(await this.provider.login(email, password));
  }

  async register(r: RegisterRequest): Promise<RegisterResult> {
    const res = await this.provider.register(r);
    if (res.user) await this.setUser(res.user);
    return res;
  }

  isUsernameFree(username: string) { return this.provider.isUsernameFree(username); }
  resetPassword(email: string) { return this.provider.resetPassword(email); }
  async updatePassword(password: string) { await this.provider.updatePassword(password); this.recovering.set(false); }

  async logout() {
    await this.provider.logout().catch(() => undefined);
    await this.setUser(null);
  }

  /** Borra la cuenta y todos sus datos (RPC en el servidor) */
  async deleteAccount() {
    await this.db.rpc('delete_my_account');
    await this.logout();
  }

  /** Guarda cambios del perfil propio */
  async updateProfile(patch: Partial<Profile>) {
    const u = this.user();
    if (!u) throw new Error('Inicia sesión');
    const { prefs, ...pub } = patch;
    let p: Profile | undefined;
    if (Object.keys(pub).length) [p] = await this.db.update<Profile>('profiles', [eq('id', u.id)], pub);
    if (prefs) await this.db.upsert('user_prefs', { user_id: u.id, prefs }, 'user_id');
    const next = { ...this.profile()!, ...(p || pub), ...(prefs ? { prefs } : {}) };
    this.profile.set(next);
    this.profiles.put(next);
  }
}
