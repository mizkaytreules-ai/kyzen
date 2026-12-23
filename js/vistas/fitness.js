// Pestaña Entreno: Bitácora, Rangos, Técnica y Comida.
import { EJERCICIOS, GRUPOS } from '../datos/ejercicios.js';
import { vistas, acciones, cambios, cabecera, pintar, abierta, candado } from '../nucleo.js';
import { $, esc, segmentos, opciones } from '../ui.js';
import { figuraFija } from '../figuras.js';
import { EQUIPO } from './ejercicio.js';
import { renderBitacora } from './bitacora.js';
import { renderRangos } from './rangos.js';
import { renderNutricion } from './nutricion.js';

let pestana = 'bitacora';
let busqueda = '';
let grupo = '';
const ANTERIORES = { entrenar: 'bitacora', nutricion: 'comida' }; // destinos de avisos y consejos
export const abrirPestana = (p) => { pestana = ANTERIORES[p] ?? p; };

const TITULOS = { bitacora: ['Entreno', 'Tu bitácora de fuerza'], rangos: ['Rangos de fuerza', 'De Hierro a Élite KYZEN'], tecnica: ['Guía de técnica', `${EJERCICIOS.length} ejercicios ilustrados`], comida: ['Comida', 'Come bien y barato'] };
vistas.fitness = {
  titulo: 'Entreno',
  render() {
    const cuerpo = { bitacora: renderBitacora, rangos: renderRangos, tecnica: renderTecnica, comida: renderNutricion }[pestana];
    return `${cabecera(...TITULOS[pestana])}<div class="todo">${segmentos('pestana', [['bitacora', 'Bitácora'], ['rangos', 'Rangos'], ['tecnica', 'Técnica'], ['comida', 'Comida']], pestana)}</div>${cuerpo()}`;
  },
};
acciones.pestana = (el) => { pestana = el.dataset.valor; pintar({ limpio: true }); };

const plano = (s) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
function items() {
  const q = plano(busqueda.trim());
  const l = EJERCICIOS.filter((e) => (!grupo || e.grupo === grupo) && plano(`${e.nombre} ${e.grupo} ${EQUIPO[e.equipo]}`).includes(q));
  return l.map((e) => `<li><button class="ejercicio" data-accion="ficha" data-valor="${e.id}">${figuraFija(e.id, 1)}<span class="crece"><strong>${esc(e.nombre)}</strong><br><small>${esc(e.grupo)} · ${EQUIPO[e.equipo]}</small></span><span aria-hidden="true">›</span></button></li>`).join('') || '<li><p>No hay ejercicios con esa búsqueda.</p></li>';
}
const renderTecnica = () => `<section class="tarjeta todo"><h2>Mira cómo se hace</h2><p>Cada ejercicio tiene su ilustración animada, que funciona sin internet, y un video.</p>
  ${abierta('tecnica') ? '' : candado('tecnica')}
  <div class="campos"><label>Buscar<input type="search" id="buscar" value="${esc(busqueda)}" placeholder="Sentadilla, mancuernas…"></label>
  <label>Grupo muscular<select id="t-grupo" data-cambio="grupo">${opciones([['', 'Todos'], ...GRUPOS.map((g) => [g, g])], grupo)}</select></label></div>
  <ul class="lista ejercicios" id="lista-ejercicios">${items()}</ul></section>`;
document.addEventListener('input', (e) => { if (e.target.id === 'buscar') { busqueda = e.target.value; $('#lista-ejercicios').innerHTML = items(); } });
cambios.grupo = (el) => { grupo = el.value; pintar({ limpio: true }); };
