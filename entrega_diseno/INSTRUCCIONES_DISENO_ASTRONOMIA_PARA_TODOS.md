# Guía de diseño y construcción — Portal «Astronomía para todos»

**Destinatario:** otra sesión de Claude (u otra persona desarrolladora) que tenga que crear un producto **nuevo** con los mismos criterios visuales, de accesibilidad, de idioma y de funcionamiento que el resto del portal.
**Acompaña a esta guía:** la carpeta `ue/` (capa visual compartida: estilos, tipografías y scripts) y el logo `img/logo-edytic-marca.png`. **No se modifican**: se usan tal cual. Copiar ambas carpetas (`ue/` e `img/`) en la raíz del portal o del sitio nuevo.
**Origen:** análisis del repositorio `GithubUE` (portal ANEP – DGES – EDyTIC, Contenidistas de Astronomía 2026), sin la subcarpeta `p1/`. Fecha: noviembre de 2026.

> Regla de oro: un producto nuevo tiene que **parecer, sonar y comportarse** como Misión Helios (`mhp/`) y Sombras sonoras (`eclipses2100/`). Si alguna duda no se resuelve con esta guía, se imita lo que hacen esas dos apps.

---

## Índice

1. Qué es el portal y cómo está organizado
2. La carpeta `ue/`: qué contiene y qué hace cada archivo
3. Tres maneras de integrar una página (elegir una)
4. Plantilla obligatoria del `<head>` y del `<body>`
5. Paleta y tokens de color (los tres modos)
6. Tipografía y escala de tamaños
7. Barra superior, botón Inicio, marca y botones de modo
8. Componentes de interfaz (botones, campos, segmentados, plegables, avisos, tarjetas, diálogos, etc.)
9. Alto contraste: reglas y clases auxiliares
10. Accesibilidad (WCAG 2.2 AA): lista de requisitos
11. Idiomas (seis, embebidos)
12. PWA: manifiesto, service worker, instalación, actualización y sin conexión
13. Almacenamiento local y privacidad
14. Pie: declaración de accesibilidad, licencia CC BY-SA 4.0 y estadísticas
15. Sección «Acerca de», nota ética sobre IA y créditos
16. Estilo de redacción
17. Imágenes, íconos y banderas
18. Alta del producto en la portada (`index.html`)
19. Estructura de carpetas de un producto nuevo y plantillas de archivos
20. Pruebas y lista de control antes de publicar
21. Qué NO hacer

---

## 1. Qué es el portal y cómo está organizado

- Portal educativo de astronomía para estudiantes y docentes de Uruguay (Educación Media), publicado como sitio estático (GitHub Pages, repositorio `recursosastronomia/astro`). No hay servidor propio, ni cuentas, ni base de datos.
- Identidad que aparece en todas las páginas:
  - Nombre del portal: **Astronomía para todos**
  - Subtítulo de marca: **DGES - EDyTIC**
  - Logo: `img/logo-edytic-marca.png` (650 × 96 px, blanco, para fondo azul tinta) en la raíz del portal.
  - Institución (texto): **DGES - EDyTIC - Contenidistas de Astronomía 2026**
  - Contacto: **recursosastronomia@uruguayeduca.edu.uy** (con un asunto prellenado propio de cada producto, p. ej. `?subject=Eclipse%202027`).
- Estructura en la raíz del portal:

```
/ (raíz del portal)
├── index.html              Portada: rejilla de tarjetas, filtros por categoría
├── ue/                     Capa visual compartida (se entrega con esta guía)
├── img/                    Logos del portal (logo-edytic-marca.png, logo-edytic.png)
├── mhp/                    Misión Helios (PWA, referencia visual principal)
├── eclipse/                Eclipse sonoro 2027 (PWA, referencia de alto contraste)
├── eclipses2100/           Sombras sonoras (PWA construida 100 % sobre ue/ — MODELO RECOMENDADO)
├── album/, ec/asteruy/     Álbumes de cromos (PWA)
├── ec/*.html               Módulos y simuladores en una sola página (Tailwind por CDN)
├── quizV5.html, video_quiz_interactivo.html   Herramientas docentes (Tailwind)
└── footer_uruguay_educa.html  Pie institucional que la portada carga por fetch
```

- Cada producto vive en **su propia carpeta** y enlaza a la capa compartida con rutas relativas (`../ue/…` si está a un nivel de la raíz, `../../ue/…` si está a dos).
- El modo visual elegido (claro, noche, alto contraste) **se comparte entre todas las páginas**: si se cambia en la portada, la app abre igual y viceversa.

---

## 2. La carpeta `ue/`

| Archivo | Función | Cómo se carga |
|---|---|---|
| `ue.css` | Tipografías (`@font-face`), tokens de color `--ue-*` para los modos claro/noche/alto contraste, barra superior común, botones de modo, alto contraste general para páginas sin tema propio y «puente» de colores para Tailwind. | `<link rel="stylesheet" href="../ue/ue.css">` |
| `ue.js` | Lee y guarda el modo (`localStorage` `ue.theme` = `light`/`dark` y `ue.hc` = `1`/`0`), lo aplica en `<html>` **antes de pintar**, dibuja los botones «Modo claro/Modo noche» y «Alto contraste» dentro de cada elemento con `data-ue-tools`, anuncia el cambio al lector de pantalla, emite el evento `ue:theme` y carga `ue-licencia.js`. Textos de los botones en 6 idiomas según `<html lang>`. | `<script src="../ue/ue.js"></script>` en el `<head>`, **sin `defer`** |
| `ue-licencia.js` | Agrega la línea «Contenidos bajo licencia CC BY-SA 4.0, salvo que se indique otra cosa.» con íconos CC propios, en el idioma de la página. | Lo carga `ue.js` solo. Si una página no usa `ue.js`, se carga directo. |
| `ue-tailwind.js` | Configuración de Tailwind (CDN) con la paleta y tipografías del portal. | Después de `cdn.tailwindcss.com` y antes de `tailwind.config = …` |
| `fonts/` | Fraunces (variable 100–900, normal e itálica) y Atkinson Hyperlegible (400, 400 itálica, 700). Licencia SIL OFL (`OFL-AtkinsonHyperlegible.txt`). | Las declara `ue.css` con rutas relativas a sí mismo. |

**Atributos y clases que publica `ue.js` en `<html>`:**

- `data-ue-theme="light" | "dark" | "hc"` → el modo que se ve.
- `data-ue-base="light" | "dark"` → el modo al que se vuelve al quitar el alto contraste.
- clase `dark` → presente en modo noche **y** en alto contraste (la usan las páginas Tailwind).
- `data-theme` → solo si la página ya lo traía (compatibilidad).
- `<meta name="theme-color">` pasa a `#000000` en alto contraste y a `#14264b` en los demás.

**API para la página:**

```js
document.addEventListener('ue:theme', e => {
  // e.detail = { theme: 'light'|'dark'|'hc', base: 'light'|'dark', hc: true|false, dark: true|false }
  // redibujar lienzos, gráficos o imágenes que dependan del modo
});
window.UETheme.get();          // estado actual
window.UETheme.toggleBase();   // alterna claro/noche (desde alto contraste vuelve a noche)
window.UETheme.toggleHc();     // alterna alto contraste
window.UETheme.setBase('dark');
window.UETheme.mount(elemento); // dibuja botones de modo en un elemento creado después de la carga
```

**Comportamiento de los botones de modo (no cambiar):**
- El texto del botón dice **a qué modo se pasa** («Modo claro» cuando se está en noche, «Modo noche» cuando se está en claro).
- El botón de alto contraste es un interruptor con `aria-pressed`; su texto pasa a «Contraste normal» cuando está activo.
- Sin preferencia guardada se respeta el sistema: `prefers-color-scheme: dark` y `prefers-contrast: more`.
- Se sincroniza entre pestañas (evento `storage`) y al volver con «Atrás» (`pageshow`).
- Por debajo de 640 px los botones muestran solo el ícono (el nombre queda para el lector de pantalla). Con la clase `ue-tools-compact` en el contenedor, van siempre como ícono.

**Barra automática:** si una página **no** tiene ningún `data-ue-tools` y su `<body>` lleva `data-ue-bar="../index.html"`, `ue.js` inserta la barra completa del portal (Inicio + marca + botones). El logo se busca en `<carpeta de la portada>/img/logo-edytic-marca.png`.

---

## 3. Tres maneras de integrar una página (elegir una)

### A) App propia sobre las variables `--ue-*` — **RECOMENDADA para productos nuevos**
Modelo: `eclipses2100/` (Sombras sonoras).
- CSS propio (`css/app.css`) que **solo usa variables `--ue-*`** para colores. Así el modo claro, el noche y el alto contraste funcionan sin escribir reglas por modo (salvo detalles puntuales).
- `<html>` **sin** `data-ue-native`: el alto contraste general de `ue.css` se aplica encima y garantiza fondo negro, texto amarillo, bordes blancos, enlaces y elementos activos en cian.
- Lo que no debe tocar el alto contraste general (marca con colores propios, dibujos) lleva la clase `ue-keep`.

### B) App con tema propio completo
Modelo: `mhp/` (Misión Helios) y `eclipse/`.
- `<html data-ue-native>`: el alto contraste general de `ue.css` **no** se aplica; la hoja propia define sus variables para `:root`, `:root[data-ue-theme="dark"]` y `:root[data-ue-theme="hc"]` con **los mismos valores** de la sección 5.
- Solo conviene si el producto necesita un control fino de cada pieza en alto contraste.

