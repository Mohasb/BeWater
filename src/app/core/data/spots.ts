/*
 * Spots iniciales (se cargan en la base de datos con supabase/seed.sql,
 * generado con `npm run seed:sql`, y en el modo demo local).
 * orientation = hacia dónde mira la playa (grados): sirve para saber si el
 * viento es terral o de mar y si el swell entra. Valores aproximados:
 * el administrador puede corregirlos desde el panel.
 */
import type { Difficulty, SportId } from '../models';

export type SeedSpot = [name: string, lat: number, lng: number, orientation: number | null, sports: SportId[], region: string, difficulty: Difficulty, description: string];

export const SEED_SPOTS: SeedSpot[] = [
  // ---- Costa Blanca ----
  ['Benidorm · Playa de Poniente', 38.534, -0.145, 200, ['skimboard', 'sup', 'kayak', 'natacion'], 'Costa Blanca', 'todos', 'Arena fina y orilla con pendiente: shorebreak para skim con levante o lebeche suave. Mañanas de calma perfectas para paddle.'],
  ['Benidorm · Playa de Levante', 38.537, -0.122, 160, ['sup', 'kayak', 'natacion', 'skimboard'], 'Costa Blanca', 'todos', 'Bahía protegida, ideal para paddle surf y nado. Con temporal de levante entra algo de ola.'],
  ['L\'Albir', 38.570, -0.068, 120, ['snorkel', 'sup', 'kayak', 'natacion'], 'Costa Blanca', 'todos', 'Cantos rodados y agua muy transparente al pie de la Serra Gelada. Ruta en kayak hasta el faro.'],
  ['Altea · La Roda', 38.596, -0.049, 135, ['sup', 'kayak', 'windsurf'], 'Costa Blanca', 'todos', 'Bahía tranquila frente al casco antiguo. Brisa térmica por la tarde en verano.'],
  ['Calpe · Arenal-Bol', 38.642, 0.070, 160, ['surf', 'skimboard', 'bodyboard', 'sup'], 'Costa Blanca', 'todos', 'Con levante o temporal del este entra ola junto al Peñón. Orilla con buen shorebreak para skim.'],
  ['Calpe · La Fossa', 38.656, 0.076, 60, ['snorkel', 'buceo', 'sup', 'skimboard'], 'Costa Blanca', 'todos', 'Playa abierta al norte-noreste del Peñón de Ifach. Fondos de roca al final de la playa para snorkel.'],
  ['Moraira · El Portet', 38.688, 0.143, 140, ['snorkel', 'sup', 'kayak'], 'Costa Blanca', 'todos', 'Calita resguardada con agua cristalina y praderas de posidonia.'],
  ['Jávea · El Arenal', 38.774, 0.188, 110, ['sup', 'kayak', 'snorkel', 'skimboard', 'surf'], 'Costa Blanca', 'todos', 'Bahía con arena; con levante fuerte hay ola en la entrada. Kayak hacia el Cabo de San Antonio.'],
  ['Jávea · Cala Granadella', 38.731, 0.196, 150, ['snorkel', 'buceo', 'apnea', 'kayak'], 'Costa Blanca', 'intermedio', 'Una de las mejores calas para snorkel y buceo del Mediterráneo. Fondos rocosos con mucha vida.'],
  ['Dénia · Les Deveses', 38.900, -0.027, 70, ['kitesurf', 'windsurf', 'wingfoil', 'surf'], 'Costa Blanca', 'todos', 'Playa larga y abierta: spot de kite con levante y gregal. Olas con temporal de levante.'],
  ['Oliva · Playa de Terranova', 38.943, -0.096, 80, ['surf', 'kitesurf', 'bodyboard'], 'Costa Blanca', 'todos', 'Beach break de arena que funciona con mar de levante. Poco crowd.'],
  ['Gandía · Playa Norte', 38.999, -0.160, 75, ['surf', 'kitesurf', 'sup'], 'Valencia', 'todos', 'Playa muy larga; con levante se forman picos en varias zonas. Escuelas de surf y paddle.'],
  ['Tavernes · Playa de Tavernes', 39.082, -0.219, 80, ['kitesurf', 'windsurf', 'wingfoil'], 'Valencia', 'todos', 'Espacio amplio y viento térmico constante en verano. Uno de los spots de kite de referencia en Valencia.'],
  ['Cullera · El Faro', 39.190, -0.220, 60, ['surf', 'bodyboard'], 'Valencia', 'intermedio', 'Rompientes junto al faro que funcionan con levante y gregal. Fondos mixtos.'],
  ['El Saler', 39.350, -0.308, 90, ['kitesurf', 'surf', 'windsurf'], 'Valencia', 'todos', 'Playa virgen junto a la Albufera, con dunas. Kite con levante y surf con temporal.'],
  ['Valencia · La Patacona', 39.493, -0.322, 90, ['surf', 'windsurf', 'sup', 'vela'], 'Valencia', 'todos', 'La playa urbana de Valencia donde se surfea cuando entra el levante. Club de vela cerca.'],
  ['El Campello · Muchavista', 38.412, -0.406, 120, ['surf', 'bodyboard', 'skimboard', 'kitesurf'], 'Costa Blanca', 'todos', 'Uno de los spots de surf más constantes de Alicante con levante. Shorebreak para skim y bodyboard.'],
  ['Alicante · Playa de San Juan', 38.395, -0.418, 115, ['surf', 'kitesurf', 'windsurf', 'skimboard', 'sup'], 'Costa Blanca', 'todos', '7 km de arena: kite con levante, picos de surf con temporal y orilla perfecta para skim.'],
  ['Alicante · El Postiguet', 38.344, -0.477, 150, ['sup', 'natacion', 'skimboard'], 'Costa Blanca', 'todos', 'Playa urbana bajo el castillo de Santa Bárbara. Calma casi siempre: paddle y nado.'],
  ['Isla de Tabarca', 38.166, -0.472, null, ['buceo', 'snorkel', 'apnea'], 'Costa Blanca', 'todos', 'Primera reserva marina de España. Buceo con meros y posidonia; consulta las zonas permitidas.'],
  ['Arenales del Sol', 38.248, -0.513, 95, ['kitesurf', 'windsurf', 'surf', 'wingfoil'], 'Costa Blanca', 'todos', 'Playa abierta al levante con dunas. Kite y windsurf casi todo el año.'],
  ['Santa Pola · Playa Lisa', 38.195, -0.565, 150, ['kitesurf', 'windsurf', 'wingfoil', 'sup'], 'Costa Blanca', 'todos', 'Aguas poco profundas y viento constante: muy buena para aprender kite y wing.'],
  ['Guardamar · Playa Centro', 38.090, -0.651, 90, ['surf', 'bodyboard', 'kitesurf'], 'Costa Blanca', 'todos', 'Beach break junto a la desembocadura del Segura. Funciona con levante.'],
  ['Torrevieja · La Mata', 38.018, -0.655, 115, ['surf', 'kitesurf', 'windsurf'], 'Costa Blanca', 'todos', 'Playa abierta al este con olas en días de temporal y viento constante.'],
  // ---- Murcia y Almería ----
  ['Mar Menor · Los Nietos', 37.651, -0.785, null, ['kitesurf', 'windsurf', 'wingfoil', 'vela', 'sup'], 'Murcia', 'todos', 'Laguna salada de aguas planas y poco profundas: la mejor escuela de vela y kite.'],
  ['Cabo de Palos · Islas Hormigas', 37.633, -0.690, null, ['buceo', 'apnea', 'snorkel'], 'Murcia', 'intermedio', 'Reserva marina con uno de los mejores buceos del Mediterráneo: pecios y grandes peces.'],
  ['Cabo de Gata · San José', 36.764, -2.108, 180, ['snorkel', 'buceo', 'kayak', 'sup'], 'Almería', 'todos', 'Parque natural con calas volcánicas y agua transparente.'],
  // ---- Andalucía ----
  ['Tarifa · Los Lances', 36.030, -5.630, 200, ['kitesurf', 'windsurf', 'wingfoil'], 'Cádiz', 'todos', 'La capital europea del viento. Levante y poniente casi todo el año.'],
  ['Tarifa · Valdevaqueros', 36.070, -5.685, 190, ['kitesurf', 'windsurf'], 'Cádiz', 'intermedio', 'Spot mítico de kite con la duna al fondo. Con levante fuerte, solo para expertos.'],
  ['El Palmar', 36.231, -6.072, 240, ['surf', 'bodyboard', 'longboard', 'skimboard'], 'Cádiz', 'todos', 'El spot de surf más famoso de Andalucía: beach break largo con picos para todos los niveles.'],
  ['Los Caños de Meca', 36.186, -6.009, 220, ['surf', 'bodyboard'], 'Cádiz', 'intermedio', 'Olas junto al Cabo de Trafalgar. Corrientes fuertes: precaución.'],
  ['Cádiz · Playa de la Victoria', 36.510, -6.275, 260, ['surf', 'skimboard', 'bodyboard', 'kitesurf'], 'Cádiz', 'todos', 'Playa urbana larga con olas con mar del oeste. Cuna del skimboard en España.'],
  ['Matalascañas', 36.990, -6.550, 230, ['surf', 'skimboard', 'kitesurf'], 'Huelva', 'todos', 'Junto a Doñana: arena fina, orilla para skim y olas con mar del suroeste.'],
  ['Málaga · La Misericordia', 36.695, -4.450, 170, ['sup', 'skimboard', 'kitesurf'], 'Málaga', 'todos', 'Playa urbana; con poniente fuerte hay viento para kite y algo de ola.'],
  // ---- Cantábrico y Galicia ----
  ['Mundaka', 43.408, -2.698, 330, ['surf'], 'Bizkaia', 'avanzado', 'Izquierda de fama mundial en la desembocadura de Urdaibai. Solo con mar de fondo grande y marea adecuada.'],
  ['Sopelana', 43.390, -3.012, 330, ['surf', 'bodyboard', 'skimboard'], 'Bizkaia', 'todos', 'Playas de Arrietara y Atxabiribil al pie del acantilado. Muy constante.'],
  ['Zarautz', 43.288, -2.170, 0, ['surf', 'longboard', 'skimboard', 'bodyboard'], 'Gipuzkoa', 'todos', 'La playa más larga de Euskadi y meca del surf: picos para todos los niveles.'],
  ['San Sebastián · Zurriola', 43.326, -1.975, 0, ['surf', 'bodyboard', 'skimboard'], 'Gipuzkoa', 'todos', 'Playa urbana del barrio de Gros con ambiente surfero. Mucho crowd.'],
  ['Somo', 43.458, -3.742, 10, ['surf', 'longboard', 'kitesurf'], 'Cantabria', 'todos', 'Playa larga frente a Santander con escuelas de surf y olas casi todo el año.'],
  ['Liencres', 43.456, -3.958, 340, ['surf', 'bodyboard'], 'Cantabria', 'intermedio', 'Parque natural de dunas con varios picos (Valdearenas, Canallave).'],
  ['Salinas', 43.580, -5.960, 350, ['surf', 'bodyboard', 'skimboard'], 'Asturias', 'todos', 'La playa surfera de Asturias por excelencia, con el museo de anclas al fondo.'],
  ['Rodiles', 43.533, -5.375, 10, ['surf'], 'Asturias', 'avanzado', 'Izquierda de calidad en la ría de Villaviciosa. Requiere mar de fondo grande.'],
  ['Razo', 43.290, -8.700, 320, ['surf', 'kitesurf', 'windsurf'], 'A Coruña', 'todos', 'Playa enorme de la Costa da Morte, muy expuesta: casi siempre hay ola.'],
  ['Pantín', 43.639, -8.108, 300, ['surf', 'bodyboard'], 'A Coruña', 'todos', 'Sede histórica del campeonato de surf de Galicia. Olas potentes.'],
  ['Doniños', 43.493, -8.323, 280, ['surf'], 'A Coruña', 'intermedio', 'Playa salvaje junto a Ferrol con olas consistentes.'],
  ['A Lanzada', 42.435, -8.873, 260, ['surf', 'kitesurf', 'windsurf'], 'Pontevedra', 'todos', 'Gran arenal en O Grove: olas con mar del oeste y viento del norte en verano.'],
  // ---- Canarias ----
  ['Famara', 29.115, -13.558, 320, ['surf', 'kitesurf', 'windsurf', 'bodyboard'], 'Lanzarote', 'todos', 'Bahía de 6 km bajo el risco: olas y viento casi todo el año.'],
  ['El Médano', 28.044, -16.538, 130, ['kitesurf', 'windsurf', 'wingfoil'], 'Tenerife', 'intermedio', 'Viento alisio constante. Spot de referencia mundial de windsurf y kite.'],
  ['Playa de las Américas', 28.057, -16.736, 230, ['surf', 'bodyboard'], 'Tenerife', 'intermedio', 'Arrecifes con olas de calidad: La Izquierda, El Conquistador…'],
  ['Pozo Izquierdo', 27.817, -15.422, 100, ['windsurf'], 'Gran Canaria', 'avanzado', 'Uno de los spots de windsurf con más viento del mundo. Sede del mundial de olas.'],
  ['Las Palmas · La Cícer', 28.130, -15.447, 300, ['surf', 'bodyboard', 'sup'], 'Gran Canaria', 'todos', 'Extremo sur de Las Canteras: el spot urbano de Las Palmas.'],
  ['Sotavento', 28.130, -14.230, 130, ['kitesurf', 'windsurf', 'wingfoil'], 'Fuerteventura', 'todos', 'Laguna espectacular con marea baja. Mundial de windsurf y kite.'],
  ['El Cotillo', 28.687, -14.013, 270, ['surf', 'bodyboard'], 'Fuerteventura', 'intermedio', 'Olas potentes en la costa oeste de Fuerteventura.'],
  // ---- Baleares y Cataluña ----
  ['Mallorca · Son Serra de Marina', 39.740, 3.230, 15, ['surf', 'windsurf', 'kitesurf'], 'Mallorca', 'todos', 'Bahía de Alcúdia: olas con tramontana y viento casi todo el invierno.'],
  ['Mallorca · Es Trenc', 39.348, 2.978, 210, ['kitesurf', 'sup', 'snorkel', 'natacion'], 'Mallorca', 'todos', 'Playa virgen de aguas turquesa. Kite con viento del sur.'],
  ['Barcelona · Barceloneta', 41.383, 2.196, 130, ['surf', 'sup', 'skimboard', 'natacion'], 'Barcelona', 'todos', 'Con levante o garbí se surfea en la ciudad (Somorrostro, Nova Icària).'],
  ['Castelldefels', 41.266, 1.985, 170, ['kitesurf', 'windsurf', 'sup', 'vela'], 'Barcelona', 'todos', 'Playa larga con viento de garbí: vela, kite y escuelas de paddle.'],
  ['Sant Pere Pescador', 42.183, 3.115, 90, ['kitesurf', 'windsurf', 'wingfoil'], 'Girona', 'todos', 'Golfo de Roses: tramontana fuerte y aguas planas. Spot top de windsurf.'],
  ['Pals', 41.980, 3.200, 90, ['surf', 'sup', 'kitesurf'], 'Girona', 'todos', 'Playa larga del Baix Empordà con olas con temporal de levante.'],
  // ---- Portugal ----
  ['Peniche · Supertubos', 39.344, -9.362, 250, ['surf', 'bodyboard'], 'Portugal', 'avanzado', 'Tubos potentes de fama mundial. Etapa del circuito mundial.'],
  ['Ericeira · Ribeira d\'Ilhas', 38.988, -9.419, 280, ['surf', 'longboard'], 'Portugal', 'intermedio', 'Reserva mundial de surf: derechas largas sobre arrecife.']
];
