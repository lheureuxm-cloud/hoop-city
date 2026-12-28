import { $, store, lerp } from './util.js';
import { fetchPack, progress, scene as unpack } from './assets.js';
import { setup, ensure, clean, has, hasWomen } from './look.js';
import * as E from './engine.js';
import { setNav, readInput, rumble } from './input.js';
import * as UI from './ui.js';
import { net } from './net.js';
import * as MOD from './mod.js';
import * as PIC from './pics.js';
import { closeCam, nextView } from './uicam.js';
import { closeOpt } from './uiopt.js';
import { O as OPT, onOpt } from './opts.js';
const { M, hooks } = E;

hooks.menu = v => { if (!v) for (const s of [...UI.SCREENS, 'stop', 'over']) $(s).hidden = true; UI.topbar(); };
hooks.over = UI.over; hooks.pause = v => { if (v) UI.paused(); else { closeCam(true); closeOpt(true); } }; hooks.view = nextView; hooks.earn = () => {}; hooks.rumble = rumble; setNav(UI.nav);

// the options that live in the page itself
const look = () => { const b = document.body; b.classList.toggle('lefty', OPT.side === 'gauche'); b.style.setProperty('--k', OPT.size / 100); b.style.setProperty('--o', OPT.clear / 100); $('fps').hidden = OPT.fps === 'off'; };
onOpt(k => { look(); if (k === 'gfx') { const now_ = E.quality(); if (!now_) UI.toast('Tous les détails seront là au prochain lancement du jeu'); } }); look();
const mark = (b, off) => { if (b._off !== off) { b._off = off; b.classList.toggle('off', off); } }; let nf = 0, tf = 0;
let last = 0, slow = 0, n60 = 0, shook = 0;
// each button says what it does now, and fades when it can do nothing
const word = (b, t) => { if (b._t !== t) { b._t = t; b.textContent = t; } };
function buttons() { const c = E.can(), solo = M.mode === 'solo', h = c.has; word($('bA'), h || solo ? 'Tir' : c.mate ? 'Appel' : 'Contre'); word($('bB'), h || solo || c.mate ? 'Dunk' : 'Voler'); mark($('bB'), !c.dunk); mark($('bC'), !c.alley); if ($('bP').hidden === !!M.duo) $('bP').hidden = !M.duo; if (M.duo) mark($('bP'), !h); const def = !h && !c.mate; if (def !== was_) { was_ = def; document.body.classList.toggle('def', def); } }
let was_ = null;
function frame(t) {
  requestAnimationFrame(frame); const raw = (t - last) / 1000; last = t; const dt = Math.min(raw, .05); readInput(t); if (M.run || M.mode === 'menu') E.step(dt); else if (M.cam) E.glance(dt); if (M.mode !== 'menu') { buttons(); nf++; if (t - tf > 500) { if (OPT.fps === 'on') $('fps').textContent = Math.round(nf * 1000 / (t - tf)) + ' i/s'; nf = 0; tf = t; } UI.netTick(t); if (M.shake > .9 && !shook) rumble(.8, 180); shook = M.shake > .5; if ($('top').hidden === !$('stop').hidden) UI.topbar(); }
  else UI.drawThumb(); E.draw(); if (raw < .2) { slow = lerp(slow, raw, .03); if (OPT.gfx === 'auto' && ++n60 > 150 && slow > .024) { n60 = 0; slow = .016; if (E.view.ratio > 1.3) { E.view.ratio = Math.max(1, E.view.ratio * .8); E.fit(); } else if (E.Q.level) E.lower(); else if (E.view.ratio > .8) { E.view.ratio *= .85; E.fit(); } } }
}
async function boot() {
  progress(k => { if (!$('bar')) return; $('bar').firstElementChild.style.width = 3 + 97 * k + '%'; $('lt').textContent = `On lace les baskets, ${Math.round(k * 100)} %`; });
  const map = UI.S.map, [body, motion, court, ball] = await Promise.all(['body', 'motion', 'park', 'ball'].map(n => n === 'park' && map !== 'park' ? fetchPack(map, 'park').catch(() => { UI.S.map = 'park'; return fetchPack('park'); }) : fetchPack(n))); await Promise.race([Promise.all([document.fonts.load('40px Bungee'), document.fonts.load('40px Graduate')]), new Promise(f => setTimeout(f, 1800))]).catch(() => {});
  setup(body); await UI.pictures(); if (hasWomen(UI.worn())) await Promise.race([UI.ladies(), new Promise(f => setTimeout(f, 9000))]); if (!has(UI.worn().skin)) await ensure(UI.worn().skin, fetchPack).catch(() => {}); E.build({ motion, map: [UI.S.map, court, UI.S.gym] }, unpack(ball), ball.img, UI.worn()); E.menu(); UI.keepCourt(UI.S.map, court); UI.boot(); $('load').style.opacity = 0; setTimeout(() => $('load').remove(), 420); requestAnimationFrame(t => { last = t; frame(t); }); UI.cloud(); UI.creator(); UI.people(); net.open(); UI.arrive(); setTimeout(UI.ladies, 700); setTimeout(() => { for (const s of ['mascot']) ensure(s, fetchPack).catch(() => {}); }, 1500);
  // a new version of the page reloads it: a match against the computer comes back paused
  const hot = window.claude?.hot; hot?.snapshot?.(() => M.mode === 'match' && !M.over ? { score: M.score, clock: M.clock } : {}); const back = d => { if (!d || !Array.isArray(d.score)) return; UI.bot(); M.score = d.score; M.clock = d.clock; E.hud(); E.pause(true); }; hot?.ready ? hot.ready(back) : back(hot?.data);
  window.__game = { ...E, E, UI, MOD, PIC, net, clean, L: { ensure }, fetchPack, get hero() { return E.hero; }, get rival() { return E.rival; }, get ball() { return E.ball; } };
}
boot().catch(e => { console.error(e); $('lt').textContent = 'Le terrain ne s’est pas chargé. Recharge la page pour réessayer.'; });
