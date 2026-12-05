import * as THREE from 'three';
import TL from './timeline.json';
import LIPS from './lips.json';

const W = 1920, H = 1080;
const OUTLINE = 0x2a2230;

// ---------- helpers ----------
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const lerp = (a, b, k) => a + (b - a) * k;
const ease = k => { k = clamp(k); return k * k * (3 - 2 * k); };
const easeIO = k => { k = clamp(k); return k < .5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2; };
const prog = (t, a, b) => clamp((t - a) / (b - a));
function mulberry32(a) { return function () { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const rand = mulberry32(1234);

// ---------- renderer ----------
const canvas = document.getElementById('c');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, preserveDrawingBuffer: true });
renderer.setPixelRatio(1);
renderer.setSize(W, H, false);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;

const scene = new THREE.Scene();
scene.fog = new THREE.Fog(0xf3ead8, 22, 60);

const gradTex = new THREE.DataTexture(new Uint8Array([90, 170, 255]), 3, 1, THREE.RedFormat);
gradTex.minFilter = gradTex.magFilter = THREE.NearestFilter; gradTex.needsUpdate = true;
const toon = (c, extra = {}) => new THREE.MeshToonMaterial({ color: c, gradientMap: gradTex, ...extra });
const outlineMat = new THREE.MeshBasicMaterial({ color: OUTLINE, side: THREE.BackSide });

function addOutline(mesh, s = 1.045) {
  const o = new THREE.Mesh(mesh.geometry, outlineMat);
  o.scale.setScalar(s); mesh.add(o); return o;
}

// ---------- lights ----------
const sun = new THREE.DirectionalLight(0xfff0d2, 2.6);
sun.position.set(-7, 11, -2.2);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, { left: -11, right: 11, top: 11, bottom: -11, near: 1, far: 40 });
sun.shadow.bias = -0.0008; sun.shadow.radius = 4;
scene.add(sun);
scene.add(new THREE.HemisphereLight(0xdbeaf3, 0xb5cf8a, 1.35));

