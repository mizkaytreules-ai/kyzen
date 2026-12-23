import { estado, dia, darXP, quitarXP, nuevoId, sesion } from '../almacen.js';
import { EJERCICIOS, GRUPOS } from '../datos/ejercicios.js';
import { claveFecha, semanaDe } from '../logica/fechas.js';
import { ejerciciosDe, reemplazos, generarRutina, rutinaMinima, ultimoRegistro, sugerencia, calcularPRs } from '../logica/entrenos.js';
import { vistas, acciones, envios, cambios, cabecera, pintar, cambiar, marcarHabito, iniciarReloj, abierta, candado, protegida } from '../nucleo.js';
import { $, esc, num, segmentos, opciones, abrirHoja, cerrarHoja, toast, fechaCorta } from '../ui.js';
import { tarjetaRapidas } from './rapidas.js';
import { renderNutricion } from './nutricion.js';

const EQUIPO = { gym: 'Gimnasio', mancuernas: 'Mancuernas', corporal: 'Peso corporal' };
const ej = (id) => EJERCICIOS.find((e) => e.id === id);
const nombre = (id) => ej(id)?.nombre ?? id;
const carga = (s) => `${s.peso ? `${num(s.peso, 2)} kg × ` : ''}${s.reps}${s.peso ? '' : ' reps'}`;

// La rutina del día sobrevive a recargas, pero no forma parte del respaldo.
const claveRutina = () => `kyzen-rutina:${sesion().id}`;
let ui = { pestana: 'entrenar', entorno: 'gym', minutos: 40, enfoque: 'completo', ejercicio: 'sentadilla', descanso: 90, rutina: [], busqueda: '', grupo: '' };
let lista = false;
function prepararUI() {
  if (lista) return;
  lista = true;
  ui.entorno = ['casa', 'otro'].includes(estado.perfil.entorno) ? 'casa' : 'gym';
  if (dia().energia === 'guerra') ui.minutos = 60;
  try {
  const g = JSON.parse(localStorage.getItem(claveRutina()));
  if (g) ui = { ...ui, entorno: g.entorno === 'casa' ? 'casa' : 'gym', minutos: Number(g.minutos) || 40, enfoque: String(g.enfoque), rutina: g.fecha === claveFecha() && Array.isArray(g.rutina) ? g.rutina.filter((r) => ej(r.ejercicioId)) : [] };
  } catch { /* sin rutina previa */ }
}
const recordarRutina = () => { try { localStorage.setItem(claveRutina(), JSON.stringify({ fecha: claveFecha(), entorno: ui.entorno, minutos: ui.minutos, enfoque: ui.enfoque, rutina: ui.rutina })); } catch { /* no es crítico */ } };

export const abrirPestana = (p) => { ui.pestana = p; };
const deHoy = () => estado.entrenos.filter((e) => e.fecha === claveFecha());
const anteriores = () => estado.entrenos.filter((e) => e.fecha < claveFecha());

vistas.fitness = {
  titulo: 'Fitness y Nutrición',
  render() {
    prepararUI();
    const cuerpo = { entrenar: renderEntrenar, ejercicios: renderEjercicios, records: renderRecords, nutricion: renderNutricion }[ui.pestana];
    return `${cabecera('Fitness y Nutrición')}<div class="todo">${segmentos('pestana', [['entrenar', 'Entrenar'], ['ejercicios', abierta('tecnica') ? 'Técnica' : '🔒 Técnica'], ['records', abierta('records') ? 'Récords' : '🔒 Récords'], ['nutricion', 'Nutrición']], ui.pestana)}</div>${cuerpo()}`;
  },
};

