// ============================================================
//  TUS DATOS DE MARCA. Cambia lo que va entre comillas, sube la versión y publica.
//  Este archivo es público: no pongas aquí claves, correos ni el código de activación.
// ============================================================
export const CONFIG = {
  // Nombre que se ve al compartir y en las páginas.
  marca: 'KYZEN App',

  // Tu enlace corto, el que llevan todos los botones de "Compartir KYZEN App". Ejemplo: 'cutt.ly/kyzen-app'
  // Debe apuntar a la página de descarga. Vacío = se comparte solo el texto, para no mostrar otra dirección.
  enlaceCorto: '',

  // Identificador para "Continuar con Google" (gratis en console.cloud.google.com, tipo "Aplicación web").
  // Termina en .apps.googleusercontent.com. No es secreto. Vacío = el botón dice "Próximamente".
  googleClienteId: '',
};

/** Enlace corto listo para compartir, siempre con https, o '' si falta o no es válido. */
export function enlaceParaCompartir(enlace = CONFIG.enlaceCorto) {
  const t = String(enlace ?? '').trim().replace(/^http:\/\//i, 'https://');
  const completo = /^https:\/\//i.test(t) ? t : `https://${t}`;
  return /^https:\/\/[a-z\d-]+(\.[a-z\d-]+)+(\/[^\s<>"']*)?$/i.test(completo) ? completo : '';
}
