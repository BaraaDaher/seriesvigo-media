import * as THREE from 'three';
import EP from './ep.json';
import LIPS from './lips.json';

const W = 1080, H = 1920;
const OUTLINE = 0x2a2230;
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const lerp = (a, b, k) => a + (b - a) * k;
const ease = k => { k = clamp(k); return k * k * (3 - 2 * k); };
const easeIO = k => { k = clamp(k); return k < .5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2; };
const prog = (t, a, b) => clamp((t - a) / (b - a));
function mulberry32(a) { return function () { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const V = (x, y, z) => new THREE.Vector3(x, y, z);

// ---------- renderer ----------
const canvas = document.getElementById('c');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, preserveDrawingBuffer: true });
renderer.setPixelRatio(1); renderer.setSize(W, H, false);
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
const scene = new THREE.Scene();
scene.fog = new THREE.Fog(0xf2c9a6, 26, 70);

const gradTex = new THREE.DataTexture(new Uint8Array([95, 175, 255]), 3, 1, THREE.RedFormat);
gradTex.minFilter = gradTex.magFilter = THREE.NearestFilter; gradTex.needsUpdate = true;
const toon = (c, extra = {}) => new THREE.MeshToonMaterial({ color: c, gradientMap: gradTex, ...extra });
const basic = c => new THREE.MeshBasicMaterial({ color: c });
const outlineMat = new THREE.MeshBasicMaterial({ color: OUTLINE, side: THREE.BackSide });
function addOutline(mesh, s = 1.045) { const o = new THREE.Mesh(mesh.geometry, outlineMat); o.scale.setScalar(s); mesh.add(o); return o; }
function mesh(geo, mat, parent, pos, opts = {}) { const m = new THREE.Mesh(geo, mat); if (pos) m.position.set(...pos); if (opts.shadow !== false) m.castShadow = true; m.receiveShadow = !!opts.receive; parent.add(m); if (opts.outline) addOutline(m, opts.outline); return m; }

// ---------- lights ----------
const sun = new THREE.DirectionalLight(0xffc995, 2.5);
sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, { left: -9, right: 9, top: 9, bottom: -9, near: 1, far: 50 });
sun.shadow.bias = -0.0008; sun.shadow.radius = 4;
scene.add(sun); scene.add(sun.target);
const hemi = new THREE.HemisphereLight(0xe8dcf0, 0xb5c98a, 1.3); scene.add(hemi);

