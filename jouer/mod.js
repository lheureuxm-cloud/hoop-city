// Who is who, and who may do what. The owner of the page names moderators; both can give skins and coins, block pictures and ban.
// Everybody has a public number made from their account, never the account itself. The owner's page writes the lasting list;
// moderators show their orders to everyone present, and every page obeys only people on the owner's list.
// On the public site (relay.js) there are no accounts: a player is their public key, and the lists are papers signed by the creator.
// There, a moderator signs a paper of their own, which counts as long as the creator's list names them with that same key.
import { store } from './util.js';
import { digest } from './pics.js';
import { net, VER, nick } from './net.js';

const CODE = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789', TAG = /^[A-HJ-NP-Z2-9]{6}$/, DAY = 864e5; export const isTag = t => typeof t === 'string' && TAG.test(t); const SITE = !!window.HOOP_SITE, KEY = /^[\w-]{43}\.[\w-]{43}$/;
const tags = new Map(); export async function tagOf(id) { if (!tags.has(id)) tags.set(id, digest('hoop-city/' + id, 6, CODE)); return tags.get(id); }
const known = new Map(); export const tagNow = id => { if (!id) return null; if (known.has(id)) return known.get(id); tagOf(id).then(t => { if (!known.has(id)) { known.set(id, t); hall.look(); } }); return null; };

export const me = { tag: '', id: '', owner: false, write: false }; let staff = { owner: '', mods: {}, off: {} }, list = {}, seen = {}, fresh = false, db = null; const watch = new Set(), tell = () => { for (const f of watch) f(); }; export const onMod = f => watch.add(f);
let orders = [].concat(store.get('orders', [])), heard = new Map(Object.entries(store.get('heard', {})).filter(([t, L]) => isTag(t) && Array.isArray(L))), reps = [].concat(store.get('reps', [])).filter(r => Array.isArray(r) && Date.now() - r[3] < 3 * DAY), inbox = store.get('inbox', {});   // mine, other moderators', my reports, reports received
export const isOwner = t => !!t && t === staff.owner, isStaff = t => isOwner(t) || Object.hasOwn(staff.mods, t || ''), rank = () => me.owner ? 2 : isStaff(me.tag) && (!SITE || staff.mods[me.tag]?.k === me.id) ? 1 : 0, mods = () => Object.entries(staff.mods).map(([t, m]) => ({ t, n: nick(m?.n) || 'Joueur' }));
// orders count only while the person who gave them is on the owner's list
const said = () => [...(rank() ? orders : []), ...[...heard].filter(([t]) => isStaff(t)).flatMap(([, L]) => L)];
const KINDS = ['ban', 'all', 'inf', 'nop', 'coin'], obj = o => o && typeof o === 'object' && !Array.isArray(o) ? o : {};
// what the staff decided for one player: the lasting list, then fresher orders on top
export function rec(t) {
  const r = { ...obj(list[t]) }; r.g = { ...obj(r.g) }; for (const o of said()) { if (o.to !== t) continue; if (o.k === 'coin') { if (o.t > (r.gt || 0)) r.g[o.id] ??= o.v; } else if (o.t > (r[o.k]?.[1] || 0)) r[o.k] = [o.v, o.t]; if (o.n) r.n ||= o.n; } if (isStaff(t)) r.ban = null; return r;
}
export const has = (t, k) => !!rec(t)[k]?.[0], banned = t => !!t && has(t, 'ban'), whyBan = t => rec(t).ban?.[0];
export const mineIs = k => !!me.tag && has(me.tag, k), gifts = () => me.tag ? Object.entries(rec(me.tag).g).filter(([i, n]) => /^[A-Z0-9]{6}$/.test(i) && n > 0 && n <= 1e6) : [];

