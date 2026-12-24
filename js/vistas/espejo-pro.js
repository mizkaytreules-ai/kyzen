// Espejo avanzado (KYZEN PRO): tendencia de 8 semanas, comparación de 30 días y constancia por hábito.
import { estado, esPro } from '../almacen.js';
import { claveFecha } from '../logica/fechas.js';
import { semanas, periodos, constancia } from '../logica/analitica.js';
import { acciones, pintar } from '../nucleo.js';
import { esc, num, barra, segmentos, fechaCorta } from '../ui.js';

const MEDIDAS = {
  xp: ['XP', (v) => `${num(v)} XP`], entrenos: ['Entrenos', (v) => `${v} ${v === 1 ? 'día' : 'días'}`], volumen: ['Volumen', (v) => `${num(v)} kg`],
  habitos: ['Hábitos', (v) => `${v} %`, 100], animo: ['Ánimo', (v) => `${num(v, 1)} de 5`, 5], sueno: ['Sueño', (v) => `${num(v, 1)} h`],
};
let medida = 'xp';
let semana = null;

export function tarjetaEspejoPro() {
  if (!esPro()) return `<section class="tarjeta" id="espejo-pro"><div class="fila"><h2>Espejo avanzado</h2><span class="insignia-pro">PRO</span></div><p>Tendencia de 8 semanas, comparación contra tu mes anterior y constancia de cada hábito.</p><button class="boton pro" data-accion="ir" data-valor="pro">Ver KYZEN PRO</button></section>`;
  const hoy = claveFecha();
  const l = semanas(estado, hoy);
  const [, texto, tope] = MEDIDAS[medida];
  const max = tope ?? Math.max(1, ...l.map((s) => s[medida] ?? 0));
  const s = l.find((x) => x.hasta === semana) ?? l.at(-1);
  const valor = (v) => (v === null ? 'Sin datos' : texto(v));
  const p = periodos(estado, hoy);
  const dato = (x, v) => (v === null ? '—' : `${num(v, 1)}${x.unidad === 'días' ? '' : x.unidad === '/5' ? '' : ` ${x.unidad}`}`);
  const h = constancia(estado, hoy);
  return `<section class="tarjeta" id="espejo-pro"><div class="fila"><h2>Espejo avanzado</h2><span class="insignia-pro">PRO</span></div>
    <h3>Tus últimas 8 semanas</h3>${segmentos('medida-pro', Object.entries(MEDIDAS).map(([id, [t]]) => [id, t]), medida)}
    <div class="fila" aria-live="polite"><small>${esc(fechaCorta(s.desde))} al ${esc(fechaCorta(s.hasta))}</small><span class="numero acento">${valor(s[medida])}</span></div>
    <div class="columnas">${l.map((x) => `<button data-accion="semana-pro" data-valor="${x.hasta}" aria-pressed="${x === s}" aria-label="Semana al ${esc(fechaCorta(x.hasta))}: ${valor(x[medida])}"><i style="height:${((x[medida] ?? 0) / max) * 80}%"></i>${esc(fechaCorta(x.hasta, { day: 'numeric', month: 'numeric' }))}</button>`).join('')}</div>
    <h3>30 días contra los 30 anteriores</h3>
    <table class="comparar"><thead><tr><th>Medida</th><th>Antes</th><th>Ahora</th></tr></thead><tbody>${p.map((x) => `<tr><td>${esc(x.nombre)}</td><td>${dato(x, x.anterior)}</td><td><strong>${dato(x, x.actual)}</strong>${x.cambio ? `<br><small>${x.cambio > 0 ? '▲ +' : '▼ −'}${num(Math.abs(x.cambio), 1)}</small>` : ''}</td></tr>`).join('')}</tbody></table>
    <h3>Constancia de cada hábito</h3>
    ${h.length ? h.map((x) => `<div><div class="fila"><small>${esc(x.icono)} ${esc(x.nombre)}</small><small class="numero">${x.pct === null ? 'Sin datos' : `${x.pct} % · ${x.hechos} de ${x.posibles}`}</small></div>${barra(x.pct ?? 0, x.nombre)}</div>`).join('') : '<p>Agrega un hábito para medirlo.</p>'}
    <small>Sale solo de lo que registras. Un guion significa que no hay datos de ese periodo.</small></section>`;
}
acciones['medida-pro'] = (el) => { medida = el.dataset.valor; pintar(); };
acciones['semana-pro'] = (el) => { semana = el.dataset.valor; pintar(); };
