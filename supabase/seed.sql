-- =====================================================================
-- BE WATER · datos iniciales (spots y artículos). Generado por scripts/seed-to-sql.mjs
-- Ejecútalo en Supabase → SQL Editor DESPUÉS de setup.sql. Se puede repetir:
-- no duplica spots (por nombre) ni artículos (por slug).
-- =====================================================================

insert into public.spots (name, lat, lng, orientation, sports, region, difficulty, description, approved)
select v.* from (values
  ('Benidorm · Playa de Poniente', 38.534, -0.145, 200, array['skimboard', 'sup', 'kayak', 'natacion']::text[], 'Costa Blanca', 'todos', 'Arena fina y orilla con pendiente: shorebreak para skim con levante o lebeche suave. Mañanas de calma perfectas para paddle.', true),
  ('Benidorm · Playa de Levante', 38.537, -0.122, 160, array['sup', 'kayak', 'natacion', 'skimboard']::text[], 'Costa Blanca', 'todos', 'Bahía protegida, ideal para paddle surf y nado. Con temporal de levante entra algo de ola.', true),
  ('L''Albir', 38.57, -0.068, 120, array['snorkel', 'sup', 'kayak', 'natacion']::text[], 'Costa Blanca', 'todos', 'Cantos rodados y agua muy transparente al pie de la Serra Gelada. Ruta en kayak hasta el faro.', true),
  ('Altea · La Roda', 38.596, -0.049, 135, array['sup', 'kayak', 'windsurf']::text[], 'Costa Blanca', 'todos', 'Bahía tranquila frente al casco antiguo. Brisa térmica por la tarde en verano.', true),
  ('Calpe · Arenal-Bol', 38.642, 0.07, 160, array['surf', 'skimboard', 'bodyboard', 'sup']::text[], 'Costa Blanca', 'todos', 'Con levante o temporal del este entra ola junto al Peñón. Orilla con buen shorebreak para skim.', true),
  ('Calpe · La Fossa', 38.656, 0.076, 60, array['snorkel', 'buceo', 'sup', 'skimboard']::text[], 'Costa Blanca', 'todos', 'Playa abierta al norte-noreste del Peñón de Ifach. Fondos de roca al final de la playa para snorkel.', true),
  ('Moraira · El Portet', 38.688, 0.143, 140, array['snorkel', 'sup', 'kayak']::text[], 'Costa Blanca', 'todos', 'Calita resguardada con agua cristalina y praderas de posidonia.', true),
  ('Jávea · El Arenal', 38.774, 0.188, 110, array['sup', 'kayak', 'snorkel', 'skimboard', 'surf']::text[], 'Costa Blanca', 'todos', 'Bahía con arena; con levante fuerte hay ola en la entrada. Kayak hacia el Cabo de San Antonio.', true),
  ('Jávea · Cala Granadella', 38.731, 0.196, 150, array['snorkel', 'buceo', 'apnea', 'kayak']::text[], 'Costa Blanca', 'intermedio', 'Una de las mejores calas para snorkel y buceo del Mediterráneo. Fondos rocosos con mucha vida.', true),
  ('Dénia · Les Deveses', 38.9, -0.027, 70, array['kitesurf', 'windsurf', 'wingfoil', 'surf']::text[], 'Costa Blanca', 'todos', 'Playa larga y abierta: spot de kite con levante y gregal. Olas con temporal de levante.', true),
  ('Oliva · Playa de Terranova', 38.943, -0.096, 80, array['surf', 'kitesurf', 'bodyboard']::text[], 'Costa Blanca', 'todos', 'Beach break de arena que funciona con mar de levante. Poco crowd.', true),
  ('Gandía · Playa Norte', 38.999, -0.16, 75, array['surf', 'kitesurf', 'sup']::text[], 'Valencia', 'todos', 'Playa muy larga; con levante se forman picos en varias zonas. Escuelas de surf y paddle.', true),
  ('Tavernes · Playa de Tavernes', 39.082, -0.219, 80, array['kitesurf', 'windsurf', 'wingfoil']::text[], 'Valencia', 'todos', 'Espacio amplio y viento térmico constante en verano. Uno de los spots de kite de referencia en Valencia.', true),
  ('Cullera · El Faro', 39.19, -0.22, 60, array['surf', 'bodyboard']::text[], 'Valencia', 'intermedio', 'Rompientes junto al faro que funcionan con levante y gregal. Fondos mixtos.', true),
  ('El Saler', 39.35, -0.308, 90, array['kitesurf', 'surf', 'windsurf']::text[], 'Valencia', 'todos', 'Playa virgen junto a la Albufera, con dunas. Kite con levante y surf con temporal.', true),
  ('Valencia · La Patacona', 39.493, -0.322, 90, array['surf', 'windsurf', 'sup', 'vela']::text[], 'Valencia', 'todos', 'La playa urbana de Valencia donde se surfea cuando entra el levante. Club de vela cerca.', true),
  ('El Campello · Muchavista', 38.412, -0.406, 120, array['surf', 'bodyboard', 'skimboard', 'kitesurf']::text[], 'Costa Blanca', 'todos', 'Uno de los spots de surf más constantes de Alicante con levante. Shorebreak para skim y bodyboard.', true),
  ('Alicante · Playa de San Juan', 38.395, -0.418, 115, array['surf', 'kitesurf', 'windsurf', 'skimboard', 'sup']::text[], 'Costa Blanca', 'todos', '7 km de arena: kite con levante, picos de surf con temporal y orilla perfecta para skim.', true),
  ('Alicante · El Postiguet', 38.344, -0.477, 150, array['sup', 'natacion', 'skimboard']::text[], 'Costa Blanca', 'todos', 'Playa urbana bajo el castillo de Santa Bárbara. Calma casi siempre: paddle y nado.', true),
  ('Isla de Tabarca', 38.166, -0.472, null::int, array['buceo', 'snorkel', 'apnea']::text[], 'Costa Blanca', 'todos', 'Primera reserva marina de España. Buceo con meros y posidonia; consulta las zonas permitidas.', true),
  ('Arenales del Sol', 38.248, -0.513, 95, array['kitesurf', 'windsurf', 'surf', 'wingfoil']::text[], 'Costa Blanca', 'todos', 'Playa abierta al levante con dunas. Kite y windsurf casi todo el año.', true),
  ('Santa Pola · Playa Lisa', 38.195, -0.565, 150, array['kitesurf', 'windsurf', 'wingfoil', 'sup']::text[], 'Costa Blanca', 'todos', 'Aguas poco profundas y viento constante: muy buena para aprender kite y wing.', true),
  ('Guardamar · Playa Centro', 38.09, -0.651, 90, array['surf', 'bodyboard', 'kitesurf']::text[], 'Costa Blanca', 'todos', 'Beach break junto a la desembocadura del Segura. Funciona con levante.', true),
  ('Torrevieja · La Mata', 38.018, -0.655, 115, array['surf', 'kitesurf', 'windsurf']::text[], 'Costa Blanca', 'todos', 'Playa abierta al este con olas en días de temporal y viento constante.', true),
  ('Mar Menor · Los Nietos', 37.651, -0.785, null::int, array['kitesurf', 'windsurf', 'wingfoil', 'vela', 'sup']::text[], 'Murcia', 'todos', 'Laguna salada de aguas planas y poco profundas: la mejor escuela de vela y kite.', true),
  ('Cabo de Palos · Islas Hormigas', 37.633, -0.69, null::int, array['buceo', 'apnea', 'snorkel']::text[], 'Murcia', 'intermedio', 'Reserva marina con uno de los mejores buceos del Mediterráneo: pecios y grandes peces.', true),
  ('Cabo de Gata · San José', 36.764, -2.108, 180, array['snorkel', 'buceo', 'kayak', 'sup']::text[], 'Almería', 'todos', 'Parque natural con calas volcánicas y agua transparente.', true),
  ('Tarifa · Los Lances', 36.03, -5.63, 200, array['kitesurf', 'windsurf', 'wingfoil']::text[], 'Cádiz', 'todos', 'La capital europea del viento. Levante y poniente casi todo el año.', true),
  ('Tarifa · Valdevaqueros', 36.07, -5.685, 190, array['kitesurf', 'windsurf']::text[], 'Cádiz', 'intermedio', 'Spot mítico de kite con la duna al fondo. Con levante fuerte, solo para expertos.', true),
  ('El Palmar', 36.231, -6.072, 240, array['surf', 'bodyboard', 'longboard', 'skimboard']::text[], 'Cádiz', 'todos', 'El spot de surf más famoso de Andalucía: beach break largo con picos para todos los niveles.', true),
  ('Los Caños de Meca', 36.186, -6.009, 220, array['surf', 'bodyboard']::text[], 'Cádiz', 'intermedio', 'Olas junto al Cabo de Trafalgar. Corrientes fuertes: precaución.', true),
  ('Cádiz · Playa de la Victoria', 36.51, -6.275, 260, array['surf', 'skimboard', 'bodyboard', 'kitesurf']::text[], 'Cádiz', 'todos', 'Playa urbana larga con olas con mar del oeste. Cuna del skimboard en España.', true),
  ('Matalascañas', 36.99, -6.55, 230, array['surf', 'skimboard', 'kitesurf']::text[], 'Huelva', 'todos', 'Junto a Doñana: arena fina, orilla para skim y olas con mar del suroeste.', true),
  ('Málaga · La Misericordia', 36.695, -4.45, 170, array['sup', 'skimboard', 'kitesurf']::text[], 'Málaga', 'todos', 'Playa urbana; con poniente fuerte hay viento para kite y algo de ola.', true),
  ('Mundaka', 43.408, -2.698, 330, array['surf']::text[], 'Bizkaia', 'avanzado', 'Izquierda de fama mundial en la desembocadura de Urdaibai. Solo con mar de fondo grande y marea adecuada.', true),
  ('Sopelana', 43.39, -3.012, 330, array['surf', 'bodyboard', 'skimboard']::text[], 'Bizkaia', 'todos', 'Playas de Arrietara y Atxabiribil al pie del acantilado. Muy constante.', true),
  ('Zarautz', 43.288, -2.17, 0, array['surf', 'longboard', 'skimboard', 'bodyboard']::text[], 'Gipuzkoa', 'todos', 'La playa más larga de Euskadi y meca del surf: picos para todos los niveles.', true),
  ('San Sebastián · Zurriola', 43.326, -1.975, 0, array['surf', 'bodyboard', 'skimboard']::text[], 'Gipuzkoa', 'todos', 'Playa urbana del barrio de Gros con ambiente surfero. Mucho crowd.', true),
  ('Somo', 43.458, -3.742, 10, array['surf', 'longboard', 'kitesurf']::text[], 'Cantabria', 'todos', 'Playa larga frente a Santander con escuelas de surf y olas casi todo el año.', true),
  ('Liencres', 43.456, -3.958, 340, array['surf', 'bodyboard']::text[], 'Cantabria', 'intermedio', 'Parque natural de dunas con varios picos (Valdearenas, Canallave).', true),
  ('Salinas', 43.58, -5.96, 350, array['surf', 'bodyboard', 'skimboard']::text[], 'Asturias', 'todos', 'La playa surfera de Asturias por excelencia, con el museo de anclas al fondo.', true),
  ('Rodiles', 43.533, -5.375, 10, array['surf']::text[], 'Asturias', 'avanzado', 'Izquierda de calidad en la ría de Villaviciosa. Requiere mar de fondo grande.', true),
  ('Razo', 43.29, -8.7, 320, array['surf', 'kitesurf', 'windsurf']::text[], 'A Coruña', 'todos', 'Playa enorme de la Costa da Morte, muy expuesta: casi siempre hay ola.', true),
  ('Pantín', 43.639, -8.108, 300, array['surf', 'bodyboard']::text[], 'A Coruña', 'todos', 'Sede histórica del campeonato de surf de Galicia. Olas potentes.', true),
  ('Doniños', 43.493, -8.323, 280, array['surf']::text[], 'A Coruña', 'intermedio', 'Playa salvaje junto a Ferrol con olas consistentes.', true),
  ('A Lanzada', 42.435, -8.873, 260, array['surf', 'kitesurf', 'windsurf']::text[], 'Pontevedra', 'todos', 'Gran arenal en O Grove: olas con mar del oeste y viento del norte en verano.', true),
  ('Famara', 29.115, -13.558, 320, array['surf', 'kitesurf', 'windsurf', 'bodyboard']::text[], 'Lanzarote', 'todos', 'Bahía de 6 km bajo el risco: olas y viento casi todo el año.', true),
  ('El Médano', 28.044, -16.538, 130, array['kitesurf', 'windsurf', 'wingfoil']::text[], 'Tenerife', 'intermedio', 'Viento alisio constante. Spot de referencia mundial de windsurf y kite.', true),
  ('Playa de las Américas', 28.057, -16.736, 230, array['surf', 'bodyboard']::text[], 'Tenerife', 'intermedio', 'Arrecifes con olas de calidad: La Izquierda, El Conquistador…', true),
  ('Pozo Izquierdo', 27.817, -15.422, 100, array['windsurf']::text[], 'Gran Canaria', 'avanzado', 'Uno de los spots de windsurf con más viento del mundo. Sede del mundial de olas.', true),
  ('Las Palmas · La Cícer', 28.13, -15.447, 300, array['surf', 'bodyboard', 'sup']::text[], 'Gran Canaria', 'todos', 'Extremo sur de Las Canteras: el spot urbano de Las Palmas.', true),
  ('Sotavento', 28.13, -14.23, 130, array['kitesurf', 'windsurf', 'wingfoil']::text[], 'Fuerteventura', 'todos', 'Laguna espectacular con marea baja. Mundial de windsurf y kite.', true),
  ('El Cotillo', 28.687, -14.013, 270, array['surf', 'bodyboard']::text[], 'Fuerteventura', 'intermedio', 'Olas potentes en la costa oeste de Fuerteventura.', true),
  ('Mallorca · Son Serra de Marina', 39.74, 3.23, 15, array['surf', 'windsurf', 'kitesurf']::text[], 'Mallorca', 'todos', 'Bahía de Alcúdia: olas con tramontana y viento casi todo el invierno.', true),
  ('Mallorca · Es Trenc', 39.348, 2.978, 210, array['kitesurf', 'sup', 'snorkel', 'natacion']::text[], 'Mallorca', 'todos', 'Playa virgen de aguas turquesa. Kite con viento del sur.', true),
  ('Barcelona · Barceloneta', 41.383, 2.196, 130, array['surf', 'sup', 'skimboard', 'natacion']::text[], 'Barcelona', 'todos', 'Con levante o garbí se surfea en la ciudad (Somorrostro, Nova Icària).', true),
  ('Castelldefels', 41.266, 1.985, 170, array['kitesurf', 'windsurf', 'sup', 'vela']::text[], 'Barcelona', 'todos', 'Playa larga con viento de garbí: vela, kite y escuelas de paddle.', true),
  ('Sant Pere Pescador', 42.183, 3.115, 90, array['kitesurf', 'windsurf', 'wingfoil']::text[], 'Girona', 'todos', 'Golfo de Roses: tramontana fuerte y aguas planas. Spot top de windsurf.', true),
  ('Pals', 41.98, 3.2, 90, array['surf', 'sup', 'kitesurf']::text[], 'Girona', 'todos', 'Playa larga del Baix Empordà con olas con temporal de levante.', true),
  ('Peniche · Supertubos', 39.344, -9.362, 250, array['surf', 'bodyboard']::text[], 'Portugal', 'avanzado', 'Tubos potentes de fama mundial. Etapa del circuito mundial.', true),
  ('Ericeira · Ribeira d''Ilhas', 38.988, -9.419, 280, array['surf', 'longboard']::text[], 'Portugal', 'intermedio', 'Reserva mundial de surf: derechas largas sobre arrecife.', true)
) as v(name, lat, lng, orientation, sports, region, difficulty, description, approved)
where not exists (select 1 from public.spots s where s.name = v.name);

