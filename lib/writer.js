// Turns an idea into an app, cheapest honest way first:
//   1. the idea's own words   2. facts built in   3. facts from Wikipedia   4. a model, for lists and stories only
// Tested on real models of 0.5 and 0.6 billion numbers in a web page: they write decent lists, copy any example they are shown,
// get worse when made to answer in JSON, and invent facts. So a small model is only ever asked "list some things" or "say one thing".
import { KINDS, cook, makeApp } from './recipes.js';
import { draft } from './draft.js';
import { lookUp, quizFrom } from './facts.js';

const clean = s => s.replace(/[<>]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 200), same = s => String(s).toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ''), cap = s => s.charAt(0).toUpperCase() + s.slice(1);
const SYSTEM_LIST = 'You write short content for small apps, in the language of the topic.';
// tidies "1. **Pack the tent:** and pegs" into "Pack the tent"
export const lines = t => String(t).split('\n').map(l => l.replace(/^\s*(?:[-*\u2022]+|\d+[.):])\s*/, '').replace(/\*\*|__|`/g, '').replace(/\s*[:\u2013\u2014](?:\s.*)?$/, '').replace(/^["'\u201c]+|["'\u201d.,;]+$/g, '').trim()).filter(l => l && l.length <= 60 && !/^(?:sure|here|okay|of course|claro|aqu[ií])\b/i.test(l));
const ASK = { picker: ['choices', 'List 8 good options. Short names only, one per line.', { button: 'Pick one' }], checklist: ['items', 'List 8 things to do or bring, in a sensible order. A few words each, one per line.'], draw: ['ideas', 'List 8 fun things to draw. A few words each, one per line.'], counter: ['things', 'List 3 things a person could count. Two words each, one per line.'], timer: ['steps', 'List 6 steps or exercises, in order. Short names only, one per line.'] };

export async function writeList(kind, idea, ask, step = () => {}) {
  const [field, order, extra] = ASK[kind], got = [], seen = new Set(), want = kind === 'counter' ? 3 : kind === 'timer' ? 6 : 8;
  for (let go = 0; go < 2 && got.length < want; go++) { step(go ? 'Finding a few more' : 'Writing the list'); const t = await ask({ system: SYSTEM_LIST, prompt: `Topic: ${clean(idea)}.\n${order}${got.length ? `\nDo not repeat: ${got.join(', ')}.` : ''}`, max: 120, temperature: go * .7 }); const all = lines(t); for (const l of all) { const k = same(l); if (k && !seen.has(k) && got.length < want) { seen.add(k); got.push(cap(l)); } } }
  if (got.length < 3) throw new Error('The model could not write a list for this.'); const secs = /yoga|stretch|medita/i.test(idea) ? 45 : 30;
  return { ...extra, [field]: kind === 'counter' ? got.map(n => ({ name: n.slice(0, 30), step: 1, goal: 0 })) : kind === 'timer' ? got.flatMap((n, i) => [{ name: n.slice(0, 40), seconds: secs }, ...(i < got.length - 1 && /workout|exercise|training|hiit|ejercicio/i.test(idea) ? [{ name: 'Rest', seconds: 10 }] : [])]) : got, ...(kind === 'timer' ? { rounds: 1 } : {}), ...(kind === 'draw' ? { colors: ['#000000', '#ff3348', '#ff9a3d', '#ffcf24', '#2fbf5b', '#1f9dff', '#a274ff', '#ffffff'] } : {}) };
}
// the shape of a story is fixed: one start, two turns, four endings. The model only writes the words.
export async function writeStory(idea, ask, step = () => {}) {
  const topic = clean(idea), scenes = []; let n = 0; const say = async (rest, temperature = .5) => { step(`Writing scene ${++n} of 7`); const t = String(await ask({ system: SYSTEM_LIST, prompt: `Story: ${topic}. Speak to the reader as "you".\n${rest}\nTwo short sentences. Only the story, no choices.`, max: 90, temperature })).replace(/\*\*|^["\s]+|["\s]+$/g, '').replace(/\s+/g, ' '); const cut = /^.{20,380}[.!?\u201d"](?=\s|$)/.exec(t)?.[0]; if (!cut) throw new Error('The model lost the thread.'); return cut; };
  const turn = async so => { const a = lines(await ask({ system: SYSTEM_LIST, prompt: `${so}\nList 2 different things the reader could do next. A few words each, starting with a verb, one per line.`, max: 40, temperature: .5 })).slice(0, 2); return a.length === 2 && same(a[0]) !== same(a[1]) ? a.map(x => cap(x).slice(0, 58)) : ['Go closer', 'Turn back']; };
  const first = await say('Write the first scene.'), one = await turn(first); scenes.push({ id: 'start', text: first, choices: [{ label: one[0], to: 'a' }, { label: one[1], to: 'b' }] });
  for (const [id, did] of [['a', one[0]], ['b', one[1]]]) { const t = await say(`So far: ${first}\nThe reader chose: ${did}. Write what happens next.`), two = await turn(t); scenes.push({ id, text: t, choices: [{ label: two[0], to: id + '1' }, { label: two[1], to: id + '2' }] }); for (const [k, d] of two.entries()) scenes.push({ id: id + (k + 1), text: await say(`So far: ${first} ${t}\nThe reader chose: ${d}. Write how the story ends.`), choices: [] }); } return { scenes };
}

// mind: { custom, level, ask } or null. level 1 can only write lists, level 2 also stories and formulas.
// Returns { kind, html, by } where by is words, wiki, stock or model. Throws { need: true } when a writer is required.
export async function fromIdea(idea, mind, { step = () => {}, signal, look = lookUp } = {}) {
  const d = draft(idea), top = { title: d.data.title, color: d.data.color }, done = (kind, data, by) => ({ kind, html: cook(kind, { ...data, ...top }), by }), stop = e => { if (e?.stop || signal?.aborted) throw Object.assign(new Error('Stopped.'), { stop: true }); };
  if (d.level === 'whole') return done(d.kind, d.data, 'words');
  if (mind?.custom) return { ...await makeApp(idea, mind.ask, { custom: true, step }), by: 'model' };
  if (d.kind === 'quiz' || d.kind === 'cards') {
    step('Looking it up on Wikipedia'); let why = 'Wikipedia has too little on this. Try a broader topic.'; try { const w = await look(idea, { signal }); if (w.items.length >= 4) { const pairs = w.items.map(i => [i.clue, i.name]); return done(d.kind, d.kind === 'quiz' ? { questions: quizFrom(pairs.slice(0, 10), k => `${w.lang === 'es' ? '\u00bfQu\u00e9 es?' : 'What is it?'} ${k}`, 6), credit: w.credit } : { cards: pairs.slice(0, 12).map(([back, front]) => ({ front, back: back.slice(0, 200) })), credit: w.credit }, 'wiki'); } } catch (e) { stop(e); why = e?.busy ? 'Wikipedia is busy. Wait a minute, then try again.' : 'Wikipedia could not be reached.'; }
    if (mind?.level > 1) return { ...await makeApp(idea, mind.ask, { kind: d.kind, step }), by: 'model' }; throw new Error(why);
  }
  if (mind) try { if (ASK[d.kind]) return done(d.kind, await writeList(d.kind, idea, mind.ask, step), 'model'); if (mind.level > 1 && d.kind === 'story') return done('story', await writeStory(idea, mind.ask, step), 'model'); if (mind.level > 1 && d.kind === 'calc') return { ...await makeApp(idea, mind.ask, { kind: 'calc', step }), by: 'model' }; } catch (e) { stop(e); if (d.level !== 'stock') throw e; }
  if (d.level === 'stock') return done(d.kind, d.data, 'stock');
  throw Object.assign(new Error(d.kind === 'calc' ? 'This formula is not built in.' : 'This list has to be written.'), { need: true, kind: d.kind });
}
