#!/usr/bin/env node
// Serves this folder at http://localhost:8080, where passkeys and sensors work without https.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const root = path.resolve(fileURLToPath(new URL('..', import.meta.url))), port = +process.argv[2] || 8080;
const TYPE = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.svg': 'image/svg+xml', '.txt': 'text/plain', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.png': 'image/png' };
http.createServer((q, r) => {
  let p; try { p = path.join(root, decodeURIComponent(new URL(q.url, 'http://x').pathname)); } catch { return r.writeHead(400).end(); }
  if (p !== root && !p.startsWith(root + path.sep)) return r.writeHead(403).end();
  if (p === root || p.endsWith(path.sep)) p = path.join(p, 'index.html');
  fs.readFile(p, (e, b) => e ? r.writeHead(404).end('Not found') : r.writeHead(200, { 'content-type': (TYPE[path.extname(p)] || 'application/octet-stream') + (path.extname(p) === '.png' ? '' : '; charset=utf-8'), 'cache-control': 'no-store' }).end(b));
}).listen(port, 'localhost', () => console.log(`Builder:     http://localhost:${port}/\nUnlock page: http://localhost:${port}/unlock.html`));
