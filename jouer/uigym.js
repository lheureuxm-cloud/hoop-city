// "Mon gymnase": the hall changes for real behind the panel while its owner picks colours, pictures and lights, then invites a friend.
import { $, el } from './util.js';
import { WOODS, WALLS, MOODS, PLACES, CROWDS, THEMES, cleanGym, label } from './gym.js';
import { M, stage, snd, hero, ball } from './engine.js';
import { S, save, toast, show, home, invite, court, screenIs } from './ui.js';
import { pictureBox } from './uipic.js';
import * as pics from './pics.js';

const TABS = [['style', 'Style', 'hall'], ['sol', 'Parquet', 'floor'], ['img', 'Images', 'floor'], ['mur', 'Murs', 'wall'], ['amb', 'Ambiance', 'hall']];
const INKS = ['#17181c', '#f4f1ea', '#b3131f', '#e4572e', '#e0a526', '#14532d', '#1f9d8a', '#1b46a8', '#122a63', '#4b2382', '#d63a83', '#6b4a33'];
let tab = 'style', live = [], T = 0; const refresh = () => { for (const f of live) f(); };
/** the gym as it is shown: a player who may not use pictures any more has none */
export function setGym(o, soft) { S.gym = cleanGym({ ...S.gym, ...o }); pics.wearing(S.gym.pc, 'gymc'); pics.wearing(S.gym.pw, 'gymw'); court('gym'); refresh(); clearTimeout(T); T = setTimeout(save, soft ? 500 : 0); }
export const place = () => { const tall = innerWidth / innerHeight < .8; stage.x = tall ? 0 : -.19; stage.y = tall ? -.24 : 0; };
export async function openGym(t) {
  if (t) tab = t; show('gymset'); $('gymset').querySelector('.back').onclick = () => { snd.click(); home(); }; const b = $('gymbody'); if (S.map !== 'gym') { S.map = 'gym'; save(); } b.textContent = ''; b.append(el('p', 'note', 'On allume les lumières…')); const ok = await court('gym'); if (!screenIs('gymset')) return; if (!ok) { S.map = 'park'; save(); toast('Le gymnase n’a pas pu se charger'); return home(); }
  hero.reset(0, 4.3, Math.PI / 2); ball.give(hero); fill();
}
function fill() {
  live = []; const n = $('gymtabs'); n.textContent = ''; for (const [id, t] of TABS) { const q = el('button', '', t, () => { snd.click(); tab = id; fill(); }); q.setAttribute('role', 'tab'); q.setAttribute('aria-selected', id === tab); n.append(q); } n.querySelector('[aria-selected=true]')?.scrollIntoView({ block: 'nearest', inline: 'center' });
  M.tour = TABS.find(q => q[0] === tab)[2]; M.snap = true; place(); const b = $('gymbody'); b.textContent = ''; b.scrollTop = 0; ({ style, sol, img, mur, amb })[tab](b); refresh();
}
// ------------------------------------------------------------------ pieces
function seg(b, title, k, list) { b.append(el('h3', '', title)); const g = el('div', 'seg wide'); b.append(g); for (const [id, n] of list) { const q = el('button', '', n, () => { snd.click(); setGym({ [k]: id }); }); g.append(q); live.push(() => q.setAttribute('aria-checked', S.gym[k] === id)); } }
function inks(b, title, k, list, none) {
  b.append(el('h3', '', title)); const g = el('div', 'sw'); b.append(g); const B = []; if (none) { const q = el('button', 'no', '', () => { snd.click(); setGym({ [k]: '' }); }); q.setAttribute('aria-label', `${title} : ${none}`); q.title = none; g.append(q); B.push([q, '']); }
  for (const c of list) { const [n, h] = Array.isArray(c) ? c : ['', c], q = el('button', '', '', () => { snd.click(); setGym({ [k]: h }); }); q.style.background = h; q.setAttribute('aria-label', `${title} ${n || h}`); if (n) q.title = n; g.append(q); B.push([q, h]); }
  const l = el('label'), i = el('input'); i.type = 'color'; l.title = 'Autre couleur'; i.setAttribute('aria-label', `${title}, autre couleur`); let w = 0; i.oninput = () => { clearTimeout(w); w = setTimeout(() => setGym({ [k]: i.value }, true), 90); }; l.append(i); g.append(l); live.push(() => { let any = false; for (const [q, h] of B) { const on = S.gym[k] === h; any ||= on; q.setAttribute('aria-pressed', on); } l.classList.toggle('on', !any); if (document.activeElement !== i) i.value = S.gym[k] || '#ffffff'; });
}
function slide(b, n, k, a, z) { const r = el('div', 'sl two'), i = el('input'); i.type = 'range'; i.min = a; i.max = z; i.setAttribute('aria-label', n); let w = 0; i.oninput = () => { i.style.setProperty('--p', (i.value - a) / (z - a)); clearTimeout(w); w = setTimeout(() => setGym({ [k]: +i.value }, true), 90); }; r.append(el('span', '', n), i); b.append(r); live.push(() => { if (document.activeElement !== i || +i.value === S.gym[k]) i.value = S.gym[k]; i.style.setProperty('--p', (i.value - a) / (z - a)); }); }
function flip(b, n, get, put) { const q = el('button', 'sww', '', () => { snd.click(); put(); }); q.setAttribute('role', 'switch'); q.append(el('span', '', n), el('i')); b.append(q); live.push(() => q.setAttribute('aria-checked', !!get())); }
const none = im => (live.push(() => { im.hidden = !S.gym[im._k]; }), im);
// ------------------------------------------------------------------ the five tabs
function style(b) {
  const go = el('button', 'btn sun', 'Inviter un ami', () => { snd.click(); invite(); }), w = el('div', 'call'); w.append(go, el('p', 'note', 'Ton ami arrive dans ton gymnase, avec tes couleurs et tes images.')); b.append(w);
  const l = el('label', 'nm', 'Nom du gymnase'), i = el('input'); i.type = 'text'; i.maxLength = 14; i.autocomplete = 'off'; i.spellcheck = false; i.value = S.gym.nm; let t = 0; i.oninput = () => { clearTimeout(t); t = setTimeout(() => setGym({ nm: label(i.value) }, true), 250); }; l.append(i); b.append(l);
  b.append(el('h3', '', 'Thèmes prêts')); const g = el('div', 'themes'); b.append(g); const KEY = ['fl', 'zn', 'pt', 'bd', 'ln', 'w1', 'w2', 'wt', 'ac', 'pd', 'st', 'lc', 'amb'], bare = cleanGym({});
  for (const [n, o] of THEMES) { const f = cleanGym(o), q = el('button', '', n, () => { snd.click(); setGym(Object.fromEntries(KEY.map(k => [k, f[k]]))); }); q.style.setProperty('--a', f.fl); q.style.setProperty('--b', f.pt || f.bd || f.fl); q.style.setProperty('--c', f.w1); g.append(q); live.push(() => q.setAttribute('aria-pressed', KEY.every(k => S.gym[k] === f[k]))); }
  const z = el('button', 'btn small alt', 'Tout remettre à zéro', () => { snd.click(); setGym(bare); fill(); }); z.style.marginTop = '18px'; b.append(z); live.push(() => { z.disabled = JSON.stringify(S.gym) === JSON.stringify(bare); });
}
function sol(b) { inks(b, 'Bois du parquet', 'fl', WOODS); inks(b, 'Raquette et rond central', 'pt', INKS, 'Bois nu'); inks(b, 'Zone à trois points', 'zn', INKS, 'Bois nu'); inks(b, 'Tour du terrain', 'bd', INKS, 'Bois nu'); inks(b, 'Lignes', 'ln', ['#f4f1ea', '#17181c', '#ffd23f', '#25e6ff', '#ff2fa8', '#4dff9a']); }
function img(b) {
  M.tour = 'floor'; b.append(el('h3', '', 'Image au milieu du terrain')); const one = el('div'); b.append(one); pictureBox(one, { id: 'pc', big: true, go: 'Mettre sur le parquet', done: 'Ton image est sur le parquet', none: 'Sans image', get: () => S.gym.pc, put: id => { M.tour = 'floor'; setGym({ pc: id }); }, again: fill, live });
  const o = none(Object.assign(el('div'), { _k: 'pc' })); b.append(o); seg(o, 'Où la mettre', 'pp', PLACES); slide(o, 'Taille', 'ps', 40, 200); slide(o, 'Avancer ou reculer', 'py', -100, 100); slide(o, 'Opacité', 'pa', 20, 100); flip(o, 'Découper en rond', () => S.gym.ro, () => setGym({ ro: S.gym.ro ? 0 : 1 }));
  b.append(el('h3', 'far', 'Image sur le mur et les bannières')); const two = el('div'); b.append(two); pictureBox(two, { id: 'pw', big: true, go: 'Mettre sur le mur', done: 'Ton image est sur le mur', none: 'Sans image', get: () => S.gym.pw, put: id => { M.tour = 'wall'; setGym({ pw: id }); }, again: fill, live });
}
function mur(b) { seg(b, 'Matière', 'wt', WALLS); inks(b, 'Bas du mur', 'w1', INKS); inks(b, 'Haut du mur', 'w2', ['#d9d4ca', '#ffffff', '#8b8f98', '#20222b', ...INKS.slice(2)]); inks(b, 'Bande et support du panier', 'ac', INKS); inks(b, 'Tapis de protection', 'pd', INKS); inks(b, 'Gradins et bancs', 'st', INKS); }
function amb(b) { seg(b, 'Lumière', 'amb', MOODS); flip(b, 'Bandes LED', () => S.gym.led, () => setGym({ led: S.gym.led ? 0 : 1 })); inks(b, 'Couleur des LED', 'lc', ['#ff3b30', '#ff8a3d', '#ffd23f', '#4dff9a', '#25e6ff', '#3a7bff', '#b45cff', '#ff2fa8', '#ffffff']); seg(b, 'Public dans les gradins', 'cr', CROWDS.map(([n, v]) => [v, n])); }
