// Chỉ lưu file của trang. Không bao giờ lưu lời gọi tới GitHub.
const CACHE = 'qcenglish-__VERSION__';
const FILES = __FILES__;
/** Chờ mạng tối đa bấy nhiêu mili giây khi mở trang, quá thì mở bản đã lưu. */
const WAIT = 1000;

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES.map((f) => new Request(f, { cache: 'reload' })))));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith('qcenglish-') && k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

/** Mạng trả lời kịp thì lấy bản mới nhất. Mạng chậm hoặc mất thì mở bản đã lưu; chưa có bản lưu thì chờ mạng tiếp. */
async function openPage(request) {
  const net = fetch(request);
  const late = new Promise((ok) => setTimeout(ok, WAIT));
  const res = await Promise.race([net.catch(() => undefined), late]);
  return res ?? (await caches.match('./', { cacheName: CACHE, ignoreVary: true })) ?? net;
}

self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin || !url.href.startsWith(self.registration.scope)) return;
  if (e.request.mode === 'navigate') {
    e.respondWith(openPage(e.request));
    return;
  }
  e.respondWith(
    caches.match(e.request, { cacheName: CACHE, ignoreVary: true }).then(async (hit) => {
      if (hit) return hit;
      const res = await fetch(e.request);
      if (res.ok) await (await caches.open(CACHE)).put(e.request, res.clone());
      return res;
    }),
  );
});
