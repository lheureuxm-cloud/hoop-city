// What lives around a player: the aura of the special skins (flames, lightning, frost, stars...) and the trail left when running, in the colour the player picks.
import * as THREE from 'three';
import { V, rnd, calm, pick, clamp, smooth, RIM } from './util.js';
import { shape } from './shine.js';
import { Q } from './shade.js';

const C = s => new THREE.Color(s), dyn = (n, k) => new THREE.BufferAttribute(new Float32Array(n * k), k).setUsage(THREE.DynamicDrawUsage), u = v => ({ value: v });
// light with a little body: stays visible on snow and on ice, where pure light would vanish
const GLOW = { transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, toneMapped: false, side: THREE.DoubleSide };
const N2 = `float h(vec2 p) { p = fract(p * vec2(.1031, .1137) + 3.7); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x * 7.13); } float n(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h(i), h(i + vec2(1., 0.)), f.x), mix(h(i + vec2(0., 1.)), h(i + 1.), f.x), f.y); } float fb(vec2 p) { return n(p) * .6 + n(p * 2.2 + 7.) * .28 + n(p * 4.7 + 3.) * .12; }`;
const END = '\n#include <colorspace_fragment>\n}', add = (scene, m, o = 3) => { m.frustumCulled = false; m.renderOrder = o; m.visible = false; scene.add(m); return m; };
const T0 = V(), T1 = V(), T2 = V(), T3 = V(), VP = new THREE.Vector4();

// ------------------------------------------------------------------ small lights, each with its own size, spin and life
export class Motes {
  constructor(scene, n = 90) {
    this.n = n; const g = this.g = new THREE.BufferGeometry(); g.setAttribute('position', dyn(n, 3)); g.setAttribute('color', dyn(n, 3)); g.setAttribute('aS', dyn(n, 3)); this.P = g.attributes.position.array; this.C = g.attributes.color.array; this.S = g.attributes.aS.array; this.u = { map: u(shape('glow')), uH: u(500), uA: u(.25) };
    this.m = add(scene, new THREE.Points(g, new THREE.ShaderMaterial({ uniforms: this.u, ...GLOW, vertexShader: 'attribute vec3 color, aS; uniform float uH; varying vec3 vC; varying vec2 vS; void main() { vC = color; vS = aS.yz; vec4 p = modelViewMatrix * vec4(position, 1.); gl_Position = projectionMatrix * p; gl_PointSize = aS.x * uH / max(.2, -p.z); }',
      fragmentShader: 'uniform sampler2D map; uniform float uA; varying vec3 vC; varying vec2 vS; void main() { vec2 q = gl_PointCoord - .5; float c = cos(vS.x), s = sin(vS.x); q = mat2(c, s, -s, c) * q + .5; float a = texture2D(map, clamp(q, 0., 1.)).a * vS.y; gl_FragColor = vec4(vC * a, a * uA);' + END })), 5);
    this.m.onBeforeRender = (r, s, cam) => { this.u.uH.value = r.getCurrentViewport(VP).w * .5 * cam.projectionMatrix.elements[5]; }; this.a = Array.from({ length: n }, () => ({ v: V(), l: 0 })); this.i = 0; this.live = false;
  }
  look(tex, a = .25) { this.u.map.value = shape(tex); this.u.uA.value = a; }
  // o: life, size, grow, g (gravity), drag, spin, tw (twinkle), sway
  put(x, y, z, vx, vy, vz, col, hot, o) { const i = this.i, q = this.a[i]; this.i = (i + 1) % this.n; q.v.set(vx, vy, vz); q.l = q.d = o.life * rnd(.7, 1.3); q.o = o; q.s = o.size * rnd(.6, 1.35); q.r = rnd(0, 6.3); q.k = rnd(-1, 1); q.c = col; q.h = hot; this.P[i * 3] = x; this.P[i * 3 + 1] = y; this.P[i * 3 + 2] = z; this.live = true; }
  tick(dt, t = 0) {
    if (!this.live) { this.m.visible = false; return; } const { P, S, a } = this; this.live = false; for (let i = 0; i < this.n; i++) { const q = a[i], k = i * 3; if (q.l <= 0) { S[k] = S[k + 2] = 0; continue; } this.live = true; q.l -= dt; const o = q.o, e = clamp(q.l / q.d, 0, 1), f = Math.exp(-(o.drag || 0) * dt); q.v.y -= (o.g || 0) * dt; q.v.multiplyScalar(f); const w = (o.sway || 0) * Math.sin(t * 3 + q.k * 20); P[k] += (q.v.x + w) * dt; P[k + 1] = Math.max(.02, P[k + 1] + q.v.y * dt); P[k + 2] += (q.v.z + w * q.k) * dt; q.r += (o.spin || 0) * q.k * dt; S[k] = q.s * (1 + (o.grow || 0) * (1 - e)); S[k + 1] = q.r; S[k + 2] = Math.min(1, e * 2.2, (1 - e) * 9) * (o.tw ? .35 + .65 * Math.abs(Math.sin(t * o.tw + q.k * 30)) : 1); this.C[k] = q.c.r * q.h; this.C[k + 1] = q.c.g * q.h; this.C[k + 2] = q.c.b * q.h; }
    this.m.visible = this.live; for (const n of ['position', 'color', 'aS']) this.g.attributes[n].needsUpdate = true;
  }
  clear() { for (const q of this.a) q.l = 0; this.live = false; this.m.visible = false; }
  dispose() { this.m.removeFromParent(); this.g.dispose(); this.m.material.dispose(); }
}

