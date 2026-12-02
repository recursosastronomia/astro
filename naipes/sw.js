// Batalla astronómica (antes «Cartas astronómicas»): la práctica y el catálogo funcionan sin conexión; las partidas en línea siempre van a la planilla.
// Al cambiar cualquier archivo, subir C (por ejemplo "naipes-p1-v2").
// El prefijo "naipes-p1-" hace que solo se borren las cachés viejas de esta app, no las de las otras apps del portal.
const C = "naipes-p1-v2";
const F = ["./", "index.html", "config.js", "data.js", "manifest.json", "icon.svg",
  "css/base.css", "js/tema.js", "js/vendor/qrcode.min.js",
  "fonts/bricolage-grotesque-latin-opsz-normal.woff2", "fonts/atkinson-hyperlegible-latin-400-normal.woff2",
  "fonts/atkinson-hyperlegible-latin-400-italic.woff2", "fonts/atkinson-hyperlegible-latin-700-normal.woff2"];
self.addEventListener("install", e => { self.skipWaiting(); e.waitUntil(caches.open(C).then(c => Promise.all(F.map(u => c.add(u).catch(() => {}))))); });
self.addEventListener("activate", e => e.waitUntil(
  caches.keys().then(k => Promise.all(k.filter(x => x.startsWith("naipes-p1-") && x !== C).map(x => caches.delete(x)))).then(() => self.clients.claim())
));
self.addEventListener("fetch", e => {
  if (e.request.method !== "GET" || e.request.url.includes("script.google")) return; // nunca guardar datos de partidas
  e.respondWith(
    fetch(e.request).then(res => {
      if (res.ok) { const cp = res.clone(); caches.open(C).then(c => c.put(e.request, cp)); }
      return res;
    }).catch(() => caches.match(e.request, { ignoreSearch: true }))
  );
});
