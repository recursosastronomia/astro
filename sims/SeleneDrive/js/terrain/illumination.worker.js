// ─────────────────────────────────────────────────────────────────────────────
// illumination.worker.js — Cálculo en segundo plano de:
//   • Grilla global de alturas (512², ±312 km, ≈1,2 km/celda) y grilla local (256², ±12,8 km, 100 m)
//   • Mapas de iluminación solar (fracción visible del disco solar, 0..255)
//   • Mapa de Zonas en Sombra Permanente (PSR) por horizonte en 16 acimuts
// Mensajes: {type:'global'|'local'|'psr', ...}  →  respuesta con ArrayBuffers transferibles
// ─────────────────────────────────────────────────────────────────────────────
import { TerrainModel, GridSampler } from './TerrainModel.js';
import { worldToLatLon, directionFromSubPoint } from '../core/Projection.js';
import { horizonAngle, diskVisibility } from './Horizon.js';

const G = { n: 512, half: 312000 };
G.step = (2 * G.half) / (G.n - 1);
const L = { n: 256, half: 12800 };
L.step = (2 * L.half) / (L.n - 1);

let terrain = new TerrainModel();
let globalSampler = null;
let localSampler = null;

function ensureGlobal(heights) {
  if (globalSampler && !heights) return;
  const data = heights || terrain.sampleGrid(-G.half, -G.half, G.step, G.n, G.step);
  globalSampler = new GridSampler(data, -G.half, -G.half, G.step, G.n);
}

function sunMap(sampler, near, subSun, maxDist) {
  const n = sampler.n, out = new Uint8Array(n * n);
  const samplers = near ? [near, globalSampler] : [globalSampler];
  for (let j = 0; j < n; j++) {
    for (let i = 0; i < n; i++) {
      const x = sampler.x0 + i * sampler.step, z = sampler.z0 + j * sampler.step;
      const h0 = sampler.data[j * n + i] + 2;
      const { lat, lon } = worldToLatLon(x, z);
      const sun = directionFromSubPoint(lat, lon, subSun.lat, subSun.lon);
      if (sun.el < -1.2) { out[j * n + i] = 0; continue; }
      const hz = horizonAngle(x, z, h0, sun.azGrid, samplers, {
        start: sampler.step * 0.75, grow: 1.11, maxDist, stopAbove: sun.el + 0.3,
      });
      out[j * n + i] = Math.round(255 * diskVisibility(sun.el, hz));
    }
  }
  return out;
}

self.onmessage = (ev) => {
  const m = ev.data;
  if (m.type === 'init') {
    terrain = new TerrainModel({ seed: m.seed ?? 1969 });
    globalSampler = null;
    return;
  }
  if (m.type === 'global') {
    const t0 = performance.now();
    ensureGlobal(m.heights ? new Float32Array(m.heights) : null);
    const near = { maxDist: 1e9, sample: (x, z) => globalSampler.sample(x, z), contains: (x, z) => globalSampler.contains(x, z) };
    const sun = sunMap(globalSampler, null, m.subSun, 280000);
    void near;
    const h = globalSampler.data.slice();
    self.postMessage({ type: 'global', id: m.id, n: G.n, x0: -G.half, step: G.step, heights: h.buffer, sun: sun.buffer, ms: performance.now() - t0 }, [h.buffer, sun.buffer]);
    return;
  }
  if (m.type === 'local') {
    const t0 = performance.now();
    ensureGlobal();
    const x0 = m.cx - L.half, z0 = m.cz - L.half;
    const data = m.heights ? new Float32Array(m.heights) : terrain.sampleGrid(x0, z0, L.step, L.n, L.step);
    localSampler = new GridSampler(data, x0, z0, L.step, L.n);
    const near = { maxDist: 30000, sample: (x, z) => localSampler.sample(x, z), contains: (x, z) => localSampler.contains(x, z) };
    const sun = sunMap(localSampler, near, m.subSun, 280000);
    const h = data.slice();
    self.postMessage({ type: 'local', id: m.id, n: L.n, x0, z0, step: L.step, heights: h.buffer, sun: sun.buffer, ms: performance.now() - t0 }, [h.buffer, sun.buffer]);
    return;
  }
  if (m.type === 'psr') {
    // PSR: el horizonte supera la elevación solar máxima posible en TODOS los acimuts
    ensureGlobal();
    const n = 256, step = (2 * G.half) / (n - 1), out = new Uint8Array(n * n);
    const DEC_MAX = 1.543 + 0.27;
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
      const x = -G.half + i * step, z = -G.half + j * step;
      const h0 = globalSampler.sample(x, z) + 2;
      const { lat, lon } = worldToLatLon(x, z);
      const colat = 90 + lat;
      let shadowed = true;
      for (let k = 0; k < 16 && shadowed; k++) {
        const az = k * 22.5;
        // elevación solar máxima posible en ese acimut ≈ colatitud·cos(acimut verdadero) + δmáx + radio solar
        const elMax = colat * Math.cos((az - lon) * Math.PI / 180) + DEC_MAX;
        if (elMax < -3) continue;
        const hz = horizonAngle(x, z, h0, az, [globalSampler], { start: step * 0.75, grow: 1.12, maxDist: 200000, stopAbove: elMax + 0.1 });
        if (hz < elMax) shadowed = false;
      }
      out[j * n + i] = shadowed ? 255 : 0;
    }
    self.postMessage({ type: 'psr', n, x0: -G.half, step, psr: out.buffer }, [out.buffer]);
  }
};