### C) Página única con Tailwind por CDN
Modelo: `ec/contlumv1.html`, `ec/luna001.html`, `ec/helios/*.html`, `quizV5.html`.
- Para módulos de contenido rápidos de una sola página. Ver plantilla en 4.3.
- Opciones de `UE_TW.config()`:
  - `UE_TW.config()` → grises `slate`/`gray` pasan a la escala tinta/papel y **cambian solos** con el modo.
  - `UE_TW.config({ fixed: true })` → grises con valores fijos de tinta; la página resuelve su modo claro con reglas propias (`<style id="a11y-modo-claro">`) o clases `dark:`.
  - `UE_TW.config({ neutral: ['slate','gray','blue'] })` → además «blue» como fondo neutro (juegos); poner `data-ue-blue-neutral` en `<html>`.
  - `UE_TW.config({ space: true })` → paletas `space-*` (neutros) y `solar-*` (ámbar).
  - `UE_TW.config({ accent: false })` → conserva los acentos propios (por defecto **todos los acentos —violeta, índigo, cian, celeste, azul, amarillo, naranja— se convierten en el ámbar del portal**; verde y rojo se conservan porque significan acierto y error).
  - `extend: { colors: { lightbg: '#f1f3f6', darkbg: '#0b1730' } }` para los fondos de papel y de noche.

---

## 4. Plantilla obligatoria del `<head>` y del `<body>`

### 4.1 App tipo A (recomendada)

```html
<!doctype html>
<html lang="es-UY">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
  <title>Nombre del producto — descripción breve</title>
  <meta name="description" content="Una o dos frases: qué permite hacer, para quién. Accesible, sin conexión y en seis idiomas.">
  <meta name="theme-color" content="#14264b">
  <meta name="mobile-web-app-capable" content="yes">
  <meta name="apple-mobile-web-app-capable" content="yes">
  <meta name="apple-mobile-web-app-title" content="Nombre corto">
  <meta name="apple-mobile-web-app-status-bar-style" content="black-translucent">
  <link rel="manifest" href="manifest.webmanifest">
  <link rel="icon" type="image/png" sizes="48x48" href="icons/favicon-48.png">
  <link rel="apple-touch-icon" href="icons/apple-touch-icon.png">
  <!-- App instalada: se oculta el botón «Inicio» del portal -->
  <script>
    (function () {
      var mm = window.matchMedia ? window.matchMedia.bind(window) : function () { return { matches: false }; };
      if (navigator.standalone === true || mm('(display-mode: standalone)').matches || mm('(display-mode: fullscreen)').matches) {
        document.documentElement.classList.add('is-installed');
      }
    })();
  </script>
  <!-- Capa compartida del portal: tipografías, paleta, botón Inicio y modo claro / noche / alto contraste -->
  <link rel="stylesheet" href="../ue/ue.css">
  <script src="../ue/ue.js"></script>
  <link rel="stylesheet" href="css/app.css">
</head>
<body>
  <a class="skip" href="#main" data-i18n="skip">Saltar al contenido</a>

  <div id="update-bar" class="banner" role="status" hidden>
    <span data-i18n="update_msg"></span>
    <button type="button" id="update-btn" class="btn btn-primary btn-small" data-i18n="update_btn"></button>
  </div>

  <header class="ue-appbar appbar">
    <div class="wrap appbar-in">
      <a href="../index.html" class="ue-home" data-i18n-attr="aria-label:home_aria;title:home_aria">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M3 10.5 12 3l9 7.5"/><path d="M5 9.5V20a1 1 0 0 0 1 1h4v-6h4v6h4a1 1 0 0 0 1-1V9.5"/></svg>
      </a>
      <a class="brand ue-keep" href="#/">
        <svg viewBox="0 0 32 32" aria-hidden="true" focusable="false"><!-- ícono propio: ámbar #ffb627 sobre tinta #14264b --></svg>
        <span class="brand-txt"><span class="brand-name" data-i18n="app_name">Nombre</span><span class="brand-tag" data-i18n="app_tag"></span></span>
      </a>
      <div class="appbar-tools">
        <label class="lang">
          <span class="ue-sr" data-i18n="lang_label">Idioma</span>
          <svg class="lang-ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true" focusable="false"><circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c2.5 2.6 3.8 5.6 3.8 9s-1.3 6.4-3.8 9c-2.5-2.6-3.8-5.6-3.8-9s1.3-6.4 3.8-9z"/></svg>
          <select id="lang-select"></select>
        </label>
        <div data-ue-tools class="ue-tools-compact"></div>
      </div>
    </div>
  </header>

  <main id="main" tabindex="-1">
    <section class="view" data-view="inicio" aria-labelledby="inicio-h">
      <div class="wrap-narrow">
        <h1 id="inicio-h" tabindex="-1" data-i18n="inicio_h"></h1>
        <p class="lead" data-i18n="inicio_lead"></p>
      </div>
    </section>
    <!-- más vistas: <section class="view" data-view="…" hidden> -->
  </main>

  <footer class="foot">
    <nav class="wrap foot-nav" data-i18n-attr="aria-label:app_name">
      <a href="#/acerca" data-i18n="nav_about"></a>
    </nav>
    <p class="a11y-declaracion" data-i18n="a11y_decl">Accesibilidad: cumple pautas WCAG 2.2, nivel AA. Noviembre de 2026.</p>
  </footer>

  <!-- Avisos para lectores de pantalla -->
  <div id="live" class="ue-sr" role="status" aria-live="polite" aria-atomic="true"></div>

  <script src="js/strings.js"></script>
  <script src="js/app.js"></script>
  <!-- (opcional) estadísticas anónimas sin cookies: ver sección 14 -->
</body>
</html>
```

Puntos fijos de la plantilla:
- `ue.css` y `ue.js` van **antes** de la hoja propia; `ue.js` **sin** `defer`/`async`.
- Enlace «Saltar al contenido» como primer elemento del `<body>`.
- `<main id="main" tabindex="-1">`; cada vista con `aria-labelledby` hacia su `<h1>`.
- El botón **Inicio** (`.ue-home`) lleva al `../index.html` de la portada y se oculta en la app instalada (`.is-installed .ue-home { display: none; }`).
- La **declaración de accesibilidad** (`p.a11y-declaracion`) es la última franja visible; `ue-licencia.js` coloca la línea de licencia justo debajo, con el mismo fondo.

### 4.2 App tipo B (tema propio)
Igual que 4.1 pero con `<html lang="es-UY" data-ue-native>`, precargando las fuentes (`<link rel="preload" … as="font" type="font/woff2" crossorigin>`) y con la hoja propia definiendo los tres modos (ver `mhp/css/app.css`).

### 4.3 Página Tailwind (tipo C)

```html
<!DOCTYPE html>
<html lang="es" class="scroll-smooth">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Título del módulo - Subtítulo</title>
  <script src="https://cdn.tailwindcss.com"></script>
  <script src="../ue/ue-tailwind.js"></script>
  <script>
    /* Paleta y tipografías del portal (ver ../ue/ue-tailwind.js) */
    tailwind.config = UE_TW.config({ fixed: true, extend: { colors: { lightbg: '#f1f3f6', darkbg: '#0b1730' } } });
  </script>
  <style> body { font-family: var(--ue-font-ui); } </style>
  <style id="a11y-base">
  :focus-visible{outline:3px solid #ffc85a !important;outline-offset:2px !important;box-shadow:0 0 0 5px rgba(20,38,75,.85) !important}
  @media (prefers-reduced-motion: reduce){*,*::before,*::after{animation-duration:.01ms !important;animation-iteration-count:1 !important;transition-duration:.01ms !important;scroll-behavior:auto !important}}
  .a11y-declaracion{display:block;width:100%;margin:0;padding:12px 16px;text-align:center;font:400 14px/1.5 system-ui,-apple-system,"Segoe UI",Roboto,Arial,sans-serif;color:#cdd6e8;background:#0b1730;border-top:1px solid #1c3260}
  </style>
  <!-- (opcional) <style id="a11y-modo-claro"> con body:not(.dark) … para corregir contrastes en modo claro -->
  <link rel="stylesheet" href="../ue/ue.css">
  <script src="../ue/ue.js"></script>
</head>
<body class="dark bg-darkbg text-slate-100 min-h-screen flex flex-col" id="app-body">
  <script>
    /* Modo del portal: se aplica antes de pintar */
    (function (b) { if (!document.documentElement.classList.contains('dark')) { b.classList.remove('dark','bg-darkbg','text-slate-100'); b.classList.add('bg-lightbg','text-slate-900'); } })(document.body);
  </script>
  <a href="#contenido-principal" class="sr-only focus:not-sr-only focus:absolute focus:p-4 focus:bg-yellow-400 focus:text-black focus:z-50 rounded-lg">Saltar al contenido principal</a>

  <header class="ue-appbar sticky top-0 z-40 py-4 px-4 sm:px-6">
    <div class="max-w-6xl mx-auto flex items-center justify-between">
      <div class="ue-brand-row">
        <a href="../index.html" class="ue-home" aria-label="Volver al inicio del portal" title="Volver al inicio"><!-- svg casa --></a>
        <div class="ue-brand">
          <img class="ue-brand-logo" src="../img/logo-edytic-marca.png" width="650" height="96" alt="Educación y TIC">
          <span class="ue-brand-sep" aria-hidden="true"></span>
          <span class="ue-brand-text">
            <span class="ue-brand-title">Astronomía para todos</span>
            <span class="ue-brand-sub">DGES - EDyTIC</span>
          </span>
        </div>
      </div>
      <div data-ue-tools class="ue-tools-compact"></div>
    </div>
  </header>

  <main id="contenido-principal" class="flex-grow max-w-6xl w-full mx-auto px-4 sm:px-6 py-8"> … </main>

  <script>
    /* La página acompaña el modo del portal */
    document.addEventListener('ue:theme', function (e) {
      var b = document.getElementById('app-body');
      if (e.detail.dark) { b.classList.remove('bg-lightbg','text-slate-900'); b.classList.add('dark','bg-darkbg','text-slate-100'); }
      else { b.classList.remove('dark','bg-darkbg','text-slate-100'); b.classList.add('bg-lightbg','text-slate-900'); }
    });
  </script>
  <!-- script id="a11y-general" (copiar de cualquier página de ec/; ver 10.3) -->
  <p class="a11y-declaracion" lang="es">Accesibilidad: cumple pautas WCAG 2.2, nivel AA. Noviembre de 2026.</p>
</body>
</html>
```

