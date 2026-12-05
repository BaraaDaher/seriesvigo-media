import { build } from 'esbuild';
import fs from 'fs';
const withAudio = process.argv[2] === 'final';
const EP = JSON.parse(fs.readFileSync('ep.json', 'utf8'));
const r = await build({ entryPoints: ['main.js'], bundle: true, minify: true, format: 'iife', write: false, loader: { '.json': 'json' } });
const font = fs.readFileSync('node_modules/@fontsource/cairo/files/cairo-arabic-900-normal.woff2').toString('base64');
const audio = withAudio ? `<audio id="snd" preload="auto" src="data:audio/mpeg;base64,${fs.readFileSync('out/audio.mp3').toString('base64')}"></audio>` : '';
const html = `<!DOCTYPE html><html lang="ar" dir="rtl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>حرب الخضار والفواكه – الحلقة ١</title>
<style>
@font-face{font-family:Cairo;font-weight:900;src:url(data:font/woff2;base64,${font}) format('woff2');}
html,body{margin:0;height:100%;background:#120f16;overflow:hidden}
#stage{position:relative;width:1080px;height:1920px;transform-origin:0 0;font-family:Cairo;font-weight:900;direction:rtl}
#c{width:1080px;height:1920px;display:block}
.ov{position:absolute;left:0;right:0;text-align:center;pointer-events:none;opacity:0}
#tcard{top:520px}
#tcard .t1{font-size:118px;line-height:1.15;color:#fff6e6;text-shadow:0 8px 24px rgba(70,20,10,.55),0 3px 0 #7a2b16}
#tcard .t2{margin-top:26px;display:inline-block;font-size:52px;color:#2a2230;background:#ffd23f;border-radius:40px;padding:6px 40px}
#header{top:70px;opacity:0;transition:none}
#header span{display:inline-block;font-size:38px;color:#fff;background:rgba(30,20,30,.55);border-radius:30px;padding:6px 30px}
#sub{bottom:300px;padding:0 60px;font-size:60px;line-height:1.35;color:#fff;text-shadow:0 0 8px #000,0 4px 0 #000,0 -2px 0 #000,3px 0 0 #000,-3px 0 0 #000}
#teaser{top:0;bottom:0;display:flex;flex-direction:column;justify-content:center;gap:40px}
#teaser .a{font-size:56px;color:#ffd23f}
#teaser .b{font-size:96px;color:#fff;line-height:1.25;padding:0 60px}
#teaser .c{font-size:44px;color:#c9b8d8}
#hint{position:absolute;inset:0;display:${withAudio ? 'flex' : 'none'};align-items:flex-end;justify-content:center;padding-bottom:120px;font-size:50px;color:#fff;text-shadow:0 2px 10px #000a;pointer-events:none}
</style></head><body><div id="stage"><canvas id="c" width="1080" height="1920"></canvas>
<div id="tcard" class="ov"><div class="t1">حرب الخضار<br>والفواكه</div><div class="t2">الحلقة ١ · السهم البرتقالي</div></div>
<div id="header" class="ov"><span>${EP.header}</span></div>
<div id="sub" class="ov"></div>
<div id="teaser" class="ov"><div class="a">في الحلقة القادمة…</div><div class="b">الطماطم… خضار<br>ولا فاكهة؟</div><div class="c">تابعونا 👇</div></div>
<div id="hint">▶ اضغط للتشغيل</div></div>${audio}
<script>function fit(){const s=document.getElementById('stage');if(location.hash==='#render')return;const k=Math.min(innerWidth/1080,innerHeight/1920);s.style.transform='scale('+k+')';s.style.marginLeft=((innerWidth-1080*k)/2)+'px';}addEventListener('resize',fit);fit();</script>
<script>${r.outputFiles[0].text}</script></body></html>`;
fs.mkdirSync('out', { recursive: true });
fs.writeFileSync(withAudio ? 'out/harb_ep1.html' : 'out/render.html', html);
console.log('ok', (html.length / 1e6).toFixed(2), 'MB');
