import { estado, dia, darXP, quitarXP, nuevoId } from '../almacen.js';
import { RECETAS } from '../datos/recetas.js';
import { analizarComida } from '../datos/alimentos.js';
import { claveFecha } from '../logica/fechas.js';
import { calcularMacros } from '../logica/nutricion.js';
import { OBJETIVOS as PLANES } from '../logica/plan.js';
import { recomendarRecetas, crearConLoQueTengo } from '../logica/comida.js';
import { acciones, envios, pintar, cambiar, marcarHabito, abierta, candado } from '../nucleo.js';
import { $, esc, num, barra, segmentos, opciones, abrirHoja, cerrarHoja, toast } from '../ui.js';
import { listaConsejos } from './inicio.js';
import { nombreObjetivo, RESTRICCIONES_COMIDA } from './preguntas.js';
import { pedirFoto, guardarFoto, borrarFoto } from '../fotos.js';

const MOMENTOS = [['desayuno', 'Desayuno'], ['comida', 'Comida'], ['cena', 'Cena'], ['snack', 'Snack']];
// Las recetas tienen dos momentos más, que al registrarse cuentan como comida o snack.
const FILTROS = [...MOMENTOS, ['escuela', 'Escuela o trabajo'], ['preentreno', 'Pre-entreno']];
const REGISTRO = { escuela: 'comida', preentreno: 'snack' };
export const OBJETIVOS = PLANES.map(([id, nombre]) => [id, nombre]);
/** Opciones de un selector que conserva la respuesta escrita en "Otro". */
export const conOpcionOtro = (pares, texto) => [...pares, ['otro', texto ? `Otro: ${texto}` : 'Otro']];
const CRITERIO = { volumen: 'Primero las que más energía aportan, para ganar masa muscular.', definicion: 'Primero las que dan más proteína por caloría, para bajar grasa.' };
let filtro = 'snack';
let propuestas = null;
let analisis = null;
let respuesta = '';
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
  <section class="tarjeta"><h2>Analiza tu comida</h2>
    ${foto ? `<img class="camara" src="${foto.url}" alt="Tu plato"><div class="grupo">${conGemini() ? '<button class="boton principal crece" data-accion="analizar-foto">Analizar foto con Gemini</button>' : ''}<button class="boton" data-accion="quitar-foto">Quitar foto</button></div>
      <small>${conGemini() ? 'Al analizarla, la foto se envía a Google.' : 'KYZEN no reconoce la imagen por sí sola: escribe qué lleva y la foto se guarda con tu registro. Para analizarla, conecta Gemini en Perfil.'}</small>` : '<button class="boton" data-accion="foto-plato">📷 Agregar foto del plato</button>'}
    <form data-enviar="analizar"><label>¿Qué comiste?<textarea id="n-texto" name="texto" required maxlength="500" placeholder="2 huevos, 3 tortillas, frijoles y un plátano"></textarea></label><button class="boton principal">Analizar</button></form>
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
  <section class="tarjeta"><h2>Con lo que tengo en casa</h2>
    <form data-enviar="con-lo-que-tengo"><label>Escribe 2 o 3 ingredientes<input id="k-texto" name="texto" required maxlength="200" placeholder="huevo, tortilla, espinaca" value="${esc(idea?.texto)}"></label>
      <label>¿Para qué momento?<select id="k-momento" name="momento">${opciones(MOMENTOS, idea?.momento ?? momentoAhora())}</select></label><button class="boton principal">Ármame algo</button></form>
    ${idea ? renderIdea() : ''}</section>
  <section class="tarjeta"><div class="fila"><h2>Comidas y snacks</h2><button class="boton" data-accion="proponer">Propónme 3</button></div>
    ${segmentos('momento', FILTROS, propuestas ? '' : filtro)}
    <small>${propuestas ? 'Elegidas según la hora y la proteína que te falta hoy.' : conGustos ? `Primero lo que te gusta y lo que ya tienes. Objetivo: ${esc(nombreObjetivo(p))}.` : CRITERIO[p.objetivo] ?? 'Primero las que dan más proteína por tu dinero.'}</small>
    <button class="boton" data-accion="gustos">${conGustos ? 'Editar mis gustos y despensa' : 'Decir qué me gusta y qué tengo'}</button>
    <ul class="lista">${recetas.map((r) => `<li><button class="enlace" style="width:100%" data-accion="receta" data-valor="${esc(r.id)}">${esc(r.nombre)}<br><small>${num(r.kcal)} kcal · ${num(r.proteina)} g proteína · ~$${num(r.costo)} · ${num(r.minutos)} min${r.gusta ? '<br>❤️ Va con tus gustos' : ''}${r.tengo?.length ? `<br>🏠 Ya tienes: ${esc(r.tengo.join(', '))}` : ''}${r.dentroPresupuesto === false ? '<br>Pasa de tu presupuesto' : ''}</small></button></li>`).join('') || '<li><p>Ninguna receta de este momento cumple tus restricciones. Prueba "Con lo que tengo en casa".</p></li>'}</ul>
  </section>
  <section class="tarjeta"><h2>Miza AI</h2>${listaConsejos()}
    ${!abierta('gemini') ? candado('gemini') : estado.ajustes.geminiKey ? `<form data-enviar="preguntar"><label>Pregúntale a Gemini<textarea id="ia-texto" name="texto" required maxlength="1000" placeholder="¿Qué ceno con 40 pesos y mucha proteína?"></textarea></label><button class="boton principal">Preguntar</button></form><small>Tu pregunta, tus metas de hoy y tus gustos de comida se envían a Google.</small>` : '<small>Funciona sin internet con tus propios datos. Para hacerle preguntas, conecta tu clave de Gemini en Perfil.</small>'}
    <div class="respuesta" id="ia-respuesta" aria-live="polite">${esc(respuesta)}</div>
  </section>`;
}

function renderIdea() {
  const x = idea.plato;
  if (x.error) return `<p class="aviso">${esc(x.error)}${x.excluidos?.length ? ` Dejé fuera: ${esc(x.excluidos.join(', '))}.` : ''}${x.sinReconocer?.length ? ` No reconocí: ${esc(x.sinReconocer.join(', '))}.` : ''}</p>`;
  return `<div class="aviso" id="idea"><h3>${esc(x.nombre)}</h3><strong>≈ ${num(x.kcal)} kcal · ${num(x.proteina)} g de proteína</strong>
    <ul class="tecnica" style="margin:8px 0">${x.usa.map((i) => `<li>${esc(i.nombre)}: ${esc(i.cantidad)}</li>`).join('')}${x.agrega.map((i) => `<li>${esc(i.nombre)}: ${esc(i.cantidad)} <small>(${i.loTienes ? 'de tu despensa' : 'te sugiero agregarlo'})</small></li>`).join('')}</ul>
    <ol class="tecnica">${x.pasos.map((i) => `<li>${esc(i)}</li>`).join('')}</ol>
    ${x.nota ? `<p>${esc(x.nota)}</p>` : ''}${x.excluidos.length ? `<p>Dejé fuera por tus restricciones: ${esc(x.excluidos.join(', '))}.</p>` : ''}${x.sinReconocer.length ? `<p>No reconocí: ${esc(x.sinReconocer.join(', '))}.</p>` : ''}
    <div class="grupo" style="margin-top:8px"><button class="boton" style="background:var(--panel)" data-accion="otra-idea">Otra idea</button><button class="boton principal crece" data-accion="comer-idea">La comí: registrar</button></div></div>`;
}
const pensar = (texto, momento, variante) => { idea = { texto, momento, variante, plato: crearConLoQueTengo(texto, estado, { momento, variante }) }; };
envios['con-lo-que-tengo'] = (d) => { pensar(d.texto.trim(), d.momento, 0); pintar(); };
acciones['otra-idea'] = () => { pensar(idea.texto, idea.momento, idea.variante + 1); pintar(); };
acciones['comer-idea'] = () => {
  const { nombre, kcal, proteina, momento } = idea.plato;
  idea = null;
  agregar({ nombre, kcal, proteina, momento });
};

function renderAnalisis() {
  const m = calcularMacros(estado.perfil);
  const falta = m ? m.proteina - totales().proteina - analisis.proteina : null;
  if (!analisis.partes.length) return '<p class="aviso">No reconocí esos alimentos. Prueba con nombres simples separados por comas o regístralo a mano.</p>';
  return `<div class="aviso"><strong>≈ ${num(analisis.kcal)} kcal · ${num(analisis.proteina)} g de proteína</strong>
    <ul class="tecnica" style="margin:8px 0">${analisis.partes.map((x) => `<li>${esc(x.nombre)}: ${num(x.cantidad, 1)} × ${esc(x.porcion)} (${num(x.kcal)} kcal, ${num(x.proteina)} g)</li>`).join('')}</ul>
    ${analisis.sinReconocer.length ? `<p>No incluí: ${esc(analisis.sinReconocer.join(', '))}.</p>` : ''}
    ${falta === null ? '' : `<p>${falta > 0 ? `Con esto te faltarían ${num(falta)} g de proteína hoy.` : 'Con esto cubres tu proteína de hoy.'}</p>`}
    <button class="boton principal ancho" style="margin-top:8px" data-accion="registrar-analisis">Registrar esta comida</button></div>`;
}

const conGemini = () => abierta('gemini') && !!estado.ajustes.geminiKey;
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
envios.analizar = (d) => { analisis = { ...analizarComida(d.texto), texto: d.texto.trim() }; pintar(); };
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
  abrirHoja(r.nombre, `<div class="tres"><div><div class="numero">${num(r.kcal)}</div><small>kcal</small></div><div><div class="numero">${num(r.proteina)} g</div><small>proteína</small></div><div><div class="numero">~$${num(r.costo)}</div><small>por porción</small></div></div>
    <h3>Ingredientes</h3><ul class="tecnica">${r.ingredientes.map((i) => `<li>${esc(i)}</li>`).join('')}</ul><h3>Preparación (${num(r.minutos)} min)</h3><ol class="tecnica">${r.pasos.map((i) => `<li>${esc(i)}</li>`).join('')}</ol>
    <button class="boton principal" data-accion="comer-receta" data-valor="${esc(r.id)}">La comí: registrar</button>`);
};
acciones['comer-receta'] = (el) => {
  const r = RECETAS.find((x) => x.id === el.dataset.valor);
  cerrarHoja();
  agregar({ nombre: r.nombre, kcal: r.kcal, proteina: r.proteina, momento: REGISTRO[r.momento] ?? r.momento });
};

async function gemini(contexto, parts, generationConfig = {}) {
  const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(estado.ajustes.geminiModelo)}:generateContent`, {
    method: 'POST', headers: { 'Content-Type': 'application/json', 'x-goog-api-key': estado.ajustes.geminiKey }, signal: AbortSignal.timeout(45000),
    body: JSON.stringify({ systemInstruction: { parts: [{ text: contexto }] }, contents: [{ role: 'user', parts }], generationConfig }),
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error({ 400: 'La clave o la solicitud no es válida.', 403: 'La clave no tiene permiso.', 404: 'Ese modelo ya no está disponible: cámbialo en Perfil.', 429: 'Llegaste al límite gratuito. Intenta más tarde.' }[r.status] ?? `Error ${r.status}.`);
  return j.candidates?.[0]?.content?.parts?.map((p) => p.text ?? '').join('').trim() ?? '';
}
const avisarGemini = (e) => toast(e.name === 'TimeoutError' ? 'Gemini tardó demasiado.' : e instanceof TypeError ? 'Sin conexión con Gemini.' : e.message, 'error');

