// ─────────────────────────────────────────────────────────────────────────────
// MapView.js — Minimapa circular y mapa completo del Polo Sur (norte de cuadrícula arriba)
// Relieve sombreado + iluminación solar real (mapas del worker) + PSR + migas de pan,
// ruta de la misión (A → puntos de control → B), destinos del catálogo y rover.
// ─────────────────────────────────────────────────────────────────────────────
import { WAYPOINTS, waypointPosition } from '../data/waypoints.js';
import { NAMED_CRATERS } from '../terrain/TerrainModel.js';
import { RHO_LIMIT } from '../core/Projection.js';
import { tr } from '../i18n.js';

export class MapData {
  constructor(terrain) {
    this.T = terrain;
    this.global = null; this.globalSun = null; this.local = null; this.localSun = null; this.psr = null;
    this.version = 0;
  }
  setGlobal(sampler, sun) { this.global = sampler; this.globalSun = sun; this.version++; }
  setLocal(sampler, sun) { this.local = sampler; this.localSun = sun; this.version++; }
  setPSR(p) { this.psr = p; this.version++; }

  height(x, z, mpp) {
    if (this.global && mpp >= 700 && this.global.contains(x, z)) return this.global.sample(x, z);
    if (this.local && mpp >= 60 && this.local.contains(x, z)) return this.local.sample(x, z);
    if (this.global && mpp >= 300 && this.global.contains(x, z)) return this.global.sample(x, z);
    return this.T.heightLOD(x, z, mpp);
  }
  sun(x, z) {
    const pick = (smp, arr) => {
      if (!smp || !arr) return null;
      const u = (x - smp.x0) / smp.step, v = (z - smp.z0) / smp.step;
      const i = Math.floor(u), j = Math.floor(v);
      if (i < 1 || j < 1 || i >= smp.n - 2 || j >= smp.n - 2) return null;
      const fx = u - i, fz = v - j, n = smp.n, k = j * n + i;
      const a = arr[k], b = arr[k + 1], c = arr[k + n], d = arr[k + n + 1];
      return (a + (b - a) * fx + (c - a) * fz + (a - b - c + d) * fx * fz) / 255;
    };
    const l = pick(this.local, this.localSun);
    if (l !== null) return l;
    const g = pick(this.global, this.globalSun);
    return g === null ? 1 : g;
  }
  inPSR(x, z) {
    const p = this.psr; if (!p) return false;
    const i = Math.round((x - p.x0) / p.step), j = Math.round((z - p.x0) / p.step);
    return i >= 0 && j >= 0 && i < p.n && j < p.n && p.data[j * p.n + i] > 0;
  }
}

/** Pinta relieve en un ImageData de n×n centrado en (cx, cz) con escala mpp (m/píxel). */
function renderRelief(md, img, n, cx, cz, mpp, opts = {}) {
  const W = n + 2;
  const hs = new Float32Array(W * W);
  const x0 = cx - (n / 2) * mpp, z0 = cz - (n / 2) * mpp;
  for (let j = 0; j < W; j++) for (let i = 0; i < W; i++) hs[j * W + i] = md.height(x0 + (i - 1) * mpp, z0 + (j - 1) * mpp, mpp);
  const d = img.data;
  const lx = -0.55, ly = 0.62, lz = -0.56; // luz de relieve (NO) para legibilidad
  for (let j = 0; j < n; j++) {
    for (let i = 0; i < n; i++) {
      const k = (j + 1) * W + (i + 1);
      const dx = (hs[k + 1] - hs[k - 1]) / (2 * mpp), dz = (hs[k + W] - hs[k - W]) / (2 * mpp);
      const nl = 1 / Math.hypot(dx, 1, dz);
      let sh = Math.max(0, (-dx * lx + ly - dz * lz) * nl);
      const h = hs[k];
      const x = x0 + i * mpp, z = z0 + j * mpp;
      const sun = md.sun(x, z);
      const lit = 0.42 + 0.58 * sun;
      const tn = Math.max(0, Math.min(1, (h + 4500) / 11000));
      let r = (40 + 150 * tn) * (0.35 + 0.75 * sh) * lit;
      let g = (44 + 146 * tn) * (0.35 + 0.75 * sh) * lit;
      let b = (58 + 132 * tn) * (0.35 + 0.75 * sh) * lit;
      if (opts.psr && sun < 0.25 && md.inPSR(x, z)) { r *= 0.55; g *= 0.7; b = b * 0.8 + 55; }
      const p = (j * n + i) * 4;
      d[p] = r; d[p + 1] = g; d[p + 2] = b; d[p + 3] = Math.hypot(x, z) > RHO_LIMIT ? 150 : 255;
    }
  }
}

