// 第二批模型 → public/props（meshopt＋webp 512 貼圖，小道具省流量）
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
const list = fs.readFileSync('scripts/fetch_more.sh', 'utf8').match(/for m in ([^;]+);/)[1].trim().split(/\s+/);
const big = new Set(['covered_car', 'Sofa_01', 'ArmChair_01', 'painted_wooden_cabinet', 'electric_stove', 'portable_generator', 'tool_cart', 'metal_tool_chest']);
for (const name of list) {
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
