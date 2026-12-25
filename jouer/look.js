// The player's body: merges skin, clothes, hair and accessories into one skinned mesh.
import * as THREE from 'three';
import { clean, mix, lum, PICS } from './cat.js';
import { paintTop, paintBot, paintShoe } from './paint.js';
import { Q, TIME, fxMat, skinMat, clothMat, miscMat, metal, shoeMat, strandMat, furMat, cardMat, eyeMat } from './shade.js';
import { texture } from './assets.js';
import { fluff, beards, shafts, hat as santaHat, belt, buckle, sm } from './santa.js';
import { SPECIAL, wrapShape, coat, bullHead, tail, tear, Ribbon, flames } from './special.js';
export * from './cat.js'; export { Q, TIME };

let P, dec, TEX, HC; const packs = {}, lazy = {};
const TOPS = { jersey: { m: ['jersey'] }, jerseyT: { m: ['jersey', 'under'] }, tank: { m: ['tank'] }, tee: { m: ['tee'] }, long: { m: ['long'] }, hoodie: { m: ['hoodie'] }, hoodieNS: { m: ['hoodieNS'] }, varsity: { m: ['jacket'] }, track: { m: ['jacket'] }, puffer: { m: ['puffer'] }, vest: { m: ['puffer'], cut: 1 } };
const BOTS_ = { slit: 'slit', retro: 'retro', long: 'longs', jogger: 'jogger', cargo: 'cargo' }, BIT = ['jersey', 'tank', 'tee', 'long', 'hoodie', 'hoodieNS', 'jacket', 'puffer', 'slit', 'retro', 'longs', 'jogger', 'cargo'], SLEEVED = new Set(['long', 'hoodie', 'varsity', 'track', 'puffer']), COVER = new Set(['cap', 'capback', 'beanie', 'durag', 'bucket']);
const SHOE = { high: .128, low: .094, runner: .090, boot: .168, slide: -1 }, SOCK = { none: -1, low: .112, crew: .262, high: .432 };
export const need = id => id === 'mascot' || id === 'frost' ? 'mascot' : null, has = id => !need(id) || !!packs[need(id)];
export async function ensure(id, fetchPack) { const f = need(id); if (!f || packs[f]) return; lazy[f] ??= fetchPack(f).then(p => { packs[f] = p; }, e => { delete lazy[f]; throw e; }); return lazy[f]; }

export function setup(pack) {
  P = pack; const B = P.buf, lo = P.lo, hi = P.hi, arr = (T, [o, n]) => new T(B, o, n); dec = {};
  for (const [name, L] of Object.entries(P.meshes)) dec[name] = L.map(e => {
    const q = arr(Uint16Array, e.p), n = q.length / 3, pos = new Float32Array(n * 3), nm = arr(Int8Array, e.n), nor = new Float32Array(n * 3), uq = arr(Uint16Array, e.u), uv = new Float32Array(n * 2); for (let i = 0; i < n * 3; i++) { const a = i % 3; pos[i] = lo[a] + q[i] / 65535 * (hi[a] - lo[a]); nor[i] = nm[i] / 127; } for (let i = 0; i < n * 2; i++) uv[i] = (uq[i] / 65535 - .5) * 4;
    const d = { n, slot: e.slot, pos, nor, uv, ix: arr(Uint16Array, e.i), a: arr(Uint8Array, e.a), o: arr(Uint8Array, e.o), j: arr(Uint8Array, e.j), w: arr(Uint8Array, e.w) }; if (e.g) { const g = arr(Int16Array, e.g); d.g = Float32Array.from(g, v => v / 32767 * .16); } if (e.near) d.near = arr(Uint16Array, e.near); if (e.b) d.b = arr(Uint8Array, e.b); if (e.v) d.v = arr(Uint16Array, e.v); if (e.h) d.h = arr(Uint8Array, e.h); if (e.mi) d.mi = arr(Uint16Array, e.mi); return d; });
  P.mo = {}; for (const k in P.morph) P.mo[k] = Float32Array.from(arr(Int16Array, P.morph[k]), v => v / 32767 * .04);
  TEX = {}; for (const k of ['dark', 'light']) { TEX[k] = texture(P.img[k]); TEX[k].flipY = true; TEX[k].anisotropy = 4; } TEX.cards = texture(P.img.cards); TEX.cards.anisotropy = 4;
  eyeball(P.eye);
}
let EYES; function eyeball({ c, r }) {
  const g = new THREE.SphereGeometry(r, 22, 16), p = g.attributes.position.array, n = g.attributes.normal.array, N = p.length / 3, d = { n: N * 2, slot: 'eye', pos: new Float32Array(N * 6), nor: new Float32Array(N * 6), uv: new Float32Array(N * 4), ix: new Uint16Array(g.index.count * 2), a: new Uint8Array(N * 8), o: new Uint8Array(N * 2).fill(200), j: new Uint8Array(N * 8), w: new Uint8Array(N * 8) };
  for (const s of [0, 1]) for (let i = 0; i < N; i++) { const o = (s * N + i) * 3; d.pos[o] = p[i * 3] + (s ? -c[0] : c[0]); d.pos[o + 1] = p[i * 3 + 1] + c[1]; d.pos[o + 2] = p[i * 3 + 2] + c[2]; d.nor.set(n.subarray(i * 3, i * 3 + 3), o); d.j[(s * N + i) * 4] = 5; d.w[(s * N + i) * 4] = 255; } const ix = g.index.array; for (let i = 0; i < ix.length; i++) { d.ix[i] = ix[i]; d.ix[ix.length + i] = ix[i] + N; } EYES = d;
}
const lin = h => new THREE.Color(h), SKIN = { dark: [90, 56, 38], light: [229, 178, 145] };
const gold = '#d9a13a';

