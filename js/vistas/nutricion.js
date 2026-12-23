// Pestaña Comida: analizador, Modo Alacena, recetas y lista de súper.
import { estado, dia, darXP, quitarXP, nuevoId, esPro } from '../almacen.js';
import { RECETAS } from '../datos/recetas.js';
import { analizarComida } from '../datos/alimentos.js';
import { claveFecha } from '../logica/fechas.js';
import { calcularMacros } from '../logica/nutricion.js';
import { OBJETIVOS as PLANES } from '../logica/plan.js';
import { recomendarRecetas, crearConLoQueTengo } from '../logica/comida.js';
import { agregarAlSuper, textoSuper } from '../logica/super.js';
import { VIDEOS_RECETAS } from '../datos/videos.js';
import { plato, creditoFoto } from '../plato.js';
import { permitido, contador, ofrecerPro } from './pro.js';
import { entregarArchivo } from '../nativo.js';
import { acciones, envios, pintar, cambiar, marcarHabito } from '../nucleo.js';
import { $, esc, num, barra, segmentos, opciones, abrirHoja, cerrarHoja, toast, fechaCorta, botonVideo } from '../ui.js';
import { nombreObjetivo } from './preguntas.js';
import { pedirFoto, guardarFoto, borrarFoto } from '../fotos.js';

const MOMENTOS = [['desayuno', 'Desayuno'], ['comida', 'Comida'], ['cena', 'Cena'], ['snack', 'Snack']];
// Las recetas tienen dos momentos más, que al registrarse cuentan como comida o snack.
const FILTROS = [...MOMENTOS, ['escuela', 'Escuela o trabajo'], ['preentreno', 'Pre-entreno']];
const REGISTRO = { escuela: 'comida', preentreno: 'snack' };
export const OBJETIVOS = PLANES.map(([id, nombre]) => [id, nombre]);
/** Opciones de un selector que conserva la respuesta escrita en "Otro". */
export const conOpcionOtro = (pares, texto) => [...pares, ['otro', texto ? `Otro: ${texto}` : 'Otro']];
const CRITERIO = { volumen: 'Primero las que más energía aportan, para ganar masa muscular.', definicion: 'Primero las que dan más proteína por caloría, para bajar grasa.' };
const COMUNES = ['2 huevos', '3 tortillas', 'frijoles', 'arroz', 'pollo', 'carne', 'atún', 'queso', 'ensalada', 'aguacate', 'papa', 'pasta', 'pan', 'plátano', 'leche', 'refresco'];
let filtro = 'snack';
let propuestas = null;
let analisis = null;
let foto = null; // { blob, url } del plato que se está analizando
let idea = null; // { texto, momento, variante, plato }

const totales = () => dia().comidas.reduce((t, c) => ({ kcal: t.kcal + c.kcal, proteina: t.proteina + c.proteina }), { kcal: 0, proteina: 0 });
const momentoAhora = () => { const h = new Date().getHours(); return h < 11 ? 'desayuno' : h < 17 ? 'comida' : h < 19 ? 'snack' : 'cena'; };

