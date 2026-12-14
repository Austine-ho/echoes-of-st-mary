import { NodeIO, getBounds } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { MeshoptDecoder } from 'meshoptimizer';
await MeshoptDecoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder });
for (const f of process.argv.slice(2)) {
  const doc = await io.read(f);
  for (const n of doc.getRoot().listNodes()) if (n.getMesh()) { const b = getBounds(n); console.log(f.split('/').pop(), n.getName(), b.min.map(x=>x.toFixed(2)).join(','), '|', b.max.map(x=>x.toFixed(2)).join(','), 'parent?', n.getTranslation().map(x=>x.toFixed(2)).join(',')); }
}
