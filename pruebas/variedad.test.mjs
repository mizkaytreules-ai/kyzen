import test from 'node:test'
import assert from 'node:assert/strict'
import { RETOS } from '../js/datos/retos.js'
import { RAPIDAS } from '../js/datos/rapidas.js'
import { RECETAS } from '../js/datos/recetas.js'
import { retoDelDia, XP_RETO } from '../js/logica/retos.js'
import { reconocer, recetaPermitida } from '../js/logica/comida.js'
import { sumarDias } from '../js/logica/fechas.js'

const cuerpo = ['rodilla','hombro','espalda']
const todas = [...cuerpo,'vegetariana','sin-lacteos','sin-gluten','sin-cacahuate','sin-mariscos']
const combinaciones = lista => lista.reduce((grupos,x) => grupos.concat(grupos.map(g => [...g,x])), [[]])
const compatible = (r, restricciones) => !r.evita.some(x => restricciones.includes(x))

function validar(datos, tipos, minimo) {
  assert.equal(new Set(datos.map(r => r.id)).size, datos.length)
  for (const tipo of tipos) assert.ok(datos.filter(r => r.tipo === tipo).length >= minimo)
  for (const r of datos) {
    assert.ok(tipos.includes(r.tipo) && r.id && r.icono)
    assert.ok(r.evita.every(x => cuerpo.includes(x)))
  }
}

test('retos completos, preferencias y prioridad del historial', () => {
  validar(RETOS, ['fisico','mental','hidratacion','enfoque'], 8)
  assert.equal(XP_RETO, 50)
  for (const r of RETOS) {
    assert.ok(r.titulo && r.texto && r.gym === false)
    assert.ok(Number.isInteger(r.segundos) && r.segundos >= 0 && r.segundos <= 900)
  }
  const fecha = '2026-12-22'
  const semana = Array.from({length:7}, (_,i) => sumarDias(fecha,i))
  for (const [estado,tipo] of [
    [{perfil:{objetivo:'volumen'}},'fisico'],
    [{perfil:{objetivo:'disciplina'}},'enfoque'],
    [{habitos:[{id:'agua'}]},'hidratacion'],
    [{dias:Object.fromEntries(semana.map(f => [f,{checkin:{pilares:{mental:1}}}]))},'mental'],
  ]) {
    assert.equal(semana.filter(f => retoDelDia(estado,f).tipo === tipo).length, 3)
  }
  const elegido = retoDelDia({},fecha)
  const dias = { [sumarDias(fecha,-1)]: {reto:{id:elegido.id}} }
  assert.notEqual(retoDelDia({dias},fecha).tipo,elegido.tipo)
  dias[fecha] = {reto:{id:elegido.id,hecho:true}}
  assert.equal(retoDelDia({dias},fecha).id,elegido.id)
})

test('365 días × 256 combinaciones × tres modos, sin depender de retos guardados', () => {
  const fechas = Array.from({length:365}, (_,i) => sumarDias('2027-12-01',i))
  for (const energia of ['normal','supervivencia','guerra']) {
    const dias = Object.fromEntries(fechas.map(f => [f,{energia}]))
    for (const restricciones of combinaciones(todas)) {
      const estado = { perfil:{restricciones}, dias }
      const recientes = []
      let ayer
      for (const fecha of fechas) {
        const r = retoDelDia(estado, fecha)
        assert.ok(compatible(r,restricciones))
        assert.ok(energia !== 'supervivencia' || r.segundos <= 300)
        assert.notEqual(r.tipo, ayer)
        assert.ok(!recientes.includes(r.id))
        recientes.push(r.id)
        if (recientes.length > 7) recientes.shift()
        ayer = r.tipo
      }
      assert.equal(retoDelDia(estado,fechas.at(-1)).id, recientes.at(-1))
    }
  }
})

test('rápidas con minutos exactos y dos opciones incluso con restricciones simultáneas', () => {
  const tipos = ['movilidad','hiit','core']
  validar(RAPIDAS, tipos, 5)
  assert.ok(RAPIDAS.length >= 18)
  for (const tipo of tipos) for (const restricciones of combinaciones(cuerpo)) {
    assert.ok(RAPIDAS.filter(r => r.tipo === tipo && compatible(r, restricciones)).length >= 2)
  }
  for (const r of RAPIDAS) {
    assert.ok(r.nombre && r.minutos >= 4 && r.minutos <= 15)
    let total = 0
    for (const p of r.pasos) {
      assert.ok(p.nombre && p.nota && p.segundos > 0 && p.descanso >= 0)
      total += p.segundos + p.descanso
      if (/salto|sentadilla|marcha/i.test(p.nombre)) assert.ok(r.evita.includes('rodilla'))
      if (/plancha|boxeo/i.test(p.nombre)) assert.ok(r.evita.includes('hombro'))
    }
    assert.equal(total,r.minutos * 60)
    if (r.tipo === 'hiit') {
      assert.match(r.pasos[0].nombre,/calentamiento/i)
      assert.match(r.pasos.at(-1).nombre,/vuelta a la calma/i)
    }
  }
})

test('seis momentos, ingredientes identificables y exclusión por categoría y alimento', () => {
  assert.ok(RECETAS.length >= 64)
  for (const momento of ['desayuno','comida','cena','snack','escuela','preentreno']) {
    assert.ok(RECETAS.filter(r => r.momento === momento).length >= 10)
  }
  const reglas = [
    [/queso|panela|requesón|leche|yogur/i,'sin-lacteos','lácteos'],
    [/avena|trigo|harina|pasta|bolillo|pan integral/i,'sin-gluten','gluten'],
    [/cacahuate|nuez|almendra/i,'sin-cacahuate','cacahuates'],
    [/pollo|cerdo|jamón|\bres\b|pavo/i,'vegetariana','carne'],
    [/atún|tilapia|pescado|sardina/i,'sin-mariscos','pescado'],
    [/camar[oó]n/i,'sin-mariscos','mariscos'],
    [/huevo/i,null,'huevos'],
  ]
  const cubiertas = new Set()
  for (const r of RECETAS.slice(32)) {
    if (r.momento === 'escuela') assert.match(r.pasos.join(' '),/refrigera/i)
    for (const linea of r.ingredientes) {
      const { ingredientes } = reconocer(linea)
      assert.ok(ingredientes.length, linea)
      for (const i of ingredientes)
        assert.equal(recetaPermitida(r,{alimentacion:{evita:i.nombre}}),false,r.id + ' ' + i.id)
    }
    for (const [patron, regla, texto] of reglas) {
      if (!patron.test(r.ingredientes.join(' '))) continue
      cubiertas.add(texto)
      const perfiles = [{restriccionesOtro:'alergia a ' + texto}]
      if (regla) perfiles.push({restricciones:[regla]})
      if (regla === 'sin-mariscos') perfiles.push({restricciones:['vegetariana']})
      for (const perfil of perfiles) assert.equal(recetaPermitida(r,{perfil}),false,r.id + ' ' + texto)
      assert.equal(recetaPermitida(r,{alimentacion:{evita:texto}}),false,r.id + ' ' + texto)
    }
  }
  assert.equal(cubiertas.size,reglas.length)
})
