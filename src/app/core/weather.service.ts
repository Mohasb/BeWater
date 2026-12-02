/*
 * Meteorología y estado del mar con Open-Meteo (gratis, sin API key).
 *  - Previsión: api.open-meteo.com · Mar: marine-api.open-meteo.com
 *  - Histórico (sesiones antiguas): archive-api.open-meteo.com
 * Si el punto está pegado a tierra y el modelo marino no tiene datos, se busca
 * unos km mar adentro (hacia donde mira la playa o en las 4 direcciones).
 */
import { Injectable } from '@angular/core';
import { DayWx, Loc, SessionCond, SpotForecast } from './models';
import { Cond, OM_DAILY, OM_HOURLY, OM_MARINE, hasWaves, mergeOpenMeteo, offsetPoint, omForecastUrl, omMarineUrl } from './scoring';
import { isoDate, pad, parseDate, round } from './utils';

const TTL = 30 * 60 * 1000;
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Json = any;
const co = (lat: number, lng: number) => `latitude=${lat.toFixed(3)}&longitude=${lng.toFixed(3)}`;

@Injectable({ providedIn: 'root' })
export class WeatherService {
  private mem = new Map<string, Promise<Json>>();

  private getJSON(url: string, cache = true): Promise<Json> {
    if (cache) {
      try {
        const c = JSON.parse(sessionStorage.getItem('bw:wx:' + url) || 'null');
        if (c && Date.now() - c.t < TTL) return Promise.resolve(c.d);
      } catch { /* ignorar */ }
      const inflight = this.mem.get(url);
      if (inflight) return inflight;
    }
    const p = fetch(url).then(async r => {
      if (!r.ok) throw new Error('HTTP ' + r.status);
      const d = await r.json();
      if (d.error) throw new Error(d.reason || 'Error de la API del tiempo');
      if (cache) { try { sessionStorage.setItem('bw:wx:' + url, JSON.stringify({ t: Date.now(), d })); } catch { /* lleno */ } }
      return d;
    }).finally(() => setTimeout(() => this.mem.delete(url), 1000));
    this.mem.set(url, p);
    return p;
  }

  /** Datos marinos del punto o, si no hay, de un punto cercano mar adentro */
  private async marine(lat: number, lng: number, orientation: number | null | undefined, extra: (la: number, ln: number) => string): Promise<Json | null> {
    const tries: { lat: number; lng: number }[] = [{ lat, lng }];
    if (orientation != null) tries.push(offsetPoint(lat, lng, orientation, 4), offsetPoint(lat, lng, orientation, 9));
    else for (const b of [90, 180, 270, 0]) tries.push(offsetPoint(lat, lng, b, 6));
    for (const p of tries) {
      try {
        const m = await this.getJSON(extra(p.lat, p.lng));
        if (hasWaves(m)) return m;
      } catch { /* siguiente punto */ }
    }
    return null;
  }

  /** Previsión de 7 días por horas (tiempo + mar) para un punto */
  async forecast(loc: Pick<Loc, 'lat' | 'lng' | 'orientation'>, days = 7): Promise<SpotForecast> {
    const { lat, lng } = loc;
    const [w, m] = await Promise.all([
      this.getJSON(omForecastUrl(lat, lng, days)),
      this.marine(lat, lng, loc.orientation, (la, ln) => omMarineUrl(la, ln, days))
    ]);
    const hours = mergeOpenMeteo(w, m);
    const D = w.daily;
    const dayList: DayWx[] = D.time.map((d: string, i: number) => {
      const hs = hours.filter(h => h.time.startsWith(d));
      const wv = hs.map(h => h.waveH).filter((v): v is number => v != null);
      const st = hs.map(h => h.sst).filter((v): v is number => v != null);
      return {
        date: d, code: D.weather_code?.[i] ?? null, tmax: D.temperature_2m_max?.[i] ?? null, tmin: D.temperature_2m_min?.[i] ?? null,
        sunrise: D.sunrise?.[i] ?? null, sunset: D.sunset?.[i] ?? null, uv: D.uv_index_max?.[i] ?? null,
        windMax: D.wind_speed_10m_max?.[i] ?? null, gustMax: D.wind_gusts_10m_max?.[i] ?? null, windDir: D.wind_direction_10m_dominant?.[i] ?? null,
        precip: D.precipitation_sum?.[i] ?? null, waveMax: wv.length ? Math.max(...wv) : null, sst: st.length ? st.reduce((a, b) => a + b, 0) / st.length : null
      };
    });
    return { lat, lng, hours, days: dayList, marine: !!m, fetchedAt: Date.now() };
  }

  /** Hora actual dentro de una previsión */
  static nowIndex(f: SpotForecast): number {
    const key = `${isoDate()}T${pad(new Date().getHours())}`;
    const i = f.hours.findIndex(h => h.time.startsWith(key));
    return i < 0 ? 0 : i;
  }

  /** Condiciones en una fecha/hora concretas (para rellenar sesiones automáticamente) */
  async at(lat: number, lng: number, orientation: number | null, dateISO: string, time = '12:00'): Promise<SessionCond> {
    const d = parseDate(dateISO);
    const daysAgo = (Date.now() - +d) / 86400000;
    if (daysAgo < -15) throw new Error('Solo hay previsión para los próximos 15 días');
    const range = `start_date=${dateISO}&end_date=${dateISO}`;
    const wUrl = daysAgo > 80
      ? `https://archive-api.open-meteo.com/v1/archive?${co(lat, lng)}&hourly=${OM_HOURLY.replace(',precipitation_probability', '')}&daily=${OM_DAILY}&timezone=auto&${range}`
      : `https://api.open-meteo.com/v1/forecast?${co(lat, lng)}&hourly=${OM_HOURLY}&daily=${OM_DAILY}&timezone=auto&${range}`;
    const [w, m] = await Promise.all([
      this.getJSON(wUrl),
      this.marine(lat, lng, orientation, (la, ln) => `https://marine-api.open-meteo.com/v1/marine?${co(la, ln)}&hourly=${OM_MARINE}&timezone=auto&${range}`)
    ]);
    const hours = mergeOpenMeteo(w, m);
    const hh = pad(+String(time || '12:00').slice(0, 2));
    const h: Cond | undefined = hours.find(x => x.time === `${dateISO}T${hh}:00`) || hours[12];
    if (!h) throw new Error('Sin datos para esa fecha');
    return {
      waveH: round(h.waveH, 2), wavePeriod: round(h.wavePeriod, 1), waveDir: round(h.waveDir), swellH: round(h.swellH, 2), swellPeriod: round(h.swellPeriod, 1),
      swellDir: round(h.swellDir), windWaveH: round(h.windWaveH, 2), wind: round(h.wind), gust: round(h.gust), windDir: round(h.windDir),
      sst: round(h.sst, 1), temp: round(h.temp, 1), precip: h.precip, code: h.code, cloud: h.cloud, seaLevel: round(h.seaLevel, 2)
    };
  }

  /** Buscador de lugares */
  async geocode(q: string): Promise<Loc[]> {
    const d = await this.getJSON(`https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(q)}&count=8&language=es&format=json`, false);
    return (d.results || []).map((r: Json) => ({ name: [r.name, r.admin2 || r.admin1, r.country_code].filter(Boolean).join(', '), lat: r.latitude, lng: r.longitude }));
  }
}
