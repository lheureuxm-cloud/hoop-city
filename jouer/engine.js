// Players, ball, rules and rival brain. Online, each side runs its own player; whoever last held the ball decides what happens to it.
import * as THREE from 'three';
import * as CAM from './cam.js';
import { steer, swing, pace } from './drive.js';
import { step as fly, plan, H as TICK } from './ballsim.js';
import { O as OPT, arcade, onOpt } from './opts.js';
import { FPS, BR, RIM, RR, ARC, SIDE, MID, BOARD, G, $, V, clamp, lerp, rnd, damp, smooth, pick, flat, yawTo, calm, store } from './util.js';
import { Body, clean, item, BASE, BOTS, Q, TIME } from './look.js';
import { FILL, DETAIL } from './shade.js';
import { Motion, setup as setupMotion, clipInfo, startYaw, pathAt as path0, ballAt as ball0, pelAt } from './motion.js';
import { traits, START } from './build.js';
import { Arena, Crowd } from './arena.js';
import { Post } from './post.js';
import { BallCoat } from './balls.js';
import { texture } from './assets.js';
import { Shine } from './shine.js';
import { Aura, Wake } from './aura.js';
import { snd } from './sound.js';
import { Book } from './stats.js';
import * as TEAM from './team.js';
import { LEVELS, CLOCK, TIRE, REST, legs, pressure, zone, squeeze, clean_, loose, layin, denied, traffic, POSTER, fumble, reach, ankles, fool, lost } from './rules.js';

const REL = 20 / FPS, SX = 8.1, ZN = -7.6, ZF = 7.4;          // shot release, edges of the playing area
// dribble moves: clips when standing [name, speed], clips at a run, hand change, chance to break ankles. `rim`: always squared up to the hoop
export const MV = {
  Cross: { c: [['VSnap', 1.1], ['VCross', 1.05]], r: [['VDrive', 1.05], ['RunCross', 1.12]], sw: 1, ank: .34, l: 'Cross' }, Between: { c: [['RBetween', 1.12], ['RBetween2', 1.12]], r: [['BetweenRun', 1.05]], sw: 1, ank: .32, l: 'Entre les jambes' }, Behind: { c: [['RBehind', 1.15]], r: [['Wrap', 1.1]], sw: 1, ank: .38, l: 'Dans le dos' },
  Spin: { c: [['RSpin', 1.12]], r: [['RSpin', 1.16]], sw: 1, ank: .34, l: 'Spin move' }, HalfSpin: { c: [['VHalf', 1.1]], sw: 1, ank: .40, l: 'Demi-spin' }, LegSpin: { c: [['RLegSpin', 1.12]], sw: 1, ank: .42, l: 'Jambes spin' }, Hesi: { c: [['VHesi', 1.05]], sw: 0, ank: .28, l: 'Hésitation' }, HesiCross: { c: [['VHang', 1.08]], r: [['HesiCross', 1.2]], sw: 1, ank: .44, l: 'Hési cross' },
  InOut: { c: [['InOut', 1.15]], r: [['InOutRun', 1.12]], sw: 0, ank: .30, l: 'In and out' }, Double: { c: [['RDouble', 1.18], ['VSize', 1.12]], r: [['DoubleRun', 1.12]], sw: 0, ank: .44, l: 'Double entre les jambes' }, Shamm: { c: [['Shamm', 1.2]], sw: 1, ank: .46, l: 'Shammgod' },
  StepBack: { c: [['StepBack', 1.15]], sw: 0, ank: .36, l: 'Step back', rim: 1 }, BackStep: { c: [['BackStep', 1.15]], sw: 1, ank: .42, l: 'Step back dans le dos', rim: 1 }, Snatch: { c: [['Snatch', 1.2]], sw: 1, ank: .40, l: 'Snatch back', rim: 1 }, SideStep: { c: [['SideStep', 1.15]], sw: 0, ank: .34, l: 'Side step', rim: 1 }, SideOut: { c: [['SideOut', 1.15]], sw: 0, ank: .34, l: 'Side step', rim: 1 },
};
Object.assign(MV, {
  Under: { c: [['Under', 1.2]], sw: 1, ank: .42, l: 'Sous la jambe' }, Flash: { c: [['VFlash', 1.1]], sw: 0, ank: .40, l: 'Cross éclair' }, Pound: { c: [['VPush', 1.1]], sw: 0, ank: .30, l: 'Dribble porté' }, Killer: { c: [['VKiller', 1.08]], sw: 0, ank: .52, l: 'Killer cross' },
  // two moves in one gesture: the second one follows by itself. first: the one it opens with
  BackCross: { first: 'Behind', next: 'Cross', ank: .36, l: 'Dos cross' }, LegBack: { first: 'Between', next: 'Behind', ank: .36, l: 'Jambes dos' }, LegStep: { first: 'Between', next: 'StepBack', ank: .34, l: 'Jambes step back' }, SpinStep: { first: 'HalfSpin', next: 'StepBack', ank: .40, l: 'Spin step back', rim: 1 },
});
for (const m of Object.values(MV)) if (m.first) { const f = MV[m.first]; m.c = f.c; m.r = f.r; m.sw = f.sw; }
const SPACE = ['StepBack', 'BackStep', 'Snatch', 'SideStep', 'SideOut'], STOP = ['Hesi', 'Pound'];   // moves that open room for a shot, moves that freeze the defender. All the others send him to the side the ball has just left
// ways to finish near the hoop: distance from the rim at release, height of the arc, base chance, help against a defender
const LAY = { SpinLay: { top: 3.66, k: .92, h: .22, l: 'Spin layup' }, HookLay: { top: 3.80, k: .90, h: .26, l: 'Spin et bras roulé' }, Layup: { top: 3.62, k: .95, h: 0, l: 'Layup' }, Finger: { top: 3.78, k: .97, h: 0, l: 'Finger roll' }, Euro: { top: 3.62, k: .92, h: .14, l: 'Euro step' }, Floater: { top: 4.6, k: .80, h: .20, l: 'Floater' }, RevLay: { top: 3.66, k: .92, h: .12, l: 'Layup renversé' }, Scoop: { top: 3.72, k: .92, h: .16, l: 'Scoop' }, Shield: { top: 3.70, k: .92, h: .20, l: 'Layup protégé' } };
const TWO = { DunkTwo: 1, DoublePump: 1, Reverse: 1, WindTwo: 1, HangTwo: 1 };
export const DK = { Dunk: 1, DunkTwo: 1, Tomahawk: 1, DoublePump: 1, Windmill: 1, Reverse: 1, Spin360: 1, Cradle: 1, EastBay: 1, Glide: 1, WindTwo: 1, Spin360W: 1, HangOne: 1, HangTwo: 1, SideMill: 1, LeanCradle: 1 };

// ------------------------------------------------------------------ renderer + scene
{ const small = matchMedia('(pointer: coarse)').matches && Math.min(screen.width, screen.height) < 900, weak = (navigator.deviceMemory || 8) <= 3; Q.high = !small && !weak; Q.level = Q.high ? 2 : weak ? 0 : 1; Q.auto = Q.level; const w = { bas: 0, moyen: 1, haut: 2 }[OPT.gfx]; if (w !== undefined) { Q.high = w > 1; Q.level = w; } Q.top = Q.level; DETAIL.value = Q.level ? 1 : 0; }
export const canvas = $('c'), renderer = new THREE.WebGLRenderer({ canvas, antialias: !Q.level, powerPreference: 'high-performance' }), post = new Post(renderer); post.level = Q.level;
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.25; renderer.shadowMap.enabled = true; renderer.shadowMap.type = Q.high ? THREE.PCFSoftShadowMap : THREE.PCFShadowMap;
export const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(36, 1, .3, 160); scene.background = new THREE.Color('#0b0e18'); scene.fog = new THREE.FogExp2('#141626', .0042);
export const view = { ratio: Math.min(devicePixelRatio || 1, OPT.gfx === 'auto' ? Q.high ? 1.75 : 1.6 : [1, 1.35, 1.75][Q.level]), ox: 0, oy: 0 };
export function fit() { const w = innerWidth, h = innerHeight; renderer.setPixelRatio(view.ratio); renderer.setSize(w, h, false); post.size(canvas.width, canvas.height); cam.aspect = w / h; shift(); cam.updateProjectionMatrix(); }
export function shift(x = view.ox, y = view.oy) { view.ox = x; view.oy = y; const w = innerWidth, h = innerHeight; if (x || y) cam.setViewOffset(w, h, -x * w, -y * h, w, h); else cam.clearViewOffset(); }
addEventListener('resize', fit); fit();
export function draw() { if (!hero) return; cam.updateMatrixWorld(); if (arena.mirror && Q.level > 1) arena.mirror.render(renderer, scene, cam, [...arena.hide, arena.fence, aid.g, aid2.g, ...aids.map(a => a.g), ring].filter(Boolean)); post.render(scene, cam, now); }
// the choice of the player; what the page was not built with comes at the next start
const fill_ = () => { if (arena?.T.salle && arena.crowd) arena.crowd.m.geometry.instanceCount = Math.round(arena.P.seats.length * [.42, .68, 1][Q.level]); };   // a small phone draws the seats one really sees
export function quality() { const w = { bas: 0, moyen: 1, haut: 2 }[OPT.gfx] ?? Q.auto; view.ratio = Math.min(devicePixelRatio || 1, [1, 1.35, 1.75][w]); Q.level = post.level = Math.min(w, Q.top); DETAIL.value = Q.level ? 1 : 0; if (arena?.mirror) arena.floor.material.userData.u.uWet.value = Q.level > 1 ? 1 : 0; fill_(); fit(); return w <= Q.top; }
export function lower() { if (Q.level > 1 && arena.mirror) { arena.floor.material.userData.u.uWet.value = 0; Q.level = post.level = 1; } else if (Q.level === 1) Q.level = post.level = 0; fit(); }   // slower machines give up the extras first

// ------------------------------------------------------------------ players
// captured paths, at the size of the player who follows them
const sized = (q, k) => { q.x *= k; q.z *= k; return q; }, pathAt = (p, n, f, m) => sized(path0(n, f, m), p.tr.k), ballAt = (p, n, f, m) => sized(ball0(n, f, m), p.tr.k), tops = {};
// whatever the player's size, a dunk brings the ball to the rim: small players fly higher
function rise(p) { const n = p.clip, k = p.tr.k; if (k === 1 || !DK[n] || !p.mo.name) return 0; const c = clipInfo(n), t = tops[n] ??= { y: ball0(n, c.s).y, h: pelAt(n, c.s) }; return (1 - k) * t.y * clamp((p.mo.pel[1] - 1.1) / (t.h - 1.1), 0, 1.12); }
export class Player {
  constructor(look) { this.obj = new THREE.Group(); this.body = new Body(); this.obj.add(this.body.root); scene.add(this.obj); this.mo = new Motion(this.body); this.bone = this.body.bone; this.pos = this.obj.position; this.vel = V(); this.want = V(); this.yaw = 0; this.anim = 0; this.name = ''; this.ctx = { pos: this.pos, yaw: 0, tag: 'f', mir: 0, v: { x: 0, z: 0 }, w: { x: 0, z: 0 }, dy: 0, look: V(), lookK: .8 }; this.pv = V(); this.acc = V(); this.lv = V(); this.aura = new Aura(scene); this.wake = new Wake(scene); this.side = 0; this.mark = null; this.keep = V(); this.setBuild(START); this.dress(look); this.reset(0, 0, 0); }
  setBuild(b) { this.build = b; const t = this.tr = traits(b); this.body.fit(t.k, t.arm, t.fat); this.mo.fit(t.k, t.arm); }
  dress(l) { this.look = clean(l); this.body.wear(this.look); this.aura.wear(this.look.skin); this.wake.wear(this.look.run, this.look.rc); }
  // light and particles around the body
  glow(dt) { if (!this.active || !rich()) { if (this.lit) { this.lit = false; this.aura.hide(); this.wake.clear(); } return; } this.lit = true; this.obj.updateMatrixWorld(true); this.aura.tick(dt, this, cam); this.wake.tick(dt, this, cam); }
  reset(x, z, yaw) { this.pos.set(x, 0, z); this.vel.set(0, 0, 0); this.pv.set(0, 0, 0); this.want.set(0, 0, 0); this.yaw = this.face = yaw; this.obj.rotation.y = yaw; this.state = 'free'; this.t = 0; this.clear = false; this.cool = 0; this.combo = 0; this.lastMv = -9; this.seen = []; this.queue = null; this.boost = 0; this.hand = 0; this.lag = V(x, 0, z); this.plan = null; this.still = 0; this.react = null; this.clip = ''; this.root = null; this.sg = null; this.sgT = 0; this.joy = null; this.en ??= 1; this.met = this.down = this.post = false; this.mo.paused = false; this.gs = 0; this.vr = ''; this.oop = null; this.bit = this.cut = null; this.won = -9; this.wq = 0; this.book ??= {}; for (const k in this.book) this.book[k] *= .5; this.lnx = this.lnz = 0; this.wy = 0; this.pl = null; this.sprint = 0; this.cutT = 0; this.spot = null; this.give = null; this.fed = -9; this.sx = this.sz = 0; this.fut = null; this.mo.snapTo('f', 0); this.wake.clear(); }
  // one captured clip; the body then travels with it (see ride)
  play(n, { mir = 0, speed = 1, half = .085, at = 0 } = {}) { this.mo.play(n, { mir, speed, half, at }); this.clip = n; this.spd = speed; this.cm = mir; this.at = at; this.anim++; const p = pathAt(this, n, at, mir); this.root = { x: p.x, z: p.z, yaw: p.yaw, base: this.yaw - p.yaw }; }
  free() { this.sg = null; this.go('free'); this.clip = ''; this.root = null; this.mo.stopClip(); }
  get fr() { return this.mo.fr; }
  get busy() { return this.state !== 'free'; }
  get foe() { return this.mark || (this === hero ? rival : hero); }
  get active() { return this.obj.visible; }
  get far() { return M.mode === 'net' && this === rival; }
  handAt(out) { return out.copy(this.mo.ball); }
  palm(i, out) { const p = this.mo.P[i ? 13 : 9], k = this.tr.k, C = Math.cos(this.yaw) * k, S = Math.sin(this.yaw) * k; return out.set(this.pos.x + p.x * C + p.z * S, p.y * k + this.mo.up, this.pos.z - p.x * S + p.z * C); }
  go(s) { if (this.sg) { this.sg = null; if (s === 'free') { this.clip = ''; this.root = null; this.mo.stopClip(); } } this.state = s; this.t = 0; }
}
class Ball {
  constructor(m, imgs) { this.m = m; scene.add(m); let mesh; m.traverse(o => { if (o.isMesh) { o.castShadow = true; o.scale.setScalar(BR / .168); mesh = o; } }); this.tex = { crown: mesh.material.map }; this.imgs = imgs; this.coat = new BallCoat(scene, mesh, id => this.map(id)); this.p = m.position; this.sim = {}; this.v = V(); this.w = V(); this.holder = null; this.state = 'dead'; this.shot = null; this.lastBy = null; this.noPick = null; this.noT = 0; this.acc = 0; this.low = false; this.hq = new THREE.Quaternion(); this.hh = -1; }
  map(id) { const im = this.imgs['ball_' + id]; if (id !== 'crown' && im) this.tex[id] ??= texture(im, true); return this.tex[id] || this.tex.crown; }
  wear(id) { this.coat.wear(id); }
  burn(dt) { this.coat.quiet = !rich(); this.coat.tick(dt, this.p, !this.holder && this.state === 'air'); }
  give(p) { this.oop = this.pass = null; this.poke = false; if (this.holder !== p) this.since = now; const from = this.holder !== p && (this.state === 'air' || this.holder) && flat(this.p, p.pos) < 2.7; this.holder = p; this.state = 'held'; this.shot = null; this.lastBy = p; this.v.set(0, 0, 0); p.still = 0; if (from) p.mo.catchBall(this.p, p.pos, p.yaw); }
  drop(v) { this.holder = this.oop = this.pass = null; this.state = 'air'; this.v.copy(v); this.w.set(rnd(-6, 6), 0, rnd(-6, 6)); this.hh = -1; }
}
// one instanced mesh for confetti, dust and sparks
const rich = () => arcade() || M.mode === 'menu';              // light, sparks and trails: in the shop and in the arcade setting only
class Fx {
  constructor(n = 200) { this.n = n; this.m = new THREE.InstancedMesh(new THREE.PlaneGeometry(.045, .03), new THREE.MeshStandardMaterial({ roughness: .6, side: THREE.DoubleSide }), n); this.m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); this.m.frustumCulled = false; this.m.receiveShadow = false; this.a = Array.from({ length: n }, () => ({ p: V(), v: V(), l: 0, d: 1, s: 1, g: 1, r: 0 })); this.i = 0; this.o = new THREE.Object3D(); const c = new THREE.Color('#fff'); for (let i = 0; i < n; i++) this.m.setColorAt(i, c); scene.add(this.m); }
  add(p, v, life, size, col, g = 1) { if (!rich() && !M.podium) return; const q = this.a[this.i]; q.p.copy(p); q.v.copy(v); q.l = q.d = life; q.s = size; q.g = g; q.r = Math.random() * 6; this.m.setColorAt(this.i, new THREE.Color(col)); this.m.instanceColor.needsUpdate = true; this.i = (this.i + 1) % this.n; }
  confetti(p, k = 60) { const c = ['#e0233f', '#ffc52e', '#ffffff', '#1d1b26', hero.look.aid]; for (let i = 0; i < k; i++) this.add(p, V(rnd(-3, 3), rnd(1, 5), rnd(-1, 4)), rnd(1.1, 2), rnd(.8, 1.6), c[i % 5], .28); }
  dust(p, k = 8) { for (let i = 0; i < k; i++) { const a = i / k * 6.28; this.add(V(p.x, .04, p.z), V(Math.cos(a) * 1.1, .35, Math.sin(a) * 1.1), .35, .5, '#8a8078', .15); } }
  trail(p, col) { this.add(V(p.x + rnd(-.2, .2), rnd(.05, .5), p.z + rnd(-.2, .2)), V(0, rnd(.1, .5), 0), .32, 1.1, col, 0); }
  tick(dt) { const o = this.o; for (let i = 0; i < this.n; i++) { const q = this.a[i]; if (q.l > 0) { q.l -= dt; q.v.y -= 9 * q.g * dt; q.v.multiplyScalar(1 - 1.2 * dt); q.p.addScaledVector(q.v, dt); if (q.p.y < .04) q.p.y = .04; o.position.copy(q.p); o.rotation.set(q.r + q.l * 5, q.l * 7, 0); o.rotation.z = q.l * 9; o.scale.setScalar(Math.max(.001, q.s * Math.min(1, q.l / q.d * 1.8))); } else o.scale.setScalar(.0001); o.updateMatrix(); this.m.setMatrixAt(i, o.matrix); } this.m.instanceMatrix.needsUpdate = true; }
}
// the dark spot where a sole touches the floor, softer as the foot leaves it
class Soles {
  constructor() { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), G = g.createRadialGradient(32, 32, 2, 32, 32, 31); G.addColorStop(0, 'rgba(0,0,0,.95)'); G.addColorStop(.45, 'rgba(0,0,0,.55)'); G.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = G; g.fillRect(0, 0, 64, 64); const t = new THREE.CanvasTexture(c); this.s = []; this.hi = new Float32Array(8); for (let i = 0; i < 10; i++) { const m = new THREE.Mesh(this.q ??= new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, color: '#000', toneMapped: false })); m.renderOrder = 1; m.visible = false; scene.add(m); this.s.push(m); } }
  // the shoe is heard when it really comes down, louder when he runs
  foot(i, p, h, x) { const H = this.hi; if (h > H[i]) H[i] = h; else if (h < .016 && H[i] > .042) { const v = Math.hypot(p.vel.x, p.vel.z), k = clamp(.12 + v * .15 + H[i] * .5, .15, 1); H[i] = 0; if (M.mode !== 'menu' && M.run && !M.podium && p.mo.up < .02) { snd.step(k * (p === hero ? 1 : .62), clamp(x / 11, -.6, .6)); if (v > 3 && Math.random() < .07) snd.squeak(.6); } } else if (h < .016) H[i] = Math.min(H[i], h); }
  put(m, x, y, z, w, l, yaw, k) { m.visible = k > .02; if (!m.visible) return; m.position.set(x, .009, z); m.rotation.y = yaw; m.scale.set(w, 1, l); m.material.opacity = k; void y; }
  tick(list, b) { let i = 0; for (const p of list) for (const j of [16, 20]) { const m = this.s[i++]; if (!p.active) { m.visible = false; continue; } const C = Math.cos(p.yaw) * p.tr.k, S = Math.sin(p.yaw) * p.tr.k, P = p.mo.P, a = P[j], t = P[j + 1], f = q => [p.pos.x + q.x * C + q.z * S, p.pos.z - q.x * S + q.z * C], [ax, az] = f(a), [tx, tz] = f(t), h = Math.max(0, Math.min(a.y - .08, t.y - .02) * p.tr.k + p.mo.up), k = clamp(1 - h / .30, 0, 1), g = 1 + h * 1.6; this.foot(i - 1, p, h, ax); this.put(m, ax * .42 + tx * .58, 0, az * .42 + tz * .58, .19 * g, .40 * g, Math.atan2(tx - ax, tz - az), .62 * k * k); } while (i < 8) this.s[i++].visible = false; const m = this.s[8], h = Math.max(0, b.y - BR), k = clamp(1 - h / 1.1, 0, 1); this.put(m, b.x, 0, b.z, .22 + h * .28, .22 + h * .28, 0, .6 * k * k); }
}
// the coloured helper the player picks in the wardrobe: ring on the ground, bouncing arrow or star overhead
class Aid {
  constructor() { this.g = new THREE.Group(); const mat = this.mat = new THREE.MeshBasicMaterial({ color: '#ffc52e', transparent: true, opacity: .9, depthWrite: false, toneMapped: false, side: THREE.DoubleSide }), top = this.topM = new THREE.MeshStandardMaterial({ color: '#ffc52e', emissive: '#ffc52e', emissiveIntensity: .55, roughness: .4 });
    this.ring = new THREE.Mesh(new THREE.RingGeometry(.455, .478, 72).rotateX(-Math.PI / 2), mat); this.tip = new THREE.Mesh(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([-.11, 0, .62, .11, 0, .62, 0, 0, .78], 3)).setIndex([0, 1, 2]), mat);
    this.arrow = new THREE.Mesh(new THREE.ConeGeometry(.075, .15, 4).rotateX(Math.PI), top); const s = new THREE.Shape(); for (let i = 0; i < 10; i++) { const r = i % 2 ? .05 : .115, a = i * Math.PI / 5; s[i ? 'lineTo' : 'moveTo'](Math.sin(a) * r, Math.cos(a) * r); } this.star = new THREE.Mesh(new THREE.ExtrudeGeometry(s, { depth: .03, bevelSize: .008, bevelThickness: .008, bevelSegments: 1 }).translate(0, 0, -.03), top); this.g.add(this.ring, this.tip, this.arrow, this.star); this.ring.renderOrder = this.tip.renderOrder = 2; scene.add(this.g); }
  tick(p, like = p) { const l = like.look, k = l.aidk, y = Math.max(p.mo.pel[1] - 1.12, 0), hat = ['crown', 'cap', 'beanie', 'bucket', 'pom', 'santa', 'cowboy', 'top', 'horns', 'party', 'cat', 'halo'].includes(l.hat) || l.skin !== 'custom' || /afro|hightop|mohawk|bun|dreadknot|puffs/.test(l.hair) ? .22 : .06; const sober = !rich(); this.g.visible = p.active && !M.replay && !M.podium && (M.mode !== 'menu' || stage.aid) && (OPT.ring === 'on' || M.mode === 'menu'); this.mat.opacity = sober ? .42 : .9; this.g.position.set(p.pos.x, 0, p.pos.z); this.mat.color.set(l.aid); this.topM.color.set(l.aid); this.topM.emissive.set(l.aid); this.ring.visible = k === 'ring' || k === 'both' || sober; this.tip.visible = this.ring.visible && !sober; this.ring.position.y = this.tip.position.y = .012; this.tip.rotation.y = p.yaw; const up = !sober && (M.mode !== 'menu' && !M.podium || stage.aid); this.arrow.visible = up && (k === 'arrow' || k === 'both'); this.star.visible = up && k === 'star'; const h = 2.2 * p.tr.k + hat + y + (calm ? 0 : Math.abs(Math.sin(now * 3.2)) * .05); this.arrow.position.y = this.star.position.y = h; this.arrow.rotation.y = this.star.rotation.y = calm ? 0 : now * 1.6; const s = 1 - Math.min(.45, y * .4); this.ring.scale.setScalar(s); }
}