- En páginas Tailwind, los títulos de sección usan `font-display` o heredan Fraunces (ue.css aplica Fraunces a `h1–h4`).
- Etiquetas de categoría tipo «píldora»: `px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider bg-amber-500/15 text-amber-400 rounded-md border border-amber-500/20`.
- Tarjetas: `bg-slate-900/60 hover:bg-slate-900 border border-slate-800/80 rounded-2xl` y botón principal `bg-slate-800 hover:bg-sky-500 hover:text-slate-950 text-white text-xs font-bold rounded-xl` (el «sky» se vuelve ámbar por `ue-tailwind.js`).

---

## 5. Paleta y tokens de color

### 5.1 Paleta base (idéntica en todo el portal)

| Token | Valor | Uso |
|---|---|---|
| `--ue-ink` | `#14264b` | Azul tinta: barra superior, superficies «instrumento», texto en modo claro |
| `--ue-ink-deep` | `#0b1730` | Fondo noche, texto sobre ámbar |
| `--ue-ink-soft` | `#243a68` | Hover sobre tinta |
| `--ue-ink-line` | `#2e4472` | Líneas sobre tinta |
| `--ue-on-ink` | `#eef2fa` | Texto sobre tinta |
| `--ue-on-ink-muted` | `#b4c0d9` | Texto secundario sobre tinta |
| `--ue-amber` | `#ffb627` | **Único acento** del portal (botón principal, elemento elegido en noche, subrayado de pestaña activa) |
| `--ue-amber-press` | `#f0a00a` | Ámbar al pasar el mouse o presionar |

### 5.2 Tokens que cambian con el modo

| Token | Claro | Noche | Alto contraste |
|---|---|---|---|
| `--ue-bg` (fondo) | `#f1f3f6` | `#0b1730` | `#000000` |
| `--ue-surface` (tarjeta) | `#ffffff` | `#14264b` | `#000000` |
| `--ue-surface-2` | `#e6eaf1` | `#1c3260` | `#000000` |
| `--ue-fg` (texto) | `#14264b` | `#eef2fa` | `#ffff00` |
| `--ue-muted` (texto secundario) | `#3b4a66` | `#b4c0d9` | `#ffff00` |
| `--ue-line` (filetes) | `#cbd2de` | `#2e4472` | `#ffffff` |
| `--ue-control-line` (bordes de controles, ≥ 3:1) | `#66758f` | `#8f9bb3` | `#ffffff` |
| `--ue-link` | `#1b4fa8` | `#8cc0ff` | `#00ffff` |
| `--ue-accent-text` (ámbar legible como texto) | `#8a5300` | `#ffb627` | `#ffff00` |
| `--ue-flare` (números destacados, alertas) | `#c2410c` | `#ffb627` | `#ffff00` |
| `--ue-ok` / `--ue-ok-bg` | `#0c7561` / `#e3f4ee` | `#6dd5b9` / `rgba(61,187,155,.16)` | `#00ff00` / `#000` |
| `--ue-err` / `--ue-err-bg` | `#b3261e` / `#fbe6e4` | `#ef8f86` / `rgba(229,100,90,.16)` | `#ff8080` / `#000` |
| `--ue-wash` (fondo de aviso) | `#fff3d6` | `rgba(255,182,39,.14)` | `#000000` |
| `--ue-focus` (aro de foco) | `#1b4fa8` | `#ffffff` | `#ffffff` |
| `--ue-primary-bg` / `-fg` (botón principal) | `#ffb627` / `#0b1730` | igual | `#00ffff` / `#000000` |
| `--ue-selected-bg` / `-fg` (opción elegida) | `#14264b` / `#eef2fa` | `#ffb627` / `#0b1730` | `#00ffff` / `#000000` |
| `--ue-bar-bg` / `-fg` / `-fg-muted` / `-line` | `#14264b` / `#eef2fa` / `#b4c0d9` / `#3a5285` | igual | `#000` / `#ff0` / `#ff0` / `#fff` |

Otros: `--ue-font-display`, `--ue-font-ui`, `--ue-radius: 10px`, `--ue-star` (estrellas de fondo, solo en noche).

### 5.3 Reglas de uso del color
- **Un solo acento: ámbar.** No introducir violetas, cianes, rosas ni azules saturados como acento. Verde = acierto/éxito; rojo = error/peligro (y el punto «en vivo», `#b3261e`).
- **La barra superior es azul tinta en claro y en noche** (negra con borde blanco en alto contraste).
- Contrastes mínimos: texto y enlaces ≥ 4,5:1; bordes de controles e íconos con significado ≥ 3:1. Los valores de la tabla ya cumplen; si se agrega un color, verificarlo.
- El ámbar **no** se usa como color de texto sobre papel: para eso está `--ue-accent-text` (`#8a5300`) o `#7a4800`.
- Series de gráficos (de Misión Helios): claro `#0f8b8d #6c4ab6 #c2385a #7a8b1f #3c74b8`; noche `#4fd1d3 #b79cf0 #f08aa5 #c3d26a #8ab4ea`; alto contraste `#00ffff #ff80ff #ff8080 #00ff00 #ffffff`. Nunca distinguir series solo por color: sumar forma, trazo o rótulo.
- Fondo estrellado decorativo: solo en modo noche y con la clase `ue-deco` para que desaparezca en alto contraste.

---

## 6. Tipografía y escala

- **Títulos (h1–h4, marca, números grandes):** Fraunces, peso 600–650, `letter-spacing: -0.005em`, `line-height: 1.12–1.15`, `text-wrap: balance`.
- **Texto e interfaz:** Atkinson Hyperlegible (diseñada para baja visión), 400 y 700. Tamaño base **17 px** (`1.0625rem`), `line-height: 1.55`; en apps pensadas para baja visión, 18 px.
- **Cifras:** Fraunces con `font-variant-numeric: lining-nums tabular-nums`.
- Pila de respaldo: `"Fraunces", "Iowan Old Style", Georgia, serif` y `"Atkinson Hyperlegible", system-ui, -apple-system, "Segoe UI", Roboto, sans-serif`.
- Las fuentes son **autoalojadas** (`ue/fonts/`); no usar Google Fonts ni otro CDN de fuentes.
- Escala (Misión Helios):
  - `--step--1: 0.875rem` (notas, etiquetas)
  - `--step-0: 1.0625rem` (texto)
  - `--step-1: 1.25rem`
  - `--step-2: 1.5rem`
  - `--step-3: clamp(1.75rem, 5vw, 2.25rem)` (h1 de vista)
  - `--step-4: clamp(2.1rem, 7vw, 3.25rem)` (h1 grande)
  - Portada de app (hero): `clamp(2.35rem, 9vw, 4.6rem)`, peso 650, `line-height: 1.02`.
- Párrafos: `max-width: 62ch`, `text-wrap: pretty`. Enlaces subrayados con `text-underline-offset: 0.18em`.
- Títulos en **mayúscula inicial solamente** («Simulador de fases lunares», no «Simulador De Fases Lunares»). Sin texto en mayúsculas sostenidas salvo rótulos cortos con `letter-spacing: .06em`.

---

## 7. Barra superior, botón Inicio, marca y botones de modo

