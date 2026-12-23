import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ETIQUETAS, REPETIR, ocurreEn, propiosPendientes, proximaVez,
  buscarApuntes, capsulasListas, diasPara, aICS,
} from '../js/logica/apuntes.js';
import { avanceMeta, estadoMeta } from '../js/logica/metas.js';

const aviso = { id: 'a', titulo: 'Leer', etiqueta: 'estudio', fecha: '2024-02-28',
  hora: '00:00', repetir: 'no', activo: true };
const diario = { ...aviso, repetir: 'diario' };
const sabado = { ...aviso, fecha: '2024-03-02', repetir: 'laborables' };
const semanal = { ...aviso, fecha: '2024-02-29', repetir: 'semanal' };
const inactivo = { ...diario, activo: false };

test('catálogos y estado anterior a la versión 4', () => {
  assert.deepEqual(ETIQUETAS.map(e => e[0]), ['gym', 'comida', 'agua', 'estudio', 'personal']);
  assert.deepEqual(REPETIR.map(e => e[0]), ['no', 'diario', 'laborables', 'semanal']);
  const estado = { version: 3 };
  assert.deepEqual(propiosPendientes(estado), []);
  assert.deepEqual(buscarApuntes(estado.apuntes, ''), []);
  assert.deepEqual(capsulasListas(estado.capsulas, '2024-03-01'), []);
  assert.doesNotMatch(aICS(estado.propios), /VEVENT/);
});

test('medianoche, fin de mes, año bisiesto y fin de año', () => {
  for (const [antes, despues] of [
    ['2024-02-28', '2024-02-29'], ['2024-02-29', '2024-03-01'],
    ['2024-04-30', '2024-05-01'], ['2024-12-31', '2025-01-01'],
  ]) {
    assert.equal(diasPara(antes, despues), 1);
    assert.deepEqual(proximaVez(diario, new Date(antes + 'T23:59:59')), { fecha: despues, hora: '00:00' });
    const ahora = new Date(despues + 'T00:00');
    assert.equal(proximaVez(diario, ahora).fecha, despues);
    assert.equal(propiosPendientes({ propios: [diario] }, ahora)[0].fecha, despues);
  }
  assert.equal(diasPara('2024-03-01', '2024-02-28'), -2);
});

test('cambio de horario en la frontera de México, días de 23 y 25 horas', () => {
  const anterior = process.env.TZ;
  try {
    process.env.TZ = 'America/Tijuana';
    for (const [inicio, fin, horas] of [
      ['2024-03-10', '2024-03-11', 23], ['2024-11-03', '2024-11-04', 25],
    ]) {
      const antes = new Date(inicio + 'T00:00');
      const despues = new Date(fin + 'T00:00');
      assert.equal((despues - antes) / 3600000, horas);
      assert.equal(diasPara(inicio, fin), 1);
      assert.equal(proximaVez(diario, new Date(inicio + 'T23:59')).fecha, fin);
    }
  } finally {
    if (anterior === undefined) delete process.env.TZ;
    else process.env.TZ = anterior;
  }
});

test('laborables desde sábado, semanal desde el 29 e inactivos', () => {
  const ahora = new Date('2024-03-02T09:00');
  assert.equal(ocurreEn(sabado, '2024-03-01'), false);
  assert.equal(ocurreEn(sabado, '2024-03-02'), false);
  assert.equal(proximaVez(sabado, ahora).fecha, '2024-03-04');
  assert.equal(proximaVez(sabado, new Date('2024-03-08T00:01')).fecha, '2024-03-11');
  assert.equal(ocurreEn(semanal, '2024-02-22'), false);
  assert.equal(ocurreEn(semanal, '2024-02-29'), true);
  assert.equal(ocurreEn(semanal, '2024-03-06'), false);
  assert.equal(proximaVez(semanal, ahora).fecha, '2024-03-07');
  assert.equal(ocurreEn(inactivo, '2024-03-02'), false);
  assert.equal(proximaVez(inactivo, ahora), null);
  assert.deepEqual(propiosPendientes({ propios: [sabado, semanal, inactivo] }, ahora), []);
});

test('una vez vencido hace días sigue pendiente, sin próxima ocurrencia', () => {
  const ahora = new Date('2024-03-05T09:00');
  const anterior = { ...aviso, id: 'antes', hora: '23:59' };
  const estado = { propios: [
    { ...diario, id: 'b', hora: '09:00' }, diario, anterior,
    { ...diario, id: 'c', hora: '09:01' }, { ...aviso, fecha: '2025-01-01' },
  ] };
  assert.equal(proximaVez(anterior, ahora), null);
  const lista = propiosPendientes(estado, ahora);
  assert.deepEqual(lista.map(p => p.id), ['antes', 'a', 'b']);
  assert.match(lista[0].texto, /2024-02-28.*23:59/);
  assert.deepEqual(lista[1], { clave: 'p:a@00:00', id: 'a', hora: '00:00', fecha: '2024-03-05',
    icono: '📚', titulo: 'Leer', texto: 'Hoy a las 00:00', destino: 'apuntes' });
  estado.dias = { '2024-03-05': { avisos: { 'p:a@00:00': true } } };
  assert.deepEqual(propiosPendientes(estado, ahora).map(p => p.id), ['antes', 'b']);
  assert.equal(propiosPendientes(estado, new Date('2024-03-06T00:00'))[1].id, 'a');
});

