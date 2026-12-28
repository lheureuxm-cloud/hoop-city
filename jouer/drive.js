// How a body of ninety kilos starts, brakes and turns. Numbers in, numbers out: the same rules move the player and tell the animation where he is going to be.
import { clamp, lerp } from './util.js';
const TOP = 4.4;
// stick -> pace. A light push walks, the middle jogs, the edge runs
export const pace = m => m < .12 ? 0 : m < .55 ? lerp(.16, .36, (m - .12) / .43) : lerp(.36, 1, clamp((m - .55) / .40, 0, 1));
// v follows w: quick to push off, slower to gain the last metres per second, strong on the brakes, never at once
export function steer(v, w, dt, k = 1) {
  const s = Math.hypot(v.x, v.z), g = Math.hypot(w.x, w.z); let ux = g > .05 ? w.x / g : s > .05 ? v.x / s : 0, uz = g > .05 ? w.z / g : s > .05 ? v.z / s : 1;
  const dx = w.x - v.x, dz = w.z - v.z, a = dx * ux + dz * uz, bx = dx - a * ux, bz = dz - a * uz, b = Math.hypot(bx, bz), run = v.x * ux + v.z * uz;
  const up = run < 0 ? 15 : lerp(11.5, 4.6, clamp(run / TOP, 0, 1)), dn = g < .3 ? 11.5 : 9, A = clamp(a * 9, -dn * k, up * k) * dt, B = Math.min(b * 9, 14.5 * k) * dt;
  v.x += ux * (Math.abs(A) > Math.abs(a) ? a : A); v.z += uz * (Math.abs(A) > Math.abs(a) ? a : A); if (b > 1e-4) { const q = Math.min(1, B / b); v.x += bx * q; v.z += bz * q; } return v;
}
// the shoulders follow the hips: a spring with a top speed, slower at a run than on the spot. r = {y, w}
export function swing(r, to, v, dt, k = 1) {
  const d = Math.atan2(Math.sin(to - r.y), Math.cos(to - r.y)), top = lerp(9.4, 6.4, clamp(v / TOP, 0, 1)) * k, f = 13 * k, w = clamp(r.w + (f * f * .5 * d - 1.75 * f * .82 * r.w) * dt, -top, top); r.w = w; r.y += w * dt; return r;
}
