import * as THREE from 'three';
import TL from './timeline.json';
import LIPS from './lips.json';

const W = 1920, H = 1080, OUTLINE = 0x2a2230, FPS = TL.fps;
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const lerp = (a, b, k) => a + (b - a) * k;
const ease = k => { k = clamp(k); return k * k * (3 - 2 * k); };
const easeIO = k => { k = clamp(k); return k < .5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2; };
const backOut = k => { k = clamp(k); const c = 1.9; return 1 + (c + 1) * Math.pow(k - 1, 3) + c * Math.pow(k - 1, 2); };
const prog = (t, a, b) => clamp((t - a) / (b - a));
function mulberry32(a) { return function () { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const rand = mulberry32(2026);
const C = TL.cues, FLY = TL.fly, SH = TL.shots;
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const lip = (who, t) => { const a = LIPS[who], f = t * FPS, i = Math.floor(f); if (i < 0 || i >= a.length - 1) return 0; return lerp(a[i], a[i + 1], f - i); };

// ---------- renderer ----------
const canvas = document.getElementById('c');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true });
renderer.setPixelRatio(1); renderer.setSize(W, H, false);
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
const scene = new THREE.Scene();
scene.background = new THREE.Color(0xf6e7c8);
const camera = new THREE.PerspectiveCamera(38, W / H, 0.05, 100);

const gradTex = new THREE.DataTexture(new Uint8Array([95, 175, 255]), 3, 1, THREE.RedFormat);
gradTex.minFilter = gradTex.magFilter = THREE.NearestFilter; gradTex.needsUpdate = true;
const toon = (c, extra = {}) => new THREE.MeshToonMaterial({ color: c, gradientMap: gradTex, ...extra });
const outlineMat = new THREE.MeshBasicMaterial({ color: OUTLINE, side: THREE.BackSide });
function outline(m, s = 1.06) { const o = new THREE.Mesh(m.geometry, outlineMat); o.scale.setScalar(s); m.add(o); return m; }
function mesh(geo, mat, parent, pos = [0, 0, 0], shadow = true) { const m = new THREE.Mesh(geo, mat); m.position.set(...pos); m.castShadow = shadow; m.receiveShadow = true; (parent || scene).add(m); return m; }
const dark = new THREE.MeshBasicMaterial({ color: OUTLINE }), white = toon(0xffffff);

// ---------- lights ----------
const sun = new THREE.DirectionalLight(0xfff0d2, 2.4);
sun.position.set(-5, 8, 5); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, { left: -7, right: 7, top: 6, bottom: -4, near: 1, far: 25 });
sun.shadow.bias = -0.0006; sun.shadow.radius = 5; scene.add(sun);
scene.add(new THREE.HemisphereLight(0xfff4e4, 0xd9b58a, 1.45));
const stoveGlow = new THREE.PointLight(0xff8a3c, 0, 3, 2); scene.add(stoveGlow);

// ---------- kitchen set ----------
const TOP = 1.0; // counter top height
mesh(new THREE.PlaneGeometry(30, 12), toon(0xf6e7c8), null, [0, 4, -1.6], false); // wall
// tiles band
for (let i = 0; i < 26; i++) for (let j = 0; j < 4; j++) mesh(new THREE.BoxGeometry(0.46, 0.46, 0.04), toon((i + j) % 2 ? 0xffffff : 0xcfe6f2), null, [-6 + i * 0.48, TOP + 0.3 + j * 0.48, -1.56], false);
// window with sky
const win = new THREE.Group(); win.position.set(-1.6, 3.2, -1.55); scene.add(win);
mesh(new THREE.PlaneGeometry(2.6, 1.6), new THREE.MeshBasicMaterial({ color: 0x9cc8ee }), win, [0, 0, 0.01], false);
mesh(new THREE.CircleGeometry(0.28, 24), new THREE.MeshBasicMaterial({ color: 0xffe9a8 }), win, [0.7, 0.35, 0.02], false);
[[0, 0.84, 2.8, 0.1], [0, -0.84, 2.8, 0.1], [0, 0, 0.08, 1.7]].forEach(([x, y, w, h]) => mesh(new THREE.BoxGeometry(w, h, 0.1), toon(0xd9a05b), win, [x, y, 0.05]));
[-1.34, 1.34].forEach(x => mesh(new THREE.BoxGeometry(0.1, 1.78, 0.1), toon(0xd9a05b), win, [x, 0, 0.05]));
// shelf with jars
mesh(new THREE.BoxGeometry(3.2, 0.08, 0.4), toon(0xb07a45), null, [2.6, 3.3, -1.35]);
[[1.4, 0xe4572e], [2.0, 0xffd23f], [2.6, 0x6aa84f], [3.2, 0x35508a], [3.8, 0xd9a05b]].forEach(([x, c]) => { outline(mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.38, 18), toon(c), null, [x, 3.53, -1.35]), 1.05); mesh(new THREE.CylinderGeometry(0.17, 0.17, 0.07, 18), toon(0x8a5a3b), null, [x, 3.75, -1.35]); });
// hanging utensils
[[-3.9, 0.9], [-3.4, 1.1], [-2.9, 0.85]].forEach(([x, l]) => { mesh(new THREE.CylinderGeometry(0.025, 0.025, l, 8), toon(0x8a5a3b), null, [x, 3.9 - l / 2, -1.45]); outline(mesh(new THREE.SphereGeometry(0.13, 14, 10), toon(0xb8c0c8), null, [x, 3.9 - l, -1.45]), 1.06).scale.set(1, 1.3, 0.4); });
mesh(new THREE.BoxGeometry(2, 0.06, 0.06), toon(0x8a5a3b), null, [-3.4, 3.9, -1.48]);
// counter
outline(mesh(new THREE.BoxGeometry(11, 0.14, 2.2), toon(0xd9a05b), null, [0, TOP - 0.07, -0.45]), 1.003);
mesh(new THREE.BoxGeometry(11, TOP - 0.14, 2.0), toon(0x35508a), null, [0, (TOP - 0.14) / 2, -0.5]);
for (let i = 0; i < 6; i++) { mesh(new THREE.BoxGeometry(1.7, 0.7, 0.02), toon(0x3f5c9a), null, [-4.4 + i * 1.78, 0.45, 0.51]); mesh(new THREE.SphereGeometry(0.05, 10, 8), toon(0xffd23f), null, [-4.4 + i * 1.78, 0.62, 0.53]); }
mesh(new THREE.PlaneGeometry(30, 10), toon(0xe8d3b0), null, [0, 0, 2], false).rotation.x = -Math.PI / 2;
// stove block + burner
const POT = V(2.2, TOP, -0.35);
outline(mesh(new THREE.BoxGeometry(1.7, 0.08, 1.4), toon(0x5a5f6b), null, [POT.x, TOP + 0.04, POT.z]), 1.01);
mesh(new THREE.TorusGeometry(0.38, 0.04, 8, 28), toon(0x2f323a), null, [POT.x, TOP + 0.1, POT.z]).rotation.x = Math.PI / 2;
const flames = [];
for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2; const f = mesh(new THREE.ConeGeometry(0.05, 0.16, 8), new THREE.MeshBasicMaterial({ color: i % 2 ? 0x4aa3ff : 0xff9a3c }), null, [POT.x + Math.cos(a) * 0.36, TOP + 0.16, POT.z + Math.sin(a) * 0.36], false); flames.push(f); }

