// Apuntes, recordatorios propios y Cápsula del Tiempo.
import { estado, dia, darXP, xpDe, nuevoId } from '../almacen.js';
import { claveFecha, sumarDias } from '../logica/fechas.js';
import { ETIQUETAS, REPETIR, buscarApuntes, capsulasListas, diasPara, proximaVez, aICS } from '../logica/apuntes.js';
import { vistas, acciones, envios, cambios, cabecera, cambiar, pintar } from '../nucleo.js';
import { $, esc, segmentos, opciones, abrirHoja, cerrarHoja, fechaCorta, toast, prepararAudio } from '../ui.js';
import { permitido, contador } from './pro.js';
import { avisosActivos } from '../permisos.js';
import { esNativa, entregarArchivo } from '../nativo.js';

let pestana = 'apuntes';
let consulta = '';
let etiqueta = '';
const PARES = ETIQUETAS.map(([id, i, n]) => [id, `${i} ${n}`]);
const nombreEtiqueta = (id) => PARES.find(([x]) => x === id)?.[1] ?? '';
const larga = (f) => fechaCorta(f, { day: 'numeric', month: 'long', year: 'numeric' });
const confirmar = (titulo, texto, accion, id) => abrirHoja(titulo, `<p>${esc(texto)}</p><button class="boton peligro" data-accion="${accion}" data-valor="${esc(id)}">Borrar</button>`);

export const accesoApuntes = () => {
  const n = estado.propios.filter((r) => r.activo).length;
  const listas = capsulasListas(estado.capsulas, claveFecha()).length;
  return `<section class="tarjeta" id="acceso-apuntes"><button class="enlace fila" style="width:100%" data-accion="ir" data-valor="apuntes"><span>📝 Apuntes y Recordatorios<br><small>${listas ? '💌 Tienes una carta tuya por abrir' : `${estado.apuntes.length} ${estado.apuntes.length === 1 ? 'apunte' : 'apuntes'} · ${n} ${n === 1 ? 'recordatorio' : 'recordatorios'}`}</small></span><span aria-hidden="true">›</span></button></section>`;
};

vistas.apuntes = {
  titulo: 'Apuntes y Recordatorios',
  render: () => `${cabecera('Apuntes y Recordatorios')}<div class="todo">${segmentos('ap-pestana', [['apuntes', 'Apuntes'], ['recordatorios', 'Avisos'], ['capsulas', 'Cápsula']], pestana)}</div>${{ apuntes: verApuntes, recordatorios: verRecordatorios, capsulas: verCapsulas }[pestana]()}`,
};
acciones['ap-pestana'] = (el) => { pestana = el.dataset.valor; pintar({ limpio: true }); };

// ---------- Apuntes ----------
const itemsApuntes = () => buscarApuntes(estado.apuntes, consulta, etiqueta).map((a) => `<li class="fila"><button class="crece apunte" data-accion="editar-apunte" data-valor="${esc(a.id)}"><small>${esc(nombreEtiqueta(a.etiqueta))} · ${esc(fechaCorta(claveFecha(new Date(a.creado))))}</small><span class="respuesta">${esc(a.texto)}</span></button><button class="redondo" data-accion="borrar-apunte" data-valor="${esc(a.id)}" aria-label="Borrar apunte">✕</button></li>`).join('')
  || `<li><p>${estado.apuntes.length ? 'Ningún apunte coincide.' : 'Tu primer apunte del día suma ' + xpDe(10) + ' XP.'}</p></li>`;
const verApuntes = () => `<section class="tarjeta"><h2>Apunte rápido</h2><form data-enviar="apunte"><textarea id="ap-texto" name="texto" required maxlength="5000" aria-label="Tu apunte" placeholder="Una idea, algo que aprendiste, la lista del súper…"></textarea>
    <div class="fila"><select id="ap-etiqueta" name="etiqueta" class="crece" aria-label="Etiqueta">${opciones(PARES, 'personal')}</select><button class="boton principal">Guardar</button></div></form></section>
  <section class="tarjeta"><div class="fila"><h2>Mis apuntes</h2>${contador('apuntes', estado.apuntes.length)}</div><div class="campos"><label>Buscar<input type="search" id="ap-buscar" value="${esc(consulta)}"></label><label>Etiqueta<select data-cambio="ap-filtro">${opciones([['', 'Todas'], ...PARES], etiqueta)}</select></label></div>
    <ul class="lista" id="lista-apuntes">${itemsApuntes()}</ul></section>`;
