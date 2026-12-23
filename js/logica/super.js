import { reconocer } from './comida.js'

const clave = texto => texto.trim().toLowerCase().normalize('NFD').replace(/\p{M}/gu, '')

export function agregarAlSuper(lista, textos, estado, crearId) {
  const nueva = [...lista]
  const vistos = new Set(lista.map(item => clave(item.nombre)))
  const despensa = new Set(estado?.alimentacion?.despensa ?? [])
  for (const texto of textos) {
    const nombre = texto.trim()
    if (!nombre || vistos.has(clave(nombre))) continue
    const { ingredientes, sinReconocer } = reconocer(nombre)
    if (ingredientes.length && !sinReconocer.length && ingredientes.every(i => despensa.has(i.id))) continue
    vistos.add(clave(nombre))
    nueva.push({ id: crearId(), nombre, hecho: false })
  }
  return nueva
}

export function textoSuper(lista, fecha) {
  return ['Lista del súper · ' + fecha, ...lista.map(i => (i.hecho ? '☑ ' : '☐ ') + i.nombre)].join('\n')
}
