// Poly Haven 沒有的醫院道具：以 PBR 材質＋車削/管狀/倒角幾何做出細節（點滴架、轉盤電話、手術台、無影燈、標本瓶、簾幕、梯子…）
import { own, hasModels } from './ownModels.js';
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';

export function makeBasicMats(M) {
  const chrome = new THREE.MeshStandardMaterial({ color: 0xa4a7a8, metalness: 1, roughness: 0.52, roughnessMap: M.rusty?.roughnessMap });
  const steel = new THREE.MeshStandardMaterial({ color: 0x5f6264, metalness: 0.85, roughness: 0.62, roughnessMap: M.rusty?.roughnessMap });
  const bakelite = new THREE.MeshStandardMaterial({ color: 0x0c0b0a, metalness: 0, roughness: 0.22 });
  const glass = new THREE.MeshPhysicalMaterial({ color: 0xdfe8e4, metalness: 0, roughness: 0.06, transparent: true, opacity: 0.22, ior: 1.5, specularIntensity: 1, depthWrite: false, side: THREE.DoubleSide });
  const formalin = new THREE.MeshPhysicalMaterial({ color: 0xb59a48, roughness: 0.15, transparent: true, opacity: 0.55, depthWrite: false });
  const flesh = new THREE.MeshStandardMaterial({ color: 0x8a7a62, roughness: 0.55, metalness: 0 });
  const rubber = new THREE.MeshStandardMaterial({ color: 0x141414, roughness: 0.8 });
  const vinyl = new THREE.MeshStandardMaterial({ color: 0x3f5a55, roughness: 0.45, normalMap: M.carpet?.normalMap });
  const curtain = new THREE.MeshStandardMaterial({ color: 0x9fb0a8, roughness: 0.7, side: THREE.DoubleSide, transparent: true, opacity: 0.88 });
  const cord = new THREE.MeshStandardMaterial({ color: 0x15120f, roughness: 0.5 });
  const tubeLight = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xdfefff, emissiveIntensity: 0, roughness: 0.3 });
  const tubeLit = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xd8f0ff, emissiveIntensity: 3.2, roughness: 0.3 });
  const hydrantLamp = new THREE.MeshStandardMaterial({ color: 0x400000, emissive: 0xff1a0a, emissiveIntensity: 4, roughness: 0.3 });
  const exitSign = new THREE.MeshStandardMaterial({ color: 0x0a2a12, emissive: 0x22ff66, emissiveIntensity: 2.2, roughness: 0.4 });
  const paper = new THREE.MeshStandardMaterial({ color: 0xd8d0bc, roughness: 0.9 });
  // 金屬：刮痕法線＋不均勻粗糙度；布料／皮革：布紋
  const pt = M.paintTex, fb = M.fabric;
  if (pt) for (const m of [chrome, steel]) { m.normalMap = pt.normalMap; m.normalScale = new THREE.Vector2(0.35, 0.35); m.roughnessMap = pt.roughnessMap; m.aoMap = pt.aoMap; }
  if (fb) {
    curtain.map = fb.map; curtain.normalMap = fb.normalMap; curtain.color.set(0xb4c4bc);
    vinyl.normalMap = fb.normalMap; vinyl.normalScale = new THREE.Vector2(0.5, 0.5); vinyl.roughnessMap = fb.roughnessMap; vinyl.roughness = 0.75;
  }
  return { chrome, steel, bakelite, glass, formalin, flesh, rubber, vinyl, curtain, cord, tubeLight, tubeLit, hydrantLamp, exitSign, paper };
}

const cyl = (r1, r2, h, seg = 16) => new THREE.CylinderGeometry(r1, r2, h, seg);
// 所有方塊都帶一圈小倒角：直角邊在手電筒下會一眼看出是程式方塊，倒角能抓到一道高光
const bev = (sx, sy, sz) => { const r = Math.min(0.012, Math.min(sx, sy, sz) * 0.3); return r < 0.0015 ? new THREE.BoxGeometry(sx, sy, sz) : new RoundedBoxGeometry(sx, sy, sz, 1, r); };
function mesh(g, m, x = 0, y = 0, z = 0) { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; return o; }

