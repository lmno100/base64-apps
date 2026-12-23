// Encrypts an app so that only a passkey (fingerprint, face or device PIN) or a recovery phrase opens it.
// Works like a disk with several key slots: one random key encrypts the app, and each slot wraps that key.
// Needs WebCrypto, so it runs on https, on localhost and in Node, but not in a data: page.
//
// AES-256-GCM (RFC 5116), HKDF (RFC 5869), PBKDF2 (RFC 8018), SHA-256 (RFC 6234), base64url (RFC 4648)

const INFO = new TextEncoder().encode('url-app-lock v1'), ROUNDS = 600000, C = () => globalThis.crypto.subtle;
export const random = n => globalThis.crypto.getRandomValues(new Uint8Array(n));
export const to64 = u => { let s = ''; for (let i = 0; i < u.length; i += 8192) s += String.fromCharCode(...u.subarray(i, i + 8192)); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); };
export const from64 = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
const aes = raw => C().importKey('raw', raw, 'AES-GCM', false, ['encrypt', 'decrypt']);
const box = async (key, iv, data) => new Uint8Array(await C().encrypt({ name: 'AES-GCM', iv, additionalData: INFO }, key, data));
const unbox = async (key, iv, data) => new Uint8Array(await C().decrypt({ name: 'AES-GCM', iv, additionalData: INFO }, key, data));
const AES = { name: 'AES-GCM', length: 256 };
const passkeyKey = async prf => C().deriveKey({ name: 'HKDF', hash: 'SHA-256', salt: new Uint8Array(32), info: INFO }, await C().importKey('raw', prf, 'HKDF', false, ['deriveKey']), AES, false, ['encrypt', 'decrypt']);
const phraseKey = async (phrase, salt) => C().deriveKey({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations: ROUNDS }, await C().importKey('raw', new TextEncoder().encode(phrase.normalize('NFKC')), 'PBKDF2', false, ['deriveKey']), AES, false, ['encrypt', 'decrypt']);

// passkey: { id, salt, prf } or null. phrase: text or ''. Returns one URL-safe string.
export async function seal(bytes, { passkey, phrase }) {
  if (!passkey && !phrase) throw new Error('A lock needs a passkey or a recovery phrase.');
  const raw = random(32), iv = random(12), out = [iv, await box(await aes(raw), iv, bytes)];
  if (passkey) { const n = random(12); out.push(passkey.id, passkey.salt, n, await box(await passkeyKey(passkey.prf), n, raw)); } else out.push([], [], [], []);
  if (phrase) { const s = random(16), n = random(12); out.push(s, n, await box(await phraseKey(phrase, s), n, raw)); } else out.push([], [], []);
  return '1.' + out.map(x => to64(Uint8Array.from(x))).join('.');
}
export function read(text) {
  const p = text.split('.'); if (p[0] !== '1' || p.length !== 10) throw new Error('That lock is damaged or cut short.');
  const [iv, data, id, salt, kn, kw, ps, pn, pw] = p.slice(1).map(from64);
  return { iv, data, passkey: id.length ? { id, salt, n: kn, w: kw } : null, phrase: pw.length ? { s: ps, n: pn, w: pw } : null };
}
export async function openWithPasskey(lock, prf) { const raw = await unbox(await passkeyKey(prf), lock.passkey.n, lock.passkey.w); return unbox(await aes(raw), lock.iv, lock.data); }
export async function openWithPhrase(lock, phrase) { const raw = await unbox(await phraseKey(phrase, lock.phrase.s), lock.phrase.n, lock.phrase.w); return unbox(await aes(raw), lock.iv, lock.data); }