function drawOverlay(g, toPx, scale, st, opts = {}) {
  // ruta de la misión
  const plan = st.plan;
  if (plan) {
    const pts = [plan.start, ...plan.cps];
    g.setLineDash([6, 5]); g.lineWidth = 2; g.strokeStyle = 'rgba(255,170,90,0.9)';
    g.beginPath();
    pts.forEach((p, i) => { const q = toPx(p.x, p.z); if (i) g.lineTo(q.x, q.y); else g.moveTo(q.x, q.y); });
    g.stroke(); g.setLineDash([]);
    const A = toPx(plan.start.x, plan.start.z);
    pin(g, A.x, A.y, '#5be08a', 'A');
    plan.cps.forEach((c, i) => {
      const q = toPx(c.x, c.z);
      const last = i === plan.cps.length - 1;
      const done = i < st.cpIndex;
      const rr = Math.max(4, c.r / scale);
      g.lineWidth = 2;
      g.strokeStyle = done ? 'rgba(120,230,150,0.9)' : (i === st.cpIndex ? '#ffb347' : 'rgba(255,255,255,0.75)');
      g.beginPath(); g.arc(q.x, q.y, rr, 0, Math.PI * 2); g.stroke();
      if (last) pin(g, q.x, q.y, '#ff5a4f', 'B');
      else if (c.type === 'sample') label(g, q.x, q.y, '❄');
      else label(g, q.x, q.y, String(i + 1));
    });
  }
  // migas de pan
  const cr = st.crumbs;
  if (cr && cr.length > 1) {
    g.strokeStyle = 'rgba(120,200,255,0.9)'; g.lineWidth = 2;
    g.beginPath();
    let first = true;
    const stride = Math.max(1, Math.floor((cr.length) / 1500));
    for (let i = 0; i < cr.length; i += stride) {
      const q = toPx(cr[i].x, cr[i].z);
      if (first) { g.moveTo(q.x, q.y); first = false; } else g.lineTo(q.x, q.y);
    }
    g.stroke();
  }
  // destinos
  if (opts.pois) {
    g.font = '600 11px system-ui, sans-serif'; g.textAlign = 'left';
    for (const w of WAYPOINTS) {
      const p = waypointPosition(w), q = toPx(p.x, p.z);
      g.fillStyle = '#ffd34d'; g.beginPath(); g.arc(q.x, q.y, 4, 0, Math.PI * 2); g.fill();
      g.fillStyle = 'rgba(0,0,0,0.6)'; g.fillText(tr(w.short), q.x + 7, q.y + 4);
      g.fillStyle = '#fff3c4'; g.fillText(tr(w.short), q.x + 6, q.y + 3);
    }
    if (opts.craterNames) {
      g.font = 'italic 10px system-ui, sans-serif'; g.fillStyle = 'rgba(220,230,255,0.65)'; g.textAlign = 'center';
      for (const c of NAMED_CRATERS) { const q = toPx(c.x, c.z); g.fillText(c.name, q.x, q.y); }
    }
  }
  // destino libre
  if (st.target) {
    const q = toPx(st.target.x, st.target.z);
    pin(g, q.x, q.y, '#ff8a3d', '★');
  }
  // rover
  if (st.rover) {
    const q = toPx(st.rover.x, st.rover.z);
    g.save(); g.translate(q.x, q.y); g.rotate(st.rover.heading * Math.PI / 180);
    g.fillStyle = '#ffffff'; g.strokeStyle = '#ff8a3d'; g.lineWidth = 2;
    g.beginPath(); g.moveTo(0, -9); g.lineTo(6, 7); g.lineTo(0, 3.5); g.lineTo(-6, 7); g.closePath(); g.fill(); g.stroke();
    g.restore();
  }
}

