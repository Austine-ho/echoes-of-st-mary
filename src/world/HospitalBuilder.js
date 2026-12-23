// 廢棄聖瑪麗醫院（B1＋1F～6F＋頂樓）：結構、雙樓梯、繞行路線、各科室佈景、互動點、恐怖事件錨點、烘焙用燈位
// 座標：建築內部 x∈[0,48]、z∈[0,20]，南側 z=0 為正門。樓層索引 0=B1、1=1F … 6=6F、7=頂樓；地面高 y = 索引 × 3.6
// 路線：1F 大廳 →（東梯往上塌）→ 東梯下 B1 → 停車場 → 垃圾場 → 西梯（1F 鐵鍊封住）→ 2F → 東梯 → 3F → 西梯 → 4F → 東梯 → 5F → 西梯 → 6F → 東梯 → 頂樓
// 每層走廊中段都被坍塌或路障擋住，必須穿過房間（連通門）繞過去
import * as THREE from 'three';
import { BuildKit, FH, CEIL } from './BuildKit.js';
import { DECAL } from './DecalPopulator.js';
import { Door } from './InteractionManager.js';
import * as P from './ProcProps.js';
import * as Q from './ProcProps2.js';
import BOUNDS from './modelBounds.json';

const WALL_MOUNT = /^(ornate_mirror|fancy_picture_frame|hanging_picture_frame|industrial_wall|wall_clock|vintage_telephone_wall_clock|power_box|korean_public_payphone)/;
import { SurfaceDetail } from './SurfaceDetail.js';
import { Exterior } from './Exterior.js';
import { buildTasks } from './TaskBuilder.js';

const W = 48, D = 20;
const SE = [42, 48, 14.5, 20], SW = [0, 6, 14.5, 20];
export const LEVELS = 8, ROOF = 7;
export const FLOOR_NAMES = ['B1 地下停車場', '1F 門診大廳', '2F 住院病房', '3F 手術部', '4F 加護病房', '5F 員工區', '6F 精神科', 'RF 頂樓'];

// 隨機靈異「自己在動的物品」：每個這類道具被挑中的機率
const USABLE = { wheelchair_01: 0.6, metal_stool_01: 0.5, SchoolChair_01: 0.25, plastic_monobloc_chair_01: 0.05, dining_chair_02: 0.2, tool_cart: 0.4, industrial_storage_cart: 0.4 };
// 任務道具可以隨機出現的家具表面：h＝表面高度、lz＝沿家具前後方向的偏移（沙發坐墊在前面一點）
const SURF = {
  metal_office_desk: { h: 0.79, kind: 'desk' }, WoodenTable_01: { h: 0.55, kind: 'table' }, CoffeeTable_01: { h: 0.53, kind: 'table' }, side_table_01: { h: 0.55, kind: 'table' },
  ClassicNightstand_01: { h: 0.7, kind: 'nightstand' }, painted_wooden_nightstand: { h: 0.62, kind: 'nightstand' }, painted_wooden_cabinet: { h: 1.18, kind: 'cabinet' },
  vintage_wooden_drawer_01: { h: 1.09, kind: 'cabinet' }, metal_tool_chest: { h: 0.65, kind: 'cabinet' }, wooden_crate_01: { h: 0.34, kind: 'crate' }, Barrel_01: { h: 0.87, kind: 'barrel' },
  Sofa_01: { h: 0.43, lz: 0.02, kind: 'sofa' }, ArmChair_01: { h: 0.45, lz: 0.04, kind: 'chair' },
  // 飯店家具
  chinese_commode: { h: 0.704, kind: 'cabinet' }, chinese_console_table: { h: 0.79, kind: 'table' }, chinese_tea_table: { h: 0.573, kind: 'table' }, chinese_sofa: { h: 0.41, lz: 0.05, kind: 'sofa' }, chinese_armchair: { h: 0.51, lz: 0.05, kind: 'chair' }, chinese_stool: { h: 0.454, kind: 'chair' },
  GothicBed_01: { h: 0.66, lz: 0.25, kind: 'bed' }, GothicCommode_01: { h: 1.21, kind: 'cabinet' }, ClassicConsole_01: { h: 0.95, kind: 'table' }, ClassicNightstand_01: { h: 0.7, kind: 'nightstand' },
  coffee_table_round_01: { h: 0.49, kind: 'table' }, gothic_coffee_table: { h: 0.56, kind: 'table' }, dining_table: { h: 0.87, kind: 'table' }, side_table_tall_01: { h: 0.76, kind: 'table' },
  sofa_02: { h: 0.42, lz: 0.05, kind: 'sofa' }, sofa_03: { h: 0.45, lz: 0.05, kind: 'sofa' }, Ottoman_01: { h: 0.62, kind: 'chair' }, wine_barrel_01: { h: 0.87, kind: 'barrel' },
};
function rng(seed) { let s = seed; return () => (s = (s * 16807) % 2147483647) / 2147483647; }

export class HospitalBuilder {
  constructor(ctx) {
    this.ctx = ctx; // { assets, world, decals, interact, groups, M, B, kM, hud }
    this.kit = new BuildKit(ctx.world);
    this.hangers = []; // 掛在牆上的東西，全部蓋好後由 snapHangers() 貼牆
    ctx.decals.holes = this.kit.holes;
    this.r = rng(1234);
    this.X = Q.makeMats2(ctx.M, ctx.B);
    // 自製模型（Blender）只有材質名稱 G_xxx，載入時換成遊戲裡的材質
    const X = this.X, B = ctx.B, sm = (color, roughness, metalness = 0) => new THREE.MeshStandardMaterial({ color, roughness, metalness });
    ctx.assets.shared = {
      G_porcelain: X.porcelain, G_chrome: B.chrome, G_steel: B.steel, G_rubber: B.rubber, G_rust: ctx.M.rusty, G_brass: sm(0xa8843e, 0.38, 1), G_stain: X.stainless, G_iron: sm(0x1b1a19, 0.55, 0.7),
      G_paint: X.cream, G_vinyl: B.vinyl, G_laminate: X.laminate, G_wood: ctx.M.wood, G_glass: B.glass, G_hose: sm(0x9c9478, 0.35), G_leather: sm(0x3a2313, 0.7), G_mattress: X.mattress, G_sheet: X.sheet, G_seat: ctx.M.wood,
    };
    Q.useModels(ctx.assets);
    this.anchors = { tvs: [], phones: [], ghostSpots: [], drops: [], glassDoors: [], knockDoors: [], dissolveDoors: [], lights: [], waters: [], moon: [], vend: [], screens: [], stairs: [] };
    this.doors = {};
    this.bakeLights = [];
    this.decalChecks = [];
    this.spots = []; // 任務道具候選點
  }

