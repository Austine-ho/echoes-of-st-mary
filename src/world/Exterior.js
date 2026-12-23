// 醫院外場：開場在鐵門內的停車場，可繞醫院一圈
//   外牆皮（窗洞、樓層水平帶、窗台、窗框、木板封窗、窗內暗面）、窗下流淚水痕、爬牆藤蔓、落水管
//   屋頂鏽蝕招牌「聖瑪麗醫院」、正門雨遮、地下停車場坡道
//   地面（柏油停車場、植草磚步道、枯草、落葉泥地）、積水、停車格線、雜草叢
//   枯樹、鐵絲網圍籬、正門鐵門、路燈（一盞閃爍的鈉燈）、廢車與雜物
//   入口：正門被木板釘死，西側一扇破窗可以爬進大廳
//   窗後的人影：遠遠看得到，一走近就不見
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { FH } from './BuildKit.js';

const W = 48, D = 20, G = FH - 0.13;
const SITE = { x0: -18, x1: 66, z0: -30, z1: 36 };

function rng(seed) { let s = seed >>> 0; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }
function canvasTex(w, h, draw, srgb = true) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return t;
}

export class Exterior {
  constructor(b) {
    this.b = b; this.ctx = b.ctx; this.grp = b.ctx.outside; this.world = b.ctx.world;
    this.W = b.extW ?? 48; this.D = b.extD ?? 20; this.S = b.extSite ?? SITE;
    this.lq = b.ctx.assets.quality.tex !== '2k';
    this.r = rng(4242);
    this.A = b.ctx.assets;
    const pbr = (name, key, o = {}) => { const m = this.A.pbr(name, { key, ...o }); m.userData.wear = o.wear ?? 0; return m; };
    this.mat = {
      facade: pbr(b.ext?.facadeTex || 'wall_paint_cream', 'xFacade', { color: b.ext?.facade ?? 0xb4afa3, normal: 1.1, repeat: b.ext?.facadeRepeat }),
      band: pbr('wall_concrete_raw', 'xBand', { color: b.ext?.band ?? 0x8d897f }),
      asphalt: pbr('worn_asphalt', 'xAsphalt', { color: 0x8a8884, env: 0.8 }),
      paving: pbr('grass_concrete_pavement', 'xPaving', { color: 0x9a9890 }),
      grass: pbr('withered_grass', 'xGrass', { color: 0x8c8a7a }),
      mud: pbr('brown_mud_leaves_01', 'xMud', { color: 0x8a8278 }),
      conc: pbr('wall_concrete_raw', 'xConc', { color: 0x9c988e }),
      rust: pbr('metal_rust', 'xRust', { wear: 1 }),
      steel: pbr('metal_white_rust', 'xSteel', { color: 0x9a9c98, wear: 1 }),
      wood: pbr('wood_door_paint', 'xWood', { color: 0x9a968c, wear: 2 }),
    };
    this.mat.void = new THREE.MeshStandardMaterial({ color: 0x050607, roughness: 0.35, metalness: 0 });
    this.mat.glass = new THREE.MeshStandardMaterial({ color: 0x2a3236, roughness: 0.08, metalness: 0.6, envMapIntensity: 1.4 });
    this.geo = new Map(); // 依材質合併的幾何
  }

