// Cuentas locales. La contraseña evita que otra persona abra tu perfil desde la app, pero no cifra los datos.
import { cuentas, sesion, estado, guardar, guardarCuentas, activar, agregarCuenta, nuevoId, abierta } from './almacen.js';

const VUELTAS = 210000;
const aTexto = (b) => btoa(String.fromCharCode(...new Uint8Array(b)));
const aBytes = (t) => Uint8Array.from(atob(t), (c) => c.charCodeAt(0));
const normal = (u) => String(u ?? '').trim().toLowerCase();

async function derivar(clave, sal) {
  if (!globalThis.crypto?.subtle) throw new Error('Este navegador necesita HTTPS para usar contraseñas.');
  const base = await crypto.subtle.importKey('raw', new TextEncoder().encode(clave), 'PBKDF2', false, ['deriveBits']);
  return aTexto(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: aBytes(sal), iterations: VUELTAS }, base, 256));
}

async function credenciales({ usuario, clave }) {
  const u = normal(usuario);
  if (u.length < 3) throw new Error('Escribe un correo o usuario de al menos 3 caracteres.');
  if (String(clave).length < 4) throw new Error('La contraseña o PIN necesita al menos 4 caracteres.');
  if (cuentas.lista.some((c) => c.usuario === u)) throw new Error('Ese usuario ya existe en este dispositivo. Inicia sesión.');
  const sal = aTexto(crypto.getRandomValues(new Uint8Array(16)));
  return { usuario: u, sal, hash: await derivar(clave, sal) };
}

export async function crearCuenta(datos) {
  const nombre = String(datos.nombre ?? '').trim();
  if (!nombre) throw new Error('Escribe tu nombre.');
  await agregarCuenta({ id: nuevoId(), nombre, invitado: false, ...await credenciales(datos) });
}

export async function entrar({ usuario, clave }) {
  const c = cuentas.lista.find((x) => x.hash && x.usuario === normal(usuario));
  // Mismo mensaje en ambos casos para no revelar qué usuarios existen.
  if (!c || await derivar(clave, c.sal) !== c.hash) throw new Error('Usuario o contraseña incorrectos.');
  await activar(c.id);
}

/** Abre un perfil sin contraseña (invitado o datos de la versión 1). */
export async function entrarSinClave(id) {
  const c = cuentas.lista.find((x) => x.id === id);
  if (!c || !abierta(c)) throw new Error('Ese perfil está protegido.');
  await activar(id);
}

export async function entrarInvitado() {
  const previo = cuentas.lista.find((c) => c.invitado);
  if (previo) await activar(previo.id);
  else await agregarCuenta({ id: nuevoId(), nombre: 'Invitado', usuario: '', invitado: true, sal: '', hash: '' });
}

/** Pista del usuario sin mostrar un correo completo en pantalla: "ana@correo.mx" → "an•••". */
export const usuarioVisible = (u) => (u.includes('@') ? `${u.slice(0, Math.min(2, u.indexOf('@')))}•••` : u);

/** Pone usuario y contraseña al perfil abierto, sin tocar sus datos. */
export async function proteger(datos) {
  Object.assign(sesion(), await credenciales(datos), { invitado: false, nombre: estado.perfil.nombre });
  await guardarCuentas();
}

export async function salir() {
  await guardar();
  cuentas.activa = null;
  await guardarCuentas();
  // Recargar limpia de la memoria todo lo de la cuenta anterior.
  history.replaceState(null, '', location.pathname);
  location.reload();
}
