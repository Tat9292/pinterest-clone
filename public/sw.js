// Bower service worker: app shell offline, hashed assets and pin images cached.
const SHELL = 'bower-shell-v1';
const ASSETS = 'bower-assets-v1';
const IMAGES = 'bower-images-v1';
const LIMITS = { [ASSETS]: 60, [IMAGES]: 250 };

self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    const res = await fetch('/', { cache: 'reload' });
    const html = await res.clone().text();
    await (await caches.open(SHELL)).put('/', res);
    const files = [...html.matchAll(/(?:src|href)="(\/(?:assets|icons)\/[^"]+)"/g)].map((m) => m[1]);
    await (await caches.open(ASSETS)).addAll([...new Set([...files, '/manifest.webmanifest'])]);
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const keep = [SHELL, ASSETS, IMAGES];
    for (const name of await caches.keys()) if (!keep.includes(name)) await caches.delete(name);
    await self.clients.claim();
  })());
});

async function trim(name) {
  const cache = await caches.open(name);
  const keys = await cache.keys();
  for (const key of keys.slice(0, Math.max(0, keys.length - LIMITS[name]))) await cache.delete(key);
}

async function cacheFirst(event, name) {
  const cache = await caches.open(name);
  const hit = await cache.match(event.request);
  if (hit) return hit;
  const res = await fetch(event.request);
  if (res.status === 200 && res.type !== 'opaque') {
    event.waitUntil(cache.put(event.request, res.clone()).then(() => trim(name)));
  }
  return res;
}

async function page(event) {
  const cache = await caches.open(SHELL);
  try {
    const res = await fetch(event.request);
    if (res.ok && (res.headers.get('content-type') || '').includes('text/html')) {
      event.waitUntil(cache.put('/', res.clone()));
    }
    return res;
  } catch (error) {
    const shell = await cache.match('/');
    if (shell) return shell;
    throw error;
  }
}

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (request.mode === 'navigate' && url.origin === location.origin) event.respondWith(page(event));
  else if (url.origin === location.origin && /^\/(assets|icons)\//.test(url.pathname)) event.respondWith(cacheFirst(event, ASSETS));
  else if (request.destination === 'image' && url.pathname.startsWith('/storage/v1/object/public/')) event.respondWith(cacheFirst(event, IMAGES));
});
