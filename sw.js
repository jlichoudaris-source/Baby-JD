/* Offline service worker for Baby's First Year.
   To push an update to everyone's phone: change VERSION, then upload this file again. */
const VERSION = "v3";
const CACHE = "baby-year-" + VERSION;

// CORE must all exist or the install fails (and the app stops working offline).
const CORE = [
  "./",
  "./index.html",
  "./manifest.webmanifest"
];
// Cached if present. Both folder layouts are listed so a missing file never breaks the install.
const OPTIONAL = [
  "./lib/fonts.css", "./fonts.css",
  "./icons/icon-192.png", "./icons/icon-512.png", "./icons/apple-touch-icon.png",
  "./lib/icons/icon-192.png", "./lib/icons/icon-512.png", "./lib/icons/apple-touch-icon.png",
  "./lib/Nunito-VariableFont_wght.ttf", "./lib/Baloo2-VariableFont_wght.ttf"
];

self.addEventListener("install", (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    await cache.addAll(CORE);
    // Optional files: cache each one that exists.
    await Promise.all(OPTIONAL.map((u) => cache.add(u).catch(() => {})));
    self.skipWaiting();
  })());
});

self.addEventListener("activate", (event) => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter((k) => k.startsWith("baby-year-") && k !== CACHE).map((k) => caches.delete(k)));
    await self.clients.claim();
  })());
});

const isLibrary = (url) =>
  url.pathname.includes("/lib/") ||
  url.pathname.includes("/icons/") ||
  url.hostname === "fonts.googleapis.com" ||
  url.hostname === "fonts.gstatic.com";

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);

  // Pages: network first, so updates show up; fall back to the saved copy offline.
  if (req.mode === "navigate" || (url.origin === location.origin && url.pathname.endsWith(".html"))) {
    event.respondWith((async () => {
      const cache = await caches.open(CACHE);
      try {
        const fresh = await fetch(req);
        if (fresh.ok) cache.put(req, fresh.clone());
        return fresh;
      } catch (e) {
        return (await cache.match(req, { ignoreSearch: true })) || (await cache.match("./index.html")) || Response.error();
      }
    })());
    return;
  }

  // Libraries, fonts and icons: cache first, fetch and save if missing.
  if (isLibrary(url) || url.origin === location.origin) {
    event.respondWith((async () => {
      const cache = await caches.open(CACHE);
      const hit = await cache.match(req);
      if (hit) return hit;
      try {
        const res = await fetch(req);
        if (res.ok || res.type === "opaque") cache.put(req, res.clone());
        return res;
      } catch (e) {
        return Response.error();
      }
    })());
  }
});
