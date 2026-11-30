// ─────────────────────────────────────────────────────────────────────────────
// ClipRecorder.js — Grabación de clips cortos (8–15 s) con marca de agua y telemetría
//
// APIs nativas: HTMLCanvasElement.captureStream(30) + MediaRecorder (sin librerías).
// Cada fotograma se compone en un lienzo 2D oculto: imagen WebGL + marca de agua con
// título, #hashtag y telemetría estampada (Lat/Lon, km/h, pendiente, lugar cercano).
// Formato: MP4 (H.264) si el navegador lo admite; si no, WebM (VP9/VP8).
// ─────────────────────────────────────────────────────────────────────────────

const TYPES = [
  'video/mp4;codecs=avc1.42E01E', 'video/mp4;codecs=avc1', 'video/mp4',
  'video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/webm',
];

export class ClipRecorder {
  constructor(sourceCanvas) {
    this.src = sourceCanvas;
    this.cv = document.createElement('canvas');
    this.g = this.cv.getContext('2d');
    this.recording = false;
    this.duration = 12;
    this.hashtag = '#SeleneDrive';
    this.mime = (window.MediaRecorder && TYPES.find((t) => MediaRecorder.isTypeSupported(t))) || '';
    this.supported = !!(window.MediaRecorder && this.cv.captureStream && this.mime);
    this.logo = null;
  }

  get progress() { return this.recording ? Math.min(1, (performance.now() - this.t0) / (this.duration * 1000)) : 0; }

  start(onDone) {
    if (!this.supported || this.recording) return false;
    // resolución de salida: lado mayor 1280 px (proporción de la pantalla)
    const ar = this.src.width / this.src.height;
    const W = ar >= 1 ? 1280 : Math.round(1280 * ar), H = ar >= 1 ? Math.round(1280 / ar) : 1280;
    this.cv.width = W - (W % 2); this.cv.height = H - (H % 2);
    this.stream = this.cv.captureStream(30);
    this.chunks = [];
    this.rec = new MediaRecorder(this.stream, { mimeType: this.mime, videoBitsPerSecond: 6_000_000 });
    this.rec.ondataavailable = (e) => { if (e.data && e.data.size) this.chunks.push(e.data); };
    this.rec.onstop = () => {
      const type = this.mime.split(';')[0];
      const blob = new Blob(this.chunks, { type });
      const ext = type.includes('mp4') ? 'mp4' : 'webm';
      this.stream.getTracks().forEach((t) => t.stop());
      onDone?.({ blob, url: URL.createObjectURL(blob), ext, type });
    };
    this.rec.start(250);
    this.recording = true;
    this.t0 = performance.now();
    this._timer = setTimeout(() => this.stop(), this.duration * 1000);
    return true;
  }

  stop() {
    if (!this.recording) return;
    clearTimeout(this._timer);
    this.recording = false;
    try { this.rec.stop(); } catch { /* ya detenido */ }
  }

  /** Llamar inmediatamente después de renderer.render() en el mismo fotograma. */
  captureFrame(tel) {
    if (!this.recording) return;
    const g = this.g, W = this.cv.width, H = this.cv.height;
    g.drawImage(this.src, 0, 0, W, H);
    // marca de agua (esquina inferior)
    const s = W / 1280;
    const bw = 520 * s, bh = 112 * s, x = 22 * s, y = H - bh - 22 * s;
    g.fillStyle = 'rgba(6,9,14,0.58)'; roundRect(g, x, y, bw, bh, 14 * s); g.fill();
    g.fillStyle = '#ff8a3d'; g.fillRect(x, y, 6 * s, bh);
    g.fillStyle = '#ffffff'; g.font = `800 ${26 * s}px system-ui, sans-serif`; g.textBaseline = 'top';
    g.fillText('SELENEDRIVE 90S', x + 20 * s, y + 12 * s);
    g.fillStyle = '#7fc4ff'; g.font = `700 ${20 * s}px system-ui, sans-serif`;
    g.fillText(this.hashtag, x + 270 * s, y + 16 * s);
    g.fillStyle = '#e8eef7'; g.font = `600 ${17 * s}px ui-monospace, monospace`;
    g.fillText(`${tel.lat}  ${tel.lon}`, x + 20 * s, y + 48 * s);
    g.fillText(`${tel.speed} km/h · ${tel.slope}° · ${tel.place}`, x + 20 * s, y + 74 * s);
    // indicador REC
    const blink = Math.floor(performance.now() / 500) % 2 === 0;
    if (blink) { g.fillStyle = '#ff3b30'; g.beginPath(); g.arc(W - 40 * s, 36 * s, 9 * s, 0, Math.PI * 2); g.fill(); }
  }
}

function roundRect(g, x, y, w, h, r) {
  g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath();
}

/** Compartir (navigator.share con archivo) o descargar como alternativa. */
export async function shareClip(clip, title) {
  const file = new File([clip.blob], `selenedrive-${Date.now()}.${clip.ext}`, { type: clip.type });
  if (navigator.canShare && navigator.canShare({ files: [file] })) {
    await navigator.share({ files: [file], title, text: title });
    return true;
  }
  return false;
}

export function downloadClip(clip) {
  const a = document.createElement('a');
  a.href = clip.url; a.download = `selenedrive-${new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-')}.${clip.ext}`;
  document.body.appendChild(a); a.click(); a.remove();
}
