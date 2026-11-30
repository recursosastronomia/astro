// ─────────────────────────────────────────────────────────────────────────────
// Navigation.js — Navegación lunar: receptor PNT "LunaNet", enlace con la Tierra,
// iluminación en la posición del rover y ruta de migas de pan.
//
// En la Luna no hay campo magnético dipolar global ni GPS terrestre directo.
// Inspirado en LunaNet / LANS (NASA): el rover estima su posición con odometría +
// unidad inercial y la corrige cuando "ve" la Tierra o un satélite relé.
//   • Enlace: línea de visión (raycast topográfico con curvatura) hacia la Tierra y
//     hacia un relé en órbita tipo NRHO.
//   • Precisión PNT: ±8 m con relé/Tierra; sin enlace crece ~1,5 % de la distancia recorrida.
//   • PSR: Zona en Sombra Permanente (mapa calculado por el worker).
// ─────────────────────────────────────────────────────────────────────────────
import {
  worldToLatLon, directionFromSubPoint, worldToMoonFixed, R_MOON, DEG, RAD,
} from '../core/Projection.js';
import { relayPosition } from '../core/Ephemeris.js';
import { horizonAngle, diskVisibility } from '../terrain/Horizon.js';
import { GridSampler } from '../terrain/TerrainModel.js';

export class Navigation {
  constructor(terrain) {
    this.terrain = terrain;
    this.global = null; // GridSampler
    this.local = null;
    this.psr = null;    // { data, x0, step, n }
    this.eph = null;
    this.date = new Date();
    this.state = {
      lat: -90, lon: 0, elev: 0,
      sun: { el: 0, azGrid: 0, vis: 1, horizon: 0 },
      earth: { el: 0, azGrid: 0, visible: false, horizon: 0 },
      relay: { el: 0, azGrid: 0, visible: false, rangeKm: 0 },
      link: 'none', inPSR: false, inShadow: false,
      pntError: 8, pntSource: 'lunanet',
    };
    this.crumbs = [];
    this._lastCrumb = null;
    this._odoSinceFix = 0;
    this._lastPos = null;
    this._t = 0;
  }

  setGlobalGrid(msg) { this.global = new GridSampler(new Float32Array(msg.heights), msg.x0, msg.x0, msg.step, msg.n); }
  setLocalGrid(msg) { this.local = new GridSampler(new Float32Array(msg.heights), msg.x0, msg.z0, msg.step, msg.n); }
  setPSR(msg) { this.psr = { data: new Uint8Array(msg.psr), x0: msg.x0, step: msg.step, n: msg.n }; }
  setEphemeris(eph, date) { this.eph = eph; this.date = date; }

  samplers() {
    const T = this.terrain;
    const list = [{ maxDist: 700, sample: (x, z) => T.getHeightAt(x, z) }];
    if (this.local) list.push({ maxDist: 40000, sample: (x, z) => this.local.sample(x, z), contains: (x, z) => this.local.contains(x, z) });
    if (this.global) list.push({ maxDist: 1e9, sample: (x, z) => this.global.sample(x, z), contains: (x, z) => this.global.contains(x, z) });
    else list.push({ maxDist: 1e9, sample: (x, z) => T.heightLOD(x, z, 400) });
    return list;
  }

  /** Dirección del Sol / Tierra / relé (sin raycast) para cielo y brújula, cada fotograma. */
  directions(x, z) {
    const { lat, lon } = worldToLatLon(x, z);
    const out = { lat, lon };
    if (!this.eph) return out;
    out.sun = directionFromSubPoint(lat, lon, this.eph.subSun.lat, this.eph.subSun.lon);
    out.earth = directionFromSubPoint(lat, lon, this.eph.subEarth.lat, this.eph.subEarth.lon);
    out.relay = this._relayDir(x, z, lat, lon);
    return out;
  }

