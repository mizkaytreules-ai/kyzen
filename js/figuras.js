// Ilustraciones animadas de los ejercicios. Cada fase indica dónde van cadera, manos y pies; codos y rodillas se
// calculan (cinemática inversa), así el movimiento intermedio también es real. Todo es SVG propio y sin internet.
import { EJERCICIOS } from './datos/ejercicios.js';

const T = 40, BRAZO = [20, 19], PIERNA = [30, 29], PISO = 138;
const rad = (g) => (g * Math.PI) / 180;
const f = (n) => Math.round(n * 10) / 10;
const suma = ([x, y], g, l) => [x + Math.cos(rad(g)) * l, y + Math.sin(rad(g)) * l];
/** Dos segmentos de `a` a `b` con la articulación hacia `lado`. Si no alcanza, se estira en esa dirección. */
function doblar(a, b, [l1, l2], lado) {
  const d = Math.min(l1 + l2 - 0.2, Math.max(Math.abs(l1 - l2) + 0.5, Math.hypot(b[0] - a[0], b[1] - a[1])));
  const g = (Math.atan2(b[1] - a[1], b[0] - a[0]) * 180) / Math.PI;
  const c = (Math.acos(Math.min(1, Math.max(-1, (l1 * l1 + d * d - l2 * l2) / (2 * l1 * d)))) * 180) / Math.PI;
  return [a, suma(a, g + lado * c, l1), suma(a, g, d)];
}
const linea = (...p) => `M${p.map(([x, y]) => `${f(x)} ${f(y)}`).join('L')}`;
const disco = ([x, y], r) => `M${f(x - r)} ${f(y)}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0z`;
const pesa = (p, g) => { const a = suma(p, g, 7), b = suma(p, g + 180, 7); return `${linea(a, b)}${linea(suma(a, g + 90, 4.5), suma(a, g - 90, 4.5))}${linea(suma(b, g + 90, 4.5), suma(b, g - 90, 4.5))}`; };

// ---------- Cuerpo de lado (mira a la derecha) ----------
// c cadera · t ángulo del torso (-90 de pie) o h hombro · m mano · p pie · m2/p2 lado lejano · k/q sentido de codo y rodilla
function lado(e, x) {
  const c = x.c;
  const t = x.h ? (Math.atan2(x.h[1] - c[1], x.h[0] - c[0]) * 180) / Math.PI : x.t;
  const h = suma(c, t, T);
  const cabeza = suma(h, x.h && !e.x && !e.dorso || e.piso ? 180 : t + (x.g ?? 0), 15);
  const mano = (m) => (m.length === 3 ? suma(h, m[0], m[1]) : m); // [ángulo, distancia, 'p'] = polar desde el hombro
  const b = doblar(h, mano(x.m), BRAZO.map((n) => n * (x.zb ?? 1)), e.k ?? 1);
  const b2 = x.m2 ? doblar(h, mano(x.m2), BRAZO, e.k2 ?? e.k ?? 1) : null;
  const pierna = (p) => doblar(c, p, PIERNA, e.q ?? -1);
  const a = pierna(x.p), a2 = x.p2 ? pierna(x.p2) : null;
  const pie = (k, g) => linea(k[2], suma(k[2], g ?? 0, 8));
  const eje = suma(h, t + 180, 11);
  const frente = e.dorso ? 90 : -90; // hacia dónde mira el pecho respecto al torso
  const m = { Pecho: suma(eje, t - frente, 4), Espalda: suma(eje, t + frente, 4), Core: suma(suma(c, t, 12), t - frente, 3.5) };
  const g = {
    lejos: [a2 && ['mus', linea(a2[0], a2[1])], a2 && ['esp', linea(a2[1], a2[2])], a2 && ['pie', pie(a2, x.u2 ?? x.u)], b2 && ['bra', linea(b2[0], b2[1])], b2 && ['ant', linea(b2[1], b2[2])]],
    cerca: [['tor', linea(suma(c, t, 1), suma(h, t + 180, 1))], ['cab', disco(cabeza, 8.5)], ['mus', linea(a[0], a[1])], ['esp', linea(a[1], a[2])], ['pie', pie(a, x.u)], ['halo', linea(...b)], ['bra', linea(b[0], b[1])], ['ant', linea(b[1], b[2])]],
    musculo: { Pecho: disco(m.Pecho, 5), Espalda: disco(m.Espalda, 5.5), Core: disco(m.Core, 5), Hombros: disco(h, 5), 'Glúteos': disco(suma(c, t - frente + 180, 2.5), 6), Piernas: linea(suma(a[0], 0, 0), a[1]), 'Bíceps': linea(b[0], b[1]), 'Tríceps': linea(b[0], b[1]) }[e.grupo],
  };
  return { ...g, puntos: { cabeza, mano: b[2], mano2: b2?.[2], hombro: h, cadera: c, pie: a[2], codo: b[1] }, antebrazo: (Math.atan2(b[2][1] - b[1][1], b[2][0] - b[1][0]) * 180) / Math.PI };
}

