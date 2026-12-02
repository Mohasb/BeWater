/*
 * Avisos de olas / condiciones.
 *  - Cada aviso = spot + deporte + umbral ("decente", "bueno", "épico") o modo
 *    AUTOMÁTICO (usa lo que la app ha aprendido de tus sesiones).
 *  - PUSH: el navegador se suscribe con la clave VAPID y la suscripción se
 *    guarda en `push_subscriptions`. La Edge Function `push` (cada hora)
 *    calcula la previsión con el MISMO scoring.ts y envía la notificación.
 *  - Además, dentro de la web se comprueban tus avisos al abrirla (funciona
 *    también sin push y en el modo demo).
 */
import { Injectable, inject, signal } from '@angular/core';
import { SwPush } from '@angular/service-worker';
import { APP_CONFIG, isPushConfigured, isSupabaseConfigured } from '../config';
import { AuthService } from './auth.service';
import { Db, eq } from './db/db';
import { supabaseClient } from './db/supabase-client';
import { WaveAlert } from './models';
import { SPORT, Window, bestWindows, levelOf, scoreFor } from './scoring';
import { SessionsService } from './sessions.service';
import { WeatherService } from './weather.service';

export interface AlertHit { alert: WaveAlert; window: Window; }
export type PushState = 'unsupported' | 'not-configured' | 'denied' | 'off' | 'on' | 'working';

@Injectable({ providedIn: 'root' })
export class AlertsService {
  private db = inject(Db);
  private auth = inject(AuthService);
  private sessions = inject(SessionsService);
  private wx = inject(WeatherService);
  private swPush = inject(SwPush);

  readonly alerts = signal<WaveAlert[]>([]);
  readonly hits = signal<AlertHit[]>([]);
  readonly pushState = signal<PushState>('off');
  private loadedFor: string | null = null;

  async load(force = false) {
    const uid = this.auth.uid();
    if (!uid) { this.alerts.set([]); this.loadedFor = null; return; }
    if (!force && this.loadedFor === uid) return;
    this.loadedFor = uid;
    this.alerts.set(await this.db.select<WaveAlert>('alerts', { where: [eq('user_id', uid)], order: [{ col: 'created_at' }] }));
  }

  async save(a: Partial<WaveAlert>): Promise<WaveAlert> {
    const uid = this.auth.uid();
    if (!uid) throw new Error('Inicia sesión para crear avisos');
    // Solo se recalcula lo aprendido si viene el deporte (no al encender/apagar un aviso)
    const data = { ...a, user_id: uid, ...(a.sport ? { learned: this.sessions.learned()[a.sport] ?? null } : {}) };
    const [row] = a.id ? await this.db.update<WaveAlert>('alerts', [eq('id', a.id)], data) : await this.db.insert<WaveAlert>('alerts', data);
    this.alerts.update(l => [row, ...l.filter(x => x.id !== row.id)]);
    return row;
  }
  async remove(id: string) {
    await this.db.remove('alerts', [eq('id', id)]);
    this.alerts.update(l => l.filter(x => x.id !== id));
  }

  /** Copia a los avisos lo último que se ha aprendido (lo usa el servidor de push) */
  async syncLearned() {
    await this.load();
    const learned = this.sessions.learned();
    for (const a of this.alerts()) {
      const p = learned[a.sport] ?? null;
      if (JSON.stringify(p?.ideal ?? null) !== JSON.stringify(a.learned?.ideal ?? null)) {
        await this.db.update('alerts', [eq('id', a.id)], { learned: p }).catch(() => undefined);
        a.learned = p;
      }
    }
  }

  /** Umbral efectivo: en automático, "bueno" para ti (65) */
  static threshold(a: Pick<WaveAlert, 'mode' | 'min_score'>) { return a.mode === 'auto' ? 65 : a.min_score; }

