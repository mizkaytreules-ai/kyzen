// KYZEN PRO: planes, comparación y activación.
import { estado, esPro, cambiarPro } from '../almacen.js';
import { EJERCICIOS } from '../datos/ejercicios.js';
import { enlaceDePago } from '../datos/plan-pro.js';
import { PLANES, ESCUDOS_MES, MULTIPLICADOR, codigoValido, escudosUsados } from '../logica/pro.js';
import { TEMAS_PRO } from '../logica/niveles.js';
import { claveFecha } from '../logica/fechas.js';
import { logo } from '../logo.js';
import { vistas, acciones, envios, pintar, acabado } from '../nucleo.js';
import { $, esc, num, toast, abrirHoja, cerrarHoja } from '../ui.js';

let plan = 'anual';

const FILAS = [
  ['Hábitos, metas, apuntes y cápsulas', 'Sin límite', 'Sin límite'],
  [`Bitácora, rangos y ${EJERCICIOS.length} ejercicios`, '✓', '✓'],
  ['Analiza tu comida y Modo Alacena', '✓', '✓'],
  ['Escudos de racha', '—', `${ESCUDOS_MES} al mes`],
  ['Experiencia (XP)', 'x1', `x${MULTIPLICADOR}`],
  ['Espejo KYZEN', 'Patrones', 'Avanzado'],
  ['Comparación muscular', '—', '✓'],
  ['Respaldo', 'Manual', 'Y automático de 7 días'],
  ['Temas exclusivos', '—', TEMAS_PRO.map((x) => x.nombre).join(' y ')],
  ['Temas por nivel', 'Al subir', 'Todos ya'],
];
const precio = (p) => `$${num(p.precio)} MXN`;

export const botonPro = () => (esPro() ? '<button class="boton pro ancho" data-accion="ir" data-valor="pro">✦ KYZEN PRO activo</button>' : '<button class="boton pro ancho" data-accion="ir" data-valor="pro">✦ KYZEN PRO</button>');

vistas.pro = {
  titulo: 'KYZEN PRO',
  render() {
    const pro = esPro();
    const hoy = claveFecha();
    return `<header class="todo portada-pro"><button class="enlace" data-accion="ir" data-valor="perfil">‹ Volver</button>${logo(pro ? acabado() : 'elite', 96)}<h1>KYZEN <span class="insignia-pro">PRO</span></h1><p>${pro ? 'Está activo en este dispositivo.' : 'Todas las herramientas son gratis. PRO impulsa tu avance y lo protege.'}</p></header>
    ${pro ? `<section class="tarjeta todo" id="pro-activo"><h2>Tus beneficios</h2><div class="tres"><div><div class="numero grande">x${MULTIPLICADOR}</div><small>XP en todo</small></div><div><div class="numero grande">🛡️ ${ESCUDOS_MES - escudosUsados(estado.dias, hoy.slice(0, 7))}</div><small>escudos este mes</small></div><div><div class="numero grande">7</div><small>días de respaldo</small></div></div><small>Los escudos se usan solos: si faltas uno o dos días, tu racha se conserva.</small><button class="boton" data-accion="ir" data-valor="progreso">Abrir mi Espejo avanzado</button></section>`
    : `<section class="tarjeta todo" id="planes"><h2>Elige tu plan</h2><div class="planes" role="radiogroup" aria-label="Plan">${PLANES.map((p) => `<button class="plan" role="radio" data-accion="plan" data-valor="${p.id}" aria-checked="${p.id === plan}">${p.etiqueta ? `<span class="etiqueta">${esc(p.etiqueta)}</span>` : ''}<strong>${esc(p.nombre)}</strong><span class="numero grande">$${num(p.precio)}</span><small>MXN / ${esc(p.periodo)}</small></button>`).join('')}</div>
      ${botonActivar()}</section>`}
    <section class="tarjeta" id="comparar"><h2>Gratis y PRO</h2><table class="comparar"><thead><tr><th>Función</th><th>Gratis</th><th>PRO</th></tr></thead><tbody>${FILAS.map(([a, b, c]) => `<tr><td>${esc(a)}</td><td>${esc(b)}</td><td><strong>${esc(c)}</strong></td></tr>`).join('')}</tbody></table></section>
    ${pro ? `<section class="tarjeta"><h2>Este dispositivo</h2><p>PRO vale para todas las cuentas de este dispositivo. En otro celular o computadora, escribe ahí tu código.</p><button class="boton" data-accion="quitar-pro">Quitar PRO de este dispositivo</button></section>`
    : `<section class="tarjeta" id="codigo"><h2>Código de Activación PRO</h2><p>¿Ya tienes tu código? Escríbelo y PRO se activa al instante, sin internet.</p>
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
acciones['sin-pago'] = () => abrirHoja('Activa con tu código', '<p>El pago en línea todavía no está disponible. Si ya tienes tu Código de Activación PRO, escríbelo y se activa al instante.</p><button class="boton principal" data-accion="ir-codigo">Escribir mi código</button>');
acciones['ir-codigo'] = () => { cerrarHoja(); $('#pro-codigo').focus(); };
envios['codigo-pro'] = async (d) => {
  if (!await codigoValido(d.codigo)) { toast('Ese código no es válido. Revísalo e inténtalo otra vez.', 'error'); return; }
  await cambiarPro(true);
  pintar({ limpio: true });
  scrollTo(0, 0);
  toast('✦ KYZEN PRO activado');
};
acciones['quitar-pro'] = () => abrirHoja('¿Quitar PRO de este dispositivo?', '<p>Conservas todos tus datos y tus respaldos automáticos. Para volver a activarlo necesitas tu código.</p><button class="boton peligro" data-accion="confirmar-quitar-pro">Quitar PRO</button>');
acciones['confirmar-quitar-pro'] = async () => { cerrarHoja(); await cambiarPro(false); pintar({ limpio: true }); toast('PRO quitado de este dispositivo'); };
