import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { inflateRawSync, deflateRawSync } from 'node:zlib';
import { deflate, pack, unpack, trimSource, QR_LIMIT } from '../lib/pack.js';
import { qr } from '../lib/qr.js';
import { seal, read, openWithPasskey, openWithPhrase, random } from '../lib/lock.js';
import crypto from 'node:crypto';
import { pinCore, lockWithPin } from '../lib/pin.js';
import { relay } from '../tools/relay.mjs';
import { KINDS, cook, checkRecipe, readJSON, makeApp, recipeIn, askRecipe, askKind, guessKind } from '../lib/recipes.js';
import { draft, tweak } from '../lib/draft.js';
import { riddle, topicOf, lookUp } from '../lib/facts.js';
import { fromIdea, lines } from '../lib/writer.js';
const apps = JSON.parse(fs.readFileSync(new URL('../apps/apps.json', import.meta.url))), html = id => fs.readFileSync(new URL(`../apps/${id}.html`, import.meta.url), 'utf8');

test('DEFLATE output is valid for awkward inputs', () => {
  let seed = 1; const rnd = () => (seed = seed * 48271 % 2147483647) / 2147483647;
  const cases = [[], [7], [1, 2, 3], Array(5000).fill(65), Array.from({ length: 3000 }, () => rnd() * 256 | 0), Array.from({ length: 40000 }, (_, i) => i % 251 ^ (i >> 9)), Array.from({ length: 70000 }, () => rnd() * 4 | 0)];
  const far = Array.from({ length: 33000 }, () => rnd() * 256 | 0); cases.push([...far, ...far.slice(232, 700)]); // distances up to 32768
  for (const c of cases) { const b = Uint8Array.from(c); assert.deepEqual(Buffer.from(inflateRawSync(deflate(b))), Buffer.from(b)); }
});
for (const { id } of apps) test(`${id} survives packing, and beats zlib`, async () => {
  const s = html(id), p = pack(s); assert.equal(await unpack(p.url), s); assert.equal(await unpack(p.url + '#room'), s);
  const b = Buffer.from(s); assert.ok(deflate(b).length <= deflateRawSync(b, { level: 9 }).length);
});
test('a lock opens with its own passkey or phrase, and with nothing else', async () => {
  const data = random(5000), prf = random(32), s = await seal(data, { passkey: { id: random(20), salt: random(32), prf }, phrase: 'correct horse battery' }), lock = read(s);
  assert.match(s, /^[\w.-]+$/); assert.deepEqual(await openWithPasskey(lock, prf), data); assert.deepEqual(await openWithPhrase(lock, 'correct horse battery'), data);
  await assert.rejects(openWithPasskey(lock, random(32))); await assert.rejects(openWithPhrase(lock, 'correct horse'));
  const bent = read(s); bent.data[9] ^= 1; await assert.rejects(openWithPasskey(bent, prf)); assert.throws(() => read(s.slice(0, s.lastIndexOf('.'))));
  await assert.rejects(seal(data, { passkey: null, phrase: '' })); assert.equal(read(await seal(data, { passkey: null, phrase: 'only a phrase' })).passkey, null);
});
test('the offline worker caches every file it needs', { skip: !fs.existsSync(new URL('../sw.js', import.meta.url)) }, () => {
  const sw = fs.readFileSync(new URL('../sw.js', import.meta.url), 'utf8'), list = [...sw.match(/FILES = \[(.*?)\]/)[1].matchAll(/'([^']+)'/g)].map(m => m[1]);
  for (const f of list) assert.ok(fs.existsSync(new URL('../' + f, import.meta.url)), f);
  for (const { id } of apps) assert.ok(list.includes(`apps/${id}.html`), id);
  const m = JSON.parse(fs.readFileSync(new URL('../manifest.webmanifest', import.meta.url))); for (const x of [...m.icons.map(i => i.src), ...m.shortcuts.map(s => s.url)]) assert.ok(list.includes(x), x);
});
test('PIN lock: every algorithm matches Node, and only the right PIN opens it', async () => {
  const same = (a, b) => assert.deepEqual(Buffer.from(a), Buffer.from(b)), hash = (n, m) => crypto.createHash(n).update(m).digest();
  for (const n of [0, 1, 55, 56, 63, 64, 65, 200]) { const m = crypto.randomBytes(n); same(pinCore.sha(m), hash('sha256', m)); same(pinCore.mac(m, m), crypto.createHmac('sha256', m).update(m).digest()); }
  const k = crypto.randomBytes(32), m = crypto.randomBytes(777), s = crypto.randomBytes(16);
  same(pinCore.chacha(k, m), crypto.createCipheriv('chacha20', k, Buffer.alloc(16)).update(m)); same(pinCore.scrypt(k, s, 64, 10), crypto.scryptSync(k, s, 64, { N: 1024, r: 8, p: 1 }));
  const t = pinCore.shut('4829', m, s); same(pinCore.open('4829', t), m); assert.equal(pinCore.open('4828', t), false); t[60] ^= 1; assert.equal(pinCore.open('4829', t), false);
  const l = lockWithPin(html('blank'), '482913'); assert.ok(!Buffer.from(l.url.split(',')[1], 'base64').includes('Tap me')); assert.match(await unpack(l.url), /<title>Locked/); assert.throws(() => lockWithPin('x', '123'));
});
test('apps that wait for the end of the page get it closed', async () => {
  const b = u => Buffer.from(u.split(',')[1], 'base64').toString('latin1'), m = '<title>x</title><script type="module">' + 'document.title = 1;'.repeat(40) + '</script>';
  assert.match(b(pack(m).url), /document\.close\(\)\}\)<\/script>/); assert.equal(await unpack(pack(m).url), m); assert.doesNotMatch(b(pack(html('blocks')).url).slice(0, 220), /document\.close/);
});
test('the QR editions still fit one QR code', () => { for (const id of ['blocks', 'pong-mini', 'lock', 'starscii-mini', 'blank']) assert.ok(pack(html(id)).length <= QR_LIMIT, id); });
test('QR sizes, and the limit', () => { assert.equal(qr('a').length, 21); assert.equal(qr('a'.repeat(2953)).length, 177); assert.throws(() => qr('a'.repeat(2954))); });
test('trim keeps code and drops comment lines', () => assert.equal(trimSource('  a\n\n  // no\n  b // yes'), 'a\nb // yes'));
test('unpack refuses other text', () => assert.rejects(unpack('https://example.com')));
test('relay pairs two players and passes messages', { skip: typeof WebSocket === 'undefined' }, async () => {
  const s = await relay(0), at = `ws://127.0.0.1:${s.address().port}/?key=peerjs&token=t&id=`, open = id => new Promise(ok => { const w = new WebSocket(at + id), box = []; let wake; w.onmessage = e => { box.push(JSON.parse(e.data)); wake?.(); }; w.next = async () => { while (!box.length) await new Promise(r => wake = r); return box.shift(); }; w.onopen = () => ok(w); });
  const a = await open('room'); assert.equal((await a.next()).type, 'OPEN');
  const x = await open('room'); assert.equal((await x.next()).type, 'ID-TAKEN');
  const b = await open('guest'); assert.equal((await b.next()).type, 'OPEN');
  b.send(JSON.stringify({ type: 'OFFER', dst: 'room', payload: { sdp: { type: 'offer', sdp: 'x'.repeat(9000) }, type: 'data', connectionId: 'dc_1' } })); const m = await a.next(); assert.equal(m.src, 'guest'); assert.equal(m.payload.sdp.sdp.length, 9000);
  const shut = new Promise(ok => b.onclose = ok); b.send(JSON.stringify({ type: 'OFFER', dst: 'room', payload: { type: 'offer', sdp: 'x' } })); await shut;
  a.close(); b.close(); s.closeAllConnections(); s.close();
});

