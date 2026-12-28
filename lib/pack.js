// Turns an HTML page into a data: URL that carries the whole page, and back again.
// Runs unchanged in Node and in the browser. No dependencies.
//
// data: URL ....... RFC 2397
// Base64 .......... RFC 4648
// DEFLATE ......... RFC 1951 (raw, without a zlib or gzip wrapper)

export const QR_LIMIT = 2953; // bytes in one version 40-L QR code
export const PREFIX = 'data:text/html;base64,';

// The page fetches its own URL, skips this loader, inflates the rest and becomes it.
const LOADER = "<script>fetch(location).then(async r=>document.write(await new Response((await r.blob()).slice(%d).stream().pipeThrough(new DecompressionStream('deflate-raw'))).text()))</script><!--";
// Scripts that wait for the end of the page (modules, defer, load events) need it closed. Most apps do not, and leaving it out saves room.
const WAITS = /type=["']?module|\sdefer[\s>=]|DOMContentLoaded|\bonload\b|['"]load['"]/i;
function loader(size, close) { // size is only given when other bytes follow the page
  const LOAD = close ? LOADER.replace('async r=>document', 'async r=>{document').replace('.text()))', '.text());document.close()})') : LOADER;
  let at = 0, s; for (let i = 0; i < 5; i++) { s = LOAD.replace('%d', size ? at + ',' + (at + size) : at); at = s.length; } return s;
}

const enc = s => new TextEncoder().encode(s), dec = b => new TextDecoder().decode(b);
export function toBase64(u) { let s = ''; for (let i = 0; i < u.length; i += 8192) s += String.fromCharCode(...u.subarray(i, i + 8192)); return btoa(s); }
export const fromBase64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));

// Drops indentation, blank lines and lines that are only a // comment.
// Off by default: it would change text inside <pre> or multi-line template strings.
export const trimSource = s => s.split('\n').map(l => l.trim()).filter(l => l && !l.startsWith('//')).join('\n');

export function pack(html, { trim = false } = {}) {
  return wrap(enc(trim ? trimSource(html) : html));
}
// tail: extra bytes to carry after the page, which the page can read back from its own URL
export function wrap(src, tail) {
  const body = deflate(src), head = enc(loader(tail ? body.length : 0, WAITS.test(dec(src)))), raw = new Uint8Array(head.length + body.length + (tail ? tail.length : 0));
  raw.set(head); raw.set(body, head.length); if (tail) raw.set(tail, head.length + body.length);
  const small = tail || raw.length < src.length ? raw : src; // tiny pages are shorter without the loader
  const url = PREFIX + toBase64(small);
  return { url, length: url.length, source: src.length, packed: small === raw, fitsQR: url.length <= QR_LIMIT };
}