document.addEventListener('input', (e) => { if (e.target.id === 'ap-buscar') { consulta = e.target.value; $('#lista-apuntes').innerHTML = itemsApuntes(); } });
cambios['ap-filtro'] = (el) => { etiqueta = el.value; pintar(); };
envios.apunte = (d) => {
  if (!d.texto.trim() || !permitido('apuntes', estado.apuntes.length)) return;
  const t = Date.now();
  cambiar(() => { estado.apuntes.push({ id: nuevoId(), texto: d.texto.trim(), etiqueta: d.etiqueta, creado: t, editado: t }); return darXP('apunte', 10); }, { mensaje: 'Apunte guardado', limpio: true });
};
acciones['editar-apunte'] = (el) => {
  const a = estado.apuntes.find((x) => x.id === el.dataset.valor);
  abrirHoja('Editar apunte', `<form data-enviar="editar-apunte"><input type="hidden" name="id" value="${esc(a.id)}"><textarea name="texto" required maxlength="5000" style="min-height:200px" aria-label="Texto">${esc(a.texto)}</textarea><select name="etiqueta" aria-label="Etiqueta">${opciones(PARES, a.etiqueta)}</select><button class="boton principal">Guardar cambios</button></form>`);
};
envios['editar-apunte'] = (d) => { if (!d.texto.trim()) return; cerrarHoja(); cambiar(() => { Object.assign(estado.apuntes.find((x) => x.id === d.id), { texto: d.texto.trim(), etiqueta: d.etiqueta, editado: Date.now() }); }, { mensaje: 'Apunte guardado' }); };
acciones['borrar-apunte'] = (el) => confirmar('¿Borrar este apunte?', estado.apuntes.find((x) => x.id === el.dataset.valor).texto.slice(0, 160), 'confirmar-apunte', el.dataset.valor);
acciones['confirmar-apunte'] = (el) => { cerrarHoja(); cambiar(() => { estado.apuntes = estado.apuntes.filter((x) => x.id !== el.dataset.valor); }, { mensaje: 'Apunte borrado' }); };

// ---------- Recordatorios ----------
function verRecordatorios() {
  const ahora = new Date();
  const l = [...estado.propios].sort((a, b) => a.hora.localeCompare(b.hora));
  return `<section class="tarjeta"><h2>Nuevo recordatorio</h2><form data-enviar="propio"><label>¿Qué te recuerdo?<input id="r-titulo" name="titulo" required maxlength="80" placeholder="Estudiar matemáticas"></label>
      <div class="campos"><label>Fecha<input id="r-fecha" name="fecha" type="date" required min="${claveFecha()}" value="${claveFecha()}"></label><label>Hora<input id="r-hora" name="hora" type="time" required></label><label>Repetir<select id="r-repetir" name="repetir">${opciones(REPETIR, 'no')}</select></label><label>Etiqueta<select id="r-etiqueta" name="etiqueta">${opciones(PARES, 'personal')}</select></label></div><button class="boton principal">Crear recordatorio</button></form>
    ${avisosActivos() ? '' : '<p class="aviso">Las notificaciones están apagadas: verás y oirás el aviso solo con KYZEN en pantalla.</p><button class="boton" data-accion="permiso-avisos">Activar notificaciones</button>'}</section>
  <section class="tarjeta"><h2>Mis recordatorios</h2><ul class="lista">${l.map((r) => { const p = proximaVez(r, ahora); return `<li><div class="fila"><button class="check crece" data-accion="alternar-propio" data-valor="${esc(r.id)}" aria-pressed="${r.activo}"><span>${esc(r.titulo)}<br><small>${esc(nombreEtiqueta(r.etiqueta))} · ${esc(r.hora)} · ${esc(REPETIR.find(([x]) => x === r.repetir)[1])}${p ? ` · próximo: ${esc(fechaCorta(p.fecha, { weekday: 'short', day: 'numeric', month: 'short' }))}` : ''}</small></span></button><button class="redondo" data-accion="al-calendario" data-valor="${esc(r.id)}" aria-label="Agregar ${esc(r.titulo)} al calendario" ${p ? '' : 'disabled'}>📅</button><button class="redondo" data-accion="borrar-propio" data-valor="${esc(r.id)}" aria-label="Borrar ${esc(r.titulo)}">✕</button></div></li>`; }).join('') || '<li><p>Aún no tienes recordatorios propios.</p></li>'}</ul>
    <small>${esNativa ? 'Suenan a su hora aunque KYZEN esté cerrada. Con 📅 también puedes llevarlos a tu calendario.' : 'KYZEN avisa abierta o en segundo plano. Para que suene aunque esté cerrada, toca 📅 y agrégalo al calendario de tu teléfono.'}</small></section>`;
}
envios.propio = (d) => {
  if (!d.titulo.trim()) return;
  if (d.repetir === 'no' && new Date(`${d.fecha}T${d.hora}`) <= new Date()) { toast('Esa hora ya pasó. Elige una futura.', 'error'); return; }
  prepararAudio();
  const id = nuevoId();
  cambiar(() => {
    // Si la hora de hoy ya pasó, el primero suena la próxima vez y no al momento de crearlo.
    if (new Date(`${d.fecha}T${d.hora}`) <= new Date()) dia().avisos[`p:${id}@${d.hora}`] = true;
    estado.propios.push({ id, titulo: d.titulo.trim(), etiqueta: d.etiqueta, fecha: d.fecha, hora: d.hora, repetir: d.repetir, activo: true });
  }, { mensaje: 'Recordatorio creado', limpio: true });
};
acciones['alternar-propio'] = (el) => {
  const r = estado.propios.find((x) => x.id === el.dataset.valor);
  if (!r.activo && r.repetir === 'no' && !proximaVez({ ...r, activo: true }, new Date())) { toast('Ya pasó. Crea uno nuevo con otra fecha.', 'error'); return; }
  cambiar(() => { r.activo = !r.activo; });
};
acciones['borrar-propio'] = (el) => confirmar('¿Borrar este recordatorio?', estado.propios.find((x) => x.id === el.dataset.valor).titulo, 'confirmar-propio', el.dataset.valor);
acciones['confirmar-propio'] = (el) => { cerrarHoja(); cambiar(() => { estado.propios = estado.propios.filter((x) => x.id !== el.dataset.valor); }, { mensaje: 'Recordatorio borrado' }); };
acciones['al-calendario'] = async (el) => {
  await entregarArchivo('kyzen-recordatorio.ics', new Blob([aICS(estado.propios.filter((x) => x.id === el.dataset.valor), new Date())], { type: 'text/calendar' }));
  toast('Abre el archivo para agregarlo a tu calendario');
};

