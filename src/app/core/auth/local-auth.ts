/*
 * Cuentas locales (modo demo, sin Supabase). Las contraseñas se guardan con
 * hash SHA-256. Usuarios de prueba: admin/admin (administrador) y demo/demo.
 */
import { LocalDb } from '../db/local-db';
import { AuthProvider, AuthUser, RegisterRequest, RegisterResult, sha256 } from './auth-provider';

interface LocalUser { id: string; username: string; email: string; hash: string; }
const USERS = 'bw:local:users';
const SESSION = 'bw:local:session';

export const readLocalUsers = (): LocalUser[] => { try { return JSON.parse(localStorage.getItem(USERS) || '[]'); } catch { return []; } };
const writeUsers = (u: LocalUser[]) => localStorage.setItem(USERS, JSON.stringify(u));
const toUser = (u: LocalUser): AuthUser => ({ id: u.id, email: u.email, username: u.username });

/** Crea una cuenta local (también la usan los datos de ejemplo) */
export async function addLocalUser(id: string, username: string, email: string, password: string) {
  const users = readLocalUsers().filter(u => u.username !== username);
  users.push({ id, username, email, hash: await sha256(password) });
  writeUsers(users);
}

export class LocalAuthProvider extends AuthProvider {
  readonly mode = 'local' as const;
  constructor(private db: LocalDb) { super(); }

  async restore() {
    const id = localStorage.getItem(SESSION) || sessionStorage.getItem(SESSION);
    const u = readLocalUsers().find(x => x.id === id);
    return u ? toUser(u) : null;
  }

  async login(identifier: string, password: string): Promise<AuthUser> {
    const idf = identifier.trim().toLowerCase();
    const u = readLocalUsers().find(x => x.username === idf || x.email.toLowerCase() === idf);
    if (!u || u.hash !== (await sha256(password))) throw new Error('Usuario/email o contraseña incorrectos');
    localStorage.setItem(SESSION, u.id);
    return toUser(u);
  }

  async isUsernameFree(username: string) { return !(await this.db.rpc<boolean>('username_taken', { p_username: username })); }

  async register(r: RegisterRequest): Promise<RegisterResult> {
    if (!(await this.isUsernameFree(r.username))) throw new Error('Ese nombre de usuario ya existe');
    if (readLocalUsers().some(u => u.email.toLowerCase() === r.email.toLowerCase())) throw new Error('Ya existe una cuenta con ese email');
    const id = crypto.randomUUID();
    await addLocalUser(id, r.username, r.email, r.password);
    this.db.uid = id;
    await this.db.insert('profiles', { id, username: r.username, name: r.name, avatar: r.avatar, sports: r.sports });
    localStorage.setItem(SESSION, id);
    return { user: { id, email: r.email, username: r.username }, needsConfirmation: false };
  }

  async logout() { localStorage.removeItem(SESSION); sessionStorage.removeItem(SESSION); }
  async resetPassword() { throw new Error('En el modo demo local no se envían emails'); }
  async updatePassword(password: string) {
    const id = localStorage.getItem(SESSION);
    const users = readLocalUsers();
    const u = users.find(x => x.id === id);
    if (!u) throw new Error('No hay sesión');
    u.hash = await sha256(password);
    writeUsers(users);
  }
}