  // ---------- 小工具 ----------
  push(mat, g) { if (!this.geo.has(mat)) this.geo.set(mat, []); this.geo.get(mat).push(g.index ? g.toNonIndexed() : g); }
  box(mat, x0, x1, y0, y1, z0, z1, uv = 2.2) {
    const g = new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0); g.translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
    this.worldUV(g, uv); this.push(mat, g);
  }
  /** 依面法線取世界座標 UV（三平面投影） */
  worldUV(g, sc) {
    const p = g.attributes.position, n = g.attributes.normal, uv = g.attributes.uv;
    for (let i = 0; i < p.count; i++) {
      const ax = Math.abs(n.getX(i)), ay = Math.abs(n.getY(i));
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
      if (ay > 0.5) uv.setXY(i, x / sc, z / sc); else if (ax > 0.5) uv.setXY(i, z / sc, y / sc); else uv.setXY(i, x / sc, y / sc);
    }
  }
  solid(x0, x1, z0, z1, h = 2.2, y = G) { this.world.addBox(Math.min(x0, x1), Math.max(x0, x1), y, y + h, Math.min(z0, z1), Math.max(z0, z1), 'prop'); }
  model(name, x, z, ry = 0, o = {}) {
    const m = this.A.clone(name); if (!m) return null;
    m.scale.setScalar(o.scale ?? 1); m.position.set(x, o.y ?? G, z); m.rotation.y = ry;
    if (o.tilt) { m.rotation.x = o.tilt[0]; m.rotation.z = o.tilt[1]; }
    m.traverse((c) => { if (c.isMesh) { c.castShadow = o.shadow ?? true; c.receiveShadow = true; } });
    m.userData.shadow = o.shadow ?? true; // 邊玩邊下載：模型晚點才放進來時沿用
    this.grp.add(m);
    if (o.solid) this.solid(x - o.solid[0] / 2, x + o.solid[0] / 2, z - o.solid[1] / 2, z + o.solid[1] / 2, o.solid[2] ?? 1.2, o.y ?? G);
    return m;
  }
  /** 地面區塊：世界座標 UV 的平面 */
  ground(mat, x0, x1, z0, z1, sc, y = G) {
    if (x1 - x0 < 0.01 || z1 - z0 < 0.01) return;
    const g = new THREE.PlaneGeometry(x1 - x0, z1 - z0, Math.max(1, Math.round((x1 - x0) / 8)), Math.max(1, Math.round((z1 - z0) / 8)));
    g.rotateX(-Math.PI / 2); g.translate((x0 + x1) / 2, y, (z0 + z1) / 2);
    const p = g.attributes.position, uv = g.attributes.uv;
    for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / sc, -p.getZ(i) / sc);
    this.push(mat, g);
  }
  /** 矩形扣掉一個洞，回傳剩下的矩形 */
  minus([x0, x1, z0, z1], [hx0, hx1, hz0, hz1]) {
    if (hx1 <= x0 || hx0 >= x1 || hz1 <= z0 || hz0 >= z1) return [[x0, x1, z0, z1]];
    const out = [];
    if (hz0 > z0) out.push([x0, x1, z0, hz0]);
    if (hz1 < z1) out.push([x0, x1, hz1, z1]);
    const a = Math.max(z0, hz0), c = Math.min(z1, hz1);
    if (hx0 > x0) out.push([x0, hx0, a, c]);
    if (hx1 < x1) out.push([hx1, x1, a, c]);
    return out;
  }

  build() {
    this.facade();
    this.roofSign();
    this.canopy();
    this.ramp();
    this.groundPlan();
    this.trees();
    this.fence();
    this.vegetation();
    this.ivy();
    this.dripStains();
    this.props();
    this.entrances();
    this.ghostWindow();
    if (!this.b.ext?.noRoofGarden) this.roofGarden();
    for (const [f, list] of Object.entries(this.voids || {})) { const m = new THREE.Mesh(mergeGeometries(list), this.mat.void); m.name = 'exterior|void' + f; this.grp.add(m); (this.voidMesh = this.voidMesh || {})[f] = m; }
    for (const [mat, list] of this.geo) {
      const m = new THREE.Mesh(mergeGeometries(list, false), mat);
      m.castShadow = mat !== this.mat.asphalt && mat !== this.mat.grass && mat !== this.mat.mud && mat !== this.mat.paving;
      m.receiveShadow = true; m.name = 'exterior|' + (mat.name || 'mat');
      this.grp.add(m);
    }
    return { update: (dt, cam, floor) => this.update(dt, cam, floor) };
  }

  // ---------- 外牆皮 ----------
  faceInfo(face) {
    if (this.b.extFaces?.[face]) return this.b.extFaces[face]; // 其他景點：口字形等（含中庭內側立面）
    // 外牆外表面位置、沿牆方向、外法線
    return {
      S: { fixed: 'z', at: -0.3, n: new THREE.Vector3(0, 0, -1), u0: -0.3, u1: this.W + 0.3 },
      N: { fixed: 'z', at: this.D + 0.3, n: new THREE.Vector3(0, 0, 1), u0: -0.3, u1: this.W + 0.3 },
      W: { fixed: 'x', at: -0.3, n: new THREE.Vector3(-1, 0, 0), u0: -0.3, u1: this.D + 0.3 },
      E: { fixed: 'x', at: this.W + 0.3, n: new THREE.Vector3(1, 0, 0), u0: -0.3, u1: this.D + 0.3 },
    }[face];
  }
  faceKeys() { return this.b.extFaces ? Object.keys(this.b.extFaces) : ['S', 'N', 'W', 'E']; }
  toWorld(face, u, y, off) {
    const fi = this.faceInfo(face), at = fi.at + (fi.n.x + fi.n.z) * off;
    return fi.fixed === 'z' ? new THREE.Vector3(u, y, at) : new THREE.Vector3(at, y, u);
  }
  facade() {
    const ops = this.b.extOpen || [];
    const roofF = 7;
    for (const face of this.faceKeys()) {
      const fi = this.faceInfo(face);
      for (let f = 1; f <= roofF; f++) {
        const y0 = f === 1 ? G - 0.06 : f * FH, y1 = f === roofF ? roofF * FH + 1.1 : (f + 1) * FH;
        const shape = new THREE.Shape();
        shape.moveTo(fi.u0 - 0.012, y0); shape.lineTo(fi.u1 + 0.012, y0); shape.lineTo(fi.u1 + 0.012, y1); shape.lineTo(fi.u0 - 0.012, y1); shape.lineTo(fi.u0 - 0.012, y0);
        const here = ops.filter((o) => o.f === f && o.face === face);
        for (const o of here) {
          const hy0 = Math.max(y0 + 0.02, f * FH + o.sill), hy1 = Math.min(y1 - 0.02, f * FH + o.sill + o.h);
          const h = new THREE.Path(); h.moveTo(o.a - o.w / 2, hy0); h.lineTo(o.a - o.w / 2, hy1); h.lineTo(o.a + o.w / 2, hy1); h.lineTo(o.a + o.w / 2, hy0); h.lineTo(o.a - o.w / 2, hy0);
          shape.holes.push(h);
        }
        const g = new THREE.ShapeGeometry(shape);
        const p = g.attributes.position, nrm = g.attributes.normal, uv = g.attributes.uv;
        for (let i = 0; i < p.count; i++) {
          const u = p.getX(i), y = p.getY(i), w = this.toWorld(face, u, y, 0.014);
          p.setXYZ(i, w.x, w.y, w.z); nrm.setXYZ(i, fi.n.x, 0, fi.n.z); uv.setXY(i, u / 3.6 + (face === 'N' || face === 'E' ? 0.37 : 0), y / 3.6);
        }
        // 讓三角形朝外
        const flip = fi.n.z < 0 || fi.n.x > 0;
        if (flip) { const idx = g.index.array; for (let i = 0; i < idx.length; i += 3) { const t = idx[i]; idx[i] = idx[i + 2]; idx[i + 2] = t; } }
        this.push(this.mat.facade, g);
        // 樓層水平帶（樓板邊緣，突出外牆）
        if (f >= 2) this.band(face, f * FH - 0.2, f * FH + 0.14, 0.12);
        for (const o of here) this.windowDress(face, f, o);
      }
      // 沒有開口的立面：封死的假窗（磚砌或木板），避免整面空白
      for (let f = 2; f <= 6; f++) {
        const here = ops.filter((o) => o.f === f && o.face === face);
        for (let u = fi.u0 + 3; u < fi.u1 - 2; u += 5.5) {
          if (here.some((o) => Math.abs(o.a - u) < 2.6)) continue;
          this.blindWindow(face, f, u);
        }
      }
      // 屋頂女兒牆壓頂
      this.band(face, roofF * FH + 1.1, roofF * FH + 1.22, 0.06);
      // 一樓勒腳（深色水泥）
      this.band(face, G - 0.06, G + 0.45, 0.04, this.mat.band);
    }
    // 落水管
    const pipes = [[-0.45, -0.45], [this.W + 0.45, -0.45], [-0.45, this.D + 0.45], [this.W + 0.45, this.D + 0.45], [12, -0.42], [30, -0.42], [24, this.D + 0.42], [-0.42, 10]];
    pipes.forEach(([x, z], i) => {
      const broken = i === 4 || i === 6;
      const top = 7 * FH + 1.0, bot = broken ? 2.6 * FH : G + 0.1;
      const g = new THREE.CylinderGeometry(0.06, 0.06, top - bot, 10); g.translate(x, (top + bot) / 2, z); this.worldUV(g, 0.5); this.push(this.mat.rust, g);
      for (let y = bot + 0.6; y < top; y += 2.4) { const c = new THREE.CylinderGeometry(0.075, 0.075, 0.06, 10); c.translate(x, y, z); this.push(this.mat.rust, c); }
      if (broken) { const s = new THREE.CylinderGeometry(0.06, 0.06, 1.6, 10); s.rotateZ(1.2); s.translate(x + 0.9, G + 0.12, z - 0.6); this.push(this.mat.rust, s); }
      else { const e = new THREE.CylinderGeometry(0.06, 0.07, 0.4, 10); e.rotateX(i < 2 || i === 5 ? 0.9 : -0.9); e.translate(x, G + 0.2, z + (z < 10 ? -0.15 : 0.15)); this.push(this.mat.rust, e); }
    });
  }
  blindWindow(face, f, u) {
    const r = this.r, w = 1.6, h = 2.3, y0 = f * FH + 0.9, y1 = y0 + h;
    const a = this.toWorld(face, u - w / 2 - 0.08, y0 - 0.07, 0), b = this.toWorld(face, u + w / 2 + 0.08, y0, 0.12);
    this.box(this.mat.band, Math.min(a.x, b.x), Math.max(a.x, b.x), y0 - 0.07, y0, Math.min(a.z, b.z), Math.max(a.z, b.z));
    // 窗框邊（略突出）
    const fr = (u0, u1, ya, yb) => { const p = this.toWorld(face, u0, ya, 0), q = this.toWorld(face, u1, yb, 0.05); this.box(this.mat.band, Math.min(p.x, q.x), Math.max(p.x, q.x), ya, yb, Math.min(p.z, q.z), Math.max(p.z, q.z)); };
    fr(u - w / 2 - 0.1, u - w / 2, y0, y1 + 0.1); fr(u + w / 2, u + w / 2 + 0.1, y0, y1 + 0.1); fr(u - w / 2, u + w / 2, y1, y1 + 0.1);
    if (r() < 0.5) { // 磚／水泥封窗（比牆面暗）
      const p = this.toWorld(face, u - w / 2, y0, 0.005), q = this.toWorld(face, u + w / 2, y1, 0.02);
      this.box(this.mat.conc, Math.min(p.x, q.x), Math.max(p.x, q.x), y0, y1, Math.min(p.z, q.z), Math.max(p.z, q.z));
    } else { // 暗窗＋木板
      const fi = this.faceInfo(face), g = new THREE.PlaneGeometry(w, h); g.lookAt(fi.n); const p = this.toWorld(face, u, (y0 + y1) / 2, 0.006); g.translate(p.x, p.y, p.z); this.push(this.mat.void, g);
      for (let i = 0; i < 5; i++) { const bg = new THREE.BoxGeometry(w + 0.3, 0.2, 0.03); bg.rotateZ((r() - 0.5) * 0.25); if (fi.fixed === 'x') bg.rotateY(Math.PI / 2); const q = this.toWorld(face, u, y0 + 0.2 + i * 0.45, 0.04); bg.translate(q.x, q.y, q.z); this.worldUV(bg, 1.2); this.push(this.mat.wood, bg); }
    }
    (this.blind = this.blind || []).push({ face, f, u });
  }
  band(face, y0, y1, out, mat = this.mat.band) {
    const fi = this.faceInfo(face);
    const a = this.toWorld(face, fi.u0 - out, y0, 0), b = this.toWorld(face, fi.u1 + out, y1, out);
    this.box(mat, Math.min(a.x, b.x), Math.max(a.x, b.x), y0, y1, Math.min(a.z, b.z), Math.max(a.z, b.z));
  }
  windowDress(face, f, o) {
    const fi = this.faceInfo(face), r = this.r;
    const y0 = f * FH + o.sill, y1 = y0 + o.h;
    // 窗台（突出、斜放的水泥）
    if (o.sill > 0.2) {
      const a = this.toWorld(face, o.a - o.w / 2 - 0.08, y0 - 0.07, 0), b = this.toWorld(face, o.a + o.w / 2 + 0.08, y0, 0.12);
      this.box(this.mat.band, Math.min(a.x, b.x), Math.max(a.x, b.x), y0 - 0.07, y0, Math.min(a.z, b.z), Math.max(a.z, b.z));
    }
    // 窗洞內側四周（牆厚）
    const depth = 0.294;
    const side = (u0, u1, ya, yb) => { const a = this.toWorld(face, u0, ya, -depth), b = this.toWorld(face, u1, yb, 0.01); this.box(this.mat.facade, Math.min(a.x, b.x), Math.max(a.x, b.x), ya, yb, Math.min(a.z, b.z), Math.max(a.z, b.z)); };
    const e = 0.006; // 往窗洞凸一點：跟室內牆的切面同一平面的話，手電筒掃過窗邊會閃
    side(o.a - o.w / 2 - 0.02, o.a - o.w / 2 + e, y0, y1); side(o.a + o.w / 2 - e, o.a + o.w / 2 + 0.02, y0, y1); side(o.a - o.w / 2 + e, o.a + o.w / 2 - e, y1 - e, y1 + 0.02);
    if (o.sill > 0.2) side(o.a - o.w / 2 + e, o.a + o.w / 2 - e, y0 - 0.02, y0 + e);
    if (f === 1 || o.noFrame) return; // 一樓窗框在室內模型裡
    // 窗後暗面（從外面看不進去的黑暗房間）；人在該樓層時隱藏（見 update）
    {
      const a = this.toWorld(face, o.a - o.w / 2, y0, -depth + 0.02), g = new THREE.PlaneGeometry(o.w, o.h);
      g.lookAt(fi.n); g.translate(a.x + (fi.fixed === 'z' ? o.w / 2 : 0), y0 + o.h / 2, a.z + (fi.fixed === 'x' ? o.w / 2 : 0));
      ((this.voids = this.voids || {})[f] = this.voids[f] || []).push(g);
    }
    if (o.balcony) { this.balcony(face, f, o); return; }
    const kind = f === 6 ? 'bars' : r() < 0.28 ? 'boards' : 'frame';
    const at = (u, y, off) => this.toWorld(face, u, y, off);
    const bar = (u0, u1, ya, yb, off, th = 0.045, mat = this.mat.steel) => { const a = at(u0, ya, off - th / 2), b = at(u1, yb, off + th / 2); this.box(mat, Math.min(a.x, b.x), Math.max(a.x, b.x), ya, yb, Math.min(a.z, b.z), Math.max(a.z, b.z), 0.6); };
    const off = -0.12;
    if (kind === 'bars') {
      for (let u = o.a - o.w / 2 + 0.1; u < o.a + o.w / 2; u += 0.13) bar(u - 0.012, u + 0.012, y0, y1, 0.02, 0.025, this.mat.rust);
      bar(o.a - o.w / 2, o.a + o.w / 2, y0 + o.h * 0.5 - 0.02, y0 + o.h * 0.5 + 0.02, 0.02, 0.025, this.mat.rust);
    }
    if (kind === 'boards') {
      const n = 4 + Math.floor(r() * 3);
      for (let i = 0; i < n; i++) {
        const y = y0 + 0.15 + (i / n) * (o.h - 0.3), g = new THREE.BoxGeometry(o.w + 0.3, 0.2, 0.03);
        g.rotateZ((r() - 0.5) * 0.25); if (fi.fixed === 'x') g.rotateY(Math.PI / 2);
        const p = at(o.a + (r() - 0.5) * 0.1, y, 0.04); g.translate(p.x, p.y, p.z); this.worldUV(g, 1.2); this.push(this.mat.wood, g);
      }
      return;
    }
    // 鋼窗框：外框＋十字分隔；部分玻璃還在、部分破了
    bar(o.a - o.w / 2, o.a + o.w / 2, y0, y0 + 0.05, off); bar(o.a - o.w / 2, o.a + o.w / 2, y1 - 0.05, y1, off);
    bar(o.a - o.w / 2, o.a - o.w / 2 + 0.05, y0, y1, off); bar(o.a + o.w / 2 - 0.05, o.a + o.w / 2, y0, y1, off);
    bar(o.a - 0.02, o.a + 0.02, y0, y1, off); bar(o.a - o.w / 2, o.a + o.w / 2, y0 + o.h * 0.62 - 0.02, y0 + o.h * 0.62 + 0.02, off);
    for (const [uc, yc, w, h] of [[o.a - o.w / 4, y0 + o.h * 0.31, o.w / 2, o.h * 0.62], [o.a + o.w / 4, y0 + o.h * 0.31, o.w / 2, o.h * 0.62], [o.a - o.w / 4, y0 + o.h * 0.81, o.w / 2, o.h * 0.38], [o.a + o.w / 4, y0 + o.h * 0.81, o.w / 2, o.h * 0.38]]) {
      const k = r(); if (k < 0.35) continue;
      const g = k < 0.6 ? this.shard(w - 0.04, h - 0.04) : new THREE.PlaneGeometry(w - 0.04, h - 0.04);
      g.lookAt(fi.n); const p = at(uc, yc, off - 0.01); g.translate(p.x, p.y, p.z); this.push(this.mat.glass, g);
    }
  }
  /** 破玻璃：保留邊緣的鋸齒碎片 */
  shard(w, h) {
    const r = this.r, s = new THREE.Shape(), cx = (r() - 0.5) * w * 0.3, cy = (r() - 0.5) * h * 0.3;
    const pts = [];
    const n = 14;
    for (let i = 0; i < n; i++) {
      const t = (i / n) * Math.PI * 2, ex = Math.cos(t) * w / 2, ey = Math.sin(t) * h / 2;
      const k = 0.35 + r() * 0.55;
      pts.push([cx + (ex - cx) * k, cy + (ey - cy) * k]);
    }
    // 外框 → 內部鋸齒洞
    s.moveTo(-w / 2, -h / 2); s.lineTo(w / 2, -h / 2); s.lineTo(w / 2, h / 2); s.lineTo(-w / 2, h / 2); s.lineTo(-w / 2, -h / 2);
    const hole = new THREE.Path(); pts.forEach(([x, y], i) => (i ? hole.lineTo(x, y) : hole.moveTo(x, y))); hole.lineTo(pts[0][0], pts[0][1]);
    s.holes.push(hole);
    return new THREE.ShapeGeometry(s);
  }

  // ---------- 屋頂招牌 ----------
  roofSign() {
    const E = this.b.ext || {}, chars = E.sign || ['聖', '瑪', '麗', '醫', '院'], fallen = E.fallen ?? 3, y = 7 * FH + 1.25, x0 = 14.2, step = 4.9, z = 0.6;
    // 鋼架
    this.box(this.mat.rust, x0 - 2, x0 + step * 4 + 2, y + 0.1, y + 0.22, z - 0.05, z + 0.05, 0.6);
    this.box(this.mat.rust, x0 - 2, x0 + step * 4 + 2, y + 3.0, y + 3.1, z + 0.25, z + 0.33, 0.6);
    for (let i = 0; i <= 8; i++) { const x = x0 - 2 + i * (step * 4 + 4) / 8; this.box(this.mat.rust, x - 0.04, x + 0.04, y, y + 3.2, z + 0.2, z + 0.3, 0.6); const g = new THREE.BoxGeometry(0.05, 0.05, 1.6); g.rotateX(-0.9); g.translate(x, y + 1.3, z + 0.9); this.push(this.mat.rust, g); }
    chars.forEach((ch, i) => {
      const tex = canvasTex(256, 256, (c, w, h) => {
        c.clearRect(0, 0, w, h);
        c.font = 'bold 228px "Noto Serif TC","PingFang TC","Heiti TC","Microsoft JhengHei",serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
        c.fillStyle = '#b9b2a2'; c.fillText(ch, w / 2, h / 2 + 8);
        c.globalCompositeOperation = 'source-atop';
        const r = rng(77 + i);
        for (let k = 0; k < 900; k++) { c.fillStyle = r() < 0.6 ? `rgba(92,48,20,${0.2 + r() * 0.5})` : `rgba(30,28,24,${0.2 + r() * 0.4})`; const x = r() * w, yy = r() * h; c.fillRect(x, yy, 2 + r() * 9, 2 + r() * 30); }
        c.globalCompositeOperation = 'destination-out';
        for (let k = 0; k < 40; k++) { c.beginPath(); c.arc(r() * w, r() * h, 2 + r() * 7, 0, 7); c.fill(); }
      });
      const m = new THREE.MeshStandardMaterial({ map: tex, alphaTest: 0.4, side: THREE.DoubleSide, roughness: 0.75, metalness: 0.3 });
      m.userData.noWear = true;
      const g = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 3.2), m);
      g.position.set(x0 + i * step, y + 1.75, z); g.rotation.y = Math.PI; g.castShadow = true;
      if (i === fallen) { g.rotation.z = 0.32; g.position.y -= 0.55; g.position.x += 0.3; } // 「醫」脫落一邊、斜掛
      this.grp.add(g);
    });
  }

  // ---------- 正門雨遮 ----------
  canopy() {
    const x0 = 12.8, x1 = 22.2, z0 = -5.2, yb = FH + 2.95, yt = yb + 0.3;
    this.box(this.mat.band, x0, x1, yb, yt, z0, -0.3);
    this.box(this.mat.band, x0, x1, yt, yt + 0.25, z0, z0 + 0.12); // 雨遮前緣
    for (const x of [13.4, 21.6]) { this.box(this.mat.conc, x - 0.2, x + 0.2, G, yb, z0 + 0.4, z0 + 0.8); this.solid(x - 0.22, x + 0.22, z0 + 0.38, z0 + 0.82, 3); }
    // 招牌字：門診部（褪色）
    const tex = canvasTex(512, 96, (c, w, h) => {
      c.fillStyle = '#6f6a60'; c.fillRect(0, 0, w, h);
      c.font = 'bold 64px "PingFang TC","Heiti TC","Microsoft JhengHei",sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
      c.fillStyle = (this.b.ext?.canopyColor) || 'rgba(150,40,34,0.85)'; c.fillText(this.b.ext?.canopy || '聖瑪麗醫院　門診部', w / 2, h / 2 + 4);
      const r = rng(9); for (let k = 0; k < 500; k++) { c.fillStyle = `rgba(40,32,24,${r() * 0.35})`; c.fillRect(r() * w, r() * h, 1 + r() * 4, 4 + r() * 30); }
    });
    const m = new THREE.Mesh(new THREE.PlaneGeometry(6, 1.1), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.9 }));
    m.position.set(17.5, yt + 0.55, z0 - 0.02); m.rotation.y = Math.PI; m.material.userData.wear = 0;
    this.grp.add(m);
    this.box(this.mat.band, 14.4, 20.6, yt + 0.25, yt + 1.15, z0 + 0.02, z0 + 0.1);
  }

  // ---------- 地下停車場坡道 ----------
  ramp() {
    const x0 = 34.2, x1 = 37.8, zt = -12, zb = -0.3;
    this.rampHole = [x0 - 0.3, x1 + 0.3, zt, zb];
    // 斜坡面
    const g = new THREE.PlaneGeometry(x1 - x0, Math.hypot(zb - zt, G), 2, 8);
    g.rotateX(-Math.PI / 2 - Math.atan2(G, zb - zt)); g.translate((x0 + x1) / 2, G / 2, (zt + zb) / 2);
    const p = g.attributes.position, uv = g.attributes.uv; for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / 3, p.getZ(i) / 3);
    this.push(this.mat.conc, g);
    this.world.addRamp(x0, x1, zt, zb, 'z', zt, G, zb, 0);
    // 擋土牆（兼護欄）
    for (const [a, b] of [[x0 - 0.3, x0], [x1, x1 + 0.3]]) { this.box(this.mat.conc, a, b, -0.2, G + 0.9, zt, zb); this.world.addBox(a, b, -0.2, G + 0.9, zt, zb, 'prop'); }
    // 坡道底的地下室入口：室外時 B1 不繪製，用暗面代替（B1 室內看不到外場群組）
    { const v = new THREE.Mesh(new THREE.PlaneGeometry(x1 - x0, 2.6), this.mat.void); v.rotation.y = Math.PI; v.position.set((x0 + x1) / 2, 1.3, -0.32); this.grp.add(v); }
    // 坡道頂：鐵絲網門鎖著
    this.fencePanel(x0, zt - 0.05, x1, zt - 0.05, 2.0, true);
    this.world.addBox(x0, x1, G - 0.5, G + 2.2, zt - 0.2, zt + 0.1, 'prop');
    this.b.info(1, 36, G - FH + 1.2, zt - 0.4, '鐵絲網門', 'gateLocked');
  }

  // ---------- 地面 ----------
  groundPlan() {
    const S = this.S, hole = this.rampHole;
    const lay = (mat, rect, sc) => { for (const r of this.minus(rect, hole)) this.ground(mat, r[0], r[1], r[2], r[3], sc); };
    // 前方柏油停車場
    lay(this.mat.asphalt, [S.x0, S.x1, S.z0, -6], 4);
    // 建築周圍植草磚步道（前廣場較寬）
    lay(this.mat.paving, [S.x0 + 6, S.x1 - 6, -6, -0.3], 2.5);
    this.ground(this.mat.paving, -3, -0.3, -0.3, this.D + 0.3, 2.5); this.ground(this.mat.paving, this.W + 0.3, this.W + 3, -0.3, this.D + 0.3, 2.5);
    this.ground(this.mat.paving, -3, this.W + 3, this.D + 0.3, this.D + 3, 2.5);
    // 其餘：枯草、北側落葉泥地
    this.ground(this.mat.grass, S.x0, S.x0 + 6, -6, -0.3, 3); this.ground(this.mat.grass, S.x1 - 6, S.x1, -6, -0.3, 3);
    this.ground(this.mat.grass, S.x0, -3, -0.3, this.D + 3, 3); this.ground(this.mat.grass, this.W + 3, S.x1, -0.3, this.D + 3, 3);
    this.ground(this.mat.mud, S.x0, S.x1, this.D + 3, S.z1, 3);
    // 圍籬外：大片枯草（略低，霧裡看不清邊界）
    for (const r of [[-140, S.x0, -140, 140], [S.x1, 160, -140, 140], [S.x0, S.x1, -140, S.z0], [S.x0, S.x1, S.z1, 140]]) this.ground(this.mat.grass, r[0], r[1], r[2], r[3], 3, G - 0.02);
    // 走得到的地面（建築四周）
    for (const r of [[S.x0, S.x1, S.z0, -0.3], [S.x0, S.x1, this.D + 0.3, S.z1], [S.x0, -0.3, -0.3, this.D + 0.3], [this.W + 0.3, S.x1, -0.3, this.D + 0.3]])
      for (const q of this.minus(r, hole)) this.world.addFlat(q[0], q[1], q[2], q[3], G);
    // 停車格線（褪色）與積水
    const lineM = new THREE.MeshStandardMaterial({ color: 0xc9c3ad, roughness: 0.9, transparent: true, opacity: 0.38, polygonOffset: true, polygonOffsetFactor: -2, depthWrite: false });
    const lines = [];
    for (const zr of [[-27, -21.5], [-14, -8.5]]) for (let x = -14; x <= 62; x += 2.6) {
      if (x > 14 && x < 21) continue;
      const g = new THREE.PlaneGeometry(0.1, zr[1] - zr[0]); g.rotateX(-Math.PI / 2); g.translate(x, G + 0.004, (zr[0] + zr[1]) / 2); lines.push(g);
    }
    const lm = new THREE.Mesh(mergeGeometries(lines), lineM); lm.receiveShadow = true; this.grp.add(lm);
    const puddleTex = canvasTex(128, 128, (c, w, h) => { const g = c.createRadialGradient(w / 2, h / 2, 4, w / 2, h / 2, w / 2); g.addColorStop(0, '#fff'); g.addColorStop(0.65, '#fff'); g.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = g; c.fillRect(0, 0, w, h); }, false);
    const pm = new THREE.MeshStandardMaterial({ color: 0x0b0d0e, roughness: 0.04, metalness: 0.0, envMapIntensity: 2.5, alphaMap: puddleTex, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3 });
    const r = this.r;
    for (let i = 0; i < 18; i++) {
      const x = S.x0 + 3 + r() * (S.x1 - S.x0 - 6), z = S.z0 + 2 + r() * 22;
      if (x > hole[0] - 1 && x < hole[1] + 1 && z > hole[2] - 1) continue;
      const m = new THREE.Mesh(new THREE.PlaneGeometry(1.5 + r() * 4, 1 + r() * 2.5), pm);
      m.rotation.set(-Math.PI / 2, 0, r() * 3); m.position.set(x, G + 0.006, z); m.receiveShadow = true; this.grp.add(m);
    }
  }

  // ---------- 枯樹（程序生成，分岔、彎曲） ----------
  trees() {
    const stump = this.A.models.tree_stump_01;
    let bark = null;
    stump?.traverse((o) => { if (!bark && o.isMesh) bark = o.material.clone(); });
    if (!bark) bark = new THREE.MeshStandardMaterial({ color: 0x3b342c, roughness: 0.95 });
    bark.color.set(0x8a8278); bark.userData.wear = 3;
    if (bark.map) { bark.map = bark.map.clone(); bark.map.wrapS = bark.map.wrapT = THREE.RepeatWrapping; bark.map.needsUpdate = true; }
    const spots = [[-12, -2], [-13, 14], [-9, 28], [4, 30], [19, 32], [33, 29], [52, 31], [61, 22], [60, 6], [58, -3], [-15, -18], [63, -22], [2, -4.5], [33, -4.2]];
    this.bark = bark;
    spots.forEach(([x, z], i) => this.deadTree(x, G, z, 900 + i, 1));
    // 倒下的樹幹與樹樁
    this.model('dead_tree_trunk_02', -8, 22, 0.7, { solid: [3, 1.2, 0.8] });
    this.model('dead_tree_trunk', 56, 27, 2.1, { solid: [2.6, 0.8, 0.5] });
    this.model('tree_stump_01', -14, 6, 1, { solid: [1.2, 1.2, 0.5] });
    this.model('tree_stump_01', 59, 14, 2.4, { scale: 0.8, solid: [1, 1, 0.4] });
  }
  deadTree(x, y, z, seed, scale) {
    const bark = this.bark;
    {
      const r = rng(seed), parts = [];
      const grow = (p, dir, len, rad, depth) => {
        let cur = p.clone(), d = dir.clone();
        const segs = Math.max(2, Math.round(len / 0.8));
        for (let s = 0; s < segs; s++) {
          d.x += (r() - 0.5) * 0.35; d.z += (r() - 0.5) * 0.35; d.y += 0.05; d.normalize();
          const sl = len / segs, r0 = rad * (1 - s / segs * 0.55), r1 = rad * (1 - (s + 1) / segs * 0.55);
          const g = new THREE.CylinderGeometry(r1, r0, sl, depth < 2 ? 7 : 5, 1, true);
          g.translate(0, sl / 2, 0);
          g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d));
          g.translate(cur.x, cur.y, cur.z);
          parts.push(g);
          cur = cur.clone().addScaledVector(d, sl);
          if (depth < 3 && s >= 1 && r() < 0.55) {
            const nd = d.clone().add(new THREE.Vector3((r() - 0.5) * 1.8, 0.2 + r() * 0.4, (r() - 0.5) * 1.8)).normalize();
            grow(cur, nd, len * (0.45 + r() * 0.25), r1 * 0.7, depth + 1);
          }
        }
        if (depth < 3) grow(cur, d.clone().add(new THREE.Vector3((r() - 0.5), 0.3, (r() - 0.5))).normalize(), len * 0.5, rad * 0.4, depth + 1);
      };
      const h = (3.2 + r() * 2.8) * scale, rad = (0.16 + r() * 0.12) * scale;
      grow(new THREE.Vector3(0, -0.3, 0), new THREE.Vector3((r() - 0.5) * 0.2, 1, (r() - 0.5) * 0.2).normalize(), h, rad, 0);
      const geo = mergeGeometries(parts.map((g) => g.toNonIndexed()), false);
      const p = geo.attributes.position, uv = geo.attributes.uv;
      for (let k = 0; k < p.count; k++) uv.setXY(k, Math.atan2(p.getZ(k), p.getX(k)) * 0.3 + p.getX(k) * 0.5, p.getY(k) * 0.8);
      geo.computeVertexNormals();
      const m = new THREE.Mesh(geo, bark); m.position.set(x, y, z); m.rotation.y = r() * 6; m.castShadow = true; m.receiveShadow = true;
      this.grp.add(m);
      this.solid(x - rad * 1.4, x + rad * 1.4, z - rad * 1.4, z + rad * 1.4, 3, y);
    }
  }

  // ---------- 鐵絲網圍籬 ----------
  fencePanel(xa, za, xb, zb, h = 2.4, top = false) {
    if (!this.chainMat) {
      const tex = canvasTex(128, 128, (c, w, h) => {
        c.clearRect(0, 0, w, h); c.strokeStyle = '#fff'; c.lineWidth = 2.6;
        for (let i = -w; i < w * 2; i += 16) { c.beginPath(); c.moveTo(i, 0); c.lineTo(i + h, h); c.stroke(); c.beginPath(); c.moveTo(i, h); c.lineTo(i + h, 0); c.stroke(); }
      }, false);
      tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
      this.chainMat = new THREE.MeshStandardMaterial({ color: 0x6e6a62, metalness: 0.7, roughness: 0.55, alphaMap: tex, transparent: true, alphaTest: 0.04, depthWrite: false, side: THREE.DoubleSide });
      this.chainMat.userData.noWear = true;
    }
    const len = Math.hypot(xb - xa, zb - za), g = new THREE.PlaneGeometry(len, h);
    const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * len / 0.35, uv.getY(i) * h / 0.35);
    g.rotateY(-Math.atan2(zb - za, xb - xa)); g.translate((xa + xb) / 2, G + h / 2 + 0.05, (za + zb) / 2);
    (this.chainGeo = this.chainGeo || []).push(g);
    if (top) for (const [x, z] of [[xa, za], [xb, zb]]) { const p = new THREE.CylinderGeometry(0.04, 0.04, h + 0.2, 8); p.translate(x, G + (h + 0.2) / 2, z); this.push(this.mat.steel, p); }
  }
  fence() {
    const S = this.S, r = this.r, step = 3;
    const sides = [[S.x0, S.z0, S.x1, S.z0], [S.x1, S.z0, S.x1, S.z1], [S.x1, S.z1, S.x0, S.z1], [S.x0, S.z1, S.x0, S.z0]];
    for (const [xa, za, xb, zb] of sides) {
      const len = Math.hypot(xb - xa, zb - za), n = Math.round(len / step);
      for (let i = 0; i < n; i++) {
        const t0 = i / n, t1 = (i + 1) / n;
        const ax = xa + (xb - xa) * t0, az = za + (zb - za) * t0, bx = xa + (xb - xa) * t1, bz = za + (zb - za) * t1;
        const mx = (ax + bx) / 2;
        if (za === S.z0 && zb === S.z0 && mx > 14 && mx < 21) continue; // 正門
        const post = new THREE.CylinderGeometry(0.035, 0.04, 2.6, 8); post.rotateZ((r() - 0.5) * 0.06); post.translate(ax, G + 1.3, az); this.push(this.mat.steel, post);
        const k = r();
        if (k < 0.06) continue; // 缺一片
        if (k < 0.12) { // 倒在地上
          const len2 = Math.hypot(bx - ax, bz - az), g = new THREE.PlaneGeometry(len2, 2.2); const uv = g.attributes.uv; for (let q = 0; q < uv.count; q++) uv.setXY(q, uv.getX(q) * len2 / 0.35, uv.getY(q) * 2.2 / 0.35);
          g.rotateX(-Math.PI / 2 + 0.08); g.rotateY(-Math.atan2(bz - az, bx - ax)); g.translate((ax + bx) / 2, G + 0.12, (az + bz) / 2 + (za === S.z0 ? -1 : 1)); this.chainGeo.push(g); continue;
        }
        this.fencePanel(ax, az, bx, bz, k < 0.3 ? 1.9 + r() * 0.3 : 2.4);
      }
    }
    // 圍籬碰撞（整圈）
    const t = 0.15;
    this.world.addBox(S.x0 - t, S.x1 + t, G, G + 3, S.z0 - t, S.z0 + t, 'prop');
    this.world.addBox(S.x0 - t, S.x1 + t, G, G + 3, S.z1 - t, S.z1 + t, 'prop');
    this.world.addBox(S.x0 - t, S.x0 + t, G, G + 3, S.z0, S.z1, 'prop');
    this.world.addBox(S.x1 - t, S.x1 + t, G, G + 3, S.z0, S.z1, 'prop');
    const cm = new THREE.Mesh(mergeGeometries(this.chainGeo), this.chainMat); cm.castShadow = true; cm.receiveShadow = true; this.grp.add(cm);
    // 正門：水泥柱＋鐵門（一扇微開、鐵鍊纏住）
    for (const x of [14.0, 21.0]) { this.box(this.mat.conc, x - 0.35, x + 0.35, G, G + 3.1, S.z0 - 0.35, S.z0 + 0.35); this.box(this.mat.band, x - 0.42, x + 0.42, G + 3.1, G + 3.25, S.z0 - 0.42, S.z0 + 0.42); }
    const gl = this.model('large_iron_gate', 15.85, S.z0, 0, { scale: 1.08 });
    const gr = this.model('large_iron_gate', 19.25, S.z0 + 0.7, Math.PI - 0.45, { scale: 1.08 });
    if (gl) gl.scale.x = -1.08;
    // 門柱上的院名鐵牌
    const plate = canvasTex(512, 160, (c, w, h) => {
      c.fillStyle = '#3c3a35'; c.fillRect(0, 0, w, h); c.strokeStyle = '#7d7568'; c.lineWidth = 8; c.strokeRect(10, 10, w - 20, h - 20);
      c.font = 'bold 58px "Noto Serif TC","PingFang TC","Heiti TC",serif'; c.textAlign = 'center'; c.fillStyle = '#c7bea9'; c.fillText(this.b.ext?.plate?.[0] || '聖瑪麗醫院', w / 2, 82);
      c.font = '30px Georgia,serif'; c.fillText(this.b.ext?.plate?.[1] || "ST. MARY'S HOSPITAL", w / 2, 130);
      const r = rng(3); for (let k = 0; k < 900; k++) { c.fillStyle = `rgba(${90 + r() * 40},${45 + r() * 20},20,${r() * 0.45})`; c.fillRect(r() * w, r() * h, 2 + r() * 6, 3 + r() * 24); }
    });
    const pm = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 0.5), new THREE.MeshStandardMaterial({ map: plate, roughness: 0.7, metalness: 0.4 }));
    pm.position.set(14.0, G + 2.1, S.z0 - 0.37); pm.rotation.set(0, Math.PI, 0.04); this.grp.add(pm);
  }

  // ---------- 雜草、灌木（實例化） ----------
  vegetation() {
    const r = this.r, S = this.S;
    const tex = canvasTex(128, 128, (c, w, h) => {
      c.clearRect(0, 0, w, h);
      for (let i = 0; i < 46; i++) {
        const x = 10 + r() * (w - 20), hh = h * (0.35 + r() * 0.6), bend = (r() - 0.5) * 40;
        const g = 90 + r() * 60; c.strokeStyle = `rgb(${g + 20},${g + 10},${g * 0.6})`; c.lineWidth = 1.5 + r() * 2;
        c.beginPath(); c.moveTo(x, h); c.quadraticCurveTo(x + bend * 0.3, h - hh * 0.5, x + bend, h - hh); c.stroke();
      }
    });
    const mat = new THREE.MeshStandardMaterial({ map: tex, alphaTest: 0.35, side: THREE.DoubleSide, roughness: 0.95, color: 0x9a9480 });
    mat.userData.noWear = true;
    const one = new THREE.PlaneGeometry(1, 1); one.translate(0, 0.5, 0);
    const two = one.clone().rotateY(Math.PI / 2);
    const geo = mergeGeometries([one, two]);
    const N = this.lq ? 900 : 2400;
    this.grassGeo = geo; this.grassMat = mat;
    const im = new THREE.InstancedMesh(geo, mat, N); im.receiveShadow = true;
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler();
    let n = 0;
    const put = (x, z, s) => {
      if (n >= N) return;
      if (x > -0.4 && x < this.W + 0.4 && z > -0.4 && z < this.D + 0.4) return;
      if (x > this.rampHole[0] && x < this.rampHole[1] && z > this.rampHole[2] && z < this.rampHole[3]) return;
      e.set((r() - 0.5) * 0.15, r() * 6, (r() - 0.5) * 0.15); q.setFromEuler(e);
      m4.compose(new THREE.Vector3(x, G, z), q, new THREE.Vector3(s * (0.6 + r() * 0.6), s, s * (0.6 + r() * 0.6))); im.setMatrixAt(n++, m4);
    };
    // 草地區：成叢
    for (let c = 0; c < (this.lq ? 70 : 170); c++) {
      let x, z;
      const k = r();
      if (k < 0.3) { x = S.x0 + r() * 15; z = -6 + r() * (S.z1 + 6); } else if (k < 0.6) { x = S.x1 - r() * 15; z = -6 + r() * (S.z1 + 6); } else if (k < 0.9) { x = S.x0 + r() * (S.x1 - S.x0); z = this.D + 3 + r() * (S.z1 - this.D - 3); } else { x = S.x0 + r() * (S.x1 - S.x0); z = S.z0 + r() * 24; }
      const cnt = 6 + Math.floor(r() * 12);
      for (let i = 0; i < cnt; i++) put(x + (r() - 0.5) * 2.2, z + (r() - 0.5) * 2.2, 0.35 + r() * 0.55);
    }
    // 牆腳與圍籬下長出的雜草
    for (let i = 0; i < (this.lq ? 260 : 700); i++) {
      const k = r(); let x, z;
      if (k < 0.5) { const s = Math.floor(r() * 4), t = r(); [x, z] = [[-0.6 - r() * 0.5, -0.3 + t * (this.D + 0.6)], [this.W + 0.6 + r() * 0.5, -0.3 + t * (this.D + 0.6)], [-0.3 + t * (this.W + 0.6), -0.6 - r() * 0.5], [-0.3 + t * (this.W + 0.6), this.D + 0.6 + r() * 0.5]][s]; }
      else { const s = Math.floor(r() * 4), t = r(); [x, z] = [[S.x0 + 0.4 + r() * 0.8, S.z0 + t * (S.z1 - S.z0)], [S.x1 - 0.4 - r() * 0.8, S.z0 + t * (S.z1 - S.z0)], [S.x0 + t * (S.x1 - S.x0), S.z0 + 0.4 + r() * 0.8], [S.x0 + t * (S.x1 - S.x0), S.z1 - 0.4 - r() * 0.8]][s]; }
      put(x, z, 0.3 + r() * 0.7);
    }
    // 柏油裂縫裡的草
    for (let i = 0; i < (this.lq ? 120 : 320); i++) put(S.x0 + 2 + r() * (S.x1 - S.x0 - 4), S.z0 + 1 + r() * 24, 0.2 + r() * 0.3);
    im.count = n; im.instanceMatrix.needsUpdate = true; this.grp.add(im);
    // Poly Haven 灌木與雜草模型
    const plants = ['shrub_03', 'shrub_04', 'weed_plant_02', 'nettle_plant', 'dry_branches_medium_01'];
    for (let i = 0; i < (this.lq ? 18 : 44); i++) {
      const k = r(), side = Math.floor(r() * 4);
      let x, z;
      if (k < 0.55) { const t = r(); [x, z] = [[-1.2 - r() * 2, t * this.D], [this.W + 1.2 + r() * 2, t * this.D], [t * this.W, this.D + 1.2 + r() * 2], [t * this.W, -1.0 - r() * 0.8]][side]; }
      else { x = S.x0 + 2 + r() * (S.x1 - S.x0 - 4); z = this.D + 4 + r() * (S.z1 - this.D - 6); if (r() < 0.4) { x = r() < 0.5 ? S.x0 + 1 + r() * 10 : S.x1 - 1 - r() * 10; z = -4 + r() * 30; } }
      if (z < -0.4 && x > 12 && x < 23) continue;
      if (x > this.rampHole[0] - 0.5 && x < this.rampHole[1] + 0.5 && z < 0) continue;
      this.model(plants[Math.floor(r() * plants.length)], x, z, r() * 6, { scale: 1.2 + r() * 1.6, shadow: false });
    }
  }

  // ---------- 爬牆藤蔓 ----------
  ivy() {
    const r = this.r;
    const tex = canvasTex(256, 256, (c, w, h) => {
      c.clearRect(0, 0, w, h);
      for (let i = 0; i < 70; i++) {
        const x = 20 + r() * (w - 40), y = 20 + r() * (h - 40), s = 9 + r() * 14, a = r() * 6.3;
        const g = 40 + r() * 40, dead = r() < 0.35;
        c.fillStyle = dead ? `rgb(${70 + r() * 30},${55 + r() * 20},${30})` : `rgb(${g * 0.6},${g + 15},${g * 0.45})`;
        c.save(); c.translate(x, y); c.rotate(a); c.beginPath(); c.moveTo(0, -s); c.quadraticCurveTo(s * 0.9, -s * 0.2, 0, s * 0.8); c.quadraticCurveTo(-s * 0.9, -s * 0.2, 0, -s); c.fill();
        c.strokeStyle = 'rgba(20,24,12,0.6)'; c.lineWidth = 1; c.beginPath(); c.moveTo(0, -s); c.lineTo(0, s * 0.8); c.stroke(); c.restore();
      }
    });
    const mat = new THREE.MeshStandardMaterial({ map: tex, alphaTest: 0.45, side: THREE.DoubleSide, roughness: 0.85, color: 0x8a9480 });
    mat.userData.noWear = true;
    this.ivyMat = mat;
    const N = this.lq ? 900 : 2600, im = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.75, 0.75), mat, N);
    im.receiveShadow = true;
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler();
    let n = 0;
    const roots = [['S', 2.5, 9], ['S', 9, 12], ['S', 27, 7], ['S', 44, 14], ['W', 3, 18], ['W', 15, 11], ['N', 5, 20], ['N', 18, 8], ['N', 33, 16], ['N', 45, 10], ['E', 4, 13], ['E', 17, 22]];
    for (const [face, u, height] of roots) {
      const fi = this.faceInfo(face), branches = 5 + Math.floor(r() * 5);
      for (let b = 0; b < branches; b++) {
        let cu = u + (r() - 0.5) * 1.5, cy = G, maxY = G + height * (0.5 + r() * 0.5);
        while (cy < maxY && n < N) {
          cu += (r() - 0.5) * 0.5; cy += 0.12 + r() * 0.2;
          const cnt = 1 + Math.floor(r() * 2);
          for (let k = 0; k < cnt && n < N; k++) {
            const w = this.toWorld(face, cu + (r() - 0.5) * 0.7, cy + (r() - 0.5) * 0.3, 0.03 + r() * 0.1);
            const yaw = Math.atan2(fi.n.x, fi.n.z);
            e.set((r() - 0.5) * 0.9, yaw + (r() - 0.5) * 0.9, r() * 6); q.setFromEuler(e);
            const s = 0.55 + r() * 0.6;
            m4.compose(w, q, new THREE.Vector3(s, s, s)); im.setMatrixAt(n++, m4);
          }
        }
      }
    }
    im.count = n; im.instanceMatrix.needsUpdate = true; this.grp.add(im);
  }

  // ---------- 窗下與樓板下的流淚水痕 ----------
  dripStains() {
    const tex = canvasTex(256, 512, (c, w, h) => {
      c.clearRect(0, 0, w, h);
      const r = rng(55);
      for (let i = 0; i < 60; i++) {
        const x = r() * w, len = h * (0.25 + r() * 0.75), wd = 2 + r() * 14;
        const g = c.createLinearGradient(0, 0, 0, len);
        const rust = r() < 0.5;
        g.addColorStop(0, rust ? 'rgba(70,40,18,0.55)' : 'rgba(20,20,16,0.55)'); g.addColorStop(1, 'rgba(20,18,14,0)');
        c.fillStyle = g; c.fillRect(x - wd / 2, 0, wd, len);
      }
    });
    const mat = new THREE.MeshStandardMaterial({ map: tex, transparent: true, depthWrite: false, roughness: 0.9, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 });
    const geos = [], r = this.r;
    for (const o of this.b.extOpen || []) {
      if (o.sill < 0.2) continue;
      const fi = this.faceInfo(o.face), w = o.w + 0.4, h = 1.2 + r() * 2.2, y = o.f * FH + o.sill - 0.07 - h / 2;
      const g = new THREE.PlaneGeometry(w, h); g.lookAt(fi.n); const p = this.toWorld(o.face, o.a, y, 0.03); g.translate(p.x, p.y, p.z); geos.push(g);
    }
    // 樓板帶下方的長條水痕
    for (const face of this.faceKeys()) {
      const fi = this.faceInfo(face);
      for (let f = 2; f <= 7; f++) for (let u = fi.u0 + 1; u < fi.u1 - 1; u += 3 + r() * 5) {
        if (r() < 0.4) continue;
        const h = 0.8 + r() * 2.4, g = new THREE.PlaneGeometry(1 + r() * 2.5, h); g.lookAt(fi.n);
        const p = this.toWorld(face, u, f * FH - 0.2 - h / 2, 0.03); g.translate(p.x, p.y, p.z); geos.push(g);
      }
    }
    geos.push(...(this.stainGeo || []));
    const m = new THREE.Mesh(mergeGeometries(geos), mat); m.receiveShadow = true; this.grp.add(m);
  }

  // ---------- 雜物 ----------
  props() {
    const r = this.r, S = this.S;
    // 停車場：蓋布廢車、輪胎、油桶
    this.model('covered_car', -6, -24, 0.1, { solid: [2.1, 4.6, 1.5] });
    this.model('covered_car', 41, -16.5, Math.PI + 0.25, { solid: [2.4, 4.8, 1.5] });
    this.model('covered_car', 52, -24.5, 0.05, { tilt: [0, 0.06], solid: [2.1, 4.6, 1.5] });
    for (const [x, z] of [[-3, -22], [44, -20], [45, -19.2], [8, -12]]) this.model('old_tyre', x, z, r() * 6, { tilt: [Math.PI / 2 * (r() < 0.5 ? 1 : 0), 0] });
    this.model('Barrel_01', 47, -9, 0.4, { solid: [0.6, 0.6, 1] }); this.model('Barrel_02', 47.8, -8.3, 1.2, { tilt: [Math.PI / 2, 0], solid: [0.9, 0.6, 0.6] });
    // 坡道口的水泥護欄
    for (const [x, ry] of [[32.6, 0.3], [39.4, -0.4], [36, 0.05]]) this.model('concrete_road_barrier_02', x, -13.6 + (x === 36 ? -0.6 : 0), ry, { solid: [1.6, 0.6, 1.1] });
    // 前廣場：被丟下的輪椅、推床（飯店：行李箱與舊沙發）
    if (this.b.ext?.frontProps) this.b.ext.frontProps(this);
    else { this.model('wheelchair_01', 10.3, -3.2, 2.4, { solid: [0.7, 0.9, 1] });
    this.model('old_bed_frame', 26.5, -2.4, 0.35, { solid: [1.1, 2.1, 0.9] }); }
    // 西側牆腳：垃圾袋、木箱（破窗下）
    for (let i = 0; i < 6; i++) this.model('trashbag', -1.2 - r() * 1.4, 13 + r() * 3, r() * 6);
    this.model('wooden_crate_01', -0.95, 6.0, 0.15, { solid: [0.7, 0.7, 0.62] });
    // 東側：配電箱、發電機
    this.model('power_box_01', this.W + 0.62, 4, -Math.PI / 2, { y: G + 1.2, shadow: true });
    this.model('utility_box_01', this.W + 0.9, 9, -Math.PI / 2, { solid: [0.8, 1.2, 1.5] });
    this.model('portable_generator', this.W + 2.2, 15, 0.6, { solid: [1, 0.7, 0.8] });
    // 北側：堆放的病床、木箱
    if (!this.b.ext?.frontProps) {
    this.model('old_bed_frame', 12, this.D + 2.2, 1.2, { tilt: [0, 0.2], solid: [1.2, 2.2, 0.9] });
    this.model('old_bed_frame', 13.6, this.D + 1.6, 1.5, { solid: [1.2, 2.2, 0.9] });
    }
    for (let i = 0; i < 4; i++) this.model('wooden_crate_01', 30 + r() * 4, this.D + 1.3 + r() * 1.5, r() * 6, { solid: [0.7, 0.7, 0.6] });
    // 人孔蓋
    for (const [x, z] of [[17.5, -15], [5, -9], [40, this.D + 6]]) this.model('water_manhole_cover', x, z, r() * 6, { y: G + 0.01, shadow: false });
    // 路燈：三盞，只有一盞還亮著（閃爍的鈉燈）
    for (const [x, z, ry, lit] of [[11.6, -20, Math.PI / 2, false], [23.4, -13.5, -Math.PI / 2, true], [11.6, -7.5, Math.PI / 2, false], [-8, 4, 0, false]]) {
      this.model('street_lamp_01', x, z, ry, { scale: 1.6, solid: [0.35, 0.35, 5] });
      if (lit) {
        const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.12, 12, 8), new THREE.MeshStandardMaterial({ color: 0xffd9a0, emissive: 0xffa24a, emissiveIntensity: 3 }));
        bulb.position.set(x, G + 3.87 * 1.6 - 0.35, z); this.grp.add(bulb);
        this.lampBulb = bulb.material;
        this.lampSpot = this.b.lightSpot(1, x, G - FH + 3.87 * 1.6 - 0.6, z, 0xffa860, 70, 'sodium', 22);
      }
    }
  }

  // ---------- 入口 ----------
  entrances() {
    const b = this.b;
    // 正門外側再釘一層木板
    for (let i = 0; i < 8; i++) {
      const g = new THREE.BoxGeometry(3.4, 0.22, 0.04); g.rotateZ((this.r() - 0.5) * 0.2);
      g.translate(17.5, FH + 0.3 + i * 0.3 + this.r() * 0.05, -0.36); this.worldUV(g, 1.2); this.push(this.mat.wood, g);
    }
    b.info(1, 17.5, 1.3, -0.8, '正門', 'frontBoarded');
    // 西側破窗：踩木箱爬進大廳
    const glass = new THREE.MeshStandardMaterial({ color: 0x9fb0ad, roughness: 0.05, metalness: 0.3 });
    for (let i = 0; i < 14; i++) { const m = new THREE.Mesh(new THREE.BoxGeometry(0.05 + this.r() * 0.08, 0.004, 0.04 + this.r() * 0.06), glass); m.position.set(-0.6 - this.r() * 0.9, G + 0.004, 5.2 + this.r() * 1.6); m.rotation.y = this.r() * 6; this.grp.add(m); }
    this.ctx.interact.add({
      type: 'climb', pos: new THREE.Vector3(-0.35, FH + 1.3, 6), floor: 1, label: '從破窗爬進去', icon: 'climb', size: 1.0, reach: 2.6,
      cond: (p) => p.x < -0.3,
      action: () => this.ctx.climb({
        points: [[-1.25, G, 6], [-0.95, G + 0.62, 6], [-0.35, FH + 0.9, 6], [0.45, FH + 0.6, 6], [1.15, FH, 6]],
        heights: [1.55, 1.3, 0.95, 0.9, 1.2, 1.55], duration: 2.6, yaw: -Math.PI / 2, done: 'enteredHospital',
      }),
    });
  }

  // ---------- 可以走出去的陽台 ----------
  balcony(face, f, o) {
    const y = f * FH, x0 = o.a - 1.75, x1 = o.a + 1.75, z0 = -2.05, z1 = -0.3, r = this.r;
    // 樓板（下緣有水痕）與地磚
    this.box(this.mat.band, x0, x1, y - 0.22, y - 0.012, z0, z1);
    this.ground(this.mat.paving, x0 + 0.05, x1 - 0.05, z0 + 0.05, z1, 1.6, y - 0.008);
    // 欄杆：鏽蝕鋼條；4F 那座有一段被撞歪
    const bent = f === 4;
    const rail = (xa, za, xb, zb) => {
      const len = Math.hypot(xb - xa, zb - za), n = Math.round(len / 0.13);
      for (let i = 0; i <= n; i++) {
        const t = i / n, x = xa + (xb - xa) * t, z = za + (zb - za) * t;
        const g = new THREE.BoxGeometry(0.022, 1.0, 0.022); g.translate(0, 0.5, 0);
        if (bent && za === zb && t > 0.55 && t < 0.85) g.rotateX(-0.35 * Math.sin((t - 0.55) / 0.3 * Math.PI));
        g.translate(x, y, z); this.push(this.mat.rust, g);
      }
      for (const h of [0.08, 1.0]) { const g = new THREE.BoxGeometry(Math.abs(xb - xa) + 0.05, 0.05, Math.abs(zb - za) + 0.05); g.translate((xa + xb) / 2, y + h, (za + zb) / 2); this.push(this.mat.rust, g); }
    };
    rail(x0 + 0.05, z0 + 0.05, x1 - 0.05, z0 + 0.05); rail(x0 + 0.05, z0 + 0.05, x0 + 0.05, z1); rail(x1 - 0.05, z0 + 0.05, x1 - 0.05, z1);
    // 撐架（三角鋼托）
    for (const x of [x0 + 0.3, x1 - 0.3]) { const g = new THREE.BoxGeometry(0.06, 0.06, 1.9); g.rotateX(0.62); g.translate(x, y - 0.75, (z0 + z1) / 2 + 0.25); this.push(this.mat.rust, g); }
    // 碰撞：地板＋三面欄杆
    this.world.addFlat(x0, x1, z0, z1, y);
    this.world.addFlat(o.a - o.w / 2, o.a + o.w / 2, z1 - 0.01, 0.05, y); // 門檻（牆厚）
    this.world.addBox(x0, x1, y, y + 1.15, z0 - 0.05, z0 + 0.1, 'prop');
    this.world.addBox(x0 - 0.05, x0 + 0.1, y, y + 1.15, z0, z1, 'prop');
    this.world.addBox(x1 - 0.1, x1 + 0.05, y, y + 1.15, z0, z1, 'prop');
    // 陽台上的東西
    if (f === 5) { // 員工抽菸陽台
      this.model('plastic_monobloc_chair_01', o.a - 0.9, -1.4, 2.6, { y, solid: [0.55, 0.55, 0.9] });
      this.model('metal_trash_can', o.a + 1.2, -0.7, 0.3, { y, solid: [0.45, 0.45, 0.8] });
    } else if (f === 2) {
      this.model('plastic_monobloc_chair_01', o.a + 0.8, -1.2, 1.2, { y, tilt: [0, 1.45] });
    } else {
      this.model('wooden_crate_01', o.a - 1.1, -0.8, 0.4, { y, solid: [0.7, 0.7, 0.6] });
    }
    // 陽台下的水痕
    const st = new THREE.PlaneGeometry(3.2, 2.2); st.rotateY(Math.PI); st.translate(o.a, y - 1.35, -0.33); (this.stainGeo = this.stainGeo || []).push(st);
  }

  // ---------- 頂樓：精神科病患的療養花園（已荒廢） ----------
  roofGarden() {
    const Y = 7 * FH, r = rng(717), X0 = 1.0, X1 = 28.0, Z0 = 1.0, Z1 = 19.0;
    // 步道地磚
    this.ground(this.mat.paving, X0, X1, Z0, Z1, 2.2, Y + 0.012);
    // 花台（水泥框＋泥土＋枯死植物）
    const bed = (x0, x1, z0, z1, h = 0.55, tree = false) => {
      const t = 0.18;
      this.box(this.mat.conc, x0, x1, Y, Y + h, z0, z0 + t); this.box(this.mat.conc, x0, x1, Y, Y + h, z1 - t, z1);
      this.box(this.mat.conc, x0, x0 + t, Y, Y + h, z0 + t, z1 - t); this.box(this.mat.conc, x1 - t, x1, Y, Y + h, z0 + t, z1 - t);
      this.box(this.mat.band, x0 - 0.03, x1 + 0.03, Y + h, Y + h + 0.05, z0 - 0.03, z1 + 0.03);
      this.ground(this.mat.mud, x0 + t, x1 - t, z0 + t, z1 - t, 1.5, Y + h - 0.08);
      this.solid(x0, x1, z0, z1, h + 0.05, Y);
      const area = (x1 - x0) * (z1 - z0);
      for (let i = 0; i < Math.max(1, Math.round(area / 2.2)); i++) {
        const plants = ['dry_branches_medium_01', 'weed_plant_02', 'shrub_04', 'nettle_plant'];
        this.model(plants[Math.floor(r() * plants.length)], x0 + 0.4 + r() * (x1 - x0 - 0.8), z0 + 0.4 + r() * (z1 - z0 - 0.8), r() * 6, { y: Y + h - 0.08, scale: 1 + r() * 1.2, shadow: false });
      }
      for (let i = 0; i < area * 5; i++) this.gardenGrass.push([x0 + 0.25 + r() * (x1 - x0 - 0.5), Y + h - 0.08, z0 + 0.25 + r() * (z1 - z0 - 0.5), 0.3 + r() * 0.5]);
      if (tree) this.deadTree((x0 + x1) / 2, Y + h - 0.1, (z0 + z1) / 2, 4000 + Math.floor(x0 * 10), 0.55);
    };
    this.gardenGrass = [];
    bed(3, 25, 1.3, 2.7); bed(3, 25, 17.3, 18.7); bed(1.3, 2.7, 4, 16);
    bed(6.5, 9.5, 13.2, 16.2, 0.7, true); bed(19.5, 22.5, 3.6, 6.6, 0.7, true);
    // 涼亭花架（木頭，一端塌下來）
    const wood = this.mat.wood;
    for (const x of [5.5, 9.5, 13.5, 17.5]) for (const z of [7.7, 11.3]) { this.box(wood, x - 0.09, x + 0.09, Y, Y + 2.55, z - 0.09, z + 0.09, 1.2); this.solid(x - 0.12, x + 0.12, z - 0.12, z + 0.12, 2.5, Y); }
    for (const z of [7.7, 11.3]) this.box(wood, 5.2, 17.8, Y + 2.55, Y + 2.72, z - 0.07, z + 0.07, 1.2);
    for (let x = 5.6; x < 17.6; x += 0.6) {
      const g = new THREE.BoxGeometry(0.06, 0.1, 4.2);
      if (x > 14.5) { g.rotateX(0.5 + (x - 14.5) * 0.12); g.translate(x, Y + 1.9 - (x - 14.5) * 0.3, 9.5); } else g.translate(x, Y + 2.78, 9.5);
      this.worldUV(g, 1.2); this.push(wood, g);
    }
    // 花架上的枯藤
    if (this.ivyMat) {
      const n = this.lq ? 160 : 420, im = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.7, 0.7), this.ivyMat, n), m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler();
      for (let i = 0; i < n; i++) {
        const hang = r() < 0.35, x = 5.3 + r() * 12.4, z = hang ? (r() < 0.5 ? 7.7 : 11.3) + (r() - 0.5) * 0.3 : 7.5 + r() * 4, yy = hang ? Y + 1.2 + r() * 1.5 : Y + 2.85;
        e.set(hang ? (r() - 0.5) * 0.6 : -Math.PI / 2 + (r() - 0.5) * 0.8, r() * 6, r() * 6); q.setFromEuler(e);
        const sc = 0.6 + r() * 0.7; m4.compose(new THREE.Vector3(x, yy, z), q, new THREE.Vector3(sc, sc, sc)); im.setMatrixAt(i, m4);
      }
      im.material = this.ivyMat.clone(); im.material.color.set(0x7a6a52); this.grp.add(im);
    }
    // 長椅（木條＋鑄鐵腳）
    const bench = (x, z, ry, broken = false) => {
      const g = new THREE.Group();
      const slat = (yy, zz, rx = 0) => { const m = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.035, 0.11), wood); m.position.set(0, yy, zz); m.rotation.x = rx; g.add(m); };
      for (let i = 0; i < 4; i++) if (!(broken && i === 1)) slat(0.45, -0.18 + i * 0.12);
      for (let i = 0; i < 3; i++) slat(0.62 + i * 0.13, -0.26 - i * 0.02, -0.25);
      for (const lx of [-0.75, 0.75]) { const l = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.85, 0.5), this.mat.rust); l.position.set(lx, 0.42, -0.05); g.add(l); }
      g.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
      g.position.set(x, Y, z); g.rotation.y = ry; if (broken) g.rotation.z = 0.12; this.grp.add(g);
      const c = Math.abs(Math.cos(ry)), sn = Math.abs(Math.sin(ry)); this.solid(x - (c * 1.7 + sn * 0.6) / 2, x + (c * 1.7 + sn * 0.6) / 2, z - (sn * 1.7 + c * 0.6) / 2, z + (sn * 1.7 + c * 0.6) / 2, 0.9, Y);
    };
    bench(8, 4.0, 0); bench(15, 4.0, 0, true); bench(14, 15.8, Math.PI); bench(3.6, 9.5, Math.PI / 2);
    // 乾涸的噴水池（積著黑水）
    {
      const cx = 23.5, cz = 14.5, R = 1.4;
      const ring = new THREE.CylinderGeometry(R, R + 0.05, 0.55, 28, 1, true); ring.translate(cx, Y + 0.275, cz); this.worldUV(ring, 1.5); this.push(this.mat.conc, ring);
      const inner = new THREE.CylinderGeometry(R - 0.15, R - 0.15, 0.55, 28, 1, true); inner.scale(-1, 1, 1); inner.translate(cx, Y + 0.275, cz); this.push(this.mat.conc, inner);
      const top = new THREE.RingGeometry(R - 0.15, R + 0.05, 28); top.rotateX(-Math.PI / 2); top.translate(cx, Y + 0.55, cz); this.push(this.mat.band, top);
      const ped = new THREE.CylinderGeometry(0.18, 0.28, 1.2, 14); ped.translate(cx, Y + 0.6, cz); this.push(this.mat.conc, ped);
      const bowl = new THREE.CylinderGeometry(0.6, 0.2, 0.25, 20); bowl.translate(cx, Y + 1.3, cz); this.push(this.mat.conc, bowl);
      const water = new THREE.Mesh(new THREE.CircleGeometry(R - 0.16, 28), new THREE.MeshStandardMaterial({ color: 0x0c0f0c, roughness: 0.05, envMapIntensity: 2 }));
      water.rotation.x = -Math.PI / 2; water.position.set(cx, Y + 0.3, cz); this.grp.add(water);
      this.solid(cx - R, cx + R, cz - R, cz + R, 0.6, Y);
    }
    // 防墜圍網：高 3 m、頂端往內彎；南側一片被扯開
    const H = 3.0, inset = 0.65;
    const cage = (xa, za, xb, zb, torn) => {
      if (torn) { // 被扯開往外翻的一片
        const len = Math.hypot(xb - xa, zb - za), g = new THREE.PlaneGeometry(len, H * 0.7); const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * len / 0.35, uv.getY(i) * H * 0.7 / 0.35);
        g.translate(0, H * 0.35, 0); g.rotateX(0.55); g.translate((xa + xb) / 2, Y + 0.6, (za + zb) / 2 - 0.2); this.cageGeo.push(g); return;
      }
      const len = Math.hypot(xb - xa, zb - za), g = new THREE.PlaneGeometry(len, H); const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * len / 0.35, uv.getY(i) * H / 0.35);
      g.rotateY(-Math.atan2(zb - za, xb - xa)); g.translate((xa + xb) / 2, Y + H / 2, (za + zb) / 2); this.cageGeo.push(g);
    };
    this.cageGeo = [];
    const segs = [];
    for (let x = inset; x < 28; x += 3) segs.push([x, inset, Math.min(28, x + 3), inset]);
    for (let x = inset; x < 28; x += 3) segs.push([x, this.D - inset, Math.min(28, x + 3), this.D - inset]);
    for (let z = inset; z < this.D - inset; z += 3) segs.push([inset, z, inset, Math.min(this.D - inset, z + 3)]);
    segs.forEach((sg, i) => {
      cage(sg[0], sg[1], sg[2], sg[3], i === 5);
      const p = new THREE.CylinderGeometry(0.04, 0.045, H + 0.3, 8); p.translate(sg[0], Y + (H + 0.3) / 2, sg[1]); this.push(this.mat.steel, p);
      // 頂端往內彎的支臂
      const arm = new THREE.BoxGeometry(0.04, 0.9, 0.04); const inward = sg[1] === inset ? 1 : sg[1] === this.D - inset ? -1 : 0;
      arm.rotateX(inward * 0.8); if (!inward) arm.rotateZ(-0.8); arm.translate(sg[0] + (inward ? 0 : 0.3), Y + H + 0.3, sg[1] + inward * 0.3); this.push(this.mat.steel, arm);
    });
    const cm = new THREE.Mesh(mergeGeometries(this.cageGeo), this.chainMat); cm.castShadow = true; this.grp.add(cm);
    // 圍網的碰撞（被扯開那片仍有女兒牆擋著）
    this.world.addBox(inset - 0.05, 28, Y, Y + H, inset - 0.05, inset + 0.05, 'prop');
    this.world.addBox(inset - 0.05, 28, Y, Y + H, this.D - inset - 0.05, this.D - inset + 0.05, 'prop');
    this.world.addBox(inset - 0.05, inset + 0.05, Y, Y + H, inset, this.D - inset, 'prop');
    // 告示牌
    const tex = canvasTex(512, 256, (c, w, h) => {
      c.fillStyle = '#d8d2c0'; c.fillRect(0, 0, w, h); c.fillStyle = '#2f5a46'; c.fillRect(0, 0, w, 64);
      c.font = 'bold 40px "PingFang TC","Heiti TC","Microsoft JhengHei",sans-serif'; c.textAlign = 'center'; c.fillStyle = '#e9e4d6'; c.fillText('療養花園', w / 2, 46);
      c.fillStyle = '#3a3630'; c.font = '28px "PingFang TC","Heiti TC",sans-serif';
      c.fillText('開放時間 14:00 – 16:00', w / 2, 120); c.fillText('病患須由護理人員陪同', w / 2, 165); c.fillText('請勿攀爬圍網', w / 2, 210);
      const rr = rng(12); for (let k = 0; k < 1200; k++) { c.fillStyle = `rgba(${80 + rr() * 40},${50 + rr() * 20},25,${rr() * 0.35})`; c.fillRect(rr() * w, rr() * h, 1 + rr() * 5, 3 + rr() * 26); }
    });
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 0.55), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.8 }));
    sign.position.set(27.6, Y + 1.5, 7.2); sign.rotation.y = Math.PI / 2 + 0.05; sign.rotation.z = -0.06; this.grp.add(sign);
    this.box(this.mat.rust, 27.55, 27.62, Y, Y + 1.2, 7.17, 7.23, 0.6);
    // 散落的東西
    this.model('plastic_monobloc_chair_01', 11.5, 5.6, 0.7, { y: Y, solid: [0.55, 0.55, 0.9] });
    this.model('plastic_monobloc_chair_01', 21.5, 9.2, 2.2, { y: Y, tilt: [1.5, 0] });
    this.model('plastic_monobloc_chair_01', 12.6, 6.4, -0.6, { y: Y, solid: [0.55, 0.55, 0.9] });
    this.model('wheelchair_01', 4.2, 14.0, 0.9, { y: Y, solid: [0.7, 0.9, 1] });
    this.model('metal_trash_can', 26.6, 16.5, 0, { y: Y, solid: [0.45, 0.45, 0.8] });
    this.model('wooden_crate_01', 26.4, 2.2, 0.3, { y: Y, solid: [0.7, 0.7, 0.6] });
    // 花台裡的枯草
    const gg = this.gardenGrass, im = new THREE.InstancedMesh(this.grassGeo, this.grassMat, gg.length), m4 = new THREE.Matrix4(), q = new THREE.Quaternion();
    gg.forEach(([x, y, z, s2], i) => { q.setFromEuler(new THREE.Euler(0, r() * 6, 0)); m4.compose(new THREE.Vector3(x, y, z), q, new THREE.Vector3(s2, s2, s2)); im.setMatrixAt(i, m4); });
    this.grp.add(im);
  }

  // ---------- 窗後的人影 ----------
  ghostWindow() {
    const o = (this.b.extOpen || []).filter((x) => x.f === 4 && x.face === 'S' && !x.balcony).sort((a, b) => Math.abs(a.a - 30) - Math.abs(b.a - 30))[0];
    if (!o) return;
    const tex = canvasTex(128, 256, (c, w, h) => {
      c.clearRect(0, 0, w, h); c.fillStyle = '#000';
      c.beginPath(); c.ellipse(w / 2, 46, 20, 25, 0, 0, 7); c.fill();
      c.beginPath(); c.moveTo(w / 2 - 22, 72); c.quadraticCurveTo(w / 2 - 44, 90, w / 2 - 40, 256); c.lineTo(w / 2 + 40, 256); c.quadraticCurveTo(w / 2 + 44, 90, w / 2 + 22, 72); c.fill();
      c.globalCompositeOperation = 'destination-in'; const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, 'rgba(0,0,0,1)'); g.addColorStop(0.75, 'rgba(0,0,0,0.9)'); g.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = g; c.fillRect(0, 0, w, h);
    }, false);
    const mat = new THREE.MeshBasicMaterial({ color: 0x9aa4a8, alphaMap: tex, transparent: true, depthWrite: false, fog: true });
    const m = new THREE.Mesh(new THREE.PlaneGeometry(0.75, 1.5), mat);
    const p = this.toWorld('S', o.a + 0.35, 4 * FH + o.sill + 0.7, -0.22);
    m.position.copy(p); m.rotation.y = Math.PI; m.renderOrder = 2;
    this.grp.add(m);
    // 背後一點冷光，讓人影從暗窗裡浮出來
    const glow = new THREE.Mesh(new THREE.PlaneGeometry(o.w - 0.1, o.h - 0.1), new THREE.MeshBasicMaterial({ color: 0x1a2630, transparent: true, opacity: 0.85, depthWrite: false }));
    glow.position.copy(this.toWorld('S', o.a, 4 * FH + o.sill + o.h / 2, -0.26)); glow.rotation.y = Math.PI; this.grp.add(glow);
    this.ghost = { m, mat, glow, gone: false, a: 0 };
  }

  update(dt, cam, floor) {
    if (this.voidMesh && floor !== this.lastFloor) { this.lastFloor = floor; for (const [f, m] of Object.entries(this.voidMesh)) m.visible = +f !== floor; }
    const g = this.ghost;
    if (g && !g.gone) {
      const d = Math.hypot(cam.x - g.m.position.x, cam.z - g.m.position.z);
      const target = d > 16 ? 0.85 : 0;
      g.a += (target - g.a) * Math.min(1, dt * (target ? 0.6 : 6));
      g.mat.opacity = g.a; g.glow.material.opacity = 0.25 + g.a * 0.6;
      if (d < 11) { g.gone = true; g.m.visible = false; g.glow.material.opacity = 0.15; }
    }
    if (this.lampBulb && this.lampSpot) this.lampBulb.emissiveIntensity = 3 * (this.lampSpot.current ?? 1);
  }
}

export const EXTERIOR = { SITE, G };
