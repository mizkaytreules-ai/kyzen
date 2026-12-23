// Bitácora: registro de series por ejercicio, marca a superar, historial y gráfica.
import { estado, dia, quitarXP, nuevoId, xpDe } from '../almacen.js';
import { GRUPOS } from '../datos/ejercicios.js';
import { ESTANDARES } from '../datos/estandares.js';
import { claveFecha, semanaDe } from '../logica/fechas.js';
import { ejerciciosDe, ultimoRegistro, sugerencia } from '../logica/entrenos.js';
import { e1rm, historialDe, mejorMarca } from '../logica/rangos.js';
import { LIMITES } from '../logica/pro.js';
import { logo } from '../logo.js';
import { acciones, envios, cambios, pintar, cambiar, marcarHabito, iniciarReloj, misRangos, abierta } from '../nucleo.js';
import { $, esc, num, segmentos, opciones, abrirHoja, cerrarHoja, toast, fechaCorta } from '../ui.js';
import { ej, nombre, carga, unidad, EQUIPO } from './ejercicio.js';
import { abrirPestana } from './fitness.js';
import { tarjetaRapidas } from './rapidas.js';

const XP_ENTRENO = 60;
const ui = { entorno: null, ejercicio: null, descanso: 90, punto: null };
const CAMPO_PESO = { total: 'Peso (kg)', mancuerna: 'Peso por mancuerna (kg)', corporal: 'Lastre extra (kg)' };

export function renderBitacora() {
  ui.entorno ??= ['casa', 'otro'].includes(estado.perfil.entorno) ? 'casa' : 'gym';
  const disponibles = ejerciciosDe(ui.entorno);
  if (!disponibles.some((e) => e.id === ui.ejercicio)) {
    const ultimo = estado.entrenos.at(-1)?.series.at(-1)?.ejercicioId;
    ui.ejercicio = (disponibles.find((e) => e.id === ultimo) ?? disponibles.find((e) => e.id === (ui.entorno === 'gym' ? 'press-de-banca' : 'lagartija'))).id;
  }
  const e = ej(ui.ejercicio);
  const hoy = claveFecha();
  const previo = ultimoRegistro(estado.entrenos.filter((t) => t.fecha < hoy), e.id);
  const consejo = sugerencia(estado.entrenos.filter((t) => t.fecha < hoy), e.id);
  const mejor = mejorMarca(estado.entrenos, e.id, estado.perfil) ?? mejorSinPerfil(e.id);
  const series = estado.entrenos.filter((t) => t.fecha === hoy).flatMap((t) => t.series.map((s, i) => ({ ...s, t: t.id, i })));
  const ultima = series.filter((s) => s.ejercicioId === e.id).at(-1) ?? previo?.series.at(-1);
  const semana = semanaDe(hoy);
  const dias = new Set(estado.entrenos.filter((t) => semana.includes(t.fecha)).map((t) => t.fecha)).size;
  return `<section class="tarjeta" id="registro"><div class="fila"><h2>Registrar</h2><span class="chip">Semana: ${dias}/${estado.perfil.diasSemana} días</span></div>
    ${segmentos('entorno', [['gym', 'Gimnasio'], ['casa', 'En casa']], ui.entorno)}
    <label>Ejercicio<select id="b-ejercicio" data-cambio="ejercicio">${GRUPOS.map((g) => { const l = disponibles.filter((x) => x.grupo === g); return l.length ? `<optgroup label="${esc(g)}">${opciones(l.map((x) => [x.id, x.nombre]), e.id)}</optgroup>` : ''; }).join('')}</select></label>
    <div class="fila"><span class="chip">${esc(e.grupo)} · ${EQUIPO[e.equipo]}</span><div class="grupo"><button class="enlace" data-accion="ficha" data-valor="${e.id}">Ver técnica</button><button class="enlace" data-accion="reemplazar" data-valor="${e.id}">${abierta('reemplazos') ? '' : '🔒 '}Reemplazar</button></div></div>
    <div class="aviso" id="marca">${mejor ? `<small>Marca a superar</small><div class="numero grande">${esc(carga(mejor, e.id))}</div><small>${esc(fechaCorta(mejor.fecha, { day: 'numeric', month: 'short', year: 'numeric' }))}${mejor.nombre ? ` · ${esc(mejor.nombre)}` : ''}</small>
      ${previo ? `<br><small>Última vez (${esc(fechaCorta(previo.fecha))}): ${esc(previo.series.map((s) => carga(s, e.id)).join(', '))}</small>` : ''}${consejo ? `<br>📈 ${esc(consejo)}` : ''}` : 'Primera vez con este ejercicio: elige un peso con el que te sobren 2 o 3 repeticiones.'}</div>
    <form data-enviar="serie"><div class="campos">
      <label>Fecha<input id="s-fecha" name="fecha" type="date" required max="${hoy}" value="${hoy}"></label>
      <label>${CAMPO_PESO[unidad(e.id)]}<input id="s-peso" name="peso" type="number" inputmode="decimal" min="0" max="1000" step="any" required value="${ultima?.peso ?? (e.equipo === 'corporal' ? 0 : '')}"></label></div><div class="campos tres-campos">
      <label>Series<input id="s-series" name="series" type="number" inputmode="numeric" min="1" max="20" required value="1"></label>
      <label>Repeticiones<input id="s-reps" name="reps" type="number" inputmode="numeric" min="1" max="1000" required value="${ultima?.reps ?? ''}"></label>
      <label>Esfuerzo<select id="s-rpe" name="rpe">${opciones([[6, '6 · fácil'], [7, '7 · quedan 3'], [8, '8 · quedan 2'], [9, '9 · queda 1'], [10, '10 · al límite']], ultima?.rpe ?? 8)}</select></label></div>
      <button class="boton principal">Guardar en mi bitácora</button></form>
  </section>
  ${tarjetaHistorial(e)}
  <section class="tarjeta"><div class="fila"><h2>Entreno de hoy</h2><span class="chip">${series.length} series · ${num(series.reduce((a, s) => a + s.peso * s.reps, 0))} kg</span></div>
    ${series.length ? `<ul class="lista">${series.map((s) => `<li class="fila"><div class="crece"><strong>${esc(nombre(s.ejercicioId))}</strong><br><small>${esc(carga(s))} · esfuerzo ${s.rpe}</small></div><button class="redondo" data-accion="borrar-serie" data-valor="${esc(s.t)}" data-indice="${s.i}" aria-label="Borrar serie">✕</button></li>`).join('')}</ul>` : `<p>Aún no registras series hoy. La primera suma ${xpDe(XP_ENTRENO)} XP.</p>`}
  </section>
  <section class="tarjeta"><h2>Cronómetro de descanso</h2>
    ${segmentos('descanso', [[60, '60 s'], [90, '90 s'], [120, '120 s'], [180, '180 s']], ui.descanso)}
    <button class="boton" data-accion="descansar">Iniciar descanso de ${ui.descanso} s</button></section>
  ${tarjetaRapidas()}`;
}

