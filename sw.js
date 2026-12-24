// Guarda la app completa para usarla sin internet. Subir VERSION con cada cambio.
const VERSION = 'kyzen-5.0.0';
// Las fotos de platillos cambian poco: tienen su propia copia, que sobrevive a las actualizaciones.
const FOTOS = 'kyzen-comidas-1';
const ARCHIVOS = [
  './', 'index.html', 'manifest.webmanifest', 'css/estilos.css',
  'js/app.js', 'js/almacen.js', 'js/ui.js', 'js/nucleo.js', 'js/cuentas.js', 'js/avisos.js',
  'js/vistas/acceso.js', 'js/vistas/bienvenida.js', 'js/vistas/preguntas.js', 'js/datos/despensa.js',
  'js/logica/comida.js', 'js/logica/horario.js', 'js/logica/energia.js', 'js/logica/espejo.js', 'js/logica/plan.js', 'js/logica/recordatorios.js', 'js/logica/desbloqueos.js',
  'js/vistas/inicio.js', 'js/vistas/progreso.js', 'js/vistas/fitness.js', 'js/vistas/nutricion.js', 'js/vistas/habitos.js', 'js/vistas/perfil.js',
  'js/logica/fechas.js', 'js/logica/niveles.js', 'js/logica/racha.js', 'js/logica/nutricion.js', 'js/logica/entrenos.js',
  'js/datos/ejercicios.js', 'js/datos/recetas.js', 'js/datos/alimentos.js',
  'js/nativo.js', 'js/logica/programar.js', 'js/fotos.js', 'js/permisos.js', 'js/ambiente.js', 'js/vistas/apuntes.js', 'js/vistas/enfoque.js', 'js/vistas/reto.js', 'js/vistas/metas.js', 'js/vistas/rapidas.js', 'js/logica/apuntes.js', 'js/logica/metas.js', 'js/logica/retos.js', 'js/datos/retos.js', 'js/datos/rapidas.js',
  'js/logo.js', 'js/figuras.js', 'js/silueta.js', 'js/plato.js', 'js/logica/consejos.js', 'js/logica/rangos.js', 'js/logica/pro.js', 'js/logica/super.js', 'js/logica/sonidos.js', 'js/datos/estandares.js', 'js/datos/videos.js', 'js/datos/fotos-comida.js', 'js/datos/plan-pro.js', 'js/vistas/ejercicio.js', 'js/vistas/bitacora.js', 'js/vistas/rangos.js', 'js/vistas/pro.js',
  'js/datos/config.js', 'js/compartir.js', 'js/instalar.js', 'js/acceso-rapido.js', 'js/logica/plataforma.js', 'js/logica/llave.js', 'js/logica/google.js',
  'js/logica/analitica.js', 'js/logica/respaldos.js', 'js/vistas/espejo-pro.js',
  'iconos/icono.svg', 'iconos/favicon.ico', 'iconos/apple-touch-icon.png', 'iconos/icon-192.png', 'iconos/icon-512.png',
];

self.addEventListener('install', (e) => {
  e.waitUntil(guardarTodo().then(() => self.skipWaiting()));
});
// De 6 en 6 y con reintentos: con mala señal, un archivo que falla no debe tirar la instalación completa.
async function guardarTodo() {
  const c = await caches.open(VERSION);
  const cola = [...ARCHIVOS];
  const guardar = async (archivo) => {
    for (let intento = 1; ; intento++) {
      try {
        const r = await fetch(new Request(archivo, { cache: 'reload' }));
        if (!r.ok) throw new Error(`${archivo}: ${r.status}`);
        await c.put(archivo, r);
        return;
      } catch (e) {
        if (intento === 4) throw e;
        await new Promise((ok) => { setTimeout(ok, intento * 1000); });
      }
    }
  };
  await Promise.all(Array.from({ length: 6 }, async () => { while (cola.length) await guardar(cola.shift()); }));
}
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys()
    .then((claves) => Promise.all(claves.filter((k) => k.startsWith('kyzen-') && k !== VERSION && k !== FOTOS).map((k) => caches.delete(k))))
    .then(() => self.clients.claim()));
});
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  if (new URL(e.request.url).pathname.includes('/comidas/')) { e.respondWith(foto(e.request)); return; }
  e.respondWith(caches.open(VERSION).then((c) => c.match(e.request, { ignoreSearch: true })).then((r) => r ?? fetch(e.request)));
});
async function foto(solicitud) {
  const c = await caches.open(FOTOS);
  const guardada = await c.match(solicitud);
  if (guardada) return guardada;
  const r = await fetch(solicitud);
  if (r.ok) await c.put(solicitud, r.clone());
  return r;
}
// La app pide guardar todas las fotos cuando ya está en uso, para no retrasar la instalación.
self.addEventListener('message', (e) => {
  if (!Array.isArray(e.data?.fotos)) return;
  e.waitUntil((async () => { for (const f of e.data.fotos) try { await foto(new Request(new URL(f, self.registration.scope))); } catch { return; } })());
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
