// 金悅大飯店外場（口字形建築）：跟醫院的外場完全不同
//   南面：圓環車道＋乾掉的噴水池、三支旗桿、車寄（porte-cochère，鍍金大字招牌）、旋轉門被木板封死
//   東南角：直立的霓虹招牌「金悅大飯店」（只剩「金」字偶爾閃一下）
//   北面：員工／貨車通道，車道隧道的鐵柵門底下有縫，蹲下鑽進去 → 中庭
//   中庭（露天）：乾涸的泳池（可以走下去）、枯死的樹、露天咖啡座的桌椅、5F → 6F 的鏽鐵逃生梯
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { Exterior } from './Exterior.js';
import { FH } from './BuildKit.js';

const G = FH - 0.13;
const CY = { x0: 8.7, x1: 39.3, z0: 8.7, z1: 25.3 };
const POOL = { x0: 16, x1: 32, z0: 13, z1: 21, d: 1.5 };
function rng(seed) { let s = seed >>> 0; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }
function canvasTex(w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}

export class HotelExterior extends Exterior {
  constructor(b) {
    super(b);
    this.r = rng(9191);
    const pbr = (name, key, o = {}) => { const m = this.A.pbr(name, { key, ...o }); m.userData.wear = o.wear ?? 0; return m; };
    this.mat.tile = pbr('marble_mosaic_tiles', 'xPoolTile', { color: 0x8fa6a4, env: 1.2, wear: 2 });
    this.mat.marble = pbr('marble_01', 'xMarble', { color: 0xb8b0a2, env: 1.2, wear: 1 });
    this.mat.gold = new THREE.MeshStandardMaterial({ color: 0x9c7a36, metalness: 1, roughness: 0.42 });
  }

  // 沒有地下停車場坡道（地下室只能從中庭旁的 C 梯下去）
  ramp() { this.rampHole = [-999, -998, -999, -998]; }

