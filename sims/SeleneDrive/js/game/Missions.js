// ─────────────────────────────────────────────────────────────────────────────
// Missions.js — Gamificación: misiones del punto A al punto B, puntajes, estrellas,
// insignias y rangos (guardado local, sin registro ni datos personales).
//
// Cada misión se construye sobre el terreno real del simulador: los puntos B y los
// puntos de control se ubican buscando trayectos con pendiente transitable.
// Tipos de punto de control:
//   gate   → pasar a menos de r metros
//   stop   → detenerse (< 1 km/h) dentro de r durante `hold` s
//   sample → detenerse y perforar (`hold` s) — recolecta una muestra
//   link   → detenerse con enlace activo (Tierra o relé) durante `hold` s
// ─────────────────────────────────────────────────────────────────────────────
import { latLonToWorld, headingOf, DEG } from '../core/Projection.js';
import { NAMED_CRATERS, NAMED_MASSIFS, MOUTON, RIDGE } from '../terrain/TerrainModel.js';
import { waypointPosition, WAYPOINTS } from '../data/waypoints.js';
import { SITES, crestAlong } from './Sites.js';

const wp = (id) => waypointPosition(WAYPOINTS.find((w) => w.id === id));
const crater = (id) => {
  const s = SITES[id === 'shackleton' ? 'shackleton' : id];
  const n = NAMED_CRATERS.find((c) => c.id === id);
  return s && s.center ? { ...n, x: s.center.x, z: s.center.z, r: s.r || n.r } : n;
};

// ── utilidades de trazado sobre el terreno ────────────────────────────────
function maxSlopeAlong(T, a, b, step = 8) {
  const L = Math.hypot(b.x - a.x, b.z - a.z);
  let m = 0;
  for (let d = 0; d <= L; d += step) {
    const t = d / L;
    const s = T.getSlopeAt(a.x + (b.x - a.x) * t, a.z + (b.z - a.z) * t, 2).deg;
    if (s > m) m = s;
  }
  return m;
}

/** Busca el punto más llano cercano (espiral). */
function flatNear(T, p, radius = 80, maxSlope = 9) {
  let best = { x: p.x, z: p.z, s: T.getSlopeAt(p.x, p.z, 2).deg };
  if (best.s <= maxSlope) return best;
  for (let r = 6; r <= radius; r += 6) {
    for (let a = 0; a < 360; a += 30) {
      const x = p.x + Math.sin(a * DEG) * r, z = p.z - Math.cos(a * DEG) * r;
      const s = T.getSlopeAt(x, z, 2).deg;
      if (s < best.s) best = { x, z, s };
      if (s <= maxSlope) return best;
    }
  }
  return best;
}

/** Desde `from`, avanza `dist` m con rumbo cercano a `bearing` (°) buscando un trayecto transitable. */
function stepFrom(T, from, bearing, dist, limit = 16, spread = 70) {
  let best = null;
  for (let k = 0; k <= spread; k += 10) {
    for (const sg of k === 0 ? [1] : [1, -1]) {
      const b = bearing + sg * k;
      const raw = { x: from.x + Math.sin(b * DEG) * dist, z: from.z - Math.cos(b * DEG) * dist };
      const p = flatNear(T, raw, 40, 10);
      const ms = maxSlopeAlong(T, from, p);
      if (ms <= limit) return { x: p.x, z: p.z, maxSlope: ms };
      if (!best || ms < best.maxSlope) best = { x: p.x, z: p.z, maxSlope: ms };
    }
  }
  return best;
}

const pathLength = (pts) => pts.reduce((s, p, i) => (i ? s + Math.hypot(p.x - pts[i - 1].x, p.z - pts[i - 1].z) : 0), 0);

