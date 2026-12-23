// 各樓層任務的場景物件：任務物品、放置點、往上樓梯的鐵柵門（任務完成才打開）
// 2F 找回小雨的布偶放回她的病床、3F 找保險絲裝回配電箱、4F 關掉一直響的監視器、5F 找蠟燭在休息室點起來、6F 院長室的鑰匙（原有）
import * as THREE from 'three';
import { FH, CEIL } from './BuildKit.js';
import * as P from './ProcProps.js';
import * as Q from './ProcProps2.js';
import { hauntTex, whenReleased } from '../horror/HauntArt.js';
import HOSPITAL_SPOTS from './taskSpots.json'; // 任務道具的候選點（qa/spots.js 依可達性篩過）

const W = 48;
/** 各層往上的樓梯在哪一側（另一側是從下面上來的樓梯） */
export const UP_SIDE = { 1: 'W', 2: 'E', 3: 'W', 4: 'E', 5: 'W', 6: 'E' };
export const sideX = (side, x) => (side === 'E' ? x : W - x);

function flameTex() {
  const c = document.createElement('canvas'); c.width = 32; c.height = 64; const g = c.getContext('2d');
  const gr = g.createRadialGradient(16, 44, 1, 16, 40, 22); gr.addColorStop(0, 'rgba(255,250,220,1)'); gr.addColorStop(0.35, 'rgba(255,190,90,0.9)'); gr.addColorStop(1, 'rgba(255,120,30,0)');
  g.fillStyle = gr; g.beginPath(); g.ellipse(16, 40, 9, 22, 0, 0, 7); g.fill();
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

export function buildTasks(b) {
  const ctx = b.ctx, B = ctx.B, M = ctx.M;
  const T = { floors: {}, gates: {} };
  const fabric = M.fabric.clone(); fabric.color = new THREE.Color(0x9c8577);
  const fabric2 = M.fabric.clone(); fabric2.color = new THREE.Color(0x8b9aa2);
  const wax = new THREE.MeshStandardMaterial({ color: 0xe6dcc4, roughness: 0.6, emissive: 0x100c06 });
  const ceramic = new THREE.MeshStandardMaterial({ color: 0xd8d2c4, roughness: 0.35 });
  const black = new THREE.MeshStandardMaterial({ color: 0x080706, roughness: 0.3 });
  const flameMat = new THREE.SpriteMaterial({ map: hauntTex('candle_flame.png', flameTex), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false });

  // ---- 物件 ----
  const teddy = (mat) => {
    const g = new THREE.Group(), s = (r, x, y, z, sx = 1, sy = 1, sz = 1, m = mat) => { const o = new THREE.Mesh(new THREE.SphereGeometry(r, 14, 10), m); o.position.set(x, y, z); o.scale.set(sx, sy, sz); o.castShadow = true; g.add(o); return o; };
    s(0.085, 0, 0.1, 0, 1, 1.15, 0.85); s(0.07, 0, 0.235, 0.005);
    s(0.028, -0.05, 0.29, 0, 1, 1, 0.6); s(0.028, 0.05, 0.29, 0, 1, 1, 0.6);
    s(0.03, -0.09, 0.13, 0.02, 1, 1.4, 1); s(0.03, 0.09, 0.13, 0.02, 1, 1.4, 1);
    s(0.034, -0.045, 0.03, 0.05, 1, 0.8, 1.3); s(0.034, 0.045, 0.03, 0.05, 1, 0.8, 1.3);
    s(0.03, 0, 0.22, 0.06, 1, 0.8, 0.8); // 鼻口
    s(0.011, -0.026, 0.255, 0.06, 1, 1, 1, black); // 只剩一顆眼睛
    return g;
  };
  const fuse = () => {
    const g = new THREE.Group();
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.07, 12), ceramic); body.rotation.z = Math.PI / 2; g.add(body);
    for (const s of [-1, 1]) { const c = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 0.02, 12), B.chrome); c.rotation.z = Math.PI / 2; c.position.x = s * 0.04; g.add(c); }
    g.children.forEach((o) => (o.castShadow = true)); g.position.y = 0.024; const w = new THREE.Group(); w.add(g); return w;
  };
  const candle = (h = 0.14) => {
    const g = new THREE.Group();
    const c = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.022, h, 12), wax); c.position.y = h / 2; c.castShadow = true; g.add(c);
    const fl = new THREE.Sprite(flameMat.clone()); fl.scale.set(0.035, 0.07, 1); fl.position.y = h + 0.03; fl.visible = false; g.add(fl);
    g.userData.flame = fl; return g;
  };

  /** 物品放到底下第一個表面上（家具或地板） */
  const rc = new THREE.Raycaster(), down = new THREE.Vector3(0, -1, 0); rc.camera = new THREE.PerspectiveCamera();
  const settle = (f, obj, x, z, fromY = 1.25, boxes = true) => {
    const y0 = f * FH, o = new THREE.Vector3(x, y0 + fromY, z);
    ctx.groups[f].updateMatrixWorld(true);
    rc.set(o, down); rc.far = fromY + 0.1;
    const hit = rc.intersectObjects(ctx.groups[f].children, true).find((h) => h.object.visible !== false && !h.object.material?.transparent && !obj.getObjectById(h.object.id));
    let top = hit ? Math.max(hit.point.y, y0) : y0;
    if (boxes) for (const bx of ctx.world.boxes) if (bx.enabled !== false && x > bx.minX && x < bx.maxX && z > bx.minZ && z < bx.maxZ && bx.maxY <= o.y && bx.maxY > top) top = bx.maxY;
    return top - y0;
  };
  // 任務物品上方的一點微光（暗處也找得到，手機上尤其需要）
  const glintTex = (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'); const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, 'rgba(255,250,230,1)'); gr.addColorStop(0.25, 'rgba(255,240,200,0.45)'); gr.addColorStop(1, 'rgba(255,230,180,0)'); g.fillStyle = gr; g.fillRect(0, 0, 64, 64); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; })();
  const glint = (parent, y, s = 0.55) => { const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: glintTex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, opacity: 0.3 })); sp.scale.set(s, s, 1); sp.position.y = y; parent.add(sp); return sp; };
  T.glint = glint;

  // ---- 任務道具隨機擺放：床、桌、櫃子、馬桶、層架、沙發…每局不一樣 ----
  // 候選點：建造時記下的家具表面（b.spots）＋每張床；給 qa/spots.js 篩可達性後存成 taskSpots.json
  ctx.groups.forEach((g, f) => g.traverse((o) => {
    if (o.userData.mattress && Math.abs(o.rotation.x) < 0.01 && Math.abs(o.rotation.z) < 0.01) for (const lz of [-0.45, 0.35]) b.spots.push({ f, x: o.position.x + lz * Math.sin(o.rotation.y), z: o.position.z + lz * Math.cos(o.rotation.y), kind: 'bed' });
  }));
  T.spots = b.spots;
  const notesAt = (f) => ctx.interact.items.filter((i) => i.floor === f).map((i) => [i.pos.x, i.pos.z, 0.8]);
  /** 從候選點挑 n 個：彼此離遠一點、盡量不同種類的家具；avoid＝[x, z, 半徑] */
  const pickSpots = (f, n, avoid = [], fallback = []) => {
    const all = ((b.taskSpots || HOSPITAL_SPOTS)[f] || []).filter(([x, z]) => avoid.concat(notesAt(f)).every(([ax, az, r]) => Math.hypot(x - ax, z - az) > r));
    for (let i = all.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [all[i], all[j]] = [all[j], all[i]]; }
    const out = [];
    for (const [minD, uniq] of [[7, true], [5, false], [3, false], [0, false]]) {
      for (const s of all) {
        if (out.length >= n) break;
        if (out.includes(s) || out.some((o) => Math.hypot(o[0] - s[0], o[1] - s[1]) < minD || (uniq && o[2] === s[2]))) continue;
        out.push(s);
      }
    }
    while (out.length < n && fallback.length) out.push([...fallback.shift(), 'floor', 1.25]);
    return out.map(([x, z, kind, fy]) => ({ x, z, kind, fy }));
  };
  T.pickSpots = pickSpots;
  const item = (f, task, mesh, x, z, label, extra = {}) => {
    let y = extra.y ?? settle(f, mesh, x, z, extra.fy ?? 1.25, !extra.kind || extra.kind === 'shelf' || extra.kind === 'floor');
    // 家具模型是邊玩邊下載的：建造時射線打不到，改用候選點記下的表面高度（fy＝表面＋0.3）
    if (extra.y == null && extra.fy != null && extra.fy !== 1.5 && extra.kind !== 'floor') y = Math.max(y, extra.fy - 0.3); // 床、推床的碰撞盒比床面高，只信射線
    mesh.scale.setScalar(extra.scale ?? 1);
    b.add(f, mesh, x, y + 0.002, z, extra.rot ?? Math.random() * 6, false);
    const it = ctx.interact.add({ type: 'task', task, pos: new THREE.Vector3(x, f * FH + y + 0.15, z), floor: f, label, icon: 'hand', size: extra.size ?? 0.35, reach: 2.3, mesh, noOcclude: true, ...extra.it });
    it.glint = glint(mesh, (extra.gy ?? 0.2) / (extra.scale ?? 1));
    return it;
  };
  // 任務完成才出現的線索（一開始藏起來；Tasks.complete 打開）
  T.reward = {}; T.reveal = {};
  const reward = (f, id, x, z, y = null) => {
    const yy = y ?? settle(f, new THREE.Group(), x, z, 1.3, false);
    const it = b.note(f, x, yy, z, id, Math.random() * 6);
    it.enabled = false; it.mesh.visible = false; it.glint = glint(it.mesh, 0.12, 0.45);
    T.reward[f] = it; return it;
  };
  const canvasTex = (w, h, draw) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; };
  const plate = (text, scratch) => canvasTex(256, 96, (g, w, h) => {
    g.fillStyle = '#d9d2bf'; g.fillRect(0, 0, w, h); g.strokeStyle = '#6d6556'; g.lineWidth = 6; g.strokeRect(3, 3, w - 6, h - 6);
    g.fillStyle = '#2b2620'; g.font = 'bold 58px "Noto Serif TC","Songti TC",serif'; g.textAlign = 'center'; g.fillText(text, w / 2, 70);
    if (scratch) { g.strokeStyle = 'rgba(20,18,15,0.95)'; g.lineWidth = 5; for (let i = 0; i < 40; i++) { g.beginPath(); g.moveTo(108 + Math.random() * 30, 18 + Math.random() * 60); g.lineTo(150 + Math.random() * 60, 18 + Math.random() * 60); g.stroke(); } }
    for (let i = 0; i < 300; i++) { g.fillStyle = `rgba(60,50,40,${Math.random() * 0.25})`; g.fillRect(Math.random() * w, Math.random() * h, 2, 2); }
  });
  const star = () => canvasTex(96, 96, (g, w, h) => {
    g.fillStyle = '#a89c84'; g.fillRect(0, 0, w, h);
    g.strokeStyle = '#7a4a08'; g.fillStyle = '#e0a21c'; g.lineWidth = 5; g.beginPath();
    for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + (i * Math.PI) / 5, r = i % 2 ? 15 : 36; g.lineTo(48 + Math.cos(a) * r + (Math.random() - 0.5) * 4, 50 + Math.sin(a) * r + (Math.random() - 0.5) * 4); }
    g.closePath(); g.fill(); g.stroke();
    g.fillStyle = 'rgba(200,190,160,0.8)'; g.fillRect(30, 0, 36, 9);
  });

  // ---- 上樓鐵柵門：2F～5F ----
  for (const f of (b.customGates ? [] : [2, 3, 4, 5])) {
    const side = UP_SIDE[f], s = side === 'E' ? 1 : -1, y0 = f * FH, z = 14.35, w = 2.86, h = 2.5;
    const pivot = new THREE.Group(); pivot.position.set(sideX(side, 42.06), y0, z);
    const bars = P.ironBars(ctx.kM, w, h); bars.position.x = s * w / 2; pivot.add(bars);
    // 鐵鍊與大鎖（鎖在門與中央隔牆之間）
    const chain = new THREE.Group(); chain.position.set(s * (w - 0.04), 1.05, 0);
    for (let i = 0; i < 7; i++) { const l = new THREE.Mesh(new THREE.TorusGeometry(0.03, 0.007, 6, 10), M.rusty); l.position.set(0, 0.18 - i * 0.05, (i % 2) * 0.005); l.rotation.y = (i % 2) * Math.PI / 2; chain.add(l); }
    const lock = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.08, 0.035), M.rusty); lock.position.y = -0.2; chain.add(lock);
    pivot.add(chain);
    ctx.groups[f].add(pivot);
    const xs = [sideX(side, 42.05), sideX(side, 44.95)].sort((a, c) => a - c);
    const box = ctx.world.addBox(xs[0], xs[1], y0, y0 + 2.7, z - 0.1, z + 0.1, 'prop');
    const info = ctx.interact.add({ type: 'gate', pos: new THREE.Vector3(sideX(side, 43.5), y0 + 1.1, z - 0.1), floor: f, label: '鐵門', icon: 'hand', size: 1.0, reach: 2.6, noOcclude: true });
    T.gates[f] = { pivot, chain, box, info, side, s, open: 0, target: 0 };
    // 這一側往上的樓梯被門擋住，滾落物事件不用這座
    b.anchors.stairs = b.anchors.stairs.filter((st) => !(st.floor === f && st.side === side));
  }

  // 各景點的樓層任務（醫院：hospitalFloors；飯店：HotelBuilder 提供 taskFloors）
  const K = { b, ctx, B, M, T, item, reward, pickSpots, settle, glint, canvasTex, plate, star, teddy, fuse, candle, fabric, fabric2, wax, ceramic, black, flameMat };
  (b.taskFloors || hospitalFloors)(K);
  return T;
}

