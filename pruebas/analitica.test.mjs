import test from 'node:test'
import assert from 'node:assert/strict'
import { semanas, periodos, constancia } from '../js/logica/analitica.js'
import { MAXIMO_PUNTOS, claveRespaldo, fechaDeClave, sobrantes } from '../js/logica/respaldos.js'

const hoy = '2026-01-02'

test('el estado inicial y los días vacíos no generan mediciones', () => {
  const estado = { dias: { [hoy]: { agua: 0, xp: {}, habitos: {}, suplementos: { a: false } } } }
  assert.equal(semanas({}, hoy).length, 8)
  assert.deepEqual(semanas(estado, hoy, 1), [{
    desde: '2025-12-27', hasta: hoy, xp: null, entrenos: null, volumen: null,
    animo: null, sueno: null, habitos: null,
  }])
  assert.deepEqual(semanas({}, hoy, 0), [])
  assert.deepEqual(constancia({}, hoy), [])
  for (const fila of periodos(estado, hoy)) {
    assert.deepEqual([fila.actual, fila.anterior, fila.cambio], [null, null, null])
  }
})

test('semanas consecutivas, varias sesiones por día y solo peso externo', () => {
  const estado = {
    dias: {
      '2025-12-19': { xp: { a: 100 } },
      '2025-12-20': { xp: { a: 7 } },
      '2025-12-27': { xp: { a: 3, b: 2 }, habitos: { entrenar: 'hecho' } },
      [hoy]: { xp: { a: 5 }, habitos: { entrenar: 'hecho' } },
      '2026-01-03': { xp: { b: 99 } },
    },
    entrenos: [
      { fecha: '2025-12-26', series: [{ peso: 0, reps: 10 }] },
      { fecha: hoy, series: [{ peso: 2.5, reps: 3 }, { peso: 10 }, { reps: 5 }] },
      { fecha: hoy, series: [{ peso: 5, reps: 4 }] },
      { fecha: '2026-01-01' },
    ],
  }
  const copia = structuredClone(estado)
  assert.deepEqual(semanas(estado, hoy, 2), [
    { desde: '2025-12-20', hasta: '2025-12-26', xp: 7, entrenos: 1, volumen: null,
      animo: null, sueno: null, habitos: null },
    { desde: '2025-12-27', hasta: hoy, xp: 10, entrenos: 3, volumen: 27.5,
      animo: null, sueno: null, habitos: 100 },
  ])
  assert.deepEqual(estado, copia)
})

test('periodos contiguos, promedio por día con marcas y pendientes desde el primer uso', () => {
  const estado = {
    perfil: { metaAgua: 6 }, habitos: [{ id: 'a' }, { id: 'b' }, { id: 'c' }],
    dias: {
      [hoy]: { habitos: { b: 'hecho' }, agua: 7, sueno: 7.5, checkin: { animo: 1 } },
      '2026-01-01': { habitos: { a: 'hecho', b: 'saltado', c: 'hecho' }, agua: 6, sueno: 7, checkin: { animo: 5 } },
      '2025-12-31': { sueno: 0, checkin: { animo: 6 } },
      '2025-12-30': { sueno: 8.1, checkin: { animo: 4 } },
      '2025-12-29': { habitos: { a: 'hecho' }, agua: 5 },
      '2025-12-28': { agua: 6 },
      '2025-12-27': { agua: 9, sueno: 1 },
    },
    entrenos: [{ fecha: '2025-12-28' }],
  }
  const copia = structuredClone(estado)
  assert.deepEqual(periodos(estado, hoy, 3).map(Object.values), [
    ['habitos', 'Hábitos cumplidos', '%', 50, 100, -50],
    ['animo', 'Ánimo', '/5', 3, 4, -1],
    ['sueno', 'Sueño', 'h', 7.3, 8.1, -0.8],
    ['agua', 'Días con meta de agua', 'días', 2, 1, 1],
    ['entrenos', 'Días de entreno', 'días', 0, 1, -1],
  ])
  const semana = semanas(estado, hoy, 1)[0]
  assert.equal(semana.habitos, 67)
  assert.equal(semana.animo, 10 / 3)
  assert.deepEqual(estado, copia)
})

test('febrero bisiesto, meta predeterminada y ceros con registros de otro tipo', () => {
  const estado = { dias: {
    '2024-02-29': { checkin: { pilares: { salud: 0 } } },
    '2024-03-01': { agua: 8, habitos: { a: 'saltado' } },
  } }
  assert.deepEqual(periodos(estado, '2024-03-01', 1).map(f => [f.actual, f.anterior, f.cambio]), [
    [0, null, null], [null, null, null], [null, null, null], [1, 0, 1], [0, 0, 0],
  ])
})

test('constancia toma todo el historial, excluye descarga y saltados y espera a hoy', () => {
  const estado = {
    habitos: ['nuevo', 'a', 'b', 'c'].map(id => ({ id, nombre: id, icono: '*' })),
    dias: {
      [hoy]: { habitos: { c: 'hecho' } },
      '2026-01-01': { descarga: true, habitos: { a: 'hecho' } },
      '2025-12-31': { habitos: { a: 'saltado', b: 'hecho' } },
      '2025-12-29': { habitos: { b: 'hecho' } },
      '2024-01-01': { habitos: { a: 'saltado' } },
    },
  }
  const copia = structuredClone(estado)
  assert.deepEqual(constancia(estado, hoy, 5).map(Object.values), [
    ['c', 'c', '*', 1, 1, 100], ['b', 'b', '*', 2, 3, 67],
    ['a', 'a', '*', 0, 2, 0], ['nuevo', 'nuevo', '*', 0, 0, null],
  ])
  assert.deepEqual(estado, copia)
})

test('solo acepta fechas reales y la cuenta completa', () => {
  assert.equal(claveRespaldo('a:b', hoy), 'respaldo:a:b:2026-01-02')
  assert.equal(fechaDeClave(claveRespaldo('a:b', hoy), 'a:b'), hoy)
  assert.equal(fechaDeClave('respaldo:a:2024-02-29', 'a'), '2024-02-29')
  for (const fecha of ['2025-02-29', '2024-04-31', '2024-13-01', '2024-01-00', '2024-1-01', hoy + ' ']) {
    assert.equal(fechaDeClave(claveRespaldo('a', fecha), 'a'), null)
  }
})

test('la retención protege otras cuentas, claves ajenas y fechas inválidas', () => {
  assert.equal(MAXIMO_PUNTOS, 7)
  const propias = ['2025-12-31', ...Array.from({ length: 8 }, (_, i) => '2026-01-0' + (i + 1))]
    .map(fecha => claveRespaldo('a', fecha))
  const ajenas = ['cuentas', 'estado:a', null, 7, 'respaldo:a:1999-02-30',
    claveRespaldo('a:b', hoy), claveRespaldo('ab', hoy)]
  const claves = [...ajenas, ...[...propias].reverse(), propias[8]]
  const copia = [...claves]
  assert.deepEqual(sobrantes(claves, 'a'), propias.slice(0, 2))
  assert.deepEqual(sobrantes(claves, 'a', 0), propias)
  assert.deepEqual(sobrantes(claves, 'a:b', 0), [claveRespaldo('a:b', hoy)])
  assert.deepEqual(sobrantes(claves, 'a', 9), [])
  assert.deepEqual(sobrantes(claves, 'a', -1), [])
  assert.deepEqual(claves, copia)
})
