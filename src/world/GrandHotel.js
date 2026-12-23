// 金悅大飯店（口字形，1992 年平安夜火災後歇業）：和醫院完全不同的空間模型
// 平面：外框 x∈[0,48]、z∈[0,34]；中間是露天中庭 x∈[8.7,39.3]×z∈[8.7,25.3]。四翼房間深 6 m，房間外側是外牆窗、
// 走廊 2.4 m 寬、單邊房間、另一側是看得到中庭的窗。走廊繞一圈相連（每層都是一個環），用坍塌、上鍊的鐵門切成不同的繞法。
// 四座垂直動線分散在四個角落附近：
//   A 梯（西翼 z6～12）、B 梯（東翼 z22～28）、C／D 梯（西翼 z22～28：B1↔1F、6F↔頂樓）、電梯（東翼 z6～12）
//   1F→2F 是大廳裡的直跑大樓梯；5F→6F 是中庭裡的鏽鐵逃生梯
// 路線：南側正門被封 → 繞到北側，鑽過車道鐵門進中庭 → 大廳 → 大樓梯 2F 宴會樓層 → B 梯 3F → A 梯 4F → 電梯井爬 5F →
//       中庭逃生梯 6F → D 梯上頂樓（招牌下結局）
import * as THREE from 'three';
import { HotelBuilder } from './HotelBuilder.js';
import { ROOF } from './HospitalBuilder.js';
import { FH, CEIL } from './BuildKit.js';
import { DECAL } from './DecalPopulator.js';
import { SurfaceDetail } from './SurfaceDetail.js';
import * as P from './ProcProps.js';
import * as Q from './ProcProps2.js';
import { HotelExterior } from './HotelExterior.js';
import { buildTasks } from './TaskBuilder.js';
import { grandTasks } from './GrandTasks.js';
import SPOTS from './grandTaskSpots.json';

const W = 48, D = 34, G = FH - 0.13;
export const CY = { x0: 8.7, x1: 39.3, z0: 8.7, z1: 25.3 }; // 中庭（露天）
export const GRAND_FLOORS = ['B1 洗衣房・鍋爐室', '1F 大廳', '2F 金鳳廳', '3F 客房', '4F 客房', '5F 員工區', '6F 套房', 'RF 頂樓'];
// 樓梯間（6×6）：v 沿梯段方向（從走廊往外牆），u 沿走廊；P(u,v) = (ox + sx·v, oz + u)
const CELL = { A: { ox: 6, oz: 6, sx: -1 }, B: { ox: 42, oz: 22, sx: 1 }, C: { ox: 6, oz: 22, sx: -1 } };
function rng(seed) { let s = seed; return () => (s = (s * 16807) % 2147483647) / 2147483647; }
const yawOf = (v) => Math.atan2(v[0], v[1]);
const SIDE = {
  S: { ax: 'x', at: 6, into: -1, out: [0, -1], face: 'S', wallAt: -0.15 },
  N: { ax: 'x', at: 28, into: 1, out: [0, 1], face: 'N', wallAt: D + 0.15 },
  W: { ax: 'z', at: 6, into: -1, out: [-1, 0], face: 'W', wallAt: -0.15 },
  E: { ax: 'z', at: 42, into: 1, out: [1, 0], face: 'E', wallAt: W + 0.15 },
};

export class GrandHotelBuilder extends HotelBuilder {
  constructor(ctx) {
    super(ctx);
    this.floorNames = GRAND_FLOORS;
    this.taskSpots = SPOTS;
    this.taskFloors = grandTasks;
    this.customGates = true;
    this.sdW = W; this.sdD = D;
    this.sdWallZ = [6, 8.55, 25.45, 28]; this.sdWallX = [6, 8.55, 39.45, 42];
    this.extW = W; this.extD = D; this.extSite = { x0: -20, x1: 68, z0: -36, z1: 54 };
    this.inStair = (x, z) => !this.indoor(x, z) || (x < 6 && ((z > 6 && z < 12) || (z > 22 && z < 28))) || (x > 42 && z > 22 && z < 28) || (x > 45.3 && z > 6 && z < 12);
    // 外牆皮：外側四面＋中庭四面（法線朝外）
    const V = (x, z) => new THREE.Vector3(x, 0, z);
    this.extFaces = {
      S: { fixed: 'z', at: -0.3, n: V(0, -1), u0: -0.3, u1: W + 0.3 },
      N: { fixed: 'z', at: D + 0.3, n: V(0, 1), u0: -0.3, u1: W + 0.3 },
      W: { fixed: 'x', at: -0.3, n: V(-1, 0), u0: -0.3, u1: D + 0.3 },
      E: { fixed: 'x', at: W + 0.3, n: V(1, 0), u0: -0.3, u1: D + 0.3 },
      CS: { fixed: 'z', at: CY.z0, n: V(0, 1), u0: CY.x0, u1: CY.x1 },
      CN: { fixed: 'z', at: CY.z1, n: V(0, -1), u0: CY.x0, u1: CY.x1 },
      CW: { fixed: 'x', at: CY.x0, n: V(1, 0), u0: CY.z0, u1: CY.z1 },
      CE: { fixed: 'x', at: CY.x1, n: V(-1, 0), u0: CY.z0, u1: CY.z1 },
    };
    this.ext = { ...this.ext, noRoofGarden: true, frontProps: null };
    this.anchors.spawn = [24, G, -27, Math.PI];
    // 中庭泳池比 1F 地面低 1.5 m：池底還是算 1F（不然會被當成 B1、整棟樓藏起來）
    this.anchors.floorAt = (p) => (p.x > 16 && p.x < 32 && p.z > 13 && p.z < 21 && p.y > FH - 2 && p.y < FH) ? 1 : undefined;
    this.anchors.hotel = { rooms: this.rooms, ballroom: [20, 31], elevator: [43.6, 9] }; // 飯店專屬靈異事件用（HotelHaunts）
    // 在建築裡（不是中庭、不是車道隧道、不是逃生梯）：給 main 判斷室內外
    this.anchors.inside = (x, z, f) => this.indoor(x, z) && !(f === 1 && x > 21 && x < 27 && z > 25.3);
  }
  indoor(x, z) { return x > -0.3 && x < W + 0.3 && z > -0.3 && z < D + 0.3 && !(x > CY.x0 && x < CY.x1 && z > CY.z0 && z < CY.z1); }

  // ======================= 房間座標系 =======================
  /** 單邊房間的局部座標：l 沿走廊（flip 從另一端量）、d 從走廊牆（0）往外牆（6） */
  frame(side, a0, a1, flip = false) {
    const s = SIDE[side], len = a1 - a0;
    const along = (l) => (flip ? a1 - l : a0 + l);
    const L = side === 'S' ? (l, d) => [along(l), 6 - d] : side === 'N' ? (l, d) => [along(l), 28 + d]
      : side === 'W' ? (l, d) => [6 - d, along(l)] : (l, d) => [42 + d, along(l)];
    const dl = s.ax === 'x' ? [flip ? -1 : 1, 0] : [0, flip ? -1 : 1];
    return { side, a0, a1, len, flip, L, yL: yawOf(dl), yNL: yawOf([-dl[0], -dl[1]]), yOut: yawOf(s.out), yIn: yawOf([-s.out[0], -s.out[1]]), alongX: s.ax === 'x' };
  }
  bxL(f, F, mat, l0, l1, y0, y1, d0, d1, o) { const [xa, za] = F.L(l0, d0), [xb, zb] = F.L(l1, d1); this.bx(f, mat, xa, xb, y0, y1, za, zb, o); }
  propL(name, f, F, l, d, rot, o) { const [x, z] = F.L(l, d); return this.prop(name, f, x, z, rot, o); }
  rect(F) { const [xa, za] = F.L(0, 0), [xb, zb] = F.L(F.len, 6); return [Math.min(xa, xb), Math.max(xa, xb), Math.min(za, zb), Math.max(za, zb)]; }

  // ======================= 外殼：外牆、中庭牆、走廊牆、隔間、門 =======================
  /**
   * c.S/N/W/E：房間 [{ a0, a1, door, dw, key, locked, metal, glass, open:[a,w,h] 拱門, link:{ a, key, locked } 與下一間的連通門, merge 不做隔間 }]
   * c.skip：不要的走廊牆段 [[ax, at, a0, a1]]；c.walls：額外的牆 [[ax, at, a0, a1, openings, mat]]
   * c.out：外牆窗 { S:[...] }（預設每間房置中）；c.court：中庭牆窗 { CS:[...] }
   */
  ring(f, c) {
    const k = this.kit, wall = c.wall || 'hJacq', lower = c.lower === undefined ? 'hWain' : c.lower;
    const ops = { S: [], N: [], W: [], E: [] }, outWin = { S: [], N: [], W: [], E: [] };
    this.corrRooms = this.corrRooms || {}; this.corrRooms[f] = c;
    for (const side of ['S', 'N', 'W', 'E']) {
      const list = c[side] || [], sd = SIDE[side];
      list.forEach((rm, i) => {
        if (rm.open) ops[side].push({ a: rm.open[0], w: rm.open[1], h: rm.open[2] ?? 2.6 });
        else if (rm.door != null) {
          ops[side].push({ a: rm.door, w: rm.dw ?? 1, h: 2.1 });
          if (!rm.noDoor) {
            const d = this.door(rm.key || `r${f}${side}${i}`, { floor: f, axis: sd.ax, at: sd.at, a: rm.door, w: rm.dw ?? 1, into: sd.into, locked: !!rm.locked, metal: !!rm.metal, glass: rm.glass ?? false });
            rm.doorObj = d;
          }
        }
        // 外牆窗
        if (rm.win !== undefined) outWin[side].push(...rm.win);
        else if (!rm.kind?.startsWith('stair') && rm.kind !== 'elev') {
          const len = rm.a1 - rm.a0, n = Math.max(1, Math.round(len / 6));
          for (let j = 0; j < n; j++) outWin[side].push(rm.a0 + (j + 0.5) * len / n);
        }
        // 隔間（與下一間）
        const nx = list[i + 1];
        if (nx && !rm.merge && Math.abs(nx.a0 - rm.a1) < 0.01) {
          const at = rm.a1, lk = rm.link;
          const op = lk ? [{ a: lk.a, w: lk.w ?? 0.9, h: lk.h ?? 2.1 }] : [];
          const mat = rm.pmat || wall;
          if (sd.ax === 'x') k.wall(f, 'z', at, side === 'S' ? 0 : 28, side === 'S' ? 6 : D, { mat, lower, openings: op });
          else k.wall(f, 'x', at, side === 'W' ? 0 : 42, side === 'W' ? 6 : W, { mat, lower, openings: op });
          if (lk && !lk.open) { const d = this.door(lk.key || `l${f}${side}${i}`, { floor: f, axis: sd.ax === 'x' ? 'z' : 'x', at, a: lk.a, w: lk.w ?? 0.9, into: lk.into ?? 1, locked: !!lk.locked, glass: false }); lk.obj = d; }
        }
      });
    }
    // 走廊牆（含跳過的段落）
    const skip = c.skip || [];
    const seg = (ax, at, a0, a1, op) => {
      let parts = [[a0, a1]];
      for (const [sx, sat, s0, s1] of skip) if (sx === ax && Math.abs(sat - at) < 0.01) parts = parts.flatMap(([p0, p1]) => (s1 <= p0 || s0 >= p1 ? [[p0, p1]] : [[p0, s0], [s1, p1]].filter(([q0, q1]) => q1 - q0 > 0.05)));
      const dir = ax === 'x' ? (at < 17 ? 1 : -1) : (at < 24 ? 1 : -1);
      for (const [p0, p1] of parts) {
        const here = op.filter((o) => o.a > p0 && o.a < p1); k.wall(f, ax, at, p0, p1, { mat: wall, lower, openings: here });
        const lim = ax === 'x' ? [6.1, 41.9] : [6.1, 27.9], q0 = Math.max(p0, lim[0]), q1 = Math.min(p1, lim[1]); if (q1 > q0) this.mould(f, ax, at + dir * 0.1, dir, q0, q1, here);
      }
    };
    seg('x', 6, 0, W, ops.S); seg('x', 28, 0, W, ops.N); seg('z', 6, 6, 28, ops.W); seg('z', 42, 6, 28, ops.E);
    for (const [ax, at, a0, a1, op = [], mat] of c.walls || []) {
      k.wall(f, ax, at, a0, a1, { mat: mat || wall, lower, openings: op });
      for (const o of op) if (o.door) { const d = this.door(o.door, { floor: f, axis: ax, at, a: o.a, w: o.w, into: o.into ?? 1, locked: !!o.locked, metal: !!o.metal, glass: o.glass ?? false }); o.obj = d; }
    }
    // 外牆＋中庭牆
    const out = c.out || {}, court = c.court || {};
    for (const side of ['S', 'N', 'W', 'E']) this.outerWall(f, side, out[side] ?? outWin[side], { mat: c.extMat || wall, lower, boardSome: c.boardSome });
    const dz = [11.4, 15.0, 18.6, 22.2], dx = [11.2, 14.8, 18.4, 22.0, 25.6, 29.2, 32.8, 36.6];
    for (const [face, def] of [['CS', dx], ['CN', dx], ['CW', dz], ['CE', dz]]) this.courtWall(f, face, court[face] ?? def, { mat: c.courtMat || wall, lower: c.courtLower ?? lower });
  }

  /** 外牆（厚 0.3、到上一層樓板）；窗戶記錄給外觀模組 */
  outerWall(f, side, list, o = {}) {
    const sd = SIDE[side], k = this.kit, ax = sd.ax, at = sd.wallAt;
    const [a0, a1] = ax === 'x' ? [-0.3, W + 0.3] : [0, D];
    const wins = list.map((x) => (typeof x === 'object' ? x : { a: x, w: 1.6, sill: 0.9, h: 2.3 }));
    k.wall(f, ax, at, a0, a1, { mat: o.mat || 'hJacq', lower: o.lower, h: FH, t: 0.3, openings: wins.map((w) => ({ a: w.a, w: w.w ?? 1.6, sill: w.sill ?? 0.9, h: (w.sill ?? 0.9) + (w.h ?? 2.3) })) });
    for (const w of wins) this.recWin(f, side, ax, at, sd.out, w, o);
  }
  courtWall(f, face, list, o = {}) {
    const k = this.kit, fi = this.extFaces[face], ax = fi.fixed, at = fi.at - fi.n.x * 0.15 - fi.n.z * 0.15;
    const [a0, a1] = ax === 'z' ? [8.4, 39.6] : [8.7, 25.3];
    const wins = list.map((x) => (typeof x === 'object' ? x : { a: x, w: 1.6, sill: 0.9, h: 2.3 }));
    k.wall(f, ax === 'z' ? 'x' : 'z', at, a0, a1, { mat: o.mat || 'hJacq', lower: o.lower, h: FH, t: 0.3, openings: wins.map((w) => ({ a: w.a, w: w.w ?? 1.6, sill: w.sill ?? 0.9, h: (w.sill ?? 0.9) + (w.h ?? 2.3) })) });
    const s = fi.n.x + fi.n.z, inner = at - s * 0.15, ax2 = ax === 'z' ? 'x' : 'z';
    if (f <= 6) {
      this.mould(f, ax2, inner, -s, a0, a1, wins.map((w) => ({ a: w.a, w: w.w ?? 1.6, sill: w.sill ?? 0.9, h: (w.sill ?? 0.9) + (w.h ?? 2.3) })));
      const rc = rng(f * 211 + face.charCodeAt(1)), rot = ax2 === 'x' ? (s > 0 ? Math.PI : 0) : (s > 0 ? -Math.PI / 2 : Math.PI / 2); // 走廊窗邊剩下的絨布窗簾
      if (f >= 2 && f !== 5) for (const w of wins) { if (w.w || w.door || w.balcony || w.noFrame) continue; for (const e of [-1, 1]) if (rc() < 0.4) { const a = w.a + e * 1.0, p = inner - s * 0.1; this.drape(f, ax2 === 'x' ? a : p, ax2 === 'x' ? p : a, rot, 0.6, 2.75, f + a); } }
    }
    for (const w of wins) this.recWin(f, face, ax2, at, [fi.n.x, fi.n.z], w, o);
  }
  recWin(f, face, axis, at, n, w, o) {
    const rec = { f, face, a: w.a, w: w.w ?? 1.6, sill: w.sill ?? 0.9, h: w.h ?? 2.3, noFrame: !!(w.noFrame || w.door), balcony: !!w.balcony, axis, at, n };
    (this.extOpen = this.extOpen || []).push(rec);
    if (w.noFrame || w.balcony || w.door) return;
    const g = new THREE.Group(), fr = this.ctx.B.steel, y0 = rec.sill, ww = rec.w, hh = rec.h;
    const bar = (bw, bh, x, y) => { const m = new THREE.Mesh(new THREE.BoxGeometry(bw, bh, 0.04), fr); m.position.set(x, y, 0); g.add(m); };
    bar(ww, 0.05, 0, y0 + 0.02); bar(ww, 0.05, 0, y0 + hh - 0.02); bar(0.05, hh, -ww / 2 + 0.02, y0 + hh / 2); bar(0.05, hh, ww / 2 - 0.02, y0 + hh / 2); bar(0.04, hh, 0, y0 + hh / 2); bar(ww, 0.04, 0, y0 + hh * 0.62);
    if (this.r() < 0.6) { const gl = new THREE.Mesh(new THREE.PlaneGeometry(ww / 2 - 0.06, hh * 0.6 - 0.06), this.ctx.B.glass); gl.position.set(-ww / 4, y0 + hh * 0.31, 0); g.add(gl); }
    if (o.boardSome && this.r() < o.boardSome) for (let i = 0; i < 5; i++) { const pl = P.plank(this.ctx.kM, ww + 0.25 + this.r() * 0.2); pl.rotation.z = (this.r() - 0.5) * 0.25; pl.position.set(0, y0 + 0.2 + i * 0.4, -0.18); g.add(pl); }
    const rot = axis === 'x' ? (n[1] > 0 ? Math.PI : 0) : (n[0] > 0 ? -Math.PI / 2 : Math.PI / 2);
    if (axis === 'x') this.add(f, g, w.a, 0, at, rot, false); else this.add(f, g, at, 0, w.a, rot, false);
    if (y0 > 0.3) this.moonShaft(f, axis === 'x' ? w.a : at - n[0] * 0.3, axis === 'x' ? at - n[1] * 0.3 : w.a, axis === 'x' ? -n[1] : -n[0], 1.3);
  }

