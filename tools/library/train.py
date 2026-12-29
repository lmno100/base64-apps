"""Trains the little network that says what a find looks like, and writes it into apps/library.html with the odds table.
python3 train.py odds.txt      Left halves only: every icon is mirrored, because the search favours pictures that are."""
import sys, os, base64, json, numpy as np
A = {
'alien': ['...x|..xx|.xxx|xx.x|xxxx|..x.|.x.x|x.x.', '.x..|..xx|.xxx|xx.x|xxxx|x.xx|x.x.|...x'],
'ghost': ['..xx|.xxx|xx.x|xx.x|xxxx|xxxx|xxxx|x.x.', '..xx|.xxx|x.xx|x.xx|xxxx|xxxx|xxxx|.x.x'],
'skull': ['.xxx|xxxx|x..x|x..x|xxx.|..xx|..x.|..xx', '..xx|.xxx|x..x|x..x|.xxx|..xx|..x.|....'],
'robot': ['...x|.xxx|.x.x|.xxx|x.xx|xxxx|..xx|..x.', '.x..|.xxx|xx.x|xxxx|.x..|.xxx|..x.|.xx.'],
'cat': ['x...|xx..|xxxx|xx.x|xxxx|xxx.|.xxx|..xx', '.x..|.xx.|.xxx|xx.x|xxxx|.xx.|.xxx|....'],
'owl': ['xx..|xxxx|x..x|x..x|xxx.|xxxx|.xxx|..x.', '.x..|.xxx|x..x|x..x|xxx.|xxxx|xxxx|.x..'],
'crab': ['x...|x.x.|xxxx|.xxx|xxxx|.xxx|x...|.x..', 'xx..|x...|xx.x|.xxx|xxxx|.xxx|x.x.|x...'],
'beetle': ['.x..|..xx|x.xx|.xx.|xxx.|.xx.|x.x.|..xx', '..x.|...x|x.xx|.xxx|x.xx|.xxx|x.xx|...x'],
'butterfly': ['xx..|xxx.|xxxx|.xxx|..xx|.xxx|xxx.|xx..', 'xxx.|x.xx|x.xx|xxxx|..xx|.xxx|.x.x|....'],
'frog': ['xx..|xxxx|xxxx|x...|xxxx|.xxx|xx..|x...', '.xx.|.x.x|.xxx|xxxx|xx..|.xxx|x.xx|xx..'],
'bat': ['x...|xx.x|xxxx|xxxx|xxxx|x.xx|...x|....', '..x.|.xx.|xxxx|xx.x|xxxx|x.xx|...x|....'],
'heart': ['.xx.|xxxx|xxxx|xxxx|.xxx|..xx|...x|....', '.xx.|x..x|x...|x...|.x..|..x.|...x|....'],
'crown': ['x...|x..x|xx.x|xxxx|xxxx|xxxx|....|xxxx', '...x|x..x|xx.x|xxxx|x.xx|xxxx|....|....'],
'tree': ['...x|..xx|.xxx|..xx|.xxx|xxxx|...x|...x', '..xx|.xxx|xxxx|xxxx|.xxx|...x|...x|..xx'],
'mushroom': ['..xx|.xxx|xx.x|xxxx|xxxx|...x|...x|..xx', '.xxx|xxxx|x.xx|xxxx|..x.|..x.|..x.|..xx'],
'flower': ['..xx|.x..|x..x|.x..|..xx|...x|xx.x|.xxx', '.x.x|xx.x|..xx|xx.x|.x.x|...x|.x.x|..xx'],
'house': ['...x|..xx|.xxx|xxxx|.xxx|.x.x|.xx.|.xx.', '...x|..xx|.xxx|xxxx|xxxx|x.xx|xxx.|xxx.'],
'rocket': ['...x|..xx|..x.|..xx|..xx|.xxx|xxxx|x..x', '...x|...x|..xx|..x.|..xx|.xxx|.x.x|...x'],
'goblet': ['xxxx|xxxx|.xxx|..xx|...x|...x|..xx|.xxx', 'xxxx|x...|x...|.x..|..xx|...x|...x|.xxx'],
'anchor': ['..xx|..x.|...x|.xxx|...x|x..x|xx.x|.xxx', '...x|..x.|...x|..xx|...x|x..x|x..x|.xxx'],
'castle': ['x.xx|xxxx|.xxx|.xxx|.x.x|.xxx|.xx.|.xx.', 'x..x|xx.x|xxxx|x.xx|xxxx|xxxx|xxx.|xxx.'],
'spider': ['.x..|x.xx|.xxx|x.xx|.xxx|x.xx|x...|....', 'x...|.x.x|..xx|xxxx|..xx|xxxx|.x.x|x...'],
'vase': ['.xx.|..x.|..xx|.xxx|xxxx|xxxx|.xxx|..xx', '..xx|...x|..xx|.xxx|.xxx|.xxx|..xx|.xxx'],
'mask': ['xxxx|x..x|x..x|xxxx|xx..|xxxx|.xxx|..xx', 'x..x|xxxx|x..x|xxxx|xxxx|x...|xxxx|.xx.'],
}
names = list(A); K = len(names); base = []; lab = []
for k, n in enumerate(names):
    for t in A[n]:
        rows = [r + r[::-1] for r in t.split('|')]; assert len(rows) == 8 and all(len(r) == 8 for r in rows), n
        base.append([[c == 'x' for c in r] for r in rows]); lab.append(k)