- **Barra:** `position: sticky; top: 0`, fondo `--ue-bar-bg`, borde inferior `1px solid --ue-bar-line`, alto mínimo ≈ 3,5–3,6 rem, `padding-top: env(safe-area-inset-top)`. Sin sombras ni desenfoques (`ue.css` los anula).
- Orden de izquierda a derecha: **Inicio** (casa) → **marca** (ícono + nombre + subtítulo ámbar) → [pestañas en escritorio] → **herramientas** (Instalar si corresponde, idioma, botones de modo).
- **Botón Inicio** `.ue-home`: 40 × 40 px, radio 10 px, fondo `rgba(255,255,255,.06)`, borde `--ue-bar-line`; hover `--ue-ink-soft` con borde ámbar; `aria-label="Volver al inicio del portal"`. Ícono de casa (SVG de la plantilla).
- **Marca de app:** ícono SVG propio de 2 rem (ámbar `#ffb627` sobre tinta), nombre en Fraunces 650 ≈ 1.15–1.2 rem, subtítulo (`brand-tag`) en Atkinson 700 ≈ .78 rem color ámbar. Por debajo de 560 px se oculta el subtítulo; por debajo de 440 px se achica el nombre; nada se corta en dos líneas (`white-space: nowrap; text-overflow: ellipsis`).
- **Marca del portal** (páginas sueltas y portada): bloque `.ue-brand` con logo EDyTIC + separador vertical + «Astronomía para todos» / «DGES - EDyTIC».
- **Botones de modo:** contenedor vacío `<div data-ue-tools class="ue-tools-compact"></div>`; `ue.js` los dibuja. No crear botones de tema propios.
- **Selector de idioma:** `<select>` sobre la barra (Sombras sonoras) o menú con banderas SVG (Misión Helios). Alto ≥ 40 px, radio 10 px, mismo estilo que `.ue-tool`. En pantallas angostas muestra solo el ícono de globo.
- **Navegación por secciones (apps con 3–6 vistas):** barra de pestañas **fija abajo en celular** (íconos lineales de 24–26 px + rótulo de 13 px, pestaña activa en blanco con filete superior ámbar de 3 px) que **pasa a la barra superior en escritorio** (≥ 56 rem, filete inferior ámbar). Activa con `aria-current="page"`. Con pocas vistas secundarias, alcanza un pie con enlaces (`.foot-nav`).
- Rutas por hash: `#/`, `#/seccion`, `#/seccion/<id>`. Al cambiar de vista: ocultar las demás con `hidden`, subir al principio, mover el foco al `h1` de la vista (con `tabindex="-1"`) y actualizar `document.title` con el nombre de la sección.

---

## 8. Componentes de interfaz

Todos los colores salen de variables `--ue-*`. Tamaño táctil mínimo **44 × 44 px** (los botones principales miden 2,75–2,9 rem de alto).

| Componente | Especificación |
|---|---|
| `.btn` | `inline-flex`, `gap .5rem`, `min-height 2.75–2.9rem`, `padding .55rem 1.2rem`, radio 8–10 px, borde 2 px transparente, Atkinson 700, `touch-action: manipulation`. Deshabilitado: `opacity .45–.5; cursor: not-allowed`. |
| `.btn-primary` | Fondo `--ue-primary-bg` (ámbar), texto `--ue-primary-fg` (tinta profunda); hover `--ue-amber-press`. **Uno solo por pantalla o bloque.** |
| `.btn-secondary` | Fondo `--ue-surface`, texto `--ue-fg`, borde `--ue-control-line`; hover: borde `--ue-fg`. Sobre tinta: borde `--ue-on-ink-muted`, texto `--ue-on-ink`. |
| `.btn-quiet` | Borde `--rule-strong`, alto 2,5 rem: deshacer, borrar marcas. |
| `.btn-danger` | Borde y texto `--ue-err`. Siempre con diálogo de confirmación. |
| `.btn-small` / `.btn-block` | 2,25–2,4 rem / ancho completo, 1,15 rem, alto 3,4 rem (acción principal en celular). |
| `.link-btn` | Botón con aspecto de enlace (subrayado, 700). |
| Campos `.field`, `input`, `select` | Alto ≥ 2,75 rem, fondo `--ue-surface`, borde 2 px `--ue-control-line`, radio 8 px; etiqueta visible arriba en 700. Foco: aro 3 px `--ue-focus`. |
| Casillas `.check` | Casilla de 1,5 rem (24 px, WCAG 2.5.8), `accent-color` ámbar, fila ≥ 44 px. |
| Segmentado `.seg` | Grupo de botones con `aria-pressed` o radios ocultos + `<span>`; borde 2 px; elegido = `--ue-selected-bg/-fg` (tinta en claro, ámbar en noche, cian en alto contraste). Dentro de `fieldset` con `legend` visible. |
| Plegable `.fold` | `<details>` con borde 1 px `--ue-line`, radio 10 px, fondo `--ue-surface`; `summary` 700, ≥ 44 px. Para ajustes avanzados y textos largos (menos elementos por pantalla). |
| Aviso `.callout` | Filete izquierdo 5 px `--ue-flare`, fondo `--ue-wash`, radio `0 10px 10px 0`, 700. Variante `.callout-calm` en verde (`--ue-ok`/`--ue-ok-bg`). En Helios, filete ámbar de 4 px. |
| Aviso de sistema `.banner` | Franja arriba del todo (actualización, sin conexión): fondo `--ue-wash` o ámbar, texto 700, botón chico. `role="status"`. |
| Nota `.note` | `.95rem`, color `--ue-muted`. |
| Tarjeta / hoja `.sheet`, `.note-box` | Fondo `--ue-surface`, borde 1 px `--ue-line`, radio 10–12 px, `padding 1–1.1rem`. Sin sombras fuertes. |
| Cifras `.tally`, `.stats` | Rejilla de 3 columnas entre filetes de 2 px `--edge`, rótulo chico 700 `--ue-muted` y valor en Fraunces 2–2,3 rem. |
| Resultado destacado | Fraunces 3,6 rem, 650, tabular. |
| Lista de ítems `.ev` | Fila con ícono (2,1 rem), título 700, fecha y meta en `--ue-muted`; borde 1 px; hover borde `--ue-control-line`. |
| Insignia `.badge` | Píldora `.78rem` 700, fondo ámbar, texto tinta; «en vivo» fondo `#b3261e` texto blanco. |
| Chips `.chip` | Accesos rápidos (ciudades, filtros): borde, radio 999 px, hover `--ue-surface-2`. |
| Tabla | `.table-wrap` con `overflow-x: auto`, borde 1 px, radio 12 px; encabezados `th[scope]` en `--sunk`; cifras alineadas a la derecha y tabulares. |
| Diálogo | `<dialog>` nativo con `showModal()`: radio 16 px, `width: min(100% - 1.5rem, 30rem)`, fondo `--ue-surface`, fondo detrás `rgba(11,23,48,.62)`; cabecera con título (Fraunces 1,5 rem) y botón cerrar 44 px con `aria-label`; acciones en rejilla (2 columnas en escritorio). Al cerrar, el foco vuelve al elemento que lo abrió. Cierra con Esc y con clic en el fondo. |
| Avisos breves (toasts) | Contenedor `#toasts` `role="status" aria-live="polite"`, abajo al centro (encima de la barra de pestañas); fondo tinta, texto blanco 700, filete izquierdo 5 px (ámbar = info, `#35d0a5` = ok, `#ff6b5e` = error); máximo 3; desaparecen a los ~4 s. |
| Pasos `.steps` | Lista numerada con el número en Fraunces 2,6 rem color `--ue-flare`; 4 columnas en escritorio. Solo para secuencias reales. |
| Bloques de portada | `.hero.on-ink` (fondo tinta, título enorme, `lead` en `--on-ink-muted`, dos botones: principal y secundario) y `.band` (`padding-block: clamp(2.25rem, 6vw, 4.5rem)`), alternando papel y tinta. |
| Gamificación (si aplica) | Medallas circulares con aro bronce `#b8692e`, plata `#8c99ab`, oro `#d99a06`; bloqueadas en gris con borde punteado en alto contraste; barra de progreso ámbar→flare (`.meter`, con `.ue-fill`/`.ue-track`). Festejo con animación corta (`medal-pop`, 0,7 s) que respeta «reducir movimiento». |

Anchos de contenido: `.wrap { width: min(100% - 2rem, 70rem) }` y `.wrap-narrow { width: min(100% - 2rem, 40–46rem) }`. Punto de quiebre principal: **56 rem** (escritorio); secundarios 30 rem, 520 px, 560 px, 640 px.

---

## 9. Alto contraste

Esquema obligatorio (el de Eclipse sonoro 2027): **fondo negro, texto amarillo `#ffff00`, bordes blancos de 2 px, enlaces y elementos activos o elegidos en cian `#00ffff` con texto negro, acierto `#00ff00` con borde sólido de 3 px, error `#ff8080` con borde discontinuo de 3 px, foco blanco de 3 px.** Sin sombras, degradados ni transparencias. Las fotos, videos, lienzos y SVG ilustrativos no se recolorean.

En páginas **sin** `data-ue-native`, `ue.css` lo aplica a todo; la página solo marca excepciones con estas clases:

| Clase | Efecto en alto contraste |
|---|---|
| `ue-keep` | No se toca (marca de la app, dibujos con colores propios). |
| `ue-deco` | Se oculta (estrellas, nebulosas, brillos). |
| `ue-ok` / `ue-err` | Borde verde sólido / rojo discontinuo de 3 px: el resultado no depende solo del color. |
| `ue-fill` / `ue-track` | Relleno amarillo / pista con borde blanco (barras de progreso y medidores). |
| `ue-on` | Elemento activo en cian (además de `aria-pressed`, `aria-selected`, `aria-current`, `aria-checked`, que ya se pintan solos). |
| `ue-ondark` | (modo claro, Tailwind) el bloque es oscuro: conserva textos claros. |
| `ue-sr` | Texto solo para lectores de pantalla. |
| `ue-wide-only` | Se oculta en pantallas < 768 px. |

En alto contraste además: las imágenes reales del Sol o la Luna se sustituyen por discos lisos negros con borde blanco; los íconos SVG que usan `currentColor` toman amarillo (cian dentro de enlaces). Un elemento deshabilitado lleva borde discontinuo.

Para Windows con colores forzados: `@media (forced-colors: active)` con `Highlight`/`HighlightText`/`CanvasText` en los elementos elegidos.

---

## 10. Accesibilidad (WCAG 2.2, nivel AA) — requisitos

