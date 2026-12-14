// 古董瓷娃娃（坐姿，約 40 cm）：雕塑過的瓷臉（顴骨、鼻、眼窩、下巴）、玻璃眼珠（一隻掉了）、
// 捲髮、褪色蕾絲洋裝、白襪黑皮鞋。瓷面有釉光、裂紋、灰塵與淚痕。
import * as THREE from 'three';

let shared = null;
function rng(seed) { let s = seed * 9301 + 49297; return () => ((s = (s * 16807) % 2147483647) / 2147483647); }

function canvasTex(w, h, draw, srgb = true) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}

function materials(fabric) {
  if (shared) return shared;
  const r = rng(5);
  // 臉部彩繪（平面投影：u = 0.5 + x/2R、v = 0.5 + y/2R）
  const face = canvasTex(512, 512, (g, w, h) => {
    g.fillStyle = '#dccbb5'; g.fillRect(0, 0, w, h);
    const P = (u, v) => [u * w, (1 - v) * h];
    // 立體感：臉緣、眼窩、鼻下、下巴下的陰影（補足近距離正面打光時的扁平感）
    { const gr = g.createRadialGradient(w / 2, h * 0.52, w * 0.18, w / 2, h * 0.52, w * 0.5); gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(1, 'rgba(70,45,30,0.55)'); g.fillStyle = gr; g.fillRect(0, 0, w, h); }
    for (const s of [-1, 1]) { const [x, y] = P(0.5 + s * 0.16, 0.56); const gr = g.createRadialGradient(x, y, 10, x, y, 48); gr.addColorStop(0, 'rgba(60,35,30,0.55)'); gr.addColorStop(1, 'rgba(60,35,30,0)'); g.fillStyle = gr; g.fillRect(x - 48, y - 48, 96, 96); }
    { const [x, y] = P(0.5, 0.405); const gr = g.createRadialGradient(x, y, 2, x, y, 22); gr.addColorStop(0, 'rgba(80,50,35,0.45)'); gr.addColorStop(1, 'rgba(80,50,35,0)'); g.fillStyle = gr; g.fillRect(x - 22, y - 22, 44, 44); }
    { const [x, y] = P(0.5, 0.75); const gr = g.createLinearGradient(x, y - 40, x, y + 30); gr.addColorStop(0, 'rgba(50,30,20,0)'); gr.addColorStop(1, 'rgba(50,30,20,0.5)'); g.fillStyle = gr; g.fillRect(0, y - 40, w, 70); }
    // 腮紅
    for (const s of [-1, 1]) { const [x, y] = P(0.5 + s * 0.24, 0.42); const gr = g.createRadialGradient(x, y, 0, x, y, 60); gr.addColorStop(0, 'rgba(205,120,110,0.45)'); gr.addColorStop(1, 'rgba(205,120,110,0)'); g.fillStyle = gr; g.fillRect(x - 60, y - 60, 120, 120); }
    // 眉毛（細羽毛筆觸）
    g.strokeStyle = 'rgba(90,60,40,0.85)'; g.lineWidth = 2;
    for (const s of [-1, 1]) for (let i = 0; i < 9; i++) { const [x, y] = P(0.5 + s * (0.1 + i * 0.019), 0.66 + Math.sin(i / 8 * Math.PI) * 0.025); g.beginPath(); g.moveTo(x, y); g.lineTo(x + s * 7, y - 4); g.stroke(); }
    // 上睫毛
    g.strokeStyle = 'rgba(30,20,15,0.9)'; g.lineWidth = 1.6;
    for (const s of [-1, 1]) for (let i = 0; i < 11; i++) { const a = (i / 10 - 0.5) * 1.8; const [cx, cy] = P(0.5 + s * 0.16, 0.565); const x = cx + Math.sin(a) * 26, y = cy - Math.cos(a) * 20; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.sin(a) * 10, y - Math.cos(a) * 9); g.stroke(); }
    // 眼線
    g.strokeStyle = 'rgba(50,30,20,0.8)'; g.lineWidth = 2.5; for (const s of [-1, 1]) { const [cx, cy] = P(0.5 + s * 0.16, 0.56); g.beginPath(); g.ellipse(cx, cy, 26, 18, 0, Math.PI * 1.08, Math.PI * 1.92); g.stroke(); }
    // 嘴唇（小而嘟）
    { const [x, y] = P(0.5, 0.33); g.fillStyle = '#9b3a33'; g.beginPath(); g.moveTo(x - 22, y); g.quadraticCurveTo(x - 10, y - 10, x, y - 4); g.quadraticCurveTo(x + 10, y - 10, x + 22, y); g.quadraticCurveTo(x, y + 14, x - 22, y); g.fill(); g.fillStyle = 'rgba(40,10,10,.6)'; g.fillRect(x - 16, y - 1, 32, 2); }
    // 鼻孔
    { const [x, y] = P(0.5, 0.44); g.fillStyle = 'rgba(120,70,60,.6)'; for (const s of [-1, 1]) { g.beginPath(); g.ellipse(x + s * 6, y, 3, 2, 0, 0, 7); g.fill(); } }
    // 淚痕（從右眼往下的髒水痕）
    { const [x, y] = P(0.66, 0.5); const gr = g.createLinearGradient(x, y, x, y + 170); gr.addColorStop(0, 'rgba(60,45,30,0.55)'); gr.addColorStop(1, 'rgba(60,45,30,0)'); g.fillStyle = gr; g.beginPath(); g.moveTo(x - 5, y); g.bezierCurveTo(x - 9, y + 60, x + 4, y + 110, x - 2, y + 170); g.lineTo(x + 6, y + 170); g.bezierCurveTo(x + 10, y + 110, x - 1, y + 60, x + 7, y); g.fill(); }
    // 灰塵與斑點
    for (let i = 0; i < 2600; i++) { g.fillStyle = `rgba(${70 + r() * 40},${55 + r() * 30},${35 + r() * 20},${r() * 0.18})`; g.fillRect(r() * w, r() * h, 1 + r() * 3, 1 + r() * 3); }
    for (let i = 0; i < 25; i++) { const x = r() * w, y = r() * h, rr = 10 + r() * 40, gr = g.createRadialGradient(x, y, 0, x, y, rr); gr.addColorStop(0, 'rgba(90,70,45,0.18)'); gr.addColorStop(1, 'rgba(90,70,45,0)'); g.fillStyle = gr; g.fillRect(x - rr, y - rr, rr * 2, rr * 2); }
    // 裂紋：額頭斜過左眼
    g.strokeStyle = 'rgba(35,25,20,0.95)'; g.lineWidth = 1.4;
    const crack = (x, y, a, n, len) => { g.beginPath(); g.moveTo(x, y); for (let j = 0; j < n; j++) { a += (r() - 0.5) * 0.9; x += Math.cos(a) * len; y += Math.sin(a) * len; g.lineTo(x, y); if (r() < 0.25 && n > 3) { g.stroke(); crack(x, y, a + (r() - 0.5) * 2, Math.floor(n / 2), len * 0.7); g.beginPath(); g.moveTo(x, y); } } g.stroke(); };
    crack(...P(0.42, 0.95), 1.95, 10, 18); crack(...P(0.6, 0.9), 2.2, 5, 14);
  });
  const porcelain = new THREE.MeshPhysicalMaterial({ map: face, roughness: 0.32, clearcoat: 0.6, clearcoatRoughness: 0.35, sheen: 0 });
  // 身體部位的瓷（沒有五官）
  const bisque = new THREE.MeshPhysicalMaterial({ color: 0xd8ccba, roughness: 0.4, clearcoat: 0.4, clearcoatRoughness: 0.4 });
  const eye = new THREE.MeshPhysicalMaterial({ color: 0x3b2a1c, roughness: 0.05, clearcoat: 1, clearcoatRoughness: 0.02 });
  const socket = new THREE.MeshStandardMaterial({ color: 0x050403, roughness: 0.9 });
  const hairTex = canvasTex(64, 256, (g, w, h) => { g.fillStyle = '#3a2618'; g.fillRect(0, 0, w, h); for (let i = 0; i < 160; i++) { g.strokeStyle = `rgba(${r() < 0.5 ? '20,12,8' : '110,80,50'},${0.3 + r() * 0.5})`; g.lineWidth = 1; const x = r() * w; g.beginPath(); g.moveTo(x, 0); g.bezierCurveTo(x + 6, h * 0.3, x - 6, h * 0.6, x + (r() - 0.5) * 8, h); g.stroke(); } });
  hairTex.wrapS = hairTex.wrapT = THREE.RepeatWrapping;
  const hair = new THREE.MeshStandardMaterial({ color: 0x9a8070, map: hairTex, roughness: 0.55 });
  const dressMat = new THREE.MeshStandardMaterial({ color: 0x8a5c5a, roughness: 0.95, map: fabric?.map || null, normalMap: fabric?.normalMap || null, side: THREE.DoubleSide });
  const lace = new THREE.MeshStandardMaterial({ color: 0xd9d0bd, roughness: 0.95, map: fabric?.map || null, side: THREE.DoubleSide });
  const sock = new THREE.MeshStandardMaterial({ color: 0xc9c2b2, roughness: 0.9, map: fabric?.map || null });
  const shoe = new THREE.MeshPhysicalMaterial({ color: 0x0e0b0a, roughness: 0.35, clearcoat: 0.8, clearcoatRoughness: 0.3 });
  const ribbon = new THREE.MeshStandardMaterial({ color: 0x6a2622, roughness: 0.6 });
  // 自帶髒污，不套共用的磨損（頂面積灰會把頭髮洗成灰白）
  for (const m of [porcelain, bisque, eye, socket, hair, dressMat, lace, sock, shoe, ribbon]) m.userData.noWear = true;
  shared = { porcelain, bisque, eye, socket, hair, dressMat, lace, sock, shoe, ribbon };
  return shared;
}

