// 表面細節：讓天花板、牆面、地板不再是單一材質的大平面
// 天花板：成群掉落的礦纖板（露出黑暗夾層）、斜吊的板子、垂落電線、水漬、出風口、灑水頭、煙霧偵測器、吊牌
// 牆面：走廊防撞扶手（門口斷開）、深色踢腳板、電燈開關、乾洗手機
// 地板：牆腳積灰、灰泥碎塊
// 全部用 InstancedMesh（每層每種一個 draw call）
import * as THREE from 'three';
import { FH, CEIL } from './BuildKit.js';
import { DECAL } from './DecalPopulator.js';
import * as P from './ProcProps.js';

let W = 48, D = 20; const T = 0.6; // 天花板模組 0.6 m（與 ceiling_tiles 貼圖格線對齊）
function rng(seed) { let s = seed; return () => (s = (s * 16807) % 2147483647) / 2147483647; }

function canvasTex(w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}

export class SurfaceDetail {
  constructor(b) {
    this.b = b; this.ctx = b.ctx;
    W = b.sdW ?? 48; D = b.sdD ?? 20;
    this.inst = new Map(); // `${floor}|${kind}` -> [Matrix4]
    const M = this.ctx.M, B = this.ctx.B;
    // 夾層：近乎全黑、不反光
    const plenum = new THREE.MeshStandardMaterial({ color: 0x060606, roughness: 1, metalness: 0 });
    const tbar = new THREE.MeshStandardMaterial({ color: 0x8c8a84, roughness: 0.6, metalness: 0.6 });
    const vent = new THREE.MeshStandardMaterial({
      roughness: 0.55, metalness: 0.5,
      map: canvasTex(128, 128, (g, w, h) => {
        g.fillStyle = '#a9aaa4'; g.fillRect(0, 0, w, h);
        g.fillStyle = '#1b1c1c'; for (let i = 0; i < 9; i++) g.fillRect(14, 14 + i * 11.5, w - 28, 6);
        g.strokeStyle = '#6d6e6a'; g.lineWidth = 6; g.strokeRect(3, 3, w - 6, h - 6);
        // 鏽斑與灰塵
        for (let i = 0; i < 90; i++) { g.fillStyle = `rgba(${90 + Math.random() * 60},${50 + Math.random() * 30},20,${Math.random() * 0.25})`; g.beginPath(); g.arc(Math.random() * w, Math.random() * h, 1 + Math.random() * 5, 0, 7); g.fill(); }
      }),
    });
    const white = new THREE.MeshStandardMaterial({ color: 0xc9c6bb, roughness: 0.5 });
    const rail = M.wood.clone(); rail.color = new THREE.Color(0x8a7a66);
    const base = new THREE.MeshStandardMaterial({ color: 0x1e211f, roughness: 0.75 });
    const chunk = M.debris;
    this.kinds = {
      hole: { geo: new THREE.PlaneGeometry(1, 1).rotateX(Math.PI / 2), mat: plenum, shadow: false },
      tbar: { geo: new THREE.BoxGeometry(1, 0.012, 0.025), mat: tbar, shadow: false },
      vent: { geo: new THREE.BoxGeometry(0.58, 0.025, 0.58), mat: vent, shadow: false },
      sprk: { geo: new THREE.CylinderGeometry(0.012, 0.03, 0.06, 8), mat: B.chrome, shadow: false },
      smoke: { geo: new THREE.CylinderGeometry(0.07, 0.07, 0.035, 18), mat: white, shadow: false },
      rail: { geo: new THREE.BoxGeometry(1, 0.13, 0.05), mat: rail, shadow: true },
      bracket: { geo: new THREE.BoxGeometry(0.04, 0.06, 0.09), mat: B.steel, shadow: false },
      base: { geo: new THREE.BoxGeometry(1, 0.11, 0.015), mat: base, shadow: false },
      switch: { geo: new THREE.BoxGeometry(0.075, 0.12, 0.014), mat: white, shadow: false },
      sanit: { geo: new THREE.BoxGeometry(0.12, 0.24, 0.09), mat: white, shadow: true },
      chunk: { geo: new THREE.DodecahedronGeometry(0.05, 0), mat: chunk, shadow: true },
      shard: { geo: new THREE.BoxGeometry(0.14, 0.009, 0.11), mat: new THREE.MeshStandardMaterial({ color: 0xbfc4bb, roughness: 0.35 }), shadow: false },
      flake: { geo: new THREE.PlaneGeometry(0.12, 0.09).rotateX(-Math.PI / 2), mat: new THREE.MeshStandardMaterial({ color: 0x6f8a80, roughness: 0.9, side: THREE.DoubleSide }), shadow: false },
      glass: { geo: new THREE.BoxGeometry(0.06, 0.004, 0.045), mat: new THREE.MeshStandardMaterial({ color: 0x9fb0ad, roughness: 0.05, metalness: 0.3, transparent: true, opacity: 0.6 }), shadow: false },
    };
    this._m = new THREE.Matrix4(); this._q = new THREE.Quaternion(); this._e = new THREE.Euler(); this._s = new THREE.Vector3(); this._p = new THREE.Vector3();
  }
  put(floor, kind, x, y, z, ry = 0, sx = 1, sy = 1, sz = 1, rx = 0, rz = 0) {
    if (y < 0.1 && this.b.overHole?.(floor, x, z, 0.12)) return; // 樓梯口、中庭沒有樓板
    const k = floor + '|' + kind;
    if (!this.inst.has(k)) this.inst.set(k, []);
    this._e.set(rx, ry, rz); this._q.setFromEuler(this._e);
    this.inst.get(k).push(new THREE.Matrix4().compose(this._p.set(x, floor * FH + y, z), this._q, this._s.set(sx, sy, sz)));
  }
  inStair(x, z) { return this.b.inStair ? this.b.inStair(x, z) : (x < 6 || x > 42) && z > 14.4; }

