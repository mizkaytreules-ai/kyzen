import test from 'node:test';
import assert from 'node:assert/strict';
import { programarAvisos } from '../js/logica/programar.js';
import { recordatoriosPorHorario } from '../js/logica/recordatorios.js';
import { claveFecha, sumarDias } from '../js/logica/fechas.js';

const hoy = '2026-01-30'; // Viernes
const ahora = new Date(hoy + 'T07:00:00');
const base = { bienvenida: { completada: true } };
const automaticos = { ...base, recordatorios: recordatoriosPorHorario('tarde'), habitos: [{ id: 'leer' }] };
const propio = (id, repetir = 'diario', fecha = hoy) => ({
  id, titulo: 'Leer ' + id, etiqueta: 'estudio', fecha, hora: '10:00', repetir, activo: true,
});
const fechas = lista => lista.map(a => claveFecha(new Date(a.fecha)));
const enfoque = { fin: ahora.getTime() + 1500000, minutos: 25 };

test('estado vacío, bienvenida pendiente y notificaciones apagadas', () => {
  assert.deepEqual(programarAvisos({}, ahora), []);
  assert.deepEqual(programarAvisos(base, ahora), []);
  for (const cambio of [{ bienvenida: { completada: false } }, { ajustes: { notificaciones: false } }]) {
    assert.deepEqual(programarAvisos({ ...automaticos, propios: [propio(1)], ...cambio }, ahora, { enfoque }), []);
  }
});

test('los automáticos cumplidos y descartados hoy vuelven mañana, cada uno a su hora', () => {
  const dia = { agua: 8, comidas: [{ momento: 'desayuno' }], habitos: { leer: 'hecho' },
    avisos: { 'entreno@17:00': true, 'comidas@20:00': true } };
  const lista = programarAvisos({ ...automaticos, dias: { [hoy]: dia } }, ahora);
  assert.equal(lista.length, 1 + 13 * 9);
  assert.equal(lista[0].fecha, +new Date(2026, 0, 30, 14));
  const manana = lista.slice(1, 10);
  assert.deepEqual(fechas(manana), Array(9).fill('2026-01-31'));
  assert.deepEqual(manana.map(a => new Date(a.fecha).getHours()), [8, 8, 12, 14, 16, 17, 18, 20, 20]);
  assert.equal(manana[6].ruta, 'habitos');
  assert.equal(manana.filter(a => a.ruta === 'fitness').length, 8);
  assert.equal(fechas(lista).at(-1), '2026-02-12');
});

test('propios diarios, laborables, semanales y únicos a 200 días', () => {
  const lejos = sumarDias(hoy, 200);
  const propios = [propio(1), propio(2, 'laborables'), propio(3, 'semanal', '2026-02-01'),
    propio(4, 'no', lejos), { ...propio(5), activo: false }, propio(6, 'no', '2025-12-31')];
  const dias = { [hoy]: { avisos: { 'p:1@10:00': true } } };
  const lista = programarAvisos({ ...base, propios, dias }, ahora);
  const de = id => fechas(lista.filter(a => a.titulo === '📚 Leer ' + id));
  assert.ok(lista.every(a => a.ruta === 'apuntes'));
  assert.equal(de(1).length, 59);
  assert.equal(de(1)[0], '2026-01-31');
  assert.equal(de(1).at(-1), '2026-03-30');
  assert.deepEqual(de(2), [hoy, ...de(1)].filter(d => [1, 2, 3, 4, 5].includes(new Date(d + 'T12:00').getDay())));
  assert.deepEqual(de(3), Array.from({ length: 9 }, (_, i) => sumarDias('2026-02-01', i * 7)));
  assert.deepEqual(de(4), [lejos]);
  assert.deepEqual([...de(5), ...de(6)], []);
});