let ivN = 0;
export function ivStand(B) {
  if (hasModels()) { const g = own('hosp_iv'); g.children[0].rotation.y = (++ivN * 2.4) % 6.28; return g; }
  const g = new THREE.Group();
  // 五爪輪座
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    const leg = mesh(cyl(0.012, 0.012, 0.32, 8), B.chrome);
    leg.rotation.z = Math.PI / 2; leg.rotation.y = a; leg.position.set(Math.cos(a) * 0.16, 0.07, -Math.sin(a) * 0.16);
    g.add(leg);
    g.add(mesh(new THREE.SphereGeometry(0.03, 10, 8), B.rubber, Math.cos(a) * 0.31, 0.03, -Math.sin(a) * 0.31));
  }
  g.add(mesh(cyl(0.012, 0.012, 1.9, 10), B.chrome, 0, 1.0, 0));
  const hook = new THREE.Mesh(new THREE.TorusGeometry(0.06, 0.006, 6, 16, Math.PI * 1.5), B.chrome);
  hook.position.set(0.06, 1.95, 0); g.add(hook);
  const hook2 = hook.clone(); hook2.position.x = -0.06; hook2.rotation.y = Math.PI; g.add(hook2);
  // 點滴袋（半空）
  const bag = mesh(new RoundedBoxGeometry(0.12, 0.2, 0.03, 3, 0.015), new THREE.MeshPhysicalMaterial({ color: 0xe8eadf, roughness: 0.25, transparent: true, opacity: 0.6 }), 0.1, 1.78, 0);
  g.add(bag);
  const curve = new THREE.CatmullRomCurve3([new THREE.Vector3(0.1, 1.67, 0), new THREE.Vector3(0.14, 1.2, 0.03), new THREE.Vector3(0.05, 0.6, 0.06), new THREE.Vector3(0.12, 0.25, 0.1)]);
  g.add(mesh(new THREE.TubeGeometry(curve, 30, 0.003, 5), B.glass));
  return g;
}

/** 老式轉盤電話；cut=true 時電話線斷裂垂在桌邊 */
export function rotaryPhone(B, cut = true) {
  const g = new THREE.Group();
  const prof = [[0, 0], [0.11, 0], [0.115, 0.01], [0.1, 0.07], [0.07, 0.1], [0, 0.105]].map(([x, y]) => new THREE.Vector2(x, y));
  const body = mesh(new THREE.LatheGeometry(prof, 28), B.bakelite); body.scale.set(1, 1, 0.85); g.add(body);
  const dial = mesh(cyl(0.05, 0.05, 0.01, 28), B.chrome, 0, 0.1, 0.03); dial.rotation.x = 0.5; g.add(dial);
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 1.6 + 0.6;
    const h = mesh(cyl(0.007, 0.007, 0.012, 8), B.bakelite, Math.cos(a) * 0.036, 0.107, 0.03 + Math.sin(a) * 0.036 * 0.88); h.rotation.x = 0.5; g.add(h);
  }
  // 聽筒
  const hs = new THREE.Group();
  const bar = mesh(new RoundedBoxGeometry(0.2, 0.03, 0.04, 3, 0.012), B.bakelite); hs.add(bar);
  const ear = mesh(cyl(0.032, 0.026, 0.04, 16), B.bakelite, -0.1, -0.015, 0); hs.add(ear);
  const mouth = ear.clone(); mouth.position.x = 0.1; hs.add(mouth);
  hs.position.set(0, 0.135, -0.01);
  g.add(hs); g.userData.handset = hs;
  // 電話線
  const pts = cut
    ? [new THREE.Vector3(-0.1, 0.03, -0.06), new THREE.Vector3(-0.2, 0.02, -0.1), new THREE.Vector3(-0.3, 0.0, -0.1), new THREE.Vector3(-0.34, -0.2, -0.08), new THREE.Vector3(-0.35, -0.45, -0.06)]
    : [new THREE.Vector3(-0.1, 0.03, -0.06), new THREE.Vector3(-0.3, 0.0, -0.2), new THREE.Vector3(-0.5, 0.0, -0.3)];
  g.add(mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 40, 0.004, 6), B.cord));
  if (cut) { // 斷口露出銅線
    const cu = mesh(cyl(0.002, 0.001, 0.02, 4), new THREE.MeshStandardMaterial({ color: 0xb87333, metalness: 1, roughness: 0.35 }), -0.35, -0.46, -0.06); g.add(cu);
  }
  return g;
}

