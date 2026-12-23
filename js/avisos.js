// Recordatorios: dentro de la app y como notificación del sistema. Con KYZEN cerrada del todo no hay avisos:
// eso exigiría un servidor; para esos casos se ofrece el calendario del teléfono (.ics).
import { estado, dia, sesion } from './almacen.js';
import { recordatoriosPendientes } from './logica/recordatorios.js';
import { SONIDOS } from './logica/sonidos.js';
import { propiosPendientes, capsulasListas } from './logica/apuntes.js';
import { notificar } from './permisos.js';
import { esNativa, sincronizarNativo } from './nativo.js';
import { programarAvisos } from './logica/programar.js';
import { enfoqueActivo } from './vistas/enfoque.js';
import { claveFecha } from './logica/fechas.js';
import { acciones, cambiar, pintar } from './nucleo.js';
import { esc, toast, abrirHoja, cerrarHoja, prepararAudio, alertaSonora } from './ui.js';
import { abrirPestana } from './vistas/fitness.js';

const pendientes = () => {
  const ahora = new Date();
  return [...propiosPendientes(estado, ahora), ...recordatoriosPendientes(estado, ahora),
    ...capsulasListas(estado.capsulas, claveFecha(ahora)).map((c) => ({ clave: `capsula:${c.id}`, hora: 'Hoy', icono: '💌', titulo: 'Tu cápsula ya se puede abrir', texto: 'Una carta de tu yo del pasado.', destino: 'apuntes' })).filter((c) => !dia().avisos[c.clave])];
};

export function campana() {
  const n = pendientes().length;
  return `<button class="redondo campana" data-accion="recordatorios" aria-label="Sonido de avisos. Recordatorios pendientes: ${n}">🔔${n ? `<b>${n}</b>` : ''}</button>`;
}
export function tarjetaRecordatorios() {
  const l = pendientes();
  return l.length ? `<section class="tarjeta todo" id="recordatorios"><h2>Te toca ahora</h2><ul class="lista">${l.map((r) => `<li class="fila"><span aria-hidden="true" style="font-size:1.4rem">${esc(r.icono)}</span><div class="crece"><h3>${esc(r.titulo)}</h3><small>${esc(r.hora)} · ${esc(r.texto)}</small></div><button class="boton" data-accion="ir-aviso" data-valor="${esc(r.destino)}">Ir</button><button class="redondo" data-accion="descartar-aviso" data-valor="${esc(r.clave)}" aria-label="Descartar ${esc(r.titulo)}">✕</button></li>`).join('')}</ul></section>` : '';
}

acciones['ir-aviso'] = (el) => {
  const destino = el.dataset.valor;
  const vista = ['habitos', 'apuntes'].includes(destino) ? destino : 'fitness';
  if (vista === 'fitness') abrirPestana(destino);
  acciones.ir({ dataset: { valor: vista } });
};
acciones['descartar-aviso'] = (el) => cambiar(() => {
  const clave = el.dataset.valor;
  // Un recordatorio de una sola vez queda cumplido; los demás se descartan solo por hoy.
  const unico = estado.propios.find((r) => r.repetir === 'no' && clave === `p:${r.id}@${r.hora}`);
  if (unico) unico.activo = false; else dia().avisos[clave] = true;
});

acciones.recordatorios = () => abrirHoja('Sonido de tus avisos', `<div class="sonidos" role="group" aria-label="Sonido">${SONIDOS.map(([id, icono, nombre]) => `<button class="sonido" data-accion="sonido-aviso" data-valor="${id}" aria-pressed="${estado.ajustes.sonidoAviso === id}"><span aria-hidden="true">${icono}</span>${nombre}</button>`).join('')}</div>
    <small>Toca uno para escucharlo. Vale para tus recordatorios y cronómetros.</small>
    ${estado.recordatorios.activos ? '' : '<p>Tus recordatorios están apagados.</p><button class="boton principal" data-accion="reactivar-avisos">Volver a activarlos</button>'}`);
acciones['sonido-aviso'] = (el) => {
  prepararAudio();
  cambiar(() => { estado.ajustes.sonidoAviso = el.dataset.valor; });
  alertaSonora(el.dataset.valor);
  for (const b of el.parentElement.children) b.setAttribute('aria-pressed', b === el);
};
acciones['reactivar-avisos'] = () => { cerrarHoja(); cambiar(() => { estado.recordatorios.activos = true; }, { mensaje: 'Recordatorios activos' }); revisar(); };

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
  alertaSonora(estado.ajustes.sonidoAviso);
  if (esNativa) return; // Android ya los mostró: están programados
  // Los propios siempre salen como notificación; los automáticos solo si KYZEN no está a la vista.
  for (const r of nuevos) if (document.hidden || r.clave.startsWith('p:')) notificar({ ...r, ruta: { nutricion: 'fitness', entrenar: 'fitness' }[r.destino] ?? r.destino });
}
// En Android cada aviso se programa en el sistema con anticipación; se actualiza al usar la app.
let espera;
export function programar() {
  clearTimeout(espera);
  if (!esNativa) return;
  sincronizarNativo(sesion() ? programarAvisos(estado, new Date(), { enfoque: enfoqueActivo() }) : [], estado.ajustes.sonidoAviso);
}
const programarPronto = () => { clearTimeout(espera); espera = setTimeout(programar, 700); };

export function vigilarRecordatorios() {
  if (esNativa) {
    programar();
    for (const e of ['click', 'submit', 'change']) document.addEventListener(e, programarPronto);
    document.addEventListener('visibilitychange', programar);
  }
  // Se alinea con el cambio de minuto para avisar a la hora exacta.
  const ciclo = () => { revisar(); setTimeout(ciclo, Math.min(20000, 60050 - (Date.now() % 60000))); };
  ciclo();
  document.addEventListener('visibilitychange', () => { if (!document.hidden) revisar(); });
}
