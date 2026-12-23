// 開始前先載的小尺寸貼圖：public/textures/<名稱>/lo_{albedo,normal,arm}.{ktx2,jpg}
// ktx2 直接取現有 1k 檔的低解析度 mip（不重新編碼）；jpg 給桌機與沒有 ktx2 的材質用。
// 另外產生手機用的半尺寸環境光 hdri/debris_basement_corridor_s.hdr。用法：node scripts/make_lo_textures.mjs
import fs from 'fs';
import path from 'path';
import sharp from 'sharp';
import { read, write } from 'ktx-parse';
import { HDRLoader } from 'three/addons/loaders/HDRLoader.js';
import { FloatType } from 'three';

const ROOT = 'public/textures';
// 一開場就在眼前的室外材質留大一點
const NEAR = /^(brown_mud_leaves_01|withered_grass|worn_asphalt|grass_concrete_pavement|long_white_tiles)$/;
let nk = 0, nj = 0;
for (const d of fs.readdirSync(ROOT)) {
  if (!fs.statSync(path.join(ROOT, d)).isDirectory()) continue;
  for (const k of ['albedo', 'normal', 'arm']) {
    const src = path.join(ROOT, d, `1k_${k}`), out = path.join(ROOT, d, `lo_${k}`);
    if (fs.existsSync(src + '.ktx2')) {
      const c = read(new Uint8Array(fs.readFileSync(src + '.ktx2')));
      const max = NEAR.test(d) ? 256 : 128;
      let n = 0; while (c.pixelWidth >> n > max && n < c.levels.length - 1) n++;
      c.levels = c.levels.slice(n); c.levelCount = c.levels.length;
      if (c.globalData) c.globalData.imageDescs = c.globalData.imageDescs.slice(n); // ETC1S 每層各有一筆索引
      c.pixelWidth >>= n; c.pixelHeight >>= n;
      const b = write(c), v = read(b);
      if (v.pixelWidth > max || v.levels.length !== c.levels.length || v.levels.some((l, i) => l.levelData.length !== c.levels[i].levelData.length)) throw new Error('bad ktx2 ' + out);
      fs.writeFileSync(out + '.ktx2', b); nk += b.length;
    }
    await sharp(src + '.jpg').resize(256, 256).jpeg({ quality: 78, chromaSubsampling: k === 'albedo' ? '4:2:0' : '4:4:4' }).toFile(out + '.jpg');
    nj += fs.statSync(out + '.jpg').size;
  }
}
console.log('lo ktx2', (nk / 1e6).toFixed(2), 'MB, lo jpg', (nj / 1e6).toFixed(2), 'MB');

// HDR：2x2 平均縮半，寫回 RGBE（新式 RLE 標頭，內容用 literal）
{
  const f = fs.readFileSync('public/hdri/debris_basement_corridor.hdr');
  const L = new HDRLoader(); L.setDataType(FloatType);
  const { width: W, height: H, data } = L.parse(f.buffer.slice(f.byteOffset, f.byteOffset + f.length));
  const w = W >> 1, h = H >> 1, out = [Buffer.from(`#?RADIANCE\nFORMAT=32-bit_rle_rgbe\n\n-Y ${h} +X ${w}\n`)];
  for (let y = 0; y < h; y++) {
    const row = [new Uint8Array(w), new Uint8Array(w), new Uint8Array(w), new Uint8Array(w)];
    for (let x = 0; x < w; x++) {
      const c = [0, 1, 2].map((i) => (data[(2 * y * W + 2 * x) * 4 + i] + data[(2 * y * W + 2 * x + 1) * 4 + i] + data[((2 * y + 1) * W + 2 * x) * 4 + i] + data[((2 * y + 1) * W + 2 * x + 1) * 4 + i]) / 4);
      const m = Math.max(...c); if (m < 1e-32) continue;
      const e = Math.floor(Math.log2(m)) + 1, s = 256 / 2 ** e;
      for (let i = 0; i < 3; i++) row[i][x] = Math.min(255, Math.floor(c[i] * s)); row[3][x] = e + 128;
    }
    out.push(Buffer.from([2, 2, w >> 8, w & 255]));
    for (const r of row) for (let i = 0; i < w; ) { // RLE：連續 4 個以上相同才壓，其餘 literal
      let run = 1; while (i + run < w && run < 127 && r[i + run] === r[i]) run++;
      if (run >= 4) { out.push(Buffer.from([128 + run, r[i]])); i += run; continue; }
      let j = i; while (j < w && j - i < 128 && !(j + 3 < w && r[j] === r[j + 1] && r[j] === r[j + 2] && r[j] === r[j + 3])) j++;
      out.push(Buffer.from([j - i]), Buffer.from(r.slice(i, j))); i = j;
    }
  }
  const b = Buffer.concat(out); fs.writeFileSync('public/hdri/debris_basement_corridor_s.hdr', b); console.log('hdr', w, h, (b.length / 1e6).toFixed(2), 'MB');
}
