// Tiny service worker: lets the site load faster on repeat visits and work as an installable app.
const V = "plaza-v8";
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (e) => e.waitUntil(caches.keys().then((k) => Promise.all(k.filter((x) => x !== V).map((x) => caches.delete(x)))).then(() => self.clients.claim())));
self.addEventListener("fetch", (e) => {
  const r = e.request, u = new URL(r.url);
  if (r.method !== "GET" || u.origin !== location.origin || u.pathname.startsWith("/api/")) return;
  const save = (x) => { if (x.ok) { const y = x.clone(); caches.open(V).then((c) => c.put(r, y)); } return x; };
  const isImg = /\.(png|svg|ico|webp|jpg|jpeg)$/.test(u.pathname);
  e.respondWith(isImg ? caches.match(r).then((c) => c || fetch(r).then(save)) : fetch(r).then(save).catch(() => caches.match(r).then((c) => c || caches.match("/"))));
});
