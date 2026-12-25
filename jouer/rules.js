// How hard the game is, all in one place: numbers in, numbers out. No drawing, no state.
import { clamp } from './util.js';
const ramp = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

// the computer, by level. spd: running speed, react: how late it follows, block: chance to jump at a shot, steal: reaches per second,
// aim: error of its own shots, mv: dribble moves, win: size of the player's green zone, ank: chance to make it fall, foot: how much a move slows it, soft: how much its hand bothers, lead: how far ahead it reads a run
export const LEVELS = [
  { spd: 3.75, react: .34, block: .34, steal: .10, aim: .095, mv: .18, win: 1.42, ank: .56, foot: .50, soft: .78, lead: .04 },
  { spd: 4.15, react: .20, block: .58, steal: .20, aim: .066, mv: .42, win: 1.10, ank: .34, foot: .66, soft: 1, lead: .16 },
  { spd: 4.60, react: .10, block: .80, steal: .34, aim: .042, mv: .72, win: .92, ank: .24, foot: .80, soft: 1.08, lead: .26 },
];
export const CLOCK = 14;                                         // seconds to shoot

// how much a defender bothers the shooter: 0 alone, 1 smothered. d: distance, front: 1 between the player and the rim, -1 behind, up: he is jumping
export function pressure(d, front, up, face = 0) { return clamp(1 - (d - .72 - (up ? .50 : 0) - face) / 1.15, 0, 1) * (.50 + .50 * ramp(-.5, .45, front)); }

// ---- jump shots
export const comfort = tr => clamp(7.75 + 1.9 * (tr.tre - 1) + .22 * tr.range, 6.7, 9.3);   // farther than that it is a prayer
const past = (tr, d) => Math.max(0, d - comfort(tr));
// half the green zone, in seconds, before anybody bothers the shot
export function zone(tr, { d, three, fade, speed = 0, energy = 1, k = 1 }) {
  return (three ? .043 : .051) * (three ? tr.tre : tr.mid) * clamp(1.10 - .014 * d, .9, 1.1) / (1 + .85 * past(tr, d)) * (fade ? tr.fade : 1) * (1 - .10 * clamp(speed - 2.4, 0, 2.6)) * (.70 + .30 * clamp(energy / .45, 0, 1)) * k;
}
export const squeeze = c => 1 - .69 * c;                         // what is left of it with a hand up
// chance that a shot let go in the green goes in: sure when open and in range, never sure against a chest or from midcourt
export const clean_ = (tr, d, c) => { const o = past(tr, d); return Math.exp(-Math.pow(o / 1.55, 1.25)) * (1 - .62 * ramp(.42, 1, c)); };
// and when the timing is a little off, or clearly off. a: error over the half zone
export const loose = (tr, d, c, three, a) => (a < 2.3 ? (three ? .34 : .42) * (1 - .35 * (a - 1) / 1.3) : a < 5 ? .10 : .02) * (1 - .82 * c) * Math.exp(-past(tr, d) / .9);

// ---- near the rim
export const layin = (k, tr, c, help) => clamp(k * tr.lay * (1 - .92 * clamp(c - help - tr.acro, 0, 1)), .04, .98);
// a dunk met at the rim. up: the defender is in the air, set: standing right there
export const denied = (front, near, up, tr, ftr) => near > (up ? 1.75 : .95) ? 0 : clamp((up ? .62 : .10) * (.35 + .65 * ramp(-.35, .4, front)) * tr.poster * (1 + 3 * ftr.block), 0, .9);
// the same with the defender planted in the way and the timing missed. off: error over the half zone
export const traffic = (near, up, bot, off, tr, ftr) => near > 2.1 ? .06 : clamp((up ? .84 : bot ? .60 : .26) * (off < 2.2 ? .80 : 1.1) * (.55 + .45 * tr.poster) * (1 + 2 * ftr.block), 0, .92);
// dunking over somebody: half the green zone in seconds, and how often the computer pulls it off
export const POSTER = { zone: .020, bot: [.02, .05, .10] };
// throwing the ball to oneself and missing the catch
export const fumble = (d, c, tr) => clamp(.05 + .045 * Math.max(0, d - 4.5) + .38 * c - .05 * (tr.leap || 0), .02, .7);

// ---- on the ball
export const reach = (bot, level, busy, still, tr, h) => (bot ? .26 + .11 * level : .25) * (busy ? .45 : still > .8 ? 1.7 : 1) * tr.steal * h.hold;
export const ankles = (m, combo, fresh, k, tr, ftr, off) => Math.min(.62, m * (.75 + .16 * Math.min(4, combo - 1)) * (fresh ? 1 : .35) * k * tr.ank * ftr.feet + (off ? .16 : 0));

// ---- legs: 1 fresh, 0 empty. Running and moves cost, standing gives back
export const TIRE = { sprint: .058, move: .045, jump: .06, shot: .035, dunk: .07, steal: .05 }, REST = { still: .11, walk: .05, dead: .16 };
export const legs = e => .90 + .10 * clamp(e / .30, 0, 1);       // running speed left when tired
