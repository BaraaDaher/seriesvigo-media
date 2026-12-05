import { build } from 'esbuild';
import fs from 'fs';
const withAudio = process.argv[2] === 'final';
const r = await build({ entryPoints: ['main.js'], bundle: true, minify: true, format: 'iife', write: false, loader: { '.json': 'json' } });
const js = r.outputFiles[0].text;
const font = fs.readFileSync('node_modules/@fontsource/cairo/files/cairo-arabic-900-normal.woff2').toString('base64');
const font7 = fs.readFileSync('node_modules/@fontsource/cairo/files/cairo-arabic-700-normal.woff2').toString('base64');
const audio = withAudio ? `<audio id="snd" preload="auto" src="data:audio/mpeg;base64,${fs.readFileSync('out/audio.mp3').toString('base64')}"></audio>` : '';
const html = `<!DOCTYPE html><html lang="ar" dir="rtl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>كبسة الشيف رزّوز</title>
<style>
@font-face{font-family:Cairo;font-weight:900;src:url(data:font/woff2;base64,${font}) format('woff2');}
@font-face{font-family:Cairo;font-weight:700;src:url(data:font/woff2;base64,${font7}) format('woff2');}
html,body{margin:0;height:100%;background:#1b1720;overflow:hidden}
#stage{position:relative;width:1920px;height:1080px;transform-origin:0 0;overflow:hidden}
#c{width:1920px;height:1080px;display:block}
#vig{position:absolute;inset:0;background:radial-gradient(ellipse at center,rgba(0,0,0,0) 55%,rgba(40,20,10,.38) 100%);pointer-events:none}
#grain{position:absolute;inset:0;width:1920px;height:1080px;pointer-events:none;mix-blend-mode:overlay}
#title{position:absolute;left:50%;top:110px;transform:translate(-50%,0);font-family:Cairo;font-weight:900;font-size:104px;color:#fffaf0;
 text-shadow:0 6px 22px rgba(80,40,20,.55),0 3px 0 rgba(120,50,20,.6);white-space:nowrap;direction:rtl;opacity:0;pointer-events:none}
#cap{position:absolute;left:50%;bottom:70px;transform:translateX(-50%);max-width:1600px;font-family:Cairo;font-weight:700;font-size:56px;line-height:1.35;color:#fff;text-align:center;
 background:rgba(42,34,48,.62);padding:10px 34px 16px;border-radius:22px;direction:rtl;opacity:0;pointer-events:none}
#step{position:absolute;right:70px;top:60px;font-family:Cairo;font-weight:900;font-size:54px;color:#2a2230;background:#ffd23f;padding:4px 30px 12px;border-radius:40px;
 box-shadow:0 6px 0 #c98f12,0 10px 24px rgba(0,0,0,.25);direction:rtl;opacity:0;transform-origin:center}
#fade{position:absolute;inset:0;background:#fff6e6;opacity:0;pointer-events:none}
#hint{position:absolute;inset:0;display:${withAudio ? 'flex' : 'none'};align-items:center;justify-content:center;font-family:Cairo;font-weight:900;font-size:60px;color:#fff;text-shadow:0 2px 14px #000a;background:rgba(0,0,0,.25);cursor:pointer}
</style></head><body><div id="stage"><canvas id="c" width="1920" height="1080"></canvas><div id="vig"></div><canvas id="grain" width="480" height="270"></canvas><div id="title"></div><div id="step"></div><div id="cap"></div><div id="fade"></div><div id="hint">▶ اضغط أو مفتاح المسافة للتشغيل</div></div>${audio}
<script>
function fit(){const s=document.getElementById('stage');if(!window.__render){const k=Math.min(innerWidth/1920,innerHeight/1080);s.style.transform='scale('+k+')';s.style.marginLeft=((innerWidth-1920*k)/2)+'px';s.style.marginTop=((innerHeight-1080*k)/2)+'px';}}
window.__render=location.hash==='#render';addEventListener('resize',fit);fit();
</script>
<script>${js}</script></body></html>`;
fs.mkdirSync('out', { recursive: true });
fs.writeFileSync(withAudio ? 'out/kabsa_cinematic.html' : 'out/render.html', html);
console.log('ok', (html.length / 1e6).toFixed(2), 'MB');
