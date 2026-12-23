import { ESTANDARES } from '../datos/estandares.js'
import { EJERCICIOS } from '../datos/ejercicios.js'

export const RANGOS = [
  ['hierro', 'Hierro', '#9099a5'], ['bronce', 'Bronce', '#ce8655'],
  ['plata', 'Plata', '#ccd6e1'], ['oro', 'Oro', '#ffc747'],
  ['platino', 'Platino', '#69e1de'], ['esmeralda', 'Esmeralda', '#37d58b'],
  ['diamante', 'Diamante', '#75afff'], ['campeon', 'Campeón', '#b888ff'],
  ['elite', 'Élite KYZEN', '#ff587c'],
].map(([id, nombre, color]) => ({ id, nombre, color }))

export const GRUPOS_FUERZA = [
  { id: 'pecho', nombre: 'Pecho', de: ['Pecho'] },
  { id: 'espalda', nombre: 'Espalda', de: ['Espalda'] },
  { id: 'hombros', nombre: 'Hombros', de: ['Hombros'] },
  { id: 'brazos', nombre: 'Brazos', de: ['Bíceps', 'Tríceps'] },
  { id: 'piernas', nombre: 'Piernas', de: ['Piernas', 'Glúteos'] },
  { id: 'core', nombre: 'Core', de: ['Core'] },
]
const grupoDe = new Map(EJERCICIOS.map(e => [e.id, GRUPOS_FUERZA.find(g => g.de.includes(e.grupo)).id]))

export function desdePuntaje(p) {
  const puntaje = Math.max(0, Math.min(24, Number(p) || 0))
  const escalon = Math.floor(puntaje)
  const rango = RANGOS[Math.floor(escalon / 3)]
  const division = escalon === 24 ? null : ['I', 'II', 'III'][escalon % 3]
  return { puntaje, escalon, rango, division, nombre: rango.nombre + (division ? ' ' + division : '') }
}

export function e1rm(peso, reps, corporal = false) {
  return reps === 1 ? peso : peso * (30 + Math.min(reps, corporal ? 100 : 20)) / 30
}

function valida(id, peso, reps) {
  return grupoDe.has(id) && Number.isFinite(peso) && peso >= 0 &&
    (peso > 0 || ESTANDARES[id].fraccion > 0) && Number.isSafeInteger(reps) && reps > 0
}

export function evaluar(datos, perfil) {
  const { ejercicioId, peso, reps, series = 1 } = datos ?? {}
  const pc = perfil?.peso
  if (!Number.isFinite(pc) || pc <= 0 || !valida(ejercicioId, peso, reps) ||
      !Number.isSafeInteger(series) || series < 1) return null
  const { base, elite, fraccion } = ESTANDARES[ejercicioId]
  const grupo = grupoDe.get(ejercicioId)
  const mujer = grupo === 'piernas' ? 0.75 : grupo === 'core' ? 0.7 : 0.62
  const factor = perfil.sexo === 'm' ? mujer : perfil.sexo === 'otro' ? (1 + mujer) / 2 : 1
  const bono = 1 + Math.min(4, series - 1) / 100
  const corporal = fraccion > 0
  const estimar = (kg, n) => e1rm(kg + pc * fraccion, n, corporal) * bono
  const fuerza = estimar(peso, reps)
  if (!Number.isFinite(fuerza)) return null
  const proporcion = (fuerza / (pc * factor) - base) / (elite - base)
  // Estabiliza los umbrales exactos frente al error de punto flotante.
  const puntos = 24 * Math.max(0, proporcion) ** (1 / 1.15)
  const marca = desdePuntaje(Math.abs(puntos - Math.round(puntos)) < 1e-10 ? Math.round(puntos) : puntos)
  let siguiente = null
  if (marca.escalon < 24) {
    const i = marca.escalon + 1
    const meta = pc * factor * (base + (elite - base) * (i / 24) ** 1.15)
    const falta = meta / (bono * e1rm(1, reps, corporal)) - pc * fraccion - peso
    let kg = Math.max(0.5, Math.ceil(falta * 2 - 1e-10) / 2)
    const alcanza = (carga, n) => estimar(carga, n) >= meta * (1 - 1e-14)
    if (!alcanza(peso + kg, reps)) kg += 0.5
    const tope = corporal ? 100 : 20
    let n = reps + 1
    while (n <= tope && !alcanza(peso, n)) n++
    siguiente = { nombre: desdePuntaje(i).nombre, kg, reps: n <= tope ? n - reps : null }
  }
  return { ...marca, fuerza, siguiente }
}

