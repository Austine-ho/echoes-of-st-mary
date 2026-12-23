// 金悅大飯店的共用底層：飯店材質、程序道具材質，和擺家具用的小工具（布簾、浴缸、洗衣機、宴會桌、壁燈、吊燈、走廊封鎖…）。
// 實際的建築在 GrandHotel.js（口字形、中庭泳池）；這個檔案只放共用的東西。
import * as THREE from 'three';
import * as Q from './ProcProps2.js';
import { HospitalBuilder } from './HospitalBuilder.js';
import { CEIL } from './BuildKit.js';
import { DECAL } from './DecalPopulator.js';

function rng(seed) { let s = seed; return () => (s = (s * 16807) % 2147483647) / 2147483647; }
function canvasTex(w, h, draw) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; }

export class HotelBuilder extends HospitalBuilder {
  /** 飯店的建築材質（Poly Haven CC0）：加進 main 的 kM */
  static materials(A) {
    // 緹花貼圖原圖很暗：顏色乘到大於 1，手電筒照到才看得出花紋
    const jac = (key, rgb, o = {}) => { const m = A.pbr('floral_jacquard', { key, ...o }); m.color.setRGB(...rgb); return m; };
    return {
      hCarpet: jac('hCarpet', [3.0, 0.55, 0.42], { normal: 1.4 }),
      hCarpetG: jac('hCarpetG', [0.8, 1.35, 0.8], { normal: 1.4 }),
      hCarpetEdge: A.pbr('velour_velvet', { key: 'hCarpetEdge', color: 0x9a7436, normal: 1.2 }),
      hParquet: A.pbr('herringbone_parquet', { key: 'hParquet', color: 0xb4a494, env: 1.1 }),
      hMarble: A.pbr('marble_01', { key: 'hMarble', color: 0xcfc8bc, env: 1.6 }),
      hMosaic: A.pbr('marble_mosaic_tiles', { key: 'hMosaic', color: 0xc4beb4, env: 1.4 }),
      hJacq: jac('hJacq', [3.3, 2.6, 1.75]),
      hJacqR: jac('hJacqR', [3.2, 1.05, 0.8]),
      hJacqG: jac('hJacqG', [1.75, 2.35, 1.6]),
      hWain: A.pbr('wood_floor_worn', { key: 'hWain', color: 0x7c684e }),
      hWoodFloor: A.pbr('wood_floor_worn', { key: 'hWoodFloor', color: 0xa48c76 }),
      hOldTile: A.pbr('worn_tile_floor', { key: 'hOldTile', color: 0xb8b2a8 }),
      hVelvet: A.pbr('velour_velvet', { key: 'hVelvet', color: 0x7a1e20, normal: 1.2 }),
    };
  }

