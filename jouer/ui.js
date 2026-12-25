// Menus: home, wardrobe, shop, online lobby, and the coins behind them.
import * as THREE from 'three';
import { $, el, store, pick, clamp } from './util.js';
import { CAT, item, catOf, clean, BASE, TONES, HAIRS, COLS, swatch, shuffle, Body, has, ensure } from './look.js';
import { Motion, clipInfo, pathAt } from './motion.js';
import { BallCoat } from './balls.js';
import { fetchPack } from './assets.js';
import { M, arena, stage3, hero, ball, renderer, view, stage, snd, menu, preview, previewTrail, previewRun, unshow, scene, start, rival, say, input, tipoff, resetFar, receive, packet, finish, pause, hint, hud } from './engine.js';
import { net, Link, Finder, cleanCode, newCode } from './net.js';
import { MAPS, MAP, okMap } from './maps.js';
import { MODELS, copy, tidyBuild, pack } from './build.js';
import { Shine } from './shine.js';
import { Aura, Wake } from './aura.js';
import * as pics from './pics.js';
import * as mod from './mod.js';
import { openBuild, line } from './uibuild.js';
import { openMod, refreshMod, idCard, reportBox } from './uimod.js';
import { imageTab } from './uipic.js';
import { cleanGym } from './gym.js';
import { tidyCam, setCam, isPlain } from './cam.js';
import { openGym, place as gymPlace } from './uigym.js';
import { openCam, closeCam, isOpen as camOpen, place as camPlace } from './uicam.js';

// ------------------------------------------------------------------ save: this browser first, the viewer's own document when the page has one
const old = store.get('save', null), num = (v, d) => typeof v === 'number' && isFinite(v) ? v : d;
const tidy = o => ({ coins: Math.max(0, num(o?.coins, 300) | 0), own: Array.isArray(o?.own) ? [...new Set(o.own.filter(k => typeof k === 'string' && /^[a-z0-9]{1,12}:[\w-]{1,24}$/i.test(k)))].slice(-600) : [], look: clean(o?.look?.pic && !o.pm && o.look.pz === 'front' ? { ...o.look, pt: 'off' } : o?.look), pm: 1, nick: typeof o?.nick === 'string' ? o.nick.slice(0, 12) : '', wins: num(o?.wins, store.get('wins', 0)), day: typeof o?.day === 'string' ? o.day : '', t: num(o?.t, 0), builds: [0, 1, 3].map((m, i) => o?.builds?.[i] ? tidyBuild(o.builds[i]) : copy(MODELS[m].b)), bi: clamp(num(o?.bi, 0) | 0, 0, 2), see: o?.see !== false, gym: cleanGym(o?.gym), cam: o?.cam && !isPlain(tidyCam(o.cam)) ? tidyCam(o.cam) : null, map: okMap(o?.map), code: /^[A-Z2-9]{4}$/.test(o?.code) ? o.code : newCode(), got: Array.isArray(o?.got) ? o.got.filter(g => typeof g === 'string' && /^[A-Z0-9]{6}$/.test(g)).slice(-60) : [], v: !o || o.v === 2 ? 2 : 1, syn: num(o?.syn?.c, -1) >= 0 ? { c: o.syn.c | 0, t: num(o.syn.t, 0) } : null });
const SITE = window.HOOP_SITE || '';                                    // the address of the public site, when the game runs there
export let S = tidy(old); let doc = null, pushT = 0, lag = 8000, busy = null, again_ = false; const plain = () => { const o = JSON.parse(JSON.stringify(S)); delete o.syn; delete o.v; return o; };
export function save() { S.t = Date.now(); store.set('save', S); if (doc) { clearTimeout(pushT); pushT = setTimeout(push, 2500); } }
// Two copies of a progress become one and nothing is ever lost: every item of both, coins won or spent here since the last meeting added to the account's.
// A browser that never met the account (a new version of the page starts empty) takes the account's outfit, builds and name.
export function merge(here, acc) {
  const a = tidy(here), b = tidy(acc), all = (x, y) => [...new Set([...x, ...y])], mine = (a.syn || a.v === 1) && a.t > b.t ? a : b, coins = a.syn ? b.coins + a.coins - a.syn.c : a.v === 1 ? Math.max(a.coins, b.coins) : b.coins + a.coins - 300;
  // a name drawn at random or an outfit nobody touched never replaces one that was chosen
  const other = mine === a ? b : a, raw = o => !o.nick || /^Joueur\d{3}$/.test(o.nick), nick = raw(mine) && !raw(other) ? other.nick : mine.nick || other.nick, bare = o => JSON.stringify(clean(o.look)) === JSON.stringify(clean({})), look = mine === a && !a.syn && bare(a) ? b.look : mine.look;
  return { ...mine, nick, look, coins: clamp(coins, 0, 2e9), own: all(b.own, a.own), got: all(b.got, a.got).slice(-60), wins: Math.max(a.wins, b.wins), day: a.day > b.day ? a.day : b.day, t: Math.max(a.t, b.t), v: 2, syn: { c: b.coins, t: b.t } };
}
// always read before writing: another device may have played meanwhile
function push() { clearTimeout(pushT); if (!doc) return; if (busy) { again_ = true; return; } busy = (async () => { try { const s = await doc.get(); if (s.metadata?.fromCache) throw 0; if (s.exists && num(s.data()?.t, 0) !== S.syn?.t) { S = merge(S, s.data()); shown(); } const o = plain(); await doc.set(o); S.syn = { c: o.coins, t: o.t }; store.set('save', S); lag = 8000; } catch { pushT = setTimeout(push, lag = Math.min(lag * 2, 3e5)); } busy = null; if (again_) { again_ = false; push(); } })(); return busy; }
addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden' && doc && S.t > (S.syn?.t || 0)) push(); });
function shown() { setCam(S.cam); coins(); codeCard(); marks(); if (M.mode === 'menu') court(S.map); if (M.mode === 'menu') { hero.setBuild(S.builds[S.bi]); dress(); if (screen === 'build') openBuild(); refresh(); } }
export async function cloud() {
  if (SITE) return daily();                                              // no accounts there: this browser keeps everything
  let pic = false; for (let i = 0; !doc; i++) {
    try {
      const [u, db] = await Promise.all([window.claude?.use?.('user'), window.claude?.use?.('db')]), id = u && db && await u.id(); if (!id) { daily(); return; } if (!pic) { pic = true; pics.cloud(db, id).then(n => { if (n && M.mode === 'menu') { dress(); if (arena.hall) court(S.map); if (screen === 'ward') rebuildTab(); } }, () => {}); }
      const read = async d => { const s = await d.get(); if (s.metadata?.fromCache) throw 0; const o = s.exists ? s.data() : null; return o && typeof o === 'object' ? o : null; }, d = db.doc(`data/users/${id}/save`), k = db.doc(`data/users/${id}/keep`), first = !S.syn, acc = await read(d), spare = first || !acc ? await read(k) : null;
      if (acc || spare) { if (first && acc?.own?.length) k.set(merge(spare || acc, acc)).catch(() => {}); if (spare) S.own = [...new Set([...S.own, ...tidy(spare).own])]; S = merge(S, acc || spare); if (!acc) S.syn = null; } const same = acc && JSON.stringify(tidy(acc), KEEP) === JSON.stringify(S, KEEP); doc = d; store.set('save', S); if (!same) push(); shown(); if (first && !old && (acc || spare)) toast('Ta progression est là : pièces, skins et réglages'); daily();
    } catch { if (i === 3) daily(); await new Promise(r => setTimeout(r, [2000, 4000, 8000, 15000][i] || 30000)); }
  }
}
const KEEP = ['coins', 'own', 'got', 'wins', 'day', 'nick', 'bi', 't'];
// once a day, and only when the account has answered: an empty browser must never look newer than the account
let dayT = 0; function daily() { if (dayT) return; dayT = 1; if (!S.nick) S.nick = 'Joueur' + (100 + Math.random() * 900 | 0); const d = new Date().toLocaleDateString('fr-CA'); if (S.day !== d) { const first = !S.day; S.day = d; if (!first) { S.coins += 100; coins(); setTimeout(() => toast('Bonus du jour : +100 pièces'), 1600); } save(); } if (screen === 'home' && M.mode === 'menu') refresh(); }
// the person who owns this page made the game: everything about looks is free for them and only them. Asked live, never saved
let maker = false, crown = false; const GIFT = () => maker || mod.mineIs('all'), endless = () => mod.mineIs('inf'), bought = (c, id) => !item(c, id)?.p || S.own.includes(c + ':' + id);
// one skin belongs to the creator alone: it cannot be bought, given, loaded from a save or shown by anybody else
const boss = () => maker || mod.me.owner === true;
export const owned = (c, id) => item(c, id)?.o ? boss() : bought(c, id) || GIFT(c), worn = () => item('skin', S.look.skin)?.o && !boss() ? { ...S.look, skin: 'custom' } : S.look;
const crowned = () => { if (crown === boss()) return; crown = boss(); if (M.mode === 'menu') dress(); };
let asking = null; export function creator() { if (!maker) asking ??= (async () => { try { maker = (await (await window.claude?.use?.('user'))?.isOwner?.()) === true; } catch { maker = false; } asking = null; if (window.HOOP_NOTE) { const n = window.HOOP_NOTE; window.HOOP_NOTE = ''; setTimeout(() => toast(n === 'ok' ? 'Bienvenue, créateur : ton menu est ouvert' : 'Ce lien créateur n’est pas le bon'), 900); } crowned(); if (maker && M.mode === 'menu') screen === 'shop' || screen === 'ward' ? tab(screen, cur[screen]) : refresh(); })(); return asking; }
const fmt = n => n.toLocaleString('fr-FR'); function coins(up) { $('coins').textContent = endless() ? '∞' : fmt(S.coins); $('purse').classList.toggle('long', !endless() && S.coins > 9999); if (up) { const p = $('purse'); p.classList.remove('up'); void p.offsetWidth; p.classList.add('up'); } }
let toastT = 0; export function toast(t) { const e = $('toast'); e.textContent = t; e.classList.add('go'); clearTimeout(toastT); toastT = setTimeout(() => e.classList.remove('go'), 2600); }
function gain(n) { if (!n) return; S.coins += n; save(); coins(true); }
// the creator picks their own balance
export function setCoins(n) { S.coins = clamp(Math.floor(n), 0, 999999999); save(); coins(true); return S.coins; }
// what the creator or a moderator just decided for me
let rights = ''; function decided() {
  crowned();  const g = mod.gifts().filter(([i]) => !S.got.includes(i)); if (g.length) { const n = g.reduce((s, [, v]) => s + v, 0); S.got.push(...g.map(([i]) => i)); gain(n); snd.coin(); toast(`Cadeau : +${fmt(n)} pièces`); }
  const r = ['all', 'inf', 'nop'].map(k => mod.mineIs(k) ? 1 : 0).join(''); if (r !== rights) { const was = rights || '000'; rights = r; coins(); if (r[0] > was[0]) toast('Tous les skins sont débloqués pour toi'); else if (r[1] > was[1]) toast('Tu as des pièces à l’infini'); if (M.mode === 'menu') { dress(); if (screen === 'shop' || screen === 'ward') tab(screen, cur[screen]); } } refreshMod();
}
export const people = () => { mod.hall.prof = () => ({ name: S.nick, busy: M.mode === 'net' }); mod.onMod(decided); mod.boot(); }, pictures = async () => { await pics.boot(); if (S.look.pic) pics.wearing(S.look.pic); if (S.gym.pc) pics.wearing(S.gym.pc, 'gymc'); if (S.gym.pw) pics.wearing(S.gym.pw, 'gymw'); };
let sayT = 0; const hallo = () => { clearTimeout(sayT); sayT = setTimeout(() => mod.hall.say(), 600); };

