/* Funciones puras de utilidad */

export const pad = (n: number) => String(n).padStart(2, '0');
export const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
export const round = (v: number | null | undefined, d = 0): number | null =>
  v == null || isNaN(v) ? null : Math.round(v * 10 ** d) / 10 ** d;
export const num = (v: unknown): number | null => {
  if (v === '' || v == null) return null;
  const n = parseFloat(String(v).replace(',', '.'));
  return isNaN(n) ? null : n;
};
export const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
export const fmtNum = (v: number | null | undefined, d = 1) => (v == null ? '—' : (round(v, d) ?? 0).toLocaleString('es-ES'));

export const isoDate = (d = new Date()) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const hhmm = (d: Date | null | undefined) => (d && !isNaN(+d) ? `${pad(d.getHours())}:${pad(d.getMinutes())}` : '--:--');
export const parseDate = (iso: string, time = '12:00') => new Date(`${iso}T${time || '12:00'}`);
export const fmtDate = (iso: string | Date, opts?: Intl.DateTimeFormatOptions) =>
  (typeof iso === 'string' ? (iso.length <= 10 ? parseDate(iso) : new Date(iso)) : iso).toLocaleDateString('es-ES', opts || { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });
export const dayName = (iso: string, short = true) => parseDate(iso).toLocaleDateString('es-ES', { weekday: short ? 'short' : 'long' });
export const MONTHS = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic'];

/** "hace 5 min", "hace 2 h", "ayer", "3 dic" */
export function timeAgo(iso: string): string {
  const s = (Date.now() - new Date(iso).getTime()) / 1000;
  if (s < 60) return 'ahora';
  if (s < 3600) return `hace ${Math.floor(s / 60)} min`;
  if (s < 86400) return `hace ${Math.floor(s / 3600)} h`;
  if (s < 172800) return 'ayer';
  if (s < 604800) return `hace ${Math.floor(s / 86400)} días`;
  return new Date(iso).toLocaleDateString('es-ES', { day: 'numeric', month: 'short', year: new Date(iso).getFullYear() === new Date().getFullYear() ? undefined : 'numeric' });
}

const WMO: Record<number, [string, string]> = {
  0: ['Despejado', '☀️'], 1: ['Casi despejado', '🌤️'], 2: ['Parcialmente nuboso', '⛅'], 3: ['Nublado', '☁️'],
  45: ['Niebla', '🌫️'], 48: ['Niebla', '🌫️'],
  51: ['Llovizna débil', '🌦️'], 53: ['Llovizna', '🌦️'], 55: ['Llovizna intensa', '🌧️'], 56: ['Llovizna helada', '🌧️'], 57: ['Llovizna helada', '🌧️'],
  61: ['Lluvia débil', '🌦️'], 63: ['Lluvia', '🌧️'], 65: ['Lluvia fuerte', '🌧️'], 66: ['Lluvia helada', '🌧️'], 67: ['Lluvia helada', '🌧️'],
  71: ['Nieve débil', '🌨️'], 73: ['Nieve', '🌨️'], 75: ['Nieve fuerte', '❄️'], 77: ['Granizo fino', '🌨️'],
  80: ['Chubascos', '🌦️'], 81: ['Chubascos', '🌧️'], 82: ['Chubascos fuertes', '⛈️'], 85: ['Chubascos de nieve', '🌨️'], 86: ['Chubascos de nieve', '🌨️'],
  95: ['Tormenta', '⛈️'], 96: ['Tormenta con granizo', '⛈️'], 99: ['Tormenta con granizo', '⛈️']
};
export const weather = (code: number | null | undefined) => {
  const w = (code != null && WMO[code]) || ['—', '🌡️'];
  return { text: w[0], icon: w[1] };
};
export const DIRS: [string, number][] = [['N', 0], ['NE', 45], ['E', 90], ['SE', 135], ['S', 180], ['SO', 225], ['O', 270], ['NO', 315]];
export const dirName = (deg: number | null | undefined) => (deg == null ? '—' : DIRS[Math.round((((deg % 360) + 360) % 360) / 45) % 8][0]);
/** Nombre del viento en el Mediterráneo español */
export const windLocalName = (deg: number | null | undefined) =>
  deg == null ? '' : ['Tramontana', 'Gregal', 'Levante', 'Siroco', 'Mediodía', 'Lebeche', 'Poniente', 'Mistral'][Math.round((((deg % 360) + 360) % 360) / 45) % 8];
export const knots = (kmh: number | null | undefined) => (kmh == null ? null : Math.round(kmh / 1.852));
export const beaufort = (kmh: number | null | undefined) => {
  if (kmh == null) return '';
  const t = [1, 6, 12, 20, 29, 39, 50, 62, 75, 89, 103, 118];
  const names = ['Calma', 'Ventolina', 'Flojito', 'Flojo', 'Bonancible', 'Fresquito', 'Fresco', 'Frescachón', 'Temporal', 'Temporal fuerte', 'Temporal duro', 'Temporal muy duro', 'Huracán'];
  const i = t.findIndex(x => kmh < x);
  return names[i < 0 ? 12 : i];
};
/** Neopreno recomendado según la temperatura del agua */
export const wetsuit = (sst: number | null | undefined) =>
  sst == null ? '—' : sst >= 23 ? 'Bañador o lycra' : sst >= 20 ? 'Shorty o 2 mm' : sst >= 17 ? '3/2 mm' : sst >= 14 ? '4/3 mm' : sst >= 11 ? '5/4 mm + escarpines' : '6/5 mm, capucha y guantes';

