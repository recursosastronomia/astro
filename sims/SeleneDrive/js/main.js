// ─────────────────────────────────────────────────────────────────────────────
// main.js — SeleneDrive 90S: arranque, bucle principal y orquestación de módulos
//
//  core/Projection.js        proyección estereográfica polar sur y conversiones
//  core/Ephemeris.js         puntos subsolar/subterrestre (Meeus / JPL Horizons) + relé
//  terrain/TerrainModel.js   alturas y pendientes (DEM real o procedural calibrado)
//  terrain/TerrainRenderer   malla clipmap + sombreado con iluminación topográfica
//  terrain/illumination.worker.js  mapas de sol y PSR en segundo plano
//  physics/LunarPhysicsEngine.js   física del rover (caja blanca)
//  nav/Navigation.js         PNT LunaNet, enlace, sombra, migas de pan
//  render/*                  cielo, rover, cámaras, polvo
//  ui/*                      brújula, mapas, tablero
//  game/Missions.js          misiones A→B, puntaje, insignias
//  media/ClipRecorder.js     clips con marca de agua
// ─────────────────────────────────────────────────────────────────────────────
import * as THREE from 'three';
import { CSM } from 'three/addons/csm/CSM.js';
import {
  R_MOON, worldToLatLon, gridDirToWorld, fmtLat, fmtLon, fmtLonEn, latLonToWorld, headingOf, surfaceDistance, directionFromSubPoint,
} from './core/Projection.js';
import { horizonAngle, diskVisibility } from './terrain/Horizon.js';
import { computeEphemeris, fetchHorizons, parseHorizonsText } from './core/Ephemeris.js';
import { TerrainModel } from './terrain/TerrainModel.js';
import { TerrainRenderer } from './terrain/TerrainRenderer.js';
import { DemProvider } from './terrain/DemProvider.js';
import { GridSampler } from './terrain/TerrainModel.js';
import { LunarPhysicsEngine, ROVER_SPEC } from './physics/LunarPhysicsEngine.js';
import { Navigation } from './nav/Navigation.js';
import { Sky } from './render/Sky.js';
import { RoverModel } from './render/RoverModel.js';
import { CameraRig } from './render/CameraRig.js';
import { Dust } from './render/Dust.js';
import { Input } from './input/Input.js';
import { Compass } from './ui/Compass.js';
import { MapData, Minimap, FullMap } from './ui/MapView.js';
import { Dashboard } from './ui/Dashboard.js';
import { ClipRecorder, shareClip, downloadClip } from './media/ClipRecorder.js';
import { MISSIONS, FREE_DRIVE, MissionManager, Progress, BADGES } from './game/Missions.js';
import { WAYPOINTS, waypointPosition } from './data/waypoints.js';
import { ensureSite, SITES } from './game/Sites.js';
import { t, tr, getLang, setLang, applyI18n } from './i18n.js';
import { aboutHTML, aboutTitle } from './about.js';

const $ = (id) => document.getElementById(id);
const fmtTime = (s) => `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
const fmtDist = (m) => (m >= 1000 ? `${(m / 1000).toFixed(m >= 10000 ? 0 : 1)} km` : `${Math.round(m)} m`);

// ── configuración y dispositivo ────────────────────────────────────────────
const store = {
  get(k, d) { try { const v = localStorage.getItem('selenedrive.' + k); return v === null ? d : JSON.parse(v); } catch { return d; } },
  set(k, v) { try { localStorage.setItem('selenedrive.' + k, JSON.stringify(v)); } catch { /* */ } },
};
const isTouch = matchMedia('(pointer: coarse)').matches || navigator.maxTouchPoints > 0;
if (isTouch) document.body.classList.add('touch');
const quality = store.get('quality', 'auto');
const weak = quality === 'low' || (quality === 'auto' && isTouch && ((navigator.deviceMemory || 4) <= 4 || (navigator.hardwareConcurrency || 4) <= 4));
const DPR_MAX = isTouch ? 1.5 : 2.0;
const settings = {
  hashtag: store.get('hashtag', '#SeleneDrive'),
  clipLen: store.get('clipLen', 12),
  showPSR: store.get('showPSR', false),
  fenders: store.get('fenders', true),
  sunMode: 'date',
};
document.documentElement.lang = getLang();
applyI18n();

const loadStep = (p, msgKey) => { $('loadBar').style.width = `${Math.round(p * 100)}%`; if (msgKey) $('loadMsg').textContent = t(msgKey); };

// ── renderizador ───────────────────────────────────────────────────────────
const canvas = $('view');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: !isTouch, logarithmicDepthBuffer: true, powerPreference: 'high-performance' });
let dpr = Math.min(window.devicePixelRatio || 1, DPR_MAX);
renderer.setPixelRatio(dpr);
renderer.setSize(window.innerWidth, window.innerHeight, false);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x000000); // cielo negro, sin niebla
const camera = new THREE.PerspectiveCamera(62, window.innerWidth / window.innerHeight, 0.25, 700000);

const csm = new CSM({
  maxFar: weak ? 900 : 1800, cascades: weak ? 2 : 3, mode: 'practical', parent: scene,
  shadowMapSize: weak ? 1024 : 2048, lightDirection: new THREE.Vector3(1, -0.02, 0).normalize(),
  camera, lightIntensity: 3.4, lightNear: 1, lightFar: 30000, lightMargin: 9000, shadowBias: -0.00025,
});
for (const l of csm.lights) { l.shadow.normalBias = 0.6; l.color.set(0xfff6ea); }
const ambient = new THREE.AmbientLight(0x9fb4d8, 0.08); // luz de Tierra (earthshine) + rebote
scene.add(ambient);

// material estándar con sombras en cascada + visibilidad solar del rover
const objUniforms = { uObjSun: { value: 1 } };
function mk(params) {
  const m = new THREE.MeshStandardMaterial(params);
  csm.setupMaterial(m);
  const prev = m.onBeforeCompile;
  m.onBeforeCompile = (sh, r) => {
    prev.call(m, sh, r);
    sh.uniforms.uObjSun = objUniforms.uObjSun;
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform float uObjSun;')
      .replace('#include <lights_fragment_begin>', THREE.ShaderChunk.lights_fragment_begin
        .split('getDirectionalLightInfo( directionalLight, directLight );')
        .join('getDirectionalLightInfo( directionalLight, directLight ); directLight.color *= uObjSun;'));
  };
  m.customProgramCacheKey = () => 'sd-obj-v1';
  return m;
}

// ── mundo ──────────────────────────────────────────────────────────────────
const terrain = new TerrainModel({ seed: 1969 });
const dem = new DemProvider('data/dem/');
const terrainRenderer = new TerrainRenderer(scene, terrain, { lowEnd: weak });
for (const m of terrainRenderer.materials) csm.setupMaterial(m);
terrainRenderer.patchMaterials();
terrainRenderer.uniforms.uShowPSR.value = settings.showPSR ? 1 : 0;

const physics = new LunarPhysicsEngine(terrain);
const nav = new Navigation(terrain);
const sky = new Sky(scene);
const rover = new RoverModel(scene, mk, { low: weak });
rover.setFenders(settings.fenders);
const rig = new CameraRig(camera, canvas);
const dust = new Dust(scene, weak ? 1500 : 3200);
dust.fenders = settings.fenders;
const dash = new Dashboard(rover.dashAnchor);
const compass = new Compass($('compass'));
const mapData = new MapData(terrain);
const minimap = new Minimap($('minimap'), mapData);
const fullmap = new FullMap($('fullmap'), mapData, (w) => showWaypointPopup(w));
const recorder = new ClipRecorder(canvas);
recorder.hashtag = settings.hashtag; recorder.duration = settings.clipLen;
const progress = new Progress();

// curvatura para objetos sueltos (balizas y migas)
const curveUniforms = terrainRenderer.uniforms;
function curved(mat) {
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.uCamXZ = curveUniforms.uCamXZ; sh.uniforms.uInvTwoR = curveUniforms.uInvTwoR;
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nuniform vec2 uCamXZ; uniform float uInvTwoR;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        { vec4 w = modelMatrix * vec4(transformed, 1.0); vec2 d = w.xz - uCamXZ; transformed.y -= dot(d, d) * uInvTwoR; }`);
  };
  mat.customProgramCacheKey = () => 'sd-curved-' + mat.type;
  return mat;
}