function pin(g, x, y, col, txt) {
  g.fillStyle = col; g.strokeStyle = 'rgba(0,0,0,0.6)'; g.lineWidth = 1.5;
  g.beginPath(); g.arc(x, y - 11, 8, 0, Math.PI * 2); g.fill(); g.stroke();
  g.beginPath(); g.moveTo(x - 3, y - 5); g.lineTo(x + 3, y - 5); g.lineTo(x, y); g.closePath(); g.fill();
  g.fillStyle = '#111'; g.font = '700 10px system-ui, sans-serif'; g.textAlign = 'center'; g.fillText(txt, x, y - 7.5);
}
function label(g, x, y, txt) {
  g.fillStyle = 'rgba(0,0,0,0.65)'; g.beginPath(); g.arc(x, y, 7, 0, Math.PI * 2); g.fill();
  g.fillStyle = '#fff'; g.font = '700 9px system-ui, sans-serif'; g.textAlign = 'center'; g.fillText(txt, x, y + 3);
}

// ─────────────────────────────────────────────────────────────────────────────
export class Minimap {
  constructor(canvas, md) {
    this.c = canvas; this.g = canvas.getContext('2d'); this.md = md;
    this.zooms = [1.5, 4, 10, 25, 70, 200, 600];
    this.zi = 2;
    this.n = 128;
    this.buf = document.createElement('canvas'); this.buf.width = this.buf.height = this.n;
    this.img = this.buf.getContext('2d').createImageData(this.n, this.n);
    this.key = null; this.bcx = 0; this.bcz = 0; this.bmpp = 1;
  }
  zoom(d) { this.zi = Math.max(0, Math.min(this.zooms.length - 1, this.zi + d)); this.key = null; }

  draw(st) {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const S = this.c.clientWidth;
    if (S < 20) return; // oculto
    if (this.c.width !== Math.round(S * dpr)) { this.c.width = this.c.height = Math.round(S * dpr); }
    const mpp = this.zooms[this.zi];
    const ext = this.n * mpp;
    const { x, z } = st.rover;
    if (this.key === null || Math.hypot(x - this.bcx, z - this.bcz) > ext * 0.18 || this.key !== `${this.zi}:${this.md.version}`) {
      this.bcx = x; this.bcz = z; this.bmpp = mpp;
      renderRelief(this.md, this.img, this.n, x, z, mpp, { psr: true });
      this.buf.getContext('2d').putImageData(this.img, 0, 0);
      this.key = `${this.zi}:${this.md.version}`;
    }
    const g = this.g;
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.clearRect(0, 0, S, S);
    g.save();
    g.beginPath(); g.arc(S / 2, S / 2, S / 2 - 1, 0, Math.PI * 2); g.clip();
    const k = S / (this.n * 0.8); // px de pantalla por píxel de relieve (muestra el 80 % central)
    const scale = mpp / k; // m por px de pantalla
    const ox = S / 2 - ((x - this.bcx) / mpp + this.n / 2) * k;
    const oy = S / 2 - ((z - this.bcz) / mpp + this.n / 2) * k;
    g.imageSmoothingEnabled = true;
    g.drawImage(this.buf, ox, oy, this.n * k, this.n * k);
    const toPx = (wx, wz) => ({ x: S / 2 + (wx - x) / scale, y: S / 2 + (wz - z) / scale });
    drawOverlay(g, toPx, scale, st, { pois: mpp >= 70 });
    // direcciones de Sol y Tierra en el borde
    for (const [az, col] of [[st.sunAz, '#ffd34d'], [st.earthAz, '#3d8bff']]) {
      if (az == null) continue;
      const a = az * Math.PI / 180;
      g.fillStyle = col; g.beginPath(); g.arc(S / 2 + Math.sin(a) * (S / 2 - 7), S / 2 - Math.cos(a) * (S / 2 - 7), 4.5, 0, Math.PI * 2); g.fill();
    }
    g.restore();
    g.strokeStyle = 'rgba(255,255,255,0.35)'; g.lineWidth = 1.5;
    g.beginPath(); g.arc(S / 2, S / 2, S / 2 - 1, 0, Math.PI * 2); g.stroke();
    g.fillStyle = '#7fc4ff'; g.font = '700 11px system-ui, sans-serif'; g.textAlign = 'center'; g.fillText('N', S / 2, 12);
    // barra de escala
    const meters = niceDist(scale * S * 0.3);
    const px = meters / scale;
    g.fillStyle = 'rgba(0,0,0,0.55)'; g.fillRect(S / 2 - px / 2 - 4, S - 22, px + 8, 15);
    g.strokeStyle = '#fff'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(S / 2 - px / 2, S - 12); g.lineTo(S / 2 + px / 2, S - 12); g.stroke();
    g.fillStyle = '#fff'; g.font = '600 9px system-ui, sans-serif';
    g.fillText(meters >= 1000 ? `${meters / 1000} km` : `${meters} m`, S / 2, S - 14.5);
  }
}

