// Everything a player can wear: ids, French labels, prices, colours, ready-made opponents, fabric patterns.
import { clamp, pick, rnd } from './util.js';

const L = (id, n, p = 0) => ({ id, n, p });                    // id, French label, price in coins (0 = free)
export const CAT = {
  hair: [L('none', 'Crâne rasé'), L('rows', 'Nattes collées'), L('buzz', 'Rasé court'), L('fade', 'Dégradé'), L('waves', 'Waves 360'), L('afro', 'Afro'), L('bigafro', 'Afro géante'), L('hightop', 'High top'), L('twists', 'Twists'), L('dreads', 'Dreads'), L('dreadknot', 'Dreads attachées'), L('boxbraids', 'Tresses perlées'), L('mohawk', 'Crête'), L('curls', 'Boucles'), L('spikes', 'Pics'), L('swoop', 'Mèche'), L('long', 'Cheveux longs'), L('bun', 'Chignon'), L('ponytail', 'Queue-de-cheval'), L('puffs', 'Couettes afro')],
  hat: [L('none', 'Rien'), L('headband', 'Bandeau'), L('bandana', 'Bandana'), L('cap', 'Casquette'), L('capback', 'Casquette arrière'), L('beanie', 'Bonnet'), L('durag', 'Durag'), L('bucket', 'Bob'), L('phones', 'Casque audio'), L('crown', 'Couronne', 1500)],
  eyes: [L('dot', 'Visage 1'), L('cool', 'Visage 2'), L('toon', 'Visage 3'), L('fierce', 'Visage 4'), L('happy', 'Visage 5')],
  brow: [L('none', 'Sans'), L('fine', 'Fins'), L('thick', 'Épais'), L('angry', 'Froncés')],
  mouth: [L('none', 'Neutre'), L('smile', 'Sourire'), L('smirk', 'Sourire en coin'), L('line', 'Sérieux'), L('grin', 'Grand sourire'), L('grillz', 'Grillz en or', 400)],
  beard: [L('none', 'Sans'), L('stub', 'Barbe de 3 jours'), L('mous', 'Moustache'), L('goat', 'Bouc'), L('chin', 'Collier'), L('full', 'Barbe pleine')],
  eyew: [L('none', 'Rien'), L('shades', 'Lunettes noires'), L('round', 'Rondes dorées'), L('clear', 'Lunettes de vue'), L('goggles', 'Lunettes de sport'), L('mask', 'Masque de protection')],
  ear: [L('none', 'Rien'), L('studs', 'Clous dorés'), L('rings', 'Anneaux')],
  top: [L('jersey', 'Maillot'), L('jerseyT', 'Maillot et t-shirt'), L('tank', 'Débardeur'), L('tee', 'T-shirt'), L('long', 'Manches longues'), L('hoodie', 'Hoodie'), L('hoodieNS', 'Hoodie sans manches'), L('varsity', 'Veste varsity'), L('track', 'Veste de survêt'), L('puffer', 'Doudoune'), L('vest', 'Doudoune sans manches')],
  bot: [L('slit', 'Short fendu'), L('retro', 'Short rétro'), L('long', 'Short long'), L('jogger', 'Jogging'), L('cargo', 'Cargo')],
  shoe: [L('high', 'Montantes'), L('low', 'Basses'), L('runner', 'Running'), L('boot', 'Boots'), L('slide', 'Claquettes')],
  sock: [L('none', 'Sans'), L('low', 'Basses'), L('crew', 'Mi-hautes'), L('high', 'Hautes')],
  neck: [L('none', 'Rien'), L('chain', 'Chaîne à médaille'), L('star', 'Chaîne étoile', 500), L('thick', 'Grosse chaîne', 800)],
  arm: [L('none', 'Rien'), L('sleeve', 'Manchon long'), L('half', 'Manchon court'), L('wrist', 'Poignet'), L('elbow', 'Coudière')],
  knee: [L('none', 'Rien'), L('one', 'Genou gauche'), L('two', 'Les deux')],
  pat: [L('uni', 'Uni'), L('stripes', 'Rayures'), L('hoops', 'Bandes'), L('diag', 'Diagonales'), L('half', 'Bicolore'), L('grad', 'Dégradé'), L('chevron', 'Chevron'), L('check', 'Damier'), L('dots', 'Pois'), L('camo', 'Camouflage'), L('stars', 'Étoiles'), L('bolts', 'Éclairs'), L('splat', 'Peinture'), L('tie', 'Tie-dye'), L('flames', 'Flammes', 400), L('galaxy', 'Galaxie', 600)],
  skin: [L('custom', 'Mon perso'), L('santa', 'Père Noël', 2500), L('mummy', 'Momie', 2000), L('mascot', 'Mascotte taureau', 3000), L('frost', 'Taureau de glace', 3500), L('pharaoh', 'Momie dorée', 4000), L('shadow', 'Momie des ombres', 4500)],
  ball: [L('crown', 'Couronne'), L('xmas', 'Boule de Noël', 500), L('green', 'Feu vert', 900), L('night', 'Nuit et or', 300), L('ice', 'Glace', 300), L('flame', 'Braise', 400), L('galaxy', 'Galaxie', 700), L('gold', 'Tout en or', 1000)],
  dunk: [L('Dunk', 'Dunk à une main'), L('DunkTwo', 'Dunk à deux mains'), L('Tomahawk', 'Tomahawk', 600), L('DoublePump', 'Double pump', 800), L('Windmill', 'Windmill', 1000), L('Reverse', 'Reverse', 1200), L('Spin360', '360', 1500), L('Cradle', 'Rock the cradle', 1800), L('Glide', 'Envol', 2000), L('WindTwo', 'Windmill à deux mains', 2200), L('EastBay', 'Entre les jambes', 2500), L('Spin360W', '360 windmill', 3000)],
  trail: [L('classic', 'Verte classique'), L('aid', 'Ma couleur'), L('smoke', 'Fumée', 400), L('fire', 'Feu', 500), L('ice', 'Glace', 500), L('pixel', 'Pixels', 600), L('heart', 'Cœurs', 600), L('rainbow', 'Arc-en-ciel', 700), L('neon', 'Double néon', 800), L('bolt', 'Éclair', 900), L('star', 'Étoiles filantes', 900), L('gold', 'Pluie d’or', 1200), L('galaxy', 'Galaxie', 1500)],
  pz: [L('front', 'Poitrine'), L('big', 'Grand devant'), L('back', 'Dos'), L('both', 'Devant et dos'), L('all', 'Partout')],
  aidk: [L('ring', 'Anneau'), L('arrow', 'Flèche'), L('both', 'Anneau et flèche'), L('star', 'Étoile')],
};
export const item = (cat, id) => CAT[cat].find(o => o.id === id);
export const TONES = ['#ffe0c4', '#f6c79b', '#f0ac6b', '#d98f56', '#b9713f', '#9a5f3c', '#7b4a2e', '#5a3421', '#3f2417', '#8fd18a', '#8fb8ff', '#c79bff'];
export const HAIRS = ['#1a1411', '#2b211c', '#4a2f20', '#7a4a26', '#b0702f', '#e2b04e', '#f4e2a6', '#c9c9cf', '#ffffff', '#c62b2b', '#ff6db0', '#8a3ff0', '#2f7bff', '#18b7a6', '#3fc54a', '#ff8a1f'];
export const COLS = ['#131313', '#3b3b44', '#8b8d98', '#f7f3f2', '#7a0f1e', '#c8102e', '#ff4d3d', '#ff8a1f', '#ffc52e', '#f3e29b', '#1f7a3a', '#46d160', '#a6f04a', '#0f8f8c', '#35d0e6', '#8fd6fb', '#1b4fd1', '#12235e', '#5b2bc4', '#b07cff', '#ff5fae', '#ffc2dc', '#6b3f22', '#c49a6c'];
const B = { skin: 'custom', tone: '#7b4a2e', hair: 'rows', h1: '#2b211c', h2: '#2b211c', eyes: 'dot', iris: '#4a2a14', brow: 'thick', mouth: 'none', beard: 'stub', hat: 'none', k1: '#c8102e', k2: '#f7f3f2', eyew: 'none', ear: 'none', top: 'jersey', tp: 'uni', t1: '#131313', t2: '#f7f3f2', t3: '#c8102e', name: 'HOOPS', num: '23', bot: 'slit', bp: 'uni', b1: '#131313', b2: '#f7f3f2', b3: '#c8102e', shoe: 'high', s1: '#141414', s2: '#f6f6f6', s3: '#f6f6f6', sock: 'crew', sc: '#f7f3f2', armR: 'none', armL: 'sleeve', knee: 'none', ac: '#151515', neck: 'none', aid: '#ffc52e', aidk: 'both', ball: 'crown', dunk: 'Dunk', trail: 'classic', pic: '', pz: 'front', ps: 100, px: 0, py: 0, pt: 'on' };
export const PICS = new Map();                                 // pictures ready to print, by id
export const BASE = Object.freeze(B);
const KIND = { tp: 'pat', bp: 'pat', armR: 'arm', armL: 'arm' }, HEX = /^#[0-9a-f]{6}$/i;
export function clean(o) {                                    // storage and other players are both untrusted
  const r = { ...B }; if (!o || typeof o !== 'object') return r;
  for (const [k, a, z] of [['ps', 40, 170], ['px', -60, 60], ['py', -60, 60]]) if (Number.isFinite(o[k])) r[k] = clamp(Math.round(o[k]), a, z); if (typeof o.pic === 'string' && /^[a-z2-9]{10}$/.test(o.pic)) r.pic = o.pic; if (o.pt === 'off') r.pt = 'off';
  for (const k in B) { const v = o[k]; if (typeof v !== 'string' || k === 'pic' || k === 'pt') continue; if (k === 'name') r.name = v.toUpperCase().replace(/[^A-Z0-9 .'-]/g, '').slice(0, 9); else if (k === 'num') r.num = v.replace(/\D/g, '').slice(0, 2); else if (HEX.test(B[k])) { if (HEX.test(v)) r[k] = v.toLowerCase(); } else if (CAT[KIND[k] || k].some(i => i.id === v)) r[k] = v; } return r;
}
export const catOf = k => KIND[k] || k;
export function shuffle(free = () => true) {
  const f = c => pick(CAT[c].filter(i => !i.p || free(c, i.id))).id, c = () => pick(COLS), a = c(), b = pick(COLS.filter(x => x !== a)), d = pick(COLS.filter(x => x !== a && x !== b)), h = pick(HAIRS), some = (x, p) => Math.random() < p ? f(x) : 'none', s = pick(['#f6f6f6', '#141414', a, b]);
  return { tone: pick(TONES.slice(0, 9)), hair: f('hair'), h1: h, h2: Math.random() < .4 ? pick(HAIRS) : h, eyes: f('eyes'), iris: pick(['#5a3417', '#2f7bff', '#3f8f4a', '#8b8d98']), brow: f('brow'), mouth: f('mouth'), beard: some('beard', .4), hat: some('hat', .35), k1: a, k2: b, eyew: some('eyew', .3), ear: some('ear', .4), top: f('top'), tp: Math.random() < .5 ? 'uni' : f('pat'), t1: a, t2: b, t3: d, num: String(rnd(0, 99) | 0), bot: f('bot'), bp: Math.random() < .75 ? 'uni' : f('pat'), b1: Math.random() < .6 ? a : b, b2: b, b3: d, shoe: f('shoe'), s1: s, s2: d, s3: pick(['#f6f6f6', '#141414', b]), sock: f('sock'), sc: pick(['#f7f3f2', '#131313', b]), armR: some('arm', .4), armL: some('arm', .4), knee: some('knee', .3), ac: pick(['#151515', '#f7f3f2', d]), neck: some('neck', .35) };
}


// ------------------------------------------------------------------ fabric patterns
export const rgb = h => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)], hexs = a => '#' + a.map(v => Math.round(clamp(v, 0, 255)).toString(16).padStart(2, '0')).join('');
export const mix = (a, b, t) => { const p = rgb(a), q = rgb(b); return hexs(p.map((v, i) => v + (q[i] - v) * t)); };
export const lum = h => { const [r, g, b] = rgb(h); return (r * .3 + g * .59 + b * .11) / 255; };
let seed = 1; const rs = s => { seed = s; }, rr = (a = 0, b = 1) => { seed = (seed * 16807) % 2147483647; return a + seed / 2147483647 * (b - a); };
function poly(g, pts, col) { g.fillStyle = col; g.beginPath(); pts.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); g.closePath(); g.fill(); }
const starPts = (x, y, r, a = 0) => Array.from({ length: 10 }, (_, i) => { const q = i % 2 ? r * .45 : r, t = a + i * Math.PI / 5; return [x + Math.sin(t) * q, y - Math.cos(t) * q]; });
export function pattern(g, W, H, kind, [a, b, c], u = W / 24) {           // u = motif size in pixels
  g.fillStyle = a; g.fillRect(0, 0, W, H); g.save(); rs(7 + kind.length * 31);
  const P = {
    stripes() { g.fillStyle = b; for (let x = 0; x < W; x += u) g.fillRect(x, 0, u * .16, H); }, hoops() { for (let y = H * .16, i = 0; y < H; y += u * 2.1, i++) { g.fillStyle = i % 2 ? c : b; g.fillRect(0, y, W, u * .75); } },
    diag() { const n = Math.round(W / (u * 2.4)), s = W / n; for (let i = -Math.ceil(H / s) - 1; i <= n; i++) poly(g, [[i * s, H], [i * s + s * .42, H], [i * s + s * .42 + H, 0], [i * s + H, 0]], i % 2 ? c : b); },
    half() { g.fillStyle = b; g.fillRect(W * .25, 0, W * .5, H); g.fillStyle = c; g.fillRect(W * .25 - u * .12, 0, u * .24, H); g.fillRect(W * .75 - u * .12, 0, u * .24, H); }, grad() { const k = g.createLinearGradient(0, H * .15, 0, H * .92); k.addColorStop(0, a); k.addColorStop(1, b); g.fillStyle = k; g.fillRect(0, 0, W, H); },
    chevron() { const n = 6, s = W / n; for (const [o, col] of [[0, b], [u * .9, c]]) for (let i = -1; i <= n; i++) poly(g, [[i * s, H * .52 + o], [i * s + s / 2, H * .66 + o], [i * s + s, H * .52 + o], [i * s + s, H * .52 + o + u * .5], [i * s + s / 2, H * .66 + o + u * .5], [i * s, H * .52 + o + u * .5]], col); },
    check() { const n = Math.round(W / u), s = W / n; g.fillStyle = b; for (let y = 0, j = 0; y < H; y += s, j++) for (let i = j % 2; i < n; i += 2) g.fillRect(i * s, y, s, s); }, dots() { const n = Math.round(W / (u * 1.1)), s = W / n; for (let y = s / 2, j = 0; y < H; y += s * .87, j++) for (let i = 0; i < n; i++) { g.fillStyle = (i + j) % 3 ? b : c; g.beginPath(); g.arc((i + (j % 2) / 2 + .25) * s, y, s * .24, 0, 7); g.fill(); } },
    camo() { for (const col of [b, c, mix(a, '#000000', .35), b]) for (let i = 0; i < W * H / (u * u * 14); i++) { const x = rr(0, W), y = rr(0, H), pts = Array.from({ length: 9 }, (_, k) => { const t = k / 9 * 6.283, r = u * rr(.5, 1.7); return [x + Math.cos(t) * r * 1.5, y + Math.sin(t) * r * .7]; }); for (const o of [-W, 0, W]) blob(g, pts.map(([p, q]) => [p + o, q]), col); } },
    stars() { const n = Math.round(W / (u * 1.7)), s = W / n; for (let y = s * .4, j = 0; y < H; y += s * .8, j++) for (let i = 0; i < n; i++) poly(g, starPts((i + (j % 2) / 2 + .25) * s, y, s * .27, (i * 3 + j) % 5 * .2), (i + j * 2) % 4 ? b : c); },
    bolts() { const n = Math.round(W / (u * 2)), s = W / n; for (let y = s * .4, j = 0; y < H + s; y += s, j++) for (let i = 0; i < n; i++) { const x = (i + (j % 2) / 2) * s + s * .3, k = s * .42; poly(g, [[.3, -1], [-.45, .12], [-.02, .12], [-.3, 1], [.5, -.22], [.06, -.22]].map(([p, q]) => [x + p * k, y + q * k]), (i + j) % 3 ? b : c); } },
    splat() { for (let i = 0; i < W * H / (u * u * 7); i++) { const x = rr(0, W), y = rr(0, H), r = u * rr(.12, .75), col = i % 2 ? b : c; g.fillStyle = col; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); for (let k = 0; k < 6; k++) { const t = rr(0, 6.3), d = r * rr(1.1, 2.4); g.beginPath(); g.arc(x + Math.cos(t) * d, y + Math.sin(t) * d, r * rr(.08, .3), 0, 7); g.fill(); } } },
    tie() { for (const cx of [W * .75, W * .25]) for (let r = W * .34, i = 0; r > 4; r -= u * .62, i++) { const pts = Array.from({ length: 48 }, (_, k) => { const t = k / 48 * 6.283, q = r * (1 + .10 * Math.sin(t * 9 + i) + .05 * Math.sin(t * 17 - i * 2)); return [cx + Math.cos(t) * q * .8, H * .5 + Math.sin(t) * q]; }); g.globalAlpha = .85; blob(g, pts, [a, b, c, mix(b, c, .5)][i % 4]); } g.globalAlpha = 1; },
    flames() { for (const [h, col, k] of [[.62, b, 9], [.42, c, 11], [.22, mix(c, '#ffffff', .45), 13]]) { const s = W / k; g.fillStyle = col; g.beginPath(); g.moveTo(0, H); for (let i = 0; i < k; i++) { const t = H * (1 - h * rr(.62, 1.05)); g.lineTo(i * s, H * (1 - h * .34)); g.quadraticCurveTo((i + .1) * s, H * (1 - h * .7), (i + .62) * s, t); g.quadraticCurveTo((i + .55) * s, H * (1 - h * .55), (i + 1) * s, H * (1 - h * .34)); } g.lineTo(W, H); g.fill(); } },
    galaxy() { g.fillStyle = mix(a, '#0b0722', .75); g.fillRect(0, 0, W, H); for (let i = 0; i < 26; i++) { const x = rr(0, W), y = rr(0, H), r = u * rr(1.5, 5), k = g.createRadialGradient(x, y, 0, x, y, r); k.addColorStop(0, [b, c, a][i % 3] + 'aa'); k.addColorStop(1, [b, c, a][i % 3] + '00'); g.fillStyle = k; g.fillRect(x - r, y - r, r * 2, r * 2); } g.fillStyle = '#fff'; for (let i = 0; i < W * H / 1500; i++) { const r = rr(.6, 2.4); g.globalAlpha = rr(.4, 1); g.fillRect(rr(0, W), rr(0, H), r, r); } g.globalAlpha = 1; },
  }; P[kind]?.(); g.restore();
}
function blob(g, p, col) { g.fillStyle = col; g.beginPath(); const n = p.length, m = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; let s = m(p[n - 1], p[0]); g.moveTo(...s); for (let i = 0; i < n; i++) g.quadraticCurveTo(...p[i], ...m(p[i], p[(i + 1) % n])); g.fill(); }
export const swatch = (kind, cols) => { const c = document.createElement('canvas'); c.width = 96; c.height = 72; pattern(c.getContext('2d'), 96, 72, kind, cols, 15); return c; };
export function word(g, t, x, y, size, fill, edge, arch = 0, max = 1e9) {
  if (!t) return; g.save(); g.font = `${size}px Graduate, Rockwell, Georgia, serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round'; const w = [...t].map(c => g.measureText(c).width * .92 + size * .05), tot = w.reduce((a, b) => a + b, 0), sq = Math.min(1, max / tot);
  for (const pass of [0, 1]) { let q = -tot / 2; [...t].forEach((c, i) => { const k = t.length > 1 ? (q + w[i] / 2) / (tot / 2) : 0; g.save(); g.translate(x + (q + w[i] / 2) * sq, y + arch * k * k); g.rotate(k * arch / size * .5); g.scale(sq, 1 + .16 * Math.abs(k) * (arch ? 1 : 0)); if (pass) { g.fillStyle = fill; g.fillText(c, 0, 0); } else { g.strokeStyle = edge; g.lineWidth = size * .20; g.strokeText(c, 0, 0); } g.restore(); q += w[i]; }); }
  g.restore();
}
// ready-made opponents
const P = o => clean({ ...B, ...o });
export const BOTS = [
  ['Rico', P({ tone: '#9a5f3c', hair: 'afro', h1: '#1c1512', h2: '#1c1512', top: 'jersey', name: 'SHARKS', num: '8', t1: '#f4f5f7', t2: '#1b4fd1', t3: '#1b4fd1', b1: '#1b4fd1', b2: '#ffc21a', b3: '#f4f5f7', s1: '#1b4fd1', s2: '#f6f6f6', armL: 'none', armR: 'sleeve', ac: '#1b4fd1', hat: 'headband', k1: '#ffc21a', aid: '#1b4fd1' })],
  ['Luna', P({ tone: '#d98f56', hair: 'ponytail', h1: '#2b211c', h2: '#ff6db0', eyes: 'toon', iris: '#3f8f4a', brow: 'fine', top: 'tee', tp: 'tie', t1: '#5b2bc4', t2: '#ff5fae', t3: '#ffc52e', name: 'LUNA', num: '7', bot: 'retro', b1: '#131313', b2: '#ff5fae', b3: '#ffc52e', shoe: 'runner', s1: '#ff5fae', s2: '#5b2bc4', ear: 'rings', armL: 'wrist', aid: '#ff5fae' })],
  ['Tank', P({ tone: '#7b4a2e', hair: 'hightop', h1: '#1a1411', h2: '#e2b04e', beard: 'full', eyes: 'fierce', brow: 'angry', mouth: 'line', top: 'hoodieNS', t1: '#1f7a3a', t2: '#131313', t3: '#ffc52e', name: 'TANK', num: '55', bot: 'long', b1: '#131313', b2: '#1f7a3a', b3: '#ffc52e', shoe: 'boot', s1: '#c49a6c', s2: '#6b3f22', knee: 'two', neck: 'chain', aid: '#46d160' })],
  ['Kenji', P({ tone: '#f6c79b', hair: 'spikes', h1: '#1a1411', h2: '#2f7bff', eyes: 'cool', eyew: 'shades', top: 'track', t1: '#131313', t2: '#35d0e6', t3: '#f7f3f2', name: 'KENJI', num: '3', bot: 'jogger', b1: '#131313', b2: '#35d0e6', b3: '#35d0e6', shoe: 'low', s1: '#f6f6f6', s2: '#35d0e6', aid: '#35d0e6' })],
  ['Zoé', P({ tone: '#b9713f', hair: 'puffs', h1: '#2b211c', h2: '#c62b2b', eyes: 'happy', mouth: 'grin', top: 'jerseyT', tp: 'stripes', t1: '#ffc52e', t2: '#c8102e', t3: '#f7f3f2', name: 'ZOE', num: '11', bot: 'slit', b1: '#c8102e', b2: '#ffc52e', b3: '#f7f3f2', sock: 'high', s1: '#ffc52e', s2: '#c8102e', aid: '#ff8a1f' })],
  ['Dex', P({ tone: '#5a3421', hair: 'dreads', h1: '#1a1411', h2: '#ff8a1f', hat: 'beanie', k1: '#ff8a1f', beard: 'goat', top: 'varsity', t1: '#7a0f1e', t2: '#f3e29b', t3: '#ff8a1f', name: 'DEX', num: '00', bot: 'cargo', b1: '#6b3f22', b2: '#c49a6c', b3: '#131313', shoe: 'high', s1: '#ff8a1f', s2: '#131313', aid: '#ff8a1f' })],
];