test('every kind of recipe becomes a page, and its question stays small enough for Gemini Nano', () => {
  for (const [k, v] of Object.entries(KINDS)) { const h = cook(k, v.sample); assert.equal(recipeIn(h).kind, k); assert.ok(pack(h).length < 4500, k); assert.ok(askRecipe(k, 'x'.repeat(400)).length < 2000, k); for (const m of h.matchAll(/<script>([\s\S]*?)<\/script>/g)) new Function(m[1]); }
  assert.ok(askKind('x').length < 1500);
});
test('recipes from a small model are repaired or refused, never trusted', () => {
  assert.deepEqual(readJSON('Sure!\n```json\n{"a":[1,2,],"b":"cut o'), { a: [1, 2], b: 'cut o' }); assert.throws(() => readJSON('no'));
  const q = checkRecipe('quiz', { title: 'T', color: 'purple', questions: [{ q: 'Q', options: ['A cat', 'A dog'], answer: 'a CAT' }, { q: 'R', options: ['x', 'y'], answer: 'z' }, { q: 'broken' }] }); assert.equal(q.color, 'sun'); assert.deepEqual(q.questions.map(x => x.answer), ['A cat', 'z']); assert.ok(q.questions[1].options.includes('z'));
  const evil = cook('quiz', { title: '</title><script>alert(1)</script>', color: 'sea', questions: [{ q: '</script><script>alert(2)</script>', options: ['a', 'b'], answer: 'a' }] }); assert.equal(evil.match(/<script/g).length, 2);
  const calc = f => checkRecipe('calc', { ...KINDS.calc.sample, formula: f }); assert.throws(() => calc('alert(1)')); assert.throws(() => calc('bill;tip')); assert.throws(() => calc('constructor')); assert.ok(calc('max(bill, tip) * 2'));
  const s = checkRecipe('story', { title: 's', color: 'sky', scenes: [{ id: 'start', text: 'a', choices: [{ label: 'x', to: 'nowhere' }] }, { id: 'b', text: 'b', choices: [] }] }); assert.equal(s.scenes[0].choices[0].to, 'b');
});
test('an idea becomes an app, with one retry', async () => {
  const said = ['The kind is timer.', 'oops', JSON.stringify(KINDS.timer.sample)], asked = []; const r = await makeApp('stretching <b>', async q => { asked.push(q.prompt); return said.shift(); });
  assert.equal(r.kind, 'timer'); assert.equal(asked.length, 3); assert.match(asked[0], /<idea>stretching b<\/idea>/); assert.match(asked[2], /could not be used/); assert.equal(guessKind('a farm memory game'), 'match');
  await assert.rejects(makeApp('x', async () => 'no', { kind: 'quiz' }));
});