function head(M, R) {
  const g = new THREE.SphereGeometry(R, 56, 40), p = g.attributes.position, uv = g.attributes.uv, d = new THREE.Vector3();
  const gs = (x, y, z, cx, cy, cz, s) => Math.exp(-((x - cx) ** 2 + (y - cy) ** 2 + (z - cz) ** 2) / s);
  for (let i = 0; i < p.count; i++) {
    d.fromBufferAttribute(p, i).normalize();
    const { x, y, z } = d;
    let k = 1;
    k += 0.07 * (gs(x, y, z, 0.42, -0.18, 0.82, 0.05) + gs(x, y, z, -0.42, -0.18, 0.82, 0.05)); // 臉頰
    k += 0.11 * gs(x, y, z, 0, -0.08, 1, 0.006);   // 鼻
    k -= 0.06 * (gs(x, y, z, 0.32, 0.12, 0.94, 0.012) + gs(x, y, z, -0.32, 0.12, 0.94, 0.012)); // 眼窩
    k += 0.03 * gs(x, y, z, 0, 0.35, 0.9, 0.05);   // 額頭
    k -= 0.05 * gs(x, y, z, 0, -0.75, 0.55, 0.06); // 收下巴
    k += 0.025 * gs(x, y, z, 0, -0.62, 0.72, 0.01); // 下巴尖
    const sy = 1.07, sz = z < 0 ? 0.96 : 1;
    p.setXYZ(i, x * R * k, y * R * k * sy, z * R * k * sz);
    uv.setXY(i, 0.5 + x * 0.5, 0.5 + y * 0.5);
  }
  g.computeVertexNormals();
  const grp = new THREE.Group();
  const h = new THREE.Mesh(g, M.porcelain); grp.add(h);
  // 玻璃眼：右眼在，左眼掉了只剩黑洞
  for (const s of [-1, 1]) {
    const dir = new THREE.Vector3(s * 0.32, 0.12 * 1.07, 0.94).normalize();
    const e = new THREE.Mesh(new THREE.SphereGeometry(R * 0.21, 24, 16), s < 0 ? M.socket : M.eye);
    e.position.copy(dir).multiplyScalar(R * (s < 0 ? 0.84 : 0.88)); e.scale.set(1, 0.85, 0.75); grp.add(e);
    // 上眼瞼（讓眼睛半睜、有陰影）
    const lid = new THREE.Mesh(new THREE.SphereGeometry(R * 0.235, 20, 10, 0, Math.PI * 2, 0, Math.PI * 0.42), M.porcelain); lid.position.copy(e.position); lid.scale.set(1, 0.9, 0.8); lid.lookAt(e.position.clone().multiplyScalar(2)); lid.rotateX(Math.PI / 2 - 0.35); grp.add(lid);
  }
  // 頭髮：髮帽＋捲髮
  const cap = new THREE.SphereGeometry(R * 1.07, 40, 24, 0, Math.PI * 2, 0, Math.PI * 0.56);
  const cp = cap.attributes.position;
  for (let i = 0; i < cp.count; i++) { d.fromBufferAttribute(cp, i); const n = 1 + 0.035 * Math.sin(Math.atan2(d.x, d.z) * 18) * Math.sin(d.y * 60); cp.setXYZ(i, d.x * n, d.y * n * 1.07, d.z * n); }
  cap.computeVertexNormals();
  const capM = new THREE.Mesh(cap, M.hair); capM.rotation.x = -0.42; capM.position.set(0, R * 0.04, -R * 0.06); grp.add(capM);
  const r = rng(11);
  // 瀏海：沿額頭垂下的短捲髮，打破髮帽的直線邊
  for (let i = 0; i < 9; i++) {
    const a = (i / 8 - 0.5) * 1.9, top = new THREE.Vector3(Math.sin(a) * R * 0.98, R * 0.8, Math.cos(a) * R * 0.8);
    const pts = []; for (let k = 0; k <= 16; k++) { const t = k / 16, th = t * 2.2 * Math.PI; pts.push(new THREE.Vector3(top.x * (1 + 0.05 * t) + Math.cos(th) * R * 0.05, top.y - t * R * (0.18 + r() * 0.14) * (1 + Math.abs(a)), top.z + 0.012 * t + Math.sin(th) * R * 0.04)); }
    grp.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 24, R * 0.07, 6, false), M.hair));
  }
  for (let i = 0; i < 16; i++) {
    const a = Math.PI * (0.5 + (i / 15) * 1.0) + (r() - 0.5) * 0.12; // 兩側到後腦
    const top = new THREE.Vector3(Math.sin(a) * R * 0.95, R * (0.15 + r() * 0.3), Math.cos(a) * R * 0.95);
    const len = R * (1.6 + r() * 0.9), turns = 3 + r() * 1.5, rad = R * 0.11;
    const pts = []; for (let k = 0; k <= 40; k++) { const t = k / 40, th = t * turns * Math.PI * 2; pts.push(new THREE.Vector3(top.x * (1 + t * 0.15) + Math.cos(th) * rad, top.y - t * len, top.z * (1 + t * 0.15) + Math.sin(th) * rad)); }
    const tube = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 60, R * 0.075 * (1 - 0.3 * r()), 6, false);
    grp.add(new THREE.Mesh(tube, M.hair));
  }
  // 蝴蝶結
  for (const s of [-1, 1]) { const b = new THREE.Mesh(new THREE.SphereGeometry(R * 0.32, 12, 8), M.ribbon); b.scale.set(1.3, 0.75, 0.35); b.position.set(R * 0.55 + s * R * 0.32, R * 0.95, -R * 0.05); b.rotation.z = s * 0.5; grp.add(b); }
  return grp;
}

