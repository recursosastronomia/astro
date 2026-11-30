// ─────────────────────────────────────────────────────────────────────────────
// about.js — «Acerca de» bilingüe (es/en) de SeleneDrive 90S.
// Lo usan el juego (pantalla «Acerca de») y la portada (sección #acerca).
// Citas en el texto (Autor, año) separadas de la lista de referencias (APA 7).
// Todas las referencias fueron verificadas en la fuente indicada en su DOI o URL.
// ─────────────────────────────────────────────────────────────────────────────

export const ABOUT_INFO = {
  author: 'Contenidistas de Astronomía - EDyTIC / Uruguay Educa',
  institution: 'DGES - EDyTIC - Contenidistas de Astronomía 2026',
  siteUrl: 'https://edytic.ces.edu.uy/',
  contact: 'recursosastronomia@uruguayeduca.edu.uy',
  contactSubject: 'SeleneDrive 90S',
};

const a = (url, text = url) => `<a href="${url}" target="_blank" rel="noopener">${text}</a>`;
const doi = (d) => a(`https://doi.org/${d}`);

// ── Textos ──────────────────────────────────────────────────────────────────
const TXT = {
  es: {
    title: 'Acerca de SeleneDrive 90S',
    whatT: 'Qué es',
    what: 'SeleneDrive 90S es un simulador educativo, gratuito y abierto, en el que se conduce un vehículo lunar tripulado por el Polo Sur de la Luna, sobre el relieve medido por las misiones de la NASA. Se juega en el navegador, en computadora o celular, y propone misiones para ir de un punto A a un punto B: seguir una cresta iluminada, llegar a la cima de un macizo con vista a la Tierra o entrar en la oscuridad de un cráter en sombra permanente.',
    purposeT: 'Para qué sirve',
    purpose: 'Está pensado para estudiantes de enseñanza media de Uruguay y para cualquier persona interesada en la exploración lunar. Busca que se comprenda, jugando, por qué el Polo Sur es un destino prioritario: el Sol apenas sube sobre el horizonte, hay cráteres que nunca reciben luz y donde se detectó agua, la Tierra no siempre se ve y la gravedad es un sexto de la terrestre. Cada misión obliga a orientarse con el mapa, la brújula y las coordenadas, administrar la batería y conducir con prudencia.',
    authorT: 'Autoría', instT: 'Institución', webT: 'Página web', contactT: 'Contacto',
    aiT: 'Nota de transparencia sobre el uso de inteligencia artificial',
    aiLead: 'Este proyecto se hizo con la asistencia de herramientas de inteligencia artificial (IA). Queremos decirlo de forma clara.',
    aiDidT: 'Qué hizo la IA',
    aiDid: [
      'Escribió y probó gran parte del código (relieve, física, iluminación, interfaz) con pruebas automatizadas en el navegador.',
      'Ayudó a procesar los datos de elevación y a redactar y traducir textos al inglés.',
      'Sugirió mejoras y búsquedas de fuentes, que fueron evaluadas por personas.',
    ],
    aiHumanT: 'Qué hicieron las personas',
    aiHuman: [
      'Definieron la idea, las misiones y el enfoque didáctico-pedagógico, y las decisiones de interfaz.',
      'Eligieron y descargaron los datos reales de la Luna, y revisaron los textos, las referencias y el comportamiento del juego.',
      'Deciden qué se publica y asumen la responsabilidad de lo publicado.',
    ],
    aiClose: 'La IA no tomó decisiones por su cuenta: todas las decisiones están a cargo de personas. Ante cualquier error, la responsabilidad es del equipo humano y agradecemos que se nos avise. Las referencias se verificaron en sus fuentes originales porque las IA pueden cometer errores o «alucinaciones».',
    dataT: 'Datos reales de la Luna',
    data: [
      'El relieve proviene del altímetro láser LOLA de la sonda Lunar Reconnaissance Orbiter (LRO) de la NASA (Smith et al., 2010). En toda la región polar (hasta unos 300 km del polo) se usa el modelo de 80 m por píxel, y en el entorno del polo, del Macizo Malapert y de Mons Mouton, los de 10 y 20 m del archivo público de datos planetarios de la NASA (NASA Planetary Data System, s.f.).',
      'En los sitios de misión (Cresta de Conexión, borde de Shackleton, borde de Gerlache y Malapert) el relieve tiene 5 m por píxel, a partir de los modelos mejorados de LOLA para sitios de alunizaje del Polo Sur (Barker, s.f.; Barker et al., 2021, 2023).',
      'En la Cresta de Conexión se agrega un modelo de 2 m por píxel obtenido por estereoscopía con la cámara de ángulo estrecho LROC NAC (Lunar Reconnaissance Orbiter Camera, s.f.; Robinson et al., 2010), elaborado por el Centro Aeroespacial Alemán (DLR).',
      'Solo los detalles más chicos que la resolución de cada dato (rocas y cráteres de pocos metros) se agregan con un modelo estadístico; todo lo demás es relieve medido.',
      'La misión de Cabeus empieza en el punto de impacto de la etapa Centaur de LCROSS, a 84,6796° S y 48,7093° O (Marshall et al., 2012); en esa nube de impacto se detectó agua (Colaprete et al., 2010).',
      'Las misiones transcurren en la misma zona del Polo Sur donde la NASA identificó regiones candidatas para el alunizaje de Artemis III (NASA, 2022).',
    ],
    missionsT: 'Misiones de la NASA involucradas',
    missions: [
      '<b>Lunar Reconnaissance Orbiter (LRO).</b> Sus instrumentos LOLA (altímetro láser) y LROC (cámaras) aportan todo el relieve del juego (Robinson et al., 2010; Smith et al., 2010).',
      '<b>LCROSS.</b> El 9 de octubre de 2009, a las 11:31 UTC, la etapa Centaur impactó en una región en sombra permanente del cráter Cabeus (Marshall et al., 2012) y se detectó agua en el material expulsado (Colaprete et al., 2010).',
      '<b>Apolo 15, 16 y 17 (Lunar Roving Vehicle).</b> El rover tripulado del juego se inspira en el vehículo lunar del programa Apolo: dimensiones, velocidades seguras, ruedas de malla y guardabarros (The Boeing Company, 1971; NASA Space Science Data Coordinated Archive, s.f.; Wright & Jaques, 2002). La historia del guardabarros reparado con mapas en el Apolo 17 se basa en el Apollo Lunar Surface Journal (Jones & Glover, s.f.) y en el registro del Museo Nacional del Aire y el Espacio (National Air and Space Museum, s.f.).',
      '<b>Artemis.</b> Las regiones candidatas de alunizaje en el Polo Sur dan contexto a las misiones (NASA, 2022).',
      '<b>LunaNet.</b> La navegación y las comunicaciones del juego imitan, de forma simplificada, la arquitectura LunaNet de la NASA con la ESA y la JAXA (NASA, 2025).',
    ],
    algoT: 'Algoritmos y modelos',
    algo: [
      '<b>Mapa.</b> Proyección estereográfica polar sur con radio lunar de 1737,4 km (Snyder, 1987).',
      '<b>Sol y Tierra.</b> Posiciones calculadas con las fórmulas de Meeus (1998), con la opción de cargar efemérides del sistema Horizons del JPL (Giorgini et al., 1996; Jet Propulsion Laboratory, s.f.).',
      '<b>Luz y sombra.</b> Para cada lugar se calcula el horizonte sobre el relieve real y se decide si el disco solar es visible y qué zonas están en sombra permanente, siguiendo los métodos usados con datos LOLA (Gläser et al., 2014; Mazarico et al., 2011). El brillo del suelo usa la función fotométrica lunar-Lambert (McEwen, 1991).',
      '<b>Relieve en pantalla.</b> Mallas anidadas centradas en el vehículo («geometry clipmaps»; Losasso & Hoppe, 2004) y sombras en cascada (Dimitrov, 2007). El detalle estadístico por debajo de la resolución de los datos combina cráteres pequeños y ruido fractal (suma de octavas de ruido de valor).',
      '<b>Física.</b> Motor propio de «caja blanca»: gravedad de 1,62 m/s², suspensión resorte-amortiguador, fricción de Mohr-Coulomb sobre el regolito y vuelo balístico, con propiedades del suelo tomadas del Lunar Sourcebook (Heiken et al., 1991). El polvo levantado por las ruedas sigue parábolas en el vacío, sin arrastre del aire.',
    ],
    toolsT: 'Herramientas',
    tools: 'Biblioteca three.js para gráficos 3D en WebGL (three.js authors, 2024), con licencia MIT. Python y NumPy para convertir los datos de elevación en teselas, y Node.js para precalcular sitios e iluminación. Pruebas automatizadas en el navegador Chromium. Asistente de IA: Claude (Anthropic, 2026).',
    privacyT: 'Privacidad',
    privacy: 'No hay registro ni cuentas, y no se recogen datos personales. El progreso, el medallero y los ajustes se guardan solo en este dispositivo.',
    installT: 'Instalar y usar sin conexión',
    install: 'Después de la primera visita funciona sin conexión. En Android o en computadora se puede instalar como app desde el menú del navegador; en iPhone o iPad, con «Compartir» y «Agregar a inicio».',
    refsT: 'Referencias',
    a11y: 'Accesibilidad: pensado según las pautas WCAG 2.2, nivel AA.',
  },
  en: {
    title: 'About SeleneDrive 90S',
    whatT: 'What it is',
    what: 'SeleneDrive 90S is a free, open educational simulator where you drive a crewed lunar vehicle across the Moon’s South Pole, over the terrain measured by NASA missions. It runs in the browser, on computers or phones, and offers missions from point A to point B: follow a sunlit ridge, reach the top of a massif with a view of Earth, or enter the darkness of a permanently shadowed crater.',
    purposeT: 'What it is for',
    purpose: 'It is designed for secondary school students in Uruguay and for anyone interested in lunar exploration. Through play, it aims to show why the South Pole is a priority destination: the Sun barely rises above the horizon, some craters never receive light and water was detected in them, Earth is not always visible and gravity is one sixth of Earth’s. Each mission requires finding your way with the map, compass and coordinates, managing the battery and driving carefully.',
    authorT: 'Authorship', instT: 'Institution', webT: 'Website', contactT: 'Contact',
    aiT: 'Transparency note on the use of artificial intelligence',
    aiLead: 'This project was made with the assistance of artificial intelligence (AI) tools. We want to say so plainly.',
    aiDidT: 'What the AI did',
    aiDid: [
      'Wrote and tested much of the code (terrain, physics, lighting, interface) with automated browser tests.',
      'Helped process the elevation data and draft and translate texts into English.',
      'Suggested improvements and sources, which were reviewed by people.',
    ],
    aiHumanT: 'What the people did',
    aiHuman: [
      'Defined the idea, the missions, the didactic-pedagogical approach and the interface decisions.',
      'Chose and downloaded the real lunar data, and reviewed the texts, references and behaviour of the game.',
      'Decide what is published and take responsibility for it.',
    ],
    aiClose: 'The AI made no decisions on its own: all decisions rest with people. For any error, the human team is responsible and we appreciate being told. References were checked against their original sources because AI can make mistakes or “hallucinate”.',
    dataT: 'Real lunar data',
    data: [
      'The terrain comes from the LOLA laser altimeter on NASA’s Lunar Reconnaissance Orbiter (LRO) (Smith et al., 2010). The whole polar region (up to about 300 km from the pole) uses the 80 m per pixel model, and the surroundings of the pole, Malapert Massif and Mons Mouton use the 10 and 20 m models from NASA’s public planetary data archive (NASA Planetary Data System, n.d.).',
      'At the mission sites (Connecting Ridge, Shackleton rim, de Gerlache rim and Malapert) the terrain has 5 m per pixel, from the improved LOLA maps of South Pole landing sites (Barker, n.d.; Barker et al., 2021, 2023).',
      'On the Connecting Ridge a 2 m per pixel model is added, made by stereo with the LROC Narrow Angle Camera (Lunar Reconnaissance Orbiter Camera, n.d.; Robinson et al., 2010) and produced by the German Aerospace Center (DLR).',
      'Only details smaller than the resolution of each dataset (boulders and craters a few metres across) are added with a statistical model; everything else is measured terrain.',
      'The Cabeus mission starts at the impact point of the LCROSS Centaur stage, 84.6796° S, 48.7093° W (Marshall et al., 2012); water was detected in that impact plume (Colaprete et al., 2010).',
      'The missions take place in the same South Pole area where NASA identified candidate landing regions for Artemis III (NASA, 2022).',
    ],
    missionsT: 'NASA missions involved',
    missions: [
      '<b>Lunar Reconnaissance Orbiter (LRO).</b> Its LOLA (laser altimeter) and LROC (cameras) instruments provide all the terrain in the game (Robinson et al., 2010; Smith et al., 2010).',
      '<b>LCROSS.</b> On 9 October 2009 at 11:31 UTC, the Centaur stage struck a permanently shadowed region of Cabeus crater (Marshall et al., 2012) and water was detected in the ejecta (Colaprete et al., 2010).',
      '<b>Apollo 15, 16 and 17 (Lunar Roving Vehicle).</b> The game’s crewed rover is inspired by the Apollo lunar vehicle: dimensions, safe speeds, mesh wheels and fenders (The Boeing Company, 1971; NASA Space Science Data Coordinated Archive, n.d.; Wright & Jaques, 2002). The story of the Apollo 17 fender repaired with maps is based on the Apollo Lunar Surface Journal (Jones & Glover, n.d.) and the National Air and Space Museum record (National Air and Space Museum, n.d.).',
      '<b>Artemis.</b> The candidate South Pole landing regions give context to the missions (NASA, 2022).',
      '<b>LunaNet.</b> Navigation and communications in the game imitate, in simplified form, the LunaNet architecture of NASA with ESA and JAXA (NASA, 2025).',
    ],
    algoT: 'Algorithms and models',
    algo: [
      '<b>Map.</b> South polar stereographic projection with a lunar radius of 1737.4 km (Snyder, 1987).',
      '<b>Sun and Earth.</b> Positions computed with Meeus’s formulas (1998), with the option of loading ephemerides from JPL’s Horizons system (Giorgini et al., 1996; Jet Propulsion Laboratory, n.d.).',
      '<b>Light and shadow.</b> For each place the horizon is computed over the real terrain to decide whether the solar disk is visible and which areas are permanently shadowed, following the methods used with LOLA data (Gläser et al., 2014; Mazarico et al., 2011). Ground brightness uses the lunar-Lambert photometric function (McEwen, 1991).',
      '<b>Terrain rendering.</b> Nested grids centred on the vehicle (“geometry clipmaps”; Losasso & Hoppe, 2004) and cascaded shadow maps (Dimitrov, 2007). Statistical detail below the data resolution combines small craters and fractal noise (summed octaves of value noise).',
      '<b>Physics.</b> Custom “white-box” engine: 1.62 m/s² gravity, spring-damper suspension, Mohr-Coulomb friction on regolith and ballistic flight, with soil properties from the Lunar Sourcebook (Heiken et al., 1991). Dust thrown by the wheels follows parabolas in vacuum, with no air drag.',
    ],
    toolsT: 'Tools',
    tools: 'three.js library for 3D WebGL graphics (three.js authors, 2024), MIT licence. Python and NumPy to convert elevation data into tiles, and Node.js to precompute sites and lighting. Automated tests in the Chromium browser. AI assistant: Claude (Anthropic, 2026).',
    privacyT: 'Privacy',
    privacy: 'No sign-up or accounts, and no personal data is collected. Progress, medals and settings are stored only on this device.',
    installT: 'Install and use offline',
    install: 'After the first visit it works offline. On Android or a computer it can be installed as an app from the browser menu; on iPhone or iPad, use “Share” and “Add to Home Screen”.',
    refsT: 'References',
    a11y: 'Accessibility: designed following WCAG 2.2, level AA.',
  },
};

