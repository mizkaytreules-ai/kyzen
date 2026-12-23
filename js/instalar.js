// Instalar KYZEN desde el navegador: qué dispositivo es, el botón nativo cuando existe y los pasos a mano cuando no.
import { detectar } from './logica/plataforma.js';

export const equipo = detectar({ ua: navigator.userAgent, plataforma: navigator.platform, toques: navigator.maxTouchPoints, plataformaUA: navigator.userAgentData?.platform });
export const abiertaComoApp = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;

let evento = null; // lo entrega Chrome, Edge y similares cuando la app se puede instalar
const oyentes = new Set();
/** `f(instalada)` corre cuando el navegador ofrece instalar (false) y cuando confirma que instaló (true). */
export const alCambiarInstalacion = (f) => { oyentes.add(f); };
addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); evento = e; oyentes.forEach((f) => f(false)); });
addEventListener('appinstalled', () => { evento = null; oyentes.forEach((f) => f(true)); });
export const instalacionLista = () => evento !== null;

/** Abre el instalador del navegador. Devuelve 'accepted', 'dismissed' o 'manual' si este navegador no lo ofrece. */
export async function instalar() {
  // El evento puede llegar un momento después de cargar la página.
  for (let i = 0; !evento && i < 10 && 'onbeforeinstallprompt' in window; i++) await new Promise((ok) => { setTimeout(ok, 150); });
  if (!evento) return 'manual';
  const e = evento;
  evento = null; // cada evento sirve una sola vez
  await e.prompt();
  return (await e.userChoice).outcome;
}