// ------------------------------------------------------------------ match state
export let hero, rival, ball, fx, shine, aid, aid2, now = 0; let soles, aids = [];
export let arena, crowd; export const hooks = { over() {}, earn() {}, menu() {}, rumble() {} };
export const M = { squad: [], duo: false, mate: null, mode: 'menu', run: false, dead: true, clock: 90, score: [0, 0], made: 0, tries: 0, streak: 0, best: 0, level: store.get('level', 1), wait: null, hype: .15, net: 0, netV: 0, flick: 0, shake: 0, slow: 0, replay: null, bull: null, over: false, tip: 0, st: new Book(), ot: false, own: true, ep: 1, po: 0, ev: [], evn: 0, hold: 0, stage: 'home', preview: null, foeName: 'BOT' };
export const input = { x: 0, z: 0, a: false, b: false }; const W = { x: 0, z: 0 };
const auth = () => M.mode !== 'net' || M.own;
export const isThree = p => Math.abs(p.x) > SIDE || Math.hypot(p.x, p.z - RIM.z) > ARC;
export function say(t, sub = '', perf) { const e = $('say'); e.classList.remove('go'); e.classList.toggle('perf', !!perf); e.textContent = t; if (sub) { const s = document.createElement('small'); s.textContent = sub; e.append(s); } void e.offsetWidth; e.classList.add('go'); }
function project(v) { v.project(cam); return { x: (v.x + 1) / 2 * innerWidth, y: (1 - v.y) / 2 * innerHeight }; }
function grade(t, p, sub = '', cls = '') { if (OPT.words === 'off') return; const e = $('grade'), q = project(V(p.pos.x, 2.75, p.pos.z)); e.style.transform = `translate(${clamp(q.x + 26, 8, innerWidth - 170)}px,${clamp(q.y, 90, innerHeight - 60)}px)`; e.className = cls; e.textContent = t; if (sub) { const s = document.createElement('small'); s.textContent = sub; e.append(s); } void e.offsetWidth; e.classList.add('go'); }
export function hint(h, t = 0) { M.tip = t; if (M.hint !== h) { M.hint = h; const e = $('hint'); e.hidden = !h; e.textContent = ''; h.split('*').forEach((s, i) => { const n = document.createElement(i % 2 ? 'b' : 'span'); n.textContent = s; e.append(n); }); } }
export function hud() {
  const solo = M.mode === 'solo'; $('hn').textContent = solo ? 'Paniers' : hero.name || 'Toi'; $('an').textContent = solo ? 'Record' : M.foeName; $('cn').textContent = solo ? 'De suite' : M.ot ? 'Panier en or' : 'Temps'; $('hs').textContent = solo ? `${M.made}/${M.tries}` : M.score[0]; $('as').textContent = solo ? M.best : M.score[1]; const s = Math.max(0, Math.ceil(M.clock)); $('ck').textContent = solo ? M.streak : `${s / 60 | 0}:${String(s % 60).padStart(2, '0')}`;
  $('hud').style.setProperty('--me', hero.look.aid); $('hud').style.setProperty('--foe', rival.look.aid); $('hud').classList.toggle('duo', M.duo); $('score').classList.toggle('end', !solo && M.clock <= 10); $('p0').firstElementChild.textContent = hero.name || 'Toi'; $('p1').firstElementChild.textContent = called(rival); if (M.duo) { $('p2').firstElementChild.textContent = M.squad[2].name; $('p3').firstElementChild.textContent = M.squad[3].name; }
}
const later = (t, f) => { M.wait = { t, f }; };
export function wipe(f = () => {}) { if (calm) return f(); const w = $('wipe'); w.classList.remove('go'); void w.offsetWidth; w.classList.add('go'); setTimeout(f, 370); }
// who it is, for the messages. us: the player's side
const called = p => p === hero ? hero.name || 'Toi' : M.duo ? p.name : M.foeName, us = p => !p.side, other = p => !M.duo ? p.foe : p.side ? hero : pick(M.squad.filter(q => q.side)), any = f => M.squad.find(p => p.active && f(p));
const earn = (n, why) => { M.loot = (M.loot || 0) + n; hooks.earn(n, why); };

function flash(col) { if (!rich()) return; const e = $('flash'); if (col) e.style.setProperty('--fx', col); e.classList.remove('go'); void e.offsetWidth; e.classList.add('go'); }
// the book of the match, kept from the same events on both sides
function count(k, p, a) { const B = M.st; if (k === 'att') B.shot(p, !!a?.[0], NUM(a?.[1], -9, 9), NUM(a?.[2], -9, 9)); else if (k === 'score') B.made(p, a[0], a[1], p.pos.x, p.pos.z); else if (k === 'board' || k === 'own') B.board(p); else if (k === 'late' || k === 'oob') B.miss(); else if (k === 'steal') B.add(p, 'stl'); else if (k === 'block' || k === 'rej') { B.miss(); B.add(k === 'rej' ? p.foe : p, 'blk'); } }
const tried = (p, three) => tell('att', p, [three ? 1 : 0, R2(p.pos.x), R2(p.pos.z)]);
// what everybody sees and hears; online the owner of the ball sends these across
export function tell(k, p, a) { if (M.mode === 'net') { M.ev.push([++M.evn, k, p === hero ? 1 : 2, a ?? 0]); M.ev = M.ev.slice(-5); } show(k, p, a); }
export function show(k, p, a) { if (M.mode !== 'menu') count(k, p, a);
  const me = p === hero, F = {
    score() { const [pts, kind] = a, perf = ball.shot?.perf, post = kind === 'poster', dk = kind === 'dunk' || kind === 'oop' || post; if (rich()) p.aura.burst(dk); if (perf) { if (rich()) shine.swish(); snd.drop(p === hero ? M.streak - 1 : 0); arena.hit(1.4); if (me) hooks.rumble(.6, 160); } const fed = M.fed; if (M.duo && fed && fed.to === p && now - fed.t < 4.5) { M.st.add(fed.by, 'ast'); if (fed.by === hero) earn(4); } M.fed = null; cheer(p, pts, kind); if (!dk) snd.swish(1, ball.shot?.hit); snd.cheer(us(p) ? 1 : .5); M.hype = us(p) ? 1 : .5; const t = post ? 'Poster !' : kind === 'oop' ? 'Alley-oop !' : dk ? 'Dunk !' : perf ? 'Tir parfait !' : pts === 3 ? 'Trois points !' : kind === 'lay' ? 'Layup !' : 'Panier !'; say(t, M.mode === 'solo' ? (M.streak > 2 ? `${M.streak} de suite` : '') : `${called(p)} +${pts}`, perf); if (dk) { M.shake = post ? 1.7 : 1; arena.hit(post ? 4.2 : 3.2); snd.dunk(); if (post) { snd.poster(); if (rich()) shine.release(p.pos, RIM, 'classic', p.look.aid); fx.dust(p.pos, 14); flash(p.look.aid); if (me) hooks.rumble(1, 420); } } if (me) { earn(post ? 30 : kind === 'oop' ? 14 : dk ? 8 : 5); if (pts === 3 || dk) fx.confetti(V(0, 4.2, RIM.z + .6), post ? 90 : 46); } if (ball.shot) ball.shot.done = true; hint(''); hud(); },
    lob() { snd.whoosh(.8); M.hype = Math.max(M.hype, .75); },
    perf() { if (rich()) shine.release(p.pos, p.handAt(V()), p.look.trail, p.look.aid); $('flash').style.setProperty('--fx', `#${shine.ring.getHexString()}`); snd.perfect(me ? M.streak : 0, me); M.hype = Math.max(M.hype, .7); if (!me) return; hooks.rumble(.45, 90); flash(); if (rich() && M.mode !== 'net' && !calm) M.slow = .16; },
    block() { say('Contré !'); snd.slap(); us(p) ? snd.cheer(.9) : snd.ooh(); if (me) earn(5); else if (!us(p)) M.streak = 0; M.hype = 1; hint(''); }, rej() { say('Refusé !'); snd.slap(); snd.ooh(); }, steal() { say('Volé !'); snd.slap(); us(p) ? snd.cheer(.6) : snd.ooh(); if (me) earn(5); M.hype = .6; if (!us(p)) M.streak = 0; },
    posted() { if (!p.far) floor(p); snd.slap(); snd.ooh(); M.hype = 1; M.shake = Math.max(M.shake, .7); if (!calm && M.mode !== 'net') M.slow = Math.max(M.slow, .34); },
    ank() { if (!p.far) stumble(p); else { snd.ooh(); fx.dust(p.pos, 6); M.hype = Math.max(M.hype, .8); } if (!us(p) && p.foe === hero) earn(10); say('Chevilles cassées !', p.foe === hero ? '+10 pièces' : ''); }, bite() { const [x, z, T] = Array.isArray(a) ? a : [], t = NUM(T, 0, .95); if (!t) return; p.bit = { x: NUM(x, -1, 1), z: NUM(z, -1, 1), t, T: t }; snd.squeak(); fx.dust(p.pos, 4); if (!p.far) { p.vel.multiplyScalar(.35); p.vel.x += p.bit.x * 1.7; p.vel.z += p.bit.z * 1.7; } }, whiff() { if (!p.far) stumble(p); },
    board() { snd.slap(); if (M.mode !== 'solo') if (M.duo) say(us(p) ? 'Balle à vous' : 'Rebond adverse', called(p)); else say(me ? 'Ta balle' : 'Rebond adverse', me ? 'Repasse derrière la ligne' : ''); }, late() { snd.horn(); say('Trop tard', `14 secondes passées, ${us(p) ? M.duo ? 'balle à vous' : 'ta balle' : `balle à ${M.foeName}`}`); M.streak = 0; $('meter').hidden = true; }, oob() { snd.whistle(); say('Sortie', us(p) ? M.duo ? 'Balle à vous' : 'Ta balle' : `Balle à ${M.foeName}`); }, own() { snd.slap(); }, tie() { snd.horn(); say('Égalité', 'Le prochain panier gagne'); }, wipe() { if (!auth()) wipe(); },
  }; F[k]?.();
}
// after a basket the scorer shows off and the other one drops the head, as soon as both have landed
function cheer(p, pts, kind) {
  if (M.over || M.mode === 'menu') return; const solo = M.mode === 'solo'; if (solo && (pts !== 3 || Math.hypot(hero.want.x, hero.want.z) > .5)) return; const hot = p === hero && M.streak > 2;
  p.joy = { n: hot ? pick(['Shimmy', 'Flex']) : pts === 3 ? pick(['Three', 'Three', 'Celebrate']) : kind === 'dunk' || kind === 'oop' || kind === 'poster' ? pick(['Flex', 'Celebrate', 'Shimmy']) : pick(['Celebrate', 'Flex']), at: now + (kind === 'dunk' || kind === 'oop' || kind === 'poster' ? 0 : .5), t: now + 2.2 }; if (!solo && kind !== 'poster' && Math.random() < .75) p.foe.joy = { n: 'Beaten', at: now + (kind === 'dunk' || kind === 'oop' ? 0 : .5), t: now + 2.2 };
}
function place(p, first) { if (M.duo) { const o = p.side ? hero : rival, m = TEAM.mateOf(p), n = TEAM.mateOf(o), s = Math.random() < .5 ? 1 : -1; p.reset(0, 3.1, Math.PI); m.reset(4.9 * s, .6, Math.PI + .7 * s); o.reset(0, .7, 0); n.reset(3.6 * s, -.9, .9 * s); ball.give(p); M.fed = M.call = null; for (const q of M.squad) q.mark = null; TEAM.pairs(true); } else { const o = p.foe; p.reset(0, 3.1, Math.PI); if (M.mode !== 'solo') o.reset(0, .7, 0); } if (M.mode === 'net') ball.wear(p.look.ball); ball.give(p); M.sc = CLOCK; M.scBy = p.side; M.rim = false; clockFace(); M.dead = false; M.hold = .55; M.snap = true; M.slow = 0; M.replay = null; rec.clear(); shine.clear(); say(p === hero ? 'À toi !' : us(p) ? 'À vous !' : 'Défends !', first && p === hero && M.mode !== 'solo' ? 'Tu attaques en premier' : ''); $('meter').hidden = true; }
function possession(p, first) { M.po++; if (M.mode === 'net') { M.ep++; M.own = p === hero; } M.first = first; M.by = p; place(p, first); }
export function start(mode, { foe, name = 'BOT', first, build, duo } = {}) {
  lineup(duo);
  rival.setBuild(build || START);
  snd.wake(); M.mode = mode; M.run = true; M.over = M.ot = M.podium = false; M.score = [0, 0]; M.clock = mode === 'net' ? 120 : M.duo ? 150 : 90; M.made = M.tries = M.streak = 0; M.best = store.get('streak', 0); M.wait = null; M.tip = 0; M.loot = 0; M.told = {}; M.st.open(); M.sc = CLOCK; hero.en = rival.en = 1; hero.book = {}; rival.book = {}; M.ev = []; M.evn = 0; M.po = 0; M.own = true; M.ep = 1; M.preview = null; M.foeName = name; M.podium = false; rival.obj.visible = mode !== 'solo'; M.replay = null; M.slow = 0; if (foe) rival.dress(foe); shift(0, 0); $('hud').hidden = false; $('hud').classList.remove('fini'); ball.wear(hero.look.ball); hooks.menu(false); hud(); snd.cheer(.6);
  if (mode !== 'net') possession(first || hero, true); else { M.dead = true; hero.reset(-1.3, .8, .5); rival.reset(1.3, .8, -.5); ball.holder = null; ball.state = 'air'; ball.p.set(0, .4, 0); ball.v.set(0, 0, 0); M.snap = true; }
}
// before the tip-off: the hall from above, then the two players, each with a name card. Any button skips it
const TAPE = { wide: 2.7, me: 2.5, foe: 2.5 };
export function present(cards) {
  if (calm || M.mode !== 'match') return; const [m, n] = M.squad.slice(2); hero.reset(-.95, 1.5, .2); rival.reset(.95, 1.5, -.2); m?.reset(-2.7, .7, .5); n?.reset(2.7, .7, -.5); ball.give(hero); M.intro = { t: 0, i: -1, cards }; M.snap = true; $('hud').hidden = true; $('intro').hidden = false; hint(''); snd.cheer(1);
}
export function skip() { if (!M.intro || M.intro.end) return; M.intro.end = true; wipe(() => { if (!M.intro) return; off(); if (M.mode === 'match') { $('hud').hidden = false; for (const p of M.squad) p.obj.visible = true; place(M.by || hero, true); tips_?.(); } }); }
const off = () => { for (const p of M.squad) p.obj.visible = p === hero || M.mode !== 'solo'; M.intro = null; $('intro').hidden = true; }; let tips_ = null; export const onTip = f => { tips_ = f; };
function intro(dt) {
  const q = M.intro, c = q.cards[Math.max(0, q.i)]; q.t += dt; M.hold = .5; M.hype = Math.max(M.hype, .5); if (q.i < 0 || q.t > TAPE[c.k]) { if (q.i === q.cards.length - 1) return skip(); q.i++; q.t = 0; M.snap = true; const d = q.cards[q.i], e = $('intro'); e.classList.remove('go'); void e.offsetWidth; e.classList.add('go'); e.className = `go ${d.k}`; e.querySelector('small').textContent = d.a; e.querySelector('b').textContent = d.b; e.querySelector('p').textContent = d.c; e.querySelector('.num').textContent = d.n ?? ''; e.style.setProperty('--c', d.col || '#d0202f'); }
  const k = q.cards[Math.max(0, q.i)].k; for (const p of M.squad) p.obj.visible = k === 'wide' || p === (k === 'me' ? hero : rival); if (q.i >= 0 && (q.i || q.t > .5) && (input.a || input.b)) skip();
}
// two more players join, or leave
let two = null; function lineup(duo) {
  M.duo = !!duo; if (duo) { two ??= [new Player(BOTS[0][1]), new Player(BOTS[1][1])]; two.forEach((p, i) => { const q = duo[i]; p.dress(q.look); p.setBuild(q.build); p.name = q.name; p.side = i; p.en = 1; p.book = {}; p.obj.visible = true; }); rival.name = duo[2]; }
  else two?.forEach(p => { p.obj.visible = false; p.aura.hide(); p.wake.clear(); }); M.mate = duo ? two[0] : null; M.squad = duo ? [hero, rival, ...two] : [hero, rival]; for (const p of M.squad) p.mark = null; rival.side = 1; hero.side = 0; if (duo) TEAM.pairs(true); if (arena?.mirror) void 0;
}
export function tipoff() { M.own = true; M.ep = 2; possession(Math.random() < .5 ? hero : rival, true); }           // online: one side opens the game
export function menu() { if (M.intro) off(); shine.clear(); M.over = M.podium = false; M.replay = null; M.slow = 0; $('hud').classList.remove('rep'); M.mode = 'menu'; M.run = false; M.dead = true; M.wait = null; M.preview = null; $('hud').hidden = true; $('meter').hidden = true; rival.obj.visible = false; lineup(); hero.reset(0, 3.4, -.12); ball.give(hero); ball.wear(hero.look.ball); M.snap = true; hint(''); hooks.menu(true); }
export function pause(v) { if (M.mode === 'menu' || M.over) return; if (M.mode !== 'net') M.run = !v; $('stop').hidden = !v; hooks.pause?.(v); if (v) { input.a = false; $('resume').focus({ preventScroll: true }); } }
export function finish(forfeit) {
  if (M.over) return; M.over = true; M.dead = true; const [a, b] = M.score, won = forfeit || a > b; snd.horn(); if (M.mode === 'net' && !forfeit && M.own) M.ep++; hint(''); $('meter').hidden = true; const w = won ? hero : rival, l = won ? rival : hero;
  wipe(() => { if (!M.over) return; M.replay = null; $('hud').classList.remove('rep'); $('hud').classList.add('fini'); ball.drop(V()); ball.shot = null; ball.p.set(1.5, .3, 2.6); l.reset(-1.7, .9, .5); w.reset(.2, 2.6, .1); w.go('party'); w.play(pick(['Celebrate', 'Flex', 'Shimmy'])); l.go('party'); l.play('Beaten'); if (M.duo) { const a = TEAM.mateOf(w), b = TEAM.mateOf(l); a.reset(1.35, 1.7, -.15); a.go('party'); a.play(pick(['Celebrate', 'Flex'])); b.reset(-2.9, .1, .6); b.go('party'); b.play('Beaten', { at: 6 }); } shine.clear(); M.podium = M.snap = true; fx.confetti(V(.2, 4, 2.6), 110); won ? snd.cheer(1.2) : snd.ooh(); }); later(2.6, () => hooks.over(won, forfeit));
}
function scored(shot) {
  if (M.mode === 'menu') { shot.done = true; shine.swish(); snd.swish(); snd.drop(); arena.hit(1.4); return; }
  const p = shot.by, me = p === hero, kind = shot.poster ? 'poster' : shot.oop ? 'oop' : shot.dunk ? 'dunk' : shot.lay ? 'lay' : 'shot'; shot.done = true; if (M.mode === 'solo') { M.made++; M.streak++; if (M.streak > M.best) { M.best = M.streak; store.set('streak', M.best); } tell('score', p, [shot.pts, kind]); return; }
  M.score[p.side] += shot.pts; if (me) M.streak++; else if (p.side) M.streak = 0; tell('score', p, [shot.pts, kind]); M.dead = true;
  if (M.ot) { M.fin = 1; return finish(); } if (M.clock <= 0) return buzzer(); const next = () => { tell('wipe', p); wipe(() => { if (M.mode !== 'menu' && !M.over) possession(other(p)); }); }; later(shot.dunk ? 2.2 : 2.5, () => { if (shot.dunk && M.mode === 'match' && !calm && CAM.C.rep) wipe(() => { if (M.mode === 'match' && !M.over) rec.start(next); }); else next(); });
}
// fourteen seconds to shoot; the side that owns the ball decides, the other one only counts along
function shotClock(dt) {
  const h = ball.holder; if (h && h.side !== M.scBy) { M.scBy = h.side; M.sc = CLOCK; } if (ball.shot && !ball.shot.done) { M.rim = true; return; } if (M.rim) { M.rim = false; M.sc = CLOCK; } const was = Math.ceil(M.sc); M.sc = Math.max(0, M.sc - dt); const n = Math.ceil(M.sc); if (n !== was) { clockFace(); if (n < 4 && n > 0) snd.tick(); if (n === 6 && h === hero) advise('late'); }
  if (M.sc > 0 || !auth() || !h || ['shoot', 'layup', 'dunk', 'oop'].includes(h.state)) return; M.dead = true; const to = other(h); tell('late', to); later(1.2, () => { tell('wipe', h); wipe(() => { if (M.mode !== 'menu' && !M.over) possession(to); }); });
}
function clockFace() { const e = $('sc'), n = Math.ceil(M.sc ?? CLOCK); e.hidden = M.mode === 'solo' || M.over || M.ot && M.dead; e.textContent = n; e.classList.toggle('low', n < 5); }
function buzzer() { if (M.score[0] === M.score[1]) { M.ot = true; M.clock = 0; tell('tie', hero); hud(); M.dead = true; later(1.6, () => { tell('wipe', hero); wipe(() => possession(Math.random() < .5 ? hero : rival)); }); } else { M.fin = 1; finish(); } }