// ---------- sky ----------
const sky = new THREE.Mesh(new THREE.SphereGeometry(120, 32, 16), new THREE.ShaderMaterial({
  side: THREE.BackSide, depthWrite: false, fog: false,
  vertexShader: `varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
  fragmentShader: `varying vec3 vP;
    vec3 s2l(vec3 c){ return pow(c, vec3(2.2)); }
    void main(){ float h = clamp(vP.y,0.,1.);
      vec3 top = s2l(vec3(0x7f,0xb6,0xe8)/255.), mid = s2l(vec3(0xcf,0xe6,0xf2)/255.), hor = s2l(vec3(0xf6,0xe7,0xc8)/255.);
      vec3 c = h < .18 ? mix(hor, mid, smoothstep(0.,.18,h)) : mix(mid, top, smoothstep(.18,.6,h));
      gl_FragColor = vec4(c,1.); }`
}));
scene.add(sky);

// ---------- ground & set ----------
const ground = new THREE.Mesh(new THREE.CircleGeometry(70, 64), toon(0x8cc65a));
ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; scene.add(ground);

// hills
[[-18, -34, 13, 0x9ccf73], [6, -38, 16, 0xa6d47e], [26, -32, 12, 0x96c96b], [-36, -40, 15, 0xa6d47e]].forEach(([x, z, r, c]) => {
  const m = new THREE.Mesh(new THREE.SphereGeometry(r, 32, 16), toon(c)); m.position.set(x, -r * 0.55, z); m.scale.y = 0.6; scene.add(m);
});

// tree
const tree = new THREE.Group(); tree.position.set(-4.9, 0, -0.9); scene.add(tree);
const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.42, 3.4, 16), toon(0x8a5a3b));
trunk.position.y = 1.7; trunk.castShadow = true; tree.add(trunk); addOutline(trunk, 1.06);
const canopyParts = [[0, 3.9, 0, 1.9], [1.3, 3.5, 0.3, 1.45], [-1.2, 3.6, -0.2, 1.4], [0.4, 4.9, -0.2, 1.3]];
canopyParts.forEach(([x, y, z, r]) => { const m = new THREE.Mesh(new THREE.SphereGeometry(r, 32, 20), toon(0x5fa94a)); m.position.set(x, y, z); m.castShadow = true; tree.add(m); });

// fence
const fence = new THREE.Group(); scene.add(fence);
const woodMat = toon(0xd9a05b);
for (let i = 0; i < 17; i++) { const p = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.9, 0.12), woodMat); p.position.set(-8.5 + i * 1.1, 0.45, -3.6); p.castShadow = true; fence.add(p); }
[0.3, 0.65].forEach(y => { const r = new THREE.Mesh(new THREE.BoxGeometry(18, 0.09, 0.08), woodMat); r.position.set(0.3, y, -3.55); fence.add(r); });

// rock
const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(0.42, 1), toon(0xa59d95));
rock.scale.set(1.15, 0.62, 0.95); rock.position.set(TL.rock.x, 0.2, TL.rock.z); rock.castShadow = true; rock.receiveShadow = true;
addOutline(rock, 1.06); scene.add(rock);

// flowers in the sunny patch
const flowers = [];
[[3.6, -1.0], [4.3, -0.6], [4.9, -1.3], [3.1, -1.6], [1.6, -1.4], [5.6, -0.5]].forEach(([x, z], i) => {
  const g = new THREE.Group(); g.position.set(x, 0, z); scene.add(g);
  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.035, 0.7, 6), toon(0x3f8a3a)); stem.position.y = 0.35; g.add(stem);
  const head = new THREE.Group(); head.position.y = 0.72; g.add(head);
  for (let k = 0; k < 8; k++) { const p = new THREE.Mesh(new THREE.SphereGeometry(0.08, 10, 8), toon(0xffd23f)); const a = k / 8 * Math.PI * 2; p.position.set(Math.cos(a) * 0.12, Math.sin(a) * 0.12, 0); p.scale.set(1, 0.6, 0.3); p.rotation.z = a; head.add(p); }
  const ctr = new THREE.Mesh(new THREE.SphereGeometry(0.07, 12, 8), toon(0x8a5a3b)); ctr.scale.z = 0.5; head.add(ctr);
  g.castShadow = true; flowers.push({ g, ph: i * 1.7 });
});

// grass tufts
const tufts = [];
const tuftMat = toon(0x6fb04a);
for (let i = 0; i < 90; i++) {
  const x = -10 + rand() * 20, z = rand() < .5 ? -3.2 + rand() * 2.1 : 2.1 + rand() * 4;
  const m = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.32 + rand() * 0.2, 5), tuftMat);
  m.position.set(x, 0.15, z); m.castShadow = false; scene.add(m); tufts.push({ m, ph: rand() * 6.28 });
}

// clouds
const clouds = [];
const cloudMat = toon(0xffffff, { fog: false });
for (let i = 0; i < 5; i++) {
  const g = new THREE.Group(); const x0 = -30 + i * 14 + rand() * 4, y = 9 + rand() * 4, z = -28 - rand() * 8;
  for (let k = 0; k < 4; k++) { const m = new THREE.Mesh(new THREE.SphereGeometry(1.2 + rand(), 20, 12), cloudMat); m.position.set(k * 1.4 - 2, rand() * 0.6, rand() * 0.6); g.add(m); }
  g.position.set(x0, y, z); scene.add(g); clouds.push({ g, x0 });
}

// ---------- characters ----------
function makeTomato({ R, color, kind }) {
  const root = new THREE.Group(); scene.add(root);
  const sq = new THREE.Group(); root.add(sq);
  const geo = new THREE.SphereGeometry(R, 48, 32); geo.scale(1, 0.88, 1);
  const bodyMat = toon(color);
  const body = new THREE.Mesh(geo, bodyMat); body.position.y = 0.88 * R; body.castShadow = true; sq.add(body); addOutline(body, 1.04);
  // calyx
  const leafMat = toon(0x3f8a3a);
  const calyx = new THREE.Group(); calyx.position.y = 0.88 * R * 2 - 0.02 * R; sq.add(calyx);
  for (let k = 0; k < 5; k++) { const l = new THREE.Mesh(new THREE.SphereGeometry(R * 0.22, 12, 8), leafMat); const a = k / 5 * Math.PI * 2 + 0.3; l.scale.set(1.5, 0.25, 0.55); l.position.set(Math.cos(a) * R * 0.26, 0, Math.sin(a) * R * 0.26); l.rotation.y = -a; calyx.add(l); }
  const stem = new THREE.Mesh(new THREE.CylinderGeometry(R * 0.05, R * 0.07, R * 0.25, 8), leafMat); stem.position.y = R * 0.12; calyx.add(stem);
  // face
  const face = new THREE.Group(); face.position.y = 0.88 * R; sq.add(face);
  const on = (az, el, r = R) => new THREE.Vector3(Math.sin(az) * Math.cos(el) * r, Math.sin(el) * r * 0.88, Math.cos(az) * Math.cos(el) * r);
  const white = new THREE.MeshBasicMaterial({ color: 0xffffff }); const black = new THREE.MeshBasicMaterial({ color: OUTLINE });
  const eyes = [];
  [-1, 1].forEach(s => {
    const eg = new THREE.Group(); eg.position.copy(on(s * 0.33, 0.22, R * 0.98)); eg.lookAt(eg.position.clone().multiplyScalar(2)); face.add(eg);
    const w = new THREE.Mesh(new THREE.SphereGeometry(R * 0.17, 20, 14), white); w.scale.z = 0.5; eg.add(w); addOutline(w, 1.12);
    const p = new THREE.Mesh(new THREE.SphereGeometry(R * 0.095, 16, 10), black); p.position.z = R * 0.07; p.scale.z = 0.5; eg.add(p);
    eyes.push({ eg, p });
  });
  const mouthGeo = new THREE.TorusGeometry(R * 0.2, R * 0.035, 8, 20, Math.PI);
  const mouth = new THREE.Mesh(mouthGeo, black); const mp = on(0, -0.12, R * 1.0); mouth.position.copy(mp); mouth.rotation.x = -0.12; face.add(mouth);
  const mOpen = new THREE.Mesh(new THREE.SphereGeometry(R * 0.16, 20, 12), new THREE.MeshBasicMaterial({ color: 0x5a1a22 })); mOpen.position.copy(on(0, -0.2, R * 0.97)); mOpen.lookAt(mOpen.position.clone().multiplyScalar(2)); mOpen.scale.set(1, 0.05, 0.35); face.add(mOpen); addOutline(mOpen, 1.15);
  const cheekMat = new THREE.MeshBasicMaterial({ color: 0xff7f86, transparent: true, opacity: 0 });
  const cheeks = [-1, 1].map(s => { const c = new THREE.Mesh(new THREE.SphereGeometry(R * 0.1, 14, 8), cheekMat); c.position.copy(on(s * 0.55, -0.02, R * 0.99)); c.lookAt(c.position.clone().multiplyScalar(2)); c.scale.z = 0.25; face.add(c); return c; });
  // arms (short tapered, mitten hands)
  const arms = [-1, 1].map(s => {
    const sh = new THREE.Group(); sh.position.set(s * R * 0.95, 0.88 * R * 0.95, 0); sq.add(sh);
    const a = new THREE.Mesh(new THREE.CylinderGeometry(R * 0.07, R * 0.05, R * 0.42, 8), leafMat); a.position.y = -R * 0.21; sh.add(a);
    const hnd = new THREE.Mesh(new THREE.SphereGeometry(R * 0.1, 12, 8), leafMat); hnd.position.y = -R * 0.45; hnd.scale.set(1, 1.1, 0.8); sh.add(hnd); addOutline(hnd, 1.12);
    sh.castShadow = true; return { sh, s };
  });
  // extras
  if (kind === 'dad') {
    const mus = new THREE.MeshBasicMaterial({ color: 0x4a2b1c });
    [-1, 1].forEach(s => { const m = new THREE.Mesh(new THREE.SphereGeometry(R * 0.14, 14, 8), mus); m.scale.set(1.5, 0.55, 0.5); m.position.copy(on(s * 0.13, 0.02, R * 1.0)); m.rotation.z = s * 0.25; face.add(m); });
  }
  if (kind === 'mom') {
    const bowMat = toon(0xffd23f);
    [-1, 1].forEach(s => { const b = new THREE.Mesh(new THREE.ConeGeometry(R * 0.14, R * 0.3, 12), bowMat); b.rotation.z = s * Math.PI / 2; b.position.set(s * R * 0.16 + R * 0.35, R * 1.68, R * 0.25); calyx.parent.add(b); addOutline(b, 1.1); });
  }
  [body, ...calyx.children].forEach(m => m.castShadow = true);
  return { root, sq, body, bodyMat, eyes, mouth, mOpen, cheeks, cheekMat, arms, R, kind };
}

const dad = makeTomato({ R: 0.55, color: 0xe4572e, kind: 'dad' });
const mom = makeTomato({ R: 0.47, color: 0xea5f3a, kind: 'mom' });
const baby = makeTomato({ R: 0.32, color: 0x8cc152, kind: 'baby' });
const chars = { dad, mom, baby };

// sparkles & steam
const sparkMat = new THREE.MeshBasicMaterial({ color: 0xffd23f });
const sparks = []; const srand = mulberry32(77);
for (let i = 0; i < 16; i++) { const m = new THREE.Mesh(new THREE.OctahedronGeometry(0.07), sparkMat); scene.add(m); sparks.push({ m, a: srand() * 6.28, r: 0.35 + srand() * 0.35, d: i * 0.07, sp: 0.6 + srand() * 0.5 }); }
const steamMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0 });
const steams = [0, 1, 2].map(i => { const m = new THREE.Mesh(new THREE.SphereGeometry(0.16, 16, 10), steamMat.clone()); scene.add(m); return { m, d: i * 0.22 }; });

// ---------- motion ----------
function hopState(name, t) {
  const hops = TL.hops[name]; let p = { ...TL.start[name] }; let y = 0, sy = 1, dir = 0;
  for (const h of hops) {
    if (t < h.t0 - 0.14) break;
    if (t < h.t0) { const k = prog(t, h.t0 - 0.14, h.t0); sy = 1 - 0.18 * Math.sin(k * Math.PI / 2); break; }
    if (t < h.t1) {
      const k = prog(t, h.t0, h.t1);
      dir = Math.sign(h.x - p.x) * (Math.abs(h.x - p.x) > 0.05 ? 1 : 0);
      p = { x: lerp(p.x, h.x, easeIO(k) * 0.3 + k * 0.7), z: lerp(p.z, h.z, k) };
      y = h.h * 4 * k * (1 - k); sy = 1 + 0.12 * Math.sin(k * Math.PI); return { ...p, y, sy, dir };
    }
    p = { x: h.x, z: h.z };
    if (t < h.t1 + 0.22) { const k = prog(t, h.t1, h.t1 + 0.22); sy = 1 - 0.22 * Math.sin(k * Math.PI) * (1 - k * 0.3); }
  }
  return { ...p, y, sy, dir };
}

const cBaby0 = new THREE.Color(0x8cc152), cBaby1 = new THREE.Color(0xf39c3d), cBaby2 = new THREE.Color(0xe4572e);
const cDad = new THREE.Color(0xe4572e), cDadHot = new THREE.Color(0xc4213f);

function talk(who, t) {
  for (const v of TL.voice) { if (v.who !== who) continue; const L = LIPS[v.id]; const i = Math.floor((t - v.t) * TL.fps); if (i >= 0 && i < L.length) { const f = (t - v.t) * TL.fps - i; return L[i] * (1 - f) + (L[i + 1] ?? 0) * f; } }
  return 0;
}
function blink(t, off) { const ph = ((t + off) % 3.3); return ph < 0.12 ? Math.abs(ph - 0.06) / 0.06 * 0.9 + 0.1 : 1; }

function poseChars(t) {
  for (const [name, c] of Object.entries(chars)) {
    const s = hopState(name, t);
    c.root.position.set(s.x, s.y, s.z);
    c.sq.scale.set(1 + (1 - s.sy) * 0.6, s.sy, 1 + (1 - s.sy) * 0.6);
    // facing: toward travel direction, otherwise toward camera
    let ry = s.dir * 0.55;
    c.root.rotation.y = ry;
    // idle breathing
    const br = 1 + 0.015 * Math.sin(t * 2.2 + c.R * 10);
    c.body.scale.set(br, 1 / br, br);
    // eyes
    const b = blink(t, c.R * 7);
    let lx = 0, ly = 0;
    c.eyes.forEach(e => { e.eg.scale.y = b; });
    c.armL = 0; // default arm swing
    let armUp = 0.25 + 0.08 * Math.sin(t * 3 + c.R * 5);
    if (s.y > 0.01) armUp = 0.9;
    let smile = true;
    if (name === 'baby') {
      // color change
      const k = prog(t, TL.colorChange[0], TL.colorChange[1]);
      const col = k < 0.5 ? cBaby0.clone().lerp(cBaby1, ease(k * 2)) : cBaby1.clone().lerp(cBaby2, ease(k * 2 - 1));
      c.bodyMat.color.copy(col);
      smile = t >= TL.babyHappyAt || t < 4.0 || (t > 14.7 && t < 19.0);
      if (t >= TL.sadWindow[0] && t < TL.sadWindow[1]) { ly = -0.6; armUp = 0.05; c.sq.rotation.x = 0.12 * (1 - ease(prog(t, 13.4, 14.0))); if (t > 10.0 && t < 13.4) { lx = 0.7; ly = 0.1; } } else c.sq.rotation.x = 0;
      if (t >= TL.lookSun[0] && t < TL.lookSun[1]) { const q = ease(prog(t, TL.lookSun[0], TL.lookSun[0] + 0.6)); lx = q; ly = 0.7 * q; c.root.rotation.y = 0.5 * ease(prog(t, TL.lookSun[0] + 0.2, TL.lookSun[0] + 0.8)); if (t > 14.9) armUp = 0.9 + 0.1 * Math.sin(t * 7); }
      if (t >= 24.1 && t < 30.8) { const h = TL.babyHappyAt; ly = 0.5 * (1 - ease(prog(t, h - 0.4, h + 0.2))); lx = 0.3 * (1 - ease(prog(t, h - 0.4, h + 0.2))); if (t > h) armUp = 1.3 + 0.15 * Math.sin(t * 6); }
      c.cheekMat.opacity = 0.85 * ease(prog(t, TL.babyHappyAt, TL.babyHappyAt + 0.6));
    }
    if (name === 'dad') {
      const k = ease(prog(t, TL.dadBlush[0], TL.dadBlush[1]));
      c.bodyMat.color.copy(cDad.clone().lerp(cDadHot, k));
      c.cheekMat.opacity = 0.95 * k;
      if (t > 30.5 && t < 33.7) lx = 0.8; if (t > 38.6 && t < 40.9) { lx = -0.3; ly = -0.4; armUp = 0.15; }
    }
    if (name === 'mom') { c.cheekMat.opacity = 0.6; if (t > 30.5 && t < 32.9) lx = 0.8; if (t > 10.0 && t < 13.4) { lx = -0.8; ly = -0.3; } }
    // reunion look at baby / hug
    if (t > 33.7 && name !== 'baby' && !(name === 'dad' && t > 38.6 && t < 40.9)) { lx = name === 'dad' ? -0.7 : 0.7; }
    if (name === 'baby' && t > 34.5 && t < 42.5) { lx = t > 36.8 && t < 38.6 ? -0.6 : 0.6; ly = 0.25; }
    const hk = ease(prog(t, TL.hug[0], TL.hug[0] + 0.3)) * (1 - ease(prog(t, TL.hug[1], TL.hug[1] + 0.4)));
    if (hk > 0) {
      armUp = lerp(armUp, 1.45, hk);
      const lean = name === 'dad' ? -1 : name === 'mom' ? 1 : 0;
      c.root.position.x += lean * 0.06 * hk; c.sq.rotation.z = -lean * 0.12 * hk;
      if (name === 'baby') { c.sq.scale.x *= 1 - 0.08 * hk; }
    } else if (name !== 'baby') c.sq.rotation.z = 0;
    c.eyes.forEach(e => { e.p.position.x = lx * c.R * 0.05; e.p.position.y = ly * c.R * 0.06; });
    c.mouth.rotation.z = smile ? Math.PI : 0;
    const amp = talk(name, t); c.mOpen.visible = amp > 0.03; c.mOpen.scale.y = 0.05 + amp * 0.75; c.mOpen.scale.x = 1 - amp * 0.2; c.sq.scale.y *= 1 + amp * 0.03;
    c.mouth.position.y = (smile ? -0.12 : -0.22) * c.R * 0.88;
    c.arms.forEach(a => { a.sh.rotation.z = a.s * armUp; });
  }
}

function poseFX(t) {
  // sparkles around baby
  const bp = baby.root.position;
  sparks.forEach(s => {
    const k = prog(t, TL.sparkles[0] + s.d, TL.sparkles[0] + s.d + 1.1);
    const vis = k > 0 && k < 1;
    s.m.visible = vis;
    if (vis) { const a = s.a + k * 2; s.m.position.set(bp.x + Math.cos(a) * s.r, 0.3 + k * 1.1 * s.sp, bp.z + Math.sin(a) * s.r * 0.6 + 0.2); s.m.scale.setScalar(Math.sin(k * Math.PI) * 0.85); s.m.rotation.y = k * 6; }
  });
  const dp = dad.root.position;
  steams.forEach(s => {
    const k = prog(t, TL.steam[0] + s.d, TL.steam[0] + s.d + 0.9);
    s.m.visible = k > 0 && k < 1;
    s.m.position.set(dp.x + Math.sin(k * 5 + s.d * 9) * 0.12, dad.R * 2 + 0.15 + k * 0.9, dp.z);
    s.m.scale.setScalar(0.6 + k * 1.3); s.m.material.opacity = 0.9 * Math.sin(k * Math.PI);
  });
  flowers.forEach(f => { f.g.rotation.z = 0.06 * Math.sin(t * 1.6 + f.ph); });
  tufts.forEach(f => { f.m.rotation.z = 0.12 * Math.sin(t * 2 + f.ph); });
  clouds.forEach(c => { c.g.position.x = c.x0 + t * 0.25; });
}

// ---------- cameras ----------
const cam = new THREE.PerspectiveCamera(35, W / H, 0.1, 300);
const camB = new THREE.PerspectiveCamera(35, W / H, 0.1, 300);
const V = (x, y, z) => new THREE.Vector3(x, y, z);
function shotCam(name, t, c) {
  const S = TL.shots.find(s => s.name === name); const k = prog(t, S.t0, S.t1);
  const drift = V(Math.sin(t * 0.7) * 0.04, Math.sin(t * 0.9 + 1) * 0.03, 0);
  let p, tg;
  switch (name) {
    case 'wide': p = V(0.2, 3.0, 14).lerp(V(-0.6, 2.4, 11.8), ease(k)); tg = V(-0.8, 1.2, 0); break;
    case 'family': p = V(-2.2, 1.5, 6.2).lerp(V(-2.5, 1.35, 5.4), ease(k)); tg = V(-2.55, 0.65, 0.2); break;
    case 'babyClose': p = V(-2.9, 0.95, 4.1).lerp(V(-2.75, 0.85, 3.6), ease(k)); tg = V(-2.45, 0.45, 0.5); break;
    case 'sunny': p = V(-0.4, 1.3, 5.6).lerp(V(0.0, 1.25, 5.3), ease(k)); tg = V(2.6, 0.55, -0.3); break;
    case 'track': { const bx = baby.root.position.x; const cx = clamp(bx, -1.9, 1.9) + 0.3; p = V(cx, 1.45, 6.4); tg = V(cx, 0.6, 0); break; }
    case 'sunClose': p = V(2.55, 0.8, 3.1).lerp(V(2.45, 0.72, 2.5), ease(k)); tg = V(2.4, 0.4, 0); break;
    case 'reunion': p = V(1.9, 1.6, 7.6).lerp(V(2.3, 1.45, 6.6), ease(k)); tg = V(2.0, 0.65, 0.3); break;
    case 'trioClose': p = V(2.45, 1.05, 4.6).lerp(V(2.45, 1.0, 4.15), ease(k)); tg = V(2.45, 0.6, 0.1); break;
    case 'dadClose': p = V(3.05, 1.35, 4.0).lerp(V(3.1, 1.3, 3.6), ease(k)); tg = V(3.25, 1.05, 0.1); break;
    case 'trioWide': p = V(2.3, 1.3, 5.6).lerp(V(2.3, 1.35, 6.0), ease(k)); tg = V(2.4, 0.65, 0.1); break;
    case 'outro': p = V(2.4, 1.5, 6.6).lerp(V(1.6, 3.6, 15), ease(k)); tg = V(2.0, 0.8 + k * 0.8, 0); break;
  }
  c.position.copy(p.add(drift)); c.lookAt(tg); return { p, tg };
}

// ---------- post ----------
const rtOpts = { samples: 4, type: THREE.HalfFloatType };
const rtA = new THREE.WebGLRenderTarget(W, H, rtOpts), rtB = new THREE.WebGLRenderTarget(W, H, rtOpts);
const post = new THREE.ShaderMaterial({
  uniforms: { tA: { value: rtA.texture }, tB: { value: rtB.texture }, mixB: { value: 0 }, blur: { value: 0 }, seed: { value: 0 }, fade: { value: 0 } },
  vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy,0.,1.); }`,
  fragmentShader: `uniform sampler2D tA, tB; uniform float mixB, blur, seed, fade; varying vec2 vUv;
    float hash(vec2 p){ return fract(sin(dot(p, vec2(12.9898,78.233)) + seed*0.7123) * 43758.5453); }
    vec3 samp(sampler2D t, vec2 uv){ if(blur < 0.001) return texture2D(t, uv).rgb; vec3 c = vec3(0.);
      for(int i=-6;i<=6;i++){ c += texture2D(t, uv + vec2(float(i)*blur/6.,0.)).rgb; } return c/13.; }
    vec3 l2s(vec3 c){ c = max(c, 0.); return mix(c*12.92, 1.055*pow(c, vec3(1./2.4)) - .055, step(.0031308, c)); }
    void main(){ vec3 c = samp(tA, vUv); if(mixB > 0.) c = mix(c, samp(tB, vUv), mixB);
      c = l2s(c);
      float d = distance(vUv, vec2(.5)); c *= mix(1., .82, smoothstep(.45, .85, d));
      c += (hash(vUv*vec2(1920.,1080.)) - .5) * .035;
      c = mix(c, vec3(.965,.92,.85), fade);
      gl_FragColor = vec4(c,1.); }`,
  depthTest: false, depthWrite: false
});
const postScene = new THREE.Scene(); const postCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
postScene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), post));