// ------------------------------------------------------------------ thumbnails, drawn one per frame with the real models
const tScene = new THREE.Scene(), tCam = new THREE.PerspectiveCamera(30, 1, .1, 30), cache = new Map(), jobs = []; let tBody = null, tBall = null, tMo = null, tCoat = null; const PX = 168;
tScene.background = new THREE.Color('#1b1e27'); const tSun = new THREE.DirectionalLight('#fff1dd', 3.4), tRim = new THREE.DirectionalLight('#a9c4ff', 3); tSun.position.set(2, 3.4, 5); tRim.position.set(-4, 3, -4); tScene.add(tSun, tRim, new THREE.HemisphereLight('#c9d4ff', '#5a4638', 1.1));
const SHOT = { head: [1.80, 1.12, .42], face: [1.795, .74, .25], torso: [1.34, 2.1, .3], back: [1.34, 2.1, 2.9], legs: [.62, 2.5, .4], feet: [.12, 1.15, .85], arm: [1.22, 2.3, -.35], full: [1.02, 4.3, .35], fback: [1.12, 4.7, 2.7], wrist: [1.14, 1.0, 1.0], dunk: [1.75, 5.9, 1.0], ball: [0, .72, 0], trail: [0, 1.5, 0], run: [.98, 5.0, .55] };
let tShine = null, tAura = null, tWake = null; const ARCH = Array.from({ length: 26 }, (_, i) => new THREE.Vector3(.27 - i * .026, .17 - (i / 25) ** 2 * .50, 0));
const V0 = new THREE.Vector3(), V1 = new THREE.Vector3();
export function thumb(cv, look, shot, extra = '') { const sig = shot + extra + JSON.stringify(look); cv._sig = sig; const c = cache.get(sig); if (c) { cv.width = cv.height = PX; cv.getContext('2d').drawImage(c, 0, 0); return; } jobs.push({ cv, look, shot, extra, sig }); }
export function drawThumb() {
  let j; do j = jobs.shift(); while (j && (j.cv._sig !== j.sig || !j.cv.isConnected)); if (!j) return; const done = cache.get(j.sig); if (done) { thumb(j.cv, j.look, j.shot, j.extra); return; } if (!has(j.look.skin)) { ensure(j.look.skin, fetchPack).then(() => jobs.push(j), () => {}); return; }
  const warm = !tBody; if (warm) { tBody = new Body(.5); tMo = new Motion(tBody); tScene.add(tBody.root); tBall = new THREE.Mesh(ball.coat.mesh.geometry); tScene.add(tBall); tCoat = new BallCoat(tScene, tBall, id => ball.map(id)); tScene.environment = scene.environment; }
  const [h, d, a] = SHOT[j.shot], tr = j.shot === 'trail'; tBody.root.visible = j.shot !== 'ball' && !tr; tBall.visible = j.shot === 'ball' || j.shot === 'dunk' || tr; tBall.scale.setScalar(.12 / .168); tCoat.wear(tBall.visible ? j.shot === 'ball' ? j.extra : tr ? 'crown' : j.look.ball : 'crown');
  if (j.shot === 'ball') { tBall.position.set(0, 0, 0); tBall.rotation.set(.12, -Math.PI / 2 + .18, 0); } else if (tr) { tBall.position.copy(ARCH[0]); } else { tBody.wear(j.look); const c = { pos: { x: 0, y: 0, z: 0 }, yaw: 0, tag: 'f', mir: 0, v: { x: 0, z: 0 }, w: { x: 0, z: 0 }, dy: 0, has: j.shot === 'dunk' }; tMo.snapTo('f', 0); if (j.shot === 'dunk') { const q = clipInfo(j.extra), fr = q.s - ({ Dunk: 5, DunkTwo: 4, Tomahawk: 6, Windmill: 9, EastBay: 12, Cradle: 10, DoublePump: 9, Reverse: 4, Spin360: 11, Glide: 15, WindTwo: 10, Spin360W: 12 }[j.extra] || 5); tMo.play(j.extra); tMo.f += fr; c.yaw = pathAt(j.extra, fr).yaw; } else if (j.shot === 'run') { c.v = c.w = { x: 0, z: 4.4 }; c.tag = 'd'; for (let i = 0; i < 26; i++) tMo.update(1 / 30, c); c.yaw = Math.PI / 2; } else tMo.advance(0, c); tMo.paused = true; tMo.solve(0, c); tMo.paused = false; tBody.root.rotation.y = c.yaw; tBody.root.position.x = j.shot === 'run' ? .75 : 0; tBody.live(0, V0, V0); tBody.root.updateMatrixWorld(true); if (tBall.visible) tBall.position.copy(tMo.ball); } if (tCoat.c) { tCoat.glow.u.t.value = 3.7; tCoat.glow.tick(0, tBall.position, V0); }
  tCam.position.set(Math.sin(a) * d, h + d * .05, Math.cos(a) * d); tCam.lookAt(0, h, 0); tAura ??= new Aura(tScene); tWake ??= new Wake(tScene); const who = { body: tBody, vel: V1, mo: null }, lit = tBody.root.visible && ['full', 'run', 'dunk'].includes(j.shot); tAura.wear(lit ? j.look.skin : 'custom'); if (lit && tAura.s) { tAura.t = 20; for (let i = 0; i < 45; i++) tAura.tick(1 / 30, who, tCam, true); } tWake.wear(j.shot === 'run' ? j.look.run : 'none', j.look.rc); if (j.shot === 'run') tWake.still(tBody, tCam); if (tr) { tShine ??= new Shine(tScene); tCam.updateMatrixWorld(); tShine.still(j.extra, j.look.aid, ARCH, tCam); } tScene.background.set(tr ? '#0b0e1a' : '#1b1e27'); const r = view.ratio, s = Math.min(Math.ceil(PX * 2 / r), innerWidth, innerHeight); renderer.setRenderTarget(null); renderer.setViewport(0, 0, s, s); renderer.setScissor(0, 0, s, s); renderer.setScissorTest(true); renderer.render(tScene, tCam); renderer.setScissorTest(false); renderer.setViewport(0, 0, innerWidth, innerHeight); if (tr) tShine.ribbon.visible = tShine.dots.visible = false; tAura.wear('custom'); tWake.wear('none', '#ffffff');
  if (warm) { jobs.unshift(j); return; }                      // the very first draw only gets the materials ready
  const c = document.createElement('canvas'), D = renderer.domElement, q = Math.floor(s * r); c.width = c.height = PX; const g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(D, 0, D.height - q, q, q, 0, 0, PX, PX); if (cache.size > 420) cache.delete(cache.keys().next().value); cache.set(j.sig, c); if (j.cv._sig === j.sig) { j.cv.width = j.cv.height = PX; j.cv.getContext('2d').drawImage(c, 0, 0); }
}

