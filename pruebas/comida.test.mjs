import test from 'node:test';
import assert from 'node:assert/strict';
import { INGREDIENTES as I, GUSTOS, DESPENSA_COMUN } from '../js/datos/despensa.js';
import { RECETAS } from '../js/datos/recetas.js';
import { reconocer, recetaPermitida, presupuestoMaximo, recomendarRecetas, crearConLoQueTengo as crear } from '../js/logica/comida.js';
import { interpretarHora, recordatoriosDesde } from '../js/logica/horario.js';
import { recordatoriosPorHorario } from '../js/logica/recordatorios.js';

const ids = texto => reconocer(texto).ingredientes.map(i => i.id);
const estado = (evita = '', restricciones = [], restriccionesOtro = '') => ({
  perfil: { restricciones, restriccionesOtro }, alimentacion: { evita },
});
test('Catálogo, claves y porciones', () => {
  assert.ok(I.length >= 60);
  assert.equal(new Set(I.map(i => i.id)).size,I.length);
  assert.equal(GUSTOS.length,12);
  assert.equal(DESPENSA_COMUN.length,16);
  for (const id of DESPENSA_COMUN) assert.ok(I.some(i => i.id === id));
  for (const i of I) {
    assert.ok(i.gramos > 0 && i.kcal100 > 0 && i.prot100 >= 0 && i.medida);
    assert.deepEqual(ids(i.nombre), [i.id]);
    for (const clave of i.claves) {
      assert.doesNotMatch(clave, /[áéíóúñ]/);
      assert.deepEqual(ids(clave),[i.id]);
    }
  }
});

test('Reconoce palabras completas, acentos y plurales sin duplicar', () => {
  assert.deepEqual(ids('ATUNES, atún y limones con frijoles\nNOPALES, nueces, camarones, champiñones, panes, FRESAS'),
    ['atun','limon','frijol','nopal','nuez','camaron','champinon','pan','fresa']);
  assert.deepEqual(ids('fresa, papaya, pantera, coliflor, repostería, resultados, empanada'),['fresa','papaya']);
  assert.deepEqual(reconocer(' ajolote con huevos, rayos y nubes\n ' ).sinReconocer,['ajolote','rayos','nubes']);
  for (const t of [null, undefined, '', '   ', ', y con ', '!@#', 'tornillos 730', '🪐']) {
    assert.ok(crear(t,{}).error);
  }
  assert.ok(crear('pollo',estado('pechuga')).error);
});

test('Exclusiones en todo el recetario y recomendaciones', () => {
  const casos = [
    ['vegetariana', /pollo|pechuga|res\b|atún|sardina/i],
    ['sin-lacteos', /queso|panela|leche|yogur|requesón/i],
    ['sin-gluten', /pan integral|bolillo|pasta|fideo|avena/i],
    ['sin-cacahuate', /cacahuate/i],
    ['alergia a los pescados', /atún|sardina/i],
    ['sin lácteos', /queso|leche|panela|requesón|yogur/i],
    ['alergia a la leche', /queso|leche|panela|requesón|yogur/i],
    ['no huevos', /huevo/i], ['sin tomates', /jitomate|pico de gallo/i],
    ['alergia al maíz', /tortilla|tostada|maíz|elote/i],
    ['sin pollos', /pollo|pechuga/i], ['no frijoles', /frijol/i],
    ['sin chiles', /chile|chipotle|salsa|pico de gallo/i], ['sin pan', /pan integral|bolillo/i],
    ['sin cacahuates', /cacahuate/i], ['sin atunes', /atún/i],
  ];
  for (const [regla, patron] of casos) {
    const estados = regla.includes(' ') ? [estado(regla), estado('',[],regla)] : [estado('',[regla])];
    for (const e of estados) {
      const aprobadas = recomendarRecetas(RECETAS,e);
      assert.ok(aprobadas.length && aprobadas.length < RECETAS.length);
      for (const r of RECETAS) {
        const ok = recetaPermitida(r,e);
        assert.equal(ok, aprobadas.some(a => a.id === r.id));
        if (patron.test([r.nombre,...r.ingredientes].join(' '))) assert.equal(ok,false, regla + ' ' + r.nombre);
      }
    }
  }
  for (const r of RECETAS) {
    for (const i of reconocer(r.ingredientes.join(',')).ingredientes) {
      assert.equal(recetaPermitida(r,estado(i.nombre)), false, r.nombre + ' ' + i.nombre);
    }
  }
  for (const [evita, nombre] of [['puerco','Cerdo'],['carne','Pollo'],['mariscos','Camarones'],['nueces','Nuez'],['soya','Tofu']]) {
    assert.equal(recetaPermitida({nombre},estado(evita)),false);
  }
  assert.ok(recetaPermitida({nombre:'Fresas con papaya'},estado('res, papa')));
});