/** Sin peso corporal no hay rango, pero sí marca a superar. */
function mejorSinPerfil(id) {
  const h = historialDe(estado.entrenos, id).reduce((m, x) => (!m || x.e1rm > m.e1rm || (x.e1rm === m.e1rm && x.mejor.reps > m.mejor.reps) ? x : m), null);
  return h && { ...h.mejor, fecha: h.fecha };
}

// ---------- Historial y gráfica ----------
/** Qué se dibuja: fuerza estimada o, en ejercicios corporales sin lastre, repeticiones. */
function serieDe(e) {
  const h = historialDe(estado.entrenos, e.id);
  const { fraccion } = ESTANDARES[e.id];
  if (fraccion && h.every((x) => x.series.every((s) => !s.peso))) return { h, titulo: 'Mejores repeticiones por día', medida: 'reps', valores: h.map((x) => Math.max(...x.series.map((s) => s.reps))) };
  if (!fraccion) return { h, titulo: 'Fuerza estimada (1RM) por día', medida: 'kg', valores: h.map((x) => x.e1rm) };
  const pc = estado.perfil.peso ?? 0;
  return { h, titulo: 'Fuerza estimada, con tu peso corporal', medida: 'kg', valores: h.map((x) => Math.max(...x.series.map((s) => e1rm(s.peso + pc * fraccion, s.reps, true)))) };
}
function grafica({ h, titulo, medida, valores }) {
  const n = valores.length;
  const desde = Math.max(0, n - 30); // las 30 fechas más recientes caben sin encimarse
  const v = valores.slice(desde);
  const fechas = h.slice(desde).map((x) => x.fecha);
  const [min, max] = [Math.min(...v), Math.max(...v)];
  const margen = (max - min || max || 1) * 0.15;
  const t = fechas.map((f) => Date.parse(`${f}T12:00:00`));
  const x = (i) => (t.length === 1 ? 160 : 12 + ((t[i] - t[0]) / (t.at(-1) - t[0])) * 296);
  const y = (k) => 106 - ((k - (min - margen)) / (max - min + 2 * margen)) * 92;
  const i = Math.min(ui.punto ?? v.length - 1, v.length - 1);
  const cifra = (k) => `${num(k, 1)} ${medida}`;
  const ancho = v.length > 1 ? 296 / v.length : 40;
  return `<figure class="grafica"><figcaption class="fila"><small>${titulo}</small><span class="numero" id="g-valor" aria-live="polite">${esc(fechaCorta(fechas[i]))}: ${cifra(v[i])}</span></figcaption>
    <svg viewBox="0 0 320 124" role="group" aria-label="${titulo}, de ${cifra(v[0])} a ${cifra(v.at(-1))}"><path class="eje" d="M12 112H308"/>
      <path class="linea" d="M${v.map((k, j) => `${x(j).toFixed(1)} ${y(k).toFixed(1)}`).join('L')}"/>
      ${v.map((k, j) => `<g class="${j === i ? 'activo' : ''}" data-accion="punto" data-valor="${j}" data-texto="${esc(fechaCorta(fechas[j]))}: ${cifra(k)}" role="button" tabindex="0" aria-label="${esc(fechaCorta(fechas[j]))}: ${cifra(k)}"><rect x="${(x(j) - Math.max(12, ancho) / 2).toFixed(1)}" y="0" width="${Math.max(12, ancho).toFixed(1)}" height="118"/><path class="guia" d="M${x(j).toFixed(1)} 8V112"/><circle cx="${x(j).toFixed(1)}" cy="${y(k).toFixed(1)}" r="4.5"/></g>`).join('')}</svg>
    <div class="fila"><small>${esc(fechaCorta(fechas[0]))}</small>${v.length > 1 ? `<small>${esc(fechaCorta(fechas.at(-1)))}</small>` : ''}</div></figure>`;
}
function tarjetaHistorial(e) {
  const s = serieDe(e);
  if (!s.h.length) return `<section class="tarjeta" id="historial"><h2>Historial · ${esc(e.nombre)}</h2><p>Aquí verás tu gráfica y cada sesión al guardar tu primera serie.</p></section>`;
  const filas = s.h.map((x) => `<tr><td>${esc(fechaCorta(x.fecha, { day: 'numeric', month: 'short', year: '2-digit' }))}</td><td class="numero">${esc(x.series.map((q) => carga(q, e.id)).join(', '))}</td><td><button class="redondo" data-accion="borrar-sesion" data-valor="${e.id}" data-fecha="${x.fecha}" aria-label="Borrar la sesión del ${esc(fechaCorta(x.fecha))}">✕</button></td></tr>`).reverse();
  const tabla = (f) => `<table><thead><tr><th>Fecha</th><th>Series</th><th></th></tr></thead><tbody>${f.join('')}</tbody></table>`;
  return `<section class="tarjeta" id="historial"><div class="fila"><h2>Historial · ${esc(e.nombre)}</h2><span class="chip">${s.h.length} ${s.h.length === 1 ? 'sesión' : 'sesiones'}</span></div>${grafica(s)}${tabla(filas.slice(0, 4))}${filas.length > 4 ? `<details id="h-completo"><summary>Ver historial completo</summary>${tabla(filas.slice(4))}</details>` : ''}</section>`;
}
const marcarPunto = (g) => {
  ui.punto = Number(g.dataset.valor);
  for (const x of g.parentElement.querySelectorAll('g')) x.classList.toggle('activo', x === g);
  $('#g-valor').textContent = g.dataset.texto;
};
acciones.punto = marcarPunto;
document.addEventListener('pointerover', (e) => { const g = e.target.closest?.('g[data-accion="punto"]'); if (g) marcarPunto(g); });

