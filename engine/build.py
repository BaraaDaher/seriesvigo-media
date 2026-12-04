import os, sys, subprocess, wave, math, random, json
import numpy as np
import skia
from PIL import Image, ImageDraw, ImageFont
OUT = os.path.abspath(sys.argv[1]) if len(sys.argv) > 1 else os.getcwd()
EP = json.load(open(os.path.join(OUT, 'episode.json'), encoding='utf-8'))
CHARS, SCENES = EP['chars'], EP['scenes']
for _sc in SCENES:
    _sc['lines'] = [tuple(l) for l in _sc['lines']]
W, H, FPS, SR = 1080, 1920, 30, 44100
GY = 1270  # ground line
FONT_SUB = '/usr/share/fonts/truetype/noto/NotoSansArabic-Bold.ttf'
FONT_TITLE = '/usr/share/fonts/truetype/noto/NotoKufiArabic-Bold.ttf'
os.makedirs(f'{OUT}/aud', exist_ok=True); os.makedirs(f'{OUT}/vid', exist_ok=True)

# ---------------- audio ----------------
def read_wav(p):
    with wave.open(p) as w:
        a = np.frombuffer(w.readframes(w.getnframes()), np.int16).astype(np.float32) / 32768
    return a

VOICE_DIR = os.environ.get('VOICE_DIR')  # folder of neural voice clips: <prefix><i>.mp3
VOICE_PREFIX = os.environ.get('VOICE_PREFIX', '')

def tts(i, spk, text):
    c = CHARS[spk]; raw = f'{OUT}/aud/raw{i}.wav'; out = f'{OUT}/aud/l{i}.wav'
    clip = os.path.join(VOICE_DIR, f'{VOICE_PREFIX}{i}.mp3') if VOICE_DIR else None
    if clip and os.path.exists(clip):
        # natural neural voice: trim silence, gentle EQ and compression for clear speech on phone speakers
        if not os.path.exists(out) or os.path.getmtime(out) < os.path.getmtime(clip):
            subprocess.run(['ffmpeg', '-y', '-v', 'error', '-i', clip, '-af',
                'silenceremove=start_periods=1:start_threshold=-45dB:start_silence=0.05,areverse,silenceremove=start_periods=1:start_threshold=-45dB:start_silence=0.08,areverse,'
                'highpass=f=80,equalizer=f=3000:t=q:w=1.2:g=3,acompressor=threshold=-18dB:ratio=3:attack=5:release=80,loudnorm=I=-14:TP=-1.0:LRA=7',
                '-ac', '1', '-ar', str(SR), out], check=True)
        return read_wav(out)
    if not os.path.exists(out):
        subprocess.run(['espeak-ng', '-v', c['voice'], '-s', str(c['speed']), '-w', raw, text], check=True, capture_output=True)
        p = c['pitch']
        subprocess.run(['ffmpeg', '-y', '-v', 'error', '-i', raw, '-af', f'asetrate={int(22050*p)},aresample={SR},atempo={1/p:.4f},highpass=f=90,loudnorm=I=-16:TP=-1.5', '-ac', '1', '-ar', str(SR), out], check=True)
    return read_wav(out)

def tone(f, d, amp=.3, kind='pluck'):
    t = np.arange(int(d*SR))/SR
    if kind == 'pluck':
        w = (np.sin(2*np.pi*f*t) + .4*np.sin(4*np.pi*f*t) + .15*np.sin(6*np.pi*f*t)) * np.exp(-t*5)
    else:
        w = np.sin(2*np.pi*f*t) * np.exp(-t*1.5)
    a = np.minimum(1, t*200)
    return w*a*amp

