// ─────────────────────────────────────────────────────────────────────────────
// Projection.js — Proyección estereográfica polar sur lunar (Moon_South_Pole_Stereographic)
//
// Convenciones del mundo 3D de SeleneDrive (todas en metros):
//   • Origen (0,0) = Polo Sur lunar (90° S).
//   • Mapa: x = ρ·sin λ  (hacia 90° E),  y = ρ·cos λ  (hacia el meridiano 0°, que apunta a la Tierra)
//   • Mundo three.js:  X = x,  Z = −y,  Y = elevación sobre el radio medio R.
//     Por lo tanto "−Z" es el NORTE DE CUADRÍCULA (meridiano 0°, dirección de la Tierra).
//   • ρ = 2R·tan(π/4 + φ/2)   con φ < 0 (sur).  φ = −80° → ρ ≈ 304 km.
// ─────────────────────────────────────────────────────────────────────────────

export const R_MOON = 1737400;          // radio lunar medio [m]
export const DEG = Math.PI / 180;
export const RAD = 180 / Math.PI;
export const LAT_LIMIT = -80;           // borde del dominio
export const RHO_LIMIT = 2 * R_MOON * Math.tan(Math.PI / 4 + (LAT_LIMIT * DEG) / 2); // ≈ 303.9 km

/** Latitud/longitud selenográficas (grados) → mundo (X, Z) en metros. */
export function latLonToWorld(latDeg, lonDeg) {
  const rho = 2 * R_MOON * Math.tan(Math.PI / 4 + (latDeg * DEG) / 2);
  const lam = lonDeg * DEG;
  return { x: rho * Math.sin(lam), z: -rho * Math.cos(lam) };
}

/** Mundo (X, Z) → latitud (°, negativa = sur) y longitud (°E, −180..180). */
export function worldToLatLon(x, z) {
  const rho = Math.hypot(x, z);
  const lat = (2 * Math.atan(rho / (2 * R_MOON)) - Math.PI / 2) * RAD;
  let lon = Math.atan2(x, -z) * RAD;
  if (rho < 1e-6) lon = 0;
  return { lat, lon };
}

/** Factor de escala de la proyección (distancia en mapa / distancia real) en ese punto. */
export function scaleFactor(x, z) {
  const rho = Math.hypot(x, z);
  return 1 + (rho * rho) / (4 * R_MOON * R_MOON);
}

/** Vector unitario selenocéntrico (marco fijo: X→0°E ecuador, Y→90°E, Z→polo norte). */
export function unitVector(latDeg, lonDeg) {
  const p = latDeg * DEG, l = lonDeg * DEG, c = Math.cos(p);
  return [c * Math.cos(l), c * Math.sin(l), Math.sin(p)];
}

/** Punto del mundo 3D (x, h, z) → vector selenocéntrico en metros. */
export function worldToMoonFixed(x, h, z) {
  const { lat, lon } = worldToLatLon(x, z);
  const u = unitVector(lat, lon);
  const r = R_MOON + h;
  return [u[0] * r, u[1] * r, u[2] * r];
}

/** Vector selenocéntrico → { x, z, h } del mundo. */
export function moonFixedToWorld(q) {
  const r = Math.hypot(q[0], q[1], q[2]);
  const lat = Math.asin(q[2] / r) * RAD;
  const lon = Math.atan2(q[1], q[0]) * RAD;
  const w = latLonToWorld(lat, lon);
  return { x: w.x, z: w.z, h: r - R_MOON, lat, lon };
}

/**
 * Dirección hacia un objeto lejano (Sol/Tierra) definida por su punto sub-objeto (latS, lonS),
 * vista desde el punto (lat, lon). Devuelve elevación y acimut verdadero y de cuadrícula (°).
 * Acimut medido en sentido horario desde el norte. Acimut de cuadrícula = verdadero + λ.
 */
export function directionFromSubPoint(lat, lon, latS, lonS) {
  const p = lat * DEG, l = lon * DEG, ps = latS * DEG, ls = lonS * DEG;
  const sinEl = Math.sin(p) * Math.sin(ps) + Math.cos(p) * Math.cos(ps) * Math.cos(ls - l);
  const el = Math.asin(Math.max(-1, Math.min(1, sinEl)));
  const y = Math.sin(ls - l) * Math.cos(ps);
  const xx = Math.cos(p) * Math.sin(ps) - Math.sin(p) * Math.cos(ps) * Math.cos(ls - l);
  const azTrue = (Math.atan2(y, xx) * RAD + 360) % 360;
  const azGrid = (azTrue + lon + 720) % 360;
  return { el: el * RAD, azTrue, azGrid };
}

/** Elevación/acimut de cuadrícula → vector unitario del mundo three.js (x, y, z). */
export function gridDirToWorld(elDeg, azGridDeg) {
  const e = elDeg * DEG, a = azGridDeg * DEG;
  return { x: Math.sin(a) * Math.cos(e), y: Math.sin(e), z: -Math.cos(a) * Math.cos(e) };
}

/** Rumbo de cuadrícula (°) de un vector horizontal del mundo (dx, dz). */
export function headingOf(dx, dz) {
  return (Math.atan2(dx, -dz) * RAD + 360) % 360;
}

/** Formato DMS/decimal amigable. */
export function fmtLat(lat) { return `${Math.abs(lat).toFixed(4)}° ${lat < 0 ? 'S' : 'N'}`; }
export function fmtLon(lon) {
  const l = ((lon + 540) % 360) - 180;
  return `${Math.abs(l).toFixed(3)}° ${l < 0 ? 'O' : 'E'}`;
}
export function fmtLonEn(lon) {
  const l = ((lon + 540) % 360) - 180;
  return `${Math.abs(l).toFixed(3)}° ${l < 0 ? 'W' : 'E'}`;
}

/** Distancia geodésica aproximada (m) entre dos puntos del mundo (corrige escala de proyección). */
export function surfaceDistance(x1, z1, x2, z2) {
  const k = scaleFactor((x1 + x2) / 2, (z1 + z2) / 2);
  return Math.hypot(x2 - x1, z2 - z1) / k;
}
