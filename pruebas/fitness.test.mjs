import test from 'node:test'
import assert from 'node:assert/strict'
import { EJERCICIOS, GRUPOS } from '../js/datos/ejercicios.js'
import { RECETAS } from '../js/datos/recetas.js'
import {
  ejerciciosDe, reemplazos, ultimoRegistro, sugerencia, calcularPRs,
} from '../js/logica/entrenos.js'

const equipos = ['gym', 'mancuernas', 'corporal']
const porId = new Map(EJERCICIOS.map(e => [e.id, e]))

function validarCatalogo(datos, minimo) {
  assert.ok(datos.length >= minimo)
  for (const campo of ['id', 'nombre']) {
    assert.equal(new Set(datos.map(e => e[campo])).size, datos.length)
  }
  for (const e of datos) {
    assert.match(e.id, /^[a-z0-9]+(?:-[a-z0-9]+)*$/)
    assert.ok(e.nombre.trim())
  }
}

function validarTextos(lista, minimo) {
  assert.ok(Array.isArray(lista) && lista.length >= minimo)
  assert.equal(new Set(lista).size, lista.length)
  for (const texto of lista) assert.ok(texto.trim())
}

test('ejercicios con fichas completas y grupos cubiertos', () => {
  validarCatalogo(EJERCICIOS, 54)
  assert.deepEqual(GRUPOS, ['Pecho', 'Espalda', 'Piernas', 'Glúteos', 'Hombros', 'Bíceps', 'Tríceps', 'Core'])
  assert.deepEqual(new Set(EJERCICIOS.map(e => e.grupo)), new Set(GRUPOS))
  for (const e of EJERCICIOS) {
    assert.ok(e.patron.trim() && equipos.includes(e.equipo))
    assert.equal(typeof e.compuesto, 'boolean')
    for (const [campo, cantidad] of [['tecnica', 3], ['errores', 3], ['tips', 2]]) {
      validarTextos(e[campo], cantidad)
      assert.equal(e[campo].length, cantidad)
    }
  }
})

test('recetas por porción con instrucciones y valores compatibles', () => {
  validarCatalogo(RECETAS, 32)
  assert.deepEqual(new Set(RECETAS.map(r => r.momento)), new Set(['desayuno', 'comida', 'cena', 'snack', 'escuela', 'preentreno']))
  for (const r of RECETAS) {
    for (const n of [r.kcal, r.proteina, r.costo, r.minutos]) assert.ok(Number.isFinite(n) && n > 0)
    assert.ok(r.kcal >= 4 * r.proteina)
    validarTextos(r.ingredientes, 2)
    validarTextos(r.pasos, 2)
  }
})

test('entornos y reemplazos incluso cuando sólo hay una opción del mismo equipo', () => {
  assert.deepEqual(ejerciciosDe('gym'), EJERCICIOS)
  assert.deepEqual(ejerciciosDe('casa'), EJERCICIOS.filter(e => e.equipo !== 'gym'))
  for (const id of ['', 'inexistente', '__proto__', null]) assert.deepEqual(reemplazos(id), [])
  for (const e of EJERCICIOS) {
    const lista = reemplazos(e.id)
    assert.equal(lista.length, 3)
    assert.equal(new Set(lista.map(r => r.id)).size, 3)
    for (const r of lista) {
      assert.notEqual(r.id, e.id)
      assert.deepEqual(r, porId.get(r.id))
      assert.ok(e.grupo === r.grupo || e.patron === r.patron)
    }
    const posibles = EJERCICIOS.filter(r => r.id !== e.id && r.grupo === e.grupo)
    assert.deepEqual(new Set(lista.map(r => r.equipo)), new Set(posibles.map(r => r.equipo)))
    if (posibles.some(r => r.patron === e.patron)) assert.equal(lista[0].patron, e.patron)
  }
})

const serie = (peso, reps, rpe, ejercicioId = 'press-de-banca') => ({ ejercicioId, peso, reps, rpe })
const sesion = (fecha, ...series) => ({ fecha, series })
const hoy = '2026-12-22'
const ayer = '2026-12-21'
const press = 'press-de-banca'
const otra = serie(0, 15, 7, 'lagartija')

test('último registro filtra series, respeta fechas y desempata por captura sin reordenar', () => {
  const a = serie(30, 10, 6)
  const b = serie(35, 8, 8)
  const lista = Object.freeze([sesion(hoy, a), sesion(hoy, a, otra, b), sesion(ayer, b), sesion(hoy, otra)])
  assert.equal(ultimoRegistro([], press), null)
  assert.equal(ultimoRegistro(lista, 'ausente'), null)
  assert.deepEqual(ultimoRegistro(lista, press), { fecha: hoy, series: [a, b] })
})

test('sugerencia según el esfuerzo mayor de la última sesión y el tipo de carga', () => {
  const sugerir = (...series) => sugerencia([sesion(ayer, serie(20, 8, 10)), sesion(hoy, ...series)], press)
  assert.equal(sugerencia([], press), null)
  assert.equal(sugerir(serie(20, 8, null), serie(20, 8, 11)), null)
  assert.match(sugerir(serie(20, 8, 7)), /sube el peso/i)
  assert.match(sugerir(serie(20, 8, 8)), /mantén/i)
  assert.match(sugerir(serie(20, 8, 6), serie(20, 8, 9)), /mantén/i)
  assert.match(sugerir(serie(20, 8, 6), serie(20, 8, 10)), /baja/i)
  assert.match(sugerencia([sesion(hoy, otra)], 'lagartija'), /agrega una repetición/i)
  assert.match(sugerencia([sesion(hoy, { ...otra, rpe: 10 })], 'lagartija'), /reduce/i)
})

test('PR por Epley o repeticiones, sin confundir carga máxima con mejor estimación', () => {
  assert.deepEqual(calcularPRs([]), [])
  assert.equal(calcularPRs([sesion(hoy, serie(100, 1, 9))])[0].e1rm, 100)
  const lista = [sesion(ayer, serie(90, 10, 8), otra),
    sesion(hoy, serie(100, 3, 9), { ...otra, reps: 18 }, serie(200, 0, 9))]
  assert.deepEqual(calcularPRs(lista), [
    { ejercicioId: press, peso: 90, reps: 10, e1rm: 120, fecha: ayer },
    { ejercicioId: 'lagartija', peso: 0, reps: 18, e1rm: 0, fecha: hoy },
  ])
  assert.equal(calcularPRs([sesion(hoy, otra, { ...otra, peso: 5, reps: 3 }, otra)])[0].peso, 5)
})
