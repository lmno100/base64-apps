export function createSound({ context } = {}) {
  // Graph: bus -> limiter -> trim -> soft ceiling (under -3 dBFS) -> mute -> speakers.
  let ac = null, offline = false, timer = 0, muted = false, calmNow = false;
  let bus, mute, hall, wall, noise, graph = [], bed = null, pure = null, air = null;
  const playing = new Set(), loops = new Set(), last = {};

  const num = (v, d = 0, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, Number.isFinite(+v) ? +v : d));
  const rnd = (a, b) => a + Math.random() * (b - a);
  const pick = a => a[Math.random() * a.length | 0];
  const now = () => ac.currentTime;

  // --- node helpers ---
  const G = (v, dest) => { const n = ac.createGain(); n.gain.value = v; if (dest) n.connect(dest); return n; };
  const F = (type, f, q, dest) => {
    const n = ac.createBiquadFilter();
    n.type = type; n.frequency.value = f; n.Q.value = q;
    n.connect(dest); return n;
  };
  const O = (type, f, dest) => {
    const n = ac.createOscillator();
    n.type = type; n.frequency.value = f; n.connect(dest); return n;
  };
  const N = dest => {
    const n = ac.createBufferSource();
    n.buffer = noise; n.loop = true; n.connect(dest); return n;
  };
  // start a source; when it ends, unhook it and whatever belongs to it
  const run = (s, t, end, nodes = [], offset) => {
    s.start(t, offset ?? (s.loop ? rnd(0, 3) : 0));
    if (end) s.stop(end);
    playing.add(s);
    s.onended = () => { playing.delete(s); s.disconnect(); nodes.forEach(n => n.disconnect()); };
    return s;
  };
  // attack then exponential fall
  const env = (p, t, peak, a, d) => {
    p.setValueAtTime(0.0001, t);
    p.linearRampToValueAtTime(Math.max(peak, 0.0002), t + a);
    p.exponentialRampToValueAtTime(0.0001, t + a + d);
  };
  const glide = (p, v, t, tau) => p.setTargetAtTime(v, t, tau);
  // one enveloped oscillator, optionally sliding to another pitch
  const ping = (dest, t, f, peak, a, d, type = 'sine', to) => {
    const g = G(0, dest), o = O(type, f, g);
    env(g.gain, t, peak, a, d);
    if (to) o.frequency.exponentialRampToValueAtTime(to, t + a + d);
    run(o, t, t + a + d + 0.05, [g]);
  };
  // one enveloped band of noise
  const hiss = (dest, t, type, f, q, peak, a, d, to) => {
    const g = G(0, dest), flt = F(type, f, q, g), s = N(flt);
    env(g.gain, t, peak, a, d);
    if (to) {
      flt.frequency.setValueAtTime(f, t);
      flt.frequency.exponentialRampToValueAtTime(to, t + a + d);
    }
    run(s, t, t + a + d + 0.05, [flt, g]);
  };
  // temporary input with a reverb send, dropped after `life` seconds
  const space = (life, wet = 0.3, rev = hall) => {
    const g = G(1, bus), send = G(wet, rev);
    g.connect(send);
    const k = ac.createOscillator(); // silent clock for cleanup
    run(k, now(), now() + life, [g, send]);
    return g;
  };

  // A long-lived layer: out gain, reverb send, sources, optional event scheduler.
  const layer = (wet, rev = hall) => {
    const out = G(0, bus), send = G(wet, rev);
    out.connect(send);
    const l = { out, nodes: [out, send], srcs: [], tune: [], next: now() + 0.05, step: null };
    l.keep = n => (l.nodes.push(n), n);
    l.src = s => (l.srcs.push(run(s, now(), 0)), s);
    l.lfo = (rate, depth, param) => {
      const g = l.keep(G(depth)); g.connect(param);
      l.src(O('sine', rate, g));
    };
    loops.add(l);
    return l;
  };
  const kill = (l, fade) => {
    const t = now(), p = l.out.gain;
    loops.delete(l);
    p.cancelScheduledValues(t);
    p.setValueAtTime(p.value, t);
    p.linearRampToValueAtTime(0, t + fade);
    let left = l.srcs.length;
    l.srcs.forEach(s => {
      const done = s.onended;
      s.onended = () => { done(); if (!--left) l.nodes.forEach(n => n.disconnect()); };
      s.stop(t + fade + 0.05);
    });
  };
  // schedule events a little ahead (the whole render when offline)
  const pump = () => {
    if (!ac) return;
    const until = offline ? ac.length / ac.sampleRate : now() + 1.2;
    loops.forEach(l => {
      if (!l.step) return;
      if (l.next < now()) l.next = now() + 0.05;
      while (l.next < until) l.next += l.step(l.next);
    });
  };

  // decaying, progressively darker stereo noise
  const impulse = (secs, dark) => {
    const len = secs * ac.sampleRate | 0, b = ac.createBuffer(2, len, ac.sampleRate);
    for (let c = 0; c < 2; c++) {
      const d = b.getChannelData(c);
      for (let i = 0, y = 0; i < len; i++) {
        const x = i / len;
        y += (Math.random() * 2 - 1 - y) * (1 - dark * (0.4 + 0.6 * x));
        d[i] = y * Math.pow(1 - x, 3) * Math.min(1, i / (ac.sampleRate * 0.02));
      }
    }
    const v = ac.createConvolver();
    v.buffer = b; return v;
  };

  function start() {
    if (ac) { if (!offline) ac.resume?.()?.catch(() => {}); return; }
    const AC = globalThis.AudioContext || globalThis.webkitAudioContext;
    if (!context && !AC) return;
    try {
      ac = context || new AC();
      offline = typeof ac.startRendering === 'function';
      mute = G(muted ? 0 : 1, ac.destination);
      const clip = ac.createWaveShaper(), curve = new Float32Array(2049);
      for (let i = 0; i < 2049; i++) {
        const x = i / 1024 - 1, a = Math.abs(x);
        curve[i] = Math.sign(x) * (a < 0.45 ? a : 0.45 + 0.22 * Math.tanh((a - 0.45) / 0.22));
      }
      clip.curve = curve; clip.connect(mute);
      const trim = G(0.45, clip), lim = ac.createDynamicsCompressor();
      lim.threshold.value = -16; lim.knee.value = 8; lim.ratio.value = 12;
      lim.attack.value = 0.004; lim.release.value = 0.25;
      lim.connect(trim);
      bus = G(0.9, lim);
      hall = impulse(3.2, 0.5); wall = impulse(5.5, 0.82);
      const hallOut = G(0.8, bus), wallOut = F('lowpass', 1300, 0.5, bus);
      hall.connect(hallOut); wall.connect(wallOut);
      graph = [bus, lim, trim, clip, mute, hall, wall, hallOut, wallOut];
      noise = ac.createBuffer(1, ac.sampleRate * 4, ac.sampleRate);
      const d = noise.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      if (!offline) { timer = setInterval(pump, 150); ac.resume?.()?.catch(() => {}); }
    } catch { ac = null; }
  }

  function stop() {
    if (!ac) return;
    clearInterval(timer);
    const old = ac, nodes = graph, srcs = [...playing], m = mute.gain, t = now();
    ac = null; bed = pure = air = null;
    loops.clear(); playing.clear();
    m.setValueAtTime(m.value, t); m.linearRampToValueAtTime(0, t + 0.06);
    srcs.forEach(s => { try { s.stop(t + 0.07); } catch { /* already ended */ } });
    if (offline) return;
    setTimeout(() => {
      nodes.forEach(n => n.disconnect());
      if (!context) old.close?.()?.catch(() => {});
    }, 120);
  }

  function room(level) {
    if (!ac) return;
    const v = num(level);
    if (!air) {
      if (!v) return;
      air = layer(0);
      air.src(N(air.keep(F('lowpass', 380, 0.3, air.out))));
      const hum = air.keep(G(0.05, air.out));
      air.src(O('sine', 110, hum));
    }
    glide(air.out.gain, v * 0.035, now(), 0.4);
    if (!v) { kill(air, 1); air = null; }
  }

  function blip(kind) {
    if (!ac || now() - (last.blip ?? -1) < 0.04) return;
    last.blip = now();
    const t = now() + 0.005;
    if (kind === 'type') return hiss(bus, t, 'bandpass', rnd(1800, 2600), 3, 0.3, 0.004, 0.035);
    const [a, b] = kind === 'out' ? [520, 780] : [880, 660];
    ping(bus, t, a, 0.1, 0.012, 0.11);
    ping(bus, t + 0.08, b, 0.09, 0.012, 0.18);
  }

  // --- the three beasts ---
  const beds = {
    // glass: detuned choir, shimmering partials, swells that grow backwards
    mirror(l, dest) {
      const choir = l.keep(F('bandpass', 850, 0.7, dest));
      [220, 261.6, 311.1, 415.3].forEach((f, i) => [-11, 9].forEach(c => {
        const g = l.keep(G(0.055, choir)), o = l.src(O('sawtooth', f, g));
        o.detune.value = c; l.tune.push(o);
        l.lfo(0.07 + i * 0.043 + c * 0.001, 9, o.detune);
      }));
      [1760, 2489, 3322].forEach((f, i) => {
        const g = l.keep(G(0.012, dest)), o = l.src(O('sine', f, g));
        l.tune.push(o);
        l.lfo(0.3 + i * 0.21, 0.011, g.gain);
        l.lfo(0.11 + i * 0.05, 6, o.detune);
      });
      l.step = t => {
        const root = pick([622.3, 659.3, 830.6, 932.3]), len = calmNow ? 3.2 : rnd(1.6, 2.6);
        [1, 1.007, 1.498, 2.01].forEach(r => {
          const g = l.keep(G(0, dest)), o = O('sine', root * r, g);
          g.gain.setValueAtTime(0.0008, t);
          g.gain.exponentialRampToValueAtTime(0.085, t + len);
          g.gain.linearRampToValueAtTime(0, t + len + (calmNow ? 0.4 : 0.07));
          run(o, t, t + len + 0.5, [g]);
          l.nodes.splice(l.nodes.indexOf(g), 1); // the source cleans this one
        });
        return len + rnd(0.8, 2.4);
      };
    },
    // broadcast: hunting radio noise, carriers, mains buzz, stuttering gate
    static(l, dest) {
      const gate = l.keep(G(1, dest));
      const band = l.keep(F('bandpass', 1900, 1.4, l.keep(G(0.3, gate))));
      l.src(N(band));
      l.lfo(0.13, 1100, band.frequency);
      l.lfo(2.9, 250, band.frequency);
      [[1004, 0.028], [1457, 0.016], [2750, 0.006]].forEach(([f, v], i) => {
        const o = l.src(O('sine', f, l.keep(G(v, gate))));
        l.tune.push(o);
        l.lfo(0.2 + i * 0.17, 25 + i * 30, o.detune);
      });
      const buzz = l.keep(F('lowpass', 420, 1, dest));
      l.tune.push(l.src(O('square', 60, l.keep(G(0.04, buzz)))));
      const g = gate.gain;
      l.step = t => {
        if (calmNow) { glide(g, rnd(0.55, 1), t, 0.2); return rnd(0.7, 1.4); }
        if (Math.random() < 0.3) { // st-st-stutter
          const n = 3 + Math.random() * 4 | 0, d = rnd(0.06, 0.11);
          for (let i = 0; i < n; i++) {
            glide(g, 1, t + i * d, 0.005);
            glide(g, 0.08, t + i * d + d * 0.55, 0.005);
          }
          return n * d;
        }
        glide(g, pick([1, 0.8, 0.6, 0.15]), t, 0.012);
        if (Math.random() < 0.15) ping(dest, t, pick([800, 1200, 1600]), 0.04, 0.01, 0.12);
        return rnd(0.12, 0.6);
      };
    },
    // patient: sub, slow heart, thin wind, the odd counted tick
    hollow(l, dest) {
      [[41, 0.038], [41.6, 0.022]].forEach(([f, v]) =>
        l.tune.push(l.src(O('sine', f, l.keep(G(v, dest))))));
      const blow = l.keep(G(0.08, dest)), band = l.keep(F('bandpass', 430, 5, blow));
      l.src(N(band));
      l.lfo(0.061, 170, band.frequency);
      l.lfo(0.093, 0.05, blow.gain);
      let beat = 0;
      l.step = t => {
        ping(dest, t, 78, 0.13, 0.025, 0.22, 'sine', 42);
        ping(dest, t + 0.3, 66, 0.09, 0.025, 0.2, 'sine', 40);
        if (++beat % 5 === 3)
          for (let i = 0; i < 3; i++) hiss(dest, t + 0.7 + i * 0.26, 'bandpass', 2300, 14, 0.06, 0.004, 0.05);
        return calmNow ? 2.1 : 1.65;
      };
    },
  };

  function possess(beastId, intensity, calm) {
    if (!ac) return;
    const id = Object.hasOwn(beds, beastId) ? beastId : 'hollow', k = num(intensity, 0.5);
    calmNow = !!calm;
    if (bed && bed.id !== id) { kill(bed, 0.6); bed = null; }
    if (!bed) {
      bed = layer(id === 'hollow' ? 0.15 : 0.35);
      bed.id = id;
      bed.tone = bed.keep(F('lowpass', 800, 0.5, bed.out));
      beds[id](bed, bed.tone);
    }
    glide(bed.out.gain, (0.45 + 0.55 * k) * (calmNow ? 0.7 : 1), now(), 0.8);
    glide(bed.tone.frequency, (calmNow ? 1400 : 2200) + 5000 * k, now(), 0.8);
    pump();
  }

  // everything sags, closes and is swallowed
  function release() {
    if (!ac || !bed) return;
    const l = bed, t = now();
    bed = null;
    l.tune.forEach(o => glide(o.detune, -2400, t, 0.5));
    glide(l.tone.frequency, 60, t, 0.35);
    kill(l, 1.4);
    const s = space(6, 0.5);
    hiss(s, t, 'bandpass', 2400, 1.2, 0.09, 0.9, 0.3, 150);
    ping(s, t + 1.15, 90, 0.22, 0.03, 0.7, 'sine', 36);
    ping(s, t + 1.3, 1318.5, 0.025, 0.02, 1.8);
  }

  const bell = (dest, t, f, v, len) =>
    [[1, 1], [2, 0.35], [2.76, 0.18], [5.4, 0.05]].forEach(([r, a]) =>
      ping(dest, t, f * r, v * a, 0.012, len / Math.sqrt(r)));

  const stings = {
    hit(s, t, v, a) {
      ping(s, t, 120, 0.3 * v, a, 0.5, 'sine', 38);
      hiss(s, t, 'lowpass', 900, 0.7, 0.16 * v, a, 0.25, 120);
    },
    crack(s, t, v, a) {
      [0, 0.035, 0.09, 0.19].forEach(d => hiss(s, t + d, 'highpass', 2800, 0.7, 0.14 * v, a / 4, 0.045));
      [2093, 3136, 4435].forEach((f, i) => ping(s, t + i * 0.04, f, 0.035 * v, a, 0.7));
    },
    riser(s, t, v) {
      hiss(s, t, 'bandpass', 250, 3, 0.3 * v, 2.2, 0.25, 3500);
      [110, 111.5].forEach(f => ping(s, t, f, 0.04 * v, 2.2, 0.2, 'sawtooth', f * 4));
    },
    breath(s, t, v) {
      hiss(s, t, 'bandpass', 900, 2, 0.14 * v, 0.7, 0.25, 1500);
      hiss(s, t + 1.15, 'bandpass', 1100, 2, 0.19 * v, 0.25, 1.1, 450);
    },
    knock(s, t, v, a) {
      [0, 0.42, 0.84].forEach(d => {
        ping(s, t + d, 190, 0.28 * v, a / 2, 0.11, 'sine', 110);
        hiss(s, t + d, 'bandpass', 520, 4, 0.22 * v, a / 2, 0.06);
      });
    },
    win(s, t, v) { // a warm major chord opening out, then small bells
      [130.8, 196, 329.6, 392, 523.3].forEach((f, i) => {
        ping(s, t + i * 0.09, f, 0.06 * v, 0.6, 3);
        ping(s, t + i * 0.09, f * 1.004, 0.02 * v, 0.8, 2.6, 'triangle');
      });
      [783.99, 1046.5, 1318.5].forEach((f, i) => bell(s, t + 0.5 + i * 0.22, f, 0.04 * v, 2));
    },
    lose(s, t, v) {
      [220, 233.1, 311.1].forEach(f => ping(s, t, f, 0.06 * v, 0.15, 2.6, 'triangle', f * 0.5));
      ping(s, t, 82, 0.2 * v, 0.08, 2.8, 'sine', 30);
    },
  };

  const loud = { hit: 2.2, crack: 2.4, riser: 2, breath: 2.6, knock: 1.7, win: 1, lose: 1 };
  function sting(kind) {
    if (!ac || !Object.hasOwn(stings, kind) || now() - (last[kind] ?? -9) < 0.25) return;
    last[kind] = now();
    stings[kind](space(7), now() + 0.01, loud[kind] * (calmNow ? 0.6 : 1), calmNow ? 0.08 : 0.018);
  }

  // --- the soul: a woman's wordless voice behind a wall ---
  const phrases = [ // falling, sighing lines in A minor
    [659.3, 587.3, 523.3, 440], [440, 523.3, 493.9], [523.3, 493.9, 415.3, 440],
    [698.5, 659.3], [392, 440, 523.3, 440], [659.3, 698.5, 659.3, 523.3, 493.9],
  ];
  const vowels = [[750, 1150, 2800], [450, 800, 2650], [360, 750, 2500]]; // ah, oh, oo

  function makeVoice() {
    const l = layer(1.1, wall);
    const muffle = l.keep(F('lowpass', 1250, 0.4, l.keep(F('lowpass', 1500, 0.5, l.out))));
    const amp = l.keep(G(0, muffle));
    const forms = vowels[0].map((f, i) => l.keep(F('bandpass', f, [4, 6, 8][i], l.keep(G([1, 0.6, 0.15][i], amp)))));
    const mix = l.keep(G(1));
    forms.forEach(f => mix.connect(f));
    mix.connect(l.keep(F('lowpass', 700, 0.5, l.keep(G(0.35, amp))))); // chest of the tone
    const soft = l.keep(F('lowpass', 2200, 0.3, mix));
    const voice = l.src(O('sawtooth', 440, l.keep(G(0.5, soft))));
    const pureTone = l.src(O('triangle', 440, l.keep(G(0.3, mix))));
    l.src(N(l.keep(G(0.07, mix)))); // breath
    const vib = l.keep(G(8));
    vib.connect(voice.detune); vib.connect(pureTone.detune);
    const rate = l.src(O('sine', 5.1, vib));
    l.lfo(0.37, 0.35, rate.frequency);
    l.lfo(0.8, 7, voice.detune);
    let notes;
    l.step = t => {
      notes = pick(phrases.filter(p => p !== notes));
      const vowel = pick([0, 1, 1, 2]);
      let at = t;
      forms.forEach((f, i) => glide(f.frequency, vowels[vowel][i], at, 0.3));
      notes.forEach((f, i) => {
        const len = rnd(0.75, 1.2) * (i === notes.length - 1 ? 1.9 : 1);
        for (const o of [voice, pureTone]) {
          if (!i) o.frequency.setValueAtTime(f * 0.94, at);
          glide(o.frequency, f, at, i ? 0.09 : 0.16);
        }
        glide(vib.gain, 7, at, 0.05);
        glide(vib.gain, 38, at + 0.35, 0.25);
        glide(amp.gain, i ? 0.8 : 1, at, i ? 0.12 : 0.35);
        glide(amp.gain, 0.55, at + len * 0.7, 0.2);
        at += len;
      });
      forms.forEach((f, i) => glide(f.frequency, vowels[2][i], at - 0.8, 0.4));
      glide(amp.gain, 0, at - 0.25, 0.3);
      return at - t + rnd(1.8, 3.8);
    };
    return l;
  }

  function moan(amount) {
    if (!ac) return;
    const v = num(amount);
    if (!v) { if (pure) kill(pure, 1.5); pure = null; return; }
    pure ||= makeVoice();
    glide(pure.out.gain, 0.12 * v, now(), 0.5);
    pump();
  }

  const bells = [392, 493.9, 587.3, 784];
  function tone(i, seconds) {
    if (!ac) return;
    const len = num(seconds, 0.6, 0.1, 4);
    bell(space(len + 4, 0.2), now() + 0.005, bells[num(i, 0, 0, 3) | 0], 0.14, len * 1.4);
  }

  function note(hz, seconds, gain) {
    if (!ac) return;
    const f = num(hz, 440, 20, 8000), len = num(seconds, 0.5, 0.05, 12), v = 0.16 * num(gain, 0.6);
    const t = now() + 0.005, s = space(len + 3, 0.15), a = Math.min(0.05, len / 3);
    const g = G(0, s), o = O('triangle', f, g);
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(v, t + a);
    g.gain.setValueAtTime(v, t + len - a);
    g.gain.linearRampToValueAtTime(0, t + len + 0.08);
    run(o, t, t + len + 0.1, [g]);
  }

  // the player's own voice, returned wrong: slow and low, the end of it backwards
  function steal(audio, sampleRate) {
    if (!ac || !audio) return;
    const data = audio.getChannelData ? audio.getChannelData(0) : audio;
    const rate = num(audio.sampleRate || sampleRate, ac.sampleRate, 8000, 96000);
    const n = Math.min(data.length || 0, rate * 6 | 0);
    if (n < rate * 0.1) return;
    const clean = i => (Number.isFinite(data[i]) ? data[i] : 0);
    let sum = 0, peak = 0;
    for (let i = 0; i < n; i++) { sum += clean(i) ** 2; peak = Math.max(peak, Math.abs(clean(i))); }
    if (peak < 0.002) return;
    const k = Math.min(0.11 / Math.sqrt(sum / n), 0.5 / peak, 12);
    const fwd = ac.createBuffer(1, n, rate), rev = ac.createBuffer(1, n, rate);
    const a = fwd.getChannelData(0), b = rev.getChannelData(0), edge = rate * 0.03;
    for (let i = 0; i < n; i++) a[i] = clean(i) * k * Math.min(1, i / edge, (n - 1 - i) / edge);
    for (let i = 0; i < n; i++) b[i] = a[n - 1 - i];
    const dur = n / rate, t = now() + 0.05, s = space(dur * 2.6 + 6, 0.7);
    const say = (buf, when, speed, vol, from = 0) => {
      const g = G(vol, s), lp = F('lowpass', 2400, 0.7, g), src = ac.createBufferSource();
      src.buffer = buf; src.playbackRate.value = speed; src.connect(lp);
      run(src, when, 0, [lp, g], from);
    };
    say(fwd, t, 0.76, 0.8);
    say(rev, t + dur / 0.76 * 0.7, 0.68, 0.5, dur * 0.4);
    say(fwd, t + 0.18, 0.5, 0.25);
  }

  return {
    start, stop, room, blip, possess, release, sting, moan, tone, note, steal,
    mute(b) {
      muted = !!b;
      if (ac) glide(mute.gain, muted ? 0 : 1, now(), 0.03);
    },
    context: () => ac,
  };
}
