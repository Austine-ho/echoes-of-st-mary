// 手機流暢度的關鍵：看不到的東西不計算、不畫。
import * as THREE from 'three';

// 三千多個物件大多不會動，但 three.js 每格都會把每一個的位置矩陣重算一次。改成：
// - 藏起來的（其他樓層、被剔除的道具）不算；重新顯示的那一格會自動補算
// - 位置、旋轉、縮放跟上次一樣就不算
THREE.Object3D.prototype.updateMatrixWorld = function (force) {
  if (!this.visible && !force) return;
  if (this.matrixAutoUpdate) {
    const p = this.position, q = this.quaternion, s = this.scale, l = this._trs;
    if (l === undefined || l[0] !== p.x || l[1] !== p.y || l[2] !== p.z || l[3] !== q._x || l[4] !== q._y || l[5] !== q._z || l[6] !== q._w || l[7] !== s.x || l[8] !== s.y || l[9] !== s.z) {
      const a = l || (this._trs = new Float64Array(10));
      a[0] = p.x; a[1] = p.y; a[2] = p.z; a[3] = q._x; a[4] = q._y; a[5] = q._z; a[6] = q._w; a[7] = s.x; a[8] = s.y; a[9] = s.z;
      this.updateMatrix();
    }
  }
  if (this.matrixWorldNeedsUpdate || force) {
    if (this.matrixWorldAutoUpdate === true) {
      if (this.parent === null) this.matrixWorld.copy(this.matrix);
      else this.matrixWorld.multiplyMatrices(this.parent.matrixWorld, this.matrix);
    }
    this.matrixWorldNeedsUpdate = false;
    force = true;
  }
  const c = this.children;
  for (let i = 0, n = c.length; i < n; i++) c[i].updateMatrixWorld(force);
};

/** 讓物件多一個「被剔除」開關，跟遊戲自己設定的 visible 分開（例如已經撿走的東西不會因為走近又出現） */
export function setCulled(o, v) {
  if (o._culled === undefined) {
    let own = o.visible;
    o._culled = false;
    Object.defineProperty(o, 'visible', { configurable: true, enumerable: true, get() { return own && !this._culled; }, set(x) { own = x; } });
  }
  o._culled = v;
}

const _b = new THREE.Box3();
/** 列出一層可以剔除的東西：牆、地板以外，不含燈光的頂層物件 */
export function cullEntries(group, allow) {
  const list = [];
  for (const o of group.children) {
    if (/^(kit|baked|exterior)\|/.test(o.name) || o.isLight || o.isInstancedMesh || o.isPoints || o.isSprite || !allow(o)) continue;
    let light = false; o.traverse((c) => { if (c.isLight) light = true; });
    if (light) continue;
    _b.setFromObject(o); if (_b.isEmpty()) continue;
    const c = _b.getCenter(new THREE.Vector3()), r = _b.getSize(new THREE.Vector3()).length() / 2;
    list.push({ o, c, r, small: !!o.userData.cull });
  }
  return list;
}

/** 畫面跟不上時自動降低解析度，順了再慢慢調回來（只有手機） */
export class AutoRes {
  constructor(R, max) { this.R = R; this.max = max; this.min = Math.min(max, 0.85); this.k = max; this.t = 0; this.n = 0; this.good = 0; }
  update(raw) {
    if (raw > 0.25) return; // 切換分頁、載入中
    this.t += raw; this.n++;
    if (this.t < 1.5) return;
    const ms = (this.t / this.n) * 1000; this.t = 0; this.n = 0;
    let k = this.k;
    if (this.before && ms > this.before * 0.93) { k = Math.min(this.max, k / 0.85); this.hold = 20; } // 降了也沒變快（例如省電模式鎖 30 格）：恢復清晰，30 秒內不再試
    else if (this.hold > 0) this.hold--;
    else if (ms > 26) { k = Math.max(this.min, k * 0.85); this.good = 0; }
    else if (ms < 18 && ++this.good >= 8) { k = Math.min(this.max, k * 1.1); this.good = 0; }
    this.before = k < this.k ? ms : 0;
    if (Math.abs(k - this.k) > 0.02) { this.k = k; this.R.setPixelRatio(k); }
  }
}
