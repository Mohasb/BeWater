/*
 * BE WATER · Edge Function "push"
 *
 * Envía notificaciones push (Web Push con VAPID) a los móviles/ordenadores.
 *
 *   { type: "alerts" }        → (cron cada hora) revisa los avisos de olas de todos y avisa
 *   { type: "notification", id } → (trigger) push de una notificación nueva (me gusta, comentario…)
 *   { type: "message", id }   → (trigger) push de un mensaje privado nuevo
 *   { type: "test" }          → (usuario) notificación de prueba a sus dispositivos
 *   { type: "broadcast", title, body, link } → (solo admin) notificación a todos
 *
 * Las llamadas internas (cron y triggers) llevan la cabecera x-cron-secret.
 * Las del usuario llevan su sesión (Authorization: Bearer …) y se comprueban aquí.
 *
 * Despliegue (ver README):
 *   supabase functions deploy push --no-verify-jwt
 *   supabase secrets set VAPID_KEYS='{"publicKey":…,"privateKey":…}' CRON_SECRET=… VAPID_SUBJECT=mailto:tu@correo
 */
import { createClient, SupabaseClient } from 'npm:@supabase/supabase-js@2';
import * as webpush from 'jsr:@negrel/webpush@0.3.0';
import {
  SPORT, SportId, Window, LearnedProfile, bestWindows, hasWaves, levelOf, mergeOpenMeteo, offsetPoint,
  omForecastUrl, omMarineUrl, scoreFor
} from '../_shared/scoring.ts';

const SUPABASE_URL = Deno.env.get('SUPABASE_URL')!;
const SERVICE_KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
const CRON_SECRET = Deno.env.get('CRON_SECRET') ?? '';
const VAPID_SUBJECT = Deno.env.get('VAPID_SUBJECT') ?? 'mailto:admin@example.com';

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-cron-secret',
  'Access-Control-Allow-Methods': 'POST, OPTIONS'
};
const json = (data: unknown, status = 200) => new Response(JSON.stringify(data), { status, headers: { ...cors, 'Content-Type': 'application/json' } });

const db: SupabaseClient = createClient(SUPABASE_URL, SERVICE_KEY, { auth: { persistSession: false } });

/* ---------------- Web Push ---------------- */
let appServer: webpush.ApplicationServer | null = null;
async function server() {
  if (appServer) return appServer;
  const raw = Deno.env.get('VAPID_KEYS');
  if (!raw) throw new Error('Falta el secreto VAPID_KEYS');
  const vapidKeys = await webpush.importVapidKeys(JSON.parse(raw), { extractable: false });
  appServer = await webpush.ApplicationServer.new({ contactInformation: VAPID_SUBJECT, vapidKeys });
  return appServer;
}

interface Sub { endpoint: string; user_id: string; p256dh: string; auth: string; app_url: string | null; }
interface Note { title: string; body: string; link: string; tag?: string; }