// ------------------------------------------------------------------ actions
// how much the defender bothers this player, and which side of him he is on
const facing = p => { const f = p.foe, ax = RIM.x - p.pos.x, az = RIM.z - p.pos.z, bx = f.pos.x - p.pos.x, bz = f.pos.z - p.pos.z; return (ax * bx + az * bz) / Math.max(.01, Math.hypot(ax, az) * Math.hypot(bx, bz)); };
const heat = p => { const f = p.foe; return !f.active || f.state === 'stumble' ? 0 : (f.bit ? .35 : 1) * Math.min(1, pressure(flat(p.pos, f.pos), facing(p), f.state === 'block', f.tr.face) * (p === hero && M.mode === 'match' ? LEVELS[M.level].soft : 1)); };
const tire = (p, n) => { p.en = clamp(p.en - n, 0, 1); };
const mustClear = p => { if (!p.clear) return false; if (p === hero) hint('*Repasse derrière la ligne* des trois points d’abord', 1.6); return true; };
export const along = (p, v) => (v.x * (RIM.x - p.pos.x) + v.z * (RIM.z - p.pos.z)) / Math.max(flat(p.pos, RIM), .1);   // how fast v goes to the hoop
const ahead = p => { const f = p.foe, d = Math.max(flat(p.pos, RIM), .1), ux = (RIM.x - p.pos.x) / d, uz = (RIM.z - p.pos.z) / d, x = f.pos.x - p.pos.x, z = f.pos.z - p.pos.z, a = x * ux + z * uz; return f.active && f.state !== 'stumble' && !f.bit && a > .15 && a < 2.5 && Math.abs(z * ux - x * uz) < 1.1; };   // is the defender in the way
// kinds of jump shots: what is left of the green zone, how much a hand in the face matters less
export const SHOT = { Shoot: { k: 1, h: 0 }, VShoot: { k: 1, h: 0 }, Fade: { k: 1, h: .24, l: 'Fadeaway' }, Turn: { k: .88, h: .28, l: 'Tir en pivot' }, Hook: { k: .95, h: .38, l: 'Bras roulé' } };
// the jump shot he picked in the wardrobe: three real shooters, and the one from before
export const JUMPERS = { a: 'Shoot', b: 'ShotB', c: 'ShotC', d: 'ShotD' };
export function shoot(p, fade, kind) {
  if (mustClear(p)) return; const d = flat(p.pos, RIM), toward = along(p, p.vel), v = Math.hypot(p.vel.x, p.vel.z), near = p.foe.active ? flat(p.pos, p.foe.pos) : 9, off = Math.abs(angle(yawTo(p.pos, RIM) - p.yaw)); fade ??= along(p, p.want) < -1.7 && d > 1.4;
  if (!kind) { if (!fade && d > 1.3 && d < 3.7 && near < 1.5 && ahead(p) && v < 1.5 && now - p.lastMv > .4) kind = 'Hook'; else if (!fade && (d < 2.0 || d < 3.4 && toward > 1.5 || d < 4.7 && toward > 1.8 && ahead(p) && near < 2.2)) return layup(p); else kind = off > 2.0 && v < 2.6 ? 'Turn' : fade ? 'Fade' : v > 1.0 || now - p.lastMv < .9 ? 'VShoot' : 'Shoot'; }
  const K = SHOT[kind], clip = kind === 'Shoot' ? JUMPERS[p.look.shot] || 'Shoot' : kind; p.sc = kind; p.go('shoot'); p.aimY = clipInfo(clip).aim === undefined ? -.19 : startYaw(clip); p.play(clip, { half: kind === 'VShoot' ? .13 : .11, mir: kind === 'Turn' && p.hand ? 0 : 0 }); p.endy = kind === 'Turn' ? pathAt(p, kind, p.mo.c.n - 1).yaw : 0; if (K.l && p === hero) grade(K.l, p); p.relT = null; p.freed = false; p.three = isThree(p.pos); p.dist = d; p.drift = V(p.vel.x, 0, p.vel.z).multiplyScalar(kind === 'Fade' ? .06 : kind === 'VShoot' ? .20 : .10); snd.squeak(); p.hand = 0;
  const L = LEVELS[M.level], me = p === hero; p.win = K.k * zone(p.tr, { d, three: p.three, fade: kind === 'Fade' || kind === 'Turn', speed: v, energy: M.mode === 'solo' ? 1 : p.en, k: me ? (M.mode === 'solo' ? 1.2 : M.mode === 'net' ? 1.08 : L.win) * (M.streak > 2 ? 1.08 : 1) * (now - p.won < 1.2 ? 1.12 : 1) : 1 }); tire(p, TIRE.shot); p.aimT = REL + (p === hero ? 0 : (Math.random() + Math.random() - 1) * L.aim * 2.1); p.bluff = p !== hero && Math.random() < L.mv * .22;
  if (p === hero) { p.mw = 0; gauge(p); $('meter').className = ''; $('meter').style.setProperty('--aid', p.look.aid); $('meter').hidden = OPT.meter === 'off'; }
}
// a hand in the face makes the green zone smaller; leaning back or a badge gives some of it back
const crowd_ = p => clamp((heat(p) - (SHOT[p.sc]?.h || 0)) * (p.three ? p.tr.calm : 1), 0, 1), green = p => p.win * squeeze(crowd_(p));
const bar = (u, z, h) => { $('meter').lastElementChild.style.transform = `scaleY(${clamp(u, 0, 1.22) / 1.22})`; if (z !== undefined) { const e = $('meter').querySelector('u').style; e.bottom = z / 1.22 * 100 + '%'; e.height = h / 1.22 * 100 + '%'; } };
const gaugeAt = p => { const q = project(V(p.pos.x, 1.35, p.pos.z)); $('meter').style.transform = `translate(${clamp(q.x + innerHeight * .085, 8, innerWidth - 30)}px,${q.y - 60}px)`; };
function gauge(p) { const w = green(p), k = clean_(p.tr, p.dist, crowd_(p)); $('meter').classList.toggle('hard', k < .75); if (Math.abs(w - p.mw) < .0015) return; p.mw = w; const u = $('meter').querySelector('u'); void u; bar((p.relT ?? p.t) / REL, 1 - w / REL, 2 * w / REL); }
function toss(p, q, shot) { const B = p.handAt(V()), s = plan(B, q); ball.drop(V(s.vx, s.vy, s.vz)); ball.p.copy(B); ball.w.set(s.wx, s.wy, s.wz); ball.acc = 0; ball.shot = { by: p, t: 0, how: s.how, ...shot }; ball.lastBy = p; ball.noPick = p; ball.noT = .7; }
// few words, small: the timing first, what the defender did to it after
const WORDS = (perf, good, near, early, c, far) => [perf ? 'Parfait' : good ? 'Excellent' : near ? (early ? 'Légèrement tôt' : 'Légèrement tard') : early ? 'Trop tôt' : 'Trop tard', far ? 'Trop loin' : c < .25 ? '' : c < .55 ? 'Contesté' : 'Bien défendu'];
function release(p) {                                         // in the green and with some room it goes in; smothered or from too far, only a good chance of it
  p.freed = true; const err = p.relT - REL, w = green(p), c = crowd_(p), a = Math.abs(err), good = a < w, sure = clean_(p.tr, p.dist, c), make = Math.random() < (good ? sure : loose(p.tr, p.dist, c, p.three, a / w)), perfect = a < w * .6 && make, B = p.handAt(V());
  toss(p, { make, perf: perfect, err: err / w, top: Math.max(B.y, 3) + (p.sc === 'Hook' ? .75 : .95) + .14 * p.dist, spin: p.sc === 'Hook' ? 8 : 16 }, { pts: p.three ? 3 : 2, make, c, perf: perfect && p === hero, fire: p === hero && M.streak > 2, kind: p.sc }); tried(p, p.three); if (perfect && p === hero) tell('perf', p);
  if (p === hero) { $('meter').className = perfect ? 'hit' : good ? 'near' : 'off'; setTimeout(() => { if (hero.state !== 'shoot' || hero.freed) $('meter').hidden = true; }, 240); const far = clean_(p.tr, p.dist, 0) < .8, near = a < w * 2.3, [t, sub] = WORDS(perfect, good, near, err < 0, M.mode === 'solo' ? 0 : c, far); grade(t, p, sub, perfect ? 'ok' : good || near ? 'mid' : 'bad'); if (!make && M.mode !== 'solo' && (far || c > .5)) advise(far ? 'far' : 'near'); }
}
// said once per match, when it helps
function advise(k) { if (M.told[k] || M.tip) return; M.told[k] = 1; if (['side', 'room', 'read'].includes(k)) { const n = store.get('tip.' + k, 0); if (n > 3) return; store.set('tip.' + k, n + 1); } hint(k === 'far' ? 'De si loin, ça rentre rarement : *rapproche-toi*' : k === 'late' ? 'Tu as *14 secondes* pour tirer' : k === 'side' ? 'Il est parti du mauvais côté : *fonce du côté du ballon*' : k === 'room' ? 'Il a reculé : *tire tout de suite*' : k === 'read' ? 'Il a déjà vu ce dribble : *change de move*' : k === 'poster' ? 'Il t’attend au panier : *garde Dunk appuyé* et lâche dans le vert pour le poster' : 'Défenseur collé : *écarte-toi* avec un move avant de tirer', 3.4); }
// a dunk with company. Let go in the green: over the top of him. Otherwise the defender has his say
function meet(p, F, goal) {
  const f = p.foe, there = f.active && !f.bit && !['stumble', 'dunk'].includes(f.state), up = f.state === 'block', me = p.tight && p === hero; if (me && !p.post) {
    if (p.rb === null) { if (!input.b) p.rb = F; else if (F > goal + 2.4) p.rb = F; bar((F - p.dat) / (goal - p.dat)); gaugeAt(p); if (p.rb !== null) { const e = p.rb - goal, a = Math.abs(e); p.off = a / p.dw; if (a < p.dw && there && flat(f.pos, p.pos) < 1.9) { p.post = true; tell('posted', f); } $('meter').className = 'dunk ' + (a < p.dw ? 'hit' : 'off'); setTimeout(() => { if (hero.state !== 'shoot') $('meter').hidden = true; }, a < p.dw ? 420 : 260); if (!p.post) grade(a < p.dw * 2.2 ? (e < 0 ? 'Un peu tôt' : 'Un peu tard') : e < 0 ? 'Trop tôt' : 'Trop tard', p, 'Dunk contesté', a < p.dw * 2.2 ? 'mid' : 'bad'); } }
  }
  if (F < goal + 2.5) return; p.met = true; if (p.post || !there) return; const near = flat(f.pos, p.pos), bot = f === rival && M.mode === 'match', fr = facing(p);
  if (p.tight && !me && !up && Math.random() < POSTER.bot[M.level] && near < 1.6) { p.post = true; tell('posted', f); return; }
  p.denied = Math.random() < (p.tight ? traffic(near, up, bot, me ? p.off : 1.6, p.tr, f.tr) : up || bot ? denied(fr, near, up, p.tr, f.tr) : 0); if (p.denied && me) advise('poster');
}
// the run-up of a clip is stretched so that the ball arrives exactly where it must at frame key
function lane(p, n, key, gap, late, m = 0) {
  const d = p.pos.clone().sub(RIM).setY(0); d.z = Math.max(d.z, Math.abs(d.x) * .5 + .12); d.normalize(); p.yawT = Math.atan2(-d.x, -d.z); const a = pathAt(p, n, key, m), b = ballAt(p, n, key, m), C = Math.cos(p.yawT), S = Math.sin(p.yawT), bx = b.x - a.x, bz = b.z - a.z + gap; p.to = V(RIM.x - (bx * C + bz * S), 0, RIM.z - (-bx * S + bz * C));
  const dx = p.to.x - p.pos.x, dz = p.to.z - p.pos.z, nx = dx * C - dz * S, nz = Math.max(.25, dx * S + dz * C); let at = 0, best = 9; for (let i = 0; i <= late; i++) { const q = Math.abs(Math.log(nz / Math.max(.05, a.z - pathAt(p, n, i).z))); if (q < best - .02) { best = q; at = i; } }
  const s = pathAt(p, n, at, m); p.run = { n, m, key, at, from: p.pos.clone(), x: nx - (a.x - s.x), k: nz / (a.z - s.z), nz, C, S, sx: s.x, sz: s.z, ax: a.x, az: a.z }; return at;
}
function run(p) { const r = p.run, f = p.fr, q = pathAt(p, r.n, f, r.m); let x, z; if (f <= r.key) { const u = smooth(r.at, r.key, f); x = q.x - r.sx + r.x * u; z = (q.z - r.sz) * r.k; } else { x = r.ax - r.sx + r.x + q.x - r.ax; z = r.nz + q.z - r.az; } p.vel.set(0, 0, 0); p.pos.x = r.from.x + x * r.C + z * r.S; p.pos.z = r.from.z - x * r.S + z * r.C; p.root.base += angle(p.yawT - p.root.base) * p.ka; p.yaw = p.root.base + q.yaw; }
const angle = a => Math.atan2(Math.sin(a), Math.cos(a));
// the finish depends on what stands between the player and the rim
function finishing(p) {
  const d = Math.max(flat(p.pos, RIM), .1), dx = p.pos.x - RIM.x, dz = p.pos.z - RIM.z, near = p.foe.active ? flat(p.pos, p.foe.pos) : 9, side = (p.want.x * -(RIM.z - p.pos.z) + p.want.z * (RIM.x - p.pos.x)) / d, hand = dx > .4 ? 0 : dx < -.4 ? 1 : p.hand;   // side > 0: the stick asks for the right
  if (ahead(p) && near < 2.2 && d > 2.3) { if (Math.abs(side) > 1.1) return ['Euro', side > 0 ? 0 : 1]; if (d > 2.7) return [near > 1.5 && Math.random() < .4 ? 'Scoop' : 'Floater', hand]; return ['Euro', p.foe.pos.x > p.pos.x ? 1 : 0]; }
  if (Math.abs(dx) > Math.max(.9, dz * 1.15)) return ['RevLay', dx > 0 ? 0 : 1];
  if (near < 2.6 && ahead(p) && d > 2.6 && d < 4.2 && Math.random() < .45) return [Math.random() < .5 ? 'SpinLay' : 'HookLay', p.hand];
  if (near < 1.7 && d < 5) return ['Shield', p.foe.pos.x > p.pos.x ? 1 : 0]; const r = Math.random(); return [r < .4 ? 'Finger' : r < .82 || d < 2.6 ? 'Layup' : 'Scoop', hand];
}
export function layup(p, kind, mir) {
  const [n, m] = kind ? [kind, mir || 0] : finishing(p), c = clipInfo(n), d = flat(p.pos, RIM); p.fin = n; p.go('layup'); const at = lane(p, n, c.rel, n === 'Floater' ? clamp(d - 1.9, .9, 2.5) : c.gap ?? .30, 9, m); p.play(n, { half: .10, at, mir: m }); p.freed = p.landed = false; snd.squeak(); p.hand = m; if (p === hero && n !== 'Layup') grade(LAY[n].l, p);
}
// the finish fits the way he comes in: strong off two feet when stopped under the rim, behind the head along the baseline, his own dunk when the road is open
function whichDunk(p) {
  const own = DK[p.look.dunk] ? p.look.dunk : 'Dunk'; if (M.mode === 'menu') return own; const dx = Math.abs(p.pos.x), dz = p.pos.z - RIM.z, v = Math.hypot(p.vel.x, p.vel.z), d = flat(p.pos, RIM), plain = ['Dunk', 'DunkTwo', 'HangOne', 'HangTwo'].includes(own);
  if (dx > Math.max(.9, dz * 1.15) && (plain || Math.random() < .5)) return pick(['Reverse', 'HangOne', 'Dunk']); if (v < 1.7 && d < 2.1) return pick(['DunkTwo', 'HangTwo', 'DunkTwo']); if (!plain) return own; return Math.random() < .5 ? own : pick(['Dunk', 'HangOne', 'DunkTwo', 'HangTwo']);
}
// the hand: the one on the side he comes from, in the middle the one that has the ball
const near_ = p => p.pos.x > .7 ? 0 : p.pos.x < -.7 ? 1 : p.hand;
export function dunk(p, name = whichDunk(p)) {
  if (mustClear(p)) return; const d = flat(p.pos, RIM), far = M.mode === 'menu' ? 9 : p.tr.dunk; if (p.state === 'oop') { /* already on the way */ } else if (!far) { if (p === hero) hint('Ton build ne dunke pas : *monte Dunk à 50* dans Mon joueur', 2.2); if (d < 4.1) layup(p); return; } else if (d > far) { if (p === hero) hint('Trop loin : *approche du panier* pour dunker', 1.4); return; }
  if (!DK[name]) name = 'Dunk'; const air = p.state === 'oop'; p.dkn = name; if (p.state !== 'oop') p.oop = null; const c = p.dk = clipInfo(name), m = air || M.mode === 'menu' ? 0 : near_(p); p.go('dunk'); const at = lane(p, name, c.s, 0, c.a - 4, m); p.play(name, { half: .10, at, mir: m }); p.freed = p.landed = false; snd.squeak(); snd.whoosh(.5); p.hand = m;
  const f = p.foe; p.denied = p.post = false; p.met = M.mode === 'menu' || M.mode === 'solo'; tire(p, TIRE.dunk);
  // somebody is in the way: the player has to let go of the button at the right moment, then it is a poster
  p.tight = !p.met && !p.oop && f.active && !['stumble', 'dunk'].includes(f.state) && facing(p) > .1 && flat(f.pos, p.pos) < 2.0; if (p.tight && p === hero) { p.rb = null; p.goal = c.s - 8; p.dat = at; const k = p.goal - at; p.dw = 30 * POSTER.zone * p.tr.slam * (.7 + .3 * clamp(p.en / .45, 0, 1)); $('meter').className = 'dunk'; bar(0, 1 - p.dw / k, 2 * p.dw / k); $('meter').hidden = false; }
}
// alley-oop to oneself: the ball goes up on its own, off the glass when there is room, the player runs under it, catches it in the air and slams it.
// how many frames before the slam each dunk catches the ball
const CATCH = { Dunk: 7, DunkTwo: 7, Tomahawk: 8, Reverse: 9, Spin360: 8, DoublePump: 13, Windmill: 16, Cradle: 16, EastBay: 17, Glide: 14, WindTwo: 17, Spin360W: 18, HangOne: 7, HangTwo: 8, SideMill: 14, LeanCradle: 16 }, LEAP = p => clamp((p.tr.dunk || 3.4) * .82, 2.3, 3.3);
export function alley(p, name = p.look.dunk) {
  if (p.busy || ball.holder !== p || mustClear(p)) return; const d = flat(p.pos, RIM); if (M.mode !== 'menu') { if (!p.tr.dunk) { if (p === hero) hint('Ton build ne dunke pas : *monte Dunk à 50* dans Mon joueur', 2.2); return; } if (d > 8.6) { if (p === hero) hint('Trop loin : *approche-toi* pour te lancer le ballon', 1.6); return; } if (d < 1.7) return dunk(p); }
  if (!CATCH[name]) name = 'DunkTwo'; const c = clipInfo(name); p.go('oop'); p.queue = null; p.oop = { name, f: c.s - CATCH[name], y: ballAt(p, name, c.s - CATCH[name], 0).y, out: false, got: false, t: 0, glass: d > 3.4 && Math.abs(p.pos.x) < (p.pos.z - RIM.z) * 1.15 && Math.random() < .8 }; if (M.mode === 'match' || M.mode === 'net') p.oop.risk = d; if (p === hero) grade('Alley-oop', p);
}
function lob(p) { const o = p.oop; o.out = true; o.t = 0; o.arm = p.mo.hold === 0 ? 7 : 11; const at = ball.p.clone(); ball.drop(V()); ball.p.copy(at); ball.w.set(-7 * Math.cos(p.yaw), 0, 7 * Math.sin(p.yaw)); ball.shot = null; ball.oop = p; ball.lastBy = ball.noPick = p; ball.noT = 9; const T = left(p); if (T < 1.0) o.glass = false; o.up = Math.max(.5, T * .56); tell('lob', p); }
// the catch is missed: the ball goes on by itself and anybody can have it
function b_slip(p) { ball.oop = null; ball.noPick = p; ball.noT = .5; ball.v.set(rnd(-1.6, 1.6), rnd(-.5, 1.5), rnd(.6, 2.4)); p.oop = null; p.freed = true; snd.slap(); if (p === hero) grade('Raté', p, 'Trop dur à attraper', 'bad'); }
// time before the hands meet the ball
function left(p) { const o = p.oop; return p.state === 'dunk' ? (o.f - p.fr) / FPS / Math.max(.2, p.mo.rate) : Math.max(0, flat(p.pos, RIM) - LEAP(p)) / Math.max(2.5, 4.7 * p.tr.spd) + o.f / FPS; }
function spot(p, out) {
  const o = p.oop, k = p.tr.k, c = clipInfo(o.name), t = tops[o.name] ??= { y: ball0(o.name, c.s).y, h: pelAt(o.name, c.s) }, y = .121 + (o.y - .121) * k + (k === 1 ? 0 : (1 - k) * t.y * clamp((pelAt(o.name, o.f) - 1.1) / (t.h - 1.1), 0, 1.12)); if (p.state !== 'dunk') { const d = flat(p.pos, RIM), q = Math.min(.62, d); return out.set(RIM.x + (p.pos.x - RIM.x) / d * q, y, RIM.z + (p.pos.z - RIM.z) / d * q); }
  const r = p.run, q = pathAt(p, r.n, o.f, r.m), b = ballAt(p, r.n, o.f, r.m), u = smooth(r.at, r.key, o.f), x = q.x - r.sx + r.x * u + b.x - q.x, z = (q.z - r.sz) * r.k + b.z - q.z; return out.set(r.from.x + x * r.C + z * r.S, y, r.from.z - x * r.S + z * r.C);
}
// the ball in the air follows a true arc, aimed again at every step at the place where the hands will be
function guide(b, dt) {
  const p = b.oop, o = p.oop; if (!o || !['oop', 'dunk'].includes(p.state)) { b.oop = null; b.noT = .3; return false; } let T = Math.max(dt, left(p)); spot(p, T2); if (o.glass) { o.up = Math.min(o.up, T - .22); if (o.up <= dt) { o.glass = false; b.p.set(clamp(b.p.x, -.6, .6), b.p.y, BOARD.z + BR); snd.board(); if (!calm) for (let i = 0; i < 10; i++) fx.add(b.p, V(rnd(-2, 2), rnd(-1, 2), rnd(.5, 2)), .35, .7, p.look.aid, .4); b.w.multiplyScalar(-1); } else { T = o.up; T2.set(clamp(p.pos.x * .16, -.45, .45), 3.62, BOARD.z + BR); } }
  b.v.subVectors(T2, b.p).divideScalar(T); b.v.y += G * T / 2; const n = Math.min(1, dt / T); if (n >= 1) b.p.copy(T2); else { b.p.addScaledVector(b.v, dt); b.p.y -= G * dt * dt / 2; b.v.y -= G * dt; } b.p.y = Math.max(BR, b.p.y); const w = b.w.length(); if (w > .01) { Q1.setFromAxisAngle(T1.copy(b.w).divideScalar(w), w * dt); b.m.quaternion.premultiply(Q1); } return true;
}
export function move(p, n) {                                  // dribble moves chain: one asked for during another waits its turn
  if (!MV[n] || ball.holder !== p) return; if (p.state === 'move') { p.queue = n; p.qT = now; return; } if (p.busy) return; const m = MV[n], v = Math.hypot(p.vel.x, p.vel.z), fast = !!m.r && v > 2.2, set = fast ? m.r : m.c, [clip, sp] = set.find(q => q[0] !== p.vr) || set[0];
  p.go('move'); p.mv = n; p.next = m.next || null; p.vr = clip; p.ci = clipInfo(clip); p.hitT = false; p.queue = null; p.play(clip, { mir: p.hand, speed: sp * p.tr.move, half: fast ? .09 : .075 }); snd.squeak(); tire(p, TIRE.move); p.fast = fast; p.rk = fast ? clamp((Math.min(v, 4.5) - .24 * Math.hypot(p.want.x, p.want.z)) / Math.max(.5, pathAt(p, clip, p.ci.n - 1).z / (p.ci.n / FPS) * sp), .8, 1.35) : 1;
  if (now - p.lastMv < 1.15) p.combo++; else { p.combo = 1; p.seen = []; } p.fresh = !p.seen.includes(n); p.seen.push(n); if (p.seen.length > 4) p.seen.shift();
}
// dunked on: down he goes
// the move reaches the defender: well chosen, he leaves on the wrong side for a moment. After it the way is open on the side of the ball
function feint(p, f, d) {
  const m = MV[p.mv], me = p === hero, bot = M.mode === 'match', y = yawTo(p.pos, RIM), s = (m.sw ? 1 - p.hand : p.hand) === 0 ? 1 : -1, back = SPACE.includes(p.mv), stop = STOP.includes(p.mv), off = f.state === 'block' || f.state === 'steal' && !(p.book[p.mv] > .8), dr = Math.max(.1, flat(f.pos, RIM)), bx = stop ? 0 : back ? (RIM.x - f.pos.x) / dr : s * Math.cos(y), bz = stop ? 0 : back ? (RIM.z - f.pos.z) / dr : -s * Math.sin(y);
  const commit = clamp(stop ? Math.hypot(f.vel.x, f.vel.z) / 2.4 : (f.vel.x * bx + f.vel.z * bz) / 2.2, -.45, 1), seen = p.book[p.mv] || 0; p.book[p.mv] = seen + 1; const q = fool(m.ank, { d, commit, seen, chain: p.combo, k: me ? (bot ? LEVELS[M.level].fool : .95) : .70 + .13 * M.level, tr: p.tr, ftr: f.tr, off });
  if (q < .30) { if (me && bot && seen > 1) advise('read'); return; } p.won = now; p.wq = q; if (!me) p.cut = { x: -bx, z: -bz, t: now + (back ? 0 : .55) }; else { snd.combo(Math.min(p.combo, 8)); hooks.rumble(.25, 60); }
  if (Math.random() < ankles(q, off)) return tell('ank', f); tell('bite', f, [R2(bx), R2(bz), R2(lost(q, f === hero || M.mode === 'net') * (me && bot ? LEVELS[M.level].slip : 1))]); if (me && bot) advise(back ? 'room' : 'side');
}
function floor(p) { p.go('stumble'); p.fallY = yawTo(p.pos, p.foe.pos); p.play('Posted', { half: .09, speed: 1.05 }); p.down = true; fx.dust(p.pos, 10); }
function stumble(p) { p.down = false; p.go('stumble'); p.play('Stumble', { half: .09, speed: 1.05 }); p.vel.multiplyScalar(.2); snd.ooh(); fx.dust(p.pos, 6); M.hype = Math.max(M.hype, .8); }
export function jump(p) { if (p.cool > 0) return; p.go('block'); p.landed = false; p.play('Block', { half: .08, speed: 1.2, at: 3 }); p.cool = .5; tire(p, TIRE.jump); snd.squeak(); }
export function steal(p) { if (p.cool > 0) return; p.go('steal'); p.play('Steal', { half: .06, speed: 1.1, mir: (ball.holder || p.foe).hand ? 0 : 1 }); p.cool = 1.15; p.tried = false; tire(p, TIRE.steal); snd.squeak(); }
function grab(p) {                                            // the reach arrives: the side that owns the ball decides
  const h = ball.holder; if (!h || h === p || M.dead) return; const d = flat(p.pos, h.pos); if (d > (p.far ? 1.75 : 1.5) + p.tr.grab) return; let c = reach(p !== hero && M.mode === 'match', M.level, h.state === 'move' && h.fresh, h.still, p.tr, h.tr); if (['shoot', 'dunk', 'layup'].includes(h.state)) c = 0;
  if (Math.random() < c) { h.cool = .8; h.vel.multiplyScalar(.2); if (h.busy) h.free(); take(p, true); tell('steal', p); } else if (M.mode === 'match' && c > 0 && Math.random() < .10 + .08 * (h.state === 'move')) { const s = Math.random() < .5 ? 1 : -1, y = h.yaw + s * rnd(.8, 1.9); h.cool = .5; if (h.busy) h.free(); ball.drop(V(Math.sin(y) * rnd(1.8, 3.2), rnd(.6, 1.6), Math.cos(y) * rnd(1.8, 3.2))); ball.lastBy = h; ball.poke = true; ball.noPick = h; ball.noT = .45; h.cool = .3; snd.slap(.8); say('Ballon libre'); } else if (Math.random() < (h.state === 'move' ? .42 : .26)) tell('whiff', p);
}
// in the air: two hands on it and down under the chin; standing: against the chest. A low ball is dribbled at once
function secure(p) {
  const at = ball.p.clone(); if (p.state === 'block') { const F = p.fr; p.go('reb'); p.landed = false; p.play('Rebound', { at: Math.min(F, clipInfo('Rebound').n - 3), half: .08 }); p.mo.meet(at, p.pos, p.yaw); }
  else if (p.state === 'free' && at.y > .95 && Math.hypot(p.vel.x, p.vel.z) < 2.4) { p.go('catch'); p.play('Catch', { half: .07, speed: 1.1 }); p.keep.copy(p.vel); p.mo.meet(at, p.pos, p.yaw); }
}
export function take(p, stolen) { if (p.state === 'steal') p.free(); const was = ball.lastBy; ball.give(p); p.bit = null; p.hand = 0; p.clear = M.mode !== 'solo' && (stolen || !was || was.side !== p.side || was.clear); p.plan = null; if (M.mode === 'net' && p === rival) { M.ep++; M.own = false; } }
/** what the buttons can do right now: shown on the touch buttons */
export function can() { const p = hero, has = ball.holder === p, d = flat(p.pos, RIM), up = !p.clear && !!p.tr.dunk; return { has, mate: ours() && !has, dunk: !has || !p.clear && (up ? d < p.tr.dunk : d < 4.1), alley: has && up && d < 8.6 && d > 1.7 && (Math.hypot(p.vel.x, p.vel.z) > 1.2 || p.state === 'oop') }; }
// the ball is with his mate, or on its way to one of the two; a catch gives way to anything
const ours = () => M.duo && !!(ball.holder ? !ball.holder.side : ball.pass && !ball.pass.by.side), loosen = () => { if (hero.state === 'catch' || hero.state === 'reb' && hero.landed) hero.free(); };
export const press = {
  a() { if (M.replay) return rec.stop(); if (!M.run || M.dead || M.hold > 0) return; if (ball.holder === hero) { loosen(); if (hero.state === 'move') { hero.queue = 'A'; hero.qT = now; } else if (!hero.busy) shoot(hero); } else if (ours()) TEAM.call('pass'); else if (!hero.busy) jump(hero); },
  b() { if (M.replay) return rec.stop(); if (!M.run || M.dead || M.hold > 0) return; if (ball.holder === hero) { loosen(); if (hero.state === 'move') { hero.queue = 'B'; hero.qT = now; } else if (!hero.busy) dunk(hero); } else if (ours()) TEAM.call('lob'); else if (!hero.busy) steal(hero); },
  c() { if (M.replay) return rec.stop(); if (!M.run || M.dead || M.hold > 0) return; if (ball.holder !== hero) { if (ours()) TEAM.call('lob'); return; } loosen(); const m = TEAM.mateOf(hero); if (m && !hero.busy && TEAM.canLob(hero, m) && flat(m.pos, RIM) < flat(hero.pos, RIM)) return void TEAM.pass(hero, m, 'oop'); if (hero.state === 'move') { hero.queue = 'C'; hero.qT = now; } else alley(hero); },
  p() { if (M.replay) return rec.stop(); if (!M.duo || !M.run || M.dead || M.hold > 0) return; if (ball.holder !== hero) { if (ours()) TEAM.call('pass'); return; } loosen(); if (hero.state === 'move') { hero.queue = 'P'; hero.qT = now; } else TEAM.pass(hero, TEAM.mateOf(hero)); },
  view() { if (M.mode !== 'menu' && !M.over) hooks.view?.(); },
  y() { ball.holder === hero ? press.c() : press.b(); },
  move(dx, dz, spin) {                                        // stick direction on screen -> move, read against the way to the hoop
    ({ x: dx, z: dz } = CAM.steer.turn(W, dx, dz)); if (!M.run || M.dead || M.hold > 0 || ball.holder !== hero) return; loosen(); const rep = (...k) => hero.state === 'move' ? k.includes(hero.mv) : k.includes(hero.seen.at(-1)) && now - hero.lastMv < .6, y = yawTo(hero.pos, RIM), f = dx * Math.sin(y) + dz * Math.cos(y), s = -dx * Math.cos(y) + dz * Math.sin(y), hand = hero.state === 'move' && MV[hero.mv].sw ? 1 - hero.hand : hero.hand, a = Math.atan2(Math.abs(s), f) * 180 / Math.PI, other = (s < 0) === (hand === 0); if (spin) return move(hero, spin === 'half' ? rep('HalfSpin') ? 'LegSpin' : 'HalfSpin' : 'Spin');   // hand 0 = right, s > 0 = right
    // the same gesture again: a harder version of the same move
    if (a < 24) return move(hero, rep('Hesi') ? 'HesiCross' : 'Hesi'); if (a > 156) return move(hero, rep('BackStep') ? 'Snatch' : rep('StepBack') ? 'BackStep' : 'StepBack');
    if (a < 67) return move(hero, other ? rep('Behind') ? 'BackCross' : 'Behind' : rep('Double') ? 'Killer' : 'Double'); if (a < 113) return move(hero, other ? rep('Cross', 'Cross2') ? 'Flash' : 'Cross' : rep('Shamm') ? 'Pound' : rep('InOut') ? 'Shamm' : 'InOut');
    if (!other) return move(hero, rep('SideOut') ? 'SpinStep' : 'SideOut'); move(hero, rep('LegBack') ? 'LegStep' : rep('Under') ? 'LegBack' : rep('Between') ? 'Under' : rep(...SPACE) ? 'SideStep' : 'Between');
  },
};