// ------------------------------------------------------------------ screens
let screen = 'home', live = []; export const SCREENS = ['home', 'ward', 'shop', 'online', 'build', 'mod', 'camset', 'gymset'], refresh = () => { for (const f of live) f(); }, onLive = f => { live.push(f); f(); }, screenIs = s => M.mode === 'menu' && screen === s;
// a decision about me: banned, free again, or no longer a moderator
export function onStaff(to) { for (const s of SCREENS) $(s).inert = to === 'ban'; if (to === 'free') return; if (to !== 'ban') return home(); if (M.mode !== 'menu') { M.loot = 0; quit(); } else home(); }
const frameStage = () => { const tall = innerWidth / innerHeight < .8, h = screen === 'home', on = screen === 'online'; stage.zoom = tall ? (h ? 1.85 : on ? 2.1 : 1.5) : 1; stage.x = tall ? 0 : h ? (innerHeight < 480 ? .27 : .21) : -.26; stage.y = tall ? (h ? -.265 : on ? -.33 : -.26) : 0; };
const card = () => { $('wn').textContent = S.nick; $('wb').textContent = line(S.builds[S.bi]); $('ww').textContent = `${S.wins} victoire${S.wins > 1 ? 's' : ''}`; };
export function show(id) { screen = id; card(); for (const s of SCREENS) $(s).hidden = s !== id; $('purse').hidden = ['build', 'mod', 'camset', 'gymset'].includes(id); M.cam = false; const was = M.tour; M.tour = ''; const home = id === 'home'; stage.spin = 0; stage.aid = false; frameStage(); stage.view = home ? 'home' : id === 'build' ? 'build' : 'full'; live = []; trial = null; if (M.preview || was) unshow(); dress(); }
export function home() { leave(); show('home'); marks(); }
let trial = null; const dress = () => { const l = trial || worn(); hero.dress(mod.mineIs('nop') ? { ...l, pic: '' } : l); pics.wearing(S.look.pic); ball.wear(l.ball); hero.name = S.nick || 'Toi'; };
const CUSTOM = k => !['skin', 'aid', 'aidk', 'ball', 'dunk', 'trail', 'run', 'rc'].includes(k), demo = (k, id) => k === 'dunk' ? preview(id) : k === 'trail' ? previewTrail() : k === 'run' && id !== 'none' && previewRun();
// several things at once, from the picture tab: `soft` while a slider moves
let softT = 0; export function setLook(o, soft) { S.look = clean({ ...S.look, ...o, skin: 'custom' }); trial = null; save(); if (o.pz) stage.spin = o.pz === 'back' ? Math.PI : 0; refresh(); if (!soft) return dress(); softT ||= setTimeout(() => { softT = 0; dress(); }, 70); }
export const rebuildTab = () => { if (screen === 'ward') tab('ward', cur.ward); };
function set(k, v) { snd.click(); const see = k === 'rc' && S.look.run !== 'none'; S.look = clean({ ...S.look, [k]: v, ...(CUSTOM(k) ? { skin: 'custom' } : {}) }); trial = null; buybar(); save(); if (has(S.look.skin)) dress(); else ensure(S.look.skin, fetchPack).then(dress, () => toast('Ce skin n’a pas pu se charger')); refresh(); if (see) previewRun(); }
function choose(c, k, id) {
  if (screen === 'shop' && VIEW[c]) { stage.view = VIEW[c]; stage.spin = c === 'back' ? Math.PI : 0; }
  if (owned(c, id)) { set(k, id); demo(k, id); return; } snd.click(); trial = clean({ ...S.look, [k]: id, ...(CUSTOM(k) ? { skin: 'custom' } : {}) }); buybar({ c, k, id }); const go = () => { dress(); demo(k, id); refresh(); }; has(trial.skin) ? go() : ensure(trial.skin, fetchPack).then(go, () => toast('Ce skin n’a pas pu se charger'));
}
function buybar(o) {
  const b = $(screen === 'shop' ? 'sbuy' : 'wbuy'); b.hidden = !o; b.textContent = ''; if (!o) return; const it = item(o.c, o.id), miss = endless() ? 0 : it.p - S.coins, t = el('span', '', it.n), go = el('button', 'btn small sun', '', () => { if (!endless()) { if (S.coins < it.p) return; S.coins -= it.p; } S.own.push(o.c + ':' + o.id); snd.coin(); coins(true); set(o.k, o.id); toast(`${it.n} : débloqué !`); if (screen === 'shop') tab('shop', cur.shop); });
  if (miss > 0) { go.textContent = `${fmt(it.p)} pièces`; go.disabled = true; t.append(el('br'), document.createTextNode(`Il te manque ${fmt(miss)} pièces. Gagne des matchs pour l’avoir.`)); } else go.textContent = `Acheter ${fmt(it.p)}`; b.append(t); if (o.k === 'dunk' || o.k === 'trail' || o.k === 'run') b.append(el('button', 'btn small alt', 'Revoir', () => demo(o.k, o.id))); b.append(go);
}
const price = p => { const s = el('span', 'tag'); s.append(el('i', 'coin'), document.createTextNode(fmt(p))); return s; };
// a thumbnail shows the item itself: whatever would hide it is taken off for the picture
const LEGS = ['jogger', 'cargo', 'wide', 'jean', 'rip', 'baggy', 'leath', 'dress'], sleeves = l => !['jersey', 'jerseyT', 'tank', 'tee', 'foot', 'base', 'hawai', 'hoodieNS', 'nup', 'vest'].includes(l.top), bare = (k, l) => {
  const up = ['hup', 'zup', 'nup'].includes(l.top), o = {}; if (k === 'hair') Object.assign(o, { hat: 'none' }, up && { top: 'jersey' }); if (['tat', 'tk', 'wst'].includes(k) && (sleeves(l) || k !== 'wst')) o.top = 'tank'; if (k === 'tat' || k === 'tk') Object.assign(o, { armL: 'none', armR: 'none', bot: 'retro', leg: 'none', wst: 'none', glv: 'none' }); if (k === 'tk' && ['none', 'legs'].includes(l.tat)) o.tat = 'arms'; if (['neck', 'mc'].includes(k) && ['hoodie', 'hoodieNS', 'puffer', 'vest', 'zip', 'hup', 'zup', 'nup'].includes(l.top)) o.top = 'jersey'; if (k === 'mc' && ['none', 'phones', 'pearl'].includes(l.neck)) o.neck = 'thick'; if (['knee', 'leg', 'ss', 'sock'].includes(k) && LEGS.includes(l.bot)) o.bot = 'retro'; if (k === 'ss' && ['none', 'low'].includes(l.sock)) o.sock = 'crew'; if (k === 'fp') Object.assign(o, { eyew: 'none' }, l.hat === 'bala' && { hat: 'none' }); if (k === 'eyew' && l.hat === 'bala') o.hat = 'none'; if (k === 'armL' || k === 'armR') { if (sleeves(l)) o.top = 'jersey'; } return o;
};
const VIEW = { hat: 'head', eyew: 'head', mouth: 'head', fp: 'head', neck: 'torso', pat: 'torso', top: 'torso', wst: 'arm', bot: 'legs', sg: 'feet', back: 'full' };
function opts(box, title, k, shot, only) {
  const c = catOf(k); if (title) box.append(el('h3', '', title)); const g = el('div', 'grid'); box.append(g);
  for (const it of CAT[c]) { if (only && !only(it)) continue; const b = el('button', 'opt' + (c === 'pat' ? ' pat' : '')), cv = el('canvas'); b.append(cv, el('span', '', it.n)); b.onclick = () => choose(c, k, it.id); let tag = null; g.append(b);
    const f = () => { const l = trial || S.look; b.setAttribute('aria-pressed', l[k] === it.id); if (!owned(c, it.id)) { if (!tag) b.append(tag = price(it.p)); } else if (tag) { tag.remove(); tag = null; } if (c === 'pat') { const p = { tp: 't', bp: 'b', sp: 's' }[k], s = [S.look[p + '1'], S.look[p + '2'], S.look[p + '3']], q = swatch(it.id, s); cv.width = q.width; cv.height = q.height; cv.getContext('2d').drawImage(q, 0, 0); } else if (shot === 'ball') thumb(cv, BASE, 'ball', it.id); else if (shot === 'dunk') thumb(cv, S.look, 'dunk', it.id); else if (shot === 'trail') thumb(cv, { ...BASE, aid: S.look.aid }, 'trail', it.id); else if (shot === 'run') thumb(cv, { ...S.look, run: it.id }, 'run'); else thumb(cv, clean({ ...S.look, ...(CUSTOM(k) ? { skin: 'custom' } : {}), ...bare(k, S.look), [k]: it.id }), shot); }; live.push(f); f(); }
}
function cols(box, title, k, list) {
  box.append(el('h3', '', title)); const g = el('div', 'sw'); box.append(g); const B = list.map(c => { const b = el('button', '', '', () => set(k, c)); b.style.background = c; b.setAttribute('aria-label', `${title} ${c}`); g.append(b); return [b, c]; }); const lab = el('label'), i = el('input'); i.type = 'color'; lab.title = 'Autre couleur'; i.setAttribute('aria-label', `${title}, autre couleur`); let w = 0; i.oninput = () => { clearTimeout(w); w = setTimeout(() => set(k, i.value), 60); }; lab.append(i); g.append(lab); const f = () => { let any = false; for (const [b, c] of B) { const on = S.look[k] === c; any ||= on; b.setAttribute('aria-pressed', on); } lab.classList.toggle('on', !any); if (document.activeElement !== i) i.value = S.look[k]; }; live.push(f); f();
}
function text(box, fields) { const g = el('div', 'fields'); box.append(g); for (const [k, t, max, get, put] of fields) { const l = el('label', '', t), i = el('input'); i.type = 'text'; i.maxLength = max; i.value = get(); i.autocomplete = 'off'; i.spellcheck = false; i.oninput = () => put(i.value); l.append(i); g.append(l); } }
const lk = (k, t, max) => [k, t, max, () => S.look[k], v => { S.look = clean({ ...S.look, [k]: v, skin: 'custom' }); save(); dress(); }];
const nickField = b => text(b, [['nick', 'Ton pseudo', 12, () => S.nick, v => { S.nick = v.trim().slice(0, 12); hero.name = S.nick || 'Toi'; save(); refresh(); hallo(); }]]);
const whoAmI = b => { live.push(idCard(b)); };
// a progress written as text: carried to the public site, or to another phone
export const saveCode = () => { const all = Object.keys(CAT).flatMap(c => CAT[c].filter(i => i.p && (SITE ? bought : owned)(c, i.id)).map(i => c + ':' + i.id)), o = { h: 1, c: S.coins, o: all, l: { ...S.look, pic: '' }, n: S.nick, w: S.wins, b: S.builds, i: S.bi, ...(SITE && { g: S.got, k: store.get('moi', undefined) }) }; return 'HC1.' + btoa(String.fromCharCode(...new TextEncoder().encode(JSON.stringify(o)))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); };
export function loadCode(t) {
  const boss = SITE && /#createur=[\w-]{43}(?![\w-])/.exec(t); if (boss) { location.hash = boss[0]; return true; }          // the creator's link, pasted where there is no address bar
  try { const m = /HC1\.([\w-]{20,60000})/.exec(t), o = JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(m[1].replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0)))); if (o?.h !== 1) return false; const n = tidy({ ...S, coins: Math.max(S.coins, num(o.c, 0)), own: [...S.own, ...(Array.isArray(o.o) ? o.o : [])], look: { ...o.l, pic: S.look.pic }, nick: typeof o.n === 'string' ? o.n : S.nick, wins: Math.max(S.wins, num(o.w, 0)), builds: o.b, bi: o.i, got: [...S.got, ...(Array.isArray(o.g) ? o.g : [])], v: 2 }); S = n; save(); shown(); if (!SITE) return true;
    // the player's own number travels with their progress: gifts and rights follow them
    const k = o.k, was = store.get('moi', null); if (!/^[\w-]{43}\.[\w-]{43}$/.test(k?.k) || !/^[\w-]{43}$/.test(k.d) || k.k === was?.k) return true; store.set('moi', { k: k.k, d: k.d }); setTimeout(() => location.reload(), 1200); return true; } catch { return false; }
}
function carry(b) {
  b.append(el('h3', '', 'Ma progression')); if (!SITE) { b.append(el('p', 'note', 'Copie ta sauvegarde pour retrouver tes pièces, tes skins et tes builds sur le site public.'), el('button', 'btn small alt', 'Copier ma sauvegarde', () => copyText(saveCode(), 'Sauvegarde copiée'))); return; }
  b.append(el('p', 'note', 'Tes pièces et tes skins restent dans ce navigateur. Copie ta sauvegarde de temps en temps : elle marche aussi sur un autre appareil. Garde-la pour toi : celui qui l’a joue à ta place.')); const f = el('form', 'join find'), i = el('input'); i.type = 'text'; i.placeholder = 'Colle ta sauvegarde ici'; i.setAttribute('aria-label', 'Sauvegarde à charger'); i.autocomplete = 'off'; const g = el('button', 'btn small', 'Charger'); g.type = 'submit'; f.append(i, g); f.onsubmit = e => { e.preventDefault(); if (loadCode(i.value)) { i.value = ''; snd.coin(); toast('Ta progression est chargée'); tab('ward', 0); } else toast('Cette sauvegarde n’est pas valide'); }; b.append(el('button', 'btn small alt', 'Copier ma sauvegarde', () => copyText(saveCode(), 'Sauvegarde copiée')), f);
}
const WARD = [
  ['Skin', 'full', b => { nickField(b); whoAmI(b); opts(b, 'Skin', 'skin', 'full', it => owned('skin', it.id)); if (CAT.skin.some(i => !i.o && !owned('skin', i.id))) b.append(el('p', 'note', 'Les autres skins sont à débloquer dans la boutique.')); carry(b); }],
  ['Cheveux', 'head', b => { opts(b, 'Coiffure', 'hair', 'head'); cols(b, 'Couleur', 'h1', HAIRS); cols(b, 'Pointes et mèches', 'h2', HAIRS); }],
  ['Visage', 'head', b => { cols(b, 'Peau', 'tone', TONES); opts(b, 'Visage', 'eyes', 'face'); cols(b, 'Couleur des yeux', 'iris', ['#5a3417', '#2f7bff', '#3f8f4a', '#8b8d98', '#b07cff', '#c8102e', '#ffc52e', '#f2f2f2']); opts(b, 'Maquillage', 'fp', 'face'); cols(b, 'Couleur du maquillage', 'fc', COLS); opts(b, 'Sourcils', 'brow', 'face'); opts(b, 'Bouche', 'mouth', 'face'); opts(b, 'Barbe', 'beard', 'face'); }],
  ['Tatouages', 'arm', b => { b.append(el('p', 'note', 'Choisis où, puis le style. Le style Street reprend ton nom et ton numéro. Les manches longues et les pantalons les cachent.')); opts(b, 'Où', 'tat', 'full'); opts(b, 'Style', 'tk', 'arm'); cols(b, 'Couleur de l’encre', 'tc', ['#14161c', '#1d2c4a', '#5a1420', '#1f5a3a', '#f4f4f4', '#c8102e', '#35d0e6', '#ff5fae', '#ffc52e', '#b07cff']); }],
  ['Tête', 'head', b => { opts(b, 'Couvre-chef', 'hat', 'head'); cols(b, 'Couleur principale', 'k1', COLS); cols(b, 'Couleur secondaire', 'k2', COLS); opts(b, 'Lunettes et masque', 'eyew', 'face'); opts(b, 'Oreilles', 'ear', 'face'); }],
  ['Haut', 'torso', b => { opts(b, 'Vêtement', 'top', 'torso'); opts(b, 'Motif', 'tp', ''); cols(b, 'Couleur principale', 't1', COLS); cols(b, 'Couleur des bords et des manches', 't2', COLS); cols(b, 'Couleur du texte et des détails', 't3', COLS); b.append(el('h3', '', 'Flocage')); text(b, [lk('name', 'Nom', 9), lk('num', 'Numéro', 2)]); }],
  ['Image', 'torso', imageTab],
  ['Bas', 'legs', b => { opts(b, 'Vêtement', 'bot', 'legs'); opts(b, 'Motif', 'bp', ''); cols(b, 'Couleur principale', 'b1', COLS); cols(b, 'Couleur des bandes', 'b2', COLS); cols(b, 'Couleur du liseré', 'b3', COLS); opts(b, 'Collants', 'leg', 'legs'); cols(b, 'Couleur des collants', 'lc', COLS); }],
  ['Chaussures', 'feet', b => { opts(b, 'Modèle', 'shoe', 'feet'); opts(b, 'Motif', 'sp', ''); opts(b, 'Semelle', 'sg', 'feet'); cols(b, 'Couleur principale', 's1', COLS); cols(b, 'Empiècements', 's2', COLS); cols(b, 'Semelle et lacets', 's3', COLS); opts(b, 'Chaussettes', 'sock', 'feet'); opts(b, 'Bandes des chaussettes', 'ss', 'feet'); cols(b, 'Couleur des chaussettes', 'sc', COLS); cols(b, 'Couleur des bandes', 'sd', COLS); }],
  ['Bijoux', 'torso', b => { b.append(el('p', 'note', 'Les hoodies et les doudounes cachent les chaînes, les manches longues cachent le poignet.')); opts(b, 'Chaînes', 'neck', 'torso'); opts(b, 'Poignet', 'wst', 'wrist'); opts(b, 'Métal des bijoux', 'mc', 'torso'); }],
  ['Accessoires', 'full', b => { opts(b, 'Bras droit', 'armR', 'arm'); opts(b, 'Bras gauche', 'armL', 'arm'); opts(b, 'Gants', 'glv', 'torso'); opts(b, 'Genouillères', 'knee', 'legs'); cols(b, 'Couleur', 'ac', COLS); }],
  ['Dos', 'fback', b => { opts(b, 'Dans le dos', 'back', 'fback'); cols(b, 'Couleur principale', 'v1', COLS); cols(b, 'Couleur secondaire', 'v2', COLS); }],
  ['Repère', 'full', b => { b.append(el('p', 'note', 'Le repère se voit autour de ton joueur pendant le match. Sa couleur colore aussi ta jauge de tir et tes combos.')); cols(b, 'Couleur du repère', 'aid', ['#ffc52e', '#ff8a1f', '#ff4d3d', '#ff5fae', '#b07cff', '#2f7bff', '#35d0e6', '#46d160', '#a6f04a', '#ffffff']); b.append(el('h3', '', 'Forme')); const g = el('div', 'sw'); g.style.gap = '10px'; for (const it of CAT.aidk) { const q = el('button', 'btn small alt', it.n, () => set('aidk', it.id)); q.style.cssText = 'width:auto;height:auto;border-radius:12px;border:0'; g.append(q); live.push(() => q.setAttribute('aria-pressed', S.look.aidk === it.id)); } b.append(g); refresh(); }],
  ['Ballon et dunk', 'full', b => { opts(b, 'Ballon', 'ball', 'ball', it => owned('ball', it.id)); opts(b, 'Animation de dunk', 'dunk', 'dunk', it => owned('dunk', it.id)); b.append(el('p', 'note', 'Les autres ballons et dunks sont dans la boutique.')); }],
  ['Traînée', 'full', b => { b.append(el('p', 'note', 'La traînée suit ton joueur quand il court. Choisis un style et ta couleur : ton adversaire la voit aussi.')); cols(b, 'Couleur de la traînée', 'rc', ['#ffc52e', '#ff8a1f', '#ff2f2f', '#ff4fae', '#b04dff', '#5b5bff', '#2f8bff', '#25e6ff', '#22ff8a', '#a6ff3a', '#ffffff']); opts(b, 'Style', 'run', 'run'); }],
  ['Tir parfait', 'full', b => { b.append(el('p', 'note', 'La traînée derrière ton ballon quand tu lâches dans le vert. Touche un style pour le voir en vrai.')); opts(b, '', 'trail', 'trail'); }],
];
function cards(b, list, shot) {
  const g = el('div', 'cards'); b.append(g); for (const [c, k, it] of list) { const q = el('button', 'opt'), cv = el('canvas'), sm = el('small'); q.append(cv, el('span', '', it.n), sm); q.onclick = () => it.o && !boss() ? (snd.click(), toast('Ce skin est réservé au créateur du jeu')) : choose(c, k, it.id); g.append(q); const f = () => { const on = S.look[k] === it.id, sh = shot || { hat: 'head', eyew: 'face', fp: 'face', mouth: 'face', neck: 'torso', pat: 'torso', top: 'torso', bot: 'legs', wst: 'wrist', back: 'fback', sg: 'feet' }[c]; q.setAttribute('aria-pressed', (trial || S.look)[k] === it.id); sm.textContent = ''; if (it.o) sm.textContent = boss() ? on ? 'Équipé' : 'À toi seul' : 'Réservé au créateur'; else if (owned(c, it.id)) sm.textContent = on ? 'Équipé' : bought(c, it.id) ? 'Débloqué' : 'Gratuit'; else sm.append(el('i', 'coin'), document.createTextNode(fmt(it.p))); thumb(cv, sh === 'ball' ? BASE : sh === 'trail' ? { ...BASE, aid: S.look.aid } : sh === 'dunk' ? S.look : sh === 'run' ? { ...S.look, run: it.id } : clean({ ...S.look, ...(CUSTOM(k) ? { skin: 'custom' } : {}), ...bare(k, S.look), [k]: it.id }), sh, sh === 'ball' || sh === 'dunk' || sh === 'trail' ? it.id : ''); }; live.push(f); f(); }
}
const paid = c => CAT[c].filter(i => i.p).map(i => [c, c === 'pat' ? 'tp' : c, i]);
const gift = b => { if (mod.mineIs('all')) b.append(el('p', 'note', 'Tout est débloqué pour toi.')); else if (maker) b.append(el('p', 'note', 'Tu es le créateur du jeu : skins, ballons et style sont gratuits, rien que pour toi.')); };
const SHOP = [['Skins', 'full', b => { gift(b); cards(b, [...paid('skin'), ...CAT.skin.filter(i => i.o).map(i => ['skin', 'skin', i])], 'full'); }], ['Dunks', 'dunk', b => { b.append(el('p', 'note', 'Touche un dunk pour le voir en vrai avant d’acheter.')); cards(b, paid('dunk'), 'dunk'); }], ['Ballons', 'full', b => { gift(b); cards(b, paid('ball'), 'ball'); }], ['Traînées', 'full', b => { gift(b); b.append(el('h3', '', 'Derrière ton joueur'), el('p', 'note', 'Elle te suit quand tu cours, dans la couleur que tu choisis au vestiaire. Touche un style pour le voir en vrai.')); cards(b, paid('run'), 'run'); b.append(el('h3', '', 'Derrière tes tirs parfaits'), el('p', 'note', 'Touche un style pour le voir en vrai.')); cards(b, paid('trail'), 'trail'); }], ['Vêtements', 'full', b => { gift(b); cards(b, [...paid('top'), ...paid('bot'), ...paid('sg'), ...paid('pat')]); }], ['Style', 'torso', b => { gift(b); b.append(el('h3', '', 'Dans le dos')); cards(b, paid('back')); b.append(el('h3', '', 'Tête et visage')); cards(b, [...paid('hat'), ...paid('eyew'), ...paid('mouth'), ...paid('fp')]); b.append(el('h3', '', 'Bijoux')); cards(b, [...paid('neck'), ...paid('wst')]); }]];
const cur = { ward: 0, shop: 0 };
function tab(id, i) { cur[id] = i; const T = id === 'ward' ? WARD : SHOP, nav = $(id === 'ward' ? 'wtabs' : 'stabs'), b = $(id === 'ward' ? 'wbody' : 'sbody'); if (trial) { trial = null; dress(); } live = []; buybar(); nav.textContent = ''; T.forEach(([n], k) => { const q = el('button', '', n, () => { snd.click(); tab(id, k); }); q.setAttribute('role', 'tab'); q.setAttribute('aria-selected', k === i); nav.append(q); if (k === i) requestAnimationFrame(() => q.scrollIntoView({ block: 'nearest', inline: 'center' })); }); b.textContent = ''; b.scrollTop = 0; stage.view = T[i][1] === 'fback' ? 'full' : T[i][1]; stage.spin = T[i][1] === 'fback' ? Math.PI : 0; stage.aid = T[i][0] === 'Repère'; T[i][2](b); }
export const openWard = i => { creator(); show('ward'); tab('ward', i ?? cur.ward); }, openShop = i => { creator(); show('shop'); tab('shop', i ?? cur.shop); };

