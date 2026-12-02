# SeleneDrive 90S

- `index.html` — portada (finalidad, cómo se usa, retos, medallero de este navegador). Estilo de la versión p1 del portal: `css/base.css`, `fonts/` y `js/tema.js` (modo noche y alto contraste con las claves comunes de p1, `astro-tema` y `astro-contraste`).
- `juego.html` — el simulador (interfaz oscura propia, pensada para conducir; no cambia con el modo del portal).

**Versión p1** (migrada desde `GithubUE/sims/SeleneDrive` el 2/12/2026): copia completa e independiente, incluidos los 104 MB de relieve de `data/dem/`. No depende de la carpeta `../../ue/`. El service worker usa caché `selenedrive-p1-…` y solo borra sus propias versiones viejas. No incluye `_lola_raw/` (datos crudos, fuera del repositorio) ni la música de prueba.

Simulador educativo de conducción de un rover en el Polo Sur lunar (80° S – 90° S), en 3D, para celular, tablet, laptop y PC. Funciona sin servidor ni conexión (PWA), sin registro y sin datos personales.

## Cómo abrirlo

Necesita un servidor web local, porque usa módulos ES y un *web worker*:

```bash
cd sims/SeleneDrive
python -m http.server 8080
# abrir http://localhost:8080
```

También funciona publicado en GitHub Pages (carpeta completa).

## Gamificación: misiones del punto A al punto B

| Misión | Lugar | Qué se aprende | ★★★ |
|---|---|---|---|
| Primer contacto | Borde de Shackleton | controles, detenerse en una zona | sin incidentes y bajo el tiempo objetivo |
| Cresta de luz eterna | Borde de Shackleton | iluminación rasante, energía solar | ≥ 80 % del tiempo al sol |
| Por la cresta | Cresta de Conexión | conducción en crestas estrechas | nunca superar 20° de inclinación |
| Enlace con la Tierra | Macizo Malapert | línea de visión, comunicaciones | enlace directo con la Tierra |
| Contrarreloj en la meseta | Mons Mouton | velocidad, derrape en 1/6 g | promedio ≥ 12 km/h sin vuelco |
| Hielo en la sombra | Cráter Cabeus | PSR, focos LED, batería, migas de pan | volver con ≥ 15 % de batería |
| Al límite de los 20° | Cráter de Gerlache | pendientes, inclinación segura | menos de 3 s por encima de 20° |

- Los puntos B y los puntos de control se calculan sobre el relieve buscando trayectos transitables.
- **Ventana de misión:** como en la planificación real, el simulador busca en los próximos 30 días una fecha en que A y B estén iluminados (y, en Malapert, con la Tierra visible). Cabeus se juega a propósito en sombra permanente.
- Puntaje: base + tiempo + sol + enlace + batería − penalizaciones (s > 20°, golpes, vuelcos). Rangos, XP e insignias se guardan solo en el dispositivo (`localStorage`).
- Ayudas de navegación: baliza vertical en cada punto, anillo en el suelo, marcador en la brújula, ruta en el minimapa y en el mapa completo.

## Arquitectura (caja blanca)

```
index.html · css/selenedrive.css · manifest.webmanifest · sw.js
js/main.js                         arranque, bucle y orquestación
js/core/Projection.js              estereográfica polar sur (R = 1737,4 km), lat/lon ↔ (X, Z), acimutes
js/core/Ephemeris.js               punto subsolar y subterrestre (Meeus), relé LunaNet (NRHO), JPL Horizons
js/terrain/TerrainModel.js         getHeightAt / getSlopeAt, rasgos calibrados + cráteres + rocas
js/terrain/DemProvider.js          teselas DEM LOLA (pirámide 5/10/20 m), interpolación bilineal
js/terrain/TerrainRenderer.js      clipmap de 13 niveles (1 m … 4096 m), curvatura, mapas de sol
js/terrain/Horizon.js              ángulo de horizonte por raymarching con curvatura
js/terrain/illumination.worker.js  mapas de iluminación (global 512², local 256²) y PSR
js/physics/LunarPhysicsEngine.js   cuerpo rígido, suspensión N = max(0, kₛΔy − c_d v_y), Mohr-Coulomb
js/nav/Navigation.js               PNT LunaNet, enlace Tierra/relé, sombra/PSR, migas de pan
js/render/                         Sky (Tierra con fase), RoverModel, CameraRig (cabina/persecución), Dust
js/ui/                             Compass (cinta de rumbo), MapView (minimapa y mapa), Dashboard (tablero 3D)
js/game/Missions.js                misiones, puntaje, insignias, rangos
js/media/ClipRecorder.js           clips 8–15 s con marca de agua (captureStream + MediaRecorder)
js/data/waypoints.js               catálogo de destinos con ficha científica
tools/build_lola_tiles.py          convierte LDEM_*.IMG/.LBL en teselas data/dem/
tools/precompute.mjs               precalcula sitios, grilla global y sombra permanente (arranque rápido)
js/game/Sites.js                   ubica bordes, cimas y crestas sobre el relieve real
vendor/three/                      three.js r170 (MIT) + CSM
```