// ------------------------------------------------------------------ a card that hugs the body, from the feet to the head
const CARD_V = `uniform vec3 pA, pB, pC, uW; varying vec2 v; varying vec2 a, b, w; varying float hy; void main() { vec3 c = pB, f = normalize(cameraPosition - c), x = normalize(cross(vec3(0., 1., 0.), f)), y = cross(f, x); v = position.xy * vec2(1.25, 1.7) + vec2(0., .22); a = vec2(dot(pA - c, x), dot(pA - c, y)); b = vec2(dot(pC - c, x), dot(pC - c, y)); w = vec2(dot(uW, x), dot(uW, y)); vec3 p = c + x * v.x + y * v.y; hy = p.y; gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.); }`;
const CARD_F = `uniform int uK; uniform vec3 cA, cB; uniform float t, k; varying vec2 v, a, b, w; varying float hy; ${N2}
  float sg(vec2 p, vec2 a, vec2 b) { vec2 q = p - a, e = b - a; return length(q - e * clamp(dot(q, e) / max(dot(e, e), .001), 0., 1.)); }
  float body(vec2 p) { return min(sg(p, a, vec2(0.)) - .17, sg(p, vec2(0.), b) - .21); }
  void main() { float d = body(v), win = smoothstep(.0, .42, hy) * smoothstep(1.25, .85, abs(v.x)) * smoothstep(1.9, 1.35, v.y) * smoothstep(-1.48, -1.25, v.y); vec2 q = v + w * smoothstep(-.1, .9, d) * .8; vec3 c = vec3(0.); float al = 0.;
    if (uK == 0) { float e = mix(body(q), body(q - vec2(0., .34)), .62), z = fb(vec2(q.x * 3.4, q.y * 1.7 - t * 2.5)), f = smoothstep(.40, -.10, e - .07 + (z - .42) * .85), core = f * f * f; c = cA * f * f * .85 + cB * core * .55; al = f * .30; }
    else if (uK == 1) { float s = floor(t * 14.), z = abs(fb(q * vec2(3.2, 2.6) + vec2(s * 1.7, s * 3.1)) - .46), l = smoothstep(.030, .0, z) * smoothstep(.62, .05, d), hl = exp(-max(d, 0.) * 6.5); c = cA * hl * (.36 + .10 * sin(t * 31.)) + (cA + cB * .8) * l * 1.2; al = hl * .12 + l * .3; }
    else if (uK == 2) { float z = fb(vec2(q.x * 2.0 + t * .10, q.y * 2.4 + t * .30)), lo = smoothstep(.5, -1.1, v.y), f = smoothstep(.62, .0, d + (z - .5) * .8) * (.25 + .85 * lo); c = mix(cA, cB, z) * f * .55; al = f * .34; }
    else if (uK == 3) { float z = fb(q * 2.2 + vec2(t * .16, -t * .22)), y = fb(q * 3.1 + vec2(-t * .12, 9.)), f = smoothstep(.55, -.05, d + (z - .5) * .7); c = mix(cA, cB, smoothstep(.35, .65, y)) * f * f * 1.0; vec2 g = q * 17., i = floor(g); c += vec3(1.) * step(.90, h(i)) * smoothstep(.30, .0, length(fract(g) - .5)) * f * (.5 + .5 * sin(t * 6. + h(i + 4.) * 40.)) * 1.6; al = f * .28; }
    else if (uK == 4) { vec2 e = v - b * .35; float g = atan(e.y, e.x), r = n(vec2(g * 5. + 20., t * .35)) * .6 + n(vec2(g * 13. + 50., -t * .5)) * .4, f = exp(-max(d, 0.) * 3.4); c = cA * f * (.10 + 1.15 * smoothstep(.45, .85, r)) + cB * exp(-max(d, 0.) * 15.) * .28; al = f * .10; }
    else if (uK == 5) { float s = floor(v.y * 26.), j = step(.93, h(vec2(s, floor(t * 11.)))) * .10 * (h(vec2(s, 3.)) - .5) * 2., e = body(v + vec2(j, 0.)), o = exp(-abs(e - .085) * 34.) + exp(-max(e, 0.) * 8.) * .16; o *= .72 + .28 * sin(v.y * 150.); c = mix(cA, cB, smoothstep(-.5, .7, v.y + .3 * sin(t * .9))) * o * 1.05; al = o * .16; }
    else if (uK == 6) { float z = fb(vec2(q.x * 2.6, q.y * 1.6 - t * .75)), e = mix(body(q), body(q - vec2(0., .22)), .5), f = smoothstep(.34, -.05, e + (z - .45) * .8); c = mix(cA, cB, f * f * .5) * f * f * .42; al = f * .26; }
    else if (uK == 7) { vec3 r = .5 + .5 * cos(6.2832 * (vec3(d * 2.6 - t * .45 + n(q * 2.) * .25) + vec3(0., .33, .67))); float f = exp(-max(d, 0.) * 4.6); c = r * f * .62; al = f * .14; }
    else { float z = fb(vec2(q.x * 2.4, q.y * 1.5 - t * .55) + fb(q * 2. + t * .2) * .6), e = mix(body(q), body(q - vec2(0., .22)), .6), f = smoothstep(.50, -.05, e + (z - .45) * .9); c = mix(cA * .30, cB * .30, f * f) * f; al = f * .62; }
    gl_FragColor = vec4(c, al) * win * k;${END}`;