export function renderNutricion() {
  const d = dia();
  const p = estado.perfil;
  const m = calcularMacros(p);
  const t = totales();
  const recetas = propuestas ?? recomendarRecetas(RECETAS.filter((r) => r.momento === filtro), estado);
  const a = estado.alimentacion;
  const conGustos = a.gustos.length || a.gustosOtro || a.despensa.length || a.despensaOtro || a.evita;
  return `
  <section class="tarjeta"><h2>Tu meta diaria</h2>
    ${m ? `<div class="tres"><div><div class="numero grande">${num(m.kcal)}</div><small>kcal</small></div><div><div class="numero grande">${num(m.proteina)}</div><small>g proteína</small></div><div><div class="numero">${num(m.carbos)} / ${num(m.grasa)}</div><small>g carbos / grasa</small></div></div>
      <div><small>Calorías: ${num(t.kcal)} de ${num(m.kcal)}</small>${barra((t.kcal / m.kcal) * 100, 'Calorías')}</div>
      <div><small>Proteína: ${num(t.proteina)} de ${num(m.proteina)} g</small>${barra((t.proteina / m.proteina) * 100, 'Proteína')}</div>` : '<p>Escribe tu peso y elige tu objetivo para calcularla.</p>'}
    <form data-enviar="macros"><div class="campos"><label>Peso (kg)<input id="n-peso" name="peso" type="number" inputmode="decimal" step="any" min="25" max="350" required value="${p.peso ?? ''}"></label>
      <label>Objetivo<select id="n-objetivo" name="objetivo">${opciones(conOpcionOtro(OBJETIVOS, p.objetivoOtro), p.objetivo)}</select></label></div><button class="boton">Calcular</button></form>
    <small>Es una estimación. ${p.edad && p.estatura ? '' : 'Agrega edad y estatura en Perfil para afinarla. '}Si tienes una condición médica, consulta a un profesional.</small>
  </section>
  <section class="tarjeta" id="analizar"><div class="fila"><h2>Analiza tu comida</h2>${contador('analisis', d.usos.analisis)}</div>
    <p>Escribe lo que comiste o toma una foto y marca lo que lleva: te decimos sus calorías y proteína.</p>
    ${foto ? `<img class="camara" src="${foto.url}" alt="Tu plato"><div class="fila"><strong>¿Qué ves en tu plato?</strong><button class="boton" data-accion="quitar-foto">Quitar foto</button></div>` : '<button class="boton" data-accion="foto-plato">📷 Tomar foto de mi plato</button>'}
    <div class="fichas" role="group" aria-label="Alimentos comunes">${COMUNES.map((x) => `<button type="button" class="ficha" data-accion="agregar-alimento" data-valor="${x}">+ ${x}</button>`).join('')}</div>
    <form data-enviar="analizar"><label>¿Qué comiste?<textarea id="n-texto" name="texto" required maxlength="500" placeholder="2 huevos, 3 tortillas, frijoles y un plátano"></textarea></label><button class="boton principal">Analizar</button></form>
    <small>${foto ? 'La foto se guarda con tu registro, solo en este dispositivo. KYZEN no adivina qué hay en ella: tú lo marcas y así el cálculo es más exacto.' : 'Todo se calcula en tu dispositivo, sin internet.'}</small>
    ${analisis ? renderAnalisis() : ''}
    <details id="manual"><summary>Registrar a mano</summary><form data-enviar="comida"><label>Nombre<input name="nombre" id="c-nombre" required maxlength="120"></label><div class="campos"><label>Calorías<input name="kcal" id="c-kcal" type="number" inputmode="numeric" min="0" max="9999" required></label><label>Proteína (g)<input name="proteina" id="c-prot" type="number" inputmode="decimal" step="any" min="0" max="999" required></label><label>Momento<select name="momento" id="c-momento">${opciones(MOMENTOS, momentoAhora())}</select></label></div><button class="boton">Registrar</button></form></details>
  </section>
  <section class="tarjeta"><div class="fila"><h2>Comidas de hoy</h2><span class="chip">${num(t.kcal)} kcal · ${num(t.proteina)} g</span></div>
    ${d.comidas.length ? `<ul class="lista">${d.comidas.map((c) => `<li class="fila">${c.foto ? `<button class="mini" data-accion="ver-foto" data-valor="${esc(c.foto)}" aria-label="Ver foto de ${esc(c.nombre)}"><img data-foto="${esc(c.foto)}" alt=""></button>` : ''}<div class="crece"><strong>${esc(c.nombre)}</strong><br><small>${MOMENTOS.find(([v]) => v === c.momento)[1]} · ${num(c.kcal)} kcal · ${num(c.proteina)} g proteína</small></div><button class="redondo" data-accion="borrar-comida" data-valor="${esc(c.id)}" aria-label="Borrar ${esc(c.nombre)}">✕</button></li>`).join('')}</ul>` : '<p>Aún no registras comidas hoy.</p>'}
  </section>
  <section class="tarjeta"><div class="fila"><h2>Agua</h2><span class="numero">${d.agua} / ${p.metaAgua} vasos</span></div>
    <div class="vasos" aria-hidden="true">${Array.from({ length: Math.max(p.metaAgua, d.agua) }, (_, i) => `<i class="${i < d.agua ? 'lleno' : ''}"></i>`).join('')}</div>
    <div class="fila"><button class="boton" data-accion="agua" data-valor="-1" aria-label="Quitar un vaso" ${d.agua ? '' : 'disabled'}>−</button><button class="boton principal crece" data-accion="agua" data-valor="1">+ 1 vaso</button></div>
    <h2>Suplementos</h2>
    <ul class="lista">${estado.suplementos.map((s) => `<li class="fila"><button class="check crece" data-accion="suplemento" data-valor="${esc(s.id)}" aria-pressed="${!!d.suplementos[s.id]}">${esc(s.nombre)}</button><button class="redondo" data-accion="borrar-suplemento" data-valor="${esc(s.id)}" aria-label="Quitar ${esc(s.nombre)} de la lista">✕</button></li>`).join('')}</ul>
    <form data-enviar="suplemento" class="fila"><input name="nombre" id="sup-nombre" class="crece" aria-label="Nuevo suplemento" placeholder="Agregar suplemento" required maxlength="60"><button class="boton">Agregar</button></form>
    <small>Son opcionales. Toma solo los que ya usas o te recomendó un profesional.</small>
  </section>
  <section class="tarjeta" id="alacena"><div class="fila"><h2>🧺 Modo Alacena</h2>${contador('alacena', d.usos.alacena)}</div><p>Come rico y barato con lo que ya tienes en casa.</p>
    <form data-enviar="con-lo-que-tengo"><label>Escribe 2 o 3 ingredientes<input id="k-texto" name="texto" required maxlength="200" placeholder="huevo, tortilla, espinaca" value="${esc(idea?.texto)}"></label>
      <label>¿Para qué momento?<select id="k-momento" name="momento">${opciones(MOMENTOS, idea?.momento ?? momentoAhora())}</select></label><button class="boton principal">Ármame algo</button></form>
    ${idea ? renderIdea() : ''}</section>
  <section class="tarjeta"><div class="fila"><h2>Comidas y snacks</h2><button class="boton" data-accion="proponer">Propónme 3</button></div>
    ${segmentos('momento', FILTROS, propuestas ? '' : filtro)}
    <small>${propuestas ? 'Elegidas según la hora y la proteína que te falta hoy.' : conGustos ? `Primero lo que te gusta y lo que ya tienes. Objetivo: ${esc(nombreObjetivo(p))}.` : CRITERIO[p.objetivo] ?? 'Primero las que dan más proteína por tu dinero.'}</small>
    <button class="boton" data-accion="gustos">${conGustos ? 'Editar mis gustos y despensa' : 'Decir qué me gusta y qué tengo'}</button>
    <ul class="lista">${recetas.map((r) => `<li><button class="receta" data-accion="receta" data-valor="${esc(r.id)}">${plato(r)}<span class="crece"><strong>${esc(r.nombre)}</strong><br><small>${num(r.kcal)} kcal · ${num(r.proteina)} g proteína · ~$${num(r.costo)} · ${num(r.minutos)} min${r.gusta ? '<br>❤️ Va con tus gustos' : ''}${r.tengo?.length ? `<br>🏠 Ya tienes: ${esc(r.tengo.join(', '))}` : ''}${r.dentroPresupuesto === false ? '<br>Pasa de tu presupuesto' : ''}</small></span></button></li>`).join('') || '<li><p>Ninguna receta de este momento cumple tus restricciones. Prueba el Modo Alacena.</p></li>'}</ul>
  </section>
  ${tarjetaSuper()}`;
}

