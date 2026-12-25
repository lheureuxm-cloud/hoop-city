// The North Pole: ice floor, northern lights, falling snow, coloured bulbs, snow lying on the hoop.
import * as THREE from 'three';
import { RIM, ARC, SIDE, BASE, MID, BOARD } from './util.js';
const AREA = { x: -12.5, z: -10, s: 25 }, rand = s => () => (s = (s * 16807) % 2147483647) / 2147483647;
export function flake(g, x, y, r, w, col, rot = 0) {
  g.save(); g.translate(x, y); g.rotate(rot); g.strokeStyle = col; g.lineCap = 'round'; g.lineWidth = w;
  for (let i = 0; i < 6; i++) { g.rotate(Math.PI / 3); g.beginPath(); g.moveTo(0, 0); g.lineTo(0, -r); for (const [s, l] of [[.36, .26], [.60, .22], [.80, .13]]) for (const k of [-1, 1]) { g.moveTo(0, -r * s); g.lineTo(k * r * l * .87, -r * (s + l * .6)); } g.stroke(); g.beginPath(); g.moveTo(0, -r * .22); g.lineTo(r * .19, -r * .11); g.stroke(); } g.restore();
}
export function paintIce(g, S) {
  const k = S / AREA.s, X = x => (x - AREA.x) * k, Z = z => (z - AREA.z) * k, R = rand(41), deep = '#0c3f70', pale = '#4f8bb0', red = '#a81a28', white = '#f3f8fc', lw = .055 * k;
  g.fillStyle = '#dfe9f3'; g.fillRect(0, 0, S, S); g.fillStyle = pale; g.fillRect(X(-9), Z(-8.35), 18 * k, S);
  const rect = (x0, z0, x1, z1, c) => { g.fillStyle = c; g.fillRect(X(x0), Z(z0), (x1 - x0) * k, (z1 - z0) * k); }, line = (...p) => { g.beginPath(); p.forEach(([x, z], i) => g[i ? 'lineTo' : 'moveTo'](X(x), Z(z))); g.stroke(); }, arc = (x, z, r, a, b, ccw) => { g.beginPath(); g.arc(X(x), Z(z), r * k, a, b, ccw); g.stroke(); };
  // cloudy ice under the paint
  for (let i = 0; i < 240; i++) { const x = R() * S, y = R() * S, r = (.3 + R() * 1.5) * k, c = g.createRadialGradient(x, y, 0, x, y, r), w = R() < .6; c.addColorStop(0, w ? 'rgba(205,230,245,.10)' : 'rgba(10,60,100,.12)'); c.addColorStop(1, 'rgba(120,180,210,0)'); g.fillStyle = c; g.fillRect(x - r, y - r, 2 * r, 2 * r); }
  const half = (dir, mid) => { g.save(); if (dir < 0) { g.translate(0, 2 * Z(mid)); g.scale(1, -1); } const a = Math.acos(SIDE / ARC), dz = Math.sqrt(ARC * ARC - SIDE * SIDE), path = () => { g.beginPath(); g.moveTo(X(-SIDE), Z(BASE)); g.lineTo(X(-SIDE), Z(RIM.z + dz)); g.arc(X(0), Z(RIM.z), ARC * k, Math.PI - a, a, true); g.lineTo(X(SIDE), Z(BASE)); };
    path(); g.closePath(); g.fillStyle = deep; g.fill(); const ft = BASE + 5.8; rect(-2.45, BASE, 2.45, ft, red); g.fillStyle = red; g.beginPath(); g.arc(X(0), Z(ft), 1.8 * k, 0, Math.PI); g.fill(); g.strokeStyle = white; g.lineWidth = lw; g.lineJoin = 'miter'; path(); g.stroke();
    line([-2.45, BASE], [-2.45, ft], [2.45, ft], [2.45, BASE]); arc(0, ft, 1.8, 0, Math.PI); g.setLineDash([.34 * k, .27 * k]); arc(0, ft, 1.8, Math.PI, 2 * Math.PI); g.setLineDash([]); arc(0, RIM.z, 1.25, 0, Math.PI); line([-1.25, RIM.z], [-1.25, RIM.z - .38]); line([1.25, RIM.z], [1.25, RIM.z - .38]);
    for (const s of [-1, 1]) for (const [z, w] of [[1.75, .05], [2.15, .3], [3.3, .05], [4.15, .05]]) rect(s > 0 ? 2.45 : -2.62, BASE + z, s > 0 ? 2.62 : -2.45, BASE + z + w, white);
    for (const [x, z, r] of [[-4.7, BASE + 1.3, .55], [4.7, BASE + 1.3, .55], [-4.3, BASE + 5.2, .8], [4.3, BASE + 5.2, .8]]) flake(g, X(x), Z(z), r * k, .05 * k, 'rgba(190,226,246,.34)', x); g.restore(); };
  half(1, MID); g.save(); g.beginPath(); g.rect(0, Z(MID), S, S); g.clip(); half(-1, MID); g.restore();
  g.strokeStyle = white; g.lineWidth = lw; line([-7.5, 16], [-7.5, BASE], [7.5, BASE], [7.5, 16]); line([-7.5, MID], [7.5, MID]); g.fillStyle = red; g.beginPath(); g.arc(X(0), Z(MID), 1.8 * k, 0, 7); g.fill(); arc(0, MID, 1.8, 0, 7); flake(g, X(0), Z(MID), 1.45 * k, .11 * k, white);
  g.save(); g.fillStyle = 'rgba(8,40,74,.98)'; g.font = `${.78 * k}px Graduate, serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; try { g.letterSpacing = `${.22 * k}px`; } catch { /* older engines keep normal spacing */ } g.fillText('PÔLE NORD', X(.1), Z(-7.42)); g.restore(); for (const s of [-1, 1]) flake(g, X(s * 3.9), Z(-7.42), .34 * k, .05 * k, 'rgba(168,26,40,.95)');
  // skate marks, then cracks frozen inside
  for (let i = 0; i < 520; i++) { const x = X(R() * 18 - 9), y = Z(R() * 23 - 8), q = R() * 6.28, l = (.2 + R() * 1.3) * k; g.strokeStyle = `rgba(240,250,255,${.05 + R() * .17})`; g.lineWidth = (.004 + R() * .010) * k; g.beginPath(); g.arc(x, y, l * 2, q, q + .15 + R() * .5); g.stroke(); }
  for (let i = 0; i < 17; i++) { let x = X(R() * 18 - 9), y = Z(R() * 23 - 8), a = R() * 6.28; for (let b = 0; b < 3; b++) { let u = x, v = y, q = a + (b - 1) * .9; for (let j = 0; j < 9 + R() * 16; j++) { const p = u, o = v; q += (R() - .5) * .9; u += Math.cos(q) * .16 * k; v += Math.sin(q) * .16 * k; g.strokeStyle = `rgba(232,247,255,${.40 * (1 - j / 26)})`; g.lineWidth = (.018 - .0006 * j) * k; g.beginPath(); g.moveTo(p, o); g.lineTo(u, v); g.stroke(); } } }
}
// baked snow with grain and sparkle worked out from the place itself
export function snowMat(m) {
  m.onBeforeCompile = s => { s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvW = position;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vW; float sh(vec2 p) { p = fract(p * vec2(.1031, .1030)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x); } float sn(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(sh(i), sh(i + vec2(1., 0.)), f.x), mix(sh(i + vec2(0., 1.)), sh(i + 1.), f.x), f.y); }').replace('#include <map_fragment>', '#include <map_fragment>\n{ float d = distance(vW, cameraPosition), n = sn(vW.xz * 2.2) * .5 + sn(vW.xz * 7.) * .3 + sn(vW.xz * 23.) * .2 * clamp(1.6 - d * .05, 0., 1.); diffuseColor.rgb *= .56 + .26 * n; vec2 c = floor(vW.xz * 38.); float g = step(.9965, sh(c + floor(cameraPosition.xz * 1.5) * .37)); diffuseColor.rgb += g * .5 * clamp(1.3 - d * .045, 0., 1.); }'); }; return m;
}
export class Aurora {
  constructor(g, high, ridge) {                                // ridge: height of the skyline all around, in tenths of a degree, laid out like the sky picture
    const n = ridge?.length || 4, a = new Uint8Array(n * 4); for (let i = 0; i < n; i++) a[i * 4] = Math.min(255, ridge?.[i] || 0); const rt = new THREE.DataTexture(a, n, 1); rt.wrapS = THREE.RepeatWrapping; rt.minFilter = rt.magFilter = THREE.LinearFilter; rt.needsUpdate = true;
    this.u = { t: { value: 40 }, k: { value: 1 }, sk: { value: rt } }; const q = new THREE.SphereGeometry(104, 64, 20, 0, Math.PI * 2, 0, Math.PI * .5);
    this.m = new THREE.Mesh(q, new THREE.ShaderMaterial({ uniforms: this.u, side: THREE.BackSide, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, defines: { N: high ? 3 : 2 }, vertexShader: 'varying vec3 v; void main() { v = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
      // everything that depends on the bearing goes round in whole turns or is read on a circle, so the curtain closes behind the camera too
      fragmentShader: `uniform float t, k; uniform sampler2D sk; varying vec3 v; float h(vec2 p) { p = fract(p * vec2(.1031, .1030)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x); } float n(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h(i), h(i + vec2(1., 0.)), f.x), mix(h(i + vec2(0., 1.)), h(i + 1.), f.x), f.y); }
      void main() { vec3 d = normalize(v); float az = atan(d.x, -d.z), el = asin(clamp(d.y, 0., 1.)); vec2 o = vec2(sin(az), cos(az)) + 3.; vec3 c = vec3(0.); for (int i = 0; i < N; i++) { float s = float(i), w = az * (1. + s) + s * 2.3; float base = .20 + s * .16 + .13 * sin(w + t * .05 + 2.2 * n(o * (1.35 + s * .4) + vec2(t * .035, s * 7.))) + .05 * sin(az * (5. + s) - t * .08); float y = (el - base) / (.34 + .10 * s); float ray = .45 + .55 * n(o * (26. + s * 9.) + vec2(t * .28 * (s - .7), s * 9. + t * .07)); ray *= .55 + .45 * n(o * 80. + t * .3); float a = smoothstep(-.015, .05, y) * exp(-max(y, 0.) * (3.4 - 1.5 * ray)) * ray * (.35 + .65 * smoothstep(.25, .75, n(o * (1.9 + s * .6) + vec2(4., t * .05 + s)))); c += a * mix(vec3(.06, 1., .42), mix(vec3(.12, .55, 1.), vec3(.75, .18, .95), smoothstep(.45, 1., y)), smoothstep(.05, .7, y)) * (1. - .22 * s); }
        float top = texture2D(sk, vec2(1.25 - atan(d.z, -d.x) / 6.2831853, .5)).r * .4450590; gl_FragColor = vec4(c * k * .62 * smoothstep(.02, .16, el) * smoothstep(top - .004, top + .012, el), 1.);
#include <tonemapping_fragment>
#include <colorspace_fragment>
}` })); this.m.renderOrder = -4; this.m.frustumCulled = false; g.add(this.m);
  }
  tick(dt) { this.u.t.value += dt; }
}
// flakes fill a box that travels with the camera; each one keeps its own place in the world
export class Snowfall {
  constructor(g, high) {
    const n = high ? 2600 : 1100, p = new Float32Array(n * 3), k = new Float32Array(n), R = rand(9); for (let i = 0; i < n; i++) { p[i * 3] = R(); p[i * 3 + 1] = R(); p[i * 3 + 2] = R(); k[i] = R(); } const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.BufferAttribute(p, 3)); q.setAttribute('k', new THREE.BufferAttribute(k, 1)); this.u = { t: { value: 0 }, c: { value: new THREE.Vector3() }, h: { value: 900 } };
    this.m = new THREE.Points(q, new THREE.ShaderMaterial({ uniforms: this.u, transparent: true, depthWrite: false, vertexShader: `attribute float k; uniform float t, h; uniform vec3 c; varying float a; void main() { vec3 B = vec3(26., 13., 26.), w = position * B; w.y -= t * (.75 + .7 * k); w.x += sin(t * (.5 + k) + k * 40.) * .45 + t * .30; w.z += cos(t * (.4 + k * .6) + k * 70.) * .35; vec3 o = c - B * .5; w = o + mod(w - o, B); vec4 e = viewMatrix * vec4(w, 1.); gl_Position = projectionMatrix * e; float s = (.018 + .020 * k) * h * projectionMatrix[1][1] / max(.1, -e.z); gl_PointSize = clamp(s, 1., h * .016); a = min(1., s) * smoothstep(.5, 2., -e.z) * smoothstep(17., 10., -e.z) * step(.02, w.y) * .85; }`, fragmentShader: `varying float a; void main() { float d = length(gl_PointCoord - .5); gl_FragColor = vec4(vec3(.86, .93, 1.) * 1.1, a * smoothstep(.5, .15, d));
#include <tonemapping_fragment>
#include <colorspace_fragment>
}` })); this.m.frustumCulled = false; this.m.renderOrder = 6; g.add(this.m);
  }
  tick(dt, cam) { this.u.t.value = (this.u.t.value + dt) % 3600; if (cam) this.u.c.value.copy(cam.position); this.u.h.value = innerHeight; }
}
const HUE = [[1, .10, .06], [.10, 1, .22], [1, .66, .14], [.16, .42, 1]];
export class Bulbs {
  constructor(g, P) {
    const M = new THREE.Matrix4(), q = new THREE.SphereGeometry(.05, 8, 6); this.t = 0; this.m = HUE.map(([r, a, b], c) => { const L = P.bulbs.filter(o => o[3] === c), m = new THREE.InstancedMesh(q, new THREE.MeshBasicMaterial({ color: new THREE.Color(r, a, b) }), L.length); L.forEach(([x, y, z, , s], i) => m.setMatrixAt(i, M.makeScale(s, s, s).setPosition(x, y, z))); m.base = m.material.color.clone(); m.frustumCulled = false; g.add(m); return m; });
    const w = []; for (const l of P.wire) for (let i = 1; i < l.length; i++) w.push(...l[i - 1], ...l[i]); const wg = new THREE.BufferGeometry(); wg.setAttribute('position', new THREE.Float32BufferAttribute(w, 3)); g.add(new THREE.LineSegments(wg, new THREE.LineBasicMaterial({ color: '#0b0d12' })));
    const s = new THREE.Shape(); for (let i = 0; i < 10; i++) { const a = i * Math.PI / 5, r = i % 2 ? .20 : .46; s[i ? 'lineTo' : 'moveTo'](Math.sin(a) * r, Math.cos(a) * r); } this.star = new THREE.Mesh(new THREE.ExtrudeGeometry(s, { depth: .08, bevelSize: .05, bevelThickness: .07, bevelSegments: 1 }), new THREE.MeshBasicMaterial({ color: new THREE.Color(1, .74, .24).multiplyScalar(5) })); this.star.position.set(...P.star); g.add(this.star); this.tick(0);
  }
  tick(dt) { this.t += dt; this.m.forEach((m, i) => m.material.color.copy(m.base).multiplyScalar(3.4 + 2.6 * Math.max(0, Math.sin(this.t * 1.7 - i * Math.PI / 2)))); }
}
// 'cane': red and white stripes for the padding of the pole; 'caps': snow resting on the hoop
export function frost(what, B, box, pz) {
  if (what === 'cane') { const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'); g.fillStyle = '#f3efe9'; g.fillRect(0, 0, 128, 128); g.fillStyle = '#b8141f'; for (const o of [-128, 0, 128]) { g.beginPath(); g.moveTo(o, 128); g.lineTo(o + 64, 128); g.lineTo(o + 192, 0); g.lineTo(o + 128, 0); g.fill(); } const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(2.4, 2.4); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; }
  const m = new THREE.MeshStandardMaterial({ color: '#eef5fb', roughness: .95 }), pill = (w, r, x, y, z, par, sq = .62) => { const o = new THREE.Mesh(new THREE.CapsuleGeometry(r, w, 6, 14).rotateZ(Math.PI / 2), m), p = o.geometry.attributes.position; for (let i = 0; i < p.count; i++) { const u = p.getX(i), k = 1 + .16 * Math.sin(u * 9.1 + 1) + .10 * Math.sin(u * 23); p.setY(i, Math.max(-r * .25, p.getY(i) * k) * sq); p.setZ(i, p.getZ(i) * (1 + .12 * Math.sin(u * 14))); } o.geometry.computeVertexNormals(); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; par.add(o); };
  pill(1.78, .055, 0, .585, -.01, B); const g = B.parent, top = box(.34, .10, .34, m, [0, 3.60, pz]); top.geometry.dispose(); top.geometry = new THREE.SphereGeometry(.24, 16, 10, 0, 7, 0, 1.6).scale(1, .55, 1); const foot = new THREE.Mesh(new THREE.SphereGeometry(.62, 20, 10, 0, 7, 0, 1.58).scale(1, .32, 1), m); foot.position.set(0, .0, pz); foot.receiveShadow = true; g.add(foot); pill(.36, .05, 0, .10, -.045, B, .5); void BOARD;
}