// ── definiciones ───────────────────────────────────────────────────────────
export const MISSIONS = [
  {
    id: 'tutorial', site: 'shackleton', level: 1, icon: '🎓',
    title: { es: 'Primer contacto', en: 'First contact' },
    brief: {
      es: 'Aprende los controles en el borde de Shackleton. Pasa por los dos puntos de control y detente dentro de la zona B.',
      en: 'Learn the controls on the Shackleton rim. Drive through both checkpoints and stop inside zone B.',
    },
    goal3: { es: 'Sin incidentes y bajo el tiempo objetivo', en: 'No incidents and under par time' },
    build(T) {
      const A = flatNear(T, wp('shackleton'), 120, 6);
      const c = crater('shackleton');
      const out = headingOf(A.x - c.x, A.z - c.z) + 90; // tangente al borde
      const p1 = stepFrom(T, A, out, 160, 12);
      const p2 = stepFrom(T, p1, out + 35, 170, 12);
      const B = stepFrom(T, p2, out - 20, 150, 12);
      return {
        start: { ...A, heading: headingOf(p1.x - A.x, p1.z - A.z) },
        cps: [{ ...p1, type: 'gate', r: 14 }, { ...p2, type: 'gate', r: 14 }, { ...B, type: 'stop', r: 12, hold: 2 }],
        speedPar: 8,
      };
    },
  },
  {
    id: 'eternal', site: 'shackleton', level: 2, icon: '☀',
    title: { es: 'Cresta de luz eterna', en: 'Ridge of eternal light' },
    brief: {
      es: 'Recorre el borde de Shackleton manteniendo los paneles al sol. Bonificación por cada segundo con iluminación y con enlace.',
      en: 'Follow the Shackleton rim keeping the panels in sunlight. Bonus for every second in sunlight and with a link.',
    },
    goal3: { es: '≥ 80 % del tiempo al sol', en: '≥ 80% of the time in sunlight' },
    build(T) {
      const c = crater('shackleton');
      const p0 = wp('shackleton');
      const a0 = Math.atan2(p0.z - c.z, p0.x - c.x);
      const pts = [];
      for (let k = 0; k < 5; k++) {
        const a = a0 + (k * 330) / c.r;
        const crest = crestAlong(T, c, a, c.r - 1500, c.r + 1500, 20);
        // un poco hacia afuera de la cresta: el borde interior cae hacia la sombra permanente
        pts.push(flatNear(T, { x: crest.x + Math.cos(a) * 40, z: crest.z + Math.sin(a) * 40 }, 70, 10));
      }
      return {
        start: { ...pts[0], heading: headingOf(pts[1].x - pts[0].x, pts[1].z - pts[0].z) },
        cps: [...pts.slice(1, 4).map((p) => ({ ...p, type: 'gate', r: 18 })), { ...pts[4], type: 'stop', r: 15, hold: 2 }],
        speedPar: 9, sunGoal: 0.8,
      };
    },
  },
  {
    id: 'ridge', site: 'ridge', level: 3, icon: '⛰',
    title: { es: 'Por la cresta', en: 'Along the ridge' },
    brief: {
      es: 'Avanza por la estrecha Cresta de Conexión hacia Shackleton. A los lados, laderas empinadas: no superes 20° de inclinación.',
      en: 'Drive along the narrow Connecting Ridge towards Shackleton. Steep slopes on both sides: never exceed 20° of tilt.',
    },
    goal3: { es: 'Nunca superar 20° de inclinación', en: 'Never exceed 20° of tilt' },
    build(T) {
      // sigue la línea de cresta real: en cada paso elige el rumbo que mantiene la mayor altura
      const A = flatNear(T, wp('ridge'), 120, 10);
      const sh = crater('shackleton');
      let hdg = headingOf(sh.x - A.x, sh.z - A.z);
      let best = null;
      for (let d = -70; d <= 70; d += 10) {
        const b = hdg + d; let sum = 0;
        for (let r = 100; r <= 500; r += 100) sum += T.getHeightAt(A.x + Math.sin(b * DEG) * r, A.z - Math.cos(b * DEG) * r);
        if (!best || sum > best.sum) best = { sum, b };
      }
      hdg = best.b;
      const pts = [A];
      for (let k = 0; k < 4; k++) {
        const prev = pts[pts.length - 1];
        let pick = null;
        for (let d = -40; d <= 40; d += 10) {
          const b = hdg + d;
          const q = { x: prev.x + Math.sin(b * DEG) * 260, z: prev.z - Math.cos(b * DEG) * 260 };
          const score = T.getHeightAt(q.x, q.z) - 6 * Math.max(0, maxSlopeAlong(T, prev, q) - 14);
          if (!pick || score > pick.score) pick = { ...q, score, b };
        }
        hdg = pick.b;
        pts.push(flatNear(T, pick, 30, 12));
      }
      return {
        start: { ...pts[0], heading: headingOf(pts[1].x - pts[0].x, pts[1].z - pts[0].z) },
        cps: [...pts.slice(1, 4).map((p) => ({ ...p, type: 'gate', r: 16 })), { ...pts[4], type: 'stop', r: 14, hold: 2 }],
        speedPar: 8, tiltGoal: 20,
      };
    },
  },
  {
    id: 'malapert', site: 'malapert', level: 3, icon: '📡',
    title: { es: 'Enlace con la Tierra', en: 'Link with Earth' },
    brief: {
      es: 'Sube por la ladera del Macizo Malapert hasta el punto B y despliega la antena: detente 5 s con enlace directo a la Tierra.',
      en: 'Climb the Malapert Massif slope to point B and deploy the antenna: stop for 5 s with a direct link to Earth.',
    },
    goal3: { es: 'Enlace directo con la Tierra (no relé) y bajo tiempo', en: 'Direct Earth link (not relay) and under par' },
    build(T) {
      const m = SITES.malapert || NAMED_MASSIFS[0];
      // cima: búsqueda del punto más alto cerca del centro
      let top = { x: m.x, z: m.z, h: T.getHeightAt(m.x, m.z) };
      for (let r = 100; r <= (SITES.malapert ? 800 : 3000); r += 100) for (let a = 0; a < 360; a += 20) {
        const x = m.x + Math.sin(a * DEG) * r, z = m.z - Math.cos(a * DEG) * r;
        const h = T.getHeightAt(x, z); if (h > top.h) top = { x, z, h };
      }
      const B = flatNear(T, top, 150, 8);
      const A = stepFrom(T, B, 0, 1100, 15, 120); // hacia el meridiano 0° (lado de la Tierra)
      const mid = stepFrom(T, A, headingOf(B.x - A.x, B.z - A.z), 550, 15, 40);
      return {
        start: { ...A, heading: headingOf(mid.x - A.x, mid.z - A.z) },
        cps: [{ ...mid, type: 'gate', r: 18 }, { ...B, type: 'link', r: 16, hold: 5 }],
        speedPar: 6, earthOnly3: true,
      };
    },
  },
  {
    id: 'mouton', site: 'mouton', level: 2, icon: '🏁',
    title: { es: 'Contrarreloj en la meseta', en: 'Plateau time trial' },
    brief: {
      es: 'Mons Mouton es llano: ¡a fondo! Cruza las 3 puertas y frena dentro de la zona B. Cuidado con los derrapes en 1/6 g.',
      en: 'Mons Mouton is flat: full throttle! Pass the 3 gates and brake inside zone B. Watch out for drifts in 1/6 g.',
    },
    goal3: { es: 'Promedio ≥ 12 km/h sin vuelcos', en: 'Average ≥ 12 km/h with no rollover' },
    build(T) {
      const C = flatNear(T, SITES.mouton || { x: MOUTON.x, z: MOUTON.z }, 200, 5);
      const A = stepFrom(T, C, 220, 600, 9, 40);
      const g1 = stepFrom(T, A, 40, 300, 9, 30);
      const g2 = stepFrom(T, g1, 65, 300, 9, 30);
      const g3 = stepFrom(T, g2, 20, 300, 9, 30);
      const B = stepFrom(T, g3, 45, 280, 9, 30);
      return {
        start: { ...A, heading: headingOf(g1.x - A.x, g1.z - A.z) },
        cps: [{ ...g1, type: 'gate', r: 14 }, { ...g2, type: 'gate', r: 14 }, { ...g3, type: 'gate', r: 14 }, { ...B, type: 'stop', r: 14, hold: 1 }],
        speedPar: 12,
      };
    },
  },
  {
    id: 'cabeus', site: 'cabeus', level: 4, icon: '❄',
    title: { es: 'Hielo en la sombra', en: 'Ice in the shadow' },
    brief: {
      es: 'En el sitio de impacto de LCROSS, dentro de la sombra permanente de Cabeus: enciende los focos (L), perfora 3 muestras de hielo y vuelve a la base siguiendo tus migas de pan. Batería al 35 % y sin sol para recargar.',
      en: 'At the LCROSS impact site, inside the permanent shadow of Cabeus: switch on the lights (L), drill 3 ice samples and return to base following your breadcrumbs. Battery at 35% and no sunlight to recharge.',
    },
    goal3: { es: 'Volver con ≥ 15 % de batería', en: 'Return with ≥ 15% battery' },
    build(T) {
      let A;
      if (SITES.cabeus) {
        A = flatNear(T, SITES.cabeus, 250, 6); // sitio de impacto de LCROSS (2009), en sombra permanente
      } else {
        const c = crater('cabeus');
        // pared ecuatorial (lejos del polo): el Sol nunca supera ese borde
        const dir = Math.atan2(c.z, c.x);
        A = flatNear(T, { x: c.x + Math.cos(dir) * c.r * 0.62, z: c.z + Math.sin(dir) * c.r * 0.62 }, 200, 6);
      }
      const s1 = stepFrom(T, A, 30, 260, 14, 60);
      const s2 = stepFrom(T, s1, 140, 260, 14, 60);
      const s3 = stepFrom(T, s2, 250, 240, 14, 60);
      return {
        start: { ...A, heading: headingOf(s1.x - A.x, s1.z - A.z) },
        cps: [{ ...s1, type: 'sample', r: 12, hold: 3 }, { ...s2, type: 'sample', r: 12, hold: 3 }, { ...s3, type: 'sample', r: 12, hold: 3 }, { ...A, type: 'stop', r: 14, hold: 2, home: true }],
        speedPar: 5, battery: 0.35, leds: true, batteryGoal: 0.15,
      };
    },
  },
  {
    id: 'gerlache', site: 'degerlache', level: 4, icon: '⚠',
    title: { es: 'Al límite de los 20°', en: 'On the 20° edge' },
    brief: {
      es: 'Desciende desde el borde de Gerlache hacia el interior. Elige la línea: cada segundo por encima de 20° de inclinación resta puntos.',
      en: 'Descend from the de Gerlache rim into the crater. Choose your line: every second above 20° of tilt costs points.',
    },
    goal3: { es: 'Menos de 3 s por encima de 20°', en: 'Less than 3 s above 20°' },
    build(T) {
      const c = crater('degerlache');
      const R0 = wp('degerlache');
      const inward = headingOf(c.x - R0.x, c.z - R0.z);
      const A = flatNear(T, { x: R0.x - (c.x - R0.x) * 0.02, z: R0.z - (c.z - R0.z) * 0.02 }, 150, 8);
      const p1 = stepFrom(T, A, inward, 250, 19, 70);
      const p2 = stepFrom(T, p1, inward, 250, 19, 70);
      const B = stepFrom(T, p2, inward, 250, 19, 70);
      return {
        start: { ...A, heading: headingOf(p1.x - A.x, p1.z - A.z) },
        cps: [{ ...p1, type: 'gate', r: 16 }, { ...p2, type: 'gate', r: 16 }, { ...B, type: 'stop', r: 14, hold: 2 }],
        speedPar: 5, tiltSecondsGoal: 3,
      };
    },
  },
];