export function operatingTable(B, M) {
  if (hasModels()) return own('hosp_ortable');
  const g = new THREE.Group();
  g.add(mesh(new RoundedBoxGeometry(0.62, 0.1, 2.0, 3, 0.03), B.vinyl, 0, 0.92, 0));
  g.add(mesh(bev(0.66, 0.05, 2.04), B.steel, 0, 0.85, 0));
  g.add(mesh(cyl(0.11, 0.13, 0.7, 20), B.steel, 0, 0.48, 0));
  g.add(mesh(new RoundedBoxGeometry(0.55, 0.12, 0.8, 2, 0.04), M.rusty || B.steel, 0, 0.06, 0));
  // 側邊束帶
  for (const z of [-0.5, 0.35]) g.add(mesh(bev(0.7, 0.012, 0.07), new THREE.MeshStandardMaterial({ color: 0x3a2a1d, roughness: 0.8 }), 0, 0.975, z));
  return g;
}

export function surgicalLamp(B) {
  if (hasModels()) { // 燈罩是模型，燈片留在程式裡（要能亮）
    const g = own('hosp_orlamp'), lensMat = new THREE.MeshStandardMaterial({ color: 0x9aa3a6, metalness: 0.6, roughness: 0.1, emissive: 0xfff4e0, emissiveIntensity: 0 });
    for (let i = 0; i < 7; i++) { const a = (i / 6) * Math.PI * 2, r = i === 6 ? 0.13 : 0.27; g.add(mesh(cyl(0.075, 0.08, 0.02, 24), lensMat, 0.62 + Math.cos(a) * r, -0.842, Math.sin(a) * r)); }
    g.userData.lensMat = lensMat; return g;
  }
  const g = new THREE.Group();
  g.add(mesh(cyl(0.12, 0.12, 0.05, 20), B.steel, 0, 0, 0));
  g.add(mesh(cyl(0.025, 0.025, 0.7, 10), B.chrome, 0, -0.35, 0));
  const arm = mesh(cyl(0.02, 0.02, 0.7, 10), B.chrome, 0.3, -0.7, 0); arm.rotation.z = Math.PI / 2.3; g.add(arm);
  const head = new THREE.Group(); head.position.set(0.62, -0.85, 0); g.add(head);
  const shell = mesh(new THREE.SphereGeometry(0.42, 32, 12, 0, Math.PI * 2, 0, Math.PI / 2.6), new THREE.MeshStandardMaterial({ color: 0xd9d6cf, roughness: 0.4, metalness: 0.2, side: THREE.DoubleSide }));
  head.add(shell);
  const lensMat = new THREE.MeshStandardMaterial({ color: 0x9aa3a6, metalness: 0.6, roughness: 0.1, emissive: 0xfff4e0, emissiveIntensity: 0 });
  for (let i = 0; i < 7; i++) {
    const a = (i / 6) * Math.PI * 2, r = i === 6 ? 0 : 0.2;
    const l = mesh(cyl(0.075, 0.08, 0.03, 20), lensMat, Math.cos(a) * r, 0.03, Math.sin(a) * r); head.add(l);
  }
  g.userData.lensMat = lensMat;
  return g;
}

