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
export const mine = { list: [], doc: null };
const keep = () => store.set('pics', mine.list);
// only the picture being worn goes to the player's own document: it stays small, and follows them to another device
let worn = null, wornT = 0; export function wearing(id) { if (id === worn) return; worn = id; if (!mine.doc) return; clearTimeout(wornT); wornT = setTimeout(() => mine.doc.set({ list: mine.list.filter(p => p.i === worn) }).catch(() => {}), 1500); }
export async function boot() { for (const p of [].concat(store.get('pics', [])).slice(0, 4)) { const id = await load(p?.d); if (id) mine.list.push({ i: id, d: p.d }); } }
export async function cloud(db, uid) { const d = db.doc(`data/users/${uid}/pics`), s = await d.get(); if (s.metadata?.fromCache) return false; mine.doc = d; const had = mine.list.length, L = s.exists ? [].concat(s.data().list || []).slice(0, 1) : []; for (const p of L) { const id = await load(p?.d); if (id && !mine.list.some(q => q.i === id)) mine.list.push({ i: id, d: p.d }); } mine.list = mine.list.slice(0, 4); if (mine.list.length > had) keep(); const w = worn; worn = L.length ? await digest(String(L[0]?.d), 10) : ''; wearing(w ?? worn); return mine.list.length > had; }
export async function add(d) { const id = await load(d); if (!id) return null; mine.list = [{ i: id, d }, ...mine.list.filter(p => p.i !== id)].slice(0, 4); keep(); return id; }
export function drop(id) { mine.list = mine.list.filter(p => p.i !== id); keep(); }

// ------------------------------------------------------------------ from a file to a small square
export async function open(file) { if (!file || !/^image\//.test(file.type || 'image/') || file.size > 40e6) return null; const u = URL.createObjectURL(file), im = new Image(); im.src = u; try { await im.decode(); return im.naturalWidth > 7 && im.naturalHeight > 7 ? im : null; } catch { return null; } finally { setTimeout(() => URL.revokeObjectURL(u), 2000); } }
// view: zoom 1 = the whole picture fits, x and y = shift in parts of the square
export function crop(im, v, size) { const c = canvas(size, size), g = c.getContext('2d', { willReadFrequently: true }), k = size / Math.max(im.naturalWidth, im.naturalHeight) * v.z, w = im.naturalWidth * k, h = im.naturalHeight * k; g.imageSmoothingQuality = 'high'; if (v.round) { g.beginPath(); g.arc(size / 2, size / 2, size / 2, 0, 7); g.clip(); } g.drawImage(im, (size - w) / 2 + v.x * size, (size - h) / 2 + v.y * size, w, h); return c; }
const clear_ = c => { const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; for (let i = 3; i < d.length; i += 4) if (d[i] < 250) return true; return false; };
export function small(im, v) {
  const see = clear_(crop(im, v, 160)); let d = ''; for (const s of [320, 256, 200, 160, 128]) { const c = crop(im, v, s); for (const q of [.86, .7, .55]) { d = see ? c.toDataURL('image/webp', q) : c.toDataURL('image/jpeg', q); if (see && !d.startsWith('data:image/webp')) d = c.toDataURL('image/png'); if (d.length <= MAX - 2000) return d; } } return null;
}

// ------------------------------------------------------------------ hand my picture to the opponent, take theirs. Presence only: a piece stays up until it is confirmed
export class Swap {
  constructor(room, me, foe, pic, want, done) { Object.assign(this, { me, foe, want, done, i: 0, got: [], dead: false }); const d = mine.list.find(p => p.i === pic)?.d; this.out = d ? { h: pic, p: d.match(new RegExp(`.{1,${PIECE}}`, 'g')) } : null; if (!this.out && !want) return; this.go(room); setTimeout(() => this.close(), 60000); }
  async go(room) { try { const R = await net.room.join('x-' + room); if (this.dead) return R.leave(); this.R = R; this.send(); this.stop = R.onPeers(c => this.peers(c.peers), () => this.close()); } catch { this.close(); } }
  send() { const o = this.out; this.R?.presence({ id: this.me, ...(o && this.i < o.p.length ? { h: o.h, n: o.p.length, i: this.i, c: o.p[this.i] } : { c: null }), ok: this.got.length }).catch(() => {}); }
  async peers(list) {
    if (this.dead) return; const q = list.find(p => !p.sameTab && p.presence?.id === this.foe)?.presence; if (!q) return; let say = false; const o = this.out;
    if (o && this.i < o.p.length && q.ok === this.i + 1) { this.i++; say = true; }
    if (this.want && !this.full && q.h === this.want && Number.isInteger(q.n) && q.n > 0 && q.n <= 20 && q.i === this.got.length && typeof q.c === 'string' && q.c.length <= PIECE) { this.got.push(q.c); say = true; if (this.got.length === q.n) { this.full = true; load(this.got.join('')).then(id => { if (id === this.want && !this.dead) this.done(id); }); } }
    if (say) this.send(); if ((!o || this.i >= o.p.length) && (!this.want || this.full)) setTimeout(() => this.close(), 2500);
  }
  close() { if (this.dead) return; this.dead = true; this.stop?.(); this.R?.leave().catch(() => {}); }
}
