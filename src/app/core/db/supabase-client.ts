/* Cliente de Supabase compartido (auth + datos + archivos), cargado bajo demanda */
import type { SupabaseClient } from '@supabase/supabase-js';
import { APP_CONFIG } from '../../config';

let client: Promise<SupabaseClient> | null = null;

export function supabaseClient(): Promise<SupabaseClient> {
  client ??= import('@supabase/supabase-js').then(m =>
    m.createClient(APP_CONFIG.supabase.url, APP_CONFIG.supabase.anonKey, {
      // PKCE: los enlaces de los emails vuelven con ?code=… (no chocan con las rutas #/…)
      auth: { persistSession: true, autoRefreshToken: true, storageKey: 'bewater-auth', flowType: 'pkce', detectSessionInUrl: true }
    }));
  return client;
}
