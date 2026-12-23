// 手機用的減面模型：public/props_s/*.glb（桌機仍用 props/ 的原始面數）
// 來源：有小貼圖版（props_lo）就用它，沒有就用 props_m。材質、網格順序不變，之後 upgradeModel() 只換貼圖。
// 用法：node scripts/make_mobile_models.mjs   清單寫到 src/core/mobileModels.json
import fs from 'fs';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS, EXTMeshoptCompression } from '@gltf-transform/extensions';
import { weld, simplify, reorder, quantize } from '@gltf-transform/functions';
import { MeshoptDecoder, MeshoptEncoder, MeshoptSimplifier } from 'meshoptimizer';

await Promise.all([MeshoptDecoder.ready, MeshoptEncoder.ready, MeshoptSimplifier.ready]);
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder, 'meshopt.encoder': MeshoptEncoder });
const OUT = 'public/props_s'; fs.mkdirSync(OUT, { recursive: true });
const tris = (d) => d.getRoot().listMeshes().reduce((s, m) => s + m.listPrimitives().reduce((a, p) => a + (p.getIndices()?.getCount() ?? p.getAttribute('POSITION').getCount()) / 3, 0), 0);
const SKIP = new Set(['hand_flashlight', 'tree_stump_01']);
const list = {}; let a = 0, b = 0, ba = 0, bb = 0;
for (const f of fs.readdirSync('public/props_m').filter((x) => x.endsWith('.glb')).sort()) {
  const name = f.slice(0, -4); if (SKIP.has(name)) continue;
  const lo = fs.existsSync('public/props_lo/' + f), src = (lo ? 'public/props_lo/' : 'public/props_m/') + f;
  const d = await io.read(src), t = tris(d);
  if (t < 2500) continue;
  const goal = t > 30000 ? 5500 : t > 15000 ? 4500 : t > 8000 ? 3500 : Math.max(1800, t * 0.5);
  await d.transform(weld(), simplify({ simplifier: MeshoptSimplifier, ratio: goal / t, error: 0.006, lockBorder: false }), reorder({ encoder: MeshoptEncoder }), quantize());
  d.createExtension(EXTMeshoptCompression).setRequired(true).setEncoderOptions({ method: EXTMeshoptCompression.EncoderMethod.QUANTIZE });
  const t2 = tris(d); if (t2 > t * 0.8) continue;
  await io.write(`${OUT}/${f}`, d);
  list[name] = lo ? 1 : 0; a += t; b += t2; ba += fs.statSync(src).size; bb += fs.statSync(`${OUT}/${f}`).size; // 1＝貼圖是縮小版，之後要補畫質
}
fs.writeFileSync('src/core/mobileModels.json', JSON.stringify(list) + '\n');
console.log(Object.keys(list).length, '個模型', Math.round(a / 1e3), 'k →', Math.round(b / 1e3), 'k 面；', (ba / 1e6).toFixed(1), '→', (bb / 1e6).toFixed(1), 'MB');
