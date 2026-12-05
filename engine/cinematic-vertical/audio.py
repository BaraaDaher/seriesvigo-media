import json, numpy as np
from scipy.io import wavfile
from scipy.signal import butter, sosfilt

EP = json.load(open('ep.json'))
SR = 48000; D = EP['duration'] + 0.5; N = int(SR * D)
music = np.zeros(N); sfx = np.zeros(N); rng = np.random.default_rng(7)

def add(buf, t, sig, g=1.0):
    i = int(t * SR); j = min(N, i + len(sig))
    if 0 <= i < N: buf[i:j] += sig[:j - i] * g
def env(n, a=0.005, r=None):
    e = np.ones(n); na = max(1, int(a * SR)); e[:na] = np.linspace(0, 1, na)
    if r: nr = min(n, int(r * SR)); e[-nr:] *= np.linspace(1, 0, nr)
    return e
mtof = lambda m: 440 * 2 ** ((m - 69) / 12)
tt_ = lambda d: np.arange(int(d * SR)) / SR
_pc = {}
def pluck(m, dur):
    k = (m, round(dur, 3))
    if k in _pc: return _pc[k]
    f = mtof(m); n = int(dur * SR); L = max(2, int(SR / f)); buf = rng.uniform(-1, 1, L); out = np.zeros(n)
    for i in range(n): out[i] = buf[i % L]; buf[i % L] = 0.5 * (buf[i % L] + buf[(i + 1) % L]) * 0.996
    _pc[k] = out * env(n, 0.002, 0.05); return _pc[k]
def bell(f, d):
    t = tt_(d); return (np.sin(2*np.pi*f*t) + .35*np.sin(2*np.pi*f*2.76*t)*np.exp(-t*6)) * np.exp(-t*3.2)
def pad(ms, d, bright=0.2):
    t = tt_(d); s = np.zeros_like(t)
    for m in ms:
        f = mtof(m)
        for dt in (-.15, .15): s += np.sin(2*np.pi*f*(1+dt/100)*t) + bright*np.sin(4*np.pi*f*t)
    return s / len(ms) * env(len(t), .5, .7)
def brass(ms, d, vib=5):
    t = tt_(d); s = np.zeros_like(t)
    for m in ms:
        f = mtof(m) * (1 + 0.004*np.sin(2*np.pi*vib*t)); ph = np.cumsum(f)/SR
        saw = 2*(ph % 1) - 1; s += saw
    s = sosfilt(butter(2, 1800, 'lp', fs=SR, output='sos'), s / len(ms))
    return s * env(len(t), .08, .25)
def drum(f0=90, d=.5, noise=.4):
    t = tt_(d); s = np.sin(2*np.pi*f0*t*(1-.35*t/d))*np.exp(-t*9)
    s += sosfilt(butter(2, 1200, 'lp', fs=SR, output='sos'), rng.uniform(-1,1,len(t)))*np.exp(-t*25)*noise
    return s
def snare(d=.18):
    t = tt_(d); return sosfilt(butter(2, [1500, 7000], 'bp', fs=SR, output='sos'), rng.uniform(-1,1,len(t)))*np.exp(-t*28)
def hat():
    t = tt_(.05); return sosfilt(butter(2, 6000, 'hp', fs=SR, output='sos'), rng.uniform(-1,1,len(t)))*np.exp(-t*80)

