// Netz zuerst, damit neue Versionen sofort ankommen. Ohne Netz kommt alles aus dem Speicher.
const CACHE = 'dartulator-v7';
const FILES = [
  './', 'css/style.css', 'fonts/archivo.woff2', 'manifest.webmanifest', 'icons/icon.svg', 'icons/icon-192.png',
  'js/app.js', 'js/avatar.js', 'js/board.js', 'js/darts.js', 'js/explain.js', 'js/geometry.js', 'js/highscore.js', 'js/levels.js',
  'js/online.js', 'js/scores.js', 'js/server.js', 'js/session.js', 'js/store.js', 'js/ui.js', 'js/wire.js', 'js/screens/highscore.js', 'js/screens/home.js',
  'js/screens/intro.js', 'js/screens/lookup.js', 'js/screens/play.js', 'js/screens/profile.js', 'js/screens/progress.js', 'js/screens/result.js',
];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith('dartulator-') && k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (e) => {
  const { request } = e;
  if (request.method !== 'GET' || new URL(request.url).origin !== location.origin) return;
  e.respondWith(load(request));
});

async function load(request) {
  const cache = await caches.open(CACHE);
  const cached = await cache.match(request, { ignoreSearch: true });
  // Bei schlechtem Empfang nicht ewig warten.
  const abort = new AbortController();
  const timer = cached && setTimeout(() => abort.abort(), 2500);
  try {
    const fresh = await fetch(request, { cache: 'no-cache', signal: abort.signal });
    if (fresh.ok) await cache.put(request, fresh.clone());
    return fresh;
  } catch (err) {
    if (cached) return cached;
    throw err;
  } finally {
    clearTimeout(timer);
  }
}