  /** 天花板：成群缺板（黑洞＋T 型骨架＋斜吊板子＋電線＋水漬），再加設備 */
  ceiling(f, rooms, o = {}) {
    const r = rng(f * 977 + 13), b = this.b;
    const holes = new Set();
    const clusters = o.clusters ?? 7;
    for (let c = 0; c < clusters; c++) {
      const cx = 1 + r() * (W - 2), cz = 1 + r() * (D - 2), rad = 0.8 + r() * 1.6;
      for (let i = Math.floor((cx - rad) / T); i <= Math.floor((cx + rad) / T); i++)
        for (let j = Math.floor((cz - rad) / T); j <= Math.floor((cz + rad) / T); j++) {
          const x = (i + 0.5) * T, z = (j + 0.5) * T;
          if (x < 0.3 || x > W - 0.3 || z < 0.3 || z > D - 0.3 || this.inStair(x, z)) continue;
          if (Math.hypot(x - cx, z - cz) < rad && r() < 0.55) holes.add(i + ',' + j);
        }
    }
    for (let n = 0; n < (o.singles ?? 14); n++) { const i = Math.floor(r() * W / T), j = Math.floor(r() * D / T); const x = (i + 0.5) * T, z = (j + 0.5) * T; if (!this.inStair(x, z)) holes.add(i + ',' + j); }
    // 洞口不能壓在牆上（牆格線 0.6 的倍數可能剛好跨牆，略過牆線附近）
    const walls = b.sdWallZ ?? [8.5, 11.5], wallsX = b.sdWallX ?? [];
    let hanging = 0;
    for (const key of holes) {
      const [i, j] = key.split(',').map(Number), x = (i + 0.5) * T, z = (j + 0.5) * T;
      if (walls.some((w) => Math.abs(z - w) < 0.32) || wallsX.some((w) => Math.abs(x - w) < 0.32)) continue;
      this.put(f, 'hole', x, CEIL - 0.004, z, 0, T - 0.02, 1, T - 0.02);
      // 四周 T 型骨架（有些斷掉下垂）
      for (const [dx, dz, ry] of [[0, -T / 2, 0], [0, T / 2, 0], [-T / 2, 0, Math.PI / 2], [T / 2, 0, Math.PI / 2]]) {
        if (r() < 0.12) this.put(f, 'tbar', x + dx, CEIL - 0.12, z + dz, ry, T, 1, 1, 0, (r() - 0.5) * 0.6);
        else this.put(f, 'tbar', x + dx, CEIL - 0.008, z + dz, ry, T, 1, 1);
      }
      // 洞口正下方：碎塊、灰塵、偶爾掉在地上的整片板子
      for (let k = 0; k < 3 + Math.floor(r() * 4); k++) this.put(f, 'chunk', x + (r() - 0.5) * 1.0, 0.02, z + (r() - 0.5) * 1.0, r() * 6, 0.5 + r() * 1.4, 0.4 + r() * 0.6, 0.5 + r() * 1.4, r() * 3, r() * 3);
      if (r() < 0.3) this.ctx.decals.add(DECAL.stain, f, new THREE.Vector3(x, f * FH, z), 'y+', 1.2, 1.2, r() * 6);
      // 水漬擴散到周圍的天花板
      if (r() < 0.45) this.ctx.decals.add(r() < 0.6 ? DECAL.leak : DECAL.mold, f, new THREE.Vector3(x + (r() - 0.5) * 0.8, f * FH + CEIL, z + (r() - 0.5) * 0.8), 'y-', 1.0 + r() * 1.4, 1.0 + r() * 1.4, r() * 6);
      if (hanging < (o.maxHanging ?? 9) && r() < 0.22) {
        hanging++;
        const t = P.ceilingTile(this.ctx.kM);
        const side = r() < 0.5 ? -1 : 1;
        t.rotation.set(side * (0.9 + r() * 0.5), 0, (r() - 0.5) * 0.3);
        b.add(f, t, x, CEIL - 0.28, z + side * 0.18, 0, true);
      }
      if (r() < 0.18) b.add(f, P.hangingWires(this.ctx.B, 2 + Math.floor(r() * 3), 0.5 + r() * 0.9, i * 7 + j), x, CEIL, z, r() * 3);
    }
    // 額外的天花板水漬（沒有破洞的地方也有）
    for (let n = 0; n < (o.stains ?? 18); n++) {
      const x = 0.6 + r() * (W - 1.2), z = 0.6 + r() * (D - 1.2); if (this.inStair(x, z)) continue;
      this.ctx.decals.add([DECAL.leak, DECAL.mold, DECAL.stain][Math.floor(r() * 3)], f, new THREE.Vector3(x, f * FH + CEIL, z), 'y-', 0.8 + r() * 2.2, 0.8 + r() * 2.2, r() * 6);
    }
    // 設備：每間房一個出風口、一個煙霧偵測器；灑水頭每 3 m 一個
    const isHole = (x, z) => holes.has(Math.floor(x / T) + ',' + Math.floor(z / T));
    const snap = (v) => (Math.floor(v / T) + 0.5) * T;
    for (const [x0, x1, z0, z1] of rooms) {
      const vx = snap(x0 + (x1 - x0) * 0.3), vz = snap((z0 + z1) / 2);
      if (!isHole(vx, vz)) this.put(f, 'vent', vx, CEIL - 0.012, vz);
      const sx = snap(x0 + (x1 - x0) * 0.7), sz = snap(z0 + (z1 - z0) * 0.4);
      if (!isHole(sx, sz)) this.put(f, 'smoke', sx, CEIL - 0.018, sz);
      for (let x = x0 + 1.5; x < x1 - 0.5; x += 3) for (let z = z0 + 1.5; z < z1 - 0.5; z += 3) { const px = snap(x), pz = snap(z); if (!isHole(px, pz)) this.put(f, 'sprk', px, CEIL - 0.03, pz); }
    }
    return holes;
  }