// ------------------------------------------------------------------ rival brain
// where a free ball comes down to a given height
function land(b, h, out) { const u = b.p.y - h, t = u > 0 || b.v.y > 0 ? (b.v.y + Math.sqrt(Math.max(0, b.v.y * b.v.y + 2 * G * u))) / G : .15; return out.set(b.p.x + b.v.x * t, h, b.p.z + b.v.z * t); }
const toRim_ = p => flat(p.pos, RIM);
function think(p, dt) {
  const L = { ...LEVELS[p.side ? M.level : Math.max(1, M.level)] }, f = p.foe, w = p.want.set(0, 0, 0); L.spd *= p.tr.spd * legs(p.en); if (p.state === 'move') { if (p.wantD) w.copy(p.wantD); if (p.fr > p.ci.n * .5 && !p.queue && p.combo < 1 + M.level * 1.4 && Math.random() < dt * L.mv * 5) move(p, pick(['Between', 'Behind', 'Cross', 'Spin', 'InOut', 'HalfSpin', 'Double', ...(toRim_(p) > 5 ? ['StepBack', 'SideOut', 'BackStep'] : ['HesiCross'])])); return; } if (p.busy || M.dead) return; const toRim = flat(p.pos, RIM); if (p.bit && ball.holder === f) return;
  const steer = (x, z, s) => { const dx = x - p.pos.x, dz = z - p.pos.z, d = Math.hypot(dx, dz); if (d > .08) w.set(dx / d, 0, dz / d).multiplyScalar(s * Math.min(1, d / .5)); return d; };
  if (ball.holder === p) {
    if (M.duo && TEAM.share(p, dt, flat(p.pos, f.pos), toRim)) return; const near = flat(p.pos, f.pos), ahead = (f.pos.x - p.pos.x) * (RIM.x - p.pos.x) + (f.pos.z - p.pos.z) * (RIM.z - p.pos.z) > 0;
    if (p.clear) { steer(clamp(p.pos.x * 1.25, -4.5, 4.5), 2.5, L.spd); return; }
    if (p.cut && now < p.cut.t) { const k = Math.max(.1, toRim); w.set((RIM.x - p.pos.x) / k * .75 + p.cut.x * .66, 0, (RIM.z - p.pos.z) / k * .75 + p.cut.z * .66).normalize().multiplyScalar(L.spd); return; }
    if (!p.plan) { const r = Math.random(), a = rnd(-1.15, 1.15), R = r < .72 ? rnd(3.4, 6.1) : rnd(7.0, 7.6); p.plan = r < .42 ? { k: 'drive', t: 0 } : { k: 'spot', x: Math.sin(a) * R, z: RIM.z + Math.cos(a) * R, t: 0 }; }
    p.plan.t += dt; if (near < 1.85 && ahead && Math.random() < dt * (1.2 + L.mv * 5)) { const r = Math.random(); p.wantD = w.clone(); return move(p, toRim > 3 && r < .15 ? pick(['StepBack', 'StepBack', 'BackStep', 'SideOut', 'SideStep']) : r < .33 ? 'Cross' : r < .45 ? 'Between' : r < .57 ? 'Behind' : r < .67 ? 'Spin' : r < .76 ? 'HalfSpin' : r < .84 ? 'InOut' : r < .92 ? 'HesiCross' : M.level > 1 ? 'Shamm' : 'Hesi'); }
    if (M.sc < 2.4 && toRim > 2.6) return shoot(p, near < 1.4); let d; if (p.plan.k === 'drive') { d = steer(RIM.x, RIM.z + .9, L.spd); if (toRim > 3.6 && toRim < 6.4 && (near > 2.4 || !ahead) && p.tr.dunk && Math.random() < dt * .5 * M.level) return alley(p); if (toRim < 3.0) return near < 1.2 && Math.random() < .45 ? layup(p) : dunk(p); if (toRim < 4.3 && near < 1.7 && ahead && Math.random() < dt * 1.6) return layup(p); } else { d = steer(p.plan.x, p.plan.z, L.spd * .95); if (d < .4 && (near > 1.55 || p.plan.t > 5) || p.plan.t > 7 || SPACE.includes(p.seen.at(-1)) && now - p.lastMv < .1) return shoot(p, near < 1.5 && Math.random() < .4); }
    if (near < 1.5 && ahead) { const sx = -(f.pos.z - p.pos.z), sz = f.pos.x - p.pos.x, s = Math.sign(sx * w.x + sz * w.z) || 1, n = Math.hypot(sx, sz) || 1; w.x = w.x * .35 + sx / n * s * L.spd * .85; w.z = w.z * .35 + sz / n * s * L.spd * .85; }
  } else if (M.duo && (ball.holder ? ball.holder.side === p.side : ball.pass?.by.side === p.side)) TEAM.spread(p, dt, L); else if (M.duo && (ball.holder ? ball.holder !== f : ball.pass)) TEAM.help(p, dt, L); else if (ball.holder === f) {
    p.lag.lerp(T3.copy(f.pos).addScaledVector(f.vel, f.state === 'free' ? L.lead : 0), damp(1 / L.react * (f.state === 'move' ? .55 : 1), dt)); const d = flat(p.pos, f.pos), up = ['shoot', 'pump'].includes(f.state) && !f.freed, dr = flat(p.lag, RIM), gap = up ? .78 : clamp(dr * .22, .75, 1.22), k = gap / Math.max(dr, .01), late = flat(p.pos, RIM) > dr + .1;   // late: beaten, he sprints back
    steer(lerp(p.lag.x, RIM.x, k), lerp(p.lag.z, RIM.z, k), L.spd * (late ? 1.09 : 1.02)); const low = f.state === 'layup';
    if (up || low || ['dunk', 'oop'].includes(f.state)) { if (p.react === null) p.react = Math.random() < L.block && d < 2.4 ? low ? rnd(.02, .22) : f.state === 'dunk' ? rnd(.05, .30) : rnd(.20, .40) + .12 * (1 - M.level / 2) : 9; p.react -= dt; if (p.react <= 0) { p.react = 9; jump(p); } } else p.react = null;
    if (d < 1.45 && (f.state === 'free' && f.still > .7 || f.state === 'move' && (f.combo > 3 || !f.fresh)) && Math.random() < dt * L.steal * (f.state === 'move' ? 1.6 : 3.4)) steal(p);
  } else {                                                      // the ball is loose: he keeps his man away from the rim while it flies, then runs to where it will fall
    if (M.duo && !TEAM.chase(p)) return TEAM.box(p, L); const b = ball, fly = b.shot && !b.shot.done && !b.shot.hit && b.shot.by.side !== p.side, B = land(b, 1.75, T3); let x = B.x, z = B.z; if (fly) { const dr = Math.max(.1, flat(f.pos, RIM)), k = clamp(1.7 / dr, .2, .8); x = lerp(RIM.x, f.pos.x, k) + b.v.x * .12; z = lerp(RIM.z, f.pos.z, k); }
    const d = steer(clamp(x, -SX, SX), clamp(z, ZN, ZF), L.spd * 1.15), h = flat(p.pos, b.p); if (!fly && h < 1.0 && b.p.y > 2.1 && b.p.y < 3.0 && b.v.y < 0 && Math.random() < dt * (4 + 4 * M.level)) jump(p); void d;
  }
}

