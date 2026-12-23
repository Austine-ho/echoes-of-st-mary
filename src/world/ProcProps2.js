// 第二批程序道具（Poly Haven 沒有的醫院設備）：置物櫃、上下舖、販賣機、冰箱、垃圾子母車、醫療廢棄物桶、推床與屍袋、
// 太平間冷藏櫃、解剖台、鍋爐、麻醉機、監視器、氧氣面板、洗手台、流理台、嬰兒床、保溫箱、床上桌、屏風、布草車、X 光看片箱、電梯門、馬桶…
// 原點都在物件底部中心，回傳 Group；佔地尺寸寫在註解，供碰撞盒使用
import { own, hasModels } from './ownModels.js';
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

const cyl = (r1, r2, h, seg = 16) => new THREE.CylinderGeometry(r1, r2, h, seg);
// 所有方塊都帶一圈小倒角：直角邊在手電筒下會一眼看出是程式方塊，倒角能抓到一道高光
const bev = (sx, sy, sz) => { const r = Math.min(0.012, Math.min(sx, sy, sz) * 0.3); return r < 0.0015 ? new THREE.BoxGeometry(sx, sy, sz) : new RoundedBoxGeometry(sx, sy, sz, 1, r); };
function mesh(g, m, x = 0, y = 0, z = 0) { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; return o; }
const box = (sx, sy, sz, m, x, y, z) => mesh(bev(sx, sy, sz), m, x, y, z);
const rbox = (sx, sy, sz, r, m, x, y, z) => mesh(new RoundedBoxGeometry(sx, sy, sz, 2, r), m, x, y, z);
function rng(seed) { let s = Math.max(1, Math.floor(seed * 7919) % 2147483646); return () => (s = (s * 16807) % 2147483647) / 2147483647; }

function canvasTex(w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}

/** 第二批共用材質（以第一批 PBR 貼圖當粗糙度／法線來源，增加髒污質感） */
export function makeMats2(M, B) {
  const grime = M.rusty?.roughnessMap;
  const pt = M.paintTex, fb = M.fabric;
  // 油漆金屬：白漆生鏽貼圖再上色（掉漆、鏽斑、刮痕都在貼圖裡）
  const paint = (c, r = 0.6) => {
    const col = new THREE.Color(c); if (pt) col.multiplyScalar(1.15);
    return new THREE.MeshStandardMaterial({ color: col, roughness: pt ? 1 : r, metalness: pt ? 0.25 : 0.35, map: pt?.map || null, normalMap: pt?.normalMap || null, roughnessMap: pt?.roughnessMap || grime, aoMap: pt?.aoMap || null });
  };
  // 老陶瓷：泛黃、水垢、細裂紋
  const porcelainMap = canvasTex(256, 256, (g, w, h) => {
    g.fillStyle = '#e4dfd2'; g.fillRect(0, 0, w, h);
    let sd = 3; const r = () => ((sd = (sd * 16807) % 2147483647) / 2147483647);
    for (let i = 0; i < 60; i++) { const x = r() * w, y = r() * h, rr = 6 + r() * 40, gr = g.createRadialGradient(x, y, 0, x, y, rr); gr.addColorStop(0, `rgba(${150 + r() * 40},${120 + r() * 30},${70 + r() * 30},${0.12 + r() * 0.18})`); gr.addColorStop(1, 'rgba(150,120,70,0)'); g.fillStyle = gr; g.fillRect(x - rr, y - rr, rr * 2, rr * 2); }
    for (let i = 0; i < 18; i++) { const x = r() * w; const gr = g.createLinearGradient(x, 0, x, h); gr.addColorStop(0, 'rgba(110,85,50,0.25)'); gr.addColorStop(1, 'rgba(110,85,50,0)'); g.fillStyle = gr; g.fillRect(x, 0, 2 + r() * 5, h * (0.3 + r() * 0.6)); }
    g.strokeStyle = 'rgba(70,60,50,0.35)'; g.lineWidth = 0.7;
    for (let k = 0; k < 30; k++) { let x = r() * w, y = r() * h; g.beginPath(); g.moveTo(x, y); for (let j = 0; j < 6; j++) { x += (r() - 0.5) * 30; y += (r() - 0.5) * 30; g.lineTo(x, y); } g.stroke(); }
  });
  porcelainMap.wrapS = porcelainMap.wrapT = THREE.RepeatWrapping;
  const locker = paint(0x5d6f68, 0.55);
  const cream = paint(0xbdb49a, 0.5);
  const green = paint(0x2f4a35, 0.7);
  const stainless = new THREE.MeshStandardMaterial({ color: 0x9a9d9e, metalness: 0.9, roughness: pt ? 0.75 : 0.38, roughnessMap: pt?.roughnessMap || grime, normalMap: pt?.normalMap || null, normalScale: new THREE.Vector2(0.3, 0.3) });
  const porcelain = new THREE.MeshStandardMaterial({ color: 0xc4c0b6, map: porcelainMap, roughness: 0.22, metalness: 0 });
  const sheet = new THREE.MeshStandardMaterial({ color: fb ? 0xa49e90 : 0x8f8a7d, roughness: 0.92, side: THREE.DoubleSide, map: fb?.map || null, normalMap: fb?.normalMap || M.carpet?.normalMap, normalScale: new THREE.Vector2(0.5, 0.5) });
  const bag = new THREE.MeshStandardMaterial({ color: 0x0b0c0d, roughness: 0.28, metalness: 0 });
  const redBin = paint(0x7a1710, 0.5), yellowBin = paint(0x9a7a12, 0.5);
  const mattress = new THREE.MeshStandardMaterial({ color: fb ? 0x9a927c : 0x6f6a55, roughness: 0.85, normalMap: fb?.normalMap || M.carpet?.normalMap, map: fb?.map || M.carpet?.map });
  const brick = new THREE.MeshStandardMaterial({ color: 0x5a3a2c, roughness: 0.9, map: M.debris?.map, normalMap: M.debris?.normalMap });
  const darkGlass = new THREE.MeshStandardMaterial({ color: 0x050707, roughness: 0.08, metalness: 0.2 });
  const screenGlow = new THREE.MeshStandardMaterial({ color: 0x020403, emissive: 0x3cff8a, emissiveIntensity: 0, roughness: 0.2 });
  const clearPlastic = new THREE.MeshPhysicalMaterial({ color: 0xdde6e2, roughness: 0.15, transparent: true, opacity: 0.28, depthWrite: false, side: THREE.DoubleSide });
  const laminate = new THREE.MeshStandardMaterial({ color: 0x8c8370, roughness: 0.45, map: M.wood?.map });
  const hazard = new THREE.MeshStandardMaterial({ roughness: 0.8, map: canvasTex(64, 64, (g, w, h) => { g.fillStyle = '#1c1a16'; g.fillRect(0, 0, w, h); g.fillStyle = '#b8901c'; for (let i = -2; i < 4; i++) { g.beginPath(); g.moveTo(i * 32, 0); g.lineTo(i * 32 + 16, 0); g.lineTo(i * 32 + 16 + 64, h); g.lineTo(i * 32 + 64, h); g.fill(); } }) });
  hazard.map.wrapS = hazard.map.wrapT = THREE.RepeatWrapping;
  return { locker, cream, green, stainless, porcelain, sheet, bag, redBin, yellowBin, mattress, brick, darkGlass, screenGlow, clearPlastic, laminate, hazard };
}