// migas de pan en 3D
const CRUMB_MAX = 6000;
const crumbGeo = new THREE.BufferGeometry();
crumbGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(CRUMB_MAX * 3), 3));
crumbGeo.setDrawRange(0, 0);
const crumbLine = new THREE.Line(crumbGeo, curved(new THREE.LineBasicMaterial({ color: 0x67c8ff, transparent: true, opacity: 0.85 })));
crumbLine.frustumCulled = false;
scene.add(crumbLine);

// ── estado del juego ───────────────────────────────────────────────────────
const origin = { x: 0, z: 0 };
const game = {
  mode: 'menu', paused: true, mission: null, def: null, target: null,
  battery: 0.9, ledsOn: false, roverSun: 1, attract: 0, lastNav: 0, navAcc: 0,
  rollTimer: 0, alerts: new Set(), driftTimer: 0, noLinkTime: 0, lastPos: null,
  eph: computeEphemeris(new Date()), ephDate: new Date(), ephSource: 'meeus',
  manualSun: null, lightingBusy: false, lightingPending: false, localCenter: null,
};
const BATTERY_WH = 2500;
const PANEL_W = 1200;

const missions = new MissionManager(terrain, {
  toast: (type, i, n) => {
    if (type === 'sample') toast(`❄ ${t('sampleDone')} ${game.mission.stats.samples + 1}/3`, 'good');
    else if (type === 'link') toast(`📡 ${t('linkDone')}`, 'good');
    else toast(`✔ ${t('cpDone')} ${i}/${n}`, 'good');
  },
  battery: () => game.battery,
  onFinish: (res) => finishMission(res),
});

// ── iluminación: worker ─────────────────────────────────────────────────────
const worker = new Worker(new URL('./terrain/illumination.worker.js', import.meta.url), { type: 'module' });
worker.postMessage({ type: 'init', seed: 1969 });
let lightingId = 0;
const sunTex = { global: null, local: null };
function makeLightTex(arr, n) {
  const tx = new THREE.DataTexture(arr, n, n, THREE.RedFormat, THREE.UnsignedByteType);
  tx.magFilter = THREE.LinearFilter; tx.minFilter = THREE.LinearFilter; tx.needsUpdate = true;
  tx.wrapS = tx.wrapT = THREE.ClampToEdgeWrapping;
  return tx;
}
const precomputed = { global: null, psr: null };
let resolveGlobal;
const globalReady = new Promise((r) => { resolveGlobal = r; });
const globalWaiters = new Map();
const waitGlobal = (id, ms = 9000) => new Promise((r) => { globalWaiters.set(id, r); setTimeout(r, ms); });
worker.onmessage = (ev) => {
  const m = ev.data;
  if (m.type === 'global') {
    if (m.id !== lightingId) return;
    const sun = new Uint8Array(m.sun);
    sunTex.global?.tex.dispose();
    sunTex.global = { tex: makeLightTex(sun, m.n), x0: m.x0, z0: m.x0, size: m.step * (m.n - 1) };
    terrainRenderer.setSunTextures({ global: sunTex.global });
    nav.setGlobalGrid(m);
    mapData.setGlobal(new GridSampler(new Float32Array(m.heights), m.x0, m.x0, m.step, m.n), sun);
    resolveGlobal();
    globalWaiters.get(m.id)?.(); globalWaiters.delete(m.id);
    requestLocalLighting(true);
    if (!nav.psr && !precomputed.psr) worker.postMessage({ type: 'psr' });
  } else if (m.type === 'local') {
    game.lightingBusy = false;
    if (m.id !== lightingId) { requestLocalLighting(true); return; }
    const sun = new Uint8Array(m.sun);
    sunTex.local?.tex.dispose();
    sunTex.local = { tex: makeLightTex(sun, m.n), x0: m.x0, z0: m.z0, size: m.step * (m.n - 1) };
    terrainRenderer.setSunTextures({ local: sunTex.local });
    nav.setLocalGrid(m);
    mapData.setLocal(new GridSampler(new Float32Array(m.heights), m.x0, m.z0, m.step, m.n), sun);
    if (game.lightingPending) { game.lightingPending = false; requestLocalLighting(true); }
  } else if (m.type === 'psr') {
    nav.setPSR(m);
    mapData.setPSR({ data: new Uint8Array(m.psr), x0: m.x0, step: m.step, n: m.n });
  }
};
function requestGlobalLighting() {
  lightingId++;
  const msg = { type: 'global', id: lightingId, subSun: game.eph.subSun };
  if (precomputed.global) {
    msg.heights = precomputed.global.heights.slice().buffer; // grilla precalculada (tools/precompute.mjs)
    worker.postMessage(msg, [msg.heights]);
  } else if (dem.ready) {
    // grilla global (512², ≈1,2 km) muestreada del relieve real LOLA
    const n = 512, half = 312000, step = (2 * half) / (n - 1);
    msg.heights = terrain.sampleGrid(-half, -half, step, n, step).buffer;
    worker.postMessage(msg, [msg.heights]);
  } else worker.postMessage(msg);
}
function requestLocalLighting(force = false) {
  const p = physics.pos;
  if (!force && game.localCenter && Math.hypot(p.x - game.localCenter.x, p.z - game.localCenter.z) < 4500) return;
  if (game.lightingBusy) { game.lightingPending = true; return; }
  game.lightingBusy = true;
  game.localCenter = { x: p.x, z: p.z };
  const msg = { type: 'local', id: lightingId, cx: p.x, cz: p.z, subSun: game.eph.subSun };
  if (dem.ready) {
    const n = 256, half = 12800, step = (2 * half) / (n - 1);
    msg.heights = terrain.sampleGrid(p.x - half, p.z - half, step, n, step).buffer;
    worker.postMessage(msg, [msg.heights]);
  } else worker.postMessage(msg);
}
function setEphemeris(eph, date, source) {
  game.eph = eph; game.ephDate = date; game.ephSource = source;
  nav.setEphemeris(eph, date);
  game.localCenter = null;
  requestGlobalLighting();
  updateEphUI();
  return waitGlobal(lightingId);
}

/**
 * Ventana de misión: como los planificadores reales, busca en los próximos 30 días
 * (pasos de 12 h) una fecha en que A y B estén iluminados (y, en Malapert, con la Tierra
 * sobre el horizonte). Cabeus se juega a propósito en la sombra.
 */
async function chooseMissionWindow(def, plan) {
  if (def.id === 'cabeus') return null;
  const pts = [plan.start, plan.cps[plan.cps.length - 1]];
  const smp = nav.samplers();
  const now = new Date();
  let best = null;
  for (let k = 0; k < 60; k++) {
    const d = new Date(now.getTime() + k * 12 * 3600e3);
    const e = computeEphemeris(d);
    let score = 0;
    for (const p of pts) {
      const { lat, lon } = worldToLatLon(p.x, p.z);
      const sd = directionFromSubPoint(lat, lon, e.subSun.lat, e.subSun.lon);
      const h = terrain.getHeightAt(p.x, p.z) + 2;
      if (sd.el > -0.5) {
        const hz = horizonAngle(p.x, p.z, h, sd.azGrid, smp, { start: 3, grow: 1.1, stopAbove: sd.el + 0.3 });
        // preferir Sol visible y lo más alto posible (luz rasante = suelo llano muy oscuro)
        score += diskVisibility(sd.el, hz) * 2 + Math.min(Math.max(sd.el - hz, 0), 6) * 0.6;
      }
      if (def.id === 'malapert') {
        const E = directionFromSubPoint(lat, lon, e.subEarth.lat, e.subEarth.lon);
        const hzE = horizonAngle(p.x, p.z, h, E.azGrid, smp, { start: 3, grow: 1.1, stopAbove: E.el + 1 });
        if (E.el - hzE > 0.6) score += 1.5;
      }
    }
    if (!best || score > best.score) best = { score, d, e };
  }
  if (best.d.getTime() !== game.ephDate.getTime()) setEphemeris(best.e, best.d, 'meeus'); // la iluminación llega en segundo plano
  return best.d;
}

