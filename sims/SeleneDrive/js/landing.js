// ─────────────────────────────────────────────────────────────────────────────
// landing.js — Portada de SeleneDrive 90S: lista de retos y medallero
// Lee el progreso que el juego guarda en este navegador (localStorage
// "selenedrive.progress.v1"): mejor puntaje y estrellas por misión, XP e insignias.
// ─────────────────────────────────────────────────────────────────────────────
import { MISSIONS, BADGES, RANKS, Progress } from './game/Missions.js';
import { WAYPOINTS } from './data/waypoints.js';
import { aboutHTML } from './about.js';

const $ = (id) => document.getElementById(id);
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const siteName = (id) => (WAYPOINTS.find((w) => w.id === id)?.short.es) || '';
const fmtTime = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

function renderRetos() {
  $('retosList').innerHTML = MISSIONS.map((m) => `
    <article class="sd-reto">
      <span class="ico" aria-hidden="true">${m.icon}</span>
      <h3>${esc(m.title.es)} <span class="sd-lvl">Nivel ${m.level}</span></h3>
      <span class="where">${esc(siteName(m.site))}</span>
      <p>${esc(m.brief.es)}</p>
      <span class="goal"><span aria-hidden="true">★★★</span><span class="ue-sr">Tres estrellas:</span> ${esc(m.goal3.es)}</span>
    </article>`).join('');
}

function renderMedallero() {
  const P = new Progress();
  const d = P.data;
  const best = d.best || {};
  const done = MISSIONS.filter((m) => best[m.id]);
  const stars = MISSIONS.reduce((s, m) => s + (best[m.id]?.stars || 0), 0);
  const r = P.rank('es');
  const pct = r.next ? Math.round(((r.xp - r.base) / (r.next - r.base)) * 100) : 100;
  const badgesOn = Object.keys(BADGES).filter((k) => d.badges && d.badges[k]).length;

  $('medalSum').innerHTML = `
    <div class="sd-stat"><b>${done.length} / ${MISSIONS.length}</b><span>misiones cumplidas</span></div>
    <div class="sd-stat"><b>${stars} / ${MISSIONS.length * 3}</b><span>estrellas</span></div>
    <div class="sd-stat"><b>${esc(r.name)}</b><span>${r.xp} XP${r.next ? ` · faltan ${r.next - r.xp} para el siguiente rango` : ' · rango máximo'}</span>
      <div class="sd-track" role="progressbar" aria-label="Avance hacia el siguiente rango" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${pct}"><i class="ue-fill" style="width:${pct}%"></i></div></div>
    <div class="sd-stat"><b>${(d.km || 0).toFixed(1)} km</b><span>recorridos sobre la Luna</span></div>`;

  const tier = (s) => (s >= 3 ? ['gold', 'Oro'] : s === 2 ? ['silver', 'Plata'] : s === 1 ? ['bronze', 'Bronce'] : ['', 'Pendiente']);
  $('medalList').innerHTML = MISSIONS.map((m) => {
    const b = best[m.id];
    const s = b ? b.stars : 0;
    const [cls, name] = tier(s);
    return `<article class="sd-medal ${cls}">
      <div class="disc" aria-hidden="true">${m.icon}</div>
      <span class="tier">${name}</span>
      <h3>${esc(m.title.es)}</h3>
      <div class="stars" aria-label="${s} de 3 estrellas">${'★'.repeat(s)}${'☆'.repeat(3 - s)}</div>
      <div class="meta">${b ? `Mejor puntaje: ${b.score}${b.time ? ` · ${fmtTime(b.time)}` : ''}` : 'Todavía sin completar'}</div>
    </article>`;
  }).join('');

  $('badgeList').innerHTML = Object.entries(BADGES).map(([k, b]) => {
    const on = d.badges && d.badges[k];
    return `<span class="sd-badge ${on ? 'on' : 'off'}"><span aria-hidden="true">${b.icon}</span>${esc(b.es)}<span class="ue-sr">${on ? ' (conseguida)' : ' (pendiente)'}</span></span>`;
  }).join('') + (badgesOn === 0 ? '<p class="sd-empty">Aún no tienes insignias: ¡la primera puede ser un salto lunar!</p>' : '');
  void RANKS;
}

renderRetos();
renderMedallero();
// si se juega en otra pestaña, actualizar al volver
window.addEventListener('storage', (e) => { if (e.key === 'selenedrive.progress.v1') renderMedallero(); });
document.addEventListener('visibilitychange', () => { if (!document.hidden) renderMedallero(); });

// «Acerca de» (autoría, IA, datos, misiones, algoritmos y referencias APA 7)
const ab = document.getElementById('aboutBody');
if (ab) ab.innerHTML = aboutHTML('es');