/** 員工置物櫃一排（n 格，寬 n×0.4、深 0.45、高 1.85），部分門半開 */
export function lockers(X, B, n = 5, seed = 1) {
  const g = new THREE.Group(), r = rng(seed), w = 0.4;
  g.add(box(n * w, 1.85, 0.45, X.locker, 0, 0.925, 0));
  for (let i = 0; i < n; i++) {
    const x = -n * w / 2 + w / 2 + i * w;
    const open = r() < 0.3;
    const piv = new THREE.Group(); piv.position.set(x - w / 2 + 0.01, 0.06, 0.23);
    const d = box(w - 0.02, 1.72, 0.02, X.locker, (w - 0.02) / 2, 0.86, 0); piv.add(d);
    for (let k = 0; k < 4; k++) piv.add(box(0.2, 0.012, 0.004, B.rubber, (w - 0.02) / 2, 1.5 + k * 0.035, 0.012));
    piv.add(box(0.025, 0.1, 0.02, B.chrome, w - 0.06, 1.0, 0.02));
    if (open) piv.rotation.y = -(0.5 + r() * 1.4);
    piv.userData.swing = { open: -1.7, c: [(w - 0.02) / 2, 1.0, 0.05], label: '打開置物櫃' };
    g.add(piv);
  }
  return g;
}

/** 值班室上下舖（0.95×2.0，高 1.75） */
export function bunkBed(X, B, M) {
  const g = new THREE.Group(), fr = M.rusty || B.steel;
  for (const x of [-0.45, 0.45]) for (const z of [-0.98, 0.98]) g.add(mesh(cyl(0.022, 0.022, 1.75, 8), fr, x, 0.875, z));
  for (const y of [0.35, 1.3]) {
    for (const x of [-0.45, 0.45]) g.add(mesh(cyl(0.018, 0.018, 1.96, 8).rotateX(Math.PI / 2), fr, x, y, 0));
    for (const z of [-0.98, 0.98]) g.add(mesh(cyl(0.018, 0.018, 0.9, 8).rotateZ(Math.PI / 2), fr, 0, y, z));
    const m = rbox(0.86, 0.14, 1.9, 0.05, X.mattress, 0, y + 0.08, 0); m.rotation.y = 0.02; g.add(m);
  }
  g.add(box(0.86, 0.008, 0.6, X.sheet, 0.02, 0.51, -0.6).rotateZ(0.05));
  for (let i = 0; i < 4; i++) g.add(mesh(cyl(0.012, 0.012, 0.42, 6).rotateX(Math.PI / 2), fr, 0.47, 1.45 + i * 0.0, -0.6 + i * 0.14).rotateZ(Math.PI / 2));
  return g;
}

/** 飲料販賣機（0.95×0.8，高 1.85）；lit=true 時面板發光（用 X.vendGlow 控制閃爍） */
export function vendingMachine(X, B, lit = true) {
  const g = new THREE.Group();
  g.add(rbox(0.95, 1.85, 0.8, 0.03, X.cream, 0, 0.925, 0));
  const tex = canvasTex(256, 384, (c, w, h) => {
    c.fillStyle = '#0d1416'; c.fillRect(0, 0, w, h);
    const cols = ['#a22', '#c71', '#246', '#1a5', '#ddd', '#835'];
    for (let row = 0; row < 5; row++) for (let i = 0; i < 6; i++) {
      c.fillStyle = cols[(row * 3 + i * 5) % cols.length]; c.fillRect(14 + i * 39, 20 + row * 72, 26, 44);
      c.fillStyle = 'rgba(255,255,255,0.35)'; c.fillRect(17 + i * 39, 24 + row * 72, 5, 36);
    }
    c.fillStyle = 'rgba(0,0,0,0.5)'; for (let k = 0; k < 40; k++) c.fillRect(Math.random() * w, Math.random() * h, 20 + Math.random() * 60, 2 + Math.random() * 3);
  });
  const panel = new THREE.MeshStandardMaterial({ map: tex, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: lit ? 0.9 : 0, roughness: 0.3 });
  g.add(box(0.62, 1.2, 0.01, panel, -0.1, 1.15, 0.401));
  g.add(box(0.64, 1.22, 0.004, X.clearPlastic, -0.1, 1.15, 0.41));
  g.add(box(0.2, 0.5, 0.02, B.steel, 0.33, 1.2, 0.405));
  g.add(box(0.6, 0.2, 0.03, X.darkGlass, -0.1, 0.3, 0.405));
  g.userData.panel = panel;
  return g;
}

