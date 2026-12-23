// Rangos de fuerza: Rango Global, mapa muscular, ejercicios rankeados y simulador.
import { estado, esPro } from '../almacen.js';
import { EJERCICIOS, GRUPOS } from '../datos/ejercicios.js';
import { RANGOS, evaluar, comparativa } from '../logica/rangos.js';
import { LIMITES } from '../logica/pro.js';
import { logo } from '../logo.js';
import { silueta } from '../silueta.js';
import { acciones, envios, cambios, pintar, cambiar, misRangos } from '../nucleo.js';
import { $, esc, num, barra, opciones, abrirHoja, cerrarHoja, fechaCorta } from '../ui.js';
import { ej, nombre, carga, unidad } from './ejercicio.js';

let grupoActivo = 'pecho';
let simulado = { ejercicio: 'press-de-banca', html: '' };

const insignia = (x) => `<span class="rango" style="--rango:${x.rango.color}">${esc(x.nombreRango ?? x.nombre)}</span>`;
/** "+2.5 kg con las mismas repeticiones, o 2 repeticiones más con el mismo peso". */
function falta({ kg, reps }) {
  const partes = [kg !== null && `<strong>+${num(kg, 1)} kg</strong> con las mismas repeticiones`, reps && `<strong>${reps} ${reps === 1 ? 'repetición' : 'repeticiones'} más</strong> con el mismo peso`].filter(Boolean);
  return partes.join(', o ');
}
const avance = (p) => (p >= 24 ? 100 : (p % 1) * 100);

export function renderRangos() {
  const r = misRangos();
  if (!estado.perfil.peso) return `<section class="tarjeta todo"><h2>¿Cuánto pesas?</h2><p>Tu rango compara tu fuerza con tu peso corporal. Con ese dato lo calculamos.</p>
    <form data-enviar="peso-corporal" class="fila" style="align-items:end"><label class="crece">Tu peso (kg)<input id="r-peso" name="peso" type="number" inputmode="decimal" step="any" min="25" max="350" required></label><button class="boton principal">Continuar</button></form></section>${tarjetaEscala(null)}`;
  return `${tarjetaGlobal(r)}${tarjetaMapa(r)}${tarjetaSimulador()}${tarjetaRankeados(r)}${esPro() ? tarjetaComparativa(r) : ''}${tarjetaEscala(r.global)}`;
}
envios['peso-corporal'] = (d) => cambiar(() => { estado.perfil.peso = Number(d.peso); }, { mensaje: 'Peso guardado', limpio: true });

function tarjetaGlobal({ global: g }) {
  if (!g) return `<section class="tarjeta" id="rango-global"><div class="global">${logo('hierro', 104)}<div><small>Rango Global</small><h2 class="titular">Por descubrir</h2><p>Registra tu primera serie y KYZEN calcula tu rango.</p></div></div><button class="boton principal" data-accion="pestana" data-valor="bitacora">Registrar mi primera serie</button></section>`;
  const s = g.siguiente;
  return `<section class="tarjeta" id="rango-global" data-rango="${g.rango.id}"><div class="global">${logo(g.rango.id, 104)}<div><small>Rango Global</small><h2 class="titular">${esc(g.nombre)}</h2><small>${g.registrados < 3 ? `Llevas ${g.registrados} de los 3 grupos musculares que lo completan.` : 'Promedio de tus 3 grupos más fuertes.'}</small></div></div>
    ${s ? `${barra(avance(g.puntaje), `Avance a ${s.nombre}`)}<small>Camino a <strong>${esc(s.nombre)}</strong></small><p class="aviso">${s.ejercicioId ? `Lo que más te acerca: en <strong>${esc(nombre(s.ejercicioId))}</strong> (${esc(s.grupo)}), ${falta(s)}.` : `Lo que más te acerca: registra un ejercicio de <strong>${esc(s.grupo)}</strong>.`}</p>` : '<p class="aviso">🏆 Llegaste a la cima: Élite KYZEN.</p>'}</section>`;
}

