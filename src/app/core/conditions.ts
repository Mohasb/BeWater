/* Ayudas para pintar previsiones puntuadas (web) */
import { Injectable, inject } from '@angular/core';
import { AuthService } from './auth.service';
import { SpotForecast } from './models';
import { Cond, LearnedProfile, ScoreResult, SportId, Window, bestWindows, scoreFor } from './scoring';
import { SessionsService } from './sessions.service';

export interface ScoredHour extends Cond { r: ScoreResult; }
export interface DayScore { date: string; best: number; window: Window | null; hours: ScoredHour[]; }

export function scoreForecast(f: SpotForecast, sport: SportId, orientation: number | null | undefined, profile: LearnedProfile | null | undefined): ScoredHour[] {
  return f.hours.map(h => ({ ...h, r: scoreFor(h, sport, orientation, profile) }));
}

export function byDay(hours: ScoredHour[]): DayScore[] {
  const map = new Map<string, ScoredHour[]>();
  for (const h of hours) { const d = h.time.slice(0, 10); (map.get(d) || map.set(d, []).get(d)!).push(h); }
  return [...map.entries()].map(([date, hs]) => {
    const w = bestWindows(hs.map(h => ({ time: h.time, score: h.r.score })), 1)[0] ?? null;
    return { date, best: Math.max(0, ...hs.map(h => h.r.score)), window: w, hours: hs };
  });
}

/** Deportes a mostrar para el usuario (los de su perfil o los más populares) */
@Injectable({ providedIn: 'root' })
export class ConditionsService {
  private auth = inject(AuthService);
  private sessions = inject(SessionsService);
  mySports(): SportId[] {
    const s = this.auth.profile()?.sports;
    return s?.length ? s : ['surf', 'skimboard', 'kitesurf', 'sup'];
  }
  profileFor(sport: SportId) { return this.sessions.learned()[sport] ?? null; }
}
