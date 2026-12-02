/*
 * Autenticación real con Supabase Auth (email + contraseña).
 * Al registrarse, el usuario, nombre, avatar y deportes viajan en los
 * metadatos y un trigger de la base de datos crea su fila en `profiles`.
 */
import type { User as SbUser } from '@supabase/supabase-js';
import { supabaseClient } from '../db/supabase-client';
import { AuthProvider, AuthUser, RegisterRequest, RegisterResult } from './auth-provider';

const toUser = (u: SbUser): AuthUser => ({
  id: u.id, email: u.email || '',
  username: (u.user_metadata?.['username'] as string) || (u.email || '').split('@')[0]
});

const ERRORS: [RegExp, string][] = [
  [/invalid login credentials/i, 'Email o contraseña incorrectos'],
  [/email not confirmed/i, 'Confirma tu email antes de entrar (revisa tu correo y la carpeta de spam)'],
  [/already registered|already exists/i, 'Ya existe una cuenta con ese email'],
  [/password should be at least/i, 'La contraseña es demasiado corta (mínimo 6 caracteres)'],
  [/rate limit|too many/i, 'Demasiados intentos. Espera unos minutos'],
  [/invalid.*email|email.*invalid/i, 'El email no es válido'],
  [/same.*password/i, 'La nueva contraseña debe ser distinta de la anterior']
];
const friendly = (msg: string) => ERRORS.find(([re]) => re.test(msg))?.[1] ?? msg;
const redirectUrl = () => location.origin + location.pathname;

export class SupabaseAuthProvider extends AuthProvider {
  readonly mode = 'cloud' as const;

  async restore() {
    const { data } = await (await supabaseClient()).auth.getSession();
    return data.session ? toUser(data.session.user) : null;
  }

  async login(email: string, password: string): Promise<AuthUser> {
    if (!email.includes('@')) throw new Error('Entra con el email con el que te registraste');
    const { data, error } = await (await supabaseClient()).auth.signInWithPassword({ email: email.trim(), password });
    if (error || !data.user) throw new Error(friendly(error?.message || 'No se pudo entrar'));
    return toUser(data.user);
  }

  async isUsernameFree(username: string) {
    const { data, error } = await (await supabaseClient()).rpc('username_taken', { p_username: username.toLowerCase() });
    if (error) return true; // la base de datos tiene la última palabra (índice único)
    return !data;
  }

  async register(r: RegisterRequest): Promise<RegisterResult> {
    if (!(await this.isUsernameFree(r.username))) throw new Error('Ese nombre de usuario ya existe');
    const { data, error } = await (await supabaseClient()).auth.signUp({
      email: r.email.trim(), password: r.password,
      options: { data: { username: r.username.toLowerCase(), name: r.name.trim(), avatar: r.avatar, sports: r.sports }, emailRedirectTo: redirectUrl() }
    });
    if (error) throw new Error(friendly(error.message));
    return { user: data.session && data.user ? toUser(data.user) : null, needsConfirmation: !data.session };
  }

  async logout() { await (await supabaseClient()).auth.signOut(); }

  async resetPassword(email: string) {
    const { error } = await (await supabaseClient()).auth.resetPasswordForEmail(email.trim(), { redirectTo: redirectUrl() });
    if (error) throw new Error(friendly(error.message));
  }

  async updatePassword(password: string) {
    const { error } = await (await supabaseClient()).auth.updateUser({ password });
    if (error) throw new Error(friendly(error.message));
  }

  override onRecovery(cb: () => void) {
    supabaseClient().then(sb => sb.auth.onAuthStateChange(ev => { if (ev === 'PASSWORD_RECOVERY') cb(); }));
  }
}