// ---------- Cuerpo de frente (simétrico salvo `mi`) ----------
// y cadera · l largo visible del torso · m/p mano y pie derechos como [distancia al centro, y] · z escala de pierna
function frente(e, x) {
  const l = x.l ?? T, X = 100, hy = x.y - l;
  const espejo = (p) => [2 * X - p[0], p[1]];
  const mano = (m) => { const o = [X + 14, hy + 3]; return m.length === 3 ? suma(o, m[0], m[1]) : [X + m[0], m[1]]; };
  const der = doblar([X + 14, hy + 3], mano(x.m), BRAZO, e.k ?? -1);
  const izq = doblar([X + 14, hy + 3], mano(x.mi ?? x.m), BRAZO, e.k ?? -1).map(espejo);
  const z = x.z ?? 1;
  const p = doblar([X + 7, x.y], [X + x.p[0], x.p[1]], PIERNA.map((n) => n * z), e.q ?? -1);
  const pi = p.map(espejo);
  const pie = (k, s) => linea(k[2], [k[2][0] + 4 * s, k[2][1] + 3]);
  const M = { Pecho: [[8, 9], 5.5], Espalda: [[8, 13], 5.5], Hombros: [[14, 3], 5.5], 'Glúteos': [[8, l], 6] }[e.grupo];
  return {
    lejos: [],
    cerca: [['mus', linea(p[0], p[1])], ['mus', linea(pi[0], pi[1])], ['esp', linea(p[1], p[2])], ['esp', linea(pi[1], pi[2])], ['pie', pie(p, 1)], ['pie', pie(pi, -1)],
      ['caja', `M${X - 13} ${f(hy + 1)}L${X + 13} ${f(hy + 1)}L${X + 8} ${f(x.y)}L${X - 8} ${f(x.y)}z`], ['cab', disco([X, hy - 14 + (x.n ?? 0)], 8.5)], ['halo', linea(...der)], ['halo', linea(...izq)], ['bra', linea(der[0], der[1])], ['bra', linea(izq[0], izq[1])], ['ant', linea(der[1], der[2])], ['ant', linea(izq[1], izq[2])]],
    musculo: M ? disco([X + M[0][0], hy + M[0][1]], M[1]) + (e.uno ? '' : disco([X - M[0][0], hy + M[0][1]], M[1])) : '',
    puntos: { cabeza: [X, hy - 14], mano: der[2], mano2: izq[2], hombro: [X, hy], cadera: [X, x.y], pie: p[2], rodilla: p[1], rodilla2: pi[1] }, antebrazo: 90,
  };
}

