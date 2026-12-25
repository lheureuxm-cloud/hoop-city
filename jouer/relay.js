// Online play for the public site: the same small "room" the game already speaks, carried by free public MQTT relays.
// Nothing is stored anywhere. Every message is signed as belonging to a room, checked and size-limited when it comes in.
(() => {
  const q = new URLSearchParams(location.search), own = q.get('relais'), RELAYS = own && /^(localhost|127\.0\.0\.1)$/.test(location.hostname) ? own.split(',') : ['wss://broker.emqx.io:8084/mqtt', 'wss://broker.hivemq.com:8884/mqtt', 'wss://test.mosquitto.org:8081/mqtt'];
  const ROOT = 'hoopcity-1v1/2/', TE = new TextEncoder(), TD = new TextDecoder(), me = Array.from(crypto.getRandomValues(new Uint8Array(8)), b => b.toString(16).padStart(2, '0')).join(''), rooms = new Map();
  const str = s => { const b = TE.encode(s); return [b.length >> 8, b.length & 255, ...b]; };
  const pack = (head, body) => { const n = []; let l = body.length; do { let b = l % 128; l = l / 128 | 0; if (l) b |= 128; n.push(b); } while (l); const u = new Uint8Array(1 + n.length + body.length); u[0] = head; u.set(n, 1); u.set(body, 1 + n.length); return u; };
  class Relay {
    constructor(url, i) { this.url = url; this.i = i; this.up = false; this.wait = 1500; this.pid = 1; this.open(); }
    open() {
      let w; try { w = this.w = new WebSocket(this.url, 'mqtt'); } catch { return; } w.binaryType = 'arraybuffer'; this.buf = new Uint8Array(0); const slow = setTimeout(() => w.close(), 9000);
      w.onopen = () => w.send(pack(0x10, [...str('MQTT'), 4, 2, 0, 40, ...str('hc' + me + this.i)]));
      w.onmessage = e => { const a = new Uint8Array(e.data), b = new Uint8Array(this.buf.length + a.length); b.set(this.buf); b.set(a, this.buf.length); this.buf = b; this.read(() => { clearTimeout(slow); this.up = true; this.wait = 1500; for (const r of rooms.values()) this.sub(r.name); tell(); }); };
      w.onclose = w.onerror = () => { clearTimeout(slow); if (this.w !== w) return; this.w = null; this.up = false; clearInterval(this.ping); tell(); setTimeout(() => this.open(), this.wait = Math.min(this.wait * 1.8, 60000)); };
    }
    read(ready) {
      for (;;) { const b = this.buf; if (b.length < 2) return; let l = 0, i = 1, m = 1; for (;; i++) { if (i >= b.length) return; if (i > 4) return this.w?.close(); l += (b[i] & 127) * m; m *= 128; if (!(b[i] & 128)) break; } i++; if (l > 60000) return this.w?.close(); if (b.length < i + l) return; const t = b[0] >> 4, p = b.subarray(i, i + l); this.buf = b.slice(i + l);
        if (t === 2) { if (p[1] !== 0) return this.w?.close(); clearInterval(this.ping); this.ping = setInterval(() => this.w?.readyState === 1 && this.w.send(pack(0xc0, [])), 25000); ready(); } else if (t === 3) { const n = p[0] << 8 | p[1]; got(TD.decode(p.subarray(2, 2 + n)), p.subarray(2 + n), this.i); } }
    }
    sub(room) { if (this.up) { this.pid = this.pid % 65000 + 1; this.w.send(pack(0x82, [this.pid >> 8, this.pid & 255, ...str(ROOT + room), 0])); } }
    unsub(room) { if (this.up) { this.pid = this.pid % 65000 + 1; this.w.send(pack(0xa2, [this.pid >> 8, this.pid & 255, ...str(ROOT + room)])); } }
    pub(room, text) { if (this.up && this.w.bufferedAmount < 60000) this.w.send(pack(0x30, [...str(ROOT + room), ...TE.encode(text)])); }
  }
  let R = null; const tell = () => { for (const f of waiters.splice(0)) f(); }, waiters = [], up = () => R.some(r => r.up);
  const ready = async ms => { R ??= RELAYS.map((u, i) => new Relay(u, i)); const end = Date.now() + ms; while (!up()) { if (Date.now() > end) return false; await Promise.race([new Promise(r => waiters.push(r)), new Promise(r => setTimeout(r, 400))]); } return true; };
  // the message of one player: who, how many so far, everything they show
  function got(topic, body, from) {
    const r = topic.startsWith(ROOT) && rooms.get(topic.slice(ROOT.length)); if (!r || body.length > 6000) return; let m; try { m = JSON.parse(TD.decode(body)); } catch { return; } if (!m || typeof m.p !== 'string' || !/^[0-9a-f]{16}$/.test(m.p) || m.p === me || !Number.isInteger(m.s)) return;
    if (m.x) { if (r.set.delete(m.p)) r.fire(); return; } if (typeof m.d !== 'object' || !m.d || Array.isArray(m.d)) return; const o = r.set.get(m.p), now = Date.now(); if (!o) { if (r.set.size > 40) return; r.dirty = r.fresh = true; } if (o) { o.via[from] = now; if (o.s >= m.s) return; } r.set.set(m.p, { s: m.s, via: { ...o?.via, [from]: now }, v: Object.freeze({ peer: m.p, by: null, isMe: false, sameTab: false, kind: 'viewer', guest: true, presence: m.d, updatedAt: now }) }); r.fire();
  }
  async function join(name) {
    if (!/^[a-z0-9][a-z0-9_.-]{0,47}$/.test(name)) throw Object.assign(new Error('nom'), { code: 'invalid_argument' }); if (!await ready(9000)) throw Object.assign(new Error('relais'), { code: 'unavailable' });
    const pres = {}, r = { name, set: new Map(), dirty: true, fresh: true, s: Math.floor(Date.now() / 100) % 1e9 * 1000, h: null, last: 0, fire() { if (!this.h || this.q) return; this.q = true; setTimeout(() => { this.q = false; this.h?.({ peers: all(), joined: [], left: [], updated: [] }); }, 0); } }, all = () => [{ peer: me, by: null, isMe: true, sameTab: true, kind: 'viewer', guest: true, presence: pres, updatedAt: Date.now() }, ...[...r.set.values()].map(o => o.v)];
    // two players who both hear each other on one relay use that one only; a reminder still goes everywhere once a second
    const beat = setInterval(() => { const now = Date.now(); if (!r.dirty && now - r.last < 2000) return; let all_ = r.fresh || now - (r.wide || 0) > 1000; r.fresh = false; const U = R.filter(k => k.up); let one = null; if (r.set.size) one = U.find(k => [...r.set.values()].every(o => now - (o.via[k.i] || 0) < 3000)); if (!one) all_ = true; if (all_) r.wide = now; r.dirty = false; r.last = now; const t = JSON.stringify({ p: me, s: ++r.s, d: pres }); for (const k of all_ ? U : [one]) k.pub(name, t); }, 40), dust = setInterval(() => { let n = 0; for (const [k, o] of r.set) if (Date.now() - o.v.updatedAt > 15000) { r.set.delete(k); n++; } if (n) r.fire(); }, 2000);
    rooms.set(name, r); for (const k of R) k.sub(name);
    return { name, async presence(p) { for (const k in p) if (p[k] === null) delete pres[k]; else pres[k] = JSON.parse(JSON.stringify(p[k])); r.dirty = true; }, peers: all, onPeers(f) { r.h = f; r.fire(); return () => { r.h = null; }; }, connected: up, onConnection: () => () => {}, async leave() { clearInterval(beat); clearInterval(dust); const t = JSON.stringify({ p: me, s: ++r.s, x: 1 }); for (const k of R) { k.pub(name, t); if (rooms.get(name) === r) k.unsub(name); } if (rooms.get(name) === r) rooms.delete(name); } };
  }
  window.HOOP_SITE = location.origin + location.pathname.replace(/index\.html$/, ''); window.claude = { use: async n => n === 'room' ? { join, onConnection: () => () => {} } : null };
  navigator.storage?.persist?.().catch(() => {});
})();