test('the switch panel in every app matches lib/flags.js', () => { const f = fs.readFileSync(new URL('../lib/flags.js', import.meta.url), 'utf8').trim(); for (const id of ['robots', 'butler', 'brain']) assert.ok(html(id).includes(f), id + ': run npm run build'); });

test('most ideas need no model at all', () => {
  const is = (idea, kind, level, check) => { const d = draft(idea); assert.equal(d.kind, kind, idea); assert.equal(d.level, level, idea); if (level !== 'blank') checkRecipe(kind, d.data); if (check) assert.ok(check(d.data), idea + ' ' + JSON.stringify(d.data).slice(0, 200)); };
  is('tacos, pizza or sushi', 'picker', 'whole', d => d.choices.join() === 'Tacos,Pizza,Sushi'); is('elegir entre playa, monta\u00f1a o ciudad', 'picker', 'whole', d => d.choices.length === 3); is('25 min work, 5 min break, 4 rounds', 'timer', 'whole', d => d.rounds === 4 && d.steps[0].seconds === 1500 && d.steps[1].name === 'Break');
  is('drink 8 glasses of water a day', 'counter', 'whole', d => d.things[0].name === 'Glasses' && d.things[0].goal === 8); is('split the bill with a tip', 'calc', 'whole'); is('a farm memory game', 'match', 'whole'); is('flashcards for French animals', 'cards', 'whole', d => d.cards.some(c => c.front === 'horse' && c.back === 'cheval')); is('Spanish quiz', 'quiz', 'whole');
  is('7 times table quiz', 'quiz', 'whole', d => d.questions.every(q => { const m = /7 \u00d7 (\d+)/.exec(q.q); return +q.answer === 7 * m[1] && q.options.length === 3; })); is('math quiz', 'quiz', 'whole', d => d.questions.every(q => { const [, a, o, b] = /(\d+) (.) (\d+)/.exec(q.q); return +q.answer === { '+': +a + +b, '\u2212': a - b, '\u00d7': a * b }[o]; })); is('learn the capitals of Europe', 'cards', 'whole', d => d.cards.some(c => c.back === 'Lisbon'));
  is('a checklist for painting a room: sand, prime, paint', 'checklist', 'whole', d => d.items.length === 3); is('a haunted lighthouse story', 'story', 'stock', d => /haunted lighthouse/.test(d.scenes[0].text)); is('a quiz about volcanoes', 'quiz', 'blank'); is('a checklist for painting a room', 'checklist', 'blank');
});
test('small changes need no model', () => { const r = { kind: 'picker', data: KINDS.picker.sample }; assert.equal(tweak(r, 'make it blue').color, 'sea'); assert.equal(tweak(r, 'call it Friday fun').title, 'Friday fun'); assert.ok(tweak(r, 'add nachos and ramen').choices.includes('Ramen')); assert.ok(!tweak(r, 'remove soup').choices.includes('Soup')); assert.equal(tweak(r, 'add more choices'), null); assert.equal(r.data.choices.length, 5); });
test('Wikipedia sentences become riddles that hide the answer', async () => {
  assert.equal(riddle('Magma', 'Magma (from Greek (x)) is the molten natural material from which all igneous rocks are formed.').clue, 'It is the molten natural material from which all igneous rocks are formed.'); assert.doesNotMatch(riddle('Shield volcano', 'A shield volcano is a type of volcano named for its low profile, resembling a shield lying down.').clue, /shield/i); assert.equal(riddle('X', 'Nothing useful.'), null); assert.equal(topicOf('dinosaur quiz for kids'), 'dinosaur'); assert.equal(topicOf('cuestionario sobre volcanes de Guatemala'), 'volcanes de Guatemala');
  const pages = ['Lava', 'Magma', 'Crater', 'Caldera', 'Suicide rock'].map((title, i) => ({ title, index: i + 1, extract: `${title} is a feature of volcanoes that has its own long description here number ${i}.` })).concat({ title: 'Volcano', index: 6, extract: 'Volcano is a 1997 American disaster film directed by somebody.' }), urls = []; const get = async u => { urls.push(u); return { ok: true, json: async () => ({ query: { pages } }) }; };
  const w = await lookUp('a quiz about volcanoes', { get }); assert.equal(urls.length, 2); assert.deepEqual(w.items.map(i => i.name).sort(), ['Caldera', 'Crater', 'Lava', 'Magma']); const r = await fromIdea('a quiz about volcanoes', null, { look: i => lookUp(i, { get }) }); assert.equal(r.by, 'wiki'); assert.match(r.html, /CC BY-SA/); for (const q of recipeIn(r.html).data.questions) assert.ok(q.options.includes(q.answer));
  await assert.rejects(fromIdea('a quiz about volcanoes', null, { look: async () => { throw new Error('x'); } }), /could not be reached/);
});
test('a small model writes only lists and stories, and its habits are cleaned up', async () => {
  assert.deepEqual(lines('Sure! Here you go:\n1. **Tent:** to sleep in\n- Map\n3) "Torch".'), ['Tent', 'Map', 'Torch']); const asked = [], mind = level => ({ level, ask: async q => { asked.push(q.prompt); return /List 2/.test(q.prompt) ? '1. Knock\n2. Run away' : /List/.test(q.prompt) ? '1. Sand\n2. Prime\n3. sand\n4. Paint' : 'You see a light in the window. It blinks twice. Then'; } });
  const l = await fromIdea('a checklist for painting a room', mind(1)); assert.deepEqual(recipeIn(l.html).data.items, ['Sand', 'Prime', 'Paint']); assert.equal((await fromIdea('a haunted lighthouse story', mind(1))).by, 'stock'); const s = await fromIdea('a haunted lighthouse story', mind(2)); assert.equal(s.by, 'model'); const sc = recipeIn(s.html).data.scenes; assert.equal(sc.length, 7); assert.ok(sc.every(x => x.text.endsWith('twice.'))); await assert.rejects(fromIdea('a checklist for painting a room', null), e => e.need === true); assert.ok(asked.every(p => p.length < 900));
});

