// ─────────────────────────────────────────────────────────────────────────────
// waypoints.js — Catálogo de destinos de interés reales entre 80° S y 90° S
// Coordenadas selenográficas (latitud sur negativa, longitud este −180..180).
// ─────────────────────────────────────────────────────────────────────────────
import { latLonToWorld } from '../core/Projection.js';
import { rimPointToward } from '../terrain/TerrainModel.js';
import { SITES } from '../game/Sites.js';

export const WAYPOINTS = [
  {
    id: 'shackleton', lat: -89.54, lon: 129.78, icon: '☀',
    rimOf: 'shackleton',
    name: { es: 'Borde del cráter Shackleton (Cresta de luz eterna)', en: 'Shackleton crater rim (Ridge of eternal light)' },
    short: { es: 'Borde de Shackleton', en: 'Shackleton rim' },
    text: {
      es: 'Borde de un cráter de 21 km de diámetro y 4,2 km de profundidad. Recibe iluminación solar casi continua mientras su interior permanece en oscuridad perpetua con hielo de agua.',
      en: 'Rim of a 21 km wide, 4.2 km deep crater. It receives almost continuous sunlight while its interior remains in perpetual darkness with water ice.',
    },
  },
  {
    id: 'ridge', lat: -89.45, lon: -136.0, icon: '⛰',
    name: { es: 'Cresta de Conexión (sitio candidato Artemis)', en: 'Connecting Ridge (Artemis candidate site)' },
    short: { es: 'Cresta de Conexión', en: 'Connecting Ridge' },
    text: {
      es: 'Puente topográfico elevado entre Shackleton y el cráter de Gerlache; terreno ideal para probar conducción en crestas estrechas con vistas a ambos cráteres.',
      en: 'Elevated topographic bridge between Shackleton and de Gerlache craters; ideal terrain to practise driving on narrow ridges with views of both craters.',
    },
  },
  {
    id: 'malapert', lat: -86.0, lon: 2.7, icon: '📡',
    name: { es: 'Macizo Malapert (pico de comunicaciones)', en: 'Malapert Massif (communications peak)' },
    short: { es: 'Macizo Malapert', en: 'Malapert Massif' },
    text: {
      es: 'Montaña lunar de más de 5 km de altura respecto del entorno; punto privilegiado con visibilidad directa e ininterrumpida hacia la Tierra.',
      en: 'Lunar mountain more than 5 km above its surroundings; a privileged spot with direct, uninterrupted line of sight to Earth.',
    },
  },
  {
    id: 'mouton', lat: -85.6, lon: 31.0, icon: '🏁',
    name: { es: 'Mons Mouton (meseta plana)', en: 'Mons Mouton (flat plateau)' },
    short: { es: 'Mons Mouton', en: 'Mons Mouton' },
    text: {
      es: 'Meseta elevada de cima notablemente plana, perfecta para pruebas de velocidad máxima (15 km/h) y derrape controlado.',
      en: 'Elevated plateau with a remarkably flat top, perfect for top-speed tests (15 km/h) and controlled drifting.',
    },
  },
  {
    id: 'cabeus', lat: -84.9, lon: -35.5, icon: '❄',
    name: { es: 'Cráter Cabeus (zona de impacto LCROSS)', en: 'Cabeus crater (LCROSS impact site)' },
    short: { es: 'Cráter Cabeus', en: 'Cabeus crater' },
    text: {
      es: 'Cráter profundo donde la misión LCROSS confirmó en 2009 la presencia de agua y compuestos volátiles; ideal para conducir con los focos LED dentro de zonas de sombra permanente (PSR).',
      en: 'Deep crater where the LCROSS mission confirmed water and volatile compounds in 2009; ideal for driving with the LED lights inside permanently shadowed regions (PSRs).',
    },
  },
  {
    id: 'degerlache', lat: -88.5, lon: -68.0, icon: '⚠',
    rimOf: 'degerlache',
    name: { es: 'Cráter de Gerlache (borde de exploración)', en: 'de Gerlache crater (exploration rim)' },
    short: { es: 'Cráter de Gerlache', en: 'de Gerlache crater' },
    text: {
      es: 'Cráter adyacente al Polo Sur con pendientes escarpadas para poner a prueba el límite de inclinación segura (20°).',
      en: 'Crater next to the South Pole with steep slopes to test the safe tilt limit (20°).',
    },
  },
  {
    id: 'pole', lat: -90, lon: 0, icon: '✛',
    name: { es: 'Polo Sur lunar (90° S)', en: 'Lunar South Pole (90° S)' },
    short: { es: 'Polo Sur', en: 'South Pole' },
    text: {
      es: 'Punto de origen de la proyección. Desde aquí, todas las direcciones apuntan al norte; el simulador usa el norte de cuadrícula (meridiano 0°, hacia la Tierra).',
      en: 'Origin of the projection. From here every direction points north; the simulator uses grid north (0° meridian, towards Earth).',
    },
  },
];

/** Posición de juego (x, z) del destino. Los que están definidos como "borde" se ubican sobre la cresta. */
export function waypointPosition(wp) {
  const s = SITES[wp.id];
  if (s) return { x: s.x, z: s.z }; // ubicado sobre el relieve real
  if (wp.rimOf) {
    const p = rimPointToward(wp.rimOf, wp.lat, wp.lon);
    return p;
  }
  return latLonToWorld(wp.lat, wp.lon);
}