  // ---------- 車寄（大雨遮） ----------
  canopy() {
    const x0 = 17, x1 = 31, z0 = -9, yb = FH + 3.0, yt = yb + 0.38;
    this.box(this.mat.band, x0, x1, yb, yt, z0, -0.3);
    this.box(this.mat.gold, x0 - 0.04, x1 + 0.04, yt, yt + 0.06, z0 - 0.04, -0.3, 1); // 鍍金收邊
    this.box(this.mat.band, x0, x1, yt + 0.06, yt + 0.95, z0, z0 + 0.14); // 招牌板
    for (const x of [17.7, 30.3]) for (const z of [-8.3, -4.4]) {
      this.box(this.mat.marble, x - 0.28, x + 0.28, G, yb, z - 0.28, z + 0.28, 1.4);
      this.box(this.mat.gold, x - 0.33, x + 0.33, yb - 0.25, yb, z - 0.33, z + 0.33, 0.8);
      this.solid(x - 0.3, x + 0.3, z - 0.3, z + 0.3, 3.2);
    }
    // 雨遮下的嵌燈（都壞了，只剩黑洞）
    for (let x = 18.5; x < 30; x += 2.4) for (const z of [-7, -3]) { const g = new THREE.CircleGeometry(0.16, 16); g.rotateX(Math.PI / 2); g.translate(x, yb - 0.005, z); this.push(this.mat.void, g); }
    // 鍍金大字（褪色、掉了一個字）
    const tex = canvasTex(1024, 128, (c, w, h) => {
      c.clearRect(0, 0, w, h); c.textAlign = 'center'; c.textBaseline = 'middle';
      c.font = 'bold 92px "Noto Serif TC","Songti TC","PingFang TC",serif';
      const chars = ['金', '悅', '大', '', '店']; chars.forEach((ch, i) => { c.fillStyle = '#b89448'; c.fillText(ch, 150 + i * 120, 62); });
      c.font = 'bold 34px Georgia,serif'; c.fillStyle = '#9c8044'; c.fillText('GRAND  GOLDEN  HOTEL', 830, 64);
      const r = rng(5); c.globalCompositeOperation = 'source-atop';
      for (let k = 0; k < 700; k++) { c.fillStyle = r() < 0.5 ? `rgba(60,40,18,${r() * 0.6})` : `rgba(20,20,16,${r() * 0.5})`; c.fillRect(r() * w, r() * h, 2 + r() * 6, 4 + r() * 30); }
    });
    const m = new THREE.Mesh(new THREE.PlaneGeometry(12.5, 1.55), new THREE.MeshStandardMaterial({ map: tex, transparent: true, alphaTest: 0.2, metalness: 0.6, roughness: 0.45 }));
    m.material.userData.noWear = true; m.position.set(24, yt + 0.5, z0 - 0.02); m.rotation.y = Math.PI; this.grp.add(m);
    // 「飯」字掉在車道上
    const fallen = canvasTex(128, 128, (c, w, h) => { c.clearRect(0, 0, w, h); c.font = 'bold 110px "Noto Serif TC","Songti TC",serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = '#8a7038'; c.fillText('飯', 64, 70); });
    const fm = new THREE.Mesh(new THREE.PlaneGeometry(1.25, 1.25), new THREE.MeshStandardMaterial({ map: fallen, transparent: true, alphaTest: 0.3, metalness: 0.6, roughness: 0.5, side: THREE.DoubleSide }));
    fm.rotation.set(-Math.PI / 2 + 0.12, 0, 0.5); fm.position.set(21.8, G + 0.05, -10.8); this.grp.add(fm);
    // 門口的地墊石階
    this.box(this.mat.marble, 17, 31, G - 0.1, G + 0.06, -2.2, -0.3, 1.6);
  }

  // ---------- 地面 ----------
  groundPlan() {
    const S = this.S, W = this.W, D = this.D, r = this.r;
    // 外圍：南面柏油（車道＋停車場）、東西兩側植草磚、北側後巷柏油
    this.ground(this.mat.asphalt, S.x0, S.x1, S.z0, -0.3, 4);
    this.ground(this.mat.paving, S.x0, -0.3, -0.3, D + 0.3, 2.5); this.ground(this.mat.paving, W + 0.3, S.x1, -0.3, D + 0.3, 2.5);
    this.ground(this.mat.asphalt, S.x0, S.x1, D + 0.3, S.z1, 4);
    for (const q of [[-140, S.x0, -140, 140], [S.x1, 160, -140, 140], [S.x0, S.x1, -140, S.z0], [S.x0, S.x1, S.z1, 140]]) this.ground(this.mat.grass, q[0], q[1], q[2], q[3], 3, G - 0.02);
    for (const q of [[S.x0, S.x1, S.z0, -0.3], [S.x0, S.x1, D + 0.3, S.z1], [S.x0, -0.3, -0.3, D + 0.3], [W + 0.3, S.x1, -0.3, D + 0.3]]) this.world.addFlat(q[0], q[1], q[2], q[3], G);
    // 圓環車道中間的草地＋噴水池；兩側草皮
    this.disc(this.mat.grass, 24, -18, 7.2, 3, G + 0.012);
    this.ground(this.mat.mud, S.x0, -4, -8, -0.3, 3, G + 0.01); this.ground(this.mat.mud, W + 4, S.x1, -8, -0.3, 3, G + 0.01);
    // 中庭：石板地（扣掉泳池）
    const cyRects = this.minus([CY.x0, CY.x1, CY.z0, CY.z1], [POOL.x0, POOL.x1, POOL.z0, POOL.z1]);
    for (const q of cyRects) { this.ground(this.mat.paving, q[0], q[1], q[2], q[3], 2.0); this.world.addFlat(q[0], q[1], q[2], q[3], G); }
    // 車道標線、停車格（褪色）
    const lineM = new THREE.MeshStandardMaterial({ color: 0xc9c3ad, roughness: 0.9, transparent: true, opacity: 0.36, polygonOffset: true, polygonOffsetFactor: -2, depthWrite: false });
    const lines = [], seg = (x, z, w, l, rot = 0) => { const g = new THREE.PlaneGeometry(w, l); g.rotateX(-Math.PI / 2); g.rotateY(rot); g.translate(x, G + 0.004, z); lines.push(g); };
    for (let x = -16; x <= 10; x += 2.6) seg(x, -27, 0.1, 5.2);
    for (let x = 38; x <= 64; x += 2.6) seg(x, -27, 0.1, 5.2);
    for (let z = -30; z < -11; z += 3) seg(13.2, z, 0.12, 1.6);
    for (let z = -30; z < -11; z += 3) seg(34.8, z, 0.12, 1.6);
    for (let z = D + 2; z < S.z1 - 2; z += 3) seg(24, z, 0.12, 1.6);
    const lm = new THREE.Mesh(mergeGeometries(lines), lineM); lm.receiveShadow = true; this.grp.add(lm);
    // 積水
    const pm = new THREE.MeshStandardMaterial({ color: 0x0b0d0e, roughness: 0.04, envMapIntensity: 2.5, transparent: true, opacity: 0.85, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3 });
    for (let i = 0; i < 16; i++) {
      const x = S.x0 + 3 + r() * (S.x1 - S.x0 - 6), z = S.z0 + 2 + r() * 30;
      const m = new THREE.Mesh(new THREE.CircleGeometry(0.8 + r() * 1.6, 18), pm); m.scale.set(1, 0.5 + r() * 0.6, 1);
      m.rotation.set(-Math.PI / 2, 0, r() * 3); m.position.set(x, G + 0.006, z); this.grp.add(m);
    }
    this.aircons();
    this.fountain(24, -18);
    this.pool();
    this.fireEscape();
    this.neon();
  }

  /** 外掛冷氣機（一組兩台，一新一鏽）：掛在兩間房中間的牆面；底下有一條鏽水痕 */
  aircons() {
    this.grilles();
    const { W, D } = this, out = 0.54, y = (f) => f * FH + 0.75;
    for (const [x, f] of [[12, 3], [36, 4], [24, 5], [18, 6]]) this.model('exterior_aircon_unit', x, D + out, 0, { y: y(f), shadow: false });
    for (const [x, f] of [[12, 4], [36, 3], [30, 5]]) this.model('exterior_aircon_unit', x, -out, Math.PI, { y: y(f), shadow: false });
    for (const [z, f] of [[12, 3], [22, 4]]) this.model('exterior_aircon_unit', -out, z, -Math.PI / 2, { y: y(f), shadow: false });
    for (const [z, f] of [[18, 3], [12, 5]]) this.model('exterior_aircon_unit', W + out, z, Math.PI / 2, { y: y(f), shadow: false });
  }

  /** 老式鐵窗花：客房樓層挑一部分窗戶裝上（避開陽台、逃生梯與冷氣機） */
  grilles() {
    const r = rng(616); let n = 0;
    for (const o of this.b.extOpen || []) {
      if (o.f < 2 || o.f > 5 || o.w !== 1.6 || o.h !== 2.3 || o.sill !== 0.9 || o.balcony || o.noFrame) continue;
      if ((o.face === 'CS' && o.a > 26 && o.a < 36) || r() > 0.3) continue;
      const fi = this.faceInfo(o.face), p = this.toWorld(o.face, o.a, o.f * FH + o.sill + o.h / 2, 0.02);
      this.model('hotel_grille', p.x, p.z, Math.atan2(fi.n.x, fi.n.z), { y: p.y, shadow: true }); n++;
    }
    return n;
  }

  /** 圓形地面（世界座標 UV） */
  disc(mat, cx, cz, R, sc, y) {
    const g = new THREE.CircleGeometry(R, 40); g.rotateX(-Math.PI / 2); g.translate(cx, y, cz);
    const p = g.attributes.position, uv = g.attributes.uv; for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / sc, -p.getZ(i) / sc);
    this.push(mat, g);
  }
  /** 乾掉的三層噴水池（邊緣有碰撞，中間的柱子擋路） */
  fountain(cx, cz) {
    const R = 4.2, n = 28;
    for (let i = 0; i < n; i++) {
      const a0 = (i / n) * Math.PI * 2, a1 = ((i + 1) / n) * Math.PI * 2, am = (a0 + a1) / 2;
      const len = 2 * R * Math.sin(Math.PI / n) + 0.04, g = new THREE.BoxGeometry(len, 0.55, 0.42);
      g.rotateY(-am + Math.PI / 2); g.translate(cx + Math.cos(am) * R, G + 0.275, cz + Math.sin(am) * R); this.worldUV(g, 1.2); this.push(this.mat.marble, g);
      if (i % 2 === 0) this.solid(cx + Math.cos(am) * R - 0.45, cx + Math.cos(am) * R + 0.45, cz + Math.sin(am) * R - 0.45, cz + Math.sin(am) * R + 0.45, 0.6);
    }
    const ped = (r0, r1, y0, y1) => { const g = new THREE.CylinderGeometry(r1, r0, y1 - y0, 24); g.translate(cx, G + (y0 + y1) / 2, cz); this.worldUV(g, 1.2); this.push(this.mat.marble, g); };
    ped(0.9, 0.7, 0, 0.8); ped(2.0, 2.0, 0.8, 0.95); ped(0.35, 0.3, 0.95, 2.1); ped(1.1, 1.1, 2.1, 2.22); ped(0.2, 0.15, 2.22, 2.9); ped(0.55, 0.55, 2.9, 2.98);
    this.solid(cx - 1.0, cx + 1.0, cz - 1.0, cz + 1.0, 3);
    this.disc(this.mat.mud, cx, cz, R - 0.15, 2, G + 0.02);
    for (let i = 0; i < 6; i++) this.model(['dry_branches_medium_01', 'weed_plant_02', 'nettle_plant'][i % 3], cx + (this.r() - 0.5) * 5, cz + (this.r() - 0.5) * 5, this.r() * 6, { scale: 1 + this.r(), shadow: false });
  }

  /** 中庭泳池：乾掉、磁磚剝落、底下有積水和落葉；西端有入池階梯 */
  pool() {
    const { x0, x1, z0, z1, d } = POOL, yb = G - d, t = 0.25;
    // 池壁（內側磁磚、上緣石材）
    for (const [a, b, c, e] of [[x0 - t, x1 + t, z0 - t, z0], [x0 - t, x1 + t, z1, z1 + t], [x0 - t, x0, z0, z1], [x1, x1 + t, z0, z1]]) { this.box(this.mat.tile, a, b, yb, G - 0.02, c, e, 1.0); this.box(this.mat.marble, a - 0.05, b + 0.05, G - 0.02, G + 0.06, c - 0.05, e + 0.05, 1.2); }
    this.box(this.mat.tile, x0, x1, yb - 0.2, yb, z0, z1, 1.0);
    this.world.addFlat(x0, x1, z0, z1, yb);
    // 池壁碰撞：在池裡走不進地板底下（西端是整面階梯，不用擋）
    this.world.addBox(x0, x1 + t, yb, G, z0 - t, z0, 'prop'); this.world.addBox(x0, x1 + t, yb, G, z1, z1 + t, 'prop');
    this.world.addBox(x1, x1 + t, yb, G, z0, z1, 'prop');
    // 入池階梯：西端整面寬的大理石階梯（7 階，每階 0.21 m 高、0.4 m 深）
    const n = 7, run = 2.8 / n, sx = x0 + 2.8;
    for (let i = 0; i < n; i++) { const x = x0 + i * run, top = G - (i + 1) * d / (n + 1); this.box(this.mat.marble, x, x + run, yb, top, z0, z1, 1); }
    this.world.addRamp(x0, sx, z0, z1, 'x', x0, G, sx, yb + d / (n + 1));
    // 池邊的鏽鐵欄杆（1992 年封池時圍起來的）：西邊階梯口中間留 3 m 缺口，其他地方走不過去
    const rail = this.mat.rust, H = 1.0;
    const fence = (ax, at, a0, a1) => {
      const L = a1 - a0, k = Math.max(1, Math.round(L / 1.6));
      for (let i = 0; i <= k; i++) { const a = a0 + (L * i) / k; if (ax === 'x') this.box(rail, a - 0.03, a + 0.03, G, G + H, at - 0.03, at + 0.03, 0.5); else this.box(rail, at - 0.03, at + 0.03, G, G + H, a - 0.03, a + 0.03, 0.5); }
      for (const y of [G + 0.45, G + H - 0.04]) { if (ax === 'x') this.box(rail, a0, a1, y, y + 0.04, at - 0.02, at + 0.02, 0.5); else this.box(rail, at - 0.02, at + 0.02, y, y + 0.04, a0, a1, 0.5); }
      if (ax === 'x') this.world.addBox(a0, a1, G, G + 1.3, at - 0.08, at + 0.08, 'prop'); else this.world.addBox(at - 0.08, at + 0.08, G, G + 1.3, a0, a1, 'prop');
    };
    const e = 0.35, zm = (z0 + z1) / 2;
    fence('x', z0 - e, x0 - e, x1 + e); fence('x', z1 + e, x0 - e, x1 + e); fence('z', x1 + e, z0 - e, z1 + e);
    fence('z', x0 - e, z0 - e, zm - 1.5); fence('z', x0 - e, zm + 1.5, z1 + e);
    // 階梯口兩側的扶手（往下斜）
    for (const z of [zm - 1.45, zm + 1.45]) { const len = Math.hypot(2.8, d), g = new THREE.BoxGeometry(len, 0.05, 0.05); g.rotateZ(-Math.atan2(d, 2.8)); g.translate(x0 + 1.4, G - d / 2 + 0.95, z); this.push(rail, g); this.box(rail, sx - 0.03, sx + 0.03, yb, yb + 0.95, z - 0.03, z + 0.03, 0.5); }
    // 池底：一攤積水、落葉、泥
    const pm = new THREE.MeshStandardMaterial({ color: 0x0a0d0b, roughness: 0.12, envMapIntensity: 0.6, transparent: true, opacity: 0.92, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 });
    for (const [cx, cz, rx, rz] of [[28.2, 17.6, 3.0, 2.2], [25.0, 19.2, 1.6, 0.9]]) { const water = new THREE.Mesh(new THREE.CircleGeometry(1, 28), pm); water.scale.set(rx, rz, 1); water.rotation.x = -Math.PI / 2; water.position.set(cx, yb + 0.015, cz); this.grp.add(water); }
    this.ground(this.mat.mud, sx, x1 - 0.2, z0 + 0.2, z1 - 0.2, 2, yb + 0.008);
    this.model('plastic_monobloc_chair_01', 24, 15, 2.1, { y: yb, tilt: [1.4, 0] });
    this.model('trashbag', 29, 14.2, 0.4, { y: yb }); this.model('old_tyre', 21.5, 19.6, 0.9, { y: yb, tilt: [Math.PI / 2, 0] });
    // 池邊的躺椅與咖啡座
    for (let i = 0; i < 4; i++) this.model('plastic_monobloc_chair_01', 17 + i * 4, 11.2 + this.r() * 0.5, this.r() * 6, this.r() < 0.4 ? { tilt: [1.4, 0], y: G + 0.25 } : { solid: [0.6, 0.6, 0.9] });
    for (const [x, z] of [[12.5, 21.5], [35.5, 22.5], [12.0, 13.0]]) { this.model('round_wooden_table_01', x, z, this.r(), { solid: [0.9, 0.9, 0.8] }); this.model('plastic_monobloc_chair_01', x + 0.9, z + 0.2, -1.6, { solid: [0.6, 0.6, 0.9] }); }
    this.model('street_lamp_01', 11.2, 17, Math.PI / 2, { scale: 1.1, solid: [0.3, 0.3, 4] });
    this.model('street_lamp_01', 36.8, 17, -Math.PI / 2, { scale: 1.1, tilt: [0.12, 0], solid: [0.3, 0.3, 4] });
    this.model('vintage_suitcase', 34, 23.6, 0.6, { scale: 0.7 });
    this.model('chinese_sofa', 21.6, 23.8, Math.PI + 0.2, { solid: [1.8, 0.9, 0.8] });
    for (let i = 0; i < 10; i++) this.model(['shrub_03', 'weed_plant_02', 'nettle_plant', 'dry_branches_medium_01'][i % 4], CY.x0 + 0.6 + this.r() * 29, i % 2 ? CY.z1 - 0.6 - this.r() * 1.0 : CY.z0 + 1.4 + this.r() * 0.8, this.r() * 6, { scale: 1 + this.r() * 1.2, shadow: false });
  }

  /** 中庭的鏽鐵逃生梯：5F 逃生門（x 30）→ 斜梯往東 → 6F 逃生門（x 38）；往下那段早就斷了 */
  fireEscape() {
    const z0 = CY.z0, z1 = CY.z0 + 1.2, y5 = 5 * FH, y6 = 6 * FH, rust = this.mat.rust, stl = this.mat.steel;
    const grate = (x0, x1, y) => { this.box(stl, x0, x1, y - 0.05, y, z0, z1, 0.6); for (let x = x0 + 0.15; x < x1; x += 0.3) this.box(rust, x - 0.015, x + 0.015, y - 0.12, y - 0.05, z0, z1, 0.6); };
    grate(28.9, 31.0, y5); grate(37.0, 39.1, y6);
    this.world.addFlat(28.9, 31.0, z0, z1, y5); this.world.addFlat(37.0, 39.1, z0, z1, y6);
    // 斜梯（踏板＋兩側斜梁）
    const n = 20, run = 6 / n, rise = FH / n;
    for (let i = 0; i < n; i++) { const x = 31 + i * run, y = y5 + (i + 1) * rise; this.box(stl, x, x + run, y - 0.04, y, z0 + 0.05, z1 - 0.05, 0.6); }
    for (const z of [z0 + 0.02, z1 - 0.02]) { const len = Math.hypot(6, FH), g = new THREE.BoxGeometry(len, 0.18, 0.04); g.rotateZ(Math.atan2(FH, 6)); g.translate(34, (y5 + y6) / 2 - 0.1, z); this.push(rust, g); }
    this.world.addRamp(31, 37, z0, z1, 'x', 31, y5, 37, y6);
    // 欄杆（外側一整條，含碰撞）
    const post = (x, y, h = 1.05) => this.box(rust, x - 0.025, x + 0.025, y, y + h, z1 - 0.06, z1 - 0.01, 0.5);
    for (let x = 29; x <= 31; x += 0.5) post(x, y5); for (let x = 37; x <= 39.1; x += 0.5) post(x, y6);
    for (let i = 0; i <= 6; i++) post(31 + i, y5 + i * FH / 6);
    this.box(rust, 28.9, 31, y5 + 1.0, y5 + 1.05, z1 - 0.07, z1, 0.5); this.box(rust, 37, 39.1, y6 + 1.0, y6 + 1.05, z1 - 0.07, z1, 0.5);
    { const len = Math.hypot(6, FH), g = new THREE.BoxGeometry(len, 0.05, 0.06); g.rotateZ(Math.atan2(FH, 6)); g.translate(34, (y5 + y6) / 2 + 1.0, z1 - 0.035); this.push(rust, g); }
    this.world.addBox(28.9, 39.1, y5, y6 + 1.2, z1 - 0.08, z1 + 0.02, 'prop');
    this.world.addBox(28.8, 28.92, y5, y5 + 1.2, z0, z1, 'prop'); this.world.addBox(39.08, 39.2, y6, y6 + 1.2, z0, z1, 'prop');
    // 撐架（斜撐鎖在牆上）＋立柱
    for (const [x, y] of [[29.2, y5], [30.8, y5], [37.2, y6], [38.9, y6]]) { const g = new THREE.BoxGeometry(0.05, 0.05, 1.5); g.rotateX(-0.85); g.translate(x, y - 0.6, z0 + 0.55); this.push(rust, g); }
    // 往下那段：斷掉、扭曲，掛在半空
    const bx = 23.0, by = y5 - 1.4;
    { const g = new THREE.BoxGeometry(5.8, 0.06, 1.1); g.rotateZ(0.42); g.rotateY(0.18); g.translate(bx + 3.0, by + 0.6, z0 + 0.7); this.push(stl, g);
      const s = new THREE.BoxGeometry(5.9, 0.16, 0.04); s.rotateZ(0.42); s.rotateY(0.18); s.translate(bx + 3.0, by + 0.5, z0 + 1.2); this.push(rust, s); }
    for (let i = 0; i < 4; i++) { const g = new THREE.BoxGeometry(0.05, 0.05, 2.2 + i * 0.4); g.rotateX(0.3 * (i - 1.5)); g.rotateZ(0.6); g.translate(26 - i * 1.8, 2 * FH + 1.5 - i * 0.3, z0 + 0.6); this.push(rust, g); }
    // 掉到中庭地上的踏板
    for (let i = 0; i < 5; i++) { const g = new THREE.BoxGeometry(1.1, 0.04, 0.3); g.rotateY(this.r() * 3); g.rotateX((this.r() - 0.5) * 0.4); g.translate(26 + this.r() * 6, G + 0.03, 10 + this.r() * 2); this.push(stl, g); }
    // 舊油漆字：逃生梯
    const sign = canvasTex(256, 96, (c, w, h) => { c.clearRect(0, 0, w, h); c.font = 'bold 54px "PingFang TC","Heiti TC",sans-serif'; c.fillStyle = 'rgba(170,40,30,0.8)'; c.textAlign = 'center'; c.fillText('逃 生 梯', w / 2, 66); });
    const m = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 0.56), new THREE.MeshStandardMaterial({ map: sign, transparent: true, alphaTest: 0.2, roughness: 0.9 }));
    m.position.set(32.5, y5 + 1.9, CY.z0 + 0.015); this.grp.add(m);
  }

  /** 東南角的直立霓虹招牌 */
  neon() {
    const x = this.W + 0.9, z = 2.5, y0 = 2 * FH + 0.5, y1 = 6 * FH + 2.5;
    this.box(this.mat.rust, x - 0.12, x + 0.12, y0, y1, z - 0.9, z + 0.9, 0.8);
    for (const y of [y0 + 1, (y0 + y1) / 2, y1 - 1]) this.box(this.mat.rust, this.W + 0.3, x, y - 0.05, y + 0.05, z - 0.04, z + 0.04, 0.5);
    const chars = ['金', '悅', '大', '飯', '店'];
    this.neonMats = [];
    chars.forEach((ch, i) => {
      const tex = canvasTex(256, 256, (c, w, h) => {
        c.clearRect(0, 0, w, h); c.font = 'bold 200px "Noto Serif TC","PingFang TC","Heiti TC",serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
        c.strokeStyle = i === 0 ? '#ff6a3a' : '#6a4a3a'; c.lineWidth = 10; c.strokeText(ch, w / 2, h / 2 + 6);
      });
      const mat = new THREE.MeshStandardMaterial({ map: tex, transparent: true, alphaTest: 0.25, emissive: i === 0 ? 0xff5a2a : 0x000000, emissiveMap: tex, emissiveIntensity: 0, side: THREE.DoubleSide, roughness: 0.6 });
      mat.userData.noWear = true;
      for (const s of [-1, 1]) {
        const m = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 1.5), mat);
        m.position.set(x + s * 0.13, y1 - 1.6 - i * 2.4, z); m.rotation.y = s * Math.PI / 2; if (i === 3) { m.rotation.z = 0.25; m.position.y -= 0.3; }
        this.grp.add(m);
      }
      if (i === 0) this.neonMats.push(mat);
    });
  }

  // ---------- 樹（建築外＋中庭） ----------
  trees() {
    const stump = this.A.models.tree_stump_01;
    let bark = null;
    stump?.traverse((o) => { if (!bark && o.isMesh) bark = o.material.clone(); });
    if (!bark) bark = new THREE.MeshStandardMaterial({ color: 0x3b342c, roughness: 0.95 });
    bark.color.set(0x8a8278); bark.userData.wear = 3;
    if (bark.map) { bark.map = bark.map.clone(); bark.map.wrapS = bark.map.wrapT = THREE.RepeatWrapping; bark.map.needsUpdate = true; }
    this.bark = bark;
    const D = this.D, W = this.W;
    const spots = [[-12, -4], [-14, 12], [-10, 28], [-8, 46], [8, 46], [38, 47], [56, 45], [62, 28], [60, 10], [61, -6], [-16, -32], [64, -32], [6, -6], [42, -6], [12, -30], [36, -30]];
    spots.forEach(([x, z], i) => this.deadTree(x, G, z, 700 + i, 1));
    for (const [x, z, s] of [[12.4, 11.8, 0.8], [35.8, 13.2, 0.75], [12.0, 23.6, 0.85]]) this.deadTree(x, G, z, 760 + Math.round(x), s);
    this.model('dead_tree_trunk_02', -9, 20, 0.7, { solid: [3, 1.2, 0.8] });
    this.model('dead_tree_trunk', 56, 38, 2.1, { solid: [2.6, 0.8, 0.5] });
    this.model('tree_stump_01', W + 8, 14, 1, { solid: [1.2, 1.2, 0.5] });
    this.model('tree_stump_01', 32.5, 20.5 + D * 0, 2.4, { scale: 0.7, solid: [1, 1, 0.4] });
  }

  // ---------- 圍籬（南面大門＋北面後門都鎖著） ----------
  fence() {
    const S = this.S, r = this.r, step = 3;
    const gaps = [[S.z0, 20.5, 27.5], [S.z1, 20.5, 27.5]];
    const sides = [[S.x0, S.z0, S.x1, S.z0], [S.x1, S.z0, S.x1, S.z1], [S.x1, S.z1, S.x0, S.z1], [S.x0, S.z1, S.x0, S.z0]];
    for (const [xa, za, xb, zb] of sides) {
      const len = Math.hypot(xb - xa, zb - za), n = Math.round(len / step);
      for (let i = 0; i < n; i++) {
        const t0 = i / n, t1 = (i + 1) / n;
        const ax = xa + (xb - xa) * t0, az = za + (zb - za) * t0, bx = xa + (xb - xa) * t1, bz = za + (zb - za) * t1, mx = (ax + bx) / 2;
        if (za === zb && gaps.some(([gz, g0, g1]) => gz === za && mx > g0 && mx < g1)) continue;
        const post = new THREE.CylinderGeometry(0.035, 0.04, 2.6, 8); post.rotateZ((r() - 0.5) * 0.06); post.translate(ax, G + 1.3, az); this.push(this.mat.steel, post);
        const k = r(); if (k < 0.07) continue;
        this.fencePanel(ax, az, bx, bz, k < 0.3 ? 1.9 + r() * 0.3 : 2.4);
      }
    }
    const t = 0.15;
    this.world.addBox(S.x0 - t, S.x1 + t, G, G + 3, S.z0 - t, S.z0 + t, 'prop'); this.world.addBox(S.x0 - t, S.x1 + t, G, G + 3, S.z1 - t, S.z1 + t, 'prop');
    this.world.addBox(S.x0 - t, S.x0 + t, G, G + 3, S.z0, S.z1, 'prop'); this.world.addBox(S.x1 - t, S.x1 + t, G, G + 3, S.z0, S.z1, 'prop');
    const cm = new THREE.Mesh(mergeGeometries(this.chainGeo), this.chainMat); cm.castShadow = true; cm.receiveShadow = true; this.grp.add(cm);
    // 南面大門：石柱＋鍍金飯店名牌＋鐵門（鎖著）
    for (const x of [20.2, 27.8]) { this.box(this.mat.marble, x - 0.4, x + 0.4, G, G + 3.3, S.z0 - 0.4, S.z0 + 0.4, 1.4); this.box(this.mat.gold, x - 0.46, x + 0.46, G + 3.3, G + 3.42, S.z0 - 0.46, S.z0 + 0.46, 1); }
    const gl = this.model('large_iron_gate', 22.05, S.z0, 0, { scale: 1.08 }); if (gl) gl.scale.x = -1.08;
    this.model('large_iron_gate', 25.95, S.z0 + 0.1, Math.PI - 0.05, { scale: 1.08 });
    const plate = canvasTex(512, 160, (c, w, h) => {
      c.fillStyle = '#2e2a22'; c.fillRect(0, 0, w, h); c.strokeStyle = '#9c7c3c'; c.lineWidth = 8; c.strokeRect(10, 10, w - 20, h - 20);
      c.font = 'bold 58px "Noto Serif TC","PingFang TC","Heiti TC",serif'; c.textAlign = 'center'; c.fillStyle = '#c9a85a'; c.fillText('金悅大飯店', w / 2, 82);
      c.font = '30px Georgia,serif'; c.fillText('GRAND GOLDEN HOTEL', w / 2, 130);
      const q = rng(3); for (let k = 0; k < 900; k++) { c.fillStyle = `rgba(${60 + q() * 40},${40 + q() * 20},20,${q() * 0.45})`; c.fillRect(q() * w, q() * h, 2 + q() * 6, 3 + q() * 24); }
    });
    const pm = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 0.5), new THREE.MeshStandardMaterial({ map: plate, roughness: 0.6, metalness: 0.4 }));
    pm.position.set(20.2, G + 2.2, S.z0 - 0.42); pm.rotation.set(0, Math.PI, 0.03); this.grp.add(pm);
    // 北面後門（貨車用）：捲起一半的鐵捲門柱
    for (const x of [20.2, 27.8]) this.box(this.mat.conc, x - 0.3, x + 0.3, G, G + 2.8, S.z1 - 0.3, S.z1 + 0.3, 1.4);
    this.model('large_iron_gate', 22.05, S.z1, 0, { scale: 1.0 }); this.model('large_iron_gate', 25.95, S.z1, Math.PI, { scale: 1.0 });
  }

  // ---------- 雜物 ----------
  props() {
    const r = this.r, D = this.D, W = this.W;
    // 停車場（西南、東南）：蓋布的車、輪胎、油桶
    this.model('covered_car', -8, -27, 0.05, { solid: [2.1, 4.6, 1.5] });
    this.model('covered_car', 3.0, -26.4, -0.1, { tilt: [0, 0.05], solid: [2.1, 4.6, 1.5] });
    this.model('covered_car', 46, -27, Math.PI + 0.08, { solid: [2.4, 4.8, 1.5] });
    this.model('covered_car', 56.5, -26, 0.25, { solid: [2.4, 4.8, 1.5] });
    for (const [x, z] of [[-3, -22], [50, -20], [51, -19.2], [8, -14]]) this.model('old_tyre', x, z, r() * 6, { tilt: [Math.PI / 2 * (r() < 0.5 ? 1 : 0), 0] });
    this.model('Barrel_01', 60, -12, 0.4, { solid: [0.6, 0.6, 1] }); this.model('Barrel_02', 60.8, -11.3, 1.2, { tilt: [Math.PI / 2, 0], solid: [0.9, 0.6, 0.6] });
    // 車寄下：行李箱、行李推車掉的東西、門口的盆栽
    this.model('vintage_suitcase', 20.6, -3.0, 0.4, { solid: [1.0, 0.4, 0.6] });
    this.model('vintage_suitcase', 27.2, -1.6, 2.4, { tilt: [0, 1.5], y: G + 0.07 });
    this.model('chinese_sofa', 32.8, -3.6, 2.7, { tilt: [0, 0.12], solid: [1.8, 0.9, 0.8] });
    this.model('CoffeeCart_01', 14.6, -3.4, 1.1, { solid: [2.1, 1.0, 1.7] });
    this.model('chinese_armchair', 30.2, -6.4, 2.0, { tilt: [1.45, 0] });
    for (const x of [16.3, 31.7]) this.model('antique_ceramic_vase_01', x, -0.9, 0.3, { scale: 2.2, solid: [0.6, 0.6, 1] });
    // 旗桿三支（旗子破了）
    for (const [i, x] of [16, 24, 32].entries()) {
      const g = new THREE.CylinderGeometry(0.05, 0.07, 9, 10); g.translate(x, G + 4.5, -12.5); this.push(this.mat.steel, g); this.solid(x - 0.1, x + 0.1, -12.6, -12.4, 9);
      if (i === 1) continue;
      const fg = new THREE.PlaneGeometry(1.6, 1.0, 8, 4); const p = fg.attributes.position; for (let k = 0; k < p.count; k++) p.setZ(k, Math.sin(p.getX(k) * 3 + i) * 0.1);
      fg.translate(0.8, -0.5, 0); const fm = new THREE.Mesh(fg, new THREE.MeshStandardMaterial({ color: i ? 0x6e2220 : 0x8a7a5a, roughness: 0.9, side: THREE.DoubleSide })); fm.position.set(x, G + (i ? 6.2 : 8.8), -12.5); fm.rotation.z = i ? -0.5 : 0; this.grp.add(fm);
    }
    // 東側：配電箱、發電機；西側：倒下的路牌
    this.model('power_box_01', W + 0.62, 10, -Math.PI / 2, { y: G + 1.2 });
    this.model('utility_box_01', W + 0.9, 16, -Math.PI / 2, { solid: [0.8, 1.2, 1.5] });
    this.model('portable_generator', W + 2.2, 22, 0.6, { solid: [1, 0.7, 0.8] });
    for (let i = 0; i < 6; i++) this.model('trashbag', -1.2 - r() * 1.4, 18 + r() * 4, r() * 6);
    // 北面後巷：車道隧道口、垃圾、木箱、酒桶（廚房後門）
    for (const [x, ry] of [[19.4, 0.3], [28.8, -0.4]]) this.model('concrete_road_barrier_02', x, D + 2.4, ry, { solid: [1.6, 0.6, 1.1] });
    for (let i = 0; i < 5; i++) this.model('wooden_crate_01', 6 + r() * 6, D + 1.4 + r() * 2, r() * 6, { solid: [0.7, 0.7, 0.6] });
    this.model('wine_barrel_01', 13.8, D + 1.5, 0.3, { solid: [0.7, 0.7, 0.9] }); this.model('wine_barrel_01', 14.6, D + 2.0, 1.0, { tilt: [Math.PI / 2, 0] });
    for (let i = 0; i < 8; i++) this.model('trashbag', 32 + r() * 5, D + 1.2 + r() * 2, r() * 6);
    this.model('covered_car', 40, D + 9, Math.PI / 2 + 0.1, { solid: [4.6, 2.1, 1.5] });
    for (const [x, z] of [[24, -18 + 9], [5, -9], [24, D + 10]]) this.model('water_manhole_cover', x, z, r() * 6, { y: G + 0.01, shadow: false });
    // 路燈：南面三盞都暗，北面後巷一盞還亮（把人引到隧道口）
    for (const [x, z, ry, lit] of [[13.0, -20, Math.PI / 2, false], [35.0, -20, -Math.PI / 2, false], [-6, 6, 0, false], [W + 6, 28, Math.PI, false], [19.0, D + 6, Math.PI / 2, true]]) {
      this.model('street_lamp_01', x, z, ry, { scale: 1.6, solid: [0.35, 0.35, 5] });
      if (lit) {
        const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.12, 12, 8), new THREE.MeshStandardMaterial({ color: 0xffd9a0, emissive: 0xffa24a, emissiveIntensity: 3 }));
        bulb.position.set(x, G + 3.87 * 1.6 - 0.35, z); this.grp.add(bulb);
        this.lampBulb = bulb.material;
        this.lampSpot = this.b.lightSpot(1, x, G - FH + 3.87 * 1.6 - 0.6, z, 0xffa860, 70, 'sodium', 22);
      }
    }
    // 隧道口上方的鐵牌：車道出入口
    const t = canvasTex(512, 128, (c, w, h) => { c.fillStyle = '#3a3a34'; c.fillRect(0, 0, w, h); c.font = 'bold 60px "PingFang TC","Heiti TC",sans-serif'; c.textAlign = 'center'; c.fillStyle = '#d9d2bc'; c.fillText('車道出入口　限高 3.2M', w / 2, 84); const q = rng(8); for (let k = 0; k < 600; k++) { c.fillStyle = `rgba(80,40,18,${q() * 0.5})`; c.fillRect(q() * w, q() * h, 2 + q() * 6, 3 + q() * 20); } });
    const m = new THREE.Mesh(new THREE.PlaneGeometry(4, 1), new THREE.MeshStandardMaterial({ map: t, roughness: 0.8 })); m.position.set(24, FH + 3.38 + 0.02, D + 0.34); this.grp.add(m);
  }

  // ---------- 入口：正門的旋轉門從外面再釘一層木板 ----------
  entrances() {
    for (let i = 0; i < 8; i++) {
      const g = new THREE.BoxGeometry(3.6, 0.22, 0.04); g.rotateZ((this.r() - 0.5) * 0.2);
      g.translate(24, FH + 0.3 + i * 0.3 + this.r() * 0.05, -0.36); this.worldUV(g, 1.2); this.push(this.mat.wood, g);
    }
    this.b.info(1, 24, 1.3, -0.8, '正門', 'frontBoarded');
  }

  update(dt, cam, floor) {
    super.update(dt, cam, floor);
    // 霓虹「金」字：偶爾亮起來閃兩下
    this.nT = (this.nT ?? 3) - dt;
    if (this.neonMats?.length) {
      if (this.nT < 0) { this.nT = 4 + Math.random() * 9; this.nOn = 0.6 + Math.random() * 0.8; }
      if (this.nOn > 0) this.nOn -= dt;
      const on = this.nOn > 0 && Math.random() < 0.8 ? 2.2 : 0;
      for (const m of this.neonMats) m.emissiveIntensity = on;
    }
  }
}