  // ======================= 基本工具 =======================
  y0(f) { return f * FH; }
  kb(f, mat, x0, x1, y0, y1, z0, z1, o = {}) {
    // 層架板（儲藏室、標本室）：伸手拿得到的高度記成候選點
    if (mat === 'steelShelf' && y1 - y0 < 0.1 && y1 > 0.55 && y1 < 1.6 && x1 - x0 > 0.8 && z1 - z0 > 0.3) this.spots.push({ f, x: (x0 + x1) / 2 + (Math.random() - 0.5) * (x1 - x0) * 0.5, z: (z0 + z1) / 2, y: y1, kind: 'shelf' });
    this.kit.box(f, mat, x0, x1, f * FH + y0, f * FH + y1, z0, z1, o);
  }
  prop(name, floor, x, z, rotY = 0, o = {}) {
    const m = this.ctx.assets.clone(name);
    if (!m) return null;
    const s = o.scale ?? 1;
    m.scale.setScalar(s);
    m.position.set(x, floor * FH + (o.y ?? 0), z);
    m.rotation.y = rotY;
    if (o.tilt) { m.rotation.z = o.tilt[0]; m.rotation.x = o.tilt[1]; }
    m.userData.cull = o.cull ?? true;
    if (USABLE[name] && Math.random() < USABLE[name]) m.userData.usable = name;
    if (name === 'vintage_radio_transceiver') m.userData.radio = true;
    if (SURF[name] && !o.tilt) { const sp = SURF[name], lz = (sp.lz ?? 0) * s; this.spots.push({ f: floor, x: x + lz * Math.sin(rotY), z: z + lz * Math.cos(rotY), y: (o.y ?? 0) + sp.h * s, kind: sp.kind }); } // 隨機靈異：自己在動的物品（每次遊玩隨機挑）
    this.ctx.groups[floor].add(m);
    if (WALL_MOUNT.test(name) && (o.y ?? 0) >= 0.9 && !o.tilt) this.hangers.push({ o: m, f: floor, b: BOUNDS[name], s });
    const b = BOUNDS[name];
    if (b && o.collide !== false) {
      const c = Math.abs(Math.cos(rotY)), sn = Math.abs(Math.sin(rotY));
      const sx = (b.max[0] - b.min[0]) * s, sz = (b.max[2] - b.min[2]) * s;
      const ex = (c * sx + sn * sz) / 2 * 0.9, ez = (sn * sx + c * sz) / 2 * 0.9;
      const cx = (b.max[0] + b.min[0]) / 2 * s, cz = (b.max[2] + b.min[2]) / 2 * s;
      const wx = x + cx * Math.cos(rotY) + cz * Math.sin(rotY), wz = z - cx * Math.sin(rotY) + cz * Math.cos(rotY);
      const y0 = floor * FH + (o.y ?? 0);
      if ((b.max[1] - b.min[1]) * s > 0.25) this.ctx.world.addBox(wx - ex, wx + ex, y0 + b.min[1] * s, y0 + b.max[1] * s, wz - ez, wz + ez, name);
    }
    return m;
  }
  add(floor, obj, x, y, z, rotY = 0, cull = true) { obj.position.set(x, floor * FH + y, z); obj.rotation.y = rotY; obj.userData.cull = cull; this.ctx.groups[floor].add(obj); return obj; }
  /** 程序道具＋旋轉後的碰撞盒（foot=[寬, 深, 高]） */
  put(floor, obj, x, z, rotY = 0, foot = null, y = 0) {
    this.add(floor, obj, x, y, z, rotY);
    if (foot && foot[2] >= 0.4 && foot[2] <= 1.3 && !y && !obj.getObjectsByProperty?.('isMesh', true).some((c) => c.material?.transparent || c.material?.transmission > 0)) this.spots.push({ f: floor, x, z, obj, kind: 'proc' }); // 推床、床邊桌、櫃子…
    if (foot) {
      const c = Math.abs(Math.cos(rotY)), s = Math.abs(Math.sin(rotY));
      this.solid(floor, x, z, c * foot[0] + s * foot[1], s * foot[0] + c * foot[1], foot[2], y);
    }
    return obj;
  }
  solid(floor, cx, cz, sx, sz, h = 1.2, y = 0) { this.ctx.world.addBox(cx - sx / 2, cx + sx / 2, floor * FH + y, floor * FH + y + h, cz - sz / 2, cz + sz / 2, 'prop'); }
  decalWall(type, floor, axis, at, side, a, y, w, h, rot = 0) {
    const off = 0.1 * side;
    const p = axis === 'x' ? new THREE.Vector3(a, floor * FH + y, at + off) : new THREE.Vector3(at + off, floor * FH + y, a);
    const n = axis === 'x' ? (side > 0 ? 'z+' : 'z-') : (side > 0 ? 'x+' : 'x-');
    this.ctx.decals.add(type, floor, p, n, w, h, rot);
  }
  decalFloor(type, floor, x, z, w, h, rot = 0) { this.ctx.decals.add(type, floor, new THREE.Vector3(x, floor * FH, z), 'y+', w, h, rot); }
  door(key, opts) {
    const d = new Door(this.ctx, opts);
    this.doors[key] = d;
    this.ctx.interact.addDoor(d, { onLocked: opts.onLocked });
    const f = opts.floor, w = opts.w ?? 1, h = opts.h ?? 2.1, fm = (!opts.metal && this.frameMat) || 'frame', k = this.kit, y0 = f * FH;
    // 門框內緣往門洞多凸 e：跟牆的切面在同一平面的話，手電筒一照就會閃（z-fighting）
    const e = 0.012, o = { solid: false, grime: false, uv: 1 }, a0 = opts.a - w / 2, a1 = opts.a + w / 2;
    const fr = (s0, s1, ya, yb) => (opts.axis === 'x' ? k.box(f, fm, s0, s1, y0 + ya, y0 + yb, opts.at - 0.13, opts.at + 0.13, o) : k.box(f, fm, opts.at - 0.13, opts.at + 0.13, y0 + ya, y0 + yb, s0, s1, o));
    fr(a0 - 0.07, a0 + e, 0, h + 0.07); fr(a1 - e, a1 + 0.07, 0, h + 0.07); fr(a0 + e, a1 - e, h - e, h + 0.07);
    return d;
  }
  note(floor, x, y, z, id, rotY = 0) {
    const g = new THREE.Group();
    const paper = new THREE.Mesh(new THREE.PlaneGeometry(0.21, 0.29), this.ctx.paperMat);
    paper.rotation.x = -Math.PI / 2; paper.rotation.z = rotY + (this.r() - 0.5) * 0.4; paper.receiveShadow = true;
    g.add(paper);
    this.add(floor, g, x, y + 0.004, z, 0, false);
    return this.ctx.interact.add({ type: 'note', id, pos: new THREE.Vector3(x, floor * FH + y, z), floor, label: this.noteLabel || '檢視病歷', icon: 'eye', size: 0.3, reach: 2.2, mesh: g, noOcclude: true });
  }
  info(floor, x, y, z, label, ev, size = 0.8) {
    return null; // 不再用文字提示「堵住了／鎖住了」，看得出來就好
    return this.ctx.interact.add({ type: 'info', pos: new THREE.Vector3(x, floor * FH + y, z), floor, label, icon: 'eye', size, reach: 2.8, noOcclude: true, action: () => this.ctx.onEvent(ev) });
  }
  // ---- 燈具（亮著的燈同時記錄成 Blender 烘焙燈位）----
  fluo(floor, x, z, rot = 0, broken = false, lit = false, power = 40) {
    const l = P.fluoLamp(this.ctx.B, lit ? this.ctx.B.tubeLit : this.ctx.B.tubeLight);
    this.add(floor, l, x, CEIL - 0.01, z, rot, false);
    if (broken) { l.rotation.z = 0.35; l.position.y -= 0.25; this.add(floor, P.hangingWires(this.ctx.B, 2, 0.4, Math.floor(x * 7 + z)), x - 0.5, CEIL, z); }
    if (lit) this.bakeLights.push({ floor, kind: 'area', p: [x, floor * FH + CEIL - 0.12, z], size: 0.75, power, color: [0.82, 0.97, 1.0], dir: [0, -1, 0] });
    return l;
  }
  exitSign(floor, x, y, z, rotY) {
    const e = P.exitSign(this.ctx.B); this.add(floor, e, x, y, z, rotY, false); this.hangers.push({ o: e, f: floor, sign: true, s: 1, b: { min: [-0.21, -0.08, -0.025], max: [0.21, 0.08, 0.025] } });
    this.bakeLights.push({ floor, kind: 'area', p: [x + Math.sin(rotY) * 0.04, floor * FH + y, z + Math.cos(rotY) * 0.04], size: 0.32, power: 2.2, color: [0.15, 1.0, 0.35], dir: [Math.sin(rotY), 0, Math.cos(rotY)] });
    return e;
  }
  hydrant(floor, x, z, rotY) {
    const h = P.hydrantBox(this.ctx.kM, this.ctx.B); this.add(floor, h, x, 0.35, z, rotY, false);
    const dx = Math.sin(rotY), dz = Math.cos(rotY);
    this.solid(floor, x + dx * 0.05, z + dz * 0.05, Math.abs(dz) * 0.72 + Math.abs(dx) * 0.2, Math.abs(dx) * 0.72 + Math.abs(dz) * 0.2, 1.3);
    this.bakeLights.push({ floor, kind: 'point', p: [x + dx * 0.1, floor * FH + 1.4, z + dz * 0.1], power: 1.6, color: [1.0, 0.07, 0.03] });
  }
  /** 地上的電池提燈（暖黃，烘焙成主要光源之一） */
  lantern(floor, x, z) {
    const g = new THREE.Group();
    const body = new THREE.MeshStandardMaterial({ color: 0x3a3a36, roughness: 0.6, metalness: 0.5 });
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.08, 0.1, 14), body); base.position.y = 0.05;
    const glass = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.12, 14), new THREE.MeshStandardMaterial({ color: 0xffe2b0, emissive: 0xffa85a, emissiveIntensity: 2.2, roughness: 0.3 }));
    glass.position.y = 0.16;
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.07, 0.04, 14), body); cap.position.y = 0.24;
    const handle = new THREE.Mesh(new THREE.TorusGeometry(0.05, 0.006, 6, 16, Math.PI), body); handle.position.y = 0.26;
    g.add(base, glass, cap, handle);
    g.traverse((o) => { if (o.isMesh) o.castShadow = false; });
    this.add(floor, g, x, 0, z, 0, false);
    this.bakeLights.push({ floor, kind: 'point', p: [x, floor * FH + 0.2, z], power: 18, color: [1.0, 0.6, 0.28] });
  }
  bakePoint(floor, x, y, z, power, color) { this.bakeLights.push({ floor, kind: 'point', p: [x, floor * FH + y, z], power, color }); }
  lightSpot(floor, x, y, z, color, intensity, mode = 'flicker', dist = 8) {
    const s = { floor, pos: new THREE.Vector3(x, floor * FH + y, z), color: new THREE.Color(color), intensity, mode, dist, level: mode === 'off' ? 0 : 1 };
    this.anchors.lights.push(s); return s;
  }
  moonShaft(floor, x, z, dirZ, w = 1.4) { this.anchors.moon.push({ floor, x, z, dirZ, w }); }
  scatterRoomDecals(floor, x0, x1, z0, z1, dens = 1, posters = true) {
    const r = this.r;
    const walls = [['x', z0, 1, x0, x1], ['x', z1, -1, x0, x1], ['z', x0, 1, z0, z1], ['z', x1, -1, z0, z1]];
    for (const [ax, at, side, a0, a1] of walls) {
      const len = a1 - a0, n = Math.max(1, Math.round(len / 2 * dens));
      for (let i = 0; i < n; i++) {
        const a = a0 + 0.6 + r() * (len - 1.2);
        const pick = r();
        if (pick < 0.35) this.decalWall(DECAL.leak, floor, ax, at, side, a, CEIL - 0.9 - r() * 0.3, 0.8 + r() * 0.8, 1.6 + r() * 0.6);
        else if (pick < 0.55) this.decalWall(DECAL.mold, floor, ax, at, side, a, CEIL - 0.4 - r() * 0.5, 0.8 + r(), 0.7 + r() * 0.6, r() * 6);
        else if (pick < 0.7) this.decalWall(DECAL.crack, floor, ax, at, side, a, 1.2 + r() * 1.4, 0.9 + r() * 0.6, 0.9 + r() * 0.6, r() * 6);
        else if (pick < 0.85) this.decalWall(DECAL.peel, floor, ax, at, side, a, 0.8 + r() * 1.6, 0.6 + r() * 0.8, 0.5 + r() * 0.6, r() * 6);
        else if (posters) this.decalWall([DECAL.posterA, DECAL.posterB, DECAL.posterC][Math.floor(r() * 3)], floor, ax, at, side, a, 1.55, 0.55, 0.55, (r() - 0.5) * 0.12);
        if (r() < 0.5) this.decalWall(DECAL.mold, floor, ax, at, side, a + (r() - 0.5), 0.25, 0.9, 0.45, r() * 6);
      }
    }
    const area = (x1 - x0) * (z1 - z0), nf = Math.round(area / 10 * dens);
    for (let i = 0; i < nf; i++) this.decalFloor(r() < 0.6 ? DECAL.stain : DECAL.puddle, floor, x0 + 0.5 + r() * (x1 - x0 - 1), z0 + 0.5 + r() * (z1 - z0 - 1), 0.8 + r() * 1.6, 0.8 + r() * 1.6, r() * 6);
  }
  ceilingDebris(floor, x0, x1, z0, z1, n = 4) {
    for (let i = 0; i < n; i++) {
      const t = P.ceilingTile(this.ctx.kM);
      t.rotation.set((this.r() - 0.5) * 0.5, this.r() * 3, (this.r() - 0.5) * 0.5);
      this.add(floor, t, x0 + this.r() * (x1 - x0), 0.02, z0 + this.r() * (z1 - z0), this.r() * 3);
    }
  }
  wallPanel(f, o, x, z, rot, len) { this.add(f, o, x, 0, z, rot); this.hangers.push({ o, f, s: 1, b: { min: [-len / 2, 1.39, 0], max: [len / 2, 1.61, 0.18] } }); }
  /** 這個位置底下沒有樓板（樓梯口、中庭） */
  overHole(floor, x, z, m = 0) { return (this.kit.holes[floor] || []).some((h) => x > h[0] - m && x < h[1] + m && z > h[2] - m && z < h[3] + m); }
  /**
   * 掛飾貼牆：外牆比隔間牆厚，照同一個數字擺會離牆十幾公分而浮在空中。
   * 找背後最近的牆面貼上去；背後是窗戶或開口就沿牆左右移到有牆的地方；出口燈沒有牆就用吊桿接到天花板。
   */
  snapHangers() {
    const lost = [], walls = this.ctx.world.boxes.filter((b) => b.tag !== 'prop' && b.maxY - b.minY > 0.15);
    for (const { o, f, b, s, sign } of this.hangers) {
      if (o.parent !== this.ctx.groups[f]) continue;
      const nx = Math.round(Math.sin(o.rotation.y) * 100) / 100, nz = Math.round(Math.cos(o.rotation.y) * 100) / 100;
      if (Math.max(Math.abs(nx), Math.abs(nz)) < 0.99) continue;
      const alongX = Math.abs(nz) > 0.5, n = alongX ? nz : nx, p = o.position, yc = p.y + ((b.min[1] + b.max[1]) / 2) * s, half = Math.min(0.5, ((b.max[0] - b.min[0]) / 2) * s * 0.9 + (b.max[2] > 0 ? 0.08 : 0)); // 實體掛飾要離窗框遠一點
      const back = (alongX ? p.z : p.x) + n * b.min[2] * s;
      const faceAt = (l) => { // 側向位置 l 背後的牆面
        let best = null;
        for (const w of walls) {
          if (yc < w.minY || yc > w.maxY || l < (alongX ? w.minX : w.minZ) || l > (alongX ? w.maxX : w.maxZ)) continue;
          const face = n > 0 ? (alongX ? w.maxZ : w.maxX) : (alongX ? w.minZ : w.minX), gap = (back - face) * n;
          if (gap > -0.2 && gap < 0.45 && (best === null || gap < (back - best) * n)) best = face;
        }
        return best;
      };
      const l0 = alongX ? p.x : p.z; let hit = null;
      for (const d of [0, 0.2, -0.2, 0.4, -0.4, 0.6, -0.6, 0.8, -0.8, 1, -1, 1.2, -1.2, 1.5, -1.5]) {
        if (sign && d) break;
        const a = faceAt(l0 + d - half), c = faceAt(l0 + d), e = faceAt(l0 + d + half);
        if (a !== null && a === c && c === e) { hit = [d, c]; break; }
      }
      if (hit) {
        const to = hit[1] + n * (0.006 - b.min[2] * s);
        if (alongX) { p.x += hit[0]; p.z = to; } else { p.z += hit[0]; p.x = to; }
      } else if (sign) {
        const top = f * FH + CEIL, y0 = p.y + b.max[1];
        for (const k of [-0.15, 0.15]) { const r = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, top - y0, 6), this.ctx.B.steel); r.position.set(k, b.max[1] + (top - y0) / 2, 0); o.add(r); }
      } else lost.push([f, o.name || o.children[0]?.name || o.userData.stream || '?', +p.x.toFixed(2), +(p.y - f * FH).toFixed(2), +p.z.toFixed(2)]);
    }
    this.anchors.noWall = lost;
  }
  papers(floor, x0, x1, z0, z1, n) { const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2; this.add(floor, Q.papers(this.ctx.B, n, x1 - x0, z1 - z0, Math.floor(x0 * 31 + z0 * 7 + floor * 101) + 1, (x, z) => this.overHole(floor, x + cx, z + cz, 0.2)), (x0 + x1) / 2, 0, (z0 + z1) / 2); }
  addBottles(f, x, z, n, y) {
    const mat = this.bottleMat || (this.bottleMat = new THREE.MeshPhysicalMaterial({ color: 0x5a3312, roughness: 0.1, transparent: true, opacity: 0.75 }));
    const geo = this.bottleGeo || (this.bottleGeo = new THREE.CylinderGeometry(0.035, 0.035, 0.14, 12));
    for (let i = 0; i < n * 5; i++) {
      const m = new THREE.Mesh(geo, mat);
      if (this.r() < 0.2) m.rotation.z = Math.PI / 2;
      this.add(f, m, x - 0.4 + this.r() * 0.8, y + 0.07, z - 0.15 + this.r() * 0.1);
    }
  }
  /** 樓層牆面大字（樓梯間樓層標示，噴漆模版字） */
  /** 紅漆手寫塗字（含往下流的漆痕），w＝寬度（公尺） */
  scrawl(floor, text, x, y, z, rotY, w = 2) {
    const c = document.createElement('canvas'); c.width = 1024; c.height = 320; const g = c.getContext('2d');
    const r = rng(text.length * 97 + Math.round(x * 13));
    g.font = `bold ${Math.min(210, 980 / text.length)}px "PingFang TC","Heiti TC","Noto Sans TC",sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillStyle = 'rgba(92,10,6,0.92)';
    g.save(); g.translate(512, 130); g.rotate(-0.04); g.fillText(text, 0, 0); g.restore();
    // 粗糙邊緣：用沒畫滿的筆劃再描一次
    g.globalAlpha = 0.5; g.fillText(text, 512 + 5, 136); g.globalAlpha = 1;
    // 流下的漆痕
    g.fillStyle = 'rgba(80,8,5,0.85)';
    for (let i = 0; i < 22; i++) { const px = 120 + r() * 784, len = 30 + r() * 130, wd = 3 + r() * 5; g.fillRect(px, 175 + r() * 20, wd, len); g.beginPath(); g.arc(px + wd / 2, 175 + len + 20, wd * 0.9, 0, 7); g.fill(); }
    // 斑駁
    g.globalCompositeOperation = 'destination-out';
    for (let i = 0; i < 900; i++) { g.globalAlpha = r() * 0.6; g.fillRect(r() * 1024, r() * 320, 2 + r() * 8, 1 + r() * 4); }
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, w * 0.3125), new THREE.MeshStandardMaterial({ map: t, transparent: true, roughness: 0.55, polygonOffset: true, polygonOffsetFactor: -2, depthWrite: false }));
    m.renderOrder = 1;
    return this.add(floor, m, x, y, z, rotY, true);
  }
  wallText(floor, text, x, y, z, rotY, size = 0.9, color = '#c9c4b4') {
    const c = document.createElement('canvas'); c.width = 256; c.height = 128; const g = c.getContext('2d');
    g.fillStyle = color; g.font = 'bold 96px "Helvetica Neue",Arial,sans-serif'; g.textAlign = 'center'; g.fillText(text, 128, 100);
    g.globalCompositeOperation = 'destination-out';
    for (let i = 0; i < 260; i++) { g.fillStyle = `rgba(0,0,0,${Math.random() * 0.8})`; g.fillRect(Math.random() * 256, Math.random() * 128, 2 + Math.random() * 10, 1 + Math.random() * 4); }
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
    const m = new THREE.Mesh(new THREE.PlaneGeometry(size * 2, size), new THREE.MeshStandardMaterial({ map: t, transparent: true, roughness: 0.9, polygonOffset: true, polygonOffsetFactor: -2 }));
    this.hangers.push({ o: m, f: floor, s: 1, b: { min: [-size * 0.6, -size * 0.3, 0], max: [size * 0.6, size * 0.3, 0] } });
    return this.add(floor, m, x, y, z, rotY, false);
  }

  // ======================= 結構 =======================
  exterior(f, windowsS, windowsN, windowsW, windowsE, o = {}) {
    const k = this.kit, ext = { mat: o.mat || 'wallA', lower: o.lower, h: FH, t: 0.3 };
    // 記錄外牆開口，給外觀模組（Exterior）做外牆皮與窗洞
    const rec = (face, list) => list.forEach((x) => { const w = typeof x === 'object' ? x : { a: x }; (this.extOpen = this.extOpen || []).push({ f, face, a: w.a, w: w.w ?? 1.6, sill: w.sill ?? 0.9, h: w.h ?? 2.3, noFrame: !!w.noFrame, balcony: !!w.balcony }); });
    rec('S', windowsS); rec('N', windowsN); rec('W', windowsW); rec('E', windowsE);
    const win = (a) => ({ a, w: 1.6, sill: 0.9, h: 2.3 });
    k.wall(f, 'x', -0.15, -0.3, W + 0.3, { ...ext, openings: windowsS.map((a) => (typeof a === 'object' ? a : win(a))) });
    k.wall(f, 'x', D + 0.15, -0.3, W + 0.3, { ...ext, openings: windowsN.map((a) => (typeof a === 'object' ? a : win(a))) });
    k.wall(f, 'z', -0.15, 0, D, { ...ext, openings: windowsW.map((a) => (typeof a === 'object' ? a : win(a))) });
    k.wall(f, 'z', W + 0.15, 0, D, { ...ext, openings: windowsE.map((a) => (typeof a === 'object' ? a : win(a))) });
    const addWin = (axis, at, list, side) => list.forEach((a) => {
      const aa = typeof a === 'object' ? a.a : a; if (typeof a === 'object' && (a.noFrame || a.balcony)) return;
      const y0 = f * FH;
      const [sx, sz] = axis === 'x' ? [1.7, 0.42] : [0.42, 1.7];
      const [cx, cz] = axis === 'x' ? [aa, at] : [at, aa];
      k.box(f, 'frame', cx - sx / 2, cx + sx / 2, y0 + 0.86, y0 + 0.92, cz - sz / 2, cz + sz / 2, { solid: false, grime: false, uv: 1 });
      if (o.boarded || (o.boardSome && this.r() < o.boardSome)) {
        for (let i = 0; i < 6; i++) {
          const pl = P.plank(this.ctx.kM, 1.85 + this.r() * 0.2);
          pl.rotation.z = (this.r() - 0.5) * 0.25;
          const yy = 1.0 + i * 0.23 + this.r() * 0.04;
          if (axis === 'x') this.add(f, pl, aa, yy, at + side * 0.18, 0, false);
          else this.add(f, pl, at + side * 0.18, yy, aa, Math.PI / 2, false);
        }
      } else {
        const g = new THREE.Group(), fr = this.ctx.B.steel;
        const bar = (w, h, x, y) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.04), fr); m.position.set(x, y, 0); g.add(m); };
        bar(1.6, 0.05, 0, 0.92); bar(1.6, 0.05, 0, 2.28); bar(0.05, 1.4, -0.78, 1.6); bar(0.05, 1.4, 0.78, 1.6); bar(0.04, 1.4, 0, 1.6); bar(1.6, 0.04, 0, 1.6);
        if (this.r() < 0.7) { const gl = new THREE.Mesh(new THREE.PlaneGeometry(0.74, 0.64), this.ctx.B.glass); gl.position.set(-0.39, 1.27, 0); g.add(gl); }
        if (axis === 'x') this.add(f, g, aa, 0, at, 0, false); else this.add(f, g, at, 0, aa, Math.PI / 2, false);
      }
    });
    addWin('x', -0.15, windowsS, 1); addWin('x', D + 0.15, windowsN, -1); addWin('z', -0.15, windowsW, 1); addWin('z', W + 0.15, windowsE, -1);
  }

  /**
   * 折返樓梯：f → f+1。side 'E'（x∈[42,48]）或 'W'（x∈[0,6]，鏡像）
   * 梯段底面是階梯狀梯板（不再是整塊平板），下層走到頂端不會穿過上層梯段
   * mode：'open' 可通行、'blocked' 往上被瓦礫堵死
   */
  stairs(f, side, mode = 'open', dress = {}) {
    const w = this.ctx.world, y0 = f * FH, half = FH / 2, steps = 12, run = 3.5 / steps, rise = half / steps;
    const X = (x) => (side === 'E' ? x : W - x);
    // 隨機靈異：東西從樓梯滾下來（從平台沿第一段樓梯滾到本層）
    if (f <= 6) this.anchors.stairs.push({ floor: f, side, bottom: new THREE.Vector3(X(43.5), y0, 14.3), top: new THREE.Vector3(X(43.5), y0 + half, 18.9) });
    const bx = (mat, xa, xb, ya, yb, za, zb, o) => { const a = X(xa), b = X(xb); this.kit.box(f, mat, Math.min(a, b), Math.max(a, b), ya, yb, za, zb, o); };
    const so = { solid: false, ray: true, uv: 1.2, grime: false, tint: 0.7 };
    for (let i = 0; i < steps; i++) {
      const za = 14.5 + i * run, ta = y0 + rise * (i + 1);
      bx('stair', 42.1, 44.9, Math.max(y0, ta - rise - 0.26), ta, za, za + run, so);
      bx('rustyK', 42.1, 44.9, ta - 0.015, ta + 0.004, za - 0.005, za + 0.035, { solid: false, grime: false, uv: 1 });
      const zb = 18 - (i + 1) * run, tb = y0 + half + rise * (i + 1);
      bx('stair', 45.1, 47.9, tb - rise - 0.26, tb, zb, zb + run, so);
      bx('rustyK', 45.1, 47.9, tb - 0.015, tb + 0.004, zb + run - 0.035, zb + run + 0.005, { solid: false, grime: false, uv: 1 });
    }
    const ra = [X(42.1), X(44.9)].sort((a, b) => a - b), rb = [X(45.1), X(47.9)].sort((a, b) => a - b);
    w.addRamp(ra[0], ra[1], 14.5, 18, 'z', 14.5, y0, 18, y0 + half);
    w.addRamp(rb[0], rb[1], 14.5, 18, 'z', 18, y0 + half, 14.5, y0 + FH);
    // 中間平台（底下加梁）
    bx('stair', 42, 48, y0 + half - 0.28, y0 + half, 18, 20, { solid: false, ray: true, uv: 2, grime: false, tint: 0.7 });
    const lf = [X(42), X(48)].sort((a, b) => a - b);
    w.addFlat(lf[0], lf[1], 18, 20, y0 + half);
    // 中央隔牆（剝落、霉斑）與兩側扶手
    bx('wallB', 44.9, 45.1, y0, y0 + FH, 14.5, 18, { uv: 2.4 });
    const rail = this.ctx.M.rusty;
    const railTo = (xa, za, ya, xb, zb, yb) => {
      const a = new THREE.Vector3(X(xa), ya, za), b = new THREE.Vector3(X(xb), yb, zb);
      const m = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, a.distanceTo(b), 8), rail);
      m.position.copy(a).add(b).multiplyScalar(0.5); m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize());
      m.castShadow = true; this.ctx.groups[f].add(m);
    };
    railTo(44.82, 14.5, y0 + 0.95, 44.82, 18, y0 + half + 0.95); railTo(45.18, 18, y0 + half + 0.95, 45.18, 14.5, y0 + FH + 0.95);
    railTo(42.12, 14.5, y0 + 0.95, 42.12, 18, y0 + half + 0.95); railTo(47.88, 18, y0 + half + 0.95, 47.88, 14.5, y0 + FH + 0.95);
    for (let i = 0; i <= 6; i++) { // 扶手立柱（只有中間一側，帶鏽）
      const t = i / 6; railTo(44.82, 14.5 + t * 3.5, y0 + t * half, 44.82, 14.5 + t * 3.5, y0 + t * half + 0.95);
    }
    // ---- 陰森佈置：平台壁燈（多數故障）、牆面髒污手印、樓層大字、垃圾、積水 ----
    const r = rng(f * 13 + (side === 'E' ? 3 : 7));
    const lx = X(45), ly = half + 2.15, lz = 19.82;
    const lamp = this.prop('industrial_wall_lamp', f, lx, lz, Math.PI, { y: ly, collide: false, cull: false });
    if (dress.lamp === 'flicker') this.lightSpot(f, lx, ly - 0.15, lz - 0.3, 0xffd2a0, 2.2, 'flicker', 7);
    if (dress.lamp === 'on') { this.lightSpot(f, lx, ly - 0.15, lz - 0.3, 0xffc890, 1.1, 'on', 6); this.bakePoint(f, lx, ly - 0.2, lz - 0.25, 9, [1.0, 0.72, 0.45]); }
    // 樓層大字：到達樓層（f+1）的數字噴在平台牆上，往上的箭頭
    const names = ['B1', '1F', '2F', '3F', '4F', '5F', '6F', 'RF'];
    this.wallText(f, '↑ ' + names[f + 1], X(45.9), half + 1.35, 19.84, Math.PI, 0.55);
    this.wallText(f, names[f], X(45), 1.9, 14.58, 0, 0.0001).visible = false;
    // 牆面：滲水、霉斑、拖行的血手印
    const wz = 19.99;
    const dz = (type, x, yy, ww, hh, rot = 0) => this.ctx.decals.add(type, f, new THREE.Vector3(X(x), y0 + yy, wz), 'z-', ww, hh, rot);
    dz(DECAL.leak, 43.2, half + 1.6, 1.3, 2.2); dz(DECAL.mold, 46.6, half + 2.3, 1.4, 1.0, r() * 6); dz(DECAL.mold, 44, half + 0.3, 1.6, 0.6, r() * 6);
    if (dress.hand) dz(DECAL.hand, 46.8, half + 1.2, 0.8, 0.8, 0.3);
    if (dress.graffiti) this.ctx.decals.add(DECAL.graffiti, f, new THREE.Vector3(X(44.89), y0 + 1.5, 16.4), side === 'E' ? 'x-' : 'x+', 1.5, 1.5);
    const cw = (type, yy, zz, ww, hh, rot = 0) => this.ctx.decals.add(type, f, new THREE.Vector3(X(45.11), y0 + yy, zz), side === 'E' ? 'x+' : 'x-', ww, hh, rot);
    cw(DECAL.leak, half + 2.0, 15.8, 1.2, 1.8); cw(DECAL.peel, half + 1.0, 17.0, 0.9, 0.7, r() * 6);
    // 平台垃圾與積水
    this.ctx.decals.add(r() < 0.5 ? DECAL.puddle : DECAL.stain, f, new THREE.Vector3(X(45 + (r() - 0.5) * 2), y0 + half, 19), 'y+', 1.6, 1.2, r() * 6);
    this.add(f, Q.papers(this.ctx.B, 7, 4.5, 1.4, f * 17 + 3), X(45), half + 0.002, 19.0);
    if (dress.junk === 'wheelchair') this.prop('wheelchair_01', f, X(46.2), 19.0, side === 'E' ? 2.1 : -2.1, { y: half, tilt: [0.0, 1.45], collide: false });
    if (dress.junk === 'gurney') { this.add(f, Q.gurney(this.X, this.ctx.B, 'sheet', f), X(43.6), half, 19.05, Math.PI / 2 + 0.15); }
    if (dress.junk === 'mattress') { const m = Q.mattress(this.X, 3); m.rotation.x = -1.2; this.add(f, m, X(47.2), half + 0.85, 19.6, 0.1); }
    if (dress.junk === 'bags') for (let i = 0; i < 4; i++) this.prop('trashbag', f, X(42.6 + r() * 1.8), 18.6 + r() * 1.1, r() * 6, { y: half, collide: false });
    this.add(f, P.hangingWires(this.ctx.B, 2, 0.9, f * 5 + 1), X(46), CEIL + half - 0.05 + 0.3, 19.2);
    if (mode === 'blocked') {
      const rb1 = P.rubble(this.ctx.kM, 26, 3.0, 3.2, 1.9, 77 + f); this.add(f, rb1, X(43.5), 0, 15.6);
      const rb2 = P.rubble(this.ctx.kM, 12, 2.8, 1.8, 1.1, 91 + f); this.add(f, rb2, X(44.6), half, 18.9);
      const sx = [X(42.1), X(44.9)].sort((a, b) => a - b);
      this.solid(f, (sx[0] + sx[1]) / 2, 15.3, sx[1] - sx[0], 2.0, 2.8);
      this.add(f, P.hangingWires(this.ctx.B, 4, 1.4, 55 + f), X(43.5), CEIL, 14.6);
      this.info(f, X(43.5), 1.0, 14.2, '瓦礫堵死了', 'blocked');
    }
  }

  /** 頂層樓梯井護欄（沒有再往上的樓梯時，避免從梯井洞口掉下去） */
  stairTop(f, side) {
    const X = (x) => (side === 'E' ? x : W - x);
    const bx = (mat, xa, xb, ya, yb, za, zb, o) => { const a = X(xa), b = X(xb); this.kb(f, mat, Math.min(a, b), Math.max(a, b), ya, yb, za, zb, o); };
    bx('wallB', 44.9, 45.1, 0, 1.05, 14.5, 18, { uv: 2.4 });
    bx('rustyK', 42.05, 45, 0.95, 1.05, 14.45, 14.55, { uv: 1 });
    for (let x = 42.2; x < 45; x += 0.55) bx('rustyK', x - 0.02, x + 0.02, 0, 0.95, 14.48, 14.52, { solid: false, uv: 1 });
    this.solid(f, X(43.5), 14.5, 2.9, 0.12, 1.05);
  }

  /** 走廊坍塌／路障：完全擋住，玩家必須從房間繞 */
  blockade(f, x, seed = 1, kind = 'collapse', z0 = 8.5, z1 = 11.5) {
    const zc = (z0 + z1) / 2, r = rng(seed * 11 + 5);
    const rb = P.rubble(this.ctx.kM, 20, 2.4, z1 - z0, 1.6, seed); this.add(f, rb, x, 0, zc, 0, false);
    if (kind === 'collapse' || kind === 'beds') {
      this.prop('old_bed_frame', f, x - 0.6, zc - 0.3, Math.PI / 2 + 0.3, { tilt: [1.3, 0], y: 0.45, collide: false, cull: false });
      this.prop('wheelchair_01', f, x + 0.9, zc + 0.8, 2.6, { tilt: [0.4, 1.2], y: 0.3, collide: false, cull: false });
      this.prop('plastic_monobloc_chair_01', f, x + 1.1, zc - 0.9, 1, { tilt: [1.5, 0], y: 0.3, collide: false });
    }
    if (kind === 'tables') {
      for (let i = 0; i < 3; i++) { const t = Q.cafeteriaTable(this.X, this.ctx.B); t.rotation.set((r() - 0.5) * 1.2, r() * 3, 1.2 + r() * 0.4); this.add(f, t, x + (r() - 0.5) * 1.2, 0.5 + i * 0.25, zc + (r() - 0.5) * 2, t.rotation.y, false); }
      const vm = Q.vendingMachine(this.X, this.ctx.B, false); vm.rotation.set(0, 0.4, -1.35); this.add(f, vm, x + 0.6, 0.45, zc, 0.4, false);
    }
    // 懸垂的天花板骨架、斷裂的礦纖板與電線
    for (let i = 0; i < 3; i++) { const t = P.ceilingTile(this.ctx.kM); t.rotation.set(0.6 + r() * 0.6, r() * 3, (r() - 0.5)); this.add(f, t, x + (r() - 0.5) * 2, CEIL - 0.4 - r() * 0.8, zc + (r() - 0.5) * 2); }
    this.add(f, P.hangingWires(this.ctx.B, 5, 1.6, seed * 3), x, CEIL, zc);
    this.ceilingDebris(f, x - 3, x + 3, z0 + 0.2, z1 - 0.2, 6);
    this.solid(f, x, zc, 1.8, z1 - z0 + 0.2, 2.6);
    this.info(f, x - 1.4, 1.0, zc, '走廊被堵死了', 'corridorBlocked');
    this.info(f, x + 1.4, 1.0, zc, '走廊被堵死了', 'corridorBlocked');
  }

  /** 樓板：每層扣掉樓梯洞（東梯 B1～6F 通到頂樓；西梯 B1～5F 通到 6F） */
  slabs() {
    const k = this.kit;
    k.slab(0, [0, W, 0, D], [], 'conc', null, { uv: 3.5 });
    k.slab(1, [0, W, 0, D], [SE, SW], 'floorLobby', 'concCeil', { uv: 4.5 });
    for (let f = 2; f <= 6; f++) k.slab(f, [0, W, 0, D], [SE, SW], 'floorLino', 'ceiling');
    k.slab(ROOF, [-0.3, W + 0.3, -0.3, D + 0.3], [SE], 'roof', 'ceiling', { uv: 3 });
    // 屋外地面改由 Exterior 建立
  }

  /**
   * 醫院標準樓層骨架：中央走廊 z∈[8.5,11.5]、南側房間 x∈[0,42]、北側房間 x∈[6,42]、
   * 西梯廳 x∈[0,6]×z∈[11.5,14.5]、東梯廳 x∈[42,48]×z∈[8.5,14.5]、東南角公共廁所
   * south/north：[{ x0, x1, door: 門中心 x（null＝無門）, dw, floor, key, locked, metal, glass, open }]
   * links：房間之間的連通門 [{ x: 隔牆 x, side: 'S'|'N', a: 門中心 z, locked }]
   */
  skeleton(f, c) {
    const k = this.kit, wall = c.wall || 'wallA', lower = c.lower || 'wallB';
    const winsFor = (rm) => { const len = rm.x1 - rm.x0, n = Math.max(1, Math.round(len / 6)); return Array.from({ length: n }, (_, i) => rm.x0 + (i + 0.5) * len / n); };
    let winS = c.winS ?? c.south.flatMap((rm) => (rm.noWin ? [] : winsFor(rm)));
    // 陽台：把該處的窗改成落地門洞（外觀模組會加陽台板與欄杆）
    if (c.balcony) winS = [...winS.filter((a) => !c.balcony.some((bx) => Math.abs((a.a ?? a) - bx) < 2.2)), ...c.balcony.map((bx) => ({ a: bx, w: 1.1, sill: 0, h: 2.25, balcony: true }))];
    const winN = c.winN ?? c.north.flatMap((rm) => (rm.noWin ? [] : winsFor(rm)));
    this.exterior(f, winS, winN, c.winW ?? [{ a: 10, w: 1.4, sill: 0.9, h: 2.4 }], c.winE ?? [], { mat: wall, boarded: c.boarded, boardSome: c.boardSome ?? 0.3 });
    const dop = (rm) => [{ a: rm.door, w: rm.dw ?? 1, h: rm.dh ?? (rm.dw > 1.2 ? 2.4 : 2.15) }, ...(rm.door2 != null ? [{ a: rm.door2, w: 1 }] : [])];
    k.wall(f, 'x', 8.5, 0, 42, { mat: wall, lower, openings: c.south.filter((rm) => rm.door != null).flatMap(dop) });
    k.wall(f, 'x', 11.5, 6, 42, { mat: wall, lower, openings: c.north.filter((rm) => rm.door != null).flatMap(dop) });
    k.wall(f, 'x', 11.5, 0, 6, { mat: wall, lower, openings: [{ a: 3, w: 3.4, h: 2.6 }] });
    k.wall(f, 'z', 6, 11.5, D, { mat: wall, lower });
    k.wall(f, 'z', 42, 11.5, D, { mat: wall, lower });
    k.wall(f, 'z', 42, 0, 8.5, { mat: wall, lower });
    k.wall(f, 'x', 8.5, 42, W, { mat: wall, lower, openings: [{ a: 45, w: 1 }] });
    const links = c.links || [];
    (this.corr = this.corr || {})[f] = { south: c.south, north: c.north, links };
    const dividers = (list, z0, z1, sideKey) => {
      for (let i = 1; i < list.length; i++) {
        const x = list[i].x0; if (Math.abs(list[i - 1].x1 - x) > 0.01) continue;
        if (list[i].noDivider) continue;
        const ops = links.filter((l) => l.side === sideKey && Math.abs(l.x - x) < 0.01).map((l) => ({ a: l.a, w: l.w ?? 1, h: l.h }));
        k.wall(f, 'z', x, z0, z1, { mat: list[i].wall || wall, lower: list[i].lower ?? lower, openings: ops });
      }
    };
    dividers(c.south, 0, 8.5, 'S'); dividers(c.north, 11.5, D, 'N');
    // 地坪
    k.overlay(f, 'floorConc', 42.05, W - 0.05, 8.55, 14.45);
    k.overlay(f, 'floorConc', 0.05, 5.95, 11.55, 14.45);
    for (const rm of c.south) if (rm.floor) k.overlay(f, rm.floor, rm.x0 + 0.1, rm.x1 - 0.1, 0.1, 8.4, { uv: rm.floorUv });
    for (const rm of c.north) if (rm.floor) k.overlay(f, rm.floor, rm.x0 + 0.1, rm.x1 - 0.1, 11.6, D - 0.1, { uv: rm.floorUv });
    // 門
    const mk = (rm, south) => {
      if (rm.door == null || rm.noDoor || (rm.dw ?? 1) > 1.2) return null;
      return this.door(rm.key || `d${f}${south ? 's' : 'n'}${rm.x0}`, { floor: f, axis: 'x', at: south ? 8.5 : 11.5, a: rm.door, into: south ? -1 : 1, locked: !!rm.locked, metal: !!rm.metal, glass: rm.glass ?? !rm.metal });
    };
    c.south.forEach((rm) => (rm.doorObj = mk(rm, true)));
    c.north.forEach((rm) => (rm.doorObj = mk(rm, false)));
    for (const [list, south] of [[c.south, true], [c.north, false]]) for (const rm of list) if (rm.door2 != null)
      this.door((rm.key || `d${f}${rm.x0}`) + '_2', { floor: f, axis: 'x', at: south ? 8.5 : 11.5, a: rm.door2, into: south ? -1 : 1, glass: rm.glass ?? true });
    for (const l of links) if (!l.noDoor) l.doorObj = this.door(l.key || `l${f}${l.side}${l.x}`, { floor: f, axis: 'z', at: l.x, a: l.a, into: l.into ?? 1, locked: !!l.locked, glass: false });
    // 房號牌
    for (const rm of c.south) if (rm.door != null && !rm.noPlate) this.decalWall(DECAL.plate, f, 'x', 8.5, 1, rm.door + 0.9, 1.75, 0.3, 0.3);
    for (const rm of c.north) if (rm.door != null && !rm.noPlate) this.decalWall(DECAL.plate, f, 'x', 11.5, -1, rm.door - 0.9, 1.75, 0.3, 0.3);
    // 梯廳：安全門燈、防火門框、電梯
    this.exitSign(f, 3, 2.75, 11.65, 0);
    this.exitSign(f, 42.15, 2.75, 10, Math.PI / 2);
    for (const x of [1.2, 4.8]) k.box(f, 'frame', x - 0.04, x + 0.04, f * FH, f * FH + 2.6, 11.38, 11.62, { solid: false, grime: false, uv: 1 });
    this.add(f, Q.elevatorDoors(this.X, this.ctx.B, f % 2 ? 0.18 : 0.06), 47.83, 0, 10.6, -Math.PI / 2, false);
    this.solid(f, 47.8, 10.6, 0.2, 1.5, 2.3);
    this.wallText(f, (this.floorNames || FLOOR_NAMES)[f].split(' ')[0], 47.82, 2.75, 12.6, -Math.PI / 2, 0.42);
    this.wallText(f, (this.floorNames || FLOOR_NAMES)[f].split(' ')[0], 0.18, 2.75, 12.9, Math.PI / 2, 0.42);
    // 消防栓
    if (c.hydrant !== false) this.hydrant(f, c.hydrant ?? 19.5, 8.62, 0);
  }

  /** 走廊日光燈（亮著的位置做烘焙光源）＋走廊雜物 */
  corridorLights(f, lit, broken = [], flick = null) {
    for (let x = 3; x < 42; x += 6) this.fluo(f, x, 10, Math.PI / 2, broken.includes(x), lit.includes(x));
    this.fluo(f, 45, 11.5, 0, false, lit.includes(45));
    if (flick != null) this.lightSpot(f, flick, CEIL - 0.45, 10, 0xd8f0ff, 7, 'flicker', 7);
  }

  /** 公共衛浴（東南角 x∈[42,48]×z∈[0,8.5]） */
  /** 廁所隔間：rot 是隔間門朝向（0＝門朝 +z）；附隔板碰撞 */
  stall(f, x, z, rot, open = 0.6, o = {}) {
    const st = Q.toiletStall(this.X, this.ctx.B, this.ctx.M, open);
    this.put(f, st, x, z, rot);
    const c = Math.round(Math.cos(rot)), sn = Math.round(Math.sin(rot));
    const w = (lx, lz) => [x + lx * c + lz * sn, z - lx * sn + lz * c];
    { const [tx, tz] = w(0, -0.32); this.spots.push({ f, x: tx, z: tz, obj: st, kind: 'toilet' }); }
    for (const lx of [-0.5, 0.5]) { const [px, pz] = w(lx, 0); this.solid(f, px, pz, sn ? 1.5 : 0.08, sn ? 0.08 : 1.5, 2.0); }
    { const [px, pz] = w(0.37, 0.75); this.solid(f, px, pz, sn ? 0.06 : 0.26, sn ? 0.26 : 0.06, 2.0); }
    return st;
  }

  /** 洗手台＋鏡子（貼牆，rot＝面向） */
  sinkAt(f, x, z, rot, mirror = true, r = Math.random) {
    this.put(f, Q.sink(this.X, this.ctx.B), x, z, rot, [0.6, 0.45, 0.9]);
    if (!mirror) return;
    const sx = Math.sin(rot), sz = Math.cos(rot);
    const mir = new THREE.Mesh(new THREE.PlaneGeometry(0.6, 0.8), this.ctx.mirrorMat); this.add(f, mir, x - sx * 0.0 + sx * 0.01, 1.55, z + sz * 0.01, rot);
    if (Math.abs(sx) > 0.5) this.decalWall(DECAL.crack, f, 'z', x - sx * 0.02, Math.sign(sx), z, 1.55, 0.6, 0.7, r() * 6);
    else this.decalWall(DECAL.crack, f, 'x', z - sz * 0.02, Math.sign(sz), x, 1.55, 0.6, 0.7, r() * 6);
  }

  /** 小便斗（貼東牆，面向西） */
  urinal(f, x, z) {
    const X = this.X, g = new THREE.Group();
    const bowl = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.13, 0.6, 16, 1, false, Math.PI, Math.PI).scale(1, 1, 0.9), X.porcelain); bowl.position.set(0, 0.85, 0); g.add(bowl);
    const back = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.7, 0.05), X.porcelain); back.position.set(0, 0.88, -0.02); g.add(back);
    const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.5, 8), this.ctx.B.chrome); pipe.position.set(0, 1.45, 0.02); g.add(pipe);
    this.add(f, g, x, 0, z, -Math.PI / 2);
    this.solid(f, x - 0.1, z, 0.3, 0.4, 1.2);
  }

  /** 淋浴間（東牆，z0～z1 一格） */
  shower(f, z0, z1, r) {
    const B = this.ctx.B, zc = (z0 + z1) / 2;
    for (const zz of [z0, z1]) this.kb(f, 'tile', 46.1, 47.75, 0, 2.0, zz - 0.04, zz + 0.04, { uv: 1.2 });
    const head = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.03, 0.05, 12), B.chrome); this.add(f, head, 47.55, 2.05, zc, 0, false);
    const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.3, 6).rotateZ(Math.PI / 2), B.chrome); this.add(f, arm, 47.62, 2.1, zc, 0, false);
    const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, z1 - z0, 6).rotateX(Math.PI / 2), B.chrome); this.add(f, rod, 46.12, 2.05, zc, 0, false);
    if (r() < 0.75) this.add(f, P.curtain(B, (z1 - z0) * (0.35 + r() * 0.5), 1.8), 46.15, 0.22, z0 + 0.4 + r() * 0.3, Math.PI / 2);
    this.decalFloor(DECAL.mold, f, 47, zc, 1.2, 1.2, r() * 6);
  }

  /** 公共衛浴（東南角 x∈[42,48]×z∈[0,8.5]，門在北牆 x=45）：每層配置不同 */
  bathroom(f, seed = 1) {
    const k = this.kit, r = rng(seed * 7 + 3), B = this.ctx.B;
    k.overlay(f, 'floorBath', 42.1, 47.9, 0.1, 8.4, { uv: 1.2 });
    for (const [ax, at, a0, a1] of [['x', 0.25, 42.1, 47.9], ['z', 42.25, 0.1, 8.4], ['z', 47.75, 0.1, 8.4], ['x', 8.25, 42.1, 47.9]]) this.cladTile(f, ax, at, a0, a1, f === 6 ? 1.4 : 2.0);
    const v = (f - 2) % 5;
    if (v === 0) {
      // 2F 病房：西牆洗手台、東牆 4 間隔間、入口遮擋牆
      for (let i = 0; i < 3; i++) this.sinkAt(f, 42.32, 1.6 + i * 1.5, Math.PI / 2, true, r);
      for (let i = 0; i < 4; i++) this.stall(f, 47.0, 0.85 + i * 1.04, -Math.PI / 2, i === 2 ? 0 : 0.25 + r() * 1.1);
      this.kb(f, 'tile', 45.9, 47.9, 0, 2.1, 6.35, 6.47, { uv: 1.2 });
      this.prop('plastic_broom', f, 42.6, 7.7, Math.PI / 2, { collide: false });
      this.prop('bleach_bottle', f, 43.1, 8.0, 0.3);
    } else if (v === 1) {
      // 3F 手術部：南牆一排 5 間、東牆洗手台，牆角堆著手術袍
      for (let i = 0; i < 5; i++) this.stall(f, 42.8 + i * 1.04, 1.0, 0, i === 0 ? 1.5 : 0.2 + r() * 1.0);
      for (let i = 0; i < 3; i++) this.sinkAt(f, 47.68, 3.9 + i * 1.3, -Math.PI / 2, i !== 1, r);
      this.add(f, Q.coveredBody(this.X, this.X.sheet, 0.4, 0), 42.9, 0.02, 6.8, 0.6);
      this.prop('metal_trash_can', f, 43.2, 4.0, Math.PI / 2, { scale: 0.6 });
    } else if (v === 2) {
      // 4F 加護病房：東牆 3 間淋浴間（浴簾）、西牆 2 間隔間＋洗手台、淋浴椅
      for (let i = 0; i < 3; i++) this.shower(f, 0.3 + i * 1.6, 1.9 + i * 1.6, r);
      for (let i = 0; i < 2; i++) this.stall(f, 43.0, 1.0 + i * 1.04, Math.PI / 2, 0.3 + r());
      for (let i = 0; i < 2; i++) this.sinkAt(f, 42.32, 4.6 + i * 1.4, Math.PI / 2, true, r);
      this.prop('plastic_monobloc_chair_01', f, 46.9, 2.7, -Math.PI / 2 + 0.3);
      this.prop('wheelchair_01', f, 45.2, 6.6, 2.4);
    } else if (v === 3) {
      // 5F 員工區：東牆小便斗、西牆 3 間隔間、北牆洗手台
      for (let i = 0; i < 4; i++) { this.urinal(f, 47.7, 1.4 + i * 0.95); if (i) this.kb(f, 'tile', 47.25, 47.75, 0.5, 1.6, 0.93 + i * 0.95 - 0.02, 0.93 + i * 0.95 + 0.02, { solid: false, uv: 1 }); }
      for (let i = 0; i < 3; i++) this.stall(f, 43.0, 1.0 + i * 1.04, Math.PI / 2, i === 1 ? 0 : 0.4 + r());
      this.sinkAt(f, 43.3, 8.18, Math.PI, true, r); this.sinkAt(f, 46.7, 8.18, Math.PI, true, r);
      this.prop('WetFloorSign_01', f, 45.6, 5.2, 0.7);
      this.prop('plastic_broom', f, 47.5, 7.2, -Math.PI / 2, { collide: false });
    } else {
      // 6F 精神科：沒有門的隔間、鋼製洗手槽、拿掉鏡子只留不鏽鋼板、牆上指甲抓痕
      for (let i = 0; i < 3; i++) this.stall(f, 47.0, 1.0 + i * 1.04, -Math.PI / 2, 1.6);
      this.kb(f, 'steelShelf', 42.25, 42.85, 0, 0.88, 2.0, 5.2, { uv: 1 });
      this.kb(f, 'frame', 42.25, 42.9, 0.88, 0.95, 1.95, 5.25, { solid: false, uv: 1, grime: false });
      for (const z of [2.6, 4.6]) this.kb(f, 'steelShelf', 42.25, 42.3, 1.25, 1.95, z - 0.3, z + 0.3, { solid: false, uv: 1 });
      for (let i = 0; i < 4; i++) this.decalWall(DECAL.scratch, f, 'x', 8.25, -1, 43 + r() * 4, 0.6 + r() * 1.2, 0.8, 0.8, r() * 6);
      this.decalWall(DECAL.hand, f, 'z', 47.72, -1, 5.8, 1.3, 0.8, 0.8);
      this.decalFloor(DECAL.puddle, f, 45, 3.5, 3.2, 3.0, r());
      this.prop('vintage_suitcase', f, 44.6, 6.8, 0.4, { scale: 0.5, collide: false });
    }
    this.decalFloor(DECAL.puddle, f, 44.4 + r() * 2, 2 + r() * 4, 1.4, 2.0, r());
    this.scatterRoomDecals(f, 42, W, 0, 8.5, 1.4, false);
    this.papers(f, 43.2, 45.8, 3.6, 7, 5);
  }

  // ======================= 房間佈景 =======================
  /** 病房：床頭靠外牆、床間圍簾、床頭櫃、點滴架、床上桌、氧氣面板、牆上電視、輪椅與雜物 */
  ward(f, x0, x1, south, beds = 3, seed = 1, o = {}) {
    const r = rng(seed * 97 + f * 7), B = this.ctx.B, X = this.X;
    const z0 = south ? 0 : 11.5, z1 = south ? 8.5 : D, s = south ? 1 : -1, outer = south ? 0.15 : D - 0.15, rot = south ? 0 : Math.PI;
    const len = x1 - x0, xs = beds === 1 ? [x0 + len * 0.45] : Array.from({ length: beds }, (_, i) => x0 + 1.0 + i * (len - 2.0) / (beds - 1));
    xs.forEach((bx, i) => {
      const bz = outer + s * 1.25;
      if (o.empty && r() < 0.4) { this.decalFloor(DECAL.stain, f, bx, bz, 1.2, 2, r()); return; }
      const tipped = o.chaos && r() < 0.35;
      this.prop('old_bed_frame', f, bx + (r() - 0.5) * 0.15, bz, rot + (r() - 0.5) * (tipped ? 0.9 : 0.15), tipped ? { tilt: [0.12, 0], collide: true } : {});
      if (!tipped && r() < 0.8) { const m = Q.bedding(X, seed * 5 + i); this.add(f, m, bx, 0.44, bz, rot + (r() - 0.5) * 0.08); }
      this.wallPanel(f, Q.oxygenPanel(X, B, 1.2), bx, outer + s * 0.05, rot, 1.2);
      if (r() < 0.75) this.prop(r() < 0.5 ? 'painted_wooden_nightstand' : 'ClassicNightstand_01', f, bx + 0.85, outer + s * 0.45, rot + (r() - 0.5) * 0.3);
      if (r() < 0.5) this.add(f, P.ivStand(B), bx - 0.7, 0, outer + s * 0.6);
      if (r() < 0.45) this.put(f, Q.overbedTable(X, B), bx - 0.2, bz + s * 1.42, rot + (r() - 0.5) * 0.6, [0.85, 0.45, 0.9]);
      if (r() < 0.25) this.put(f, Q.monitorStand(X, B), bx - 0.75, outer + s * 0.5, rot, [0.4, 0.4, 1.6]);
      if (i < xs.length - 1 && r() < 0.8) { const cx = (bx + xs[i + 1]) / 2; this.add(f, P.curtain(B, 2.3, 2.25), cx, 0.25, bz, Math.PI / 2); }
    });
    if (r() < 0.6) this.prop('television_02', f, x0 + 0.35, z0 + (z1 - z0) / 2, Math.PI / 2, { y: 2.05, collide: false });
    if (r() < 0.5) this.prop('wheelchair_01', f, x1 - 1.0, south ? 6.0 : 14.0, r() * 6);
    if (r() < 0.6) this.prop(r() < 0.5 ? 'plastic_monobloc_chair_01' : 'SchoolChair_01', f, x0 + 1.4 + r() * (len - 2.8), south ? 5.6 : 14.4, r() * 6, r() < 0.3 ? { tilt: [1.5, 0], y: 0.28, collide: false } : {});
    if (r() < 0.5) this.prop('vintage_crutches_01', f, x1 - 0.3, south ? 3 : 17, -Math.PI / 2, { tilt: [0.12, 0], collide: false });
    if (r() < 0.5) this.prop('cardboard_box_01', f, x0 + 0.5, south ? 7.4 : 12.6, r() * 3);
    if (r() < 0.4) this.prop('vintage_suitcase', f, x1 - 0.6, south ? 7.6 : 12.4, r() * 3, { scale: 0.5 });
    this.papers(f, x0 + 0.5, x1 - 0.5, z0 + 3, z1 - 1, 8 + Math.floor(r() * 10));
    this.scatterRoomDecals(f, x0, x1, z0, z1, 0.8, false);
    this.ceilingDebris(f, x0 + 1, x1 - 1, z0 + 1, z1 - 1, 2 + Math.floor(r() * 3));
    for (const wx of (o.wins ?? [x0 + len / 2])) this.moonShaft(f, wx, south ? 0.2 : D - 0.2, south ? 1 : -1, 1.5);
  }

  /** 辦公室／醫師室 */
  office(f, x0, x1, z0, z1, seed = 1, o = {}) {
    const r = rng(seed * 31 + f), B = this.ctx.B, X = this.X;
    const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, back = o.back ?? (z0 < 9 ? 1 : -1); // 桌子靠哪側
    const dz = back > 0 ? z0 + 2.2 : z1 - 2.2;
    this.prop('metal_office_desk', f, cx, dz, back > 0 ? 0 : Math.PI);
    this.prop(r() < 0.5 ? 'SchoolChair_01' : 'dining_chair_02', f, cx + 0.2, dz + (back > 0 ? 0.9 : -0.9), (back > 0 ? 0 : Math.PI) + (r() - 0.5) * 0.8);
    this.prop('desk_lamp_arm_01', f, cx - 0.7, dz, 0.4, { y: 0.79, collide: false });
    this.prop(r() < 0.5 ? 'binder_notebook' : 'office_notepads', f, cx + 0.3, dz, r() * 3, { y: 0.79, collide: false });
    if (r() < 0.6) { const ph = P.rotaryPhone(B, true); this.add(f, ph, cx + 0.75, 0.79, dz, Math.PI + 0.3); }
    this.prop('drawer_cabinet', f, x0 + 0.62, (z0 + z1) / 2 + 1, Math.PI / 2);
    this.prop('wooden_bookshelf_worn', f, x1 - 0.32, cz, -Math.PI / 2);
    if (r() < 0.6) this.prop('vintage_wooden_drawer_01', f, x0 + 2.4, back > 0 ? z0 + 0.6 : z1 - 0.6, back > 0 ? 0 : Math.PI, { scale: 0.8 });
    if (r() < 0.5) this.prop('standing_chalkboard_01', f, x1 - 1.3, back > 0 ? z1 - 1.5 : z0 + 1.5, r() * 3);
    this.prop('wall_clock', f, cx, back > 0 ? z0 + 0.16 : z1 - 0.16, back > 0 ? 0 : Math.PI, { y: 2.3, collide: false });
    if (r() < 0.7) this.prop('metal_trash_can', f, x0 + 0.5, back > 0 ? z1 - 0.8 : z0 + 0.8, 0, { scale: 0.5 });
    if (r() < 0.5) this.add(f, Q.xrayViewer(X, B, false), x0 + 0.12, 0, cz - 1.2, Math.PI / 2);
    this.papers(f, x0 + 0.5, x1 - 0.5, z0 + 0.5, z1 - 0.5, 18);
    this.scatterRoomDecals(f, x0, x1, z0, z1, 0.8, true);
    this.ceilingDebris(f, x0 + 1, x1 - 1, z0 + 1, z1 - 1, 2);
  }

  /** 倉庫：依 o.kind 有不同用途（linen 布草、sterile 無菌耗材、equip 器材、janitor 清潔、effects 病患遺物、records 病歷檔案、gas 氣瓶） */
  storage(f, x0, x1, z0, z1, seed = 1, o = {}) {
    const r = rng(seed * 53 + f), B = this.ctx.B, X = this.X, south = z0 < 9, s = south ? 1 : -1;
    const outerZ = south ? z0 + 0.35 : z1 - 0.35, rotOut = south ? 0 : Math.PI, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
    const pick = (a) => a[Math.floor(r() * a.length)];
    const along = (fn, step = 1.05) => { for (let x = x0 + 0.7; x < x1 - 0.6; x += step) fn(x); };
    const side = (fn, step = 0.95) => { for (let z = z0 + 1.2; z < z1 - 1.0; z += step) fn(z); };
    const kind = o.kind || 'general';
    if (kind === 'linen') {
      along((x) => { this.prop('painted_wooden_shelves', f, x, outerZ - s * 0.2, rotOut); for (const y of [0.32, 0.72]) if (r() < 0.8) this.add(f, new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.1 + r() * 0.12, 0.3), X.sheet), x, y + 0.07, outerZ - s * 0.02, r() * 0.2, false); }, 0.6);
      for (let i = 0; i < 3; i++) this.put(f, Q.linenCart(X, B, seed + i), x0 + 1.3 + i * 1.3, cz + (r() - 0.5) * 1.5, r() * 0.6, [0.65, 0.95, 1.0]);
      for (let i = 0; i < 3; i++) { const h = Q.coveredBody(X, X.sheet, r(), 0); h.scale.set(0.6, 0.5, 0.5); this.add(f, h, x0 + 1 + r() * (x1 - x0 - 2), 0.02, cz + s * (1.5 + r() * 1.5), r() * 6); }
      side((z) => this.prop('worn_metal_rack', f, x1 - 0.35, z, -Math.PI / 2), 1.0);
    } else if (kind === 'sterile') {
      along((x) => { this.prop('steel_frame_shelves_02', f, x, outerZ, rotOut); for (const y of [0.42, 1.02, 1.62]) if (r() < 0.75) this.prop('medical_box', f, x, outerZ, r() * 0.3, { y, collide: false }); }, 0.7);
      side((z) => { this.prop('steel_frame_shelves_02', f, x1 - 0.3, z, -Math.PI / 2); if (r() < 0.6) this.prop('medical_box', f, x1 - 0.3, z, Math.PI / 2, { y: 1.02, collide: false }); }, 0.7);
      this.prop('industrial_storage_cart', f, cx - 0.3, cz, Math.PI / 2);
      this.prop('tool_cart', f, cx - 0.6, cz + s * 2.4, 0.3);
      for (let i = 0; i < 6; i++) this.prop('medical_box', f, x0 + 0.8 + r() * (x1 - x0 - 2), cz + (r() - 0.5) * 4, r() * 6, { collide: false });
      this.addBottles(f, cx - 0.3, cz, 3, 1.38);
    } else if (kind === 'equip') {
      for (let i = 0; i < 3; i++) this.prop('wheelchair_01', f, x0 + 1.0 + i * 0.7, outerZ + s * 0.4, rotOut + Math.PI, { collide: i === 1 });
      this.prop('old_bed_frame', f, x1 - 0.5, cz, -Math.PI / 2 + 0.1, { tilt: [0, 0.25], y: 0.05 });
      for (let i = 0; i < 4; i++) this.add(f, P.ivStand(B), x0 + 0.5 + r() * 0.8, cz + s * (1.6 + r() * 0.8));
      for (let i = 0; i < 3; i++) this.prop('vintage_crutches_01', f, x0 + 0.3, cz - s * (1.0 + i * 0.3), Math.PI / 2, { tilt: [0.15, 0], collide: false });
      this.put(f, Q.gurney(X, B, null, seed), cx + 0.6, cz - s * 1.8, Math.PI / 2 + 0.15, [2.0, 0.7, 0.9]);
      this.put(f, Q.screenPartition(X, B, seed), cx, cz + s * 0.6, 0.3, [1.6, 0.5, 1.7]);
      this.prop('metal_tool_chest', f, x1 - 0.5, outerZ + s * 0.5, -Math.PI / 2);
    } else if (kind === 'janitor') {
      along((x) => { this.prop('Shelf_01', f, x, outerZ + (south ? -0.13 : 0.13), rotOut); for (const y of [0.5, 1.0]) if (r() < 0.7) this.prop(pick(['bleach_bottle', 'multi_cleaner_5_litre', 'plastic_jerrycan']), f, x + (r() - 0.5) * 0.5, outerZ + s * 0.05, r() * 3, { y, collide: false }); });
      this.put(f, Q.sink(X, B), x1 - 0.32, cz, -Math.PI / 2, [0.45, 0.6, 0.9]);
      for (let i = 0; i < 2; i++) this.prop('plastic_broom', f, x1 - 0.25, cz + 1.0 + i * 0.35, -Math.PI / 2, { collide: false });
      this.prop('WetFloorSign_01', f, cx, cz + s * 1.5, 0.8);
      for (let i = 0; i < 5; i++) this.prop(pick(['metal_jerrycan', 'plastic_jerrycan', 'industrial_pastic_container', 'plastic_crate_01']), f, x0 + 0.6 + r() * (x1 - x0 - 1.8), cz + s * (2 + r() * 1.5), r() * 6);
      this.prop('hand_truck', f, x0 + 0.5, cz - s * 1.8, 1.2);
      this.decalFloor(DECAL.puddle, f, cx + 0.8, cz, 2.2, 1.6, r());
    } else if (kind === 'effects') {
      // 病患私人物品：行李箱、衣物、舊鞋櫃（精神科住院時被收走的東西）
      along((x) => { this.prop('worn_metal_rack', f, x, outerZ, rotOut); for (const y of [0.05, 0.62, 1.2]) if (r() < 0.7) this.prop('vintage_suitcase', f, x, outerZ, rotOut + (r() - 0.5) * 0.2, { y, scale: 0.5, collide: false }); });
      this.prop('painted_wooden_cabinet', f, x1 - 0.35, cz - 1.0, -Math.PI / 2);
      this.prop('vintage_wooden_drawer_01', f, x1 - 0.5, cz + 1.4, -Math.PI / 2);
      for (let i = 0; i < 6; i++) this.prop(pick(['vintage_suitcase', 'cardboard_box_01', 'cardboard_box_01']), f, x0 + 0.8 + r() * (x1 - x0 - 2), cz + (r() - 0.5) * 3.5, r() * 6, { scale: 0.5 + r() * 0.15, collide: false, y: 0 });
      for (let i = 0; i < 4; i++) { const c = Q.coveredBody(X, X.gown || X.sheet, r(), 0); c.scale.set(0.35, 0.3, 0.3); this.add(f, c, x0 + 1 + r() * (x1 - x0 - 2), 0.02, cz + (r() - 0.5) * 3, r() * 6); }
      this.prop('WoodenChair_01', f, x0 + 0.6, cz + s * 2.6, 0.8);
      this.prop('old_gas_mask', f, cx, cz, 0.5, { y: 0.06, tilt: [Math.PI / 2, 0], collide: false });
    } else if (kind === 'records') {
      // 病歷檔案室：一排排書架，地上散滿病歷
      for (let row = 0; row < 3; row++) {
        const z = (south ? z0 + 1.6 : z1 - 1.6) + s * row * 2.2;
        for (let x = x0 + 1.0; x < x1 - 1.5; x += 1.4) this.prop(r() < 0.75 ? 'wooden_bookshelf_worn' : 'drawer_cabinet', f, x, z, rotOut + (r() < 0.1 ? 0.4 : 0));
      }
      this.prop('wooden_bookshelf_worn', f, x1 - 1.2, cz, Math.PI / 2 + 0.2, { tilt: [1.45, 0], y: 0.3, collide: false });
      for (let i = 0; i < 8; i++) this.prop(pick(['binder_notebook', 'clipboard', 'office_notepads']), f, x0 + 0.6 + r() * (x1 - x0 - 1.2), z0 + 0.8 + r() * (z1 - z0 - 1.6), r() * 6, { collide: false, scale: 0.6 });
      this.papers(f, x0 + 0.5, x1 - 0.5, z0 + 0.5, z1 - 0.5, 30);
    } else if (kind === 'gas') {
      along((x) => this.prop('steel_frame_shelves_02', f, x, outerZ, rotOut), 0.7);
      for (let i = 0; i < 10; i++) this.prop('propane_tank', f, x0 + 0.6 + (i % 5) * 0.4, cz + Math.floor(i / 5) * 0.42, 0);
      for (let i = 0; i < 3; i++) this.prop(i % 2 ? 'Barrel_01' : 'Barrel_02', f, x1 - 0.6, cz - 1 + i * 0.65, r() * 3);
      this.prop('propane_tank', f, cx, cz + s * 2, 0.3, { tilt: [Math.PI / 2, 0], y: 0.17, collide: false });
    } else {
      const racks = ['worn_metal_rack', 'steel_frame_shelves_02', 'Shelf_01'];
      along((x) => { const n = pick(racks); this.prop(n, f, x, outerZ + (n === 'Shelf_01' ? (south ? -0.13 : 0.13) : 0), rotOut); if (r() < 0.6) this.prop(r() < 0.5 ? 'cardboard_box_01' : 'medical_box', f, x + (r() - 0.5) * 0.3, outerZ, r() * 3, { y: 0.95 + Math.floor(r() * 2) * 0.5, collide: false }); });
      side((z) => this.prop('worn_metal_rack', f, x1 - 0.35, z, -Math.PI / 2));
      for (let i = 0; i < 7; i++) this.prop(pick(['cardboard_box_01', 'plastic_crate_01', 'wooden_crate_01', 'industrial_pastic_container']), f, x0 + 0.8 + r() * (x1 - x0 - 2.5), z0 + 2.2 + r() * (z1 - z0 - 4.4), r() * 3);
    }
    this.papers(f, x0 + 0.5, x1 - 0.5, z0 + 1, z1 - 1, 8);
    this.scatterRoomDecals(f, x0, x1, z0, z1, 1, false);
  }

  /** 處置室／治療室 */
  treatment(f, x0, x1, z0, z1, seed = 1) {
    const r = rng(seed * 17 + f), B = this.ctx.B, X = this.X;
    const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, outer = z0 < 9 ? z0 : z1, s = z0 < 9 ? 1 : -1;
    this.put(f, Q.gurney(X, B, r() < 0.3 ? 'sheet' : null, seed), cx - 0.5, outer + s * 2.4, Math.PI / 2 + (r() - 0.5) * 0.3, [2.0, 0.7, 0.9]);
    this.prop('tool_cart', f, cx + 0.6, outer + s * 3.9, r() * 0.6);
    this.prop('vintage_cabinet_01', f, x0 + 1.2, outer + s * 0.35, s > 0 ? 0 : Math.PI);
    this.put(f, Q.sink(X, B), x1 - 0.32, outer + s * 6.6, -Math.PI / 2, [0.45, 0.6, 0.9]);
    this.add(f, Q.xrayViewer(X, B, r() < 0.3), x0 + 0.12, 0, cz + 0.5, Math.PI / 2);
    this.put(f, Q.screenPartition(X, B, seed), cx + 0.9, outer + s * 1.2, (r() - 0.5) * 0.4, [1.6, 0.5, 1.7]);
    this.prop('metal_stool_01', f, cx - 1.6, outer + s * 3.4, 0);
    this.add(f, P.ivStand(B), cx - 1.8, 0, outer + s * 1.4);
    this.prop('medical_box', f, cx + 0.6, outer + s * 3.9, 0.4, { y: 0.96, collide: false });
    this.addBottles(f, x0 + 1.2, outer + s * 0.35, 2, 1.05);
    this.papers(f, x0 + 0.5, x1 - 0.5, z0 + 0.5, z1 - 0.5, 10);
    this.decalFloor(DECAL.blood, f, cx - 0.4, outer + s * 3.3, 1.2, 0.9, r() * 6);
    this.scatterRoomDecals(f, x0, x1, z0, z1, 1, false);
  }

  /** 污物間：洗手台、廢棄物桶、布草車、拖把桶 */
  utility(f, x0, x1, z0, z1, seed = 1) {
    const r = rng(seed * 7 + f), B = this.ctx.B, X = this.X;
    const outer = z0 < 9 ? z0 + 0.32 : z1 - 0.32;
    this.put(f, Q.sink(X, B), x0 + 1.2, outer - (z0 < 9 ? 0.2 : -0.2), z0 < 9 ? 0 : Math.PI, [0.6, 0.45, 0.9]);
    for (let i = 0; i < 3; i++) this.put(f, Q.wasteBin(X, B, i !== 1, r() < 0.4), x0 + 2.6 + i * 0.75, outer + (z0 < 9 ? 0.15 : -0.15), z0 < 9 ? Math.PI : 0, [0.58, 0.7, 1.0]);
    this.put(f, Q.linenCart(X, B, seed), x1 - 1.0, (z0 + z1) / 2, 0.3, [0.65, 0.95, 1.0]);
    this.prop('plastic_broom', f, x1 - 0.35, outer, -Math.PI / 2, { collide: false });
    for (let i = 0; i < 4; i++) this.prop('trashbag', f, x0 + 1 + r() * 3, (z0 + z1) / 2 + (r() - 0.5) * 2, r() * 6);
    this.prop('bleach_bottle', f, x0 + 0.9, outer, 0.4, { y: 0.9, collide: false });
    this.decalFloor(DECAL.puddle, f, x0 + 1.5, (z0 + z1) / 2, 2, 1.6, r() * 6);
    this.scatterRoomDecals(f, x0, x1, z0, z1, 1.3, false);
  }

  /** 休息室：沙發、茶几、電視、販賣機、流理台、冰箱、微波爐、餐桌 */
  lounge(f, x0, x1, z0, z1, seed = 1, o = {}) {
    const r = rng(seed * 13 + f), B = this.ctx.B, X = this.X;
    const outer = z0 < 9 ? z0 : z1, s = z0 < 9 ? 1 : -1, rot = s > 0 ? 0 : Math.PI;
    this.prop('Sofa_01', f, x0 + 2.0, outer + s * 0.65, rot);
    this.prop('ArmChair_01', f, x0 + 3.6, outer + s * 2.0, rot - s * 1.2);
    this.prop('CoffeeTable_01', f, x0 + 2.0, outer + s * 2.0, rot + 0.1);
    this.prop('television_02', f, x0 + 2.0, outer + s * 3.6, rot + Math.PI, { y: 0.55 });
    this.prop('side_table_01', f, x0 + 2.0, outer + s * 3.6, 0);
    this.add(f, Q.kitchenCounter(X, B, 2.4), x1 - 0.32, outer + s * 2.2, -Math.PI / 2);
    this.solid(f, x1 - 0.32, outer + s * 2.2, 0.62, 2.4, 0.95);
    this.prop('vintage_microwave', f, x1 - 0.35, outer + s * 1.6, -Math.PI / 2, { y: 0.89, scale: 0.45, collide: false });
    this.put(f, Q.fridge(X, B, r() < 0.5 ? 0.6 : 0), x1 - 0.4, outer + s * 3.9, -Math.PI / 2, [0.7, 0.7, 1.7]);
    if (o.vend !== false) {
      const vm = Q.vendingMachine(X, B, true); this.put(f, vm, x0 + 0.5, (z0 + z1) / 2 + s * 1.6, Math.PI / 2, [0.95, 0.8, 1.9]);
      this.anchors.vend.push({ floor: f, mat: vm.userData.panel });
      this.bakeLights.push({ floor: f, kind: 'area', p: [x0 + 0.95, f * FH + 1.2, (z0 + z1) / 2 + s * 1.6], size: 0.6, power: 5, color: [1.0, 0.85, 0.65], dir: [1, 0, 0] });
      this.lightSpot(f, x0 + 1.2, 1.2, (z0 + z1) / 2 + s * 1.6, 0xffd8a8, 0.9, 'flicker', 4);
    }
    this.prop('WoodenTable_01', f, (x0 + x1) / 2 + 0.6, outer + s * 6.0, 0, { scale: 1 });
    for (let i = 0; i < 4; i++) this.prop('dining_chair_02', f, (x0 + x1) / 2 - 0.2 + i * 0.55, outer + s * (5.4 + (i % 2) * 1.2), (i % 2 ? 0 : Math.PI) + (r() - 0.5) * 0.7, r() < 0.2 ? { tilt: [1.4, 0], y: 0.25, collide: false } : {});
    this.prop('wall_clock', f, x0 + 2, outer + s * 0.16, rot, { y: 2.3, collide: false });
    this.prop('metal_trash_can', f, x1 - 0.6, z0 < 9 ? z1 - 0.6 : z0 + 0.6, 0, { scale: 0.5 });
    this.papers(f, x0 + 0.5, x1 - 0.5, z0 + 0.5, z1 - 0.5, 10);
    this.scatterRoomDecals(f, x0, x1, z0, z1, 0.9, true);
    this.ceilingDebris(f, x0 + 1, x1 - 1, z0 + 1, z1 - 1, 3);
  }

  /** 更衣室：兩排置物櫃＋長凳 */
  lockerRoom(f, x0, x1, z0, z1, seed = 1) {
    const r = rng(seed * 41 + f), B = this.ctx.B, X = this.X;
    const outer = z0 < 9 ? z0 + 0.3 : z1 - 0.3, rot = z0 < 9 ? 0 : Math.PI;
    const n = Math.floor((x1 - x0 - 1.2) / 0.4);
    this.put(f, Q.lockers(X, B, n, seed), (x0 + x1) / 2, outer, rot, [n * 0.4, 0.45, 1.9]);
    const mid = (z0 + z1) / 2 + (z0 < 9 ? 0.6 : -0.6);
    const n2 = Math.floor((x1 - x0 - 3.2) / 0.4);
    this.put(f, Q.lockers(X, B, n2, seed + 5), (x0 + x1) / 2 + 0.6, mid, rot + Math.PI, [n2 * 0.4, 0.45, 1.9]);
    this.prop('WoodenTable_01', f, (x0 + x1) / 2, (outer + mid) / 2, 0, { scale: 0.9 });
    for (let i = 0; i < 3; i++) this.prop(['vintage_suitcase', 'cardboard_box_01', 'trashbag'][i], f, x0 + 1 + r() * (x1 - x0 - 2), (outer + mid) / 2 + (r() - 0.5), r() * 3, { scale: i === 0 ? 0.5 : 1, collide: false });
    this.papers(f, x0 + 0.5, x1 - 0.5, z0 + 0.5, z1 - 0.5, 6);
    this.scatterRoomDecals(f, x0, x1, z0, z1, 1, true);
  }

  /** 值班室：上下舖、床頭櫃、檯燈、行李箱 */
  onCall(f, x0, x1, z0, z1, seed = 1) {
    const r = rng(seed * 23 + f), B = this.ctx.B, X = this.X;
    const outer = z0 < 9 ? z0 : z1, s = z0 < 9 ? 1 : -1;
    this.put(f, Q.bunkBed(X, B, this.ctx.M), x0 + 1.0, outer + s * 1.15, 0, [1.0, 2.1, 1.8]);
    this.put(f, Q.bunkBed(X, B, this.ctx.M), x1 - 1.0, outer + s * 1.15, 0, [1.0, 2.1, 1.8]);
    this.prop('painted_wooden_nightstand', f, (x0 + x1) / 2, outer + s * 0.45, 0);
    this.prop('desk_lamp_arm_01', f, (x0 + x1) / 2, outer + s * 0.45, 0.5, { y: 0.62, collide: false });
    this.prop('vintage_suitcase', f, x0 + 1.0, outer + s * 3.0, 0.2, { scale: 0.5, collide: false });
    this.prop('vintage_radio_transceiver', f, (x0 + x1) / 2 + 0.1, outer + s * 0.45, 2.8, { y: 0.62, collide: false, scale: 0.5 });
    this.prop('painted_wooden_cabinet', f, x1 - 0.7, outer + s * 3.6, -Math.PI / 2);
    this.prop('SchoolChair_01', f, x0 + 1.5, outer + s * 3.8, r() * 6);
    this.papers(f, x0 + 0.5, x1 - 0.5, z0 + 0.5, z1 - 0.5, 6);
    this.scatterRoomDecals(f, x0, x1, z0, z1, 1, true);
    this.moonShaft(f, (x0 + x1) / 2, s > 0 ? 0.2 : D - 0.2, s, 1.4);
  }

  /** 恢復室／加護病房床位：床＋監視器＋點滴＋圍簾 */
  bays(f, x0, x1, south, n, seed = 1, o = {}) {
    const r = rng(seed * 19 + f), B = this.ctx.B, X = this.X;
    const outer = south ? 0.15 : D - 0.15, s = south ? 1 : -1, rot = south ? 0 : Math.PI;
    const step = (x1 - x0) / n;
    for (let i = 0; i < n; i++) {
      const bx = x0 + step * (i + 0.5);
      if (o.missing && r() < 0.25) { this.decalFloor(DECAL.stain, f, bx, outer + s * 1.3, 1.3, 2.2, r()); continue; }
      this.prop('old_bed_frame', f, bx, outer + s * 1.3, rot + (r() - 0.5) * 0.2);
      if (r() < 0.85) this.add(f, Q.bedding(X, seed * 7 + i), bx, 0.44, outer + s * 1.3, rot);
      const mon = Q.monitorStand(X, B); this.put(f, mon, bx + 0.8, outer + s * 0.55, rot, [0.42, 0.42, 1.6]);
      this.anchors.screens.push({ floor: f, mat: mon.userData.screen, pos: new THREE.Vector3(bx + 0.8, f * FH + 1.4, outer + s * 0.55) });
      if (o.vent && r() < 0.6) this.put(f, Q.anesthesiaMachine(X, B), bx - 0.85, outer + s * 0.55, rot, [0.6, 0.55, 1.5]);
      else this.add(f, P.ivStand(B), bx - 0.75, 0, outer + s * 0.6);
      this.wallPanel(f, Q.oxygenPanel(X, B, 1.4), bx, outer + s * 0.05, rot, 1.4);
      if (i < n - 1) this.add(f, P.curtain(B, 2.6, 2.3), x0 + step * (i + 1), 0.2, outer + s * 1.6, Math.PI / 2);
      if (o.front !== false && r() < 0.6) { const c = P.curtain(B, step * 0.6, 2.3); c.children[0].geometry.translate(step * 0.2, 0, 0); this.add(f, c, bx - step * 0.15, 0.2, outer + s * 3.0, 0); }
    }
  }

  /** 手術室：手術台、無影燈、麻醉機、器械車、櫃子、血跡 */
  /** 牆面上的開口（門、連通門、外窗）→ 回傳貼磚要留空的區段 [[a0,a1],...]，避免貼磚把門洞蓋成「看得到卻穿得過」的假牆 */
  wallSegs(f, axis, at, a0, a1) {
    const gaps = [], c = this.corr?.[f], near = (v) => Math.abs(v - at) < 0.45;
    if (c && axis === 'x') for (const [list, z] of [[c.south, 8.5], [c.north, 11.5]]) if (near(z)) for (const rm of list) {
      if (rm.door != null) gaps.push([rm.door, rm.dw ?? 1]); if (rm.door2 != null) gaps.push([rm.door2, 1]);
    }
    if (c && axis === 'x' && near(8.5)) gaps.push([45, 1]); // 東南角廁所門
    if (c && axis === 'z') for (const l of c.links || []) if (near(l.x)) gaps.push([l.a, l.w ?? 1]);
    for (const o of this.extOpen || []) if (o.f === f && ((axis === 'x' && ((o.face === 'S' && near(0)) || (o.face === 'N' && near(D)))) || (axis === 'z' && ((o.face === 'W' && near(0)) || (o.face === 'E' && near(W)))))) gaps.push([o.a, o.w]);
    const segs = []; let s = a0;
    for (const [a, w] of gaps.filter(([a, w]) => a + w / 2 > a0 && a - w / 2 < a1).sort((p, q) => p[0] - q[0])) {
      const g0 = a - w / 2 - 0.04, g1 = a + w / 2 + 0.04;
      if (g0 > s + 0.05) segs.push([s, g0]); s = Math.max(s, g1);
    }
    if (s < a1 - 0.05) segs.push([s, a1]);
    return segs;
  }

  /** 室內貼磚牆（避開門窗） */
  cladTile(f, ax, at, a0, a1, h) {
    for (const [b0, b1] of this.wallSegs(f, ax, at, a0, a1)) {
      if (ax === 'x') this.kb(f, 'tile', b0, b1, 0, h, at - 0.06, at + 0.06, { solid: false, uv: 1.2 });
      else this.kb(f, 'tile', at - 0.06, at + 0.06, 0, h, b0, b1, { solid: false, uv: 1.2 });
    }
  }

  operatingRoom(f, x0, x1, z0, z1, seed = 1, o = {}) {
    const r = rng(seed * 29 + f), B = this.ctx.B, X = this.X;
    const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
    for (const [ax, at, a0, a1] of [['x', z0 + 0.25, x0 + 0.1, x1 - 0.1], ['x', z1 - 0.25, x0 + 0.1, x1 - 0.1], ['z', x0 + 0.25, z0 + 0.1, z1 - 0.1], ['z', x1 - 0.25, z0 + 0.1, z1 - 0.1]]) this.cladTile(f, ax, at, a0, a1, 2.6);
    const table = P.operatingTable(B, this.ctx.kM); this.add(f, table, cx, 0, cz, Math.PI / 2);
    this.solid(f, cx, cz, 2.0, 0.7, 1.0); this.solid(f, cx - 0.42, cz - 0.56, 0.2, 0.5, 1.0); // 台面＋托手板
    const lamp = P.surgicalLamp(B); this.add(f, lamp, cx - 0.6, CEIL, cz, 0, false);
    this.put(f, Q.anesthesiaMachine(X, B), cx - 1.6, cz - 0.9, Math.PI / 2, [0.6, 0.6, 1.5]);
    const mon = Q.monitorStand(X, B); this.put(f, mon, cx - 1.5, cz + 1.0, Math.PI / 2, [0.42, 0.42, 1.6]);
    this.anchors.screens.push({ floor: f, mat: mon.userData.screen, pos: new THREE.Vector3(cx - 1.5, f * FH + 1.4, cz + 1.0) });
    this.prop('tool_cart', f, cx + 1.7, cz + 1.4, r() * 0.8);
    this.prop('vintage_cabinet_01', f, x0 + 1.4, z0 + 0.6, 0);
    this.prop('drawer_cabinet', f, x1 - 1.0, z0 + 0.6, 0);
    this.add(f, P.ivStand(B), cx - 0.8, 0, cz + 1.3);
    this.add(f, Q.xrayViewer(X, B, o.lit), x1 - 0.32, 0, cz + 2.4, -Math.PI / 2); // 避開連通門（門在 cz）
    this.decalFloor(DECAL.blood, f, cx + 0.8, cz + 0.8, 1.4, 1.0, r() * 6);
    this.decalFloor(DECAL.stain, f, cx - 0.6, cz - 0.4, 1.8, 1.8, r() * 6);
    this.papers(f, x0 + 0.8, x1 - 0.8, z0 + 0.8, z1 - 0.8, 6);
    this.scatterRoomDecals(f, x0, x1, z0, z1, 0.6, false);
    return { table, lamp, cx, cz };
  }

  /** 餐廳：成排長桌與椅子、配餐檯 */
  cafeteria(f, x0, x1, z0, z1, seed = 1) {
    const r = rng(seed * 37 + f), B = this.ctx.B, X = this.X;
    for (let x = x0 + 1.6; x < x1 - 1.2; x += 2.6) for (let z = z0 + 1.6; z < z1 - 2.2; z += 2.2) {
      if (r() < 0.15) continue;
      const t = Q.cafeteriaTable(X, B); const tip = r() < 0.15;
      if (tip) { t.rotation.z = 1.4; this.add(f, t, x, 0.4, z, r()); } else this.put(f, t, x, z, (r() - 0.5) * 0.2, [1.6, 0.8, 0.8]);
      for (let k = 0; k < 4; k++) if (r() < 0.75) this.prop(r() < 0.6 ? 'plastic_monobloc_chair_01' : 'dining_chair_02', f, x - 0.5 + (k % 2) * 1.0, z + (k < 2 ? -0.75 : 0.75), (k < 2 ? 0 : Math.PI) + (r() - 0.5) * 0.9, r() < 0.15 ? { tilt: [1.5, 0], y: 0.28, collide: false } : {});
    }
    this.papers(f, x0 + 0.5, x1 - 0.5, z0 + 0.5, z1 - 0.5, 14);
    this.scatterRoomDecals(f, x0, x1, z0, z1, 0.8, true);
    this.ceilingDebris(f, x0 + 1, x1 - 1, z0 + 1, z1 - 1, 5);
  }

  /** 廚房：流理台、爐台、冰箱、層架 */
  kitchen(f, x0, x1, z0, z1, seed = 1) {
    const r = rng(seed * 43 + f), B = this.ctx.B, X = this.X;
    const outer = z0 < 9 ? z0 + 0.32 : z1 - 0.32, rot = z0 < 9 ? 0 : Math.PI;
    this.add(f, Q.kitchenCounter(X, B, x1 - x0 - 1.6), (x0 + x1) / 2 + 0.2, 0, outer, rot); this.solid(f, (x0 + x1) / 2 + 0.2, outer, x1 - x0 - 1.6, 0.62, 0.95);
    for (let i = 0; i < 2; i++) this.prop('electric_stove', f, x0 + 1.2 + i * 0.6, (z0 + z1) / 2 - 0.5, Math.PI / 2);
    this.put(f, Q.fridge(X, B, 0.9), x0 + 0.45, outer + (z0 < 9 ? 6.2 : -6.2), Math.PI / 2, [0.7, 0.7, 1.7]);
    this.put(f, Q.fridge(X, B, 0), x0 + 0.45, outer + (z0 < 9 ? 5.4 : -5.4), Math.PI / 2, [0.7, 0.7, 1.7]);
    this.prop('steel_frame_shelves_02', f, x1 - 0.35, (z0 + z1) / 2 + 1.2, -Math.PI / 2);
    for (let i = 0; i < 5; i++) this.prop(['plastic_crate_01', 'cardboard_box_01', 'plastic_jerrycan', 'trashbag'][Math.floor(r() * 4)], f, x0 + 1.5 + r() * (x1 - x0 - 3), (z0 + z1) / 2 + (r() - 0.5) * 3, r() * 6);
    this.prop('street_rat', f, x0 + 2.2, (z0 + z1) / 2 + 1.5, 1.2, { collide: false });
    this.decalFloor(DECAL.puddle, f, (x0 + x1) / 2, (z0 + z1) / 2, 2.4, 1.8, r() * 6);
    this.scatterRoomDecals(f, x0, x1, z0, z1, 1.2, false);
  }

  /** 會議室／教室：長桌、椅子、黑板 */
  meeting(f, x0, x1, z0, z1, seed = 1) {
    const r = rng(seed * 59 + f), B = this.ctx.B, X = this.X;
    const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
    for (let i = 0; i < 2; i++) this.put(f, Q.cafeteriaTable(X, B), cx - 0.8 + i * 1.6, cz, 0, [1.6, 0.8, 0.8]);
    for (let i = 0; i < 8; i++) this.prop(r() < 0.7 ? 'SchoolChair_01' : 'dining_chair_02', f, cx - 1.9 + (i % 4) * 1.25, cz + (i < 4 ? -0.85 : 0.85), (i < 4 ? 0 : Math.PI) + (r() - 0.5) * 0.8, r() < 0.15 ? { tilt: [1.5, 0], y: 0.3, collide: false } : {});
    this.prop('standing_chalkboard_01', f, x0 + 0.9, cz, Math.PI / 2);
    this.prop('ceiling_fan', f, cx, cz, 0.3, { y: CEIL, collide: false });
    this.prop('wall_clock', f, x1 - 0.16, cz, -Math.PI / 2, { y: 2.3, collide: false });
    this.prop('binder_notebook', f, cx - 0.4, cz, r() * 3, { y: 0.76, collide: false });
    this.papers(f, x0 + 0.5, x1 - 0.5, z0 + 0.5, z1 - 0.5, 14);
    this.scatterRoomDecals(f, x0, x1, z0, z1, 0.8, true);
  }

  /** 病歷室：成排檔案架 */
  records(f, x0, x1, z0, z1, seed = 1) {
    const r = rng(seed * 61 + f);
    for (let x = x0 + 1.2; x < x1 - 1.6; x += 1.8) for (let z = z0 + 1.0; z < z1 - 1.4; z += 0.95) {
      this.prop(r() < 0.6 ? 'worn_metal_rack' : 'wooden_bookshelf_worn', f, x, z, Math.PI / 2 * (r() < 0.5 ? 1 : -1));
      if (r() < 0.5) this.prop('cardboard_box_01', f, x + 0.3, z, r() * 3, { y: 1.0, collide: false });
    }
    for (let i = 0; i < 3; i++) this.prop('drawer_cabinet', f, x1 - 0.32, z0 + 1.5 + i * 1.3, -Math.PI / 2);
    for (let i = 0; i < 6; i++) this.prop(r() < 0.5 ? 'binder_notebook' : 'cardboard_box_01', f, x0 + 1 + r() * (x1 - x0 - 2), z0 + 0.6 + r() * (z1 - z0 - 1.2), r() * 6, { collide: false });
    this.papers(f, x0 + 0.5, x1 - 0.5, z0 + 0.5, z1 - 0.5, 30);
    this.scatterRoomDecals(f, x0, x1, z0, z1, 0.8, false);
  }

  // ======================= B1：停車場、垃圾處理場、太平間、鍋爐室 =======================
  floorB1() {
    const f = 0, k = this.kit, B = this.ctx.B, X = this.X, r = rng(808);
    // 外牆（地下室無窗；南側車道出口鐵捲門）
    this.exterior(f, [{ a: 36, w: 3.2, sill: 0, h: 2.6, noFrame: true }], [], [], [], { mat: 'conc', lower: 'wallB' });
    // 整片鏽死的鐵捲門把車道口封住（地下室看不到外面）
    this.kb(f, 'shutter', 34.3, 37.7, 0, 2.62, -0.2, -0.1, { solid: false, uv: 1.6, grime: false });
    this.kb(f, 'rustyK', 34.2, 37.8, 2.5, 2.75, -0.3, 0.02, { solid: false, uv: 1 });
    this.kb(f, 'rustyK', 34.3, 37.7, 0, 0.08, -0.22, -0.08, { solid: false, uv: 1 });
    this.solid(f, 36, -0.05, 3.4, 0.4, 2.8);
    this.info(f, 36, 1.2, 0.6, '車道鐵捲門鏽死了', 'shutterStuck');
    // 內牆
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
    this.stairs(f, 'W', 'open', { lamp: 'on', junk: 'gurney', graffiti: true });
    this.exitSign(f, 42.15, 2.5, 11.5, Math.PI / 2);
    this.exitSign(f, 3, 2.75, 11.65, 0);
    this.wallText(f, 'B1', 47.82, 2.6, 12.0, -Math.PI / 2, 0.45);
    this.wallText(f, 'B1', 0.18, 2.6, 12.9, Math.PI / 2, 0.45);
    this.add(f, Q.elevatorDoors(X, B, 0.35), 47.83, 0, 10.6, -Math.PI / 2, false); this.solid(f, 47.8, 10.6, 0.2, 1.5, 2.3);

    // ---- 停車場 x∈[18,42] ----
    k.overlay(f, 'conc', 42.05, 47.95, 8.55, 14.45);
    for (const x of [24, 30, 36]) for (const z of [6.5, 13.5]) {
      this.kb(f, 'conc', x - 0.32, x + 0.32, 0, CEIL, z - 0.32, z + 0.32, { uv: 2 });
      this.add(f, new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.9, 0.66), X.hazard), x, 0.45, z, 0, false);
      if (r() < 0.6) this.decalWall(DECAL.leak, f, 'x', z - 0.33, -1, x, 2.2, 0.6, 1.4);
    }
    // 車位白線（舊漆）
    for (let x = 18.5; x <= 41.6; x += 2.6) { this.kb(f, 'lineW', x - 0.05, x + 0.05, 0, 0.008, 0.3, 5.2, { solid: false, grime: false, uv: 2 }); this.kb(f, 'lineW', x - 0.05, x + 0.05, 0, 0.008, 14.8, 19.7, { solid: false, grime: false, uv: 2 }); }
    this.kb(f, 'lineW', 18.5, 41.6, 0, 0.008, 9.95, 10.05, { solid: false, grime: false, uv: 2 });
    // 覆蓋帆布的廢車、空車位的油漬、輪胎、油桶
    const cars = [[19.8, 2.7, 0.04], [25.0, 2.7, -0.05], [33.8, 2.8, 0.08], [22.4, 17.3, Math.PI + 0.05], [30.2, 17.2, Math.PI - 0.1], [38.0, 17.3, Math.PI]];
    for (const [x, z, a] of cars) this.prop('covered_car', f, x, z, a);
    for (const [x, z] of [[27.6, 2.6], [36.4, 2.6], [40.2, 2.8], [19.8, 17.2], [27.6, 17.4], [35.4, 17.4]]) this.decalFloor(DECAL.stain, f, x, z, 1.4, 2.4, r() * 0.4);
    for (let i = 0; i < 6; i++) this.prop('old_tyre', f, 40.6 + (i % 2) * 0.3, 15.4 + Math.floor(i / 2) * 0.05, Math.PI / 2, { y: 0.3 + Math.floor(i / 2) * 0.18, tilt: [0, Math.PI / 2], collide: false });
    this.solid(f, 40.75, 15.4, 0.8, 0.8, 1.0);
    for (const [x, z] of [[41.4, 6.0], [41.4, 6.7], [40.8, 6.3]]) this.prop(r() < 0.5 ? 'Barrel_01' : 'Barrel_02', f, x, z, r() * 3);
    this.prop('concrete_road_barrier', f, 29, 9.2, 0.2); this.prop('concrete_road_barrier', f, 31.2, 10.9, -0.3);
    this.put(f, Q.gurney(X, B, 'sheet', 3), 27, 11.0, 1.2, [2.0, 0.9, 0.9]);
    this.prop('wheelchair_01', f, 22, 8.0, 2.2, { tilt: [0, 1.4], y: 0.3, collide: false });
    this.prop('hand_truck', f, 38.6, 8.8, 0.6);
    for (let i = 0; i < 7; i++) this.prop('trashbag', f, 19 + r() * 3, 6.2 + r() * 1.4, r() * 6);
    for (let i = 0; i < 3; i++) this.prop('cardboard_box_01', f, 38 + r() * 3, 12 + r() * 1.2, r() * 3);
    this.papers(f, 19, 41, 5.5, 14.5, 26);
    this.anchors.waters.push({ floor: f, x0: 24.5, x1: 33, z0: 7.2, z1: 12.6 });
    this.decalFloor(DECAL.puddle, f, 38, 11, 3, 2, 0.4); this.decalFloor(DECAL.puddle, f, 21, 12.4, 2.5, 1.6, 1.4);
    this.add(f, Q.pipeRun(this.ctx.M, B, 24, 0.09, 3), 30, CEIL, 5.0, 0, false);
    this.add(f, Q.pipeRun(this.ctx.M, B, 24, 0.07, 2), 30, CEIL, 15.0, 0, false);
    // 停車場照明：大多故障，兩盞還亮（偏黃的汞燈）
    for (const [x, z, lit] of [[21, 10, false], [27, 10, true], [33, 10, false], [39, 10, false], [24, 3.5, false], [36, 16.5, true]]) {
      this.prop('hanging_industrial_lamp', f, x, z, 0, { y: CEIL, collide: false, cull: false });
      if (lit) { this.bakeLights.push({ floor: f, kind: 'area', p: [x, CEIL - 1.38, z], size: 0.5, power: 55, color: [1.0, 0.82, 0.55], dir: [0, -1, 0] }); }
    }
    this.lightSpot(f, 33, CEIL - 1.4, 10, 0xffd49a, 5, 'flicker', 9);
    this.prop('security_camera_01', f, 41.7, 0.4, -Math.PI * 0.75, { y: CEIL - 0.3, collide: false });
    this.decalWall(DECAL.graffiti, f, 'x', 19.85 + 0.15, -1, 30, 1.8, 2.0, 2.0);
    this.scatterRoomDecals(f, 18, 42, 0, D, 0.9, false);
    const fd = this.door('b1fire', { floor: f, axis: 'z', at: 18, a: 10, into: -1, locked: true, metal: true, glass: false });
    this.anchors.knockDoors.push(fd);

    // ---- 垃圾處理場 x∈[6,18]×z∈[0,8.5]：半落下的鐵捲門要蹲下鑽過 ----
    k.overlay(f, 'conc', 6.05, 17.95, 0.05, 8.45);
    this.kb(f, 'shutter', 17.94, 18.0, 0.92, 2.4, 3.2, 5.8, { solid: false, uv: 1.6, grime: false });
    this.kb(f, 'rustyK', 17.9, 18.02, 0.86, 0.94, 3.1, 5.9, { solid: false, uv: 1 });
    this.kb(f, 'rustyK', 17.85, 18.15, 2.4, 2.75, 3.0, 6.0, { solid: false, uv: 1 });
    this.solid(f, 18, 4.5, 0.3, 2.6, 2.4);
    const y0 = 0;
    const crawl = (dir) => () => this.ctx.crawl(dir < 0
      ? { points: [[19.3, y0, 4.5], [18.7, y0, 4.5], [17.9, y0, 4.5], [16.8, y0, 4.5]], heights: [1.55, 0.7, 0.62, 0.7, 1.55], yaw: Math.PI / 2, done: 'crawledB1' }
      : { points: [[16.9, y0, 4.5], [17.6, y0, 4.5], [18.5, y0, 4.5], [19.6, y0, 4.5]], heights: [1.55, 0.7, 0.62, 0.7, 1.55], yaw: -Math.PI / 2 });
    this.ctx.interact.add({ type: 'crawl', pos: new THREE.Vector3(18.25, 0.7, 4.5), floor: f, label: '蹲下鑽過鐵捲門', icon: 'crouch', size: 0.9, reach: 2.4, action: crawl(-1), cond: (p) => p.x > 18 });
    this.ctx.interact.add({ type: 'crawl', pos: new THREE.Vector3(17.75, 0.7, 4.5), floor: f, label: '蹲下鑽回停車場', icon: 'crouch', size: 0.9, reach: 2.4, action: crawl(1), cond: (p) => p.x < 18 });
    this.put(f, Q.dumpster(X, B, 1), 8.2, 1.1, 0, [1.95, 1.2, 1.3]);
    this.put(f, Q.dumpster(X, B, 2), 10.6, 1.1, 0.05, [1.95, 1.2, 1.3]);
    this.put(f, Q.compactor(X, B, this.ctx.M), 15.8, 1.0, 0, [2.2, 1.4, 1.9]);
    this.put(f, Q.incinerator(X, B, this.ctx.M), 7.1, 6.6, Math.PI / 2, [1.8, 1.6, 2.2]);
    for (let i = 0; i < 4; i++) this.put(f, Q.wasteBin(X, B, i % 3 !== 2, r() < 0.4), 13.6 + i * 0.72, 7.85, Math.PI, [0.58, 0.7, 1.0]);
    for (let i = 0; i < 16; i++) this.prop('trashbag', f, 7 + r() * 9, 2.4 + r() * 1.4 + (i % 2) * 0.2, r() * 6, { collide: false });
    this.prop('hand_truck', f, 16.9, 7.2, -0.8);
    this.prop('plastic_broom', f, 6.4, 3.2, Math.PI / 2, { collide: false });
    for (let i = 0; i < 3; i++) this.prop('street_rat', f, 9 + r() * 6, 3 + r() * 3, r() * 6, { collide: false });
    this.prop('industrial_pastic_container', f, 14.5, 3.6, 0.3);
    this.prop('plastic_crate_01', f, 13.2, 3.2, 1.2);
    this.decalFloor(DECAL.puddle, f, 12, 4.5, 3, 2.4, 0.5); this.decalFloor(DECAL.blood, f, 9.5, 3.8, 1.2, 0.8, 1.1);
    this.fluo(f, 12, 4.2, 0, true, false);
    this.lightSpot(f, 12, CEIL - 0.3, 4.2, 0xd8f0ff, 3.5, 'flicker', 8);
    this.scatterRoomDecals(f, 6, 18, 0, 8.5, 1.3, false);
    this.papers(f, 7, 17, 2, 7, 14);

    // ---- 服務走廊 x∈[0,18]×z∈[8.5,11.5] ----
    k.overlay(f, 'conc', 0.05, 17.95, 8.55, 11.45);
    this.door('b1garbage', { floor: f, axis: 'x', at: 8.5, a: 12, into: -1, metal: true, glass: false });
    this.add(f, Q.pipeRun(this.ctx.M, B, 18, 0.06, 3), 9, CEIL, 10, 0, false);
    this.fluo(f, 4, 10, Math.PI / 2, false, true, 30); this.fluo(f, 10, 10, Math.PI / 2, true, false); this.fluo(f, 16, 10, Math.PI / 2, false, false);
    this.prop('wheelchair_01', f, 15.6, 9.2, 1.1);
    this.add(f, P.ivStand(B), 9, 0, 11.1);
    this.scatterRoomDecals(f, 0, 18, 8.5, 11.5, 1.2, false);
    this.decalFloor(DECAL.footprints, f, 8, 10, 0.9, 2.2, Math.PI / 2);
    this.papers(f, 1, 17, 8.8, 11.2, 10);
    this.hydrant(f, 7.5, 8.62, 0);

    // ---- 太平間 x∈[6,18]×z∈[11.5,20] ----
    k.overlay(f, 'floorBath', 6.1, 17.9, 11.6, 19.9, { uv: 1.2 });
    for (const [ax, at, a0, a1] of [['x', D - 0.25, 6.1, 17.9], ['z', 6.25, 11.6, 19.9], ['z', 17.75, 11.6, 19.9]]) {
      if (ax === 'x') this.kb(f, 'tile', a0, a1, 0, 2.4, at - 0.06, at + 0.06, { solid: false, uv: 1.2 });
      else this.kb(f, 'tile', at - 0.06, at + 0.06, 0, 2.4, a0, a1, { solid: false, uv: 1.2 });
    }
    const mg = this.door('morgue', { floor: f, axis: 'x', at: 11.5, a: 12, w: 1.4, into: 1, metal: true, glass: true });
    this.anchors.dissolveDoors.push(mg);
    this.put(f, Q.coldDrawers(X, B, 4, 3, 6), 10.0, 19.4, Math.PI, [3.2, 0.9, 2.2]);
    this.put(f, Q.coldDrawers(X, B, 3, 3, -1), 15.4, 19.4, Math.PI, [2.4, 0.9, 2.2]);
    this.solid(f, 10.5, 17.6, 0.8, 1.4, 1.0); // 拉出的抽屜
    this.put(f, Q.autopsyTable(X, B), 12.2, 15.0, Math.PI / 2 + 0.05, [2.3, 0.8, 1.0]);
    this.put(f, Q.gurney(X, B, 'sheet', 7), 8.0, 14.6, 0.1, [0.7, 2.0, 0.9]);
    this.put(f, Q.gurney(X, B, 'bag', 9), 16.4, 15.4, -0.2, [0.7, 2.0, 0.9]);
    this.add(f, Q.coveredBody(X, X.bag, 0.7, 0), 9.6, 0.02, 12.6, Math.PI / 2 + 0.2);
    this.put(f, Q.sink(X, B), 17.65, 13.0, -Math.PI / 2, [0.45, 0.6, 0.9]);
    this.prop('tool_cart', f, 13.8, 13.6, 0.4);
    this.prop('metal_office_desk', f, 7.2, 12.6, Math.PI / 2, { scale: 0.8 });
    this.note(f, 7.3, 0.64, 12.4, 'n8', 0.3);
    this.decalFloor(DECAL.blood, f, 12.4, 15.6, 1.6, 1.2, 0.4); this.decalFloor(DECAL.puddle, f, 12, 16.6, 1.6, 1.2, 0.7);
    this.decalWall(DECAL.hand, f, 'z', 17.7, -1, 17, 1.2, 0.8, 0.8);
    this.fluo(f, 12, 15.5, 0, false, true, 26);
    this.lightSpot(f, 12, CEIL - 0.2, 15.5, 0xd8f0ff, 2.2, 'flicker', 7);
    this.anchors.ghostSpots.push({ floor: f, pos: new THREE.Vector3(12.2, f * FH + 0.95, 15.0), trigger: (p) => p.z > 11.6 && p.x > 6 && p.x < 18 && p.z < 13.5, yaw: -Math.PI / 2, onTable: true });
    this.scatterRoomDecals(f, 6, 18, 11.5, D, 0.7, false);

    // ---- 鍋爐室 x∈[0,6]×z∈[0,8.5] ----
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
    // ---- 電氣室 x∈[42,48]×z∈[0,8.5] ----
    this.door('b1elec', { floor: f, axis: 'x', at: 8.5, a: 45, into: -1, metal: true, glass: false, locked: true });
    // B1 西梯廳
    k.overlay(f, 'conc', 0.05, 5.95, 11.55, 14.45);
    this.prop('cardboard_box_01', f, 5.4, 12.2, 0.4);
  }

  // ======================= 1F：門診大廳、急診、藥局、留觀區、行政室 =======================
  floor1() {
    const f = 1, k = this.kit, B = this.ctx.B, X = this.X, y0 = FH;
    this.exterior(f, [{ a: 17.5, w: 3, sill: 0, h: 2.6 }, 5, 10, 25, 29, 36, 44], [10, 20, 26, 32, 38], [{ a: 6, w: 1.6, sill: 0.9, h: 2.3, noFrame: true }], [6], { mat: 'wallC', lower: 'wallB' });
    // 正門木板封住，縫隙透進月光
    for (let i = 0; i < 9; i++) { const pl = P.plank(this.ctx.kM, 3.3, 0.2, 0.04); pl.rotation.z = (this.r() - 0.5) * 0.18; this.add(f, pl, 17.5, 0.25 + i * 0.29 + this.r() * 0.05, 0.08, 0, false); }
    this.solid(f, 17.5, -0.1, 3.2, 0.4, 2.8);
    this.moonShaft(f, 17.5, 0.2, 1, 3.0);
    [5, 10, 25, 29].forEach((a, i) => {
      for (let j = 0; j < 4 + (i % 2); j++) { const pl = P.plank(this.ctx.kM, 1.9); pl.rotation.z = (this.r() - 0.5) * 0.3; this.add(f, pl, a, 1.05 + j * 0.3, 0.2, 0, false); }
      this.moonShaft(f, a, 0.2, 1, 1.4);
    });
    // 內牆
    k.wall(f, 'x', 12, 0, 42, { mat: 'wallC', lower: 'wallB', openings: [{ a: 15.5, w: 2.6, h: 2.4 }] });
    k.wall(f, 'x', 12, 42, W, { mat: 'wallC', lower: 'wallB' });
    k.wall(f, 'z', 32, 0, 12, { mat: 'wallC', lower: 'wallB', openings: [{ a: 6, w: 1 }] });
    k.wall(f, 'x', 15, 6, 42, { mat: 'wallA', lower: 'wallB', openings: [{ a: 10, w: 1 }, { a: 22, w: 3.2, h: 2.5 }, { a: 34, w: 3.2, h: 2.5 }] });
    k.wall(f, 'z', 14, 15, D, { mat: 'wallA', lower: 'wallB' });
    k.wall(f, 'z', 6, 15, D, { mat: 'wallA', lower: 'wallB' });
    k.wall(f, 'z', 6, 12, 15, { mat: 'wallA', lower: 'wallB', openings: [{ a: 13.4, w: 1 }] });
    k.wall(f, 'z', 42, 15, D, { mat: 'wallB' });
    k.overlay(f, 'floorLino', 6, 42, 12, 15);
    k.overlay(f, 'floorTile', 14, 42, 15, D);
    k.overlay(f, 'floorTile', 6, 14, 15, D);
    k.overlay(f, 'floorConc', 42.05, W - 0.05, 12.05, 14.45);
    k.overlay(f, 'floorConc', 0.05, 5.95, 12.05, 14.45);
    this.stairs(f, 'E', 'blocked', { lamp: 'off', hand: true });
    this.stairs(f, 'W', 'open', { lamp: 'flicker', junk: 'mattress' });
    // 西梯：1F 防火門被鐵鍊鎖死（不能從這裡進出 1F）
    const wd = this.door('w1chain', { floor: f, axis: 'z', at: 6, a: 13.4, into: -1, locked: true, metal: true, glass: false });
    for (const s of [-1, 1]) { const ch = new THREE.Mesh(new THREE.TorusGeometry(0.035, 0.008, 6, 10), this.ctx.M.rusty); for (let i = 0; i < 7; i++) { const c = ch.clone(); c.rotation.set(i % 2 ? Math.PI / 2 : 0, 0, 0.6); this.add(f, c, 6 + s * 0.06, 1.0 + i * 0.05, 13.75 - i * 0.04, Math.PI / 2, false); } }
    this.exitSign(f, 42.15, 2.5, 13.2, Math.PI / 2);
    this.wallText(f, '1F', 47.82, 2.6, 12.6, -Math.PI / 2, 0.45);

    // 掛號櫃台（倒塌）＋半落下的鐵捲門：需蹲下鑽過
    this.kb(f, 'wood', 9, 14.1, 0, 1.05, 10.3, 10.9, { uv: 1.5 });
    this.kb(f, 'wood', 16.9, 22, 0, 1.05, 10.3, 10.9, { uv: 1.5 });
    this.kb(f, 'frame', 8.9, 22.1, 1.05, 1.1, 10.25, 10.95, { solid: false, uv: 1 });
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
    const ph = P.rotaryPhone(B, true); this.add(f, ph, 20.5, 1.1, 10.6, Math.PI);
    this.anchors.phones.push({ floor: f, obj: ph, pos: new THREE.Vector3(20.5, y0 + 1.2, 10.6) });
    this.note(f, 11.0, 1.1, 10.6, 'n1');
    this.prop('binder_notebook', f, 12.5, 10.6, 0.3, { y: 1.1, collide: false });
    this.prop('clipboard', f, 18.2, 10.55, -0.4, { y: 1.1, collide: false });
    this.prop('drawer_cabinet', f, 20.5, 11.6, Math.PI);
    this.prop('drawer_cabinet', f, 10.2, 11.6, Math.PI);
    this.prop('SchoolChair_01', f, 12.8, 11.5, 2.6);
    this.prop('korean_public_payphone_01', f, 31.8, 3.2, -Math.PI / 2, { y: 1.1, collide: false });

    // 候診區：成排座椅（部分翻倒）＋ CRT 電視、盆栽架、告示牌
    for (let row = 0; row < 3; row++) for (let i = 0; i < 6; i++) {
      const x = 2.4 + i * 0.66, z = 3.5 + row * 2.2;
      if (this.r() < 0.12) continue;
      const tipped = this.r() < 0.15;
      this.prop('plastic_monobloc_chair_01', f, x + (this.r() - 0.5) * 0.1, z, Math.PI + (this.r() - 0.5) * 0.3, tipped ? { tilt: [1.45, 0], y: 0.3, collide: false } : {});
    }
    for (let row = 0; row < 2; row++) for (let i = 0; i < 5; i++) if (this.r() > 0.15) this.prop('plastic_monobloc_chair_01', f, 8.0 + i * 0.66, 3.5 + row * 2.2, Math.PI + (this.r() - 0.5) * 0.4);
    this.prop('metal_stool_01', f, 1.0, 10.9, 0);
    const tv = this.prop('Television_01', f, 1.0, 10.9, Math.PI * 0.75, { y: 0.88, collide: false });
    this.anchors.tvs.push({ floor: f, obj: tv, pos: new THREE.Vector3(1.0, y0 + 1.1, 10.9), yaw: Math.PI * 0.75 });
    this.prop('wheelchair_01', f, 22.5, 3.0, 2.3);
    this.prop('WetFloorSign_01', f, 14.5, 5.5, 0.6);
    this.prop('cardboard_box_01', f, 30.5, 1.2, 0.2); this.prop('cardboard_box_01', f, 30.9, 1.9, 1.1);
    this.prop('korean_fire_extinguisher_01', f, 31.75, 9.5, -Math.PI / 2, { collide: false });
    this.prop('vintage_crutches_01', f, 0.35, 1.4, Math.PI / 2, { tilt: [0.12, 0], collide: false });
    this.prop('standing_chalkboard_01', f, 13.5, 8.2, 0.4);
    this.prop('wall_clock', f, 15.5, 11.84, Math.PI, { y: 2.85, collide: false });
    this.papers(f, 1, 31, 1, 11, 34);
    const rb = P.rubble(this.ctx.kM, 24, 4, 3.5, 1.1, 5); this.add(f, rb, 26.5, 0, 7);
    this.solid(f, 26.5, 7, 3.0, 2.6, 1.2);
    this.add(f, P.hangingWires(B, 5, 2.0, 8), 26, CEIL, 7);
    this.ceilingDebris(f, 22, 31, 4, 11, 7);
    for (const [x, z] of [[6, 4], [6, 9], [14, 4], [21, 7.5], [29, 3]]) this.fluo(f, x, z, 0, this.r() < 0.4);
    this.lightSpot(f, 6, CEIL - 0.1, 9, 0xcfe6ff, 2.2, 'flicker', 9);
    this.exitSign(f, 16, 2.5, 11.85, Math.PI);
    this.scatterRoomDecals(f, 0, 32, 0, 12, 1.2);
    this.decalWall(DECAL.graffiti, f, 'x', 12, -1, 26, 1.7, 1.6, 1.6);

    // ---- 大廳加強：月光下的推床與蓋布遺體、拖向鐵捲門的血跡、從內側堵住正門的雜物、紅漆塗字、尋人啟事 ----
    this.put(f, Q.gurney(X, B, 'sheet', 7), 25.0, 3.2, Math.PI / 2 - 0.25, [2.0, 0.75, 1.0]);
    this.decalFloor(DECAL.blood, f, 24.6, 3.5, 1.5, 1.2, 0.4);
    { // 拖行血跡：推床 → 櫃台缺口（鐵捲門）
      const a0 = [23.6, 4.0], a1 = [15.6, 9.9], n = 17;
      for (let i = 0; i < n; i++) {
        const t = i / (n - 1), x = a0[0] + (a1[0] - a0[0]) * t + (this.r() - 0.5) * 0.25, z = a0[1] + (a1[1] - a0[1]) * t + (this.r() - 0.5) * 0.25;
        if (this.r() < 0.9) this.decalFloor(DECAL.blood, f, x, z, 0.55 + this.r() * 0.25, 1.0 + this.r() * 0.5, Math.atan2(a1[0] - a0[0], a1[1] - a0[1]) + (this.r() - 0.5) * 0.5);
      }
      this.decalFloor(DECAL.hand, f, 16.2, 9.4, 0.45, 0.45, 2.4);
    }
    // 正門內側：有人把櫃子、椅子、木箱推過去堵門
    this.prop('drawer_cabinet', f, 16.2, 0.55, 0.12);
    this.prop('wooden_crate_01', f, 18.7, 0.55, 0.4);
    this.prop('plastic_monobloc_chair_01', f, 17.6, 0.9, 2.8, { tilt: [1.45, 0], y: 0.3, collide: false });
    this.prop('plastic_monobloc_chair_01', f, 18.6, 0.7, 0.7, { y: 0.62, tilt: [0.2, 0.3], collide: false });
    this.prop('plastic_monobloc_chair_01', f, 15.3, 1.1, -0.6, { tilt: [0, 1.5], y: 0.25, collide: false });
    this.decalWall(DECAL.hand, f, 'x', 0, 1, 15.3, 1.45, 0.5, 0.5, 0.3);
    this.decalWall(DECAL.hand, f, 'x', 0, 1, 19.7, 1.2, 0.5, 0.5, -0.4);
    this.decalWall(DECAL.scratch, f, 'x', 0, 1, 19.9, 0.9, 0.9, 1.0);
    // 紅漆塗字與尋人啟事
    this.scrawl(f, '救救我們', 22.9, 1.75, 0.03, 0, 2.2);
    this.scrawl(f, '別出聲', 29.4, 2.05, 11.83, Math.PI, 1.9);
    this.decalWall(DECAL.posterA, f, 'x', 12, -1, 24.2, 1.55, 0.5, 0.7);
    this.decalWall(DECAL.posterB, f, 'x', 12, -1, 24.9, 1.5, 0.5, 0.7, 0.05);
    this.decalWall(DECAL.posterC, f, 'z', 32, -1, 6.2, 1.55, 0.5, 0.7);
    this.decalWall(DECAL.posterA, f, 'z', 32, -1, 6.9, 1.45, 0.5, 0.7, -0.08);
    // 倒下的點滴架、面壁的輪椅、布單推車、更多落下的天花板與垂下的電線
    { const iv = P.ivStand(B); iv.rotation.z = Math.PI / 2 - 0.08; this.add(f, iv, 22.8, 0.05, 5.6, 0.9); }
    this.prop('wheelchair_01', f, 30.9, 11.1, Math.PI);
    this.put(f, Q.linenCart(X, B, 3), 24.4, 10.9, 0.15, [0.9, 0.6, 1.1]);
    this.ceilingDebris(f, 2, 12, 1, 9, 5);
    this.add(f, P.hangingWires(B, 4, 1.7, 21), 24.8, CEIL, 3.4);
    this.add(f, P.hangingWires(B, 3, 1.3, 22), 8.5, CEIL, 6.2);
    this.papers(f, 18, 26, 2, 9, 16);
    this.decalFloor(DECAL.footprints, f, 12.0, 7.0, 0.9, 1.6, 0.9);

    // 急診走廊（大面積積水）
    this.anchors.waters.push({ floor: f, x0: 7, x1: 41.5, z0: 12.1, z1: 14.9 });
    for (let x = 9; x < 42; x += 6) this.fluo(f, x, 13.5, 0, this.r() < 0.5, x === 21, 34);
    this.scatterRoomDecals(f, 6, 42, 12, 15, 1.0);
    this.add(f, P.ivStand(B), 30, 0, 14.4).rotation.y = 1;
    const dropIV = P.ivStand(B); this.add(f, dropIV, 12.5, 0, 14.5);
    this.anchors.drops.push({ floor: f, obj: dropIV, pos: new THREE.Vector3(12.5, y0, 14.5), trigger: new THREE.Vector3(16, y0, 13.5), kind: 'iv' });
    this.prop('industrial_storage_cart', f, 37.5, 14.2, Math.PI / 2);
    this.put(f, Q.gurney(X, B, null, 2), 25.5, 14.3, Math.PI / 2 + 0.1, [2.0, 0.7, 0.9]);
    this.papers(f, 7, 41, 12.2, 14.8, 16);

    // 藥局 x∈[6,14]
    this.door('pharmacy', { floor: f, axis: 'x', at: 15, a: 10, into: 1 });
    for (let i = 0; i < 6; i++) this.prop('worn_metal_rack', f, 7 + i * 1.1, 19.55, Math.PI);
    this.prop('worn_metal_rack', f, 6.45, 17.5, Math.PI / 2);
    this.prop('worn_metal_rack', f, 13.55, 17.2, -Math.PI / 2);
    this.prop('medical_box', f, 9, 17.2, 0.4); this.prop('cardboard_box_01', f, 12.5, 16.2, 0.9);
    this.prop('medical_box', f, 7.1, 19.5, 0.1, { y: 0.95, collide: false });
    this.prop('medical_box', f, 10.4, 19.5, -0.1, { y: 1.35, collide: false });
    this.addBottles(f, 8, 19.45, 3, 0.55); this.addBottles(f, 11, 19.45, 3, 1.0);
    this.papers(f, 6.5, 13.5, 15.5, 18.5, 14);
    this.scatterRoomDecals(f, 6, 14, 15, D, 1.2, false);

    // 急診留觀區：病床＋破塑膠簾＋監視器
    for (let i = 0; i < 5; i++) {
      const x = 16.5 + i * 5.2;
      this.prop('old_bed_frame', f, x, 18.6, (this.r() - 0.5) * 0.2);
      if (this.r() < 0.8) this.add(f, Q.bedding(X, 20 + i), x, 0.44, 18.6, 0);
      if (i < 4) { const c = P.curtain(B, 2.6, 2.2); this.add(f, c, x + 2.6, 0.25, 18.4, Math.PI / 2); }
      if (this.r() < 0.6) this.add(f, P.ivStand(B), x - 0.9, 0, 19.3);
      if (this.r() < 0.5) this.put(f, Q.monitorStand(X, B), x + 0.9, 19.4, Math.PI, [0.4, 0.4, 1.6]);
      this.wallPanel(f, Q.oxygenPanel(X, B, 1.2), x, D - 0.15, Math.PI, 1.2);
    }
    this.note(f, 21.7, 0.62, 18.4, 'n2');
    this.prop('wheelchair_01', f, 40, 16.5, -2.4);
    this.put(f, Q.screenPartition(X, B, 4), 35.5, 16.6, 0.3, [1.6, 0.5, 1.7]);
    this.prop('tool_cart', f, 29.6, 16.2, 0.5);
    this.lightSpot(f, 27, CEIL - 0.1, 17.5, 0xd8ecff, 1.8, 'flicker', 8);
    this.fluo(f, 22, 17.5, 0, true); this.fluo(f, 32, 17.5);
    this.scatterRoomDecals(f, 14, 42, 15, D, 1.0, false);
    this.decalWall(DECAL.blood, f, 'x', D, -1, 30, 1.1, 1.6, 1.0);
    this.decalWall(DECAL.hand, f, 'z', 42, -1, 17, 1.5, 0.9, 0.9);
    this.papers(f, 15, 41, 15.5, 19.5, 14);

    // 行政室（反鎖：敲門事件）
    const adm = this.door('admin', { floor: f, axis: 'z', at: 32, a: 6, into: 1, locked: true });
    this.anchors.knockDoors.push(adm);
    this.office(f, 32, 42, 0, 12, 5, { back: 1 });
    this.prop('vintage_cabinet_01', f, 45, 0.5, 0);
    this.decalFloor(DECAL.footprints, f, 33.2, 6, 0.9, 1.6, Math.PI / 2);
  }

  // ======================= 2F：住院病房（樣品走廊風格） =======================
  floor2() {
    const f = 2, B = this.ctx.B, X = this.X;
    const S = [
      { x0: 0, x1: 6, door: 3, floor: 'floorTile', key: 'r2s0' },
      { x0: 6, x1: 12, door: 9, floor: 'floorTile', key: 'r2s1' },
      { x0: 12, x1: 18, door: 15, floor: 'floorTile', key: 'r2s2' },
      { x0: 18, x1: 24, door: 21, floor: 'floorBath', key: 'r2s3' },
      { x0: 24, x1: 30, door: 27, floor: 'floorTile', key: 'r2s4' },
      { x0: 30, x1: 36, door: 33, floor: 'floorTile', key: 'r2s5' },
      { x0: 36, x1: 42, door: 39, dw: 4.4, floor: 'floorLino', noPlate: true, noWin: false },
    ];
    const N = [
      { x0: 6, x1: 12, door: 9, floor: 'floorTile', key: 'r2n1' },
      { x0: 12, x1: 18, door: 15, floor: 'floorTile', key: 'r2n2' },
      { x0: 18, x1: 24, door: 21, floor: 'floorTile', key: 'r2n3' },
      { x0: 24, x1: 30, door: 27, floor: 'floorTile', key: 'r2n4', locked: true },
      { x0: 30, x1: 36, door: 33, floor: 'floorTile', key: 'r2n5' },
      { x0: 36, x1: 42, door: 39, dw: 2, floor: 'floorLino', noPlate: true },
    ];
    // 護理站開放櫃台：南牆在 x∈[36.8,41.2] 是半高櫃台
    S[6].door = 39; S[6].dh = 2.2;
    this.skeleton(f, { south: S, north: N, balcony: [34.6], links: [{ x: 24, side: 'S', a: 4.2, key: 'r2link', into: 1 }], hydrant: 13.5 });
    this.stairs(f, 'E', 'open', { lamp: 'flicker', junk: 'wheelchair', hand: true });
    this.stairs(f, 'W', 'blocked', { lamp: 'off' });
    // 走廊：樣品走廊燈位（9、21、27、39 亮；15、33 垂落；33 即時閃爍）
    this.corridorLights(f, [9, 21, 27, 39], [15, 33], 32.5);
    this.blockade(f, 24.2, 2, 'beds');
    this.anchors.ghostSpots.push({ floor: f, pos: new THREE.Vector3(1.6, f * FH + 0.3, 10), trigger: (p) => p.x < 20 && p.x > 9 && p.z > 8.5 && p.z < 11.5, yaw: Math.PI / 2 });
    this.scatterRoomDecals(f, 0, 42, 8.5, 11.5, 1.1);
    this.decalFloor(DECAL.footprints, f, 6, 10, 0.9, 2.2, Math.PI / 2);
    this.prop('wheelchair_01', f, 12.5, 9.2, 1.4);
    this.prop('industrial_storage_cart', f, 30.5, 11.0, 0);
    this.add(f, P.ivStand(B), 35, 0, 9.0);
    this.put(f, Q.gurney(X, B, null, 5), 17.4, 11.0, Math.PI / 2 - 0.08, [2.0, 0.7, 0.9]);
    this.prop('plastic_monobloc_chair_01', f, 7.6, 8.9, 0.4); this.prop('plastic_monobloc_chair_01', f, 8.3, 8.9, -0.2);
    this.papers(f, 1, 41, 8.8, 11.2, 22);
    this.decalWall(DECAL.scratch, f, 'x', 11.5, 1, 26, 1.0, 0.9, 1.0);

    // 南側
    this.storage(f, 0, 6, 0, 8.5, 1, { kind: 'linen' });
    this.ward(f, 6, 12, true, 2, 1, { wins: [9] });
    this.ward(f, 12, 18, true, 3, 2, { wins: [15] });
    this.treatment(f, 18, 24, 0, 8.5, 3);
    this.ward(f, 24, 30, true, 3, 4, { chaos: true, wins: [27] });
    this.ward(f, 30, 36, true, 1, 5, { wins: [34.6] });
    // 護理站（環形櫃台、閃爍的監視器、斷線電話）
    this.kb(f, 'wood', 37.7, 41.8, 0, 1.0, 7.0, 7.8, { uv: 1.5 });
    this.kb(f, 'wood', 37.7, 38.4, 0, 1.0, 4.6, 7.0, { uv: 1.5 });
    this.kb(f, 'frame', 37.6, 41.9, 1.0, 1.05, 6.9, 7.9, { solid: false, uv: 1 });
    const mon = this.prop('Television_01', f, 38.2, 7.4, Math.PI, { y: 1.05, collide: false, scale: 0.75 });
    this.anchors.tvs.push({ floor: f, obj: mon, pos: new THREE.Vector3(38.2, f * FH + 1.25, 7.4), yaw: Math.PI, monitor: true, scale: 0.75 });
    const ph = P.rotaryPhone(B, true); this.add(f, ph, 40.3, 1.05, 7.4, Math.PI);
    this.anchors.phones.push({ floor: f, obj: ph, pos: new THREE.Vector3(40.3, f * FH + 1.15, 7.4) });
    this.note(f, 39.4, 1.05, 7.5, 'n4');
    this.prop('drawer_cabinet', f, 39, 0.5, 0); this.prop('metal_office_desk', f, 39.5, 3.0, 0);
    this.prop('binder_notebook', f, 39.0, 3.0, 0.6, { y: 0.79, collide: false });
    this.prop('SchoolChair_01', f, 38.5, 5.0, 0.4);
    this.prop('vintage_cabinet_01', f, 41.5, 3.4, -Math.PI / 2);
    this.add(f, Q.xrayViewer(X, B, true), 36.12, 0, 2.4, Math.PI / 2);
    this.bakeLights.push({ floor: f, kind: 'area', p: [36.3, f * FH + 1.6, 2.4], size: 0.6, power: 3, color: [0.75, 0.9, 1.0], dir: [1, 0, 0] });
    this.lightSpot(f, 38.2, 1.4, 6.8, 0x9fc8ff, 0.9, 'monitor', 5);
    this.papers(f, 36.5, 41.5, 0.5, 6.5, 16);
    this.scatterRoomDecals(f, 36, 42, 0, 8.5, 0.8);
    // 北側
    this.office(f, 6, 12, 11.5, D, 6, { back: -1 });
    this.ward(f, 12, 18, false, 3, 7, { wins: [15] });
    this.note(f, 13.6, 0.62, 18.4, 'n3');
    this.utility(f, 18, 24, 11.5, D, 8);
    this.ward(f, 24, 30, false, 3, 9, { empty: true, wins: [27] });
    this.ward(f, 30, 36, false, 2, 10, { wins: [33] });
    // 交誼廳
    const tv2 = this.prop('Television_01', f, 41.4, 18.8, -Math.PI * 0.72, { y: 0.88, collide: false });
    this.prop('metal_stool_01', f, 41.4, 18.8, 0);
    this.anchors.tvs.push({ floor: f, obj: tv2, pos: new THREE.Vector3(41.4, f * FH + 1.1, 18.8), yaw: -Math.PI * 0.72 });
    for (let i = 0; i < 4; i++) this.prop('plastic_monobloc_chair_01', f, 37.5 + (i % 2) * 1.3, 15 + Math.floor(i / 2) * 1.3, 2.4 + this.r());
    this.prop('Sofa_01', f, 37.2, 19.3, Math.PI);
    this.prop('metal_office_desk', f, 38.2, 13.4, 0.1);
    this.prop('ceiling_fan', f, 39, 16.5, 0.3, { y: CEIL, collide: false });
    this.add(f, P.hangingWires(B, 3, 1.2, 4), 38, CEIL, 16);
    this.papers(f, 36.5, 41.5, 12, 19.5, 10);
    this.scatterRoomDecals(f, 36, 42, 11.5, D, 1.0);
    this.bathroom(f, 2);
    // 事件
    const d = this.doors;
    this.anchors.glassDoors.push(d.r2s1, d.r2n2); this.anchors.dissolveDoors.push(d.r2s5, d.r2n1); this.anchors.knockDoors.push(d.r2n4);
  }

  // ======================= 3F：手術部 =======================
  floor3() {
    const f = 3, B = this.ctx.B, X = this.X;
    const S = [
      { x0: 0, x1: 6, door: 3, floor: 'floorBath', key: 'r3s0', glass: false },
      { x0: 6, x1: 14, door: 10, floor: 'floorBath', key: 'or1', glass: true },
      { x0: 14, x1: 18, door: null, floor: 'floorBath', wall: 'tile', lower: null },
      { x0: 18, x1: 30, door: null, floor: 'floorBath', noPlate: true },
      { x0: 30, x1: 42, door: 36, dw: 2.0, floor: 'floorBath', noPlate: true },
    ];
    const N = [
      { x0: 6, x1: 14, door: 9, floor: 'floorBath', key: 'specimen' },
      { x0: 14, x1: 24, door: 19, floor: 'floorLino', key: 'pacu' },
      { x0: 24, x1: 32, door: 28, floor: 'floorTile', key: 'anes', metal: true },
      { x0: 32, x1: 42, door: 37, floor: 'floorTile', key: 'surgLounge' },
    ];
    this.skeleton(f, { wall: 'wallA', lower: 'tile', south: S, north: N, links: [{ x: 14, side: 'S', a: 4.25, w: 1.4, h: 2.3, noDoor: true }, { x: 18, side: 'S', a: 4.25, w: 1.4, h: 2.3, noDoor: true }, { x: 30, side: 'S', a: 4.25, w: 1.8, h: 2.3, noDoor: true }], hydrant: 31.5 });
    this.stairs(f, 'E', 'blocked', { lamp: 'flicker' });
    this.stairs(f, 'W', 'open', { lamp: 'flicker', junk: 'bags', graffiti: true });
    this.corridorLights(f, [3, 33, 39], [21, 27], 15);
    this.blockade(f, 21, 3, 'collapse');
    this.scatterRoomDecals(f, 0, 42, 8.5, 11.5, 1.1);
    this.decalWall(DECAL.soot, f, 'x', 11.5, -1, 9, 2.4, 3, 1.8);
    this.prop('industrial_storage_cart', f, 15.5, 9.2, Math.PI / 2);
    this.put(f, Q.gurney(X, B, 'sheet', 11), 38.6, 11.0, Math.PI / 2 + 0.1, [2.0, 0.7, 0.9]);
    this.prop('wheelchair_01', f, 4.5, 10.8, 3.6);
    this.papers(f, 1, 41, 8.8, 11.2, 20);
    // 斷電半開的自動雙開門（手術區入口）
    for (const s of [-1, 1]) {
      const leaf = new THREE.Mesh(new THREE.BoxGeometry(0.95, 2.25, 0.05), this.ctx.M.rustyPaint);
      leaf.castShadow = true; this.add(f, leaf, 36 + s * 0.98, 1.13, 8.3, s * 0.25, false);
      const win = new THREE.Mesh(new THREE.PlaneGeometry(0.4, 0.4), this.ctx.frosted); this.add(f, win, 36 + s * 0.98, 1.6, 8.27, s * 0.25, false);
    }
    this.decalWall(DECAL.plate, f, 'x', 8.5, 1, 38, 2.4, 0.5, 0.3);
    // 術前準備區 x∈[30,42]：推床與圍簾
    for (let i = 0; i < 3; i++) this.put(f, Q.gurney(X, B, i === 1 ? 'sheet' : null, 30 + i), 32 + i * 3.2, 2.2, 0.08 * (i - 1), [0.7, 2.0, 0.9]);
    for (let i = 0; i < 2; i++) this.add(f, P.curtain(B, 2.4, 2.25), 33.6 + i * 3.2, 0.2, 2.4, Math.PI / 2);
    this.prop('vintage_cabinet_01', f, 40.8, 6.6, -Math.PI / 2);
    this.prop('medical_box', f, 33.5, 5.6, 0.5);
    this.prop('steel_frame_shelves_02', f, 41.6, 1.5, -Math.PI / 2);
    this.lightSpot(f, 36, CEIL - 0.1, 4, 0xd0e6ff, 1.4, 'flicker', 8);
    this.scatterRoomDecals(f, 30, 42, 0, 8.5, 1);
    this.papers(f, 31, 41, 4, 7.5, 10);
    // 第二手術室 x∈[18,30]（鬼魂在手術台）
    const or2 = this.operatingRoom(f, 18, 30, 0, 8.5, 2, { lit: true });
    this.anchors.orLamp = or2.lamp.userData.lensMat;
    this.lightSpot(f, or2.cx, 2.35, or2.cz, 0xfff2de, 0, 'orlamp', 7);
    this.anchors.ghostSpots.push({ floor: f, pos: new THREE.Vector3(or2.cx, f * FH + 1.1, or2.cz), trigger: (p) => p.x > 29 && p.x < 32 && p.z < 8.5, yaw: -Math.PI / 2, onTable: true });
    const tray = this.prop('medical_box', f, or2.cx + 2.2, or2.cz + 2.0, 0.2, { y: 0.92, collide: false });
    this.prop('metal_stool_01', f, or2.cx + 2.2, or2.cz + 2.0, 0);
    this.anchors.drops.push({ floor: f, obj: tray, pos: new THREE.Vector3(or2.cx + 2.2, f * FH + 0.92, or2.cz + 2.0), trigger: new THREE.Vector3(20, f * FH, 4.25), kind: 'tray' });
    // 刷手間 x∈[14,18]
    for (let i = 0; i < 3; i++) this.put(f, Q.sink(X, B), 14.9 + i * 1.1, 0.32, 0, [0.6, 0.45, 0.9]);
    this.prop('drawer_cabinet', f, 16, 8.0, Math.PI);
    this.decalWall(DECAL.hand, f, 'x', 0.25, 1, 16.2, 1.5, 0.8, 0.8);
    // 第一手術室 x∈[6,14]
    this.operatingRoom(f, 6, 14, 0, 8.5, 1);
    this.note(f, 10.4, 0.98, 4.0, 'n6');
    // 無菌儲藏 x∈[0,6]
    this.storage(f, 0, 6, 0, 8.5, 31, { kind: 'sterile' });
    // 北側：病理標本室、恢復室、麻醉藥品庫、外科醫師休息室
    {
      const k = this.kit;
      for (let s = 0; s < 2; s++) {
        const x = 8 + s * 3.6;
        for (const yy of [0.25, 0.85, 1.45, 2.05]) this.kb(f, 'steelShelf', x - 1.3, x + 1.3, yy, yy + 0.05, 19.3, 19.9, { solid: false, uv: 1 });
        for (const lx of [x - 1.27, x + 1.27]) for (const lz of [19.33, 19.87]) this.kb(f, 'frame', lx - 0.025, lx + 0.025, 0, 2.15, lz - 0.025, lz + 0.025, { solid: false, grime: false, uv: 1 });
        for (const y of [0.9, 1.5, 2.1]) for (let j = 0; j < 4; j++) { if (this.r() < 0.2) continue; this.add(f, P.specimenJar(B, s * 13 + j * 3 + Math.floor(y * 10)), x - 1.0 + j * 0.65 + (this.r() - 0.5) * 0.15, y, 19.6); }
      }
      this.solid(f, 9.8, 19.6, 7.4, 0.7, 2.2);
      this.kb(f, 'steelShelf', 7.5, 11, 0.88, 0.92, 14.5, 15.5, { uv: 1 });
      this.kb(f, 'steelShelf', 7.5, 11, 0.12, 0.15, 14.6, 15.4, { solid: false, uv: 1 }); // 下層板
      for (const lx of [7.56, 10.94]) for (const lz of [14.56, 15.44]) this.kb(f, 'frame', lx - 0.03, lx + 0.03, 0, 0.88, lz - 0.03, lz + 0.03, { solid: false, grime: false, uv: 1 });
      this.solid(f, 9.25, 15, 3.5, 1, 0.9);
      for (let j = 0; j < 4; j++) this.add(f, P.specimenJar(B, 40 + j), 7.9 + j * 0.8, 0.92, 15 + (this.r() - 0.5) * 0.4);
      this.prop('vintage_microscope', f, 10.6, 15.2, 2.5, { y: 0.92, collide: false });
      this.prop('chemistry_set', f, 8.8, 15.0, 0.1, { y: 0.92, collide: false });
      this.scatterRoomDecals(f, 6, 14, 11.5, D, 1.0, false);
      void k;
    }
    this.bays(f, 14, 24, false, 3, 6, { vent: false });
    this.storage(f, 24, 32, 11.5, D, 33, { kind: 'gas' });
    for (let i = 0; i < 6; i++) this.prop('propane_tank', f, 30.5 + (i % 3) * 0.38, 13 + Math.floor(i / 3) * 0.4, 0);
    this.lockerRoom(f, 32, 42, 11.5, D, 9);
    this.prop('Sofa_01', f, 40.6, 14.5, -Math.PI / 2);
    this.prop('vintage_radio_transceiver', f, 33.5, 12.4, 0.4, { scale: 0.6 });
    this.bathroom(f, 3);
    const d = this.doors;
    this.anchors.glassDoors.push(d.or1, d.pacu); this.anchors.dissolveDoors.push(d.specimen);
  }

  // ======================= 4F：加護病房、產科、嬰兒室 =======================
  floor4() {
    const f = 4, B = this.ctx.B, X = this.X;
    const S = [
      { x0: 0, x1: 6, door: 3, floor: 'floorTile', key: 'r4s0' },
      { x0: 6, x1: 30, door: 9, door2: 27, floor: 'floorLino', key: 'icuW', glass: true },
      { x0: 30, x1: 42, door: 36, floor: 'floorLino', key: 'nursery', glass: true },
    ];
    const N = [
      { x0: 6, x1: 14, door: 10, floor: 'floorBath', key: 'delivery' },
      { x0: 14, x1: 22, door: 18, floor: 'floorTile', key: 'labor' },
      { x0: 22, x1: 30, door: 26, floor: 'floorLino', key: 'nicu', locked: true },
      { x0: 30, x1: 42, door: 36, floor: 'floorTile', key: 'mat4' },
    ];
    this.skeleton(f, { wall: 'paper', lower: 'tile', south: S, north: N, balcony: [37.1], hydrant: 33 });
    this.stairs(f, 'E', 'open', { lamp: 'on', junk: 'gurney', hand: true });
    this.stairs(f, 'W', 'blocked', { lamp: 'flicker' });
    this.corridorLights(f, [3, 27, 39], [15, 21], 33);
    this.blockade(f, 21.5, 4, 'beds');
    this.scatterRoomDecals(f, 0, 42, 8.5, 11.5, 1.1);
    this.prop('wheelchair_01', f, 31.5, 10.8, 2.0);
    this.add(f, P.ivStand(B), 7.5, 0, 9.0);
    this.put(f, Q.linenCart(X, B, 4), 38.4, 9.2, 0.2, [0.65, 0.95, 1.0]);
    this.papers(f, 1, 41, 8.8, 11.2, 20);
    this.anchors.ghostSpots.push({ floor: f, pos: new THREE.Vector3(40.5, f * FH + 0.3, 10), trigger: (p) => p.x > 24 && p.x < 31 && p.z > 8.5 && p.z < 11.5, yaw: -Math.PI / 2 });
    // 加護病房 x∈[6,30]：6 床＋中央護理台
    this.bays(f, 6, 30, true, 6, 4, { vent: true, missing: true });
    this.kb(f, 'wood', 14, 22, 0, 1.0, 5.4, 6.0, { uv: 1.5 });
    this.kb(f, 'frame', 13.9, 22.1, 1.0, 1.05, 5.3, 6.1, { solid: false, uv: 1 });
    for (let i = 0; i < 3; i++) { const m = Q.monitorStand(X, B); m.children.slice(0, 2).forEach((c) => (c.visible = false)); this.add(f, m, 15.5 + i * 2.5, -0.35, 5.7, Math.PI); this.anchors.screens.push({ floor: f, mat: m.userData.screen, pos: new THREE.Vector3(15.5 + i * 2.5, f * FH + 1.1, 5.7) }); }
    this.prop('SchoolChair_01', f, 17, 6.8, 2.6); this.prop('SchoolChair_01', f, 20, 7.0, 3.6);
    const ph = P.rotaryPhone(B, true); this.add(f, ph, 21.2, 1.0, 5.7, Math.PI);
    this.anchors.phones.push({ floor: f, obj: ph, pos: new THREE.Vector3(21.2, f * FH + 1.1, 5.7) });
    this.papers(f, 7, 29, 3.5, 8, 26);
    this.scatterRoomDecals(f, 6, 30, 0, 8.5, 0.8);
    this.lightSpot(f, 18, 1.4, 5.7, 0x7dffb0, 0.7, 'monitor', 5);
    this.fluo(f, 12, 4, 0, false, true, 26); this.fluo(f, 24, 4, 0, true, false);
    // 嬰兒室 x∈[30,42]
    for (let i = 0; i < 4; i++) for (let j = 0; j < 2; j++) this.put(f, Q.bassinet(X, B), 31.6 + i * 1.25, 2.0 + j * 1.6, (this.r() - 0.5) * 0.3, [0.5, 0.8, 0.95]);
    for (let i = 0; i < 2; i++) this.put(f, Q.incubator(X, B), 38.8 + i * 1.5, 2.2, 0, [0.62, 1.0, 1.25]);
    this.prop('vintage_cabinet_01', f, 41.4, 6.4, -Math.PI / 2);
    this.prop('ClassicNightstand_01', f, 30.6, 6.8, Math.PI / 2);
    this.note(f, 30.65, 0.7, 6.8, 'n9');
    this.prop('wall_clock', f, 36, 0.32, 0, { y: 2.3, collide: false });
    this.papers(f, 31, 41, 4.5, 7.8, 10);
    this.scatterRoomDecals(f, 30, 42, 0, 8.5, 0.9, true);
    this.lightSpot(f, 36, CEIL - 0.2, 3.5, 0xd0e6ff, 1.2, 'flicker', 7);
    // 0～6：加護病房器材室
    this.storage(f, 0, 6, 0, 8.5, 41, { kind: 'equip' });
    // 北側：產房、待產室、新生兒加護、產後病房
    this.prop('old_bed_frame', f, 10, 17.8, Math.PI); this.add(f, Q.bedding(X, 2), 10, 0.44, 17.8, Math.PI);
    this.add(f, P.curtain(B, 3, 2.3), 8.0, 0.2, 16.2, 0); this.prop('vintage_cabinet_01', f, 13.4, 16.5, -Math.PI / 2);
    this.prop('tool_cart', f, 11.8, 15.6, 0.6); this.put(f, Q.monitorStand(X, B), 8.4, 19.2, Math.PI, [0.4, 0.4, 1.6]);
    this.add(f, P.ivStand(B), 11.4, 0, 19.2); this.put(f, Q.sink(X, B), 6.12, 13.5, Math.PI / 2, [0.45, 0.6, 0.9]);
    this.decalWall(DECAL.hand, f, 'z', 14, -1, 16.3, 1.3, 1.0, 1.0);
    this.decalFloor(DECAL.blood, f, 10.2, 15.8, 1.4, 1.0, 0.4);
    this.scatterRoomDecals(f, 6, 14, 11.5, D, 1, false);
    this.ward(f, 14, 22, false, 2, 44, { wins: [18] });
    for (let i = 0; i < 3; i++) for (let j = 0; j < 2; j++) this.put(f, Q.incubator(X, B), 23.4 + i * 2.4, 15 + j * 2.6, 0, [0.62, 1.0, 1.25]);
    this.scatterRoomDecals(f, 22, 30, 11.5, D, 1, false);
    this.ward(f, 30, 42, false, 4, 45, { wins: [33, 39] });
    for (let i = 0; i < 3; i++) this.put(f, Q.bassinet(X, B), 32.2 + i * 3.1, 16.6, 0.2, [0.5, 0.8, 0.95]);
    this.bathroom(f, 4);
    const d = this.doors;
    this.anchors.glassDoors.push(d.nursery, d.labor); this.anchors.dissolveDoors.push(d.delivery); this.anchors.knockDoors.push(d.nicu);
  }

  // ======================= 5F：員工區（休息室、餐廳、廚房、更衣室、值班室、會議室、病歷室） =======================
  floor5() {
    const f = 5, B = this.ctx.B, X = this.X;
    const S = [
      { x0: 0, x1: 6, door: 3, floor: 'floorConc', key: 'jan5', metal: true },
      { x0: 6, x1: 12, door: 9, floor: 'floorBath', key: 'lockM' },
      { x0: 12, x1: 18, door: 15, floor: 'floorBath', key: 'lockF' },
      { x0: 18, x1: 24, door: 21, floor: 'floorBath', key: 'kitchen5', metal: true },
      { x0: 24, x1: 36, door: 33, dw: 2.0, floor: 'floorLino', noPlate: true },
      { x0: 36, x1: 42, door: 39, floor: 'floorTile', key: 'lounge5' },
    ];
    const N = [
      { x0: 6, x1: 12, door: 9, floor: 'floorTile', key: 'oncall1' },
      { x0: 12, x1: 18, door: 15, floor: 'floorTile', key: 'oncall2', locked: true },
      { x0: 18, x1: 26, door: 22, floor: 'floorTile', key: 'meet5' },
      { x0: 26, x1: 42, door: 30, floor: 'floorTile', key: 'records5' },
    ];
    this.skeleton(f, { wall: 'paper', lower: 'wood', south: S, north: N, balcony: [40.9], links: [{ x: 24, side: 'S', a: 4.25, w: 1.4, h: 2.3, noDoor: true }], hydrant: 27.5 });
    this.stairs(f, 'E', 'blocked', { lamp: 'flicker', hand: true });
    this.stairs(f, 'W', 'open', { lamp: 'flicker', junk: 'wheelchair', graffiti: true });
    this.corridorLights(f, [3, 15, 39], [27], 9);
    this.blockade(f, 27, 5, 'tables');
    this.scatterRoomDecals(f, 0, 42, 8.5, 11.5, 1.1);
    { const vm = Q.vendingMachine(X, B, true); this.put(f, vm, 41.4, 9.0, -Math.PI / 2, [0.95, 0.8, 1.9]); this.anchors.vend.push({ floor: f, mat: vm.userData.panel }); this.bakeLights.push({ floor: f, kind: 'area', p: [40.95, f * FH + 1.2, 9.0], size: 0.6, power: 5, color: [1.0, 0.85, 0.65], dir: [-1, 0, 0] }); }
    this.prop('korean_public_payphone_01', f, 41.85, 11.0, -Math.PI / 2, { y: 1.05, collide: false });
    this.prop('plastic_monobloc_chair_01', f, 35.5, 8.9, 0.6); this.prop('wooden_ladder', f, 12, 11.1, 0.1);
    this.papers(f, 1, 41, 8.8, 11.2, 22);
    this.anchors.ghostSpots.push({ floor: f, pos: new THREE.Vector3(1.2, f * FH + 0.3, 10), trigger: (p) => p.x > 8 && p.x < 20 && p.z > 8.5 && p.z < 11.5, yaw: Math.PI / 2 });
    // 南側
    this.storage(f, 0, 6, 0, 8.5, 51, { kind: 'janitor' });
    this.prop('plastic_broom', f, 5.5, 7.8, 0, { collide: false }); this.prop('multi_cleaner_5_litre', f, 4.8, 7.6, 0.4);
    this.lockerRoom(f, 6, 12, 0, 8.5, 52);
    this.lockerRoom(f, 12, 18, 0, 8.5, 53);
    this.kitchen(f, 18, 24, 0, 8.5, 54);
    this.cafeteria(f, 24, 36, 0, 8.5, 55);
    this.lounge(f, 36, 42, 0, 8.5, 56, { vend: false });
    this.note(f, 38.0, 0.53, 2.0, 'n10');
    { const tv = this.prop('Television_01', f, 41.2, 7.4, -Math.PI * 0.8, { y: 0.88, collide: false }); this.prop('metal_stool_01', f, 41.2, 7.4, 0); this.anchors.tvs.push({ floor: f, obj: tv, pos: new THREE.Vector3(41.2, f * FH + 1.1, 7.4), yaw: -Math.PI * 0.8 }); }
    this.fluo(f, 30, 4, 0, false, true, 30); this.fluo(f, 39, 4, 0, true, false);
    this.lightSpot(f, 30, CEIL - 0.1, 4, 0xd8f0ff, 2.4, 'flicker', 8);
    // 北側
    this.onCall(f, 6, 12, 11.5, D, 57);
    this.onCall(f, 12, 18, 11.5, D, 58);
    this.meeting(f, 18, 26, 11.5, D, 59);
    this.records(f, 26, 42, 11.5, D, 60);
    this.note(f, 40.5, 1.88, 13.0, 'n5');
    this.bathroom(f, 5);
    const d = this.doors;
    this.anchors.glassDoors.push(d.oncall1, d.meet5); this.anchors.dissolveDoors.push(d.lounge5); this.anchors.knockDoors.push(d.oncall2);
  }

  // ======================= 6F：精神科隔離區與院長室（頂樓鑰匙） =======================
  floor6() {
    const f = 6, k = this.kit, B = this.ctx.B, X = this.X;
    const S = [
      { x0: 0, x1: 6, door: 3, floor: 'floorConc', key: 'r6s0', metal: true },
      ...[6, 12, 18, 24].map((x0, i) => ({ x0, x1: x0 + 6, door: x0 + 3, key: 'c6' + i, metal: true, locked: i === 1 || i === 3 })),
      { x0: 30, x1: 42, door: 36, floor: 'floorTile', key: 'restraint', metal: true },
    ];
    const N = [
      { x0: 6, x1: 14, door: 10, floor: 'floorConc', key: 'store6' },
      { x0: 14, x1: 30, door: 17, floor: 'floorBath', key: 'ect' },
      { x0: 30, x1: 42, door: 36, floor: 'wood', floorUv: 2.5, key: 'office' },
    ];
    // ECT 治療室第二道門（閘門東側）：繞過鎖死的鐵柵門
    N[1].door2 = 29;
    this.skeleton(f, { south: S, north: N, boarded: true, hydrant: 9.5 });
    this.stairs(f, 'E', 'open', { lamp: 'flicker', junk: 'bags' });
    this.stairTop(f, 'W');
    this.corridorLights(f, [3, 33], [9, 21, 27], 15);
    this.scatterRoomDecals(f, 0, 42, 8.5, 11.5, 1.4);
    this.decalWall(DECAL.graffiti, f, 'x', 8.5, 1, 13, 1.6, 1.5, 1.5);
    this.decalWall(DECAL.hand, f, 'x', 11.5, -1, 22, 1.3, 1.0, 1.0);
    this.anchors.ghostSpots.push({ floor: f, pos: new THREE.Vector3(26.5, f * FH + 0.3, 10), trigger: (p) => p.x > 8 && p.x < 18 && p.z > 8.5 && p.z < 11.5, yaw: -Math.PI / 2 });
    this.papers(f, 1, 41, 8.8, 11.2, 24);
    // 鐵柵欄閘門（鎖死）：擋住走廊，需穿過北側 ECT 治療室
    const bars = P.ironBars(this.ctx.kM, 3.0, 3.2); this.add(f, bars, 28, 0, 10, Math.PI / 2, false);
    this.solid(f, 28, 10, 0.15, 3.2, 3.2);
    this.info(f, 27.6, 1.2, 10, '鐵柵門被鎖死了', 'gateLocked', 0.9);
    this.ctx.decals.add(DECAL.scratch, f, new THREE.Vector3(27.85, f * FH + 1.1, 9.0), 'x-', 0.8, 0.8);
    // 隔離病房（軟墊牆、抓痕）
    [6, 12, 18, 24].forEach((x0, i) => {
      for (const [ax, at, a0, a1] of [['x', 0.3, x0 + 0.1, x0 + 5.9], ['z', x0 + 0.2, 0.3, 8.3], ['z', x0 + 5.8, 0.3, 8.3]]) {
        if (ax === 'x') this.kb(f, 'pad', a0, a1, 0, 2.8, at - 0.07, at + 0.07, { solid: false, uv: 0.9 });
        else this.kb(f, 'pad', at - 0.07, at + 0.07, 0, 2.8, a0, a1, { solid: false, uv: 0.9 });
      }
      k.overlay(f, 'pad', x0 + 0.1, x0 + 5.9, 0.1, 8.4, { uv: 0.9, tint: 0.8 });
      if (i % 2 === 0) { this.prop('old_bed_frame', f, x0 + 1.2, 2.0, 0); this.add(f, Q.bedding(X, 60 + i), x0 + 1.2, 0.44, 2.0, 0); }
      else { const m = Q.mattress(X, 70 + i); m.rotation.z = 0.15; this.add(f, m, x0 + 3, 0.05, 3, 0.4); }
      this.decalWall(DECAL.scratch, f, 'x', 0.3, 1, x0 + 2 + this.r() * 2, 1.2, 1.1, 1.2);
      this.decalWall(DECAL.scratch, f, 'z', x0 + 5.8, -1, 4 + this.r() * 2, 1.0, 1.0, 1.1);
      if (i === 2) this.decalWall(DECAL.blood, f, 'z', x0 + 0.2, 1, 5, 1.2, 1.4, 1.0);
      this.papers(f, x0 + 1, x0 + 5, 3, 7, 5);
      this.scatterRoomDecals(f, x0, x0 + 6, 0, 8.5, 0.5, false);
    });
    const dd = this.doors;
    this.anchors.knockDoors.push(dd.c63); this.anchors.dissolveDoors.push(dd.c60, dd.c62);
    // 束縛室
    this.prop('old_bed_frame', f, 36, 3, Math.PI / 2); this.add(f, Q.bedding(X, 77), 36, 0.44, 3, Math.PI / 2);
    for (const z of [2.4, 3.6]) this.add(f, new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.02, 0.9), this.X.bag), 35.6 + 0.8, 0.62, z, 0);
    this.prop('wheelchair_01', f, 40, 6.5, 2); this.put(f, Q.anesthesiaMachine(X, B), 33.2, 2.4, Math.PI / 2, [0.6, 0.55, 1.5]);
    this.add(f, P.ivStand(B), 38.2, 0, 2.0);
    this.scatterRoomDecals(f, 30, 42, 0, 8.5, 1.2);
    this.storage(f, 0, 6, 0, 8.5, 61, { kind: 'effects' });
    // 北側：儲藏室、ECT 治療室、院長室
    this.storage(f, 6, 14, 11.5, D, 62, { kind: 'records' });
    this.prop('wooden_crate_01', f, 8, 14, 0.3); this.prop('wooden_crate_01', f, 8.9, 14.3, 0.1);
    // ECT 治療室（電療床、機器、浴缸般的水療槽）
    for (let i = 0; i < 3; i++) {
      const x = 16.5 + i * 4.2;
      this.prop('old_bed_frame', f, x, 17.6, Math.PI); this.add(f, Q.bedding(X, 80 + i), x, 0.44, 17.6, Math.PI);
      this.put(f, Q.anesthesiaMachine(X, B), x + 1.1, 18.9, Math.PI, [0.6, 0.55, 1.5]);
      if (i < 2) this.add(f, P.curtain(B, 2.6, 2.25), x + 2.1, 0.2, 17.4, Math.PI / 2);
    }
    this.kb(f, 'tile', 22, 24.4, 0, 0.75, 13.0, 14.1, { uv: 1 });
    this.prop('tool_cart', f, 24.8, 14.6, 0.4);
    this.prop('vintage_cabinet_01', f, 29.4, 16.5, -Math.PI / 2);
    this.decalFloor(DECAL.blood, f, 21, 16, 1.3, 1, 0.5);
    this.scatterRoomDecals(f, 14, 30, 11.5, D, 1, false);
    this.papers(f, 15, 29, 13, 16, 12);
    this.lightSpot(f, 21, CEIL - 0.2, 16, 0xd0e6ff, 1.6, 'flicker', 7);
    // 院長室
    const kk = this.kit;
    for (const [ax, at, a0, a1] of [['x', D - 0.25, 30.1, 41.9], ['z', 30.25, 11.6, 19.9], ['z', 41.75, 11.6, 19.9]]) {
      if (ax === 'x') this.kb(f, 'paper', a0, a1, 0, CEIL, at - 0.05, at + 0.05, { solid: false, uv: 2 });
      else this.kb(f, 'paper', at - 0.05, at + 0.05, 0, CEIL, a0, a1, { solid: false, uv: 2 });
    }
    void kk;
    this.prop('metal_office_desk', f, 36, 17.6, Math.PI);
    this.prop('SchoolChair_01', f, 36, 18.7, Math.PI);
    this.prop('wooden_bookshelf_worn', f, 31.2, 19.5, Math.PI); this.prop('wooden_bookshelf_worn', f, 32.7, 19.5, Math.PI);
    this.prop('vintage_cabinet_01', f, 40.5, 15, -Math.PI / 2);
    this.prop('ArmChair_01', f, 31.2, 13.0, 2.4); this.prop('CoffeeTable_01', f, 32.6, 14.2, 0.4, { scale: 0.7 });
    this.prop('vintage_telephone_wall_clock', f, 41.6, 17.5, -Math.PI / 2, { y: 1.8, collide: false });
    const ph = P.rotaryPhone(B, true); this.add(f, ph, 37.2, 0.79, 17.5, Math.PI + 0.3);
    this.anchors.phones.push({ floor: f, obj: ph, pos: new THREE.Vector3(37.2, f * FH + 0.9, 17.5) });
    this.note(f, 35.3, 0.8, 17.4, 'n7');
    const key = new THREE.Mesh(new THREE.TorusGeometry(0.02, 0.006, 6, 14), new THREE.MeshStandardMaterial({ color: 0x8a6a2a, metalness: 1, roughness: 0.4 }));
    key.add(new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.008, 0.012), key.material).translateX(0.05));
    key.rotation.x = -Math.PI / 2; this.add(f, key, 36.4, 0.795, 17.3, 0, false);
    this.ctx.interact.add({ type: 'key', pos: new THREE.Vector3(36.4, f * FH + 0.8, 17.3), floor: f, label: '拿起鑰匙', icon: 'hand', size: 0.25, reach: 2.0, mesh: key, action: (it) => { it.enabled = false; key.visible = false; this.ctx.onEvent('key'); } });
    this.prop('office_notepads', f, 36.8, 17.8, 0.2, { y: 0.79, collide: false });
    this.prop('desk_lamp_arm_01', f, 35.2, 17.9, 0.4, { y: 0.79, collide: false });
    this.lightSpot(f, 36, 1.2, 17.2, 0xffb070, 0.0, 'off', 6);
    this.papers(f, 31, 41, 12.5, 16.5, 16);
    this.scatterRoomDecals(f, 30, 42, 11.5, D, 0.7, false);
    this.prop('security_camera_01', f, 0.3, 11.2, Math.PI / 2, { y: CEIL - 0.3, collide: false });
    this.bathroom(f, 6);
  }

  // ======================= 頂樓 =======================
  roof() {
    const f = ROOF, k = this.kit, B = this.ctx.B;
    for (const [ax, at, a0, a1] of [['x', -0.15, -0.3, W + 0.3], ['x', D + 0.15, -0.3, W + 0.3], ['z', -0.15, 0, D], ['z', W + 0.15, 0, D]])
      k.wall(f, ax, at, a0, a1, { mat: 'wallA', h: 1.1, t: 0.3 });
    // 樓梯間屋突（中空，西側鐵門需要鑰匙）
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
    const tower = P.waterTower(this.ctx.kM, B); this.add(f, tower, 34, 0, 7, 0, false);
    this.solid(f, 34, 7, 3, 3, 6);
    this.prop('modular_airduct_rectangular_01', f, 37, 3, 0, { y: 0.6, scale: 0.8, cull: false });
    this.prop('metal_trash_can', f, 41.2, 9.6, -Math.PI / 2);
    this.prop('utility_box_01', f, 40.8, 6.4, -Math.PI / 2, { scale: 1.4 }); this.prop('portable_generator', f, 38.6, 6.6, 0.3);
    for (let i = 0; i < 12; i++) { const z = 1 + this.r() * 18, x = 31 + this.r() * 10; if (z > 11 && z < 15.5) continue; this.decalFloor(i % 3 ? DECAL.puddle : DECAL.stain, f, x, z, 1 + this.r() * 3, 1 + this.r() * 3, this.r() * 6); }
    // 結局：水塔下的輪椅
    this.prop('wheelchair_01', f, 30.8, 7.4, Math.PI / 2 + 0.3, { cull: false });
    this.anchors.ghostSpots.push({ floor: f, pos: new THREE.Vector3(30.8, f * FH + 0.2, 6.2), trigger: (p) => p.x > 12 && p.x < 26, yaw: Math.PI / 2, final: true });
    const paper = new THREE.Mesh(new THREE.PlaneGeometry(0.21, 0.29), this.ctx.paperMat); paper.rotation.x = -Math.PI / 2;
    this.add(f, paper, 30.8, 0.62, 7.4, 0, false);
    this.ctx.interact.add({ type: 'final', pos: new THREE.Vector3(30.8, f * FH + 0.65, 7.4), floor: f, label: '拿起紙條', icon: 'eye', size: 0.4, reach: 2.3, noOcclude: true });    this.roofGarden(f);
  }

  /**
   * 頂樓空中花園（荒廢）：走出樓梯間 → 入口拱門與病童畫作告示板 → 溫室 → 兒童遊戲區 → 祈願樹與噴水池
   * → 藤架休憩區 → 步道盡頭的小祭壇；南側觀景台與望遠鏡；南側女兒牆上的醫院大招牌（背面）。結局仍在水塔下。
   */
  roofGarden(f) {
    const A = this.ctx.assets, B = this.ctx.B, X = this.X, r = rng(707), kM = this.ctx.kM, M = this.ctx.M, y0 = f * FH;
    const mud = A.pbr('brown_mud_leaves_01', { key: 'xMud' }), grass = A.pbr('withered_grass', { key: 'xGrass' }), paving = A.pbr('grass_concrete_pavement', { key: 'xPaving' });
    const red = new THREE.MeshStandardMaterial({ color: 0x6e1612, roughness: 0.8 });
    const warm = new THREE.MeshBasicMaterial({ color: 0xffc27a });
    const mesh = (geo, mat, x, y, z, ry = 0, shadow = true) => { const m = new THREE.Mesh(geo, mat); m.castShadow = shadow; m.receiveShadow = true; this.add(f, m, x, y, z, ry, false); return m; };
    const plane = (mat, x0, x1, z0, z1, y, rep = 2) => {
      const g = new THREE.PlaneGeometry(x1 - x0, z1 - z0).rotateX(-Math.PI / 2); const uv = g.attributes.uv;
      for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * (x1 - x0) / rep, uv.getY(i) * (z1 - z0) / rep);
      return mesh(g, mat, (x0 + x1) / 2, y, (z0 + z1) / 2, 0, false);
    };
    const plants = ['shrub_03', 'shrub_04', 'weed_plant_02', 'nettle_plant', 'dry_branches_medium_01'];
    const plant = (x, z, y = 0, sc = 1) => this.prop(plants[Math.floor(r() * plants.length)], f, x, z, r() * 6, { y, scale: sc * (0.8 + r() * 0.6), collide: false });
    const pot = (x, z, tip = false) => {
      const m = mesh(new THREE.CylinderGeometry(0.22, 0.16, 0.36, 14), kM.conc, x, 0.18, z, r() * 6);
      if (tip) m.rotation.z = Math.PI / 2; else plant(x, z, 0.34, 0.6);
    };
    // ---------- 地面：枯草、十字步道 ----------
    // 高度彼此拉開 ≥2 cm：手機深度精度低，太接近會互相閃爍
    plane(grass, 0.2, 30, 0.2, 19.8, 0.02, 3);
    plane(paving, 4, 41.9, 12.3, 14.2, 0.045, 2.5);
    plane(paving, 15.1, 16.9, 5.0, 12.3, 0.045, 2.5);
    plane(paving, 15.1, 16.9, 14.2, 15.6, 0.045, 2.5);
    // ---------- 花台 ----------
    const bed = (x0, x1, z0, z1) => {
      const h = 0.48, t = 0.14;
      this.kb(f, 'conc', x0, x1, 0, h, z0, z0 + t, { uv: 1.5 }); this.kb(f, 'conc', x0, x1, 0, h, z1 - t, z1, { uv: 1.5 });
      this.kb(f, 'conc', x0, x0 + t, 0, h, z0 + t, z1 - t, { uv: 1.5 }); this.kb(f, 'conc', x1 - t, x1, 0, h, z0 + t, z1 - t, { uv: 1.5 });
      plane(mud, x0 + t, x1 - t, z0 + t, z1 - t, h - 0.06, 1.5);
      this.solid(f, (x0 + x1) / 2, (z0 + z1) / 2, x1 - x0 - 0.3, z1 - z0 - 0.3, h);
      const n = Math.round((x1 - x0) * (z1 - z0) * 0.7);
      for (let i = 0; i < n; i++) plant(x0 + 0.35 + r() * (x1 - x0 - 0.7), z0 + 0.35 + r() * (z1 - z0 - 0.7), h - 0.06);
    };
    bed(2.5, 13.5, 16.6, 19.4); bed(18.5, 27.5, 0.6, 3.4);

    // ---------- 1. 入口：生鏽的鐵拱門、病童畫作告示板 ----------
    {
      const x = 29.6;
      for (const z of [12.0, 14.5]) this.kb(f, 'rustyK', x - 0.06, x + 0.06, 0, 2.5, z - 0.06, z + 0.06, { uv: 1 });
      const arch = new THREE.Mesh(new THREE.TorusGeometry(1.25, 0.05, 8, 24, Math.PI), M.rusty); arch.rotation.y = Math.PI / 2; arch.castShadow = true; this.add(f, arch, x, 2.5, 13.25, Math.PI / 2, false); // add() 會重設旋轉，角度要在這裡給
      // 告示板：貼滿褪色的病童蠟筆畫
      this.kb(f, 'wood', 33.2, 33.32, 0, 1.0, 11.7, 11.82, { uv: 1 }); this.kb(f, 'wood', 35.6, 35.72, 0, 1.0, 11.7, 11.82, { uv: 1 });
      this.kb(f, 'wood', 33.1, 35.82, 1.0, 2.1, 11.7, 11.8, { uv: 1 });
      const cv = document.createElement('canvas'); cv.width = 512; cv.height = 256; const g = cv.getContext('2d');
      g.fillStyle = '#5a4a38'; g.fillRect(0, 0, 512, 256);
      for (let i = 0; i < 7; i++) {
        const px = 20 + (i % 4) * 122 + r() * 10, py = 14 + Math.floor(i / 4) * 120 + r() * 8;
        g.save(); g.translate(px + 50, py + 50); g.rotate((r() - 0.5) * 0.2); g.fillStyle = '#d8d0bc'; g.fillRect(-50, -50, 100, 100);
        g.lineWidth = 4; g.lineCap = 'round';
        const col = ['#b8483a', '#4a6ab0', '#e0b040', '#3a8a4a', '#222'];
        g.strokeStyle = col[i % 5]; g.beginPath(); g.arc(-10, -5, 16, 0, Math.PI * 2); g.stroke(); // 頭
        g.beginPath(); g.moveTo(-10, 11); g.lineTo(-10, 34); g.moveTo(-26, 20); g.lineTo(6, 20); g.stroke(); // 身體
        g.strokeStyle = '#e0b040'; g.beginPath(); g.arc(30, -30, 10, 0, Math.PI * 2); g.stroke(); // 太陽
        if (i === 5) { g.strokeStyle = '#111'; g.lineWidth = 6; g.beginPath(); g.moveTo(14, -30); g.lineTo(18, 40); g.stroke(); g.fillStyle = '#eee'; g.fillRect(10, -40, 14, 30); } // 一張畫著白衣人
        g.restore();
      }
      const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace;
      const board = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 1.0), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.95 })); board.rotation.y = Math.PI; this.add(f, board, 34.46, 1.55, 11.69, 0, false);
      this.solid(f, 34.46, 11.76, 2.7, 0.2, 2.1);
    }

    // ---------- 2. 玻璃溫室（破掉一半的玻璃、枯死的盆栽、搖椅） ----------
    {
      const x0 = 30.6, x1 = 40.4, z0 = 15.6, z1 = 19.6, H = 2.3, door = 35.5;
      for (let x = x0; x <= x1 + 0.01; x += 1.96) for (const z of [z0, z1]) this.kb(f, 'rustyK', x - 0.04, x + 0.04, 0, H, z - 0.04, z + 0.04, { uv: 1 });
      for (let z = z0 + 2; z < z1; z += 2) for (const x of [x0, x1]) this.kb(f, 'rustyK', x - 0.04, x + 0.04, 0, H, z - 0.04, z + 0.04, { uv: 1 });
      for (const z of [z0, z1]) this.kb(f, 'rustyK', x0, x1, H, H + 0.06, z - 0.04, z + 0.04, { solid: false, uv: 1 });
      for (const x of [x0, x1]) this.kb(f, 'rustyK', x - 0.04, x + 0.04, H, H + 0.06, z0, z1, { solid: false, uv: 1 });
      this.kb(f, 'rustyK', x0, x1, H + 0.75, H + 0.8, (z0 + z1) / 2 - 0.04, (z0 + z1) / 2 + 0.04, { solid: false, uv: 1 }); // 屋脊
      const pane = (w, h, x, y, z, ry, rx = 0) => { if (r() < 0.35) return; const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), B.glass); m.rotation.set(rx, ry, 0, 'YXZ'); this.add(f, m, x, y, z, ry, false); m.rotation.set(rx, ry, 0, 'YXZ'); };
      for (let x = x0 + 0.98; x < x1; x += 1.96) {
        if (Math.abs(x - door) > 0.9) pane(1.9, H, x, H / 2, z0, 0);
        pane(1.9, H, x, H / 2, z1, 0);
        for (const [z, s] of [[z0 + 1.0, 1], [z1 - 1.0, -1]]) pane(1.9, 2.2, x, H + 0.38, z, 0, s * -1.15); // 斜屋頂
      }
      for (let z = z0 + 1; z < z1; z += 2) { pane(1.9, H, x0, H / 2, z, Math.PI / 2); pane(1.9, H, x1, H / 2, z, Math.PI / 2); }
      // 牆的碰撞（門口留空）
      this.solid(f, (x0 + door - 0.8) / 2, z0, door - 0.8 - x0, 0.1, H); this.solid(f, (door + 0.8 + x1) / 2, z0, x1 - door - 0.8, 0.1, H);
      this.solid(f, (x0 + x1) / 2, z1, x1 - x0, 0.1, H); this.solid(f, x0, (z0 + z1) / 2, 0.1, z1 - z0, H); this.solid(f, x1, (z0 + z1) / 2, 0.1, z1 - z0, H);
      // 碎玻璃
      for (let i = 0; i < 6; i++) { const sh = new THREE.Mesh(new THREE.PlaneGeometry(0.2 + r() * 0.3, 0.15 + r() * 0.2).rotateX(-Math.PI / 2), B.glass); this.add(f, sh, x0 + r() * (x1 - x0), 0.03, z0 - 0.6 + r() * 1.0, r() * 6, false); }
      // 植物台（有腳的木台＋枯盆栽）
      const bench = (bx0, bx1, bz) => {
        this.kb(f, 'wood', bx0, bx1, 0.78, 0.84, bz - 0.35, bz + 0.35, { uv: 1 });
        for (const lx of [bx0 + 0.05, bx1 - 0.05]) for (const lz of [bz - 0.3, bz + 0.3]) this.kb(f, 'wood', lx - 0.04, lx + 0.04, 0, 0.78, lz - 0.04, lz + 0.04, { solid: false, uv: 1 });
        this.solid(f, (bx0 + bx1) / 2, bz, bx1 - bx0, 0.7, 0.84);
        for (let x = bx0 + 0.3; x < bx1 - 0.2; x += 0.55) { if (r() < 0.2) continue; const m = mesh(new THREE.CylinderGeometry(0.13, 0.1, 0.2, 12), kM.conc, x, 0.94, bz + (r() - 0.5) * 0.3); if (r() < 0.75) plant(m.position.x, m.position.z, 0.92, 0.45); }
      };
      bench(x0 + 0.4, x1 - 0.4, z1 - 0.55); bench(x0 + 0.4, door - 1.2, (z0 + z1) / 2 - 0.2);
      this.prop('ArmChair_01', f, 38.6, 16.6, -2.4);
      this.prop('side_table_01', f, 39.6, 16.3, 0.2);
      this.prop('vintage_radio_transceiver', f, 39.6, 16.3, -0.4, { y: 0.55, scale: 0.6, collide: false });
      this.prop('plastic_jerrycan', f, 31.2, 16.1, 0.6);
      for (let i = 0; i < 3; i++) pot(37 + r() * 1.5, 16.1 + r() * 0.6, r() < 0.5);
      this.lightSpot(f, 36, 2.0, 17.6, 0xbfd8ff, 0.5, 'on', 6);
    }

    // ---------- 3. 兒童遊戲區：鞦韆、溜滑梯、搖搖馬 ----------
    {
      const sx = 21, sz = 18.2;
      // 鞦韆（A 字形鐵架，兩個座位，一個鍊子斷了）
      for (const dx of [-1.4, 1.4]) for (const dz of [-0.6, 0.6]) {
        const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 2.55, 8), M.rusty); leg.rotation.x = -dz * 0.38; leg.castShadow = true; this.add(f, leg, sx + dx, 1.2, sz + dz * 0.5, 0, false);
      }
      this.kb(f, 'rustyK', sx - 1.5, sx + 1.5, 2.36, 2.44, sz - 0.04, sz + 0.04, { solid: false, uv: 1 });
      for (const [i, dx] of [[0, -0.6], [1, 0.6]]) {
        const broken = i === 1;
        for (const cx of [-0.22, 0.22]) {
          const len = broken && cx > 0 ? 0.9 : 1.95;
          const ch = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, len, 4), B.chrome); this.add(f, ch, sx + dx + cx, 2.4 - len / 2, sz, 0, false);
        }
        const seat = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.04, 0.2), M.wood); seat.castShadow = true;
        if (broken) { seat.rotation.z = 1.1; this.add(f, seat, sx + dx - 0.05, 0.38, sz, 0, false); } else this.add(f, seat, sx + dx, 0.44, sz, 0, false);
      }
      this.solid(f, sx, sz, 3.0, 1.0, 2.4);
      // 溜滑梯
      {
        const x = 25.6, z = 17.6;
        this.kb(f, 'rustyK', x - 0.5, x + 0.5, 1.1, 1.16, z - 0.5, z + 0.5, { uv: 1 });
        for (const dx of [-0.46, 0.46]) for (const dz of [-0.46, 0.46]) this.kb(f, 'rustyK', x + dx - 0.03, x + dx + 0.03, 0, 1.1, z + dz - 0.03, z + dz + 0.03, { solid: false, uv: 1 });
        for (let i = 0; i < 4; i++) this.kb(f, 'rustyK', x - 0.35, x + 0.35, 0.25 + i * 0.25, 0.28 + i * 0.25, z + 0.62 + (3 - i) * 0.0, z + 0.66, { solid: false, uv: 1 }); // 梯子橫桿
        const sl = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.04, 2.0), new THREE.MeshStandardMaterial({ color: 0x9a3a2a, roughness: 0.6, metalness: 0.2 }));
        sl.rotation.x = 0.55; sl.castShadow = true; this.add(f, sl, x, 0.6, z - 1.35, 0, false);
        this.solid(f, x, z - 0.4, 1.1, 2.4, 1.2);
      }
      // 搖搖馬（彈簧＋馬身）
      {
        const x = 18.4, z = 16.4, g = new THREE.Group();
        const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.16, 0.5, 4, 10).rotateZ(Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0xb89a54, roughness: 0.7 })); body.position.y = 0.62; g.add(body);
        const head = new THREE.Mesh(new THREE.CapsuleGeometry(0.1, 0.26, 4, 8), body.material); head.position.set(0.38, 0.86, 0); head.rotation.z = -0.5; g.add(head);
        const spring = new THREE.Mesh(new THREE.TorusKnotGeometry(0.1, 0.02, 40, 6, 1, 6).scale(1, 2.2, 1), M.rusty); spring.position.y = 0.3; g.add(spring);
        const base = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.24, 0.06, 12), M.rusty); base.position.y = 0.03; g.add(base);
        g.rotation.z = 0.12; g.traverse((m) => { if (m.isMesh) m.castShadow = true; });
        this.add(f, g, x, 0, z, 0.8, false); this.solid(f, x, z, 0.6, 0.6, 0.8);
      }
      const ball = new THREE.Mesh(new THREE.SphereGeometry(0.11, 16, 10), new THREE.MeshStandardMaterial({ color: 0x8a2a24, roughness: 0.6 })); this.add(f, ball, 23.4, 0.11, 16.0, 0, false);
      this.decalFloor(DECAL.footprints, f, 22.5, 16.8, 0.6, 1.4, 1.2);
    }

    // ---------- 4. 乾掉的噴水池 ----------
    {
      const cx = 16, cz = 8, R = 1.7, conc = kM.conc;
      const ring = mesh(new THREE.CylinderGeometry(R, R, 0.5, 40, 1, true), conc, cx, 0.25, cz); ring.material = conc.clone(); ring.material.side = THREE.DoubleSide;
      mesh(new THREE.TorusGeometry(R, 0.1, 8, 40).rotateX(Math.PI / 2), conc, cx, 0.5, cz);
      mesh(new THREE.CircleGeometry(R - 0.05, 40).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x0b0e0c, roughness: 0.06, metalness: 0.2 }), cx, 0.18, cz, 0, false);
      mesh(new THREE.CylinderGeometry(0.16, 0.22, 0.9, 14), conc, cx, 0.45, cz);
      mesh(new THREE.CylinderGeometry(0.55, 0.2, 0.2, 20), conc, cx, 0.95, cz);
      this.solid(f, cx, cz, R * 1.7, R * 1.7, 0.5);
      for (let i = 0; i < 4; i++) this.prop('dry_branches_medium_01', f, cx + (r() - 0.5) * 2.2, cz + (r() - 0.5) * 2.2, r() * 6, { y: 0.18, scale: 0.6, collide: false });
      // 池邊一隻小孩的鞋
      mesh(new THREE.BoxGeometry(0.16, 0.07, 0.07), red, cx + 1.9, 0.04, cz - 0.6, 0.7);
    }

    // ---------- 5. 祈願樹：枯樹上掛滿紙條與紅繩 ----------
    {
      const cx = 24, cz = 8, conc = kM.conc;
      mesh(new THREE.CylinderGeometry(1.3, 1.35, 0.55, 32), conc, cx, 0.275, cz);
      mesh(new THREE.CircleGeometry(1.2, 32).rotateX(-Math.PI / 2), mud, cx, 0.555, cz, 0, false);
      this.solid(f, cx, cz, 2.4, 2.4, 0.55);
      const bark = M.wood.clone(); bark.color.set(0x4a4238);
      const tree = new THREE.Group(), tips = [];
      const limb = (x, y, z, len, rad, rx, rz, depth) => {
        const m = new THREE.Mesh(new THREE.CylinderGeometry(rad * 0.6, rad, len, 7).translate(0, len / 2, 0), bark);
        m.position.set(x, y, z); m.rotation.set(rx, 0, rz); m.castShadow = true; tree.add(m);
        const tip = new THREE.Vector3(0, len, 0).applyEuler(m.rotation).add(m.position);
        if (depth <= 0) { tips.push(tip, new THREE.Vector3().lerpVectors(m.position, tip, 0.5)); return; }
        for (let i = 0; i < 2 + (depth > 1 ? 1 : 0); i++) limb(tip.x, tip.y, tip.z, len * (0.6 + r() * 0.2), rad * 0.62, rx + (r() - 0.5) * 1.3, rz + (r() - 0.5) * 1.4, depth - 1);
      };
      limb(0, 0, 0, 2.0, 0.22, 0.05, -0.08, 3);
      // 祈願紙條（白紙＋紅繩），一律從枝頭垂下
      const tag = new THREE.PlaneGeometry(0.07, 0.16), rope = new THREE.CylinderGeometry(0.004, 0.004, 0.22, 3);
      for (const t of tips) for (let k = 0; k < 2; k++) {
        if (r() < 0.25) continue;
        const px = t.x + (r() - 0.5) * 0.2, pz = t.z + (r() - 0.5) * 0.2;
        const rp = new THREE.Mesh(rope, red); rp.position.set(px, t.y - 0.11, pz); tree.add(rp);
        const tg = new THREE.Mesh(tag, this.ctx.paperMat); tg.position.set(px, t.y - 0.3, pz); tg.rotation.y = r() * 6; tg.rotation.z = (r() - 0.5) * 0.3; tree.add(tg);
      }
      this.add(f, tree, cx, 0.5, cz, 0, false);
      // 樹下：成圈的矮凳
      for (let i = 0; i < 5; i++) { const a = i / 5 * Math.PI * 2 + 0.3; this.prop('wooden_stool_01', f, cx + Math.cos(a) * 1.9, cz + Math.sin(a) * 1.9, a, i === 3 ? { tilt: [1.5, 0], y: 0.2, collide: false } : {}); }
    }

    // ---------- 6. 藤架休憩區 ----------
    {
      const x0 = 3, x1 = 9.5, z0 = 6, z1 = 10.6, H = 2.45;
      for (const x of [x0, x1]) for (const z of [z0, z1]) this.kb(f, 'wood', x - 0.09, x + 0.09, 0, H, z - 0.09, z + 0.09, { uv: 1 });
      for (const z of [z0, z1]) this.kb(f, 'wood', x0 - 0.3, x1 + 0.3, H, H + 0.16, z - 0.06, z + 0.06, { solid: false, uv: 1 });
      for (let x = x0; x <= x1 + 0.01; x += 0.55) this.kb(f, 'wood', x - 0.04, x + 0.04, H + 0.16, H + 0.26, z0 - 0.35, z1 + 0.35, { solid: false, uv: 1 });
      // 枯藤：細長的乾枝沿柱子往上爬、從橫樑垂下幾條
      const vine = M.wood.clone(); vine.color.set(0x3a3428);
      for (let i = 0; i < 14; i++) {
        const len = 0.5 + r() * 1.0, m = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.012, len, 4), vine);
        const x = x0 + r() * (x1 - x0), z = r() < 0.5 ? z0 : z1; m.rotation.z = (r() - 0.5) * 0.4; this.add(f, m, x, H - len / 2, z + (r() - 0.5) * 0.1, 0, false);
      }
      const bench = (x, z, rot) => {
        const g = new THREE.Group(), wm = M.wood, cm = kM.conc;
        for (const lx of [-0.65, 0.65]) { const l = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.42, 0.42), cm); l.position.set(lx, 0.21, 0); g.add(l); }
        for (let j = 0; j < 3; j++) { const sl = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.04, 0.12), wm); sl.position.set(0, 0.44, -0.14 + j * 0.14); sl.rotation.z = j === 1 ? 0.06 : 0; g.add(sl); }
        g.traverse((m) => { if (m.isMesh) { m.castShadow = true; m.receiveShadow = true; } });
        this.add(f, g, x, 0, z, rot, false); const c = Math.abs(Math.cos(rot)) > 0.5; this.solid(f, x, z, c ? 1.6 : 0.45, c ? 0.45 : 1.6, 0.46);
      };
      bench(6.2, z0 + 0.5, 0); bench(6.2, z1 - 0.5, Math.PI);
      this.prop('side_table_01', f, 6.2, (z0 + z1) / 2, 0.3);
      this.prop('WoodenChair_01', f, 8.6, 8.4, 2.2, { tilt: [1.45, 0], y: 0.25, collide: false });
      bench(20.5, 11.6, Math.PI); bench(11.5, 14.9, 0);
    }

    // ---------- 7. 步道盡頭的小祭壇（蠟燭、遺照、枯掉的花束） ----------
    {
      const x = 2.2, z = 13.25;
      this.kb(f, 'conc', x - 0.5, x + 0.5, 0, 0.75, z - 0.8, z + 0.8, { uv: 1 });
      this.kb(f, 'wood', x - 0.55, x + 0.55, 0.75, 0.8, z - 0.85, z + 0.85, { solid: false, uv: 1 });
      const ph = new THREE.Mesh(new THREE.PlaneGeometry(0.26, 0.34), this.ctx.paperMat); ph.rotation.set(-0.15, Math.PI / 2, 0, 'YXZ'); this.add(f, ph, x - 0.25, 0.98, z, 0, false); ph.rotation.set(-0.15, Math.PI / 2, 0, 'YXZ');
      const frame = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.4, 0.32), M.wood); frame.rotation.z = 0.15; this.add(f, frame, x - 0.27, 0.98, z, 0, false);
      for (let i = 0; i < 7; i++) {
        const cz = z - 0.6 + r() * 1.2, cx = x + (r() - 0.3) * 0.6, h = 0.06 + r() * 0.16;
        mesh(new THREE.CylinderGeometry(0.025, 0.028, h, 10), X.porcelain || B.chrome, cx, 0.8 + h / 2, cz, 0, false);
        if (r() < 0.75) { const fl = new THREE.Mesh(new THREE.ConeGeometry(0.012, 0.045, 6), warm); this.add(f, fl, cx, 0.8 + h + 0.03, cz, 0, false); }
      }
      for (let i = 0; i < 3; i++) this.prop('dry_branches_medium_01', f, x + 0.25, z - 0.5 + i * 0.5, r() * 6, { y: 0.8, scale: 0.3, collide: false });
      this.prop('vintage_suitcase', f, x + 0.6, z + 1.2, 0.5, { scale: 0.5, collide: false });
      this.decalFloor(DECAL.stain, f, x + 0.6, z, 1.2, 1.6, 0.3);
      this.lightSpot(f, x + 0.3, 1.0, z, 0xffa860, 0.9, 'on', 5);
    }

    // ---------- 8. 觀景台：抬高的木平台、欄杆、投幣望遠鏡 ----------
    {
      const x0 = 2.4, x1 = 10.4, z0 = 0.5, z1 = 4.6, h = 0.42;
      this.kb(f, 'wood', x0, x1, 0, h, z0, z1, { solid: false, uv: 1.2 });
      this.ctx.world.addFlat(x0, x1, z0, z1, y0 + h);
      this.kb(f, 'wood', 5.4, 7.4, 0, 0.21, z1, z1 + 0.35, { solid: false, uv: 1.2 }); this.ctx.world.addFlat(5.4, 7.4, z1, z1 + 0.35, y0 + 0.21);
      // 欄杆（台階處留空）
      for (const [a0, a1] of [[x0, 5.4], [7.4, x1]]) { this.kb(f, 'rustyK', a0, a1, h + 0.95, h + 1.0, z1 - 0.04, z1, { uv: 1 }); this.solid(f, (a0 + a1) / 2, z1 - 0.02, a1 - a0, 0.08, h + 1.0, 0); }
      this.kb(f, 'rustyK', x1 - 0.04, x1, h + 0.95, h + 1.0, z0, z1, { uv: 1 }); this.solid(f, x1 - 0.02, (z0 + z1) / 2, 0.08, z1 - z0, h + 1.0);
      for (let x = x0 + 0.2; x < x1; x += 1.0) for (const z of [z1 - 0.02]) if (x < 5.4 || x > 7.4) this.kb(f, 'rustyK', x - 0.02, x + 0.02, h, h + 0.95, z - 0.02, z + 0.02, { solid: false, uv: 1 });
      // 投幣望遠鏡（朝南，看向市區）
      const g = new THREE.Group();
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.1, 1.1, 10), M.rusty); post.position.y = 0.55; g.add(post);
      const body = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.14, 0.55, 12).rotateX(Math.PI / 2), M.rusty); body.position.set(0, 1.22, 0); body.rotation.x = -0.12; g.add(body);
      const eye = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.12, 8).rotateX(Math.PI / 2), B.rubber || B.chrome); eye.position.set(0, 1.25, 0.32); g.add(eye);
      g.traverse((m) => { if (m.isMesh) m.castShadow = true; });
      this.add(f, g, 6.4, h, 1.1, Math.PI, false); this.solid(f, 6.4, 1.1, 0.3, 0.3, h + 1.3);
      this.prop('plastic_monobloc_chair_01', f, 8.8, 2.4, 2.6, { y: h });
      this.prop('metal_trash_can', f, 3.4, 1.0, 0, { y: h, scale: 0.6 });
    }

    // ---------- 9. 曬衣繩（發黃的床單） ----------
    {
      const x0 = 19.5, x1 = 27.5, z = 5.0;
      for (const x of [x0, x1]) { this.kb(f, 'rustyK', x - 0.04, x + 0.04, 0, 2.1, z - 0.04, z + 0.04, { uv: 1 }); this.kb(f, 'rustyK', x - 0.04, x + 0.04, 2.0, 2.05, z - 0.5, z + 0.5, { solid: false, uv: 1 }); }
      for (const dz of [-0.45, 0.45]) mesh(new THREE.CylinderGeometry(0.006, 0.006, x1 - x0, 4).rotateZ(Math.PI / 2), B.chrome, (x0 + x1) / 2, 2.02, z + dz, 0, false);
      for (let i = 0; i < 4; i++) { const sh = P.curtain(B, 1.2 + r() * 0.4, 1.4); sh.traverse((m) => { if (m.isMesh) { m.material = X.sheet; m.castShadow = true; } }); this.add(f, sh, x0 + 0.9 + i * 1.9, 0.62, z + (i % 2 ? 0.45 : -0.45), 0, false); }
    }

    // ---------- 10. 南側女兒牆上的醫院大招牌（從背面看：鋼架＋燈泡，有一個字暗掉） ----------
    {
      const z = -0.6, x0 = 9, x1 = 27, H0 = 1.0, H1 = 3.4;
      for (let x = x0; x <= x1 + 0.01; x += 2.25) { this.kb(f, 'rustyK', x - 0.05, x + 0.05, 0, H1, z - 0.05, z + 0.05, { solid: false, uv: 1 }); const br = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 1.8, 4), M.rusty); br.rotation.x = 0.6; this.add(f, br, x, 0.7, z + 0.5, 0, false); }
      for (const y of [H0, (H0 + H1) / 2, H1]) this.kb(f, 'rustyK', x0, x1, y - 0.04, y + 0.04, z - 0.04, z + 0.04, { solid: false, uv: 1 });
      // 字（面向南方，從外面與遠處看得到；從頂樓看是背面的鐵框）
      const text = '聖瑪麗醫院', cw = (x1 - x0) / text.length;
      for (let i = 0; i < text.length; i++) {
        const cv = document.createElement('canvas'); cv.width = 256; cv.height = 256; const g = cv.getContext('2d');
        g.fillStyle = '#1a0806'; g.fillRect(0, 0, 256, 256);
        g.font = 'bold 210px "PingFang TC","Noto Sans TC","Microsoft JhengHei",sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
        const dead = i === 3; g.fillStyle = dead ? '#3a1410' : '#ff4a30'; g.fillText(text[i], 128, 136);
        const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace;
        const m = new THREE.Mesh(new THREE.PlaneGeometry(cw * 0.9, cw * 0.9), new THREE.MeshStandardMaterial({ map: tex, emissiveMap: tex, emissive: 0xffffff, emissiveIntensity: dead ? 0.1 : 0.9, roughness: 0.8, side: THREE.DoubleSide }));
        m.rotation.y = Math.PI; this.add(f, m, x0 + cw * (i + 0.5), (H0 + H1) / 2 + 0.1, z - 0.08, Math.PI, false);
      }
    }

    // ---------- 11. 步道串燈（暖黃，固定不閃） ----------
    {
      const bulb = new THREE.SphereGeometry(0.035, 8, 6), wire = new THREE.MeshStandardMaterial({ color: 0x111111, roughness: 0.9 });
      const posts = [[28.6, 11.9], [22, 11.9], [16.9, 11.9], [10, 11.9], [4.4, 11.9]];
      for (const [x, z] of posts) this.kb(f, 'rustyK', x - 0.03, x + 0.03, 0, 2.6, z - 0.03, z + 0.03, { solid: false, uv: 1 });
      for (let i = 0; i < posts.length - 1; i++) {
        const [ax, az] = posts[i], [bx] = posts[i + 1], n = Math.round((ax - bx) / 0.6);
        for (let k = 0; k <= n; k++) {
          const t = k / n, x = ax + (bx - ax) * t, y = 2.55 - Math.sin(t * Math.PI) * 0.35;
          if (k < n) { const w = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.004, (ax - bx) / n + 0.02, 3).rotateZ(Math.PI / 2), wire); this.add(f, w, x + (bx - ax) / n / 2, y - 0.01, az, 0, false); }
          if (k % 2 === 0 && r() < 0.8) this.add(f, new THREE.Mesh(bulb, warm), x, y - 0.06, az, 0, false);
        }
      }
      this.lightSpot(f, 16, 2.3, 12.4, 0xffb46a, 0.8, 'on', 8);
    }

    // 散落的花盆、路燈、園藝工具
    for (let i = 0; i < 8; i++) {
      const x = 11 + r() * 17, z = 4.6 + r() * 2.6; if (Math.abs(x - 16) < 2.4) continue; if (Math.abs(x - 24) < 2.4) continue;
      pot(x, z, r() < 0.3);
    }
    this.prop('street_lamp_01', f, 12.5, 11.4, 0, { scale: 0.7 });
    this.prop('plastic_broom', f, 13.8, 4.3, 0.4, { tilt: [1.5, 0], y: 0.05, collide: false });
    this.prop('metal_jerrycan', f, 29.2, 16.2, 0.5);
    this.prop('wooden_ladder', f, 29.4, 18.6, Math.PI / 2, { tilt: [0.25, 0] });
  }

  /** 天花板／牆面／地板的細節層 */
  surfaces() {
    const S = (this.sd = new SurfaceDetail(this));
    const SIGNS = { 2: '病房　護理站 →', 3: '手術室　恢復室 →', 4: '加護病房　嬰兒室 →', 5: '餐廳　員工休息室 →', 6: '精神科　院長室 →' };
    for (let f = 2; f <= 6; f++) {
      const c = this.corr[f]; if (!c) continue;
      const rooms = [...c.south.map((rm) => [rm.x0, rm.x1, 0, 8.5]), ...c.north.map((rm) => [rm.x0, rm.x1, 11.5, D]), [0, 42, 8.5, 11.5], [42, W, 0, 8.5], [42, W, 8.5, 14.5], [0, 6, 11.5, 14.5]];
      S.ceiling(f, rooms, { clusters: f === 6 ? 10 : 7 });
      S.debris(f, rooms, f === 6 ? 1.3 : 1);
      const gaps = (list) => list.filter((rm) => rm.door != null).flatMap((rm) => [[rm.door, rm.dw ?? 1], ...(rm.door2 != null ? [[rm.door2, 1]] : [])]);
      S.corridorWalls(f, [
        { z: 8.5, side: 1, x0: 0.1, x1: 41.9, gaps: gaps(c.south) },
        { z: 11.5, side: -1, x0: 0.1, x1: 41.9, gaps: [...gaps(c.north), [3, 3.4]] },
      ]);
      S.floorEdges(f, [{ z: 8.5, side: 1, x0: 0, x1: 42 }, { z: 11.5, side: -1, x0: 0, x1: 42 }]);
      // 遠方暖光：每層兩間房裡留著一盞電池提燈，暖光從門口灑到走廊（烘焙進光照）
      const lr = (k) => ((Math.sin(f * 91.7 + k * 13.1) * 43758.5) % 1 + 1) % 1;
      const cand = [...c.south.filter((rm) => rm.door != null).map((rm) => [rm, -1]), ...c.north.filter((rm) => rm.door != null).map((rm) => [rm, 1])];
      const picks = new Set();
      while (picks.size < Math.min(2, cand.length)) picks.add(Math.floor(lr(picks.size + 1 + picks.size * 7) * cand.length + picks.size) % cand.length);
      for (const i of picks) {
        const [rm, side] = cand[i];
        // 放在走廊靠牆、門口旁邊（關著的門會擋光，放房內照不到走廊）
        const lx = rm.door + (rm.door > 21 ? -1.1 : 1.1), lz = side < 0 ? 8.5 + 0.28 : 11.5 - 0.28;
        this.lantern(f, lx, lz);
      }
      S.hangingSign(f, 13, 10, SIGNS[f], Math.PI / 2);
      S.hangingSign(f, 35, 10, SIGNS[f], -Math.PI / 2);
    }
    // 1F：大廳、急診走廊、藥局、留觀區、行政室
    S.ceiling(1, [[0, 32, 0, 12], [6, 42, 12, 15], [6, 14, 15, D], [14, 42, 15, D], [32, 42, 0, 12]], { clusters: 9, singles: 18 });
    S.corridorWalls(1, [
      { z: 12, side: 1, x0: 6.1, x1: 41.9, gaps: [[15.5, 2.6]] },
      { z: 15, side: -1, x0: 6.1, x1: 41.9, gaps: [[10, 1], [22, 3.2], [34, 3.2]] },
    ]);
    S.floorEdges(1, [{ z: 12, side: 1, x0: 6, x1: 42 }, { z: 15, side: -1, x0: 6, x1: 42 }]);
    S.debris(1, [[0, 32, 0, 12], [6, 42, 12, 15], [6, 14, 15, D], [14, 42, 15, D], [32, 42, 0, 12]], 0.9);
    S.hangingSign(1, 24, 13.5, '急診　EMERGENCY →', Math.PI / 2);
    // B1：水泥天花板不掉板，只有滲水與鐘乳狀水漬
    const r = rng(4242);
    for (let n = 0; n < 40; n++) this.ctx.decals.add([DECAL.leak, DECAL.mold, DECAL.stain][n % 3], 0, new THREE.Vector3(18.5 + r() * 23, CEIL, 0.5 + r() * 19), 'y-', 1 + r() * 3, 1 + r() * 3, r() * 6);
    S.floorEdges(0, [{ z: 8.5, side: 1, x0: 0, x1: 18 }, { z: 11.5, side: -1, x0: 0, x1: 18 }]);
    S.debris(0, [[18, 42, 0, D], [6, 18, 0, 8.5], [0, 18, 8.5, 11.5], [6, 18, 11.5, D], [42, W, 8.5, 14.5]], 0.6);
    S.build();
  }

  /** 刪掉懸空的貼花：牆面貼花背後要有牆、地面貼花底下要有地板（避免門洞、樓梯洞上的漂浮塗鴉） */
  validateDecals() {
    const world = this.ctx.world, CELL = 4;
    const kitBoxes = (p) => {
      const out = [];
      for (let i = Math.floor((p.x - 0.5) / CELL); i <= Math.floor((p.x + 0.5) / CELL); i++)
        for (let j = Math.floor((p.z - 0.5) / CELL); j <= Math.floor((p.z + 0.5) / CELL); j++) {
          const l = world.hash.get(world.key(i, j)); if (l) for (const b of l) if (b.tag === undefined || b.tag === null || b.tag === 'kit') out.push(b);
        }
      return out;
    };
    const inside = (b, x, y, z, e = 0.02) => x > b.minX - e && x < b.maxX + e && y > b.minY - e && y < b.maxY + e && z > b.minZ - e && z < b.maxZ + e;
    let removed = 0;
    for (const [floor, list] of this.ctx.decals.items) {
      const keep = [];
      for (const d of list) {
        let ok = true;
        if (d.normal === 'y-') { keep.push(d); continue; }
        if (d.normal === 'y+') {
          for (const [ox, oz] of [[0, 0], [0.4, 0.4], [-0.4, 0.4], [0.4, -0.4], [-0.4, -0.4]]) {
            const x = d.p.x + ox * d.w, z = d.p.z + oz * d.h;
            const g = world.groundAt(x, z, d.p.y + 0.05, 0.1);
            if (!(Math.abs(g - d.p.y) < 0.06)) { ok = false; break; }
          }
        } else {
          const n = { 'x+': [1, 0, 0], 'x-': [-1, 0, 0], 'z+': [0, 0, 1], 'z-': [0, 0, -1] }[d.normal];
          const t = d.normal[0] === 'x' ? [0, 0, 1] : [1, 0, 0];
          const bs = kitBoxes(d.p);
          // 往牆內找實際牆面，把貼花貼齊（外牆較厚、原本會浮在牆前）
          let depth = -1;
          for (let s = 0.02; s <= 0.32; s += 0.03) if (bs.some((b) => inside(b, d.p.x - n[0] * s, d.p.y, d.p.z - n[2] * s, 0))) { depth = s; break; }
          if (depth < 0) { removed++; continue; }
          if (depth > 0.05) { d.p.x -= n[0] * (depth - 0.03); d.p.z -= n[2] * (depth - 0.03); }
          for (const [ou, ov] of [[0, 0], [0.42, 0.42], [-0.42, 0.42], [0.42, -0.42], [-0.42, -0.42]]) {
            const x = d.p.x + t[0] * ou * d.w - n[0] * 0.06, y = d.p.y + ov * d.h, z = d.p.z + t[2] * ou * d.w - n[2] * 0.06;
            if (!bs.some((b) => inside(b, x, y, z))) { ok = false; break; }
          }
        }
        if (ok) keep.push(d); else removed++;
      }
      this.ctx.decals.items.set(floor, keep);
    }
    this.decalRemoved = removed;
  }

  /** 病歷紙條往下貼齊底下的家具或地板（家具被隨機拿掉時，紙條不會浮在半空） */
  settleNotes() {
    const rc = new THREE.Raycaster(), down = new THREE.Vector3(0, -1, 0), moved = [];
    this.ctx.groups.forEach((g) => g.updateMatrixWorld(true));
    for (const it of this.ctx.interact.items) {
      if ((it.type !== 'note' && it.type !== 'key') || !it.mesh) continue;
      const g = this.ctx.groups[it.floor], m = it.mesh, y0 = it.floor * FH;
      const o = m.getWorldPosition(new THREE.Vector3()); o.y += 0.03;
      rc.set(o, down); rc.far = 3;
      const hit = rc.intersectObjects(g.children, true).find((h) => {
        let p = h.object; while (p) { if (p === m) return false; p = p.parent; }
        return h.object.visible !== false && !h.object.material?.transparent;
      });
      let top = hit ? Math.max(hit.point.y, y0) : y0;
      // 建築方塊（櫃台、桌面）在這時還沒合併成網格，用碰撞盒補上
      for (const b of this.ctx.world.boxes) if (b.enabled !== false && o.x > b.minX && o.x < b.maxX && o.z > b.minZ && o.z < b.maxZ && b.maxY <= o.y + 0.02 && b.maxY > top) top = b.maxY;
      // 底下完全沒有家具（原本的櫃子被隨機拿掉）：補一件高度相符的家具，而不是讓紙條掉到地上
      const h = o.y - 0.03 - y0;
      if (h > 0.3 && top < o.y - 0.15) {
        const [name, base] = h < 0.8 ? ['painted_wooden_nightstand', 0.62] : h < 1.35 ? ['painted_wooden_cabinet', 1.18] : ['drawer_cabinet', 1.88];
        this.prop(name, it.floor, o.x, o.z, Math.round(Math.random() * 3) * Math.PI / 2, { scale: h / base });
        top = o.y - 0.03;
      }
      const dy = top + 0.004 - (o.y - 0.03);
      if (Math.abs(dy) > 0.02) { m.position.y += dy; it.pos.y += dy; moved.push(`${it.id || it.type}@${it.floor}:${dy.toFixed(2)}`); }
    }
    this.notesMoved = moved; if (typeof window !== "undefined") window.__notesMoved = moved;
  }

  build() {
    this.slabs();
    this.anchors.holes = Object.fromEntries(Object.entries(this.kit.holes).map(([f, l]) => [f, l.filter((h) => (h[1] - h[0]) * (h[3] - h[2]) < 100)])); // 中庭太大不算
    this.floorB1(); this.floor1(); this.floor2(); this.floor3(); this.floor4(); this.floor5(); this.floor6(); this.roof();
    this.surfaces();
    this.anchors.exterior = new Exterior(this).build();
    this.anchors.extOpen = this.extOpen || [];
    this.snapHangers();
    this.validateDecals();
    this.settleNotes();
    this.anchors.tasks = buildTasks(this);
    // 隨機靈異的點位（每次遊玩用 Math.random 重新挑選；被挑中的物件會受保護、不參與靜態合併）
    const curt = [], bodies = [], usable = [], swings = [], radios = [], beds = [];
    this.ctx.groups.forEach((g, f) => g.traverse((o) => {
      if (o.userData.curtain || o.userData.screen) curt.push({ floor: f, obj: o, kind: o.userData.curtain ? 'curtain' : 'screen' });
      if (o.userData.body === 'sheet') bodies.push({ floor: f, obj: o });
      if (o.userData.usable) usable.push({ floor: f, obj: o, name: o.userData.usable });
      if (o.userData.swing) swings.push({ floor: f, obj: o });
      if (o.userData.radio) radios.push({ floor: f, obj: o });
      if (o.userData.mattress && f <= 6 && Math.abs(o.rotation.x) < 0.01) beds.push({ floor: f, obj: o, x: o.position.x, y: o.position.y, z: o.position.z, ry: o.rotation.y });
    }));
    this.anchors.curtains = curt.filter(() => Math.random() < 0.4);
    this.anchors.bodies = bodies.filter(() => Math.random() < 0.5); // 只挑一半，減少不能合併的物件
    this.anchors.usable = usable;
    // 可互動的櫃門（置物櫃每組最多挑兩扇、冰箱一半）與收音機；床（鼓起的棉被用）
    const perGroup = new Map();
    this.anchors.swings = swings.filter((s) => { const k = s.obj.parent; const n = perGroup.get(k) || 0; if (n >= 2 || Math.random() > 0.45) return false; perGroup.set(k, n + 1); return true; });
    this.anchors.radios = radios;
    this.anchors.beds = beds;
    const meshes = this.kit.finalize(this.ctx.kitMats, this.ctx.groups);
    this.ctx.decals.build(this.ctx.groups);
    return { meshes, anchors: this.anchors, doors: this.doors, bakeLights: this.bakeLights };
  }
}
