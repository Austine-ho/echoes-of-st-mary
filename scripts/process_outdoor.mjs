// 外場模型 → public/props（meshopt＋webp；高面數的樹與圍籬先減面）
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
const list = fs.readFileSync('scripts/fetch_outdoor.sh', 'utf8').match(/for m in ([^;]+);/)[1].trim().split(/\s+/);
const ratio = { dead_tree_trunk_02: 0.12, dead_tree_trunk: 0.15, shrub_04: 0.12, shrub_03: 0.3, nettle_plant: 0.25, weed_plant_02: 0.4, dry_branches_medium_01: 0.3, modular_chainlink_fence: 0.3, tree_stump_01: 0.3, concrete_road_barrier_02: 0.3, large_iron_gate: 0.35, street_lamp_01: 0.25, water_manhole_cover: 0.3 };
const redo = new Set(process.argv.slice(2));
const big = new Set(['dead_tree_trunk_02', 'dead_tree_trunk', 'large_iron_gate', 'modular_chainlink_fence', 'street_lamp_01']);
for (const name of list) {
  const d = path.join('assets_src/models', name);
  const g = fs.existsSync(d) && fs.readdirSync(d).find((f) => f.endsWith('.gltf'));
  const o = path.join('public/props', `${name}.glb`);
  if (!g || (fs.existsSync(o) && !redo.has(name))) continue;
  const args = ['gltf-transform', 'optimize', path.join(d, g), o, '--compress', 'meshopt', '--texture-compress', 'webp', '--texture-size', big.has(name) ? '1024' : '512'];
  if (ratio[name]) args.push('--simplify', 'true', '--simplify-ratio', String(ratio[name]), '--simplify-error', '0.004'); else args.push('--simplify', 'false');
  try { execFileSync('npx', args, { stdio: 'pipe' }); console.log(name, (fs.statSync(o).size / 1e6).toFixed(2) + 'MB'); }
  catch (e) { console.warn('FAILED', name, String(e.stdout).slice(0, 300), String(e.stderr).slice(0, 300)); }
}
