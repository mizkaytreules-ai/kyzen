import { sumarDias } from './fechas.js'
import { xpDelDia } from './niveles.js'

export const PLANES = [
  { id: 'semanal', nombre: 'Semanal', precio: 39, periodo: 'semana' },
  { id: 'mensual', nombre: 'Mensual', precio: 99, periodo: 'mes' },
  { id: 'anual', nombre: 'Anual', precio: 699, periodo: 'año', etiqueta: 'Más popular / Ahorra 40%' },
]
export const LIMITES = { habitos: 5, analisis: 3, alacena: 3, rankeados: 3, metas: 1, capsulas: 1, apuntes: 20 }
export const MULTIPLICADOR = 1.5
export const ESCUDOS_MES = 2

export function puede(tipo, usados, pro) {
  return Boolean(pro) || usados < LIMITES[tipo]
}

export function xpConPlan(xp, pro) {
  return Math.round(xp * (pro ? MULTIPLICADOR : 1))
}

const HUELLA_CODIGO = '4bec048b9ab34ad121a16e0dccfe2926e122a09ae517075ec4646a4e7bd0b217'

export function normalizarCodigo(t) {
  return String(t ?? '').toUpperCase().replace(/\s+/gu, '').replace(/[\p{Pd}−]/gu, '-')
}

export async function codigoValido(t) {
  const bytes = new TextEncoder().encode(normalizarCodigo(t))
  const hash = await crypto.subtle.digest('SHA-256', bytes)
  return Array.from(new Uint8Array(hash), b => b.toString(16).padStart(2, '0')).join('') === HUELLA_CODIGO
}

export function escudosUsados(dias, mes) {
  return Object.entries(dias ?? {}).filter(([f, d]) => f.startsWith(mes + '-') && d?.escudo === true).length
}

export function escudosPorAplicar(dias, hoy, desde) {
  if (!desde || desde >= hoy) return []
  const ultimo = Object.keys(dias ?? {}).filter(f => f < hoy &&
    (dias[f]?.descarga === true || xpDelDia(dias[f]) > 0)).sort().at(-1)
  if (!ultimo) return []
  const fechas = []
  const usados = new Map()
  for (let f = sumarDias(ultimo, 1); f < hoy; f = sumarDias(f, 1)) {
    if (dias[f]?.escudo === true) continue
    if (f < desde) return []
    const mes = f.slice(0, 7)
    const total = usados.get(mes) ?? escudosUsados(dias, mes)
    if (total >= ESCUDOS_MES) return []
    usados.set(mes, total + 1)
    fechas.push(f)
  }
  return fechas
}
