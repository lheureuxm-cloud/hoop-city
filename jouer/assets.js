// Reads the quantised packs written by blender/pack_web.py
import * as THREE from 'three';
const got = {}; const SIZES = { body: 6.5e6, motion: 4.7e6, park: 1.25e6, ball: 1.05e6 }; let onBar = () => {};
export const progress = f => { onBar = f; };
export async function fetchPack(n, as = n) {
  const res = await fetch(`assets/${n}.json`); if (!res.ok) throw new Error(`${n}: ${res.status}`); const rd = res.body.getReader(), parts = [];
  for (let size = 0; ;) { const { done, value } = await rd.read(); if (done) break; parts.push(value); size += value.length; if (SIZES[as]) { got[as] = Math.min(size, SIZES[as]); onBar(Object.values(got).reduce((a, b) => a + b, 0) / Object.values(SIZES).reduce((a, b) => a + b, 0)); } }
  const j = JSON.parse(await new Blob(parts).text()), raw = atob(j.bin), u = new Uint8Array(raw.length); for (let i = 0; i < raw.length; i++) u[i] = raw.charCodeAt(i); delete j.bin; j.buf = j.gz ? await new Response(new Blob([u]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer() : u.buffer; j.img = {};
  await Promise.all(Object.entries(j.images || {}).map(async ([k, d]) => { const im = new Image(), url = typeof d === 'string' ? d : URL.createObjectURL(new Blob([new Uint8Array(j.buf, d[0], d[1])], { type: d[2] })); await new Promise((ok, no) => { im.onload = ok; im.onerror = no; im.src = url; }); j.img[k] = im; }));
  if (Array.isArray(j.meshes)) j.mesh = Object.fromEntries(j.meshes.map(m => [m.name, m])); return j;
}
const q16 = (j, [o, lo, ex], n) => { const c = lo.length, s = new Uint16Array(j.buf, o, n * c), f = new Float32Array(n * c); for (let i = 0, k = 0; i < n; i++) for (let a = 0; a < c; a++, k++) f[k] = lo[a] + s[k] / 65535 * ex[a]; return f; };
export function prim(j, p) {                                   // plain arrays, decoded once
  if (p.d) return p.d; const n = p.n, s = new Int8Array(j.buf, p.nm, n * 3), nor = new Float32Array(n * 3); for (let i = 0; i < n * 3; i++) nor[i] = s[i] / 127;
  const ix = n < 65536 ? new Uint16Array(j.buf, p.i[0], p.i[1]) : new Uint32Array(j.buf, p.i[0], p.i[1]);
  return p.d = { n, slot: j.mats[p.mat].name, pos: q16(j, p.p, n), nor, uv: p.uv ? q16(j, p.uv, n) : new Float32Array(n * 2), j: p.j !== undefined ? new Uint8Array(j.buf, p.j, n * 4) : null, w: p.w !== undefined ? new Uint8Array(j.buf, p.w, n * 4) : null, ix, morph: (p.mt || []).map(m => q16(j, m, n)) };
}
export function texture(src, repeat) { const t = new THREE.Texture(src); t.flipY = false; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping; t.needsUpdate = true; return t; }
export function material(j, i) {
  const m = j.mats[i]; if (m.o) return m.o; const o = new THREE.MeshStandardMaterial({ color: new THREE.Color(m.c[0], m.c[1], m.c[2]), roughness: m.r, metalness: m.m, name: m.name, side: m.d ? THREE.DoubleSide : THREE.FrontSide });
  if (m.t) o.map = texture(j.img[m.t], true); if (m.e) { o.emissive.setRGB(...m.e); o.emissiveIntensity = m.ei; } if (m.a === 'BLEND') { o.transparent = true; } return m.o = o;
}
export function scene(j) {                                     // static packs: court, ball
  const root = new THREE.Group(), N = j.nodes.map(n => {
    let o; if (n.mesh === undefined) o = new THREE.Group(); else { const M = j.meshes[n.mesh]; M.g ??= M.prims.map(p => { const d = prim(j, p), g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(d.pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(d.nor, 3)); g.setAttribute('uv', new THREE.BufferAttribute(d.uv, 2)); g.setIndex(new THREE.BufferAttribute(d.ix, 1)); if (d.morph.length) { g.morphAttributes.position = d.morph.map(m => new THREE.BufferAttribute(m, 3)); g.morphTargetsRelative = true; } return g; }); const ms = M.prims.map((p, i) => new THREE.Mesh(M.g[i], material(j, p.mat))); if (ms.length === 1) o = ms[0]; else { o = new THREE.Group(); o.add(...ms); } }
    o.name = n.name; if (n.t) o.position.fromArray(n.t); if (n.r) o.quaternion.fromArray(n.r); if (n.s) o.scale.fromArray(n.s); return o; });
  j.nodes.forEach((n, i) => (n.parent < 0 ? root : N[n.parent]).add(N[i])); return root;
}
const san = n => THREE.PropertyBinding.sanitizeNodeName(n);
export function clips(j) {
  return j.clips.map(c => new THREE.AnimationClip(c.name, c.dur, c.tracks.map(([node, p, n, to, vo]) => {
    const f = new Uint8Array(j.buf, to, n), t = new Float32Array(n), k = p === 'r' ? 4 : 3, name = san(j.nodes[node].name) + (p === 'r' ? '.quaternion' : p === 't' ? '.position' : '.scale'); for (let i = 0; i < n; i++) t[i] = f[i] / 30;
    let v; if (p === 'r') { const s = new Int16Array(j.buf, vo, n * 4); v = new Float32Array(n * 4); for (let i = 0; i < n; i++) { const l = Math.hypot(s[i * 4], s[i * 4 + 1], s[i * 4 + 2], s[i * 4 + 3]) || 1; for (let a = 0; a < 4; a++) v[i * 4 + a] = s[i * 4 + a] / l; } } else v = new Float32Array(j.buf.slice(vo, vo + n * k * 4));
    return new (p === 'r' ? THREE.QuaternionKeyframeTrack : THREE.VectorKeyframeTrack)(name, t, v); })));
}
export function rig(j) {                                       // a fresh copy of the skeleton
  const N = j.nodes.map((n, i) => { if (n.mesh !== undefined) return null; const o = j.joints.includes(i) ? new THREE.Bone() : new THREE.Group(); o.name = san(n.name); if (n.t) o.position.fromArray(n.t); if (n.r) o.quaternion.fromArray(n.r); if (n.s) o.scale.fromArray(n.s); return o; }), root = new THREE.Group();
  j.nodes.forEach((n, i) => { if (N[i]) (n.parent < 0 ? root : N[n.parent]).add(N[i]); }); const inv = j.joints.map((_, i) => new THREE.Matrix4().fromArray(j.ibm, i * 16)); const bone = {}; j.joints.forEach(i => bone[N[i].name] = N[i]);
  return { root, bone, skeleton: new THREE.Skeleton(j.joints.map(i => N[i]), inv) };
}
