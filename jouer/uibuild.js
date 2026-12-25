// Screen "Mon joueur": body, twelve ratings on one budget, badges.
import { $, el, clamp } from './util.js';
import { POS, ATTR, KEYS, GROUPS, MODELS, LOW, BADGES, TIERS, capOf, room, spent, left, note, fit, copy, kgOf, wsOf, nameOf, tier, nextTier, tidyBuild } from './build.js';
import { snd, hero } from './engine.js';
import { S, save, show, toast } from './ui.js';

const m2 = cm => (cm / 100).toFixed(2).replace('.', ',') + ' m', cur = () => S.builds[S.bi]; let tabN = 0, draws = [];
const TINT = ['#6b7080', '#c07a45', '#c3cad6', '#f3c14b', '#b98bff', '#ff5a68'];
export const line = b => `${nameOf(b)}, ${m2(b.h)}`;
function put(b, quiet) { S.builds[S.bi] = b; hero.setBuild(b); save(); if (!quiet) for (const f of draws) f(); }
// a smaller cap after a change of body gives its points back
const settle = b => tidyBuild({ ...b, a: { ...b.a } });
function slider(box, name, get, lim, set, txt) {
  const r = el('div', 'sl'), v = el('b'), i = el('input'), step = d => { const q = clamp(get() + d, ...lim()); if (q !== get()) { snd.click(); set(q); } }; i.type = 'range'; i.setAttribute('aria-label', name); i.oninput = () => set(+i.value); r.append(el('span', '', name), v, el('button', 'pm', '−', () => step(-1)), i, el('button', 'pm', '+', () => step(1))); r.children[2].setAttribute('aria-label', name + ' : moins'); r.children[4].setAttribute('aria-label', name + ' : plus'); box.append(r);
  const f = () => { const [a, z] = lim(); i.min = a; i.max = z; i.value = get(); v.textContent = txt(get()); i.style.setProperty('--p', (get() - a) / Math.max(1, z - a)); }; draws.push(f); f();
}
const TABS = [
  ['Physique', b => {
    b.append(el('h3', '', 'Partir d’un modèle')); const g = el('div', 'models'); b.append(g); for (const m of MODELS) { const q = el('button', 'model'); q.append(el('b', '', m.n), el('span', '', m.txt), el('small', '', `${POS.find(p => p.id === m.b.p).n}, ${m2(m.b.h)}`)); q.onclick = () => { snd.click(); put({ ...copy(m.b), n: cur().n }); toast(`${m.n} : à toi de l’ajuster`); }; g.append(q); draws.push(() => q.setAttribute('aria-pressed', KEYS.every(k => cur().a[k] === m.b.a[k]) && cur().h === m.b.h)); }
    b.append(el('h3', '', 'Poste')); const p = el('div', 'seg wide'); b.append(p); for (const o of POS) { const q = el('button', '', o.n, () => { snd.click(); const c = cur(), h = clamp(c.h, ...o.h), k = (c.kg - kgOf(c.h)[0]) / (kgOf(c.h)[1] - kgOf(c.h)[0]); put(settle({ ...c, p: o.id, h, kg: Math.round(kgOf(h)[0] + k * (kgOf(h)[1] - kgOf(h)[0])), ws: h + c.ws - c.h })); }); p.append(q); draws.push(() => q.setAttribute('aria-checked', cur().p === o.id)); }
    b.append(el('h3', '', 'Corps')); const P = () => POS.find(q => q.id === cur().p);
    slider(b, 'Taille', () => cur().h, () => P().h, h => { const c = cur(), k = (c.kg - kgOf(c.h)[0]) / (kgOf(c.h)[1] - kgOf(c.h)[0]); put(settle({ ...c, h, kg: Math.round(kgOf(h)[0] + k * (kgOf(h)[1] - kgOf(h)[0])), ws: h + c.ws - c.h })); }, m2);
    slider(b, 'Poids', () => cur().kg, () => kgOf(cur().h), kg => put(settle({ ...cur(), kg })), v => v + ' kg'); slider(b, 'Envergure', () => cur().ws, () => wsOf(cur().h), ws => put(settle({ ...cur(), ws })), m2);
    b.append(el('p', 'note', 'Grand : meilleur contre, rebond et dunk, mais moins rapide et moins adroit. Lourd : plus fort, moins vif. Longs bras : meilleure défense, tir un peu moins bon.'));
  }],
  ['Notes', b => {
    for (const G of GROUPS) { b.append(el('h3', '', G)); for (const [k, n, g, txt] of ATTR) { if (g !== G) continue; const w = el('div', 'at'); b.append(w); slider(w, n, () => cur().a[k], () => [LOW, 99], v => { const c = copy(cur()), top = room(cur(), k); if (v > top) { if (cur().a[k] === top && !told) { told = 1; setTimeout(() => told = 0, 2500); toast(top >= capOf(cur(), k) ? `Ton physique bloque ${n} à ${top}` : 'Plus de points : baisse une autre note'); } v = top; } c.a[k] = v; put(c); }, v => v); const i = w.querySelector('input'); w.append(el('small', '', txt)); draws.push(() => { i.style.setProperty('--c', (capOf(cur(), k) - LOW) / (99 - LOW)); w.querySelector('.sl>b').title = 'Maximum ' + capOf(cur(), k); w.querySelector('.sl>span').dataset.c = 'max ' + capOf(cur(), k); }); } }
    const r = el('div', 'row'); r.style.marginTop = '22px'; r.append(el('button', 'btn small sun', 'Dépenser le reste', () => { const c = copy(cur()); if (left(c) < 1) return toast('Tu as déjà tout dépensé'); snd.coin(); put(fit(c, { ...c.a })); }), el('button', 'btn small alt', 'Tout remettre à 25', () => { snd.click(); const c = copy(cur()); for (const k of KEYS) c.a[k] = LOW; put(c); })); b.append(r);
  }],
  ['Badges', b => {
    b.append(el('p', 'note', 'Les badges se débloquent tout seuls avec tes notes, et chacun change vraiment le jeu.')); const g = el('div', 'badges'); b.append(g);
    for (const [id, n, keys, txt] of BADGES) { const q = el('div', 'badge'), i = el('i'), s = el('small'); q.append(i, el('b', '', n), el('span', '', txt), s); g.append(q); draws.push(() => { const t = tier(cur(), id), x = nextTier(cur(), id), nm = keys.map(k => ATTR.find(a => a[0] === k)[1]); i.style.background = TINT[t]; q.classList.toggle('off', !t); s.textContent = (t ? TIERS[t] : 'Pas encore') + (x ? `. ${TIERS[t + 1]} : ${nm[0]} à ${x}${nm[1] ? ` et ${nm[1]} à ${x - 10}` : ''}` : ''); }); }
  }],
]; let told = 0;
export function openBuild(i = tabN) {
  tabN = i; if ($('build').hidden) show('build'); draws = []; const h = $('btop'); h.textContent = ''; const N = el('div', 'ovr'), t = el('div', 'bi'), nm = el('b'), sub = el('small'), pts = el('div', 'pts'), bar = el('i'), pt = el('span'); pts.append(bar); t.append(nm, sub, pts, pt); h.append(N, t);
  draws.push(() => { const b = cur(); N.textContent = note(b); nm.textContent = nameOf(b); sub.textContent = `${POS.find(p => p.id === b.p).n}, ${m2(b.h)}, ${b.kg} kg, bras ${m2(b.ws)}`; const l = Math.floor(left(b)); bar.style.width = clamp(spent(b) / (spent(b) + left(b)) * 100, 0, 100) + '%'; pt.textContent = l > 0 ? `${l} point${l > 1 ? 's' : ''} à dépenser` : 'Tous tes points sont dépensés'; });
  const sl = $('bslots'); sl.textContent = ''; S.builds.forEach((b, k) => { const q = el('button', '', String(k + 1), () => { snd.click(); S.bi = k; put(cur(), true); openBuild(); }); q.setAttribute('aria-checked', k === S.bi); q.setAttribute('role', 'radio'); q.setAttribute('aria-label', `Build ${k + 1}`); sl.append(q); });
  const nav = $('btabs'), b = $('bbody'); nav.textContent = ''; TABS.forEach(([n], k) => { const q = el('button', '', n, () => { snd.click(); openBuild(k); }); q.setAttribute('role', 'tab'); q.setAttribute('aria-selected', k === i); nav.append(q); }); b.textContent = ''; b.scrollTop = 0; TABS[i][1](b); for (const f of draws) f();
}
