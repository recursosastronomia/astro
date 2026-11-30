#!/usr/bin/env python3
"""
build_lola_tiles.py — Convierte los DEM polares de LRO LOLA (PDS3 .IMG + .LBL) en las teselas
que usa SeleneDrive 90S (data/dem/).

Paquete "liviano" (descarga ≈ 1 GB):
  LDEM_80S_80M   → toda la región 80°S–90°S a 80 m/píxel  + vista general a 640 m/píxel
  LDEM_875S_10M  → parche POLO (±32 km: polo, Shackleton, Cresta de Conexión, borde de Gerlache) a 10 m
  LDEM_85S_20M   → parches MALAPERT y MOUTON (±12 km) a 20 m

Uso (desde la carpeta SeleneDrive):
  python3 tools/build_lola_tiles.py _lola_raw data/dem

Formato de salida
  • index.json con la lista de productos (del más fino al más grueso).
  • Teselas de 256×256 Int16 (DN LOLA: altura = DN·0,5 m sobre el radio 1737,4 km),
    codificadas por diferencias en cada fila y comprimidas con zlib (.z).
  • Mundo de SeleneDrive: X = x del mapa (hacia 90° E), Z = −y del mapa (filas del IMG → +Z).

Proyección PDS (LBL): x = (sample − S0 − 1)·res,  y = (1 − line + L0)·res   (sample y line desde 1)
"""
import json, math, os, re, sys, zlib
import numpy as np

TILE = 256
R = 1737400.0
NODATA = -32768


def float_patch(h, x0, ytop, res, pid, out, fill=None):
    """Producto de alta resolución desde una grilla float (m). NaN → relleno o sin dato.
    Cuantización 0,1 m alrededor de la mediana (o 0,2 m si el rango es grande)."""
    if fill is not None:
        m = ~np.isfinite(h)
        if m.any():
            h = h.copy(); h[m] = fill[m]
    v = h[np.isfinite(h)]
    off = float(np.round(np.median(v)))
    span = max(v.max() - off, off - v.min())
    sc = 0.1 if span < 3200 else 0.2
    q = np.where(np.isfinite(h), np.clip(np.round((h - off) / sc), -32767, 32767), NODATA).astype(np.int16)
    reader = lambda a, b, c, d: q[a:b, c:d]
    rows, cols = q.shape
    e, sz = write_product(out, pid, reader, rows, cols, res, x0, -ytop, scale=sc, offset=off)
    e['patch'] = True
    return e, sz


def read_geotiff(path):
    from PIL import Image
    Image.MAX_IMAGE_PIXELS = None
    im = Image.open(path)
    t = im.tag_v2
    sx = t[33550][0]; tie = t[33922]
    h = np.array(im, dtype=np.float32)
    h[h < -1e20] = np.nan
    return h, tie[3], tie[4], sx  # x0 (borde izq.), y superior, resolución


def sample_grid(h, gx0, gytop, gres, xs, ys):
    """Muestreo bilineal de la grilla h en coordenadas de mapa (xs, ys)."""
    u = (xs - gx0) / gres - 0.5; v = (gytop - ys) / gres - 0.5
    i = np.clip(np.floor(u).astype(int), 0, h.shape[1] - 2); j = np.clip(np.floor(v).astype(int), 0, h.shape[0] - 2)
    fu = np.clip(u - i, 0, 1); fv = np.clip(v - j, 0, 1)
    a, b, c, d = h[j, i], h[j, i + 1], h[j + 1, i], h[j + 1, i + 1]
    out = a * (1 - fu) * (1 - fv) + b * fu * (1 - fv) + c * (1 - fu) * fv + d * fu * fv
    inside = (u >= 0) & (v >= 0) & (u <= h.shape[1] - 1) & (v <= h.shape[0] - 1)
    return np.where(inside, out, np.nan)


