import test from 'node:test'
import assert from 'node:assert/strict'
import { EJERCICIOS } from '../js/datos/ejercicios.js'
import { ESTANDARES } from '../js/datos/estandares.js'
import { RANGOS, desdePuntaje, e1rm, evaluar, mejorMarca, historialDe, rangosDe, comparativa } from '../js/logica/rangos.js'

const perfil = { sexo: 'h', peso: 75 }
const banca = 'press-de-banca'
const serie = (peso, reps = 1, ejercicioId = banca) => ({ ejercicioId, peso, reps, rpe: 8 })

test('cada ejercicio tiene un estándar y unidad de carga correspondiente', () => {
  assert.deepEqual(Object.keys(ESTANDARES).sort(), EJERCICIOS.map(e => e.id).sort())
  for (const { id, equipo } of EJERCICIOS) {
    const { base, elite, fraccion, unidad } = ESTANDARES[id]
    assert.ok(base > 0 && elite > base && Number.isFinite(elite), id)
    assert.equal(unidad, { gym: 'total', corporal: 'corporal', mancuernas: 'mancuerna' }[equipo])
    if (equipo === 'corporal') assert.ok(fraccion > 0 && fraccion <= 1)
    else assert.equal(fraccion, 0)
    assert.equal(evaluar(serie((elite - fraccion) * 75, 1, id), perfil).escalon, 24)
  }
  assert.equal(ESTANDARES.lagartija.fraccion, 0.64)
  assert.equal(ESTANDARES.dominada.fraccion, 1)
})

test('25 escalones, divisiones y topes', () => {
  assert.deepEqual(RANGOS.map(r => r.id), 'hierro bronce plata oro platino esmeralda diamante campeon elite'.split(' '))
  assert.equal(desdePuntaje(-1).nombre, 'Hierro I')
  for (let i = 0; i < 24; i++) {
    const m = desdePuntaje(i + 0.99)
    assert.equal(m.escalon, i)
    assert.equal(m.rango, RANGOS[Math.floor(i / 3)])
    assert.equal(m.division, ['I', 'II', 'III'][i % 3])
  }
  assert.equal(desdePuntaje(100).nombre, 'Élite KYZEN')
  assert.equal(desdePuntaje(24).division, null)
})

test('referencias para 75 kg, límites de Epley y bono de series', () => {
  assert.equal(e1rm(100, 1), 100)
  assert.equal(e1rm(90, 30), 150)
  assert.equal(e1rm(30, 101, true), 130)
  assert.equal(evaluar({ ...serie(100), series: 8 }, perfil).fuerza, 104)
  assert.ok(['oro', 'platino'].includes(evaluar(serie(100), perfil).rango.id))
  assert.equal(evaluar(serie(150), perfil).rango.id, 'campeon')
  assert.ok(['plata', 'oro'].includes(evaluar(serie(100, 5, 'sentadilla-con-barra'), perfil).rango.id))
  assert.equal(evaluar(serie(0, 1, 'lagartija'), perfil).nombre, 'Hierro I')
  assert.equal(evaluar(serie(0, 40, 'lagartija'), perfil).rango.id, 'oro')
  assert.equal(evaluar(serie(10, 1, 'dominada'), perfil).fuerza, 85)
  assert.equal(evaluar(serie(10, 20), perfil).siguiente.reps, null)
  assert.equal(evaluar(serie(200), perfil).siguiente, null)
})

test('datos incompletos o imposibles', () => {
  for (const peso of [0, null, Infinity, NaN, -5]) assert.equal(evaluar(serie(50), { peso }), null)
  for (const s of [serie(0), serie(-1), serie(50, 0), serie(50, 1.5), serie(10, 1, 'constructor'),
    { ...serie(1), series: 0 }, {}, serie(Infinity)]) assert.equal(evaluar(s, perfil), null)
})

test('monotonía y suficiencia de los dos incrementos para todo el catálogo', () => {
  for (const ejercicioId of Object.keys(ESTANDARES)) {
    const { elite, fraccion } = ESTANDARES[ejercicioId]
    for (const sexo of ['h', 'm', 'otro']) for (const pc of [45, 63.7, 75, 112]) {
      for (const proporcion of [0, 0.16, 0.41, 0.72, 1]) for (const reps of [1, 2, 8, 19, 20, 40, 99, 100]) {
        const peso = Math.max(fraccion ? 0 : 0.25, pc * (elite - fraccion) * proporcion)
        const medir = (kg, n) => evaluar({ ejercicioId, peso: kg, reps: n, series: reps === 1 ? 1 : 4 }, { sexo, peso: pc })
        const m = medir(peso, reps)
        assert.ok(medir(peso + 0.5, reps).puntaje >= m.puntaje)
        assert.ok(medir(peso, reps + 1).puntaje >= m.puntaje)
        if (m.escalon === 24) {
          assert.equal(m.siguiente, null)
          continue
        }
        const paso = m.siguiente
        assert.equal(paso.nombre, desdePuntaje(m.escalon + 1).nombre)
        assert.ok(paso.kg > 0 && Number.isInteger(2 * paso.kg))
        assert.ok(medir(peso + paso.kg, reps).escalon > m.escalon, ejercicioId)
        assert.equal(medir(peso + paso.kg - 0.5, reps).escalon, m.escalon)
        if (paso.reps === null) assert.equal(medir(peso, 100).escalon, m.escalon)
        else {
          assert.ok(paso.reps > 0 && Number.isInteger(paso.reps))
          assert.ok(medir(peso, reps + paso.reps).escalon > m.escalon)
          assert.equal(medir(peso, reps + paso.reps - 1).escalon, m.escalon)
        }
      }
    }
  }
})

