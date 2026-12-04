"""Make the neural-voice request for one episode (Microsoft neural Arabic voices through edge-tts, run on Baraa's PC).
usage: python3 voices_request.py <episode dir> <prefix> > request.json
Each spoken line i becomes {"id": "<prefix><i>", "voice", "rate", "pitch", "text"}; engine/build.py then reads
VOICE_DIR/<prefix><i>.mp3. A character may set its own "edge": {"voice", "rate", "pitch"} in episode.json."""
import json, re, sys

ep = json.load(open(sys.argv[1] + "/episode.json", encoding="utf-8"))
prefix = sys.argv[2]
chars = ep["chars"]

MALE = [("ar-AE-HamdanNeural", "-4%", "-4Hz"), ("ar-SA-HamedNeural", "-2%", "-10Hz"), ("ar-KW-FahedNeural", "+0%", "+0Hz"),
        ("ar-QA-MoazNeural", "+2%", "+2Hz"), ("ar-OM-AbdullahNeural", "-2%", "-6Hz"), ("ar-BH-AliNeural", "+0%", "+0Hz")]
FEMALE = [("ar-AE-FatimaNeural", "+0%", "+0Hz"), ("ar-SA-ZariyahNeural", "+2%", "+4Hz"), ("ar-KW-NouraNeural", "+0%", "+0Hz"),
          ("ar-QA-AmalNeural", "+0%", "+2Hz"), ("ar-OM-AyshaNeural", "+0%", "+0Hz"), ("ar-BH-LailaNeural", "+0%", "+0Hz")]
NARRATOR = ("ar-SA-HamedNeural", "-6%", "-14Hz")

voice_of, m, f = {}, 0, 0
for key, c in chars.items():
    if c.get("edge"):
        e = c["edge"]; voice_of[key] = (e["voice"], e.get("rate", "+0%"), e.get("pitch", "+0Hz")); continue
    if key == "nar" or not c.get("kind"):
        voice_of[key] = NARRATOR; continue
    female = c.get("voice") == "mb-ar2" or float(c.get("pitch", 1)) >= 1.25
    if female:
        v, r, p = FEMALE[f % len(FEMALE)]; f += 1
        if float(c.get("pitch", 1)) >= 1.5:  # child / very high: a touch faster and higher
            r, p = "+8%", "+18Hz"
    else:
        v, r, p = MALE[m % len(MALE)]; m += 1
        if float(c.get("pitch", 1)) <= .86:  # deep / old
            p = "-12Hz"
    voice_of[key] = (v, r, p)


def clean(t):
    t = re.sub(r"[ؐ-ًؚ-ٰٟۖ-ۭ]", "", t)  # read the dialect line without forced formal tashkeel
    t = re.sub(r"[\U0001F000-\U0001FFFF☀-➿]", "", t)
    return re.sub(r"\s+", " ", t).strip()


out, i = [], 0
for sc in ep["scenes"]:
    for (spk, sub, tx, emo, acts) in sc["lines"]:
        v, r, p = voice_of[spk]
        out.append({"id": f"{prefix}{i}", "voice": v, "rate": r, "pitch": p, "text": clean(sub or tx)})
        i += 1
print(json.dumps(out, ensure_ascii=False, indent=0))
