// Animation from captured basketball motion: motion matching for footwork, clips for moves, shots and dunks,
// inertialised transitions (no cross-fades), feet pinned to the floor, eyes and head on the play.
import * as THREE from 'three';

const N = 22, W = 33, S = 1 / 32767; let D;
const V = () => new THREE.Vector3(), Qn = () => new THREE.Quaternion();
export function setup(j) {
  const a = (T, k) => new T(j.buf, j.arr[k][0], j.arr[k][1]); D = { n: j.frames, rot: a(Int16Array, 'rot'), path: a(Float32Array, 'path'), pel: a(Int16Array, 'pel'), ball: a(Int16Array, 'ball'), hold: a(Int8Array, 'hold'), con: a(Uint8Array, 'con'), clip: {}, db: { d: [], g: [], f: [] }, names: j.bones, par: j.par };
  const F = a(Int16Array, 'feat'), sc = j.fsc; D.mi = j.bones.map(n => j.bones.indexOf(n.replace(/_([lr])$/, (_, s) => s === 'l' ? '_r' : '_l'))); D.off = j.rest.map((p, i) => { const q = j.par[i] < 0 ? [0, 0, 0] : j.rest[j.par[i]]; return new THREE.Vector3(p[0] - q[0], p[1] - q[1], p[2] - q[2]); });
  D.at = new Int16Array(D.n); D.list = j.clips; j.clips.forEach((c, i) => { D.at.fill(i, c.o, c.o + c.n); if (c.tag) D.db[c.tag].push(c); else D.clip[c.name] = c; });
  // every feature weighs by its spread; the wanted path counts most, then feet and ball so that switches stay invisible
  const w = new Float32Array(W); for (let k = 0; k < W; k++) w[k] = k < 12 ? (k % 4 < 2 ? 1.7 : 1.1) : k < 18 ? .6 : k < 24 ? .5 : k < 27 ? .7 : k < 30 ? .75 : .42; D.X = {}; D.W = {};
  for (const tag of 'dgf') { let n = 0; const m = new Float64Array(W), v = new Float64Array(W); for (const c of D.db[tag]) for (let f = c.o; f < c.o + c.n; f++, n++) for (let k = 0; k < W; k++) { const x = F[f * W + k] * S * sc[k]; m[k] += x; v[k] += x * x; } const s = D.W[tag] = new Float32Array(W); for (const g of [[0, 1], [4, 5], [8, 9], [2, 3], [6, 7], [10, 11], [12, 13, 14, 15, 16, 17], [18, 19, 20, 21, 22, 23], [24, 25, 26], [27, 28, 29], [30, 31, 32]]) { let e = 0; for (const k of g) e += Math.sqrt(Math.max(0, v[k] / n - (m[k] / n) ** 2)); e /= g.length; for (const k of g) s[k] = tag !== 'd' && k > 26 ? 0 : w[k] / Math.max(e, .02); } }
  D.F = new Float32Array(D.n * W); for (let f = 0; f < D.n; f++) for (let k = 0; k < W; k++) D.F[f * W + k] = F[f * W + k] * S * sc[k];
}
export const allClips = () => D.list;
export const frameOf = f => { const c = D.list[D.at[f | 0]]; return `${c.name}${c.tag ? ":" + c.tag : ""}${c.still ? "*" : ""}@${(f | 0) - c.o}`; };
export const clipInfo = n => D.clip[n], ROOT = (f, o = [0, 0, 0]) => { const i = Math.floor(f), t = f - i, p = D.path; for (let k = 0; k < 3; k++) o[k] = p[i * 3 + k] + (t ? (p[i * 3 + 3 + k] - p[i * 3 + k]) * t : 0); return o; };
// where the ball is, seen from the start of a clip: x left, z forward
export function ballAt(name, fr, mir) { const c = D.clip[name], f = c.o + fr, a = ROOT(c.o), b = ROOT(f), y = b[2], bx = D.ball[f * 3] / 8000, bz = D.ball[f * 3 + 2] / 8000, X = b[0] + bx * Math.cos(y) + bz * Math.sin(y) - a[0], Z = b[1] - bx * Math.sin(y) + bz * Math.cos(y) - a[1], c0 = Math.cos(a[2]), s0 = Math.sin(a[2]); return { x: (X * c0 - Z * s0) * (mir ? -1 : 1), y: D.ball[f * 3 + 1] / 8000, z: X * s0 + Z * c0 }; }
export const pelAt = (name, fr) => D.pel[(D.clip[name].o + fr) * 3 + 1] / 8000;
export function pathAt(name, fr, mir) { const c = D.clip[name], a = ROOT(c.o), b = ROOT(c.o + Math.min(fr, c.n - 1.001)), X = b[0] - a[0], Z = b[1] - a[1], c0 = Math.cos(a[2]), s0 = Math.sin(a[2]), m = mir ? -1 : 1; return { x: (X * c0 - Z * s0) * m, z: X * s0 + Z * c0, yaw: (b[2] - a[2]) * m }; }

