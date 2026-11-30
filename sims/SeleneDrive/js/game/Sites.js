// ─────────────────────────────────────────────────────────────────────────────
// Sites.js — Ubicación de los destinos sobre el RELIEVE REAL (o el procedural, si no hay DEM)
//
// Las coordenadas del catálogo son puntos de referencia. Para jugar hace falta saber dónde
// están realmente el borde de un cráter, la cima de un macizo o la línea de una cresta.
// Estas funciones lo buscan en el modelo de elevación:
//   craterCenter  → punto más bajo (suavizado) cerca de la coordenada nominal
//   crestAlong    → punto más alto sobre un radio (borde del cráter)
//   highestNear   → cima / meseta
// ─────────────────────────────────────────────────────────────────────────────
import { latLonToWorld, DEG } from '../core/Projection.js';

export const SITES = {}; // id → { x, z, center?, r?, resolved: true }

const W = (lat, lon) => latLonToWorld(lat, lon);

function smoothH(T, x, z, s) {
  return (T.heightLOD(x, z, s) * 2 + T.heightLOD(x + s, z, s) + T.heightLOD(x - s, z, s) + T.heightLOD(x, z + s, s) + T.heightLOD(x, z - s, s)) / 6;
}

export function craterCenter(T, p, searchR) {
  let best = null;
  for (const step of [640, 160]) {
    const c = best || p, R = best ? 1600 : searchR;
    for (let dz = -R; dz <= R; dz += step) for (let dx = -R; dx <= R; dx += step) {
      if (dx * dx + dz * dz > R * R) continue;
      const h = smoothH(T, c.x + dx, c.z + dz, step);
      if (!best || h < best.h) best = { x: c.x + dx, z: c.z + dz, h };
    }
  }
  return best;
}

export function highestNear(T, p, searchR) {
  let best = null;
  for (const step of [640, 80]) {
    const c = best || p, R = best ? 1200 : searchR;
    for (let dz = -R; dz <= R; dz += step) for (let dx = -R; dx <= R; dx += step) {
      if (dx * dx + dz * dz > R * R) continue;
      const h = smoothH(T, c.x + dx, c.z + dz, step);
      if (!best || h > best.h) best = { x: c.x + dx, z: c.z + dz, h };
    }
  }
  return best;
}

/** Punto más alto sobre el radio que sale de `c` con ángulo `ang` (rad, en el plano X-Z). */
export function crestAlong(T, c, ang, r0, r1, step = 40) {
  let best = null;
  for (let r = r0; r <= r1; r += step) {
    const x = c.x + Math.cos(ang) * r, z = c.z + Math.sin(ang) * r;
    const h = T.heightLOD(x, z, step);
    if (!best || h > best.h) best = { x, z, h, r };
  }
  return best;
}

/** Radio (m) por producto para cargar el relieve de un sitio antes de analizarlo. */
export const siteRadius = (res) => (res <= 12 ? 0 : res <= 25 ? 0 : res <= 100 ? 26000 : 0);

const LCROSS = { lat: -84.6796, lon: -48.7093 }; // impacto del Centaur de LCROSS (Marshall et al., 2012)

/** Resuelve un sitio (asíncrono: espera las teselas DEM necesarias). */
export async function ensureSite(id, T, dem) {
  if (SITES[id]) return SITES[id];
  const nominal = {
    shackleton: W(-89.67, 129.78), ridge: W(-89.45, -136.0), malapert: W(-86.0, 2.7), mouton: W(-85.6, 31.0),
    cabeus: W(LCROSS.lat, LCROSS.lon), degerlache: W(-88.5, -68.0), pole: { x: 0, z: 0 },
  }[id];
  if (!nominal) return null;
  if (dem && dem.ready) await dem.waitAround(nominal.x, nominal.z, siteRadius);
  let out;
  // centro de un parche de alta resolución (para ubicar el borde dentro del dato de 5 m)
  const patchCenter = (pre) => {
    const p = dem && dem.ready && dem.products.find((q) => q.id.startsWith(pre));
    return p ? { x: (p.x0 + p.x1) / 2, z: (p.z0 + p.z1) / 2 } : null;
  };
  if (id === 'shackleton') {
    const c = craterCenter(T, nominal, 5000);
    const spec = patchCenter('SITE04') || W(-89.54, 129.78); // Site04 de LOLA: "Shackleton rim"
    let ang = Math.atan2(spec.z - c.z, spec.x - c.x);
    if (Math.hypot(spec.z - c.z, spec.x - c.x) < 100) ang = Math.atan2(-c.z, -c.x);
    const rim = crestAlong(T, c, ang, 7000, 15000);
    out = { x: rim.x, z: rim.z, center: { x: c.x, z: c.z }, r: rim.r };
  } else if (id === 'degerlache') {
    const c = craterCenter(T, nominal, 17000);
    const tgt = patchCenter('SITE11'); // Site11 de LOLA: "de Gerlache rim"
    const ang = tgt ? Math.atan2(tgt.z - c.z, tgt.x - c.x) : Math.atan2(-c.z, -c.x);
    const rim = crestAlong(T, c, ang, 7000, 26000);
    out = { x: rim.x, z: rim.z, center: { x: c.x, z: c.z }, r: rim.r };
  } else if (id === 'malapert' || id === 'mouton') {
    const top = highestNear(T, nominal, 15000);
    out = { x: top.x, z: top.z };
  } else if (id === 'ridge') {
    const top = highestNear(T, nominal, 900);
    out = { x: top.x, z: top.z };
  } else {
    out = { x: nominal.x, z: nominal.z };
  }
  out.resolved = true;
  SITES[id] = out;
  return out;
}

export { DEG };