// ------------------------------------------------------------------ simulation
const T1 = V(), T2 = V(), T3 = V(), Q1 = new THREE.Quaternion(), Q2 = new THREE.Quaternion(), turn = (p, face, k) => { p.yaw += angle(face - p.yaw) * k; };
// the body goes where the captured steps go, plus a share of what the stick asks for
function ride(p, dt, k = 1, push = 0) { const r = p.root, q = pathAt(p, p.clip, p.fr, p.cm), dx = (q.x - r.x) * k, dz = (q.z - r.z) * k, C = Math.cos(r.base), S = Math.sin(r.base); r.x = q.x; r.z = q.z; p.vel.set((dx * C + dz * S) / dt, 0, (-dx * S + dz * C) / dt).addScaledVector(p.want, push); p.yaw = r.base + q.yaw; }
// a hard stop, a sharp turn or a half turn at speed: the outside foot goes down first, wide, and the body turns over it
function plant(p, dt) {
  const v = Math.hypot(p.vel.x, p.vel.z), w = Math.hypot(p.want.x, p.want.z);
  // on the spot: one foot after the other, never both turning on the floor
  if (v < .7 && w < .4 && (!p.mo.pt || p.pl?.k === 'stop' && p.pl.t > p.pl.T + .08) && M.mode !== 'menu' && !p.bit && !p.far && p.state === 'free') { const was = p.pl; p.pl = null; const a = angle(heading(p, p.vel, p.want, p.yaw) - p.yaw); if (Math.abs(a) > .55) { const s = Math.sign(a), y = p.yaw + s * Math.min(Math.abs(a), 1.35), C = Math.cos(y), S = Math.sin(y), W_ = p.tr.k * .20, lead = s > 0 ? 0 : 1, f = [0, 1].map(i => { const x = i ? -W_ : W_, z = (i ? .07 : -.05) * p.tr.k, l = i === lead; return { x: p.pos.x + x * C + z * S, z: p.pos.z - x * S + z * C, d: l ? 0 : .20, T: .19, y: y + (i ? -.2 : .2), keep: kept(p, i) }; }); p.pl = { k: 'turn', t: 0, T: .4, x: 0, z: 0, lead, mid: y }; p.mo.pt = { t: 0, f, s: p.pl }; return; } p.pl = was; }
  const q = p.pl; if (q) {
    q.t += dt; const s = p.mo.pt?.s === q ? p.mo.pt : null; if (!s) { p.pl = null; return; } s.t = q.t; const al = p.vel.x * q.x + p.vel.z * q.z, [a, b] = [s.f[q.lead], s.f[1 - q.lead]], off = (f, d = 0) => { if (f && f.out === undefined && q.t >= f.d + f.T) f.out = q.t + d; };
    if (q.k === 'turn') { if (w > .6) { off(a); off(b); } else { if (q.t > .44) off(a); if (q.t > .58) off(b); } return; } if (q.k === 'cut') { if (q.t > q.T + .13) off(a); } else if (q.k === 'back' || w > .6) { if (al < .5) off(b); if (al < -1.5 || q.t > q.T + .34 || w > .6 && q.k === 'stop' && (al > .5 || al < -1)) { off(a); off(b); } } else if (q.t > q.T + .34) { off(b); if (q.t > q.T + .5) off(a); }
    if (q.k === 'stop' && w > 1 && q.t < .16 && (p.want.x * q.x + p.want.z * q.z) / w < -.35) q.k = 'back'; return;
  }
  if (v < 2.6 || p.mo.pt || p.boost > 0 && w > 1 || M.mode === 'menu' || p.bit || p.far) return; const x = p.vel.x / v, z = p.vel.z / v, a = w > .6 ? angle(Math.atan2(p.want.x, p.want.z) - Math.atan2(x, z)) : 0, b = Math.abs(a), k = w < .35 ? v > 2.9 ? 'stop' : '' : b > 1.95 ? 'back' : b > .85 && v > 3 ? 'cut' : ''; if (!k) return;
  const f = [null, null], P = p.pos, W_ = p.tr.k; let lead, T = 0, mid = 0;
  if (k === 'cut') { lead = a > 0 ? 1 : 0; const s = a > 0 ? -1 : 1, ox = s * z, oz = -s * x; const foot = p.mo.P[16 + lead * 4], C = Math.cos(p.yaw), S = Math.sin(p.yaw), bk = Math.max(0, .1 - ((foot.x * C + foot.z * S) * x + (-foot.x * S + foot.z * C) * z)); T = clamp(.11 + bk * .14, .11, .21); const l = T + .02; f[lead] = { x: P.x + p.vel.x * l + ox * .36 * W_, z: P.z + p.vel.z * l + oz * .36 * W_, d: 0, T }; }
  else {
    FV.x = p.vel.x; FV.z = p.vel.z; let X = 0, Z = 0; while (T < .7 && FV.x * x + FV.z * z > .05) { steer(FV, p.want, .02, agile(p)); X += FV.x * .02; Z += FV.z * .02; T += .02; } const A = .37 * W_, B = -.30 * W_;
    if (k === 'back') { const run = Math.atan2(x, z), look = p.guard ? yawTo(P, p.foe.pos) : yawTo(P, RIM), s = angle(look - run) >= 0 ? 1 : -1; mid = run + s * 1.45; lead = s > 0 ? 1 : 0; f[lead] = { x: P.x + X + x * A, z: P.z + Z + z * A, d: 0, T: Math.min(.17, T * .62) }; f[1 - lead] = { x: P.x + X + x * B, z: P.z + Z + z * B, d: Math.min(.12, T * .35), T: .15 }; }
    else { lead = p.mo.cn & 1 ? 1 : 0; const s = lead ? -1 : 1, lx = z * .15 * W_ * s, lz = -x * .15 * W_ * s; f[lead] = { x: P.x + X + x * .30 * W_ + lx, z: P.z + Z + z * .30 * W_ + lz, d: 0, T: .16 }; f[1 - lead] = { x: P.x + X - x * .20 * W_ - lx, z: P.z + Z - z * .20 * W_ - lz, d: .15, T: .16 }; mid = Math.atan2(x, z); }
  }
  { const y = k === 'cut' ? Math.atan2(p.vel.x + p.want.x, p.vel.z + p.want.z) : k === 'back' && p.guard ? yawTo(P, p.foe.pos) : mid; f.forEach((o, i) => { if (o) o.y = y + (i ? -.2 : .2); }); } p.pl = { k, t: 0, T, x, z, lead, mid }; p.mo.pt = { t: 0, f, s: p.pl }; snd.squeak(k === 'cut' ? .6 : 1); if (v > 3.6) fx.dust(f[lead], 3);
}
// where a foot still planted by the stop before is standing: the next step starts from there, not from the clip
function kept(p, i) { const o = p.mo.pt?.f[i]; if (!o || !o.w) return null; if (o.on) return { x: o.x, z: o.z, y: o.yn ?? o.y }; const A = p.mo.P[16 + i * 4], k = p.mo.k, C = Math.cos(p.yaw) * k, S = Math.sin(p.yaw) * k; return { x: p.pos.x + A.x * C + A.z * S, z: p.pos.z - A.x * S + A.z * C, h: A.y, y: o.yn ?? o.y }; }
const SW = { y: 0, w: 0 }, FV = { x: 0, z: 0 }, agile = p => (M.mode === 'menu' ? .8 : .84 + .16 * p.tr.spd) * (.92 + .08 * clamp(p.en / .4, 0, 1));
// where the shoulders want to point, from the speed and the wish of the moment
function heading(p, vel, want, yaw) {
  const q = p.pl; if (q && q.k === 'turn' && Math.hypot(want.x, want.z) < .4) return q.mid; if (q && q.k === 'stop' && Math.hypot(want.x, want.z) < .4 && Math.hypot(vel.x, vel.z) < 1) return q.mid; if (q && q.k !== 'cut' && q.k !== 'turn' && vel.x * q.x + vel.z * q.z > .35 && (q.k === 'back' || Math.hypot(want.x, want.z) < .6)) return q.k === 'back' && p.guard ? yawTo(p.pos, p.foe.pos) : q.mid;
  const f = p.foe, has = ball.holder === p, v = Math.hypot(vel.x, vel.z), w = Math.hypot(want.x, want.z);
  if (has) { const y = yawTo(p.pos, RIM), hx = vel.x * .45 + want.x * .75, hz = vel.z * .45 + want.z * .75, h = Math.hypot(hx, hz), m = h > .5 ? Math.atan2(hx, hz) : yaw, o = Math.abs(angle(m - y)); if (w > 2.1 || v > 2.6) return h > .5 ? m : yaw; if (w > .5) return o < 1.1 ? m : y + clamp(angle(m - y), -.75, .75) * clamp((v - .4) / 1.4, 0, 1); return v < 1.4 ? y : yaw; }
  if (p.guard) {                                                // hips open to one side to back up, a real sprint once beaten
    let face = yawTo(p.pos, f.pos); const a = angle(Math.atan2(want.x, want.z) - face), b = Math.abs(a); if (w > 3.3 && b < 1.2) face += a; else if (w > 1.1 && b > 1.9) { if (!p.gs || b < 2.6) p.gs = a > 0 ? -1 : 1; face -= p.gs * Math.min(1, (w - 1.1) / 1.2) * (Math.PI - b < .9 ? .78 - (Math.PI - b) * .5 : .3); } else p.gs = 0; return face;
  }
  if (w > .5) { const hx = vel.x * .45 + want.x * .75, hz = vel.z * .45 + want.z * .75; return Math.hypot(hx, hz) > .4 ? Math.atan2(hx, hz) : yaw; } if (v > .9) return yaw; return ball.holder && ball.holder !== p ? yawTo(p.pos, ball.holder.pos) : M.dead && p === hero ? yaw : yawTo(p.pos, ball.p);
}
// the next six tenths of a second, with the same rules: [x, z, sin, cos] three times, in the body's axes
function foresee(p, out) {
  const k = agile(p), C = Math.cos(p.yaw) / p.tr.k, S = Math.sin(p.yaw) / p.tr.k, h = .04, gs = p.gs; let x = 0, z = 0; FV.x = p.vel.x; FV.z = p.vel.z; SW.y = p.yaw; SW.w = p.wy; for (let i = 1; i <= 15; i++) { steer(FV, p.want, h, k); x += FV.x * h; z += FV.z * h; swing(SW, M.mode === 'menu' ? p.face : heading(p, FV, p.want, SW.y), Math.hypot(FV.x, FV.z), h, k); if (i % 5 === 0) { const j = (i / 5 - 1) * 4, a = SW.y - p.yaw; out[j] = x * C - z * S; out[j + 1] = x * S + z * C; out[j + 2] = Math.sin(a); out[j + 3] = Math.cos(a); } } p.gs = gs; return out;
}
const faceTo = (p, y, k) => { p.root.base += angle(y - p.root.base) * k; };
function clock(p, dt) { const c = p.ctx, C = Math.cos(p.yaw) / p.tr.k, S = Math.sin(p.yaw) / p.tr.k; c.yaw = p.yaw; c.v.x = p.vel.x * C - p.vel.z * S; c.v.z = p.vel.x * S + p.vel.z * C; c.w.x = p.want.x * C - p.want.z * S; c.w.z = p.want.x * S + p.want.z * C; c.dy = angle(p.face - p.yaw); c.fut = p.state === 'free' && !p.far ? foresee(p, c.ft ??= new Float32Array(12)) : null; c.has = ball.holder === p; c.mir = c.has ? p.hand : p.mo.tag === 'd' ? 0 : p.mo.mir; c.tag = c.has ? 'd' : p.guard ? 'g' : 'f'; p.mo.advance(dt, c); }
function pose(p, dt) {
  const c = p.ctx, f = p.foe, h = ball.holder, air = ['shoot', 'dunk', 'layup'].includes(p.state); c.yaw = p.yaw; c.has = h === p && !(p.freed && air); const sp = Math.hypot(p.vel.x, p.vel.z), slow = clamp(1 - sp / 1.5, 0, 1), near = f.active && flat(p.pos, f.pos) < 3; c.low = c.wide = 0;
  if (p.state === 'free' && !M.podium && !p.sg) { if (M.mode === 'menu') { c.low = .035; c.wide = .055; } else if (c.has) { c.low = lerp(near ? .075 : .03, near ? .15 : .10, slow) + (p.pl ? .05 : 0); c.wide = slow * (near ? .125 : .095); } else if (p.guard) { c.low = .05; c.wide = slow * .05; } else c.wide = slow * .035; } else if (p.state === 'move') c.low = .06;
  { const run = p.state === 'free' && M.mode !== 'menu', k = run ? (p.guard ? .018 : .030) : 0, x = (p.want.x - p.vel.x) * k, z = (p.want.z - p.vel.z) * k, a = Math.min(1, .15 / Math.max(.001, Math.hypot(x, z))), C = Math.cos(p.yaw), S = Math.sin(p.yaw), e = dt ? damp(p.bit ? 15 : 9, dt) : 1, bt = p.bit && p.state === 'free' ? .22 * Math.min(1, p.bit.t / p.bit.T * 1.8) : 0, X = bt ? p.bit.x * bt : x * a, Z = bt ? p.bit.z * bt : z * a; if (bt) { c.low = Math.max(c.low, .10); c.wide = .15; } p.lnx = lerp(p.lnx, X * C - Z * S, e); p.lnz = lerp(p.lnz, X * S + Z * C, e); c.lx = p.lnx; c.lz = p.lnz;   // lean with the change of speed
    // nobody stands like a statue: the weight goes from one leg to the other, the hips sink and rise a little, the chest breathes, more when he is tired
    const q = slow * (p.state === 'free' && !p.sg ? 1 : 0), L = p.lf = lerp(p.lf || 0, q, dt ? damp(4, dt) : 1), u = p.lu = (p.lu ?? Math.random() * 50) + dt * (p.guard ? 1.5 : c.has ? 1.15 : .8), A = p.guard ? 1.25 : 1; c.lx += L * A * (.026 * Math.sin(u * 1.9) + .016 * Math.sin(u * .83 + 1)); c.lz += L * A * .016 * Math.sin(u * 1.31 + 2); c.low += L * (.012 + .012 * Math.sin(u * 2.3 + .6)) * A; c.air = (.5 + .5 * L) * (1 + 2.2 * (1 - (p.en ?? 1))); }
  c.arm = 0; c.open = p.state === 'dunk' && !!p.oop && !p.oop.got; if (p.state === 'oop' && p.oop?.out && p.oop.t < .34) { c.arm = p.oop.arm; c.reach = T3.set(p.pos.x + Math.sin(p.yaw) * .5, 1.75 + p.oop.t * 1.4, p.pos.z + Math.cos(p.yaw) * .5); } else c.reach = p.state === 'free' && h === f && f.active && (f.state === 'shoot' || f.state === 'pump') && !f.freed && flat(p.pos, f.pos) < 2.3 ? T3.copy(f.mo.ball).setY(Math.max(2.3, f.mo.ball.y + .18)) : null;
  if (M.mode === 'menu' && p.state !== 'dunk') { c.look.copy(eye); c.lookK = .75; } else if (ball.oop === p) { c.look.copy(ball.p); c.lookK = .95; } else if (air) { c.look.copy(RIM); c.lookK = .9; } else if (p.state === 'party') { c.look.copy(eye); c.lookK = p.clip === 'Beaten' ? 0 : p.clip === 'Celebrate' ? .3 : .9; } else if (h === p) { f.active && flat(p.pos, f.pos) < 4 && (p.lu || 0) % 5 > 1.1 ? c.look.set(f.pos.x, 1.55, f.pos.z) : c.look.copy(RIM); c.lookK = .8; } else { c.look.copy(h ? h.mo.ball : ball.p); c.lookK = .85; }
  const g = c.grip ??= { w: 0, 7: null, 11: null, a: V(), b: V() }; if (p.state === 'dunk' && !p.denied) { const q = p.mo.c, F = p.fr; g.w = smooth(q.s, q.s + 3, F) * (1 - smooth(q.s + q.hang - .5, q.s + q.hang + 2, F)); if (g.w) { const y = RIM.y - .045 - arena.shake * .6, x = RIM.x - Math.sin(p.yawT) * .30, z = RIM.z - Math.cos(p.yawT) * .30, l = TWO[p.dkn] ? .11 : 0, C = Math.cos(p.yaw) * l, S = Math.sin(p.yaw) * l; const lh = p.cm && !l; g[11] = lh ? null : g.a.set(x - C, y, z + S); g[7] = l ? g.b.set(x + C, y, z - S) : lh ? g.a.set(x, y, z) : null; } } else g.w = 0;
  p.mo.up = rise(p); p.mo.solve(dt, c); p.body.root.position.y = p.mo.up; p.obj.rotation.y = p.yaw; const C = Math.cos(p.yaw), S = Math.sin(p.yaw), v = p.vel; if (dt > 0) { T1.set(v.x, p.mo.fv[7], v.z); T2.copy(T1).sub(p.pv).divideScalar(dt).clampLength(0, 30); p.pv.copy(T1); p.acc.set(T2.x * C - T2.z * S, T2.y, T2.x * S + T2.z * C); p.lv.set(v.x * C - v.z * S, T1.y, v.x * S + v.z * C); } p.body.live(dt, p.acc, p.lv);
}
// left alone with the ball he plays with it: real dribbles between the legs and behind the back, dropped at once when something is asked of him
const TOYS = ['Idle1', 'Idle2', 'Idle3'];
function toy(p, dt) {
  const f = p.foe, w = Math.hypot(p.want.x, p.want.z), v = Math.hypot(p.vel.x, p.vel.z), own = ball.holder === p, room = !f.active || flat(p.pos, f.pos) > (p.sg ? 2.0 : 2.5), h = p.mo.owner;
  if (p.sg) { if (h >= 0) p.hand = 1 - h; if (w < .25 && own && room && !M.over && p.fr < p.mo.c.n - 5) return true; p.free(); p.sgT = 0; p.sgN = rnd(.5, 1.6); return false; }
  if (w > .15 || v > .4 || !own || !room || p.pl || p.mo.pt || p.bit || M.hold > 0 || M.dead && M.mode !== 'solo' && M.mode !== 'menu' || M.preview || M.over || M.podium) { p.sgT = 0; return false; } p.sgT = (p.sgT || 0) + dt;
  if (p.sgT < (p.sgN ??= 1.1) || p.mo.hold !== 1 - p.hand || p.mo.ball.y < .55 * p.tr.k) return false; const n = pick(TOYS.filter(n => n !== p.sgL)); p.play(n, { mir: p.hand, half: .17 }); p.sg = p.sgL = n; return true;
}
function stepPlayer(p, dt) {
  p.t += dt; p.cool = Math.max(0, p.cool - dt); p.boost = Math.max(0, p.boost - dt); const f = p.foe, has = ball.holder === p; if (p.bit) { p.bit.t -= dt; if (p.bit.t <= 0 || has || M.dead) p.bit = null; else if (p.state === 'free') p.want.set(p.bit.x, 0, p.bit.z).multiplyScalar(2.9 * Math.min(1, .3 + p.bit.t / p.bit.T)); } if (has) p.still = p.vel.length() < .8 ? p.still + dt : 0; if (M.mode === 'match' || M.mode === 'net') { const v = Math.hypot(p.vel.x, p.vel.z); tire(p, dt * (M.dead ? -REST.dead : v > 3.3 ? TIRE.sprint * v / 4.2 : v > 1 ? -REST.walk : -REST.still)); } p.guard = !has && f.active && ball.holder === f && !M.dead && !M.intro && flat(p.pos, f.pos) < 4.2; clock(p, dt); const F = p.fr; p.ka = damp(16, dt);
  if (p.state === 'free') {
    if (p.boost > 0) p.want.multiplyScalar(p.tr.burst + (now - p.won < 1.2 ? .08 : 0)); const k = agile(p), sg = toy(p, dt); if (dt && !sg) plant(p, dt); steer(p.vel, p.want, dt, k); const v = Math.hypot(p.vel.x, p.vel.z); p.face = M.mode === 'menu' ? p.face : heading(p, p.vel, p.want, p.yaw); if (dt) { SW.y = p.yaw; SW.w = p.wy; swing(SW, p.face, v, dt, k * (p.pl?.k === 'turn' ? .62 : 1)); p.yaw = SW.y; p.wy = SW.w; } if (sg) { p.yaw = p.root.base + pathAt(p, p.clip, p.fr, p.cm).yaw; p.wy = 0; }
    // the steps carry the body: what the feet do and what the stick asks are brought together, so that a planted foot stays where it is
    const r = p.mo.rv, C = Math.cos(p.yaw), S = Math.sin(p.yaw), cap = .22 + .26 * v; let ex = (r.x * C + r.z * S) * p.tr.k - p.vel.x, ez = (-r.x * S + r.z * C) * p.tr.k - p.vel.z; const l = Math.hypot(ex, ez), q = l > cap ? cap / l : 1, e = damp(14, dt); p.sx = lerp(p.sx, ex * q, e); p.sz = lerp(p.sz, ez * q, e);
    if (p.joy) { const q = p.joy; if (now > q.t || !(M.dead || M.mode === 'solo')) p.joy = null; else if (now >= q.at && v < 1.6) { p.joy = null; p.go('party'); p.play(q.n, { half: .16 }); } }
  } else if (p.state === 'oop') {
    const o = p.oop, d = flat(p.pos, RIM); o.t += dt; p.want.set(RIM.x - p.pos.x, 0, RIM.z - p.pos.z).multiplyScalar((o.out ? 4.95 : 4.3) * p.tr.spd / Math.max(d, .1)); if (d < 1.5) p.want.multiplyScalar(.2); steer(p.vel, p.want, dt, 1.1); p.face = yawTo(p.pos, RIM); turn(p, p.face, damp(7, dt));
    if (o.out ? ball.oop !== p : !has) { p.oop = null; p.free(); } else if (!o.out) { if (p.mo.hold >= 0 && ball.p.y > .85 * p.tr.k && o.t > .05 || o.t > .45) lob(p); } else if (o.t > .24 && d <= LEAP(p)) { if (o.risk) o.miss = Math.random() < fumble(o.risk, heat(p), p.tr); dunk(p, o.name); }
  } else if (p.state === 'move') {
    const m = MV[p.mv], c = p.ci, rim = yawTo(p.pos, RIM), w = Math.hypot(p.want.x, p.want.z) > .8 ? Math.atan2(p.want.x, p.want.z) : rim; faceTo(p, p.fast && Math.abs(angle(w - rim)) < 1.9 ? w : rim, damp(p.fast ? 5 : 7, dt)); const won = now - p.won < .6; ride(p, dt, p.rk, won ? .24 + .34 * clamp((F - c.hit) / Math.max(1, c.n - c.hit) * 1.6, 0, 1) : .24); if (won && !calm && Math.random() < .5) fx.trail(p.pos, p.look.aid);
    if (!p.hitT && F >= Math.min(c.hit, 12)) { p.hitT = true; const d = flat(p.pos, f.pos); if (auth() && f.active && d < 2.35 && ['free', 'block', 'steal'].includes(f.state)) { feint(p, f, d); } }
    if (F >= c.n * (p.fast ? p.queue ? .88 : .94 : p.queue || p.next ? .74 : now - p.won < .6 && Math.hypot(p.want.x, p.want.z) > .8 ? .74 : .86) || !has) { if (m.sw && has) p.hand = 1 - p.hand; if (p.next && has && !['A', 'B', 'C', 'P'].includes(p.queue)) { p.queue = p.next; p.qT = now; p.next = null; } p.lastMv = now; const w_ = now - p.won < .6, v_ = Math.hypot(p.want.x, p.want.z); p.boost = w_ ? .45 + .4 * p.wq : f.active && flat(p.pos, f.pos) < 2 ? .2 : .4; if (w_ && !p.queue && v_ > .8) p.vel.lerp(p.want, .75); const q = p.queue; p.queue = null; p.free(); if (q && now - p.qT < .75 && has) q === 'A' ? shoot(p) : q === 'B' ? dunk(p) : q === 'C' ? alley(p) : q === 'P' ? TEAM.pass(p, TEAM.mateOf(p)) : move(p, q); }
  } else if (p.state === 'shoot') {
    if (p === hero && !p.freed) gauge(p); faceTo(p, yawTo(p.pos, RIM) + p.aimY - p.endy, p.ka * (p.sc === 'Turn' ? .6 : 1)); ride(p, dt); if (F > 10 && F < 27) p.vel.add(p.drift);
    if (!p.freed) { if (!has) { p.free(); $('meter').hidden = true; } else if (p === hero ? M.mode !== 'menu' && !input.a && p.t < .15 : p.bluff && p.t > .1) { p.go('pump'); p.play('Pump', { half: .09 }); if (p === hero) { $('meter').hidden = true; grade('Feinte', p); } } else { if (p.relT === null) { if (p === hero && M.mode !== 'menu' ? !input.a : p.t >= p.aimT) p.relT = p.t; else if (p.t > REL * 1.2) p.relT = p.t; } if (p.t >= REL) { p.mo.f = p.mo.c.o + 20; p.mo.paused = p.relT === null; if (p.relT !== null) release(p); } if (p === hero) { bar((p.relT ?? p.t) / REL); gaugeAt(p); } } }
    else if (F > Math.min(p.mo.c.n - 3, Math.hypot(p.want.x, p.want.z) > .5 ? 31 : 44)) p.free(); if (p.freed) p.mo.paused = false;
  } else if (p.state === 'pass') TEAM.passing(p, dt, faceTo, ride); else if (p.state === 'catch') TEAM.catching(p, dt, faceTo, ride);
  else if (p.state === 'reb') { ride(p, dt, .6, .28); const L = p.mo.c.land; if (F > L && !p.landed) { p.landed = true; snd.land(.5); } if (!has || F > L + (Math.hypot(p.want.x, p.want.z) > .5 ? 3 : 8)) p.free(); }
  else if (p.state === 'pump') { faceTo(p, yawTo(p.pos, RIM), p.ka); ride(p, dt); if (F > 15) { p.free(); p.lastMv = now; p.boost = .4; } }
  else if (p.state === 'layup' || p.state === 'dunk') {
    const dk = p.state === 'dunk', c = p.mo.c, key = dk ? c.s : c.rel, o = p.oop; run(p); if (o && !o.got) { if (ball.oop !== p) { p.oop = null; p.freed = true; } else if (F >= o.f && o.miss) { b_slip(p); } else if (F >= o.f) { o.got = true; ball.oop = null; ball.give(p); p.mo.meet(ball.p, p.pos, p.yaw); snd.slap(); if (!p.far) snd.combo(6); } } else if (!p.freed && !has) p.freed = true;
    if (dk && !p.met && !p.freed) meet(p, F, key - 8);
    if (dk && M.mode !== 'net' && !calm && !p.denied && F > key - 7 && F < key + 5) M.slow = .12;
    if (!p.freed && F >= key - .3) { p.freed = true; if (M.mode === 'solo') M.tries++; if (!dk) { const L = LAY[p.fin] || LAY.Layup, make = Math.random() < layin(L.k, p.tr, heat(p), L.h); toss(p, { make, lay: true, top: Math.max(L.top, p.handAt(V()).y + .28), spin: 4 }, { pts: 2, make, lay: true, c: heat(p), kind: p.fin }); tried(p); }
      else if (p.denied) { tried(p); ball.drop(V(rnd(-2, 2), 4.5, 4.5)); ball.lastBy = p; ball.noPick = p; ball.noT = .8; tell('rej', p); if (p.foe.state === 'free' && !p.foe.far) jump(p.foe); } else { ball.p.copy(RIM).y += .06; ball.drop(V(0, -7, 0)); ball.lastBy = ball.noPick = p; ball.noT = .8; if (M.mode === 'menu') { snd.dunk(); arena.hit(3.2); } else { const sh = ball.shot = { by: p, pts: 2, t: 0, dunk: true, make: true, oop: !!o?.got, poster: p.post, c: heat(p) }; tried(p); scored(sh); } } }
    if (dk) arena.load = p.freed && !p.denied && F < c.s + c.hang ? .085 : 0;
    if (F > c.land && !p.landed) { p.landed = true; fx.dust(p.pos, dk ? 10 : 5); snd.land(dk ? 1 : .55); } if (F > c.n - (dk ? 3 : 5) || F > c.land + 5 && Math.hypot(p.want.x, p.want.z) > .5) p.free();
  } else if (p.state === 'block') { if (ball.holder && ball.holder !== p) faceTo(p, yawTo(p.pos, ball.holder.pos), p.ka); ride(p, dt, .6, .28); if (F > p.mo.c.land && !p.landed) { p.landed = true; snd.land(.45); } if (F > 31) p.free(); }
  else if (p.state === 'steal') { const h = ball.holder; if (h && h !== p) faceTo(p, yawTo(p.pos, h.pos), p.ka); ride(p, dt, 1, .1); if (h && h !== p && p.t < .24 && flat(p.pos, h.pos) > .8) { T1.set(Math.sin(p.root.base), 0, Math.cos(p.root.base)).multiplyScalar(3.6); p.vel.add(T1); } if (!p.tried && F >= 7) { p.tried = true; if (auth()) grab(p); else M.act = (M.act || 0) + 1; } if (F > 16) p.free(); }
  else if (p.state === 'stumble') { if (p.down && p.t < .4) faceTo(p, p.fallY, damp(11, dt)); ride(p, dt); if (p.down) { if (F > p.mo.c.n - 3) p.mo.paused = true; if (p.t > 2.1) { p.down = false; p.play('GetUp', { half: .16, speed: 1.2 }); } } else if (F > (p.clip === 'GetUp' ? Math.hypot(p.want.x, p.want.z) > .5 && !M.dead ? 52 : p.mo.c.n - 3 : 33)) p.free(); }
  else if (p.state === 'party') { ride(p, dt, M.over ? .25 : 1); if (p.clip === 'Beaten' || p.clip === 'Three' || p.clip === 'Flex' || p.clip === 'Shimmy') turn(p, p.face = yawTo(p.pos, eye) * .85, damp(4, dt)), p.root.base = p.yaw; if (F > p.mo.c.n - 4) { if (!M.over) p.free(); else p.play(p.clip === 'Beaten' ? 'Beaten' : pick(['Celebrate', 'Flex', 'Shimmy']), { half: .2 }); } }
  if (!['dunk', 'layup'].includes(p.state)) { if (p.state !== 'free') { p.sx = p.sz = p.wy = 0; if (p.pl) { p.pl = null; for (const f of p.mo.pt?.f || []) if (f) f.out ??= p.mo.pt.t; } if (p.mo.pt) p.mo.pt.t += dt; } p.pos.x = clamp(p.pos.x + (p.vel.x + p.sx) * dt, -SX, SX); p.pos.z = clamp(p.pos.z + (p.vel.z + p.sz) * dt, ZN, ZF); }
  if (has && p.clear && isThree(p.pos)) { p.clear = false; if (p === hero) hint(''); p.plan = null; } pose(p, dt);
}
function bump() { const S = M.squad; for (let i = 0; i < S.length; i++) for (let j = i + 1; j < S.length; j++) shove(S[i], S[j]); }
function shove(a, b) { if (!a.active || !b.active || [a, b].some(p => ['dunk', 'layup'].includes(p.state))) return; const dx = b.pos.x - a.pos.x, dz = b.pos.z - a.pos.z, d = Math.hypot(dx, dz) || .001, R = [a, b].some(p => p.state === 'stumble' || p.bit) ? .55 : .72; if (d < R) { const k = Math.min(R - d, .06) / d, s = ball.holder === a ? .72 : ball.holder === b ? .28 : .5, ma = a.tr.mass, mb = b.tr.mass, ha = b.far ? 1 : s * mb / (s * mb + (1 - s) * ma); a.pos.x -= dx * k * ha; a.pos.z -= dz * k * ha; if (!b.far) { b.pos.x += dx * k * (1 - ha); b.pos.z += dz * k * (1 - ha); } const h = ball.holder; if (h && (h === a || h === b) && a.side !== b.side && !h.far && h.state === 'free' && !h.foe.bit) h.vel.multiplyScalar(.955); } }


