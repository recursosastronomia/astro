// ─────────────────────────────────────────────────────────────────────────────
// RoverModel.js — Rover lunar TRIPULADO, modelo procedural detallado (sin archivos externos)
//
// Inspirado en el LRV de Apolo y en los conceptos de vehículo de terreno lunar (LTV) de Artemis:
//   • chasis tubular de tres secciones, piso, bandejas de baterías con aislante dorado y radiadores
//   • dos astronautas con traje, mochila de soporte vital y casco con visor dorado;
//     el conductor mueve el brazo con la palanca en T (dirección + acelerador) según la entrada real
//   • ruedas de malla metálica con galones, suspensión de doble brazo que sigue a la física
//   • antena paraguas de alta ganancia (apunta a la Tierra o al relé), antena helicoidal de
//     baja ganancia, cámara de TV en mástil, paneles solares orientables, portaherramientas trasero
//   • barra de focos LED, luces de estado y polvo que se acumula con los kilómetros
// Interfaz igual a la versión anterior (root, eye, dashAnchor, wheelGroups, setLeds, update).
// −Z = adelante, +Y = arriba (marco del cuerpo).
// ─────────────────────────────────────────────────────────────────────────────
import * as THREE from 'three';
import { ROVER_SPEC } from '../physics/LunarPhysicsEngine.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const UP = new THREE.Vector3(0, 1, 0);

