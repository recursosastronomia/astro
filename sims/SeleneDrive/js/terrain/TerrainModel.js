// ─────────────────────────────────────────────────────────────────────────────
// TerrainModel.js — Modelo de elevación del Polo Sur lunar (80° S – 90° S)
//
// Dos fuentes de altura, en orden de prioridad:
//   1) RELIEVE REAL LRO LOLA (data/dem/, ver tools/build_lola_tiles.py): LDEM_80S_80M en toda
//      la región + parches LDEM_875S_10M (polo) y LDEM_85S_20M (Malapert, Mouton).
//      Interpolación BILINEAL + detalle por debajo de la resolución del DEM (cráteres < 120 m, rocas).
//   2) Generador procedural DETERMINISTA (modo autónomo): rasgos con nombre calibrados
//      (Shackleton, de Gerlache, Cresta de Conexión, Malapert, Mons Mouton, Cabeus…)
//      + cráteres de 6 escalas con ley de potencias + rocas + ruido fractal.
//
// API principal (coordenadas del mundo en metros, ver Projection.js):
//   getHeightAt(x, z)            → elevación [m] respecto del radio medio
//   getSlopeAt(x, z)             → { deg, rad, nx, ny, nz }  (normal y pendiente)
//   heightLOD(x, z, spacing)     → altura filtrada para mallas/mapas de muestreo grueso
// ─────────────────────────────────────────────────────────────────────────────
import { latLonToWorld, DEG } from '../core/Projection.js';

// ── Hash y ruido de valor (enteros de 32 bits, deterministas en cualquier navegador) ──
function hash2(ix, iy, s) {
  let h = Math.imul(ix, 0x27d4eb2d) ^ Math.imul(iy, 0x165667b1) ^ Math.imul(s, 0x9e3779b1);
  h = Math.imul(h ^ (h >>> 15), 0x85ebca6b);
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}
function valueNoise(x, y, s) {
  const ix = Math.floor(x), iy = Math.floor(y);
  const fx = x - ix, fy = y - iy;
  const ux = fx * fx * fx * (fx * (fx * 6 - 15) + 10);
  const uy = fy * fy * fy * (fy * (fy * 6 - 15) + 10);
  const a = hash2(ix, iy, s), b = hash2(ix + 1, iy, s), c = hash2(ix, iy + 1, s), d = hash2(ix + 1, iy + 1, s);
  return (a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy) * 2 - 1;
}
const smoothstep = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

/** Perfil radial de cráter. t = r/Rc. Devuelve altura relativa (m). */
function craterProfile(t, depth, rimH, floorFrac) {
  if (t >= 2.6) return 0;
  if (t <= 1) {
    const hf = rimH - depth;
    if (t <= floorFrac) return hf;
    const u = (t - floorFrac) / (1 - floorFrac);
    return hf + (rimH - hf) * 0.5 * (1 - Math.cos(Math.PI * u));
  }
  return rimH * Math.exp(-(t - 1) * 3.2) * (1 - smoothstep(1.7, 2.6, t));
}

// Capas de cráteres aleatorios: tamaño de celda, probabilidad, radio mín/máx [m]
const CRATER_LAYERS = [
  { cell: 26000, p: 0.42, rmin: 2200, rmax: 7800, seed: 11 },
  { cell: 6400, p: 0.5, rmin: 550, rmax: 1900, seed: 23 },
  { cell: 1600, p: 0.55, rmin: 130, rmax: 480, seed: 37 },
  { cell: 400, p: 0.55, rmin: 32, rmax: 120, seed: 41 },
  { cell: 100, p: 0.5, rmin: 7, rmax: 30, seed: 53 },
  { cell: 26, p: 0.38, rmin: 1.6, rmax: 7.5, seed: 67 },
];
const BOULDERS = { cell: 7, p: 0.11, seed: 79 };

// ── Rasgos con nombre ──────────────────────────────────────────────────────
function W(lat, lon) { return latLonToWorld(lat, lon); }

