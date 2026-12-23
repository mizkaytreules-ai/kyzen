import { sumarDias } from './fechas.js'

const semana = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado']
const promedio = valores => valores.reduce((suma, valor) => suma + valor, 0) / valores.length

function cumplimiento(marcas) {
  if (!marcas.length) return null
  return 100 * marcas.filter(([, valor]) => valor === 'hecho').length / marcas.length
}

function registros(estado, hoy) {
  const sesiones = new Set((estado.entrenos ?? []).map(e => e.fecha))
  const meta = estado.perfil?.metaAgua ?? 8
  const filas = []
  // Un hábito cuenta desde el primer día en que se marcó: antes de eso no era un pendiente.
  const desde = new Map()
  for (const f of Object.keys(estado.dias ?? {}).sort()) {
    for (const id of Object.keys(estado.dias[f]?.habitos ?? {})) if (!desde.has(id)) desde.set(id, f)
  }
  for (let i = 1; i <= 60; i++) {
    const fecha = sumarDias(hoy, -i)
    const d = estado.dias?.[fecha] ?? {}
    const marcas = Object.entries(d.habitos ?? {}).filter(([, v]) => v === 'hecho' || v === 'saltado')
    // Si ese día se marcó algún hábito, los que quedaron sin marcar son pendientes reales.
    if (marcas.length) {
      for (const { id } of estado.habitos ?? []) {
        if (desde.get(id) <= fecha && !marcas.some(([m]) => m === id)) marcas.push([id, 'pendiente'])
      }
    }
    const animo = d.checkin?.animo
    const entreno = sesiones.has(fecha) || d.habitos?.entrenar === 'hecho'
    // El estado inicial trae cero vasos aun cuando no se registró agua.
    const agua = d.agua > 0 ? d.agua >= meta : null
    const sueno = Number.isFinite(d.sueno) ? d.sueno >= 7 : null
    if (!marcas.length && !entreno && agua === null && sueno === null && !d.checkin?.animo &&
        !d.checkin?.reflexion && !Object.keys(d.checkin?.pilares ?? {}).length &&
        !d.comidas?.length && !d.descarga && !d.pausas && !d.energia &&
        !Object.values(d.suplementos ?? {}).some(Boolean) && !Object.values(d.xp ?? {}).some(x => x > 0)) continue
    filas.push({
      dia: new Date(fecha + 'T12:00:00').getDay(),
      sueno, agua,
      entreno: entreno || (marcas.length || d.descarga ? false : null),
      animo: animo >= 1 && animo <= 5 ? animo : null,
      cumplimiento: cumplimiento(marcas),
      otros: cumplimiento(marcas.filter(([id]) => id !== 'entrenar')),
    })
  }
  return filas
}

export function descubrimientos(estado = {}, hoy) {
  const filas = registros(estado, hoy)
  const dias = filas.length
  const resultados = []
  function informar(icono, titulo, medida, a, b) {
    const animo = medida === 'animo'
    const diferencia = Math.abs(promedio(a.valores) - promedio(b.valores))
    if (diferencia + 1e-10 < (animo ? 0.7 : 15)) return
    const dato = grupo => {
      const valor = promedio(grupo.valores)
      return `${animo ? valor.toFixed(1) + '/5' : Math.round(valor) + ' %'} ${grupo.nombre} (${grupo.valores.length} días)`
    }
    const indicador = animo ? 'ánimo' : medida === 'otros' ? 'cumplimiento de los demás hábitos' : 'cumplimiento de hábitos'
    const texto = `Tu ${indicador} fue de ${dato(a)} y de ${dato(b)}.`
    // Compara ambas escalas como fracción de su recorrido total.
    const magnitud = diferencia / (animo ? 4 : 100)
    resultados.push({ magnitud, icono, titulo, texto, muestra: a.valores.length + b.valores.length })
  }

  function comparar(icono, titulo, factor, medida, si, no) {
    const grupo = (valor, nombre) => ({
      nombre, valores: filas.filter(f => f[factor] === valor && f[medida] != null).map(f => f[medida]),
    })
    const a = grupo(true, si)
    const b = grupo(false, no)
    if (a.valores.length >= 4 && b.valores.length >= 4) informar(icono, titulo, medida, a, b)
  }

  const descanso = ['con 7 horas de sueño o más', 'con menos de 7 horas']
  const ejercicio = ['cuando entrenaste', 'cuando no registraste entrenamiento']
  comparar('🌙', 'Sueño y hábitos', 'sueno', 'cumplimiento', ...descanso)
  comparar('💧', 'Agua y ánimo', 'agua', 'animo', 'al cumplir tu meta de agua', 'al quedarte por debajo de tu meta')
  comparar('💪', 'Entrenamiento y ánimo', 'entreno', 'animo', ...ejercicio)
  comparar('🏃', 'Entrenamiento y otros hábitos', 'entreno', 'otros', ...ejercicio)
  comparar('😴', 'Sueño y ánimo', 'sueno', 'animo', ...descanso)

  const grupos = semana.map((nombre, dia) => ({
    nombre: 'los ' + (dia === 0 || dia === 6 ? nombre + 's' : nombre),
    valores: filas.filter(f => f.dia === dia && f.cumplimiento != null).map(f => f.cumplimiento),
  })).filter(g => g.valores.length >= 3).sort((a, b) => promedio(b.valores) - promedio(a.valores))
  if (grupos.length >= 2) informar('📅', 'Hábitos por día de la semana', 'cumplimiento', grupos[0], grupos.at(-1))

  const hallazgos = resultados.sort((a, b) => b.magnitud - a.magnitud).slice(0, 4)
    .map(({ magnitud, ...hallazgo }) => hallazgo)
  return { dias, faltan: Math.max(0, 7 - dias), hallazgos }
}
