// Finding and cutting out objects from a camera, on this device. build.mjs copies this into the apps that hold the marker
// lines (What's that? and Go find it), inside their own block, so nothing here becomes a global.
const $ = id => document.getElementById(id), clamp = (v, a, b) => Math.min(b, Math.max(a, v)), nap = ms => new Promise(r => setTimeout(r, ms)), now = () => performance.now();
const LIB = 'https://cdn.jsdelivr.net/npm/@huggingface/transformers@4.3.2', FINDER = 'onnx-community/dfine_n_coco-ONNX', CUTTER = 'BritishWerewolf/U-2-Netp', NAMER = 'onnx-community/mobilenetv4_conv_small.e2400_r224_in1k';

// The 80 things the finder knows: name | Spanish | definition | Wikipedia page, where it differs from the name
const EVERYDAY = `person|persona|A human being. Probably the one who asked what everything is.
bicycle|bicicleta|Two wheels, two pedals and no engine but you
car|carro|A road vehicle with an engine, usually with four wheels
motorcycle|motocicleta|A two-wheeled road vehicle with an engine
airplane|avión|A flying machine with fixed wings
bus|autobús|A long vehicle that carries many passengers along a route
train|tren|Carriages joined in a line, running on rails
truck|camión|A heavy road vehicle for carrying loads
boat|barco|A small vessel that travels on water
traffic light|semáforo|Coloured lights that tell traffic when to stop and go
fire hydrant|hidrante|A street pipe where firefighters connect their hoses
stop sign|señal de alto|The red sign that tells drivers to stop completely
parking meter|parquímetro|A machine that sells you time to park
bench|banca|A long seat for two or more people
bird|pájaro|An animal with feathers, wings and a beak
cat|gato|A small furry hunter that lets people live in its house
dog|perro|The first animal that people ever tamed
horse|caballo|A large, fast animal with hooves and a mane
sheep|oveja|A woolly farm animal that likes to follow the others
cow|vaca|A large farm animal kept for its milk
elephant|elefante|The largest land animal, with a trunk that works like a hand
bear|oso|A big, heavy animal with thick fur and strong claws
zebra|cebra|A wild African horse in black and white stripes
giraffe|jirafa|The tallest animal alive, thanks mostly to its neck
backpack|mochila|A bag carried on your back by two straps
umbrella|paraguas|A folding roof on a stick, for rain or sun
handbag|bolso|A small bag for the things you want close by
tie|corbata|A strip of cloth knotted around a shirt collar|Necktie
suitcase|maleta|A case for packing clothes when you travel
frisbee|frisbi|A flat plastic disc that glides when you throw it
skis|esquís|Two long, narrow boards for sliding over snow|Ski
snowboard|tabla de snowboard|One wide board for riding down snow, standing sideways
sports ball|pelota|A round object made to be thrown, kicked or hit|Ball
kite|cometa|A light frame that flies on the end of a string|Kite
baseball bat|bate|A smooth club for hitting a baseball
baseball glove|guante de béisbol|A padded leather glove for catching a baseball
skateboard|patineta|A short board on four small wheels
surfboard|tabla de surf|A long board for riding waves
tennis racket|raqueta|A frame of tight strings for hitting a tennis ball|Racket (sports equipment)
bottle|botella|A container with a narrow neck, for liquids
wine glass|copa|A drinking glass that stands on a thin stem
cup|taza|A small open container for drinking
fork|tenedor|A handle with prongs for picking up food
knife|cuchillo|A blade with a handle, for cutting
spoon|cuchara|A small shallow bowl on a handle
bowl|tazón|A round, open dish for food or liquids
banana|banano|A curved yellow fruit that comes in its own wrapper
apple|manzana|A round, crisp fruit with a core of small seeds
sandwich|sándwich|A filling held between two pieces of bread
orange|naranja|A round citrus fruit that shares its name with its colour|Orange (fruit)
broccoli|brócoli|A green vegetable: you are eating its flower buds
carrot|zanahoria|A crunchy orange root
hot dog|perro caliente|A sausage in a long, soft bun
pizza|pizza|Flat bread baked with sauce, cheese and toppings
donut|dona|A ring of fried, sweet dough|Doughnut
cake|pastel|A sweet baked food, often with a reason to celebrate
chair|silla|A seat for one, with a back
couch|sofá|A soft, wide seat for several people, or one lying down
potted plant|planta en maceta|A plant that lives in a pot and depends on you|Houseplant
bed|cama|The piece of furniture where you spend a third of your life
dining table|mesa|A flat top on legs, made for eating at|Table (furniture)
toilet|inodoro|A bowl that flushes waste away with water
television|televisor|A screen for watching programmes and films
laptop|computadora portátil|A computer that folds shut and travels with you
computer mouse|ratón|A hand-held pointer that moves the cursor on a screen
remote control|control remoto|It works a machine from across the room, once you find it
keyboard|teclado|A board of keys for typing|Computer keyboard
cell phone|teléfono celular|A phone, camera and computer that fits in a pocket|Mobile phone
microwave|microondas|An oven that heats food by shaking the water inside it|Microwave oven
oven|horno|A hot box for baking and roasting
toaster|tostadora|A small machine that browns bread
sink|lavamanos|A basin with a tap and a drain
refrigerator|refrigeradora|A cold cupboard that keeps food fresh
book|libro|Pages bound together, written to be read
clock|reloj|An instrument that shows the time
vase|florero|An open container for holding cut flowers
scissors|tijeras|Two blades joined in the middle, for cutting
teddy bear|osito de peluche|A stuffed toy bear, named after a US president
hair dryer|secadora de pelo|A hand-held blower for drying hair
toothbrush|cepillo de dientes|A small brush for cleaning your teeth`.split('\n').map(l => l.split('|'));

