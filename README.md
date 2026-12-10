# 🌊 Be Water

Web (PWA, pensada sobre todo para móvil) de **deportes de agua**: previsión de olas, viento y mar puntuada por deporte, diario de sesiones que **aprende lo que te gusta**, **avisos push** cuando se repiten tus condiciones ideales, mapa de spots, feed social personalizado (fotos y vídeos enlazados), comunidad, quedadas, mensajes, artículos y panel de administración.

> *"Be water, my friend."* — Bruce Lee

Angular 22 · Supabase (Postgres + Auth + Storage + Edge Functions) · Open-Meteo · OpenStreetMap/Leaflet · GitHub Pages.

**Web publicada:** https://mohasb.github.io/BeWater/ · Desarrollada con ayuda de Claude Code.

---

## Qué incluye

| Sección | Qué hace |
|---|---|
| **Inicio** | Te geolocaliza y elige la playa/spot más cercano. Condiciones ahora (olas, periodo, viento terral/de mar, agua, aire) y una nota 0-100 para cada uno de tus deportes, con la mejor franja próxima. |
| **Previsión** | 7 días hora a hora para el deporte elegido: nota, mejor franja y por qué, gráfico, tabla (olas, periodo, viento, rachas, agua, marea), comparar deportes. |
| **Mapa** | Spots por deporte, satélite, «cerca de mí», playas de OpenStreetMap y proponer spots nuevos (los aprueba el admin). |
| **Sesiones** | Registra cada sesión (las condiciones se rellenan solas con datos históricos), valórala y añade fotos. Con 3+ sesiones buenas de un deporte, la app aprende tus condiciones ideales. |
| **Avisos** | Por spot y deporte: «automático» (cuando se parezca a tus mejores sesiones) o con umbral (decente/bueno/épico). Push al móvil aunque tengas la web cerrada. |
| **Feed** | «Para ti» (según tus deportes y lo que miras, te gusta y guardas), «Siguiendo» y «Explorar». Fotos (hasta 8) y **vídeos solo por enlace** (YouTube, Shorts, Instagram, TikTok, Vimeo, Facebook, Twitch, Dailymotion): no ocupan nada en la base de datos y el reproductor solo carga al pulsar ▶. |
| **Comunidad** | Gente que hace tus deportes, quedadas con plazas, ranking, preguntas. Seguir, comentar, me gusta, guardar, mensajes privados, notificaciones, #hashtags y @menciones, logros. |
| **Artículos y guías** | 12 artículos iniciales (skimboard, surf en el Mediterráneo, leer el parte, corrientes de resaca, neopreno…) y una guía por deporte. |
| **Admin** | Resumen con gráficos, usuarios (verificar, bloquear, eliminar), moderación de publicaciones y comentarios, denuncias, spots (aprobar/editar/crear), editor de artículos con Markdown y fotos, quedadas, anuncios, notificación a todos y analíticas de visitas sin cookies. |

Tema claro/oscuro, instalable como app (PWA), privacidad: los ajustes de cada usuario son privados, la ubicación no se guarda y las analíticas no usan cookies ni IPs.

---

## Probar en local (modo demo)

```bash
npm ci
npm start          # http://localhost:4200
```

Sin configurar Supabase la web funciona en **modo demo**: los datos se guardan solo en tu navegador. Usuarios de prueba: `demo / demo` y `admin / admin` (administrador).

---

## Puesta en marcha con Supabase

