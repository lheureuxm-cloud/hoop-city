// Keyboard, gamepad and touch all end up as: a direction to run, a flick for a move, and two buttons.
import { $, clamp } from './util.js';
import { M, input, press, pause, snd, canvas } from './engine.js';
import { O as OPT } from './opts.js';

const keys = new Set(), pad = { x: 0, z: 0 }, stick = { x: 0, z: 0, id: null }, KEY = { KeyW: 'u', KeyS: 'd', KeyA: 'l', KeyD: 'r' }, ARW = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] };
export let device = 'keys'; const onDevice = []; export const deviceChange = f => onDevice.push(f);
function use(d) { if (device === d) return; device = d; document.body.classList.toggle('touch', d === 'touch'); document.body.classList.toggle('pad', d === 'pad'); for (const f of onDevice) f(d); }

// a stick flick: read once it leaves the centre; half a turn is a half spin, a full turn a spin
class Flick {
  constructor() { this.on = false; }
  feed(x, z, t) {
    const m = Math.hypot(x, z), a = Math.atan2(z, x); if (!this.on) { if (m > .62) { this.on = true; this.t = t; this.a0 = this.a = a; this.turn = 0; this.done = false; } return; }
    if (m > .4) { let d = a - this.a; if (d > Math.PI) d -= 2 * Math.PI; if (d < -Math.PI) d += 2 * Math.PI; this.turn += d; this.a = a; }
    if (!this.done && Math.abs(this.turn) > 3.5) { this.done = true; press.move(0, 0, true); } else if (!this.done && (m < .4 || t - this.t > 130 && Math.abs(this.turn) < .5 || t - this.t > 620)) { this.done = true; Math.abs(this.turn) > 1.6 ? press.move(0, 0, 'half') : press.move(Math.cos(this.a), Math.sin(this.a)); } if (m < .34) this.on = false;
  }
}
const fPad = new Flick(), fTouch = new Flick(), mv = { x: 0, z: 0, id: null };

// ---- keyboard: ZQSD / WASD to run, arrows for moves
let arrows = [], arrowT = 0; const flush = () => { arrowT = 0; if (arrows.length) press.move(arrows.reduce((s, a) => s + a[0], 0), arrows.reduce((s, a) => s + a[1], 0)); arrows = []; };
const typing = e => /^(INPUT|TEXTAREA|SELECT)$/.test(e.target?.tagName);
addEventListener('keydown', e => {
  if (typing(e) || e.ctrlKey || e.metaKey) return; if (!e.repeat) use('keys'); if (M.mode === 'menu' || M.over) return; if (e.code === 'Escape' || e.code === 'KeyP') { e.preventDefault(); return pause($('stop').hidden); } if (!$('stop').hidden) return;
  if (KEY[e.code]) { keys.add(KEY[e.code]); e.preventDefault(); } if (ARW[e.code]) { e.preventDefault(); if (!e.repeat) { arrows.push(ARW[e.code]); if (!arrowT) arrowT = setTimeout(flush, 55); } } if (e.repeat) { if (e.code === 'Space') e.preventDefault(); return; }
  if (e.code === 'Space') { e.preventDefault(); input.a = true; press.a(); } else if (e.code === 'KeyE' || e.code === 'KeyF' || e.code.startsWith('Shift')) { e.preventDefault(); input.b = true; press.b(); } else if (e.code === 'KeyC' || e.code === 'KeyG') press.c(); else if (e.code === 'KeyX' || e.code === 'KeyQ') press.p(); else if (e.code === 'KeyR') press.move(0, 0, true); else if (e.code === 'KeyT') press.move(0, 0, 'half'); else if (e.code === 'KeyV') press.view();
});
addEventListener('keyup', e => { if (KEY[e.code]) keys.delete(KEY[e.code]); if (e.code === 'Space') input.a = false; if (e.code === 'KeyE' || e.code === 'KeyF' || e.code.startsWith('Shift')) input.b = false; });
addEventListener('blur', () => { keys.clear(); input.a = input.b = false; }); document.addEventListener('visibilitychange', () => { if (document.hidden && M.mode !== 'net') pause(true); });

