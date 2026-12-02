// Service worker: guarda la app en el dispositivo para que abra sin internet.
// Cambia el número de versión cuando actualices index.html para forzar la actualización.
const CACHE = 'calculadora-utilidad-v2';
const ARCHIVOS = [
  './',
  './index.html',
  './manifest.webmanifest',
  './icon-192.png',
  './icon-512.png',
  './apple-touch-icon.png'
];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(ARCHIVOS)));
  self.skipWaiting();
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))
    )
  );
  self.clients.claim();
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;

  // Las consultas del tipo de cambio (otros dominios) van directo a internet;
  // la app ya maneja el caso sin conexión con el último valor guardado.
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  // El tipo de cambio siempre se pide fresco a la red
  if (url.pathname.startsWith('/api/')) return;

  // Primero lo guardado, y se actualiza en segundo plano.
  e.respondWith(
    caches.match(req).then((guardado) => {
      const red = fetch(req)
        .then((resp) => {
          if (resp && resp.ok) {
            const copia = resp.clone();
            caches.open(CACHE).then((c) => c.put(req, copia));
          }
          return resp;
        })
        .catch(() => guardado);
      return guardado || red;
    })
  );
});
