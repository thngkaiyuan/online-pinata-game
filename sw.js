// ==========================================================================
// Piñata Party! — Offline-First PWA Service Worker
// Works on iPad/iPhone Home Screen PWAs & browsers even in Airplane Mode
// ==========================================================================

const CACHE_NAME = 'pinata-party-v4';
const FONT_CACHE = 'pinata-party-fonts-v1';

const PRECACHE_URLS = [
  './',
  './index.html',
  './styles.css?v=4',
  './manifest.webmanifest',
  './js/game.js?v=4',
  './js/audio.js?v=4',
  './js/motion.js?v=4',
  './js/physics.js?v=4',
  './js/pinatas.js?v=4',
  './js/storage.js?v=4',
  './assets/favicon.svg',
  './assets/icon-192.png',
  './assets/icon-512.png',
  './assets/apple-touch-icon.png',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then((cache) => cache.addAll(PRECACHE_URLS))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((k) => k !== CACHE_NAME && k !== FONT_CACHE)
            .map((k) => caches.delete(k))
        )
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);

  // 1. Cache Google Fonts (Stale-While-Revalidate) so typography stays crisp offline too
  if (url.hostname === 'fonts.googleapis.com' || url.hostname === 'fonts.gstatic.com') {
    event.respondWith(
      caches.open(FONT_CACHE).then(async (cache) => {
        const cached = await cache.match(request);
        const networkPromise = fetch(request)
          .then((resp) => {
            if (resp && (resp.ok || resp.type === 'opaque')) {
              cache.put(request, resp.clone());
            }
            return resp;
          })
          .catch(() => null);
        return cached || (await networkPromise) || new Response('', { status: 504 });
      })
    );
    return;
  }

  // 2. Same-origin app shell & game modules: Network-First with seamless offline Cache fallback
  if (url.origin === self.location.origin) {
    event.respondWith(
      fetch(request)
        .then((resp) => {
          if (resp && resp.ok) {
            const copy = resp.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(request, copy));
          }
          return resp;
        })
        .catch(async () => {
          const exact = await caches.match(request);
          if (exact) return exact;
          const loose = await caches.match(request, { ignoreSearch: true });
          if (loose) return loose;
          if (request.mode === 'navigate') {
            return caches.match('./index.html');
          }
          return new Response('Offline', { status: 503 });
        })
    );
  }
});
