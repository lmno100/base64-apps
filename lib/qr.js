// QR code encoder, byte mode, error correction level L (or M when it still fits the same size).
// Follows ISO/IEC 18004. Runs unchanged in Node and in the browser. No dependencies.
export const ECC = [[7,10,15,20,26,18,20,24,30,18,20,24,26,30,22,24,28,30,28,28,28,28,30,30,26,28,30,30,30,30,30,30,30,30,30,30,30,30,30,30],
  [10,16,26,18,24,16,18,22,22,26,30,22,22,24,24,28,28,26,26,26,26,28,28,28,28,28,28,28,28,28,28,28,28,28,28,28,28,28,28,28]];
export const BLOCKS = [[1,1,1,1,1,2,2,2,2,4,4,4,4,4,6,6,6,6,7,8,8,9,9,10,12,12,12,13,14,15,16,17,18,19,19,20,21,22,24,25],
  [1,1,1,2,2,4,4,4,5,5,5,8,9,9,10,10,11,13,14,16,17,17,18,20,21,23,25,26,28,29,31,33,35,37,38,40,43,45,47,49]];
export const rawBits = v => { let r = (16 * v + 128) * v + 64; if (v > 1) { const a = (v / 7 | 0) + 2; r -= (25 * a - 10) * a - 55; if (v > 6) r -= 36; } return r; };
const dataLen = (v, e) => (rawBits(v) >> 3) - ECC[e][v - 1] * BLOCKS[e][v - 1];
const mul = (a, b) => { let z = 0; for (let i = 7; i >= 0; i--) { z = z << 1 ^ (z >> 7) * 285; z ^= (b >> i & 1) * a; } return z & 255; };
function divisor(n) { const r = new Uint8Array(n); r[n - 1] = 1; let root = 1; for (let i = 0; i < n; i++) { for (let j = 0; j < n; j++) { r[j] = mul(r[j], root); if (j + 1 < n) r[j] ^= r[j + 1]; } root = mul(root, 2); } return r; }
function remainder(data, d) { const r = new Array(d.length).fill(0); for (const b of data) { const f = b ^ r.shift(); r.push(0); if (f) d.forEach((c, i) => r[i] ^= mul(c, f)); } return r; }

