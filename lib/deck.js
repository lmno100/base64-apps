// Shared by Scratch that and Super G. build.mjs copies it between their marker lines.
// ---- The needle. Runs on the audio thread and is the only clock: it moves over the clip's own samples, forwards or backwards,
// at whatever speed the hand asks for, and the picture is drawn from where it says it is.
function makeDeck(sr) {
  let L = null, R = null, n = 0, ratio = 1, pos = 0, rate = 0, held = false, motor = false, goal = 0, step = 0, left = 0, cut = false, gain = 0, vol = 1, spin = .1, since = 0;
  const near = s => 1 - Math.exp(-1 / (s * sr)), quick = near(.004), soft = near(.002);
  const at = (A, x) => { let i = Math.floor(x); const f = x - i; i = ((i % n) + n) % n; const b = A[i], a = A[i ? i - 1 : n - 1], c = A[i + 1 < n ? i + 1 : 0], d = A[i + 2 < n ? i + 2 : i + 2 - n]; return b + .5 * f * (c - a + f * (2 * a - 5 * b + 4 * c - d + f * (3 * (b - c) + d - a))); };
  // Faster than normal, neighbouring samples are averaged, or the skipped ones would come out as harsh false notes.
  const read = (A, x, v) => { const s = Math.abs(v); if (s <= 1.25) return at(A, x); const k = Math.min(10, Math.ceil(s)); let t = 0; for (let j = 0; j < k; j++) t += at(A, x + v * ((j + .5) / k - .5)); return t / k; };
  return {
    tell(m) {
      if (m.clip) { L = m.clip.L; R = m.clip.R || L; n = L.length; ratio = m.clip.sr / sr; pos = (m.clip.at || 0) * m.clip.sr; goal = pos; rate = 0; held = false; }
      if ('motor' in m) { motor = m.motor; spin = motor ? .06 : .13; } if ('cut' in m) cut = m.cut; if ('vol' in m) vol = m.vol;
      if ('jump' in m) { pos = goal = m.jump * ratio * sr; left = 0; }
      if (m.grab) { held = true; goal = pos; left = 0; }
      // The hand has moved this many seconds of clip since the last event, and took this many ms: spread it out, so steps are not heard.
      // What is left of the last move joins the next one, so events that arrive in a bunch do not make a jolt.
      if ('move' in m && held) { const rest = step * left; left = Math.max(1, Math.round(clamp3(m.ms, 6, 34) / 1000 * sr)); step = (rest + m.move * ratio * sr) / left; }
      if (m.drop) { held = false; left = 0; spin = motor ? .07 : .05; }
    },
    fill(a, b, N) {
      if (!n) { a.fill(0); b.fill(0); return null; }
      const free = near(spin), top = 14 * ratio;
      for (let i = 0; i < N; i++) {
        let want; if (held) { let v = 0; if (left > 0) { goal += step; left--; v = step; } want = v + (goal - pos) / (.018 * sr); rate += (want - rate) * quick; } else { want = motor ? ratio : 0; rate += (want - rate) * free; if (Math.abs(want - rate) < 1e-5) rate = want; }
        rate = rate > top ? top : rate < -top ? -top : rate; const s = Math.abs(rate) / ratio, edge = Math.min(((pos % n) + n) % n, n - ((pos % n) + n) % n) / (.004 * sr * ratio); // a needle that stands still makes no sound; the join of the loop is faded
        gain += ((cut ? 0 : vol) * Math.min(1, s / .1) * Math.min(1, edge) - gain) * soft; a[i] = read(L, pos, rate) * gain; b[i] = R === L ? a[i] : read(R, pos, rate) * gain; pos += rate;
      }
      if (!held && Math.abs(pos) > n * 50) pos = ((pos % n) + n) % n; since += N; if (since < sr / 125) return null; since = 0; return { p: (((pos % n) + n) % n) / (ratio * sr), v: rate / ratio };
    },
  };
  function clamp3(v, a, b) { return v < a ? a : v > b ? b : v; }
}
const WORKLET = `const makeDeck=${makeDeck};registerProcessor('deck',class extends AudioWorkletProcessor{constructor(){super();this.d=makeDeck(sampleRate);this.port.onmessage=e=>this.d.tell(e.data)}process(i,o){const a=o[0][0],b=o[0][1]||a,r=this.d.fill(a,b,a.length);if(r)this.port.postMessage(r);return true}});registerProcessor('tape',class extends AudioWorkletProcessor{process(i){const x=i[0];if(x.length)this.port.postMessage(x.slice(0,2).map(c=>c.slice()));return true}});`;
