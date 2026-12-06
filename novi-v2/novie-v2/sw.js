const CACHE = 'novi-v2-shell-v0.1.7-rc16';
const SHELL = [
  './',
  './index.html',
  './assets/fonts/nunito-latin.woff2',
  './styles.css?v=0.1.7-rc16',
  './app.js?v=0.1.7-rc16',
  './ai-worker.js',
  './novi-glb-viewer.js?v=0.1.7-rc16',
  './NoviAnimationController.js',
  './novi-animation-manifest.json',
  './assets/models/Novi_Motion_Refit.glb',
  './novi-mascot-rig.js?v=0.1.7-rc16',
  './novi-outfit-details.js',
  './vendor/three/build/three.module.js',
  './vendor/jsqr/jsQR.js',
  './vendor/qrcodejs/qrcode.min.js',
  './vendor/three/examples/jsm/loaders/GLTFLoader.js',
  './vendor/three/examples/jsm/utils/BufferGeometryUtils.js',
  ...['morning','afternoon','evening','night'].map(scene => `./assets/rooms/${scene}.webp`),
  './manifest.webmanifest',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './assets/mascot/idle.webp?v=0.1.5',
  './assets/mascot/wave.webp?v=0.1.5',
  './assets/mascot/wave-02.webp?v=0.1.5',
  './assets/mascot/wave-03.webp?v=0.1.5',
  './assets/mascot/wave-04.webp?v=0.1.5',
  './assets/mascot/walk.webp?v=0.1.5',
  './assets/mascot/run.webp?v=0.1.5',
  './assets/mascot/work.webp?v=0.1.5',
  './assets/mascot/relax.webp?v=0.1.5',
  './assets/mascot/relax-room.webp?v=0.1.5',
  './assets/mascot/sleep.webp?v=0.1.5',
  './assets/mascot/dance.webp?v=0.1.5',
  './assets/mascot/angry.webp?v=0.1.5',
  ...Array.from({length:8}, (_,i)=>`./assets/mascot/turntable/view-${String(i).padStart(2,'0')}.webp?v=0.1.5`)
];
self.addEventListener('install', event => event.waitUntil(
  caches.open(CACHE).then(async cache => { const optional = SHELL.filter(p=>p.includes('/assets/models/')); await cache.addAll(SHELL.filter(p=>!optional.includes(p))); await Promise.allSettled(optional.map(p=>cache.add(p))); }).then(() => self.skipWaiting())
));
self.addEventListener('activate', event => event.waitUntil(
  caches.keys().then(keys => Promise.all(
    keys.filter(key => key.startsWith('novi-v2-shell-') && key !== CACHE).map(key => caches.delete(key))
  )).then(() => self.clients.claim())
));
self.addEventListener('fetch', event => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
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
  if (url.hostname === 'cdn.jsdelivr.net' || url.hostname === 'cdnjs.cloudflare.com') {
    event.respondWith(caches.open(CACHE).then(async cache => {
      const hit = await cache.match(req);
      if (hit) return hit;
      try { const res = await fetch(req);
      if (res.ok) await cache.put(req, res.clone());
      return res; } catch (_) { return new Response('Dependency unavailable offline',{status:503,headers:{'Content-Type':'text/plain'}}); }
    }));
  }
});
