import { deB64u } from './llave.js'

export function clienteValido(id) {
  return typeof id === 'string' && /^[a-zA-Z0-9_-]+\.apps\.googleusercontent\.com$/.test(id)
}

export function urlGoogle({ clienteId, regreso, nonce, estado }) {
  const url = new URL('https://accounts.google.com/o/oauth2/v2/auth')
  url.search = new URLSearchParams({
    client_id: clienteId, redirect_uri: regreso, response_type: 'id_token',
    scope: 'openid profile', prompt: 'select_account', nonce, state: estado,
  })
  return url.href
}

export function leerRespuesta(fragmento) {
  const params = new URLSearchParams(fragmento.replace(/^#/, ''))
  if (!params.has('id_token') && !params.has('error')) return null
  return { token: params.get('id_token'), estado: params.get('state'), error: params.get('error') }
}

// Solo para perfiles locales. Quien llama valida estado y antigüedad antes de leer el token.
// No verifica la firma de Google ni autoriza operaciones en un servidor.
export function leerToken(token, { clienteId, nonce, ahora = Date.now() } = {}) {
  let datos
  try {
    const partes = token.split('.')
    if (partes.length !== 3 || !partes.every(p => /^[\w-]+$/.test(p))) throw Error()
    const leer = p => JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(deB64u(p)))
    const cabecera = leer(partes[0])
    datos = leer(partes[1])
    if (!cabecera || typeof cabecera !== 'object' || Array.isArray(cabecera) ||
        !datos || typeof datos !== 'object' || Array.isArray(datos)) throw Error()
  } catch {
    throw Error('El formato del token de Google no es válido.')
  }
  const { iss, aud, exp, sub, name } = datos
  if (!['https://accounts.google.com', 'accounts.google.com'].includes(iss)) throw Error('Emisor inválido.')
  if (!clienteValido(clienteId) || aud !== clienteId) throw Error('El token pertenece a otra aplicación.')
  if (typeof nonce !== 'string' || !nonce.trim() || datos.nonce !== nonce) throw Error('La solicitud no coincide.')
  if (!Number.isFinite(ahora) || !Number.isFinite(exp) || exp < ahora / 1000 - 60) throw Error('El token venció o su fecha no es válida.')
  if (typeof sub !== 'string' || !sub.trim() || sub.length > 255) throw Error('Identificador de Google inválido.')
  const nombre = typeof name === 'string' && name.trim() || 'Mi perfil'
  return { sub, nombre: Array.from(nombre).slice(0, 40).join('') }
}