// ---------- pot ----------
const pot = new THREE.Group(); pot.position.set(POT.x, TOP + 0.1, POT.z); scene.add(pot);
const potProf = [V(0.001, 0, 0), V(0.55, 0, 0), V(0.6, 0.05, 0), V(0.6, 0.62, 0), V(0.66, 0.66, 0), V(0.66, 0.7, 0), V(0.56, 0.7, 0), V(0.54, 0.62, 0), V(0.54, 0.06, 0), V(0.001, 0.06, 0)].map(v => new THREE.Vector2(v.x, v.y));
outline(mesh(new THREE.LatheGeometry(potProf, 40), toon(0xb8c0c8, { side: THREE.DoubleSide }), pot), 1.03);
[-1, 1].forEach(s => outline(mesh(new THREE.TorusGeometry(0.11, 0.035, 8, 16, Math.PI), toon(0x2f323a), pot, [0.66 * s, 0.55, 0]), 1.08).rotation.set(0, 0, s > 0 ? -Math.PI / 2 : Math.PI / 2));
const liquid = mesh(new THREE.CircleGeometry(0.535, 36), toon(0xe8c04a), pot, [0, 0.1, 0], false); liquid.rotation.x = -Math.PI / 2;
const riceInPot = mesh(new THREE.SphereGeometry(0.5, 28, 14, 0, Math.PI * 2, 0, Math.PI / 2), toon(0xf7efd8), pot, [0, 0.3, 0], false); riceInPot.scale.y = 0.35;
const bubbles = []; for (let i = 0; i < 14; i++) { const b = mesh(new THREE.SphereGeometry(0.045, 10, 8), toon(0xfff4dc), pot, [0, 0, 0], false); b.userData = { a: rand() * 6.28, r: rand() * 0.42, ph: rand(), sp: 1.6 + rand() * 1.5 }; bubbles.push(b); }
// lid
const lid = new THREE.Group(); scene.add(lid);
outline(mesh(new THREE.SphereGeometry(0.68, 32, 12, 0, Math.PI * 2, 0, Math.PI / 2), toon(0xc9d0d8), lid), 1.03).scale.y = 0.28;
outline(mesh(new THREE.SphereGeometry(0.09, 14, 10), toon(0x2f323a), lid, [0, 0.21, 0]), 1.08);
const LID_REST = V(3.35, TOP + 0.02, -0.75);
// steam puffs
const puffMat = [0, 1].map(i => new THREE.MeshBasicMaterial({ color: i ? 0xffc27a : 0xffffff, transparent: true, opacity: 0.6, depthWrite: false }));
const puffs = []; for (let i = 0; i < 16; i++) { const m = mesh(new THREE.SphereGeometry(0.12, 12, 10), puffMat[0], null, [0, 0, 0], false); m.userData = { ph: i / 16, x: (rand() - .5) * 0.6, z: (rand() - .5) * 0.4, s: 0.7 + rand() * 0.8 }; puffs.push(m); }
// water jug and stream
const jug = new THREE.Group(); scene.add(jug);
outline(mesh(new THREE.CylinderGeometry(0.2, 0.24, 0.5, 18), toon(0x8fd3ff, { transparent: true, opacity: 0.85 }), jug, [0, 0, 0]), 1.05);
mesh(new THREE.ConeGeometry(0.08, 0.16, 10), toon(0x8fd3ff), jug, [0.24, 0.2, 0]).rotation.z = -Math.PI / 2;
const stream = mesh(new THREE.CylinderGeometry(0.05, 0.07, 1, 12), new THREE.MeshBasicMaterial({ color: 0x9fdcff, transparent: true, opacity: 0.85 }), null, [0, 0, 0], false);

