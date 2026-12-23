// 程式生成的髒污貼花圖集（水漬流痕、黴斑、裂縫、剝落牆皮、血漬、抓痕、褪色醫療海報…）
// 全部打包在一張 2048 圖集，每層樓一個 InstancedMesh，以 instance 屬性挑選圖格
import * as THREE from 'three';

const CELL = 512, GRID = 4;
export const DECAL = { leak: 0, mold: 1, crack: 2, stain: 3, blood: 4, scratch: 5, peel: 6, posterA: 7, posterB: 8, posterC: 9, puddle: 10, hand: 11, graffiti: 12, plate: 13, footprints: 14, soot: 15 };

function rng(seed) { let s = seed; return () => (s = (s * 16807) % 2147483647) / 2147483647; }
function makeNoise(seed) {
  const r = rng(seed), P = new Float32Array(256 * 256);
  for (let i = 0; i < P.length; i++) P[i] = r();
  const v = (x, y) => {
    const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
    const a = P[(yi & 255) * 256 + (xi & 255)], b = P[(yi & 255) * 256 + ((xi + 1) & 255)];
    const c = P[((yi + 1) & 255) * 256 + (xi & 255)], d = P[((yi + 1) & 255) * 256 + ((xi + 1) & 255)];
    const u = xf * xf * (3 - 2 * xf), w = yf * yf * (3 - 2 * yf);
    return a + (b - a) * u + (c - a) * w + (a - b - c + d) * u * w;
  };
  return (x, y, oct = 5) => { let s = 0, amp = 0.5, f = 1; for (let o = 0; o < oct; o++) { s += v(x * f, y * f) * amp; amp *= 0.5; f *= 2; } return s; };
}

function pixels(g, ox, oy, fn) {
  const img = g.createImageData(CELL, CELL), d = img.data;
  for (let y = 0; y < CELL; y++) for (let x = 0; x < CELL; x++) {
    const [r, gg, b, a] = fn(x / CELL, y / CELL);
    const i = (y * CELL + x) * 4; d[i] = r; d[i + 1] = gg; d[i + 2] = b; d[i + 3] = Math.max(0, Math.min(255, a * 255));
  }
  g.putImageData(img, ox, oy);
}
const ss = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

/** 景點可以換掉海報內容（飯店：住客須知、逃生路線、婚宴告示）；cross＝是否畫醫療十字 */
export const DECAL_SITE = { posters: null, footer: '聖瑪麗綜合醫院  護理部 1986', cross: true };
function poster(g, ox, oy, title, lines, accent, n) {
  g.save(); g.translate(ox, oy);
  g.fillStyle = 'rgba(0,0,0,0)'; g.clearRect(0, 0, CELL, CELL);
  const W = 360, H = 480, x0 = (CELL - W) / 2, y0 = (CELL - H) / 2;
  g.fillStyle = '#d9cfb4'; g.fillRect(x0, y0, W, H);
  g.fillStyle = accent; g.fillRect(x0, y0, W, 80);
  g.fillStyle = '#f3ecdc'; g.font = 'bold 40px "Noto Sans TC","PingFang TC","Microsoft JhengHei",sans-serif'; g.textAlign = 'center';
  g.fillText(title, CELL / 2, y0 + 55);
  g.fillStyle = '#2b2620'; g.font = '24px "Noto Sans TC","PingFang TC","Microsoft JhengHei",sans-serif';
  lines.forEach((l, i) => g.fillText(l, CELL / 2, y0 + 140 + i * 44));
  g.font = '16px sans-serif'; g.fillStyle = '#5a5045'; g.fillText(DECAL_SITE.footer, CELL / 2, y0 + H - 24);
  // 十字標誌
  if (DECAL_SITE.cross) { g.fillStyle = accent; g.fillRect(CELL / 2 - 12, y0 + H - 110, 24, 64); g.fillRect(CELL / 2 - 32, y0 + H - 90, 64, 24); }
  g.restore();
  // 老化：泛黃、水漬、撕角
  const noise = makeNoise(31 + n);
  const img = g.getImageData(ox, oy, CELL, CELL), d = img.data;
  for (let y = 0; y < CELL; y++) for (let x = 0; x < CELL; x++) {
    const i = (y * CELL + x) * 4; if (d[i + 3] === 0) continue;
    const u = x / CELL, v = y / CELL, nn = noise(u * 6, v * 6);
    const age = 0.55 + 0.45 * nn, water = ss(0.55, 0.75, noise(u * 3 + 9, v * 1.5) + v * 0.25);
    d[i] = d[i] * age * (1 - water * 0.35) + 30 * water; d[i + 1] = d[i + 1] * age * (1 - water * 0.4) + 20 * water; d[i + 2] = d[i + 2] * age * 0.8 * (1 - water * 0.5);
    const tear = noise(u * 10, v * 10 + 3) > 0.7 && (u < 0.2 || v > 0.8 || u > 0.8);
    if (tear) d[i + 3] = 0;
  }
  g.putImageData(img, ox, oy);
}

