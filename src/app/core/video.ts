/*
 * Vídeos por ENLACE (no se suben a nuestra base de datos):
 * YouTube (incl. Shorts), Instagram (posts y reels), TikTok, Vimeo, Facebook,
 * Twitch (clips y vídeos) y Dailymotion. Solo se construyen URLs de inserción
 * oficiales de estos dominios: nunca se inserta una URL arbitraria.
 */
export type VideoProvider = 'youtube' | 'instagram' | 'tiktok' | 'vimeo' | 'facebook' | 'twitch' | 'dailymotion' | 'x';

export interface VideoInfo {
  provider: VideoProvider;
  id: string;
  url: string;          // enlace original (normalizado)
  embed: string | null; // URL del iframe
  thumb: string | null; // miniatura (si el proveedor la da sin API)
  vertical: boolean;    // formato 9:16 (reels, tiktoks, shorts)
  label: string;
}

const LABEL: Record<VideoProvider, string> = {
  youtube: 'YouTube', instagram: 'Instagram', tiktok: 'TikTok', vimeo: 'Vimeo', facebook: 'Facebook', twitch: 'Twitch', dailymotion: 'Dailymotion', x: 'X'
};

export function parseVideo(raw: string | null | undefined): VideoInfo | null {
  if (!raw) return null;
  let u: URL;
  try { u = new URL(raw.trim()); } catch { return null; }
  if (!/^https?:$/.test(u.protocol)) return null;
  const host = u.hostname.replace(/^(www|m|mobile|vm)\./, '');
  const path = u.pathname;
  const mk = (provider: VideoProvider, id: string, embed: string | null, thumb: string | null = null, vertical = false): VideoInfo =>
    ({ provider, id, url: u.toString(), embed, thumb, vertical, label: LABEL[provider] });
  let m: RegExpMatchArray | null;

  // YouTube
  if (host === 'youtu.be' && (m = path.match(/^\/([\w-]{11})/))) return yt(m[1], false);
  if (host === 'youtube.com' || host === 'music.youtube.com' || host === 'youtube-nocookie.com') {
    if ((m = path.match(/^\/shorts\/([\w-]{11})/))) return yt(m[1], true);
    if ((m = path.match(/^\/(?:embed|live|v)\/([\w-]{11})/))) return yt(m[1], false);
    const v = u.searchParams.get('v');
    if (v && /^[\w-]{11}$/.test(v)) return yt(v, false);
  }
  function yt(id: string, vertical: boolean) {
    return mk('youtube', id, `https://www.youtube-nocookie.com/embed/${id}?autoplay=1&rel=0&playsinline=1`, `https://i.ytimg.com/vi/${id}/hqdefault.jpg`, vertical);
  }
  // Instagram
  if (host === 'instagram.com' && (m = path.match(/^\/(?:[\w.]+\/)?(p|reel|reels|tv)\/([\w-]+)/))) {
    const kind = m[1] === 'p' ? 'p' : m[1] === 'tv' ? 'tv' : 'reel';
    return mk('instagram', m[2], `https://www.instagram.com/${kind}/${m[2]}/embed/`, null, kind !== 'p');
  }
  // TikTok (los enlaces cortos vm.tiktok.com no se pueden resolver sin servidor)
  if (host === 'tiktok.com' && (m = path.match(/\/video\/(\d{8,})/))) return mk('tiktok', m[1], `https://www.tiktok.com/embed/v2/${m[1]}`, null, true);
  if (host === 'tiktok.com' || host === 'vt.tiktok.com') return mk('tiktok', path, null, null, true);
  // Vimeo
  if (host === 'vimeo.com' && (m = path.match(/^\/(?:video\/)?(\d{5,})/))) return mk('vimeo', m[1], `https://player.vimeo.com/video/${m[1]}?autoplay=1`);
  if (host === 'player.vimeo.com' && (m = path.match(/^\/video\/(\d{5,})/))) return mk('vimeo', m[1], `https://player.vimeo.com/video/${m[1]}?autoplay=1`);
  // Facebook
  if ((host === 'facebook.com' || host === 'fb.watch') && /video|watch|reel|fb\.watch/.test(host + path)) {
    return mk('facebook', path, `https://www.facebook.com/plugins/video.php?href=${encodeURIComponent(u.toString())}&show_text=false`, null, /reel/.test(path));
  }
  // Twitch (necesita el dominio de la web como "parent")
  const parent = typeof location !== 'undefined' ? location.hostname : 'localhost';
  if (host === 'clips.twitch.tv' && (m = path.match(/^\/([\w-]+)/))) return mk('twitch', m[1], `https://clips.twitch.tv/embed?clip=${m[1]}&parent=${parent}`);
  if (host === 'twitch.tv' && (m = path.match(/\/clip\/([\w-]+)/))) return mk('twitch', m[1], `https://clips.twitch.tv/embed?clip=${m[1]}&parent=${parent}`);
  if (host === 'twitch.tv' && (m = path.match(/^\/videos\/(\d+)/))) return mk('twitch', m[1], `https://player.twitch.tv/?video=${m[1]}&parent=${parent}&autoplay=true`);
  // Dailymotion
  if ((host === 'dailymotion.com' && (m = path.match(/^\/video\/([a-z0-9]+)/i))) || (host === 'dai.ly' && (m = path.match(/^\/([a-z0-9]+)/i)))) {
    return mk('dailymotion', m[1], `https://www.dailymotion.com/embed/video/${m[1]}?autoplay=1`, `https://www.dailymotion.com/thumbnail/video/${m[1]}`);
  }
  // X / Twitter: no tiene iframe directo; se muestra como tarjeta con enlace
  if ((host === 'x.com' || host === 'twitter.com') && (m = path.match(/\/status\/(\d+)/))) return mk('x', m[1], null);
  return null;
}

export const SUPPORTED_VIDEO_HINT = 'YouTube, Instagram, TikTok, Vimeo, Facebook, Twitch, Dailymotion o X';
