// ─────────────────────────────────────────────────────────────────────────────
// DemProvider.js — Relieve real LRO LOLA: pirámide multirresolución de teselas
//
// Lee data/dem/index.json (generado por tools/build_lola_tiles.py). Productos típicos:
//   NAC_CR1_2M     Cresta de Conexión, estéreo LROC NAC (DLR) a 2 m
//   SITE01/04/11/23_5M  LOLA 5 m por sitio (Barker et al., NASA PGDA)
//   POLE_10M       parche ±32 km alrededor del polo (LDEM_875S_10M)
//   MALAPERT_20M   parche ±12 km (LDEM_85S_20M)       MOUTON_20M  ídem
//   LDEM_80S_80M   toda la región 80° S – 90° S
//   OVERVIEW_640M  vista general (se carga entera al inicio)
// Tesela: 256×256 Int16 (DN; altura = DN·0,5 m sobre R = 1737,4 km), codificada por
// diferencias en cada fila y comprimida con zlib (DecompressionStream 'deflate').
//
// sample(x, z, spacing) → altura BILINEAL del producto más fino ya cargado que convenga al
// espaciado pedido; en los bordes de un parche se mezcla suavemente con el producto inferior.
// ─────────────────────────────────────────────────────────────────────────────

const LOADING = 1, MISSING = 2, NODATA = -32768;

export class DemProvider {
  constructor(baseUrl = 'data/dem/') {
    this.base = baseUrl;
    this.products = [];
    this.ready = false;
    this.version = 0;
    this.listeners = [];
    this.pending = 0;
    this.lastFine = 0; // peso del producto fino en la última muestra (0..1)
  }

  onTile(fn) { this.listeners.push(fn); }

  async init() {
    try {
      const r = await fetch(this.base + 'index.json', { cache: 'no-cache' });
      if (!r.ok) return false;
      const j = await r.json();
      this.meta = j;
      this.products = (j.products || []).sort((a, b) => a.res - b.res).map((p) => ({
        ...p, nx: Math.ceil(p.cols / p.tile), ny: Math.ceil(p.rows / p.tile),
        tiles: new Array(Math.ceil(p.cols / p.tile) * Math.ceil(p.rows / p.tile)).fill(null),
        x1: p.x0 + (p.cols - 1) * p.res, z1: p.z0 + (p.rows - 1) * p.res,
      }));
      // vista general completa antes de empezar
      const ov = this.products.filter((p) => p.preload);
      await Promise.all(ov.flatMap((p) => p.tiles.map((_, k) => this._load(p, k % p.nx, Math.floor(k / p.nx)))));
      this.ready = this.products.length > 0;
      return this.ready;
    } catch (e) {
      console.warn('DEM no disponible:', e);
      return false;
    }
  }

  _load(p, i, j) {
    const k = j * p.nx + i;
    p.loading = p.loading || new Map();
    if (p.loading.has(k)) return p.loading.get(k);
    if (p.tiles[k] !== null) return Promise.resolve();
    const pr = this._fetchTile(p, i, j, k);
    p.loading.set(k, pr);
    return pr;
  }

  async _fetchTile(p, i, j, k) {
    p.tiles[k] = LOADING;
    this.pending++;
    const url = this.base + p.path.replace('{i}', i).replace('{j}', j);
    try {
      const r = await fetch(url);
      if (!r.ok) throw new Error(r.status);
      let buf;
      if (p.codec === 'zdelta') {
        const ds = r.body.pipeThrough(new DecompressionStream('deflate'));
        buf = await new Response(ds).arrayBuffer();
      } else buf = await r.arrayBuffer();
      const a = new Int16Array(buf);
      if (p.codec === 'zdelta') {
        const T = p.tile;
        for (let row = 0; row < T; row++) {
          let acc = 0; const o = row * T;
          for (let c = 0; c < T; c++) { acc = (acc + a[o + c]) << 16 >> 16; a[o + c] = acc; }
        }
      }
      p.tiles[k] = a;
      this.version++;
      const T = p.tile * p.res;
      const box = { x0: p.x0 + i * T, z0: p.z0 + j * T, x1: p.x0 + (i + 1) * T, z1: p.z0 + (j + 1) * T, res: p.res };
      for (const fn of this.listeners) fn(box);
    } catch {
      p.tiles[k] = MISSING;
    } finally { this.pending--; }
  }

