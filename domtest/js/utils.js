/* Utilidades generales: C.I. uruguaya, edades, rezago, formatos. */
const U = {
  /**
   * Almacenamiento tolerante a fallos: si el navegador bloquea localStorage /
   * sessionStorage (modo privado, políticas institucionales, cuota llena),
   * se usa memoria y la aplicación sigue funcionando.
   */
  /**
   * ¿Es un celular o tableta (uso personal)? Las computadoras se tratan como posiblemente compartidas.
   * iPadOS se presenta como «Macintosh», por eso también se mira si tiene pantalla táctil.
   */
  /** Domicilio en una línea: «Ruta 8 km 24 · calles». Los registros anteriores solo tienen «domicilio» (texto libre). */
  domicilioTexto(r) {
    const ruta = String(r.domicilio_ruta || '').trim(), km = String(r.domicilio_km || '').trim();
    const enRuta = ruta && ruta !== 'Otra' ? `${ruta}${km ? ` km ${km}` : ''}` : '';
    return [enRuta, String(r.domicilio || '').trim()].filter(Boolean).join(' · ');
  },
  /**
   * Punto GPS del domicilio (6 decimales ≈ 10 cm) o null. Incluye enlaces de Google Maps (gratuitos, sin clave):
   * «ver» muestra el punto; «llegar» abre la navegación GPS hasta ese punto.
   */
  gps(r) {
    const la = parseFloat(String((r && r.domicilio_lat) || '').replace(',', '.')), lo = parseFloat(String((r && r.domicilio_lon) || '').replace(',', '.'));
    if (!(la < -30 && la > -35.2 && lo < -53 && lo > -58.6)) return null; // fuera de Uruguay o vacío
    const c = `${la.toFixed(6)},${lo.toFixed(6)}`;
    const origen = String(r.domicilio_origen || '');
    return {
      lat: la.toFixed(6), lon: lo.toFixed(6), texto: `${la.toFixed(6)}, ${lo.toFixed(6)}`, origen,
      aproximado: /aproximado/i.test(origen),
      ver: `https://www.google.com/maps/search/?api=1&query=${c}`,
      llegar: `https://www.google.com/maps/dir/?api=1&destination=${c}`,
    };
  },
  dispositivoPersonal() {
    const ua = navigator.userAgent || '';
    if (navigator.userAgentData && typeof navigator.userAgentData.mobile === 'boolean' && navigator.userAgentData.mobile) return true;
    if (/Android|iPhone|iPad|iPod|Mobile|Windows Phone/i.test(ua)) return true;
    return /Macintosh/.test(ua) && navigator.maxTouchPoints > 1;
  },
  store: (() => {
    const mem = { local: {}, session: {} };
    const area = (t) => { try { const a = t === 'session' ? window.sessionStorage : window.localStorage; const k = '__initium__'; a.setItem(k, '1'); a.removeItem(k); return a; } catch (e) { return null; } };
    return {
      get(k, t = 'local') { const a = area(t); try { return a ? a.getItem(k) : (k in mem[t] ? mem[t][k] : null); } catch (e) { return null; } },
      set(k, v, t = 'local') { const a = area(t); try { if (a) a.setItem(k, v); else mem[t][k] = String(v); return true; } catch (e) { mem[t][k] = String(v); return false; } },
      del(k, t = 'local') { const a = area(t); try { if (a) a.removeItem(k); } catch (e) { /* nada */ } delete mem[t][k]; },
      json(k, t = 'local') { try { return JSON.parse(this.get(k, t)); } catch (e) { return null; } },
    };
  })(),

  soloDigitos: (s) => String(s == null ? '' : s).replace(/\D/g, ''),

  /** Dígito verificador de la C.I. uruguaya (pesos 2-9-8-7-6-3-4). */
  ciDV(base) {
    const w = [2, 9, 8, 7, 6, 3, 4];
    const d = String(base).padStart(7, '0');
    let s = 0;
    for (let i = 0; i < 7; i++) s += Number(d[i]) * w[i];
    return (10 - (s % 10)) % 10;
  },

  /*
   * DOCUMENTOS. Tipos: «Cédula de identidad» (uruguaya, con dígito verificador) y
   * «Documento extranjero» (letras y números, sin verificador). La clave guardada es:
   *   cédula      → 8 dígitos            (51234561)
   *   extranjero  → «EXT» + alfanumérico (EXT30123456): nunca choca con una cédula
   */
  TIPO_CI: 'Cédula de identidad',
  TIPO_EXT: 'Documento extranjero',
  esExtranjero: (v) => /^\s*EXT/i.test(String(v == null ? '' : v)),
  alfanum: (s) => String(s == null ? '' : s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase().replace(/[^A-Z0-9]/g, ''),
  extNormal: (v) => { const a = U.alfanum(String(v).replace(/^\s*EXT/i, '')); return a ? 'EXT' + a : ''; },

  ciValida(ci) {
    if (U.esExtranjero(ci)) { const a = U.extNormal(ci).slice(3); return a.length >= 4 && a.length <= 20; }
    const d = U.soloDigitos(ci);
    if (d.length < 7 || d.length > 8) return false;
    return U.ciDV(d.slice(0, -1)) === Number(d.slice(-1));
  },

  /** Forma normalizada (clave primaria): 8 dígitos, sin puntos ni guion. */
  ciNormal(ci) {
    if (U.esExtranjero(ci)) return U.extNormal(ci);
    const d = U.soloDigitos(ci);
    return d ? d.padStart(8, '0') : '';
  },

  /** Clave a partir del tipo elegido y lo escrito. */
  docClave(tipo, valor) {
    return tipo === U.TIPO_EXT ? U.extNormal(valor) : U.ciNormal(U.soloDigitos(valor));
  },

  /**
   * Formato estándar del sistema: 8 dígitos, sin puntos ni guion (ej. 51234561).
   * Las cédulas de 7 dígitos se completan con un 0 adelante (09123456).
   */
  ciFormato(ci) {
    const k = U.ciNormal(ci);
    return U.esExtranjero(k) ? `${k.slice(3)} (doc. extranjero)` : k;
  },
  /** Número tal como se escribe en el campo (sin el prefijo EXT). */
  docNumero(ci) { const k = U.ciNormal(ci); return U.esExtranjero(k) ? k.slice(3) : k; },

  CI_PLACEHOLDER: 'Ej.: 51234561',
  CI_AYUDA: '8 dígitos sin puntos ni guion, incluido el dígito verificador.',

  /**
   * Prepara un campo de C.I.: solo deja dígitos (aunque se pegue «5.123.456-1»),
   * máximo 8, y al salir completa con 0 adelante si tiene 7.
   */
  entradaCI(inp, tipoDe) {
    if (!inp || inp.dataset.ci8) return;
    inp.dataset.ci8 = '1';
    const ext = () => (tipoDe ? tipoDe() === U.TIPO_EXT : false);
    const ajustar = () => {
      inp.setAttribute('inputmode', ext() ? 'text' : 'numeric');
      inp.placeholder = ext() ? 'Ej.: AB1234567' : U.CI_PLACEHOLDER;
      inp.setAttribute('autocapitalize', ext() ? 'characters' : 'off');
    };
    inp.setAttribute('autocomplete', inp.getAttribute('autocomplete') || 'off');
    inp.setAttribute('spellcheck', 'false');
    ajustar();
    inp._ajustarTipo = () => { ajustar(); limpiar(); };
    const limpiar = () => {
      // cédula: solo dígitos, máx. 8 · extranjero: letras y números en mayúscula, máx. 20
      const d = ext() ? U.alfanum(inp.value).slice(0, 20) : U.soloDigitos(inp.value).slice(0, 8);
      if (d !== inp.value) {
        const fin = inp.selectionStart === inp.value.length;
        inp.value = d;
        if (fin) inp.setSelectionRange(d.length, d.length);
      }
    };
    inp.addEventListener('input', limpiar);
    inp.addEventListener('blur', () => { if (!ext() && inp.value.length === 7) inp.value = '0' + inp.value; });
  },

  /** Normaliza para buscar: sin tildes, en mayúsculas, sin puntos ni guiones, espacios simples. */
  normalizar(s) {
    return String(s == null ? '' : s).normalize('NFD').replace(/[\u0300-\u036f]/g, '')
      .toUpperCase().replace(/[.\-']/g, '').replace(/[,;]/g, ' ').replace(/\s+/g, ' ').trim();
  },

  /** Ejecuta fn cuando pasan `ms` sin nuevas llamadas. */
  debounce(fn, ms) {
    let t;
    const d = (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); };
    d.cancelar = () => clearTimeout(t);
    return d;
  },

  /** Completa una base de 7 dígitos con su dígito verificador. */
  ciConDV(base7) {
    return String(base7).padStart(7, '0') + U.ciDV(base7);
  },

  /* ---------- Llamar y copiar (para el personal que usa el celular) ---------- */
  ICONO_LLAMAR: '<svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1.9.4 1.8.7 2.7a2 2 0 0 1-.5 2.1L8 9.8a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.8.6 2.7.7a2 2 0 0 1 1.7 2z"/></svg>',
  ICONO_COPIAR: '<svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg>',
  /** Enlace «tel:» en formato internacional (+598) para que el celular marque directo. */
  telHref(t) {
    const d = U.soloDigitos(t);
    if (!d) return '';
    if (/^0\d{8}$/.test(d)) return 'tel:+598' + d.slice(1);   // celular 09X XXX XXX
    if (/^[24]\d{7}$/.test(d)) return 'tel:+598' + d;         // fijo
    return 'tel:' + d;
  },
  /** Número + ícono «llamar» a su derecha (no se imprime). */
  telConLlamar(t) {
    const x = String(t || '').trim();
    if (!x) return '';
    const h = U.telHref(x);
    return `<span class="tel-llamar"><span class="mono">${U.esc(x)}</span>${h ? `<a class="btn-icono llamar solo-pantalla" href="${h}" aria-label="Llamar al ${U.esc(x)}" title="Llamar">${U.ICONO_LLAMAR}</a>` : ''}</span>`;
  },
  /** Copia texto al portapapeles (con alternativa para navegadores sin permiso). */
  async copiar(texto) {
    try { if (navigator.clipboard && window.isSecureContext) { await navigator.clipboard.writeText(texto); return true; } } catch (e) { /* alternativa abajo */ }
    const ta = document.createElement('textarea');
    ta.value = texto; ta.setAttribute('readonly', ''); ta.style.position = 'fixed'; ta.style.opacity = '0';
    document.body.appendChild(ta); ta.select();
    let ok = false; try { ok = document.execCommand('copy'); } catch (e) { ok = false; }
    ta.remove(); return ok;
  },
  /** Mensaje listo para pegar en WhatsApp u otra mensajería: domicilio + enlace para llegar con GPS. Sin nombres ni cédulas. */
  textoUbicacion(r) {
    const g = U.gps(r); if (!g) return '';
    const dom = U.domicilioTexto(r);
    return `📍 Ubicación de domicilio (Liceo N.º 2 Barros Blancos)${dom ? `\n${dom}` : ''}\nCoordenadas GPS: ${g.texto}${g.aproximado ? ' (aproximadas, calculadas por ruta y km)' : ''}\nAbrir en Google Maps para llegar: ${g.llegar}`;
  },
  /** Botón «Copiar» con leyenda; al tocarlo copia `texto()` y confirma. */
  botonCopiar(btn, texto) {
    btn.addEventListener('click', async () => {
      const ok = await U.copiar(typeof texto === 'function' ? texto() : texto);
      const ley = btn.querySelector('.ley'), antes = ley ? ley.textContent : '';
      btn.classList.toggle('copiado', ok);
      if (ley) ley.textContent = ok ? 'Copiado ✓ · ya puede pegarlo en WhatsApp u otro mensaje' : 'No se pudo copiar';
      setTimeout(() => { btn.classList.remove('copiado'); if (ley) ley.textContent = antes; }, 3500);
    });
  },
  telValido(t) {
    const d = U.soloDigitos(t);
    // Celular 09XXXXXXX (9 dígitos) o fijo 2XXXXXXX / 4XXXXXXX (8 dígitos)
    return /^(09\d{7}|[24]\d{7})$/.test(d);
  },

  emailValido: (e) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(String(e || '').trim()),

  /** ISO (aaaa-mm-dd) → «dd/mm/aaaa». */
  isoATexto(iso) {
    const f = U.parseFecha(iso);
    return f ? `${String(f.d).padStart(2, '0')}/${String(f.m).padStart(2, '0')}/${f.y}` : '';
  },
  /** «dd/mm/aaaa» (también d/m/aaaa, con - o .) → ISO, o null si no es una fecha real. */
  textoAISO(t) {
    const m = String(t || '').trim().match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})$/);
    if (!m) return null;
    const d = +m[1], mo = +m[2], y = +m[3], dt = new Date(y, mo - 1, d);
    if (dt.getFullYear() !== y || dt.getMonth() !== mo - 1 || dt.getDate() !== d) return null;
    return `${y}-${String(mo).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
  },
  /**
   * Caja de fecha que se escribe y se ve siempre como dd/mm/aaaa, sin importar el idioma del navegador
   * (el <input type="date"> nativo muestra mm/dd/aaaa en navegadores en inglés).
   * Guarda en el campo oculto [data-fecha-iso] la fecha ISO; si lo escrito no es una fecha válida, guarda el texto tal cual
   * (así la validación lo detecta). El botón abre el calendario del sistema solo para elegir.
   */
  entradaFecha(caja) {
    if (!caja || caja.dataset.listo) return;
    caja.dataset.listo = '1';
    const txt = caja.querySelector('[data-fecha-txt]'), iso = caja.querySelector('[data-fecha-iso]');
    const nat = caja.querySelector('[data-fecha-nat]'), btn = caja.querySelector('[data-fecha-cal]');
    const avisar = () => iso.dispatchEvent(new Event('fecha'));
    const desdeTexto = () => { const t = txt.value.trim(), v = U.textoAISO(t); iso.value = v || t; if (nat) nat.value = v || ''; };
    txt.addEventListener('input', (e) => {
      let t = txt.value.replace(/[^\d/]/g, '').replace(/\/{2,}/g, '/');
      const borrando = e.inputType && e.inputType.startsWith('delete');
      if (!borrando) {
        if (/^\d{3,}$/.test(t)) t = t.slice(0, 2) + '/' + t.slice(2);                 // 0105… → 01/05…
        if (/^\d{1,2}\/\d{3,}$/.test(t)) t = t.replace(/^(\d{1,2}\/)(\d{2})/, '$1$2/');  // 01/052026 → 01/05/2026
        if (/^\d{2}$/.test(t) || /^\d{1,2}\/\d{2}$/.test(t)) t += '/';
      }
      txt.value = t.slice(0, 10);
      desdeTexto(); avisar();
    });
    txt.addEventListener('blur', () => { const v = U.textoAISO(txt.value); if (v) txt.value = U.isoATexto(v); });
    iso._poner = (v) => {
      v = v || ''; const ok = U.parseFecha(v);
      iso.value = ok ? v.slice(0, 10) : v; txt.value = ok ? U.isoATexto(v) : v;
      if (nat) nat.value = ok ? v.slice(0, 10) : '';
    };
    if (nat && btn) {
      btn.addEventListener('click', () => { try { nat.showPicker(); } catch { nat.focus(); nat.click(); } });
      nat.addEventListener('change', () => {
        if (!nat.value) return;
        iso._poner(nat.value);
        txt.dispatchEvent(new Event('input', { bubbles: true }));   // avisa al formulario (guardado, errores)
        txt.dispatchEvent(new Event('change', { bubbles: true }));
        txt.focus();
      });
    }
    if (iso.value) iso._poner(iso.value);
  },

  parseFecha(iso) {
    if (!iso) return null;
    const m = String(iso).match(/^(\d{4})-(\d{2})-(\d{2})/);
    if (!m) return null;
    return { y: +m[1], m: +m[2], d: +m[3] };
  },

  edad(fechaISO, ref = new Date()) {
    const f = U.parseFecha(fechaISO);
    if (!f) return null;
    let e = ref.getFullYear() - f.y;
    const rm = ref.getMonth() + 1, rd = ref.getDate();
    if (rm < f.m || (rm === f.m && rd < f.d)) e--;
    return e;
  },

  /** Edad al 30 de abril del año lectivo (criterio de corte para el nivel). */
  edadAlCorte(fechaISO, anio) {
    if (!anio) return null;
    return U.edad(fechaISO, new Date(Number(anio), 3, 30));
  },

  /** Edad esperada al 30/04 para cada curso. */
  EDAD_ESPERADA: { '1° EMS': 15, '2° EMS': 16, '3° EMS': 17 }, // informe DGES: edad teórica al 30/04

  rezago(rec) {
    const e = U.edadAlCorte(rec.fecha_nac, rec.anio);
    const esp = U.EDAD_ESPERADA[rec.curso];
    if (e == null || esp == null) return null;
    return Math.max(0, e - esp);
  },

  CATEGORIAS_REZAGO: ['En edad', '1 año', '2 años', '3 o más años'],

  categoriaRezago(r) {
    if (r == null) return 'Sin dato';
    if (r <= 0) return 'En edad';
    if (r === 1) return '1 año';
    if (r === 2) return '2 años';
    return '3 o más años';
  },

  /* ---------- Vencimiento de carnés (vacunas / salud adolescente) ---------- */
  /** Opciones cuando la fecha queda en blanco (mismos textos que la versión anterior del formulario). */
  SIN_FECHA_CARNE: ['No tiene', 'En trámite'],
  DIAS_AVISO_VENCE: 90,
  /** «aaaa-mm-dd» → «dd/mm/aaaa» (sin pasar por zona horaria). */
  fechaISOaTexto(iso) { const f = U.parseFecha(iso); return f ? `${String(f.d).padStart(2, '0')}/${String(f.m).padStart(2, '0')}/${f.y}` : String(iso || ''); },
  /**
   * Estado de un vencimiento respecto de hoy: 'vencido' | 'pronto' (≤ 90 días) | 'vigente' | 'no_tiene' | 'tramite' | 'anterior' | ''.
   * 'anterior' = dato de la versión previa del formulario («Vigente» / «Vencido»), sin fecha.
   */
  estadoVencimiento(valor, hoy = new Date()) {
    const v = String(valor || '').trim();
    if (!v) return { estado: '' };
    if (v === 'No tiene') return { estado: 'no_tiene' };
    if (v === 'En trámite') return { estado: 'tramite' };
    const f = U.parseFecha(v);
    if (!f) return { estado: 'anterior', valor: v };
    const fin = new Date(f.y, f.m - 1, f.d), h0 = new Date(hoy.getFullYear(), hoy.getMonth(), hoy.getDate());
    const dias = Math.round((fin - h0) / 864e5);
    return { estado: dias < 0 ? 'vencido' : dias <= U.DIAS_AVISO_VENCE ? 'pronto' : 'vigente', dias, texto: U.fechaISOaTexto(v) };
  },
  /** Opciones sin fecha de un campo de vencimiento (la cédula solo admite «En trámite»). */
  sinFechaDe: (c) => (c && c.sinFecha) || U.SIN_FECHA_CARNE,
  /** Concordancia: carné (o / lo) · cédula (a / la). */
  generoDe: (c) => (c && c.fem ? { o: 'a', lo: 'la' } : { o: 'o', lo: 'lo' }),
  /**
   * Mensaje para la familia / adscripción. `que` = «El carné de vacunas», `donde` = dónde se renueva.
   * `c` (opcional) = definición del campo: género (fem) y texto propio para «En trámite» (tramite).
   */
  avisoVencimiento(valor, que, donde, c) {
    const e = U.estadoVencimiento(valor), sigue = 'Puede continuar con la preinscripción: esto no impide la inscripción.';
    const { o, lo } = U.generoDe(c);
    switch (e.estado) {
      case 'vencido': return { nivel: 'alerta', texto: `${que} está vencid${o} desde el ${e.texto}. Le recomendamos renovar${lo} a la brevedad ${donde} y traer la constancia actualizada. ${sigue}` };
      case 'pronto': return { nivel: 'atencion', texto: `${que} vence el ${e.texto} (${e.dias === 0 ? 'hoy' : `en ${e.dias} día${e.dias === 1 ? '' : 's'}`}). Recuerde renovar${lo} ${donde} antes de esa fecha. ${sigue}` };
      case 'vigente': return { nivel: 'ok', texto: `Vigente hasta el ${e.texto}.` };
      case 'no_tiene': return { nivel: 'atencion', texto: `Le recomendamos tramitar${lo} ${donde} y traer la constancia cuando ${lo} tenga. ${sigue}` };
      case 'tramite': return { nivel: 'atencion', texto: `${(c && c.tramite) || `Cuando ${lo} tenga, traiga la constancia a adscripción.`} ${sigue}` };
      case 'anterior': return { nivel: 'atencion', texto: `Dato registrado con la versión anterior del formulario: «${e.valor}». Indique la fecha de vencimiento.` };
      default: return { nivel: '', texto: '' };
    }
  },

  ahoraISO: () => new Date().toISOString(),

  fechaCorta(iso) {
    if (!iso) return '—';
    const d = new Date(iso);
    if (isNaN(d)) return iso;
    return d.toLocaleDateString('es-UY', { day: '2-digit', month: '2-digit', year: 'numeric' });
  },

  fechaHora(iso) {
    if (!iso) return '—';
    const d = new Date(iso);
    if (isNaN(d)) return iso;
    return d.toLocaleString('es-UY', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' });
  },

  diaISO(iso) {
    const d = new Date(iso);
    if (isNaN(d)) return '';
    const p = (n) => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
  },

  duracion(min) {
    if (min == null || isNaN(min)) return '—';
    if (min < 60) return `${Math.round(min)} min`;
    const h = Math.floor(min / 60), m = Math.round(min % 60);
    if (h < 24) return `${h} h ${m} min`;
    return `${(min / 1440).toFixed(1)} días`;
  },

  esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  },

  token() {
    const a = new Uint8Array(16);
    (window.crypto || {}).getRandomValues ? crypto.getRandomValues(a) : a.forEach((_, i) => (a[i] = Math.random() * 256));
    return Array.from(a, (b) => b.toString(16).padStart(2, '0')).join('');
  },
};