function hospitalFloors(K) {
  const { b, ctx, B, M, T, item, reward, pickSpots, settle, glint, canvasTex, plate, star, teddy, fuse, candle, fabric, fabric2, wax, ceramic, black, flameMat } = K;
  // ---- 2F：小雨的布偶 → 她的病床（北側 12～18 那間，床頭有名牌） ----
  {
    const f = 2;
    let bed = null;
    ctx.groups[f].traverse((o) => { if (!bed && o.userData.mattress && o.position.x > 12 && o.position.x < 18 && o.position.z > 11.5 && Math.abs(o.rotation.x) < 0.01) bed = o; });
    if (!bed) { b.prop('old_bed_frame', f, 15, 18.6, Math.PI); bed = Q.bedding(b.X, 9); b.add(f, bed, 15, 0.44, 18.6, Math.PI); }
    const bx = bed.position.x, bz = bed.position.z;
    // 床頭名牌被人刮掉（院長抹掉她的名字）；床頭貼著她畫的三顆星星（日記裡的線索）
    const plateMat = (t) => new THREE.MeshStandardMaterial({ map: t, roughness: 0.8, polygonOffset: true, polygonOffsetFactor: -2 });
    const plateA = new THREE.Mesh(new THREE.PlaneGeometry(0.3, 0.11), plateMat(plate('林小雨', true)));
    const plateB = new THREE.Mesh(new THREE.PlaneGeometry(0.3, 0.11), plateMat(plate('林小雨', false))); plateB.visible = false;
    for (const pm of [plateA, plateB]) b.add(f, pm, bx, 1.25, 19.85, Math.PI, false);
    for (let i = 0; i < 3; i++) { const s = new THREE.Mesh(new THREE.PlaneGeometry(0.2, 0.2), new THREE.MeshStandardMaterial({ map: star(), roughness: 0.9, color: 0x9a9a9a, polygonOffset: true, polygonOffsetFactor: -2 })); b.add(f, s, bx - 0.3 + i * 0.3, 1.6 + (i % 2) * 0.1, 19.855, Math.PI, false); s.rotation.z = (Math.random() - 0.5) * 0.5; }
    T.reveal[2] = { plateA, plateB };
    reward(f, 't2', bx + 0.15, bz + 0.25);
    const items = pickSpots(f, 3, [[bx, bz, 2.5]], [[19.0, 7.6], [11.4, 12.2], [31.0, 7.5]]).map((s, i) => item(f, 2, teddy(i === 1 ? fabric2 : fabric), s.x, s.z, '撿起布偶', { scale: s.kind === 'shelf' ? 1.25 : 1.6, gy: 0.3, fy: s.fy, kind: s.kind }));
    const placed = [0, 1, 2].map((i) => { const t = teddy(i === 1 ? fabric2 : fabric); b.add(f, t, bx - 0.35 + i * 0.35, 0.62, bz - 0.55, Math.PI + (i - 1) * 0.3, false); t.visible = false; return t; });
    const dep = ctx.interact.add({ type: 'task', task: 2, deposit: true, pos: new THREE.Vector3(bx, f * FH + 0.75, bz - 0.4), floor: f, label: '把布偶放在床上', icon: 'hand', size: 0.6, reach: 2.4, noOcclude: true, enabled: false });
    T.floors[f] = { kind: 'deliver', n: 3, items, deposit: dep, placed };
  }

  // ---- 3F：保險絲 ×2 → 走廊東端的配電箱 ----
  {
    const f = 3, bxX = 40.6, bxZ = 8.6, y = 1.35;
    const g = new THREE.Group();
    const paint = M.paintTex.clone(); paint.color = new THREE.Color(0x8d958c);
    const add = (geo, m, x, yy, zz) => { const o = new THREE.Mesh(geo, m); o.position.set(x, yy, zz); o.castShadow = true; g.add(o); return o; };
    add(new THREE.BoxGeometry(0.5, 0.7, 0.16), paint, 0, 0, 0.08);
    const door = add(new THREE.BoxGeometry(0.5, 0.7, 0.02).translate(0.25, 0, 0), paint, -0.25, 0, 0.17); door.rotation.y = -1.9; // 半開的箱門
    add(new THREE.BoxGeometry(0.44, 0.62, 0.01), black, 0, 0, 0.161);
    for (const xx of [-0.1, 0.1]) { add(new THREE.BoxGeometry(0.13, 0.05, 0.03), ceramic, xx, 0.12, 0.17); }
    add(new THREE.BoxGeometry(0.05, 0.12, 0.04), B.chrome, 0.14, -0.18, 0.18); // 總開關
    b.add(f, g, bxX, y, bxZ, 0, false);
    const placed = [-0.1, 0.1].map((xx) => { const fz = fuse(); fz.children[0].position.y = 0; fz.position.set(xx, 0.12, 0.2); fz.visible = false; g.add(fz); return fz; });
    const items = pickSpots(f, 2, [[bxX, bxZ, 2]], [[5.4, 7.7], [12.8, 12.3]]).map((s) => item(f, 3, fuse(), s.x, s.z, '撿起保險絲', { scale: 1.8, size: 0.3, gy: 0.12, fy: s.fy, kind: s.kind }));
    const dep = ctx.interact.add({ type: 'task', task: 3, deposit: true, pos: new THREE.Vector3(bxX, f * FH + y, bxZ + 0.15), floor: f, label: '裝上保險絲', icon: 'hand', size: 0.45, reach: 2.2, noOcclude: true, enabled: false });
    T.floors[f] = { kind: 'deliver', n: 2, items, deposit: dep, placed, boxPos: new THREE.Vector3(bxX, f * FH + y, bxZ + 0.2) };
    // 第一手術室（x 6～14）：電一來，無影燈亮起，照出手術台上平放的白色病人袍
    const ox = 10, oz = 4.25;
    const light = new THREE.SpotLight(0xfff2dc, 0, 7, 0.55, 0.6, 1.6); light.position.set(ox, f * FH + 2.45, oz); light.target.position.set(ox, f * FH, oz);
    ctx.groups[f].add(light, light.target);
    const disc = new THREE.Mesh(new THREE.CircleGeometry(0.3, 24).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x000000, side: THREE.DoubleSide }));
    b.add(f, disc, ox + 0.02, CEIL - 0.87, oz, 0, false);
    const gown = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 1.15, 6, 10).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: hauntTex('fabric_sheet.jpg', () => new THREE.Texture()), color: 0xd8d6cf, roughness: 0.9, side: THREE.DoubleSide }));
    { const p = gown.geometry.attributes.position; for (let i = 0; i < p.count; i++) p.setY(i, Math.sin(p.getX(i) * 9) * 0.012 + Math.cos(p.getZ(i) * 7) * 0.01); gown.geometry.computeVertexNormals(); }
    const gy = settle(f, gown, ox - 0.4, oz, 1.4, false);
    b.add(f, gown, ox - 0.4, gy + 0.01, oz, Math.PI / 2 + 0.15, false);
    T.reveal[3] = { light, disc };
    reward(f, 't3', bxX + 0.1, bxZ + 0.55, 0.005);
  }

  // ---- 4F：三台一直響的監視器 ----
  {
    const f = 4, mons = [];
    // 攜帶式生理監視器：被丟在床上、桌上、櫃子上，一直響
    const shell = new THREE.MeshStandardMaterial({ color: 0x9a9a8e, roughness: 0.55, metalness: 0.05 }), dark = new THREE.MeshStandardMaterial({ color: 0x1c1d1c, roughness: 0.5 });
    const ecg = canvasTex(256, 154, (g, w, h) => {
      g.fillStyle = '#020604'; g.fillRect(0, 0, w, h); g.strokeStyle = 'rgba(60,160,90,0.18)'; g.lineWidth = 1;
      for (let x = 0; x < w; x += 16) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, h); g.stroke(); } for (let y = 0; y < h; y += 16) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); }
      g.fillStyle = '#7dffa8'; g.font = 'bold 17px monospace'; g.fillText('LIN  ○ YU   F 17', 10, 24); g.fillText('11-13   02:31', 10, 46);
      g.font = 'bold 30px monospace'; g.fillStyle = '#ff6060'; g.fillText('HR  0', 150, 46);
      g.strokeStyle = '#7dffa8'; g.lineWidth = 3; g.beginPath(); g.moveTo(0, 105);
      for (let x = 0; x <= w; x += 2) { const q = x % 64; let y = 105; if (x < 120) { if (q > 20 && q < 24) y = 105 - (q - 20) * 14; else if (q >= 24 && q < 28) y = 49 + (q - 24) * 22; else if (q >= 28 && q < 31) y = 137 - (q - 28) * 11; } g.lineTo(x, y); }
      g.stroke();
    });
    const spots4 = pickSpots(f, 4, [], [[11.5, 7.6], [12.8, 12.5], [33.5, 7.6], [24, 7.6]]);
    for (const [si, s] of spots4.entries()) {
      const hers = si === 3; // 第 4 台：關掉 3 台以後才響起來，螢幕上是小雨的資料
      const m = new THREE.Group(), scr = new THREE.MeshStandardMaterial({ color: 0x000000, emissive: hers ? 0xffffff : 0xff3030, emissiveMap: hers ? ecg : null, emissiveIntensity: hers ? 0 : 1.4, roughness: 0.3 });
      const body = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.25, 0.22), shell); body.position.y = 0.125; m.add(body);
      const bez = new THREE.Mesh(new THREE.BoxGeometry(0.29, 0.19, 0.01), dark); bez.position.set(-0.01, 0.135, 0.111); m.add(bez);
      const sc = new THREE.Mesh(new THREE.PlaneGeometry(0.25, 0.15), scr); sc.position.set(-0.01, 0.135, 0.117); m.add(sc);
      const hd = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.025, 0.03), dark); hd.position.set(0, 0.27, 0); m.add(hd);
      const cab = new THREE.Mesh(new THREE.TorusGeometry(0.09, 0.008, 6, 20, 4), dark); cab.rotation.x = Math.PI / 2; cab.position.set(0.16, 0.01, 0.12); m.add(cab);
      if (hers) { const b2 = bez.clone(); b2.position.z = -0.111; m.add(b2); const s2 = sc.clone(); s2.position.z = -0.117; s2.rotation.y = Math.PI; m.add(s2); } // 兩面都有螢幕，從哪邊走過來都看得到
      const it = item(f, 4, m, s.x, s.z, '關掉監視器', { size: 0.4, gy: 0.3, fy: s.fy, kind: s.kind });
      it.screen = scr; it.obj = m; mons.push(it);
      if (hers) { it.dormant = true; it.enabled = false; it.hers = true; reward(f, 't4', s.x + 0.32, s.z + 0.05, it.pos.y - f * FH - 0.15); }
    }
    T.floors[f] = { kind: 'switch', n: 3, items: mons };
  }

  // ---- 5F：蠟燭 ×3 → 休息室的桌上點起來 ----
  {
    const f = 5;
    const tx = 38.4, tz = 2.25;
    const items = pickSpots(f, 3, [[tx, tz, 2.5]], [[19.0, 7.7], [11.4, 12.2], [25.4, 12.2]]).map((s, i) => item(f, 5, candle(0.12 + i * 0.02), s.x, s.z, '撿起蠟燭', { scale: 1.4, size: 0.3, gy: 0.22, fy: s.fy, kind: s.kind }));
    const ty = settle(f, new THREE.Group(), tx, tz, 1.0);
    const placed = [[-0.18, 0.05], [0, -0.08], [0.18, 0.06]].map(([dx, dz], i) => { const c = candle(0.12 + i * 0.02); b.add(f, c, tx + dx, ty + 0.002, tz + dz, 0, false); c.visible = false; return c; });
    const dep = ctx.interact.add({ type: 'task', task: 5, deposit: true, pos: new THREE.Vector3(tx, f * FH + ty + 0.1, tz), floor: f, label: '點起蠟燭', icon: 'hand', size: 0.5, reach: 2.3, noOcclude: true, enabled: false });
    T.floors[f] = { kind: 'deliver', n: 3, items, deposit: dep, placed, tablePos: new THREE.Vector3(tx, f * FH + ty + 0.2, tz) };
    // 桌上倒扣的相框：蠟燭點齊後自己立起來，遺照上的臉就是一直追你的那個人
    const frame = new THREE.Group(), pivot = new THREE.Group(); frame.add(pivot);
    const wood = new THREE.MeshStandardMaterial({ color: 0x2a1d14, roughness: 0.6 });
    const back = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.39, 0.02), wood); back.position.set(0, 0.195, -0.01); pivot.add(back);
    const phGeo = new THREE.PlaneGeometry(0.24, 0.32), uv = phGeo.attributes.uv; // 只取圖上的臉
    for (let i = 0; i < uv.count; i++) uv.setXY(i, 0.33 + uv.getX(i) * 0.34, 0.735 + uv.getY(i) * 0.265);
    const photo = new THREE.Mesh(phGeo, new THREE.MeshStandardMaterial({ map: hauntTex('apparition_a.png', () => new THREE.Texture()), color: 0xb7a88c, roughness: 0.5, emissive: 0x0e0c09 }));
    photo.position.set(0, 0.195, 0.001); pivot.add(photo);
    const rib = new THREE.Mesh(new THREE.PlaneGeometry(0.04, 0.17), new THREE.MeshStandardMaterial({ color: 0x050505, roughness: 0.7 })); rib.position.set(0.11, 0.34, 0.003); rib.rotation.z = Math.PI / 4; pivot.add(rib);
    const rib2 = rib.clone(); rib2.position.x = -0.11; rib2.rotation.z = -Math.PI / 4; pivot.add(rib2);
    pivot.rotation.x = Math.PI / 2; pivot.position.y = 0.021; // 倒扣（照片朝下）
    b.add(f, frame, tx, ty + 0.002, tz - 0.3, 0, false);
    T.reveal[5] = { pivot };
    reward(f, 't5', tx + 0.34, tz + 0.12, ty);
  }

  // ---- 6F：小雨的兩張畫＋院長室鑰匙（三件都拿到，頂樓的門才打開） ----
  {
    const f = 6, loader = new THREE.ImageLoader(), base = import.meta.env.BASE_URL + 'story/';
    const pics = [
      { id: 1, x: 14.105, y: 1.5, z: 15.2, rot: Math.PI / 2 }, // ECT 治療室西牆
      { id: 2, x: 21.0, y: 1.5, z: 0.385, rot: 0 }, // 隔離病房（18～24）南牆軟墊
    ].map((p) => {
      const tex = new THREE.Texture(); whenReleased(() => loader.load(base + `xiaoyu_draw_${p.id}.jpg`, (img) => { tex.image = img; tex.needsUpdate = true; })); tex.colorSpace = THREE.SRGBColorSpace;
      const g = new THREE.Group();
      const paper = new THREE.Mesh(new THREE.PlaneGeometry(0.6, 0.45), new THREE.MeshStandardMaterial({ map: tex, color: 0xc8c2b4, roughness: 0.95, emissive: 0x0c0a07, polygonOffset: true, polygonOffsetFactor: -2 }));
      paper.rotation.z = (p.id === 1 ? -0.04 : 0.05); g.add(paper);
      b.add(f, g, p.x, p.y, p.z, p.rot, false);
      const it = ctx.interact.add({ type: 'task', task: 6, story: p.id, pos: new THREE.Vector3(p.x, f * FH + p.y, p.z), floor: f, label: '檢視小雨的畫', icon: 'eye', size: 0.45, reach: 2.4, mesh: g, noOcclude: true, img: base + `xiaoyu_draw_${p.id}.jpg` });
      it.glint = glint(g, 0.32, 0.5);
      return it;
    });
    T.floors[6] = { kind: 'collect', n: 3, items: pics };
  }
}
