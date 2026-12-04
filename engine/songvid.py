"""Turn a Gemini song (mp4 with cover art + timed lyric subtitles) into an animated vertical TikTok/Shorts video:
moving blurred background, drifting light orbs, a spinning vinyl-style cover, an audio-reactive gold waveform,
and lyric lines that fade in on time.
usage: python3 songvid.py <song.mp4> <out.mp4> "<title>" ["<credits line>"]"""
import math, os, random, re, subprocess, sys, tempfile
from PIL import Image, ImageDraw, ImageFilter, ImageFont

src, out, title = sys.argv[1], sys.argv[2], sys.argv[3]
credits = sys.argv[4] if len(sys.argv) > 4 else "كلمات جاسم  ـ  ألحان سلطان  ـ  إنتاج دانة"
W, H = 1080, 1920
tmp = tempfile.mkdtemp()
F = "/usr/share/fonts/truetype/noto/"
def font(n, s): return ImageFont.truetype(F + n, s, layout_engine=ImageFont.Layout.RAQM)
fTitle, fLine, fNext, fSmall = font("NotoKufiArabic-Bold.ttf", 62), font("NotoNaskhArabic-Bold.ttf", 64), font("NotoNaskhArabic-Regular.ttf", 44), font("NotoNaskhArabic-Regular.ttf", 32)
fLatin = ImageFont.truetype("/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf", 30)
GOLD = (240, 200, 120)

