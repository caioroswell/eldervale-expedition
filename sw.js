// ============================================================================
// Eldervale Expedition — Offline-Ready Service Worker (Network-First + Cache)
// Online: fetches fresh updates & refreshes cache.
// Offline: serves the full game straight from local cache (zero Wi-Fi needed).
// ============================================================================
const CACHE_NAME = 'eldervale-cache-v14';

const PRECACHE_ASSETS = [
  './',
  './index.html',
  './styles.css',
  './manifest.json',
  './icon.svg',
  './assets/camp-clearing-bg.jpg',
  './assets/camp-monolith.png',
  './assets/camp-artificer.png',
  './assets/camp-apothecary.png',
  './assets/camp-kitchen.png',
  './assets/camp-garden.png',
  './assets/camp-contracts.png',
  './src/balance.js',
  './src/data.js',
  './src/icons.js',
  './src/state.js',
  './src/generator.js',
  './src/puzzles.js',
  './src/combat.js',
  './src/dungeon.js',
  './src/audio.js',
  './src/ui.js',
  './src/main.js',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then((cache) => cache.addAll(PRECACHE_ASSETS.map((u) => new Request(u, { cache: 'no-cache' }))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;
  const url = new URL(event.request.url);
  if (url.origin !== self.location.origin) return;

  event.respondWith(
    fetch(event.request, { cache: 'no-cache' })
      .then((response) => {
        if (response && response.ok) {
          const clone = response.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(event.request, clone));
        }
        return response;
      })
      .catch(() =>
        caches.match(event.request).then((cached) => cached || caches.match('./index.html'))
      )
  );
});