function renderIdea() {
  const x = idea.plato;
  if (x.error) return `<p class="aviso">${esc(x.error)}${x.excluidos?.length ? ` Dejé fuera: ${esc(x.excluidos.join(', '))}.` : ''}${x.sinReconocer?.length ? ` No reconocí: ${esc(x.sinReconocer.join(', '))}.` : ''}</p>`;
  return `<div class="aviso" id="idea"><h3>${esc(x.nombre)}</h3><strong>≈ ${num(x.kcal)} kcal · ${num(x.proteina)} g de proteína</strong>
    <ul class="tecnica" style="margin:8px 0">${x.usa.map((i) => `<li>${esc(i.nombre)}: ${esc(i.cantidad)}</li>`).join('')}${x.agrega.map((i) => `<li>${esc(i.nombre)}: ${esc(i.cantidad)} <small>(${i.loTienes ? 'de tu despensa' : 'te sugiero agregarlo'})</small></li>`).join('')}</ul>
    <ol class="tecnica">${x.pasos.map((i) => `<li>${esc(i)}</li>`).join('')}</ol>
    ${x.nota ? `<p>${esc(x.nota)}</p>` : ''}${x.excluidos.length ? `<p>Dejé fuera por tus restricciones: ${esc(x.excluidos.join(', '))}.</p>` : ''}${x.sinReconocer.length ? `<p>No reconocí: ${esc(x.sinReconocer.join(', '))}.</p>` : ''}
    <div class="grupo" style="margin-top:8px"><button class="boton" style="background:var(--panel)" data-accion="otra-idea">Otra idea</button><button class="boton principal crece" data-accion="comer-idea">La comí: registrar</button></div>${x.agrega.some((i) => !i.loTienes) ? '<button class="enlace" data-accion="idea-al-super">Agregar lo que falta a mi lista de súper</button>' : ''}</div>`;
}
/** Propone un plato. Solo cuenta para el límite diario si salió una idea. */
function pensar(texto, momento, variante) {
  const { usos } = dia();
  if (!permitido('alacena', usos.alacena)) return;
  idea = { texto, momento, variante, plato: crearConLoQueTengo(texto, estado, { momento, variante }) };
  if (idea.plato.error) pintar(); else cambiar(() => { usos.alacena += 1; });
}
envios['con-lo-que-tengo'] = (d) => { pensar(d.texto.trim(), d.momento, 0); };
acciones['otra-idea'] = () => { pensar(idea.texto, idea.momento, idea.variante + 1); };
acciones['comer-idea'] = () => {
  const { nombre, kcal, proteina, momento } = idea.plato;
  idea = null;
  agregar({ nombre, kcal, proteina, momento });
};