const YARD = [9.3, -9.2, 12];
// what the flying ball touches
function heard(k, v) {
  const b = ball, boss = auth(), S = b.shot; if (k === 'floor') { snd.bounce(clamp(v / 7, .12, 1)); if (boss && S && !S.done) missed(); }
  else if (k === 'rim') { if (S) S.hit = true; const x = b.sim.z - RIM.z; snd.rim(clamp(.25 + v * .22, .3, 1.1), x < -.08 ? 'back' : x > .12 ? 'front' : 'side'); arena.hit(clamp(v * .12, .06, .8)); }
  else if (k === 'board') { if (S) S.hit = true; snd.board(clamp(v / 4, .25, 1)); arena.hit(.10); } else if (k === 'pole') snd.board(.6); else if (k === 'wall') snd.board(.35);
  else if (k === 'in' && !S?.dunk) { arena.hit(.12); if (boss && S && !S.done) { if (M.mode === 'solo' && !S.lay) M.tries++; scored(S); } else if (boss) snd.swish(); }
}
function stepBall(dt) {
  const b = ball, boss = auth(); if (b.noT > 0) b.noT -= dt;
  if (b.holder) {                                              // carried: turns with the hand that has it, rolls between two hands
    const p = b.holder, h = p.mo.hold; b.p.copy(p.mo.ball); if (h >= 0) { const q = p.mo.G[h === 1 ? 13 : h === 0 ? 9 : 13]; Q1.setFromAxisAngle(T1.set(0, 1, 0), p.yaw).multiply(q); if (b.hh === h && b.hp === p) b.m.quaternion.premultiply(Q2.copy(b.hq).invert().premultiply(Q1)); b.hq.copy(Q1); } else { Q1.setFromAxisAngle(T1.set(Math.cos(p.yaw), 0, -Math.sin(p.yaw)), 3.2 * dt); b.m.quaternion.premultiply(Q1); } b.hh = h; b.hp = p;
    const low = b.p.y < .24; if (low && !b.low && p.state !== 'shoot') snd.bounce(M.mode === 'menu' ? .35 : p === hero ? .8 : .55); b.low = low; return; }
  if (b.state === 'dead') return; const led = boss && (b.oop ? guide(b, dt) : b.pass && TEAM.carry(b, dt)), S = b.shot; if (S) S.t += dt; if (b.holder) return; const ghost = S && (S.dunk || S.how === 'ghost' && !S.done);
  if (!led) {                                                  // always the same small step: what was planned at the release is what happens
    const q = b.sim; q.x = b.p.x; q.y = b.p.y; q.z = b.p.z; q.vx = b.v.x; q.vy = b.v.y; q.vz = b.v.z; q.wx = b.w.x; q.wy = b.w.y; q.wz = b.w.z; b.acc = Math.min(.12, b.acc + dt); while (b.acc >= TICK) { b.acc -= TICK; fly(q, heard, ghost, YARD); if (b.holder || b.state === 'dead') break; } b.p.set(q.x, q.y, q.z); b.v.set(q.vx, q.vy, q.vz); b.w.set(q.wx, q.wy, q.wz); }
  const w = led ? 0 : b.w.length(); if (w > .01) { Q1.setFromAxisAngle(T1.copy(b.w).divideScalar(w), w * dt); b.m.quaternion.premultiply(Q1); }
  if (b.shot?.fire && !b.shot.done) fx.add(b.p, V(rnd(-.4, .4), rnd(.2, 1), rnd(-.4, .4)), .4, rnd(.8, 1.4), Math.random() < .5 ? '#ff7a1a' : '#ffc52e', -.1); if (!boss) return;
  let got = null, gq = 9;                                       // both can reach it: the closer one, the better jumper or the one who did not just shoot has it
  if (b.holder || b.pass) return; for (const p of M.squad) {                              // blocks and loose balls
    if (!p.active || b.oop === p || ['stumble', 'dunk', 'layup'].includes(p.state) || b.oop && (b.oop.oop?.t || 0) < .3 && p.state !== 'block') continue; const jp = p.state === 'block' ? Math.max(0, p.mo.pel[1] - 1.06) / .45 : 0, up = jp > .1 ? jp + p.tr.leap : jp;
    if (b.shot && b.shot.by.side !== p.side && !b.shot.done && b.shot.t < .55 && up > .25 && b.v.y > -1) { const k = (p.far ? .12 : 0) + p.tr.block; p.palm(0, T1); p.palm(1, T2); T3.set(p.pos.x, (1.35 + p.mo.pel[1]) * p.tr.k, p.pos.z); if (Math.min(T1.distanceTo(b.p), T2.distanceTo(b.p)) < .40 + k || T3.distanceTo(b.p) < .70 + k) { b.v.set((b.p.x - p.pos.x) * 2 + rnd(-1.5, 1.5), 2.6, (b.p.z - p.pos.z) * 2 + rnd(1, 4)); b.shot = null; b.noT = .35; tell('block', p); continue; } }
    if (M.over || M.dead && M.mode !== 'solo' || p.busy && p.state !== 'block' || b.noT > 0 && b.noPick === p || b.shot && !b.shot.done && b.v.y > -1) continue; if (flat(p.pos, b.p) < (b.lastBy === p && M.mode !== 'solo' ? .73 : .84) + p.tr.reb && b.p.y < 1.75 + .75 * up + p.tr.high) { const q = flat(p.pos, b.p) - 1.5 * p.tr.reb - .25 * up + (b.lastBy === p ? .12 : 0) + rnd(-.22, .22); if (q < gq) { gq = q; got = p; } }
  }
  if (got && !b.holder) { if (b.shot && !b.shot.done) missed(); const mine = b.lastBy === got || M.duo && b.lastBy?.side === got.side; const loose = b.poke; take(got); secure(got); if (!loose) tell(mine ? 'own' : 'board', got); else if (mine) snd.slap(.7); else tell('steal', got); }
}
function strays(dt) {                                         // nobody can reach it: whistle, then the other side gets the ball
  const b = ball, live = auth() && !b.holder && b.state === 'air' && !(b.shot && !b.shot.done) && !(M.mode !== 'solo' && M.dead); if (!live || M.mode === 'menu') { M.stray = 0; return; }
  M.stray = (M.stray || 0) + dt * ((b.p.z < -7.9 || b.p.z > 9) && b.p.y < 1 ? 10 : 1); if (M.stray < 7) return; M.stray = 0;
  if (M.mode === 'solo') { b.state = 'dead'; wipe(() => { if (M.mode === 'solo') possession(hero); }); return; }
  M.dead = true; const to = b.poke ? b.lastBy : other(b.lastBy || rival); tell('oob', to); later(1.1, () => { tell('wipe', to); wipe(() => { if (M.mode !== 'menu' && !M.over) possession(to); }); });
}
function missed() { const s = ball.shot; s.done = true; if (M.mode === 'solo') { if (!s.lay) M.tries++; M.streak = 0; } else if (s.by === hero) M.streak = 0; hud(); }

