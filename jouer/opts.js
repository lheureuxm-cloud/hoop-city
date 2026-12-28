// Choices of the player that change how the match looks, sounds and answers. Kept on this device.
import { store } from './util.js';
export const BASE = { meter: 'on', words: 'on', fx: 'sobre', ring: 'on', gfx: 'auto', fps: 'off', size: 100, clear: 72, side: 'droite', dead: 14, music: 0, court: 100, crowd: 70, voice: 100 };
export const CHOICES = { meter: ['on', 'off'], words: ['on', 'off'], fx: ['sobre', 'arcade'], ring: ['on', 'off'], gfx: ['auto', 'bas', 'moyen', 'haut'], fps: ['on', 'off'], side: ['droite', 'gauche'] };
const LIM = { size: [75, 135], clear: [25, 100], dead: [5, 35], court: [0, 100], crowd: [0, 100], voice: [0, 100], music: [0, 100] };
export const clean = o => { const r = { ...BASE }; if (o && typeof o === 'object') for (const k in BASE) { const v = o[k]; if (CHOICES[k]) { if (CHOICES[k].includes(v)) r[k] = v; } else if (typeof v === 'number' && isFinite(v)) r[k] = Math.round(Math.min(LIM[k][1], Math.max(LIM[k][0], v))); } return r; };
export const O = clean(store.get('opts', null) ?? { fx: store.get('arcade', false) ? 'arcade' : 'sobre', meter: store.get('meter', true) === false ? 'off' : 'on' }), limits = k => LIM[k]; const ears = []; export const onOpt = f => ears.push(f);
export function setOpt(k, v) { const n = clean({ ...O, [k]: v }); if (n[k] === O[k]) return; O[k] = n[k]; store.set('opts', O); for (const f of ears) f(k, O[k]); }
export const arcade = () => O.fx === 'arcade';
