import test from 'node:test';
import assert from 'node:assert/strict';
import { normalizar, estadoInicial } from '../js/almacen.js';

const d0 = (e) => e.dias['2026-12-01'];
const v2 = (extra = {}) => ({
  version: 2, modificado: 9, bienvenida: { completada: true, paso: 5 }, ajustes: { creador: false },
  perfil: { nombre: 'Ana', peso: 60, sexo: 'm', objetivo: 'definicion', entorno: 'casa', complexion: 'robusta', diasSemana: 4 },
  habitos: [{ id: 'agua', nombre: 'Beber agua', icono: '💧', xp: 20, pilar: 'salud' }],
  dias: { '2026-12-01': { xp: { 'h:agua': 20 }, habitos: { agua: 'hecho' }, agua: 7, sueno: 8 } }, ...extra,
});

test('un perfil de la versión 2 conserva todo y recibe los campos nuevos vacíos', () => {
  const e = normalizar(v2());
  assert.equal(e.version, 4);
  assert.deepEqual([e.propios, e.apuntes, e.capsulas, e.metas, e.ajustes.camara, d0(e).reto, d0(e).enfoque], [[], [], [], [], false, null, 0]);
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
test('v4: ida y vuelta de apuntes, avisos, cápsulas, metas y fotos', () => {
  const e = normalizar(v2());
  e.propios.push({ id: 'r1', titulo: 'Estudiar', etiqueta: 'estudio', fecha: '2026-12-02', hora: '18:30', repetir: 'diario', activo: true });
  e.apuntes.push({ id: 'a1', texto: 'Idea', etiqueta: 'gym', creado: 5, editado: 6 });
  e.capsulas.push({ id: 'c1', texto: 'Hola', creada: '2026-12-01', abre: '2027-03-01', abierta: false });
  e.metas.push({ id: 'm1', titulo: 'Correr', inicio: '2026-12-01', fin: '2027-02-28', hitos: [{ id: 'h1', texto: '1 km', hecho: true }] });
  Object.assign(d0(e), { reto: { id: 'x', hecho: true }, enfoque: 45, avisos: { 'p:r1@18:30': true, 'agua@08:00': true, 'capsula:c1': true } });
  d0(e).comidas.push({ id: 'k', nombre: 'Taco', kcal: 200, proteina: 10, momento: 'cena', foto: 'f1' });
  assert.deepEqual(normalizar(JSON.parse(JSON.stringify(e))), e);
});