// ------------------------------------------------------------------ courts
const courts = {}; let going = '';
export const keepCourt = (id, p) => { courts[id] = p; };
// shows a court; the one already there stays if the new one cannot be loaded
export async function court(id, gym) {
  going = id = okMap(id); const o = id === 'gym' ? gym || myGym() : null; if (arena.id === id) { if (o) stage3(id, null, o); return true; } try { const p = courts[id] ??= await fetchPack(id); if (going !== id) return false; if (arena.id !== id) { stage3(id, p, o); snd.weather(id === 'pole'); } return true; } catch { delete courts[id]; return false; }
}
// a player who lost the right to use pictures plays in a gym without them
const myGym = () => mod.mineIs('nop') ? { ...S.gym, pc: '', pw: '' } : S.gym;
function mapCards() {
  const b = $('maps'); b.textContent = ''; for (const m of MAPS) { const q = el('button', 'map'), im = el('img'); im.src = `assets/map_${m.id}.jpg`; im.alt = ''; const nm = el('span', '', m.n); q.append(im, nm); if (m.gym) q._n = nm; q.setAttribute('role', 'radio'); q.dataset.m = m.id; b.append(q); q.onclick = async () => { snd.click(); if (S.map === m.id && arena.id === m.id) { if (m.gym) openGym(); return; } S.map = m.id; save(); mark(); q.classList.add('wait'); const ok = await court(m.id); q.classList.remove('wait'); if (!ok && going === m.id) { S.map = arena.id; save(); mark(); toast('Ce terrain n’a pas pu se charger'); } }; }
  const mark = () => { for (const q of b.children) { const on = q.dataset.m === S.map; q.setAttribute('aria-checked', on); if (q._n) q._n.textContent = on ? 'Personnaliser' : MAP.gym.n; } }; mark(); marks = mark;
}
let marks = () => {};