test('the looker: names, families and definitions line up', () => {
  const s = html('looker'), every = /const EVERYDAY = `([^`]+)`/.exec(s)[1].split('\n').map(l => l.split('|')), things = /const THINGS = `([^`]+)`/.exec(s)[1].split('\n').map(l => l.split('|'));
  assert.equal(every.length, 80); assert.ok(every.every(e => e.length >= 3 && e.every(Boolean))); assert.equal(every[65][0], 'remote control'); assert.equal(every[79][0], 'toothbrush');
  assert.equal(things.length, 1000); assert.ok(things.filter(t => t[0]).every(t => t.length === 2 && t[1].length < 140)); assert.equal(things[292][0], 'tiger'); assert.equal(things[504][0], 'coffee mug'); assert.equal(things[805][0], 'soccer ball');
  const finer = new Function('return ' + /const FINER = (\{[^}]+\})/.exec(s)[1])(); assert.ok(!finer[0], 'people get no finer name'); for (const k in finer) for (const n of finer[k].match(/\d+/g)) assert.ok(things[n][0], every[k][0] + ' ' + n);
});

test('both camera apps carry the current lib/sight.js, and the hunt asks for sensible things', () => {
  const f = fs.readFileSync(new URL('../lib/sight.js', import.meta.url), 'utf8').trim(); for (const id of ['looker', 'hunt']) assert.ok(html(id).includes(f), id + ': run npm run build');
  const s = html('hunt'), places = new Function('return ' + /const PLACES = (\{[^}]+\})/.exec(s)[1])(); for (const p in places) { assert.ok(places[p].length >= 10, p); assert.equal(new Set(places[p]).size, places[p].length, p); for (const k of places[p]) assert.ok(k > 0 && k < 80 && ![2, 3, 5, 7, 9, 43, 67].includes(k), p + ' ' + k); }
});

