// 4 層樓廢棄聖瑪麗醫院：結構、樓梯、房間、道具、貼花、互動點與恐怖事件錨點
// 座標：建築內部 x∈[0,48]、z∈[0,20]，南側 z=0 為正門；每層高 3.6m（0=1F … 3=4F，4=頂樓）
import * as THREE from 'three';
import { BuildKit, FH, CEIL } from './BuildKit.js';
import { DECAL } from './DecalPopulator.js';
import { Door } from './InteractionManager.js';
import * as P from './ProcProps.js';
import BOUNDS from './modelBounds.json';

const W = 48, D = 20;
const STAIR_HOLE = [42, 48, 14.5, 20];
const LADDER_HOLE = [20, 22.4, 17, 19.5];
const HATCH = [2.2, 3.8, 17, 18.6];

function rng(seed) { let s = seed; return () => (s = (s * 16807) % 2147483647) / 2147483647; }

export class HospitalBuilder {
  constructor(ctx) {
    this.ctx = ctx; // { assets, world, decals, interact, groups, M, B, kM, hud }
    this.kit = new BuildKit(ctx.world);
    this.r = rng(1234);
    this.anchors = { tvs: [], phones: [], ghostSpots: [], drops: [], glassDoors: [], knockDoors: [], dissolveDoors: [], lights: [], waters: [], moon: [] };
    this.doors = {};
  }