// ---------- Acciones ----------
acciones.entorno = (el) => { ui.entorno = el.dataset.valor; ui.punto = null; pintar({ limpio: true }); };
acciones.descanso = (el) => { ui.descanso = Number(el.dataset.valor); pintar(); };
acciones.descansar = () => iniciarReloj(ui.descanso, 'Descanso');
function elegir(id) {
  ui.ejercicio = id;
  ui.punto = null;
  if (ej(id).equipo === 'gym') ui.entorno = 'gym'; // para que aparezca en la lista
}
cambios.ejercicio = (el) => { elegir(el.value); pintar({ limpio: true }); };
acciones.elegir = (el) => {
  elegir(el.dataset.valor);
  abrirPestana('bitacora');
  cerrarHoja();
  pintar({ limpio: true });
  $('#registro')?.scrollIntoView({ block: 'start' });
};

envios.serie = (d) => {
  const id = ui.ejercicio;
  const hoy = claveFecha();
  const fecha = d.fecha && d.fecha <= hoy ? d.fecha : hoy;
  const serie = { ejercicioId: id, reps: Math.round(Number(d.reps)), peso: Number(d.peso), rpe: Number(d.rpe) };
  if (!serie.peso && unidad(id) !== 'corporal') { toast('Escribe los kilos que usaste', 'error'); return; }
  const marca = () => mejorMarca(estado.entrenos, id, estado.perfil);
  const [antes, global] = [marca(), misRangos().global];
  cambiar(() => {
    let t = estado.entrenos.find((x) => x.fecha === fecha && x.entorno === ui.entorno);
    if (!t) { t = { id: nuevoId(), fecha, entorno: ui.entorno, series: [] }; estado.entrenos.push(t); estado.entrenos.sort((a, b) => a.fecha.localeCompare(b.fecha)); }
    for (let i = 0; i < Math.min(20, Math.max(1, Math.round(Number(d.series)))); i++) t.series.push({ ...serie });
    // En Gratis, los primeros ejercicios registrados son los que se rankean; se pueden cambiar en Rangos.
    const { elegidos } = estado.fuerza;
    if (elegidos.length < LIMITES.rankeados && !elegidos.includes(id)) elegidos.push(id);
    // Un día que ya tenía menos (rutina mínima de versiones anteriores) completa la diferencia.
    const { xp } = dia(fecha);
    const previo = xp.entreno ?? 0;
    xp.entreno = Math.max(previo, xpDe(XP_ENTRENO));
    ui.punto = null;
    return xp.entreno - previo + marcarHabito('entrenar', 'hecho', fecha);
  }, { mensaje: 'Guardado en tu bitácora', limpio: true });
  const [ahora, nuevo] = [marca(), misRangos().global];
  if (nuevo && global && nuevo.escalon > global.escalon) celebrar(nuevo);
  else if (antes && ahora?.fuerza > antes.fuerza) toast(ahora.escalon > antes.escalon ? `🏆 ¡${nombre(id)} sube a ${ahora.nombre}!` : '🏆 ¡Nueva marca personal!');
  if (fecha === hoy) iniciarReloj(ui.descanso, `Descanso · ${nombre(id)}`);
};
const celebrar = (g) => abrirHoja(`¡Subiste a ${g.nombre}!`, `<div class="centro">${logo(g.rango.id, 150)}</div><p>Tu Rango Global mejoró${estado.ajustes.tema ? '.' : ' y tu emblema de KYZEN evoluciona contigo.'}</p><button class="boton principal" data-accion="ver-rangos">Ver mis rangos</button>`);
acciones['ver-rangos'] = () => { abrirPestana('rangos'); acciones.ir({ dataset: { valor: 'fitness' } }); };