test('the scratch needle plays the clip at the speed of the hand, both ways, and is silent when still', () => {
  const make = new Function('return ' + /function makeDeck[\s\S]*?\n}\n/.exec(html('scratch'))[0])(), SR = 48000, n = 44100 * 4, L = Float32Array.from({ length: n }, (_, i) => Math.sin(2 * Math.PI * 500 * i / 44100));
  for (const speed of [1, -1, 2.5, .4]) { const d = make(SR), out = new Float32Array(SR * .8), a = new Float32Array(128), b = new Float32Array(128); d.tell({ clip: { L, sr: 44100, at: 1 } }); d.tell({ grab: 1 }); let next = 0; for (let i = 0; i + 128 <= out.length; i += 128) { while (next <= i / 48) { d.tell({ move: speed * .0167, ms: 16.7 }); next += 16.7; } d.fill(a, b, 128); out.set(a, i); }
    let z = 0; for (let i = SR * .3; i < out.length; i++) if (out[i - 1] <= 0 && out[i] > 0) z++; const hz = z / .5; assert.ok(Math.abs(hz / (500 * Math.abs(speed)) - 1) < .02, speed + ': ' + hz); const rest = new Float32Array(SR); d.fill(rest, new Float32Array(SR), SR); assert.ok(Math.max(...rest.subarray(SR / 2).map(Math.abs)) < .001); }
});

test('the library: every address runs backwards, every string is a bitmap, and the odds only grow', () => {
  const s = html('library'), R = new Function('return ' + /function reader\(post, slice\) \{[\s\S]*?\n\}\n/.exec(s)[0])()(() => {}, 1), line = n => s.split('\n').find(l => l.startsWith(n));
  const make = new Function('R', `const { mix, stir, score } = R, ${line('const R = reader').split('score } = R, ')[1]}\n${line('const placeOf')}\n${line('const HEAD')}\n${line('function bookBytes')}\nreturn { placeOf, bookBytes, HEAD };`)(R);
  for (let i = 0; i < 5000; i++) { const lo = Math.random() * 2 ** 32 >>> 0, hi = Math.random() * 2 ** 32 >>> 0, a = R.mix(lo), b = hi ^ R.stir(a); assert.deepEqual(make.placeOf(a, b), { lo, hi }); }
  const book = make.bookBytes(new Uint8Array(34).fill(9), 0x80000000 | 0, 1), text = Buffer.from(book).toString('base64'); assert.equal(text.length, 128); assert.equal(text.slice(0, 72), Buffer.from(make.HEAD).toString('base64')); assert.ok(!text.slice(0, 72).includes('=')); assert.equal(book[62 + 28], 0x80); assert.equal(book[62], 1);
  const net = JSON.parse(/const NET = (.*);\n/.exec(s)[1]); assert.equal(net.names.length, 24); assert.ok(net.odds.every((v, i, a) => !i || v >= a[i - 1])); assert.equal(R.score(0x3c7e5a7e | 0, 0x3c245a00), R.score(R.mir(0x3c7e5a7e), R.mir(0x3c245a00)));
});

