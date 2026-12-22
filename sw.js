// ファイルを読むたびに、サーバーへ「新しくなっていないか」を確かめる。
// 更新の直後に、古いファイルと新しいファイルが混ざって画面が真っ暗になるのを防ぐ。
// つながらないときは、前に読んだものを使う。音楽（途中から読む要求）には手を出さない。
const CACHE = 'kaii-v1';
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET' || req.headers.has('range') || new URL(req.url).origin !== location.origin) return;
  e.respondWith(
    fetch(req, { cache: 'no-cache' })
      .then((res) => {
        if (res.ok && res.status === 200) { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(req, copy)).catch(() => {}); }
        return res;
      })
      .catch(() => caches.match(req).then((hit) => hit || Response.error())),
  );
});
