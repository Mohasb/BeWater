/*
 * Artículos iniciales (Markdown sencillo). Se cargan en la base de datos con
 * supabase/seed.sql (generado con `node scripts/seed-to-sql.mjs`) y en el modo
 * demo local. Después se editan, ocultan o borran desde el panel de admin.
 */
import type { SportId } from '../models';

export interface SeedArticle { slug: string; title: string; subtitle: string; sport: SportId | 'general'; tags: string[]; read_min: number; featured?: boolean; body: string; }

export const SEED_ARTICLES: SeedArticle[] = [
  {
    slug: 'skimboard-guia-para-empezar', title: 'Skimboard: guía para empezar desde cero', sport: 'skimboard', featured: true, read_min: 6,
    subtitle: 'Qué tabla comprar, dónde practicar y cómo dar tus primeras carreras por la orilla.', tags: ['skimboard', 'iniciación', 'material'],
    body: `El skimboard es el deporte de orilla por excelencia: corres, sueltas la tabla sobre la lámina de agua que deja la ola al retirarse, te subes encima y planeas. Con un poco de práctica, llegarás hasta la ola que rompe y volverás surfeándola hacia la arena.

## Dos estilos: flatland y wave skim

- **Flatland**: se practica sobre la lámina fina de agua de la orilla, sin olas. Ideal para aprender y para trucos (180, shove-it, wraps). Basta una playa con arena compacta.
- **Wave skim**: corres hacia la ola que llega, la "pillas" y vuelves con ella. Necesitas un **shorebreak** (ola que rompe cerca de la orilla) de 30 cm a 1 m y una playa con algo de pendiente.

## Qué tabla elegir

- **Madera**: barata, pesada y solo para flatland. Perfecta para probar.
- **Espuma o fibra de vidrio**: más ligera y con flotación; imprescindible para wave skim.
- **Tamaño**: según tu peso. Hasta 50 kg, unos 115 cm; 50-75 kg, 120-130 cm; más de 75 kg, 130-140 cm.
- Usa **cera o grip** para no resbalar.

## Tus primeras carreras

1. Espera a que la ola se retire y deje una capa fina de agua.
2. Corre en paralelo a la línea de agua con la tabla en la mano, a la altura de la cadera.
3. Suelta (no tires) la tabla plana delante de ti, sin que toque la arena con el canto.
4. Sube con el pie de delante en el centro de la tabla y el de atrás después, sin saltar.
5. Flexiona las rodillas y mira al frente.

> El error más común es lanzar la tabla con inclinación: el canto se clava y sales volando. Déjala caer plana.

## Dónde practicar

Busca playas de **arena compacta** con **orilla inclinada** y poca gente. En la Costa Blanca funcionan bien Benidorm (Poniente), San Juan o el Arenal de Calpe con mar de levante suave. En el Atlántico, Cádiz y Matalascañas son clásicos.

En Be Water puedes ver la previsión de skimboard de cada spot y activar un aviso para cuando haya shorebreak decente.`
  },
  {
    slug: 'como-leer-un-parte-de-olas', title: 'Cómo leer un parte de olas', sport: 'surf', featured: true, read_min: 7,
    subtitle: 'Altura, periodo, dirección y viento: lo que de verdad importa para saber si habrá buenas olas.', tags: ['previsión', 'surf', 'meteorología'],
    body: `Un parte de olas tiene muchos números, pero solo cuatro deciden si merece la pena coger el coche: **altura, periodo, dirección del swell y viento**.

## 1. Altura de ola

Es la altura significativa: la media del tercio de olas más grandes. En la orilla verás olas algo mayores y algo menores. Para surf, entre **0,8 y 2 m** es el rango más disfrutable; para skimboard bastan **30-80 cm** de shorebreak.

## 2. Periodo

Los segundos que pasan entre dos olas. Es **el dato más importante y el más olvidado**:

- **Menos de 6 s**: mar de viento, olas desordenadas y sin fuerza.
- **7-9 s**: olas aceptables, típicas del Mediterráneo con temporal.
- **10 s o más**: mar de fondo (swell) que viene de lejos, ordenado y potente.

Una ola de 1 m con 12 s rompe con mucha más fuerza que una de 1,5 m con 5 s.

## 3. Dirección del swell

Las olas solo llegan bien a una playa si vienen **de frente o un poco de lado**. Una playa que mira al este (como muchas de la Costa Blanca) necesita mar de **levante** (E/NE/SE). Por eso en Be Water cada spot tiene su orientación.

## 4. Viento

- **Terral** (de tierra hacia el mar): sujeta la pared de la ola y la deja lisa. Ideal.
- **Lateral**: aceptable si es flojo.
- **De mar** (hacia tierra): estropea la ola. Con más de 20 km/h, mar picado.
- **Calma**: agua de cristal, el mejor escenario.

## Marea

En el Atlántico y Cantábrico la marea cambia por completo un spot: algunos solo funcionan con marea baja o media. En el Mediterráneo apenas importa.

> Truco: las mañanas suelen tener menos viento. El "dawn patrol" (sesión al amanecer) existe por algo.

Be Water junta todo esto en una **puntuación de 0 a 100 por deporte** y además **aprende de tus sesiones**: si siempre valoras con 5 estrellas los días de 1 m y terral flojo, te avisará cuando se repitan.`
  },
  {
    slug: 'surf-en-el-mediterraneo', title: 'Surf en el Mediterráneo: cuándo hay olas', sport: 'surf', read_min: 6,
    subtitle: 'Sí, se surfea en el Mediterráneo. Te contamos qué situaciones meteorológicas traen olas y cómo no perdértelas.', tags: ['surf', 'mediterráneo', 'costa blanca'],
    body: `El Mediterráneo es un mar cerrado y casi sin mar de fondo, así que las olas aparecen **cuando sopla viento fuerte durante horas sobre una gran superficie de agua**. La clave es anticiparse.

## Las situaciones que traen olas

- **Temporal de levante**: una baja presión al sur (Argelia, Baleares) genera viento del este. Es la situación reina en la Comunidad Valenciana y Murcia. Suele ser en otoño e invierno.
- **Gregal (NE)**: con altas presiones en Europa y bajas en el Mediterráneo. Entra bien en las playas orientadas al noreste.
- **Lebeche / garbí (SO)**: en Barcelona y algunas playas de Alicante orientadas al sur.
- **Tramontana / mistral**: para el norte de Mallorca y Menorca.

## El momento mágico: cuando el viento gira

Mientras sopla el levante, las olas están desordenadas. **Cuando el viento amaina o rola a poniente (terral)**, el mar de fondo que queda se ordena: ese es el momento de las mejores sesiones. A veces solo dura unas horas.

## Consejos

1. Mira el **periodo**: en el Mediterráneo, 7-8 s ya es un buen día.
2. Fíjate en la **dirección** y elige una playa que la reciba de frente.
3. Activa un **aviso en Be Water**: te notificará cuando la puntuación de tu spot pase del umbral que elijas.
4. Respeta el crowd local: los días buenos son pocos y el agua se llena.

> Tablas: en el Mediterráneo se agradece algo de volumen. Un fish o un mini-malibú te darán muchas más olas que una tabla corta.`
  },
  {
    slug: 'normas-del-surf-prioridad', title: 'Las normas del surf: prioridad y respeto', sport: 'surf', read_min: 5,
    subtitle: 'Quién tiene derecho a la ola, cómo remar sin molestar y por qué el "drop in" está tan mal visto.', tags: ['surf', 'normas', 'seguridad'],
    body: `En el agua no hay árbitros, pero sí unas normas que todos deberíamos conocer. Evitan accidentes y malos rollos.

## 1. Prioridad: el más cercano al pico

Tiene preferencia el surfista que está **más cerca de donde rompe la ola** (el pico). Si alguien ya está de pie en la ola, es suya.

## 2. No hagas "drop in"

Hacer drop in es **salir en una ola que ya está cogiendo otra persona** con prioridad. Es la falta más grave y peligrosa.

## 3. No hagas "snaking"

Remar por detrás de alguien para ponerte por dentro y robarle la prioridad es tramposo.

## 4. Rema por donde no rompe

Para volver al pico, rema por el canal o por la zona de espuma, nunca por delante de quien está surfeando. Si te pillan en medio, rema hacia la espuma, no hacia el hombro de la ola.

## 5. No sueltes la tabla

Si viene una serie, agárrala. Una tabla suelta puede herir gravemente a quien está detrás.

## 6. Respeta a los locales y comparte

Saluda, no acapares olas y adapta tu nivel al spot. Si estás empezando, busca picos tranquilos o la zona de espumas.

> Estas normas valen igual para bodyboard, longboard, foil y skimboard en la orilla.`
  },
  {
    slug: 'que-tabla-de-surf-elegir', title: 'Qué tabla de surf elegir según tu nivel', sport: 'surf', read_min: 6,
    subtitle: 'Softboard, evolutiva, fish o tabla corta: el volumen importa más de lo que crees.', tags: ['surf', 'material', 'tablas'],
    body: `Elegir mal la tabla es la forma más rápida de frustrarse. La regla de oro: **más volumen = más olas**.

## Tipos de tabla

- **Softboard (espuma)**: 7-9 pies, mucha flotación y segura. Para tus primeros meses.
- **Evolutiva / mini-malibú**: 7-8 pies. El paso siguiente: rema fácil y empiezas a girar.
- **Longboard**: 9 pies o más. Olas pequeñas, estilo clásico, caminar por la tabla.
- **Fish**: corta, ancha y con cola de golondrina. Ideal para olas pequeñas y el Mediterráneo.
- **Shortboard**: menos de 6'6''. Solo para surfistas con nivel y olas con fuerza.

## Volumen orientativo (litros)

| Nivel | Litros por kg de peso |
|---|---|
| Iniciación | 0,9 – 1 |
| Intermedio | 0,55 – 0,7 |
| Avanzado | 0,38 – 0,45 |

Para 75 kg: iniciación unos 70 L; intermedio unos 45 L.

## Quillas

- **Thruster (3)**: la más versátil.
- **Quad (4)**: velocidad, ideal para olas rápidas.
- **Twin (2)**: fish y olas pequeñas.

> Apunta tus tablas en "Mi material" en Be Water y asígnalas a cada sesión: verás con cuál surfeas mejor.`
  },
  {
    slug: 'que-neopreno-usar', title: 'Qué neopreno usar según la temperatura del agua', sport: 'general', read_min: 4,
    subtitle: 'Bañador, shorty, 3/2, 4/3 o 5/4: la tabla definitiva para no pasar frío.', tags: ['material', 'neopreno', 'invierno'],
    body: `El grosor de un neopreno se indica con dos números en milímetros: el primero es el del tronco y el segundo el de brazos y piernas.

## Tabla orientativa

| Agua | Neopreno |
|---|---|
| Más de 23 °C | Bañador o lycra |
| 20 – 23 °C | Shorty o traje de 2 mm |
| 17 – 20 °C | 3/2 mm |
| 14 – 17 °C | 4/3 mm |
| 11 – 14 °C | 5/4 mm y escarpines |
| Menos de 11 °C | 6/5 mm, capucha y guantes |

En Be Water verás la temperatura del agua de cada spot y el neopreno recomendado.

## Otros factores

- **Viento**: con viento fuerte la sensación térmica baja mucho; súbete un grosor (sobre todo en kite y windsurf).
- **Actividad**: el surf tiene mucho tiempo parado; el paddle o la natación generan más calor.
- **Costuras**: las selladas y pegadas abrigan mucho más que las planas.
- **Cremallera**: los "chest zip" dejan entrar menos agua que los de espalda.

> Aclara siempre el neopreno con agua dulce y sécalo a la sombra, del revés. Durará el doble.`
  },
  {
    slug: 'corrientes-de-resaca', title: 'Corrientes de resaca: cómo reconocerlas y salir', sport: 'general', read_min: 5,
    subtitle: 'Son la principal causa de rescates en las playas. Saber identificarlas te puede salvar la vida.', tags: ['seguridad', 'playa', 'natación'],
    body: `Una corriente de resaca (o "corriente de retorno") es un canal de agua que **vuelve mar adentro** después de que las olas la empujan hacia la orilla. No te hunde, pero te aleja de la playa rápidamente.

## Cómo reconocerla

- Una franja donde **no rompen las olas** entre zonas que sí rompen.
- **Agua más oscura**, turbia o con espuma y restos moviéndose hacia fuera.
- Superficie más rizada o "lisa" de forma rara en mitad de la rompiente.

> Los surfistas las usan para remar hasta el pico sin esfuerzo. Los bañistas deben evitarlas.

## Si te atrapa

1. **No luches contra ella** nadando hacia la orilla: te agotarás.
2. **Mantén la calma** y flota.
3. **Nada en paralelo a la playa** hasta salir del canal (suelen tener 10-30 m de ancho).
4. Después, vuelve a la orilla aprovechando las olas.
5. Si no puedes, **levanta un brazo y pide ayuda**.

## Prevención

- Báñate en playas vigiladas y respeta las banderas.
- Nunca vayas solo con mar movido.
- En Be Water, consulta el estado del mar antes de ir, sobre todo si vas a nadar o hacer paddle.`
  },
  {
    slug: 'kitesurf-primeros-pasos', title: 'Kitesurf: primeros pasos, viento y seguridad', sport: 'kitesurf', read_min: 7,
    subtitle: 'Cuánto viento necesitas, qué dirección es segura y por qué el curso no es opcional.', tags: ['kitesurf', 'iniciación', 'seguridad'],
    body: `El kitesurf es adictivo, pero también uno de los deportes de agua con más riesgo si se aprende mal. **Haz un curso** con una escuela acreditada: en 9-12 horas aprenderás lo básico con seguridad.

## Cuánto viento hace falta

- **Menos de 15 km/h (8 nudos)**: insuficiente salvo con material de foil.
- **20-35 km/h (11-19 nudos)**: el rango ideal para aprender y navegar.
- **Más de 45 km/h (25 nudos)**: solo para riders expertos con cometas pequeñas.

## La dirección importa (y mucho)

- **Lateral (side-shore)** o **lateral a tierra (side-on)**: las más seguras. Si algo falla, el viento te devuelve a la playa.
- **De mar (on-shore)**: segura pero incómoda, cuesta salir.
- **Terral (off-shore)**: **peligrosa**. Te aleja de la costa. No navegues sin barco de rescate.

Be Water te avisa con ⚠️ cuando el viento es terral en spots de kite.

## Material básico

Cometa (de 7 a 14 m² según peso y viento), barra con sistema de seguridad, arnés, tabla twin-tip, neopreno y casco. Revisa siempre el **quick release** antes de salir.

## Spots para aprender

Busca aguas **planas y poco profundas** con viento constante: el Mar Menor, Santa Pola (Playa Lisa), Sotavento en Fuerteventura o Los Lances en Tarifa.`
  },
  {
    slug: 'paddle-surf-para-principiantes', title: 'Paddle surf para principiantes', sport: 'sup', read_min: 5,
    subtitle: 'Cómo ponerte de pie, remar recto y elegir el mejor momento del día.', tags: ['paddle surf', 'sup', 'iniciación'],
    body: `El paddle surf (SUP) es el deporte de agua más accesible: en una mañana estarás remando de pie. Pero hay trucos que marcan la diferencia.

## Las condiciones ideales

- **Viento flojo**: menos de 10-12 km/h. Con más, remar contra el viento agota.
- **Mar en calma**: olas de menos de 30-40 cm.
- **Mañana temprano**: en el Mediterráneo, la brisa térmica suele entrar después de mediodía.

> Cuidado con el **terral**: te empuja mar adentro sin que te des cuenta y volver cuesta mucho.

## Ponerse de pie

1. Arrodíllate en el centro de la tabla (junto al asa).
2. Rema unos metros de rodillas para coger estabilidad.
3. Apoya las manos y sube un pie y luego el otro, a la anchura de los hombros.
4. Levántate despacio con las rodillas flexionadas y **mira al horizonte**, no a tus pies.

## Remar bien

- La pala del remo, **inclinada hacia delante**.
- La mano de arriba empuja, la de abajo guía.
- Mete la pala entera y sácala a la altura de tus pies.
- Cambia de lado cada 4-6 paladas para ir recto.

## Seguridad

Lleva siempre el **leash** (invento), protección solar, agua y el móvil en una funda estanca. Si vas lejos de la orilla, chaleco.`
  },
  {
    slug: 'wingfoil-que-es', title: 'Wingfoil: el deporte de viento que lo está petando', sport: 'wingfoil', read_min: 5,
    subtitle: 'Un ala de mano, una tabla con hidroala y la sensación de volar sobre el agua.', tags: ['wingfoil', 'foil', 'viento'],
    body: `El wingfoil combina lo mejor del windsurf, el kite y el surf: sujetas con las manos un **ala hinchable (wing)** y navegas sobre una tabla con **hidroala (foil)** que la eleva por encima del agua.

## Por qué engancha

- **Poco viento**: desde 15-18 km/h ya se vuela.
- **Material compacto**: cabe en un coche pequeño.
- **Más seguro que el kite**: no hay líneas y el ala se suelta en un segundo.
- **Versátil**: se puede usar en aguas planas o para surfear olas.

## Cómo se aprende

1. **Manejo del ala en tierra**: aprende a orientarla con el viento.
2. **Tabla grande sin foil o con foil corto**: navega de rodillas y luego de pie.
3. **Primeros vuelos**: con algo de velocidad, el foil eleva la tabla. Al principio, cortos y con caídas.

Con 4-6 sesiones guiadas mucha gente ya vuela.

## Material

Ala de 4 a 6 m², tabla de 80-140 L (cuanto más volumen, más fácil), foil con ala delantera grande (1.800-2.200 cm²), casco y chaleco de impacto.

> Igual que en el kite, evita el viento terral. Be Water lo marca en la previsión de wingfoil.`
  },
  {
    slug: 'mejores-calas-snorkel-costa-blanca', title: 'Las mejores calas para snorkel en la Costa Blanca', sport: 'snorkel', read_min: 5,
    subtitle: 'Agua cristalina, posidonia y mucha vida a pocos metros de la orilla.', tags: ['snorkel', 'costa blanca', 'calas'],
    body: `La Costa Blanca norte esconde algunas de las mejores calas del Mediterráneo para mirar bajo el agua. Estas son nuestras favoritas.

## 1. Cala Granadella (Jávea)

Fondos rocosos a ambos lados de la cala, con sargos, castañuelas, pulpos y estrellas de mar. Llega pronto en verano: el aparcamiento se llena.

## 2. L'Albir (Alfàs del Pi)

Cantos rodados y agua muy transparente al pie de la Serra Gelada. Bordea la costa hacia el faro.

## 3. El Portet (Moraira)

Calita resguardada con praderas de **posidonia**, el bosque submarino del Mediterráneo.

## 4. La Fossa (Calpe)

Al final de la playa, junto al Peñón de Ifach, hay roca con mucha vida.

## 5. Isla de Tabarca (Alicante)

Primera reserva marina de España: meros, doradas y bancos de salpas. Respeta las zonas restringidas.

## Consejos

- Mejor **con mar en calma** y después de varios días sin viento: el agua se aclara.
- Usa **crema solar respetuosa** con el medio marino (o lycra).
- **No toques ni te lleves nada**: ni conchas, ni estrellas, ni posidonia.
- Nunca vayas solo y cuidado con el tráfico de barcas.

En Be Water, el deporte "Snorkel" puntúa la calma del mar, el viento y la temperatura del agua.`
  },
  {
    slug: 'skimboard-primeros-trucos', title: 'Skimboard: tus primeros trucos', sport: 'skimboard', read_min: 5,
    subtitle: '180, shove-it y wrap: cómo pasar de deslizarte a hacer trucos.', tags: ['skimboard', 'trucos', 'progresión'],
    body: `Cuando ya planeas con soltura por la orilla, toca empezar con los trucos. Practica siempre en **flatland** (agua plana) antes de llevarlos a la ola.

## 1. 180 (body varial)

Giras tu cuerpo 180° sobre la tabla sin que esta gire.

1. Planea con velocidad y las rodillas flexionadas.
2. Gira hombros y cabeza en la dirección del giro.
3. Pivota sobre las puntas de los pies y termina mirando hacia atrás.

## 2. Shove-it

La tabla gira 180° bajo tus pies.

1. Da un pequeño salto mientras empujas la cola de la tabla con el pie de atrás.
2. La tabla rota bajo tus pies.
3. Aterriza en el centro con las rodillas flexionadas.

## 3. Wrap (wave skim)

El truco básico en la ola: llegas a la ola, subes por la pared y giras para volver con ella.

1. Corre más rápido de lo que crees necesario.
2. Ataca la ola justo cuando empieza a levantarse.
3. Carga el peso en los talones y gira mirando hacia la orilla.

> Graba tus sesiones y súbelas a Be Water (enlace de Instagram, TikTok o YouTube): la comunidad te ayudará a mejorar.

## Lesiones típicas

Tobillos y coxis: calienta antes, y no intentes trucos con la arena seca o con muy poca agua.`
  }
];
