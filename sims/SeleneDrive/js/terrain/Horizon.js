// ─────────────────────────────────────────────────────────────────────────────
// Horizon.js — Ángulo de horizonte topográfico por "raymarching" sobre la grilla de alturas
//
// Para un punto P (x, z, h0) y un acimut de cuadrícula A, se avanza horizontalmente
// una distancia t y se compara el terreno con un rayo rasante. La curvatura lunar
// se incluye bajando el terreno lejano t²/(2R):
//     ángulo(t) = atan( (h(t) − t²/2R − h0) / t )
// El horizonte es el máximo de esos ángulos. Un objeto (Sol, Tierra, relé) es visible
// si su elevación supera el horizonte en su acimut.
// ─────────────────────────────────────────────────────────────────────────────
import { R_MOON, DEG } from '../core/Projection.js';

/**
 * @param {Array} samplers  lista ordenada de { maxDist, sample(x,z), contains?(x,z) }
 * @returns ángulo de horizonte en grados
 */
export function horizonAngle(x, z, h0, azGridDeg, samplers, opts = {}) {
  const a = azGridDeg * DEG;
  const dx = Math.sin(a), dz = -Math.cos(a);
  let t = opts.start ?? 4;
  const grow = opts.grow ?? 1.1;
  const maxT = opts.maxDist ?? 260000;
  const stopAbove = opts.stopAbove ?? 90; // se puede cortar si ya supera este ángulo
  let maxTan = -1e9;
  const tanStop = Math.tan(stopAbove * DEG);
  while (t < maxT) {
    const px = x + dx * t, pz = z + dz * t;
    let h = null;
    for (const s of samplers) {
      if (t > s.maxDist) continue;
      if (s.contains && !s.contains(px, pz)) continue;
      h = s.sample(px, pz);
      break;
    }
    if (h === null) break;
    const tn = (h - (t * t) / (2 * R_MOON) - h0) / t;
    if (tn > maxTan) { maxTan = tn; if (maxTan > tanStop) break; }
    t = Math.max(t * grow, t + (opts.minStep ?? 2));
  }
  return Math.atan(maxTan) / DEG;
}

/** Visibilidad de un disco (Sol r=0,27°) como fracción 0..1 dado elevación y horizonte. */
export function diskVisibility(elDeg, horizonDeg, radiusDeg = 0.27) {
  const d = (elDeg - horizonDeg) / radiusDeg; // −1..1 sobre el disco
  if (d <= -1) return 0;
  if (d >= 1) return 1;
  // fracción de área de un disco por encima de una recta
  const th = Math.acos(-d);
  return (th - Math.sin(th) * Math.cos(th)) / Math.PI;
}
