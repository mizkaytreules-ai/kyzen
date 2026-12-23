// Acceso con Face ID, huella, Windows Hello (llave de acceso del dispositivo) y con Google. Todo abre perfiles locales.
import { cuentas, sesion, estado, guardarCuentas, activar, agregarCuenta, nuevoId } from './almacen.js';
import { esNativa, biometriaDisponible, pedirBiometria } from './nativo.js';
import { CONFIG } from './datos/config.js';
import { aB64u, deB64u, verificarFirma } from './logica/llave.js';
import { clienteValido, urlGoogle, leerRespuesta, leerToken } from './logica/google.js';

const azar = (n = 32) => aB64u(crypto.getRandomValues(new Uint8Array(n)));
export const conLlave = () => cuentas.lista.filter((c) => c.llave && (c.llave.tipo === 'nativa') === esNativa);

/** Texto de por qué no se puede usar aquí, o '' si está disponible. */
export async function motivoSinLlave() {
  if (esNativa) return biometriaDisponible().then((r) => (r.disponible ? '' : 'Tu teléfono no tiene bloqueo de pantalla. Actívalo en Ajustes, Seguridad, y vuelve a intentarlo.'), () => 'Tu teléfono no permite usar su bloqueo de pantalla aquí.');
  const lista = await globalThis.PublicKeyCredential?.isUserVerifyingPlatformAuthenticatorAvailable?.().catch(() => false);
  return lista ? '' : 'Este navegador o equipo no tiene Face ID, huella ni Windows Hello activo. Actívalo en los ajustes de tu dispositivo o crea tu perfil con contraseña.';
}
const traducir = (e) => new Error({ NotAllowedError: 'Se canceló o se acabó el tiempo. Inténtalo otra vez.', InvalidStateError: 'Este dispositivo ya tiene una llave para ese perfil.', SecurityError: 'Tu navegador no permite llaves en esta dirección.' }[e.name] ?? 'Tu dispositivo no pudo completar el acceso. Inténtalo otra vez.');

async function crearLlave(nombre) {
  const motivo = await motivoSinLlave();
  if (motivo) throw new Error(motivo);
  if (esNativa) { await pedirBiometria('Protege tu perfil de KYZEN'); return { tipo: 'nativa' }; }
  let c;
  try {
    c = await navigator.credentials.create({ publicKey: {
      challenge: deB64u(azar()), rp: { name: CONFIG.marca }, user: { id: deB64u(azar(16)), name: nombre, displayName: nombre },
      pubKeyCredParams: [{ type: 'public-key', alg: -7 }, { type: 'public-key', alg: -257 }], attestation: 'none', timeout: 90000,
      authenticatorSelection: { authenticatorAttachment: 'platform', residentKey: 'preferred', userVerification: 'required' },
    } });
  } catch (e) { throw traducir(e); }
  const publica = c.response.getPublicKey?.();
  const alg = c.response.getPublicKeyAlgorithm?.();
  if (!publica || ![-7, -257].includes(alg)) throw new Error('Tu navegador es muy antiguo para esto. Actualízalo o usa contraseña.');
  return { tipo: 'web', id: aB64u(new Uint8Array(c.rawId)), publica: aB64u(new Uint8Array(publica)), alg };
}

export async function crearConLlave(nombre) {
  const n = String(nombre ?? '').trim();
  if (!n) throw new Error('Escribe tu nombre.');
  const llave = await crearLlave(n);
  await agregarCuenta({ id: nuevoId(), nombre: n, usuario: '', invitado: false, sal: '', hash: '', llave, google: null });
}

/** Agrega la llave del dispositivo al perfil abierto, sin tocar sus datos. */
export async function agregarLlave() {
  const llave = await crearLlave(estado.perfil.nombre);
  Object.assign(sesion(), { llave, invitado: false, nombre: estado.perfil.nombre });
  await guardarCuentas();
}

/** Abre un perfil con la llave del dispositivo. En la web, el sistema deja elegir si hay varias; en Android se indica `id`. */
export async function entrarConLlave(id = null) {
  const opciones = conLlave().filter((c) => !id || c.id === id);
  if (!opciones.length) throw new Error('No hay perfiles con llave en este dispositivo.');
  if (esNativa) { await pedirBiometria(`Entrar como ${opciones[0].nombre}`); await activar(opciones[0].id); return; }
  const reto = azar();
  let r;
  try {
    r = await navigator.credentials.get({ publicKey: { challenge: deB64u(reto), allowCredentials: opciones.map((c) => ({ type: 'public-key', id: deB64u(c.llave.id) })), userVerification: 'required', timeout: 90000 } });
  } catch (e) { throw traducir(e); }
  const cuenta = opciones.find((c) => c.llave.id === aB64u(new Uint8Array(r.rawId)));
  const bytes = (x) => new Uint8Array(x);
  if (!cuenta || !await verificarFirma({ credencial: cuenta.llave, clientDataJSON: bytes(r.response.clientDataJSON), authenticatorData: bytes(r.response.authenticatorData), firma: bytes(r.response.signature), reto, origen: location.origin, rpId: location.hostname })) throw new Error('La llave no corresponde a ningún perfil de este dispositivo.');
  await activar(cuenta.id);
}

// ---------- Google ----------
const PENDIENTE = 'kyzen-google';
/** Google bloquea su acceso dentro de apps como la de Android, así que ahí no se ofrece. */
export const googleListo = () => !esNativa && clienteValido(CONFIG.googleClienteId);
export function irAGoogle() {
  const p = { nonce: azar(), estado: azar(), cuando: Date.now() };
  localStorage.setItem(PENDIENTE, JSON.stringify(p));
  location.assign(urlGoogle({ clienteId: CONFIG.googleClienteId, regreso: new URL('./', location.href).href.split('#')[0], nonce: p.nonce, estado: p.estado }));
}
/** Al volver de Google: abre o crea el perfil. Devuelve null si no se venía de ahí, '' si entró, o el error. */
export async function volverDeGoogle() {
  const r = leerRespuesta(location.hash);
  if (!r) return null;
  history.replaceState(null, '', location.pathname); // el token no se queda en la dirección ni en el historial
  let p = null;
  try { p = JSON.parse(localStorage.getItem(PENDIENTE)); } catch { /* ilegible = no hay */ }
  localStorage.removeItem(PENDIENTE);
  if (!googleListo() || !p || p.estado !== r.estado || Math.abs(Date.now() - p.cuando) > 600000) return 'La respuesta de Google venció. Inténtalo otra vez.';
  if (r.error) return r.error === 'access_denied' ? 'Cancelaste el acceso con Google.' : 'Google no pudo completar el acceso.';
  try {
    const { sub, nombre } = leerToken(r.token, { clienteId: CONFIG.googleClienteId, nonce: p.nonce, ahora: Date.now() });
    const previa = cuentas.lista.find((c) => c.google?.sub === sub);
    if (previa) await activar(previa.id);
    else await agregarCuenta({ id: nuevoId(), nombre, usuario: '', invitado: false, sal: '', hash: '', llave: null, google: { sub } });
    return '';
  } catch (e) { return e.message; }
}
