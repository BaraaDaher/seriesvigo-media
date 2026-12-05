import os, json, base64, subprocess, urllib.request, urllib.error, sys, time
KEY = [l.split('=', 1)[1].strip() for l in open('.env') if l.startswith('GEMINI_API_KEY=')][0]
MODEL = __import__('os').environ.get('TTS_MODEL','gemini-3.8-flash-tts')
LINES = json.load(open('lines.json'))
info = json.load(open('out/vo/info.json')) if os.path.exists('out/vo/info.json') else {}
only = sys.argv[1:]
for lid, who, voice, style, text in LINES:
    if only and lid not in only: continue
    if not only and lid in info: continue
    prompt = f"### DIRECTOR'S NOTES (do not read aloud)\n{style}.\n\n### TRANSCRIPT (read only this, in Arabic)\n{text}"
    body = {'contents': [{'parts': [{'text': prompt}]}], 'generationConfig': {'responseModalities': ['AUDIO'], 'speechConfig': {'voiceConfig': {'prebuiltVoiceConfig': {'voiceName': voice}}}}}
    req = urllib.request.Request(f'https://generativelanguage.googleapis.com/v1beta/models/{MODEL}:generateContent', data=json.dumps(body).encode(), headers={'x-goog-api-key': KEY, 'content-type': 'application/json'})
    for attempt in range(10):
        try: d = json.load(urllib.request.urlopen(req, timeout=120)); break
        except urllib.error.HTTPError as e:
            if e.code in (429, 500, 503): print('retry', lid, e.code, flush=True); time.sleep(15 * (attempt + 1)); continue
            raise
    raw = base64.b64decode([p for p in d['candidates'][0]['content']['parts'] if 'inlineData' in p][0]['inlineData']['data'])
    src = f'out/vo/{lid}.src'; open(src, 'wb').write(raw)
    pre = [] if raw[:4] == b'RIFF' else ['-f', 's16le', '-ar', '24000', '-ac', '1']
    af = 'silenceremove=start_periods=1:start_threshold=-45dB,areverse,silenceremove=start_periods=1:start_threshold=-45dB,areverse'
    subprocess.run(['ffmpeg', '-loglevel', 'error', '-y'] + pre + ['-i', src, '-af', af, '-ar', '48000', '-ac', '1', f'out/vo/{lid}.wav'], check=True)
    dur = float(subprocess.run(['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', f'out/vo/{lid}.wav'], capture_output=True, text=True).stdout)
    info[lid] = {'who': who, 'dur': round(dur, 2), 'text': text}
    json.dump(info, open('out/vo/info.json', 'w'), ensure_ascii=False, indent=1)
    print(lid, who, round(dur, 2), flush=True); time.sleep(5)
