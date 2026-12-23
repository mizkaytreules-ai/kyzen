// Rutinas rápidas guiadas: movilidad, HIIT y core.
import { estado, darXP, xpDe } from '../almacen.js';
import { RAPIDAS } from '../datos/rapidas.js';
import { claveFecha } from '../logica/fechas.js';
import { acciones, cambiar, pintar, marcarHabito, iniciarReloj, detenerReloj } from '../nucleo.js';
import { esc, segmentos, abrirHoja, cerrarHoja } from '../ui.js';

const XP = 20;
let tipo = 'movilidad';
const AVISO = { hiit: 'Ve a un ritmo en el que puedas decir frases cortas. Si te mareas o te duele el pecho, detente y pide ayuda.', core: 'Mantén la espalda cómoda. Si duele, detente.', movilidad: 'Estira hasta sentir tensión suave, nunca dolor.' };

export function tarjetaRapidas() {
  const l = RAPIDAS.filter((r) => r.tipo === tipo && !r.evita.some((x) => estado.perfil.restricciones.includes(x)));
  return `<section class="tarjeta" id="rapidas"><h2>Rutinas rápidas</h2>${segmentos('rapida-tipo', [['movilidad', 'Movilidad'], ['hiit', 'HIIT'], ['core', 'Core']], tipo)}
    <ul class="lista">${l.map((r) => `<li><button class="enlace" style="width:100%" data-accion="rapida" data-valor="${esc(r.id)}">${esc(r.icono)} ${esc(r.nombre)}<br><small>${r.minutos} min · ${r.pasos.length} ejercicios · sin material</small></button></li>`).join('')}</ul></section>`;
}
acciones['rapida-tipo'] = (el) => { tipo = el.dataset.valor; pintar(); };
/** La opción más breve y suave que respeta sus cuidados: basta para un día en Modo Supervivencia. */
export const rapidaCorta = () => RAPIDAS.filter((r) => r.tipo === 'movilidad' && !r.evita.some((x) => estado.perfil.restricciones.includes(x))).reduce((a, b) => (b.minutos < a.minutos ? b : a));
const buscar = (id) => RAPIDAS.find((r) => r.id === id);
acciones.rapida = (el) => {
  const r = buscar(el.dataset.valor);
  abrirHoja(r.nombre, `<span class="chip">${r.minutos} min · guiada con sonido</span><ol class="tecnica">${r.pasos.map((p) => `<li><strong>${esc(p.nombre)}</strong> · ${p.segundos} s<br><small>${esc(p.nota)}</small></li>`).join('')}</ol>
    <p class="aviso">${AVISO[r.tipo]}</p><button class="boton principal" data-accion="empezar-rapida" data-valor="${esc(r.id)}">Empezar · +${xpDe(XP)} XP al terminar</button>`);
};
acciones['empezar-rapida'] = (el) => {
  const r = buscar(el.dataset.valor);
  cerrarHoja();
  // Cada paso y su descanso son un tramo; al terminar uno arranca el siguiente.
  const tramos = r.pasos.flatMap((p, i) => {
    const sigue = r.pasos[i + 1];
    return [[p.segundos, `${i + 1} de ${r.pasos.length} · ${p.nombre}. ${p.nota}`], ...(p.descanso && sigue ? [[p.descanso, `Descansa · sigue ${sigue.nombre}`]] : [])];
  });
  const seguir = (i) => {
    if (i < tramos.length) { iniciarReloj(...tramos[i], () => seguir(i + 1)); return; }
    detenerReloj();
    cambiar(() => darXP('rapida', XP) + (r.tipo === 'movilidad' ? 0 : marcarHabito('entrenar', 'hecho', claveFecha())), { mensaje: `${r.nombre}: completada` });
  };
  iniciarReloj(5, `Prepárate · ${r.pasos[0].nombre}`, () => seguir(0));
};
