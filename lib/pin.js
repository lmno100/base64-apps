// Locks a page inside its own data: URL with a PIN or phrase. No server and no second page.
// A data: page has no WebCrypto, so the locked URL carries the small core below and decrypts itself.
//
// scrypt (RFC 7914, N=131072 r=8 p=1), ChaCha20 (RFC 8439), HMAC-SHA-256 (RFC 2104, RFC 6234)
// Tail of the URL: 16 bytes salt, 32 bytes tag, then the encrypted page.
//
// The core is copied into every locked URL as text, so it must stay self-contained and short.
import { deflate, wrap, trimSource } from './pack.js';

const core = () => {
  const U = Uint8Array, W = Uint32Array, K = [], H = [], rot = (x, n) => x << n | x >>> 32 - n;
  for (let p = 2; K.length < 64; p++) { let q = 2; while (p % q) q++; if (q === p) { if (H.length < 8) H.push(p ** .5 * 2 ** 32 | 0); K.push(p ** (1 / 3) * 2 ** 32 | 0); } }
  const join = (...a) => { const o = new U(a.reduce((s, x) => s + x.length, 0)); let i = 0; for (const x of a) { o.set(x, i); i += x.length; } return o; };
  const sha = m => {
    const n = m.length, b = new U((n + 72 >> 6) * 64), v = new DataView(b.buffer), h = H.slice(), w = []; b.set(m); b[n] = 128; v.setUint32(b.length - 4, n * 8); v.setUint32(b.length - 8, n / 2 ** 29);
    for (let o = 0; o < b.length; o += 64) {
      let [a, c, d, e, f, g, j, k] = h;
      for (let i = 0; i < 64; i++) {
        if (i < 16) w[i] = v.getInt32(o + i * 4); else { const x = w[i - 15], y = w[i - 2]; w[i] = w[i - 16] + w[i - 7] + (rot(x, 25) ^ rot(x, 14) ^ x >>> 3) + (rot(y, 15) ^ rot(y, 13) ^ y >>> 10) | 0; }
        const s = k + (rot(f, 26) ^ rot(f, 21) ^ rot(f, 7)) + (f & g ^ ~f & j) + K[i] + w[i] | 0, t = (rot(a, 30) ^ rot(a, 19) ^ rot(a, 10)) + (a & c ^ a & d ^ c & d) | 0; k = j; j = g; g = f; f = e + s | 0; e = d; d = c; c = a; a = s + t | 0;
      }
      [a, c, d, e, f, g, j, k].forEach((x, i) => h[i] = h[i] + x | 0);
    }
    const o = new U(32), z = new DataView(o.buffer); h.forEach((x, i) => z.setInt32(i * 4, x)); return o;
  };
  const mac = (k, m) => { const b = new U(64); b.set(k.length > 64 ? sha(k) : k); return sha(join(b.map(x => x ^ 92), sha(join(b.map(x => x ^ 54), m)))); };
  const stretch = (p, s, n) => join(...Array.from({ length: n / 32 }, (_, i) => mac(p, join(s, [0, 0, 0, i + 1]))));
  const words = b => { const v = new DataView(b.buffer, b.byteOffset); return Int32Array.from({ length: b.length / 4 }, (_, i) => v.getInt32(i * 4, true)); };
  const bytes = w => { const o = new U(w.length * 4), v = new DataView(o.buffer); w.forEach((x, i) => v.setInt32(i * 4, x, true)); return o; };
  const x = new Int32Array(16);
  const salsa = (B, i, Y, o) => { // X ^= B[i], X = Salsa20/8(X), Y[o] = X
    for (let k = 0; k < 16; k++) Y[o + k] = x[k] ^= B[i + k];
    let [a, b, c, d, e, f, g, h, l, m, n, p, q, r, s, t] = x;
    for (let k = 4; k--;) {
      e ^= rot(a + q | 0, 7); l ^= rot(e + a | 0, 9); q ^= rot(l + e | 0, 13); a ^= rot(q + l | 0, 18); m ^= rot(f + b | 0, 7); r ^= rot(m + f | 0, 9); b ^= rot(r + m | 0, 13); f ^= rot(b + r | 0, 18);
      s ^= rot(n + g | 0, 7); c ^= rot(s + n | 0, 9); g ^= rot(c + s | 0, 13); n ^= rot(g + c | 0, 18); d ^= rot(t + p | 0, 7); h ^= rot(d + t | 0, 9); p ^= rot(h + d | 0, 13); t ^= rot(p + h | 0, 18);
      b ^= rot(a + d | 0, 7); c ^= rot(b + a | 0, 9); d ^= rot(c + b | 0, 13); a ^= rot(d + c | 0, 18); g ^= rot(f + e | 0, 7); h ^= rot(g + f | 0, 9); e ^= rot(h + g | 0, 13); f ^= rot(e + h | 0, 18);
      p ^= rot(n + m | 0, 7); l ^= rot(p + n | 0, 9); m ^= rot(l + p | 0, 13); n ^= rot(m + l | 0, 18); q ^= rot(t + s | 0, 7); r ^= rot(q + t | 0, 9); s ^= rot(r + q | 0, 13); t ^= rot(s + r | 0, 18);
    }
    [a, b, c, d, e, f, g, h, l, m, n, p, q, r, s, t].forEach((v, k) => Y[o + k] = x[k] = x[k] + v | 0);
  };
  const scrypt = (p, s, n, N) => {
    const M = 1 << N, V = new Int32Array(M * 256), Y = new Int32Array(256); let X = words(stretch(p, s, 1024));
    const mix = () => { x.set(X.subarray(240)); for (let i = 0; i < 16; i++) salsa(X, i * 16, Y, (i >> 1) * 16 + (i & 1) * 128); X.set(Y); };
    for (let i = 0; i < M; i++) { V.set(X, i * 256); mix(); }
    for (let i = 0; i < M; i++) { const j = (X[240] & M - 1) * 256; for (let k = 0; k < 256; k++) X[k] ^= V[j + k]; mix(); }
    return stretch(p, bytes(X), n);
  };
  const chacha = (k, m) => {
    const o = new U(m), S = [1634760805, 857760878, 2036477234, 1797285236, ...words(k), 0, 0, 0, 0];
    for (let i = 0; i < m.length; i += 64) {
      const y = S.slice(), q = (a, b, c, d) => { for (const [n, r] of [[16, 12], [8, 7]]) { y[a] = y[a] + y[b] | 0; y[d] = rot(y[d] ^ y[a], n); y[c] = y[c] + y[d] | 0; y[b] = rot(y[b] ^ y[c], r); } };
      for (let r = 10; r--;) { for (let j = 0; j < 4; j++) q(j, j + 4, j + 8, j + 12); for (let j = 0; j < 4; j++) q(j, 4 + (j + 1) % 4, 8 + (j + 2) % 4, 12 + (j + 3) % 4); }
      const z = bytes(y.map((v, j) => v + S[j] | 0)); for (let j = 0; j < 64 && i + j < m.length; j++) o[i + j] ^= z[j]; S[12]++;
    }
    return o;
  };
  const keys = (pin, salt) => scrypt(new TextEncoder().encode(pin.normalize('NFKC')), salt, 64, 17);
  return {
    sha, mac, scrypt, chacha,
    shut: (pin, m, salt) => { const k = keys(pin, salt), c = chacha(k.slice(0, 32), m); return join(salt, mac(k.slice(32), join(salt, c)), c); },
    open: (pin, t) => { const s = t.slice(0, 16), c = t.slice(48), k = keys(pin, s); return mac(k.slice(32), join(s, c)).every((v, i) => v === t[16 + i]) && chacha(k.slice(0, 32), c); }
  };
};
export const pinCore = core();

