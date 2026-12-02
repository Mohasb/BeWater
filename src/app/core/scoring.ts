/*
 * BE WATER · motor de condiciones (código PURO, sin Angular ni dependencias).
 *
 * Este archivo se usa en dos sitios:
 *   - la web (previsión, inicio, mapa…)
 *   - la Edge Function de Supabase que envía los avisos push
 *     (copia en supabase/functions/_shared/scoring.ts → `npm run sync:fn`)
 * Así la web y las notificaciones puntúan exactamente igual.
 *
 * Qué hace:
 *   1. Define los deportes de agua y qué condiciones necesita cada uno.
 *   2. Puntúa cada hora de 0 a 100 para cada deporte (olas, periodo, viento,
 *      dirección respecto a la orientación de la playa, temperatura del agua…).
 *   3. Aprende de tus sesiones (valoración 1-5) cuáles son TUS condiciones
 *      ideales y ajusta la puntuación a tu gusto.
 */

/* ======================= Deportes ======================= */

export type SportId =
  | 'surf' | 'skimboard' | 'bodyboard' | 'longboard' | 'foil'
  | 'kitesurf' | 'windsurf' | 'wingfoil' | 'vela'
  | 'sup' | 'kayak' | 'snorkel' | 'buceo' | 'apnea' | 'natacion';

export type SportKind = 'olas' | 'viento' | 'calma';

/** trapecio: [min, idealDesde, idealHasta, max] */
export type Trap = [number, number, number, number];

export interface SportDef {
  id: SportId;
  name: string;
  emoji: string;
  color: string;
  kind: SportKind;
  short: string;
  /** Altura de ola (m) */
  waves: Trap;
  /** Periodo (s): [mínimo útil, bueno] — más largo es mejor */
  period?: [number, number];
  /** Viento (km/h) */
  wind: Trap;
  /** ¿Le gusta el viento terral (de tierra)? (deportes de olas) */
  likesOffshore?: boolean;
  /** ¿El viento terral es peligroso? (kite, wing, sup, kayak…) */
  offshoreDanger?: boolean;
  /** Temperatura del agua (°C): [mínimo, agradable] */
  sst?: [number, number];
}

