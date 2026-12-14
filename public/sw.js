// 離線快取：第一次玩下載過的素材存進手機，之後再開遊戲直接從本機讀，幾乎不用等下載。
// - 網頁本體與 .json（樓層清單等）：先連網，失敗才用快取 → 更新能立刻生效
// - 其餘素材（貼圖、模型、HDRI、程式碼）：有快取就直接用，不再下載（省手機流量）。
//   前提：素材不會「同檔名換內容」——程式檔名帶雜湊、烘焙檔改版用新後綴；若真要原地換素材，把 CACHE 版本號加一
const CACHE = 'stmary-v1';

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => {
  e.waitUntil((async () => {
    for (const k of await caches.keys()) if (k !== CACHE) await caches.delete(k);
    await self.clients.claim();
  })());
});

// 第一次開遊戲時 SW 還沒接手，頁面載完後會把用過的素材網址傳來，這裡補存（多半直接從瀏覽器快取拿，不再耗流量）
self.addEventListener('message', (e) => {
  const urls = (e.data && e.data.cache) || [];
  e.waitUntil((async () => {
    const c = await caches.open(CACHE);
    for (const u of urls) {
      try {
        const url = new URL(u);
        if (url.origin !== location.origin || /\.(html|json|webmanifest)$|\/sw\.js$|\/$/.test(url.pathname) || (await c.match(u))) continue;
        const res = await fetch(u);
        if (res.ok) await c.put(u, res);
      } catch {}
    }
  })());
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== location.origin || req.headers.has('range')) return;
  const url = new URL(req.url);
  const fresh = req.mode === 'navigate' || url.pathname.endsWith('/') || url.pathname.endsWith('.html') || url.pathname.endsWith('.json') || url.pathname.endsWith('.webmanifest') || url.pathname.endsWith('/sw.js');
  e.respondWith(fresh ? networkFirst(req) : cacheFirst(req));
});

async function networkFirst(req) {
  const c = await caches.open(CACHE);
  try {
    const res = await fetch(req);
    if (res.ok) c.put(req, res.clone());
    return res;
  } catch (err) {
    const hit = await c.match(req, { ignoreSearch: true });
    if (hit) return hit;
    throw err;
  }
}

async function cacheFirst(req) {
  const c = await caches.open(CACHE);
  const hit = await c.match(req);
  if (hit) return hit;
  const res = await fetch(req);
  if (res.ok) c.put(req, res.clone());
  return res;
}
