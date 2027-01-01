// L'app s'ouvre aussi hors ligne. Réseau d'abord pour recevoir les mises à jour, copie locale sinon.
const CACHE = 'geoexif-1';
const SHELL = ['./', 'app.js', 'theme.js', 'style.css', 'manifest.webmanifest', 'icone-ciel-180.png', 'raccourci.png', 'fr.json'];
self.addEventListener('install', e => e.waitUntil(caches.open(CACHE).then(c => c.addAll([...SHELL, 'exiftool.bin', 'exiftool-13.69.bin'])).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(n => n.startsWith('geoexif-') && n !== CACHE).map(n => caches.delete(n)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin) return;
  e.respondWith((async () => {
    const cache = await caches.open(CACHE), saved = await cache.match(e.request, { ignoreSearch: true });
    if (saved && url.pathname.endsWith('.bin')) return saved;
    try {
      const fresh = await fetch(e.request, { cache: 'no-cache', ...(saved ? { signal: AbortSignal.timeout(4000) } : {}) });
      if (fresh.ok) await cache.put(e.request, fresh.clone());
      return fresh.ok || !saved ? fresh : saved;
    } catch (err) { if (saved) return saved; throw err; }
  })());
});
