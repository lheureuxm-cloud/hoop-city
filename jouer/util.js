import * as THREE from 'three';
// real sizes in metres, playing hoop towards -Z, camera towards +Z
export const FPS = 30, BR = .12, RIM = new THREE.Vector3(0, 3.05, -5.18), RR = .238, ARC = 6.75, SIDE = 6.6, BASE = -6.75, MID = 7.6, G = 9.81, BOARD = { x: .915, y0: 2.90, y1: 3.97, z: -5.56 };
export const $ = id => document.getElementById(id), V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
export const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), lerp = (a, b, t) => a + (b - a) * t, rnd = (a, b) => a + Math.random() * (b - a), damp = (r, dt) => 1 - Math.exp(-r * dt), pick = a => a[Math.random() * a.length | 0], smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
export const flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z), yawTo = (a, b) => Math.atan2(b.x - a.x, b.z - a.z);
export const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
export const store = { get(k, d) { try { return JSON.parse(localStorage.getItem('hoopcity.' + k)) ?? d; } catch { return d; } }, set(k, v) { try { localStorage.setItem('hoopcity.' + k, JSON.stringify(v)); } catch { /* private window: play on without saving */ } } };
export function el(tag, cls = '', text = '', on) { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== '') e.textContent = text; if (on) e.addEventListener('click', on); return e; }