### 10.1 Obligatorios en todo producto
1. Navegación completa con teclado; orden de tabulación lógico; sin trampas de foco.
2. Foco **siempre visible**: aro de 3 px (`--ue-focus`; ámbar `#ffc85a` sobre tinta) con `outline-offset` 2–3 px. Nunca `outline: none` sin reemplazo.
3. El foco no queda tapado por barras fijas (2.4.11): `scroll-padding-top` igual al alto de la barra; en páginas sueltas lo resuelve el script `a11y-general`.
4. Objetivos táctiles ≥ 24 × 24 px (2.5.8); en la práctica, 44 px.
5. Contrastes de la sección 5 en los **tres** modos.
6. Ningún dato solo por color: estados con texto, ícono, `aria-pressed`/`aria-current`, borde o trazo.
7. `prefers-reduced-motion: reduce` → animaciones y transiciones a 0,001 ms; desplazamiento sin suavizado. Animaciones infinitas limitadas a 3 ciclos (2.2.2), salvo indicadores de carga.
8. Reflujo a 320 px y zoom de 400 % sin desplazamiento horizontal (1.4.10). En pantallas de menos de 520 px de alto, barras que dejan de ser fijas.
9. Mensajes de estado anunciados (4.1.3): región `role="status" aria-live="polite"` para cambios de resultado, fase, guardado, errores.
10. Imágenes con `alt` significativo o `alt=""` si son decorativas; SVG decorativos con `aria-hidden="true" focusable="false"`; figuras informativas con `role="img"` y `aria-label`, o con la información repetida en texto.
11. Idioma correcto: `<html lang>` actualizado al cambiar de idioma; frases en otro idioma con `lang` propio (títulos de referencias, atribuciones en inglés).
12. Encabezados jerárquicos, un `h1` por vista, regiones con `aria-labelledby`.
13. Interacciones sobre imágenes o lienzos (marcar, apuntar) también con teclado: flechas para mover un cursor (paso 1 %, con Mayúscula 5 %) y Enter/Espacio para marcar (patrón `data-a11y-puntero` / `role="application"`).
14. Enlaces que abren otra pestaña: `target="_blank" rel="noopener"` + aviso oculto «(se abre en una pestaña nueva)».
15. Campos con etiqueta visible, `aria-describedby` para ayudas y `aria-invalid` + mensaje en texto ante errores.
16. Diálogos nativos (`<dialog>`) con título asociado (`aria-labelledby`).
17. Título de la pestaña que nombra la sección abierta (2.4.2).

### 10.2 Declaración visible
Última franja de cada página: `Accesibilidad: cumple pautas WCAG 2.2, nivel AA. <Mes> de <año>.` (mes con mayúscula inicial, el de la última verificación). Estilo de la franja: fondo `#0b1730`, texto `#cdd6e8`, 14 px, centrada, borde superior `#1c3260` (clase `.a11y-declaracion`). Se traduce con el resto de los textos.

### 10.3 Script `a11y-general` (páginas sueltas y Tailwind)
Las páginas de `ec/` y la portada incluyen un `<script id="a11y-general">` (copiarlo de `index.html`) que: limita animaciones infinitas a 3 ciclos; da `tabindex="0"` y `role="button"` a elementos con `onclick` que no son botones; pone título a `iframe` sin título; activa con Enter/Espacio; crea la mira por teclado para `[data-a11y-puntero]`; evita que el foco quede debajo de barras fijas; y agrega `aria-live` a los contenedores de resultado conocidos. En apps nuevas (tipo A) es preferible resolver todo eso en el propio código.

### 10.4 Verificación
- axe-core con reglas WCAG 2.0, 2.1 y 2.2, niveles A y AA, en **cada vista** y en **los tres modos**: cero infracciones.
- Revisión a 320 px de ancho, zoom 400 %, solo teclado, «reducir movimiento» activado.
- Dejar escrito lo que falta probar (lector de pantalla real: NVDA, TalkBack, VoiceOver; teléfonos antiguos). Las herramientas automáticas no reemplazan esa prueba.

---

## 11. Idiomas

- **Seis idiomas embebidos**, sin traductor del navegador ni servicios externos: español (`es-UY`, idioma inicial y de respaldo), inglés (`en-US`), portugués (`pt-BR`), francés (`fr-FR`), italiano (`it-IT`) y alemán (`de-DE`).
- Archivo único de textos `js/strings.js`:

```js
/* Textos en seis idiomas (embebidos). Para editar un texto, buscar su clave dentro del idioma. */
var LANGS = [
  { code: 'es', tag: 'es-UY', label: 'Español' },
  { code: 'en', tag: 'en-US', label: 'English' },
  { code: 'pt', tag: 'pt-BR', label: 'Português' },
  { code: 'fr', tag: 'fr-FR', label: 'Français' },
  { code: 'it', tag: 'it-IT', label: 'Italiano' },
  { code: 'de', tag: 'de-DE', label: 'Deutsch' }
];
var STRINGS = {
  "es": { "doc_title": "…", "app_name": "…", "app_tag": "…", "skip": "Saltar al contenido",
          "home_aria": "Volver al inicio del portal", "lang_label": "Idioma",
          "update_msg": "Hay una versión nueva de la app.", "update_btn": "Actualizar",
          "offline_msg": "Sin conexión. …", "ready_offline": "La app quedó lista para usarse sin conexión.",
          "a11y_decl": "Accesibilidad: cumple pautas WCAG 2.2, nivel AA. Noviembre de 2026.",
          "about_version": "Versión {v}", "item_one": "{n} elemento", "item_other": "{n} elementos" /* … */ },
  "en": { /* mismas claves */ }, "pt": {}, "fr": {}, "it": {}, "de": {}
};
```

- Marcado en el HTML: `data-i18n="clave"` (texto), `data-i18n-html="clave"` (con enlaces o negritas), `data-i18n-attr="aria-label:clave;title:clave2"` (atributos).
- Funciones mínimas: `t(clave, {param})` con respaldo en español y luego en la clave; `tn(clave, n)` con `Intl.PluralRules` (`clave_one` / `clave_other`); `applyI18n()`; `setLang(code, persist)` que actualiza `document.documentElement.lang` (eso traduce también los botones de `ue.js` y la licencia) y `document.title`.
- Detección: idioma guardado → idiomas del navegador → español. (Eclipse sonoro abre siempre en español; es aceptable si el público es local.)
- Si el idioma guardado no es español, ocultar `header`/`main` hasta traducir (clase `i18n-wait`, límite de 3 s) para que la página no «salte».
- Fechas, horas y números con `Intl.DateTimeFormat` / `Intl.NumberFormat` según la etiqueta del idioma.
- Nombres institucionales (DGES, EDyTIC, ANEP, Uruguay Educa) y títulos de referencias bibliográficas **no se traducen**.

---

## 12. PWA

Todo producto con más de una vista o que convenga usar en el aula o al aire libre se publica como **PWA instalable que funciona sin conexión**.

### 12.1 `manifest.webmanifest`
```json
{
  "name": "Nombre completo — subtítulo",
  "short_name": "Nombre corto",
  "description": "Qué permite hacer.",
  "lang": "es-UY",
  "id": "./", "start_url": "./", "scope": "./",
  "display": "standalone",
  "orientation": "any",
  "background_color": "#14264b",
  "theme_color": "#14264b",
  "categories": ["education", "science"],
  "icons": [
    { "src": "icons/icon-192.png", "sizes": "192x192", "type": "image/png", "purpose": "any" },
    { "src": "icons/icon-512.png", "sizes": "512x512", "type": "image/png", "purpose": "any" },
    { "src": "icons/maskable-192.png", "sizes": "192x192", "type": "image/png", "purpose": "maskable" },
    { "src": "icons/maskable-512.png", "sizes": "512x512", "type": "image/png", "purpose": "maskable" }
  ]
}
```
Íconos: `favicon-48.png`, `apple-touch-icon.png` (180 px), 192, 512 y versiones *maskable* (motivo dentro del 80 % central) sobre fondo tinta `#14264b` con el motivo en ámbar. `background_color` oscuro para que la barra del sistema en Android no quede clara.