test('Presupuesto, gustos, despensa y desempate por objetivo sin alterar originales', () => {
  for (const [presupuesto, esperado] of [['bajo',20],['medio',35],['libre',Infinity]]) {
    assert.equal(presupuestoMaximo({presupuesto}),esperado);
  }
  for (const [presupuestoOtro, esperado] of [['entre $25 y 40 pesos',25],['hasta 32.50 MXN',32.5],['15,75 pesos',15.75],['cero',Infinity],['',Infinity],['0',0]]) {
    assert.equal(presupuestoMaximo({presupuesto:'otro',presupuestoOtro}),esperado);
  }
  const recetas = ['Pollo','Atún','Tacos de res','Manzana','Papas'].map((nombre,i) =>
    ({ nombre, ingredientes:[nombre], costo:i ? 20 : 40, kcal:i+1, proteina:5 }));
  const copia = structuredClone(recetas);
  const orden = recomendarRecetas(recetas,{ perfil:{objetivo:'volumen'}, alimentacion:{
    presupuesto:'bajo', gustos:['pollo','tacos'], despensaOtro:'atunes' } });
  assert.deepEqual(orden.map(r => r.nombre),['Tacos de res','Atún','Papas','Manzana','Pollo']);
  assert.deepEqual(orden[1].tengo,['Atún']);
  assert.equal(orden.at(-1).dentroPresupuesto,false);
  assert.deepEqual(recetas,copia);
});

test('Horas locales, formatos inválidos y límite de hábitos', () => {
  for (const [texto,hora] of Object.entries({'6:30 am':'06:30','7 de la noche':'19:00','a las 18':'18:00',
    'mediodía':'12:00','5pm':'17:00','18:45 h':'18:45','12 a. m.':'00:00','12 PM':'12:00',
    '8 de la mañana':'08:00','3 de la tarde':'15:00','23:59':'23:59','0':'00:00'})) {
    assert.equal(interpretarHora(texto),hora);
  }
  for (const texto of ['',null,'ayer','24:00','10:60','25','123','-1','5:3','13 pm','0 am','7:30:00','5 gatos']) assert.equal(interpretarHora(texto),null);
  for (let m=0; m<1440; m++) {
    const hora = n => String(Math.floor(n/60)).padStart(2,'0') + ':' + String(n%60).padStart(2,'0');
    const esperado = recordatoriosPorHorario('tarde');
    esperado.entreno.horas = [hora(m)];
    esperado.habitos.horas = [hora(Math.min(m+90,1380))];
    assert.deepEqual(recordatoriosDesde(hora(m)),esperado);
  }
});

