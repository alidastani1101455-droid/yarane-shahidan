
const CACHE_NAME = 'hamrah-danaa-v2';
const ASSETS = [
  '/', '/index.html', '/assets/style.css', '/assets/app.js',
  '/game/hamrah_danaa.html', '/manifest.json'
];
self.addEventListener('install', e => e.waitUntil(caches.open(CACHE_NAME).then(c => c.addAll(ASSETS))));
self.addEventListener('fetch', e => e.respondWith(caches.match(e.request).then(r => r || fetch(e.request))));
