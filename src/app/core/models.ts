/* Modelos de datos de BE WATER (coinciden con las tablas de supabase/setup.sql) */
import { Cond, LearnedProfile, SportId } from './scoring';

export type { SportId } from './scoring';

export interface Loc { name: string; lat: number; lng: number; spotId?: string | null; orientation?: number | null; }

export interface QuiverItem { id: string; sport: SportId; name: string; notes: string; }

export interface Prefs {
  favSpots?: string[];
  quiver?: QuiverItem[];
  homeLoc?: Loc | null;
  /** Ajustes de notificaciones */
  notify?: { likes?: boolean; comments?: boolean; follows?: boolean; messages?: boolean; alerts?: boolean };
}

export interface Profile {
  id: string;
  username: string;
  name: string;
  avatar: string;            // emoji
  avatar_url: string | null; // foto (opcional)
  bio: string;
  sports: SportId[];
  level: string;             // iniciación | intermedio | avanzado | pro
  location: string;
  instagram: string;
  website: string;
  verified: boolean;
  prefs: Prefs;
  created_at: string;
}

export type Difficulty = 'todos' | 'intermedio' | 'avanzado';
export interface Spot {
  id: string;
  name: string;
  lat: number;
  lng: number;
  sports: SportId[];
  /** Hacia dónde mira la playa (grados, dirección del mar). Clave para saber si el viento es terral */
  orientation: number | null;
  description: string;
  difficulty: Difficulty;
  region: string;
  photo_url: string | null;
  created_by: string | null;
  approved: boolean;
  created_at: string;
  /** Solo en memoria: playa encontrada en OpenStreetMap (no está en la base de datos) */
  osm?: boolean;
  distKm?: number;
}

export type Visibility = 'public' | 'followers' | 'private';
export type SessionCond = Partial<Omit<Cond, 'time' | 'isDay'>>;
export interface Session {
  id: string;
  user_id: string;
  sport: SportId;
  spot_id: string | null;
  spot_name: string;
  lat: number | null;
  lng: number | null;
  orientation: number | null;
  date: string;          // AAAA-MM-DD
  start_time: string;    // HH:MM
  end_time: string;
  rating: number;        // 1-5: ¿qué tal fue?
  crowd: string;         // vacío | poca | normal | mucha
  board: string;
  notes: string;
  cond: SessionCond;
  cond_auto: boolean;
  photos: string[];
  video_url: string | null;
  visibility: Visibility;
  created_at: string;
}

export type PostKind = 'foto' | 'video' | 'texto' | 'sesion' | 'pregunta';
export interface Post {
  id: string;
  user_id: string;
  sport: SportId | null;
  kind: PostKind;
  text: string;
  photos: string[];
  video_url: string | null;
  spot_id: string | null;
  spot_name: string | null;
  session_id: string | null;
  likes_count: number;
  comments_count: number;
  hidden: boolean;
  pinned: boolean;
  created_at: string;
}

export interface Comment { id: string; post_id: string; user_id: string; text: string; created_at: string; }
export interface Follow { follower_id: string; following_id: string; created_at?: string; }

export type NotifType = 'like' | 'comment' | 'follow' | 'message' | 'alert' | 'event' | 'system';
export interface AppNotification {
  id: string; user_id: string; actor_id: string | null; type: NotifType;
  post_id: string | null; text: string; link: string | null; read: boolean; created_at: string;
}

export interface Message { id: string; from_id: string; to_id: string; text: string; read: boolean; created_at: string; }

export type ReportTarget = 'post' | 'comment' | 'user' | 'spot' | 'event';
export interface Report {
  id: string; reporter_id: string; target_type: ReportTarget; target_id: string;
  reason: string; status: 'abierta' | 'resuelta' | 'descartada'; created_at: string;
}

export interface Article {
  id: string; slug: string; title: string; subtitle: string; sport: SportId | 'general';
  tags: string[]; cover_url: string | null; body: string; read_min: number;
  published: boolean; featured: boolean; author_id: string | null; created_at: string;
  /** artículos incluidos en la web (no se pueden borrar desde el panel, sí ocultar) */
  builtin?: boolean;
}

export interface EventItem {
  id: string; user_id: string; title: string; sport: SportId; description: string;
  spot_id: string | null; spot_name: string; lat: number | null; lng: number | null;
  starts_at: string; max_people: number | null; created_at: string;
}
export interface EventAttendee { event_id: string; user_id: string; created_at?: string; }

export type AlertMode = 'auto' | 'manual';
export interface WaveAlert {
  id: string; user_id: string; sport: SportId;
  spot_id: string | null; spot_name: string; lat: number; lng: number; orientation: number | null;
  mode: AlertMode; min_score: number; days_ahead: number;
  learned: LearnedProfile | null; active: boolean;
  last_notified_at: string | null; last_window: string | null; created_at: string;
}

export interface Announcement { id: string; message: string; level: 'info' | 'aviso' | 'evento'; active: boolean; created_at: string; }

/* ---- Meteo en la web ---- */
export interface DayWx {
  date: string; code: number | null; tmax: number | null; tmin: number | null;
  sunrise: string | null; sunset: string | null; uv: number | null;
  windMax: number | null; gustMax: number | null; windDir: number | null; precip: number | null;
  waveMax: number | null; sst: number | null;
}
export interface SpotForecast { lat: number; lng: number; hours: import('./scoring').Cond[]; days: DayWx[]; marine: boolean; fetchedAt: number; }