function tarjetaMapa({ grupos }) {
  const g = grupos.find((x) => x.id === grupoActivo);
  const m = g.mejor;
  return `<section class="tarjeta" id="mapa"><h2>Mapa muscular</h2>${silueta(grupos, grupoActivo)}
    <div class="grupos-fuerza">${grupos.map((x) => `<button data-accion="grupo-fuerza" data-valor="${x.id}" aria-pressed="${x.id === grupoActivo}" style="--rango:${x.rango?.color ?? 'var(--borde)'}"><i aria-hidden="true"></i><span><strong>${esc(x.nombre)}</strong><small>${esc(x.nombreRango ?? 'Sin registro')}</small></span></button>`).join('')}</div>
    <div class="aviso" id="detalle-grupo">${m ? `<strong>${esc(g.nombre)}: ${esc(g.nombreRango)}</strong><br>Tu mejor marca: ${esc(nombre(m.ejercicioId))}, ${esc(carga(m))} (${esc(fechaCorta(m.fecha))}).<br>${m.siguiente ? `Para ${esc(m.siguiente.nombre)} te faltan ${falta(m.siguiente)}.` : 'Estás en el rango más alto.'}` : `<strong>${esc(g.nombre)}: sin registro</strong><br>Registra un ejercicio de este grupo${esPro() || estado.fuerza.elegidos.length < LIMITES.rankeados ? '' : ' y elígelo entre tus 3 rankeados'} para pintarlo.`}</div></section>`;
}
acciones['grupo-fuerza'] = (el) => { grupoActivo = el.dataset.valor; pintar(); };

// ---------- Ejercicios rankeados ----------
function tarjetaRankeados({ ejercicios }) {
  const { elegidos } = estado.fuerza;
  const fila = (id, m) => `<li class="fila"><button class="enlace crece" data-accion="elegir" data-valor="${esc(id)}">${esc(nombre(id))}<br><small>${m ? `${esc(carga(m))}${m.siguiente ? ` · ${esc(m.siguiente.nombre)}: +${num(m.siguiente.kg, 1)} kg${m.siguiente.reps ? ` o +${m.siguiente.reps} reps` : ''}` : ''}` : 'Sin registro'}</small></button>${m ? insignia(m) : ''}</li>`;
  const deId = (id) => ejercicios.find((m) => m.ejercicioId === id);
  if (esPro()) return `<section class="tarjeta" id="rankeados"><div class="fila"><h2>Tus ejercicios</h2><span class="chip">${ejercicios.length} de ${EJERCICIOS.length}</span></div>
    ${ejercicios.length ? `<ul class="lista">${ejercicios.slice(0, 8).map((m) => fila(m.ejercicioId, m)).join('')}</ul>${ejercicios.length > 8 ? `<details id="r-todos"><summary>Ver los ${ejercicios.length}</summary><ul class="lista">${ejercicios.slice(8).map((m) => fila(m.ejercicioId, m)).join('')}</ul></details>` : ''}` : '<p>Se rankean solos conforme los registras en tu bitácora.</p>'}</section>`;
  return `<section class="tarjeta" id="rankeados"><div class="fila"><h2>Tus 3 ejercicios rankeados</h2><span class="chip">${elegidos.length} de ${LIMITES.rankeados}</span></div>
    ${elegidos.length ? `<ul class="lista">${elegidos.map((id) => fila(id, deId(id))).join('')}</ul>` : '<p>Serán los 3 primeros que registres. Luego puedes cambiarlos.</p>'}
    <button class="boton" data-accion="elegir-rankeados">Elegir mis 3</button>
    <button class="boton pro" data-accion="ir" data-valor="pro">Rankear los ${EJERCICIOS.length} con KYZEN PRO</button><small>Tu bitácora y tu historial guardan todos tus ejercicios, también en Gratis.</small></section>`;
}
acciones['elegir-rankeados'] = () => {
  const selector = (i) => `<label>Ejercicio ${i + 1}<select id="rk-${i}" name="e${i}"><option value="">Ninguno</option>${porGrupo(estado.fuerza.elegidos[i])}</select></label>`;
  abrirHoja('Tus 3 ejercicios', `<p>Elige uno de cada zona para un rango más completo.</p><form data-enviar="rankeados">${[0, 1, 2].map(selector).join('')}<button class="boton principal">Guardar</button></form>`);
};
envios.rankeados = (d) => { cerrarHoja(); cambiar(() => { estado.fuerza.elegidos = [...new Set([d.e0, d.e1, d.e2].filter((id) => ej(id)))]; }, { mensaje: 'Ejercicios actualizados' }); };
const porGrupo = (activo) => GRUPOS.map((g) => `<optgroup label="${esc(g)}">${opciones(EJERCICIOS.filter((e) => e.grupo === g).map((e) => [e.id, e.nombre]), activo)}</optgroup>`).join('');