CH = {'C':[48,60,64,67],'Am':[45,57,60,64],'F':[41,57,60,65],'G':[43,55,59,62],'Dm':[38,57,62,65],'Em':[40,55,59,64],'Bb':[46,58,62,65],'A':[45,57,61,64],'E':[40,56,59,64]}
def section(t0, t1, kind):
    if kind == 'romance':
        bpm = 88; B = 60/bpm; prog = ['C','Am','F','G']
        t = t0; b = 0
        while t < t1 - .1:
            r, *tn = CH[prog[b % 4]]
            add(music, t, pluck(r, B*1.9), .45); add(music, t+2*B, pluck(r, B*1.9), .35)
            for k, m in enumerate([tn[0], tn[1], tn[2], tn[1]+12, tn[2], tn[1], tn[0]+12, tn[1]]):
                if t + k*B/2 < t1: add(music, t + k*B/2, pluck(m+12, B), .22 if k % 2 == 0 else .15)
            for k, m in enumerate([tn[2]+12, tn[1]+12, tn[2]+12, tn[0]+24]):
                if t + k*B < t1: add(music, t + k*B, bell(mtof(m), 1.1), .05)
            t += 4*B; b += 1
    elif kind == 'palace':
        for k, (ms, d) in enumerate([([60,64,67],.35),([60,64,67],.35),([62,65,69],.35),([64,67,72],1.6)]):
            add(music, t0 + .2 + k*.42, brass(ms, d), .25)
        add(music, t0+.2, drum(70,.8), .5); add(music, t0+1.46, drum(70,1.2), .6)
    elif kind == 'tense':
        add(music, t0, pad([38, 45, 50], t1 - t0, .05), .18)
        B = .42; t = t0 + .5; k = 0
        while t < t1 - .3:
            m = [62, 65, 64, 61][(k // 4) % 4] if k % 2 == 0 else [57, 57, 58, 57][(k // 4) % 4]
            add(music, t, pluck(m, .3), .2); t += B; k += 1
        for x in np.arange(t0 + 1, t1, 3.4): add(music, x, drum(55, 1.0, .2), .35)
    elif kind in ('march', 'comic'):
        bpm = 116 if kind == 'march' else 126; B = 60/bpm; prog = ['F','C','F','C','Bb','F','C','F'] if kind == 'march' else ['C','G','C','F']
        t = t0; b = 0
        while t < t1 - .1:
            r, *tn = CH[prog[b % len(prog)]]
            for k in range(4):
                if t + k*B >= t1: break
                if k % 2 == 0: add(music, t + k*B, pluck(r - 12 + 12, B*.9), .55)
                else:
                    for m in tn: add(music, t + k*B, pluck(m, B*.6), .12)
                    add(music, t + k*B, snare(), .12)
            if kind == 'comic':
                for k, m in enumerate([tn[2]+12, tn[1]+12, tn[0]+12, tn[1]+12]): add(music, t + k*B + B/2, bell(mtof(m), .4), .05)
            t += 4*B; b += 1
    elif kind == 'sad':
        prog = ['Am','F','Dm','E']; d = 4.5; t = t0; b = 0
        while t < t1 - .2:
            r, *tn = CH[prog[b % 4]]
            add(music, t, pad([m + 12 for m in tn], min(d + .8, t1 - t + .5)), .16); add(music, t, pluck(r, d), .3)
            for k, m in enumerate([tn[2]+12, tn[1]+12, tn[0]+12]):
                add(music, t + k*1.5, pluck(m, 1.5), .16)
            t += d; b += 1
    elif kind == 'war':
        B = 60/100; t = t0; k = 0
        add(music, t0, pad([38, 45, 50, 53], t1 - t0, .4), .14)
        while t < t1 - .05:
            if k % 4 in (0, 3): add(music, t, drum(60, .6, .5), .7)
            if k % 2 == 1: add(music, t, snare(.25), .25)
            add(music, t, hat(), .06)
            if k % 8 == 0: add(music, t, brass([50, 57, 62], B*3.5), .16)
            if k % 8 == 4: add(music, t, brass([48, 55, 60] if (k//8) % 2 else [46, 53, 58], B*3.5), .16)
            t += B; k += 1
    elif kind == 'teaser':
        add(music, t0 + .3, pad([38, 50, 57], t1 - t0 - .3, .3), .2)
        for x, ms in [(t0 + .8, [50, 57, 62]), (t0 + 6.3, [53, 57, 60]), (t0 + 7.5, [50, 57, 62, 66])]: add(music, x, brass(ms, 1.6), .22); add(music, x, drum(55, 1.2), .6)

for t0, t1, kind in EP['music']: section(t0, t1, kind)

# ---------- sfx ----------
def boing(f0=260, dur=.28):
    t = tt_(dur); f = f0*(1+1.1*(t/dur))*(1+.06*np.sin(2*np.pi*28*t)); return np.sin(2*np.pi*np.cumsum(f)/SR)*np.exp(-t*7)*env(len(t), .003)
def thump(f=110, dur=.12):
    t = tt_(dur); return np.sin(2*np.pi*f*t*(1-.4*t/dur))*np.exp(-t*30) + sosfilt(butter(2, 800, 'lp', fs=SR, output='sos'), rng.uniform(-1,1,len(t)))*np.exp(-t*50)*.5
PITCH = {'carrot':300,'straw':340,'pine':180,'durian':200,'egg':190,'cabbage':160,'cuc':250,'dad':170,'mom':230,'baby':330,'melon':90}
for cid, a in EP['anim'].items():
    for h in a.get('hops', []):
        t0, t1, x, z, hh = h
        if t1 - t0 < .05: continue
        big = hh > .8 or cid == 'melon'
        add(sfx, t0, boing(PITCH[cid]*(.8 if big else 1), .4 if big else .26), .45 if big else .3)
        add(sfx, t1, thump(70 if cid == 'melon' else 120), .8 if cid == 'melon' else .3)
def noise_burst(d, lo, hi):
    t = tt_(d); return sosfilt(butter(2, [lo, hi], 'bp', fs=SR, output='sos'), rng.uniform(-1,1,len(t)))
for ev in EP['events']:
    t = ev['t']; ty = ev['type']
    if ty == 'thunk': add(sfx, t, thump(220, .25), 1.0); add(sfx, t, bell(900, .4), .08)
    elif ty == 'pluck': tq = tt_(.15); add(sfx, t, np.sin(2*np.pi*(500+2000*tq)*tq)*np.exp(-tq*30), .4)
    elif ty == 'rumble': add(sfx, t, drum(40, 1.6, .6), .9)
    elif ty == 'sting': [add(sfx, t + i*.35, pluck(m, .8), .5) for i, m in enumerate([50, 49, 50])]
    elif ty == 'leaves': add(sfx, t, noise_burst(.9, 2000, 6000)*np.sin(np.pi*tt_(.9)/.9), .25)
    elif ty == 'pant': [add(sfx, t + i*.32, noise_burst(.22, 600, 2500)*np.sin(np.pi*tt_(.22)/.22), .25) for i in range(5)]
    elif ty == 'horn': add(sfx, t, brass([45, 52, 57], 2.2, vib=4), .35); add(sfx, t + .25, brass([57, 64], 1.8, vib=4), .2)
    elif ty == 'drums': [add(sfx, t + i*.3, drum(55, .5, .6), .7) for i in range(6)]
    elif ty == 'stinger': [add(sfx, t + i*.45, brass([38+i, 45+i, 50+i], .4 if i < 2 else 1.4), .5) or add(sfx, t + i*.45, drum(50, .8), .7) for i in range(3)]
    elif ty == 'whoosh': n = int(.6*SR); add(sfx, t, noise_burst(.6, 300, 3000)*np.sin(np.pi*np.arange(n)/n)**2, .5)
    elif ty == 'sparkle':
        r2 = np.random.default_rng(3)
        for k in range(12): add(sfx, t + k*.09, bell(r2.choice([2093, 2349, 2637, 3136]), .6), .05)

# voices + ducking
vo = np.zeros(N); duck = np.ones(N)
for v in EP['voice']:
    sr_, x = wavfile.read(f"out/vo/{v['id']}.wav"); x = x.astype(float)/32768
    if x.ndim > 1: x = x.mean(1)
    add(vo, v['t'], x/(np.max(np.abs(x))+1e-9), 1.0)
    a = int((v['t']-.15)*SR); b = int((v['t'] + len(x)/sr_ + .25)*SR); duck[max(0, a):b] = .38
k = int(.12*SR); duck = np.convolve(duck, np.ones(k)/k, 'same')
mix = music*.75*duck + sfx*(.6+.4*duck) + vo*1.1
fo = int(1.0*SR); s0 = int((EP['duration']-1.0)*SR); mix[s0:s0+fo] *= np.linspace(1, 0, fo); mix[s0+fo:] = 0
mix = mix[:int(EP['duration']*SR)]; mix /= np.max(np.abs(mix)) + 1e-9
st = np.stack([mix*.97, np.roll(mix, 24)*.97], 1)
wavfile.write('out/raw.wav', SR, (st*.9*32767).astype(np.int16)); print('wav ok')
