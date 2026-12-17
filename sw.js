// PSIQUE · Service worker: guarda solo los archivos del programa para abrir
// rápido e instalar la app. Nunca guarda expedientes ni respuestas de Google.
const VERSION = 'psique-0.11.0';
const ARCHIVOS = ['./', 'index.html', 'estilos.css', 'manifest.webmanifest', 'icons/icono.svg', 'fuentes/inter-400.woff2', 'fuentes/inter-600.woff2', 'icons/icono-192.png',
  'js/app.js', 'js/cripto.js', 'js/almacen.js', 'js/boveda.js', 'js/config.js', 'js/preferencias.js',
  'js/ui.js', 'js/fechas.js', 'js/pacientes.js', 'js/agenda.js', 'js/vistas-pacientes.js', 'js/vistas-agenda.js',
  'js/catalogos.js', 'js/nota-hc.js', 'js/notas.js', 'js/vistas-hc.js', 'js/historial.js', 'js/nota-sub.js',
  'js/nota-alta.js', 'js/modelos.js', 'js/vistas-historial.js', 'js/documentos.js', 'js/vistas-documentos.js', 'js/estadisticas.js',
  'js/vistas-estadisticas.js', 'js/ia.js', 'js/dispositivo.js'];
self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(VERSION).then((c) => c.addAll(ARCHIVOS)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== VERSION).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (url.origin !== location.origin || e.request.method !== 'GET') return; // Google: siempre directo
  e.respondWith(fetch(e.request).then((r) => {
    const copia = r.clone();
    caches.open(VERSION).then((c) => c.put(e.request, copia));
    return r;
  }).catch(() => caches.match(e.request)));
});
