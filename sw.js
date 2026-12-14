// 佈告欄離線快取：只處理這個 app 自己的檔案
// 改版時把版本號 +1（v2 → v3 …）
const PREFIX = 'bboard-';
const CACHE = PREFIX + 'v2';
const SCOPE = self.registration.scope; // 例如 https://帳號.github.io/repo名稱/
const CORE = ['./', './index.html', './manifest.json', './icon-192.png', './icon-512.png', './apple-touch-icon.png', './favicon.png'];
const FONT_HOSTS = ['fonts.googleapis.com', 'fonts.gstatic.com'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(CORE)).then(() => self.skipWaiting()));
});

// 只清掉這個 app 自己的舊版快取，不碰同網域其他 app 的快取
self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k.startsWith(PREFIX) && k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  const mine = req.url.startsWith(SCOPE);              // 只限這個 app 的資料夾
  const font = FONT_HOSTS.includes(url.hostname);      // 這個 app 用到的字型

  // 頁面：先抓網路上的最新版，斷網時用快取
  if (req.mode === 'navigate') {
    if (!mine) return;
    e.respondWith(
      fetch(req)
        .then(res => {
          if (res.ok) { const copy = res.clone(); caches.open(CACHE).then(c => c.put('./index.html', copy)); }
          return res;
        })
        .catch(() => caches.match('./index.html'))
    );
    return;
  }

  if (!mine && !font) return; // 其他網址一律不攔截、不快取

  // 這個 app 的檔案與字型：先用快取，背景再更新
  e.respondWith(
    caches.open(CACHE).then(c => c.match(req).then(hit => {
      const net = fetch(req).then(res => {
        if (res && (res.ok || res.type === 'opaque')) c.put(req, res.clone());
        return res;
      }).catch(() => hit);
      return hit || net;
    }))
  );
});
