// The private gym: everything in it is painted live from the owner's choices. The pack only holds shapes and three layers of baked light.
import * as THREE from 'three';
import { RIM, ARC, SIDE, BASE, MID, clamp } from './util.js';
import { texture } from './assets.js';
import { PICS } from './cat.js';

const HEX = /^#[0-9a-f]{6}$/i, INK = '#111216';
export const WOODS = [['Érable', '#cf9f68'], ['Chêne', '#b57d49'], ['Noyer', '#744a2c'], ['Gris', '#97928c'], ['Noir', '#34302f'], ['Blanc', '#ddd5c8']];
export const WALLS = [['bloc', 'Parpaing'], ['brique', 'Brique'], ['bois', 'Bois'], ['lisse', 'Lisse']];
export const MOODS = [['jour', 'Jour'], ['soir', 'Coucher'], ['nuit', 'Nuit'], ['show', 'Show']];
export const PLACES = [['grand', 'Milieu, en grand'], ['rond', 'Rond central'], ['raq', 'Raquette']];
export const CROWDS = [['Vide', 0], ['Quelques amis', 1], ['Plein', 2]];
const BASE_ = { nm: 'Hoop City', fl: '#c49a6c', zn: '', pt: '#7f2024', bd: '#202227', ln: '#efece4', w1: '#5b5f67', w2: '#c9c4ba', wt: 'bloc', ac: '#1b1c20', pd: '#30343c', st: '#6d2226', led: 0, lc: '#ffe2bd', amb: 'jour', cr: 1, pc: '', pp: 'grand', ps: 100, pa: 100, py: 0, ro: 0, pw: '' };
export const THEMES = [
  ['Hoop City', {}],
  ['Rouge et noir', { fl: '#cf9f68', pt: '#b3131f', bd: '#17181c', ln: '#f4f1ea', w1: '#8d1119', w2: '#d9d4ca', ac: '#17181c', pd: '#17181c', st: '#b3131f', led: 1, lc: '#ff3b30', amb: 'nuit' }],
  ['Bleu royal', { fl: '#cf9f68', zn: '', pt: '#1b46a8', bd: '#122a63', w1: '#17377f', w2: '#dfe3ea', ac: '#0f1f47', pd: '#122a63', st: '#1b46a8', lc: '#3aa0ff', amb: 'jour', wt: 'bloc' }],
  ['Violet et or', { fl: '#c9975f', zn: '#e0a526', pt: '#4b2382', bd: '#4b2382', w1: '#3a1a68', w2: '#d8cfe4', ac: '#e0a526', pd: '#4b2382', st: '#e0a526', lc: '#b45cff', amb: 'nuit', wt: 'lisse' }],
  ['Forêt', { fl: '#b57d49', zn: '', pt: '#14532d', bd: '#0d3b20', w1: '#123f25', w2: '#d6cdb8', ac: '#e8dfc8', pd: '#0d3b20', st: '#b57d49', lc: '#4dff9a', amb: 'soir', wt: 'bois' }],
  ['Néon', { fl: '#34302f', zn: '#17181c', pt: '#0e0f14', bd: '#0e0f14', ln: '#25e6ff', w1: '#14151b', w2: '#20222b', ac: '#ff2fa8', pd: '#0e0f14', st: '#23252e', lc: '#ff2fa8', amb: 'show', wt: 'brique' }],
  ['Glace', { fl: '#ddd5c8', zn: '#a8d8f0', pt: '#1f6fae', bd: '#eef4f8', ln: '#ffffff', w1: '#5fa9d6', w2: '#f0f4f7', ac: '#1f6fae', pd: '#1f6fae', st: '#e8eef2', lc: '#8fe3ff', amb: 'jour', wt: 'lisse' }],
  ['Rose', { fl: '#ddd5c8', zn: '#f7b7d2', pt: '#d63a83', bd: '#d63a83', ln: '#ffffff', w1: '#d63a83', w2: '#f8e4ec', ac: '#ffffff', pd: '#d63a83', st: '#f3a6c6', lc: '#ff6fb5', amb: 'soir', wt: 'lisse' }],
  ['Vieux quartier', { fl: '#744a2c', zn: '', pt: '#8a2a1c', bd: '#3a2417', ln: '#efe2c4', w1: '#6d2f20', w2: '#a8553a', ac: '#efe2c4', pd: '#3a2417', st: '#8a5a34', lc: '#ffb45a', amb: 'soir', wt: 'brique' }],
];
export const label = s => typeof s === 'string' ? s.replace(/[^\p{L}\p{N} ._'’!&-]/gu, '').slice(0, 14) : '';
const num = (v, a, b, d) => typeof v === 'number' && isFinite(v) ? clamp(Math.round(v), a, b) : d, one = (v, L, d) => L.some(q => (Array.isArray(q) ? q[0] : q) === v) ? v : d;
export function cleanGym(o) {
  const g = { ...BASE_ }; if (!o || typeof o !== 'object') return g; for (const k of ['fl', 'zn', 'pt', 'bd', 'ln', 'w1', 'w2', 'ac', 'pd', 'st', 'lc']) if (typeof o[k] === 'string' && HEX.test(o[k])) g[k] = o[k].toLowerCase(); for (const k of ['zn', 'pt', 'bd']) if (o[k] === '') g[k] = '';
  g.nm = label(o.nm).trim() || BASE_.nm; g.wt = one(o.wt, WALLS, g.wt); g.amb = one(o.amb, MOODS, g.amb); g.pp = one(o.pp, PLACES, g.pp); for (const [k, a, b] of [['led', 0, 1], ['cr', 0, 2], ['ps', 40, 200], ['pa', 20, 100], ['py', -100, 100], ['ro', 0, 1]]) g[k] = num(o[k], a, b, g[k]); for (const k of ['pc', 'pw']) if (typeof o[k] === 'string' && /^[a-z0-9]{10}$/.test(o[k])) g[k] = o[k]; return g;
}
// ------------------------------------------------------------------ light: three baked layers mixed into one map
const MOOD = {                                                 // lamps, windows, strips, light on the players, colour of the glass (top, bottom, strength)
  jour: { l: [.62, .61, .58], w: [1.12, 1.13, 1.12], s: .55, k: .95, g: ['#d6e4ee', '#f7f8f4', 2.0] }, soir: { l: [.80, .72, .60], w: [1.35, .66, .34], s: .9, k: .95, g: ['#5a4a8c', '#ff9a4d', 1.7] },
  nuit: { l: [.96, .93, .87], w: [.03, .05, .11], s: 1, k: 1.05, g: ['#050a1c', '#1c2f5c', .8] }, show: { l: [.19, .20, .26], w: [.05, .03, .12], s: 2.1, k: 1.15, g: ['#080412', '#1c0f38', .6] },
};
const GAIN = 1.5, TOP = 3.2; let DEC = null, ENC = null;
function tables() { if (DEC) return; DEC = new Float32Array(256); for (let i = 0; i < 256; i++) { const c = i / 255; DEC[i] = c <= .04045 ? c / 12.92 : ((c + .055) / 1.055) ** 2.4; } ENC = new Uint8ClampedArray(4097); for (let i = 0; i < 4097; i++) { const c = i / 4096; ENC[i] = Math.round((c <= .0031308 ? c * 12.92 : 1.055 * c ** (1 / 2.4) - .055) * 255); } }
class Mix {                                                    // out = sum of layer x colour, stored like a picture
  constructor(imgs, tops) { tables(); const im = imgs[0]; this.w = im.width; this.h = im.height; this.tops = tops; this.px = imgs.map(i => { const c = document.createElement('canvas'); c.width = this.w; c.height = this.h; const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(i, 0, 0); return g.getImageData(0, 0, this.w, this.h).data; }); this.c = document.createElement('canvas'); this.c.width = this.w; this.c.height = this.h; this.g = this.c.getContext('2d'); this.o = this.g.createImageData(this.w, this.h); this.t = texture(this.c); this.t.generateMipmaps = true; }
  set(cols) { const { px, tops, o } = this, n = px[0].length, d = o.data, W = cols.map((c, k) => c.map(v => { const t = new Float32Array(256), m = v * GAIN * tops[k] / TOP * 4096; for (let i = 0; i < 256; i++) t[i] = DEC[i] * m; return t; })), [a, b, c] = px, [A, B, C] = W; for (let i = 0; i < n; i += 4) { for (let j = 0; j < 3; j++) { const v = A[j][a[i + j]] + B[j][b[i + j]] + C[j][c[i + j]]; d[i + j] = ENC[v > 4096 ? 4096 : v | 0]; } d[i + 3] = 255; } this.g.putImageData(o, 0, 0); this.t.needsUpdate = true; }
}
// ------------------------------------------------------------------ small pictures: walls, seats, sign, score
const rand = s => () => (s = (s * 16807) % 2147483647) / 2147483647, cv = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; };
const lin = h => new THREE.Color(h), dark = h => { const c = new THREE.Color(h); return .2126 * c.r + .7152 * c.g + .0722 * c.b < .22; };
function specks(g, S, R, n, a) { for (let i = 0; i < n; i++) { g.fillStyle = `rgba(${R() < .55 ? '0,0,0' : '255,255,255'},${R() * a})`; const q = 1 + R() * 26; g.fillRect(R() * S, R() * S, q, 1 + R() * 3); } }
function tile(kind) {                                          // two metres of wall, near white: the colour comes from the material
  const S = 512, [c, g] = cv(S, S), R = rand(9), k = S / 2; g.fillStyle = '#e9e9e9'; g.fillRect(0, 0, S, S);
  const wall = (w, h, j, v) => { const nx = Math.round(2 / w), ny = Math.round(2 / h), W = S / nx, H = S / ny; g.fillStyle = kind === 'brique' ? '#b9b3ab' : '#c9c9c9'; g.fillRect(0, 0, S, S); for (let y = 0; y < ny; y++) for (let x = -1; x <= nx; x++) { const o = (y % 2) * W / 2, t = 255 * (1 - v + R() * v); g.fillStyle = `rgb(${t | 0},${t | 0},${t | 0})`; g.fillRect(x * W + o + j, y * H + j, W - 2 * j, H - 2 * j); g.fillStyle = 'rgba(255,255,255,.28)'; g.fillRect(x * W + o + j, y * H + j, W - 2 * j, 1.5); g.fillStyle = 'rgba(0,0,0,.16)'; g.fillRect(x * W + o + j, (y + 1) * H - j - 1.5, W - 2 * j, 1.5); } };
  if (kind === 'bloc') wall(.4, .2, 1.6, .10); else if (kind === 'brique') wall(.222, .0741, 1.7, .34); else if (kind === 'bois') { for (let i = 0; i < 14; i++) { const t = 205 + R() * 50 | 0; g.fillStyle = `rgb(${t},${t},${t})`; g.fillRect(i * S / 14, 0, S / 14, S); for (let j = 0; j < 9; j++) { g.fillStyle = `rgba(0,0,0,${R() * .10})`; g.fillRect((i + R()) * S / 14, 0, .8 + R() * 1.6, S); } g.fillStyle = 'rgba(0,0,0,.42)'; g.fillRect(i * S / 14, 0, 2, S); } } specks(g, S, R, kind === 'lisse' ? 500 : 900, .05);
  const t = texture(c, true); t.repeat.set(.5, .5); return t;
}
function ribs() { const [c, g] = cv(256, 256); for (let x = 0; x < 256; x++) { const v = 205 + 42 * Math.sin(x / 256 * Math.PI * 2 * 5) | 0; g.fillStyle = `rgb(${v},${v},${v})`; g.fillRect(x, 0, 1, 256); } const t = texture(c, true); return t; }
function planks() { const [c, g] = cv(256, 256), R = rand(4); g.fillStyle = '#efefef'; g.fillRect(0, 0, 256, 256); for (let i = 0; i < 260; i++) { g.fillStyle = `rgba(0,0,0,${R() * .09})`; g.fillRect(0, R() * 256, 256, .6 + R() * 1.6); g.fillRect(R() * 256, 0, .6 + R() * 1.6, 256); } return texture(c, true); }
function fit(g, im, x, y, w, h, round) { const k = Math.min(w / im.width, h / im.height), a = im.width * k, b = im.height * k; g.save(); if (round) { g.beginPath(); g.arc(x + w / 2, y + h / 2, Math.min(a, b) / 2, 0, 7); g.clip(); } g.drawImage(im, x + (w - a) / 2, y + (h - b) / 2, a, b); g.restore(); }
const face = (g, t, w, px, font = '"Barlow Condensed"') => { do { g.font = `800 ${px}px ${font}, sans-serif`; px -= 4; } while (g.measureText(t).width > w && px > 12); };
function sign(g, W, H, o) {                                    // the big panel behind the hoop
  const im = o.pw && PICS.get(o.pw), ink = dark(o.w1) ? '#ffffff' : INK; g.fillStyle = o.w1; g.fillRect(0, 0, W, H); g.fillStyle = o.ac; g.fillRect(0, 0, W, H * .06); g.fillRect(0, H * .94, W, H * .06); const p = im ? H * .82 : 0; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = ink; const t = o.nm.toUpperCase(); try { g.letterSpacing = `${H * .02}px`; } catch { /* normal spacing */ } face(g, t, W - p * 2 - W * .10, H * .58); g.fillText(t, W / 2, H * .46); g.globalAlpha = .82; g.font = `${H * .105}px Graduate, serif`; try { g.letterSpacing = `${H * .03}px`; } catch { /* normal spacing */ } g.fillText('GYMNASE PRIVÉ   1 V 1', W / 2, H * .80); try { g.letterSpacing = '0px'; } catch { /* idem */ } g.globalAlpha = 1; if (im) for (const x of [H * .10, W - p - H * .10]) fit(g, im, x, H * .09, p, p);
}
function banner(g, W, H, o) { const im = o.pw && PICS.get(o.pw); g.fillStyle = o.pt || o.w1; g.fillRect(0, 0, W, H); g.fillStyle = o.ac; g.fillRect(0, 0, W, 16); g.fillRect(0, H - 16, W, 16); const c = o.pt || o.w1; g.fillStyle = dark(c) ? '#fff' : INK; g.textAlign = 'center'; g.textBaseline = 'middle'; if (im) fit(g, im, W * .1, H * .14, W * .8, W * .8); else { g.strokeStyle = g.fillStyle; g.lineWidth = 9; g.beginPath(); const x = W / 2, y = H * .40, r = W * .33; g.arc(x, y, r, 0, 7); g.moveTo(x - r, y); g.lineTo(x + r, y); g.moveTo(x, y - r); g.lineTo(x, y + r); g.stroke(); g.save(); g.beginPath(); g.arc(x, y, r, 0, 7); g.clip(); for (const s of [-1, 1]) { g.beginPath(); g.arc(x + s * r * 1.45, y, r * 1.05, 0, 7); g.stroke(); } g.restore(); } face(g, o.nm.toUpperCase(), W * .86, 44); g.fillText(o.nm.toUpperCase(), W / 2, H * .82); }
// ------------------------------------------------------------------ the floor
export const AREA = { x: -12.5, z: -10, s: 25 };
export function paintGym(g, S, o = BASE_) {
  const k = S / AREA.s, X = x => (x - AREA.x) * k, Z = z => (z - AREA.z) * k, R = rand(31); g.save(); g.fillStyle = o.fl; g.fillRect(0, 0, S, S);
  const n = 300, bw = S / n; for (let i = 0; i < n; i++) { let y = -R() * 1.6 * k; const base = R(); while (y < S) { const l = (.55 + R() * 1.7) * k, t = R(); g.fillStyle = t < .5 ? `rgba(60,28,8,${(.5 - t) * .34 + base * .03})` : `rgba(255,232,196,${(t - .5) * .30})`; g.fillRect(i * bw, y, bw + .6, l); g.fillStyle = 'rgba(30,14,4,.30)'; g.fillRect(i * bw, y, bw, Math.max(1, .004 * k)); y += l; } g.fillStyle = 'rgba(30,14,4,.24)'; g.fillRect(i * bw, 0, Math.max(.7, .0035 * k), S); }
  for (let i = 0; i < 2600; i++) { g.fillStyle = `rgba(48,22,6,${R() * .07})`; g.fillRect(R() * S, R() * S, .8 + R() * 1.4, (.2 + R() * 1.1) * k); }
  const lw = .05 * k, stain = c => { g.fillStyle = c; g.globalAlpha = .84; }, box = (x0, z0, x1, z1) => g.fillRect(X(x0), Z(z0), (x1 - x0) * k, (z1 - z0) * k), line = (...p) => { g.beginPath(); p.forEach(([x, z], i) => g[i ? 'lineTo' : 'moveTo'](X(x), Z(z))); g.stroke(); }, arc = (x, z, r, a, b, ccw) => { g.beginPath(); g.arc(X(x), Z(z), r * k, a, b, ccw); g.stroke(); };
  if (o.bd) { stain(o.bd); box(-8.9, -8.35, 8.9, BASE); box(-8.9, BASE, -7.5, 16); box(7.5, BASE, 8.9, 16); }
  const A = Math.acos(SIDE / ARC), dz = Math.sqrt(ARC * ARC - SIDE * SIDE), ft = BASE + 5.8, three = () => { g.beginPath(); g.moveTo(X(-SIDE), Z(BASE)); g.lineTo(X(-SIDE), Z(RIM.z + dz)); g.arc(X(0), Z(RIM.z), ARC * k, Math.PI - A, A, true); g.lineTo(X(SIDE), Z(BASE)); };
  const half = () => {
    if (o.zn) { stain(o.zn); three(); g.closePath(); g.fill(); } if (o.pt) { stain(o.pt); box(-2.45, BASE, 2.45, ft); g.beginPath(); g.arc(X(0), Z(ft), 1.8 * k, 0, Math.PI); g.fill(); } g.globalAlpha = 1;
    g.strokeStyle = o.ln; g.lineWidth = lw; three(); g.stroke(); line([-2.45, BASE], [-2.45, ft], [2.45, ft], [2.45, BASE]); arc(0, ft, 1.8, 0, Math.PI); g.setLineDash([.34 * k, .27 * k]); arc(0, ft, 1.8, Math.PI, 2 * Math.PI); g.setLineDash([]); arc(0, RIM.z, 1.25, 0, Math.PI); line([-1.25, RIM.z], [-1.25, RIM.z - .38]); line([1.25, RIM.z], [1.25, RIM.z - .38]); g.fillStyle = o.ln; for (const s of [-1, 1]) for (const [z, w] of [[1.75, .05], [2.15, .3], [3.3, .05], [4.15, .05]]) box(s > 0 ? 2.45 : -2.62, BASE + z, s > 0 ? 2.62 : -2.45, BASE + z + w);
  };
  half(); g.save(); g.translate(0, 2 * Z(MID)); g.scale(1, -1); half(); g.restore();
  if (o.pt) { stain(o.pt); g.beginPath(); g.arc(X(0), Z(MID), 1.8 * k, 0, 7); g.fill(); g.globalAlpha = 1; } g.strokeStyle = o.ln; g.lineWidth = lw; line([-7.5, 16], [-7.5, BASE], [7.5, BASE], [7.5, 16]); line([-7.5, MID], [7.5, MID]); arc(0, MID, 1.8, 0, 7);
  // the picture, upright for the camera, printed on the wood like a club's logo
  const im = o.pc && PICS.get(o.pc), P = { grand: [1.95, 5.0], rond: [MID, 3.4], raq: [-3.0, 3.6] }[o.pp], w = P[1] * o.ps / 100, z = P[0] + o.py / 100 * 3;
  if (im) { g.globalAlpha = o.pa / 100 * .96; g.imageSmoothingQuality = 'high'; fit(g, im, X(-w / 2), Z(z - w / 2), w * k, w * k, o.ro); g.globalAlpha = 1; } else { const r = 1.42 * k, x = X(0), y = Z(MID), c = o.pt || o.bd || o.fl; g.strokeStyle = g.fillStyle = dark(c) ? '#ffffff' : INK; g.lineWidth = .06 * k; g.beginPath(); g.arc(x, y, r, 0, 7); g.moveTo(x - r, y); g.lineTo(x + r, y); g.moveTo(x, y - r); g.lineTo(x, y + r); g.stroke(); g.save(); g.beginPath(); g.arc(x, y, r, 0, 7); g.clip(); for (const s of [-1, 1]) { g.beginPath(); g.arc(x + s * r * 1.45, y, r * 1.05, 0, 7); g.stroke(); } g.restore(); }
  g.fillStyle = dark(o.bd || o.fl) ? '#f4f1ea' : INK; g.globalAlpha = .95; g.textAlign = 'center'; g.textBaseline = 'middle'; try { g.letterSpacing = `${.2 * k}px`; } catch { /* normal spacing */ } g.font = `${.92 * k}px Graduate, serif`; g.fillText(o.nm.toUpperCase(), X(.1), Z(-7.52)); try { g.letterSpacing = '0px'; } catch { /* idem */ } g.globalAlpha = 1;
  for (let i = 0; i < 240; i++) { const a = R() * 6.28, r = R() ** .7 * 7, q = R() * 6.28; g.strokeStyle = `rgba(20,12,8,${.02 + R() * .06})`; g.lineWidth = (.006 + R() * .02) * k; g.beginPath(); g.arc(X(Math.sin(a) * r), Z(RIM.z + Math.abs(Math.cos(a)) * r), (.1 + R() * .5) * k, q, q + .4 + R() * .5); g.stroke(); } g.restore();
}
// ------------------------------------------------------------------ the hall
export class Hall {
  constructor(A, P, opt) {
    this.A = A; this.P = P; this.o = cleanGym(opt); const M = (c, map) => new THREE.MeshBasicMaterial({ color: c, map: map || null }), T = this.tops = P.tops; this.mix = new Mix([P.img.lamps, P.img.win, P.img.led], ['lamps', 'win', 'led'].map(k => T[k].near)); this.mixF = new Mix([P.img.lampsF, P.img.winF, P.img.ledF], ['lamps', 'win', 'led'].map(k => T[k].floor)); const wood = planks(); const pic = (w, h) => { const [c, g] = cv(w, h), t = texture(c); return { c, g, t }; };
    this.sign = pic(1400, 400); this.flag = pic(230, 400); this.disp = pic(720, 380); this.pane = pic(16, 128); const m = this.m = { wall: M('#fff'), wain: M('#fff'), stripe: M('#fff'), deck: M('#c9ccd0', ribs()), pad: M('#fff'), seat: M('#fff', wood), riser: M('#26272c'), steel: M('#4a4d54'), duct: M('#c2c5c9'), door: M('#5d636d'), mural: M('#fff', this.sign.t), screen: M('#fff', this.disp.t), flag: M('#fff', this.flag.t), frame: M('#18191d'), glass: M('#fff', this.pane.t), wood: M('#c8935a', wood), ball: M('#c4602a'), rail: M('#a4a8ae'), exit: M('#fff') };
    for (const k in m) if (!['glass', 'exit', 'screen'].includes(k)) { m[k].lightMap = this.mix.t; m[k].lightMapIntensity = TOP * Math.PI; } m.exit.color.setRGB(.1, 2.2, .7);
    const geo = h => { const b = P.buf, g = new THREE.BufferGeometry(), U = new Uint16Array(b, h.l[0], h.l[1]); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(b, h.p[0], h.p[1]), 3)); g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(b, h.u[0], h.u[1]), 2)); g.setAttribute('uv1', new THREE.BufferAttribute(U, 2, true)); g.setIndex(new THREE.BufferAttribute(h.n > 65535 ? new Uint32Array(b, h.i[0], h.i[1]) : new Uint16Array(b, h.i[0], h.i[1]), 1)); h.g.forEach(([, s, n], i) => g.addGroup(s, n, i)); return g; }, add = (g, mat, to) => { const o = new THREE.Mesh(g, mat); o.matrixAutoUpdate = false; to.add(o); return o; };
    this.mix.t.channel = 1; A.near = add(geo(P.geo.near), P.geo.near.g.map(q => m[q[0]]), A.g); A.roof = new THREE.Group(); A.g.add(A.roof); add(geo(P.geo.roof), P.geo.roof.g.map(q => m[q[0]]), A.roof); const flat = (h, mat, to) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(P.buf, h.p[0], h.p[1]), 3)); return add(g, mat, to); };
    A.lamps = flat(P.geo.lamps, new THREE.MeshBasicMaterial({ color: '#fff', side: THREE.DoubleSide, fog: false }), A.roof); this.led = flat(P.geo.led, new THREE.MeshBasicMaterial({ color: '#fff', side: THREE.DoubleSide, fog: false }), A.g); this.walls = {};
  }
  /** what the lights, the hoop and the crowd need is on the arena; called again whenever the owner changes something */
  apply(o, first) {
    const was = first ? {} : this.o, A = this.A; this.o = o = cleanGym(o); const { m } = this, ch = (...k) => k.some(q => was[q] !== o[q]), im = [PICS.has(o.pc), PICS.has(o.pw)], pics = !first && (im[0] !== this.im?.[0] || im[1] !== this.im?.[1]); this.im = im;
    if (ch('wt')) { const t = this.walls[o.wt] ??= tile(o.wt); for (const k of ['wall', 'wain', 'stripe']) { m[k].map = k === 'stripe' ? null : t; m[k].needsUpdate = true; } }
    m.wall.color.set(o.w2); m.wain.color.set(o.w1); m.stripe.color.set(o.ac); m.pad.color.set(o.pd); m.seat.color.set(o.st);
    if (ch('nm', 'w1', 'ac', 'pw') || pics) { sign(this.sign.g, 1400, 400, o); this.sign.t.needsUpdate = true; } if (ch('nm', 'w1', 'ac', 'pt', 'pw') || pics) { banner(this.flag.g, 230, 400, o); this.flag.t.needsUpdate = true; } this.sig = '';
    if (!first && (ch('nm', 'fl', 'zn', 'pt', 'bd', 'ln', 'pc', 'pp', 'ps', 'pa', 'py', 'ro') || pics)) A.floor.material.map.redraw(o);
    const Q = MOOD[o.amb], L = lin(o.lc), s = o.led ? Q.s * 4.2 : 0, led = [L.r * s, L.g * s, L.b * s]; let relit = false;
    if (ch('amb', 'led', 'lc')) { relit = true; this.mix.set([Q.l, Q.w, led]); this.mixF.set([Q.l.map(v => v * .55), Q.w, led]); A.lamps.material.color.setRGB(...Q.l).multiplyScalar(9); this.led.material.color.setRGB(led[0] * 1.2 + .02, led[1] * 1.2 + .02, led[2] * 1.2 + .02); const g = this.pane.g, G = g.createLinearGradient(0, 0, 0, 128); G.addColorStop(0, Q.g[0]); G.addColorStop(1, Q.g[1]); g.fillStyle = G; g.fillRect(0, 0, 16, 128); this.pane.t.needsUpdate = true; m.glass.color.setScalar(Q.g[2]); if (A.keys) A.keys.forEach((l, i) => { l.color.setRGB(...Q.l).multiplyScalar(1 / Math.max(...Q.l)); l.intensity = this.beam(i) * Q.k * (o.amb === 'show' ? 1 : Math.max(...Q.l)); }); }
    if (ch('pd') && A.padM) A.padM.color.set(o.pd); if (ch('ac') && A.redM) A.redM.color.set(o.ac); if (ch('nm')) A.title?.(o.nm.toUpperCase()); if (A.crowd) A.crowd.m.geometry.instanceCount = Math.round(this.P.seats.length * [0, .16, 1][o.cr]); return relit;
  }
  get top() { return TOP * Math.PI; }
  /** what a player's shoes see: the wood under the lamps */
  bounce() { const Q = MOOD[this.o.amb], c = lin(this.o.fl), T = this.tops; return c.setRGB(...['r', 'g', 'b'].map((k, i) => c[k] * GAIN * (Q.l[i] * T.lamps.mean + Q.w[i] * T.win.mean))); }
  dispose() { for (const t of [this.mix.t, this.mixF.t, ...Object.values(this.walls)]) t.dispose(); }
  beam(i) { return this.tops.lamps.mean * GAIN * Math.PI * (i ? 50 : 56); }
  score(a, b, t, me, foe) { const s = [a, b, t, me, foe].join('|'); if (s === this.sig) return; this.sig = s; const { g, t: T } = this.disp; g.fillStyle = '#08090c'; g.fillRect(0, 0, 720, 380); g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#f2ead8'; face(g, t, 300, 150); g.fillText(t, 360, 92); g.fillStyle = '#e8b04a'; g.font = '800 190px "Barlow Condensed", sans-serif'; g.fillText(a, 150, 262); g.fillText(b, 570, 262); g.fillStyle = '#e9ebf0'; face(g, me, 250, 52); g.fillText(me, 150, 356); face(g, foe, 250, 52); g.fillText(foe, 570, 356); g.fillStyle = '#3a3f4c'; g.fillRect(357, 190, 6, 130); T.needsUpdate = true; }
}
