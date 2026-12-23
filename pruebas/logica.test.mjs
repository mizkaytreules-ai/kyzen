import { test } from 'node:test';
import assert from 'node:assert/strict';
import { claveFecha, sumarDias, semanaDe } from '../js/logica/fechas.js';
import { nivelDesdeXP, xpAcumulado, xpTotal, temaDeNivel, TEMAS } from '../js/logica/niveles.js';
import { calcularRacha } from '../js/logica/racha.js';
import { calcularMacros } from '../js/logica/nutricion.js';
import { recomendaciones } from '../js/logica/consejos.js';

test('fecha local, cambio de año y febrero bisiesto', () => {
  assert.equal(claveFecha(new Date(2025, 0, 1, 23, 59)), '2025-01-01');
  assert.equal(sumarDias('2024-12-31', 1), '2025-01-01');
  assert.equal(sumarDias('2024-03-01', -1), '2024-02-29');
});

test('lunes y domingo pertenecen a la misma semana aunque cambie el año', () => {
  const semana = ['2024-12-30', '2024-12-31', '2025-01-01', '2025-01-02',
    '2025-01-03', '2025-01-04', '2025-01-05'];
  for (const fecha of semana) assert.deepEqual(semanaDe(fecha), semana);
});

test('niveles 1, 19, 20 y 100, curva y temas', () => {
  assert.equal(xpAcumulado(1), 0);
  assert.equal(Math.round(xpAcumulado(20) / 220), 30);
  assert.ok(Math.abs(xpAcumulado(100) / 220 - 730) < 10);
  for (let nivel = 1; nivel <= 100; nivel++) {
    const base = xpAcumulado(nivel);
    assert.equal(nivelDesdeXP(base).nivel, nivel);
    if (nivel > 1) assert.equal(nivelDesdeXP(base - 1).nivel, nivel - 1);
  }
  assert.equal(temaDeNivel(19).id, 'inicio');
  assert.equal(temaDeNivel(20).id, 'disciplina');
  assert.equal(temaDeNivel(100).id, 'elite');
  for (const tema of TEMAS) assert.deepEqual(temaDeNivel(tema.nivel), tema);
});

test('progreso parcial y tope incluso con XP enorme', () => {
  assert.deepEqual(nivelDesdeXP(59 + 45.5), { nivel: 2, xpEnNivel: 45.5, xpNivel: 91, pct: 50 });
  assert.deepEqual(nivelDesdeXP(Number.MAX_VALUE), { nivel: 100, xpEnNivel: 0, xpNivel: 0, pct: 100 });
});

const hoy = '2025-01-05';
const activo = { xp: { agua: 5, lectura: 10 } };
const dias = { '2025-01-04': activo, '2025-01-02': activo, '2025-01-03': { descarga: true } };

test('XP por día y racha con descarga, hoy pendiente y futuro', () => {
  assert.equal(xpTotal({}), 0);
  assert.equal(xpTotal({ dias }), 30);
  assert.deepEqual(calcularRacha({ ...dias, [hoy]: {}, '2025-01-06': activo }, hoy),
    { actual: 3, mejor: 3 });
  assert.deepEqual(calcularRacha({ ...dias, [hoy]: activo }, hoy), { actual: 4, mejor: 4 });
});

test('huecos y cero XP interrumpen la racha y conservan la mejor', () => {
  assert.deepEqual(calcularRacha({}, hoy), { actual: 0, mejor: 0 });
  assert.deepEqual(calcularRacha(dias, '2025-01-06'), { actual: 0, mejor: 3 });
  assert.deepEqual(calcularRacha({ ...dias, [hoy]: { xp: { agua: 0 } }, '2025-01-06': activo },
    '2025-01-06'), { actual: 1, mejor: 3 });
});

test('perfil incompleto y Mifflin-St Jeor', () => {
  assert.equal(calcularMacros({}), null);
  assert.equal(calcularMacros({ peso: 0 }), null);
  assert.deepEqual(calcularMacros({ peso: 70 }), { kcal: 2240, proteina: 126, grasa: 63, carbos: 292 });
  const perfil = { peso: 70, estatura: 180, edad: 30, actividad: 'moderada' };
  assert.equal(calcularMacros({ ...perfil, sexo: 'h' }).kcal, 2604);
  assert.equal(calcularMacros({ ...perfil, sexo: 'm' }).kcal, Math.round(1514 * 1.55));
});

test('déficit suave para menores incluso sin estatura', () => {
  for (const estatura of [undefined, 171]) {
    const perfil = { peso: 61, edad: 17, estatura, sexo: 'm' };
    const base = calcularMacros(perfil).kcal;
    const { kcal } = calcularMacros({ ...perfil, objetivo: 'definicion' });
    assert.ok(kcal >= base * 0.9 && kcal < base);
  }
});

test('recomendaciones con estado vacío, descarga y día completo', () => {
  assert.match(recomendaciones({}, hoy)[0].titulo, /Empieza/);
  const descarga = { dias: { [hoy]: { descarga: true } }, habitos: [{ id: 'a' }] };
  assert.match(recomendaciones(descarga, hoy)[0].titulo, /descarga/);
  const completo = { perfil: { peso: 70, metaAgua: 8 }, habitos: descarga.habitos,
    dias: { [hoy]: { agua: 8, checkin: {}, habitos: { a: 'hecho' }, ...activo } } };
  for (const estado of [{}, descarga, completo, { perfil: { metaAgua: 8 } }]) {
    const lista = recomendaciones(estado, hoy);
    assert.ok(lista.length >= 2 && lista.length <= 5);
    for (const { titulo, icono, texto, destino } of lista) {
      assert.ok(titulo && icono && texto);
      assert.ok(['inicio', 'progreso', 'fitness', 'habitos', 'perfil'].includes(destino));
    }
  }
});

test('recomendaciones según sueño, proteína, entrenos y pilar bajo', () => {
  const pilares = { espiritual: 9, mental: 8, salud: 8, estudio: 8, finanzas: 8, musica: 2 };
  const checkin = { animo: 4, pilares };
  const estado = { perfil: { peso: 70 }, habitos: [{ id: 'a' }], entrenos: [{ fecha: '2025-01-01', series: [] }],
    dias: { [hoy]: { habitos: { a: 'hecho' }, checkin, sueno: 5, comidas: [{ proteina: 20 }] }, '2025-01-04': { checkin }, '2025-01-03': { checkin } } };
  const titulos = recomendaciones(estado, hoy).map(r => r.titulo).join('|');
  for (const esperado of [/Dormiste poco/, /106 g de proteína/, /entrenar/, /Música/]) assert.match(titulos, esperado);
});