/** 老冰箱（0.7×0.68，高 1.65），門可半開 */
export function fridge(X, B, ajar = 0) {
  const g = new THREE.Group();
  g.add(rbox(0.7, 1.65, 0.62, 0.05, X.cream, 0, 0.825, -0.03));
  const piv = new THREE.Group(); piv.position.set(-0.35, 0, 0.28); g.add(piv);
  piv.add(rbox(0.7, 1.05, 0.06, 0.03, X.cream, 0.35, 0.56, 0.03));
  piv.add(rbox(0.7, 0.52, 0.06, 0.03, X.cream, 0.35, 1.37, 0.03));
  piv.add(box(0.03, 0.3, 0.04, B.chrome, 0.64, 0.95, 0.08));
  piv.rotation.y = -ajar;
  piv.userData.swing = { open: -1.6, c: [0.35, 0.95, 0.06], label: '打開冰箱' };
  return g;
}

/** 垃圾子母車（1.9×1.1，高 1.25），蓋子半開 */
export function dumpster(X, B, seed = 1) {
  const g = new THREE.Group(), r = rng(seed);
  const body = new THREE.Shape([new THREE.Vector2(-0.55, 0.15), new THREE.Vector2(0.55, 0.15), new THREE.Vector2(0.62, 1.15), new THREE.Vector2(-0.55, 1.15)]);
  const geo = new THREE.ExtrudeGeometry(body, { depth: 1.9, bevelEnabled: false }); geo.translate(0, 0, -0.95); geo.rotateY(Math.PI / 2);
  g.add(mesh(geo, X.green));
  for (const x of [-0.8, 0.8]) for (const z of [-0.42, 0.42]) g.add(mesh(cyl(0.07, 0.07, 0.05, 12).rotateX(Math.PI / 2), B.rubber, x, 0.08, z));
  const lid = box(0.95, 0.03, 1.25, B.rubber, 0, 0, 0); const lp = new THREE.Group(); lp.position.set(-0.48, 1.16, -0.05); lp.add(lid); lid.position.x = 0.48;
  lp.rotation.z = 0.15 + r() * 0.5; g.add(lp);
  const lid2 = box(0.95, 0.03, 1.25, B.rubber, 0.48, 1.165, -0.05); g.add(lid2);
  for (let i = 0; i < 5; i++) { const b = mesh(new THREE.SphereGeometry(0.22 + r() * 0.12, 10, 8), X.bag, (r() - 0.5) * 1.2, 1.1 + r() * 0.15, (r() - 0.5) * 0.5); b.scale.y = 0.7; g.add(b); }
  return g;
}

/** 醫療廢棄物推桶（0.58×0.7，高 1.0），紅或黃 */
export function wasteBin(X, B, red = true, open = false) {
  const g = new THREE.Group(), m = red ? X.redBin : X.yellowBin;
  g.add(mesh(bev(0.56, 0.92, 0.68).translate(0, 0.46, 0), m));
  const lid = rbox(0.6, 0.05, 0.72, 0.02, m, 0, 0, 0); const lp = new THREE.Group(); lp.position.set(0, 0.95, -0.34); lid.position.z = 0.36; lp.add(lid); if (open) lp.rotation.x = -1.1; g.add(lp);
  for (const x of [-0.24, 0.24]) g.add(mesh(cyl(0.08, 0.08, 0.05, 12).rotateZ(Math.PI / 2), B.rubber, x * 1.2, 0.08, -0.32));
  // 生物危害標誌
  const sym = canvasTex(64, 64, (c) => { c.fillStyle = '#e8c21a'; c.fillRect(0, 0, 64, 64); c.strokeStyle = '#111'; c.lineWidth = 5; for (let k = 0; k < 3; k++) { const a = k * 2.094 - 1.57; c.beginPath(); c.arc(32 + Math.cos(a) * 11, 32 + Math.sin(a) * 11, 11, 0, 7); c.stroke(); } c.beginPath(); c.arc(32, 32, 6, 0, 7); c.stroke(); });
  g.add(box(0.2, 0.2, 0.004, new THREE.MeshStandardMaterial({ map: sym, roughness: 0.6 }), 0, 0.62, 0.343));
  return g;
}

/** 不鏽鋼推床（0.66×2.0，高 0.85）；load：'sheet' 白布蓋著的遺體、'bag' 屍袋、null */
export function gurney(X, B, load = null, seed = 1) {
  if (hasModels()) { const g = own('hosp_gurney'), r = rng(seed); if (load) g.add(coveredBody(X, load === 'bag' ? X.bag : X.sheet, r(), 0.815)); return g; }
  const g = new THREE.Group(), r = rng(seed);
  g.add(box(0.62, 0.05, 1.95, X.stainless, 0, 0.78, 0));
  for (const x of [-0.27, 0.27]) for (const z of [-0.85, 0.85]) { g.add(mesh(cyl(0.018, 0.018, 0.66, 8), X.stainless, x, 0.43, z)); g.add(mesh(cyl(0.05, 0.05, 0.035, 12).rotateZ(Math.PI / 2), B.rubber, x, 0.06, z)); }
  for (const x of [-0.27, 0.27]) g.add(mesh(cyl(0.012, 0.012, 1.7, 6).rotateX(Math.PI / 2), X.stainless, x, 0.3, 0));
  if (load) g.add(coveredBody(X, load === 'bag' ? X.bag : X.sheet, r(), 0.8));
  return g;
}

