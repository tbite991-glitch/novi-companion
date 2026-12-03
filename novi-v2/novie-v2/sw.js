const CACHE = 'novi-v2-shell-v0.1.2';
const SHELL = [
  './', './index.html', './styles.css?v=0.1.2', './app.js?v=0.1.2',
  './ai-worker.js', './mascot3d.js?v=0.1.2', './manifest.webmanifest',
  './icons/icon-192.png', './icons/icon-512.png', './assets/mascot-idle.webp',
  './assets/mascot-head.webp'
];
self.addEventListener('install', event => event.waitUntil(
  caches.open(CACHE).then(cache => cache.addAll(SHELL)).then(() => self.skipWaiting())
));
self.addEventListener('activate', event => event.waitUntil((async () => {
  // Preserve previously cached WebLLM JavaScript modules while replacing the old UI shell.
  const current = await caches.open(CACHE);
  const keys = await caches.keys();
  for (const key of keys.filter(name => name.startsWith('novi-v2-shell-') && name !== CACHE)) {
    const oldCache = await caches.open(key);
    for (const request of await oldCache.keys()) {
      const url = new URL(request.url);
      if (url.hostname.endsWith('jsdelivr.net') || url.hostname.endsWith('cdnjs.cloudflare.com')) {
        const response = await oldCache.match(request);
        if (response) await current.put(request, response);
      }
    }
    await caches.delete(key);
  }
  await self.clients.claim();
})()));
self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.origin === location.origin) {
    event.respondWith(caches.match(request).then(async hit => {
      if (hit) return hit;
      try {
        const response = await fetch(request);
        if (response.ok) caches.open(CACHE).then(cache => cache.put(request, response.clone()));
        return response;
      } catch (error) {
        const fallback = await caches.match('./index.html');
        if (fallback) return fallback;
        throw error;
      }
    }));
    return;
  }
  // Keep the WebLLM JavaScript module available for offline model reload after first setup.
  if (url.hostname.endsWith('jsdelivr.net') || url.hostname.endsWith('cdnjs.cloudflare.com')) {
    event.respondWith(caches.open(CACHE).then(async cache => {
      const hit = await cache.match(request);
      if (hit) return hit;
      const response = await fetch(request);
      if (response.ok) await cache.put(request, response.clone());
      return response;
    }));
  }
});
