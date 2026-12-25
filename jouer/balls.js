// Leather for the ball: pebbles and grooves worked out in the shader, colours from the painted map.
import * as THREE from 'three';
import { Q } from './look.js';
export function ballSkin(map) {
  const m = new THREE.MeshPhysicalMaterial({ map, roughness: .56, metalness: 0, sheen: .25, sheenRoughness: .5, sheenColor: new THREE.Color('#ffb48a'), envMapIntensity: 1.1 }); if (!Q.high) { m.userData.u = { uBurn: { value: 0 }, uBt: { value: 0 } }; return m; }
  const U = m.userData.u = { uBurn: { value: 0 }, uBt: { value: 0 } };
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, U);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vO, vOx, vOy, vOz;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvO = normalize(position); vOx = normalMatrix * vec3(1., 0., 0.); vOy = normalMatrix * vec3(0., 1., 0.); vOz = normalMatrix * vec3(0., 0., 1.);');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vO, vOx, vOy, vOz; uniform float uBurn, uBt; float gP;
      vec3 h3(vec3 p) { p = fract(p * vec3(.1031, .1030, .0973)); p += dot(p, p.yxz + 33.33); return fract((p.xxy + p.yxx) * p.zyx); }
      float peb(vec3 p) { vec3 i = floor(p), f = fract(p); float d = 1.; for (int x = -1; x <= 1; x++) for (int y = -1; y <= 1; y++) for (int z = -1; z <= 1; z++) { vec3 g = vec3(float(x), float(y), float(z)), r = g + h3(i + g) * .75 - f; d = min(d, dot(r, r)); } return 1. - smoothstep(.02, .42, d); }`)
      .replace('#include <normal_fragment_maps>', `{ vec3 q = vO * 58.; float w = clamp(1.6 - length(fwidth(q)) * 1.7, 0., 1.); float e = .16, c = peb(q); gP = mix(.6, c, w); if (w > .02) { vec3 g = vec3(peb(q + vec3(e, 0., 0.)) - c, peb(q + vec3(0., e, 0.)) - c, peb(q + vec3(0., 0., e)) - c) / e; g = g.x * vOx + g.y * vOy + g.z * vOz; normal = normalize(normal - (g - dot(g, normal) * normal) * .17 * w); } }`)
      .replace('#include <lights_physical_fragment>', 'roughnessFactor = roughnessFactor; diffuseColor.rgb *= .72 + .34 * gP;\n#include <lights_physical_fragment>')
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        if (uBurn > 0.) { vec3 q = vO * 3.2 - vec3(0., uBt * .9, 0.); float a = vn(q) * .6 + vn(q * 2.1 + 4. - vec3(0., uBt * 1.3, 0.)) * .4, l = dot(diffuseColor.rgb, vec3(.3, .6, .1)); totalEmissiveRadiance += (diffuseColor.rgb * (.7 + 2.4 * smoothstep(.35, .75, a)) + vec3(.05, .55, .10) * smoothstep(.5, .8, a) * (1. - l)) * uBurn; }`)
      .replace('void main() {', `float vn(vec3 p) { vec3 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); float r = 0.; for (int k = 0; k < 8; k++) { vec3 o = vec3(float(k & 1), float((k >> 1) & 1), float((k >> 2) & 1)), w = mix(1. - f, f, o); r += h3(i + o).x * w.x * w.y * w.z; } return r; }\nvoid main() {`);
  }; return m;
}
// Green flames licking around the ball: one card that always faces the camera, blown backwards by the speed.
export class BallFire {
  constructor(r) {
    const U = this.u = { t: { value: 0 }, r: { value: r }, w: { value: new THREE.Vector3() }, k: { value: 1 } }, g = new THREE.PlaneGeometry(2, 2);
    this.m = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: U, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, vertexShader: `uniform float r; uniform vec3 w; varying vec2 v; varying vec2 up; void main() { v = position.xy * 3.1; vec3 c = modelMatrix[3].xyz, f = normalize(cameraPosition - c), x = normalize(cross(vec3(0., 1., 0.), f)), y = cross(f, x), d = vec3(0., 1., 0.) - w; up = vec2(dot(d, x), dot(d, y)); vec3 p = c + (x * v.x + y * v.y) * r; gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.); }`,
      fragmentShader: `uniform float t, k; varying vec2 v, up; float h(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); } float n(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h(i), h(i + vec2(1., 0.)), f.x), mix(h(i + vec2(0., 1.)), h(i + 1.), f.x), f.y); }
      void main() { float L = length(up); vec2 y = up / max(L, .001), x = vec2(y.y, -y.x), q = vec2(dot(v, x), dot(v, y)); float s = clamp(L * 1.35, .25, 2.4), e = q.y > 0. ? q.y / s : q.y, wob = (n(vec2(q.x * 1.7 + 9., q.y * 1.5 - t * 4.2)) - .5) * smoothstep(0., 1.6, q.y) * 1.1; float d = length(vec2((q.x + wob) * (1. + .32 * max(0., e)), e)), z = n(vec2(q.x * 2.4, q.y * 1.3 - t * 5.)) * .62 + n(vec2(q.x * 5.2 + 3., q.y * 2.6 - t * 7.5)) * .38, f = smoothstep(1.62, .78, d + (z - .36) * 1.15 * smoothstep(-.9, 1.1, q.y)); float core = f * f * f; f *= smoothstep(3.1, 2.5, max(abs(v.x), abs(v.y))) * k; gl_FragColor = vec4((vec3(.02, .85, .12) * f * 1.5 + vec3(.55, 1., .25) * core * 1.5) * f, 1.);
#include <tonemapping_fragment>
#include <colorspace_fragment>
}` })); this.m.frustumCulled = false; this.m.renderOrder = 4; this.m.visible = false; this.s = new THREE.Vector3();
  }
  tick(dt, p, v) { const u = this.u; u.t.value = (u.t.value + dt) % 600; this.s.lerp(v, Math.min(1, dt * 9)); u.w.value.copy(this.s).multiplyScalar(.16).clampLength(0, 1.7); this.m.position.copy(p); }
}