// ------------------------------------------------------------------ online: what this side sends and how it follows the other
const R2 = v => Math.round(v * 100) / 100, NUM = (v, a, b, d = 0) => typeof v === 'number' && isFinite(v) ? clamp(v, a, b) : d;
export function packet() {
  const p = hero, b = ball, s = b.shot; return { p: [R2(p.pos.x), R2(p.pos.y), R2(p.pos.z), R2(p.yaw), R2(p.vel.x), R2(p.vel.z)], a: [p.clip, p.anim, R2(p.spd || 1), p.state, R2(p.t), p.hand, p.clear ? 1 : 0, p.mo.paused ? 1 : 0, p.cm || 0, Math.round(p.fr), R2(p.want.x), R2(p.want.z)], act: M.act || 0,
    g: { e: M.ep, o: M.own ? 1 : 2, sc: [...M.score], c: R2(M.clock), ot: M.ot ? 1 : 0, d: M.dead ? 1 : 0, po: [M.po, M.poTo ?? 0, M.first ? 1 : 0], fin: M.fin || 0, h: b.holder ? (b.holder === hero ? 1 : 2) : 0, b: [b.p.x, b.p.y, b.p.z, b.v.x, b.v.y, b.v.z].map(R2), s: s ? [s.by === hero ? 1 : 2, s.pts, s.make ? 1 : 0, s.dunk ? 1 : s.lay ? 2 : 0, s.done ? 1 : 0, s.perf ? 2 : s.fire ? 1 : 0] : 0, ev: M.ev } };
}
const far = { p: V(), v: V(), want: V(), yaw: 0, n: -1, at: 0, act: 0, seen: 0, po: 0, hold: 0 };
export function resetFar() { Object.assign(far, { n: -1, at: 0, act: 0, seen: 0, po: 0, hold: 0, has: false }); M.act = 0; M.fin = 0; }
export function receive(d) {
  if (M.mode !== 'net' || !d || !Array.isArray(d.p) || !Array.isArray(d.a) || !d.g) return; const r = rival, q = d.p; far.p.set(NUM(q[0], -12, 12), NUM(q[1], 0, 3), NUM(q[2], -12, 12)); far.yaw = NUM(q[3], -1e4, 1e4); far.v.set(NUM(q[4], -9, 9), 0, NUM(q[5], -9, 9)); far.at = now; far.has = true;
  const [clip, n, spd, state, t, hand, clear, hold, mir, fr, wx, wz] = d.a; far.want.set(NUM(wx, -7, 7), 0, NUM(wz, -7, 7)); far.hold = hold === 1; if (typeof state === 'string' && state.length < 9) { if (r.state !== state || n !== far.n) { r.go(state); r.t = NUM(t, 0, 9); } else r.t = Math.max(r.t, NUM(t, 0, 9)); } r.hand = hand === 1 ? 1 : 0; r.clear = clear === 1; if (typeof n === 'number' && typeof clip === 'string') { if (!clip) { if (r.clip) { r.clip = ''; r.mo.stopClip(); } far.n = n; } else if (n !== far.n) { const c = clipInfo(clip); if (c) { far.n = n; r.play(clip, { mir: mir === 1 ? 1 : 0, half: .09, speed: NUM(spd, .3, 2, 1), at: NUM(fr, 0, c.n - 2) | 0 }); } } }
  const g = d.g, e = NUM(g.e, 0, 1e6), act = NUM(d.act, 0, 1e6); if (M.over && !g.fin) return;
  if (e > M.ep || e === M.ep && !M.own) {
    const to = g.o === 2; M.ep = e; M.own = to; if (Array.isArray(g.sc)) M.score = [NUM(g.sc[1], 0, 999) | 0, NUM(g.sc[0], 0, 999) | 0]; M.clock = NUM(g.c, 0, 999); M.ot = g.ot === 1; M.dead = g.d === 1; const po = Array.isArray(g.po) ? NUM(g.po[0], 0, 1e6) : 0;
    if (po > far.po && po > M.po) { M.po = po; M.wait = null; place(g.h === 1 ? rival : hero, g.po[2] === 1); }
    const h = g.h === 1 ? rival : g.h === 2 ? hero : null, b = ball; if (h) { if (b.holder !== h) { const was = b.lastBy; b.give(h); if (h === hero) { hero.hand = 0; hero.clear = was !== hero; if (hero.busy && hero.state !== 'stumble') hero.free(); hero.cool = Math.max(hero.cool, .1); } else if (hero.busy && ['shoot', 'move', 'dunk', 'layup'].includes(hero.state)) hero.free(); $('meter').hidden = true; } }
    else if (Array.isArray(g.b)) { const [x, y, z, vx, vy, vz] = g.b.map(v => NUM(v, -30, 30)); if (b.holder || b.state !== 'air') { b.drop(V(vx, vy, vz)); b.p.set(x, y, z); } else { T1.set(x, y, z); if (T1.distanceTo(b.p) > 1.1) b.p.copy(T1); else b.p.lerp(T1, .22); b.v.lerp(T2.set(vx, vy, vz), .5); } b.lastBy = Array.isArray(g.s) && g.s[0] === 2 ? hero : rival; if (Array.isArray(g.s)) { const s = g.s; b.shot = { by: s[0] === 1 ? rival : hero, pts: s[1] === 3 ? 3 : 2, make: s[2] === 1, dunk: s[3] === 1, lay: s[3] === 2, done: s[4] === 1, fire: s[5] === 1, perf: s[5] === 2, t: b.shot?.t || 0 }; } else b.shot = null; }
    hud(); if (g.fin && !M.over) finish();
  }
  if (Array.isArray(g.ev)) for (const v of g.ev) if (Array.isArray(v) && NUM(v[0], 0, 1e6) > far.seen) { far.seen = v[0]; if (v[1] === 'score') { const a = Array.isArray(v[3]) ? v[3] : [2, 'shot']; show('score', v[2] === 1 ? rival : hero, [a[0] === 3 ? 3 : 2, a[1] === 'dunk' || a[1] === 'oop' || a[1] === 'poster' ? a[1] : a[1] === 'lay' ? 'lay' : 'shot']); if (v[2] === 1) M.streak = 0; } else if (typeof v[1] === 'string') show(v[1], v[2] === 1 ? rival : hero, v[1] === 'bite' || v[1] === 'att' && Array.isArray(v[3]) ? v[3] : undefined); }
  if (act > far.act) { far.act = act; if (M.own) grab(rival); }
}
function follow(p, dt) {                                      // the other player, between two messages
  p.t += dt; if (p.bit && (p.bit.t -= dt) <= 0) p.bit = null; const age = Math.min(now - far.at, .3), k = T1.copy(far.p).addScaledVector(far.v, age); if (!far.has) { clock(p, dt); return pose(p, dt); } if (k.distanceTo(p.pos) > 2.6) p.pos.copy(k); else { const a = damp(13, dt); p.pos.x = lerp(p.pos.x, k.x, a); p.pos.z = lerp(p.pos.z, k.z, a); } p.vel.copy(far.v); p.want.copy(far.want); p.face = far.yaw; turn(p, far.yaw, damp(14, dt)); p.guard = ball.holder === hero && !M.dead && flat(p.pos, hero.pos) < 4.2; p.freed = ball.holder !== p;
  clock(p, dt); if ((SHOT[p.clip] || /^Shot[BCD]$/.test(p.clip)) && p.mo.name) p.mo.paused = ball.holder === p && p.fr >= 20 && far.hold; if (p.mo.done) { p.clip = ''; p.mo.stopClip(); } if (ball.holder === p) p.still = p.vel.length() < .8 ? p.still + dt : 0; pose(p, dt);
}

// ------------------------------------------------------------------ instant replay of the last dunk
const rec = { f: [], t: 0, clear() { this.f.length = 0; this.t = 0; this.oop = false; },
  keep(dt) { this.t += dt; if (this.t < 1 / 30) return; this.t %= 1 / 30; const s = M.squad.map(p => p.active ? { o: p.mo.o.slice(), op: p.mo.op.slice(), x: p.pos.x, z: p.pos.z, y: p.yaw, up: p.mo.up, sw: p.body.sw.clone() } : null); this.f.push({ s, b: ball.p.clone(), q: ball.m.quaternion.clone(), r: arena.shake }); if (this.f.length > 150) this.f.shift(); if (ball.shot?.oop) this.oop = true; if (ball.shot?.dunk && !this.hit) this.hit = this.f.length; },
  start(next) { const n = this.f.length, key = this.f.findIndex(f => f.b.y > RIM.y + .02 && flat(f.b, RIM) < .25 && f.r === 0 || Math.abs(f.r) > .01); if (n < 40 || key < 12) { this.clear(); return next(); } M.replay = { a: Math.max(0, key - (this.oop ? 58 : 30)), b: Math.min(n - 1, key + 26), key, t: 0, next, side: this.f[key].s.reduce((m, a, i, S) => a && flat(this.f[key].b, a) < flat(this.f[key].b, S[m] || { x: 99, z: 99 }) ? i : m, 0) }; M.wait = null; $('hud').classList.add('rep'); const by = M.squad[M.replay.side]; $('rn').textContent = `${called(by)}, ${(item('dunk', by.dkn)?.n || 'Dunk').toLowerCase()}${this.oop ? ' en alley-oop' : ''}`; M.snap = true; hint(''); },
  stop() { const r = M.replay; if (!r) return; M.replay = null; $('hud').classList.remove('rep'); this.clear(); r.next(); },
  play(dt) { const r = M.replay, i = r.a + r.t * 30; r.t += dt * (Math.abs(i - r.key) < 9 ? .26 : .72); if (i >= r.b) return this.stop(); const f = this.f[i | 0], g = this.f[Math.min(this.f.length - 1, (i | 0) + 1)], k = i % 1; M.squad.forEach((p, j) => { const a = f.s[j], b = g.s[j]; if (!a || !b) return; p.mo.show(a, b, k); p.pos.set(lerp(a.x, b.x, k), 0, lerp(a.z, b.z, k)); p.body.root.position.y = lerp(a.up, b.up, k); p.obj.rotation.y = a.y + angle(b.y - a.y) * k; p.body.sw.copy(a.sw); p.body.live(0, T1, T1, dt * (Math.abs(i - r.key) < 9 ? .26 : .72)); }); ball.p.lerpVectors(f.b, g.b, k); ball.m.quaternion.slerpQuaternions(f.q, g.q, k); if (f.r === 0 && g.r) arena.hit(1.6); arena.tick(dt * .4, ball.p, cam); ball.burn(dt * .4); crowd.tick(dt * .5, 1); fx.tick(dt * .4); for (const p of M.squad) p.glow(dt * .5); r.p = M.squad[r.side]; camera(dt); } };

