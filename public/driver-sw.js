const CACHE_NAME = "agyle-driver-shell-v1";
const DRIVER_URL = "/driver";

self.addEventListener("install", (event) => {
  event.waitUntil(self.skipWaiting());
});

self.addEventListener("activate", (event) => {
  event.waitUntil((async () => {
    const names = await caches.keys();
    await Promise.all(names.filter((name) => name.startsWith("agyle-driver-") && name !== CACHE_NAME).map((name) => caches.delete(name)));
    await self.clients.claim();
  })());
});

self.addEventListener("message", (event) => {
  if (event.data?.type === "CLEAR_DRIVER_CACHE") {
    event.waitUntil(caches.delete(CACHE_NAME));
  }
});

self.addEventListener("fetch", (event) => {
  const request = event.request;
  const url = new URL(request.url);
  if (request.method !== "GET" || url.origin !== self.location.origin) return;

  if (request.mode === "navigate" && url.pathname === DRIVER_URL) {
    event.respondWith((async () => {
      const cache = await caches.open(CACHE_NAME);
      try {
        const response = await fetch(request);
        if (response.ok) await cache.put(DRIVER_URL, response.clone());
        return response;
      } catch {
        const cached = await cache.match(DRIVER_URL);
        if (cached) return cached;
        return new Response("<!doctype html><html><head><meta name='viewport' content='width=device-width,initial-scale=1'><title>AGYLE DRIVES Offline</title></head><body style='font-family:Arial;padding:24px'><h2>AGYLE DRIVES</h2><p>Open the Driver App once while online to prepare offline access. Then try again.</p></body></html>", { headers: { "Content-Type": "text/html; charset=utf-8" }, status: 200 });
      }
    })());
    return;
  }

  if (url.pathname.startsWith("/_next/static/") || url.pathname === "/favicon.ico") {
    event.respondWith((async () => {
      const cache = await caches.open(CACHE_NAME);
      const cached = await cache.match(request);
      if (cached) return cached;
      try {
        const response = await fetch(request);
        if (response.ok) await cache.put(request, response.clone());
        return response;
      } catch {
        return cached || Response.error();
      }
    })());
  }
});
