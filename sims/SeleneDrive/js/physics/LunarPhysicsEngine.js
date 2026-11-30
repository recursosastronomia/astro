// ─────────────────────────────────────────────────────────────────────────────
// LunarPhysicsEngine.js — Motor físico de "caja blanca" para un rover en 1/6 g
//
//  • Paso fijo dt = 1/60 s con 4 sub-pasos (Δt = 1/240 s), Euler semi-implícito.
//  • Cuerpo rígido 6 GDL (posición, velocidad, cuaternión, velocidad angular).
//  • Suspensión por rueda:  N = max(0, kₛ·Δy − c_d·v_y)   (v_y: velocidad del anclaje sobre el eje de la suspensión)
//    Si las 4 ruedas tienen N = 0 → vuelo balístico (sin tracción ni dirección).
//  • Contacto rueda-regolito: círculo de fricción de Mohr-Coulomb
//        |F_t| ≤ c·A + μ·N,   μ = μ_pico (adherencia) = 0,65  /  μ_cin (derrape) = 0,45
//  • Motores eléctricos con límite de par y de potencia, regulador de velocidad,
//    resistencia a la rodadura en regolito y frenos.
//  • Colisión del chasis (8 esquinas) contra el terreno → vuelcos y golpes.
// Todas las magnitudes en SI. Ejes del mundo: Y arriba, −Z norte de cuadrícula.
// ─────────────────────────────────────────────────────────────────────────────
import * as THREE from 'three';

export const G_MOON = 1.62;

export const ROVER_SPEC = {
  mass: 900,                 // kg (rover + tripulación + carga)
  dims: { w: 2.1, h: 0.9, l: 3.3 },
  wheelRadius: 0.41,
  wheelWidth: 0.26,
  mounts: [                  // anclajes (marco del cuerpo; −Z adelante)
    { x: -1.0, y: -0.25, z: -1.25, front: true },
    { x: 1.0, y: -0.25, z: -1.25, front: true },
    { x: -1.0, y: -0.25, z: 1.25, front: false },
    { x: 1.0, y: -0.25, z: 1.25, front: false },
  ],
  restLength: 0.5,
  maxTravel: 0.42,
  ks: 3200,                  // N/m por rueda
  cd: 900,                   // N·s/m por rueda
  muPeak: 0.65,
  muKin: 0.45,
  cohesionN: 14,             // c·A (cohesión del regolito × área de contacto) [N]
  rollingCoef: 0.045,        // resistencia a la rodadura en regolito
  motorForce: 420,           // N por rueda (límite de par / radio)
  motorPower: 1100,          // W por rueda (límite mecánico)
  brakeForce: 700,           // N por rueda
  maxSteer: 26 * Math.PI / 180,
  vMaxGovernor: 15 / 3.6,    // m/s — velocidad máxima segura recomendada en llano
  vMaxOverride: 19 / 3.6,
  baseLoadW: 180,            // aviónica + calefacción
  ledW: 160,
};

const _v = new THREE.Vector3(), _w = new THREE.Vector3(), _r = new THREE.Vector3(), _f = new THREE.Vector3();
const _n = new THREE.Vector3(), _fw = new THREE.Vector3(), _sd = new THREE.Vector3(), _up = new THREE.Vector3();
const _q = new THREE.Quaternion(), _m3 = new THREE.Matrix3(), _tmp = new THREE.Vector3();

export class LunarPhysicsEngine {
  constructor(terrain, spec = ROVER_SPEC) {
    this.terrain = terrain;
    this.spec = spec;
    this.dt = 1 / 60;
    this.substeps = 4;
    this.acc = 0;
    const { w, h, l } = spec.dims, m = spec.mass;
    this.Ibody = new THREE.Vector3(m / 12 * (h * h + l * l), m / 12 * (w * w + l * l), m / 12 * (w * w + h * h));
    this.pos = new THREE.Vector3();
    this.vel = new THREE.Vector3();
    this.quat = new THREE.Quaternion();
    this.angVel = new THREE.Vector3();
    this.input = { throttle: 0, brake: 0, steer: 0, override: false };
    this.steerAngle = 0;
    this.wheels = spec.mounts.map((mt) => ({
      mount: new THREE.Vector3(mt.x, mt.y, mt.z), front: mt.front,
      compression: 0, N: 0, contact: false, sliding: false, spin: 0, spinRate: 0, slip: 0,
      contactPoint: new THREE.Vector3(),
    }));
    this.corners = [];
    for (const sx of [-1, 1]) for (const sy of [-1, 1]) for (const sz of [-1, 1]) {
      this.corners.push(new THREE.Vector3(sx * w / 2, sy * h / 2 + 0.15, sz * l / 2));
    }
    this.telemetry = {
      speed: 0, speedSigned: 0, airborne: false, airTime: 0, pitch: 0, roll: 0, slope: 0,
      drift: 0, sliding: false, power: 0, impact: 0, lastLandingSpeed: 0, chassisHit: 0,
      upDot: 1, wheelsOnGround: 4, distance: 0,
    };
  }

