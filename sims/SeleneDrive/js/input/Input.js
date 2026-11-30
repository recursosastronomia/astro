// ─────────────────────────────────────────────────────────────────────────────
// Input.js — Entrada adaptativa: teclado (WASD/flechas), táctil (joystick + pedales)
// y Gamepad API. Detecta automáticamente el dispositivo y muestra los controles táctiles.
//   W/↑ acelerar · S/↓ freno/reversa · A D/← → dirección · Espacio freno
//   C cámara · L focos LED · R grabar clip · M mapa · Shift sin limitador
// ─────────────────────────────────────────────────────────────────────────────
export class Input {
  constructor(actions) {
    this.actions = actions; // { camera, leds, record, map, pause, recenter }
    this.keys = new Set();
    this.touch = { steer: 0, gas: 0, brake: 0 };
    this.pad = null;
    this.out = { throttle: 0, brake: 0, steer: 0, override: false };
    this.isTouch = matchMedia('(pointer: coarse)').matches || 'ontouchstart' in window;
    this.lastSource = this.isTouch ? 'touch' : 'keyboard';
    this._padPrev = {};

    window.addEventListener('keydown', (e) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement || e.target instanceof HTMLSelectElement) return;
      const k = e.key.toLowerCase();
      if ([' ', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(k)) e.preventDefault();
      if (!this.keys.has(k)) {
        if (k === 'c') actions.camera?.();
        if (k === 'l') actions.leds?.();
        if (k === 'r') actions.record?.();
        if (k === 'm') actions.map?.();
        if (k === 'p' || k === 'escape') actions.pause?.();
        if (k === 'n') actions.recenter?.();
      }
      this.keys.add(k);
      this.lastSource = 'keyboard';
    });
    window.addEventListener('keyup', (e) => this.keys.delete(e.key.toLowerCase()));
    window.addEventListener('blur', () => this.keys.clear());
  }

  /** Conecta los controles táctiles del DOM. */
  bindTouch({ stick, knob, gas, brake }) {
    const setStick = (clientX) => {
      const r = stick.getBoundingClientRect();
      const half = r.width / 2;
      let dx = (clientX - (r.left + half)) / (half * 0.8);
      dx = Math.max(-1, Math.min(1, dx));
      this.touch.steer = Math.sign(dx) * Math.pow(Math.abs(dx), 1.3);
      knob.style.transform = `translateX(${dx * half * 0.6}px)`;
    };
    let stickId = null;
    stick.addEventListener('pointerdown', (e) => { stickId = e.pointerId; stick.setPointerCapture(e.pointerId); setStick(e.clientX); this.lastSource = 'touch'; e.preventDefault(); });
    stick.addEventListener('pointermove', (e) => { if (e.pointerId === stickId) setStick(e.clientX); });
    const endStick = (e) => { if (e.pointerId !== stickId) return; stickId = null; this.touch.steer = 0; knob.style.transform = ''; };
    stick.addEventListener('pointerup', endStick); stick.addEventListener('pointercancel', endStick);

    const pedal = (el, field) => {
      const set = (e) => {
        const r = el.getBoundingClientRect();
        // presión según altura del toque (más arriba = más fuerte)
        const v = 1 - (e.clientY - r.top) / r.height;
        this.touch[field] = Math.max(0.35, Math.min(1, 0.35 + v * 0.9));
        el.classList.add('on');
      };
      let id = null;
      el.addEventListener('pointerdown', (e) => { id = e.pointerId; el.setPointerCapture(id); set(e); this.lastSource = 'touch'; e.preventDefault(); });
      el.addEventListener('pointermove', (e) => { if (e.pointerId === id) set(e); });
      const end = (e) => { if (e.pointerId !== id) return; id = null; this.touch[field] = 0; el.classList.remove('on'); };
      el.addEventListener('pointerup', end); el.addEventListener('pointercancel', end);
    };
    pedal(gas, 'gas'); pedal(brake, 'brake');
  }

  _pollPad() {
    const pads = navigator.getGamepads ? navigator.getGamepads() : [];
    const p = [...pads].find((x) => x && x.connected);
    this.pad = p || null;
    if (!p) return null;
    const dead = (v) => (Math.abs(v) < 0.12 ? 0 : v);
    const btn = (i) => (p.buttons[i] ? p.buttons[i].value : 0);
    const pressed = (i) => !!(p.buttons[i] && p.buttons[i].pressed);
    const edge = (i, fn) => { const now = pressed(i); if (now && !this._padPrev[i]) fn?.(); this._padPrev[i] = now; };
    edge(3, this.actions.camera);  // Y / triángulo
    edge(2, this.actions.leds);    // X / cuadrado
    edge(1, this.actions.record);  // B / círculo
    edge(8, this.actions.map);     // Select
    edge(9, this.actions.pause);   // Start
    const g = { steer: dead(p.axes[0] || 0), gas: btn(7), brake: Math.max(btn(6), pressed(0) ? 1 : 0), rev: pressed(4) };
    if (g.gas || g.brake || g.steer) this.lastSource = 'gamepad';
    return g;
  }

  /** Mezcla todas las fuentes. Reversa: mantener freno con el rover detenido. */
  read(speedSigned) {
    const k = this.keys;
    let gas = 0, brake = 0, steer = 0;
    if (k.has('w') || k.has('arrowup')) gas = 1;
    if (k.has('s') || k.has('arrowdown')) brake = 1;
    if (k.has('a') || k.has('arrowleft')) steer -= 1;
    if (k.has('d') || k.has('arrowright')) steer += 1;
    const hand = k.has(' ');
    gas = Math.max(gas, this.touch.gas); brake = Math.max(brake, this.touch.brake);
    if (Math.abs(this.touch.steer) > Math.abs(steer)) steer = this.touch.steer;
    const g = this._pollPad();
    if (g) { gas = Math.max(gas, g.gas); brake = Math.max(brake, g.brake); if (Math.abs(g.steer) > Math.abs(steer)) steer = g.steer; }

    const o = this.out;
    o.override = k.has('shift');
    // "S" / pedal de freno: frena si avanza; marcha atrás si está casi detenido
    if (brake > 0 && gas === 0 && speedSigned < 0.4) { o.throttle = -brake * 0.7; o.brake = 0; }
    else { o.throttle = gas; o.brake = brake; }
    if (hand) { o.brake = 1; o.throttle = 0; }
    o.steer = steer;
    return o;
  }
}
