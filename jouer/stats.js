// The numbers of a match, counted from the same events everybody sees, and the way they are shown: a table and the places of the shots.
import { el, RIM, ARC, SIDE, BOARD, BASE } from './util.js';
const zero = () => ({ made: 0, tried: 0, m3: 0, t3: 0, dunk: 0, lay: 0, reb: 0, stl: 0, blk: 0, ast: 0, pts: 0, run: 0, best: 0 });
export class Book {
  constructor() { this.open(); }
  open() { this.who = new Map(); this.shots = []; this.last = null; this.live = false; }
  of(p) { let s = this.who.get(p); if (!s) this.who.set(p, s = zero()); return s; }
  // a shot leaves the hand of p, from x z
  shot(p, three, x, z) { this.miss(); const s = this.of(p); s.tried++; if (three) s.t3++; this.last = { p, three, x, z, in: false }; this.shots.push(this.last); this.live = true; }
  made(p, pts, kind, x, z) { if (!this.live || this.last?.p !== p) this.shot(p, pts === 3, x, z); this.live = false; this.last.in = true; const s = this.of(p); s.made++; s.pts += pts; if (this.last.three) s.m3++; if (kind === 'lay') s.lay++; else if (kind !== 'shot') s.dunk++; if (++s.run > s.best) s.best = s.run; }
  miss() { if (this.live) this.of(this.last.p).run = 0; this.live = false; }
  board(p) { if (this.live) this.of(p).reb++; this.miss(); }
  add(p, k) { this.of(p)[k]++; }
  sum(list) { const r = zero(); for (const p of list) { const s = this.of(p); for (const k in r) r[k] = k === 'best' ? Math.max(r[k], s[k]) : r[k] + s[k]; } return r; }
}
const part = (a, b) => b ? `${a}/${b}` : '0/0', rate = (a, b) => b ? Math.round(a / b * 100) + ' %' : '0 %';
/** cols: [name, players, colour]; one column per side */
export function sheet(book, cols, solo) {
  const box = el('div', 'sts'), t = el('table'), S = cols.map(c => book.sum(c[1])), row = (n, f, more) => { const r = el('tr'), v = S.map(f); r.append(Object.assign(el('th', '', n), { scope: 'row' })); v.forEach((x, i) => { const d = el('td', '', String(x)); if (more && cols.length > 1 && S.every((s, j) => j === i || more(S[i]) > more(s))) d.className = 'hi'; r.append(d); }); return r; };
  if (!solo) { const h = el('tr'); h.append(el('th')); for (const c of cols) h.append(Object.assign(el('th', '', c[0].replace(/ \(bot\)$/i, '')), { scope: 'col' })); const H = el('thead'); H.append(h); t.append(H); }
  const b = el('tbody'); if (!solo) b.append(row('Points', s => s.pts, s => s.pts)); b.append(row('Tirs réussis', s => part(s.made, s.tried), s => s.made), row('Réussite', s => rate(s.made, s.tried), s => s.tried ? s.made / s.tried : -1), row('À trois points', s => part(s.m3, s.t3), s => s.m3), row('Dunks', s => s.dunk, s => s.dunk), row('Layups', s => s.lay, s => s.lay)); if (!solo) { if (cols.some(c => c[1].length > 1) || cols.length > 2) b.append(row('Passes décisives', s => s.ast, s => s.ast)); b.append(row('Rebonds', s => s.reb, s => s.reb), row('Interceptions', s => s.stl, s => s.stl), row('Contres', s => s.blk, s => s.blk)); } b.append(row('Meilleure série', s => s.best, s => s.best)); t.append(b); box.append(t);
  const f = el('figure'), c = el('canvas'), g = c.getContext('2d'), W = c.width = 640, H = c.height = 470, k = W / 15.6, X = x => W / 2 + x * k, Z = z => (z - BASE + .5) * k; c.setAttribute('role', 'img'); const mine = book.shots.filter(s => cols[0][1].includes(s.p)); c.setAttribute('aria-label', `${mine.length} tirs, ${mine.filter(s => s.in).length} réussis`);
  g.fillStyle = '#191b20'; g.fillRect(0, 0, W, H); g.strokeStyle = 'rgba(242,241,237,.38)'; g.lineWidth = 2.5; const a = Math.acos(SIDE / ARC), y = RIM.z + Math.sin(a) * ARC; g.beginPath(); g.moveTo(X(-SIDE), Z(BASE)); g.lineTo(X(-SIDE), Z(y)); g.arc(X(0), Z(RIM.z), ARC * k, Math.PI - a, a, true); g.lineTo(X(SIDE), Z(BASE)); g.stroke(); g.strokeRect(X(-2.45), Z(BASE), 4.9 * k, 5.8 * k); g.beginPath(); g.arc(X(0), Z(BASE + 5.8), 1.8 * k, 0, 7); g.stroke(); g.beginPath(); g.moveTo(X(-7.5), Z(BASE)); g.lineTo(X(7.5), Z(BASE)); g.stroke(); g.lineWidth = 4; g.strokeStyle = '#f2f1ed'; g.beginPath(); g.moveTo(X(-.9), Z(BOARD.z)); g.lineTo(X(.9), Z(BOARD.z)); g.stroke(); g.beginPath(); g.arc(X(0), Z(RIM.z), .23 * k, 0, 7); g.stroke();
  for (const s of mine) { const x = X(s.x), z = Math.min(H - 10, Z(s.z)); g.lineWidth = 4; if (s.in) { g.fillStyle = '#6cc48a'; g.strokeStyle = '#191b20'; g.beginPath(); g.arc(x, z, 10, 0, 7); g.fill(); g.stroke(); } else { g.strokeStyle = '#e07a5a'; g.beginPath(); g.moveTo(x - 7, z - 7); g.lineTo(x + 7, z + 7); g.moveTo(x + 7, z - 7); g.lineTo(x - 7, z + 7); g.stroke(); } }
  const l = el('figcaption'), dot = (col, t) => { const s = el('span'), i = el('i'); i.style.background = col; s.append(i, t); return s; }; l.append(dot('#6cc48a', 'Rentré'), dot('#e07a5a', 'Raté'), el('span', '', cols.length > 2 ? 'Tes tirs' : 'Tes tirs ce match')); f.append(c, l); box.append(f); return box;
}
