/* Guía de deportes de agua: qué es, condiciones ideales, material y seguridad */
import { Component, computed, inject, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ContentService } from '../core/content.service';
import { SportId } from '../core/models';
import { SPORT, SPORTS, SportDef } from '../core/scoring';
import { SpotsService } from '../core/spots.service';
import { Icon } from '../shared/ui';

interface Guide { intro: string; gear: string[]; tips: string[]; start: string; }

const GUIDE: Record<SportId, Guide> = {
  surf: { intro: 'Deslizarse de pie sobre la pared de la ola. Es el deporte de olas por excelencia y el que más depende de leer bien el parte: swell, periodo, viento y marea.',
    gear: ['Tabla (softboard para empezar, luego evolutiva o shortboard)', 'Neopreno según la temperatura del agua', 'Invento (leash)', 'Parafina o grip'],
    tips: ['Respeta la prioridad: la ola es de quien está más cerca del pico', 'Nunca sueltes la tabla si hay gente detrás', 'Entra por el canal, no por el pico', 'Si no conoces el spot, pregunta por corrientes y fondos'],
    start: 'Empieza con una escuela y una tabla grande de espuma en playa de arena con olas pequeñas.' },
  skimboard: { intro: 'Correr por la orilla, lanzar la tabla sobre la lámina de agua y deslizarse hasta la ola de orilla (shorebreak) para hacer maniobras. Necesita poca ola pero buena orilla.',
    gear: ['Skimboard de fibra/carbono (de madera para la lámina plana)', 'Grip o cera', 'Escarpines opcionales', 'Licra o neopreno corto'],
    tips: ['Busca orillas con pendiente y arena compacta', 'La marea media suele ser la mejor', 'Lanza la tabla plana y a ras de agua', 'Pisa el centro, nunca la cola al subir'],
    start: 'Practica en lámina plana (flatland) con tabla de madera antes de ir a por la ola.' },
  bodyboard: { intro: 'Coger olas tumbado sobre una tabla corta de espuma, con aletas. Permite surfear olas huecas y rápidas donde el surf es más complicado.',
    gear: ['Bodyboard a tu altura (llega al ombligo)', 'Aletas cortas y calcetines de aleta', 'Invento de muñeca o bíceps', 'Neopreno'],
    tips: ['Ponte las aletas en la orilla, de espaldas al mar', 'Pasa las olas con el pato (duck dive)', 'Las olas de orilla rompen sobre poca agua: cuidado'],
    start: 'Es de los más fáciles para empezar: con poca ola ya te diviertes.' },
  longboard: { intro: 'Surf con tablas largas (más de 9 pies): estilo, caminar por la tabla y olas pequeñas y suaves. Ideal para el Mediterráneo.',
    gear: ['Longboard 9\'0 o más', 'Invento de tobillo o rodilla', 'Neopreno'],
    tips: ['Rema pronto: coges las olas antes que nadie, no las acapares', 'En marea alta y olas blandas se disfruta más'],
    start: 'Un buen longboard es la mejor tabla para progresar con olas pequeñas.' },
  foil: { intro: 'Tabla con un hidroala bajo el agua que la eleva y casi elimina el rozamiento: se surfean olas minúsculas y blandas, incluso sin romper.',
    gear: ['Tabla de foil', 'Foil (mástil + alas)', 'Casco e impacto recomendados', 'Neopreno'],
    tips: ['Mantente lejos de bañistas y otros surfistas: el foil corta', 'Aprende primero a remolque o con wing'],
    start: 'Mejor con una clase y en zona despejada.' },
  kitesurf: { intro: 'Navegar sobre una tabla impulsado por una cometa de tracción. Depende del viento: dirección e intensidad lo son todo.',
    gear: ['Cometa (tamaño según tu peso y el viento)', 'Barra y líneas', 'Arnés', 'Tabla twintip o direccional', 'Casco e impacto'],
    tips: ['NUNCA con viento terral: te arrastra mar adentro', 'Respeta las zonas de baño y los canales balizados', 'Despega y aterriza siempre con ayuda', 'Revisa el parte de rachas, no solo el viento medio'],
    start: 'Imprescindible hacer un curso: es peligroso aprender solo.' },
  windsurf: { intro: 'Tabla con vela: navegar con el viento, desde paseos en plano a saltos en olas.',
    gear: ['Tabla (más volumen para empezar)', 'Vela, mástil y botavara', 'Arnés', 'Neopreno'],
    tips: ['Con terral, extrema la precaución', 'Aprende a volver ceñida antes de alejarte', 'Lleva el móvil en funda estanca'],
    start: 'Tablas anchas y velas pequeñas en día de viento flojo.' },
  wingfoil: { intro: 'Una “ala” inflable que llevas en las manos y una tabla con foil. Muy versátil: navega con poco viento y se combina con olas.',
    gear: ['Wing (4–6 m² según peso y viento)', 'Tabla de wing con volumen', 'Foil', 'Casco e impacto'],
    tips: ['Evita el terral', 'Empieza sin foil (o foil corto) para aprender a manejar el ala'],
    start: 'Fácil de transportar y de aprender si ya has hecho otro deporte de tabla.' },
  vela: { intro: 'Navegar a vela en ligeros (Optimist, Laser, catamarán) o crucero.',
    gear: ['Chaleco salvavidas', 'Ropa técnica', 'Embarcación según la modalidad'],
    tips: ['Consulta siempre el parte marítimo oficial', 'Avisa a alguien de tu ruta y hora de vuelta'],
    start: 'Los clubes náuticos ofrecen cursos de iniciación todo el año.' },
  sup: { intro: 'Paddle surf o SUP: de pie sobre una tabla grande con un remo. Paseos en calma, travesías o incluso surfear olas.',
    gear: ['Tabla SUP (hinchable o rígida)', 'Remo a tu altura + 15-20 cm', 'Invento', 'Chaleco en travesías'],
    tips: ['El viento terral te aleja de la costa: sal contra el viento y vuelve a favor', 'Lleva el invento siempre', 'Madruga: suele haber menos viento'],
    start: 'De los más fáciles: en 10 minutos estás de pie en un día de calma.' },
  kayak: { intro: 'Paseos y travesías en kayak de mar por calas, cuevas y acantilados.',
    gear: ['Kayak autovaciable o de travesía', 'Pala', 'Chaleco', 'Bolsa estanca'],
    tips: ['No te acerques a acantilados con mar de fondo', 'Planifica la ruta con el viento a favor de vuelta'],
    start: 'Alquila un autovaciable en día de calma y no te alejes de la costa.' },
  snorkel: { intro: 'Explorar el fondo marino con gafas, tubo y aletas. La visibilidad lo es todo: mar en calma varios días seguidos.',
    gear: ['Gafas que ajusten bien', 'Tubo', 'Aletas', 'Boya de señalización'],
    tips: ['Usa boya: las embarcaciones no te ven', 'No toques ni cojas nada del fondo', 'Protector solar biodegradable o licra'],
    start: 'Calas rocosas, poca profundidad y días sin viento tras varios días de calma.' },
  buceo: { intro: 'Inmersión con botella de aire comprimido. Necesita titulación y centro de buceo o compañero.',
    gear: ['Equipo completo (regulador, jacket, botella)', 'Ordenador de buceo', 'Neopreno adecuado'],
    tips: ['Nunca bucees solo', 'Respeta los tiempos de no descompresión', 'Comprueba el mar de fondo además del viento'],
    start: 'Bautizo de buceo y luego curso Open Water.' },
  apnea: { intro: 'Inmersión a pulmón libre: apnea recreativa y pesca submarina (con licencia y respetando reservas marinas).',
    gear: ['Gafas de bajo volumen', 'Aletas largas', 'Lastre', 'Boya obligatoria'],
    tips: ['Jamás hagas apnea solo: siempre uno arriba vigilando', 'No hiperventiles', 'Respeta tallas, vedas y reservas'],
    start: 'Un curso de apnea te enseña a relajarte y a hacerlo con seguridad.' },
  natacion: { intro: 'Nadar en mar abierto: travesías, entrenamientos y triatlón.',
    gear: ['Gafas', 'Gorro de color vivo', 'Boya de natación', 'Neopreno de natación si el agua está fría'],
    tips: ['Nada paralelo a la costa', 'Usa boya visible', 'Ojo con las corrientes de resaca: nada en paralelo para salir de ellas'],
    start: 'Empieza en zonas balizadas de baño y con compañía.' }
};

