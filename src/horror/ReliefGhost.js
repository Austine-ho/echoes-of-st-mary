// 立體的鬼（浮雕網格）：用靈體圖的透明輪廓算出厚度，把圖鼓成有體積的網格，
// 手電筒照得出明暗、牆上有影子；永遠慢半拍轉向玩家（不會看到薄片），
// 裙襬與頭髮會飄、追人時會抽搐。用法跟原本的平面 Mesh 一樣：
//   const m = new ReliefGhost(tex, 1.66); m.material.opacity = …; scene.add(m); … m.dispose();
import * as THREE from 'three';
import { HAUNT_STYLE } from './HauntArt.js';

/** 頭紗上殘留的綠幕色（黃綠、藍色很低）換成暗紅；皮膚和金線不受影響。放在 #include <map_fragment> 後面 */
export const DESPILL = `
{ vec3 c0 = diffuseColor.rgb; float sp = smoothstep(0.6, 0.85, c0.g / max(c0.r, 0.004)) * (1.0 - smoothstep(0.35, 0.55, c0.b / max(c0.g, 0.004))); diffuseColor.rgb = mix(c0, vec3(c0.r * 0.55, c0.r * 0.05, c0.r * 0.045), sp); }`;

const GW = 64; // 橫向格數（縱向依圖片比例）
const geoCache = new WeakMap(); // image → { pos, uv, idx, gw, gh }

/** 由圖片 alpha 算浮雕高度場（距離輪廓越遠越厚，四肢自然比較薄） */
function relief(img) {
  if (geoCache.has(img)) return geoCache.get(img);
  const iw = img.width || img.naturalWidth || 256, ih = img.height || img.naturalHeight || 512;
  const gw = GW, gh = Math.round((GW * ih) / iw);
  const c = document.createElement('canvas'); c.width = gw; c.height = gh;
  const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(img, 0, 0, gw, gh);
  const a = g.getImageData(0, 0, gw, gh).data;
  const N = gw * gh, alpha = new Float32Array(N), d = new Float32Array(N);
  for (let i = 0; i < N; i++) { alpha[i] = a[i * 4 + 3] / 255; d[i] = alpha[i] > 0.45 ? 1e4 : 0; }
  // 兩趟 chamfer 距離轉換
  const at = (x, y) => d[y * gw + x];
  for (let y = 0; y < gh; y++) for (let x = 0; x < gw; x++) {
    const i = y * gw + x; if (!d[i]) continue;
    let v = d[i];
    if (x > 0) v = Math.min(v, at(x - 1, y) + 1); else v = Math.min(v, 1);
    if (y > 0) v = Math.min(v, at(x, y - 1) + 1); else v = Math.min(v, 1);
    if (x > 0 && y > 0) v = Math.min(v, at(x - 1, y - 1) + 1.414);
    if (x < gw - 1 && y > 0) v = Math.min(v, at(x + 1, y - 1) + 1.414);
    d[i] = v;
  }
  for (let y = gh - 1; y >= 0; y--) for (let x = gw - 1; x >= 0; x--) {
    const i = y * gw + x; if (!d[i]) continue;
    let v = d[i];
    if (x < gw - 1) v = Math.min(v, at(x + 1, y) + 1); else v = Math.min(v, 1);
    if (y < gh - 1) v = Math.min(v, at(x, y + 1) + 1); else v = Math.min(v, 1);
    if (x < gw - 1 && y < gh - 1) v = Math.min(v, at(x + 1, y + 1) + 1.414);
    if (x > 0 && y < gh - 1) v = Math.min(v, at(x - 1, y + 1) + 1.414);
    d[i] = v;
  }
  // 圓柱截面：h = sqrt(1-(1-d/R)^2)，R 約是軀幹半寬；四肢（d 小）自然較薄
  const R = gw * 0.16;
  let h = new Float32Array(N);
  for (let i = 0; i < N; i++) { const u = Math.min(1, d[i] / R); h[i] = d[i] ? Math.sqrt(1 - (1 - u) * (1 - u)) : 0; }
  for (let pass = 0; pass < 2; pass++) { // 抹平，法線才順
    const o = new Float32Array(N);
    for (let y = 0; y < gh; y++) for (let x = 0; x < gw; x++) {
      let s = 0, n = 0;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const xx = x + dx, yy = y + dy; if (xx < 0 || yy < 0 || xx >= gw || yy >= gh) continue; s += h[yy * gw + xx]; n++; }
      o[y * gw + x] = d[y * gw + x] ? s / n : 0;
    }
    h = o;
  }
  // 頂點在格子角落：取四周格子的平均
  const VW = gw + 1, VH = gh + 1, pos = new Float32Array(VW * VH * 3), uv = new Float32Array(VW * VH * 2);
  const cell = (x, y) => (x < 0 || y < 0 || x >= gw || y >= gh ? 0 : h[y * gw + x]);
  for (let y = 0; y < VH; y++) for (let x = 0; x < VW; x++) {
    const k = y * VW + x, z = (cell(x - 1, y - 1) + cell(x, y - 1) + cell(x - 1, y) + cell(x, y)) / 4;
    pos[k * 3] = x / gw - 0.5; pos[k * 3 + 1] = 0.5 - y / gh; pos[k * 3 + 2] = z;
    uv[k * 2] = x / gw; uv[k * 2 + 1] = 1 - y / gh;
  }
  const idx = [];
  for (let y = 0; y < gh; y++) for (let x = 0; x < gw; x++) {
    let mx = 0; // 周圍一圈有一點點不透明就出面（輪廓交給貼圖 alphaTest 切，不會有鋸齒格子）
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const xx = x + dx, yy = y + dy; if (xx >= 0 && yy >= 0 && xx < gw && yy < gh) mx = Math.max(mx, alpha[yy * gw + xx]); }
    if (mx < 0.01) continue;
    const a0 = y * VW + x, b0 = a0 + 1, c0 = a0 + VW, d0 = c0 + 1;
    idx.push(a0, c0, b0, b0, c0, d0);
  }
  const out = { pos, uv, idx, gw, gh };
  geoCache.set(img, out);
  return out;
}

