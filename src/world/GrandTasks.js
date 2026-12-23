// 金悅大飯店（口字形新版）的樓層任務與「往上的路」
// 2F 保險絲 ×2 → 金鳳廳舞台旁的配電箱；主桌上方的燈亮起，照出攤在主桌上的白紗 → B 梯的鐵柵門打開
// 3F 婉清的 3 樣東西放回 312 的床上 → 鏡子上的口紅字浮出來 → A 梯的鐵柵門打開
// 4F 接起一直響的客房電話 ×3 → 第 4 支來電顯示「內線 606」→ 卡住的 2 號電梯門自己滑開（車廂頂可以爬上 5F）
// 5F 紅蠟燭 ×3 → 員工休息室桌上點起來 → 倒扣的婚紗照立起來 → 中庭逃生門的鐵鍊斷掉
// 6F 明遠的 2 頁筆記＋行政辦公室的鑰匙 → D 梯往頂樓的門打開
import * as THREE from 'three';
import { FH, CEIL } from './BuildKit.js';
import * as P from './ProcProps.js';
import { hauntTex } from '../horror/HauntArt.js';

export function grandTasks(K) {
  const { b, ctx, B, M, T, item, reward, pickSpots, settle, glint, canvasTex, fuse, candle, black, ceramic } = K;
  const A = ctx.assets;
  const model = (name, s = 1) => { const m = A.clone(name) || new THREE.Group(); const w = new THREE.Group(); m.scale.setScalar(s); w.add(m); return w; };
  T.ghost = {};

  /** 鐵柵門（擋住樓梯間往走廊的開口）：axis 'z' 表示門扇沿 z 方向（立在 x = at 的牆上） */
  const ironGate = (f, at, a0, a1) => {
    const y0 = f * FH, w = (a1 - a0) / 2, h = 2.6, dirIn = at > 24 ? 1 : -1;
    const leaves = [[a0, 1], [a1, -1]].map(([a, s]) => {
      const pv = new THREE.Group(); pv.position.set(at, y0, a);
      const bars = P.ironBars(ctx.kM, w - 0.02, h); bars.rotation.y = -Math.PI / 2; bars.position.z = s * w / 2; pv.add(bars);
      ctx.groups[f].add(pv); return { pv, s };
    });
    const chain = new THREE.Group(); chain.position.set(0.05, 1.05, w - 0.06); leaves[0].pv.add(chain);
    for (let i = 0; i < 7; i++) { const l = new THREE.Mesh(new THREE.TorusGeometry(0.03, 0.007, 6, 10), M.rusty); l.position.set((i % 2) * 0.005, 0.18 - i * 0.05, 0); l.rotation.y = (i % 2) * Math.PI / 2; chain.add(l); }
    const lock = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.08, 0.07), M.rusty); lock.position.y = -0.2; chain.add(lock);
    const box = ctx.world.addBox(at - 0.1, at + 0.1, y0, y0 + 2.8, a0, a1, 'prop');
    const info = ctx.interact.add({ type: 'gate', pos: new THREE.Vector3(at, y0 + 1.1, (a0 + a1) / 2), floor: f, label: '鐵門', icon: 'hand', size: 1.0, reach: 2.6, noOcclude: true });
    let dropT = 0;
    const anim = (u, dt) => {
      const e = (1 - Math.pow(1 - u, 2)) * 1.35;
      for (const L of leaves) L.pv.rotation.y = L.s * dirIn * e;
      dropT += dt; chain.position.y = Math.max(0.05, 1.05 - dropT * dropT * 4.9); chain.rotation.x = Math.min(1.2, dropT * 3);
    };
    return { box, info, open: 0, target: 0, anim, center: [at, (a0 + a1) / 2], objs: leaves.map((L) => L.pv) }; // objs：會動的東西不要被靜態合併
  };

  // ======================= 2F：保險絲 → 金鳳廳 =======================
  {
    const f = 2, bxX = 12.6, bxZ = 33.84, y = 1.35;
    const g = new THREE.Group();
    const paint = M.paintTex.clone(); paint.color = new THREE.Color(0x8d958c);
    const add = (geo, m, x, yy, zz) => { const o = new THREE.Mesh(geo, m); o.position.set(x, yy, zz); o.castShadow = true; g.add(o); return o; };
    add(new THREE.BoxGeometry(0.5, 0.7, 0.16), paint, 0, 0, 0.08);
    const door = add(new THREE.BoxGeometry(0.5, 0.7, 0.02).translate(0.25, 0, 0), paint, -0.25, 0, 0.17); door.rotation.y = -1.9;
    add(new THREE.BoxGeometry(0.44, 0.62, 0.01), black, 0, 0, 0.161);
    for (const xx of [-0.1, 0.1]) add(new THREE.BoxGeometry(0.13, 0.05, 0.03), ceramic, xx, 0.12, 0.17);
    add(new THREE.BoxGeometry(0.05, 0.12, 0.04), B.chrome, 0.14, -0.18, 0.18);
    b.add(f, g, bxX, y, bxZ, Math.PI, false); // 舞台旁的北牆上
    const placed = [-0.1, 0.1].map((xx) => { const fz = fuse(); fz.children[0].position.y = 0; fz.position.set(xx, 0.12, 0.2); fz.visible = false; g.add(fz); return fz; });
    const items = pickSpots(f, 2, [[bxX, bxZ, 3]], [[24.0, 7.4], [7.2, 20.5]]).map((s) => item(f, 2, fuse(), s.x, s.z, '撿起保險絲', { scale: 1.8, size: 0.3, gy: 0.12, fy: s.fy, kind: s.kind }));
    const dep = ctx.interact.add({ type: 'task', task: 2, deposit: true, pos: new THREE.Vector3(bxX, f * FH + y, bxZ - 0.15), floor: f, label: '裝上保險絲', icon: 'hand', size: 0.45, reach: 2.2, noOcclude: true, enabled: false });
    T.floors[f] = { kind: 'deliver', style: 'fuse', n: 2, items, deposit: dep, placed, boxPos: new THREE.Vector3(bxX, f * FH + y, bxZ - 0.2) };
    // 主桌上方的燈：電一來就亮，照出攤在主桌上的白紗
    const ox = 10.4, oz = 30.3;
    const light = new THREE.SpotLight(0xffe6c0, 0, 7, 0.6, 0.6, 1.6); light.position.set(ox + 0.4, f * FH + CEIL - 0.3, oz); light.target.position.set(ox, f * FH + 0.4, oz);
    ctx.groups[f].add(light, light.target);
    const disc = new THREE.Mesh(new THREE.SphereGeometry(0.16, 16, 10), new THREE.MeshBasicMaterial({ color: 0x000000 }));
    b.add(f, disc, ox + 0.4, CEIL - 0.6, oz, 0, false);
    const gown = new THREE.Mesh(new THREE.PlaneGeometry(0.75, 1.5, 8, 12).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: hauntTex('fabric_sheet.jpg', () => new THREE.Texture()), color: 0xe4e0d6, roughness: 0.85, side: THREE.DoubleSide }));
    { const p = gown.geometry.attributes.position; for (let i = 0; i < p.count; i++) p.setY(i, Math.sin(p.getX(i) * 9) * 0.015 + Math.cos(p.getZ(i) * 7) * 0.012 + (Math.abs(p.getZ(i)) > 0.6 ? -0.04 : 0)); gown.geometry.computeVertexNormals(); }
    b.add(f, gown, ox, 0.4 + 0.78, oz, 0.1, false);
    T.reveal[f] = { light, disc };
    reward(f, 't3', bxX - 0.4, bxZ - 0.6, 0.005);
    // 往 3F：B 梯（東北角）
    T.gates[f] = { ...ironGate(f, 42.05, 22.3, 27.7), spawns: [[24, 7.2], [7.2, 19], [24, 30.2], [40.8, 10.5]], checkpoint: [35.0, 1.6, Math.PI] };
  }

  // ======================= 3F：婉清的 3 樣東西 → 312 的床 =======================
  {
    const f = 3, room = (b.rooms[3] || []).find((rm) => rm.id === '312') || b.rooms[3][0];
    const bx = room.bed.x, bz = room.bed.z, mir = room.mirror;
    const lip = (text) => canvasTex(256, 320, (g, w, h) => {
      g.clearRect(0, 0, w, h); g.strokeStyle = 'rgba(150,18,26,0.85)'; g.lineWidth = 9; g.lineCap = 'round';
      g.beginPath(); g.moveTo(128, 205); g.bezierCurveTo(30, 140, 50, 50, 128, 95); g.bezierCurveTo(206, 50, 226, 140, 128, 205); g.stroke();
      if (text) { g.fillStyle = 'rgba(150,18,26,0.85)'; g.font = 'bold 40px "PingFang TC","Heiti TC",sans-serif'; g.textAlign = 'center'; g.fillText(text, 128, 270); }
      g.globalCompositeOperation = 'destination-out'; for (let i = 0; i < 160; i++) { g.fillStyle = `rgba(0,0,0,${Math.random() * 0.6})`; g.fillRect(Math.random() * w, Math.random() * h, 2, 3); }
    });
    const mk = (t) => new THREE.Mesh(new THREE.PlaneGeometry(0.42, 0.52), new THREE.MeshStandardMaterial({ map: t, transparent: true, roughness: 0.4, polygonOffset: true, polygonOffsetFactor: -4, depthWrite: false }));
    const plateA = mk(lip('')), plateB = mk(lip('我在等你')); plateB.visible = false;
    for (const pm of [plateA, plateB]) b.add(f, pm, mir.x + Math.sin(mir.rot) * 0.045, mir.y - 0.05, mir.z + Math.cos(mir.rot) * 0.045, mir.rot, false);
    T.reveal[f] = { plateA, plateB };
    reward(f, 't2', mir.x + Math.sin(mir.rot) * 0.2, mir.z + Math.cos(mir.rot) * 0.2, 0.79);
    const kinds = [['standing_picture_frame_01', 2.0, '撿起相框'], ['brass_goblets', 0.9, '撿起酒杯'], ['tea_set_01', 0.35, '撿起茶杯']];
    const items = pickSpots(f, 3, [[bx, bz, 2.5]], [[24.0, 7.2], [7.2, 20.0], [40.8, 16.0]]).map((s, i) => item(f, 3, model(kinds[i][0], kinds[i][1]), s.x, s.z, kinds[i][2], { gy: 0.3, fy: s.fy, kind: s.kind, size: 0.4 }));
    const r = room.bed.rot, sx = Math.sin(r), cz = Math.cos(r);
    const placed = kinds.map(([n, sc], i) => { const m = model(n, sc); b.add(f, m, bx + sx * (0.3 - i * 0.05) + cz * (i - 1) * 0.4, 0.66, bz + cz * (0.3 - i * 0.05) - sx * (i - 1) * 0.4, r + Math.PI, false); m.visible = false; return m; });
    const dep = ctx.interact.add({ type: 'task', task: 3, deposit: true, pos: new THREE.Vector3(bx, f * FH + 0.8, bz), floor: f, label: '放回她的床上', icon: 'hand', size: 0.7, reach: 2.4, noOcclude: true, enabled: false });
    T.floors[f] = { kind: 'deliver', style: 'bed', n: 3, items, deposit: dep, placed };
    // 往 4F：A 梯（西南角）
    T.gates[f] = { ...ironGate(f, 5.95, 6.3, 11.7), spawns: [[7.2, 21], [30, 7.2], [24, 26.8], [40.8, 10]], checkpoint: [40.8, 25.0, Math.PI / 2] };
  }

  // ======================= 4F：一直響的客房電話 → 電梯門 =======================
  {
    const f = 4, phones = [];
    const lcd = canvasTex(256, 110, (g, w, h) => {
      g.fillStyle = '#0c1a0e'; g.fillRect(0, 0, w, h); g.fillStyle = '#8dff9a'; g.font = 'bold 30px monospace';
      g.fillText('內線  606', 16, 44); g.font = 'bold 26px monospace'; g.fillText('12-24  23:58', 16, 88);
    });
    const spots4 = pickSpots(f, 4, [], [[12, 26.8], [7.2, 20], [24, 26.8], [40.8, 16]]);
    for (const [si, s] of spots4.entries()) {
      const hers = si === 3;
      const m = new THREE.Group(); const ph = P.rotaryPhone(B, false); m.add(ph);
      const scr = new THREE.MeshStandardMaterial({ color: 0x000000, emissive: hers ? 0xffffff : 0xff3020, emissiveMap: hers ? lcd : null, emissiveIntensity: hers ? 0 : 1.4, roughness: 0.3 });
      const sc = new THREE.Mesh(new THREE.PlaneGeometry(hers ? 0.12 : 0.035, hers ? 0.052 : 0.035), scr); sc.rotation.x = -0.6; sc.position.set(0, 0.105, 0.085); m.add(sc);
      if (hers) { const s2 = sc.clone(); s2.rotation.set(-0.6, Math.PI, 0); s2.position.z = -0.085; m.add(s2); }
      const it = item(f, 4, m, s.x, s.z, '接起電話', { size: 0.4, gy: 0.3, fy: s.fy, kind: s.kind, scale: 1.3 });
      it.screen = scr; it.obj = m; phones.push(it);
      if (hers) { it.dormant = true; it.enabled = false; it.hers = true; reward(f, 't4', s.x + 0.32, s.z + 0.05, it.pos.y - f * FH - 0.15); }
    }
    T.floors[f] = { kind: 'switch', style: 'monitor', n: 3, items: phones, sound: 'phone' };
    // 2 號電梯的門：任務完成後自己滑開
    const leaves = b.elev4?.leaves || [];
    const box = ctx.world.addBox(45.38, 45.62, f * FH, f * FH + 2.3, 9.95, 11.05, 'prop');
    const info = ctx.interact.add({ type: 'gate', pos: new THREE.Vector3(45.4, f * FH + 1.2, 10.5), floor: f, label: '電梯門', icon: 'hand', size: 1.0, reach: 2.4, noOcclude: true });
    const anim = (u) => { const e = 1 - Math.pow(1 - u, 3); for (const L of leaves) L.m.position.z = L.z0 + L.s * e * 0.52; };
    T.gates[f] = { box, info, open: 0, target: 0, anim, objs: leaves.map((L) => L.m), center: [45.5, 10.5], spawns: [[24, 26.8], [7.2, 22], [24, 7.2], [40.8, 22]], checkpoint: [7.2, 9.0, -Math.PI / 2] };
  }

  // ======================= 5F：紅蠟燭 → 員工休息室；中庭逃生門 =======================
  {
    const f = 5, tx = 18.5, tz = 31.0;
    const red = new THREE.MeshStandardMaterial({ color: 0x8e1a18, roughness: 0.6, emissive: 0x100202 });
    const redCandle = (h) => { const c = candle(h); c.children[0].material = red; return c; };
    const items = pickSpots(f, 3, [[tx, tz, 2.5]], [[7.2, 20], [30, 7.2], [40.8, 20]]).map((s, i) => item(f, 5, redCandle(0.12 + i * 0.02), s.x, s.z, '撿起蠟燭', { scale: 1.4, size: 0.3, gy: 0.22, fy: s.fy, kind: s.kind }));
    const ty = Math.max(0.87, settle(f, new THREE.Group(), tx, tz, 1.0));
    const placed = [[-0.18, 0.05], [0, -0.08], [0.18, 0.06]].map(([dx, dz], i) => { const c = redCandle(0.12 + i * 0.02); b.add(f, c, tx + dx, ty + 0.002, tz + dz, 0, false); c.visible = false; return c; });
    const dep = ctx.interact.add({ type: 'task', task: 5, deposit: true, pos: new THREE.Vector3(tx, f * FH + ty + 0.1, tz), floor: f, label: '點起蠟燭', icon: 'hand', size: 0.5, reach: 2.3, noOcclude: true, enabled: false });
    T.floors[f] = { kind: 'deliver', style: 'candle', n: 3, items, deposit: dep, placed, tablePos: new THREE.Vector3(tx, f * FH + ty + 0.2, tz) };
    const frame = new THREE.Group(), pivot = new THREE.Group(); frame.add(pivot);
    const gold = new THREE.MeshStandardMaterial({ color: 0x8a6a30, roughness: 0.45, metalness: 0.8 });
    const back = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.42, 0.02), gold); back.position.set(0, 0.21, -0.01); pivot.add(back);
    const phGeo = new THREE.PlaneGeometry(0.26, 0.35), uv = phGeo.attributes.uv;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, 0.3 + uv.getX(i) * 0.4, 0.68 + uv.getY(i) * 0.32);
    const photo = new THREE.Mesh(phGeo, new THREE.MeshStandardMaterial({ map: hauntTex('apparition_a.png', () => new THREE.Texture()), color: 0xc8b8a0, roughness: 0.5, emissive: 0x0e0c09 }));
    photo.position.set(0, 0.21, 0.001); pivot.add(photo);
    pivot.rotation.x = Math.PI / 2; pivot.position.y = 0.021;
    b.add(f, frame, tx, ty + 0.002, tz + 0.32, Math.PI, false);
    T.reveal[f] = { pivot };
    reward(f, 't5', tx + 0.34, tz - 0.12, ty);
    // 逃生門：門把上纏著鐵鍊，完成後鍊子斷掉、門被風吹開
    const fd = b.fireDoor5;
    const chain = new THREE.Group(); chain.position.set(0.95, 1.0, -0.06);
    for (let i = 0; i < 8; i++) { const l = new THREE.Mesh(new THREE.TorusGeometry(0.03, 0.007, 6, 10), M.rusty); l.position.set(0, 0.2 - i * 0.05, (i % 2) * 0.005); l.rotation.y = (i % 2) * Math.PI / 2; chain.add(l); }
    const lock = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.08, 0.035), M.rusty); lock.position.y = -0.22; chain.add(lock);
    fd.pivot.children[0].add(chain);
    const info = ctx.interact.add({ type: 'gate', pos: new THREE.Vector3(fd.x, f * FH + 1.1, fd.z - 0.12), floor: f, label: '逃生門', icon: 'hand', size: 0.9, reach: 2.4, noOcclude: true });
    let dropT = 0;
    const anim = (u, dt) => { fd.pivot.rotation.y = -(1 - Math.pow(1 - u, 2)) * 1.45; dropT += dt; chain.position.y = Math.max(-0.9, 1.0 - dropT * dropT * 4.9); chain.visible = dropT < 0.5; };
    T.gates[f] = { box: fd.box, info, open: 0, target: 0, anim, objs: [fd.pivot], center: [fd.x, fd.z], spawns: [[7.2, 20], [24, 26.8], [40.8, 22], [7.2, 9]], checkpoint: [43.6, 9.0, Math.PI / 2] };
  }

  // ======================= 6F：明遠的筆記 ×2 ＋ 鑰匙 =======================
  {
    const f = 6;
    const pages = [{ id: 1, x: 35.6, y: 0.705, z: 4.0, rz: 0.3 }, { id: 2, x: 19.1, y: 0.495, z: 31.4, rz: -0.5 }].map((p) => {
      const g = new THREE.Group();
      const paper = new THREE.Mesh(new THREE.PlaneGeometry(0.21, 0.29), ctx.paperMat); paper.rotation.x = -Math.PI / 2; paper.rotation.z = p.rz; g.add(paper);
      const ink = new THREE.Mesh(new THREE.PlaneGeometry(0.15, 0.2), new THREE.MeshStandardMaterial({ map: canvasTex(128, 170, (c, w, h) => { c.clearRect(0, 0, w, h); c.strokeStyle = 'rgba(30,30,60,0.75)'; c.lineWidth = 2; for (let i = 0; i < 12; i++) { c.beginPath(); c.moveTo(8, 14 + i * 12); for (let x = 8; x < w - 8; x += 6) c.lineTo(x, 14 + i * 12 + Math.sin(x * 0.7 + i) * 2); c.stroke(); } }), transparent: true, depthWrite: false }));
      ink.rotation.x = -Math.PI / 2; ink.rotation.z = p.rz; ink.position.y = 0.002; g.add(ink);
      b.add(f, g, p.x, p.y, p.z, 0, false);
      const it = ctx.interact.add({ type: 'task', task: 6, story: p.id, pos: new THREE.Vector3(p.x, f * FH + p.y, p.z), floor: f, label: '檢視明遠的筆記', icon: 'eye', size: 0.35, reach: 2.3, mesh: g, noOcclude: true });
      it.glint = glint(g, 0.2, 0.5);
      return it;
    });
    T.floors[6] = { kind: 'collect', style: 'collect', n: 3, items: pages };
    T.ghost[6] = { spawns: [[7.2, 20], [24, 7.2], [24, 26.8], [40.8, 20]], checkpoint: [37.0, 7.2, Math.PI / 2] };
  }
  // 往上的樓梯被門擋住：滾落物事件不用這幾座
  b.anchors.stairs = b.anchors.stairs.filter((st) => !((st.floor === 2 && st.side === 'B') || (st.floor === 3 && st.side === 'A')));
}
