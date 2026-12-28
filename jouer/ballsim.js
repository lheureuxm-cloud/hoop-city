// The flight of the ball: gravity, spin, floor, iron, glass, pole, fences. Pure numbers and a fixed step, so that a shot can be thrown in the head first and then follows exactly the same path for real.
import { BR, RIM, RR, BOARD, G, clamp, lerp } from './util.js';
export const H = .004; const IRON = .0095;
export const fresh = () => ({ x: 0, y: 1, z: 0, vx: 0, vy: 0, vz: 0, wx: 0, wy: 0, wz: 0 });
// a contact: normal n, how deep, bounce e, grip of the surface g. The spin bites and comes back as speed
function touch(b, nx, ny, nz, depth, e, g) {
  b.x += nx * depth; b.y += ny * depth; b.z += nz * depth; const vn = b.vx * nx + b.vy * ny + b.vz * nz; if (vn >= 0) return 0; const j = -(1 + e) * vn; b.vx += nx * j; b.vy += ny * j; b.vz += nz * j;
  // speed of the leather against the surface: v + w x (-n r)
  const rx = -nx * BR, ry = -ny * BR, rz = -nz * BR; let sx = b.vx + b.wy * rz - b.wz * ry, sy = b.vy + b.wz * rx - b.wx * rz, sz = b.vz + b.wx * ry - b.wy * rx; const sn = sx * nx + sy * ny + sz * nz; sx -= sn * nx; sy -= sn * ny; sz -= sn * nz; const s = Math.hypot(sx, sy, sz); if (s > 1e-4) {
    const k = Math.min(.4, g * j / s), px = -sx * k, py = -sy * k, pz = -sz * k; b.vx += px; b.vy += py; b.vz += pz; const c = 1.5 / (BR * BR); b.wx += (ry * pz - rz * py) * c; b.wy += (rz * px - rx * pz) * c; b.wz += (rx * py - ry * px) * c; } return -vn;
}
// one step. ev(kind, speed) hears of every contact. ghost: goes through the iron (dunks). yard: limits [x, z back, z front]
export function step(b, ev, ghost, yard) {
  const y0 = b.y; b.vy -= G * H; const sp = Math.hypot(b.vx, b.vy, b.vz), air = 1 - .0055 * sp * H * 4; b.vx *= air; b.vz *= air; b.x += b.vx * H; b.y += b.vy * H; b.z += b.vz * H;
  if (b.y < BR) { const im = -b.vy; if (im > .55) { touch(b, 0, 1, 0, BR - b.y, .76 - clamp(im - 3, 0, 6) * .008, .30); ev('floor', im); } else { b.y = BR; b.vy = 0; b.vx *= 1 - .55 * H; b.vz *= 1 - .55 * H; b.wx = b.vz / BR; b.wz = -b.vx / BR; b.wy *= 1 - 2 * H; } }
  const rx = b.x - RIM.x, rz = b.z - RIM.z, r = Math.hypot(rx, rz) || .001;
  if (!ghost && Math.abs(b.y - RIM.y) < .2 && r < .5) { const ux = r > .004 ? rx / r : 1, uz = r > .004 ? rz / r : 0, dx = b.x - (RIM.x + ux * RR), dy = b.y - RIM.y, dz = b.z - (RIM.z + uz * RR), d = Math.hypot(dx, dy, dz) || 1e-4; if (d < BR + IRON) { const v = touch(b, dx / d, dy / d, dz / d, BR + IRON - d, .50, .22); if (v > .12) ev('rim', v); } }
  if (y0 >= RIM.y && b.y < RIM.y && r < RR - .01 && b.vy < 0) ev('in', sp);
  // the cord opens for the ball, slows it and gives it back straight down
  if (r < RR + .05 && b.y < RIM.y && b.y > RIM.y - .42 && !b.under) { const m = lerp(RR - BR + .03, .02, clamp((RIM.y - b.y) / .36, 0, 1)); if (r > m) { b.x -= rx / r * (r - m) * .10; b.z -= rz / r * (r - m) * .10; } b.vx *= .984; b.vz *= .984; if (b.vy < -2.3) b.vy *= .988; } if (b.y < RIM.y - .5) b.under = true; else if (b.y > RIM.y) b.under = false;
  const cx = clamp(b.x, -BOARD.x, BOARD.x), cy = clamp(b.y, BOARD.y0, BOARD.y1), cz = clamp(b.z, BOARD.z - .05, BOARD.z), dx = b.x - cx, dy = b.y - cy, dz = b.z - cz, q = Math.hypot(dx, dy, dz); if (q < BR && q > 0) { const v = touch(b, dx / q, dy / q, dz / q, BR - q, .64, .20); if (v > .2) ev('board', v); }
  // the arm between the ring and the glass
  if (b.z < RIM.z - RR + .02 && b.z > BOARD.z && Math.abs(b.x) < BR + .05) { const ey = b.y - (RIM.y - .02), ex = b.x - clamp(b.x, -.05, .05), e = Math.hypot(ex, ey) || 1e-4; if (e < BR + .01) { const v = touch(b, ex / e, ey / e, 0, BR + .01 - e, .45, .2); if (v > .2) ev('rim', v); } }
  if (b.y < 3.5) { const px = b.x, pz = b.z + 8, k = Math.hypot(px, pz) || 1e-4; if (k < BR + .2) { const v = touch(b, px / k, 0, pz / k, BR + .2 - k, .5, .2); if (v > .3) ev('pole', v); } }
  const [X, Z0, Z1] = yard; if (b.z < Z0) { const v = touch(b, 0, 0, 1, Z0 - b.z, .5, .2); if (v > .4) ev('wall', v); } if (b.z > Z1) { const v = touch(b, 0, 0, -1, b.z - Z1, .5, .2); if (v > .4) ev('wall', v); } if (b.x < -X) { const v = touch(b, 1, 0, 0, -X - b.x, .5, .2); if (v > .4) ev('wall', v); } if (b.x > X) { const v = touch(b, -1, 0, 0, b.x - X, .5, .2); if (v > .4) ev('wall', v); }
}
// throws it in the head: does it go in, and after touching what
const D = fresh(), YARD = [30, -30, 30];
export function dream(b, T = 4) { Object.assign(D, b); D.under = false; let into = false, rim = 0, board = 0, low = false, t = 0; const ev = (k, v) => { if (k === 'in') into = true; else if (k === 'rim') rim += v > .35 ? 1 : 0; else if (k === 'board') board++; else if (k === 'floor') low = true; }; for (; t < T && !into && !low && D.y > 2.2 - (D.vy > 0 ? 9 : 0); t += H) step(D, ev, false, YARD); return { into, rim, board, t }; }
// speed to leave B at so as to pass over `top` and come down on T
export function aim(B, T, top, out) {
  const vy = Math.sqrt(2 * G * Math.max(.05, top - B.y)), t = vy / G + Math.sqrt(2 * Math.max(.02, top - T.y) / G), L = Math.hypot(T.x - B.x, T.z - B.z), ux = (T.x - B.x) / (L || 1), uz = (T.z - B.z) / (L || 1); let v = L / t;
  for (let i = 0; i < 2 && L > .05; i++) { let x = 0, y = B.y, h = v, w = vy; while (w > 0 || y > T.y) { w -= G * H; h *= 1 - .0055 * Math.hypot(h, w) * H * 4; const y1 = y + w * H; if (w < 0 && y1 < T.y) { x += h * H * (y - T.y) / (y - y1); break; } x += h * H; y = y1; } v *= L / x; } out.vx = ux * v; out.vy = vy; out.vz = uz * v; return t;
}
const rnd = (a, b) => a + Math.random() * (b - a), O = { x: 0, y: 0, z: 0 };
/** Chooses how a shot flies so that it ends the way it must, never twice the same.
 *  q: { make, perf, err: early (-) or late (+) over the half zone, top, spin, lay } B: where it leaves the hand. Returns a state ready to fly, with `how`: clean, rim, glass, roll, short, long, side, air */