// ---------- Equipo que se mueve con el cuerpo ----------
const apoyo = (r, e) => (e.en === 'cadera' ? [r.puntos.cadera[0] - 2, r.puntos.cadera[1] - 9] : r.puntos.mano);
const CARGA = {
  barra: (r, e) => [['disco', disco(apoyo(r, e), 12.5)], ['eje', disco(apoyo(r, e), 2.6)]],
  barraZ: (r) => [['disco', disco(r.puntos.mano, 8)], ['eje', disco(r.puntos.mano, 2.4)]],
  larga: (r) => [['hierro', linea([r.puntos.mano2[0] - 12, r.puntos.mano2[1]], [r.puntos.mano[0] + 12, r.puntos.mano[1]])]],
  pesa: (r, e) => [['hierro', pesa(apoyo(r, e), e.giro ?? 0)]],
  pesas: (r, e) => [['hierro', pesa(r.puntos.mano, e.giro ?? 0)], ...(r.puntos.mano2 ? [['hierro', pesa(r.puntos.mano2, e.giro ?? 0)]] : [])],
  asa: (r) => [['hierro', linea([r.puntos.mano[0], r.puntos.mano[1] - 5], [r.puntos.mano[0], r.puntos.mano[1] + 5])]],
  asas: (r) => ['mano', 'mano2'].map((k) => ['hierro', linea([r.puntos[k][0], r.puntos[k][1] - 4], [r.puntos[k][0], r.puntos[k][1] + 4])]),
  rodillo: (r) => [['disco', disco([r.puntos.pie[0] - 3, r.puntos.pie[1] + 6], 5)]],
  plataforma: (r) => [['hierro', linea(suma(r.puntos.pie, 47, 22), suma(r.puntos.pie, 227, 22))]],
  cojines: (r) => ['rodilla', 'rodilla2'].map((k, i) => ['cojin', linea([r.puntos[k][0] + (i ? -7 : 7), r.puntos[k][1] - 7], [r.puntos[k][0] + (i ? -7 : 7), r.puntos[k][1] + 7])]),
  toalla: (r) => [['hierro', linea([r.puntos.pie[0] - 7, PISO - 1], [r.puntos.pie[0] + 7, PISO - 1])]],
};

// ---------- Escenario fijo ----------
const banca = (x1, x2, y) => `<path class="mueble" d="M${x1} ${y}H${x2}"/><path class="pata" d="M${x1 + 8} ${y + 3}V${PISO}M${x2 - 8} ${y + 3}V${PISO}"/>`;
const caja = (x, y, w) => `<path class="bloque" d="M${x} ${y}h${w}V${PISO}h${-w}z"/>`;
const torre = (x, y) => `<path class="pata" d="M${x + 7} ${PISO}V${Math.min(y, 0) - 8}"/><circle class="polea" cx="${x}" cy="${y}" r="4.5"/>`;
const tabla = (x1, y1, x2, y2) => `<path class="mueble" d="M${x1} ${y1}L${x2} ${y2}"/>`;

const PLANA = banca(48, 124, 106);
const DE_PIE = { c: [100, 76], t: -90, p: [102, 134], p2: [97, 134] };
const ACOSTADO = { c: [112, 98], t: 180, p: [142, 134], p2: [138, 134] };
const EN_PISO = { p: [120, 134], p2: [116, 134] };
/** Cuerpo recto del tobillo al hombro. */
const recto = (p, h, m, otros = {}) => ({ p, h, c: [p[0] + (h[0] - p[0]) * 0.595, p[1] + (h[1] - p[1]) * 0.595], m, m2: m, p2: [p[0] + 3, p[1]], ...otros });
const lag = (y, m = 128) => recto([34, 128], [34 + Math.sqrt(99 ** 2 - (128 - y) ** 2), y], [m, 136], { u: 78 });
const alta = (y) => recto([36, 102], [36 + Math.sqrt(99 ** 2 - (102 - y) ** 2), y], [128, 136], { u: 78 });
const pica = { p: [70, 128], p2: [73, 128], u: 70, m: [146, 135], m2: [146, 135] };
const FRENTE_PIE = { y: 75.6, p: [11, 134] };
const FRENTE_SENTADO = { y: 104, p: [14, 134], z: 0.62 };

