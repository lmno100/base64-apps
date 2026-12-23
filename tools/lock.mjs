#!/usr/bin/env node
// Locks a page, or a data: URL you already have, with a PIN. The PIN comes from the PIN variable so it stays out of your arguments.
//   PIN=... node tools/lock.mjs page.html > locked.txt
//   PIN=... node tools/lock.mjs url.txt > locked.txt
import fs from 'node:fs';
import { unpack } from '../lib/pack.js';
import { lockWithPin, crackTime } from '../lib/pin.js';
const pin = process.env.PIN, file = process.argv[2];
if (!pin || !file) { console.error('Usage: PIN=... node tools/lock.mjs page.html > locked.txt'); process.exit(1); }
const text = fs.readFileSync(file, 'utf8'), l = lockWithPin(/^\s*data:/.test(text) ? await unpack(text) : text, pin);
process.stdout.write(l.url); console.error(`${l.length} characters. Time to guess the PIN: ${crackTime(pin)}`);
