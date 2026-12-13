// 簡單可靠的碰撞世界：3D AABB 牆體（XZ 圓形推出）＋ 可行走地面（平面 / 斜坡）
const CELL = 4;
export class CollisionWorld {
  constructor() { this.boxes = []; this.grounds = []; this.hash = new Map(); }

  key(i, j) { return i * 10007 + j; }

  addBox(minX, maxX, minY, maxY, minZ, maxZ, tag, solid = true) {
    const b = { minX, maxX, minY, maxY, minZ, maxZ, enabled: true, tag, solid, cells: [] };
    this.boxes.push(b);
    this.insert(b);
    return b;
  }
  insert(b) {
    for (let i = Math.floor(b.minX / CELL); i <= Math.floor(b.maxX / CELL); i++)
      for (let j = Math.floor(b.minZ / CELL); j <= Math.floor(b.maxZ / CELL); j++) {
        const k = this.key(i, j);
        if (!this.hash.has(k)) this.hash.set(k, []);
        this.hash.get(k).push(b); b.cells.push(k);
      }
  }
  /** 盒子移動後重新放入雜湊（門） */
  rehash(b) {
    for (const k of b.cells) { const l = this.hash.get(k); const i = l.indexOf(b); if (i >= 0) l.splice(i, 1); }
    b.cells = []; this.insert(b);
  }
  /** 以中心與尺寸新增 */
  addBoxC(cx, cy, cz, sx, sy, sz, tag) { return this.addBox(cx - sx / 2, cx + sx / 2, cy - sy / 2, cy + sy / 2, cz - sz / 2, cz + sz / 2, tag); }

  addFlat(minX, maxX, minZ, maxZ, y) { this.grounds.push({ ramp: false, minX, maxX, minZ, maxZ, y }); }
  /** 斜坡：沿 axis（'x' 或 'z'）從 a0 的高度 y0 到 a1 的高度 y1 */
  addRamp(minX, maxX, minZ, maxZ, axis, a0, y0, a1, y1) { this.grounds.push({ ramp: true, minX, maxX, minZ, maxZ, axis, a0, y0, a1, y1 }); }

  groundAt(x, z, feetY, step = 0.5) {
    let best = -Infinity;
    for (const g of this.grounds) {
      if (x < g.minX || x > g.maxX || z < g.minZ || z > g.maxZ) continue;
      let y = g.y;
      if (g.ramp) {
        const a = g.axis === 'x' ? x : z;
        const t = Math.min(1, Math.max(0, (a - g.a0) / (g.a1 - g.a0)));
        y = g.y0 + (g.y1 - g.y0) * t;
      }
      if (y <= feetY + step && y > best) best = y;
    }
    return best;
  }

  /** 射線對所有盒子做 slab 測試，回傳最近距離（給手電筒反彈光、互動遮擋用） */
  raycast(o, d, far = 20) {
    let best = far;
    const inv = [1 / d.x, 1 / d.y, 1 / d.z];
    for (const b of this.boxes) {
      if (!b.enabled) continue;
      let t0 = 0, t1 = best;
      const mins = [b.minX, b.minY, b.minZ], maxs = [b.maxX, b.maxY, b.maxZ], os = [o.x, o.y, o.z];
      let ok = true;
      for (let a = 0; a < 3; a++) {
        let ta = (mins[a] - os[a]) * inv[a], tb = (maxs[a] - os[a]) * inv[a];
        if (ta > tb) { const tmp = ta; ta = tb; tb = tmp; }
        if (ta > t0) t0 = ta; if (tb < t1) t1 = tb;
        if (t0 > t1) { ok = false; break; }
      }
      if (ok && t0 < best) best = t0;
    }
    return best;
  }

  /** 把半徑 r 的玩家從牆中推出，回傳修正後的位置 */
  resolve(p, r, feetY, height) {
    const y0 = feetY + 0.3, y1 = feetY + height;
    for (let iter = 0; iter < 3; iter++) {
      const seen = new Set();
      for (let i = Math.floor((p.x - r) / CELL); i <= Math.floor((p.x + r) / CELL); i++)
        for (let j = Math.floor((p.z - r) / CELL); j <= Math.floor((p.z + r) / CELL); j++) {
          const list = this.hash.get(this.key(i, j));
          if (!list) continue;
          for (const b of list) {
            if (seen.has(b) || !b.enabled || !b.solid) continue;
            seen.add(b);
            if (b.maxY < y0 || b.minY > y1) continue;
            const cx = Math.max(b.minX, Math.min(p.x, b.maxX));
            const cz = Math.max(b.minZ, Math.min(p.z, b.maxZ));
            let dx = p.x - cx, dz = p.z - cz;
            const d2 = dx * dx + dz * dz;
            if (d2 >= r * r) continue;
            if (d2 < 1e-8) {
              // 圓心在盒內：從最近的邊推出
              const pen = [p.x - b.minX, b.maxX - p.x, p.z - b.minZ, b.maxZ - p.z];
              const m = pen.indexOf(Math.min(...pen));
              if (m === 0) p.x = b.minX - r; else if (m === 1) p.x = b.maxX + r; else if (m === 2) p.z = b.minZ - r; else p.z = b.maxZ + r;
            } else {
              const d = Math.sqrt(d2);
              p.x = cx + (dx / d) * r; p.z = cz + (dz / d) * r;
            }
          }
        }
    }
    return p;
  }
}
