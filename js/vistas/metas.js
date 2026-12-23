// Tablero de Metas a 90 Días y fotos de avance.
import { estado, nuevoId } from '../almacen.js';
import { claveFecha, sumarDias } from '../logica/fechas.js';
import { estadoMeta } from '../logica/metas.js';
import { acciones, envios, cambiar, pintar } from '../nucleo.js';
import { esc, barra, fechaCorta, abrirHoja, cerrarHoja, toast } from '../ui.js';
import { permitido, contador } from './pro.js';
import { entregarArchivo } from '../nativo.js';
import { pedirFoto, guardarFoto, leerFoto, fotosDe, borrarFoto } from '../fotos.js';

const MAXIMO = 50;
const RITMO = { lista: '🏆 Lograda', vencida: 'Terminó el plazo', bien: 'Vas a buen ritmo', atrasada: 'Toca acelerar' };
const lineas = (t) => String(t).split('\n').map((x) => x.trim().slice(0, 120)).filter(Boolean).slice(0, 20);

export function tarjetaMetas() {
  const hoy = claveFecha();
  return `<section class="tarjeta todo" id="metas"><div class="fila"><h2>🎯 Metas a 90 días</h2>${contador('metas', estado.metas.length)}</div>
    ${estado.metas.length ? `<div class="metas">${estado.metas.map((m) => { const e = estadoMeta(m, hoy); return `<article class="meta"><div class="fila"><div class="crece"><h3>${esc(m.titulo)}</h3><small>${RITMO[e.ritmo]}${e.ritmo === 'lista' || e.ritmo === 'vencida' ? '' : ` · día ${e.dia} de 90, quedan ${e.quedan}`}</small></div><span class="numero grande">${e.pct}%</span></div>
      ${barra(e.pct, `Avance de ${m.titulo}`)}
      <ul class="lista">${m.hitos.map((h) => `<li class="fila"><button class="check crece" data-accion="hito" data-valor="${esc(h.id)}" data-meta="${esc(m.id)}" aria-pressed="${h.hecho}">${esc(h.texto)}</button><button class="redondo" style="background:none" data-accion="quitar-hito" data-valor="${esc(h.id)}" data-meta="${esc(m.id)}" aria-label="Quitar ${esc(h.texto)}">✕</button></li>`).join('') || '<li><small>Agrega pasos para medir tu avance real.</small></li>'}</ul>
      <form data-enviar="hito" class="fila"><input type="hidden" name="meta" value="${esc(m.id)}"><input class="crece" id="hito-${esc(m.id)}" name="texto" required maxlength="120" placeholder="Siguiente paso" aria-label="Nuevo paso de ${esc(m.titulo)}"><button class="boton">Agregar</button></form>
      <button class="enlace" data-accion="quitar-meta" data-valor="${esc(m.id)}">Quitar meta</button></article>`; }).join('')}</div>` : '<p>Elige una meta grande y divídela en pasos pequeños. El porcentaje sale de los pasos que completes.</p>'}
    ${estado.metas.length < MAXIMO ? '<button class="boton principal" data-accion="nueva-meta">+ Nueva meta</button>' : ''}</section>`;
}
acciones['nueva-meta'] = () => permitido('metas', estado.metas.length) && abrirHoja('Nueva meta a 90 días', `<form data-enviar="meta"><label>¿Qué quieres lograr?<input id="m-titulo" name="titulo" required maxlength="80" placeholder="Correr 5 km sin parar"></label>
  <label>Pasos, uno por línea<textarea id="m-hitos" name="hitos" maxlength="2500" style="min-height:130px" placeholder="Correr 1 km&#10;Correr 3 km&#10;Correr 5 km"></textarea></label><button class="boton principal">Empezar mis 90 días</button><small>Termina el ${esc(fechaCorta(sumarDias(claveFecha(), 89), { day: 'numeric', month: 'long', year: 'numeric' }))}.</small></form>`);
