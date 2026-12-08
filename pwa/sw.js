/*
 * ZenMark service worker. vite.config.ts fills in the list of built files
 * to precache and a version hash of that list.
 *
 * - App pages (/app, /signin, /share): network first, cached shell offline.
 * - Public site pages: network only.
 * - /assets/*: content-hashed, so cache first.
 * - /api/*: never cached here. The app keeps its own encrypted copy of the
 *   vault (lib/offline-cache.ts), so nothing readable is ever stored.
 */
const VERSION = '__VERSION__';
const CACHE = `zenmark-${VERSION}`;
const PRECACHE = __PRECACHE__;

self.addEventListener('install', event => {
  event.waitUntil(caches.open(CACHE).then(cache => cache.addAll(['/app', ...PRECACHE])));
  self.skipWaiting();
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k.startsWith('zenmark-') && k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', event => {
  const { request } = event;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin || url.pathname.startsWith('/api/')) return;

  if (request.mode === 'navigate') {
    if (!/^\/(app|signin|share)(\/|$)/.test(url.pathname)) return;
    event.respondWith(
      fetch(request)
        .then(res => {
          if (res.ok && url.pathname === '/app') {
            const copy = res.clone();
            caches.open(CACHE).then(c => c.put('/app', copy));
          }
          return res;
        })
        .catch(() => caches.match('/app'))
    );
    return;
  }

  event.respondWith(
    caches.match(request).then(hit => hit || fetch(request).then(res => {
      if (res.ok && url.pathname.startsWith('/assets/')) {
        const copy = res.clone();
        caches.open(CACHE).then(c => c.put(request, copy));
      }
      return res;
    }))
  );
});
