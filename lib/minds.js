// Finds a model that can fill in recipes on this device, and hides the differences between them.
// A mind is { name, state: 'ready' | 'get' | 'none', why, level, custom, ask({ system, prompt, schema, max, signal }), get(progress) }
// level 1 writes lists, level 2 also stories and formulas; custom minds can write whole apps
import { pageWriter } from './local.js';

// 1. Inside the Android app (android/): the app passes our questions to Gemini Nano through ML Kit
function nanoBridge() {
  const waiting = new Map(); let n = 0;
  self.nano.onmessage = e => { const m = JSON.parse(e.data), w = waiting.get(m.id); if (!w) return; if (m.progress !== undefined) return w.progress?.(m.progress); waiting.delete(m.id); if (m.error) w.no(new Error(m.error)); else w.ok(m); };
  return (op, more = {}, progress, signal) => new Promise((ok, no) => {
    const id = ++n; if (signal?.aborted) return no(stopped()); waiting.set(id, { ok, no, progress });
    signal?.addEventListener('abort', () => { waiting.delete(id); self.nano.postMessage(JSON.stringify({ id, op: 'stop' })); no(stopped()); }, { once: true });
    self.nano.postMessage(JSON.stringify({ id, op, ...more }));
  });
}
const stopped = () => Object.assign(new Error('Stopped.'), { stop: true });
let bridge = null;
export const saveOnPhone = (name, type, base64) => (bridge ||= nanoBridge())('save', { name, type, base64 });

export async function findMind() {
  const phone = /Android/.test(navigator.userAgent);
  if (self.nano) {
    const call = bridge ||= nanoBridge(), s = await call('status').catch(e => ({ status: 'none', why: e.message }));
    return { name: 'Gemini Nano', level: 2, state: { available: 'ready', downloadable: 'get', downloading: 'get' }[s.status] || 'none',
      why: { available: 'Gemini Nano is ready on this phone. It works offline, and your ideas stay on the phone.', downloadable: 'This phone can run Gemini Nano, but has not downloaded it yet. Use Wi-Fi.', downloading: 'This phone is downloading Gemini Nano. Press the button to follow it.' }[s.status] || 'This phone does not offer Gemini Nano to apps.' + (s.why ? ' (' + s.why + ')' : ''),
      ask: async q => (await call('ask', { system: q.system, prompt: q.prompt, max: q.max }, null, q.signal)).text, get: p => call('download', {}, p) };
  }
  // 2. Inside Claude: the page may ask Claude, once the person agrees
  if (window.claude?.use) {
    const sample = await Promise.race([window.claude.use('sample').catch(() => null), new Promise(ok => setTimeout(ok, 8000))]);
    if (sample) return { name: 'Claude', state: 'ready', level: 3, custom: true, why: 'Claude makes the apps here. It needs a connection and counts towards your Claude usage.', get: async () => {},
      ask: async q => { try { return (await sample(q.system + '\n\n' + q.prompt, { signal: q.signal, modelTier: q.max < 50 ? 'quick' : 'default' })).text; } catch (e) { if (q.signal?.aborted) throw stopped(); throw Object.assign(new Error(e?.code === 'not_granted' ? 'Claude was not allowed to help on this page.' : e?.code === 'rate_limited' ? 'Claude is busy. Wait a minute, then try again.' : e?.message || 'Claude did not answer.'), { stop: true }); } } };
  }
  // 3. A writer the person already downloaded into this page
  const own = await pageWriter().catch(() => null); if (own?.state === 'ready') return own;
  // 4. Chrome on a computer: Gemini Nano is built into the browser. If it still has to download, our own writer is far smaller.
  if (self.LanguageModel) {
    const lang = (navigator.language || 'en').slice(0, 2), use = ['en', ...(['ja', 'es', 'de', 'fr'].includes(lang) ? [lang] : [])], opts = { expectedInputs: [{ type: 'text', languages: use }], expectedOutputs: [{ type: 'text', languages: use }] };
    const a = await LanguageModel.availability(opts).catch(() => 'unavailable');
    if (a === 'available' || (a !== 'unavailable' && !own)) return { name: 'Gemini Nano', level: 2, state: a === 'available' ? 'ready' : 'get',
      why: a === 'available' ? 'Gemini Nano is ready in this browser. It works offline, and your ideas stay on this computer.' : 'This browser can run Gemini Nano, but has not downloaded it yet. It needs 22 GB of free space, so use a good connection.',
      get: async p => (await LanguageModel.create({ ...opts, monitor: m => m.addEventListener('downloadprogress', e => p(Math.round(e.loaded * 100) + '%')) })).destroy(),
      ask: async q => {
        let s; try { s = await LanguageModel.create({ ...opts, signal: q.signal, initialPrompts: [{ role: 'system', content: q.system }] });
          try { return await s.prompt(q.prompt, { signal: q.signal, responseConstraint: q.schema }); } catch (e) { if (e.name !== 'NotSupportedError' || !q.schema) throw e; return await s.prompt(q.prompt, { signal: q.signal }); }
        } catch (e) { if (q.signal?.aborted) throw stopped(); throw e; } finally { s?.destroy(); }
      } };
  }
  if (own) return own;
  return { name: '', state: 'none', phone, why: 'Most ideas need no AI: just press Make it. This browser cannot run a writer of its own' + (phone ? ', but the Android app of this project can use Gemini Nano.' : '. Chrome or Edge on a computer with a graphics chip can.') };
}
