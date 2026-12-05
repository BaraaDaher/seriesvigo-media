# كبسة الدجاج مع الشيف رزّوز — نسخة سينمائية ثلاثية الأبعاد (٣٠ ثانية)

- `kabsa_cinematic.mp4`: الفيديو (1920×1080، 24 إطار/ث، 30 ث).
- `kabsa_cinematic.html`: نفس المشهد بـ WebGL، يشتغل بالضغط أو مفتاح المسافة.
- `src/`: المصدر (three.js). الأصوات Microsoft neural من كمبيوتر براء (`kabsa3d_0..7`)، الموسيقى والمؤثرات من `audio.py`.

البناء: `npm i three@0.170.0 @fontsource/cairo@5.3.0 esbuild` ثم `node build.mjs && python3 audio.py && python3 render.py 4`، ثم ffmpeg للإطارات مع `out/audio.wav`، و`node build.mjs final` للصفحة.
