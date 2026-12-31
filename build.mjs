#!/usr/bin/env node
// Packs every app in apps/ and writes the builder. Run: node build.mjs
//   dist/<app>.url.txt     the app as one data: URL
//   dist/qr/<app>.svg      its QR code, when it fits
//   index.html             the builder, with every app inside
//   manifest.webmanifest, sw.js   what makes it installable and work offline
//   unlock.html            the page that checks fingerprint, face or PIN
import fs from 'node:fs';
import { createHash } from 'node:crypto';
import { pack } from './lib/pack.js';
import { qrSVG } from './lib/qr.js';
const here = new URL('.', import.meta.url), read = p => fs.readFileSync(new URL(p, here), 'utf8'), write = (p, s) => fs.writeFileSync(new URL(p, here), s);
fs.rmSync(new URL('dist', here), { recursive: true, force: true }); fs.mkdirSync(new URL('dist/qr', here), { recursive: true });
// Wren is written as separate modules in src/wren and joined into one page here
const part = f => read(`src/wren/${f}.js`).replace(/^export /gm, '').replace(/<\/script/gi, '<\\/script');
write('apps/wren.html', read('src/wren/page.html').replace('/*__MODULES__*/', () => ['fx', 'sound', 'sensors', 'trials', 'script'].map(part).join('\n')));
const noise = read('lib/noise.js').trim();
const deck = read('lib/deck.js').trim();
const room = read('lib/room.js').trim(), guard = s => s.replace(/<\/script/gi, '<\\/script').replace(/<!--/g, '<\\u0021--');
const whole = (f, name, out) => `function ${name}() {\n${read(`lib/${f}.js`).replace(/^import .*$/gm, '').replace(/^export /gm, '').trim()}\nreturn ${out};\n}`, kit = guard(['ether', 'kit', 'spells'].map(f => read(`lib/${f}.js`).trim()).concat(whole('qr', 'QRLIB', 'qrSVG'), whole('pack', 'PACKLIB', 'pack')).join('\n')); // Cantrip's ways to talk, its ingredients and its loom
const bare = f => read(`lib/${f}.js`).replace(/^import .*$/gm, '').replace(/^export /gm, '').trim(), squawk = guard([...['ether', 'kit', 'link', 'pocket'].map(f => read(`lib/${f}.js`).trim()), `function QRKIT() {\n${bare('qr')}\n${bare('qrread')}\nreturn { qrSVG, readQR };\n}`, whole('pack', 'PACKLIB', 'pack')].join('\n')); // Squawk's ways to join and to send
const pinLock = guard(`const { lockWithPin, pinCore } = (() => {\n${(read('lib/pack.js') + '\n' + read('lib/pin.js').replace(/^import .*$/m, '')).replace(/^export /gm, '').trim()}\nreturn { lockWithPin, pinCore };\n})();`);
const sight = read('lib/sight.js').trim(); // the camera and object finder, copied the same way
const flags = read('lib/flags.js').trim(); // the switch panel, copied between the marker lines of the apps that use it
const apps = JSON.parse(read('apps/apps.json')).map(a => {
  const was = read(`apps/${a.id}.html`), html = was.replace(/\/\/ flags:start[\s\S]*?\/\/ flags:end/, () => `// flags:start\n${flags}\n// flags:end`).replace(/\/\/ sight:start[\s\S]*?\/\/ sight:end/, () => `// sight:start\n${sight}\n// sight:end`).replace(/\/\/ room:start[\s\S]*?\/\/ room:end/, () => `// room:start\n${room}\n// room:end`).replace(/\/\/ noise:start[\s\S]*?\/\/ noise:end/, () => `// noise:start\n${noise}\n// noise:end`).replace(/\/\/ kit:start[\s\S]*?\/\/ kit:end/, () => `// kit:start\n${kit}\n// kit:end`).replace(/\/\/ squawk:start[\s\S]*?\/\/ squawk:end/, () => `// squawk:start\n${squawk}\n// squawk:end`).replace(/\/\/ deck:start[\s\S]*?\/\/ deck:end/, () => `// deck:start\n${deck}\n// deck:end`).replace(/\/\/ lock:start[\s\S]*?\/\/ lock:end/, () => `// lock:start\n${pinLock}\n// lock:end`); if (html !== was) write(`apps/${a.id}.html`, html);
  const p = pack(html.replace('__GATE__', ''));
  write(`dist/${a.id}.url.txt`, p.url); if (p.fitsQR) write(`dist/qr/${a.id}.svg`, qrSVG(p.url));
  console.log(a.id.padEnd(16), String(p.source).padStart(6), 'bytes in', String(p.length).padStart(6), 'characters out', p.fitsQR ? ' fits a QR' : '');
  return { ...a, length: p.length, html };
});
const lib = (read('lib/pack.js') + '\n' + read('lib/qr.js') + '\n' + read('lib/pin.js').replace(/^import .*$/m, '') + '\n').replace(/^export /gm, '');
// each library keeps its private names to itself, and hands over only what it exports
const scoped = f => { const s = read(`lib/${f}.js`).replace(/^import .*$/gm, ''), names = [...s.matchAll(/^export (?:async )?(?:function|const) (\w+)/gm)].map(m => m[1]); return `const { ${names.join(', ')} } = (() => {\n${s.replace(/^export /gm, '')}\nreturn { ${names.join(', ')} };\n})();`; };
const safe = s => s.replace(/<\/script/gi, '<\\/script').replace(/<!--/g, '<\\u0021--');
write('index.html', read('builder/builder.html').replace('/*__LIB__*/', () => safe(lib + ['recipes', 'facts', 'draft', 'writer', 'local', 'minds'].map(scoped).join('\n') + '\n' + flags)).replace('/*__APPS__*/[]', () => JSON.stringify(apps, null, 1).replace(/</g, '\\u003c')));
write('unlock.html', read('builder/unlock.html').replace('/*__LIB__*/', () => safe(lib + '\n' + read('lib/lock.js').replace(/^export /gm, ''))));
write('manifest.webmanifest', read('pwa/manifest.json'));
const files = ['index.html', 'unlock.html', 'manifest.webmanifest', ...apps.map(a => `apps/${a.id}.html`), ...fs.readdirSync(new URL('icons', here)).sort().map(f => 'icons/' + f)];
const hash = createHash('sha256').update(read('pwa/sw.js')); for (const f of files) hash.update(f).update(fs.readFileSync(new URL(f, here)));
write('sw.js', read('pwa/sw.js').replace('__VERSION__', hash.digest('hex').slice(0, 12)).replace('/*__FILES__*/', ['./', ...files].map(f => `'${f}'`).join(', ')));
