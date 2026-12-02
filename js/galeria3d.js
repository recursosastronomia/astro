/* =========================================================================
   Astronomía para todos — galería 3D de recursos al azar (buscador.html)
   -------------------------------------------------------------------------
   Componente estético y opcional: un anillo de tarjetas que gira despacio en
   perspectiva, con recursos elegidos al azar entre los que tienen imagen.
   No es imprescindible: todo lo que muestra también está en los resultados.

   Accesibilidad (WCAG 2.2 AA):
   - 2.2.2  Botón visible «Pausar giro» (aria-pressed). También se detiene al
            pasar el mouse, al enfocar una tarjeta, fuera de pantalla y con la
            pestaña en segundo plano.
   - 2.4.11 Al enfocar una tarjeta con el teclado, el anillo la trae al frente.
   - 2.5.7  Arrastrar para girar es opcional: hay botones «Anterior» y «Siguiente».
   - 2.5.2  La tarjeta se abre al soltar y solo con un toque simple: si el dedo se queda
            apoyado o arrastra, no se entra (y el destello muestra cuál está al frente).
   - 2.5.8  Botones de 44 px.
   - Sin aria-live: el giro no se anuncia. Imágenes con alt="" (el título ya
     nombra el recurso). Cada tarjeta es un enlace real.
   - No se muestra con «reducir movimiento», más contraste, colores forzados,
     el alto contraste del portal (data-contrast="alto") ni con ahorro de datos.
     Tampoco mientras hay una búsqueda o filtros activos (queda lugar para los
     resultados).

   Sin imagen propia (o si no carga) se usa la miniatura genérica del tipo de recurso
   (img/miniaturaweb|video|audio|pdf-800.webp), que calcula buscador.html en r.generica.

   Uso desde buscador.html:
     G3D.datos(TODOS)        cuando se cargó la planilla
     G3D.reposo(true|false)  true = sin búsqueda ni filtros (se puede mostrar)
   ========================================================================= */