/** 被布蓋著的人形（躺姿，長 1.8），用變形膠囊做出頭、胸、腳的起伏 */
export function coveredBody(X, mat, seed = 0.5, y = 0) {
  const geo = new THREE.PlaneGeometry(0.75, 2.05, 18, 40); geo.rotateX(-Math.PI / 2);
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), z = p.getZ(i);
    const t = (z + 1.0) / 2.0; // 0 腳 → 1 頭
    let h = 0;
    const prof = (c, w, hh) => hh * Math.exp(-((x / w) ** 2) - ((t - c) / 0.07) ** 2 * 0.0);
    // 身體：頭（t≈0.9）、胸（0.65）、骨盆（0.45）、腳尖（0.05）
    const body = Math.max(0, 1 - (x / 0.26) ** 2) ** 0.5;
    const along = 0.13 + 0.05 * Math.exp(-(((t - 0.65) / 0.12) ** 2)) + 0.02 * Math.exp(-(((t - 0.45) / 0.08) ** 2)) - 0.04 * Math.exp(-(((t - 0.8) / 0.03) ** 2));
    h = body * along * (t > 0.08 && t < 0.97 ? 1 : 0.2);
    const head = Math.max(0, 1 - ((x / 0.11) ** 2 + ((t - 0.9) / 0.045) ** 2)) ** 0.5 * 0.2;
    const toes = (Math.max(0, 1 - (((Math.abs(x) - 0.09) / 0.05) ** 2 + ((t - 0.06) / 0.03) ** 2)) ** 0.5) * 0.2;
    h = Math.max(h, head, toes);
    const drape = Math.abs(x) > 0.24 ? -(Math.abs(x) - 0.24) * 0.9 : 0;
    p.setY(i, Math.max(-0.25, h + drape) + Math.sin(x * 30 + t * 17 + seed * 9) * 0.006 + prof(0, 1, 0));
  }
  geo.computeVertexNormals();
  const m = mesh(geo, mat, 0, y + 0.02, 0); m.receiveShadow = true;
  m.userData.body = mat === X.sheet ? 'sheet' : 'bag';
  return m;
}

/** 太平間冷藏櫃牆（cols×rows 格，每格寬 0.78、高 0.66、深 0.9），open：拉出的格位索引 */
export function coldDrawers(X, B, cols = 4, rows = 3, open = -1) {
  const g = new THREE.Group(), w = 0.78, h = 0.66, W = cols * w, H = rows * h + 0.15;
  g.add(box(W + 0.06, H, 0.9, X.stainless, 0, H / 2, -0.45));
  for (let c = 0; c < cols; c++) for (let rr = 0; rr < rows; rr++) {
    const i = rr * cols + c, x = -W / 2 + w / 2 + c * w, y = 0.15 + h / 2 + rr * h;
    const out = i === open ? 1.4 : 0;
    const door = box(w - 0.04, h - 0.04, 0.04, X.stainless, x, y, 0.02 + out); g.add(door);
    g.add(box(0.18, 0.03, 0.05, B.chrome, x, y + 0.18, 0.06 + out));
    g.add(box(0.1, 0.05, 0.004, X.cream, x - 0.22, y + 0.2, 0.042 + out));
    if (out) { g.add(box(w - 0.1, 0.03, 1.4, X.stainless, x, y - 0.18, out / 2 - 0.05)); g.add(coveredBody(X, X.sheet, 0.3, 0).translateY(y - 0.16).translateZ(out / 2 - 0.1).rotateY(0)); g.children.at(-1).scale.set(0.9, 0.8, 0.68); }
  }
  return g;
}

/** 解剖台（0.8×2.2，高 0.9）＋排水槽 */
export function autopsyTable(X, B) {
  const g = new THREE.Group();
  g.add(mesh(cyl(0.18, 0.24, 0.82, 20), X.stainless, 0, 0.41, 0.2));
  g.add(box(0.78, 0.05, 2.1, X.stainless, 0, 0.86, 0));
  for (const x of [-0.38, 0.38]) g.add(box(0.03, 0.06, 2.1, X.stainless, x, 0.9, 0));
  g.add(box(0.78, 0.06, 0.03, X.stainless, 0, 0.9, -1.04));
  g.add(box(0.5, 0.2, 0.4, X.stainless, 0, 0.78, 1.15));
  g.add(mesh(cyl(0.012, 0.012, 0.35, 8), B.chrome, 0.18, 1.05, 1.2));
  return g;
}

/** 鍋爐（直徑 1.5、長 3.2，橫放）＋管線與壓力錶 */
export function boiler(X, B, M) {
  const g = new THREE.Group(), m = M.rusty || B.steel;
  const tank = mesh(cyl(0.75, 0.75, 3.0, 28).rotateZ(Math.PI / 2), m, 0, 1.05, 0); g.add(tank);
  for (const x of [-1.5, 1.5]) g.add(mesh(new THREE.SphereGeometry(0.75, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2).rotateZ(x > 0 ? -Math.PI / 2 : Math.PI / 2).scale(0.3, 1, 1), m, x, 1.05, 0));
  for (const x of [-1.1, 1.1]) g.add(box(0.25, 0.35, 1.3, X.brick, x, 0.17, 0));
  g.add(mesh(cyl(0.12, 0.12, 2.2, 12), m, 0.9, 2.6, 0));
  g.add(mesh(cyl(0.09, 0.09, 1.6, 12).rotateX(Math.PI / 2), m, -0.6, 1.95, -0.6));
  for (const x of [-0.6, 0.1]) { const ga = mesh(cyl(0.09, 0.09, 0.05, 20).rotateX(Math.PI / 2), B.chrome, x, 1.55, 0.72); g.add(ga); g.add(mesh(cyl(0.075, 0.075, 0.01, 20).rotateX(Math.PI / 2), X.cream, x, 1.55, 0.75)); }
  return g;
}