// ── origen flotante ────────────────────────────────────────────────────────
function updateOrigin(force = false) {
  const p = physics.pos;
  if (!force && Math.abs(p.x - origin.x) < 1500 && Math.abs(p.z - origin.z) < 1500) return;
  origin.x = Math.round(p.x / 1024) * 1024; origin.z = Math.round(p.z / 1024) * 1024;
  terrainRenderer.setOrigin(origin.x, origin.z);
  rebuildCrumbLine();
  for (const b of beacons) placeBeacon(b);
}
const toScene = (x, y, z, out = new THREE.Vector3()) => out.set(x - origin.x, y, z - origin.z);

function rebuildCrumbLine() {
  const arr = crumbGeo.attributes.position.array, cr = nav.crumbs;
  const n = Math.min(cr.length, CRUMB_MAX);
  for (let i = 0; i < n; i++) { arr[i * 3] = cr[i].x - origin.x; arr[i * 3 + 1] = cr[i].y + 0.12; arr[i * 3 + 2] = cr[i].z - origin.z; }
  crumbGeo.setDrawRange(0, n);
  crumbGeo.attributes.position.needsUpdate = true;
}

// ── balizas 3D (A, puntos de control, B, destino) ─────────────────────────
const beacons = [];
const beamTex = (() => {
  const c = document.createElement('canvas'); c.width = 4; c.height = 128;
  const g = c.getContext('2d'); const gr = g.createLinearGradient(0, 0, 0, 128);
  gr.addColorStop(0, 'rgba(255,255,255,0)'); gr.addColorStop(0.75, 'rgba(255,255,255,0.55)'); gr.addColorStop(1, 'rgba(255,255,255,0.95)');
  g.fillStyle = gr; g.fillRect(0, 0, 4, 128);
  return new THREE.CanvasTexture(c);
})();
function makeBeacon(p, color, radius, height = 70) {
  const grp = new THREE.Group();
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.7, 0.7, height, 12, 1, true),
    curved(new THREE.MeshBasicMaterial({ color, map: beamTex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, toneMapped: false })));
  beam.position.y = height / 2;
  grp.add(beam);
  const ringPts = [];
  for (let i = 0; i <= 64; i++) ringPts.push(new THREE.Vector3());
  const ring = new THREE.Line(new THREE.BufferGeometry().setFromPoints(ringPts), curved(new THREE.LineBasicMaterial({ color, transparent: true, opacity: 0.95, toneMapped: false })));
  ring.frustumCulled = false;
  scene.add(grp); scene.add(ring);
  const b = { grp, ring, beam, p: { x: p.x, z: p.z }, r: radius, color };
  placeBeacon(b);
  beacons.push(b);
  return b;
}
function placeBeacon(b) {
  const h = terrain.getHeightAt(b.p.x, b.p.z);
  toScene(b.p.x, h, b.p.z, b.grp.position);
  const pos = b.ring.geometry.attributes.position;
  for (let i = 0; i <= 64; i++) {
    const a = (i / 64) * Math.PI * 2, x = b.p.x + Math.cos(a) * b.r, z = b.p.z + Math.sin(a) * b.r;
    pos.setXYZ(i, x - origin.x, terrain.getHeightAt(x, z) + 0.25, z - origin.z);
  }
  pos.needsUpdate = true;
}
function clearBeacons() {
  for (const b of beacons) { scene.remove(b.grp); scene.remove(b.ring); b.beam.geometry.dispose(); b.ring.geometry.dispose(); }
  beacons.length = 0;
  game.targetBeacon = null;
}
function styleBeacons() {
  if (!game.mission || !game.mission.plan) return;
  const idx = game.mission.idx;
  game.missionBeacons?.forEach((b, i) => {
    const done = i < idx, cur = i === idx, last = i === game.missionBeacons.length - 1;
    const col = done ? 0x3ad07a : cur ? (last ? 0xff5a4f : 0xffa040) : 0xcfd8e6;
    b.beam.material.color.set(col); b.ring.material.color.set(col);
    b.beam.visible = !done; b.beam.scale.set(cur ? 1.6 : 1, 1, cur ? 1.6 : 1);
    b.ring.material.opacity = done ? 0.25 : 0.95;
  });
}

// ── teletransporte / inicio ────────────────────────────────────────────────
async function teleport(x, z, heading = 0) {
  showLoadingOverlay(true);
  await new Promise((r) => setTimeout(r, 30));
  // solo las teselas imprescindibles; el resto llega en segundo plano y refina la malla
  if (dem.ready) await dem.waitAround(x, z, (res) => (res <= 12 ? 800 : res <= 25 ? 1500 : res <= 100 ? 5000 : 0));
  if (dem.ready) dem.prefetch(x, z);
  physics.reset(x, z, heading * Math.PI / 180);
  updateOrigin(true);
  terrainRenderer.rebuildAll(x, z);
  nav.clearCrumbs(); rebuildCrumbLine();
  dust.clear();
  rig.chase.init = false;
  game.localCenter = null; game.rollTimer = 0; game.lastPos = null;
  requestLocalLighting(true);
  // asentar suspensión
  for (let i = 0; i < 90; i++) physics.step(1 / 60);
  physics.telemetry.impact = 0; physics.telemetry.chassisHit = 0;
  navUpdate(true);
  showLoadingOverlay(false);
}

let loadingShown = false;
function showLoadingOverlay(on) {
  const s = $('sLoading');
  loadingShown = on;
  if (game.mode === 'boot') return;
  s.classList.toggle('show', on);
  if (on) $('loadMsg').textContent = t('loadingTerrain');
}

// ── misiones ───────────────────────────────────────────────────────────────
/** Carga el relieve real del sitio (80 m + parche de alta resolución) antes de planificar. */
async function prepareSite(id) {
  const s = await ensureSite(id, terrain, dem);
  if (dem.ready && s) await dem.waitAround(s.x, s.z, (res) => (res <= 25 ? 1500 : res <= 100 ? 6000 : 0));
  return s;
}

async function startMission(def) {
  closeScreens();
  clearBeacons();
  game.def = def;
  game.target = null;
  await whenWorldReady();
  showLoadingOverlay(true);
  await prepareSite(def.site);
  const plan = missions.start(def);
  game.mission = missions;
  game.battery = plan.battery ?? 0.9;
  showLoadingOverlay(true);
  const win = await chooseMissionWindow(def, plan);
  await teleport(plan.start.x, plan.start.z, plan.start.heading);
  missions.start(def); // reinicia el reloj tras el teletransporte
  setLeds(false);
  game.missionBeacons = plan.cps.map((c) => makeBeacon(c, 0xffffff, c.r));
  makeBeacon(plan.start, 0x5be08a, 8, 25); // punto A
  styleBeacons();
  $('mcIcon').textContent = def.icon; $('mcTitle').textContent = tr(def.title);
  $('mcPar').textContent = fmtTime(plan.par);
  $('missionCard').classList.remove('hidden');
  enterDrive();
  toast(`${def.icon} ${tr(def.title)}`, '');
  if (win) setTimeout(() => toast(`🗓 ${t('window')}: ${win.toISOString().slice(0, 16).replace('T', ' ')} UTC`, ''), 1200);
}

async function startFree(x, z, heading) {
  await whenWorldReady();
  closeScreens();
  clearBeacons();
  missions.stop();
  game.mission = null; game.def = FREE_DRIVE;
  $('missionCard').classList.add('hidden');
  const p = x !== undefined ? { x, z } : waypointPosition(WAYPOINTS[0]);
  // por defecto, de espaldas al Sol: el rover y el terreno delante quedan iluminados
  const d = nav.directions(p.x, p.z);
  const hd = heading ?? (d.sun ? (d.sun.azGrid + 180) % 360 : 0);
  teleport(p.x, p.z, hd).then(() => { enterDrive(); if (game.target) setTarget(game.target); });
}

function finishMission(res) {
  const better = progress.record(res.id, res);
  if (res.stars === 3) badge('three');
  game.paused = true;
  $('rStars').textContent = '★'.repeat(res.stars) + '☆'.repeat(3 - res.stars);
  $('rScore').textContent = `${res.score} ${t('score').toLowerCase()}`;
  $('rNew').classList.toggle('hidden', !better);
  const P = res.parts, S = res.stats;
  const rows = [
    [t('time'), `${fmtTime(res.time)} / ${fmtTime(res.par)}`],
    [t('pBase'), `+${P.base}`], [t('pTime'), `+${P.timeBonus}`], [t('pSun'), `+${P.sunBonus}`],
    [t('pLink'), `+${P.linkBonus}`], [t('pBattery'), `+${P.batteryBonus}`], [t('pPen'), `−${P.penalties}`],
    [t('sIncidents'), S.impacts], [t('sRoll'), S.rollovers], [t('sTiltSec'), S.tiltSec.toFixed(1)], [t('sMaxTilt'), `${S.maxTilt.toFixed(0)}°`],
    [t('goal3'), tr(game.def.goal3)],
  ];
  $('rTable').innerHTML = rows.map(([a, b]) => `<tr><td>${a}</td><td>${b}</td></tr>`).join('');
  renderBadges($('rBadges'));
  const i = MISSIONS.findIndex((m) => m.id === res.id);
  $('rNext').classList.toggle('hidden', i >= MISSIONS.length - 1);
  show('sResults');
}