// Sin perfil, el historial solo conoce el lastre. Para rankear sí se incluye el cuerpo.
function porDia(entrenos, ejercicioId, pc = 0) {
  const dias = new Map()
  const fraccion = ESTANDARES[ejercicioId]?.fraccion
  for (const { fecha, series } of entrenos ?? []) {
    for (const s of series ?? []) {
      const { peso, reps, rpe } = s
      if (s.ejercicioId !== ejercicioId || !valida(ejercicioId, peso, reps)) continue
      const dia = dias.get(fecha) ?? { fecha, series: [], mejor: null, e1rm: 0, volumen: 0 }
      dia.series.push({ peso, reps, rpe })
      dia.volumen += peso * reps
      const valor = e1rm(peso + pc * fraccion, reps, fraccion > 0)
      if (!dia.mejor || valor > dia.e1rm || (valor === dia.e1rm && reps > dia.mejor.reps)) {
        dia.mejor = { peso, reps }
        dia.e1rm = valor
      }
      dias.set(fecha, dia)
    }
  }
  return [...dias.values()].sort((a, b) => a.fecha.localeCompare(b.fecha))
}

export function historialDe(entrenos, ejercicioId) {
  return porDia(entrenos, ejercicioId)
}

export function mejorMarca(entrenos, ejercicioId, perfil) {
  if (!grupoDe.has(ejercicioId) || !(perfil?.peso > 0)) return null
  const { fraccion } = ESTANDARES[ejercicioId]
  let mejor = null
  for (const dia of porDia(entrenos, ejercicioId, perfil.peso)) {
    const series = dia.series.filter(s =>
      e1rm(s.peso + perfil.peso * fraccion, s.reps, fraccion > 0) >= dia.e1rm * 0.95).length
    const datos = { ejercicioId, ...dia.mejor, series, fecha: dia.fecha }
    const marca = evaluar(datos, perfil)
    if (marca && (!mejor || marca.fuerza >= mejor.fuerza)) mejor = { ...marca, ...datos }
  }
  return mejor
}

export function rangosDe(estado, permitidos = null) {
  const ids = new Set((estado.entrenos ?? []).flatMap(e => (e.series ?? []).map(s => s.ejercicioId)))
  const ejercicios = [...ids].filter(id => !permitidos || permitidos.includes(id))
    .map(id => mejorMarca(estado.entrenos, id, estado.perfil)).filter(Boolean)
    .sort((a, b) => b.puntaje - a.puntaje)
  const grupos = GRUPOS_FUERZA.map(({ id, nombre }) => {
    const mejor = ejercicios.find(e => grupoDe.get(e.ejercicioId) === id) ?? null
    return { id, nombre, puntaje: mejor?.puntaje ?? null, rango: mejor?.rango ?? null,
      division: mejor?.division ?? null, nombreRango: mejor?.nombre ?? null, mejor }
  })
  if (!ejercicios.length) return { ejercicios, grupos, global: null }
  const registrados = grupos.filter(g => g.mejor).length
  // Promedio de los 3 mejores grupos: registrar un músculo nuevo nunca baja el rango.
  const mejores = grupos.filter(g => g.mejor).sort((a, b) => b.puntaje - a.puntaje).slice(0, 3)
  const global = desdePuntaje(mejores.reduce((s, g) => s + g.puntaje, 0) / 3)
  const bajo = registrados < 3 ? grupos.find(g => !g.mejor) : mejores.at(-1)
  const meta = bajo.mejor?.siguiente
  const siguiente = global.escalon === 24 ? null : {
    nombre: desdePuntaje(global.escalon + 1).nombre, grupo: bajo.nombre,
    ejercicioId: bajo.mejor?.ejercicioId ?? null, kg: meta?.kg ?? null, reps: meta?.reps ?? null,
  }
  return { ejercicios, grupos, global: { ...global, registrados, siguiente } }
}

export function comparativa(grupos) {
  function lado(nombre, ids) {
    const datos = grupos.filter(g => ids.includes(g.id) && g.puntaje != null)
    return datos.length ? { nombre, puntaje: datos.reduce((s, g) => s + g.puntaje, 0) / datos.length } : null
  }
  const resultados = []
  function comparar(titulo, a, b) {
    if (!a || !b) return
    const diferencia = Math.abs(a.puntaje - b.puntaje)
    const texto = diferencia < 0.1 ? 'Ambos lados están parejos.'
      : (a.puntaje > b.puntaje ? a : b).nombre + ' lleva una ventaja de ' + diferencia.toFixed(1) + ' puntos.'
    resultados.push({ titulo, a, b, texto })
  }
  comparar('Empuje y jalón', lado('Empuje', ['pecho', 'hombros']), lado('Jalón', ['espalda']))
  comparar('Tren superior e inferior', lado('Tren superior', ['pecho', 'hombros', 'espalda', 'brazos']),
    lado('Tren inferior', ['piernas']))
  return resultados
}
