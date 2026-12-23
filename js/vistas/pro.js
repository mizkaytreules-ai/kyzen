// KYZEN PRO: planes, comparación, activación y límites del plan Gratis.
import { estado, esPro, cambiarPro } from '../almacen.js';
import { EJERCICIOS } from '../datos/ejercicios.js';
import { enlaceDePago } from '../datos/plan-pro.js';
import { PLANES, LIMITES, ESCUDOS_MES, MULTIPLICADOR, puede, codigoValido, escudosUsados } from '../logica/pro.js';
import { claveFecha } from '../logica/fechas.js';
import { logo } from '../logo.js';
import { vistas, acciones, envios, pintar, acabado } from '../nucleo.js';
import { $, esc, num, toast, abrirHoja, cerrarHoja } from '../ui.js';

let plan = 'anual';

const FILAS = [
  ['Hábitos', `${LIMITES.habitos}`, 'Ilimitados'],
  ['Escudos de racha', '—', `${ESCUDOS_MES} al mes`],
  ['Experiencia (XP)', 'x1', `x${MULTIPLICADOR}`],
  ['Mapa muscular y rangos', `${LIMITES.rankeados} ejercicios`, `Completo: ${EJERCICIOS.length}`],
  ['Comparación muscular avanzada', '—', '✓'],
  ['Análisis de comida', `${LIMITES.analisis} al día`, 'Ilimitados'],
  ['Modo Alacena', `${LIMITES.alacena} ideas al día`, 'Ilimitado'],
  ['Lista de súper', 'En la app', 'Exportable'],
  ['Metas a 90 días', `${LIMITES.metas}`, 'Ilimitadas'],
  ['Cápsulas del Tiempo', `${LIMITES.capsulas} sellada`, 'Ilimitadas'],
  ['Apuntes', `${LIMITES.apuntes}`, 'Ilimitados'],
  ['Temas visuales y guías', 'Por nivel', 'Todos abiertos'],
];
const precio = (p) => `$${num(p.precio)} MXN`;

export const botonPro = () => (esPro() ? '<button class="boton pro ancho" data-accion="ir" data-valor="pro">✦ KYZEN PRO activo</button>' : '<button class="boton pro ancho" data-accion="ir" data-valor="pro">✦ KYZEN PRO</button>');

