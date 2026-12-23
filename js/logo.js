// Emblema de KYZEN: una K afilada que también es un rostro. El asta es la nuca, el brazo superior es la ceja
// que asciende y la pierna es la mandíbula; entre ambos, un ojo enfocado. El acabado cambia con el rango.
const ACABADOS = {
  //          placa (2)            borde (2)             trazo (3: luz, medio, sombra)         ojo (núcleo, halo)
  hierro: [['#2b3038', '#12151a'], ['#7f8894', '#3a4049'], ['#dfe4ea', '#99a2ae', '#59616d'], ['#ffffff', '#a9b4c2']],
  bronce: [['#33211a', '#140c09'], ['#d98f5f', '#6b3a1f'], ['#ffd3b0', '#d08551', '#7d4423'], ['#fff1e4', '#ff9d5c']],
  plata: [['#2a3140', '#0e121b'], ['#eef3fa', '#7c8aa0'], ['#ffffff', '#cbd6e4', '#8392a8'], ['#ffffff', '#b9dcff']],
  oro: [['#33270a', '#120d02'], ['#ffe28a', '#a96f05'], ['#fff6cf', '#ffc933', '#b87905'], ['#fffbe8', '#ffd84d']],
  platino: [['#0c2446', '#050d1d'], ['#8fe0ff', '#1b6bff'], ['#f2fbff', '#7fd0ff', '#2a78ff'], ['#ffffff', '#38b6ff']],
  esmeralda: [['#06301f', '#02110b'], ['#7dffc4', '#0c9a5c'], ['#eafff5', '#4fe6a0', '#0b9358'], ['#ffffff', '#2dffa0']],
  diamante: [['#1b2f63', '#070d24'], ['#d9f1ff', '#6b8dff'], ['#ffffff', '#b5e2ff', '#6d94ff'], ['#ffffff', '#8fd8ff']],
  campeon: [['#331a5e', '#0f0623'], ['#f0dcff', '#9a5bff'], ['#ffffff', '#dcbcff', '#8e55f5'], ['#ffffff', '#d59bff']],
  elite: [['#122a4a', '#0a0620'], ['#a8f6ff', '#ff7ecb'], ['#ffffff', '#c9f7ff', '#d58bff'], ['#ffffff', '#7ff0ff']],
};
export const NIVEL_LOGO = Object.keys(ACABADOS);
const HEXAGONO = 'M32 5.5 55 18.5v27L32 58.5 9 45.5v-27z';
const estrella = (x, y, r, i) => `<path class="chispa" style="animation-delay:${i * 0.45}s" fill="#fff" stroke="#7aa7e8" stroke-width=".5" d="M${x} ${y - r}L${x + r * 0.22} ${y - r * 0.22} ${x + r} ${y} ${x + r * 0.22} ${y + r * 0.22} ${x} ${y + r} ${x - r * 0.22} ${y + r * 0.22} ${x - r} ${y} ${x - r * 0.22} ${y - r * 0.22}z"/>`;
let n = 0;

/** Emblema en SVG. `rango` es uno de los 9 rangos de fuerza; `plano` lo dibuja sin placa. */
export function logo(rango = 'hierro', tam = 44, { decorativo = false } = {}) {
  const id = ACABADOS[rango] ? rango : 'hierro';
  const grado = NIVEL_LOGO.indexOf(id);
  const [placa, borde, trazo, ojo] = ACABADOS[id];
  const u = `lg${n++}`;
  const alas = grado >= 4 ? `<path fill="url(#${u}b)" d="M7 24 1 17.5v16L7 41zM57 24l6-6.5v16L57 41z"/>${grado >= 7 ? `<path fill="url(#${u}b)" opacity=".75" d="M7 44.5 2 38v9.5l6 5.5zM57 44.5l5-6.5v9.5l-6 5.5z"/>` : ''}` : '';
  const corona = grado >= 3 ? `<path fill="url(#${u}b)" d="${grado >= 7 ? 'M20 9 18.5.5l7 3.7L32-2.5l6.5 6.7 7-3.7L44 9 32 2.3z' : 'M23 7.3l1-5.3 4.6 2L32 0l3.4 4 4.6-2 1 5.3L32 2.3z'}"/>` : '';
  const facetas = grado >= 6 ? `<path fill="none" stroke="#fff" stroke-opacity=".28" stroke-width=".7" d="M32 5.5 20 24 9 18.5M20 24 9 45.5M20 24 32 58.5 44 40 55 45.5M44 40 55 18.5M32 5.5 44 40"/>` : '';
  const filos = grado >= 2 ? `<path fill="none" stroke="${borde[0]}" stroke-opacity=".5" stroke-width=".8" d="M32 9.8 51.2 20.7v22.6L32 54.2 12.8 43.3V20.7z"/>` : '';
  const chispas = grado >= 6 ? estrella(53, 11, 5, 0) + estrella(11, 50, 3.6, 1) + (grado >= 7 ? estrella(9, 13, 3.4, 2) : '') + (grado >= 8 ? estrella(55, 52, 4.4, 3) : '') : '';
  return `<svg class="logo g${grado}" data-rango="${id}" width="${tam}" height="${tam}" viewBox="-1 -3 66 66" ${decorativo ? 'aria-hidden="true"' : 'role="img" aria-label="Emblema de KYZEN"'}>
    <defs><linearGradient id="${u}p" x1="0" y1="0" x2="0" y2="1"><stop stop-color="${placa[0]}"/><stop offset="1" stop-color="${placa[1]}"/></linearGradient>
    <linearGradient id="${u}b" x1="0" y1="0" x2="1" y2="1"><stop stop-color="${borde[0]}"/><stop offset="1" stop-color="${borde[1]}"/></linearGradient>
    <linearGradient id="${u}t" x1=".15" y1="1" x2=".85" y2="0"><stop stop-color="${trazo[2]}"/><stop offset=".5" stop-color="${trazo[1]}"/><stop offset="1" stop-color="${trazo[0]}"/></linearGradient>
    <radialGradient id="${u}o"><stop stop-color="${ojo[1]}" stop-opacity=".9"/><stop offset="1" stop-color="${ojo[1]}" stop-opacity="0"/></radialGradient></defs>
    ${alas}${corona}<path fill="url(#${u}p)" stroke="url(#${u}b)" stroke-width="2.6" stroke-linejoin="round" d="${HEXAGONO}"/>${filos}${facetas}
    <ellipse cx="42" cy="32" rx="13" ry="9" fill="url(#${u}o)" opacity="${0.35 + grado * 0.06}"/>
    <path fill="url(#${u}t)" d="M17 19.5 25 15v14.5l-2.5 3L25 36v13.5L17 45z"/>
    <path fill="url(#${u}t)" d="M27 31.5 40.5 16 38 13.2 51.5 11.8 50.8 25 47.8 21.4 35.5 31.2z"/>
    <path fill="url(#${u}t)" d="M27 34 35 33.8 40 39.5 47.5 40.5 43 50.5 37.5 47.3z"/>
    <path fill="${ojo[0]}" d="M37.5 33.2 49.5 27.5 47.3 33.2 42 35.6z"/>${chispas}</svg>`;
}