export const FREE_DRIVE = {
  id: 'free', icon: '🧭', title: { es: 'Conducción libre', en: 'Free drive' },
  brief: { es: 'Explora sin reloj. Elige un destino en el catálogo y navega con la brújula y el minimapa.', en: 'Explore with no clock. Pick a destination from the catalogue and navigate with the compass and minimap.' },
};

// ── rangos e insignias ─────────────────────────────────────────────────────
export const RANKS = [
  { xp: 0, es: 'Cadete lunar', en: 'Lunar cadet' },
  { xp: 1500, es: 'Piloto de rover', en: 'Rover pilot' },
  { xp: 4500, es: 'Navegante polar', en: 'Polar navigator' },
  { xp: 9000, es: 'Comandante de superficie', en: 'Surface commander' },
  { xp: 15000, es: 'Selenonauta', en: 'Selenonaut' },
];

export const BADGES = {
  jump: { icon: '🦘', es: 'Salto lunar (más de 1 s en el aire)', en: 'Moon hop (more than 1 s airborne)' },
  drift: { icon: '🌀', es: 'Derrape controlado', en: 'Controlled drift' },
  psr: { icon: '🌑', es: 'Explorador de la sombra permanente', en: 'Permanent-shadow explorer' },
  nolink: { icon: '📴', es: 'Sin señal: navegación inercial', en: 'No signal: inertial navigation' },
  clip: { icon: '🎬', es: 'Primer clip grabado', en: 'First clip recorded' },
  km5: { icon: '🛞', es: '5 km recorridos', en: '5 km driven' },
  three: { icon: '⭐', es: 'Primera misión con 3 estrellas', en: 'First 3-star mission' },
  allsites: { icon: '🗺', es: 'Visitaste los 6 destinos', en: 'Visited all 6 destinations' },
};

