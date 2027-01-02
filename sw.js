// Service Worker de Salou Vice: precachea la app completa para jugar sin conexion y cachea teselas aereas con limite.
const VERSION = 'b80e4002b231';
const APP_CACHE = 'salou-vice-app-' + VERSION;
const TILE_CACHE = 'salou-vice-tiles-v1';
const MAX_TILES = 160;
const APP_ASSETS = [
  './',
  './manifest.webmanifest',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/icon-512-maskable.png',
  './icons/apple-touch-icon.png',
];

self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(APP_CACHE)
      .then(cache => cache.addAll(APP_ASSETS))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(
        keys
          .filter(k => k.startsWith('salou-vice-app-') && k !== APP_CACHE)
          .map(k => caches.delete(k))
      ))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('message', event => {
  if (event.data === 'SKIP_WAITING') self.skipWaiting();
});

async function trimTiles(cache) {
  const keys = await cache.keys();
  if (keys.length <= MAX_TILES) return;
  const excess = keys.length - MAX_TILES;
  for (let i = 0; i < excess; i++) await cache.delete(keys[i]);
}

self.addEventListener('fetch', event => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.protocol !== 'http:' && url.protocol !== 'https:') return;

  // Navegacion: cache-first instantaneo (evita descargar 25 MB en cada arranque); las actualizaciones llegan via SW hash
  if (req.mode === 'navigate') {
    event.respondWith(
      caches.open(APP_CACHE).then(async cache => {
        const cached = await cache.match('./') || await cache.match('./index.html');
        if (cached) return cached;
        try {
          const fresh = await fetch(req);
          if (fresh && fresh.ok) cache.put('./', fresh.clone());
          return fresh;
        } catch {
          return new Response('Salou Vice sin conexión. Abre el juego una vez con internet para guardarlo.', {
            status: 503,
            headers: { 'content-type': 'text/plain; charset=utf-8' },
          });
        }
      })
    );
    return;
  }

  // Recursos estaticos del mismo origen (manifiesto, iconos)
  if (url.origin === self.location.origin) {
    event.respondWith(
      caches.match(req).then(hit => hit || fetch(req).then(res => {
        if (res && res.ok) {
          const copy = res.clone();
          caches.open(APP_CACHE).then(c => c.put(req, copy)).catch(() => {});
        }
        return res;
      }))
    );
    return;
  }

  // Ortofotos del IGN: cache-first con limite LRU para mantener vistas aereas offline sin llenar el disco
  if (url.hostname.endsWith('ign.es')) {
    event.respondWith(
      caches.open(TILE_CACHE).then(async cache => {
        const hit = await cache.match(req);
        if (hit) return hit;
        try {
          const res = await fetch(req);
          if (res && (res.ok || res.type === 'opaque')) {
            cache.put(req, res.clone()).then(() => trimTiles(cache)).catch(() => {});
          }
          return res;
        } catch {
          return new Response('', { status: 504 });
        }
      })
    );
  }
});