/** 麻醉機（0.6×0.55，高 1.5） */
export function anesthesiaMachine(X, B) {
  const g = new THREE.Group();
  g.add(rbox(0.6, 0.9, 0.55, 0.03, X.cream, 0, 0.55, 0));
  g.add(box(0.62, 0.04, 0.6, X.stainless, 0, 1.02, 0));
  g.add(rbox(0.45, 0.35, 0.3, 0.02, X.cream, 0, 1.25, -0.1));
  for (let i = 0; i < 4; i++) g.add(mesh(cyl(0.035, 0.035, 0.02, 16).rotateX(Math.PI / 2), B.chrome, -0.15 + i * 0.1, 1.3, 0.06));
  g.add(mesh(cyl(0.07, 0.07, 0.3, 14), X.clearPlastic, 0.22, 1.2, 0.15));
  const curve = new THREE.CatmullRomCurve3([new THREE.Vector3(0.2, 1.05, 0.25), new THREE.Vector3(0.35, 0.8, 0.5), new THREE.Vector3(0.5, 0.95, 0.8)]);
  g.add(mesh(new THREE.TubeGeometry(curve, 20, 0.018, 8), X.clearPlastic));
  for (const x of [-0.25, 0.25]) for (const z of [-0.22, 0.22]) g.add(mesh(cyl(0.04, 0.04, 0.03, 10).rotateZ(Math.PI / 2), B.rubber, x, 0.05, z));
  return g;
}

/** 病床旁監視器（立架，高 1.6）；回傳 userData.screen 供閃爍 */
export function monitorStand(X, B) {
  const g = new THREE.Group();
  g.add(mesh(cyl(0.2, 0.22, 0.04, 16), B.steel, 0, 0.02, 0));
  g.add(mesh(cyl(0.02, 0.02, 1.25, 8), B.chrome, 0, 0.65, 0));
  g.add(rbox(0.36, 0.3, 0.28, 0.03, X.cream, 0, 1.4, 0));
  const sc = X.screenGlow.clone(); g.add(box(0.28, 0.2, 0.01, sc, 0, 1.42, 0.141)); g.userData.screen = sc;
  return g;
}

/** 牆上的氧氣／吸引面板條（長 len，貼牆，厚 0.08） */
export function oxygenPanel(X, B, len = 1.6) {
  const g = new THREE.Group();
  g.add(box(len, 0.22, 0.07, X.cream, 0, 1.5, 0.035));
  for (let i = 0; i < 4; i++) { const x = -len / 2 + 0.25 + i * (len - 0.5) / 3; g.add(mesh(cyl(0.03, 0.03, 0.04, 12).rotateX(Math.PI / 2), i % 2 ? B.chrome : X.green, x, 1.5, 0.09)); }
  g.add(mesh(cyl(0.05, 0.05, 0.12, 12).rotateX(Math.PI / 2), X.clearPlastic, len / 2 - 0.12, 1.42, 0.12));
  return g;
}

// 飯店用 Blender 做的衛浴模型（醫院與飯店共用）
export { useModels } from './ownModels.js';

/** 壁掛洗手台（寬 0.6，深 0.45，貼牆） */
export function sink(X, B) {
  if (hasModels()) return own('hotel_sink');
  const g = new THREE.Group();
  const bowl = mesh(new THREE.SphereGeometry(0.27, 20, 10, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2).scale(1.1, 0.5, 0.8), X.porcelain, 0, 0.85, 0.24); g.add(bowl);
  g.add(box(0.6, 0.06, 0.45, X.porcelain, 0, 0.86, 0.22).translateY(0.0)); g.children.at(-1).scale.set(1, 1, 1);
  g.add(mesh(cyl(0.012, 0.012, 0.2, 8), B.chrome, 0, 0.98, 0.06));
  g.add(mesh(cyl(0.01, 0.01, 0.12, 8).rotateX(Math.PI / 2), B.chrome, 0, 1.07, 0.12));
  g.add(mesh(cyl(0.025, 0.02, 0.6, 8), B.chrome, 0, 0.5, 0.08));
  return g;
}

/** 坐式馬桶（0.4×0.7） */
export function toilet(X) {
  if (hasModels()) return own('hotel_toilet');
  const g = new THREE.Group();
  const bowl = mesh(cyl(0.2, 0.15, 0.4, 20), X.porcelain, 0, 0.2, 0.12); bowl.scale.z = 1.25; g.add(bowl);
  g.add(mesh(new THREE.TorusGeometry(0.17, 0.03, 8, 20).rotateX(Math.PI / 2), X.porcelain, 0, 0.42, 0.12).translateY(0));
  g.children.at(-1).scale.set(1, 1, 1.25);
  g.add(rbox(0.42, 0.35, 0.18, 0.03, X.porcelain, 0, 0.6, -0.16));
  return g;
}

