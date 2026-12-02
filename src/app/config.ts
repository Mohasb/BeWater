/*
 * Configuración de BE WATER.
 *
 * SUPABASE (cuentas, publicaciones, sesiones, fotos… compartidos entre todos)
 *  - Vacío = modo demo LOCAL: todo funciona pero solo en este navegador,
 *    con datos de ejemplo. Ideal para probar antes de configurar la nube.
 *  - Rellénalo con tu proyecto: Supabase → Project Settings → API
 *      url:     "Project URL"            (https://xxxx.supabase.co)
 *      anonKey: "anon public" / "publishable key"
 *  - Antes, ejecuta supabase/setup.sql en el SQL Editor de Supabase.
 *
 * PUSH (avisos de olas con la web cerrada)
 *  - vapidPublicKey: la clave pública que genera `node scripts/generate-vapid.mjs`.
 *    Vacío = sin notificaciones push (el resto funciona igual).
 *
 * Estas claves están pensadas para ir en el navegador (son públicas).
 */
export const APP_CONFIG = {
  name: 'Be Water',
  supabase: {
    url: 'https://jtvetcbmnibmhiddptlc.supabase.co',
    anonKey: 'sb_publishable_kcG68KqDvkxvPP-TUEAW7g_BGWuD1Qd'
  },
  vapidPublicKey: '',
  /** Cada cuánto se refrescan notificaciones y mensajes (ms) */
  pollMs: 45_000
};

export const isSupabaseConfigured = () => !!(APP_CONFIG.supabase.url && APP_CONFIG.supabase.anonKey);
export const isPushConfigured = () => isSupabaseConfigured() && !!APP_CONFIG.vapidPublicKey;
