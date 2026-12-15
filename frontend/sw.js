// В кеше только автономный пример. Никогда не сохраняем ответы API.
const name = 'pgo-portable-VERSION';
self.addEventListener('install', (event) =>
  event.waitUntil(
    (async () => {
      const cache = await caches.open(name);
      await cache.add(new Request('./PGO.html', { cache: 'reload' }));
      await self.skipWaiting();
    })(),
  ),
);
self.addEventListener('activate', (event) =>
  event.waitUntil(
    (async () => {
      for (const key of await caches.keys())
        if (key.startsWith('pgo-portable-') && key !== name) await caches.delete(key);
      await self.clients.claim();
    })(),
  ),
);
self.addEventListener('fetch', (event) => {
  const url = new URL(event.request.url);
  if (
    event.request.mode !== 'navigate' ||
    url.origin !== location.origin ||
    !['/', '/PGO.html'].includes(url.pathname)
  )
    return;
  event.respondWith(
    fetch(event.request).catch(async () => (await caches.open(name)).match('./PGO.html')),
  );
});
