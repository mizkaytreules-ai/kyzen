import { cuentas, abierta } from '../almacen.js';
import { crearCuenta, entrar, entrarSinClave, entrarInvitado } from '../cuentas.js';
import { vistas, acciones, envios, pintar } from '../nucleo.js';
import { esc, segmentos, toast, abrirHoja, cerrarHoja } from '../ui.js';
import { conLlave, crearConLlave, entrarConLlave, motivoSinLlave, googleListo, irAGoogle } from '../acceso-rapido.js';
import { esNativa } from '../nativo.js';
import { equipo } from '../instalar.js';
import { logo } from '../logo.js';

let modo = null; // 'crear' | 'entrar'

export const camposCuenta = () => `<label>Correo o usuario<input id="a-usuario" name="usuario" required minlength="3" maxlength="120" autocomplete="username" autocapitalize="none" spellcheck="false"></label>
  <label>Contraseña o PIN<input id="a-clave" name="clave" type="password" required minlength="4" maxlength="100" autocomplete="new-password"></label>
  <small>Se guarda solo en este dispositivo y no se puede recuperar si la olvidas. Exporta un respaldo de vez en cuando.</small>`;

/** Nombre de la llave según el equipo: en un iPhone es Face ID; en Windows, Windows Hello. */
export const NOMBRE_LLAVE = esNativa ? 'huella o rostro' : equipo.familia === 'apple' ? 'Apple / Face ID' : equipo.so === 'mac' ? 'Apple / Touch ID' : equipo.so === 'windows' ? 'Windows Hello' : 'huella o rostro';
const ICONO_GOOGLE = '<svg viewBox="0 0 48 48" width="22" height="22" aria-hidden="true"><path fill="#EA4335" d="M24 9.5c3.5 0 6.7 1.2 9.2 3.6l6.9-6.9C35.9 2.4 30.5 0 24 0 14.6 0 6.5 5.4 2.6 13.2l8 6.2C12.5 13.7 17.7 9.5 24 9.5z"/><path fill="#4285F4" d="M47 24.6c0-1.6-.2-3.1-.4-4.6H24v9h12.9c-.6 3-2.3 5.5-4.8 7.2l7.7 6C44.4 38 47 31.8 47 24.6z"/><path fill="#FBBC05" d="M10.5 28.6a14.5 14.5 0 0 1 0-9.2l-8-6.2a24 24 0 0 0 0 21.6z"/><path fill="#34A853" d="M24 48c6.5 0 11.9-2.1 15.9-5.8l-7.7-6c-2.2 1.5-4.9 2.3-8.2 2.3-6.3 0-11.6-4.2-13.5-9.9l-8 6.2C6.5 42.6 14.6 48 24 48z"/></svg>';
const ICONO_LLAVE = '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M3 8V5a2 2 0 0 1 2-2h3M16 3h3a2 2 0 0 1 2 2v3M21 16v3a2 2 0 0 1-2 2h-3M8 21H5a2 2 0 0 1-2-2v-3M8.5 9v1.5M15.5 9v1.5M12 9v4h-1M8.5 15.5c2 1.8 5 1.8 7 0"/></svg>';
const accesoRapido = () => `<section class="rapido" aria-label="Acceso rápido">
      <button class="boton google" data-accion="google">${ICONO_GOOGLE}<span>Continuar con Google${googleListo() ? '' : '<small>Próximamente</small>'}</span></button>
      <button class="boton llave" data-accion="llave">${ICONO_LLAVE}<span>Continuar con ${NOMBRE_LLAVE}</span></button>
      ${conLlave().length ? `<button class="enlace" data-accion="llave-nueva">Crear otro perfil con ${NOMBRE_LLAVE}</button>` : ''}
      <small>Usa el bloqueo de tu dispositivo. Tu rostro o huella nunca llegan a KYZEN.</small></section>
    <p class="separador"><span>o con usuario y contraseña</span></p>`;

