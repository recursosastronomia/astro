// ─────────────────────────────────────────────────────────────────────────────
// CameraRig.js — Sistema dual de cámaras
//  • COCKPIT_POV: primera persona desde el puesto del conductor, estabilizada
//    (filtro de paso bajo sobre cabeceo/alabeo y resorte vertical para los rebotes en 1/6 g);
//    se puede mirar alrededor arrastrando el dedo o el ratón (doble toque = centrar).
//  • CHASE_CAM: persecución estilo carreras con resorte-amortiguador, FOV dinámico
//    según velocidad y detección de colisión con el terreno.
// ─────────────────────────────────────────────────────────────────────────────
import * as THREE from 'three';

export const CAM_MODES = ['COCKPIT_POV', 'CHASE_CAM'];

export class CameraRig {
  constructor(camera, dom) {
    this.camera = camera;
    this.mode = 'CHASE_CAM';
    this.look = { yaw: 0, pitch: 0 };
    this.chase = { pos: new THREE.Vector3(), vel: new THREE.Vector3(), init: false, dist: 9, height: 3.2 };
    this.cockpitQuat = new THREE.Quaternion();
    this.cockpitBob = 0; this.cockpitBobV = 0; this.cockpitPrevY = null;
    this._drag = null;
    const down = (x, y, id) => { this._drag = { x, y, id }; };
    const move = (x, y, id) => {
      if (!this._drag || this._drag.id !== id) return;
      const dx = x - this._drag.x, dy = y - this._drag.y;
      this._drag.x = x; this._drag.y = y;
      this.look.yaw -= dx * 0.005; this.look.pitch -= dy * 0.004;
      this.look.pitch = Math.max(-1.1, Math.min(0.9, this.look.pitch));
      this.look.yaw = Math.max(-2.6, Math.min(2.6, this.look.yaw));
    };
    const up = () => { this._drag = null; };
    dom.addEventListener('pointerdown', (e) => { if (e.target === dom) down(e.clientX, e.clientY, e.pointerId); });
    window.addEventListener('pointermove', (e) => move(e.clientX, e.clientY, e.pointerId));
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', up);
    dom.addEventListener('dblclick', () => this.recenter());
    let lastTap = 0;
    dom.addEventListener('pointerup', (e) => {
      if (e.pointerType !== 'touch') return;
      const t = performance.now(); if (t - lastTap < 300) this.recenter(); lastTap = t;
    });
  }

  recenter() { this.look.yaw = 0; this.look.pitch = 0; }
  toggle() { this.mode = this.mode === 'CHASE_CAM' ? 'COCKPIT_POV' : 'CHASE_CAM'; this.chase.init = false; this.recenter(); return this.mode; }

  /**
   * @param rover RoverModel (root en coordenadas de escena)
   * @param speed m/s
   * @param groundAt (xScene, zScene) → altura del terreno (para colisión de cámara)
   */
  update(dt, rover, physics, speed, groundAt) {
    const cam = this.camera;
    if (this.mode === 'COCKPIT_POV') {
      cam.near = 0.08;
      // estabilización: el cuaternión de la cámara sigue al del rover con retardo
      const k = 1 - Math.exp(-dt * 7);
      this.cockpitQuat.slerp(physics.quat, k);
      if (this.cockpitQuat.dot(physics.quat) < 0.7) this.cockpitQuat.copy(physics.quat);
      const eye = rover.eye.getWorldPosition(new THREE.Vector3());
      // resorte vertical que amortigua los rebotes
      if (this.cockpitPrevY === null) this.cockpitPrevY = eye.y;
      const target = eye.y;
      // subpasos fijos (≤ 1/120 s): con cuadros largos (equipos lentos) el resorte no oscila
      const nb = Math.max(1, Math.ceil(dt * 120)), hb = dt / nb;
      for (let i = 0; i < nb; i++) {
        const a = 140 * (target - this.cockpitPrevY) - 18 * this.cockpitBobV;
        this.cockpitBobV += a * hb; this.cockpitPrevY += this.cockpitBobV * hb;
      }
      if (Math.abs(target - this.cockpitPrevY) > 0.25) this.cockpitPrevY = target - Math.sign(target - this.cockpitPrevY) * 0.25;
      cam.position.set(eye.x, this.cockpitPrevY, eye.z);
      const qLook = new THREE.Quaternion().setFromEuler(new THREE.Euler(this.look.pitch - 0.06, this.look.yaw, 0, 'YXZ'));
      cam.quaternion.copy(this.cockpitQuat).multiply(qLook);
      cam.fov += (68 - cam.fov) * Math.min(1, dt * 4);
    } else {
      cam.near = 0.25;
      this.cockpitPrevY = null;
      const target = rover.root.position;
      const fwd = new THREE.Vector3(0, 0, -1).applyQuaternion(physics.quat);
      fwd.y = 0; if (fwd.lengthSq() < 1e-4) fwd.set(0, 0, -1); fwd.normalize();
      // órbita manual alrededor del rover
      const yawQ = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), this.look.yaw);
      fwd.applyQuaternion(yawQ);
      const dist = this.chase.dist + speed * 0.35;
      const height = this.chase.height + this.look.pitch * -4;
      const desired = target.clone().addScaledVector(fwd, -dist); desired.y += Math.max(1.2, height);
      const C = this.chase;
      if (!C.init) { C.pos.copy(desired); C.vel.set(0, 0, 0); C.init = true; }
      // resorte-amortiguador crítico
      const ks = 28, cd = 2 * Math.sqrt(ks);
      const nc = Math.max(1, Math.ceil(dt * 120)), hc = dt / nc, acc = new THREE.Vector3();
      for (let i = 0; i < nc; i++) {
        acc.copy(desired).sub(C.pos).multiplyScalar(ks).addScaledVector(C.vel, -cd);
        C.vel.addScaledVector(acc, hc); C.pos.addScaledVector(C.vel, hc);
      }
      // colisión con el terreno
      const g = groundAt(C.pos.x, C.pos.z) + 1.1;
      if (C.pos.y < g) { C.pos.y = g; if (C.vel.y < 0) C.vel.y = 0; }
      cam.position.copy(C.pos);
      cam.lookAt(target.x, target.y + 1.0, target.z);
      const fovT = 62 + Math.min(14, speed * 2.6);
      cam.fov += (fovT - cam.fov) * Math.min(1, dt * 3);
    }
    cam.updateProjectionMatrix();
  }
}