// ── UI: pantallas ──────────────────────────────────────────────────────────
const stack = [];
function show(id) {
  document.querySelectorAll('.screen.show').forEach((s) => { if (s.id !== id) s.classList.remove('show'); });
  $(id).classList.add('show');
  if (stack[stack.length - 1] !== id) stack.push(id);
  if (id === 'sMenu') renderRank();
  if (id === 'sMissions') renderMissionList();
  if (id === 'sCatalog') renderCatalog();
  if (id === 'sSettings') fillSettings();
  if (id === 'sMap') { fullmap.centerOn(physics.pos.x, physics.pos.z, 40); drawFullmap(); }
}
function back() {
  const cur = stack.pop();
  if (cur) $(cur).classList.remove('show');
  const prev = stack[stack.length - 1];
  if (prev) $(prev).classList.add('show');
  else if (game.mode === 'drive') resume();
}
function closeScreens() { document.querySelectorAll('.screen.show').forEach((s) => s.classList.remove('show')); stack.length = 0; }
document.querySelectorAll('[data-back]').forEach((b) => b.addEventListener('click', back));

function enterDrive() {
  game.mode = 'drive'; game.paused = false;
  closeScreens();
  $('hud').classList.remove('hidden');
  $('touch').classList.toggle('hidden', !isTouch);
  $('keysHint').textContent = isTouch ? '' : t('controlsDesk');
  $('keysHint').classList.remove('hidden');
  clearTimeout(game.hintTimer); game.hintTimer = setTimeout(() => $('keysHint').classList.add('hidden'), 12000);
  if (isTouch && innerHeight > innerWidth && !store.get('rotateOk', false)) $('rotateHint').classList.remove('hidden');
}
function pause() { if (game.mode !== 'drive') return; game.paused = true; show('sPause'); }
function resume() { closeScreens(); game.paused = false; }
function toMenu() {
  missions.stop(); clearBeacons(); game.mission = null; game.mode = 'menu'; game.paused = true;
  $('hud').classList.add('hidden'); closeScreens(); show('sMenu');
}

function renderRank() {
  const r = progress.rank(getLang());
  const pct = r.next ? (r.xp - r.base) / (r.next - r.base) : 1;
  $('rankBox').innerHTML = `${t('rank')}: <b>${r.name}</b> · ${r.xp} ${t('xp')}<div class="bar"><i style="width:${Math.round(pct * 100)}%"></i></div>`;
}

function renderMissionList() {
  const L = $('missionList');
  L.innerHTML = '';
  for (const m of MISSIONS) {
    const best = progress.data.best[m.id];
    const st = best ? best.stars : 0;
    const site = WAYPOINTS.find((w) => w.id === m.site);
    const c = document.createElement('div'); c.className = 'card';
    c.innerHTML = `<div class="meta"><span style="font-size:1.4rem">${m.icon}</span><span class="lvl">${t('level')} ${m.level}</span><span class="stars">${'★'.repeat(st)}${'☆'.repeat(3 - st)}</span>${best ? `<span>${t('best')}: ${best.score}</span>` : ''}</div>
      <h3>${tr(m.title)}</h3><p class="muted small">${site ? tr(site.short) : ''}</p><p>${tr(m.brief)}</p>`;
    c.addEventListener('click', () => openBrief(m));
    L.appendChild(c);
  }
}

async function openBrief(m) {
  await whenWorldReady();
  showLoadingOverlay(true);
  await prepareSite(m.site);
  showLoadingOverlay(false);
  const plan = missions.plan_(m);
  const site = WAYPOINTS.find((w) => w.id === m.site);
  $('bIcon').textContent = m.icon; $('bTitle').textContent = tr(m.title);
  const ll = worldToLatLon(plan.start.x, plan.start.z);
  $('bSite').textContent = `${site ? tr(site.short) : ''} · ${fmtLat(ll.lat)} ${getLang() === 'en' ? fmtLonEn(ll.lon) : fmtLon(ll.lon)}`;
  $('bText').textContent = tr(m.brief);
  $('bFacts').innerHTML = [
    `${t('distance')}: ${fmtDist(plan.length)}`, `${t('par')}: ${fmtTime(plan.par)}`,
    `${t('cp')}: ${plan.cps.length}`, `★★★ ${tr(m.goal3)}`,
  ].map((x) => `<li>${x}</li>`).join('');
  $('bStart').onclick = () => startMission(m);
  show('sBrief');
}

function renderCatalog() {
  const L = $('wpList'); L.innerHTML = '';
  for (const w of WAYPOINTS) L.appendChild(waypointCard(w));
}
function waypointCard(w) {
  const c = document.createElement('div'); c.className = 'card';
  const p = waypointPosition(w), ll = worldToLatLon(p.x, p.z);
  const d = surfaceDistance(physics.pos.x, physics.pos.z, p.x, p.z);
  c.innerHTML = `<div class="meta"><span style="font-size:1.3rem">${w.icon}</span><span class="mono">${Math.abs(w.lat).toFixed(2)}° S, ${w.lon.toFixed(2)}° E</span><span>· ${fmtDist(d)}</span></div>
    <h3>${tr(w.name)}</h3><p>${tr(w.text)}</p>
    ${w.rimOf ? `<p class="muted small">↳ ${fmtLat(ll.lat)} ${fmtLon(ll.lon)} (${getLang() === 'en' ? 'drivable point on the rim' : 'punto transitable sobre el borde'})</p>` : ''}
    <div class="row"><button class="btn small" data-a="nav">${t('navigate')}</button><button class="btn small primary" data-a="go">${t('go')}</button></div>`;
  c.querySelector('[data-a=go]').onclick = async (e) => {
    e.stopPropagation(); game.target = null; visit(w.id);
    showLoadingOverlay(true);
    const s = (await prepareSite(w.id)) || p;
    startFree(s.x, s.z);
  };
  c.querySelector('[data-a=nav]').onclick = async (e) => {
    e.stopPropagation();
    const s = (await ensureSite(w.id, terrain, dem)) || p;
    setTarget({ x: s.x, z: s.z, name: tr(w.short) });
    if (game.mode === 'drive') resume(); else startFree();
  };
  return c;
}
function showWaypointPopup(w) {
  const box = $('fmCard'); box.innerHTML = ''; box.appendChild(waypointCard(w)); box.classList.remove('hidden');
  box.firstChild.style.background = 'transparent'; box.firstChild.style.border = '0'; box.firstChild.style.padding = '0';
}

function setTarget(tg) {
  game.target = tg;
  const ob = game.targetBeacon;
  if (ob) { scene.remove(ob.grp); scene.remove(ob.ring); const i = beacons.indexOf(ob); if (i >= 0) beacons.splice(i, 1); }
  game.targetBeacon = tg ? makeBeacon(tg, 0xff8a3d, 40, 400) : null;
}

function renderBadges(el) {
  el.innerHTML = Object.entries(BADGES).map(([k, b]) => `<span class="badge ${progress.data.badges[k] ? '' : 'off'}" title="${b[getLang()]}">${b.icon} ${b[getLang()]}</span>`).join('');
}
function badge(id) {
  if (progress.award(id)) toast(`${BADGES[id].icon} ${t('badgeNew')}: ${BADGES[id][getLang()]}`, 'badge');
}
function visit(id) {
  progress.data.visited[id] = 1; progress.save();
  if (WAYPOINTS.filter((w) => w.id !== 'pole').every((w) => progress.data.visited[w.id])) badge('allsites');
}

