"""Turn a Gemini song (mp4 with cover art + timed lyric subtitles) into a vertical TikTok video.
usage: python3 songvid.py <song.mp4> <out.mp4> "<title>" ["<credits line>"]"""
import os, re, subprocess, sys, tempfile
from PIL import Image, ImageDraw, ImageFilter, ImageFont

src, out, title = sys.argv[1], sys.argv[2], sys.argv[3]
credits = sys.argv[4] if len(sys.argv) > 4 else "كلمات جاسم  ـ  ألحان سلطان  ـ  إنتاج دانة"
W, H = 1080, 1920
tmp = tempfile.mkdtemp()
F = "/usr/share/fonts/truetype/noto/"
def font(n, s): return ImageFont.truetype(F + n, s, layout_engine=ImageFont.Layout.RAQM)
fTitle, fLine, fNext, fSmall = font("NotoKufiArabic-Bold.ttf", 64), font("NotoNaskhArabic-Bold.ttf", 66), font("NotoNaskhArabic-Regular.ttf", 46), font("NotoNaskhArabic-Regular.ttf", 32)
fLatin = ImageFont.truetype("/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf", 30)

dur = float(subprocess.run(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", src], capture_output=True, text=True).stdout)
# timed lyric lines from the subtitle track ("[16.0:] text")
lines = {}
srt = os.path.join(tmp, "s.srt")
if subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", src, "-map", "0:s:0", srt]).returncode == 0:
    for t, txt in re.findall(r"\[(\d+(?:\.\d+)?):\]\s*([^\[\n♪]+)", open(srt, encoding="utf-8").read()):
        lines.setdefault(float(t), txt.strip())
times = sorted(lines)
cover = os.path.join(tmp, "c.jpg")
subprocess.run(["ffmpeg", "-v", "error", "-y", "-ss", "3", "-i", src, "-frames:v", "1", cover], check=True)
cv = Image.open(cover).convert("RGB")
bg = cv.resize((H, H)).crop(((H - W) // 2, 0, (H - W) // 2 + W, H)).filter(ImageFilter.GaussianBlur(40))
bg = Image.blend(bg, Image.new("RGB", (W, H), (8, 6, 14)), .45)
art = cv.resize((860, 860))
mask = Image.new("L", art.size, 0); ImageDraw.Draw(mask).rounded_rectangle([0, 0, 860, 860], 48, fill=255)

def center(d, y, text, f, fill):
    w = d.textlength(text, font=f); d.text(((W - w) / 2, y), text, font=f, fill=fill)

def frame(cur, nxt, path):
    im = bg.copy(); d = ImageDraw.Draw(im)
    sh = Image.new("RGBA", (W, H), (0, 0, 0, 0)); ImageDraw.Draw(sh).rounded_rectangle([110, 230, 970, 1090], 48, fill=(0, 0, 0, 150))
    im.paste(Image.alpha_composite(im.convert("RGBA"), sh.filter(ImageFilter.GaussianBlur(30))).convert("RGB"))
    im.paste(art, (110, 210), mask); d = ImageDraw.Draw(im)
    center(d, 90, title, fTitle, (255, 236, 190))
    if cur:
        center(d, 1210, cur, fLine, (255, 255, 255))
    if nxt:
        center(d, 1330, nxt, fNext, (200, 190, 220))
    center(d, 1780, credits, fSmall, (220, 210, 235))
    center(d, 1835, "@seriesvigo", fLatin, (255, 120, 170))
    im.save(path, quality=92)

marks = [0.0] + times + [dur]
parts = []
for i in range(len(marks) - 1):
    t0, t1 = marks[i], marks[i + 1]
    if t1 - t0 < .05: continue
    cur = lines.get(t0, "") if i else ""
    nxt = lines.get(times[times.index(t0) + 1], "") if (t0 in lines and times.index(t0) + 1 < len(times)) else (lines[times[0]] if not i and times else "")
    p = os.path.join(tmp, f"f{i}.jpg"); frame(cur, nxt, p)
    parts.append((p, t1 - t0))
lst = os.path.join(tmp, "l.txt")
with open(lst, "w") as f:
    for p, d in parts: f.write(f"file '{p}'\nduration {d:.3f}\n")
    f.write(f"file '{parts[-1][0]}'\n")
subprocess.run(["ffmpeg", "-v", "error", "-y", "-f", "concat", "-safe", "0", "-i", lst, "-i", src, "-map", "0:v", "-map", "1:a",
                "-vf", "fps=30,format=yuv420p", "-c:v", "libx264", "-preset", "veryfast", "-crf", "20", "-c:a", "aac", "-b:a", "192k",
                "-shortest", "-movflags", "+faststart", out], check=True)
print("DONE", out, round(dur, 1), "s,", len(times), "lyric lines")