def music(total, mood='happy'):
    out = np.zeros(int(total*SR)+SR)
    bpm = 112; beat = 60/bpm
    prog = [[261.6, 329.6, 392.0], [196.0, 246.9, 293.7], [220.0, 261.6, 329.6], [174.6, 220.0, 261.6]]
    if mood == 'night': prog = [[220.0, 261.6, 329.6], [174.6, 220.0, 261.6], [164.8, 207.7, 246.9], [220.0, 261.6, 329.6]]
    t = 0; k = 0
    while t < total:
        ch = prog[(k//8) % 4]
        n = ch[k % 3] if mood == 'happy' else ch[(k//2) % 3]
        if mood == 'happy' or k % 2 == 0:
            s = tone(n*(2 if k % 4 == 3 else 1), beat*1.5, .12 if mood == 'happy' else .09)
            i = int(t*SR); out[i:i+len(s)] += s[:len(out)-i]
        if k % 4 == 0:
            s = tone(ch[0]/2, beat*3, .1, 'pad'); i = int(t*SR); out[i:i+len(s)] += s[:len(out)-i]
        t += beat/2; k += 1
    return out[:int(total*SR)]

def sfx(kind):
    if kind == 'boing':
        t = np.arange(int(.7*SR))/SR; f = 180+120*np.exp(-t*4)*np.sin(2*np.pi*9*t)
        return .45*np.sin(2*np.pi*np.cumsum(f)/SR)*np.exp(-t*3)
    if kind == 'pop':
        t = np.arange(int(.18*SR))/SR; f = 500+1400*t/.18
        return .25*np.sin(2*np.pi*np.cumsum(f)/SR)*np.exp(-t*18)
    if kind == 'stinger':
        out = np.zeros(int(2.4*SR))
        for j, (f, st) in enumerate([(110, 0), (104, .45), (98, .9)]):
            s = tone(f, 1.4 if j == 2 else .45, .5, 'pad') + tone(f*2, 1.4 if j == 2 else .45, .2, 'pad')
            i = int(st*SR); out[i:i+len(s)] += s[:len(out)-i]
        return out
    if kind == 'whoosh':
        t = np.arange(int(.6*SR))/SR; n = np.random.randn(len(t))
        n = np.convolve(n, np.ones(30)/30, 'same'); return .5*n*np.sin(np.pi*t/.6)
    return np.zeros(1)

def envelope(a):
    hop = SR//FPS; n = len(a)//hop+1
    e = np.array([np.sqrt(np.mean(a[i*hop:(i+1)*hop]**2)) if i*hop < len(a) else 0 for i in range(n)])
    e = e/(e.max()+1e-6); e = np.clip((e-.08)*1.6, 0, 1)
    return np.convolve(e, [.25, .5, .25], 'same')

# ---------------- timeline ----------------
TL = []
li = 0
for sc in SCENES:
    t = .7 if sc['bg'] not in ('title', 'end') else .5
    lines = []
    for (spk, sub, tx, emo, acts) in sc['lines']:
        a = tts(li, spk, tx); d = len(a)/SR
        lines.append(dict(spk=spk, sub=sub, emo=emo, acts=acts, t0=t, t1=t+d, audio=a, env=envelope(a)))
        t += d + .45; li += 1
    dur = t + (1.6 if any('stinger' in l['acts'] for l in lines) else .6)
    if sc['bg'] == 'title': dur = max(dur, 3.6)
    TL.append(dict(sc=sc, lines=lines, dur=round(dur*FPS)/FPS))

# ---------------- drawing helpers ----------------
def col(h, a=255):
    h = h.lstrip('#'); return skia.ColorSetARGB(a, int(h[0:2], 16), int(h[2:4], 16), int(h[4:6], 16))
def P(**k): return skia.Paint(AntiAlias=True, **k)
def blur(s): return skia.MaskFilter.MakeBlur(skia.kNormal_BlurStyle, s)
def lin(x0, y0, x1, y1, cs, ps=None): return skia.GradientShader.MakeLinear([skia.Point(x0, y0), skia.Point(x1, y1)], cs, ps)
def rad(x, y, r, cs, ps=None): return skia.GradientShader.MakeRadial(skia.Point(x, y), r, cs, ps)
def stroke(c, w, a=255): return P(Style=skia.Paint.kStroke_Style, StrokeWidth=w, Color=col(c, a), StrokeCap=skia.Paint.kRound_Cap, StrokeJoin=skia.Paint.kRound_Join)
def ease(x): x = max(0, min(1, x)); return x*x*(3-2*x)

_txt = {}
def text_img(s, size, font, fill=(255, 255, 255), stroke_w=0, stroke_c=(0, 0, 0), maxw=920):
    s = s.replace('·', '،').replace('…', '...').replace('👇', '')
    if font == FONT_TITLE: s = s.replace('...', '').replace('-', '')
    key = (s, size, font, fill, stroke_w)
    if key in _txt: return _txt[key]
    f = ImageFont.truetype(font, size, layout_engine=ImageFont.Layout.RAQM)
    words = s.split(' '); lines = []; cur = ''
    for w_ in words:
        tst = (cur+' '+w_).strip()
        if f.getlength(tst, direction='rtl') > maxw and cur: lines.append(cur); cur = w_
        else: cur = tst
    lines.append(cur)
    lh = int(size*1.45); im = Image.new('RGBA', (maxw+80, lh*len(lines)+40), (0, 0, 0, 0)); d = ImageDraw.Draw(im)
    for i, ln in enumerate(lines):
        lw = f.getlength(ln, direction='rtl')
        d.text(((maxw+80-lw)/2, 10+i*lh), ln, font=f, fill=fill, direction='rtl', language='ar', stroke_width=stroke_w, stroke_fill=stroke_c)
    img = skia.Image.fromarray(np.array(im), colorType=skia.kRGBA_8888_ColorType)
    _txt[key] = img; return img

# ---------------- backgrounds ----------------
random.seed(4)
BOTTLES = [(80, 0.9, '#f4f4f0', 'milk'), (300, 1.15, '#ffb74d', 'juice'), (560, .8, '#d7ccc8', 'jar'), (800, 1.05, '#c5e1a5', 'bottle'), (1000, .85, '#fff59d', 'cheese')]
LEAVES = [(random.uniform(0, 1080), random.uniform(700, 1150), random.uniform(90, 170), random.choice(['#7cb342', '#9ccc65', '#558b2f', '#ff8a3d'])) for _ in range(14)]

def bg(c, kind, t):
    if kind == 'fridge':
        c.drawRect(skia.Rect(0, 0, W, H), P(Shader=lin(0, 0, 0, H, [col('#f3f9fd'), col('#cfe6f3'), col('#9fc3d9')], [0, .55, 1])))
        for x in range(0, W, 60): c.drawRect(skia.Rect(x, 0, x+3, GY-120), P(Color=col('#ffffff', 60)))
        c.drawRect(skia.Rect(120, 140, 960, 200), P(Color=col('#ffffff'), MaskFilter=blur(28)))
        for (x, s, cc, k) in BOTTLES:
            p = P(Color=col(cc), MaskFilter=blur(7)); y = GY-120
            if k in ('milk', 'juice'): c.drawRRect(skia.RRect.MakeRectXY(skia.Rect(x-70*s, y-380*s, x+70*s, y), 16, 16), p); c.drawRect(skia.Rect(x-40*s, y-430*s, x+40*s, y-370*s), p)
            elif k == 'bottle': c.drawRRect(skia.RRect.MakeRectXY(skia.Rect(x-55*s, y-330*s, x+55*s, y), 40, 40), p); c.drawRect(skia.Rect(x-20*s, y-430*s, x+20*s, y-320*s), p)
            elif k == 'jar': c.drawRRect(skia.RRect.MakeRectXY(skia.Rect(x-90*s, y-230*s, x+90*s, y), 30, 30), p); c.drawRect(skia.Rect(x-95*s, y-270*s, x+95*s, y-225*s), P(Color=col('#e53935'), MaskFilter=blur(7)))
            else: c.drawRRect(skia.RRect.MakeRectXY(skia.Rect(x-110*s, y-120*s, x+110*s, y), 12, 12), p)
        sh = skia.Path(); sh.moveTo(-40, GY-120); sh.lineTo(W+40, GY-120); sh.lineTo(W+40, GY+80); sh.lineTo(-40, GY+80); sh.close()
        c.drawPath(sh, P(Shader=lin(0, GY-120, 0, GY+80, [col('#ffffff', 150), col('#d6ecf7', 200)])))
        c.drawRect(skia.Rect(0, GY+80, W, GY+100), P(Color=col('#ffffff', 230)))
        c.drawRect(skia.Rect(0, GY+100, W, H), P(Shader=lin(0, GY+100, 0, H, [col('#8fb4cb'), col('#5f86a0')])))
    elif kind in ('drawer', 'night', 'night2'):
        c.drawRect(skia.Rect(0, 0, W, H), P(Shader=lin(0, 0, 0, H, [col('#eef8ea'), col('#cfe8c8'), col('#9cc795')], [0, .6, 1])))
        for x in range(30, W, 90): c.drawRect(skia.Rect(x, 300, x+10, GY+40), P(Color=col('#ffffff', 70)))
        for (x, y, r, cc) in LEAVES:
            if cc == '#ff8a3d':
                pth = skia.Path(); pth.moveTo(x-r*.25, y); pth.lineTo(x+r*.25, y); pth.lineTo(x, y+r*1.8); pth.close()
                c.drawPath(pth, P(Color=col(cc), MaskFilter=blur(9)))
            else: c.drawOval(skia.Rect(x-r, y-r*.6, x+r, y+r*.6), P(Color=col(cc), MaskFilter=blur(10)))
        c.drawRect(skia.Rect(0, GY-60, W, H), P(Shader=lin(0, GY-60, 0, H, [col('#b5dbac'), col('#7fb176')])))
        c.drawRect(skia.Rect(0, GY-62, W, GY-56), P(Color=col('#ffffff', 160)))
    elif kind in ('title', 'end'):
        c.drawRect(skia.Rect(0, 0, W, H), P(Shader=rad(W/2, H*.42, 1100, [col('#7fd67a'), col('#2e7d32'), col('#0f3d14')], [0, .5, 1])))
        for i in range(26):
            a = i/26*2*math.pi + t*.15; x = W/2+math.cos(a)*620; y = H*.42+math.sin(a)*620
            c.drawCircle(x, y, 18, P(Color=col('#ffffff', 40)))

def night_overlay(c, kind):
    if kind.startswith('night'):
        c.drawRect(skia.Rect(0, 0, W, H), P(Color=col('#0a1640', 150)))
        c.drawCircle(W*.75, 300, 520, P(Shader=rad(W*.75, 300, 520, [col('#9fc5ff', 70), col('#9fc5ff', 0)])))

# ---------------- characters ----------------
def eyes(c, x, y, s, look, blink, emo, lashes, body):
    for sgn in (-1, 1):
        ex = x+sgn*s*1.05; eh = s*1.25*(1.25 if emo == 'shock' else 1)
        if blink > .5 or emo == 'x':
            if emo == 'x':
                for d in (-1, 1): c.drawLine(ex-s*.6, y-s*.6*d, ex+s*.6, y+s*.6*d, stroke('#1d1d2b', s*.22))
            else: c.drawLine(ex-s*.75, y, ex+s*.75, y, stroke('#1d1d2b', s*.2))
            continue
        c.drawOval(skia.Rect(ex-s*.95, y-eh, ex+s*.95, y+eh), P(Shader=rad(ex-s*.3, y-eh*.4, eh*1.6, [col('#ffffff'), col('#dfe6ec')])))
        c.drawOval(skia.Rect(ex-s*.95, y-eh, ex+s*.95, y+eh), stroke('#1d1d2b', s*.09, 140))
        px = ex+look*s*.4; py = y+s*.1
        if emo == 'love':
            hp = skia.Path(); r = s*.42
            hp.moveTo(px, py+r*1.1); hp.cubicTo(px-r*2, py-r*.2, px-r*.9, py-r*1.6, px, py-r*.5); hp.cubicTo(px+r*.9, py-r*1.6, px+r*2, py-r*.2, px, py+r*1.1)
            c.drawPath(hp, P(Color=col('#e8233f')))
        else:
            pr = s*(.32 if emo == 'shock' else .52)
            c.drawCircle(px, py, pr, P(Shader=rad(px, py, pr, [col('#3a3a55'), col('#111118')])))
            c.drawCircle(px-pr*.35, py-pr*.4, pr*.32, P(Color=col('#ffffff')))
        if emo == 'sly':
            c.drawRect(skia.Rect(ex-s*1.0, y-eh-2, ex+s*1.0, y-eh*.15), P(Color=body))
            c.drawLine(ex-s*.95, y-eh*.15, ex+s*.95, y-eh*.15, stroke('#1d1d2b', s*.12))
        if lashes:
            for k in range(3):
                a0 = math.radians(-150+k*22 if sgn < 0 else -30-k*22)
                bx = ex+math.cos(a0)*s*.95; by = y+math.sin(a0)*eh
                c.drawLine(bx, by, bx+math.cos(a0)*s*.45, by+math.sin(a0)*s*.45, stroke('#1d1d2b', s*.12))
    bw = {'angry': .5, 'shock': -.6, 'sly': .3}.get(emo, -.15)
    for sgn in (-1, 1):
        ex = x+sgn*s*1.05; by = y-s*1.75*(1.25 if emo == 'shock' else 1)
        c.drawLine(ex-s*.6, by+sgn*bw*s*.5, ex+s*.6, by-sgn*bw*s*.5, stroke('#1d1d2b', s*.2))

def mouth(c, x, y, s, op, emo):
    if op > .08:
        mw = s*(1.0+.4*op); mh = s*(.25+1.0*op)
        r = skia.Rect(x-mw, y-mh*.3, x+mw, y+mh)
        c.drawOval(r, P(Color=col('#5a1020')))
        c.drawOval(skia.Rect(x-mw*.55, y+mh*.35, x+mw*.55, y+mh*.95), P(Color=col('#ff6b81')))
    elif emo == 'shock':
        c.drawOval(skia.Rect(x-s*.35, y-s*.2, x+s*.35, y+s*.5), P(Color=col('#5a1020')))
    elif emo in ('angry', 'x'):
        pth = skia.Path(); pth.moveTo(x-s*.8, y+s*.3); pth.quadTo(x, y-s*.25, x+s*.8, y+s*.3); c.drawPath(pth, stroke('#3a0f18', s*.2))
    else:
        pth = skia.Path(); pth.moveTo(x-s*.9, y); pth.quadTo(x, y+s*(.9 if emo in ('happy', 'love') else .5), x+s*.9, y); c.drawPath(pth, stroke('#3a0f18', s*.2))

def limbs(c, cd, hw, top, mid, t, walk, talk, ph):
    dark = cd['dark']
    sw = math.sin(t*12+ph)*walk
    for sgn in (-1, 1):
        lx = sgn*hw*.35
        c.drawLine(lx, -18, lx+sgn*6+sw*sgn*14, 0, stroke(dark, 16))
        c.drawOval(skia.Rect(lx+sgn*6+sw*sgn*14-26, -14, lx+sgn*6+sw*sgn*14+26, 10), P(Color=col('#3e2723')))
        ang = math.radians(25+30*talk*abs(math.sin(t*7+sgn))+8*math.sin(t*2+ph+sgn))
        ax = sgn*hw*.95; ay = mid
        hx = ax+sgn*math.cos(ang)*hw*.75; hy = ay+math.sin(ang)*hw*.6-talk*hw*.5
        c.drawLine(ax, ay, hx, hy, stroke(dark, 14))
        c.drawCircle(hx, hy, 15, P(Color=col(cd['base'])))
        c.drawCircle(hx, hy, 15, stroke(dark, 4))

BUMPS = [(random.uniform(-.38, .38), random.uniform(-.92, -.1)) for _ in range(16)]

def draw_char(c, key, x, st, t):
    cd = CHARS[key]; h, w = cd['h'], cd['w']; kind = cd['kind']
    talk = st['talk']; emo = st['emo']; rot = st['rot']; walk = st['walk']; ph = hash(key) % 7
    bob = math.sin(t*3+ph)*.018 + talk*.04*math.sin(t*20)
    c.save(); c.translate(x, GY)
    c.drawOval(skia.Rect(-w*.75, -16, w*.75, 18), P(Color=col('#000000', 70), MaskFilter=blur(10)))
    c.rotate(rot)
    if rot: c.translate(-math.copysign(w*.5, rot)*abs(rot)/90, 0)
    c.scale(1-bob*.6, 1+bob)
    c.translate(0, -60)  # legs
    base, light, dark = col(cd['base']), col(cd['light']), col(cd['dark'])
    limbs(c, cd, w/2, -h, -h*.42 if kind != 'tom' else -h*.5, t, walk, talk, ph)
    if kind == 'cuc':
        r = skia.RRect.MakeRectXY(skia.Rect(-w/2, -h, w/2, 0), w/2, w/2)
        c.drawRRect(r, P(Shader=lin(-w/2, 0, w/2, 0, [dark, base, light, base, dark], [0, .28, .45, .72, 1])))
        c.save(); c.clipRRect(r, True)
        for (u, v) in BUMPS:
            bx, by = u*w, v*h
            c.drawCircle(bx+3, by+4, w*.035, P(Color=col(cd['dark'], 120)))
            c.drawCircle(bx, by, w*.035, P(Color=col(cd['light'], 200)))
        c.drawRect(skia.Rect(-w/2, -h*.3, w/2, 0), P(Shader=lin(0, -h*.3, 0, 0, [col('#000000', 0), col('#000000', 70)])))
        c.restore()
        c.drawOval(skia.Rect(-w*.32, -h*.95, -w*.02, -h*.55), P(Color=col('#ffffff', 70), MaskFilter=blur(14)))
        c.drawRRect(skia.RRect.MakeRectXY(skia.Rect(-14, -h-26, 14, -h+6), 10, 10), P(Color=col('#5d4037')))
        fy = -h*.7; es = w*.14
    elif kind == 'tom':
        cy = -h/2; R = h/2
        c.drawOval(skia.Rect(-w/2, -h, w/2, 0), P(Shader=rad(-w*.15, cy-R*.35, R*1.35, [light, base, dark], [0, .45, 1])))
        for k in (-.5, -.2, .2, .5):
            pth = skia.Path(); pth.moveTo(k*w*.3, -h+8); pth.quadTo(k*w*.8, cy, k*w*.3, -10); c.drawPath(pth, stroke(cd['dark'], 3, 70))
        c.drawOval(skia.Rect(-w*.3, -h*.9, -w*.02, -h*.62), P(Color=col('#ffffff', 110), MaskFilter=blur(12)))
        for k in range(5):
            a = math.radians(-90+k*72); pth = skia.Path(); pth.moveTo(0, -h+4)
            pth.quadTo(math.cos(a-.4)*50, -h+4+math.sin(a-.4)*24, math.cos(a)*70, -h+4+math.sin(a)*30)
            pth.quadTo(math.cos(a+.4)*40, -h+4+math.sin(a+.4)*20, 0, -h+4); c.drawPath(pth, P(Color=col('#2e7d32')))
        c.drawRect(skia.Rect(-6, -h-30, 6, -h+2), P(Color=col('#33691e')))
        fy = -h*.55; es = w*.11
    else:
        pth = skia.Path(); pth.moveTo(-w*.18, -h*.88)
        pth.cubicTo(-w*.25, -h*.55, -w*.62, -h*.35, -w*.5, -h*.12); pth.cubicTo(-w*.4, 4, w*.4, 4, w*.5, -h*.12)
        pth.cubicTo(w*.62, -h*.35, w*.25, -h*.55, w*.18, -h*.88); pth.close()
        c.drawPath(pth, P(Shader=lin(-w/2, 0, w/2, 0, [dark, base, light, base, dark], [0, .25, .42, .7, 1])))
        c.drawOval(skia.Rect(-w*.32, -h*.55, -w*.08, -h*.2), P(Color=col('#ffffff', 60), MaskFilter=blur(16)))
        for k in range(5):
            a = math.radians(200+k*35); cp = skia.Path(); cp.moveTo(-w*.2, -h*.86); cp.lineTo(math.cos(a)*w*.32, -h*.86-math.sin(a)*-1*40+10); cp.lineTo(w*.2, -h*.86); cp.close()
            c.drawPath(cp, P(Color=col('#2e7d32')))
        c.drawRRect(skia.RRect.MakeRectXY(skia.Rect(-w*.24, -h*.93, w*.24, -h*.8), 30, 30), P(Color=col('#388e3c')))
        c.drawRect(skia.Rect(-8, -h-30, 8, -h*.9), P(Color=col('#33691e')))
        fy = -h*.6; es = w*.11
    look = st['look']; blink = 1 if (t*1000 % (3200+ph*400)) < 110 else 0
    eyes(c, 0, fy, es, look, blink, emo if st['rot'] == 0 else 'x', cd.get('lashes'), base)
    if cd.get('lashes') or emo == 'love':
        for sgn in (-1, 1): c.drawCircle(sgn*es*2.1, fy+es*1.9, es*.6, P(Color=col('#ff5c8a', 110 if emo == 'love' else 70), MaskFilter=blur(8)))
    my = fy+es*2.3
    if cd.get('mustache'):
        for sgn in (-1, 1):
            mp = skia.Path(); mp.moveTo(0, my-es*.35); mp.quadTo(sgn*es*1.2, my-es*.9, sgn*es*1.9, my-es*.1); mp.quadTo(sgn*es*1.0, my-es*.3, 0, my-es*.1); c.drawPath(mp, P(Color=col('#2b1b12')))
    mouth(c, 0, my, es*.9, talk, emo if st['rot'] == 0 else 'x')
    if cd.get('cap'):
        top = -h
        c.drawArc(skia.Rect(-w*.48, top-18, w*.48, top+w*.6), 180, 180, True, P(Color=col('#e53935')))
        c.drawRRect(skia.RRect.MakeRectXY(skia.Rect(w*.1, top+w*.2-12, w*.72, top+w*.2+8), 10, 10), P(Color=col('#c62828')))
    if cd.get('flower'):
        fx, fyy = w*.32, -h*.92
        for k in range(5): a = k*72*math.pi/180; c.drawCircle(fx+math.cos(a)*18, fyy+math.sin(a)*18, 15, P(Color=col('#ff80ab')))
        c.drawCircle(fx, fyy, 11, P(Color=col('#ffd54f')))
    if cd.get('bow'):
        bx, byy = w*.22, -h*.9
        for sgn in (-1, 1):
            bp = skia.Path(); bp.moveTo(bx, byy); bp.lineTo(bx+sgn*44, byy-26); bp.lineTo(bx+sgn*44, byy+26); bp.close(); c.drawPath(bp, P(Color=col('#ff4fa0')))
        c.drawCircle(bx, byy, 12, P(Color=col('#d81b77')))
    if cd.get('shades'):
        c.drawRRect(skia.RRect.MakeRectXY(skia.Rect(-es*2.3, fy-es*3.4, es*2.3, fy-es*2.4), 14, 14), P(Color=col('#111111')))
        c.drawRect(skia.Rect(-es*1.9, fy-es*3.3, -es*.5, fy-es*3.05), P(Color=col('#ffffff', 90)))
    c.restore()

# ---------------- scene state ----------------
def hearts_draw(c, x0, y0, t0, t):
    dt = t-t0
    if dt < 0 or dt > 3.2: return
    rnd = random.Random(int(t0*100))
    for i in range(14):
        st = rnd.uniform(0, 1.2); d = dt-st
        if d < 0 or d > 2: continue
        x = x0+rnd.uniform(-160, 160)+math.sin(d*4+i)*20; y = y0-d*260; s = rnd.uniform(16, 34)*(1-d/2*.3); a = int(255*min(1, (2-d)))
        hp = skia.Path(); hp.moveTo(x, y+s); hp.cubicTo(x-s*2, y-s*.2, x-s*.9, y-s*1.6, x, y-s*.5); hp.cubicTo(x+s*.9, y-s*1.6, x+s*2, y-s*.2, x, y+s)
        c.drawPath(hp, P(Color=col('#ff3d6e', a)))

def scene_frame(c, item, t, aud_events):
    sc = item['sc']; kind = sc['bg']; lines = item['lines']
    cur = None
    for ln in lines:
        if ln['t0'] <= t <= ln['t1']: cur = ln
    last = None
    for ln in lines:
        if ln['t0'] <= t: last = ln
    # positions & states
    pos = dict(sc['cast']); walk = {k: 0 for k in pos}; rot = {k: 0 for k in pos}
    for ln in lines:
        for a in ln['acts']:
            if a.startswith('enter:'):
                _, k, tx = a.split(':'); tx = float(tx); x0 = sc['cast'][k]
                p = ease((t-ln['t0']+.2)/1.3); pos[k] = x0+(tx-x0)*p
                if 0 < p < 1: walk[k] = 1
    fainted = False; fkey = None
    for ln in lines:
        if 'faint_end' in ln['acts'] and t >= ln['t1']: fainted = ln['t1']; fkey = ln['spk']
        if 'getup' in ln['acts'] and fainted is not False and t >= ln['t0']: fainted = ('up', ln['t0'])
    # camera
    cz, cxp = 1.0, W/2
    if cur and cur['spk'] in pos and kind not in ('title', 'end'): cz, cxp = 1.12, pos[cur['spk']]
    for ln in lines:
        if any(a.startswith('zoom') for a in ln['acts']) and t >= ln['t0']:
            k = [a for a in ln['acts'] if a.startswith('zoom')][0].split(':')[1]; p = ease((t-ln['t0'])/.35); cz = 1.12+.75*p; cxp = pos[k]
    if fainted is not False and not isinstance(fainted, tuple): cz, cxp = 1.0, W/2
    cam = item.setdefault('cam', [cz, cxp])
    k_ = .12 if cz < 1.5 else .35
    cam[0] += (cz-cam[0])*k_; cam[1] += (cxp-cam[1])*k_
    if cam[0] > 1.0: cam[1] = max(W/2/cam[0], min(W-W/2/cam[0], cam[1]))
    c.save(); fy = GY-280
    c.translate(W/2, fy); c.scale(cam[0], cam[0]); c.translate(-cam[1], -fy)
    shake = 0
    bg(c, kind, t)
    if kind in ('title', 'end'):
        c.restore(); return
    order = sorted(pos.keys(), key=lambda k: CHARS[k]['h'])
    if fainted is not False and fkey in order: order.remove(fkey); order.insert(0, fkey)
    for key in order:
        x = pos[key]
        talk = 0; emo = 'happy'
        if cur and cur['spk'] == key:
            i = int((t-cur['t0'])*FPS); talk = float(cur['env'][min(i, len(cur['env'])-1)]); emo = cur['emo'] or 'happy'
        elif last and last['spk'] == key: emo = last['emo'] or 'happy'
        if key == sc.get('hide') and kind.startswith('night') and not (cur and cur['spk'] == key): emo = 'angry'
        tgt = cur['spk'] if cur and cur['spk'] in pos and cur['spk'] != key else None
        look = 0 if tgt is None else (1 if pos[tgt] > x else -1)
        r = 0
        if key == fkey and fainted is not False:
            if isinstance(fainted, tuple): r = 85*(1-ease((t-fainted[1])/.5))
            else: r = 85*ease((t-fainted)/.4)
        draw_char(c, key, x, dict(talk=talk, emo=emo, look=look, rot=r, walk=walk.get(key, 0)), t)
    for ln in lines:
        if 'hearts' in ln['acts']:
            spk = ln['spk']; others = [k for k in pos if k != spk]
            hx = (pos[spk]+pos[others[0]])/2 if others else pos[spk]
            hearts_draw(c, hx, GY-CHARS[spk]['h']-60, ln['t0']+.3, t)
    c.restore()
    night_overlay(c, kind)
    if kind.startswith('night') and sc.get('hide') in sc['cast']:  # foreground leaf hiding a watcher
        x = sc['cast'][sc['hide']]
        c.drawOval(skia.Rect(x-260, GY-200, x+170, GY+260), P(Color=col('#2f6b2a', 235), MaskFilter=blur(6)))

def overlay(c, item, t, ep_t):
    sc = item['sc']; lines = item['lines']
    if sc['bg'] in ('title', 'end'):
        a = min(1, t/.5)
        im = text_img(sc['title'], 130, FONT_TITLE, (255, 255, 255), 10, (12, 50, 15))
        c.drawImage(im, (W-im.width())/2, H*.33, skia.SamplingOptions(), P(Alphaf=a))
        im2 = text_img(sc['subtitle'], 64, FONT_TITLE, (255, 236, 150), 6, (12, 50, 15))
        c.drawImage(im2, (W-im2.width())/2, H*.33+230, skia.SamplingOptions(), P(Alphaf=a))
        if sc['bg'] == 'title':
            for i, (k, xx) in enumerate(EP.get('title_cast', [])):
                c.save(); c.translate(0, 300); draw_char(c, k, xx, dict(talk=0, emo='happy', look=0, rot=0, walk=0), t+i); c.restore()
        else:
            im3 = text_img(EP.get('end_cta', 'تابعونا'), 54, FONT_SUB, (255, 255, 255), 5)
            c.drawImage(im3, (W-im3.width())/2, H*.33+360, skia.SamplingOptions())
    else:
        hd = text_img(EP.get('header', ''), 40, FONT_TITLE, (255, 255, 255), 5, (20, 60, 25))
        c.drawImage(hd, (W-hd.width())/2, 170, skia.SamplingOptions())
    for ln in lines:
        if ln['t0']-.1 <= t <= ln['t1']+.25 and sc['bg'] not in ('title', 'end'):
            cd = CHARS[ln['spk']]
            nm = text_img(cd['name'], 44, FONT_SUB, (255, 230, 120), 6, (0, 0, 0))
            sb = text_img(ln['sub'], 58, FONT_SUB, (255, 255, 255), 7, (0, 0, 0), 900)
            y = 1360
            c.drawImage(nm, (W-nm.width())/2, y, skia.SamplingOptions())
            c.drawImage(sb, (W-sb.width())/2, y+62, skia.SamplingOptions())

def render_scene(idx, item, frames_only=None):
    n = int(round(item['dur']*FPS)); surf = skia.Surface(W, H); c = surf.getCanvas()
    if frames_only is not None:
        for f in frames_only:
            item.pop('cam', None)
            for ff in range(max(0, f-20), f+1):
                c.clear(col('#000000')); scene_frame(c, item, ff/FPS, None)
            overlay(c, item, f/FPS, 0)
            Image.fromarray(surf.makeImageSnapshot().toarray(colorType=skia.kRGBA_8888_ColorType)).convert('RGB').save(f'{OUT}/frame_{idx}_{f}.jpg', quality=85)
        return
    tmp = f'{OUT}/vid/s{idx}.tmp.mp4'
    vf = 'format=yuv420p'
    if idx > 0: vf = 'fade=t=in:st=0:d=0.25,' + vf
    pr = subprocess.Popen(['ffmpeg', '-y', '-v', 'error', '-f', 'rawvideo', '-pix_fmt', 'rgba', '-s', f'{W}x{H}', '-r', str(FPS), '-i', '-', '-vf', vf, '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '20', '-pix_fmt', 'yuv420p', tmp], stdin=subprocess.PIPE)
    for f in range(n):
        t = f/FPS; c.clear(col('#000000')); scene_frame(c, item, t, None); overlay(c, item, t, 0)
        pr.stdin.write(surf.makeImageSnapshot().toarray(colorType=skia.kRGBA_8888_ColorType).tobytes())
    pr.stdin.close(); assert pr.wait() == 0
    os.replace(tmp, f'{OUT}/vid/s{idx}.mp4')

def build_audio():
    total = sum(i['dur'] for i in TL); mix = np.zeros(int(total*SR)+SR); voc = np.zeros_like(mix); mus = np.zeros_like(mix)
    off = 0; segs = []
    for item in TL:
        mood = 'night' if item['sc']['bg'].startswith('night') else 'happy'
        segs.append((off, item['dur'], mood))
        for ln in item['lines']:
            i = int((off+ln['t0'])*SR); a = ln['audio']; voc[i:i+len(a)] += a
            for ac in ln['acts']:
                s = None; st = ln['t0']
                if ac == 'faint_end': s = sfx('boing'); st = ln['t1']
                elif ac == 'hearts': s = sfx('pop'); st = ln['t0']+.3
                elif ac == 'stinger': s = sfx('stinger'); st = ln['t1']-.2
                elif ac.startswith('enter'): s = sfx('whoosh')
                if s is not None:
                    j = int((off+st)*SR); mix[j:j+len(s)] += s[:len(mix)-j]
        off += item['dur']
    for (o, d, mood) in segs:
        m = music(d, mood); fade = np.minimum(1, np.minimum(np.arange(len(m))/(SR*.3), (len(m)-np.arange(len(m)))/(SR*.3)))
        j = int(o*SR); mus[j:j+len(m)] += m*fade*.38
    # duck the music under speech so every word is clear
    hop = SR//100; env = np.abs(voc[:len(voc)//hop*hop]).reshape(-1, hop).max(1) > .02
    env = np.convolve(env.astype(float), np.ones(30)/30, 'same'); env = np.clip(env*3, 0, 1)
    duck = np.repeat(1-.88*env, hop); duck = np.pad(duck, (0, len(mus)-len(duck)), constant_values=1)
    mix = mix + voc + mus*duck
    mix = mix[:int(total*SR)]; mix = mix/max(1, np.abs(mix).max()/.95)
    with wave.open(f'{OUT}/aud/mix.wav', 'wb') as w:
        w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR); w.writeframes((mix*32767).astype(np.int16).tobytes())
    return total

if __name__ == '__main__':
    sys.argv = [sys.argv[0]] + sys.argv[2:]
    mode = sys.argv[1] if len(sys.argv) > 1 else 'all'
    print('durations', [round(i['dur'], 2) for i in TL], 'total', round(sum(i['dur'] for i in TL), 1))
    if mode == 'test':
        picks = {0: [60], 1: [int((TL[1]['lines'][3]['t0']+1)*FPS), int((TL[1]['lines'][5]['t0']+.6)*FPS)], 3: [int((TL[3]['lines'][0]['t0']+1.6)*FPS)], 4: [int((TL[4]['lines'][3]['t1'])*FPS)]}
        for i, fr in picks.items(): render_scene(i, TL[i], fr)
    else:
        for i, item in enumerate(TL):
            if not os.path.exists(f'{OUT}/vid/s{i}.mp4') or mode == 'force': render_scene(i, item); print('scene', i, 'done', flush=True)
        build_audio()
        with open(f'{OUT}/vid/list.txt', 'w') as f:
            for i in range(len(TL)): f.write(f"file 's{i}.mp4'\n")
        subprocess.run(['ffmpeg', '-y', '-v', 'error', '-f', 'concat', '-safe', '0', '-i', f'{OUT}/vid/list.txt', '-c', 'copy', f'{OUT}/vid/video.mp4'], check=True)
        subprocess.run(['ffmpeg', '-y', '-v', 'error', '-i', f'{OUT}/vid/video.mp4', '-i', f'{OUT}/aud/mix.wav', '-map', '0:v', '-map', '1:a', '-c:v', 'copy', '-c:a', 'aac', '-b:a', '160k', '-shortest', '-movflags', '+faststart', f"{OUT}/{EP['slug']}.mp4"], check=True)
        print('DONE')
