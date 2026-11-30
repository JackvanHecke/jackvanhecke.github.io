// Lectio service worker: enkel de eigen statische bestanden cachen (nooit API-antwoorden of documenten).
const CACHE = "lectio-v1";
const SHELL = ["./", "./index.html", "./assets/lectio.css?v=2", "./assets/app.js?v=2", "./vendor/supabase.js", "./vendor/purify.min.js", "./fonts/inter.woff2", "./fonts/fraunces.woff2", "./icons/icon.svg"];
self.addEventListener("install", (e) => e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting())));
self.addEventListener("activate", (e) => e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener("fetch", (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== "GET" || url.origin !== location.origin) return; // Supabase, Mollie: altijd netwerk
  e.respondWith(fetch(e.request).then((r) => {
    if (r.ok && r.type === "basic") { const copy = r.clone(); caches.open(CACHE).then((c) => c.put(e.request, copy)); }
    return r;
  }).catch(() => caches.match(e.request).then((m) => m || caches.match("./index.html"))));
});