// ── Referencias (APA 7). Fragmentos [es, en] donde la norma cambia según el idioma. ──
const L = (es, en) => ({ es, en });
const ND = L('s.f.', 'n.d.'), DS = L('[Conjunto de datos]', '[Data set]');
const REFS = [
  (l) => `Anthropic. (2026). <i>Claude</i> ${l === 'es' ? '[Modelo de lenguaje de gran tamaño]' : '[Large language model]'}. ${a('https://claude.ai')}`,
  (l) => `Barker, M. K. (${ND[l]}). <i>High-resolution LOLA topography for lunar south pole sites</i> ${DS[l]}. NASA Goddard Space Flight Center, Planetary Geodesy Data Archive. ${a('https://pgda.gsfc.nasa.gov/products/78')}`,
  () => `Barker, M. K., Mazarico, E., Neumann, G. A., Smith, D. E., Zuber, M. T., & Head, J. W. (2021). Improved LOLA elevation maps for south pole landing sites: Error estimates and their impact on illumination conditions. <i>Planetary and Space Science, 203</i>, 105119. ${doi('10.1016/j.pss.2020.105119')}`,
  () => `Barker, M. K., Mazarico, E., Neumann, G. A., Smith, D. E., Zuber, M. T., Head, J. W., & Sun, X. (2023). A new view of the lunar south pole from the Lunar Orbiter Laser Altimeter (LOLA). <i>The Planetary Science Journal, 4</i>, 183. ${doi('10.3847/PSJ/acf3e1')}`,
  () => `Colaprete, A., Schultz, P., Heldmann, J., Wooden, D., Shirley, M., Ennico, K., Hermalyn, B., Marshall, W., Ricco, A., Elphic, R. C., Goldstein, D., Summy, D., Bart, G. D., Asphaug, E., Korycansky, D., Landis, D., & Sollitt, L. (2010). Detection of water in the LCROSS ejecta plume. <i>Science, 330</i>(6003), 463–468. ${doi('10.1126/science.1186986')}`,
  () => `Dimitrov, R. (2007). <i>Cascaded shadow maps</i>. NVIDIA Corporation. ${a('https://developer.download.nvidia.com/SDK/10/opengl/src/cascaded_shadow_maps/doc/cascaded_shadow_maps.pdf')}`,
  () => `Giorgini, J. D., Yeomans, D. K., Chamberlin, A. B., Chodas, P. W., Jacobson, R. A., Keesey, M. S., Lieske, J. H., Ostro, S. J., Standish, E. M., & Wimberly, R. N. (1996). JPL’s on-line solar system data service. <i>Bulletin of the American Astronomical Society, 28</i>, 1158.`,
  () => `Gläser, P., Scholten, F., De Rosa, D., Marco Figuera, R., Oberst, J., Mazarico, E., Neumann, G. A., & Robinson, M. S. (2014). Illumination conditions at the lunar south pole using high resolution Digital Terrain Models from LOLA. <i>Icarus, 243</i>, 78–90. ${doi('10.1016/j.icarus.2014.08.013')}`,
  () => `Heiken, G. H., Vaniman, D. T., & French, B. M. (Eds.). (1991). <i>Lunar sourcebook: A user’s guide to the Moon</i>. Cambridge University Press.`,
  (l) => `Jet Propulsion Laboratory. (${ND[l]}). <i>Horizons System</i>. NASA. ${a('https://ssd.jpl.nasa.gov/horizons/')}`,
  (l) => `Jones, E. M., & Glover, K. (Eds.). (${ND[l]}). Apollo 17 replacement fender. ${l === 'es' ? 'En' : 'In'} <i>Apollo Lunar Surface Journal</i>. NASA. ${a('https://www.nasa.gov/history/alsj/a17/A17NewFender.html')}`,
  () => `Losasso, F., & Hoppe, H. (2004). Geometry clipmaps: Terrain rendering using nested regular grids. <i>ACM Transactions on Graphics, 23</i>(3). ${a('https://hhoppe.com/proj/geomclipmap/')}`,
  (l) => `Lunar Reconnaissance Orbiter Camera. (${ND[l]}). <i>Connecting Ridge potential landing site for ESA Lunar Lander</i> (NAC_DTM_ESALL_CR1) ${DS[l]}. Arizona State University. ${a('https://data.lroc.im-ldi.com/lroc/dtm_detail/181')}`,
  () => `Marshall, W., Shirley, M., Moratto, Z., Colaprete, A., Neumann, G. A., Smith, D. E., Hensley, S., Wilson, B., Slade, M., Kennedy, B., Gurrola, E., & Harcke, L. (2012). Locating the LCROSS impact craters. <i>Space Science Reviews, 167</i>(1–4), 71–92. ${doi('10.1007/s11214-011-9765-0')}`,
  () => `Mazarico, E., Neumann, G. A., Smith, D. E., Zuber, M. T., & Torrence, M. H. (2011). Illumination conditions of the lunar polar regions using LOLA topography. <i>Icarus, 211</i>(2), 1066–1081. ${doi('10.1016/j.icarus.2010.10.030')}`,
  () => `McEwen, A. S. (1991). Photometric functions for photoclinometry and other applications. <i>Icarus, 92</i>(2), 298–311. ${doi('10.1016/0019-1035(91)90053-V')}`,
  (l) => `Meeus, J. (1998). <i>Astronomical algorithms</i> (${l === 'es' ? '2.ª ed.' : '2nd ed.'}). Willmann-Bell.`,
  (l) => `NASA. (2022, ${l === 'es' ? '19 de agosto' : 'August 19'}). <i>NASA identifies candidate regions for landing next Americans on Moon</i> ${l === 'es' ? '[Comunicado de prensa]' : '[Press release]'}. ${a('https://www.nasa.gov/news-release/nasa-identifies-candidate-regions-for-landing-next-americans-on-Moon/')}`,
  (l) => `NASA. (2025). <i>LunaNet interoperability specification</i> (${l === 'es' ? 'Versión' : 'Version'} 5). ${a('https://www.nasa.gov/wp-content/uploads/2025/02/lunanet-interoperability-specification-v5-baseline.pdf')}`,
  (l) => `NASA Planetary Data System. (${ND[l]}). <i>LRO LOLA gridded data records, polar stereographic (LRO-L-LOLA-4-GDR-V1.0)</i> ${DS[l]}. LOLA PDS Data Node. ${a('https://imbrium.mit.edu/DATA/LOLA_GDR/POLAR/IMG/')}`,
  (l) => `NASA Space Science Data Coordinated Archive. (${ND[l]}). <i>The Apollo Lunar Roving Vehicle</i>. ${a('https://nssdc.gsfc.nasa.gov/planetary/lunar/apollo_lrv.html')}`,
  (l) => `National Air and Space Museum. (${ND[l]}). <i>Maps, fender extension, Lunar Roving Vehicle, Apollo 17</i> (A19760010000) ${l === 'es' ? '[Objeto de colección]' : '[Collection object]'}. Smithsonian Institution. ${a('https://si.edu/object/maps-fender-extension-lunar-roving-vehicle-apollo-17%3Anasm_A19760010000')}`,
  () => `Robinson, M. S., Brylow, S. M., Tschimmel, M., Humm, D., Lawrence, S. J., Thomas, P. C., Denevi, B. W., Bowman-Cisneros, E., Zerr, J., Ravine, M. A., Caplinger, M. A., Ghaemi, F. T., Schaffner, J. A., Malin, M. C., Mahanti, P., Bartels, A., Anderson, J., Tran, T. N., Eliason, E. M., McEwen, A. S., Turtle, E., Jolliff, B. L., & Hiesinger, H. (2010). Lunar Reconnaissance Orbiter Camera (LROC) instrument overview. <i>Space Science Reviews, 150</i>(1–4), 81–124. ${doi('10.1007/s11214-010-9634-2')}`,
  () => `Smith, D. E., Zuber, M. T., Jackson, G. B., Cavanaugh, J. F., Neumann, G. A., Riris, H., Sun, X., Zellar, R. S., Coltharp, C., Connelly, J., Katz, R. B., Kleyner, I., Liiva, P., Matuszeski, A., Mazarico, E. M., McGarry, J. F., Novo-Gradac, A.-M., Ott, M. N., Peters, C., . . . Zagwodzki, T. W. (2010). The Lunar Orbiter Laser Altimeter investigation on the Lunar Reconnaissance Orbiter mission. <i>Space Science Reviews, 150</i>(1–4), 209–241. ${doi('10.1007/s11214-009-9512-y')}`,
  () => `Snyder, J. P. (1987). <i>Map projections: A working manual</i> (U.S. Geological Survey Professional Paper 1395). U.S. Government Printing Office. ${doi('10.3133/pp1395')}`,
  (l) => `The Boeing Company. (1971, ${l === 'es' ? '19 de abril' : 'April 19'}). <i>Lunar Roving Vehicle operations handbook</i> (LS006-002-2H; ${l === 'es' ? 'Contrato' : 'Contract'} NAS8-25145). ${a('https://www.nasa.gov/wp-content/uploads/static/history/alsj/LRV_OpsNAS8-25145Pt1.pdf')}`,
  (l) => `three.js authors. (2024). <i>three.js</i> (${l === 'es' ? 'Versión' : 'Version'} r170) [Software]. ${a('https://threejs.org')}`,
  (l) => `Wright, M., & Jaques, B. (Eds.). (2002, ${l === 'es' ? '3 de abril' : 'April 3'}). <i>A brief history of the Lunar Roving Vehicle</i> (S. Morea, ${l === 'es' ? 'Ed. técnico' : 'Tech. Ed.'}). NASA Marshall Space Flight Center. ${a('https://www.nasa.gov/wp-content/uploads/static/history/alsj/MSFC-LRV.pdf')}`,
];

