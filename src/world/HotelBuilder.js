// 金悅大飯店（1992 年平安夜火災後歇業）：沿用醫院的建築骨架與動線（48×20 m、B1～6F＋頂樓、左右交替的樓梯、
// 每層走廊坍塌要從房間繞、2F～5F 任務完成才開的鐵柵門、1F 鑽鐵捲門、B1 鑽進垃圾場），但每一層的房間、家具、材質都換成飯店。
//   B1 停車場・垃圾場・洗衣房・鍋爐室｜1F 大廳（櫃台、鑰匙架、水晶燈）・咖啡廳・行李房・酒吧
//   2F／4F 客房（每間有浴室、床、梳妝台、衣櫃）｜3F 金鳳廳宴會廳・新娘房・廚房｜5F 員工區｜6F 套房（606 燒毀）・經理室
//   RF 頂樓：乾掉的泳池、露天酒吧、躺椅、水塔，結局在南側招牌下
import * as THREE from 'three';
import { HospitalBuilder, ROOF } from './HospitalBuilder.js';
import { FH, CEIL } from './BuildKit.js';
import { DECAL } from './DecalPopulator.js';
import { SurfaceDetail } from './SurfaceDetail.js';
import * as P from './ProcProps.js';
import * as Q from './ProcProps2.js';
import { hotelTasks } from './HotelTasks.js';
import SPOTS from './hotelTaskSpots.json';

const W = 48, D = 20;
export const HOTEL_FLOORS = ['B1 停車場', '1F 大廳', '2F 客房', '3F 宴會廳', '4F 客房', '5F 員工區', '6F 套房', 'RF 頂樓'];
function rng(seed) { let s = seed; return () => (s = (s * 16807) % 2147483647) / 2147483647; }
function canvasTex(w, h, draw) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; }

export class HotelBuilder extends HospitalBuilder {
  /** 飯店的建築材質（Poly Haven CC0）：加進 main 的 kM */
  static materials(A) {
    return {
      hCarpet: A.pbr('dirty_carpet', { key: 'hCarpet', color: 0xa4544a, normal: 1.3 }),
      hCarpetG: A.pbr('dirty_carpet', { key: 'hCarpetG', color: 0x76806a, normal: 1.3 }),
      hParquet: A.pbr('herringbone_parquet', { key: 'hParquet', color: 0xb4a494, env: 1.1 }),
      hMarble: A.pbr('marble_01', { key: 'hMarble', color: 0xcfc8bc, env: 1.6 }),
      hMosaic: A.pbr('marble_mosaic_tiles', { key: 'hMosaic', color: 0xc4beb4, env: 1.4 }),
      hJacq: A.pbr('floral_jacquard', { key: 'hJacq', color: 0xc6b09a }),
      hJacqR: A.pbr('floral_jacquard', { key: 'hJacqR', color: 0xa8645a }),
      hJacqG: A.pbr('floral_jacquard', { key: 'hJacqG', color: 0x96a490 }),
      hWain: A.pbr('wood_floor_worn', { key: 'hWain', color: 0x7a5640 }),
      hWoodFloor: A.pbr('wood_floor_worn', { key: 'hWoodFloor', color: 0xa48c76 }),
      hOldTile: A.pbr('worn_tile_floor', { key: 'hOldTile', color: 0xb8b2a8 }),
      hVelvet: A.pbr('velour_velvet', { key: 'hVelvet', color: 0x7a1e20, normal: 1.2 }),
    };
  }

  constructor(ctx) {
    super(ctx);
    this.floorNames = HOTEL_FLOORS;
    this.noteLabel = '檢視遺物';
    this.taskSpots = SPOTS;
    this.taskFloors = hotelTasks;
    this.rooms = {}; // 每層客房資料（任務用：床、鏡子）
    const A = ctx.assets, M = ctx.M;
    // 程序道具用的材質（不吃建築的頂點色）
    const cloth = M.fabric.clone(); cloth.color = new THREE.Color(0xd9d3c4);
    const clothDirty = M.fabric.clone(); clothDirty.color = new THREE.Color(0xa89c88);
    this.hm = {
      velvet: A.pbr('velour_velvet', { key: 'pVelvet', color: 0x6e1a1c, normal: 1.2 }),
      velvetGold: A.pbr('velour_velvet', { key: 'pVelvetGold', color: 0x8a6a34, normal: 1.2 }),
      wood: A.pbr('wood_floor_worn', { key: 'pDarkWood', color: 0x5e402e }),
      marble: A.pbr('marble_01', { key: 'pMarble', color: 0xd2ccc0, env: 1.5 }),
      mosaic: A.pbr('marble_mosaic_tiles', { key: 'pMosaic', color: 0x9fb4b2, env: 1.4 }),
      brass: new THREE.MeshStandardMaterial({ color: 0xa8843e, metalness: 1, roughness: 0.38 }),
      enamel: new THREE.MeshStandardMaterial({ color: 0xcfcbc0, roughness: 0.35 }),
      glassDark: new THREE.MeshStandardMaterial({ color: 0x101414, roughness: 0.08, metalness: 0.4 }),
      cloth, clothDirty,
      red: new THREE.MeshStandardMaterial({ color: 0x7a1412, roughness: 0.7 }),
      soot: new THREE.MeshStandardMaterial({ color: 0x141210, roughness: 0.95 }),
    };
    // 外觀：招牌、雨遮、鐵牌、門口雜物
    this.ext = {
      sign: ['金', '悅', '大', '飯', '店'], fallen: 2, lit: 0, canopy: '金悅大飯店　GRAND GOLDEN', canopyColor: 'rgba(150,112,40,0.9)',
      plate: ['金悅大飯店', 'GRAND GOLDEN HOTEL'], facade: 0xb4a28e, noRoofGarden: true,
      frontProps: (ex) => {
        ex.model('vintage_suitcase', 10.6, -3.0, 0.4, { solid: [1.6, 0.4, 0.6] });
        ex.model('sofa_02', 26.2, -2.6, 2.7, { tilt: [0, 0.12], solid: [1.8, 0.9, 0.8] });
        ex.model('CoffeeCart_01', 30.5, -4.2, 1.1, { solid: [2.1, 1.0, 1.7] });
        ex.model('GreenChair_01', 8.4, -5.0, 2.0, { tilt: [1.45, 0] });
        for (let i = 0; i < 4; i++) ex.model('wooden_crate_01', 30 + ex.r() * 4, D + 1.3 + ex.r() * 1.5, ex.r() * 6, { solid: [0.7, 0.7, 0.6] });
        ex.model('vintage_suitcase', 12.8, D + 1.8, 1.2, { tilt: [0, 0.15] });
        ex.model('wine_barrel_01', 14.2, D + 1.4, 0.3, { solid: [0.7, 0.7, 0.9] });
        ex.model('wine_barrel_01', 15.0, D + 1.8, 1.0, { tilt: [Math.PI / 2, 0] });
      },
    };
  }

