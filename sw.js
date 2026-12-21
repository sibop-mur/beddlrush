// BeddlRush Offline-Modus: Spieldateien zwischenspeichern, Rangliste immer live laden.
const CACHE = 'beddlrush-v12';
const FILES = ['./', 'index.html', 'config.js', 'manifest.webmanifest', 'produkte.js', 'icon-192.png', 'icon-512.png', 'apple-touch-icon.png'];
self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin) return; // Rangliste & Schriften direkt aus dem Netz
  // Netz zuerst (damit Updates sofort ankommen), sonst aus dem Zwischenspeicher
  e.respondWith(
    fetch(e.request).then(r => { const copy = r.clone(); caches.open(CACHE).then(c => c.put(e.request, copy)); return r; })
      .catch(() => caches.match(e.request).then(r => r || caches.match('index.html')))
  );
});