// ------------------------------------------------------------------ online
let link = null, find = null, foe = null, waitT = 0, botT = 0, lastBot = null; function leave() { clearTimeout(waitT); clearInterval(botT); find?.close(); find = null; link?.close(); link = null; swap?.close(); swap = null; $('lag').hidden = true; }
let swap = null; const profile = () => ({ name: S.nick || 'Joueur', look: { ...worn(), pic: myPic() }, build: pack(S.builds[S.bi]) }), myPic = () => mod.mineIs('nop') || S.look.skin !== 'custom' || !pics.mine.list.some(p => p.i === S.look.pic) ? '' : S.look.pic; const HELP = SITE ? 'Le relais du jeu en ligne ne répond pas. Vérifie ta connexion et réessaie dans un instant.' : 'Le jeu en ligne marche quand cette page est ouverte dans Claude, avec un compte connecté. Invite tes amis sur la page avec Partager : ils doivent aussi être connectés à Claude.';
function onView(title, ...nodes) { $('ontitle').textContent = title; const b = $('onbody'); b.textContent = ''; b.append(...nodes); }
const box = (...n) => { const d = el('div', 'box'); d.append(...n); return d; };
const share = () => { if (SITE) return el('span'); const t = document.createElement('claude-share'); t.hidden = true; t.append(el('button', 'btn small alt', 'Inviter un ami sur la page')); return t; };
function trouble(t, h = 'Pas de connexion') { leave(); onView('En ligne', box(el('h3', '', h), el('p', 'note', t || HELP), el('div', 'row'))); $('onbody').querySelector('.row').append(el('button', 'btn small', 'Jouer contre l’ordi', () => bot()), el('button', 'btn small alt', 'Réessayer', () => lobby())); }
// the link opens the game with the code already typed in, wherever the game has an address of its own
export const invite = () => { room(S.code); send(S.code); }; const link_ = code => SITE ? SITE + '?code=' + code : '';
export async function send(code) {
  const url = link_(code), text = `${S.map === 'gym' ? `Viens faire un 1v1 dans mon gymnase « ${S.gym.nm} » sur Hoop City !` : 'Viens jouer contre moi sur Hoop City !'} Mon code : ${code}`; try { if (navigator.share && matchMedia('(pointer: coarse)').matches) { await navigator.share({ title: 'Hoop City', text, ...(url ? { url } : {}) }); return; } } catch (e) { if (e?.name === 'AbortError') return; } copyText(url ? `${text}\n${url}` : text, 'Invitation copiée : colle-la à ton ami');
}
const copyText = (t, ok) => navigator.clipboard?.writeText(t).then(() => toast(ok), () => toast('Copie impossible : note le code')) ?? toast('Copie impossible : note le code');
const letters = code => { const c = el('div', 'code'); c.setAttribute('aria-label', 'Code ' + [...code].join(' ')); for (const x of code) c.append(el('i', '', x)); return c; };
function joinRow(cls = 'join') {
  const j = el('form', cls), i = el('input'); i.type = 'text'; i.maxLength = 4; i.placeholder = 'CODE'; i.autocomplete = 'off'; i.autocapitalize = 'characters'; i.spellcheck = false; i.setAttribute('aria-label', 'Code de ton ami'); i.oninput = () => { i.value = cleanCode(i.value); }; const g = el('button', 'btn small', 'Rejoindre'); g.type = 'submit'; j.onsubmit = e => { e.preventDefault(); if (i.value.length === 4) { i.blur(); room(i.value); } else { toast('Entre les 4 caractères du code'); i.focus(); } }; j.append(i, g); return j;
}
function codeCard() {
  const b = $('invite'); b.textContent = ''; const a = el('div', 'mine'), t = el('div'); t.append(el('small', '', 'Ton code pour inviter'), letters(S.code)); a.append(t, el('button', 'btn sun', 'Inviter', invite)); const h = el('div', 'have'); h.append(el('small', '', 'On t’a donné un code ?'), joinRow()); b.append(a, h);
}
export function arrive() { const c = cleanCode(new URLSearchParams(location.search).get('code') || ''); if (c.length !== 4) return; try { history.replaceState(null, '', location.pathname); } catch { /* the address stays */ } room(c); }
export function lobby() {
  leave(); show('online'); net.open(); live = []; const n = el('div'); n.style.width = '100%'; nickField(n); whoAmI(n);
  const own = el('div', 'row left'); own.append(el('button', 'btn sun', 'Ouvrir mon salon', () => room(S.code)), el('button', 'btn small alt', 'Changer de code', () => { S.code = newCode(); save(); lobby(); }));
  onView('Jouer avec un ami', box(el('h3', '', 'Ton code'), letters(S.code), el('p', 'note', 'Envoie ce code à ton ami, puis ouvre ton salon et attends-le.'), own), box(el('h3', '', 'Le code de ton ami'), joinRow(), share()), box(el('h3', '', '1v1 au hasard'), el('p', 'note', 'Tu tombes contre un joueur qui cherche aussi un match. Deux minutes, le meilleur score gagne.'), el('button', 'btn small', 'Trouver un match', quick)), n);
}
const waiting = (t, sub, ...more) => { const r = el('div', 'row'); r.append(el('div', 'spin'), el('h3', '', t)); onView('En ligne', box(r, sub, ...more)); };
async function quick() {
  snd.wake(); leave(); show('online'); const sub = el('p', 'note', 'Connexion au jeu en ligne…'), me = {}; let n = 0, left = 15; find = me; me.close = () => { me.dead = true; }; waiting('On cherche un adversaire', sub, el('button', 'btn small alt', 'Annuler', lobby)); const R = await net.wait(12000); if (me.dead) return; if (!R) return trouble();
  find = new Finder({ count(k) { n = k; }, error: trouble, match(m) { clearInterval(botT); find = null; join(m, null); } }); find.start();
  const txt = () => { sub.textContent = n > 0 ? `${n} joueur${n > 1 ? 's' : ''} en attente, on t’associe…` : left > 0 ? `Personne d’autre pour l’instant. Match contre un bot dans ${left} s si personne n’arrive.` : ''; }; const stay = el('button', 'btn small alt', 'Continuer à chercher', () => { left = Infinity; stay.remove(); sub.textContent = 'On continue à chercher. Garde la page ouverte.'; }); $('onbody').querySelector('.box').append(stay); txt(); botT = setInterval(() => { if (left === Infinity) { if (n) txt(); return; } if (n < 1) left--; txt(); if (left <= 0) { toast('Personne en ligne : tu joues contre un bot'); bot(); } }, 1000);
}
async function room(code) {
  snd.wake(); leave(); show('online'); const me = find = { close() { this.dead = true; } }; waiting('Ouverture du salon', el('p', 'note', 'Connexion au jeu en ligne…'), el('button', 'btn small alt', 'Annuler', lobby)); const R = await net.wait(12000); if (me.dead) return; if (!R) return trouble(); find = null; join('r-' + code.toLowerCase(), code);
}
// a random opponent never enters the private gym
function join(name, code) {
  foe = null; const mine_ = profile(), hush = SITE && !code; if (hush) mine_.look.pic = ''; const host = !!code && code === S.code, spot = !code && S.map === 'gym' ? 'park' : S.map, gym_ = spot === 'gym' ? myGym() : null, cancel = () => el('button', 'btn small alt', 'Quitter le salon', lobby); let begun = false;
  const L = link = new Link(name, { ...mine_, map: spot, gym: gym_, host }, {
    wait() { if (begun) return; if (code) { const w = el('div', 'row'); w.append(el('div', 'spin'), el('p', 'note', 'On attend ton ami')); const q = el('div', 'row left'); q.append(el('button', 'btn sun', 'Inviter', () => send(code)), el('button', 'btn small alt', 'Copier le code', () => copyText(code, 'Code copié'))); onView('Salon ouvert', box(el('h3', '', 'Code du salon'), letters(code), q, w, ...(host && gym_ ? [el('p', 'note', `Vous jouerez dans ton gymnase, « ${gym_.nm} ».`)] : []), el('p', 'note', 'Ton ami ouvre le jeu et entre ce code sur l’accueil. Le match démarre tout seul quand il arrive.'), share(), cancel())); } else { waiting('Adversaire trouvé', el('p', 'note', 'On rejoint le terrain…')); waitT = setTimeout(() => { if (!foe && link === L) quick(); }, 9000); } },
    full() { trouble('Ce salon est déjà plein. Demande un autre code ou crée ton salon.', 'Salon plein'); }, error: trouble,
    async found(o) {
      clearTimeout(waitT); foe = o; foe.tag = o.by ? await mod.tagOf(o.by) : ''; if (link !== L) return; if (item('skin', o.look.skin)?.o && !mod.isOwner(foe.tag)) o.look.skin = 'custom'; if (mod.banned(foe.tag)) return trouble('Ce joueur est banni.', 'Match annulé'); mod.met(foe.tag, o.name); const want = S.see && !hush && !mod.has(foe.tag, 'nop') ? o.look.pic : '';   // on the public site pictures are for friends who share a code, never for strangers
      if (!want) o.look.pic = ''; const theirs = o.host !== host ? o.host : o.first, map = okMap(theirs ? o.map : spot), G = map !== 'gym' ? null : theirs ? cleanGym(o.gym) : gym_, see = S.see && !hush && !mod.has(foe.tag, 'nop'); if (theirs && G && !see) G.pc = G.pw = ''; swap?.close(); swap = new pics.Swap(name, L.id, o.id, [...(!theirs && G ? [G.pc] : []), mine_.look.pic, ...(!theirs && G ? [G.pw] : [])], [want, ...(theirs && G ? [G.pc, G.pw] : [])], id => { if (link !== L) return; if (id === want && M.mode === 'net') rival.dress(foe.look); if (theirs && G && (id === G.pc || id === G.pw)) court('gym', G); });
      waiting(`${o.name} est là`, el('p', 'note', 'Le match commence…')); try { await Promise.all([ensure(o.look.skin, fetchPack), ensure(S.look.skin, fetchPack), court(map, G)]); } catch { /* falls back to the custom look */ } if (link === L) L.ready(); },
    start(boss) { begun = true; $('over').hidden = true; resetFar(); start('net', { foe: foe.look, name: foe.name, build: foe.build }); hallo(); let n = 3; const c = () => { if (link !== L || M.mode !== 'net') return; if (n > 0) { say(String(n--)); snd.tick(); setTimeout(c, 750); } else if (boss) tipoff(); }; setTimeout(c, 350); },
    data(k) { if (k.gn === L.game) receive(k); }, lost(s) { const e = $('lag'); e.hidden = !s || M.over; e.textContent = 'Connexion instable avec l’adversaire…'; },
    gone() { $('lag').hidden = true; link = null; if (M.mode === 'net' && !M.over) { toast(`${foe?.name || 'Ton adversaire'} a quitté le match`); finish(true); } else if (M.mode === 'net') { $('again').disabled = true; $('od').textContent = 'Ton adversaire est parti.'; } else if (screen === 'online') trouble('Ton adversaire a quitté le salon.', 'Il est parti'); },
    again() { if (M.over) $('od').textContent = `${foe.name} veut sa revanche !`; },
  }); L.join();
}
export function netTick(t) { if (link && M.mode === 'net') link.push({ ...packet(), gn: link.game }, t); }

