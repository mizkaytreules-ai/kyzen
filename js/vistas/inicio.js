import { estado, dia, darXP, xpDe } from '../almacen.js';
import { claveFecha } from '../logica/fechas.js';
import { calcularRacha } from '../logica/racha.js';
import { recomendaciones } from '../logica/consejos.js';
import { MODOS, habitoDelDia, BONO_GUERRA } from '../logica/energia.js';
import { vistas, acciones, envios, PILARES, nivelActual, emblema, insigniaPro, cambiar, marcarHabito, revisarBono } from '../nucleo.js';
import { $, $$, esc, num, barra, abrirHoja, cerrarHoja, fechaCorta } from '../ui.js';
import { tarjetaRadar } from './progreso.js';
import { botonPro } from './pro.js';
import { rapidaCorta } from './rapidas.js';
import { tarjetaReto } from './reto.js';
import { accesoApuntes } from './apuntes.js';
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
      <h1>Hola, ${esc(estado.perfil.nombre)} — Un día a la vez</h1></div><div class="fila fija">${insigniaPro()}${campana()}${emblema(54)}</div></header>
    ${tarjetaEnergia(d, racha.actual)}
    ${tarjetaRecordatorios()}
    <section class="tarjeta">
      <div class="fila"><div><small>Nivel</small><div class="numero grande">${n.nivel}</div></div>
        <div style="text-align:right"><small>Racha</small><div class="numero grande">🔥 ${racha.actual} <small>${racha.actual === 1 ? 'día' : 'días'}</small></div></div></div>
      ${barra(n.pct, 'Progreso al siguiente nivel')}
      <div class="fila"><small>${n.nivel >= 100 ? 'Nivel máximo alcanzado' : `${num(n.xpEnNivel)} / ${num(n.xpNivel)} XP para el nivel ${n.nivel + 1}`}</small><small class="acento"><b>+${num(xpHoy)} XP hoy</b></small></div>
      <button class="boton principal ancho" data-accion="abrir-checkin">${d.checkin ? '✓ Día registrado · Editar' : '+ Registrar día'}</button>
      ${botonPro()}
      ${d.descarga ? '<p class="aviso">🌿 Hoy es día de descarga. Tu racha está protegida: descansa.</p>' : ''}
    </section>
    <section class="tarjeta">
      <div class="fila"><h2>Hábitos de hoy</h2><span class="numero">${hechos}/${estado.habitos.length}</span></div>
      <ul class="lista">${estado.habitos.map((h) => { const v = habitoDelDia(h, d.energia); return `<li><button class="check" data-accion="habito-hoy" data-valor="${esc(h.id)}" aria-pressed="${d.habitos[h.id] === 'hecho'}"><span class="crece">${esc(h.icono)} ${esc(v.nombre)}</span><small>+${d.xp[`h:${h.id}`] ?? xpDe(v.xp)} XP</small></button></li>`; }).join('') || '<li><p>Agrega tu primer hábito en la pestaña Hábitos.</p></li>'}</ul>
    </section>
    ${tarjetaReto()}
    ${accesoApuntes()}
    ${tarjetaRadar()}
    <section class="tarjeta"><h2>Tu siguiente paso</h2>${listaConsejos()}</section>`;
  },
};

function tarjetaEnergia(d, racha) {
  const modo = d.energia ?? 'normal';
  const activo = Object.values(d.xp).some((x) => x > 0);
  const detalle = {
    supervivencia: activo ? 'Listo: tu racha de hoy ya está a salvo. Lo demás es extra.' : `Con un solo hábito de 5 minutos ${racha ? `mantienes tu racha de ${racha} ${racha === 1 ? 'día' : 'días'}` : 'empiezas tu racha'}.`,
    guerra: d.xp.guerra ? `¡Día completo! Ganaste el bono de ${d.xp.guerra} XP.` : `Completa todos tus hábitos y gana ${xpDe(BONO_GUERRA)} XP extra.`,
    normal: 'Tus hábitos de siempre.',
  }[modo];
  return `<section class="tarjeta todo energia"><div class="fila"><h2>¿Cómo está tu energía hoy?</h2></div>
    <div class="segmentos" role="group" aria-label="Energía de hoy">${MODOS.map(([id, icono, nombre]) => `<button data-accion="energia" data-valor="${id}" aria-pressed="${id === modo}"><span aria-hidden="true">${icono}</span> ${esc(nombre)}</button>`).join('')}</div>
    <div class="fila"><small>${detalle}</small>${modo === 'supervivencia' ? `<button class="boton" data-accion="rapida" data-valor="${rapidaCorta().id}">Moverme ${rapidaCorta().minutos} min</button>` : ''}</div></section>`;
}
acciones.energia = (el) => cambiar(() => { dia().energia = el.dataset.valor; return revisarBono(claveFecha()); });

acciones.consejo = (el) => {
  if (el.dataset.valor === 'fitness') abrirPestana(el.dataset.nutricion === 'true' ? 'comida' : 'bitacora');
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
    <button class="boton principal">Guardar mi día${c ? '' : ` · +${xpDe(50)} XP`}</button></form>`);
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
