const CACHE = "memtrace-mobile-v12";
const ASSETS = [
  "./",
  "./index.html",
  "./css/app.css",
  "./js/auth.js",
  "./js/data.js",
  "./js/app.js",
  "./manifest.webmanifest",
  "./icons/icon-192.png",
  "./icons/icon-512.png",
  "./icons/icon-maskable-512.png",
];

self.addEventListener("install", function (event) {
  event.waitUntil(
    caches
      .open(CACHE)
      .then(function (cache) {
        // 逐个预缓存，单个失败不影响整体安装
        return Promise.all(
          ASSETS.map(function (url) {
            return cache.add(url).catch(function () {});
          })
        );
      })
      .then(function () {
        return self.skipWaiting();
      })
  );
});

self.addEventListener("activate", function (event) {
  event.waitUntil(
    caches
      .keys()
      .then(function (keys) {
        const oldKeys = keys.filter(function (key) {
          return key !== CACHE;
        });
        return Promise.all(
          oldKeys.map(function (key) {
            return caches.delete(key);
          })
        ).then(function () {
          return self.clients.claim();
        }).then(function () {
          // 有过旧版本才强制刷新已打开的页面，避免用户一直停在旧界面
          if (!oldKeys.length) return;
          return self.clients.matchAll({ type: "window" }).then(function (list) {
            list.forEach(function (client) {
              if (client && client.navigate) {
                client.navigate(client.url).catch(function () {});
              }
            });
          });
        });
      })
  );
});

// 网络优先：在线时永远拿服务器最新代码，离线时回落缓存。
// 这样每次发版都能立刻生效，不会再把旧 app.js 长期缓存住。
self.addEventListener("fetch", function (event) {
  if (event.request.method !== "GET") return;
  const url = new URL(event.request.url);
  if (url.origin !== location.origin) return;

  event.respondWith(
    fetch(event.request, { cache: "no-store" })
      .then(function (response) {
        if (response && response.ok) {
          const copy = response.clone();
          caches
            .open(CACHE)
            .then(function (cache) {
              cache.put(event.request, copy);
            })
            .catch(function () {});
        }
        return response;
      })
      .catch(function () {
        return caches.match(event.request).then(function (cached) {
          if (cached) return cached;
          if (event.request.mode === "navigate") return caches.match("./index.html");
          return Response.error();
        });
      })
  );
});