### Parámetros físicos principales
- g = 1,62 m/s², paso fijo 1/60 s con 4 sub-pasos.
- Masa 900 kg; ruedas r = 0,41 m; kₛ = 3200 N/m, c_d = 900 N·s/m por rueda.
- μ pico 0,65, μ cinético 0,45, cohesión·área 14 N; resistencia a la rodadura 0,045.
- Regulador a 15 km/h (Shift lo desactiva hasta 19 km/h). Límite recomendado < 5 km/h en sombra o pendiente > 15°.
- Batería de 2,5 kWh; paneles de 1,2 kW con seguimiento de acimut; focos LED 160 W.

### Iluminación
- Cielo negro, sin niebla. Sol direccional rasante calculado para la fecha (o manual), con sombras en cascada (CSM) cerca del rover.
- Sombras lejanas: horizonte topográfico con curvatura calculado en un *worker* (mapa global ≈ 1,2 km/celda y local 100 m/celda).
- La Tierra se dibuja con su fase real y oscila por libración.

### Relieve real LRO LOLA
El relieve es el modelo de elevación real de LOLA (NASA, PDS GDR polar), convertido a teselas en `data/dem/`:

| Producto | Resolución | Cobertura en el juego |
|---|---|---|
| OVERVIEW_640M | 640 m | toda la región (se carga al inicio) |
| LDEM_80S_80M | 80 m | toda la región 80° S – 90° S |
| POLE_10M (de LDEM_875S_10M) | 10 m | ±32 km del polo: Shackleton, Cresta de Conexión, borde de Gerlache |
| MALAPERT_20M / MOUTON_20M (de LDEM_85S_20M) | 20 m | ±12 km alrededor de cada cima |
| SITE01 / SITE04 / SITE11 / SITE23 (LOLA 5 m, Barker et al., NASA PGDA) | 5 m | Cresta de Conexión, borde de Shackleton, borde de Gerlache, Malapert |
| NAC_CR1_2M (LROC NAC estéreo, DLR) | 2 m | Cresta de Conexión (huecos rellenados con LOLA 5 m) |

Para regenerarlas: guardar los `.IMG` y `.LBL` en `_lola_raw/` y los GeoTIFF de 5 m y el DTM NAC en `_lola_raw/hires/` (excluida de Git) y ejecutar
`python tools/build_lola_tiles.py _lola_raw data/dem` (requiere numpy).
Después, regenerar los cálculos previos del arranque rápido (`data/dem/sites.json`, `GLOBAL_512.z`, `PSR_256.z`) con
`node tools/precompute.mjs` (Node 18 o superior).

- Interpolación bilineal; los parches se funden con la base en 400 m de borde.
- Detalle estadístico solo por debajo de la resolución del dato en cada punto (≈ 3 píxeles): con 80 m, cráteres < 120 m; con 10–20 m, < 30 m; con 5 m, < 15 m atenuado; con 2 m, solo rocas.
- Los destinos (borde de Shackleton, borde de Gerlache, cima de Malapert, meseta de Mouton, cresta) se ubican buscando el rasgo en el relieve real (`js/game/Sites.js`). La misión de Cabeus empieza en el sitio de impacto de LCROSS (84,680° S, 48,709° O; Marshall et al., 2012).
- Sin `data/dem/index.json`, el simulador vuelve al modo procedural calibrado.

## Controles
- PC/laptop: W/↑ acelerar · S/↓ frenar y marcha atrás · A D/← → dirección · Espacio freno · Shift sin limitador · C cámara · L focos · R grabar · M mapa · N centrar vista · P/Esc pausa.
- Táctil: dirección a la izquierda, acelerador y freno a la derecha; arrastrar la pantalla para mirar.
- Mando (Gamepad API): gatillos, stick izquierdo, Y cámara, X focos, B grabar.