export function specimenJar(B, seed = 0) {
  const g = new THREE.Group();
  const h = 0.25 + (seed % 3) * 0.08, r = 0.07 + (seed % 2) * 0.03;
  g.add(mesh(cyl(r, r, h, 20), B.glass, 0, h / 2, 0));
  const liq = mesh(cyl(r * 0.94, r * 0.94, h * 0.85, 18), B.formalin, 0, h * 0.43, 0); liq.castShadow = false; g.add(liq);
  g.add(mesh(cyl(r * 1.04, r * 1.04, 0.03, 20), B.bakelite, 0, h + 0.015, 0));
  // 標本：扭曲的團塊
  const sg = new THREE.IcosahedronGeometry(r * 0.55, 3);
  const p = sg.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const k = 1 + 0.35 * Math.sin(x * 40 + seed) * Math.cos(y * 37 + seed * 2) + 0.2 * Math.sin(z * 55);
    p.setXYZ(i, x * k, y * k * 1.3, z * k);
  }
  sg.computeVertexNormals();
  g.add(mesh(sg, B.flesh, 0, h * 0.45, 0));
  // 標籤
  g.add(mesh(new THREE.PlaneGeometry(r * 1.1, h * 0.3), B.paper, 0, h * 0.6, r + 0.002));
  return g;
}

/** 垂掛的破舊塑膠簾（頂點擾動製造皺褶） */
export function curtain(B, w, h) {
  const geo = new THREE.PlaneGeometry(w, h, Math.ceil(w * 44), 10);
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i);
    const t = (h / 2 - y) / h;
    p.setZ(i, Math.sin(x * 27 + Math.sin(x * 3.7) * 3.2 + Math.sin(x * 8.3 + 2) * 1.1) * (0.012 + 0.03 * t) * (0.7 + 0.3 * Math.sin(x * 6.1 + t * 2)) + Math.sin(x * 11 + 1 + t * 0.8) * 0.02 * (0.3 + t) + Math.sin(x * 4) * 0.045 * t); // 打褶的布簾
    // 下襬破損參差
    if (y < -h / 2 + 0.01) p.setY(i, y + Math.abs(Math.sin(x * 17)) * 0.25);
  }
  { const uv = geo.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * w / 1.6, uv.getY(i) * h / 1.6); }
  geo.computeVertexNormals();
  const m = mesh(geo, B.curtain); m.position.y = h / 2;
  const g = new THREE.Group(); g.add(m);
  g.add(mesh(cyl(0.014, 0.014, w + 0.1, 10).rotateZ(Math.PI / 2), B.chrome, 0, h + 0.03, 0));
  for (const s of [-1, 1]) g.add(mesh(cyl(0.008, 0.008, 0.8, 8), B.chrome, s * w * 0.46, h + 0.43, 0)); // 吊在天花板的吊桿
  for (let i = 0; i <= Math.floor(w / 0.18); i++) g.add(mesh(new THREE.TorusGeometry(0.018, 0.003, 5, 10).rotateY(Math.PI / 2), B.chrome, -w / 2 + 0.04 + i * 0.18, h + 0.018, 0));
  g.userData.curtain = true; m.userData.h = h;
  return g;
}

export function metalLadder(M, B, height) {
  const g = new THREE.Group();
  const rail = M.rusty || B.steel;
  g.add(mesh(bev(0.05, height, 0.03), rail, -0.22, height / 2, 0));
  g.add(mesh(bev(0.05, height, 0.03), rail, 0.22, height / 2, 0));
  for (let y = 0.25; y < height - 0.05; y += 0.3) g.add(mesh(cyl(0.016, 0.016, 0.44, 8).rotateZ(Math.PI / 2), rail, 0, y, 0));
  return g;
}