// ---- The models. engine() is turned into text and run in a worker; if the browser will not start one, it runs here instead.
function engine(say, lib) {
  let T, M = {}; const pads = {}, rooms = {}, MEAN = [.485, .456, .406], DEV = [.229, .224, .225];
  const feed = (bmp, n, norm) => { const g = pads[n] ||= new OffscreenCanvas(n, n).getContext('2d', { willReadFrequently: true }); g.fillStyle = '#777'; g.fillRect(0, 0, n, n); g.drawImage(bmp, 0, 0, n, n); bmp.close?.(); const p = g.getImageData(0, 0, n, n).data, N = n * n, f = rooms[n] ||= new Float32Array(3 * N); for (let i = 0, q = 0; i < N; i++, q += 4) for (let j = 0; j < 3; j++) f[j * N + i] = norm ? (p[q + j] / 255 - MEAN[j]) / DEV[j] : p[q + j] / 255; return new T.Tensor('float32', f, [1, 3, n, n]); };
  const free = r => { for (const k in r) try { r[k]?.dispose?.(); } catch { /* already gone */ } };
  const find = async (x, want) => { const r = await M.find({ pixel_values: x }), A = r.logits.data, B = r.pred_boxes.data, C = r.logits.dims[2], all = []; for (let i = 0; i < r.logits.dims[1]; i++) { let k = 0; if (want >= 0 && 1 / (1 + Math.exp(-A[i * C + want])) > .28) k = want; else for (let j = 1; j < C; j++) if (A[i * C + j] > A[i * C + k]) k = j; const s = 1 / (1 + Math.exp(-A[i * C + k])); if (s > .28) { const [x, y, w, h] = B.subarray(i * 4, i * 4 + 4); all.push({ k, s, b: [x - w / 2, y - h / 2, x + w / 2, y + h / 2] }); } }
    free(r); all.sort((a, b) => b.s - a.s); const keep = []; for (const a of all) { if (keep.every(c => { const w = Math.min(a.b[2], c.b[2]) - Math.max(a.b[0], c.b[0]), h = Math.min(a.b[3], c.b[3]) - Math.max(a.b[1], c.b[1]); if (w <= 0 || h <= 0) return true; const both = w * h, area = b => (b[2] - b[0]) * (b[3] - b[1]); return both / (area(a.b) + area(c.b) - both) < (a.k === c.k ? .45 : .6) && !(a.k === c.k && both / Math.min(area(a.b), area(c.b)) > .85); })) keep.push(a); if (keep.length > 11) break; } return keep; };
  const cut = async x => { const s = Object.values(M.cut.sessions)[0], r = await M.cut({ [s.inputNames[0]]: x }), A = r[s.outputNames[0]].data, m = new Uint8ClampedArray(102400); for (let i = 0; i < 102400; i++) m[i] = A[i] * 255; free(r); return m; };
  const tell = async x => { const r = await M.name({ pixel_values: x }), a = [...r.logits.data], top = Math.max(...a); free(r); let sum = 0; for (const v of a) sum += Math.exp(v - top); return a.map((v, i) => [i, Math.exp(v - top) / sum]).sort((p, q) => q[1] - p[1]).slice(0, 5); };
  const SIZE = { find: 640, cut: 320, name: 224 }, RUN = { find, cut, name: tell };
  return async q => { let stage = 'library'; const t = performance.now(); try {
    if (q.op === 'load') { T ||= await import(lib); T.env.allowLocalModels = false; stage = 'download'; for (const [job, id] of q.models) M[job] = await (job === 'name' ? T.AutoModelForImageClassification : T.AutoModel).from_pretrained(id, { device: q.device, dtype: 'fp32', progress_callback: p => { if (p.status === 'progress_total') say({ id: q.id, part: job, got: p.total * p.progress / 100, all: p.total }); } });
      stage = 'run'; let ms = 0; for (const [job] of q.models) { const n = SIZE[job], blank = () => new T.Tensor('float32', new Float32Array(3 * n * n).fill(.4), [1, 3, n, n]); await RUN[job](blank()); const s = performance.now(), r = await RUN[job](blank()); ms += performance.now() - s; if (job === 'name' && !(r[0][1] >= 0)) throw new Error('bad numbers'); } return say({ id: q.id, done: { ms } }); }
    const r = await RUN[q.op](feed(q.bmp, SIZE[q.op], q.op !== 'find'), q.want); say({ id: q.id, done: { r, ms: performance.now() - t } });
  } catch (e) { say({ id: q.id, error: String(e?.message || e).slice(0, 200), stage }); } };
}
class Helper {
  constructor(models) { this.models = models; this.wait = new Map(); this.n = 0; }
  hear(m) { const w = this.wait.get(m.id); if (!w) return; if (m.part) return w.tick?.(m); this.wait.delete(m.id); m.error ? w.no(Object.assign(new Error(m.error), { stage: m.stage })) : w.ok(m.done); }
  ask(q, tick) { return new Promise((ok, no) => { const id = ++this.n; this.wait.set(id, { ok, no, tick }); this.post({ ...q, id }, q.bmp && this.worker ? [q.bmp] : []); }); }
  async open() { try { const url = URL.createObjectURL(new Blob([`const run=(${engine})(m=>postMessage(m),${JSON.stringify(LIB)});onmessage=e=>run(e.data);postMessage({hi:1})`], { type: 'text/javascript' })), w = new Worker(url, { type: 'module' }); await new Promise((ok, no) => { w.onmessage = ok; w.onerror = no; setTimeout(no, 5000); }); w.onmessage = e => this.hear(e.data); w.onerror = () => { for (const x of this.wait.values()) x.no(new Error('stopped')); this.wait.clear(); }; this.worker = w; this.post = (q, give) => w.postMessage(q, give); }
    catch { const run = engine(m => this.hear(m), LIB); this.post = q => { run(q); }; } }
  close() { this.going = null; this.worker?.terminate(); this.worker = null; this.post = null; for (const x of this.wait.values()) x.no(new Error('stopped')); this.wait.clear(); }
  // The graphics chip first. If it cannot run a model, start a clean worker on the processor: a failed run spoils the old one.
  // Asking twice joins the first start: it never loads a second copy.
  start(tick) { this.tick = tick; return this.going ||= this.load(m => this.tick?.(m)).catch(e => { this.going = null; throw e; }); }
  async load(tick) { let chip = null; if (!this.slow) try { chip = await navigator.gpu?.requestAdapter(); } catch { /* none */ } let last; for (const device of chip ? ['webgpu', 'wasm'] : ['wasm']) { await this.open(); try { const r = await this.ask({ op: 'load', models: this.models, device }, tick); this.device = device; this.ms = r.ms; return; } catch (e) { const g = this.going; last = e; this.close(); this.going = g; if (e.stage === 'library' || e.stage === 'download' && !navigator.onLine) break; } } throw last; }
}