### 12.2 `sw.js` (patrón de Sombras sonoras)
```js
/* Service worker: guarda la app para que funcione sin conexión.
   Al cambiar cualquier archivo, subir VERSION: así se instala la versión nueva y aparece el aviso «Actualizar». */
const VERSION = 'prefijo-1.0.0';
const SHELL = ['./', 'index.html', 'manifest.webmanifest', 'css/app.css', 'js/strings.js', 'js/app.js',
               'icons/icon-192.png', 'icons/favicon-48.png', 'icons/apple-touch-icon.png'];
// Archivos compartidos del portal y fotos que pueden faltar: se guardan si están, sin impedir la instalación
const OPTIONAL = ['../ue/ue.css', '../ue/ue.js', '../ue/ue-licencia.js',
  '../ue/fonts/fraunces-latin-wght-normal.woff2',
  '../ue/fonts/atkinson-hyperlegible-latin-400-normal.woff2',
  '../ue/fonts/atkinson-hyperlegible-latin-700-normal.woff2'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(VERSION).then(c =>
    c.addAll(SHELL.map(u => new Request(u, { cache: 'reload' })))
     .then(() => Promise.all(OPTIONAL.map(u => c.add(new Request(u, { cache: 'reload' })).catch(() => {}))))));
  // Sin skipWaiting(): la versión nueva espera a que la persona toque «Actualizar».
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(k => Promise.all(k.filter(x => x.startsWith('prefijo-') && x !== VERSION).map(x => caches.delete(x))))
    .then(() => self.clients.claim()));
});
self.addEventListener('message', e => { if (e.data && e.data.type === 'SKIP_WAITING') self.skipWaiting(); });
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  if (new URL(req.url).origin !== location.origin) return;   // datos e imágenes externas (NASA, etc.) siempre a la red
  e.respondWith(caches.match(req, { ignoreSearch: req.mode === 'navigate' }).then(hit => hit || fetch(req).then(res => {
    if (res.ok) { const copy = res.clone(); caches.open(VERSION).then(c => c.put(req, copy)); }
    return res;
  }).catch(() => req.mode === 'navigate' ? caches.match('index.html') : Response.error())));
});
```
- Prefijo de caché propio de cada app (`helios-`, `sombras-`…), para no borrar cachés de otras.
- Las imágenes o datos de terceros **nunca** se guardan en caché.
- Alternativa de Misión Helios: `tools/stamp_sw.js` (Node) calcula la versión con un hash de todos los archivos y escribe la lista; se ejecuta antes de cada publicación.
- Si los recursos se piden con `?v=N` (Eclipse), el número debe coincidir en `index.html` y en `SHELL`.

### 12.3 Registro, actualización, instalación, sin conexión (en `app.js`)
- Registrar `sw.js` solo si existe `serviceWorker` y el protocolo no es `file:`.
- Si hay un trabajador en espera → mostrar `#update-bar` («Hay una versión nueva de la app.» + botón **Actualizar**) → `postMessage({type:'SKIP_WAITING'})` → recargar en `controllerchange` (no recargar en la primera instalación).
- Primera instalación completa → aviso breve «La app quedó lista para usarse sin conexión.».
- Botón **Instalar** oculto hasta `beforeinstallprompt`; se vuelve a ocultar con `appinstalled`. También en «Acerca de».
- Franja «Sin conexión…» con `online`/`offline` cuando la app necesita internet para algo (imágenes, datos en vivo), explicando qué sigue funcionando.
- Mantener pantalla encendida (Wake Lock) en experiencias en vivo, si el navegador lo permite.

---

## 13. Almacenamiento local y privacidad

- Todo queda **en el dispositivo** (`localStorage`). No hay cuentas, registro ni servidor de la app.
- Claves con prefijo propio: `sombras.lang`, `helios.data.v1`… El modo visual usa **solo** las claves comunes `ue.theme` y `ue.hc` (las maneja `ue.js`; no escribirlas desde la app).
- Envolver cada lectura/escritura en `try/catch` (modo privado): si falla, la app sigue en memoria.
- Datos versionados (`{ v: 1, state }`) para poder migrar.
- Ubicación: solo si la persona toca «Usar mi ubicación»; siempre con alternativa (lista de ciudades); se usa en el dispositivo y, si se guarda, redondeada a ≈ 1 km.
- Exportar/importar datos en CSV cuando tenga sentido para docentes.
- Texto de privacidad (en «Acerca de»): qué se guarda, dónde, que nadie lo recibe y cuáles son las únicas conexiones externas.
- Material reservado a docentes (p. ej. códigos de un álbum): archivo cifrado (AES-GCM, clave PBKDF2-SHA-256 desde un PIN de 8 cifras) que se descifra en el navegador; ver el diálogo «Códigos para docentes» de `index.html`.

---

## 14. Pie: accesibilidad, licencia y estadísticas

Orden al final de cada página:
1. (opcional) navegación secundaria del pie.
2. `<p class="a11y-declaracion">…</p>` — declaración de accesibilidad.
3. Línea de licencia CC BY-SA 4.0 — **la agrega `ue-licencia.js` sola** debajo de la declaración. Si la página necesita ubicarla en otro lugar (p. ej. dentro de `<main>` para que no quede bajo una barra fija), poner `<div data-ue-license></div>` donde corresponda.
4. (Opcional) estadísticas de uso anónimas, sin cookies ni datos personales, cargadas con `async` para no frenar la página y sin contar en `localhost` ni con `?test`. El portal original usa GoatCounter; esta guía **no incluye ninguna cuenta**: si se quieren estadísticas, cada equipo crea la suya y lo declara en la sección de privacidad. Si no, no se agrega nada.
- La portada además inserta un pie institucional («Portal Uruguay Educa (ANEP-DGES-EDyTIC) — Contenidistas de Astronomía 2026. Herramienta educativa interactiva de uso libre desarrollada con asistencia de IA.») por `fetch`, con un enlace de respaldo si no carga. Las apps no lo necesitan.
- Licencia: contenidos propios CC BY-SA 4.0 (política de Uruguay Educa); imágenes de terceros conservan su licencia, indicada en Créditos. Código de terceros con su licencia incluida (p. ej. Astronomy Engine, MIT).

---

## 15. «Acerca de», nota ética sobre IA y créditos

Toda app tiene una vista **Acerca de** con, en este orden (secciones separadas por filetes):
1. **Qué es** y **para qué sirve** (propósito didáctico, para quién).
2. **Datos de identidad** (lista `dl.kv`): sitio web, institución (`DGES - EDyTIC - Contenidistas de Astronomía 2026`), contacto (`mailto:` con asunto). En Helios se editan en `js/config.js` (`ABOUT`); un campo vacío se muestra «Por completar por el equipo».
3. **Nota ética sobre el uso de inteligencia artificial** — bloque destacado sobre tinta (`.ai-note`: fondo `--ue-ink`, texto claro, radio 14 px), con este contenido (texto de Misión Helios, reutilizar):
   - Entrada: «Este proyecto se hizo con la asistencia de herramientas de inteligencia artificial (IA), que participaron como coautoras y como soporte técnico. Queremos decirlo de forma clara.»
   - **Qué hizo la IA:** ayudó a redactar textos y a traducirlos a seis idiomas; ayudó a escribir y probar el código; propuso opciones de diseño y de organización de la interfaz.
   - **Qué hicieron las personas:** definieron la idea, el objetivo y el enfoque didáctico; revisaron y aprobaron todos los textos y el comportamiento; deciden qué se publica y asumen la responsabilidad.
   - Cierre: «La IA no tomó decisiones por su cuenta. Ante cualquier error o algo que no se entienda, la responsabilidad es del equipo humano y agradecemos que se nos avise.»
4. **Datos y fuentes** (origen de cada dato, licencia, si hay datos simulados se rotulan como tales).
5. **Imágenes y créditos** (autor, fuente, licencia, enlace a Wikimedia Commons o NASA).
6. **Privacidad de los datos**.
7. **Instalar la app** (explicación + botón).
8. Línea final de versión: «Versión X.Y (2026)».

Referencias bibliográficas en **APA 7**, con sangría francesa (`padding-left: 2em; text-indent: -2em`) y títulos en su idioma original con `lang`.

---

## 16. Estilo de redacción

- Español de Uruguay, claro y breve, sin jerga técnica innecesaria. Público: estudiantes de Media, docentes y público general, incluidas personas ciegas y con baja visión.
- Instrucciones de interfaz en **infinitivo o impersonal** («Elegir un lugar para ver…», «Tocar "Usar mi ubicación"»). En módulos para estudiantes se admite el tuteo («Descubre», «Explora»). Los textos dirigidos a docentes van de **usted** («Comparta el enlace…», «Escriba el PIN…»).
- Botones con verbo y resultado concreto: «Iniciar la experiencia», «Descargar códigos para docentes (PDF)», «Escuchar los eclipses».
- Comillas latinas « », coma decimal (4,5:1), «N.º», horas en 24 h, fechas «6 de febrero de 2027».
- Títulos con mayúscula solo inicial. Sin signos de exclamación en exceso ni mayúsculas sostenidas.
- Mensajes de error que dicen qué pasó y qué hacer («PIN incorrecto. Vuelva a intentarlo.», «No se pudo obtener la ubicación. Elegir una ciudad.»).
- Cada producto incluye un `LEEME.md` / `README.md` con: qué es, para quién, qué permite (tabla de secciones), accesibilidad (qué se verificó y qué falta), idiomas, permisos y datos, uso sin conexión, contacto, estructura de archivos, cómo publicar una versión nueva y un historial de versiones con lo que cambió y por qué.

---

## 17. Imágenes, íconos y banderas

- **Íconos lineales** tipo Lucide, SVG en línea, `viewBox="0 0 24 24"`, `stroke="currentColor"`, `stroke-width` 1,8–2, extremos redondeados, `aria-hidden="true" focusable="false"`. Se pueden reunir en un `<svg>` oculto con `<symbol id="i-…">` y usar con `<use href="#i-…"/>`. En apps nuevas se prefieren íconos lineales a emojis (los emojis quedan para las tarjetas de la portada).
- Ícono de marca de cada app: SVG propio sencillo, ámbar sobre tinta (Sol, eclipse, etc.).
- **Banderas en SVG propio** (no emojis: Windows no los muestra), 30 × 20, con `aria-hidden`; ver `mhp/js/flags.js`.
- Fotos: JPG o WebP optimizados (≈ 960 px de ancho para contenido, 256–320 px para cromos/retratos), de **dominio público o con licencia libre** (NASA, ESA, Wikimedia Commons), con crédito completo en «Acerca de». Se guardan en `img/` dentro de la app.
- Ilustraciones explicativas en SVG con clases que usan las variables del portal (`.d-sun { fill: var(--ue-amber) }`, `.d-txt { fill: var(--ue-fg) }`), para que cambien con el modo.
- Videos: MP4 + WebM, `poster`, sin reproducción automática con sonido; no descargarlos por adelantado con «ahorro de datos» o conexión lenta.

