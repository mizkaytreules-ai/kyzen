import test from 'node:test'
import assert from 'node:assert/strict'
import { MODOS, BONO_GUERRA, habitoDelDia } from '../js/logica/energia.js'
import { generarRutina, rutinaMinima } from '../js/logica/entrenos.js'
import { EJERCICIOS } from '../js/datos/ejercicios.js'
import { calcularMacros } from '../js/logica/nutricion.js'
import { descubrimientos } from '../js/logica/espejo.js'
import { sumarDias } from '../js/logica/fechas.js'

test('los mínimos son específicos y solo cambian en supervivencia', () => {
  assert.deepEqual(MODOS.map(m => m[0]), ['supervivencia', 'normal', 'guerra'])
  assert.equal(BONO_GUERRA, 30)
  const base = Object.freeze({ nombre: 'Leer', xp: 25 })
  for (const modo of [null, 'normal', 'guerra']) assert.deepEqual(habitoDelDia(base, modo), base)
  assert.deepEqual(habitoDelDia(base, 'supervivencia'), { nombre: '5 minutos: Leer', xp: 15 })
  for (const id of ['biblia', 'entrenar', 'agua', 'bateria', 'estudiar', 'proyectos', 'dormir', 'finanzas']) {
    const minimo = habitoDelDia({ ...base, id, xp: 24 }, 'supervivencia')
    assert.doesNotMatch(minimo.nombre, /Leer/)
    assert.equal(minimo.xp, 10)
  }
})

test('otro usa la constante promedio de Mifflin', () => {
  const perfil = { peso: 70, edad: 30, estatura: 172, sexo: 'otro' }
  assert.equal(calcularMacros(perfil).kcal, Math.round((700 + 1075 - 150 - 78) * 1.55))
})

const vetos = { rodilla: ['sentadilla', 'desplante'], hombro: ['vertical', 'inclinado', 'frances'], espalda: ['bisagra'] }
const catalogo = new Map(EJERCICIOS.map(e => [e.id, e]))
const alimentos = ['vegetariana', 'sin-lacteos', 'sin-gluten', 'sin-cacahuate', 'sin-mariscos']
const combinaciones = Array.from({ length: 32 }, (_, n) => alimentos.filter((_, i) => n & (1 << i)))
for (let n = 0; n < 8; n++) {
  const restricciones = Object.keys(vetos).filter((_, i) => n & (1 << i))
  const prohibidos = restricciones.flatMap(r => vetos[r])
  test('rutinas con restricciones físicas: ' + (restricciones.join(', ') || 'ninguna'), () => {
    for (const semilla of [0, 'lunes', 'sábado', 12345]) {
      const minima = rutinaMinima({ restricciones, semilla })
      assert.equal(minima.length, 3)
      assert.equal(new Set(minima.map(r => catalogo.get(r.ejercicioId).grupo)).size, 3)
      for (const { ejercicioId, ...carga } of minima) {
        const e = catalogo.get(ejercicioId)
        assert.equal(e.equipo, 'corporal')
        assert.ok(!['dominada', 'remo-invertido', 'curl-femoral-deslizante', 'lagartija-con-pies-elevados'].includes(e.id))
        assert.ok(!prohibidos.includes(e.patron))
        assert.deepEqual(carga, { series: 1, reps: 10, descanso: 30 })
      }
      for (const entorno of ['gym', 'casa']) for (const minutos of [20, 40, 60]) {
        for (const enfoque of ['superior', 'inferior', 'completo']) for (const soloCorporal of [true, false]) {
          const opciones = { restricciones, semilla, entorno, minutos, enfoque, soloCorporal }
          const rutina = generarRutina(opciones)
          if (semilla === 0) {
            for (const comida of combinaciones) {
              const mezcla = [...restricciones, ...comida]
              assert.deepEqual(generarRutina({ ...opciones, restricciones: mezcla }), rutina)
              assert.deepEqual(rutinaMinima({ semilla, restricciones: mezcla }), minima)
            }
          }
          assert.ok(rutina.length)
          assert.ok(rutina.reduce((s, r) => s + r.series * (60 + r.descanso), 0) <= minutos * 60)
          for (const { ejercicioId } of rutina) {
            const e = catalogo.get(ejercicioId)
            assert.ok(!prohibidos.includes(e.patron))
            if (soloCorporal) assert.equal(e.equipo, 'corporal')
            if (entorno === 'casa') assert.notEqual(e.equipo, 'gym')
            if (enfoque !== 'completo') assert.equal(['Piernas', 'Glúteos'].includes(e.grupo), enfoque === 'inferior')
          }
        }
      }
    }
  })
}

const hoy = '2026-01-05'
const fecha = i => sumarDias(hoy, -i)
const dias = (n, crear) => Object.fromEntries(Array.from({ length: n }, (_, i) => [fecha(i + 1), crear(i)]))
const ver = (datos, extra = {}) => descubrimientos({ dias: datos, ...extra }, hoy)