  // ======================= 樓梯 =======================
  /** 折返樓梯 f → f+1（6×6 樓梯間），mode：open／blocked */
  stair(f, id, mode = 'open', dress = {}) {
    const c = CELL[id], w = this.ctx.world, y0 = f * FH, half = FH / 2, steps = 12, run = 3.5 / steps, rise = half / steps;
    const X = (v) => c.ox + c.sx * v, Z = (u) => c.oz + u;
    const bb = (mat, u0, u1, ya, yb, v0, v1, o) => this.kit.box(f, mat, Math.min(X(v0), X(v1)), Math.max(X(v0), X(v1)), ya, yb, Z(u0), Z(u1), o);
    const so = { solid: false, ray: true, uv: 1.2, grime: false, tint: 0.7 };
    for (let i = 0; i < steps; i++) {
      const va = 0.5 + i * run, ta = y0 + rise * (i + 1);
      bb('stair', 0.1, 2.9, Math.max(y0, ta - rise - 0.26), ta, va, va + run, so);
      bb('rustyK', 0.1, 2.9, ta - 0.015, ta + 0.004, va - 0.005, va + 0.035, { solid: false, grime: false, uv: 1 });
      const vb = 4 - (i + 1) * run, tb = y0 + half + rise * (i + 1);
      bb('stair', 3.1, 5.9, tb - rise - 0.26, tb, vb, vb + run, so);
      bb('rustyK', 3.1, 5.9, tb - 0.015, tb + 0.004, vb + run - 0.035, vb + run + 0.005, { solid: false, grime: false, uv: 1 });
    }
    const xs = [X(0.5), X(4)].sort((a, b) => a - b);
    w.addRamp(xs[0], xs[1], Z(0.1), Z(2.9), 'x', X(0.5), y0, X(4), y0 + half);
    w.addRamp(xs[0], xs[1], Z(3.1), Z(5.9), 'x', X(4), y0 + half, X(0.5), y0 + FH);
    bb('stair', 0, 6, y0 + half - 0.28, y0 + half, 4, 6, { solid: false, ray: true, uv: 2, grime: false, tint: 0.7 });
    const ls = [X(4), X(6)].sort((a, b) => a - b); w.addFlat(ls[0], ls[1], Z(0), Z(6), y0 + half);
    bb('wallC', 2.9, 3.1, y0, y0 + FH, 0.5, 4, { uv: 2.4 });
    // 扶手
    const rail = this.ctx.M.rusty, g = this.ctx.groups[f];
    const railTo = (ua, va, ya, ub, vb, yb) => {
      const a = new THREE.Vector3(X(va), ya, Z(ua)), b = new THREE.Vector3(X(vb), yb, Z(ub));
      const m = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, a.distanceTo(b), 8), rail);
      m.position.copy(a).add(b).multiplyScalar(0.5); m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize()); m.castShadow = true; g.add(m);
    };
    railTo(2.82, 0.5, y0 + 0.95, 2.82, 4, y0 + half + 0.95); railTo(3.18, 4, y0 + half + 0.95, 3.18, 0.5, y0 + FH + 0.95);
    railTo(0.12, 0.5, y0 + 0.95, 0.12, 4, y0 + half + 0.95); railTo(5.88, 4, y0 + half + 0.95, 5.88, 0.5, y0 + FH + 0.95);
    for (let i = 0; i <= 6; i++) { const t = i / 6; railTo(2.82, 0.5 + t * 3.5, y0 + t * half, 2.82, 0.5 + t * 3.5, y0 + t * half + 0.95); }
    if (f <= 6 && mode === 'open') this.anchors.stairs.push({ floor: f, side: id, bottom: new THREE.Vector3(X(0.3), y0, Z(1.5)), top: new THREE.Vector3(X(5), y0 + half, Z(1.5)) });
    // 平台壁燈、樓層大字、牆面髒污
    const r = rng(f * 13 + id.charCodeAt(0)), yw = yawOf([-c.sx, 0]);
    const lx = X(5.85), lz = Z(3), ly = half + 2.15;
    this.prop('industrial_wall_lamp', f, lx, lz, yw, { y: ly, collide: false, cull: false });
    if (dress.lamp === 'flicker') this.lightSpot(f, X(5.5), ly - 0.15, lz, 0xffd2a0, 2.0, 'flicker', 7);
    if (dress.lamp === 'on') this.lightSpot(f, X(5.5), ly - 0.15, lz, 0xffc890, 1.0, 'on', 6);
    const names = ['B1', '1F', '2F', '3F', '4F', '5F', '6F', 'RF'];
    this.wallText(f, '↑ ' + names[f + 1], X(5.84), half + 1.35, Z(4.4), yw, 0.55);
    const wn = c.sx > 0 ? 'x-' : 'x+', wv = X(5.99);
    this.ctx.decals.add(DECAL.leak, f, new THREE.Vector3(wv, y0 + half + 1.6, Z(1.2)), wn, 1.3, 2.2);
    this.ctx.decals.add(DECAL.mold, f, new THREE.Vector3(wv, y0 + half + 2.3, Z(4.8)), wn, 1.4, 1.0, r() * 6);
    if (dress.hand) this.ctx.decals.add(DECAL.hand, f, new THREE.Vector3(wv, y0 + half + 1.2, Z(4.6)), wn, 0.8, 0.8, 0.3);
    this.ctx.decals.add(r() < 0.5 ? DECAL.puddle : DECAL.stain, f, new THREE.Vector3(X(5), y0 + half, Z(3 + (r() - 0.5) * 2)), 'y+', 1.2, 1.6, r() * 6);
    this.add(f, Q.papers(this.ctx.B, 7, 1.4, 4.5, f * 17 + 3), X(5), half + 0.002, Z(3));
    if (dress.junk === 'cart') this.bellCart(f, X(5.0), Z(1.2), 0.3, f, { y: half });
    if (dress.junk === 'bags') for (let i = 0; i < 4; i++) this.prop('trashbag', f, X(4.3 + r() * 1.4), Z(3.4 + r() * 2.2), r() * 6, { y: half, collide: false });
    if (dress.junk === 'chairs') for (let i = 0; i < 3; i++) this.prop('hotel_banquet_chair', f, X(4.6 + r()), Z(1 + r() * 4), r() * 6, { y: half + 0.22, tilt: [1.45, 0], collide: false });
    this.add(f, P.hangingWires(this.ctx.B, 2, 0.9, f * 5 + 1), X(5), CEIL + half - 0.05 + 0.3, Z(3));
    if (mode === 'blocked') {
      this.add(f, P.rubble(this.ctx.kM, 26, 3.2, 3.0, 1.9, 77 + f), X(1.9), 0, Z(1.5));
      this.add(f, P.rubble(this.ctx.kM, 12, 1.8, 2.8, 1.1, 91 + f), X(5), half, Z(1.6));
      const sx = [X(0.4), X(3.4)].sort((a, b) => a - b);
      this.solid(f, (sx[0] + sx[1]) / 2, Z(1.5), sx[1] - sx[0], 2.9, 2.8);
      this.add(f, P.hangingWires(this.ctx.B, 4, 1.4, 55 + f), X(1), CEIL, Z(1.5));
    }
  }
  stairHole(id) { const c = CELL[id], xs = [c.ox + c.sx * 0.5, c.ox + c.sx * 6].sort((a, b) => a - b); return [xs[0], xs[1], c.oz, c.oz + 6]; }
  /** 樓梯最上層：梯井洞口的護欄 */
  stairTop(f, id) {
    const c = CELL[id], X = (v) => c.ox + c.sx * v, Z = (u) => c.oz + u;
    const bb = (mat, u0, u1, ya, yb, v0, v1, o) => this.kb(f, mat, Math.min(X(v0), X(v1)), Math.max(X(v0), X(v1)), ya, yb, Z(u0), Z(u1), o);
    bb('wallC', 2.9, 3.1, 0, 1.05, 0.5, 6, { uv: 2.4 });
    bb('rustyK', 0, 2.95, 0.95, 1.05, 0.45, 0.55, { uv: 1 });
    for (let u = 0.15; u < 2.9; u += 0.5) bb('rustyK', u - 0.02, u + 0.02, 0, 0.95, 0.48, 0.52, { solid: false, uv: 1 });
  }
  /** 樓梯間的牆、往走廊的開口與樓層牌 */
  stairHall(f, id, o = {}) {
    const c = CELL[id], X = (v) => c.ox + c.sx * v;
    this.kit.overlay(f, 'floorConc', Math.min(X(0.05), X(0.5)), Math.max(X(0.05), X(0.5)), c.oz + 0.1, c.oz + 5.9);
    this.exitSign(f, X(0.12), 2.45, c.oz + 0.6, yawOf([-c.sx, 0]) + Math.PI);
    const names = ['B1', '1F', '2F', '3F', '4F', '5F', '6F', 'RF'];
    this.wallText(f, names[f], X(0.3), 2.7, c.oz + 0.12, 0, 0.42);
  }

  // ======================= 客房、套房 =======================
  /** 6×6 標準客房（門口旁浴室、靠側牆的雙人床、梳妝台＋鏡子、電視櫃、衣櫃、窗邊沙發） */
  guest(f, F, seed = 1, o = {}) {
    const r = rng(seed * 31 + f * 7), B = this.ctx.B, X = this.X, lo = o.lo ?? 0, len = o.len ?? F.len;
    const L = (l, d) => F.L(lo + l, d), wm = o.wall || 'hJacq';
    const bl = (mat, l0, l1, y0, y1, d0, d1, oo) => this.bxL(f, F, mat, lo + l0, lo + l1, y0, y1, d0, d1, oo);
    const pl = (name, l, d, rot, oo) => this.propL(name, f, F, lo + l, d, rot, oo);
    if (o.floor) { const [x0, x1, z0, z1] = this.rect(F); this.kit.overlay(f, o.floor, x0 + 0.08, x1 - 0.08, z0 + 0.08, z1 - 0.08, { uv: 2.2 }); }
    // ---- 浴室 l 0～2.2、d 0～2.4（門在 l=2.2 那面牆，朝房內） ----
    bl(wm, 0.02, 2.32, 0, CEIL, 2.4, 2.52);
    bl(wm, 2.2, 2.32, 0, CEIL, 0.05, 1.12); bl(wm, 2.2, 2.32, 0, CEIL, 1.98, 2.52); bl(wm, 2.2, 2.32, 2.1, CEIL, 1.12, 1.98, { solid: false });
    bl('hMosaic', 0.05, 2.18, 0.002, 0.012, 0.05, 2.38, { solid: false, uv: 1 });
    bl('hMosaic', 0.02, 0.06, 0, 1.5, 0.05, 2.38, { solid: false, uv: 1 });
    const [tubX, tubZ] = L(1.02, 0.47), tubRot = F.alongX ? 0 : Math.PI / 2; this.tub(f, tubX, tubZ, tubRot);
    { const [x, z] = L(0.42, 1.55); this.put(f, Q.toilet(X), x, z, F.yL, [0.42, 0.62, 0.8]); this.spots.push({ f, x, z, kind: 'toilet' }); }
    { const [x, z] = L(1.5, 2.33); this.sinkAt(f, x, z, F.yIn, !o.noMirror, r); }
    if (r() < 0.5) { const [x, z] = L(1.1, 1.4); this.decalFloor(DECAL.puddle, f, x, z, 1.0, 0.9, r() * 6); }
    // ---- 床（床頭靠 l=len 的牆） ----
    const [bedX, bedZ] = L(len - 1.27, 3.9), bedRot = F.yNL + (o.chaos ? (r() - 0.5) * 0.35 : 0);
    this.prop('GothicBed_01', f, bedX, bedZ, bedRot);
    for (const s of [-1, 1]) {
      const d = 3.9 + s * 1.12;
      pl('ClassicNightstand_01', len - 0.4, d, F.yNL);
      if (s < 0 && !o.noPhone) { const [x, z] = L(len - 0.4, d); const ph = P.rotaryPhone(B, true); this.add(f, ph, x, 0.7, z, F.yNL + 0.3); this.anchors.phones.push({ floor: f, obj: ph, pos: new THREE.Vector3(x, f * FH + 0.8, z) }); }
      if (s > 0 && r() < 0.6) pl('ceramic_vase_02', len - 0.4, d, r() * 6, { y: 0.7, scale: 0.8, collide: false });
      { const [x, z] = L(len - 0.13, d); this.sconce(f, x, z, F.yNL, 1.6, o.lit && s > 0 ? o.lit : false); }
    }
    pl(o.painting || (r() < 0.5 ? 'fancy_picture_frame_01' : 'hanging_picture_frame_03'), len - 0.12, 3.9, F.yNL, { y: 1.75, scale: 1.4, collide: false });
    // ---- 梳妝台＋鏡子（l=0 牆） ----
    pl('chinese_console_table', 0.3, 3.3, F.yL); if (r() < 0.8) pl('chinese_stool', 0.62, 3.3, F.yL + (r() - 0.5) * 0.4, { collide: false });
    const [mx, mz] = L(0.13, 3.3), mir = { x: mx, y: 1.95, z: mz, rot: F.yL };
    if (!o.noMirror) this.prop('ornate_mirror_01', f, mx, mz, F.yL, { y: 1.95, scale: 1.5, collide: false });
    if (r() < 0.6) pl(r() < 0.5 ? 'mantel_clock_01' : 'tea_set_01', 0.3, 3.3 + (r() < 0.5 ? -0.5 : 0.5), F.yL, { y: 0.79, scale: 0.6, collide: false });
    if (!o.noTV) {
      pl('chinese_commode', 0.36, 4.98, F.yL);
      const tv = pl('Television_01', 0.4, 4.98, F.yL + (r() - 0.5) * 0.2, { y: 0.704, scale: 0.85, collide: false });
      if (o.tvAnchor && tv) { const [x, z] = L(0.4, 4.98); this.anchors.tvs.push({ floor: f, obj: tv, pos: new THREE.Vector3(x, f * FH + 0.9, z), yaw: F.yL, scale: 0.85 }); }
    }
    // ---- 衣櫃（l=len 牆、靠走廊）、窗邊沙發 ----
    pl('chinese_cabinet', len - 0.36, 0.75, F.yNL);
    if (r() < 0.75) pl('chinese_armchair', 2.9, 5.25, F.yIn + (o.chaos ? 1.2 : 0.5), o.chaos && r() < 0.5 ? { tilt: [1.4, 0], y: 0.25, collide: false } : {});
    pl('side_table_tall_01', 2.0, 5.55, 0);
    if (r() < 0.6) pl('vintage_oil_lamp', 2.0, 5.55, r() * 6, { y: 0.76, scale: 0.6, collide: false });
    { const wl = len / 2; for (const s of [-1, 1]) if (s < 0 || r() < 0.7) { const [x, z] = L(wl + s * 1.15, 5.76); this.drape(f, x, z, F.yIn, 0.8, 2.55, seed + s); } }
    if (r() < 0.7) pl('vintage_suitcase', 3.1, 2.7, F.yL + (r() - 0.5) * 0.4, { scale: 0.6, collide: false, ...(r() < 0.4 ? { tilt: [0, 1.5], y: 0.07 } : {}) });
    if (o.chaos) {
      for (let i = 0; i < 2; i++) pl('hotel_banquet_chair', 1.6 + r() * 1.5, 3 + r() * 2, r() * 6, { tilt: [1.45, 0], y: 0.22, collide: false });
      const [x, z] = L(2.4, 4.3); this.add(f, Q.mattress(X, seed), x, 0.02, z, F.yL + 0.4);
    }
    if (o.burnt) this.burn(f, F, lo, len, seed);
    { const [x, z] = L(2.6, 3.5); this.add(f, Q.papers(B, 5 + Math.floor(r() * 5), 2.6, 2.6, seed * 7 + f), x, 0, z); }
    const [x0, x1, z0, z1] = this.rect(F); this.scatterRoomDecals(f, x0, x1, z0, z1, 0.6, false);
    const rec = { id: o.id, side: F.side, x0, x1, z0, z1, bed: { x: bedX, z: bedZ, rot: bedRot }, mirror: mir, noMirror: !!o.noMirror, tub: { x: tubX, z: tubZ, rot: tubRot }, F, lo, len };
    (this.rooms[f] = this.rooms[f] || []).push(rec);
    return rec;
  }
  burn(f, F, lo, len, seed) {
    const r = rng(seed * 3 + 1);
    for (let i = 0; i < 6; i++) { const [x, z] = F.L(lo + 0.6 + r() * (len - 1.2), 0.6 + r() * 4.8); this.decalFloor(DECAL.soot, f, x, z, 1.4 + r() * 1.5, 1.4 + r() * 1.5, r() * 6); }
    const [x, z] = F.L(lo + len / 2, 4.2); this.add(f, P.rubble(this.ctx.kM, 12, 2.0, 2.0, 0.6, seed), x, 0, z);
    for (let i = 0; i < 6; i++) { const [xx, zz] = F.L(lo + 0.5 + r() * (len - 1), 0.5 + r() * 5); this.ctx.decals.add(DECAL.soot, f, new THREE.Vector3(xx, f * FH + CEIL - 0.02, zz), 'y-', 2.2, 2.2, r() * 6); }
  }
  /** 12 m 套房：客廳（l 0～6）＋臥室（l 6.1～12，含浴室） */
  suite(f, F, seed = 1, o = {}) {
    const r = rng(seed * 17 + f), B = this.ctx.B;
    const pl = (name, l, d, rot, oo) => this.propL(name, f, F, l, d, rot, oo);
    if (o.floor) { const [x0, x1, z0, z1] = this.rect(F); this.kit.overlay(f, o.floor, x0 + 0.08, x1 - 0.08, z0 + 0.08, z1 - 0.08, { uv: 2.2 }); }
    // 隔間牆（往臥室的門洞靠窗）
    this.bxL(f, F, o.wall || 'hJacq', 6.0, 6.12, 0, CEIL, 0.05, 4.4); this.bxL(f, F, o.wall || 'hJacq', 6.0, 6.12, 0, CEIL, 5.5, 5.95); this.bxL(f, F, o.wall || 'hJacq', 6.0, 6.12, 2.15, CEIL, 4.4, 5.5, { solid: false });
    // 客廳
    pl('sofa_03', 0.72, 3.2, F.yL); pl('chinese_tea_table', 1.95, 3.2, F.yL + 0.1);
    pl('chinese_armchair', 3.3, 2.0, F.yNL - 0.5); pl(r() < 0.5 ? 'Rockingchair_01' : 'chinese_armchair', 3.3, 4.4, F.yNL + 0.5);
    pl('vintage_grandfather_clock_01', 0.4, 5.6, F.yL);
    pl('chinese_console_table', 4.6, 5.62, F.yIn); pl('antique_ceramic_vase_01', 4.6, 5.62, 0.4, { y: 0.79, collide: false });
    pl('chinese_screen_panels', 0.95, 0.62, F.yL + 0.7);
    pl('fancy_picture_frame_02', 0.13, 3.2, F.yL, { y: 1.9, scale: 2.0, collide: false });
    if (r() < 0.7) pl('tea_set_01', 1.95, 3.2, r() * 6, { y: 0.573, scale: 0.7, collide: false });
    { const [x, z] = F.L(2.0, 3.2); this.chandelier(f, x, z, 1, 1.2, o.lit || false); }
    { const [x, z] = F.L(3.0, 5.76); this.drape(f, x - (F.alongX ? 1.15 : 0), z - (F.alongX ? 0 : 1.15), F.yIn, 0.8, 2.55, seed); }
    const rec = this.guest(f, F, seed + 5, { ...o, lo: 6.12, len: F.len - 6.12, noTV: true, floor: null });
    { const [x, z] = F.L(3.0, 3.0); this.add(f, Q.papers(B, 8, 3, 3, seed * 3 + f), x, 0, z); }
    return rec;
  }

  // ======================= 公共廁所（東翼 z18～22，每層不同） =======================
  restroom(f, v = f) {
    const r = rng(f * 71 + 5), x0 = 42.1, x1 = 47.95, z0 = 18.1, z1 = 21.9;
    const fm = v === 5 ? 'floorBath' : 'hMosaic', wmat = v === 5 ? 'tile' : 'hMarble';
    this.kit.overlay(f, fm, x0, x1, z0, z1, { uv: 1.2 });
    this.clad(f, wmat, 'x', z0 - 0.02, x0, x1, 2.2); this.clad(f, wmat, 'x', z1 + 0.02, x0, x1, 2.2); this.clad(f, wmat, 'z', x1 + 0.02, z0, z1, 2.2);
    if (v === 1 || v === 3) { // 一排隔間靠北牆、洗手台靠南牆
      for (let i = 0; i < 4; i++) this.stall(f, 43.6 + i * 1.04, 21.25, Math.PI, i === 2 ? 0 : 0.25 + r() * 1.1);
      for (let i = 0; i < 3; i++) this.sinkAt(f, 44.2 + i * 1.3, 18.12, 0, true, r);
      this.prop('ceramic_vase_02', f, 47.5, 18.5, 0.4);
    } else if (v === 2) { // 宴會樓層化妝室：補妝鏡＋椅子、三間隔間
      for (let i = 0; i < 3; i++) this.stall(f, 47.3, 18.75 + i * 1.04, -Math.PI / 2, i === 0 ? 1.5 : 0.2 + r());
      for (let i = 0; i < 2; i++) this.sinkAt(f, 43.6 + i * 1.3, 21.88, Math.PI, i !== 1, r);
      this.prop('chinese_armchair', f, 43.0, 18.8, 0.6); this.prop('ornate_mirror_01', f, 42.35, 19.4, Math.PI / 2, { y: 1.7, scale: 1.3, collide: false });
    } else if (v === 4) { // 小便斗＋兩間
      for (let i = 0; i < 3; i++) this.urinal(f, 47.7, 18.9 + i * 0.95);
      for (let i = 0; i < 2; i++) this.stall(f, 44.0 + i * 1.04, 21.25, Math.PI, 0.4 + r());
      this.sinkAt(f, 44.4, 18.12, 0, true, r); this.prop('WetFloorSign_01', f, 45.6, 20.0, 0.7);
    } else if (v === 5) { // 員工淋浴間
      for (let i = 0; i < 2; i++) this.stall(f, 43.6 + i * 1.04, 21.25, Math.PI, 0.3 + r());
      this.put(f, Q.lockers(this.X, this.ctx.B, 4, 9), 46.4, 18.35, 0, [1.6, 0.45, 1.9]);
      this.prop('plastic_broom', f, 47.6, 21.2, -Math.PI / 2, { collide: false });
    } else { // 6F：燻黑、門被拆掉、浴缸
      for (let i = 0; i < 2; i++) this.stall(f, 47.3, 18.75 + i * 1.04, -Math.PI / 2, 1.6);
      this.tub(f, 44.2, 21.4, 0);
      for (let i = 0; i < 5; i++) this.decalWall(DECAL.soot, f, 'x', 21.9, -1, 43 + r() * 4, 2.0, 2.0, 1.8, r() * 6);
    }
    this.decalFloor(DECAL.puddle, f, 44 + r() * 2, 19.5 + r(), 1.4, 1.6, r());
    this.scatterRoomDecals(f, 42, W, 18, 22, 1.2, false);
  }
  linen(f, seed = 1) { // 西翼 z18～22 布草間
    const r = rng(seed + f * 5);
    for (let z = 18.7; z < 21.6; z += 1.0) this.prop('painted_wooden_shelves', f, 0.45, z, Math.PI / 2);
    for (let i = 0; i < 2; i++) this.put(f, Q.linenCart(this.X, this.ctx.B, seed + i), 2.6 + i * 1.3, 19.4 + r() * 1.4, r() * 0.6, [0.65, 0.95, 1.0]);
    this.prop('WetFloorSign_01', f, 4.8, 21.2, 0.5); this.prop('plastic_broom', f, 5.7, 18.4, 0, { collide: false });
    this.scatterRoomDecals(f, 0, 6, 18, 22, 1.0, false); this.papers(f, 1, 5, 18.5, 21.5, 5);
  }

  // ======================= 走廊：壁燈、畫框、邊桌 =======================
  corridor(f, o = {}) {
    const r = rng(f * 97 + 1), c = this.corrRooms[f], lit = o.lit || [];
    const wallOf = { S: ['x', 6], N: ['x', 28], W: ['z', 6], E: ['z', 42] };
    const doorsOn = (side) => (c[side] || []).flatMap((rm) => [rm.door != null ? [rm.door, rm.dw ?? 1] : null, rm.open ? [rm.open[0], rm.open[1]] : null].filter(Boolean));
    const ok = (side, a) => doorsOn(side).every(([d, w]) => Math.abs(d - a) > w / 2 + 0.6) && (c.skip || []).every(([ax, at, s0, s1]) => !(ax === wallOf[side][0] && at === wallOf[side][1] && a > s0 - 0.6 && a < s1 + 0.6));
    const runs = [['S', 6.12, 9, 41, (a) => [a, 6.12], 0], ['N', 27.88, 9, 39, (a) => [a, 27.88], Math.PI], ['W', 6.12, 9, 25.5, (a) => [6.12, a], Math.PI / 2], ['E', 41.88, 9, 25.5, (a) => [41.88, a], -Math.PI / 2]];
    for (const [side, , a0, a1, P2, rot] of runs) {
      if (o.skip?.includes(side)) continue;
      for (let a = a0; a < a1; a += 4.5) {
        if (!ok(side, a)) continue;
        const [x, z] = P2(a); const key = `${side}${Math.round(a)}`;
        this.sconce(f, x, z, rot, 1.9, lit.includes(key) ? (o.flick === key ? 'flicker' : 'on') : false);
        if (ok(side, a + 2.2) && r() < 0.55) { const [px, pz] = P2(a + 2.2); this.prop(['fancy_picture_frame_01', 'fancy_picture_frame_02', 'hanging_picture_frame_03'][Math.floor(r() * 3)], f, px, pz, rot, { y: 1.6, scale: 1.2, collide: false, ...(r() < 0.2 ? { tilt: [0.35, 0], y: 1.45 } : {}) }); }
      }
    }
    for (const [x, z, rot] of o.consoles || []) { this.prop('chinese_console_table', f, x, z, rot); this.prop('antique_ceramic_vase_01', f, x, z, 0.3, { y: 0.79, collide: false }); }
    if (o.cart) this.prop('CoffeeCart_01', f, o.cart[0], o.cart[1], o.cart[2] ?? 0);
    // 地毯兩側的金色鑲邊
    if (o.carpet !== false) for (const [ax, c0, c1, a0, a1, k2] of [['x', 6.42, 8.08, 8.1, 39.9, 'S'], ['x', 25.92, 27.58, 8.1, 39.9, 'N'], ['z', 6.42, 8.08, 8.1, 25.9, 'W'], ['z', 39.92, 41.58, 8.1, 25.9, 'E']]) { if (o.skip?.includes(k2)) continue; for (const e of [c0, c1]) { const y = 0.0085; if (ax === 'x') this.kb(f, 'hCarpetEdge', a0, a1, 0, y, e - 0.03, e + 0.03, { solid: false, grime: false, uv: 0.8 }); else this.kb(f, 'hCarpetEdge', e - 0.03, e + 0.03, 0, y, a0, a1, { solid: false, grime: false, uv: 0.8 }); } }
    // 走廊地毯（四段）
    if (o.carpet !== false) for (const [x0, x1, z0, z1] of [[6.1, 41.9, 6.1, 8.4], [6.1, 41.9, 25.6, 27.9], [6.1, 8.4, 8.4, 25.6], [39.6, 41.9, 8.4, 25.6]]) if (!o.skip?.includes(x1 - x0 > 10 ? (z0 < 10 ? 'S' : 'N') : (x0 < 10 ? 'W' : 'E'))) this.kit.overlay(f, o.carpet || 'hCarpet', x0, x1, z0, z1, { uv: 2.4 });
    for (const [x0, x1, z0, z1] of [[6, 42, 6, 8.4], [6, 42, 25.6, 28], [6, 8.4, 8.4, 25.6], [39.6, 42, 8.4, 25.6]]) { this.scatterRoomDecals(f, x0, x1, z0, z1, 0.8, true); this.papers(f, x0 + 0.4, x1 - 0.4, z0 + 0.3, z1 - 0.3, Math.round((x1 - x0 + z1 - z0) / 4)); }
    this.hydrant(f, 8.25, 16.4, -Math.PI / 2); this.hydrant(f, 39.75, 13.2, Math.PI / 2);
    this.prop('korean_fire_extinguisher_01', f, 6.25, 17.0, Math.PI / 2, { collide: false });
    this.prop('security_camera_01', f, 6.5, 6.4, Math.PI * 0.75, { y: CEIL - 0.3, collide: false });
  }
  /** 走廊坍塌（沿 x 的走廊：南、北） */
  blockX(f, x, south, seed = 1, kind = 'hotel') { const z0 = south ? 6 : 25.6, z1 = south ? 8.4 : 28; this.blockade(f, x, seed, kind, z0, z1); }
  /** 走廊坍塌（沿 z 的走廊：西、東） */
  blockZ(f, z, west, seed = 1) {
    const x0 = west ? 6 : 39.6, x1 = west ? 8.4 : 42, xc = (x0 + x1) / 2, r = rng(seed * 7 + 3);
    this.add(f, P.rubble(this.ctx.kM, 20, x1 - x0, 2.4, 1.6, seed), xc, 0, z, 0, false);
    this.prop('chinese_sofa', f, xc - 0.3, z - 0.6, 0.4, { tilt: [1.2, 0.1], y: 0.35, collide: false, cull: false });
    this.prop('chinese_armchair', f, xc + 0.6, z + 0.8, 2.2, { tilt: [0.5, 1.3], y: 0.3, collide: false });
    this.prop('vintage_suitcase', f, xc - 0.6, z + 0.6, r() * 6, { tilt: [0.3, 0.2], y: 0.5, scale: 0.6, collide: false });
    for (let i = 0; i < 3; i++) { const t = P.ceilingTile(this.ctx.kM); t.rotation.set(0.6 + r() * 0.6, r() * 3, (r() - 0.5)); this.add(f, t, xc + (r() - 0.5) * 1.6, CEIL - 0.4 - r() * 0.8, z + (r() - 0.5) * 2); }
    this.add(f, P.hangingWires(this.ctx.B, 5, 1.6, seed * 3), xc, CEIL, z);
    this.ceilingDebris(f, x0 + 0.2, x1 - 0.2, z - 3, z + 3, 6);
    this.solid(f, xc, z, x1 - x0 + 0.2, 1.8, 2.6);
  }
  /** 上鍊的鐵柵（裝飾＋擋路）：沿 axis 的牆 at，a0～a1 */
  chainGate(f, axis, at, a0, a1) {
    const w = a1 - a0, bars = P.ironBars(this.ctx.kM, w, 2.6);
    if (axis === 'x') { bars.position.set(a0 + w / 2, f * FH, at); this.ctx.groups[f].add(bars); this.solid(f, a0 + w / 2, at, w, 0.15, 2.8); }
    else { bars.position.set(at, f * FH, a0 + w / 2); bars.rotation.y = Math.PI / 2; this.ctx.groups[f].add(bars); this.solid(f, at, a0 + w / 2, 0.15, w, 2.8); }
    const r = rng(Math.floor(at * 13 + a0)), ch = new THREE.TorusGeometry(0.035, 0.009, 6, 10);
    for (let i = 0; i < 9; i++) { const l = this.mesh(ch, this.ctx.M.rusty); l.rotation.set(Math.PI / 2 * (i % 2), r(), 0.4); const t = a0 + w / 2 - 0.2 + i * 0.05; if (axis === 'x') this.add(f, l, t, 1.0 + Math.sin(i) * 0.08, at - 0.06, 0, false); else this.add(f, l, at - 0.06, 1.0 + Math.sin(i) * 0.08, t, 0, false); }
  }

  // ======================= 電梯廳（東翼 z6～12） =======================
  elevatorHall(f, o = {}) {
    const k = this.kit, X = this.X, B = this.ctx.B;
    // 井道前牆（兩個門洞）、井道間隔牆
    k.wall(f, 'z', 45.5, 6, 12, { mat: 'hMarble', openings: [{ a: 7.6, w: 1.1, h: 2.2 }, { a: 10.5, w: 1.1, h: 2.2 }] });
    k.wall(f, 'x', 9.05, 45.6, 48, { mat: 'conc', t: 0.3 });
    this.kit.overlay(f, 'hMarble', 42.1, 45.4, 6.1, 11.9, { uv: 1.6 });
    for (const [z, car] of [[7.6, 1], [10.5, 2]]) {
      this.kb(f, 'hWain', 45.35, 45.42, 2.2, 2.55, z - 0.7, z + 0.7, { solid: false, uv: 1 });
      this.wallText(f, o.label?.[car - 1] ?? String(f === 0 ? 'B1' : f + 'F'), 45.38, 2.38, z, -Math.PI / 2, 0.22, '#c9a85a');
      if (o.special?.[car]) continue;
      this.add(f, Q.elevatorDoors(X, B, o.ajar === car ? 0.22 : 0.02), 45.42, 0, z, -Math.PI / 2, false);
      this.solid(f, 45.5, z, 0.2, 1.15, 2.3);
    }
    // 邊桌、花瓶、畫：靠北面實牆（西側是整面拱門開口，掛在那裡會浮在空中）
    this.prop('chinese_console_table', f, 43.7, 11.67, Math.PI); this.prop('antique_ceramic_vase_01', f, 43.7, 11.67, 0, { y: 0.79, collide: false });
    this.prop('fancy_picture_frame_01', f, 43.7, 11.87, Math.PI, { y: 1.8, scale: 1.3, collide: false });
    this.scatterRoomDecals(f, 42, 45.5, 6, 12, 0.8, true);
  }
  /** 電梯門扇（可以動）：回傳兩片門扇 */
  slidingDoors(f, z, gap = 0) {
    const m = this.ctx.B.steel || this.ctx.M.rusty, leaves = [];
    for (const s of [-1, 1]) {
      const leaf = this.mesh(new THREE.BoxGeometry(0.05, 2.2, 0.56), m); leaf.position.set(45.42, f * FH + 1.1, z + s * (0.28 + gap)); this.ctx.groups[f].add(leaf); leaves.push({ m: leaf, s, z0: z + s * 0.28 });
    }
    return leaves;
  }

  // ======================= 樓板 =======================
  slabs() {
    const k = this.kit, CYH = [CY.x0 - 0.01, CY.x1 + 0.01, CY.z0 - 0.01, CY.z1 + 0.01]; // 樓板邊縮 1 cm，不跟中庭牆面同一平面
    const A = this.stairHole('A'), B = this.stairHole('B'), C = this.stairHole('C');
    // B1：北翼地下＋西南角樓梯間
    k.slab(0, [0, W, 25.6, D], [], 'conc', null, { uv: 3.5 }); k.slab(0, [0, 8.4, 22, 25.6], [], 'conc', null, { uv: 3.5 });
    k.slab(1, [0, W, 0, D], [CYH, C, [21, 27, 25.3, D]], 'hMarble', 'concCeil', { uv: 3.5 });
    k.slab(1, [21, 27, 25.3, D], [], 'conc', 'concCeil', { uv: 2 }); // 車道隧道（卵石＝水泥）
    const mats = { 2: 'hCarpet', 3: 'hCarpet', 4: 'hCarpetG', 5: 'floorLino', 6: 'hCarpet' };
    const GS = [28, 34, 0, 3.05]; // 大廳大樓梯 1F→2F
    k.slab(2, [0, W, 0, D], [CYH, A, B, GS], mats[2], 'ceiling', { uv: 2.5 });
    for (let f = 3; f <= 6; f++) k.slab(f, [0, W, 0, D], [CYH, A, B, ...(f === 5 ? [[45.6, W, 9.2, 11.9]] : [])], mats[f], 'ceiling', { uv: f === 5 ? undefined : 2.5 });
    k.slab(ROOF, [-0.3, W + 0.3, -0.3, D + 0.3], [CYH, C], 'roof', 'ceiling', { uv: 3 });
  }

  // ======================= B1：洗衣房、鍋爐室、酒窖、員工更衣室 =======================
  floorB1() {
    const f = 0, k = this.kit, B = this.ctx.B, X = this.X, r = rng(808), cm = { mat: 'conc', lower: 'hOldTile' };
    // 外框
    k.wall(f, 'x', 21.9, 0, 8.4, cm); k.wall(f, 'z', 8.5, 22, 25.6, cm); k.wall(f, 'x', 25.5, 8.4, W, cm);
    k.wall(f, 'z', -0.1, 22, D, cm); k.wall(f, 'z', W + 0.1, 25.6, D, cm); k.wall(f, 'x', D + 0.1, 0, W, cm);
    // 走廊 z25.6～28 北側房間
    k.wall(f, 'x', 28, 0, W, { ...cm, openings: [{ a: 9, w: 1 }, { a: 15, w: 1.4, h: 2.3 }, { a: 27, w: 1 }, { a: 40, w: 1 }] });
    k.wall(f, 'z', 12, 28, D, cm); k.wall(f, 'z', 24, 28, D, cm); k.wall(f, 'z', 36, 28, D, cm);
    k.wall(f, 'z', 6, 22, 28, { ...cm, openings: [{ a: 25, w: 5.4, h: 2.6 }] });
    this.stair(f, 'C', 'open', { lamp: 'flicker', junk: 'bags', hand: true });
    this.stairHall(f, 'C');
    k.overlay(f, 'floorConc', 6.05, W - 0.05, 25.65, 27.95);
    for (const x of [10, 22, 34, 44]) this.fluo(f, x, 26.8, Math.PI / 2, x === 22, x === 10, 30);
    this.lightSpot(f, 10, CEIL - 0.3, 26.8, 0xd8f0ff, 1.0, 'flicker', 6);
    this.add(f, Q.pipeRun(this.ctx.M, B, 40, 0.07, 3), 26, CEIL, 26.2, Math.PI / 2 * 0, false);
    this.put(f, Q.linenCart(X, B, 4), 20.5, 26.4, 1.1, [0.9, 0.6, 1.1]);
    this.prop('WetFloorSign_01', f, 31, 27.3, 0.6);
    this.decalFloor(DECAL.footprints, f, 18, 26.8, 0.9, 2.2, Math.PI / 2);
    this.scatterRoomDecals(f, 6, W, 25.6, 28, 1.2, false); this.papers(f, 7, 46, 25.8, 27.8, 14);
    this.door('b1boiler', { floor: f, axis: 'x', at: 28, a: 9, into: 1, metal: true, glass: false });
    this.door('b1cellar', { floor: f, axis: 'x', at: 28, a: 27, into: 1, metal: true, glass: false, locked: true });
    this.door('b1lock', { floor: f, axis: 'x', at: 28, a: 40, into: 1, metal: true, glass: false });
    const ld = this.door('laundry', { floor: f, axis: 'x', at: 28, a: 15, w: 1.4, into: 1, metal: true, glass: true });
    this.anchors.dissolveDoors.push(ld); this.anchors.knockDoors.push(this.doors.b1cellar);
    // 鍋爐室 x0～12
    k.overlay(f, 'conc', 0.1, 11.9, 28.1, D - 0.1);
    this.put(f, Q.boiler(X, B, this.ctx.M), 4.0, 31.6, 0, [3.3, 1.6, 2.2]);
    this.prop('portable_generator', f, 9.8, 32.8, 0.4); this.prop('power_box_01', f, 11.85, 30.5, -Math.PI / 2, { y: 1.4, collide: false });
    for (let i = 0; i < 3; i++) this.prop('propane_tank', f, 0.5 + i * 0.4, 28.5, 0);
    this.prop('metal_tool_chest', f, 10.8, 28.6, Math.PI);
    for (const [z, d] of [[28.35, 0.09], [28.6, 0.05], [33.7, 0.07]]) this.add(f, Q.pipeRun(this.ctx.M, B, 11.6, d, 3), 6, CEIL - 0.05, z, 0, false);
    this.prop('worn_metal_rack', f, 8.2, 33.5, Math.PI); this.prop('plastic_jerrycan', f, 7.0, 33.6, 0.4); this.prop('wooden_ladder', f, 0.35, 30.4, Math.PI / 2, { tilt: [0, 0], collide: true });
    this.lightSpot(f, 4, CEIL - 0.3, 30, 0xff8a40, 1.2, 'monitor', 5);
    this.scatterRoomDecals(f, 0, 12, 28, D, 1.3, false);
    // 洗衣房 x12～24：一排洗衣機、烘衣機、晾著的床單
    k.overlay(f, 'hOldTile', 12.1, 23.9, 28.1, D - 0.1, { uv: 1.4 });
    this.clad(f, 'tile', 'x', D - 0.03, 12.1, 23.9, 1.6);
    for (let i = 0; i < 8; i++) this.washer(f, 12.9 + i * 0.72, 33.55, Math.PI, 0, i === 3 ? 1.6 : 0);
    for (let i = 0; i < 4; i++) { this.washer(f, 23.55, 29.0 + i * 0.72, -Math.PI / 2, 0, 0); this.washer(f, 23.55, 29.0 + i * 0.72, -Math.PI / 2, 0.86, i === 1 ? 1.9 : 0); }
    this.kb(f, 'steelShelf', 14.0, 18.2, 0, 0.86, 30.6, 31.4, { uv: 1 });
    for (let i = 0; i < 4; i++) { const pile = this.own('hotel_linen'); pile.scale.y = 0.45 + r() * 0.7; this.add(f, pile, 14.6 + i * 0.85, 0.86, 31.05, r() * 0.4); } // 摺好的床單
    this.note(f, 17.6, 0.87, 30.85, 'n8', 0.3);
    { const sheetMat = this.hm.cloth, rope = this.mesh(new THREE.CylinderGeometry(0.006, 0.006, 10, 6).rotateZ(Math.PI / 2), B.chrome); this.add(f, rope, 17.5, 2.45, 32.2, 0, false);
      for (let i = 0; i < 3; i++) { const g = new THREE.PlaneGeometry(1.5, 1.9, 8, 8), p = g.attributes.position; for (let j = 0; j < p.count; j++) p.setZ(j, Math.sin(p.getX(j) * 4 + i) * 0.06); g.computeVertexNormals(); g.translate(0, -0.95, 0); const sh = this.mesh(g, sheetMat); sh.material.side = THREE.DoubleSide; this.add(f, sh, 14 + i * 2.6, 2.45, 32.2, 0, false); } }
    this.put(f, Q.linenCart(X, B, 7), 13.2, 29.0, 0.2, [0.9, 0.6, 1.1]);
    this.fluo(f, 18, 31, 0, false, true, 26); this.lightSpot(f, 18, CEIL - 0.2, 31, 0xd8f0ff, 1.5, 'flicker', 7);
    this.anchors.ghostSpots.push({ floor: f, pos: new THREE.Vector3(18.5, f * FH + 0.3, 33.0), trigger: (p) => p.z > 28.2 && p.x > 12 && p.x < 24 && p.z < 29.6, yaw: Math.PI });
    this.scatterRoomDecals(f, 12, 24, 28, D, 0.7, false);
    // 酒窖 x24～36（鎖著，從門縫看得到酒桶）
    for (let i = 0; i < 6; i++) this.prop('wine_barrel_01', f, 25.2 + (i % 3) * 0.9, 33.2 - Math.floor(i / 3) * 0.9, r() * 6);
    for (let i = 0; i < 4; i++) this.prop('wooden_crate_01', f, 31 + r() * 4, 32 + r() * 1.5, r() * 3);
    this.prop('wine_bottles_01', f, 30, 33.3, 0.3); this.prop('painted_wooden_shelves', f, 35.5, 30, -Math.PI / 2);
    // 員工更衣室 x36～48
    this.lockerRoom(f, 36, W, 28, D, 5);
    this.prop('vintage_suitcase', f, 46.5, 29, 0.4, { scale: 0.6 });
  }

  // ======================= 1F：大廳、櫃台、大樓梯、酒吧、咖啡廳、廚房、車道隧道 =======================
  floor1() {
    const f = 1, k = this.kit, B = this.ctx.B, X = this.X, r = rng(101);
    this.ring(f, {
      wall: 'hJacq', lower: 'hWain',
      S: [
        { a0: 0, a1: 12, door: 10.4, key: 'luggage', kind: 'room', win: [3, 9], link: { a: 5.0, key: 'luggage2' } },
        { a0: 12, a1: 36, kind: 'lobby', win: [{ a: 14.5, w: 2.2, sill: 0.6, h: 2.5 }, { a: 19.5, w: 2.2, sill: 0.6, h: 2.5 }, { a: 24, w: 3, sill: 0, h: 2.6, noFrame: true }, { a: 28.8, w: 1.4, sill: 2.0, h: 1.2 }], link: { a: 4.6, w: 1.8, h: 2.5, open: true } },
        { a0: 36, a1: 48, door: 40.6, key: 'bar', kind: 'room', win: [39, 45] },
      ],
      N: [
        { a0: 0, a1: 12, door: 10.4, key: 'kitchen1', metal: true },
        { a0: 12, a1: 21, door: 16.5, key: 'canteen1', merge: true },
        { a0: 21, a1: 27, kind: 'tunnel', win: [{ a: 24, w: 5.8, sill: 0, h: 3.3, noFrame: true }], merge: true },
        { a0: 27, a1: 36, door: 31.5, key: 'security1', locked: false },
        { a0: 36, a1: 48, door: 37.6, key: 'shop1', glass: true },
      ],
      W: [
        { a0: 6, a1: 12, kind: 'stairA', open: [9, 5.4] },
        { a0: 12, a1: 22, door: 14.2, dw: 1.6, key: 'cafe', glass: true, win: [14, 19.5] },
        { a0: 22, a1: 28, kind: 'stairC', open: [25, 5.4] },
      ],
      E: [
        { a0: 6, a1: 12, kind: 'elev', open: [9, 5.2] },
        { a0: 12, a1: 18, door: 14.9, key: 'switch1' },
        { a0: 18, a1: 22, door: 19.2, key: 'wc1', win: [{ a: 20, w: 1.0, sill: 1.7, h: 0.7 }] },
        { a0: 22, a1: 28, kind: 'stairB', open: [25, 5.4] },
      ],
      skip: [['x', 6, 12, 36], ['x', 28, 21, 27]],
      walls: [['z', 21, 25.6, D, [{ a: 26.8, w: 1, door: 'tunnelDoor', locked: true, metal: true, into: -1 }], 'conc'], ['z', 27, 25.6, D, [], 'conc']],
      court: { CS: [11.2, { a: 14.5, w: 2.2, sill: 0.5, h: 2.4 }, { a: 18.6, w: 2.2, sill: 0.5, h: 2.4 }, { a: 24, w: 3.2, sill: 0, h: 2.6, noFrame: true }, { a: 29.4, w: 2.2, sill: 0.5, h: 2.4 }, { a: 33.4, w: 2.2, sill: 0.5, h: 2.4 }, 37.4],
        CN: [11.2, 14.8, 18.4, { a: 24, w: 5.6, sill: 0, h: 3.0, noFrame: true }, 29.6, 32.8, 36.6] },
    });
    this.stair(f, 'A', 'blocked', { lamp: 'off', junk: 'chairs' }); this.stairHall(f, 'A');
    this.stair(f, 'B', 'blocked', { lamp: 'off', junk: 'cart' }); this.stairHall(f, 'B');
    this.stairTop(f, 'C'); this.stairHall(f, 'C');
    this.elevatorHall(f, { ajar: 1 });
    this.restroom(f, 1);
    this.corridor(f, { skip: ['S'], carpet: false, lit: ['E13'], flick: 'E13', consoles: [[6.4, 13.2, Math.PI / 2]] });
    // ---- 大廳 x12～36、z0～8.4：大理石柱、水晶燈、旋轉門（封死）、通往中庭的破玻璃門 ----
    k.overlay(f, 'hMarble', 12.1, 35.9, 0.1, 8.4, { uv: 3 });
    for (const [x, z] of [[15.6, 3.4], [15.6, 6.9], [21.0, 6.9], [27.0, 6.9]]) {
      this.kb(f, 'hMarble', x - 0.35, x + 0.35, 0, CEIL, z - 0.35, z + 0.35, { uv: 1.4 });
      this.kb(f, 'hWain', x - 0.42, x + 0.42, 0, 0.18, z - 0.42, z + 0.42, { solid: false, uv: 1 });
    }
    for (let i = 0; i < 9; i++) { const pl = P.plank(this.ctx.kM, 3.3, 0.2, 0.04); pl.rotation.z = (this.r() - 0.5) * 0.18; this.add(f, pl, 24, 0.25 + i * 0.29 + this.r() * 0.05, 0.12, 0, false); }
    this.solid(f, 24, -0.1, 3.2, 0.4, 2.8);
    { const g = new THREE.Group(), br = this.hm.brass;
      for (const y of [0.05, 2.45]) { const ring = this.mesh(new THREE.TorusGeometry(1.05, 0.04, 8, 40, Math.PI), br); ring.rotation.x = Math.PI / 2; ring.position.y = y; g.add(ring); }
      const post = this.mesh(new THREE.CylinderGeometry(0.05, 0.05, 2.4, 10), br); post.position.y = 1.25; g.add(post);
      for (let i = 0; i < 4; i++) { const leaf = this.mesh(new THREE.BoxGeometry(0.98, 2.2, 0.04), this.hm.glassDark); leaf.position.set(Math.cos(i * Math.PI / 2 + 0.4) * 0.5, 1.2, Math.sin(i * Math.PI / 2 + 0.4) * 0.5); leaf.rotation.y = -(i * Math.PI / 2 + 0.4); g.add(leaf); }
      this.add(f, g, 24, 0, 0.25, 0, false); this.solid(f, 24, 0.8, 2.2, 1.1, 2.5); }
    this.moonShaft(f, 24, 0.2, 1, 3.0);
    this.chandelier(f, 24.5, 4.0, 3, 1.5, 'flicker');
    { const rb = P.rubble(this.ctx.kM, 24, 3.6, 3.0, 1.1, 5); this.add(f, rb, 19.2, 0, 3.6); this.solid(f, 19.2, 3.6, 2.6, 2.0, 1.1);
      this.prop('Chandelier_03', f, 19.0, 3.4, 0.4, { y: 1.65, scale: 1.4, tilt: [0.5, 0.3], collide: false });
      this.add(f, P.hangingWires(B, 5, 2.0, 8), 19, CEIL, 3.6); this.ceilingDebris(f, 16.5, 22, 1.5, 6, 7); }
    // 大廳沙發區
    this.prop('sofa_03', f, 24.0, 6.0, Math.PI); this.prop('chinese_tea_table', f, 24.0, 4.9, 0.1);
    this.prop('chinese_armchair', f, 22.4, 5.1, Math.PI / 2 + 0.3); this.prop('chinese_stool', f, 25.6, 5.1, 0.2); this.prop('chinese_screen_panels', f, 26.6, 6.9, Math.PI - 0.35);
    this.prop('tea_set_01', f, 24.0, 4.9, 0.6, { y: 0.573, scale: 0.7, collide: false });
    this.prop('vintage_grandfather_clock_01', f, 35.6, 7.8, -Math.PI / 2, { tilt: [0.22, 0] });
    this.prop('korean_public_payphone_01', f, 37.2, 6.25, 0, { y: 1.1, collide: false });
    this.bellCart(f, 31.0, 6.3, 0.5, 1);
    for (let i = 0; i < 3; i++) this.prop('vintage_suitcase', f, 26 + r() * 3, 3.6 + r() * 1.4, r() * 6, { scale: 0.6, collide: false, ...(r() < 0.5 ? { tilt: [0, 1.5], y: 0.07 } : {}) });
    this.xi(f, 12.15, 2.6, 2.6, Math.PI / 2, 1.0, 0.55);
    // ---- 接待櫃台（大理石檯面）＋鑰匙架（606 那格是空的） ----
    this.kb(f, 'hWain', 13.4, 14.0, 0, 1.05, 0.6, 4.6, { uv: 1.5 }); this.kb(f, 'hMarble', 13.3, 14.1, 1.05, 1.12, 0.5, 4.7, { solid: false, uv: 1 });
    const ph = P.rotaryPhone(B, true); this.add(f, ph, 13.7, 1.12, 3.9, Math.PI / 2);
    this.anchors.phones.push({ floor: f, obj: ph, pos: new THREE.Vector3(13.7, FH + 1.2, 3.9) });
    this.note(f, 13.7, 1.12, 1.6, 'n1');
    this.prop('binder_notebook', f, 13.7, 2.6, 0.3, { y: 1.12, collide: false }); this.prop('mantel_clock_01', f, 13.65, 4.4, Math.PI / 2, { y: 1.12, collide: false });
    { const board = this.mesh(new THREE.BoxGeometry(0.06, 1.2, 3.0), this.hm.wood); this.add(f, board, 12.15, 1.9, 2.6, 0, false);
      const keyG = new THREE.BoxGeometry(0.01, 0.09, 0.03), tagG = new THREE.BoxGeometry(0.006, 0.07, 0.05);
      for (let row = 0; row < 6; row++) for (let col = 0; col < 13; col++) {
        const z = 1.3 + col * 0.21, y = 2.35 - row * 0.18; if (row === 5 && col === 5) continue; if (this.r() < 0.18) continue;
        const kk = this.mesh(keyG, this.hm.brass, false); this.add(f, kk, 12.2, y - 0.05, z, 0, false);
        const tg = this.mesh(tagG, this.hm.red, false); this.add(f, tg, 12.21, y - 0.12, z, 0, false);
      } }
    this.lightSpot(f, 14.6, 2.2, 2.6, 0xffc58a, 0.7, 'flicker', 5);
    // ---- 大樓梯 1F→2F（x28→34，靠南牆，紅地毯、黃銅扶手） ----
    {
      const n = 20, run = 6 / n, rise = FH / n, z0 = 0.05, z1 = 3.0;
      for (let i = 0; i < n; i++) {
        const xa = 28 + i * run, t = rise * (i + 1);
        this.kb(f, 'hMarble', xa, xa + run, Math.max(0, t - rise - 0.3), t, z0, z1, { solid: false, ray: true, uv: 1 });
        this.kb(f, 'hVelvet', xa, xa + run + 0.002, t, t + 0.01, 0.6, 2.45, { solid: false, grime: false, uv: 1 });
        this.kb(f, 'hWain', xa, xa + run, 0, t + 0.95, z1, z1 + 0.14, { uv: 1.2 }); // 外側欄板（兼擋住樓梯下）
      }
      this.ctx.world.addRamp(28, 34, z0, z1, 'x', 28, FH, 34, 2 * FH);
      this.kb(f, 'hWain', 34.0, 36, 0, FH - 0.13, z0, z1, { uv: 1.5 }); // 樓梯底下封住（頂面藏在 2F 樓板裡）
      const g = this.ctx.groups[f], br = this.hm.brass;
      const rail = (a, b) => { const m = this.mesh(new THREE.CylinderGeometry(0.025, 0.025, a.distanceTo(b), 8), br); m.position.copy(a).add(b).multiplyScalar(0.5); m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize()); g.add(m); };
      rail(new THREE.Vector3(28, FH + 1.0, z1 + 0.07), new THREE.Vector3(34, 2 * FH + 1.0, z1 + 0.07));
      rail(new THREE.Vector3(28, FH + 0.95, 0.12), new THREE.Vector3(34, 2 * FH + 0.95, 0.12));
      for (let i = 0; i <= 8; i++) { const x = 28 + i * 0.75, y = FH + i * 0.75 * FH / 6; rail(new THREE.Vector3(x, y, z1 + 0.07), new THREE.Vector3(x, y + 1.0, z1 + 0.07)); }
      this.kb(f, 'hMarble', 27.6, 28.05, 0, 1.2, z1 - 0.1, z1 + 0.3, { uv: 1 }); // 起步柱
    }
    // ---- 行李房 x0～12（s0）：堆滿行李、行李推車、寄存單 ----
    k.overlay(f, 'hWoodFloor', 0.1, 11.9, 0.1, 5.9, { uv: 2.4 });
    for (let i = 0; i < 3; i++) this.bellCart(f, 2.0 + i * 2.6, 4.6, 0.3 * i, 10 + i);
    for (let i = 0; i < 4; i++) this.prop('painted_wooden_shelves', f, 1.0 + i * 1.1, 0.4, 0);
    for (let i = 0; i < 10; i++) this.prop('vintage_suitcase', f, 1 + r() * 9, 1.4 + r() * 2.2, r() * 6, { scale: 0.6 + r() * 0.2, collide: false, ...(r() < 0.4 ? { tilt: [0, 1.5], y: 0.07 } : {}) });
    this.prop('metal_office_desk', f, 9.8, 1.2, 0); this.note(f, 9.6, 0.79, 1.1, 'n2');
    this.prop('wicker_basket_01', f, 11.2, 3.2, 0.4, { scale: 1.4 });
    this.anchors.ghostSpots.push({ floor: f, pos: new THREE.Vector3(2, f * FH + 0.3, 3), trigger: (p) => p.x < 11 && p.z < 6 && p.x > 7, yaw: Math.PI / 2 });
    this.scatterRoomDecals(f, 0, 12, 0, 6, 1, false);
    // ---- 酒吧 x36～48 ----
    k.overlay(f, 'hParquet', 36.1, 47.9, 0.1, 5.9, { uv: 2.2 });
    this.kb(f, 'hWain', 41.5, 46.5, 0, 1.08, 2.6, 3.2, { uv: 1.5 }); this.kb(f, 'hMarble', 41.4, 46.6, 1.08, 1.13, 2.5, 3.3, { solid: false, uv: 1 });
    for (let i = 0; i < 4; i++) this.prop('bar_chair_round_01', f, 42 + i * 1.3, 3.9, r() * 6, i === 1 ? { tilt: [1.4, 0], y: 0.24, collide: false } : {});
    for (let i = 0; i < 3; i++) { this.prop('painted_wooden_shelves', f, 42.5 + i * 1.6, 0.4, 0); this.prop('wine_bottles_01', f, 42.5 + i * 1.6, 0.45, 0, { y: 0.75, collide: false }); }
    for (const [x, z] of [[37.6, 1.6], [37.6, 4.4]]) { this.prop('round_wooden_table_01', f, x, z, r()); this.prop('hotel_banquet_chair', f, x + 0.8, z, -Math.PI / 2 + r()); }
    this.prop('wine_barrel_01', f, 47.4, 5.4, 0.3); this.chandelier(f, 44, 3, 2, 0.9, false);
    this.lightSpot(f, 44, 2.2, 1.4, 0xff9a5a, 0.6, 'flicker', 5);
    this.scatterRoomDecals(f, 36, 48, 0, 6, 0.8, false); this.papers(f, 37, 47, 1, 5.5, 8);
    // ---- 咖啡廳（西翼 z12～22） ----
    k.overlay(f, 'hWoodFloor', 0.1, 5.9, 12.1, 21.9, { uv: 2.2 });
    for (const z of [13.6, 16.2, 18.8]) { this.prop('round_wooden_table_01', f, 2.4, z, r()); for (let k2 = 0; k2 < 2; k2++) this.prop('dining_chair_02', f, 2.4 + (k2 ? 0.9 : -0.9), z, (k2 ? -1 : 1) * Math.PI / 2 + (r() - 0.5) * 0.6, r() < 0.2 ? { tilt: [1.4, 0], y: 0.25, collide: false } : {}); }
    this.bar2(f, 0.04, 0.66, 19.4, 21.8);
    this.prop('CoffeeCart_01', f, 4.6, 21.2, Math.PI); this.prop('vintage_microwave', f, 0.4, 20.2, Math.PI / 2, { y: 0.89, scale: 0.45, collide: false });
    this.scatterRoomDecals(f, 0, 6, 12, 22, 0.9, true); this.papers(f, 0.5, 5.5, 12.5, 21.5, 8);
    // ---- 總機室（東翼 z12～18）：交換機、總機值班紀錄 ----
    this.prop('metal_office_desk', f, 46.0, 15.0, -Math.PI / 2); this.prop('SchoolChair_01', f, 45.0, 15.2, Math.PI / 2);
    for (let i = 0; i < 3; i++) { const p2 = P.rotaryPhone(B, true); this.add(f, p2, 46.1, 0.79, 14.4 + i * 0.5, -Math.PI / 2 + 0.2); }
    this.prop('vintage_radio_transceiver', f, 47.6, 13.2, -Math.PI / 2, { scale: 0.8 }); this.prop('drawer_cabinet', f, 47.5, 17.2, -Math.PI / 2);
    this.note(f, 45.8, 0.8, 15.9, 'n9');
    this.prop('vintage_telephone_wall_clock', f, 47.85, 15.0, -Math.PI / 2, { y: 1.9, collide: false });
    this.scatterRoomDecals(f, 42, 48, 12, 18, 0.9, true);
    // ---- 廚房（北翼 x0～12）、員工餐廳（x12～21）、保全室（x27～36）、精品店（x36～48） ----
    k.overlay(f, 'floorTile', 0.1, 11.9, 28.1, 33.9, { uv: 1.4 });
    this.kitchen(f, 0, 12, 28, D, 3);
    k.overlay(f, 'hOldTile', 12.1, 20.9, 28.1, 33.9, { uv: 1.4 });
    for (const x of [14.2, 17.6]) for (const z of [30.2, 32.4]) { this.put(f, Q.cafeteriaTable(X, B), x, z, 0, [1.6, 0.8, 0.8]); for (let k2 = 0; k2 < 2; k2++) if (r() < 0.8) this.prop('plastic_monobloc_chair_01', f, x - 0.4 + k2 * 0.8, z - 0.75, 0); }
    this.scatterRoomDecals(f, 12, 21, 28, D, 0.8, true);
    this.office(f, 27, 36, 28, D, 7);
    this.add(f, Q.vendingMachine(X, B, false), 35.4, 0, 29.2, -Math.PI / 2);
    k.overlay(f, 'hMarble', 36.1, 47.9, 28.1, 33.9, { uv: 2 });
    for (let i = 0; i < 3; i++) this.prop('vintage_cabinet_01', f, 39 + i * 2.6, 33.5, Math.PI);
    this.prop('chinese_console_table', f, 42.5, 30.8, 0); this.prop('CashRegister_01', f, 41.95, 30.8, 0.1, { y: 0.79, scale: 0.6, collide: false }); this.prop('standing_picture_frame_01', f, 42.5, 30.8, 0.3, { y: 0.79, collide: false, scale: 1.4 });
    this.prop('ceramic_vase_02', f, 43.0, 30.8, 0, { y: 0.79, collide: false });
    for (let i = 0; i < 5; i++) this.prop('cardboard_box_01', f, 45 + r() * 2.5, 29 + r() * 3, r() * 3);
    this.scatterRoomDecals(f, 36, 48, 28, D, 0.8, true);
    // ---- 車道隧道 x21～27（北側鐵門要蹲下鑽過；南側通往中庭） ----
    this.tunnel();
  }

  tunnel() {
    const f = 1, k = this.kit, B = this.ctx.B, r = rng(27);
    for (let x = 21.5; x < 27; x += 0.9) this.kb(f, 'lineW', x, x + 0.04, 0, 0.006, 25.4, 34, { solid: false, grime: false, uv: 1 });
    for (const z of [27, 30, 33]) { this.prop('hanging_industrial_lamp', f, 24, z, 0, { y: CEIL, collide: false, cull: false }); }
    this.lightSpot(f, 24, CEIL - 1.4, 30, 0xffb070, 1.4, 'flicker', 7);
    this.prop('covered_car', f, 22.6, 30.4, 0.05);
    this.prop('concrete_road_barrier', f, 25.8, 27.2, 0.3);
    for (let i = 0; i < 4; i++) this.prop('trashbag', f, 26.2 + r() * 0.4, 31 + r() * 2, r() * 6, { collide: false });
    this.decalFloor(DECAL.puddle, f, 24.6, 28.6, 2.2, 1.6, 0.3); this.decalFloor(DECAL.stain, f, 23.4, 32.6, 2.6, 2.0, 1.2);
    this.decalWall(DECAL.graffiti, f, 'z', 21.15, 1, 31.5, 1.6, 2.0, 1.8);
    // 北口：鐵柵門被鐵鍊鎖住，底下有縫（蹲下鑽過）
    const gate = P.ironBars(this.ctx.kM, 5.8, 3.0); gate.position.set(24, f * FH + 0.62, D + 0.05); this.ctx.groups[f].add(gate);
    this.kb(f, 'rustyK', 21.1, 26.9, 0.55, 0.66, D, D + 0.1, { solid: false, uv: 1 });
    this.solid(f, 24, D + 0.05, 5.8, 0.2, 3.3, 0.55); this.solid(f, 22.3, D + 0.05, 2.4, 0.2, 3.3); this.solid(f, 25.9, D + 0.05, 2.0, 0.2, 3.3);
    for (let i = 0; i < 9; i++) { const l = this.mesh(new THREE.TorusGeometry(0.035, 0.009, 6, 10), this.ctx.M.rusty); l.rotation.set(Math.PI / 2 * (i % 2), 0, 0.4); this.add(f, l, 23.6 + i * 0.05, 1.6 + Math.sin(i) * 0.08, D + 0.12, 0, false); }
    const y0 = FH, crawl = (dir) => () => this.ctx.crawl(dir < 0
      ? { points: [[24.0, G, D + 1.2], [24.0, y0, D + 0.6], [24.0, y0, D - 0.3], [24.0, y0, D - 1.2]], heights: [1.55, 0.7, 0.55, 0.7, 1.55], yaw: 0, done: 'enteredHospital' }
      : { points: [[24.0, y0, D - 1.0], [24.0, y0, D - 0.3], [24.0, y0, D + 0.6], [24.0, G, D + 1.3]], heights: [1.55, 0.7, 0.55, 0.7, 1.55], yaw: Math.PI });
    this.ctx.interact.add({ type: 'crawl', pos: new THREE.Vector3(24.0, y0 + 0.45, D + 0.25), floor: f, label: '蹲下鑽過鐵門', icon: 'crouch', size: 1.0, reach: 2.6, action: crawl(-1), cond: (p) => p.z > D + 0.1 });
    this.ctx.interact.add({ type: 'crawl', pos: new THREE.Vector3(24.0, y0 + 0.45, D - 0.2), floor: f, label: '蹲下鑽出去', icon: 'crouch', size: 1.0, reach: 2.4, action: crawl(1), cond: (p) => p.z < D });
    this.tunnelCrawl = [[24.0, G, D + 1.2], [24.0, y0, D - 1.2]];
  }

  // ======================= 2F：宴會樓層（前廳、金鳳廳、新娘休息室、備餐間） =======================
  floor2() {
    const f = 2, k = this.kit, B = this.ctx.B, X = this.X, r = rng(202);
    this.ring(f, {
      wall: 'hJacqR', lower: 'hWain',
      S: [
        { a0: 0, a1: 12, door: 10.4, key: 'cloak2', win: [3, 9] },
        { a0: 12, a1: 36, kind: 'foyer', win: [14.5, 19.5, 24.5, 29.5], link: { a: 4.6, key: 'lounge2b' } },
        { a0: 36, a1: 48, door: 40.6, key: 'lounge2', win: [39, 45] },
      ],
      N: [
        { a0: 0, a1: 8.4, kind: 'bride', door: 7.2, key: 'bride2', win: [4.2], link: { a: 32.6, key: 'bride2b', into: -1 } },
        { a0: 8.4, a1: 39.6, kind: 'ball', win: [12, 16, 20, 24, 28, 32, 36], link: { a: 31.0, w: 1.4, h: 2.3, open: true } },
        { a0: 39.6, a1: 48, kind: 'pantry', door: 40.8, key: 'pantry2', metal: true, win: [44] },
      ],
      W: [
        { a0: 6, a1: 12, kind: 'stairA', open: [9, 5.4] },
        { a0: 12, a1: 18, door: 14.9, key: 'pdr2' },
        { a0: 18, a1: 22, door: 19.2, key: 'linen2', metal: true, win: [] },
        { a0: 22, a1: 28, door: 24.9, key: 'groom2' },
      ],
      E: [
        { a0: 6, a1: 12, kind: 'elev', open: [9, 5.2] },
        { a0: 12, a1: 18, door: 14.9, key: 'office2' },
        { a0: 18, a1: 22, door: 19.2, key: 'wc2', win: [{ a: 20, w: 1.0, sill: 1.7, h: 0.7 }] },
        { a0: 22, a1: 28, kind: 'stairB', open: [25, 5.4] },
      ],
      skip: [['x', 6, 12, 36], ['x', 28, 8.4, 39.6]],
      walls: [
        ['z', 8.4, 25.6, 28, [{ a: 26.8, w: 1.6, door: 'ballW', into: 1, glass: false }]],
        ['z', 39.6, 25.6, 28, [{ a: 26.8, w: 1.6, door: 'ballE', into: -1, glass: false }]],
      ],
      court: { CN: [11.2, 14.8, 18.4, 22.0, 25.6, 29.2, 32.8, 36.6] },
    });
    this.stair(f, 'A', 'blocked', { lamp: 'off', junk: 'chairs' }); this.stairHall(f, 'A');
    this.stair(f, 'B', 'open', { lamp: 'flicker', junk: 'cart', hand: true }); this.stairHall(f, 'B');
    this.elevatorHall(f, { ajar: 2 }); this.restroom(f, 2);
    this.corridor(f, { skip: ['S', 'N'], carpet: 'hCarpet', lit: ['W13'], flick: 'W13' });
    this.blockZ(f, 17.0, false, 21);
    // ---- 前廳 x12～36：簽到桌、迎賓牌、大樓梯口（洞口護欄） ----
    k.overlay(f, 'hCarpet', 12.1, 35.9, 0.1, 8.4, { uv: 2.4 });
    { const br = this.hm.brass; this.kb(f, 'hWain', 27.95, 28.05, 0, 1.0, 0, 3.05, { uv: 1 }); this.kb(f, 'hWain', 28, 34, 0.95, 1.05, 3.05, 3.17, { uv: 1 });
      for (let x = 28.2; x < 34; x += 0.4) { const b2 = this.mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.95, 8), br); this.add(f, b2, x, 0.48, 3.11, 0, false); } this.solid(f, 31, 3.11, 6, 0.14, 1.05); }
    this.kb(f, 'hWain', 18, 21, 0, 0.76, 6.6, 7.3, { uv: 1.5 }); this.kb(f, 'hVelvet', 17.95, 21.05, 0.76, 0.79, 6.55, 7.35, { solid: false, uv: 1 }); // 簽到桌
    this.prop('binder_notebook', f, 19.0, 6.95, 0.2, { y: 0.79, collide: false }); this.prop('brass_candleholders', f, 20.4, 6.95, 0, { y: 0.79, scale: 0.5, collide: false });
    this.prop('standing_picture_frame_01', f, 23.6, 7.4, Math.PI, { scale: 2.6 }); // 迎賓照（臉被燒掉）
    this.xi(f, 12.15, 1.9, 4.0, Math.PI / 2, 1.3, 0.8);
    for (let i = 0; i < 4; i++) this.prop('chinese_sofa', f, 14 + i * 3.4, 0.7, 0); this.prop('coffee_table_round_01', f, 15.7, 1.9, 0); this.prop('coffee_table_round_01', f, 22.5, 1.9, 0);
    this.chandelier(f, 17, 4, 1, 1.2, false); this.chandelier(f, 25, 4, 1, 1.2, 'flicker');
    this.scatterRoomDecals(f, 12, 36, 0, 8.4, 0.7, true); this.papers(f, 13, 35, 3.5, 8, 14);
    this.anchors.ghostSpots.push({ floor: f, pos: new THREE.Vector3(14, f * FH + 0.3, 7.4), trigger: (p) => p.x > 30 && p.x < 34 && p.z > 3.4, yaw: Math.PI / 2 });
    // ---- 金鳳廳 x8.4～39.6、z25.6～34：圓桌、舞台、主桌 ----
    k.overlay(f, 'hParquet', 8.5, 39.5, 25.7, 33.9, { uv: 2.2 });
    this.kb(f, 'hWain', 8.7, 12.0, 0, 0.4, 28.0, 32.3, { solid: false, ray: true, uv: 1.4 }); this.ctx.world.addFlat(8.7, 12.0, 28.0, 32.3, f * FH + 0.4);
    this.kb(f, 'hVelvet', 8.7, 12.0, 0.4, 0.41, 28.0, 32.3, { solid: false, grime: false, uv: 1.2 });
    this.drape(f, 8.75, 28.9, Math.PI / 2, 1.4, 2.9, 3); this.drape(f, 8.75, 31.6, Math.PI / 2, 1.4, 2.9, 4);
    this.xi(f, 8.72, 2.2, 30.3, Math.PI / 2, 1.8, 0.85);
    { const g = new THREE.Group(), cl = this.hm.cloth; const top = this.mesh(new THREE.BoxGeometry(0.9, 0.04, 3.2), cl); top.position.y = 0.76; g.add(top); const sk = this.mesh(new THREE.BoxGeometry(0.92, 0.72, 3.22), cl); sk.position.y = 0.38; g.add(sk); this.put(f, g, 10.4, 30.3, 0, [0.95, 3.3, 0.78], 0.4); }
    for (const z of [29.2, 30.3, 31.4]) this.prop('hotel_banquet_chair', f, 11.3, z, -Math.PI / 2, { y: 0.4 });
    this.prop('brass_candleholders', f, 10.4, 31.2, 0, { y: 1.18, scale: 0.6, collide: false });
    const lane = (x, z) => z > 29.2 && z < 30.6;
    for (let i = 0; i < 7; i++) for (const z of [27.6, 32.4]) this.banquetTable(f, 14.6 + i * 3.6, z, i * 3 + (z > 30 ? 1 : 0) + 1, { dirty: r() < 0.4, lane, chairs: 7 });
    this.chandelier(f, 18, 30, 2, 1.5, false); this.chandelier(f, 26, 30, 2, 1.5, 'flicker'); this.chandelier(f, 34, 30, 2, 1.5, false);
    this.note(f, 15.2, 0.78, 32.4, 'n6');
    for (let i = 0; i < 6; i++) this.decalFloor(DECAL.stain, f, 14 + r() * 24, 26 + r() * 7, 1.4, 1.2, r() * 6);
    this.scatterRoomDecals(f, 8.4, 39.6, 25.6, D, 0.6, true);
    this.anchors.ghostSpots.push({ floor: f, pos: new THREE.Vector3(10.4, f * FH + 0.7, 30.3), trigger: (p) => p.x > 30 && p.x < 39 && p.z > 25.8, yaw: Math.PI / 2 });
    // ---- 新娘休息室 x0～8.4：梳妝鏡、衣架、紅色喜字 ----
    k.overlay(f, 'hCarpet', 0.1, 8.3, 28.1, 33.9, { uv: 2.2 });
    this.prop('chinese_console_table', f, 0.28, 30.6, Math.PI / 2); this.prop('chinese_screen_panels', f, 1.1, 33.1, Math.PI / 2 + 0.75); this.prop('ornate_mirror_01', f, 0.04, 30.6, Math.PI / 2, { y: 1.95, scale: 1.5, collide: false });
    this.prop('chinese_armchair', f, 1.3, 30.6, -Math.PI / 2); this.prop('chinese_sofa', f, 4.2, 33.4, Math.PI);
    this.prop('worn_metal_rack', f, 6.8, 29.4, -Math.PI / 2); this.prop('vintage_suitcase', f, 5.4, 33.3, 0.3, { scale: 0.7 });
    this.xi(f, 4.2, 2.2, 33.82, Math.PI, 1.0, 0.8); this.prop('wicker_basket_01', f, 2.4, 28.8, 0.6, { scale: 1.3 });
    this.scatterRoomDecals(f, 0, 8.4, 28, D, 0.7, false);
    // ---- 備餐間 x39.6～48 ----
    k.overlay(f, 'floorTile', 39.7, 47.9, 28.1, 33.9, { uv: 1.4 });
    for (const x of [42.9, 44.9]) this.put(f, this.own('hotel_preptable'), x, 33.55, Math.PI, [1.8, 0.75, 0.9]);
    for (let i = 0; i < 3; i++) this.prop('steel_frame_shelves_02', f, 47.6, 29.2 + i * 1.3, -Math.PI / 2);
    this.put(f, Q.linenCart(X, B, 12), 42.2, 29.4, 0.3, [0.9, 0.6, 1.1]); this.prop('tea_set_01', f, 43.1, 33.5, 0.3, { y: 0.862, collide: false });
    this.scatterRoomDecals(f, 39.6, 48, 28, D, 1, false);
    // ---- 衣帽間、貴賓室、包廂、男方休息室、宴會業務室 ----
    for (let i = 0; i < 4; i++) this.prop('worn_metal_rack', f, 1.2 + i * 2.4, 0.5, 0);
    this.prop('wooden_bookshelf_worn', f, 11.6, 3, -Math.PI / 2); this.kb(f, 'hWain', 0.8, 5.2, 0, 1.0, 4.6, 5.1, { uv: 1.3 });
    this.prop('vintage_suitcase', f, 3, 3.5, 0.4, { scale: 0.6 }); this.scatterRoomDecals(f, 0, 12, 0, 6, 0.8, false);
    this.prop('sofa_03', f, 42, 0.7, 0); this.prop('chinese_tea_table', f, 42, 2.1, 0); this.prop('chinese_armchair', f, 44.3, 2.2, -1.2);
    this.prop('wine_bottles_01', f, 42, 2.1, 0.2, { y: 0.573, scale: 0.6, collide: false }); this.prop('vintage_grandfather_clock_01', f, 47.6, 5.4, -Math.PI / 2);
    this.scatterRoomDecals(f, 36, 48, 0, 6, 0.8, false);
    this.prop('dining_table', f, 3, 15, Math.PI / 2); for (let i = 0; i < 4; i++) this.prop('dining_chair_02', f, 3 + (i % 2 ? 0.8 : -0.8), 14.3 + Math.floor(i / 2) * 1.3, (i % 2 ? -1 : 1) * Math.PI / 2);
    this.chandelier(f, 3, 15, 1, 0.9, false); this.scatterRoomDecals(f, 0, 6, 12, 18, 0.8, false);
    this.linen(f, 2);
    this.prop('chinese_sofa', f, 0.7, 25, Math.PI / 2); this.prop('worn_metal_rack', f, 3.5, 27.4, Math.PI); this.prop('ornate_mirror_01', f, 0.04, 23.4, Math.PI / 2, { y: 1.9, scale: 1.3, collide: false });
    this.scatterRoomDecals(f, 0, 6, 22, 28, 0.8, false);
    this.office(f, 42, W, 12, 18, 22, { back: -1 });
  }

  // ======================= 客房樓層共用的房間表 =======================
  guestFloor(f, o) {
    const n = (i) => `${f}${String(i).padStart(2, '0')}`;
    const g = (a0, a1, flip, i, extra = {}) => ({ a0, a1, door: flip ? a1 - 2.9 : a0 + 2.9, key: 'r' + n(i), flip, num: n(i), ...extra });
    const s = (a0, a1, flip, i, extra = {}) => ({ a0, a1, door: flip ? a1 - 4.6 : a0 + 4.6, key: 'r' + n(i), flip, num: n(i), suite: true, ...extra });
    return {
      S: [s(0, 12, true, 6, o.S?.[0]), g(12, 18, false, 5, o.S?.[1]), g(18, 24, true, 4, o.S?.[2]), g(24, 30, false, 3, o.S?.[3]), g(30, 36, true, 2, o.S?.[4]), s(36, 48, false, 1, o.S?.[5])],
      N: [s(0, 12, true, 9, o.N?.[0]), g(12, 18, false, 10, o.N?.[1]), g(18, 24, true, 11, o.N?.[2]), g(24, 30, false, 12, o.N?.[3]), g(30, 36, true, 13, o.N?.[4]), s(36, 48, false, 14, o.N?.[5])],
      W: [{ a0: 6, a1: 12, kind: 'stairA', open: [9, 5.4] }, g(12, 18, false, 8, o.W?.[0]), { a0: 18, a1: 22, door: 19.2, key: 'linen' + f, metal: true, win: [] }, o.Wc || g(22, 28, true, 7)],
      E: [{ a0: 6, a1: 12, kind: 'elev', open: [9, 5.2] }, g(12, 18, false, 15, o.E?.[0]), { a0: 18, a1: 22, door: 19.2, key: 'wc' + f, win: [{ a: 20, w: 1.0, sill: 1.7, h: 0.7 }] }, { a0: 22, a1: 28, kind: 'stairB', open: [25, 5.4] }],
    };
  }
  furnishGuests(f, c, o = {}) {
    let seed = f * 10;
    for (const side of ['S', 'N', 'W', 'E']) for (const rm of c[side]) {
      if (!rm.num || rm.skipFurnish) continue;
      const F = this.frame(side, rm.a0, rm.a1, rm.flip);
      const opt = { id: rm.num, floor: o.floor, wall: o.wall, ...(rm.opt || {}) };
      if (rm.suite) this.suite(f, F, ++seed, opt); else this.guest(f, F, ++seed, opt);
      // 門牌
      const sd = SIDE[side], [px, pz] = sd.ax === 'x' ? [rm.door + 0.75, sd.at + (side === 'S' ? 0.11 : -0.11)] : [sd.at + (side === 'W' ? 0.11 : -0.11), rm.door + 0.75];
      this.wallText(f, rm.num, px, 1.55, pz, yawOf(side === 'S' ? [0, 1] : side === 'N' ? [0, -1] : side === 'W' ? [1, 0] : [-1, 0]), 0.2, '#c9a85a');
    }
  }

  // ======================= 3F：客房（新娘的房間 312） =======================
  floor3() {
    const f = 3, r = rng(303);
    const c = this.guestFloor(f, {
      S: [{ opt: { chaos: true } }, {}, { link: { a: 0.8, key: 'link3' }, opt: { noTV: true } }, { opt: { noTV: true } }, { opt: { lit: 'flicker' } }, {}],
      N: [{}, {}, {}, { opt: { tvAnchor: true } }, { locked: true }, { opt: { chaos: true } }],
    });
    c.S[2].link = { a: 0.75 + 0.0, key: 'link3' }; // 304↔303：靠窗的連通門（d≈5.25 → z=0.75）
    c.wall = 'hJacq'; c.lower = 'hWain';
    this.ring(f, c);
    this.furnishGuests(f, c, { floor: 'hCarpet' });
    this.stair(f, 'A', 'open', { lamp: 'flicker', junk: 'bags', hand: true }); this.stairHall(f, 'A');
    this.stair(f, 'B', 'blocked', { lamp: 'off' }); this.stairHall(f, 'B');
    this.elevatorHall(f, {}); this.restroom(f, 3); this.linen(f, 3);
    this.note(f, 2.6, 0.62, 21.0, 'n4');
    this.corridor(f, { lit: ['S27', 'E22'], flick: 'E22', cart: [37.6, 7.4, Math.PI / 2] });
    this.blockX(f, 24.0, true, 31); this.blockX(f, 18.0, false, 32);
    this.anchors.ghostSpots.push({ floor: f, pos: new THREE.Vector3(9, f * FH + 0.3, 7.2), trigger: (p) => p.x > 26 && p.x < 33 && p.z > 6 && p.z < 8.4, yaw: Math.PI / 2 });
    const rm = this.rooms[f].find((x) => x.id === '312'); if (rm) this.note(f, ...(() => { const [x, z] = rm.F.L(0.32, 3.3); return [x, 0.79, z]; })(), 'n3');
    this.anchors.knockDoors.push(this.doors.r313); this.anchors.dissolveDoors.push(this.doors.r310);
    void r;
  }

  // ======================= 4F：客房（綠色樓層） =======================
  floor4() {
    const f = 4;
    const c = this.guestFloor(f, {
      S: [{}, { opt: { chaos: true } }, { locked: true }, {}, { opt: { tvAnchor: true } }, { opt: { lit: 'flicker' } }],
      N: [{ opt: { chaos: true } }, {}, {}, { locked: true }, {}, {}],
      W: [{ opt: { chaos: true } }], E: [{}],
    });
    c.wall = 'hJacqG'; c.lower = 'hWain'; c.boardSome = 0.3;
    this.ring(f, c);
    this.furnishGuests(f, c, { floor: 'hCarpetG', wall: 'hJacqG' });
    this.stair(f, 'A', 'blocked', { lamp: 'off', junk: 'chairs' }); this.stairHall(f, 'A');
    this.stair(f, 'B', 'blocked', { lamp: 'off' }); this.stairHall(f, 'B');
    this.elevatorHall(f, { special: { 2: true } }); this.restroom(f, 4); this.linen(f, 4);
    this.corridor(f, { carpet: 'hCarpetG', lit: ['N27', 'W18'], flick: 'N27', consoles: [[39.85, 21.4, -Math.PI / 2]] });
    this.blockX(f, 17.0, true, 41); this.blockX(f, 31.0, true, 42, 'tables');
    // 電梯 2 號：卡在 4F 與 3F 之間，車廂頂和 4F 地板齊平；門要等任務完成才打開
    this.elev4 = { leaves: this.slidingDoors(f, 10.5) };
    this.kb(f, 'rustyK', 45.6, 47.95, 0.002, 0.012, 9.25, 11.85, { solid: false, uv: 1 });
    this.kb(f, 'rustyK', 46.3, 47.1, 0.012, 0.06, 10.1, 10.9, { solid: false, uv: 1 }); // 逃生蓋
    for (const z of [9.9, 10.5, 11.1]) { const cab = this.mesh(new THREE.CylinderGeometry(0.02, 0.02, FH * 2.2, 6), this.ctx.M.rusty); this.add(f, cab, 46.7, FH * 1.1, z, 0, false); }
    { const lad = P.metalLadder(this.ctx.M, this.ctx.B, FH + 1.3); this.add(f, lad, 47.82, 0, 10.5, -Math.PI / 2, false); }
    this.lightSpot(f, 46.8, 2.6, 10.5, 0x9ab0c0, 0.4, 'flicker', 4);
    this.ctx.world.addBox(45.6, 48, f * FH, f * FH + 0.02, 9.2, 11.9, 'prop', false);
    // 爬梯子：電梯車廂頂 → 5F（門被撬開一半）
    const y4 = 4 * FH, y5 = 5 * FH;
    this.ctx.interact.add({ type: 'climb', pos: new THREE.Vector3(47.6, y4 + 1.4, 10.5), floor: f, label: '爬上去', icon: 'climb', size: 0.9, reach: 2.4, cond: (p) => p.x > 45.65,
      action: () => this.ctx.climb({ points: [[46.6, y4, 10.5], [47.35, y4, 10.5], [47.35, y4 + 1.6, 10.5], [47.35, y5 + 0.25, 10.5], [46.3, y5, 10.5], [45.0, y5, 10.5]], heights: [1.55, 1.5, 1.4, 1.3, 1.2, 1.4, 1.55], duration: 4.2, yaw: Math.PI / 2, done: 'climbed5' }) });
    this.ctx.interact.add({ type: 'climb', pos: new THREE.Vector3(45.5, y5 + 1.0, 10.5), floor: 5, label: '爬下去', icon: 'climb', size: 0.9, reach: 2.2, cond: (p) => p.x < 45.4,
      action: () => this.ctx.climb({ points: [[45.0, y5, 10.5], [46.3, y5, 10.5], [47.35, y5 + 0.25, 10.5], [47.35, y4 + 1.6, 10.5], [47.35, y4, 10.5], [46.6, y4, 10.5]], heights: [1.55, 1.4, 1.2, 1.3, 1.4, 1.5, 1.55], duration: 3.6, yaw: -Math.PI / 2 }) });
    this.climbEdge = [[46.6, y4, 10.5], [45.0, y5, 10.5]];
    // 4F 走廊盡頭被拖行的痕跡
    this.decalFloor(DECAL.drag, f, 40.8, 15, 0.8, 4, 0);
  }

  // ======================= 5F：員工區、總經理辦公室 =======================
  floor5() {
    const f = 5, k = this.kit, B = this.ctx.B, X = this.X, r = rng(505);
    this.ring(f, {
      wall: 'wallC', lower: 'hWain',
      S: [
        { a0: 0, a1: 12, door: 10.4, key: 'lock5', win: [3, 9] },
        { a0: 12, a1: 18, door: 15, key: 'hk5' },
        { a0: 18, a1: 24, door: 21, key: 'acct5', link: { a: 1.0, key: 'link5' } },
        { a0: 24, a1: 30, door: 26, key: 'hr5' },
        { a0: 30, a1: 36, door: 33, key: 'store5', metal: true },
        { a0: 36, a1: 48, door: 40.6, key: 'gm5', win: [39, 45] },
      ],
      N: [
        { a0: 0, a1: 12, door: 10.4, key: 'canteen5', win: [3, 9] },
        { a0: 12, a1: 24, door: 14.2, dw: 1.4, key: 'lounge5', glass: true, win: [15, 21] },
        { a0: 24, a1: 30, door: 27, key: 'cctv5' },
        { a0: 30, a1: 36, door: 33, key: 'store5n', locked: true, metal: true },
        { a0: 36, a1: 48, door: 37.6, key: 'uniform5', win: [39, 45] },
      ],
      W: [{ a0: 6, a1: 12, kind: 'stairA', open: [9, 5.4] }, { a0: 12, a1: 18, door: 14.9, key: 'off5w' }, { a0: 18, a1: 22, door: 19.2, key: 'linen5', metal: true, win: [] }, { a0: 22, a1: 28, door: 24.9, key: 'dorm5' }],
      E: [{ a0: 6, a1: 12, kind: 'elev', open: [9, 5.2] }, { a0: 12, a1: 18, door: 14.9, key: 'eng5' }, { a0: 18, a1: 22, door: 19.2, key: 'wc5', win: [{ a: 20, w: 1.0, sill: 1.7, h: 0.7 }] }, { a0: 22, a1: 28, kind: 'stairB', open: [25, 5.4] }],
      court: { CS: [11.2, 14.8, 18.4, 22.0, 25.6, { a: 30, w: 1.1, sill: 0, h: 2.1, door: true }, 34.0, 36.8] },
    });
    this.stair(f, 'A', 'blocked', { lamp: 'off' }); this.stairHall(f, 'A');
    this.stair(f, 'B', 'blocked', { lamp: 'off', junk: 'bags' }); this.stairHall(f, 'B');
    this.elevatorHall(f, { special: { 2: true } }); this.restroom(f, 5); this.linen(f, 5);
    // 電梯 2 號：門被撬開一半，井道往下看得到卡住的車廂頂
    this.slidingDoors(f, 10.5, 0.32);
    this.solid(f, 45.5, 10.5, 0.2, 1.15, 2.3);
    this.corridor(f, { carpet: 'hCarpetG', lit: ['W13', 'S11'], flick: 'S11' });
    this.blockX(f, 38.6, true, 51); // 東南角坍塌：從電梯出來只能往北繞一大圈
    // 逃生門（中庭逃生梯）：門上纏著鐵鍊，任務完成才打開
    this.fireDoor5 = this.fireDoor(f, 30);
    // ---- 員工更衣室、房務部、會計室（連通）、人事室、倉庫、總經理秘書室 ----
    this.lockerRoom(f, 0, 12, 0, 6, 51);
    this.office(f, 12, 18, 0, 6, 52); this.office(f, 18, 24, 0, 6, 53); this.office(f, 24, 30, 0, 6, 54);
    this.storage(f, 30, 36, 0, 6, 55, { kind: 'linen' });
    { // 總經理辦公室（何振邦）
      k.overlay(f, 'hParquet', 36.1, 47.9, 0.1, 5.9, { uv: 2.2 });
      this.prop('metal_office_desk', f, 44.4, 2.6, Math.PI / 2); this.prop('ArmChair_01', f, 45.6, 2.6, -Math.PI / 2);
      this.prop('wooden_bookshelf_worn', f, 47.6, 4.6, -Math.PI / 2); this.prop('wooden_bookshelf_worn', f, 47.6, 0.9, -Math.PI / 2);
      this.prop('chinese_sofa', f, 38.4, 0.7, 0); this.prop('CoffeeTable_01', f, 38.4, 2.0, 0.2, { scale: 0.7 });
      this.prop('fancy_picture_frame_02', f, 47.85, 2.6, -Math.PI / 2, { y: 1.9, scale: 2.0, collide: false });
      this.note(f, 44.3, 0.8, 2.2, 'n5'); this.prop('office_notepads', f, 44.5, 3.1, 0.2, { y: 0.79, collide: false });
      const ph = P.rotaryPhone(B, true); this.add(f, ph, 44.3, 0.79, 3.4, Math.PI / 2 + 0.3);
      this.scatterRoomDecals(f, 36, 48, 0, 6, 0.7, false); this.papers(f, 37, 47, 1, 5, 12);
    }
    // ---- 員工餐廳、員工休息室（紅蠟燭的桌子）、監視器室、制服間 ----
    this.cafeteria(f, 0, 12, 28, D, 56); this.kitchen(f, 0, 12, 28, D, 57);
    {
      k.overlay(f, 'hWoodFloor', 12.1, 23.9, 28.1, 33.9, { uv: 2.4 });
      this.prop('Sofa_01', f, 13.2, 33.3, Math.PI); this.prop('ArmChair_01', f, 15.5, 31.6, -2.2); this.prop('CoffeeTable_01', f, 13.4, 31.6, 0.1);
      this.prop('television_02', f, 12.5, 29.4, Math.PI / 2, { y: 0.55 }); this.prop('side_table_01', f, 12.5, 29.4, 0);
      this.bar2(f, 23.28, 23.9, 30.3, 32.7);
      this.put(f, Q.fridge(X, B, 0.6), 23.5, 33.2, -Math.PI / 2, [0.7, 0.7, 1.7]);
      this.prop('dining_table', f, 18.5, 31.0, 0); for (let i = 0; i < 4; i++) this.prop('dining_chair_02', f, 17.9 + (i % 2) * 1.2, 31 + (i < 2 ? -0.8 : 0.8), (i < 2 ? 0 : Math.PI) + (r() - 0.5) * 0.6);
      this.prop('standing_chalkboard_01', f, 21.6, 28.6, Math.PI + 0.3); this.note(f, 18.0, 0.87, 30.6, 'n10');
      this.prop('wall_clock', f, 18, 33.84, Math.PI, { y: 2.3, collide: false });
      this.scatterRoomDecals(f, 12, 24, 28, D, 0.8, true); this.papers(f, 13, 23, 29, 33, 10);
    }
    { // 監視器室：一整面螢幕
      for (let i = 0; i < 4; i++) { const tv = this.prop('Television_01', f, 25 + i * 1.2, 33.5, Math.PI, { y: 0.95, scale: 0.8, collide: false }); if (i === 1 && tv) this.anchors.tvs.push({ floor: f, obj: tv, pos: new THREE.Vector3(26.2, f * FH + 1.15, 33.5), yaw: Math.PI, scale: 0.8 }); }
      this.kb(f, 'hWain', 24.4, 29.6, 0, 0.95, 33.2, 33.9, { uv: 1.3 });
      this.prop('metal_office_desk', f, 27, 31.5, Math.PI); this.prop('SchoolChair_01', f, 27, 30.6, 0.2);
      this.scatterRoomDecals(f, 24, 30, 28, D, 0.8, true);
    }
    this.storage(f, 30, 36, 28, D, 58, { kind: 'linen' });
    for (let i = 0; i < 4; i++) this.prop('worn_metal_rack', f, 38 + i * 2.4, 33.5, Math.PI); this.put(f, Q.linenCart(X, B, 21), 44, 30, 0.4, [0.9, 0.6, 1.1]);
    this.scatterRoomDecals(f, 36, 48, 28, D, 0.8, false);
    // 西翼辦公室、員工宿舍；東翼工務室
    this.prop('metal_office_desk', f, 1.0, 15.0, Math.PI / 2); this.prop('SchoolChair_01', f, 1.9, 15.2, -Math.PI / 2 + 0.3);
    this.prop('drawer_cabinet', f, 0.45, 12.7, Math.PI / 2); this.prop('wooden_bookshelf_worn', f, 3.0, 17.65, Math.PI);
    this.prop('desk_lamp_arm_01', f, 0.9, 14.4, 1.2, { y: 0.79, collide: false }); this.papers(f, 0.5, 5.5, 12.5, 17.5, 12); this.scatterRoomDecals(f, 0, 6, 12, 18, 0.8, true);
    this.put(f, Q.bunkBed(X, B, this.ctx.M), 1.0, 23.2, Math.PI / 2, [2.1, 1.0, 1.8]); this.put(f, Q.bunkBed(X, B, this.ctx.M), 1.0, 26.6, Math.PI / 2, [2.1, 1.0, 1.8]);
    this.prop('painted_wooden_nightstand', f, 0.4, 24.9, Math.PI / 2); this.prop('vintage_suitcase', f, 3.6, 27.2, 0.2, { scale: 0.5 });
    this.scatterRoomDecals(f, 0, 6, 22, 28, 1, true);
    this.prop('metal_tool_chest', f, 47.4, 13, -Math.PI / 2); this.prop('steel_frame_shelves_01', f, 47.6, 16.2, -Math.PI / 2); this.prop('tool_cart', f, 45, 15.5, 0.6); this.prop('power_box_01', f, 47.85, 14.6, -Math.PI / 2, { y: 1.4, collide: false });
    this.scatterRoomDecals(f, 42, 48, 12, 18, 1, false);
    this.anchors.ghostSpots.push({ floor: f, pos: new THREE.Vector3(7.2, f * FH + 0.3, 20), trigger: (p) => p.x < 8.4 && p.z < 12 && p.z > 9, yaw: 0 });
  }
  /** 中庭逃生門（5F／6F），回傳門的資料 */
  fireDoor(f, x) {
    const z = 8.55, g = new THREE.Group(), m = this.ctx.M.rustyPaint || this.ctx.M.rusty;
    const leaf = this.mesh(new THREE.BoxGeometry(1.06, 2.08, 0.05), m); leaf.position.set(0.53, 1.04, 0); g.add(leaf);
    const bar = this.mesh(new THREE.BoxGeometry(0.8, 0.05, 0.06), this.ctx.B.chrome); bar.position.set(0.55, 1.0, -0.06); g.add(bar);
    const pivot = new THREE.Group(); pivot.position.set(x - 0.53, f * FH, z); pivot.add(g); this.ctx.groups[f].add(pivot);
    for (const s of [-1, 1]) this.kb(f, 'frame', x + s * 0.6 - 0.06, x + s * 0.6 + 0.06, 0, 2.18, z - 0.16, z + 0.16, { solid: false, uv: 1 });
    const box = this.ctx.world.addBox(x - 0.55, x + 0.55, f * FH, f * FH + 2.2, z - 0.1, z + 0.1, 'prop');
    this.exitSign(f, x, 2.45, z - 0.17, Math.PI);
    return { pivot, box, x, z };
  }

  // ======================= 6F：燒毀的套房層、行政辦公室（鑰匙）、往頂樓的 D 梯 =======================
  floor6() {
    const f = 6, k = this.kit, B = this.ctx.B, r = rng(606);
    const g = (a0, a1, flip, num, x = {}) => ({ a0, a1, door: flip ? a1 - 2.9 : a0 + 2.9, key: 'r' + num, flip, num, ...x });
    const su = (a0, a1, flip, num, x = {}) => ({ a0, a1, door: flip ? a1 - 4.6 : a0 + 4.6, key: 'r' + num, flip, num, suite: true, ...x });
    const c = {
      S: [su(0, 12, true, '601', { opt: { chaos: true } }), g(12, 18, false, '602', { opt: { burnt: true } }), g(18, 24, true, '603', { locked: true, opt: { burnt: true } }),
        { a0: 24, a1: 36, door: 30.6, key: 'r606', win: [27, 33] }, su(36, 48, false, '608')],
      N: [su(0, 12, true, '611', { opt: { chaos: true } }), { a0: 12, a1: 24, door: 14.2, dw: 1.4, key: 'lounge6', glass: true, win: [15, 21] }, g(24, 30, false, '612', { opt: { burnt: true } }),
        { a0: 30, a1: 36, door: 31.5, key: 'sec6', link: { a: 33.0, key: 'link6' } }, { a0: 36, a1: 48, door: 40.6, key: 'exec6', win: [39, 45] }],
      W: [{ a0: 6, a1: 12, kind: 'stairA', open: [9, 5.4] }, g(12, 18, false, '607'), { a0: 18, a1: 22, door: 19.2, key: 'linen6', metal: true, win: [] }, { a0: 22, a1: 28, kind: 'stairC', win: [] }],
      E: [{ a0: 6, a1: 12, kind: 'elev', open: [9, 5.2] }, g(12, 18, false, '615'), { a0: 18, a1: 22, door: 19.2, key: 'wc6', win: [{ a: 20, w: 1.0, sill: 1.7, h: 0.7 }] }, { a0: 22, a1: 28, kind: 'stairB', open: [25, 5.4] }],
      wall: 'hJacq', lower: 'hWain', boardSome: 0.6, skip: [['z', 6, 22, 28]],
      court: { CS: [11.2, 14.8, 18.4, 22.0, 25.6, 29.2, 33.0, { a: 38, w: 1.1, sill: 0, h: 2.1, door: true }] },
    };
    this.ring(f, c);
    this.furnishGuests(f, c, { floor: 'hCarpet' });
    // D 梯（往頂樓）：走廊上的鐵門要鑰匙
    k.wall(f, 'z', 6, 22, 28, { mat: 'hJacq', lower: 'hWain', openings: [{ a: 23.0, w: 1.1, h: 2.15 }] });
    const roofDoor = this.door('roofDoor', { floor: f, axis: 'z', at: 6, a: 23.0, w: 1.1, into: -1, locked: true, metal: true, glass: false });
    roofDoor.needsKey = true;
    this.stair(f, 'C', 'open', { lamp: 'on', junk: 'bags' }); this.stairHall(f, 'C');
    this.lightSpot(f, 3, 2.4, 25, 0xffc890, 0.6, 'on', 5);
    // A／B 梯：那晚被鐵鍊鎖住的防火門（現在還鎖著）
    this.stairTop(f, 'A'); this.stairTop(f, 'B'); this.stairHall(f, 'A'); this.stairHall(f, 'B');
    this.chainGate(f, 'z', 5.9, 6.3, 11.7); this.chainGate(f, 'z', 42.1, 22.3, 27.7);
    for (let i = 0; i < 4; i++) this.decalWall(DECAL.scratch, f, 'z', 6.12, 1, 7 + r() * 4, 0.9 + r() * 0.8, 0.8, 0.8, r() * 6);
    this.elevatorHall(f, {}); this.restroom(f, 6); this.linen(f, 6);
    this.corridor(f, { lit: ['S38'], flick: 'S38' });
    for (let i = 0; i < 12; i++) this.decalWall(DECAL.soot, f, 'x', 6.12, 1, 22 + r() * 16, 2.0, 2.4, 2.0, r() * 6);
    for (let i = 0; i < 10; i++) this.decalFloor(DECAL.soot, f, 22 + r() * 16, 6.4 + r() * 1.8, 1.8, 1.8, r() * 6);
    this.blockX(f, 33.0, false, 61, 'hotel');
    this.fireDoor6 = this.fireDoor(f, 38);
    this.fireDoor6.pivot.rotation.y = 1.4; this.fireDoor6.box.minY = this.fireDoor6.box.maxY = -1000; this.ctx.world.rehash?.(this.fireDoor6.box);
    // ---- 606 蜜月套房（起火點）x24～36 ----
    {
      k.overlay(f, 'hParquet', 24.1, 35.9, 0.1, 5.9, { uv: 2.2 });
      this.prop('GothicBed_01', f, 34.8, 2.8, -Math.PI / 2 + 0.1);
      for (const z of [1.6, 4.0]) this.prop('ClassicNightstand_01', f, 35.6, z, -Math.PI / 2);
      this.prop('chinese_cabinet', f, 24.6, 1.0, Math.PI / 2, { tilt: [0.12, 0] });
      this.prop('chinese_console_table', f, 24.3, 3.8, Math.PI / 2); this.prop('ornate_mirror_01', f, 24.03, 3.8, Math.PI / 2, { y: 1.75, scale: 1.5, collide: false });
      this.prop('sofa_03', f, 28.5, 0.7, 0, { tilt: [0, 0.08] }); this.prop('WoodenTable_01', f, 31.0, 1.2, 0);
      this.drape(f, 27, 0.24, 0, 1.0, 2.55, 61); this.drape(f, 33, 0.24, 0, 1.0, 2.55, 62);
      { const g = new THREE.PlaneGeometry(1.2, 0.9, 10, 8).rotateX(-Math.PI / 2), p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setY(i, 0.01 + Math.abs(Math.sin(p.getX(i) * 6) * Math.cos(p.getZ(i) * 5)) * 0.05); g.computeVertexNormals();
        const veil = this.mesh(g, new THREE.MeshStandardMaterial({ color: 0xe8e2d4, roughness: 0.8, transparent: true, opacity: 0.85, side: THREE.DoubleSide })); this.add(f, veil, 30.6, 0, 4.6, 0.4, false); }
      this.add(f, P.rubble(this.ctx.kM, 18, 3.0, 2.2, 0.9, 66), 32.0, 0, 3.2); this.solid(f, 32.0, 3.2, 2.0, 1.2, 0.6);
      this.add(f, P.hangingWires(B, 5, 1.8, 61), 32, CEIL, 3); this.ceilingDebris(f, 25, 35, 1, 5, 8);
      for (let i = 0; i < 14; i++) this.decalFloor(DECAL.soot, f, 24.8 + r() * 10.4, 0.6 + r() * 4.8, 1.5 + r() * 2, 1.5 + r() * 2, r() * 6);
      for (let i = 0; i < 8; i++) this.decalWall(DECAL.soot, f, 'x', 0.02, 1, 25 + r() * 10, 1.4 + r() * 1.2, 2.6, 2.4, r() * 6);
      for (let i = 0; i < 12; i++) this.ctx.decals.add(DECAL.soot, f, new THREE.Vector3(24.5 + r() * 11, f * FH + CEIL - 0.02, 0.5 + r() * 5), 'y-', 2.5, 2.5, r() * 6);
      const ph = P.rotaryPhone(B, true); this.add(f, ph, 35.6, 0.7, 1.6, -Math.PI / 2 + 0.3); this.anchors.phones.push({ floor: f, obj: ph, pos: new THREE.Vector3(35.6, f * FH + 0.8, 1.6) });
      this.lightSpot(f, 30, 1.0, 3.0, 0xff7a3a, 0.7, 'flicker', 6);
      this.anchors.ghostSpots.push({ floor: f, pos: new THREE.Vector3(34.6, f * FH + 0.3, 5.2), trigger: (p) => p.x > 29 && p.x < 32 && p.z < 6, yaw: Math.PI });
      this.scatterRoomDecals(f, 24, 36, 0, 6, 0.6, false);
    }
    // ---- 行政酒廊 x12～24（北） ----
    {
      k.overlay(f, 'hParquet', 12.1, 23.9, 28.1, 33.9, { uv: 2.2 });
      this.kb(f, 'hWain', 12.6, 13.3, 0, 1.08, 29.5, 33.5, { uv: 1.5 }); this.kb(f, 'hMarble', 12.5, 13.4, 1.08, 1.13, 29.4, 33.6, { solid: false, uv: 1 });
      for (let i = 0; i < 3; i++) this.prop('bar_chair_round_01', f, 13.9, 30.0 + i * 1.3, r() * 6);
      for (let i = 0; i < 3; i++) { const x = 16.5 + i * 2.6; this.prop('coffee_table_round_01', f, x, 31.4, 0); this.prop('chinese_sofa', f, x, 33.3, Math.PI); }
      this.prop('wooden_bookshelf_worn', f, 23.6, 30, -Math.PI / 2); this.prop('vintage_grandfather_clock_01', f, 23.6, 32.6, -Math.PI / 2);
      this.chandelier(f, 18, 31, 3, 1.2, 'flicker'); this.xi(f, 18, 1.9, 33.86, Math.PI, 0.8, 0.5);
      this.scatterRoomDecals(f, 12, 24, 28, D, 0.7, false); this.papers(f, 14, 23, 29, 32, 10);
    }
    // ---- 秘書室（x30～36）＋行政辦公室（x36～48，何振邦的信與頂樓鑰匙） ----
    this.office(f, 30, 36, 28, D, 63);
    {
      k.overlay(f, 'hParquet', 36.1, 47.9, 28.1, 33.9, { uv: 2.2 });
      this.prop('metal_office_desk', f, 42, 31.6, Math.PI); this.prop('ArmChair_01', f, 42, 32.8, Math.PI);
      this.prop('wooden_bookshelf_worn', f, 38.6, 33.5, Math.PI); this.prop('wooden_bookshelf_worn', f, 40.0, 33.5, Math.PI);
      this.prop('vintage_cabinet_01', f, 47.5, 30.5, -Math.PI / 2); this.prop('chinese_sofa', f, 44.0, 28.7, 0);
      this.prop('vintage_telephone_wall_clock', f, 47.85, 32.6, -Math.PI / 2, { y: 1.8, collide: false });
      this.prop('fancy_picture_frame_02', f, 42, 33.82, Math.PI, { y: 1.9, scale: 2.2, collide: false });
      const ph = P.rotaryPhone(B, true); this.add(f, ph, 43.2, 0.79, 31.5, Math.PI + 0.3); this.anchors.phones.push({ floor: f, obj: ph, pos: new THREE.Vector3(43.2, f * FH + 0.9, 31.5) });
      this.note(f, 41.3, 0.8, 31.4, 'n7');
      const key = new THREE.Mesh(new THREE.TorusGeometry(0.02, 0.006, 6, 14), new THREE.MeshStandardMaterial({ color: 0x8a6a2a, metalness: 1, roughness: 0.4 }));
      key.add(new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.008, 0.012), key.material).translateX(0.05));
      const tag = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.004, 0.08), this.hm.red); tag.position.set(-0.04, 0, 0); key.add(tag);
      key.rotation.x = -Math.PI / 2; this.add(f, key, 42.4, 0.795, 31.3, 0, false);
      this.ctx.interact.add({ type: 'key', pos: new THREE.Vector3(42.4, f * FH + 0.8, 31.3), floor: f, label: '拿起鑰匙', icon: 'hand', size: 0.25, reach: 2.0, mesh: key, action: (it) => { it.enabled = false; key.visible = false; this.ctx.onEvent('key'); } });
      this.prop('office_notepads', f, 42.8, 31.8, 0.2, { y: 0.79, collide: false }); this.prop('desk_lamp_arm_01', f, 41.2, 31.9, 0.4, { y: 0.79, collide: false });
      this.papers(f, 37, 47, 29, 32.5, 14); this.scatterRoomDecals(f, 36, 48, 28, D, 0.7, false);
    }
    this.anchors.knockDoors.push(this.doors.r603); this.anchors.dissolveDoors.push(this.doors.r601);
  }

  // ======================= 頂樓：一圈屋頂、水塔、巨型招牌下的結局 =======================
  roof() {
    const f = ROOF, k = this.kit, B = this.ctx.B, r = rng(707), H = 2.9;
    // 外側女兒牆＋中庭側矮牆
    for (const [ax, at, a0, a1] of [['x', -0.15, -0.3, W + 0.3], ['x', D + 0.15, -0.3, W + 0.3], ['z', -0.15, 0, D], ['z', W + 0.15, 0, D]]) k.wall(f, ax, at, a0, a1, { mat: 'conc', h: 1.1, t: 0.3 });
    k.wall(f, 'x', CY.z0 - 0.15, CY.x0 - 0.3, CY.x1 + 0.3, { mat: 'conc', h: 1.1, t: 0.3 }); k.wall(f, 'x', CY.z1 + 0.15, CY.x0 - 0.3, CY.x1 + 0.3, { mat: 'conc', h: 1.1, t: 0.3 });
    k.wall(f, 'z', CY.x0 - 0.15, CY.z0, CY.z1, { mat: 'conc', h: 1.1, t: 0.3 }); k.wall(f, 'z', CY.x1 + 0.15, CY.z0, CY.z1, { mat: 'conc', h: 1.1, t: 0.3 });
    // D 梯屋突（樓梯從 6F 上來，出口朝東）
    k.wall(f, 'x', 22, 0, 6.6, { mat: 'conc', h: H }); k.wall(f, 'x', 28, 0, 6.6, { mat: 'conc', h: H });
    k.wall(f, 'z', 6.5, 22, 28, { mat: 'conc', h: H, openings: [{ a: 26.4, w: 1.4, h: 2.2 }] });
    this.kb(f, 'roof', -0.2, 6.8, H, H + 0.15, 21.8, 28.2, { solid: false, uv: 3 }); this.kb(f, 'concCeil', 0, 6.5, H - 0.05, H, 22, 28, { solid: false, uv: 3 });
    this.stairTop(f, 'C');
    k.overlay(f, 'roof', 5.6, 6.4, 22.1, 27.9, { uv: 3 });
    this.lightSpot(f, 5.8, 2.4, 25, 0xffc890, 0.7, 'on', 5);
    // 水塔、空調箱、晾衣繩、衛星天線、雜物
    const tower = P.waterTower(this.ctx.kM, B); this.add(f, tower, 44.5, 0, 30.5, 0, false); this.solid(f, 44.5, 30.5, 3, 3, 6);
    for (const [x, z] of [[3.5, 3.5], [44.5, 3.5], [3.5, 31]]) { this.prop('modular_airduct_rectangular_01', f, x, z, r() * 3, { y: 0.6, scale: 0.8, cull: false }); this.solid(f, x, z, 1.6, 1.6, 1.4); }
    this.prop('utility_box_01', f, 46.4, 16, -Math.PI / 2, { scale: 1.4 }); this.prop('portable_generator', f, 45.2, 20.5, 0.3);
    for (let i = 0; i < 5; i++) this.prop('trashbag', f, 1 + r() * 4, 12 + r() * 6, r() * 6, { collide: false });
    { const rope = this.mesh(new THREE.CylinderGeometry(0.006, 0.006, 12, 6).rotateZ(Math.PI / 2), B.chrome); this.add(f, rope, 24, 1.9, 31.2, 0, false);
      for (const x of [18, 30]) { const pst = this.mesh(new THREE.CylinderGeometry(0.03, 0.03, 1.95, 8), this.ctx.M.rusty); this.add(f, pst, x, 0.97, 31.2, 0, false); this.solid(f, x, 31.2, 0.1, 0.1, 1.9); }
      for (let i = 0; i < 4; i++) { const g = new THREE.PlaneGeometry(1.4, 1.5, 8, 8), p = g.attributes.position; for (let j = 0; j < p.count; j++) p.setZ(j, Math.sin(p.getX(j) * 4 + i) * 0.08); g.computeVertexNormals(); g.translate(0, -0.75, 0);
        const sh = this.mesh(g, this.hm.clothDirty); sh.material.side = THREE.DoubleSide; this.add(f, sh, 19.5 + i * 2.6, 1.9, 31.2, (r() - 0.5) * 0.3, false); } }
    for (let i = 0; i < 18; i++) { const x = 1 + r() * 46, z = r() < 0.5 ? 1 + r() * 6.5 : 26.5 + r() * 6.5; this.decalFloor(i % 3 ? DECAL.puddle : DECAL.stain, f, x, z, 1 + r() * 3, 1 + r() * 3, r() * 6); }
    this.prop('plastic_monobloc_chair_01', f, 40.5, 5.8, 2.6); this.prop('metal_trash_can', f, 41.2, 6.6, 0.3);
    // 一排分離式冷氣室外機、破木梯、舊床墊與椅子
    for (const [x, z, ry] of [[15.0, 26.2, 0], [16.4, 26.2, 0.05], [17.8, 26.2, 0], [33.0, 26.2, -0.06], [34.4, 26.2, 0], [41.0, 12.0, Math.PI / 2], [41.0, 13.4, Math.PI / 2]]) this.prop('exterior_aircon_unit', f, x, z, ry);
    this.prop('wooden_ladder', f, 22.5, 33.2, 0.4); this.prop('propane_tank', f, 36.5, 33.4, 0.2); this.prop('propane_tank', f, 37.0, 33.3, 1.2); this.prop('worn_metal_rack', f, 27, 33.55, Math.PI);
    this.prop('hotel_banquet_chair', f, 21.0, 28.4, 2.2); this.prop('hotel_banquet_chair', f, 28.6, 27.6, 1, { tilt: [1.45, 0], y: 0.22, collide: false }); this.prop('plastic_monobloc_chair_01', f, 3.0, 14.5, 1.1);
    this.prop('wooden_crate_01', f, 12.5, 31.6, 0.4); this.prop('wooden_crate_01', f, 13.2, 32.4, 1.2);
    // ---- 結局：南側招牌底下的長椅與戒指盒 ----
    { const g = new THREE.Group(), wd = this.hm.wood, ir = this.ctx.M.rusty;
      for (let i = 0; i < 4; i++) { const sl = this.mesh(new THREE.BoxGeometry(1.8, 0.04, 0.1), wd); sl.position.set(0, 0.45, -0.18 + i * 0.12); g.add(sl); }
      for (let i = 0; i < 3; i++) { const sl = this.mesh(new THREE.BoxGeometry(1.8, 0.1, 0.035), wd); sl.position.set(0, 0.62 + i * 0.13, -0.26); sl.rotation.x = 0.15; g.add(sl); }
      for (const sx of [-0.8, 0.8]) { const lg = this.mesh(new THREE.BoxGeometry(0.06, 0.45, 0.45), ir); lg.position.set(sx, 0.225, 0); g.add(lg); }
      this.put(f, g, 24, 1.6, 0, [1.9, 0.6, 0.5]); }
    { const box = new THREE.Group(); const b0 = this.mesh(new THREE.BoxGeometry(0.07, 0.04, 0.07), this.hm.velvet); b0.position.y = 0.02; box.add(b0);
      const lid = this.mesh(new THREE.BoxGeometry(0.07, 0.03, 0.07), this.hm.velvet); lid.position.set(0, 0.06, -0.04); lid.rotation.x = -1.2; box.add(lid);
      const ring = this.mesh(new THREE.TorusGeometry(0.014, 0.003, 8, 20), new THREE.MeshStandardMaterial({ color: 0xd8b060, metalness: 1, roughness: 0.2 })); ring.position.set(0, 0.052, 0); box.add(ring);
      this.add(f, box, 24.3, 0.47, 1.6, 0.3, false); }
    const paper = new THREE.Mesh(new THREE.PlaneGeometry(0.21, 0.29), this.ctx.paperMat); paper.rotation.x = -Math.PI / 2; paper.rotation.z = 0.2; this.add(f, paper, 23.7, 0.475, 1.6, 0, false);
    this.prop('vintage_oil_lamp', f, 24.7, 1.6, 0, { y: 0.47, scale: 0.5, collide: false });
    this.lightSpot(f, 14.2, 2.2, 1.0, 0xffb060, 1.6, 'flicker', 9); this.lightSpot(f, 24.7, 0.9, 1.7, 0xffb070, 0.6, 'on', 4);
    this.anchors.ghostSpots.push({ floor: f, pos: new THREE.Vector3(24, f * FH + 0.2, 3.0), trigger: (p) => p.z < 8 && p.x > 9 && p.x < 40, yaw: Math.PI, final: true });
    this.ctx.interact.add({ type: 'final', pos: new THREE.Vector3(24.0, f * FH + 0.5, 1.6), floor: f, label: '打開戒指盒', icon: 'eye', size: 0.4, reach: 2.3, noOcclude: true });
  }

  // ======================= 表面細節 =======================
  surfaces() {
    const S = (this.sd = new SurfaceDetail(this));
    const SIGNS = { 2: '金鳳廳　BALLROOM →', 3: '301－315　客房 →', 4: '401－415　客房 →', 5: '員工專用　STAFF ONLY', 6: '套房　經理室 →' };
    const ringRooms = [[0, 48, 0, 6], [0, 48, 28, 34], [0, 6, 6, 28], [42, 48, 6, 28], [6, 42, 6, 8.4], [6, 42, 25.6, 28], [6, 8.4, 8.4, 25.6], [39.6, 42, 8.4, 25.6]];
    for (let f = 1; f <= 6; f++) {
      S.ceiling(f, ringRooms, { clusters: f === 6 ? 12 : 8, singles: 18 });
      S.debris(f, ringRooms, f === 6 ? 1.2 : 0.8);
      S.floorEdges(f, [{ z: 6, side: 1, x0: 8.4, x1: 39.6 }, { z: 28, side: -1, x0: 8.4, x1: 39.6 }]);
      if (SIGNS[f]) { S.hangingSign(f, 7.2, 14, SIGNS[f], 0); S.hangingSign(f, 40.8, 20, SIGNS[f], Math.PI); }
    }
    const r = rng(4242);
    for (let n = 0; n < 40; n++) this.ctx.decals.add([DECAL.leak, DECAL.mold, DECAL.stain][n % 3], 0, new THREE.Vector3(1 + r() * 46, CEIL, 26 + r() * 7.5), 'y-', 1 + r() * 3, 1 + r() * 3, r() * 6);
    S.debris(0, [[6, 48, 25.6, 28], [12, 24, 28, 34], [0, 12, 28, 34]], 0.6);
    S.build();
  }

  // ======================= 組裝 =======================
  build() {
    this.slabs();
    this.anchors.holes = Object.fromEntries(Object.entries(this.kit.holes).map(([f, l]) => [f, l.filter((h) => (h[1] - h[0]) * (h[3] - h[2]) < 100)])); // 中庭太大不算
    this.floorB1(); this.floor1(); this.floor2(); this.floor3(); this.floor4(); this.floor5(); this.floor6(); this.roof();
    // 樓梯（各樓層的往上梯段）
    this.surfaces();
    this.anchors.exterior = new HotelExterior(this).build();
    this.anchors.extOpen = this.extOpen || [];
    this.snapHangers();
    this.validateDecals();
    this.settleNotes();
    this.anchors.tasks = buildTasks(this);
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
    this.anchors.bodies = bodies.filter(() => Math.random() < 0.5);
    this.anchors.usable = usable;
    const perGroup = new Map();
    this.anchors.swings = swings.filter((s) => { const k = s.obj.parent; const n = perGroup.get(k) || 0; if (n >= 2 || Math.random() > 0.45) return false; perGroup.set(k, n + 1); return true; });
    this.anchors.radios = radios; this.anchors.beds = beds;
    for (const k of ['knockDoors', 'dissolveDoors', 'glassDoors']) this.anchors[k] = this.anchors[k].filter(Boolean);
    const meshes = this.kit.finalize(this.ctx.kitMats, this.ctx.groups);
    this.ctx.decals.build(this.ctx.groups);
    return { meshes, anchors: this.anchors, doors: this.doors, bakeLights: this.bakeLights };
  }
}