  /** Comprueba tus avisos con la previsión actual (dentro de la web) */
  async check(): Promise<AlertHit[]> {
    await this.load();
    const out: AlertHit[] = [];
    for (const a of this.alerts().filter(x => x.active)) {
      try {
        const f = await this.wx.forecast({ lat: a.lat, lng: a.lng, orientation: a.orientation }, Math.max(2, Math.min(7, a.days_ahead + 1)));
        const now = Date.now();
        const hours = f.hours.filter(h => new Date(h.time).getTime() >= now - 3600_000)
          .map(h => ({ time: h.time, score: scoreFor(h, a.sport, a.orientation, a.mode === 'auto' ? (this.sessions.learned()[a.sport] ?? a.learned) : null).score }));
        const w = bestWindows(hours, AlertsService.threshold(a))[0];
        if (w) out.push({ alert: a, window: w });
      } catch { /* sin conexión */ }
    }
    this.hits.set(out.sort((x, y) => y.window.score - x.window.score));
    return out;
  }

  static describe(h: AlertHit) {
    const d = new Date(h.window.peak);
    const day = d.toDateString() === new Date().toDateString() ? 'hoy' : d.toLocaleDateString('es-ES', { weekday: 'long', day: 'numeric' });
    return `${SPORT[h.alert.sport].emoji} ${levelOf(h.window.score).label} en ${h.alert.spot_name} ${day} a las ${d.getHours()}:00 (${h.window.score}/100)`;
  }

  /* ---------- Push ---------- */
  async refreshPushState() {
    if (!('Notification' in window) || !this.swPush.isEnabled) { this.pushState.set(isPushConfigured() ? 'unsupported' : 'not-configured'); return; }
    if (!isPushConfigured()) { this.pushState.set('not-configured'); return; }
    if (Notification.permission === 'denied') { this.pushState.set('denied'); return; }
    const sub = await new Promise<PushSubscription | null>(res => { const s = this.swPush.subscription.subscribe(v => { res(v); queueMicrotask(() => s.unsubscribe()); }); });
    this.pushState.set(sub ? 'on' : 'off');
  }

  async enablePush() {
    if (!isPushConfigured()) throw new Error('Las notificaciones push aún no están configuradas en esta web');
    if (!this.swPush.isEnabled) throw new Error('Tu navegador no admite notificaciones. En iPhone: añade la web a la pantalla de inicio y ábrela desde ahí');
    const uid = this.auth.uid();
    if (!uid) throw new Error('Inicia sesión');
    this.pushState.set('working');
    try {
      const sub = await this.swPush.requestSubscription({ serverPublicKey: APP_CONFIG.vapidPublicKey });
      const j = sub.toJSON();
      await this.db.upsert('push_subscriptions', {
        endpoint: sub.endpoint, user_id: uid, p256dh: j.keys?.['p256dh'], auth: j.keys?.['auth'],
        app_url: location.origin + location.pathname, user_agent: navigator.userAgent.slice(0, 300)
      }, 'endpoint');
      this.pushState.set('on');
    } catch (e) {
      await this.refreshPushState();
      throw Notification.permission === 'denied' ? new Error('Has bloqueado las notificaciones. Actívalas en los ajustes del navegador para esta web') : e;
    }
  }

  async disablePush() {
    const sub = await new Promise<PushSubscription | null>(res => { const s = this.swPush.subscription.subscribe(v => { res(v); queueMicrotask(() => s.unsubscribe()); }); });
    if (sub) await this.db.remove('push_subscriptions', [eq('endpoint', sub.endpoint)]).catch(() => undefined);
    await this.swPush.unsubscribe().catch(() => undefined);
    this.pushState.set('off');
  }

  /** Pide al servidor una notificación de prueba a tus dispositivos */
  async testPush() {
    if (!isSupabaseConfigured()) throw new Error('Solo con Supabase configurado');
    const { error } = await (await supabaseClient()).functions.invoke('push', { body: { type: 'test' } });
    if (error) throw new Error('No se pudo enviar: ¿has desplegado la función "push"? (' + error.message + ')');
  }
}