  /** Solicita teselas alrededor de un punto. Devuelve las promesas de esas teselas. */
  prefetch(x, z, radiusFor = (res) => (res <= 12 ? 2500 : res <= 25 ? 4000 : res <= 100 ? 16000 : 0)) {
    const list = [];
    if (!this.ready) return list;
    for (const p of this.products) {
      if (p.preload) continue;
      const rad = radiusFor(p.res);
      if (rad <= 0) continue;
      if (x + rad < p.x0 || x - rad > p.x1 || z + rad < p.z0 || z - rad > p.z1) continue;
      const T = p.tile * p.res;
      const i0 = Math.max(0, Math.floor((x - rad - p.x0) / T)), i1 = Math.min(p.nx - 1, Math.floor((x + rad - p.x0) / T));
      const j0 = Math.max(0, Math.floor((z - rad - p.z0) / T)), j1 = Math.min(p.ny - 1, Math.floor((z + rad - p.z0) / T));
      for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
        const t = p.tiles[j * p.nx + i];
        if (t === null || t === LOADING) list.push(this._load(p, i, j));
      }
    }
    return list;
  }

  /** Espera SOLO las teselas cercanas pedidas (inicio, teletransporte), no las de fondo. */
  async waitAround(x, z, radiusFor, timeoutMs = 12000) {
    if (!this.ready) return;
    const list = this.prefetch(x, z, radiusFor);
    if (!list.length) return;
    await Promise.race([Promise.allSettled(list), new Promise((r) => setTimeout(r, timeoutMs))]);
  }

  _bilinear(p, x, z) {
    const u = (x - p.x0) / p.res, v = (z - p.z0) / p.res;
    if (u < 0 || v < 0 || u > p.cols - 1 || v > p.rows - 1) return null;
    let c = Math.floor(u), r = Math.floor(v);
    if (c >= p.cols - 1) c = p.cols - 2;
    if (r >= p.rows - 1) r = p.rows - 2;
    const fx = u - c, fz = v - r, T = p.tile;
    const ti = Math.floor(c / T), tj = Math.floor(r / T);
    const t00 = p.tiles[tj * p.nx + ti];
    if (!(t00 instanceof Int16Array)) return null;
    const lc = c - ti * T, lr = r - tj * T;
    let a, b, d, e;
    if (lc < T - 1 && lr < T - 1) {
      const k = lr * T + lc;
      a = t00[k]; b = t00[k + 1]; d = t00[k + T]; e = t00[k + T + 1];
      if (a === NODATA || b === NODATA || d === NODATA || e === NODATA) return null;
    } else {
      const get = (cc, rr) => {
        const ii = Math.floor(cc / T), jj = Math.floor(rr / T);
        const t = p.tiles[jj * p.nx + ii];
        return t instanceof Int16Array ? t[(rr - jj * T) * T + (cc - ii * T)] : null;
      };
      a = t00[lr * T + lc]; b = get(c + 1, r); d = get(c, r + 1); e = get(c + 1, r + 1);
      if (b === null || d === null || e === null || a === NODATA || b === NODATA || d === NODATA || e === NODATA) return null;
    }
    return (a + (b - a) * fx + (d - a) * fz + (a - b - d + e) * fx * fz) * p.scale + p.offset;
  }

  /**
   * Altura bilineal [m] o null. Con `spacing` > 0 se ignoran productos mucho más finos que el
   * muestreo (evita aliasing). Los parches se funden con el producto inferior en 400 m de borde.
   */
  sample(x, z, spacing = 0) {
    if (!this.ready) return null;
    const P = this.products;
    for (let n = 0; n < P.length; n++) {
      const p = P[n];
      if (spacing > 0 && p.res < spacing * 0.45) continue;
      const h = this._bilinear(p, x, z);
      if (h === null) continue;
      this.lastRes = p.res;
      if (!p.patch) { this.lastFine = 0; return h; }
      const edge = Math.min(x - p.x0, p.x1 - x, z - p.z0, p.z1 - z);
      const w = Math.min(1, edge / 400);
      if (w >= 1) { this.lastFine = 1; return h; }
      // fundido con el siguiente producto disponible
      for (let m = n + 1; m < P.length; m++) {
        const hc = P[m].patch ? null : this._bilinear(P[m], x, z);
        if (hc !== null) { const s = w * w * (3 - 2 * w); this.lastFine = s; this.lastRes = p.res + (P[m].res - p.res) * (1 - s); return hc + (h - hc) * s; }
      }
      this.lastFine = 1;
      return h;
    }
    return null;
  }

  /** Resolución efectiva [m] del mejor producto cargado en (x, z). */
  resolutionAt(x, z) {
    for (const p of this.products) if (this._bilinear(p, x, z) !== null) return p.res;
    return null;
  }
}
