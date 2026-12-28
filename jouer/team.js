// Two against two, with and against the computer: who guards whom, where the others stand, the passes and what can happen to them on the way.
import { M, hero, ball, now, dunk, jump, take, tell, snd, along } from './engine.js';
import { clipInfo, ballAt, pathAt } from './motion.js';
import { V, RIM, BR, G, clamp, lerp, rnd, flat, yawTo, damp } from './util.js';

const SPOTS = [[-5.9, -4.3], [5.9, -4.3], [-5.1, .9], [5.1, .9], [0, 2.7]];
export const KIND = { chest: { clip: 'PassChest', v: 10.8, y: 1.30, cut: .42 }, bounce: { clip: 'PassBounce', v: 8.4, y: .92, cut: .32 }, lob: { clip: 'PassLob', v: 7.4, y: 1.70, cut: .5 } };
export const mateOf = p => M.duo ? M.squad.find(q => q !== p && q.side === p.side) : null, foes = p => M.squad.filter(q => q.side !== p.side && q.active);
const T = V(), D = V();

/** each defender has one man; the man with the ball weighs more, and nobody swaps for a few centimetres */
export function pairs(force) {
  const [a, b, c, d] = M.squad, h = ball.holder, k = (p, q) => flat(p.pos, q.pos) * (h === p || h === q ? 1.7 : 1), x = k(a, b) + k(c, d), y = k(a, d) + k(c, b), on = a.mark === d; let to = on;
  if (force || !a.mark) to = false; else if (now - (M.swap || -9) > .7 && (on ? x < y - .9 : y < x - .9)) to = !on; if (to === on && a.mark && !force) return; M.swap = now; const link = (p, q) => { p.mark = q; q.mark = p; p.react = q.react = null; }; if (to) { link(a, d); link(c, b); } else { link(a, b); link(c, d); }
}

/** room on the way from p to a point: how far the closest opponent stays from the ball, counting the steps he can make meanwhile */
export function lane(p, to) {
  let best = 9; const dx = to.x - p.pos.x, dz = to.z - p.pos.z, L = Math.max(.1, Math.hypot(dx, dz)); for (const q of foes(p)) { const u = ((q.pos.x - p.pos.x) * dx + (q.pos.z - p.pos.z) * dz) / (L * L); if (u < .06 || u > 1.03) continue; const d = Math.abs((q.pos.x - p.pos.x) * dz - (q.pos.z - p.pos.z) * dx) / L - Math.max(0, u * L / 10 - .16) * 2.1; if (d < best) best = d; } return best;
}
export const canLob = (p, q) => !!q.tr.dunk && q.state === 'free' && !q.clear && !p.clear && flat(q.pos, RIM) > 1.5 && flat(q.pos, RIM) < 6.2 && along(q, q.vel) > 1.1 && flat(p.pos, q.pos) > 1.5;

