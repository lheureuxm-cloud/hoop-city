// Online play over the page's shared room: presence only (absolute state), so a lost message never matters.
import { clean } from './cat.js';
import { tidyBuild } from './build.js';
export const VER = 7;                                                   // both players must run the same version of the game
const CODE = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789', rid = (n = 4) => Array.from(crypto.getRandomValues(new Uint8Array(n)), b => CODE[b % CODE.length]).join('');
export const cleanCode = s => String(s).toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 4);
export const newCode = () => rid(4);
export const nick = s => typeof s === 'string' ? s.replace(/[^\p{L}\p{N} ._-]/gu, '').trim().slice(0, 12) : '';

export const net = {
  ok: () => true, room: null, ready: null, off: false, link: null, me: null,
  open() { this.ready ??= (async () => { try { this.room = await window.claude?.use?.('room') ?? null; } catch { this.room = null; } this.off = !this.room; if (this.room) this.room.onConnection?.(() => {}, () => { this.off = true; }); return this.room; })(); return this.ready; },
  // resolves with the room, or null when it is not there within `ms`
  async wait(ms) { return Promise.race([this.open(), new Promise(r => setTimeout(() => r(this.room), ms))]); },
};
const ID = s => typeof s === 'string' && /^[A-Z0-9]{6,8}$/.test(s);
const alive = (p, ms = 7000) => Date.now() - p.updatedAt < ms;
const why = e => e?.code === 'not_permitted' || e?.code === 'not_granted' || e?.code === 'revoked' ? 'Le jeu en ligne n’est pas autorisé pour ce compte.' : e?.code === 'limit_reached' ? 'Trop de salons ouverts. Réessaie dans un instant.' : 'La connexion au salon a échoué. Réessaie.';

/** Two players in one named room. on = { wait(code), full(), found({name, look, build, by, id}), start(boss), data(packet), lost(sec), gone(), again(n), error(text) } */
export class Link {
  constructor(name, prof, on) { this.name = name; this.prof = prof; this.on = on; this.t0 = Date.now(); this.id = rid(8); this.other = null; this.live = false; this.dead = false; this.q = 0; this.last = 0; this.seen = 0; this.game = 0; this.state = {}; }
  async join() {
    let R; try { R = await net.room.join(this.name); } catch (e) { if (!this.dead) this.on.error(why(e)); return; } if (this.dead) return R.leave(); this.R = R; this.joined = Date.now(); this.send({ hc: VER, id: this.id, t0: this.t0, nm: this.prof.name, lk: this.prof.look, bd: this.prof.build, mp: this.prof.map, gy: this.prof.gym || null, ho: this.prof.host ? 1 : 0, rd: 0, gm: 0 });
    this.stop = R.onPeers(c => this.peers(c.peers), e => { if (!this.dead) { this.close(); this.on.error(why(e)); } }); this.beat = setInterval(() => this.tick(), 500); this.on.wait?.();
  }
  send(o) { Object.assign(this.state, o); this.R?.presence(o).catch(() => {}); }
  peers(list) {
    if (this.dead) return; if (!list.some(p => p.sameTab)) return; const P = list.filter(p => p.kind !== 'agent' && (p.sameTab || p.presence?.hc === VER && p.presence.bye !== 1 && ID(p.presence.id) && net.ok(p))).map(p => ({ p, id: p.sameTab ? this.id : p.presence.id, t: p.sameTab ? this.t0 : +p.presence.t0 || 0 })).sort((a, b) => a.t - b.t || (a.id < b.id ? -1 : 1)).map(o => o.p), i = P.findIndex(p => p.sameTab);
    const taken = p => p?.presence.op && p.presence.op !== this.id; if (!this.other) { const o = P[1 - i]; if (i > 1 || taken(o)) { if (!this.fullT) this.fullT = Date.now(); return; } this.fullT = 0; if (!o || !alive(o, 12000) || Date.now() - this.joined < 1300) return; this.other = o.presence.id; this.boss = this.id < this.other; this.send({ op: this.other }); this.seen = Date.now(); this.on.found({ name: nick(o.presence.nm) || 'Adversaire', look: clean(o.presence.lk), build: tidyBuild(o.presence.bd), by: o.by, id: this.other, map: o.presence.mp, gym: o.presence.gy, host: o.presence.ho === 1, first: i > 0 }); }
    const o = list.filter(p => !p.sameTab && p.presence?.id === this.other).sort((a, b) => b.updatedAt - a.updatedAt)[0]; if (!o) { if (!this.goneT) this.goneT = Date.now(); return; } this.goneT = 0; if (o.updatedAt !== this.stamp) { this.stamp = o.updatedAt; this.seen = Date.now(); }
    const d = o.presence; if (!net.ok(o)) return this.lose(); if (!this.live && taken(o)) { this.close(); return this.on.full(); } this.rd = +d.rd || 0; this.gm = +d.gm || 0; if (d.bye === 1) return this.lose(); if (d.k && typeof d.k === 'object') this.on.data(d.k); this.check();
  }
  check() { if (this.other && this.state.rd > this.game && this.rd > this.game) { this.game = Math.min(this.state.rd, this.rd); this.live = true; this.on.start(this.boss); } else if (this.other && this.live && this.rd > this.state.rd) this.on.again?.(); }
  ready() { this.send({ rd: this.game + 1 }); this.check(); }                  // loaded, or wants a rematch
  tick() {
    if (this.dead) return; if (this.fullT && Date.now() - this.fullT > 2500) { this.close(); return this.on.full(); } this.send({ hb: (this.hb = (this.hb || 0) + 1) }); if (!this.other && this.R) this.peers(this.R.peers()); if (!this.other) return; const s = Math.max(Date.now() - this.seen, this.goneT ? Date.now() - this.goneT + 4000 : 0) / 1000; if (s > 2.5) this.on.lost?.(s); else if (this.wasLost) this.on.lost?.(0); this.wasLost = s > 2.5; if (s > 9) this.lose();
  }
  push(k, t) { if (this.dead || t - this.last < 62) return; this.last = t; this.send({ k: { ...k, q: ++this.q } }); }
  lose() { if (this.dead) return; this.close(); this.on.gone(); }
  close() { if (this.dead) return; this.dead = true; clearInterval(this.beat); this.stop?.(); const R = this.R; if (R) { R.presence({ bye: 1, k: null }).catch(() => {}); setTimeout(() => R.leave().catch(() => {}), 400); } }
}