function niceDist(m) {
  const p = 10 ** Math.floor(Math.log10(m));
  for (const f of [5, 2, 1]) if (f * p <= m) return f * p;
  return p;
}

// ─────────────────────────────────────────────────────────────────────────────
export class FullMap {
  constructor(canvas, md, onPick) {
    this.c = canvas; this.g = canvas.getContext('2d'); this.md = md; this.onPick = onPick;
    this.view = { x: 0, z: 0, mpp: 1300 };
    this.base = null; this.baseKey = null;
    this.detail = null; this.detailView = null; this._detailTimer = null;
    this.state = null;
    const ptrs = new Map(); let pinch = null; let moved = 0;
    canvas.addEventListener('wheel', (e) => { e.preventDefault(); this._zoomAt(e.offsetX, e.offsetY, e.deltaY > 0 ? 1.25 : 0.8); }, { passive: false });
    canvas.addEventListener('pointerdown', (e) => { canvas.setPointerCapture(e.pointerId); ptrs.set(e.pointerId, { x: e.offsetX, y: e.offsetY }); moved = 0; });
    canvas.addEventListener('pointermove', (e) => {
      if (!ptrs.has(e.pointerId)) return;
      const p = ptrs.get(e.pointerId), nx = e.offsetX, ny = e.offsetY;
      if (ptrs.size === 1) {
        this.view.x -= (nx - p.x) * this.view.mpp; this.view.z -= (ny - p.y) * this.view.mpp;
        moved += Math.abs(nx - p.x) + Math.abs(ny - p.y);
        this._dirty();
      }
      p.x = nx; p.y = ny;
      if (ptrs.size === 2) {
        const [a, b] = [...ptrs.values()];
        const d = Math.hypot(a.x - b.x, a.y - b.y);
        if (pinch) this._zoomAt((a.x + b.x) / 2, (a.y + b.y) / 2, pinch / d);
        pinch = d; moved = 99;
      }
    });
    const up = (e) => {
      ptrs.delete(e.pointerId);
      if (ptrs.size < 2) pinch = null;
      if (moved < 6 && e.type === 'pointerup') this._pick(e.offsetX, e.offsetY);
    };
    canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up);
  }

  centerOn(x, z, mpp) { this.view.x = x; this.view.z = z; if (mpp) this.view.mpp = mpp; this._dirty(); }
  zoom(f) { this._zoomAt(this.c.clientWidth / 2, this.c.clientHeight / 2, f); }

  _zoomAt(px, py, f) {
    const W = this.c.clientWidth, H = this.c.clientHeight, v = this.view;
    const wx = v.x + (px - W / 2) * v.mpp, wz = v.z + (py - H / 2) * v.mpp;
    v.mpp = Math.max(1, Math.min(2000, v.mpp * f));
    v.x = wx - (px - W / 2) * v.mpp; v.z = wz - (py - H / 2) * v.mpp;
    this._dirty();
  }

  _pick(px, py) {
    const W = this.c.clientWidth, H = this.c.clientHeight, v = this.view;
    let best = null;
    for (const w of WAYPOINTS) {
      const p = waypointPosition(w);
      const q = { x: W / 2 + (p.x - v.x) / v.mpp, y: H / 2 + (p.z - v.z) / v.mpp };
      const d = Math.hypot(q.x - px, q.y - py);
      if (d < 22 && (!best || d < best.d)) best = { d, w };
    }
    if (best) this.onPick?.(best.w);
  }

  _dirty() {
    this.detail = null;
    clearTimeout(this._detailTimer);
    this._detailTimer = setTimeout(() => this._renderDetail(), 180);
    if (this.state) this.draw(this.state);
  }

  _renderBase() {
    const key = this.md.version;
    if (this.baseKey === key && this.base) return;
    const n = 512, mpp = 1220;
    const cv = document.createElement('canvas'); cv.width = cv.height = n;
    const ctx = cv.getContext('2d'); const img = ctx.createImageData(n, n);
    renderRelief(this.md, img, n, 0, 0, mpp, { psr: true });
    ctx.putImageData(img, 0, 0);
    this.base = { cv, mpp, n }; this.baseKey = key;
  }

  _renderDetail() {
    const v = this.view;
    if (v.mpp > 900) return;
    const W = this.c.clientWidth, H = this.c.clientHeight;
    const n = 320;
    const mpp = Math.max(W, H) * v.mpp / n;
    const cv = document.createElement('canvas'); cv.width = cv.height = n;
    const ctx = cv.getContext('2d'); const img = ctx.createImageData(n, n);
    renderRelief(this.md, img, n, v.x, v.z, mpp, { psr: true });
    ctx.putImageData(img, 0, 0);
    this.detail = { cv, x: v.x, z: v.z, mpp, n };
    if (this.state) this.draw(this.state);
  }

  draw(st) {
    this.state = st;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const W = this.c.clientWidth, H = this.c.clientHeight;
    if (this.c.width !== Math.round(W * dpr) || this.c.height !== Math.round(H * dpr)) { this.c.width = Math.round(W * dpr); this.c.height = Math.round(H * dpr); }
    this._renderBase();
    const g = this.g, v = this.view;
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.fillStyle = '#05070b'; g.fillRect(0, 0, W, H);
    const toPx = (x, z) => ({ x: W / 2 + (x - v.x) / v.mpp, y: H / 2 + (z - v.z) / v.mpp });
    const b = this.base;
    const s = b.mpp / v.mpp, tl = toPx(-(b.n / 2) * b.mpp, -(b.n / 2) * b.mpp);
    g.imageSmoothingEnabled = true;
    g.drawImage(b.cv, tl.x, tl.y, b.n * s, b.n * s);
    if (this.detail) {
      const d = this.detail, ds = d.mpp / v.mpp, dtl = toPx(d.x - (d.n / 2) * d.mpp, d.z - (d.n / 2) * d.mpp);
      g.drawImage(d.cv, dtl.x, dtl.y, d.n * ds, d.n * ds);
    }
    // límite 80° S
    const o = toPx(0, 0);
    g.strokeStyle = 'rgba(127,196,255,0.5)'; g.setLineDash([4, 6]); g.lineWidth = 1.2;
    g.beginPath(); g.arc(o.x, o.y, RHO_LIMIT / v.mpp, 0, Math.PI * 2); g.stroke(); g.setLineDash([]);
    // meridiano 0° (norte de cuadrícula)
    g.strokeStyle = 'rgba(127,196,255,0.35)';
    g.beginPath(); g.moveTo(o.x, o.y); g.lineTo(o.x, o.y - RHO_LIMIT / v.mpp); g.stroke();
    drawOverlay(g, toPx, v.mpp, st, { pois: true, craterNames: v.mpp > 150 });
    // escala
    const meters = niceDist(v.mpp * W * 0.2), px = meters / v.mpp;
    g.fillStyle = 'rgba(0,0,0,0.6)'; g.fillRect(12, H - 30, px + 16, 20);
    g.strokeStyle = '#fff'; g.lineWidth = 2; g.beginPath(); g.moveTo(20, H - 16); g.lineTo(20 + px, H - 16); g.stroke();
    g.fillStyle = '#fff'; g.font = '600 11px system-ui, sans-serif'; g.textAlign = 'center';
    g.fillText(meters >= 1000 ? `${meters / 1000} km` : `${meters} m`, 20 + px / 2, H - 19);
  }
}