test('vacío, días sin datos y ventana local de 60 días sin hoy', () => {
  assert.deepEqual(descubrimientos({}, hoy), { dias: 0, faltan: 7, hallazgos: [] })
  const datos = dias(10, () => ({ xp: {}, habitos: {}, agua: 0, checkin: null, sueno: null, comidas: [] }))
  for (const i of [-1, 0, 60, 61]) datos[fecha(i)] = { sueno: 7 }
  assert.deepEqual(ver(datos), { dias: 1, faltan: 6, hallazgos: [] })
})

test('tres contra cuatro no bastan, ni se rellenan datos ausentes', () => {
  const datos = dias(7, i => ({ sueno: i < 3 ? 7 : 6, checkin: { animo: i < 3 ? 1 : 5 } }))
  datos[hoy] = datos[fecha(1)]
  datos[fecha(8)] = { sueno: 7 }
  datos[fecha(9)] = { checkin: { animo: 1 } }
  assert.deepEqual(ver(datos).hallazgos, [])
})

test('diferencias pequeñas en ánimo y cumplimiento se omiten', () => {
  const datos = dias(8, i => ({
    sueno: i < 4 ? 7 : 6, checkin: { animo: i < 2 ? 4 : 3 },
    habitos: { a: 'hecho', b: i ? 'hecho' : 'saltado' },
  }))
  assert.deepEqual(ver(datos).hallazgos, [])
})

test('ánimo menor con más sueño, sin hábitos', () => {
  const datos = dias(8, i => ({ sueno: i < 4 ? 7 : 6, checkin: { animo: i < 4 ? 2 : 5 } }))
  const { hallazgos, faltan } = ver(datos, { habitos: [] })
  assert.equal(faltan, 0)
  assert.equal(hallazgos.length, 1)
  assert.equal(hallazgos[0].muestra, 8)
  assert.match(hallazgos[0].texto, /ánimo fue de 2.0.*4 días.*5.0.*4 días/)
})

test('meta personalizada y límite inclusivo de 0.7', () => {
  const datos = dias(20, i => ({ agua: i < 10 ? 6 : 5, checkin: { animo: i < 7 ? 4 : 3 } }))
  assert.equal(ver(datos).hallazgos.length, 0)
  assert.equal(ver(datos, { perfil: { metaAgua: 6 } }).hallazgos.length, 1)
})

test('entrenar no mejora por sí solo el cumplimiento de los demás hábitos', () => {
  const datos = dias(8, i => ({ habitos: { entrenar: i < 4 ? 'hecho' : 'saltado', leer: 'hecho' } }))
  assert.deepEqual(ver(datos).hallazgos, [])
})

test('sesiones, ánimo y hábitos se ordenan por magnitud y se limitan a cuatro', () => {
  const entrenos = []
  const datos = dias(8, i => {
    if (i < 4) entrenos.push({ fecha: fecha(i + 1), series: [{ reps: 10 }] })
    return { sueno: i < 4 ? 8 : 6, agua: i < 4 ? 8 : 4, descarga: i >= 4,
      checkin: { animo: i < 4 ? 4 : 3 }, habitos: { leer: i < 4 ? 'hecho' : 'saltado' } }
  })
  const { hallazgos } = ver(datos, { entrenos })
  assert.equal(hallazgos.length, 4)
  assert.match(hallazgos[0].titulo, /hábitos/)
  assert.match(hallazgos[1].titulo, /otros hábitos/)
})

test('se comparan días de la semana con tres muestras por día y 15 puntos de diferencia', () => {
  const datos = {}
  for (let i = 0; i < 3; i++) {
    datos[fecha(7 * i + 1)] = { habitos: { a: 'hecho' } }
    datos[fecha(7 * i + 2)] = { habitos: Object.fromEntries(Array.from({ length: 20 }, (_, j) => [j, j < 3 ? 'saltado' : 'hecho'])) }
    if (i < 2) assert.deepEqual(ver(datos).hallazgos, [])
  }
  assert.match(ver(datos).hallazgos[0].texto, /100 %.*domingos.*85 %.*sábados/)
})

test('los hábitos sin marcar cuentan como pendientes solo desde que existen', () => {
  const habitos = ['a', 'b', 'c', 'd'].map(id => ({ id }))
  const datos = dias(12, i => ({ sueno: i % 2 ? 8 : 5, habitos: Object.fromEntries(habitos.slice(0, i % 2 ? 4 : 1).map(h => [h.id, 'hecho'])) }))
  assert.match(ver(datos, { habitos }).hallazgos[0].texto, /100 %.*7 horas.*(25|40) %/)
  const nuevo = dias(12, i => ({ sueno: i < 6 ? 8 : 5, habitos: i < 6 ? { a: 'hecho', b: 'hecho' } : { a: 'hecho' } }))
  assert.deepEqual(ver(nuevo, { habitos }).hallazgos, [])
})