/** Dos ideas baratas para completar el día, primero con lo que ya tiene en casa. */
function sugerencias(falta) {
  const siguiente = { desayuno: 'comida', comida: 'snack', snack: 'cena', cena: 'snack' }[momentoAhora()];
  const l = recomendarRecetas(RECETAS.filter((r) => r.momento === siguiente), estado)
    .map((r) => [r, r.tengo.length * 2 - r.costo / 12 + (falta > 15 ? r.proteina / 8 : 0) + (r.gusta ? 1 : 0)]).sort((a, b) => b[1] - a[1]).slice(0, 2).map(([r]) => r);
  return l.length ? `<div id="sugerencias"><h3>Para completar tu día, barato y rico</h3><ul class="lista">${l.map((r) => `<li><button class="receta" data-accion="receta" data-valor="${esc(r.id)}">${plato(r)}<span class="crece"><strong>${esc(r.nombre)}</strong><br><small>${num(r.kcal)} kcal · ${num(r.proteina)} g proteína · ~$${num(r.costo)}${r.tengo.length ? `<br>🏠 Ya tienes: ${esc(r.tengo.join(', '))}` : ''}</small></span></button></li>`).join('')}</ul></div>` : '';
}

function renderAnalisis() {
  const m = calcularMacros(estado.perfil);
  const falta = m ? m.proteina - totales().proteina - analisis.proteina : null;
  if (!analisis.partes.length) return '<p class="aviso">No reconocí esos alimentos. Prueba con nombres simples separados por comas o regístralo a mano.</p>';
  return `<div class="aviso"><strong>≈ ${num(analisis.kcal)} kcal · ${num(analisis.proteina)} g de proteína</strong>
    <ul class="tecnica" style="margin:8px 0">${analisis.partes.map((x) => `<li>${esc(x.nombre)}: ${num(x.cantidad, 1)} × ${esc(x.porcion)} (${num(x.kcal)} kcal, ${num(x.proteina)} g)</li>`).join('')}</ul>
    ${analisis.sinReconocer.length ? `<p>No incluí: ${esc(analisis.sinReconocer.join(', '))}.</p>` : ''}
    ${falta === null ? '' : `<p>${falta > 0 ? `Con esto te faltarían ${num(falta)} g de proteína hoy.` : 'Con esto cubres tu proteína de hoy.'}</p>`}
    <button class="boton principal ancho" style="margin-top:8px" data-accion="registrar-analisis">Registrar esta comida</button></div>
    ${sugerencias(falta)}`;
}

const soltarFoto = () => { if (foto) URL.revokeObjectURL(foto.url); foto = null; };
acciones['foto-plato'] = () => pedirFoto('Foto de tu plato', (blob) => { soltarFoto(); foto = { blob, url: URL.createObjectURL(blob) }; pintar(); });
acciones['quitar-foto'] = () => { soltarFoto(); pintar(); };