export function qr(text) { // returns rows of 0 and 1, 1 is dark, without the quiet zone
  const bytes = new TextEncoder().encode(text), need = v => Math.ceil((4 + (v < 10 ? 8 : 16) + bytes.length * 8) / 8);
  let v = 1; while (v <= 40 && need(v) > dataLen(v, 0)) v++;
  if (v > 40) throw new Error('Too long for one QR code: ' + bytes.length + ' bytes, and the limit is 2953.');
  const e = need(v) <= dataLen(v, 1) ? 1 : 0, cap = dataLen(v, e), bits = [], put = (x, k) => { for (let i = k - 1; i >= 0; i--) bits.push(x >> i & 1); };
  put(4, 4); put(bytes.length, v < 10 ? 8 : 16); for (const b of bytes) put(b, 8);
  put(0, Math.min(4, cap * 8 - bits.length)); put(0, (8 - bits.length % 8) % 8); for (let p = 236; bits.length < cap * 8; p ^= 253) put(p, 8);
  const data = []; for (let i = 0; i < bits.length; i += 8) data.push(parseInt(bits.slice(i, i + 8).join(''), 2));
  const nb = BLOCKS[e][v - 1], ne = ECC[e][v - 1], total = rawBits(v) >> 3, short = nb - total % nb, sl = (total / nb | 0) - ne, div = divisor(ne), blocks = [];
  for (let i = 0, k = 0; i < nb; i++) { const d = data.slice(k, k += sl + (i < short ? 0 : 1)); blocks.push([d, remainder(d, div)]); }
  const all = []; for (let i = 0; i <= sl; i++) for (const [d] of blocks) if (i < d.length) all.push(d[i]); for (let i = 0; i < ne; i++) for (const [, c] of blocks) all.push(c[i]);
  const n = v * 4 + 17, m = Array.from({ length: n }, () => new Uint8Array(n)), fixed = Array.from({ length: n }, () => new Uint8Array(n));
  const set = (x, y, d) => { m[y][x] = d ? 1 : 0; fixed[y][x] = 1; };
  for (let i = 0; i < n; i++) { set(6, i, i % 2 === 0); set(i, 6, i % 2 === 0); }
  for (const [cx, cy] of [[3, 3], [n - 4, 3], [3, n - 4]]) for (let y = -4; y < 5; y++) for (let x = -4; x < 5; x++) { const d = Math.max(Math.abs(x), Math.abs(y)); if (cx + x >= 0 && cx + x < n && cy + y >= 0 && cy + y < n) set(cx + x, cy + y, d !== 2 && d !== 4); }
  if (v > 1) { const k = (v / 7 | 0) + 2, s = v === 32 ? 26 : Math.ceil((v * 4 + 4) / (k * 2 - 2)) * 2, pos = [6]; for (let i = 0, p = n - 7; i < k - 1; i++, p -= s) pos.splice(1, 0, p);
    pos.forEach((px, i) => pos.forEach((py, j) => { if ((!i && !j) || (!i && j === k - 1) || (i === k - 1 && !j)) return; for (let y = -2; y < 3; y++) for (let x = -2; x < 3; x++) set(px + x, py + y, Math.max(Math.abs(x), Math.abs(y)) !== 1); })); }
  if (v > 6) { let r = v; for (let i = 0; i < 12; i++) r = r << 1 ^ (r >> 11) * 0x1f25; const b = v << 12 | r; for (let i = 0; i < 18; i++) { const a = n - 11 + i % 3, c = i / 3 | 0; set(a, c, b >> i & 1); set(c, a, b >> i & 1); } }
  const format = k => { const d = (e ? 0 : 1) << 3 | k; let r = d; for (let i = 0; i < 10; i++) r = r << 1 ^ (r >> 9) * 0x537; const b = (d << 10 | r) ^ 0x5412, g = i => b >> i & 1;
    for (let i = 0; i < 6; i++) set(8, i, g(i)); set(8, 7, g(6)); set(8, 8, g(7)); set(7, 8, g(8)); for (let i = 9; i < 15; i++) set(14 - i, 8, g(i));
    for (let i = 0; i < 8; i++) set(n - 1 - i, 8, g(i)); for (let i = 8; i < 15; i++) set(8, n - 15 + i, g(i)); set(8, n - 8, 1); };
  format(0);
  let i = 0; for (let r = n - 1; r > 0; r -= 2) { if (r === 6) r = 5; for (let t = 0; t < n; t++) for (let j = 0; j < 2; j++) { const x = r - j, y = (r + 1 & 2) === 0 ? n - 1 - t : t; if (!fixed[y][x] && i < all.length * 8) { m[y][x] = all[i >> 3] >> 7 - (i & 7) & 1; i++; } } }
  const MASK = [(x, y) => (x + y) % 2, (x, y) => y % 2, x => x % 3, (x, y) => (x + y) % 3, (x, y) => ((x / 3 | 0) + (y / 2 | 0)) % 2, (x, y) => x * y % 2 + x * y % 3, (x, y) => (x * y % 2 + x * y % 3) % 2, (x, y) => ((x + y) % 2 + x * y % 3) % 2];
  const flip = k => { for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (!fixed[y][x] && MASK[k](x, y) === 0) m[y][x] ^= 1; };
  const score = () => { let s = 0, dark = 0; for (const g of [(a, b) => m[a][b], (a, b) => m[b][a]]) for (let a = 0; a < n; a++) { let run = 0, last = -1, h = 0; for (let b = 0; b < n; b++) { const c = g(a, b); if (c === last) { run++; if (run === 5) s += 3; else if (run > 5) s++; } else { run = 1; last = c; } h = (h << 1 | c) & 2047; if (b > 9 && (h === 1488 || h === 93)) s += 40; } }
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const c = m[y][x]; dark += c; if (x && y && c === m[y - 1][x] && c === m[y][x - 1] && c === m[y - 1][x - 1]) s += 3; } return s + Math.floor(Math.abs(dark * 20 - n * n * 10) / (n * n)) * 10; };
  let best = 0, low = Infinity; for (let k = 0; k < 8; k++) { flip(k); format(k); const s = score(); if (s < low) { low = s; best = k; } flip(k); }
  flip(best); format(best); return m;
}
export function qrSVG(text) { const m = qr(text), n = m.length + 8; let d = ''; m.forEach((r, y) => { for (let x = 0; x < r.length;) { if (!r[x]) { x++; continue; } let w = 1; while (r[x + w]) w++; d += `M${x + 4} ${y + 4}h${w}v1h-${w}z`; x += w; } }); return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${n} ${n}" shape-rendering="crispEdges"><path fill="#fff" d="M0 0h${n}v${n}H0z"/><path d="${d}"/></svg>`; }