test('Respeta la despensa, reporta descartes y ofrece variantes', () => {
  const e = estado('sin huevo', ['sin-mariscos'], 'alergia al puerco');
  e.alimentacion.despensa = ['pollo','huevo'];
  const t = 'arroz con huevos, camarones, cerdo y marcianos';
  const r = crear(t,e);
  assert.deepEqual(r.excluidos,['Huevo','Camarón','Cerdo']);
  assert.deepEqual(r.sinReconocer,['marcianos']);
  assert.ok(r.agrega.some(i => i.nombre === 'Pollo' && i.loTienes));
  assert.notEqual(r.nombre,crear(t,e,{variante:1}).nombre);
  const completo = 'pollo, tortillas y jitomate';
  assert.notDeepEqual(crear(completo,{}).pasos,crear(completo,{},{variante:1}).pasos);
  for (const nombre of ['Pollo','Res','Cerdo','Pavo','Pescado','Salmón','Camarón','Huevo']) {
    const plato = crear(nombre,{});
    assert.match(plato.pasos.join(' '), /bien cocid|cuaje por completo/);
  }
  for (const momento of ['desayuno','comida','cena','snack','escuela','preentreno']) {
    const mixto = crear('atún, plátano y miel',{}, {momento});
    assert.ok(mixto.usa.every(i => i.nombre !== 'Atún'));
    assert.doesNotMatch(mixto.pasos.join(' '), /atún/i);
  }
});

test('Pares y ternas con todos los ingredientes, seis momentos, restricciones y variantes', () => {
  const perfiles = [
    [estado(), /xxyyzz/],
    [estado('res, huevos, puerco',['sin-mariscos','sin-lacteos']), /\bres\b|huevo|cerdo|jamón|camarón|queso|leche|yogur|requesón/i],
    [estado('sin nueces, ni cacahuates',['vegetariana','sin-gluten']), /nuez|cacahuate|pollo|\bres\b|cerdo|jamón|pavo|atún|salmón|sardina|pescado|camarón|avena|pan integral|bolillo|pasta|harina/i],
    [estado('pollo, frijoles',['sin-cacahuate','sin-lacteos','vegetariana'],'alergia a los huevos'), /pollo|frijol|cacahuate|nuez|huevo|leche|queso|requesón|yogur/i],
  ];
  const fallos = [];
  let n = 0;
  for (let a=0; a<I.length; a++) for (let b=a+1; b<I.length; b++) {
    for (let k=0;k<6;k++) {
      const momento = ['desayuno','comida','cena','snack','escuela','preentreno'][k];
      const [e,patron] = perfiles[(a+b+k)%4];
      const piezas = [I[a],I[b]];
      if ((a+k)%2) piezas.push(I[(a*7+b*3+k)%I.length]);
      const texto = piezas.map(i => i.nombre).join(', ');
      const r = crear(texto,e,{momento,variante:(a+b*2+k)%3});
      if (r.error && piezas.every(i => !recetaPermitida({nombre:i.nombre},e))) continue;
      const snack = momento === 'snack';
      if (r.error || r.kcal < (snack?100:300) || r.kcal > (snack?350:750) || r.proteina < (snack?8:20)) {
        fallos.push([texto,momento,r.error || [r.kcal,r.proteina],e.alimentacion.evita]);
        continue;
      }
      n++;
      assert.ok(r.usa.length && r.agrega.length <= 2 && r.pasos.length >= 3);
      assert.ok(Number.isInteger(r.kcal) && Number.isInteger(r.proteina));
      assert.doesNotMatch(r.nombre, /undefined| con $/);
      assert.ok([...r.usa,...r.agrega].every(i => i.cantidad && i.nombre));
      assert.ok(r.pasos.every(p => p.length > 12 && !p.includes('undefined')));
      assert.ok(r.agrega.every(i => typeof i.loTienes === 'boolean'));
      assert.doesNotMatch([r.nombre,...r.usa.map(i=>i.nombre),...r.agrega.map(i=>i.nombre),...r.pasos].join(' '),patron);
      assert.equal(r.momento,momento);
    }
  }
  assert.equal(fallos.length,0,JSON.stringify(fallos.slice(0,6)));
  assert.ok(n > 7500);
});

test('sin pescado ni mariscos excluye ambos', () => {
  const e = estado('', ['sin-mariscos']);
  for (const x of ['atún', 'salmón', 'camarón', 'sardina']) assert.ok(crear(`${x}, arroz`, e).excluidos.length, x);
  assert.ok(!recetaPermitida({ nombre: 'Tostadas', ingredientes: ['1 lata de atún'], pasos: [] }, e));
});