export const NAMED_CRATERS = [
  // nombre, lat, lon, radio [m], profundidad, borde, fracción de fondo plano, fiabilidad
  { id: 'shackleton', name: 'Shackleton', lat: -89.67, lon: 129.78, r: 10500, depth: 4200, rim: 1150, floor: 0.3, approx: false },
  { id: 'degerlache', name: 'de Gerlache', lat: -88.5, lon: -68.0, r: 16000, depth: 3300, rim: 700, floor: 0.35, approx: false },
  { id: 'cabeus', name: 'Cabeus', lat: -84.9, lon: -35.5, r: 49000, depth: 3900, rim: 900, floor: 0.55, approx: false },
  { id: 'shoemaker', name: 'Shoemaker', lat: -88.1, lon: 44.9, r: 25500, depth: 2800, rim: 600, floor: 0.5, approx: true },
  { id: 'faustini', name: 'Faustini', lat: -87.3, lon: 77.0, r: 19500, depth: 2600, rim: 550, floor: 0.5, approx: true },
  { id: 'haworth', name: 'Haworth', lat: -87.45, lon: -5.0, r: 25500, depth: 2900, rim: 600, floor: 0.5, approx: true },
  { id: 'nobile', name: 'Nobile', lat: -85.2, lon: 53.5, r: 36500, depth: 2500, rim: 650, floor: 0.6, approx: true },
  { id: 'sverdrup', name: 'Sverdrup', lat: -88.5, lon: -152.0, r: 16500, depth: 2300, rim: 500, floor: 0.45, approx: true },
  { id: 'slater', name: 'Slater', lat: -88.1, lon: 110.5, r: 11000, depth: 2000, rim: 450, floor: 0.35, approx: true },
  { id: 'amundsen', name: 'Amundsen', lat: -84.5, lon: 85.6, r: 51500, depth: 3200, rim: 900, floor: 0.6, approx: true },
].map((c) => ({ ...c, ...W(c.lat, c.lon) }));

const SHK = NAMED_CRATERS[0];
const DGR = NAMED_CRATERS[1];

export const NAMED_MASSIFS = [
  { id: 'malapert', name: 'Macizo Malapert', lat: -86.0, lon: 2.7, H: 5000, a: 30000, b: 13000, rot: 35 * DEG },
].map((m) => ({ ...m, ...W(m.lat, m.lon) }));

export const MOUTON = { id: 'mouton', name: 'Mons Mouton', lat: -85.6, lon: 31.0, H: 5600, r0: 23000, w: 17000 };
Object.assign(MOUTON, W(MOUTON.lat, MOUTON.lon));

// Cresta de Conexión: polilínea borde de Shackleton → punto Artemis → borde de de Gerlache
const CR = W(-89.45, -136.0);
function towards(c, p, dist) {
  const dx = p.x - c.x, dz = p.z - c.z, L = Math.hypot(dx, dz);
  return { x: c.x + (dx / L) * dist, z: c.z + (dz / L) * dist };
}
export const RIDGE = {
  H: 750, w: 1500,
  pts: [towards(SHK, CR, SHK.r * 0.98), CR, towards(DGR, CR, DGR.r * 0.98)],
};

/** Punto del borde de un cráter con nombre más cercano a (lat, lon) dado (para fichas). */
export function rimPointToward(craterId, lat, lon) {
  const c = NAMED_CRATERS.find((k) => k.id === craterId);
  const p = W(lat, lon);
  let dx = p.x - c.x, dz = p.z - c.z;
  if (Math.hypot(dx, dz) < 50) { dx = -c.x; dz = -c.z; } // punto = centro → borde del lado del polo
  const L = Math.hypot(dx, dz) || 1;
  return { x: c.x + (dx / L) * c.r, z: c.z + (dz / L) * c.r };
}

function distToSegment(px, pz, a, b) {
  const vx = b.x - a.x, vz = b.z - a.z;
  const t = Math.max(0, Math.min(1, ((px - a.x) * vx + (pz - a.z) * vz) / (vx * vx + vz * vz)));
  return { d: Math.hypot(px - (a.x + vx * t), pz - (a.z + vz * t)), t };
}

// ─────────────────────────────────────────────────────────────────────────────
export class TerrainModel {
  constructor({ seed = 1969 } = {}) {
    this.seed = seed | 0;
    this.dem = null; // DemProvider opcional
    this.roughness = 1;
  }

  setDemProvider(p) { this.dem = p; }

  /** Altura de máximo detalle (física, cámara, raycasts cercanos). */
  getHeightAt(x, z) { return this.heightLOD(x, z, 0); }

  /** Pendiente y normal por diferencias centrales (paso 0,5 m). */
  getSlopeAt(x, z, e = 0.5) {
    const hx = this.getHeightAt(x + e, z) - this.getHeightAt(x - e, z);
    const hz = this.getHeightAt(x, z + e) - this.getHeightAt(x, z - e);
    let nx = -hx, ny = 2 * e, nz = -hz;
    const L = Math.hypot(nx, ny, nz);
    nx /= L; ny /= L; nz /= L;
    const rad = Math.acos(Math.min(1, ny));
    return { rad, deg: rad / DEG, nx, ny, nz };
  }