function makeGeometry(img, w, hgt, depth) {
  const r = relief(img), geo = new THREE.BufferGeometry();
  const p = r.pos.slice();
  for (let i = 0; i < p.length; i += 3) { p[i] *= w; p[i + 1] *= hgt; p[i + 2] *= depth; }
  geo.setAttribute('position', new THREE.BufferAttribute(p, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(r.uv, 2));
  geo.setIndex(r.idx);
  geo.computeVertexNormals();
  geo.computeBoundingSphere();
  return geo;
}

export class ReliefGhost extends THREE.Mesh {
  /**
   * tex：靈體圖（hauntTex 回傳；真圖載入後會自動重建網格）
   * height：身高（公尺）；opts.depth：最厚處（公尺）、opts.color、opts.rim（輪廓光強度）
   */
  constructor(tex, height = 1.66, opts = {}) {
    const uniforms = { uTime: { value: 0 }, uAgit: { value: 0 }, uSeed: { value: Math.random() * 10 }, uRim: { value: opts.rim ?? 1 } };
    const mat = new THREE.MeshStandardMaterial({
      map: tex, color: opts.color ?? HAUNT_STYLE.reliefColor ?? 0x7c807e, roughness: 1.0, metalness: 0, transparent: true, opacity: 0,
      alphaTest: 0.06, depthWrite: true, fog: true, emissive: HAUNT_STYLE.reliefEmissive ?? 0x1a1f26, emissiveIntensity: 1, emissiveMap: tex, side: THREE.FrontSide,
    });
    mat.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, uniforms);
      sh.vertexShader = sh.vertexShader
        .replace('#include <common>', '#include <common>\nuniform float uTime; uniform float uAgit; uniform float uSeed;')
        .replace('#include <begin_vertex>', `#include <begin_vertex>
float hem = 1.0 - smoothstep(0.0, 0.62, uv.y);            // 越往下越飄
float hair = smoothstep(0.6, 0.95, uv.y) * (1.0 - smoothstep(0.08, 0.0, abs(uv.x - 0.5) - 0.12)); // 臉兩側的頭髮
float br = sin(uTime * 1.6 + uSeed) * 0.006;                // 呼吸
transformed.z += br * smoothstep(0.35, 0.7, uv.y);
transformed.x += sin(uTime * 1.7 + uv.y * 9.0 + uSeed) * 0.028 * hem * (1.0 + uAgit);
transformed.z += cos(uTime * 1.3 + uv.y * 7.0 + uSeed) * 0.035 * hem;
transformed.x += sin(uTime * 2.3 + uv.y * 16.0 + uSeed) * 0.012 * hair * (1.0 + 2.0 * uAgit);
// 抽搐：一段一段橫向錯位（像錄影帶跳格）
float band = floor(uv.y * 18.0);
float tick = floor(uTime * 12.0);
float gl = step(0.9, fract(sin(band * 91.7 + tick * 3.1) * 43758.5)) * uAgit;
transformed.x += (fract(sin(band * 12.9 + tick) * 999.0) - 0.5) * 0.14 * gl;
// 頭往一邊歪
float head = smoothstep(0.72, 0.85, uv.y);
transformed.x += sin(uTime * 0.7 + uSeed) * 0.03 * head * (0.4 + uAgit);`);
      sh.fragmentShader = sh.fragmentShader
        .replace('#include <common>', '#include <common>\nuniform float uRim; uniform float uTime;')
        .replace('#include <map_fragment>', `#include <map_fragment>
diffuseColor.a = opacity * smoothstep(0.3, 0.85, diffuseColor.a / max(opacity, 0.01)); // 收掉去背留下的半透明白邊
${HAUNT_STYLE.despill ? DESPILL : ''}`)
        .replace('#include <opaque_fragment>', `float fres = pow(1.0 - abs(dot(normalize(normal), normalize(vViewPosition))), 4.0); // 只留最外緣一條細邊，太寬會變成一圈光暈
outgoingLight += vec3(${(HAUNT_STYLE.reliefRim || [0.55, 0.64, 0.75]).join(', ')}) * fres * 0.2 * uRim * smoothstep(0.7, 1.0, diffuseColor.a / max(opacity, 0.01));
outgoingLight = outgoingLight * 1.25 / (1.0 + dot(outgoingLight, vec3(0.333)) * 1.1); // 手電筒貼近也不會整片過曝
outgoingLight *= 0.92 + 0.08 * sin(uTime * 23.0 + gl_FragCoord.y * 0.05); // 微微的掃描閃爍
#include <opaque_fragment>`);
    };
    super(new THREE.BufferGeometry(), mat);
    this.tex = tex; this.h = height; this.depth = opts.depth ?? height * 0.12; this.uniforms = uniforms;
    this.frustumCulled = false; this.renderOrder = 4;
    this.castShadow = true;
    this.customDepthMaterial = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: tex, alphaTest: 0.5 });
    this._img = null; this.yaw = null;
    this.rebuild();
    // 腳下的黑霧
    this.mist = [];
    const mt = opts.mistTex;
    if (mt) for (let i = 0; i < 3; i++) {
      const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: mt, color: 0x0b0c0e, transparent: true, depthWrite: false, opacity: 0 }));
      s.scale.set(0.9, 0.5, 1); s.position.set((i - 1) * 0.18, -height / 2 + 0.12, 0.05); s.userData.ph = i * 2.1; this.add(s); this.mist.push(s);
    }
    this.onBeforeRender = () => { if (this.tex.image !== this._img) this.rebuild(); };
  }
  rebuild() {
    const img = this.tex.image; if (!img || !(img.width || img.naturalWidth)) return;
    this._img = img;
    const iw = img.width || img.naturalWidth, ih = img.height || img.naturalHeight;
    const g = makeGeometry(img, this.h * (iw / ih), this.h, this.depth);
    this.geometry.dispose(); this.geometry = g;
  }
  /** 慢半拍轉向相機（只繞垂直軸）＋動畫時間；agit＝0～1 抽搐程度 */
  tick(dt, t, cam, agit = 0) {
    this.uniforms.uTime.value = t; this.uniforms.uAgit.value += (agit - this.uniforms.uAgit.value) * Math.min(1, dt * 4);
    const want = Math.atan2(cam.x - this.position.x, cam.z - this.position.z);
    if (this.yaw === null) this.yaw = want;
    let dy = want - this.yaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy));
    this.yaw += dy * Math.min(1, dt * 3.5);
    this.rotation.set(0, this.yaw, 0);
    const op = this.material.opacity;
    for (const s of this.mist) { s.material.opacity = op * 0.45 * (0.7 + 0.3 * Math.sin(t * 1.3 + s.userData.ph)); s.material.rotation = t * 0.2 + s.userData.ph; }
  }
  dispose() {
    this.removeFromParent(); this.geometry.dispose(); this.material.dispose(); this.customDepthMaterial.dispose();
    for (const s of this.mist) s.material.dispose();
  }
}