export function plan(B, q) {
  const dx = B.x - RIM.x, dz = B.z - RIM.z, d = Math.hypot(dx, dz) || 1, ux = dx / d, uz = dz / d, best = fresh(), S = q.spin ?? 16; let how = '';
  const put = (x, y, z, top) => { const b = fresh(); b.x = B.x; b.y = B.y; b.z = B.z; O.x = x; O.y = y; O.z = z; aim(b, O, top, b); b.wx = S * uz; b.wz = -S * ux; b.wx *= -1; b.wz *= -1; return b; };
  if (q.make) {
    const x = Math.random(), bank = Math.abs(dx) > .5 && dz > .5 && Math.abs(dx) / dz > .32 && Math.abs(dx) / dz < 2.2, want = q.perf ? 'clean' : q.lay ? (bank && x < .72 ? 'glass' : x < .86 ? 'clean' : 'rim') : d > 4 && x < .10 && bank ? 'glass' : x < .56 ? 'clean' : x < .86 ? 'rim' : 'roll';
    for (let i = 0; i < 46; i++) {
      let b; if (want === 'clean') { const r = q.perf ? .006 : .045 * Math.random(); b = put(RIM.x + ux * r * (i % 2 ? 1 : -1), RIM.y, RIM.z + uz * r, q.top); }
      else if (want === 'glass') { const f = rnd(-.02, .62), y = rnd(3.32, 3.62); b = put(RIM.x + dx * f * .30, y, BOARD.z + BR, Math.max(q.top - .35, y + .12, B.y + .12)); b.wx *= .3; b.wz *= .3; }
      else { const a = rnd(0, 6.283), r = want === 'rim' ? rnd(.10, .24) : rnd(.17, .30); b = put(RIM.x + Math.cos(a) * r, RIM.y + .03, RIM.z + Math.sin(a) * r, q.top + rnd(-.1, .15)); }
      const o = dream(b); if (o.into && (want === 'clean' ? !o.rim && !o.board : want === 'glass' ? o.board && o.t < 2.4 : want === 'rim' ? o.rim && o.t < 2.6 : o.rim > 1 && o.t < 3.6)) { Object.assign(best, b); how = want; break; }
    }
    if (!how) { Object.assign(best, put(RIM.x, RIM.y, RIM.z, q.top)); how = dream(best).into ? 'clean' : 'ghost'; } best.how = how; return best;
  }
  const e = q.err || 0, far = Math.min(1, Math.max(0, Math.abs(e) - 1) / 4), x = Math.random(), want = q.lay ? (x < .6 ? 'side' : 'long') : Math.abs(e) > 5.5 && x < .45 ? 'air' : Math.abs(e) < 2.4 && x < .34 ? 'roll' : x < .16 ? 'side' : e < 0 ? 'short' : 'long';
  for (let i = 0; i < 40; i++) {
    const s = want === 'air' ? rnd(.46, .75) * (e < 0 ? 1 : -.8) : want === 'roll' ? rnd(-.22, .22) : want === 'side' ? rnd(-.12, .12) : (want === 'short' ? 1 : -1) * rnd(.19 + .05 * far, .33 + .07 * far), l = want === 'side' ? rnd(.20, .36) * (Math.random() < .5 ? -1 : 1) : want === 'roll' ? rnd(-.2, .2) : rnd(-.09, .09), b = put(RIM.x + ux * s - uz * l, RIM.y + .02, RIM.z + uz * s + ux * l, q.top + rnd(-.12, .12)), o = dream(b);
    if (!o.into && (want === 'air' ? !o.rim : o.rim && (want !== 'roll' || o.rim > 1))) { Object.assign(best, b); how = want; break; }
  }
  if (!how) { Object.assign(best, put(RIM.x + ux * .34, RIM.y, RIM.z + uz * .34, q.top)); how = 'short'; } best.how = how; return best;
}
