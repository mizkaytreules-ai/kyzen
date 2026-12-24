import { sumarDias } from './fechas.js'

export const MAXIMO_PUNTOS = 7

export function claveRespaldo(cuentaId, fecha) {
  return `respaldo:${cuentaId}:${fecha}`
}

export function fechaDeClave(clave, cuentaId) {
  if (typeof clave !== 'string' || typeof cuentaId !== 'string' || !cuentaId) return null
  const fecha = clave.slice(-10)
  if (clave !== claveRespaldo(cuentaId, fecha) || !/^\d{4}-\d{2}-\d{2}$/.test(fecha)) return null
  return sumarDias(fecha, 0) === fecha ? fecha : null
}

export function sobrantes(claves, cuentaId, maximo = MAXIMO_PUNTOS) {
  if (!Number.isSafeInteger(maximo) || maximo < 0) return []
  const propias = [...new Set(claves)].filter(clave => fechaDeClave(clave, cuentaId) !== null)
  return propias.sort().slice(0, Math.max(0, propias.length - maximo))
}