test('the room: 200 pretend people get in, see the stage, and find a new keeper', async () => {
  const src = fs.readFileSync(new URL('../lib/room.js', import.meta.url), 'utf8').trim(); assert.ok(html('channel').includes(src), 'run npm run build'); const { makeNode } = new Function(src + ';return { makeNode }')();
  let T = 0, S = 5, lid = 0, keeper = null; const todo = [], all = new Map(), wire = new Map(), rand = () => (S = S * 16807 % 2147483647) / 2147483647, at = (ms, f) => todo.push([T + ms, f]);
  const run = async ms => { const end = T + ms; while (T < end) { T += 10; for (let i = 0; i < todo.length;) if (todo[i][0] <= T) { const f = todo[i][1]; todo[i] = todo[todo.length - 1]; todo.pop(); f(); } else i++; for (let k = 0; k < 8; k++) await null; } };
  const person = (id, cap, cam) => { const net = { nap: ms => new Promise(r => at(ms, r)), claim: () => new Promise(r => at(50, () => { if (keeper && all.has(keeper)) r(keeper === id); else { keeper = id; r(true); } })), release() { if (keeper === id) keeper = null; }, open: to => new Promise((ok, no) => at(200 + rand() * 200, () => { const t = to === '*' ? keeper : to; if (!all.has(t)) return no(new Error('nobody')); wire.set(++lid, [id, t]); ok(lid); })), send(l, m) { const w = wire.get(l); if (w) at(20, () => wire.has(l) && all.get(w[0] === id ? w[1] : w[0])?.node.got(l, m)); }, close(l) { const w = wire.get(l); wire.delete(l); if (w) at(20, () => all.get(w[0] === id ? w[1] : w[0])?.node.lost(l)); } };
    const p = { seen: {} }; all.set(id, p); p.node = makeNode({ id, cap, cam, name: id, keep: true, net, rand, now: () => T, clock: () => T, art: async () => ({ t: [], g: 1 }), hear(k, m) { if (k === 'media') p.seen[m.i] = (p.seen[m.i] || 0) + 1; } }); p.node.join(); let q = 0; const beat = () => { if (all.get(id) !== p) return; p.node.tick(); at(1000, beat); }, talk = () => { if (all.get(id) !== p) return; p.node.say({ k: 'f', i: id, q: ++q, t: T }); at(250, talk); }; at(rand() * 1000, beat); if (cam) talk(); };
  for (let i = 0; i < 200; i++) { person('p' + i, i % 5 === 4 ? 0 : i % 2 ? 2 : 4, i % 3 === 0); await run(50); } await run(15000);
  const check = async what => { const N = all.get(keeper).node; assert.equal(N.size, all.size, what + ': everyone is in one tree'); assert.ok(N.stage.length > 0 && N.stage.length <= 4); for (const p of all.values()) { p.seen = {}; assert.ok(p.node.links <= 5); } await run(4000); let good = 0, want = 0; for (const [id, p] of all) for (const s of N.stage) if (s.i !== id && all.has(s.i)) { want++; if (p.seen[s.i] > 8) good++; } assert.ok(good / want > .95, `${what}: ${good} of ${want}`); };
  await check('full'); const gone = keeper; all.delete(gone); keeper = null; for (const [l, w] of [...wire]) if (w.includes(gone)) { wire.delete(l); at(100, () => all.get(w[0] === gone ? w[1] : w[0])?.node.lost(l)); } await run(60000); await check('after the keeper left');
});

test('voice survives being squeezed to 4 bits', () => {
  const s = html('channel'), a = s.indexOf('const STEP = '), b = s.indexOf('\n\n', a), { squeeze, unsqueeze } = new Function('const clamp = (v, a, b) => Math.min(b, Math.max(a, v));' + s.slice(a, b) + ';return { squeeze, unsqueeze }')(); let sig = 0, err = 0; for (let k = 0; k < 20; k++) { const x = Float32Array.from({ length: 640 }, (_, i) => .4 * Math.sin((k * 640 + i) * .09) + .2 * Math.sin((k * 640 + i) * .31)), y = unsqueeze(squeeze(x)); assert.equal(y.length, 640); if (k > 1) x.forEach((v, i) => { sig += v * v; err += (v - y[i]) ** 2; }); } assert.ok(10 * Math.log10(sig / err) > 20, String(10 * Math.log10(sig / err)));
});

