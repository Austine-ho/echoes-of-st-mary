import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { getBounds } from '@gltf-transform/core';
import { MeshoptDecoder } from 'meshoptimizer';
import fs from 'node:fs';
await MeshoptDecoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder });
const out = {};
for (const f of fs.readdirSync('public/models')) {
  const doc = await io.read('public/models/' + f);
  const scene = doc.getRoot().getDefaultScene() || doc.getRoot().listScenes()[0];
  const b = getBounds(scene);
  const r = (v) => v.map((x) => +x.toFixed(2));
  out[f.replace('.glb', '')] = { min: r(b.min), max: r(b.max) };
  console.log(f.padEnd(40), r(b.min).join(','), ' | ', r(b.max).join(','), ' size', r([b.max[0]-b.min[0], b.max[1]-b.min[1], b.max[2]-b.min[2]]).join(' x '));
}
fs.writeFileSync('src/world/modelBounds.json', JSON.stringify(out));