test('historial une sesiones por día y cuenta el 95 % inclusive', () => {
  const entrenos = [
    { fecha: '2026-03-02', series: [serie(100), serie(94)] },
    { fecha: '2026-03-01', series: [serie(100.5)] },
    { fecha: '2026-03-02', series: [serie(95), serie(0, 10, 'dominada')] },
  ]
  const historial = historialDe(entrenos, banca)
  assert.equal(historial.length, 2)
  assert.equal(historial[0].fecha, '2026-03-01')
  assert.equal(historial[1].volumen, 289)
  assert.equal(historial[1].e1rm, 100)
  assert.deepEqual(historial[1].mejor, { peso: 100, reps: 1 })
  const marca = mejorMarca(entrenos, banca, perfil)
  assert.equal(marca.series, 2)
  assert.equal(marca.fuerza, 101)
  assert.equal(marca.fecha, '2026-03-02')
  assert.equal(mejorMarca([], banca, perfil), null)
})

test('grupos, filtro, promedio global y comparaciones con registros', () => {
  const series = [serie(100), serie(10, 1, 'press-con-mancuernas'), serie(0, 10, 'dominada'),
    serie(80, 1, 'sentadilla-con-barra'), serie(30, 1, 'press-militar'), serie(25, 1, 'curl-con-barra-z'),
    serie(20, 1, 'crunch-en-polea')]
  const estado = { perfil, entrenos: [{ fecha: '2026-01-01', series }] }
  assert.equal(rangosDe(estado, []).global, null)
  const uno = rangosDe(estado, [banca])
  assert.equal(uno.grupos.length, 6)
  assert.equal(uno.global.puntaje, uno.ejercicios[0].puntaje / 3) // se promedia sobre al menos 3 grupos
  assert.equal(uno.global.siguiente.ejercicioId, null)
  assert.deepEqual(comparativa(uno.grupos), [])
  const todos = rangosDe(estado)
  assert.equal(todos.global.registrados, 6)
  assert.equal(todos.grupos[0].mejor.ejercicioId, banca)
  assert.equal(comparativa(todos.grupos).length, 2)
  const orden = [...todos.grupos].sort((a, b) => b.puntaje - a.puntaje)
  assert.ok(Math.abs(todos.global.puntaje - orden.slice(0, 3).reduce((s, g) => s + g.puntaje, 0) / 3) < 1e-9)
  assert.ok(todos.global.puntaje >= uno.global.puntaje, 'registrar más grupos nunca baja el rango')
  const menor = orden[2]
  assert.equal(todos.global.siguiente.grupo, menor.nombre)
  assert.equal(todos.global.siguiente.kg, menor.mejor.siguiente.kg)
})

test('umbrales exactos por sexo y grupo, con la curva de la división', () => {
  for (const [id, factor] of [[banca, 0.62], ['sentadilla-con-barra', 0.75], ['press-pallof', 0.7]]) {
    const { base, elite } = ESTANDARES[id]
    for (const [sexo, ajuste] of [['h', 1], ['m', factor], ['otro', (1 + factor) / 2]]) {
      for (let i = 1; i <= 24; i++) {
        const peso = 75 * ajuste * (base + (elite - base) * (i / 24) ** 1.15)
        assert.equal(evaluar(serie(peso, 1, id), { peso: 75, sexo }).escalon, i)
        assert.equal(evaluar(serie(peso - 0.01, 1, id), { peso: 75, sexo }).escalon, i - 1)
      }
    }
  }
})

test('global en Élite y registro corporal con lastre y sin él', () => {
  const series = EJERCICIOS.map(e => serie(ESTANDARES[e.id].elite * 75, 1, e.id))
  const { global } = rangosDe({ perfil, entrenos: [{ fecha: '2026-01-01', series }] })
  assert.equal(global.puntaje, 24)
  assert.equal(global.siguiente, null)
  const entrenos = [{ fecha: '2026-01-01', series: [serie(0, 12, 'dominada'), serie(5, 1, 'dominada')] }]
  assert.equal(mejorMarca(entrenos, 'dominada', perfil).fuerza, 105)
  assert.equal(historialDe(entrenos, 'dominada')[0].e1rm, 5)
})
