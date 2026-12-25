// Canvases for the cloth: jerseys, shorts, shoes. Plus the tiny fabric normal maps.
import * as THREE from 'three';
import { pattern, mix, lum, rgb, PICS } from './cat.js';

const LO = 1.0, HI = 1.7;                                      // metres covered by the top atlas
function word(g, t, x, y, size, fill, edge, arch = 0, max = 1e9) {     // tackle twill: letters on a thin contrasting border
  if (!t) return; g.save(); g.font = `${size}px Graduate, Rockwell, Georgia, serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round'; const w = [...t].map(c => g.measureText(c).width + size * .07), tot = w.reduce((a, b) => a + b, 0), sq = Math.min(1, max / tot);
  for (const pass of [0, 1, 2]) { let q = -tot / 2; [...t].forEach((c, i) => { const k = t.length > 1 ? (q + w[i] / 2) / (tot / 2) : 0; g.save(); g.translate(x + (q + w[i] / 2) * sq, y + arch * k * k); g.rotate(k * arch / size * .4); g.scale(sq, 1); if (pass === 2) { g.fillStyle = fill; g.fillText(c, 0, 0); g.strokeStyle = 'rgba(0,0,0,.18)'; g.lineWidth = Math.max(1, size * .012); g.strokeText(c, 0, 0); } else { g.strokeStyle = pass ? edge : 'rgba(0,0,0,.28)'; g.lineWidth = size * (pass ? .105 : .135); g.strokeText(c, 0, 0); } g.restore(); q += w[i]; }); }
  g.restore();
}
const zipped = new Set(['varsity', 'track', 'puffer', 'vest']);
const far = (a, b) => { const p = rgb(a), q = rgb(b); return Math.hypot((p[0] - q[0]) * .8, (p[1] - q[1]) * 1.2, (p[2] - q[2]) * .6) / 255; };
const ink = l => { const bg = l.tp === 'half' ? l.t2 : l.t1, d2 = far(l.t2, bg), d3 = far(l.t3, bg), a = d3 > .45 || d3 >= d2 ? l.t3 : l.t2, b = a === l.t3 ? l.t2 : l.t3; return [a, far(a, b) < .25 ? (lum(a) > .5 ? '#101010' : '#ffffff') : b]; };
// the player's own picture: on the chest, the whole front, the back or everywhere
// metres of cloth per unit of the atlas, measured on each garment: [across the front, across the back, up]. A round picture stays round.
const CLOTH = { jersey: [1.65, .89, .71], jerseyT: [1.65, .89, .71], tank: [1.49, .75, .68], tee: [1.73, .89, .69], long: [1.70, .86, .68], hoodie: [1.75, .94, .67], hoodieNS: [1.70, .89, .67], puffer: [1.90, 1.08, .65], vest: [1.90, 1.08, .65], varsity: [1.79, .94, .65], track: [1.79, .94, .65] };
function picture(g, im, l, at, F, B, W, H, y) {
  const k = l.ps / 100, [f, b, u] = CLOTH[l.top] || CLOTH.jersey; const put = (back, h, size, cover) => { const X = W / (back ? b : f), Y = H / u, x0 = back ? W * .4 : 0, r = (cover ? Math.max : Math.min)(size / im.width, size / im.height) * k, w = im.width * r * X, q = im.height * r * Y; g.save(); g.beginPath(); g.rect(x0, 0, W * .4, H); g.clip(); g.imageSmoothingQuality = 'high'; g.drawImage(im, (back ? B : F) + l.px / 200 * .5 * X - w / 2, y(h) - l.py / 200 * .5 * Y - q / 2, w, q); g.restore(); };
  if (at === 'all') { put(0, 1.32, .68, true); put(1, 1.32, .68, true); return; }
  const alone = l.pt === 'off'; if (at !== 'back') at === 'big' ? put(0, 1.27, .46) : put(0, alone ? 1.318 : 1.285, alone ? .33 : .28); if (at === 'back' || at === 'both') put(1, 1.32, .34);
}
export function paintTop(g, W, H, l) {                         // front 0-.4, back .4-.8, sleeves .8-1
  const m = W / 2048 * 1380, y = h => H * (1 - (h - LO) / (HI - LO)), F = W * .2, B = W * .6, sleeve = { varsity: l.t2, track: l.t1 }[l.top] || l.t1;
  for (const x of [0, W * .4]) { g.save(); g.beginPath(); g.rect(x, 0, W * .4, H); g.clip(); g.translate(x - W * .1, 0); pattern(g, W * .6, H, l.tp, [l.t1, l.t2, l.t3], W * .6 / 20); g.restore(); }
  if (['varsity', 'track'].includes(l.top)) { g.fillStyle = sleeve; g.fillRect(W * .8, 0, W * .2, H); if (l.top === 'track') { g.fillStyle = l.t2; for (const k of [.880, .900, .920]) g.fillRect(W * (k - .004), 0, W * .008, H); } } else { g.save(); g.beginPath(); g.rect(W * .8, 0, W * .2, H); g.clip(); g.translate(W * .8, 0); pattern(g, W * .2, H, l.tp === 'half' || l.tp === 'grad' ? 'uni' : l.tp, [l.t1, l.t2, l.t3], W * .6 / 20); g.restore(); }
  const [a, b] = ink(l), thin = .10;
  if (l.top === 'jersey' || l.top === 'jerseyT' || l.top === 'tank') {      // side panels
    for (const c of [0, W * .4, W * .4, W * .8]) { const s = c === 0 || (c === W * .4) ? 1 : -1; void s; }
    for (const [c, s] of [[0, 1], [W * .4, -1], [W * .4, 1], [W * .8, -1]]) { g.fillStyle = l.t2; g.beginPath(); g.moveTo(c, H); g.lineTo(c + s * .062 * m, H); g.quadraticCurveTo(c + s * .040 * m, y(1.25), c + s * .030 * m, y(1.43)); g.lineTo(c, y(1.45)); g.fill(); g.strokeStyle = l.t3; g.lineWidth = .006 * m; g.beginPath(); g.moveTo(c + s * .068 * m, H); g.quadraticCurveTo(c + s * .046 * m, y(1.25), c + s * .036 * m, y(1.43)); g.stroke(); }
  }
  const im = l.pic && PICS.get(l.pic), at = im ? l.pz : '', off = !!im && l.pt === 'off', front = im && at !== 'back', back = im && (at === 'back' || at === 'both' || at === 'all'), chest = at === 'front' || at === 'both';
  const num = (x, h, size, fill = a, edge = b) => { word(g, l.num, x, y(h), size * m, fill, edge); };
  const show = (side, t) => off && (side ? back : front) ? '' : t;
  if (l.top === 'track') { g.fillStyle = l.t2; g.fillRect(0, y(1.43), W * .8, .055 * m); g.fillStyle = l.t3; g.fillRect(0, y(1.43) + .060 * m, W * .8, .012 * m); }
  if (l.top === 'puffer' || l.top === 'vest') for (let h = 1.04; h < 1.7; h += .078) { g.fillStyle = 'rgba(0,0,0,.42)'; g.fillRect(0, y(h) - 2, W * .8, Math.max(2, .004 * m)); g.fillStyle = 'rgba(255,255,255,.07)'; g.fillRect(0, y(h) + .010 * m, W * .8, .012 * m); }
  if (zipped.has(l.top)) {
    g.fillStyle = mix(l.t1, '#000000', .45); g.fillRect(F - .011 * m, 0, .022 * m, H); if (l.top !== 'varsity') { g.fillStyle = '#b9bcc4'; g.fillRect(F - .0035 * m, 0, .007 * m, H); g.fillStyle = '#6f727a'; for (let k = 0; k < H; k += 6) g.fillRect(F - .0035 * m, k, .007 * m, 2); } else for (let h = 1.08; h < 1.62; h += .085) { g.fillStyle = l.t2; g.beginPath(); g.arc(F, y(h), .0095 * m, 0, 7); g.fill(); g.strokeStyle = 'rgba(0,0,0,.4)'; g.lineWidth = 1.5; g.stroke(); }
    if (im) picture(g, im, l, at, F, B, W, H, y); if (!front && !l.bare) word(g, show(0, l.top === 'varsity' ? l.name.slice(0, 1) || 'H' : l.num), F + .095 * m, y(1.48), (l.top === 'varsity' ? .10 : .055) * m, a, b); word(g, show(1, l.name), B, y(1.49), .068 * m, a, b, 10, .40 * m); if (show(1, 'x')) num(B, 1.33, .17);
  } else {
    if (im) picture(g, im, l, at, F, B, W, H, y); const nf = show(0, l.name), nb = show(1, l.name), kf = show(0, 'x'), kb = show(1, 'x'), low = () => num(F - .125 * m, 1.075, .055), top = chest ? 1.468 : 1.44;   // a picture sits in the middle of the chest: the name goes above, the number to the corner
    if (l.top === 'hoodie' || l.top === 'hoodieNS') { word(g, nf, F, y(top), (chest ? .050 : .088) * m, a, b, chest ? 0 : 12, .33 * m); if (kb) num(B, 1.36, .22); }
    else if (l.top === 'tee' || l.top === 'long') { word(g, nf, F, y(top), (chest ? .050 : .074) * m, a, b, chest ? 0 : 12, .30 * m); if (kf) chest ? low() : num(F, 1.33, .115); if (kb) num(B, 1.38, .23); }
    else { word(g, nf, F, y(chest ? 1.470 : 1.455), (chest ? .046 : .062) * m, a, b, chest ? 0 : 10, .285 * m); if (kf) chest ? low() : num(F, 1.335, .135); word(g, nb, B, y(1.545), .050 * m, a, b, 0, .27 * m); if (kb) num(B, 1.385, .225); }
  }
  if (!l.bare) crest(g, F + .105 * m, y(1.545), .013 * m, a); void thin;
  if (/jersey|tank/.test(l.top)) { g.fillStyle = 'rgba(0,0,0,.20)'; const w = .085 * m; g.fillRect(F + .045 * m, y(1.055), w, .040 * m); g.fillStyle = a; g.font = `${.014 * m}px Graduate, Georgia, serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('HOOP CITY', F + .045 * m + w / 2, y(1.055) + .020 * m, w * .9); }
}
export function crest(g, x, y, r, col) { g.save(); g.translate(x, y); g.fillStyle = col; g.beginPath(); g.moveTo(-r, -r * .7); g.quadraticCurveTo(-r * .7, .1 * r, 0, .1 * r); g.quadraticCurveTo(r * .7, .1 * r, r, -r * .7); g.quadraticCurveTo(r * .5, -r * .25, r * .32, -r * .25); g.lineTo(0, r * .9); g.lineTo(-r * .32, -r * .25); g.quadraticCurveTo(-r * .5, -r * .25, -r, -r * .7); g.fill(); g.restore(); }
export function paintBot(g, W, H, l) {                         // left leg 0-.5, right leg .5-1, v 0 at the hem
  const drop = { slit: .55, retro: .42, long: .65, jogger: 1.05, cargo: 1.06 }[l.bot], m = H / drop, side = 14 / 40 * .5;
  for (const x of [0, W * .5]) { g.save(); g.beginPath(); g.rect(x, 0, W * .5, H); g.clip(); if (x) { g.translate(W * 1.5, 0); g.scale(-1, 1); } g.translate(x - W * .05, 0); pattern(g, W * .6, H, l.bp, [l.b1, l.b2, l.b3], W * .6 / 14); g.restore(); }
  for (const x of [0, .5]) { g.save(); if (x) { g.translate(W * 1.5, 0); g.scale(-1, 1); } const c = (x ? 1 - side : side) * W, k = W / 2 / .62;                             // side stripes, k = px per metre round the leg
    if (l.bot === 'cargo') { for (const dx of [0]) { g.fillStyle = mix(l.b1, '#000000', .12); const y0 = H * .50; g.fillRect(c - .085 * k + dx, y0, .17 * k, .20 * m); g.strokeStyle = 'rgba(0,0,0,.45)'; g.lineWidth = 2; g.strokeRect(c - .085 * k, y0, .17 * k, .20 * m); g.fillStyle = mix(l.b1, '#000000', .2); g.fillRect(c - .09 * k, y0 - .012 * m, .18 * k, .055 * m); g.fillStyle = l.b2; g.beginPath(); g.arc(c, y0 + .028 * m, 4, 0, 7); g.fill(); } g.restore(); continue; }
    const w = l.bot === 'jogger' ? .026 : l.bot === 'retro' ? .030 : .052; g.fillStyle = l.b2; g.fillRect(c - w * k, 0, w * 2 * k, H); g.fillStyle = l.b3; for (const s of [-1, 1]) g.fillRect(c + s * (w + .008) * k - .004 * k, 0, .008 * k, H);
    if (l.bot !== 'jogger') { const f = (x ? 1 - .095 : .095) * W; crest(g, f, H - .10 * m, .020 * k, l.b2); if (l.bot === 'slit' || l.bot === 'long') word(g, l.num, f, H - .19 * m, .055 * m, l.b2, l.b1); }
    g.restore();
  }
  if (l.bot !== 'cargo' && l.bot !== 'jogger') { g.fillStyle = l.b2; g.fillRect(0, H - .020 * m, W, .020 * m); g.fillStyle = l.b3; g.fillRect(0, H - .027 * m, W, .005 * m); }
  g.fillStyle = 'rgba(0,0,0,.18)'; g.fillRect(0, 0, W, .045 * m);
}
export function paintShoe(g, W, H, l) {                        // u heel to toe, v across the foot; the top quarter is the sole
  const U = H * .75, y = v => H - v * U, white = '#f4f4f4', dk = mix(l.s1, '#000000', .35); g.fillStyle = l.s1; g.fillRect(0, 0, W, H);
  if (l.shoe !== 'boot') { g.fillStyle = 'rgba(0,0,0,.16)'; for (let i = 0; i < 90; i++) for (let j = 0; j < 40; j++) { g.beginPath(); g.arc(W * (.40 + i * .0066 + (j % 2) * .0033), y(j / 40), 1.3, 0, 7); g.fill(); } }
  for (const s of [1, -1]) { const q = v => s > 0 ? y(v) : y(1 - v), P = (pts, col, line) => { g.beginPath(); pts.forEach(([a, b], i) => i ? g.lineTo(a * W, q(b)) : g.moveTo(a * W, q(b))); g.closePath(); g.fillStyle = col; g.fill(); if (line) { g.setLineDash([5, 4]); g.strokeStyle = line; g.lineWidth = 1.6; g.stroke(); g.setLineDash([]); } };
    P([[0, 0], [.17, 0], [.13, .10], [.10, .20], [0, .22]], l.s2, dk);                                       // heel counter
    P([[.30, .22], [.36, .30], [.66, .42], [.70, .36], [.52, .20], [.40, .10], [.34, .0], [.26, 0]], l.shoe === 'runner' ? l.s1 : l.s2, dk);
    P([[.74, 0], [1, 0], [1, .5], [.93, .5], [.90, .22], [.80, .10]], l.shoe === 'high' || l.shoe === 'boot' ? l.s2 : mix(l.s1, '#000000', .12), dk);
    g.strokeStyle = l.s3 === l.s1 ? l.s2 : l.s3; g.lineWidth = H * .022; g.lineCap = 'round'; g.lineJoin = 'round'; g.beginPath(); g.moveTo(.15 * W, q(.17)); g.bezierCurveTo(.28 * W, q(.02), .38 * W, q(.07), .58 * W, q(.24)); g.moveTo(.22 * W, q(.055)); g.bezierCurveTo(.32 * W, q(.0), .44 * W, q(.05), .62 * W, q(.15)); g.stroke();
  }
  g.fillStyle = mix(l.s1, '#000000', .5); g.fillRect(.36 * W, y(.56), .34 * W, y(.44) - y(.56)); crest(g, .30 * W, y(.5), 14, l.s3);
  const S = H * .25; g.fillStyle = l.s2; g.fillRect(0, 0, W, S); g.fillStyle = mix(l.s2, lum(l.s2) > .5 ? '#000000' : '#ffffff', .16); g.fillRect(0, S * .66, W, S * .05); g.fillStyle = l.s3; g.fillRect(0, S * .16, W * .42, S * .12); g.fillStyle = mix(l.s2, '#000000', .55); g.fillRect(0, S * .86, W, S * .14); g.fillStyle = 'rgba(0,0,0,.18)'; for (let i = 0; i < 60; i++) g.fillRect(i / 60 * W, S * .74, 3, S * .12); void white;
}
// ------------------------------------------------------------------ fabric relief, tiled
export function weave(kind) {
  const N = 64, c = document.createElement('canvas'); c.width = c.height = N; const g = c.getContext('2d'), h = new Float32Array(N * N), F = {
    mesh: (x, y) => { let o = 1; for (const [a, b] of [[16, 16], [48, 48], [48, -16], [-16, 48], [80, 16], [16, 80]]) { const d = Math.hypot((x - a) * 1., (y - b) * 1.25); o = Math.min(o, Math.max(0, Math.min(1, (d - 7) / 6))); } return o; },
    knit: (x, y) => { const u = (x % 16) / 16, k = (y + (u < .5 ? u : 1 - u) * 22) % 16 / 16; return Math.sin(k * Math.PI) * (.55 + .45 * Math.abs(Math.sin(u * Math.PI * 2))); },
    twill: (x, y) => .5 + .5 * Math.sin((x + y) / N * Math.PI * 2 * 6) }[kind];
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) h[y * N + x] = F(x, y); const d = g.createImageData(N, N), k = { mesh: 2.2, knit: 1.6, twill: .9 }[kind];
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const dx = (h[y * N + (x + 1) % N] - h[y * N + (x + N - 1) % N]) * k, dy = (h[((y + 1) % N) * N + x] - h[((y + N - 1) % N) * N + x]) * k, L = Math.hypot(dx, dy, 1), i = (y * N + x) * 4; d.data[i] = 127.5 - dx / L * 127; d.data[i + 1] = 127.5 + dy / L * 127; d.data[i + 2] = 127.5 + 127 / L; d.data[i + 3] = 255; }
  g.putImageData(d, 0, 0); const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; return t;
}