// card: 0 flames 1 lightning 2 cold mist 3 stars 4 rays 5 outline 6 fumes 7 rainbow 8 dark smoke
// m: small lights [shape, per second, where, options, colours, heat, speed]
const A = (card, a, b, k, ground, m, x = {}) => ({ card, a: C(a), b: C(b), k, ground: C(ground), m: m.map(([tex, rate, at, o, cols, hot, v]) => ({ tex, rate, at, o, cols: cols.map(C), hot, v })), ...x });
export const AURAS = {
  magma: A(0, '#ff4a08', '#ffb52a', .95, '#ff4208', [['glow', 34, 'body', { life: .9, size: .075, g: -1.9, drag: .8, sway: .7, tw: 11 }, ['#ffd06a', '#ff8a1c', '#ff4a10'], 3.2, [.35, .5]]], { boom: 'glow' }),
  volt: A(1, '#2f8bff', '#dff2ff', 1, '#2f7dff', [['spark', 20, 'body', { life: .34, size: .13, g: 3, drag: 1.5, tw: 40 }, ['#ffffff', '#9fd0ff', '#4a9bff'], 2.6, [1.5, .6]]], { bolts: 4, boom: 'spark' }),
  crystal: A(2, '#7fd4ff', '#ffffff', .85, '#8fdcff', [['flake', 14, 'halo', { life: 2.1, size: .085, g: .35, drag: 1.4, sway: .35, spin: 2.2, tw: 3 }, ['#ffffff', '#bfeaff', '#8fd6ff'], 1.7, [.12, -.18]]], { boom: 'flake' }),
  toxic: A(6, '#3dff1a', '#d8ff5a', .85, '#4cff20', [['bubble', 15, 'body', { life: 1.4, size: .085, g: -.75, drag: 1.2, sway: .5, grow: .7 }, ['#8dff4a', '#d6ff7a', '#46ff1f'], 1.7, [.18, .25]]], { boom: 'bubble' }),
  neon: A(5, '#1ff0ff', '#ff2bd0', .95, '#1fd8ff', [['square', 17, 'body', { life: .8, size: .045, g: -1.2, drag: .8 }, ['#1ff0ff', '#ff2bd0', '#ffffff'], 2.4, [.25, .5]]], { rings: 2, boom: 'square' }),
  cosmos: A(3, '#5a2bff', '#ff3fae', .95, '#7a3cff', [['star', 9, 'halo', { life: 1.5, size: .10, drag: 1, sway: .2, spin: 2, tw: 5 }, ['#ffffff', '#ffd0f0', '#a9d4ff'], 2.0, [.1, .12]]], { orbit: ['#ffd23f', '#5fe0ff', '#ff6fc8'], boom: 'star' }),
  prism: A(7, '#ff5fd0', '#5fd0ff', .70, '#d8a8ff', [['spark', 15, 'halo', { life: 1.0, size: .15, drag: 1, tw: 7 }, ['#ff6fa8', '#ffe06a', '#6affa8', '#6ac8ff', '#c98cff'], 1.9, [.1, .2]]], { boom: 'spark' }),
  midas: A(4, '#ffb52a', '#fff0b0', .9, '#ffb52a', [['spark', 17, 'body', { life: .9, size: .13, g: -.25, drag: 1.2, tw: 8 }, ['#fff6cf', '#ffd25a', '#ffb02a'], 2.6, [.14, .14]]], { boom: 'spark' }),
  boss: A(4, '#ffb52a', '#ff7ad9', 1, '#ffc23c', [['star', 8, 'halo', { life: 1.5, size: .10, drag: 1, sway: .2, spin: 2, tw: 5 }, ['#fff6cf', '#ffd25a', '#ffffff'], 2.2, [.1, .14]], ['spark', 16, 'body', { life: .9, size: .13, g: -.35, drag: 1.2, tw: 8 }, ['#fff6cf', '#ffd25a', '#ff9ae0', '#9ad8ff'], 2.4, [.14, .2]]], { orbit: ['#ffd23f', '#ff7ad9', '#7fd8ff'], rings: 2, boom: 'star' }),
  santa: A(2, '#dff0ff', '#ffffff', .30, '#ffffff', [['flake', 11, 'above', { life: 2.6, size: .085, g: .30, drag: 1.5, sway: .45, spin: 1.6 }, ['#ffffff', '#e4f3ff'], 1.4, [.12, -.32]], ['spark', 5, 'body', { life: .9, size: .11, drag: 1, tw: 7 }, ['#ffd25a', '#ff5a5a', '#6cff8a'], 2.2, [.1, .1]]], { boom: 'flake' }),
  frost: A(2, '#59b4ff', '#e4f6ff', .60, '#5ab4ff', [['flake', 9, 'halo', { life: 1.8, size: .085, g: .3, drag: 1.4, sway: .3, spin: 2 }, ['#ffffff', '#a8dcff'], 1.5, [.1, -.2]]], { boom: 'flake' }),
  mascot: A(6, '#ff3a1a', '#ffb09a', .28, '#ff3018', [['smoke', 3, 'head', { life: .9, size: .13, g: -.5, drag: 1.6, grow: 1.6 }, ['#ffd8c8', '#ffffff'], .5, [.3, .25]]], { boom: 'glow' }),
  mummy: A(8, '#a8691f', '#ffb04a', .45, '#ff7a1a', [['glow', 9, 'body', { life: 1.1, size: .05, g: -.5, drag: 1, sway: .5, tw: 6 }, ['#ffb35a', '#ff7a1a'], 2.2, [.15, .2]]], { boom: 'glow' }),
  pharaoh: A(4, '#ffb93a', '#8fd4ff', .55, '#ffb93a', [['spark', 11, 'body', { life: 1, size: .11, g: -.2, drag: 1, tw: 7 }, ['#ffe9a0', '#ffc637', '#8fd4ff'], 2.3, [.12, .15]]], { boom: 'spark' }),
  shadow: A(8, '#5a1cff', '#b070ff', .95, '#6a20ff', [['smoke', 9, 'body', { life: 1.2, size: .20, g: -.6, drag: 1.2, grow: 1.2 }, ['#7a3cff', '#4a1ca8'], .55, [.2, .3]]], { boom: 'glow' }),
};
const LIMBS = [['pelvis', 'spine_03'], ['spine_03', 'head'], ['upperarm_l', 'lowerarm_l'], ['lowerarm_l', 'hand_l'], ['upperarm_r', 'lowerarm_r'], ['lowerarm_r', 'hand_r'], ['thigh_l', 'calf_l'], ['calf_l', 'foot_l'], ['thigh_r', 'calf_r'], ['calf_r', 'foot_r']];
const at = (b, n, o) => o.setFromMatrixPosition(b.bone[n].matrixWorld);
export class Aura {
  constructor(scene) {
    this.scene = scene; this.id = ''; this.s = null; const U = this.u = { uK: u(0), cA: u(C('#fff')), cB: u(C('#fff')), t: u(0), k: u(1), pA: u(V()), pB: u(V()), pC: u(V()), uW: u(V()) }; this.card = add(scene, new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ uniforms: U, vertexShader: CARD_V, fragmentShader: CARD_F, ...GLOW })), 4);
    this.floor = add(scene, new THREE.Mesh(new THREE.PlaneGeometry(2.1, 2.1).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: shape('glow'), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, fog: false })), 2); this.floor.position.y = .016; this.ms = []; this.due = []; this.w = V(); this.t = Math.random() * 50; this.on = false;
  }
  wear(id) {
    if (this.id === id) return; this.id = id; const s = this.s = AURAS[id] || null; for (const m of this.ms) m.dispose(); this.ms = []; this.burstM?.dispose(); this.burstM = null; this.zap?.dispose(); this.zap = null; for (const r of this.rings || []) { r.removeFromParent(); r.geometry.dispose(); r.material.dispose(); } this.rings = null; this.card.visible = this.floor.visible = false; if (!s) return;
    const U = this.u; U.uK.value = s.card; U.cA.value.copy(s.a); U.cB.value.copy(s.b); this.floor.material.color.copy(s.ground).multiplyScalar(.75); for (const m of s.m) { const q = new Motes(this.scene, 48); q.look(m.tex, m.tex === 'smoke' ? .5 : .22); this.ms.push(q); } this.due = s.m.map(() => 0); if (s.orbit) { const q = new Motes(this.scene, 72); q.look('glow'); this.ms.push(q); this.orb = q; } if (s.bolts) this.zap = new Bolts(this.scene, s.bolts, s.a, s.b);
    if (s.rings) this.rings = Array.from({ length: s.rings }, (_, i) => add(this.scene, new THREE.Mesh(new THREE.TorusGeometry(.46, .007, 6, 56).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: (i ? s.b : s.a).clone().multiplyScalar(3), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, fog: false })), 4));
  }
  hide() { if (!this.on) return; this.on = false; this.card.visible = this.floor.visible = false; for (const m of this.ms) m.clear(); this.zap?.hide(); for (const r of this.rings || []) r.visible = false; }
  // p: { body, vel, tr }. `quiet`: fewer lights, for the pictures of the shop
  tick(dt, p, cam, still) {
    const s = this.s; this.burstM?.tick(dt, this.t); if (!s) return; this.on = true; this.t += dt; const b = p.body, t = this.t, U = this.u, k = p.tr?.k || 1; U.t.value = t % 400; const A_ = at(b, 'foot_l', U.pA.value).add(at(b, 'foot_r', T1)).multiplyScalar(.5), B_ = at(b, 'pelvis', U.pB.value), H = at(b, 'head', U.pC.value); H.y += .10 * k; if (!still) { T0.copy(p.vel).multiplyScalar(.10).clampLength(0, .75); this.w.lerp(T0, Math.min(1, dt * 6)); } U.uW.value.copy(this.w); U.k.value = s.k; this.card.visible = !(calm && s.card === 1);
    const lift = Math.max(0, A_.y - .15); this.floor.visible = true; this.floor.position.x = A_.x; this.floor.position.z = A_.z; this.floor.scale.setScalar(1 + lift * .5); this.floor.material.opacity = Math.max(.12, 1 - lift * .7);
    if (!calm) s.m.forEach((m, i) => { const M = this.ms[i]; for (this.due[i] += m.rate * (Q.level === 0 ? .6 : 1) * dt; this.due[i] > 1; this.due[i]--) this.shed(M, m, b, k); }); if (this.orb && s.orbit && !calm) s.orbit.forEach((c, i) => { this.oc ??= s.orbit.map(C); const a = t * (1.7 + i * .35) + i * 2.1, r = (.56 + i * .06) * k, y = Math.sin(a * 1 + i * 2) * .22 * k; this.orb.put(B_.x + Math.cos(a) * r, B_.y + .22 + y + (i - 1) * .22, B_.z + Math.sin(a) * r, 0, 0, 0, this.oc[i], 3, ORB); });
    for (const m of this.ms) m.tick(dt, t); if (this.zap && !calm) this.zap.tick(dt, b, cam); (this.rings || []).forEach((r, i) => { const e = (t * .55 + i * .5) % 1, y = .5 - .5 * Math.cos(e * 6.2832); r.visible = true; r.position.set(B_.x, A_.y + (H.y - A_.y + .1) * y, B_.z); r.scale.setScalar(k * (1 - .25 * y)); r.material.opacity = .85 * Math.sin(Math.PI * clamp(y, .06, .94)); });
  }
  shed(M, m, b, k) {
    const [sp, up] = m.v; let x, y, z; if (m.at === 'halo' || m.at === 'above') { at(b, m.at === 'above' ? 'head' : 'pelvis', T1); const a = rnd(0, 6.283), r = Math.sqrt(Math.random()) * (m.at === 'above' ? .75 : .30) + (m.at === 'above' ? 0 : .28); x = T1.x + Math.cos(a) * r; z = T1.z + Math.sin(a) * r; y = m.at === 'above' ? T1.y + rnd(.15, .55) : Math.max(.1, T1.y + rnd(-.75, .95) * k); } else if (m.at === 'head') { at(b, 'head', T1); const s = Math.random() < .5 ? -1 : 1; x = T1.x + s * .03; y = T1.y + .02; z = T1.z + .12; } else { const [p, q] = pick(LIMBS); at(b, p, T1).lerp(at(b, q, T2), Math.random()); x = T1.x + rnd(-.09, .09); y = T1.y + rnd(-.06, .10); z = T1.z + rnd(-.09, .09); }
    M.put(x, y, z, rnd(-sp, sp), up * rnd(.4, 1.6), rnd(-sp, sp), pick(m.cols), m.hot, m.o);
  }
  // a basket or a dunk in this skin: its element bursts at the rim
  burst(big) { const s = this.s; if (!s || calm) return; const M = this.burstM ??= new Motes(this.scene, 110), m = s.m[0], o = { ...m.o, life: 1.1, size: m.o.size * 1.7, drag: 1.7, g: (m.o.g || 0) * .8 + .6 }; M.look(s.boom || m.tex); for (let i = 0; i < (big ? 110 : 54); i++) { const a = rnd(0, 6.283), e = rnd(-.5, 1), v = rnd(1.2, big ? 5.2 : 3.2); M.put(RIM.x + Math.cos(a) * .22, RIM.y + rnd(-.1, .1), RIM.z + Math.sin(a) * .22, Math.cos(a) * v, e * v * .8, Math.sin(a) * v, pick(m.cols), m.hot * 1.2, o); } this.zap?.strike(); }
}
const ORB = { life: .42, size: .085, drag: 0 };

