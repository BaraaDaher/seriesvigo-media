import { build } from 'esbuild';
import fs from 'fs';
const withAudio = process.argv[2] === 'final';
const r = await build({ entryPoints: ['main.js'], bundle: true, minify: true, format: 'iife', write: false, loader: { '.json': 'json' } });
const js = r.outputFiles[0].text;
const font = fs.readFileSync('node_modules/@fontsource/cairo/files/cairo-arabic-900-normal.woff2').toString('base64');
const audio = withAudio ? `<audio id="snd" preload="auto" src="data:audio/mpeg;base64,${fs.readFileSync('out/audio.mp3').toString('base64')}"></audio>` : '';
const html = `<!DOCTYPE html><html lang="ar" dir="rtl"><head><meta charset="utf-8"><title>عائلة الطماطم</title>
<style>
@font-face{font-family:Cairo;font-weight:900;src:url(data:font/woff2;base64,${font}) format('woff2');}
html,body{margin:0;height:100%;background:#1b1720;overflow:hidden}
#stage{position:relative;width:1920px;height:1080px;transform-origin:0 0}
#c{width:1920px;height:1080px;display:block}
#title{position:absolute;left:50%;top:150px;transform:translate(-50%,0);font-family:Cairo;font-weight:900;font-size:132px;color:#fffaf0;
 text-shadow:0 6px 18px rgba(80,40,20,.45),0 2px 0 rgba(60,30,20,.35);white-space:nowrap;direction:rtl;opacity:0;pointer-events:none}
#hint{position:absolute;inset:0;display:${withAudio ? 'flex' : 'none'};align-items:flex-end;justify-content:center;padding-bottom:60px;font-family:Cairo;font-weight:900;font-size:44px;color:#fff;text-shadow:0 2px 10px #0008;pointer-events:none}
</style></head><body><div id="stage"><canvas id="c" width="1920" height="1080"></canvas><div id="title"></div><div id="hint">▶ اضغط أو مفتاح المسافة للتشغيل</div></div>${audio}
<script>
function fit(){const s=document.getElementById('stage');if(!window.__render){const k=Math.min(innerWidth/1920,innerHeight/1080);s.style.transform='scale('+k+')';s.style.marginLeft=((innerWidth-1920*k)/2)+'px';s.style.marginTop=((innerHeight-1080*k)/2)+'px';}}
window.__render=location.hash==='#render';addEventListener('resize',fit);fit();
</script>
<script>${js}</script></body></html>`;
fs.mkdirSync('out', { recursive: true });
fs.writeFileSync(withAudio ? 'out/tomato_family.html' : 'out/render.html', html);
console.log('ok', (html.length / 1e6).toFixed(2), 'MB');