const FIGURAS = {
  'press-de-banca': { s: PLANA, x: 'barra', a: { ...ACOSTADO, m: [74, 60] }, b: { ...ACOSTADO, m: [84, 86] } },
  'press-con-mancuernas': { s: PLANA, x: 'pesa', a: { ...ACOSTADO, m: [74, 60] }, b: { ...ACOSTADO, m: [84, 87] } },
  lagartija: { dorso: 1, a: lag(98), b: lag(121) },
  'press-inclinado-en-maquina': { s: `${tabla(58, 66, 80, 114)}${tabla(76, 116, 100, 116)}<path class="pata" d="M84 118V138M60 72V138"/>`, x: 'asa', palanca: [30, 30], a: { c: [86, 108], t: -115, p: [124, 134], p2: [120, 134], m: [84, 76] }, b: { c: [86, 108], t: -115, p: [124, 134], p2: [120, 134], m: [101, 52] } },
  'press-inclinado-con-mancuernas': { s: `${tabla(54, 94, 98, 119)}${tabla(98, 119, 118, 119)}<path class="pata" d="M66 104V138M110 122V138"/>`, x: 'pesa', a: { c: [104, 110], t: -150, p: [140, 134], p2: [136, 134], m: [70, 52] }, b: { c: [104, 110], t: -150, p: [140, 134], p2: [136, 134], m: [84, 78] } },
  'lagartija-con-pies-elevados': { dorso: 1, s: caja(16, 111, 34), a: alta(98), b: alta(121) },
  'aperturas-en-polea': { v: 1, s: `${torre(8, 34)}<path class="pata" d="M185 138V-8"/><circle class="polea" cx="192" cy="34" r="4.5"/>`, x: 'asas', cables: [[192, 34], [8, 34]], a: { ...FRENTE_PIE, m: [51, 46] }, b: { ...FRENTE_PIE, m: [4, 60] } },
  'aperturas-en-piso': { v: 1, nota: 'Vista desde arriba', s: '<rect class="tapete" x="66" y="-4" width="68" height="140" rx="6"/>', sinPiso: 1, x: 'asas', a: { ...FRENTE_PIE, m: [6, 58] }, b: { ...FRENTE_PIE, m: [50, 46] } },
  'remo-sentado-en-polea': { s: `${banca(50, 100, 121)}${torre(178, 88)}<path class="bloque" d="M137 98h6v40h-6z"/>`, x: 'asa', cable: [178, 88], a: { c: [80, 112], t: -78, p: [132, 112], p2: [132, 114], u: -80, m: [124, 84] }, b: { c: [80, 112], t: -94, p: [132, 112], p2: [132, 114], u: -80, m: [94, 92] } },
  'remo-a-una-mano': { dorso: 1, s: banca(122, 184, 108), x: 'pesa', a: { c: [86, 80], t: -12, p: [90, 134], p2: [70, 134], m2: [140, 104], m: [126, 108] }, b: { c: [86, 80], t: -12, p: [90, 134], p2: [70, 134], m2: [140, 104], m: [108, 86] } },
  'remo-invertido': { s: '<path class="pata" d="M50 138V56M80 138V56"/><path class="barra-fija" d="M65 61h.1"/>', a: recto([160, 131], [67, 98], [65, 61], { u: -70, zb: 1 }), b: recto([160, 131], [76, 79], [66, 61], { u: -70, zb: 0.56 }) },
  'jalon-al-pecho': { v: 1, k: 1, s: `${banca(80, 120, 114)}<circle class="polea" cx="100" cy="-10" r="4.5"/>`, x: 'larga', cable: [100, -10], centro: 1, a: { ...FRENTE_SENTADO, m: [30, 32] }, b: { ...FRENTE_SENTADO, m: [27, 72] } },
  dominada: { v: 1, k: 1, s: '<path class="barra-larga" d="M50 3H150"/><path class="pata" d="M50 3V138M150 3V138"/>', a: { y: 80, m: [27, 3], p: [8, 129] }, b: { y: 53, m: [27, 3], p: [9, 103] } },
  'pullover-con-mancuerna': { s: PLANA, x: 'pesa', giro: 90, a: { ...ACOSTADO, m: [-85, 36, 'p'], m2: [-85, 36, 'p'] }, b: { ...ACOSTADO, m: [-165, 36, 'p'], m2: [-165, 36, 'p'] } },
  'jalon-de-brazos-rectos': { s: torre(158, -6), x: 'asa', cable: [158, -6], a: { c: [86, 78], t: -68, p: [92, 134], p2: [86, 134], m: [-22, 37, 'p'] }, b: { c: [86, 78], t: -72, p: [92, 134], p2: [86, 134], m: [84, 37, 'p'] } },
  'sentadilla-con-barra': { k: -1, x: 'barra', a: { ...DE_PIE, m: [91, 36] }, b: { c: [78, 106], t: -60, p: [102, 134], p2: [97, 134], m: [89, 70] } },
  'sentadilla-de-copa': { x: 'pesa', giro: 90, a: { ...DE_PIE, m: [112, 46], m2: [112, 46] }, b: { c: [82, 107], t: -72, p: [102, 134], p2: [97, 134], m: [107, 78], m2: [107, 78] } },
  'sentadilla-libre': { a: { ...DE_PIE, m: [104, 73], m2: [100, 73] }, b: { c: [80, 107], t: -62, p: [102, 134], p2: [97, 134], m: [136, 66], m2: [134, 68] } },
  'prensa-de-piernas': { s: `${tabla(30, 78, 66, 118)}${tabla(66, 120, 84, 120)}<path class="pata" d="M40 92V138M76 122V138M108 138L170 60"/>`, x: 'plataforma', a: { c: [72, 110], t: -134, p: [113, 69], p2: [115, 71], u: -133, m: [70, 112] }, b: { c: [72, 110], t: -134, p: [96, 84], p2: [98, 86], u: -133, m: [70, 112] } },
  'desplante-atras': { a: { c: [108, 76], t: -90, p: [112, 134], p2: [106, 134], m: [108, 70] }, b: { c: [94, 99], t: -88, p: [116, 134], p2: [60, 131], u2: 60, m: [102, 92] } },
  'desplante-con-mancuernas': { x: 'pesa', a: { c: [78, 76], t: -90, p: [82, 134], p2: [76, 134], m: [80, 74] }, b: { c: [100, 99], t: -88, p: [124, 134], p2: [66, 131], u2: 60, m: [102, 97] } },
  'curl-femoral-sentado': { s: `${tabla(68, 58, 74, 104)}${tabla(74, 107, 104, 107)}<path class="pata" d="M84 109V138M70 80V138"/><circle class="polea" cx="110" cy="98" r="3"/>`, x: 'rodillo', a: { c: [81, 98], t: -98, p: [139, 94], u: -80, m: [98, 94] }, b: { c: [81, 98], t: -98, p: [106, 128], u: 20, m: [98, 94] } },
  'curl-femoral-deslizante': { piso: 1, x: 'toalla', a: { h: [54, 130], c: [91, 114], p: [112, 133], p2: [109, 133], u: -60, m: [92.5, 133] }, b: { h: [54, 130], c: [93, 123], p: [149, 134], p2: [146, 134], u: -80, m: [92.5, 133] } },
  'empuje-de-cadera-con-barra': { s: caja(26, 101, 38), x: 'barra', en: 'cadera', a: { h: [58, 94], c: [84, 124], p: [126, 134], p2: [122, 134], m: [80, 114] }, b: { h: [58, 94], c: [98, 97], p: [126, 134], p2: [122, 134], m: [92, 88] } },
  'puente-con-mancuerna': { piso: 1, x: 'pesa', en: 'cadera', a: { h: [52, 130], c: [92, 130], ...EN_PISO, m: [86, 124] }, b: { h: [52, 130], c: [89, 114], ...EN_PISO, m: [84, 108] } },
  'puente-a-una-pierna': { a: { h: [52, 130], c: [92, 130], p: [120, 134], p2: [108, 96], u2: -20, m: [91, 133] }, b: { h: [52, 130], c: [89, 113], p: [120, 134], p2: [100, 76], u2: -20, m: [91, 133] } },
  'peso-muerto-rumano': { dorso: 0, x: 'barra', a: { ...DE_PIE, m: [107, 73] }, b: { c: [78, 82], t: -18, p: [100, 134], p2: [95, 134], m: [111, 106] } },
  'rumano-con-mancuernas': { x: 'pesa', a: { ...DE_PIE, m: [107, 73] }, b: { c: [78, 82], t: -18, p: [100, 134], p2: [95, 134], m: [111, 106] } },
  'bisagra-a-una-pierna': { a: { ...DE_PIE, m: [103, 74], m2: [99, 74] }, b: { c: [94, 78], t: -8, p: [100, 134], p2: [36, 74], u2: 80, m: [134, 110], m2: [130, 110] } },
  'abduccion-en-maquina': { v: 1, s: `${tabla(100, 52, 100, 104)}${banca(76, 124, 112)}`, x: 'cojines', a: { y: 102, m: [18, 98], p: [9, 134], z: 0.56 }, b: { y: 102, m: [18, 98], p: [36, 128], z: 0.78 } },
  'abduccion-lateral-acostado': { a: { c: [96, 128], t: 180, p2: [154, 131], p: [154, 124], m: [92, 122], m2: [18, 131], u: 0 }, b: { c: [96, 128], t: 180, p2: [154, 131], p: [142, 93], m: [92, 122], m2: [18, 131], u: -35 } },
  'press-militar': { x: 'barra', a: { ...DE_PIE, m: [111, 36] }, b: { ...DE_PIE, m: [102, -3] } },
  'press-sentado-con-mancuernas': { s: `${tabla(82, 58, 86, 110)}${banca(82, 116, 116)}`, x: 'pesa', a: { c: [96, 107], t: -93, p: [126, 134], p2: [122, 134], m: [104, 62] }, b: { c: [96, 107], t: -93, p: [126, 134], p2: [122, 134], m: [95, 28] } },
  'lagartija-en-pica': { dorso: 1, a: { ...pica, c: [102, 78], t: 44 }, b: { ...pica, c: [107, 83], t: 64 } },
  'elevacion-lateral': { v: 1, x: 'pesas', a: { ...FRENTE_PIE, m: [82, 37, 'p'] }, b: { ...FRENTE_PIE, m: [2, 37, 'p'] } },
  'elevacion-lateral-en-polea': { v: 1, uno: 1, s: torre(16, 128), x: 'asa', cable: [16, 128], a: { ...FRENTE_PIE, m: [98, 36, 'p'], mi: [16, 80] }, b: { ...FRENTE_PIE, m: [2, 37, 'p'], mi: [16, 80] } },
  'pajaros-con-mancuernas': { v: 1, nota: 'Vista de frente, con el torso inclinado', x: 'pesas', a: { y: 82, l: 20, n: 14, p: [12, 134], z: 0.95, m: [88, 36, 'p'] }, b: { y: 82, l: 20, n: 14, p: [12, 134], z: 0.95, m: [-2, 37, 'p'] } },
  'apertura-inversa-en-maquina': { v: 1, nota: 'Vista desde atrás', s: banca(80, 120, 114), x: 'asas', a: { ...FRENTE_SENTADO, m: [9, 74] }, b: { ...FRENTE_SENTADO, m: [51, 68] } },
  'curl-con-barra-z': { x: 'barraZ', a: { ...DE_PIE, m: [106, 73] }, b: { ...DE_PIE, m: [113, 41] } },
  'curl-alternado': { x: 'pesas', a: { ...DE_PIE, m: [106, 73], m2: [97, 74] }, b: { ...DE_PIE, m: [113, 41], m2: [97, 74] } },
  'curl-con-resistencia-manual': { k2: 1, a: { ...DE_PIE, m: [109, 71], m2: [113, 66] }, b: { ...DE_PIE, m: [114, 42], m2: [118, 47] } },
  'curl-martillo': { x: 'pesas', giro: -20, a: { ...DE_PIE, m: [106, 73], m2: [102, 74] }, b: { ...DE_PIE, m: [113, 41], m2: [110, 42] } },
  'curl-con-cuerda': { s: torre(158, 130), x: 'asa', cable: [158, 130], a: { ...DE_PIE, m: [109, 72] }, b: { ...DE_PIE, m: [114, 42] } },
  'curl-concentrado': { s: banca(58, 98, 114), x: 'pesa', a: { c: [82, 104], t: -52, p: [112, 134], p2: [106, 134], m: [112, 110] }, b: { c: [82, 104], t: -52, p: [112, 134], p2: [106, 134], m: [119, 80] } },
  'extension-en-polea': { s: torre(128, -10), x: 'asa', cable: [128, -10], a: { ...DE_PIE, t: -86, m: [118, 44] }, b: { ...DE_PIE, t: -86, m: [107, 73] } },
  'patada-de-triceps': { s: banca(130, 186, 108), x: 'pesa', a: { c: [86, 80], t: -15, p: [90, 134], p2: [72, 134], m2: [144, 104], m: [105, 92] }, b: { c: [86, 80], t: -15, p: [90, 134], p2: [72, 134], m2: [144, 104], m: [87, 77] } },
  'extension-en-pared': { s: '<path class="bloque" d="M152 -14h8v152h-8z"/>', a: recto([78, 134], [112, 41], [149, 32]), b: recto([78, 134], [128, 48.5], [149, 32]) },
  'extension-sobre-la-cabeza': { x: 'pesa', giro: 90, a: { ...DE_PIE, m: [102, -3], m2: [102, -3] }, b: { ...DE_PIE, m: [83, 23], m2: [83, 23] } },
  'press-frances-con-barra-z': { s: PLANA, x: 'barraZ', a: { ...ACOSTADO, m: [66, 60] }, b: { ...ACOSTADO, m: [47, 85] } },
  'lagartija-cerrada': { dorso: 1, a: lag(98, 126), b: lag(121, 126) },
  'press-de-banca-cerrado': { s: PLANA, x: 'barra', a: { ...ACOSTADO, m: [75, 60] }, b: { ...ACOSTADO, m: [90, 88] } },
  'crunch-en-polea': { s: torre(156, -8), x: 'asa', cable: [156, -8], a: { c: [84, 105], t: -72, p: [58, 134], p2: [55, 134], u: 180, m: [110, 58] }, b: { c: [82, 106], t: -14, g: 32, p: [58, 134], p2: [55, 134], u: 180, m: [138, 92] } },
  'crunch-con-mancuerna': { x: 'pesa', a: { c: [100, 129], t: 180, p: [130, 134], p2: [126, 134], m: [76, 119], m2: [76, 119] }, b: { c: [100, 129], t: 208, p: [130, 134], p2: [126, 134], m: [82, 104], m2: [82, 104] } },
  'crunch-inverso': { a: { h: [54, 130], c: [94, 130], p: [123, 102], p2: [120, 102], u: -60, m: [92.5, 133] }, b: { h: [54, 130], c: [91, 116], p: [92, 74], p2: [89, 74], u: -110, m: [92.5, 133] } },
  'bicho-muerto': { a: { c: [94, 130], t: 180, p: [123, 102], p2: [120, 102], u: -60, m: [55, 93], m2: [58, 93] }, b: { c: [94, 130], t: 180, p: [152, 124], p2: [120, 102], u: -60, m: [58, 93], m2: [18, 118] } },
  'plancha-con-toque-de-hombro': { dorso: 1, a: lag(98), b: { ...lag(98), m2: [128, 136], m: [122, 108] } },
  'press-pallof': { nota: 'La polea queda a tu lado', s: '<path class="pata" d="M62 138V-6"/><circle class="polea" cx="62" cy="50" r="4.5"/>', x: 'asa', cable: [62, 50], a: { ...DE_PIE, m: [111, 52], m2: [111, 52] }, b: { ...DE_PIE, m: [137, 49], m2: [137, 49] } },
  'marcha-con-mancuerna-lateral': { x: 'pesa', a: { ...DE_PIE, m: [102, 74] }, b: { ...DE_PIE, m: [102, 74], p2: [97, 134], p: [126, 106], u: 10 } },
};
export const tieneFigura = (id) => id in FIGURAS;