// ---------- ingredients (row on the counter, named right to left) ----------
const ROWZ = 0.15, rowX = i => 0.6 - i * 0.62;
function ing(build) { const g = new THREE.Group(); scene.add(g); build(g); return g; }
const ingr = {
  rice: ing(g => { outline(mesh(new THREE.BoxGeometry(0.34, 0.46, 0.22), toon(0xfdf6e3), g, [0, 0.23, 0]), 1.05); mesh(new THREE.BoxGeometry(0.35, 0.14, 0.23), toon(0xe4572e), g, [0, 0.27, 0]); }),
  chicken: ing(g => { outline(mesh(new THREE.SphereGeometry(0.17, 18, 14), toon(0xe0a060), g, [0, 0.16, 0]), 1.06).scale.set(1.3, 1, 1); outline(mesh(new THREE.CylinderGeometry(0.035, 0.045, 0.24, 8), toon(0xfff3dc), g, [0.26, 0.2, 0]), 1.1).rotation.z = 1.2; }),
  onion: ing(g => { outline(mesh(new THREE.SphereGeometry(0.17, 20, 16), toon(0x9b4a8c), g, [0, 0.17, 0]), 1.06); mesh(new THREE.ConeGeometry(0.05, 0.12, 8), toon(0x6aa84f), g, [0, 0.38, 0]); }),
  tomato: ing(g => { outline(mesh(new THREE.SphereGeometry(0.18, 20, 16), toon(0xe4572e), g, [0, 0.17, 0]), 1.06).scale.y = 0.85; mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.03, 6), toon(0x3f8f3a), g, [0, 0.33, 0]); }),
  garlic: ing(g => { outline(mesh(new THREE.SphereGeometry(0.13, 16, 12), toon(0xfbf6ee), g, [0, 0.13, 0]), 1.07); mesh(new THREE.ConeGeometry(0.04, 0.1, 8), toon(0xf1e6cf), g, [0, 0.28, 0]); }),
  spices: ing(g => { outline(mesh(new THREE.CylinderGeometry(0.2, 0.14, 0.12, 18), toon(0xffffff), g, [0, 0.06, 0]), 1.06); mesh(new THREE.SphereGeometry(0.17, 18, 8, 0, Math.PI * 2, 0, Math.PI / 2), toon(0xc8641e), g, [0, 0.1, 0]).scale.y = 0.5; }),
  oil: ing(g => { outline(mesh(new THREE.CylinderGeometry(0.1, 0.12, 0.42, 14), toon(0xffd23f, { transparent: true, opacity: 0.92 }), g, [0, 0.21, 0]), 1.06); mesh(new THREE.CylinderGeometry(0.04, 0.05, 0.1, 10), toon(0x6aa84f), g, [0, 0.47, 0]); })
};
const ORDER = ['rice', 'chicken', 'onion', 'tomato', 'garlic', 'spices', 'oil'];
ORDER.forEach((k, i) => ingr[k].userData.home = V(rowX(i), TOP, ROWZ));

// rice bowl character (says "let me rest")
const bowl = new THREE.Group(); scene.add(bowl);
const BOWL_HOME = V(-2.6, TOP, -0.35);
const bowlProf = []; for (let i = 0; i <= 12; i++) { const a = i / 12 * Math.PI / 2; bowlProf.push(new THREE.Vector2(0.18 + Math.sin(a) * 0.42, 0.42 - Math.cos(a) * 0.42 + 0.02)); }
outline(mesh(new THREE.LatheGeometry(bowlProf, 36), toon(0x35508a, { side: THREE.DoubleSide }), bowl), 1.03);
const bowlWater = mesh(new THREE.CircleGeometry(0.58, 32), toon(0x9fdcff, { transparent: true, opacity: 0.8 }), bowl, [0, 0.36, 0], false); bowlWater.rotation.x = -Math.PI / 2;
const bowlRice = mesh(new THREE.SphereGeometry(0.52, 28, 12, 0, Math.PI * 2, 0, Math.PI / 2), toon(0xfdf8ea), bowl, [0, 0.3, 0], false); bowlRice.scale.y = 0.45;
const bowlFace = new THREE.Group(); bowlFace.position.set(0, 0.47, 0.2); bowl.add(bowlFace);
const bowlEyes = [-1, 1].map(s => { const e = mesh(new THREE.SphereGeometry(0.05, 12, 10), dark, bowlFace, [0.12 * s, 0.03, 0.24], false); return e; });
const bowlMouth = mesh(new THREE.SphereGeometry(0.05, 12, 10), toon(0x8a2c2c), bowlFace, [0, -0.06, 0.25], false);

// ---------- characters ----------
function eyesOn(parent, y, z, sep, r = 0.09) { return [-1, 1].map(s => { const e = new THREE.Group(); e.position.set(sep * s, y, z); parent.add(e); mesh(new THREE.SphereGeometry(r, 18, 14), white, e, [0, 0, 0], false).scale.z = 0.6; mesh(new THREE.SphereGeometry(r * 0.52, 14, 10), dark, e, [0, 0, r * 0.45], false); return e; }); }
function limb(parent, x, y, color, hand) { const p = new THREE.Group(); p.position.set(x, y, 0); parent.add(p); outline(mesh(new THREE.CylinderGeometry(0.06, 0.045, 0.28, 10), toon(color), p, [0, -0.14, 0]), 1.08); outline(mesh(new THREE.SphereGeometry(0.08, 14, 12), toon(hand), p, [0, -0.3, 0]), 1.07); return p; }

