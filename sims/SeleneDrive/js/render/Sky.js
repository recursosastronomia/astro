// ─────────────────────────────────────────────────────────────────────────────
// Sky.js — Cielo negro sin atmósfera: estrellas, Sol (disco 0,53° + destello) y Tierra
// (disco ≈ 1,9° con fase real: se ilumina desde la dirección del Sol). Todo el grupo
// sigue a la cámara; los objetos se dibujan a 480 km para que el relieve los oculte.
// ─────────────────────────────────────────────────────────────────────────────
import * as THREE from 'three';

const D = 480000;

export class Sky {
  constructor(scene) {
    this.group = new THREE.Group();
    this.group.renderOrder = -10;
    scene.add(this.group);

    // estrellas
    const n = 2600, pos = new Float32Array(n * 3), col = new Float32Array(n * 3);
    let seed = 7;
    const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    for (let i = 0; i < n; i++) {
      const u = rnd() * 2 - 1, t = rnd() * Math.PI * 2, r = Math.sqrt(1 - u * u);
      pos.set([r * Math.cos(t) * D, u * D, r * Math.sin(t) * D], i * 3);
      const b = 0.25 + Math.pow(rnd(), 6) * 0.9, warm = rnd();
      col.set([b * (0.85 + warm * 0.2), b * 0.92, b * (1.05 - warm * 0.2)], i * 3);
    }
    const sg = new THREE.BufferGeometry();
    sg.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    sg.setAttribute('color', new THREE.BufferAttribute(col, 3));
    this.stars = new THREE.Points(sg, new THREE.PointsMaterial({
      size: 1.6, sizeAttenuation: false, vertexColors: true, depthWrite: false, transparent: true, opacity: 0.85, fog: false,
    }));
    this.stars.frustumCulled = false;
    this.group.add(this.stars);

    // Sol
    this.sun = new THREE.Sprite(new THREE.SpriteMaterial({
      map: radialTexture([[0, 'rgba(255,255,255,1)'], [0.16, 'rgba(255,253,245,1)'], [0.2, 'rgba(255,245,225,0.55)'], [0.45, 'rgba(255,235,200,0.12)'], [1, 'rgba(255,230,200,0)']]),
      depthWrite: false, transparent: true, blending: THREE.AdditiveBlending, fog: false, toneMapped: false,
    }));
    const sunAng = 0.53 * Math.PI / 180;
    this.sun.scale.setScalar(Math.tan(sunAng / 2) * D * 2 / 0.18 * 1.0);
    this.group.add(this.sun);

    // Tierra con fase
    const earthR = Math.tan(0.95 * Math.PI / 180) * D;
    this.earthUniforms = { uSunDir: { value: new THREE.Vector3(1, 0, 0) }, uMap: { value: earthTexture() }, uSpin: { value: 0 } };
    this.earth = new THREE.Mesh(new THREE.SphereGeometry(earthR, 48, 24), new THREE.ShaderMaterial({
      uniforms: this.earthUniforms,
      vertexShader: `#include <common>
        #include <logdepthbuf_pars_vertex>
        varying vec3 vN; varying vec2 vUv;
        void main(){ vN = normalize(mat3(modelMatrix) * normal); vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0);
          #include <logdepthbuf_vertex>
        }`,
      fragmentShader: `uniform vec3 uSunDir; uniform sampler2D uMap; uniform float uSpin; varying vec3 vN; varying vec2 vUv;
        #include <common>
        #include <logdepthbuf_pars_fragment>
        void main(){
          #include <logdepthbuf_fragment>
          vec3 c = texture2D(uMap, vec2(vUv.x + uSpin, vUv.y)).rgb;
          float d = dot(normalize(vN), normalize(uSunDir));
          float lit = smoothstep(-0.05, 0.12, d);
          vec3 night = vec3(0.004, 0.006, 0.012);
          gl_FragColor = vec4(mix(night, c * (0.25 + 0.95 * max(d, 0.0)), lit), 1.0);
        }`,
      depthWrite: false,
    }));
    this.earth.frustumCulled = false;
    this.group.add(this.earth);
    this.earthGlow = new THREE.Sprite(new THREE.SpriteMaterial({
      map: radialTexture([[0, 'rgba(120,170,255,0.0)'], [0.42, 'rgba(120,170,255,0.0)'], [0.5, 'rgba(140,185,255,0.35)'], [1, 'rgba(120,170,255,0)']]),
      depthWrite: false, transparent: true, blending: THREE.AdditiveBlending, toneMapped: false,
    }));
    this.earthGlow.scale.setScalar(earthR * 2.6);
    this.group.add(this.earthGlow);
    this.sunDir = new THREE.Vector3(1, 0, 0);
    this.earthDir = new THREE.Vector3(0, 0, -1);
  }

  /** dirs en marco del mundo (vectores unitarios). */
  update(camera, sunDir, earthDir, timeDays = 0) {
    this.group.position.copy(camera.position);
    this.sunDir.copy(sunDir);
    this.earthDir.copy(earthDir);
    this.sun.position.copy(sunDir).multiplyScalar(D);
    this.earth.position.copy(earthDir).multiplyScalar(D);
    this.earthGlow.position.copy(this.earth.position);
    this.earthUniforms.uSunDir.value.copy(sunDir);
    this.earthUniforms.uSpin.value = (timeDays % 1);
  }
}

function radialTexture(stops, size = 256) {
  const c = document.createElement('canvas'); c.width = c.height = size;
  const g = c.getContext('2d');
  const gr = g.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  for (const [o, col] of stops) gr.addColorStop(o, col);
  g.fillStyle = gr; g.fillRect(0, 0, size, size);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function earthTexture() {
  const w = 512, h = 256, c = document.createElement('canvas'); c.width = w; c.height = h;
  const g = c.getContext('2d');
  g.fillStyle = '#1d4f9c'; g.fillRect(0, 0, w, h);
  let s = 3;
  const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  // continentes estilizados (genéricos) y nubes
  g.fillStyle = '#5d7a43';
  for (let i = 0; i < 26; i++) {
    const x = rnd() * w, y = h * (0.2 + rnd() * 0.6), r = 10 + rnd() * 38;
    g.beginPath(); g.ellipse(x, y, r * (1 + rnd()), r, rnd() * 3, 0, Math.PI * 2); g.fill();
  }
  g.fillStyle = 'rgba(240,240,240,0.95)'; g.fillRect(0, 0, w, h * 0.07); g.fillRect(0, h * 0.93, w, h * 0.07);
  g.fillStyle = 'rgba(255,255,255,0.55)';
  for (let i = 0; i < 140; i++) {
    const x = rnd() * w, y = rnd() * h, r = 3 + rnd() * 18;
    g.beginPath(); g.ellipse(x, y, r * 2.4, r * 0.6, rnd() * 0.4, 0, Math.PI * 2); g.fill();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace; t.wrapS = THREE.RepeatWrapping;
  return t;
}