  // ======================= 小工具 =======================
  /** 不用管座標順序的建築方塊 */
  bx(f, mat, xa, xb, ya, yb, za, zb, o = {}) { this.kb(f, mat, Math.min(xa, xb), Math.max(xa, xb), ya, yb, Math.min(za, zb), Math.max(za, zb), o); }
  mesh(geo, mat, cast = true) { const m = new THREE.Mesh(geo, mat); m.castShadow = cast; m.receiveShadow = true; return m; }
  /** 牆面貼磚（浴室、廚房）：ax 'x' 沿 x 的牆（at＝z），'z' 沿 z 的牆（at＝x） */
  clad(f, mat, ax, at, a0, a1, h = 2.2) {
    if (ax === 'x') this.kb(f, mat, a0, a1, 0, h, at - 0.03, at + 0.03, { solid: false, uv: 1.2 });
    else this.kb(f, mat, at - 0.03, at + 0.03, 0, h, a0, a1, { solid: false, uv: 1.2 });
  }
  /** 掛在牆上的絨布窗簾（rot＝面向） */
  drape(f, x, z, rot, w = 0.8, h = 2.55, seed = 1) {
    const g = new THREE.PlaneGeometry(w, h, 12, 4), p = g.attributes.position;
    for (let i = 0; i < p.count; i++) { const u = p.getX(i), v = p.getY(i); p.setZ(i, Math.sin(u * 22 + seed) * 0.05 + Math.sin(u * 9) * 0.03 + (v < -h / 2 + 0.3 ? 0.04 : 0)); }
    g.computeVertexNormals(); g.translate(0, h / 2, 0);
    const m = this.mesh(g, this.hm.velvet); m.material.side = THREE.DoubleSide;
    this.add(f, m, x, 0.18, z, rot);
    // 窗簾桿
    const rod = this.mesh(new THREE.CylinderGeometry(0.015, 0.015, w + 0.3, 8).rotateZ(Math.PI / 2), this.hm.brass);
    this.add(f, rod, x, h + 0.22, z, rot);
    return m;
  }
  /** 浴缸（長 L、寬 Wd、高 h），rot＝長邊方向 */
  tub(f, x, z, rot, L = 1.7, Wd = 0.75, h = 0.55) {
    const g = new THREE.Group(), por = this.X.porcelain, t = 0.07;
    const b = (w, hh, d, xx, yy, zz) => { const m = this.mesh(new THREE.BoxGeometry(w, hh, d), por); m.position.set(xx, yy, zz); g.add(m); };
    b(L, h, t, 0, h / 2, Wd / 2 - t / 2); b(L, h, t, 0, h / 2, -Wd / 2 + t / 2); b(t, h, Wd, L / 2 - t / 2, h / 2, 0); b(t, h, Wd, -L / 2 + t / 2, h / 2, 0); b(L, 0.08, Wd, 0, 0.04, 0);
    const tap = this.mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.2, 8).rotateZ(Math.PI / 2), this.ctx.B.chrome); tap.position.set(L / 2 - 0.15, h + 0.12, 0); g.add(tap);
    this.put(f, g, x, z, rot, [L, Wd, h]);
    return g;
  }
  /** 洗衣機／烘衣機（前面圓窗） */
  washer(f, x, z, rot, y = 0, open = 0) {
    const g = new THREE.Group(), e = this.hm.enamel;
    const body = this.mesh(new THREE.BoxGeometry(0.66, 0.86, 0.64), e); body.position.y = 0.43; g.add(body);
    const ring = this.mesh(new THREE.TorusGeometry(0.2, 0.035, 10, 28), this.ctx.B.chrome);
    const piv = new THREE.Group(); piv.position.set(-0.2, 0.46, 0.33); piv.add(ring); ring.position.x = 0.2; piv.rotation.y = -open; g.add(piv);
    const gl = this.mesh(new THREE.CircleGeometry(0.19, 24), this.hm.glassDark); gl.position.set(0.2, 0, 0.005); piv.add(gl);
    const panel = this.mesh(new THREE.BoxGeometry(0.62, 0.1, 0.02), this.hm.glassDark); panel.position.set(0, 0.79, 0.325); g.add(panel);
    if (y) this.add(f, g, x, y, z, rot); else this.put(f, g, x, z, rot, [0.66, 0.64, 0.86]);
    return g;
  }
  /** 宴會圓桌（白桌巾垂到地）＋一圈椅子 */
  banquetTable(f, x, z, seed = 1, o = {}) {
    const r = rng(seed * 17 + f), g = new THREE.Group(), cl = o.dirty ? this.hm.clothDirty : this.hm.cloth;
    const top = this.mesh(new THREE.CylinderGeometry(0.92, 0.92, 0.02, 32), cl); top.position.y = 0.76; g.add(top);
    const sk = new THREE.CylinderGeometry(0.93, 0.98, 0.74, 32, 3, true), p = sk.attributes.position;
    for (let i = 0; i < p.count; i++) { const a = Math.atan2(p.getZ(i), p.getX(i)), k = 1 + 0.025 * Math.sin(a * 18 + seed) * (0.4 - p.getY(i)); p.setX(i, p.getX(i) * k); p.setZ(i, p.getZ(i) * k); }
    sk.computeVertexNormals();
    const skirt = this.mesh(sk, cl); skirt.material = cl; skirt.position.y = 0.385; g.add(skirt);
    this.put(f, g, x, z, r() * 6, [1.85, 1.85, 0.78]);
    // 桌上：燭台、酒瓶、杯子
    if (r() < 0.6) this.prop('brass_candleholders', f, x + (r() - 0.5) * 0.3, z + (r() - 0.5) * 0.3, r() * 6, { y: 0.77, scale: 0.45, collide: false });
    if (r() < 0.5) this.prop('wine_bottles_01', f, x - 0.3, z + 0.2, r() * 6, { y: 0.77, scale: 0.7, collide: false });
    if (r() < 0.5) this.prop('brass_goblets', f, x + 0.35, z - 0.3, r() * 6, { y: 0.77, collide: false });
    const n = o.chairs ?? 8;
    for (let i = 0; i < n; i++) {
      if (r() < 0.18) continue;
      const a = (i / n) * Math.PI * 2 + seed, cx = x + Math.cos(a) * 1.2, cz = z + Math.sin(a) * 1.2;
      if (o.lane && o.lane(cx, cz)) continue;
      const face = Math.atan2(x - cx, z - cz);
      if (r() < 0.15) this.prop('painted_wooden_chair_01', f, cx, cz, face + r(), { tilt: [1.45, 0], y: 0.22, collide: false });
      else this.prop('painted_wooden_chair_01', f, cx, cz, face + (r() - 0.5) * 0.5);
    }
    return g;
  }
  /** 行李推車（黃銅框） */
  bellCart(f, x, z, rot, seed = 1) {
    const g = new THREE.Group(), br = this.hm.brass, r = rng(seed);
    const base = this.mesh(new THREE.BoxGeometry(1.1, 0.05, 0.6), this.hm.velvet); base.position.y = 0.2; g.add(base);
    for (const sx of [-0.52, 0.52]) {
      const arch = this.mesh(new THREE.TorusGeometry(0.3, 0.018, 8, 20, Math.PI), br); arch.position.set(sx, 1.55, 0); arch.rotation.y = Math.PI / 2; g.add(arch);
      for (const sz of [-0.3, 0.3]) { const post = this.mesh(new THREE.CylinderGeometry(0.018, 0.018, 1.35, 8), br); post.position.set(sx, 0.88, sz); g.add(post); }
    }
    const bar = this.mesh(new THREE.CylinderGeometry(0.018, 0.018, 1.04, 8).rotateZ(Math.PI / 2), br); bar.position.y = 1.85; g.add(bar);
    for (const sx of [-0.45, 0.45]) for (const sz of [-0.25, 0.25]) { const wh = this.mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.04, 14).rotateX(Math.PI / 2), this.ctx.B.rubber || this.hm.glassDark); wh.position.set(sx, 0.07, sz); g.add(wh); }
    this.put(f, g, x, z, rot, [1.15, 0.65, 1.9]);
    if (r() < 0.8) this.prop('vintage_suitcase', f, x, z, rot + (r() - 0.5) * 0.3, { y: 0.23, scale: 0.6, collide: false });
    if (r() < 0.5) this.prop('vintage_suitcase', f, x + 0.05, z, rot + 0.2, { y: 0.58, scale: 0.5, collide: false });
    return g;
  }
  /** 牆上「囍」字（剪紙紅） */
  xi(f, x, y, z, rot, s = 1.0, faded = 0.8) {
    const tex = canvasTex(256, 256, (c, w, h) => {
      c.clearRect(0, 0, w, h); c.font = 'bold 230px "Noto Serif TC","Songti TC","PingFang TC",serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
      c.fillStyle = `rgba(150,24,20,${faded})`; c.fillText('囍', w / 2, h / 2 + 10);
      c.globalCompositeOperation = 'destination-out'; const r = rng(Math.floor(x * 13 + y));
      for (let i = 0; i < 70; i++) { c.beginPath(); c.arc(r() * w, r() * h, 1 + r() * 8, 0, 7); c.fill(); }
    });
    const m = new THREE.Mesh(new THREE.PlaneGeometry(s, s), new THREE.MeshStandardMaterial({ map: tex, transparent: true, alphaTest: 0.2, roughness: 0.9, polygonOffset: true, polygonOffsetFactor: -2 }));
    this.add(f, m, x, y, z, rot, false);
    return m;
  }
  /** 牆上壁燈（多數不亮；lit 時加即時點光） */
  sconce(f, x, z, rot, y = 1.85, lit = false) {
    this.prop('industrial_wall_sconce', f, x, z, rot, { y, collide: false, scale: 1.2 });
    if (lit) this.lightSpot(f, x + Math.sin(rot) * 0.35, y + 0.25, z + Math.cos(rot) * 0.35, 0xffc58a, lit === 'flicker' ? 1.6 : 0.9, lit === 'flicker' ? 'flicker' : 'on', 5.5);
  }
  /** 吊燈：水晶燈（CEIL 往下吊） */
  chandelier(f, x, z, kind = 3, s = 1.2, lit = false) {
    const name = ['Chandelier_01', 'Chandelier_02', 'Chandelier_03'][kind - 1];
    const y = kind === 2 ? CEIL - 0.92 * s : CEIL;
    this.prop(name, f, x, z, this.r() * 6, { y, scale: s, collide: false, cull: false });
    if (lit) this.lightSpot(f, x, CEIL - 1.1 * s, z, 0xffd6a0, lit === 'flicker' ? 2.6 : 1.4, lit === 'flicker' ? 'flicker' : 'on', 8);
  }

  // ======================= 客房 =======================
  /**
   * 標準客房（6 m 寬、8.5 m 深）：門口旁的浴室（馬桶、洗手台、浴缸）、靠側牆的雙人床＋床頭櫃、梳妝台與鏡子、
   * 電視櫃、衣櫃、窗邊單人沙發、絨布窗簾、行李箱。flip＝左右鏡像（床靠西牆）；chaos＝被翻亂；burnt＝燒過
   */
  guestRoom(f, x0, x1, south, seed = 1, o = {}) {
    const r = rng(seed * 31 + f * 7), B = this.ctx.B, X = this.X, flip = !!o.flip;
    const XX = (lx) => (flip ? x1 - lx : x0 + lx);
    const Z = (d) => (south ? d : D - d);
    const toCorr = south ? 0 : Math.PI, toOut = south ? Math.PI : 0;
    const toFar = flip ? -Math.PI / 2 : Math.PI / 2, toNear = -toFar;
    const wm = o.wall || 'hJacq';
    // ---- 浴室（門口旁，lx 0～2.2、d 5.8～8.5） ----
    this.bx(f, wm, XX(0.02), XX(2.26), 0, CEIL, Z(5.8), Z(5.92));
    this.bx(f, wm, XX(2.14), XX(2.26), 0, CEIL, Z(5.92), Z(6.45));
    this.bx(f, wm, XX(2.14), XX(2.26), 0, CEIL, Z(7.3), Z(8.44));
    this.bx(f, wm, XX(2.14), XX(2.26), 2.1, CEIL, Z(6.45), Z(7.3), { solid: false });
    this.bx(f, 'hMosaic', XX(0.05), XX(2.1), 0.002, 0.012, Z(5.95), Z(8.42), { solid: false, uv: 1 });
    this.bx(f, 'hMosaic', XX(0.02), XX(0.06), 0, 1.5, Z(5.95), Z(8.42), { solid: false, uv: 1 });
    this.put(f, Q.toilet(X), XX(0.42), Z(6.55), toFar, [0.42, 0.62, 0.8]);
    this.spots.push({ f, x: XX(0.42), z: Z(6.55), kind: 'toilet' });
    this.sinkAt(f, XX(1.45), Z(5.99), toCorr, !o.noMirror, r);
    this.tub(f, XX(1.1), Z(8.05), 0, 1.9, 0.72);
    if (r() < 0.5) this.decalFloor(DECAL.puddle, f, XX(1.0), Z(7.0), 1.2, 1.0, r() * 6);
    this.decalWall(DECAL.mold, f, 'x', Z(5.92), south ? 1 : -1, XX(1.1), 2.4, 1.2, 0.8, r() * 6);
    // ---- 床（床頭靠 lx=6 的牆，面向 lx=0） ----
    const bedX = XX(6 - 1.17), bedZ = Z(3.4), bedRot = toNear + (o.chaos ? (r() - 0.5) * 0.35 : 0);
    this.prop('GothicBed_01', f, bedX, bedZ, bedRot);
    for (const s of [-1, 1]) {
      const nz = Z(3.4 + s * 1.12);
      this.prop(r() < 0.5 ? 'ClassicNightstand_01' : 'painted_wooden_nightstand', f, XX(6 - 0.3), nz, toNear);
      if (s < 0 && !o.noPhone) { const ph = P.rotaryPhone(B, true); this.add(f, ph, XX(6 - 0.3), 0.7, nz, toNear + 0.3); if (o.phoneAnchor) this.anchors.phones.push({ floor: f, obj: ph, pos: new THREE.Vector3(XX(6 - 0.3), f * FH + 0.8, nz) }); }
      if (s > 0 && r() < 0.6) this.prop('ceramic_vase_02', f, XX(6 - 0.3), nz, r() * 6, { y: 0.7, scale: 0.8, collide: false });
      this.sconce(f, XX(6 - 0.03), nz, toNear, 1.6, o.lit && s > 0 ? o.lit : false);
    }
    this.prop(o.painting || (r() < 0.5 ? 'fancy_picture_frame_01' : 'hanging_picture_frame_02'), f, XX(6 - 0.02), bedZ, toNear, { y: 1.75, scale: 1.4, collide: false });
    // ---- 梳妝台＋鏡子（lx=0 牆） ----
    this.prop('GothicCommode_01', f, XX(0.32), Z(3.2), toFar);
    const mir = { x: XX(0.03), y: 1.95, z: Z(3.2), rot: toFar };
    if (!o.noMirror) this.prop('ornate_mirror_01', f, mir.x, mir.z, mir.rot, { y: mir.y, scale: 1.5, collide: false });
    if (r() < 0.6) this.prop(r() < 0.5 ? 'mantel_clock_01' : 'tea_set_01', f, XX(0.32), Z(3.2) + (r() - 0.5) * 0.4, toFar, { y: 1.21, scale: 0.6, collide: false });
    // ---- 電視櫃（窗邊 lx=0） ----
    this.prop('ClassicConsole_01', f, XX(0.36), Z(1.15), toFar);
    const tv = this.prop('Television_01', f, XX(0.4), Z(1.15), toFar + (r() - 0.5) * 0.3, { y: 0.95, scale: 0.85, collide: false });
    if (o.tvAnchor) this.anchors.tvs.push({ floor: f, obj: tv, pos: new THREE.Vector3(XX(0.4), f * FH + 1.15, Z(1.15)), yaw: toFar, scale: 0.85 });
    // ---- 衣櫃（lx=6 牆、靠走廊）、窗邊沙發 ----
    this.prop('GothicCabinet_01', f, XX(6 - 0.62), Z(7.25), toNear);
    if (r() < 0.75) this.prop('GreenChair_01', f, XX(4.6), Z(0.85), toCorr + (flip ? -0.7 : 0.7) + (o.chaos ? 1.2 : 0), o.chaos && r() < 0.5 ? { tilt: [1.4, 0], y: 0.25, collide: false } : {});
    this.prop('side_table_tall_01', f, XX(5.45), Z(0.5), 0);
    if (r() < 0.6) this.prop('vintage_oil_lamp', f, XX(5.45), Z(0.5), r() * 6, { y: 0.76, scale: 0.6, collide: false });
    // ---- 窗簾、行李、雜物 ----
    const winX = (x0 + x1) / 2;
    this.drape(f, winX - 1.15, Z(0.24), toCorr, 0.8, 2.55, seed);
    if (r() < 0.7) this.drape(f, winX + 1.15, Z(0.24), toCorr, 0.8, 2.55, seed + 3);
    if (r() < 0.7) this.prop('vintage_suitcase', f, XX(3.2), Z(5.4), toFar + (r() - 0.5) * 0.4, { scale: 0.6, collide: false, ...(r() < 0.4 ? { tilt: [0, 1.5], y: 0.07 } : {}) });
    if (o.chaos) {
      for (let i = 0; i < 2; i++) this.prop('painted_wooden_chair_01', f, XX(2.6 + r() * 1.5), Z(1.5 + r() * 3), r() * 6, { tilt: [1.45, 0], y: 0.22, collide: false });
      this.add(f, Q.mattress(X, seed), XX(3.0), 0.02, Z(2.4), toFar + 0.4);
      this.ceilingDebris(f, Math.min(XX(2.5), XX(5)), Math.max(XX(2.5), XX(5)), Math.min(Z(1), Z(5)), Math.max(Z(1), Z(5)), 3);
    }
    if (o.burnt) {
      for (let i = 0; i < 6; i++) this.decalFloor(DECAL.soot, f, XX(1 + r() * 4.5), Z(0.6 + r() * 7), 1.4 + r() * 1.5, 1.4 + r() * 1.5, r() * 6);
      for (let i = 0; i < 4; i++) this.decalWall(DECAL.soot, f, 'z', XX(5.98), flip ? 1 : -1, Z(1 + r() * 6), 1.6 + r() * 0.8, 2.2, 2.0, r() * 6);
      const rb = P.rubble(this.ctx.kM, 12, 2.2, 2.2, 0.6, seed); this.add(f, rb, XX(3), 0, Z(2.0));
    }
    this.add(f, Q.papers(B, 5 + Math.floor(r() * 5), 3.0, 4.0, seed * 7 + f), XX(3.6), 0, Z(4.2));
    this.scatterRoomDecals(f, x0, x1, south ? 0 : 11.5, south ? 8.5 : D, 0.6, false);
    if (r() < 0.35) this.decalWall(DECAL.hand, f, 'x', Z(0.02), south ? 1 : -1, XX(1.5 + r() * 3), 1.2 + r() * 0.6, 0.6, 0.6, r());
    (this.rooms[f] = this.rooms[f] || []).push({ x0, x1, south, bed: { x: bedX, z: bedZ, rot: bedRot }, mirror: mir, flip, XX, Z, toNear, toFar });
  }

  // ======================= 公共廁所（每層配置不同） =======================
  hotelBath(f) {
    const r = rng(f * 71 + 5), B = this.ctx.B;
    const floorMat = f === 5 ? 'floorBath' : 'hMosaic', wallMat = f === 5 ? 'tile' : 'hMarble';
    this.kit.overlay(f, floorMat, 42.1, 47.9, 0.1, 8.4, { uv: 1.2 });
    this.clad(f, wallMat, 'x', 0.03, 42.1, 47.95, 2.2); this.clad(f, wallMat, 'z', 42.09, 0.05, 8.4, 2.2);
    this.clad(f, wallMat, 'z', 47.97, 0.05, 8.4, 2.2); this.clad(f, wallMat, 'x', 8.41, 42.1, 44.45, 2.2); this.clad(f, wallMat, 'x', 8.41, 45.55, 47.95, 2.2);
    if (f === 2) {
      // 2F：西牆三個洗手台（大理石檯面），東牆四間隔間，入口屏風牆
      for (let i = 0; i < 3; i++) this.sinkAt(f, 42.32, 1.6 + i * 1.5, Math.PI / 2, true, r);
      for (let i = 0; i < 4; i++) this.stall(f, 47.0, 0.85 + i * 1.04, -Math.PI / 2, i === 2 ? 0 : 0.25 + r() * 1.1);
      this.kb(f, 'hMarble', 45.9, 47.9, 0, 2.1, 6.35, 6.47, { uv: 1.2 });
      this.prop('ceramic_vase_02', f, 43.0, 6.9, 0.4); this.prop('plastic_broom', f, 42.6, 7.7, Math.PI / 2, { collide: false });
    } else if (f === 3) {
      // 3F 宴會廳：南牆一排五間、東牆大理石檯面＋鏡子、補妝椅與枯掉的花
      for (let i = 0; i < 5; i++) this.stall(f, 42.8 + i * 1.04, 1.0, 0, i === 0 ? 1.5 : 0.2 + r() * 1.0);
      for (let i = 0; i < 3; i++) this.sinkAt(f, 47.68, 3.9 + i * 1.3, -Math.PI / 2, i !== 1, r);
      this.prop('GreenChair_01', f, 43.2, 6.9, 2.4); this.prop('side_table_tall_01', f, 43.0, 5.6, 0);
      this.prop('ceramic_vase_02', f, 43.0, 5.6, 0, { y: 0.76, collide: false });
      this.prop('ornate_mirror_01', f, 42.13, 5.6, Math.PI / 2, { y: 1.7, scale: 1.3, collide: false });
    } else if (f === 4) {
      // 4F：東牆小便斗、西牆三間、北牆兩個洗手台
      for (let i = 0; i < 4; i++) { this.urinal(f, 47.7, 1.4 + i * 0.95); if (i) this.kb(f, 'hMarble', 47.25, 47.75, 0.5, 1.6, 0.93 + i * 0.95 - 0.02, 0.93 + i * 0.95 + 0.02, { solid: false, uv: 1 }); }
      for (let i = 0; i < 3; i++) this.stall(f, 43.0, 1.0 + i * 1.04, Math.PI / 2, i === 1 ? 0 : 0.4 + r());
      this.sinkAt(f, 43.3, 8.18, Math.PI, true, r); this.sinkAt(f, 46.7, 8.18, Math.PI, true, r);
      this.prop('WetFloorSign_01', f, 45.6, 5.2, 0.7);
    } else if (f === 5) {
      // 5F 員工浴室：東牆三間淋浴、西牆兩間隔間、洗手台、置物櫃
      for (let i = 0; i < 3; i++) this.shower(f, 0.3 + i * 1.6, 1.9 + i * 1.6, r);
      for (let i = 0; i < 2; i++) this.stall(f, 43.0, 1.0 + i * 1.04, Math.PI / 2, 0.3 + r());
      for (let i = 0; i < 2; i++) this.sinkAt(f, 42.32, 4.6 + i * 1.4, Math.PI / 2, true, r);
      this.put(f, Q.lockers(this.X, B, 4, 9), 45.0, 8.1, Math.PI, [1.6, 0.45, 1.9]);
      this.prop('plastic_broom', f, 47.5, 7.2, -Math.PI / 2, { collide: false });
    } else {
      // 6F 套房層：燻黑的大理石、門都被拆掉的隔間、浴缸、碎掉的鏡子
      for (let i = 0; i < 3; i++) this.stall(f, 47.0, 1.0 + i * 1.04, -Math.PI / 2, 1.6);
      this.bx(f, 'hMarble', 42.15, 42.75, 0.82, 0.88, 1.9, 5.3, { uv: 1 }); this.bx(f, 'hWain', 42.2, 42.7, 0, 0.82, 1.95, 5.25, { uv: 1 });
      for (const z of [2.6, 4.6]) this.decalWall(DECAL.crack, f, 'z', 42.1, 1, z, 1.55, 0.7, 0.8, r() * 6);
      this.tub(f, 44.8, 7.6, 0, 1.7, 0.75);
      for (let i = 0; i < 5; i++) this.decalWall(DECAL.soot, f, ['x', 'z'][i % 2], i % 2 ? 42.1 : 0.05, 1, i % 2 ? 1 + r() * 6 : 43 + r() * 4, 2.0, 2.0, 1.8, r() * 6);
      this.decalFloor(DECAL.puddle, f, 45, 3.5, 3.2, 3.0, r());
    }
    this.decalFloor(DECAL.puddle, f, 44.4 + r() * 2, 2 + r() * 4, 1.4, 2.0, r());
    this.scatterRoomDecals(f, 42, W, 0, 8.5, 1.2, false);
    this.papers(f, 43.2, 45.8, 3.6, 7, 4);
  }

  /** 飯店走廊：壁燈、畫框、邊桌與花瓶、客房服務推車 */
  hotelCorridor(f, o = {}) {
    const r = rng(f * 97 + 1), c = this.corr[f], lit = o.lit || [];
    for (let x = 3; x < 42; x += 6) {
      this.sconce(f, x, 8.62, 0, 1.9, lit.includes(x) ? (o.flick === x ? 'flicker' : 'on') : false);
      this.sconce(f, x + 3, 11.38, Math.PI, 1.9, false);
    }
    // 門與門之間的畫
    const doors = (list) => list.filter((rm) => rm.door != null).flatMap((rm) => [rm.door, rm.door2].filter((v) => v != null));
    const ds = doors(c.south), dn = doors(c.north);
    for (let x = 1.5; x < 41; x += 3) {
      if (r() < 0.45) continue;
      if (ds.every((d) => Math.abs(d - x) > 1.4) && r() < 0.6) this.prop(['fancy_picture_frame_01', 'fancy_picture_frame_02', 'hanging_picture_frame_02'][Math.floor(r() * 3)], f, x, 8.57, 0, { y: 1.6, scale: 1.2, collide: false, ...(r() < 0.2 ? { tilt: [0.35, 0], y: 1.45 } : {}) });
      if (dn.every((d) => Math.abs(d - x) > 1.4) && x > 6.5 && r() < 0.5) this.prop(['fancy_picture_frame_01', 'hanging_picture_frame_02'][Math.floor(r() * 2)], f, x, 11.43, Math.PI, { y: 1.6, scale: 1.2, collide: false });
    }
    // 走廊兩端的邊桌
    if (o.console !== false) { this.prop('ClassicConsole_01', f, 6.7, 11.2, Math.PI); this.prop('ceramic_vase_02', f, 6.7, 11.2, 0.3, { y: 0.95, collide: false }); }
    if (o.cart) this.prop('CoffeeCart_01', f, o.cart[0], o.cart[1], o.cart[2] ?? Math.PI / 2);
    this.scatterRoomDecals(f, 0, 42, 8.5, 11.5, 1.0, true);
    this.papers(f, 1, 41, 8.8, 11.2, 14);
  }

  /** 走廊坍塌：瓦礫＋翻倒的飯店家具（沙發、行李車、椅子） */
  blockade(f, x, seed = 1, kind = 'hotel', z0 = 8.5, z1 = 11.5) {
    super.blockade(f, x, seed, kind === 'tables' ? 'tables' : 'none', z0, z1);
    if (kind === 'tables') return;
    const zc = (z0 + z1) / 2, r = rng(seed * 7 + 3);
    this.prop('sofa_02', f, x - 0.5, zc - 0.5, Math.PI / 2 + 0.4, { tilt: [1.2, 0.1], y: 0.35, collide: false, cull: false });
    this.prop('GreenChair_01', f, x + 0.8, zc + 0.7, 2.2, { tilt: [0.5, 1.3], y: 0.3, collide: false });
    this.prop('vintage_suitcase', f, x + 0.6, zc - 0.9, r() * 6, { tilt: [0.3, 0.2], y: 0.5, scale: 0.6, collide: false });
    this.prop('painted_wooden_chair_01', f, x - 1.1, zc + 0.9, 1, { tilt: [1.5, 0], y: 0.25, collide: false });
  }

  /** 樓板：B1 水泥、1F 大理石、客房層地毯（各層顏色不同） */
  slabs() {
    const k = this.kit, SE = [42, 48, 14.5, 20], SW = [0, 6, 14.5, 20];
    k.slab(0, [0, W, 0, D], [], 'conc', null, { uv: 3.5 });
    k.slab(1, [0, W, 0, D], [SE, SW], 'hMarble', 'concCeil', { uv: 3.5 });
    const mats = { 2: 'hCarpet', 3: 'hCarpet', 4: 'hCarpetG', 5: 'floorLino', 6: 'hCarpet' };
    for (let f = 2; f <= 6; f++) k.slab(f, [0, W, 0, D], [SE, SW], mats[f], 'ceiling', { uv: f === 5 ? undefined : 2.5 });
    k.slab(ROOF, [-0.3, W + 0.3, -0.3, D + 0.3], [SE], 'roof', 'ceiling', { uv: 3 });
  }

  // ======================= B1：停車場、垃圾場、洗衣房、鍋爐室 =======================
  floorB1() {
    const f = 0, k = this.kit, B = this.ctx.B, X = this.X, r = rng(808);
    this.exterior(f, [{ a: 36, w: 3.2, sill: 0, h: 2.6, noFrame: true }], [], [], [], { mat: 'conc', lower: 'wallB' });
    this.kb(f, 'shutter', 34.3, 37.7, 0, 2.62, -0.2, -0.1, { solid: false, uv: 1.6, grime: false });
    this.kb(f, 'rustyK', 34.2, 37.8, 2.5, 2.75, -0.3, 0.02, { solid: false, uv: 1 });
    this.kb(f, 'rustyK', 34.3, 37.7, 0, 0.08, -0.22, -0.08, { solid: false, uv: 1 });
    this.solid(f, 36, -0.05, 3.4, 0.4, 2.8);
    this.info(f, 36, 1.2, 0.6, '車道鐵捲門鏽死了', 'shutterStuck');
    // 內牆（與醫院相同的骨架）
    k.wall(f, 'z', 18, 0, 8.5, { mat: 'conc', lower: 'wallB', openings: [{ a: 4.5, w: 2.6, h: 2.4 }] });
    k.wall(f, 'z', 18, 8.5, 11.5, { mat: 'conc', lower: 'wallB', openings: [{ a: 10, w: 1 }] });
    k.wall(f, 'z', 18, 11.5, D, { mat: 'conc', lower: 'wallB' });
    k.wall(f, 'x', 8.5, 0, 18, { mat: 'conc', lower: 'wallB', openings: [{ a: 3, w: 1 }, { a: 12, w: 1 }] });
    k.wall(f, 'x', 11.5, 6, 18, { mat: 'tile', openings: [{ a: 12, w: 1.6, h: 2.3 }] });
    k.wall(f, 'x', 11.5, 0, 6, { mat: 'conc', lower: 'wallB', openings: [{ a: 3, w: 3.4, h: 2.6 }] });
    k.wall(f, 'z', 6, 0, 8.5, { mat: 'conc', lower: 'wallB' });
    k.wall(f, 'z', 6, 11.5, D, { mat: 'conc', lower: 'wallB' });
    k.wall(f, 'z', 42, 0, 8.5, { mat: 'conc', lower: 'wallB' });
    k.wall(f, 'x', 8.5, 42, W, { mat: 'conc', lower: 'wallB', openings: [{ a: 45, w: 1 }] });
    k.wall(f, 'z', 42, 14.5, D, { mat: 'conc', lower: 'wallB' });
    this.stairs(f, 'E', 'open', { lamp: 'flicker', junk: 'bags', hand: true });
    this.stairs(f, 'W', 'open', { lamp: 'on', junk: 'mattress', graffiti: true });
    this.exitSign(f, 42.15, 2.5, 11.5, Math.PI / 2);
    this.exitSign(f, 3, 2.75, 11.65, 0);
    this.wallText(f, 'B1', 47.82, 2.6, 12.0, -Math.PI / 2, 0.45);
    this.wallText(f, 'B1', 0.18, 2.6, 12.9, Math.PI / 2, 0.45);
    this.add(f, Q.elevatorDoors(X, B, 0.35), 47.83, 0, 10.6, -Math.PI / 2, false); this.solid(f, 47.8, 10.6, 0.2, 1.5, 2.3);

    // ---- 停車場 x∈[18,42]：蓋布的舊車、送酒的木桶、被丟下的行李車 ----
    k.overlay(f, 'conc', 42.05, 47.95, 8.55, 14.45);
    for (const x of [24, 30, 36]) for (const z of [6.5, 13.5]) {
      this.kb(f, 'conc', x - 0.32, x + 0.32, 0, CEIL, z - 0.32, z + 0.32, { uv: 2 });
      this.add(f, new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.9, 0.66), X.hazard), x, 0.45, z, 0, false);
      if (r() < 0.6) this.decalWall(DECAL.leak, f, 'x', z - 0.33, -1, x, 2.2, 0.6, 1.4);
    }
    for (let x = 18.5; x <= 41.6; x += 2.6) { this.kb(f, 'lineW', x - 0.05, x + 0.05, 0, 0.008, 0.3, 5.2, { solid: false, grime: false, uv: 2 }); this.kb(f, 'lineW', x - 0.05, x + 0.05, 0, 0.008, 14.8, 19.7, { solid: false, grime: false, uv: 2 }); }
    this.kb(f, 'lineW', 18.5, 41.6, 0, 0.008, 9.95, 10.05, { solid: false, grime: false, uv: 2 });
    for (const [x, z, a] of [[19.8, 2.7, 0.04], [25.0, 2.7, -0.05], [33.8, 2.8, 0.08], [30.2, 17.2, Math.PI - 0.1], [38.0, 17.3, Math.PI]]) this.prop('covered_car', f, x, z, a);
    for (const [x, z] of [[27.6, 2.6], [36.4, 2.6], [40.2, 2.8], [19.8, 17.2], [27.6, 17.4], [35.4, 17.4]]) this.decalFloor(DECAL.stain, f, x, z, 1.4, 2.4, r() * 0.4);
    // 酒窖的貨：木桶與酒箱堆在空車位
    for (let i = 0; i < 5; i++) this.prop('wine_barrel_01', f, 20.0 + (i % 3) * 0.8, 15.6 + Math.floor(i / 3) * 0.85, r() * 6);
    this.prop('wine_barrel_01', f, 23.2, 16.2, 0.4, { tilt: [Math.PI / 2, 0], y: 0.37, collide: false }); this.solid(f, 23.2, 16.2, 0.9, 0.8, 0.8);
    for (let i = 0; i < 4; i++) this.prop('wooden_crate_01', f, 21 + r() * 2.5, 18.6 + r() * 0.8, r() * 3);
    this.prop('wine_bottles_01', f, 21.4, 18.8, 0.3, { y: 0.34, collide: false });
    for (let i = 0; i < 6; i++) this.prop('old_tyre', f, 40.6 + (i % 2) * 0.3, 15.4 + Math.floor(i / 2) * 0.05, Math.PI / 2, { y: 0.3 + Math.floor(i / 2) * 0.18, tilt: [0, Math.PI / 2], collide: false });
    this.solid(f, 40.75, 15.4, 0.8, 0.8, 1.0);
    for (const [x, z] of [[41.4, 6.0], [41.4, 6.7], [40.8, 6.3]]) this.prop(r() < 0.5 ? 'Barrel_01' : 'Barrel_02', f, x, z, r() * 3);
    this.prop('concrete_road_barrier', f, 29, 9.2, 0.2); this.prop('concrete_road_barrier', f, 31.2, 10.9, -0.3);
    this.bellCart(f, 27, 11.0, 1.2, 3);
    this.prop('hand_truck', f, 38.6, 8.8, 0.6);
    for (let i = 0; i < 7; i++) this.prop('trashbag', f, 19 + r() * 3, 6.2 + r() * 1.4, r() * 6);
    for (let i = 0; i < 3; i++) this.prop('cardboard_box_01', f, 38 + r() * 3, 12 + r() * 1.2, r() * 3);
    this.papers(f, 19, 41, 5.5, 14.5, 20);
    this.anchors.waters.push({ floor: f, x0: 24.5, x1: 33, z0: 7.2, z1: 12.6 });
    this.decalFloor(DECAL.puddle, f, 38, 11, 3, 2, 0.4); this.decalFloor(DECAL.puddle, f, 21, 12.4, 2.5, 1.6, 1.4);
    this.add(f, Q.pipeRun(this.ctx.M, B, 24, 0.09, 3), 30, CEIL, 5.0, 0, false);
    this.add(f, Q.pipeRun(this.ctx.M, B, 24, 0.07, 2), 30, CEIL, 15.0, 0, false);
    for (const [x, z, lit] of [[21, 10, false], [27, 10, true], [33, 10, false], [39, 10, false], [24, 3.5, false], [36, 16.5, true]]) {
      this.prop('hanging_industrial_lamp', f, x, z, 0, { y: CEIL, collide: false, cull: false });
      if (lit) this.lightSpot(f, x, CEIL - 1.45, z, 0xffd49a, lit === true ? 2.2 : 1, x === 27 ? 'flicker' : 'on', 9);
    }
    this.prop('security_camera_01', f, 41.7, 0.4, -Math.PI * 0.75, { y: CEIL - 0.3, collide: false });
    this.decalWall(DECAL.graffiti, f, 'x', 19.85 + 0.15, -1, 30, 1.8, 2.0, 2.0);
    this.scatterRoomDecals(f, 18, 42, 0, D, 0.9, false);
    const fd = this.door('b1fire', { floor: f, axis: 'z', at: 18, a: 10, into: -1, locked: true, metal: true, glass: false });
    this.anchors.knockDoors.push(fd);

    // ---- 垃圾場 x∈[6,18]×z∈[0,8.5]：半落下的鐵捲門要蹲下鑽過 ----
    k.overlay(f, 'conc', 6.05, 17.95, 0.05, 8.45);
    this.kb(f, 'shutter', 17.94, 18.0, 0.92, 2.4, 3.2, 5.8, { solid: false, uv: 1.6, grime: false });
    this.kb(f, 'rustyK', 17.9, 18.02, 0.86, 0.94, 3.1, 5.9, { solid: false, uv: 1 });
    this.kb(f, 'rustyK', 17.85, 18.15, 2.4, 2.75, 3.0, 6.0, { solid: false, uv: 1 });
    this.solid(f, 18, 4.5, 0.3, 2.6, 2.4);
    const crawl = (dir) => () => this.ctx.crawl(dir < 0
      ? { points: [[19.3, 0, 4.5], [18.7, 0, 4.5], [17.9, 0, 4.5], [16.8, 0, 4.5]], heights: [1.55, 0.7, 0.62, 0.7, 1.55], yaw: Math.PI / 2, done: 'crawledB1' }
      : { points: [[16.9, 0, 4.5], [17.6, 0, 4.5], [18.5, 0, 4.5], [19.6, 0, 4.5]], heights: [1.55, 0.7, 0.62, 0.7, 1.55], yaw: -Math.PI / 2 });
    this.ctx.interact.add({ type: 'crawl', pos: new THREE.Vector3(18.25, 0.7, 4.5), floor: f, label: '蹲下鑽過鐵捲門', icon: 'crouch', size: 0.9, reach: 2.4, action: crawl(-1), cond: (p) => p.x > 18 });
    this.ctx.interact.add({ type: 'crawl', pos: new THREE.Vector3(17.75, 0.7, 4.5), floor: f, label: '蹲下鑽回停車場', icon: 'crouch', size: 0.9, reach: 2.4, action: crawl(1), cond: (p) => p.x < 18 });
    this.put(f, Q.dumpster(X, B, 1), 8.2, 1.1, 0, [1.95, 1.2, 1.3]);
    this.put(f, Q.dumpster(X, B, 2), 10.6, 1.1, 0.05, [1.95, 1.2, 1.3]);
    this.put(f, Q.compactor(X, B, this.ctx.M), 15.8, 1.0, 0, [2.2, 1.4, 1.9]);
    for (let i = 0; i < 4; i++) this.put(f, Q.wasteBin(X, B, i % 3 !== 2, r() < 0.4), 13.6 + i * 0.72, 7.85, Math.PI, [0.58, 0.7, 1.0]);
    for (let i = 0; i < 16; i++) this.prop('trashbag', f, 7 + r() * 9, 2.4 + r() * 1.4 + (i % 2) * 0.2, r() * 6, { collide: false });
    this.prop('GreenChair_01', f, 7.2, 6.4, 2.2, { tilt: [0.2, 0] }); // 丟掉的客房沙發
    this.prop('sofa_02', f, 9.4, 6.9, Math.PI + 0.3);
    this.prop('hand_truck', f, 16.9, 7.2, -0.8);
    for (let i = 0; i < 3; i++) this.prop('street_rat', f, 9 + r() * 6, 3 + r() * 3, r() * 6, { collide: false });
    this.prop('plastic_crate_01', f, 13.2, 3.2, 1.2);
    this.decalFloor(DECAL.puddle, f, 12, 4.5, 3, 2.4, 0.5);
    this.fluo(f, 12, 4.2, 0, true, false);
    this.lightSpot(f, 12, CEIL - 0.3, 4.2, 0xd8f0ff, 2.6, 'flicker', 8);
    this.scatterRoomDecals(f, 6, 18, 0, 8.5, 1.3, false);
    this.papers(f, 7, 17, 2, 7, 12);

    // ---- 服務走廊 x∈[0,18]×z∈[8.5,11.5] ----
    k.overlay(f, 'conc', 0.05, 17.95, 8.55, 11.45);
    this.door('b1garbage', { floor: f, axis: 'x', at: 8.5, a: 12, into: -1, metal: true, glass: false });
    this.add(f, Q.pipeRun(this.ctx.M, B, 18, 0.06, 3), 9, CEIL, 10, 0, false);
    this.fluo(f, 4, 10, Math.PI / 2, false, true, 30); this.fluo(f, 10, 10, Math.PI / 2, true, false); this.fluo(f, 16, 10, Math.PI / 2, false, false);
    this.lightSpot(f, 4, CEIL - 0.3, 10, 0xd8f0ff, 1.2, 'on', 6);
    this.put(f, Q.linenCart(X, B, 4), 15.6, 9.3, 1.1, [0.9, 0.6, 1.1]);
    this.prop('WetFloorSign_01', f, 9, 11.0, 0.6);
    this.scatterRoomDecals(f, 0, 18, 8.5, 11.5, 1.2, false);
    this.decalFloor(DECAL.footprints, f, 8, 10, 0.9, 2.2, Math.PI / 2);
    this.papers(f, 1, 17, 8.8, 11.2, 8);
    this.hydrant(f, 7.5, 8.62, 0);

    // ---- 洗衣房 x∈[6,18]×z∈[11.5,20]：一排洗衣機、烘衣機，晾在繩上的床單 ----
    k.overlay(f, 'hOldTile', 6.1, 17.9, 11.6, 19.9, { uv: 1.4 });
    this.clad(f, 'tile', 'x', D - 0.03, 6.1, 17.9, 1.6); this.clad(f, 'tile', 'z', 6.09, 11.6, 19.9, 1.6); this.clad(f, 'tile', 'z', 17.91, 11.6, 19.9, 1.6);
    const ld = this.door('laundry', { floor: f, axis: 'x', at: 11.5, a: 12, w: 1.4, into: 1, metal: true, glass: true });
    this.anchors.dissolveDoors.push(ld);
    for (let i = 0; i < 7; i++) this.washer(f, 7.0 + i * 0.72, 19.55, Math.PI, 0, i === 3 ? 1.6 : 0);
    for (let i = 0; i < 4; i++) { this.washer(f, 17.55, 13.0 + i * 0.72, -Math.PI / 2, 0, 0); this.washer(f, 17.55, 13.0 + i * 0.72, -Math.PI / 2, 0.86, i === 1 ? 1.9 : 0); }
    // 摺衣台＋成堆的床單
    this.kb(f, 'steelShelf', 9.0, 13.2, 0, 0.86, 15.2, 16.0, { uv: 1 });
    for (let i = 0; i < 4; i++) { const pile = Q.mattress(X, 40 + i); pile.scale.set(0.55, 0.6, 0.35); this.add(f, pile, 9.6 + i * 1.0, 0.86, 15.6, r() * 0.4); }
    this.note(f, 12.6, 0.87, 15.45, 'n8', 0.3);
    // 晾衣繩上的床單（垂到快碰地）
    const sheetMat = this.hm.cloth;
    for (const [z, n] of [[13.2, 4], [17.6, 3]]) {
      const rope = this.mesh(new THREE.CylinderGeometry(0.006, 0.006, 10, 6).rotateZ(Math.PI / 2), this.ctx.B.chrome); this.add(f, rope, 11.8, 2.45, z, 0, false);
      for (let i = 0; i < n; i++) {
        const g = new THREE.PlaneGeometry(1.5, 1.9, 8, 8), p = g.attributes.position;
        for (let j = 0; j < p.count; j++) p.setZ(j, Math.sin(p.getX(j) * 4 + i) * 0.06 + (p.getY(j) < -0.6 ? Math.sin(p.getX(j) * 7) * 0.05 : 0));
        g.computeVertexNormals(); g.translate(0, -0.95, 0);
        const sh = this.mesh(g, sheetMat); sh.material.side = THREE.DoubleSide;
        this.add(f, sh, 7.6 + i * 2.4 + (z > 15 ? 1 : 0), 2.45, z, 0, false);
      }
    }
    this.put(f, Q.linenCart(X, B, 7), 8.0, 13.2, 0.2, [0.9, 0.6, 1.1]);
    this.put(f, Q.linenCart(X, B, 8), 15.5, 17.0, 1.2, [0.9, 0.6, 1.1]);
    this.prop('wicker_basket_01', f, 7.2, 17.9, 0.4, { scale: 1.6 });
    this.prop('metal_office_desk', f, 7.2, 12.6, Math.PI / 2, { scale: 0.8 });
    this.decalFloor(DECAL.puddle, f, 12, 18.6, 3.2, 1.2, 0.1);
    this.fluo(f, 12, 15.5, 0, false, true, 26);
    this.lightSpot(f, 12, CEIL - 0.2, 15.5, 0xd8f0ff, 1.6, 'flicker', 7);
    this.anchors.ghostSpots.push({ floor: f, pos: new THREE.Vector3(12.4, f * FH + 0.3, 17.6), trigger: (p) => p.z > 11.6 && p.x > 6 && p.x < 18 && p.z < 13.5, yaw: Math.PI });
    this.scatterRoomDecals(f, 6, 18, 11.5, D, 0.7, false);

    // ---- 鍋爐室、電氣室 ----
    k.overlay(f, 'conc', 0.05, 5.95, 0.05, 8.45);
    this.door('boiler', { floor: f, axis: 'x', at: 8.5, a: 3, into: -1, metal: true, glass: false });
    this.put(f, Q.boiler(X, B, this.ctx.M), 3.2, 3.4, 0, [3.3, 1.6, 2.2]);
    this.prop('portable_generator', f, 1.0, 7.4, 0.4);
    this.prop('power_box_01', f, 5.9, 6.2, -Math.PI / 2, { y: 1.4, collide: false });
    this.prop('utility_box_01', f, 5.6, 1.2, -Math.PI / 2);
    for (let i = 0; i < 3; i++) this.prop('propane_tank', f, 0.5 + i * 0.4, 0.5, 0);
    this.prop('metal_tool_chest', f, 5.4, 7.6, Math.PI);
    this.lightSpot(f, 3, CEIL - 0.3, 6.5, 0xff8a40, 1.2, 'monitor', 5);
    this.scatterRoomDecals(f, 0, 6, 0, 8.5, 1.3, false);
    this.door('b1elec', { floor: f, axis: 'x', at: 8.5, a: 45, into: -1, metal: true, glass: false, locked: true });
    k.overlay(f, 'conc', 0.05, 5.95, 11.55, 14.45);
    this.prop('cardboard_box_01', f, 5.4, 12.2, 0.4);
  }

  // ======================= 1F：大廳、櫃台、咖啡廳、行李房、酒吧 =======================
  floor1() {
    const f = 1, k = this.kit, B = this.ctx.B, X = this.X, y0 = FH, r = rng(101);
    this.exterior(f, [{ a: 17.5, w: 3, sill: 0, h: 2.6 }, 5, 10, 25, 29, 36, 44], [10, 20, 26, 32, 38], [{ a: 6, w: 1.6, sill: 0.9, h: 2.3, noFrame: true }], [6], { mat: 'hJacq', lower: 'hWain' });
    // 旋轉門被木板封死（從縫隙透進月光）
    for (let i = 0; i < 9; i++) { const pl = P.plank(this.ctx.kM, 3.3, 0.2, 0.04); pl.rotation.z = (this.r() - 0.5) * 0.18; this.add(f, pl, 17.5, 0.25 + i * 0.29 + this.r() * 0.05, 0.08, 0, false); }
    this.solid(f, 17.5, -0.1, 3.2, 0.4, 2.8);
    { // 旋轉門：黃銅圓筒＋四片門扇
      const g = new THREE.Group(), br = this.hm.brass;
      for (const y of [0.05, 2.45]) { const ring = this.mesh(new THREE.TorusGeometry(1.05, 0.04, 8, 40, Math.PI), br); ring.rotation.x = Math.PI / 2; ring.position.y = y; g.add(ring); }
      const post = this.mesh(new THREE.CylinderGeometry(0.05, 0.05, 2.4, 10), br); post.position.y = 1.25; g.add(post);
      for (let i = 0; i < 4; i++) { const leaf = this.mesh(new THREE.BoxGeometry(0.98, 2.2, 0.04), this.hm.glassDark); leaf.position.set(Math.cos(i * Math.PI / 2 + 0.4) * 0.5, 1.2, Math.sin(i * Math.PI / 2 + 0.4) * 0.5); leaf.rotation.y = -(i * Math.PI / 2 + 0.4); g.add(leaf); }
      this.add(f, g, 17.5, 0, 0.25, 0, false); this.solid(f, 17.5, 0.8, 2.2, 1.1, 2.5);
    }
    this.moonShaft(f, 17.5, 0.2, 1, 3.0);
    [5, 10, 25, 29].forEach((a, i) => {
      for (let j = 0; j < 4 + (i % 2); j++) { const pl = P.plank(this.ctx.kM, 1.9); pl.rotation.z = (this.r() - 0.5) * 0.3; this.add(f, pl, a, 1.05 + j * 0.3, 0.2, 0, false); }
      this.moonShaft(f, a, 0.2, 1, 1.4);
    });
    // 內牆
    k.wall(f, 'x', 12, 0, 42, { mat: 'hJacq', lower: 'hWain', openings: [{ a: 15.5, w: 2.6, h: 2.4 }] });
    k.wall(f, 'x', 12, 42, W, { mat: 'hJacq', lower: 'hWain' });
    k.wall(f, 'z', 32, 0, 12, { mat: 'hJacq', lower: 'hWain', openings: [{ a: 6, w: 1 }] });
    k.wall(f, 'x', 15, 6, 42, { mat: 'wallC', lower: 'hWain', openings: [{ a: 10, w: 1 }, { a: 22, w: 3.2, h: 2.5 }, { a: 34, w: 3.2, h: 2.5 }] });
    k.wall(f, 'z', 14, 15, D, { mat: 'wallC', lower: 'hWain' });
    k.wall(f, 'z', 6, 15, D, { mat: 'wallC', lower: 'hWain' });
    k.wall(f, 'z', 6, 12, 15, { mat: 'wallC', lower: 'hWain', openings: [{ a: 13.4, w: 1 }] });
    k.wall(f, 'z', 42, 15, D, { mat: 'wallC' });
    k.overlay(f, 'hOldTile', 6, 42, 12, 15, { uv: 1.4 });
    k.overlay(f, 'hWoodFloor', 14, 42, 15, D, { uv: 2.2 });
    k.overlay(f, 'hWoodFloor', 6, 14, 15, D, { uv: 2.2 });
    k.overlay(f, 'floorConc', 42.05, W - 0.05, 12.05, 14.45);
    k.overlay(f, 'floorConc', 0.05, 5.95, 12.05, 14.45);
    this.stairs(f, 'E', 'blocked', { lamp: 'off', hand: true });
    this.stairs(f, 'W', 'open', { lamp: 'flicker', junk: 'mattress' });
    const wd = this.door('w1chain', { floor: f, axis: 'z', at: 6, a: 13.4, into: -1, locked: true, metal: true, glass: false });
    for (const s of [-1, 1]) { const ch = new THREE.Mesh(new THREE.TorusGeometry(0.035, 0.008, 6, 10), this.ctx.M.rusty); for (let i = 0; i < 7; i++) { const c = ch.clone(); c.rotation.set(i % 2 ? Math.PI / 2 : 0, 0, 0.6); this.add(f, c, 6 + s * 0.06, 1.0 + i * 0.05, 13.75 - i * 0.04, Math.PI / 2, false); } }
    void wd;
    this.exitSign(f, 42.15, 2.5, 13.2, Math.PI / 2);
    this.wallText(f, '1F', 47.82, 2.6, 12.6, -Math.PI / 2, 0.45);

    // ---- 大廳 x∈[0,32]×z∈[0,12]：大理石地板、四根大理石柱、三盞水晶燈 ----
    for (const [x, z] of [[7.5, 3.2], [7.5, 8.2], [27.5, 3.2], [24.5, 8.6]]) {
      this.kb(f, 'hMarble', x - 0.35, x + 0.35, 0, CEIL, z - 0.35, z + 0.35, { uv: 1.4 });
      this.kb(f, 'hWain', x - 0.42, x + 0.42, 0, 0.18, z - 0.42, z + 0.42, { solid: false, uv: 1 });
    }
    this.chandelier(f, 13, 5.5, 3, 1.5, 'flicker');
    this.chandelier(f, 21, 5.5, 3, 1.5, false);
    // 第三盞掉下來砸在地上（瓦礫堆上）
    const rb = P.rubble(this.ctx.kM, 24, 4, 3.5, 1.1, 5); this.add(f, rb, 26.5, 0, 7);
    this.solid(f, 26.5, 7, 3.0, 2.6, 1.2);
    this.prop('Chandelier_03', f, 26.2, 6.6, 0.4, { y: 1.75, scale: 1.4, tilt: [0.5, 0.3], collide: false });
    this.add(f, P.hangingWires(B, 5, 2.0, 8), 26, CEIL, 7);
    this.ceilingDebris(f, 22, 31, 4, 11, 7);
    // 大廳沙發區（西側）
    this.prop('sofa_03', f, 3.0, 1.2, 0); this.prop('sofa_03', f, 3.0, 6.0, Math.PI);
    this.prop('gothic_coffee_table', f, 3.0, 3.6, 0.1);
    this.prop('GreenChair_01', f, 5.2, 3.5, -Math.PI / 2 + 0.3); this.prop('Ottoman_01', f, 1.0, 3.6, 0.2);
    this.prop('tea_set_01', f, 3.0, 3.6, 0.6, { y: 0.56, scale: 0.7, collide: false });
    this.prop('sofa_02', f, 10.8, 1.0, 0.1, { tilt: [0, 0.1] }); this.prop('coffee_table_round_01', f, 10.8, 2.6, 0);
    this.prop('Rockingchair_01', f, 12.6, 3.0, -2.0);
    this.prop('vintage_grandfather_clock_01', f, 0.4, 9.6, Math.PI / 2);
    this.prop('vintage_grandfather_clock_01', f, 31.6, 2.0, -Math.PI / 2, { tilt: [0.25, 0], collide: true }); // 斜靠牆
    this.prop('ClassicConsole_01', f, 31.6, 9.0, -Math.PI / 2); this.prop('ceramic_vase_02', f, 31.6, 9.0, 0, { y: 0.95, scale: 1.4, collide: false });
    this.prop('fancy_picture_frame_02', f, 31.97, 9.0, -Math.PI / 2, { y: 1.9, scale: 2.2, collide: false });
    this.prop('korean_public_payphone_01', f, 31.8, 5.2, -Math.PI / 2, { y: 1.1, collide: false });
    this.bellCart(f, 22.0, 2.2, 0.5, 1);
    for (let i = 0; i < 3; i++) this.prop('vintage_suitcase', f, 14.5 + r() * 3, 2.0 + r() * 2, r() * 6, { scale: 0.6, collide: false, ...(r() < 0.5 ? { tilt: [0, 1.5], y: 0.07 } : {}) });
    this.prop('korean_fire_extinguisher_01', f, 31.75, 11.4, -Math.PI / 2, { collide: false });
    this.xi(f, 17.5, 2.75, 11.88, Math.PI, 1.2, 0.55); // 櫃台後牆：褪色的喜字（婚宴當晚貼的）

    // ---- 接待櫃台（大理石檯面、木頭立面）＋半落下的鐵捲門：要蹲下鑽過 ----
    this.kb(f, 'hWain', 9, 14.1, 0, 1.05, 10.3, 10.9, { uv: 1.5 });
    this.kb(f, 'hWain', 16.9, 22, 0, 1.05, 10.3, 10.9, { uv: 1.5 });
    this.kb(f, 'hMarble', 8.9, 14.2, 1.05, 1.12, 10.2, 11.0, { solid: false, uv: 1 });
    this.kb(f, 'hMarble', 16.8, 22.1, 1.05, 1.12, 10.2, 11.0, { solid: false, uv: 1 });
    this.kb(f, 'shutter', 14.2, 16.8, 0.92, 2.4, 11.93, 11.99, { solid: false, uv: 1.6, grime: false });
    this.kb(f, 'rustyK', 14.1, 16.9, 0.86, 0.94, 11.9, 12.02, { solid: false, uv: 1 });
    this.kb(f, 'rustyK', 14.0, 17.0, 2.4, 2.75, 11.85, 12.15, { solid: false, uv: 1 });
    this.solid(f, 15.5, 12, 2.6, 0.3, 2.4);
    const cnt = P.rubble(this.ctx.kM, 10, 1.6, 0.8, 0.5, 21); this.add(f, cnt, 15.5, 0, 10.6);
    this.solid(f, 14.6, 10.6, 0.7, 0.5, 0.5); this.solid(f, 16.6, 10.6, 0.5, 0.5, 0.5);
    const crawl = (dir) => () => this.ctx.crawl(dir > 0
      ? { points: [[15.5, y0, 11.0], [15.5, y0, 11.6], [15.5, y0, 12.5], [15.5, y0, 13.3]], heights: [1.55, 0.7, 0.62, 0.7, 1.55], yaw: Math.PI, done: 'crawled' }
      : { points: [[15.5, y0, 13.1], [15.5, y0, 12.5], [15.5, y0, 11.6], [15.5, y0, 10.0]], heights: [1.55, 0.7, 0.62, 0.7, 1.55], yaw: 0 });
    this.ctx.interact.add({ type: 'crawl', pos: new THREE.Vector3(15.5, y0 + 0.7, 11.75), floor: f, label: '蹲下鑽過鐵捲門', icon: 'crouch', size: 0.9, reach: 2.4, action: crawl(1), side: -1, cond: (p) => p.z < 12 });
    this.ctx.interact.add({ type: 'crawl', pos: new THREE.Vector3(15.5, y0 + 0.7, 12.25), floor: f, label: '蹲下鑽回大廳', icon: 'crouch', size: 0.9, reach: 2.4, action: crawl(-1), cond: (p) => p.z > 12 });
    const ph = P.rotaryPhone(B, true); this.add(f, ph, 20.5, 1.12, 10.6, Math.PI);
    this.anchors.phones.push({ floor: f, obj: ph, pos: new THREE.Vector3(20.5, y0 + 1.2, 10.6) });
    this.note(f, 11.0, 1.12, 10.6, 'n1');
    this.prop('binder_notebook', f, 12.5, 10.6, 0.3, { y: 1.12, collide: false });
    this.prop('mantel_clock_01', f, 18.4, 10.55, Math.PI, { y: 1.12, collide: false });
    // 櫃台後：鑰匙架（一格一把，606 那格是空的）、信件格
    { const board = this.mesh(new THREE.BoxGeometry(3.2, 1.2, 0.06), this.hm.wood); this.add(f, board, 20.0, 1.9, 11.9, 0, false);
      const hook = new THREE.BoxGeometry(0.012, 0.05, 0.05), keyG = new THREE.BoxGeometry(0.03, 0.09, 0.01), tagG = new THREE.BoxGeometry(0.05, 0.07, 0.006);
      for (let row = 0; row < 6; row++) for (let col = 0; col < 14; col++) {
        const x = 18.55 + col * 0.21, y = 2.35 - row * 0.18;
        const hk = this.mesh(hook, this.hm.brass, false); this.add(f, hk, x, y, 11.84, 0, false);
        if (row === 5 && col === 5) continue; // 606
        if (r() < 0.75) { const kk = this.mesh(keyG, this.hm.brass, false); this.add(f, kk, x, y - 0.06, 11.84, 0, false); const tg = this.mesh(tagG, this.hm.red, false); this.add(f, tg, x, y - 0.13, 11.84, 0, false); }
      } }
    this.prop('drawer_cabinet', f, 10.2, 11.6, Math.PI);
    this.prop('painted_wooden_chair_01', f, 12.8, 11.4, 2.6);
    this.prop('wall_clock', f, 15.5, 11.84, Math.PI, { y: 2.85, collide: false });
    for (const [x, z] of [[4, 4], [4, 9], [13, 9]]) this.lightSpot(f, x, CEIL - 0.6, z, 0xffcf96, 0.7, 'off', 6);
    this.papers(f, 1, 31, 1, 11, 26);
    this.scatterRoomDecals(f, 0, 32, 0, 12, 1.0);
    // 從內側堵住正門的家具、拖行痕、塗字
    this.prop('GothicCommode_01', f, 16.0, 0.6, 0.12);
    this.prop('painted_wooden_chair_01', f, 19.2, 0.9, 2.8, { tilt: [1.45, 0], y: 0.22, collide: false });
    this.decalWall(DECAL.hand, f, 'x', 0, 1, 15.3, 1.45, 0.5, 0.5, 0.3);
    this.decalWall(DECAL.scratch, f, 'x', 0, 1, 19.9, 0.9, 0.9, 1.0);
    this.scrawl(f, '她沒有逃婚', 22.9, 1.75, 0.03, 0, 2.4);
    this.scrawl(f, '別上六樓', 29.4, 2.05, 11.83, Math.PI, 1.9);
    this.decalWall(DECAL.posterC, f, 'z', 32, -1, 6.9, 1.55, 0.5, 0.7);
    this.decalFloor(DECAL.footprints, f, 12.0, 7.0, 0.9, 1.6, 0.9);
    this.ceilingDebris(f, 2, 12, 1, 9, 4);

    // ---- 員工走道 z∈[12,15]：客房服務推車、布草車、積水 ----
    this.anchors.waters.push({ floor: f, x0: 7, x1: 41.5, z0: 12.1, z1: 14.9 });
    for (let x = 9; x < 42; x += 6) this.fluo(f, x, 13.5, 0, this.r() < 0.5, false);
    this.lightSpot(f, 21, CEIL - 0.3, 13.5, 0xd8ecff, 1.4, 'flicker', 7);
    this.scatterRoomDecals(f, 6, 42, 12, 15, 1.0);
    this.prop('CoffeeCart_01', f, 30, 14.2, Math.PI / 2);
    this.put(f, Q.linenCart(X, B, 3), 25.5, 14.3, 0.15, [0.9, 0.6, 1.1]);
    const dropV = this.prop('ceramic_vase_02', f, 12.5, 14.6, 0, { y: 0.95, collide: false });
    this.prop('ClassicConsole_01', f, 12.5, 14.65, Math.PI, { scale: 0.9 });
    if (dropV) this.anchors.drops.push({ floor: f, obj: dropV, pos: new THREE.Vector3(12.5, y0 + 0.95, 14.6), trigger: new THREE.Vector3(16, y0, 13.5), kind: 'tray' });
    this.bellCart(f, 37.5, 14.0, Math.PI / 2, 5);
    this.papers(f, 7, 41, 12.2, 14.8, 12);

    // ---- 行李房 x∈[6,14]×z∈[15,20] ----
    this.door('luggage', { floor: f, axis: 'x', at: 15, a: 10, into: 1 });
    for (let i = 0; i < 6; i++) { this.prop('worn_metal_rack', f, 7 + i * 1.1, 19.55, Math.PI); for (const y of [0.05, 0.75, 1.42]) if (r() < 0.7) this.prop('vintage_suitcase', f, 7 + i * 1.1, 19.5, Math.PI + (r() - 0.5) * 0.2, { y, scale: 0.55, collide: false }); }
    this.prop('worn_metal_rack', f, 6.45, 17.5, Math.PI / 2); this.prop('worn_metal_rack', f, 13.55, 17.2, -Math.PI / 2);
    // 寄存的白色禮服箱（n2）
    { const boxG = this.mesh(new THREE.BoxGeometry(1.0, 0.16, 0.5), this.hm.enamel); this.add(f, boxG, 9.6, 0.08, 17.0, 0.3);
      const lid = this.mesh(new THREE.BoxGeometry(1.02, 0.04, 0.52), this.hm.enamel); lid.rotation.z = 0.9; this.add(f, lid, 10.25, 0.38, 17.15, 0.3);
      this.solid(f, 9.6, 17.0, 1.0, 0.6, 0.2); }
    this.prop('wooden_crate_01', f, 12.5, 16.2, 0.9); this.prop('cardboard_box_01', f, 12.6, 16.25, 0.4, { y: 0.34 });
    this.prop('metal_office_desk', f, 7.2, 15.9, Math.PI / 2, { scale: 0.8 });
    this.note(f, 7.3, 0.64, 16.1, 'n2', 0.4);
    this.papers(f, 6.5, 13.5, 15.5, 18.5, 10);
    this.scatterRoomDecals(f, 6, 14, 15, D, 1.0, false);

    // ---- 金悅咖啡廳 x∈[14,42]×z∈[15,20]：高腳桌、絨布卡座、咖啡吧台 ----
    for (let i = 0; i < 5; i++) {
      const x = 16.5 + i * 4.6;
      if (i !== 2) { this.prop('round_wooden_table_01', f, x, 17.6, r() * 6); for (let k2 = 0; k2 < 3; k2++) { const a = k2 * 2.1 + r(); this.prop('bar_chair_round_01', f, x + Math.cos(a) * 0.95, 17.6 + Math.sin(a) * 0.95, r() * 6, r() < 0.2 ? { tilt: [1.4, 0], y: 0.24, collide: false } : {}); } }
      this.prop('sofa_02', f, x, 19.45, Math.PI);
      if (r() < 0.5) this.prop('brass_goblets', f, x, 17.6, r() * 6, { y: 1.0, collide: false });
    }
    this.kb(f, 'hWain', 37.6, 41.8, 0, 1.05, 15.6, 16.3, { uv: 1.5 }); this.kb(f, 'hMarble', 37.5, 41.9, 1.05, 1.1, 15.5, 16.4, { solid: false, uv: 1 });
    this.prop('CoffeeCart_01', f, 40.2, 18.8, Math.PI);
    this.prop('wine_bottles_01', f, 38.0, 15.95, 0, { y: 1.1, collide: false });
    this.prop('tea_set_01', f, 40.4, 15.95, 0.3, { y: 1.1, scale: 0.6, collide: false });
    this.chandelier(f, 22, 17.5, 2, 1.0, false); this.chandelier(f, 34, 17.5, 2, 1.0, 'flicker');
    this.xi(f, 28, 1.9, 19.85, Math.PI, 0.9, 0.6);
    this.decalWall(DECAL.posterC, f, 'x', D, -1, 31.5, 1.6, 0.55, 0.75);
    this.scatterRoomDecals(f, 14, 42, 15, D, 0.9, false);
    this.decalWall(DECAL.hand, f, 'z', 42, -1, 17, 1.5, 0.9, 0.9);
    this.papers(f, 15, 41, 15.5, 19.5, 12);

    // ---- 酒吧 x∈[32,48]×z∈[0,12]（鎖著：門後有人敲門） ----
    const bar = this.door('admin', { floor: f, axis: 'z', at: 32, a: 6, into: 1, locked: true });
    this.anchors.knockDoors.push(bar);
    k.overlay(f, 'hParquet', 32.1, 47.9, 0.1, 11.9, { uv: 2.5 });
    this.kb(f, 'hWain', 40.0, 40.8, 0, 1.1, 2.0, 10.0, { uv: 1.5 }); this.kb(f, 'hMarble', 39.9, 40.9, 1.1, 1.16, 1.9, 10.1, { solid: false, uv: 1 });
    for (let i = 0; i < 6; i++) this.prop('bar_chair_round_01', f, 39.4, 2.6 + i * 1.2, r() * 6);
    for (let i = 0; i < 3; i++) { this.prop('painted_wooden_shelves', f, 47.6, 2.5 + i * 2.5, -Math.PI / 2); this.prop('wine_bottles_01', f, 47.5, 2.3 + i * 2.5, -Math.PI / 2, { y: 0.75, collide: false }); }
    for (let i = 0; i < 3; i++) this.prop('wine_barrel_01', f, 46.9, 9.8 + (i % 2) * 0.9, r() * 6);
    this.prop('sofa_03', f, 35.5, 0.7, 0); this.prop('coffee_table_round_01', f, 35.5, 2.4, 0);
    this.chandelier(f, 37, 6, 1, 1.0, false);
    this.scatterRoomDecals(f, 32, 48, 0, 12, 0.8, false);
  }

  // ======================= 2F：客房（婉清訂婚時住過的 212） =======================
  floor2() {
    const f = 2, B = this.ctx.B, X = this.X;
    const room = (x0, key, o = {}) => ({ x0, x1: x0 + 6, door: x0 + 3, floor: 'hCarpet', key, ...o });
    const S = [room(0, 'r2s0', { floor: 'floorConc', metal: true }), room(6, 'r202'), room(12, 'r204'), room(18, 'r206'), room(24, 'r208'), room(30, 'r210'), room(36, 'r212')];
    const N = [room(6, 'r201'), room(12, 'r203'), room(18, 'r205'), room(24, 'r207', { locked: true }), room(30, 'r209'), room(36, 'r211')];
    this.skeleton(f, { wall: 'hJacq', lower: 'hWain', south: S, north: N, balcony: [33], links: [{ x: 24, side: 'S', a: 4.5, noDoor: true }], hydrant: 13.5 });
    this.stairs(f, 'E', 'open', { lamp: 'flicker', junk: 'bags', hand: true });
    this.stairs(f, 'W', 'blocked', { lamp: 'off' });
    this.hotelCorridor(f, { lit: [9, 33], flick: 33, cart: [17.4, 11.0] });
    this.blockade(f, 24.2, 2);
    this.anchors.ghostSpots.push({ floor: f, pos: new THREE.Vector3(1.6, f * FH + 0.3, 10), trigger: (p) => p.x < 20 && p.x > 9 && p.z > 8.5 && p.z < 11.5, yaw: Math.PI / 2 });
    this.decalFloor(DECAL.footprints, f, 6, 10, 0.9, 2.2, Math.PI / 2);
    this.bellCart(f, 31.0, 11.0, 0.1, 9);
    this.decalWall(DECAL.scratch, f, 'x', 11.5, 1, 26, 1.0, 0.9, 1.0);
    // 南側
    this.storage(f, 0, 6, 0, 8.5, 1, { kind: 'linen' });
    this.note(f, 2.6, 0.02, 6.6, 'n4', 0.2);
    this.guestRoom(f, 6, 12, true, 1, { phoneAnchor: true });
    this.guestRoom(f, 12, 18, true, 2, { chaos: true, tvAnchor: true });
    this.guestRoom(f, 18, 24, true, 3, { flip: true, lit: 'flicker' });
    this.guestRoom(f, 24, 30, true, 4);
    this.guestRoom(f, 30, 36, true, 5, { flip: true });
    this.guestRoom(f, 36, 42, true, 6, { lit: 'on', painting: 'fancy_picture_frame_02' }); // 212：婉清的房間
    // 北側
    this.guestRoom(f, 6, 12, false, 7, { flip: true });
    this.guestRoom(f, 12, 18, false, 8, { tvAnchor: true });
    this.note(f, 13.4, 1.21, 16.8, 'n3', 0.2);
    this.guestRoom(f, 18, 24, false, 9, { chaos: true, flip: true, phoneAnchor: true });
    this.guestRoom(f, 24, 30, false, 10, { noPhone: true });
    this.guestRoom(f, 30, 36, false, 11, { flip: true });
    this.guestRoom(f, 36, 42, false, 12, { chaos: true });
    this.hotelBath(f);
    const d = this.doors;
    this.anchors.glassDoors.push(d.r202, d.r203); this.anchors.dissolveDoors.push(d.r210, d.r201); this.anchors.knockDoors.push(d.r207);
  }

  // ======================= 3F：金鳳廳宴會廳、新娘房、宴會廚房 =======================
  floor3() {
    const f = 3, B = this.ctx.B, X = this.X, r = rng(303);
    const S = [
      { x0: 0, x1: 6, door: 3, floor: 'floorConc', key: 'r3s0', metal: true },
      { x0: 6, x1: 14, door: 10, floor: 'hOldTile', key: 'kitchen3', metal: true },
      { x0: 14, x1: 30, door: 17, dw: 1.8, door2: 27, floor: 'hParquet', floorUv: 2.2, noPlate: true, key: 'ballroom' },
      { x0: 30, x1: 42, door: 36, floor: 'hCarpet', key: 'foyer3' },
    ];
    const N = [
      { x0: 6, x1: 14, door: 9, floor: 'floorConc', key: 'store3' },
      { x0: 14, x1: 24, door: 19, floor: 'hWoodFloor', key: 'bride' },
      { x0: 24, x1: 32, door: 28, floor: 'hOldTile', key: 'pantry3', metal: true },
      { x0: 32, x1: 42, door: 37, floor: 'floorConc', key: 'staff3' },
    ];
    this.skeleton(f, { wall: 'hJacqR', lower: 'hWain', south: S, north: N, hydrant: 5 });
    this.stairs(f, 'E', 'blocked', { lamp: 'flicker' });
    this.stairs(f, 'W', 'open', { lamp: 'flicker', junk: 'bags', graffiti: true });
    this.hotelCorridor(f, { lit: [27, 39], flick: 27 });
    this.blockade(f, 21, 3);
    this.anchors.ghostSpots.push({ floor: f, pos: new THREE.Vector3(40.5, f * FH + 0.3, 10), trigger: (p) => p.x > 30 && p.x < 38 && p.z > 8.5 && p.z < 11.5, yaw: -Math.PI / 2 });
    // ---- 金鳳廳 x∈[14,30]：舞台、主桌、圓桌、水晶燈、囍字 ----
    {
      this.kb(f, 'hParquet', 14.1, 17.4, 0, 0.42, 0.6, 6.6, { uv: 1.5 });
      this.kb(f, 'hWain', 17.38, 17.45, 0, 0.42, 0.6, 6.6, { solid: false, uv: 1 });
      for (let i = 0; i < 4; i++) this.drape(f, 14.25, 1.1 + i * 1.5, Math.PI / 2, 1.5, 2.6, i * 3);
      this.xi(f, 14.32, 2.15, 3.6, Math.PI / 2, 1.6, 0.75);
      this.prop('brass_candleholders', f, 15.6, 5.4, Math.PI / 2, { y: 0.42, scale: 1.2 });
      this.prop('standing_picture_frame_01', f, 16.6, 2.2, Math.PI / 2, { y: 0.42, scale: 2.5, collide: false });
      // 主桌（白桌巾，沿南牆）
      const ht = new THREE.Group(); const top = this.mesh(new THREE.BoxGeometry(6.0, 0.76, 0.95), this.hm.cloth); top.position.y = 0.38; ht.add(top);
      this.put(f, ht, 23.0, 1.25, 0, [6.0, 0.95, 0.76]);
      for (let i = 0; i < 8; i++) this.prop('painted_wooden_chair_01', f, 20.5 + i * 0.72, 0.42, 0 + (r() - 0.5) * 0.3, r() < 0.2 ? { tilt: [1.45, 0], y: 0.22, collide: false } : {});
      this.prop('brass_candleholders', f, 21.0, 1.25, 0, { y: 0.76, scale: 0.6, collide: false });
      this.prop('brass_goblets', f, 23.6, 1.3, 0.2, { y: 0.76, collide: false });
      this.prop('wine_bottles_01', f, 25.2, 1.2, 0.1, { y: 0.76, scale: 0.8, collide: false });
      this.note(f, 22.2, 0.76, 1.35, 'n6', 0.1);
      // 結婚蛋糕（塌了一邊）
      { const cake = new THREE.Group(), icing = new THREE.MeshStandardMaterial({ color: 0xcfc6b0, roughness: 0.85 });
        [[0.32, 0.22], [0.24, 0.2], [0.16, 0.18]].reduce((y, [rr, h], i) => { const c = this.mesh(new THREE.CylinderGeometry(rr, rr * 1.02, h, 24), icing); c.position.set(i * 0.02, y + h / 2, 0); c.rotation.z = i === 2 ? 0.12 : 0; cake.add(c); return y + h; }, 0);
        const st = this.mesh(new THREE.CylinderGeometry(0.4, 0.4, 0.75, 20), this.hm.cloth); st.position.y = -0.375; cake.add(st);
        this.add(f, cake, 27.6, 0.75, 1.6); this.solid(f, 27.6, 1.6, 0.85, 0.85, 1.4); }
      // 圓桌（一排，留出 z 6～8.5 的通道讓人從兩道門之間穿過）
      const lane = (cx, cz) => cz > 5.7 || cx < 17.6;
      [[19.4, 4.4], [23.0, 4.4], [26.6, 4.4]].forEach(([x, z], i) => this.banquetTable(f, x, z, i + 1, { lane, dirty: i === 1 }));
      // 一張桌子被掀翻
      this.prop('painted_wooden_chair_01', f, 28.8, 6.6, 1.3, { tilt: [1.45, 0], y: 0.22, collide: false });
      this.chandelier(f, 19.4, 4.4, 3, 1.5, false);
      this.chandelier(f, 26.6, 4.4, 3, 1.5, 'flicker');
      this.chandelier(f, 23.0, 1.6, 1, 1.6, false); // 主桌上方（任務：恢復供電後亮起）
      this.prop('Chandelier_03', f, 21.2, 6.3, 1.1, { y: 0.35, scale: 1.4, tilt: [1.2, 0.2], collide: false }); // 摔在地上的
      this.solid(f, 21.2, 6.3, 0.8, 0.8, 0.7);
      for (const x of [15.0, 29.2]) this.prop('ceramic_vase_02', f, x, 7.9, 0, { scale: 2.0 });
      for (let i = 0; i < 4; i++) this.prop('fancy_picture_frame_01', f, 19 + i * 3.2, 0.03, 0, { y: 2.3, scale: 1.3, collide: false });
      for (let i = 0; i < 6; i++) this.decalFloor(DECAL.stain, f, 18 + r() * 11, 1 + r() * 6, 1.2, 1.2, r() * 6);
      this.papers(f, 18, 29.5, 5.5, 8, 14);
      this.scatterRoomDecals(f, 14, 30, 0, 8.5, 0.7, true);
      this.anchors.ghostSpots.push({ floor: f, pos: new THREE.Vector3(23.0, f * FH + 0.3, 2.3), trigger: (p) => p.x > 17 && p.x < 20 && p.z < 8.4, yaw: 0 });
      this.lightSpot(f, 15.8, 2.4, 3.6, 0xff9a60, 0.8, 'flicker', 5);
    }
    // ---- 宴會廚房 x∈[6,14] ----
    this.kitchen(f, 6, 14, 0, 8.5, 31);
    this.prop('CoffeeCart_01', f, 11.5, 6.6, 0.3);
    for (let i = 0; i < 3; i++) this.prop('brass_goblets', f, 9 + i * 0.5, 0.35, r() * 6, { y: 0.95, collide: false });
    // ---- 宴會前廳／禮金台 x∈[30,42] ----
    this.prop('sofa_03', f, 36, 0.65, 0); this.prop('gothic_coffee_table', f, 36, 2.4, 0.1);
    this.prop('GreenChair_01', f, 33.4, 2.6, Math.PI / 2 + 0.3); this.prop('GreenChair_01', f, 38.7, 2.6, -Math.PI / 2 - 0.2);
    this.prop('dining_table', f, 34.2, 6.4, 0); this.prop('standing_picture_frame_01', f, 34.0, 6.4, 0, { y: 0.87, scale: 2.0, collide: false });
    this.prop('vintage_grandfather_clock_01', f, 41.6, 1.2, -Math.PI / 2);
    this.prop('fancy_picture_frame_02', f, 41.95, 4.5, -Math.PI / 2, { y: 1.8, scale: 2.0, collide: false });
    this.chandelier(f, 36, 4.5, 2, 1.0, false);
    this.scatterRoomDecals(f, 30, 42, 0, 8.5, 0.8, true);
    this.papers(f, 31, 41, 1, 7.5, 10);
    // ---- 北側：宴會倉庫、新娘房、備餐室、員工室 ----
    this.storage(f, 6, 14, 11.5, D, 32, { kind: 'general' });
    for (let i = 0; i < 6; i++) this.prop('painted_wooden_chair_01', f, 7.2 + (i % 3) * 0.5, 13.0, 0, { y: Math.floor(i / 3) * 0.45, collide: i < 3 });
    // 新娘房：三面化妝鏡、衣架上的禮服、行李
    for (let i = 0; i < 3; i++) { const x = 15.6 + i * 2.6; this.prop('ClassicConsole_01', f, x, 19.6, Math.PI); this.prop('ornate_mirror_01', f, x, 19.96, Math.PI, { y: 1.75, scale: 1.5, collide: false }); this.prop('painted_wooden_chair_01', f, x, 18.9, Math.PI + (r() - 0.5) * 0.6); }
    this.prop('vintage_suitcase', f, 22.6, 13.0, 0.4, { scale: 0.7 });
    this.prop('sofa_02', f, 22.8, 15.6, -Math.PI / 2);
    { const rack = new THREE.Group(), br = this.hm.brass; const bar = this.mesh(new THREE.CylinderGeometry(0.015, 0.015, 1.6, 8).rotateZ(Math.PI / 2), br); bar.position.y = 1.75; rack.add(bar);
      for (const sx of [-0.78, 0.78]) { const leg = this.mesh(new THREE.CylinderGeometry(0.015, 0.015, 1.75, 8), br); leg.position.set(sx, 0.875, 0); rack.add(leg); }
      for (let i = 0; i < 3; i++) { const g = new THREE.CylinderGeometry(0.12, 0.38, 1.3, 16, 3, true), p = g.attributes.position; for (let j = 0; j < p.count; j++) p.setX(j, p.getX(j) * (1 + 0.05 * Math.sin(p.getY(j) * 9 + i))); g.computeVertexNormals();
        const dress = this.mesh(g, i === 1 ? this.hm.velvet : this.hm.cloth); dress.material.side = THREE.DoubleSide; dress.position.set(-0.5 + i * 0.5, 1.05, 0); rack.add(dress); }
      this.put(f, rack, 17.0, 13.4, 0, [1.7, 0.8, 1.8]); }
    this.xi(f, 14.12, 1.9, 16.6, Math.PI / 2, 0.8, 0.7);
    this.scatterRoomDecals(f, 14, 24, 11.5, D, 0.8, false);
    this.papers(f, 15, 23, 13, 18, 8);
    this.kitchen(f, 24, 32, 11.5, D, 33);
    this.storage(f, 32, 42, 11.5, D, 34, { kind: 'janitor' });
    this.hotelBath(f);
    const d = this.doors;
    this.anchors.glassDoors.push(d.foyer3, d.bride); this.anchors.dissolveDoors.push(d.store3); this.anchors.knockDoors.push(d.staff3);
  }

  // ======================= 4F：客房（綠色樓層）＋樓層服務間 =======================
  floor4() {
    const f = 4, B = this.ctx.B, r = rng(404);
    const room = (x0, key, o = {}) => ({ x0, x1: x0 + 6, door: x0 + 3, floor: 'hCarpetG', key, ...o });
    const S = [room(0, 'r4s0', { floor: 'floorConc', metal: true }), room(6, 'r402'), room(12, 'r404'), room(18, 'r406'), room(24, 'r408'), room(30, 'r410'), room(36, 'r412')];
    const N = [room(6, 'r401'), room(12, 'r403'), room(18, 'r405', { locked: true }), room(24, 'r407'), room(30, 'r409'), room(36, 'svc4', { floor: 'floorLino', noPlate: true })];
    this.skeleton(f, { wall: 'hJacqG', lower: 'hWain', south: S, north: N, balcony: [33], links: [{ x: 18, side: 'S', a: 4.5, noDoor: true }], hydrant: 29.6 });
    this.stairs(f, 'E', 'open', { lamp: 'on', junk: 'mattress', hand: true });
    this.stairs(f, 'W', 'blocked', { lamp: 'flicker' });
    this.hotelCorridor(f, { lit: [21, 39], flick: 21, cart: [30.5, 11.0, Math.PI / 2] });
    this.blockade(f, 18.2, 4);
    this.anchors.ghostSpots.push({ floor: f, pos: new THREE.Vector3(40.5, f * FH + 0.3, 10), trigger: (p) => p.x > 24 && p.x < 31 && p.z > 8.5 && p.z < 11.5, yaw: -Math.PI / 2 });
    this.storage(f, 0, 6, 0, 8.5, 41, { kind: 'linen' });
    this.guestRoom(f, 6, 12, true, 21, { wall: 'hJacqG', tvAnchor: true });
    this.guestRoom(f, 12, 18, true, 22, { wall: 'hJacqG', flip: true, chaos: true });
    this.guestRoom(f, 18, 24, true, 23, { wall: 'hJacqG', lit: 'flicker' });
    this.guestRoom(f, 24, 30, true, 24, { wall: 'hJacqG', flip: true });
    this.guestRoom(f, 30, 36, true, 25, { wall: 'hJacqG', phoneAnchor: true });
    this.guestRoom(f, 36, 42, true, 26, { wall: 'hJacqG', flip: true, chaos: true });
    this.guestRoom(f, 6, 12, false, 27, { wall: 'hJacqG', flip: true });
    this.guestRoom(f, 12, 18, false, 28, { wall: 'hJacqG', tvAnchor: true });
    this.guestRoom(f, 18, 24, false, 29, { wall: 'hJacqG', flip: true, burnt: true });
    this.guestRoom(f, 24, 30, false, 30, { wall: 'hJacqG' });
    this.guestRoom(f, 30, 36, false, 31, { wall: 'hJacqG', flip: true, chaos: true });
    // 樓層服務間 x∈[36,42]：客房服務的總機、推車、層架
    this.kb(f, 'hWain', 37.0, 41.6, 0, 0.8, 18.6, 19.5, { uv: 1.2 }); this.kb(f, 'hMarble', 36.95, 41.65, 0.8, 0.85, 18.55, 19.55, { solid: false, uv: 1 });
    for (let i = 0; i < 4; i++) { const ph = P.rotaryPhone(B, true); this.add(f, ph, 37.6 + i * 1.1, 0.85, 19.1, Math.PI + (r() - 0.5) * 0.4); if (i === 2) this.anchors.phones.push({ floor: f, obj: ph, pos: new THREE.Vector3(37.6 + i * 1.1, f * FH + 0.95, 19.1) }); }
    this.prop('painted_wooden_chair_01', f, 38.6, 18.2, Math.PI + 0.4); this.prop('painted_wooden_chair_01', f, 40.4, 17.9, 2.4, { tilt: [1.45, 0], y: 0.22, collide: false });
    this.note(f, 39.3, 0.85, 19.0, 'n9', 0.2);
    this.prop('vintage_radio_transceiver', f, 41.2, 19.1, Math.PI, { y: 0.85, scale: 0.5, collide: false });
    for (let i = 0; i < 2; i++) this.prop('painted_wooden_shelves', f, 41.65, 13.6 + i * 1.6, -Math.PI / 2);
    this.prop('CoffeeCart_01', f, 38.2, 13.4, 0.2);
    this.put(f, Q.linenCart(this.X, B, 44), 40.6, 16.2, 0.4, [0.9, 0.6, 1.1]);
    this.lightSpot(f, 39.3, 1.2, 18.6, 0xff6040, 0.5, 'monitor', 4);
    this.scatterRoomDecals(f, 36, 42, 11.5, D, 0.9, true);
    this.papers(f, 36.5, 41.5, 12, 18, 10);
    this.hotelBath(f);
    const d = this.doors;
    this.anchors.glassDoors.push(d.r402, d.r407); this.anchors.dissolveDoors.push(d.r410); this.anchors.knockDoors.push(d.r405);
  }

  // ======================= 5F：員工區（更衣室、員工餐廳、休息室、總經理辦公室） =======================
  floor5() {
    const f = 5, B = this.ctx.B, X = this.X, r = rng(505);
    const S = [
      { x0: 0, x1: 6, door: 3, floor: 'floorConc', key: 'jan5', metal: true },
      { x0: 6, x1: 12, door: 9, floor: 'floorBath', key: 'lockM' },
      { x0: 12, x1: 18, door: 15, floor: 'floorBath', key: 'lockF' },
      { x0: 18, x1: 24, door: 21, floor: 'hOldTile', key: 'kitchen5', metal: true },
      { x0: 24, x1: 36, door: 33, dw: 2.0, floor: 'floorLino', noPlate: true },
      { x0: 36, x1: 42, door: 39, floor: 'hCarpet', key: 'lounge5' },
    ];
    const N = [
      { x0: 6, x1: 12, door: 9, floor: 'floorTile', key: 'dorm1' },
      { x0: 12, x1: 18, door: 15, floor: 'floorTile', key: 'dorm2', locked: true },
      { x0: 18, x1: 26, door: 22, floor: 'hCarpetG', key: 'train5' },
      { x0: 26, x1: 42, door: 30, floor: 'hParquet', floorUv: 2.2, key: 'gm5' },
    ];
    this.skeleton(f, { wall: 'wallC', lower: 'hWain', south: S, north: N, balcony: [40.9], links: [{ x: 24, side: 'S', a: 4.25, w: 1.4, h: 2.3, noDoor: true }], hydrant: 27.5 });
    this.stairs(f, 'E', 'blocked', { lamp: 'flicker', hand: true });
    this.stairs(f, 'W', 'open', { lamp: 'flicker', junk: 'mattress', graffiti: true });
    this.corridorLights(f, [9, 39], [15, 27], 15);
    this.blockade(f, 27, 5, 'tables');
    this.scatterRoomDecals(f, 0, 42, 8.5, 11.5, 1.2, true);
    this.papers(f, 1, 41, 8.8, 11.2, 18);
    { const vm = Q.vendingMachine(X, B, true); this.put(f, vm, 41.4, 9.0, -Math.PI / 2, [0.95, 0.8, 1.9]); this.anchors.vend.push({ floor: f, mat: vm.userData.panel }); this.lightSpot(f, 40.8, 1.2, 9.0, 0xffd8a8, 0.9, 'flicker', 4); }
    this.anchors.ghostSpots.push({ floor: f, pos: new THREE.Vector3(1.2, f * FH + 0.3, 10), trigger: (p) => p.x > 8 && p.x < 20 && p.z > 8.5 && p.z < 11.5, yaw: Math.PI / 2 });
    this.decalWall(DECAL.posterB, f, 'x', 8.5, 1, 30.5, 1.55, 0.55, 0.75);
    // 南側
    this.storage(f, 0, 6, 0, 8.5, 51, { kind: 'janitor' });
    this.lockerRoom(f, 6, 12, 0, 8.5, 52);
    this.lockerRoom(f, 12, 18, 0, 8.5, 53);
    this.kitchen(f, 18, 24, 0, 8.5, 54);
    this.cafeteria(f, 24, 36, 0, 8.5, 55);
    this.lounge(f, 36, 42, 0, 8.5, 56, { vend: false });
    this.note(f, 39.6, 0.55, 6.0, 'n10', 0.3);
    { const tv = this.prop('Television_01', f, 41.2, 7.4, -Math.PI * 0.8, { y: 0.88, collide: false }); this.prop('metal_stool_01', f, 41.2, 7.4, 0); this.anchors.tvs.push({ floor: f, obj: tv, pos: new THREE.Vector3(41.2, f * FH + 1.1, 7.4), yaw: -Math.PI * 0.8 }); }
    // 北側
    this.onCall(f, 6, 12, 11.5, D, 57);
    this.onCall(f, 12, 18, 11.5, D, 58);
    this.meeting(f, 18, 26, 11.5, D, 59);
    this.records(f, 26, 36, 11.5, D, 60);
    // 總經理辦公室（東半）
    this.prop('metal_office_desk', f, 39.0, 17.6, Math.PI); this.prop('ArmChair_01', f, 39.0, 18.8, Math.PI);
    this.prop('wooden_bookshelf_worn', f, 37.2, 19.6, Math.PI); this.prop('wooden_bookshelf_worn', f, 41.3, 15.0, -Math.PI / 2);
    this.prop('sofa_02', f, 37.6, 12.3, 0); this.prop('coffee_table_round_01', f, 37.6, 13.8, 0, { scale: 0.7 });
    this.prop('fancy_picture_frame_02', f, 41.96, 17.6, -Math.PI / 2, { y: 1.8, scale: 2.0, collide: false });
    this.note(f, 39.3, 0.79, 17.4, 'n5', 0.3);
    this.prop('office_notepads', f, 38.6, 17.7, 0.2, { y: 0.79, collide: false });
    const ph = P.rotaryPhone(B, true); this.add(f, ph, 39.9, 0.79, 17.5, Math.PI + 0.3);
    this.anchors.phones.push({ floor: f, obj: ph, pos: new THREE.Vector3(39.9, f * FH + 0.9, 17.5) });
    this.scatterRoomDecals(f, 36, 42, 11.5, D, 0.7, false);
    this.hotelBath(f);
    const d = this.doors;
    this.anchors.glassDoors.push(d.dorm1, d.train5); this.anchors.dissolveDoors.push(d.lounge5); this.anchors.knockDoors.push(d.dorm2);
  }

  // ======================= 6F：套房、燒毀的 606、行政酒廊、經理室 =======================
  floor6() {
    const f = 6, k = this.kit, B = this.ctx.B, X = this.X, r = rng(606);
    const S = [
      { x0: 0, x1: 6, door: 3, floor: 'floorConc', key: 'r6s0', metal: true },
      { x0: 6, x1: 12, door: 9, floor: 'hCarpet', key: 'r601' },
      { x0: 12, x1: 18, door: 15, floor: 'hCarpet', key: 'r602', locked: true },
      { x0: 18, x1: 30, door: 24, floor: 'hParquet', floorUv: 2.2, key: 'r606' },
      { x0: 30, x1: 42, door: 36, floor: 'hCarpet', key: 'r608' },
    ];
    const N = [
      { x0: 6, x1: 14, door: 10, floor: 'floorConc', key: 'store6' },
      { x0: 14, x1: 30, door: 17, door2: 29, floor: 'hParquet', floorUv: 2.2, key: 'lounge6' },
      { x0: 30, x1: 42, door: 36, floor: 'hWoodFloor', floorUv: 2.5, key: 'office' },
    ];
    this.skeleton(f, { wall: 'hJacq', lower: 'hWain', south: S, north: N, boardSome: 0.6, hydrant: 9.5 });
    this.stairs(f, 'E', 'open', { lamp: 'flicker', junk: 'bags' });
    this.stairTop(f, 'W');
    this.hotelCorridor(f, { lit: [33], flick: 33, console: false });
    for (let i = 0; i < 10; i++) this.decalWall(DECAL.soot, f, i % 2 ? 'x' : 'x', i % 2 ? 11.5 : 8.5, i % 2 ? -1 : 1, 16 + r() * 14, 2.0, 2.4, 2.0, r() * 6);
    for (let i = 0; i < 8; i++) this.decalFloor(DECAL.soot, f, 16 + r() * 13, 9 + r() * 2, 1.8, 1.8, r() * 6);
    this.anchors.ghostSpots.push({ floor: f, pos: new THREE.Vector3(26.5, f * FH + 0.3, 10), trigger: (p) => p.x > 8 && p.x < 18 && p.z > 8.5 && p.z < 11.5, yaw: -Math.PI / 2 });
    // 樓梯口的防火門：那晚被鐵鍊鎖住（鍊子現在被剪斷，掉在地上）
    { const ch = new THREE.TorusGeometry(0.035, 0.009, 6, 10);
      for (const [cx, cz] of [[3.0, 12.2], [45.2, 12.8]]) for (let i = 0; i < 16; i++) { const l = this.mesh(ch, this.ctx.M.rusty); l.rotation.set(Math.PI / 2 + (i % 2) * 0.6, r(), 0); this.add(f, l, cx + Math.sin(i * 0.7) * 0.3 + i * 0.045, 0.012, cz + Math.cos(i * 0.5) * 0.2, 0, false); }
      const lock = this.mesh(new THREE.BoxGeometry(0.08, 0.1, 0.04), this.ctx.M.rusty); this.add(f, lock, 3.6, 0.05, 12.3, 0.5, false); }
    // 鐵柵門（鎖死）：擋住走廊，要穿過北側行政酒廊
    const bars = P.ironBars(this.ctx.kM, 3.0, 3.2); this.add(f, bars, 28, 0, 10, Math.PI / 2, false);
    this.solid(f, 28, 10, 0.15, 3.2, 3.2);
    this.info(f, 27.6, 1.2, 10, '鐵柵門被鎖死了', 'gateLocked', 0.9);
    this.ctx.decals.add(DECAL.scratch, f, new THREE.Vector3(27.85, f * FH + 1.1, 9.0), 'x-', 0.8, 0.8);
    // ---- 南側 ----
    this.storage(f, 0, 6, 0, 8.5, 61, { kind: 'linen' });
    this.guestRoom(f, 6, 12, true, 62, { chaos: true });
    this.guestRoom(f, 12, 18, true, 63, { flip: true, burnt: true });
    // 606 蜜月套房：起火點。床燒剩骨架、天花板塌了一半、整面牆燻黑
    {
      const x0 = 18, x1 = 30;
      this.prop('GothicBed_01', f, 27.9, 3.4, -Math.PI / 2 + 0.1);
      for (const z of [2.2, 4.6]) this.prop('ClassicNightstand_01', f, 29.6, z, -Math.PI / 2);
      this.prop('GothicCabinet_01', f, 18.7, 2.2, Math.PI / 2, { tilt: [0.25, 0] });
      this.prop('ClassicConsole_01', f, 18.4, 5.2, Math.PI / 2);
      this.prop('ornate_mirror_01', f, 18.03, 5.2, Math.PI / 2, { y: 1.75, scale: 1.5, collide: false });
      this.prop('WoodenTable_01', f, 22.0, 1.0, 0); this.prop('painted_wooden_chair_01', f, 22.0, 1.7, Math.PI);
      this.prop('sofa_03', f, 22.5, 6.8, Math.PI, { tilt: [0, 0.08] });
      this.drape(f, 21.6, 0.24, 0, 1.0, 2.55, 61); this.drape(f, 26.4, 0.24, 0, 1.0, 2.55, 62);
      // 頭紗掉在地上
      { const g = new THREE.PlaneGeometry(1.2, 0.9, 10, 8).rotateX(-Math.PI / 2), p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setY(i, 0.01 + Math.abs(Math.sin(p.getX(i) * 6) * Math.cos(p.getZ(i) * 5)) * 0.05); g.computeVertexNormals();
        const veil = this.mesh(g, new THREE.MeshStandardMaterial({ color: 0xe8e2d4, roughness: 0.8, transparent: true, opacity: 0.85, side: THREE.DoubleSide })); this.add(f, veil, 25.3, 0, 5.6, 0.4, false); }
      const rb = P.rubble(this.ctx.kM, 18, 3.0, 2.4, 0.9, 66); this.add(f, rb, 25.0, 0, 2.2);
      this.solid(f, 25.0, 2.2, 2.0, 1.4, 0.6);
      this.add(f, P.hangingWires(B, 5, 1.8, 61), 25, CEIL, 3);
      this.ceilingDebris(f, 19, 29, 1, 7, 8);
      for (let i = 0; i < 14; i++) this.decalFloor(DECAL.soot, f, x0 + 0.8 + r() * 10.4, 0.6 + r() * 7.3, 1.5 + r() * 2, 1.5 + r() * 2, r() * 6);
      for (let i = 0; i < 8; i++) this.decalWall(DECAL.soot, f, 'x', 0.02, 1, x0 + 1 + r() * 10, 1.4 + r() * 1.2, 2.6, 2.4, r() * 6);
      for (let i = 0; i < 4; i++) this.decalWall(DECAL.soot, f, 'z', x1 - 0.02, -1, 1 + r() * 6, 1.8, 2.6, 2.4, r() * 6);
      for (let i = 0; i < 12; i++) this.ctx.decals.add(DECAL.soot, f, new THREE.Vector3(x0 + 0.5 + r() * 11, f * FH + CEIL - 0.02, 0.5 + r() * 7.5), 'y-', 2.5, 2.5, r() * 6);
      const ph = P.rotaryPhone(B, true); this.add(f, ph, 29.6, 0.7, 2.2, -Math.PI / 2 + 0.3);
      this.anchors.phones.push({ floor: f, obj: ph, pos: new THREE.Vector3(29.6, f * FH + 0.8, 2.2) });
      this.lightSpot(f, 24, 1.0, 4.0, 0xff7a3a, 0.7, 'flicker', 6); // 像還沒熄的餘燼
      this.anchors.ghostSpots.push({ floor: f, pos: new THREE.Vector3(27.6, f * FH + 0.3, 6.4), trigger: (p) => p.x > 22 && p.x < 26 && p.z < 8.4, yaw: Math.PI });
      this.scatterRoomDecals(f, x0, x1, 0, 8.5, 0.6, false);
    }
    // 608 總統套房：客廳＋臥室
    {
      this.prop('sofa_03', f, 33.4, 0.7, 0); this.prop('gothic_coffee_table', f, 33.4, 2.5, 0.2);
      this.prop('GreenChair_01', f, 31.4, 2.6, Math.PI / 2 + 0.3); this.prop('Rockingchair_01', f, 35.3, 3.0, -Math.PI / 2 - 0.4);
      this.prop('vintage_grandfather_clock_01', f, 30.4, 6.4, Math.PI / 2);
      this.prop('GothicBed_01', f, 40.6, 3.2, -Math.PI / 2);
      for (const z of [2.1, 4.3]) this.prop('ClassicNightstand_01', f, 41.7, z, -Math.PI / 2);
      this.prop('GothicCabinet_01', f, 41.3, 7.3, -Math.PI / 2);
      this.prop('GothicCommode_01', f, 37.2, 0.35, 0); this.prop('ornate_mirror_01', f, 37.2, 0.03, 0, { y: 1.95, scale: 1.5, collide: false });
      this.drape(f, 34.8, 0.24, 0, 0.9, 2.55, 63); this.drape(f, 38.2, 0.24, 0, 0.9, 2.55, 64);
      this.chandelier(f, 33.4, 2.6, 1, 1.3, false);
      this.prop('tea_set_01', f, 33.4, 2.5, 0.5, { y: 0.56, scale: 0.7, collide: false });
      this.scatterRoomDecals(f, 30, 42, 0, 8.5, 0.7, false);
      this.papers(f, 31, 41, 1, 7.5, 10);
    }
    // ---- 北側 ----
    this.storage(f, 6, 14, 11.5, D, 65, { kind: 'linen' });
    // 605 行政酒廊（兩道門，繞過鐵柵門）
    {
      this.kb(f, 'hWain', 15.0, 15.7, 0, 1.08, 13.5, 18.5, { uv: 1.5 }); this.kb(f, 'hMarble', 14.9, 15.8, 1.08, 1.13, 13.4, 18.6, { solid: false, uv: 1 });
      for (let i = 0; i < 4; i++) this.prop('bar_chair_round_01', f, 16.2, 14.0 + i * 1.3, r() * 6);
      this.prop('painted_wooden_shelves', f, 14.4, 19.5, Math.PI); this.prop('wine_bottles_01', f, 14.3, 19.4, Math.PI, { y: 0.75, collide: false });
      for (let i = 0; i < 3; i++) { const x = 19.5 + i * 3.6; this.prop('coffee_table_round_01', f, x, 16.8, 0); this.prop('sofa_02', f, x, 18.9, Math.PI); this.prop('GreenChair_01', f, x + (i % 2 ? 1.2 : -1.2), 16.2, (i % 2 ? -1 : 1) * Math.PI / 2 + 0.3); }
      this.prop('wooden_bookshelf_worn', f, 29.5, 15.5, -Math.PI / 2); this.prop('wooden_bookshelf_worn', f, 29.5, 17.0, -Math.PI / 2);
      this.prop('vintage_grandfather_clock_01', f, 25.8, 19.7, Math.PI);
      this.chandelier(f, 23, 16, 3, 1.2, 'flicker');
      this.xi(f, 22, 1.9, 19.88, Math.PI, 0.8, 0.5);
      this.scatterRoomDecals(f, 14, 30, 11.5, D, 0.7, false);
      this.papers(f, 15, 29, 13, 16, 10);
    }
    // 經理室（何振邦）：鑰匙在桌上
    for (const [ax, at, a0, a1] of [['x', D - 0.25, 30.1, 41.9], ['z', 30.25, 11.6, 19.9], ['z', 41.75, 11.6, 19.9]]) {
      if (ax === 'x') this.kb(f, 'hJacqR', a0, a1, 0, CEIL, at - 0.05, at + 0.05, { solid: false, uv: 2 });
      else this.kb(f, 'hJacqR', at - 0.05, at + 0.05, 0, CEIL, a0, a1, { solid: false, uv: 2 });
    }
    this.prop('metal_office_desk', f, 36, 17.6, Math.PI);
    this.prop('ArmChair_01', f, 36, 18.8, Math.PI);
    this.prop('wooden_bookshelf_worn', f, 31.2, 19.5, Math.PI); this.prop('wooden_bookshelf_worn', f, 32.7, 19.5, Math.PI);
    this.prop('vintage_cabinet_01', f, 40.5, 15, -Math.PI / 2);
    this.prop('sofa_02', f, 31.2, 13.0, Math.PI / 2 + 0.2); this.prop('CoffeeTable_01', f, 32.6, 14.2, 0.4, { scale: 0.7 });
    this.prop('vintage_telephone_wall_clock', f, 41.6, 17.5, -Math.PI / 2, { y: 1.8, collide: false });
    this.prop('fancy_picture_frame_02', f, 36, 19.7, Math.PI, { y: 1.9, scale: 2.2, collide: false });
    const ph = P.rotaryPhone(B, true); this.add(f, ph, 37.2, 0.79, 17.5, Math.PI + 0.3);
    this.anchors.phones.push({ floor: f, obj: ph, pos: new THREE.Vector3(37.2, f * FH + 0.9, 17.5) });
    this.note(f, 35.3, 0.8, 17.4, 'n7');
    const key = new THREE.Mesh(new THREE.TorusGeometry(0.02, 0.006, 6, 14), new THREE.MeshStandardMaterial({ color: 0x8a6a2a, metalness: 1, roughness: 0.4 }));
    key.add(new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.008, 0.012), key.material).translateX(0.05));
    const tag = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.004, 0.08), this.hm.red); tag.position.set(-0.04, 0, 0); key.add(tag);
    key.rotation.x = -Math.PI / 2; this.add(f, key, 36.4, 0.795, 17.3, 0, false);
    this.ctx.interact.add({ type: 'key', pos: new THREE.Vector3(36.4, f * FH + 0.8, 17.3), floor: f, label: '拿起鑰匙', icon: 'hand', size: 0.25, reach: 2.0, mesh: key, action: (it) => { it.enabled = false; key.visible = false; this.ctx.onEvent('key'); } });
    this.prop('office_notepads', f, 36.8, 17.8, 0.2, { y: 0.79, collide: false });
    this.prop('desk_lamp_arm_01', f, 35.2, 17.9, 0.4, { y: 0.79, collide: false });
    this.lightSpot(f, 36, 1.2, 17.2, 0xffb070, 0.0, 'off', 6);
    this.papers(f, 31, 41, 12.5, 16.5, 14);
    this.scatterRoomDecals(f, 30, 42, 11.5, D, 0.7, false);
    this.prop('security_camera_01', f, 0.3, 11.2, Math.PI / 2, { y: CEIL - 0.3, collide: false });
    this.hotelBath(f);
    const dd = this.doors;
    this.anchors.knockDoors.push(dd.r602); this.anchors.dissolveDoors.push(dd.r601, dd.store6);
  }

  // ======================= 頂樓：乾掉的泳池、露天酒吧、招牌下的長椅 =======================
  roof() {
    const f = ROOF, k = this.kit, B = this.ctx.B, r = rng(707);
    for (const [ax, at, a0, a1] of [['x', -0.15, -0.3, W + 0.3], ['x', D + 0.15, -0.3, W + 0.3], ['z', -0.15, 0, D], ['z', W + 0.15, 0, D]])
      k.wall(f, ax, at, a0, a1, { mat: 'wallA', h: 1.1, t: 0.3 });
    // 樓梯間屋突（西側鐵門需要鑰匙）
    this.stairTop(f, 'E');
    const H = 2.9;
    k.wall(f, 'z', 42, 12, D, { mat: 'wallA', h: H, openings: [{ a: 13.25, w: 1.0, h: 2.15 }] });
    k.wall(f, 'x', 12, 42, W, { mat: 'wallA', h: H });
    this.kb(f, 'roof', 41.8, W + 0.2, H, H + 0.15, 11.8, D + 0.2, { solid: false, uv: 3 });
    this.kb(f, 'concCeil', 42, W, H - 0.05, H, 12, D, { solid: false, uv: 3 });
    k.overlay(f, 'roof', 42.1, W - 0.1, 12.1, 14.45, { uv: 3 });
    const roofDoor = this.door('roofDoor', { floor: f, axis: 'z', at: 42, a: 13.25, into: -1, locked: true, metal: true, glass: false });
    roofDoor.needsKey = true;
    this.lightSpot(f, 45, 2.4, 13.2, 0xffc890, 0.8, 'on', 5);
    // 木棧板＋乾掉的泳池（池壁 0.7 m，池底積著黑水和落葉）
    k.overlay(f, 'hWoodFloor', 11.5, 29.5, 7.6, 18.6, { uv: 2.5 });
    const P0 = [14, 27, 9.6, 16.4];
    this.kb(f, 'hMosaic', P0[0], P0[1], 0, 0.72, P0[2] - 0.25, P0[2], { uv: 1 });
    this.kb(f, 'hMosaic', P0[0], P0[1], 0, 0.72, P0[3], P0[3] + 0.25, { uv: 1 });
    this.kb(f, 'hMosaic', P0[0] - 0.25, P0[0], 0, 0.72, P0[2] - 0.25, P0[3] + 0.25, { uv: 1 });
    this.kb(f, 'hMosaic', P0[1], P0[1] + 0.25, 0, 0.72, P0[2] - 0.25, P0[3] + 0.25, { uv: 1 });
    this.kb(f, 'hMarble', P0[0] - 0.3, P0[1] + 0.3, 0.72, 0.78, P0[2] - 0.3, P0[2] - 0.15, { solid: false, uv: 1 });
    this.kb(f, 'hMarble', P0[0] - 0.3, P0[1] + 0.3, 0.72, 0.78, P0[3] + 0.15, P0[3] + 0.3, { solid: false, uv: 1 });
    k.overlay(f, 'hMosaic', P0[0], P0[1], P0[2], P0[3], { uv: 1.2 });
    this.decalFloor(DECAL.puddle, f, 20.5, 13, 9, 5, 0.1); this.decalFloor(DECAL.mold, f, 17, 11, 3, 2.5, 1); this.decalFloor(DECAL.stain, f, 24, 15, 3, 2, 2);
    for (const x of [15.2, 25.8]) { const lad = new THREE.Group(); for (const s of [-0.25, 0.25]) { const rail = this.mesh(new THREE.TorusGeometry(0.35, 0.02, 8, 16, Math.PI), B.chrome); rail.rotation.y = Math.PI / 2; rail.position.set(s, 0.72, 0); lad.add(rail); } this.add(f, lad, x, 0, P0[3] - 0.05, 0, false); }
    this.prop('GreenChair_01', f, 22.6, 12.0, 0.6, { tilt: [1.4, 0], y: 0.25, collide: false }); // 被丟進池裡的椅子
    for (let i = 0; i < 5; i++) this.prop('dry_branches_medium_01', f, 15 + r() * 11, 10 + r() * 6, r() * 6, { scale: 0.6, collide: false });
    // 躺椅（木條）＋陽傘
    const lounger = (x, z, rot, tip = false) => {
      const g = new THREE.Group(), wd = this.hm.wood;
      for (let i = 0; i < 9; i++) { const sl = this.mesh(new THREE.BoxGeometry(0.62, 0.025, 0.1), wd); sl.position.set(0, 0.32, -0.6 + i * 0.13); g.add(sl); }
      for (let i = 0; i < 5; i++) { const sl = this.mesh(new THREE.BoxGeometry(0.62, 0.025, 0.1), wd); sl.position.set(0, 0.45 + i * 0.1, 0.62 + i * 0.07); sl.rotation.x = -0.9; g.add(sl); }
      for (const sx of [-0.28, 0.28]) for (const sz of [-0.55, 0.55]) { const lg = this.mesh(new THREE.BoxGeometry(0.04, 0.32, 0.04), wd); lg.position.set(sx, 0.16, sz); g.add(lg); }
      if (tip) { g.rotation.z = 1.4; this.add(f, g, x, 0.32, z, rot, false); } else this.put(f, g, x, z, rot, [0.65, 1.9, 0.5]);
    };
    [[15.5, 8.2], [18.0, 8.2], [20.5, 8.2, true], [24.5, 8.2], [16.5, 17.8], [21.0, 17.8], [25.0, 17.8, true]].forEach(([x, z, tip], i) => lounger(x, z, (z < 10 ? Math.PI : 0) + (r() - 0.5) * 0.4, tip));
    const umbrella = (x, z, tilt = 0) => {
      const g = new THREE.Group(); const pole = this.mesh(new THREE.CylinderGeometry(0.025, 0.025, 2.3, 8), this.hm.brass); pole.position.y = 1.15; g.add(pole);
      const cone = new THREE.ConeGeometry(1.2, 0.45, 12, 1, true), p = cone.attributes.position; for (let i = 0; i < p.count; i++) if (p.getY(i) < 0) p.setY(i, p.getY(i) - 0.06 * Math.sin(Math.atan2(p.getZ(i), p.getX(i)) * 6));
      cone.computeVertexNormals(); const can = this.mesh(cone, this.hm.velvet); can.material.side = THREE.DoubleSide; can.position.y = 2.35; g.add(can);
      g.rotation.z = tilt; this.add(f, g, x, 0, z, r() * 6, false); this.solid(f, x, z, 0.15, 0.15, 2.3);
    };
    umbrella(17.2, 7.4); umbrella(23.0, 18.6, 0.08);
    // 露天酒吧 x∈[30,36]×z∈[15,19.6]
    this.kb(f, 'hWain', 30.5, 35.5, 0, 1.08, 15.2, 15.9, { uv: 1.5 }); this.kb(f, 'hWain', 30.5, 31.2, 0, 1.08, 15.9, 18.0, { uv: 1.5 });
    this.kb(f, 'hMarble', 30.4, 35.6, 1.08, 1.13, 15.1, 16.0, { solid: false, uv: 1 });
    for (let i = 0; i < 4; i++) this.prop('bar_chair_round_01', f, 31.2 + i * 1.2, 14.4, r() * 6, i === 2 ? { tilt: [1.4, 0], y: 0.24, collide: false } : {});
    this.prop('painted_wooden_shelves', f, 34.0, 19.5, Math.PI); this.prop('wine_bottles_01', f, 33.9, 19.4, Math.PI, { y: 0.75, collide: false });
    this.prop('wine_bottles_01', f, 33.0, 15.55, 0.1, { y: 1.13, collide: false });
    this.prop('wine_barrel_01', f, 35.4, 18.6, 0.3); this.prop('wine_barrel_01', f, 36.2, 19.2, 1.1, { tilt: [Math.PI / 2, 0], y: 0.37, collide: false });
    { const roofP = this.mesh(new THREE.PlaneGeometry(6.4, 5.0).rotateX(-Math.PI / 2 + 0.12), this.hm.velvet); roofP.material.side = THREE.DoubleSide; this.add(f, roofP, 33, 2.75, 17.4, 0, false);
      for (const [x, z] of [[30.2, 15.0], [35.8, 15.0], [30.2, 19.7], [35.8, 19.7]]) { const pst = this.mesh(new THREE.CylinderGeometry(0.04, 0.04, 2.75, 8), this.hm.brass); this.add(f, pst, x, 1.37, z, 0, false); this.solid(f, x, z, 0.1, 0.1, 2.7); } }
    // 串燈：從酒吧拉到泳池邊（只剩幾顆還會閃）
    { const wire = new THREE.MeshStandardMaterial({ color: 0x151515, roughness: 0.8 }), bulbOff = new THREE.MeshStandardMaterial({ color: 0x8a8070, roughness: 0.3 }), bulbOn = new THREE.MeshStandardMaterial({ color: 0xffe0a0, emissive: 0xffb050, emissiveIntensity: 2.2 });
      const lines = [[[30.2, 2.7, 15.0], [12.0, 2.4, 9.0]], [[30.2, 2.7, 19.7], [12.0, 2.4, 17.5]]];
      for (const [a, b] of lines) {
        const pts = []; for (let i = 0; i <= 24; i++) { const t = i / 24; pts.push(new THREE.Vector3(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t - Math.sin(t * Math.PI) * 0.45, a[2] + (b[2] - a[2]) * t)); }
        const tube = this.mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 48, 0.006, 4), wire, false); this.add(f, tube, 0, 0, 0, 0, false);
        pts.forEach((p, i) => { if (i % 2) return; const on = r() < 0.2; const bb = this.mesh(new THREE.SphereGeometry(0.04, 8, 6), on ? bulbOn : bulbOff, false); this.add(f, bb, p.x, p.y - 0.06, p.z, 0, false); });
      }
      for (const [x, z] of [[12.0, 9.0], [12.0, 17.5]]) { const pst = this.mesh(new THREE.CylinderGeometry(0.035, 0.035, 2.45, 8), this.hm.brass); this.add(f, pst, x, 1.22, z, 0, false); this.solid(f, x, z, 0.1, 0.1, 2.4); }
      this.lightSpot(f, 22, 2.2, 12.6, 0xffc27a, 0.8, 'flicker', 7); }
    // 水塔、空調機、雜物
    const tower = P.waterTower(this.ctx.kM, B); this.add(f, tower, 6.5, 0, 15.5, 0, false);
    this.solid(f, 6.5, 15.5, 3, 3, 6);
    this.prop('modular_airduct_rectangular_01', f, 37, 3, 0, { y: 0.6, scale: 0.8, cull: false });
    this.prop('metal_trash_can', f, 41.2, 9.6, -Math.PI / 2);
    this.prop('utility_box_01', f, 40.8, 6.4, -Math.PI / 2, { scale: 1.4 }); this.prop('portable_generator', f, 38.6, 6.6, 0.3);
    for (let i = 0; i < 4; i++) this.prop('trashbag', f, 39 + r() * 2, 9 + r() * 1.5, r() * 6, { collide: false });
    for (let i = 0; i < 14; i++) { const z = 1 + r() * 18, x = 2 + r() * 38; if (z > 9 && z < 17 && x > 13 && x < 28) continue; this.decalFloor(i % 3 ? DECAL.puddle : DECAL.stain, f, x, z, 1 + r() * 3, 1 + r() * 3, r() * 6); }
    // ---- 結局：南側女兒牆，招牌底下的長椅與戒指盒 ----
    { const g = new THREE.Group(), wd = this.hm.wood, ir = this.ctx.M.rusty;
      for (let i = 0; i < 4; i++) { const sl = this.mesh(new THREE.BoxGeometry(1.8, 0.04, 0.1), wd); sl.position.set(0, 0.45, -0.18 + i * 0.12); g.add(sl); }
      for (let i = 0; i < 3; i++) { const sl = this.mesh(new THREE.BoxGeometry(1.8, 0.1, 0.035), wd); sl.position.set(0, 0.62 + i * 0.13, -0.26); sl.rotation.x = 0.15; g.add(sl); }
      for (const sx of [-0.8, 0.8]) { const lg = this.mesh(new THREE.BoxGeometry(0.06, 0.45, 0.45), ir); lg.position.set(sx, 0.225, 0); g.add(lg); }
      this.put(f, g, 24, 1.0, 0, [1.9, 0.6, 0.5]); }
    { const box = new THREE.Group(); const b0 = this.mesh(new THREE.BoxGeometry(0.07, 0.04, 0.07), this.hm.velvet); b0.position.y = 0.02; box.add(b0);
      const lid = this.mesh(new THREE.BoxGeometry(0.07, 0.03, 0.07), this.hm.velvet); lid.position.set(0, 0.06, -0.04); lid.rotation.x = -1.2; box.add(lid);
      const ring = this.mesh(new THREE.TorusGeometry(0.014, 0.003, 8, 20), new THREE.MeshStandardMaterial({ color: 0xd8b060, metalness: 1, roughness: 0.2 })); ring.position.set(0, 0.052, 0); box.add(ring);
      this.add(f, box, 24.3, 0.47, 1.0, 0.3, false); }
    const paper = new THREE.Mesh(new THREE.PlaneGeometry(0.21, 0.29), this.ctx.paperMat); paper.rotation.x = -Math.PI / 2; paper.rotation.z = 0.2;
    this.add(f, paper, 23.7, 0.475, 1.0, 0, false);
    this.prop('vintage_oil_lamp', f, 25.3, 1.1, 0, { y: 0.47, scale: 0.5, collide: false });
    this.lightSpot(f, 14.2, 2.2, 1.0, 0xffb060, 1.6, 'flicker', 9); // 「金」字還亮著
    this.lightSpot(f, 25.3, 0.9, 1.2, 0xffb070, 0.6, 'on', 4);
    this.anchors.ghostSpots.push({ floor: f, pos: new THREE.Vector3(24, f * FH + 0.2, 2.2), trigger: (p) => p.x < 33 && p.z < 12, yaw: Math.PI, final: true });
    this.ctx.interact.add({ type: 'final', pos: new THREE.Vector3(24.0, f * FH + 0.5, 1.0), floor: f, label: '打開戒指盒', icon: 'eye', size: 0.4, reach: 2.3, noOcclude: true });
  }

  /** 表面細節：天花板、碎屑、牆腳積灰、吊牌（客房走廊不加醫院扶手） */
  surfaces() {
    const S = (this.sd = new SurfaceDetail(this));
    const SIGNS = { 2: '201－212　客房 →', 3: '金鳳廳　宴會廳 →', 4: '401－412　客房 →', 5: '員工專用　STAFF ONLY', 6: '套房　經理室 →' };
    for (let f = 2; f <= 6; f++) {
      const c = this.corr[f]; if (!c) continue;
      const rooms = [...c.south.map((rm) => [rm.x0, rm.x1, 0, 8.5]), ...c.north.map((rm) => [rm.x0, rm.x1, 11.5, D]), [0, 42, 8.5, 11.5], [42, W, 0, 8.5], [42, W, 8.5, 14.5], [0, 6, 11.5, 14.5]];
      S.ceiling(f, rooms, { clusters: f === 6 ? 10 : 6 });
      S.debris(f, rooms, f === 6 ? 1.3 : 0.9);
      S.floorEdges(f, [{ z: 8.5, side: 1, x0: 0, x1: 42 }, { z: 11.5, side: -1, x0: 0, x1: 42 }]);
      S.hangingSign(f, 13, 10, SIGNS[f], Math.PI / 2);
      S.hangingSign(f, 35, 10, SIGNS[f], -Math.PI / 2);
    }
    S.ceiling(1, [[0, 32, 0, 12], [6, 42, 12, 15], [6, 14, 15, D], [14, 42, 15, D], [32, 42, 0, 12]], { clusters: 7, singles: 12 });
    S.floorEdges(1, [{ z: 12, side: 1, x0: 6, x1: 42 }, { z: 15, side: -1, x0: 6, x1: 42 }]);
    S.debris(1, [[0, 32, 0, 12], [6, 42, 12, 15], [6, 14, 15, D], [14, 42, 15, D], [32, 42, 0, 12]], 0.8);
    S.hangingSign(1, 24, 13.5, '員工通道　STAFF →', Math.PI / 2);
    const r = rng(4242);
    for (let n = 0; n < 40; n++) this.ctx.decals.add([DECAL.leak, DECAL.mold, DECAL.stain][n % 3], 0, new THREE.Vector3(18.5 + r() * 23, CEIL, 0.5 + r() * 19), 'y-', 1 + r() * 3, 1 + r() * 3, r() * 6);
    S.floorEdges(0, [{ z: 8.5, side: 1, x0: 0, x1: 18 }, { z: 11.5, side: -1, x0: 0, x1: 18 }]);
    S.debris(0, [[18, 42, 0, D], [6, 18, 0, 8.5], [0, 18, 8.5, 11.5], [6, 18, 11.5, D], [42, W, 8.5, 14.5]], 0.6);
    S.build();
  }
}
