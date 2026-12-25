// The creator's menu, also open to the moderators they pick by username. Plus the ban screen and the player's own number.
import { $, el } from './util.js';
import * as mod from './mod.js';
import { snd } from './engine.js';
import { S, show, toast, onStaff, screenIs, setCoins } from './ui.js';

let tabN = 0, open = null, q = '', sure = ''; const full = p => `${p.n || 'Joueur'}#${p.t}`;
export const myName = () => `${S.nick || 'Joueur'}#${mod.me.tag || '······'}`;
// the player's full name, to give to the creator
export function idCard(box) { const r = el('div', 'idc'), b = el('b', '', myName()); r.append(el('span', '', 'Ton nom complet'), b, el('button', 'btn small alt', 'Copier', () => navigator.clipboard?.writeText(myName()).then(() => toast('Nom copié'), () => toast('Copie impossible : note-le')))); box.append(r, el('p', 'note', 'Donne ce nom au créateur du jeu pour qu’il te trouve. Lui et ses modérateurs voient ton pseudo quand tu joues.')); return () => { b.textContent = myName(); }; }
const chip = (t, c = '') => el('i', 'chip ' + c, t);
function chips(t) { const c = []; if (mod.isOwner(t)) c.push(chip('Créateur', 'gold')); else if (mod.isStaff(t)) c.push(chip('Modérateur', 'gold')); if (mod.banned(t)) c.push(chip('Banni', 'red')); if (mod.has(t, 'all')) c.push(chip('Tous les skins')); if (mod.has(t, 'inf')) c.push(chip('Pièces ∞')); if (mod.has(t, 'nop')) c.push(chip('Sans image')); return c; }
// a number of coins, typed by hand; what is typed survives a redraw of the list
const typed = {}, money = n => n.toLocaleString('fr-FR'); function amount(t, label, verb, min, max, go) {
  const f = el('form', 'row left amt'), l = el('label'), i = el('input'), b = el('button', 'btn small sun', verb); i.type = 'text'; i.inputMode = 'numeric'; i.autocomplete = 'off'; i.placeholder = 'Nombre'; i.dataset.n = 1; const put = v => { const d = v.replace(/\D/g, '').slice(0, 9); typed[t] = d; i.value = d ? money(Math.min(+d, max)) : ''; b.disabled = !d || +d < min; }; put(typed[t] || ''); i.oninput = () => put(i.value); l.append(el('span', '', label), i); f.append(l, b);
  f.onsubmit = e => { e.preventDefault(); if (b.disabled) return; const n = Math.min(+typed[t], max); delete typed[t]; i.blur(); snd.coin(); go(n); draw(); }; return f;
}
const myCoins = () => amount('moi', 'Mes pièces', 'Mettre', 0, 999999999, n => { if (mod.has(mod.me.tag, 'inf')) mod.act('inf', mod.me.tag, 0, S.nick); setCoins(n); toast(`Tu as maintenant ${money(n)} pièces`); });
function row(p, extra) { const r = el('div', 'pl'), h = el('button', 'plh'), n = el('span'); n.append(el('b', '', p.n || 'Joueur'), el('small', '', '#' + p.t)); h.append(el('i', 'dot' + (p.on ? ' on' : '')), n); h.lastChild.title = p.on ? 'En ligne' : 'Hors ligne'; for (const c of chips(p.t)) h.append(c); h.onclick = () => { snd.click(); open = open === p.t ? null : p.t; sure = ''; draw(); if (open) document.querySelector('#mbody .plc')?.scrollIntoView({ block: 'nearest' }); }; h.setAttribute('aria-expanded', open === p.t); r.append(h); if (extra) r.append(extra); if (mod.me.owner && p.t === mod.me.tag) r.append(myCoins()); if (open === p.t) r.append(card(p)); return r; }
function card(p) {
  const c = el('div', 'plc'), me = p.t === mod.me.tag, st = mod.isStaff(p.t), sw = (txt, k, on = 'activé', off = 'retiré') => { const v = mod.has(p.t, k), b = el('button', 'sww', '', () => { snd.click(); mod.act(k, p.t, v ? 0 : 1, p.n); toast(`${txt} : ${v ? off : on} pour ${p.n}`); }); b.setAttribute('role', 'switch'); b.setAttribute('aria-checked', v); b.append(el('span', '', txt), el('i')); return b; };
  if (p.far) c.append(el('p', 'note', 'Ce joueur n’est jamais passé pendant que tu étais là. Vérifie bien son nom complet : les droits l’attendront.')); c.append(sw('Tous les skins, dunks et traînées', 'all'), sw('Pièces à l’infini', 'inf')); if (!me) c.append(sw('Interdire ses images', 'nop', 'activé', 'levé'));
  const g = el('div', 'row left'); g.append(el('span', '', 'Offrir')); for (const n of [500, 2000, 10000]) g.append(el('button', 'btn small alt', n.toLocaleString('fr-FR'), () => { snd.coin(); mod.act('coin', p.t, n, p.n); toast(`${n.toLocaleString('fr-FR')} pièces pour ${p.n}`); })); c.append(g); if (!me) c.append(amount(p.t, 'Autre nombre', 'Offrir', 1, 1000000, n => { mod.act('coin', p.t, n, p.n); toast(`${money(n)} pièces pour ${p.n}`); }));
  if (mod.me.owner && !me) { const on = st; c.append(ask(on ? 'Retirer le rôle de modérateur' : 'Nommer modérateur', 'mod' + p.t, on ? 'Il n’aura plus accès à ce menu.' : 'Il pourra donner des skins et des pièces, et bannir. Il ne pourra pas te toucher, ni toucher un autre modérateur.', 'alt', () => mod.name(p.t, p.n, !on).then(() => toast(on ? `${p.n} n’est plus modérateur` : `${p.n} est modérateur`)))); }
  if (me) return c; if (st) { c.append(el('p', 'note', mod.isOwner(p.t) ? 'Le créateur ne peut pas être banni.' : 'Un modérateur ne peut pas être banni.')); return c; }
  if (mod.banned(p.t)) c.append(el('p', 'note', `Banni : ${mod.whyBan(p.t)}`), el('button', 'btn small sun', 'Lever le ban', () => { snd.click(); mod.act('ban', p.t, 0, p.n); toast(`${p.n} peut rejouer`); }));
  else if (sure === 'ban' + p.t) { const d = el('div', 'row left'); d.append(el('span', '', 'Pour quelle raison ?')); for (const w of mod.REASONS) d.append(el('button', 'btn small', w, () => { sure = ''; if (mod.act('ban', p.t, w, p.n)) toast(`${p.n} est banni`); })); d.append(el('button', 'btn small alt', 'Annuler', () => { sure = ''; draw(); })); c.append(d); } else c.append(el('button', 'btn small', 'Bannir', () => { snd.click(); sure = 'ban' + p.t; draw(); }));
  return c;
}
function ask(t, key, txt, cls, yes) { if (sure !== key) return el('button', 'btn small ' + cls, t, () => { snd.click(); sure = key; draw(); }); const d = el('div', 'row left'); d.append(el('span', '', txt), el('button', 'btn small sun', 'Oui', () => { sure = ''; yes(); draw(); }), el('button', 'btn small alt', 'Non', () => { sure = ''; draw(); })); return d; }
const listed = (b, L, none) => { if (!L.length) b.append(el('p', 'note', none)); for (const p of L.slice(0, 60)) b.append(row(p)); };
const TABS = [
  ['Joueurs', b => {
    const f = el('div', 'join find'), i = el('input'); i.type = 'text'; i.placeholder = 'Pseudo ou nom complet'; i.value = q; i.maxLength = 22; i.autocomplete = 'off'; i.spellcheck = false; i.setAttribute('aria-label', 'Chercher un joueur'); const out = el('div', 'pls'); i.oninput = () => { q = i.value; fill(); }; f.append(i); b.append(f, out);
    const fill = redo = () => { out.textContent = ''; if (q.trim()) { const L = mod.find(q); if (L.length === 1 && open === null) open = L[0].t; listed(out, L, 'Personne sous ce nom. Demande au joueur son nom complet : il est dans son vestiaire, comme Luna#K7P2QX.'); return; } const me = { t: mod.me.tag, n: S.nick, on: true }, P = mod.people().filter(p => p.t !== me.t), on = P.filter(p => p.on), off = P.filter(p => !p.on); out.append(el('h3', '', 'Toi')); out.append(row(me)); out.append(el('h3', '', `En ligne (${on.length})`)); listed(out, on, 'Personne d’autre n’a le jeu ouvert en ce moment.'); if (off.length) { out.append(el('h3', '', 'Déjà passés')); listed(out, off, ''); } }; fill();
  }],
  ['Modérateurs', b => {
    if (mod.me.owner) b.append(el('p', 'note', 'Cherche un joueur par son nom, ouvre sa fiche et touche Nommer modérateur. Toi seul peux nommer ou retirer un modérateur.')); const fill = redo = () => { out.textContent = ''; const P = mod.people(); listed(out, mod.mods().map(m => P.find(p => p.t === m.t) || m), 'Aucun modérateur pour l’instant.'); }, out = el('div', 'pls'); b.append(out); if (mod.me.owner) b.append(el('button', 'btn small sun', 'Chercher un joueur', () => { snd.click(); q = ''; openMod(0); })); fill();
  }],
  ['Bannis', b => { const out = el('div', 'pls'); b.append(out); const fill = redo = () => { out.textContent = ''; listed(out, mod.people().filter(p => mod.banned(p.t)), 'Personne n’est banni.'); }; fill(); }],
  ['Signalements', b => { const out = el('div', 'pls'); b.append(out); const fill = redo = () => { out.textContent = ''; const R = mod.reports(); if (!R.length) out.append(el('p', 'note', 'Aucun signalement. Les joueurs peuvent signaler leur adversaire depuis la pause ou la fin du match.')); const P = mod.people(); for (const r of R) { const x = el('div', 'row left'); x.append(el('span', '', `${mod.REASONS[r.w] || mod.REASONS[2]}, signalé par ${r.bn || 'un joueur'}`), el('button', 'btn small alt', 'Classer', () => { snd.click(); mod.clearReport(r.k); draw(); })); out.append(row(P.find(p => p.t === r.to) || { t: r.to, n: r.n }, x)); } }; fill(); }],
]; let redo = () => {}; const draw = () => redo();
export function openMod(i = tabN) {
  if (!mod.rank()) return; tabN = i; if (!screenIs('mod')) { show('mod'); open = null; q = ''; } $('mtitle').textContent = mod.me.owner ? 'Menu créateur' : 'Menu modérateur'; const nav = $('mtabs'), b = $('mbody'); nav.textContent = ''; TABS.forEach(([n], k) => { const x = el('button', '', n + (k === 3 && mod.reports().length ? ` (${mod.reports().length})` : ''), () => { snd.click(); open = null; sure = ''; openMod(k); }); x.setAttribute('role', 'tab'); x.setAttribute('aria-selected', k === i); nav.append(x); if (k === i) requestAnimationFrame(() => x.scrollIntoView({ block: 'nearest', inline: 'center' })); }); b.textContent = ''; b.scrollTop = 0; TABS[i][1](b);
}
// anything decided elsewhere shows here at once
export function refreshMod() {
  const r = mod.rank(), t = $('tomod'); t.hidden = !r; t.textContent = mod.me.owner ? 'Menu créateur' : 'Menu modérateur'; if (screenIs('mod')) { if (!r) onStaff('home'); else { const a = document.activeElement, k = a && $('mbody').contains(a) && a.tagName === 'INPUT'; if (!k || q.trim() && !a.dataset.n) draw(); } }
  const ban = mod.banned(mod.me.tag); if (ban === $('ban').hidden) { $('ban').hidden = !ban; onStaff(ban ? 'ban' : 'free'); } if (ban) { $('banw').textContent = `Raison : ${mod.whyBan(mod.me.tag)}.`; $('bann').textContent = myName(); }
}
// under the pause and the result of an online match
export function reportBox(box, foe) {
  const key = foe ? foe.tag : ''; if (box.dataset.k === key) return; box.dataset.k = key; box.textContent = ''; if (!foe) return; const first = () => { box.textContent = ''; box.append(el('button', 'btn small alt', `Signaler ${foe.name}`, () => { snd.click(); box.textContent = ''; box.append(el('span', '', 'Pour quelle raison ?')); mod.REASONS.forEach((w, i) => box.append(el('button', 'btn small alt', w, () => { mod.report(foe.tag, foe.name, i); box.textContent = ''; box.append(el('p', 'note', 'Merci. Le créateur et les modérateurs vont le voir.')); }))); box.append(el('button', 'btn small alt', 'Annuler', first)); })); }; first();
}