// ---- gamepad: polled every frame
let was = [], navT = 0, padSeen = false; const nav = { move() {}, ok() {}, back() {} }; export const setNav = o => Object.assign(nav, o);
export function rumble(k = .5, ms = 120) { try { if (device === 'pad') [...navigator.getGamepads()].find(Boolean)?.vibrationActuator?.playEffect?.('dual-rumble', { duration: ms, strongMagnitude: k, weakMagnitude: k * .7 }); } catch { /* not allowed in this frame */ } }
export function poll(t) {
  let g = null; try { g = [...(navigator.getGamepads?.() || [])].find(p => p && p.connected) || null; } catch { g = null; } if (!g) { pad.x = pad.z = 0; if (padSeen) { padSeen = false; } return; } padSeen = true;
  const ax = i => { const v = g.axes[i] || 0; return Math.abs(v) < .18 ? 0 : v; }, b = g.buttons.map(q => q.pressed || q.value > .5), hit = (...i) => i.some(n => b[n] && !was[n]), up = (...i) => i.every(n => !b[n]) && i.some(n => was[n]); if (b.some(Boolean) || g.axes.slice(0, 4).some(v => Math.abs(v) > .45)) use('pad');
  const menu = M.mode === 'menu' || M.over || !$('stop').hidden; let x = ax(0), z = ax(1);
  if (menu) { pad.x = pad.z = 0; const dx = (b[15] ? 1 : 0) - (b[14] ? 1 : 0) || (Math.abs(x) > .55 ? Math.sign(x) : 0), dz = (b[13] ? 1 : 0) - (b[12] ? 1 : 0) || (Math.abs(z) > .55 ? Math.sign(z) : 0); if (dx || dz) { if (t > navT) { nav.move(dx, dz); navT = t + (navT ? 170 : 330); } } else navT = 0; if (hit(0)) nav.ok(); if (hit(1)) nav.back(); if (hit(9) && M.mode !== 'menu' && !M.over) pause(false); }
  else { if (b[14] || b[15]) x = b[15] ? 1 : -1; if (b[12] || b[13]) z = b[13] ? 1 : -1; const m = Math.hypot(x, z); pad.x = m > 1 ? x / m : x; pad.z = m > 1 ? z / m : z; fPad.feed(g.axes[2] || 0, g.axes[3] || 0, t); if (M.duo && hit(0)) press.p(); if (M.duo ? hit(2, 7) : hit(0, 2, 7)) { input.a = true; press.a(); } if (up(0, 2, 7)) input.a = false; if (hit(1, 5)) { input.b = true; press.b(); } if (up(1, 5)) input.b = false; if (hit(3)) press.y(); if (hit(8)) press.view(); if (hit(9)) pause(true); }
  was = b;
}
// ---- touch
const btn = (id, dn, up) => { const b = $(id); b.addEventListener('pointerdown', e => { e.preventDefault(); if (e.pointerType === 'touch') use('touch'); try { b.setPointerCapture(e.pointerId); } catch { /* synthetic */ } b.classList.add('on'); dn(); }); for (const k of ['pointerup', 'pointercancel']) b.addEventListener(k, () => { b.classList.remove('on'); up?.(); }); };
btn('bA', () => { input.a = true; press.a(); }, () => input.a = false); btn('bB', () => { input.b = true; press.b(); }, () => input.b = false); btn('bC', press.c); btn('bP', press.p);
const knob = (e, s, cx, cy, r, nub) => { let x = (e.clientX - cx) / r, z = (e.clientY - cy) / r; const m = Math.hypot(x, z), d = OPT.dead / 100; if (m > 1) { x /= m; z /= m; } const q = m < d ? 0 : (Math.min(1, m) - d) / (1 - d) / Math.min(1, m); s.x = x * q; s.z = z * q; const g = 38 * OPT.size / 100; nub.style.transform = `translate(${x * g}px,${z * g}px)`; };
canvas.addEventListener('pointerdown', e => { if (e.pointerType === 'touch') use('touch'); if (M.mode === 'menu' || e.pointerType === 'mouse' || stick.id !== null || (OPT.side === 'gauche' ? e.clientX < innerWidth * .5 : e.clientX > innerWidth * .5)) return; stick.id = e.pointerId; const s = $('stick'), r = s.offsetWidth / 2; stick.cx = e.clientX; stick.cy = e.clientY; s.style.right = 'auto'; s.style.left = clamp(e.clientX - r, 6, innerWidth - 2 * r - 6) + 'px'; s.classList.add('on'); s.style.bottom = clamp(innerHeight - e.clientY - r, 6, innerHeight * .6) + 'px'; });
const mp = $('moves'); mp.addEventListener('pointerdown', e => { e.preventDefault(); if (e.pointerType === 'touch') use('touch'); if (mv.id !== null) return; mv.id = e.pointerId; try { mp.setPointerCapture(e.pointerId); } catch { /* synthetic */ } mv.x = mv.z = 0; mv.cx = e.clientX; mv.cy = e.clientY; mp.classList.add('on'); });
addEventListener('pointermove', e => { if (e.pointerId === stick.id) knob(e, stick, stick.cx, stick.cy, 46, $('nub')); else if (e.pointerId === mv.id) { knob(e, mv, mv.cx, mv.cy, 40, $('mnub')); fTouch.feed(mv.x, mv.z, performance.now()); } });
for (const k of ['pointerup', 'pointercancel']) addEventListener(k, e => { if (e.pointerId === stick.id) { stick.id = null; stick.x = stick.z = 0; const s = $('stick'); s.style.left = s.style.right = s.style.bottom = ''; s.classList.remove('on'); $('nub').style.transform = ''; } if (e.pointerId === mv.id) { fTouch.feed(0, 0, performance.now()); mv.id = null; mv.x = mv.z = 0; $('mnub').style.transform = ''; mp.classList.remove('on'); } });
addEventListener('contextmenu', e => e.preventDefault()); if (matchMedia('(pointer: coarse)').matches) use('touch');

export function readInput(t) {
  poll(t); if (mv.id !== null || fTouch.on) fTouch.feed(mv.x, mv.z, t); let x = (keys.has('r') ? 1 : 0) - (keys.has('l') ? 1 : 0) + stick.x + pad.x, z = (keys.has('d') ? 1 : 0) - (keys.has('u') ? 1 : 0) + stick.z + pad.z; const m = Math.hypot(x, z); if (m > 1) { x /= m; z /= m; } input.x = x; input.z = z;
}
