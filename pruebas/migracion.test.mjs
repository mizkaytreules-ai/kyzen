import test from 'node:test';
import assert from 'node:assert/strict';
import { normalizar, estadoInicial } from '../js/almacen.js';

const v2 = (extra = {}) => ({
  version: 2, modificado: 9, bienvenida: { completada: true, paso: 5 }, ajustes: { creador: false },
  perfil: { nombre: 'Ana', peso: 60, sexo: 'm', objetivo: 'definicion', entorno: 'casa', complexion: 'robusta', diasSemana: 4 },
  habitos: [{ id: 'agua', nombre: 'Beber agua', icono: '💧', xp: 20, pilar: 'salud' }],
  dias: { '2026-12-01': { xp: { 'h:agua': 20 }, habitos: { agua: 'hecho' }, agua: 7, sueno: 8 } }, ...extra,
});

test('un perfil de la versión 2 conserva todo y recibe los campos nuevos vacíos', () => {
  const e = normalizar(v2());
  assert.equal(e.version, 3);
  assert.deepEqual([e.bienvenida.completada, e.ajustes.creador], [true, false]);
  assert.deepEqual([e.perfil.nombre, e.perfil.sexo, e.perfil.objetivo, e.perfil.entorno, e.perfil.complexion, e.perfil.diasSemana], ['Ana', 'm', 'definicion', 'casa', 'robusta', 4]);
  const d = e.dias['2026-12-01'];
  assert.deepEqual([d.xp['h:agua'], d.agua, d.sueno, d.energia], [20, 7, 8, null]);
  assert.deepEqual(e.alimentacion, estadoInicial().alimentacion);
  assert.deepEqual(e.perfil.restricciones, []);
});
test('un cuestionario v2 a medias se retoma en la comida, no se salta pasos', () => {
  for (const [antes, ahora] of [[1, 1], [3, 3], [4, 4], [5, 4]]) assert.equal(normalizar(v2({ bienvenida: { completada: false, paso: antes } })).bienvenida.paso, ahora);
});
test('ida y vuelta v3 idéntica; valores dañados se corrigen', () => {
  const e = normalizar(v2());
  Object.assign(e.perfil, { objetivo: 'otro', objetivoOtro: 'Correr', restricciones: ['rodilla'], lesionOtro: 'muñeca' });
  Object.assign(e.alimentacion, { gustos: ['tacos'], gustosOtro: 'pozole', presupuesto: 'otro', presupuestoOtro: '50' });
  e.dias['2026-12-01'].energia = 'guerra';
  assert.deepEqual(normalizar(JSON.parse(JSON.stringify(e))), e);
  const malo = normalizar({ ...e, alimentacion: { gustos: 'x', evita: 5, presupuesto: 'zzz' }, perfil: { ...e.perfil, restricciones: ['falsa', 'rodilla', 'rodilla'] }, dias: { '2026-12-01': { energia: 'turbo' } } });
  assert.deepEqual([malo.alimentacion.gustos, malo.alimentacion.evita, malo.alimentacion.presupuesto, malo.perfil.restricciones, malo.dias['2026-12-01'].energia], [[], '5', 'medio', ['rodilla'], null]);
});
