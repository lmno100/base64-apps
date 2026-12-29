// A language model that runs inside the page, with Transformers.js, on the graphics chip. Nothing is fetched until the person
// presses Download. It lives in its own worker: a failed load poisons every later load on the same page, and only ending
// the worker gives the memory back.
const LIB = 'https://cdn.jsdelivr.net/npm/@huggingface/transformers@4.3.2';
export const WRITERS = [
  { id: 'onnx-community/Qwen3-0.6B-ONNX', name: 'Qwen3 0.6B', size: '580 MB', level: 1, note: 'Smaller. Writes lists. Works on more phones.' },
  { id: 'onnx-community/LFM3-1.7B-ONNX', name: 'LFM3 1.7B', size: '1.1 GB', level: 2, note: 'Stronger. Also writes stories. Needs a recent phone or computer. Not tested yet.' }
];
const WORKER = `let T, g, halt; const say = (id, m) => postMessage({ id, ...m });
onmessage = async ({ data: q }) => { if (q.op === 'stop') { halt?.interrupt(); return; } try {
  if (q.op === 'load') { T = await import('${LIB}'); T.env.allowLocalModels = false; let last = -1; g = await T.pipeline('text-generation', q.model, { device: 'webgpu', dtype: q.dtype, progress_callback: p => { if (p.status === 'progress_total' && Math.floor(p.progress) !== last) say(q.id, { progress: last = Math.floor(p.progress) }); } }); return say(q.id, { text: 'ready' }); }
  halt = new T.InterruptableStoppingCriteria(); const text = g.tokenizer.apply_chat_template([{ role: 'system', content: q.system }, { role: 'user', content: q.prompt }], { tokenize: false, add_generation_prompt: true, enable_thinking: false });
  const r = await g(text, { max_new_tokens: q.max || 200, do_sample: q.temperature > 0, ...(q.temperature > 0 ? { temperature: q.temperature, top_k: 40 } : {}), repetition_penalty: 1.05, return_full_text: false, add_special_tokens: false, stopping_criteria: halt }); say(q.id, { text: r[0].generated_text.replace(/<think>[\\s\\S]*?<\\/think>/g, '') });
} catch (e) { say(q.id, { error: String(e?.message || e).slice(0, 200) }); } };`;
let worker = null, loaded = null, count = 0; const open = new Map();
function drop() { worker?.terminate(); worker = loaded = null; for (const w of open.values()) w.no(new Error('The writer was closed.')); open.clear(); }
function send(op, more = {}, progress, signal) {
  if (!worker) { const url = URL.createObjectURL(new Blob([WORKER], { type: 'text/javascript' })); worker = new Worker(url, { type: 'module' }); worker.onmessage = ({ data: m }) => { const w = open.get(m.id); if (!w) return; if (m.progress !== undefined) return w.progress?.(m.progress); open.delete(m.id); m.error ? w.no(new Error(m.error)) : w.ok(m.text); }; worker.onerror = () => drop(); }
  return new Promise((ok, no) => { const id = ++count, halted = () => { open.delete(id); worker?.postMessage({ op: 'stop' }); no(Object.assign(new Error('Stopped.'), { stop: true })); }; if (signal?.aborted) return halted(); signal?.addEventListener('abort', halted, { once: true }); open.set(id, { ok, no, progress }); worker.postMessage({ id, op, ...more }); });
}
const saved = () => { try { return WRITERS.find(w => w.id === localStorage['page-writer']) || null; } catch { return null; } };
export async function removeWriter() { drop(); try { delete localStorage['page-writer']; } catch { /* private mode */ } const c = await caches.open('transformers-cache'); for (const r of await c.keys()) if (WRITERS.some(w => r.url.includes(w.id))) await c.delete(r); }

export async function pageWriter() {
  if (!isSecureContext || !/^https?:$/.test(location.protocol) || self !== top || !navigator.gpu) return null; const chip = await navigator.gpu.requestAdapter().catch(() => null); if (!chip) return null; const dtype = chip.features.has('shader-f16') ? 'q4f16' : 'q4', have = saved();
  const load = (w, p, signal) => loaded?.id === w.id ? loaded.done : (loaded = { id: w.id, done: send('load', { model: w.id, dtype }, p, signal).catch(e => { drop(); throw e; }) }).done;
  return { name: have ? have.name : '', local: true, level: have?.level || 0, state: have ? 'ready' : 'get', why: have ? `${have.name} is on this device. It works offline, and your ideas stay here.` : 'Most ideas need no AI: just press Make it. For lists and stories on any topic, this browser can run a small writer of its own. It downloads once, then works offline.',
    warm: () => { if (have) load(have).catch(() => {}); },
    get: async (p, id) => { const w = WRITERS.find(x => x.id === id) || WRITERS[0]; navigator.storage?.persist?.().catch(() => {}); await load(w, n => p(n + '%')); try { localStorage['page-writer'] = w.id; } catch { /* asked again next time */ } },
    ask: async q => { await load(have, null, q.signal); return send('ask', { system: q.system, prompt: q.prompt, max: q.max, temperature: q.temperature || 0 }, null, q.signal); } };
}