def label(path):
    txt = open(path, 'r', errors='ignore').read()

    def key(k, cast=str, default=None):
        m = re.search(r'^\s*' + k + r'\s*=\s*"?([^"\r\n]+)', txt, re.M)
        if not m:
            return default
        v = m.group(1).split('<')[0].strip().strip('"')
        return cast(v)
    lab = dict(
        lines=key('LINES', int), samples=key('LINE_SAMPLES', int),
        stype=key('SAMPLE_TYPE', str, 'LSB_INTEGER'), bits=key('SAMPLE_BITS', int, 16),
        scale=key('SCALING_FACTOR', float, 1.0), offset=key('OFFSET', float, 0.0),
        res=key('MAP_SCALE', float), l0=key('LINE_PROJECTION_OFFSET', float), s0=key('SAMPLE_PROJECTION_OFFSET', float),
        clat=key('CENTER_LATITUDE', float, -90.0), clon=key('CENTER_LONGITUDE', float, 0.0),
        missing=key('MISSING_CONSTANT', str, None), radius=key('A_AXIS_RADIUS', float, 1737.4),
    )
    if lab['res'] is not None and lab['res'] < 5 and 'KM/PIXEL' in txt.upper():
        lab['res'] *= 1000.0
    base = os.path.splitext(path)[0]
    lab['img'] = next((base + e for e in ('.IMG', '.img') if os.path.exists(base + e)), None)
    lab['text'] = txt
    return lab


def open_img(lab):
    t = lab['stype'].upper()
    end = '>' if t.startswith('MSB') else '<'
    if 'REAL' in t:
        dt = end + 'f4'
    elif 'UNSIGNED' in t:
        dt = end + 'u2'
    else:
        dt = end + 'i2'
    return np.memmap(lab['img'], dtype=np.dtype(dt), mode='r', shape=(lab['lines'], lab['samples']))


def to_dn(block, lab):
    """Bloque crudo → DN Int16 en unidades de 0,5 m sobre el radio medio."""
    b = np.asarray(block)
    if b.dtype.kind == 'f':
        h = b.astype(np.float64) * lab['scale'] + lab['offset']
        if np.nanmedian(np.abs(h)) > 1e5:
            h -= R
        return np.clip(np.round(h / 0.5), -32767, 32767).astype(np.int16)
    h = b.astype(np.float64) * lab['scale'] + (lab['offset'] - R if abs(lab['offset']) > 1e5 else lab['offset'])
    return np.clip(np.round(h / 0.5), -32767, 32767).astype(np.int16)


def encode(tile):
    t = tile.astype(np.int32)
    d = np.empty_like(t)
    d[:, 0] = t[:, 0]
    d[:, 1:] = t[:, 1:] - t[:, :-1]
    return zlib.compress(d.astype('<i2').tobytes(), 9)  # el desborde se corrige con aritmética de 16 bits al decodificar


def latlon_world(lat, lon):
    rho = 2 * R * math.tan(math.pi / 4 + math.radians(lat) / 2)
    return rho * math.sin(math.radians(lon)), -rho * math.cos(math.radians(lon))


def write_product(out, pid, dn_reader, rows, cols, res, x0, z0, scale=0.5, offset=0.0):
    """dn_reader(r0, r1, c0, c1) → Int16 DN. Escribe teselas y devuelve la entrada de index.json."""
    d = os.path.join(out, pid)
    os.makedirs(d, exist_ok=True)
    ny, nx = (rows + TILE - 1) // TILE, (cols + TILE - 1) // TILE
    total = 0
    for j in range(ny):
        for i in range(nx):
            fn = os.path.join(d, f'{i}_{j}.z')
            if os.path.exists(fn):  # reanudable: la tesela ya existe y es válida
                try:
                    if len(zlib.decompress(open(fn, 'rb').read())) == TILE * TILE * 2:
                        total += os.path.getsize(fn)
                        continue
                except zlib.error:
                    pass
            r0, c0 = j * TILE, i * TILE
            r1, c1 = min(rows, r0 + TILE), min(cols, c0 + TILE)
            t = np.full((TILE, TILE), NODATA, np.int16)
            blk = dn_reader(r0, r1, c0, c1)
            t[:r1 - r0, :c1 - c0] = blk
            if c1 - c0 < TILE:
                t[:, c1 - c0:] = t[:, c1 - c0 - 1:c1 - c0]
            if r1 - r0 < TILE:
                t[r1 - r0:, :] = t[r1 - r0 - 1:r1 - r0, :]
            data = encode(t)
            total += len(data)
            open(fn + '.tmp', 'wb').write(data)
            os.replace(fn + '.tmp', fn)
        print(f'  {pid}: fila {j + 1}/{ny}', file=sys.stderr, end='\r')
    print(f'\n  {pid}: {nx * ny} teselas, {total / 1e6:.1f} MB', file=sys.stderr)
    return dict(id=pid, res=res, x0=x0, z0=z0, cols=cols, rows=rows, tile=TILE, scale=scale, offset=offset,
                path=f'{pid}/{{i}}_{{j}}.z', codec='zdelta'), total