// ------------------------------------------------------------------ small quaternion kit on flat arrays
const qmul = (o, a, b, i = 0, j = 0, k = 0) => { const ax = a[i], ay = a[i + 1], az = a[i + 2], aw = a[i + 3], bx = b[j], by = b[j + 1], bz = b[j + 2], bw = b[j + 3]; o[k] = aw * bx + ax * bw + ay * bz - az * by; o[k + 1] = aw * by - ax * bz + ay * bw + az * bx; o[k + 2] = aw * bz + ax * by - ay * bx + az * bw; o[k + 3] = aw * bw - ax * bx - ay * by - az * bz; };
const qlog = (o, a, b, i, k) => {                              // rotation vector of a * inverse(b)
  let x = -a[i + 3] * b[i] + a[i] * b[i + 3] - a[i + 1] * b[i + 2] + a[i + 2] * b[i + 1], y = -a[i + 3] * b[i + 1] + a[i] * b[i + 2] + a[i + 1] * b[i + 3] - a[i + 2] * b[i], z = -a[i + 3] * b[i + 2] - a[i] * b[i + 1] + a[i + 1] * b[i] + a[i + 2] * b[i + 3], w = a[i + 3] * b[i + 3] + a[i] * b[i] + a[i + 1] * b[i + 1] + a[i + 2] * b[i + 2]; if (w < 0) { x = -x; y = -y; z = -z; w = -w; }
  const s = Math.hypot(x, y, z), g = s < 1e-6 ? 2 : 2 * Math.atan2(s, w) / s; o[k] = x * g; o[k + 1] = y * g; o[k + 2] = z * g;
};
const E = new Float32Array(4), qexp = (v, k) => { const x = v[k], y = v[k + 1], z = v[k + 2], a = Math.hypot(x, y, z), s = a < 1e-6 ? .5 : Math.sin(a / 2) / a; E[0] = x * s; E[1] = y * s; E[2] = z * s; E[3] = Math.cos(a / 2); return E; };
const decay = (x, v, n, half, dt) => { const y = 1.3862944 / half, e = Math.exp(-y * dt); for (let i = 0; i < n; i++) { const j = v[i] + x[i] * y; x[i] = e * (x[i] + j * dt); v[i] = e * (v[i] - j * y * dt); } };

