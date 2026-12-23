import { INGREDIENTES, GUSTOS } from '../datos/despensa.js';
import { ordenarRecetas } from './plan.js';

const normal = texto => String(texto ?? '').normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
const porId = new Map(INGREDIENTES.map(i => [i.id, i]));
const porClave = new Map();
const plurales = new Map();
function registrar(clave) {
  for (const palabra of clave.split(' ')) {
    const plural = palabra.endsWith('z') ? palabra.slice(0,-1) + 'ces'
      : palabra + (/[aeiou]$/.test(palabra) ? 's' : 'es');
    plurales.set(plural, palabra);
  }
}
for (const i of INGREDIENTES) {
  for (const clave of i.claves) {
    registrar(clave);
    porClave.set(clave, i);
  }
}
for (const gusto of GUSTOS) gusto.claves.forEach(registrar);
registrar('carne pescado marisco lacteo huevo fruto seco legumbre cereal verdura fruta semilla animal derivado embutido alergenico');
plurales.set('yogurts', 'yogurt');
plurales.set('brocolis', 'brocoli');
plurales.set('manies', 'mani');
const palabras = texto => (normal(texto).match(/[a-z0-9]+/g) ?? []).map(p => plurales.get(p) ?? p);
const lista = x => Array.isArray(x) ? x : [];

function buscar(tokens) {
  const encontrados = new Set();
  for (let j = 0; j < tokens.length; j++) {
    if (tokens[j] === 'carne' && tokens[j+1] === 'de' && porClave.has(tokens[j+2])) continue;
    for (let largo = Math.min(3, tokens.length - j); largo; largo--) {
      const i = porClave.get(tokens.slice(j, j + largo).join(' '));
      if (i) {
        encontrados.add(i);
        j += largo - 1;
        break;
      }
    }
  }
  return [...encontrados];
}

export function reconocer(texto) {
  const ingredientes = new Set(), sinReconocer = [];
  for (const parte of String(texto ?? '').split(/[,;\n]+|\b(?:y|con)\b/iu)) {
    if (!parte.trim()) continue;
    const hallados = buscar(palabras(parte));
    if (!hallados.length) sinReconocer.push(parte.trim());
    hallados.forEach(i => ingredientes.add(i));
  }
  return { ingredientes: [...ingredientes], sinReconocer };
}

const categorias = {
  vegetariana: 'carne pescado marisco', vegetariano: 'carne pescado marisco',
  vegano: 'carne pescado marisco huevo lacteo miel', vegana: 'carne pescado marisco huevo lacteo miel',
  'sin-lacteos': 'lacteo', 'sin-gluten': 'gluten', 'sin-cacahuate': 'cacahuate', 'sin-mariscos': 'marisco pescado',
  lactosa: 'lacteo', lacteo: 'lacteo', leche: 'lacteo', gluten: 'gluten', trigo: 'gluten',
  carne: 'carne', pescado: 'pescado', marisco: 'marisco', embutido: 'jamon',
  legumbre: 'soya frijol garbanzo lenteja cacahuate', maiz: 'tortilla tostada elote palomita',
  fruta: 'fruta', verdura: 'verdura', cerdo: 'cerdo jamon tocino chorizo salchicha',
  mariscos: 'marisco', celiaco: 'gluten', celiaca: 'gluten', nuez: 'cacahuate',
  puerco: 'cerdo jamon tocino chorizo salchicha', picante: 'chile salsa',
};
const compuestos = {
  salsa: 'jitomate cebolla chile cilantro limon ajo', bolillo: 'pan trigo', pan: 'trigo',
  harina: 'trigo tortilla', pasta: 'trigo', jamon: 'cerdo', pavo: 'carne',
  tortilla: 'maiz', tostada: 'maiz', palomita: 'maiz', elote: 'maiz',
  tofu: 'soya', camaron: 'marisco', quesadilla: 'queso lacteo', omelette: 'huevo',
  mantequilla: 'lacteo', crema: 'lacteo', suero: 'lacteo', tocino: 'cerdo carne',
  chorizo: 'cerdo carne', salchicha: 'carne', pulpo: 'marisco', cangrejo: 'marisco',
};
const omitir = new Set('sin no alergia alergico alergica a al el la los las de del y o ni con me gusta gustan como comer evito evitar nada soy tengo intolerancia intolerante por favor un una'.split(' '));