acciones['analizar-foto'] = async (el) => {
  el.disabled = true;
  el.textContent = 'Analizando…';
  try {
    const datos = await new Promise((ok, mal) => { const l = new FileReader(); l.onload = () => ok(l.result.split(',')[1]); l.onerror = () => mal(new Error('No pude leer la foto.')); l.readAsDataURL(foto.blob); });
    const t = await gemini('Estimas porciones, calorías y proteína de un plato a partir de su foto. Responde solo JSON: {"partes":[{"nombre":"","porcion":"","kcal":0,"proteina":0}]} en español de México. Si no hay comida, usa una lista vacía.',
      [{ inline_data: { mime_type: 'image/jpeg', data: datos } }, { text: '¿Qué hay en este plato?' }], { responseMimeType: 'application/json' });
    let crudo;
    try { crudo = JSON.parse(t).partes; } catch { throw new Error('Gemini no dio una respuesta clara. Intenta con otra foto.'); }
    const positivo = (v, max) => Math.min(max, Math.max(0, Number(v) || 0));
    const partes = (Array.isArray(crudo) ? crudo : []).slice(0, 20).map((x) => ({ nombre: String(x?.nombre ?? '').slice(0, 60), porcion: String(x?.porcion ?? '').slice(0, 40), cantidad: 1, kcal: positivo(x?.kcal, 3000), proteina: positivo(x?.proteina, 300) })).filter((x) => x.nombre);
    if (!partes.length) throw new Error('Gemini no encontró comida en la foto.');
    const suma = (k) => Math.round(partes.reduce((s, x) => s + x[k], 0));
    analisis = { partes, sinReconocer: [], kcal: suma('kcal'), proteina: suma('proteina'), texto: partes.map((x) => x.nombre).join(', ') };
  } catch (e) { avisarGemini(e); }
  pintar();
};

