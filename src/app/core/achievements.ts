/* Logros (insignias) calculados a partir de las sesiones */
import { Session } from './models';
import { sessionHours } from './sessions.service';

export interface Achievement { id: string; icon: string; name: string; desc: string; done: boolean; progress?: string; }

export function achievements(sessions: Session[]): Achievement[] {
  const n = sessions.length;
  const sports = new Set(sessions.map(s => s.sport));
  const spots = new Set(sessions.map(s => s.spot_id || s.spot_name).filter(Boolean));
  const hours = sessions.reduce((a, s) => a + sessionHours(s), 0);
  const dawn = sessions.some(s => s.start_time && s.start_time < '08:00');
  const sunset = sessions.some(s => s.end_time && s.end_time >= '20:00');
  const epic = sessions.filter(s => s.rating === 5).length;
  const cold = sessions.some(s => (s.cond?.sst ?? 99) < 14);
  const big = sessions.some(s => (s.cond?.waveH ?? 0) >= 2);
  const wind = sessions.some(s => (s.cond?.wind ?? 0) >= 35);
  const months = new Set(sessions.map(s => s.date.slice(0, 7)));
  const winter = sessions.some(s => ['12', '01', '02'].includes(s.date.slice(5, 7)));
  // Racha: semanas seguidas con al menos una sesión
  const weeks = [...new Set(sessions.map(s => { const d = new Date(s.date); return Math.floor((+d - 345600000) / 604800000); }))].sort((a, b) => a - b);
  let streak = 0, best = 0;
  weeks.forEach((w, i) => { streak = i && w === weeks[i - 1] + 1 ? streak + 1 : 1; best = Math.max(best, streak); });

  return [
    { id: 'first', icon: '🌊', name: 'Primer baño', desc: 'Registra tu primera sesión', done: n >= 1 },
    { id: 's10', icon: '🔟', name: 'Habitual', desc: '10 sesiones registradas', done: n >= 10, progress: `${Math.min(n, 10)}/10` },
    { id: 's50', icon: '🏅', name: 'Adicto al agua', desc: '50 sesiones registradas', done: n >= 50, progress: `${Math.min(n, 50)}/50` },
    { id: 'h100', icon: '⏱️', name: '100 horas', desc: '100 horas en el agua', done: hours >= 100, progress: `${Math.round(Math.min(hours, 100))}/100 h` },
    { id: 'dawn', icon: '🌅', name: 'Dawn patrol', desc: 'Una sesión antes de las 8:00', done: dawn },
    { id: 'sunset', icon: '🌇', name: 'Golden hour', desc: 'Una sesión hasta las 20:00 o más', done: sunset },
    { id: 'epic', icon: '🔥', name: 'Día épico', desc: 'Una sesión de 5 estrellas', done: epic >= 1 },
    { id: 'multi', icon: '🎯', name: 'Todoterreno', desc: '3 deportes de agua distintos', done: sports.size >= 3, progress: `${Math.min(sports.size, 3)}/3` },
    { id: 'explorer', icon: '🧭', name: 'Explorador', desc: '5 spots distintos', done: spots.size >= 5, progress: `${Math.min(spots.size, 5)}/5` },
    { id: 'cold', icon: '🥶', name: 'Agua fría', desc: 'Sesión con el agua por debajo de 14 °C', done: cold },
    { id: 'winter', icon: '❄️', name: 'Guerrero de invierno', desc: 'Una sesión en diciembre, enero o febrero', done: winter },
    { id: 'big', icon: '🌋', name: 'Big wave', desc: 'Sesión con olas de 2 m o más', done: big },
    { id: 'wind', icon: '🌪️', name: 'Viento duro', desc: 'Sesión con más de 35 km/h de viento', done: wind },
    { id: 'year', icon: '📅', name: 'Todo el año', desc: 'Sesiones en 12 meses distintos', done: months.size >= 12, progress: `${Math.min(months.size, 12)}/12` },
    { id: 'streak', icon: '⚡', name: 'En racha', desc: '4 semanas seguidas con sesión', done: best >= 4, progress: `${Math.min(best, 4)}/4` }
  ];
}