const KIND_LABEL = { olas: '🌊 Deportes de olas', viento: '💨 Deportes de viento', calma: '🪷 Deportes de mar en calma' } as const;

@Component({
  selector: 'app-sports',
  imports: [RouterLink, Icon],
  template: `
    @if (def(); as s) {
      <div class="narrow sport-guide" [style.--c]="s.color">
        <a class="btn btn-ghost btn-sm back" routerLink="/deportes"><app-icon name="back" [size]="16" /> Deportes</a>
        <header class="sport-hero"><span class="sport-hero-emoji">{{ s.emoji }}</span><div><h1>{{ s.name }}</h1><p class="muted">{{ kindLabel[s.kind] }}</p></div></header>
        <p class="lead">{{ g()!.intro }}</p>

        <div class="card"><h3>🎯 Condiciones ideales</h3><p>{{ s.short }}</p>
          <ul class="ideal-list">
            @if (s.waves[1] > 0) { <li>🌊 Olas: <b>{{ n(s.waves[1]) }}–{{ n(s.waves[2]) }} m</b></li> } @else { <li>🌊 Mar: <b>en calma, menos de {{ n(s.waves[2]) }} m</b></li> }
            @if (s.period) { <li>⏱️ Periodo: mejor a partir de <b>{{ s.period[1] }} s</b></li> }
            <li>💨 Viento: <b>@if (s.wind[1] > 0) { {{ s.wind[1] }}–{{ s.wind[2] }} km/h } @else { flojo (menos de {{ s.wind[2] }} km/h) }</b></li>
            @if (s.likesOffshore) { <li>🧭 Mejor con viento <b>terral</b> (de tierra) o sin viento</li> }
            @if (s.offshoreDanger) { <li>⚠️ <b>Viento terral peligroso</b>: te aleja de la costa</li> }
            @if (s.sst) { <li>🌡️ Agua: a partir de {{ s.sst[0] }} °C, agradable desde {{ s.sst[1] }} °C</li> }
          </ul>
          <p class="small muted">Be Water usa estos rangos para puntuar cada hora del parte. Cuando registras sesiones, aprende qué te gusta a ti.</p>
        </div>

        <div class="grid-2">
          <div class="card"><h3>🎒 Material</h3><ul>@for (x of g()!.gear; track x) { <li>{{ x }}</li> }</ul></div>
          <div class="card"><h3>🛟 Seguridad y normas</h3><ul>@for (x of g()!.tips; track x) { <li>{{ x }}</li> }</ul></div>
        </div>
        <div class="card"><h3>🐣 Para empezar</h3><p>{{ g()!.start }}</p></div>

        <div class="quick-links">
          <a class="card ql" routerLink="/prevision" [queryParams]="{ deporte: s.id }"><span>📈</span><b>Previsión</b><small class="muted">para {{ s.name.toLowerCase() }}</small></a>
          <a class="card ql" routerLink="/mapa" [queryParams]="{ deporte: s.id }"><span>🗺️</span><b>Spots</b><small class="muted">{{ spotCount() }} en el mapa</small></a>
          <a class="card ql" routerLink="/feed" [queryParams]="{ deporte: s.id }"><span>🎬</span><b>Feed</b><small class="muted">vídeos y fotos</small></a>
          <a class="card ql" routerLink="/articulos" [queryParams]="{ deporte: s.id }"><span>📚</span><b>Artículos</b><small class="muted">{{ arts().length }} guías</small></a>
          <a class="card ql" routerLink="/alertas" [queryParams]="{ nuevo: 1, deporte: s.id }"><span>🔔</span><b>Avisos</b><small class="muted">cuando esté bueno</small></a>
        </div>
      </div>
    } @else {
      <div class="page-head"><div><h1>🌊 Deportes de agua</h1><p>Todo lo que puedes hacer en el mar, cuándo es buen día y cómo empezar.</p></div></div>
      @for (k of kinds; track k) {
        <h2 class="section-title">{{ kindLabel[k] }}</h2>
        <div class="sport-cards">
          @for (s of byKind(k); track s.id) {
            <a class="sport-card card" [routerLink]="['/deportes', s.id]" [style.--c]="s.color">
              <span class="sport-card-emoji">{{ s.emoji }}</span><b>{{ s.name }}</b><small class="muted">{{ s.short }}</small>
            </a>
          }
        </div>
      }
    }`
})
export class SportsPage {
  readonly id = input<string>('');
  private content = inject(ContentService);
  private spots = inject(SpotsService);
  protected kindLabel = KIND_LABEL;
  protected kinds = ['olas', 'viento', 'calma'] as const;
  protected def = computed<SportDef | null>(() => SPORT[this.id() as SportId] ?? null);
  protected g = computed(() => (this.def() ? GUIDE[this.def()!.id] : null));
  protected arts = computed(() => { const s = this.def(); return s ? this.content.articleList().filter(a => a.sport === s.id || a.tags.includes(s.id)) : []; });
  protected spotCount = computed(() => { const s = this.def(); return s ? this.spots.spots().filter(x => x.sports.includes(s.id)).length : 0; });
  constructor() { this.spots.load(); }
  protected n = (v: number) => String(v).replace('.', ',');
  protected byKind = (k: SportDef['kind']) => SPORTS.filter(s => s.kind === k);
}
