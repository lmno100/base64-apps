// A room with no server, from nobody to thousands. build.mjs copies this into apps/channel.html, and test/ runs it with thousands
// of pretend people. It knows nothing about cameras or WebRTC: `net` carries messages, `art` joins pictures, `hear` tells the page.
//
//   The keeper   is whoever holds the room's one public name. The first to arrive takes it; when they go, the others race for it.
//   The tree     everybody hangs from somebody who arrived earlier. A message crosses a room of thousands in a few steps, and
//                nobody ever sends to more than `cap` others.
//   The stage    a few people, sent whole: pictures and voice. The keeper alone decides who is on it, so there is one order for all.
//   The crowd    everyone else, sent as one picture. Each person joins the pictures from below into one of the same size and
//                passes it up, so the crowd costs the same for 10 people as for 10,000.
const SEATS = 4, TURN = 45000, QUIET = 8000;
function makeNode(o) {
  const me = o.id, kids = new Map(), last = new Map(), laws = new Map(), banned = new Set(), now = o.now || (() => performance.now()), rand = o.rand || Math.random;
  let up = null, upSeen = 0, path = [], role = 'out', stage = [], room = { n: 1, c: 0, s: [], q: [], h: 0, l: 0, d: 0 }, seq = 0, joining = 0, waits = null, wall = null, shut = false, hint = null, gone = false, sheetAt = 0;
  const first = new Map(), seat = new Map(), rest = new Map(), forced = new Set(); // the keeper's notebook: when a hand went up, who sits since when, who must wait
  const self = { id: me, cam: !!o.cam, hand: false, name: o.name || '' };
  const send = (l, m, kind) => o.net.send(l, m, kind || 'word'), down = (m, kind, not) => { for (const k of kids.values()) if (k.link !== not) send(k.link, m, kind); };
  const total = f => { let t = 0; for (const k of kids.values()) t += k[f]; return t; }, size = () => 1 + total('n'), onStage = i => stage.some(s => s.i === i);

  // ---- Finding a place
  async function join() {
    if (gone) return; const turn = ++joining; role = 'joining'; up = null; o.hear('state', role); let to = hint || '*', slow = 0; hint = null;
    for (let k = 0; !gone && turn === joining; k++) {
      if (to === '*' && o.keep) { const got = await o.net.claim().catch(() => false); if (gone || turn !== joining) { if (got) o.net.release(); return; } if (got) return reign(); }
      let l; try { l = await o.net.open(to); } catch (e) { if (gone || turn !== joining) return; if (to !== '*') { to = '*'; continue; } o.hear('state', e.message === 'nobody' ? 'empty' : 'far'); slow++; await o.net.nap(Math.min(8000, 400 * 2 ** Math.min(slow, 4)) * (.5 + rand())); continue; }
      if (gone || turn !== joining) return o.net.close(l);
      const a = await new Promise(ok => { waits = { l, ok }; send(l, { k: 'join', i: me, nm: self.name, n: size(), z: o.cap }); o.net.nap(7000).then(() => ok(null)); }); if (waits?.l === l) waits = null; if (gone || turn !== joining) return o.net.close(l);
      if (a?.k === 'yes' && !a.p.includes(me)) { up = l; upSeen = now(); path = a.p; role = 'in'; for (const w of a.w || []) law(w); if (a.r) learn(a.r); if (a.wall) { wall = a.wall; o.hear('wall', wall); } tellPath(); report(); o.hear('state', role); return; }
      o.net.close(l); if (a?.k === 'no' && a.w !== 'full' && a.w !== 'loop') { gone = true; return o.hear('state', a.w); } if (a?.k === 'go' && a.to !== me && k < 40) { to = a.to; continue; } to = '*'; await o.net.nap(300 + rand() * 1200);
    }
  }
  function reign() { role = 'keeper'; up = null; path = []; first.clear(); seat.clear(); for (const s of stage) seat.set(s.i, { nm: s.nm, at: now(), loud: now(), seen: now() }); tellPath(); o.hear('state', role); order(); }
  function abdicate() { if (role === 'keeper') { o.net.release(); join(); } } // somebody else holds the name: there can only be one
  const tellPath = () => down({ k: 'path', p: [...path, me] });
  // Free places in this branch, nearest the top first. One is crossed off when somebody is sent there, so a crowd at the door spreads out.
  function places() { const l = []; if (kids.size < o.cap) l.push({ i: me, f: o.cap - kids.size, d: 0 }); for (const k of kids.values()) for (const s of k.sp) if (s.f > 0) l.push({ i: s.i, f: s.f, d: s.d + 1, k: s }); return l.sort((a, b) => a.d - b.d || b.f - a.f).slice(0, 24); }
  function welcome(l, m) {
    if (role !== 'in' && role !== 'keeper') return send(l, { k: 'no', w: 'loop' }); if (banned.has(m.i)) return send(l, { k: 'no', w: 'banned' }); if (shut && !kids.has(m.i) && !m.old) return send(l, { k: 'no', w: 'shut' }); if (m.i === me || path.includes(m.i)) return send(l, { k: 'no', w: 'loop' });
    const was = kids.get(m.i); if (was) { kids.delete(m.i); if (was.link !== l) o.net.close(was.link); }
    if (kids.size < o.cap) { kids.set(m.i, { i: m.i, link: l, n: m.n || 1, z: m.z, c: 0, dp: 0, sp: [], w: [], st: [], h: 0, sheet: null, at: now() }); return send(l, { k: 'yes', p: [...path, me], r: room, w: [...laws.values()], wall }); }
    // A whole branch looking for a home goes high up, and somebody with few people below makes room. So does somebody who can only watch, and passes nothing on. This keeps the tree shallow.
    const small = [...kids.values()].sort((a, b) => !!a.z - !!b.z || a.n - b.n)[0]; if (small && (m.n > small.n * 2 + 2 || m.z && !small.z)) { const s = places().find(s => s.k && s.i !== small.i && s.i !== m.i); send(small.link, { k: 'go', to: s ? s.i : m.i }); if (s) s.k.f--; kids.delete(small.i); return welcome(l, m); }
    const s = places().find(s => s.k && s.i !== m.i); if (!s) return send(l, { k: 'no', w: 'full' }); s.k.f--; send(l, { k: 'go', to: s.i });
  }

  // ---- What comes in
  function got(l, m) {
    if (waits && waits.l === l) { waits.ok(m); return; } if (m.k === 'join') return welcome(l, m);
    if (l === up) { upSeen = now(); if (m.k === 'room') { learn(m); down(m); const s = m.sp?.[rand() * m.sp.length | 0]; if (s && path.length > s.d + 3 && rand() < .03) { up = null; hint = s.i; send(l, { k: 'bye' }); o.net.close(l); join(); } /* far down while there is room near the top: move up, a few at a time */ } else if (m.k === 'wall') { wall = m; o.hear('wall', m); down(m, 'wall'); } else if (m.k === 'path') { if (m.p.includes(me)) { const x = up; up = null; o.net.close(x); return join(); } path = m.p; tellPath(); } else if (m.k === 'f' || m.k === 'a') { if (fresh(m)) { show(m); down(m, m.k); } } else if (m.k === 'law') law(m); else if (m.k === 'go') { up = null; hint = m.to; o.net.close(l); join(); } else if (m.k === 'no') { gone = true; o.hear('state', m.w); } return; }
    let kid; for (const k of kids.values()) if (k.link === l) kid = k; if (!kid) return; kid.at = now();
    if (m.k === 'up') Object.assign(kid, { n: m.n, c: m.c, dp: m.dp, sp: m.sp, w: m.w, st: m.st, h: m.h }); else if (m.k === 'sheet') kid.sheet = m;
    // Filtering happens at the first step up: only the people on stage get past the person above them.
    else if (m.k === 'f' || m.k === 'a') { if (!onStage(m.i) || banned.has(m.i) || !kid.st.includes(m.i) && kid.i !== m.i || !fresh(m, '^')) return; if (role === 'keeper') { if (m.k === 'a' && seat.has(m.i)) seat.get(m.i).loud = now(); show(m); down(m, m.k); } else if (up) send(up, m, m.k); }
    else if (m.k === 'law') law(m); else if (m.k === 'bye') { kids.delete(kid.i); o.net.close(l); }
  }
  // The same message passes a person twice when the speaker is below them: once going up, once coming back down. Each way is counted apart.
  const fresh = (m, way = '') => { const k = way + m.k + m.i, q = last.get(k); if (q !== undefined && m.q <= q) return false; last.set(k, m.q); return true; }, show = m => { if (m.i !== me) o.hear('media', m); };
  function learn(m) { room = m; stage = m.s; if (onStage(me) && self.hand) self.hand = false; o.hear('room', m); }
  function lost(l) { if (waits?.l === l) { waits.ok(null); return; } if (l === up) { up = null; hint = path.length > 1 ? path.at(-2) : null; if (!gone) o.net.nap(rand() * 400).then(() => { if (!up && role === 'in') join(); }); } else for (const k of kids.values()) if (k.link === l) kids.delete(k.i); }

  // ---- The owner's word, signed. Everyone who passes messages on checks it, so it holds even when the owner is not the keeper.
  async function law(m) { if (laws.has(m.b) || !o.check || !await o.check(m.b, m.s) || laws.has(m.b)) return; laws.set(m.b, m); if (laws.size > 200) laws.delete(laws.keys().next().value); const b = JSON.parse(m.b);
    if (b.op === 'ban') { banned.add(b.x); if (b.x === me) { gone = true; leave(); return o.hear('state', 'banned'); } const k = kids.get(b.x); if (k) { send(k.link, { k: 'no', w: 'banned' }); kids.delete(b.x); o.net.nap(200).then(() => o.net.close(k.link)); } seat.delete(b.x); }
    if (b.op === 'door' && !(b.t < (law.door || 0))) { law.door = b.t; shut = b.x; o.hear('door', shut); } if (b.op === 'off' && now0() - b.t < 20000) { seat.delete(b.x); rest.set(b.x, now() + 60000); forced.delete(b.x); if (b.x === me) o.hear('off'); } if (b.op === 'seat' && now0() - b.t < 20000 && role === 'keeper') { forced.add(b.x); rest.delete(b.x); }
    if (up) send(up, m); down(m); if (role === 'keeper') order(); }
  const now0 = o.clock || (() => Date.now());

  // ---- Once a second
  const wants = () => { const l = self.cam && !onStage(me) ? [{ i: me, nm: self.name, h: self.hand ? 1 : 0 }] : []; for (const k of kids.values()) l.push(...k.w); return l.sort((a, b) => b.h - a.h).slice(0, 24); }, hands = () => (self.hand && self.cam ? 1 : 0) + total('h');
  const here = () => { const l = onStage(me) && self.cam ? [me] : []; for (const k of kids.values()) l.push(...k.st); return l; };
  function report() { if (up) send(up, { k: 'up', n: size(), c: (self.cam ? 1 : 0) + total('c'), dp: 1 + Math.max(-1, ...[...kids.values()].map(k => k.dp)), sp: places().map(({ i, f, d }) => ({ i, f, d })), w: wants(), st: here(), h: hands() }); }
  function order() { // the keeper decides who is on stage
    const t = now(), w = wants(), cams = (self.cam ? 1 : 0) + total('c'), on = new Set(here()); if (onStage(me) && self.cam) { const s = seat.get(me); if (s) s.seen = t; } for (const i of on) if (seat.has(i)) seat.get(i).seen = t;
    for (const [i, s] of seat) if (t - s.seen > 14000 || i === me && !self.cam) seat.delete(i); for (const x of w) if (x.h && !first.has(x.i)) first.set(x.i, t); for (const i of [...first.keys()]) if (!w.some(x => x.i === i && x.h)) first.delete(i);
    const line = w.filter(x => x.h && !banned.has(x.i) && !(rest.get(x.i) > t)).sort((a, b) => first.get(a.i) - first.get(b.i)), sit = x => { seat.set(x.i, { nm: x.nm, at: t, loud: t, seen: t }); forced.delete(x.i); };
    for (const i of forced) { const x = w.find(x => x.i === i); if (x && !seat.has(i)) { if (seat.size >= SEATS) seat.delete([...seat].sort((a, b) => a[1].loud - b[1].loud)[0][0]); sit(x); } }
    for (const x of line) if (!seat.has(x.i)) { if (seat.size < SEATS) sit(x); else { const out = [...seat].filter(([, s]) => t - s.at > TURN && t - s.loud > QUIET || t - s.at > TURN * 4).sort((a, b) => a[1].loud - b[1].loud)[0]; if (!out) break; seat.delete(out[0]); rest.set(out[0], t + 15000); sit(x); } } // with a queue, the quietest gives way
    if (cams <= SEATS) for (const x of w) if (!seat.has(x.i) && seat.size < SEATS && !(rest.get(x.i) > t) && !banned.has(x.i)) sit(x); // a small room needs no queue
    const n = size(), m = { k: 'room', v: ++seq, n, c: cams, s: [...seat].map(([i, s]) => ({ i, nm: s.nm })), q: line.filter(x => !seat.has(x.i)).slice(0, 12).map(({ i, nm }) => ({ i, nm })), h: hands(), l: n <= 8 ? 0 : n <= 60 ? 1 : 2, sp: places().slice(0, 3).map(({ i, d }) => ({ i, d })), d: 1 + Math.max(-1, ...[...kids.values()].map(k => k.dp)) }; learn(m); down(m);
  }
  async function crowd() { const parts = [...kids.values()].map(k => k.sheet).filter(Boolean), mine = o.tile?.(); if (!mine && !parts.length) { if (role === 'keeper' && wall?.t?.length) { wall = { k: 'wall', t: [], g: 1 }; o.hear('wall', wall); down(wall, 'wall'); } else if (up && self.sent) { self.sent = 0; send(up, { k: 'sheet', t: [], g: 1 }); } return; } const s = await o.art(mine, parts); if (!s || gone) return; if (role === 'keeper') { wall = { ...s, k: 'wall' }; o.hear('wall', wall); down(wall, 'wall'); } else if (up) { self.sent = 1; send(up, { ...s, k: 'sheet' }, 'wall'); } }
  function tick() { if (gone) return; const t = now(); for (const k of [...kids.values()]) if (t - k.at > 15000) { kids.delete(k.i); o.net.close(k.link); } if (role === 'keeper') order(); else if (up) { if (t - upSeen > 12000) { const l = up; up = null; o.net.close(l); hint = path.length > 1 ? path.at(-2) : null; join(); } else report(); } if (t - sheetAt > 2400) { sheetAt = t + rand() * 200; crowd(); } }
  function leave() { gone = true; if (up) send(up, { k: 'bye' }); for (const k of kids.values()) o.net.close(k.link); kids.clear(); if (role === 'keeper') o.net.release(); if (up) o.net.close(up); up = null; role = 'out'; }
  const say = m => { if (!onStage(me)) return false; if (role === 'keeper') { if (m.k === 'a' && seat.has(me)) seat.get(me).loud = now(); down(m, m.k); } else if (up) send(up, m, m.k); return true; };
  return { self, join, got, lost, tick, leave, say, law, abdicate, onStage, get role() { return role; }, get path() { return path; }, get room() { return room; }, get stage() { return stage; }, get size() { return size(); }, get links() { return kids.size + (up ? 1 : 0); }, get kids() { return kids; }, get up() { return up; }, get shut() { return shut; } };
}
