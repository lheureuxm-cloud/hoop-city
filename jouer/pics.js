// Pictures on the jersey: shrunk on this device, kept small, and handed to the opponent in pieces.
import { store } from './util.js';
import { net } from './net.js';
import { PICS } from './cat.js';

const ABC = 'abcdefghijkmnpqrstuvwxyz23456789', RE = /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/]+=*$/, MAX = 48000, PIECE = 2600;
export async function digest(s, n, abc = ABC) { const h = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s))); return Array.from(h.slice(0, n), b => abc[b % abc.length]).join(''); }
const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
// a stored or received picture, only if it really is a small picture
export async function load(d) {
  if (typeof d !== 'string' || d.length > MAX || !RE.test(d)) return null; const im = new Image(); im.src = d; try { await im.decode(); } catch { return null; } if (!im.width || Math.max(im.width, im.height) > 640) return null;
  const c = canvas(im.width, im.height), id = await digest(d, 10); c.getContext('2d').drawImage(im, 0, 0); PICS.set(id, c); return id;
}
// ------------------------------------------------------------------ my pictures: this browser, then my own document
export const mine = { list: [] };
const keep = () => store.set('pics', mine.list);
// only the pictures in use go to the player's own documents, one each: they stay small, and follow them to another device. pics = jersey, gymc and gymw = the gym's floor and wall
const SPOTS = ['pics', 'gymc', 'gymw'], ROOM = 8, on = {}, docs = {}, timers = {};
export function wearing(id, k = 'pics') { if (id === on[k]) return; on[k] = id; const d = docs[k]; if (!d) return; clearTimeout(timers[k]); timers[k] = setTimeout(() => { const L = mine.list.filter(p => p.i === on[k]); if (L.length || !on[k]) d.set({ list: L }).catch(() => {}); }, 1500); }
const trim = () => { while (mine.list.length > ROOM) { let i = mine.list.length - 1; while (i > 0 && SPOTS.some(k => on[k] === mine.list[i].i)) i--; mine.list.splice(i || mine.list.length - 1, 1); } };
export async function boot() { for (const p of [].concat(store.get('pics', [])).slice(0, ROOM)) { const id = await load(p?.d); if (id) mine.list.push({ i: id, d: p.d }); } }
export async function cloud(db, uid) {
  const had = mine.list.length; await Promise.all(SPOTS.map(async k => { const d = db.doc(`data/users/${uid}/${k}`), s = await d.get(); if (s.metadata?.fromCache) return; docs[k] = d; const p = s.exists ? [].concat(s.data().list || [])[0] : null, id = p ? await load(p.d) : ''; if (id && !mine.list.some(q => q.i === id)) mine.list.push({ i: id, d: p.d }); const w = on[k]; on[k] = id || ''; wearing(w ?? on[k], k); })); trim(); if (mine.list.length > had) keep(); return mine.list.length > had;
}
export async function add(d) { const id = await load(d); if (!id) return null; mine.list = [{ i: id, d }, ...mine.list.filter(p => p.i !== id)]; trim(); keep(); return id; }
export function drop(id) { mine.list = mine.list.filter(p => p.i !== id); keep(); }

// ------------------------------------------------------------------ from a file to a small square
export async function open(file) { if (!file || !/^image\//.test(file.type || 'image/') || file.size > 40e6) return null; const u = URL.createObjectURL(file), im = new Image(); im.src = u; try { await im.decode(); return im.naturalWidth > 7 && im.naturalHeight > 7 ? im : null; } catch { return null; } finally { setTimeout(() => URL.revokeObjectURL(u), 2000); } }
// view: zoom 1 = the whole picture fits, x and y = shift in parts of the square
export function crop(im, v, size) { const c = canvas(size, size), g = c.getContext('2d', { willReadFrequently: true }), k = size / Math.max(im.naturalWidth, im.naturalHeight) * v.z, w = im.naturalWidth * k, h = im.naturalHeight * k; g.imageSmoothingQuality = 'high'; if (v.round) { g.beginPath(); g.arc(size / 2, size / 2, size / 2, 0, 7); g.clip(); } g.drawImage(im, (size - w) / 2 + v.x * size, (size - h) / 2 + v.y * size, w, h); return c; }
const clear_ = c => { const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; for (let i = 3; i < d.length; i += 4) if (d[i] < 250) return true; return false; };
export function small(im, v, big) {
  const see = clear_(crop(im, v, 160)); let d = ''; for (const s of [...(big ? [640, 512, 420] : []), 320, 256, 200, 160, 128]) { const c = crop(im, v, s); for (const q of [.86, .7, .55]) { d = see ? c.toDataURL('image/webp', q) : c.toDataURL('image/jpeg', q); if (see && !d.startsWith('data:image/webp')) d = c.toDataURL('image/png'); if (d.length <= MAX - 2000) return d; } } return null;
}

// ------------------------------------------------------------------ hand my pictures to the opponent, take theirs. Presence only: a piece stays up until it is confirmed
export class Swap {
  /** give = ids of my pictures, want = ids I accept, done(id) when one has arrived */
  constructor(room, me, foe, give, want, done) { Object.assign(this, { me, foe, done, i: 0, n: 0, got: {}, dead: false }); this.want = new Set(want.filter(Boolean)); this.out = [...new Set(give.filter(Boolean))].flatMap(h => { const d = mine.list.find(p => p.i === h)?.d; if (!d) return []; const P = d.match(new RegExp(`.{1,${PIECE}}`, 'g')); return P.map((c, i) => ({ h, n: P.length, i, c })); }); if (!this.out.length && !this.want.size) return; this.go(room); setTimeout(() => this.close(), 120000); }
  async go(room) { try { const R = await net.room.join('x-' + room); if (this.dead) return R.leave(); this.R = R; this.send(); this.stop = R.onPeers(c => this.peers(c.peers), () => this.close()); } catch { this.close(); } }
  send() { const o = this.out[this.i]; this.R?.presence({ id: this.me, ...(o ? { ...o, k: this.i } : { c: null, end: 1 }), ok: this.n }).catch(() => {}); }
  async peers(list) {
    if (this.dead) return; const q = list.find(p => !p.sameTab && p.presence?.id === this.foe)?.presence; if (!q) return; let say = false;
    if (this.i < this.out.length && q.ok === this.i + 1) { this.i++; say = true; }
    if (q.k === this.n && this.n < 64 && typeof q.c === 'string' && q.c.length <= PIECE && typeof q.h === 'string' && Number.isInteger(q.n) && q.n > 0 && q.n <= 20) { this.n++; say = true; if (this.want.has(q.h)) { const g = this.got[q.h] ??= []; if (q.i === g.length) { g.push(q.c); if (g.length === q.n) { this.want.delete(q.h); load(g.join('')).then(id => { if (id === q.h && !this.dead) this.done(id); }); } } } }
    if (say) this.send(); if (this.i >= this.out.length && (!this.want.size || q.end === 1) && !this.bye) this.bye = setTimeout(() => this.close(), 2500);
  }
  close() { if (this.dead) return; this.dead = true; this.stop?.(); this.R?.leave().catch(() => {}); }
}
