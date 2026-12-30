// Mode offline: semua berkas aplikasi disimpan saat dipasang, lalu dilayani dari penyimpanan.
// Dua nilai di bawah diisi oleh `npm run build:sw`; jangan diubah manual.
const VERSION = "a49e67d60965";
const ASSETS = [
  "./",
  "app.js",
  "cities.js",
  "compass.js",
  "declination.js",
  "icons/apple-touch-icon.png",
  "icons/icon-192.png",
  "icons/icon-512.png",
  "icons/maskable-192.png",
  "icons/maskable-512.png",
  "location.js",
  "manifest.webmanifest",
  "prayer.js",
  "qibla.js",
  "quran-meta.js",
  "quran.js",
  "schedule.js",
  "update.js",
];

const PREFIX = "kiblat-salat-"; // origin github.io dipakai bersama, jadi hanya hapus cache sendiri
const CACHE = PREFIX + VERSION;

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE).then((cache) => cache.addAll(ASSETS.map((path) => new Request(path, { cache: "reload" })))),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith(PREFIX) && k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

// Versi baru menunggu sampai pengguna menekan "Muat ulang".
self.addEventListener("message", (event) => {
  if (event.data === "activate") self.skipWaiting();
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET" || !request.url.startsWith(self.registration.scope)) return;
  event.respondWith(
    caches.open(CACHE).then(async (cache) => {
      const hit = await cache.match(request.mode === "navigate" ? "./" : request, { ignoreSearch: true });
      return hit ?? fetch(request);
    }),
  );
});
