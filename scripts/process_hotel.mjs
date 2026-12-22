// 第三批（飯店）素材 → public：材質 2k/1k jpg；模型 meshopt＋webp 貼圖到 public/props
import sharp from 'sharp';
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
const sh = fs.readFileSync('scripts/fetch_hotel.sh', 'utf8');
const models = sh.match(/for m in ([^;]+);/)[1].trim().split(/\s+/);
const textures = sh.match(/for t in ([^;]+);/)[1].trim().split(/\s+/);
for (const name of textures) {
  const d = path.join('assets_src/textures', name); if (!fs.existsSync(d)) { console.warn('missing tex', name); continue; }
  const files = fs.readdirSync(d), pick = (k) => files.find((f) => f.includes(`_${k}_`));
  const map = { albedo: pick('diff') || pick('Diffuse'), normal: pick('nor_gl'), arm: pick('arm') };
  const od = path.join('public/textures', name); fs.mkdirSync(od, { recursive: true });
  for (const [k, f] of Object.entries(map)) {
    if (!f) { console.warn('missing', name, k); continue; }
    for (const [res, size, q] of [['2k', 2048, k === 'normal' ? 88 : 80], ['1k', 1024, k === 'normal' ? 85 : 78]]) {
      const o = path.join(od, `${res}_${k}.jpg`); if (fs.existsSync(o)) continue;
      await sharp(path.join(d, f)).resize(size, size).jpeg({ quality: q, mozjpeg: true }).toFile(o);
    }
  }
  console.log('tex', name);
}
const big = new Set(['GothicBed_01', 'GothicCabinet_01', 'GothicCommode_01', 'sofa_02', 'sofa_03', 'Chandelier_01', 'Chandelier_02', 'Chandelier_03', 'dining_table', 'vintage_grandfather_clock_01', 'ornate_mirror_01', 'ClassicConsole_01']);
for (const name of models) {
  const d = path.join('assets_src/models', name);
  if (!fs.existsSync(d)) { console.warn('missing', name); continue; }
  const g = fs.readdirSync(d).find((f) => f.endsWith('.gltf'));
  const o = path.join('public/props', `${name}.glb`);
  if (!g || fs.existsSync(o)) continue;
  try {
    execFileSync('npx', ['gltf-transform', 'optimize', path.join(d, g), o, '--compress', 'meshopt', '--texture-compress', 'webp', '--texture-size', big.has(name) ? '1024' : '512', '--simplify', 'false'], { stdio: 'pipe' });
    console.log(name, (fs.statSync(o).size / 1e6).toFixed(2) + 'MB');
  } catch (e) { console.warn('FAILED', name, String(e.stdout).slice(0, 200)); }
}
