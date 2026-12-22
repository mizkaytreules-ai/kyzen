import test from 'node:test';
import assert from 'node:assert/strict';
import { OBJETIVOS, actividadPorDias, ordenarRecetas, vasosRecomendados } from '../js/logica/plan.js';
import { calcularMacros } from '../js/logica/nutricion.js';
import { TIPOS, recordatoriosPorHorario, recordatoriosPendientes } from '../js/logica/recordatorios.js';
import { FUNCIONES, desbloqueada, nuevasEntre, temaDisponible } from '../js/logica/desbloqueos.js';
import { TEMAS } from '../js/logica/niveles.js';

test('Sin peso, límites de vasos, redondeo y días de actividad', () => {
  for (const peso of [undefined, null, 0, -1, NaN]) {
    assert.equal(vasosRecomendados(peso), 8);
    assert.equal(calcularMacros({ peso }), null);
  }
  assert.deepEqual([25, 60, 70, 150].map(vasosRecomendados), [6, 8, 10, 14]);
  assert.deepEqual([1, 2, 3, 5, 6, 7].map(actividadPorDias),
    ['ligera', 'ligera', 'moderada', 'moderada', 'alta', 'alta']);
});

test('Cada objetivo ordena una copia de las recetas', () => {
  const a = { kcal: 600, proteina: 30, costo: 30 };
  const b = { kcal: 200, proteina: 20, costo: 40 };
  const c = { kcal: 400, proteina: 24, costo: 10 };
  const lista = Object.freeze([b, a, c]);
  const esperado = { volumen: [a, c, b], definicion: [b, c, a], mantenimiento: [c, a, b], disciplina: [c, a, b] };
  assert.deepEqual(OBJETIVOS.map(([id]) => id), Object.keys(esperado));
  for (const [id, orden] of Object.entries(esperado)) assert.deepEqual(ordenarRecetas(lista, id), orden);
});

test('Disciplina mantiene calorías y volumen cambia por complexión desde los 18', () => {
  const perfil = { peso: 70, edad: 18 };
  const base = calcularMacros({ ...perfil, objetivo: 'mantenimiento' });
  assert.deepEqual(calcularMacros({ ...perfil, objetivo: 'disciplina' }), base);
  for (const [complexion, factor] of [['delgada', 1.12], ['media', 1.10], [undefined, 1.10], ['robusta', 1.07]]) {
    const volumen = { ...perfil, complexion, objetivo: 'volumen' };
    assert.equal(calcularMacros(volumen).kcal, Math.round(base.kcal * factor));
    assert.equal(calcularMacros({ ...volumen, edad: 17 }).kcal, 2352);
  }
  assert.equal(calcularMacros({ ...perfil, edad: 17, objetivo: 'definicion' }).kcal, 2128);
});

test('IMC menor de 18.5 evita el déficit y arriba de 27 solo se limita el peso para macros', () => {
  for (const edad of [undefined, 17, 18]) {
    const bajo = { peso: 73, estatura: 200, edad };
    assert.deepEqual(calcularMacros({ ...bajo, objetivo: 'definicion' }), calcularMacros(bajo));
  }
  const borde = { peso: 74, estatura: 200, edad: 18 };
  assert.equal(calcularMacros({ ...borde, objetivo: 'definicion' }).kcal, Math.ceil(calcularMacros(borde).kcal * 0.85));
  assert.deepEqual(calcularMacros({ peso: 120, estatura: 200 }),
    { kcal: 3840, proteina: 194, grasa: 97, carbos: 548 });
});

test('Los tres horarios activan todos los tipos y varían entreno y hábitos', () => {
  const configs = ['manana', 'tarde', 'noche'].map(recordatoriosPorHorario);
  for (const config of configs) {
    assert.equal(config.activos, true);
    assert.deepEqual(TIPOS.map(t => config[t].horas.length), [4, 3, 1, 1]);
    for (const tipo of TIPOS) {
      assert.equal(config[tipo].activo, true);
      for (const hora of config[tipo].horas) assert.match(hora, /^([01]\d|2[0-3]):[0-5]\d$/);
    }
    assert.deepEqual(config.comidas.horas, [...config.comidas.horas].sort());
  }
  for (const tipo of ['entreno', 'habitos']) assert.equal(new Set(configs.map(c => c[tipo].horas[0])).size, 3);
});