export function buildDecalAtlas() {
  const c = document.createElement('canvas'); c.width = c.height = CELL * GRID;
  const g = c.getContext('2d');
  const at = (idx) => [(idx % GRID) * CELL, Math.floor(idx / GRID) * CELL];
  const N = makeNoise(7), N2 = makeNoise(99);
  // 水漬流痕
  pixels(g, ...at(DECAL.leak), (u, v) => {
    const col = N(u * 18, 0.5, 3), streak = ss(0.45, 0.8, col) * ss(1.0, 0.1 + 0.6 * N(u * 7, 3), v);
    const head = ss(0.35, 0.0, v) * ss(0.4, 0.7, N(u * 5, v * 5));
    const a = Math.min(1, streak * 0.8 + head * 0.9) * ss(0, 0.1, u) * ss(1, 0.9, u) * (0.6 + 0.4 * N2(u * 30, v * 30));
    return [58, 46, 30, a * 0.85];
  });
  // 黴斑
  pixels(g, ...at(DECAL.mold), (u, v) => {
    const r = Math.hypot(u - 0.5, v - 0.5) * 2, n = N(u * 8 + 3, v * 8);
    const blot = ss(0.5, 0.62, n + (1 - r) * 0.35) * ss(1, 0.7, r);
    const spots = ss(0.62, 0.7, N2(u * 40, v * 40)) * ss(1, 0.3, r);
    return [18 + 10 * n, 24 + 12 * n, 14, Math.min(1, blot * 0.9 + spots * 0.8)];
  });
  // 裂縫
  {
    const [ox, oy] = at(DECAL.crack); const r = rng(5);
    g.save(); g.translate(ox, oy); g.strokeStyle = 'rgba(20,16,12,0.95)'; g.lineCap = 'round';
    const branch = (x, y, ang, len, w) => {
      if (len < 8 || w < 0.4) return;
      g.lineWidth = w; g.beginPath(); g.moveTo(x, y);
      let cx = x, cy = y;
      for (let i = 0; i < len / 6; i++) { ang += (r() - 0.5) * 0.6; cx += Math.cos(ang) * 6; cy += Math.sin(ang) * 6; g.lineTo(cx, cy); }
      g.stroke();
      if (r() < 0.8) branch(cx, cy, ang + (r() - 0.5) * 1.4, len * 0.6, w * 0.65);
      if (r() < 0.5) branch(cx, cy, ang - (r() - 0.5) * 1.4, len * 0.5, w * 0.6);
    };
    branch(256, 30, Math.PI / 2, 300, 3.5); branch(256, 200, 0.4, 180, 2.2); branch(256, 260, 2.6, 160, 2);
    g.restore();
  }
  // 地面污漬
  pixels(g, ...at(DECAL.stain), (u, v) => {
    const r = Math.hypot(u - 0.5, v - 0.5) * 2, n = N(u * 5 + 11, v * 5);
    return [34, 27, 19, ss(0.45, 0.62, n + (1 - r) * 0.4) * ss(1, 0.75, r) * 0.5 * (0.5 + 0.5 * N2(u * 16, v * 16))];
  });
  // 乾涸血漬拖痕
  pixels(g, ...at(DECAL.blood), (u, v) => {
    const smear = ss(0.3, 0.0, Math.abs(v - 0.35 - 0.1 * Math.sin(u * 6)) - 0.08 * N(u * 4, 2)) * ss(0.05, 0.25, u) * ss(0.95, 0.6, u);
    const drip = ss(0.55, 0.75, N(u * 22, 1, 2)) * ss(0.4, 0.38, v) * 0 + ss(0.7, 0.85, N(u * 25, 0.5, 2)) * ss(0.95, 0.4, v) * (v > 0.35 ? 1 : 0);
    const a = Math.min(1, smear + drip * 0.9) * (0.65 + 0.35 * N2(u * 25, v * 25));
    return [62, 14, 10, a * 0.8];
  });
  // 抓痕
  {
    const [ox, oy] = at(DECAL.scratch); const r = rng(77);
    g.save(); g.translate(ox, oy);
    for (let set = 0; set < 3; set++) {
      const bx = 80 + set * 140 + r() * 30, by = 60 + r() * 60;
      for (let f = 0; f < 4; f++) {
        g.strokeStyle = `rgba(${200 + r() * 40},${190 + r() * 30},${170},0.55)`; g.lineWidth = 2 + r() * 2;
        g.beginPath(); g.moveTo(bx + f * 16, by); g.bezierCurveTo(bx + f * 16 + 10, by + 120, bx + f * 14 - 6, by + 260, bx + f * 12 + r() * 10, by + 330 + r() * 40); g.stroke();
        g.strokeStyle = 'rgba(30,20,15,0.5)'; g.lineWidth = 1; g.stroke();
      }
    }
    g.restore();
  }
  // 剝落牆皮
  pixels(g, ...at(DECAL.peel), (u, v) => {
    const r = Math.hypot(u - 0.5, v - 0.5) * 2, n = N2(u * 6, v * 6);
    const inner = ss(0.52, 0.55, n + (1 - r) * 0.3) * ss(1, 0.8, r);
    const edge = ss(0.47, 0.52, n + (1 - r) * 0.3) * (1 - inner) * ss(1, 0.8, r);
    const tone = 120 + 50 * N(u * 30, v * 30);
    return [tone * 0.95 * inner + 40 * edge, tone * 0.88 * inner + 32 * edge, tone * 0.75 * inner + 25 * edge, Math.min(1, inner * 0.9 + edge * 0.9)];
  });
  if (DECAL_SITE.posters) DECAL_SITE.posters.forEach(([t, l, c], k) => poster(g, ...at([DECAL.posterA, DECAL.posterB, DECAL.posterC][k]), t, l, c, k + 1));
  else {
  poster(g, ...at(DECAL.posterA), '保持安靜', ['病房區域請降低音量', '夜間 21:00 後', '禁止喧嘩走動', '請配合護理人員'], '#2d5a7a', 1);
  poster(g, ...at(DECAL.posterB), '正確洗手', ['一 內：掌心搓揉', '二 外：手背搓揉', '三 夾：指縫交叉', '四 弓：指背搓揉'], '#3f6e4a', 2);
  poster(g, ...at(DECAL.posterC), '探病時間', ['上午 10:00 – 12:00', '下午 15:00 – 20:00', '四樓精神科病房', '謝絕探訪'], '#7a2d2d', 3);
  }
  // 積水暗漬（地面）
  pixels(g, ...at(DECAL.puddle), (u, v) => {
    const r = Math.hypot(u - 0.5, v - 0.5) * 2, n = N(u * 4 + 5, v * 4 + 2);
    return [14, 13, 11, ss(0.5, 0.6, n + (1 - r) * 0.45) * ss(1, 0.8, r) * 0.42 * (0.6 + 0.4 * N2(u * 20, v * 20))];
  });
  // 手印
  {
    const [ox, oy] = at(DECAL.hand); const r = rng(13);
    g.save(); g.translate(ox, oy); g.fillStyle = 'rgba(70,18,14,0.75)';
    const hand = (x, y, s, a) => {
      g.save(); g.translate(x, y); g.rotate(a); g.scale(s, s);
      g.beginPath(); g.ellipse(0, 0, 30, 36, 0, 0, 7); g.fill();
      [[-26, -52, 9, 26], [-9, -66, 9, 32], [8, -64, 9, 30], [24, -52, 8, 24], [-40, -6, 8, 22]].forEach(([fx, fy, rw, rh], i) => { g.beginPath(); g.ellipse(fx, fy, rw, rh, i === 4 ? -0.9 : (fx / 120), 0, 7); g.fill(); });
      g.restore();
    };
    hand(170, 220, 1.4, -0.2); hand(330, 300, 1.3, 0.25); hand(240, 400, 1.1, 0.05);
    g.restore();
  }
  // 牆上塗鴉文字
  {
    const [ox, oy] = at(DECAL.graffiti);
    g.save(); g.translate(ox, oy); g.font = 'bold 120px "Noto Sans TC","PingFang TC",sans-serif'; g.textAlign = 'center';
    g.fillStyle = 'rgba(60,12,10,0.85)'; g.fillText('她還在', 256, 230); g.font = 'bold 90px "Noto Sans TC","PingFang TC",sans-serif'; g.fillText('不要回頭', 256, 380);
    g.restore();
    const img = g.getImageData(ox, oy, CELL, CELL), d = img.data;
    for (let i = 0; i < d.length; i += 4) { const y = Math.floor(i / 4 / CELL); if (d[i + 3] > 0 && N2((i / 4 % CELL) / 20, y / 6) > 0.62) d[i + 3] *= 0.3; }
    g.putImageData(img, ox, oy);
  }
  // 病房門牌
  {
    const [ox, oy] = at(DECAL.plate);
    g.save(); g.translate(ox, oy);
    g.fillStyle = '#cfd3cf'; g.fillRect(56, 176, 400, 160); g.strokeStyle = '#33403a'; g.lineWidth = 8; g.strokeRect(64, 184, 384, 144);
    g.fillStyle = '#26332d'; g.font = 'bold 72px "Noto Sans TC","PingFang TC",sans-serif'; g.textAlign = 'center'; g.fillText('病 房', 256, 285);
    g.restore();
  }
  // 腳印
  {
    const [ox, oy] = at(DECAL.footprints); g.save(); g.translate(ox, oy);
    for (let i = 0; i < 6; i++) { g.save(); g.translate(200 + (i % 2) * 90, 470 - i * 80); g.fillStyle = 'rgba(25,20,15,0.6)'; g.beginPath(); g.ellipse(0, 0, 22, 34, 0.05, 0, 7); g.fill(); g.beginPath(); g.ellipse(0, 40, 16, 18, 0, 0, 7); g.fill(); g.restore(); }
    g.restore();
  }
  // 燻黑
  pixels(g, ...at(DECAL.soot), (u, v) => {
    const n = N(u * 5, v * 3 + 7); const a = ss(0.4, 0.75, n + (1 - v) * 0.4) * ss(0, 0.2, u) * ss(1, 0.8, u) * ss(1, 0.6, v);
    return [10, 9, 8, a * 0.85];
  });
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return t;
}