// ------------------------------------------------------------------ giving orders
const rid = () => Array.from(crypto.getRandomValues(new Uint8Array(6)), b => CODE[b % 32]).join('');
export function act(k, to, v, n = '') { if (!rank() || !isTag(to) || k === 'ban' && v && isStaff(to)) return false; if (SITE) called(to, n); orders = [...orders.filter(o => k === 'coin' || o.k !== k || o.to !== to), { id: rid(), k, to, v, t: Date.now(), n: SITE ? '' : nick(n) }].slice(-60); store.set('orders', orders); settle(); mine(); hall.say(); tell(); return true; }
// on the public site a moderator's orders wait on their own paper until the creator's page has read them; names stay on the creator's device
let mineOk = false; const mine = () => { if (SITE && mineOk && rank() === 1) put('mod/o-' + me.tag, { o: orders.map(o => [o.id, o.k, o.to, o.v, o.t]) }, me.id); }, called = (t, n) => { if (!me.owner || !seen || !nick(n)) return; seen[t] = { t: Date.now(), ...seen[t], n: nick(n) }; put('mod/players', { p: seen }); };
export function name(to, n, on) { if (!me.owner || !isTag(to) || to === me.tag) return Promise.resolve(false); const m = { ...staff.mods }; const k = SITE && (hall.list.find(p => p.t === to)?.k || seen?.[to]?.k), off = { ...staff.off }; if (SITE && on && !k) return Promise.resolve('absent'); if (on) m[to] = { n: nick(n), t: Date.now(), ...(SITE && { k }) }; else { delete m[to]; off[to] = Date.now(); } staff = { owner: me.tag, mods: m, ...(SITE && { off }) }; follow(); tell(); if (on && has(to, 'ban')) act('ban', to, 0, n); return put('mod/staff', SITE ? { mods: staff.mods, off: staff.off } : staff); }
let busy = Promise.resolve(), rest = 0; const put = (p, v, k) => busy = busy.then(() => db && Date.now() > rest ? db.doc(p, k).set(JSON.parse(JSON.stringify(v))).then(() => true, () => { rest = Date.now() + 3e4; return false; }) : false);   // refused: leave it alone for a while
// orders already in the lasting list are forgotten; a page that may write adds the others to it
function settle() {
  const all = said(), open = all.filter(o => o.k === 'coin' ? !obj(list[o.to]?.g)[o.id] && o.t > (list[o.to]?.gt || 0) : (list[o.to]?.[o.k]?.[1] || 0) < o.t); const had = orders.length; orders = orders.filter(o => open.includes(o) || !fresh); store.set('orders', orders); if (orders.length !== had) mine(); if (!me.write || !fresh || !open.length) return;
  const L = { ...list }; for (const o of open) { if (o.k === 'ban' && isStaff(o.to)) continue; const r = L[o.to] = { ...obj(L[o.to]) }; if (o.n) r.n = o.n; if (o.k === 'coin') { r.g = { ...obj(r.g), [o.id]: o.v }; const q = Object.keys(r.g); if (q.length > 12) { delete r.g[q[0]]; r.gt = Math.max(r.gt || 0, o.t - 6e5); } } else r[o.k] = [o.v, o.t]; } list = SITE ? slim(L) : L; put('mod/list', { p: list }).then(ok => { if (!ok) tell(); });
}
// ------------------------------------------------------------------ the creator's papers on the public site
// Two devices of the creator, or a relay that comes back with an old paper: nothing is lost, the latest word on each point wins.
const flat = o => JSON.stringify(o, (k, v) => v && typeof v === 'object' && !Array.isArray(v) ? Object.fromEntries(Object.entries(v).sort(([a], [b]) => a < b ? -1 : 1)) : v);
function join(a, b) { const L = { ...a }; for (const [t, q] of Object.entries(b)) { const r = L[t] = { ...obj(L[t]) }; for (const k of ['ban', 'all', 'inf', 'nop']) if (Array.isArray(q[k]) && (q[k][1] || 0) > (r[k]?.[1] || 0)) r[k] = q[k]; if (q.gt > (r.gt || 0)) r.gt = q.gt; if (q.g) r.g = { ...obj(q.g), ...obj(r.g) }; } return L; }
// a paper stays small: when it gets long, players for whom nothing holds any more leave it first
function slim(L) { let E = Object.entries(L), n = JSON.stringify(L).length; if (n < 42000) return L; const when = r => Math.max(0, ...['ban', 'all', 'inf', 'nop'].map(k => r[k]?.[1] || 0)), idle = r => !['ban', 'all', 'inf', 'nop'].some(k => r[k]?.[0]); E.sort(([, a], [, b]) => idle(b) - idle(a) || when(a) - when(b)); while (n > 36000 && E.length) n -= JSON.stringify(E.shift()).length; return Object.fromEntries(E); }
// a moderator's own paper, written from another of their devices
function again(o, sure) { const now = Date.now(), L = [].concat(o || []).slice(-60).map(x => valid(x, now)).filter(Boolean), ids = new Set(L.map(x => x.id)); for (const x of L) if (!orders.some(y => y.id === x.id || x.k !== 'coin' && y.k === x.k && y.to === x.to && y.t >= x.t)) orders = [...orders.filter(y => x.k === 'coin' || y.k !== x.k || y.to !== x.to), x]; orders = orders.sort((a, b) => a.t - b.t).slice(-60); store.set('orders', orders); if (sure) mineOk = true; settle(); if (orders.some(x => !ids.has(x.id))) mine(); tell(); }
const followed = new Map(); function follow() { for (const [t, m] of Object.entries(staff.mods)) if (SITE && db && KEY.test(m?.k) && followed.get(t) !== m.k) { followed.set(t, m.k); if (t === me.tag) { if (m.k === me.id) db.doc('mod/o-' + t, m.k).onSnapshot(s => again(s.data()?.o, !s.metadata?.fromCache)); continue; } db.doc('mod/o-' + t, m.k).onSnapshot(s => { if (staff.mods[t]?.k !== m.k) return; const now = Date.now(); heard.set(t, [].concat(s.data()?.o || []).slice(-60).map(o => valid(o, now)).filter(o => o && !(o.k === 'ban' && isStaff(o.to)))); store.set('heard', Object.fromEntries(heard)); settle(); tell(); }); } }
function siteStaff(d, sure, old) {
  const M = {}, off = {}; for (const [t, m] of Object.entries(obj(d.mods))) if (isTag(t) && KEY.test(m?.k)) M[t] = { n: nick(m.n), t: +m.t || 0, k: m.k }; for (const [t, w] of Object.entries(obj(d.off))) if (isTag(t) && w > 0) off[t] = +w; let next = { mods: M, off }; const was = flat({ mods: staff.mods, off: staff.off });
  if (me.owner) { const o = { ...obj(staff.off) }, m = { ...staff.mods }; for (const [t, w] of Object.entries(off)) o[t] = Math.max(o[t] || 0, w); for (const [t, x] of Object.entries(M)) if (x.t > (m[t]?.t || 0)) m[t] = x; for (const t in m) if (m[t].t <= (o[t] || 0)) delete m[t]; next = { mods: m, off: o }; }
  staff = { owner: staff.owner, ...next }; follow(); hall.look(); hall.say(); if (me.owner && sure && flat(next) !== (old ? was : flat({ mods: M, off }))) put('mod/staff', next); tell();
}
function siteList(p, sure, old) { const inn = Object.fromEntries(Object.entries(obj(p)).filter(([t]) => isTag(t))), was = flat(list); list = me.owner ? join(list, inn) : inn; if (sure) fresh = true; hall.look(); if (me.owner && sure && flat(list) !== (old ? was : flat(inn))) { list = slim(list); put('mod/list', { p: list }); } tell(); }
const valid = (o, now) => o && Array.isArray(o) && KINDS.includes(o[1]) && isTag(o[2]) && /^[A-Z0-9]{6}$/.test(o[0]) && typeof o[4] === 'number' && o[4] < now + 6e4 && o[4] > 1.7e12 ? { id: o[0], k: o[1], to: o[2], v: o[1] === 'coin' ? Math.max(0, Math.min(1e6, o[3] | 0)) : o[1] === 'ban' ? !o[3] ? 0 : REASONS.includes(o[3]) ? o[3] : REASONS[2] : o[3] ? 1 : 0, t: o[4], n: nick(o[5]) } : null;

