// ─────────────────────────────────────────────────────────────────────────────
// Dust.js — «Colas de gallo» (rooster tails) de regolito levantadas por las ruedas.
//
// Física (vacío + gravedad lunar):
//  · Los granos se desprenden de la banda de rodadura (malla) en un ángulo θ detrás
//    del punto de contacto. Respecto del cubo de la rueda salen con la velocidad
//    tangencial de la llanta U = ω·R (más un pequeño patinaje), dirección
//    (−cos θ, +sin θ) en el plano de la rueda; en el marco del suelo se suma la
//    velocidad del vehículo.
//  · Sin aire no hay arrastre ni turbulencia: cada grano sigue una parábola exacta
//    con g = 1,62 m/s² y no queda flotando en nubes. A igual velocidad, el polvo sube
//    ≈6 veces más alto y vuela ≈6 veces más tiempo que en la Tierra
//    (h = v²·sin²θ / 2g ; t = 2·v·sin θ / g).
//  · Guardabarros: los granos cuya trayectoria corta el guardabarros (mitad superior
//    de la rueda) pierden casi toda su energía y caen como una cortina baja detrás de
//    la rueda. Sin guardabarros, las colas pasan por encima de la tripulación
//    (como le ocurrió al Apolo 17 cuando perdió una extensión del guardabarros).
//  · El grano desaparece al tocar el suelo (sin rebote: el regolito es cohesivo).
// ─────────────────────────────────────────────────────────────────────────────
import * as THREE from 'three';
import { G_MOON } from '../physics/LunarPhysicsEngine.js';

const _fw = new THREE.Vector3(), _up = new THREE.Vector3(), _sd = new THREE.Vector3();
const _q = new THREE.Quaternion();
const D2R = Math.PI / 180;

