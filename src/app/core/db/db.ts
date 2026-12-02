/*
 * Contrato de la capa de datos ("repository pattern").
 *
 * Toda la app habla con esta clase abstracta, nunca directamente con Supabase.
 * Implementaciones:
 *   - SupabaseDb: PostgreSQL + Storage de Supabase (datos compartidos de verdad)
 *   - LocalDb:    localStorage + IndexedDB (modo demo sin servidor, un solo navegador)
 * Para cambiar de backend en el futuro basta con otra clase que extienda Db.
 * La seguridad real (quién puede leer/escribir qué) está en las políticas RLS
 * de la base de datos (supabase/setup.sql), no en la web.
 */

export type Val = string | number | boolean | null;
export type Filter =
  | ['eq' | 'neq' | 'gt' | 'gte' | 'lt' | 'lte', string, Val]
  | ['in', string, Val[]]
  | ['ilike', string, string]
  | ['contains' | 'overlaps', string, Val[]]
  | ['is', string, null | boolean]
  | ['or', Filter[]];

export interface Query {
  where?: Filter[];
  order?: { col: string; asc?: boolean }[];
  limit?: number;
  offset?: number;
  /** columnas (por defecto todas) */
  select?: string;
}

export const eq = (col: string, v: Val): Filter => ['eq', col, v];
export const inList = (col: string, v: Val[]): Filter => ['in', col, v];

export abstract class Db {
  abstract readonly kind: 'local' | 'cloud';

  abstract select<T>(table: string, q?: Query): Promise<T[]>;
  abstract count(table: string, where?: Filter[]): Promise<number>;
  abstract insert<T>(table: string, rows: Partial<T> | Partial<T>[]): Promise<T[]>;
  abstract update<T>(table: string, where: Filter[], patch: Partial<T>): Promise<T[]>;
  abstract upsert<T>(table: string, rows: Partial<T> | Partial<T>[], onConflict?: string): Promise<T[]>;
  abstract remove(table: string, where: Filter[]): Promise<void>;
  abstract rpc<T>(fn: string, args?: Record<string, unknown>): Promise<T>;

  /** Sube un archivo (imagen) y devuelve su URL pública */
  abstract upload(path: string, blob: Blob, contentType: string): Promise<string>;
  abstract removeFiles(urls: string[]): Promise<void>;

  async one<T>(table: string, where: Filter[]): Promise<T | null> {
    return (await this.select<T>(table, { where, limit: 1 }))[0] ?? null;
  }
}
