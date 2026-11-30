// ─────────────────────────────────────────────────────────────────────────────
// Ephemeris.js — Puntos subsolar y subterrestre sobre la Luna + relé LunaNet
//
// Modelo integrado (sin red): fórmulas de libración óptica de J. Meeus,
// "Astronomical Algorithms", cap. 47 y 53 (términos principales). Precisión típica
// ≈ 0,1–0,3°, suficiente para iluminación rasante y enlace con la Tierra.
//
// Opcional: JPL Horizons (https://ssd.jpl.nasa.gov/horizons/). La API no siempre
// permite llamadas desde el navegador (CORS); por eso se ofrece también pegar
// el texto de salida de Horizons (cantidad 14, "Obs sub-lon & sub-lat").
// ─────────────────────────────────────────────────────────────────────────────
import { DEG, RAD } from './Projection.js';

const I_EQ = 1.54242 * DEG; // inclinación del ecuador lunar respecto de la eclíptica

const norm360 = (a) => ((a % 360) + 360) % 360;
const norm180 = (a) => ((a + 540) % 360) - 180;

export function julianDay(date) { return date.getTime() / 86400000 + 2440587.5; }

/** Posición geocéntrica aproximada de Luna y Sol (grados, km). */
function bodies(T) {
  const Lp = 218.3164477 + 481267.88123421 * T;
  const D = 297.8501921 + 445267.1114034 * T;
  const M = 357.5291092 + 35999.0502909 * T;
  const Mp = 134.9633964 + 477198.8675055 * T;
  const F = 93.272095 + 483202.0175233 * T;
  const Om = 125.0445479 - 1934.1362891 * T;
  const s = (d) => Math.sin(d * DEG);
  const lam = Lp + 6.288774 * s(Mp) + 1.274027 * s(2 * D - Mp) + 0.658314 * s(2 * D)
    + 0.213618 * s(2 * Mp) - 0.185116 * s(M) - 0.114332 * s(2 * F)
    + 0.058793 * s(2 * D - 2 * Mp) + 0.057066 * s(2 * D - M - Mp) + 0.053322 * s(2 * D + Mp);
  const beta = 5.128122 * s(F) + 0.280602 * s(Mp + F) + 0.277693 * s(Mp - F)
    + 0.173237 * s(2 * D - F) + 0.055413 * s(2 * D - Mp + F) + 0.046271 * s(2 * D - Mp - F);
  const c = (d) => Math.cos(d * DEG);
  const distMoon = 385000.56 - 20905.355 * c(Mp) - 3699.111 * c(2 * D - Mp) - 2955.968 * c(2 * D) - 569.925 * c(2 * Mp);
  const L0 = 280.46646 + 36000.76983 * T;
  const C = (1.914602 - 0.004817 * T) * s(M) + 0.019993 * s(2 * M) + 0.000289 * s(3 * M);
  const lamSun = L0 + C;
  const e = 0.016708634;
  const v = M + C;
  const distSun = 149597870.7 * (1.000001018 * (1 - e * e)) / (1 + e * c(v));
  return { lam: norm360(lam), beta, distMoon, lamSun: norm360(lamSun), distSun, F: norm360(F), Om: norm360(Om) };
}

/** Libración óptica para un objeto con longitud/latitud eclípticas (λ, β) vistas "hacia" la Luna. */
function selenographic(lamDeg, betaDeg, F, Om) {
  const W = (lamDeg - Om) * DEG;
  const b = betaDeg * DEG;
  const A = Math.atan2(Math.sin(W) * Math.cos(b) * Math.cos(I_EQ) - Math.sin(b) * Math.sin(I_EQ),
    Math.cos(W) * Math.cos(b)) * RAD;
  const lon = norm180(A - F);
  const lat = Math.asin(-Math.sin(W) * Math.cos(b) * Math.sin(I_EQ) - Math.sin(b) * Math.cos(I_EQ)) * RAD;
  return { lat, lon };
}