// Chef Razzouz: a big rice grain with a chef hat and mustache
const chef = new THREE.Group(); scene.add(chef);
const chefRig = new THREE.Group(); chef.add(chefRig);
const cBody = outline(mesh(new THREE.SphereGeometry(0.4, 32, 24), toon(0xfbf4e2), chefRig, [0, 0.62, 0]), 1.04); cBody.scale.set(0.95, 1.45, 0.9);
mesh(new THREE.BoxGeometry(0.5, 0.36, 0.05), toon(0xe4572e), chefRig, [0, 0.42, 0.34]).rotation.x = -0.12; // apron
const cHead = new THREE.Group(); cHead.position.set(0, 0.86, 0.27); chefRig.add(cHead);
const cEyes = eyesOn(cHead, 0.1, 0.06, 0.13, 0.095);
const cBrows = [-1, 1].map(s => mesh(new THREE.BoxGeometry(0.13, 0.03, 0.03), dark, cHead, [0.13 * s, 0.25, 0.1], false));
[-1, 1].forEach(s => { const m = mesh(new THREE.SphereGeometry(0.09, 14, 10), dark, cHead, [0.08 * s, -0.08, 0.12], false); m.scale.set(1.3, 0.45, 0.6); m.rotation.z = 0.35 * s; });
const cMouth = mesh(new THREE.SphereGeometry(0.07, 14, 10), toon(0x8a2c2c), cHead, [0, -0.17, 0.1], false);
const hat = new THREE.Group(); hat.position.set(0, 1.18, 0); chefRig.add(hat);
outline(mesh(new THREE.CylinderGeometry(0.27, 0.27, 0.22, 24), white, hat, [0, 0, 0]), 1.04);
[[0, 0.26, 0, 0.27], [-0.17, 0.2, 0, 0.19], [0.17, 0.2, 0, 0.19], [0, 0.2, 0.14, 0.18]].forEach(([x, y, z, r]) => outline(mesh(new THREE.SphereGeometry(r, 18, 14), white, hat, [x, y, z]), 1.04));
const cArmL = limb(chefRig, -0.36, 0.78, 0xfbf4e2, 0xffffff), cArmR = limb(chefRig, 0.36, 0.78, 0xfbf4e2, 0xffffff);
const cLegL = limb(chefRig, -0.14, 0.18, 0x35508a, 0x5a3a2a), cLegR = limb(chefRig, 0.14, 0.18, 0x35508a, 0x5a3a2a);
cLegL.scale.setScalar(0.6); cLegR.scale.setScalar(0.6);
// wooden spoon in right hand
const spoon = new THREE.Group(); spoon.position.set(0, -0.3, 0.05); cArmR.add(spoon);
outline(mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.6, 8), toon(0xb07a45), spoon, [0, -0.2, 0.1]), 1.1).rotation.x = 0.5;
outline(mesh(new THREE.SphereGeometry(0.07, 12, 10), toon(0xb07a45), spoon, [0, -0.47, 0.25]), 1.08).scale.set(1, 1.4, 0.4);

// Bahara: a spice jar with a red lid and lashes
const spice = new THREE.Group(); scene.add(spice);
const sRig = new THREE.Group(); spice.add(sRig);
outline(mesh(new THREE.CylinderGeometry(0.3, 0.32, 0.72, 28), toon(0xe0602a), sRig, [0, 0.36, 0]), 1.04);
mesh(new THREE.CylinderGeometry(0.31, 0.31, 0.18, 28), toon(0xffd23f), sRig, [0, 0.3, 0]);
outline(mesh(new THREE.CylinderGeometry(0.31, 0.31, 0.14, 28), toon(0xb3261e), sRig, [0, 0.79, 0]), 1.05);
const sHead = new THREE.Group(); sHead.position.set(0, 0.56, 0.27); sRig.add(sHead);
const sEyes = eyesOn(sHead, 0.02, 0.02, 0.11, 0.085);
const sLash = [-1, 1].map(s => { const g = new THREE.Group(); sHead.add(g); for (let j = 0; j < 3; j++) { const l = mesh(new THREE.BoxGeometry(0.06, 0.018, 0.02), dark, g, [0.11 * s + (0.05 + j * 0.012) * s, 0.06 + j * 0.03, 0.06], false); l.rotation.z = (0.2 + j * 0.35) * s; } return g; });
const sBrows = [-1, 1].map(s => mesh(new THREE.BoxGeometry(0.1, 0.025, 0.02), dark, sHead, [0.11 * s, 0.16, 0.07], false));
const sMouth = mesh(new THREE.SphereGeometry(0.055, 12, 10), toon(0x8a2c2c), sHead, [0, -0.12, 0.05], false);
const sArmL = limb(sRig, -0.33, 0.5, 0xe0602a, 0xb3261e), sArmR = limb(sRig, 0.33, 0.5, 0xe0602a, 0xb3261e);
[-1, 1].forEach(s => outline(mesh(new THREE.SphereGeometry(0.08, 12, 10), toon(0x5a3a2a), sRig, [0.14 * s, 0.03, 0.05]), 1.06).scale.set(1, 0.6, 1.4));

