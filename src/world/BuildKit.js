// 建築組裝工具：世界座標 UV 的盒子、牆角髒污漸層（頂點色）、牆面開口、地板挖洞，最後依「樓層×材質」合併成少量 draw call
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export const FH = 3.6;      // 樓層高
export const CEIL = 3.3;    // 天花板高（樓板厚 0.3）
export const WT = 0.2;      // 牆厚

const _c = new THREE.Color();
function hashf(x) { const s = Math.sin(x * 127.1) * 43758.5453; return s - Math.floor(s); }

export class BuildKit {
  constructor(world) { this.world = world; this.batches = new Map(); this.n = 0; this.holes = {}; }

  /** 加一個軸向盒子 */
  box(floor, mat, minX, maxX, minY, maxY, minZ, maxZ, o = {}) {
    const sx = maxX - minX, sy = maxY - minY, sz = maxZ - minZ;
    if (sx <= 0.001 || sy <= 0.001 || sz <= 0.001) return;
    const g = new THREE.BoxGeometry(sx, sy, sz);
    g.translate((minX + maxX) / 2, (minY + maxY) / 2, (minZ + maxZ) / 2);
    const pos = g.attributes.position, nor = g.attributes.normal, uv = g.attributes.uv;
    const sc = o.uv ?? 3.0, base = o.base ?? floor * FH;
    const col = new Float32Array(pos.count * 3);
    const tint = 0.97 + 0.03 * hashf(++this.n + minX * 3.1 + minZ * 1.7);
    const rot = o.uvRot ? 1 : 0;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
      const nx = Math.abs(nor.getX(i)), ny = Math.abs(nor.getY(i));
      let u, v;
      if (ny > 0.5) { u = x; v = z; } else if (nx > 0.5) { u = z; v = y; } else { u = x; v = y; }
      if (rot) [u, v] = [v, u];
      uv.setXY(i, u / sc + (o.uvOff ?? 0), v / sc);
      // 牆腳髒污：越接近地面越暗
      let k = 1;
      if (o.grime !== false && ny < 0.5) k = 0.42 + 0.58 * THREE.MathUtils.smoothstep(y - base, 0.0, 1.6);
      if (o.ceilGrime && ny < 0.5) k *= 0.7 + 0.3 * THREE.MathUtils.smoothstep(base + CEIL - y, 0, 0.6);
      k *= tint * (o.tint ?? 1);
      col[i * 3] = k; col[i * 3 + 1] = k * (o.tintG ?? 1); col[i * 3 + 2] = k * (o.tintB ?? 1);
    }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    const key = floor + '|' + mat;
    if (!this.batches.has(key)) this.batches.set(key, []);
    this.batches.get(key).push(g);
    if (o.solid !== false) this.world.addBox(minX, maxX, minY, maxY, minZ, maxZ, o.tag, true);
    else if (o.ray) this.world.addBox(minX, maxX, minY, maxY, minZ, maxZ, o.tag, false);
  }

  /**
   * 牆：axis='x' 表示沿 X 延伸（位於 z=at），axis='z' 沿 Z 延伸（位於 x=at）
   * openings: [{ a: 中心位置, w: 寬, h: 頂高(預設 2.15), sill: 底高(預設 0) }]
   * lower: 下半部護牆材質（1.1m）
   */
  wall(floor, axis, at, a0, a1, o = {}) {
    const y0 = floor * FH, H = o.h ?? CEIL, t = o.t ?? WT;
    const ops = (o.openings || []).map((p) => ({ s: p.a - p.w / 2, e: p.a + p.w / 2, top: p.h ?? 2.15, sill: p.sill ?? 0 })).sort((a, b) => a.s - b.s);
    const seg = (s, e, ys, ye) => {
      const piece = (m, yy0, yy1) => {
        if (axis === 'x') this.box(floor, m, s, e, y0 + yy0, y0 + yy1, at - t / 2, at + t / 2, o);
        else this.box(floor, m, at - t / 2, at + t / 2, y0 + yy0, y0 + yy1, s, e, o);
      };
      if (o.lower && ys < 1.1) {
        piece(o.lower, ys, Math.min(1.1, ye));
        if (ye > 1.1) piece(o.mat, 1.1, ye);
      } else piece(o.mat, ys, ye);
    };
    let cur = a0;
    for (const p of ops) {
      if (p.s > cur) seg(cur, p.s, 0, H);
      if (p.sill > 0) seg(p.s, p.e, 0, p.sill);
      if (p.top < H) seg(p.s, p.e, p.top, H);
      cur = Math.max(cur, p.e);
    }
    if (cur < a1) seg(cur, a1, 0, H);
  }

  /** 矩形扣掉洞後的子矩形 */
  static subtract(r, holes) {
    const xs = new Set([r[0], r[1]]), zs = new Set([r[2], r[3]]);
    for (const h of holes) { if (h[0] > r[0] && h[0] < r[1]) xs.add(h[0]); if (h[1] > r[0] && h[1] < r[1]) xs.add(h[1]); if (h[2] > r[2] && h[2] < r[3]) zs.add(h[2]); if (h[3] > r[2] && h[3] < r[3]) zs.add(h[3]); }
    const X = [...xs].sort((a, b) => a - b), Z = [...zs].sort((a, b) => a - b);
    const out = [];
    for (let j = 0; j < Z.length - 1; j++) {
      let run = null;
      for (let i = 0; i < X.length - 1; i++) {
        const cx = (X[i] + X[i + 1]) / 2, cz = (Z[j] + Z[j + 1]) / 2;
        const inHole = holes.some((h) => cx > h[0] && cx < h[1] && cz > h[2] && cz < h[3]);
        if (!inHole) { if (run) run[1] = X[i + 1]; else run = [X[i], X[i + 1], Z[j], Z[j + 1]]; }
        else if (run) { out.push(run); run = null; }
      }
      if (run) out.push(run);
    }
    return out;
  }

  /** 樓板（上表面為地板、可行走）與下方天花板 */
  slab(floor, rect, holes, floorMat, ceilMat, o = {}) {
    const y = floor * FH;
    (this.holes[floor] = this.holes[floor] || []).push(...holes);
    for (const r of BuildKit.subtract(rect, holes)) {
      this.box(floor, floorMat, r[0], r[1], y - 0.12, y, r[2], r[3], { solid: false, ray: true, grime: false, uv: o.uv ?? 2.4, uvRot: o.uvRot });
      if (ceilMat && floor > 0) this.box(floor - 1, ceilMat, r[0], r[1], y - 0.3, y - 0.12, r[2], r[3], { solid: false, ray: true, grime: false, uv: 3 });
      if (o.walk !== false) this.world.addFlat(r[0], r[1], r[2], r[3], y);
    }
  }

  /** 地板覆蓋層（房間不同地材） */
  overlay(floor, mat, minX, maxX, minZ, maxZ, o = {}) {
    const y = floor * FH;
    // 樓板有洞的地方（樓梯口、中庭）不能鋪，不然從樓下看會有一片布蓋在頭上
    for (const [x0, x1, z0, z1] of BuildKit.subtract([minX, maxX, minZ, maxZ], this.holes[floor] || [])) this.box(floor, mat, x0, x1, y, y + 0.006, z0, z1, { solid: false, grime: false, uv: o.uv ?? 2, uvRot: o.uvRot, tint: o.tint });
  }

  finalize(materials, groups) {
    const meshes = [];
    for (const [key, geos] of this.batches) {
      const [floor, mat] = key.split('|');
      const m = materials[mat];
      if (!m) { console.warn('no material', mat); continue; }
      m.vertexColors = true;
      const merged = mergeGeometries(geos, false);
      const mesh = new THREE.Mesh(merged, m);
      mesh.name = `kit|${floor}|${mat}`;
      mesh.castShadow = true; mesh.receiveShadow = true;
      mesh.matrixAutoUpdate = false; mesh.updateMatrix();
      groups[+floor].add(mesh);
      meshes.push(mesh);
      geos.forEach((g) => g.dispose());
    }
    this.batches.clear();
    return meshes;
  }
}