const STORE = 'selenedrive.progress.v1';

export class Progress {
  constructor() {
    this.data = { xp: 0, best: {}, badges: {}, km: 0, visited: {} };
    try { Object.assign(this.data, JSON.parse(localStorage.getItem(STORE) || '{}')); } catch { /* sin almacenamiento */ }
  }
  save() { try { localStorage.setItem(STORE, JSON.stringify(this.data)); } catch { /* modo privado */ } }
  rank(lang) {
    let r = RANKS[0], next = null;
    for (let i = 0; i < RANKS.length; i++) if (this.data.xp >= RANKS[i].xp) { r = RANKS[i]; next = RANKS[i + 1] || null; }
    return { name: r[lang], xp: this.data.xp, next: next ? next.xp : null, base: r.xp };
  }
  award(id) { if (this.data.badges[id]) return false; this.data.badges[id] = Date.now(); this.save(); return true; }
  record(mid, result) {
    const b = this.data.best[mid];
    const better = !b || result.score > b.score;
    if (better) this.data.best[mid] = { score: result.score, stars: Math.max(result.stars, b ? b.stars : 0), time: result.time };
    else if (result.stars > b.stars) b.stars = result.stars;
    this.data.xp += Math.round(result.score * (better ? 1 : 0.25));
    this.save();
    return better;
  }
  reset() { this.data = { xp: 0, best: {}, badges: {}, km: 0, visited: {} }; this.save(); }
}

