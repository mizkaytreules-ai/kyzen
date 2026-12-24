import { TEMAS, TEMAS_PRO } from './niveles.js';

/** Las herramientas están abiertas desde el inicio. Los temas se ganan por nivel (o con `todos`); los exclusivos piden PRO. */
export function temaDisponible(idTema, nivel, todos, pro = false) {
  if (TEMAS_PRO.some(t => t.id === idTema)) return Boolean(pro);
  return TEMAS.some(t => t.id === idTema && (todos || nivel >= t.nivel));
}