vistas.pro = {
  titulo: 'KYZEN PRO',
  render() {
    const pro = esPro();
    const hoy = claveFecha();
    return `<header class="todo portada-pro"><button class="enlace" data-accion="ir" data-valor="perfil">‹ Volver</button>${logo(pro ? acabado() : 'elite', 96)}<h1>KYZEN <span class="insignia-pro">PRO</span></h1><p>${pro ? 'Está activo en este dispositivo. Todo abierto.' : 'Sin límites para tu fuerza, tu comida y tus metas.'}</p></header>
    ${pro ? `<section class="tarjeta todo" id="pro-activo"><h2>Tus beneficios</h2><div class="tres"><div><div class="numero grande">x${MULTIPLICADOR}</div><small>XP en todo</small></div><div><div class="numero grande">🛡️ ${ESCUDOS_MES - escudosUsados(estado.dias, hoy.slice(0, 7))}</div><small>escudos este mes</small></div><div><div class="numero grande">${EJERCICIOS.length}</div><small>ejercicios rankeados</small></div></div><small>Los escudos se usan solos: si faltas uno o dos días, tu racha se conserva.</small></section>`
    : `<section class="tarjeta todo" id="planes"><h2>Elige tu plan</h2><div class="planes" role="radiogroup" aria-label="Plan">${PLANES.map((p) => `<button class="plan" role="radio" data-accion="plan" data-valor="${p.id}" aria-checked="${p.id === plan}">${p.etiqueta ? `<span class="etiqueta">${esc(p.etiqueta)}</span>` : ''}<strong>${esc(p.nombre)}</strong><span class="numero grande">$${num(p.precio)}</span><small>MXN / ${esc(p.periodo)}</small></button>`).join('')}</div>
      ${botonActivar()}</section>`}
    <section class="tarjeta" id="comparar"><h2>Gratis y PRO</h2><table class="comparar"><thead><tr><th>Función</th><th>Gratis</th><th>PRO</th></tr></thead><tbody>${FILAS.map(([a, b, c]) => `<tr><td>${esc(a)}</td><td>${esc(b)}</td><td><strong>${esc(c)}</strong></td></tr>`).join('')}</tbody></table></section>
    ${pro ? `<section class="tarjeta"><h2>Este dispositivo</h2><p>PRO vale para todas las cuentas de este dispositivo. En otro celular o computadora, escribe ahí tu código.</p><button class="boton" data-accion="quitar-pro">Quitar PRO de este dispositivo</button></section>`
    : `<section class="tarjeta" id="codigo"><h2>Código de Activación PRO</h2><p>¿Ya tienes tu código? Escríbelo y se abre todo al instante, sin internet.</p>
      <form data-enviar="codigo-pro"><label>Código<input id="pro-codigo" name="codigo" required maxlength="60" autocomplete="off" autocapitalize="characters" spellcheck="false"></label><button class="boton principal">Activar con mi código</button></form></section>`}`;
  },
};
function botonActivar() {
  const p = PLANES.find((x) => x.id === plan);
  const enlace = enlaceDePago(p);
  const texto = `Activar KYZEN PRO · ${precio(p)}`;
  return enlace ? `<a class="boton pro ancho enlazado" id="activar-pro" href="${esc(enlace)}" target="_blank" rel="noopener">${texto}</a><small>El pago se hace fuera de KYZEN. Al confirmarlo recibes tu código de activación.</small>` : `<button class="boton pro ancho" id="activar-pro" data-accion="sin-pago">${texto}</button>`;
}
acciones.plan = (el) => { plan = el.dataset.valor; pintar(); };
acciones['sin-pago'] = () => abrirHoja('Activa con tu código', '<p>El pago en línea todavía no está disponible. Si ya tienes tu Código de Activación PRO, escríbelo y todo se abre al instante.</p><button class="boton principal" data-accion="ir-codigo">Escribir mi código</button>');
acciones['ir-codigo'] = () => { cerrarHoja(); $('#pro-codigo').focus(); };
envios['codigo-pro'] = async (d) => {
  if (!await codigoValido(d.codigo)) { toast('Ese código no es válido. Revísalo e inténtalo otra vez.', 'error'); return; }
  await cambiarPro(true);
  pintar({ limpio: true });
  scrollTo(0, 0);
  toast('✦ KYZEN PRO activado');
};
acciones['quitar-pro'] = () => abrirHoja('¿Quitar PRO de este dispositivo?', '<p>Conservas todos tus datos, también los que pasen del límite Gratis. Para volver a activarlo necesitas tu código.</p><button class="boton peligro" data-accion="confirmar-quitar-pro">Quitar PRO</button>');
acciones['confirmar-quitar-pro'] = async () => { cerrarHoja(); await cambiarPro(false); pintar({ limpio: true }); toast('PRO quitado de este dispositivo'); };

const QUE = { habitos: `hasta ${LIMITES.habitos} hábitos`, analisis: `${LIMITES.analisis} análisis de comida al día`, alacena: `${LIMITES.alacena} ideas de Modo Alacena al día`, metas: `${LIMITES.metas} meta a 90 días`, capsulas: `${LIMITES.capsulas} Cápsula del Tiempo sellada`, apuntes: `${LIMITES.apuntes} apuntes`, super: 'la lista de súper dentro de la app' };
export const ofrecerPro = (tipo) => abrirHoja('Sigue con KYZEN PRO', `<div class="centro">${logo('elite', 84)}</div><p>El plan Gratis incluye ${QUE[tipo]}. Con PRO lo tienes sin límite.</p><button class="boton pro" data-accion="ir" data-valor="pro">Ver KYZEN PRO</button><button class="boton" data-accion="cerrar-hoja">Seguir en Gratis</button>`);
/** true si el plan lo permite; si no, explica el límite y ofrece PRO. */
export function permitido(tipo, usados) {
  if (puede(tipo, usados, esPro())) return true;
  ofrecerPro(tipo);
  return false;
}
export const contador = (tipo, usados) => (esPro() ? '' : `<span class="chip">${Math.min(usados, 999)} de ${LIMITES[tipo]}</span>`);
