// Service Worker: legt die App-Dateien im Cache ab, damit sie auch ohne Netz startet.
// Bei einer neuen App-Version CACHE hochzählen (v1 -> v2), dann laden die Handys die neuen Dateien.
const CACHE = "fewo-handy-v8";
const FILES = ["./", "./index.html", "./manifest.webmanifest", "./icon-192.png", "./icon-512.png"];

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES.map((f) => new Request(f, { cache: "reload" })))).then(() => self.skipWaiting()));
});

self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim())
  );
});

// Seite selbst: zuerst aus dem Netz (am Zwischenspeicher vorbei), nach 3 Sekunden oder ohne Netz die gespeicherte Fassung.
async function seite() {
  const c = await caches.open(CACHE);
  const netz = fetch("./index.html", { cache: "no-cache" }).then(async (r) => {
    if (!r.ok) throw new Error("HTTP " + r.status);
    await c.put("./index.html", r.clone());
    return r;
  });
  const alt = await c.match("./index.html");
  if (!alt) return netz;
  return Promise.race([netz.catch(() => alt), new Promise((ok) => setTimeout(() => ok(alt.clone()), 3000))]);
}

self.addEventListener("fetch", (e) => {
  if (e.request.method !== "GET") return;
  if (e.request.mode === "navigate") { e.respondWith(seite()); return; }
  e.respondWith(
    caches.match(e.request).then((hit) => hit || fetch(e.request).catch(() => caches.match("./index.html")))
  );
});