const hoy = '2026-12-22';
function estado(dia) {
  const recordatorios = recordatoriosPorHorario('noche');
  for (const tipo of TIPOS) recordatorios[tipo].horas = ['22:00'];
  recordatorios.comidas.horas = ['08:00', '14:00', '22:00'];
  return { recordatorios, perfil: { metaAgua: 6 }, habitos: [{ id: 'leer' }], dias: { [hoy]: dia } };
}
const avisos = (e, h = 22, m = 0) => recordatoriosPendientes(e, new Date(2026, 11, 22, h, m));
const tipos = e => avisos(e).map(a => a.tipo);

test('Día local vacío o ausente y ventana inclusiva de 0 a 90 minutos', () => {
  for (const e of [estado({}), { ...estado(), dias: undefined }]) {
    assert.deepEqual(avisos(e, 21, 59), []);
    assert.deepEqual(tipos(e), ['agua', 'comidas', 'entreno', 'habitos']);
    assert.deepEqual(avisos(e, 23, 30).map(a => a.destino), ['nutricion', 'nutricion', 'entrenar', 'habitos']);
    assert.deepEqual(avisos(e, 23, 31), []);
  }
});

test('Solo el aviso pendiente más reciente por tipo, descartes y apagados', () => {
  const e = estado({ avisos: { 'comidas@22:00': true } });
  e.recordatorios.agua.horas = ['22:01', '21:50', '21:00'];
  e.recordatorios.entreno.activo = false;
  assert.deepEqual(avisos(e).map(a => a.clave), ['agua@21:50', 'habitos@22:00']);
  e.recordatorios.activos = false;
  assert.deepEqual(avisos(e), []);
  assert.deepEqual(avisos({}), []);
});

test('Descarga, hábito de entrenar, entreno de hoy y metas cumplidas', () => {
  assert.deepEqual(tipos(estado({ descarga: true })), ['agua', 'comidas']);
  assert.deepEqual(tipos(estado({ habitos: { entrenar: 'hecho' } })), ['agua', 'comidas', 'habitos']);
  const e = estado({ agua: 6, comidas: [{ momento: 'cena' }], habitos: { leer: 'saltado' } });
  e.entrenos = [{ fecha: '2026-12-21' }];
  assert.deepEqual(tipos(e), ['entreno']);
  e.entrenos.push({ fecha: hoy });
  assert.deepEqual(avisos(e), []);
});

test('Cada comida se identifica por su lugar en el horario', () => {
  for (const [h, momento] of [[8, 'desayuno'], [14, 'comida'], [22, 'cena']]) {
    const falta = comidas => avisos(estado({ comidas }), h).some(a => a.tipo === 'comidas');
    assert.equal(falta([{ momento: 'snack' }]), true);
    assert.equal(falta([{ momento }]), false);
  }
});

test('Niveles 2, 3, 4, 5, 8 y 12, saltos y Modo Creador', () => {
  const ids = ['tecnica', 'reemplazos', 'records', 'gemini'];
  assert.deepEqual(FUNCIONES.map(f => f.id), ids);
  for (const [nivel, cantidad] of [[2, 0], [3, 1], [4, 1], [5, 2], [8, 3], [12, 4]]) {
    assert.deepEqual(ids.filter(id => desbloqueada(id, nivel, false)), ids.slice(0, cantidad));
  }
  for (const id of ids) assert.equal(desbloqueada(id, 1, true), true);
  assert.deepEqual(nuevasEntre(3, 12), FUNCIONES.slice(1));
  assert.deepEqual(nuevasEntre(3, 4), []);
  assert.deepEqual(nuevasEntre(8, 8), []);
});

test('Temas por nivel y Modo Creador', () => {
  for (const { id, nivel } of TEMAS) {
    assert.equal(temaDisponible(id, nivel - 1, false), false);
    assert.equal(temaDisponible(id, nivel, false), true);
    assert.equal(temaDisponible(id, 1, true), true);
  }
});