---

## 18. Alta del producto en la portada (`index.html`)

Agregar una tarjeta en la rejilla `#resources-grid` (las más nuevas, primero):

```html
<!-- Nombre - descripción breve (app en carpeta/) -->
<article data-category="simuladores" data-new-until="AAAA-MM-DD" class="resource-card relative group bg-slate-900/60 hover:bg-slate-900 border border-slate-800/80 rounded-2xl overflow-hidden transition-all duration-300 hover:scale-[1.02] hover:border-sky-500/30 flex flex-col justify-between">
  <span class="ribbon-new" hidden>Nuevo</span>
  <div class="p-6">
    <div class="flex items-center justify-between mb-4">
      <span class="px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider bg-amber-500/15 text-amber-400 rounded-md border border-amber-500/20">Laboratorio interactivo</span>
      <span class="card-emoji text-3xl" aria-hidden="true">☀️</span>
    </div>
    <h3 class="text-lg font-bold text-white mb-2 group-hover:text-sky-400 transition-colors">Nombre - Subtítulo</h3>
    <p class="text-xs text-slate-400 leading-relaxed">Qué permite hacer, en 2 a 4 frases. Cerrar con «Funciona sin conexión y en seis idiomas.» si corresponde.</p>
  </div>
  <div class="px-6 pb-6 pt-2">
    <a href="carpeta/index.html" class="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-slate-800 hover:bg-sky-500 hover:text-slate-950 text-white text-xs font-bold rounded-xl transition-all shadow-md group-hover:shadow-sky-500/5">
      <span>Verbo + objeto</span>
      <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M13 10V3L4 14h7v7l9-11h-7z"></path></svg>
    </a>
  </div>
</article>
```
- `data-category`: `simuladores` (🌌 Simuladores 3D), `modulos` (📖 Módulos educativos) o `evaluaciones` (🎮 Trivias y evaluaciones).
- `data-new-until`: la cinta verde diagonal «Nuevo» se muestra hasta ese día inclusive (hora local).
- Etiquetas usadas: «Experiencia accesible», «Laboratorio interactivo», «Simulador 3D», «Módulo interactivo», «Módulo de contenido», «Álbum de cromos».

---

## 19. Estructura de un producto nuevo

```
GithubUE/                      (raíz del portal)
├── ue/                        ← carpeta entregada con esta guía (no editar)
├── img/logo-edytic-marca.png  ← logo de la marca del portal (lo usan la barra automática y las páginas sueltas)
├── index.html                 ← sumar la tarjeta del producto
└── mi-producto/
    ├── index.html
    ├── manifest.webmanifest
    ├── sw.js
    ├── LEEME.md
    ├── css/app.css            ← solo variables --ue-* para los colores
    ├── js/strings.js          ← LANGS + STRINGS (6 idiomas)
    ├── js/app.js              ← idioma, rutas, vistas, PWA, lógica
    ├── js/…                   ← módulos de cálculo o de datos (opcional; worker.js para cálculos pesados)
    ├── icons/                 ← favicon-48, apple-touch-icon, icon-192/512, maskable-192/512
    └── img/                   ← fotos y dibujos propios
```

### 19.1 Esqueleto de `css/app.css` (tipo A)
```css
/* Mismo lenguaje visual que Misión Helios y el resto del portal: papel y tinta, acento ámbar,
   Fraunces para títulos y Atkinson Hyperlegible para texto. Los colores salen de ../ue/ue.css. */
*, *::before, *::after { box-sizing: border-box; }
html { -webkit-text-size-adjust: 100%; text-size-adjust: 100%; scroll-padding-top: 4.2rem; }
body { margin: 0; min-height: 100dvh; display: flex; flex-direction: column;
  background: var(--ue-bg); color: var(--ue-fg); font-family: var(--ue-font-ui);
  font-size: 1.0625rem; line-height: 1.55; -webkit-font-smoothing: antialiased; }
h1, h2, h3 { font-family: var(--ue-font-display); font-weight: 600; line-height: 1.15; margin: 0 0 .5em; text-wrap: balance; }
h1 { font-size: clamp(1.7rem, 6vw, 2.3rem); } h2 { font-size: 1.35rem; } h3 { font-size: 1.1rem; }
p { margin: 0 0 1em; } a { color: var(--ue-link); text-underline-offset: .18em; }
img, svg { max-width: 100%; } button, input, select { font: inherit; color: inherit; }
[hidden] { display: none !important; }
:focus { outline: none; }
:focus-visible { outline: 3px solid var(--ue-focus); outline-offset: 3px; border-radius: 4px; }
main:focus, h1:focus { outline: none; }
.wrap { width: min(100% - 2rem, 70rem); margin-inline: auto; }
.wrap-narrow { width: min(100% - 2rem, 40rem); margin-inline: auto; }
.skip { position: absolute; left: .5rem; top: -4rem; z-index: 100; background: var(--ue-amber); color: var(--ue-ink-deep); padding: .6rem 1rem; border-radius: 8px; font-weight: 700; text-decoration: none; }
.skip:focus { top: .5rem; }
.appbar { position: sticky; top: 0; z-index: 30; padding-top: env(safe-area-inset-top); }
.appbar-in { display: flex; align-items: center; gap: .6rem; min-height: 3.6rem; }
.brand { display: flex; align-items: center; gap: .55rem; margin-right: auto; min-width: 0; color: inherit; text-decoration: none; }
.brand svg { width: 2rem; height: 2rem; flex: none; }
.brand-txt { display: flex; flex-direction: column; line-height: 1.1; min-width: 0; overflow: hidden; }
.brand-name { font-family: var(--ue-font-display); font-weight: 650; font-size: 1.15rem; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.brand-tag { font-size: .78rem; font-weight: 700; color: var(--ue-amber); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.appbar-tools { display: flex; align-items: center; gap: .4rem; flex: none; }
.is-installed .ue-home { display: none; }
:root[data-ue-theme="hc"] .brand-name, :root[data-ue-theme="hc"] .brand-tag { color: #ffff00; }
:root[data-ue-theme="hc"]:not([data-ue-native]) body a.brand.ue-keep { text-decoration: none !important; }
main { flex: 1; padding: 1.5rem 0 2.5rem; }
.lead { font-size: 1.15rem; color: var(--ue-muted); }
.note { font-size: .95rem; color: var(--ue-muted); }
.btn { display: inline-flex; align-items: center; justify-content: center; gap: .5rem; min-height: 2.9rem; padding: .55rem 1.2rem; border-radius: 10px; border: 2px solid transparent; font-weight: 700; line-height: 1.15; text-decoration: none; cursor: pointer; touch-action: manipulation; }
.btn:disabled { opacity: .45; cursor: not-allowed; }
.btn-primary { background: var(--ue-primary-bg); color: var(--ue-primary-fg); }
.btn-primary:hover:not(:disabled) { background: var(--ue-amber-press); }
.btn-secondary { background: var(--ue-surface); color: var(--ue-fg); border-color: var(--ue-control-line); }
.btn-secondary:hover:not(:disabled) { border-color: var(--ue-fg); }
.btn-block { width: 100%; font-size: 1.15rem; min-height: 3.4rem; }
.btn-small { min-height: 2.4rem; padding: .3rem .8rem; }
.fold { margin-top: 1.4rem; border: 1px solid var(--ue-line); border-radius: 10px; background: var(--ue-surface); }
.fold > summary { cursor: pointer; padding: .8rem 1rem; font-weight: 700; min-height: 44px; }
.fold-body { padding: 0 1rem 1rem; }
.callout { padding: .8rem 1rem; border-left: 5px solid var(--ue-flare); background: var(--ue-wash); border-radius: 0 10px 10px 0; font-weight: 700; }
.check { display: flex; align-items: center; gap: .6rem; min-height: 44px; cursor: pointer; font-weight: 700; }
.check input { width: 1.5rem; height: 1.5rem; accent-color: var(--ue-amber); flex: none; }
.banner { display: flex; gap: .75rem; align-items: center; justify-content: center; flex-wrap: wrap; padding: .5rem 1rem; background: var(--ue-wash); color: var(--ue-fg); border-bottom: 1px solid var(--ue-line); }
.foot-nav { display: flex; flex-wrap: wrap; gap: .5rem 1.25rem; justify-content: center; padding: 1rem 0; }
.version { color: var(--ue-muted); font-size: .875rem; }
@media (forced-colors: active) { .btn, .fold { border: 1px solid CanvasText; } }
@media (prefers-reduced-motion: reduce) {
  *, *::before, *::after { animation-duration: .001ms !important; animation-iteration-count: 1 !important; transition-duration: .001ms !important; scroll-behavior: auto !important; }
}
```