base = np.array(base, 'f4'); lab = np.array(lab); rng = np.random.default_rng(5)
def batch(n, noise):
    i = rng.integers(0, len(base), n); x = base[i].copy(); s = rng.integers(0, 6, n)
    up = s == 0; dn = s == 1; x[up] = np.roll(x[up], -1, 1); x[up, -1] = 0; x[dn] = np.roll(x[dn], 1, 1); x[dn, 0] = 0
    f = rng.random((n, 8, 8)) < rng.random((n, 1, 1)) * noise; half = rng.random(n) < .6; f[half, :, 4:] = f[half, :, 3::-1]; x = np.abs(x - f)
    y = np.full((n, K), .1 / K, 'f4'); y[np.arange(n), lab[i]] += .9
    m = n // 6; z = rng.random((m, 8, 8)) < rng.uniform(.2, .6, (m, 1, 1)); z[:, :, 4:] = z[:, :, 3::-1]; x[:m] = z; y[:m] = 1 / K   # noise that looks like nothing: be unsure
    return x.reshape(n, 64) * 2 - 1, y, i
sizes = [64, 64, 32, K]; W = [rng.normal(0, (2 / a) ** .5, (a, b)).astype('f4') for a, b in zip(sizes, sizes[1:])]; B = [np.zeros(b, 'f4') for b in sizes[1:]]
P = W + B; M = [np.zeros_like(p) for p in P]; V = [np.zeros_like(p) for p in P]
def run(x):
    h1 = np.maximum(0, x @ W[0] + B[0]); h2 = np.maximum(0, h1 @ W[1] + B[1]); o = h2 @ W[2] + B[2]; e = np.exp(o - o.max(1, keepdims=True)); return h1, h2, e / e.sum(1, keepdims=True)
T = 14000
for t in range(1, T + 1):
    x, y, _ = batch(256, .28); h1, h2, p = run(x); d = (p - y) / len(x); d2 = (d @ W[2].T) * (h2 > 0); d1 = (d2 @ W[1].T) * (h1 > 0)
    G = [x.T @ d1, h1.T @ d2, h2.T @ d, d1.sum(0), d2.sum(0), d.sum(0)]; lr = 2e-3 * (.5 + .5 * np.cos(np.pi * t / T)) + 1e-5
    for i, g in enumerate(G): M[i] += .1 * (g - M[i]); V[i] += .001 * (g * g - V[i]); P[i] -= lr * M[i] / (1 - .9 ** t) / (np.sqrt(V[i] / (1 - .999 ** t)) + 1e-8)
for noise in (0, .1, .2, .3):
    i = rng.integers(0, len(base), 6000); x = base[i].copy(); f = rng.random(x.shape) < noise; f[:, :, 4:] = f[:, :, 3::-1]; p = run(np.abs(x - f).reshape(-1, 64) * 2 - 1)[2]; print('flipped %d%%: right %.1f%%, sure %.2f' % (noise * 100, 100 * (p.argmax(1) == lab[i]).mean(), p.max(1).mean()))
q = []; scale = []
for a in W + B: s = np.abs(a).max() / 127; scale.append(float('%.5g' % s)); q.append(np.round(a / s).astype('i1').tobytes())
o = [l.split()[:2] for l in open(sys.argv[1])]; N = 2 ** int(sys.argv[2]); odds = {int(a): N / int(b) for a, b in o if int(b) >= 12}; top = max(odds); lo = 120
curve = [round(float(np.log10(odds.get(k, 1000))), 3) for k in range(lo, top + 1)]; slope = (curve[-1] - curve[-13]) / 12
data = {'names': names, 'sizes': sizes, 'scale': scale, 'w': base64.b64encode(b''.join(q)).decode(), 'lo': lo, 'odds': curve, 'slope': round(slope, 4), 'icons': [''.join(''.join('1' if v else '0' for v in r) for r in b) for b in base[::2]]}
json.dump(data, open('/tmp/library.json', 'w')); print('score', top, 'is 1 in %.3g' % 10 ** curve[-1], 'slope', slope, 'size', len(json.dumps(data)))
page = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'apps', 'library.html')
if os.path.exists(page):
    s = open(page, encoding='utf8').read(); a, b = '// learned:start\n', '// learned:end'; s = s[:s.index(a) + len(a)] + 'const NET = ' + json.dumps(data, separators=(',', ':')) + ';\n' + s[s.index(b):]; open(page, 'w', encoding='utf8').write(s)
