// ─────────────────────────────────────────────────────────────────────────────
// TerrainRenderer.js — Malla de terreno multirresolución tipo "clipmap" alrededor del rover
//
// 13 anillos concéntricos de 128×128 celdas: espaciado 1 m, 2 m, 4 m … 4096 m
// (cobertura del anillo más externo ≈ 524 km). Cada anillo:
//   • se regenera cuando el rover se aleja 16 celdas de su centro (trabajo repartido
//     en varios fotogramas, sin trabas);
//   • deja un hueco donde dibuja el anillo más fino (con un solapamiento hundido).
// El sombreador agrega:
//   • curvatura lunar respecto de la cámara  y −= d²/(2R)
//   • iluminación solar topográfica de los mapas del worker (horizonte lejano)
//   • variación de albedo del regolito y micro-detalle
// Coordenadas: "origen flotante" — la escena usa (mundo − origen) para precisión float32.
// ─────────────────────────────────────────────────────────────────────────────
import * as THREE from 'three';
import { R_MOON } from '../core/Projection.js';

const N = 128;          // celdas por lado
const LEVELS = 13;
const SNAP = 16;        // celdas de desplazamiento antes de regenerar

export class TerrainRenderer {
  constructor(scene, terrain, { lowEnd = false } = {}) {
    this.scene = scene;
    this.terrain = terrain;
    this.origin = new THREE.Vector2(0, 0);
    this.levels = [];
    this.queue = [];
    this.job = null;
    this.lowEnd = lowEnd;
    this.levelCount = lowEnd ? LEVELS - 1 : LEVELS;

    this.uniforms = {
      uOrigin: { value: new THREE.Vector2() },
      uCamXZ: { value: new THREE.Vector2() },
      uInvTwoR: { value: 0.5 / R_MOON },
      uSunGlobal: { value: null },
      uSunGlobalBox: { value: new THREE.Vector3(-312000, -312000, 624000) },
      uSunLocal: { value: null },
      uSunLocalBox: { value: new THREE.Vector3(0, 0, 1) },
      uLocalValid: { value: 0 },
      uGlobalValid: { value: 0 },
      uNoise: { value: makeNoiseTexture() },
      uShowPSR: { value: 0 },
    };
    this.materials = [];
    this.depthMaterial = this._makeDepthMaterial();

    for (let L = 0; L < this.levelCount; L++) this.levels.push(this._makeLevel(L));
  }

