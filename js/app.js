// Arranque y despacho de eventos.
import { cargar, avisos, guardarPunto } from './almacen.js';
import { claveFecha } from './logica/fechas.js';
import { acciones, envios, cambios, pintar, ir } from './nucleo.js';
import { $, cerrarHoja, toast, prepararAudio } from './ui.js';
import { vigilarRecordatorios, programar } from './avisos.js';
import { esNativa, prepararNativo } from './nativo.js';
import { volverDeGoogle } from './acceso-rapido.js';
import './vistas/acceso.js';
import './vistas/bienvenida.js';
import './vistas/inicio.js';
import './vistas/progreso.js';
import './vistas/fitness.js';
import './vistas/nutricion.js';
import './vistas/habitos.js';
import './vistas/perfil.js';
import './vistas/apuntes.js';
import './vistas/pro.js';
import { FOTOS_COMIDA } from './datos/fotos-comida.js';
import { urlFoto } from './plato.js';
import { reanudarEnfoque } from './vistas/enfoque.js';

acciones.ir = (el) => { cerrarHoja(); ir(el.dataset.valor); };
acciones['cerrar-hoja'] = cerrarHoja;

document.addEventListener('click', (e) => {
  if (e.target.id === 'hoja') { cerrarHoja(); return; }
  const el = e.target.closest('[data-accion]');
  if (el && !el.disabled) acciones[el.dataset.accion]?.(el);
});
document.addEventListener('submit', (e) => {
  const f = e.target.closest('[data-enviar]');
  if (!f) return;
  e.preventDefault();
  envios[f.dataset.enviar]?.(Object.fromEntries(new FormData(f)), f);
});
document.addEventListener('input', (e) => { e.target.dataset.tocado = '1'; });
document.addEventListener('change', (e) => { const el = e.target.closest('[data-cambio]'); if (el) cambios[el.dataset.cambio]?.(el); });
// Elementos SVG interactivos: se activan también con teclado.
document.addEventListener('keydown', (e) => {
  if ((e.key === 'Enter' || e.key === ' ') && e.target.matches('g[data-accion]')) { e.preventDefault(); acciones[e.target.dataset.accion]?.(e.target); }
});
addEventListener('hashchange', () => { cerrarHoja(); pintar(); });

avisos.alFallar = () => toast('No se pudo guardar. Exporta un respaldo y libera espacio.', 'error');
avisos.alCambiarFuera = () => pintar();

let hoy = claveFecha();
const revisarDia = () => { if (!document.hidden && claveFecha() !== hoy) { hoy = claveFecha(); guardarPunto(); pintar(); } };
document.addEventListener('visibilitychange', revisarDia);
setInterval(revisarDia, 30000);

const nativo = prepararNativo((ruta) => { cerrarHoja(); ir(ruta); });
await cargar();
const google = await volverDeGoogle();
// Se le da un momento para no parpadear, pero nunca detiene el arranque.
let aTiempo = false;
await Promise.race([nativo.then(() => { aTiempo = true; }), new Promise((ok) => { setTimeout(ok, 500); })]);
pintar();
$('#vista').dataset.listo = '1';
if (google) toast(google, 'error');
reanudarEnfoque(); // antes de programar avisos: su final también suena
vigilarRecordatorios();
if (!aTiempo) nativo.then(() => { programar(); if (!$('#hoja').open) pintar(); });
// El navegador solo deja sonar alertas después de un toque.
document.addEventListener('click', prepararAudio, { once: true });
navigator.serviceWorker?.addEventListener('message', (e) => { if (e.data?.ruta) ir(e.data.ruta); });

// La app de Android ya trae todos los archivos: no necesita service worker.
if (!esNativa && 'serviceWorker' in navigator && isSecureContext) {
  // Al publicarse una versión nueva se aplica cuando la app queda en segundo plano, sin interrumpir.
  if (navigator.serviceWorker.controller) {
    navigator.serviceWorker.addEventListener('controllerchange', () => {
      document.addEventListener('visibilitychange', () => { if (document.hidden && $('#descanso').hidden && !$('#hoja').open) location.reload(); });
    });
  }
  // Con la app ya en uso, guarda las fotos de platillos para verlas sin internet (salvo en ahorro de datos).
  if (!navigator.connection?.saveData) navigator.serviceWorker.ready.then((r) => { setTimeout(() => r.active?.postMessage({ fotos: Object.keys(FOTOS_COMIDA).map(urlFoto) }), 6000); });
  navigator.serviceWorker.register('sw.js').catch((e) => console.warn('KYZEN: sin modo offline.', e));
}