// ---------- the finished kabsa ----------
const plate = new THREE.Group(); scene.add(plate);
outline(mesh(new THREE.CylinderGeometry(0.85, 0.7, 0.08, 40), toon(0xffffff), plate, [0, 0.04, 0]), 1.02);
mesh(new THREE.TorusGeometry(0.78, 0.03, 8, 40), toon(0x35508a), plate, [0, 0.085, 0]).rotation.x = Math.PI / 2;
mesh(new THREE.SphereGeometry(0.7, 32, 14, 0, Math.PI * 2, 0, Math.PI / 2), toon(0xe8a94a), plate, [0, 0.07, 0]).scale.y = 0.5;
for (let i = 0; i < 4; i++) { const a = i / 4 * Math.PI * 2 + 0.4; const c = outline(mesh(new THREE.SphereGeometry(0.16, 16, 12), toon(0xb8622a), plate, [Math.cos(a) * 0.25, 0.4, Math.sin(a) * 0.25]), 1.06); c.scale.set(1.35, 0.8, 1); c.rotation.y = a; }
for (let i = 0; i < 20; i++) { const a = rand() * 6.28, r = 0.2 + rand() * 0.45; mesh(new THREE.SphereGeometry(0.03, 8, 6), toon(i % 3 ? 0xffe2a8 : 0x6aa84f), plate, [Math.cos(a) * r, 0.25 + (0.5 - r) * 0.5, Math.sin(a) * r], false); }
const sparkles = []; for (let i = 0; i < 24; i++) { const m = mesh(new THREE.OctahedronGeometry(0.05), new THREE.MeshBasicMaterial({ color: i % 2 ? 0xffd23f : 0xfff3c4 }), null, [0, 0, 0], false); m.userData = { a: rand() * 6.28, sp: 0.6 + rand(), up: 0.6 + rand() * 1.2, d: rand() * 0.5 }; sparkles.push(m); }

// ---------- placement per phase ----------
const CHEF_ROW = V(1.7, TOP, -1.05), CHEF_BOWL = V(-1.45, TOP, -0.85), CHEF_POT = V(1.15, TOP, -0.2), SPICE_POT = V(3.35, TOP, -0.15);
function arc(a, b, k, h) { const p = a.clone().lerp(b, k); p.y += Math.sin(k * Math.PI) * h; return p; }