test('Super G: every sound is clean, pitch and length are separate, and every groove uses real buttons', () => {
  const src = fs.readFileSync(new URL('../lib/noise.js', import.meta.url), 'utf8').trim(), s = html('superg'); assert.ok(s.includes(src), 'run npm run build'); const { NOISES, level, warp, toneOf } = new Function(src + ';return { NOISES, level, warp, toneOf }')(), SR = 44100;
  for (const k in NOISES) { const x = level(NOISES[k](SR)); let e = 0; for (const v of x) { assert.ok(Math.abs(v) <= 1, k); e += v * v; } assert.ok(Math.sqrt(e / x.length) > .05, k + ' is audible'); assert.ok(x.length < SR * 9, k); }
  const tone = Float32Array.from({ length: SR }, (_, i) => .6 * Math.sin(2 * Math.PI * 220 * i / SR)); for (const [m, hz, sec] of [[{ pitch: 12 }, 440, 1], [{ pitch: -7 }, 146.8, 1], [{ length: 2 }, 220, 2], [{ length: .5, pitch: 5 }, 293.7, .5], [{ speed: 2 }, 440, .5]]) { const y = warp(tone, SR, m); assert.ok(Math.abs(toneOf(y, SR) / hz - 1) < .01, JSON.stringify(m)); assert.ok(Math.abs(y.length / SR - sec) < .01, JSON.stringify(m)); }
  const ids = new Set([...s.matchAll(/\bA\('(\w+)'/g)].map(m => m[1]).concat([...s.matchAll(/\bV\('(\w+)'/g)].map(m => 'v_' + m[1]))); assert.equal(ids.size, 30); for (const [, id, steps] of s.matchAll(/\['(\w+)', '([xX.]+)'\]/g)) { assert.ok(ids.has(id), id); assert.equal(steps.length, 16, id); }
});

test('Cantrip: a song survives noise, light spells words, and damaged bytes are mended', () => {
  const src = fs.readFileSync(new URL('../lib/ether.js', import.meta.url), 'utf8'), { sing, listener, morse, lightReader, field, openSdp, packSdp } = new Function(src + ';return { sing, listener, morse, lightReader, field, openSdp, packSdp }')(); let s = 9; const rnd = () => (s = s * 16807 % 2147483647) / 2147483647;
  for (const text of ['k', 'Río crecido. Meet at the old bridge', 'x'.repeat(150)]) { const w = sing(text, 48000), y = new Float32Array(w.length + 48000); y.set(w, 20011); for (let i = 0; i < y.length; i++) y[i] += (rnd() - .5) * .9; let got = null; const l = listener(48000, t => { got = t; }); for (let i = 0; i < y.length; i += 1024) l.feed(y.subarray(i, i + 1024)); assert.equal(got, text); }
  let read = ''; const r = lightReader((t, end) => { if (end) read = t; }); let T = 0; const E = [[0, 8], ...morse('HELP 7'), [0, 20]].map(([v, n]) => [v, T += n * 200]); for (let t = 0; t < T; t += 40) r((E.find(e => t < e[1])[0] ? 180 : 80) + rnd() * 6, t); assert.equal(read, 'HELP 7');
  const F = field(), d = Array.from({ length: 60 }, (_, i) => i * 7 & 255), m = F.guard(d, 12); for (const i of [0, 9, 33, 59, 64, 71]) m[i] ^= 85; assert.deepEqual(F.mend(m, 12), d); for (const i of [2, 5, 11, 13, 17, 19, 23]) m[i] ^= 170; assert.notDeepEqual(F.mend(m, 12), d);
  const sdp = `a=ice-ufrag:x5Pr\r\na=ice-pwd:MBOKtQaGT2Q+Msw6+wNvMRh7\r\na=fingerprint:sha-256 ${Array(32).fill('C2').join(':')}\r\na=candidate:1 1 udp 2122260223 192.168.43.1 44283 typ host\r\na=candidate:2 1 udp 2122260222 0a1b2c3d-1111-2222-3333-444455556666.local 5000 typ host\r\n`, back = openSdp(packSdp(sdp, false)); assert.equal(back.type, 'offer'); for (const l of ['x5Pr', 'MBOKtQaGT2Q+Msw6+wNvMRh7', '192.168.43.1 44283', '0a1b2c3d-1111-2222-3333-444455556666.local 5000']) assert.ok(back.sdp.includes(l), l); assert.throws(() => openSdp('AAAA'));
});

test('Cantrip: every ingredient weaves into working code, recipes keep passwords home and strangers\' code off', () => {
  const s = html('cantrip'), src = fs.readFileSync(new URL('../lib/spells.js', import.meta.url), 'utf8'), { SHELF, weave, wish, evolve, flat, rise, tidy, herb } = new Function('self', src + ';return { SHELF, weave, wish, evolve, flat, rise, tidy, herb }')({}); assert.ok(s.includes('const SHELF = ['));
  for (const h of SHELF) { const w = weave(tidy({ name: '</script><b>&"', parts: [...(h.k === 'w' ? [] : [{ id: 'tap', v: '</script>"\'`${1}' }]), { id: h.id }, ...(h.k === 's' ? [] : [{ id: 'big' }])] }), {}), code = w.html.slice(w.html.indexOf('<script>') + 8, w.html.lastIndexOf('</script>')); assert.doesNotThrow(() => new Function(code), h.id); assert.equal(w.html.split('</script>').length, 2, h.id); assert.ok(!w.html.includes('<b>'), h.id); }
  const all = () => true; assert.equal(flat(wish('when I shake it, flash where I am and whistle', all)), '*Trembling+Whistle;1;shake;place;flash;siren'); assert.ok(!flat(tidy({ name: 'a', parts: [{ id: 'veil', v: 'hunter2' }] })).includes('hunter2')); assert.equal(rise('*a;1;tap;own=alert(1);big').parts[1].off, true); for (const t of ['hello', '*', '*a;x;tap', '*a;1;nothing']) assert.equal(rise(t), null);
  let r = wish('type and show', all); for (let i = 0; i < 40; i++) { const k = evolve(r, all); assert.ok(k.length >= 2 || r.parts.length > 12); for (const c of k) { assert.ok(c.r.parts.some(p => herb(p.id).k === 'w') && c.r.parts.some(p => herb(p.id).k === 's')); assert.equal(c.r.gen, r.gen + 1); } r = k[i % k.length]?.r || r; if (r.parts.length > 10) r = wish('type and show', all); }
});

test('Squawk: a code survives the trip, the QR reader reads what the maker makes, and the guest app fits in one code', async () => {
  const { qr } = await import('../lib/qr.js'), { readQR, repair } = await import('../lib/qrread.js'), { pack } = await import('../lib/pack.js'), src = fs.readFileSync(new URL('../lib/link.js', import.meta.url), 'utf8'), { shrink, grow, isCode } = new Function(src + ';return { shrink, grow, isCode }')();
  const sdp = `a=ice-ufrag:x5Pr\r\na=ice-pwd:MBOKtQaGT2Q+Msw6+wNvMRh7\r\na=fingerprint:sha-256 ${Array(32).fill('C2').join(':')}\r\na=candidate:1 1 udp 2122260223 2001:db8::7 6000 typ host\r\na=candidate:1 1 udp 2122260223 192.168.43.1 44283 typ host\r\na=candidate:2 1 udp 1686052607 203.0.113.9 5000 typ srflx raddr 0.0.0.0 rport 0\r\n`, code = shrink(sdp), back = grow(code, true).sdp; assert.ok(isCode(code)); for (const l of ['x5Pr', '192.168.43.1 44283 typ host', '203.0.113.9 5000 typ srflx', '2001:0db8:0000:0000:0000:0000:0000:0007 6000', 'setup:active']) assert.ok(back.includes(l), l); assert.throws(() => grow('CQAA', true)); assert.ok(!isCode('hello'));
  for (const [text, turn] of [[code, .2], ['https://x.y/#j=abc234', 3], ['z'.repeat(420), -.1], ['é🦑'.repeat(20), 1.6]]) { const m = qr(text), n = m.length, W = 600, p = new Uint8ClampedArray(W * W * 4), c = Math.cos(turn), s = Math.sin(turn); for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) { const u = ((x - 300) * c + (y - 300) * s) / 410 + .5, v = (-(x - 300) * s + (y - 300) * c) / 410 + .5, i = Math.floor(u * (n + 8)) - 4, j = Math.floor(v * (n + 8)) - 4, g = m[j]?.[i] ? 40 : u > 0 && v > 0 && u < 1 && v < 1 ? 220 : 110, o = (y * W + x) * 4; p[o] = p[o + 1] = p[o + 2] = g + (x * 7 + y * 13) % 11; } assert.equal(readQR(p, W, W), text); }
  assert.equal(repair([1, 2, 3, 4, 5, 6, 7, 8, 9, 10], 4), null); const pocket = new Function(fs.readFileSync(new URL('../lib/pocket.js', import.meta.url), 'utf8') + ';return POCKET')(); assert.ok(pack(pocket.replace('@', code)).fitsQR); assert.doesNotThrow(() => new Function(pocket.slice(pocket.indexOf('<script>') + 8, pocket.indexOf('</script>'))));
});

test('Squawk: a flipbook comes together from any mixture of pages', () => {
  const s = html('squawk'), a = s.indexOf('const CUT = 300;'), b = s.indexOf('function air()'), { pages, gather } = new Function('B64', 'UN64', 'fresh32', s.slice(a, b) + ';return { pages, gather }')(u => Buffer.from(u).toString('base64url'), t => new Uint8Array(Buffer.from(t, 'base64url')), () => 77);
  for (const [size, lose] of [[250, 0], [5000, .3], [40000, .4]]) { const u = Uint8Array.from({ length: size }, (_, i) => i * 31 + (i >> 8) & 255), P = pages(u, 'v'); let got = null, n = 0, seen = 0, r = 5; const g = gather((y, x) => { got = x; }, () => {}); while (!got && n < 1500) { r = r * 16807 % 2147483647; if (r / 2147483647 >= lose) { g(P.get(n)); seen++; } n++; } assert.deepEqual(got, u); assert.ok(seen < P.k * 1.9 + 12, `${size}: ${seen} pages for ${P.k}`); }
});