// Los campos numéricos de una fase se mezclan; los textos ('p' de polar) se conservan.
const mezclar = (a, b, t) => Object.fromEntries(Object.keys({ ...a, ...b }).map((k) => { const p = a[k] ?? b[k], q = b[k] ?? a[k]; return [k, Array.isArray(p) ? p.map((n, i) => (typeof n === 'number' ? n + (q[i] - n) * t : n)) : p + (q - p) * t]; }));
function capas(id, t) {
  const e = { ...FIGURAS[id], grupo: EJERCICIOS.find((x) => x.id === id)?.grupo };
  const r = (e.v ? frente : lado)(e, mezclar(e.a, e.b, t));
  const agarre = e.centro ? [(r.puntos.mano[0] + r.puntos.mano2[0]) / 2, r.puntos.mano[1]] : r.puntos.mano;
  const cables = e.cables ? [linea(e.cables[0], r.puntos.mano), linea(e.cables[1], r.puntos.mano2)] : e.cable ? [linea(e.cable, agarre)] : [];
  const detras = e.x === 'barra' && !e.en;
  const carga = e.x ? CARGA[e.x](r, e) : [];
  return [
    ...r.lejos.filter(Boolean).map(([c, d]) => [`${c} lejos`, d]),
    ...(e.palanca ? [['palanca', linea(e.palanca, r.puntos.mano)]] : []), ...cables.map((d) => ['cable', d]),
    ...(detras ? carga : []), ...r.cerca.slice(0, -2), ...(r.musculo && !['Bíceps', 'Tríceps'].includes(e.grupo) ? [[e.grupo === 'Piernas' ? 'mus foco' : 'foco', r.musculo]] : []), ...r.cerca.slice(-2),
    ...(['Bíceps', 'Tríceps'].includes(e.grupo) && r.musculo ? [['bra foco', r.musculo]] : []), ...(detras ? [] : carga),
  ];
}
/** Recorta el espacio vacío de arriba en los ejercicios de piso o banca. */
function techo(id) {
  const e = FIGURAS[id];
  if (/polea|V-|M50 3/.test(e.s ?? '') || e.v) return -20;
  const y = [e.a, e.b].flatMap((x) => { const { cabeza, mano, mano2, pie } = lado({ ...e, grupo: '' }, x).puntos; return [cabeza[1], mano[1], mano2?.[1] ?? 200, pie[1]]; });
  return Math.round(Math.max(-20, Math.min(34, Math.min(...y) - 18)));
}
const lienzo = (id, cuerpo, etiqueta) => { const e = FIGURAS[id]; const y = techo(id); return `<svg class="figura" viewBox="0 ${y} 200 ${144 - y}" role="img" aria-label="${etiqueta}">${e.sinPiso ? '' : `<path class="piso" d="M6 ${PISO + 2}H194"/>`}${e.s ?? ''}${cuerpo}</svg>`; };

