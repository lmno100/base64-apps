#!/usr/bin/env node
// A tiny relay so two pong players can find each other without the public PeerJS server.
//   node tools/relay.mjs 9000
// then open the pong URL with ~ws://YOUR-ADDRESS:9000/ on the end, on both devices.
// It speaks the few PeerJS messages that pong uses, over WebSocket (RFC 6455). No dependencies.
import http from 'node:http';
import { createHash } from 'node:crypto';

// The public server hangs up on payloads that are not shaped like PeerJS's own, so this one does too.
const wellFormed = m => typeof m.payload?.sdp?.sdp === 'string' && m.payload.type === 'data' && typeof m.payload.connectionId === 'string';

export function relay(port = 9000) {
  const clients = new Map();
  const server = http.createServer((q, r) => r.end('Relay is running.\n'));
  server.on('upgrade', (req, sock) => {
    const id = new URL(req.url, 'http://x').searchParams.get('id'), key = req.headers['sec-websocket-key'];
    if (!key || !id) return sock.destroy();
    sock.write('HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: ' + createHash('sha1').update(key + '258EAFA5-E914-47DA-95CA-C5AB0DC85B11').digest('base64') + '\r\n\r\n');
    const frame = (op, b) => { const h = b.length < 126 ? Buffer.from([128 | op, b.length]) : Buffer.from([128 | op, 126, b.length >> 8, b.length & 255]); if (sock.writable) sock.write(Buffer.concat([h, b])); };
    const send = o => { const b = Buffer.from(JSON.stringify(o)); if (b.length < 65536) frame(1, b); };
    sock.on('error', () => {});
    if (clients.has(id)) { send({ type: 'ID-TAKEN' }); frame(8, Buffer.alloc(0)); return sock.end(); }
    clients.set(id, send); send({ type: 'OPEN' });
    sock.on('close', () => { if (clients.get(id) === send) clients.delete(id); });
    let buf = Buffer.alloc(0), whole = [];
    sock.on('data', d => {
      buf = Buffer.concat([buf, d]);
      for (;;) {
        if (buf.length < 2) return;
        let n = buf[1] & 127, p = 2; if (n === 127 || !(buf[1] & 128)) return sock.destroy();
        if (n === 126) { if (buf.length < 4) return; n = buf.readUInt16BE(2); p = 4; }
        if (buf.length < p + 4 + n) return;
        const op = buf[0] & 15, fin = buf[0] & 128, mask = buf.subarray(p, p + 4), body = Buffer.from(buf.subarray(p + 4, p + 4 + n)); buf = buf.subarray(p + 4 + n);
        for (let i = 0; i < n; i++) body[i] ^= mask[i & 3];
        if (op === 8) { frame(8, body); return sock.end(); }
        if (op === 9) { frame(10, body); continue; }
        if (op > 2) continue;
        whole.push(body); if (!fin) { if (whole.length > 16) return sock.destroy(); continue; }
        try { const m = JSON.parse(Buffer.concat(whole)); if (['OFFER', 'ANSWER'].includes(m.type)) { if (!wellFormed(m)) { frame(8, Buffer.from([3, 232])); return sock.end(); } clients.get(m.dst)?.({ type: m.type, src: id, payload: m.payload }); } } catch { /* ignore junk */ }
        whole = [];
      }
    });
  });
  return new Promise(ok => server.listen(port, () => ok(server)));
}
if (process.argv[1] && import.meta.url.endsWith(process.argv[1].split(/[\\/]/).pop())) { const port = +process.argv[2] || 9000; await relay(port); console.log('Relay on port ' + port); }
