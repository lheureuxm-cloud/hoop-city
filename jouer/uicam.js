// Camera settings: the real picture moves behind the panel while they change. Opened from the home screen or from the pause.
import { $, el, clamp } from './util.js';
import * as CAM from './cam.js';
import { M, stage, snd, hero, ball, unshow } from './engine.js';
import { S, save, toast, screenIs, show, home } from './ui.js';

let live = [], T = 0; const refresh = () => { for (const f of live) f(); };
const put = (o, soft) => { CAM.setCam({ ...CAM.C, ...o }); S.cam = CAM.isPlain(CAM.C) ? null : { ...CAM.C }; refresh(); clearTimeout(T); T = setTimeout(save, soft ? 500 : 0); };
export const place = () => { const tall = innerWidth / innerHeight < .8; stage.x = tall ? 0 : -.19; stage.y = tall ? -.24 : 0; };
export const isOpen = () => !$('camset').hidden;
export function openCam() {
  if (M.mode === 'menu') { show('camset'); hero.reset(0, 4.2, Math.PI / 2); ball.give(hero); } else { $('stop').classList.add('under'); $('camset').hidden = false; $('purse').hidden = true; }
  M.cam = true; M.snap = M.mode === 'menu'; place(); fill(); $('camset').querySelector('.back').onclick = () => { snd.click(); closeCam(); };
}
export function closeCam(quiet) { if (!isOpen()) return; M.cam = false; $('camset').hidden = true; $('stop').classList.remove('under'); if (M.mode === 'menu') { unshow(); if (!quiet) home(); } else { stage.x = stage.y = 0; $('purse').hidden = false; } }
/** next view, from a key or the pad, during the match */
export function nextView() { const i = CAM.VIEWS.findIndex(v => v.id === CAM.C.v), v = CAM.VIEWS[(i + 1) % CAM.VIEWS.length]; put({ v: v.id }); snd.click(); toast('Caméra : ' + v.n); }
const label = (k, v) => k === 'turn' ? v + '°' : k === 'shake' ? v * 2 : v + 10;
function fill() {
  live = []; const b = $('cambody'); b.textContent = ''; b.scrollTop = 0; b.append(el('h3', '', 'Vue')); const g = el('div', 'views'), t = el('p', 'note'); b.append(g, t);
  for (const v of CAM.VIEWS) { const q = el('button', '', v.n, () => { snd.click(); put({ v: v.id }); }); g.append(q); live.push(() => q.setAttribute('aria-pressed', CAM.C.v === v.id)); } live.push(() => { t.textContent = CAM.VIEWS.find(v => v.id === CAM.C.v).t; });
  b.append(el('h3', '', 'Réglages'));
  for (const [n, k, a, z, st] of CAM.SLIDES) { const r = el('div', 'sl'), v = el('b'), i = el('input'), step = d => { const q = clamp(CAM.C[k] + d * st, a, z); if (q !== CAM.C[k]) { snd.click(); put({ [k]: q }); } }; i.type = 'range'; i.min = a; i.max = z; i.step = st; i.setAttribute('aria-label', n); i.oninput = () => put({ [k]: +i.value }, true); const m = el('button', 'pm', '−', () => step(-1)), p = el('button', 'pm', '+', () => step(1)); m.setAttribute('aria-label', n + ' : moins'); p.setAttribute('aria-label', n + ' : plus'); r.append(el('span', '', n), v, m, i, p); b.append(r); live.push(() => { v.textContent = label(k, CAM.C[k]); i.value = CAM.C[k]; i.style.setProperty('--p', (CAM.C[k] - a) / (z - a)); }); }
  b.append(el('h3', '', 'Pendant le match'));
  for (const [k, n] of CAM.FLIPS) { const q = el('button', 'sww', '', () => { snd.click(); put({ [k]: CAM.C[k] ? 0 : 1 }); }); q.setAttribute('role', 'switch'); q.append(el('span', '', n), el('i')); b.append(q); live.push(() => q.setAttribute('aria-checked', !!CAM.C[k])); }
  const z = el('button', 'btn small alt', 'Remettre la caméra de base', () => { snd.click(); put(CAM.tidyCam()); }); b.append(z); live.push(() => { z.disabled = CAM.isPlain(CAM.C); }); refresh();
}