export class Body {
  constructor(sc = 1) {
    this.root = new THREE.Group(); this.bones = P.bones.map(b => { const o = new THREE.Bone(); o.name = b.n; return o; }); this.bone = {}; this.rest = P.bones.map(b => b.h);
    P.bones.forEach((b, i) => { const o = this.bones[i], p = b.p < 0 ? [0, 0, 0] : P.bones[b.p].h; o.position.set(b.h[0] - p[0], b.h[1] - p[1], b.h[2] - p[2]); (b.p < 0 ? this.root : this.bones[b.p]).add(o); this.bone[b.n] = o; });
    const inv = P.bones.map(b => new THREE.Matrix4().makeTranslation(-b.h[0], -b.h[1], -b.h[2])), k = (Q.high ? 1 : .5) * sc, cv = (w, h) => { const c = document.createElement('canvas'); c.width = w * k; c.height = h * k; const t = texture(c); t.flipY = true; t.anisotropy = 8; return { g: c.getContext('2d', { willReadFrequently: true }), t, w: w * k, h: h * k }; };
    this.tex = { top: cv(2048, 1024), bot: cv(1024, 512), shoe: cv(1024, 512) }; this.drawn = {}; const M = this.mats = { skin: skinMat(), fx: fxMat(), top: clothMat(this.tex.top.t), bot: clothMat(this.tex.bot.t), misc: metal(miscMat()), shoe: shoeMat(this.tex.shoe.t), strand: strandMat.fix(strandMat()), fur: furMat(), card: cardMat(TEX.cards), brow: cardMat(TEX.cards, true), eye: eyeMat(P.eye.c, P.eye.r) };
    M.glow = new THREE.MeshBasicMaterial({ color: '#fff', fog: false }); M.glass = new THREE.MeshPhysicalMaterial({ color: '#050507', roughness: .06, metalness: .2, transparent: true, opacity: .86, side: THREE.DoubleSide }); M.clear = new THREE.MeshPhysicalMaterial({ color: '#e8f4fa', roughness: .04, transparent: true, opacity: .16, side: THREE.DoubleSide, depthWrite: false });
    this.geo = new THREE.BufferGeometry(); this.mesh = new THREE.SkinnedMesh(this.geo, []); this.mesh.castShadow = this.mesh.receiveShadow = true; this.mesh.frustumCulled = false; this.root.add(this.mesh); this.root.updateMatrixWorld(true); this.mesh.bind(new THREE.Skeleton(this.bones, inv), new THREE.Matrix4());
    this.blink = 0; this.next = 2; this.sw = new THREE.Vector3(); this.sv = new THREE.Vector3(); this.gaze = new THREE.Vector2(); this.sweat = .2;
  }
  // size, arm length and girth from the build
  fit(k, arm, fat) { this.root.scale.setScalar(k); for (const s of ['l', 'r']) for (const n of ['lowerarm_', 'hand_']) { const i = P.bones.findIndex(b => b.n === n + s), p = P.bones[P.bones[i].p].h, h = P.bones[i].h; this.bones[i].position.set(h[0] - p[0], h[1] - p[1], h[2] - p[2]).multiplyScalar(arm); } for (const m of Object.values(this.mats)) if (m.userData.u?.uFat) m.userData.u.uFat.value = fat; }
  // cosmetic life: eyelids, eyes, cloth lagging behind the body. acc = acceleration in the body's own axes
  live(dt, acc, vel) {
    this.next -= dt; if (this.next < 0) { this.blink = 1; this.next = 1.6 + Math.random() * 4; } this.blink = Math.max(0, this.blink - dt * 6.5); const b = Math.sin(Math.min(1, this.blink) * Math.PI);
    if (dt > 0) { const k = 130, c = 13, h = Math.min(dt, .033); for (const a of ['x', 'y', 'z']) { const f = -k * this.sw[a] - c * this.sv[a] - acc[a] * .75 - vel[a] * 1.6; this.sv[a] += f * h; this.sw[a] = Math.max(-.075, Math.min(.075, this.sw[a] + this.sv[a] * h)); } }
    for (const m of Object.values(this.mats)) { const u = m.userData.u; if (!u) continue; u.uLid.value = (.16 + b * .84); u.uSway.value.copy(this.sw); } this.mats.eye.userData.u.uGaze.value.set(this.gaze.x, this.gaze.y - .13); this.mats.skin.userData.u.uSweat.value = this.sweat; if (this.rib?.length) for (const r of this.rib) r.tick(dt, acc, vel, this.root); if (this.fire) { const f = this.fire.material.uniforms; f.t.value += dt; f.lean.value.set(this.sw.x * -9, this.sw.z * -9); }
  }
  extras(X, id) {                                              // what moves by itself on the mummies
    if (this.exId === id) return; this.exId = id; for (const r of this.rib || []) { r.m.removeFromParent(); r.g.dispose(); } this.rib = []; this.fire?.removeFromParent(); this.fire = null; if (!X) return;
    const add = (b, off, len, w) => { const i = P.bones.findIndex(q => q.n === b), r = new Ribbon(this.bones[i], this.rest[i], off, len, w, X.ca); this.rib.push(r); this.root.add(r.m); }; if (X.wrap === 1) { add('hand_r', [-.575, 1.205, .245], .19, .020); add('hand_r', [-.56, 1.215, .235], .12, .016); add('foot_l', [.262, .165, .005], .13, .016); add('foot_r', [-.262, .165, .005], .11, .016); add('lowerarm_l', [.425, 1.36, .0], .13, .018); add('head', [-.02, 1.90, -.075], .20, .020); }
    this.fire = flames(P.eye, this.rest[5], X.fire); this.bone.head.add(this.fire);
  }
  paint(k, sig, fn) { if (this.drawn[k] === sig) return; this.drawn[k] = sig; const t = this.tex[k]; t.g.setTransform(1, 0, 0, 1, 0, 0); t.g.clearRect(0, 0, t.w, t.h); fn(t.g, t.w, t.h); t.t.needsUpdate = true; }
  wear(l0) {
    const X = SPECIAL[l0.skin] && has(l0.skin) ? SPECIAL[l0.skin] : null, bull = X?.wrap === 2, noel = X?.wrap === 3, elem = X?.wrap === 4, odd = X && !noel, l = this.look = X ? { ...l0, ...X.look, ca: X.ca, pic: '' } : l0, G = {}, put = (key, d, o = {}) => { (G[key] ??= []).push([d, o]); }, T = TOPS[l.top], M = this.mats, sig = (...k) => k.map(x => l[x]).join() + (X?.wrap === 1);
    // --- face
    const S = dec.skin[0], face = P.mo['f_' + l.eyes], mou = P.mo['m_' + l.mouth], ang = l.brow === 'angry' ? P.mo.b_angry : null, lid = P.mo.lid, pos = S.pos.slice(), nor = S.nor.slice(), lids = new Float32Array(S.n * 3), D = new Float32Array(S.n * 3); S.mi.forEach((v, i) => { for (let a = 0; a < 3; a++) { const x = face[i * 3 + a] + mou[i * 3 + a] + (ang ? ang[i * 3 + a] : 0); D[v * 3 + a] = x; pos[v * 3 + a] += x; lids[v * 3 + a] = lid[i * 3 + a]; } });
    const fix = X?.wrap === 1 && wrapShape(S, pos, nor); renormal(S, pos, nor); if (fix) fix(); const slide = l.shoe === 'slide', lift = (p, n) => { for (let i = 0; i < n; i++) { const y = p[i * 3 + 1]; if (y < .11) p[i * 3 + 1] = y + .021 * (1 - sstep(.02, .11, y)); } }; if (slide) lift(pos, S.n);
    const bits = [BIT.indexOf(T.cut ? 'hoodieNS' : T.m[0]), BIT.indexOf(BOTS_[l.bot])], sh = SHOE[l.shoe], hid = new Uint8Array(S.n); if (l.top === 'jerseyT') bits.push(BIT.indexOf('jersey')); for (let i = 0; i < S.n; i++) { for (const b of bits) if (S.h[i * 2 + (b >> 3)] >> (b & 7) & 1) hid[i] = 1; if (S.pos[i * 3 + 1] < Math.max(sh, SOCK[l.sock]) && S.pos[i * 3 + 1] < .6) hid[i] = 1; }
    if (bull) for (let i = 0; i < S.n; i++) if (S.pos[i * 3 + 1] > 1.735) hid[i] = 1; { const q = M.skin.userData.u; q.uSkinK.value = odd && !elem ? X.wrap : 0; if (elem) M.fx.userData.set(X.kind, ...X.cs); else if (odd) { q.uCa.value.set(X.ca); q.uCb.value.set(X.cb); } M.top.userData.u.uTorn.value = M.bot.userData.u.uTorn.value = X?.wrap === 1 ? 1 : 0; }
    const dark = lum(l.tone) < .46, sk = M.skin, U = sk.userData.u, base = SKIN[dark ? 'dark' : 'light'], tn = lin(l.tone), bs = new THREE.Color().setRGB(base[0] / 255, base[1] / 255, base[2] / 255, THREE.SRGBColorSpace); sk.map = TEX[dark ? 'dark' : 'light']; sk.bumpMap = Q.high ? sk.map : null; sk.bumpScale = 1.1; { const g = .84, y = (tn.r + tn.g + tn.b) / 3 * .10; U.uTone.value.setRGB((tn.r * .9 + y) * g / bs.r, (tn.g * .9 + y) * g / bs.g, (tn.b * .9 + y) * g / bs.b); }; U.uHair.value.copy(lin(mix(l.h1, '#000000', .25)));
    const sc = { none: [.10, 0, 1, 0], rows: [.62, 0, 1, 0], buzz: [.80, 0, 1, 0], fade: [.92, -.02, .42, 1], waves: [.93, -.25, .30, 1], long: [.9, 0, 1, 0], twists: [.85, 0, 1, 0], boxbraids: [.6, 0, 1, 0], dreads: [.8, 0, 1, 0], dreadknot: [.7, 0, 1, 0], spikes: [.8, -.1, .4, 1], hightop: [.92, -.02, .5, 1], mohawk: [.35, 0, 1, 0], curls: [.88, -.02, .40, 1] }[l.hair] || [.9, 0, 1, 0]; U.uScalp.value.set(...sc); U.uWave.value = l.hair === 'waves' ? 1 : 0;
    const bd = { none: [[0, 0, 0, 0], 0, 0], stub: [[0, 0, 1, 0], 0, .42], mous: [[0, 1, 0, 0], 0, .88], goat: [[0, 0, 0, 1], 0, .88], chin: [[0, 0, 0, 0], 1, .86], full: [[1, 0, 0, 0], 0, .92] }[l.beard]; U.uBeard.value.set(...bd[0]); U.uBeard2.value.set(bd[1], bd[2]);
    put(elem ? 'fx' : 'skin', S, { pos, nor, lid: lids, hid, ax2: S.b }); { const e = X?.em || {}; for (const [k, m] of [['hair', 'fur'], ['hair', 'strand'], ['hair', 'card'], ['top', 'top'], ['bot', 'bot'], ['shoe', 'shoe'], ['misc', 'misc']]) M[m].userData.u.uEm.value = e[k] || 0; }
    M.eye.userData.u.uIris.value.copy(lin(l.iris)); if (!odd) put('eye', EYES); else if (!bull) { M.glow.color.set(X.fire[0]).multiplyScalar(5); put('glow', EYES); }
    if (bull) { const j = packs.mascot, lay = Q.high ? 9 : 5; for (const e of bullHead(j, X.swap)) if (e.fur) put('fur', e.d, { fur: 1, layers: lay }); else put('misc', e.d, { col: e.col, r: e.r, weave: e.weave }); put('fur', coat(S, pos, nor, hid, X.ca, X.cb), { fur: 1, layers: Q.high ? 6 : 4 }); put('fur', tail(X.swap), { fur: 1, layers: lay }); M.fur.userData.u.uFur.value.set(520, .5, .12, .72); M.fur.userData.u.uWave.value = 0; }
    this.extras(X?.wrap === 1 || elem && X.flame ? X : null, l0.skin);
    const follow = d => { const p = d.pos.slice(), L = new Float32Array(d.n * 3); for (let i = 0; i < d.n; i++) { const v = d.near[i] * 3; for (let a = 0; a < 3; a++) { p[i * 3 + a] += D[v + a]; L[i * 3 + a] = lids[v + a]; } } return { pos: p, lid: L }; };
    if (!odd) put('brow', dec.lash[0], { ...follow(dec.lash[0]), col: '#0a0706', rect: P.rects.lash }); if (l.brow !== 'none') put('brow', dec['brow_' + l.brow][0], { ...follow(dec['brow_' + l.brow][0]), col: mix(l.h1, '#000000', .35), rect: P.rects['brow_' + l.brow] });
    if (l.mouth === 'grin' || l.mouth === 'grillz') put('misc', dec.teeth[0], { ...follow(dec.teeth[0]), col: l.mouth === 'grillz' ? gold : '#d8d2c4', r: .22, m: l.mouth === 'grillz' ? 1 : 0 });
    // --- hair
    if (l.hair !== 'none') { const cover = COVER.has(l.hat), band = l.hat === 'headband' || l.hat === 'bandana';
      // locks are pressed flat where a hat or a band holds them
      const press = d => { if (!cover && !band || !/twists|dreads|boxbraids|spikes/.test(l.hair)) return null; const p = d.pos.slice(); for (let i = 0; i < d.n; i++) { const y = p[i * 3 + 1], x = p[i * 3], z = p[i * 3 + 2] - .035, r = Math.hypot(x, z), hold = cover ? sstep(1.70, 1.86, y) : sstep(1.855, 1.88, y) * sstep(1.95, 1.925, y); if (r < .001) continue; const k = 1 + (Math.min(r, .088 + .1 * Math.max(0, r - .088)) / r - 1) * hold; p[i * 3] = x * k; p[i * 3 + 2] = z * k + .035; } return p; };
      for (const d of dec['hair_' + l.hair]) {
        const keep = cover && ((d, i) => d.pos[i * 3 + 1] < 1.872 || (l.hair === 'dreadknot' ? 0 : 0));
        if (d.slot === 'shell') { if (cover) { if (l.hair === 'puffs' || l.hair === 'bun') continue; put('fur', d, { fur: 1, hidf: i => d.pos[i * 3 + 1] > 1.885, max: .012 }); } else put('fur', d, { fur: 1 }); }
        else if (d.slot.startsWith('card')) put('card', d, { col: l.h1, tip: l.h2, rect: P.rects[d.slot], hidf: keep ? i => !keep(d, i) : null, gain: 1.5 });
        else if (d.slot === 'gold') put('misc', d, { pos: press(d), col: gold, r: .3, m: 1, hidf: keep ? i => !keep(d, i) : null }); else put('strand', d, { pos: press(d), col: l.h1, tip: l.h2, hidf: keep ? i => !keep(d, i) : null });
      }
      const f = { buzz: [900, 0, .20, .66], waves: [900, 0, .2, .7], fade: [560, .15, .16, .64], afro: [330, .55, .30, .62], bigafro: [250, .8, .30, .62], hightop: [360, .5, .33, .74], mohawk: [380, .3, .30, .80], curls: [210, .9, .22, .66], puffs: [330, .55, .34, .74], bun: [620, .1, .28, .8], spikes: [700, .1, .3, .75] }[l.hair]; if (f) M.fur.userData.u.uFur.value.set(...f); M.fur.userData.u.uWave.value = l.hair === 'waves' ? 1 : 0; M.strand.userData.u.uKind.value = /rows|braids/.test(l.hair) ? 1 : 0;
    }
    if (['full', 'goat', 'chin', 'mous'].includes(l.beard)) { const d = beardShell(S, pos, nor, bd[0], bd[1]); if (d) put('fur', d, { fur: 1, beard: 1, layers: 5 }); }
    if (noel) { const { cone, brim, pom } = santaHat(); put('misc', cone, { col: X.ca, r: .92, weave: 1 }); put('fur', brim, { fur: 1, layers: Q.high ? 10 : 6 }); put('fur', pom, { fur: 1, layers: Q.high ? 10 : 6 }); for (const b of beards()) put('fur', b, { fur: 1, layers: Q.high ? 12 : 6 }); M.fur.userData.u.uFur.value.set(300, .7, .20, .66); M.fur.userData.u.uWave.value = 0; }
    // --- clothes
    const w = M.top.userData, tw = w.u.uTw.value, rb = w.u.uRib.value; w.u.uQuilt.value = l.top === 'puffer' || l.top === 'vest' ? 1 : 0; w.u.uTa.value.copy(lin(l.t2)); w.u.uTb.value.copy(lin(l.t3)); w.u.uFuzz.value = .35; tw.set(0, 0, 0, 0); rb.set(0, 0, 0, 0); const kind = { jersey: 1, jerseyT: 1, tank: 1, tee: 2, long: 2, hoodie: 3, hoodieNS: 3 }[l.top] || 4;
    if (kind === 1) { tw.set(.017, .015, .012, 0); w.fabric('mesh', 115, .42, .78); } else if (kind === 2) { tw.set(.018, 0, .004, .004); rb.set(1, 0, 1, 1); w.u.uTa.value.copy(lin(l.t1)).multiplyScalar(.86); w.fabric('knit', 130, .22, .9); w.u.uFuzz.value = .5; } else if (kind === 3) { tw.set(.012, l.top === 'hoodieNS' ? .008 : 0, .058, .055); rb.set(1, 1, 1, 1); w.u.uTa.value.copy(lin(l.t1)).multiplyScalar(.9); w.fabric('knit', 95, .30, .94); w.u.uFuzz.value = .8; } else { const v = l.top === 'varsity', q = l.top === 'track'; tw.set(0, 0, v || q ? .050 : .012, v || q ? .048 : .02); rb.set(1, 1, 1, 1); w.u.uTa.value.copy(lin(v ? l.t2 : l.t1)).multiplyScalar(v ? 1 : .8); w.fabric(v ? 'knit' : 'twill', v ? 80 : 60, v ? .3 : .12, v ? .92 : q ? .55 : .42); w.u.uFuzz.value = v ? .8 : .25; }
    const rip = X?.wrap === 1; this.paint('top', sig('top', 'tp', 't1', 't2', 't3', 'name', 'num', 'ca') + (l.pic && PICS.has(l.pic) ? [l.pic, l.pz, l.ps, l.px, l.py, l.pt] : ''), (g, a, b) => { paintTop(g, a, b, l); if (rip) tear(g, a, b, l, 77, [[.105, .74, .045], [.30, .66, .040], [.09, .42, .05], [.315, .36, .055], [.245, .20, .05], [.12, .16, .045], [.52, .72, .05], [.70, .40, .055], [.50, .25, .05], [.68, .12, .045]]); }); this.paint('bot', sig('bot', 'bp', 'b1', 'b2', 'b3', 'num', 'ca'), (g, a, b) => { paintBot(g, a, b, l); if (rip) tear(g, a, b, l, 31, [[.10, .55, .07], [.36, .35, .06], [.22, .22, .06], [.62, .45, .07], [.88, .3, .06], [.75, .68, .055]]); }); this.paint('shoe', sig('shoe', 's1', 's2', 's3'), (g, a, b) => paintShoe(g, a, b, l));
    const plain = l.tp === 'uni' || l.tp === 'half' ? l.t1 : mix(l.t1, l.t2, .25); const hem = new Float32Array(24).fill(9), azi = (d, i) => ((Math.atan2(d.pos[i * 3], d.pos[i * 3 + 2]) / Math.PI * 12 + 24.5) | 0) % 24;
    for (const n of T.m) for (const d of dec['top_' + n]) {
      if (n === 'under') { put('misc', d, { col: l.t3, r: .85, weave: 1 }); continue; } if (d.slot === 'cloth' && d.uv.some((v, i) => i % 2 === 0 && v < .3)) { for (let i = 0; i < d.n; i++) if (Math.abs(d.pos[i * 3]) < .26) { const a = azi(d, i); hem[a] = Math.min(hem[a], d.pos[i * 3 + 1]); } const loose = i => { const u = d.uv[i * 2], v = d.uv[i * 2 + 1]; return u > .79 ? Math.max(0, v - .35) * .5 * (SLEEVED.has(l.top) ? .3 : 1) : Math.pow(Math.max(0, 1 - v), 1.6) * .8; }; const slack = noel ? i => loose(i) * .3 : loose; if (noel) noelCoat(d, slack, put, X); put('top', d, { loose: slack, hidf: T.cut ? i => d.uv[i * 2] > .79 : null }); }
      else if (d.slot === 'cloth') { if (d.n < 400 || true) put('misc', d, { col: plain, r: .92, weave: 1 }); } else if (d.slot === 'trim') put('misc', d, { col: l.top === 'varsity' ? l.t2 : l.t1, r: l.top === 'varsity' ? .9 : .5, weave: 1 }); else put('misc', d, { col: mix(l.t2, '#ffffff', .1), r: .8, weave: 1 });
    }
    const b = M.bot.userData, cuffed = l.bot === 'jogger' || l.bot === 'cargo'; b.u.uTa.value.copy(lin(cuffed ? mix(l.b1, '#000000', .15) : l.b2)); b.u.uTb.value.copy(lin(l.b3)); b.u.uTw.value.set(0, 0, cuffed ? .045 : .016, 0); b.u.uRib.value.set(0, 0, cuffed ? 1 : 0, 0); b.fabric(cuffed ? (l.bot === 'cargo' ? 'twill' : 'knit') : 'mesh', cuffed ? 90 : 110, cuffed ? .25 : .38, l.bot === 'retro' ? .5 : .82);
    for (const d of dec['bot_' + BOTS_[l.bot]]) { const p = d.pos.slice(); for (let i = 0; i < d.n; i++) { const k = .012 * sstep(-.05, .0, p[i * 3 + 1] - hem[azi(d, i)]); for (let a = 0; a < 3; a += 2) p[i * 3 + a] -= d.nor[i * 3 + a] * k; } const m = { slit: .625, retro: .755, long: .525 }[l.bot]; put('bot', d, { pos: p, any: 1, loose: i => { const v = d.uv[i * 2 + 1]; return cuffed ? Math.max(0, .5 - Math.abs(v - .35)) * .35 : Math.pow(Math.max(0, 1 - v), 1.3) * (m ? 1 : .3); }, hidf: i => d.pos[i * 3 + 1] > hem[azi(d, i)] + .045 || noel && d.pos[i * 3 + 1] < .325 }); }
    if (noel) { const d = dec['bot_' + BOTS_[l.bot]][0], p = shafts(d); put('misc', d, { pos: p, any: 1, col: '#161314', r: .34, hidf: i => d.pos[i * 3 + 1] > .372 }); put('fur', fluff(d, p, d.nor, i => { const y = d.pos[i * 3 + 1]; return sm(.300, .318, y) * (1 - sm(.352, .37, y)); }, (i, e) => [d.nor[i * 3] * .020 * e, -.003, d.nor[i * 3 + 2] * .020 * e]), { fur: 1, layers: Q.high ? 9 : 5 }); }
    // --- feet
    for (const d of dec['shoe_' + l.shoe]) { if (d.slot === 'lace') put('misc', d, { col: l.s3, r: .85, weave: 1 }); else { const sole = d.slot === 'sole', uv = d.uv.slice(); for (let i = 0; i < d.n; i++) uv[i * 2 + 1] = sole ? .755 + Math.min(1, Math.max(0, uv[i * 2 + 1])) * .24 : Math.min(1, Math.max(0, uv[i * 2 + 1])) * .745; put('shoe', d, { uv, flag: sole ? 1 : 0 }); } }
    if (l.sock !== 'none') for (const d of dec['sock_' + l.sock]) { const p = d.pos.slice(); if (slide) lift(p, d.n); put('misc', d, { pos: p, col: l.sc, r: .9, weave: 1, hidf: i => d.pos[i * 3 + 1] < sh - .006 || (cuffed && d.pos[i * 3 + 1] > .20) }); }
    // --- extras
    const push = !X || elem ? 0 : bull ? .013 : .0055, acc = (k, c, s = '') => { for (const d of dec[k]) { const z = d.slot, o = { acc: { col: c, r: .8, weave: 1 }, acc1: { col: c, r: .82, weave: 1 }, acc2: { col: l.k2, r: .82, weave: 1 }, gold: { col: gold, r: .24, m: 1 }, gem: { col: '#eaf6ff', r: .04, m: .55 }, black: { col: '#0b0b0d', r: .3, m: .1 }, dark: { col: '#101013', r: .7 } }[z]; if (z === 'glass' || z === 'clear') put(z, d); else put('misc', d, push && k.startsWith('acc_') ? { ...o, pos: d.pos.map((v, i) => v + d.nor[i] * push) } : o); } void s; };
    if (!SLEEVED.has(l.top)) { if (l.armL !== 'none') acc(`acc_${l.armL}L`, l.ac); if (l.armR !== 'none') acc(`acc_${l.armR}R`, l.ac); } if (!cuffed && l.knee !== 'none') { acc('acc_kneeL', l.ac); if (l.knee === 'two') acc('acc_kneeR', l.ac); }
    if (l.hat !== 'none') acc('hat_' + l.hat, l.k1); if (l.eyew !== 'none') acc('eyew_' + l.eyew, l.k1); if (l.ear !== 'none') acc('ear_' + l.ear, gold); if (l.neck !== 'none' && !['hoodie', 'hoodieNS', 'puffer', 'vest'].includes(l.top)) acc('neck_' + l.neck, gold);
    this.merge(G);
  }
  merge(G) {
    // count first: fur is repeated layer by layer
    const J = []; let nv = 0, ni = 0;
    for (const key in G) for (const [d, o] of G[key]) { const lay = o.fur ? (o.layers || (Q.high ? 14 : 8)) : 1; let ix = d.ix; const H = o.hid, h = o.hidf; if (H || h) { const k = []; for (let i = 0; i < ix.length; i += 3) { const a = ix[i], b = ix[i + 1], c = ix[i + 2]; if (H ? !(H[a] && H[b] && H[c])   : o.any ? !(h(a) || h(b) || h(c)) : !(h(a) && h(b) && h(c))) k.push(a, b, c); } ix = k; } J.push([key, d, o, lay, ix]); nv += d.n * lay; ni += ix.length * lay; }
    const F = n => new Float32Array(n), pos = F(nv * 3), nor = F(nv * 3), uv = F(nv * 2), col = F(nv * 3).fill(1), lid = F(nv * 3), ax = new Uint8Array(nv * 4), a2 = new Uint8Array(nv * 4), sj = new Uint8Array(nv * 4), sw = new Uint8Array(nv * 4), IX = new Uint32Array(ni), geo = new THREE.BufferGeometry(), ms = [], l = this.look; let v = 0, i = 0, last = null, start = 0; const cA = new THREE.Color(), cB = new THREE.Color(); this.tris = ni / 3;
    for (const [key, d, o, lay, ix] of J) {
      if (key !== last) { if (last) geo.addGroup(start, i - start, ms.length - 1); start = i; last = key; ms.push(this.mats[key]); }
      const P0 = o.pos || d.pos, N0 = o.nor || d.nor, n = d.n;
      const C3 = d.c; if (o.fur) cA.set(l.h1), cB.set(o.beard ? l.h1 : l.h2); else if (o.col) { cA.set(o.col); cB.set(o.tip || o.col); if (o.gain) { cA.multiplyScalar(o.gain); cB.multiplyScalar(o.gain); } }
      for (let q = 0; q < lay; q++) {
        const core = o.fur ? d.a[0] / 255 : 0, t = o.fur ? core + (1 - core) * (q / (lay - 1)) : 0;
        for (let k = 0; k < n; k++) {
          const V = v + k; for (let a = 0; a < 3; a++) { const g = o.fur ? (o.max ? clampv(d.g[k * 3 + a], o.max) : d.g[k * 3 + a]) * t : 0; pos[V * 3 + a] = P0[k * 3 + a] + g; nor[V * 3 + a] = N0[k * 3 + a]; lid[V * 3 + a] = o.fur ? P0[k * 3 + a] : o.lid ? o.lid[k * 3 + a] : 0; }
          if (o.rect) { uv[V * 2] = o.rect[0] + d.uv[k * 2] * o.rect[2]; uv[V * 2 + 1] = o.rect[1] + (1 - d.uv[k * 2 + 1]) * o.rect[3]; } else { const U = o.uv || d.uv; uv[V * 2] = U[k * 2]; uv[V * 2 + 1] = U[k * 2 + 1]; }
          const A = V * 4, B = k * 4; if (o.fur) { ax[A] = t * 255; ax[A + 1] = d.a[B + 2] ? Math.min(255, d.a[B + 2] * 3) : 0; ax[A + 2] = q / (lay - 1) * 255; } else if (key === 'misc') { ax[A] = (o.r ?? .7) * 255; ax[A + 1] = (o.m || 0) * 255; ax[A + 2] = o.weave ? 255 : 0; } else for (let a = 0; a < 4; a++) ax[A + a] = d.a[B + a];
          if (o.ax2) { a2[A] = o.ax2[B]; a2[A + 1] = o.ax2[B + 1]; a2[A + 2] = o.ax2[B + 2]; } else if (o.loose) { a2[A] = Math.min(1, o.loose(k)) * 255; a2[A + 1] = 255; } if (o.flag) a2[A + 2] = 255; if (o.fur && core > .3) a2[A] = 255; a2[A + 3] = o.fur ? 150 + 105 * t : d.o[k];
          if (C3) { for (let a = 0; a < 3; a++) col[V * 3 + a] = C3[k * 3 + a]; } else if (o.col || o.fur) { const f = o.fur ? Math.max(0, t * 1.5 - .5) : o.tip ? tipOf(d, k) : 0; col[V * 3] = cA.r + (cB.r - cA.r) * f; col[V * 3 + 1] = cA.g + (cB.g - cA.g) * f; col[V * 3 + 2] = cA.b + (cB.b - cA.b) * f; }
          for (let a = 0; a < 4; a++) { sj[A + a] = d.j[B + a]; sw[A + a] = d.w[B + a]; }
        }
        for (let k = 0; k < ix.length; k++) IX[i++] = ix[k] + v; v += n;
      }
    }
    if (last) geo.addGroup(start, i - start, ms.length - 1);
    const at = (n, a, s, z) => geo.setAttribute(n, new THREE.BufferAttribute(a, s, z)); at('position', pos, 3); at('normal', nor, 3); at('uv', uv, 2); at('color', col, 3); at('lid', lid, 3); at('aux', ax, 4, true); at('aux2', a2, 4, true); at('skinIndex', sj, 4); at('skinWeight', sw, 4, true); geo.setIndex(new THREE.BufferAttribute(IX, 1)); this.geo.dispose(); this.geo = this.mesh.geometry = geo; this.mesh.material = ms;
  }
  dispose() { this.geo.dispose(); for (const m of Object.values(this.mats)) m.dispose(); for (const t of Object.values(this.tex)) t.t.dispose(); }
}
const sstep = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); }, clampv = (v, m) => Math.max(-m, Math.min(m, v));
const tipOf = (d, k) => d.slot === 'hair' ? Math.pow(d.a[k * 4] / 255, 1.2) : sstep(1.86, 1.62, d.pos[k * 3 + 1]);
// white fur round the neck, down the front, at the cuffs and the hem, then the belt
function noelCoat(d, loose, put, X) {
  const f = fluff(d, d.pos, d.nor, i => { const A = d.a, k = i * 4, u = d.uv[i * 2], cm = v => A[k + v] / 255 * 12, body = u < .79, x = d.pos[i * 3], z = d.pos[i * 3 + 2]; return Math.max(body ? 1 - sm(4.2, 5.6, cm(2)) : 0, 1 - sm(3.6, 5, cm(3)), body ? 1 - sm(1.8, 3, cm(0)) : 0, body && z > .05 && Math.abs(d.pos[i * 3 + 1] - 1.142) > .038 ? 1 - sm(.018, .034, Math.abs(x)) : 0); }, (i, e) => [d.nor[i * 3] * .017 * e, d.nor[i * 3 + 1] * .017 * e - .003, d.nor[i * 3 + 2] * .017 * e]);
  put('fur', f, { fur: 1, layers: Q.high ? 8 : 5, loose: k => loose(f.src[k]) }); const y = 1.142, b = belt(d, y, .025, .016), at = loose(b.i0); put('misc', b, { col: '#0d0c0d', r: .32, loose: () => at }); put('misc', buckle(b, d, y), { col: X.metal, r: .3, m: .45, loose: () => at });
}
function renormal(S, pos, nor) {                               // face shapes change the relief: rebuild normals above the neck, across texture seams
  const ix = S.ix, N = 1 << 14, acc = new Float32Array(N * 3), v = S.v; for (let i = 0; i < ix.length; i += 3) { const a = ix[i], b = ix[i + 1], c = ix[i + 2]; if (pos[a * 3 + 1] < 1.66) continue; const ax = pos[a * 3], ay = pos[a * 3 + 1], az = pos[a * 3 + 2], bx = pos[b * 3] - ax, by = pos[b * 3 + 1] - ay, bz = pos[b * 3 + 2] - az, cx = pos[c * 3] - ax, cy = pos[c * 3 + 1] - ay, cz = pos[c * 3 + 2] - az, x = by * cz - bz * cy, y = bz * cx - bx * cz, z = bx * cy - by * cx; for (const q of [a, b, c]) { const k = v[q] * 3; acc[k] += x; acc[k + 1] += y; acc[k + 2] += z; } }
  for (let i = 0; i < S.n; i++) if (pos[i * 3 + 1] > 1.70) { const k = v[i] * 3, L = Math.hypot(acc[k], acc[k + 1], acc[k + 2]); if (L > 0) for (let a = 0; a < 3; a++) nor[i * 3 + a] = acc[k + a] / L; }
}
function beardShell(S, pos, nor, m, c) {                       // a short coat grown from the skin where the beard mask is on
  const den = i => (S.a[i * 4 + 2] * m[0] + S.a[i * 4 + 3] * m[1] + S.b[i * 4] * m[2] + S.b[i * 4 + 1] * m[3] + S.b[i * 4 + 2] * c) / 255, id = new Map(), ix = []; for (let i = 0; i < S.ix.length; i += 3) { const t = [S.ix[i], S.ix[i + 1], S.ix[i + 2]]; if (t.some(q => den(q) > .35)) for (const q of t) { if (!id.has(q)) id.set(q, id.size); ix.push(id.get(q)); } } const n = id.size; if (!n) return null; const d = { n, slot: 'shell', pos: new Float32Array(n * 3), nor: new Float32Array(n * 3), uv: new Float32Array(n * 2), ix, a: new Uint8Array(n * 4), o: new Uint8Array(n).fill(230), j: new Uint8Array(n * 4), w: new Uint8Array(n * 4), g: new Float32Array(n * 3) };
  for (const [q, k] of id) { const e = Math.min(1, den(q)); for (let a = 0; a < 3; a++) { d.pos[k * 3 + a] = pos[q * 3 + a]; d.nor[k * 3 + a] = nor[q * 3 + a]; d.g[k * 3 + a] = (nor[q * 3 + a] * .75 + (a === 1 ? -.55 : 0)) * .0065 * e; } d.a[k * 4 + 2] = Math.max(0, e - .22) / .78 * 85; for (let a = 0; a < 4; a++) { d.j[k * 4 + a] = S.j[q * 4 + a]; d.w[k * 4 + a] = S.w[q * 4 + a]; } } return d;
}
void clean;
