/*
 * Datos de ejemplo del MODO DEMO LOCAL (solo cuando no hay Supabase configurado).
 * Crea spots, artículos, usuarios ficticios, publicaciones, sesiones y quedadas
 * para poder probar toda la web. Nunca se suben a la nube.
 *   - admin / admin  → administrador
 *   - demo  / demo   → usuario normal con sesiones (para ver el aprendizaje)
 */
import { addLocalUser } from './auth/local-auth';
import { SEED_ARTICLES } from './data/articles';
import { SEED_SPOTS } from './data/spots';
import { LocalDb } from './db/local-db';
import { SportId } from './scoring';
import { isoDate, pad } from './utils';

const VERSION = 'v1';
const U = {
  admin: '00000000-0000-4000-8000-000000000001',
  demo: '00000000-0000-4000-8000-000000000002',
  laura: '00000000-0000-4000-8000-000000000003',
  marcos: '00000000-0000-4000-8000-000000000004',
  nerea: '00000000-0000-4000-8000-000000000005',
  pau: '00000000-0000-4000-8000-000000000006',
  ivan: '00000000-0000-4000-8000-000000000007'
};

function rng(seed: number) {
  return () => {
    seed |= 0; seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const ago = (h: number) => new Date(Date.now() - h * 3600_000).toISOString();
const daysAgo = (d: number) => { const x = new Date(); x.setDate(x.getDate() - d); return isoDate(x); };
const inDays = (d: number, hour: number) => { const x = new Date(); x.setDate(x.getDate() + d); x.setHours(hour, 0, 0, 0); return x.toISOString(); };

export async function seedLocalDemo(db: LocalDb) {
  try { if (localStorage.getItem('bw:seeded') === VERSION) return; } catch { return; }

  // Spots y artículos
  const spots = SEED_SPOTS.map(([name, lat, lng, orientation, sports, region, difficulty, description]) => ({
    name, lat, lng, orientation, sports, region, difficulty, description, approved: true, created_by: null, photo_url: null
  }));
  const spotRows = await db.insert<{ id: string; name: string; lat: number; lng: number; orientation: number | null }>('spots', spots);
  const spot = (n: string) => spotRows.find(s => s.name.includes(n))!;
  await db.insert('articles', SEED_ARTICLES.map(a => ({ ...a, cover_url: null, published: true, featured: !!a.featured, author_id: U.admin })));

  // Usuarios
  const people: [string, string, string, string, string, SportId[], string, string][] = [
    [U.admin, 'admin', 'admin', 'Admin Be Water', '💧', ['surf', 'skimboard'], 'Equipo de Be Water 🌊', 'Alicante'],
    [U.demo, 'demo', 'demo', 'Dani Demo', '🏄', ['surf', 'skimboard', 'sup'], 'Surf y skim en la Costa Blanca. Siempre buscando el shorebreak perfecto.', 'Benidorm'],
    [U.laura, 'laura_skim', 'demo', 'Laura Martínez', '🛹', ['skimboard', 'surf'], 'Skimboarder desde los 12. Wraps y más wraps 🤙', 'Cádiz'],
    [U.marcos, 'marcos_kite', 'demo', 'Marcos Ruiz', '🪁', ['kitesurf', 'wingfoil', 'windsurf'], 'Instructor de kite en Santa Pola. Si sopla, estoy en el agua.', 'Santa Pola'],
    [U.nerea, 'nerea.surf', 'demo', 'Nerea Etxeberria', '🌊', ['surf', 'longboard'], 'Longboard en Zarautz. Noseriding lover.', 'Zarautz'],
    [U.pau, 'pau_sup', 'demo', 'Pau Ferrer', '🛶', ['sup', 'kayak', 'snorkel'], 'Rutas en paddle y kayak por las calas de Jávea.', 'Jávea'],
    [U.ivan, 'ivan_bodyboard', 'demo', 'Iván Gómez', '🐬', ['bodyboard', 'surf'], 'Bodyboard en el Cantábrico y el Mediterráneo.', 'Valencia']
  ];
  for (const [id, username, pass, name, avatar, sports, bio, location] of people) {
    await addLocalUser(id, username, `${username.replace('.', '')}@bewater.demo`, pass);
    await db.insert('profiles', { id, username, name, avatar, sports, bio, location, level: id === U.nerea || id === U.marcos ? 'avanzado' : 'intermedio', verified: id === U.admin || id === U.marcos, created_at: ago(24 * 60) });
  }
  await db.insert('admins', { user_id: U.admin });

  // Seguimientos
  const follows: [string, string][] = [[U.demo, U.laura], [U.demo, U.marcos], [U.demo, U.nerea], [U.laura, U.demo], [U.marcos, U.demo], [U.pau, U.demo], [U.nerea, U.laura], [U.ivan, U.nerea], [U.laura, U.ivan], [U.pau, U.marcos]];
  await db.insert('follows', follows.map(([a, b]) => ({ follower_id: a, following_id: b, created_at: ago(500) })));

  // Sesiones de "demo" con condiciones: la app aprende que sus mejores días son ~1 m, 8 s y viento flojo
  const r = rng(7);
  const muchavista = spot('Muchavista'), poniente = spot('Poniente');
  const sessions = [];
  for (let i = 0; i < 16; i++) {
    const skim = i % 3 === 0;
    const sp = skim ? poniente : muchavista;
    const waveH = skim ? 0.3 + r() * 0.8 : 0.5 + r() * 1.4;
    const period = 5 + r() * 5;
    const wind = 3 + r() * 25;
    const idealW = skim ? 0.6 : 1.1;
    const quality = 1 - Math.min(1, Math.abs(waveH - idealW) / 0.8) * 0.5 - Math.min(1, wind / 30) * 0.4 + (period - 7) * 0.05;
    const rating = Math.max(1, Math.min(5, Math.round(1 + quality * 4 + (r() - 0.5))));
    const h = 7 + Math.floor(r() * 9);
    sessions.push({
      user_id: U.demo, sport: (skim ? 'skimboard' : 'surf') as SportId, spot_id: sp.id, spot_name: sp.name, lat: sp.lat, lng: sp.lng, orientation: sp.orientation,
      date: daysAgo(4 + i * 9), start_time: `${pad(h)}:00`, end_time: `${pad(h + 2)}:00`, rating, crowd: ['vacío', 'poca', 'normal'][i % 3], board: skim ? 'Skim Victoria 52"' : "Fish 5'10\"",
      notes: rating >= 4 ? 'Muy buena sesión, olas ordenadas.' : rating <= 2 ? 'Mar de viento, poco que rascar.' : 'Sesión normalita.',
      cond: { waveH: Math.round(waveH * 10) / 10, wavePeriod: Math.round(period * 10) / 10, swellPeriod: Math.round(period * 10) / 10, waveDir: 90, wind: Math.round(wind), windDir: r() > 0.5 ? 270 : 90, gust: Math.round(wind * 1.4), sst: 15 + Math.round(r() * 9), temp: 14 + Math.round(r() * 14) },
      cond_auto: true, photos: [], video_url: null, visibility: 'public', created_at: ago((4 + i * 9) * 24)
    });
  }
  // Algunas sesiones de los demás (para el ranking)
  const others: [string, SportId, string][] = [[U.laura, 'skimboard', 'Victoria'], [U.laura, 'surf', 'Palmar'], [U.marcos, 'kitesurf', 'Lisa'], [U.marcos, 'wingfoil', 'Lisa'], [U.marcos, 'kitesurf', 'Arenales'], [U.nerea, 'longboard', 'Zarautz'], [U.nerea, 'surf', 'Zarautz'], [U.pau, 'sup', 'Arenal'], [U.pau, 'snorkel', 'Granadella'], [U.ivan, 'bodyboard', 'Patacona']];
  others.forEach(([u, sport, s], i) => {
    const sp = spot(s);
    sessions.push({ user_id: u, sport, spot_id: sp.id, spot_name: sp.name, lat: sp.lat, lng: sp.lng, orientation: sp.orientation, date: daysAgo(1 + i * 2), start_time: '10:00', end_time: '12:00', rating: 3 + (i % 3), crowd: 'poca', board: '', notes: '', cond: {}, cond_auto: false, photos: [], video_url: null, visibility: 'public', created_at: ago((1 + i * 2) * 24) });
  });
  await db.insert('sessions', sessions);

  // Publicaciones
  const posts: { user_id: string; sport: SportId | null; kind: string; text: string; spot: string | null; h: number; pinned?: boolean }[] = [
    { user_id: U.admin, sport: null, kind: 'texto', text: '¡Bienvenid@s a Be Water! 🌊 La comunidad de deportes de agua. Elige tus deportes en tu perfil, apunta tus sesiones y deja que la app aprenda cuándo te avisa. Comparte tus fotos y vídeos (enlaces de Instagram, TikTok o YouTube). #bewater', spot: null, h: 200, pinned: true },
    { user_id: U.laura, sport: 'skimboard', kind: 'texto', text: 'Shorebreak perfecto esta mañana en La Victoria 🛹 Olas de medio metro, limpias y con la marea subiendo. Quien no vino se lo perdió 😎 #skimboard #cadiz', spot: 'Victoria', h: 3 },
    { user_id: U.marcos, sport: 'kitesurf', kind: 'texto', text: 'Levante de 25 nudos toda la tarde en Playa Lisa 🪁 Con la 9 m iba sobrado. Mañana repetimos, ¿quién se apunta? #kitesurf #santapola', spot: 'Lisa', h: 6 },
    { user_id: U.nerea, sport: 'longboard', kind: 'texto', text: 'Mañana de cristal en Zarautz. Olas de rodilla-cintura perfectas para el longboard. Hang five conseguido 🙌 #longboard', spot: 'Zarautz', h: 20 },
    { user_id: U.pau, sport: 'sup', kind: 'texto', text: 'Ruta en paddle desde el Arenal hasta la Cala Blanca. Mar como un plato y el agua todavía a 19 °C. ¡Noviembre en Jávea! 🛶', spot: 'Arenal', h: 30 },
    { user_id: U.demo, sport: 'surf', kind: 'pregunta', text: '¿Alguien sabe si Muchavista funciona con gregal o solo con levante? Este finde parece que entra mar del NE 🤔 #surf #alicante', spot: 'Muchavista', h: 9 },
    { user_id: U.ivan, sport: 'bodyboard', kind: 'texto', text: 'Por fin temporal en Valencia. La Patacona con olas de 1,5 m y 9 segundos. Huecas en la orilla, ideal bodyboard 🐬', spot: 'Patacona', h: 50 },
    { user_id: U.marcos, sport: 'wingfoil', kind: 'pregunta', text: 'Para empezar en wingfoil, ¿ala de 5 o de 6 m² para 80 kg en el Mediterráneo? Yo recomiendo 5 m² y tabla grande, pero me interesan vuestras experiencias 👇 #wingfoil', spot: null, h: 70 },
    { user_id: U.laura, sport: 'surf', kind: 'texto', text: 'Día de surf en El Palmar con las amigas. 1 metro, poniente flojito y sol de invierno ☀️ #elpalmar', spot: 'Palmar', h: 96 }
  ];
  const postRows = await db.insert<{ id: string; user_id: string }>('posts', posts.map(p => ({
    user_id: p.user_id, sport: p.sport, kind: p.kind, text: p.text, photos: [], video_url: null, spot_id: p.spot ? spot(p.spot).id : null, spot_name: p.spot ? spot(p.spot).name : null,
    session_id: null, pinned: !!p.pinned, created_at: ago(p.h)
  })));
  // Me gusta y comentarios (como "triggers" emulados, sin notificar al demo)
  db.uid = null;
  const likes: [number, string][] = [[1, U.demo], [1, U.nerea], [1, U.ivan], [2, U.demo], [2, U.pau], [3, U.laura], [4, U.marcos], [5, U.laura], [5, U.marcos], [6, U.nerea], [0, U.demo], [0, U.laura], [8, U.demo]];
  for (const [i, u] of likes) await db.insert('likes', { post_id: postRows[i].id, user_id: u });
  const comments: [number, string, string][] = [
    [1, U.demo, '¡Qué envidia! El finde bajo a probar 🤙'], [5, U.ivan, 'Con gregal entra, pero más pequeño. Lo mejor es levante con periodo de 8 s o más.'],
    [5, U.laura, 'Activa un aviso en Be Water para el spot, a mí me funciona genial 🔔'], [7, U.pau, 'Yo empecé con 5 m² y 120 L, muy buena elección para aprender.'], [2, U.demo, '¡Me apunto si sigue el levante!']
  ];
  for (const [i, u, text] of comments) { db.uid = u; await db.insert('comments', { post_id: postRows[i].id, user_id: u, text, created_at: ago(2) }); }
  db.uid = null;

  // Quedadas
  const evs = await db.insert<{ id: string } & Record<string, unknown>>('events', [
    { user_id: U.marcos, title: 'Kite al atardecer + barbacoa', sport: 'kitesurf', description: 'Si entra el levante quedamos a las 16:00 en la escuela. Después, barbacoa en la playa. ¡Todos los niveles!', spot_id: spot('Lisa').id, spot_name: spot('Lisa').name, lat: spot('Lisa').lat, lng: spot('Lisa').lng, starts_at: inDays(3, 16), max_people: 15 },
    { user_id: U.demo, title: 'Sesión de skim para principiantes', sport: 'skimboard', description: 'Traigo dos tablas de madera para quien quiera probar. Quedamos junto a la torre de socorrismo.', spot_id: poniente.id, spot_name: poniente.name, lat: poniente.lat, lng: poniente.lng, starts_at: inDays(5, 10), max_people: 10 },
    { user_id: U.pau, title: 'Ruta en paddle Granadella', sport: 'sup', description: 'Ruta tranquila de 2 h con parada para snorkel. Trae tu tabla o alquila en la cala.', spot_id: spot('Granadella').id, spot_name: spot('Granadella').name, lat: spot('Granadella').lat, lng: spot('Granadella').lng, starts_at: inDays(8, 9), max_people: 8 }
  ]);
  await db.insert('event_attendees', [{ event_id: evs[0].id, user_id: U.laura }, { event_id: evs[0].id, user_id: U.demo }, { event_id: evs[1].id, user_id: U.laura }, { event_id: evs[2].id, user_id: U.demo }]);

  await db.insert('announcements', { message: 'Estás en el modo demo local: los datos solo existen en este navegador. Entra con demo/demo o admin/admin.', level: 'info', active: true });
  await db.insert('notifications', { user_id: U.demo, actor_id: U.laura, type: 'follow', post_id: null, text: 'ha empezado a seguirte', link: null, read: false, created_at: ago(5) });
  await db.insert('messages', { from_id: U.laura, to_id: U.demo, text: '¡Ey! ¿Vienes el sábado a la quedada de skim? 🛹', read: false, created_at: ago(4) });

  localStorage.setItem('bw:seeded', VERSION);
}
