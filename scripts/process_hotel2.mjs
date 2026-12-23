// 第四批（中式家具）與 Blender 自製衛浴 → public/props（桌機 1024）與 public/props_m（手機 512），meshopt＋webp
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
const names = fs.readFileSync('scripts/fetch_hotel2.sh', 'utf8').match(/for m in ([^;]+);/)[1].trim().split(/\s+/);
// 原始模型大小不一：轉檔時直接縮成真實尺寸（遊戲裡就不用再各處寫 scale）
const SCALE = { chinese_commode: 0.36, chinese_cabinet: 0.82, chinese_armchair: 0.78, chinese_sofa: 0.86, chinese_console_table: [0.9, 1.25, 1.1], chinese_tea_table: 1.15, chinese_stool: 0.72, chinese_screen_panels: 1.15 };
const own = fs.existsSync('assets_src/own') ? fs.readdirSync('assets_src/own').filter((f) => f.endsWith('.glb')).map((f) => f.replace('.glb', '')) : [];
for (const name of [...names, ...own]) {
  const d = path.join('assets_src/models', name);
  const src = own.includes(name) ? `assets_src/own/${name}.glb` : fs.existsSync(d) ? path.join(d, fs.readdirSync(d).find((f) => f.endsWith('.gltf'))) : null;
  if (!src) { console.warn('missing', name); continue; }
  const isOwn = own.includes(name); let from = src;
  if (SCALE[name]) {
    const { NodeIO } = await import('@gltf-transform/core'); const { ALL_EXTENSIONS } = await import('@gltf-transform/extensions');
    const io = new NodeIO().registerExtensions(ALL_EXTENSIONS), doc = await io.read(src), k = [SCALE[name]].flat(), sc = k.length === 3 ? k : [k[0], k[0], k[0]];
    const scene = doc.getRoot().getDefaultScene() || doc.getRoot().listScenes()[0], root = doc.createNode('size').setScale(sc);
    for (const n of scene.listChildren()) { scene.removeChild(n); root.addChild(n); } scene.addChild(root);
    from = path.join(process.env.TMPDIR || '/tmp', `esm_${name}.glb`); await io.write(from, doc);
  }
  for (const [dir, size] of [['props', '1024'], ['props_m', '512']]) {
    const o = path.join('public', dir, `${name}.glb`);
    if (fs.existsSync(o) && fs.statSync(o).mtimeMs > fs.statSync(src).mtimeMs) continue;
    try {
      execFileSync('npx', ['gltf-transform', 'optimize', from, o, '--compress', 'meshopt', '--texture-compress', 'webp', '--texture-size', size, '--simplify', 'false', ...(isOwn ? ['--palette', 'false', '--join', 'false', '--prune-attributes', 'false'] : [])], { stdio: 'pipe' });
      console.log(o, (fs.statSync(o).size / 1e6).toFixed(2) + 'MB');
    } catch (e) { console.warn('FAILED', name, String(e.stderr).slice(0, 200)); }
  }
}
