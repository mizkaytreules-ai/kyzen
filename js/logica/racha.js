import { claveFecha, sumarDias } from './fechas.js';
import { xpDelDia } from './niveles.js';

export function calcularRacha(dias, hoy = claveFecha()) {
  let actual = 0;
  let mejor = 0;
  let anterior;
  for (const fecha of Object.keys(dias ?? {}).sort()) {
    if (fecha > hoy) break;
    const dia = dias[fecha];
    if (dia?.descarga !== true && xpDelDia(dia) <= 0) continue;
    actual = anterior === sumarDias(fecha, -1) ? actual + 1 : 1;
    mejor = Math.max(mejor, actual);
    anterior = fecha;
  }
  if (anterior !== hoy && anterior !== sumarDias(hoy, -1)) actual = 0;
  return { actual, mejor };
}