/** 碎石瓦礫堆 */
const DARK = new WeakMap();
export function rubble(M, n, sx, sz, maxH, seed = 1) {
  const g = new THREE.Group();
  // 瓦礫用較暗的一份材質：原本的淺色混凝土在手電筒近照下會過曝成一團白
  if (!DARK.has(M.debris)) { const d = M.debris.clone(); d.color.setHex(0x625e57); d.name = 'rubble_dark'; DARK.set(M.debris, d); }
  const debrisMat = DARK.get(M.debris);
  let s = seed;
  const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < n; i++) {
    const size = 0.15 + r() * 0.55;
    let geo = new THREE.DodecahedronGeometry(size, 3);
    geo.deleteAttribute('normal'); geo = mergeVertices(geo);
    const p = geo.attributes.position, sx = 0.7 + r() * 0.5, sy = 0.45 + r() * 0.4, sz = 0.7 + r() * 0.5;
    for (let k = 0; k < p.count; k++) { const px = p.getX(k) / size, py = p.getY(k) / size, pz = p.getZ(k) / size; const j = 0.82 + 0.16 * Math.sin(px * 3.1 + pz * 2.3 + i) + 0.1 * Math.sin(py * 7.3 + px * 5.1 + i * 2) + 0.05 * Math.sin(pz * 13 + py * 11) + (Math.abs(py) > 0.6 ? -0.12 : 0); p.setXYZ(k, p.getX(k) * sx * j, p.getY(k) * sy * j, p.getZ(k) * sz * j); }
    geo.computeVertexNormals();
    const uv = new Float32Array(p.count * 2); for (let k = 0; k < p.count; k++) { uv[k * 2] = p.getX(k) + p.getY(k) * 0.5; uv[k * 2 + 1] = p.getZ(k) + p.getY(k) * 0.5; } geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    const x = (r() - 0.5) * sx, z = (r() - 0.5) * sz;
    const y = Math.max(0, maxH * (1 - Math.hypot(x / sx, z / sz) * 1.6)) * r() + size * 0.3;
    const m = mesh(geo, debrisMat, x, y, z); m.rotation.set(r() * 3, r() * 3, r() * 3);
    g.add(m);
  }
  // 斷裂的樓板與鋼筋
  for (let i = 0; i < 3; i++) {
    const slab = mesh(bev(1.2 + r(), 0.18, 0.9 + r()), M.conc || M.ceiling, (r() - 0.5) * sx * 0.6, maxH * 0.5, (r() - 0.5) * sz * 0.6);
    slab.rotation.set((r() - 0.5) * 1.2, r() * 3, (r() - 0.5) * 1.0); g.add(slab);
    for (let k = 0; k < 4; k++) {
      const bar = mesh(cyl(0.008, 0.008, 1.2, 5), M.rusty, slab.position.x + (r() - 0.5), slab.position.y + 0.3, slab.position.z + (r() - 0.5));
      bar.rotation.set(r() * 2, r() * 2, r() * 2); g.add(bar);
    }
  }
  return g;
}

/** 從天花板垂落的電線 */
export function hangingWires(B, n = 3, len = 1.6, seed = 3) {
  const g = new THREE.Group(); let s = seed;
  const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < n; i++) {
    const x0 = (r() - 0.5) * 0.6, z0 = (r() - 0.5) * 0.6;
    const pts = [new THREE.Vector3(x0, 0, z0), new THREE.Vector3(x0 + (r() - 0.5) * 0.3, -len * 0.4, z0 + (r() - 0.5) * 0.3), new THREE.Vector3(x0 + (r() - 0.5) * 0.5, -len * (0.7 + r() * 0.3), z0 + (r() - 0.5) * 0.5)];
    g.add(mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 20, 0.006, 5), B.cord));
  }
  return g;
}

/** 日光燈管燈具（含可發光燈管） */
export function fluoLamp(B, tubeMat) {
  const g = new THREE.Group();
  g.add(mesh(bev(1.25, 0.06, 0.22), B.steel, 0, -0.03, 0));
  for (const z of [-0.05, 0.05]) { const t = mesh(cyl(0.014, 0.014, 1.18, 8).rotateZ(Math.PI / 2), tubeMat, 0, -0.08, z); t.castShadow = false; g.add(t); }
  return g;
}