// ---------- Cápsula del Tiempo ----------
const selladas = () => estado.capsulas.filter((c) => !c.abierta && c.abre > claveFecha()).length;
function verCapsulas() {
  const hoy = claveFecha();
  const l = [...estado.capsulas].sort((a, b) => a.abre.localeCompare(b.abre));
  return `<section class="tarjeta"><h2>💌 Carta a tu yo del futuro</h2><form data-enviar="capsula"><textarea id="cap-texto" name="texto" required maxlength="5000" style="min-height:150px" aria-label="Tu carta" placeholder="Hoy me siento… Dentro de unos meses quiero…"></textarea>
      <fieldset class="enlinea"><legend>¿Cuándo se abre?</legend>${[30, 60, 90].map((n) => `<label class="eleccion"><input type="radio" name="dias" value="${n}" ${n === 90 ? 'checked' : ''}>${n} días</label>`).join('')}</fieldset><button class="boton principal">Sellar cápsula</button></form>
    <small>Una vez sellada no podrás leerla ni cambiarla en la app hasta su fecha. Sí va incluida en tu respaldo.</small></section>
  <section class="tarjeta"><div class="fila"><h2>Mis cápsulas</h2>${contador('capsulas', selladas())}</div><ul class="lista">${l.map((c) => { const lista = c.abierta || c.abre <= hoy; const n = diasPara(hoy, c.abre); return `<li class="fila"><div class="crece"><strong>${lista ? (c.abierta ? '📖' : '💌') : '🔒'} Escrita el ${esc(larga(c.creada))}</strong><br><small>${lista ? (c.abierta ? 'Abierta' : 'Lista para abrir') : `Se abre el ${esc(larga(c.abre))} · faltan ${n} ${n === 1 ? 'día' : 'días'}`}</small></div>${lista ? `<button class="boton" data-accion="abrir-capsula" data-valor="${esc(c.id)}">${c.abierta ? 'Leer' : 'Abrir'}</button>` : ''}<button class="redondo" data-accion="borrar-capsula" data-valor="${esc(c.id)}" aria-label="Borrar cápsula">✕</button></li>`; }).join('') || '<li><p>Escríbete algo que quieras recordar.</p></li>'}</ul></section>`;
}
envios.capsula = (d) => {
  if (!d.texto.trim() || !permitido('capsulas', selladas())) return;
  const hoy = claveFecha();
  cambiar(() => { estado.capsulas.push({ id: nuevoId(), texto: d.texto.trim(), creada: hoy, abre: sumarDias(hoy, Number(d.dias)), abierta: false }); }, { mensaje: `Sellada por ${Number(d.dias)} días`, limpio: true });
};
acciones['abrir-capsula'] = (el) => {
  const c = estado.capsulas.find((x) => x.id === el.dataset.valor);
  if (!c.abierta && c.abre > claveFecha()) return;
  if (!c.abierta) cambiar(() => { c.abierta = true; });
  abrirHoja(`Tu carta del ${larga(c.creada)}`, `<div class="respuesta">${esc(c.texto)}</div>`);
};
acciones['borrar-capsula'] = (el) => confirmar('¿Borrar esta cápsula?', 'Se borra sin leerla y no se puede recuperar.', 'confirmar-capsula', el.dataset.valor);
acciones['confirmar-capsula'] = (el) => { cerrarHoja(); cambiar(() => { estado.capsulas = estado.capsulas.filter((x) => x.id !== el.dataset.valor); }, { mensaje: 'Cápsula borrada' }); };
