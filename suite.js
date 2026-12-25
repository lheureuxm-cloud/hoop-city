// Moving in. The game used to live at another address, and a browser keeps a progress per address: the old pages send each
// player here with everything they had, in pieces after the # (that part of an address never leaves the browser).
(() => {
  const OLD = 'https://lheureuxm-cloud.github.io/hoop-city/', P = 'hoopcity.', m = /^#suite=(\d{1,2})\.(\d{1,2})\.([a-z0-9]{4,24})\.([\w-]*)$/.exec(location.hash); if (!m) return; history.replaceState(null, '', location.pathname + location.search);
  // only the old address may do this: a link made by somebody else changes nothing
  let from = ''; try { from = new URL(document.referrer).origin; } catch { /* no referrer */ } if (from !== new URL(OLD).origin || from === location.origin) return;
  const read = k => { try { return JSON.parse(localStorage.getItem(P + k)); } catch { return null; } }, seen = read('venu'), i = +m[1], n = +m[2], s = m[3]; if (seen?.s === s) return;   // already here
  try {
    let bag = i ? JSON.parse(sessionStorage.getItem('hoop.suite')) : { s, p: [] }; if (bag?.s !== s || bag.p.length !== i) return; bag.p.push(m[4]);
    if (i + 1 < n) { sessionStorage.setItem('hoop.suite', JSON.stringify(bag)); const q = new URLSearchParams(location.search); q.set('suite', i + 1); location.replace(OLD + (/\/jouer\/(index\.html)?$/.test(location.pathname) ? 'jouer/' : '') + '?' + q); document.write('<plaintext hidden>'); return; }   // nothing else of this page may start
    sessionStorage.removeItem('hoop.suite'); const o = JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(bag.p.join('').replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0)))), num = (v, d) => Number.isFinite(v) ? v : d, all = (a, b) => [...new Set([...[].concat(a || []), ...[].concat(b || [])])];
    const mine = read('save'), his = o.save && JSON.parse(o.save), pics = read('pics');
    for (const [k, v] of Object.entries(o)) { if (!/^[\w./-]{2,80}$/.test(k) || typeof v !== 'string' || ['save', 'venu'].includes(k)) continue; JSON.parse(v); if (k === 'pics' && pics?.length) { const L = [...JSON.parse(v), ...pics]; localStorage.setItem(P + k, JSON.stringify(L.filter((p, i) => L.findIndex(q => q?.i === p?.i) === i).slice(0, 8))); } else if (!seen && ['moi', 'createur'].includes(k) || localStorage.getItem(P + k) === null) localStorage.setItem(P + k, v); }
    // somebody who already played here keeps both: every item of each, coins added up
    if (his) localStorage.setItem(P + 'save', JSON.stringify(mine ? { ...(seen ? mine : his), coins: Math.max(0, num(mine.coins, 300) + num(his.coins, 300) - num(seen?.c, 300)), own: all(his.own, mine.own), got: all(his.got, mine.got), wins: Math.max(num(his.wins, 0), num(mine.wins, 0)), day: his.day > mine.day ? his.day : mine.day } : his));
    localStorage.setItem(P + 'venu', JSON.stringify({ s, c: num(his?.coins, 300) }));
  } catch { /* a piece is missing: the old address will send everything again next time */ }
})();
