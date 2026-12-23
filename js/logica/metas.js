import { diasPara } from './apuntes.js';

export function avanceMeta(meta) {
  const hitos = meta.hitos ?? [];
  if (!hitos.length) return 0;
  const hechos = hitos.filter(h => h.hecho).length;
  return hechos === hitos.length ? 100 : Math.min(99, Math.round(100 * hechos / hitos.length));
}

export function estadoMeta(meta, hoy) {
  const pct = avanceMeta(meta);
  const pasados = Math.max(0, diasPara(meta.inicio, hoy));
  const dia = Math.min(90, pasados + 1);
  const quedan = Math.max(0, diasPara(hoy, meta.fin));
  const duracion = Math.max(1, diasPara(meta.inicio, meta.fin));
  const ritmo = pct === 100 ? 'lista' : hoy > meta.fin ? 'vencida'
    : 100 * pasados > (pct + 15) * duracion ? 'atrasada' : 'bien';
  return { pct, dia, quedan, ritmo };
}