def crop(lab, mm, cx, cz, half):
    """Ventana [cx±half, cz±half] (m del mundo) dentro del producto."""
    res = lab['res']
    px0, pz0 = -lab['s0'] * res, -lab['l0'] * res
    c0 = max(0, int(math.floor((cx - half - px0) / res)))
    c1 = min(lab['samples'], int(math.ceil((cx + half - px0) / res)) + 1)
    r0 = max(0, int(math.floor((cz - half - pz0) / res)))
    r1 = min(lab['lines'], int(math.ceil((cz + half - pz0) / res)) + 1)
    reader = lambda a, b, c, d: to_dn(mm[r0 + a:r0 + b, c0 + c:c0 + d], lab)
    return reader, r1 - r0, c1 - c0, px0 + c0 * res, pz0 + r0 * res


def main():
    src = sys.argv[1] if len(sys.argv) > 1 else '_lola_raw'
    out = sys.argv[2] if len(sys.argv) > 2 else 'data/dem'
    os.makedirs(out, exist_ok=True)
    find = lambda name: os.path.join(src, name + '.LBL') if os.path.exists(os.path.join(src, name + '.LBL')) else None
    products, total = [], 0

    # ── base 80 m + vista general 640 m ──
    lb = find('LDEM_80S_80M')
    if not lb:
        sys.exit('Falta LDEM_80S_80M.LBL/.IMG en ' + src)
    L80 = label(lb); M80 = open_img(L80)
    print(f'LDEM_80S_80M {L80["samples"]}×{L80["lines"]} res {L80["res"]} S0 {L80["s0"]} L0 {L80["l0"]}', file=sys.stderr)
    x0, z0 = -L80['s0'] * L80['res'], -L80['l0'] * L80['res']
    base_reader = lambda a, b, c, d: to_dn(M80[a:b, c:d], L80)

    # parches de alta resolución (opcionales según lo descargado)
    patches = []
    lp = find('LDEM_875S_10M')
    if lp:
        patches.append(('POLE_10M', lp, 0.0, 0.0, 32000))
    l20 = find('LDEM_85S_20M')
    if l20:
        # centros: cima de Malapert y meseta de Mouton (búsqueda en la base de 80 m)
        def highest_near(lat, lon, rad):
            wx, wz = latlon_world(lat, lon)
            c = int((wx - x0) / L80['res']); r = int((wz - z0) / L80['res']); k = int(rad / L80['res'])
            win = to_dn(M80[max(0, r - k):r + k, max(0, c - k):c + k], L80).astype(np.float32)
            from numpy.lib.stride_tricks import sliding_window_view as sw
            sm = sw(np.pad(win, 3, mode='edge'), (7, 7)).mean(axis=(2, 3))  # suaviza para evitar picos aislados
            j, i = np.unravel_index(np.argmax(sm), sm.shape)
            return x0 + (max(0, c - k) + i) * L80['res'], z0 + (max(0, r - k) + j) * L80['res']
        mx, mz = highest_near(-86.0, 2.7, 15000)
        ux, uz = highest_near(-85.6, 31.0, 15000)
        print(f'Malapert cima ≈ ({mx:.0f}, {mz:.0f}); Mouton ≈ ({ux:.0f}, {uz:.0f})', file=sys.stderr)
        patches.append(('MALAPERT_20M', l20, mx, mz, 12000))
        patches.append(('MOUTON_20M', l20, ux, uz, 12000))

    for pid, lpath, cx, cz, half in patches:
        Lb = label(lpath); mm = open_img(Lb)
        print(f'{os.path.basename(lpath)} {Lb["samples"]}×{Lb["lines"]} res {Lb["res"]}', file=sys.stderr)
        reader, rows, cols, px, pz = crop(Lb, mm, cx, cz, half)
        e, sz = write_product(out, pid, reader, rows, cols, Lb['res'], px, pz)
        e['patch'] = True
        products.append(e); total += sz

    # ── parches de muy alta resolución (carpeta hires/) ──
    hd = os.path.join(src, 'hires')
    sites = {'Site01': 'SITE01_CRESTA_5M', 'Site04': 'SITE04_SHACKLETON_5M', 'Site11': 'SITE11_GERLACHE_5M', 'Site23': 'SITE23_MALAPERT_5M'}
    site01 = None
    for key, pid in sites.items():
        f = os.path.join(hd, f'{key}_final_adj_5mpp_surf.tif')
        if not os.path.exists(f):
            continue
        h, gx0, gytop, gres = read_geotiff(f)
        # GeoTIFF: el punto de amarre es la ESQUINA del píxel → centro del primer píxel = +res/2
        e, sz = float_patch(h, gx0 + gres / 2, gytop - gres / 2, gres, pid, out)
        products.append(e); total += sz
        print(f'{pid}: {h.shape} x0 {gx0} ytop {gytop}', file=sys.stderr)
        if key == 'Site01':
            site01 = (h, gx0, gytop, gres)
    nac = os.path.join(hd, 'NAC_DTM_ESALL_CR1_P895S2222.IMG')
    if os.path.exists(nac):
        n, res, L0, S0 = 2500, 2.0, -4770.0, 6690.0
        a = np.fromfile(nac, dtype='<f4', offset=10000, count=n * n).reshape(n, n).astype(np.float32)
        a[a < -1e30] = np.nan
        x0n, ytop = -S0 * res, L0 * res          # centro del píxel (0, 0)
        fill = None
        if site01 is not None:                   # huecos del estéreo NAC → LOLA 5 m
            xs = x0n + np.arange(n) * res; ys = ytop - np.arange(n) * res
            XX, YY = np.meshgrid(xs, ys)
            fill = sample_grid(site01[0], site01[1], site01[2], site01[3], XX, YY).astype(np.float32)
        e, sz = float_patch(a, x0n, ytop, res, 'NAC_CR1_2M', out, fill)
        products.append(e); total += sz
        print(f'NAC_CR1_2M: x0 {x0n} ytop {ytop}', file=sys.stderr)

    e, sz = write_product(out, 'LDEM_80S_80M', base_reader, L80['lines'], L80['samples'], L80['res'], x0, z0)
    products.append(e); total += sz

    # vista general 640 m (un único archivo): promedio de bloques 8×8
    k = 8
    n = L80['lines'] // k
    full = to_dn(M80[:n * k, :n * k], L80).astype(np.float32)
    ov = full.reshape(n, k, n, k).mean(axis=(1, 3))
    ov_dn = np.round(ov).astype(np.int16)
    pad = np.zeros((((n + TILE - 1) // TILE) * TILE,) * 2, np.int16)
    pad[:n, :n] = ov_dn
    pad[n:, :] = pad[n - 1:n, :]; pad[:, n:] = pad[:, n - 1:n]
    d = os.path.join(out, 'OVERVIEW_640M'); os.makedirs(d, exist_ok=True)
    nt = pad.shape[0] // TILE
    for j in range(nt):
        for i in range(nt):
            data = encode(pad[j * TILE:(j + 1) * TILE, i * TILE:(i + 1) * TILE])
            total += len(data)
            open(os.path.join(d, f'{i}_{j}.z'), 'wb').write(data)
    res_ov = L80['res'] * k
    products.append(dict(id='OVERVIEW_640M', res=res_ov, x0=x0 + (k - 1) / 2 * L80['res'], z0=z0 + (k - 1) / 2 * L80['res'],
                         cols=n, rows=n, tile=TILE, scale=0.5, offset=0, path='OVERVIEW_640M/{i}_{j}.z', codec='zdelta', preload=True))

    products.sort(key=lambda p: p['res'])
    meta = dict(source='NASA LRO LOLA (PDS GDR polar LDEM)', radius=R, products=products)
    json.dump(meta, open(os.path.join(out, 'index.json'), 'w'), indent=1)
    print(f'OK: {len(products)} productos, {total / 1e6:.1f} MB → {out}/index.json', file=sys.stderr)


if __name__ == '__main__':
    main()
