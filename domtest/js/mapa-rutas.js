/*
 * Minimapa del domicilio a partir de «ruta + km» (Ruta 8, 101 y 74).
 *
 * El punto se calcula AQUÍ, en el navegador: no se envía el domicilio a ningún servicio.
 * Lo único externo son las imágenes del mapa base de OpenStreetMap (gratuitas, con atribución),
 * que el navegador descarga según la zona que se muestra.
 *
 * Trazados: OpenStreetMap (© colaboradores de OpenStreetMap, ODbL), muestreados cada 100 m.
 * Kilometraje (numeración desde el Km 0 de Montevideo), calibrado con referencias del MTOP:
 *   Ruta 8:   comienza en el km 13; km 22,5 arroyo Toledo; km 29 empalme Ruta 101.
 *   Ruta 101: km 32,9 rotonda del bypass de Pando; termina en Ruta 8 km 29.
 *   Ruta 74:  sale de la Ruta 8 (km ≈ 24) y continúa la numeración (km 30 en Villa Isidora).
 * Precisión esperable: unos cientos de metros. Sirve para ver la zona, no para ubicar una casa.
 */
const MapaRutas = (() => {
  const LICEO = { lat: -34.75722, lon: -56.0027, nombre: 'Liceo N.º 2 Barros Blancos' };

  // Puntos cada 100 m: primer par absoluto (lat, lon ×1e5) y luego diferencias.
  const DATOS = {
    'Ruta 8': { km0: 13, paso: 0.1, d: '-3482471,-5610207,74,61,83,42,82,43,83,44,82,44,82,45,83,44,82,44,82,45,82,45,83,43,82,44,82,45,83,43,82,44,81,47,77,58,72,65,70,69,70,68,71,68,71,67,76,58,80,49,81,49,80,50,80,50,77,56,74,62,64,77,56,86,49,91,49,92,49,92,48,92,49,93,49,91,50,91,49,92,50,91,50,91,50,91,50,92,50,91,49,91,50,91,50,91,50,92,49,91,50,91,57,85,64,76,65,76,65,77,64,76,66,75,70,68,80,50,83,41,83,41,84,41,83,40,83,42,76,58,66,75,57,85,57,84,58,84,56,85,58,85,56,85,53,89,32,101,14,108,-4,110,-8,109,-8,109,-7,109,-8,109,-8,109,-8,109,1,109,15,108,28,104,31,103,31,102,32,103,31,103,31,103,30,102,32,103,31,103,31,102,32,103,31,103,31,102,41,97,58,84,71,66,79,52,81,50,80,49,74,61,65,75,58,84,58,85,57,84,57,84,58,84,57,85,57,84,57,85,58,84,57,84,57,85,58,84,57,84,57,85,58,84,57,84,58,84,56,85,57,86,56,85,57,85,55,86,57,85,57,85,56,86,56,84,57,85,56,86,57,85,56,85,57,86,56,85,57,85,56,85,57,85,56,85,56,86,53,88,52,90,51,90,53,89,58,83,61,80,61,81,60,81,61,81,61,80,61,81,61,80,60,81,61,81,61,80,61,81,61,80,61,81,60,80,60,82,62,79,62,80,63,78,63,78,63,78,63,78,63,78,63,79,56,85,47,93,47,94,47,93,46,94,45,95,49,92,47,92,54,88,57,85,54,87,57,85,56,85,60,80,58,84,58,84,58,84,57,83,59,83,57,85,57,85,40,87,66,73,57,84,58,84,58,83,57,84,58,84,54,88,32,101,7,109,5,109,5,109,6,109,15,108,45,94,56,86,55,84,57,83,58,84,58,84,57,85,57,84,57,85,57,85,57,84,57,85,57,84,57,85,58,84,57,84,57,84,57,85,53,88,44,92,40,97,27,104,16,107,6,109,-4,110,-6,109,-6,109,-6,109,-5,109,-6,109,-6,110,-6,109,-6,109,-6,109,-6,109,-6,109,-6,109,-6,110,-7,109,-7,109,-7,109,-22,104,7,106,-6,109,-6,109,-6,109,-6,109,-3,110,4,109,9,105,37,99,34,102,33,101,34,101,35,101,36,101,35,100,37,100,39,99,39,98,38,99,39,99,37,99,37,100,35,101,33,102,33,101,30,104,27,104,25,105,25,105,21,106,20,107,20,107,16,107,14,108,11,109,11,108,9,109,5,109,4,110,5,109,3,109,3,109,3,110,3,109,4,109,3,110,4,109,3,109,3,110,4,109,3,109,3,110,3,109,4,109,5,109,6,109,8,109,10,109,11,109,14,108,15,108,17,107,18,107,21,106,22,106,24,106,26,104,27,105,27,104,27,105,27,104,27,104,28,104,27,104,28,105,27,104,27,104,28,104,27,104,28,104,27,105,27,104,27,104,28,104,26,105,26,105,26,104,27,105,27,104,27,104,27,105,27,104,27,104,27,104,26,105,25,105,27,105,27,104,27,104,28,104,27,104,28,104,29,104,29,104,32,102,42,96,45,95,48,92,52,89,53,89,53,87,54,88,54,88,54,87,54,87,53,88,49,93,45,94,39,98,34,102,27,104,21,106,16,108,7,109,8,109,7,109,9,108,6,109,-11,95' },
    'Ruta 74': { km0: 24.05, paso: 0.1, d: '-3476305,-5601690,83,-41,85,-35,86,-31,89,-20,88,-17,89,-18,89,-18,89,-18,88,-18,89,-18,88,-20,89,-18,89,-19,88,-18,81,-46,76,-58,76,-58,77,-58,76,-59,75,-59,76,-59,77,-57,79,-52,79,-52,79,-53,78,-53,79,-54,78,-54,79,-51,80,-51,79,-51,73,-64,67,-73,66,-74,67,-74,66,-73,67,-73,67,-73,84,-35,89,-17,84,-37,79,-52,77,-57,77,-57,76,-57,76,-58,77,-58,76,-58,76,-58,77,-58,77,-56,77,-57,77,-56,77,-57,77,-56,75,-60,61,-80,39,-99,36,-100,35,-101,37,-100,36,-100,37,-100,36,-100,36,-100,37,-100,35,-100,36,-101,35,-100,36,-101,35,-100,36,-101,3,-6' },
    'Ruta 101': { km0: 19.1, paso: 0.1, d: '-3484603,-5602379,59,82,33,102,30,103,31,103,31,103,31,103,29,103,39,99,53,88,66,75,75,59,84,39,88,22,88,21,88,22,89,21,88,19,89,19,86,25,88,27,87,27,88,21,89,16,88,18,89,21,88,20,89,20,88,19,89,20,88,19,89,20,88,20,89,19,89,16,88,19,88,21,89,21,88,21,88,20,89,19,88,19,89,21,87,25,84,16,89,18,89,18,89,18,88,19,89,20,88,19,89,20,88,19,89,20,88,21,86,27,87,9,89,20,88,19,89,20,89,19,88,19,88,20,89,22,87,23,88,24,88,25,87,25,88,24,88,25,87,24,88,26,88,19,86,27,85,32,79,50,71,67,64,77,62,80,63,78,62,79,63,78,63,78,63,79,62,79,63,78,63,78,62,79,63,79,62,78,63,79,67,74,74,60,83,43,87,30,87,26,87,27,87,26,88,26,87,26,87,27,87,28,88,26,87,26,87,27,86,31,82,45,73,62,65,74,53,88,51,90,52,89,52,90,51,90,51,90,51,90,51,90,52,90,51,90,51,90,52,89,52,90,51,90,53,88,64,77,72,25,88,-24,85,-35,84,-38,85,-38,85,-36,89,-13,89,-6,90,-5,90,-5,90,-5,90,-5,89,-12,88,-8,56,-81,66,-74,66,-74,67,-74,66,-74,66,-74,67,-74,71,-64,13,-4' },
  };
  const cache = {};
  function puntos(ruta) {
    if (cache[ruta]) return cache[ruta];
    const r = DATOS[ruta]; if (!r) return null;
    const n = r.d.split(',').map(Number), p = [];
    let la = 0, lo = 0;
    for (let i = 0; i < n.length; i += 2) { la += n[i]; lo += n[i + 1]; p.push([la / 1e5, lo / 1e5]); }
    // El último punto es el final real del tramo (no cae justo en un múltiplo de 100 m): se usa solo para dibujar.
    return (cache[ruta] = { km0: r.km0, paso: r.paso, p, kmFin: r.km0 + r.paso * (p.length - 2) });
  }

  /** «24», «24,5», «24,500», «24.500», «km 24» → 24.5 · null si no es un número. */
  function leerKm(t) {
    const m = String(t || '').trim().toLowerCase().replace(/^km\.?\s*/, '').match(/^(\d{1,3})(?:[.,](\d{1,3}))?$/);
    if (!m) return null;
    return +m[1] + (m[2] ? +m[2] / 10 ** m[2].length : 0);
  }

  /** Punto aproximado { lat, lon } de «ruta + km», o { fuera: true, desde, hasta } si el km no está en el tramo. */
  function ubicar(ruta, km) {
    const r = puntos(ruta);
    if (!r || km == null) return null;
    const i = (km - r.km0) / r.paso;
    if (i < -1 || i > r.p.length - 1) return { fuera: true, desde: r.km0, hasta: Math.floor(r.kmFin) };
    const a = Math.max(0, Math.min(r.p.length - 2, Math.floor(i))), f = Math.max(0, Math.min(1, i - a));
    const A = r.p[a], B = r.p[a + 1];
    return { lat: A[0] + (B[0] - A[0]) * f, lon: A[1] + (B[1] - A[1]) * f };
  }

  function distanciaKm(a, b) {
    const t = Math.PI / 180, dl = (b.lat - a.lat) * t, dn = (b.lon - a.lon) * t;
    const x = Math.sin(dl / 2) ** 2 + Math.cos(a.lat * t) * Math.cos(b.lat * t) * Math.sin(dn / 2) ** 2;
    return 2 * 6371 * Math.asin(Math.sqrt(x));
  }

  // Leaflet se carga solo cuando hace falta mostrar un mapa
  let cargando = null;
  function cargarLeaflet() {
    if (window.L) return Promise.resolve(window.L);
    if (cargando) return cargando;
    const base = 'js/vendor/leaflet/';
    const css = document.createElement('link'); css.rel = 'stylesheet'; css.href = base + 'leaflet.css'; document.head.appendChild(css);
    cargando = new Promise((ok, mal) => {
      const s = document.createElement('script'); s.src = base + 'leaflet.js';
      s.onload = () => ok(window.L); s.onerror = () => { cargando = null; mal(new Error('No se pudo cargar el mapa.')); };
      document.head.appendChild(s);
    });
    return cargando;
  }

  const fmtKm = (x) => String(Math.round(x * 10) / 10).replace('.', ',');
  const fmtM = (m) => (m < 1000 ? `${Math.round(m / 10) * 10} m` : `${fmtKm(m / 1000)} km`);
  const valido = (la, lo) => Number.isFinite(la) && Number.isFinite(lo) && la < -30 && la > -35.2 && lo < -53 && lo > -58.6;

  /* ---------- Servicio de direcciones del Estado (IDE Uruguay) ---------- */
  // Gratuito y público (https://direcciones.ide.uy). Solo se envía el texto de «Calles» o el punto marcado; nunca nombres ni cédulas.
  const IDE = 'https://direcciones.ide.uy/api/v1/geocode/';
  // Localidades cercanas al liceo: sus resultados se muestran primero
  const CERCANAS = ['BARROS BLANCOS', 'PANDO', 'JOAQUIN SUAREZ', 'COLONIA NICOLICH', 'TOLEDO', 'SUAREZ', 'VILLA SAN JOSE', 'VILLA SAN FELIPE', 'FRACCIONAMIENTO SOBRE RUTA 74', 'EMPALME OLMOS', 'VILLA CRESPO Y SAN ANDRES', 'CANELONES RURAL', 'SAN ANDRES', 'VILLA EL TATO', 'LOMAS DE CARRASCO', 'PASO CARRASCO', 'MONTEVIDEO'];
  async function ide(ruta, params, ms = 6000) {
    const ctl = new AbortController(), t = setTimeout(() => ctl.abort(), ms);
    try {
      const r = await fetch(IDE + ruta + '?' + new URLSearchParams(params), { signal: ctl.signal });
      if (!r.ok) throw new Error('IDE ' + r.status);
      const j = await r.json();
      return Array.isArray(j) ? j : [];
    } finally { clearTimeout(t); }
  }
  const sinTilde = (x) => String(x || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toUpperCase();
  /** Sugerencias de calles / direcciones / lugares para lo escrito. */
  async function sugerir(texto) {
    const lista = await ide('candidates', { q: texto, limit: 15, soloLocalidad: false });
    const peso = (x) => {
      const loc = sinTilde(x.localidad), i = CERCANAS.indexOf(loc);
      return (i >= 0 ? i : 50) + (sinTilde(x.departamento) === 'CANELONES' ? 0 : 30) + (x.type === 'LOCALIDAD' ? 100 : 0);
    };
    return lista.filter((x) => ['CALLE', 'CALLEyPORTAL', 'POI', 'ESQUINA'].includes(x.type))
      .sort((a, b) => peso(a) - peso(b)).slice(0, 7);
  }
  /** Punto de una sugerencia. Devuelve { lat, lon, exacto, texto, aviso }. */
  async function ubicarSugerencia(x) {
    const tiene = (y) => y && valido(+y.lat, +y.lng);
    if (tiene(x)) return { lat: +x.lat, lon: +x.lng, exacto: true, texto: x.address };
    if (x.type === 'CALLEyPORTAL') {
      const r = (await ide('find', { type: 'CALLEyPORTAL', idcalle: x.idCalle, portal: x.portalNumber }))[0];
      if (tiene(r) && +r.portalNumber === +x.portalNumber) return { lat: +r.lat, lon: +r.lng, exacto: true, texto: x.address };
    }
    const c = (await ide('find', { type: 'CALLE', idcalle: x.idCalle }))[0];
    if (tiene(c)) {
      return { lat: +c.lat, lon: +c.lng, exacto: false, texto: x.address,
        aviso: x.type === 'CALLEyPORTAL' ? `No se encontró el N.º ${x.portalNumber} en la base oficial: se marcó la calle.` : 'Se marcó la calle.' };
    }
    return null;
  }
  /** Dirección oficial más cercana a un punto. */
  async function cercana(lat, lon) {
    const r = (await ide('reverse', { latitud: lat.toFixed(6), longitud: lon.toFixed(6), limit: 1 }))[0];
    if (!r || !r.address) return null;
    return { texto: r.address + (r.localidad ? ', ' + r.localidad : ''), m: valido(+r.lat, +r.lng) ? distanciaKm({ lat, lon }, { lat: +r.lat, lon: +r.lng }) * 1000 : null };
  }
  /** «ANGEL CAPUTTI 2550, BARROS BLANCOS, CANELONES» → «Angel Caputti 2550, Barros Blancos, Canelones» */
  const bonito = (t) => String(t || '').toLowerCase().replace(/(^|[\s,(\-/.])([a-zñáéíóú])/g, (m, a, b) => a + b.toUpperCase());

  const ORIGEN = { ruta: 'Ruta y km (aproximado)', dir: 'Dirección', mapa: 'Marcado en el mapa' };

  /**
   * Minimapa + sugerencias de dirección.
   * f: { leer(id), escribir(id, valor), calles: <input de «Calles»> }
   * Guarda el punto en domicilio_lat / domicilio_lon / domicilio_origen / domicilio_ide.
   * Prioridad: lo marcado en el mapa o una dirección elegida mandan sobre el cálculo por ruta y km.
   */
  function crear(caja, f) {
    caja.classList.add('minimapa');
    caja.innerHTML = `<p class="minimapa-tit"><strong>Ubicación en el mapa</strong> <span class="muted">(opcional, ayuda a adscripción a ubicar el domicilio)</span></p>
      <div class="minimapa-mapa" role="application" aria-label="Mapa: toque para marcar dónde vive"></div>
      <div class="minimapa-pie"><p class="minimapa-nota" aria-live="polite"></p>
        <button type="button" class="btn-link minimapa-quitar" hidden>Quitar la marca</button></div>
      <p class="minimapa-gps" hidden></p>`;
    const div = caja.querySelector('.minimapa-mapa'), nota = caja.querySelector('.minimapa-nota'), quitar = caja.querySelector('.minimapa-quitar');
    let mapa = null, L = null, capaRuta = null, marca = null, rutaDibujada = '', pendiente = false;

    const gpsP = caja.querySelector('.minimapa-gps');
    const pintarGps = () => {
      const g = U.gps({ domicilio_lat: f.leer('domicilio_lat'), domicilio_lon: f.leer('domicilio_lon'), domicilio_origen: f.leer('domicilio_origen') });
      gpsP.hidden = !g;
      if (g) gpsP.innerHTML = `GPS <span class="mono">${U.esc(g.texto)}</span>${g.aproximado ? ' <span class="muted">(aprox.)</span>' : ''} ·
        <a href="${g.ver}" target="_blank" rel="noopener">Ver en Google Maps</a> ·
        <a href="${g.llegar}" target="_blank" rel="noopener">Cómo llegar (GPS)</a>
        <button type="button" class="btn-copiar" title="Copia la dirección y el enlace de Google Maps para pegar en WhatsApp u otro mensaje">${U.ICONO_COPIAR}<span class="ley">Copiar ubicación para enviar por mensaje</span></button>`;
      if (g) U.botonCopiar(gpsP.querySelector('.btn-copiar'), () => U.textoUbicacion({
        domicilio_lat: f.leer('domicilio_lat'), domicilio_lon: f.leer('domicilio_lon'), domicilio_origen: f.leer('domicilio_origen'),
        domicilio_ruta: f.leer('domicilio_ruta'), domicilio_km: f.leer('domicilio_km'), domicilio: f.leer('domicilio'),
      }));
    };
    const guardar = (o) => {
      ['lat', 'lon', 'origen', 'ide'].forEach((k) => { if (k in o) f.escribir('domicilio_' + k, o[k] == null ? '' : String(o[k])); });
      pintarGps();
    };
    const punto = () => {
      const la = parseFloat(f.leer('domicilio_lat')), lo = parseFloat(f.leer('domicilio_lon'));
      return valido(la, lo) ? { lat: la, lon: lo, origen: f.leer('domicilio_origen') } : null;
    };
    const decir = (html, nivel = 'ok') => { nota.innerHTML = html; nota.dataset.nivel = nivel; };

    async function asegurarMapa() {
      if (mapa) return true;
      try { L = await cargarLeaflet(); } catch (e) { div.hidden = true; decir('No se pudo mostrar el mapa (sin conexión). Puede continuar igual.', 'atencion'); return false; }
      if (mapa) return true;
      mapa = L.map(div, { scrollWheelZoom: false, zoomControl: true, tap: true }).setView([LICEO.lat, LICEO.lon], 13);
      L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
        maxZoom: 19, attribution: '© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a> · Direcciones: IDE Uruguay',
      }).addTo(mapa);
      mapa.attributionControl.setPrefix(false);
      L.circleMarker([LICEO.lat, LICEO.lon], { radius: 7, color: '#1f6b45', weight: 3, fillColor: '#ffffff', fillOpacity: 1, interactive: false })
        .addTo(mapa).bindTooltip('Liceo', { permanent: true, direction: 'right', offset: [10, 0], className: 'minimapa-tt' });
      mapa.on('click', (e) => marcarManual(e.latlng.lat, e.latlng.lng));
      return true;
    }

    function ponerMarca(p, etiqueta) {
      const icono = L.divIcon({ className: 'minimapa-pin', html: '<span></span>', iconSize: [22, 22], iconAnchor: [11, 11] });
      if (!marca) {
        marca = L.marker([p.lat, p.lon], { icon: icono, draggable: true, keyboard: false, title: 'Arrastre para corregir' }).addTo(mapa);
        marca.on('dragend', () => { const q = marca.getLatLng(); marcarManual(q.lat, q.lng); });
      } else marca.setLatLng([p.lat, p.lon]);
      marca.unbindTooltip(); if (etiqueta) marca.bindTooltip(etiqueta, { direction: 'top', offset: [0, -10] });
    }
    function encuadrar(p) {
      mapa.invalidateSize();
      mapa.fitBounds(L.latLngBounds([[p.lat, p.lon], [LICEO.lat, LICEO.lon]]).pad(0.35), { maxZoom: 16 });
    }

    async function marcarManual(lat, lon) {
      guardar({ lat: lat.toFixed(6), lon: lon.toFixed(6), origen: ORIGEN.mapa, ide: '' });
      ponerMarca({ lat, lon }, 'Su marca');
      quitar.hidden = false;
      const d = distanciaKm({ lat, lon }, LICEO);
      decir(`Punto <strong>marcado en el mapa</strong>, a unos ${fmtM(d * 1000)} del liceo en línea recta. Buscando la dirección más cercana…`);
      try {
        const c = await cercana(lat, lon);
        const sigue = punto(); if (!sigue || Math.abs(sigue.lat - lat) > 1e-6) return; // marcó otro punto mientras tanto
        if (!c) { decir(`Punto <strong>marcado en el mapa</strong>, a unos ${fmtM(d * 1000)} del liceo. No hay una dirección oficial cerca; describa cómo llegar en «Calles».`); return; }
        if (c.m != null && c.m > 250) {
          decir(`Punto <strong>marcado en el mapa</strong>, a unos ${fmtM(d * 1000)} del liceo. La dirección oficial más cercana está a ${fmtM(c.m)} (${U.esc(bonito(c.texto))}), así que no se usa: describa cómo llegar en «Calles» (esquina, referencias).`);
          return;
        }
        guardar({ ide: c.texto });
        decir(`Punto <strong>marcado en el mapa</strong>, a unos ${fmtM(d * 1000)} del liceo. Dirección oficial más cercana: <strong>${U.esc(bonito(c.texto))}</strong>${c.m != null ? ` (a ${fmtM(c.m)})` : ''}.
          <button type="button" class="btn-link" data-usar>Usar esta dirección en «Calles»</button>`);
        const b = nota.querySelector('[data-usar]');
        if (b) b.onclick = () => { f.calles.value = bonito(c.texto); f.calles.dispatchEvent(new Event('input', { bubbles: true })); b.remove(); };
      } catch (e) {
        decir(`Punto <strong>marcado en el mapa</strong>, a unos ${fmtM(d * 1000)} del liceo. (No se pudo consultar la dirección más cercana; no es necesario.)`);
      }
    }

    /** Se llama cuando cambia la ruta, el km o se cargan valores (adscripción). */
    let ultimaClave = '';
    const claveActual = (ruta, kmTexto) => [ruta, kmTexto, f.leer('domicilio_lat'), f.leer('domicilio_lon'), f.leer('domicilio_origen')].join('|');
    async function actualizar(ruta, kmTexto) {
      if (claveActual(ruta, kmTexto) === ultimaClave && !pendiente) return; // nada cambió: no mover el mapa
      if (!(await asegurarMapa())) return;
      if (caja.offsetParent === null) { pendiente = true; return; }
      pendiente = false;
      try { await dibujar(ruta, kmTexto); } finally { ultimaClave = claveActual(ruta, kmTexto); pintarGps(); }
    }
    async function dibujar(ruta, kmTexto) {
      const km = leerKm(kmTexto), enRuta = !!DATOS[ruta] && km != null;
      // trazado de la ruta elegida
      if (rutaDibujada !== (DATOS[ruta] ? ruta : '')) {
        if (capaRuta) { capaRuta.remove(); capaRuta = null; }
        if (DATOS[ruta]) capaRuta = L.polyline(puntos(ruta).p, { color: '#c77700', weight: 5, opacity: 0.7, interactive: false }).addTo(mapa);
        rutaDibujada = DATOS[ruta] ? ruta : '';
      }
      let p = punto();
      const manda = p && (p.origen === ORIGEN.mapa || p.origen === ORIGEN.dir);
      if (manda) {
        const nueva = !marca; // si el punto ya estaba en el mapa (lo acaba de marcar), no se mueve la vista
        ponerMarca(p, p.origen === ORIGEN.mapa ? 'Su marca' : 'Dirección elegida');
        quitar.hidden = false;
        if (!nota.textContent) decir(`Ubicación: <strong>${U.esc(p.origen.toLowerCase())}</strong>${f.leer('domicilio_ide') ? ` · ${U.esc(bonito(f.leer('domicilio_ide')))}` : ''}, a unos ${fmtM(distanciaKm(p, LICEO) * 1000)} del liceo. Puede arrastrar el punto o tocar el mapa para corregirlo.`);
        if (nueva) encuadrar(p);
        return;
      }
      quitar.hidden = true;
      if (enRuta) {
        const pos = ubicar(ruta, km);
        if (pos.fuera) {
          guardar({ lat: '', lon: '', origen: '', ide: '' });
          if (marca) { marca.remove(); marca = null; }
          decir(`El km ${U.esc(fmtKm(km))} queda fuera del tramo de la ${U.esc(ruta)} que muestra el mapa (km ${pos.desde} a ${pos.hasta}). Revise el número o toque el mapa para marcar dónde vive.`, 'atencion');
          if (capaRuta) mapa.fitBounds(capaRuta.getBounds());
          return;
        }
        guardar({ lat: pos.lat.toFixed(6), lon: pos.lon.toFixed(6), origen: ORIGEN.ruta, ide: '' });
        ponerMarca(pos, `${ruta} km ${fmtKm(km)}`);
        decir(`Ubicación <strong>aproximada</strong>: ${U.esc(ruta)} km ${U.esc(fmtKm(km))}, a unos ${fmtM(distanciaKm(pos, LICEO) * 1000)} del liceo en línea recta. Si no es exacta, <strong>toque el mapa</strong> donde vive o arrastre el punto.`);
        encuadrar(pos);
        return;
      }
      if (p && p.origen === ORIGEN.ruta) guardar({ lat: '', lon: '', origen: '', ide: '' });
      if (marca) { marca.remove(); marca = null; }
      decir('Escriba la calle en «Calles» y elija una sugerencia, o <strong>toque el mapa</strong> para marcar dónde vive.');
      mapa.invalidateSize();
      if (capaRuta) mapa.fitBounds(capaRuta.getBounds()); else mapa.setView([LICEO.lat, LICEO.lon], 13);
    }

    quitar.onclick = () => {
      guardar({ lat: '', lon: '', origen: '', ide: '' });
      if (marca) { marca.remove(); marca = null; }
      nota.textContent = ''; ultimaClave = '';
      f.refrescar();
    };

    // Si el mapa estaba oculto (otra sección), se dibuja al aparecer
    if ('IntersectionObserver' in window) {
      new IntersectionObserver((es) => { if (es.some((e) => e.isIntersecting)) { if (mapa) mapa.invalidateSize(); if (pendiente || !mapa) f.refrescar(); } }).observe(caja);
    }

    /* ---------- Sugerencias en «Calles» (combobox accesible) ---------- */
    const inp = f.calles;
    if (inp) {
      const lista = document.createElement('ul');
      lista.className = 'sugerencias'; lista.id = inp.id + '_sug'; lista.setAttribute('role', 'listbox'); lista.hidden = true;
      inp.insertAdjacentElement('afterend', lista);
      inp.setAttribute('role', 'combobox'); inp.setAttribute('aria-autocomplete', 'list'); inp.setAttribute('aria-expanded', 'false'); inp.setAttribute('aria-controls', lista.id);
      inp.setAttribute('autocomplete', 'off');
      let items = [], activo = -1, temp = null, ultimaQ = '', elegido = '';
      const cerrar = () => { lista.hidden = true; inp.setAttribute('aria-expanded', 'false'); inp.removeAttribute('aria-activedescendant'); activo = -1; };
      const pintar = () => {
        lista.innerHTML = items.map((x, i) => `<li role="option" id="${lista.id}_${i}" aria-selected="${i === activo}" data-i="${i}">${U.esc(bonito(x.address))}</li>`).join('')
          + '<li class="sug-pie" aria-hidden="true">Direcciones: IDE Uruguay</li>';
        lista.style.top = (inp.offsetTop + inp.offsetHeight + 2) + 'px'; // justo debajo de la caja
        lista.hidden = !items.length; inp.setAttribute('aria-expanded', String(!!items.length));
        if (activo >= 0) inp.setAttribute('aria-activedescendant', `${lista.id}_${activo}`); else inp.removeAttribute('aria-activedescendant');
      };
      async function elegir(i) {
        const x = items[i]; if (!x) return;
        cerrar(); elegido = bonito(x.address);
        inp.value = elegido; inp.dispatchEvent(new Event('input', { bubbles: true }));
        decir('Ubicando la dirección…');
        try {
          if (!(await asegurarMapa())) return;
          const p = await ubicarSugerencia(x);
          if (!p) { decir('No se encontró esa dirección en el mapa oficial. Puede <strong>tocar el mapa</strong> para marcar dónde vive.', 'atencion'); return; }
          guardar({ lat: p.lat.toFixed(6), lon: p.lon.toFixed(6), origen: ORIGEN.dir, ide: x.address });
          ponerMarca(p, 'Dirección elegida'); quitar.hidden = false; encuadrar(p);
          const d = distanciaKm(p, LICEO);
          decir(`${p.exacto ? 'Dirección ubicada' : U.esc(p.aviso)} <strong>${U.esc(bonito(p.texto))}</strong>, a unos ${fmtM(d * 1000)} del liceo. ${p.exacto ? 'Si el punto no es su casa, arrástrelo o toque el mapa.' : '<strong>Toque el mapa</strong> sobre su casa para precisarla.'}`, p.exacto ? 'ok' : 'atencion');
        } catch (e) { decir('No se pudo consultar el servicio de direcciones ahora. Puede seguir igual o tocar el mapa.', 'atencion'); }
      }
      inp.addEventListener('input', (e) => {
        if (!e.isTrusted) return; // cambios hechos por el propio sistema
        const t = inp.value.trim();
        clearTimeout(temp);
        if (t.length < 4 || t === elegido) { items = []; cerrar(); return; }
        temp = setTimeout(async () => {
          ultimaQ = t;
          try {
            const r = await sugerir(t);
            if (ultimaQ !== t || inp.value.trim() !== t) return;
            items = r; activo = -1; pintar();
          } catch (x) { items = []; cerrar(); }
        }, 450);
      });
      inp.addEventListener('keydown', (e) => {
        if (lista.hidden || !items.length) return;
        if (e.key === 'ArrowDown') { activo = (activo + 1) % items.length; pintar(); e.preventDefault(); }
        else if (e.key === 'ArrowUp') { activo = (activo - 1 + items.length) % items.length; pintar(); e.preventDefault(); }
        else if (e.key === 'Enter' && activo >= 0) { e.preventDefault(); elegir(activo); }
        else if (e.key === 'Escape') cerrar();
      });
      lista.addEventListener('mousedown', (e) => { const li = e.target.closest('[data-i]'); if (li) { e.preventDefault(); elegir(+li.dataset.i); } });
      inp.addEventListener('blur', () => setTimeout(cerrar, 150));
    }

    return { actualizar };
  }

  return { crear, ubicar, leerKm, distanciaKm, LICEO, RUTAS: Object.keys(DATOS) };
})();
