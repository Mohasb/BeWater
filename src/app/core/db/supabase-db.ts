/*
 * Backend Supabase: tablas de PostgreSQL (ver supabase/setup.sql) + bucket
 * público `media` para las fotos. Las políticas RLS deciden qué puede hacer
 * cada usuario; los contadores (me gusta, comentarios) y las notificaciones
 * los mantienen triggers de la base de datos.
 */
import { APP_CONFIG } from '../../config';
import { Db, Filter, Query, Val } from './db';
import { supabaseClient } from './supabase-client';

const BUCKET = 'media';
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Builder = any;

const quote = (v: Val) => {
  const s = String(v);
  return /[,()."\s]/.test(s) ? `"${s.replace(/"/g, '\\"')}"` : s;
};
/** Filtro simple → sintaxis de PostgREST para .or() */
function orPart(f: Filter): string {
  switch (f[0]) {
    case 'in': return `${f[1]}.in.(${f[2].map(quote).join(',')})`;
    case 'ilike': return `${f[1]}.ilike.${quote(f[2])}`;
    case 'is': return `${f[1]}.is.${f[2]}`;
    case 'contains': return `${f[1]}.cs.{${f[2].map(quote).join(',')}}`;
    case 'overlaps': return `${f[1]}.ov.{${f[2].map(quote).join(',')}}`;
    case 'or': return `or(${f[1].map(orPart).join(',')})`;
    default: return `${f[1]}.${f[0]}.${quote(f[2])}`;
  }
}

function apply(b: Builder, where: Filter[] = []): Builder {
  for (const f of where) {
    switch (f[0]) {
      case 'in': b = b.in(f[1], f[2]); break;
      case 'ilike': b = b.ilike(f[1], f[2]); break;
      case 'contains': b = b.contains(f[1], f[2]); break;
      case 'overlaps': b = b.overlaps(f[1], f[2]); break;
      case 'is': b = b.is(f[1], f[2]); break;
      case 'or': b = b.or(f[1].map(orPart).join(',')); break;
      default: b = b[f[0]](f[1], f[2]);
    }
  }
  return b;
}

const check = <T>(r: { data: T; error: { message: string } | null }): T => {
  if (r.error) throw new Error(r.error.message);
  return r.data;
};

export class SupabaseDb extends Db {
  readonly kind = 'cloud' as const;
  private sb = supabaseClient;

  async select<T>(table: string, q: Query = {}): Promise<T[]> {
    let b = apply((await this.sb()).from(table).select(q.select || '*'), q.where);
    for (const o of q.order || []) b = b.order(o.col, { ascending: !!o.asc });
    if (q.limit != null) b = q.offset ? b.range(q.offset, q.offset + q.limit - 1) : b.limit(q.limit);
    return (check(await b) as T[]) || [];
  }

  async count(table: string, where: Filter[] = []): Promise<number> {
    const r = await apply((await this.sb()).from(table).select('*', { count: 'exact', head: true }), where);
    if (r.error) throw new Error(r.error.message);
    return r.count ?? 0;
  }

  async insert<T>(table: string, rows: Partial<T> | Partial<T>[]): Promise<T[]> {
    return check(await (await this.sb()).from(table).insert(rows as object).select()) as T[];
  }

  async update<T>(table: string, where: Filter[], patch: Partial<T>): Promise<T[]> {
    return check(await apply((await this.sb()).from(table).update(patch as object), where).select()) as T[];
  }

  async upsert<T>(table: string, rows: Partial<T> | Partial<T>[], onConflict?: string): Promise<T[]> {
    return check(await (await this.sb()).from(table).upsert(rows as object, onConflict ? { onConflict } : undefined).select()) as T[];
  }

  async remove(table: string, where: Filter[]): Promise<void> {
    if (!where.length) throw new Error('remove sin filtro');
    check(await apply((await this.sb()).from(table).delete(), where));
  }

  async rpc<T>(fn: string, args: Record<string, unknown> = {}): Promise<T> {
    return check(await (await this.sb()).rpc(fn, args)) as T;
  }

  async upload(path: string, blob: Blob, contentType: string): Promise<string> {
    const sb = await this.sb();
    check(await sb.storage.from(BUCKET).upload(path, blob, { contentType, upsert: true, cacheControl: '31536000' }));
    return `${APP_CONFIG.supabase.url.replace(/\/$/, '')}/storage/v1/object/public/${BUCKET}/${path}`;
  }

  async removeFiles(urls: string[]): Promise<void> {
    const marker = `/object/public/${BUCKET}/`;
    const paths = urls.map(u => (u.includes(marker) ? decodeURIComponent(u.split(marker)[1]) : null)).filter((p): p is string => !!p);
    for (let i = 0; i < paths.length; i += 100) await (await this.sb()).storage.from(BUCKET).remove(paths.slice(i, i + 100));
  }
}
