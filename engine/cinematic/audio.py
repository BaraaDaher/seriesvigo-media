import json, numpy as np
from scipy.io import wavfile
from scipy.signal import butter, sosfilt

TL = json.load(open('timeline.json'))
SR = 48000; D = TL['duration'] + 0.5
N = int(SR * D)
music = np.zeros(N); sfx = np.zeros(N)
rng = np.random.default_rng(7)

def add(buf, t, sig, g=1.0):
    i = int(t * SR); j = min(N, i + len(sig))
    if i < N: buf[i:j] += sig[:j - i] * g

def env(n, a=0.005, r=None):
    e = np.ones(n); na = max(1, int(a * SR)); e[:na] = np.linspace(0, 1, na)
    if r: nr = int(r * SR); e[-nr:] *= np.linspace(1, 0, nr)
    return e

def mtof(m): return 440 * 2 ** ((m - 69) / 12)

def pluck(f, dur, bright=0.5):
    n = int(dur * SR); L = max(2, int(SR / f))
    buf = rng.uniform(-1, 1, L); out = np.zeros(n)
    for i in range(n):
        out[i] = buf[i % L]
        buf[i % L] = 0.5 * (buf[i % L] + buf[(i + 1) % L]) * 0.996
    return out * env(n, 0.002, 0.05)

_pcache = {}
def pl(m, dur):
    k = (m, round(dur, 3))
    if k not in _pcache: _pcache[k] = pluck(mtof(m), dur)
    return _pcache[k]

def bell(f, dur):
    tt = np.arange(int(dur * SR)) / SR
    return (np.sin(2 * np.pi * f * tt) + 0.35 * np.sin(2 * np.pi * f * 2.76 * tt) * np.exp(-tt * 6)) * np.exp(-tt * 3.2)

def pad(ms, dur):
    tt = np.arange(int(dur * SR)) / SR; s = np.zeros_like(tt)
    for m in ms:
        f = mtof(m)
        for d in (-0.15, 0.15): s += np.sin(2 * np.pi * f * (1 + d / 100) * tt) + 0.2 * np.sin(4 * np.pi * f * tt)
    return s / len(ms) * env(len(tt), 0.6, 0.8)

# ---------- music ----------
BEAT = 60 / 96; BAR = BEAT * 4
CH = {'C': [48, 60, 64, 67], 'Am': [45, 57, 60, 64], 'F': [41, 57, 60, 65], 'G': [43, 55, 59, 62], 'Dm': [38, 57, 62, 65], 'Em': [40, 55, 59, 64]}
prog_ = ['C', 'Am', 'F', 'Am', 'Dm', 'Am', 'Dm', 'G', 'C', 'Am', 'F', 'C', 'F', 'G', 'C', 'F', 'G']
sad = lambda t: 7.5 <= t < 17.5
for b, name in enumerate(prog_):
    t0 = b * BAR; root, *tones = CH[name]
    if t0 >= 43.75: break
    # bass
    for k in (0, 2):
        add(music, t0 + k * BEAT, pl(root, BEAT * 1.9), 0.55)
    if sad(t0 + 0.1):
        add(music, t0, pad([m + 12 for m in tones], BAR + 0.6), 0.10)
        # slow sad arpeggio
        for k, m in enumerate([tones[0], tones[1], tones[2], tones[1]]):
            add(music, t0 + k * BEAT, pl(m + 12, BEAT * 2), 0.28)
    else:
        arp = [tones[0], tones[1], tones[2], tones[1] + 12, tones[2], tones[1], tones[0] + 12, tones[1]]
        for k, m in enumerate(arp):
            add(music, t0 + k * BEAT / 2, pl(m + 12, BEAT), 0.26 if k % 2 == 0 else 0.18)
        # shaker on offbeats
        for k in range(8):
            if k % 2 == 1:
                n = int(0.06 * SR); sh = rng.uniform(-1, 1, n) * np.exp(-np.arange(n) / SR * 60)
                sh = sosfilt(butter(2, 5000, 'hp', fs=SR, output='sos'), sh)
                add(music, t0 + k * BEAT / 2, sh, 0.05)
        # little bell melody in the bright sections
        if t0 >= 25 or t0 < 5:
            mel = [tones[2] + 12, tones[1] + 12, tones[2] + 12, tones[0] + 24]
            for k, m in enumerate(mel):
                add(music, t0 + k * BEAT + (BEAT / 2 if k == 3 else 0), bell(mtof(m), 1.2), 0.07)
# final chord
end = 43.75
for m in CH['C']: add(music, end, pl(m + 12, 1.6), 0.3)
for m in (72, 76, 79, 84): add(music, end + 0.02 * (m - 72), bell(mtof(m), 1.6), 0.07)
add(music, end, pl(36, 1.6), 0.5)
# duck music during the sad trombone
music *= 1.0

# ---------- sfx ----------
def boing(f0=260, dur=0.28):
    tt = np.arange(int(dur * SR)) / SR
    f = f0 * (1 + 1.1 * (tt / dur)) * (1 + 0.06 * np.sin(2 * np.pi * 28 * tt))
    return np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-tt * 7) * env(len(tt), 0.003)

