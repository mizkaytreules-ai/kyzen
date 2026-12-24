import { sumarDias } from './fechas.js'

const esMarca = valor => valor === 'hecho' || valor === 'saltado'
const positivo = valor => Number.isFinite(valor) && valor > 0
const decimal = valor => Math.round(valor * 10) / 10
const promedio = valores => valores.length
  ? valores.reduce((suma, valor) => suma + valor, 0) / valores.length : null

function primerasMarcas(dias) {
  const inicio = new Map()
  for (const [fecha, dia] of Object.entries(dias ?? {})) {
    for (const [id, valor] of Object.entries(dia?.habitos ?? {})) {
      if (esMarca(valor) && (!inicio.has(id) || fecha < inicio.get(id))) inicio.set(id, fecha)
    }
  }
  return inicio
}

function cumplimiento(marcas, habitos, inicio, fecha) {
  const valores = Object.values(marcas).filter(esMarca)
  if (!valores.length) return null
  const pendientes = habitos.filter(({ id }) => inicio.get(id) <= fecha && !esMarca(marcas[id]))
  return 100 * valores.filter(v => v === 'hecho').length / (valores.length + pendientes.length)
}

function preparar(estado) {
  const sesiones = new Map()
  for (const { fecha, series } of estado.entrenos ?? []) {
    let volumen = sesiones.get(fecha) ?? null
    for (const { peso, reps } of series ?? []) {
      if (positivo(peso) && positivo(reps)) volumen = (volumen ?? 0) + peso * reps
    }
    // La sesión existe aunque solo haya ejercicios con peso corporal.
    sesiones.set(fecha, volumen)
  }
  return { estado, sesiones, inicio: primerasMarcas(estado.dias) }
}

function resumen({ estado, sesiones, inicio }, hasta, dias) {
  const meta = estado.perfil?.metaAgua ?? 8
  const animo = [], sueno = [], habitos = []
  let xp = null, volumen = null, entrenos = 0, agua = 0, hayDatos = false
  for (let i = 0; i < dias; i++) {
    const fecha = sumarDias(hasta, -i)
    const d = estado.dias?.[fecha] ?? {}
    const pct = cumplimiento(d.habitos ?? {}, estado.habitos ?? [], inicio, fecha)
    if (pct !== null) habitos.push(pct)
    const valor = d.checkin?.animo
    if (Number.isFinite(valor) && valor >= 1 && valor <= 5) animo.push(valor)
    if (positivo(d.sueno)) sueno.push(d.sueno)
    if (positivo(d.agua) && d.agua >= meta) agua++
    if (sesiones.has(fecha) || d.habitos?.entrenar === 'hecho') entrenos++
    if (sesiones.get(fecha) != null) volumen = (volumen ?? 0) + sesiones.get(fecha)
    for (const puntos of Object.values(d.xp ?? {})) {
      if (positivo(puntos)) xp = (xp ?? 0) + puntos
    }
    if (positivo(d.agua) || d.checkin?.reflexion || Object.keys(d.checkin?.pilares ?? {}).length ||
        d.comidas?.length || d.descarga || d.pausas || d.energia || d.enfoque || d.reto?.hecho ||
        Object.values(d.suplementos ?? {}).some(Boolean)) hayDatos = true
  }
  hayDatos ||= !!(entrenos || xp || animo.length || sueno.length || habitos.length)
  return {
    xp: xp === null ? null : Math.round(xp), volumen,
    entrenos: hayDatos ? entrenos : null, agua: hayDatos ? agua : null,
    animo: promedio(animo), sueno: promedio(sueno),
    habitos: habitos.length ? Math.round(promedio(habitos)) : null,
  }
}

export function semanas(estado = {}, hoy, n = 8) {
  const datos = preparar(estado)
  return Array.from({ length: n }, (_, i) => {
    const hasta = sumarDias(hoy, (i + 1 - n) * 7)
    const { xp, entrenos, volumen, animo, sueno, habitos } = resumen(datos, hasta, 7)
    return { desde: sumarDias(hasta, -6), hasta, xp, entrenos, volumen, animo, sueno, habitos }
  })
}

const medidas = [
  ['habitos', 'Hábitos cumplidos', '%'],
  ['animo', 'Ánimo', '/5'],
  ['sueno', 'Sueño', 'h'],
  ['agua', 'Días con meta de agua', 'días'],
  ['entrenos', 'Días de entreno', 'días'],
]

export function periodos(estado = {}, hoy, dias = 30) {
  const datos = preparar(estado)
  const reciente = resumen(datos, hoy, dias)
  const previo = resumen(datos, sumarDias(hoy, -dias), dias)
  return medidas.map(([id, nombre, unidad]) => {
    const actual = reciente[id] === null ? null : decimal(reciente[id])
    const anterior = previo[id] === null ? null : decimal(previo[id])
    const cambio = actual === null || anterior === null ? null : decimal(actual - anterior)
    return { id, nombre, unidad, actual, anterior, cambio }
  })
}

export function constancia(estado = {}, hoy, dias = 30) {
  const inicio = primerasMarcas(estado.dias)
  const fechas = Array.from({ length: dias }, (_, i) => sumarDias(hoy, -i))
  return (estado.habitos ?? []).map(({ id, nombre, icono }) => {
    let hechos = 0, posibles = 0
    for (const fecha of fechas) {
      if (!inicio.has(id) || fecha < inicio.get(id)) break
      const dia = estado.dias?.[fecha]
      const marca = dia?.habitos?.[id]
      if (dia?.descarga || marca === 'saltado' || (fecha === hoy && marca !== 'hecho')) continue
      posibles++
      if (marca === 'hecho') hechos++
    }
    return { id, nombre, icono, hechos, posibles, pct: posibles ? Math.round(100 * hechos / posibles) : null }
  }).sort((a, b) => (b.pct ?? -1) - (a.pct ?? -1))
}