/** Devuelve el HTML del «Acerca de» en el idioma pedido ('es' | 'en'). */
export function aboutHTML(lang = 'es') {
  const l = lang === 'en' ? 'en' : 'es';
  const T = TXT[l], I = ABOUT_INFO;
  const ul = (arr) => `<ul>${arr.map((x) => `<li>${x}</li>`).join('')}</ul>`;
  const mail = `mailto:${I.contact}?subject=${encodeURIComponent(I.contactSubject)}`;
  return `
  <div class="about" lang="${l}">
    <section class="about-sec"><h3>${T.whatT}</h3><p>${T.what}</p></section>
    <section class="about-sec"><h3>${T.purposeT}</h3><p>${T.purpose}</p></section>
    <section class="about-sec">
      <dl class="about-kv">
        <div><dt>${T.authorT}</dt><dd>${I.author}</dd></div>
        <div><dt>${T.instT}</dt><dd>${I.institution}</dd></div>
        <div><dt>${T.webT}</dt><dd>${a(I.siteUrl)}</dd></div>
        <div><dt>${T.contactT}</dt><dd><a href="${mail}">${I.contact}</a></dd></div>
      </dl>
    </section>
    <section class="about-ai">
      <h3>${T.aiT}</h3>
      <p class="about-ai-lead">${T.aiLead}</p>
      <div class="about-ai-cols">
        <div><h4>${T.aiDidT}</h4>${ul(T.aiDid)}</div>
        <div><h4>${T.aiHumanT}</h4>${ul(T.aiHuman)}</div>
      </div>
      <p class="about-ai-close">${T.aiClose}</p>
    </section>
    <section class="about-sec"><h3>${T.dataT}</h3>${T.data.map((p) => `<p>${p}</p>`).join('')}</section>
    <section class="about-sec"><h3>${T.missionsT}</h3>${ul(T.missions)}</section>
    <section class="about-sec"><h3>${T.algoT}</h3>${ul(T.algo)}</section>
    <section class="about-sec"><h3>${T.toolsT}</h3><p>${T.tools}</p></section>
    <section class="about-sec"><h3>${T.privacyT}</h3><p>${T.privacy}</p></section>
    <section class="about-sec"><h3>${T.installT}</h3><p>${T.install}</p></section>
    <section class="about-sec about-refs"><h3>${T.refsT}</h3>
      <div class="credits">${REFS.map((r) => `<p class="ref">${r(l)}</p>`).join('')}</div>
    </section>
    <p class="about-foot">SeleneDrive 90S · 2026 · ${T.a11y}</p>
  </div>`;
}

export const aboutTitle = (lang = 'es') => TXT[lang === 'en' ? 'en' : 'es'].title;