export class DecalPopulator {
  constructor() {
    this.atlas = buildDecalAtlas();
    this.items = new Map(); // floor -> []
    const m = (this.material = new THREE.MeshStandardMaterial({
      map: this.atlas, transparent: true, depthWrite: false, roughness: 0.85, metalness: 0,
      polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4,
    }));
    m.onBeforeCompile = (sh) => {
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 aCell;')
        .replace('#include <uv_vertex>', '#include <uv_vertex>\n#ifdef USE_MAP\n vMapUv = (vMapUv + aCell) / 4.0;\n#endif');
    };
  }
  /** normal: 'x+','x-','z+','z-','y+' ；p: 貼附面上的中心點 */
  add(type, floor, p, normal, w, h, rot = 0) {
    // 地面、天花板的污漬不能壓到樓板的洞（樓梯口、中庭），不然會浮在半空中
    if (normal[0] === 'y') { const q = p.clone ? p : { x: p[0], z: p[2] }, m = Math.max(w, h) * 0.4; if ((this.holes?.[normal === 'y+' ? floor : floor + 1] || []).some((o) => q.x > o[0] - m && q.x < o[1] + m && q.z > o[2] - m && q.z < o[3] + m)) return; }
    if (!this.items.has(floor)) this.items.set(floor, []);
    this.items.get(floor).push({ type, p: p.clone ? p.clone() : new THREE.Vector3(...p), normal, w, h, rot });
  }
  build(groups) {
    const geo = new THREE.PlaneGeometry(1, 1);
    const q = new THREE.Quaternion(), e = new THREE.Euler(), m4 = new THREE.Matrix4(), s = new THREE.Vector3();
    for (const [floor, list] of this.items) {
      const mesh = new THREE.InstancedMesh(geo, this.material, list.length);
      const cell = new Float32Array(list.length * 2);
      list.forEach((d, i) => {
        const ny = { 'x+': Math.PI / 2, 'x-': -Math.PI / 2, 'z+': 0, 'z-': Math.PI }[d.normal];
        if (d.normal === 'y+') e.set(-Math.PI / 2, 0, d.rot); else if (d.normal === 'y-') e.set(Math.PI / 2, 0, d.rot); else e.set(0, ny, d.rot);
        q.setFromEuler(e); s.set(d.w, d.h, 1);
        const off = { 'x+': [0.003, 0, 0], 'x-': [-0.003, 0, 0], 'z+': [0, 0, 0.003], 'z-': [0, 0, -0.003], 'y+': [0, 0.008, 0], 'y-': [0, -0.006, 0] }[d.normal];
        m4.compose(d.p.clone().add(new THREE.Vector3(...off)), q, s);
        mesh.setMatrixAt(i, m4);
        cell[i * 2] = d.type % 4; cell[i * 2 + 1] = 3 - Math.floor(d.type / 4); // CanvasTexture flipY
      });
      geo.setAttribute('aCell', new THREE.InstancedBufferAttribute(cell, 2));
      const g2 = geo.clone(); g2.setAttribute('aCell', new THREE.InstancedBufferAttribute(cell, 2));
      mesh.geometry = g2;
      mesh.receiveShadow = true; mesh.renderOrder = 2;
      mesh.frustumCulled = false;
      groups[floor].add(mesh);
    }
  }
}