function pose(t) {
  // ---- chef position / walk ----
  let cp, face = 0, walk = 0;
  if (t < SH[2]) { cp = CHEF_ROW.clone(); face = -0.35; }
  else if (t < SH[3]) { const k = easeIO(prog(t, SH[2], SH[2] + 0.6)); cp = CHEF_ROW.clone().lerp(CHEF_BOWL, k); walk = prog(t, SH[2], SH[2] + 0.6) < 1 ? 1 : 0; face = 0.35; }
  else { const k = easeIO(prog(t, SH[3], SH[3] + 0.8)); cp = CHEF_BOWL.clone().lerp(CHEF_POT, k); walk = k > 0 && k < 1 ? 1 : 0; face = lerp(0.3, 0.55, k); }
  if (t >= C.reveal) { cp = V(1.2, TOP, -0.15); face = 0.35; walk = 0; }
  chef.position.copy(cp); chef.rotation.y = face;
  // title pop-in
  const popIn = backOut(prog(t, 0.05, 0.6)); chef.scale.setScalar(Math.max(0.001, popIn));
  const sp = t * 10;
  chefRig.position.y = walk ? Math.abs(Math.sin(sp)) * 0.07 : Math.sin(t * 2.2) * 0.012;
  cLegL.rotation.x = walk ? Math.sin(sp) * 0.6 : 0; cLegR.rotation.x = -cLegL.rotation.x;
  chefRig.rotation.set(0, 0, walk ? Math.sin(sp) * 0.04 : Math.sin(t * 1.7) * 0.02);
  // arms
  let aL = 0, aR = 0, zL = -0.25, zR = 0.25;
  if (t < SH[1]) { aR = -2.4 + Math.sin(t * 12) * 0.3; zR = 0.4; }                       // wave hello
  else if (t < SH[2]) { const i = TL.pops.findIndex(p => p > t); aR = -1.4 + Math.sin(t * 3) * 0.1; zR = 0.1; aL = -0.3; }      // presenting the row
  else if (t < SH[3]) { const scrub = prog(t, 8.6, 10.6) * (1 - prog(t, 10.6, 10.8)); aL = aR = -1.1 + Math.sin(t * 16) * 0.25 * scrub; zL = -0.05; zR = 0.05; } // washing
  else if (t < C.lidUp) { const st = Math.sin(t * 7); aR = -1.35 + st * 0.2; zR = 0.1 + Math.cos(t * 7) * 0.12; aL = -0.4; }  // stirring
  if (t >= C.lidUp && t < C.reveal) { const up = easeIO(prog(t, C.lidUp, C.lidUp + 0.3)) * (1 - easeIO(prog(t, C.slam - 0.1, C.slam + 0.05))); aL = -1.6 * up - 0.3; aR = -0.3; }
  if (t >= C.reveal) { const ch = easeIO(prog(t, C.cheer, C.cheer + 0.4)); aL = aR = -2.7 * ch; zL = -0.3 - 0.2 * ch; zR = -zL; chefRig.position.y = Math.max(0, Math.sin(prog(t, C.cheer, C.cheer + 0.5) * Math.PI)) * 0.25; }
  cArmL.rotation.set(aL, 0, zL); cArmR.rotation.set(aR, 0, zR);
  spoon.visible = t >= SH[3] && t < C.lidUp;
  // face
  const talk = lip('chef', t); cMouth.scale.set(1, 0.25 + talk * 1.3, 0.6);
  const shock = t >= C.lidUp + 0.15 && t < C.slam + 0.3 ? 1 : 0;
  cEyes.forEach(e => e.scale.setScalar(1 + shock * 0.35)); cBrows.forEach((b, i) => { b.position.y = 0.25 + shock * 0.06; b.rotation.z = 0; });
  const blink = (t % 3.3) < 0.11 ? 0.12 : 1; cEyes.forEach(e => e.scale.y *= blink);
  cHead.rotation.x = -0.08 + Math.sin(t * 2.9) * 0.03 * (talk > 0.05 ? 1 : 0);

  // ---- ingredients ----
  ORDER.forEach((k, i) => {
    const g = ingr[k], home = g.userData.home, p0 = TL.pops[i];
    let s = backOut(prog(t, p0, p0 + 0.45)), pos = home.clone();
    g.rotation.y = 0.3 + Math.sin(t * 1.5 + i) * 0.08;
    const ft = k === 'rice' ? FLY.rice : FLY[k];
    const target = k === 'rice' ? BOWL_HOME.clone().add(V(0, 0.45, 0)) : POT.clone().add(V(0, 0.75, 0));
    if (t >= ft) { const f = prog(t, ft, ft + 0.6); pos = arc(home, target, easeIO(f), 1.0); g.rotation.z = f * 6; s *= 1 - ease(prog(t, ft + 0.45, ft + 0.62)); }
    g.position.copy(pos); g.scale.setScalar(Math.max(0.001, s)); g.visible = s > 0.002;
  });
  // ---- bowl ----
  bowl.position.copy(BOWL_HOME);
  const swirl = prog(t, 8.6, 10.6) * (1 - prog(t, 10.6, 10.8));
  bowlRice.scale.set(1, lerp(0.05, 0.45, ease(prog(t, FLY.rice + 0.4, FLY.rice + 0.8))), 1);
  bowlRice.visible = t > FLY.rice + 0.4 && t < FLY.bowl + 0.1;
  bowlWater.visible = t > 7.9 && t < 11.9; bowlWater.position.y = 0.36 + Math.sin(t * 16) * 0.01 * swirl;
  bowl.rotation.set(Math.sin(t * 14) * 0.03 * swirl, 0, Math.sin(t * 11) * 0.03 * swirl);
  // tip the soaked rice into the pot later
  if (t >= FLY.bowl - 0.6) { const k = easeIO(prog(t, FLY.bowl - 0.6, FLY.bowl)), back = easeIO(prog(t, FLY.bowl + 0.7, FLY.bowl + 1.2)); bowl.position.copy(BOWL_HOME.clone().lerp(POT.clone().add(V(-0.55, 1.0, 0.1)), k * (1 - back))); bowl.rotation.z = -1.9 * k * (1 - back); }
  const yawn = lip('bowl', t); bowlMouth.scale.set(1 + yawn * 0.6, 0.4 + yawn * 2.2, 1);
  const sleepy = t > 10.8 && t < 12.2; bowlEyes.forEach(e => e.scale.set(1, sleepy ? 0.2 : 1, 1));
  bowlFace.visible = t > FLY.rice + 0.5 && t < FLY.bowl - 0.5;
  // rice falling into the pot
  // ---- pot contents ----
  const lvl = 0.1 + 0.08 * ease(prog(t, FLY.oil, FLY.oil + 0.5)) + 0.18 * ease(prog(t, C.water, C.waterEnd));
  liquid.position.y = lvl;
  const lc = new THREE.Color(0xe8c04a);
  if (t > FLY.onion + 0.5) lc.lerp(new THREE.Color(0xc9893a), ease(prog(t, FLY.onion + 0.5, 14.4)));
  if (t > FLY.tomato + 0.5) lc.lerp(new THREE.Color(0xc8501e), ease(prog(t, FLY.tomato + 0.5, 19)));
  if (t > C.water) lc.lerp(new THREE.Color(0xd97a3a), ease(prog(t, C.water, C.waterEnd)));
  liquid.material.color.copy(lc);
  liquid.visible = t > FLY.oil + 0.2;
  riceInPot.visible = t > FLY.bowl + 0.35; riceInPot.position.y = lvl + 0.02; riceInPot.material.color.set(0xf7efd8).lerp(new THREE.Color(0xe8a94a), ease(prog(t, FLY.bowl + 0.5, C.lidOn)));
  riceInPot.scale.set(1, 0.35 * ease(prog(t, FLY.bowl + 0.3, FLY.bowl + 0.8)) + 0.001, 1);
  const boil = t > C.boil && t < FLY.bowl + 0.4 ? 1 : 0;
  bubbles.forEach(b => { const u = b.userData, k = (t * u.sp + u.ph) % 1; b.visible = boil > 0; b.position.set(Math.cos(u.a) * u.r, lvl + 0.02 + k * 0.05, Math.sin(u.a) * u.r); b.scale.setScalar(Math.sin(k * Math.PI) * 1.3 + 0.01); });
  // chicken pieces visible in the pot (simple)
  const fl = t > C.flame && t < C.reveal ? 1 : 0;
  flames.forEach((f, i) => { f.visible = fl > 0; f.scale.y = 0.8 + Math.sin(t * 20 + i * 1.7) * 0.25; });
  stoveGlow.position.set(POT.x, TOP + 0.3, POT.z + 0.3); stoveGlow.intensity = fl * (1.2 + Math.sin(t * 17) * 0.2);
  // steam
  const steamOn = t > FLY.onion && t < C.reveal ? 1 : 0, aroma = t > FLY.spices + 0.3 && t < C.lidOn ? 1 : 0;
  puffs.forEach((m, i) => { const u = m.userData, k = (t * 0.45 + u.ph) % 1; m.visible = steamOn > 0 && !(t > C.lidOn && t < C.lidUp); m.material = puffMat[aroma && i % 2 ? 1 : 0]; m.position.set(POT.x + u.x + Math.sin(t * 2 + i) * 0.1 * k, TOP + 0.85 + k * 1.3, POT.z + u.z); m.scale.setScalar(u.s * Math.sin(k * Math.PI) * (1 + k)); });
  // jug pouring water
  const jIn = easeIO(prog(t, C.water - 0.5, C.water)), jOut = easeIO(prog(t, C.waterEnd, C.waterEnd + 0.5));
  jug.visible = jIn > 0 && jOut < 1; jug.position.set(POT.x - 0.45, TOP + 1.25 + (1 - jIn) * 1.5 + jOut * 1.5, POT.z + 0.1); jug.rotation.z = -1.3 * jIn * (1 - jOut);
  stream.visible = t > C.water && t < C.waterEnd; stream.position.set(POT.x - 0.1, TOP + 0.85, POT.z + 0.1); stream.scale.set(1, 0.7, 1);
  // lid: rest -> on pot -> lifted by chef -> slammed
  const potTop = POT.clone().add(V(0, 0.82, 0));
  let lp = LID_REST.clone(), lr = 0;
  if (t >= C.lidOn - 0.5) { const k = easeIO(prog(t, C.lidOn - 0.5, C.lidOn)); lp = arc(LID_REST, potTop, k, 0.6); }
  if (t >= C.lidUp) { const up = easeIO(prog(t, C.lidUp, C.lidUp + 0.3)) * (1 - easeIO(prog(t, C.slam - 0.08, C.slam))); lp = potTop.clone().add(V(-0.35 * up, 0.45 * up, 0.1 * up)); lr = 0.6 * up; }
  if (t >= C.reveal) lp = LID_REST.clone();
  const jolt = Math.exp(-Math.max(0, t - C.slam) * 12) * (t > C.slam ? 1 : 0);
  lid.position.copy(lp); lid.position.y += Math.sin((t - C.slam) * 60) * 0.03 * jolt; lid.rotation.set(0, 0, lr);
  pot.visible = t < C.reveal; lid.visible = t < C.reveal;
  plate.visible = t >= C.reveal; plate.position.set(POT.x, TOP + 0.02, POT.z);
  plate.scale.setScalar(t >= C.reveal ? backOut(prog(t, C.reveal, C.reveal + 0.5)) : 0.001);
  sparkles.forEach(m => { const u = m.userData, k = prog(t, C.cheer + u.d, C.cheer + u.d + 1.5); m.visible = k > 0 && k < 1; const r = 0.4 + k * 1.2 * u.sp; m.position.set(POT.x + Math.cos(u.a) * r, TOP + 0.6 + k * u.up, POT.z + Math.sin(u.a) * r); m.scale.setScalar(Math.sin(k * Math.PI) * 1.4); m.rotation.y = t * 4; });

  // ---- Bahara ----
  let spp = SPICE_POT.clone(), sface = -0.45, sjump = 0;
  if (t < SH[3]) spp = V(3.6, TOP, -0.6);
  if (t >= C.lidUp + 0.1 && t < C.slam + 0.3) { sjump = Math.sin(prog(t, C.lidUp + 0.1, C.lidUp + 0.55) * Math.PI) * 0.55; spp = SPICE_POT.clone().lerp(POT.clone().add(V(0.75, 0, 0.35)), easeIO(prog(t, C.lidUp + 0.1, C.lidUp + 0.4))); }
  if (t >= C.slam + 0.3 && t < C.reveal) spp = POT.clone().add(V(0.75, 0, 0.35));
  if (t >= C.reveal) { spp = V(3.2, TOP, -0.05); sface = -0.45; }
  spice.position.copy(spp); spice.position.y += sjump; spice.rotation.y = sface;
  sRig.position.y = Math.sin(t * 2.6 + 1) * 0.012;
  const sTalk = lip('spice', t); sMouth.scale.set(1 + sTalk * 0.8, 0.35 + sTalk * 2, 1);
  const angry = t > C.lidUp && t < C.slam + 0.5 ? 1 : 0;
  sBrows.forEach((b, i) => { b.rotation.z = (i ? -0.5 : 0.5) * angry; b.visible = angry > 0; });
  sLash.forEach(l => l.visible = !angry);
  let sl = -0.3, sr = -0.3, szl = -0.2, szr = 0.2;
  if (angry) { sl = sr = -2.2 + Math.sin(t * 22) * 0.2; szl = -0.5; szr = 0.5; }
  if (t > FLY.spices - 0.4 && t < FLY.spices + 1.2) { sr = -1.8; szr = 0.2; }              // presents her spices
  if (t >= C.reveal) { const ch = easeIO(prog(t, C.cheer, C.cheer + 0.4)); sl = sr = -2.6 * ch; sRig.position.y = Math.max(0, Math.sin(prog(t, C.cheer + 0.15, C.cheer + 0.65) * Math.PI)) * 0.25; }
  sArmL.rotation.set(sl, 0, szl); sArmR.rotation.set(sr, 0, szr);
  const sblink = ((t + 1.3) % 3.9) < 0.11 ? 0.12 : 1; sEyes.forEach(e => e.scale.set(1 + angry * 0.2, sblink * (1 + angry * 0.2), 1));
  sHead.rotation.x = angry ? Math.sin(t * 30) * 0.04 : 0;
}

