/* 闪念 · 离线缓存 Service Worker */
const CACHE = "shannian-v1";
const ASSETS = ["./", "./index.html", "./icon-180.png", "./favicon.png"];

self.addEventListener("install", e => {
  e.waitUntil(
    caches.open(CACHE)
      .then(c => c.addAll(ASSETS))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", e => {
  e.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

/* 策略：先用缓存立刻响应（离线可用、启动快），联网时后台拉新版存入缓存，下次启动生效 */
self.addEventListener("fetch", e => {
  const req = e.request;
  if (req.method !== "GET") return;
  let url;
  try { url = new URL(req.url); } catch (err) { return; }
  if (url.origin !== self.location.origin) return;

  e.respondWith((async () => {
    const cache = await caches.open(CACHE);
    const cached = await cache.match(req, { ignoreSearch: true });
    const network = fetch(req).then(res => {
      if (res && res.ok) cache.put(req, res.clone());
      return res;
    }).catch(() => null);

    if (cached) return cached;          // 命中缓存：立即返回，网络请求在后台完成更新
    const fresh = await network;        // 未缓存：等网络
    if (fresh) return fresh;
    if (req.mode === "navigate") {      // 离线兜底：任何页面导航都回到应用本体
      const home = await cache.match("./index.html");
      if (home) return home;
    }
    return new Response("当前离线，且该资源尚未缓存", {
      status: 503,
      headers: { "Content-Type": "text/plain; charset=utf-8" }
    });
  })());
});