### 19.2 Esqueleto de `js/app.js` (tipo A, ES2017 para teléfonos viejos)
```js
/* Nombre — aplicación. Rutas: #/  #/seccion  #/acerca */
(function () {
  'use strict';
  var APP = { version: '1.0', year: 2026 };
  var PREFIX = 'miapp.';
  var $ = function (id) { return document.getElementById(id); };
  var qsa = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var store = {
    get: function (k, d) { try { var v = localStorage.getItem(PREFIX + k); return v === null ? d : JSON.parse(v); } catch (e) { return d; } },
    set: function (k, v) { try { localStorage.setItem(PREFIX + k, JSON.stringify(v)); } catch (e) {} }
  };

  /* Idioma */
  var lang = 'es';
  function info() { for (var i = 0; i < LANGS.length; i++) if (LANGS[i].code === lang) return LANGS[i]; return LANGS[0]; }
  function t(k, p) { var s = (STRINGS[lang] && STRINGS[lang][k]) || STRINGS.es[k] || k;
    if (p) Object.keys(p).forEach(function (x) { s = s.split('{' + x + '}').join(p[x]); }); return s; }
  function tn(k, n, p) { var c = 'other'; try { c = new Intl.PluralRules(info().tag).select(n) === 'one' ? 'one' : 'other'; } catch (e) { c = n === 1 ? 'one' : 'other'; }
    p = p || {}; p.n = n; return t(k + '_' + c, p); }
  function applyI18n() {
    qsa('[data-i18n]').forEach(function (el) { el.textContent = t(el.getAttribute('data-i18n')); });
    qsa('[data-i18n-html]').forEach(function (el) { el.innerHTML = t(el.getAttribute('data-i18n-html')); });
    qsa('[data-i18n-attr]').forEach(function (el) { el.getAttribute('data-i18n-attr').split(';').forEach(function (pair) {
      var q = pair.split(':'); if (q[0] && q[1]) el.setAttribute(q[0].trim(), t(q[1].trim())); }); });
    document.title = t('doc_title');
    var v = $('about-version'); if (v) v.textContent = t('about_version', { v: APP.version }) + ' (' + APP.year + ')';
  }
  function setLang(code, persist) {
    lang = STRINGS[code] ? code : 'es';
    if (persist) store.set('lang', lang);
    document.documentElement.lang = info().tag;   // ue.js traduce sus botones al ver este cambio
    applyI18n(); $('lang-select').value = lang;
  }
  function detectLang() {
    var s = store.get('lang', null); if (s && STRINGS[s]) return s;
    var l = navigator.languages || [navigator.language || 'es'];
    for (var i = 0; i < l.length; i++) { var b = String(l[i]).toLowerCase().split('-')[0]; if (STRINGS[b]) return b; }
    return 'es';
  }

  /* Avisos para lector de pantalla */
  function announce(msg) { var el = $('live'); el.textContent = ''; setTimeout(function () { el.textContent = msg; }, 60); }

  /* Rutas */
  var ROUTES = ['inicio', 'acerca'];
  function onRoute() {
    var name = location.hash.replace(/^#\/?/, '').split('/')[0] || 'inicio';
    if (ROUTES.indexOf(name) < 0) name = 'inicio';
    qsa('.view').forEach(function (v) { v.hidden = v.getAttribute('data-view') !== name; });
    window.scrollTo(0, 0);
    var h = document.querySelector('[data-view="' + name + '"] h1');
    if (h) setTimeout(function () { h.focus({ preventScroll: true }); }, 30);
  }

  /* Modo visual: redibujar lo que dependa del modo */
  document.addEventListener('ue:theme', function (e) { /* e.detail.theme */ });

  /* PWA */
  function initSW() {
    if (!('serviceWorker' in navigator) || location.protocol === 'file:') return;
    var had = !!navigator.serviceWorker.controller, reloaded = false;
    navigator.serviceWorker.register('sw.js').then(function (reg) {
      function waiting(w) { $('update-bar').hidden = false; $('update-btn').onclick = function () { w.postMessage({ type: 'SKIP_WAITING' }); }; }
      if (reg.waiting && navigator.serviceWorker.controller) waiting(reg.waiting);
      reg.addEventListener('updatefound', function () { var nw = reg.installing;
        nw && nw.addEventListener('statechange', function () { if (nw.state === 'installed' && navigator.serviceWorker.controller) waiting(nw); }); });
    }).catch(function () {});
    navigator.serviceWorker.addEventListener('controllerchange', function () { if (had && !reloaded) { reloaded = true; location.reload(); } });
  }

  /* Arranque */
  var sel = $('lang-select');
  sel.innerHTML = LANGS.map(function (l) { return '<option value="' + l.code + '" lang="' + l.tag + '">' + l.label + '</option>'; }).join('');
  sel.addEventListener('change', function () { setLang(sel.value, true); announce(sel.options[sel.selectedIndex].text); });
  setLang(detectLang(), false);
  window.addEventListener('hashchange', onRoute);
  onRoute();
  initSW();
})();
```
- Código **ES2017** (sin `??`, `?.`, `**` ni expresiones `\p{…}`) para funcionar en Chrome 60+ y Safari 11+. Si se usan módulos ES (`type="module"`), como Misión Helios, se acepta perder esos navegadores.
- Sin frameworks ni dependencias de CDN en las apps PWA: todo el código, fuentes y textos dentro de la carpeta. Bibliotecas de cálculo se copian localmente con su licencia.
- Cálculos pesados en un Web Worker. Bucles de animación o audio a la frecuencia mínima necesaria (p. ej. 1 vez por segundo el panel, 10 veces por segundo el sonido) y en pausa cuando la pestaña está oculta.

---

## 20. Pruebas y lista de control antes de publicar

**Servir en local** (el service worker no funciona con `file://`): desde la raíz del portal, `python -m http.server 8123` y abrir `http://localhost:8123/mi-producto/`.

Lista de control:
- [ ] `ue.css` y `ue.js` enlazados con la ruta relativa correcta; `ue.js` sin `defer`.
- [ ] Botón Inicio lleva a la portada; se oculta con la app instalada.
- [ ] Botones de modo dibujados por `ue.js` (no propios); el modo se hereda desde la portada y hacia ella.
- [ ] Las tres apariencias revisadas en cada vista: claro, noche, alto contraste (negro/amarillo/blanco/cian).
- [ ] Un solo acento ámbar; verde y rojo solo para acierto/error.
- [ ] Fraunces en títulos, Atkinson Hyperlegible en texto, servidas desde `ue/fonts/`.
- [ ] Seis idiomas completos, mismas claves; `lang` y `document.title` cambian; nada queda en español al cambiar.
- [ ] Teclado completo, foco visible, «Saltar al contenido», anuncios `aria-live`.
- [ ] axe-core sin infracciones (WCAG 2.0/2.1/2.2 A y AA) en todas las vistas y modos.
- [ ] 320 px sin desplazamiento horizontal; zoom 400 %; «reducir movimiento».
- [ ] Manifiesto, íconos (incl. maskable), `theme-color` `#14264b`, instalación probada.
- [ ] `VERSION` de `sw.js` subida; aviso «Actualizar» funciona; uso sin conexión probado.
- [ ] Declaración de accesibilidad con mes y año; línea de licencia visible debajo.
- [ ] «Acerca de» con nota ética de IA, datos institucionales, privacidad, créditos y versión.
- [ ] Créditos y licencias de todas las imágenes y datos; datos simulados rotulados.
- [ ] Estadísticas: sin cuenta ajena; solo una cuenta propia declarada en Privacidad, o ninguna.
- [ ] Tarjeta agregada en la portada con categoría y cinta «Nuevo».
- [ ] `LEEME.md` con estructura, cómo publicar y historial de versiones.

---

## 21. Qué NO hacer

- No editar los archivos de `ue/` para un producto puntual (afectaría a todo el portal). Las excepciones se resuelven en la hoja propia o con las clases `ue-keep`, `ue-deco`, etc.
- No crear botones propios de modo claro/oscuro ni guardar el tema con otras claves.
- No usar otras tipografías, ni Google Fonts, ni íconos de fuentes externas en apps nuevas (algunas páginas viejas usan Font Awesome por CDN: no imitarlo).
- No usar violeta, cian, rosa o azul saturado como acento; no usar ámbar como color de texto sobre papel.
- No depender solo del color, del sonido o de la vista para transmitir información.
- No usar `outline: none` sin un foco alternativo; no tapar el foco con barras fijas.
- No usar emojis de banderas; no usar traductores automáticos del navegador.
- No guardar en caché del service worker datos o imágenes de terceros; no llamar a `skipWaiting()` sin que la persona toque «Actualizar».
- No pedir permisos (ubicación, sensores) sin una acción explícita y sin alternativa.
- No enviar datos de las personas a ningún servidor; no usar cookies.
- No publicar sin la declaración de accesibilidad, la licencia y la nota ética de IA.

---

### Anexo A. Referencias dentro del repositorio original

| Para ver… | Archivo |
|---|---|
| App modelo construida sobre `ue/` | `eclipses2100/index.html`, `css/app.css`, `js/app.js`, `sw.js` |
| Referencia visual (hoja de registro: papel, tinta, un solo elemento vistoso) | `mhp/index.html`, `mhp/css/app.css`, `mhp/js/*` |
| Alto contraste nativo y accesibilidad para personas ciegas | `eclipse/` y su `LEEME.md` (historial muy detallado) |
| Portada, tarjetas, filtros, cinta «Nuevo», diálogo con PIN | `index.html` |
| Página Tailwind con modo claro corregido | `ec/contlumv1.html`, `ec/luna001.html` |
| Guía de lectura paso a paso (pantallas, índice, lectura en voz alta, desafío final) | `ec/biia11to16version.html` |
| Álbum gamificado (códigos, cromos, confeti, estadísticas por evento) | `ec/asteruy/`, `album/` |