export class RoverModel {
  /** @param mk función (params) → material estándar preparado para CSM
   *  @param opts { low: true } para equipos modestos (menos detalle) */
  constructor(scene, mk, opts = {}) {
    this.low = !!opts.low;
    this.root = new THREE.Group();
    this.body = new THREE.Group();
    this.root.add(this.body);
    scene.add(this.root);
    const S = ROVER_SPEC;
    this.dustables = [];

    // ── materiales ───────────────────────────────────────────────────────
    const M = {
      alu: mk({ color: 0xc3c7cc, metalness: 0.8, roughness: 0.32 }),
      aluDark: mk({ color: 0x8b9098, metalness: 0.75, roughness: 0.4 }),
      gold: mk({ color: 0xd9a441, metalness: 0.95, roughness: 0.22, map: crinkleTexture() }),
      white: mk({ color: 0xeeeeea, metalness: 0.05, roughness: 0.55, side: THREE.DoubleSide }),
      rad: mk({ color: 0xf4f6f8, metalness: 0.35, roughness: 0.12 }),
      dark: mk({ color: 0x1e2024, metalness: 0.3, roughness: 0.65 }),
      floor: mk({ color: 0x9fa4aa, metalness: 0.6, roughness: 0.5 }),
      orange: mk({ color: 0xe0582c, metalness: 0.1, roughness: 0.6 }),
      webbing: mk({ color: 0x3a3f47, metalness: 0.1, roughness: 0.9, map: webbingTexture(), transparent: false }),
      mesh: mk({ color: 0xa9aeb4, metalness: 0.85, roughness: 0.4, map: wireTexture(), alphaTest: 0.45, side: THREE.DoubleSide }),
      chevron: mk({ color: 0x6f747a, metalness: 0.9, roughness: 0.35 }),
      panel: mk({ color: 0x223a78, metalness: 0.5, roughness: 0.22, map: cellTexture(), emissive: 0x020612 }),
      suit: mk({ color: 0xf2f1ec, metalness: 0.0, roughness: 0.85 }),
      suitShade: mk({ color: 0xd9d8d2, metalness: 0.0, roughness: 0.9 }),
      glove: mk({ color: 0x6d6f73, metalness: 0.05, roughness: 0.8 }),
      boot: mk({ color: 0xb9bab6, metalness: 0.05, roughness: 0.85 }),
      visor: mk({ color: 0xc8962e, metalness: 1.0, roughness: 0.06 }),
      red: mk({ color: 0xc0262d, metalness: 0.1, roughness: 0.6 }),
      blue: mk({ color: 0x2357b8, metalness: 0.1, roughness: 0.6 }),
      lens: mk({ color: 0x0c0e12, metalness: 0.9, roughness: 0.05 }),
    };
    this.M = M;
    for (const k of ['white', 'suit', 'suitShade', 'boot', 'rad', 'alu', 'floor']) {
      this.dustables.push({ m: M[k], base: M[k].color.clone() });
    }
    const screenMat = new THREE.MeshBasicMaterial({ color: 0x2bd47a, toneMapped: false });
    const statusMat = new THREE.MeshBasicMaterial({ color: 0x33ff88, toneMapped: false });
    this.statusMat = statusMat;

    // ── utilidades ───────────────────────────────────────────────────────
    const add = (geo, mat, parent = this.body, pos, rot) => {
      const o = new THREE.Mesh(geo, mat);
      if (pos) o.position.copy(pos);
      if (rot) o.rotation.set(rot.x || 0, rot.y || 0, rot.z || 0);
      o.castShadow = true; o.receiveShadow = true;
      parent.add(o); return o;
    };
    const box = (w, h, l, mat, x, y, z, parent) => add(new THREE.BoxGeometry(w, h, l), mat, parent, V(x, y, z));
    const tube = (a, b, r, mat = M.alu, parent = this.body, seg = 8) => {
      const d = new THREE.Vector3().subVectors(b, a); const L = d.length();
      const o = add(new THREE.CylinderGeometry(r, r, L, seg), mat, parent);
      o.position.copy(a).addScaledVector(d, 0.5);
      o.quaternion.setFromUnitVectors(UP, d.normalize());
      return o;
    };
    this._tube = tube;

    // ── chasis de tres secciones ────────────────────────────────────────
    const yR = -0.02; // altura de los largueros
    for (const sx of [-0.9, 0.9]) {
      tube(V(sx, yR, -1.55), V(sx, yR, 1.55), 0.035);                    // larguero
      tube(V(sx * 0.98, yR + 0.12, -1.5), V(sx * 0.98, yR + 0.12, 1.5), 0.02); // larguero superior
      for (const z of [-1.5, -0.55, 0.55, 1.5]) tube(V(sx, yR, z), V(sx * 0.98, yR + 0.12, z), 0.018);
    }
    for (const z of [-1.55, -0.55, 0.55, 1.55]) tube(V(-0.9, yR, z), V(0.9, yR, z), 0.03); // travesaños
    // bisagras entre secciones (el LRV se plegaba)
    for (const sx of [-0.9, 0.9]) for (const z of [-0.55, 0.55]) add(new THREE.CylinderGeometry(0.05, 0.05, 0.1, 12), M.aluDark, this.body, V(sx, yR, z), { z: Math.PI / 2 });
    // piso del puesto central (rejilla) y paneles
    box(1.74, 0.025, 1.08, M.floor, 0, 0.01, 0);
    if (!this.low) for (let i = -4; i <= 4; i++) box(0.012, 0.02, 1.06, M.aluDark, i * 0.19, 0.03, 0);
    box(1.74, 0.025, 0.9, M.floor, 0, 0.0, -1.05);
    box(1.74, 0.025, 0.9, M.floor, 0, 0.0, 1.05);

    // ── sección delantera: baterías, electrónica, radiadores ───────────
    box(0.72, 0.26, 0.62, M.gold, -0.44, 0.15, -1.12);
    box(0.72, 0.26, 0.62, M.gold, 0.44, 0.15, -1.12);
    for (const sx of [-0.44, 0.44]) {
      box(0.66, 0.02, 0.56, M.rad, sx, 0.29, -1.12);                        // cubierta-radiador (espejo)
      if (!this.low) for (let i = 0; i < 6; i++) box(0.64, 0.006, 0.012, M.aluDark, sx, 0.302, -1.36 + i * 0.095);
    }
    box(1.5, 0.12, 0.18, M.white, 0, 0.12, -1.5);                            // morro / caja de focos
    // barra de focos LED + luces de estado
    this.leds = [];
    const ledMat = new THREE.MeshBasicMaterial({ color: 0x333333, toneMapped: false });
    this.ledMat = ledMat;
    box(1.3, 0.07, 0.06, M.dark, 0, 0.36, -1.47);
    tube(V(-0.66, 0.06, -1.47), V(-0.66, 0.36, -1.47), 0.015, M.aluDark);
    tube(V(0.66, 0.06, -1.47), V(0.66, 0.36, -1.47), 0.015, M.aluDark);
    for (const sx of [-0.45, -0.15, 0.15, 0.45]) {
      const lens = new THREE.Mesh(new THREE.PlaneGeometry(0.22, 0.045), ledMat);
      lens.position.set(sx, 0.36, -1.502); lens.rotation.y = Math.PI; this.body.add(lens);
    }
    for (const sx of [-0.55, 0.55]) {
      const sp = new THREE.SpotLight(0xeef4ff, 0, 160, 0.55, 0.45, 1.6);
      sp.position.set(sx, 0.36, -1.52);
      sp.target.position.set(sx * 1.6, -0.6, -12);
      this.body.add(sp); this.body.add(sp.target);
      this.leds.push(sp);
    }
    for (const [x, z] of [[-0.86, -1.5], [0.86, -1.5], [-0.86, 1.5], [0.86, 1.5]]) {
      const l = new THREE.Mesh(new THREE.SphereGeometry(0.022, 8, 6), statusMat); l.position.set(x, 0.16, z); this.body.add(l);
    }

    // ── puesto de mando: asientos, consola, palanca en T ───────────────
    const seat = (sx) => {
      const g = new THREE.Group(); g.position.set(sx, 0.03, 0.05); this.body.add(g);
      // estructura tubular
      for (const dx of [-0.24, 0.24]) {
        tube(V(dx, 0.0, -0.2), V(dx, 0.3, -0.18), 0.018, M.alu, g);
        tube(V(dx, 0.0, 0.22), V(dx, 0.3, 0.2), 0.018, M.alu, g);
        tube(V(dx, 0.3, -0.25), V(dx, 0.3, 0.22), 0.018, M.alu, g);
        tube(V(dx, 0.3, 0.22), V(dx, 0.82, 0.32), 0.018, M.alu, g);
      }
      tube(V(-0.24, 0.82, 0.32), V(0.24, 0.82, 0.32), 0.018, M.alu, g);
      add(new THREE.BoxGeometry(0.48, 0.02, 0.46), M.webbing, g, V(0, 0.31, -0.02));   // asiento de cinchas
      add(new THREE.BoxGeometry(0.48, 0.5, 0.02), M.webbing, g, V(0, 0.56, 0.27), { x: -0.19 });
      // cinturones naranjas y apoyapiés
      add(new THREE.BoxGeometry(0.05, 0.5, 0.012), M.orange, g, V(-0.12, 0.55, 0.12), { x: -0.2, z: 0.35 });
      add(new THREE.BoxGeometry(0.05, 0.5, 0.012), M.orange, g, V(0.12, 0.55, 0.12), { x: -0.2, z: -0.35 });
      tube(V(-0.2, 0.06, -0.72), V(0.2, 0.06, -0.72), 0.02, M.aluDark, g);
      add(new THREE.BoxGeometry(0.4, 0.015, 0.16), M.webbing, g, V(0, 0.07, -0.66), { x: 0.5 });
      return g;
    };
    seat(-0.43); seat(0.43);
    // consola central con pantallas y palanca en T
    box(0.2, 0.36, 0.22, M.dark, 0, 0.21, -0.5);
    const cons = new THREE.Group(); cons.position.set(0.18, 0.46, -0.64); cons.rotation.x = -0.6; this.body.add(cons);
    add(new THREE.BoxGeometry(0.62, 0.3, 0.05), M.dark, cons);
    if (!this.low) {
      for (const [x, y, w, h] of [[-0.18, 0.04, 0.2, 0.14], [0.07, 0.04, 0.22, 0.14], [0.0, -0.1, 0.5, 0.04]]) {
        const scr = new THREE.Mesh(new THREE.PlaneGeometry(w, h), screenMat); scr.position.set(x, y, 0.026); cons.add(scr);
      }
      for (let i = 0; i < 6; i++) { const b = new THREE.Mesh(new THREE.CircleGeometry(0.012, 10), i % 2 ? statusMat : new THREE.MeshBasicMaterial({ color: 0xffb347, toneMapped: false })); b.position.set(-0.25 + i * 0.1, 0.12, 0.027); cons.add(b); }
    }
    this.screenMat = screenMat;
    // palanca en T (entre los asientos)
    this.tHandle = new THREE.Group(); this.tHandle.position.set(0, 0.45, -0.36); this.body.add(this.tHandle);
    add(new THREE.CylinderGeometry(0.05, 0.06, 0.06, 12), M.dark, this.tHandle);
    this.tStick = new THREE.Group(); this.tHandle.add(this.tStick);
    add(new THREE.CylinderGeometry(0.014, 0.014, 0.22, 8), M.aluDark, this.tStick, V(0, 0.11, 0));
    add(new THREE.CylinderGeometry(0.022, 0.022, 0.16, 10), M.dark, this.tStick, V(0, 0.23, 0), { z: Math.PI / 2 });

    // arco antivuelco y montantes (marco de cabina minimalista)
    tube(V(-0.92, 0.05, 0.62), V(-0.92, 1.4, 0.62), 0.024); tube(V(0.92, 0.05, 0.62), V(0.92, 1.4, 0.62), 0.024);
    tube(V(-0.92, 1.4, 0.62), V(0.92, 1.4, 0.62), 0.024);
    tube(V(-0.92, 0.05, -1.2), V(-0.84, 1.36, -0.45), 0.018); tube(V(0.92, 0.05, -1.2), V(0.84, 1.36, -0.45), 0.018);
    this.frontBar = tube(V(-0.84, 1.36, -0.45), V(0.84, 1.36, -0.45), 0.018); // se oculta en la vista de cabina
    tube(V(-0.84, 1.36, -0.45), V(-0.92, 1.4, 0.62), 0.018); tube(V(0.84, 1.36, -0.45), V(0.92, 1.4, 0.62), 0.018);

    // ── comunicaciones: antena paraguas, baja ganancia, cámara de TV ───
    tube(V(-0.72, 0.1, 1.3), V(-0.72, 1.62, 1.3), 0.022, M.aluDark);
    this.antenna = new THREE.Group(); this.antenna.position.set(-0.72, 1.68, 1.3); this.body.add(this.antenna);
    const dishG = new THREE.Group(); this.antenna.add(dishG); dishG.position.z = 0.02;
    const dish = add(new THREE.ConeGeometry(0.48, 0.16, this.low ? 12 : 24, 1, true), M.mesh, dishG, V(0, 0, -0.08), { x: -Math.PI / 2 });
    dish.castShadow = true;
    if (!this.low) for (let i = 0; i < 12; i++) { // varillas del paraguas
      const a = (i / 12) * Math.PI * 2;
      tube(V(0, 0, 0), V(Math.cos(a) * 0.48, Math.sin(a) * 0.48, -0.16), 0.005, M.alu, dishG, 4);
    }
    tube(V(0, 0, 0), V(0, 0, -0.42), 0.008, M.alu, dishG, 6);            // alimentador
    add(new THREE.SphereGeometry(0.025, 8, 6), M.white, dishG, V(0, 0, -0.43));
    // baja ganancia (helicoidal)
    tube(V(0.84, 0.05, 0.62), V(0.84, 1.42, 0.62), 0.016, M.aluDark);
    const helix = new THREE.Mesh(new THREE.TubeGeometry(new HelixCurve(0.05, 0.45, 7), this.low ? 40 : 120, 0.006, 5), M.alu);
    helix.position.set(0.84, 1.42, 0.62); this.body.add(helix);
    // cámara de TV en mástil, con giro y cabeceo
    tube(V(0.55, 0.3, -1.3), V(0.55, 0.56, -1.3), 0.02, M.aluDark);
    this.tvCam = new THREE.Group(); this.tvCam.position.set(0.55, 0.6, -1.3); this.body.add(this.tvCam);
    add(new THREE.BoxGeometry(0.16, 0.12, 0.28), M.white, this.tvCam);
    add(new THREE.CylinderGeometry(0.04, 0.045, 0.06, 14), M.lens, this.tvCam, V(0, 0, -0.17), { x: Math.PI / 2 });
    add(new THREE.BoxGeometry(0.17, 0.015, 0.3), M.gold, this.tvCam, V(0, 0.067, 0));

    // ── sección trasera: portaherramientas, paneles solares ────────────
    box(1.5, 0.06, 0.7, M.aluDark, 0, 0.08, 1.12);                         // bandeja
    box(0.55, 0.36, 0.42, M.gold, -0.45, 0.29, 1.05);                      // caja de muestras
    box(0.57, 0.02, 0.44, M.rad, -0.45, 0.48, 1.05);
    if (!this.low) {
      // herramientas: pala, rastrillo, martillo, tenazas y taladro
      const rack = new THREE.Group(); rack.position.set(0.32, 0.1, 1.5); this.body.add(rack);
      tube(V(-0.3, 0, 0), V(-0.3, 0.75, 0.05), 0.012, M.alu, rack);
      tube(V(0.3, 0, 0), V(0.3, 0.75, 0.05), 0.012, M.alu, rack);
      tube(V(-0.3, 0.7, 0.05), V(0.3, 0.7, 0.05), 0.012, M.alu, rack);
      for (let i = 0; i < 4; i++) tube(V(-0.2 + i * 0.13, 0.05, 0.08), V(-0.2 + i * 0.13, 0.95, 0.12), 0.01, M.aluDark, rack);
      add(new THREE.BoxGeometry(0.1, 0.02, 0.14), M.alu, rack, V(-0.2, 0.98, 0.12), { x: 0.3 });           // pala
      add(new THREE.BoxGeometry(0.16, 0.06, 0.015), M.alu, rack, V(-0.07, 0.98, 0.12));                  // rastrillo
      add(new THREE.BoxGeometry(0.08, 0.04, 0.04), M.dark, rack, V(0.06, 0.97, 0.12));                   // martillo
      add(new THREE.CylinderGeometry(0.035, 0.035, 0.5, 10), M.orange, rack, V(0.19, 0.45, 0.13));       // taladro
      for (let i = 0; i < 5; i++) add(new THREE.BoxGeometry(0.08, 0.1, 0.03), M.white, this.body, V(-0.66 + i * 0.1, 0.3, 1.27)); // bolsas de muestras
    }
    this.panel = new THREE.Group(); this.panel.position.set(0.35, 0.12, 1.0); this.body.add(this.panel);
    tube(V(0, 0, 0), V(0, 1.0, 0), 0.025, M.aluDark, this.panel);
    const wing = (side) => {
      const w = new THREE.Group(); w.position.set(0, 1.02, 0); this.panel.add(w);
      const p = add(new THREE.BoxGeometry(0.62, 0.9, 0.02), M.panel, w, V(side * 0.33, 0.0, 0));
      p.rotation.x = 0.1;
      tube(V(side * 0.02, 0, 0), V(side * 0.64, 0, 0), 0.008, M.alu, w, 4);
      return w;
    };
    wing(-1); wing(1);
    this.panelMesh = this.panel;

    // ── guardabarros, ruedas y suspensión de doble brazo ───────────────
    this.wheelGroups = [];
    for (const mt of S.mounts) {
      const g = new THREE.Group(); g.position.set(mt.x, mt.y, mt.z); this.body.add(g);
      const steer = new THREE.Group(); g.add(steer);
      const spin = new THREE.Group(); steer.add(spin);
      const R = S.wheelRadius, Wd = S.wheelWidth;
      // malla metálica (abierta) + aro de galones
      const tyre = add(new THREE.CylinderGeometry(R, R, Wd, this.low ? 20 : 36, 1, true), M.mesh, spin);
      tyre.rotation.z = Math.PI / 2;
      const inner = add(new THREE.CylinderGeometry(R * 0.82, R * 0.82, Wd * 0.8, this.low ? 14 : 24, 1, true), M.mesh, spin);
      inner.rotation.z = Math.PI / 2;
      const nCh = this.low ? 10 : 18;
      for (let i = 0; i < nCh; i++) {
        const a = (i / nCh) * Math.PI * 2;
        const c = add(new THREE.BoxGeometry(Wd * 0.28, 0.012, 0.045), M.chevron, spin);
        c.position.set(-Wd * 0.18, Math.cos(a) * (R + 0.004), Math.sin(a) * (R + 0.004)); c.rotation.set(-a, 0, 0.5);
        const c2 = c.clone(); c2.position.x = Wd * 0.18; c2.rotation.z = -0.5; spin.add(c2);
      }
      for (const sx of [-1, 1]) { // aros laterales
        const rim = add(new THREE.TorusGeometry(R, 0.012, 6, this.low ? 20 : 36), M.alu, spin);
        rim.rotation.y = Math.PI / 2; rim.position.x = sx * Wd / 2;
      }
      add(new THREE.CylinderGeometry(0.11, 0.11, Wd + 0.05, 14), M.aluDark, spin).rotation.z = Math.PI / 2;  // cubo / motor
      if (!this.low) for (let i = 0; i < 6; i++) { // rayos del cubo
        const a = (i / 6) * Math.PI * 2;
        tube(V(Wd * 0.3, 0, 0), V(Wd * 0.3, Math.cos(a) * R * 0.8, Math.sin(a) * R * 0.8), 0.01, M.alu, spin, 4);
      }
      // guardabarros con extensión trasera
      const fender = new THREE.Mesh(new THREE.CylinderGeometry(R + 0.07, R + 0.07, Wd + 0.08, 18, 1, true, -Math.PI / 2.15, Math.PI / 1.05), M.white);
      fender.rotation.z = Math.PI / 2; fender.castShadow = true; g.add(fender);
      // doble brazo (se orientan cada fotograma hacia el cubo)
      const inSign = -Math.sign(mt.x);
      const armU = tube(V(0, 0, 0), V(0, 1, 0), 0.022, M.alu, this.body);
      const armL = tube(V(0, 0, 0), V(0, 1, 0), 0.026, M.alu, this.body);
      const damper = tube(V(0, 0, 0), V(0, 1, 0), 0.03, M.dark, this.body);
      this.wheelGroups.push({
        g, steer, spin, fender, mount: mt, armU, armL, damper,
        pU: V(mt.x + inSign * 0.38, mt.y + 0.18, mt.z), pL: V(mt.x + inSign * 0.38, mt.y - 0.02, mt.z),
        pD: V(mt.x + inSign * 0.2, mt.y + 0.42, mt.z + (mt.front ? 0.22 : -0.22)),
      });
    }

    // ── tripulación ─────────────────────────────────────────────────────
    this.driver = makeAstronaut(M, tube, add, { commander: true, low: this.low });
    this.driver.root.position.set(-0.43, 0.03, 0.05); this.body.add(this.driver.root);
    this.crew = makeAstronaut(M, tube, add, { commander: false, low: this.low });
    this.crew.root.position.set(0.43, 0.03, 0.05); this.body.add(this.crew.root);

    // punto de vista del conductor (dentro del casco) y tablero diegético
    this.eye = new THREE.Object3D(); this.eye.position.set(-0.43, 1.12, -0.12); this.body.add(this.eye);
    this.dashAnchor = new THREE.Object3D(); this.dashAnchor.position.set(-0.4, 0.8, -0.92); this.dashAnchor.rotation.x = -0.45;
    this.body.add(this.dashAnchor);
    this.ledsOn = false;
    this._t = 0; this._stick = { x: 0, z: 0 };
  }