// ------------------------------------------------------------------ lightning jumping from limb to limb, and one from the sky
class Bolts {
  constructor(scene, n, a, b) { this.n = n + 1; this.K = 11; const N = this.n * this.K * 2, g = this.g = new THREE.BufferGeometry(); g.setAttribute('position', dyn(N, 3)); g.setAttribute('aE', dyn(N, 2)); const ix = []; for (let j = 0; j < this.n; j++) for (let i = 0; i < this.K - 1; i++) { const o = (j * this.K + i) * 2; ix.push(o, o + 1, o + 2, o + 1, o + 3, o + 2); } g.setIndex(ix); this.m = add(scene, new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: { a: u(a), b: u(b) }, ...GLOW, blending: THREE.AdditiveBlending, vertexShader: 'attribute vec2 aE; varying vec2 v; void main() { v = aE; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: 'uniform vec3 a, b; varying vec2 v; void main() { float d = abs(v.x); gl_FragColor = vec4((a * .20 / (d + .10) * smoothstep(1., .5, d) + b * smoothstep(.22, .06, d) * 2.4) * v.y, 1.);' + END })), 5); this.b = Array.from({ length: this.n }, () => ({ p: Array.from({ length: this.K }, V), t: 0, l: .001, w: .05 })); }
  strike() { this.sky = .45; }
  hide() { this.m.visible = false; }
  zig(q, A, B, amp) { const K = this.K; for (let i = 0; i < K; i++) { const e = i / (K - 1), j = amp * Math.sin(Math.PI * e); q.p[i].lerpVectors(A, B, e); q.p[i].x += rnd(-j, j); q.p[i].y += rnd(-j, j); q.p[i].z += rnd(-j, j); } }
  tick(dt, b, cam) {
    if (!cam) return; this.m.visible = true; const P = this.g.attributes.position.array, E = this.g.attributes.aE.array; this.sky = Math.max(0, (this.sky || 0) - dt);
    this.b.forEach((q, j) => { q.t += dt; const top = j === this.n - 1; if (q.t > q.l) { q.t = 0; if (top) { q.l = .05; if (this.sky) this.zig(q, T1.set(RIM.x + rnd(-.8, .8), 9, RIM.z - .4), RIM, .5); } else if (Math.random() < .45) { q.l = rnd(.05, .11); q.off = 0; const [m, n] = pick(LIMBS), [o] = pick(LIMBS); at(b, Math.random() < .5 ? m : n, T1); if (Math.random() < .25) T2.set(T1.x + rnd(-.5, .5), .02, T1.z + rnd(-.5, .5)); else { at(b, o, T2); T2.x += rnd(-.16, .16); T2.y += rnd(-.1, .2); T2.z += rnd(-.16, .16); } T1.x += rnd(-.08, .08); T1.z += rnd(-.08, .08); this.zig(q, T1, T2, .11); } else { q.l = rnd(.04, .16); q.off = 1; } }
      const on = top ? (this.sky ? 1.6 : 0) : q.off ? 0 : 1 - .5 * q.t / q.l, w = top ? .11 : .034; for (let i = 0; i < this.K; i++) { const o = (j * this.K + i) * 2, p = q.p[i]; T1.subVectors(q.p[Math.min(this.K - 1, i + 1)], q.p[Math.max(0, i - 1)]); T3.crossVectors(T1, T2.subVectors(cam.position, p)).normalize().multiplyScalar(on ? w * (top ? 1 : .45 + .55 * Math.sin(Math.PI * (i + .5) / this.K)) : 0); P[o * 3] = p.x + T3.x; P[o * 3 + 1] = p.y + T3.y; P[o * 3 + 2] = p.z + T3.z; P[o * 3 + 3] = p.x - T3.x; P[o * 3 + 4] = p.y - T3.y; P[o * 3 + 5] = p.z - T3.z; E[o * 2] = 1; E[o * 2 + 1] = on; E[o * 2 + 2] = -1; E[o * 2 + 3] = on; } });
    this.g.attributes.position.needsUpdate = this.g.attributes.aE.needsUpdate = true;
  }
  dispose() { this.m.removeFromParent(); this.g.dispose(); this.m.material.dispose(); }
}

// ------------------------------------------------------------------ the trail behind a running player
const PTS = 46, STRIP_F = `uniform int uK; uniform vec3 uC; uniform float uT; varying vec4 vR; ${N2}
  vec3 hue(float x) { vec3 p = abs(fract(vec3(x) + vec3(1., 2. / 3., 1. / 3.)) * 6. - 3.); return clamp(p - 1., 0., 1.); }
  void main() { float a = 1. - vR.x, s = vR.y, L = vR.z, i = vR.w, e = 1. - abs(s), soft = smoothstep(0., 1., e); vec3 c = vec3(0.), hi = mix(uC, vec3(1.), .55); float al = 0.;
    if (uK == 0) { float st = n(vec2(s * 5.5 + 3., L * .55 - uT * .6)) * .6 + n(vec2(s * 15. + 9., L * .9 - uT * 1.4)) * .4, f = soft * a; c = uC * f * (.55 + 1.9 * smoothstep(.40, .78, st)) + hi * pow(soft, 4.) * a * 1.1; al = f * .55; }
    else if (uK == 1) { c = uC * (.12 / (abs(s) + .10)) * smoothstep(0., .5, e) * a * 2.2 + hi * smoothstep(.22, .05, abs(s)) * a * 2.4; al = smoothstep(.5, .1, abs(s)) * a * .8; }
    else if (uK == 2) { float z = fb(vec2(L * 3.2 + uT * .8, s * 3.4 + uT * .5)) * .65 + n(vec2(L * 9. + uT * 2.2, s * 7.)) * .35, k = clamp((e * 1.25 * (.25 + .75 * a) + a * .30 - z * (.75 + vR.x)) * 1.9, 0., 1.); c = uC * k * k * 1.25 + mix(uC, vec3(1., .92, .62), .45) * smoothstep(.55, 1., k) * 1.35; al = k * .38; }
    else if (uK == 3) { float q = floor(uT * 22.), j = (n(vec2(L * 3.2 + q * 3.1, q)) - .5) * 1.2 + (n(vec2(L * 11., q * 1.7)) - .5) * .35, d = abs(s - j); c = hi * smoothstep(.13, .0, d) * 2.8 + uC * .13 / (d + .06); c *= a * soft * 1.4; al = smoothstep(.25, 0., d) * a * .6; }
    else { vec3 r = pow(hue((s * .5 + .5) * .83), vec3(1.4)); float f = smoothstep(0., .10, e) * a; c = r * f * 1.35; al = f * .6; }
    gl_FragColor = vec4(c, al) * i;${END}`;
class Strip {
  constructor(scene, U) { this.P = []; this.g = new THREE.BufferGeometry(); this.g.setAttribute('position', dyn(PTS * 2, 3)); this.g.setAttribute('aR', dyn(PTS * 2, 4)); const ix = []; for (let i = 0; i < PTS - 1; i++) ix.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2); this.g.setIndex(ix); this.m = add(scene, new THREE.Mesh(this.g, new THREE.ShaderMaterial({ uniforms: U, ...GLOW, vertexShader: 'attribute vec4 aR; varying vec4 vR; void main() { vR = aR; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: STRIP_F })), 3); this.due = 0; this.L = 0; }
  clear() { this.P.length = 0; this.m.visible = false; }
  // hot: how bright this bit is, from the speed of the player
  add(p, hot, dt) { const h = this.P[0]; if (h && h.p.distanceToSquared(p) > 2.6) this.P.length = 0; if (this.P[0]) this.L += this.P[0].p.distanceTo(p); this.due += dt; if (!this.P.length || this.due > 1 / 44) { this.due = 0; const q = this.P.length >= PTS ? this.P.pop() : { p: V() }; q.p.copy(p); q.t = 0; q.i = hot; q.l = this.L; this.P.unshift(q); } else { this.P[0].p.copy(p); this.P[0].i = hot; this.P[0].l = this.L; } }
  draw(dt, cam, life, w, flat) {
    const P = this.P; for (const q of P) q.t += dt; while (P.length && P.at(-1).t > life) P.pop(); let any = false; for (const q of P) if (q.i > .02) { any = true; break; } this.m.visible = any && P.length > 2 && !!cam; if (!this.m.visible) return; const A = this.g.attributes.position.array, R = this.g.attributes.aR.array, n = P.length;
    for (let i = 0; i < PTS; i++) { const j = Math.min(i, n - 1), q = P[j]; T1.subVectors(P[Math.max(0, j - 1)].p, P[Math.min(n - 1, j + 1)].p); if (T1.lengthSq() < 1e-7) T1.set(0, .001, 0); if (flat) T3.set(0, 1, 0); else { T3.crossVectors(T1, T2.subVectors(cam.position, q.p)); if (T3.lengthSq() < 1e-9) T3.set(0, 1, 0); T3.normalize(); } const tl = T1.length(), si = flat ? 1 : smooth(.10, .55, T2.lengthSq() ? Math.sqrt(Math.max(0, 1 - (T1.dot(T2) / Math.max(1e-6, tl * T2.length())) ** 2)) : 1), e = q.t / life, k = i < n ? w * Math.min(1, .35 + i * .16) * (1 - e * .45) : 0; for (let m = 0; m < 2; m++) { const g = m ? -k : k, o = i * 2 + m; A[o * 3] = q.p.x + T3.x * g; A[o * 3 + 1] = Math.max(.015, q.p.y + T3.y * g); A[o * 3 + 2] = q.p.z + T3.z * g; R[o * 4] = Math.min(1, e); R[o * 4 + 1] = m ? -1 : 1; R[o * 4 + 2] = q.l; R[o * 4 + 3] = q.i * si; } }
    this.g.attributes.position.needsUpdate = this.g.attributes.aR.needsUpdate = true;
  }
  dispose() { this.m.removeFromParent(); this.g.dispose(); this.m.material.dispose(); }
}
// the outline of the player, left behind for an instant
class Ghosts {
  constructor(scene, col, n = 4) { this.scene = scene; this.g = []; this.n = n; this.i = 0; this.col = col; }
  snap(b, k) {
    let q = this.g[this.i]; const S = b.mesh.skeleton; if (!S.boneTexture) return; if (!q) { const sk = new THREE.Skeleton(S.bones, S.boneInverses); sk.update = () => {}; sk.computeBoneTexture(); const U = { c: u(this.col), k: u(0) }, mat = new THREE.ShaderMaterial({ uniforms: U, ...GLOW, side: THREE.FrontSide, vertexShader: `varying vec3 vN, vP;\n#include <skinning_pars_vertex>\nvoid main() {\n#include <beginnormal_vertex>\n#include <skinbase_vertex>\n#include <skinnormal_vertex>\n#include <defaultnormal_vertex>\n#include <begin_vertex>\n#include <skinning_vertex>\n#include <project_vertex>\nvN = transformedNormal; vP = mvPosition.xyz; }`, fragmentShader: `uniform vec3 c; uniform float k; varying vec3 vN, vP; void main() { float f = 1. - abs(dot(normalize(vN), normalize(vP))); gl_FragColor = vec4(c * (.34 + 2.1 * f * f), .30 + .25 * f) * k;${END}` }), m = new THREE.SkinnedMesh(b.geo, mat); m.bind(sk, new THREE.Matrix4()); add(this.scene, m, 3); q = this.g[this.i] = { m, mat, sk, t: 9 }; }
    q.m.geometry = b.geo; q.m.material = b.mesh.material.map(x => x === b.mats.fur || x === b.mats.card || x === b.mats.strand || x === b.mats.eye || x === b.mats.brow ? null : q.mat); q.sk.boneMatrices.set(S.boneMatrices); q.sk.boneTexture.needsUpdate = true; q.t = 0; q.k = k; this.i = (this.i + 1) % this.n;
  }
  tick(dt) { for (const q of this.g) { if (!q) continue; q.t += dt; const e = 1 - q.t / .42; q.m.visible = e > 0; q.mat.uniforms.k.value = Math.max(0, e) ** 1.5 * q.k; } }
  clear() { for (const q of this.g) if (q) { q.t = 9; q.m.visible = false; } }
  dispose() { for (const q of this.g) if (q) { q.m.removeFromParent(); q.mat.dispose(); q.sk.dispose(); } this.g = []; }
}
// how each style is drawn: strips [bone, height added, width], shader, life; lights shed; prints; outlines
const W = {
  line: { k: 0, life: .95, s: [['spine_02', 0, .44]] }, neon: { k: 1, life: .95, s: [['foot_l', -.03, .085], ['foot_r', -.03, .085], ['hand_l', 0, .05], ['hand_r', 0, .05]] }, rainbow: { k: 4, life: .98, s: [['spine_02', 0, .40]] }, fire: { k: 2, life: .72, s: [['pelvis', .08, .66]], m: { tex: 'glow', rate: 34, o: { life: .7, size: .07, g: -1.8, drag: 1, sway: .6, tw: 12 }, hot: 2.6, from: 'body', v: [.4, .5] } }, bolt: { k: 3, life: .70, s: [['spine_02', 0, .46], ['calf_l', 0, .28]], m: { tex: 'spark', rate: 22, o: { life: .32, size: .13, g: 3, drag: 1.5, tw: 40 }, hot: 2.4, from: 'body', v: [1.4, .6] } },
  smoke: { m: { tex: 'smoke', rate: 78, o: { life: 1.05, size: .30, g: -.35, drag: 2, grow: 1.6 }, hot: .62, from: 'feet', v: [.25, .45], a: .6, pure: 1 } }, spark: { k: 1, life: .45, s: [['foot_l', -.03, .05], ['foot_r', -.03, .05]], m: { tex: 'spark', rate: 100, o: { life: .55, size: .17, g: 6.5, drag: .8, tw: 26 }, hot: 2.8, from: 'feet', v: [1.1, 2.2] } }, step: { print: 1, m: { tex: 'glow', rate: 20, o: { life: .9, size: .09, g: -.7, drag: 1, tw: 6 }, hot: 2, from: 'feet', v: [.2, .4] } }, ghost: { ghost: 1 },
  star: { k: 0, life: .6, s: [['spine_02', 0, .20]], m: { tex: 'star', rate: 52, o: { life: 1.0, size: .19, g: .8, drag: 1.2, spin: 3, tw: 6 }, hot: 1.9, from: 'body', v: [.35, .4] } }, heart: { k: 0, life: .5, s: [['spine_02', 0, .16]], m: { tex: 'heart', rate: 40, o: { life: 1.05, size: .21, g: -.7, drag: 1.2, sway: .4 }, hot: 1.5, from: 'body', v: [.3, .4], a: .5 } },
};
export class Wake {
  constructor(scene) { this.scene = scene; this.id = this.col = ''; this.st = []; this.due = 0; this.t = 0; this.u = { uK: u(0), uC: u(C('#fff')), uT: u(0) }; this.v = 0; }
  wear(id, col) {
    if (this.id !== id) { this.id = id; for (const s of this.st) s.dispose(); this.m?.dispose(); this.gh?.dispose(); for (const f of this.pr || []) { f.removeFromParent(); f.material.dispose(); } this.m = this.gh = this.pr = null; const w = this.w = W[id] || null; this.st = (w?.s || []).map(() => new Strip(this.scene, this.u)); if (w) { this.u.uK.value = w.k || 0; if (w.m) { this.m = new Motes(this.scene, 130); this.m.look(w.m.tex, w.m.a || .25); } if (w.ghost) this.gh = new Ghosts(this.scene, this.u.uC.value); if (w.print) this.pr = Array.from({ length: 14 }, () => { const m = add(this.scene, new THREE.Mesh(SOLE, new THREE.MeshBasicMaterial({ map: shape('sole'), transparent: true, depthWrite: false, toneMapped: false, fog: false })), 2); m.userData.t = 9; return m; }); } this.col = ''; }
    if (this.col !== col) { this.col = col; const c = this.u.uC.value.set(col); const m = Math.max(c.r, c.g, c.b); if (m < .25) c.addScalar(.10); this.pal = [c.clone(), c.clone().lerp(C('#fff'), .35), c.clone().lerp(C('#fff'), .75)]; }
  }
  clear() { for (const s of this.st) s.clear(); this.m?.clear(); this.gh?.clear(); for (const f of this.pr || []) { f.visible = false; f.userData.t = 9; } }
  // the whole trail at once behind a posed runner heading for +X, for the pictures of the shop
  still(b, cam) {
    const w = this.w; if (!w) return; const L = 2.4, n = 30; this.u.uT.value = 7.3; this.st.forEach((s, i) => { const [bn, y, wd] = w.s[i]; at(b, bn, T0); s.clear(); s.L = 9; for (let q = 0; q < n; q++) { const e = q / (n - 1); s.P.push({ p: V(T0.x - e * L, T0.y + y + Math.sin(e * 9) * .04, T0.z), t: e * w.life * .97, i: 1, l: 9 - e * L }); } s.draw(0, cam, w.life, wd); });
    if (this.m) for (let i = 0; i < 60; i++) { const m = w.m, e = Math.random(), low = m.from === 'feet'; this.m.put(b.root.position.x - e * L * .9, low ? rnd(.05, .15 + e * .5) : rnd(.25, 1.7), rnd(-.2, .2), 0, 0, 0, pick(this.pal), m.hot, { ...m.o, tw: 0 }); this.m.a[(this.m.i + this.m.n - 1) % this.m.n].l *= 1 - e * .7; } this.m?.tick(.001, 1);
    if (this.gh) { b.mesh.skeleton.update(); if (!b.mesh.skeleton.boneTexture) b.mesh.skeleton.computeBoneTexture(); for (let i = 0; i < 4; i++) { this.gh.snap(b, 1 - i * .2); const q = this.gh.g[i], B = q.sk.boneMatrices; for (let k = 0; k < B.length; k += 16) B[k + 12] -= .42 * (i + 1); q.t = i * .06; } this.gh.tick(0); }
    if (this.pr) this.pr.slice(0, 7).forEach((m, i) => { m.position.set(b.root.position.x - .1 - i * .36, .014, i % 2 ? .12 : -.12); m.rotation.y = Math.PI / 2; m.scale.set(i % 2 ? -1 : 1, 1, 1); m.visible = true; m.material.color.copy(this.pal[0]).multiplyScalar(1.6); m.material.opacity = 1.4 - i * .16; });
  }
  tick(dt, p, cam) {
    const w = this.w; if (!w) return; this.t += dt; this.u.uT.value = this.t % 400; const b = p.body, air = p.mo?.pel ? Math.max(0, p.mo.pel[1] - 1.22) : 0; at(b, 'pelvis', T0); this.lp ??= T0.clone(); let sp = dt > 0 ? T0.distanceTo(this.lp) / dt : 0; if (sp > 16) { sp = 0; this.clear(); } this.lp.copy(T0); this.v += (sp - this.v) * Math.min(1, dt * 12); const hot = Math.max(smooth(1.5, 3.6, this.v), clamp(air * 3, 0, 1));
    this.st.forEach((s, i) => { const [bn, y, wd] = w.s[i]; at(b, bn, T0); T0.y += y; s.add(T0, hot, dt); s.draw(dt, cam, w.life, wd * (calm ? .6 : 1)); });
    if (this.m) { const m = w.m; if (!calm && hot > .05) for (this.due += m.rate * hot * dt; this.due > 1; this.due--) { let y = 0; if (m.from === 'feet') { at(b, Math.random() < .5 ? 'ball_l' : 'ball_r', T1); T1.y = Math.max(.04, T1.y); } else { const [a, c] = pick(LIMBS); at(b, a, T1).lerp(at(b, c, T2), Math.random()); y = rnd(-.05, .1); } const [s, up] = m.v; this.m.put(T1.x + rnd(-.07, .07), T1.y + y, T1.z + rnd(-.07, .07), rnd(-s, s) - p.vel.x * .12, up * rnd(.3, 1.4), rnd(-s, s) - p.vel.z * .12, m.pure ? this.pal[Math.random() < .8 ? 0 : 1] : pick(this.pal), m.hot, m.o); } this.m.tick(dt, this.t); }
    if (this.gh) { this.gd = (this.gd || 0) + dt; if (hot > .35 && this.gd > .085) { this.gd = 0; this.gh.snap(b, hot * .8); } this.gh.tick(dt); }
    if (this.pr) { [0, 1].forEach(i => { const f = p.mo.foot?.[i], on = !!f?.on && this.v > 1.2; if (on && !(this.fo ??= [0, 0])[i]) { const n = this.pi = ((this.pi || 0) + 1) % this.pr.length, m = this.pr[n]; at(b, i ? 'ball_r' : 'ball_l', T1); at(b, i ? 'foot_r' : 'foot_l', T2); m.position.set((T1.x + T2.x) / 2, .014 + n * .0004, (T1.z + T2.z) / 2); m.rotation.y = Math.atan2(T1.x - T2.x, T1.z - T2.z); m.scale.set(i ? -1 : 1, 1, 1); m.userData.t = 0; m.material.color.copy(this.pal[0]).multiplyScalar(2.6); } (this.fo ??= [0, 0])[i] = !!f?.on; }); for (const m of this.pr) { const t = m.userData.t += dt; m.visible = t < 1.9; if (m.visible) m.material.opacity = Math.min(1, Math.min(1, t * 14) * (1 - t / 1.9) ** 1.2 * 1.5); } }
  }
}
const SOLE = new THREE.PlaneGeometry(.46, .72).rotateX(-Math.PI / 2).rotateY(Math.PI);