// ---------- sky ----------
const skyU = { dusk: { value: 0 } };
const sky = new THREE.Mesh(new THREE.SphereGeometry(150, 32, 16), new THREE.ShaderMaterial({
  side: THREE.BackSide, depthWrite: false, fog: false, uniforms: skyU,
  vertexShader: `varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
  fragmentShader: `varying vec3 vP; uniform float dusk;
    vec3 s2l(vec3 c){ return pow(c, vec3(2.2)); }
    void main(){ float h = clamp(vP.y,0.,1.);
      vec3 top = s2l(mix(vec3(.43,.62,.85), vec3(.24,.25,.48), dusk)), mid = s2l(mix(vec3(.95,.78,.66), vec3(.78,.52,.6), dusk)), hor = s2l(mix(vec3(.98,.68,.45), vec3(.95,.5,.38), dusk));
      vec3 c = h < .15 ? mix(hor, mid, smoothstep(0.,.15,h)) : mix(mid, top, smoothstep(.15,.6,h));
      float sd = distance(normalize(vP), normalize(vec3(-.8,.12,-.6)));
      c += s2l(vec3(1.,.85,.55)) * smoothstep(.12,.0,sd) * (1.-dusk*.7);
      gl_FragColor = vec4(c,1.); }`
}));
scene.add(sky);

// ================= OUTDOOR WORLD (origin) =================
const world = new THREE.Group(); scene.add(world);
const ground = mesh(new THREE.PlaneGeometry(160, 160), toon(0x8cc65a), world, null, { shadow: false, receive: true }); ground.rotation.x = -Math.PI / 2;
const water = mesh(new THREE.PlaneGeometry(3.2, 160), toon(0x6fb7dc), world, [0, 0.015, 0], { shadow: false, receive: true }); water.rotation.x = -Math.PI / 2;
const waterLines = [];
for (let i = 0; i < 26; i++) { const l = mesh(new THREE.PlaneGeometry(0.06, 0.9), basic(0xd8f0fb), world, [-1.2 + (i % 5) * 0.6, 0.03, -40 + i * 3.2], { shadow: false }); l.rotation.x = -Math.PI / 2; waterLines.push({ l, z0: -40 + i * 3.2 }); }
[-1.65, 1.65].forEach(x => { const b = mesh(new THREE.BoxGeometry(0.18, 0.12, 160), toon(0xd9b98a), world, [x, 0.05, 0], { shadow: false, receive: true }); });
// bridge
const BR = { x: 2.3, z: 0.75, y: 0.14 };
const wood = toon(0xc98b4e), woodD = toon(0x8a5a3b);
for (let i = 0; i < 16; i++) mesh(new THREE.BoxGeometry(0.27, 0.06, BR.z * 2), i % 2 ? wood : toon(0xd29a5c), world, [-BR.x + 0.15 + i * 0.29, 0.11, 0], { receive: true });
[-1, 1].forEach(s => {
  mesh(new THREE.BoxGeometry(BR.x * 2, 0.06, 0.07), woodD, world, [0, 0.55, s * (BR.z - 0.03)]);
  for (let i = 0; i < 6; i++) mesh(new THREE.BoxGeometry(0.08, 0.5, 0.08), woodD, world, [-BR.x + 0.1 + i * 0.9, 0.33, s * (BR.z - 0.03)]);
});
function groundY(x, z) { return Math.abs(x) < BR.x && Math.abs(z) < BR.z && x > -50 && x < 50 ? BR.y : 0; }
// trees
function tree(x, z, s = 1, c = 0x5fa94a) {
  const g = new THREE.Group(); g.position.set(x, 0, z); g.scale.setScalar(s); world.add(g);
  const tr = mesh(new THREE.CylinderGeometry(0.25, 0.38, 3, 14), toon(0x8a5a3b), g, [0, 1.5, 0], { outline: 1.06 });
  [[0, 3.5, 0, 1.7], [1.1, 3.1, 0.3, 1.3], [-1.1, 3.2, -0.2, 1.3], [0.3, 4.4, -0.1, 1.2]].forEach(([a, b, cc, r]) => mesh(new THREE.SphereGeometry(r, 28, 18), toon(c), g, [a, b, cc]));
  return g;
}
tree(-5.2, -3.2); tree(4.9, -2.4, 0.95, 0x6cb44f); tree(-9, 2, 1.1); tree(9.5, 3.5, 1.2, 0x6cb44f); tree(-13, -6, 1.3); tree(15, -5, 1.3, 0x6cb44f);
// veg huts
function hut(x, z, c, s = 1) { const g = new THREE.Group(); g.position.set(x, 0, z); g.scale.setScalar(s); world.add(g); mesh(new THREE.CylinderGeometry(0.9, 1, 1.3, 16), toon(c), g, [0, 0.65, 0], { outline: 1.03, receive: true }); mesh(new THREE.ConeGeometry(1.25, 1.1, 16), toon(0x6b8e3a), g, [0, 1.85, 0], { outline: 1.03 }); mesh(new THREE.BoxGeometry(0.45, 0.7, 0.1), toon(0x8a5a3b), g, [0, 0.35, 0.95]); return g; }
hut(-7, -5, 0xf2e3c0); hut(-10.5, -2.5, 0xf6d7a8, 1.1); hut(-8.5, -8.5, 0xe9d3b0, 0.9);
// fruit palace
const palace = new THREE.Group(); palace.position.set(11, 0, -9); world.add(palace);
mesh(new THREE.CylinderGeometry(2.2, 2.5, 5, 24), toon(0xf6d98a), palace, [0, 2.5, 0], { outline: 1.02, receive: true });
for (let i = 0; i < 10; i++) { const a = i / 10 * Math.PI * 2; const l = mesh(new THREE.ConeGeometry(0.45, 2.6, 8), toon(0x4f9a3c), palace, [Math.cos(a) * 1.2, 6.1, Math.sin(a) * 1.2]); l.rotation.set(Math.sin(a) * 0.5, 0, -Math.cos(a) * 0.5); }
[[-3.6, 0], [3.6, 0]].forEach(([x]) => { mesh(new THREE.CylinderGeometry(0.9, 1, 3.4, 16), toon(0xf2c96a), palace, [x, 1.7, 0.6], { outline: 1.03 }); mesh(new THREE.ConeGeometry(1.1, 1.4, 16), toon(0xe4572e), palace, [x, 4.1, 0.6], { outline: 1.03 }); });
// flowers / tufts
const sway = [];
const rr = mulberry32(11);
for (let i = 0; i < 120; i++) {
  let x = -16 + rr() * 32, z = -10 + rr() * 18; if (Math.abs(x) < 2.6) continue; if (Math.abs(z) < 1.4 && Math.abs(x) < 6) continue;
  const m = mesh(new THREE.ConeGeometry(0.06, 0.3 + rr() * 0.2, 5), toon(0x6fb04a), world, [x, 0.15, z], { shadow: false }); sway.push({ m, ph: rr() * 6.28 });
}
// rock for durian
const rock = mesh(new THREE.DodecahedronGeometry(0.6, 1), toon(0xa59d95), world, [3.4, 0.25, 2.6], { outline: 1.05, receive: true }); rock.scale.set(1.2, 0.55, 1);
const ROCK_TOP = 0.55;
// clouds
const clouds = []; const cr = mulberry32(5);
for (let i = 0; i < 6; i++) { const g = new THREE.Group(); for (let k = 0; k < 4; k++) mesh(new THREE.SphereGeometry(1.2 + cr(), 18, 12), toon(0xffeedd, { fog: false }), g, [k * 1.4 - 2, cr() * 0.6, cr() * 0.6], { shadow: false }); g.position.set(-35 + i * 13, 10 + cr() * 5, -32 - cr() * 8); world.add(g); clouds.push({ g, x0: g.position.x }); }

// ================= PALACE INTERIOR (x = 200) =================
const PX = 200;
const pal = new THREE.Group(); pal.position.set(PX, 0, 0); scene.add(pal);
mesh(new THREE.PlaneGeometry(14, 14), toon(0xe9cfa0), pal, [0, 0.005, 0], { shadow: false, receive: true }).rotation.x = -Math.PI / 2;
mesh(new THREE.PlaneGeometry(1.8, 8), toon(0xc0392b), pal, [0, 0.012, 0], { shadow: false, receive: true }).rotation.x = -Math.PI / 2;
mesh(new THREE.PlaneGeometry(14, 8), toon(0xf3dcae), pal, [0, 4, -4], { shadow: false, receive: true });
[-1, 1].forEach(s => { const w = mesh(new THREE.PlaneGeometry(10, 8), toon(0xedd29d), pal, [s * 5, 4, 1], { shadow: false, receive: true }); w.rotation.y = -s * Math.PI / 2; });
mesh(new THREE.PlaneGeometry(14, 14), toon(0xd9b27a), pal, [0, 7.5, 0], { shadow: false }).rotation.x = Math.PI / 2;
for (let i = -2; i <= 2; i++) if (i) mesh(new THREE.CylinderGeometry(0.25, 0.3, 7.5, 16), toon(0xffe3a0), pal, [i * 1.7, 3.75, -3.4], { outline: 1.03 });
// window (where the arrow comes from)
const WIN = V(-2.6, 3.2, -3.98);
mesh(new THREE.PlaneGeometry(1.3, 1.6), basic(0xffc98a), pal, [WIN.x, WIN.y, -3.97], { shadow: false });
mesh(new THREE.BoxGeometry(1.5, 0.1, 0.1), woodD, pal, [WIN.x, WIN.y, -3.94]); mesh(new THREE.BoxGeometry(0.1, 1.7, 0.1), woodD, pal, [WIN.x, WIN.y, -3.94]);
// throne
const throne = new THREE.Group(); throne.position.set(0, 0, -2.3); pal.add(throne);
mesh(new THREE.BoxGeometry(1.5, 0.6, 1.0), toon(0xe0a526), throne, [0, 0.3, 0], { outline: 1.03, receive: true });
mesh(new THREE.BoxGeometry(1.5, 2.6, 0.25), toon(0xe0a526), throne, [0, 1.3, -0.5], { outline: 1.02 });
mesh(new THREE.BoxGeometry(1.2, 0.12, 0.85), toon(0xc0392b), throne, [0, 0.62, 0.05]);
mesh(new THREE.SphereGeometry(0.2, 16, 10), toon(0xffd23f), throne, [0, 2.75, -0.5]);
const THRONE_SEAT = 0.66;
// banners
[-1, 1].forEach(s => mesh(new THREE.PlaneGeometry(0.9, 2.4), toon(0xe4572e, { side: THREE.DoubleSide }), pal, [s * 2.6, 4.5, -3.95], { shadow: false }));

// ================= COUNCIL ROOM (x = -200) =================
const CX = -200;
const cou = new THREE.Group(); cou.position.set(CX, 0, 0); scene.add(cou);
mesh(new THREE.PlaneGeometry(14, 14), toon(0xc49a6c), cou, [0, 0.005, 0], { shadow: false, receive: true }).rotation.x = -Math.PI / 2;
for (let i = -6; i <= 6; i++) mesh(new THREE.PlaneGeometry(0.03, 14), basic(0x9c7450), cou, [i, 0.01, 0], { shadow: false }).rotation.x = -Math.PI / 2;
mesh(new THREE.PlaneGeometry(14, 8), toon(0xb7d59a), cou, [0, 4, -4], { shadow: false, receive: true });
[-1, 1].forEach(s => { const w = mesh(new THREE.PlaneGeometry(10, 8), toon(0xa9cb8a), cou, [s * 5, 4, 1], { shadow: false, receive: true }); w.rotation.y = -s * Math.PI / 2; });
mesh(new THREE.PlaneGeometry(14, 14), toon(0x8fb06e), cou, [0, 7.5, 0], { shadow: false }).rotation.x = Math.PI / 2;
[-1, 1].forEach(s => mesh(new THREE.PlaneGeometry(0.9, 2.2), toon(0x3f8a3a, { side: THREE.DoubleSide }), cou, [s * 2.4, 4.2, -3.95], { shadow: false }));
const table = new THREE.Group(); table.position.set(0, 0, -1.0); cou.add(table);
mesh(new THREE.CylinderGeometry(1.1, 1.1, 0.12, 32), toon(0xa0693e), table, [0, 0.62, 0], { outline: 1.02, receive: true });
mesh(new THREE.CylinderGeometry(0.15, 0.25, 0.6, 12), toon(0x7a4e2c), table, [0, 0.3, 0]);
const bowl = mesh(new THREE.SphereGeometry(0.22, 20, 10, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), toon(0xf6f0e6, { side: THREE.DoubleSide }), table, [0.15, 0.9, 0.45], { outline: 1.06 });
mesh(new THREE.CircleGeometry(0.2, 20), toon(0xe58a3a), table, [0.15, 0.86, 0.45], { shadow: false }).rotation.x = -Math.PI / 2;
// stool for the king behind table
// ================= CHARACTERS =================
const PROF = {
  ell: u => Math.sqrt(Math.max(0, 1 - (2 * u - 1) ** 2)),
  cuc: (u, a) => u < a ? Math.sqrt(Math.max(0, 1 - ((a - u) / a) ** 2)) : u > 1 - a ? Math.sqrt(Math.max(0, 1 - ((u - (1 - a)) / a) ** 2)) : 1,
  carrot: u => u < 0.8 ? 0.06 + 0.94 * Math.pow(u / 0.8, 0.8) : Math.sqrt(Math.max(0, 1 - ((u - 0.8) / 0.2) ** 2)),
  egg: u => Math.sin(Math.PI * Math.pow(u, 0.7)),
  straw: u => u < 0.72 ? Math.pow(Math.sin(Math.PI / 2 * u / 0.72), 0.85) : Math.sqrt(Math.max(0, 1 - ((u - 0.72) / 0.28) ** 2)),
};
function latheGeo(prof, R, Hh) {
  const pts = []; const N = 40;
  for (let i = 0; i <= N; i++) { const u = i / N; let r = prof(u) * R; if (i === 0 || i === N) r = 0; pts.push(new THREE.Vector2(r, u * Hh)); }
  const g = new THREE.LatheGeometry(pts, 40); g.computeVertexNormals(); return g;
}
const white = basic(0xffffff), black = basic(OUTLINE);
function stripeTex() { const c = document.createElement('canvas'); c.width = 256; c.height = 8; const x = c.getContext('2d'); x.fillStyle = '#4caf50'; x.fillRect(0, 0, 256, 8); x.fillStyle = '#1f6b2a'; for (let i = 0; i < 10; i++) x.fillRect(i * 25.6, 0, 11, 8); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; }

function makeChar(id, s) {
  const root = new THREE.Group(); scene.add(root);
  const sq = new THREE.Group(); root.add(sq);
  const R = s.R, Hh = s.H;
  const profKey = s.shape === 'tom' || s.shape === 'pine' || s.shape === 'melon' || s.shape === 'cabbage' || s.shape === 'durian' ? 'ell' : s.shape;
  const a = Math.min(0.5, R / Hh);
  const prof = profKey === 'cuc' ? u => PROF.cuc(u, a) : PROF[profKey];
  const bodyMat = s.shape === 'melon' ? toon(0xffffff, { map: stripeTex() }) : toon(s.color);
  const body = mesh(latheGeo(prof, R, Hh), bodyMat, sq, null, { outline: 1.035 });
  const rAt = u => prof(u) * R;
  const surf = (az, u, out = 1) => { const r = rAt(u) * out; return V(Math.sin(az) * r, u * Hh, Math.cos(az) * r); };
  const leaf = toon(0x3f8a3a), gold = toon(0xffcc33);
  // shape extras
  if (s.shape === 'tom' || s.shape === 'egg') { const cal = new THREE.Group(); cal.position.y = Hh * 0.985; sq.add(cal); for (let k = 0; k < 5; k++) { const l = mesh(new THREE.SphereGeometry(R * 0.22, 12, 8), leaf, cal); const aa = k / 5 * Math.PI * 2 + .3; l.scale.set(1.5, .25, .55); l.position.set(Math.cos(aa) * R * .26, 0, Math.sin(aa) * R * .26); l.rotation.y = -aa; } mesh(new THREE.CylinderGeometry(R * .05, R * .07, R * .25, 8), leaf, cal, [0, R * .12, 0]); }
  if (s.shape === 'carrot') { for (let k = 0; k < 5; k++) { const l = mesh(new THREE.ConeGeometry(0.03, 0.4, 5), leaf, sq); const ang = (k - 2) * 0.32; l.position.set(Math.sin(ang) * 0.16, Hh + 0.16 + Math.cos(ang) * 0.02, (k % 2 ? 0.04 : -0.04)); l.rotation.z = -ang * 1.1; } for (let k = 0; k < 5; k++) { const ln = mesh(new THREE.TorusGeometry(rAt(0.2 + k * 0.13) * 1.0, 0.008, 4, 20, 1.2), basic(0xc4631a), sq, [0, Hh * (0.2 + k * 0.13), 0], { shadow: false }); ln.rotation.x = Math.PI / 2; ln.rotation.z = 0.6 + k; } }
  if (s.shape === 'straw') { const sr = mulberry32(3); for (let k = 0; k < 38; k++) { const u = 0.12 + sr() * 0.62, az = sr() * Math.PI * 2; if (Math.abs(az) < 0.7 && u > 0.35 && u < 0.7) continue; const p = surf(az, u, 1.0); mesh(new THREE.SphereGeometry(0.018, 6, 4), basic(0xffe680), sq, [p.x, p.y, p.z], { shadow: false }); } for (let k = 0; k < 6; k++) { const l = mesh(new THREE.SphereGeometry(R * 0.28, 10, 6), leaf, sq); const aa = k / 6 * Math.PI * 2; l.scale.set(1.4, 0.22, 0.5); l.position.set(Math.cos(aa) * R * 0.38, Hh * 0.97, Math.sin(aa) * R * 0.38); l.rotation.y = -aa; l.rotation.z = -0.3; } }
  if (s.shape === 'pine') { for (let k = 0; k < 9; k++) { const aa = k / 9 * Math.PI * 2; const l = mesh(new THREE.ConeGeometry(0.09, 0.6, 6), leaf, sq, [Math.cos(aa) * 0.12, Hh + 0.22, Math.sin(aa) * 0.12]); l.rotation.set(Math.sin(aa) * 0.5, 0, -Math.cos(aa) * 0.5); } for (let k = 0; k < 7; k++) { const ln = mesh(new THREE.TorusGeometry(rAt(0.15 + k * 0.11), 0.01, 4, 32), basic(0xc98a1f), sq, [0, Hh * (0.15 + k * 0.11), 0], { shadow: false }); ln.rotation.x = Math.PI / 2; } }
  if (s.shape === 'durian') { const dr = mulberry32(9); for (let k = 0; k < 60; k++) { const u = 0.08 + dr() * 0.86, az = dr() * Math.PI * 2; if (Math.abs(((az + Math.PI) % (2 * Math.PI)) - Math.PI) < 0.75 && u > 0.3 && u < 0.72) continue; const p = surf(az, u, 1); const sp = mesh(new THREE.ConeGeometry(0.06, 0.16, 6), toon(0x8f8a2c), sq, [p.x, p.y, p.z]); const n = V(p.x, (p.y - Hh / 2) * 1.3, p.z).normalize(); sp.quaternion.setFromUnitVectors(V(0, 1, 0), n); } }
  if (s.shape === 'cuc') { const cr2 = mulberry32(4); for (let k = 0; k < 22; k++) { const u = 0.15 + cr2() * 0.7, az = cr2() * Math.PI * 2; if (Math.abs(((az + Math.PI) % (2 * Math.PI)) - Math.PI) < 0.8 && u > 0.5 && u < 0.85) continue; const p = surf(az, u, 1); mesh(new THREE.SphereGeometry(0.025, 6, 4), toon(0x1f6b2a), sq, [p.x, p.y, p.z], { shadow: false }); } }
  if (s.shape === 'cabbage') { for (let k = 0; k < 4; k++) { const sh = mesh(new THREE.SphereGeometry(R * 1.04, 24, 14, 2.45 + k * 1.1, 1.25, 0.5, 2.2), toon(0x7dbb63, { side: THREE.DoubleSide }), sq, [0, Hh / 2, 0]); sh.scale.y = Hh / (2 * R); } }
  if (s.crown) { const cg = new THREE.Group(); cg.position.y = s.shape === 'pine' ? Hh - 0.02 : Hh * 0.96; sq.add(cg); const band = mesh(new THREE.CylinderGeometry(R * 0.42, R * 0.45, 0.14, 20, 1, true), toon(0xffcc33, { side: THREE.DoubleSide }), cg, [0, 0.07, 0], { outline: 1.06 }); for (let k = 0; k < 6; k++) { const aa = k / 6 * Math.PI * 2; mesh(new THREE.ConeGeometry(0.05, 0.16, 6), gold, cg, [Math.cos(aa) * R * 0.42, 0.2, Math.sin(aa) * R * 0.42]); } mesh(new THREE.SphereGeometry(0.04, 8, 6), basic(0xe4572e), cg, [0, 0.07, R * 0.45]); root.userData.crown = cg; }
  if (s.tiara) { const p = surf(0, 0.93, 1.02); const t = mesh(new THREE.TorusGeometry(0.12, 0.025, 6, 16, Math.PI), gold, sq, [0, Hh * 0.95, 0.05]); t.rotation.x = -0.4; mesh(new THREE.SphereGeometry(0.035, 8, 6), basic(0x7fd1ff), sq, [0, Hh * 0.95 + 0.12, 0.08]); }
  if (s.cap) { mesh(new THREE.CylinderGeometry(R * 0.5, R * 0.55, 0.16, 18), toon(0x556b2f), sq, [0, Hh + 0.02, 0], { outline: 1.06 }); mesh(new THREE.BoxGeometry(R * 0.7, 0.03, 0.2), toon(0x3d4f22), sq, [0, Hh - 0.04, R * 0.5]); mesh(new THREE.SphereGeometry(0.04, 8, 6), gold, sq, [0, Hh + 0.04, R * 0.53]); }
  // face
  const fu = s.faceU ?? 0.55;
  const face = new THREE.Group(); sq.add(face);
  const ER = s.eye ?? R * 0.17;
  const eyes = [], brows = [];
  [-1, 1].forEach(sd => {
    const az = sd * (s.eyeAz ?? 0.33);
    const p = surf(az, fu + 0.08, 0.98);
    const eg = new THREE.Group(); eg.position.copy(p); eg.lookAt(V(p.x * 3, p.y, p.z * 3)); face.add(eg);
    const w = mesh(new THREE.SphereGeometry(ER, 18, 12), white, eg, null, { shadow: false }); w.scale.z = 0.5; addOutline(w, 1.12);
    const pu = mesh(new THREE.SphereGeometry(ER * 0.55, 14, 8), black, eg, [0, 0, ER * 0.4], { shadow: false }); pu.scale.z = 0.5;
    eyes.push({ eg, pu });
    const br = mesh(new THREE.BoxGeometry(ER * 1.6, ER * 0.32, ER * 0.3), black, eg, [0, ER * 1.45, ER * 0.2], { shadow: false });
    brows.push({ br, sd });
  });
  const mp = surf(0, fu - 0.06, 1.0);
  const mouth = mesh(new THREE.TorusGeometry(ER * 1.1, ER * 0.18, 8, 20, Math.PI), black, face, [mp.x, mp.y, mp.z], { shadow: false });
  const mOpen = mesh(new THREE.SphereGeometry(ER * 0.9, 18, 10), basic(0x5a1a22), face, [mp.x, mp.y - ER * 0.3, mp.z - 0.01], { shadow: false }); mOpen.scale.set(1, 0.05, 0.4); addOutline(mOpen, 1.15);
  if (s.mustache) { const mc = s.mustache === true ? 0x4a2b1c : s.mustache; [-1, 1].forEach(sd => { const m = mesh(new THREE.SphereGeometry(ER * 0.9, 12, 8), basic(mc), face, [sd * ER * 0.75, mp.y + ER * 0.9, mp.z + 0.02], { shadow: false }); m.scale.set(1.5, 0.45, 0.5); m.rotation.z = sd * (s.curl ? -0.5 : 0.25); }); }
  if (s.bow) { [-1, 1].forEach(sd => { const b = mesh(new THREE.ConeGeometry(R * 0.14, R * 0.3, 12), toon(0xffd23f), sq, [sd * R * 0.16 + R * 0.35, Hh * 0.97, R * 0.25], { outline: 1.1 }); b.rotation.z = sd * Math.PI / 2; }); }
  if (s.lashes) eyes.forEach(e => { for (let k = -1; k <= 1; k++) { const l = mesh(new THREE.BoxGeometry(ER * 0.12, ER * 0.5, ER * 0.1), black, e.eg, [k * ER * 0.4, ER * 1.1, ER * 0.1], { shadow: false }); l.rotation.z = -k * 0.4; } });
  const cheekMat = new THREE.MeshBasicMaterial({ color: 0xff7f86, transparent: true, opacity: s.blush ?? 0 });
  [-1, 1].forEach(sd => { const p = surf(sd * 0.6, fu - 0.02, 0.99); const c = mesh(new THREE.SphereGeometry(ER * 0.6, 12, 8), cheekMat, face, [p.x, p.y, p.z], { shadow: false }); c.lookAt(V(p.x * 3, p.y, p.z * 3)); c.scale.z = 0.25; });
  // arms
  const armMat = toon(s.arm ?? 0x3f8a3a);
  const arms = [-1, 1].map(sd => {
    const au = s.armU ?? 0.42; const sh = new THREE.Group(); sh.position.set(sd * rAt(au) * 0.96, au * Hh, 0); sq.add(sh);
    const L = s.armL ?? Math.max(0.16, R * 0.45);
    mesh(new THREE.CylinderGeometry(L * 0.17, L * 0.12, L, 8), armMat, sh, [0, -L / 2, 0]);
    const hn = mesh(new THREE.SphereGeometry(L * 0.24, 12, 8), armMat, sh, [0, -L * 1.05, 0]); addOutline(hn, 1.12);
    return { sh, sd, hand: hn };
  });
  return { id, s, root, sq, body, bodyMat, eyes, brows, mouth, mOpen, cheekMat, arms, R, Hh };
}

const CH = {};
for (const [id, s] of Object.entries(EP.chars)) CH[id] = makeChar(id, s);

// grape army (instanced)
const ARMY = [];
{ const ar = mulberry32(21); for (let row = 0; row < 9; row++) for (let col = 0; col < 18; col++) { const x = 4.2 + row * 0.75 + ar() * 0.15, z = -6 + col * 0.7 + ar() * 0.15; if (Math.hypot(x - 3.4, z - 2.6) < 1.2) continue; if (Math.hypot(x - 4.9, z + 2.4) < 1.0) continue; ARMY.push({ x, z, ph: ar() * 6.28, s: 0.85 + ar() * 0.3 }); } }
const NA = ARMY.length;
const armyBody = new THREE.InstancedMesh(new THREE.SphereGeometry(0.2, 14, 10), toon(0x7b3fa0), NA); armyBody.castShadow = true;
const armyOut = new THREE.InstancedMesh(new THREE.SphereGeometry(0.2, 14, 10), outlineMat, NA);
const armyEye = new THREE.InstancedMesh(new THREE.SphereGeometry(0.045, 8, 6), white, NA * 2);
const armyPup = new THREE.InstancedMesh(new THREE.SphereGeometry(0.025, 6, 4), black, NA * 2);
const armyLeaf = new THREE.InstancedMesh(new THREE.ConeGeometry(0.05, 0.12, 5), toon(0x3f8a3a), NA);
const armySpear = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.012, 0.012, 0.6, 4), toon(0x8a5a3b), NA);
[armyBody, armyOut, armyEye, armyPup, armyLeaf, armySpear].forEach(m => scene.add(m));
const dm = new THREE.Object3D();
function poseArmy(t, vis) {
  [armyBody, armyOut, armyEye, armyPup, armyLeaf, armySpear].forEach(m => m.visible = vis);
  if (!vis) return;
  ARMY.forEach((g, i) => {
    const bob = Math.abs(Math.sin(t * 5 + g.ph)) * 0.08; const y = 0.2 * g.s + bob;
    dm.rotation.set(0, -0.9, 0); dm.position.set(g.x, y, g.z); dm.scale.setScalar(g.s); dm.updateMatrix(); armyBody.setMatrixAt(i, dm.matrix);
    dm.scale.setScalar(g.s * 1.06); dm.updateMatrix(); armyOut.setMatrixAt(i, dm.matrix);
    dm.scale.setScalar(g.s); dm.position.set(g.x, y + 0.22 * g.s, g.z); dm.updateMatrix(); armyLeaf.setMatrixAt(i, dm.matrix);
    dm.position.set(g.x - 0.05, y + 0.1, g.z + 0.22 * g.s); dm.rotation.set(0.1, 0, 0); dm.updateMatrix(); armySpear.setMatrixAt(i, dm.matrix);
    [-1, 1].forEach((sd, k) => {
      const ex = g.x - 0.17 * g.s, ez = g.z + sd * 0.07 * g.s; // facing -x (toward river)
      dm.rotation.set(0, 0, 0); dm.scale.set(g.s * 0.5, g.s, g.s); dm.position.set(ex, y + 0.06 * g.s, ez); dm.updateMatrix(); armyEye.setMatrixAt(i * 2 + k, dm.matrix);
      dm.scale.setScalar(g.s); dm.position.set(ex - 0.03 * g.s, y + 0.06 * g.s, ez); dm.updateMatrix(); armyPup.setMatrixAt(i * 2 + k, dm.matrix);
    });
  });
  [armyBody, armyOut, armyEye, armyPup, armyLeaf, armySpear].forEach(m => m.instanceMatrix.needsUpdate = true);
}

// props
const arrow = new THREE.Group(); scene.add(arrow);
mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.7, 6), toon(0x8a5a3b), arrow, [0, 0, 0]).rotation.z = Math.PI / 2;
const tip = mesh(new THREE.ConeGeometry(0.06, 0.22, 10), toon(0xf28c28), arrow, [0.44, 0, 0], { outline: 1.12 }); tip.rotation.z = -Math.PI / 2;
[-1, 1].forEach(sd => { const f = mesh(new THREE.ConeGeometry(0.03, 0.14, 4), toon(0x3f8a3a), arrow, [-0.38, sd * 0.03, 0]); f.rotation.z = Math.PI / 2 + sd * 0.4; });
const bowProp = mesh(new THREE.TorusGeometry(0.32, 0.03, 6, 16, Math.PI), toon(0x7a4e2c), scene, [0, -10, 0], { outline: 1.15 });
const flower = new THREE.Group(); scene.add(flower);
mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.32, 5), toon(0x3f8a3a), flower, [0, -0.16, 0]);
for (let k = 0; k < 6; k++) { const a = k / 6 * Math.PI * 2; const p = mesh(new THREE.SphereGeometry(0.05, 8, 6), toon(0xff8fb1), flower, [Math.cos(a) * 0.06, Math.sin(a) * 0.06, 0]); p.scale.z = 0.4; }
mesh(new THREE.SphereGeometry(0.035, 8, 6), toon(0xffd23f), flower, [0, 0, 0.01]);
const heartShape = new THREE.Shape(); heartShape.moveTo(0, -0.1); heartShape.bezierCurveTo(-0.12, 0.0, -0.12, 0.1, -0.05, 0.1); heartShape.bezierCurveTo(-0.01, 0.1, 0, 0.06, 0, 0.05); heartShape.bezierCurveTo(0, 0.06, 0.01, 0.1, 0.05, 0.1); heartShape.bezierCurveTo(0.12, 0.1, 0.12, 0, 0, -0.1);
const heartGeo = new THREE.ExtrudeGeometry(heartShape, { depth: 0.03, bevelEnabled: false });
const hearts = [0, 1, 2, 3, 4].map(i => mesh(heartGeo, basic(0xff4d6d), scene, [0, -10, 0], { shadow: false }));
const leafBits = [0, 1, 2, 3, 4, 5, 6, 7].map(i => { const m = mesh(new THREE.SphereGeometry(0.12, 10, 6), toon(0x9fd18b, { side: THREE.DoubleSide }), scene, [0, -10, 0]); m.scale.set(1, 0.2, 0.7); return m; });

// ---------- motion ----------
function stepVal(list, t, def, dur = 0.25) {
  // list: [[t, value...]] -> eased between successive values
  if (!list || !list.length) return def;
  let prev = def, cur = def, t0 = -1e9;
  for (const e of list) { if (t >= e[0]) { prev = cur; cur = e.slice(1); t0 = e[0]; } else break; }
  if (!Array.isArray(cur)) return cur;
  const k = ease(prog(t, t0, t0 + dur));
  if (!Array.isArray(prev)) prev = cur;
  return cur.map((v, i) => typeof v === 'number' ? lerp(prev[i] ?? v, v, k) : v);
}
function hopState(c, t) {
  const spec = EP.anim[c.id] || {}; const hops = spec.hops || []; let p = { x: spec.start[0], z: spec.start[1] }; let y = 0, sy = 1, dir = 0;
  for (const h of hops) {
    const [t0, t1, x, z, hh] = h;
    if (t < t0 - 0.14) break;
    if (t < t0) { sy = 1 - 0.18 * Math.sin(prog(t, t0 - 0.14, t0) * Math.PI / 2); break; }
    if (t < t1) { const k = prog(t, t0, t1); dir = Math.atan2(x - p.x, z - p.z); const moving = Math.hypot(x - p.x, z - p.z) > 0.05; p = { x: lerp(p.x, x, k), z: lerp(p.z, z, k) }; y = hh * 4 * k * (1 - k); sy = 1 + 0.12 * Math.sin(k * Math.PI); return { ...p, y, sy, dir: moving ? dir : null }; }
    p = { x, z };
    if (t < t1 + 0.22) { const k = prog(t, t1, t1 + 0.22); sy = 1 - 0.2 * Math.sin(k * Math.PI) * (1 - k * 0.3); }
  }
  return { ...p, y, sy, dir: null };
}
function talk(id, t) {
  for (const v of EP.voice) { if (v.who !== id) continue; const L = LIPS[v.id]; if (!L) continue; const f0 = (t - v.t) * EP.fps; const i = Math.floor(f0); if (i >= 0 && i < L.length) { const f = f0 - i; return L[i] * (1 - f) + (L[i + 1] ?? 0) * f; } }
  return 0;
}
const BROW = { neutral: [0, 0], happy: [0.1, 0.05], angry: [-0.4, -0.12], sad: [0.35, 0.05], sly: [-0.25, -0.05], shock: [0.05, 0.25], love: [0.2, 0.05], scared: [0.35, 0.15] };
function poseChars(t) {
  for (const c of Object.values(CH)) {
    const a = EP.anim[c.id] || {};
    const vis = a.vis ? a.vis.some(([t0, t1]) => t >= t0 && t < t1) : true;
    c.root.visible = vis; if (!vis) continue;
    const off = a.offset || [0, 0, 0];
    const s = hopState(c, t);
    let seat = a.seat; if (a.seatList) { seat = null; for (const e of a.seatList) if (t >= e[0]) seat = e[1] < 0 ? null : e[1]; }
    const base = seat != null ? seat : groundY(s.x + off[0], s.z + off[2]);
    c.root.position.set(s.x + off[0], base + s.y + off[1], s.z + off[2]);
    const [ry] = stepVal(a.ry, t, [a.ry0 ?? 0], 0.3);
    c.root.rotation.y = s.dir != null ? lerp(ry, s.dir, 0.0) + (s.dir - ry) * 0.6 : ry;
    if (s.dir != null) c.root.rotation.y = s.dir * 0.65 + ry * 0.35;
    const amp = talk(c.id, t);
    const sq = s.sy * (1 + amp * 0.03);
    c.sq.scale.set(1 + (1 - s.sy) * 0.6, sq, 1 + (1 - s.sy) * 0.6);
    const br = 1 + 0.015 * Math.sin(t * 2.2 + c.R * 10); c.body.scale.set(br, 1 / br, br);
    const [lean] = stepVal(a.lean, t, [0], 0.3); c.sq.rotation.x = lean;
    const [tilt] = stepVal(a.tilt, t, [0], 0.3); c.sq.rotation.z = tilt + (a.shake && a.shake.some(([t0, t1]) => t >= t0 && t < t1) ? Math.sin(t * 40) * 0.05 : 0);
    // mood
    const mood = (stepVal(a.mood, t, ['neutral'], 0) || ['neutral'])[0];
    const B = BROW[mood] || BROW.neutral;
    c.brows.forEach(b => { b.br.rotation.z = -b.sd * B[0] * (mood === 'sly' && b.sd > 0 ? -1 : 1); b.br.position.y = c.eyes[0].eg ? (c.s.eye ?? c.R * 0.17) * (1.45 + B[1] * 2) : 0; });
    const smile = ['happy', 'love', 'sly', 'neutral'].includes(mood);
    c.mouth.rotation.z = smile ? Math.PI : 0;
    c.mouth.visible = mood !== 'shock';
    const open = Math.max(amp, mood === 'shock' ? 0.55 : 0);
    c.mOpen.visible = open > 0.03; c.mOpen.scale.y = 0.05 + open * 0.75; c.mOpen.scale.x = 1 - open * 0.2;
    // eyes
    const ph = ((t + c.R * 7.3) % 3.4); const blink = ph < 0.12 ? Math.abs(ph - 0.06) / 0.06 * 0.9 + 0.1 : 1;
    const [lx, ly] = stepVal(a.look, t, [0, 0], 0.25);
    c.eyes.forEach(e => { e.eg.scale.y = mood === 'sly' ? blink * 0.6 : mood === 'shock' ? blink * 1.2 : blink; e.pu.position.x = lx * (c.s.eye ?? c.R * .17) * 0.45; e.pu.position.y = ly * (c.s.eye ?? c.R * .17) * 0.4; });
    // arms
    let [arm, arm2] = stepVal(a.arms, t, [0.25, null], 0.25);
    if (s.y > 0.02 && !a.armsFixed) arm = Math.max(arm, 0.9);
    const wav = a.wave && a.wave.some(([t0, t1]) => t >= t0 && t < t1) ? Math.sin(t * 14) * 0.25 : 0;
    c.arms.forEach(ar => { ar.sh.rotation.z = ar.sd * ((ar.sd > 0 && arm2 != null ? arm2 : arm) + 0.08 * Math.sin(t * 3 + c.R * 5) + (ar.sd > 0 ? wav : 0)); });
    const [blush] = stepVal(a.blush, t, [c.s.blush ?? 0], 0.4); c.cheekMat.opacity = blush;
    if (a.color) { const [col] = stepVal(a.color, t, [null], 0.4); }
  }
}
const _v = new THREE.Vector3();
function handPos(c, sd = 1) { c.root.updateMatrixWorld(true); const ar = c.arms.find(a => a.sd === sd); return ar.hand.getWorldPosition(_v).clone(); }
function poseProps(t) {
  const P = EP.props;
  // flower: in carrot's hand, then to strawberry's hand
  const fl = P.flower; flower.visible = t >= fl.vis[0] && t < fl.vis[1];
  if (flower.visible) { const a = handPos(CH.carrot, 1); const b = handPos(CH.straw, -1); const k = ease(prog(t, fl.give[0], fl.give[1])); flower.position.copy(a.lerp(b, k)).add(V(0, 0.12, 0.02)); flower.rotation.z = 0.3 - k * 0.6; }
  hearts.forEach((h, i) => { const k = prog(t, P.hearts[0] + i * 0.18, P.hearts[0] + i * 0.18 + 1.5); h.visible = k > 0 && k < 1 && t < P.hearts[1]; if (h.visible) { h.position.set(lerp(-0.25, 0.25, i / 4) + Math.sin(k * 6 + i) * 0.06, 1.0 + k * 0.9 + groundY(0, 0), 0.2); h.scale.setScalar(Math.sin(k * Math.PI) * 1.4); } });
  // arrow
  const ar = P.arrow; arrow.visible = t >= ar.fly[0] && t < ar.vis[1];
  if (arrow.visible) {
    const pine = CH.pine; pine.root.updateMatrixWorld(true); const crown = pine.root.userData.crown.getWorldPosition(V()).add(V(-0.05, 0.12, 0.05));
    const start = V(PX + WIN.x, WIN.y, WIN.z + 0.2);
    if (t < ar.fly[1]) { const k = prog(t, ar.fly[0], ar.fly[1]); arrow.position.copy(start.clone().lerp(crown, k)); const d = crown.clone().sub(start).normalize(); arrow.quaternion.setFromUnitVectors(V(1, 0, 0), d); arrow.position.y += Math.sin(k * Math.PI) * 0.3; }
    else if (t < ar.pull[0]) { const d = crown.clone().sub(start).normalize(); arrow.quaternion.setFromUnitVectors(V(1, 0, 0), d); arrow.position.copy(crown).add(d.multiplyScalar(-0.3)); arrow.rotation.z += Math.sin((t - ar.fly[1]) * 50) * Math.exp(-(t - ar.fly[1]) * 6) * 0.2; }
    else { const k = ease(prog(t, ar.pull[0], ar.pull[1])); const d = crown.clone().sub(start).normalize(); const stuck = crown.clone().add(d.clone().multiplyScalar(-0.3)); const hand = handPos(CH.durian, -1).add(V(0, 0.15, 0.05)); arrow.position.copy(stuck.lerp(hand, k)); const q0 = new THREE.Quaternion().setFromUnitVectors(V(1, 0, 0), d); const q1 = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0.3, 0.2)); arrow.quaternion.copy(q0.slerp(q1, k)); }
  }
  // durian's hidden bow behind his back
  const bw = P.bow; bowProp.visible = t >= bw[0] && t < bw[1];
  if (bowProp.visible) { const d = CH.durian; d.root.updateMatrixWorld(true); const p = d.root.localToWorld(V(d.R * 1.08, d.Hh * 0.5, -d.R * 0.25)); bowProp.position.copy(p); bowProp.rotation.set(0, d.root.rotation.y, Math.PI / 2); }
  // cabbage leaves burst
  const lb = P.leaves; leafBits.forEach((m, i) => { const k = prog(t, lb, lb + 1.4); m.visible = k > 0 && k < 1; if (m.visible) { const c = CH.cabbage; const a = i / 8 * Math.PI * 2; m.position.set(c.root.position.x + Math.cos(a) * (0.4 + k * 1.2), c.root.position.y + c.Hh * 0.8 + k * 1.2 - k * k * 1.6, c.root.position.z + Math.sin(a) * (0.4 + k * 0.8) + 0.3); m.rotation.set(k * 8 + i, k * 5, i); } });
}
function poseWorld(t) {
  sway.forEach(f => { f.m.rotation.z = 0.12 * Math.sin(t * 2 + f.ph); });
  clouds.forEach(c => { c.g.position.x = c.x0 + t * 0.2; });
  waterLines.forEach(w => { w.l.position.z = ((w.z0 + t * 0.6 + 40) % 83) - 40; });
}

// ---------- cameras & shots ----------
const cam = new THREE.PerspectiveCamera(EP.fov ?? 48, W / H, 0.1, 400);
const camB = new THREE.PerspectiveCamera(EP.fov ?? 48, W / H, 0.1, 400);
function resolveFocus(f, t) { if (Array.isArray(f)) return V(...f); const c = CH[f.char]; c.root.updateMatrixWorld(true); return c.root.position.clone().add(V(...(f.off || [0, 0, 0]))); }
function shotCam(S, t, c) {
  const k = easeIO(prog(t, S.t0, S.t1));
  const p = V(...S.from[0]).lerp(V(...S.to[0]), k), tg = V(...S.from[1]).lerp(V(...S.to[1]), k);
  if (S.follow) { const f = resolveFocus(S.follow, t); p.add(f); tg.add(f); }
  if (S.shake) { const a = S.shake.some(([t0, t1]) => t >= t0 && t < t1) ? 0.03 : 0; p.x += Math.sin(t * 47) * a; p.y += Math.sin(t * 61) * a; }
  p.x += Math.sin(t * 0.7) * 0.03; p.y += Math.sin(t * 0.9 + 1) * 0.02;
  c.fov = S.fov ?? EP.fov ?? 48; c.updateProjectionMatrix();
  c.position.copy(p); c.lookAt(tg); return tg;
}
const ENV = {
  out: { sun: 0xffc38a, si: 2.6, dir: [-6, 6, 7], hemiS: 0xf0dcd8, hemiG: 0xb5c98a, hi: 1.25, fog: 0xf2c9a6 },
  dusk: { sun: 0xff9f7a, si: 1.9, dir: [-7, 4.5, 6], hemiS: 0xb9a8d8, hemiG: 0x8fa070, hi: 1.05, fog: 0xc99aa0 },
  palace: { sun: 0xffe2b0, si: 2.2, dir: [-3, 9, 7], hemiS: 0xfff0d0, hemiG: 0xd9b27a, hi: 1.5, fog: 0xf3dcae },
  council: { sun: 0xfff0d0, si: 2.2, dir: [3, 9, 7], hemiS: 0xf0f8e0, hemiG: 0xc49a6c, hi: 1.5, fog: 0xb7d59a },
};

// ---------- post ----------
const rtOpts = { samples: 4, type: THREE.HalfFloatType };
const rtA = new THREE.WebGLRenderTarget(W, H, rtOpts), rtB = new THREE.WebGLRenderTarget(W, H, rtOpts);
const post = new THREE.ShaderMaterial({
  uniforms: { tA: { value: rtA.texture }, tB: { value: rtB.texture }, mixB: { value: 0 }, blur: { value: 0 }, seed: { value: 0 }, fade: { value: 0 }, fadeCol: { value: new THREE.Color(0, 0, 0) }, vig: { value: 0.18 } },
  vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy,0.,1.); }`,
  fragmentShader: `uniform sampler2D tA, tB; uniform float mixB, blur, seed, fade, vig; uniform vec3 fadeCol; varying vec2 vUv;
    float hash(vec2 p){ return fract(sin(dot(p, vec2(12.9898,78.233)) + seed*0.7123) * 43758.5453); }
    vec3 samp(sampler2D t, vec2 uv){ if(blur < 0.001) return texture2D(t, uv).rgb; vec3 c = vec3(0.); for(int i=-6;i<=6;i++){ c += texture2D(t, uv + vec2(float(i)*blur/6.,0.)).rgb; } return c/13.; }
    vec3 l2s(vec3 c){ c = max(c, 0.); return mix(c*12.92, 1.055*pow(c, vec3(1./2.4)) - .055, step(.0031308, c)); }
    void main(){ vec3 c = samp(tA, vUv); if(mixB > 0.) c = mix(c, samp(tB, vUv), mixB);
      c = l2s(c); float d = distance(vUv, vec2(.5)); c *= mix(1., 1.-vig, smoothstep(.4, .85, d));
      c += (hash(vUv*vec2(1080.,1920.)) - .5) * .035; c = mix(c, fadeCol, fade); gl_FragColor = vec4(c,1.); }`,
  depthTest: false, depthWrite: false
});
const postScene = new THREE.Scene(); const postCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
postScene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), post));