export class Dust {
  constructor(scene, max = 3000) {
    this.max = max;
    this.p = new Float64Array(max * 3); // coordenadas reales (mundo)
    this.v = new Float32Array(max * 3);
    this.alive = new Uint8Array(max);
    this.next = 0;
    this.fenders = true;
    this.overCrew = 0;                  // granos que pasaron sobre la cabina (ensucian el rover)
    this.pos = new Float32Array(max * 3);
    this.col = new Float32Array(max * 3);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3));
    g.setAttribute('color', new THREE.BufferAttribute(this.col, 3));
    this.points = new THREE.Points(g, new THREE.PointsMaterial({
      color: 0x9d9a94, size: 0.032, sizeAttenuation: true, transparent: true, opacity: 0.75,
      depthWrite: false, vertexColors: true,
    }));
    this.points.frustumCulled = false;
    scene.add(this.points);
    this._acc = [0, 0, 0, 0];
    this._f = 0;
  }

  /** Emite granos desde cada rueda en contacto, en proporción a la velocidad de la llanta. */
  emit(physics, dt, intensity = 1) {
    const S = physics.spec, R = S.wheelRadius, Rf = R + 0.07;
    _up.set(0, 1, 0).applyQuaternion(physics.quat);
    const thr = physics.input.throttle;
    for (let w = 0; w < physics.wheels.length; w++) {
      const wh = physics.wheels[w];
      if (!wh.contact) { this._acc[w] = 0; continue; }
      const vLong = wh.spinRate * R;
      // patinaje longitudinal: ~5 % al rodar, mucho más al acelerar con la rueda deslizando
      const slip = 0.05 + (wh.sliding && Math.abs(thr) > 0.1 ? 0.35 : 0);
      const U = Math.abs(vLong) * (1 + slip);
      if (U < 0.25) continue;
      // caudal ∝ velocidad de la llanta (masa de regolito removida por unidad de tiempo)
      this._acc[w] += dt * U * 75 * intensity;
      if (this._acc[w] < 1) continue;
      const dir = Math.sign(vLong) || 1;
      const steer = wh.front ? physics.steerAngle : -physics.steerAngle * 0.45;
      _q.setFromAxisAngle(_up, -steer);
      _fw.set(0, 0, -1).applyQuaternion(physics.quat).applyQuaternion(_q).multiplyScalar(dir);
      _sd.crossVectors(_fw, _up).normalize();
      const c = wh.contactPoint;
      const hx = c.x + _up.x * R, hy = c.y + _up.y * R, hz = c.z + _up.z * R; // cubo de la rueda
      while (this._acc[w] >= 1) {
        this._acc[w] -= 1;
        const i = this.next; this.next = (this.next + 1) % this.max;
        // ángulo de desprendimiento detrás del contacto (más granos sueltan temprano)
        const th = (8 + 112 * Math.pow(Math.random(), 1.6)) * D2R;
        const ct = Math.cos(th), st = Math.sin(th);
        let px = -R * st, py = -R * ct;              // posición en el plano (adelante, arriba) respecto del cubo
        const k = U * (0.75 + Math.random() * 0.3);  // los granos se rezagan algo respecto de la malla
        let ux = -k * ct, uy = k * st;               // velocidad relativa al cubo
        const lat = (Math.random() - 0.5) * 0.25 * U + (Math.random() - 0.5) * 0.3 * Math.abs(physics.angVel.y);
        const off = (Math.random() - 0.5) * S.wheelWidth;
        if (this.fenders) {
          // ¿corta la recta (tramo corto, la gravedad apenas curva) el círculo del guardabarros
          // en su mitad superior? → choca, pierde energía y cae por el borde trasero
          const a = ux * ux + uy * uy, b = 2 * (px * ux + py * uy), cc = px * px + py * py - Rf * Rf;
          const t = (-b + Math.sqrt(Math.max(0, b * b - 4 * a * cc))) / (2 * a);
          if (py + uy * t > -0.03) {
            px = -Rf; py = -0.02 - Math.random() * 0.1;
            ux = -U * (0.05 + Math.random() * 0.2); uy = -Math.random() * 0.3;
          }
        }
        const P = this.p, V = this.v, j = i * 3;
        P[j] = hx + _fw.x * px + _up.x * py + _sd.x * off;
        P[j + 1] = hy + _fw.y * px + _up.y * py + _sd.y * off;
        P[j + 2] = hz + _fw.z * px + _up.z * py + _sd.z * off;
        V[j] = physics.vel.x + _fw.x * ux + _up.x * uy + _sd.x * lat;
        V[j + 1] = physics.vel.y + _fw.y * ux + _up.y * uy + _sd.y * lat;
        V[j + 2] = physics.vel.z + _fw.z * ux + _up.z * uy + _sd.z * lat;
        // tono: regolito gris con leve variación (aglutinados más oscuros)
        const tone = 0.55 + Math.random() * 0.3;
        this.col[j] = this.col[j + 1] = this.col[j + 2] = tone;
        this.alive[i] = 1;
        this._colDirty = true;
      }
    }
  }

  /** Integra las parábolas (vacío: solo gravedad) y retira los granos que tocan el suelo. */
  update(dt, terrain, ox, oz, rover) {
    const P = this.p, Vv = this.v, out = this.pos;
    const f = this._f & 3;
    let over = 0;
    for (let i = 0; i < this.max; i++) {
      const j = i * 3;
      if (!this.alive[i]) { out[j + 1] = -1e6; continue; }
      Vv[j + 1] -= G_MOON * dt;
      P[j] += Vv[j] * dt; P[j + 1] += Vv[j + 1] * dt; P[j + 2] += Vv[j + 2] * dt;
      if ((i & 3) === f) {
        if (Vv[j + 1] < 0 && P[j + 1] < terrain.getHeightAt(P[j], P[j + 2])) this.alive[i] = 0;
        else if (rover && Vv[j + 1] < 0) {
          // grano cayendo dentro de la cabina (≈2 × 2 m, 0,6–1,8 m sobre el chasis)
          const dx = P[j] - rover.x, dz = P[j + 2] - rover.z, dy = P[j + 1] - rover.y;
          if (dx * dx + dz * dz < 1.2 && dy > 0.2 && dy < 1.6) { over++; this.alive[i] = 0; }
        }
      }
      out[j] = P[j] - ox; out[j + 1] = P[j + 1]; out[j + 2] = P[j + 2] - oz;
    }
    this.overCrew += over;
    this._f++;
    this.points.geometry.attributes.position.needsUpdate = true;
    if (this._colDirty) { this.points.geometry.attributes.color.needsUpdate = true; this._colDirty = false; }
  }

  clear() { this.alive.fill(0); this._acc.fill(0); }
}