const minima = () => rutinaMinima({ semilla: claveFecha(), restricciones: estado.perfil.restricciones });
function renderMinima() {
  const hecha = deHoy().length > 0;
  return `<section class="tarjeta todo"><h2>🛡️ Rutina de 5 minutos</h2><p>Sin material y a ritmo suave. Con esto tu día cuenta.</p>
    <ol class="tecnica">${minima().map((r) => `<li>${esc(nombre(r.ejercicioId))}: ${r.series} × ${r.reps} · descansa ${r.descanso} s</li>`).join('')}</ol>
    <button class="boton principal" data-accion="hacer-minima" ${hecha ? 'disabled' : ''}>${hecha ? '✓ Ya entrenaste hoy' : 'La completé · +30 XP'}</button></section>`;
}
function cuidados() {
  const p = estado.perfil;
  const zonas = p.restricciones.filter((r) => ['rodilla', 'hombro', 'espalda'].includes(r));
  const partes = [];
  if (p.entorno === 'otro' && ui.entorno === 'casa') partes.push(`Para "${p.entornoOtro}" generamos solo peso corporal.`);
  if (zonas.length) partes.push(`Evitamos los movimientos que más cargan: ${zonas.join(', ')}.`);
  if (p.lesionOtro) partes.push(`Ten en cuenta: ${p.lesionOtro}.`);
  return partes.length ? `<small>${esc(partes.join(' '))}</small>` : '';
}
acciones['hacer-minima'] = () => cambiar(() => {
  if (deHoy().length) return 0;
  estado.entrenos.push({ id: nuevoId(), fecha: claveFecha(), entorno: 'casa', series: minima().map((r) => ({ ejercicioId: r.ejercicioId, reps: r.reps, peso: 0, rpe: 6 })) });
  return darXP('entreno', 30) + marcarHabito('entrenar', 'hecho', claveFecha());
}, { mensaje: 'Racha a salvo' });