/** 流理台（長 len，深 0.6，高 0.9），withUpper 加吊櫃 */
export function kitchenCounter(X, B, len = 2.4, withUpper = true) {
  const g = new THREE.Group();
  g.add(box(len, 0.85, 0.58, X.cream, 0, 0.425, 0));
  g.add(box(len + 0.02, 0.04, 0.62, X.stainless, 0, 0.87, 0.01));
  for (let i = 0; i < Math.floor(len / 0.6); i++) g.add(box(0.56, 0.75, 0.01, X.cream, -len / 2 + 0.3 + i * 0.6, 0.43, 0.295));
  g.add(box(0.5, 0.05, 0.4, X.darkGlass, len / 2 - 0.5, 0.875, 0.02));
  g.add(mesh(cyl(0.012, 0.012, 0.25, 8), B.chrome, len / 2 - 0.5, 1.0, -0.2));
  if (withUpper) { g.add(box(len, 0.6, 0.34, X.cream, 0, 1.85, -0.12)); for (let i = 0; i < Math.floor(len / 0.6); i++) { const d = box(0.56, 0.56, 0.01, X.cream, -len / 2 + 0.3 + i * 0.6, 1.85, 0.055); if (i === 1) { d.rotation.y = -0.9; d.position.x += 0.2; d.position.z += 0.2; } g.add(d); } }
  return g;
}

/** 餐廳長桌（1.6×0.8，高 0.75） */
export function cafeteriaTable(X, B) {
  const g = new THREE.Group();
  g.add(box(1.6, 0.04, 0.8, X.laminate, 0, 0.74, 0));
  for (const x of [-0.7, 0.7]) for (const z of [-0.32, 0.32]) g.add(mesh(cyl(0.02, 0.02, 0.72, 8), B.chrome, x, 0.36, z));
  return g;
}

/** 新生兒床（0.5×0.8，高 0.95） */
export function bassinet(X, B) {
  const g = new THREE.Group();
  for (const x of [-0.2, 0.2]) for (const z of [-0.33, 0.33]) { g.add(mesh(cyl(0.015, 0.015, 0.6, 8), X.stainless, x, 0.32, z)); g.add(mesh(cyl(0.03, 0.03, 0.03, 10).rotateZ(Math.PI / 2), B.rubber, x, 0.03, z)); }
  g.add(box(0.48, 0.03, 0.78, X.stainless, 0, 0.62, 0));
  const tub = mesh(bev(0.44, 0.28, 0.72), X.clearPlastic, 0, 0.78, 0); g.add(tub);
  g.add(box(0.36, 0.05, 0.6, X.sheet, 0, 0.67, 0));
  return g;
}

/** 早產兒保溫箱（0.6×1.0，高 1.25） */
export function incubator(X, B) {
  const g = new THREE.Group();
  g.add(rbox(0.6, 0.6, 0.95, 0.03, X.cream, 0, 0.45, 0));
  g.add(box(0.62, 0.05, 0.98, X.stainless, 0, 0.77, 0));
  const hood = mesh(new THREE.CylinderGeometry(0.3, 0.3, 0.95, 20, 1, true, 0, Math.PI).rotateZ(Math.PI / 2).rotateY(Math.PI / 2).scale(1, 0.85, 1), X.clearPlastic, 0, 0.8, 0); g.add(hood);
  for (const z of [-0.18, 0.18]) g.add(mesh(new THREE.TorusGeometry(0.06, 0.01, 6, 16), B.chrome, 0.27, 0.98, z).rotateY(Math.PI / 2));
  for (const x of [-0.25, 0.25]) for (const z of [-0.4, 0.4]) g.add(mesh(cyl(0.035, 0.035, 0.03, 10).rotateZ(Math.PI / 2), B.rubber, x, 0.04, z));
  return g;
}

/** 病床上桌（C 型推桌，0.85×0.4，高 0.85） */
export function overbedTable(X, B) {
  if (hasModels()) return own('hosp_overbed');
  const g = new THREE.Group();
  g.add(box(0.85, 0.03, 0.4, X.laminate, 0, 0.85, 0));
  g.add(mesh(cyl(0.02, 0.02, 0.8, 8), B.chrome, -0.38, 0.43, 0));
  g.add(box(0.06, 0.04, 0.55, B.chrome, -0.38, 0.04, 0));
  return g;
}

/** 三折醫療屏風（總寬 1.8，高 1.75） */
export function screenPartition(X, B, seed = 1) {
  const g = new THREE.Group(), r = rng(seed);
  for (let i = 0; i < 3; i++) {
    const p = new THREE.Group(); p.position.set(-0.6 + i * 0.6, 0, 0); p.rotation.y = (i - 1) * (0.35 + r() * 0.3);
    for (const x of [-0.29, 0.29]) p.add(mesh(cyl(0.012, 0.012, 1.75, 6), B.chrome, x, 0.875, 0));
    p.add(mesh(cyl(0.01, 0.01, 0.58, 6).rotateZ(Math.PI / 2), B.chrome, 0, 1.72, 0));
    const cg = new THREE.PlaneGeometry(0.56, 1.42, 36, 6), cp = cg.attributes.position, cu = cg.attributes.uv; // 上下繃緊的打褶布
    for (let k = 0; k < cp.count; k++) { cp.setZ(k, Math.sin(cp.getX(k) * 62 + i) * 0.012); cu.setXY(k, cu.getX(k) * 0.35 + i * 0.3, cu.getY(k) * 0.9); }
    cg.computeVertexNormals(); const c = mesh(cg, B.curtain, 0, 1.0, 0); c.castShadow = true; p.add(c);
    for (const y of [0.28, 1.0 + 0.71]) p.add(mesh(cyl(0.008, 0.008, 0.58, 8).rotateZ(Math.PI / 2), B.chrome, 0, y, 0));
    for (const x of [-0.29, 0.29]) p.add(mesh(cyl(0.025, 0.025, 0.02, 10).rotateZ(Math.PI / 2), B.rubber, x, 0.025, 0));
    g.add(p);
  }
  g.userData.screen = true;
  return g;
}

