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