test('ids únicos, en rango y estables al cambiar el día y el orden de entrada', () => {
  // Estas dos claves chocan con el hash inicial para el 30 de enero.
  const estado = { ...automaticos, propios: [propio(98266), propio(35807)] };
  const lista = programarAvisos(estado, ahora);
  assert.equal(lista.length, 246);
  assert.equal(new Set(lista.map(a => a.id)).size, lista.length);
  assert.ok(lista.every(a => Number.isInteger(a.id) && a.id >= 100 && a.id <= 2147483647));
  assert.deepEqual(lista, programarAvisos({ ...estado, propios: [...estado.propios].reverse() }, ahora));
  const siguiente = programarAvisos(estado, new Date(2026, 0, 31, 7));
  for (const a of lista.filter(a => a.fecha >= +new Date(2026, 0, 31))) {
    assert.deepEqual(siguiente.find(b => b.id === a.id), a);
  }
});

test('medianoche de año nuevo y límite estricto de ahora', () => {
  const estado = { ...base, propios: [{ ...propio(1), hora: '00:00' }] };
  const fin = new Date(2026, 11, 31, 23, 59, 59, 999);
  const cero = new Date(2027, 0, 1);
  assert.equal(programarAvisos(estado, fin)[0].fecha, +cero);
  assert.equal(programarAvisos(estado, cero)[0].fecha, +new Date(2027, 0, 2));
});

test('el cambio de horario conserva la hora local de propios y automáticos', t => {
  const anterior = process.env.TZ;
  t.after(() => {
    if (anterior === undefined) delete process.env.TZ;
    else process.env.TZ = anterior;
  });
  process.env.TZ = 'America/New_York';
  for (const [mes, dia, horas] of [[2, 7, 23], [9, 31, 25]]) {
    const lista = programarAvisos({ ...automaticos, propios: [propio(1)] }, new Date(2026, mes, dia));
    for (const hora of [8, 10]) {
      const serie = lista.filter(a => new Date(a.fecha).getHours() === hora && !a.titulo.includes('desayuno'));
      assert.equal(serie.length, hora === 8 ? 14 : 60);
      assert.equal(serie[1].fecha - serie[0].fecha, horas * 3600000);
    }
  }
});

test('cápsulas cerradas futuras a las nueve, sin texto privado en ningún campo', () => {
  const texto = 'Secreto muy personal';
  const capsulas = [{ id: 1, abre: hoy, texto }, { id: 2, abre: hoy, abierta: true, texto },
    { id: 3, abre: '2026-01-29', texto }];
  const lista = programarAvisos({ ...base, capsulas }, ahora);
  assert.equal(lista.length, 1);
  assert.equal(lista[0].fecha, +new Date(2026, 0, 30, 9));
  assert.equal(lista[0].ruta, 'apuntes');
  assert.ok(!JSON.stringify(lista).includes(texto));
  assert.deepEqual(Object.keys(lista[0]).sort(), ['fecha', 'id', 'ruta', 'texto', 'titulo']);
});

test('enfoque vigente y prioridades al reducir el máximo', () => {
  const estado = { ...base, propios: [propio(1), propio(2, 'no', sumarDias(hoy, 200))],
    capsulas: [{ id: 1, abre: '2026-12-31' }] };
  const lista = programarAvisos(estado, ahora, { enfoque, maximo: 4 });
  assert.deepEqual(fechas(lista), [hoy, hoy, sumarDias(hoy, 200), '2026-12-31']);
  assert.equal(lista[0].id, 1);
  assert.equal(lista[0].ruta, 'habitos');
  assert.equal(lista[0].fecha, enfoque.fin);
  assert.deepEqual(programarAvisos(base, new Date(enfoque.fin), { enfoque }), []);
  assert.deepEqual(programarAvisos(estado, ahora, { enfoque, maximo: 0 }), []);
});

test('40 propios diarios en menos de 100 ms, con tope predeterminado', t => {
  const estado = { ...automaticos, propios: Array.from({ length: 40 }, (_, i) => propio(i)) };
  const inicio = performance.now();
  const lista = programarAvisos(estado, ahora);
  const ms = performance.now() - inicio;
  t.diagnostic(ms.toFixed(2) + ' ms');
  assert.ok(ms < 100);
  assert.equal(lista.length, 400);
  assert.ok(lista.every((a, i) => a.fecha > ahora && (!i || a.fecha >= lista[i - 1].fecha)));
});
