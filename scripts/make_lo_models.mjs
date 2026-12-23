// 手機先載的小貼圖模型：public/props_m/*.glb → public/props_lo/*.glb
// 幾何完全相同，只把內嵌 KTX2 貼圖換成自己的低解析度 mip（最長邊 256，不重新編碼）。
// 同時寫出清單 src/core/loModels.json。用法：node scripts/make_lo_models.mjs
import fs from 'fs';
import { read, write } from 'ktx-parse';

const IN = 'public/props_m', OUT = 'public/props_lo', MAX = 256, MIN_BYTES = 250e3;
const SKIP = new Set(['tree_stump_01']); // 樹皮貼圖會被複製去給枯樹用，之後無法一起換成高畫質
fs.mkdirSync(OUT, { recursive: true });
const list = []; let a = 0, b = 0;
for (const f of fs.readdirSync(IN).filter((x) => x.endsWith('.glb')).sort()) {
  const name = f.slice(0, -4), src = fs.readFileSync(`${IN}/${f}`);
  if (src.length < MIN_BYTES || SKIP.has(name)) continue;
  const jl = src.readUInt32LE(12), j = JSON.parse(src.subarray(20, 20 + jl)), bin = src.subarray(20 + jl + 8);
  const img = new Set((j.images || []).filter((i) => i.mimeType === 'image/ktx2').map((i) => i.bufferView));
  if (!img.size) continue;
  const parts = []; let off = 0;
  j.bufferViews.forEach((v, i) => {
    const r = v.extensions?.EXT_meshopt_compression || v; // 壓縮過的幾何：真正的資料位置寫在擴充裡
    if (r.buffer !== 0) return;
    let d = bin.subarray(r.byteOffset || 0, (r.byteOffset || 0) + r.byteLength);
    if (img.has(i)) {
      const c = read(new Uint8Array(d));
      let n = 0; while (Math.max(c.pixelWidth, c.pixelHeight) >> n > MAX && n < c.levels.length - 1) n++;
      c.levels = c.levels.slice(n); c.levelCount = c.levels.length;
      if (c.globalData) c.globalData.imageDescs = c.globalData.imageDescs.slice(n); // ETC1S 每層各有一筆索引
      c.pixelWidth = Math.max(1, c.pixelWidth >> n); c.pixelHeight = Math.max(1, c.pixelHeight >> n);
      d = Buffer.from(write(c)); r.byteLength = d.length;
      if (read(new Uint8Array(d)).levels.length !== c.levels.length) throw new Error('bad ktx2 in ' + name);
    }
    r.byteOffset = off; parts.push(d); off += d.length;
    const pad = (16 - (off % 16)) % 16; if (pad) { parts.push(Buffer.alloc(pad)); off += pad; }
  });
  j.buffers[0].byteLength = off;
  let js = Buffer.from(JSON.stringify(j)); js = Buffer.concat([js, Buffer.alloc((4 - (js.length % 4)) % 4, 32)]);
  const h = Buffer.alloc(20), bh = Buffer.alloc(8);
  h.write('glTF', 0); h.writeUInt32LE(2, 4); h.writeUInt32LE(28 + js.length + off, 8); h.writeUInt32LE(js.length, 12); h.write('JSON', 16);
  bh.writeUInt32LE(off, 0); bh.write('BIN\0', 4);
  const out = Buffer.concat([h, js, bh, ...parts]);
  if (out.length > src.length * 0.7) continue; // 省不了多少就直接用原檔
  fs.writeFileSync(`${OUT}/${f}`, out); list.push(name); a += src.length; b += out.length;
}
fs.writeFileSync('src/core/loModels.json', JSON.stringify(list) + '\n');
console.log(list.length, '個模型', (a / 1e6).toFixed(1), '→', (b / 1e6).toFixed(1), 'MB');