/** 布草推車（0.6×0.9，高 1.0） */
export function linenCart(X, B, seed = 1) {
  const g = new THREE.Group();
  for (const x of [-0.28, 0.28]) for (const z of [-0.42, 0.42]) { g.add(mesh(cyl(0.012, 0.012, 1.0, 6), B.chrome, x, 0.5, z)); g.add(mesh(cyl(0.035, 0.035, 0.03, 10).rotateZ(Math.PI / 2), B.rubber, x, 0.04, z)); }
  const bag = mesh(bev(0.54, 0.6, 0.82, 4, 4, 4), X.sheet, 0, 0.62, 0); const p = bag.geometry.attributes.position;
  for (let i = 0; i < p.count; i++) p.setXYZ(i, p.getX(i) * (1 + 0.06 * Math.sin(p.getY(i) * 20 + seed)), p.getY(i), p.getZ(i) * (1 + 0.05 * Math.sin(p.getY(i) * 13)));
  bag.geometry.computeVertexNormals(); g.add(bag);
  return g;
}

/** X 光看片箱（壁掛 1.0×0.6）；lit 時發冷白光 */
export function xrayViewer(X, B, lit = false) {
  const g = new THREE.Group();
  g.add(box(1.0, 0.62, 0.08, X.cream, 0, 1.6, 0.04));
  const film = canvasTex(256, 160, (c, w, h) => { c.fillStyle = '#0b0d0e'; c.fillRect(0, 0, w, h); c.strokeStyle = 'rgba(200,215,220,0.55)'; c.lineWidth = 3; for (let k = 0; k < 9; k++) { c.beginPath(); c.ellipse(64, 20 + k * 14, 40 - Math.abs(k - 4) * 3, 6, 0, 0, 7); c.stroke(); } c.beginPath(); c.moveTo(64, 10); c.lineTo(64, 150); c.stroke(); c.fillStyle = 'rgba(210,220,225,0.4)'; c.beginPath(); c.ellipse(190, 70, 38, 52, 0, 0, 7); c.fill(); });
  const fm = new THREE.MeshStandardMaterial({ map: film, emissive: 0xffffff, emissiveMap: film, emissiveIntensity: lit ? 1.2 : 0.05, roughness: 0.3 });
  g.add(box(0.92, 0.52, 0.005, fm, 0, 1.6, 0.083));
  g.userData.film = fm;
  return g;
}

/** 電梯門（門寬 1.2，高 2.2，含不鏽鋼門框），gap：兩扇門中間的縫 */
export function elevatorDoors(X, B, gap = 0.12) {
  const g = new THREE.Group();
  g.add(box(1.5, 0.12, 0.1, X.stainless, 0, 2.26, 0));
  for (const x of [-0.7, 0.7]) g.add(box(0.1, 2.3, 0.1, X.stainless, x, 1.15, 0));
  for (const s of [-1, 1]) g.add(box(0.6, 2.2, 0.04, X.stainless, s * (0.3 + gap / 2), 1.1, -0.02));
  g.add(box(1.2, 2.2, 0.02, X.darkGlass, 0, 1.1, -0.12));
  g.add(box(0.1, 0.25, 0.03, X.stainless, 0.9, 1.2, 0.02));
  return g;
}

/** 散落一地的紙張（InstancedMesh，一次畫完） */
// 散落的紙：每張有捲角、起伏，印著褪色的表格與字跡（三種紙，各一個 InstancedMesh）
let PAPER = null;
function paperKit() {
  if (PAPER) return PAPER;
  const mats = [0, 1, 2].map((k) => {
    let sd = 11 + k * 37; const r = () => ((sd = (sd * 16807) % 2147483647) / 2147483647);
    const map = canvasTex(256, 352, (c, w, h) => {
      c.fillStyle = ['#cfc6ae', '#c4b79a', '#d3cdbd'][k]; c.fillRect(0, 0, w, h);
      for (let i = 0; i < 9; i++) { const x = r() * w, y = r() * h, R = 20 + r() * 90, g = c.createRadialGradient(x, y, R * 0.2, x, y, R); g.addColorStop(0, `rgba(110,80,40,${0.05 + r() * 0.16})`); g.addColorStop(0.9, `rgba(90,62,28,${r() * 0.22})`); g.addColorStop(1, 'rgba(90,60,30,0)'); c.fillStyle = g; c.fillRect(0, 0, w, h); }
      c.fillStyle = 'rgba(40,34,30,0.62)'; c.fillRect(70, 26, 116, 9);
      if (k !== 1) for (let y = 58; y < 320; y += 13) { let x = 26; while (x < 220) { const l = 5 + r() * 26; if (r() < 0.8) c.fillRect(x, y + r(), l, 3.2); x += l + 5; } }
      else { c.strokeStyle = 'rgba(50,40,34,0.55)'; for (let y = 60; y < 320; y += 24) { c.beginPath(); c.moveTo(22, y); c.lineTo(234, y); c.stroke(); if (r() < 0.7) c.fillRect(30, y + 9, 20 + r() * 40, 3); if (r() < 0.6) c.fillRect(130, y + 9, 20 + r() * 70, 3); } for (const x of [22, 118, 234]) { c.beginPath(); c.moveTo(x, 60); c.lineTo(x, 316); c.stroke(); } }
      c.strokeStyle = 'rgba(255,250,235,0.25)'; c.beginPath(); c.moveTo(0, h / 2); c.lineTo(w, h / 2 + 3); c.stroke();
    });
    return new THREE.MeshStandardMaterial({ map, roughness: 0.95, side: THREE.DoubleSide });
  });
  const geos = [0, 1, 2].map((k) => {
    const g = new THREE.PlaneGeometry(0.21, 0.297, 7, 9).rotateX(-Math.PI / 2), p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const u = p.getX(i) / 0.105, v = p.getZ(i) / 0.1485; // -1～1
      const corner = Math.max(0, (k === 1 ? -u : u) + v - 0.7), edge = Math.max(0, Math.abs(k === 2 ? u : v) - 0.55);
      p.setY(i, 0.002 + corner * corner * 0.032 + edge * edge * 0.05 + (Math.sin(u * 2.3 + k) * Math.cos(v * 1.9 + k * 2) + 1) * 0.0022);
    }
    g.computeVertexNormals(); return g;
  });
  return (PAPER = { mats, geos });
}
export function papers(B, n, w, d, seed = 1, skip = null) {
  const r = rng(seed), K = paperKit(), g = new THREE.Group(), list = [[], [], []];
  const q = new THREE.Quaternion(), e = new THREE.Euler();
  for (let i = 0; i < n; i++) {
    const tiltX = (r() - 0.5) * 0.05, ry = r() * 6.28; e.set(tiltX, ry, 0);
    const px = (r() - 0.5) * w, py = 0.004 + r() * 0.004, pz = (r() - 0.5) * d;
    if (skip?.(px, pz)) continue; // 樓梯口、中庭：底下沒有樓板
    list[i % 3].push(new THREE.Matrix4().compose(new THREE.Vector3(px, py, pz), q.setFromEuler(e), new THREE.Vector3(1, 1, 1)));
  }
  list.forEach((L, k) => { if (!L.length) return; const m = new THREE.InstancedMesh(K.geos[k], K.mats[k], L.length); L.forEach((M4, i) => m.setMatrixAt(i, M4)); m.castShadow = m.receiveShadow = true; g.add(m); });
  return g;
}

