// 靜態合併：把同一層、同一區塊、同材質、不會動的小道具網格合併成一個網格。
// 畫面完全一樣（同材質、同幾何、世界座標不變），但 draw call 大幅減少，手機最吃這個。
// 只合併「確定不會再被程式改動」的物件：被 anchors / doors / 互動清單引用的、含燈光或特殊物件的、
// 透明或自訂 shader 的、多材質的、頂點數大的（大道具合併沒有好處，還會多佔記憶體）一律保留原樣。
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const MAX_VERTS = 4000;

// seen 記錄每個物件被走到的最淺深度：先從很深的路徑碰到、後來又從淺的路徑碰到時要重走一次，
// 否則深處被截斷的子物件（例如互動清單裡的鑰匙網格）會漏掉保護，被合併後就藏不起來
function collectRefs(v, set, seen, depth = 0) {
  if (!v || typeof v !== 'object' || depth > 6) return;
  const d0 = seen.get(v); if (d0 !== undefined && d0 <= depth) return;
  seen.set(v, depth);
  if (v.isObject3D) { set.add(v); return; }
  if (v.isMaterial || v.isTexture || v.isBufferGeometry || v.isVector3 || v.isColor || ArrayBuffer.isView(v)) return;
  for (const x of Array.isArray(v) ? v : Object.values(v)) collectRefs(x, set, seen, depth + 1);
}

// 量化（meshopt）或交錯的屬性先轉成 Float32，才能安全套用矩陣與合併
function toFloat(geo) {
  const g = new THREE.BufferGeometry();
  for (const [name, a] of Object.entries(geo.attributes)) {
    if (name !== 'position' && name !== 'normal' && name !== 'uv' && name !== 'color' && name !== 'tangent') continue;
    const n = a.count, s = a.itemSize, arr = new Float32Array(n * s);
    for (let i = 0; i < n; i++) for (let k = 0; k < s; k++) arr[i * s + k] = a.getComponent(i, k);
    g.setAttribute(name, new THREE.BufferAttribute(arr, s));
  }
  if (geo.index) g.setIndex(Array.from(geo.index.array));
  return g;
}

function mergeable(o) {
  if (o.isInstancedMesh || o.isSkinnedMesh || o.isBatchedMesh || !o.visible) return false;
  const m = o.material, g = o.geometry;
  if (!m || Array.isArray(m) || m.isShaderMaterial || !m.isMeshStandardMaterial) return false; // 透明貼花同材質也可合併（同一區塊內彼此不重疊）
  if (Object.keys(g.morphAttributes).length || !g.attributes.position || !g.attributes.normal) return false;
  if (g.attributes.position.count > MAX_VERTS || o.renderOrder !== 0) return false;
  return true;
}

// 區塊：x 以樓梯間邊界 6.5 / 41.5 切開，z 以 11（樓梯間）切開，確保樓梯間道具的跨樓層顯示規則不變
// 室外也用同樣格子（約 6 m），合併後仍能依視野裁掉看不到的區塊
const cellOf = (c) => `${Math.floor((c.x - 6.5) / 5.84)}:${Math.floor(c.z / 5.5)}`;

/** groups：各樓層 Group；protect：會被程式動到的東西（anchors、doors、互動清單），連同其子物件都不合併 */
export function batchStatic(groups, protect, opt = {}) {
  const keep = new Set();
  collectRefs(protect, keep, new WeakMap());
  // 樓層 Group 或場景本身若被引用（例如 anchors 存了 group），不能把整層都當成受保護
  for (const o of [...keep]) if (o.isScene || groups.includes(o) || groups.some((g) => o.children.includes(g))) keep.delete(o);
  const deep = new Set();
  for (const o of keep) o.traverse((c) => deep.add(c));
  const stats = { before: 0, after: 0 };
  const v = new THREE.Vector3();
  groups.forEach((grp, f) => {
    grp.updateMatrixWorld(true);
    const inv = grp.matrixWorld.clone().invert();
    const buckets = new Map(), take = [];
    for (const top of opt.tops || [...grp.children]) { // opt.tops：只合併指定的物件（背景補上的模型）
      if (/^(kit|baked|batch|exterior)\|/.test(top.name) || deep.has(top) || !top.visible) continue;
      const cull = !!top.userData.cull;
      const walk = (o) => {
        if (deep.has(o) || !o.visible) return;
        if (o.isMesh && mergeable(o)) take.push([o, cull]);
        for (const c of o.children) walk(c);
      };
      walk(top);
    }
    for (const [o, cull] of take) {
      const g = o.geometry;
      if (!g.boundingSphere) g.computeBoundingSphere();
      v.copy(g.boundingSphere.center).applyMatrix4(o.matrixWorld);
      const sig = Object.keys(g.attributes).filter((n) => ['position', 'normal', 'uv', 'color', 'tangent'].includes(n)).sort().join(',');
      const key = `${cull || opt.cells ? cellOf(v) : "all"}|${cull ? 1 : 0}|${o.material.uuid}|${sig}|${g.index ? 1 : 0}|${o.castShadow ? 1 : 0}${o.receiveShadow ? 1 : 0}`;
      let b = buckets.get(key);
      if (!b) buckets.set(key, (b = { mat: o.material, cast: o.castShadow, recv: o.receiveShadow, cull, geos: [] }));
      const fg = toFloat(g);
      fg.applyMatrix4(new THREE.Matrix4().multiplyMatrices(inv, o.matrixWorld));
      if (o.matrixWorld.determinant() < 0) flip(fg);
      b.geos.push(fg);
      stats.before++;
    }
    for (const [o] of take) o.parent.remove(o);
    for (const b of buckets.values()) {
      const geo = b.geos.length === 1 ? b.geos[0] : mergeGeometries(b.geos, false);
      if (!geo) { console.warn('batch merge failed'); continue; }
      geo.computeBoundingSphere(); geo.computeBoundingBox();
      const mesh = new THREE.Mesh(geo, b.mat);
      mesh.castShadow = b.cast; mesh.receiveShadow = b.recv;
      mesh.userData.cull = b.cull; mesh.name = `batch|${f}`;
      grp.add(mesh); stats.after++;
    }
  });
  return stats;
}

// 鏡像縮放會讓三角形繞序反轉，翻回來
function flip(g) {
  if (g.index) { const a = g.index.array; for (let i = 0; i < a.length; i += 3) { const t = a[i + 1]; a[i + 1] = a[i + 2]; a[i + 2] = t; } return; }
  for (const at of Object.values(g.attributes)) {
    const s = at.itemSize, a = at.array;
    for (let i = 0; i < a.length; i += 3 * s) for (let k = 0; k < s; k++) { const t = a[i + s + k]; a[i + s + k] = a[i + 2 * s + k]; a[i + 2 * s + k] = t; }
  }
}