test('búsqueda por todas las palabras y etiqueta, sin cambiar el orden original', () => {
  const a = { texto: 'Álgebra y física', etiqueta: 'estudio', creado: 1, editado: 2 };
  const b = { texto: 'Fisica', etiqueta: 'personal', creado: 3, editado: 4 };
  const notas = Object.freeze([a, b]);
  assert.deepEqual(buscarApuntes(notas, '  ESTÚDIO fisica '), [a]);
  assert.deepEqual(buscarApuntes(notas, 'FÍSICA'), [b, a]);
  assert.deepEqual(buscarApuntes(notas, 'fisica', 'personal'), [b]);
  assert.deepEqual(buscarApuntes(notas, 'álgebra química'), []);
  assert.notEqual(buscarApuntes(notas, ''), notas);
});

test('cápsulas de hoy y anteriores que siguen cerradas', () => {
  const ayer = { abre: '2024-02-28', abierta: false };
  const hoy = { abre: '2024-02-29', abierta: false };
  assert.deepEqual(capsulasListas([ayer, hoy, { ...ayer, abierta: true },
    { abre: '2024-03-01' }], hoy.abre), [ayer, hoy]);
});

test('ICS con escapes, emojis, plegado en octetos, reglas y alarma puntual', () => {
  const largo = '🥑'.repeat(62) + ' café';
  const r = { ...sabado, titulo: 'A,B;C\\D\r\nE\nF\rG' + largo };
  const fecha = new Date('2024-03-02T23:45:01-06:00');
  const ics = aICS([r, inactivo], fecha);
  assert.ok(ics.startsWith('BEGIN:VCALENDAR\r\n') && ics.endsWith('END:VCALENDAR\r\n'));
  assert.doesNotMatch(ics.replaceAll('\r\n', ''), /[\r\n]/);
  for (const linea of ics.split('\r\n')) {
    assert.ok(Buffer.byteLength(linea) <= 75);
    assert.equal(Buffer.from(linea).toString(), linea);
  }
  const lineas = ics.replaceAll('\r\n ', '').split('\r\n');
  assert.equal(lineas.filter(l => l === 'BEGIN:VEVENT').length, 1);
  for (const propiedad of ['SUMMARY:', 'DESCRIPTION:']) {
    assert.ok(lineas.includes(propiedad + 'A\\,B\\;C\\\\D\\nE\\nF\\nG' + largo));
  }
  for (const linea of ['DTSTAMP:20240303T054501Z', 'DTSTART:20240304T000000',
    'RRULE:FREQ=WEEKLY;BYDAY=MO,TU,WE,TH,FR', 'DURATION:PT10M', 'BEGIN:VALARM',
    'ACTION:DISPLAY', 'TRIGGER:PT0S', 'END:VALARM']) assert.ok(lineas.includes(linea), linea);
  const uid = ics.match(/UID:.+/)[0];
  assert.equal(aICS([sabado], new Date(0)).match(/UID:.+/)[0], uid);
  assert.match(aICS([diario]), /RRULE:FREQ=DAILY\r\n/);
  assert.match(aICS([semanal]), /RRULE:FREQ=WEEKLY\r\n/);
  assert.doesNotMatch(aICS([aviso]), /RRULE/);
});

const meta = { inicio: '2024-01-01', fin: '2024-03-30', hitos: [] };
test('metas sin hitos, vencidas y listas, incluso con muchos hitos', () => {
  assert.equal(avanceMeta({}), 0);
  assert.deepEqual(estadoMeta(meta, meta.inicio), { pct: 0, dia: 1, quedan: 89, ritmo: 'bien' });
  assert.deepEqual(estadoMeta(meta, meta.fin), { pct: 0, dia: 90, quedan: 0, ritmo: 'atrasada' });
  assert.deepEqual(estadoMeta(meta, '2025-01-01'), { pct: 0, dia: 90, quedan: 0, ritmo: 'vencida' });
  const hitos = Array.from({ length: 201 }, (_, i) => ({ hecho: i > 0 }));
  assert.equal(avanceMeta({ hitos }), 99);
  hitos[0].hecho = true;
  assert.equal(estadoMeta({ ...meta, hitos }, '2025-01-01').ritmo, 'lista');
});

test('el atraso debe superar 15 puntos', () => {
  const corta = { ...meta, fin: '2024-01-21', hitos: [{ hecho: true }, { hecho: false }] };
  assert.equal(estadoMeta(corta, '2024-01-14').ritmo, 'bien');
  assert.equal(estadoMeta(corta, '2024-01-15').ritmo, 'atrasada');
});