### 1. Proyecto
1. En [supabase.com](https://supabase.com) crea un **proyecto nuevo** (el plan gratis permite 2).
2. **SQL Editor** → pega y ejecuta, en este orden:
   1. `supabase/setup.sql` — tablas, seguridad (RLS), triggers, funciones, fotos y analíticas.
   2. `supabase/seed.sql` — 61 spots y 12 artículos iniciales (se regenera con `npm run seed:sql`).
3. **Authentication → URL Configuration**: pon la URL de tu web en *Site URL* y en *Redirect URLs* (p. ej. `https://TU_USUARIO.github.io/bewater/`). Es a donde vuelven los enlaces de confirmación y de cambio de contraseña.
4. **Project Settings → API**: copia *Project URL* y la clave *anon / publishable* en `src/app/config.ts`:

```ts
supabase: { url: 'https://xxxx.supabase.co', anonKey: 'eyJ…' },
```

(La clave anon es pública; la seguridad la ponen las políticas RLS del SQL.)

### 2. Tu cuenta de administrador
Regístrate en la web con el correo de administrador que aparece al final de `setup.sql` (bloque 17) y **vuelve a ejecutar ese bloque**. La última consulta debe mostrar tu correo. A partir de ahí verás «Administración» en el menú. Los administradores solo se pueden dar de alta desde el SQL Editor.

### 3. Notificaciones push (avisos de olas)
Necesitas la [CLI de Supabase](https://supabase.com/docs/guides/cli).

```bash
npm run vapid                       # genera las claves y te imprime los comandos
```

1. Pon la **clave pública** que imprime en `src/app/config.ts` → `vapidPublicKey`.
2. Ejecuta los comandos `supabase secrets set VAPID_KEYS=…` y `supabase secrets set CRON_SECRET=…` que imprime. Añade también tu correo de contacto: `supabase secrets set VAPID_SUBJECT=mailto:tu@correo`.
3. Despliega la función (usa el mismo motor de puntuación que la web):

```bash
npm run sync:fn                     # copia src/app/core/scoring.ts a la función
supabase link --project-ref TU_PROYECTO
supabase functions deploy push --no-verify-jwt
```

4. Edita `supabase/cron.sql` (referencia del proyecto y el mismo `CRON_SECRET`) y ejecútalo en el SQL Editor. Programa la revisión de avisos **cada hora** y activa el push inmediato de me gusta, comentarios, seguidores y mensajes.
5. En la web: **Avisos → Activar** y **Probar**.

> En iPhone el push solo funciona si añades la web a la pantalla de inicio (Compartir → «Añadir a pantalla de inicio») y la abres desde ese icono (iOS 16.4+).
> Si no configuras el push, los avisos se ven igualmente dentro de la web (inicio y página de avisos).

Cada vez que cambies `scoring.ts`, repite `npm run sync:fn` y el `deploy`.

### 4. Publicar en GitHub Pages
1. Sube el proyecto a un repositorio de GitHub.
2. **Settings → Pages → Source: GitHub Actions**. Cada push a `main` publica la web (`.github/workflows/deploy.yml`).
3. Cambia en `src/index.html` las etiquetas `og:image` por la URL absoluta de tu web (p. ej. `https://TU_USUARIO.github.io/bewater/img/og-image.png`) para que la vista previa salga al compartir por WhatsApp.

---

## Estructura

```
src/app/
  core/            servicios, modelos, motor de puntuación (scoring.ts), datos iniciales
    db/            Db abstracta → SupabaseDb / LocalDb (modo demo)
    auth/          AuthProvider → Supabase / local
  layout/          shell (barra lateral, barra inferior móvil, hojas), selector de ubicación
  pages/           una página por ruta (inicio, previsión, mapa, feed, admin…)
  shared/          componentes reutilizables (post, vídeo, fotos, gráficos, selector de spot…)
supabase/
  setup.sql        base de datos completa
  seed.sql         spots y artículos (generado)
  cron.sql         avisos cada hora + push inmediato
  functions/push   Edge Function de notificaciones (Deno + Web Push)
scripts/           generar claves VAPID y seed.sql
```

### Cómo «aprende»
Cada sesión guarda las condiciones (olas, periodo, viento, dirección respecto a la playa, agua…). Con las sesiones valoradas con 4-5 ⭐ de un deporte se calcula tu perfil ideal (media y tolerancia ponderadas). La nota final mezcla la puntuación general del deporte con lo parecido que es cada hora a tus mejores sesiones (hasta un 60 % según cuántas tengas). Los avisos «automáticos» usan esa nota.

### Datos
Previsión: [Open-Meteo](https://open-meteo.com) (meteo, oleaje y archivo histórico; gratis, sin clave). Mapas y playas: OpenStreetMap / Overpass, satélite Esri.
