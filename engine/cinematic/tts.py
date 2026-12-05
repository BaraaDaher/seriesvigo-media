import os, json, base64, subprocess, urllib.request, urllib.error, sys
KEY = [l.split('=', 1)[1].strip() for l in open('.env') if l.startswith('GEMINI_API_KEY=')][0]
MODEL = 'gemini-3.8-flash-tts'
LINES = [
    ('l1', 'baby', 'Leda', 'Say this as a sad little girl, about to cry, in Gulf Arabic dialect', 'ليش أنا خضرا؟ كلكم حُمر إلا أنا!'),
    ('l2', 'mom', 'Sulafat', 'Say this as a warm, gentle, loving mother comforting her child, in Gulf Arabic dialect', 'صبراً يا حبيبتي… كل شي بوقته.'),
    ('l3', 'baby', 'Leda', 'Say this as an excited little girl who just had an idea, in Gulf Arabic dialect', 'الشمس! يمكن هي السر!'),
    ('l4', 'baby', 'Leda', 'Say this as an overjoyed little girl shouting happily, in Gulf Arabic dialect', 'شوفوا! صرت حمرا!'),
    ('l5', 'dad', 'Charon', 'Say this as a proud, deep-voiced, funny father, in Gulf Arabic dialect', 'هذي بنتي!'),
    ('l6', 'mom', 'Sulafat', 'Say this as a mother laughing and teasing her husband, in Gulf Arabic dialect', 'وانت ليش صرت أحمر أكثر منها؟'),
    ('l7', 'dad', 'Charon', 'Say this as an embarrassed, shy father with a nervous laugh, in Gulf Arabic dialect', 'من الفرحة… من الفرحة!'),
]
os.makedirs('out/vo', exist_ok=True)
info = {}
for lid, who, voice, style, text in LINES:
    if len(sys.argv) > 1 and lid not in sys.argv[1:]: continue
    prompt = f"### DIRECTOR'S NOTES (do not read aloud)\n{style}.\n\n### TRANSCRIPT (read only this, in Arabic)\n{text}"
    body = {'contents': [{'parts': [{'text': prompt}]}],
            'generationConfig': {'responseModalities': ['AUDIO'], 'speechConfig': {'voiceConfig': {'prebuiltVoiceConfig': {'voiceName': voice}}}}}
    req = urllib.request.Request(f'https://generativelanguage.googleapis.com/v1beta/models/{MODEL}:generateContent',
                                 data=json.dumps(body).encode(), headers={'x-goog-api-key': KEY, 'content-type': 'application/json'})
    import time
    for attempt in range(8):
        try:
            d = json.load(urllib.request.urlopen(req, timeout=120)); break
        except urllib.error.HTTPError as e:
            if e.code in (429, 500, 503): print('retry', lid, e.code); time.sleep(15 * (attempt + 1)); continue
            raise
    time.sleep(6)
    part = [p for p in d['candidates'][0]['content']['parts'] if 'inlineData' in p][0]['inlineData']
    raw = base64.b64decode(part['data']); mime = part['mimeType']
    is_wav = raw[:4] == b'RIFF'
    rate = 24000
    if 'rate=' in mime: rate = int(mime.split('rate=')[1].split(';')[0])
    open(f'out/vo/{lid}.pcm', 'wb').write(raw)
    # to 48k mono wav, trim silence at both ends
    subprocess.run(['ffmpeg', '-loglevel', 'error', '-y'] + ([] if is_wav else ['-f', 's16le', '-ar', str(rate), '-ac', '1']) + ['-i', f'out/vo/{lid}.pcm',
                    '-af', 'silenceremove=start_periods=1:start_threshold=-45dB,areverse,silenceremove=start_periods=1:start_threshold=-45dB,areverse',
                    '-ar', '48000', f'out/vo/{lid}.wav'], check=True)
    dur = float(subprocess.run(['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', f'out/vo/{lid}.wav'], capture_output=True, text=True).stdout)
    info[lid] = {'who': who, 'dur': round(dur, 2), 'text': text}
    print(lid, who, round(dur, 2), mime)
json.dump(info, open('out/vo/info.json', 'w'), ensure_ascii=False, indent=1)