/** Quita entrenos vacíos y, si el día se quedó sin series, su XP y su hábito. */
function limpiar(fecha) {
  estado.entrenos = estado.entrenos.filter((x) => x.series.length);
  if (!estado.entrenos.some((x) => x.fecha === fecha)) { quitarXP('entreno', fecha); marcarHabito('entrenar', null, fecha); }
  ui.punto = null;
}
acciones['borrar-serie'] = (el) => cambiar(() => {
  const t = estado.entrenos.find((x) => x.id === el.dataset.valor);
  t.series.splice(Number(el.dataset.indice), 1);
  limpiar(t.fecha);
}, { mensaje: 'Serie borrada' });
acciones['borrar-sesion'] = (el) => abrirHoja('¿Borrar esta sesión?', `<p>Se quitarán tus series de ${esc(nombre(el.dataset.valor))} del ${esc(fechaCorta(el.dataset.fecha))}. No se puede deshacer.</p><button class="boton peligro" data-accion="confirmar-sesion" data-valor="${esc(el.dataset.valor)}" data-fecha="${esc(el.dataset.fecha)}">Borrar sesión</button>`);
acciones['confirmar-sesion'] = (el) => { cerrarHoja(); cambiar(() => {
  for (const t of estado.entrenos) if (t.fecha === el.dataset.fecha) t.series = t.series.filter((s) => s.ejercicioId !== el.dataset.valor);
  limpiar(el.dataset.fecha);
}, { mensaje: 'Sesión borrada' }); };