// ---------- cameras ----------
function lookCam(pos, at, fov = 38, roll = 0) { camera.position.copy(pos); camera.fov = fov; camera.updateProjectionMatrix(); camera.lookAt(at); if (roll) camera.rotateZ(roll); }
function shots(t) {
  if (t < SH[1]) { const k = easeIO(prog(t, 0, SH[1] + 0.4)); lookCam(V(lerp(2.6, 1.9, k), lerp(2.9, 2.2, k), lerp(6.6, 5.2, k)), V(1.0, 1.75, -0.4), 40); }
  else if (t < SH[2]) { // truck along the row right -> left as each item is named
    const k = easeIO(prog(t, SH[1], SH[2] - 0.2)); const x = lerp(1.0, -2.6, k);
    lookCam(V(x + 0.4, TOP + 1.1, 2.6), V(x - 0.1, TOP + 0.25, 0), 34, Math.sin(t * 0.7) * 0.006);
  } else if (t < SH[3]) { // washing / soaking at the bowl
    const k = easeIO(prog(t, SH[2], SH[3])); const w = Math.max(0, 1 - Math.abs(t - 11.3) / 0.5);
    lookCam(V(lerp(-2.3, -2.5, k), TOP + lerp(1.9, 1.6, k), lerp(2.7, 2.2, k) - w * 0.5), V(-2.3, TOP + 0.45, -0.5), 36 - w * 6);
  } else if (t < SH[4]) { // stove: frying, the pot from a hero angle
    const k = easeIO(prog(t, SH[3], SH[4])); const whip = Math.pow(1 - prog(t, SH[3], SH[3] + 0.35), 3) * 2.5;
    const zoom = easeIO(prog(t, 18.2, 19.8)) * (1 - prog(t, 19.8, 20));
    lookCam(V(lerp(3.6, 2.6, k) - whip, TOP + lerp(2.4, 2.0, k), lerp(3.0, 2.5, k) - zoom * 0.7), V(lerp(1.9, 2.3, k) - whip * 0.6, TOP + 0.7, -0.3), 38 - zoom * 6);
  } else if (t < SH[5]) { // water, rice, lid, the scream
    const k = easeIO(prog(t, SH[4], C.lidUp)); const z = easeIO(prog(t, C.lidUp + 0.15, C.lidUp + 0.45)) * (1 - easeIO(prog(t, C.slam + 0.05, SH[5])));
    const shake = Math.exp(-Math.max(0, t - C.slam) * 10) * (t > C.slam ? 1 : 0);
    const base = V(lerp(2.0, 2.4, k), TOP + lerp(1.9, 1.5, k), lerp(2.5, 2.2, k));
    const close = V(3.15, TOP + 0.95, 1.35);
    lookCam(base.lerp(close, z).add(V(Math.sin(t * 70) * 0.03 * shake, Math.cos(t * 63) * 0.03 * shake, 0)), V(lerp(2.2, 2.95, z), TOP + lerp(0.75, 0.85, z), lerp(-0.3, -0.1, z)), lerp(38, 30, z));
  } else { // reveal: slow push-in arc around the plate
    const k = easeIO(prog(t, SH[5], TL.duration)); const a = lerp(0.35, -0.05, k), r = lerp(3.6, 2.9, k);
    lookCam(V(POT.x - 0.2 + Math.sin(a) * r, TOP + lerp(1.5, 1.25, k), POT.z + Math.cos(a) * r), V(POT.x - 0.1, TOP + 0.6, POT.z), 40);
  }
}