  /** Altura filtrada según el espaciado de muestreo (evita aliasing en mallas lejanas). */
  heightLOD(x, z, spacing) {
    if (this.dem && this.dem.ready) {
      const h = this.dem.sample(x, z, spacing);
      if (h !== null) return h + this._subDem(x, z, spacing, this.dem.lastFine);
    }
    let h = this._regional(x, z, spacing);
    h += this._named(x, z, spacing);
    h += this._craters(x, z, spacing);
    h += this._micro(x, z, spacing);
    return h;
  }

  /**
   * Detalle ESTADÍSTICO por debajo de la resolución del dato real: solo se agregan
   * rasgos más chicos que lo que el producto en ese punto puede medir (≈ 3 píxeles).
   *   80 m → cráteres < 120 m · 10–20 m → < 30 m · 5 m → < 15 m (atenuado) · 2 m → solo rocas
   * Así, todo rasgo resoluble por LOLA o LROC NAC es dato real.
   */
  _subDem(x, z, s, fine) {
    const res = this.dem ? (this.dem.lastRes || 80) : 80;
    let h = 0;
    const w3 = res >= 40 ? (1 - fine) * 0.8 : 0;                         // r 32–120 m
    const w4 = res >= 9 ? 0.85 : res >= 4 ? 0.35 : 0;                    // r 7–30 m
    const w5 = res >= 4 ? 0.85 : res >= 1.5 ? 0.45 : 0;                  // r 1,6–7,5 m
    const W = [0, 0, 0, w3, w4, w5];
    for (let L = 3; L < CRATER_LAYERS.length; L++) {
      if (CRATER_LAYERS[L].rmax < 0.8 * s) break;
      if (W[L] > 0.01) h += W[L] * this._craterLayer(L, x, z, s);
    }
    let amp = 0.35 * Math.min(1, res / 20), wl = Math.min(40, res * 1.5), sd = this.seed + 7000;
    for (let o = 0; o < 5; o++) {
      if (wl < 2.2 * s) break;
      h += amp * valueNoise(x / wl, z / wl, sd + o * 13);
      amp *= 0.55; wl *= 0.5;
    }
    if (s <= 0.75) h += this._boulders(x, z);
    return h;
  }

  // Relieve regional suave (fbm de baja frecuencia)
  _regional(x, z, s) {
    let h = 0, amp = 1300, wl = 170000, sd = this.seed;
    for (let o = 0; o < 9; o++) {
      if (wl < 2.2 * s) break;
      h += amp * valueNoise(x / wl, z / wl, sd + o * 101);
      amp *= 0.47; wl *= 0.5;
    }
    return h;
  }

  // Rugosidad de pequeña escala + rocas (solo cuando el muestreo lo resuelve)
  _micro(x, z, s) {
    let h = 0;
    let amp = 0.9, wl = 330, sd = this.seed + 5000;
    for (let o = 0; o < 6; o++) {
      if (wl < 2.2 * s) break;
      h += amp * valueNoise(x / wl, z / wl, sd + o * 7) * this.roughness;
      amp *= 0.5; wl *= 0.5;
    }
    if (s <= 0.75) h += this._boulders(x, z);
    return h;
  }

