import { defineConfig } from 'vite';
import fs from 'node:fs';
import path from 'node:path';

// 開發用：讓遊戲把樓層網格匯出到 ../qa/bake（只在 dev server 存在，不會進入正式版）
const bakeSave = {
  name: 'bake-save',
  configureServer(server) {
    server.middlewares.use('/__bake_save', (req, res) => {
      const name = new URL(req.url, 'http://x').searchParams.get('name') || '';
      if (!/^L\d[a-z]?\/(in\.glb|mats\.json|lights\.json)$/.test(name)) { res.statusCode = 400; return res.end('bad name'); }
      const out = path.resolve(__dirname, '../qa/bake', name);
      fs.mkdirSync(path.dirname(out), { recursive: true });
      const chunks = [];
      req.on('data', (c) => chunks.push(c));
      req.on('end', () => { fs.writeFileSync(out, Buffer.concat(chunks)); res.end('ok ' + out); });
    });
  },
};

export default defineConfig({
  base: './',
  plugins: [bakeSave],
  build: { target: 'es2020', chunkSizeWarningLimit: 2000, assetsInlineLimit: 0 },
  server: { host: true },
});
