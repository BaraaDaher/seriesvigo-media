# Episode production guide (for the AI production team)

The office ("مكتب الفريق", artifact slug `a3035bdb-0e86-474d-9adc-eb3ca699304b`) queues a request; a production run writes the episode, renders it with `engine/build.py`, and publishes the MP4 here so the publishing desk (Omar) can schedule it on TikTok **after the owner approves**. Never publish to TikTok yourself.

## Run
```
bash engine/setup.sh
python3 engine/build.py episodes/<series>/ep<N> test   # writes a few frame_*.jpg: LOOK at them
python3 engine/build.py episodes/<series>/ep<N> all    # ~3–4 min, writes episodes/<series>/ep<N>/<slug>.mp4
```

## Clear voices (required)
The workspace cannot reach Microsoft's voice service, so voices are made on Baraa's PC (the office notifier runs `voices.py` with edge-tts):
1. `python3 -I engine/voices_request.py episodes/<series>/ep<N> <series>_<N>_ > request.json`
2. Commit it with `device_commit_files` (force) to `C:\Users\Examination Dep\Documents\GoldAI-PC\notify\voices\request.json`.
3. Poll `...\notify\voices\status.txt` (stage it) every ~20 s, up to 5 min, until it reads `DONE <n>` and is newer than your commit.
4. Stage every `...\notify\voices\out\<series>_<N>_<i>.mp3` (≤ 50 files per call), then render with
   `VOICE_DIR=/mnt/user-data/uploads/GoldAI-PC/notify/voices/out VOICE_PREFIX=<series>_<N>_ python3 -I engine/build.py ... all`.
Never publish an episode rendered with the robotic espeak fallback: if the PC is offline, stop and report it.

## episode.json
See `episodes/khiar/ep1/episode.json` as the reference. Top level:
- `slug` (ascii, e.g. `khiar_ep2`), `series`, `episode`, `header` (top banner, e.g. `عائلة الخيار · الحلقة ٢`), `end_cta`, `title_cast`: `[[charKey, x], ...]` (2–3 chars shown on the title card).
- `chars`: `{key: {name, kind, base, light, dark, h, w, voice, pitch, speed, ...accessories}}`
  - `kind`: `cuc` (capsule: cucumber, bottle, pencil, bread stick…), `tom` (round: tomato, orange, ball, egg…), `egg` (teardrop: eggplant, pear, onion…). Use `h`/`w` 280–520 / 140–300 (`tom`: h = w).
  - colours: hex `base`, lighter `light`, darker `dark`.
  - `voice`: `mb-ar1` (deep male) or `mb-ar2` (use pitch ≥1.3 for women/kids). `pitch` 0.8–1.6, `speed` 120–155.
  - accessories (true/false): `mustache`, `lashes`, `flower`, `cap`, `bow`, `shades`.
  - `nar` = narrator: `{name:'الراوي', kind:null, voice:'mb-ar1', pitch:1.0, speed:135}` — never in a cast.
- `scenes`: list of `{id, bg, cast:{key:x}, lines:[[speaker, subtitle, tts, emotion, actions]], hide?, title?, subtitle?}`
  - `bg`: `title` (first scene, needs `title`+`subtitle`), `fridge`, `drawer`, `night`, `end` (last scene, `title` e.g. `يتبع…`, `subtitle` = the cliff-hanger question).
  - `cast` x between 150 and 930; at most 3 characters per scene, spaced ≥ 230 apart. A character entering uses a start x of 1400 with action `enter:<key>:<x>`.
  - `subtitle`: what viewers read (≤ 90 chars, light Gulf dialect). `tts`: same line WITH full tashkeel so the voice pronounces it well.
  - `emotion`: `happy`, `love`, `shock`, `angry`, `sly` (or null for the narrator).
  - `actions`: `hearts`, `faint_end` (speaker faints after the line), `getup` (on a later line of the same scene, spoken by the fainted character), `enter:<key>:<x>`, `zoom:<key>` (dramatic push-in), `stinger` (dun-dun-dun; use on the cliff-hanger).
  - `hide`: in a `night` scene, a character key drawn half-hidden behind a leaf (spying).
- Length: 6–8 scenes, 24–32 lines, about 90–120 seconds. Family-friendly comedy; a series is a long season (up to 30 episodes): keep love, betrayal and births/surprises coming across the season, every episode continues the previous one's cliff-hanger and ends on a new hook.

Keep characters identical across episodes of a series (copy `chars` from the previous episode).

## Cinematic engine (made in Claude chat) — `engine/cinematic`
Storybook-style 3D (three.js / WebGL) with Gemini voices and lip-sync. Reference: `episodes/tamatem-cinematic/tomato_family_dialogue.mp4` (46 s).
- `timeline.json` = every cue (hops, shots, voice lines, titles) in one place; `main.js` = scene; `audio.py` = music + SFX + ducked voices; `tts.py` = Gemini TTS (needs `GEMINI_API_KEY` in a local `.env`, never committed; the workspace must allow `generativelanguage.googleapis.com`).
- Build: `npm i three@0.170.0 @fontsource/cairo esbuild && python3 tts.py && python3 audio.py && node build.mjs && python3 stills.py 3,10,20 && python3 render.py 2`, then ffmpeg frames + `out/audio.wav` → MP4.
- Series written for this engine: `episodes/harb-khodar/` (حرب الخضار والفواكه, 5 × 2 min).

## Hand-off to Omar (publishing desk)
Every finished video is committed here, then added to the office DB doc `media/videos` as `{title, url (raw.githubusercontent…/main/…), voice, posted:false}`. Omar prepares the TikTok post and sends it to Baraa for approval; nothing is published without that approval.