  _boulders(x, z) {
    const c = BOULDERS.cell;
    const cx = Math.floor(x / c), cz = Math.floor(z / c);
    let h = 0;
    for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) {
      const ix = cx + i, iz = cz + j;
      if (hash2(ix, iz, BOULDERS.seed) > BOULDERS.p) continue;
      const bx = (ix + hash2(ix, iz, 3)) * c, bz = (iz + hash2(ix, iz, 4)) * c;
      const r = 0.55 + hash2(ix, iz, 5) * 1.1;
      const d2 = ((x - bx) ** 2 + (z - bz) ** 2) / (r * r);
      if (d2 < 1) { const q = 1 - d2; h += (0.2 + hash2(ix, iz, 6) * 0.7) * q * Math.sqrt(q); }
    }
    return h;
  }

  _craters(x, z, s) {
    let h = 0;
    for (let L = 0; L < CRATER_LAYERS.length; L++) {
      if (CRATER_LAYERS[L].rmax < 0.8 * s) break;
      h += this._craterLayer(L, x, z, s);
    }
    return h;
  }

  _craterLayer(L, x, z, s) {
    const ly = CRATER_LAYERS[L];
    const c = ly.cell;
    const cx = Math.floor(x / c), cz = Math.floor(z / c);
    let h = 0;
    for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) {
      const ix = cx + i, iz = cz + j;
      const sd = ly.seed + this.seed;
      if (hash2(ix, iz, sd) > ly.p) continue;
      const u = hash2(ix, iz, sd + 1);
      const r = ly.rmin * Math.pow(ly.rmax / ly.rmin, u * u); // más cráteres chicos
      if (r < 0.6 * s) continue;
      const px = (ix + 0.15 + 0.7 * hash2(ix, iz, sd + 2)) * c;
      const pz = (iz + 0.15 + 0.7 * hash2(ix, iz, sd + 3)) * c;
      const dx = x - px, dz = z - pz;
      const d2 = dx * dx + dz * dz;
      if (d2 > (2.6 * r) ** 2) continue;
      const fresh = 0.35 + 0.65 * hash2(ix, iz, sd + 4); // degradación
      const depth = 2 * r * 0.19 * fresh;
      const rim = 2 * r * 0.035 * fresh;
      h += craterProfile(Math.sqrt(d2) / r, depth, rim, r > 4000 ? 0.4 : 0.12);
    }
    return h;
  }

  _named(x, z, s) {
    let h = 0;
    for (const c of NAMED_CRATERS) {
      const dx = x - c.x, dz = z - c.z;
      const d2 = dx * dx + dz * dz;
      if (d2 > (2.6 * c.r) ** 2) continue;
      const d = Math.sqrt(d2);
      // irregularidad del borde
      const ang = Math.atan2(dz, dx);
      const wob = 1 + 0.035 * Math.sin(3 * ang + c.r) + 0.02 * Math.sin(7 * ang + 1.3);
      h += craterProfile(d / (c.r * wob), c.depth, c.rim, c.floor);
    }
    for (const m of NAMED_MASSIFS) {
      const dx = x - m.x, dz = z - m.z;
      const u = dx * Math.cos(m.rot) + dz * Math.sin(m.rot);
      const v = -dx * Math.sin(m.rot) + dz * Math.cos(m.rot);
      const q = Math.sqrt((u / m.a) ** 2 + (v / m.b) ** 2);
      if (q < 3.2) {
        h += m.H * Math.exp(-Math.pow(q, 2.1));
        if (s < 3000) h += 260 * Math.exp(-q * q) * valueNoise(x / 4200, z / 4200, 911);
      }
    }
    {
      const dx = x - MOUTON.x, dz = z - MOUTON.z;
      const r = Math.hypot(dx, dz);
      if (r < MOUTON.r0 + MOUTON.w + 4000) {
        const ang = Math.atan2(dz, dx);
        const re = r * (1 + 0.1 * Math.sin(3 * ang + 1) + 0.06 * Math.sin(5 * ang + 2.2));
        const top = 1 - smoothstep(MOUTON.r0, MOUTON.r0 + MOUTON.w, re);
        h += MOUTON.H * top + 120 * (1 - Math.min(1, (re / MOUTON.r0) ** 2)) * top;
      }
    }
    {
      // Cresta de Conexión
      let best = 1e12;
      for (let i = 0; i < RIDGE.pts.length - 1; i++) {
        const r = distToSegment(x, z, RIDGE.pts[i], RIDGE.pts[i + 1]);
        if (r.d < best) best = r.d;
      }
      if (best < RIDGE.w * 4) h += RIDGE.H * Math.exp(-Math.pow(best / RIDGE.w, 1.6));
    }
    return h;
  }

  /**
   * Muestrea una grilla regular de alturas (para mapas, iluminación y minimapa).
   * Devuelve Float32Array de n×n con origen (x0, z0) y paso `step`.
   */
  sampleGrid(x0, z0, step, n, lodSpacing = step) {
    const out = new Float32Array(n * n);
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
      out[j * n + i] = this.heightLOD(x0 + i * step, z0 + j * step, lodSpacing);
    }
    return out;
  }
}

/** Muestreador bilineal de una grilla (usado por el worker y la navegación). */
export class GridSampler {
  constructor(data, x0, z0, step, n) { Object.assign(this, { data, x0, z0, step, n }); }
  contains(x, z) {
    const u = (x - this.x0) / this.step, v = (z - this.z0) / this.step;
    return u >= 0 && v >= 0 && u < this.n - 1 && v < this.n - 1;
  }
  sample(x, z) {
    const u = (x - this.x0) / this.step, v = (z - this.z0) / this.step;
    const i = Math.max(0, Math.min(this.n - 2, Math.floor(u)));
    const j = Math.max(0, Math.min(this.n - 2, Math.floor(v)));
    const fx = Math.max(0, Math.min(1, u - i)), fz = Math.max(0, Math.min(1, v - j));
    const d = this.data, n = this.n, k = j * n + i;
    const a = d[k], b = d[k + 1], c = d[k + n], e = d[k + n + 1];
    return a + (b - a) * fx + (c - a) * fz + (a - b - c + e) * fx * fz;
  }
}