const lathe = (pts, mat, seg = 32) => new THREE.Mesh(new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), seg), mat);
function limb(a, b, r0, r1, mat) {
  const len = a.distanceTo(b), g = new THREE.CylinderGeometry(r1, r0, len, 14, 1);
  const m = new THREE.Mesh(g, mat); m.position.copy(a).add(b).multiplyScalar(0.5);
  m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize()); return m;
}

/** 坐姿瓷娃娃；面向 +z，原點在地面 */
export function makePorcelainDoll(fabric, seed = 1) {
  const M = materials(fabric), g = new THREE.Group(), V = (x, y, z) => new THREE.Vector3(x, y, z);
  // 裙子：鐘形、坐下時攤在地上，下擺荷葉邊
  const skirt = new THREE.LatheGeometry([[0.0, 0.205], [0.05, 0.2], [0.062, 0.16], [0.085, 0.1], [0.12, 0.045], [0.142, 0.018], [0.15, 0.008]].map(([r, y]) => new THREE.Vector2(r, y)), 64);
  { const p = skirt.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), a = Math.atan2(z, x); const k = 1 + (y < 0.07 ? 0.06 * Math.sin(a * 22) * (0.07 - y) / 0.07 : 0) + 0.04 * Math.sin(a * 5 + seed); p.setXYZ(i, x * k, y, z * k * 1.1 + (y < 0.12 ? 0.02 : 0)); } skirt.computeVertexNormals(); }
  g.add(new THREE.Mesh(skirt, M.dressMat));
  // 襯裙蕾絲
  const pet = lathe([[0.146, 0.004], [0.152, 0.014], [0.148, 0.02]], M.lace, 64); pet.scale.z = 1.1; pet.position.z = 0.02; g.add(pet);
  // 上身與領口蕾絲
  g.add(lathe([[0.0, 0.2], [0.048, 0.2], [0.05, 0.23], [0.046, 0.27], [0.03, 0.29], [0.0, 0.292]], M.dressMat, 28));
  const collar = new THREE.LatheGeometry([[0.03, 0.29], [0.062, 0.272], [0.07, 0.262]].map(([r, y]) => new THREE.Vector2(r, y)), 48);
  { const p = collar.attributes.position; for (let i = 0; i < p.count; i++) { const a = Math.atan2(p.getZ(i), p.getX(i)); p.setY(i, p.getY(i) + 0.004 * Math.sin(a * 16)); } collar.computeVertexNormals(); }
  g.add(new THREE.Mesh(collar, M.lace));
  // 脖子、頭（略低頭、微歪）
  g.add(limb(V(0, 0.285, 0), V(0, 0.315, 0.004), 0.018, 0.016, M.bisque));
  const hd = head(M, 0.07); hd.position.set(0, 0.075, 0.012); hd.rotation.x = -0.28; // 仰頭看人
  const hg = new THREE.Group(); hg.position.y = 0.3; hg.add(hd); g.add(hg); g.userData.head = hg; // 以脖子為軸
  // 手：泡泡袖 → 瓷手臂，手放在腿上
  for (const s of [-1, 1]) {
    const sl = new THREE.Mesh(new THREE.SphereGeometry(0.032, 16, 12), M.dressMat); sl.scale.set(1, 0.85, 1); sl.position.set(s * 0.058, 0.262, 0); g.add(sl);
    const el = V(s * 0.08, 0.19, 0.05), wr = V(s * 0.04, 0.155, 0.125);
    g.add(limb(V(s * 0.062, 0.25, 0.005), el, 0.02, 0.017, M.dressMat)); // 袖子
    g.add(limb(el, wr, 0.018, 0.016, M.dressMat)); // 長袖
    const cuff = new THREE.Mesh(new THREE.TorusGeometry(0.016, 0.004, 6, 16), M.lace); cuff.position.copy(wr); cuff.lookAt(wr.clone().add(wr.clone().sub(el))); g.add(cuff);
    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.015, 12, 10), M.bisque); hand.scale.set(0.75, 0.5, 1.2); hand.position.copy(wr).add(V(-s * 0.004, -0.006, 0.02)); g.add(hand);
    // 腿：白襪往前伸、黑皮鞋
    const hip = V(s * 0.035, 0.035, 0.03), ank = V(s * 0.05, 0.028, 0.2);
    g.add(limb(hip, ank, 0.022, 0.015, M.sock));
    const sh = new THREE.Mesh(new THREE.CapsuleGeometry(0.016, 0.035, 6, 12), M.shoe); sh.rotation.x = Math.PI / 2; sh.scale.set(1.05, 1, 0.85); sh.position.set(s * 0.05, 0.022, 0.222); g.add(sh);
    const strap = new THREE.Mesh(new THREE.TorusGeometry(0.016, 0.0025, 6, 16, Math.PI), M.shoe); strap.position.set(s * 0.05, 0.026, 0.212); strap.rotation.y = Math.PI / 2; g.add(strap);
  }
  g.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  g.scale.setScalar(1.15);
  return g;
}