/** Una fase fija: 0 = inicio, 1 = ejecución. */
export const figuraFija = (id, fase) => lienzo(id, capas(id, fase).map(([c, d]) => `<path class="${c}" d="${d}"/>`).join(''), fase ? 'Ejecución' : 'Posición inicial');

const PASOS = 8;
const suave = (t) => t * t * (3 - 2 * t);
/** Movimiento continuo entre las dos fases, con una pausa breve en cada extremo. */
export function figuraAnimada(id, nombre = '') {
  const cuadros = Array.from({ length: PASOS + 1 }, (_, i) => capas(id, suave(i / PASOS)));
  const orden = [0, ...cuadros.map((_, i) => i), ...cuadros.map((_, i) => PASOS - i)];
  const ida = (i) => 0.08 + (i / PASOS) * 0.37, vuelta = (i) => 0.55 + (i / PASOS) * 0.45;
  const tiempos = [0, ...cuadros.map((_, i) => ida(i)), ...cuadros.map((_, i) => vuelta(i))].map((n) => Math.round(n * 1000) / 1000).join(';');
  const cuerpo = cuadros[0].map(([c, d], k) => {
    const v = orden.map((i) => cuadros[i][k][1]);
    return `<path class="${c}" d="${d}">${v.every((x) => x === d) ? '' : `<animate attributeName="d" dur="3.2s" repeatCount="indefinite" keyTimes="${tiempos}" values="${v.join(';')}"/>`}</path>`;
  }).join('');
  return lienzo(id, cuerpo, `Animación de ${nombre.replace(/"/g, '')}`);
}

const quieto = matchMediaSegura('(prefers-reduced-motion: reduce)');
function matchMediaSegura(q) { return globalThis.matchMedia?.(q) ?? { matches: false }; }
/** Bloque completo: animación y sus dos fases. Con movimiento reducido solo muestra las fases. */
export function ilustracion(e) {
  if (!tieneFigura(e.id)) return '';
  const { nota } = FIGURAS[e.id];
  return `<div class="ilustra">${quieto.matches ? '' : figuraAnimada(e.id, e.nombre)}
    <div class="fases"><figure>${figuraFija(e.id, 0)}<figcaption>1. Inicio</figcaption></figure><figure>${figuraFija(e.id, 1)}<figcaption>2. Ejecución</figcaption></figure></div>${nota ? `<small>${nota}</small>` : ''}</div>`;
}