  /** Coloca el rover sobre el terreno en (x, z) mirando hacia `headingRad` (rumbo de cuadrícula). */
  reset(x, z, headingRad = 0) {
    // altura segura: máximo del terreno bajo la huella del rover (evita aparecer dentro de una roca)
    let h = -1e9;
    for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) h = Math.max(h, this.terrain.getHeightAt(x + i * 0.9, z + j * 1.0));
    this.pos.set(x, h + this.spec.wheelRadius + this.spec.restLength + 0.1, z);
    this.vel.set(0, 0, 0);
    this.angVel.set(0, 0, 0);
    // rumbo: 0 = −Z. Rotación alrededor de Y (sentido horario visto desde arriba → ángulo negativo)
    this.quat.setFromAxisAngle(new THREE.Vector3(0, 1, 0), -headingRad);
    const s = this.terrain.getSlopeAt(x, z);
    const qAlign = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(s.nx, s.ny, s.nz));
    this.quat.premultiply(qAlign);
    for (const wh of this.wheels) { wh.compression = 0; wh.N = 0; }
    this.telemetry.airTime = 0;
    this.acc = 0;
  }

  step(frameDt) {
    this.acc += Math.min(frameDt, 0.1);
    let n = 0;
    while (this.acc >= this.dt && n < 6) {
      const h = this.dt / this.substeps;
      for (let i = 0; i < this.substeps; i++) this._substep(h);
      this.acc -= this.dt; n++;
    }
    if (n === 6) this.acc = 0;
    this._updateTelemetry();
  }

  _toWorld(local, out) { return out.copy(local).applyQuaternion(this.quat).add(this.pos); }

  _pointVel(pWorld, out) {
    _r.subVectors(pWorld, this.pos);
    return out.crossVectors(this.angVel, _r).add(this.vel);
  }

  _substep(h) {
    const S = this.spec, T = this.terrain, inp = this.input;
    const force = new THREE.Vector3(0, -S.mass * G_MOON, 0);
    const torque = new THREE.Vector3();
    _up.set(0, 1, 0).applyQuaternion(this.quat);
    const fwdBody = _tmp.set(0, 0, -1).applyQuaternion(this.quat).clone();

    // dirección con límite de velocidad angular y sensibilidad a la velocidad
    const spd = this.vel.length();
    const steerLimit = S.maxSteer * (1 / (1 + spd * 0.12));
    const target = inp.steer * steerLimit;
    const rate = 1.6 * h;
    this.steerAngle += Math.max(-rate, Math.min(rate, target - this.steerAngle));

    let power = 0, contacts = 0, anySlide = false, slideSum = 0;
    const vmax = inp.override ? S.vMaxOverride : S.vMaxGovernor;

    for (const wh of this.wheels) {
      const M = this._toWorld(wh.mount, new THREE.Vector3());
      // longitud de suspensión hasta el suelo (rayo a lo largo de −up del cuerpo)
      const d = _up.clone().negate();
      let L = S.restLength + S.wheelRadius;
      let px = M.x + d.x * L, pz = M.z + d.z * L;
      for (let it = 0; it < 2; it++) {
        const g = T.getHeightAt(px, pz);
        const denom = Math.max(0.2, -d.y);
        L = (M.y - g) / denom;
        px = M.x + d.x * L; pz = M.z + d.z * L;
      }
      const full = S.restLength + S.wheelRadius;
      let comp = full - L;
      wh.contact = comp > 0;
      if (!wh.contact) {
        wh.compression = Math.max(0, wh.compression - h * 3); wh.N = 0; wh.sliding = false;
        wh.spinRate *= 0.999;
        continue;
      }
      contacts++;
      comp = Math.min(comp, S.maxTravel + 0.25);
      const vM = this._pointVel(M, new THREE.Vector3());
      const vy = vM.dot(_up);                // velocidad del anclaje sobre el eje (positiva hacia arriba)
      let N = S.ks * comp - S.cd * vy;       // N = kₛ·Δy − c_d·v_y
      if (comp > S.maxTravel) N += 60000 * (comp - S.maxTravel) - 3000 * Math.min(0, vy); // tope de goma
      N = Math.max(0, N);
      wh.compression = Math.min(comp, S.maxTravel);
      wh.N = N;

      const cp = new THREE.Vector3(px, T.getHeightAt(px, pz), pz);
      wh.contactPoint.copy(cp);
      const sl = T.getSlopeAt(px, pz, 0.35);
      _n.set(sl.nx, sl.ny, sl.nz);
      const Fn = _up.clone().multiplyScalar(N);

      // marco de contacto
      const steer = wh.front ? this.steerAngle : -this.steerAngle * 0.45;
      _q.setFromAxisAngle(_up, -steer);
      _fw.copy(fwdBody).applyQuaternion(_q);
      _fw.addScaledVector(_n, -_fw.dot(_n)).normalize();
      _sd.crossVectors(_fw, _n).normalize();
      const vc = this._pointVel(cp, new THREE.Vector3());
      const vLong = vc.dot(_fw), vLat = vc.dot(_sd);
      const mEff = S.mass / 4;

      // tracción
      let fLong = 0;
      const thr = inp.throttle;
      if (Math.abs(thr) > 0.01) {
        const dir = Math.sign(thr);
        const vAlong = vLong * dir;
        let F = S.motorForce * Math.abs(thr);
        if (vAlong > 0.3) F = Math.min(F, S.motorPower / vAlong);
        if (!inp.override) F = Math.min(F, 0.92 * (S.cohesionN + S.muPeak * N)); // control de tracción
        const lim = dir > 0 ? vmax : vmax * 0.4;
        if (vAlong > lim) F *= Math.max(0, 1 - (vAlong - lim) * 4);
        fLong += dir * F;
        power += Math.abs(F * vLong) / 0.82 + Math.abs(F) * 0.05;
      }
      // frenos + rodadura
      const stopF = (mEff * Math.abs(vLong)) / h;
      if (inp.brake > 0.01) fLong -= Math.sign(vLong) * Math.min(S.brakeForce * inp.brake, stopF);
      fLong -= Math.sign(vLong) * Math.min(S.rollingCoef * N, stopF * 0.5);
      // regeneración al frenar
      if (inp.brake > 0.01) power -= Math.abs(vLong) * S.brakeForce * inp.brake * 0.15;
      // lateral (rigidez de deriva) limitada a detener el deslizamiento en este sub-paso
      let fLat = -Math.sign(vLat) * Math.min(Math.abs(vLat) * 2600, (mEff * Math.abs(vLat)) / h);

      // círculo de fricción de Mohr-Coulomb
      const mu = wh.sliding ? S.muKin : S.muPeak;
      const fMax = S.cohesionN + mu * N;
      const fMag = Math.hypot(fLong, fLat);
      wh.sliding = fMag > fMax;
      if (wh.sliding) {
        const k = (S.cohesionN + S.muKin * N) / fMag;
        fLong *= k; fLat *= k; anySlide = true;
      }
      slideSum += Math.abs(vLat);
      wh.slip = Math.abs(vLat);

      _f.copy(Fn).addScaledVector(_fw, fLong).addScaledVector(_sd, fLat);
      force.add(_f);
      _r.subVectors(cp, this.pos);
      torque.add(_w.crossVectors(_r, _f));

      // giro visual de la rueda
      wh.spinRate = vLong / S.wheelRadius;
    }

    // colisión del chasis
    let hit = 0;
    for (const c of this.corners) {
      const P = this._toWorld(c, new THREE.Vector3());
      const g = T.getHeightAt(P.x, P.z);
      const pen = g - P.y;
      if (pen > 0) {
        const vP = this._pointVel(P, new THREE.Vector3());
        const sl = T.getSlopeAt(P.x, P.z, 0.5);
        _n.set(sl.nx, sl.ny, sl.nz);
        const vn = vP.dot(_n);
        const Fn = Math.min(S.mass * G_MOON * 5, Math.max(0, 90000 * pen - 6000 * vn));
        const vt = vP.clone().addScaledVector(_n, -vn);
        const vtL = vt.length();
        _f.copy(_n).multiplyScalar(Fn);
        if (vtL > 1e-3) _f.addScaledVector(vt, -Math.min(0.6 * Fn, (S.mass / 8) * vtL / h) / vtL);
        force.add(_f);
        _r.subVectors(P, this.pos);
        torque.add(_w.crossVectors(_r, _f));
        hit = Math.max(hit, -vn);
      }
    }

    // integración (Euler semi-implícito)
    this.vel.addScaledVector(force, h / S.mass);
    this.pos.addScaledVector(this.vel, h);
    // torque → aceleración angular en el marco del cuerpo
    const qInv = this.quat.clone().invert();
    const tB = torque.clone().applyQuaternion(qInv);
    const wB = this.angVel.clone().applyQuaternion(qInv);
    const I = this.Ibody;
    const Iw = new THREE.Vector3(I.x * wB.x, I.y * wB.y, I.z * wB.z);
    const gyro = new THREE.Vector3().crossVectors(wB, Iw);
    wB.x += ((tB.x - gyro.x) / I.x) * h;
    wB.y += ((tB.y - gyro.y) / I.y) * h;
    wB.z += ((tB.z - gyro.z) / I.z) * h;
    this.angVel.copy(wB.applyQuaternion(this.quat));
    this.angVel.multiplyScalar(1 - 0.02 * h); // pérdidas internas mínimas
    const wl = this.angVel.length();
    if (wl > 1e-9) {
      _q.setFromAxisAngle(_tmp.copy(this.angVel).divideScalar(wl), wl * h);
      this.quat.premultiply(_q).normalize();
    }
    for (const wh of this.wheels) wh.spin += wh.spinRate * h;

    // telemetría por sub-paso
    const tl = this.telemetry;
    const wasAir = tl.airborne;
    tl.airborne = contacts === 0;
    if (tl.airborne) tl.airTime += h;
    if (wasAir && !tl.airborne) {
      tl.lastLandingSpeed = Math.max(0, -this.vel.y);
      tl.impact = Math.max(tl.impact, tl.lastLandingSpeed);
      tl.landedAfter = tl.airTime;
      tl.airTime = 0;
    }
    tl.chassisHit = Math.max(tl.chassisHit, hit);
    tl.wheelsOnGround = contacts;
    tl.sliding = anySlide;
    tl.drift = slideSum / 4;
    tl.power = Math.max(-300, power) + S.baseLoadW;
    tl.distance += this.vel.length() * h;
  }

  _updateTelemetry() {
    const tl = this.telemetry;
    const fwd = new THREE.Vector3(0, 0, -1).applyQuaternion(this.quat);
    const right = new THREE.Vector3(1, 0, 0).applyQuaternion(this.quat);
    const up = new THREE.Vector3(0, 1, 0).applyQuaternion(this.quat);
    tl.speed = Math.hypot(this.vel.x, this.vel.y, this.vel.z);
    tl.speedSigned = this.vel.dot(fwd);
    tl.pitch = Math.asin(Math.max(-1, Math.min(1, fwd.y))) * 180 / Math.PI;
    tl.roll = Math.asin(Math.max(-1, Math.min(1, right.y))) * -180 / Math.PI;
    tl.upDot = up.y;
    tl.heading = (Math.atan2(fwd.x, -fwd.z) * 180 / Math.PI + 360) % 360;
    tl.slope = this.terrain.getSlopeAt(this.pos.x, this.pos.z, 1).deg;
    tl.tilt = Math.acos(Math.max(-1, Math.min(1, up.y))) * 180 / Math.PI;
  }

  /** Consume y reinicia el máximo de impacto acumulado (para eventos de juego). */
  takeImpact() {
    const t = this.telemetry, v = Math.max(t.impact, t.chassisHit);
    t.impact = 0; t.chassisHit = 0;
    return v;
  }
}