// ------------------------------------------------------------------ playing
import { BOTS } from './look.js';
const STYLE = { Rico: 1, Luna: 2, Tank: 7, Kenji: 5, Zoé: 3, Dex: 6, Milo: 4, Ines: 2 };       // each bot plays its own build
function tips() { const p = store.get('plays', 0); store.set('plays', p + 1); if (p > 3) return; const c = document.body.classList; if (c.contains('touch')) hint(p % 2 ? 'Défenseur collé : *écarte-toi* avec un move avant de tirer' : '*Moves* : tourne le stick. *Alley-oop* : en courant au panier', 6); else if (c.contains('pad')) hint('*Stick droit* moves   *X* tirer   *B* dunker   *Y* alley-oop', 7); else hint('*ZQSD* courir   *Espace* tirer   *Flèches* moves   *E* dunker   *C* alley-oop', 8); }
export function bot(again) { leave(); const o = again && lastBot || pick(BOTS.filter(b => b !== lastBot)); lastBot = o; dress(); start('match', { foe: { ...o[1], dunk: pick(CAT.dunk).id }, name: `${o[0]} (bot)`, build: MODELS[STYLE[o[0]] ?? 0].b }); tips(); }
export function solo() { leave(); dress(); start('solo'); tips(); }
export function quit() { const n = M.loot || 0; M.loot = 0; leave(); $('stop').hidden = $('over').hidden = true; menu(); gain(n); show('home'); court(S.map); topbar(); hallo(); }
// report the opponent, from the pause and from the result
const reports = () => { const on = M.mode === 'net' && foe?.tag; for (const id of ['rp1', 'rp2']) reportBox($(id), on ? foe : null); };
export function topbar() { $('top').hidden = !(M.mode === 'menu' || !$('stop').hidden || !$('over').hidden); if (!$('stop').hidden || !$('over').hidden) reports(); }
export function over(won, forfeit) {
  if (!M.over) return; const net_ = M.mode === 'net', [a, b] = M.score, bonus = net_ ? (won ? (forfeit ? 100 : 250) : 80) : won ? [100, 160, 240][M.level] : 40, n = (M.loot || 0) + bonus; M.loot = 0; if (won) S.wins++; $('ot').textContent = won ? 'Gagné !' : 'Perdu'; $('os').textContent = `${a} : ${b}`; $('od').textContent = forfeit ? 'Victoire par abandon.' : won ? 'Le terrain est à toi.' : 'Prends ta revanche.'; $('ol').textContent = `+${fmt(n)} pièces`; $('again').textContent = net_ ? 'Revanche' : 'Rejouer'; $('again').disabled = net_ && !link; $('over').hidden = false; topbar(); gain(n); snd.coin(); $('again').focus({ preventScroll: true });
}
export function again() { if (M.mode === 'net') { if (!link) return; $('again').disabled = true; $('od').textContent = 'On attend l’autre joueur…'; link.ready(); } else { $('over').hidden = true; topbar(); bot(true); } }