insert into public.articles (slug, title, subtitle, sport, tags, read_min, featured, body, published, builtin) values
  ('skimboard-guia-para-empezar', 'Skimboard: guía para empezar desde cero', 'Qué tabla comprar, dónde practicar y cómo dar tus primeras carreras por la orilla.', 'skimboard', array['skimboard', 'iniciación', 'material']::text[], 6, true, 'El skimboard es el deporte de orilla por excelencia: corres, sueltas la tabla sobre la lámina de agua que deja la ola al retirarse, te subes encima y planeas. Con un poco de práctica, llegarás hasta la ola que rompe y volverás surfeándola hacia la arena.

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

En Be Water puedes ver la previsión de skimboard de cada spot y activar un aviso para cuando haya shorebreak decente.', true, true),
  ('como-leer-un-parte-de-olas', 'Cómo leer un parte de olas', 'Altura, periodo, dirección y viento: lo que de verdad importa para saber si habrá buenas olas.', 'surf', array['previsión', 'surf', 'meteorología']::text[], 7, true, 'Un parte de olas tiene muchos números, pero solo cuatro deciden si merece la pena coger el coche: **altura, periodo, dirección del swell y viento**.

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

Be Water junta todo esto en una **puntuación de 0 a 100 por deporte** y además **aprende de tus sesiones**: si siempre valoras con 5 estrellas los días de 1 m y terral flojo, te avisará cuando se repitan.', true, true),
  ('surf-en-el-mediterraneo', 'Surf en el Mediterráneo: cuándo hay olas', 'Sí, se surfea en el Mediterráneo. Te contamos qué situaciones meteorológicas traen olas y cómo no perdértelas.', 'surf', array['surf', 'mediterráneo', 'costa blanca']::text[], 6, false, 'El Mediterráneo es un mar cerrado y casi sin mar de fondo, así que las olas aparecen **cuando sopla viento fuerte durante horas sobre una gran superficie de agua**. La clave es anticiparse.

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

> Tablas: en el Mediterráneo se agradece algo de volumen. Un fish o un mini-malibú te darán muchas más olas que una tabla corta.', true, true),
  ('normas-del-surf-prioridad', 'Las normas del surf: prioridad y respeto', 'Quién tiene derecho a la ola, cómo remar sin molestar y por qué el "drop in" está tan mal visto.', 'surf', array['surf', 'normas', 'seguridad']::text[], 5, false, 'En el agua no hay árbitros, pero sí unas normas que todos deberíamos conocer. Evitan accidentes y malos rollos.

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

> Estas normas valen igual para bodyboard, longboard, foil y skimboard en la orilla.', true, true),
  ('que-tabla-de-surf-elegir', 'Qué tabla de surf elegir según tu nivel', 'Softboard, evolutiva, fish o tabla corta: el volumen importa más de lo que crees.', 'surf', array['surf', 'material', 'tablas']::text[], 6, false, 'Elegir mal la tabla es la forma más rápida de frustrarse. La regla de oro: **más volumen = más olas**.

## Tipos de tabla

- **Softboard (espuma)**: 7-9 pies, mucha flotación y segura. Para tus primeros meses.
- **Evolutiva / mini-malibú**: 7-8 pies. El paso siguiente: rema fácil y empiezas a girar.
- **Longboard**: 9 pies o más. Olas pequeñas, estilo clásico, caminar por la tabla.
- **Fish**: corta, ancha y con cola de golondrina. Ideal para olas pequeñas y el Mediterráneo.
- **Shortboard**: menos de 6''6''''. Solo para surfistas con nivel y olas con fuerza.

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

> Apunta tus tablas en "Mi material" en Be Water y asígnalas a cada sesión: verás con cuál surfeas mejor.', true, true),
  ('que-neopreno-usar', 'Qué neopreno usar según la temperatura del agua', 'Bañador, shorty, 3/2, 4/3 o 5/4: la tabla definitiva para no pasar frío.', 'general', array['material', 'neopreno', 'invierno']::text[], 4, false, 'El grosor de un neopreno se indica con dos números en milímetros: el primero es el del tronco y el segundo el de brazos y piernas.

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

> Aclara siempre el neopreno con agua dulce y sécalo a la sombra, del revés. Durará el doble.', true, true),
  ('corrientes-de-resaca', 'Corrientes de resaca: cómo reconocerlas y salir', 'Son la principal causa de rescates en las playas. Saber identificarlas te puede salvar la vida.', 'general', array['seguridad', 'playa', 'natación']::text[], 5, false, 'Una corriente de resaca (o "corriente de retorno") es un canal de agua que **vuelve mar adentro** después de que las olas la empujan hacia la orilla. No te hunde, pero te aleja de la playa rápidamente.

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
- En Be Water, consulta el estado del mar antes de ir, sobre todo si vas a nadar o hacer paddle.', true, true),
  ('kitesurf-primeros-pasos', 'Kitesurf: primeros pasos, viento y seguridad', 'Cuánto viento necesitas, qué dirección es segura y por qué el curso no es opcional.', 'kitesurf', array['kitesurf', 'iniciación', 'seguridad']::text[], 7, false, 'El kitesurf es adictivo, pero también uno de los deportes de agua con más riesgo si se aprende mal. **Haz un curso** con una escuela acreditada: en 9-12 horas aprenderás lo básico con seguridad.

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

Busca aguas **planas y poco profundas** con viento constante: el Mar Menor, Santa Pola (Playa Lisa), Sotavento en Fuerteventura o Los Lances en Tarifa.', true, true),
  ('paddle-surf-para-principiantes', 'Paddle surf para principiantes', 'Cómo ponerte de pie, remar recto y elegir el mejor momento del día.', 'sup', array['paddle surf', 'sup', 'iniciación']::text[], 5, false, 'El paddle surf (SUP) es el deporte de agua más accesible: en una mañana estarás remando de pie. Pero hay trucos que marcan la diferencia.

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

Lleva siempre el **leash** (invento), protección solar, agua y el móvil en una funda estanca. Si vas lejos de la orilla, chaleco.', true, true),
  ('wingfoil-que-es', 'Wingfoil: el deporte de viento que lo está petando', 'Un ala de mano, una tabla con hidroala y la sensación de volar sobre el agua.', 'wingfoil', array['wingfoil', 'foil', 'viento']::text[], 5, false, 'El wingfoil combina lo mejor del windsurf, el kite y el surf: sujetas con las manos un **ala hinchable (wing)** y navegas sobre una tabla con **hidroala (foil)** que la eleva por encima del agua.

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

> Igual que en el kite, evita el viento terral. Be Water lo marca en la previsión de wingfoil.', true, true),
  ('mejores-calas-snorkel-costa-blanca', 'Las mejores calas para snorkel en la Costa Blanca', 'Agua cristalina, posidonia y mucha vida a pocos metros de la orilla.', 'snorkel', array['snorkel', 'costa blanca', 'calas']::text[], 5, false, 'La Costa Blanca norte esconde algunas de las mejores calas del Mediterráneo para mirar bajo el agua. Estas son nuestras favoritas.

## 1. Cala Granadella (Jávea)

Fondos rocosos a ambos lados de la cala, con sargos, castañuelas, pulpos y estrellas de mar. Llega pronto en verano: el aparcamiento se llena.

## 2. L''Albir (Alfàs del Pi)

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

En Be Water, el deporte "Snorkel" puntúa la calma del mar, el viento y la temperatura del agua.', true, true),
  ('skimboard-primeros-trucos', 'Skimboard: tus primeros trucos', '180, shove-it y wrap: cómo pasar de deslizarte a hacer trucos.', 'skimboard', array['skimboard', 'trucos', 'progresión']::text[], 5, false, 'Cuando ya planeas con soltura por la orilla, toca empezar con los trucos. Practica siempre en **flatland** (agua plana) antes de llevarlos a la ola.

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

Tobillos y coxis: calienta antes, y no intentes trucos con la arena seca o con muy poca agua.', true, true)
on conflict (slug) do nothing;

select (select count(*) from public.spots) as spots, (select count(*) from public.articles) as articulos;
