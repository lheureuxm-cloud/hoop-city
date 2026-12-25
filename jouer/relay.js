// Online play for the public site: the same small "room" the game already speaks, carried by free public MQTT relays.
// Every player has a key pair made in their own browser: the public half is who they are, so nobody can pass for someone else.
// What the creator and the moderators decide are small signed papers that the relays keep, and that every page checks, copies and puts back if one goes missing.
(() => {
  const q = new URLSearchParams(location.search), local = /^(localhost|127\.0\.0\.1)$/.test(location.hostname), own = local && q.get('relais'), RELAYS = own ? own.split(',') : ['wss://broker.emqx.io:8084/mqtt', 'wss://broker.hivemq.com:8884/mqtt', 'wss://test.mosquitto.org:8081/mqtt'];
  const BOSS = local && q.get('patron') || 'ucozmnwHdPz-LN6o97O0Ftsx3dBRPtjGbKw2KRVt5ZY.cHsZt66G3f00efOFJcRDMjVdmyPuyJHYkZwXHotpkBM';       // the creator's public key. The secret one is only in their hands, never in these files
  const ROOT = 'hoopcity-1v1/3/', TE = new TextEncoder(), TD = new TextDecoder(), me = Array.from(crypto.getRandomValues(new Uint8Array(8)), b => b.toString(16).padStart(2, '0')).join(''), rooms = new Map(), papers = new Map();
  const get = k => { try { return JSON.parse(localStorage.getItem('hoopcity.' + k)); } catch { return null; } }, put = (k, v) => { try { v == null ? localStorage.removeItem('hoopcity.' + k) : localStorage.setItem('hoopcity.' + k, JSON.stringify(v)); } catch { /* private window */ } };

  // ------------------------------------------------------------------ who is who
  const EC = { name: 'ECDSA', namedCurve: 'P-256' }, SG = { name: 'ECDSA', hash: 'SHA-256' }, PUB = /^[\w-]{43}\.[\w-]{43}$/, SEC = /^[\w-]{43}$/, b64 = u => btoa(String.fromCharCode(...new Uint8Array(u))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''), un = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
  const key = (pub, d) => { const [x, y] = pub.split('.'); return crypto.subtle.importKey('jwk', { kty: 'EC', crv: 'P-256', x, y, ...(d ? { d } : {}) }, EC, false, [d ? 'sign' : 'verify']); }, keys = new Map(), known = p => { if (!keys.has(p)) { if (keys.size > 600) keys.clear(); keys.set(p, key(p)); } return keys.get(p); };
  const check = async (pub, sig, text) => { try { return PUB.test(pub) && typeof sig === 'string' && sig.length < 100 && await crypto.subtle.verify(SG, await known(pub), un(sig), TE.encode(text)); } catch { return false; } }, seal = async (k, text) => b64(await crypto.subtle.sign(SG, k, TE.encode(text)));
  const pair = async (pub, d) => { try { if (!PUB.test(pub) || !SEC.test(d)) return null; const k = await key(pub, d); return await check(pub, await seal(k, 'moi'), 'moi') ? { pub, key: k } : null; } catch { return null; } };
  // the creator's own link ends with their secret key: kept in this browser, wiped from the address at once
  const grab = () => { const m = /^#createur=([\w-]{43})$/.exec(location.hash); if (!m) return false; put('createur', m[1]); try { sessionStorage.setItem('hoop.lien', '1'); } catch { /* no matter */ } history.replaceState(null, '', location.pathname + location.search); return true; }; grab(); addEventListener('hashchange', () => { if (grab()) location.reload(); });
  let boss = false; const self = (async () => {
    const d = get('createur'); let link = false; try { link = sessionStorage.getItem('hoop.lien') === '1'; sessionStorage.removeItem('hoop.lien'); } catch { /* no matter */ }
    if (d) { const p = await pair(BOSS, d); if (p) { boss = true; if (link) window.HOOP_NOTE = 'ok'; return p; } put('createur', null); if (link) window.HOOP_NOTE = 'faux'; }
    let m = get('moi'), p = m && await pair(m.k, m.d); if (!p) { const j = await crypto.subtle.exportKey('jwk', (await crypto.subtle.generateKey(EC, true, ['sign', 'verify'])).privateKey); const o = get('moi'); if (o && (p = await pair(o.k, o.d))) return p; m = { k: j.x + '.' + j.y, d: j.d }; put('moi', m); p = await pair(m.k, m.d); } return p;
  })(), sign = async text => seal((await self).key, text);

  // ------------------------------------------------------------------ the relays
  const str = s => { const b = TE.encode(s); return [b.length >> 8, b.length & 255, ...b]; };
  const pack = (head, ...parts) => { const n = []; let l = parts.reduce((a, p) => a + p.length, 0), i = 1; const all = l; do { let b = l % 128; l = l / 128 | 0; if (l) b |= 128; n.push(b); } while (l); const u = new Uint8Array(1 + n.length + all); u[0] = head; u.set(n, 1); i += n.length; for (const p of parts) { u.set(p, i); i += p.length; } return u; };
  class Relay {
    constructor(url, i) { this.url = url; this.i = i; this.up = false; this.wait = 1500; this.pid = 1; this.open(); }
    open() {
      let w; try { w = this.w = new WebSocket(this.url, 'mqtt'); } catch { return; } w.binaryType = 'arraybuffer'; this.buf = new Uint8Array(0); let slow = setTimeout(() => { slow = setTimeout(() => w.close(), 2500); }, 7000);      // in two steps: a busy phone still gets to read an answer that has arrived
      w.onopen = () => w.send(pack(0x10, [...str('MQTT'), 4, 2, 0, 40, ...str('hc' + me + this.i)]));
      w.onmessage = e => { const a = new Uint8Array(e.data), b = new Uint8Array(this.buf.length + a.length); b.set(this.buf); b.set(a, this.buf.length); this.buf = b; this.read(() => { clearTimeout(slow); this.up = true; this.wait = 1500; for (const r of rooms.values()) { if (r.on) this.sub(r.name); r.dirty = true; } for (const p of papers.values()) p.ask(this); tell(); }); };
      w.onclose = w.onerror = () => { clearTimeout(slow); if (this.w !== w) return; this.w = null; this.up = false; clearInterval(this.ping); tell(); setTimeout(() => this.open(), this.wait = Math.min(this.wait * 1.8, 60000)); };
    }
    read(ready) {
      for (;;) { const b = this.buf; if (b.length < 2) return; let l = 0, i = 1, m = 1; for (;; i++) { if (i >= b.length) return; if (i > 4) return this.w?.close(); l += (b[i] & 127) * m; m *= 128; if (!(b[i] & 128)) break; } i++; if (l > 90000) return this.w?.close(); if (b.length < i + l) return; const t = b[0] >> 4, p = b.subarray(i, i + l); this.buf = b.slice(i + l);
        if (t === 2) { if (p[1] !== 0) return this.w?.close(); clearInterval(this.ping); this.ping = setInterval(() => this.w?.readyState === 1 && this.w.send(pack(0xc0, [])), 25000); ready(); } else if (t === 3) { const n = p[0] << 8 | p[1]; got(TD.decode(p.subarray(2, 2 + n)), p.subarray(2 + n), this.i); } }
    }
    sub(name) { if (this.up) { this.pid = this.pid % 65000 + 1; this.w.send(pack(0x82, [this.pid >> 8, this.pid & 255, ...str(ROOT + name), 0])); } }
    unsub(name) { if (this.up) { this.pid = this.pid % 65000 + 1; this.w.send(pack(0xa2, [this.pid >> 8, this.pid & 255, ...str(ROOT + name)])); } }
    pub(name, text, keep) { if (this.up && (keep || this.w.bufferedAmount < 60000)) this.w.send(pack(keep ? 0x31 : 0x30, str(ROOT + name), TE.encode(text))); }
  }
  let R = null; const tell = () => { for (const f of waiters.splice(0)) f(); }, waiters = [], up = () => R.some(r => r.up), start = () => R ??= RELAYS.map((u, i) => new Relay(u, i));
  // waits for a relay; only the time when the page was awake counts, not the seconds a slow phone spends loading the court
  const ready = async ms => { start(); for (let n = 0; !up(); n++) { if (n * 400 > ms) return false; await Promise.race([new Promise(r => waiters.push(r)), new Promise(r => setTimeout(r, 400))]); } return true; };

  // ------------------------------------------------------------------ rooms
  // the message of one player: who, how many so far, everything they show
  function got(topic, body, from) {
    if (!topic.startsWith(ROOT)) return; const n = topic.slice(ROOT.length); if (n.startsWith('doc/')) { papers.get(n.slice(4))?.take(body, from); return; }
    const r = rooms.get(n); if (!r || !r.on || body.length > 6000) return; let m; try { m = JSON.parse(TD.decode(body)); } catch { return; } if (!m || typeof m.p !== 'string' || !/^[0-9a-f]{16}$/.test(m.p) || m.p === me || !Number.isInteger(m.s)) return;
    if (r.big) { if (typeof m.j !== 'string' || m.j.length > 1500 || r.set.get(m.p)?.s >= m.s || r.busy > 40) return; r.busy++; check(m.k, m.g, `HC3|${n}|${m.p}|${m.s}|${m.j}`).then(v => { r.busy--; const o = r.who.get(m.p); if (!v || o && o !== m.k) return; try { m.d = JSON.parse(m.j); } catch { return; } meet(r, m); enter(r, m, from); }); return; }
    if (m.x) { if (r.set.delete(m.p)) r.fire(); return; } if (r.who.has(m.p)) return enter(r, m, from);
    if (typeof m.k !== 'string' || r.busy > 12) return; r.busy++; check(m.k, m.g, `HC3|${n}|${m.p}`).then(v => { r.busy--; if (v) { if (!r.who.has(m.p)) meet(r, m); enter(r, m, from); } });
  }
  const meet = (r, m) => { r.who.set(m.p, m.k); if (r.who.size > 900) r.who.delete(r.who.keys().next().value); };
  function enter(r, m, from) {
    if (rooms.get(r.name) !== r || typeof m.d !== 'object' || !m.d || Array.isArray(m.d)) return; const o = r.set.get(m.p), now = Date.now(); if (!o) { if (r.set.size > (r.big ? 500 : 40)) return; r.dirty = r.fresh = !r.big || r.dirty; } if (o) { o.via[from] = now; if (o.s >= m.s) return; }
    r.set.set(m.p, { s: m.s, via: { ...o?.via, [from]: now }, v: Object.freeze({ peer: m.p, by: r.who.get(m.p), isMe: false, sameTab: false, kind: 'viewer', guest: false, presence: m.d, updatedAt: now }) }); r.fire();
  }
  async function join(name) {
    if (!/^[a-z0-9][a-z0-9_.-]{0,47}$/.test(name)) throw Object.assign(new Error('nom'), { code: 'invalid_argument' }); const big = name.startsWith('hall-'); start(); if (!big && !await ready(9000)) throw Object.assign(new Error('relais'), { code: 'unavailable' });
    const who = await self, proof = big ? null : await sign(`HC3|${name}|${me}`), pres = {}, r = { name, big, on: !big, busy: 0, who: new Map(), set: new Map(), dirty: true, fresh: true, s: Math.floor(Date.now() / 100) % 1e9 * 1000, h: null, last: 0, fire() { if (!this.h || this.q) return; this.q = true; setTimeout(() => { this.q = false; this.h?.({ peers: all(), joined: [], left: [], updated: [] }); }, big ? 150 : 0); } }, all = () => [{ peer: me, by: who.pub, isMe: true, sameTab: true, kind: 'viewer', guest: false, presence: pres, updatedAt: Date.now() }, ...[...r.set.values()].map(o => o.v)];
    // the hall: everybody says now and then that they are there, signed; only the creator and the moderators listen
    const call = async () => { r.last = Date.now(); r.dirty = false; const s = ++r.s, j = JSON.stringify(pres), t = JSON.stringify({ p: me, s, j, k: who.pub, g: await sign(`HC3|${name}|${me}|${s}|${j}`) }); for (const k of R) k.pub(name, t); };
    // two players who both hear each other on one relay use that one only; a reminder still goes everywhere once a second, with the proof of who is talking
    const beat = big ? setInterval(() => { if (up() && Date.now() - r.last > (r.dirty ? 1500 : 12000)) call(); }, 300) : setInterval(() => { const now = Date.now(); if (!r.dirty && now - r.last < 2000) return; let all_ = r.fresh || now - (r.wide || 0) > 1000; const show = all_; r.fresh = false; const U = R.filter(k => k.up); let one = null; if (r.set.size) one = U.find(k => [...r.set.values()].every(o => now - (o.via[k.i] || 0) < 3000)); if (!one) all_ = true; if (show) r.wide = now; r.dirty = false; r.last = now; const t = JSON.stringify({ p: me, s: ++r.s, d: pres, ...(show ? { k: who.pub, g: proof } : {}) }); for (const k of all_ ? U : [one]) k.pub(name, t); }, 40), dust = setInterval(() => { let n = 0; for (const [k, o] of r.set) if (Date.now() - o.v.updatedAt > (big ? 40000 : 15000)) { r.set.delete(k); n++; } if (n) r.fire(); }, 2000);
    rooms.set(name, r); if (r.on) for (const k of R) k.sub(name);
    return { name, listen(v) { if (!big || r.on === !!v) return; r.on = !!v; for (const k of R) v ? k.sub(name) : k.unsub(name); if (!v) { r.set.clear(); r.fire(); } }, async presence(p) { const was = big && JSON.stringify(pres); for (const k in p) if (p[k] === null) delete pres[k]; else pres[k] = JSON.parse(JSON.stringify(p[k])); if (!big || was !== JSON.stringify(pres)) r.dirty = true; }, peers: all, onPeers(f) { r.h = f; r.fire(); return () => { r.h = null; }; }, connected: up, onConnection: () => () => {}, async leave() { clearInterval(beat); clearInterval(dust); const t = JSON.stringify({ p: me, s: ++r.s, x: 1 }); for (const k of R) { if (!big) k.pub(name, t); if (rooms.get(name) === r) k.unsub(name); } if (rooms.get(name) === r) rooms.delete(name); } };
  }

  // ------------------------------------------------------------------ signed papers
  // { t: when, d: text, g: signature }. The newest one wins; a relay that lost it, or was given a false or an old one, is given it back.
  class Paper {
    constructor(name, by) { this.name = name; this.by = by; this.cur = null; this.at = {}; this.out = {}; this.due = {}; this.sure = false; this.subs = new Set(); papers.set(name, this); start(); this.boot = (async () => { const c = get('doc.' + name); if (c && await this.good(c) && c.t > (this.cur?.t || 0)) this.cur = c; this.mine = (await self).pub === by; for (const k of R) if (k.up) this.ask(k); })(); }
    good(c) { return !!c && Number.isInteger(c.t) && c.t < Date.now() + 1728e5 && typeof c.d === 'string' && c.d.length < 60000 && check(this.by, c.g, `HC3|doc|${this.name}|${c.t}|${c.d}`); }
    view(c = this.cur, old = false) { return { exists: !!c, data: () => c ? JSON.parse(c.d) : {}, metadata: { fromCache: !this.sure }, old }; }
    fire(c, old) { for (const f of this.subs) f(this.view(c, old)); }
    ask(k) { this.at[k.i] = 0; k.sub('doc/' + this.name); this.heal(k.i); if (!this.sure) setTimeout(() => { if (!this.sure) { this.sure = true; this.fire(); } }, 4500); }
    async take(body, i) {
      let c = null; if (body.length) try { c = JSON.parse(TD.decode(body)); } catch { /* not ours */ } const n = this.cur; if (c && n && c.t === n.t && c.g === n.g) { this.at[i] = c.t; if (!this.sure) { this.sure = true; this.fire(); } return; } if (this.load > 6) return; this.load = (this.load || 0) + 1; const v = await this.good(c); this.load--;
      if (!v) { this.at[i] = 0; return this.heal(i); } this.at[i] = c.t; if (c.t > (this.cur?.t || 0)) { this.cur = { t: c.t, d: c.d, g: c.g }; put('doc.' + this.name, this.cur); this.sure = true; this.fire(); for (const k of R) this.heal(k.i); } else if (c.t < this.cur.t) { if (this.mine) this.fire(c, true); this.heal(i); }
    }
    heal(i) { if (this.due[i]) return; this.due[i] = setTimeout(() => { this.due[i] = 0; const c = this.cur, k = R[i], now = Date.now(); if (!c || !k.up || (this.at[i] || 0) >= c.t) return; if (now - (this.out[i] || 0) < (this.mine ? 4000 : 45000)) return this.heal(i); this.send(k); }, this.mine ? 2500 : 5000 + Math.random() * 12000); }
    send(k) { this.out[k.i] = Date.now(); k.pub('doc/' + this.name, JSON.stringify(this.cur), true); }
    async set(v) { if ((await self).pub !== this.by) throw Object.assign(new Error('droits'), { code: 'not_permitted' }); await this.boot; const d = JSON.stringify(v); if (d.length > 55000) throw Object.assign(new Error('taille'), { code: 'limit_reached' }); for (;;) { const t = Math.max(Date.now(), (this.cur?.t || 0) + 1), g = await sign(`HC3|doc|${this.name}|${t}|${d}`); if (t <= (this.cur?.t || 0)) continue; this.cur = { t, d, g }; break; } put('doc.' + this.name, this.cur); for (const k of R) if (k.up) this.send(k); }
  }
  const db = { doc(path, by = BOSS) {
    if (path === 'mod/players') return { set: async v => put('vus', v), onSnapshot(f) { f({ exists: true, data: () => get('vus') || {}, metadata: { fromCache: false } }); return () => {}; } };      // who came by: only on the creator's own device
    if (!/^mod\/(staff|list|o-[A-Z2-9]{6})$/.test(path) || !PUB.test(by)) throw Object.assign(new Error('chemin'), { code: 'not_permitted' }); const n = path.slice(4); let p = papers.get(n); if (!p || p.by !== by) p = new Paper(n, by); return { set: v => p.set(v), onSnapshot(f) { p.boot.then(() => { p.subs.add(f); f(p.view()); }); return () => p.subs.delete(f); } };
  } }, isBoss = async () => { await self; return boss; };
  window.HOOP_SITE = location.origin + location.pathname.replace(/index\.html$/, ''); window.HOOP_KEY = BOSS;
  window.claude = { use: async n => n === 'room' ? { join, onConnection: () => () => {} } : n === 'user' ? { id: async () => (await self).pub, isOwner: isBoss, canEdit: isBoss } : n === 'db' ? db : null };
  navigator.storage?.persist?.().catch(() => {});
})();