export const SPORTS: SportDef[] = [
  { id: 'surf', name: 'Surf', emoji: '🏄', color: '#0ea5c6', kind: 'olas', short: 'Olas de 0,8 a 2,5 m, periodo largo y viento terral o calma.',
    waves: [0.4, 0.8, 2.2, 4], period: [6, 10], wind: [-1, 0, 12, 35], likesOffshore: true },
  { id: 'skimboard', name: 'Skimboard', emoji: '🛹', color: '#f59e0b', kind: 'olas', short: 'Shorebreak pequeño y limpio (0,3–1 m) en orilla con pendiente.',
    waves: [0.15, 0.35, 1, 1.6], period: [5, 8], wind: [-1, 0, 12, 30], likesOffshore: true },
  { id: 'bodyboard', name: 'Bodyboard', emoji: '🌊', color: '#2563eb', kind: 'olas', short: 'Olas huecas de 0,6 a 2,5 m, mejor con terral.',
    waves: [0.4, 0.7, 2.3, 4], period: [6, 10], wind: [-1, 0, 12, 35], likesOffshore: true },
  { id: 'longboard', name: 'Longboard', emoji: '🏄‍♂️', color: '#14b8a6', kind: 'olas', short: 'Olas suaves y pequeñas (0,4–1,3 m) con poco viento.',
    waves: [0.25, 0.45, 1.3, 2.2], period: [6, 9], wind: [-1, 0, 10, 28], likesOffshore: true },
  { id: 'foil', name: 'Surf foil', emoji: '🪁', color: '#8b5cf6', kind: 'olas', short: 'Olas pequeñas y blanditas (0,3–1,2 m), poco viento.',
    waves: [0.15, 0.3, 1.2, 2], period: [5, 9], wind: [-1, 0, 12, 30], likesOffshore: true },
  { id: 'kitesurf', name: 'Kitesurf', emoji: '🪂', color: '#ef4444', kind: 'viento', short: 'Viento de 22 a 40 km/h (12–22 nudos), lateral o lateral-a-tierra.',
    waves: [-1, 0, 1.6, 3.5], wind: [16, 22, 40, 55], offshoreDanger: true },
  { id: 'windsurf', name: 'Windsurf', emoji: '⛵', color: '#f97316', kind: 'viento', short: 'Viento de 25 a 50 km/h (14–27 nudos).',
    waves: [-1, 0, 2, 4], wind: [18, 25, 50, 70], offshoreDanger: true },
  { id: 'wingfoil', name: 'Wingfoil', emoji: '🦅', color: '#d946ef', kind: 'viento', short: 'Viento de 18 a 38 km/h (10–20 nudos), mar no muy picado.',
    waves: [-1, 0, 1.3, 3], wind: [14, 18, 38, 50], offshoreDanger: true },
  { id: 'vela', name: 'Vela', emoji: '⛵', color: '#0284c7', kind: 'viento', short: 'Viento de 12 a 30 km/h y mar manejable.',
    waves: [-1, 0, 1.5, 3], wind: [6, 12, 30, 45] },
  { id: 'sup', name: 'Paddle surf', emoji: '🛶', color: '#10b981', kind: 'calma', short: 'Mar en calma (<0,4 m) y viento flojo (<12 km/h).',
    waves: [-1, 0, 0.35, 0.9], wind: [-1, 0, 10, 22], offshoreDanger: true, sst: [14, 20] },
  { id: 'kayak', name: 'Kayak', emoji: '🚣', color: '#22c55e', kind: 'calma', short: 'Mar en calma o marejadilla y viento flojo.',
    waves: [-1, 0, 0.5, 1.2], wind: [-1, 0, 12, 28], offshoreDanger: true },
  { id: 'snorkel', name: 'Snorkel', emoji: '🤿', color: '#06b6d4', kind: 'calma', short: 'Agua quieta y transparente, sin viento y agua templada.',
    waves: [-1, 0, 0.3, 0.8], wind: [-1, 0, 10, 25], sst: [17, 22] },
  { id: 'buceo', name: 'Buceo', emoji: '🐠', color: '#0891b2', kind: 'calma', short: 'Mar en calma (<0,6 m) para entrar y salir con seguridad.',
    waves: [-1, 0, 0.6, 1.4], wind: [-1, 0, 15, 35], sst: [13, 19] },
  { id: 'apnea', name: 'Apnea / pesca sub', emoji: '🐟', color: '#0f766e', kind: 'calma', short: 'Mar en calma, buena visibilidad y poco viento.',
    waves: [-1, 0, 0.5, 1.2], wind: [-1, 0, 12, 30], sst: [15, 21] },
  { id: 'natacion', name: 'Natación aguas abiertas', emoji: '🏊', color: '#3b82f6', kind: 'calma', short: 'Mar en calma, poco viento y agua por encima de 17 °C.',
    waves: [-1, 0, 0.35, 0.9], wind: [-1, 0, 12, 28], sst: [16, 21] }
];

export const SPORT: Record<SportId, SportDef> = Object.fromEntries(SPORTS.map(s => [s.id, s])) as Record<SportId, SportDef>;
export const sportOf = (id: string | null | undefined): SportDef => SPORT[id as SportId] ?? SPORT.surf;

/* ======================= Condiciones ======================= */

/** Condiciones de una hora */
export interface Cond {
  time: string;           // "2026-12-02T10:00" (hora local del punto)
  waveH: number | null;   // altura significativa total (m)
  wavePeriod: number | null;
  waveDir: number | null; // de dónde vienen las olas (°)
  swellH: number | null;
  swellPeriod: number | null;
  swellDir: number | null;
  windWaveH: number | null;
  wind: number | null;    // km/h
  gust: number | null;
  windDir: number | null; // de dónde viene el viento (°)
  sst: number | null;     // temperatura del agua
  temp: number | null;    // temperatura del aire
  precip: number | null;
  pop: number | null;
  code: number | null;    // código WMO del tiempo
  cloud: number | null;
  isDay: boolean;
  seaLevel: number | null; // nivel del mar (marea aproximada, m)
}

export type FactorKey = 'olas' | 'periodo' | 'viento' | 'direccion' | 'agua' | 'tiempo' | 'luz';

export interface ScoreResult {
  score: number;                          // 0-100
  base: number;                           // sin personalizar
  factors: Partial<Record<FactorKey, number>>; // 0-1
  reasons: string[];
  personal: boolean;                      // ¿se ha ajustado a tus gustos?
}