export const normalize = (s: string) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
export const cssVar = (name: string) => getComputedStyle(document.documentElement).getPropertyValue(name).trim();

/** Distancia en km entre dos puntos */
export function distKm(a: { lat: number; lng: number }, b: { lat: number; lng: number }) {
  const R = 6371, dLat = ((b.lat - a.lat) * Math.PI) / 180, dLng = ((b.lng - a.lng) * Math.PI) / 180;
  const x = Math.sin(dLat / 2) ** 2 + Math.cos((a.lat * Math.PI) / 180) * Math.cos((b.lat * Math.PI) / 180) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(x));
}

/** Reduce una imagen en el móvil antes de subirla (JPEG) */
export function resizeImage(file: Blob, max = 1600, quality = 0.82): Promise<Blob> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('No se pudo leer la imagen')); };
    img.onload = () => {
      URL.revokeObjectURL(url);
      const scale = Math.min(1, max / Math.max(img.width, img.height));
      const c = document.createElement('canvas');
      c.width = Math.round(img.width * scale); c.height = Math.round(img.height * scale);
      c.getContext('2d')!.drawImage(img, 0, 0, c.width, c.height);
      c.toBlob(b => (b ? resolve(b) : reject(new Error('No se pudo comprimir la imagen'))), 'image/jpeg', quality);
    };
    img.src = url;
  });
}

export function download(filename: string, text: string, type = 'application/json') {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([text], { type }));
  a.download = filename;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

export function geolocate(): Promise<{ lat: number; lng: number }> {
  return new Promise((res, rej) => {
    if (!navigator.geolocation) return rej(new Error('Geolocalización no disponible'));
    navigator.geolocation.getCurrentPosition(p => res({ lat: p.coords.latitude, lng: p.coords.longitude }), rej,
      { enableHighAccuracy: false, timeout: 12000, maximumAge: 5 * 60000 });
  });
}

/** Escapa texto para insertarlo en HTML */
export const esc = (s: string) => s.replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);

/** Texto de usuario → HTML seguro con #hashtags, @menciones y enlaces */
export function richText(s: string): string {
  return esc(s || '')
    .replace(/(https?:\/\/[^\s<]+)/g, '<a href="$1" target="_blank" rel="noopener nofollow ugc">$1</a>')
    .replace(/(^|\s)#([\p{L}\p{N}_]{2,40})/gu, '$1<a class="hashtag" href="#/buscar?q=%23$2">#$2</a>')
    .replace(/(^|\s)@([a-z0-9_.]{3,20})/g, '$1<a class="mention" href="#/u/$2">@$2</a>')
    .replace(/\n/g, '<br>');
}

/** Markdown sencillo → HTML seguro (artículos escritos desde el panel) */
export function markdown(md: string): string {
  const inline = (t: string) => esc(t)
    .replace(/!\[([^\]]*)\]\((https?:\/\/[^\s)]+)\)/g, '<img src="$2" alt="$1" loading="lazy">')
    .replace(/\[([^\]]+)\]\((https?:\/\/[^\s)]+|#\/[^\s)]+)\)/g, '<a href="$2" target="_blank" rel="noopener">$1</a>')
    .replace(/\*\*([^*]+)\*\*/g, '<b>$1</b>').replace(/(^|[^*])\*([^*]+)\*/g, '$1<i>$2</i>');
  const out: string[] = [];
  let list: 'ul' | 'ol' | null = null;
  let table: string[][] | null = null;
  const closeTable = () => {
    if (!table) return;
    const [head, ...rows] = table;
    out.push('<div class="table-wrap"><table><thead><tr>' + head.map(c => `<th>${inline(c)}</th>`).join('') + '</tr></thead><tbody>'
      + rows.map(r => '<tr>' + r.map(c => `<td>${inline(c)}</td>`).join('') + '</tr>').join('') + '</tbody></table></div>');
    table = null;
  };
  const close = () => { closeTable(); if (list) { out.push(`</${list}>`); list = null; } };
  for (const raw of (md || '').split(/\r?\n/)) {
    const line = raw.trimEnd();
    let m: RegExpMatchArray | null;
    if (!line.trim()) { close(); continue; }
    if (/^\|.*\|$/.test(line.trim())) {
      const cells = line.trim().slice(1, -1).split('|').map(c => c.trim());
      if (cells.every(c => /^:?-{2,}:?$/.test(c))) continue; // separador |---|
      (table ??= []).push(cells);
      continue;
    }
    closeTable();
    if ((m = line.match(/^(#{1,3})\s+(.*)/))) { close(); const l = m[1].length + 1; out.push(`<h${l}>${inline(m[2])}</h${l}>`); continue; }
    if ((m = line.match(/^>\s?(.*)/))) { close(); out.push(`<div class="callout">${inline(m[1])}</div>`); continue; }
    if ((m = line.match(/^[-*]\s+(.*)/))) { if (list !== 'ul') { close(); out.push('<ul>'); list = 'ul'; } out.push(`<li>${inline(m[1])}</li>`); continue; }
    if ((m = line.match(/^\d+[.)]\s+(.*)/))) { if (list !== 'ol') { close(); out.push('<ol>'); list = 'ol'; } out.push(`<li>${inline(m[1])}</li>`); continue; }
    close(); out.push(`<p>${inline(line)}</p>`);
  }
  close();
  return out.join('\n');
}
