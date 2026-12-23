// 第五批材質（Poly Haven CC0）：門片木皮、飯店外牆磁磚 → public/textures（2k／1k jpg）
import sharp from 'sharp';
import fs from 'node:fs';
import path from 'node:path';
for (const name of ['oak_veneer_01', 'long_white_tiles']) {
  const d = path.join('assets_src/textures', name), files = fs.readdirSync(d), pick = (k) => files.find((f) => f.toLowerCase().includes(`_${k}_`));
  const od = path.join('public/textures', name); fs.mkdirSync(od, { recursive: true });
  for (const [k, f] of Object.entries({ albedo: pick('diff') || pick('diffuse'), normal: pick('nor_gl'), arm: pick('arm') })) {
    if (!f) { console.warn('missing', name, k); continue; }
    for (const [res, size] of [['2k', 2048], ['1k', 1024]]) await sharp(path.join(d, f)).resize(size, size).jpeg({ quality: k === 'normal' ? 86 : 79, mozjpeg: true }).toFile(path.join(od, `${res}_${k}.jpg`));
  }
  console.log(name);
}