function prohibidos(estado) {
  const veto = new Set();
  const agregar = claves => claves?.split(' ').forEach(c => veto.add(c));
  for (const r of lista(estado?.perfil?.restricciones)) agregar(Object.hasOwn(categorias,r) ? categorias[r] : '');
  for (const texto of [estado?.alimentacion?.evita, estado?.perfil?.restriccionesOtro]) {
    const tokens = palabras(texto);
    if (tokens.join(' ').includes('fruto seco')) agregar('cacahuate');
    for (const p of tokens) {
      if (omitir.has(p)) continue;
      veto.add(p);
      if (Object.hasOwn(categorias,p)) agregar(categorias[p]);
      const i = porClave.get(p);
      if (i) veto.add(i.id);
    }
    for (const i of buscar(tokens)) veto.add(i.id);
  }
  return veto;
}

function marcas(tokens, ingredientes) {
  const conjunto = new Set(tokens);
  for (const i of ingredientes) {
    conjunto.add(i.id);
    conjunto.add(i.rol);
    i.etiquetas.forEach(e => conjunto.add(e));
  }
  for (const p of conjunto) {
    if (Object.hasOwn(compuestos,p)) compuestos[p].split(' ').forEach(c => conjunto.add(c));
  }
  return conjunto;
}
const fichas = new Map(INGREDIENTES.map(i => [i, marcas(palabras(i.nombre), [i])]));
function permitido(claves, veto) {
  for (const c of veto) if (claves.has(c)) return false;
  return true;
}

function analizar(receta) {
  // Los pasos también nombran insumos. «Huela a nuez» describe el tostado de la avena.
  const texto = [receta.nombre, ...lista(receta.ingredientes).map(i => i?.nombre ?? i),
    ...lista(receta.usa).map(i => i.nombre), ...lista(receta.agrega).map(i => i.nombre),
    ...lista(receta.pasos)].join(' ').replace(/huela a nuez/gi, '').replace(/crema de cacahuate/gi, 'cacahuate');
  const tokens = palabras(texto);
  const ingredientes = buscar(tokens);
  return { ingredientes, claves: marcas(tokens, ingredientes) };
}

export function recetaPermitida(receta, estado) {
  return permitido(analizar(receta).claves, prohibidos(estado));
}

export function presupuestoMaximo(alimentacion) {
  switch (alimentacion?.presupuesto) {
    case 'bajo': return 20;
    case 'medio': return 35;
    case 'otro': {
      const numero = String(alimentacion.presupuestoOtro).match(/\d+(?:[.,]\d+)?/);
      return numero ? Number(numero[0].replace(',', '.')) : Infinity;
    }
    default: return Infinity;
  }
}

function despensa(a) {
  return new Set([...lista(a?.despensa), ...reconocer(a?.despensaOtro).ingredientes.map(i => i.id)]);
}

export function recomendarRecetas(recetas, estado) {
  const a = estado?.alimentacion, veto = prohibidos(estado), tengo = despensa(a);
  const gustos = GUSTOS.filter(g => lista(a?.gustos).includes(g.id)).flatMap(g => g.claves);
  gustos.push(...palabras(a?.gustosOtro).filter(p => !omitir.has(p)), ...reconocer(a?.gustosOtro).ingredientes.map(i => i.id));
  const max = presupuestoMaximo(a);
  const resultado = [];
  for (const r of ordenarRecetas(recetas, estado?.perfil?.objetivo)) {
    const { ingredientes, claves } = analizar(r);
    if (!permitido(claves, veto)) continue;
    resultado.push({ ...r, tengo: ingredientes.filter(i => tengo.has(i.id)).map(i => i.nombre),
      gusta: gustos.some(c => claves.has(c)), dentroPresupuesto: r.costo <= max });
  }
  return resultado.sort((a,b) => b.dentroPresupuesto - a.dentroPresupuesto || b.gusta - a.gusta || b.tengo.length - a.tengo.length);
}

const energia = (i,g) => i.kcal100 * g / 100;
const proteina = (i,g) => i.prot100 * g / 100;
const total = (porciones, calcular) => [...porciones].reduce((s,[i,g]) => s + calcular(i,g), 0);
const densidad = i => i.prot100 / i.kcal100;
const fresco = i => ['verdura','fruta'].includes(i.rol);
const base = i => ['proteina','carbohidrato'].includes(i.rol);