dur = float(subprocess.run(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", src], capture_output=True, text=True).stdout)
# timed lyric lines from the subtitle track ("[16.0:] text")
lines = {}
srt = os.path.join(tmp, "s.srt")
if subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", src, "-map", "0:s:0", srt]).returncode == 0:
    raw = open(srt, encoding="utf-8").read()
    for t, txt in re.findall(r"\[(\d+(?:\.\d+)?):\]\s*([^\[\n♪]+)", raw):  # older Gemini format "[16.0:] text"
        lines.setdefault(float(t), txt.strip())
    if not lines:  # standard SRT with a rolling window: the newest line is the last one of each cue
        prev = []
        for a, b, body in re.findall(r"(\d+:\d+:\d+,\d+) --> (\d+:\d+:\d+,\d+)[^\n]*\n(.*?)(?:\n\n|\Z)", raw, re.S):
            sec = lambda x: (lambda h, m_, r: int(h) * 3600 + int(m_) * 60 + float(r.replace(",", ".")))(*x.split(":"))
            cur = [x.strip(" ♪\u266a\t") for x in body.strip().split("\n") if x.strip(" ♪\u266a\t")]
            new = [x for x in cur if x not in prev]
            t0, t1 = sec(a), sec(b)
            for j, x in enumerate(new):  # several new lines in one cue: share its time
                lines[round(t0 + (t1 - t0) * j / len(new), 2)] = x
            prev = cur
times = sorted(lines)

cover = os.path.join(tmp, "c.jpg")
subprocess.run(["ffmpeg", "-v", "error", "-y", "-ss", "3", "-i", src, "-frames:v", "1", cover], check=True)
cv = Image.open(cover).convert("RGB")

# 1) background: blurred cover, bigger than the frame so it can drift
BW, BH = int(W * 1.3), int(H * 1.3)
bg = cv.resize((BH, BH)).crop(((BH - BW) // 2, 0, (BH - BW) // 2 + BW, BH)).filter(ImageFilter.GaussianBlur(45))
bg = Image.blend(bg, Image.new("RGB", (BW, BH), (10, 6, 16)), .5)
bg.save(os.path.join(tmp, "bg.jpg"), quality=92)

# 2) light orbs (2W wide, scrolls sideways)
random.seed(7)
orbs = Image.new("RGBA", (W * 2, H), (0, 0, 0, 0))
for _ in range(26):
    r = random.randint(14, 70); x = random.randint(0, W - 1); y = random.randint(0, H - 1)
    blob = Image.new("RGBA", (r * 4, r * 4), (0, 0, 0, 0))
    ImageDraw.Draw(blob).ellipse([r, r, r * 3, r * 3], fill=GOLD + (random.randint(40, 110),))
    blob = blob.filter(ImageFilter.GaussianBlur(r * .6))
    for dx in (0, W):  # duplicate so the scroll loops seamlessly
        orbs.alpha_composite(blob, (x + dx - 2 * r, y - 2 * r))
orbs.save(os.path.join(tmp, "orbs.png"))

# 3) vinyl-style disc: cover in a circle with a gold ring and centre hole
D = 720
disc = Image.new("RGBA", (D, D), (0, 0, 0, 0))
dd = ImageDraw.Draw(disc)
dd.ellipse([0, 0, D - 1, D - 1], fill=(18, 14, 22, 255))
for k in range(8, 40, 6):
    dd.ellipse([k, k, D - 1 - k, D - 1 - k], outline=(60, 50, 70, 255), width=2)
art = cv.resize((D - 120, D - 120))
m = Image.new("L", art.size, 0); ImageDraw.Draw(m).ellipse([0, 0, art.size[0] - 1, art.size[1] - 1], fill=255)
disc.paste(art, (60, 60), m)
dd.ellipse([2, 2, D - 3, D - 3], outline=GOLD + (255,), width=6)
dd.ellipse([D / 2 - 26, D / 2 - 26, D / 2 + 26, D / 2 + 26], fill=(18, 14, 22, 255), outline=GOLD + (255,), width=4)
disc.save(os.path.join(tmp, "disc.png"))
glow = Image.new("RGBA", (D + 160, D + 160), (0, 0, 0, 0))
ImageDraw.Draw(glow).ellipse([60, 60, D + 100, D + 100], fill=(0, 0, 0, 170))
glow.filter(ImageFilter.GaussianBlur(35)).save(os.path.join(tmp, "shadow.png"))

def center(d, y, text, f, fill, w=W):
    tw = d.textlength(text, font=f); d.text(((w - tw) / 2, y), text, font=f, fill=fill)

# 4) fixed header/footer
hd = Image.new("RGBA", (W, H), (0, 0, 0, 0)); d = ImageDraw.Draw(hd)
center(d, 90, title, fTitle, (255, 236, 190))
center(d, 1780, credits, fSmall, (225, 215, 240))
center(d, 1835, "@seriesvigo", fLatin, (255, 120, 170))
hd.save(os.path.join(tmp, "hd.png"))

# 5) one transparent lyric card per line (current line + next line)
LY = 1330
cards = []
for i, t0 in enumerate(times):
    t1 = times[i + 1] if i + 1 < len(times) else dur
    if t1 - t0 < .05:
        continue
    im = Image.new("RGBA", (W, 300), (0, 0, 0, 0)); d = ImageDraw.Draw(im)
    d.rounded_rectangle([60, 10, W - 60, 280], 36, fill=(0, 0, 0, 95))
    center(d, 40, lines[t0], fLine, (255, 255, 255))
    if i + 1 < len(times):
        center(d, 165, lines[times[i + 1]], fNext, (205, 195, 225))
    p = os.path.join(tmp, f"l{i}.png"); im.save(p)
    cards.append((p, t0, t1))

# 6) compose with ffmpeg
inp = ["-loop", "1", "-framerate", "30", "-i", os.path.join(tmp, "bg.jpg"),
       "-loop", "1", "-framerate", "30", "-i", os.path.join(tmp, "orbs.png"),
       "-loop", "1", "-framerate", "30", "-i", os.path.join(tmp, "shadow.png"),
       "-loop", "1", "-framerate", "30", "-i", os.path.join(tmp, "disc.png"),
       "-loop", "1", "-framerate", "30", "-i", os.path.join(tmp, "hd.png"),
       "-i", src]
A = 5  # audio input index
for p, _, _ in cards:
    inp += ["-loop", "1", "-framerate", "30", "-i", p]
cx, cy = W // 2, 650
fg = [
    f"[0:v]crop={W}:{H}:x='(iw-{W})/2+(iw-{W})/2*0.8*sin(t/7)':y='(ih-{H})/2+(ih-{H})/2*0.8*cos(t/9)',setsar=1,format=rgba[bg]",
    f"[1:v]format=rgba,crop={W}:{H}:x='mod(t*18,{W})':y=0[orb]",
    f"[bg][orb]overlay=0:0[b1]",
    f"[b1][2:v]overlay={cx - (D + 160) // 2}:{cy - (D + 160) // 2 + 20}[b2]",
    f"[3:v]format=rgba,rotate='t*0.45':c=none:ow={D}:oh={D}[disc]",
    f"[b2][disc]overlay={cx - D // 2}:{cy - D // 2}[b3]",
    f"[{A}:a]aformat=channel_layouts=mono,showwaves=s=900x200:mode=cline:rate=30:colors=0xF0C878:scale=sqrt:draw=full,format=rgba,colorkey=black:0.15:0.1[wav]",
    f"[b3][wav]overlay=90:1085[b4]",
    f"[b4][4:v]overlay=0:0[v0]",
]
last = "v0"
for k, (p, t0, t1) in enumerate(cards):
    idx = A + 1 + k
    fg.append(f"[{idx}:v]format=rgba,fade=in:st={t0:.2f}:d=0.35:alpha=1[c{k}]")
    fg.append(f"[{last}][c{k}]overlay=0:{LY}:enable='between(t,{t0:.2f},{t1:.2f})'[v{k + 1}]")
    last = f"v{k + 1}"
fg.append(f"[{last}]format=yuv420p[vout]")
script = os.path.join(tmp, "fg.txt"); open(script, "w", encoding="utf-8").write(";\n".join(fg))
subprocess.run(["ffmpeg", "-v", "error", "-y", *inp, "-filter_complex_script", script,
                "-map", "[vout]", "-map", f"{A}:a", "-t", os.environ.get("SONGVID_T", f"{dur:.2f}"), "-r", "30",
                "-c:v", "libx264", "-preset", "veryfast", "-crf", "26", "-maxrate", "3M", "-bufsize", "6M", "-c:a", "aac", "-b:a", "192k",
                "-movflags", "+faststart", out], check=True)
print("DONE", out, round(dur, 1), "s,", len(times), "lyric lines (animated)")
