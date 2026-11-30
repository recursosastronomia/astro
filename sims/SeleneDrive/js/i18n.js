// ─────────────────────────────────────────────────────────────────────────────
// i18n.js — Textos de la interfaz en español e inglés (integrados, sin traductor del navegador)
// Uso:  t('clave')  ·  elementos con data-i18n="clave" se traducen con applyI18n()
// ─────────────────────────────────────────────────────────────────────────────
const STR = {
  es: {
    appSub: 'Simulador de conducción lunar · Polo Sur 80° S – 90° S',
    play: 'Misiones', free: 'Conducción libre', catalog: 'Destinos', settings: 'Ajustes', about: 'Acerca de', help: 'Controles',
    loading: 'Calculando relieve e iluminación…', loadingTerrain: 'Generando terreno', loadingLight: 'Calculando sombras del horizonte',
    missions: 'Misiones', missionsSub: 'Del punto A al punto B: puntos de control, tiempo objetivo y estrellas.',
    start: 'Comenzar', retry: 'Repetir', next: 'Siguiente misión', menu: 'Menú', close: 'Cerrar', resume: 'Continuar',
    abandon: 'Abandonar misión', back: 'Volver', go: 'Ir aquí', navigate: 'Fijar destino', teleportNote: 'Ir aquí teletransporta el rover; Fijar destino lo marca en la brújula y el mapa.',
    best: 'Mejor', par: 'Tiempo objetivo', distance: 'Recorrido', level: 'Nivel', locked: 'Bloqueada',
    goal3: '3 estrellas', objective: 'Objetivo', cp: 'Punto', toB: 'hacia B', stopHere: 'Detente aquí', drilling: 'Perforando…', deploying: 'Desplegando antena…', needLink: 'Necesitas enlace',
    speed: 'km/h', slope: 'Pendiente', tilt: 'Inclinación', pitch: 'Cabeceo', roll: 'Alabeo', battery: 'Batería', elev: 'Elev.',
    linkEarth: 'Tierra directa', linkRelay: 'Relé LunaNet', linkNone: 'Sin enlace', pntIn: 'PNT inercial',
    sunLit: 'Al sol', sunShadow: 'En sombra', psr: 'Sombra permanente (PSR)',
    alertTilt: '¡Inclinación > 20°!', alertAir: 'Vuelo balístico', alertSpeedShadow: 'Reduce a < 5 km/h en sombra', alertSpeedSlope: 'Reduce a < 5 km/h en pendiente > 15°',
    alertBattery: 'Batería baja', alertDark: 'Sin luz: enciende los focos (L)', alertRoll: 'Vuelco: reubicando el rover', alertImpact: 'Golpe fuerte',
    cpDone: 'Punto de control', sampleDone: 'Muestra de hielo', linkDone: 'Antena desplegada: enlace confirmado', missionDone: '¡Misión cumplida!',
    results: 'Resultados', score: 'Puntaje', time: 'Tiempo', stars: 'Estrellas', newBest: '¡Nuevo récord!',
    pBase: 'Misión cumplida', pTime: 'Bonificación de tiempo', pSun: 'Sol', pLink: 'Enlace', pBattery: 'Batería', pPen: 'Penalizaciones',
    sIncidents: 'Golpes', sRoll: 'Vuelcos', sTiltSec: 's > 20°', sMaxTilt: 'Inclinación máx.',
    rank: 'Rango', xp: 'XP', badges: 'Insignias', badgeNew: 'Nueva insignia',
    rec: 'REC', recording: 'Grabando', clipReady: 'Clip listo', download: 'Descargar video', share: 'Compartir', clipNoSupport: 'Este navegador no permite grabar video del lienzo.',
    lang: 'Idioma', quality: 'Calidad gráfica', qAuto: 'Automática', qLow: 'Baja', qHigh: 'Alta',
    sunMode: 'Sol y Tierra', sunNow: 'Fecha y hora', sunManual: 'Manual', dateTime: 'Fecha y hora (UTC)', subSunLon: 'Longitud subsolar', subSunLat: 'Latitud subsolar',
    horizons: 'JPL Horizons', horizonsTry: 'Consultar JPL Horizons', horizonsPaste: 'O pega aquí la salida de Horizons (cantidad 14)', horizonsApply: 'Aplicar',
    horizonsFail: 'No se pudo consultar Horizons desde el navegador; se usa el modelo integrado (Meeus).', horizonsOk: 'Efemérides de JPL Horizons aplicadas.',
    ephSource: 'Fuente', ephMeeus: 'modelo integrado (Meeus)', ephHorizons: 'JPL Horizons', ephManual: 'manual',
    hashtag: 'Hashtag del clip', clipLen: 'Duración del clip (s)', showPSR: 'Resaltar zonas en sombra', fenders: 'Guardabarros (frenan las «colas de gallo» de polvo)', didYouKnow: '¿Sabías que…?', fenderStory: "En diciembre de 1972, durante la misión Apolo 17, el astronauta Gene Cernan enganchó sin querer el martillo de geología que llevaba en un bolsillo del traje con el guardabarros trasero derecho del rover lunar, y le arrancó la extensión. La pegó con cinta adhesiva gris, pero el polvo lunar no dejaba que la cinta agarrara y, en un tramo con baches, la pieza se cayó. Sin guardabarros, la rueda lanzaba «colas de gallo» de polvo: como en la Luna no hay aire que las frene, volaban en arcos altos y caían sobre los astronautas, sus equipos y el propio rover. Mientras la tripulación descansaba, el equipo de la NASA en Houston ideó un arreglo: unir con cinta cuatro mapas plastificados que ya no necesitaban y sujetarlos a la rueda con abrazaderas. Cernan y Harrison Schmitt armaron ese guardabarros improvisado y siguieron explorando. Hoy se conserva en el Museo Nacional del Aire y el Espacio del Smithsonian, en Estados Unidos.", fenderTry: "Pruébalo: desactiva «Guardabarros» y mira cómo el polvo sube mucho más alto y ensucia el rover más rápido.", fenderTip: '¿Sabías que…? Al Apolo 17 se le rompió un guardabarros y el polvo les llovía encima. Lee la historia en Ajustes.', sources: 'Fuentes', resetProgress: 'Borrar progreso', resetConfirm: '¿Borrar todo el progreso guardado en este dispositivo?',
    terrainSource: 'Terreno', demProc: 'procedural calibrado (modo autónomo, sin teselas LOLA)', demReal: 'relieve real LRO LOLA (80 m; 10–20 m; 5 m en los sitios) y LROC NAC 2 m en la Cresta de Conexión; detalle estadístico solo bajo la resolución del dato', loadingDem: 'Cargando relieve real LRO LOLA…',
    compassNote: 'Rumbo respecto del norte de cuadrícula (meridiano 0°, hacia la Tierra)',
    mapTitle: 'Mapa del Polo Sur', mapZoomHint: 'Rueda / pellizco para acercar · toca un destino', crumbs: 'Migas de pan',
    cam: 'CÁM', led: 'LED', map: 'MAPA',
    controlsDesk: 'W/↑ acelerar · S/↓ frenar y marcha atrás · A D/← → dirección · Espacio freno · Shift sin limitador · C cámara · L focos · R grabar · M mapa · N centrar vista · P pausa',
    controlsTouch: 'Izquierda: dirección · Derecha: acelerador y freno (mantén el freno detenido para marcha atrás) · Arrastra la pantalla para mirar · Doble toque centra la vista',
    controlsPad: 'Mando: gatillos acelerar/frenar · stick izquierdo dirección · Y cámara · X focos · B grabar',
    rotate: 'Gira el dispositivo para conducir en horizontal',
    aboutText: 'SeleneDrive 90S es un simulador educativo de conducción de un rover en el Polo Sur lunar. Usa una proyección estereográfica polar sur con R = 1737,4 km, gravedad de 1,62 m/s² y un motor físico de caja blanca. El relieve es el modelo de elevación real de LRO LOLA (NASA): 80 m por píxel en toda la región, 5 m en los sitios de misión y 2 m (LROC NAC) en la Cresta de Conexión; solo las rocas y los cráteres más chicos que el dato se agregan de forma estadística. Sin las teselas, usa un generador procedural calibrado.',
    aiNote: 'Nota de transparencia sobre el uso de IA: las ideas didáctico-pedagógicas y de interfaz son aportes humanos. La IA asistió en la evaluación, sugirió mejoras que fueron evaluadas por personas y aportó sobre todo codificación y pruebas automatizadas.',
    privacy: 'Sin registro ni datos personales: el progreso se guarda solo en este dispositivo.',
    north: 'N', east: 'E', south: 'S', west: 'O',
    earth: 'Tierra', sun: 'Sol', relay: 'Relé', target: 'Destino', home: 'Base',
    freeTitle: 'Conducción libre', paused: 'Pausa', approx: 'ubicación aproximada',
    installApp: 'Instalar app', km: 'km', m: 'm', dashNoLimit: 'SIN LÍMITE', window: 'Ventana de misión', landing: 'Portada', dashMax: 'MÁX', dashBallistic: 'BALÍSTICO',
  },
  en: {
    appSub: 'Lunar driving simulator · South Pole 80° S – 90° S',
    play: 'Missions', free: 'Free drive', catalog: 'Destinations', settings: 'Settings', about: 'About', help: 'Controls',
    loading: 'Computing relief and illumination…', loadingTerrain: 'Generating terrain', loadingLight: 'Computing horizon shadows',
    missions: 'Missions', missionsSub: 'From point A to point B: checkpoints, par time and stars.',
    start: 'Start', retry: 'Retry', next: 'Next mission', menu: 'Menu', close: 'Close', resume: 'Resume',
    abandon: 'Abort mission', back: 'Back', go: 'Go here', navigate: 'Set destination', teleportNote: 'Go here teleports the rover; Set destination marks it on the compass and map.',
    best: 'Best', par: 'Par time', distance: 'Distance', level: 'Level', locked: 'Locked',
    goal3: '3 stars', objective: 'Objective', cp: 'Point', toB: 'to B', stopHere: 'Stop here', drilling: 'Drilling…', deploying: 'Deploying antenna…', needLink: 'Link required',
    speed: 'km/h', slope: 'Slope', tilt: 'Tilt', pitch: 'Pitch', roll: 'Roll', battery: 'Battery', elev: 'Elev.',
    linkEarth: 'Direct to Earth', linkRelay: 'LunaNet relay', linkNone: 'No link', pntIn: 'Inertial PNT',
    sunLit: 'In sunlight', sunShadow: 'In shadow', psr: 'Permanent shadow (PSR)',
    alertTilt: 'Tilt > 20°!', alertAir: 'Ballistic flight', alertSpeedShadow: 'Slow to < 5 km/h in shadow', alertSpeedSlope: 'Slow to < 5 km/h on slopes > 15°',
    alertBattery: 'Low battery', alertDark: 'No light: switch on the lights (L)', alertRoll: 'Rollover: repositioning the rover', alertImpact: 'Hard hit',
    cpDone: 'Checkpoint', sampleDone: 'Ice sample', linkDone: 'Antenna deployed: link confirmed', missionDone: 'Mission accomplished!',
    results: 'Results', score: 'Score', time: 'Time', stars: 'Stars', newBest: 'New record!',
    pBase: 'Mission accomplished', pTime: 'Time bonus', pSun: 'Sunlight', pLink: 'Link', pBattery: 'Battery', pPen: 'Penalties',
    sIncidents: 'Hits', sRoll: 'Rollovers', sTiltSec: 's > 20°', sMaxTilt: 'Max tilt',
    rank: 'Rank', xp: 'XP', badges: 'Badges', badgeNew: 'New badge',
    rec: 'REC', recording: 'Recording', clipReady: 'Clip ready', download: 'Download video', share: 'Share', clipNoSupport: 'This browser cannot record video from the canvas.',
    lang: 'Language', quality: 'Graphics quality', qAuto: 'Automatic', qLow: 'Low', qHigh: 'High',
    sunMode: 'Sun and Earth', sunNow: 'Date and time', sunManual: 'Manual', dateTime: 'Date and time (UTC)', subSunLon: 'Subsolar longitude', subSunLat: 'Subsolar latitude',
    horizons: 'JPL Horizons', horizonsTry: 'Query JPL Horizons', horizonsPaste: 'Or paste Horizons output here (quantity 14)', horizonsApply: 'Apply',
    horizonsFail: 'Horizons could not be reached from the browser; using the built-in model (Meeus).', horizonsOk: 'JPL Horizons ephemeris applied.',
    ephSource: 'Source', ephMeeus: 'built-in model (Meeus)', ephHorizons: 'JPL Horizons', ephManual: 'manual',
    hashtag: 'Clip hashtag', clipLen: 'Clip length (s)', showPSR: 'Highlight shadowed areas', fenders: 'Fenders (stop the dust “rooster tails”)', didYouKnow: 'Did you know…?', fenderStory: "In December 1972, during the Apollo 17 mission, astronaut Gene Cernan accidentally caught the geology hammer in his suit pocket on the lunar rover's right rear fender and tore off its extension. He taped it back with grey duct tape, but lunar dust kept the tape from sticking and, on a bumpy stretch, the piece fell off. Without a fender the wheel threw up “rooster tails” of dust: with no air on the Moon to slow them, they flew in high arcs and rained down on the astronauts, their gear and the rover itself. While the crew rested, NASA's team in Houston came up with a fix: tape together four laminated maps they no longer needed and clamp them to the wheel. Cernan and Harrison Schmitt built that makeshift fender and kept exploring. It is now kept at the Smithsonian's National Air and Space Museum in the United States.", fenderTry: "Try it: turn off “Fenders” and watch the dust fly much higher and coat the rover faster.", fenderTip: 'Did you know…? Apollo 17 broke a fender and dust rained down on the crew. Read the story in Settings.', sources: 'Sources', resetProgress: 'Reset progress', resetConfirm: 'Delete all progress saved on this device?',
    terrainSource: 'Terrain', demProc: 'calibrated procedural (stand-alone mode, no LOLA tiles)', demReal: 'real LRO LOLA relief (80 m; 10–20 m; 5 m at the sites) and LROC NAC 2 m on the Connecting Ridge; statistical detail only below the data resolution', loadingDem: 'Loading real LRO LOLA relief…',
    compassNote: 'Heading relative to grid north (0° meridian, towards Earth)',
    mapTitle: 'South Pole map', mapZoomHint: 'Wheel / pinch to zoom · tap a destination', crumbs: 'Breadcrumbs',
    cam: 'CAM', led: 'LED', map: 'MAP',
    controlsDesk: 'W/↑ accelerate · S/↓ brake and reverse · A D/← → steer · Space brake · Shift no limiter · C camera · L lights · R record · M map · N recenter view · P pause',
    controlsTouch: 'Left: steering · Right: throttle and brake (hold brake when stopped to reverse) · Drag the screen to look around · Double tap recenters',
    controlsPad: 'Gamepad: triggers throttle/brake · left stick steering · Y camera · X lights · B record',
    rotate: 'Rotate your device to drive in landscape',
    aboutText: 'SeleneDrive 90S is an educational simulator for driving a rover at the lunar South Pole. It uses a south polar stereographic projection with R = 1737.4 km, 1.62 m/s² gravity and a white-box physics engine. The relief is the real LRO LOLA elevation model (NASA): 80 m per pixel over the whole region, 5 m at the mission sites and 2 m (LROC NAC) on the Connecting Ridge; only boulders and craters smaller than the data are added statistically. Without the tiles it uses a calibrated procedural generator.',
    aiNote: 'AI transparency note: the didactic-pedagogical and interface ideas are human contributions. AI assisted with evaluation, suggested improvements that were reviewed by people, and mainly contributed coding and automated testing.',
    privacy: 'No sign-up and no personal data: progress is stored only on this device.',
    north: 'N', east: 'E', south: 'S', west: 'W',
    earth: 'Earth', sun: 'Sun', relay: 'Relay', target: 'Target', home: 'Base',
    freeTitle: 'Free drive', paused: 'Paused', approx: 'approximate location',
    installApp: 'Install app', km: 'km', m: 'm', dashNoLimit: 'NO LIMIT', window: 'Mission window', landing: 'Home page', dashMax: 'MAX', dashBallistic: 'BALLISTIC',
  },
};

let lang = (() => {
  try { const s = localStorage.getItem('selenedrive.lang'); if (s) return s; } catch { /* */ }
  return (navigator.language || 'es').toLowerCase().startsWith('es') ? 'es' : 'en';
})();

export const getLang = () => lang;
export function setLang(l) {
  lang = l === 'en' ? 'en' : 'es';
  try { localStorage.setItem('selenedrive.lang', lang); } catch { /* */ }
  document.documentElement.lang = lang;
  applyI18n();
}
export const t = (k) => (STR[lang] && STR[lang][k]) ?? STR.es[k] ?? k;
export const tr = (obj) => (obj ? obj[lang] ?? obj.es : '');

export function applyI18n(root = document) {
  root.querySelectorAll('[data-i18n]').forEach((el) => { el.textContent = t(el.dataset.i18n); });
  root.querySelectorAll('[data-i18n-title]').forEach((el) => { el.title = t(el.dataset.i18nTitle); el.setAttribute('aria-label', t(el.dataset.i18nTitle)); });
  root.querySelectorAll('[data-i18n-ph]').forEach((el) => { el.placeholder = t(el.dataset.i18nPh); });
}