const titleEl = document.getElementById('title');

function renderAt(t) {
  t = clamp(t, 0, TL.duration - 1e-4);
  poseChars(t); poseFX(t);
  const idx = TL.shots.findIndex(s => t >= s.t0 && t < s.t1);
  const S = TL.shots[idx];
  shotCam(S.name, t, cam);
  let mixB = 0, blur = 0;
  // dissolve in: blend previous shot over first 0.6s
  if (S.trans === 'dissolve' && idx > 0 && t < S.t0 + 0.6) {
    const P = TL.shots[idx - 1]; shotCam(P.name, t, camB);
    mixB = 1 - ease(prog(t, S.t0, S.t0 + 0.6));
  }
  // whip: blur around the cut
  const whipShot = TL.shots.find(s => s.trans === 'whip');
  const wd = Math.abs(t - whipShot.t0);
  if (wd < 0.22) {
    blur = 0.06 * (1 - wd / 0.22);
    // swing camera direction into/out of the cut
    const k = (t - whipShot.t0) / 0.22; // -1..1
    cam.rotateY(k < 0 ? -(1 + k) * 0.5 : (1 - k) * 0.5);
  }
  renderer.setRenderTarget(rtA); renderer.render(scene, cam);
  if (mixB > 0) { renderer.setRenderTarget(rtB); renderer.render(scene, camB); }
  renderer.setRenderTarget(null);
  post.uniforms.mixB.value = mixB; post.uniforms.blur.value = blur;
  post.uniforms.seed.value = Math.floor(t * TL.fps) % 97;
  post.uniforms.fade.value = 1 - ease(prog(t, 0, 0.5)) + ease(prog(t, TL.duration - 0.7, TL.duration));
  renderer.render(postScene, postCam);
  // titles
  let op = 0, txt = '';
  for (const ti of TL.titles) { if (t >= ti.in - 0.01 && t < ti.out) { txt = ti.text; op = ease(prog(t, ti.in, ti.in + 0.7)) * (1 - ease(prog(t, ti.out - 0.6, ti.out))); } }
  titleEl.textContent = txt; titleEl.style.opacity = op;
  titleEl.style.transform = `translate(-50%, ${(1 - op) * 18}px)`;
}

window.renderAt = renderAt;
window.ready = document.fonts.ready.then(() => document.fonts.load('900 100px Cairo')).then(() => { renderAt(0.6); return true; });

// ---------- playback ----------
const audio = document.getElementById('snd');
const hint = document.getElementById('hint');
let playing = false;
function loop() { if (!playing) return; renderAt(audio.currentTime); if (audio.ended) { playing = false; hint.style.display = 'flex'; return; } requestAnimationFrame(loop); }
function toggle() {
  if (!audio) return;
  if (playing) { audio.pause(); playing = false; hint.style.display = 'flex'; return; }
  if (audio.ended || audio.currentTime >= TL.duration - 0.05) audio.currentTime = 0;
  audio.play(); playing = true; hint.style.display = 'none'; loop();
}
if (audio) {
  document.addEventListener('click', toggle);
  document.addEventListener('keydown', e => { if (e.code === 'Space') { e.preventDefault(); toggle(); } });
}
