#!/usr/bin/env node
// node tools/unpack.mjs url.txt > page.html
import fs from 'node:fs';
import { unpack } from '../lib/pack.js';
if (!process.argv[2]) { console.error('Usage: node tools/unpack.mjs url.txt > page.html'); process.exit(1); }
process.stdout.write(await unpack(fs.readFileSync(process.argv[2], 'utf8')));
