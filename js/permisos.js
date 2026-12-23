// Permisos del dispositivo: notificaciones del sistema y cámara.
import { estado } from './almacen.js';
import { esNativa, permisoNativo, pedirPermisoNativo, avisarYa } from './nativo.js';
import { acciones, cambiar } from './nucleo.js';
import { esc, toast, abrirHoja, prepararAudio } from './ui.js';

const permisoAvisos = () => (esNativa ? permisoNativo() : 'Notification' in window ? Notification.permission : 'no');
export const avisosActivos = () => estado.ajustes.notificaciones && permisoAvisos() === 'granted';
const interruptor = (accion, titulo, detalle, activo) => `<button class="interruptor" role="switch" data-accion="${accion}" aria-checked="${activo}"><span class="crece"><strong>${titulo}</strong><br><small>${esc(detalle)}</small></span><i aria-hidden="true"></i></button>`;

export function tarjetaPermisos() {
  const n = permisoAvisos();
  return `<section class="tarjeta" id="permisos"><h2>Permisos del dispositivo</h2>
    ${interruptor('permiso-avisos', 'Notificaciones', { no: 'Este navegador no las ofrece. En iPad o iPhone, primero agrega KYZEN a inicio.', denied: 'Bloqueadas en el navegador. Toca para ver cómo activarlas.' }[n] ?? 'Recordatorios, cápsulas y fin de tus sesiones.', avisosActivos())}
    ${avisosActivos() ? '<button class="boton" data-accion="probar-aviso">Probar notificación ahora</button>' : ''}
    ${interruptor('permiso-camara', 'Cámara', 'Fotos de tus platos, tu avance y tu perfil.', estado.ajustes.camara)}
    <small>La galería no necesita permiso: tú eliges cada foto. Apagar un interruptor deja de usarlo en KYZEN; el permiso se quita en los ajustes ${esNativa ? 'de Android' : 'del sitio'}.</small>
    <small>${esNativa ? 'Tus avisos suenan aunque KYZEN esté cerrada. Si tu teléfono (Oppo, Xiaomi, Realme…) los retrasa, abre Ajustes, Batería, KYZEN y permite la actividad en segundo plano y el inicio automático.' : 'Los avisos llegan con KYZEN abierta o en segundo plano. El teléfono puede pausarla, así que para algo importante agrega el recordatorio a tu calendario desde Apuntes o usa la app para Android.'}</small></section>`;
}
const ayuda = (que) => abrirHoja(`Activar ${que}`, esNativa ? `<p>Android tiene bloqueado este permiso y solo tú puedes cambiarlo:</p><ol class="tecnica"><li>Mantén presionado el icono de KYZEN y toca "Información de la app".</li><li>Entra a Permisos (o Notificaciones).</li><li>Permite ${esc(que)} y vuelve a KYZEN.</li></ol>` : `<p>El navegador tiene bloqueado este permiso y solo tú puedes cambiarlo:</p><ol class="tecnica"><li>Toca el candado o el icono junto a la dirección. Si instalaste KYZEN, mantén presionado su icono y abre "Información de la app".</li><li>Entra a Permisos.</li><li>Permite ${esc(que)} y vuelve a KYZEN.</li></ol>`);

acciones['permiso-avisos'] = async () => {
  if (avisosActivos()) { cambiar(() => { estado.ajustes.notificaciones = false; }, { mensaje: 'Notificaciones apagadas' }); return; }
  if (permisoAvisos() === 'no') { toast('Este navegador no ofrece notificaciones', 'error'); return; }
  prepararAudio();
  const p = await (esNativa ? pedirPermisoNativo() : Notification.requestPermission());
  if (p === 'denied') { ayuda('notificaciones'); return; }
  if (p === 'granted') cambiar(() => { estado.ajustes.notificaciones = true; }, { mensaje: 'Notificaciones activas' });
};
acciones['permiso-camara'] = async () => {
  if (estado.ajustes.camara) { cambiar(() => { estado.ajustes.camara = false; }, { mensaje: 'Cámara apagada' }); return; }
  if (!navigator.mediaDevices?.getUserMedia) { toast('Este navegador no da acceso directo a la cámara', 'error'); return; }
  try {
    const s = await navigator.mediaDevices.getUserMedia({ video: true });
    s.getTracks().forEach((t) => t.stop()); // solo se pedía el permiso
    cambiar(() => { estado.ajustes.camara = true; }, { mensaje: 'Cámara lista' });
  } catch (e) {
    if (e.name === 'NotAllowedError') ayuda('la cámara'); else toast('No encontré una cámara disponible.', 'error');
  }
};

/** Muestra una notificación del sistema. Devuelve false si no hay permiso o el navegador no pudo tras dos intentos. */
export async function notificar({ titulo, texto, clave, ruta = '' }) {
  if (!avisosActivos()) return false;
  if (esNativa) return avisarYa({ titulo, texto, ruta, sonido: estado.ajustes.sonidoAviso }).then(() => true, () => false);
  if (!('serviceWorker' in navigator)) return false;
  for (let intento = 0; intento < 2; intento++) {
    try {
      const s = await Promise.race([navigator.serviceWorker.ready, new Promise((_, mal) => { setTimeout(() => mal(new Error('sin service worker')), 15000); })]);
      await s.showNotification(titulo, { body: texto, icon: 'iconos/icono-192.png', badge: 'iconos/icono-192.png', tag: clave, renotify: true, ...(estado.ajustes.sonidoAviso === 'silencio' ? { silent: true } : { vibrate: [200, 100, 200] }), data: { ruta } });
      return true;
    } catch { await new Promise((ok) => { setTimeout(ok, 1500); }); }
  }
  return false;
}
acciones['probar-aviso'] = async () => {
  const ok = await notificar({ titulo: 'KYZEN', texto: 'Así llegarán tus recordatorios. ¡Un día a la vez!', clave: 'prueba' });
  toast(ok ? 'Notificación enviada' : 'No se pudo enviar. Recarga KYZEN e inténtalo otra vez.', ok ? '' : 'error');
};