/** Formato que entiende el service worker de Angular (SwPush) */
function payload(n: Note, appUrl: string | null) {
  const base = (appUrl || '').replace(/#.*$/, '');
  const url = base ? `${base}#${n.link}` : `/#${n.link}`;
  return JSON.stringify({
    notification: {
      title: n.title, body: n.body, tag: n.tag, renotify: !!n.tag,
      icon: base ? `${base}icons/icon-192x192.png` : undefined,
      badge: base ? `${base}icons/icon-96x96.png` : undefined,
      data: { url, onActionClick: { default: { operation: 'navigateLastFocusedOrOpen', url } } }
    }
  });
}

/** Envía a todos los dispositivos de los usuarios indicados. Borra las suscripciones caducadas. */
async function pushTo(userIds: string[], note: Note | ((uid: string) => Note)): Promise<number> {
  if (!userIds.length) return 0;
  const srv = await server();
  let sent = 0;
  for (let i = 0; i < userIds.length; i += 200) {
    const { data: subs } = await db.from('push_subscriptions').select('endpoint,user_id,p256dh,auth,app_url').in('user_id', userIds.slice(i, i + 200));
    await Promise.all((subs as Sub[] ?? []).map(async s => {
      const n = typeof note === 'function' ? note(s.user_id) : note;
      try {
        await srv.subscribe({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }).pushTextMessage(payload(n, s.app_url), { ttl: 6 * 3600, urgency: webpush.Urgency.High });
        sent++;
      } catch (e) {
        const gone = e instanceof webpush.PushMessageError && e.isGone();
        if (gone) await db.from('push_subscriptions').delete().eq('endpoint', s.endpoint);
        else console.error('push', s.endpoint.slice(0, 60), String(e));
      }
    }));
  }
  return sent;
}

/** Preferencias de notificación del usuario (Ajustes) */
async function wants(userId: string, key: 'likes' | 'comments' | 'follows' | 'messages' | 'alerts'): Promise<boolean> {
  const { data } = await db.from('user_prefs').select('prefs').eq('user_id', userId).maybeSingle();
  return data?.prefs?.notify?.[key] !== false;
}

async function nameOf(userId: string | null) {
  if (!userId) return { name: 'Be Water', username: '' };
  const { data } = await db.from('profiles').select('name,username').eq('id', userId).maybeSingle();
  return { name: data?.name || 'Alguien', username: data?.username || '' };
}

/* ---------------- Avisos de olas (cron) ---------------- */
interface Alert {
  id: string; user_id: string; sport: SportId; spot_name: string; lat: number; lng: number; orientation: number | null;
  mode: 'auto' | 'manual'; min_score: number; days_ahead: number; learned: LearnedProfile | null;
  last_notified_at: string | null; last_window: string | null;
}

async function getJSON(url: string) {
  const r = await fetch(url);
  if (!r.ok) throw new Error(`${r.status} ${url}`);
  return r.json();
}
async function marine(lat: number, lng: number, orientation: number | null, days: number) {
  const tries = [{ lat, lng }];
  if (orientation != null) tries.push(offsetPoint(lat, lng, orientation, 4), offsetPoint(lat, lng, orientation, 9));
  else for (const b of [90, 180, 270, 0]) tries.push(offsetPoint(lat, lng, b, 6));
  for (const p of tries) {
    try { const m = await getJSON(omMarineUrl(p.lat, p.lng, days)); if (hasWaves(m)) return m; } catch { /* siguiente */ }
  }
  return null;
}

const DAY_NAMES = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
function whenText(peak: string, todayLocal: string) {
  const day = peak.slice(0, 10);
  const h = +peak.slice(11, 13);
  const tomorrow = new Date(Date.parse(todayLocal + 'T12:00:00Z') + 86400_000).toISOString().slice(0, 10);
  const d = day === todayLocal ? 'hoy' : day === tomorrow ? 'mañana' : `el ${DAY_NAMES[new Date(day + 'T12:00:00Z').getUTCDay()]}`;
  return `${d} a las ${h}:00`;
}

async function runAlerts() {
  const { data: alerts, error } = await db.from('alerts').select('*').eq('active', true).limit(5000);
  if (error) throw error;
  const list = (alerts ?? []) as Alert[];
  // Agrupar por punto para pedir la previsión una sola vez
  const groups = new Map<string, Alert[]>();
  for (const a of list) {
    const k = `${a.lat.toFixed(2)},${a.lng.toFixed(2)},${a.orientation ?? ''}`;
    groups.set(k, [...(groups.get(k) ?? []), a]);
  }
  let notified = 0, checked = 0;
  for (const group of groups.values()) {
    const a0 = group[0];
    const days = Math.min(7, Math.max(2, ...group.map(a => a.days_ahead + 1)));
    let w: any, m: any;
    try { [w, m] = await Promise.all([getJSON(omForecastUrl(a0.lat, a0.lng, days)), marine(a0.lat, a0.lng, a0.orientation, days)]); }
    catch (e) { console.error('meteo', String(e)); continue; }
    const hours = mergeOpenMeteo(w, m);
    // Hora local del spot (Open-Meteo devuelve horas locales con timezone=auto)
    const nowLocal = new Date(Date.now() + (w.utc_offset_seconds ?? 0) * 1000).toISOString().slice(0, 13); // AAAA-MM-DDTHH
    const todayLocal = nowLocal.slice(0, 10);
    for (const a of group) {
      checked++;
      const last = a.last_notified_at ? Date.parse(a.last_notified_at) : 0;
      if (Date.now() - last < 20 * 3600_000) continue; // como mucho un aviso al día
      const limitDay = new Date(Date.parse(todayLocal + 'T12:00:00Z') + a.days_ahead * 86400_000).toISOString().slice(0, 10);
      const scored = hours
        .filter(h => h.time.slice(0, 13) >= nowLocal && h.time.slice(0, 10) <= limitDay)
        .map(h => ({ time: h.time, score: scoreFor(h, a.sport, a.orientation, a.mode === 'auto' ? a.learned : null).score }));
      const threshold = a.mode === 'auto' ? 65 : a.min_score;
      const best: Window | undefined = bestWindows(scored, threshold)[0];
      if (!best || best.peak.slice(0, 10) === a.last_window?.slice(0, 10)) continue;
      if (!(await wants(a.user_id, 'alerts'))) continue;

      const sp = SPORT[a.sport] ?? SPORT.surf;
      const lvl = levelOf(best.score);
      const note: Note = {
        title: `${sp.emoji} ${lvl.label} para ${sp.name.toLowerCase()} en ${a.spot_name}`,
        body: `${whenText(best.peak, todayLocal)} · ${best.score}/100${a.mode === 'auto' && a.learned ? ' (a tu gusto)' : ''}. ¡Prepara la tabla! 🤙`,
        link: `/prevision?deporte=${a.sport}`,
        tag: `alert-${a.id}`
      };
      await db.from('notifications').insert({ user_id: a.user_id, actor_id: null, type: 'alert', text: `${note.title} ${note.body}`.slice(0, 200), link: note.link });
      await pushTo([a.user_id], note);
      await db.from('alerts').update({ last_notified_at: new Date().toISOString(), last_window: best.peak }).eq('id', a.id);
      notified++;
    }
  }
  return { alerts: list.length, checked, notified };
}

/* ---------------- Push de notificaciones y mensajes ---------------- */
const NOTIF_PREF: Record<string, 'likes' | 'comments' | 'follows' | null> = { like: 'likes', comment: 'comments', follow: 'follows', event: 'comments', message: null, system: null, alert: null };

async function pushNotification(id: string) {
  const { data: n } = await db.from('notifications').select('*').eq('id', id).maybeSingle();
  if (!n) return { pushed: 0 };
  const pref = NOTIF_PREF[n.type];
  if (pref && !(await wants(n.user_id, pref))) return { pushed: 0 };
  const actor = await nameOf(n.actor_id);
  const icon = { like: '❤️', comment: '💬', follow: '👋', event: '📅' }[n.type as string] ?? '🌊';
  const link = n.link || (n.post_id ? `/post/${n.post_id}` : actor.username ? `/u/${actor.username}` : '/notificaciones');
  return { pushed: await pushTo([n.user_id], { title: `${icon} ${actor.name}`, body: n.text, link, tag: n.type === 'like' ? `like-${n.post_id}` : undefined }) };
}

async function pushMessage(id: string) {
  const { data: m } = await db.from('messages').select('*').eq('id', id).maybeSingle();
  if (!m || !(await wants(m.to_id, 'messages'))) return { pushed: 0 };
  const from = await nameOf(m.from_id);
  return { pushed: await pushTo([m.to_id], { title: `✉️ ${from.name}`, body: m.text.slice(0, 140), link: `/mensajes/${from.username}`, tag: `msg-${m.from_id}` }) };
}

/* ---------------- Peticiones ---------------- */
async function userFrom(req: Request) {
  const token = (req.headers.get('Authorization') || '').replace(/^Bearer\s+/i, '');
  if (!token) return null;
  const { data } = await db.auth.getUser(token);
  return data.user ?? null;
}

Deno.serve(async req => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  try {
    const body = await req.json().catch(() => ({}));
    const internal = !!CRON_SECRET && req.headers.get('x-cron-secret') === CRON_SECRET;

    switch (body.type) {
      case 'alerts':
        if (!internal) return json({ error: 'No autorizado' }, 401);
        return json(await runAlerts());
      case 'notification':
        if (!internal) return json({ error: 'No autorizado' }, 401);
        return json(await pushNotification(String(body.id)));
      case 'message':
        if (!internal) return json({ error: 'No autorizado' }, 401);
        return json(await pushMessage(String(body.id)));
      case 'test': {
        const user = await userFrom(req);
        if (!user) return json({ error: 'Inicia sesión' }, 401);
        const pushed = await pushTo([user.id], { title: '🌊 Be Water', body: '¡Las notificaciones funcionan! Te avisaremos cuando haya buenas condiciones.', link: '/alertas', tag: 'test' });
        return json({ pushed });
      }
      case 'broadcast': {
        const user = await userFrom(req);
        if (!user) return json({ error: 'Inicia sesión' }, 401);
        const { data: adm } = await db.from('admins').select('user_id').eq('user_id', user.id).maybeSingle();
        if (!adm) return json({ error: 'Solo administradores' }, 403);
        const title = String(body.title || 'Be Water').slice(0, 60), text = String(body.body || '').slice(0, 200);
        const link = typeof body.link === 'string' && body.link.startsWith('/') ? body.link : '/notificaciones';
        if (!text) return json({ error: 'Falta el mensaje' }, 400);
        const { data: users } = await db.from('profiles').select('id').limit(100000);
        const ids = (users ?? []).map(u => u.id as string);
        for (let i = 0; i < ids.length; i += 500) {
          await db.from('notifications').insert(ids.slice(i, i + 500).map(id => ({ user_id: id, actor_id: null, type: 'system', text: `${title}: ${text}`.slice(0, 200), link })));
        }
        const pushed = await pushTo(ids, { title, body: text, link, tag: 'broadcast' });
        return json({ notified: ids.length, pushed });
      }
      default:
        return json({ error: 'Tipo desconocido' }, 400);
    }
  } catch (e) {
    console.error(e);
    return json({ error: String((e as Error)?.message ?? e) }, 500);
  }
});