function renderEntrenar() {
  const disponibles = ejerciciosDe(ui.entorno);
  if (!disponibles.some((e) => e.id === ui.ejercicio)) ui.ejercicio = disponibles[0].id;
  const e = ej(ui.ejercicio);
  const previo = ultimoRegistro(anteriores(), e.id);
  const consejo = sugerencia(anteriores(), e.id);
  const hoy = deHoy().flatMap((t) => t.series.map((s, i) => ({ ...s, t: t.id, i })));
  const ultima = hoy.filter((s) => s.ejercicioId === e.id).at(-1) ?? previo?.series.at(-1);
  const semana = semanaDe(claveFecha());
  const dias = new Set(estado.entrenos.filter((t) => semana.includes(t.fecha)).map((t) => t.fecha)).size;
  const cambiarPor = abierta('reemplazos') ? '⇄' : '🔒';
  return `${dia().energia === 'supervivencia' ? renderMinima() : ''}
  <section class="tarjeta"><div class="fila"><h2>Arma tu rutina</h2><span class="chip">Semana: ${dias}/${estado.perfil.diasSemana} días</span></div>
    ${segmentos('entorno', [['gym', 'Gimnasio Completo'], ['casa', 'En Casa']], ui.entorno)}
    ${ui.entorno === 'casa' ? '<small>Pesas y peso corporal</small>' : ''}
    ${segmentos('minutos', [[20, '20 min'], [40, '40 min'], [60, '60 min']], ui.minutos)}
    ${segmentos('enfoque', [['completo', 'Completo'], ['superior', 'Superior'], ['inferior', 'Inferior']], ui.enfoque)}
    ${cuidados()}
    <button class="boton principal" data-accion="generar">${ui.rutina.length ? 'Generar otra rutina' : 'Generar rutina'}</button>
    ${ui.rutina.length ? `<ol class="lista">${ui.rutina.map((r) => { const llevo = hoy.filter((s) => s.ejercicioId === r.ejercicioId).length;
    return `<li class="fila"><button class="enlace crece" data-accion="elegir" data-valor="${esc(r.ejercicioId)}" data-descanso="${Number(r.descanso)}">${llevo >= r.series ? '✓ ' : ''}${esc(nombre(r.ejercicioId))}<br><small>${Number(r.series)} × ${esc(r.reps)} · descanso ${Number(r.descanso)} s · llevas ${llevo}</small></button><button class="redondo" data-accion="reemplazar" data-valor="${esc(r.ejercicioId)}" data-rutina="1" aria-label="Reemplazar ${esc(nombre(r.ejercicioId))}">${cambiarPor}</button></li>`; }).join('')}</ol>` : ''}
  </section>
  <section class="tarjeta" id="registro"><h2>Registrar serie</h2>
    <label>Ejercicio<select data-cambio="ejercicio">${GRUPOS.map((g) => { const l = disponibles.filter((x) => x.grupo === g); return l.length ? `<optgroup label="${esc(g)}">${opciones(l.map((x) => [x.id, x.nombre]), e.id)}</optgroup>` : ''; }).join('')}</select></label>
    <div class="fila"><span class="chip">${esc(e.grupo)} · ${EQUIPO[e.equipo]}</span><div class="grupo"><button class="enlace" data-accion="ficha" data-valor="${e.id}">${abierta('tecnica') ? '' : '🔒 '}Técnica</button><button class="enlace" data-accion="reemplazar" data-valor="${e.id}">${abierta('reemplazos') ? '' : '🔒 '}Reemplazar</button></div></div>
    <div class="aviso">${previo ? `<strong>Anterior (${esc(fechaCorta(previo.fecha))}):</strong> ${previo.series.map((s) => `${carga(s)} @${s.rpe}`).join(' · ')}${consejo ? `<br>📈 ${esc(consejo)}` : ''}` : 'Primera vez con este ejercicio: elige un peso con el que te sobren 2 o 3 repeticiones.'}</div>
    <form data-enviar="serie"><div class="campos">
      <label>Peso (kg)<input id="s-peso" name="peso" type="number" inputmode="decimal" min="0" max="1000" step="any" required value="${ultima?.peso ?? (e.equipo === 'corporal' ? 0 : '')}"></label>
      <label>Repeticiones<input id="s-reps" name="reps" type="number" inputmode="numeric" min="1" max="1000" required value="${ultima?.reps ?? ''}"></label>
      <label>RPE (esfuerzo)<select id="s-rpe" name="rpe">${opciones([[6, '6 · fácil'], [7, '7 · quedan 3'], [8, '8 · quedan 2'], [9, '9 · queda 1'], [10, '10 · al límite']], ultima?.rpe ?? 8)}</select></label></div>
      <button class="boton principal">Guardar serie y descansar</button></form>
  </section>
  ${tarjetaRapidas()}
  <section class="tarjeta"><h2>Cronómetro de descanso</h2>
    ${segmentos('descanso', [[60, '60 s'], [90, '90 s'], [120, '120 s'], [180, '180 s']], ui.descanso)}
    <button class="boton" data-accion="descansar">Iniciar descanso de ${ui.descanso} s</button></section>
  <section class="tarjeta"><div class="fila"><h2>Entreno de hoy</h2><span class="chip">${hoy.length} series · ${num(hoy.reduce((a, s) => a + s.peso * s.reps, 0))} kg</span></div>
    ${hoy.length ? `<ul class="lista">${hoy.map((s) => `<li class="fila"><div class="crece"><strong>${esc(nombre(s.ejercicioId))}</strong><br><small>${carga(s)} · RPE ${s.rpe}</small></div><button class="redondo" data-accion="borrar-serie" data-valor="${esc(s.t)}" data-indice="${s.i}" aria-label="Borrar serie">✕</button></li>`).join('')}</ul>` : '<p>Aún no registras series hoy. La primera suma 60 XP.</p>'}
    ${anteriores().length ? `<details id="historial"><summary>Entrenos anteriores</summary><ul class="lista">${anteriores().slice(-20).reverse().map((t) => `<li><strong>${esc(fechaCorta(t.fecha))}</strong> · ${t.series.length} series<br><small>${esc([...new Set(t.series.map((s) => nombre(s.ejercicioId)))].join(', '))}</small></li>`).join('')}</ul></details>` : ''}
  </section>`;
}