  setLeds(on) {
    this.ledsOn = on;
    for (const l of this.leds) l.intensity = on ? 380 : 0;
    this.ledMat.color.set(on ? 0xffffff : 0x333333);
  }

  /** En la vista de cabina se oculta la cabeza del conductor (la cámara está dentro del casco). */
  setCockpitView(on) { this.driver.head.visible = !on; if (this.frontBar) this.frontBar.visible = !on; }

  /** Muestra u oculta los guardabarros (el polvo usa la misma opción). */
  setFenders(on) { for (const w of this.wheelGroups || []) if (w.fender) w.fender.visible = on; }

  /** Sincroniza con el motor físico. */
  update(physics, scenePos, antennaDirWorld, sunDirWorld, dt = 1 / 60) {
    this._t += dt;
    this.root.position.copy(scenePos);
    this.root.quaternion.copy(physics.quat);
    const S = ROVER_SPEC;
    const hub = new THREE.Vector3();
    physics.wheels.forEach((wh, i) => {
      const wg = this.wheelGroups[i];
      const ext = S.restLength - wh.compression;
      wg.g.position.set(wg.mount.x, wg.mount.y - ext, wg.mount.z);
      const st = wh.front ? physics.steerAngle : -physics.steerAngle * 0.45;
      wg.steer.rotation.y = -st;
      wg.spin.rotation.x = -wh.spin;
      // brazos de suspensión: del chasis al cubo
      hub.copy(wg.g.position);
      const outS = Math.sign(wg.mount.x) * -0.12;
      setTube(wg.armU, wg.pU, V(hub.x + outS, hub.y + 0.1, hub.z));
      setTube(wg.armL, wg.pL, V(hub.x + outS, hub.y - 0.05, hub.z));
      setTube(wg.damper, wg.pD, V(hub.x + outS * 0.6, hub.y + 0.08, hub.z));
    });
    const inv = physics.quat.clone().invert();
    if (antennaDirWorld) {
      const d = antennaDirWorld.clone().applyQuaternion(inv);
      this.antenna.lookAt(this.antenna.position.clone().sub(d)); // el paraguas mira hacia −Z local
    }
    if (sunDirWorld) {
      const d = sunDirWorld.clone().applyQuaternion(inv);
      this.panel.rotation.y = Math.atan2(-d.x, -d.z);
    }
    // cámara de TV: barrido lento
    this.tvCam.rotation.y = Math.sin(this._t * 0.25) * 0.6;
    // palanca en T según la entrada real (dirección ↔, acelerador/freno ↕)
    const inp = physics.input;
    const k = Math.min(1, dt * 10);
    this._stick.x += (-(inp.steer || 0) * 0.35 - this._stick.x) * k;
    this._stick.z += ((inp.throttle - inp.brake) * -0.3 - this._stick.z) * k;
    this.tStick.rotation.set(this._stick.z, 0, this._stick.x);
    const grip = new THREE.Vector3(0, 0.23, 0).applyEuler(this.tStick.rotation).add(this.tHandle.position);
    // tripulación: el conductor lleva la mano derecha a la palanca; leve balanceo con los saltos
    const bob = Math.max(-0.06, Math.min(0.06, (physics.wheels[0].compression + physics.wheels[1].compression - 0.3) * 0.15));
    this.driver.pose(this._t, grip.clone().sub(this.driver.root.position), bob, true);
    this.crew.pose(this._t + 2.1, null, bob, false);
    // polvo acumulado con la distancia recorrida (hasta ~60 % de tono regolito en 8 km)
    // + granos que caen sobre la cabina (mucho más rápido sin guardabarros)
    const dust = Math.min(0.6, (physics.telemetry.distance || 0) / 8000 * 0.6 + (this.dustHits || 0) / 40000);
    if (Math.abs(dust - (this._dust || 0)) > 0.01) {
      this._dust = dust;
      const reg = new THREE.Color(0x8d8a84);
      for (const d of this.dustables) d.m.color.copy(d.base).lerp(reg, dust);
    }
    // luces de estado parpadeando
    this.statusMat.color.setHex(Math.floor(this._t * 1.5) % 2 ? 0x33ff88 : 0x0b5a2c);
  }
}

