// Ficha de un ejercicio: ilustración animada, video, técnica y reemplazos.
import { estado } from '../almacen.js';
import { EJERCICIOS } from '../datos/ejercicios.js';
import { ESTANDARES } from '../datos/estandares.js';
import { VIDEOS_EJERCICIOS } from '../datos/videos.js';
import { reemplazos } from '../logica/entrenos.js';
import { acciones, abierta, candado, protegida } from '../nucleo.js';
import { esc, num, abrirHoja, botonVideo } from '../ui.js';
import { ilustracion } from '../figuras.js';

export const EQUIPO = { gym: 'Gimnasio', mancuernas: 'Mancuernas', corporal: 'Peso corporal' };
export const ej = (id) => EJERCICIOS.find((e) => e.id === id);
export const nombre = (id) => ej(id)?.nombre ?? id;
export const unidad = (id) => ESTANDARES[id]?.unidad ?? 'total';
/** "60 kg × 8", "2 × 12.5 kg × 8" si es por mancuerna, "+10 kg × 5" con lastre o "15 reps". */
export function carga({ ejercicioId, peso, reps }, id = ejercicioId) {
  if (!peso) return `${reps} reps`;
  const u = unidad(id);
  return `${u === 'corporal' ? '+' : ''}${num(peso, 2)} kg${u === 'mancuerna' ? ' c/u' : ''} × ${reps}`;
}

const lista = (l, orden) => `<${orden ? 'ol' : 'ul'} class="tecnica">${l.map((t) => `<li>${esc(t)}</li>`).join('')}</${orden ? 'ol' : 'ul'}>`;
function ficha(e) {
  const completa = abierta('tecnica');
  return `<span class="chip">${esc(e.grupo)} · ${EQUIPO[e.equipo]}</span>${ilustracion(e)}
    ${botonVideo('Ver video de técnica correcta', VIDEOS_EJERCICIOS[e.id], `${e.nombre} técnica correcta`)}
    ${completa ? `<h3>Alineación</h3>${lista(e.tecnica, true)}<h3>Errores a evitar</h3>${lista(e.errores)}<h3>Para mejorar</h3>${lista(e.tips)}` : `<h3>Lo esencial</h3>${lista([e.tecnica[0]])}`}
    <p class="aviso">Usa un peso que controles. Si sientes dolor articular o punzante, detente y cambia de ejercicio.</p>${completa ? '' : candado('tecnica')}
    <div class="grupo"><button class="boton principal crece" data-accion="elegir" data-valor="${e.id}">Registrar en mi bitácora</button><button class="boton" data-accion="reemplazar" data-valor="${e.id}">${abierta('reemplazos') ? '' : '🔒 '}Reemplazos</button></div>`;
}
acciones.ficha = (el) => { const e = ej(el.dataset.valor); abrirHoja(e.nombre, ficha(e)); };
acciones.reemplazar = protegida('reemplazos', (el) => {
  const id = el.dataset.valor;
  const zonas = estado.perfil.restricciones.filter((r) => ['rodilla', 'hombro', 'espalda'].includes(r));
  abrirHoja(`En lugar de ${nombre(id)}`, `<ul class="lista">${reemplazos(id).map((e) => `<li class="fila"><button class="enlace crece" data-accion="ficha" data-valor="${e.id}">${esc(e.nombre)}<br><small>${esc(e.grupo)} · ${EQUIPO[e.equipo]}</small></button><button class="boton" data-accion="elegir" data-valor="${e.id}">Usar</button></li>`).join('')}</ul>${zonas.length ? `<small>Cuida tu ${esc(zonas.join(', '))}: elige el que no te moleste.</small>` : ''}`);
});