// ---------- overlays ----------
const titleEl = document.getElementById('title'), capEl = document.getElementById('cap'), fadeEl = document.getElementById('fade'), stepEl = document.getElementById('step');
const grain = document.getElementById('grain'), gctx = grain.getContext('2d'), gimg = gctx.createImageData(480, 270);
function overlays(t) {
  let txt = '', op = 0;
  for (const [a, b, s] of TL.titles) if (t >= a && t <= b) { txt = s; op = Math.min(prog(t, a, a + 0.4), 1 - prog(t, b - 0.4, b)); }
  titleEl.textContent = txt; titleEl.style.opacity = op; titleEl.style.transform = `translate(-50%,${(1 - ease(op)) * 18}px) scale(${0.9 + 0.1 * ease(op)})`;
  let ct = '', co = 0;
  for (const [a, b, s] of TL.captions) if (t >= a - 0.1 && t <= b + 0.2) { ct = s; co = Math.min(prog(t, a - 0.1, a + 0.15), 1 - prog(t, b, b + 0.2)); }
  capEl.textContent = ct; capEl.style.opacity = co;
  let st = '', so = 0;
  for (let i = 0; i < TL.steps.length; i++) { const [a, s] = TL.steps[i], b = i + 1 < TL.steps.length ? TL.steps[i + 1][0] : C.lidUp; if (t >= a && t < b) { st = s; so = Math.min(prog(t, a, a + 0.25), 1 - prog(t, b - 0.15, b)); } }
  stepEl.textContent = st; stepEl.style.opacity = so; stepEl.style.transform = `scale(${0.7 + 0.3 * backOut(prog(t, (TL.steps.find(s => s[1] === st) || [0])[0], (TL.steps.find(s => s[1] === st) || [0])[0] + 0.35))})`;
  let f = 1 - prog(t, 0, 0.35);
  for (const c of [SH[2], SH[5]]) f = Math.max(f, 1 - Math.abs(t - c) / 0.18);
  f = Math.max(f, prog(t, TL.duration - 0.4, TL.duration));
  fadeEl.style.opacity = clamp(f) * 0.85;
  const R = mulberry32(Math.floor(t * 24) + 7), D = gimg.data;
  for (let i = 0; i < D.length; i += 4) { const v = R() * 255; D[i] = D[i + 1] = D[i + 2] = v; D[i + 3] = 18; }
  gctx.putImageData(gimg, 0, 0);
}

function renderAt(t) { pose(t); shots(t); overlays(t); renderer.render(scene, camera); }
window.renderAt = renderAt;
window.ready = Promise.resolve(true);
renderAt(0.8);

if (!window.__render) {
  const snd = document.getElementById('snd'); let t0 = null;
  const go = () => { document.getElementById('hint').style.display = 'none'; if (snd) { snd.currentTime = 0; snd.play(); } t0 = performance.now(); };
  addEventListener('click', go); addEventListener('keydown', e => { if (e.code === 'Space') go(); });
  const loop = () => { if (t0 !== null) { const t = snd && !snd.paused ? snd.currentTime : (performance.now() - t0) / 1000; renderAt(Math.min(t, TL.duration)); } requestAnimationFrame(loop); };
  loop();
}