const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
/** 0 fuera de [a,d], 1 dentro de [b,c] y rampas lineales */
export function trap(x: number, [a, b, c, d]: Trap): number {
  if (x <= a || x >= d) return 0;
  if (x < b) return (x - a) / (b - a);
  if (x <= c) return 1;
  return (d - x) / (d - c);
}
const ramp = (x: number, lo: number, hi: number) => clamp((x - lo) / (hi - lo), 0, 1);
const angDiff = (a: number, b: number) => { const d = Math.abs(((a - b) % 360) + 360) % 360; return d > 180 ? 360 - d : d; };

/**
 * Tipo de viento respecto a la playa.
 * orientation = hacia dónde MIRA la playa (dirección del mar), en grados.
 * Devuelve -1 (terral puro, de tierra) … 0 (lateral) … +1 (de mar, a tierra).
 */
export function windSide(windDir: number | null, orientation: number | null | undefined): number | null {
  if (windDir == null || orientation == null) return null;
  return Math.cos((angDiff(windDir, orientation) * Math.PI) / 180);
}
export const windSideLabel = (side: number | null) =>
  side == null ? '' : side <= -0.55 ? 'terral' : side >= 0.55 ? 'de mar' : side < 0 ? 'lateral-terral' : 'lateral';

/** Puntúa una hora para un deporte (sin personalizar) */
export function scoreHour(c: Cond, sportId: SportId, orientation?: number | null): ScoreResult {
  const s = SPORT[sportId];
  const f: Partial<Record<FactorKey, number>> = {};
  const reasons: string[] = [];
  const side = windSide(c.windDir, orientation);
  const wind = c.wind ?? 0;
  const waves = c.waveH ?? (s.kind === 'olas' ? 0 : 0.2);

  if (s.kind === 'olas') {
    f.olas = trap(waves, s.waves);
    const per = c.swellPeriod ?? c.wavePeriod;
    f.periodo = per == null || !s.period ? 0.6 : 0.25 + 0.75 * ramp(per, s.period[0], s.period[1]);
    // Viento: el terral limpia la ola; el de mar la estropea
    let eff = wind;
    if (side != null) eff = side <= -0.55 ? wind * 0.35 : side < 0.2 ? wind * 0.75 : wind * (1 + 0.3 * side);
    f.viento = trap(eff, s.wind);
    if (side != null && side <= -0.55 && wind > 35) f.viento *= 0.6; // terral demasiado fuerte
    // Exposición: ¿las olas entran de frente a la playa?
    const wd = c.swellDir ?? c.waveDir;
    if (wd != null && orientation != null) {
      const d = angDiff(wd, orientation);
      f.direccion = d <= 45 ? 1 : d <= 75 ? 0.8 : d <= 100 ? 0.5 : 0.25;
    }
    if (f.olas >= 0.9) reasons.push(`Olas de ${fmt(waves)} m, ideales`);
    else if (waves < s.waves[1]) reasons.push(waves < s.waves[0] ? `Casi sin olas (${fmt(waves)} m)` : `Olas pequeñas (${fmt(waves)} m)`);
    else reasons.push(`Olas grandes (${fmt(waves)} m)`);
    if (per != null) reasons.push(per >= (s.period?.[1] ?? 9) ? `Periodo largo (${Math.round(per)} s): olas con fuerza` : per < (s.period?.[0] ?? 6) ? `Periodo corto (${Math.round(per)} s): mar de viento` : `Periodo de ${Math.round(per)} s`);
    if (side != null && wind >= 5) reasons.push(`Viento ${windSideLabel(side)} de ${Math.round(wind)} km/h`);
    else if (wind < 8) reasons.push('Casi sin viento: agua lisa');
  } else if (s.kind === 'viento') {
    f.viento = trap(wind, s.wind);
    const gustRatio = c.gust && wind > 5 ? c.gust / wind : 1;
    if (gustRatio > 1.6) { f.viento *= 0.75; reasons.push('Viento racheado'); }
    f.olas = trap(waves, s.waves);
    if (side != null) {
      f.direccion = s.offshoreDanger && side <= -0.55 ? 0.3 : side >= 0.85 ? 0.8 : 1;
      if (s.offshoreDanger && side <= -0.55 && wind > 10) reasons.push('⚠️ Viento terral: te aleja de la costa');
    }
    const kn = Math.round(wind / 1.852);
    reasons.unshift(f.viento >= 0.9 ? `Viento ideal: ${Math.round(wind)} km/h (${kn} nudos)` : wind < s.wind[1] ? `Poco viento: ${Math.round(wind)} km/h (${kn} nudos)` : `Mucho viento: ${Math.round(wind)} km/h (${kn} nudos)`);
    if (side != null && wind >= 8) reasons.push(`Dirección ${windSideLabel(side)}`);
  } else {
    f.olas = trap(waves, s.waves);
    f.viento = trap(wind, s.wind);
    if (side != null && s.offshoreDanger && side <= -0.55 && wind > 12) { f.direccion = 0.4; reasons.push('⚠️ Terral: cuidado, te aleja de la orilla'); }
    reasons.push(waves <= s.waves[2] ? `Mar en calma (${fmt(waves)} m)` : `Mar movido (${fmt(waves)} m)`);
    reasons.push(wind <= s.wind[2] ? `Viento flojo (${Math.round(wind)} km/h)` : `Viento de ${Math.round(wind)} km/h`);
  }

  if (s.sst && c.sst != null) {
    f.agua = 0.35 + 0.65 * ramp(c.sst, s.sst[0] - 3, s.sst[1]);
    if (c.sst < s.sst[0]) reasons.push(`Agua fría (${Math.round(c.sst)} °C)`);
  }
  // Lluvia y tormentas
  const storm = c.code != null && c.code >= 95;
  f.tiempo = storm ? 0.15 : (c.precip ?? 0) >= 2 ? 0.6 : (c.precip ?? 0) > 0.2 ? 0.85 : 1;
  if (storm) reasons.push('⚡ Tormenta: no te metas');
  f.luz = c.isDay ? 1 : 0.12;

  const w = (k: FactorKey, base: number) => (f[k] == null ? 1 : base + (1 - base) * f[k]!);
  let score: number;
  if (s.kind === 'olas') score = 100 * Math.pow(f.olas!, 0.85) * w('periodo', 0.45) * w('viento', 0.4) * w('direccion', 0.3);
  else if (s.kind === 'viento') score = 100 * Math.pow(f.viento!, 0.9) * w('olas', 0.5) * w('direccion', 0.2);
  else score = 100 * Math.pow(f.olas!, 0.8) * Math.pow(f.viento!, 0.7) * w('direccion', 0.3) * w('agua', 0.55);
  score *= w('tiempo', 0) * w('luz', 0);
  score = Math.round(clamp(score, 0, 100));
  return { score, base: score, factors: f, reasons, personal: false };
}