/** Random opponent: everyone waiting is ranked the same way on every screen, neighbours pair up and confirm. */
export class Finder {
  constructor(on) { this.on = on; this.t = Date.now(); this.id = rid(6); this.dead = false; }
  async start() {
    let R; try { R = await net.room.join('file-2k' + VER); } catch (e) { if (!this.dead) this.on.error(why(e)); return; } if (this.dead) return R.leave(); this.R = R; R.presence({ w: this.t, id: this.id, of: null, ac: null }).catch(() => {}); this.stop = R.onPeers(c => { this.list = c.peers; this.look(); }, e => { if (!this.dead) { this.close(); this.on.error(why(e)); } }); this.beat = setInterval(() => { R.presence({ hb: Date.now() }).catch(() => {}); this.look(); }, 900);
  }
  look() {
    if (this.dead || !this.list) return; if (!this.list.some(p => p.sameTab)) return; const W = this.list.filter(p => p.kind !== 'agent' && (p.sameTab || p.presence?.w > 0 && ID(p.presence.id) && alive(p, 5000) && net.ok(p))).map(p => ({ peer: p.sameTab ? this.id : p.presence.id, d: p.sameTab ? { w: this.t, of: this.of, ac: this.ac } : p.presence, mine: p.sameTab })).sort((a, b) => a.d.w - b.d.w || (a.peer < b.peer ? -1 : 1)); this.on.count?.(W.length - 1);
    const i = W.findIndex(p => p.mine), o = W[i % 2 ? i - 1 : i + 1]; if (!o) { if (this.of) this.offer(null); return; }
    if (i % 2 === 0) { if (this.of?.to !== o.peer) { this.offer({ to: o.peer, m: rid(6).toLowerCase() }); this.since = Date.now(); } else if (o.d.ac === this.of.m) this.done(this.of.m); else if (Date.now() - this.since > 5000) { this.t = Date.now(); this.offer(null); this.R.presence({ w: this.t }).catch(() => {}); } }
    else { const f = o.d.of; if (f && f.to === this.id && /^[a-z0-9]{6}$/.test(f.m)) { if (this.ac !== f.m) { this.ac = f.m; this.R.presence({ ac: f.m }).catch(() => {}); setTimeout(() => this.done(f.m), 700); } } }
  }
  offer(o) { this.of = o; this.R.presence({ of: o }).catch(() => {}); }
  done(m) { if (this.dead) return; this.close(700); this.on.match('m-' + m); }
  close(ms = 0) { if (this.dead) return; this.dead = true; clearInterval(this.beat); this.stop?.(); const R = this.R; if (R) setTimeout(() => R.leave().catch(() => {}), ms); }
}
