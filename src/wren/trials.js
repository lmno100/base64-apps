export function createTrials() {
	const NS = 'http://www.w3.org/2000/svg';
	const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
	const lerp = (a, b, t) => a + (b - a) * t;
	const shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = Math.random() * (i + 1) | 0; [a[i], a[j]] = [a[j], a[i]]; } return a; };

	const CSS = `
.wt{position:absolute;inset:0;container-type:size;display:flex;flex-direction:column;align-items:center;overflow:hidden;box-sizing:border-box;
 padding:max(12px,env(safe-area-inset-top)) 12px 96px;color:var(--ink,#fff);font:inherit;text-align:center;touch-action:none;user-select:none;-webkit-user-select:none;-webkit-touch-callout:none;
 background:radial-gradient(ellipse at 50% 52%,rgba(5,3,10,.5),rgba(5,3,10,.72) 55%,rgba(5,3,10,.94));animation:wt-in .35s ease-out}
.wt *{box-sizing:border-box}
.wt svg{display:block;overflow:visible;fill:none;stroke:currentColor;stroke-linecap:round;stroke-linejoin:round}
.wt-head{display:flex;flex-direction:column;align-items:center;gap:2px;text-shadow:0 2px 12px #000}
.wt-clock{position:relative;width:66px;height:66px;font-size:24px;font-weight:700;display:grid;place-items:center}
.wt-clock svg{position:absolute;inset:0}
.wt-title{font-size:clamp(25px,min(7.4cqw,5.6cqh),46px);font-weight:800;line-height:1.12;max-width:17em;text-wrap:balance}
.wt-under{width:150px;height:12px;color:var(--beast)}
.wt-mid{flex:1;min-height:0;width:100%;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:12px}
.wt-board{position:relative;width:min(94cqw,calc(100cqh - 290px),520px);aspect-ratio:1;flex:none}
.wt-board>svg,.wt-board>canvas{position:absolute;inset:0;width:100%;height:100%}
.wt-say{font-size:clamp(19px,5cqw,26px);font-weight:600;min-height:1.3em;text-shadow:0 2px 10px #000}
.wt-meter{width:min(78cqw,380px);height:18px;flex:none;color:var(--beast);visibility:hidden}
.wt button{position:absolute;display:grid;place-items:center;min-width:56px;min-height:56px;margin:0;padding:0;border:0;border-radius:50%;cursor:pointer;
 color:var(--ink,#fff);font:inherit;font-weight:800;background:rgba(6,4,12,.66);touch-action:none;-webkit-tap-highlight-color:transparent;transition:background .15s,box-shadow .15s,left .45s,top .45s,transform .1s}
.wt button svg{width:100%;height:100%;pointer-events:none}
.wt button:active{transform:scale(.95)}
.wt button.lit{background:color-mix(in srgb,var(--beast) 48%,#08050e);box-shadow:0 0 34px var(--beast)}
.wt button:focus-visible,.wt canvas:focus-visible{outline:3px solid var(--ink,#fff);outline-offset:4px}
.wt button kbd{position:absolute;bottom:1%;font:inherit;font-size:11px;opacity:.65}
.wt-shake{animation:wt-shake .3s}
.wt-end{position:absolute;inset:0;display:grid;place-content:center;justify-items:center;background:rgba(5,3,10,.8);font-size:clamp(34px,10cqw,64px);font-weight:800;animation:wt-in .2s}
.wt-end svg{width:120px;height:120px;color:var(--beast)}
@keyframes wt-in{from{opacity:0}}
@keyframes wt-shake{25%{translate:-7px 0}60%{translate:6px 0}}`;

	// ---------- drawing helpers ----------
	const el = (tag, cls, parent, text) => {
		const n = document.createElement(tag);
		if (cls) n.className = cls;
		if (text != null) n.textContent = text;
		parent?.append(n);
		return n;
	};
	const sv = (tag, attrs = {}, parent) => {
		const n = document.createElementNS(NS, tag);
		for (const k in attrs) n.setAttribute(k, attrs[k]);
		parent?.append(n);
		return n;
	};
	const svg = (box, parent) => sv('svg', { viewBox: box, 'aria-hidden': 'true' }, parent);
	const line = (parent, d, width = 3, extra = {}) => sv('path', { d, 'stroke-width': width, ...extra }, parent);
	const beast = { stroke: 'var(--beast)' };
	// A wobbly, slightly overshooting circle, like one drawn by hand.
	const loop = (cx, cy, r, wob = .025, turns = 1.06) => {
		const p = Math.random() * 7;
		let d = '';
		for (let i = 0; i <= 48; i++) {
			const a = -1.6 + i / 48 * turns * Math.PI * 2;
			const q = r * (1 + Math.sin(a * 3 + p) * wob + (i / 48 - .5) * wob);
			d += (i ? 'L' : 'M') + (cx + Math.cos(a) * q).toFixed(1) + ' ' + (cy + Math.sin(a) * q).toFixed(1);
		}
		return d;
	};
	const RUNES = [
		'M50 22V78M50 36L70 24M50 52L30 40', 'M28 74L50 24L72 74M38 56H64',
		'M30 28L70 72M70 28L32 70M50 18V34', 'M34 24V76L68 50L34 34M62 70L72 78',
	];
	const button = (parent, label, x, y, w, h = w) => {
		const b = el('button', '', parent);
		b.type = 'button';
		b.setAttribute('aria-label', label);
		Object.assign(b.style, { left: x + '%', top: y + '%', width: w + '%', height: h + '%' });
		return b;
	};
	const runeButton = (parent, i, label, x, y, w) => {
		const b = button(parent, label, x, y, w);
		const s = svg('0 0 100 100', b);
		line(s, loop(50, 50, 46), 2.5, beast);
		line(s, RUNES[i], 5);
		return b;
	};

	// ---------- the shared frame: title, timer ring, meter, cleanup ----------
	function trial(id, name, needs, beasts, seconds, title, build) {
		const run = ctx => new Promise(resolve => {
			if (ctx.signal?.aborted) return resolve(false);
			const root = ctx.root, undo = [];
			let raf = 0, over = false, last = performance.now(), t = 0, lastSlip = -9;
			root.style.setProperty('--beast', ctx.beast?.color || '#ff3b5c');

			const wrap = el('div', 'wt', root);
			wrap.dataset.trial = id;
			el('style', '', wrap, CSS);
			const head = el('div', 'wt-head', wrap);
			const clock = el('div', 'wt-clock', head);
			const cs = svg('0 0 66 66', clock);
			line(cs, loop(33, 33, 28), 1.5, { opacity: .3 });
			const arc = line(cs, loop(33, 33, 28, .025, 1), 5, { ...beast, pathLength: 100, 'stroke-dasharray': '100 100' });
			const num = el('span', '', clock);
			const heading = el('div', 'wt-title', head, title);
			heading.setAttribute('role', 'status');
			line(svg('0 0 150 12', el('div', 'wt-under', head)), 'M4 7Q40 2 78 6T146 4M30 10Q70 8 112 10', 2.5);
			const mid = el('div', 'wt-mid', wrap);
			const board = el('div', 'wt-board', mid);
			const sayEl = el('div', 'wt-say', mid);
			const meterEl = svg('0 0 300 18', mid);
			meterEl.setAttribute('class', 'wt-meter');
			line(meterEl, 'M6 9Q80 6 150 10T294 8', 14, { stroke: 'rgba(255,255,255,.2)' });
			const fill = line(meterEl, 'M6 9Q80 6 150 10T294 8', 10, { pathLength: 100 });

			const cleanup = () => {
				cancelAnimationFrame(raf);
				undo.splice(0).forEach(f => { try { f(); } catch {} });
				root.replaceChildren();
			};
			let settled = false;
			const settle = win => {
				if (settled) return;
				settled = over = true;
				ctx.signal?.removeEventListener('abort', abort);
				cleanup();
				resolve(win);
			};
			const abort = () => settle(false);
			ctx.signal?.addEventListener('abort', abort);

			const k = {
				ctx, board, wrap,
				level: clamp(ctx.level || 0), calm: !!ctx.calm,
				secs: seconds * (ctx.calm ? 1.15 : 1),
				timeoutWins: false,
				get over() { return over; },
				on(target, type, fn) {
					// keys aimed at the host's own controls (the exit button) are left alone
					const h = type !== 'keydown' || target !== window ? fn : e => (!e.target.closest?.('button,a,input,textarea') || wrap.contains(e.target)) && fn(e);
					target.addEventListener(type, h); undo.push(() => target.removeEventListener(type, h));
				},
				keyHint(b, n) { if (!ctx.touch) el('kbd', '', b, n); },
				after(ms, fn) { const h = setTimeout(() => !over && fn(), ms); undo.push(() => clearTimeout(h)); },
				frame: null,
				say(text) { if (sayEl.textContent !== text) sayEl.textContent = text; },
				meter(p) { meterEl.style.visibility = 'visible'; fill.setAttribute('stroke-dasharray', `${clamp(p) * 100} 200`); fill.style.opacity = p > .005 ? 1 : 0; },
				sound(fn, ...args) { try { ctx.sound?.[fn]?.(...args); } catch {} },
				sense(fn) { try { const v = fn(ctx.sensors); return Number.isFinite(v) ? v : 0; } catch { return 0; } },
				slip(text) {
					if (t - lastSlip < 2) return;
					lastSlip = t;
					ctx.taunt?.(text);
					if (!k.calm) { board.classList.remove('wt-shake'); void board.offsetWidth; board.classList.add('wt-shake'); }
				},
				end(win) {
					if (over) return;
					over = true;
					k.sound('sting', win ? 'crack' : 'hit');
					const card = el('div', 'wt-end', wrap);
					const s = svg('0 0 100 100', card);
					line(s, loop(50, 50, 44), 3);
					line(s, win ? 'M28 52L44 68L74 32' : 'M32 30L70 72M70 28L30 70', 7, { stroke: '#fff' });
					el('div', '', card, win ? 'Pushed back' : 'It got in');
					const h = setTimeout(() => settle(win), 700);
					undo.push(() => clearTimeout(h));
				},
			};

			const step = now => {
				if (over) return;
				const dt = clamp((now - last) / 1000, 0, .25);
				last = now; t += dt;
				const left = Math.max(0, k.secs - t);
				arc.setAttribute('stroke-dasharray', `${left / k.secs * 100} 100`);
				num.textContent = Math.ceil(left);
				k.frame?.(dt, t);
				if (!over && left <= 0) k.end(k.timeoutWins);
				if (!over) raf = requestAnimationFrame(step);
			};
			try {
				build(k);
				num.textContent = Math.ceil(k.secs);
				raf = requestAnimationFrame(step);
			} catch (e) {
				console.error(e);
				settle(false);
			}
		});
		return { id, name, needs, beasts, run };
	}

	// Hold-the-condition trials share this: progress grows while ok, drains otherwise.
	const holder = (k, need, ok, drain = .5) => {
		let have = 0;
		return dt => {
			const good = ok();
			have = clamp(have + (good ? dt : -dt * drain), 0, need);
			k.meter(have / need);
			if (have >= need) k.end(true);
			return good;
		};
	};

	// ---------- the trials ----------
	const simon = trial('simon', 'The Four Bells', [], ['static', 'mirror'], 24, 'Watch the runes, then repeat them', k => {
		k.ctx.hint?.('Just listen first. When they go quiet, tap the same ones in the same order. Keys 1 to 4 work too.');
		const len = 3 + Math.round(k.level * 3);
		const seq = Array.from({ length: len }, () => Math.random() * 4 | 0);
		const gap = lerp(720, 500, k.level) * (k.calm ? 1.3 : 1);
		let at = 0, listening = false, lives = k.level < .5 ? 3 : 2;
		const pads = [[34, 1], [67, 34], [34, 67], [1, 34]].map(([x, y], i) => {
			const b = runeButton(k.board, i, 'Rune ' + (i + 1), x, y, 32);
			k.keyHint(b, i + 1);
			k.on(b, 'click', () => press(i));
			return b;
		});
		const flash = i => {
			pads[i].classList.add('lit'); pads[i].dataset.lit = 1;
			k.sound('tone', i, .35);
			k.after(gap * .6, () => { pads[i].classList.remove('lit'); delete pads[i].dataset.lit; });
		};
		const show = () => {
			listening = false; at = 0; k.say('Watch...'); k.meter(0);
			seq.forEach((r, n) => k.after(600 + n * gap, () => flash(r)));
			k.after(600 + len * gap, () => { listening = true; k.say('Your turn'); });
		};
		function press(i) {
			if (!listening || k.over) return;
			flash(i);
			if (i === seq[at]) {
				k.meter(++at / len);
				if (at === len) k.end(true);
			} else if (--lives > 0) {
				k.slip('Wrong. Shall we count again?');
				listening = false;
				k.after(700, show);
			} else k.end(false);
		}
		k.on(window, 'keydown', e => { const i = '1234'.indexOf(e.key); if (i >= 0 && !e.repeat) press(i); });
		show();
	});

	const scream = trial('scream', 'Louder Than It', ['mic'], ['hollow', 'static'], 13, 'Make noise until the circle is full', k => {
		k.ctx.hint?.('Shout, sing, clap, anything! Keep the noise coming until the ring closes. It hates being drowned out.');
		const s = svg('0 0 400 400', k.board);
		line(s, loop(200, 200, 170), 2, { opacity: .35 });
		const ring = line(s, loop(200, 200, 170, .025, 1), 14, { ...beast, pathLength: 100 });
		const waves = [0, 1, 2].map(i => line(s, '', 5 - i * 1.4, { opacity: 1 - i * .3 }));
		const thr = lerp(.25, .5, k.level), need = lerp(1.8, 3.6, k.level);
		let have = 0, shown = 0;
		k.frame = (dt, t) => {
			const v = k.sense(x => x.mic.level());
			shown += (v - shown) * Math.min(1, dt * 10);
			have = clamp(have + (v > thr ? dt * clamp(v / thr, 1, 1.6) : -dt * .25), 0, need);
			ring.setAttribute('stroke-dasharray', `${have / need * 100} 200`);
			ring.style.opacity = have > .01 ? 1 : 0;
			waves.forEach((w, i) => {
				let d = '';
				for (let x = 70; x <= 330; x += 5) {
					const env = Math.sin((x - 70) / 260 * Math.PI);
					d += (x > 70 ? 'L' : 'M') + x + ' ' + (200 + env * Math.sin(x * (.08 + i * .03) + t * (k.calm ? 3 : 8) + i * 2) * (5 + shown * 110) * (1 - i * .25)).toFixed(1);
				}
				w.setAttribute('d', d);
			});
			k.say(v > thr ? 'Yes! Keep going' : v > thr * .5 ? 'Louder' : 'Make some noise');
			if (have >= need) k.end(true);
		};
	});

	const hum = trial('hum', 'Lullaby', ['mic'], ['static', 'mirror'], 20, 'Hum one steady note to calm Wren', k => {
		k.ctx.hint?.('Hmmmm. Any note you like, just hold it level. Breathe whenever you need, you keep most of it.');
		const s = svg('0 0 400 400', k.board);
		line(s, loop(200, 200, 178), 2, { opacity: .25 });
		const band = line(s, 'M45 200Q200 196 355 200', lerp(90, 44, k.level), { stroke: 'var(--beast)', opacity: .25 });
		line(s, 'M45 200Q200 196 355 200', 2, { opacity: .7, 'stroke-dasharray': '4 10' });
		const voice = line(s, '', 6);
		const tol = lerp(2.2, .8, k.level);
		const trail = [];
		let ref = null, off = 0;
		const hold = holder(k, lerp(2.5, 5, k.level), () => off !== null && Math.abs(off) <= tol, .3);
		k.frame = dt => {
			const hz = k.sense(x => x.mic.pitch()), loud = k.sense(x => x.mic.level());
			off = null;
			if (hz > 60 && loud > .03) {
				const note = 12 * Math.log2(hz / 440);
				if (ref === null) ref = note;
				off = note - ref;
				// drift gently with the singer; a big jump slowly becomes the new note
				ref += off * Math.min(1, dt * (Math.abs(off) <= tol ? .7 : 1.2));
			}
			trail.push(off === null ? null : clamp(off, -6, 6));
			if (trail.length > 70) trail.shift();
			let d = '', pen = 'M';
			trail.forEach((v, i) => {
				if (v === null) { pen = 'M'; return; }
				d += pen + (345 - (trail.length - 1 - i) * 4.2).toFixed(0) + ' ' + (200 - v / tol * +band.getAttribute('stroke-width') / 2).toFixed(1);
				pen = 'L';
			});
			voice.setAttribute('d', d);
			const good = hold(dt);
			k.say(off === null ? k.ctx.touch ? 'Hum into the phone' : 'Hum into the mic' : good ? 'Lovely. Hold it' : 'Hold it level');
		};
	});

	const still = trial('still', 'Statue', ['cam'], ['mirror', 'hollow'], 13, 'Don\'t move while the eye is open', k => {
		k.ctx.hint?.('Freeze when it looks. Blinking is fine. When the eye shuts you can wriggle all you like.');
		k.timeoutWins = true;
		const s = svg('0 0 400 400', k.board);
		const lids = line(s, '', 7), iris = sv('g', {}, s);
		line(iris, loop(0, 0, 52), 5, beast);
		sv('ellipse', { rx: 13, ry: 36, fill: 'var(--beast)', stroke: 'none' }, iris);
		sv('circle', { cx: 18, cy: -20, r: 7, fill: '#fff', stroke: 'none' }, iris);
		const lashes = line(s, '', 4, { opacity: .7 });
		const thr = lerp(.16, .07, k.level), patience = lerp(1.3, .7, k.level);
		let open = 0, sus = 0, moved = 0;
		k.frame = (dt, t) => {
			const c = t % 4.4, watching = c > 1.5;
			open += ((watching ? 1 : .04) - open) * Math.min(1, dt * (k.calm ? 4 : 8));
			const h = open * 105;
			lids.setAttribute('d', `M40 200Q200 ${200 - h * 1.6} 360 200Q200 ${200 + h * 1.6} 40 200`);
			lashes.setAttribute('d', [-90, -30, 30, 90].map(x => `M${200 + x} ${200 - h * .72 + Math.abs(x) * open * .2}l${x * .2} -28`).join(''));
			iris.setAttribute('transform', `translate(${200 + (k.calm ? 0 : Math.sin(t * 1.7) * 26)} 200) scale(1 ${clamp(open * 1.1, .02, 1)})`);
			iris.style.opacity = clamp(open * 2 - .3);
			moved = k.sense(x => x.cam.motion());
			// half a second of grace after it opens
			const caught = c > 2 && moved > thr;
			sus = clamp(sus + (caught ? dt / patience : -dt * .25));
			k.meter(sus);
			k.say(!watching ? (c > .9 ? 'It is opening...' : 'Get comfortable') : caught ? 'It sees you move!' : 'Freeze');
			if (caught) k.slip('There you are.');
			if (sus >= 1) k.end(false);
		};
	});

	// cover and light: compare camera brightness with what it was before
	const lens = (k, dark) => {
		const s = svg('0 0 400 400', k.board);
		const glow = sv('circle', { cx: 200, cy: 200, r: 150, stroke: 'none', fill: dark ? '#000' : '#fff6d8' }, s);
		line(s, loop(200, 200, 150), 7);
		line(s, loop(200, 200, 112), 3, { opacity: .6 });
		const core = line(s, loop(200, 200, 62), 6, beast);
		line(s, 'M118 154Q140 112 184 98', 8, { opacity: .8 });
		let base = null;
		const hold = holder(k, lerp(1.1, 2.4, k.level), () => {
			const v = k.sense(x => x.cam.light());
			base = base === null ? v : dark ? Math.max(base, v) : Math.min(base, v);
			let amount;
			if (dark) {
				const goal = Math.min(.2, base * lerp(.55, .35, k.level));
				amount = base < .07 ? 1 : clamp((base - v) / (base - goal));
			} else {
				const goal = Math.min(base + lerp(.12, .25, k.level), Math.max(base + .04, .93));
				amount = clamp((v - base) / (goal - base));
			}
			glow.setAttribute('opacity', amount * .85);
			core.style.opacity = dark ? 1 - amount : 1;
			return amount >= 1;
		});
		return { s, hold };
	};

	const cover = trial('cover', 'Unseen', ['cam'], ['mirror'], 14, 'Cover the camera so it can\'t see you', k => {
		k.ctx.hint?.('Put your thumb right over the camera, the one facing you, and keep it there till the bar fills.');
		const { hold } = lens(k, true);
		k.frame = dt => k.say(hold(dt) ? 'It is blind. Stay there' : 'Hide the lens');
	});

	const light = trial('light', 'Lantern', ['cam'], ['hollow'], 16, 'Bring something bright to the camera', k => {
		k.ctx.hint?.('A lamp, a window, a white screen. Get it close to the camera, or turn to face it. It can\'t bear light.');
		const { s, hold } = lens(k, false);
		for (let i = 0; i < 10; i++) {
			const a = i * .628 + .2, c = Math.cos(a), n = Math.sin(a);
			line(s, `M${200 + c * 170} ${200 + n * 170}l${c * (i % 2 ? 16 : 28)} ${n * (i % 2 ? 16 : 28)}`, 5, { opacity: .7 });
		}
		k.frame = dt => k.say(hold(dt) ? 'It burns! Hold it' : 'More light');
	});

	const balance = trial('balance', 'The Candle', ['tilt'], ['hollow', 'mirror'], 14, 'Keep the flame inside the circle', k => {
		k.ctx.hint?.('Tip your phone gently against the draught. Dragging on the screen or the arrow keys will nudge it too.');
		k.timeoutWins = true;
		const s = svg('0 0 400 400', k.board);
		const R = lerp(.55, .34, k.level);
		line(s, loop(200, 200, 185), 2, { opacity: .25 });
		const zone = line(s, loop(200, 200, R * 185), 5, { 'stroke-dasharray': '18 12' });
		const flame = sv('g', {}, s);
		sv('circle', { r: 46, fill: 'var(--beast)', opacity: .22, stroke: 'none' }, flame);
		const tongue = sv('g', {}, flame);
		sv('path', { d: 'M0 -48C8 -26 27 -12 22 9C18 33 -19 33 -22 9C-25 -10 -6 -22 0 -48Z', fill: 'var(--beast)', stroke: '#fff', 'stroke-width': 3 }, tongue);
		sv('path', { d: 'M0 -14C10 -1 12 17 0 19C-12 17 -9 -1 0 -14Z', fill: '#fff', stroke: 'none' }, tongue);
		const keys = new Set();
		let x = 0, y = 0, life = 1, base = null, drag = null;
		const a0 = Math.random() * 7;
		const point = e => {
			const r = k.board.getBoundingClientRect();
			drag = [clamp((e.clientX - r.left) / r.width * 2 - 1 - x, -.6, .6), clamp((e.clientY - r.top) / r.height * 2 - 1 - y, -.6, .6)];
		};
		k.on(k.wrap, 'pointerdown', point);
		k.on(k.wrap, 'pointermove', e => drag && point(e));
		for (const type of ['pointerup', 'pointercancel']) k.on(window, type, () => drag = null);
		k.on(window, 'keydown', e => { if (e.key.startsWith('Arrow')) { keys.add(e.key); e.preventDefault(); } });
		k.on(window, 'keyup', e => keys.delete(e.key));
		k.frame = (dt, t) => {
			const tx = k.sense(q => q.tilt.x), ty = k.sense(q => q.tilt.y);
			// however they are holding it at the start counts as level
			if (!base || t < .4) base = [tx, ty];
			const wind = lerp(.15, .32, k.level) * (k.calm ? .75 : 1) * clamp(t - .6);
			const a = a0 + Math.sin(t * .55) * 1.3;
			const press = (p, n) => (keys.has(p) ? .7 : 0) - (keys.has(n) ? .7 : 0);
			x = clamp(x + dt * (Math.cos(a) * wind + clamp((tx - base[0]) * 1.6, -1, 1) + press('ArrowRight', 'ArrowLeft') + (drag ? drag[0] : 0)), -.9, .9);
			y = clamp(y + dt * (Math.sin(a) * wind + clamp((ty - base[1]) * 1.6, -1, 1) + press('ArrowDown', 'ArrowUp') + (drag ? drag[1] : 0)), -.9, .9);
			const out = Math.hypot(x, y) > R;
			life = clamp(life + (out ? -dt / lerp(2.2, 1.1, k.level) : dt * .2));
			flame.setAttribute('transform', `translate(${200 + x * 185} ${200 + y * 185}) scale(${.55 + life * .65})`);
			tongue.setAttribute('transform', `skewX(${-Math.cos(a) * wind * 45 + (k.calm ? 0 : Math.sin(t * 9) * 3)})`);
			zone.setAttribute('stroke', out ? 'var(--beast)' : '#fff');
			k.meter(life);
			k.say(out ? 'It is going out!' : 'Steady...');
			if (out && life < .6) k.slip('Let it go dark.');
			if (life <= 0) k.end(false);
		};
	});

	const seal = trial('seal', 'The Seal', [], ['hollow', 'mirror', 'static'], 16, 'Hold every rune to seal it shut', k => {
		const n = k.level < .55 ? 2 : 3;
		k.ctx.hint?.(k.ctx.touch
			? `Put ${n} fingers down, one on each rune, all at once, and don't lift till the thread closes.`
			: 'Press and hold each rune until it locks, in order. With a keyboard, hold 1, 2' + (n > 2 ? ', 3.' : '.'));
		let together = !!k.ctx.touch, have = 0;
		const s = svg('0 0 400 400', k.board);
		const pos = n === 2 ? [[3, 33], [63, 33]] : [[33, 3], [63, 60], [3, 60]];
		const pts = pos.map(([x, y]) => (x * 4 + 68) + ' ' + (y * 4 + 68));
		const path = 'M' + pts.join('L') + (n > 2 ? 'Z' : '');
		line(s, path, 3, { opacity: .35, 'stroke-dasharray': '3 12' });
		const thread = line(s, path, 8, { ...beast, pathLength: 100 });
		const runes = pos.map(([x, y], i) => {
			const b = runeButton(k.board, i, 'Rune ' + (i + 1) + ', hold', x, y, 34);
			k.keyHint(b, i + 1);
			const r = { b, by: new Set(), charge: 0, sealed: false };
			const down = (id, byTouch) => { together = byTouch; r.by.add(id); };
			k.on(b, 'pointerdown', e => { e.preventDefault(); try { b.releasePointerCapture(e.pointerId); } catch {} down('p' + e.pointerId, e.pointerType === 'touch'); });
			k.on(b, 'pointerleave', e => r.by.delete('p' + e.pointerId));
			for (const type of ['pointerup', 'pointercancel']) k.on(window, type, e => r.by.delete('p' + e.pointerId));
			k.on(b, 'keydown', e => { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); down('k', false); } });
			k.on(b, 'keyup', () => r.by.delete('k'));
			k.on(b, 'blur', () => r.by.delete('k'));
			k.on(window, 'keydown', e => e.key === String(i + 1) && down('n', false));
			k.on(window, 'keyup', e => e.key === String(i + 1) && r.by.delete('n'));
			k.on(b, 'contextmenu', e => e.preventDefault());
			return r;
		});
		const need = lerp(1.4, 3, k.level);
		k.frame = dt => {
			let p;
			if (together) {
				const held = runes.filter(r => r.by.size).length;
				if (have > need * .35 && held < n) k.slip('You let go.');
				have = clamp(have + (held === n ? dt : -dt * 1.5), 0, need);
				p = have / need;
				runes.forEach(r => r.b.classList.toggle('lit', r.by.size > 0));
				k.say(held === n ? 'Don\'t let go' : `Hold all ${n} at once (${held}/${n})`);
			} else {
				const next = runes.find(r => !r.sealed);
				for (const r of runes) {
					if (r === next) r.charge = clamp(r.charge + (r.by.size ? dt : -dt) / (need * .6));
					if (r.charge >= 1 && !r.sealed) { r.sealed = true; k.sound('tone', runes.indexOf(r), .5); }
					r.b.classList.toggle('lit', r.sealed || (r === next && r.by.size > 0));
				}
				p = runes.reduce((a, r) => a + r.charge, 0) / n;
				if (next) k.say(`Press and hold rune ${runes.indexOf(next) + 1}`);
			}
			thread.setAttribute('stroke-dasharray', `${p * 100} 200`);
			thread.style.opacity = p > .005 ? 1 : 0;
			k.meter(p);
			if (p >= .999) k.end(true);
		};
	});

	const scrape = trial('scrape', 'Fogged Glass', [], ['mirror', 'static'], 18, 'Wipe every scratch off the glass', k => {
		k.ctx.hint?.('Rub the scratches with your finger, or drag with the mouse. Arrow keys move the cloth too.');
		const c = el('canvas', '', k.board);
		c.width = c.height = 800;
		c.tabIndex = 0;
		c.setAttribute('aria-label', 'Scratched glass');
		c.style.cssText = 'cursor:grab;border-radius:26px;background:rgba(255,255,255,.06)';
		const g = c.getContext('2d');
		const marks = [];
		const count = Math.round(lerp(5, 10, k.level));
		const cells = shuffle([...Array(12).keys()]).slice(0, count);
		for (const cell of cells) {
			let x = 100 + cell % 4 * 200 + (Math.random() - .5) * 90, y = 150 + (cell / 4 | 0) * 250 + (Math.random() - .5) * 90;
			const a = Math.random() * 6.3, bend = (Math.random() - .5) * .2;
			const pts = [];
			for (let i = 0; i < 16; i++) {
				pts.push({ x: clamp(x, 25, 775), y: clamp(y, 25, 775), jx: (Math.random() - .5) * 9, jy: (Math.random() - .5) * 9, on: true });
				x += Math.cos(a + bend * i) * 13; y += Math.sin(a + bend * i) * 13;
			}
			marks.push(pts);
		}
		const all = marks.flat();
		const radius = lerp(75, 46, k.level), goal = lerp(.82, .93, k.level);
		let cur = { x: 400, y: 400 }, down = false, clean = 0;
		const draw = () => {
			g.clearRect(0, 0, 800, 800);
			g.lineCap = g.lineJoin = 'round';
			for (const [color, width, off] of [['rgba(0,0,0,.8)', 17, 5], [getComputedStyle(k.ctx.root).getPropertyValue('--beast'), 10, 0], ['#fff', 3, -1]]) {
				g.strokeStyle = color; g.lineWidth = width;
				for (const m of marks) {
					g.beginPath();
					m.forEach((p, i) => { if (p.on && m[i - 1]?.on) { g.moveTo(m[i - 1].x + m[i - 1].jx + off, m[i - 1].y + m[i - 1].jy + off); g.lineTo(p.x + p.jx + off, p.y + p.jy + off); } });
					g.stroke();
				}
			}
			g.strokeStyle = 'rgba(255,255,255,.85)'; g.lineWidth = 3; g.setLineDash([14, 12]);
			g.beginPath(); g.arc(cur.x, cur.y, radius, 0, 7); g.stroke(); g.setLineDash([]);
		};
		const wipe = (a, b) => {
			const dx = b.x - a.x, dy = b.y - a.y, len = dx * dx + dy * dy || 1;
			for (const p of all) {
				const u = clamp(((p.x - a.x) * dx + (p.y - a.y) * dy) / len);
				if (Math.hypot(p.x - a.x - dx * u, p.y - a.y - dy * u) < radius) p.on = false;
			}
			cur = b;
			clean = all.filter(p => !p.on).length / all.length;
			k.meter(clean / goal);
			draw();
			if (clean >= goal) k.end(true);
		};
		const at = e => { const r = c.getBoundingClientRect(); return { x: (e.clientX - r.left) / r.width * 800, y: (e.clientY - r.top) / r.height * 800 }; };
		k.on(c, 'pointerdown', e => { e.preventDefault(); down = true; try { c.setPointerCapture(e.pointerId); } catch {} const p = at(e); wipe(p, p); });
		k.on(c, 'pointermove', e => down && !k.over && wipe(cur, at(e)));
		for (const type of ['pointerup', 'pointercancel']) k.on(window, type, () => down = false);
		k.on(window, 'keydown', e => {
			const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
			if (!d || k.over) return;
			e.preventDefault();
			wipe(cur, { x: clamp(cur.x + d[0] * 45, 0, 800), y: clamp(cur.y + d[1] * 45, 0, 800) });
		});
		k.meter(0);
		draw();
		k.frame = () => k.say(clean < .05 ? 'Rub them away' : clean < goal - .2 ? 'It is clearing' : 'Nearly there');
	});

	const nameIt = trial('name', 'True Name', [], ['static', 'mirror', 'hollow'], 22, 'Spell the word before it scrambles you', k => {
		const words = k.level < .34 ? ['WREN', 'HOME', 'WAKE', 'STAY'] : k.level < .7 ? ['RIVER', 'LIGHT', 'AWAKE'] : ['LISTEN', 'REMAIN', 'CANDLE'];
		const word = words[Math.random() * words.length | 0];
		k.ctx.hint?.(`Spell ${word}, one letter at a time. Tap them or just type. The letters move, the word doesn't.`);
		const slots = [...word].map((ch, i) => {
			const s = el('div', '', k.board, ch);
			s.style.cssText = `position:absolute;top:8%;left:${50 + (i - word.length / 2) * 15.5}%;width:14%;font-size:clamp(34px,11cqw,58px);font-weight:800;opacity:.45;border-bottom:4px solid #fff;transform:rotate(${(Math.random() - .5) * 7}deg)`;
			return s;
		});
		// two centred rows, whatever the word length
		const top = Math.ceil(word.length / 2);
		const spots = shuffle([...word].map((_, i) => i < top ? [53.5 + (i - top / 2) * 33, 38] : [53.5 + (i - top - (word.length - top) / 2) * 33, 69]));
		const tiles = [...word].map((ch, i) => {
			const b = button(k.board, ch, spots[i][0], spots[i][1], 26);
			b.dataset.ch = ch;
			const s = svg('0 0 100 100', b);
			line(s, loop(50, 50, 46), 3, beast);
			sv('text', { x: 50, y: 69, 'text-anchor': 'middle', 'font-size': 54, 'font-weight': 800, fill: '#fff', stroke: 'none' }, s).textContent = ch;
			k.on(b, 'click', () => type(ch, b));
			return b;
		});
		let at = 0, errors = 0, next = 3;
		const allowed = k.level < .34 ? 6 : 4;
		function type(ch, tile) {
			if (k.over) return;
			tile = tile || tiles.find(b => b.dataset.ch === ch && !b.disabled);
			if (word[at] === ch) {
				slots[at].style.opacity = 1;
				slots[at].style.color = slots[at].style.borderColor = 'var(--beast)';
				if (tile) { tile.disabled = true; tile.style.opacity = .2; }
				k.sound('tone', at % 4, .25);
				if (++at === word.length) k.end(true);
			} else {
				k.slip('That is not your word.');
				if (++errors >= allowed) k.end(false);
			}
		}
		k.on(window, 'keydown', e => { if (!e.repeat && !e.ctrlKey && !e.metaKey && /^[a-z]$/i.test(e.key)) type(e.key.toUpperCase()); });
		k.frame = (dt, t) => {
			k.say(`Next: ${word[at] || ''}`);
			if (t < next) return;
			next = t + lerp(4, 1.7, k.level) * (k.calm ? 1.5 : 1);
			const [a, b] = shuffle(tiles.filter(x => !x.disabled));
			if (b) [a.style.left, a.style.top, b.style.left, b.style.top] = [b.style.left, b.style.top, a.style.left, a.style.top];
		};
	});

	const breathe = trial('breathe', 'Slow Heart', [], ['hollow', 'static'], 20, 'Tap when the ring meets the heart', k => {
		k.ctx.hint?.('Wait for the big ring to shrink onto the small one, then tap. Or press space. Breathe out as you do.');
		const s = svg('0 0 400 400', k.board);
		const pad = button(k.board, 'Tap on the heartbeat', 0, 0, 100);
		pad.style.background = 'rgba(6,4,12,.35)';
		line(s, loop(200, 200, 70), 8);
		const ring = sv('g', {}, s);
		line(ring, loop(0, 0, 100), 4, { ...beast, 'vector-effect': 'non-scaling-stroke' });
		const heart = line(s, 'M200 232C128 190 160 140 200 176C240 140 272 190 200 232Z', 5, { ...beast, fill: 'var(--beast)' });
		s.style.pointerEvents = 'none';
		const need = Math.round(lerp(5, 9, k.level)), window_ = lerp(.27, .14, k.level);
		let hits = 0, prev = .4, beat = 1.9, used = false, sounded = false, now = 0, thump = 0;
		const gap = () => lerp(.95, 1.5, hits / need) * (k.calm ? 1.2 : 1);
		const tap = () => {
			if (k.over) return;
			thump = 1;
			if (!used && Math.abs(now - beat) <= window_) {
				used = true; hits++; k.say('Good. Slower...');
				k.sound('tone', 0, .2);
				pad.classList.add('lit'); k.after(160, () => pad.classList.remove('lit'));
				if (hits >= need) k.end(true);
			} else {
				hits = Math.max(0, hits - 1); k.say('Not yet. Wait for it');
				k.slip('Your heart is racing.');
			}
			k.meter(hits / need);
		};
		k.on(pad, 'pointerdown', e => { e.preventDefault(); tap(); });
		k.on(window, 'keydown', e => { if ((e.key === ' ' || e.key === 'Enter') && !e.repeat) { e.preventDefault(); tap(); } });
		k.meter(0);
		k.say('Watch the ring');
		k.frame = (dt, t) => {
			now = t;
			if (t >= beat && !sounded) { sounded = true; thump = .7; k.sound('note', 62, .18, .5); }
			if (t > beat + window_) { prev = beat; beat += gap(); used = sounded = false; }
			const left = clamp((beat - t) / (beat - prev));
			ring.setAttribute('transform', `translate(200 200) scale(${.7 + left * 1.2})`);
			ring.style.opacity = 1 - left * .6;
			thump = Math.max(0, thump - dt * 4);
			heart.setAttribute('transform', `translate(200 192) scale(${1 + thump * (k.calm ? .08 : .25)}) translate(-200 -192)`);
		};
	});

	const door = trial('door', 'Three Doors', [], ['mirror', 'hollow', 'static'], 22, 'Pick the door Wren is calling from', k => {
		k.ctx.hint?.('I\'m behind one of them. Listen for left, middle or right, and look for my light under the door.');
		const rounds = 1 + Math.round(k.level * 2);
		let answer = 0, round = 0, spare = k.level < .34 ? 1 : 0, open = true, nextCall = .5, called = -9;
		const doors = [1, 34.5, 68].map((x, i) => {
			const b = button(k.board, ['Left door', 'Middle door', 'Right door'][i], x, 12, 31, 76);
			b.style.borderRadius = '40% 40% 8px 8px / 14% 14% 8px 8px';
			const s = svg('0 0 100 250', b);
			s.setAttribute('preserveAspectRatio', 'none');
			const spill = sv('path', { d: 'M12 232H88L104 270H-4Z', fill: '#ffd59a', stroke: 'none', opacity: 0 }, s);
			line(s, 'M9 234L11 56Q13 14 50 12Q88 13 90 55L92 233', 4);
			line(s, 'M23 66Q50 30 77 65L77 116L23 118ZM23 138L77 136L78 208L22 210Z', 2, { opacity: .55 });
			line(s, loop(74, 127, 5), 4, beast);
			const sill = line(s, 'M12 235Q50 231 89 234', 7, { stroke: '#ffd59a', opacity: .1 });
			k.keyHint(b, i + 1);
			k.on(b, 'click', () => choose(i));
			return { b, spill, sill };
		});
		// Wren's voice, panned to the right door. Silent if there is no audio.
		const voice = () => {
			let ac;
			try { ac = k.ctx.sound?.context?.(); } catch {}
			if (!ac?.createOscillator) return;
			const t0 = ac.currentTime + .05;
			const out = ac.createGain(), low = ac.createBiquadFilter(), pan = ac.createStereoPanner?.();
			low.frequency.value = 1300;
			out.gain.setValueAtTime(0, t0);
			const osc = ac.createOscillator();
			osc.type = 'sawtooth';
			[[0, 392], [.32, 523], [.7, 440]].forEach(([at, hz]) => {
				osc.frequency.setTargetAtTime(hz, t0 + at, .04);
				out.gain.setTargetAtTime(.11, t0 + at, .05);
				out.gain.setTargetAtTime(.02, t0 + at + .22, .06);
			});
			out.gain.setTargetAtTime(0, t0 + 1.1, .1);
			osc.connect(low).connect(out);
			if (pan) { pan.pan.value = [-1, 0, 1][answer]; out.connect(pan).connect(ac.destination); } else out.connect(ac.destination);
			osc.start(t0); osc.stop(t0 + 1.7);
			const stop = () => { try { out.disconnect(); osc.stop(); } catch {} };
			k.after(1800, stop);
			k.ctx.signal?.addEventListener('abort', stop, { once: true });
		};
		const deal = () => {
			answer = Math.random() * 3 | 0;
			k.board.dataset.answer = answer;
			open = true; nextCall = 0; called = -9;
			doors.forEach(d => { d.b.classList.remove('lit'); d.b.style.opacity = 1; });
			k.say(rounds > 1 ? `Door ${round + 1} of ${rounds}. Listen` : 'Listen');
		};
		function choose(i) {
			if (k.over || !open) return;
			if (i === answer) {
				open = false;
				doors[i].b.classList.add('lit');
				k.sound('sting', 'knock');
				if (++round >= rounds) return k.end(true);
				k.say('That\'s me! Again');
				k.after(800, deal);
			} else {
				k.slip('Nobody there but me.');
				doors[i].b.style.opacity = .3;
				if (spare-- <= 0) k.end(false);
				else k.say('Not that one');
			}
		}
		k.on(window, 'keydown', e => { const i = '123'.indexOf(e.key); if (i >= 0 && !e.repeat) choose(i); });
		deal();
		nextCall = .5;
		let clockAt = 0;
		k.frame = (dt, t) => {
			clockAt += dt;
			if (open && clockAt >= nextCall) { voice(); called = clockAt; nextCall = clockAt + 2.4; }
			const pulse = Math.max(0, Math.sin(clamp((clockAt - called) / 1.4) * Math.PI));
			doors.forEach((d, i) => {
				const a = i === answer ? lerp(1, .35, k.level) * (.25 + pulse * .75) : 0;
				d.spill.setAttribute('opacity', a * .7);
				d.sill.setAttribute('opacity', Math.max(.1, a));
			});
		};
	});

	return [simon, scream, hum, still, cover, light, balance, seal, scrape, nameIt, breathe, door];
}