/** Registra una comida. Solo las del analizador llevan la foto pendiente. */
async function agregarConFoto(c) {
  let id = null;
  if (foto) {
    const { blob } = foto;
    try { id = await guardarFoto(blob, 'comida'); } catch (e) { toast(e.message, 'error'); }
    soltarFoto();
  }
  agregar({ ...c, foto: id });
}
const agregar = (c) => cambiar(() => { dia().comidas.push({ id: nuevoId(), momento: momentoAhora(), foto: null, ...c }); propuestas = null; return darXP('comida', 10); }, { mensaje: 'Comida registrada', limpio: true });

envios.macros = (d) => cambiar(() => { estado.perfil.peso = Number(d.peso); estado.perfil.objetivo = d.objetivo; }, { mensaje: 'Meta actualizada', limpio: true });
envios.analizar = (d) => {
  const { usos } = dia();
  if (!permitido('analisis', usos.analisis)) return;
  analisis = { ...analizarComida(d.texto), texto: d.texto.trim() };
  // Si no reconoció nada, no gasta un análisis.
  if (analisis.partes.length) cambiar(() => { usos.analisis += 1; }); else pintar();
};
acciones['agregar-alimento'] = (el) => {
  const c = $('#n-texto');
  const previo = c.value.trim().replace(/,$/, '');
  c.value = (previo ? `${previo}, ` : '') + el.dataset.valor;
  c.dataset.tocado = '1';
};

// ---------- Lista de súper ----------
function tarjetaSuper() {
  const l = estado.super;
  return `<section class="tarjeta" id="super"><div class="fila"><h2>🛒 Lista de súper</h2>${l.length ? `<span class="chip">${l.filter((x) => x.hecho).length} de ${l.length}</span>` : ''}</div>
    ${l.length ? `<ul class="lista">${l.map((x) => `<li class="fila"><button class="check crece" data-accion="super-hecho" data-valor="${esc(x.id)}" aria-pressed="${x.hecho}">${esc(x.nombre)}</button><button class="redondo" data-accion="super-quitar" data-valor="${esc(x.id)}" aria-label="Quitar ${esc(x.nombre)}">✕</button></li>`).join('')}</ul>` : '<p>Agrega ingredientes desde cualquier receta o escríbelos aquí.</p>'}
    <form data-enviar="super" class="fila"><input id="super-texto" name="texto" class="crece" aria-label="Agregar a la lista" placeholder="Huevo, tortillas, frijol" required maxlength="300"><button class="boton">Agregar</button></form>
    ${l.length ? `<div class="grupo"><button class="boton crece" data-accion="super-exportar">Exportar lista${esPro() ? '' : ' · PRO'}</button><button class="boton" data-accion="super-limpiar" ${l.some((x) => x.hecho) ? '' : 'disabled'}>Quitar comprados</button></div>` : ''}</section>`;
}
function alSuper(textos) {
  const antes = estado.super.length;
  const nueva = agregarAlSuper(estado.super, textos.map((t) => t.slice(0, 80)), estado, nuevoId);
  const n = nueva.length - antes;
  cambiar(() => { estado.super = nueva; }, { mensaje: n ? `${n} ${n === 1 ? 'producto agregado' : 'productos agregados'} a tu lista` : 'Ya los tienes en tu lista o en tu despensa', limpio: true });
}
envios.super = (d) => alSuper(d.texto.split(/[,\n]/));
acciones['super-hecho'] = (el) => cambiar(() => { const x = estado.super.find((y) => y.id === el.dataset.valor); x.hecho = !x.hecho; });
acciones['super-quitar'] = (el) => cambiar(() => { estado.super = estado.super.filter((x) => x.id !== el.dataset.valor); });
acciones['super-limpiar'] = () => cambiar(() => { estado.super = estado.super.filter((x) => !x.hecho); }, { mensaje: 'Listo' });
acciones['super-exportar'] = async () => {
  if (!esPro()) { ofrecerPro('super'); return; }
  const hoy = claveFecha();
  try {
    const lugar = await entregarArchivo(`kyzen-super-${hoy}.txt`, new Blob([textoSuper(estado.super, fechaCorta(hoy, { day: 'numeric', month: 'long' }))], { type: 'text/plain' }));
    toast(lugar ? `Lista guardada en ${lugar}` : 'Lista exportada');
  } catch { toast('No se pudo exportar la lista.', 'error'); }
};
acciones['receta-al-super'] = (el) => { cerrarHoja(); alSuper(RECETAS.find((r) => r.id === el.dataset.valor).ingredientes); };
acciones['idea-al-super'] = () => alSuper(idea.plato.agrega.filter((i) => !i.loTienes).map((i) => i.nombre));