def thump(f=110, dur=0.12):
    tt = np.arange(int(dur * SR)) / SR
    s = np.sin(2 * np.pi * f * tt * (1 - 0.4 * tt / dur)) * np.exp(-tt * 30)
    s += sosfilt(butter(2, 800, 'lp', fs=SR, output='sos'), rng.uniform(-1, 1, len(tt))) * np.exp(-tt * 50) * 0.5
    return s

pitch = {'dad': 170, 'mom': 230, 'baby': 330}
for name, hops in TL['hops'].items():
    for h in hops:
        big = h['h'] > 0.8
        add(sfx, h['t0'], boing(pitch[name] * (0.8 if big else 1), 0.45 if big else 0.28), 0.5 if big else 0.35)
        add(sfx, h['t1'], thump(90 if name == 'dad' else 120 if name == 'mom' else 150), 0.55 if big else 0.35)

def slide(fs_, durs):
    out = []
    for (fa, fb), d in zip(fs_, durs):
        tt = np.arange(int(d * SR)) / SR; f = np.linspace(fa, fb, len(tt)) * (1 + 0.02 * np.sin(2 * np.pi * 6 * tt))
        ph = np.cumsum(f) / SR
        s = (np.sin(2 * np.pi * ph) + 0.4 * np.sin(4 * np.pi * ph) + 0.2 * np.sin(6 * np.pi * ph)) * env(len(tt), 0.02, 0.06)
        out.append(s)
    return np.concatenate(out)

for ev in TL['events']:
    t = ev['t']; ty = ev['type']
    if ty == 'blush':
        add(sfx, t, slide([(500, 1100)], [0.5]), 0.12)
    elif ty == 'whip':
        n = int(0.4 * SR); tt = np.arange(n) / SR; s = rng.uniform(-1, 1, n)
        out = np.zeros(n)
        for i in range(0, n, 480):
            fc = 600 + 3500 * np.sin(np.pi * i / n)
            seg = sosfilt(butter(2, [fc * 0.7, fc * 1.3], 'bp', fs=SR, output='sos'), s[i:i + 480]); out[i:i + 480] = seg
        add(sfx, t - 0.2, out * np.sin(np.pi * tt / 0.4) ** 2, 0.9)
    elif ty == 'pop':
        tt = np.arange(int(0.12 * SR)) / SR
        add(sfx, t, np.sin(2 * np.pi * (600 + 2500 * tt) * tt) * np.exp(-tt * 35), 0.4)
    elif ty == 'sparkle':
        r2 = np.random.default_rng(3)
        for k in range(14):
            add(sfx, t + k * 0.08 + r2.uniform(0, 0.04), bell(r2.choice([2093, 2349, 2637, 3136, 3520]), 0.6), 0.06)
    elif ty == 'hug':
        tt = np.arange(int(0.3 * SR)) / SR
        sq = sosfilt(butter(2, 900, 'lp', fs=SR, output='sos'), rng.uniform(-1, 1, len(tt))) * np.sin(np.pi * tt / 0.3)
        add(sfx, t, sq, 0.5)
        add(sfx, t, pad([64, 67, 72], 1.2), 0.08)
    elif ty == 'steam':
        n = int(1.0 * SR); tt = np.arange(n) / SR
        h = sosfilt(butter(2, 3000, 'hp', fs=SR, output='sos'), rng.uniform(-1, 1, n)) * np.sin(np.pi * tt / 1.0) * 0.4
        f = 1500 + 700 * tt; h += np.sin(2 * np.pi * np.cumsum(f) / SR) * 0.25 * np.sin(np.pi * tt / 1.0)
        add(sfx, t, h, 0.5)
    elif ty == 'giggle':
        for k in range(5):
            tt = np.arange(int(0.07 * SR)) / SR
            add(sfx, t + k * 0.09, np.sin(2 * np.pi * (700 - k * 30) * tt) * np.sin(np.pi * tt / 0.07), 0.18)
            tt2 = tt
            add(sfx, t + 0.04 + k * 0.1, np.sin(2 * np.pi * (520 - k * 20) * tt2) * np.sin(np.pi * tt2 / 0.07), 0.14)

# voices with ducking
vo = np.zeros(N)
for v in TL['voice']:
    sr_, x = wavfile.read(f"out/vo/{v['id']}_fx.wav"); x = x.astype(float) / 32768
    if x.ndim > 1: x = x.mean(1)
    add(vo, v['t'], x / (np.max(np.abs(x)) + 1e-9), 1.0)
duck = np.ones(N)
for v in TL['voice']:
    sr_, x = wavfile.read(f"out/vo/{v['id']}_fx.wav"); a = int((v['t'] - 0.15) * SR); b = int((v['t'] + len(x) / sr_ + 0.25) * SR)
    duck[max(0, a):b] = 0.4
k = int(0.12 * SR); duck = np.convolve(duck, np.ones(k) / k, 'same')
mix = music * 0.8 * duck + sfx * (0.6 + 0.4 * duck) + vo * 1.1
# soft fade out
fo = int(0.8 * SR); s0 = int((TL['duration'] - 0.5) * SR)
mix[s0:s0 + fo] *= np.linspace(1, 0, fo); mix[s0 + fo:] = 0
mix = mix[:int(TL['duration'] * SR)]
mix /= np.max(np.abs(mix)) + 1e-9
st = np.stack([mix * 0.97, np.roll(mix, 24) * 0.97], 1)
wavfile.write('out/raw.wav', SR, (st * 0.9 * 32767).astype(np.int16))
print('wav ok')
