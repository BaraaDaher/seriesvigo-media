import json, numpy as np, os
from scipy.io import wavfile
ep = json.load(open('ep.json')); lips = {}
for v in ep['voice']:
    f = f"out/vo/{v['id']}.wav"
    if not os.path.exists(f): continue
    sr, x = wavfile.read(f); x = x.astype(float) / 32768
    if x.ndim > 1: x = x.mean(1)
    hop = sr // ep['fps']; n = len(x) // hop + 1
    rms = np.array([np.sqrt(np.mean(x[i*hop:(i+1)*hop]**2) + 1e-12) for i in range(n)])
    a = np.clip((20*np.log10(rms) + 42) / 26, 0, 1); a = np.convolve(a, [.25, .5, .25], 'same')
    lips[v['id']] = [round(float(q), 2) for q in a]
json.dump(lips, open('lips.json', 'w')); print({k: len(v) for k, v in lips.items()})
