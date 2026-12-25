// The player's build: position, body, twelve ratings bought with the same budget for everybody, badges, and what all of it does on the court.
import { clamp } from './util.js';

export const POS = [
  { id: 'pg', n: 'Meneur', h: [175, 196], d: 188 }, { id: 'sg', n: 'Arrière', h: [183, 203], d: 194 }, { id: 'sf', n: 'Ailier', h: [191, 208], d: 198 }, { id: 'pf', n: 'Ailier fort', h: [198, 213], d: 206 }, { id: 'c', n: 'Pivot', h: [203, 221], d: 212 },
];
export const ATTR = [                                            // id, label, group, what it changes
  ['lay', 'Layup', 'Finition', 'Tes layups rentrent mieux.'], ['dnk', 'Dunk', 'Finition', 'Tu dunkes de plus loin, et dès 50.'], ['mid', 'Mi-distance', 'Tir', 'Agrandit ta zone verte à l’intérieur de la ligne.'], ['tre', 'Trois points', 'Tir', 'Agrandit ta zone verte derrière la ligne.'],
  ['hdl', 'Dribble', 'Création', 'Casse plus de chevilles et protège le ballon.'], ['spd', 'Vitesse', 'Création', 'Tu cours plus vite.'], ['per', 'Défense', 'Défense', 'Gêne plus les tireurs, tombe moins sur les dribbles.'], ['stl', 'Interception', 'Défense', 'Tu voles plus souvent le ballon.'],
  ['blk', 'Contre', 'Raquette', 'Tu contres de plus loin.'], ['reb', 'Rebond', 'Raquette', 'Tu attrapes les ballons de plus loin.'], ['str', 'Force', 'Raquette', 'Tu tiens le contact.'], ['vrt', 'Détente', 'Raquette', 'Tu sautes plus haut : dunks, contres, rebonds.'],
];
export const KEYS = ATTR.map(a => a[0]), GROUPS = ['Finition', 'Tir', 'Création', 'Défense', 'Raquette'];
//              base  height  weight  arms
const CAP = { lay: [94, -4, -2, 2], dnk: [88, 10, 0, 5], mid: [92, -7, 0, -6], tre: [92, -12, -1, -7], hdl: [90, -16, -4, -3], spd: [88, -10, -9, 0], per: [91, -8, -3, 6], stl: [88, -9, -2, 9], blk: [76, 18, 1, 9], reb: [80, 15, 5, 6], str: [78, 12, 16, 0], vrt: [89, -5, -6, 0] };
export const LOW = 25, BUDGET = 630;
export const kgOf = h => [Math.round(68 + (h - 175) * .95), Math.round(96 + (h - 175))], wsOf = h => [h - 2, h + 18];
const body = b => { const [a, z] = kgOf(b.h); return [(b.h - 198) / 23, (b.kg - (a + z) / 2) / ((z - a) / 2), (b.ws - b.h - 8) / 10]; };
export function capOf(b, k) { const [H, W, S] = body(b), c = CAP[k]; return clamp(Math.round(c[0] + c[1] * H + c[2] * W + c[3] * S), 45, 99); }
// the higher a rating already is, the more the next point costs
const COST = [0]; for (let v = LOW + 1; v < 100; v++) COST.push(COST.at(-1) + (v <= 70 ? 1 : v <= 80 ? 1.5 : v <= 90 ? 2.2 : 3.5));
const cost = v => COST[v - LOW]; export const spent = b => KEYS.reduce((s, k) => s + cost(b.a[k]), 0), left = b => Math.max(0, BUDGET - spent(b));
// highest value the budget and the body still allow
export function room(b, k) { const m = left(b) + cost(b.a[k]) + 1e-6; let v = capOf(b, k); while (v > LOW && cost(v) > m) v--; return v; }
const full = b => KEYS.every(k => room(b, k) <= b.a[k]);
export const note = b => full(b) ? 99 : Math.min(98, Math.floor(60 + 39 * spent(b) / BUDGET));
// spend the whole budget along a wish list
export function fit(b, want) {
  let lo = -80, hi = 80; const at = t => { for (const k of KEYS) b.a[k] = clamp(Math.round(want[k] + t), LOW, capOf(b, k)); return b; }; for (let i = 0; i < 22; i++) { const m = (lo + hi) / 2; if (spent(at(m)) > BUDGET) hi = m; else lo = m; } at(lo); for (let n = 0, go = true; go && n < 40; n++) { go = false; for (const k of [...KEYS].sort((p, q) => want[q] - want[p])) if (room(b, k) > b.a[k]) { b.a[k]++; go = true; } } return b;
}
const W = (...v) => Object.fromEntries(KEYS.map((k, i) => [k, v[i]])), model = (n, txt, p, h, kg, ws, w) => ({ n, txt, b: fit({ p, h, kg, ws, a: {} }, w) });
//                                                                                                             lay dnk mid tre hdl spd per stl blk reb str vrt
export const MODELS = [
  model('Joueur complet', 'Bon partout, sans point faible.', 'sf', 198, 104, 206, W(75, 75, 75, 75, 75, 75, 75, 75, 75, 75, 75, 75)),
  model('Sniper', 'Énorme zone verte de loin.', 'pg', 188, 83, 192, W(70, 40, 91, 99, 86, 84, 68, 66, 35, 42, 46, 60)),
  model('Casseur de chevilles', 'Petit, rapide, des dribbles qui font tomber.', 'pg', 183, 78, 189, W(92, 44, 74, 76, 99, 96, 66, 72, 34, 38, 40, 68)),
  model('Slasher volant', 'Fonce au panier et dunke de très loin.', 'sg', 196, 92, 206, W(93, 96, 62, 56, 82, 90, 66, 62, 52, 52, 62, 97)),
  model('Deux côtés', 'Tire à trois points et défend dur.', 'sf', 201, 103, 215, W(68, 68, 74, 88, 66, 76, 95, 88, 66, 62, 66, 66)),
  model('Verrou', 'Vole le ballon et étouffe le porteur.', 'sg', 194, 96, 210, W(70, 62, 62, 66, 66, 88, 99, 98, 68, 56, 68, 76)),
  model('Grand qui tire', 'Un intérieur dangereux à trois points.', 'pf', 208, 108, 214, W(66, 74, 86, 90, 46, 54, 62, 48, 82, 84, 74, 60)),
  model('Mur de la raquette', 'Contre tout et prend tous les rebonds.', 'c', 216, 126, 230, W(72, 92, 46, 30, 32, 52, 60, 46, 98, 98, 96, 80)),
];
export const copy = b => ({ ...b, a: { ...b.a } }), START = MODELS[0].b;
const int = (v, a, b, d) => typeof v === 'number' && isFinite(v) ? clamp(Math.round(v), a, b) : d;
export function tidyBuild(o) {                                 // storage and other players are both untrusted: a build that costs too much is cut down
  if (Array.isArray(o)) o = { p: POS[o[0]]?.id, h: o[1], kg: o[2], ws: o[3], a: Object.fromEntries(KEYS.map((k, i) => [k, o[4 + i]])) }; const P = POS.find(q => q.id === o?.p); if (!P || !o.a || typeof o.a !== 'object') return copy(START);
  const b = { p: P.id, h: int(o.h, ...P.h, P.d) }; b.kg = int(o.kg, ...kgOf(b.h), Math.round((kgOf(b.h)[0] + kgOf(b.h)[1]) / 2)); b.ws = int(o.ws, ...wsOf(b.h), b.h + 8); b.a = {}; for (const k of KEYS) b.a[k] = int(o.a[k], LOW, capOf(b, k), LOW); if (typeof o.n === 'string') b.n = o.n.replace(/[^\p{L}\p{N} ._'’-]/gu, '').slice(0, 16);
  return spent(b) > BUDGET + .01 ? fit(b, { ...b.a }) : b;
}
export const pack = b => [POS.findIndex(q => q.id === b.p), b.h, b.kg, b.ws, ...KEYS.map(k => b.a[k])];

// ------------------------------------------------------------------ badges: real effects, five levels
export const TIERS = ['', 'Bronze', 'Argent', 'Or', 'Hall of Fame', 'Légende']; const STEP = [70, 80, 88, 94, 98];
export const BADGES = [
  ['sniper', 'Sniper', ['tre'], 'Une main devant toi gêne moins tes trois points.'], ['range', 'Portée sans limite', ['tre', 'mid'], 'Ta zone verte rétrécit moins de loin.'], ['fade', 'Roi du fadeaway', ['mid'], 'Ton fadeaway garde sa zone verte.'],
  ['poster', 'Poster', ['dnk'], 'Zone verte plus grande pour les posters, et moins de contres.'], ['rise', 'Décollage', ['vrt', 'dnk'], 'Tu dunkes d’encore plus loin.'], ['acro', 'Acrobate', ['lay'], 'Tes layups passent mieux au-dessus d’une main.'],
  ['ankle', 'Casseur de chevilles', ['hdl'], 'Tes dribbles font tomber plus souvent.'], ['chain', 'Combos sans fin', ['hdl', 'spd'], 'Tes moves s’enchaînent plus vite.'], ['first', 'Premier pas', ['spd'], 'Tu accélères plus fort après un move.'], ['glue', 'Ballon collé', ['hdl', 'str'], 'On te vole moins le ballon.'],
  ['glove', 'Main de fer', ['stl'], 'Tu voles encore plus souvent.'], ['face', 'Main dans la face', ['per'], 'Tu réduis plus la zone verte des autres.'], ['rimp', 'Gardien du panier', ['blk'], 'Tu contres d’encore plus loin.'], ['board', 'Roi du rebond', ['reb'], 'Tu attrapes le ballon d’encore plus loin.'], ['rock', 'Roc', ['str'], 'On ne te bouge pas au contact.'],
];
// a badge that needs two ratings asks a little less of the second one
export const tier = (b, id) => { const q = BADGES.find(x => x[0] === id)[2], v = Math.min(b.a[q[0]], ...(q[1] ? [b.a[q[1]] + 10] : [])); return STEP.filter(s => v >= s).length; };
export const nextTier = (b, id) => { const t = tier(b, id); return t < 5 ? STEP[t] : null; };

// ------------------------------------------------------------------ what the engine reads
export function traits(b) {
  const f = k => (b.a[k] - 75) / 24, t = id => tier(b, id), H = (b.h - 198) / 23, S = (b.ws - b.h - 8) / 10, [lo, hi] = kgOf(b.h), m = (b.kg - (lo + hi) / 2) / ((hi - lo) / 2), win = v => clamp(1 + .42 * f(v), .3, 1.45);
  return {
    k: b.h / 198, arm: clamp(1 + (b.ws - b.h - 8) / 100 / 1.08 * .9, .92, 1.1), fat: (m + .1) * (m > 0 ? .014 : .009) + H * .002,
    spd: 1 + .10 * f('spd'), mid: win('mid'), tre: win('tre'), range: t('range'), fade: .88 + .024 * t('fade'), calm: 1 - .09 * t('sniper'), lay: 1 + .07 * f('lay'), acro: .06 * t('acro'),
    dunk: b.a.dnk < 50 ? 0 : clamp(4.1 + .42 * f('dnk') + .36 * f('vrt') + .07 * t('rise') + .12 * H, 2.4, 4.8), poster: 1 - .15 * t('poster') - .12 * f('dnk'), slam: clamp(1 + .34 * f('dnk') + .07 * t('poster'), .5, 1.6), ank: clamp(1 + .40 * f('hdl'), .3, 1.4) * (1 + .06 * t('ankle')), feet: clamp(1 - .28 * f('per'), .6, 1.5), move: 1 + .022 * t('chain'), burst: 1.2 + .03 * t('first') + .04 * f('spd'),
    hold: clamp(1 - .30 * f('hdl'), .6, 1.6) * (1 - .08 * t('glue')), steal: clamp(1 + .42 * f('stl'), .25, 1.42) * (1 + .05 * t('glove')) * (1 + .10 * S), grab: .10 * S, face: .10 * f('per') + .035 * t('face') + .06 * S + .06 * H, block: .06 * f('blk') + .022 * t('rimp') + .03 * S, leap: .10 * f('vrt') + .04 * f('blk'), reb: .09 * f('reb') + .035 * t('board') + .03 * S, high: .16 * f('reb') * .6 + .10 * f('vrt') + .10 * H, mass: clamp(1 + .30 * f('str') + .06 * t('rock') + .12 * m, .4, 1.8),
  };
}

// ------------------------------------------------------------------ a name for it
const KIND = { Tir: { Finition: 'Scoreur trois niveaux', Création: 'Sniper créateur', Défense: 'Sniper et défenseur', Raquette: 'Grand qui tire' }, Finition: { Tir: 'Slasher adroit', Création: 'Slasher insaisissable', Défense: 'Slasher deux côtés', Raquette: 'Dunkeur de raquette' }, Création: { Tir: 'Créateur de tirs', Finition: 'Casseur de chevilles', Défense: 'Meneur deux côtés', Raquette: 'Grand dribbleur' }, Défense: { Tir: 'Verrou adroit', Finition: 'Verrou athlétique', Création: 'Voleur de ballons', Raquette: 'Défenseur total' }, Raquette: { Tir: 'Intérieur moderne', Finition: 'Intérieur dominant', Création: 'Intérieur mobile', Défense: 'Protecteur du cercle' } };
export function nameOf(b) { const M = MODELS.find(m => m.b.h === b.h && KEYS.every(k => m.b.a[k] === b.a[k])); if (M) return M.n; const g = GROUPS.map(n => { const v = ATTR.filter(a => a[2] === n).map(a => b.a[a[0]]).sort((p, q) => q - p); return [n, v[0] * .8 + v[1] * .2]; }).sort((p, q) => q[1] - p[1]); return g[0][1] - g[4][1] < 7 ? 'Joueur complet' : KIND[g[0][0]][g[1][0]]; }
