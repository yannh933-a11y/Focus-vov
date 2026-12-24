'use strict';

// Abre o app a partir do cache (rápido e offline) e atualiza a cópia em segundo plano.
// Uma nova versão publicada aparece na abertura seguinte.
const CACHE = 'focus-v1';
const APP_FILES = [
  './',
  'manifest.webmanifest',
  'icons/icon-192.png',
  'icons/icon-512.png',
  'icons/icon-maskable.png',
];

self.addEventListener('install', (event) => {
  const requests = APP_FILES.map((file) => new Request(file, { cache: 'reload' }));
  event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(requests)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((names) => Promise.all(names.filter((name) => name.startsWith('focus-') && name !== CACHE).map((name) => caches.delete(name))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  const appUrls = APP_FILES.map((file) => new URL(file, self.registration.scope).href);
  const key = request.mode === 'navigate' ? appUrls[0] : url.origin + url.pathname;
  if (!appUrls.includes(key)) return;

  const update = fetch(key, { cache: 'no-cache' }).then(async (response) => {
    if (response.ok && !response.redirected) {
      const cache = await caches.open(CACHE);
      await cache.put(key, response.clone());
    }
    return response;
  });

  event.respondWith(caches.match(key).then((cached) => cached || update));
  event.waitUntil(update.catch(() => { /* sem internet: segue com a cópia salva */ }));
});
