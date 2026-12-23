// Preguntas con opciones y respuesta abierta, compartidas por la bienvenida y el perfil.
import { estado } from '../almacen.js';
import { INGREDIENTES, GUSTOS, DESPENSA_COMUN } from '../datos/despensa.js';
import { OBJETIVOS } from '../logica/plan.js';
import { acciones, envios, cambiar } from '../nucleo.js';
import { $, $$, esc, toast, abrirHoja, cerrarHoja } from '../ui.js';

export const RESTRICCIONES_COMIDA = [['vegetariana', 'Vegetariana'], ['sin-lacteos', 'Sin lácteos'], ['sin-gluten', 'Sin gluten'], ['sin-cacahuate', 'Sin cacahuate ni nueces'], ['sin-mariscos', 'Sin pescado ni mariscos']];
export const RESTRICCIONES_CUERPO = [['rodilla', 'Cuidar rodilla'], ['hombro', 'Cuidar hombro'], ['espalda', 'Cuidar espalda']];
const PRESUPUESTOS = [['bajo', 'Hasta $20'], ['medio', 'Hasta $35'], ['libre', 'Sin límite']];

export const nombreObjetivo = (p) => (p.objetivo === 'otro' ? p.objetivoOtro : OBJETIVOS.find(([id]) => id === p.objetivo)?.[1]) || 'Tu objetivo';

/**
 * Grupo de opciones. `activos` es un valor (radio) o una lista (casillas).
 * Con `otro` agrega "Otro (Escribir mi opción)", que despliega un campo `<nombre>Otro`.
 */
export function grupo(nombre, titulo, pares, activos, { otro = null, enLinea = false, ayuda = 'Escribe tu respuesta', maximo = 200 } = {}) {
  const varios = Array.isArray(activos);
  const marcado = (v) => (varios ? activos.includes(v) : v === activos);
  const opcion = (v, t, d, clase = '') => `<label class="eleccion ${clase}"><input type="${varios ? 'checkbox' : 'radio'}" name="${nombre}" value="${esc(v)}" ${marcado(v) ? 'checked' : ''}><span><strong>${esc(t)}</strong>${d ? `<br><small>${esc(d)}</small>` : ''}</span></label>`;
  return `<fieldset class="${enLinea ? `enlinea ${pares.length > 3 ? 'dos' : ''}` : ''}"><legend>${esc(titulo)}</legend>${pares.map(([v, t, d]) => opcion(v, t, d)).join('')}
    ${otro === null ? '' : `${opcion('otro', 'Otro (Escribir mi opción)', '', 'entera')}<input class="texto-otro" id="o-${nombre}" name="${nombre}Otro" maxlength="${maximo}" value="${esc(otro)}" placeholder="${esc(ayuda)}" aria-label="${esc(titulo)}: escribe tu opción">`}</fieldset>`;
}

/** Comprueba que cada pregunta tenga respuesta y que todo "Otro" elegido tenga texto. */
export function completo(form) {
  for (const fs of $$('fieldset', form)) {
    if ($('[type="radio"]', fs) && !$(':checked', fs)) { toast(`Falta responder: ${$('legend', fs).textContent}`, 'error'); fs.scrollIntoView({ block: 'center' }); return false; }
    const campo = $('.texto-otro', fs);
    if (campo && $('[value="otro"]', fs).checked && !campo.value.trim()) { toast('Escribe tu opción en el campo "Otro"', 'error'); campo.focus(); return false; }
  }
  return true;
}
export const marcados = (form, nombre) => $$(`[name="${nombre}"]:checked`, form).map((c) => c.value).filter((v) => v !== 'otro');
/** Texto de "Otro" solo si la opción sigue elegida. */
export const textoOtro = (form, nombre) => ($(`[name="${nombre}"][value="otro"]`, form).checked ? $(`[name="${nombre}Otro"]`, form).value.trim() : '');
export const conOtro = (lista, texto) => (texto ? [...lista, 'otro'] : lista);

export function camposAlimentacion() {
  const a = estado.alimentacion;
  const p = estado.perfil;
  const comunes = DESPENSA_COMUN.map((id) => INGREDIENTES.find((x) => x.id === id)).map((x) => [x.id, x.nombre]);
  return `${grupo('gustos', '¿Qué comidas y snacks te gustan más?', GUSTOS.map((g) => [g.id, g.nombre]), conOtro(a.gustos, a.gustosOtro), { otro: a.gustosOtro, enLinea: true, ayuda: 'Mis platillos favoritos: pozole, chilaquiles…', maximo: 300 })}
    <label>¿Qué alimentos NO te gustan o evitas?<textarea id="o-evita" name="evita" maxlength="300" placeholder="Mariscos, cebolla, leche…">${esc(a.evita)}</textarea></label>
    ${grupo('comida', '¿Tienes alguna restricción de alimentos?', RESTRICCIONES_COMIDA, conOtro(p.restricciones, p.restriccionesOtro), { otro: p.restriccionesOtro, enLinea: true, ayuda: 'Alergia a la piña, no como puerco…' })}
    ${grupo('despensa', '¿Qué ingredientes sueles tener en casa?', comunes, conOtro(a.despensa, a.despensaOtro), { otro: a.despensaOtro, enLinea: true, ayuda: 'Lentejas, nopales, soya…', maximo: 300 })}
    ${grupo('presupuesto', '¿Cuánto quieres gastar por comida?', PRESUPUESTOS, a.presupuesto, { otro: a.presupuestoOtro, enLinea: true, ayuda: 'Por ejemplo: 50 pesos' })}
    <small>Si tienes una alergia, revisa siempre los ingredientes y etiquetas: KYZEN filtra por nombre y puede equivocarse.</small>`;
}
export function guardarAlimentacion(form) {
  const de = (n) => $(`[name="${n}"]:checked`, form)?.value;
  estado.alimentacion = {
    gustos: marcados(form, 'gustos'), gustosOtro: textoOtro(form, 'gustos'), evita: $('[name="evita"]', form).value.trim(),
    despensa: marcados(form, 'despensa'), despensaOtro: textoOtro(form, 'despensa'),
    presupuesto: de('presupuesto'), presupuestoOtro: textoOtro(form, 'presupuesto'),
  };
  const cuerpo = estado.perfil.restricciones.filter((r) => RESTRICCIONES_CUERPO.some(([id]) => id === r));
  estado.perfil.restricciones = [...cuerpo, ...marcados(form, 'comida')];
  estado.perfil.restriccionesOtro = textoOtro(form, 'comida');
}

acciones.gustos = () => abrirHoja('Mis gustos y despensa', `<form data-enviar="gustos">${camposAlimentacion()}<button class="boton principal">Guardar</button></form>`);
envios.gustos = (d, f) => {
  if (!completo(f)) return;
  guardarAlimentacion(f);
  cerrarHoja();
  cambiar(() => {}, { mensaje: 'Gustos guardados' });
};
