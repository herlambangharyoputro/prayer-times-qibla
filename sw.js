// Mode offline: semua berkas aplikasi disimpan saat dipasang, lalu dilayani dari penyimpanan.
// Versi dan daftar berkas di bawah diisi oleh `npm run build:sw`; jangan diubah manual.
const VERSION = "dbbf26ebe59b";
const ASSETS = [
  "./",
  "app.js",
  "bookmark.js",
  "cities.js",
  "compass.js",
  "declination.js",
  "favicon.ico",
  "icons/apple-touch-icon.png",
  "icons/icon-192.png",
  "icons/icon-512.png",
  "icons/maskable-192.png",
  "icons/maskable-512.png",
  "location.js",
  "manifest.webmanifest",
  "map.js",
  "prayer.js",
  "qibla.js",
  "quran-meta.js",
  "quran-view.js",
  "quran.js",
  "schedule.js",
  "tajwid.js",
  "time.js",
  "update.js",
];

// Data Quran jarang berubah, jadi disimpan terpisah agar tidak diunduh ulang tiap ada versi baru.
const DATA_VERSION = "a1c57f7dff4a";
const DATA_ASSETS = [
  "quran/amiri-quran.woff2",
  "quran/digitalkhatt-indopak.woff2",
  "quran/indonesia.json",
  "quran/indonesian_affairs.csv",
  "quran/indopak.json",
  "quran/latin.json",
  "quran/quran-uthmani.txt",
  "quran/scheherazade-new.woff2",
  "quran/tajwid.json",
];

const PREFIX = "kiblat-salat-"; // origin github.io dipakai bersama, jadi hanya hapus cache sendiri
const CACHE = PREFIX + VERSION;
const DATA_CACHE = PREFIX + "data-" + DATA_VERSION;
const fresh = (path) => new Request(path, { cache: "reload" });

async function install() {
  await (await caches.open(CACHE)).addAll(ASSETS.map(fresh));
  const data = await caches.open(DATA_CACHE);
  for (const path of DATA_ASSETS) if (!(await data.match(path))) await data.add(fresh(path));
}

self.addEventListener("install", (event) => {
  event.waitUntil(install());
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith(PREFIX) && k !== CACHE && k !== DATA_CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

// Versi baru menunggu sampai pengguna menekan "Muat ulang".
self.addEventListener("message", (event) => {
  if (event.data === "activate") self.skipWaiting();
});

async function respond(request) {
  const key = request.mode === "navigate" ? "./" : request;
  for (const name of [CACHE, DATA_CACHE]) {
    const hit = await (await caches.open(name)).match(key, { ignoreSearch: true });
    if (hit) return hit;
  }
  return fetch(request);
}

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET" || !request.url.startsWith(self.registration.scope)) return;
  event.respondWith(respond(request));
});