// ajustes
function fillSettings() {
  $('setLang').value = getLang();
  $('setQuality').value = quality;
  $('setTag').value = settings.hashtag;
  $('setClip').value = settings.clipLen; $('clipVal').textContent = settings.clipLen;
  $('setPSR').checked = settings.showPSR;
  $('setFenders').checked = settings.fenders;
  $('demSrc').textContent = dem.ready ? t('demReal') : t('demProc');
  updateEphUI();
}
function updateEphUI() {
  const d = game.ephDate;
  const iso = d.toISOString().slice(0, 16);
  if (document.activeElement !== $('setDate')) $('setDate').value = iso;
  $('setSunLon').value = game.eph.subSun.lon.toFixed(0);
  $('setSunLat').value = game.eph.subSun.lat.toFixed(2);
  $('lonVal').textContent = `${game.eph.subSun.lon.toFixed(1)}°`;
  $('latVal').textContent = `${game.eph.subSun.lat.toFixed(2)}°`;
  $('ephSrc').textContent = t(game.ephSource === 'horizons' ? 'ephHorizons' : game.ephSource === 'manual' ? 'ephManual' : 'ephMeeus');
}
let ephTimer = null;
function ephChanged(fn) { clearTimeout(ephTimer); ephTimer = setTimeout(fn, 350); }
$('setLang').onchange = (e) => { setLang(e.target.value); refreshTexts(); };
$('setQuality').onchange = (e) => { store.set('quality', e.target.value); location.reload(); };
$('setTag').oninput = (e) => { let v = e.target.value.trim().replace(/\s+/g, ''); if (v && !v.startsWith('#')) v = '#' + v; settings.hashtag = v || '#SeleneDrive'; recorder.hashtag = settings.hashtag; store.set('hashtag', settings.hashtag); };
$('setClip').oninput = (e) => { settings.clipLen = +e.target.value; $('clipVal').textContent = settings.clipLen; recorder.duration = settings.clipLen; store.set('clipLen', settings.clipLen); };
$('setFenders').onchange = (e) => {
  if (!e.target.checked && !store.get('fenderTip', false)) { store.set('fenderTip', true); toast(`💡 ${t('fenderTip')}`, ''); }
  settings.fenders = e.target.checked; dust.fenders = settings.fenders; rover.setFenders(settings.fenders); store.set('fenders', settings.fenders); };
$('setPSR').onchange = (e) => { settings.showPSR = e.target.checked; terrainRenderer.uniforms.uShowPSR.value = settings.showPSR ? 1 : 0; store.set('showPSR', settings.showPSR); };
$('setReset').onclick = () => { if (confirm(t('resetConfirm'))) { progress.reset(); renderRank(); } };
document.querySelectorAll('input[name=sunMode]').forEach((r) => r.addEventListener('change', (e) => { settings.sunMode = e.target.value; }));
$('setDate').onchange = (e) => ephChanged(() => {
  const d = new Date(e.target.value + 'Z');
  if (!Number.isNaN(d.getTime())) setEphemeris(computeEphemeris(d), d, 'meeus');
});
$('setNow').onclick = () => { const d = new Date(); setEphemeris(computeEphemeris(d), d, 'meeus'); };
const manualSun = () => ephChanged(() => {
  const e = { ...game.eph, subSun: { lat: +$('setSunLat').value, lon: +$('setSunLon').value } };
  document.querySelector('input[name=sunMode][value=manual]').checked = true;
  setEphemeris(e, game.ephDate, 'manual');
});
$('setSunLon').oninput = () => { $('lonVal').textContent = `${$('setSunLon').value}°`; manualSun(); };
$('setSunLat').oninput = () => { $('latVal').textContent = `${$('setSunLat').value}°`; manualSun(); };
$('hzTry').onclick = async () => {
  $('hzMsg').textContent = '…';
  try { const e = await fetchHorizons(game.ephDate); setEphemeris({ ...game.eph, ...e }, game.ephDate, 'horizons'); $('hzMsg').textContent = t('horizonsOk'); }
  catch { $('hzMsg').textContent = t('horizonsFail'); }
};
$('hzApply').onclick = () => {
  const s = parseHorizonsText($('hzSun').value), e = parseHorizonsText($('hzEarth').value);
  if (!s && !e) { $('hzMsg').textContent = t('horizonsFail'); return; }
  setEphemeris({ ...game.eph, subSun: s || game.eph.subSun, subEarth: e || game.eph.subEarth }, game.ephDate, 'horizons');
  $('hzMsg').textContent = t('horizonsOk');
};

function refreshTexts() {
  applyI18n();
  if ($('sAbout').classList.contains('show')) renderAbout();
  if ($('sMenu').classList.contains('show')) renderRank();
  if ($('sMissions').classList.contains('show')) renderMissionList();
  if ($('sCatalog').classList.contains('show')) renderCatalog();
  if (game.def) $('mcTitle').textContent = tr(game.def.title);
  $('keysHint').textContent = isTouch ? '' : t('controlsDesk');
}

// menú
$('mPlay').onclick = () => show('sMissions');
$('mFree').onclick = () => startFree();
$('mCatalog').onclick = () => show('sCatalog');
$('mSettings').onclick = () => show('sSettings');
$('mHelp').onclick = () => show('sHelp');
function renderAbout() { $('aboutTitle').textContent = aboutTitle(getLang()); $('aboutBody').innerHTML = aboutHTML(getLang()); }
$('mAbout').onclick = () => { renderAbout(); show('sAbout'); $('aboutBody').parentElement.scrollTop = 0; };
$('mLang').onclick = () => { setLang(getLang() === 'es' ? 'en' : 'es'); refreshTexts(); };
$('mFull').onclick = () => toggleFullscreen();
$('pResume').onclick = resume;
$('pRetry').onclick = () => { if (game.def && game.def.build) startMission(game.def); else resume(); };
$('pCatalog').onclick = () => show('sCatalog');
$('pSettings').onclick = () => show('sSettings');
$('pHelp').onclick = () => show('sHelp');
$('pMenu').onclick = toMenu;
$('rMenu').onclick = toMenu;
$('rRetry').onclick = () => startMission(game.def);
$('rFree').onclick = () => { closeScreens(); clearBeacons(); missions.stop(); game.mission = null; game.def = FREE_DRIVE; $('missionCard').classList.add('hidden'); resume(); };
$('rNext').onclick = () => { const i = MISSIONS.findIndex((m) => m.id === game.def.id); openBrief(MISSIONS[i + 1]); };
$('rotateOk').onclick = () => { $('rotateHint').classList.add('hidden'); store.set('rotateOk', true); };
$('bMenu').onclick = pause;
$('bCam').onclick = () => toggleCam();
$('bLed').onclick = () => setLeds(!game.ledsOn);
$('bMap').onclick = () => openMap();
$('bRec').onclick = () => toggleRec();
$('minimap').onclick = () => openMap();
$('miniIn').onclick = () => minimap.zoom(-1);
$('miniOut').onclick = () => minimap.zoom(1);
$('fmIn').onclick = () => fullmap.zoom(0.6);
$('fmOut').onclick = () => fullmap.zoom(1.6);
$('fmMe').onclick = () => fullmap.centerOn(physics.pos.x, physics.pos.z, 25);
$('fmAll').onclick = () => fullmap.centerOn(0, 0, 1300);
$('clipDl').onclick = () => game.clip && downloadClip(game.clip);
$('clipShare').onclick = async () => {
  if (!game.clip) return;
  try { if (!(await shareClip(game.clip, `SeleneDrive 90S ${settings.hashtag}`))) downloadClip(game.clip); } catch { /* cancelado */ }
};

function openMap() {
  if (game.mode !== 'drive') return;
  game.paused = true;
  $('fmCard').classList.add('hidden');
  show('sMap');
}
function drawFullmap() { if ($('sMap').classList.contains('show')) fullmap.draw(mapState()); }
function toggleCam() { const m = rig.toggle(); dash.setVisible(m === 'COCKPIT_POV'); rover.setCockpitView(m === 'COCKPIT_POV'); $('bCam').classList.toggle('on', m === 'COCKPIT_POV'); }
function setLeds(on) { game.ledsOn = on; rover.setLeds(on); $('bLed').classList.toggle('on', on); }
function toggleRec() {
  if (!recorder.supported) { toast(t('clipNoSupport'), ''); return; }
  if (recorder.recording) { recorder.stop(); return; }
  recorder.duration = settings.clipLen;
  recorder.start((clip) => {
    game.clip = clip;
    $('bRec').classList.remove('on');
    $('clipVideo').src = clip.url;
    $('clipShare').classList.toggle('hidden', !(navigator.canShare));
    badge('clip');
    game.paused = true;
    show('sClip');
    $('clipVideo').play().catch(() => {});
  });
  $('bRec').classList.add('on');
}
async function toggleFullscreen() {
  try {
    if (!document.fullscreenElement) {
      await document.documentElement.requestFullscreen({ navigationUI: 'hide' });
      if (isTouch && screen.orientation?.lock) screen.orientation.lock('landscape').catch(() => {});
    } else await document.exitFullscreen();
  } catch { /* no disponible */ }
}

