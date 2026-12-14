// 各樓層任務的場景物件：任務物品、放置點、往上樓梯的鐵柵門（任務完成才打開）
// 2F 找回小雨的布偶放回她的病床、3F 找保險絲裝回配電箱、4F 關掉一直響的監視器、5F 找蠟燭在休息室點起來、6F 院長室的鑰匙（原有）
import * as THREE from 'three';
import { FH } from './BuildKit.js';
import * as P from './ProcProps.js';
import * as Q from './ProcProps2.js';
import { hauntTex } from '../horror/HauntArt.js';
import SPOTS from './taskSpots.json'; // 任務道具的候選點（qa/spots.js 依可達性篩過）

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
    const all = (SPOTS[f] || []).filter(([x, z]) => avoid.concat(notesAt(f)).every(([ax, az, r]) => Math.hypot(x - ax, z - az) > r));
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
    const y = extra.y ?? settle(f, mesh, x, z, extra.fy ?? 1.25, !extra.kind || extra.kind === 'shelf' || extra.kind === 'floor'); // 床、推床的碰撞盒比床面高，只信射線
    mesh.scale.setScalar(extra.scale ?? 1);
    b.add(f, mesh, x, y + 0.002, z, extra.rot ?? Math.random() * 6, false);
    const it = ctx.interact.add({ type: 'task', task, pos: new THREE.Vector3(x, f * FH + y + 0.15, z), floor: f, label, icon: 'hand', size: extra.size ?? 0.35, reach: 2.3, mesh, noOcclude: true, ...extra.it });
    it.glint = glint(mesh, (extra.gy ?? 0.2) / (extra.scale ?? 1));
    return it;
  };

  // ---- 上樓鐵柵門：2F～5F ----
  for (const f of [2, 3, 4, 5]) {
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

  // ---- 2F：小雨的布偶 → 她的病床（北側 12～18 那間，床頭有名牌） ----
  {
    const f = 2;
    let bed = null;
    ctx.groups[f].traverse((o) => { if (!bed && o.userData.mattress && o.position.x > 12 && o.position.x < 18 && o.position.z > 11.5 && Math.abs(o.rotation.x) < 0.01) bed = o; });
    if (!bed) { b.prop('old_bed_frame', f, 15, 18.6, Math.PI); bed = Q.mattress(b.X, 9); b.add(f, bed, 15, 0.44, 18.6, Math.PI); }
    const bx = bed.position.x, bz = bed.position.z;
    b.wallText(f, '林小雨', bx, 1.45, 19.86, Math.PI, 0.22, '#d8d0bc');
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
  }

  // ---- 4F：三台一直響的監視器 ----
  {
    const f = 4, mons = [];
    // 攜帶式生理監視器：被丟在床上、桌上、櫃子上，一直響
    const shell = new THREE.MeshStandardMaterial({ color: 0x9a9a8e, roughness: 0.55, metalness: 0.05 }), dark = new THREE.MeshStandardMaterial({ color: 0x1c1d1c, roughness: 0.5 });
    for (const s of pickSpots(f, 3, [], [[11.5, 7.6], [12.8, 12.5], [33.5, 7.6]])) {
      const m = new THREE.Group(), scr = new THREE.MeshStandardMaterial({ color: 0x000000, emissive: 0xff3030, emissiveIntensity: 1.4, roughness: 0.3 });
      const body = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.25, 0.22), shell); body.position.y = 0.125; m.add(body);
      const bez = new THREE.Mesh(new THREE.BoxGeometry(0.29, 0.19, 0.01), dark); bez.position.set(-0.01, 0.135, 0.111); m.add(bez);
      const sc = new THREE.Mesh(new THREE.PlaneGeometry(0.25, 0.15), scr); sc.position.set(-0.01, 0.135, 0.117); m.add(sc);
      const hd = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.025, 0.03), dark); hd.position.set(0, 0.27, 0); m.add(hd);
      const cab = new THREE.Mesh(new THREE.TorusGeometry(0.09, 0.008, 6, 20, 4), dark); cab.rotation.x = Math.PI / 2; cab.position.set(0.16, 0.01, 0.12); m.add(cab);
      const it = item(f, 4, m, s.x, s.z, '關掉監視器', { size: 0.4, gy: 0.3, fy: s.fy, kind: s.kind });
      it.screen = scr; it.obj = m; mons.push(it);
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
  }

  // ---- 6F：小雨的兩張畫＋院長室鑰匙（三件都拿到，頂樓的門才打開） ----
  {
    const f = 6, loader = new THREE.TextureLoader(), base = import.meta.env.BASE_URL + 'story/';
    const pics = [
      { id: 1, x: 14.105, y: 1.5, z: 15.2, rot: Math.PI / 2 }, // ECT 治療室西牆
      { id: 2, x: 21.0, y: 1.5, z: 0.385, rot: 0 }, // 隔離病房（18～24）南牆軟墊
    ].map((p) => {
      const tex = loader.load(base + `xiaoyu_draw_${p.id}.jpg`); tex.colorSpace = THREE.SRGBColorSpace;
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
  return T;
}