// ── astronauta sentado (traje, mochila, casco con visor dorado) ──────────
function makeAstronaut(M, tube, add, { commander, low }) {
  const root = new THREE.Group();
  const seg = low ? 8 : 14;
  // torso y mochila (PLSS)
  const torso = add(new THREE.CapsuleGeometry(0.19, 0.3, 4, seg), M.suit, root, V(0, 0.62, 0.06));
  torso.scale.set(1.25, 1, 0.85); torso.rotation.x = -0.12;
  add(new THREE.BoxGeometry(0.42, 0.5, 0.2), M.white, root, V(0, 0.66, 0.28), { x: -0.12 });
  add(new THREE.BoxGeometry(0.3, 0.12, 0.06), M.suitShade, root, V(0, 0.72, -0.12), { x: -0.12 }); // módulo de control en el pecho
  if (!low) {
    add(new THREE.BoxGeometry(0.05, 0.03, 0.01), M.red, root, V(-0.08, 0.75, -0.155), { x: -0.12 });
    add(new THREE.BoxGeometry(0.05, 0.03, 0.01), M.blue, root, V(0.06, 0.75, -0.155), { x: -0.12 });
  }
  // franjas rojas del comandante (como en Apolo)
  if (commander) {
    for (const sx of [-0.26, 0.26]) add(new THREE.CylinderGeometry(0.075, 0.075, 0.05, 10), M.red, root, V(sx, 0.78, 0.04), { z: Math.PI / 2 });
  }
  // cadera y piernas sentadas
  add(new THREE.CapsuleGeometry(0.17, 0.2, 4, seg), M.suit, root, V(0, 0.42, -0.02), { z: Math.PI / 2 });
  for (const sx of [-0.11, 0.11]) {
    tube(V(sx, 0.4, 0.0), V(sx, 0.42, -0.42), 0.085, M.suit, root, seg);       // muslo
    add(new THREE.SphereGeometry(0.085, seg, 8), M.suitShade, root, V(sx, 0.42, -0.43)); // rodilla
    tube(V(sx, 0.42, -0.43), V(sx, 0.13, -0.62), 0.075, M.suit, root, seg);    // pierna
    add(new THREE.BoxGeometry(0.13, 0.11, 0.26), M.boot, root, V(sx, 0.09, -0.68));
  }
  // cabeza: casco con visor dorado
  const head = new THREE.Group(); head.position.set(0, 1.08, -0.06); root.add(head);
  add(new THREE.SphereGeometry(0.17, seg + 4, seg), M.suit, head, V(0, 0, 0.02));
  const visor = add(new THREE.SphereGeometry(0.165, seg + 4, seg, -Math.PI * 0.42, Math.PI * 0.84, Math.PI * 0.2, Math.PI * 0.42), M.visor, head, V(0, 0, 0.0));
  visor.rotation.y = Math.PI;
  add(new THREE.TorusGeometry(0.15, 0.025, 6, seg + 4), M.suitShade, head, V(0, -0.15, 0.02), { x: Math.PI / 2 }); // anillo del cuello
  if (!low) for (const sx of [-0.12, 0.12]) add(new THREE.BoxGeometry(0.04, 0.05, 0.05), M.dark, head, V(sx, 0.11, -0.06)); // linternas del casco

  // brazos (segmentos que se reorientan cada fotograma)
  const mkArm = (side) => ({
    side,
    sh: V(side * 0.27, 0.86, 0.02),
    up: tube(V(0, 0, 0), V(0, 1, 0), 0.07, M.suit, root, seg),
    fo: tube(V(0, 0, 0), V(0, 1, 0), 0.062, M.suit, root, seg),
    el: add(new THREE.SphereGeometry(0.068, seg, 8), M.suitShade, root),
    hand: add(new THREE.SphereGeometry(0.06, seg, 8), M.glove, root),
    sp: add(new THREE.SphereGeometry(0.1, seg, 8), M.suit, root),
  });
  const arms = [mkArm(-1), mkArm(1)];
  arms.forEach((a) => a.sp.position.copy(a.sh));

  const pose = (t, gripLocal, bob, driving) => {
    head.rotation.y = driving ? Math.sin(t * 0.4) * 0.12 : Math.sin(t * 0.23) * 0.5;
    head.rotation.x = Math.sin(t * 0.31) * 0.05;
    root.position.y = 0.03 + bob;
    for (const a of arms) {
      let target;
      if (driving && a.side > 0 && gripLocal) target = gripLocal.clone().sub(V(0, bob, 0));
      else target = V(a.side * 0.2, 0.47, -0.36);                       // mano sobre el muslo
      const elbow = solveElbow(a.sh, target, 0.3, 0.3, V(a.side * 0.6, -1, 0.3));
      setTube(a.up, a.sh, elbow); setTube(a.fo, elbow, target);
      a.el.position.copy(elbow); a.hand.position.copy(target);
    }
  };
  return { root, head, pose };
}