// ---- Staying cool. Running flat out heats a phone until it slows itself down, so every loop rests, and rests longer when
// its work starts taking longer than it used to.
class Pace {
  constructor(most) { this.gap = 1000 / most; this.ms = 0; this.best = Infinity; }
  took(ms) { this.ms = this.ms ? this.ms * .8 + ms * .2 : ms; this.best = Math.min(this.best * 1.002, this.ms); }
  get hot() { return this.ms > this.best * 1.6 + 8; }
  get rest() { return clamp(Math.max(this.gap - this.ms, this.ms * (this.hot ? 2.2 : .6)), 16, 2500); }
}
// Has the picture changed since the last look? A 24 by 18 thumbnail is enough to tell, and costs almost nothing.
class Stir {
  constructor() { const c = document.createElement('canvas'); c.width = 24; c.height = 18; this.g = c.getContext('2d', { willReadFrequently: true }); }
  read(src) { this.g.drawImage(src, 0, 0, 24, 18); const p = this.g.getImageData(0, 0, 24, 18).data, a = new Uint8Array(432); for (let i = 0; i < 432; i++) a[i] = (p[i * 4] + p[i * 4 + 1] * 2 + p[i * 4 + 2]) >> 2; return a; }
  moved(src) { const a = this.read(src), b = this.old; if (!b) { this.old = a; return true; } let sum = 0, top = 0; for (let i = 0; i < 432; i++) { const d = Math.abs(a[i] - b[i]); sum += d; if (d > top) top = d; } if (sum / 432 < 2.2 && top < 20) return false; this.old = a; return true; }
}
// One canvas per job, used again and again. A new one for every look fills the memory faster than the browser empties it.
const benches = {}, bench = (key, w, h = w) => { let g = benches[key]; if (!g) { const c = document.createElement('canvas'); g = benches[key] = c.getContext('2d'); } const c = g.canvas; if (c.width !== w || c.height !== h) { c.width = w; c.height = h; } g.globalCompositeOperation = 'source-over'; return g; };
const area = b => (b[2] - b[0]) * (b[3] - b[1]), holds = (b, x, y) => x >= b[0] && x <= b[2] && y >= b[1] && y <= b[3];
const grow = (b, by = .08) => { const w = (b[2] - b[0]) * by, h = (b[3] - b[1]) * by; return [Math.max(0, b[0] - w), Math.max(0, b[1] - h), Math.min(1, b[2] + w), Math.min(1, b[3] + h)]; };
// Where a w by h picture sits on a W by H stage, and which part of it shows
function lay(w, h, W, H, fit) { if (!w || !W || !H) return null; const s = Math[fit === 'cover' ? 'max' : 'min'](W / w, H / h), sw = Math.min(w, W / s), sh = Math.min(h, H / s); return { x: (w - sw) / 2, y: (h - sh) / 2, w: sw, h: sh, X: (W - sw * s) / 2, Y: (H - sh * s) / 2, W: sw * s, H: sh * s, s }; }
// Part b of the view as an n by n picture. Whole views longer than 4:3 are padded, not squashed: kx and ky undo that.
function crop(src, v, b, n, square = true) { const g = bench('crop' + n, n), x = v.x + b[0] * v.w, y = v.y + b[1] * v.h, w = (b[2] - b[0]) * v.w, h = (b[3] - b[1]) * v.h, a = w / h, dw = square ? n : n * Math.min(1, a / .75), dh = square ? n : n * Math.min(1, 1.34 / a); g.fillStyle = '#777'; g.fillRect(0, 0, n, n); g.drawImage(src, x, y, w, h, 0, 0, dw, dh); return { c: g.canvas, kx: n / dw, ky: n / dh }; }
async function lookAt(eyes, src, v, want) { const c = crop(src, v, [0, 0, 1, 1], 640, false), r = await eyes.ask({ op: 'find', bmp: await createImageBitmap(c.c), want }); for (const f of r.r) f.b = [f.b[0] * c.kx, f.b[1] * c.ky, f.b[2] * c.kx, f.b[3] * c.ky].map(x => clamp(x, 0, 1)); return r; }
let inkData = null; // model output to a soft white mask, drawn on `into` when given; null when there is nothing worth cutting
function sheet(m, into) { const d = inkData ||= new ImageData(320, 320), p = d.data; let sum = 0, top = -1, rim = 0; for (let i = 0; i < 102400; i++) { const v = clamp((m[i] / 255 - .28) / .4, 0, 1), a = v * v * (3 - 2 * v); sum += a; p[i * 4] = p[i * 4 + 1] = p[i * 4 + 2] = 255; p[i * 4 + 3] = a * 255; if (a > .5) { const x = i % 320; if (top < 0) top = (i - x) / 102400; if (!x || x === 319 || i < 320 || i >= 102080) rim++; } } if (sum / 102400 < .04) return null; const c = into || document.createElement('canvas'); if (c.width !== 320) c.width = c.height = 320; c.getContext('2d').putImageData(d, 0, 0); c.share = sum / 102400; c.rim = rim / 1280; c.top = Math.max(0, top); return c; }
// A white-edged sticker of the picture in canvas c, cut to the mask
function sticker(c, mask) { const w = c.width, h = c.height, pad = 12, out = document.createElement('canvas'), q = (out.width = w + pad * 2, out.height = h + pad * 2, out.getContext('2d')); if (mask) { const g = c.getContext('2d'); g.globalCompositeOperation = 'destination-in'; g.drawImage(mask, 0, 0, w, h); for (let i = 0; i < 24; i++) q.drawImage(mask, pad + Math.cos(i * Math.PI / 12) * 9, pad + Math.sin(i * Math.PI / 12) * 9, w, h); } else { q.fillStyle = '#fff'; q.fillRect(0, 0, out.width, out.height); } q.drawImage(c, pad, pad);
  const p = q.getImageData(0, 0, out.width, out.height).data; let a = out.width, b = out.height, x = 0, y = 0; for (let j = 0; j < out.height; j++) for (let i = 0; i < out.width; i++) if (p[(j * out.width + i) * 4 + 3] > 12) { if (i < a) a = i; if (i > x) x = i; if (j < b) b = j; if (j > y) y = j; } if (x <= a) return out; const o = document.createElement('canvas'); o.width = x - a + 1; o.height = y - b + 1; o.getContext('2d').drawImage(out, -a, -b); return o; }
