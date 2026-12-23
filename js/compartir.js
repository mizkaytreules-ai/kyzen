// Único lugar que arma lo que se comparte de KYZEN: nombre de marca y enlace corto de js/datos/config.js.
import { CONFIG, enlaceParaCompartir } from './datos/config.js';
import { esNativa, compartirNativo } from './nativo.js';

export function mensajeParaCompartir(enlace = enlaceParaCompartir()) {
  return { title: CONFIG.marca, text: `${CONFIG.marca}: hábitos, fuerza, comida y metas en un solo lugar. Gratis para empezar y sin anuncios.`, ...(enlace ? { url: enlace } : {}) };
}
/** Devuelve 'compartido', 'copiado', 'cancelado' o 'error'. */
export async function compartirKyzen() {
  const m = mensajeParaCompartir();
  try {
    if (esNativa) { await compartirNativo(m); return 'compartido'; }
    if (navigator.share) { await navigator.share(m); return 'compartido'; }
  } catch (e) { if (e.name === 'AbortError' || /cancel/i.test(e.message)) return 'cancelado'; }
  try { await navigator.clipboard.writeText([m.text, m.url].filter(Boolean).join(' ')); return 'copiado'; } catch { return 'error'; }
}
export const AVISO_COMPARTIR = { copiado: 'Texto copiado. Pégalo donde quieras.', error: 'Tu navegador no permitió compartir ni copiar.' };
