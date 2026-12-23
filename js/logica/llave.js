export function aB64u(bytes) {
  let texto = ''
  for (const byte of new Uint8Array(bytes)) texto += String.fromCharCode(byte)
  return btoa(texto).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

export function deB64u(texto) {
  if (typeof texto !== 'string' || /[^A-Za-z0-9_-]/.test(texto)) throw Error('Base64url inválido')
  return Uint8Array.from(atob(texto.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0))
}

// En P-256 todas las longitudes DER caben en un byte.
function firmaPlana(der) {
  if (der[0] !== 48 || der[1] !== der.length - 2 || der.length > 72) return null
  const salida = new Uint8Array(64)
  let i = 2
  for (const fin of [32, 64]) {
    if (der[i++] !== 2) return null
    const n = der[i++]
    if (!n || n > 33 || i + n > der.length || der[i] >= 128) return null
    const inicio = i
    i += n
    // El cero inicial solo se permite para evitar un entero negativo.
    const cero = der[inicio] === 0
    if (cero && (n === 1 || der[inicio + 1] < 128)) return null
    if (!cero && n > 32) return null
    salida.set(der.subarray(inicio + Number(cero), i), fin - n + Number(cero))
  }
  return i === der.length ? salida : null
}

export async function verificarFirma(datos) {
  try {
    const { credencial: { publica, alg }, clientDataJSON, authenticatorData: auth,
      firma, reto, origen, rpId } = datos
    if (![clientDataJSON, auth, firma].every(x => x instanceof Uint8Array) ||
        ![reto, origen, rpId].every(x => typeof x === 'string' && x.trim()) ||
        ![-7, -257].includes(alg) || auth.length < 37 || (auth[32] & 5) !== 5) return false
    const cliente = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(clientDataJSON))
    if (cliente.type !== 'webauthn.get' || cliente.challenge !== reto ||
        cliente.origin !== origen || cliente.crossOrigin === true) return false

    const es = alg === -7
    const sello = es ? firmaPlana(firma) : firma
    if (!sello) return false
    const mensaje = new Uint8Array(auth.length + 32)
    mensaje.set(auth)
    const { subtle } = crypto
    const hash = async bytes => new Uint8Array(await subtle.digest('SHA-256', bytes))
    const clienteHash = await hash(clientDataJSON)
    const dominio = await hash(new TextEncoder().encode(rpId))
    if (!dominio.every((b, i) => mensaje[i] === b)) return false
    mensaje.set(clienteHash, auth.length)
    const tipo = es ? { name: 'ECDSA', namedCurve: 'P-256' }
      : { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }
    const clave = await subtle.importKey('spki', deB64u(publica), tipo, false, ['verify'])
    return await subtle.verify({ name: tipo.name, hash: 'SHA-256' }, clave, sello, mensaje)
  } catch {
    return false
  }
}
