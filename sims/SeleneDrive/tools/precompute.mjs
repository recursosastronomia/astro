// ─────────────────────────────────────────────────────────────────────────────
// precompute.mjs — Cálculos previos para que el juego arranque rápido
//   • data/dem/sites.json      ubicación de bordes, cimas y crestas sobre el relieve real
//   • data/dem/GLOBAL_512.z    grilla global de alturas 512² (≈1,2 km) para iluminación y mapas
//   • data/dem/PSR_256.z       mapa de zonas en sombra permanente (no depende de la fecha)
// Uso (desde la carpeta SeleneDrive, con Node 18+):  node tools/precompute.mjs
// ─────────────────────────────────────────────────────────────────────────────
import fs from 'fs';
import zlib from 'zlib';
import path from 'path';
import { fileURLToPath, pathToFileURL } from 'url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
globalThis.fetch = async (url) => {
  const p = path.join(ROOT, String(url));
  if (!fs.existsSync(p)) return { ok: false, status: 404 };
  return new Response(fs.readFileSync(p));
};
const imp = (f) => import(pathToFileURL(path.join(ROOT, f)).href);
const { DemProvider } = await imp('js/terrain/DemProvider.js');
const { TerrainModel, GridSampler } = await imp('js/terrain/TerrainModel.js');
const { ensureSite, SITES } = await imp('js/game/Sites.js');
const { worldToLatLon } = await imp('js/core/Projection.js');
const { horizonAngle } = await imp('js/terrain/Horizon.js');

const dem = new DemProvider('data/dem/');
if (!(await dem.init())) { console.error('No hay data/dem/index.json'); process.exit(1); }
const T = new TerrainModel(); T.setDemProvider(dem);

// sitios
for (const id of ['shackleton', 'ridge', 'malapert', 'mouton', 'cabeus', 'degerlache', 'pole']) {
  await ensureSite(id, T, dem);
  const s = SITES[id], ll = worldToLatLon(s.x, s.z);
  console.log(id.padEnd(11), ll.lat.toFixed(4), ll.lon.toFixed(3));
}
fs.writeFileSync(path.join(ROOT, 'data/dem/sites.json'), JSON.stringify(SITES));

// grilla global
const n = 512, half = 312000, step = (2 * half) / (n - 1);
for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) {} // (vista general ya cargada)
const g = T.sampleGrid(-half, -half, step, n, step);
const q = new Int16Array(n * n);
for (let k = 0; k < g.length; k++) q[k] = Math.max(-32767, Math.min(32767, Math.round(g[k] / 0.5)));
const d = new Int16Array(n * n);
for (let r = 0; r < n; r++) { d[r * n] = q[r * n]; for (let c = 1; c < n; c++) d[r * n + c] = (q[r * n + c] - q[r * n + c - 1]) << 16 >> 16; }
fs.writeFileSync(path.join(ROOT, 'data/dem/GLOBAL_512.z'), zlib.deflateSync(Buffer.from(d.buffer), { level: 9 }));

// PSR (misma lógica que el worker)
const gs = new GridSampler(Float32Array.from(q, (v) => v * 0.5), -half, -half, step, n);
const m = 256, ps = (2 * half) / (m - 1), out = new Uint8Array(m * m), DEC = 1.543 + 0.27;
for (let j = 0; j < m; j++) for (let i = 0; i < m; i++) {
  const x = -half + i * ps, z = -half + j * ps;
  const h0 = gs.sample(x, z) + 2;
  const { lat, lon } = worldToLatLon(x, z);
  const colat = 90 + lat;
  let shadowed = true;
  for (let k = 0; k < 16 && shadowed; k++) {
    const az = k * 22.5, elMax = colat * Math.cos((az - lon) * Math.PI / 180) + DEC;
    if (elMax < -3) continue;
    if (horizonAngle(x, z, h0, az, [gs], { start: ps * 0.75, grow: 1.12, maxDist: 200000, stopAbove: elMax + 0.1 }) < elMax) shadowed = false;
  }
  out[j * m + i] = shadowed ? 255 : 0;
}
fs.writeFileSync(path.join(ROOT, 'data/dem/PSR_256.z'), zlib.deflateSync(Buffer.from(out.buffer), { level: 9 }));
console.log('OK: sites.json, GLOBAL_512.z, PSR_256.z');
