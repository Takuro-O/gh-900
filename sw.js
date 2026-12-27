'use strict';
// オフラインでも解けるようにする。つながるときは最新を取り、取れないとき（4秒で応答がないときも）は保存分を使う。
const PREFIX = 'gh900-'; // 同じサイトの他の問題集の保存分には触らない
const CACHE = PREFIX + 'v1';
const FILES = ["./", "manifest.webmanifest", "bank/basics.json", "bank/collab.json", "bank/modern-sec.json", "icons/icon-192.png", "icons/apple-touch-icon.png"];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(k => k.startsWith(PREFIX) && k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

self.addEventListener('fetch', e => {
  const req = e.request;
  const url = new URL(req.url);
  if (req.method !== 'GET' || !url.href.startsWith(self.registration.scope)) return;
  const key = url.origin + url.pathname;
  const net = fetch(req.url, { cache: 'no-cache' }).then(async res => {
    if (res.ok) await (await caches.open(CACHE)).put(key, res.clone());
    return res;
  });
  e.waitUntil(net.catch(() => {}));
  e.respondWith((async () => {
    const saved = await (await caches.open(CACHE)).match(key);
    if (!saved) return net;
    try {
      const res = await Promise.race([net, new Promise(r => setTimeout(r, 4000))]);
      if (res && res.ok) return res;
    } catch { /* つながらないときは保存分 */ }
    return saved;
  })());
});
