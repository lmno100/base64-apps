// Sensors for Wren. Each permission is asked on its own; a refusal or a missing API only sets that one to false.
export function createSensors() {
  const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
  const quiet = (fn) => { try { return fn(); } catch (e) { return undefined; } };
  const stopTracks = (s) => quiet(() => s && s.getTracks().forEach((t) => t.stop()));

  let video = null;
  let camStream = null, micStream = null, camTimer = 0, micTimer = 0;
  let cx = null, lumA = new Float32Array(768), lumB = new Float32Array(768), havePrev = false;
  let camMot = 0, camLit = 0;
  let ac = null, ownCtx = false, sharedCtx = null, src = null, an = null, sink = null, win = null;
  let floorRing = [], floorDb = -60, micLvl = 0, recStop = null;
  let motOn = false, oriSeen = false, shk = 0, shkT = 0, lastG = null;
  let wantWake = false, wakeLock = null, visOn = false;

  // ---- camera: 32x24 copy about 10 Hz, only while open ----
  function camTick() {
    if (!video || video.readyState < 2 || document.hidden) return;
    cx.drawImage(video, 0, 0, 32, 24);
    const d = cx.getImageData(0, 0, 32, 24).data;
    let sum = 0, mad = 0;
    for (let p = 0, i = 0; p < 768; p++, i += 4) {
      const L = 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2];
      lumA[p] = L; sum += L;
      if (havePrev) mad += Math.abs(L - lumB[p]);
    }
    // mean abs change per pixel (0..255): sensor noise is about 1.5, a moving body is 10+
    if (havePrev) camMot += (clamp((mad / 768 - 1.5) / 12, 0, 1) - camMot) * 0.5;
    camLit += (sum / 768 / 255 - camLit) * 0.5;
    lumB.set(lumA);
    havePrev = true;
  }

  async function askCamera() {
    try {
      if (camStream) return true;
      camStream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'user', width: { ideal: 640 }, height: { ideal: 480 } }, audio: false,
      });
      const v = document.createElement('video');
      v.playsInline = true; v.muted = true; v.autoplay = true; v.srcObject = camStream;
      v.play().catch(() => {});
      video = v;
      const c = document.createElement('canvas');
      c.width = 32; c.height = 24;
      cx = c.getContext('2d', { willReadFrequently: true });
      camTimer = setInterval(camTick, 100);
      cam.ok = true;
      return true;
    } catch (e) {
      stopTracks(camStream); camStream = null;
      return false;
    }
  }

  // ---- microphone: analyser for level and pitch, ScriptProcessor only inside record() ----
  function dropAudio() {
    quiet(() => src && src.disconnect());
    quiet(() => an && an.disconnect());
    quiet(() => sink && sink.disconnect());
    if (ownCtx && ac) quiet(() => ac.close().catch(() => {}));
    src = an = sink = win = ac = null;
    ownCtx = false;
  }

  function micTick() {
    an.getFloatTimeDomainData(win);
    let s = 0;
    for (let i = win.length - 2048; i < win.length; i++) s += win[i] * win[i];
    const db = 10 * Math.log10(s / 2048 + 1e-12);
    // noise floor: 20th percentile of the last ~4 s, so a loud voice does not raise it
    floorRing.push(db);
    if (floorRing.length > 160) floorRing.shift();
    const sorted = floorRing.slice().sort((a, b) => a - b);
    floorDb = clamp(sorted[Math.floor(sorted.length * 0.2)], -75, -25);
    const raw = clamp((db - floorDb - 6) / 24, 0, 1);
    micLvl += (raw - micLvl) * (raw > micLvl ? 0.5 : 0.15);
  }

  async function askMic() {
    try {
      if (micStream) return true;
      if (!sharedCtx) {
        const AC = window.AudioContext || window.webkitAudioContext;
        ac = new AC(); ownCtx = true;
      } else ac = sharedCtx;
      if (ac.state === 'suspended') ac.resume().catch(() => {});
      micStream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false },
      });
      if (ac.state === 'suspended') await ac.resume().catch(() => {});
      src = ac.createMediaStreamSource(micStream);
      an = ac.createAnalyser(); an.fftSize = 8192;
      sink = ac.createGain(); sink.gain.value = 0;   // silent path so the analyser keeps running
      src.connect(an); an.connect(sink); sink.connect(ac.destination);
      win = new Float32Array(8192);
      micTimer = setInterval(micTick, 25);
      mic.ok = true;
      return true;
    } catch (e) {
      stopTracks(micStream); micStream = null;
      dropAudio();
      return false;
    }
  }

  // normalised autocorrelation (2r / (e0 + el)) over 80..1000 Hz; 0 when no clear peak
  function pitchNow() {
    if (!an || !ac) return 0;
    const rate = ac.sampleRate, N = 1536;
    const minL = Math.floor(rate / 1000), maxL = Math.floor(rate / 80);
    const L = N + maxL + 2;
    an.getFloatTimeDomainData(win);
    const x = win.subarray(win.length - L);
    const P = new Float64Array(L + 1);
    for (let i = 0; i < L; i++) P[i + 1] = P[i] + x[i] * x[i];
    const e0 = P[N];
    if (e0 / N < 1e-6) return 0;
    const n = new Float64Array(maxL + 2);
    let best = 0;
    for (let l = minL; l <= maxL + 1; l++) {
      let r = 0;
      for (let i = 0; i < N; i++) r += x[i] * x[i + l];
      n[l] = (2 * r) / (e0 + P[N + l] - P[l]);
      if (n[l] > best) best = n[l];
    }
    if (best < 0.7) return 0;
    for (let l = minL + 1; l <= maxL; l++) {
      if (n[l] >= 0.9 * best && n[l] >= n[l - 1] && n[l] > n[l + 1]) {
        const d = n[l - 1] - 2 * n[l] + n[l + 1];
        const shift = d === 0 ? 0 : (0.5 * (n[l - 1] - n[l + 1])) / d;
        const f = rate / (l + shift);
        return f >= 80 && f <= 1000 ? f : 0;
      }
    }
    return 0;
  }

  // records raw samples via ScriptProcessor (exact, no overlap); resolves null if nothing was captured
  function record(seconds) {
    return new Promise((resolve) => {
      let timer = 0, done = false, proc = null;
      try {
        if (!src || !ac || recStop || !(seconds > 0)) return resolve(null);
        const rate = ac.sampleRate;
        const need = Math.max(1, Math.round(seconds * rate));
        const parts = [];
        let got = 0;
        const finish = () => {
          if (done) return;
          done = true;
          clearTimeout(timer);
          recStop = null;
          quiet(() => { src.disconnect(proc); proc.disconnect(); });
          if (proc) proc.onaudioprocess = null;
          if (!got) return resolve(null);
          const data = new Float32Array(Math.min(got, need));
          let o = 0;
          for (const p of parts) {
            if (o >= data.length) break;
            const k = Math.min(p.length, data.length - o);
            data.set(p.subarray(0, k), o); o += k;
          }
          resolve({ data, rate });
        };
        proc = ac.createScriptProcessor(4096, 1, 1);
        proc.onaudioprocess = (e) => {
          if (done) return;
          const ch = e.inputBuffer.getChannelData(0);
          parts.push(new Float32Array(ch)); got += ch.length;
          if (got >= need) finish();
        };
        src.connect(proc); proc.connect(sink);
        recStop = finish;
        timer = setTimeout(finish, seconds * 1000 + 1500);
      } catch (e) {
        if (proc) quiet(() => proc.disconnect());
        recStop = null;
        resolve(null);
      }
    });
  }

  const mic = {
    ok: false,
    level: () => micLvl,
    pitch: pitchNow,
    record,
    useContext(c) { if (c && typeof c.createAnalyser === 'function') sharedCtx = c; },
  };

  // ---- camera readings ----
  const cam = { ok: false, motion: () => camMot, light: () => camLit };

  // ---- motion and tilt ----
  function shakeNow() { return shk * Math.exp(-(performance.now() - shkT) / 300); }

  function onMotion(e) {
    const a = e.acceleration, g = e.accelerationIncludingGravity;
    let m = 0;
    if (a && a.x != null) m = Math.hypot(a.x, a.y, a.z) / 12;
    if (g && g.x != null) {
      if (!oriSeen) { tilt.x = clamp(-g.x / 6, -1, 1); tilt.y = clamp(-g.y / 6, -1, 1); }
      if (!a && lastG) m = Math.hypot(g.x - lastG.x, g.y - lastG.y, g.z - lastG.z) / 12;
      lastG = { x: g.x, y: g.y, z: g.z };
    }
    if (m > 0) { shk = Math.max(clamp(m, 0, 1), shakeNow()); shkT = performance.now(); }
  }

  function onOri(e) {
    oriSeen = true;
    if (e.gamma != null) tilt.x = clamp(e.gamma / 30, -1, 1);
    if (e.beta != null) tilt.y = clamp(e.beta / 35, -1, 1);
  }

  async function askMotion() {
    try {
      if (motOn) return true;
      if (typeof DeviceMotionEvent === 'undefined' && typeof DeviceOrientationEvent === 'undefined') return false;
      // iOS needs requestPermission inside the click, so it is called before any await
      const reqs = [window.DeviceMotionEvent, window.DeviceOrientationEvent]
        .filter((E) => E && typeof E.requestPermission === 'function')
        .map((E) => E.requestPermission());
      const res = await Promise.all(reqs);
      if (res.some((r) => r !== 'granted')) return false;
      window.addEventListener('devicemotion', onMotion);
      window.addEventListener('deviceorientation', onOri);
      motOn = true;
      tilt.ok = true;
      return true;
    } catch (e) {
      return false;
    }
  }

  const tilt = { ok: false, x: 0, y: 0, shake: shakeNow };

  // ---- vibration and wake lock ----
  function buzz(pattern) {
    quiet(() => navigator.vibrate && navigator.vibrate(pattern));
  }

  async function acquireWake() {
    try {
      if (!wantWake || wakeLock || !navigator.wakeLock) return;
      const l = await navigator.wakeLock.request('screen');
      if (!wantWake) { quiet(() => l.release().catch(() => {})); return; }
      wakeLock = l;
      l.addEventListener('release', () => { wakeLock = null; });
    } catch (e) { /* refused or unsupported */ }
  }

  function onVis() { if (document.visibilityState === 'visible') acquireWake(); }

  function wake(on) {
    wantWake = !!on;
    if (wantWake) {
      if (!visOn) { document.addEventListener('visibilitychange', onVis); visOn = true; }
      acquireWake();
    } else {
      if (visOn) { document.removeEventListener('visibilitychange', onVis); visOn = false; }
      if (wakeLock) { const l = wakeLock; wakeLock = null; quiet(() => l.release().catch(() => {})); }
    }
  }

  // ---- open and close ----
  async function open(opt) {
    const o = opt || {};
    const res = { camera: false, microphone: false, motion: false };
    const pm = o.motion ? askMotion() : null;   // started first so iOS sees the click
    if (o.camera) res.camera = await askCamera();
    if (o.microphone) res.microphone = await askMic();
    if (pm) res.motion = await pm;
    return res;
  }

  function close() {
    quiet(() => recStop && recStop());
    clearInterval(camTimer); clearInterval(micTimer);
    camTimer = micTimer = 0;
    stopTracks(camStream); stopTracks(micStream);
    camStream = micStream = null;
    if (video) quiet(() => { video.pause(); video.srcObject = null; });
    video = null; cx = null; havePrev = false;
    camMot = 0; camLit = 0;
    dropAudio();
    floorRing = []; floorDb = -60; micLvl = 0;
    if (motOn) {
      window.removeEventListener('devicemotion', onMotion);
      window.removeEventListener('deviceorientation', onOri);
      motOn = false;
    }
    shk = 0; lastG = null; oriSeen = false;
    tilt.ok = false; tilt.x = 0; tilt.y = 0;
    wake(false);
    cam.ok = false; mic.ok = false;
  }

  // ---- harmless facts visible to any page; never asks for permission ----
  async function signals() {
    const out = {
      hour: null, minute: null, weekday: null, partOfDay: null, city: null, battery: null, charging: null,
      device: null, os: null, browser: null, dark: null, language: null, cores: null, online: null, visits: null,
    };
    try {
      const d = new Date(), h = d.getHours();
      out.hour = h; out.minute = d.getMinutes();
      out.weekday = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'][d.getDay()];
      out.partOfDay = h < 5 ? 'night' : h < 12 ? 'morning' : h < 17 ? 'afternoon' : h < 21 ? 'evening' : 'night';
      const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || '';
      if (tz.includes('/') && !/^Etc/.test(tz)) out.city = tz.split('/').pop().replace(/_/g, ' ');
    } catch (e) { /* keep nulls */ }
    try {
      if (navigator.getBattery) {
        let to = 0;
        const b = await Promise.race([
          navigator.getBattery(),
          new Promise((r) => { to = setTimeout(() => r(null), 300); }),
        ]);
        clearTimeout(to);
        if (b) { out.battery = Math.round(b.level * 100); out.charging = !!b.charging; }
      }
    } catch (e) { /* no battery API */ }
    try {
      const ua = navigator.userAgent || '';
      const tablet = /iPad|Tablet|PlayBook|Silk/i.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1)
        || (/Android/.test(ua) && !/Mobile/.test(ua));
      out.device = tablet ? 'tablet' : /Mobi|iPhone|iPod|Android/i.test(ua) ? 'phone' : 'computer';
      out.os = /Windows/.test(ua) ? 'Windows' : /iPhone|iPad|iPod/.test(ua) ? 'iOS' : /Android/.test(ua) ? 'Android'
        : /Mac OS X|Macintosh/.test(ua) ? 'macOS' : /CrOS/.test(ua) ? 'ChromeOS' : /Linux/.test(ua) ? 'Linux' : null;
      out.browser = /Edg\//.test(ua) ? 'Edge' : /OPR\//.test(ua) ? 'Opera' : /Firefox|FxiOS/.test(ua) ? 'Firefox'
        : /Chrome|CriOS/.test(ua) ? 'Chrome' : /Safari/.test(ua) ? 'Safari' : null;
      out.dark = window.matchMedia ? window.matchMedia('(prefers-color-scheme: dark)').matches : null;
      out.language = navigator.language || null;
      out.cores = navigator.hardwareConcurrency || null;
      out.online = typeof navigator.onLine === 'boolean' ? navigator.onLine : null;
    } catch (e) { /* keep nulls */ }
    try {
      const key = 'wren-visits';
      out.visits = (parseInt(localStorage.getItem(key), 10) || 0) + 1;
      localStorage.setItem(key, String(out.visits));
    } catch (e) { out.visits = null; }
    return out;
  }

  return {
    open,
    get video() { return video; },
    mic,
    cam,
    tilt,
    buzz,
    wake,
    close,
    signals,
  };
}
