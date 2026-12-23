import test from 'node:test'
import assert from 'node:assert/strict'
import { createHash, generateKeyPairSync, sign } from 'node:crypto'
import { detectar, pasosInstalar } from '../js/logica/plataforma.js'
import { aB64u, deB64u, verificarFirma } from '../js/logica/llave.js'
import { clienteValido, urlGoogle, leerRespuesta, leerToken } from '../js/logica/google.js'

const webkit = 'AppleWebKit/537.36 (KHTML, like Gecko)'
const chrome = 'Chrome/131.0.0.0 Safari/537.36'
const linux = 'Mozilla/5.0 (X11; Linux x86_64) ' + webkit + ' ' + chrome
const win = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) ' + webkit + ' ' + chrome
const mac = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Safari/605.1.15'
const android = 'Mozilla/5.0 (Linux; Android 10; K) ' + webkit + ' '
const movil = 'Chrome/131.0.0.0 Mobile Safari/537.36'
const ios = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) '
const safari = 'Mobile/15E148 Safari/604.1'
const casos = [
  ['android', 'android', 'chrome', android + movil, 'Pantalla de inicio'],
  ['android', 'android', 'samsung', android + 'SamsungBrowser/27.0 ' + movil, 'Agregar página'],
  ['android', 'android', 'firefox', 'Mozilla/5.0 (Android 14; Mobile; rv:132.0) Gecko/132.0 Firefox/132.0', 'Chrome o Edge'],
  ['android', 'android', 'chrome', linux, 'Instalar app', { plataformaUA: 'Android' }],
  ['ios', 'apple', 'safari', ios + 'Version/17.5 ' + safari, 'flecha'],
  ['ios', 'apple', 'chrome', ios + 'CriOS/125.0.6422.80 ' + safari, 'dirección'],
  ['ios', 'apple', 'firefox', ios + 'FxiOS/126.0 ' + safari, 'dirección'],
  ['ios', 'apple', 'edge', ios + 'EdgiOS/125.0.2535.79 ' + safari, 'dirección'],
  ['ios', 'apple', 'otro', ios + 'Mobile/15E148 Instagram 332.0.0.34.109 (iPhone14,5; iOS 17_5; es_MX; es-MX; scale=3.00; 1170x2532)', 'Safari', {}, 'Instagram'],
  ['ios', 'apple', 'otro', ios + 'Mobile/15E148 WhatsApp/2.24.10.79', 'Safari', {}, 'WhatsApp'],
  ['ipados', 'apple', 'safari', mac, 'Compartir', { plataforma: 'MacIntel', toques: 5 }],
  ['mac', 'computadora', 'safari', mac, 'Agregar al Dock', { plataforma: 'MacIntel' }],
  ['windows', 'computadora', 'chrome', win, 'Enviar, guardar y compartir', { toques: 10 }],
  ['windows', 'computadora', 'edge', win + ' Edg/131.0.0.0', 'Aplicaciones'],
  ['linux', 'computadora', 'chrome', linux, 'Instalar página'],
  ['chromeos', 'computadora', 'chrome', linux.replace('Linux x86_64', 'CrOS x86_64 16033.43.0'), 'Instalar página', { plataforma: 'Linux x86_64' }],
  ['otro', 'otro', 'otro', '', 'Chrome o Edge'],
]
for (const [so, familia, navegador, ua, pista, extra, dentroDe = null] of casos) {
  test([so, navegador, dentroDe, extra?.plataformaUA].filter(Boolean).join(' '), () => {
    const p = detectar({ ua, ...extra })
    assert.deepEqual(p, { so, familia, navegador, dentroDe })
    const { titulo, pasos } = pasosInstalar(p)
    assert.ok(titulo.trim() && pasos.length)
    for (const paso of pasos) assert.ok(paso.titulo.trim() && paso.texto.trim())
    assert.ok(JSON.stringify(pasos).includes(pista))
    if (familia === 'apple') {
      assert.equal(pasos.length, 2)
      assert.match(JSON.stringify(pasos[0]), /Compartir/)
      assert.match(pasos[1].titulo, /Agregar a inicio/)
    }
  })
}

