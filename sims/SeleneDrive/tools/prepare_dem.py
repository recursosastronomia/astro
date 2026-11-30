#!/usr/bin/env python3
"""
prepare_dem.py — Convierte productos LRO LOLA polares (PDS3 .IMG + .LBL) en teselas
para SeleneDrive 90S (data/dem/).

Productos sugeridos (PDS Geosciences Node, LRO LOLA RDR polares, proyección estereográfica polar sur):
  LDEM_80S_20M   (20 m/píxel, 80°S–90°S)
  LDEM_85S_10M   (10 m/píxel, 85°S–90°S)
  LDEM_875S_5M   ( 5 m/píxel, 87,5°S–90°S)

Uso:
  python3 tools/prepare_dem.py LDEM_875S_5M.LBL LDEM_85S_10M.LBL LDEM_80S_20M.LBL --out data/dem

Requisitos: Python 3 + numpy.  Lee las claves del .LBL: LINES, LINE_SAMPLES, SAMPLE_TYPE,
SAMPLE_BITS, SCALING_FACTOR, OFFSET, MAP_SCALE, LINE_PROJECTION_OFFSET, SAMPLE_PROJECTION_OFFSET.
Las alturas se guardan como Int16 (cuantización 0,5 m) relativas al radio medio 1737,4 km.

Convención de SeleneDrive: X del mundo = x del mapa (hacia 90° E), Z del mundo = −y del mapa.
En los productos LOLA polares sur la fila 0 está arriba (y máxima, hacia 0°), así que las filas
avanzan en +Z del mundo, igual que las teselas.
"""
import argparse, json, os, re, sys
import numpy as np

TILE = 256
QUANT = 0.5   # m por unidad Int16
NODATA = -32768


def read_label(path):
    txt = open(path, 'r', errors='ignore').read()
    def key(k, cast=str, default=None):
        m = re.search(r'^\s*' + k + r'\s*=\s*"?([^"\r\n<]+)', txt, re.M)
        return cast(m.group(1).strip()) if m else default
    lab = {
        'lines': key('LINES', int), 'samples': key('LINE_SAMPLES', int),
        'type': key('SAMPLE_TYPE', str, 'LSB_INTEGER'), 'bits': key('SAMPLE_BITS', int, 16),
        'scale': key('SCALING_FACTOR', float, 1.0), 'offset': key('OFFSET', float, 0.0),
        'mapscale_km': key('MAP_SCALE', lambda s: float(s.split()[0]), None),
        'line_off': key('LINE_PROJECTION_OFFSET', float), 'samp_off': key('SAMPLE_PROJECTION_OFFSET', float),
        'file': key('\\^IMAGE', str, None),
    }
    img = os.path.splitext(path)[0] + '.IMG'
    if not os.path.exists(img):
        img = os.path.splitext(path)[0] + '.img'
    lab['img'] = img
    return lab


def dtype_of(lab):
    t, b = lab['type'].upper(), lab['bits']
    end = '>' if t.startswith('MSB') else '<'
    if 'REAL' in t or 'FLOAT' in t:
        return np.dtype(end + ('f4' if b == 32 else 'f8'))
    if 'UNSIGNED' in t:
        return np.dtype(end + ('u2' if b == 16 else 'u4'))
    return np.dtype(end + ('i2' if b == 16 else 'i4'))


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('labels', nargs='+')
    ap.add_argument('--out', default='data/dem')
    a = ap.parse_args()
    os.makedirs(a.out, exist_ok=True)
    products = []
    for lp in a.labels:
        lab = read_label(lp)
        pid = os.path.splitext(os.path.basename(lp))[0].upper()
        res = (lab['mapscale_km'] or 0) * 1000 if lab['mapscale_km'] and lab['mapscale_km'] < 1 else (lab['mapscale_km'] or 20)
        print(f'{pid}: {lab["samples"]}×{lab["lines"]}  {res} m/px', file=sys.stderr)
        data = np.memmap(lab['img'], dtype=dtype_of(lab), mode='r', shape=(lab['lines'], lab['samples']))
        # esquina superior izquierda en metros del mapa (PDS: x = (sample − SAMPLE_PROJECTION_OFFSET − 1)·escala)
        x0 = (0 - lab['samp_off']) * res
        y0 = (lab['line_off'] - 0) * res
        world_x0, world_z0 = x0, -y0
        d = os.path.join(a.out, pid); os.makedirs(d, exist_ok=True)
        nt_x = (lab['samples'] + TILE - 1) // TILE
        nt_y = (lab['lines'] + TILE - 1) // TILE
        for j in range(nt_y):
            for i in range(nt_x):
                blk = np.full((TILE, TILE), np.nan, dtype=np.float32)
                src = np.asarray(data[j * TILE:(j + 1) * TILE, i * TILE:(i + 1) * TILE], dtype=np.float64)
                h = src * lab['scale'] + lab['offset']
                if abs(lab['offset']) > 1e5 or np.nanmean(np.abs(h)) > 1e5:
                    h = h - 1737400.0  # producto en radio absoluto → relativo al radio medio
                if np.nanmean(np.abs(h)) < 50 and lab['scale'] == 1.0:
                    h = h * 1000.0     # producto en km
                blk[:h.shape[0], :h.shape[1]] = h
                q = np.where(np.isfinite(blk), np.clip(np.round(blk / QUANT), -32767, 32767), NODATA).astype('<i2')
                q.tofile(os.path.join(d, f'{i}_{j}.i16'))
        products.append({'id': pid, 'res': res, 'x0': world_x0, 'z0': world_z0, 'cols': lab['samples'], 'rows': lab['lines'],
                         'tile': TILE, 'scale': QUANT, 'offset': 0, 'path': f'{pid}/{{i}}_{{j}}.i16'})
    json.dump({'products': products}, open(os.path.join(a.out, 'index.json'), 'w'), indent=2)
    print('OK →', os.path.join(a.out, 'index.json'), file=sys.stderr)


if __name__ == '__main__':
    main()
