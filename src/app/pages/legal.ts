/* Privacidad, cookies y normas de la comunidad */
import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';

@Component({
  selector: 'app-legal',
  imports: [RouterLink],
  template: `
    <article class="narrow prose legal">
      <h1>Privacidad y normas</h1>
      <p class="lead">Be Water es una comunidad de deportes de agua. Queremos que sea útil, segura y respetuosa.</p>

      <h2 id="normas">🤙 Normas de la comunidad</h2>
      <ul>
        <li><b>Solo deportes de agua.</b> Surf, skimboard, bodyboard, kite, windsurf, wing, paddle, kayak, snorkel, buceo, apnea, natación… Lo demás se retira.</li>
        <li><b>Respeto.</b> Nada de insultos, acoso, discriminación ni localismo agresivo.</li>
        <li><b>Contenido propio o con permiso.</b> Comparte tus fotos y enlaces a vídeos de plataformas públicas (YouTube, Instagram, TikTok…). No subas fotos de otras personas sin su consentimiento, y menos de menores.</li>
        <li><b>Seguridad primero.</b> No animes a meterse al agua en condiciones peligrosas ni des información falsa sobre corrientes, fondos o accesos.</li>
        <li><b>Medio ambiente.</b> Respeta reservas marinas, vedas y espacios protegidos. Nada de promocionar pesca ilegal.</li>
        <li><b>Sin spam.</b> Publicidad solo si aporta a la comunidad (escuelas, eventos, material de segunda mano) y sin abusar.</li>
      </ul>
      <p>Puedes <b>denunciar</b> cualquier publicación, comentario o perfil desde su menú ⋯. La administración revisa las denuncias y puede ocultar contenido o bloquear cuentas.</p>

      <h2 id="privacidad">🔒 Privacidad</h2>
      <h3>Qué guardamos</h3>
      <ul>
        <li><b>Cuenta:</b> correo y contraseña (cifrada, la gestiona Supabase Auth). Tu correo no se muestra a nadie.</li>
        <li><b>Perfil público:</b> nombre, usuario, avatar, bio, zona, deportes, nivel y redes que tú pongas.</li>
        <li><b>Tus sesiones:</b> spot, fecha, condiciones y valoración. Tú eliges si cada sesión es pública, solo para seguidores o privada. Sirven para que la app aprenda qué condiciones te gustan.</li>
        <li><b>Tus ajustes privados</b> (spots favoritos, material, playa de casa, notificaciones): solo los ves tú.</li>
        <li><b>Publicaciones, comentarios, me gusta y mensajes.</b> Los mensajes privados solo los ven las dos personas de la conversación.</li>
        <li><b>Notificaciones push:</b> si las activas, guardamos la suscripción de tu navegador para poder enviártelas. Puedes desactivarlas cuando quieras.</li>
      </ul>
      <h3>Vídeos</h3>
      <p>Los vídeos no se suben a Be Water: se enlazan desde la plataforma original. El reproductor de YouTube, Instagram, TikTok, etc. solo se carga cuando pulsas ▶, y a partir de ese momento se aplican las condiciones de esa plataforma.</p>
      <h3>Ubicación</h3>
      <p>Si das permiso, la web usa tu ubicación <b>solo en tu navegador</b> para elegir el spot más cercano. No guardamos tu posición.</p>
      <h3>Estadísticas y cookies</h3>
      <p>No usamos cookies de publicidad ni de seguimiento. Contamos visitas de forma anónima (página, tipo de dispositivo y navegador) sin guardar tu IP. La sesión y tus preferencias (tema, spot) se guardan en el almacenamiento local de tu navegador.</p>
      <h3>Servicios que usamos</h3>
      <ul>
        <li><b>Supabase</b> (base de datos, cuentas y fotos).</li>
        <li><b>Open-Meteo</b> (previsión meteorológica y marina) y <b>OpenStreetMap</b> (mapas y playas): solo reciben coordenadas de spots, nunca datos tuyos.</li>
      </ul>
      <h3>Tus derechos</h3>
      <p>Desde <a routerLink="/ajustes">Ajustes</a> puedes editar tu perfil, <b>descargar tus datos</b> y <b>eliminar tu cuenta</b> con todo su contenido.</p>

      <h2 id="aviso">⚠️ Aviso sobre la previsión</h2>
      <p>Las previsiones y puntuaciones son orientativas y se calculan automáticamente con modelos meteorológicos. <b>El mar manda:</b> comprueba siempre el estado real, las banderas y los avisos oficiales (AEMET, Salvamento Marítimo) antes de meterte al agua. Be Water no se responsabiliza de las decisiones tomadas con esta información.</p>
    </article>`
})
export class LegalPage {}
