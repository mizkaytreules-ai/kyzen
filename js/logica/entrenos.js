import { e1rm as estimar } from './rangos.js'
import { ESTANDARES } from '../datos/estandares.js'
import { EJERCICIOS } from '../datos/ejercicios.js'

export function ejerciciosDe(entorno) {
  return EJERCICIOS.filter(e => entorno === 'gym' || e.equipo !== 'gym')
}

export function reemplazos(id) {
  const base = EJERCICIOS.find(e => e.id === id)
  if (!base) return []
  const opciones = EJERCICIOS.filter(e => e.id !== id && e.grupo === base.grupo)
  const elegidos = []
  const equipos = new Set()
  while (elegidos.length < 3 && opciones.length) {
    const puntos = e => (equipos.has(e.equipo) ? 0 : 4)
      + (e.patron === base.patron ? 2 : 0) + Number(e.equipo !== base.equipo)
    opciones.sort((a, b) => puntos(b) - puntos(a))
    const siguiente = opciones.shift()
    equipos.add(siguiente.equipo)
    elegidos.push(siguiente)
  }
  return elegidos
}

export function ultimoRegistro(entrenos, ejercicioId) {
  let ultimo = null
  for (const entreno of entrenos) {
    if (ultimo && entreno.fecha < ultimo.fecha) continue
    const series = entreno.series.filter(s => s.ejercicioId === ejercicioId)
    if (series.length) ultimo = { fecha: entreno.fecha, series }
  }
  return ultimo
}

export function sugerencia(entrenos, ejercicioId) {
  const ultimo = ultimoRegistro(entrenos, ejercicioId)
  if (!ultimo) return null
  const esfuerzos = ultimo.series.map(s => s.rpe).filter(r => Number.isFinite(r) && r >= 1 && r <= 10)
  if (!esfuerzos.length) return null
  const rpe = Math.max(...esfuerzos)
  const conPeso = ultimo.series.some(s => s.peso > 0)
  if (rpe >= 10) return conPeso
    ? 'Baja un poco el peso y conserva la técnica.'
    : 'Reduce las repeticiones para terminar con margen.'
  if (rpe > 7) return 'Mantén la carga y las repeticiones hasta que se sientan más fáciles.'
  return conPeso
    ? 'Sube el peso con el incremento más pequeño disponible si mantienes la técnica.'
    : 'Agrega una repetición por serie sin perder la postura.'
}

export function calcularPRs(entrenos) {
  const mejores = new Map()
  for (const { fecha, series } of entrenos) {
    for (const { ejercicioId, peso, reps } of series) {
      if (!Number.isFinite(peso) || peso < 0 || !Number.isInteger(reps) || reps < 1) continue
      const e1rm = estimar(peso, reps, ESTANDARES[ejercicioId]?.unidad === 'corporal')
      const previo = mejores.get(ejercicioId)
      if (!previo || e1rm > previo.e1rm ||
          (peso === 0 && previo.peso === 0 && reps > previo.reps)) {
        mejores.set(ejercicioId, { ejercicioId, peso, reps, e1rm, fecha })
      }
    }
  }
  return [...mejores.values()]
}
