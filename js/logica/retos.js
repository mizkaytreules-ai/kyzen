import { RETOS } from '../datos/retos.js'

export const XP_RETO = 50
const porId = new Map(RETOS.map(r => [r.id, r]))
const tipos = ['fisico', 'mental', 'hidratacion', 'enfoque']
const porTipo = Object.fromEntries(tipos.map(t => [t, RETOS.filter(r => r.tipo === t)]))
const diasMes = Array.from({length:32}, (_,n) => String(n).padStart(2,'0'))
const afinidad = {
  entrenar: 'fisico', agua: 'hidratacion', biblia: 'mental', dormir: 'mental',
  estudiar: 'enfoque', proyectos: 'enfoque', bateria: 'enfoque', finanzas: 'enfoque',
}
const pilares = { salud: 'fisico', mental: 'mental', espiritual: 'mental',
  estudio: 'enfoque', musica: 'enfoque', finanzas: 'enfoque' }

function prioridades(estado, dia) {
  const puntos = { fisico: 0, mental: 0, hidratacion: 0, enfoque: 0 }
  const objetivo = estado.perfil?.objetivo
  if (objetivo === 'disciplina') puntos.enfoque += 3
  if (['volumen','definicion','mantenimiento'].includes(objetivo)) puntos.fisico += 3
  for (const { id } of estado.habitos ?? []) {
    if (Object.hasOwn(afinidad, id) && dia.habitos?.[id] !== 'hecho') puntos[afinidad[id]]++
  }
  for (const [clave, tipo] of Object.entries(pilares)) {
    const valor = dia.checkin?.pilares?.[clave]
    if (Number.isFinite(valor) && valor < 5) puntos[tipo] += 5 - valor
  }
  return [...tipos].sort((a,b) => puntos[b] - puntos[a])
}

// Tres turnos para la primera prioridad, dos para la segunda y uno para cada otra.
// El desplazamiento semanal continúa el recorrido aun sin historial guardado.
const turnos = [0, 1, 0, 2, 0, 1, 3]
const modulo = (n, base) => ((n % base) + base) % base

export function retoDelDia(estado, fecha) {
  const dias = estado.dias ?? {}
  const dia = dias[fecha] ?? {}
  const fijo = porId.get(dia.reto?.id)
  if (fijo) return fijo

  // La clave ya representa el día local. Contar días civiles evita cambios de horario.
  const numero = Date.parse(fecha + 'T00:00:00Z') / 86400000
  const recientes = new Set()
  let ayer
  if (estado.dias) {
    let prefijo = fecha.slice(0,8)
    let diaMes = Number(fecha.slice(8))
    for (let i = 1; i <= 7; i++) {
      if (--diaMes === 0) {
        const finMes = new Date((numero - i) * 86400000)
        diaMes = finMes.getUTCDate()
        prefijo = finMes.getUTCFullYear() + '-' + diasMes[finMes.getUTCMonth()+1] + '-'
      }
      const anterior = porId.get(dias[prefijo + diasMes[diaMes]]?.reto?.id)
      if (anterior) recientes.add(anterior.id)
      if (i === 1) ayer = anterior?.tipo
    }
  }
  const turno = modulo(numero, 7)
  const orden = prioridades(estado, dia)
  const restricciones = estado.perfil?.restricciones ?? []
  for (const prioridad of new Set([turnos[turno], 0, 1, 2, 3])) {
    const tipo = orden[prioridad]
    if (tipo === ayer) continue
    const opciones = porTipo[tipo].filter(r =>
      (dia.energia !== 'supervivencia' || r.segundos <= 300) &&
      !r.evita.some(x => restricciones.includes(x)))
    const vueltas = turnos.filter(p => p === prioridad).length
    const previos = turnos.slice(0, turno).filter(p => p === prioridad).length
    const inicio = Math.floor(numero / 7) * vueltas + previos
    for (let i = 0; i < opciones.length; i++) {
      const reto = opciones[modulo(inicio + i, opciones.length)]
      if (!recientes.has(reto.id)) return reto
    }
  }
}