envios.meta = (d) => {
  if (!d.titulo.trim() || estado.metas.length >= MAXIMO || !permitido('metas', estado.metas.length)) return;
  cerrarHoja();
  const inicio = claveFecha();
  cambiar(() => { estado.metas.push({ id: nuevoId(), titulo: d.titulo.trim(), inicio, fin: sumarDias(inicio, 89), hitos: lineas(d.hitos).map((texto) => ({ id: nuevoId(), texto, hecho: false })) }); }, { mensaje: 'Meta creada' });
};
const meta = (id) => estado.metas.find((m) => m.id === id);
envios.hito = (d) => { const [texto] = lineas(d.texto); if (texto) cambiar(() => { meta(d.meta).hitos.push({ id: nuevoId(), texto, hecho: false }); }, { limpio: true }); };
acciones.hito = (el) => {
  const m = meta(el.dataset.meta);
  const h = m.hitos.find((x) => x.id === el.dataset.valor);
  cambiar(() => { h.hecho = !h.hecho; }, { mensaje: !h.hecho && m.hitos.every((x) => x === h || x.hecho) ? '🏆 ¡Meta lograda!' : '' });
};
acciones['quitar-hito'] = (el) => cambiar(() => { const m = meta(el.dataset.meta); m.hitos = m.hitos.filter((h) => h.id !== el.dataset.valor); });
acciones['quitar-meta'] = (el) => abrirHoja('¿Quitar esta meta?', `<p>Se borrarán "${esc(meta(el.dataset.valor).titulo)}" y sus pasos.</p><button class="boton peligro" data-accion="confirmar-meta" data-valor="${esc(el.dataset.valor)}">Quitar meta</button>`);
acciones['confirmar-meta'] = (el) => { cerrarHoja(); cambiar(() => { estado.metas = estado.metas.filter((m) => m.id !== el.dataset.valor); }, { mensaje: 'Meta quitada' }); };

// ---------- Fotos de avance ----------
let avances = null;
const recargar = () => fotosDe('avance').then((l) => { avances = l; pintar(); }).catch(() => { avances = []; });
export function tarjetaAvances() {
  if (!avances) recargar();
  const l = avances ?? [];
  return `<section class="tarjeta" id="avances"><h2>📸 Fotos de avance</h2>
    ${l.length ? `<div class="fotos">${l.map((f) => `<button data-accion="ver-foto" data-valor="${esc(f.id)}"><img data-foto="${esc(f.id)}" alt="Foto de avance"><small>${esc(fechaCorta(f.fecha, { day: 'numeric', month: 'short', year: '2-digit' }))}</small></button>`).join('')}</div>` : '<p>Una foto cada 2 o 4 semanas, con la misma luz y postura, muestra lo que la báscula no.</p>'}
    <button class="boton" data-accion="foto-avance">Agregar foto</button><small>Privadas: solo en este dispositivo.</small></section>`;
}
acciones['foto-avance'] = () => pedirFoto('Foto de avance', async (b) => { await guardarFoto(b, 'avance'); await recargar(); toast('Foto guardada'); });
acciones['ver-foto'] = async (el) => {
  const f = await leerFoto(el.dataset.valor);
  if (f) abrirHoja(fechaCorta(f.fecha, { day: 'numeric', month: 'long', year: 'numeric' }), `<img class="camara" data-foto="${esc(f.id)}" alt="Foto guardada"><div class="grupo"><button class="boton crece" data-accion="descargar-foto" data-valor="${esc(f.id)}">Descargar</button>${f.tipo === 'avance' ? `<button class="boton peligro" data-accion="borrar-foto" data-valor="${esc(f.id)}">Borrar foto</button>` : ''}</div>`);
};
acciones['descargar-foto'] = async (el) => {
  const f = await leerFoto(el.dataset.valor);
  const lugar = await entregarArchivo(`kyzen-${f.tipo}-${f.fecha}-${f.id.slice(-4)}.jpg`, f.blob);
  toast(lugar ? `Foto guardada en ${lugar}` : 'Foto descargada');
};
acciones['borrar-foto'] = (el) => abrirHoja('¿Borrar esta foto?', `<p>No se puede recuperar. Descárgala antes si quieres conservarla.</p><button class="boton peligro" data-accion="confirmar-foto" data-valor="${esc(el.dataset.valor)}">Borrar para siempre</button>`);
acciones['confirmar-foto'] = async (el) => { cerrarHoja(); await borrarFoto(el.dataset.valor); await recargar(); toast('Foto borrada'); };