// ---------- Comparación avanzada (PRO) ----------
function tarjetaComparativa({ grupos }) {
  const l = comparativa(grupos);
  return `<section class="tarjeta" id="comparativa"><h2>Comparación muscular</h2>${l.length ? l.map((c) => `<div><h3>${esc(c.titulo)}</h3>${[c.a, c.b].map((x) => `<div class="fila"><small>${esc(x.nombre)}</small><small class="numero">${num(x.puntaje, 1)} / 24</small></div>${barra((x.puntaje / 24) * 100, x.nombre)}`).join('')}<small>${esc(c.texto)}</small></div>`).join('') : '<p>Registra ejercicios de empuje, jalón y pierna para comparar tu equilibrio.</p>'}</section>`;
}

// ---------- Simulador ----------
const tarjetaSimulador = () => { const u = unidad(simulado.ejercicio); return `<section class="tarjeta" id="simulador"><h2>¿Qué rango soy?</h2><p>Prueba una serie sin guardarla.</p>
  <form data-enviar="simular"><label>Ejercicio<select id="sim-ejercicio" name="ejercicio" data-cambio="simulado">${porGrupo(simulado.ejercicio)}</select></label>
    <div class="campos"><label>${{ total: 'Peso (kg)', mancuerna: 'Kg por mancuerna', corporal: 'Lastre (kg)' }[u]}<input id="sim-peso" name="peso" type="number" inputmode="decimal" min="0" max="1000" step="any" required value="${u === 'corporal' ? 0 : ''}"></label><label>Repeticiones<input id="sim-reps" name="reps" type="number" inputmode="numeric" min="1" max="1000" required></label><label>Tu peso (kg)<input id="sim-cuerpo" name="cuerpo" type="number" inputmode="decimal" min="25" max="350" step="any" required value="${estado.perfil.peso ?? ''}"></label></div>
    <button class="boton principal">Ver mi rango</button></form><div id="sim-resultado" aria-live="polite">${simulado.html}</div></section>`; };
cambios.simulado = (el) => { simulado = { ejercicio: el.value, html: '' }; pintar({ limpio: true }); $('#simulador').scrollIntoView({ block: 'nearest' }); };
envios.simular = (d) => {
  const x = evaluar({ ejercicioId: d.ejercicio, peso: Number(d.peso), reps: Math.round(Number(d.reps)) }, { ...estado.perfil, peso: Number(d.cuerpo) });
  simulado.html = x ? `<div class="global aviso">${logo(x.rango.id, 76)}<div><strong class="titular">${esc(x.nombre)}</strong><br><small>Fuerza estimada: ${num(x.fuerza, 1)} kg.${x.siguiente ? ` Para ${esc(x.siguiente.nombre)}: ${falta(x.siguiente)}.` : ' Es el rango más alto.'}</small></div></div>` : '<p class="aviso">Escribe un peso mayor que cero.</p>';
  $('#sim-resultado').innerHTML = simulado.html;
};

const tarjetaEscala = (g) => `<section class="tarjeta" id="escala"><h2>Los 9 rangos</h2><ol class="escala">${RANGOS.map((r) => `<li${g?.rango.id === r.id ? ' aria-current="true"' : ''}>${logo(r.id, 46, { decorativo: true })}<small>${esc(r.nombre)}</small></li>`).join('')}</ol>
  <small>Cada rango tiene divisiones I, II y III; Élite KYZEN es el Top 1 %. Se calcula con tu fuerza máxima estimada, tu peso corporal y tu sexo, según tablas públicas de fuerza. Es una referencia para motivarte, no una medición exacta: no necesitas probar tu máximo.</small></section>`;