function ajustar(items, snack, meta) {
  const minimo = snack ? 100 : 300, maximo = snack ? 350 : 750;
  const porciones = new Map(items.map(i => [i, Math.max(1, Math.round(i.gramos * (snack ? 0.6 : 1)))]));
  const principal = items.filter(i => i.rol === 'proteina').sort((a,b) => densidad(b) - densidad(a))[0];
  // Reserva espacio para la proteína antes de reducir las demás porciones.
  function completar() {
    if (!principal) return;
    const falta = meta - total(porciones, proteina);
    if (falta > 0) porciones.set(principal, porciones.get(principal) + Math.ceil(100 * falta / principal.prot100));
  }
  completar();
  for (let vuelta = 0; vuelta < 10 && total(porciones, energia) > maximo; vuelta++) {
    const factor = (maximo - 8) / total(porciones, energia);
    for (const [i,g] of porciones) porciones.set(i, Math.max(1, Math.floor(g * factor)));
    completar();
  }
  const falta = minimo - total(porciones, energia);
  if (falta > 0) {
    const extra = items.filter(base).sort((a,b) => b.kcal100 - a.kcal100)[0];
    if (extra) porciones.set(extra, porciones.get(extra) + Math.ceil(100 * (falta + 10) / extra.kcal100));
  }
  // Redondea hacia arriba únicamente si queda espacio dentro del rango.
  for (const [i,g] of porciones) {
    const unidad = { huevo:50, tortilla:25, harina:30, tostada:15, pan:30 }[i.id];
    if (!unidad) continue;
    const redondeado = Math.ceil(g / unidad) * unidad;
    if (total(porciones, energia) + energia(i,redondeado - g) <= maximo) porciones.set(i,redondeado);
  }
  return porciones;
}

function armar(items, dulce, variante) {
  const ids = new Set(items.map(i => i.id));
  const soporte = ['tortilla','harina','tostada','pan','bolillo'].find(id => ids.has(id));
  const relleno = items.filter(i => i.id !== soporte && i.rol !== 'condimento')
    .sort((a,b) => Number(b.rol === 'proteina') - Number(a.rol === 'proteina'));
  const corto = i => ({ frijol:'frijoles', lenteja:'lentejas', garbanzo:'garbanzos', champinon:'champiñones',
    nopal:'nopales', yogur:'yogur', soya:'soya', fresa:'fresas', pepita:'pepitas' })[i.id] ?? i.nombre.toLowerCase();
  const [primero, segundo] = relleno.filter(i => i.id !== 'aceite').map(corto);
  const par = primero + (segundo ? ' con ' + segundo : '');
  let nombre, fin;
  if (soporte && primero) {
    const tipo = soporte === 'tostada' ? 'Tostadas' : soporte === 'pan' || soporte === 'bolillo' ? 'Pan tostado' : 'Tacos';
    nombre = tipo + ' de ' + par;
    fin = tipo === 'Tacos' ? 'Reparte el relleno en las tortillas calientes y dóblalas.'
      : 'Distribuye el relleno sobre la base crujiente justo antes de comer.';
    if (variante % 2 && tipo === 'Tacos') {
      nombre = 'Taquitos dorados de ' + par;
      fin = 'Enrolla las tortillas con el relleno y dóralas en el comal, primero del lado del doblez.';
    } else if (variante % 2) {
      nombre = tipo + ' con ' + par.replace(' con ', ' y ');
      fin = 'Pica el relleno, mézclalo y repártelo a cucharadas sobre la base tostada.';
    }
  } else if (dulce) {
    nombre = (variante % 2 ? 'Copa de ' : 'Tazón de ') + par;
    fin = variante % 2 ? 'Reparte la mitad en una copa y repite las capas con el resto.'
      : 'Acomoda los ingredientes en un tazón y sirve en cuanto esté listo.';
  } else {
    nombre = (variante % 2 ? 'Ensalada tibia de ' : 'Plato de ') + par;
    if (!(variante % 2) && ids.has('arroz')) nombre = 'Arroz con ' + relleno.filter(i => i.id !== 'arroz').slice(0,2).map(corto).join(' y ');
    if (!(variante % 2) && ids.has('huevo') && segundo && primero === 'huevo') nombre = 'Huevos revueltos con ' + segundo;
    fin = variante % 2 ? 'Deja entibiar lo recién cocinado y mezcla con cuidado en una ensaladera.'
      : 'Sirve la base al centro del plato y acomoda los acompañamientos alrededor.';
  }
  const pasos = items.filter(i => i.rol !== 'condimento' && i.rol !== 'grasa').map(i => i.paso);
  pasos.push(fin);
  pasos.push(...items.filter(i => i.rol === 'grasa' || i.rol === 'condimento').map(i => i.paso));
  if (pasos.length < 3) pasos.unshift('Mide las porciones antes de empezar.');
  return { nombre, pasos };
}