acciones['registrar-analisis'] = () => {
  const { texto, kcal, proteina } = analisis;
  analisis = null;
  return agregarConFoto({ nombre: texto.slice(0, 120), kcal, proteina });
};
envios.comida = (d) => agregarConFoto({ nombre: d.nombre.trim() || 'Comida', kcal: Math.round(Number(d.kcal)), proteina: Number(d.proteina), momento: d.momento });
acciones['borrar-comida'] = (el) => cambiar(() => {
  const d = dia();
  const { foto: suya } = d.comidas.find((c) => c.id === el.dataset.valor) ?? {};
  if (suya) borrarFoto(suya).catch(() => {});
  d.comidas = d.comidas.filter((c) => c.id !== el.dataset.valor);
  if (!d.comidas.length) quitarXP('comida');
}, { mensaje: 'Comida borrada' });
acciones.agua = (el) => cambiar(() => {
  const d = dia();
  const antes = d.agua;
  const meta = estado.perfil.metaAgua;
  d.agua = Math.min(40, Math.max(0, antes + Number(el.dataset.valor)));
  if (antes < meta && d.agua >= meta) return marcarHabito('agua', 'hecho', claveFecha());
  if (antes >= meta && d.agua < meta) marcarHabito('agua', null, claveFecha());
  return 0;
});
acciones.suplemento = (el) => cambiar(() => { const s = dia().suplementos; if (s[el.dataset.valor]) delete s[el.dataset.valor]; else s[el.dataset.valor] = true; });
envios.suplemento = (d) => { if (d.nombre.trim()) cambiar(() => { estado.suplementos.push({ id: nuevoId(), nombre: d.nombre.trim() }); }, { limpio: true }); };
acciones['borrar-suplemento'] = (el) => cambiar(() => { estado.suplementos = estado.suplementos.filter((s) => s.id !== el.dataset.valor); });

acciones.momento = (el) => { filtro = el.dataset.valor; propuestas = null; pintar(); };
acciones.proponer = () => {
  const m = calcularMacros(estado.perfil);
  const falta = m ? m.proteina - totales().proteina : 30;
  const lista = recomendarRecetas(RECETAS.filter((r) => r.momento === momentoAhora()), estado);
  // Con mucha proteína pendiente se priorizan las recetas más proteicas; siempre con algo de variedad.
  propuestas = lista.map((r) => [r, (falta > 25 ? r.proteina / 10 : -r.kcal / 150) - r.costo / 30 + (r.gusta ? 2 : 0) + r.tengo.length + (r.dentroPresupuesto ? 2 : 0) + Math.random() * 3]).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([r]) => r);
  pintar();
};
acciones.receta = (el) => {
  const r = RECETAS.find((x) => x.id === el.dataset.valor);
  abrirHoja(r.nombre, `${plato(r, { grande: true })}${creditoFoto(r.id)}<div class="tres"><div><div class="numero">${num(r.kcal)}</div><small>kcal</small></div><div><div class="numero">${num(r.proteina)} g</div><small>proteína</small></div><div><div class="numero">~$${num(r.costo)}</div><small>por porción</small></div></div>
    <h3>Ingredientes</h3><ul class="tecnica">${r.ingredientes.map((i) => `<li>${esc(i)}</li>`).join('')}</ul><h3>Preparación (${num(r.minutos)} min)</h3><ol class="tecnica">${r.pasos.map((i) => `<li>${esc(i)}</li>`).join('')}</ol>
    ${botonVideo('Ver video de preparación', VIDEOS_RECETAS[r.id], `receta ${r.nombre} paso a paso`)}
    <button class="boton" data-accion="receta-al-super" data-valor="${esc(r.id)}">🛒 Agregar ingredientes a mi lista</button>
    <button class="boton principal" data-accion="comer-receta" data-valor="${esc(r.id)}">La comí: registrar</button>`);
};
acciones['comer-receta'] = (el) => {
  const r = RECETAS.find((x) => x.id === el.dataset.valor);
  cerrarHoja();
  agregar({ nombre: r.nombre, kcal: r.kcal, proteina: r.proteina, momento: REGISTRO[r.momento] ?? r.momento });
};