export async function unpack(url) {
  const m = /^data:([^,]*?)(;base64)?,([^#]*)/s.exec(url.trim());
  if (!m) throw new Error('That is not a data: URL.');
  const raw = m[2] ? fromBase64(m[3].replace(/\s/g, '')) : enc(decodeURIComponent(m[3])), text = dec(raw);
  const at = /^<script>fetch\(location\).{0,90}?\.slice\((\d+)(?:,(\d+))?\)/s.exec(text);
  if (!at) return text;
  return new Response(new Blob([raw.slice(+at[1], at[2] ? +at[2] : undefined)]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).text();
}

// ---------------------------------------------------------------- DEFLATE
// Slower than zlib and smaller: it finds the cheapest path through all matches,
// re-prices every symbol from the result, and repeats. The idea is Zopfli's; the code is not.
const LB = [], LX = [], DB = [], DX = [];
for (let i = 0, b = 3; i < 28; i++) { LX[i] = i < 8 ? 0 : (i >> 2) - 1; LB[i] = b; b += 1 << LX[i]; }
LB[28] = 258; LX[28] = 0;
for (let i = 0, b = 1; i < 30; i++) { DX[i] = i < 4 ? 0 : (i >> 1) - 1; DB[i] = b; b += 1 << DX[i]; }
const LC = new Uint8Array(259), DC = new Uint8Array(32769);
for (let i = 0; i < 29; i++) for (let l = LB[i]; l <= (i === 28 ? 258 : Math.min(257, LB[i] + (1 << LX[i]) - 1)); l++) LC[l] = i;
for (let i = 0; i < 30; i++) for (let d = DB[i]; d < DB[i] + (1 << DX[i]) && d <= 32768; d++) DC[d] = i;

function matches(b) {
  const n = b.length, head = new Int32Array(65536).fill(-1), prev = new Int32Array(n), out = new Array(n), chain = n > 40000 ? 400 : 4000;
  for (let i = 0; i < n; i++) {
    const list = []; out[i] = list; if (i + 2 >= n) continue;
    const h = (b[i] * 33191 ^ b[i + 1] * 2689 ^ b[i + 2] * 151) & 65535, max = Math.min(258, n - i); let best = 2;
    for (let j = head[h], c = 0; j >= 0 && i - j <= 32768 && c < chain && best < max; j = prev[j], c++) {
      if (b[j + best] !== b[i + best]) continue;
      let l = 0; while (l < max && b[j + l] === b[i + l]) l++;
      if (l > best) { best = l; list.push(l, i - j); }
    }
    prev[i] = head[h]; head[h] = i;
  }
  return out;
}

function lengths(freq, limit) { // Huffman code lengths, capped at limit
  const n = freq.length, out = new Uint8Array(n); let f = [...freq];
  for (;;) {
    let q = f.map((w, s) => ({ w, s })).filter(x => x.w > 0);
    if (!q.length) return out;
    if (q.length === 1) { out[q[0].s] = 1; return out; }
    q.sort((a, b) => a.w - b.w || a.s - b.s);
    const merged = []; let i = 0, k = 0;
    const take = () => k >= merged.length || (i < q.length && q[i].w <= merged[k].w) ? q[i++] : merged[k++];
    for (let c = q.length; c > 1; c--) { const a = take(), b = take(); merged.push({ w: a.w + b.w, a, b }); }
    let deep = 0; const walk = (x, d) => { if (x.a) { walk(x.a, d + 1); walk(x.b, d + 1); } else { out[x.s] = d; deep = Math.max(deep, d); } };
    walk(merged[merged.length - 1], 0);
    if (deep <= limit) return out;
    f = f.map(w => w ? (w >> 1) + 1 : 0); out.fill(0);
  }
}
function codes(len) { // canonical codes, bit-reversed for writing
  const cnt = new Uint16Array(17), next = [], out = new Uint16Array(len.length);
  for (const l of len) if (l) cnt[l]++;
  for (let c = 0, i = 1; i < 17; i++) next[i] = c = (c + (i > 1 ? cnt[i - 1] : 0)) << 1;
  len.forEach((l, s) => { if (l) { let c = next[l]++, r = 0; for (let i = 0; i < l; i++) { r = r << 1 | c & 1; c >>= 1; } out[s] = r; } });
  return out;
}

function plan(tok, a, b) { // everything one dynamic block needs, and its size in bits
  const lf = new Array(286).fill(0), df = new Array(30).fill(0); lf[256] = 1; let extra = 0;
  for (let i = a; i < b; i++) { const t = tok[i]; if (t < 256) lf[t]++; else { const l = t >> 16, d = t & 65535 || 32768; lf[257 + LC[l]]++; df[DC[d]]++; extra += LX[LC[l]] + DX[DC[d]]; } }
  const ll = lengths(lf, 15), dl = lengths(df, 15); if (!dl.some(x => x)) dl[0] = 1;
  let nl = 286, nd = 30; while (nl > 257 && !ll[nl - 1]) nl--; while (nd > 1 && !dl[nd - 1]) nd--;
  const all = [...ll.subarray(0, nl), ...dl.subarray(0, nd)], rle = [], cf = new Array(19).fill(0);
  for (let i = 0; i < all.length;) {
    const v = all[i]; let r = 1; while (all[i + r] === v) r++; i += r;
    if (!v) while (r >= 3) { const k = Math.min(r, 138); rle.push(k > 10 ? [18, k - 11, 7] : [17, k - 3, 3]); r -= k; }
    else { rle.push([v]); r--; while (r >= 3) { const k = Math.min(r, 6); rle.push([16, k - 3, 2]); r -= k; } }
    while (r-- > 0) rle.push([v]);
  }
  for (const x of rle) cf[x[0]]++;
  const cl = lengths(cf, 7), order = [16, 17, 18, 0, 8, 7, 9, 6, 10, 5, 11, 4, 12, 3, 13, 2, 14, 1, 15];
  let nc = 19; while (nc > 4 && !cl[order[nc - 1]]) nc--;
  let bits = 17 + nc * 3 + extra; for (const x of rle) bits += cl[x[0]] + (x[2] || 0);
  lf.forEach((f, i) => bits += f * ll[i]); df.forEach((f, i) => bits += f * dl[i]);
  return { a, b, ll, dl, nl, nd, rle, cl, order, nc, bits };
}
function split(tok, a, b, depth) {
  const whole = plan(tok, a, b); if (depth < 1 || b - a < 600) return [whole];
  let best = null; for (let k = 1; k < 12; k++) { const m = a + ((b - a) * k / 12 | 0), l = plan(tok, a, m), r = plan(tok, m, b); if (!best || l.bits + r.bits < best.bits) best = { m, bits: l.bits + r.bits }; }
  return best.bits < whole.bits ? [...split(tok, a, best.m, depth - 1), ...split(tok, best.m, b, depth - 1)] : [whole];
}

export function deflate(b) {
  const n = b.length, M = matches(b), cost = new Float64Array(n + 1), step = new Int32Array(n + 1), from = new Int32Array(n + 1);
  let lit = new Float64Array(256).fill(6.5), lc = new Float64Array(29).fill(6.5), dc = new Float64Array(30).fill(4.5), best = null;
  const rounds = n > 40000 ? 6 : 24;
  for (let q = 0; q < rounds; q++) {
    cost.fill(Infinity); cost[0] = 0;
    for (let i = 0; i < n; i++) {
      const c = cost[i], one = c + lit[b[i]]; if (one < cost[i + 1]) { cost[i + 1] = one; step[i + 1] = b[i]; from[i + 1] = i; }
      const m = M[i]; for (let k = 0, l = 3; k < m.length; k += 2) { const d = m[k + 1], dx = c + dc[DC[d]] + DX[DC[d]]; for (; l <= m[k]; l++) { const e = LC[l], v = dx + lc[e] + LX[e]; if (v < cost[i + l]) { cost[i + l] = v; step[i + l] = l << 16 | d & 65535; from[i + l] = i; } } }
    }
    const tok = []; for (let i = n; i > 0; i = from[i]) tok.push(step[i]); tok.reverse();
    const blocks = split(tok, 0, tok.length, n > 8000 ? 4 : 1), bits = blocks.reduce((s, x) => s + x.bits, 0);
    if (!best || bits < best.bits) best = { tok, blocks, bits };
    const lf = new Float64Array(286), df = new Float64Array(30); let lt = 0, dt = 0;
    for (const t of tok) { if (t < 256) lf[t]++; else { lf[257 + LC[t >> 16]]++; df[DC[t & 65535 || 32768]]++; dt++; } lt++; }
    const price = (f, t) => f ? Math.max(1, Math.log2(t / f)) : Math.log2(t + 1) + 2, mix = q < 2 ? 1 : .6;
    for (let i = 0; i < 256; i++) lit[i] += (price(lf[i], lt) - lit[i]) * mix;
    for (let i = 0; i < 29; i++) lc[i] += (price(lf[257 + i], lt) - lc[i]) * mix;
    for (let i = 0; i < 30; i++) dc[i] += (price(df[i], dt || 1) - dc[i]) * mix;
  }
  const out = new Uint8Array((best.bits >> 3) + 2); let p = 0;
  const put = (v, k) => { for (let i = 0; i < k; i++, p++) out[p >> 3] |= (v >> i & 1) << (p & 7); };
  best.blocks.forEach((B, i) => {
    put(i === best.blocks.length - 1 ? 1 : 0, 1); put(2, 2); put(B.nl - 257, 5); put(B.nd - 1, 5); put(B.nc - 4, 4);
    for (let k = 0; k < B.nc; k++) put(B.cl[B.order[k]], 3);
    const cc = codes(B.cl), L = codes(B.ll), D = codes(B.dl);
    for (const [s, x, k] of B.rle) { put(cc[s], B.cl[s]); if (k) put(x, k); }
    for (let k = B.a; k < B.b; k++) { const t = best.tok[k]; if (t < 256) { put(L[t], B.ll[t]); continue; } const l = t >> 16, d = t & 65535 || 32768, a = LC[l], e = DC[d]; put(L[257 + a], B.ll[257 + a]); put(l - LB[a], LX[a]); put(D[e], B.dl[e]); put(d - DB[e], DX[e]); }
    put(L[256], B.ll[256]);
  });
  return out.slice(0, (p + 7) >> 3);
}
