// Only public, versioned application files go in Cache Storage. List data and
// requests to Firebase Auth and Firestore never pass through this cache.
const cacheName = 'marcbook-compra-shell-v19';
const scope = self.registration.scope;
const files = ['./', 'compra.css?v=22', 'app.js?v=23', 'firebase.js', 'activity.js?v=20', 'shopping.js?v=23',
  'stock-review.js?v=23', 'availability.js?v=21', 'product-view.js?v=23', 'trip.js?v=22', 'catalog.js', 'catalog.js?v=11', 'price-views.js?v=21', 'prices.js?v=20', 'product-picker.js?v=14', 'recommendations.js?v=23', 'manifest.webmanifest',
  'recipe-views.js?v=21', 'recipes.css?v=21', 'recipes.js?v=21', 'recipe-store.js?v=23', 'shopping-refs.js?v=16',
  'cistell.webp', 'cistell-192.png', 'cistell-512.png', '../../assets/logo-mb.webp'];
const sdk = 'https://www.gstatic.com/firebasejs/12.13.0/';
const assets = new Set([...files.map(file => new URL(file, scope).href),
  ...['app', 'auth', 'firestore'].map(name => sdk + 'firebase-' + name + '.js')]);

self.addEventListener('install', event => event.waitUntil((async () => {
  const cache = await caches.open(cacheName);
  await cache.addAll([...assets].map(url => new Request(url, {cache:'reload', mode:'cors'})));
  await self.skipWaiting();
})()));
self.addEventListener('activate', event => event.waitUntil((async () => {
  for (const name of await caches.keys()) {
    if (name.startsWith('marcbook-compra-shell-') && name !== cacheName) await caches.delete(name);
  }
  await self.clients.claim();
})()));
self.addEventListener('fetch', event => {
  const {request} = event;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  const entry = request.mode === 'navigate' && [scope, scope + 'index.html'].includes(url.origin + url.pathname);
  if (!entry && !assets.has(url.href)) return;
  event.respondWith((async () => {
    const cache = await caches.open(cacheName);
    if (entry) {
      try {
        const signal = typeof AbortSignal.timeout === 'function' ? AbortSignal.timeout(4500) : undefined;
        const response = await fetch(request, {signal});
        if (response.ok) return response;
      } catch {}
      return await cache.match(scope) ?? Response.error();
    }
    return await cache.match(request.url) ?? fetch(request);
  })());
});
