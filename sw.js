const CACHE_NAME = 'semester-notes-v10';
const APP_SHELL = [
  './',
  './index.html',
  './subjects.html',
  './coursetype.html',
  './pdfs.html',
  './viewer.html',
  './upload.html',
  './report.html',
  './style.css',
  './scripts/subjects.js',
  './scripts/theme.js',
  './scripts/bookmarks.js',
  './manifest.json',
  './images/icon.svg'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(APP_SHELL)).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
    ).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;

  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  // Skip caching raw PDFs so mobile storage stays light
  if (/\.pdf$/i.test(url.pathname)) return;

  const isDynamic =
    req.mode === 'navigate' ||
    /\.(?:html|js|css)$/i.test(url.pathname) ||
    /\/data\/.+\.json$/i.test(url.pathname);

  if (isDynamic) {
    event.respondWith(
      fetch(req)
        .then((res) => {
          if (res && res.ok) {
            const copy = res.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(req, copy));
          }
          return res;
        })
        .catch(() => caches.match(req))
    );
    return;
  }

  event.respondWith(
    caches.match(req).then((cached) => {
      if (cached) return cached;
      return fetch(req).then((res) => {
        if (res && res.ok) {
          const copy = res.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(req, copy));
        }
        return res;
      });
    })
  );
});
