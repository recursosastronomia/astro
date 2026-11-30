// ─────────────────────────────────────────────────────────────────────────────
// Dashboard.js — Tablero de instrumentos diegético en 3D (vista de cabina)
// Velocímetro, horizonte artificial, inclinómetro de cabeceo/alabeo (alerta > 20°),
// batería, enlace y rumbo. Se dibuja en un lienzo y se usa como textura de un plano.
// ─────────────────────────────────────────────────────────────────────────────
import * as THREE from 'three';

export class Dashboard {
  constructor(anchor) {
    this.cv = document.createElement('canvas');
    this.cv.width = 1024; this.cv.height = 384;
    this.g = this.cv.getContext('2d');
    this.tex = new THREE.CanvasTexture(this.cv);
    this.tex.colorSpace = THREE.SRGBColorSpace;
    this.tex.anisotropy = 4;
    const m = new THREE.MeshBasicMaterial({ map: this.tex, toneMapped: false, transparent: true });
    this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 0.232), m);
    anchor.add(this.mesh);
    // marco/visera del tablero
    const hood = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.015, 0.12), new THREE.MeshBasicMaterial({ color: 0x0c0d10 }));
    hood.position.set(0, 0.123, 0.05); anchor.add(hood);
    this._t = 0;
  }

  setVisible(v) { this.mesh.visible = v; }

  update(dt, d) {
    this._t += dt;
    if (this._t < 1 / 15) return;
    this._t = 0;
    const g = this.g, W = 1024, H = 384;
    g.clearRect(0, 0, W, H);
    g.fillStyle = 'rgba(10,12,16,0.92)'; roundRect(g, 4, 4, W - 8, H - 8, 26); g.fill();
    g.strokeStyle = 'rgba(120,140,170,0.5)'; g.lineWidth = 3; g.stroke();

    // velocímetro
    const cx = 190, cy = 205, R = 140;
    const vmax = 20, a0 = Math.PI * 0.8, a1 = Math.PI * 2.2;
    const ang = (v) => a0 + (a1 - a0) * Math.min(1, Math.max(0, v / vmax));
    g.lineWidth = 16;
    g.strokeStyle = '#26303d'; g.beginPath(); g.arc(cx, cy, R, a0, a1); g.stroke();
    g.strokeStyle = '#3ad07a'; g.beginPath(); g.arc(cx, cy, R, a0, ang(Math.min(d.speed, d.safe))); g.stroke();
    if (d.speed > d.safe) { g.strokeStyle = '#ff5a4f'; g.beginPath(); g.arc(cx, cy, R, ang(d.safe), ang(d.speed)); g.stroke(); }
    g.strokeStyle = '#ffd34d'; g.lineWidth = 5;
    g.beginPath(); g.moveTo(cx + Math.cos(ang(d.safe)) * (R - 18), cy + Math.sin(ang(d.safe)) * (R - 18)); g.lineTo(cx + Math.cos(ang(d.safe)) * (R + 12), cy + Math.sin(ang(d.safe)) * (R + 12)); g.stroke();
    g.fillStyle = '#ffffff'; g.font = '700 92px ui-monospace, monospace'; g.textAlign = 'center';
    g.fillText(d.speed.toFixed(1), cx, cy + 22);
    g.font = '600 28px system-ui'; g.fillStyle = '#9fb3c8'; g.fillText('km/h', cx, cy + 62);
    g.font = '600 22px system-ui'; g.fillStyle = d.override ? '#ff8a3d' : '#7fc4ff';
    g.fillText(d.override ? d.lbl.nolimit : `${d.lbl.max} ${d.safe.toFixed(0)}`, cx, cy + 100);

    // horizonte artificial
    const hx = 512, hy = 192, hr = 120;
    g.save(); g.beginPath(); g.arc(hx, hy, hr, 0, Math.PI * 2); g.clip();
    g.translate(hx, hy); g.rotate(-d.roll * Math.PI / 180);
    const off = d.pitch * 4;
    g.fillStyle = '#1c3d66'; g.fillRect(-300, -300 + off, 600, 300);
    g.fillStyle = '#5a4a3a'; g.fillRect(-300, off, 600, 300);
    g.strokeStyle = '#fff'; g.lineWidth = 3; g.beginPath(); g.moveTo(-300, off); g.lineTo(300, off); g.stroke();
    g.lineWidth = 2; g.font = '600 16px system-ui'; g.fillStyle = '#fff';
    for (const p of [-20, -10, 10, 20]) {
      const y = off - p * 4; g.beginPath(); g.moveTo(-30, y); g.lineTo(30, y); g.stroke(); g.fillText(String(p), 48, y + 6);
    }
    g.restore();
    g.strokeStyle = '#ffb347'; g.lineWidth = 5;
    g.beginPath(); g.moveTo(hx - 60, hy); g.lineTo(hx - 20, hy); g.lineTo(hx - 10, hy + 12); g.moveTo(hx + 60, hy); g.lineTo(hx + 20, hy); g.lineTo(hx + 10, hy + 12); g.stroke();
    const tiltBad = d.tilt > 20;
    g.strokeStyle = tiltBad ? '#ff5a4f' : 'rgba(255,255,255,0.6)'; g.lineWidth = tiltBad ? 8 : 3;
    g.beginPath(); g.arc(hx, hy, hr, 0, Math.PI * 2); g.stroke();
    g.font = '700 24px ui-monospace, monospace'; g.fillStyle = tiltBad ? '#ff5a4f' : '#e6edf7';
    g.fillText(`↕${d.pitch.toFixed(0)}°  ↔${d.roll.toFixed(0)}°`, hx, hy + hr + 32 > H - 8 ? H - 12 : hy + hr + 30);

    // columna derecha: batería, enlace, rumbo, pendiente
    const x0 = 680;
    g.textAlign = 'left';
    g.font = '600 24px system-ui'; g.fillStyle = '#9fb3c8'; g.fillText('BAT', x0, 70);
    g.strokeStyle = '#9fb3c8'; g.lineWidth = 3; g.strokeRect(x0 + 70, 46, 230, 32);
    g.fillStyle = d.battery < 0.15 ? '#ff5a4f' : d.battery < 0.3 ? '#ffb347' : '#3ad07a';
    g.fillRect(x0 + 74, 50, 222 * Math.max(0, d.battery), 24);
    g.fillStyle = '#fff'; g.font = '700 22px ui-monospace'; g.fillText(`${Math.round(d.battery * 100)}%`, x0 + 150, 71);
    g.font = '600 24px system-ui'; g.fillStyle = '#9fb3c8'; g.fillText('LINK', x0, 125);
    g.fillStyle = d.link === 'earth' ? '#3d8bff' : d.link === 'relay' ? '#c8a6ff' : '#ff5a4f';
    g.font = '700 26px system-ui'; g.fillText(d.linkLabel, x0 + 70, 125);
    g.font = '600 24px system-ui'; g.fillStyle = '#9fb3c8'; g.fillText('HDG', x0, 180);
    g.fillStyle = '#fff'; g.font = '700 30px ui-monospace'; g.fillText(`${String(Math.round(d.heading) % 360).padStart(3, '0')}°`, x0 + 70, 182);
    g.font = '600 24px system-ui'; g.fillStyle = '#9fb3c8'; g.fillText('SLP', x0 + 180, 180);
    g.fillStyle = d.slope > 15 ? '#ffb347' : '#fff'; g.font = '700 30px ui-monospace'; g.fillText(`${d.slope.toFixed(0)}°`, x0 + 240, 182);
    g.font = '600 24px system-ui'; g.fillStyle = '#9fb3c8'; g.fillText('PWR', x0, 235);
    g.fillStyle = d.power < 0 ? '#3ad07a' : '#fff'; g.font = '700 30px ui-monospace'; g.fillText(`${(d.power / 1000).toFixed(2)} kW`, x0 + 70, 237);
    g.font = '600 22px system-ui'; g.fillStyle = d.sunVis > 0.5 ? '#ffd34d' : '#8aa0ff';
    g.fillText(d.sunLabel, x0, 290);
    if (d.target) { g.fillStyle = '#ff8a3d'; g.font = '700 24px system-ui'; g.fillText(`▲ ${d.target}`, x0, 340); }
    if (d.airborne) { g.fillStyle = '#ffb347'; g.font = '800 30px system-ui'; g.textAlign = 'center'; g.fillText(d.lbl.ballistic, hx, 40); }
    this.tex.needsUpdate = true;
  }
}

function roundRect(g, x, y, w, h, r) {
  g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath();
}
