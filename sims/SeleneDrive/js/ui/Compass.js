// ─────────────────────────────────────────────────────────────────────────────
// Compass.js — Brújula selenográfica inercial (cinta de rumbo estilo aeronáutico)
// 0° = norte de cuadrícula (meridiano 0°, hacia la Tierra), 90° E, 180° S, 270° O.
// Marcadores dinámicos: Tierra, Sol, relé LunaNet, destino (waypoint) y base.
// ─────────────────────────────────────────────────────────────────────────────
import { t } from '../i18n.js';

export class Compass {
  constructor(canvas) {
    this.c = canvas;
    this.g = canvas.getContext('2d');
    this.span = 120; // grados visibles
  }

  _resize() {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const w = this.c.clientWidth, h = this.c.clientHeight;
    if (this.c.width !== Math.round(w * dpr) || this.c.height !== Math.round(h * dpr)) {
      this.c.width = Math.round(w * dpr); this.c.height = Math.round(h * dpr);
    }
    return { w, h, dpr };
  }

  /** markers: [{ az, kind: 'earth'|'sun'|'relay'|'target'|'home', label?, dim? }] */
  draw(heading, markers) {
    const { w, h, dpr } = this._resize();
    const g = this.g;
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.clearRect(0, 0, w, h);
    const grad = g.createLinearGradient(0, 0, w, 0);
    grad.addColorStop(0, 'rgba(8,12,20,0)'); grad.addColorStop(0.12, 'rgba(8,12,20,0.72)');
    grad.addColorStop(0.88, 'rgba(8,12,20,0.72)'); grad.addColorStop(1, 'rgba(8,12,20,0)');
    g.fillStyle = grad; g.fillRect(0, 0, w, h);
    const ppd = w / this.span;
    const x = (az) => w / 2 + (((az - heading + 540) % 360) - 180) * ppd;
    const tickY = h * 0.62;
    g.strokeStyle = 'rgba(220,230,245,0.75)'; g.fillStyle = 'rgba(230,238,250,0.95)';
    g.textAlign = 'center'; g.textBaseline = 'alphabetic';
    const labels = { 0: t('north'), 90: t('east'), 180: t('south'), 270: t('west') };
    const start = Math.floor((heading - this.span / 2) / 5) * 5;
    for (let a = start; a <= heading + this.span / 2; a += 5) {
      const az = ((a % 360) + 360) % 360;
      const X = x(az);
      const major = az % 30 === 0;
      g.lineWidth = major ? 1.6 : 1;
      g.beginPath(); g.moveTo(X, tickY); g.lineTo(X, tickY - (major ? 9 : az % 10 === 0 ? 6 : 3.5)); g.stroke();
      if (major) {
        const card = labels[az];
        g.font = card ? '700 13px system-ui, sans-serif' : '500 10.5px system-ui, sans-serif';
        g.fillStyle = card ? (az === 0 ? '#7fc4ff' : '#f2f6ff') : 'rgba(220,230,245,0.8)';
        g.fillText(card || String(az), X, tickY - 12);
      }
    }
    // marcadores
    for (const m of markers) {
      if (m.az == null || Number.isNaN(m.az)) continue;
      let d = ((m.az - heading + 540) % 360) - 180;
      const out = Math.abs(d) > this.span / 2 - 3;
      d = Math.max(-this.span / 2 + 3, Math.min(this.span / 2 - 3, d));
      const X = w / 2 + d * ppd, Y = h * 0.82;
      g.globalAlpha = m.dim ? 0.45 : 1;
      drawMarker(g, m.kind, X, Y, out ? Math.sign(d) : 0);
      if (m.label && !out) {
        g.font = '600 10px system-ui, sans-serif'; g.fillStyle = '#ffd8a8';
        g.fillText(m.label, X, h - 1);
      }
      g.globalAlpha = 1;
    }
    // índice central
    g.fillStyle = '#ff8a3d';
    g.beginPath(); g.moveTo(w / 2 - 6, 0); g.lineTo(w / 2 + 6, 0); g.lineTo(w / 2, 8); g.closePath(); g.fill();
    g.fillStyle = 'rgba(8,12,20,0.9)'; g.fillRect(w / 2 - 22, tickY + 1, 44, 15);
    g.fillStyle = '#ffffff'; g.font = '700 12px ui-monospace, monospace';
    g.fillText(String(Math.round(heading) % 360).padStart(3, '0') + '°', w / 2, tickY + 13);
  }
}

function drawMarker(g, kind, x, y, edge) {
  g.save(); g.translate(x, y);
  const r = 5.5;
  if (kind === 'earth') {
    g.fillStyle = '#3d8bff'; g.beginPath(); g.arc(0, 0, r, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#7bd389'; g.beginPath(); g.arc(-1.5, -1, 2.2, 0, Math.PI * 2); g.fill();
  } else if (kind === 'sun') {
    g.fillStyle = '#ffd34d'; g.beginPath(); g.arc(0, 0, r - 1, 0, Math.PI * 2); g.fill();
    g.strokeStyle = '#ffd34d'; g.lineWidth = 1.3;
    for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4; g.beginPath(); g.moveTo(Math.cos(a) * 6, Math.sin(a) * 6); g.lineTo(Math.cos(a) * 8.5, Math.sin(a) * 8.5); g.stroke(); }
  } else if (kind === 'relay') {
    g.fillStyle = '#c8a6ff'; g.beginPath(); g.moveTo(0, -5); g.lineTo(4, 0); g.lineTo(0, 5); g.lineTo(-4, 0); g.closePath(); g.fill();
  } else if (kind === 'home') {
    g.fillStyle = '#5be08a'; g.fillRect(-4.5, -4.5, 9, 9);
  } else {
    g.fillStyle = '#ff8a3d'; g.beginPath(); g.moveTo(0, -7); g.lineTo(6, 5); g.lineTo(-6, 5); g.closePath(); g.fill();
  }
  if (edge) {
    g.fillStyle = 'rgba(255,255,255,0.8)';
    g.beginPath(); g.moveTo(edge * 13, 0); g.lineTo(edge * 9, -3.5); g.lineTo(edge * 9, 3.5); g.closePath(); g.fill();
  }
  g.restore();
}