  _makeLevel(L) {
    const s = 2 ** L;
    const verts = (N + 1) * (N + 1);
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(verts * 3), 3));
    geo.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(verts * 3), 3));
    geo.setIndex(new THREE.BufferAttribute(new Uint32Array(N * N * 6), 1));
    geo.setDrawRange(0, 0);
    const mat = this._makeMaterial(L);
    this.materials.push(mat);
    const mesh = new THREE.Mesh(geo, mat);
    mesh.frustumCulled = true;
    mesh.receiveShadow = true;
    mesh.castShadow = L <= 5;
    mesh.customDepthMaterial = this.depthMaterial;
    mesh.renderOrder = L;
    this.scene.add(mesh);
    return { L, s, mesh, cx: NaN, cz: NaN, ready: false };
  }

  _makeMaterial(L) {
    const m = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.97, metalness: 0.0 });
    // caja (mundo real) cubierta por el nivel interior: aquí se descartan los fragmentos
    m.userData.innerBox = { value: new THREE.Vector4(1, 1, -1, -1) };
    m.userData.level = L;
    return m;
  }

  /** Aplica los parches de sombreador (llamar DESPUÉS de csm.setupMaterial). */
  patchMaterials() { for (const m of this.materials) this._patch(m); }

  _patch(m) {
    const U = this.uniforms;
    const prev = m.onBeforeCompile;
    m.onBeforeCompile = (shader, renderer) => {
      if (prev) prev.call(m, shader, renderer);
      Object.assign(shader.uniforms, U);
      shader.uniforms.uInnerBox = m.userData.innerBox;
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', `#include <common>
          uniform vec2 uCamXZ; uniform float uInvTwoR; varying vec3 vSdWorld;`)
        .replace('#include <begin_vertex>', `#include <begin_vertex>
          { vec4 sdW = modelMatrix * vec4(transformed, 1.0);
            vSdWorld = sdW.xyz;
            vec2 sdD = sdW.xz - uCamXZ;
            transformed.y -= dot(sdD, sdD) * uInvTwoR; }`);
      const lightsChunk = THREE.ShaderChunk.lights_fragment_begin.split('getDirectionalLightInfo( directionalLight, directLight );')
        .join(`getDirectionalLightInfo( directionalLight, directLight );
          { // fotometría lunar-Lambert (McEwen): el regolito no es lambertiano; con luz y vista rasantes
            // se ve mucho más brillante que una superficie mate ideal  →  f = (1−L)·1 + L·2/(cos i + cos e)
            float ci = max(dot(geometryNormal, directLight.direction), 0.0);
            float ce = max(dot(geometryNormal, geometryViewDir), 0.05);
            directLight.color *= sdSunVis * min(6.0, mix(1.0, 2.0 / (ci + ce), 0.8));
          }`);
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', `#include <common>
          uniform vec2 uOrigin; uniform sampler2D uSunGlobal; uniform vec3 uSunGlobalBox;
          uniform sampler2D uSunLocal; uniform vec3 uSunLocalBox; uniform float uLocalValid; uniform float uGlobalValid;
          uniform sampler2D uNoise; uniform float uShowPSR; uniform vec2 uCamXZ; uniform vec4 uInnerBox;
          varying vec3 vSdWorld;
          float sdSunVis = 1.0;`)
        .replace('#include <color_fragment>', `#include <color_fragment>
          {
            vec2 wp = vSdWorld.xz + uOrigin;
            if (wp.x > uInnerBox.x && wp.x < uInnerBox.z && wp.y > uInnerBox.y && wp.y < uInnerBox.w) discard;
            // visibilidad solar topográfica (lejana) — mapas del worker
            float gv = 1.0;
            if (uGlobalValid > 0.5) gv = texture2D(uSunGlobal, (wp - uSunGlobalBox.xy) / uSunGlobalBox.z).r;
            if (uLocalValid > 0.5) {
              vec2 lu = (wp - uSunLocalBox.xy) / uSunLocalBox.z;
              float inside = step(0.01, lu.x) * step(0.01, lu.y) * step(lu.x, 0.99) * step(lu.y, 0.99);
              float lv = texture2D(uSunLocal, lu).r;
              float edge = smoothstep(0.0, 0.08, min(min(lu.x, lu.y), min(1.0 - lu.x, 1.0 - lu.y)));
              gv = mix(gv, lv, inside * edge);
            }
            sdSunVis = gv;
            // albedo del regolito: manchas regionales + eyecta + grano fino cerca de la cámara
            float n1 = texture2D(uNoise, wp / 23000.0).r;
            float n2 = texture2D(uNoise, wp / 2100.0).g;
            float n3 = texture2D(uNoise, wp / 170.0).b;
            float camD = length(vSdWorld.xz - uCamXZ);
            float n4 = texture2D(uNoise, wp / 9.0).r * (1.0 - smoothstep(30.0, 120.0, camD));
            float n5 = texture2D(uNoise, wp / 1.3).g * (1.0 - smoothstep(4.0, 25.0, camD));
            float alb = 0.135 * (0.78 + 0.32 * n1 + 0.2 * n2 + 0.12 * n3 + 0.16 * (n4 - 0.5) + 0.14 * (n5 - 0.5));
            diffuseColor.rgb = vec3(alb * 1.02, alb, alb * 0.97);
          }`)
        .replace('#include <lights_fragment_begin>', lightsChunk)
        .replace('#include <dithering_fragment>', `#include <dithering_fragment>
          if (uShowPSR > 0.5 && sdSunVis < 0.02) gl_FragColor.rgb += vec3(0.0, 0.05, 0.12);`);
    };
    m.customProgramCacheKey = () => 'sd-terrain-v3';
    m.needsUpdate = true;
  }

  _makeDepthMaterial() {
    const d = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking });
    const U = this.uniforms;
    d.onBeforeCompile = (shader) => {
      shader.uniforms.uCamXZ = U.uCamXZ;
      shader.uniforms.uInvTwoR = U.uInvTwoR;
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', '#include <common>\nuniform vec2 uCamXZ; uniform float uInvTwoR;')
        .replace('#include <begin_vertex>', `#include <begin_vertex>
          { vec4 sdW = modelMatrix * vec4(transformed, 1.0); vec2 sdD = sdW.xz - uCamXZ;
            transformed.y -= dot(sdD, sdD) * uInvTwoR; }`);
    };
    d.customProgramCacheKey = () => 'sd-terrain-depth-v1';
    return d;
  }

  setOrigin(ox, oz) {
    this.origin.set(ox, oz);
    this.uniforms.uOrigin.value.set(ox, oz);
    for (const lv of this.levels) if (lv.ready) lv.mesh.position.set(lv.cx - ox, 0, lv.cz - oz);
  }

  setSunTextures({ global, local }) {
    const U = this.uniforms;
    if (global) {
      U.uSunGlobal.value = global.tex; U.uSunGlobalBox.value.set(global.x0, global.z0, global.size); U.uGlobalValid.value = 1;
    }
    if (local) {
      U.uSunLocal.value = local.tex; U.uSunLocalBox.value.set(local.x0, local.z0, local.size); U.uLocalValid.value = 1;
    }
  }

  /** Centro deseado (ajustado a la grilla) de un nivel para la posición del observador. */
  _target(lv, x, z) {
    const snap = lv.s * SNAP;
    return { cx: Math.round(x / snap) * snap, cz: Math.round(z / snap) * snap };
  }

  /** Llegó una tesela DEM: marcar para regenerar los niveles que la usan. */
  markStale(box) {
    for (const lv of this.levels) {
      if (!lv.ready || box.res < lv.s * 0.45 - 1e-6 && lv.L > 0) continue;
      const h = (N / 2 + 2) * lv.s;
      if (box.x1 < lv.cx - h || box.x0 > lv.cx + h || box.z1 < lv.cz - h || box.z0 > lv.cz + h) continue;
      lv.stale = true;
    }
  }

  /** Genera todo de inmediato (inicio y teletransporte). */
  rebuildAll(x, z) {
    this.job = null; this.queue.length = 0;
    for (const lv of this.levels) {
      const t = this._target(lv, x, z);
      const gen = this._generate(lv, t.cx, t.cz);
      while (!gen.next().done) { /* síncrono */ }
    }
  }

  /** Llamar cada fotograma: encola niveles desplazados y avanza con un presupuesto de tiempo. */
  update(x, z, camX, camZ, budgetMs = 5) {
    this.uniforms.uCamXZ.value.set(camX - this.origin.x, camZ - this.origin.y);
    if (!this.job) {
      for (const lv of this.levels) {
        const t = this._target(lv, x, z);
        if (t.cx !== lv.cx || t.cz !== lv.cz || lv.stale) { lv.stale = false; this.job = this._generate(lv, t.cx, t.cz); break; }
      }
    }
    if (this.job) {
      const t0 = performance.now();
      while (performance.now() - t0 < budgetMs) {
        if (this.job.next().done) { this.job = null; break; }
      }
    }
  }

  *_generate(lv, cx, cz) {
    lv.stale = false;
    const s = lv.s, W = N + 3; // con borde para normales
    const hs = new Float32Array(W * W);
    const x0 = cx - (N / 2) * s, z0 = cz - (N / 2) * s;
    const T = this.terrain;
    const lod = lv.L === 0 ? 0 : s;
    let row = 0;
    for (let j = 0; j < W; j++) {
      for (let i = 0; i < W; i++) hs[j * W + i] = T.heightLOD(x0 + (i - 1) * s, z0 + (j - 1) * s, lod);
      if (++row % 6 === 0) yield;
    }
    // hueco del nivel interior
    const inner = lv.L > 0 ? this.levels[lv.L - 1] : null;
    let hx0 = 1e18, hx1 = -1e18, hz0 = 1e18, hz1 = -1e18;
    if (inner) {
      // zona que el nivel interior cubre siempre (su centro está a ≤ SNAP·s de este centro)
      const half = (N / 2) * inner.s - SNAP * s - s;
      hx0 = cx - half; hx1 = cx + half; hz0 = cz - half; hz1 = cz + half;
    }
    const geo = lv.mesh.geometry;
    const pos = geo.attributes.position.array, nor = geo.attributes.normal.array, idx = geo.index.array;
    for (let j = 0; j <= N; j++) {
      for (let i = 0; i <= N; i++) {
        const k = j * (N + 1) + i, hk = (j + 1) * W + (i + 1);
        const y = hs[hk];
        pos[k * 3] = (i - N / 2) * s; pos[k * 3 + 1] = y; pos[k * 3 + 2] = (j - N / 2) * s;
        const dx = hs[hk + 1] - hs[hk - 1], dz = hs[hk + W] - hs[hk - W];
        let nx = -dx, ny = 2 * s, nz = -dz;
        const l = Math.hypot(nx, ny, nz);
        nor[k * 3] = nx / l; nor[k * 3 + 1] = ny / l; nor[k * 3 + 2] = nz / l;
      }
    }
    yield;
    let c = 0;
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
      const ax = x0 + i * s, az = z0 + j * s;
      if (ax >= hx0 && ax + s <= hx1 && az >= hz0 && az + s <= hz1) continue; // cubierto por el nivel fino
      const a = j * (N + 1) + i, b = a + 1, d = a + (N + 1), e = d + 1;
      idx[c++] = a; idx[c++] = d; idx[c++] = b;
      idx[c++] = b; idx[c++] = d; idx[c++] = e;
    }
    geo.setDrawRange(0, c);
    geo.computeBoundingSphere();
    geo.boundingSphere.radius += 2 + (N * s) ** 2 / (2 * R_MOON) + s;
    geo.attributes.position.needsUpdate = true;
    geo.attributes.normal.needsUpdate = true;
    geo.index.needsUpdate = true;
    lv.cx = cx; lv.cz = cz; lv.ready = true;
    lv.mesh.position.set(cx - this.origin.x, 0, cz - this.origin.y);
    // el nivel siguiente (más grueso) descarta lo que este cubre
    const outer = this.levels[lv.L + 1];
    if (outer) {
      const h = (N / 2) * s;
      outer.mesh.material.userData.innerBox.value.set(cx - h + 0.01 * s, cz - h + 0.01 * s, cx + h - 0.01 * s, cz + h - 0.01 * s);
    }
  }
}

function makeNoiseTexture() {
  const n = 256, data = new Uint8Array(n * n * 4);
  // ruido de valor periódico, 3 canales independientes
  const rnd = (i, j, c) => {
    let h = (i * 374761393 + j * 668265263 + c * 2147483647) | 0;
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
  };
  const octave = (x, y, p, c) => {
    const xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi;
    const u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy);
    const g = (a, b) => rnd(((a % p) + p) % p, ((b % p) + p) % p, c);
    const a = g(xi, yi), b = g(xi + 1, yi), cc = g(xi, yi + 1), d = g(xi + 1, yi + 1);
    return a + (b - a) * u + (cc - a) * v + (a - b - cc + d) * u * v;
  };
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    for (let c = 0; c < 3; c++) {
      let v = 0, amp = 0.5, f = 8;
      for (let o = 0; o < 5; o++) { v += amp * octave((i / n) * f, (j / n) * f, f, c * 10 + o); amp *= 0.5; f *= 2; }
      data[(j * n + i) * 4 + c] = Math.min(255, Math.max(0, Math.round(v * 255 * 1.03)));
    }
    data[(j * n + i) * 4 + 3] = 255;
  }
  const t = new THREE.DataTexture(data, n, n, THREE.RGBAFormat);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.needsUpdate = true;
  return t;
}