  /** 走廊牆：防撞扶手＋踢腳板（門洞處斷開）＋門邊開關、乾洗手機 */
  corridorWalls(f, segments) {
    const r = rng(f * 331 + 7);
    for (const { z, side, x0, x1, gaps } of segments) {
      const zz = z + side * 0.1; // 牆面
      const cut = [];
      let s = x0;
      for (const [a, w] of [...gaps].sort((p, q) => p[0] - q[0])) { const e = a - w / 2 - 0.12; if (e > s + 0.3) cut.push([s, e]); s = Math.max(s, a + w / 2 + 0.12); }
      if (x1 > s + 0.3) cut.push([s, x1]);
      for (const [a0, a1] of cut) {
        const len = a1 - a0, cx = (a0 + a1) / 2;
        // 偶爾一段扶手掉下來斜靠在牆上
        if (len > 2.2 && r() < 0.12) this.put(f, 'rail', cx, 0.5, zz + side * 0.12, 0, len * 0.9, 1, 1, 0, (r() < 0.5 ? 1 : -1) * 0.35);
        else {
          this.put(f, 'rail', cx, 0.92, zz + side * 0.065, 0, len, 1, 1);
          for (let x = a0 + 0.25; x < a1; x += 1.2) this.put(f, 'bracket', x, 0.92, zz + side * 0.035);
        }
        this.put(f, 'base', cx, 0.055, zz + side * 0.008, 0, len, 1, 1);
      }
      // 門邊：開關（門把側）、每兩扇門一個乾洗手機
      gaps.forEach(([a, w], i) => {
        if (w > 1.3) return;
        this.put(f, 'switch', a + w / 2 + 0.25, 1.35, zz + side * 0.007);
        if (i % 2 === 0) this.put(f, 'sanit', a - w / 2 - 0.35, 1.25, zz + side * 0.045, 0, 1, 1, 1, 0, r() < 0.15 ? 0.5 : 0);
      });
    }
  }