  _relayDir(x, z, lat, lon) {
    const h = this.terrain.getHeightAt(x, z) + 2;
    const P = worldToMoonFixed(x, h, z);
    const S = relayPosition(this.date);
    const d = [S[0] - P[0], S[1] - P[1], S[2] - P[2]];
    const L = Math.hypot(d[0], d[1], d[2]);
    const p = lat * DEG, l = lon * DEG;
    const up = [Math.cos(p) * Math.cos(l), Math.cos(p) * Math.sin(l), Math.sin(p)];
    const east = [-Math.sin(l), Math.cos(l), 0];
    const north = [-Math.sin(p) * Math.cos(l), -Math.sin(p) * Math.sin(l), Math.cos(p)];
    const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
    const el = Math.asin(dot(d, up) / L) * RAD;
    const azTrue = (Math.atan2(dot(d, east), dot(d, north)) * RAD + 360) % 360;
    return { el, azTrue, azGrid: (azTrue + lon + 720) % 360, rangeKm: L / 1000 };
  }

  /** Actualización lenta (raycasts): llamar ~3 veces por segundo. */
  update(x, z, dtSince) {
    const s = this.state;
    const T = this.terrain;
    const h0 = T.getHeightAt(x, z);
    const { lat, lon } = worldToLatLon(x, z);
    s.lat = lat; s.lon = lon; s.elev = h0;
    if (!this.eph) return s;
    const smp = this.samplers();
    const eye = h0 + 2.2; // mástil de antenas / paneles
    const dir = this.directions(x, z);

    // Sol
    const sunHz = dir.sun.el > -2 ? horizonAngle(x, z, eye, dir.sun.azGrid, smp, { start: 3, grow: 1.08, stopAbove: dir.sun.el + 0.3 }) : 90;
    s.sun = { ...dir.sun, horizon: sunHz, vis: diskVisibility(dir.sun.el, sunHz) };
    s.inShadow = s.sun.vis < 0.05;

    // Tierra (disco ≈ 1,9°)
    const eHz = dir.earth.el > -3 ? horizonAngle(x, z, eye, dir.earth.azGrid, smp, { start: 3, grow: 1.08, stopAbove: dir.earth.el + 1 }) : 90;
    s.earth = { ...dir.earth, horizon: eHz, visible: dir.earth.el - eHz > -0.3 };

    // Relé LunaNet
    const rHz = dir.relay.el > -2 ? horizonAngle(x, z, eye, dir.relay.azGrid, smp, { start: 3, grow: 1.08, stopAbove: dir.relay.el + 0.2 }) : 90;
    s.relay = { ...dir.relay, horizon: rHz, visible: dir.relay.el > rHz + 0.2 };

    s.link = s.earth.visible ? 'earth' : (s.relay.visible ? 'relay' : 'none');

    // PSR
    s.inPSR = false;
    if (this.psr) {
      const p = this.psr;
      const i = Math.round((x - p.x0) / p.step), j = Math.round((z - p.x0) / p.step);
      if (i >= 0 && j >= 0 && i < p.n && j < p.n) s.inPSR = p.data[j * p.n + i] > 0 && s.inShadow;
    }

    // PNT
    if (this._lastPos) this._odoSinceFix += Math.hypot(x - this._lastPos.x, z - this._lastPos.z);
    this._lastPos = { x, z };
    if (s.link !== 'none') { this._odoSinceFix = 0; s.pntError = s.link === 'relay' ? 10 : 25; s.pntSource = s.link === 'relay' ? 'lunanet' : 'dsn'; }
    else { s.pntError = 10 + 0.015 * this._odoSinceFix + 0.02 * (dtSince || 0); s.pntSource = 'inertial'; }
    return s;
  }

  /** Migas de pan: un punto cada 5 m. Devuelve true si se agregó un punto. */
  addCrumb(x, y, z) {
    const c = this._lastCrumb;
    if (c && Math.hypot(x - c.x, z - c.z) < 5) return false;
    this._lastCrumb = { x, y, z };
    this.crumbs.push(this._lastCrumb);
    if (this.crumbs.length > 6000) this.crumbs.splice(0, 1000);
    return true;
  }
  clearCrumbs() { this.crumbs.length = 0; this._lastCrumb = null; }

  /** Último punto de migas (para reubicar el rover tras un vuelco). */
  safeCrumb(back = 3) { return this.crumbs[Math.max(0, this.crumbs.length - 1 - back)] || null; }

  static horizonDistanceKm(h) { return Math.sqrt(2 * R_MOON * Math.max(0, h)) / 1000; }
}