export function crearConLoQueTengo(texto, estado, { momento = 'comida', variante = 0 } = {}) {
  const { ingredientes, sinReconocer } = reconocer(texto);
  const veto = prohibidos(estado), tengo = despensa(estado?.alimentacion);
  const valido = i => permitido(fichas.get(i), veto);
  const excluidos = ingredientes.filter(i => !valido(i)).map(i => i.nombre);
  const disponibles = ingredientes.filter(valido);
  if (!disponibles.length) return { error: excluidos.length
    ? 'Tus restricciones dejan fuera estos ingredientes. Prueba con otros.'
    : 'Escribe algún ingrediente que tengas en casa.', excluidos, sinReconocer };
  const snack = momento === 'snack', meta = snack ? 8 : 20;
  const v = Math.abs(Math.trunc(Number(variante) || 0));
  const salados = disponibles.filter(i => i.sabor === 'salado').length;
  const dulces = disponibles.filter(i => i.sabor === 'dulce').length;
  const dulce = dulces === salados ? ['desayuno','snack'].includes(momento) : dulces > salados;
  const compatible = i => i.sabor === 'ambos' || i.sabor === (dulce ? 'dulce' : 'salado');
  const usa = disponibles.filter(compatible);
  const items = [...usa];
  const baratos = dulce ? ['yogur','tofu','requeson','avena','platano','manzana','papaya','pan']
    : ['huevo','frijol','lenteja','atun','pollo','soya','tortilla','arroz','papa','jitomate','zanahoria','nopal'];
  const opciones = [...new Set([...tengo, ...baratos, ...porId.keys()])].map(id => porId.get(id))
    .filter(i => i && valido(i) && compatible(i) && !items.includes(i));
  function agregar(filtro) {
    const candidatos = opciones.filter(i => !items.includes(i) && filtro(i));
    const casa = candidatos.filter(i => tengo.has(i.id));
    const grupo = casa.length ? casa : candidatos.slice(0,3);
    if (grupo.length && items.length < usa.length + 2) items.push(grupo[v % grupo.length]);
  }
  const suficiente = i => i.rol === 'proteina' && densidad(i) >= 0.035;
  if (!items.some(suficiente)) agregar(suficiente);
  const kcal = items.reduce((s,i) => s + energia(i,i.gramos),0);
  if (!items.some(fresco)) agregar(fresco);
  if (kcal < (snack ? 100 : 260) && !items.some(i => i.rol === 'carbohidrato')) agregar(i => i.rol === 'carbohidrato');
  if (items.length === 1) agregar(i => base(i) || fresco(i));
  const porciones = ajustar(items, snack, meta);
  const cantidad = i => {
    const g = porciones.get(i);
    if (i.id === 'huevo' && g % 50 === 0) return { nombre: i.nombre, cantidad: g === 50 ? '1 pieza' : g / 50 + ' piezas' };
    const detalle = i.medida.match(/ g (.+)$/)?.[1];
    return { nombre: i.nombre, cantidad: g === i.gramos ? i.medida : g + ' g' + (detalle ? ' ' + detalle : '') };
  };
  const plato = armar(items, dulce, v);
  const propuesta = { ...plato, momento, kcal: Math.round(total(porciones, energia)),
    proteina: Math.round(total(porciones, proteina)), usa: usa.map(cantidad),
    agrega: items.slice(usa.length).map(i => ({ ...cantidad(i), loTienes: tengo.has(i.id) })),
    sinReconocer, excluidos, nota: disponibles.length > usa.length
      ? 'Dejé aparte los ingredientes que no combinan con este platillo. Los valores son aproximados.'
      : 'Porción para una persona. Las calorías y la proteína son aproximadas.' };
  if (propuesta.kcal < (snack ? 100 : 300) || propuesta.kcal > (snack ? 350 : 750)
      || !recetaPermitida(propuesta, estado)) return { error: 'Prueba con otra combinación de ingredientes.', excluidos, sinReconocer };
  return propuesta;
}
