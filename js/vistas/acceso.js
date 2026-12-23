import { cuentas } from '../almacen.js';
import { crearCuenta, entrar, entrarSinClave, entrarInvitado } from '../cuentas.js';
import { vistas, acciones, envios, pintar } from '../nucleo.js';
import { esc, segmentos, toast } from '../ui.js';
import { logo } from '../logo.js';

let modo = null; // 'crear' | 'entrar'

export const camposCuenta = () => `<label>Correo o usuario<input id="a-usuario" name="usuario" required minlength="3" maxlength="120" autocomplete="username" autocapitalize="none" spellcheck="false"></label>
  <label>Contraseña o PIN<input id="a-clave" name="clave" type="password" required minlength="4" maxlength="100" autocomplete="new-password"></label>
  <small>Se guarda solo en este dispositivo y no se puede recuperar si la olvidas. Exporta un respaldo de vez en cuando.</small>`;

vistas.acceso = {
  titulo: 'Bienvenida',
  render() {
    const conClave = cuentas.lista.some((c) => c.hash);
    const abiertos = cuentas.lista.filter((c) => !c.hash && !c.invitado);
    const invitado = cuentas.lista.find((c) => c.invitado);
    const m = modo ?? (conClave ? 'entrar' : 'crear');
    return `<header class="portada">${logo('hierro', 112)}<h1>KYZEN</h1><p>Cada día es una oportunidad para evolucionar</p></header>
    ${abiertos.map((c) => `<button class="boton principal" data-accion="abrir-perfil" data-valor="${esc(c.id)}">Continuar como ${esc(c.nombre)}</button>`).join('')}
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
acciones['modo-acceso'] = (el) => { modo = el.dataset.valor; pintar(); };
acciones.invitado = (el) => intentar(el, entrarInvitado);
acciones['abrir-perfil'] = (el) => intentar(el, () => entrarSinClave(el.dataset.valor));
const botonDe = (f) => f.querySelector('.principal');
envios['crear-cuenta'] = (d, f) => intentar(botonDe(f), () => crearCuenta(d));
envios.entrar = (d, f) => intentar(botonDe(f), () => entrar(d));
