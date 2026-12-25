// The match camera: seven ready views, and every setting one can change on top of them.
import { clamp, lerp, damp, RIM, V, flat } from './util.js';
export const VIEWS = [
  { id: 'tv', n: 'Télé', t: 'La vue de base, depuis le bout du terrain' },
  { id: 'dos', n: 'Derrière', t: 'Dans le dos du joueur qui a le ballon, tournée vers le panier' },
  { id: 'near', n: 'Épaule', t: 'Tout près, par-dessus l’épaule' },
  { id: 'cote', n: 'De côté', t: 'Comme un match à la télé, le panier à droite' },
  { id: 'haut', n: 'Tribune', t: 'De haut et de loin, tout le terrain' },
  { id: 'sol', n: 'Ras du sol', t: 'Au niveau des chaussures' },
  { id: 'drone', n: 'Drone', t: 'Au-dessus de l’action' },
];
// name, key, smallest, largest, step, what the two ends mean
export const SLIDES = [
  ['Zoom', 'zoom', -10, 10, 1], ['Hauteur', 'high', -10, 10, 1], ['Angle', 'turn', -180, 180, 5], ['Inclinaison', 'tilt', -10, 10, 1], ['Décalage', 'side', -10, 10, 1], ['Champ de vision', 'fov', -10, 10, 1], ['Vitesse de suivi', 'speed', -10, 10, 1], ['Secousses', 'shake', 0, 10, 1],
];
export const FLIPS = [['dunk', 'Caméra spéciale pendant les dunks'], ['rep', 'Ralentis'], ['close', 'Gros plan quand un joueur marque'], ['blur', 'Flou d’arrière-plan']];
const BASE = { v: 'tv', zoom: 0, high: 0, turn: 0, tilt: 0, side: 0, fov: 0, speed: 0, shake: 10, dunk: 1, rep: 1, close: 1, blur: 1 };
export function tidyCam(o) { const c = { ...BASE }; if (!o || typeof o !== 'object') return c; if (VIEWS.some(v => v.id === o.v)) c.v = o.v; for (const [, k, a, b] of SLIDES) if (typeof o[k] === 'number' && isFinite(o[k])) c[k] = clamp(Math.round(o[k]), a, b); for (const [k] of FLIPS) if (o[k] === 0) c[k] = 0; return c; }
export const C = tidyCam(); export const setCam = o => Object.assign(C, tidyCam(o));
export const isPlain = c => Object.keys(BASE).every(k => c[k] === BASE[k]);

const f = V(), S = { a: 0, d: 0 };
/** Where the eye goes and what it looks at. q = { p: my player, h: holder or ball, tall, mine }. Fills E and K, returns { fov, sp, yaw } ; yaw = which way "up" on the stick is */
export function place(E, K, q) {
  const { p, h, tall } = q; let x = lerp(p.x, h.x, .38), z = lerp(p.z, h.z, .38), fov = tall ? 50 : 35, sp = 3.6, yaw = 0;
  if (C.v === 'dos' || C.v === 'near') {
    const near = C.v === 'near', w = q.mine ? .12 : .55; f.set(lerp(p.x, h.x, q.mine ? .12 : near ? .8 : w), 0, lerp(p.z, h.z, q.mine ? .12 : near ? .8 : w)); const r = Math.hypot(f.x, f.z - RIM.z), a = Math.atan2(f.x, f.z - RIM.z), k = clamp((r - .9) / 2.6, 0, 1); yaw = clamp(a, -1.45, 1.45) * k; const s = Math.sin(yaw), c = Math.cos(yaw), d = near ? (q.mine ? (tall ? 3.9 : 3.0) : 4.0) : tall ? 6.4 : 5.2, sh = near ? .5 : 0;
    E.set(f.x + s * d + c * sh, near ? 1.95 : tall ? 3.3 : 2.55, f.z + c * d - s * sh); K.set(f.x - s * 2.6 + c * sh, near ? 1.5 : 1.45, f.z - c * 2.6 - s * sh); fov = tall ? (near ? 62 : 56) : near ? 50 : 44; sp = near ? 5 : 4.4;
  } else if (C.v === 'cote') { yaw = Math.PI / 2; E.set(tall ? 11.6 : 11.6, tall ? 5.6 : 4.0, lerp(z, -1.2, tall ? .15 : .45)); K.set(x * (tall ? .7 : .45), tall ? 1.0 : 1.45, lerp(z, RIM.z, tall ? .16 : .40)); fov = tall ? 60 : 40; sp = 3.2; }
  else if (C.v === 'haut') { E.set(x * .45, tall ? 9.8 : 8.2, clamp(z + 10.6, 8, 15.5)); K.set(x * .55, .5, lerp(z, -1.4, .5) - 1.0); fov = tall ? 56 : 38; sp = 2.8; }
  else if (C.v === 'sol') { E.set(x * .8 + (x > 0 ? -.9 : .9), .5, z + 5.0); K.set(x * .85, 1.35, z - 2.2); fov = tall ? 60 : 46; sp = 4.4; }
  else if (C.v === 'drone') { E.set(x * .75, tall ? 13.5 : 10.8, lerp(z, -1.5, .4) + 3.1); K.set(x * .75, 0, lerp(z, -1.5, .4) - .7); fov = tall ? 58 : 46; sp = 3; }
  else if (tall) { E.set(x * .90 + .25, 5.3, clamp(z + 9.0, 4, 14.8)); K.set(x * .88, .75, z - 1.5); } else { E.set(x * .60 + .8, 3.75, clamp(z + 8.3, 3.2, 14.5)); K.set(x * .52 + .2, 1.52, z - 2.5); }
  if (q.air) K.y += clamp((h.y - 2.4) * .22, 0, .7);
  // the settings, on top of any view
  const t = C.turn * Math.PI / 180, s = Math.sin(t), c = Math.cos(t), g = 2 ** (-C.zoom / 10 * 1.15); let dx = (E.x - K.x) * g, dz = (E.z - K.z) * g, dy = (E.y - K.y) * (g > 1 ? 1 + (g - 1) * .8 : g); [dx, dz] = [dx * c + dz * s, -dx * s + dz * c]; const l = Math.hypot(dx, dz) || 1, o = C.side * .24, y = K.y; K.y += C.tilt * .24;
  E.set(K.x + dx + dz / l * o, C.high >= 0 ? y + dy + C.high * .62 : lerp(y + dy, .32, -C.high / 10), K.z + dz - dx / l * o); K.x += dz / l * o; K.z -= dx / l * o; yaw += t;
  fov = clamp(fov * 1.6 ** (C.fov / 10), 14, 96); sp *= 2.6 ** (C.speed / 10); return { fov, sp, yaw };
}
/** keeps the eye inside the court's walls. box = [half width, back wall, front, ceiling] */
export function inside(E, box) { E.x = clamp(E.x, -box[0], box[0]); E.z = clamp(E.z, box[1], box[2]); E.y = clamp(E.y, .28, box[3]); }
/** the stick follows the picture, not the court */
export const steer = { a: 0, to(a, k) { let d = a - this.a; d -= Math.round(d / 6.283185) * 6.283185; this.a += d * k; if (Math.abs(this.a) < 1e-4) this.a = 0; }, turn(o, x, z) { const s = Math.sin(this.a), c = Math.cos(this.a); o.x = x * c + z * s; o.z = -x * s + z * c; return o; } };
