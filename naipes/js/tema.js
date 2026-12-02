/* Batalla astronómica (versión p1) — botones de modo noche y alto contraste.
   La elección es la misma para todo el portal p1 (mismo criterio que ../js/tema.js; la app
   guarda su propia copia para funcionar sin conexión desde su carpeta):
     localStorage "astro-tema"      → "noche" | "dia"
     localStorage "astro-contraste" → "1" | "0"
   En <html> deja data-theme="dark" (noche o alto contraste), data-contrast="alto" y
   data-ue-theme = "light" | "dark" | "hc" (lo usan css/base.css y los estilos de la página).
   El primer paso se hace en el <head>, antes de pintar; este archivo maneja los botones
   #tema-btn y #hc-btn y vuelve a aplicar la elección al volver con «Atrás» o si cambia en otra pestaña. */
(function () {
  'use strict';
  var root = document.documentElement;
  var memTema = null, memHc = null;
  var AVISOS = { noche: 'Modo noche activado.', claro: 'Modo claro activado.', hcOn: 'Alto contraste activado.', hcOff: 'Alto contraste desactivado.' };
  function leer(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function guardar(k, v) { try { localStorage.setItem(k, v); } catch (e) { /* modo privado: vale para esta página */ } }
  function mm(q) { try { return window.matchMedia(q).matches; } catch (e) { return false; } }
  function tema() { return leer('astro-tema') || memTema; }
  function hcOn() { return (leer('astro-contraste') || memHc) === '1'; }
  function btns() { return { t: document.getElementById('tema-btn'), h: document.getElementById('hc-btn') }; }

  function aplicar() {
    var t = tema(), hc = hcOn();
    var noche = hc || t === 'noche' || (!t && mm('(prefers-color-scheme: dark)'));
    if (noche) root.setAttribute('data-theme', 'dark'); else root.removeAttribute('data-theme');
    if (hc) root.setAttribute('data-contrast', 'alto'); else root.removeAttribute('data-contrast');
    root.setAttribute('data-ue-theme', hc ? 'hc' : (noche ? 'dark' : 'light'));
    var b = btns();
    if (b.t) b.t.setAttribute('aria-pressed', String(noche && !hc));
    if (b.h) b.h.setAttribute('aria-pressed', String(hc));
    var meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', hc ? '#000000' : '#0b1730');
  }
  window.AstroTema = { aplicar: aplicar };
  aplicar();

  window.addEventListener('pageshow', aplicar);
  window.addEventListener('storage', function (e) { if (e.key === 'astro-tema' || e.key === 'astro-contraste') aplicar(); });
  try { window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', function () { if (!tema()) aplicar(); }); } catch (e) { /* navegadores antiguos */ }

  function avisar(msg) {
    var v = document.getElementById('tema-aviso');
    if (!v) {
      v = document.createElement('span'); v.id = 'tema-aviso'; v.className = 'ue-sr'; v.setAttribute('role', 'status');
      document.body.appendChild(v);
    }
    v.textContent = ''; setTimeout(function () { v.textContent = msg; }, 50);
  }

  document.addEventListener('DOMContentLoaded', function () {
    var b = btns();
    aplicar();
    if (b.t) b.t.addEventListener('click', function () {
      // Desde alto contraste, «Modo noche» vuelve al modo noche normal
      var noche = hcOn() ? true : root.getAttribute('data-theme') !== 'dark';
      memTema = noche ? 'noche' : 'dia'; memHc = '0';
      guardar('astro-tema', memTema); guardar('astro-contraste', '0');
      aplicar(); avisar(noche ? AVISOS.noche : AVISOS.claro);
    });
    if (b.h) b.h.addEventListener('click', function () {
      var on = !hcOn();
      memHc = on ? '1' : '0'; guardar('astro-contraste', memHc);
      aplicar(); avisar(on ? AVISOS.hcOn : AVISOS.hcOff);
    });
  });
})();