// instalación PWA
let deferredInstall = null;
window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); deferredInstall = e; $('mInstall').classList.remove('hidden'); });
$('mInstall').onclick = async () => { if (deferredInstall) { deferredInstall.prompt(); deferredInstall = null; $('mInstall').classList.add('hidden'); } };
if ('serviceWorker' in navigator && location.protocol !== 'file:') navigator.serviceWorker.register('sw.js').catch(() => {});

// ── avisos ─────────────────────────────────────────────────────────────────
function toast(msg, kind) {
  const el = document.createElement('div'); el.className = `toast ${kind || ''}`; el.textContent = msg;
  $('toasts').appendChild(el);
  setTimeout(() => el.remove(), 2700);
  while ($('toasts').children.length > 3) $('toasts').firstChild.remove();
}
function setAlerts(list) {
  const key = list.map((a) => a.k).join('|');
  if (key === game.alertKey) return;
  game.alertKey = key;
  $('alerts').innerHTML = list.map((a) => `<div class="alert ${a.c || ''}">${a.txt}</div>`).join('');
}

// ── entrada ────────────────────────────────────────────────────────────────
const input = new Input({
  camera: () => game.mode === 'drive' && toggleCam(),
  leds: () => game.mode === 'drive' && setLeds(!game.ledsOn),
  record: () => game.mode === 'drive' && toggleRec(),
  map: () => { if ($('sMap').classList.contains('show')) back(); else openMap(); },
  pause: () => { if (game.mode !== 'drive') return; if (game.paused) back(); else pause(); },
  recenter: () => rig.recenter(),
});
input.bindTouch({ stick: $('stick'), knob: $('knob'), gas: $('gas'), brake: $('brake') });

// ── navegación (lenta) ─────────────────────────────────────────────────────
function navUpdate() {
  const p = physics.pos;
  nav.update(p.x, p.z, 0.33);
  const s = nav.state;
  game.roverSun = s.sun.vis;
  if (s.inPSR) badge('psr');
}

function mapState() {
  const p = physics.pos;
  const d = nav.directions(p.x, p.z);
  return {
    rover: { x: p.x, z: p.z, heading: physics.telemetry.heading || 0 },
    crumbs: nav.crumbs, plan: game.mission?.active ? game.mission.plan : (game.mission?.plan && !game.mission.done ? game.mission.plan : null),
    cpIndex: game.mission?.idx ?? 0, target: game.target,
    sunAz: d.sun?.azGrid, earthAz: d.earth?.azGrid,
  };
}

// ── bucle principal ────────────────────────────────────────────────────────
const clock = new THREE.Clock();
let hudAcc = 0, miniAcc = 0, frameAvg = 16, dprAcc = 0;
const tmpV = new THREE.Vector3(), sunW = new THREE.Vector3(), earthW = new THREE.Vector3(), linkW = new THREE.Vector3();

function frame() {
  requestAnimationFrame(frame);
  const dt = Math.min(clock.getDelta(), 0.1);
  if (worldProgress < 0.6) return; // el mundo aún se prepara (el menú ya es usable)
  if (loadingShown) return;       // pantalla de carga: no gastar GPU/CPU en dibujar detrás
  frameAvg = frameAvg * 0.95 + dt * 1000 * 0.05;
  const T = physics.telemetry;

  // entrada y física
  if (game.mode === 'drive' && !game.paused) {
    const inp = input.read(T.speedSigned);
    const dead = game.battery <= 0.001;
    physics.input.throttle = dead ? 0 : inp.throttle;
    physics.input.brake = dead ? 1 : inp.brake;
    physics.input.steer = inp.steer;
    physics.input.override = inp.override;
    physics.step(dt);
    updateGameLogic(dt);
  } else if (game.mode === 'menu') {
    // modo demostración: el rover quieto, la cámara orbita
    physics.input.throttle = 0; physics.input.brake = 1; physics.step(dt);
    game.attract += dt * 0.05;
    rig.look.yaw = Math.sin(game.attract) * 2.2; rig.look.pitch = -0.2;
  }

  updateOrigin();
  const p = physics.pos;
  const scenePos = toScene(p.x, p.y, p.z, tmpV);

  // direcciones de Sol, Tierra y enlace
  const dirs = nav.directions(p.x, p.z);
  if (dirs.sun) {
    const s = gridDirToWorld(dirs.sun.el, dirs.sun.azGrid); sunW.set(s.x, s.y, s.z);
    const e = gridDirToWorld(dirs.earth.el, dirs.earth.azGrid); earthW.set(e.x, e.y, e.z);
    csm.lightDirection.copy(sunW).negate();
    // la visibilidad del disco (relieve + horizonte) la aplican los mapas de sol y uObjSun
    for (const l of csm.lights) l.intensity = dirs.sun.el > -4 ? 3.4 : 0;
    // exposición automática (como una cámara): con el Sol a 1–2° el suelo llano recibe muy poca luz
    const sinEl = Math.sin(Math.max(0.3, dirs.sun.el) * Math.PI / 180);
    const expT = 1.05 * Math.min(3.2, Math.max(1, Math.pow(Math.sin(5 * Math.PI / 180) / sinEl, 0.55)));
    renderer.toneMappingExposure += (expT - renderer.toneMappingExposure) * Math.min(1, dt * 1.5);
    const r = nav.state.link === 'relay' ? gridDirToWorld(dirs.relay.el, dirs.relay.azGrid) : e;
    linkW.set(r.x, r.y, r.z);
    // luz de Tierra: depende de la fase de la Tierra vista desde la Luna y de si está sobre el horizonte
    const phase = 0.5 * (1 - sunW.dot(earthW));
    ambient.intensity = 0.05 + 0.08 * phase * (nav.state.earth.visible ? 1 : 0.35);
  }
  objUniforms.uObjSun.value += (game.roverSun - objUniforms.uObjSun.value) * Math.min(1, dt * 4);

  rover.update(physics, scenePos, linkW, sunW, dt);
  for (const b of beacons) {
    const d = camera.position.distanceTo(b.grp.position);
    b.beam.material.opacity = Math.max(0, Math.min(1, (d - 10) / 45));
  }
  rig.update(dt, rover, physics, T.speed, (x, z) => terrain.getHeightAt(x + origin.x, z + origin.z));
  const camTrue = { x: camera.position.x + origin.x, z: camera.position.z + origin.z };
  terrainRenderer.update(p.x, p.z, camTrue.x, camTrue.z, game.mode === 'drive' ? 4 : 8);
  sky.update(camera, sunW, earthW, game.ephDate.getTime() / 86400000);
  dust.points.material.color.setScalar(0.25 + 0.5 * objUniforms.uObjSun.value);
  dust.update(dt, terrain, origin.x, origin.z, physics.pos);
  rover.dustHits = dust.overCrew;
  camera.updateMatrixWorld();
  csm.update();

  // DPR dinámico (rendimiento)
  dprAcc += dt;
  if (dprAcc > 2) {
    dprAcc = 0;
    const minD = isTouch ? 0.75 : 1;
    if (frameAvg > 24 && dpr > minD) { dpr = Math.max(minD, dpr - 0.25); renderer.setPixelRatio(dpr); resize(); }
    else if (frameAvg < 14 && dpr < Math.min(window.devicePixelRatio || 1, DPR_MAX)) { dpr = Math.min(DPR_MAX, dpr + 0.25); renderer.setPixelRatio(dpr); resize(); }
  }

  renderer.render(scene, camera);

  // grabación con marca de agua
  if (recorder.recording) {
    const s = nav.state;
    recorder.captureFrame({
      lat: fmtLat(s.lat), lon: getLang() === 'en' ? fmtLonEn(s.lon) : fmtLon(s.lon),
      speed: (T.speed * 3.6).toFixed(1), slope: T.slope.toFixed(0), place: nearestPlace(p.x, p.z),
    });
    const ring = $('recRing');
    ring.style.strokeDashoffset = String(119.4 * (1 - recorder.progress));
  }

  // HUD
  if (game.mode === 'drive') {
    compassDraw(dirs);
    hudAcc += dt; miniAcc += dt;
    if (hudAcc > 0.1) { hudUpdate(hudAcc); hudAcc = 0; }
    if (miniAcc > 0.2) { minimap.draw(mapState()); miniAcc = 0; drawFullmap(); }
    if (rig.mode === 'COCKPIT_POV') dash.update(dt, dashData(dirs));
  }
}