  constructor(ctx) {
    super(ctx);
    this.noteLabel = '檢視遺物';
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
      tablecloth: A.pbr('floral_jacquard', { key: 'pTablecloth', color: 0xfff0d8, normal: 0.7 }),
      red: new THREE.MeshStandardMaterial({ color: 0x7a1412, roughness: 0.7 }),
      soot: new THREE.MeshStandardMaterial({ color: 0x141210, roughness: 0.95 }),
    };
    this.hm.tablecloth.side = THREE.DoubleSide; this.hm.tablecloth.color.setRGB(2.5, 2.2, 1.75); // 這張緹花貼圖本身很暗，提亮成象牙白桌巾
    // 自製模型（Blender）只有材質名稱 G_xxx，載入時換成這裡的材質
    const h = this.hm, B = ctx.B;
    Object.assign(ctx.assets.shared, { G_brass: h.brass, G_velvet: h.velvet, G_wood: h.wood, G_seat: h.wood, G_tablecloth: h.tablecloth, G_glassDark: h.glassDark, G_door: A.pbr('oak_veneer_01', { key: 'pDoor', color: 0x8a6d50, env: 1.1 }) });
    ctx.doorModel = () => ctx.assets.clone('hotel_door');
    this.frameMat = 'hWain'; // 木門框（醫院是白漆鐵框）
    // 外觀：招牌、雨遮、鐵牌
    this.ext = {
      sign: ['金', '悅', '大', '飯', '店'], fallen: 2, lit: 0, canopy: '金悅大飯店　GRAND GOLDEN', canopyColor: 'rgba(150,112,40,0.9)',
      plate: ['金悅大飯店', 'GRAND GOLDEN HOTEL'], facade: 0xa38f76, facadeTex: 'long_white_tiles', facadeRepeat: 3, band: 0x6e655a, noRoofGarden: true, // 二丁掛磁磚外牆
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
  /** 鑄鐵浴缸（1.72×0.72），rot＝長邊方向。模型：scripts/build_hotel_props.py */
  tub(f, x, z, rot) { return this.put(f, this.own('hotel_tub'), x, z, rot, [1.72, 0.72, 0.59]); }
  own(name) { const g = new THREE.Group(); g.add(this.ctx.assets.clone(name)); return g; }
  /** 走廊線板：踢腳、腰線、頂線。at＝牆面位置，dir＝往走廊的方向，ops＝開口（避開） */
  mould(f, ax, at, dir, a0, a1, ops = []) {
    const strip = (y0, y1, t) => {
      let cur = a0; const cuts = ops.map((o) => ({ s: o.a - o.w / 2 - 0.07, e: o.a + o.w / 2 + 0.07, lo: o.sill ?? 0, hi: o.h ?? 2.15 })).filter((o) => o.lo < y1 && o.hi > y0).sort((p, q) => p.s - q.s);
      const put = (s, e) => { if (e - s < 0.04) return; if (ax === 'x') this.bx(f, 'hWain', s, e, y0, y1, at, at + dir * t, { solid: false, grime: false, uv: 1 }); else this.bx(f, 'hWain', at, at + dir * t, y0, y1, s, e, { solid: false, grime: false, uv: 1 }); };
      for (const c of cuts) { put(cur, c.s); cur = Math.max(cur, c.e); }
      put(cur, a1);
    };
    strip(0, 0.15, 0.02); strip(1.08, 1.14, 0.035); strip(CEIL - 0.07, CEIL, 0.07); strip(CEIL - 0.14, CEIL - 0.07, 0.035);
  }
  /** 飯店廚房：快炒爐與排煙罩、不鏽鋼備料台、冰箱、貨架 */
  kitchen(f, x0, x1, z0, z1, seed = 1) {
    const r = rng(seed * 43 + f), B = this.ctx.B, X = this.X, cx = (x0 + x1) / 2, w = z1 - 0.02;
    this.kb(f, 'tile', x0 + 0.1, x1 - 0.1, 0, 0.88, z1 - 0.03, z1 + 0.02, { solid: false, uv: 1.2 }); this.kb(f, 'tile', cx - 2.0, cx + 2.0, 0.88, 2.3, z1 - 0.03, z1 + 0.02, { solid: false, uv: 1.2 });
    this.add(f, this.own('hotel_range'), cx, 0, w - 0.02, Math.PI, false); this.solid(f, cx, w - 0.48, 2.2, 0.94, 1.0);
    for (const x of [x0 + 2.6, x1 - 2.6]) this.put(f, this.own('hotel_preptable'), x, w - 0.42, Math.PI, [1.8, 0.75, 0.9]);
    if (f === 1) this.put(f, this.own('hotel_preptable'), cx - 0.2, z0 + 3.0, 0.03, [1.8, 0.75, 0.9]);
    this.put(f, Q.fridge(X, B, 0.9), x0 + 0.45, z0 + 1.2, Math.PI / 2, [0.7, 0.7, 1.7]); this.put(f, Q.fridge(X, B, 0), x0 + 0.45, z0 + 2.0, Math.PI / 2, [0.7, 0.7, 1.7]);
    this.prop('steel_frame_shelves_02', f, x1 - 0.35, z0 + 4.2, -Math.PI / 2);
    if (f === 1) for (let i = 0; i < 3; i++) this.prop(['plastic_crate_01', 'cardboard_box_01', 'plastic_jerrycan'][i], f, x0 + 0.5 + i * 0.12, z0 + 3.0 + i * 0.65, r() * 6);
    this.prop('street_rat', f, cx + 1.8, z0 + 3.6, 1.2, { collide: false });
    this.decalFloor(DECAL.puddle, f, cx + 1, z1 - 1.8, 2.4, 1.8, r() * 6); this.decalFloor(DECAL.stain, f, cx, z1 - 1.5, 2.2, 1.4, r() * 6);
    this.scatterRoomDecals(f, x0, x1, z0, z1, 1.2, false);
  }
  /** 吧台櫃：木櫃身＋大理石檯面（沿 z 或 x） */
  bar2(f, x0, x1, z0, z1) { this.kb(f, 'hWain', x0, x1, 0, 0.88, z0, z1, { uv: 1.3 }); this.kb(f, 'hMarble', x0 - 0.02, x1 + 0.02, 0.88, 0.92, z0 - 0.02, z1 + 0.02, { solid: false, uv: 1 }); }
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
    const r = rng(seed * 17 + f), g = new THREE.Group();
    g.add(this.ctx.assets.clone('hotel_banquet_table'));
    this.put(f, g, x, z, r() * 6, [1.85, 1.85, 0.76]);
    // 桌上：燭台、酒瓶、杯子
    if (r() < 0.6) this.prop('brass_candleholders', f, x + (r() - 0.5) * 0.3, z + (r() - 0.5) * 0.3, r() * 6, { y: 0.765, scale: 0.45, collide: false });
    if (r() < 0.5) this.prop('wine_bottles_01', f, x - 0.3, z + 0.2, r() * 6, { y: 0.77, scale: 0.7, collide: false });
    if (r() < 0.5) this.prop('brass_goblets', f, x + 0.35, z - 0.3, r() * 6, { y: 0.77, collide: false });
    const n = o.chairs ?? 8;
    for (let i = 0; i < n; i++) {
      if (r() < 0.18) continue;
      const a = (i / n) * Math.PI * 2 + seed, cx = x + Math.cos(a) * 1.2, cz = z + Math.sin(a) * 1.2;
      if (o.lane && o.lane(cx, cz)) continue;
      const face = Math.atan2(x - cx, z - cz);
      if (r() < 0.15) this.prop('hotel_banquet_chair', f, cx, cz, face + r(), { tilt: [1.45, 0], y: 0.22, collide: false });
      else this.prop('hotel_banquet_chair', f, cx, cz, face + (r() - 0.5) * 0.5);
    }
    return g;
  }
  /** 行李推車（黃銅框） */
  bellCart(f, x, z, rot, seed = 1) {
    const g = this.own('hotel_bellcart'), r = rng(seed);
    this.put(f, g, x, z, rot, [1.15, 0.65, 1.9]);
    if (r() < 0.8) this.prop('vintage_suitcase', f, x, z, rot + (r() - 0.5) * 0.3, { y: 0.24, scale: 0.6, collide: false });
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
    this.add(f, m, x, y, z, rot, false); this.hangers.push({ o: m, f, s: 1, b: { min: [-s / 2, -s / 2, 0], max: [s / 2, s / 2, 0] } });
    return m;
  }
  /** 牆上壁燈（多數不亮；lit 時加即時點光） */
  sconce(f, x, z, rot, y = 1.85, lit = false) {
    this.prop('industrial_wall_sconce', f, x, z, rot, { y, collide: false, scale: 1.2 });
    if (lit) this.lightSpot(f, x + Math.sin(rot) * 0.35, y + 0.25, z + Math.cos(rot) * 0.35, 0xffc58a, lit === 'flicker' ? 1.6 : 0.9, lit === 'flicker' ? 'flicker' : 'on', 5.5);
  }
  /** 吊燈：水晶燈（CEIL 往下吊） */
  chandelier(f, x, z, kind = 3, s = 1.2, lit = false) {
    const name = ['chinese_chandelier', 'Chandelier_02', 'Chandelier_03'][kind - 1]; // 1＝宮燈
    const y = kind === 2 ? CEIL - 0.92 * s : CEIL;
    this.prop(name, f, x, z, this.r() * 6, { y, scale: s, collide: false, cull: false });
    if (lit) this.lightSpot(f, x, CEIL - 1.1 * s, z, 0xffd6a0, lit === 'flicker' ? 2.6 : 1.4, lit === 'flicker' ? 'flicker' : 'on', 8);
  }

  /** 走廊坍塌：瓦礫＋翻倒的飯店家具（沙發、行李車、椅子） */
  blockade(f, x, seed = 1, kind = 'hotel', z0 = 8.5, z1 = 11.5) {
    super.blockade(f, x, seed, kind === 'tables' ? 'tables' : 'none', z0, z1);
    if (kind === 'tables') return;
    const zc = (z0 + z1) / 2, r = rng(seed * 7 + 3);
    this.prop('chinese_sofa', f, x - 0.5, zc - 0.5, Math.PI / 2 + 0.4, { tilt: [1.2, 0.1], y: 0.35, collide: false, cull: false });
    this.prop('chinese_armchair', f, x + 0.8, zc + 0.7, 2.2, { tilt: [0.5, 1.3], y: 0.3, collide: false });
    this.prop('vintage_suitcase', f, x + 0.6, zc - 0.9, r() * 6, { tilt: [0.3, 0.2], y: 0.5, scale: 0.6, collide: false });
    this.prop('hotel_banquet_chair', f, x - 1.1, zc + 0.9, 1, { tilt: [1.5, 0], y: 0.25, collide: false });
  }

}
