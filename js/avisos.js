// Recordatorios dentro de la app. Con KYZEN cerrada no hay avisos: eso exigiría un servidor.
import { estado, dia, sesion } from './almacen.js';
import { recordatoriosPendientes, TIPOS } from './logica/recordatorios.js';
import { claveFecha } from './logica/fechas.js';
import { acciones, envios, cambiar, pintar } from './nucleo.js';
import { esc, toast, abrirHoja, cerrarHoja, prepararAudio, alertaSonora } from './ui.js';
import { abrirPestana } from './vistas/fitness.js';

const NOMBRES = { agua: '💧 Agua', comidas: '🍽️ Comidas', entreno: '💪 Entreno', habitos: '✅ Hábitos' };
const pendientes = () => recordatoriosPendientes(estado, new Date());

export function campana() {
  const n = pendientes().length;
  return `<button class="redondo campana" data-accion="recordatorios" aria-label="Recordatorios: ${n} pendientes">🔔${n ? `<b>${n}</b>` : ''}</button>`;
}
export function tarjetaRecordatorios() {
  const l = pendientes();
  return l.length ? `<section class="tarjeta todo" id="recordatorios"><h2>Te toca ahora</h2><ul class="lista">${l.map((r) => `<li class="fila"><span aria-hidden="true" style="font-size:1.4rem">${esc(r.icono)}</span><div class="crece"><h3>${esc(r.titulo)}</h3><small>${esc(r.hora)} · ${esc(r.texto)}</small></div><button class="boton" data-accion="ir-aviso" data-valor="${esc(r.destino)}">Ir</button><button class="redondo" data-accion="descartar-aviso" data-valor="${esc(r.clave)}" aria-label="Descartar ${esc(r.titulo)}">✕</button></li>`).join('')}</ul></section>` : '';
}

acciones['ir-aviso'] = (el) => {
  const destino = el.dataset.valor;
  if (destino !== 'habitos') abrirPestana(destino);
  acciones.ir({ dataset: { valor: destino === 'habitos' ? 'habitos' : 'fitness' } });
};
acciones['descartar-aviso'] = (el) => cambiar(() => { dia().avisos[el.dataset.valor] = true; });

const permiso = () => ('Notification' in window ? Notification.permission : 'no');
acciones.recordatorios = () => {
  const r = estado.recordatorios;
  abrirHoja('Recordatorios', `<form data-enviar="recordatorios">
    <label class="eleccion"><input type="checkbox" name="activos" ${r.activos ? 'checked' : ''}>Recordatorios activos</label>
    ${TIPOS.map((t) => `<fieldset class="enlinea horas"><legend><label style="display:flex;align-items:center;gap:8px;min-height:44px"><input type="checkbox" name="${t}" ${r[t].activo ? 'checked' : ''} style="width:20px;height:20px">${NOMBRES[t]}</label></legend>${r[t].horas.map((h, i) => `<input type="time" name="${t}-${i}" value="${h}" required aria-label="${NOMBRES[t]}, hora ${i + 1}">`).join('')}</fieldset>`).join('')}
    <button class="boton principal">Guardar recordatorios</button></form>
    ${permiso() === 'default' ? '<button class="boton" data-accion="permitir-avisos">Permitir notificaciones del sistema</button>' : permiso() === 'granted' ? '<p>Notificaciones del sistema permitidas.</p>' : ''}
    <small>Los avisos llegan mientras KYZEN está abierta o en segundo plano. Si la cierras, verás lo pendiente al volver.</small>`);
};
envios.recordatorios = (d) => {
  cerrarHoja();
  prepararAudio();
  cambiar(() => {
    const r = estado.recordatorios;
    r.activos = d.activos === 'on';
    for (const t of TIPOS) r[t] = { activo: d[t] === 'on', horas: r[t].horas.map((_, i) => d[`${t}-${i}`]) };
  }, { mensaje: d.activos === 'on' ? 'Recordatorios activos' : 'Recordatorios apagados' });
  revisar();
};
acciones['permitir-avisos'] = async () => {
  const p = await Notification.requestPermission();
  toast(p === 'granted' ? 'Notificaciones permitidas' : 'Sin permiso: verás los avisos dentro de KYZEN');
  acciones.recordatorios();
};

// Cada aviso suena una sola vez por sesión de navegador, aunque se recargue la página.
const CLAVE = 'kyzen-anunciados';
let anunciados;
try { anunciados = new Set(JSON.parse(sessionStorage.getItem(CLAVE)) ?? []); } catch { anunciados = new Set(); }
let huella = '';

function revisar() {
  if (!sesion() || !estado.bienvenida.completada) return;
  const l = pendientes();
  const nueva = l.map((r) => r.clave).join();
  // Solo se repinta Inicio, que es donde se muestran, y nunca bajo una hoja abierta.
  if (nueva !== huella && document.querySelector('#nav [data-valor="inicio"][aria-current]') && !document.querySelector('#hoja').open) pintar();
  huella = nueva;
  const nuevos = l.filter((r) => !anunciados.has(`${sesion().id}|${claveFecha()}|${r.clave}`));
  if (!nuevos.length) return;
  for (const r of nuevos) anunciados.add(`${sesion().id}|${claveFecha()}|${r.clave}`);
  try { sessionStorage.setItem(CLAVE, JSON.stringify([...anunciados])); } catch { /* no es crítico */ }
  toast(nuevos.length === 1 ? `${nuevos[0].icono} ${nuevos[0].titulo}` : `🔔 Tienes ${nuevos.length} recordatorios`);
  if (estado.ajustes.sonido) alertaSonora();
  if (document.hidden && permiso() === 'granted') {
    navigator.serviceWorker?.ready.then((s) => { for (const r of nuevos) s.showNotification(r.titulo, { body: r.texto, icon: 'iconos/icono-192.png', tag: r.clave }); }).catch(() => {});
  }
}
export function vigilarRecordatorios() {
  revisar();
  setInterval(revisar, 20000);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) revisar(); });
}
