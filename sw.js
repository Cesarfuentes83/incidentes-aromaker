/* Red primero, copia local si no hay conexión. Los datos de los incidentes nunca pasan por aquí. */
const CACHE = 'incidentes-v3';
const ARCHIVOS = ['./', 'index.html', 'css/estilos.css?v=3', 'js/datos.js?v=3', 'js/logica.js?v=3', 'js/cripto.js?v=3', 'js/estado.js?v=3', 'js/app.js?v=3', 'logo.png', 'icono.svg', 'icono.png', 'manifest.webmanifest'];
self.addEventListener('install', e => e.waitUntil(caches.open(CACHE).then(c => c.addAll(ARCHIVOS)).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x.startsWith('incidentes-') && x !== CACHE).map(x => caches.delete(x)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(fetch(e.request).then(r => {
    if (r.ok) { const copia = r.clone(); e.waitUntil(caches.open(CACHE).then(c => c.put(e.request, copia))); }
    return r;
  }).catch(() => caches.match(e.request).then(r => r || Response.error())));
});