/** IK analítica de dos segmentos: devuelve la posición del codo. */
function solveElbow(s, t, l1, l2, pole) {
  const d = new THREE.Vector3().subVectors(t, s);
  let L = d.length();
  L = Math.min(L, l1 + l2 - 1e-3);
  const dir = d.clone().normalize();
  const a = (l1 * l1 - l2 * l2 + L * L) / (2 * L);
  const h = Math.sqrt(Math.max(0, l1 * l1 - a * a));
  const p = pole.clone().addScaledVector(dir, -pole.dot(dir)).normalize();
  return s.clone().addScaledVector(dir, a).addScaledVector(p, h);
}

function setTube(mesh, a, b) {
  const d = new THREE.Vector3().subVectors(b, a); const L = Math.max(1e-3, d.length());
  mesh.position.copy(a).addScaledVector(d, 0.5);
  mesh.quaternion.setFromUnitVectors(UP, d.divideScalar(L));
  mesh.scale.set(1, L, 1);
}

class HelixCurve extends THREE.Curve {
  constructor(r, h, turns) { super(); this.r = r; this.h = h; this.turns = turns; }
  getPoint(t, target = new THREE.Vector3()) {
    const a = t * this.turns * Math.PI * 2;
    return target.set(Math.cos(a) * this.r, t * this.h, Math.sin(a) * this.r);
  }
}