const fmt = (v: number) => (Math.round(v * 10) / 10).toString().replace('.', ',');

/* ======================= Niveles ======================= */

export const LEVELS = [
  { min: 80, label: 'Épico', color: '#7c3aed', emoji: '🔥' },
  { min: 65, label: 'Bueno', color: '#16a34a', emoji: '🤙' },
  { min: 45, label: 'Decente', color: '#0ea5c6', emoji: '👍' },
  { min: 25, label: 'Regular', color: '#d97706', emoji: '😐' },
  { min: -1, label: 'Flojo', color: '#94a3b8', emoji: '💤' }
];
export const levelOf = (score: number) => LEVELS.find(l => score >= l.min)!;

/* ======================= Aprendizaje ======================= */

/** Lo mínimo que hace falta de una sesión para aprender */
export interface LearnSample {
  sport: string;
  rating: number; // 1-5
  cond: Partial<Pick<Cond, 'waveH' | 'wavePeriod' | 'swellPeriod' | 'wind' | 'windDir' | 'sst'>>;
  orientation?: number | null;
}

type LearnKey = 'waveH' | 'period' | 'wind' | 'side' | 'sst';
export interface LearnedProfile {
  sport: SportId;
  n: number;        // sesiones con datos
  nGood: number;    // sesiones valoradas con 4-5
  ideal: Partial<Record<LearnKey, number>>;
  tol: Partial<Record<LearnKey, number>>;
  /** peso de lo aprendido en la puntuación final (0-0.6) */
  weight: number;
  updatedAt: string;
}