(function () {
  'use strict';
  var root = document.documentElement;
  var sec, escena, anillo, btnPausa, btnPrev, btnNext, btnOtros;
  var REGS = [], tarjetas = [], n = 0, paso = 0;
  var ang = 0, objetivo = null, ultimo = 0, raf = 0;
  var pausaUsuario = false, pausaHover = false, pausaFoco = false, enPantalla = false, enReposo = true;
  var esperaManual = 0;               // ms hasta retomar el giro tras «Anterior/Siguiente» o arrastre (4 s)
  var VEL = 360 / 70;                 // grados por segundo: una vuelta cada 70 s

  function mm(q) { try { return window.matchMedia(q).matches; } catch (e) { return false; } }
  function permitido() {
    if (mm('(prefers-reduced-motion: reduce)') || mm('(prefers-contrast: more)') || mm('(forced-colors: active)')) return false;
    if (root.getAttribute('data-contrast') === 'alto') return false;
    var c = navigator.connection; if (c && c.saveData) return false;
    return true;
  }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }

  /* ---------- Elegir y dibujar ---------- */
  function cuantas() { return window.innerWidth < 600 ? 7 : 10; }
  function mezclar(a) { for (var i = a.length - 1; i > 0; i--) { var j = Math.random() * (i + 1) | 0, t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
  // Primero recursos con imagen propia; si no alcanzan, se completa con los que usan la miniatura genérica de su tipo
  function sortear() {
    var validos = REGS.filter(function (r) { return r.enlace && r.titulo && (r.imagen || r.generica); });
    var con = mezclar(validos.filter(function (r) { return r.imagen; }));
    var sin = mezclar(validos.filter(function (r) { return !r.imagen; }));
    return con.concat(sin).slice(0, cuantas());
  }
  function dibujar() {
    var lista = sortear();
    anillo.innerHTML = lista.map(function (r) {
      return '<li class="g3d-item"><a class="g3d-card" href="' + esc(r.enlace) + '"' + (r.interno ? '' : ' target="_blank" rel="noopener noreferrer"') + '>' +
        '<span class="g3d-img"><img data-src="' + esc(r.imagen || r.generica) + '" data-g="' + esc(r.generica || '') + '" alt="" decoding="async" referrerpolicy="no-referrer" draggable="false"></span>' +
        '<span class="g3d-sec">' + (r.nuevo ? 'Nuevo · ' : '') + esc(r.sec && r.sec.nombre || '') + '</span>' +
        '<span class="g3d-tit">' + esc(r.titulo) + '</span>' +
        (r.interno ? '' : '<span class="ue-sr"> (se abre en una pestaña nueva)</span>') + '</a></li>';
    }).join('');
    tarjetas = [].slice.call(anillo.children);
    tarjetas.forEach(function (li) {
      var img = li.querySelector('img');
      // Si la imagen propia no carga, se usa la miniatura genérica; si tampoco, se quita la tarjeta
      img.addEventListener('error', function () {
        if (img.dataset.g && img.getAttribute('src') !== img.dataset.g) { img.src = img.dataset.g; return; }
        li.remove(); armar();
      });
    });
    cargarImagenes();
    armar();
  }
  function cargarImagenes() {
    if (!enPantalla) return;
    tarjetas.forEach(function (li) { var img = li.querySelector('img'); if (img && img.dataset.src && !img.src) img.src = img.dataset.src; });
  }

  /* Ubica las tarjetas en el anillo según el ancho disponible */
  function armar() {
    tarjetas = [].slice.call(anillo.children);
    n = tarjetas.length;
    if (n < 5) { mostrar(false); return; }
    paso = 360 / n;
    var w = tarjetas[0].offsetWidth || 200;
    var radio = Math.round((w / 2) / Math.tan(Math.PI / n) * 1.12);
    anillo.style.setProperty('--radio', radio + 'px');
    tarjetas.forEach(function (li, i) { li.style.transform = 'rotateY(' + (i * paso) + 'deg) translateZ(' + radio + 'px)'; });
    pintarAngulo();
  }

  /* ---------- Giro ---------- */
  function frente() { return ((Math.round(-ang / paso) % n) + n) % n; }
  function pintarAngulo() {
    anillo.style.transform = 'translateZ(calc(-1 * var(--radio, 400px))) rotateY(' + ang + 'deg)';
    var f = frente();
    tarjetas.forEach(function (li, i) {
      var d = Math.abs((((i * paso + ang) % 360) + 540) % 360 - 180);   // 0 = al frente, 180 = atrás
      li.classList.toggle('g3d-atras', d > 100);
      li.classList.toggle('g3d-frente', i === f);
    });
  }
  function girando() { return !pausaUsuario && !pausaHover && !pausaFoco && enPantalla && !document.hidden && esperaManual <= 0; }
  function cuadro(t) {
    raf = 0;
    var dt = ultimo ? Math.min(t - ultimo, 100) : 16; ultimo = t;
    if (objetivo !== null) {
      var dif = objetivo - ang;
      ang += dif * Math.min(1, dt / 160);
      if (Math.abs(dif) < 0.4) { ang = objetivo; objetivo = null; }   // se asienta sin un final eterno
    } else if (girando()) {
      ang -= VEL * dt / 1000;
    }
    if (esperaManual > 0) esperaManual -= dt;
    pintarAngulo();
    if (objetivo !== null || girando() || esperaManual > 0) raf = requestAnimationFrame(cuadro);
    else ultimo = 0;
  }
  function animar() { if (!raf && !sec.hidden) { ultimo = 0; raf = requestAnimationFrame(cuadro); } }
  function irA(i) {
    // lleva la tarjeta i al frente por el camino más corto
    var meta = -i * paso, dif = ((meta - ang) % 360 + 540) % 360 - 180;
    objetivo = ang + dif; animar();
  }
  function mover(d) { esperaManual = 4000; irA(frente() + d); }

  /* ---------- Mostrar / ocultar ---------- */
  function mostrar(si) {
    si = si && permitido() && enReposo && n >= 5;
    if (sec.hidden === !si) return;
    sec.hidden = !si;
    if (si) { armar(); animar(); }
  }
  function revisar() { mostrar(true); }

  function etiquetaPausa() {
    btnPausa.setAttribute('aria-pressed', String(pausaUsuario));
    btnPausa.querySelector('.g3d-txt').textContent = pausaUsuario ? 'Reanudar giro' : 'Pausar giro';
    btnPausa.classList.toggle('g3d-en-pausa', pausaUsuario);
  }

  function iniciar() {
    sec = document.getElementById('galeria3d'); if (!sec) return;
    escena = sec.querySelector('.g3d-escena'); anillo = document.getElementById('g3d-anillo');
    btnPausa = document.getElementById('g3d-pausa'); btnPrev = document.getElementById('g3d-prev');
    btnNext = document.getElementById('g3d-next'); btnOtros = document.getElementById('g3d-otros');

    btnPausa.addEventListener('click', function () { pausaUsuario = !pausaUsuario; etiquetaPausa(); animar(); });
    btnPrev.addEventListener('click', function () { mover(-1); });
    btnNext.addEventListener('click', function () { mover(1); });
    btnOtros.addEventListener('click', function () { ang = 0; objetivo = null; esperaManual = 0; dibujar(); animar(); });

    escena.addEventListener('pointerenter', function (e) { if (e.pointerType === 'mouse') { pausaHover = true; } });
    escena.addEventListener('pointerleave', function () { pausaHover = false; animar(); });
    anillo.addEventListener('focusin', function (e) {
      var li = e.target.closest('.g3d-item'); if (!li) return;
      pausaFoco = true; irA(tarjetas.indexOf(li));
    });
    anillo.addEventListener('focusout', function (e) { if (!anillo.contains(e.relatedTarget)) { pausaFoco = false; animar(); } });

    // Arrastrar para girar (opcional: los botones hacen lo mismo).
    // Solo un toque simple abre la tarjeta: si el dedo (o el mouse) se queda apoyado o arrastra, no se entra.
    var x0 = null, a0 = 0, movido = false, largo = false, tocoTactil = false, tHold = 0, tLargo = 0, frenteDestello = -1;
    var MANTENER_MS = 220;   // dedo quieto: destello en la tarjeta del frente
    var LARGO_MS = 450;      // a partir de aquí ya no cuenta como toque simple
    function quitarDestello() {
      frenteDestello = -1;
      tarjetas.forEach(function (li) { li.classList.remove('g3d-destello'); });
    }
    function destello() {
      var f = frente(); if (f === frenteDestello || !tarjetas[f]) return;
      quitarDestello(); frenteDestello = f;
      var li = tarjetas[f]; void li.offsetWidth;   // reinicia la animación
      li.classList.add('g3d-destello');
    }
    function soltar() {
      clearTimeout(tHold); clearTimeout(tLargo);
      setTimeout(quitarDestello, movido ? 700 : 350);
    }
    escena.addEventListener('pointerdown', function (e) {
      if (e.button !== 0) return;
      x0 = e.clientX; a0 = ang; movido = false; largo = false; objetivo = null;
      tocoTactil = e.pointerType !== 'mouse';
      var enFrente = e.target.closest && e.target.closest('.g3d-frente');
      clearTimeout(tHold); clearTimeout(tLargo);
      if (enFrente) tHold = setTimeout(function () { if (x0 !== null && !movido) { esperaManual = 4000; destello(); } }, MANTENER_MS);
      tLargo = setTimeout(function () { if (x0 !== null) largo = true; }, LARGO_MS);
    });
    window.addEventListener('pointermove', function (e) {
      if (x0 === null) return;
      var dx = e.clientX - x0; if (Math.abs(dx) > 6) movido = true;
      if (movido) { ang = a0 + dx * 0.3; esperaManual = 4000; pintarAngulo(); destello(); }
    });
    window.addEventListener('pointerup', function () {
      if (x0 === null) return; x0 = null;
      soltar();
      if (movido) irA(frente());
    });
    // El navegador cancela el gesto si la persona desplaza la página en vertical
    window.addEventListener('pointercancel', function () { if (x0 === null) return; x0 = null; movido = true; soltar(); });
    anillo.addEventListener('click', function (e) {
      if (movido || largo) { e.preventDefault(); e.stopPropagation(); }
      movido = false; largo = false;
    }, true);
    // Sin menú de «mantener presionado» del celular sobre las tarjetas
    anillo.addEventListener('contextmenu', function (e) { if (tocoTactil) e.preventDefault(); });
    anillo.addEventListener('dragstart', function (e) { e.preventDefault(); });

    // Solo gira (y carga imágenes) cuando se ve
    if ('IntersectionObserver' in window) {
      new IntersectionObserver(function (es) { enPantalla = es[0].isIntersecting; if (enPantalla) { cargarImagenes(); animar(); } }, { threshold: 0.1 }).observe(sec);
    } else { enPantalla = true; }
    document.addEventListener('visibilitychange', animar);

    // Se oculta sola si cambian las preferencias del sistema o el alto contraste del portal
    ['(prefers-reduced-motion: reduce)', '(prefers-contrast: more)', '(forced-colors: active)'].forEach(function (q) {
      try { window.matchMedia(q).addEventListener('change', revisar); } catch (e) { /* navegadores antiguos */ }
    });
    new MutationObserver(revisar).observe(root, { attributes: true, attributeFilter: ['data-contrast'] });
    var tm = 0;
    window.addEventListener('resize', function () { clearTimeout(tm); tm = setTimeout(function () { if (!sec.hidden) armar(); }, 150); });
    etiquetaPausa();
  }

  window.G3D = {
    datos: function (regs) {
      if (!sec) iniciar(); if (!sec) return;
      REGS = regs || [];
      if (!permitido()) return;          // ni siquiera se arma
      dibujar();
      mostrar(true);
    },
    reposo: function (si) {
      enReposo = !!si;
      if (!sec) return;
      if (!enReposo) mostrar(false); else if (n >= 5) mostrar(true);
    }
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', iniciar); else iniciar();
})();
