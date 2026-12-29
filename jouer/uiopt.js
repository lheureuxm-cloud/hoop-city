// "Options": what the match shows, how the buttons feel, how loud things are. From the home screen or from the pause, the court stays in sight.
import { $, el, clamp } from './util.js';
import { O, BASE, setOpt, limits } from './opts.js';
import { M, stage, snd, unshow } from './engine.js';
import { show, home } from './ui.js';

const ROWS = [
  ['Pendant le match', [['meter', 'Jauge de tir'], ['words', 'Mots après le tir'], ['ring', 'Cercle sous les joueurs'], ['fx', 'Effets', { sobre: 'Sobres', arcade: 'Arcade' }, 'Arcade remet les auras, les traînées et les éclats pendant le match. Au vestiaire et à la boutique, ils se voient toujours.']]],
  ['Image', [['gfx', 'Qualité', { auto: 'Auto', bas: 'Basse', moyen: 'Moyenne', haut: 'Haute' }, 'Auto baisse les détails quand le téléphone n’arrive plus à suivre.'], ['fps', 'Compteur d’images par seconde']]],
  ['Boutons tactiles', [['side', 'Boutons de jeu', { droite: 'À droite', gauche: 'À gauche' }], ['size', 'Taille', '%'], ['clear', 'Visibilité', '%'], ['dead', 'Zone morte du stick', '%']]],
  ['Son', [['court', 'Terrain et ballon', '%'], ['crowd', 'Public', '%'], ['voice', 'Voix du tir parfait', '%']]],
];
let live = []; const refresh = () => { for (const f of live) f(); }, put = (k, v) => { setOpt(k, v); refresh(); };
export const optOpen = () => !$('optset').hidden;
export function openOpt() {
  if (M.mode === 'menu') show('optset'); else { $('stop').classList.add('under'); $('optset').hidden = false; $('purse').hidden = true; } fill(); $('optset').querySelector('.back').onclick = () => { snd.click(); closeOpt(); };
}
export function closeOpt(quiet) { if (!optOpen()) return; $('optset').hidden = true; $('stop').classList.remove('under'); if (M.mode === 'menu') { unshow(); if (!quiet) home(); } else { stage.x = stage.y = 0; $('purse').hidden = false; } }
function fill() {
  live = []; const b = $('optbody'); b.textContent = ''; b.scrollTop = 0; for (const [title, rows] of ROWS) {
    b.append(el('h3', '', title)); for (const [k, n, kind, note] of rows) {
      if (!kind) { const q = el('button', 'sww', '', () => { snd.click(); put(k, O[k] === 'on' ? 'off' : 'on'); }); q.setAttribute('role', 'switch'); q.append(el('span', '', n), el('i')); b.append(q); live.push(() => q.setAttribute('aria-checked', O[k] === 'on')); }
      else if (kind === '%') { const [a, z] = limits(k), st = 5, r = el('div', 'sl'), v = el('b'), i = el('input'), step = d => { snd.click(); put(k, clamp(O[k] + d * st, a, z)); }; i.type = 'range'; i.min = a; i.max = z; i.step = 1; i.setAttribute('aria-label', n); i.oninput = () => put(k, +i.value); i.onchange = () => { if (k === 'court') snd.bounce(.9); else if (k === 'crowd') snd.cheer(.8); else if (k === 'voice') snd.voix(); }; const m = el('button', 'pm', '−', () => step(-1)), p = el('button', 'pm', '+', () => step(1)); m.setAttribute('aria-label', n + ' : moins'); p.setAttribute('aria-label', n + ' : plus'); r.append(el('span', '', n), v, m, i, p); b.append(r); live.push(() => { v.textContent = O[k] + ' %'; i.value = O[k]; i.style.setProperty('--p', (O[k] - a) / (z - a)); }); }
      else { const r = el('div', 'pick'), s = el('div', 'seg'); s.setAttribute('role', 'radiogroup'); s.setAttribute('aria-label', n); for (const [id, t] of Object.entries(kind)) { const q = el('button', '', t, () => { snd.click(); put(k, id); }); q.setAttribute('role', 'radio'); s.append(q); live.push(() => q.setAttribute('aria-checked', O[k] === id)); } r.append(el('span', '', n), s); b.append(r); if (note) b.append(el('p', 'note', note)); }
    }
  }
  const z = el('button', 'btn small alt', 'Remettre comme au début', () => { snd.click(); for (const k in BASE) setOpt(k, BASE[k]); refresh(); }); b.append(z, el('h3', '', 'Crédits'), el('p', 'note', 'Gestes de basket : captures SkillMimic et SkillMimic-V2 (Wang et al.), licence Apache 2.0 ; défense : Learning to Ball (Xu et al.), licence MIT ; adaptées à nos joueurs. Autres mouvements : CMU Graphics Lab Motion Capture Database. Corps : MakeHuman (CC0). Moteur 3D : three.js.')); live.push(() => { z.disabled = Object.keys(BASE).every(k => O[k] === BASE[k]); }); refresh();
}