// ------------------------------------------------------------------ camera
export const eye = V(0, 3, 12), look = V(0, 1.5, 0); const E = V(), K = V();
const STAGE = { home: [1.55, 1.12, 5.2, 30], full: [1.45, 1.06, 5.6, 28], head: [1.86, 1.80, 1.9, 24], torso: [1.45, 1.28, 2.9, 26], arm: [1.40, 1.24, 2.9, 26], legs: [.85, .62, 2.9, 26], feet: [.55, .16, 1.9, 24], dunk: [2.2, 1.9, 7.6, 36], build: [1.25, 1.08, 5.9, 28] };   // eye height, target height, distance, lens
export const stage = { view: 'home', spin: 0, x: 0, y: 0, aid: false };
function camera(dt) {
  const tall = cam.aspect < .8; let yaw = 0, fov = tall ? 50 : 35, kx = 0, ky = 0, sp = 3.6, blur = .16, F = hero.pos; const R = M.replay;
  if (R) { const p = R.p.pos, u = clamp(R.t / 1.9, 0, 1), s = R.sd ??= p.x > .3 ? -1 : p.x < -.3 ? 1 : Math.random() < .5 ? -1 : 1, w = clamp((flat(p, RIM) - 1.3) / 3, 0, 1.3), a = lerp(lerp(.35, 1.05, Math.min(1, w)), 1.15, u) * s, d = (tall ? 5.6 : 3.9) + w * (tall ? 2.4 : 2.1);   // w: still far from the rim, stand back and lower the eyes
     E.set(RIM.x + Math.sin(a) * d, lerp(1.0, 1.9, u), RIM.z + Math.cos(a) * d); const m = tall ? .5 - Math.min(1, w) * .32 : .5; K.set(lerp(p.x, 0, m), 2.25 - Math.min(1, w) * .5, lerp(p.z, RIM.z, m)); fov = tall ? 52 : 40; blur = .8; sp = 7; F = p; }
  else if (M.intro) { const q = M.intro, c = q.cards[Math.max(0, q.i)], T = TAPE[c.k], u = smooth(0, T, q.t) * .7 + q.t / T * .3; if (c.k === 'wide') { E.set(lerp(-7.6, -3.4, u), lerp(6.6, 4.4, u), lerp(16.5, 12.4, u)); K.set(lerp(1.5, .3, u), lerp(2.9, 2.2, u), -4); fov = tall ? 62 : 46; blur = 0; } else { const p = c.k === 'me' ? hero : rival, z = p.pos, s = p === hero ? -1 : 1, a = p.yaw + s * lerp(.95, .45, u), d = lerp(2.7, 2.2, u) * (tall ? 1.25 : 1), k = p.tr.k || 1, h = tall ? 0 : s * .42; E.set(z.x + Math.sin(a) * d, lerp(.8, 1.35, u) * k, z.z + Math.cos(a) * d); K.set(z.x + Math.cos(a) * h, lerp(1.12, 1.30, u) * k, z.z - Math.sin(a) * h); fov = tall ? 44 : 36; blur = .9; F = z; } sp = 30; }
  else if (M.tour) { kx = stage.x; ky = stage.y; const a = calm ? 0 : Math.sin(now * .22), t = M.tour; if (t === 'floor') { E.set(a * .5, tall ? 11.5 : 9.6, tall ? 9.4 : 8.2); K.set(0, 0, tall ? .6 : 1.0); fov = tall ? 66 : 48; } else if (t === 'wall') { E.set(a * 1.4, 2.9, tall ? 7.6 : 6.4); K.set(0, tall ? 3.6 : 3.5, -9.5); fov = tall ? 70 : 52; } else { E.set(a * 4.2, 4.3, 13.4); K.set(a * -.8, tall ? 1.4 : 2.0, -3); fov = tall ? 70 : 52; } sp = 2.6; blur = 0; F = hero.pos; }
  else if (M.mode === 'menu' && !M.preview && !M.cam) { const s = STAGE[stage.view] || STAGE.full, a = stage.spin + (calm ? 0 : Math.sin(now * .35) * .05), z = hero.pos, dist = s[2] * (stage.zoom || 1); kx = stage.x; ky = stage.y; const tk = stage.view === 'build' ? 1 : hero.tr.k; E.set(z.x + Math.sin(a) * dist, s[0] * tk, z.z + Math.cos(a) * dist); K.set(z.x, s[1] * tk, z.z); fov = s[3]; sp = 5; blur = .9; }
  else if (M.preview?.n === 'run') { kx = stage.x; ky = stage.y; const z = stage.zoom || 1; E.set(tall ? .6 : 2.2, tall ? 2.0 : 1.7, 6.6 * (tall ? .62 + .38 * z : 1)); K.set(0, 1.0, .6); K.lerp(T1.set(hero.pos.x, 1.0, hero.pos.z), .55); fov = tall ? 46 : 34; blur = .12; sp = 4; F = hero.pos; }
  else if (M.preview?.n === 'trail') { kx = stage.x; ky = stage.y; const z = stage.zoom || 1; tall ? E.set(1.6, 2.0, 3.4 + 2.2 * z) : E.set(4.3, 1.75, 4.3); const b = ball.holder ? hero.pos : ball.p; K.set(.1, 2.5, -2.4); if (ball.holder) K.set(b.x, 1.6, b.z - 1); else K.lerp(b, .62); fov = tall ? 46 : 32; blur = .12; sp = 4.5; F = b; }
  else if (M.preview) { kx = stage.x; ky = stage.y; const z = stage.zoom || 1; E.set(4.4 * z, 1.5, RIM.z + 3.7 * z); K.set(.1, 1.95, RIM.z + .5); fov = tall ? 48 : 40; blur = .5; sp = 5; }
  else if (M.podium) { E.set(.9, 1.35, tall ? 9.4 : 7.6); K.set(tall ? .1 : -.62, tall ? .55 : 1.2, 2.4); fov = tall ? 46 : 34; blur = .8; F = K; }
  else { const h = ball.holder ? ball.holder.pos : ball.p, q = CAM.place(E, K, { p: hero.pos, h, tall, mine: !ball.holder?.side, air: !ball.holder && ball.state === 'air', shot: ball.shot && !ball.shot.done, v: (ball.holder || hero).vel, sprint: ball.holder === hero ? hero.sprint : 0, dt, snap: M.snap, aspect: cam.aspect }), C = CAM.C; CAM.clear(E, M.squad.filter(p => p.active && p.pos !== h && (p !== hero || ball.holder?.side)).map(p => p.pos)); ({ fov, sp } = q); yaw = q.yaw; if (M.cam) { kx = stage.x; ky = stage.y; }
    const dk = any(p => p.state === 'dunk') || null; if (dk && dk.fr > 5 && C.dunk) { if (!M.side) M.side = dk.foe.active && Math.abs(dk.foe.pos.x - dk.pos.x) > .15 ? Math.sign(dk.pos.x - dk.foe.pos.x) : dk.pos.x >= 0 ? 1 : -1; const u = clamp(dk.fr / (dk.dk?.s || dk.mo.c?.s || 30), 0, 1.6), w = Math.min(1, u); E.set(M.side * lerp(tall ? 4.6 : 4.1, tall ? 3.9 : 3.1, w), lerp(1.15, 1.7, w), RIM.z + lerp(tall ? 6.2 : 5.2, tall ? 5.0 : 3.7, w)); K.set(0, lerp(1.6, 2.3, w), RIM.z + lerp(1.3, .3, w)); fov = tall ? 54 : 42; sp = 4.2; blur = .4; } else if (!dk) M.side = 0; F = h;
    const w = C.close && M.dead && !M.over && M.squad.find(p => p.active && p.state === 'party' && p.clip !== 'Beaten'); if (w) { const q = w.pos; E.set(q.x * .72, tall ? 1.9 : 1.65, Math.min(q.z + (tall ? 5.4 : 4.3), 13)); K.set(q.x, tall ? 1.2 : 1.22, q.z); fov = tall ? 46 : 36; blur = .8; sp = 4.2; F = q; } }
  if (M.mode !== 'menu' || M.cam || arena.hall) { CAM.inside(E, arena.T.box); if (!CAM.C.blur && M.mode !== 'menu') blur = 0; } const k = M.snap ? 1 : damp(sp, dt); CAM.steer.to(M.mode === 'menu' ? 0 : yaw, k); if (k === 1) { eye.copy(E); look.copy(K); CAM.ride.eye.still(); CAM.ride.look.still(); } else { CAM.ride.eye.to(eye, E, sp * 1.9, dt); CAM.ride.look.to(look, K, sp * 2.5, dt); } M.snap = false; if (Math.abs(view.ox - kx) + Math.abs(view.oy - ky) > .001) { shift(lerp(view.ox, kx, k), lerp(view.oy, ky, k)); cam.updateProjectionMatrix(); } else if (!kx && !ky && (view.ox || view.oy)) { shift(0, 0); cam.updateProjectionMatrix(); }
  cam.position.copy(eye); M.shake = Math.max(0, M.shake - dt * 2.4); if (M.shake && !calm) { const s = M.shake * CAM.C.shake / 10; cam.position.x += Math.sin(now * 61) * .035 * s; cam.position.y += Math.sin(now * 47) * .045 * s; } arena.under(eye.y); cam.lookAt(look); if (Math.abs(cam.fov - fov) > .1) { cam.fov = lerp(cam.fov, fov, k); cam.updateProjectionMatrix(); }
  post.focus = Math.max(1, T1.set(F.x, 1.2, F.z).distanceTo(eye)); post.blur = lerp(post.blur, blur, k);
}
export const glance = dt => camera(dt);                         // the settings are being changed while the match is paused
// runs round and round, with the ball: something for the camera to follow while it is being set
function lap(sp, cz, R) { const p = hero.pos, a = Math.atan2(p.z - cz, p.x), k = R - Math.hypot(p.x, p.z - cz); hero.want.set((Math.sin(a) + Math.cos(a) * k * .9) * sp, 0, (-Math.cos(a) + Math.sin(a) * k * .9) * sp); hero.face = Math.atan2(hero.want.x, hero.want.z); }
// a dunk shown on the real hoop from the shop
export function preview(name) { if (M.mode !== 'menu' || !DK[name]) return; hero.reset(.5, -1.75, Math.PI); ball.give(hero); M.preview = { n: name, t: 0 }; dunk(hero, name); M.snap = true; }
// a perfect shot in the menu, to see a trail for real
export function previewShot() { previewTrail(); }
export function previewTrail() { if (M.mode !== 'menu') return; shine.clear(); hero.reset(-.4, .9, Math.PI); ball.give(hero); M.preview = { n: 'trail', t: 0 }; shoot(hero, false); hero.aimT = REL; hero.bluff = false; M.snap = true; }
// a lap of the court, to see the trail that follows the player
export function previewRun() { if (M.mode !== 'menu') return; shine.clear(); if (M.preview?.n !== 'run') { hero.reset(0, 3.0, Math.PI / 2); ball.give(hero); M.snap = true; } M.preview = { n: 'run', t: 0 }; }
function showing(dt) { if (M.cam) return lap(3.1, 1.6, 2.7); if (M.tour) return lap(3.4, 2.0, 4.3); const q = M.preview; if (!q) return; q.t += dt; if (q.n === 'run') { const p = hero.pos, a = Math.atan2(p.z - .7, p.x), r = Math.hypot(p.x, p.z - .7), k = 1.7 - r, sp = 4.2; if (q.t > 5.2) return unshow(); hero.want.set((Math.sin(a) + Math.cos(a) * k * .9) * sp, 0, (-Math.cos(a) + Math.sin(a) * k * .9) * sp); hero.face = Math.atan2(hero.want.x, hero.want.z); return; } if (!q.end && (q.n === 'trail' ? ball.shot?.done || q.t > 5 : hero.state === 'free')) q.end = q.t + (q.n === 'trail' ? 1.1 : .5); if (q.end && q.t > q.end) unshow(); }
export function unshow() { M.preview = null; shine.clear(); M.slow = 0; hero.reset(0, 3.4, -.12); ball.give(hero); M.snap = true; }

// ------------------------------------------------------------------ scenery motion
const ring = new THREE.Mesh(new THREE.RingGeometry(.15, .18, 32).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#fff', transparent: true, opacity: .20, depthWrite: false })); ring.visible = false; scene.add(ring);
function scenery(dt) { M.hype = Math.max(M.mode === 'menu' ? .10 : .16, M.hype - dt * .3); arena.tick(dt, ball.p, cam); crowd.tick(dt, M.hype); if (arena.hall) { const s = Math.max(0, Math.ceil(M.clock)), on = M.mode === 'match' || M.mode === 'net'; arena.hall.score(on ? M.score[0] : M.mode === 'solo' ? M.made : 0, on ? M.score[1] : M.mode === 'solo' ? M.tries : 0, on ? `${s / 60 | 0}:${String(s % 60).padStart(2, '0')}` : '1 V 1', (M.mode === 'solo' ? 'PANIERS' : hero.name || 'TOI').toUpperCase(), (M.mode === 'solo' ? 'TIRS' : on ? M.foeName : 'INVITÉ').toUpperCase()); } const on = M.mode !== 'menu' && !ball.holder && ball.state === 'air' && !M.over && !ball.pass; ring.visible = on; if (on) { ring.position.set(ball.p.x, .012, ball.p.z); ring.scale.setScalar(1 + ball.p.y * .22); } soles.tick(M.squad, ball.p); aid.tick(hero); aid2.g.visible = false; if (rival.active) aid2.tick(rival); aids.forEach((a, i) => { const p = M.duo && M.squad[2 + i]; a.g.visible = false; if (p) a.tick(p, p.side ? rival : hero); }); for (let i = 0; i < 4; i++) { const p = M.squad[i]; if (p) plate($('p' + i), p); else if (!$('p' + i).hidden) $('p' + i).hidden = true; } const sc = $('score').classList; sc.toggle('ph', !!ball.holder && !ball.holder.side); sc.toggle('pa', !!ball.holder?.side); }
function plate(e, p) { const on = M.mode !== 'menu' && M.mode !== 'solo' && p.active && !M.podium; const q = on && project(T1.set(p.pos.x, 0, p.pos.z + .62)); if (p === hero) M.hx = q; const show = on && (p === hero || Math.abs(q.x - M.hx.x) > 70 || q.y < M.hx.y - 130); if (e.hidden === show) e.hidden = !show; if (!show) return; if (!p.far) { const w = Math.round(p.en * 40) / 40; if (e._w !== w) { e._w = w; const i = e.lastElementChild; i.style.setProperty('--w', w); i.classList.toggle('low', w < .32); } } e.style.transform = `translate(${q.x.toFixed(1)}px,${(q.y + 3).toFixed(1)}px) translateX(-50%)`; }

// a straight line at full speed turns into a sprint, any sharp turn breaks it
function gait(p, dt) { const w = Math.hypot(W.x, W.z), v = Math.hypot(p.vel.x, p.vel.z), a = v > 1 && w > .9 ? (W.x * p.vel.x + W.z * p.vel.z) / (w * v) : 0; p.sprint = clamp((p.sprint || 0) + (a > .92 && v > 3 && p.en > .12 ? dt / .9 : -dt / .22), 0, 1); return smooth(0, 1, p.sprint); }

// ------------------------------------------------------------------ one tick
export function step(dt) {
  now += dt; TIME.value = now % 3600; if (M.replay) { for (const a of [aid, aid2, ...aids]) a.g.visible = false; ring.visible = false; return rec.play(dt); }
  if (M.slow > 0) { M.slow -= dt; dt *= .38; }
  if (M.intro) intro(dt);
  if (M.mode !== 'menu') {
    if (M.wait) { M.wait.t -= dt; if (M.wait.t <= 0) { const f = M.wait.f; M.wait = null; f(); } } if (M.tip > 0) { M.tip -= dt; if (M.tip <= 0) hint(''); }
    M.hold = Math.max(0, M.hold - dt); const s = (ball.holder === hero ? 4.25 : 4.7) * hero.tr.spd * legs(hero.en) * (1 + .11 * gait(hero, dt)), free = !M.over && (M.mode === 'solo' ? !M.hold : !M.dead && !M.hold); { const m = Math.hypot(input.x, input.z), q = m > .01 ? pace(m) / m : 0; CAM.steer.turn(W, input.x * q, input.z * q); } hero.want.set(free ? W.x * s : 0, 0, free ? W.z * s : 0); for (const p of M.squad) if (p !== hero && !p.far) p.want.set(0, 0, 0);
    if (!M.dead && !M.hold) { if (M.mode === 'match') { if (M.duo) TEAM.pairs(); for (const p of M.squad) if (p !== hero) think(p, dt); } if (M.mode !== 'solo' && !M.ot) { const c = Math.ceil(M.clock); M.clock = Math.max(M.own ? -1 : 0, M.clock - dt); if (Math.ceil(M.clock) !== c) { hud(); if (M.clock < 5 && M.clock > 0) snd.tick(); } shotClock(dt); if (auth() && M.clock <= 0 && !(ball.shot && !ball.shot.done) && !any(p => ['dunk', 'layup', 'oop'].includes(p.state))) { M.clock = 0; buzzer(); } } }
    if (hero.clear && ball.holder === hero && !M.tip) hint('*Repasse derrière la ligne* des trois points');
  } else { hero.want.set(0, 0, 0); showing(dt); }
  for (const p of M.squad) if (p === hero || p.active) p.far ? follow(p, dt) : stepPlayer(p, dt); if (M.mode === 'match' || M.mode === 'net') bump(); stepBall(dt); strays(dt); fx.tick(dt); shine.tick(dt, ball.shot?.perf && !ball.shot.done && ball.state === 'air' ? ball.p : null, cam); ball.burn(dt); for (const p of M.squad) p.glow(dt); scenery(dt); camera(dt); if (M.mode === 'match' && !calm) rec.keep(dt);
}
// the court under the players' feet; the previous one is freed
export function stage3(id, pack, opt) { if (arena?.id === id) { if (opt && arena.hall?.apply(opt)) arena.environment(renderer); return; } const old = arena; arena = new Arena(scene, pack, Q, id, opt); crowd = arena.crowd = new Crowd(arena.g, pack, texture(pack.img.crowd), 12, 6); arena.hall?.apply(opt, true); fill_(); arena.environment(renderer); FILL.value = id === 'arena' ? 1.75 : arena.hall ? 1.35 : 1.12; if (Q.level < 2 && arena.mirror) arena.floor.material.userData.u.uWet.value = 0; old?.dispose(); }
export function build(packs, ballScene, ballImgs, look) {
  setupMotion(packs.motion); stage3(...packs.map); hero = new Player(look); rival = new Player(BOTS[0][1]); ball = new Ball(ballScene, ballImgs); fx = new Fx(); shine = new Shine(scene); aid = new Aid(); aid2 = new Aid(); aids = [new Aid(), new Aid()]; M.squad = [hero, rival]; rival.side = 1; soles = new Soles();
}
export { BASE, Q, snd };