/** p gives the ball to q. kind: chest, bounce, lob, or oop: thrown at the rim for him to finish */
export function pass(p, q, kind) {
  if (!q || p.busy || ball.holder !== p) return false; const d = flat(p.pos, q.pos), room = lane(p, q.pos); if (!kind) kind = d > 7.4 ? 'lob' : room < .85 && d > 2.4 ? 'bounce' : 'chest'; const clip = KIND[kind === 'oop' ? 'lob' : kind].clip;
  p.go('pass'); p.give = { to: q, kind, rel: clipInfo(clip).rel ?? 8 }; p.freed = false; p.play(clip, { half: .065, speed: 1.15 }); p.keep.copy(p.vel); snd.squeak(.4); return true;
}
/** the passer turns to his mate, lets go, and keeps running a little */
export function passing(p, dt, faceTo, ride) {
  const g = p.give, F = p.fr, q = g.to; lead(q, flat(p.pos, q.pos) / 10, T); if (F < g.rel + 2) faceTo(p, yawTo(p.pos, T), damp(17, dt)); ride(p, dt); p.keep.multiplyScalar(1 - Math.min(1, dt * 2.6)); p.vel.add(p.keep);
  if (!p.freed && ball.holder !== p) { p.freed = true; } if (!p.freed && F >= g.rel) { p.freed = true; send(p, q, g.kind); } if (F > g.rel + (Math.hypot(p.want.x, p.want.z) > .5 ? 5 : 11)) { p.free(); p.boost = .3; }
}
const lead = (q, t, out) => { const s = Math.min(.55, t); return out.set(clamp(q.pos.x + q.vel.x * s, -7.6, 7.6), 0, clamp(q.pos.z + q.vel.z * s, -7.2, 7)); };
function send(p, q, kind) {
  const b = ball, from = p.handAt(V()); b.drop(V()); b.p.copy(from); b.lastBy = p; b.noPick = p; b.noT = .5; b.shot = null; M.fed = { by: p, to: q, t: now }; snd.whoosh(.35);
  if (kind === 'oop') {                                        // up at the rim: he is already on his way
    const n = q.look.dunk, name = clipInfo(n)?.s ? n : 'DunkTwo', c = clipInfo(name), f = c.s - (CATCH_[name] || 8); q.go('oop'); q.queue = null; q.oop = { name, f, y: ballAt(name, f, 0).y, out: true, got: false, t: .1, glass: false, up: .6, arm: 11, fed: true, risk: 3.6 }; b.oop = q; b.noPick = q; b.noT = 9; b.w.set(-5 * Math.cos(p.yaw), 0, 5 * Math.sin(p.yaw)); tell('lob', p); return;
  }
  const K = KIND[kind], d = flat(b.p, q.pos), t = clamp(d / K.v, .2, 1.15), to = lead(q, t, V()); to.y = K.y * q.tr.k; b.pass = { by: p, to: q, kind, t: 0, T: t, from, at: to, seen: new Set(), floor: false }; const y = yawTo(b.p, to); b.w.set((kind === 'bounce' ? 9 : -9) * Math.cos(y), 0, (kind === 'bounce' ? -9 : 9) * Math.sin(y));
}
const CATCH_ = { Dunk: 7, DunkTwo: 7, Tomahawk: 8, Reverse: 9, Spin360: 8, DoublePump: 13, Windmill: 16, Cradle: 16, EastBay: 17, Glide: 14, WindTwo: 17, Spin360W: 18, HangOne: 7, HangTwo: 8, SideMill: 14, LeanCradle: 16 };
/** the ball on its way: a true arc to the hands, that a defender in the lane can touch once */
export function carry(b, dt) {
  const s = b.pass, q = s.to, was = D.copy(b.p); s.t += dt; const u = Math.min(1, s.t / s.T); lead(q, Math.max(0, s.T - s.t), T); T.x += Math.sin(q.yaw) * .38 * q.tr.k; T.z += Math.cos(q.yaw) * .38 * q.tr.k; const e = damp(5 + 9 * u, dt); s.at.x = lerp(s.at.x, T.x, e); s.at.z = lerp(s.at.z, T.z, e);
  const x = lerp(s.from.x, s.at.x, u), z = lerp(s.from.z, s.at.z, u); let y; const arc = (y0, y1, k, t) => y0 + (y1 - y0) * k + G * t * t * k * (1 - k) / 2;
  if (s.kind === 'bounce') { const m = .60; if (u < m) y = arc(s.from.y, BR, u / m, s.T * m); else { if (!s.floor) { s.floor = true; snd.bounce(.85); b.w.multiplyScalar(-1); } y = arc(BR, s.at.y, (u - m) / (1 - m), s.T * (1 - m)); } } else y = arc(s.from.y, s.at.y, u, s.T);
  b.p.set(x, Math.max(BR, y), z); if (dt > 0) b.v.subVectors(b.p, was).divideScalar(dt);
  for (const f of foes(s.by)) {
    if (s.seen.has(f) || u < .10 || ['stumble', 'dunk', 'layup'].includes(f.state) || f.bit) continue; const d = flat(f.pos, b.p), up = f.state === 'block' ? Math.max(0, f.mo.pel[1] - 1.06) : 0; if (d > .60 + f.tr.grab * .5 + (f.state === 'steal' ? .25 : 0) || b.p.y > 2.28 * f.tr.k + up) continue; s.seen.add(f);
    const c = KIND[s.kind].cut * f.tr.steal * (f === hero ? f.state === 'steal' ? 2 : .8 : f.side ? [.62, .85, 1.1][M.level] : .9), r = Math.random(); if (r < c) { b.pass = null; if (f.busy) f.free(); take(f, true); tell('steal', f); return true; }
    if (r < c + .14) { b.pass = null; b.v.set(b.v.x * .3 + rnd(-2, 2), rnd(.5, 2.4), b.v.z * .3 + rnd(-2, 2)); b.noPick = null; b.noT = 0; snd.slap(); return false; }
  }
  if (u < 1) return true; b.pass = null; b.noT = 0; b.noPick = null; if (!['free', 'catch'].includes(q.state) || flat(q.pos, b.p) > 1.2) return false;
  const c = s.by.clear; if (q.state === 'catch') q.free(); const run = Math.hypot(q.vel.x, q.vel.z), at = b.p.clone(); b.give(q); q.clear = c; q.hand = 0; q.plan = null; q.fed = now; snd.slap(.5); if (run < 2.2) { q.go('catch'); q.play('Catch', { half: .07, speed: 1.1 }); q.mo.meet(at, q.pos, q.yaw); q.keep.copy(q.vel); } return true;
}
/** the ball sinks to the chest; a shot, a drive or a dribble can start at any moment */
export function catching(p, dt, faceTo, ride) { faceTo(p, yawTo(p.pos, RIM), damp(9, dt)); ride(p, dt); p.keep.multiplyScalar(1 - Math.min(1, dt * 5)); p.vel.add(p.keep); const F = p.fr; if (ball.holder !== p || F > 16 || F > 6 && Math.hypot(p.want.x, p.want.z) > .5) p.free(); }

