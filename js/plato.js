// Imagen de un platillo: foto real de referencia encima de un dibujo SVG propio, que queda visible si la foto falta.
import { FOTOS_COMIDA } from './datos/fotos-comida.js';
import { esc } from './ui.js';

const COLORES = [['espinac|nopal|lechuga|brocoli|calabac|chilaquiles verdes|aguacate|guacamole|ejote|pepino', '#5fae5a'], ['jitomate|roja|salsa|chile|betabel|fresa|sandia', '#d9503f'], ['zanahoria|papaya|camote|naranja|mango|calabaza', '#ef9138'], ['huevo|platano|elote|queso|panela|pina', '#f3c747'], ['frijol|lenteja|cacao|cafe|chocolate', '#7a4a35'], ['atun|sardina|pescado|tilapia', '#8fb0c4'], ['pollo|pavo|avena|arroz|yogur|leche|soya|tofu', '#ead9b5']];
const plano = (t) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

function dibujo(r) {
  const t = plano(`${r.nombre} ${r.ingredientes.join(' ')}`);
  const nombre = plano(r.nombre);
  const c = COLORES.filter(([k]) => new RegExp(k).test(t)).map(([, x]) => x).concat('#5fae5a', '#ead9b5', '#d9503f').slice(0, 4);
  const plato = '<ellipse cx="80" cy="66" rx="62" ry="34" fill="#fff" stroke="#c9c3d6" stroke-width="2"/><ellipse cx="80" cy="64" rx="47" ry="24" fill="#f4f1f8"/>';
  let comida;
  if (/licuado|batido|smoothie|agua de/.test(nombre)) comida = `<path d="M56 18h48l-7 78H63z" fill="#fff" stroke="#c9c3d6" stroke-width="2"/><path d="M59 36h42l-5.5 57h-31z" fill="${c[0]}"/><path d="M84 40 94 6" stroke="#6d3fe0" stroke-width="4"/>`;
  else if (/sopa|caldo|avena|yogur|crema|pozole/.test(nombre)) comida = `<path d="M22 46h116c0 34-24 52-58 52S22 80 22 46z" fill="#fff" stroke="#c9c3d6" stroke-width="2"/><ellipse cx="80" cy="46" rx="58" ry="15" fill="${c[0]}" stroke="#c9c3d6" stroke-width="2"/><circle cx="62" cy="45" r="6" fill="${c[1]}"/><circle cx="84" cy="49" r="7" fill="${c[2]}"/><circle cx="102" cy="43" r="5" fill="${c[3]}"/>`;
  else if (/taco|tostada|quesadilla|enfrijolada|burrito|torta|sandwich|mollete|sincronizada/.test(nombre)) comida = `${plato}${[44, 72, 100].map((x) => `<path d="M${x - 16} 72a18 20 0 0 1 36 0z" fill="#ecc76a" stroke="#c99a3a" stroke-width="2"/><path d="M${x - 10} 55q12-13 24 0" fill="none" stroke="${c[0]}" stroke-width="5"/><circle cx="${x + 2}" cy="54" r="3.5" fill="${c[1]}"/>`).join('')}`;
  else comida = `${plato}<ellipse cx="64" cy="60" rx="21" ry="12" fill="${c[0]}"/><ellipse cx="96" cy="58" rx="19" ry="11" fill="${c[1]}"/><ellipse cx="80" cy="73" rx="24" ry="9" fill="${c[2]}"/><circle cx="72" cy="57" r="4" fill="${c[3]}"/><circle cx="92" cy="70" r="3.5" fill="${c[3]}"/>`;
  return `<svg viewBox="0 0 160 108" preserveAspectRatio="xMidYMid slice" aria-hidden="true">${comida}</svg>`;
}
export const urlFoto = (id) => `comidas/${id}.webp`;
export const plato = (r, { grande = false } = {}) => `<span class="plato${grande ? ' grande-foto' : ''}">${dibujo(r)}${FOTOS_COMIDA[r.id] ? `<img data-plato src="${urlFoto(r.id)}" alt="${grande ? esc(r.nombre) : ''}" loading="lazy" decoding="async" width="480" height="360">` : ''}</span>`;
/** Autor y licencia de la foto, siempre a la vista en la receta. */
export function creditoFoto(id) {
  const f = FOTOS_COMIDA[id];
  return f ? `<small class="credito">Foto de referencia: ${esc(f.autor)}, <a href="${esc(f.licenciaUrl)}" target="_blank" rel="noopener">${esc(f.licencia)}</a>, vía <a href="${esc(f.origen)}" target="_blank" rel="noopener">Wikimedia Commons</a> (recortada). Tu platillo puede verse distinto.</small>` : '<small class="credito">Ilustración de KYZEN.</small>';
}
// Sin foto (sin conexión la primera vez, por ejemplo) queda el dibujo.
document.addEventListener('error', (e) => { if (e.target.matches?.('img[data-plato]')) e.target.remove(); }, true);