// ------------------------------------------------------------------ gamepad focus
const top = () => !$('ban').hidden ? null : camOpen() ? $('camset') : !$('stop').hidden ? $('stop') : !$('over').hidden ? $('over') : M.mode === 'menu' ? $(screen) : null;
export const nav = {
  move(dx, dz) { const T = top(); if (!T) return; const L = [...T.querySelectorAll('button,input:not([type=color])')].filter(e => !e.disabled && e.offsetParent), a = document.activeElement; if (!L.includes(a)) { L[0]?.focus(); return; } const r = a.getBoundingClientRect(), x = r.x + r.width / 2, y = r.y + r.height / 2; let b = null, s = 1e9; for (const e of L) { if (e === a) continue; const q = e.getBoundingClientRect(), ex = q.x + q.width / 2 - x, ey = q.y + q.height / 2 - y, f = ex * dx + ey * dz, o = Math.abs(ex * dz) + Math.abs(ey * dx); if (f < 6) continue; const k = f + o * 2.4; if (k < s) { s = k; b = e; } } if (b) { b.focus(); b.scrollIntoView({ block: 'nearest', inline: 'nearest' }); snd.click(); } },
  ok() { const a = document.activeElement, T = top(); if (T && a && T.contains(a)) a.click(); else this.move(0, 1); }, back() { if (camOpen()) return closeCam(); if (!$('stop').hidden) { if (M.mode === 'menu') $('stop').hidden = true; else pause(false); topbar(); } else if (M.mode === 'menu' && screen !== 'home') home(); },
};
export function boot() {
  setCam(S.cam); $('tocam').onclick = $('stcam').onclick = () => { snd.click(); openCam(); };
  if (!S.nick) S.nick = 'Joueur' + (100 + Math.random() * 900 | 0); coins();
  $('play1').onclick = () => { quick(); }; mapCards(); codeCard(); $('playbot').onclick = () => bot(); $('playsolo').onclick = solo; $('toward').onclick = () => openWard(); $('toshop').onclick = () => openShop(); $('tobuild').onclick = () => { creator(); openBuild(); }; $('tomod').onclick = () => openMod(); $('togym').onclick = () => { snd.click(); openGym(); }; for (const b of document.querySelectorAll('.back')) b.onclick = () => { snd.click(); home(); };
  $('rand').onclick = () => { S.look = clean({ ...S.look, ...shuffle(owned), skin: 'custom' }); set('skin', 'custom'); }; $('help').onclick = () => { $('stitle').textContent = 'Commandes'; $('resume').textContent = 'Compris'; $('quit').hidden = $('stcam').hidden = true; $('stop').hidden = false; }; $('resume').onclick = () => { if (M.mode === 'menu') $('stop').hidden = true; else pause(false); topbar(); }; $('quit').onclick = $('quit2').onclick = quit; $('again').onclick = again; $('pause').onclick = () => { pause($('stop').hidden); topbar(); };
  $('mute').onclick = () => { snd.wake(); snd.set(!snd.on); }; snd.set(snd.on); const lvl = v => { M.level = v; store.set('level', v); for (const b of $('lvl').children) b.setAttribute('aria-checked', +b.dataset.v === v); }; $('lvl').onclick = e => { const b = e.target.closest('button'); if (b) { snd.click(); lvl(+b.dataset.v); } }; lvl(M.level);
  let drag = null; const c = $('c'); c.addEventListener('pointerdown', e => { if (M.mode === 'menu') drag = [e.pointerId, e.clientX, stage.spin]; }); addEventListener('pointermove', e => { if (drag && e.pointerId === drag[0]) stage.spin = drag[2] - (e.clientX - drag[1]) * .009; }); addEventListener('pointerup', () => drag = null); addEventListener('resize', () => { if (camOpen()) camPlace(); else if (M.tour) gymPlace(); else if (M.mode === 'menu') frameStage(); });
  hero.setBuild(S.builds[S.bi]); show('home');
}
