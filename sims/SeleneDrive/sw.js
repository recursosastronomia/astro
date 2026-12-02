// sw.js — Service worker: funciona sin conexión tras la primera visita.
// Las teselas DEM (data/dem/) se guardan a medida que se usan.
// Versión p1: caché con prefijo propio; solo se borran las versiones viejas de esta app.
const CACHE = 'selenedrive-p1-v2';
const CORE = [
  './', './index.html', './juego.html', './css/base.css', './js/tema.js', './css/landing.css',
  './fonts/bricolage-grotesque-latin-opsz-normal.woff2', './fonts/atkinson-hyperlegible-latin-400-normal.woff2', './fonts/atkinson-hyperlegible-latin-700-normal.woff2', './js/landing.js', './img/sd-cresta.jpg', './img/sd-mapa.jpg', './img/sd-cabina.jpg', './img/sd-cabeus.jpg', './manifest.webmanifest', './css/selenedrive.css',
  './icons/icon.svg', './icons/icon-192.png', './icons/icon-512.png',
  './vendor/three/three.module.min.js', './vendor/three/addons/csm/CSM.js', './vendor/three/addons/csm/CSMFrustum.js', './vendor/three/addons/csm/CSMShader.js',
  './js/main.js', './js/i18n.js',
  './js/core/Projection.js', './js/core/Ephemeris.js',
  './js/terrain/TerrainModel.js', './js/terrain/TerrainRenderer.js', './js/terrain/DemProvider.js', './js/terrain/Horizon.js', './js/terrain/illumination.worker.js',
  './js/physics/LunarPhysicsEngine.js', './js/nav/Navigation.js',
  './js/render/Sky.js', './js/render/RoverModel.js', './js/render/CameraRig.js', './js/render/Dust.js',
  './js/input/Input.js', './js/ui/Compass.js', './js/ui/MapView.js', './js/ui/Dashboard.js',
  './js/game/Missions.js', './js/game/Sites.js', './js/about.js', './data/dem/index.json', './data/dem/sites.json', './data/dem/GLOBAL_512.z', './data/dem/PSR_256.z', './js/data/waypoints.js', './js/media/ClipRecorder.js',
];
self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(CORE)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k.startsWith('selenedrive-p1-') && k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin) return;
  // teselas de relieve y cálculos previos: no cambian → caché primero (arranque instantáneo en la 2.ª visita)
  if (url.pathname.includes('/data/dem/') && !url.pathname.endsWith('index.json')) {
    e.respondWith(caches.match(e.request).then((hit) => hit || fetch(e.request).then((r) => {
      if (r.ok) { const copy = r.clone(); caches.open(CACHE).then((c) => c.put(e.request, copy)); }
      return r;
    })));
    return;
  }
  // red primero para el código (actualizaciones), caché como respaldo
  e.respondWith(
    fetch(e.request).then((r) => {
      if (r.ok) { const copy = r.clone(); caches.open(CACHE).then((c) => c.put(e.request, copy)); }
      return r;
    }).catch(() => caches.match(e.request, { ignoreSearch: true }))
  );
});