/** 焚化爐（1.8×1.6，高 2.2）＋煙囪管 */
export function incinerator(X, B, M) {
  const g = new THREE.Group(), m = M.rusty || B.steel;
  g.add(box(1.8, 1.8, 1.6, X.brick, 0, 0.9, 0));
  g.add(box(0.8, 0.6, 0.06, m, 0, 0.8, 0.82));
  g.add(box(0.1, 0.08, 0.08, B.chrome, 0.32, 0.8, 0.88));
  g.add(mesh(cyl(0.22, 0.22, 1.6, 16), m, 0.4, 2.6, -0.3));
  return g;
}

/** 垃圾壓縮機（2.2×1.4，高 1.9） */
export function compactor(X, B, M) {
  const g = new THREE.Group(), m = M.rustyPaint || B.steel;
  g.add(box(2.2, 1.5, 1.4, X.green, 0, 0.75, 0));
  g.add(box(1.2, 0.45, 1.3, m, -0.4, 1.72, 0));
  g.add(box(0.3, 0.5, 0.2, X.cream, 0.85, 1.25, 0.75));
  g.add(box(2.2, 0.2, 0.02, X.hazard, 0, 0.12, 0.71));
  return g;
}

/** 廁所隔間（一格 1.0×1.5，高 2.0），門半開 */
export function toiletStall(X, B, M, open = 0.6) {
  const g = new THREE.Group(), m = X.cream;
  g.add(box(0.03, 1.8, 1.5, m, -0.5, 1.05, 0));
  g.add(box(0.03, 1.8, 1.5, m, 0.5, 1.05, 0));
  const piv = new THREE.Group(); piv.position.set(-0.48, 0.15, 0.75); piv.add(box(0.7, 1.7, 0.03, m, 0.35, 0.85, 0)); piv.rotation.y = -open; g.add(piv);
  g.add(box(0.26, 1.8, 0.03, m, 0.37, 1.05, 0.75));
  g.add(toilet(X).translateZ(-0.45));
  return g;
}

/** 管線（沿 X 延伸，長 len，貼天花板） */
export function pipeRun(M, B, len, r = 0.08, n = 3) {
  const g = new THREE.Group(), m = M.rusty || B.steel;
  for (let i = 0; i < n; i++) g.add(mesh(cyl(r * (1 - i * 0.2), r * (1 - i * 0.2), len, 12).rotateZ(Math.PI / 2), m, 0, -0.15 - i * 0.05, -0.3 + i * 0.25));
  for (let x = -len / 2 + 0.5; x < len / 2; x += 2) g.add(box(0.05, 0.3, 0.9, m, x, -0.15, 0));
  return g;
}

/** 床墊（放在 old_bed_frame 上；污漬、皺褶白布） */
export function mattress(X, seed = 1) {
  if (hasModels()) { const m = own('hotel_mattress'); m.userData.mattress = true; return m; }
  const g = new THREE.Group(), r = rng(seed);
  // 床墊：圓邊、中間被睡出凹陷、表面有車縫格紋
  { const geo = new RoundedBoxGeometry(0.86, 0.14, 1.9, 3, 0.05), p = geo.attributes.position;
    for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i); if (y > 0) p.setY(i, y - 0.03 * Math.exp(-(x * x) / 0.08 - ((z + 0.2) ** 2) / 0.4) + 0.006 * Math.cos(x * 22) * Math.cos(z * 11)); }
    geo.computeVertexNormals(); g.add(mesh(geo, X.mattress, 0, 0.07, 0)); }
  if (r() < 0.7) { const s = coveredBody(X, X.sheet, r(), 0.0); s.scale.set(1.1, 0.25, 0.9); s.position.y = 0.13; s.userData.body = 'flat'; g.add(s); }
  g.userData.mattress = true;
  return g;
}

/** 病床上的寢具：薄床墊＋枕頭＋掀開一半的床單（會垂到床邊，只能放在床架上，離地 0.44） */
export function bedding(X, seed = 1) {
  if (!hasModels() || seed % 4 === 0) return mattress(X, seed); // 四張有一張只剩床墊
  const m = own('hosp_bedding'); m.userData.mattress = true; return m;
}

/** 輪椅倒地等「被掀翻」的姿態工具：把物件繞局部 X 軸翻倒 */
export function tip(o, ang = 1.4) { o.rotation.x = ang; return o; }
