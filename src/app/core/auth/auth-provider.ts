/*
 * Contrato de autenticación (intercambiable, igual que Db):
 *   - LocalAuthProvider:    cuentas guardadas en este navegador (modo demo)
 *   - SupabaseAuthProvider: cuentas reales con Supabase Auth (email + contraseña)
 */
export interface AuthUser { id: string; email: string; username: string; }

export interface RegisterRequest {
  username: string;
  name: string;
  avatar: string;
  email: string;
  password: string;
  sports: string[];
}
export interface RegisterResult { user: AuthUser | null; needsConfirmation: boolean; }

export abstract class AuthProvider {
  abstract readonly mode: 'local' | 'cloud';
  abstract restore(): Promise<AuthUser | null>;
  abstract login(email: string, password: string): Promise<AuthUser>;
  abstract register(r: RegisterRequest): Promise<RegisterResult>;
  abstract logout(): Promise<void>;
  abstract isUsernameFree(username: string): Promise<boolean>;
  abstract resetPassword(email: string): Promise<void>;
  abstract updatePassword(password: string): Promise<void>;
  /** Avisa cuando el usuario vuelve del email de "recuperar contraseña" */
  onRecovery(_cb: () => void): void { /* opcional */ }
}

export const USERNAME_RE = /^[a-z0-9_.]{3,20}$/;
export const AVATARS = ['🏄', '🌊', '🛹', '🪁', '🤿', '🐬', '🐢', '🦈', '🐙', '🐠', '🌴', '☀️', '🏝️', '⚓', '🛶', '🐳', '🦭', '🪸', '🌅', '💧'];

export async function sha256(text: string): Promise<string> {
  if (!crypto?.subtle) return 'plain:' + text;
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return [...new Uint8Array(buf)].map(b => b.toString(16).padStart(2, '0')).join('');
}