// ------------------------------------------------------------------ brains
const go = (p, x, z, s) => { const dx = x - p.pos.x, dz = z - p.pos.z, d = Math.hypot(dx, dz); if (d > .08) p.want.set(dx / d, 0, dz / d).multiplyScalar(s * Math.min(1, d / .55)); return d; };
/** the player asks for the ball */
export const call = k => { M.call = { t: now, k }; };
/** p has the ball and looks for his mate; true: he gave it */
export function share(p, dt, near, toRim) {
  const m = mateOf(p); if (!m || !m.active || ['stumble', 'dunk', 'layup', 'oop'].includes(m.state)) return false; const me = m === hero, room = lane(p, m.pos), open = flat(m.pos, m.foe.pos), md = flat(m.pos, RIM), held = now - (ball.since || 0), dist = flat(p.pos, m.pos); if (dist < 1.3) return false;
  if (me && M.call && now - M.call.t < 1.2 && held > .12) { const k = M.call.k; if (k === 'lob' && canLob(p, m)) { M.call = null; return pass(p, m, 'oop'); } if (room > .38 || now - M.call.t > .8) { M.call = null; return pass(p, m); } }
  if (md < 3.4 && m.cutT > 0 && room > .7 && held > .3 && Math.random() < dt * 7) return pass(p, m, canLob(p, m) && Math.random() < .45 ? 'oop' : undefined);
  let w = (near < 1.6 ? .55 : 0) + (open > 2.3 ? .7 : open > 1.6 ? .2 : 0) + (held > 2.6 ? .5 : 0) + (held > 4.5 ? 1.2 : 0) + (me ? .5 : 0) - (toRim < 3 ? .9 : 0) - (p.clear && !m.clear && Math.abs(m.pos.z) < 1 ? 0 : 0); if (M.sc < 3) w -= .6; return room > .72 && held > .55 && Math.random() < dt * Math.max(0, w) * 1.3 && pass(p, m);
}
/** his mate has the ball: he spreads the floor, then cuts when his man looks away */
export function spread(p, dt, L) {
  const h = ball.holder || ball.pass?.to; if (ball.pass?.to === p) { go(p, ball.pass.at.x - Math.sin(p.yaw) * .38, ball.pass.at.z - Math.cos(p.yaw) * .38, L.spd); return; } if (!h) return;
  if (p.cutT > 0) { p.cutT -= dt; if (go(p, p.cutX, RIM.z + 1.15, L.spd * 1.1) < .5) { p.cutT = 0; p.spot = null; } return; }
  if (!p.spot || now > p.spotT) { let best = -99; for (const s of SPOTS) { const x = s[0] - h.pos.x, z = s[1] - h.pos.z, v = Math.min(6, Math.hypot(x, z)) * .7 - Math.hypot(s[0] - p.pos.x, s[1] - p.pos.z) * .22 + rnd(0, 1.5) - (Math.abs(Math.atan2(s[0], s[1] - RIM.z) - Math.atan2(h.pos.x, h.pos.z - RIM.z)) < .5 ? 2.5 : 0); if (v > best) { best = v; p.spot = s; } } p.spotT = now + rnd(2.4, 4.6); }
  const d = go(p, p.spot[0], p.spot[1], L.spd * (h.clear ? .95 : .74)), f = p.foe, hr = flat(h.pos, RIM); if (d < 1.2 && !h.clear && hr > 3 && h.state === 'free' && Math.random() < dt * (flat(f.pos, p.pos) > 1.9 || flat(f.pos, RIM) > flat(p.pos, RIM) - .6 ? .8 : .22)) { p.cutT = 1.7; p.cutX = clamp(p.pos.x * .16, -.8, .8); }
}
/** his man does not have the ball: he stays between him and the rim, one eye on the ball, and closes the road when a mate is beaten */
export function help(p, dt, L) {
  const f = p.foe, h = ball.holder || ball.pass?.to; if (!h) return; const hf = h.foe, hr = Math.max(.1, flat(h.pos, RIM)), beat = hr < 5 && (hf.state === 'stumble' || hf.bit || flat(hf.pos, RIM) > hr + .35), dh = flat(p.pos, h.pos);
  if (beat && flat(p.pos, RIM) < hr + 1.4) { const k = clamp(.95 / hr, .12, .7); go(p, lerp(h.pos.x, RIM.x, k), lerp(h.pos.z, RIM.z, k), L.spd * 1.06); if (['layup', 'dunk', 'shoot'].includes(h.state) && dh < 2.1) { if (p.react === null) p.react = Math.random() < L.block * .8 ? rnd(.05, .28) : 9; p.react -= dt; if (p.react <= 0) { p.react = 9; jump(p); } } else p.react = null; return; }
  p.react = null; const k = damp(1 / L.react * .8, dt); p.lag.x = lerp(p.lag.x, f.pos.x, k); p.lag.z = lerp(p.lag.z, f.pos.z, k); const away = flat(f.pos, h.pos), s = f.cutT > 0 ? .16 : clamp(.13 + .045 * away, .2, .42), q = f.cutT > 0 ? .04 : .14; go(p, lerp(p.lag.x, RIM.x, s) + (h.pos.x - p.lag.x) * q, lerp(p.lag.z, RIM.z, s) + (h.pos.z - p.lag.z) * q, L.spd * 1.02);
}
/** a loose ball: the closer of the two goes for it, the other one keeps his man away */
export const chase = p => { const m = mateOf(p); return !m || !m.active || ball.shot && !ball.shot.done || flat(p.pos, ball.p) < flat(m.pos, ball.p) + (m === hero ? 1.6 : 0); };
export function box(p, L) { const f = p.foe; go(p, lerp(f.pos.x, RIM.x, .28), lerp(f.pos.z, RIM.z, .28), L.spd); }
void dunk; void pathAt;