const RATES = [1, .8, 1.25], ONE = [1];
const FING = ['thumb', 'index', 'middle', 'ring', 'pinky'];
const HAND = { rest: [[.05, .12, .10], [.22, .30, .22], [.28, .36, .26], [.34, .42, .30], [.42, .46, .34]], ball: [[-.10, .10, .15], [-.02, .18, .16], [.02, .20, .18], [.04, .22, .18], [.02, .22, .20]], hook: [[.1, .35, .3], [.75, 1.15, .7], [.75, 1.2, .7], [.78, 1.2, .7], [.8, 1.15, .7]], fist: [[.35, .5, .5], [1.25, 1.45, .9], [1.3, 1.5, .9], [1.3, 1.5, .9], [1.3, 1.45, .9]], open: [[-.15, 0, 0], [.02, .06, .04], [.0, .06, .04], [.04, .08, .06], [.08, .12, .08]], three: [[.42, .45, .30], [.85, 1.05, .55], [.02, .06, .04], [.0, .06, .04], [.0, .06, .04]] };
export class Motion {
  constructor(body) {
    this.body = body; this.bones = D.names.map(n => body.bone[n]); this.q = new Float32Array(N * 4); this.src = new Float32Array(N * 4); this.last = new Float32Array(N * 4); this.tmp = new Float32Array(N * 4); for (const a of [this.q, this.src, this.last]) for (let i = 3; i < N * 4; i += 4) a[i] = 1;
    this.off = new Float32Array(N * 3); this.ofv = new Float32Array(N * 3); this.pel = new Float32Array([0, 1.09, 0]); this.pl = new Float32Array(3); this.po = new Float32Array(3); this.pv = new Float32Array(3); this.bal = new Float32Array([-.3, .8, .4]); this.bl = new Float32Array(3); this.bo = new Float32Array(3); this.bv = new Float32Array(3); this.sp = new Float32Array(3); this.sb = new Float32Array(3); this.sp2 = new Float32Array(3); this.sb2 = new Float32Array(3); this.tq = new Float32Array(N * 4);
    this.f = D.db.f[0].o; this.mir = 0; this.rate = 1; this.name = ''; this.tag = 'f'; this.cool = 0; this.paused = false; this.foot = [0, 1].map(() => ({ o: V(), lock: V(), on: false, prev: V() })); this.ball = V(); this.hold = -2; this.look = null; this.ly = 0; this.lp = 0; this.fp = null; this.Q = new Float32Array(W); this.fv = new Float32Array(9); this.half = .10; this.low = 0; this.calmT = 0; this.o = new Float32Array(N * 4); this.op = new Float32Array(3); this.ob = new Float32Array(3); this.pose = ['rest', 'rest']; this.G = Array.from({ length: N }, Qn); this.P = Array.from({ length: N }, V); this.first = true; this.k = 1; this.up = 0; this.O = D.off.map(v => v.clone()); this.fingers();
  }
  fit(k, arm) { this.k = k; for (const i of [8, 9, 12, 13]) this.O[i].copy(D.off[i]).multiplyScalar(arm); }
  fingers() {                                                  // curl axes come from the slight bend of the modelled hand
    this.fg = []; const P = this.body.rest, at = {}; this.body.bones.forEach((b, i) => { at[b.name] = i; }); const v = n => new THREE.Vector3(...P[at[n]]);
    // in each hand's own axes: along the fingers, and out of the palm (the side the fingers bend to)
    this.pm = ['l', 'r'].map(s => { const f = v('middle_01_' + s).sub(v('hand_' + s)).normalize(), n = V(); for (const g of ['index', 'middle', 'ring']) { const a = v(`${g}_01_${s}`), b = v(`${g}_02_${s}`), c = v(`${g}_03_${s}`), d = b.clone().sub(a).normalize(), e = c.sub(b).normalize(); n.add(e.addScaledVector(d, -e.dot(d))); } const c = v('index_01_' + s).sub(v('hand_' + s)).cross(v('pinky_01_' + s).sub(v('hand_' + s))).normalize(); return { f, n: c.multiplyScalar(Math.sign(c.dot(n)) || 1) }; });
    ['l', 'r'].forEach((s, h) => { const palm = v('index_01_' + s).sub(v('hand_' + s)).cross(v('pinky_01_' + s).sub(v('hand_' + s))).normalize(); FING.forEach((f, i) => { const a = v(`${f}_01_${s}`), b = v(`${f}_02_${s}`), c = v(`${f}_03_${s}`), d = b.clone().sub(a).normalize(); let ax = d.clone().cross(c.clone().sub(b)); const side = d.clone().cross(palm).normalize(); if (i) { const sg = ax.dot(side) >= 0 ? 1 : -1; ax = side.multiplyScalar(sg); } else ax.normalize(); for (let k = 0; k < 3; k++) this.fg.push({ b: this.body.bone[`${f}_0${k + 1}_${s}`], ax, h, i, k, sp: k === 0 && i ? (i - 2.2) * (h ? 1 : -1) * .07 : 0, palm, v: 0 }); }); });
  }
  sample(f, mir, q, pel, bal) {
    const c = D.list[D.at[Math.min(D.n - 1, Math.floor(f))]], e = c.o + c.n - 1; let i = Math.floor(f), t = f - i; if (i >= e) { i = e; t = 0; } const j = t ? i + 1 : i, R = D.rot;
    for (let b = 0; b < N; b++) { const o = (mir ? D.mi[b] : b) * 4, a = i * N * 4 + o, d = j * N * 4 + o; let x = R[a], y = R[a + 1], z = R[a + 2], w = R[a + 3]; if (t) { const s = x * R[d] + y * R[d + 1] + z * R[d + 2] + w * R[d + 3] < 0 ? -t : t, u = 1 - t; x = x * u + R[d] * s; y = y * u + R[d + 1] * s; z = z * u + R[d + 2] * s; w = w * u + R[d + 3] * s; } const L = 1 / Math.hypot(x, y, z, w); q[b * 4] = x * L; q[b * 4 + 1] = (mir ? -y : y) * L; q[b * 4 + 2] = (mir ? -z : z) * L; q[b * 4 + 3] = w * L; }
    for (let k = 0; k < 3; k++) { const m = mir && !k ? -1 : 1; pel[k] = (D.pel[i * 3 + k] * (1 - t) + D.pel[j * 3 + k] * t) / 8000 * m; bal[k] = (D.ball[i * 3 + k] * (1 - t) + D.ball[j * 3 + k] * t) / 8000 * m; }
  }
  // jump to another frame; whatever differs becomes an offset that melts away
  cut(f, mir, half) {
    this.f = f; this.mir = mir; this.half = half; this.sample(f, mir, this.tmp, this.sp2, this.sb2); if (this.first) { this.first = false; this.last.set(this.tmp); this.pl.set(this.sp2); this.bl.set(this.sb2); this.off.fill(0); this.ofv.fill(0); this.po.fill(0); this.pv.fill(0); this.bo.fill(0); this.bv.fill(0); this.dt0 = 0; return; }
    const dt = Math.max(this.dt0 || 1 / 60, 1 / 240), g = Math.min(f + .5, D.list[D.at[f | 0]].o + D.list[D.at[f | 0]].n - 1); this.sample(g, mir, this.tq, this.sp, this.sb); const rr = 60 * this.rate, a = new Float32Array(3), b = new Float32Array(3);
    for (let i = 0; i < N; i++) { qlog(this.off, this.q, this.tmp, i * 4, i * 3); qlog(a, this.q, this.last, i * 4, 0); qlog(b, this.tq, this.tmp, i * 4, 0); for (let k = 0; k < 3; k++) this.ofv[i * 3 + k] = Math.max(-14, Math.min(14, a[k] / dt - b[k] * rr)); }
    for (let k = 0; k < 3; k++) { this.po[k] = this.pel[k] - this.sp2[k]; this.pv[k] = (this.pel[k] - this.pl[k]) / dt - (this.sp[k] - this.sp2[k]) * rr; this.bo[k] = this.bal[k] - this.sb2[k]; this.bv[k] = Math.max(-9, Math.min(9, (this.bal[k] - this.bl[k]) / dt - (this.sb[k] - this.sb2[k]) * rr)) * .5; }
  }
  play(name, { mir = 0, speed = 1, half = .085, at = 0 } = {}) { const c = D.clip[name]; if (!c) return; this.rate = speed; this.cut(c.o + at, mir, half); this.name = name; this.c = c; this.paused = false; }
  get fr() { return this.name ? this.f - this.c.o : 0; }         // frame inside the clip
  get done() { return !!this.name && this.f >= this.c.o + this.c.n - 1.01; }
  stopClip() { if (this.name) { this.name = ''; this.cool = 0; this.force = true; } }
  snapTo(tag, mir) { this.first = true; this.name = ''; this.tag = tag; this.mir = mir; this.force = true; this.cool = 0; for (const f of this.foot) { f.on = false; f.o.set(0, 0, 0); } }
  // a recorded pose, for replays
  show(a, b, k) { const o = this.o; for (let i = 0; i < N; i++) { const j = i * 4; let d = 0; for (let c = 0; c < 4; c++) d += a.o[j + c] * b.o[j + c]; const s = d < 0 ? -k : k; for (let c = 0; c < 4; c++) o[j + c] = a.o[j + c] * (1 - k) + b.o[j + c] * s; } for (let c = 0; c < 3; c++) this.op[c] = a.op[c] + (b.op[c] - a.op[c]) * k; for (let i = 0; i < N; i++) this.bones[i].quaternion.set(o[i * 4], o[i * 4 + 1], o[i * 4 + 2], o[i * 4 + 3]).normalize(); this.bones[0].position.set(...this.op); }
  // tag d: dribbling, g: guarding, f: neither. All in the body's axes: v speed now, w speed wanted, dy facing still to turn
  match(tag, mir, v, w, dy) {
    const Q = this.Q, s = mir ? -1 : 1, k = 5.2, X = D.F, wt = D.W[tag], F = this.fv, B = this.bv2 || Q, L = mir ? 1 : 0, P = this.P, fl = P[16 + L * 4], fr = P[20 - L * 4]; let tr = 1;
    const put = (i, a, b, c) => { Q[i] = a * s; Q[i + 1] = b; Q[i + 2] = c; }, fill = r => { tr = r; for (let i = 0; i < 3; i++) { const t = .2 * (i + 1), e = (1 - Math.exp(-k * t)) / k, yy = dy * (1 - Math.exp(-5.5 * t)); Q[i * 4] = (w.x * t + (v.x - w.x) * e) * s / r; Q[i * 4 + 1] = (w.z * t + (v.z - w.z) * e) / r; Q[i * 4 + 2] = Math.sin(yy) * s; Q[i * 4 + 3] = Math.cos(yy); } put(18, F[L * 3] / r, F[L * 3 + 1] / r, F[L * 3 + 2] / r); put(21, F[3 - L * 3] / r, F[4 - L * 3] / r, F[5 - L * 3] / r); put(24, F[6] / r, F[7] / r, F[8] / r); put(30, B[0] / r, B[1] / r, B[2] / r); };
    put(12, fl.x, fl.y, fl.z); put(15, fr.x, fr.y, fr.z); put(27, this.bal[0], this.bal[1], this.bal[2]);
    const cost = (f, lim) => { let c = 0; const o = f * W; for (let i = 0; i < W; i++) { const d = (X[o + i] - Q[i]) * wt[i]; c += d * d; if (c > lim) return c; } return c; }, cur = !this.name && this.tag === tag && this.mir === mir, cl = D.list[D.at[Math.min(D.n - 1, this.f | 0)]], left = cl.o + cl.n - 1 - this.f;
    const calm = Math.hypot(w.x, w.z) < .3 && Math.abs(dy) < .4; this.calmT = calm ? this.calmT + 1 : 0; const only = this.calmT > 3; if (only && cur && cl.still && left > 6) { this.cost = 0; this.tag = tag; return; } let best = 1e9, at = -1, rate = 1; if (cur && left > 6) { fill(this.base || 1); best = cost(this.f | 0, 1e9) * .78 - (calm ? (cl.still ? 3.5 : .6) : .3); }
    for (const r of Math.hypot(w.x, w.z) + Math.hypot(v.x, v.z) > 1 ? RATES : ONE) { fill(r); const p0 = 1.2 * Math.abs(Math.log(r)); for (const c of D.db[tag]) { if (only && !c.still) continue; const pen = p0 - (c.still && calm ? 2 : 0); const e = c.o + c.n - 9; for (let f = c.o; f < e; f++) { if (cur && r === (this.base || 1) && Math.abs(f - this.f) < 7) continue; const x = cost(f, best - pen) + pen; if (x < best) { best = x; at = f; rate = r; } } } }
    this.tag = tag; if (at >= 0) { this.rate = this.base = rate; this.cut(at, mir, .11); } this.cost = best; void tr;
  }
  // ctx: pos, yaw (world), then for footwork: tag, mir, v, w, dy
  update(dt, ctx) { this.advance(dt, ctx); this.solve(dt, ctx); }
  advance(dt, ctx) {
    if (!this.name) { this.cool -= dt; const cl = D.list[D.at[Math.min(D.n - 1, this.f | 0)]], end = this.f >= cl.o + cl.n - 2.5; if (this.cool <= 0 || end || this.force || ctx.tag !== this.tag || ctx.mir !== this.mir) { this.force = false; this.cool = .11; this.match(ctx.tag, ctx.mir, ctx.v, ctx.w, ctx.dy); } const e = Math.min(cl.o + cl.n - 1, (this.f | 0) + 6), i = Math.max(cl.o, e - 12), sp = Math.hypot(D.path[e * 3] - D.path[i * 3], D.path[e * 3 + 1] - D.path[i * 3 + 1]) * 30 / (e - i), v = Math.hypot(ctx.v.x, ctx.v.z), r = sp > .8 && v > .8 ? Math.max(.7, Math.min(1.45, v / sp)) : 1; this.rate += (r - this.rate) * Math.min(1, dt * 7); }
    const c = D.list[D.at[Math.min(D.n - 1, this.f | 0)]]; if (!this.paused) this.f += dt * 30 * this.rate; const e = c.o + c.n - 1.001; if (this.f > e) this.f = c.loop && this.name ? c.o + (this.f - e) : e;
  }
  solve(dt, ctx) {
    this.sample(this.f, this.mir, this.src, this.sp, this.sb); decay(this.off, this.ofv, N * 3, this.half, dt); decay(this.po, this.pv, 3, this.half, dt); decay(this.bo, this.bv, 3, this.half * 1.1, dt); const q = this.q; this.last.set(q); this.pl.set(this.pel); this.bl.set(this.bal); this.dt0 = dt;
    for (let i = 0; i < N; i++) qmul(q, qexp(this.off, i * 3), this.src, 0, i * 4, i * 4); for (let k = 0; k < 3; k++) { this.pel[k] = this.sp[k] + this.po[k]; this.bal[k] = this.sb[k] + this.bo[k]; } if (this.bal[1] < .121) this.bal[1] = .121; const fi = Math.min(D.n - 1, Math.round(this.f)), h = D.hold[fi]; this.hold = h < 0 || h > 1 || !this.mir ? h : 1 - h; let con = D.con[fi]; if (this.mir) con = (con & 1) << 1 | con >> 1;
    this.o.set(q); this.op.set(this.pel); this.ob.set(this.bal); this.fk(); const lo = this.low += ((ctx.low || 0) - this.low) * Math.min(1, dt * 6); const w0 = this.wd || 0, wd = this.wd = w0 + ((ctx.wide || 0) - w0) * Math.min(1, dt * 7), dw = wd - w0; this.lift = dt > 0 ? Math.min(.05, Math.abs(dw) / dt * .16) : 0; if (Math.abs(dw) > 1e-5) { const y = ctx.yaw, C = Math.cos(y), S = Math.sin(y); for (const s of [0, 1]) { const f = this.foot[s], x = s ? -dw : dw, z = (s ^ (this.mir ? 1 : 0) ? -.75 : .95) * dw; f.lock.x += x * C + z * S; f.lock.z += -x * S + z * C; } } if (lo > .004 || wd > .004) this.crouch(lo, wd); this.tilt(ctx, dt); this.feet(con, ctx, dt); this.stance(ctx, dt); this.gaze(ctx, dt); this.reach(ctx, dt); this.grip(ctx); if (ctx.has) this.palms(dt); else this.w0 = this.w1 = 0; this.write(dt, ctx);
    const F = this.fv, P = this.P, inv = 1 / Math.max(dt, 1 / 240); for (let i = 0; i < 2; i++) { const p = P[16 + i * 4], o = this.foot[i].prev; if (dt > 0) { F[i * 3] = (p.x - o.x) * inv; F[i * 3 + 1] = (p.y - o.y) * inv; F[i * 3 + 2] = (p.z - o.z) * inv; } o.copy(p); } if (dt > 0) { this.bv2 ??= new Float32Array(3); for (let k = 0; k < 3; k++) { F[6 + k] = (this.pel[k] - this.pl[k]) * inv; this.bv2[k] = (this.bal[k] - this.bl[k]) * inv; } }
    const y = ctx.yaw, C = Math.cos(y) * this.k, Sn = Math.sin(y) * this.k; this.ball.set(ctx.pos.x + this.ob[0] * C + this.ob[2] * Sn, Math.max(.121, .121 + (this.ob[1] - .121) * this.k + this.up), ctx.pos.z - this.ob[0] * Sn + this.ob[2] * C);
  }
  fk(from = 0) { const { G, P, o: q } = this; for (let i = from; i < N; i++) { const p = D.par[i]; G[i].set(q[i * 4], q[i * 4 + 1], q[i * 4 + 2], q[i * 4 + 3]); if (p < 0) P[i].set(this.op[0], this.op[1], this.op[2]); else { G[i].premultiply(G[p]); P[i].copy(this.O[i]).applyQuaternion(G[p]).add(P[p]); } } }
  feet(con, ctx, dt) {
    const y = ctx.yaw, k = this.k, C = Math.cos(y) * k, Sn = Math.sin(y) * k, c1 = C / k / k, s1 = Sn / k / k, fl = .012 - this.up / k, { G, P } = this;
    for (let s = 0; s < 2; s++) {
      const F = this.foot[s], A = P[16 + s * 4], B = P[17 + s * 4], wx = ctx.pos.x + B.x * C + B.z * Sn, wz = ctx.pos.z - B.x * Sn + B.z * C, on = (con >> s & 1) && B.y < .075 && !(F.up > 0); if (F.up > 0) F.up -= dt; if (on) { if (!F.on) { F.on = true; F.lock.set(wx + F.o.x, 0, wz + F.o.z); } F.o.set(F.lock.x - wx, 0, F.lock.z - wz); const l = F.o.length(); if (l > .19) { F.o.multiplyScalar(.19 / l); F.on = false; F.up = .15; } } else { F.on = false; F.o.multiplyScalar(Math.exp(-dt * 11)); }
      const ox = F.o.x * c1 - F.o.z * s1, oz = F.o.x * s1 + F.o.z * c1; let oy = 0; const low = P[17 + s * 4].y; if (low < fl) oy = fl - low; oy += this.lift * (s ? 1 : .6); if (F.up > 0) oy += .05 * Math.sin(Math.PI * Math.min(1, F.up / .15)); if (ox * ox + oz * oz + oy * oy > 1e-6) this.leg(14 + s * 4, T0.set(A.x + ox, A.y + oy, A.z + oz)); void G;
    }
  }
  // standing: feet at least a hip apart and each knee over its own toes, so the legs never look crossed
  stance(ctx, dt) {
    const v = Math.hypot(ctx.v.x, ctx.v.z), on = this.name ? 0 : 1 - Math.max(0, Math.min(1, (v - .6) / 1.5)), w0 = this.sw = this.sw === undefined || !dt ? on : this.sw + (on - this.sw) * Math.min(1, dt * 7); if (w0 < .01) return; const w = w0 * w0 * (3 - 2 * w0), { P, G, o: q } = this, X = c3.subVectors(P[14], P[18]).setY(0).normalize();
    const need = (.25 - b3.subVectors(P[16], P[20]).dot(X)) * w; if (need > .002) { this.leg(14, T0.copy(P[16]).addScaledVector(X, need / 2)); this.leg(18, T0.copy(P[20]).addScaledVector(X, -need / 2)); }
    for (const [i, s] of [[14, 1], [18, -1]]) {
      const H = P[i], K = P[i + 1], A = P[i + 2]; dv.subVectors(A, H).normalize(); a1.subVectors(K, H); nv.copy(a1).addScaledVector(dv, -a1.dot(dv)); const bend = nv.length(); if (bend < .004) continue; b1.subVectors(P[i + 3], A).setY(0).normalize().multiplyScalar(.75); b1.x -= X.z * .45; b1.z += X.x * .45; b1.addScaledVector(X, s * .16); b1.addScaledVector(dv, -b1.dot(dv)).normalize(); nv.divideScalar(bend);
      const a = Math.atan2(b2.crossVectors(nv, b1).dot(dv), nv.dot(b1)) * w * Math.min(1, bend / .03); if (Math.abs(a) < .003) continue; q1.setFromAxisAngle(dv, a); G[i].premultiply(q1); G[i + 1].premultiply(q1); K.copy(H).add(a1.applyQuaternion(q1));
      for (const [k, par] of [[i, D.par[i]], [i + 1, i], [i + 2, i + 1]]) { q2.copy(G[par]).invert().multiply(G[k]); q[k * 4] = q2.x; q[k * 4 + 1] = q2.y; q[k * 4 + 2] = q2.z; q[k * 4 + 3] = q2.w; }
    }
  }
  crouch(d, w) {                                                  // sink the hips, lean in; ankles stay where they are
    const { P, o: q } = this, l = AK[0].copy(P[16]), r = AK[1].copy(P[20]), m = this.mir ? 1 : 0; l.x += w; r.x -= w; l.z += w * (m ? -.75 : .95); r.z += w * (m ? .95 : -.75); this.op[1] -= d; q1.setFromAxisAngle(a1.set(1, 0, 0), d * 1.5); for (const [i, k] of [[1, 1], [2, 1], [4, -1]]) { T1q.set(q[i * 4], q[i * 4 + 1], q[i * 4 + 2], q[i * 4 + 3]); if (k > 0) T1q.multiply(q1); else T1q.multiply(q2.copy(q1).invert()); q[i * 4] = T1q.x; q[i * 4 + 1] = T1q.y; q[i * 4 + 2] = T1q.z; q[i * 4 + 3] = T1q.w; }
    this.fk(); this.leg(14, T0.copy(l)); this.leg(18, T0.copy(r)); if (this.ob[1] < 1.25) this.ob[1] -= (this.ob[1] - .121) * d / .85 * Math.min(1, (1.25 - this.ob[1]) * 5);
  }
  tilt(ctx, dt) {                                               // the whole body leans into a start, a stop or a turn; feet stay planted
    const k = Math.min(1, dt * 7), x = this.tx = (this.tx || 0) + ((ctx.lx || 0) - (this.tx || 0)) * k, z = this.tz = (this.tz || 0) + ((ctx.lz || 0) - (this.tz || 0)) * k, a = Math.hypot(x, z); if (a < .004) return; const { G, P, o: q } = this, l = AK[0].copy(P[16]), r = AK[1].copy(P[20]); this.op[0] += x * .62; this.op[2] += z * .62; this.op[1] -= a * a * .9;
    q2.setFromAxisAngle(a1.set(z / a, 0, -x / a), a * .52); for (const i of [1, 2]) { const p = G[D.par[i]]; q3.copy(p).invert().multiply(q2).multiply(p); T1q.set(q[i * 4], q[i * 4 + 1], q[i * 4 + 2], q[i * 4 + 3]).premultiply(q3); q[i * 4] = T1q.x; q[i * 4 + 1] = T1q.y; q[i * 4 + 2] = T1q.z; q[i * 4 + 3] = T1q.w; } this.fk(); this.leg(14, T0.copy(l)); this.leg(18, T0.copy(r));
  }
  reach(ctx, dt) {                                              // a hand up in the shooter's face
    const on = !!ctx.reach && !this.name, w = this.rw = Math.max(0, Math.min(1, (this.rw || 0) + (on ? dt * 5 : -dt * 4))); if (w < .02) return; const { P } = this; if (on) { const y = ctx.yaw, C = Math.cos(y) / this.k, S = Math.sin(y) / this.k, dx = ctx.reach.x - ctx.pos.x, dz = ctx.reach.z - ctx.pos.z; this.rt ??= V(); this.rt.set(dx * C - dz * S, ctx.reach.y / this.k, dx * S + dz * C); if (ctx.arm) this.rh = ctx.arm; else if (this.rh === undefined || w < .1) this.rh = this.rt.x > 0 ? 7 : 11; }
    const i = this.rh, H = P[i], L = this.O[i + 1].length() + this.O[i + 2].length(), e = w * w * (3 - 2 * w), B = c3.copy(P[i + 2]); b3.copy(this.rt).sub(H); const hz = Math.hypot(b3.x, b3.z), f = Math.min(1, .30 / Math.max(.01, hz)); b3.x *= f; b3.z *= f; b3.multiplyScalar(Math.min(1, L * .95 / Math.max(.1, b3.length()))).add(H); B.lerp(b3, e); B.x += (i === 7 ? 1 : -1) * .22 * Math.sin(Math.PI * e); B.z += .12 * Math.sin(Math.PI * e); this.leg(i, T0.copy(B));
  }
  grip(ctx) {                                                   // hanging on the rim: the wrists stay on the iron, the body swings below
    const g = ctx.grip; if (!g || g.w < .01) return; const { P } = this, y = ctx.yaw, C = Math.cos(y) / this.k, S = Math.sin(y) / this.k;
    for (const i of [7, 11]) { const q = g[i]; if (!q) continue; const dx = q.x - ctx.pos.x, dz = q.z - ctx.pos.z; b3.set(dx * C - dz * S, (q.y - this.up) / this.k, dx * S + dz * C); T0.copy(P[i + 2]).lerp(b3, g.w); this.leg(i, T0); }
  }
  leg(i, T) {                                                  // two-bone reach, knee keeps pointing where it did
    const { G, P, o: q } = this, H = P[i], K = P[i + 1], A = P[i + 2], L1 = this.O[i + 1].length(), L2 = this.O[i + 2].length(); dv.subVectors(T, H); let L = dv.length(); const mx = (L1 + L2) * .998; if (L > mx) { T.copy(H).addScaledVector(dv, mx / L); L = mx; dv.subVectors(T, H); } dv.divideScalar(L); a1.subVectors(K, H); nv.copy(a1).addScaledVector(dv, -a1.dot(dv)); if (nv.lengthSq() < 1e-6) nv.set(0, 0, 1); nv.normalize();
    const c = Math.max(-1, Math.min(1, (L1 * L1 + L * L - L2 * L2) / (2 * L1 * L))), nk = b1.copy(H).addScaledVector(dv, L1 * c).addScaledVector(nv, L1 * Math.sqrt(1 - c * c)); q1.setFromUnitVectors(a1.normalize(), b2.subVectors(nk, H).normalize()); const gf = q3.copy(G[i + 2]); G[i].premultiply(q1); a1.subVectors(A, K).applyQuaternion(q1).normalize(); q2.setFromUnitVectors(a1, b2.subVectors(T, nk).normalize()); G[i + 1].premultiply(q1).premultiply(q2); P[i + 1].copy(nk); P[i + 2].copy(T);
    const put = (k, g, p) => { q1.copy(p).invert().multiply(g); q[k * 4] = q1.x; q[k * 4 + 1] = q1.y; q[k * 4 + 2] = q1.z; q[k * 4 + 3] = q1.w; }; put(i, G[i], G[D.par[i]]); put(i + 1, G[i + 1], G[i]); put(i + 2, gf, G[i + 1]); G[i + 2].copy(gf); if (i > 13) P[i + 3].copy(D.off[i + 3]).applyQuaternion(gf).add(T);
  }
  palms(dt) {                                                  // the hand that has the ball lies on it: wrist turned towards it, palm on the leather
    const { P, G, ob } = this, h = this.hold; for (const [k, i, e] of [['w0', 7, 0], ['w1', 11, 1]]) {
      const on = h === 2 || h === e, L = this.pm[e], r = .121 / this.k; let w = this[k] = Math.max(0, Math.min(1, (this[k] || 0) + (on ? dt * 11 : -dt * 11))); b3.set(ob[0], ob[1], ob[2]).sub(P[i + 2]); const d = b3.length(); if (d > .62 || w < .02 && d > .30) continue; w = w * w * (3 - 2 * w);
      const u = c3.copy(L.f).multiplyScalar(.082).addScaledVector(L.n, r + .021), t = u.length(); u.divideScalar(t).applyQuaternion(G[i + 2]); b3.divideScalar(Math.max(d, .001)); const a = Math.acos(Math.max(-1, Math.min(1, u.dot(b3)))); const near = Math.max(w, .85 * Math.max(0, Math.min(1, (.33 - d) / .12))); if (near > .02) { q1.setFromUnitVectors(u, b3); q2.identity().slerp(q1, near * Math.min(.62, .95 / Math.max(a, .001))); G[i + 2].premultiply(q2); u.applyQuaternion(q2); } if (w > .02) { T0.set(ob[0], ob[1], ob[2]).addScaledVector(u, -t); T0.lerpVectors(P[i + 2], T0, w); } else T0.copy(P[i + 2]);
      // a hand that only comes near never goes through the ball
      if (w < .98) { b1.copy(L.f).applyQuaternion(G[i + 2]); a1.set(T0.x - ob[0], T0.y - ob[1], T0.z - ob[2]); const s = Math.max(.03, Math.min(.18, -a1.dot(b1))); a1.addScaledVector(b1, s); let n = a1.length(); const m = r + .020; if (n < m) { if (n < .02) a1.copy(L.n).negate().applyQuaternion(G[i + 2]).multiplyScalar(n = .02); T0.addScaledVector(a1, (m - n) / n * (1 - w)); } else if (w < .02) continue; }
      this.leg(i, T0); }
  }
  // a ball arriving from outside: start from where it really is, the difference melts away
  catchBall(p, pos, yaw) { const x = p.x - pos.x, z = p.z - pos.z, C = Math.cos(yaw) / this.k, S = Math.sin(yaw) / this.k; this.bal[0] = this.bl[0] = x * C - z * S; this.bal[1] = this.bl[1] = p.y / this.k; this.bal[2] = this.bl[2] = x * S + z * C; this.force = true; }
  // caught in the middle of a clip: what still separates it from the hands melts away
  meet(p, pos, yaw) { const x = p.x - pos.x, z = p.z - pos.z, C = Math.cos(yaw) / this.k, S = Math.sin(yaw) / this.k, q = [x * C - z * S, .121 + (p.y - .121 - this.up) / this.k, x * S + z * C]; for (let k = 0; k < 3; k++) { this.bal[k] = this.bl[k] = q[k]; this.bo[k] = q[k] - this.sb[k]; this.bv[k] = 0; } }
  gaze(ctx, dt) {                                              // turn neck and head towards what matters
    const { G, P, o: q } = this; let ty = 0, tp = 0; if (ctx.look) { const y = ctx.yaw, C = Math.cos(y) / this.k, Sn = Math.sin(y) / this.k, dx = ctx.look.x - ctx.pos.x, dz = ctx.look.z - ctx.pos.z, x = dx * C - dz * Sn - P[5].x, z = dx * Sn + dz * C - P[5].z, h = (ctx.look.y - this.up) / this.k - P[5].y - .05; a1.set(0, 0, 1).applyQuaternion(G[5]); let a = Math.atan2(x, z) - Math.atan2(a1.x, a1.z); if (a > Math.PI) a -= 2 * Math.PI; if (a < -Math.PI) a += 2 * Math.PI; const k = ctx.lookK ?? 1; if (Math.abs(a) < 2.2) ty = Math.max(-1.0, Math.min(1.0, a)) * k; tp = Math.max(-.5, Math.min(.6, Math.asin(Math.max(-.9, Math.min(.9, a1.y))) - Math.atan2(h, Math.hypot(x, z)))) * k; }
    const s = Math.min(1, dt * 7); this.ly += (ty - this.ly) * s; this.lp += (tp - this.lp) * s; if (Math.abs(this.ly) + Math.abs(this.lp) < .002) return;
    for (const [i, k] of [[4, .45], [5, .55]]) { a1.set(0, 1, 0); q1.setFromAxisAngle(a1, this.ly * k); b2.set(1, 0, 0).applyQuaternion(G[5]).setY(0).normalize(); q2.setFromAxisAngle(b2, this.lp * k); q1.multiply(q2); const p = G[D.par[i]]; q3.copy(p).invert().multiply(q1).multiply(p); T1q.set(q[i * 4], q[i * 4 + 1], q[i * 4 + 2], q[i * 4 + 3]).premultiply(q3); q[i * 4] = T1q.x; q[i * 4 + 1] = T1q.y; q[i * 4 + 2] = T1q.z; q[i * 4 + 3] = T1q.w; }
    this.fk(4); // arms unchanged, head and neck refreshed
  }
  write(dt, ctx) {
    const q = this.o; for (let i = 0; i < N; i++) this.bones[i].quaternion.set(q[i * 4], q[i * 4 + 1], q[i * 4 + 2], q[i * 4 + 3]).normalize(); this.bones[0].position.set(this.op[0], this.op[1], this.op[2]);
    const near = h => { const p = this.P[h ? 13 : 9], d = Math.hypot(p.x - this.ob[0], p.y - this.ob[1], p.z - this.ob[2]); return ctx.has && d < .30 ? 'ball' : ctx.grip && ctx.grip.w > .1 && ctx.grip[h ? 11 : 7] ? 'hook' : ctx.fist ? 'fist' : ctx.tag === 'g' && !this.name || ctx.open ? 'open' : 'rest'; }, s = Math.min(1, dt * 14 + (this.f0 ? 0 : 1)); this.f0 = 1; const fg = this.name && this.c.fing && this.fr > 4 && this.fr < this.c.n - 8 && this.c.fing, P = fg ? [HAND[fg[this.mir ? 1 : 0]], HAND[fg[this.mir ? 0 : 1]]] : [HAND[near(0)], HAND[near(1)]];
    for (const f of this.fg) { f.v += (P[f.h][f.i][f.k] - f.v) * s; q1.setFromAxisAngle(f.ax, f.v); if (f.sp) { q2.setFromAxisAngle(f.palm, f.sp); q1.premultiply(q2); } f.b.quaternion.copy(q1); }
  }
}
const AK = [V(), V()], b3 = V(), c3 = V(), T0 = V(), dv = V(), a1 = V(), b1 = V(), b2 = V(), nv = V(), q1 = Qn(), q2 = Qn(), q3 = Qn(), T1q = Qn();