// ── gestor de la misión en curso ───────────────────────────────────────────
export class MissionManager {
  constructor(terrain, hooks) {
    this.T = terrain;
    this.hooks = hooks; // { toast(msg,kind), onFinish(result), onFail(reason) }
    this.def = null; this.plan = null; this.active = false;
    this.cache = new Map();
  }

  plan_(def) {
    if (!this.cache.has(def.id)) {
      const p = def.build(this.T);
      const pts = [p.start, ...p.cps];
      p.length = pathLength(pts);
      p.par = Math.round(p.length / ((p.speedPar || 8) / 3.6) + p.cps.reduce((s, c) => s + (c.hold || 0), 0) + 20);
      this.cache.set(def.id, p);
    }
    return this.cache.get(def.id);
  }

  start(def) {
    this.def = def;
    this.plan = this.plan_(def);
    this.idx = 0; this.hold = 0; this.time = 0; this.active = true; this.done = false;
    this.stats = { tiltSec: 0, maxTilt: 0, impacts: 0, rollovers: 0, sunSec: 0, linkSec: 0, airMax: 0, samples: 0, dist: 0 };
    return this.plan;
  }

  stop() { this.active = false; }

  current() { return this.active ? this.plan.cps[this.idx] : null; }

  /** ctx: { x, z, tel, nav, battery, dt } */
  update(ctx) {
    if (!this.active || this.done) return;
    const { x, z, tel, nav, dt } = ctx;
    const S = this.stats, P = this.plan;
    this.time += dt;
    S.dist += tel.speed * dt;
    if (tel.tilt > 20) S.tiltSec += dt;
    S.maxTilt = Math.max(S.maxTilt, tel.tilt);
    if (nav.sun.vis > 0.5) S.sunSec += dt;
    if (nav.link !== 'none') S.linkSec += dt;
    const cp = P.cps[this.idx];
    const d = Math.hypot(cp.x - x, cp.z - z);
    cp.dist = d;
    if (d <= cp.r) {
      if (cp.type === 'gate') return this._advance();
      const still = tel.speed < 0.3;
      const linkOK = cp.type !== 'link' || nav.link !== 'none';
      if (still && linkOK) {
        this.hold += dt;
        if (cp.type === 'link' && nav.link === 'earth') this.earthLinkUsed = true;
        if (this.hold >= (cp.hold || 1)) {
          if (cp.type === 'sample') S.samples++;
          return this._advance();
        }
      } else this.hold = Math.max(0, this.hold - dt * 2);
    } else this.hold = 0;
  }

