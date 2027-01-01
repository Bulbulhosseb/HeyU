const CACHE_NAME = "heyu-offline-v3";
const APP_URL = "/";

self.addEventListener("install", event => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then(cache => cache.add(APP_URL))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", event => {
  event.waitUntil(
    caches.keys().then(keys =>
      Promise.all(
        keys
          .filter(key =>
            key.startsWith("heyu-offline-") &&
            key !== CACHE_NAME
          )
          .map(key => caches.delete(key))
      )
    ).then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", event => {
  const request = event.request;

  if (request.method !== "GET") return;

  const url = new URL(request.url);

  // Firebase SDK cache
  if (
    url.hostname === "www.gstatic.com" &&
    url.pathname.includes("/firebasejs/")
  ) {
    event.respondWith(
      caches.open(CACHE_NAME).then(async cache => {
        const saved = await cache.match(request);
        if (saved) return saved;

        const response = await fetch(request);

        if (response.ok) {
          await cache.put(request, response.clone());
        }

        return response;
      }).catch(() => new Response(
        "Offline: Firebase SDK পাওয়া যায়নি।",
        { status: 503 }
      ))
    );
    return;
  }

  // Previously viewed images
  if (request.destination === "image") {
    event.respondWith(
      caches.open(CACHE_NAME).then(async cache => {
        const saved = await cache.match(request);
        if (saved) return saved;

        const response = await fetch(request);

        if (response.ok || response.type === "opaque") {
          await cache.put(request, response.clone());
        }

        return response;
      }).catch(() => new Response("", { status: 503 }))
    );
    return;
  }

  // App page offline fallback
  if (request.mode === "navigate") {
    event.respondWith(
      fetch(request)
        .then(async response => {
          if (response.ok) {
            const cache = await caches.open(CACHE_NAME);
            await cache.put(APP_URL, response.clone());
          }
          return response;
        })
        .catch(async () => {
          return (
            await caches.match(request) ||
            await caches.match(APP_URL) ||
            new Response(
              "HeyU Offline Mode: এই পেজটি আগে লোড করা হয়নি।",
              {
                headers: {
                  "Content-Type": "text/plain; charset=utf-8"
                }
              }
            )
          );
        })
    );
  }
});
