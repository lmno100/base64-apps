// Keeps the whole project on the device so the installed app works offline.
// build.mjs fills in the file list and a version made from the files' contents.
const VERSION = '92e58089e123', FILES = ['./', 'index.html', 'unlock.html', 'manifest.webmanifest', 'apps/blocks.html', 'apps/balloons.html', 'apps/wren.html', 'apps/robots.html', 'apps/butler.html', 'apps/brain.html', 'apps/library.html', 'apps/channel.html', 'apps/looker.html', 'apps/hunt.html', 'apps/pong.html', 'apps/pong-mini.html', 'apps/lock.html', 'apps/test-bench.html', 'apps/squawk.html', 'apps/cantrip.html', 'apps/superg.html', 'apps/scratch.html', 'apps/starscii-mini.html', 'apps/starscii.html', 'apps/blank.html', 'icons/apple-touch-icon.png', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/maskable-512.png'], NAME = 'base64-apps-', CACHE = NAME + VERSION;
self.addEventListener('install', e => e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' }))))));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith(NAME) && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('message', e => { if (e.data === 'update') self.skipWaiting(); });
self.addEventListener('fetch', e => {
  // the library behind the optional in-page writer: kept once fetched, so the writer works offline too
  if (e.request.method === 'GET' && /^https:\/\/cdn\.jsdelivr\.net\/npm\/(?:@huggingface|onnxruntime)/.test(e.request.url)) return e.respondWith(caches.open('page-writer').then(async c => { const hit = await c.match(e.request.url); if (hit) return hit; const r = await fetch(e.request); if (r.ok && r.type !== 'opaque') c.put(e.request.url, r.clone()); return r; }));
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(caches.open(CACHE).then(c => c.match(e.request, { ignoreSearch: true })).then(hit => hit || fetch(e.request)));
});