const hash = bytes => createHash('sha256').update(bytes).digest()
const reto = aB64u(hash('reto'))
const rpId = 'kyzen.example'
const origen = 'https://' + rpId
for (const alg of [-7, -257]) {
  test(alg === -7 ? 'ES256 con DER' : 'RS256', async () => {
    const { publicKey, privateKey } = alg === -7
      ? generateKeyPairSync('ec', { namedCurve: 'prime256v1' })
      : generateKeyPairSync('rsa', { modulusLength: 2048 })
    const publica = publicKey.export({ type: 'spki', format: 'der' }).toString('base64url')
    assert.equal(aB64u(deB64u(publica)), publica)
    // Volvemos a firmar para aislar cada comprobación de los datos.
    function crear(cambios = {}, flags = 5) {
      const clientDataJSON = Buffer.from(JSON.stringify({
        type: 'webauthn.get', challenge: reto, origin: origen, ...cambios,
      }))
      const authenticatorData = Buffer.concat([hash(rpId), Buffer.from([flags, 0, 0, 0, 1])])
      const firma = sign('sha256', Buffer.concat([authenticatorData, hash(clientDataJSON)]), privateKey)
      return { credencial: { alg, publica }, clientDataJSON, authenticatorData, firma, reto, origen, rpId }
    }
    const ok = crear()
    assert.equal(await verificarFirma(ok), true)
    const firma = Buffer.from(ok.firma)
    firma[firma.length - 1] ^= 1
    for (const cambio of [
      crear({ challenge: 'otro' }), crear({ origin: 'https://otro.example' }),
      crear({ crossOrigin: true }), crear({ type: 'webauthn.create' }),
      crear({}, 1), crear({}, 4), { rpId: 'otro.example' }, { firma },
      { authenticatorData: Buffer.alloc(36) }, { clientDataJSON: Buffer.from('{') },
      { credencial: { alg, publica: '!!!' } }, { credencial: { alg: 0, publica } },
    ]) assert.equal(await verificarFirma({ ...ok, ...cambio }), false)
    if (alg === -7) {
      const der = ok.firma
      const redundante = Buffer.concat([Buffer.from([48, der[1]+1, 2, der[3]+1, 0]), der.subarray(4)])
      for (const mala of [redundante, der.subarray(1), Buffer.concat([der, Buffer.of(0)]),
        Buffer.of(48, 6, 2, 1, 128, 2, 1, 1), Buffer.of(48, 0)]) {
        assert.equal(await verificarFirma({ ...ok, firma: mala }), false)
      }
    }
  })
}

test('Datos basura nunca lanzan', async () => {
  for (const dato of [null, undefined, {}, 'basura', 42, { credencial: {} }])
    assert.equal(await verificarFirma(dato), false)
})

const clienteId = '123-abc.apps.googleusercontent.com'
const nonce = 'abc123'
const ahora = 1800000000000
const opciones = { clienteId, nonce, ahora }
test('Redirección y fragmentos', () => {
  assert.ok(clienteValido(clienteId))
  for (const id of ['', null, clienteId + '.example', 'https://' + clienteId]) assert.ok(!clienteValido(id))
  const regreso = origen + '/inicio/'
  const estado = 'a+b'
  const url = new URL(urlGoogle({ clienteId, regreso, nonce, estado }))
  assert.equal(url.origin + url.pathname, 'https://accounts.google.com/o/oauth2/v2/auth')
  assert.deepEqual(Object.fromEntries(url.searchParams), {
    client_id: clienteId, redirect_uri: regreso, nonce, state: estado,
    response_type: 'id_token', scope: 'openid profile', prompt: 'select_account',
  })
  for (const f of ['', '#perfil', '#state=otro', '#token=abc']) assert.equal(leerRespuesta(f), null)
  assert.deepEqual(leerRespuesta('#id_token=xyz&state=a%2Bb'), { token: 'xyz', estado, error: null })
  assert.equal(leerRespuesta('#error=access_denied&state=x').error, 'access_denied')
})

test('Google conserva acentos y valida los campos y la tolerancia', () => {
  const parte = o => Buffer.from(JSON.stringify(o)).toString('base64url')
  const token = cambios => [parte({ alg: 'RS256' }), parte({
    iss: 'https://accounts.google.com', aud: clienteId, nonce, exp: ahora / 1000 + 300,
    sub: '123', name: 'Íñigo Núñez', ...cambios,
  }), 'ZmlybWE'].join('.')
  assert.deepEqual(leerToken(token(), opciones), { sub: '123', nombre: 'Íñigo Núñez' })
  assert.equal(leerToken(token({ iss: 'accounts.google.com', name: '', exp: ahora / 1000 - 60 }), opciones).nombre, 'Mi perfil')
  assert.equal(leerToken(token({ name: 'Ñ'.repeat(50) }), opciones).nombre.length, 40)
  for (const cambio of [{ aud: 'otro' }, { iss: 'otro' }, { nonce: 'otro' }, { sub: '' },
    { sub: 3 }, { exp: ahora / 1000 - 61 }, { exp: 'mañana' }, { exp: undefined }])
    assert.throws(() => leerToken(token(cambio), opciones), Error)
  for (const malo of [null, '', 'a.b', 'a.b.c', token() + '.extra', 'e30.%%.abc'])
    assert.throws(() => leerToken(malo, opciones), /formato/)
})