/** Punto subterrestre (libración) y subsolar para una fecha. Grados selenográficos. */
export function computeEphemeris(date) {
  const T = (julianDay(date) - 2451545.0) / 36525;
  const b = bodies(T);
  const subEarth = selenographic(b.lam, b.beta, b.F, b.Om);
  // Heliocéntrica de la Luna (Meeus 53): λH = λ☉ + 180 + (Δ/R)·57,296·cosβ·sin(λ☉−λ)
  const ratio = b.distMoon / b.distSun;
  const lamH = b.lamSun + 180 + ratio * RAD * Math.cos(b.beta * DEG) * Math.sin((b.lamSun - b.lam) * DEG);
  const betaH = ratio * b.beta;
  const subSun = selenographic(lamH, betaH, b.F, b.Om);
  return { subSun, subEarth, distEarthKm: b.distMoon, source: 'meeus' };
}

// ── Relé LunaNet (órbita tipo NRHO, apoápside sobre el polo sur) ────────────
const MU_MOON = 4902.800; // km³/s²
const RELAY = { rp: 1737.4 + 3200, ra: 1737.4 + 70000 };
RELAY.a = (RELAY.rp + RELAY.ra) / 2;
RELAY.e = (RELAY.ra - RELAY.rp) / (RELAY.ra + RELAY.rp);
RELAY.T = 2 * Math.PI * Math.sqrt(RELAY.a ** 3 / MU_MOON); // s (≈ 7,8 días)

/** Posición selenocéntrica del relé (m) en el marco fijo lunar. */
export function relayPosition(date) {
  const t = date.getTime() / 1000;
  const M = 2 * Math.PI * (((t / RELAY.T) % 1) + 1) % (2 * Math.PI);
  let E = M;
  for (let i = 0; i < 8; i++) E -= (E - RELAY.e * Math.sin(E) - M) / (1 - RELAY.e * Math.cos(E));
  const nu = 2 * Math.atan2(Math.sqrt(1 + RELAY.e) * Math.sin(E / 2), Math.sqrt(1 - RELAY.e) * Math.cos(E / 2));
  const r = RELAY.a * (1 - RELAY.e * Math.cos(E)) * 1000;
  // Periápside sobre el polo NORTE → apoápside sobre el polo SUR. Plano que contiene el eje Z y la dirección 90°E.
  const ang = Math.PI / 2 + nu; // ν = 0 → +Z (norte)
  const tilt = 0.12; // pequeña inclinación del plano para variar la geometría
  const inPlaneX = r * Math.cos(ang), inPlaneZ = r * Math.sin(ang);
  return [-inPlaneX * Math.sin(tilt), inPlaneX * Math.cos(tilt), inPlaneZ];
}

/** Petición opcional a JPL Horizons (puede fallar por CORS → se usa el modelo integrado). */
export async function fetchHorizons(date, timeoutMs = 8000) {
  const iso = date.toISOString().slice(0, 16).replace('T', ' ');
  const end = new Date(date.getTime() + 3600e3).toISOString().slice(0, 16).replace('T', ' ');
  const base = 'https://ssd.jpl.nasa.gov/api/horizons.api?format=json&MAKE_EPHEM=YES&EPHEM_TYPE=OBSERVER'
    + `&COMMAND='301'&QUANTITIES='14'&START_TIME='${encodeURIComponent(iso)}'&STOP_TIME='${encodeURIComponent(end)}'&STEP_SIZE='1h'`;
  const get = async (center) => {
    const ctl = new AbortController();
    const to = setTimeout(() => ctl.abort(), timeoutMs);
    try {
      const r = await fetch(`${base}&CENTER='${center}'`, { signal: ctl.signal });
      const j = await r.json();
      return parseHorizonsText(j.result);
    } finally { clearTimeout(to); }
  };
  const sun = await get('500@10');
  const earth = await get('500@399');
  if (!sun || !earth) throw new Error('Horizons: formato inesperado');
  return { subSun: sun, subEarth: earth, source: 'horizons' };
}

/**
 * Lee la primera fila de datos entre $$SOE y $$EOE de una salida de Horizons con cantidad 14
 * ("Obs-lon Obs-lat" en grados). Devuelve { lat, lon } o null.
 */
export function parseHorizonsText(text) {
  if (!text) return null;
  const m = text.split('$$SOE')[1];
  if (!m) return null;
  const line = m.split('\n').map((s) => s.trim()).find((s) => s.length > 0 && !s.startsWith('$$EOE'));
  if (!line) return null;
  const nums = line.match(/-?\d+\.\d+/g);
  if (!nums || nums.length < 2) return null;
  const lon = parseFloat(nums[nums.length - 2]);
  const lat = parseFloat(nums[nums.length - 1]);
  return { lat, lon: norm180(lon) };
}
