// 把 assets_src 的原始 Poly Haven 素材壓縮成遊戲用版本到 public/
// 貼圖：2k（桌機）與 1k（手機）jpg；模型：gltf-transform → GLB（meshopt + webp 貼圖）
import sharp from 'sharp';
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

const SRC = 'assets_src', OUT = 'public';
const texDir = path.join(SRC, 'textures');
for (const name of fs.readdirSync(texDir)) {
  const d = path.join(texDir, name);
  if (!fs.statSync(d).isDirectory()) continue;
  const files = fs.readdirSync(d);
  const pick = (k) => files.find((f) => f.includes(`_${k}_`));
  const map = { albedo: pick('diff') || pick('Diffuse'), normal: pick('nor_gl'), arm: pick('arm') };
  const od = path.join(OUT, 'textures', name);
  fs.mkdirSync(od, { recursive: true });
  for (const [k, f] of Object.entries(map)) {
    if (!f) { console.warn('missing', name, k); continue; }
    for (const [res, size, q] of [['2k', 2048, k === 'normal' ? 88 : 80], ['1k', 1024, k === 'normal' ? 85 : 78]]) {
      const o = path.join(od, `${res}_${k}.jpg`);
      if (fs.existsSync(o)) continue;
      await sharp(path.join(d, f)).resize(size, size).jpeg({ quality: q, mozjpeg: true }).toFile(o);
    }
  }
  console.log('tex', name);
}
const modDir = path.join(SRC, 'models');
fs.mkdirSync(path.join(OUT, 'models'), { recursive: true });
for (const name of fs.readdirSync(modDir)) {
  const d = path.join(modDir, name);
  if (!fs.statSync(d).isDirectory()) continue;
  const g = fs.readdirSync(d).find((f) => f.endsWith('.gltf'));
  if (!g) continue;
  const o = path.join(OUT, 'models', `${name}.glb`);
  if (fs.existsSync(o)) continue;
  try {
    execFileSync('npx', ['gltf-transform', 'optimize', path.join(d, g), o,
      '--compress', 'meshopt', '--texture-compress', 'webp', '--texture-size', '1024', '--simplify', 'false'], { stdio: 'pipe' });
  } catch (e) { console.warn('FAILED model', name, String(e.stdout).slice(0, 200)); continue; }
  console.log('model', name, (fs.statSync(o).size / 1e6).toFixed(2) + 'MB');
}
const hd = path.join(SRC, 'hdri');
fs.mkdirSync(path.join(OUT, 'hdri'), { recursive: true });
for (const f of fs.readdirSync(hd)) if (f.endsWith('.hdr')) fs.copyFileSync(path.join(hd, f), path.join(OUT, 'hdri', f.replace(/_1k/, '')));
// 合併 CREDITS
const credits = ['textures', 'models', 'hdri'].flatMap((t) => {
  const p = path.join(SRC, t, 'CREDITS.md');
  return fs.existsSync(p) ? fs.readFileSync(p, 'utf8').trim().split('\n') : [];
});
fs.writeFileSync('CREDITS.md', '# 素材出處（全部 CC0）\n\n' + [...new Set(credits)].join('\n') + '\n\n音效為 Web Audio 程序合成；貼花為程式生成。\n');
console.log('done');
