const CACHE = 'novi-v2-shell-vlittle-world-8';
const RUNTIME_CACHE = 'novi-v2-runtime-v1';
const isRuntime = url => url.hostname === 'cdn.jsdelivr.net' || url.hostname === 'cdnjs.cloudflare.com';
const SHELL = [
  './',
  './index.html',
  './little-world.js',
  './world-music.js',
  './reaction-voice.js',
  './vendor/zxing/index.min.js',
  './mileage.mjs',
  './planner.js',
  './assets/audio/dance.ogg',
  './assets/audio/relax.ogg',
  './assets/fonts/nunito-latin.woff2',
  './styles.css?v=little-world-8',
  './app.js?v=little-world-8',
  './ai-worker.js?v=little-world-8',
  './ai-cpu.js',
  './novi-glb-viewer.js?v=little-world-8',
  './assets/models/Novi_Walk_Run.glb',
  './novi-mascot-rig.js?v=little-world-8',
  './novi-outfit-details.js',
  './vendor/three/build/three.module.js',
  './vendor/qrcodejs/qrcode.min.js',
  './vendor/three/examples/jsm/loaders/GLTFLoader.js',
  './vendor/three/examples/jsm/utils/BufferGeometryUtils.js',
  './manifest.webmanifest',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './assets/mascot/idle.webp?v=0.1.5',
  './assets/mascot/wave.webp?v=0.1.5',
  './assets/mascot/walk.webp?v=0.1.5',
  './assets/mascot/run.webp?v=0.1.5',
  './assets/mascot/work.webp?v=0.1.5',
  './assets/mascot/relax.webp?v=0.1.5',
  './assets/mascot/sleep.webp?v=0.1.5',
  './assets/mascot/dance.webp?v=0.1.5',
  './assets/mascot/angry.webp?v=0.1.5',
];
self.addEventListener('install', event => event.waitUntil(
  caches.open(CACHE).then(async cache => { const optional = SHELL.filter(p=>p.includes('/assets/models/')); await cache.addAll(SHELL.filter(p=>!optional.includes(p))); await Promise.allSettled(optional.map(p=>cache.add(p))); }).then(() => self.skipWaiting())
));
self.addEventListener('activate', event => event.waitUntil((async () => {
  const runtime = await caches.open(RUNTIME_CACHE);
  for (const key of await caches.keys()) {
    if (!key.startsWith('novi-v2-shell-') || key === CACHE) continue;
    const old = await caches.open(key);
    for (const request of await old.keys()) {
      if (!isRuntime(new URL(request.url))) continue;
      const response = await old.match(request);
      if (response?.ok && !await runtime.match(request)) await runtime.put(request,response);
    }
    await caches.delete(key);
  }
  await self.clients.claim();
})()));
self.addEventListener('fetch', event => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin === location.origin && url.pathname.includes('/assets/voice/')) return;
  if (url.origin === location.origin) {
    event.respondWith(caches.match(req).then(hit => hit || fetch(req).then(res => {
      if (res.ok) {
        const copy = res.clone();
        caches.open(CACHE).then(cache => cache.put(req, copy));
      }
      return res;
    }).catch(async () => req.mode === 'navigate' ? (await caches.match('./index.html') || new Response('Offline', {status:503})) : new Response('Resource unavailable offline', {status:503,headers:{'Content-Type':'text/plain'}}))));
    return;
  }
  if (isRuntime(url)) {
    event.respondWith(caches.open(RUNTIME_CACHE).then(async cache => {
      const hit = await cache.match(req);
      if (hit) return hit;
      try { const res = await fetch(req);
      if (res.ok) await cache.put(req, res.clone());
      return res; } catch (_) { return new Response('Dependency unavailable offline',{status:503,headers:{'Content-Type':'text/plain'}}); }
    }));
  }
});