// Part b of the view at full detail, ready for sticker()
function cutting(src, v, b, most = 640) { const x = v.x + b[0] * v.w, y = v.y + b[1] * v.h, w = (b[2] - b[0]) * v.w, h = (b[3] - b[1]) * v.h, s = Math.min(1, most / Math.max(w, h)), c = document.createElement('canvas'); c.width = Math.max(24, Math.round(w * s)); c.height = Math.max(24, Math.round(h * s)); c.getContext('2d').drawImage(src, x, y, w, h, 0, 0, c.width, c.height); return c; }
const camError = e => e === 'none' ? (self !== top ? 'The camera is not available in this preview. Press Full page.' : 'The camera only works when this app is opened from an https web address.') : e.name === 'NotAllowedError' ? 'The camera is blocked. Allow it for this site in your browser settings.' : e.name === 'NotFoundError' ? 'This device has no camera that the browser can use.' : 'The camera did not start. Another app may be using it. Close that app and try again.';
async function openCamera(video, facing) { if (!navigator.mediaDevices?.getUserMedia) throw new Error(camError('none')); let s; try { s = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: facing, width: { ideal: 960 }, height: { ideal: 720 }, frameRate: { ideal: 30, max: 30 } } }); } catch (e) { throw new Error(camError(e)); } video.srcObject = s; await video.play().catch(() => {}); const f = s.getVideoTracks()[0].getSettings().facingMode; return { stream: s, flip: (f || (matchMedia('(pointer:coarse)').matches ? facing : 'user')) === 'user' }; }
const kaput = e => !navigator.onLine ? 'There is no connection. The models download once, so connect and try again.' : e?.stage === 'library' || e?.stage === 'download' ? 'The models could not be downloaded. This happens when a preview blocks other sites. Open the app from its own web address, or check your connection.' : 'This device could not run the models. Close other tabs, or try a newer browser.';
const inCache = async names => { try { const c = await caches.open('transformers-cache'), all = (await c.keys()).map(r => r.url); return names.every(n => all.some(u => u.includes(n) && u.includes('.onnx'))); } catch { return false; } };
const speak = (t, lang) => { if (!self.speechSynthesis) return; speechSynthesis.cancel(); const u = new SpeechSynthesisUtterance(t); u.lang = lang; const v = speechSynthesis.getVoices(); u.voice = v.find(x => x.lang.replace('_', '-') === lang) || v.find(x => x.lang.startsWith(lang.slice(0, 2))) || null; u.rate = .9; speechSynthesis.speak(u); };
