const CACHE = 'novi-v2-shell-v0.1.0';
const SHELL = ['./','./index.html','./styles.css','./app.js','./ai-worker.js','./mascot3d.js','./manifest.webmanifest','./icons/icon-192.png','./icons/icon-512.png','./assets/mascot-idle.webp'];
self.addEventListener('install', event => event.waitUntil(caches.open(CACHE).then(cache => cache.addAll(SHELL)).then(()=>self.skipWaiting())));
self.addEventListener('activate', event => event.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith('novi-v2-shell-')&&k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim())));
self.addEventListener('fetch', event => {
  const req=event.request; if(req.method!=='GET') return;
  const url=new URL(req.url);
  if(url.origin===location.origin){
    event.respondWith(caches.match(req).then(hit=>hit||fetch(req).then(res=>{if(res.ok){const copy=res.clone();caches.open(CACHE).then(c=>c.put(req,copy));}return res;}).catch(()=>caches.match('./index.html'))));
    return;
  }
  // Cache small third-party script modules after the user requests them. Large model weights
  // are cached by WebLLM's cache backend, not duplicated in the app-shell cache.
  if(url.hostname.endsWith('jsdelivr.net')||url.hostname.endsWith('cdnjs.cloudflare.com')){
    event.respondWith(caches.open(CACHE).then(async cache=>{const hit=await cache.match(req);if(hit)return hit;const res=await fetch(req);if(res.ok)cache.put(req,res.clone());return res;}));
  }
});