const MIN_TOL: Record<LearnKey, number> = { waveH: 0.25, period: 1.5, wind: 6, side: 0.45, sst: 2 };
const valueOf = (s: LearnSample, k: LearnKey): number | null => {
  const c = s.cond || {};
  switch (k) {
    case 'waveH': return c.waveH ?? null;
    case 'period': return c.swellPeriod ?? c.wavePeriod ?? null;
    case 'wind': return c.wind ?? null;
    case 'side': return windSide(c.windDir ?? null, s.orientation);
    case 'sst': return c.sst ?? null;
  }
};

/**
 * Aprende tus condiciones ideales para un deporte a partir de tus sesiones:
 * media ponderada de las sesiones que valoraste bien (4-5 ⭐, las de 5 pesan el doble)
 * y su dispersión como tolerancia. Hacen falta al menos 3 sesiones buenas.
 */
export function learnProfile(samples: LearnSample[], sport: SportId): LearnedProfile | null {
  const mine = samples.filter(s => s.sport === sport && (s.cond?.waveH != null || s.cond?.wind != null));
  const good = mine.filter(s => s.rating >= 4);
  if (good.length < 3) return null;
  const ideal: LearnedProfile['ideal'] = {}, tol: LearnedProfile['tol'] = {};
  for (const k of ['waveH', 'period', 'wind', 'side', 'sst'] as LearnKey[]) {
    const pts = good.map(s => ({ v: valueOf(s, k), w: s.rating >= 5 ? 2 : 1 })).filter((p): p is { v: number; w: number } => p.v != null);
    if (pts.length < 3) continue;
    const W = pts.reduce((a, p) => a + p.w, 0);
    const mean = pts.reduce((a, p) => a + p.v * p.w, 0) / W;
    const sd = Math.sqrt(pts.reduce((a, p) => a + p.w * (p.v - mean) ** 2, 0) / W);
    ideal[k] = Math.round(mean * 100) / 100;
    tol[k] = Math.round(Math.max(MIN_TOL[k], sd * 1.3) * 100) / 100;
  }
  if (!Object.keys(ideal).length) return null;
  return { sport, n: mine.length, nGood: good.length, ideal, tol, weight: Math.min(0.6, 0.15 + good.length * 0.05), updatedAt: new Date().toISOString() };
}

/** 0-1: cuánto se parecen unas condiciones a tus sesiones buenas */
export function personalMatch(c: Cond, p: LearnedProfile, orientation?: number | null): number | null {
  const vals: Record<LearnKey, number | null> = {
    waveH: c.waveH, period: c.swellPeriod ?? c.wavePeriod, wind: c.wind, side: windSide(c.windDir, orientation), sst: c.sst
  };
  let sum = 0, k = 0;
  for (const key of Object.keys(p.ideal) as LearnKey[]) {
    const v = vals[key];
    if (v == null) continue;
    const z = (v - p.ideal[key]!) / (p.tol[key] || MIN_TOL[key]);
    sum += z * z; k++;
  }
  return k ? Math.exp(-0.5 * (sum / k)) : null;
}

/** Puntuación final: la general mezclada con lo que la app ha aprendido de ti */
export function scoreFor(c: Cond, sport: SportId, orientation?: number | null, profile?: LearnedProfile | null): ScoreResult {
  const r = scoreHour(c, sport, orientation);
  if (!profile || profile.sport !== sport) return r;
  const m = personalMatch(c, profile, orientation);
  if (m == null) return r;
  // Lo aprendido nunca convierte en buena una hora peligrosa o de noche
  const gate = Math.min(r.factors.luz ?? 1, r.factors.tiempo ?? 1, r.base < 5 ? 0.3 : 1);
  const mixed = (1 - profile.weight) * r.base + profile.weight * 100 * m * gate;
  const score = Math.round(clamp(mixed, 0, 100));
  if (m > 0.7) r.reasons.unshift('⭐ Parecido a tus mejores sesiones');
  return { ...r, score, personal: true };
}

/* ======================= Ventanas ======================= */

export interface Window { start: string; end: string; score: number; peak: string; hours: number; }