const plano = (s) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
function itemsEjercicios() {
  const q = plano(ui.busqueda.trim());
  const l = EJERCICIOS.filter((e) => (!ui.grupo || e.grupo === ui.grupo) && plano(`${e.nombre} ${e.grupo} ${EQUIPO[e.equipo]}`).includes(q));
  return l.map((e) => `<li class="fila"><button class="enlace crece" data-accion="ficha" data-valor="${e.id}">${esc(e.nombre)}<br><small>${esc(e.grupo)} · ${EQUIPO[e.equipo]}</small></button><button class="redondo" data-accion="reemplazar" data-valor="${e.id}" aria-label="Reemplazos de ${esc(e.nombre)}">${abierta('reemplazos') ? '⇄' : '🔒'}</button></li>`).join('') || '<li><p>No hay ejercicios con esa búsqueda.</p></li>';
}
const renderEjercicios = () => `<section class="tarjeta todo"><h2>Técnica y reemplazos</h2>
  ${abierta('tecnica') ? '' : candado('tecnica')}${abierta('reemplazos') ? '' : candado('reemplazos')}
  <div class="campos"><label>Buscar<input type="search" id="buscar" value="${esc(ui.busqueda)}" placeholder="Sentadilla, mancuernas…"></label>
  <label>Grupo muscular<select data-cambio="grupo">${opciones([['', 'Todos'], ...GRUPOS.map((g) => [g, g])], ui.grupo)}</select></label></div>
  <ul class="lista" id="lista-ejercicios">${itemsEjercicios()}</ul></section>`;
document.addEventListener('input', (e) => { if (e.target.id === 'buscar') { ui.busqueda = e.target.value; $('#lista-ejercicios').innerHTML = itemsEjercicios(); } });

function renderRecords() {
  if (!abierta('records')) return `<section class="tarjeta todo"><h2>Récords personales</h2>${candado('records')}<p>Tus series ya se guardan: al abrirlo verás tu mejor marca de cada ejercicio desde el primer día.</p></section>`;
  const prs = calcularPRs(estado.entrenos);
  return `<section class="tarjeta todo"><h2>Récords personales</h2>${prs.length ? `<table><thead><tr><th>Ejercicio</th><th>Mejor serie</th><th>1RM est.</th><th>Fecha</th></tr></thead><tbody>${prs.map((p) => `<tr><td><strong>${esc(nombre(p.ejercicioId))}</strong></td><td class="numero">${carga(p)}</td><td class="numero">${p.e1rm ? `${num(p.e1rm, 1)} kg` : '—'}</td><td>${esc(fechaCorta(p.fecha))}</td></tr>`).join('')}</tbody></table><small>1RM estimado con la fórmula de Epley. Es una referencia, no necesitas probarlo.</small>` : '<p>Tus récords aparecerán al registrar tus primeras series.</p>'}</section>`;
}

// Lo básico para entrenar sin lastimarse está siempre visible; el detalle se abre por nivel.
const fichaBasica = (e) => `<span class="chip">${esc(e.grupo)} · ${EQUIPO[e.equipo]}</span>
  <h3>Lo esencial</h3><ul class="tecnica"><li>${esc(e.tecnica[0])}</li></ul>
  <p class="aviso">Usa un peso que controles. Si sientes dolor articular o punzante, detente.</p>${candado('tecnica')}`;
const ficha = (e) => `<span class="chip">${esc(e.grupo)} · ${EQUIPO[e.equipo]}</span>
  <h3>Alineación</h3><ol class="tecnica">${e.tecnica.map((t) => `<li>${esc(t)}</li>`).join('')}</ol>
  <h3>Errores a evitar</h3><ul class="tecnica">${e.errores.map((t) => `<li>${esc(t)}</li>`).join('')}</ul>
  <h3>Para mejorar</h3><ul class="tecnica">${e.tips.map((t) => `<li>${esc(t)}</li>`).join('')}</ul>
  <p class="aviso">Si sientes dolor articular o punzante, detente y cambia de ejercicio.</p>
  <button class="boton" data-accion="reemplazar" data-valor="${e.id}">Ver 3 reemplazos</button>`;

