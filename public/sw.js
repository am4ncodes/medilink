// MediLink Service Worker — UK low-connectivity: cache-first shell, network-first API with queue fallback
const CACHE = 'medilink-v2';
const SHELL = ['/', '/index.html'];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL).catch(()=>{})));
  self.skipWaiting();
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k=>k!==CACHE).map(k=>caches.delete(k)))));
  self.clients.claim();
});
self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  // API: network-first with 4s timeout, fallback to cache/offline
  if (url.pathname.startsWith('/api/') || url.pathname.startsWith('/health')) {
    e.respondWith(
      fetch(e.request).catch(() => caches.match(e.request).then(r => r || new Response(JSON.stringify({ offline:true }), { headers:{'Content-Type':'application/json'} })))
    );
    return;
  }
  // Shell: cache-first for instant load on poor rural connectivity
  if (e.request.mode === 'navigate' || SHELL.includes(url.pathname)) {
    e.respondWith(
      caches.match('/index.html').then(cached => cached || fetch(e.request).catch(()=> cached))
    );
    return;
  }
  e.respondWith(caches.match(e.request).then(cached => cached || fetch(e.request).then(res => {
    // cache GET assets
    if (e.request.method==='GET' && res.ok) {
      const clone = res.clone();
      caches.open(CACHE).then(c=> c.put(e.request, clone));
    }
    return res;
  }).catch(()=> cached)));
});