/** Agrupa horas seguidas por encima de un umbral (solo de día) */
export function bestWindows(hours: { time: string; score: number }[], min = 45): Window[] {
  const out: Window[] = [];
  let cur: Window | null = null;
  for (const h of hours) {
    if (h.score >= min) {
      if (!cur) cur = { start: h.time, end: h.time, score: h.score, peak: h.time, hours: 1 };
      else { cur.end = h.time; cur.hours++; if (h.score > cur.score) { cur.score = h.score; cur.peak = h.time; } }
    } else if (cur) { out.push(cur); cur = null; }
  }
  if (cur) out.push(cur);
  return out.sort((a, b) => b.score - a.score);
}

/* ======================= Open-Meteo ======================= */

export const OM_HOURLY = 'temperature_2m,wind_speed_10m,wind_direction_10m,wind_gusts_10m,precipitation,precipitation_probability,weather_code,cloud_cover,is_day';
export const OM_MARINE = 'wave_height,wave_direction,wave_period,swell_wave_height,swell_wave_period,swell_wave_direction,wind_wave_height,sea_surface_temperature,sea_level_height_msl';
export const OM_DAILY = 'weather_code,temperature_2m_max,temperature_2m_min,sunrise,sunset,uv_index_max,wind_speed_10m_max,wind_gusts_10m_max,wind_direction_10m_dominant,precipitation_sum';
const co = (lat: number, lng: number) => `latitude=${lat.toFixed(3)}&longitude=${lng.toFixed(3)}`;
export const omForecastUrl = (lat: number, lng: number, days = 7) =>
  `https://api.open-meteo.com/v1/forecast?${co(lat, lng)}&hourly=${OM_HOURLY}&daily=${OM_DAILY}&timezone=auto&forecast_days=${days}`;
export const omMarineUrl = (lat: number, lng: number, days = 7, vars = OM_MARINE) =>
  `https://marine-api.open-meteo.com/v1/marine?${co(lat, lng)}&hourly=${vars}&timezone=auto&forecast_days=${days}`;

/** Punto desplazado `km` hacia `bearing` (para buscar datos de mar mar adentro) */
export function offsetPoint(lat: number, lng: number, bearing: number, km: number) {
  const R = 6371, br = (bearing * Math.PI) / 180, φ1 = (lat * Math.PI) / 180, λ1 = (lng * Math.PI) / 180, d = km / R;
  const φ2 = Math.asin(Math.sin(φ1) * Math.cos(d) + Math.cos(φ1) * Math.sin(d) * Math.cos(br));
  const λ2 = λ1 + Math.atan2(Math.sin(br) * Math.sin(d) * Math.cos(φ1), Math.cos(d) - Math.sin(φ1) * Math.sin(φ2));
  return { lat: (φ2 * 180) / Math.PI, lng: (λ2 * 180) / Math.PI };
}

/** ¿Tiene datos de olas la respuesta marina? */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export const hasWaves = (m: any) => Array.isArray(m?.hourly?.wave_height) && m.hourly.wave_height.some((v: number | null) => v != null);

/** Une la previsión meteorológica y la marina en horas `Cond` */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function mergeOpenMeteo(w: any, m: any | null): Cond[] {
  const H = w.hourly, M = m?.hourly;
  const idx: Record<string, number> = {};
  M?.time?.forEach((t: string, i: number) => (idx[t] = i));
  return H.time.map((t: string, i: number) => {
    const j = idx[t];
    const mv = (k: string): number | null => (M && j != null && M[k] ? M[k][j] ?? null : null);
    return {
      time: t,
      waveH: mv('wave_height'), wavePeriod: mv('wave_period'), waveDir: mv('wave_direction'),
      swellH: mv('swell_wave_height'), swellPeriod: mv('swell_wave_period'), swellDir: mv('swell_wave_direction'),
      windWaveH: mv('wind_wave_height'), sst: mv('sea_surface_temperature'), seaLevel: mv('sea_level_height_msl'),
      wind: H.wind_speed_10m?.[i] ?? null, gust: H.wind_gusts_10m?.[i] ?? null, windDir: H.wind_direction_10m?.[i] ?? null,
      temp: H.temperature_2m?.[i] ?? null, precip: H.precipitation?.[i] ?? null, pop: H.precipitation_probability?.[i] ?? null,
      code: H.weather_code?.[i] ?? null, cloud: H.cloud_cover?.[i] ?? null, isDay: H.is_day ? H.is_day[i] === 1 : true
    } as Cond;
  });
}