function dashData() {
  const T = physics.telemetry, s = nav.state;
  return {
    speed: T.speed * 3.6, safe: safeSpeed() * 3.6, override: physics.input.override, pitch: T.pitch, roll: T.roll, tilt: T.tilt,
    battery: game.battery, link: s.link, linkLabel: s.link === 'earth' ? t('linkEarth') : s.link === 'relay' ? t('linkRelay') : t('linkNone'),
    heading: T.heading || 0, slope: T.slope, power: T.power, sunVis: s.sun.vis,
    sunLabel: s.inPSR ? t('psr') : s.inShadow ? t('sunShadow') : t('sunLit'),
    target: targetInfo()?.label, airborne: T.airborne && T.airTime > 0.25,
    lbl: { nolimit: t('dashNoLimit'), max: t('dashMax'), ballistic: t('dashBallistic') },
  };
}

function safeSpeed() {
  const T = physics.telemetry, s = nav.state;
  return (s.inShadow && !game.ledsOn) || T.slope > 15 ? 5 / 3.6 : s.inShadow ? 5 / 3.6 : 15 / 3.6;
}

function targetInfo() {
  const p = physics.pos;
  const cp = game.mission?.current();
  const tg = cp || game.target;
  if (!tg) return null;
  const d = surfaceDistance(p.x, p.z, tg.x, tg.z);
  const label = cp ? `${fmtDist(d)}` : `${tg.name || t('target')} · ${fmtDist(d)}`;
  return { az: headingOf(tg.x - p.x, tg.z - p.z), d, label, cp };
}

function compassDraw(dirs) {
  const T = physics.telemetry;
  const m = [];
  if (dirs.earth) m.push({ az: dirs.earth.azGrid, kind: 'earth', dim: !nav.state.earth.visible });
  if (dirs.sun) m.push({ az: dirs.sun.azGrid, kind: 'sun', dim: nav.state.sun.vis < 0.1 });
  if (dirs.relay) m.push({ az: dirs.relay.azGrid, kind: 'relay', dim: !nav.state.relay.visible });
  if (game.mission?.active && game.mission.plan.cps.at(-1).home) m.push({ az: headingOf(game.mission.plan.start.x - physics.pos.x, game.mission.plan.start.z - physics.pos.z), kind: 'home' });
  const ti = targetInfo();
  if (ti) m.push({ az: ti.az, kind: 'target', label: ti.label });
  compass.draw(T.heading || 0, m);
}

function hudUpdate(dt) {
  const T = physics.telemetry, s = nav.state, L = getLang();
  $('tSpeed').textContent = (T.speed * 3.6).toFixed(1);
  $('tTilt').textContent = `${T.tilt.toFixed(0)}°`;
  $('tTilt').style.color = T.tilt > 20 ? 'var(--bad)' : T.tilt > 15 ? 'var(--warn)' : '';
  $('tSlope').textContent = `${T.slope.toFixed(0)}°`;
  $('tBat').textContent = `${Math.round(game.battery * 100)}%`;
  const bb = $('tBatBar'); bb.style.width = `${game.battery * 100}%`; bb.style.background = game.battery < 0.15 ? 'var(--bad)' : game.battery < 0.3 ? 'var(--warn)' : 'var(--ok)';
  const cl = $('chipLink');
  cl.className = `chip ${s.link}`;
  cl.textContent = s.link === 'earth' ? `🌍 ${t('linkEarth')}` : s.link === 'relay' ? `🛰 ${t('linkRelay')}` : `✕ ${t('linkNone')}`;
  const cs = $('chipSun');
  cs.className = `chip ${s.inPSR ? 'psr' : s.inShadow ? 'shadow' : 'lit'}`;
  cs.textContent = s.inPSR ? `🌑 ${t('psr')}` : s.inShadow ? `◐ ${t('sunShadow')}` : `☀ ${t('sunLit')} ${s.sun.el.toFixed(1)}°`;
  const err = s.pntError;
  $('pLat').textContent = `${fmtLat(s.lat)}`;
  $('pLon').textContent = `${L === 'en' ? fmtLonEn(s.lon) : fmtLon(s.lon)}  ±${err < 100 ? err.toFixed(0) : Math.round(err)} m${s.pntSource === 'inertial' ? ' · ' + t('pntIn') : ''}`;
  $('pElev').textContent = `${t('elev')} ${s.elev >= 0 ? '+' : ''}${s.elev.toFixed(0)} m · R ${R_MOON / 1000} km`;

  // tarjeta de misión
  const M = game.mission;
  if (M && M.plan && !M.done) {
    const cp = M.current();
    $('mcTimer').textContent = fmtTime(M.time);
    $('mcTimer').style.color = M.time > M.plan.par ? 'var(--warn)' : '';
    if (cp) {
      const d = Math.hypot(cp.x - physics.pos.x, cp.z - physics.pos.z);
      const last = M.idx === M.plan.cps.length - 1;
      let txt = `${last ? (cp.home ? `⌂ ${t('home')}` : `B ${t('toB')}`) : `${t('cp')} ${M.idx + 1}/${M.plan.cps.length}`} · ${fmtDist(d)}`;
      if (d <= cp.r && cp.type !== 'gate') {
        txt = cp.type === 'sample' ? t('drilling') : cp.type === 'link' ? (s.link === 'none' ? t('needLink') : t('deploying')) : t('stopHere');
      }
      $('mcObjective').textContent = txt;
      $('mcHold').style.width = `${Math.min(1, M.hold / (cp.hold || 1)) * 100}%`;
    }
    const projected = (M.time <= M.plan.par ? 2 : 1) + (M.stats.impacts === 0 && M.stats.rollovers === 0 ? 1 : 0);
    $('mcStars').textContent = '★'.repeat(projected) + '☆'.repeat(3 - projected);
    styleBeacons();
  }

  // alertas
  const A = [];
  if (T.tilt > 20) A.push({ k: 'tilt', txt: `⚠ ${t('alertTilt')} ${T.tilt.toFixed(0)}°` });
  if (T.airborne && T.airTime > 0.35) A.push({ k: 'air', txt: `↗ ${t('alertAir')} ${T.airTime.toFixed(1)} s`, c: 'warn' });
  if (T.speed * 3.6 > 5.5 && s.inShadow) A.push({ k: 'spdS', txt: t('alertSpeedShadow'), c: 'warn' });
  else if (T.speed * 3.6 > 5.5 && T.slope > 15) A.push({ k: 'spdL', txt: t('alertSpeedSlope'), c: 'warn' });
  if (game.battery < 0.15) A.push({ k: 'bat', txt: `🔋 ${t('alertBattery')} ${Math.round(game.battery * 100)}%`, c: game.battery < 0.05 ? '' : 'warn' });
  if (s.inShadow && !game.ledsOn) A.push({ k: 'dark', txt: t('alertDark'), c: 'info' });
  if (game.rollTimer > 0.6) A.push({ k: 'roll', txt: t('alertRoll') });
  setAlerts(A);
  void dt;
}

function nearestPlace(x, z) {
  let best = null;
  for (const w of WAYPOINTS) {
    const p = waypointPosition(w); const d = Math.hypot(p.x - x, p.z - z);
    if (!best || d < best.d) best = { d, w };
  }
  return best.d < 25000 ? tr(best.w.short) : `${t('approx')}`;
}