const $ = id => document.getElementById(id);
function setEnv(name, focus, k) {
  const e = ENV[name];
  sun.color.setHex(e.sun); sun.intensity = e.si;
  sun.position.copy(focus).add(V(...e.dir)); sun.target.position.copy(focus); sun.target.updateMatrixWorld();
  hemi.color.setHex(e.hemiS); hemi.groundColor.setHex(e.hemiG); hemi.intensity = e.hi;
  scene.fog.color.setHex(e.fog);
  skyU.dusk.value = name === 'dusk' ? 0.8 : 0;
  sky.position.copy(focus);
}
function renderShot(S, t, c, rt) { const tg = shotCam(S, t, c); setEnv(S.env, tg, 0); renderer.setRenderTarget(rt); renderer.render(scene, c); }

function renderAt(t) {
  t = clamp(t, 0, EP.duration - 1e-4);
  poseWorld(t); poseChars(t); poseProps(t); poseArmy(t, t >= EP.armyVis[0] && t < EP.armyVis[1]);
  const idx = EP.shots.findIndex(s => t >= s.t0 && t < s.t1); const S = EP.shots[idx];
  let mixB = 0, blur = 0;
  renderShot(S, t, cam, rtA);
  if (S.trans === 'dissolve' && idx > 0 && t < S.t0 + 0.6) { renderShot(EP.shots[idx - 1], t, camB, rtB); mixB = 1 - ease(prog(t, S.t0, S.t0 + 0.6)); }
  if (S.trans === 'whip' && t < S.t0 + 0.2) blur = 0.05 * (1 - prog(t, S.t0, S.t0 + 0.2));
  const nx = EP.shots[idx + 1]; if (nx && nx.trans === 'whip' && t > S.t1 - 0.2) blur = 0.05 * prog(t, S.t1 - 0.2, S.t1);
  renderer.setRenderTarget(null);
  post.uniforms.mixB.value = mixB; post.uniforms.blur.value = blur; post.uniforms.seed.value = Math.floor(t * EP.fps) % 97;
  let fade = 0; for (const f of EP.fades) { if (t >= f[0] && t < f[1]) fade = Math.max(fade, f[2] === 'in' ? 1 - ease(prog(t, f[0], f[1])) : f[2] === 'out' ? ease(prog(t, f[0], f[1])) : 1); }
  post.uniforms.fade.value = fade;
  renderer.render(postScene, postCam);
  // overlays
  const T = EP.titleCard; const tk = t < T.out ? ease(prog(t, T.in, T.in + 0.6)) * (1 - ease(prog(t, T.out - 0.5, T.out))) : 0;
  $('tcard').style.opacity = tk; $('tcard').style.transform = `translateY(${(1 - tk) * 20}px)`;
  const tz = EP.teaser; const zk = t >= tz.in ? ease(prog(t, tz.in, tz.in + 0.6)) : 0; $('teaser').style.opacity = zk;
  $('header').style.opacity = (t > T.out && t < tz.in - 0.3) ? 1 : 0;
  let sub = ''; for (const v of EP.voice) { const L = LIPS[v.id]; if (!L) continue; const d = L.length / EP.fps; if (t >= v.t - 0.1 && t < v.t + d + 0.35 && v.who !== 'nar') sub = v.text; }
  $('sub').textContent = sub; $('sub').style.opacity = sub ? 1 : 0;
}
window.renderAt = renderAt;
window.ready = document.fonts.ready.then(() => document.fonts.load('900 60px Cairo')).then(() => { renderAt(2); return true; });

// playback
const audio = $('snd'); const hint = $('hint'); let playing = false;
function loop() { if (!playing) return; renderAt(audio.currentTime); if (audio.ended) { playing = false; hint.style.display = 'flex'; return; } requestAnimationFrame(loop); }
function toggle() { if (!audio) return; if (playing) { audio.pause(); playing = false; hint.style.display = 'flex'; return; } if (audio.ended || audio.currentTime >= EP.duration - 0.05) audio.currentTime = 0; audio.play(); playing = true; hint.style.display = 'none'; loop(); }
if (audio) { document.addEventListener('click', toggle); document.addEventListener('keydown', e => { if (e.code === 'Space') { e.preventDefault(); toggle(); } }); }