// ------------------------------------------------------------------ the hall: everybody with the page open
export const hall = { list: [], R: null, prof: () => ({}), peers: [],
  async open() { const R0 = await net.open(); if (!R0 || this.R) return; try { this.R = await R0.join('hall-2k'); } catch { return; } this.t0 = Date.now(); this.say(); this.R.onPeers(c => { this.peers = c.peers; this.look(); }, () => { this.R = null; this.list = []; tell(); }); },
  say() { const p = this.prof(); if (rank() && !this.on) { this.on = true; this.t0 = Date.now(); if (SITE) setTimeout(tell, 13500); } else if (!rank()) this.on = false; this.R?.listen?.(this.on); this.R?.presence({ v: VER, n: p.name, s: p.busy ? 1 : 0, o: rank() && !SITE ? orders.slice(-20).map(o => [o.id, o.k, o.to, o.v, o.t, o.n]) : null, r: reps.length ? reps.slice(-3) : null }).catch(() => {}); },
  look() {
    const now = Date.now(), L = new Map(); let news = false, ch = false; for (const p of this.peers) { if (p.kind === 'agent') continue; const t = p.sameTab ? me.tag : tagNow(p.by); if (!t || p.sameTab || t === me.tag) continue; const d = p.presence || {}; L.set(t, { t, n: nick(d.n) || 'Joueur', on: true, s: d.s === 1, ...(SITE && { k: p.by }) });
      if (!SITE && isStaff(t) && Array.isArray(d.o)) { const had = heard.get(t) || [], ids = new Set(had.map(o => o.id)), add = d.o.slice(0, 24).map(o => valid(o, now)).filter(o => o && !ids.has(o.id) && !(o.k === 'ban' && isStaff(o.to))); if (add.length) { heard.set(t, [...had, ...add].slice(-60)); ch = true; } } if (rank() && Array.isArray(d.r)) for (const r of d.r.slice(0, 3)) if (Array.isArray(r) && isTag(r[0]) && typeof r[3] === 'number') { const k = t + r[0]; if (!inbox[k] || inbox[k].t < r[3]) { inbox[k] = { by: t, bn: nick(d.n), to: r[0], n: nick(r[1]), w: r[2] | 0, t: Math.min(r[3], now) }; news = true; } } }
    this.list = [...L.values()]; if (ch) store.set('heard', Object.fromEntries(heard)); if (news) { inbox = Object.fromEntries(Object.entries(inbox).sort((a, b) => b[1].t - a[1].t).slice(0, 40)); store.set('inbox', inbox); } settle(); if (me.write && fresh) note(); tell();
  },
};
// the owner's page remembers who came, to find them again by name
// everyone else asks here whether a player may come in
net.ok = p => p.sameTab || !banned(tagNow(p.by)); let noteT = 0; function note() { if (seen === null) return; let ch = false; for (const p of this_()) { const o = seen[p.t]; if (!o || o.n !== p.n || SITE && !o.k || Date.now() - o.t > DAY) { seen[p.t] = { n: p.n, t: Date.now(), ...(SITE && { k: p.k }) }; ch = true; } } if (!ch) return; clearTimeout(noteT); noteT = setTimeout(() => { seen = Object.fromEntries(Object.entries(seen).sort((a, b) => b[1].t - a[1].t).slice(0, 900)); put('mod/players', { p: seen }); }, 3000); }
const this_ = () => hall.list;
export const REASONS = ['Triche', 'Pseudo ou image déplacés', 'Autre chose'];
export function report(t, n, w) { if (!isTag(t)) return; reps = [...reps.filter(r => r[0] !== t), [t, nick(n), w | 0, Date.now()]].slice(-3); store.set('reps', reps); hall.say(); }
export const reports = () => Object.entries(inbox).map(([k, r]) => ({ k, ...r })).filter(r => isTag(r.to)); export function clearReport(k) { delete inbox[k]; store.set('inbox', inbox); tell(); }
export const recents = () => [].concat(store.get('foes', [])).filter(f => isTag(f?.t)); export function met(t, n) { if (isTag(t)) store.set('foes', [{ t, n: nick(n), d: Date.now() }, ...recents().filter(f => f.t !== t)].slice(0, 12)); }
// everyone this page has heard of
export function people() { const m = new Map(), add = (t, n, o = {}) => { if (isTag(t)) m.set(t, { ...m.get(t), t, n: nick(n) || m.get(t)?.n || 'Joueur', ...o }); }; for (const [t, p] of Object.entries(seen || {})) add(t, p?.n, { d: p?.t }); for (const [t, r] of Object.entries(list)) add(t, r?.n); for (const f of recents()) add(f.t, f.n, { d: f.d }); for (const p of mods()) add(p.t, p.n); for (const p of hall.list) add(p.t, p.n, { on: true, s: p.s }); return [...m.values()].sort((a, b) => (b.on ? 1 : 0) - (a.on ? 1 : 0) || (b.d || 0) - (a.d || 0)); }
// "Luna", "luna#K7P2QX" or "K7P2QX"
export function find(q) { q = String(q).trim(); const h = q.match(/#?\s*([A-Za-z2-9]{6})$/), t = h && h[1].toUpperCase(), P = people(), low = q.toLowerCase(); if (q.includes('#')) { const n = q.slice(0, q.lastIndexOf('#')); return isTag(t) ? [P.find(p => p.t === t) || { t, n: nick(n) || 'Joueur', far: true }] : []; } const by = P.filter(p => p.n.toLowerCase().includes(low)); const one = isTag(t) && q.length <= 7 && P.find(p => p.t === t); if (one && !by.includes(one)) by.unshift(one); if (!by.length && isTag(t) && q.length === 6 && q === q.toUpperCase()) by.push({ t, n: 'Joueur', far: true }); return by; }

export async function boot() {
  let user = null, id = null; try { user = await window.claude?.use?.('user'); } catch { /* playing without an account */ } if (user) { try { id = await user.id(); } catch { id = null; } try { me.owner = (await user.isOwner?.()) === true; me.write = me.owner || (await user.canEdit?.()) === true; } catch { me.owner = false; } }
  if (!id) { let l = store.get('lid', ''); if (typeof l !== 'string' || l.length !== 12) store.set('lid', l = rid() + rid()); id = 'local/' + l; } me.tag = await tagOf(id); me.id = id; known.set(id, me.tag); if (SITE) staff.owner = await tagOf(window.HOOP_KEY); else if (me.owner) staff.owner = me.tag; tell(); hall.open();
  try { db = await window.claude?.use?.('db') ?? null; } catch { db = null; } if (!db) return; const live = (p, f) => { try { db.doc(p).onSnapshot(s => f(s.exists ? s.data() : {}, !s.metadata?.fromCache, s.old), () => {}); } catch { /* the page works without it */ } };
  if (SITE) { seen = me.owner ? null : {}; if (me.owner) live('mod/players', d => { seen = Object.fromEntries(Object.entries(obj(d.p)).filter(([t]) => isTag(t))); }); live('mod/staff', siteStaff); live('mod/list', (d, sure, old) => siteList(d.p, sure, old)); return; }
  live('mod/staff', (d, sure) => { const M = {}; for (const [t, m] of Object.entries(obj(d.mods))) if (isTag(t)) M[t] = obj(m); staff = { owner: me.owner ? me.tag : isTag(d.owner) ? d.owner : '', mods: M }; if (me.owner && sure && d.owner !== me.tag) put('mod/staff', staff); hall.look(); hall.say(); });
  live('mod/list', (d, sure) => { list = Object.fromEntries(Object.entries(obj(d.p)).filter(([t]) => isTag(t))); if (sure) fresh = true; hall.look(); hall.say(); }); if (me.write) { seen = null; live('mod/players', d => { seen = Object.fromEntries(Object.entries(obj(d.p)).filter(([t]) => isTag(t))); note(); tell(); }); }
}