  _advance() {
    const cp = this.plan.cps[this.idx];
    this.hooks.toast?.(cp.type, this.idx + 1, this.plan.cps.length);
    this.idx++; this.hold = 0;
    if (this.idx >= this.plan.cps.length) this._finish();
  }

  incident(kind) {
    if (!this.active || this.done) return;
    if (kind === 'impact') this.stats.impacts++;
    if (kind === 'rollover') this.stats.rollovers++;
  }

  _finish() {
    this.done = true;
    const S = this.stats, P = this.plan, D = this.def;
    const timeBonus = Math.max(0, Math.round((P.par - this.time) * 4));
    const penalties = Math.round(S.tiltSec * 15 + S.impacts * 60 + S.rollovers * 350);
    const sunBonus = Math.round((S.sunSec / Math.max(1, this.time)) * (D.id === 'eternal' ? 400 : 100));
    const linkBonus = Math.round((S.linkSec / Math.max(1, this.time)) * 150);
    const battery = this.hooks.battery?.() ?? 1;
    const batteryBonus = Math.round(battery * (D.id === 'cabeus' ? 400 : 100));
    const score = Math.max(100, 1000 + timeBonus + sunBonus + linkBonus + batteryBonus - penalties);
    let stars = 1;
    const underPar = this.time <= P.par;
    if (underPar || S.rollovers === 0) stars = 2;
    let goal3 = S.impacts === 0 && S.rollovers === 0 && underPar;
    if (P.sunGoal) goal3 = S.sunSec / this.time >= P.sunGoal && S.rollovers === 0;
    if (P.tiltGoal) goal3 = S.maxTilt <= P.tiltGoal && S.rollovers === 0;
    if (P.earthOnly3) goal3 = !!this.earthLinkUsed && underPar;
    if (P.batteryGoal) goal3 = battery >= P.batteryGoal && S.rollovers === 0;
    if (P.tiltSecondsGoal) goal3 = S.tiltSec < P.tiltSecondsGoal && S.rollovers === 0;
    if (D.id === 'mouton') goal3 = (P.length / this.time) * 3.6 >= 12 && S.rollovers === 0;
    if (goal3) stars = 3;
    const result = {
      id: D.id, time: this.time, par: P.par, score, stars,
      parts: { base: 1000, timeBonus, sunBonus, linkBonus, batteryBonus, penalties },
      stats: { ...S },
    };
    this.active = false;
    this.hooks.onFinish?.(result);
  }
}

export { latLonToWorld };
