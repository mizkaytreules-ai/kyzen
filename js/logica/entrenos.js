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

const gruposPorEnfoque = {
  completo: ['Piernas', 'Pecho', 'Espalda', 'Glúteos', 'Hombros', 'Core'],
  superior: ['Pecho', 'Espalda', 'Hombros', 'Bíceps', 'Tríceps'],
  inferior: ['Piernas', 'Glúteos', 'Piernas', 'Glúteos', 'Piernas', 'Glúteos'],
}

function compatibles(entorno, restricciones, soloCorporal) {
  const evitar = new Set()
  if (restricciones.includes('rodilla')) evitar.add('sentadilla').add('desplante')
  if (restricciones.includes('hombro')) evitar.add('vertical').add('inclinado').add('frances')
  if (restricciones.includes('espalda')) evitar.add('bisagra')
  return ejerciciosDe(entorno).filter(e => !evitar.has(e.patron) && (!soloCorporal || e.equipo === 'corporal'))
}

function selector(semilla) {
  let estado = 0
  for (const letra of String(semilla)) estado = (31 * estado + letra.charCodeAt(0)) >>> 0
  return opciones => {
    estado = (Math.imul(estado, 1664525) + 1013904223) >>> 0
    return opciones[Math.floor(estado / 2 ** 32 * opciones.length)]
  }
}

export function rutinaMinima({ semilla = 0, restricciones = [] } = {}) {
  const conApoyo = ['dominada', 'remo-invertido', 'lagartija-con-pies-elevados', 'curl-femoral-deslizante', 'extension-en-pared']
  let opciones = compatibles('casa', restricciones, true).filter(e => !conApoyo.includes(e.id))
  const elegir = selector(semilla)
  return Array.from({ length: 3 }, () => {
    const ejercicio = elegir(opciones)
    opciones = opciones.filter(e => e.grupo !== ejercicio.grupo)
    return { ejercicioId: ejercicio.id, series: 1, reps: 10, descanso: 30 }
  })
}

export function generarRutina({ entorno, minutos, enfoque, semilla = 0, restricciones = [], soloCorporal = false }) {
  const disponibles = compatibles(entorno, restricciones, soloCorporal)
  const elegir = selector(semilla)
  const rutina = []
  const patrones = new Set()
  let restante = minutos * 60
  const series = minutos === 20 ? 2 : 3
  for (const grupo of gruposPorEnfoque[enfoque]) {
    const candidatos = disponibles.filter(e => e.grupo === grupo && !patrones.has(e.patron))
    if (!candidatos.length) continue
    const principales = candidatos.filter(e => e.compuesto)
    const opciones = principales.length ? principales : candidatos
    const ejercicio = elegir(opciones)
    const descanso = ejercicio.compuesto && minutos > 20 ? 90 : 60
    // Un minuto por serie y el último descanso para cambiar de ejercicio.
    const duracion = series * (60 + descanso)
    if (duracion > restante) break
    restante -= duracion
    patrones.add(ejercicio.patron)
    rutina.push({ ejercicioId: ejercicio.id, series, reps: ejercicio.compuesto ? 10 : 12, descanso })
  }
  return rutina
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
      const e1rm = peso * (30 + reps) / 30
      const previo = mejores.get(ejercicioId)
      if (!previo || e1rm > previo.e1rm ||
          (peso === 0 && previo.peso === 0 && reps > previo.reps)) {
        mejores.set(ejercicioId, { ejercicioId, peso, reps, e1rm, fecha })
      }
    }
  }
  return [...mejores.values()]
}
