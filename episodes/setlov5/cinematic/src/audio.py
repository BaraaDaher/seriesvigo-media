import json, subprocess, numpy as np
from scipy.io import wavfile
TL = json.load(open('timeline.json')); C = TL['cues']; FLY = TL['fly']
SR = 48000; D = TL['duration']; N = int(SR * (D + 0.3))
music = np.zeros(N); sfx = np.zeros(N); vo = np.zeros(N)
rng = np.random.default_rng(5)
def add(buf, t, sig, g=1.0):
    i = int(t * SR); j = min(N, i + len(sig))
    if 0 <= i < N: buf[i:j] += sig[:j - i] * g
def tt(d): return np.arange(int(d * SR)) / SR
def mtof(m): return 440 * 2 ** ((m - 69) / 12)
def env(n, a=.005, r=.05):
    e = np.ones(n); na = max(1, int(a * SR)); nr = max(1, int(r * SR)); e[:na] = np.linspace(0, 1, na); e[-nr:] *= np.linspace(1, 0, nr); return e
def pluck(m, d, dec=6):
    x = tt(d); f = mtof(m); s = (np.sin(2*np.pi*f*x) + .4*np.sin(4*np.pi*f*x)*np.exp(-x*9) + .2*np.sin(6*np.pi*f*x)*np.exp(-x*14)) * np.exp(-x*dec)
    return s * env(len(x), .003, .03)
def marimba(m, d=.5):
    x = tt(d); f = mtof(m); return (np.sin(2*np.pi*f*x) + .3*np.sin(2*np.pi*f*4*x)*np.exp(-x*30)) * np.exp(-x*7) * env(len(x), .002, .03)
def noise(d): return rng.uniform(-1, 1, int(d * SR))
def lp(x, a):  # one-pole
    y = np.zeros_like(x); s = 0
    for i in range(len(x)): s += a * (x[i] - s); y[i] = s
    return y
def kick():
    x = tt(.3); f = 50 + 110 * np.exp(-x * 30); return np.sin(2*np.pi*np.cumsum(f)/SR) * np.exp(-x * 12)
def snare():
    x = tt(.18); return (noise(.18) * .7 + np.sin(2*np.pi*190*x) * .4) * np.exp(-x * 22)
def hat():
    x = tt(.05); n = noise(.05); return (n - lp(n, .3)) * np.exp(-x * 70)