const page = (size, digits) => `<title>Locked</title><meta name=viewport content=width=device-width><style>body{margin:0;min-height:100vh;display:grid;place-items:center;background:#ffcf24;font:700 20px system-ui}form{display:grid;gap:14px;width:min(300px,80vw);padding:24px;background:#fff;border:3px solid;border-radius:8px;box-shadow:8px 8px #000}h1,p{margin:0}p{min-height:1.4em}input,button{font:inherit;padding:14px;border:2px solid;border-radius:6px;min-width:0;color:#000}button{background:#ff6bb0}</style><form id=f><h1>Locked</h1><input id=p type=password aria-label=PIN placeholder=PIN autocomplete=off autofocus${digits ? ' inputmode=numeric' : ''}><button id=b>Unlock</button><p id=m role=status></p></form><script>{
const C=(${core})();f.onsubmit=e=>{e.preventDefault();if(b.disabled||!p.value)return;b.disabled=1;m.textContent='Checking';setTimeout(async()=>{try{const t=new Uint8Array(await(await fetch(location)).arrayBuffer()).slice(-${size}),o=C.open(p.value,t);if(o){const h=await new Response(new Blob([o]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).text();document.open();document.write(h);return document.close()}m.textContent='Wrong PIN, or part of the link is missing'}catch(e){m.textContent='This link is damaged or cut short'}p.value='';p.focus();b.disabled=0},60)}}</script>`;

// Returns the same shape as pack(). The URL asks for the PIN and then becomes the page.
export function lockWithPin(html, pin, { trim = false } = {}) {
  if ([...pin].length < 4) throw new Error('Use at least 4 characters.');
  const tail = pinCore.shut(pin, deflate(new TextEncoder().encode(trim ? trimSource(html) : html)), crypto.getRandomValues(new Uint8Array(16)));
  return wrap(new TextEncoder().encode(page(tail.length, /^\d+$/.test(pin)).replace(/^\s+/gm, '')), tail);
}
// Rough time to try half of all combinations on one fast 16-core computer, at 0.3 s a guess per core.
export function crackTime(pin) {
  if (/^(.)\1*$/.test(pin) || '01234567890'.includes(pin) || '09876543210'.includes(pin) || /^(19|20)\d\d$/.test(pin)) return 'Seconds. This is one of the first PINs anyone tries.';
  const words = /^[a-z ]+$/i.test(pin) ? 7776 ** pin.trim().split(/ +/).length : 0; // plain words are guessed from a list
  const n = (/\d/.test(pin) ? 10 : 0) + (/[a-z]/.test(pin) ? 26 : 0) + (/[A-Z]/.test(pin) ? 26 : 0) + (/[^\da-zA-Z]/.test(pin) ? 20 : 0), s = (words || n ** [...pin].length) / 2 * .3 / 16;
  const [v, u] = s < 90 ? [s, 'second'] : s < 5400 ? [s / 60, 'minute'] : s < 129600 ? [s / 3600, 'hour'] : s < 5e7 ? [s / 86400, 'day'] : [s / 31557600, 'year'], r = Math.max(1, Math.round(v));
  return v > 10000 ? 'Thousands of years, if it is random.' : `About ${r.toLocaleString('en')} ${u}${r > 1 ? 's' : ''} for one fast computer, if it is random.`;
}
