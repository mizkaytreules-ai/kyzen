import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, existsSync } from 'node:fs'
import { PLANES, LIMITES, puede, xpConPlan, escudosUsados, escudosPorAplicar,
  normalizarCodigo, codigoValido } from '../js/logica/pro.js'
import { calcularRacha } from '../js/logica/racha.js'
import { agregarAlSuper, textoSuper } from '../js/logica/super.js'

test('planes, topes gratuitos y redondeo de XP', () => {
  assert.deepEqual(PLANES.map(p => [p.id, p.precio]), [['semanal', 39], ['mensual', 99], ['anual', 699]])
  assert.deepEqual(LIMITES, { habitos: 5, analisis: 3, alacena: 3, rankeados: 3, metas: 1, capsulas: 1, apuntes: 20 })
  for (const [tipo, n] of Object.entries(LIMITES)) {
    assert.equal(puede(tipo, n - 1, false), true)
    assert.equal(puede(tipo, n, false), false)
    assert.equal(puede(tipo, n + 1, null), false)
    assert.equal(puede(tipo, n + 1, true), true)
  }
  assert.equal(xpConPlan(5, true), 8)
  assert.equal(xpConPlan(5, false), 5)
  assert.equal(xpConPlan(0, true), 0)
})

test('normaliza espacios y guiones, rechaza códigos inválidos', async () => {
  assert.equal(normalizarCodigo(' a ‑ b—c −d\n'), 'A-B-C-D')
  assert.equal(await codigoValido(''), false)
  assert.equal(await codigoValido('inválido'), false)
})

const local = new URL('./codigo-pro.local', import.meta.url)
test('valida la huella local y rechaza una alteración', {
  skip: !process.env.KYZEN_CODIGO && !existsSync(local),
}, async () => {
  const codigo = process.env.KYZEN_CODIGO || readFileSync(local, 'utf8')
  assert.equal(await codigoValido(' ' + codigo.toLowerCase().replaceAll('-', ' – ') + '\n'), true)
  assert.equal(await codigoValido(codigo + 'x'), false)
})

const activo = { xp: { reto: 50 } }
const escudo = { escudo: true }
test('escudos no inician ni aumentan la racha, XP y descarga sí', () => {
  const dias = { '2026-01-01': escudo, '2026-01-02': activo, '2026-01-03': escudo, '2026-01-04': escudo }
  assert.deepEqual(calcularRacha(dias, '2026-01-01'), { actual: 0, mejor: 0 })
  assert.deepEqual(calcularRacha(dias, '2026-01-05'), { actual: 1, mejor: 1 })
  dias['2026-01-05'] = { ...escudo, descarga: true }
  dias['2026-01-06'] = { ...escudo, ...activo }
  assert.deepEqual(calcularRacha(dias, '2026-01-06'), { actual: 3, mejor: 3 })
  assert.deepEqual(calcularRacha(dias, '2026-01-08'), { actual: 0, mejor: 3 })
})

test('el hueco se cubre completo, por mes y desde el alta, incluso al cambiar de año', () => {
  const dias = { '2025-12-29': { descarga: true }, '2026-01-03': activo }
  const desde = '2025-12-30'
  const fechas = ['2025-12-30', '2025-12-31', '2026-01-01', '2026-01-02']
  assert.deepEqual(escudosPorAplicar({}, '2026-01-03', desde), [])
  assert.deepEqual(escudosPorAplicar(dias, '2026-01-03', '2025-12-31'), [])
  assert.deepEqual(escudosPorAplicar(dias, '2026-01-03', desde), fechas)
  dias[desde] = escudo
  assert.deepEqual(escudosPorAplicar(dias, '2026-01-03', desde), fechas.slice(1))
  dias['2025-12-05'] = escudo
  assert.equal(escudosUsados(dias, '2025-12'), 2)
  assert.deepEqual(escudosPorAplicar(dias, '2026-01-03', desde), [])
  assert.deepEqual(escudosPorAplicar(dias, '2026-01-07', desde), [])
  assert.deepEqual(escudosPorAplicar(dias, '2026-01-04', desde), [])
})

test('súper conserva pendientes y marcados, omite despensa y duplicados', () => {
  const lista = [{ id: 1, nombre: 'Café', hecho: true }]
  let id = 1
  const nueva = agregarAlSuper(lista, [' cafe ', '2 huevos', 'Limón', 'LIMON', '  '],
    { alimentacion: { despensa: ['huevo'] } }, () => ++id)
  assert.equal(lista.length, 1)
  assert.deepEqual(nueva, [lista[0], { id: 2, nombre: 'Limón', hecho: false }])
  assert.match(textoSuper(nueva, '2026-01-04'), /2026-01-04\n☑ Café\n☐ Limón/)
})