  // ---------- 工具 ----------
  prop(name, floor, x, z, rotY = 0, o = {}) {
    const m = this.ctx.assets.clone(name);
    if (!m) return null;
    const s = o.scale ?? 1;
    m.scale.setScalar(s);
    m.position.set(x, floor * FH + (o.y ?? 0), z);
    m.rotation.y = rotY;
    if (o.tilt) { m.rotation.z = o.tilt[0]; m.rotation.x = o.tilt[1]; }
    this.ctx.groups[floor].add(m);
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
  add(floor, obj, x, y, z, rotY = 0) { obj.position.set(x, floor * FH + y, z); obj.rotation.y = rotY; this.ctx.groups[floor].add(obj); return obj; }
  solid(floor, cx, cz, sx, sz, h = 1.2, y = 0) { this.ctx.world.addBox(cx - sx / 2, cx + sx / 2, floor * FH + y, floor * FH + y + h, cz - sz / 2, cz + sz / 2); }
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
    // 門框
    const f = opts.floor, y0 = f * FH, w = opts.w ?? 1, h = opts.h ?? 2.1, fm = 'frame';
    const k = this.kit;
    if (opts.axis === 'x') {
      k.box(f, fm, opts.a - w / 2 - 0.07, opts.a - w / 2, y0, y0 + h + 0.07, opts.at - 0.13, opts.at + 0.13, { solid: false, grime: false, uv: 1 });
      k.box(f, fm, opts.a + w / 2, opts.a + w / 2 + 0.07, y0, y0 + h + 0.07, opts.at - 0.13, opts.at + 0.13, { solid: false, grime: false, uv: 1 });
      k.box(f, fm, opts.a - w / 2, opts.a + w / 2, y0 + h, y0 + h + 0.07, opts.at - 0.13, opts.at + 0.13, { solid: false, grime: false, uv: 1 });
    } else {
      k.box(f, fm, opts.at - 0.13, opts.at + 0.13, y0, y0 + h + 0.07, opts.a - w / 2 - 0.07, opts.a - w / 2, { solid: false, grime: false, uv: 1 });
      k.box(f, fm, opts.at - 0.13, opts.at + 0.13, y0, y0 + h + 0.07, opts.a + w / 2, opts.a + w / 2 + 0.07, { solid: false, grime: false, uv: 1 });
      k.box(f, fm, opts.at - 0.13, opts.at + 0.13, y0 + h, y0 + h + 0.07, opts.a - w / 2, opts.a + w / 2, { solid: false, grime: false, uv: 1 });
    }
    return d;
  }
  note(floor, x, y, z, id, rotY = 0) {
    const g = new THREE.Group();
    const paper = new THREE.Mesh(new THREE.PlaneGeometry(0.21, 0.29), this.ctx.paperMat);
    paper.rotation.x = -Math.PI / 2; paper.rotation.z = rotY + (this.r() - 0.5) * 0.4; paper.receiveShadow = true;
    g.add(paper);
    this.add(floor, g, x, y + 0.004, z);
    const it = this.ctx.interact.add({ type: 'note', id, pos: new THREE.Vector3(x, floor * FH + y, z), floor, label: '檢視病歷', icon: 'eye', size: 0.3, reach: 2.2, mesh: g, noOcclude: true });
    return it;
  }
  fluo(floor, x, z, rot = 0, broken = false, lit = false) {
    const l = P.fluoLamp(this.ctx.B, lit ? this.ctx.B.tubeLit : this.ctx.B.tubeLight);
    this.add(floor, l, x, CEIL - 0.01, z, rot);
    if (broken) { l.rotation.z = 0.35; l.position.y -= 0.25; this.add(floor, P.hangingWires(this.ctx.B, 2, 0.4, Math.floor(x * 7 + z)), x - 0.5, CEIL, z); }
    return l;
  }
  lightSpot(floor, x, y, z, color, intensity, mode = 'flicker', dist = 8) {
    const s = { floor, pos: new THREE.Vector3(x, floor * FH + y, z), color: new THREE.Color(color), intensity, mode, dist, level: mode === 'off' ? 0 : 1 };
    this.anchors.lights.push(s); return s;
  }
  /** 從窗戶灑進的月光（體積光束＋地面光斑） */
  moonShaft(floor, x, z, dirZ, w = 1.4) {
    this.anchors.moon.push({ floor, x, z, dirZ, w });
  }
  scatterRoomDecals(floor, x0, x1, z0, z1, dens = 1, posters = true) {
    const r = this.r;
    const walls = [['x', z0, 1, x0, x1], ['x', z1, -1, x0, x1], ['z', x0, 1, z0, z1], ['z', x1, -1, z0, z1]];
    for (const [ax, at, side, a0, a1] of walls) {
      const len = a1 - a0, n = Math.max(1, Math.round(len / 3 * dens));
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

  // ---------- 結構 ----------
  exterior(f, windowsS, windowsN, windowsW, windowsE, o = {}) {
    const k = this.kit, ext = { mat: o.mat || 'wallA', lower: o.lower, h: FH, t: 0.3 };
    const win = (a) => ({ a, w: 1.6, sill: 0.9, h: 2.3 });
    k.wall(f, 'x', -0.15, -0.3, W + 0.3, { ...ext, openings: windowsS.map((a) => (typeof a === 'object' ? a : win(a))) });
    k.wall(f, 'x', D + 0.15, -0.3, W + 0.3, { ...ext, openings: windowsN.map((a) => (typeof a === 'object' ? a : win(a))) });
    k.wall(f, 'z', -0.15, 0, D, { ...ext, openings: windowsW.map((a) => (typeof a === 'object' ? a : win(a))) });
    k.wall(f, 'z', W + 0.15, 0, D, { ...ext, openings: windowsE.map((a) => (typeof a === 'object' ? a : win(a))) });
    // 窗框與破玻璃／木板
    const addWin = (axis, at, list, side) => list.forEach((a) => {
      const aa = typeof a === 'object' ? a.a : a; if (typeof a === 'object' && a.noFrame) return;
      const y0 = f * FH;
      const p = (x, z) => (axis === 'x' ? [x, z] : [z, x]);
      // 窗台
      const [sx, sz] = axis === 'x' ? [1.7, 0.42] : [0.42, 1.7];
      const [cx, cz] = p(aa, at);
      k.box(f, 'frame', cx - sx / 2, cx + sx / 2, y0 + 0.86, y0 + 0.92, cz - sz / 2, cz + sz / 2, { solid: false, grime: false, uv: 1 });
      if (o.boarded) {
        for (let i = 0; i < 6; i++) {
          const pl = P.plank(this.ctx.kM, 1.85 + this.r() * 0.2);
          pl.rotation.z = (this.r() - 0.5) * 0.25;
          const yy = 1.0 + i * 0.23 + this.r() * 0.04;
          if (axis === 'x') this.add(f, pl, aa, yy, at + side * 0.18);
          else this.add(f, pl, at + side * 0.18, yy, aa, Math.PI / 2);
        }
      } else {
        // 殘破窗格（金屬窗框 + 一兩片剩餘玻璃）
        const g = new THREE.Group();
        const fr = this.ctx.B.steel;
        const bar = (w, h, x, y) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.04), fr); m.position.set(x, y, 0); g.add(m); };
        bar(1.6, 0.05, 0, 0.92); bar(1.6, 0.05, 0, 2.28); bar(0.05, 1.4, -0.78, 1.6); bar(0.05, 1.4, 0.78, 1.6); bar(0.04, 1.4, 0, 1.6); bar(1.6, 0.04, 0, 1.6);
        if (this.r() < 0.7) { const gl = new THREE.Mesh(new THREE.PlaneGeometry(0.74, 0.64), this.ctx.B.glass); gl.position.set(-0.39, 1.27, 0); g.add(gl); }
        if (axis === 'x') this.add(f, g, aa, 0, at); else this.add(f, g, at, 0, aa, Math.PI / 2);
      }
    });
    addWin('x', -0.15, windowsS, 1); addWin('x', D + 0.15, windowsN, -1); addWin('z', -0.15, windowsW, 1); addWin('z', W + 0.15, windowsE, -1);
  }

  stairs(f, blocked = false) {
    // f → f+1 的折返樓梯（樓梯間 x∈[42,48] z∈[12,20]）
    const k = this.kit, w = this.ctx.world, y0 = f * FH, half = FH / 2;
    const steps = 12, run = 3.5 / steps, rise = half / steps;
    for (let i = 0; i < steps; i++) {
      const za = 14.5 + i * run;
      k.box(f, 'stair', 42.1, 44.9, y0, y0 + rise * (i + 1), za, za + run, { solid: false, ray: true, uv: 1.2, grime: false });
      const zb = 18 - (i + 1) * run;
      k.box(f, 'stair', 45.1, 47.9, y0 + half, y0 + half + rise * (i + 1), zb, zb + run, { solid: false, ray: true, uv: 1.2, grime: false });
    }
    // B 段樓梯下方的實心斜面（看起來像混凝土梯板）
    k.box(f, 'stair', 45.1, 47.9, y0, y0 + half, 14.5, 18, { solid: false, ray: true, uv: 2, grime: false });
    w.addRamp(42.1, 44.9, 14.5, 18, 'z', 14.5, y0, 18, y0 + half);
    w.addRamp(45.1, 47.9, 14.5, 18, 'z', 18, y0 + half, 14.5, y0 + FH);
    // 中間平台
    k.box(f, 'stair', 42, 48, y0 + half - 0.25, y0 + half, 18, 20, { solid: false, ray: true, uv: 2, grime: false });
    w.addFlat(42, 48, 18, 20, y0 + half);
    // 中央隔牆與扶手
    k.box(f, 'wallB', 44.9, 45.1, y0, y0 + FH, 14.5, 18, { uv: 2.4 });
    const rail = this.ctx.B.steel;
    for (const [x, za, zb, ya, yb] of [[44.8, 14.5, 18, y0 + 0.95, y0 + half + 0.95], [45.2, 18, 14.5, y0 + half + 0.95, y0 + FH + 0.95]]) {
      const a = new THREE.Vector3(x, ya, za), b = new THREE.Vector3(x, yb, zb);
      const m = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, a.distanceTo(b), 8), rail);
      m.position.copy(a).add(b).multiplyScalar(0.5); m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize());
      this.ctx.groups[f].add(m);
    }
    if (blocked) {
      const rb = P.rubble(this.ctx.kM, 26, 3.2, 3.2, 1.8, 77);
      this.add(f, rb, 43.4, 0, 15.6);
      const rb2 = P.rubble(this.ctx.kM, 14, 3, 2, 1.2, 91);
      this.add(f, rb2, 46.5, half, 18.8);
      this.solid(f, 43.5, 15.4, 3.0, 2.2, 2.6);
      this.add(f, P.hangingWires(this.ctx.B, 4, 1.4, 55), 43.5, CEIL, 14.6);
      this.ctx.interact.add({ type: 'info', pos: new THREE.Vector3(43.5, y0 + 1.0, 14.3), floor: f, label: '瓦礫堵死了', icon: 'eye', size: 0.8, reach: 2.6, action: () => this.ctx.onEvent('blocked') });
    }
  }

  slabs() {
    const k = this.kit;
    k.slab(0, [0, W, 0, D], [], 'floorLobby', null, { uv: 4.5 });
    k.slab(1, [0, W, 0, D], [STAIR_HOLE], 'floorLino', 'ceiling');
    k.slab(2, [0, W, 0, D], [STAIR_HOLE], 'floorLino', 'ceiling');
    k.slab(3, [0, W, 0, D], [STAIR_HOLE, LADDER_HOLE], 'floorConc', 'ceiling');
    k.slab(4, [-0.3, W + 0.3, -0.3, D + 0.3], [HATCH], 'roof', 'ceiling', { uv: 3 });
    // 屋外地面
    const g = new THREE.Mesh(new THREE.PlaneGeometry(260, 260), this.ctx.kM.ground);
    g.rotation.x = -Math.PI / 2; g.position.set(24, -0.13, 10); g.receiveShadow = true;
    this.ctx.outside.add(g);
  }

  // ---------- 1F 門診大廳與急診部 ----------
  floor1() {
    const f = 0, k = this.kit, B = this.ctx.B;
    this.exterior(f, [{ a: 17.5, w: 3, sill: 0, h: 2.6 }, 5, 10, 25, 29, 36, 44], [7, 20, 26, 32, 38], [6, 17.5], [6], { mat: 'wallC', lower: 'wallB' });
    // 正門木板封住，縫隙透進月光
    for (let i = 0; i < 9; i++) {
      const pl = P.plank(this.ctx.kM, 3.3, 0.2, 0.04); pl.rotation.z = (this.r() - 0.5) * 0.18;
      this.add(f, pl, 17.5, 0.25 + i * 0.29 + this.r() * 0.05, 0.08);
    }
    this.solid(f, 17.5, -0.1, 3.2, 0.4, 2.8);
    this.moonShaft(f, 17.5, 0.2, 1, 3.0);
    // 窗戶大多木板封住
    [5, 10, 25, 29].forEach((a, i) => {
      for (let j = 0; j < 4 + (i % 2); j++) { const pl = P.plank(this.ctx.kM, 1.9); pl.rotation.z = (this.r() - 0.5) * 0.3; this.add(f, pl, a, 1.05 + j * 0.3, 0.2); }
      this.moonShaft(f, a, 0.2, 1, 1.4);
    });
    // 內牆
    k.wall(f, 'x', 12, 0, 42, { mat: 'wallC', lower: 'wallB', openings: [{ a: 15.5, w: 2.6, h: 2.4 }] });
    k.wall(f, 'x', 12, 42, W, { mat: 'wallC', lower: 'wallB', h: FH });
    k.wall(f, 'z', 32, 0, 12, { mat: 'wallC', lower: 'wallB', openings: [{ a: 6, w: 1 }] });
    k.wall(f, 'x', 15, 0, 42, { mat: 'wallA', lower: 'wallB', openings: [{ a: 7, w: 1 }, { a: 22, w: 3.2, h: 2.5 }, { a: 34, w: 3.2, h: 2.5 }] });
    k.wall(f, 'z', 14, 15, D, { mat: 'wallA', lower: 'wallB' });
    k.wall(f, 'z', 42, 15, D, { mat: 'wallB', h: FH });
    k.overlay(f, 'floorLino', 0, 42, 12, 15);
    k.overlay(f, 'floorTile', 0, 42, 15, D);
    k.overlay(f, 'floorConc', 42, W, 12, D);
    this.stairs(f);

    // 掛號櫃台（倒塌）＋半落下的鐵捲門：需蹲下鑽過
    k.box(f, 'wood', 9, 14.1, 0, 1.05, 10.3, 10.9, { uv: 1.5 });
    k.box(f, 'wood', 16.9, 22, 0, 1.05, 10.3, 10.9, { uv: 1.5 });
    k.box(f, 'frame', 8.9, 22.1, 1.05, 1.1, 10.25, 10.95, { solid: false, uv: 1 });
    // 半落下的鐵捲門（painted_metal_shutter 即真實捲門掃描材質）＋捲門箱
    k.box(f, 'shutter', 14.2, 16.8, 0.92, 2.4, 11.93, 11.99, { solid: false, uv: 1.6, grime: false });
    k.box(f, 'rustyK', 14.1, 16.9, 0.86, 0.94, 11.9, 12.02, { solid: false, uv: 1 });
    k.box(f, 'rustyK', 14.0, 17.0, 2.4, 2.75, 11.85, 12.15, { solid: false, uv: 1 });
    this.solid(f, 15.5, 12, 2.6, 0.3, 2.4);
    const cnt = P.rubble(this.ctx.kM, 10, 1.6, 0.8, 0.5, 21); this.add(f, cnt, 15.5, 0, 10.6);
    this.solid(f, 14.6, 10.6, 0.7, 0.5, 0.5); this.solid(f, 16.6, 10.6, 0.5, 0.5, 0.5);
    const crawl = (dir) => () => this.ctx.crawl(dir > 0
      ? { points: [[15.5, 0, 11.0], [15.5, 0, 11.6], [15.5, 0, 12.5], [15.5, 0, 13.3]], heights: [1.55, 0.7, 0.62, 0.7, 1.55], yaw: Math.PI, done: 'crawled' }
      : { points: [[15.5, 0, 13.1], [15.5, 0, 12.5], [15.5, 0, 11.6], [15.5, 0, 10.0]], heights: [1.55, 0.7, 0.62, 0.7, 1.55], yaw: 0 });
    this.ctx.interact.add({ type: 'crawl', pos: new THREE.Vector3(15.5, 0.7, 11.75), floor: f, label: '蹲下鑽過鐵捲門', icon: 'crouch', size: 0.9, reach: 2.4, action: crawl(1), side: -1, cond: (p) => p.z < 12 });
    this.ctx.interact.add({ type: 'crawl', pos: new THREE.Vector3(15.5, 0.7, 12.25), floor: f, label: '蹲下鑽回大廳', icon: 'crouch', size: 0.9, reach: 2.4, action: crawl(-1), cond: (p) => p.z > 12 });
    // 櫃台上的電話（事件 6）＋第一份病歷
    const ph = P.rotaryPhone(B, true); this.add(f, ph, 20.5, 1.1, 10.6, Math.PI);
    this.anchors.phones.push({ floor: f, obj: ph, pos: new THREE.Vector3(20.5, 1.2, 10.6) });
    this.note(f, 11.0, 1.1, 10.6, 'n1');
    this.prop('binder_notebook', f, 12.5, 10.6, 0.3, { y: 1.1, collide: false });
    this.prop('clipboard', f, 18.2, 10.55, -0.4, { y: 1.1, collide: false });
    this.prop('drawer_cabinet', f, 20.5, 11.6, Math.PI, { tilt: [0, 0] });

    // 候診區：成排座椅（部分翻倒）＋ CRT 電視
    for (let row = 0; row < 3; row++) for (let i = 0; i < 6; i++) {
      const x = 2.4 + i * 0.66, z = 3.5 + row * 2.2;
      if (this.r() < 0.12) continue;
      const tipped = this.r() < 0.15;
      this.prop('plastic_monobloc_chair_01', f, x + (this.r() - 0.5) * 0.1, z, Math.PI + (this.r() - 0.5) * 0.3, tipped ? { tilt: [1.45, 0], y: 0.3, collide: false } : {});
    }
    const tvStand = this.prop('metal_stool_01', f, 1.0, 10.9, 0);
    const tv = this.prop('Television_01', f, 1.0, 10.9, Math.PI * 0.75, { y: 0.88, collide: false });
    this.anchors.tvs.push({ floor: f, obj: tv, pos: new THREE.Vector3(1.0, 1.1, 10.9), yaw: Math.PI * 0.75 });
    this.prop('wheelchair_01', f, 22.5, 3.0, 2.3);
    this.prop('WetFloorSign_01', f, 14.5, 5.5, 0.6);
    this.prop('cardboard_box_01', f, 30.5, 1.2, 0.2); this.prop('cardboard_box_01', f, 30.9, 1.9, 1.1);
    this.prop('korean_fire_extinguisher_01', f, 31.75, 9.5, -Math.PI / 2, { collide: false });
    this.prop('vintage_crutches_01', f, 0.35, 1.4, Math.PI / 2, { tilt: [0.12, 0], collide: false });
    // 坍塌的天花板
    const rb = P.rubble(this.ctx.kM, 24, 4, 3.5, 1.1, 5); this.add(f, rb, 26.5, 0, 7);
    this.solid(f, 26.5, 7, 3.0, 2.6, 1.2);
    this.add(f, P.hangingWires(B, 5, 2.0, 8), 26, CEIL, 7);
    this.ceilingDebris(f, 22, 31, 4, 11, 7);
    for (const [x, z] of [[6, 4], [6, 9], [14, 4], [21, 7.5], [29, 3]]) this.fluo(f, x, z, 0, this.r() < 0.4);
    this.lightSpot(f, 6, CEIL - 0.1, 9, 0xcfe6ff, 2.2, 'flicker', 9);
    this.add(f, P.exitSign(B), 16, 2.5, 11.85);
    this.scatterRoomDecals(f, 0, 32, 0, 12, 1.2);
    this.decalWall(DECAL.graffiti, f, 'x', 12, -1, 26, 1.7, 1.6, 1.6);

    // 急診走廊（大面積積水）
    this.anchors.waters.push({ floor: f, x0: 4, x1: 41.5, z0: 12.1, z1: 14.9 });
    for (let x = 4; x < 42; x += 6) this.fluo(f, x, 13.5, Math.PI / 2 * 0, this.r() < 0.5);
    this.scatterRoomDecals(f, 0, 42, 12, 15, 1.0);
    this.add(f, P.ivStand(B), 30, 0, 14.4).rotation.y = 1;
    const dropIV = P.ivStand(B); this.add(f, dropIV, 10.5, 0, 14.5);
    this.anchors.drops.push({ floor: f, obj: dropIV, pos: new THREE.Vector3(10.5, 0, 14.5), trigger: new THREE.Vector3(14, 0, 13.5), kind: 'iv' });
    this.prop('industrial_storage_cart', f, 37.5, 14.2, Math.PI / 2);

    // 藥局
    this.door('pharmacy', { floor: f, axis: 'x', at: 15, a: 7, into: 1 });
    for (let i = 0; i < 3; i++) this.prop('worn_metal_rack', f, 2 + i * 1.1, 19.55, Math.PI);
    for (let i = 0; i < 3; i++) this.prop('worn_metal_rack', f, 9 + i * 1.1, 19.55, Math.PI);
    this.prop('worn_metal_rack', f, 0.45, 17.5, Math.PI / 2);
    this.prop('medical_box', f, 6, 17.2, 0.4); this.prop('cardboard_box_01', f, 12.5, 16.2, 0.9);
    this.prop('medical_box', f, 2.1, 19.5, 0.1, { y: 0.95, collide: false });
    this.prop('medical_box', f, 9.0, 19.5, -0.1, { y: 1.35, collide: false });
    this.addBottles(f, 2, 19.45, 3, 0.55); this.addBottles(f, 9, 19.45, 3, 1.0);
    this.scatterRoomDecals(f, 0, 14, 15, D, 1.2, false);

    // 急診留觀區：病床＋破塑膠簾
    for (let i = 0; i < 5; i++) {
      const x = 16.5 + i * 5.2;
      this.prop('old_bed_frame', f, x, 18.6, Math.PI / 2 * 0 + (this.r() - 0.5) * 0.2);
      if (i < 4) { const c = P.curtain(B, 2.6, 2.2); this.add(f, c, x + 2.6, 0.25, 18.4, Math.PI / 2); }
      if (this.r() < 0.6) this.add(f, P.ivStand(B), x - 0.9, 0, 19.3);
    }
    this.note(f, 21.7, 0.62, 18.4, 'n2');
    this.prop('wheelchair_01', f, 40, 16.5, -2.4);
    this.lightSpot(f, 27, CEIL - 0.1, 17.5, 0xd8ecff, 1.8, 'flicker', 8);
    this.fluo(f, 22, 17.5, 0, true); this.fluo(f, 32, 17.5);
    this.scatterRoomDecals(f, 14, 42, 15, D, 1.0, false);
    this.decalWall(DECAL.blood, f, 'x', D, -1, 30, 1.1, 1.6, 1.0);
    this.decalWall(DECAL.hand, f, 'z', 42, -1, 17, 1.5, 0.9, 0.9);

    // 行政室（反鎖：敲門事件）
    const adm = this.door('admin', { floor: f, axis: 'z', at: 32, a: 6, into: 1, locked: true });
    this.anchors.knockDoors.push(adm);
    this.prop('metal_office_desk', f, 38, 5, 0); this.prop('vintage_cabinet_01', f, 45, 0.5, 0);
    this.decalFloor(DECAL.footprints, f, 33.2, 6, 0.9, 1.6, Math.PI / 2);
  }

  addBottles(f, x, z, n, y) {
    const mat = new THREE.MeshPhysicalMaterial({ color: 0x5a3312, roughness: 0.1, transparent: true, opacity: 0.75 });
    const geo = new THREE.CylinderGeometry(0.035, 0.035, 0.14, 12);
    for (let i = 0; i < n * 5; i++) {
      const m = new THREE.Mesh(geo, mat);
      if (this.r() < 0.2) { m.rotation.z = Math.PI / 2; }
      this.add(f, m, x - 0.4 + this.r() * 0.8 + Math.floor(i / 5) * 0, y + 0.07, z - 0.15 + this.r() * 0.1);
    }
  }

  // ---------- 2F 住院病房與護理站 ----------
  corridorFloor(f, o) {
    const k = this.kit;
    k.wall(f, 'x', 8.5, 0, 42, { mat: o.wall, lower: o.lower, openings: o.southOpen });
    k.wall(f, 'x', 11.5, 0, 42, { mat: o.wall, lower: o.lower, openings: o.northOpen });
    k.wall(f, 'x', 8.5, 42, W, { mat: o.wall, lower: o.lower, openings: o.vestSouth || [] });
    k.wall(f, 'z', 42, 11.5, D, { mat: 'wallB', h: FH });
    k.overlay(f, 'floorConc', 42, W, 8.5, D);
    o.dividersS?.forEach((x) => k.wall(f, 'z', x, 0, 8.5, { mat: o.roomWall || o.wall, lower: o.lower }));
    o.dividersN?.forEach((x) => k.wall(f, 'z', x, 11.5, D, { mat: o.roomWall || o.wall, lower: o.lower }));
    k.wall(f, 'z', 42, 0, 8.5, { mat: o.wall, lower: o.lower });
  }

  floor2() {
    const f = 1, k = this.kit, B = this.ctx.B;
    const rooms = [3, 9, 15, 21, 27, 33];
    this.exterior(f, [...rooms, 39, { a: 45, w: 1.2, sill: 1.6, h: 2.3 }], [...rooms, 39], [{ a: 10, w: 1.4, sill: 0.9, h: 2.4 }], [], { mat: 'wallA', boarded: false });
    this.corridorFloor(f, {
      wall: 'wallA', lower: 'wallB',
      southOpen: [...rooms.map((a) => ({ a, w: 1 })), { a: 39, w: 4.4, sill: 1.05, h: 2.2 }],
      northOpen: [...rooms.map((a) => ({ a, w: 1 })), { a: 39, w: 2, h: 2.4 }],
      vestSouth: [{ a: 45, w: 1 }],
      dividersS: [6, 12, 18, 24, 30, 36], dividersN: [6, 12, 18, 24, 30, 36],
    });
    this.stairs(f);
    // 走廊西端：封住的窗，月光從縫隙透入；走廊盡頭濃霧
    for (let j = 0; j < 5; j++) { const pl = P.plank(this.ctx.kM, 1.7); pl.rotation.z = (this.r() - 0.5) * 0.3; this.add(f, pl, 0.2, 1.05 + j * 0.32, 10, Math.PI / 2); }
    this.anchors.ghostSpots.push({ floor: f, pos: new THREE.Vector3(1.6, f * FH + 0.3, 10), trigger: (p) => p.x < 34 && p.x > 9 && p.z > 8.5 && p.z < 11.5, yaw: Math.PI / 2 });
    // 樣品走廊（光照已在 Blender 烘焙，與 scripts/bake_floor.py 的燈位一致）：9、21、27、39 亮著，15、33 垂落（33 即時閃爍），3 熄滅
    for (let x = 3; x < 42; x += 6) this.fluo(f, x, 10, Math.PI / 2, x === 15 || x === 33, [9, 21, 27, 39].includes(x));
    this.lightSpot(f, 32.5, CEIL - 0.45, 10, 0xd8f0ff, 7, 'flicker', 7);
    { const e = P.exitSign(B); this.add(f, e, 41.75, 2.55, 10, -Math.PI / 2); const w = P.exitSign(B); this.add(f, w, 0.3, 2.7, 10, Math.PI / 2); }
    { const h = P.hydrantBox(this.ctx.kM, B); this.add(f, h, 19.5, 0.35, 8.62, 0); this.solid(f, 19.5, 8.7, 0.72, 0.2, 1.3); }
    this.scatterRoomDecals(f, 0, 42, 8.5, 11.5, 1.1);
    for (const a of rooms) { this.decalWall(DECAL.plate, f, 'x', 8.5, 1, a + 0.9, 1.75, 0.3, 0.3); this.decalWall(DECAL.plate, f, 'x', 11.5, -1, a - 0.9, 1.75, 0.3, 0.3); }
    this.decalFloor(DECAL.footprints, f, 6, 10, 0.9, 2.2, Math.PI / 2);
    this.prop('wheelchair_01', f, 12.5, 9.2, 1.4);
    this.prop('industrial_storage_cart', f, 25.5, 11.0, 0);
    this.add(f, P.ivStand(B), 31, 0, 9.0);

    // 12 間病房
    const locked = { 's2': false, 'n4': true, 's4': true };
    rooms.forEach((a, i) => {
      for (const side of ['s', 'n']) {
        const key = side + i, south = side === 's';
        const d = this.door('r2' + key, { floor: f, axis: 'x', at: south ? 8.5 : 11.5, a, into: south ? -1 : 1, locked: !!locked[key] });
        const z0 = south ? 0 : 11.5, z1 = south ? 8.5 : D, zc = (z0 + z1) / 2, x0 = a - 3;
        k.overlay(f, 'floorTile', x0 + 0.1, x0 + 5.9, z0 + 0.1, z1 - 0.1);
        const wallZ = south ? 0.55 : D - 0.55;
        // 病床靠外牆
        if (this.r() < 0.85) this.prop('old_bed_frame', f, x0 + 1.4, wallZ + (south ? 1.0 : -1.0), (this.r() - 0.5) * 0.15);
        if (this.r() < 0.5) this.prop('old_bed_frame', f, x0 + 4.4, wallZ + (south ? 1.0 : -1.0), (this.r() - 0.5) * 0.3);
        if (this.r() < 0.5) this.add(f, P.ivStand(B), x0 + 2.4, 0, wallZ + (south ? 0.4 : -0.4));
        if (this.r() < 0.4) this.prop('metal_stool_01', f, x0 + 2.8, zc, 0);
        if (this.r() < 0.35) this.prop('wheelchair_01', f, x0 + 4.5, zc + (south ? 1.5 : -1.5), this.r() * 6);
        if (this.r() < 0.5) this.prop('drawer_cabinet', f, x0 + 5.6, zc, -Math.PI / 2);
        if (this.r() < 0.5) { const c = P.curtain(B, 2.2, 2.2); this.add(f, c, x0 + 2.9, 0.3, wallZ + (south ? 1.3 : -1.3), Math.PI / 2); }
        this.scatterRoomDecals(f, x0, x0 + 6, z0, z1, 0.8, false);
        this.ceilingDebris(f, x0 + 1, x0 + 5, z0 + 1, z1 - 1, 2);
        this.moonShaft(f, a, south ? 0.2 : D - 0.2, south ? 1 : -1, 1.5);
        if (key === 's1' || key === 'n2') this.anchors.glassDoors.push(d);
        if (key === 's3' || key === 'n1') this.anchors.dissolveDoors.push(d);
        if (key === 'n4') this.anchors.knockDoors.push(d);
      }
    });
    this.note(f, 13.6, 0.62, 18.4, 'n3');
    this.decalWall(DECAL.scratch, f, 'x', 11.5, 1, 26, 1.0, 0.9, 1.0);

    // 護理站（環形櫃台、閃爍的監視器、斷線電話）
    k.overlay(f, 'floorLino', 36.1, 41.9, 0.1, 8.4);
    k.box(f, 'wood', 36.4, 41.6, 0, 1.0, 7.4, 8.2, { uv: 1.5 });
    k.box(f, 'wood', 36.4, 37.1, 0, 1.0, 4.5, 7.4, { uv: 1.5 });
    k.box(f, 'frame', 36.3, 41.7, 1.0, 1.05, 7.3, 8.3, { solid: false, uv: 1 });
    const mon = this.prop('Television_01', f, 38.2, 7.8, Math.PI, { y: 1.05, collide: false, scale: 0.75 });
    this.anchors.tvs.push({ floor: f, obj: mon, pos: new THREE.Vector3(38.2, f * FH + 1.25, 7.8), yaw: Math.PI, monitor: true, scale: 0.75 });
    const ph = P.rotaryPhone(B, true); this.add(f, ph, 40.3, 1.05, 7.8, Math.PI);
    this.anchors.phones.push({ floor: f, obj: ph, pos: new THREE.Vector3(40.3, f * FH + 1.15, 7.8) });
    this.note(f, 39.4, 1.05, 8.0, 'n4');
    this.prop('drawer_cabinet', f, 39, 0.5, 0); this.prop('metal_office_desk', f, 39.5, 3.5, Math.PI / 2 * 0);
    this.prop('binder_notebook', f, 39.0, 3.5, 0.6, { y: 0.79, collide: false });
    this.prop('SchoolChair_01', f, 38.5, 5.5, 0.4);
    this.lightSpot(f, 38.2, 1.4, 7.2, 0x9fc8ff, 0.9, 'monitor', 5);
    this.scatterRoomDecals(f, 36, 42, 0, 8.5, 0.8);
    // 交誼廳
    k.overlay(f, 'floorLino', 36.1, 41.9, 11.6, 19.9);
    const tv2 = this.prop('Television_01', f, 41.4, 18.8, -Math.PI * 0.72, { y: 0.88, collide: false });
    this.prop('metal_stool_01', f, 41.4, 18.8, 0);
    this.anchors.tvs.push({ floor: f, obj: tv2, pos: new THREE.Vector3(41.4, f * FH + 1.1, 18.8), yaw: -Math.PI * 0.72 });
    for (let i = 0; i < 4; i++) this.prop('plastic_monobloc_chair_01', f, 37.5 + (i % 2) * 1.3, 15 + Math.floor(i / 2) * 1.3, 2.4 + this.r());
    this.prop('metal_office_desk', f, 38.2, 13.4, 0.1);
    this.add(f, P.hangingWires(B, 3, 1.2, 4), 38, CEIL, 16);
    const fan = this.prop('ceiling_fan', f, 39, 16.5, 0.3, { y: CEIL, collide: false });
    this.scatterRoomDecals(f, 36, 42, 11.5, D, 1.0);
    // 公共衛浴
    k.overlay(f, 'floorBath', 42.1, 47.9, 0.1, 8.4, { uv: 1.2 });
    for (const [ax, at, a0, a1] of [['x', 0.25, 42.1, 47.9], ['z', 42.25, 0.1, 8.4], ['z', 47.75, 0.1, 8.4]]) {
      if (ax === 'x') k.box(f, 'tile', a0, a1, f * FH, f * FH + 2.0, at - 0.06, at + 0.06, { solid: false, uv: 1.2 });
      else k.box(f, 'tile', at - 0.06, at + 0.06, f * FH, f * FH + 2.0, a0, a1, { solid: false, uv: 1.2 });
    }
    for (let i = 0; i < 3; i++) {
      const x = 43.3 + i * 1.6;
      k.box(f, 'tile', x - 0.3, x + 0.3, f * FH + 0.78, f * FH + 0.88, 0.3, 0.8, { uv: 0.6 });
      const mir = new THREE.Mesh(new THREE.PlaneGeometry(0.6, 0.8), this.ctx.mirrorMat); this.add(f, mir, x, 1.55, 0.33);
      this.decalWall(DECAL.crack, f, 'x', 0.23, 1, x, 1.55, 0.6, 0.7, this.r() * 6);
    }
    for (let i = 0; i < 3; i++) k.box(f, 'frame', 43.5 + i * 1.5, 43.55 + i * 1.5, f * FH, f * FH + 2.0, 5.5, 8.4, { uv: 1 });
    this.scatterRoomDecals(f, 42, W, 0, 8.5, 1.4, false);
  }

  // ---------- 3F 手術室、產房與病理實驗室 ----------
  floor3() {
    const f = 2, k = this.kit, B = this.ctx.B;
    this.exterior(f, [7, 18, 26, 36, 45], [7, 21, 35], [10], [], { mat: 'wallA' });
    this.corridorFloor(f, {
      wall: 'wallA', lower: 'wallB',
      southOpen: [{ a: 7, w: 1 }, { a: 36, w: 2.0, h: 2.3 }],
      northOpen: [{ a: 7, w: 1 }, { a: 21, w: 1 }, { a: 35, w: 1 }],
      vestSouth: [{ a: 45, w: 1 }],
      dividersS: [14], dividersN: [14, 28],
    });
    // 手術室與準備室間的開口
    k.wall(f, 'z', 30, 0, 8.5, { mat: 'tileWall', openings: [{ a: 4.25, w: 1.8, h: 2.3 }] });
    this.stairs(f, true);
    for (let x = 3; x < 42; x += 6) this.fluo(f, x, 10, Math.PI / 2, this.r() < 0.5);
    this.scatterRoomDecals(f, 0, 42, 8.5, 11.5, 1.1);
    this.decalWall(DECAL.soot, f, 'x', 11.5, -1, 9, 2.4, 3, 1.8);
    this.prop('industrial_storage_cart', f, 17, 9.2, Math.PI / 2);
    this.prop('wheelchair_01', f, 3, 10.8, 3.6);

    // 斷電半開的自動雙開門
    for (const s of [-1, 1]) {
      const leaf = new THREE.Mesh(new THREE.BoxGeometry(0.95, 2.25, 0.05), this.ctx.kM.rustyPaint);
      leaf.castShadow = true; this.add(f, leaf, 36 + s * 1.05, 1.13, 8.5);
      const win = new THREE.Mesh(new THREE.PlaneGeometry(0.4, 0.4), this.ctx.frosted); this.add(f, win, 36 + s * 1.05, 1.6, 8.47);
    }
    this.solid(f, 35.15, 8.5, 0.3, 0.3, 2.3); this.solid(f, 36.85, 8.5, 0.3, 0.3, 2.3);

    // 準備室
    k.overlay(f, 'floorBath', 30.1, 41.9, 0.1, 8.4, { uv: 1.2 });
    this.prop('vintage_cabinet_01', f, 39, 0.5, 0); this.prop('steel_frame_shelves_01', f, 33, 1.0, 0, { scale: 0.09 });
    this.prop('industrial_storage_cart', f, 40.5, 5.5, Math.PI / 2);
    this.prop('medical_box', f, 33.5, 5, 0.5);
    this.scatterRoomDecals(f, 30, 42, 0, 8.5, 1);
    // 主手術室：手術台、無影燈、器械盤
    k.overlay(f, 'floorBath', 14.1, 29.9, 0.1, 8.4, { uv: 1.2 });
    for (const [ax, at, a0, a1] of [['x', 0.25, 14.1, 29.9], ['x', 8.25, 14.1, 29.9], ['z', 14.25, 0.1, 8.4]]) {
      if (ax === 'x') k.box(f, 'tile', a0, a1, f * FH, f * FH + 2.6, at - 0.06, at + 0.06, { solid: false, uv: 1.2 });
      else k.box(f, 'tile', at - 0.06, at + 0.06, f * FH, f * FH + 2.6, a0, a1, { solid: false, uv: 1.2 });
    }
    const table = P.operatingTable(B, this.ctx.kM); this.add(f, table, 22, 0, 4.2, Math.PI / 2);
    this.solid(f, 22, 4.2, 2.0, 0.7, 1.0);
    const lamp = P.surgicalLamp(B); this.add(f, lamp, 21.4, CEIL, 4.2);
    this.anchors.orLamp = lamp.userData.lensMat;
    this.lightSpot(f, 22, 2.35, 4.2, 0xfff2de, 0, 'orlamp', 7);
    this.anchors.ghostSpots.push({ floor: f, pos: new THREE.Vector3(22, f * FH + 1.1, 4.2), trigger: (p) => p.x > 30 && p.x < 33 && p.z < 8.5, yaw: -Math.PI / 2, onTable: true });
    const tray = this.prop('medical_box', f, 24.2, 6.2, 0.2, { y: 0.92, collide: false });
    const trayStand = this.prop('metal_stool_01', f, 24.2, 6.2, 0);
    this.anchors.drops.push({ floor: f, obj: tray, pos: new THREE.Vector3(24.2, f * FH + 0.92, 6.2), trigger: new THREE.Vector3(26.5, f * FH, 4.25), kind: 'tray' });
    this.add(f, P.ivStand(B), 20.4, 0, 5.4);
    this.prop('vintage_cabinet_01', f, 18, 0.5, 0);
    this.prop('drawer_cabinet', f, 26.5, 0.4, 0);
    this.note(f, 22.4, 0.98, 4.0, 'n6');
    this.decalFloor(DECAL.blood, f, 23, 5.2, 1.4, 1.0, 0.6);
    this.decalFloor(DECAL.stain, f, 21, 3.6, 1.8, 1.8, 0.6);
    this.decalWall(DECAL.blood, f, 'x', 8.5, -1, 18, 1.0, 1.6, 0.9);
    this.scatterRoomDecals(f, 14, 30, 0, 8.5, 0.6, false);
    // 產房
    k.overlay(f, 'floorTile', 0.1, 13.9, 0.1, 8.4);
    this.door('delivery', { floor: f, axis: 'x', at: 8.5, a: 7, into: -1 });
    this.prop('old_bed_frame', f, 4, 1.6, Math.PI / 2);
    const c = P.curtain(B, 3, 2.3); this.add(f, c, 7.5, 0.2, 3.2, 0);
    this.prop('vintage_cabinet_01', f, 11.5, 0.5, 0);
    this.add(f, P.ivStand(B), 2.5, 0, 3.2);
    this.scatterRoomDecals(f, 0, 14, 0, 8.5, 1);
    this.decalWall(DECAL.hand, f, 'z', 14, -1, 4.3, 1.3, 1.0, 1.0);
    // 標本室
    this.door('specimen', { floor: f, axis: 'x', at: 11.5, a: 7, into: 1 });
    k.overlay(f, 'floorBath', 0.1, 13.9, 11.6, 19.9, { uv: 1.2 });
    for (let s = 0; s < 4; s++) {
      const x = 1.6 + s * 3.4;
      k.box(f, 'steelShelf', x - 1.3, x + 1.3, f * FH + 0.85, f * FH + 0.9, 19.3, 19.9, { solid: false, uv: 1 });
      k.box(f, 'steelShelf', x - 1.3, x + 1.3, f * FH + 1.45, f * FH + 1.5, 19.3, 19.9, { solid: false, uv: 1 });
      k.box(f, 'steelShelf', x - 1.3, x + 1.3, f * FH + 2.05, f * FH + 2.1, 19.3, 19.9, { solid: false, uv: 1 });
      for (const y of [0.9, 1.5, 2.1]) for (let j = 0; j < 4; j++) {
        if (this.r() < 0.2) continue;
        this.add(f, P.specimenJar(B, s * 13 + j * 3 + Math.floor(y * 10)), x - 1.0 + j * 0.65 + (this.r() - 0.5) * 0.15, y, 19.6);
      }
    }
    this.solid(f, 7, 19.6, 13.5, 0.7, 2.2);
    k.box(f, 'steelShelf', 5, 9, f * FH + 0.88, f * FH + 0.92, 14.5, 15.5, { uv: 1 });
    this.solid(f, 7, 15, 4, 1, 0.9);
    for (let j = 0; j < 5; j++) this.add(f, P.specimenJar(B, 40 + j), 5.4 + j * 0.8, 0.92, 15 + (this.r() - 0.5) * 0.4);
    this.prop('vintage_microscope', f, 8.6, 15.2, 2.5, { y: 0.92, collide: false });
    this.scatterRoomDecals(f, 0, 14, 11.5, D, 1.0, false);
    // 檔案室：書架、抽屜櫃、梯子通往四樓
    this.door('archive', { floor: f, axis: 'x', at: 11.5, a: 21, into: 1 });
    k.overlay(f, 'floorTile', 14.1, 27.9, 11.6, 19.9);
    for (let i = 0; i < 4; i++) for (let j = 0; j < 2; j++) this.prop('wooden_bookshelf_worn', f, 15.4 + i * 1.45, 13.6 + j * 2.6, j ? 0 : Math.PI);
    for (let i = 0; i < 3; i++) this.prop('drawer_cabinet', f, 25 + (i % 2) * 1.2, 13 + i * 1.6, -Math.PI / 2);
    for (let i = 0; i < 6; i++) this.prop('cardboard_box_01', f, 15 + this.r() * 5, 18 + this.r() * 1.5, this.r() * 3);
    for (let i = 0; i < 5; i++) this.prop('binder_notebook', f, 16 + this.r() * 8, 12.5 + this.r() * 6, this.r() * 6, { collide: false });
    this.prop('metal_office_desk', f, 25.5, 18.9, Math.PI);
    this.note(f, 25.2, 0.8, 18.7, 'n5');
    const ladder = P.metalLadder(this.ctx.kM, B, 4.0);
    ladder.rotation.x = -0.22; this.add(f, ladder, 21.2, 0, 17.0);
    this.solid(f, 21.2, 17.2, 0.6, 0.35, 2.5);
    // 天花板破洞邊緣的瓦礫
    this.add(f, P.rubble(this.ctx.kM, 8, 1.6, 1.4, 0.35, 61), 22.6, 0, 18.5);
    this.add(f, P.hangingWires(B, 4, 1.0, 19), 20.6, CEIL, 18.0);
    this.ctx.interact.add({
      type: 'climb', pos: new THREE.Vector3(21.2, f * FH + 1.4, 17.2), floor: f, label: '攀爬梯子', icon: 'climb', size: 0.7, reach: 2.4,
      action: () => this.ctx.climb({ points: [[21.2, f * FH, 16.3], [21.2, f * FH + 0.3, 16.75], [21.2, f * FH + 2.4, 17.35], [21.2, 3 * FH + 0.1, 17.9], [21.2, 3 * FH, 16.3]], heights: [1.55, 1.5, 1.45, 1.35, 1.55], yaw: Math.PI, duration: 5.2, done: 'f4' }),
    });
    this.scatterRoomDecals(f, 14, 28, 11.5, D, 0.9, false);
    // 病理實驗室
    this.door('lab', { floor: f, axis: 'x', at: 11.5, a: 35, into: 1 });
    k.overlay(f, 'floorLino', 28.1, 41.9, 11.6, 19.9);
    this.prop('metal_office_desk', f, 32, 17, 0); this.prop('metal_office_desk', f, 38, 17, 0);
    this.prop('chemistry_set', f, 32, 17, 0.1, { y: 0.79, collide: false });
    this.prop('vintage_microscope', f, 37.4, 17.1, 0.6, { y: 0.79, collide: false });
    this.prop('old_gas_mask', f, 38.6, 16.9, 1.2, { y: 0.79 + 1.0, collide: false, tilt: [Math.PI / 2, 0] });
    this.prop('metal_stool_01', f, 32, 15.8, 0); this.prop('metal_stool_01', f, 38, 15.6, 0);
    this.prop('vintage_cabinet_01', f, 35, 19.5, Math.PI);
    this.lightSpot(f, 35, CEIL - 0.1, 15, 0xd0e6ff, 1.6, 'flicker', 8);
    this.fluo(f, 35, 15, 0, false);
    this.scatterRoomDecals(f, 28, 42, 11.5, D, 1.0);
    // 鎖住的設備間：敲門
    const util = this.door('util3', { floor: f, axis: 'x', at: 8.5, a: 45, into: -1, locked: true, metal: true, glass: false });
    this.anchors.knockDoors.push(util);
  }

  // ---------- 4F 精神科隔離區與頂樓出入口 ----------
  floor4() {
    const f = 3, k = this.kit, B = this.ctx.B;
    const cells = [3, 9, 15, 21, 27];
    this.exterior(f, [...cells, 36, 45], [7, 21, 35], [10], [], { mat: 'wallA', boarded: true });
    this.corridorFloor(f, {
      wall: 'wallA', lower: 'wallB',
      southOpen: [...cells.map((a) => ({ a, w: 1 })), { a: 36, w: 1 }, { a: 45, w: 1 }],
      northOpen: [{ a: 7, w: 1 }, { a: 21, w: 1 }, { a: 35, w: 1 }],
      vestSouth: [],
      dividersS: [6, 12, 18, 24, 30], dividersN: [14, 28],
    });
    for (let x = 3; x < 42; x += 6) this.fluo(f, x, 10, Math.PI / 2, this.r() < 0.7);
    this.scatterRoomDecals(f, 0, 42, 8.5, 11.5, 1.4);
    this.decalWall(DECAL.graffiti, f, 'x', 8.5, 1, 13, 1.6, 1.5, 1.5);
    this.decalWall(DECAL.hand, f, 'x', 11.5, -1, 31, 1.3, 1.0, 1.0);
    this.anchors.ghostSpots.push({ floor: f, pos: new THREE.Vector3(1.6, f * FH + 0.3, 10), trigger: (p) => p.x > 16 && p.x < 27 && p.z > 8.5 && p.z < 11.5, yaw: Math.PI / 2 });
    // 鐵柵欄門（半開）
    const bars = P.ironBars(this.ctx.kM, 1.8, 3.2); this.add(f, bars, 28, 0, 9.4, Math.PI / 2);
    this.solid(f, 28, 9.4, 0.15, 1.8, 3.2);
    const gate = P.ironBars(this.ctx.kM, 1.1, 2.3); this.add(f, gate, 28.6, 0, 11.1, 0.15);
    k.box(f, 'rustyK', 27.9, 28.1, f * FH + 2.3, f * FH + 3.3, 10.3, 11.5, { uv: 1 });
    // 隔離病房（軟墊牆、抓痕）
    cells.forEach((a, i) => {
      const locked = i === 1 || i === 3;
      const d = this.door('c4' + i, { floor: f, axis: 'x', at: 8.5, a, into: -1, locked, metal: true, glass: false });
      if (i === 3) this.anchors.knockDoors.push(d);
      if (i === 0 || i === 2) this.anchors.dissolveDoors.push(d);
      const x0 = a - 3;
      for (const [ax, at, a0, a1] of [['x', 0.3, x0 + 0.1, x0 + 5.9], ['z', x0 + 0.2, 0.3, 8.3], ['z', x0 + 5.8, 0.3, 8.3]]) {
        if (ax === 'x') k.box(f, 'pad', a0, a1, f * FH, f * FH + 2.8, at - 0.07, at + 0.07, { solid: false, uv: 0.9 });
        else k.box(f, 'pad', at - 0.07, at + 0.07, f * FH, f * FH + 2.8, a0, a1, { solid: false, uv: 0.9 });
      }
      k.overlay(f, 'pad', x0 + 0.1, x0 + 5.9, 0.1, 8.4, { uv: 0.9, tint: 0.8 });
      if (i % 2 === 0) this.prop('old_bed_frame', f, x0 + 1.2, 2.0, 0);
      this.decalWall(DECAL.scratch, f, 'x', 0.3, 1, x0 + 2 + this.r() * 2, 1.2, 1.1, 1.2);
      this.decalWall(DECAL.scratch, f, 'z', x0 + 5.8, -1, 4 + this.r() * 2, 1.0, 1.0, 1.1);
      if (i === 2) this.decalWall(DECAL.blood, f, 'z', x0 + 0.2, 1, 5, 1.2, 1.4, 1.0);
      this.scatterRoomDecals(f, x0, x0 + 6, 0, 8.5, 0.5, false);
    });
    // 束縛室
    this.prop('old_bed_frame', f, 36, 3, Math.PI / 2); this.prop('wheelchair_01', f, 40, 6.5, 2);
    this.scatterRoomDecals(f, 30, 42, 0, 8.5, 1.2);
    // 抵達用的儲藏室（3F 爬上來的洞）
    this.door('store4', { floor: f, axis: 'x', at: 11.5, a: 21, into: 1 });
    for (const [x0, x1, z0, z1] of [[19.8, 20, 16.8, 19.7], [22.4, 22.6, 16.8, 19.7], [19.8, 22.6, 19.5, 19.7], [19.8, 22.6, 16.8, 17.0]]) this.solid(f, (x0 + x1) / 2, (z0 + z1) / 2, x1 - x0 + 0.1, z1 - z0 + 0.1, 0.9);
    this.add(f, P.rubble(this.ctx.kM, 10, 3, 3.2, 0.4, 13), 21.2, 0, 18.3).children.forEach((c) => { if (Math.abs(c.position.x) < 1.1 && Math.abs(c.position.z) < 1.2) c.visible = false; });
    for (let i = 0; i < 6; i++) this.prop('wooden_crate_01', f, 15 + (i % 3) * 0.9, 18.5 + Math.floor(i / 3) * 0.45, this.r() * 0.3);
    this.prop('worn_metal_rack', f, 27.4, 15, -Math.PI / 2); this.prop('cardboard_box_01', f, 25, 13, 0.6);
    this.scatterRoomDecals(f, 14, 28, 11.5, D, 1.0, false);
    // 頂樓出入口（需要鑰匙）
    const roofDoor = this.door('roofDoor', { floor: f, axis: 'x', at: 11.5, a: 7, into: 1, locked: true, metal: true, glass: false });
    roofDoor.needsKey = true;
    const ladder = P.metalLadder(this.ctx.kM, B, 3.7); this.add(f, ladder, 3, 0, 18.75);
    this.solid(f, 3, 18.8, 0.6, 0.25, 3.0);
    this.ctx.interact.add({
      type: 'climb', pos: new THREE.Vector3(3, f * FH + 1.4, 18.6), floor: f, label: '爬上頂樓', icon: 'climb', size: 0.7, reach: 2.3,
      action: () => this.ctx.climb({ points: [[3, f * FH, 18.0], [3, f * FH + 0.4, 18.35], [3, f * FH + 2.6, 18.4], [3, 4 * FH + 0.2, 17.8], [3, 4 * FH, 16.2]], heights: [1.55, 1.5, 1.4, 1.35, 1.55], yaw: Math.PI, duration: 4.6, done: 'roof' }),
    });
    this.prop('metal_trash_can', f, 10, 19.4, Math.PI); this.prop('wooden_crate_01', f, 1, 13, 0.3);
    this.scatterRoomDecals(f, 0, 14, 11.5, D, 1.2, false);
    // 院長辦公室
    this.door('office', { floor: f, axis: 'x', at: 11.5, a: 35, into: 1 });
    for (const [ax, at, a0, a1] of [['x', D - 0.25, 28.1, 41.9], ['z', 28.25, 11.6, 19.9], ['z', 41.75, 11.6, 19.9]]) {
      if (ax === 'x') k.box(f, 'paper', a0, a1, f * FH, f * FH + CEIL, at - 0.05, at + 0.05, { solid: false, uv: 2 });
      else k.box(f, 'paper', at - 0.05, at + 0.05, f * FH, f * FH + CEIL, a0, a1, { solid: false, uv: 2 });
    }
    k.overlay(f, 'wood', 28.1, 41.9, 11.6, 19.9, { uv: 2.5 });
    this.prop('metal_office_desk', f, 35, 17.6, Math.PI);
    this.prop('SchoolChair_01', f, 35, 18.7, Math.PI);
    this.prop('wooden_bookshelf_worn', f, 29.2, 19.5, Math.PI); this.prop('wooden_bookshelf_worn', f, 30.7, 19.5, Math.PI);
    this.prop('vintage_cabinet_01', f, 40.5, 15, -Math.PI / 2);
    this.prop('vintage_telephone_wall_clock', f, 41.6, 17.5, -Math.PI / 2, { y: 1.8, collide: false });
    const ph = P.rotaryPhone(B, true); this.add(f, ph, 36.2, 0.79, 17.5, Math.PI + 0.3);
    this.anchors.phones.push({ floor: f, obj: ph, pos: new THREE.Vector3(36.2, f * FH + 0.9, 17.5) });
    this.note(f, 34.3, 0.8, 17.4, 'n7');
    const key = new THREE.Mesh(new THREE.TorusGeometry(0.02, 0.006, 6, 14), new THREE.MeshStandardMaterial({ color: 0x8a6a2a, metalness: 1, roughness: 0.4 }));
    key.add(new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.008, 0.012), key.material).translateX(0.05));
    key.rotation.x = -Math.PI / 2; this.add(f, key, 35.4, 0.795, 17.3);
    this.ctx.interact.add({ type: 'key', pos: new THREE.Vector3(35.4, f * FH + 0.8, 17.3), floor: f, label: '拿起鑰匙', icon: 'hand', size: 0.25, reach: 2.0, mesh: key, action: (it) => { it.enabled = false; key.visible = false; roofDoor.locked = false; this.ctx.onEvent('key'); } });
    this.prop('office_notepads', f, 35.8, 17.8, 0.2, { y: 0.79, collide: false });
    this.lightSpot(f, 35, 1.2, 17.2, 0xffb070, 0.0, 'off', 6);
    this.scatterRoomDecals(f, 28, 42, 11.5, D, 0.7, false);
    this.prop('security_camera_01', f, 0.3, 11.2, Math.PI / 2, { y: CEIL - 0.3, collide: false });
  }

  // ---------- 頂樓 ----------
  roof() {
    const f = 4, k = this.kit, B = this.ctx.B;
    for (const [ax, at, a0, a1] of [['x', -0.15, -0.3, W + 0.3], ['x', D + 0.15, -0.3, W + 0.3], ['z', -0.15, 0, D], ['z', W + 0.15, 0, D]])
      k.wall(f, ax, at, a0, a1, { mat: 'wallA', h: 1.1, t: 0.3 });
    // 樓梯間屋突
    k.box(f, 'wallA', 42, W, f * FH, f * FH + 2.8, 12, D, { uv: 2.5 });
    k.box(f, 'roof', 41.8, W + 0.2, f * FH + 2.8, f * FH + 2.95, 11.8, D + 0.2, { solid: false, uv: 3 });
    // 天窗口
    k.box(f, 'rustyK', HATCH[0] - 0.1, HATCH[1] + 0.1, f * FH, f * FH + 0.35, HATCH[2] - 0.1, HATCH[2], { uv: 1 });
    k.box(f, 'rustyK', HATCH[0] - 0.1, HATCH[1] + 0.1, f * FH, f * FH + 0.35, HATCH[3], HATCH[3] + 0.1, { uv: 1 });
    k.box(f, 'rustyK', HATCH[0] - 0.1, HATCH[0], f * FH, f * FH + 0.35, HATCH[2], HATCH[3], { uv: 1 });
    k.box(f, 'rustyK', HATCH[1], HATCH[1] + 0.1, f * FH, f * FH + 0.35, HATCH[2], HATCH[3], { uv: 1 });
    const tower = P.waterTower(this.ctx.kM, B); this.add(f, tower, 34, 0, 7);
    this.solid(f, 34, 7, 3, 3, 6);
    this.prop('modular_airduct_rectangular_01', f, 14, 3, 0, { y: 0.6, scale: 0.8 });
    this.prop('metal_trash_can', f, 24, 18.6, Math.PI);
    for (let i = 0; i < 18; i++) this.decalFloor(i % 3 ? DECAL.puddle : DECAL.stain, f, 2 + this.r() * 44, 1 + this.r() * 18, 1 + this.r() * 3, 1 + this.r() * 3, this.r() * 6);
    this.anchors.waters.push({ floor: f, x0: 20, x1: 30, z0: 8, z1: 14, roof: true });
    // 結局：水塔下的輪椅
    this.prop('wheelchair_01', f, 30.8, 7.4, Math.PI / 2 + 0.3);
    this.anchors.ghostSpots.push({ floor: f, pos: new THREE.Vector3(30.8, f * FH + 0.2, 6.2), trigger: (p) => p.x > 12 && p.x < 26, yaw: Math.PI / 2, final: true });
    const paper = new THREE.Mesh(new THREE.PlaneGeometry(0.21, 0.29), this.ctx.paperMat); paper.rotation.x = -Math.PI / 2;
    this.add(f, paper, 30.8, 0.62, 7.4);
    this.ctx.interact.add({ type: 'final', pos: new THREE.Vector3(30.8, f * FH + 0.65, 7.4), floor: f, label: '拿起紙條', icon: 'eye', size: 0.4, reach: 2.3, noOcclude: true });
    this.add(f, P.exitSign(B), 3, 0.6, 16.9);
  }

  build() {
    this.slabs();
    this.floor1(); this.floor2(); this.floor3(); this.floor4(); this.roof();
    const meshes = this.kit.finalize(this.ctx.kitMats, this.ctx.groups);
    this.ctx.decals.build(this.ctx.groups);
    return { meshes, anchors: this.anchors, doors: this.doors };
  }
}
