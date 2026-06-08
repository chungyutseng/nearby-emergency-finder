// Service Worker：cache-first 離線。
// 第一次在有網路時開啟後，下列資產被快取，之後無訊號也能開啟與顯示清單。
// 更新 app 內容時，把 CACHE 版本號 +1 即可讓舊快取失效。
const CACHE = 'nef-v1';

const ASSETS = [
  './',
  './index.html',
  './manifest.webmanifest',
  './src/app.js',
  './src/geo.js',
  './data/stations.json',
  './icons/icon-180.png',
  './icons/icon-192.png',
  './icons/icon-512.png',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE).then((cache) => cache.addAll(ASSETS)).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))
    ).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  event.respondWith(
    caches.match(req).then((cached) => {
      if (cached) return cached;
      return fetch(req)
        .then((res) => {
          // 同源成功回應順手寫入快取（之後可離線）
          if (res.ok && new URL(req.url).origin === self.location.origin) {
            const copy = res.clone();
            caches.open(CACHE).then((c) => c.put(req, copy));
          }
          return res;
        })
        .catch(() => cached); // 離線且未快取 → undefined（瀏覽器顯示失敗）
    })
  );
});
