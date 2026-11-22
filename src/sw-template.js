/* Noor Line Offline PWA Service Worker (auto-stamped at Vite build time) */
const APP_CACHE = '__APP_CACHE__';
const FONT_CACHE = 'noor-line-fonts-v1';
const API_CACHE = 'noor-line-api-v1';
const PRECACHE_URLS = __PRECACHE_URLS__;

const GOOGLE_FONT_STYLESHEET =
  'https://fonts.googleapis.com/css2?family=Amiri+Quran&family=Noto+Naskh+Arabic:wght@400;700&family=Scheherazade+New:wght@400;700&display=swap';

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(APP_CACHE)
      .then((cache) => cache.addAll(PRECACHE_URLS))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  const keep = new Set([APP_CACHE, FONT_CACHE, API_CACHE]);
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((k) => k.startsWith('noor-line-') && !keep.has(k))
            .map((k) => caches.delete(k))
        )
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'WARM_FONTS') {
    event.waitUntil(warmGoogleFonts());
  }
});

async function warmGoogleFonts() {
  try {
    const cache = await caches.open(FONT_CACHE);
    const res = await fetch(GOOGLE_FONT_STYLESHEET, { mode: 'cors' });
    if (!res.ok) return;
    const cssText = await res.clone().text();
    await cache.put(GOOGLE_FONT_STYLESHEET, res);

    // Pre-cache all referenced woff2 font files so Arabic fonts work 100% offline
    const urls = Array.from(cssText.matchAll(/url\((https:\/\/fonts\.gstatic\.com[^)]+)\)/g)).map(
      (m) => m[1]
    );
    const uniqueUrls = Array.from(new Set(urls));
    await Promise.allSettled(
      uniqueUrls.map(async (u) => {
        const existing = await cache.match(u);
        if (existing) return;
        const fontRes = await fetch(u, { mode: 'cors' });
        if (fontRes.ok) {
          await cache.put(u, fontRes);
        }
      })
    );
  } catch {
    // Ignore offline font warming failures
  }
}

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);

  // 1. Google Fonts CSS & font files -> CacheFirst (long-lived offline Arabic fonts)
  if (
    url.hostname === 'fonts.googleapis.com' ||
    url.hostname === 'fonts.gstatic.com'
  ) {
    event.respondWith(
      caches.open(FONT_CACHE).then(async (cache) => {
        const cached = await cache.match(request);
        if (cached) return cached;
        try {
          const networkRes = await fetch(request);
          if (networkRes.ok || networkRes.type === 'opaque') {
            cache.put(request, networkRes.clone());
          }
          return networkRes;
        } catch {
          return cached || Response.error();
        }
      })
    );
    return;
  }

  // 2. Quran.com API -> NetworkFirst with Cache fallback (IndexedDB is primary)
  if (url.hostname === 'api.quran.com') {
    event.respondWith(
      caches.open(API_CACHE).then(async (cache) => {
        try {
          const networkRes = await fetch(request);
          if (networkRes.ok) {
            cache.put(request, networkRes.clone());
          }
          return networkRes;
        } catch {
          const cached = await cache.match(request);
          if (cached) return cached;
          return new Response(JSON.stringify({ error: 'offline' }), {
            status: 503,
            headers: { 'Content-Type': 'application/json' },
          });
        }
      })
    );
    return;
  }

  // 3. Same-origin navigations & manifest.json -> NetworkFirst with instant offline fallback
  if (
    url.origin === self.location.origin &&
    (request.mode === 'navigate' || url.pathname.endsWith('/manifest.json'))
  ) {
    event.respondWith(
      fetch(request)
        .then((networkRes) => {
          if (networkRes.ok) {
            const copy = networkRes.clone();
            const key = url.pathname;
            caches.open(APP_CACHE).then((c) => {
              c.put(key, copy.clone());
              if (request.mode === 'navigate' && (key === '/' || key === '/index.html')) {
                c.put('/index.html', copy);
              }
            });
          }
          return networkRes;
        })
        .catch(async () => {
          const cache = await caches.open(APP_CACHE);
          const exact = await cache.match(url.pathname);
          if (exact) return exact;
          if (url.pathname.endsWith('/manifest.json')) {
            return (await cache.match('/manifest.json')) || Response.error();
          }
          return (await cache.match('/index.html')) || (await cache.match('/'));
        })
    );
    return;
  }

  // 4. Same-origin static assets (JS, CSS, icons, manifest) -> CacheFirst with network fill
  if (url.origin === self.location.origin) {
    event.respondWith(
      caches.open(APP_CACHE).then(async (cache) => {
        const cached = await cache.match(request);
        if (cached) return cached;
        try {
          const networkRes = await fetch(request);
          if (networkRes.ok) {
            cache.put(request, networkRes.clone());
          }
          return networkRes;
        } catch {
          return cached || Response.error();
        }
      })
    );
  }
});