  /** 地板：沿牆腳的積灰帶與零星碎屑 */
  floorEdges(f, lines) {
    const r = rng(f * 71 + 3);
    for (const { z, side, x0, x1 } of lines) {
      for (let x = x0 + 1; x < x1 - 0.5; x += 1.6 + r() * 1.2) {
        this.ctx.decals.add(DECAL.stain, f, new THREE.Vector3(x, f * FH, z + side * 0.3), 'y+', 1.6 + r() * 1.4, 0.45 + r() * 0.3, (r() - 0.5) * 0.1);
        if (r() < 0.35) for (let k = 0; k < 3; k++) this.put(f, 'chunk', x + (r() - 0.5) * 1.2, 0.015, z + side * (0.12 + r() * 0.3), r() * 6, 0.3 + r() * 0.8, 0.3 + r() * 0.4, 0.3 + r() * 0.8, r() * 3, r() * 3);
      }
    }
  }

  /** 地面碎屑：灰泥塊、碎磁磚、剝落的油漆片、碎玻璃，靠牆的地方更密 */
  debris(f, rooms, dens = 1) {
    const r = rng(f * 613 + 29);
    for (const [x0, x1, z0, z1] of rooms) {
      const n = Math.round((x1 - x0) * (z1 - z0) * 1.6 * dens);
      for (let i = 0; i < n; i++) {
        // 偏向牆腳：一半落在離牆 0.7 m 內
        let x = x0 + 0.15 + r() * (x1 - x0 - 0.3), z = z0 + 0.15 + r() * (z1 - z0 - 0.3);
        if (r() < 0.5) { const e = r(); if (e < 0.25) z = z0 + 0.15 + r() * 0.6; else if (e < 0.5) z = z1 - 0.15 - r() * 0.6; else if (e < 0.75) x = x0 + 0.15 + r() * 0.6; else x = x1 - 0.15 - r() * 0.6; }
        if (this.inStair(x, z)) continue;
        const k = r(), sc = 0.5 + r() * 1.3;
        if (k < 0.35) this.put(f, 'chunk', x, 0.012, z, r() * 6, sc, 0.35 + r() * 0.5, sc, r() * 0.4, r() * 0.4);
        else if (k < 0.6) this.put(f, 'flake', x, 0.004 + r() * 0.004, z, r() * 6, sc, 1, sc, (r() - 0.5) * 0.3, (r() - 0.5) * 0.3);
        else if (k < 0.85) this.put(f, 'shard', x, 0.006, z, r() * 6, sc, 1, sc, (r() - 0.5) * 0.2, (r() - 0.5) * 0.2);
        else this.put(f, 'glass', x, 0.003, z, r() * 6, sc, 1, sc);
      }
    }
  }

  /** 走廊吊牌（方向指示，鏈子吊在天花板） */
  hangingSign(f, x, z, text, rotY = 0) {
    const tex = canvasTex(512, 128, (g, w, h) => {
      g.fillStyle = '#e4e1d6'; g.fillRect(0, 0, w, h);
      g.fillStyle = '#2b5a52'; g.fillRect(0, 0, w, 22); g.fillRect(0, h - 10, w, 10);
      g.fillStyle = '#22302c'; g.font = 'bold 54px "PingFang TC","Noto Sans TC",sans-serif'; g.textAlign = 'center'; g.fillText(text, w / 2, 90);
      for (let i = 0; i < 160; i++) { g.fillStyle = `rgba(70,55,30,${Math.random() * 0.22})`; g.fillRect(Math.random() * w, Math.random() * h, 2 + Math.random() * 18, 1 + Math.random() * 6); }
    });
    const g = new THREE.Group();
    const mat = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.7 });
    const plate = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.28, 0.02), [this.ctx.B.steel, this.ctx.B.steel, this.ctx.B.steel, this.ctx.B.steel, mat, mat]);
    plate.position.y = -0.45; plate.rotation.z = (Math.random() - 0.5) * 0.12; plate.castShadow = true; g.add(plate);
    for (const sx of [-0.45, 0.45]) { const ch = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.004, 0.32, 4), this.ctx.B.steel); ch.position.set(sx, -0.16, 0); g.add(ch); }
    this.b.add(f, g, x, CEIL, z, rotY, true);
  }

  build() {
    for (const [k, list] of this.inst) {
      const [floor, kind] = k.split('|'); const K = this.kinds[kind];
      const mesh = new THREE.InstancedMesh(K.geo, K.mat, list.length);
      list.forEach((m, i) => mesh.setMatrixAt(i, m));
      mesh.castShadow = K.shadow; mesh.receiveShadow = true;
      mesh.computeBoundingSphere();
      this.ctx.groups[+floor].add(mesh);
    }
  }
}