envios.preguntar = async (d, f) => {
  const boton = $('button', f);
  boton.disabled = true;
  boton.textContent = 'Pensando…';
  const m = calcularMacros(estado.perfil);
  const t = totales();
  const contexto = `Eres Miza AI, asistente de nutrición y hábitos. Responde en español de México, breve, práctico y económico. No des diagnósticos médicos ni recomiendes dietas extremas.${m ? ` Meta diaria: ${m.kcal} kcal y ${m.proteina} g de proteína. Hoy lleva ${Math.round(t.kcal)} kcal y ${Math.round(t.proteina)} g.` : ''} Objetivo: ${nombreObjetivo(estado.perfil)}. Le gusta: ${[...estado.alimentacion.gustos, estado.alimentacion.gustosOtro].filter(Boolean).join(', ') || 'sin dato'}. Evita: ${[estado.alimentacion.evita, estado.perfil.restriccionesOtro, ...RESTRICCIONES_COMIDA.filter(([id]) => estado.perfil.restricciones.includes(id)).map(([, n]) => n)].filter(Boolean).join(', ') || 'nada indicado'}.`;
  try {
    respuesta = await gemini(contexto, [{ text: d.texto }]) || 'Gemini no devolvió respuesta. Intenta con otra pregunta.';
  } catch (e) {
    respuesta = '';
    avisarGemini(e);
  }
  pintar();
};