# ---- music: bouncy kitchen tune, 112 bpm, major ----
BPM = 112; B = 60 / BPM; BAR = 4 * B
prog = [('C', [48, 64, 67, 72]), ('G', [43, 62, 67, 71]), ('Am', [45, 64, 69, 72]), ('F', [41, 65, 69, 72])]
mel = [72, 74, 76, 79, 76, 74, 72, 67, 69, 72, 74, 72, 69, 67, 65, 67]
start = 0.0; nb = int((D - 1.2) / BAR) + 1
for bar in range(nb):
    t0 = start + bar * BAR; name, ch = prog[bar % 4]; root = ch[0]
    if t0 > D - 1.6: break
    for k in range(4):  # bass bounce
        add(music, t0 + k * B, pluck(root - 12 + (7 if k % 2 else 0), B * .9, 9), .55)
    for k in range(8):  # marimba off-beats
        if k % 2: add(music, t0 + k * B / 2, marimba(ch[1 + (k // 2) % 3]), .22)
    if bar >= 1:  # melody
        for k in range(4):
            m = mel[(bar * 4 + k) % len(mel)]; add(music, t0 + k * B, pluck(m, B * 1.2, 5), .18)
    # drums from step 2 on, bigger at the end
    if t0 >= TL['shots'][3] - 0.1:
        for k in range(4):
            add(music, t0 + k * B, kick(), .5 if k % 2 == 0 else 0)
            if k % 2: add(music, t0 + k * B, snare(), .25)
            for h in range(2): add(music, t0 + k * B + h * B / 2, hat(), .12)
# final chord
x = tt(2.5)
for m in (60, 64, 67, 72, 76): add(music, D - 2.9, pluck(m, 2.5, 1.6), .2)
# gentle fade in/out
music *= np.clip(np.arange(N) / (SR * .3), 0, 1) * np.clip((D - np.arange(N) / SR) / 0.6, 0, 1)

# ---- sound effects ----
def pop():
    x = tt(.12); f = 400 + 900 * x / .12; return np.sin(2*np.pi*np.cumsum(f)/SR) * np.exp(-x * 30)
def whoosh(d=.45):
    n = noise(d); x = tt(d); w = np.sin(np.pi * x / d) ** 2; return lp(n, .08) * w * 2.2
def plop():
    x = tt(.25); f = 900 * np.exp(-x * 18) + 160; return np.sin(2*np.pi*np.cumsum(f)/SR) * np.exp(-x * 14)
def splash(d=1.0):
    n = noise(d); x = tt(d); return (n - lp(n, .2)) * (np.exp(-x * 2) * .6) * (1 + .4 * np.sin(2*np.pi*7*x))
def sizzle(d):
    n = noise(d); h = n - lp(n, .5); cr = (rng.random(len(n)) < .002) * rng.uniform(.5, 1, len(n)); return (h * .25 + cr * 1.0) * env(len(n), .3, .5)
def bubbling(d):
    s = np.zeros(int(d * SR))
    for k in range(int(d * 11)):
        b = plop() * .4; i = int(rng.uniform(0, d - .3) * SR); s[i:i + len(b)] += b[:len(s) - i]
    return s
def clank(g=1.):
    x = tt(.6); s = sum(np.sin(2*np.pi*f*x) * np.exp(-x * dk) for f, dk in ((523, 6), (1310, 9), (2210, 14), (3170, 18))); return (s / 3 + noise(.6) * np.exp(-x * 60) * .5) * g
def boing():
    x = tt(.5); f = 180 + 120 * np.sin(2*np.pi*9*x) * np.exp(-x * 4); return np.sin(2*np.pi*np.cumsum(f)/SR) * np.exp(-x * 5)
def chime():
    s = np.zeros(int(1.6 * SR))
    for k, m in enumerate((84, 88, 91, 96)):
        b = marimba(m, 1.0); i = int(k * .09 * SR); s[i:i + len(b)] += b
    return s
def scrub(d):
    n = noise(d); x = tt(d); return lp(n, .15) * (.5 + .5 * np.sin(2*np.pi*8*x)) * env(len(n), .05, .1) * 1.5
for p in TL['pops']: add(sfx, p + .05, pop(), .35)
add(sfx, .05, pop(), .4); add(sfx, .1, chime(), .25)
for k, ft in FLY.items():
    add(sfx, ft, whoosh(.5), .25)
    if k == 'rice': add(sfx, ft + .55, splash(.6), .35)
    elif k != 'bowl': add(sfx, ft + .55, plop(), .5)
add(sfx, 7.9, splash(.9), .35); add(sfx, 8.6, scrub(2.0), .3)
add(sfx, 11.0, boing() * .0, 0)
add(sfx, C['flame'], whoosh(.4), .3)
add(sfx, FLY['onion'] + .5, sizzle(C['water'] - FLY['onion'] - .5), .55)
add(sfx, C['water'], splash(C['waterEnd'] - C['water'] + .5), .55)
add(sfx, C['boil'], bubbling(FLY['bowl'] + .4 - C['boil']), .5)
add(sfx, FLY['bowl'] + .4, splash(.5), .3)
add(sfx, C['lidOn'], clank(), .45); add(sfx, C['lidUp'] + .05, clank(.5), .3)
add(sfx, C['lidUp'] + .12, boing(), .45); add(sfx, C['slam'], clank(1.2), .55)
add(sfx, TL['shots'][2] - .1, whoosh(.35), .2); add(sfx, TL['shots'][3] - .1, whoosh(.4), .3)
add(sfx, C['reveal'], pop(), .4); add(sfx, C['cheer'], chime(), .45)

# ---- voices ----
for i, who, t0 in TL['vo']:
    sr, x = wavfile.read(f'vo/a{i}.wav'); x = x.astype(float) / 32768
    add(vo, t0, x, 1.0)
# duck music under the voice
e = np.abs(vo); win = int(.25 * SR); k = np.ones(win) / win
envv = np.convolve(e, k, 'same'); duck = 1 - .55 * np.clip(envv / (envv.max() * .25 + 1e-9), 0, 1)
mix = music * .7 * duck + sfx * .8 + vo * 1.25
mix /= max(1e-9, np.abs(mix).max()) / .9
wavfile.write('out/mix_raw.wav', SR, (mix * 32767).astype(np.int16))
subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', 'out/mix_raw.wav', '-af', 'loudnorm=I=-16:TP=-1.5:LRA=11', '-ar', '48000', '-ac', '2', '-t', str(D), 'out/audio.wav'], check=True)
subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', 'out/audio.wav', '-b:a', '160k', 'out/audio.mp3'], check=True)
print('audio ok')