function updateGameLogic(dt) {
  const T = physics.telemetry, p = physics.pos;
  // navegación lenta
  game.navAcc += dt;
  if (game.navAcc > 0.33) { game.navAcc = 0; navUpdate(); requestLocalLighting(); dem.prefetch(p.x, p.z); }
  const s = nav.state;

  // energía: consumo eléctrico − paneles solares (seguidores de acimut)
  const solar = PANEL_W * s.sun.vis * Math.max(0, Math.cos(Math.max(0, s.sun.el) * Math.PI / 180));
  const load = T.power + (game.ledsOn ? ROVER_SPEC.ledW : 0);
  game.battery = Math.max(0, Math.min(1, game.battery - ((load - solar) * dt) / 3600 / BATTERY_WH));

  // migas de pan
  if (nav.addCrumb(p.x, terrain.getHeightAt(p.x, p.z), p.z)) {
    const n = Math.min(nav.crumbs.length, CRUMB_MAX);
    if (nav.crumbs.length <= CRUMB_MAX) {
      const c = nav.crumbs[n - 1], arr = crumbGeo.attributes.position.array;
      arr[(n - 1) * 3] = c.x - origin.x; arr[(n - 1) * 3 + 1] = c.y + 0.12; arr[(n - 1) * 3 + 2] = c.z - origin.z;
      crumbGeo.setDrawRange(0, n); crumbGeo.attributes.position.needsUpdate = true;
    } else rebuildCrumbLine();
  }

  // polvo
  dust.emit(physics, dt, T.sliding ? 1.6 : 1);

  // incidentes
  const hit = physics.takeImpact();
  if (hit > 2.4) { toast(`💥 ${t('alertImpact')} (${hit.toFixed(1)} m/s)`, ''); missions.incident('impact'); }
  if (T.landedAfter > 1.0) { badge('jump'); T.landedAfter = 0; }
  if (T.sliding && T.speed > 2 && T.upDot > 0.85) { game.driftTimer += dt; if (game.driftTimer > 1.5) badge('drift'); } else game.driftTimer = 0;
  if (s.link === 'none') { game.noLinkTime += dt; if (game.noLinkTime > 60) badge('nolink'); }
  progress.data.km = (progress.data.km || 0) + (T.speed * dt) / 1000;
  if (progress.data.km > 5) badge('km5');

  // vuelco
  if (T.upDot < 0.3) {
    game.rollTimer += dt;
    if (game.rollTimer > 2.5) {
      missions.incident('rollover');
      const c = nav.safeCrumb(4) || { x: p.x, z: p.z };
      const fwd = new THREE.Vector3(0, 0, -1).applyQuaternion(physics.quat);
      physics.reset(c.x, c.z, Math.atan2(fwd.x, -fwd.z));
      game.rollTimer = 0;
    }
  } else game.rollTimer = 0;

  // visita de destinos
  for (const w of WAYPOINTS) {
    if (progress.data.visited[w.id]) continue;
    const q = waypointPosition(w);
    if (Math.hypot(q.x - p.x, q.z - p.z) < 2000) visit(w.id);
  }

  // misión
  missions.update({ x: p.x, z: p.z, tel: { ...T }, nav: s, dt });
  if (game.mission && game.battery <= 0 && missions.active) {
    missions.stop();
    toast(`🔋 ${t('alertBattery')} — 0%`, '');
    setTimeout(() => { game.paused = true; show('sPause'); }, 1500);
  }
  if ((progress._saveAcc = (progress._saveAcc || 0) + dt) > 10) { progress._saveAcc = 0; progress.save(); }
}

// ── redimensionado ─────────────────────────────────────────────────────────
function resize() {
  const w = window.innerWidth, h = window.innerHeight;
  renderer.setSize(w, h, false);
  camera.aspect = w / h; camera.updateProjectionMatrix();
  csm.updateFrustums();
  if ($('sMap').classList.contains('show')) drawFullmap();
  if (isTouch && game.mode === 'drive') $('rotateHint').classList.toggle('hidden', !(h > w) || store.get('rotateOk', false));
}
window.addEventListener('resize', resize);
window.addEventListener('orientationchange', () => setTimeout(resize, 200));
document.addEventListener('visibilitychange', () => { if (document.hidden && game.mode === 'drive' && !game.paused) pause(); });

// ── arranque ───────────────────────────────────────────────────────────────
// ── arranque rápido ────────────────────────────────────────────────────────
// El menú aparece apenas cargan los módulos; el relieve, la iluminación y las mallas
// se preparan en segundo plano (worldReady). Solo se espera si el jugador entra a
// conducir antes de que termine.
let worldProgress = 0;
function setWorldProgress(p) {
  worldProgress = p;
  const el = $('worldStatus');
  if (el) { el.textContent = p >= 1 ? '' : `${t('loadingDem')} ${Math.round(p * 100)} %`; el.classList.toggle('hidden', p >= 1); }
}

/** Cálculos previos publicados con el juego (tools/precompute.mjs): sitios, grilla global y PSR. */
async function loadPrecomputed() {
  const inflate = async (url) => {
    const r = await fetch(url);
    if (!r.ok) return null;
    return new Response(r.body.pipeThrough(new DecompressionStream('deflate'))).arrayBuffer();
  };
  try {
    const [sitesR, gBuf, pBuf] = await Promise.all([
      fetch('data/dem/sites.json').then((r) => (r.ok ? r.json() : null)).catch(() => null),
      inflate('data/dem/GLOBAL_512.z').catch(() => null),
      inflate('data/dem/PSR_256.z').catch(() => null),
    ]);
    if (sitesR) Object.assign(SITES, sitesR);
    if (gBuf) {
      const n = 512, half = 312000, q = new Int16Array(gBuf), h = new Float32Array(n * n);
      for (let r = 0; r < n; r++) { let acc = 0; for (let c = 0; c < n; c++) { acc = (acc + q[r * n + c]) << 16 >> 16; h[r * n + c] = acc * 0.5; } }
      precomputed.global = { heights: h, n, x0: -half, step: (2 * half) / (n - 1) };
    }
    if (pBuf) {
      const m = 256, half = 312000;
      precomputed.psr = { psr: pBuf, n: m, x0: -half, step: (2 * half) / (m - 1) };
    }
  } catch { /* se calcula en el navegador */ }
}

const worldReady = (async function bootWorld() {
  game.mode = 'menu';
  $('sLoading').classList.remove('show');
  show('sMenu');
  setWorldProgress(0.05);
  frame();
  if (await dem.init()) {
    terrain.setDemProvider(dem);
    // al llegar teselas nuevas: regenerar mallas afectadas, mapas e iluminación local
    let relightTimer = null;
    dem.onTile((box) => {
      terrainRenderer.markStale(box);
      mapData.version++;
      if (box.res >= 40 && game.localCenter && Math.abs(box.x0 - game.localCenter.x) < 40000) {
        clearTimeout(relightTimer); relightTimer = setTimeout(() => requestLocalLighting(true), 1500);
      }
    });
    await loadPrecomputed();
  }
  setWorldProgress(0.3);
  nav.setEphemeris(game.eph, game.ephDate);
  if (precomputed.psr) {
    nav.setPSR(precomputed.psr);
    mapData.setPSR({ data: new Uint8Array(precomputed.psr.psr), x0: precomputed.psr.x0, step: precomputed.psr.step, n: precomputed.psr.n });
  }
  requestGlobalLighting();
  const start = (await ensureSite('shackleton', terrain, dem)) || waypointPosition(WAYPOINTS[0]);
  // solo lo imprescindible alrededor del punto de partida; el resto llega en segundo plano
  if (dem.ready) await dem.waitAround(start.x, start.z, (res) => (res <= 12 ? 900 : res <= 25 ? 1500 : res <= 100 ? 4000 : 0));
  setWorldProgress(0.6);
  physics.reset(start.x, start.z, 0);
  updateOrigin(true);
  terrainRenderer.rebuildAll(start.x, start.z);
  for (let i = 0; i < 60; i++) physics.step(1 / 60);
  dem.prefetch(start.x, start.z);
  setWorldProgress(0.85);
  if (renderer.compileAsync) await renderer.compileAsync(scene, camera).catch(() => {});
  navUpdate();
  setWorldProgress(1);
})();

/** Antes de conducir: si el mundo aún se prepara, mostrar la pantalla de carga y esperar. */
async function whenWorldReady() {
  if (worldProgress >= 1) return;
  showLoadingOverlay(true);
  await worldReady;
}

export { renderer, scene, camera, physics, terrain, nav, game, rig, rover, latLonToWorld };