acciones.pestana = (el) => { ui.pestana = el.dataset.valor; pintar({ limpio: true }); };
acciones.entorno = (el) => { ui.entorno = el.dataset.valor; ui.rutina = []; recordarRutina(); pintar({ limpio: true }); };
acciones.minutos = (el) => { ui.minutos = Number(el.dataset.valor); pintar(); };
acciones.enfoque = (el) => { ui.enfoque = el.dataset.valor; pintar(); };
acciones.descanso = (el) => { ui.descanso = Number(el.dataset.valor); pintar(); };
acciones.descansar = () => iniciarReloj(ui.descanso, 'Descanso');
acciones.generar = () => {
  ui.rutina = generarRutina({ entorno: ui.entorno, minutos: ui.minutos, enfoque: ui.enfoque, semilla: Date.now(), restricciones: estado.perfil.restricciones, soloCorporal: estado.perfil.entorno === 'otro' && ui.entorno === 'casa' });
  if (ui.rutina[0]) { ui.ejercicio = ui.rutina[0].ejercicioId; ui.descanso = ui.rutina[0].descanso; }
  recordarRutina();
  pintar({ limpio: true });
};
acciones.elegir = (el) => {
  ui.ejercicio = el.dataset.valor;
  if (el.dataset.descanso) ui.descanso = Number(el.dataset.descanso);
  pintar({ limpio: true });
  $('#registro').scrollIntoView({ block: 'start', behavior: 'smooth' });
};
cambios.ejercicio = (el) => { ui.ejercicio = el.value; pintar({ limpio: true }); };
cambios.grupo = (el) => { ui.grupo = el.value; pintar(); };
acciones.ficha = (el) => { const e = ej(el.dataset.valor); abrirHoja(e.nombre, abierta('tecnica') ? ficha(e) : fichaBasica(e)); };
acciones.reemplazar = protegida('reemplazos', (el) => {
  const id = el.dataset.valor;
  abrirHoja(`En lugar de ${nombre(id)}`, `<ul class="lista">${reemplazos(id).map((e) => `<li class="fila"><div class="crece"><strong>${esc(e.nombre)}</strong><br><small>${esc(e.grupo)} · ${EQUIPO[e.equipo]}</small></div><button class="boton" data-accion="usar-reemplazo" data-valor="${e.id}" data-por="${esc(id)}" ${el.dataset.rutina ? 'data-rutina="1"' : ''}>Usar</button></li>`).join('')}</ul>`);
});
acciones['usar-reemplazo'] = (el) => {
  const { valor, por, rutina } = el.dataset;
  if (rutina) {
    if (ui.rutina.some((r) => r.ejercicioId === valor)) { toast('Ese ejercicio ya está en tu rutina', 'error'); return; }
    ui.rutina = ui.rutina.map((r) => (r.ejercicioId === por ? { ...r, ejercicioId: valor } : r));
    recordarRutina();
  }
  // Un reemplazo de gimnasio elegido estando en casa cambia el entorno para que aparezca en la lista.
  if (ej(valor).equipo === 'gym') ui.entorno = 'gym';
  ui.ejercicio = valor;
  ui.pestana = 'entrenar';
  cerrarHoja();
  pintar({ limpio: true });
  toast(`Ahora: ${nombre(valor)}`);
};

envios.serie = (d) => {
  const serie = { ejercicioId: ui.ejercicio, reps: Math.round(Number(d.reps)), peso: Number(d.peso), rpe: Number(d.rpe) };
  const antes = calcularPRs(estado.entrenos).find((p) => p.ejercicioId === serie.ejercicioId);
  cambiar(() => {
    let t = deHoy().find((x) => x.entorno === ui.entorno);
    if (!t) { t = { id: nuevoId(), fecha: claveFecha(), entorno: ui.entorno, series: [] }; estado.entrenos.push(t); }
    t.series.push(serie);
    // Si hoy ya contaba la rutina mínima (30 XP), un entreno normal completa la diferencia.
    const previo = dia().xp.entreno ?? 0;
    dia().xp.entreno = 60;
    return 60 - previo + marcarHabito('entrenar', 'hecho', claveFecha());
  }, { mensaje: 'Serie guardada' });
  const ahora = calcularPRs(estado.entrenos).find((p) => p.ejercicioId === serie.ejercicioId);
  if (antes && (ahora.e1rm > antes.e1rm || (!ahora.e1rm && ahora.reps > antes.reps))) toast('🏆 ¡Nuevo récord personal!');
  iniciarReloj(ui.descanso, `Descanso · ${nombre(serie.ejercicioId)}`);
};
acciones['borrar-serie'] = (el) => cambiar(() => {
  const t = estado.entrenos.find((x) => x.id === el.dataset.valor);
  t.series.splice(Number(el.dataset.indice), 1);
  estado.entrenos = estado.entrenos.filter((x) => x.series.length);
  if (!deHoy().length) { quitarXP('entreno'); marcarHabito('entrenar', null, claveFecha()); }
}, { mensaje: 'Serie borrada' });
