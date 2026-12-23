// Silueta del cuerpo, de frente y de espalda. Cada grupo se pinta con el color de su rango y se puede tocar.
import { esc } from './ui.js';

// Se dibuja la mitad derecha de cada figura; la izquierda es su reflejo.
const CUERPO = 'M50 23L54.5 23Q54.5 30 58 32.5Q71 34.5 76 42Q80.5 49 81 60Q83.5 71 84.5 80Q88 93 87.5 106Q90.5 113 87.5 120Q83 124 81.5 116Q80.5 111 81 107Q76.5 94 75.5 81Q71.5 70 70.5 59Q69.5 75 66 88Q67 95 69 104Q73 124 67.5 150Q70 166 65 184L64.5 192Q68 200 66 202L55 202Q54 197 56 191Q53 172 54.5 152Q50.5 132 50.5 112L50 112z';
const FRENTE = {
  hombros: ['M65.5 35.5Q76 37.5 78.5 47Q79.8 53 78.8 58Q74.5 56.5 72.5 50Q71.5 42 65.5 35.5z'],
  pecho: ['M51 40Q58 36.5 65 38.5Q70.5 43 71 51Q67 58.5 59 58.5Q53 58.5 51 55.5z'],
  brazos: ['M72.5 57.5Q77 60 79.2 61Q82 70 82 78Q79 81 76.5 78.5Q72.5 68 72.5 57.5z', 'M77 82.5Q80 84 83.2 81.5Q86.5 93 85.8 104.5L82.2 105Q78 93 77 82.5z'],
  core: ['M51 60.5Q56 61.5 58.5 61L58.5 69L51 69z', 'M51 71L58.5 71L58.5 79.5L51 79.5z', 'M51 81.5L58.5 81.5Q58.5 92 55.5 103L51 106z', 'M60.5 61.5Q66 60.5 68.8 57.5Q68.5 74 64.5 88Q65 95 66 100L58.5 104Q61 90 60.5 61.5z'],
  piernas: ['M67.5 105Q71.5 124 66.5 145Q63.5 147 62 143Q64.5 122 61 109z', 'M59.5 109.5Q63.2 126 60.5 146Q57.5 150 56 146Q52.5 130 52 114Q56 113.5 59.5 109.5z', 'M56.5 155Q59 157 59.5 160Q60.5 172 58.8 184Q55.5 170 56.5 155z', 'M61.5 156Q65.5 154 66.3 160Q67.5 172 62 185Q63 170 61.5 156z'],
};
const ESPALDA = {
  hombros: FRENTE.hombros,
  espalda: ['M50.8 25.5L53.5 25.5Q54 32 58 34.5Q63 36 66.5 40Q61 44 58.5 51Q55 60 50.8 68z', 'M69 45Q71 52 69.5 62Q68 77 62.5 84Q55 84 51.5 89L51.5 71Q57.5 61 60.5 52Q63.5 46 69 45z', 'M51.5 92Q56 87 62.5 87.5Q64.5 94 65 99Q58 97 51.5 102z'],
  brazos: FRENTE.brazos,
  piernas: ['M51.5 105.5Q58 98.5 66 103Q70.5 112 68.5 121Q62 127 54.5 124Q51.5 119 51.5 105.5z', 'M61.5 128Q66 127 69.5 124Q70 138 66 149Q63 151 62.2 147Q62.5 137 61.5 128z', 'M53.2 127Q57 128.5 59.8 128Q61.5 138 60.2 148Q58 152 56.2 148Q53.5 138 53.2 127z', 'M61.8 154Q66 153.5 67 161Q67.5 171 62.5 178Q61.2 168 61.8 154z', 'M56 155Q59 152.5 60 156Q60.8 168 59.5 177Q55 170 56 155z'],
};
const ESPEJO = 'transform="matrix(-1 0 0 1 100 0)"';

function lado(titulo, musculos, porId, activo) {
  return `<figure><svg viewBox="8 0 84 206" role="group" aria-label="Cuerpo de ${titulo}"><g class="base"><ellipse cx="50" cy="13" rx="8.8" ry="11"/><path d="${CUERPO}"/><path d="${CUERPO}" ${ESPEJO}/></g>
    ${Object.entries(musculos).map(([id, trazos]) => { const g = porId[id]; const d = trazos.map((t) => `<path d="${t}"/>`).join('');
    return `<g class="musculo${g.rango ? '' : ' vacio'}" data-accion="grupo-fuerza" data-valor="${id}" role="button" tabindex="0" aria-pressed="${id === activo}" aria-label="${esc(g.nombre)}: ${esc(g.nombreRango ?? 'sin registro')}"${g.rango ? ` style="--rango:${g.rango.color}"` : ''}>${d}<g ${ESPEJO}>${d}</g></g>`; }).join('')}
  </svg><figcaption>${titulo === 'frente' ? 'Frente' : 'Espalda'}</figcaption></figure>`;
}

/** `grupos` viene de rangosDe(); `activo` es el id del grupo elegido. */
export function silueta(grupos, activo) {
  const porId = Object.fromEntries(grupos.map((g) => [g.id, g]));
  return `<div class="silueta">${lado('frente', FRENTE, porId, activo)}${lado('espalda', ESPALDA, porId, activo)}</div>`;
}
