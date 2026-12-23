// Guarda la app completa para usarla sin internet. Subir VERSION con cada cambio.
const VERSION = 'kyzen-3.2.1';
const ARCHIVOS = [
  './', 'index.html', 'manifest.webmanifest', 'css/estilos.css',
  'js/app.js', 'js/almacen.js', 'js/ui.js', 'js/nucleo.js', 'js/cuentas.js', 'js/avisos.js',
  'js/vistas/acceso.js', 'js/vistas/bienvenida.js', 'js/vistas/preguntas.js', 'js/datos/despensa.js',
  'js/logica/comida.js', 'js/logica/horario.js', 'js/logica/energia.js', 'js/logica/espejo.js', 'js/logica/plan.js', 'js/logica/recordatorios.js', 'js/logica/desbloqueos.js',
  'js/vistas/inicio.js', 'js/vistas/progreso.js', 'js/vistas/fitness.js', 'js/vistas/nutricion.js', 'js/vistas/habitos.js', 'js/vistas/perfil.js',
  'js/logica/fechas.js', 'js/logica/niveles.js', 'js/logica/racha.js', 'js/logica/nutricion.js', 'js/logica/entrenos.js', 'js/logica/mizaAI.js',
  'js/datos/ejercicios.js', 'js/datos/recetas.js', 'js/datos/alimentos.js',
  'js/nativo.js', 'js/logica/programar.js', 'js/fotos.js', 'js/permisos.js', 'js/ambiente.js', 'js/vistas/apuntes.js', 'js/vistas/enfoque.js', 'js/vistas/reto.js', 'js/vistas/metas.js', 'js/vistas/rapidas.js', 'js/logica/apuntes.js', 'js/logica/metas.js', 'js/logica/retos.js', 'js/datos/retos.js', 'js/datos/rapidas.js',
  'iconos/icono.svg', 'iconos/icono-180.png', 'iconos/icono-192.png', 'iconos/icono-512.png',
];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(VERSION).then((c) => c.addAll(ARCHIVOS.map((a) => new Request(a, { cache: 'reload' })))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys()
    .then((claves) => Promise.all(claves.filter((k) => k.startsWith('kyzen-') && k !== VERSION).map((k) => caches.delete(k))))
    .then(() => self.clients.claim()));
});
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(caches.open(VERSION).then((c) => c.match(e.request, { ignoreSearch: true })).then((r) => r ?? fetch(e.request)));
});
self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  e.waitUntil(self.clients.matchAll({ type: 'window' }).then((c) => {
    const ruta = e.notification.data?.ruta ?? '';
    if (!c[0]) return self.clients.openWindow(`./${ruta ? `#${ruta}` : ''}`);
    if (ruta) c[0].postMessage({ ruta });
    return c[0].focus();
  }));
});
