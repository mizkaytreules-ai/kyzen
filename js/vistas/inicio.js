import { estado, dia, darXP } from '../almacen.js';
import { claveFecha } from '../logica/fechas.js';
import { calcularRacha } from '../logica/racha.js';
import { recomendaciones } from '../logica/mizaAI.js';
import { vistas, acciones, envios, PILARES, nivelActual, rango, cambiar, marcarHabito } from '../nucleo.js';
import { $, $$, esc, num, logo, barra, abrirHoja, cerrarHoja, fechaCorta } from '../ui.js';
import { tarjetaRadar } from './progreso.js';
import { abrirPestana } from './fitness.js';
import { tarjetaRecordatorios, campana } from '../avisos.js';

const ANIMOS = [[1, '😔', 'Difícil'], [2, '😴', 'Cansado'], [3, '😐', 'Normal'], [4, '🙂', 'Bien'], [5, '😄', 'Genial']];

export const listaConsejos = () => `<ul class="lista">${recomendaciones(estado, claveFecha()).map((r) => `<li class="fila"><span aria-hidden="true" style="font-size:1.4rem">${esc(r.icono)}</span><div class="crece"><h3>${esc(r.titulo)}</h3><small>${esc(r.texto)}</small></div><button class="redondo" data-accion="consejo" data-valor="${esc(r.destino)}" data-nutricion="${/agua|proteína/.test(r.titulo)}" aria-label="Ir: ${esc(r.titulo)}">›</button></li>`).join('')}</ul>`;

vistas.inicio = {
  titulo: 'Inicio',
  render() {
    const hoy = claveFecha();
    const d = dia(hoy);
    const n = nivelActual();
    const racha = calcularRacha(estado.dias, hoy);
    const xpHoy = Object.values(d.xp).reduce((a, b) => a + b, 0);
    const hechos = estado.habitos.filter((h) => d.habitos[h.id] === 'hecho').length;
    return `
    <header class="todo fila"><div><small>${esc(fechaCorta(hoy, { weekday: 'long', day: 'numeric', month: 'long' }))}</small>
      <h1>Hola, ${esc(estado.perfil.nombre)} — Un día a la vez</h1></div><div class="fila fija">${campana()}${logo(rango(), 54)}</div></header>
    ${tarjetaRecordatorios()}
    <section class="tarjeta">
      <div class="fila"><div><small>Nivel</small><div class="numero grande">${n.nivel}</div></div>
        <div style="text-align:right"><small>Racha</small><div class="numero grande">🔥 ${racha.actual} <small>${racha.actual === 1 ? 'día' : 'días'}</small></div></div></div>
      ${barra(n.pct, 'Progreso al siguiente nivel')}
      <div class="fila"><small>${n.nivel >= 100 ? 'Nivel máximo alcanzado' : `${num(n.xpEnNivel)} / ${num(n.xpNivel)} XP para el nivel ${n.nivel + 1}`}</small><small class="acento"><b>+${num(xpHoy)} XP hoy</b></small></div>
      <button class="boton principal ancho" data-accion="abrir-checkin">${d.checkin ? '✓ Día registrado · Editar' : '+ Registrar día'}</button>
      ${d.descarga ? '<p class="aviso">🌿 Hoy es día de descarga. Tu racha está protegida: descansa.</p>' : ''}
    </section>
    <section class="tarjeta">
      <div class="fila"><h2>Hábitos de hoy</h2><span class="numero">${hechos}/${estado.habitos.length}</span></div>
      <ul class="lista">${estado.habitos.map((h) => `<li><button class="check" data-accion="habito-hoy" data-valor="${esc(h.id)}" aria-pressed="${d.habitos[h.id] === 'hecho'}"><span class="crece">${esc(h.icono)} ${esc(h.nombre)}</span><small>+${h.xp} XP</small></button></li>`).join('') || '<li><p>Agrega tu primer hábito en la pestaña Hábitos.</p></li>'}</ul>
    </section>
    ${tarjetaRadar()}
    <section class="tarjeta"><h2>Miza AI sugiere</h2>${listaConsejos()}</section>`;
  },
};

acciones.consejo = (el) => {
  if (el.dataset.valor === 'fitness') abrirPestana(el.dataset.nutricion === 'true' ? 'nutricion' : 'entrenar');
  acciones.ir(el);
};
acciones['habito-hoy'] = (el) => {
  const hoy = claveFecha();
  const id = el.dataset.valor;
  cambiar(() => marcarHabito(id, dia(hoy).habitos[id] === 'hecho' ? null : 'hecho', hoy));
};

let animo = 3;
acciones['abrir-checkin'] = () => {
  const c = dia().checkin;
  animo = c?.animo ?? 3;
  abrirHoja('¿Cómo estuvo tu día?', `<form data-enviar="checkin">
    <div class="animos">${ANIMOS.map(([v, e, t]) => `<button type="button" data-accion="animo" data-valor="${v}" aria-label="${t}" aria-pressed="${v === animo}">${e}</button>`).join('')}</div>
    ${PILARES.map(([id, t, sub]) => { const v = c?.pilares?.[id] ?? 5; return `<label><span class="fila"><span><strong>${t}</strong> · ${sub}</span><output class="numero">${v}</output></span><input type="range" name="${id}" min="0" max="10" value="${v}" oninput=""></label>`; }).join('').replaceAll(' oninput=""', '')}
    <label>Reflexión personal<textarea name="reflexion" maxlength="5000" placeholder="¿Qué te enseñó hoy? ¿Por qué das gracias?">${esc(c?.reflexion)}</textarea></label>
    <button class="boton principal">Guardar mi día${c ? '' : ' · +50 XP'}</button></form>`);
  $$('#hoja input[type="range"]').forEach((r) => r.addEventListener('input', () => { $('output', r.parentElement).textContent = r.value; }));
};
acciones.animo = (el) => {
  animo = Number(el.dataset.valor);
  $$('#hoja .animos button').forEach((b) => b.setAttribute('aria-pressed', b === el));
};
envios.checkin = (datos) => {
  cerrarHoja();
  cambiar(() => {
    dia().checkin = { animo, pilares: Object.fromEntries(PILARES.map(([id]) => [id, Number(datos[id])])), reflexion: datos.reflexion.trim() };
    return darXP('checkin', 50);
  }, { mensaje: 'Día registrado' });
};
