#!/usr/bin/env node
// node tools/pack.mjs page.html [--trim] [--qr out.svg] > url.txt
import fs from 'node:fs';
import { pack } from '../lib/pack.js';
import { qrSVG } from '../lib/qr.js';
const a = process.argv.slice(2), q = a.indexOf('--qr'), svg = q >= 0 ? a[q + 1] : null, file = a.find((x, i) => !x.startsWith('--') && (q < 0 || i !== q + 1));
if (!file || (q >= 0 && !svg)) { console.error('Usage: node tools/pack.mjs page.html [--trim] [--qr out.svg] > url.txt'); process.exit(1); }
const p = pack(fs.readFileSync(file, 'utf8'), { trim: a.includes('--trim') });
process.stdout.write(p.url); console.error(`${p.source} bytes in, ${p.length} characters out. ${p.fitsQR ? 'Fits one QR code.' : 'Too big for one QR code.'}`);
if (svg) fs.writeFileSync(svg, qrSVG(p.url));