// ── texturas procedurales ──────────────────────────────────────────────────
function canvasTex(w, h, draw, repeat = [1, 1]) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(repeat[0], repeat[1]);
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return t;
}
function wireTexture() { // malla de acero trenzado del LRV (con huecos: alphaTest)
  return canvasTex(128, 128, (g, w, h) => {
    g.clearRect(0, 0, w, h);
    g.strokeStyle = '#ffffff'; g.lineWidth = 7;
    for (let i = -w; i < w * 2; i += 32) {
      g.beginPath(); g.moveTo(i, 0); g.lineTo(i + h, h); g.stroke();
      g.beginPath(); g.moveTo(i, h); g.lineTo(i + h, 0); g.stroke();
    }
  }, [10, 1]);
}
function cellTexture() { // celdas solares
  return canvasTex(256, 256, (g, w, h) => {
    g.fillStyle = '#ffffff'; g.fillRect(0, 0, w, h);
    g.strokeStyle = '#7d8aa8'; g.lineWidth = 3;
    for (let i = 0; i <= 8; i++) { g.beginPath(); g.moveTo(i * w / 8, 0); g.lineTo(i * w / 8, h); g.stroke(); g.beginPath(); g.moveTo(0, i * h / 8); g.lineTo(w, i * h / 8); g.stroke(); }
    g.strokeStyle = 'rgba(200,210,230,0.5)'; g.lineWidth = 1;
    for (let i = 0; i < 32; i++) { g.beginPath(); g.moveTo(0, i * h / 32 + 2); g.lineTo(w, i * h / 32 + 2); g.stroke(); }
  });
}
function webbingTexture() { // cinchas del asiento
  return canvasTex(64, 64, (g, w, h) => {
    g.fillStyle = '#9aa0a8'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#5b6068';
    for (let i = 0; i < 4; i++) { g.fillRect(i * 16, 0, 10, h); g.fillRect(0, i * 16, w, 10); }
  }, [3, 3]);
}
function crinkleTexture() { // aislante multicapa (MLI) arrugado
  return canvasTex(128, 128, (g, w, h) => {
    g.fillStyle = '#ffffff'; g.fillRect(0, 0, w, h);
    let s = 9; const r = () => ((s = (s * 16807) % 2147483647) / 2147483647);
    for (let i = 0; i < 90; i++) {
      g.fillStyle = `rgba(${120 + r() * 80},${90 + r() * 60},20,${0.15 + r() * 0.25})`;
      g.beginPath(); g.moveTo(r() * w, r() * h); g.lineTo(r() * w, r() * h); g.lineTo(r() * w, r() * h); g.closePath(); g.fill();
    }
  });
}
