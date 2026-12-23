import { recordatoriosPorHorario } from './recordatorios.js';

const dos = n => String(n).padStart(2, '0');
const formato = minutos => dos(Math.floor(minutos / 60)) + ':' + dos(minutos % 60);

export function interpretarHora(texto) {
  const limpio = String(texto ?? '').normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()
    .trim().replace(/\s+/g, ' ').replace(/^(?:a )?la[s]? /, '');
  if (/^(?:al )?medio ?dia$/.test(limpio)) return '12:00';
  if (/^media ?noche$/.test(limpio)) return '00:00';
  const partes = /^(\d{1,2})(?::(\d{2}))? *(?:h|hrs?\.?|horas?|([ap])\.? *m\.?|(?:de la )?(manana|madrugada|tarde|noche))?$/.exec(limpio);
  if (!partes) return null;
  let h = Number(partes[1]);
  const m = Number(partes[2] ?? 0);
  const periodo = partes[3] || partes[4];
  if (h > 23 || m > 59 || (periodo && (h < 1 || h > 12))) return null;
  if (periodo) {
    const tarde = periodo === 'p' || periodo === 'tarde' || (periodo === 'noche' && h !== 12);
    h = h % 12 + (tarde ? 12 : 0);
  }
  return formato(h * 60 + m);
}

export function recordatoriosDesde(hora) {
  const config = recordatoriosPorHorario('tarde');
  const inicio = interpretarHora(hora);
  if (inicio) {
    const [h, m] = inicio.split(':').map(Number);
    config.entreno.horas = [inicio];
    config.habitos.horas = [formato(Math.min(23 * 60, h * 60 + m + 90))];
  }
  return config;
}