export function exitSign(B) {
  const g = new THREE.Group();
  const c = document.createElement('canvas'); c.width = 256; c.height = 96; const x = c.getContext('2d');
  x.fillStyle = '#0f4a22'; x.fillRect(0, 0, 256, 96); x.fillStyle = '#d9ffe4'; x.font = 'bold 54px "Noto Sans TC","PingFang TC",sans-serif'; x.textAlign = 'center'; x.fillText('安全門', 150, 68);
  x.fillRect(20, 30, 22, 40);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  const m = new THREE.MeshStandardMaterial({ map: t, emissive: 0xffffff, emissiveMap: t, emissiveIntensity: 1.6, roughness: 0.4 });
  g.add(mesh(bev(0.42, 0.16, 0.05), m));
  return g;
}

/** 消防栓箱＋紅色指示燈（台灣醫院走廊常見） */
export function hydrantBox(M, B) {
  const g = new THREE.Group();
  g.add(mesh(bev(0.72, 0.92, 0.16), M.redPaint || B.steel, 0, 0.46, 0));
  g.add(mesh(bev(0.6, 0.78, 0.01), B.steel, 0, 0.46, 0.085));
  const lamp = mesh(new THREE.SphereGeometry(0.055, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2).rotateX(Math.PI / 2), B.hydrantLamp, 0, 1.05, 0.06);
  lamp.castShadow = false; g.add(lamp);
  g.add(mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.03, 16).rotateX(Math.PI / 2), B.chrome, 0, 1.05, 0.0));
  return g;
}

/** 木板（封窗） */
export function plank(M, w, h = 0.16, t = 0.025) { return mesh(bev(w, h, t), M.wood); }

export function waterTower(M, B) {
  const g = new THREE.Group();
  const tank = mesh(cyl(1.6, 1.6, 2.6, 28), M.rusty, 0, 4.3, 0); g.add(tank);
  g.add(mesh(new THREE.ConeGeometry(1.7, 0.7, 28), M.rusty, 0, 5.95, 0));
  for (let i = 0; i < 4; i++) {
    const a = i * Math.PI / 2 + Math.PI / 4;
    const leg = mesh(cyl(0.07, 0.09, 3.0, 8), M.rusty, Math.cos(a) * 1.3, 1.5, Math.sin(a) * 1.3); g.add(leg);
  }
  for (let i = 0; i < 4; i++) {
    const a = i * Math.PI / 2;
    const br = mesh(cyl(0.03, 0.03, 2.7, 6).rotateZ(Math.PI / 2), M.rusty, Math.cos(a + Math.PI / 4) * 0.92 * Math.SQRT2 * 0.65, 1.6, Math.sin(a + Math.PI / 4) * 0.92 * Math.SQRT2 * 0.65);
    br.rotation.y = a + Math.PI / 2; g.add(br);
  }
  g.add(metalLadder(M, B, 4.6).translateZ(1.62).translateY(0.6));
  return g;
}

export function ironBars(M, w, h, spacing = 0.13) {
  const g = new THREE.Group();
  const n = Math.floor(w / spacing);
  const geo = cyl(0.014, 0.014, h, 8);
  const inst = new THREE.InstancedMesh(geo, M.rusty, n);
  const m4 = new THREE.Matrix4();
  for (let i = 0; i < n; i++) { m4.makeTranslation(-w / 2 + spacing / 2 + i * spacing, h / 2, 0); inst.setMatrixAt(i, m4); }
  inst.castShadow = true; g.add(inst);
  for (const y of [0.1, h * 0.5, h - 0.1]) g.add(mesh(bev(w, 0.05, 0.03), M.rusty, 0, y, 0));
  return g;
}

/** 輕鋼架天花板掉落的礦纖板 */
export function ceilingTile(M) { return mesh(bev(0.6, 0.015, 0.6), M.ceiling); }