vistas.acceso = {
  titulo: 'Bienvenida',
  render() {
    const conClave = cuentas.lista.some((c) => c.hash);
    const abiertos = cuentas.lista.filter((c) => abierta(c) && !c.invitado);
    const invitado = cuentas.lista.find((c) => c.invitado);
    const m = modo ?? (conClave ? 'entrar' : 'crear');
    return `<header class="portada">${logo('hierro', 112)}<h1>KYZEN</h1><p>Cada día es una oportunidad para evolucionar</p></header>
    ${abiertos.map((c) => `<button class="boton principal" data-accion="abrir-perfil" data-valor="${esc(c.id)}">Continuar como ${esc(c.nombre)}</button>`).join('')}
    ${accesoRapido()}
    <section class="tarjeta">
      ${segmentos('modo-acceso', [['crear', 'Crear perfil'], ['entrar', 'Iniciar sesión']], m)}
      ${m === 'crear' ? `<form data-enviar="crear-cuenta"><label>Nombre<input id="a-nombre" name="nombre" required maxlength="40" autocomplete="given-name" placeholder="¿Cómo te llamamos?"></label>${camposCuenta()}<button class="boton principal">Crear mi perfil</button></form>`
    : `<form data-enviar="entrar"><label>Correo o usuario<input id="a-usuario" name="usuario" required autocomplete="username" autocapitalize="none" spellcheck="false"></label><label>Contraseña o PIN<input id="a-clave" name="clave" type="password" required autocomplete="current-password"></label><button class="boton principal">Entrar</button></form><small>Solo funciona con perfiles creados en este dispositivo. Para traer los de otro, crea tu perfil e importa tu respaldo.</small>`}
    </section>
    <button class="boton" data-accion="invitado">${invitado ? 'Continuar como Invitado' : 'Entrar como Invitado'}</button>`;
  },
};

/** Ejecuta un acceso, evita dobles toques y muestra el error si falla. */
async function intentar(boton, accion) {
  if (boton) boton.disabled = true;
  try {
    await accion();
    pintar({ limpio: true });
  } catch (e) {
    if (boton) boton.disabled = false;
    toast(e.message, 'error');
  }
}
acciones.google = () => {
  if (googleListo()) { irAGoogle(); return; }
  abrirHoja('Google llegará pronto', `<p>Este acceso todavía no está activo. Mientras, crea tu perfil en segundos con ${NOMBRE_LLAVE} o con un usuario y contraseña.</p><button class="boton principal" data-accion="llave-nueva">Usar ${NOMBRE_LLAVE}</button><button class="boton" data-accion="cerrar-hoja">Elegir otra forma</button>`);
};
acciones.llave = (el) => {
  const mios = conLlave();
  if (!mios.length) acciones['llave-nueva']();
  else if (esNativa && mios.length > 1) abrirHoja('¿Quién entra?', mios.map((c) => `<button class="boton" data-accion="llave-de" data-valor="${esc(c.id)}">${esc(c.nombre)}</button>`).join(''));
  else intentar(el, () => entrarConLlave(esNativa ? mios[0].id : null));
};
acciones['llave-de'] = (el) => { cerrarHoja(); intentar(null, () => entrarConLlave(el.dataset.valor)); };
acciones['llave-nueva'] = async () => {
  const motivo = await motivoSinLlave();
  if (motivo) { abrirHoja('No disponible aquí', `<p>${esc(motivo)}</p><button class="boton principal" data-accion="cerrar-hoja">Entendido</button>`); return; }
  abrirHoja('¿Cómo te llamamos?', `<form data-enviar="llave-nueva"><label>Nombre<input id="ll-nombre" name="nombre" required maxlength="40" autocomplete="given-name"></label>
    <button class="boton principal">Continuar</button><small>Tu perfil se guarda solo en este dispositivo. La llave lo abre, pero no lo respalda ni lo pasa a otro equipo: para eso exporta tu respaldo.${esNativa ? '' : ' No es tu cuenta de Apple, Google ni Microsoft: KYZEN no recibe ninguna.'}</small></form>`);
};
envios['llave-nueva'] = (d, f) => intentar(f.querySelector('.principal'), async () => { await crearConLlave(d.nombre); cerrarHoja(); });
acciones['modo-acceso'] = (el) => { modo = el.dataset.valor; pintar(); };
acciones.invitado = (el) => intentar(el, entrarInvitado);
acciones['abrir-perfil'] = (el) => intentar(el, () => entrarSinClave(el.dataset.valor));
const botonDe = (f) => f.querySelector('.principal');
envios['crear-cuenta'] = (d, f) => intentar(botonDe(f), () => crearCuenta(d));
envios.entrar = (d, f) => intentar(botonDe(f), () => entrar(d));
