// Modo Enfoque / Batalla: sesión de concentración que sobrevive a recargas.
import { estado, dia, darXP, xpDe, guardar, sesion } from '../almacen.js';
import { acciones, cambiar, pintar, iniciarReloj, detenerReloj } from '../nucleo.js';
import { esc, segmentos, toast } from '../ui.js';
import { sonarAmbiente, callarAmbiente } from '../ambiente.js';
import { notificar } from '../permisos.js';
import { esNativa } from '../nativo.js';

const XP_SESION = 25;
const TOPE = 4; // sesiones con XP al día: concentrarse más también necesita descanso
const TIPOS = [['estudio', '🎓 Estudio'], ['proyecto', '🚀 Proyecto']];
const AMBIENTES = [['lluvia', '🌧️ Lluvia'], ['blanco', '🌫️ Ruido blanco'], ['silencio', '🔇 Silencio']];
let minutos = 25;
let tipo = 'estudio';
let activa = null; // { fin, minutos, tipo }

const clave = () => `kyzen-enfoque:${sesion().id}`;
const recordar = () => { try { if (activa) localStorage.setItem(clave(), JSON.stringify(activa)); else localStorage.removeItem(clave()); } catch { /* no es crítico */ } };
const conXP = () => Object.keys(dia().xp).filter((k) => k.startsWith('enfoque:')).length;

export const enfoqueActivo = () => activa;

export function tarjetaEnfoque() {
  const hechos = conXP();
  return `<section class="tarjeta batalla ${activa ? 'activa' : ''}" id="enfoque"><div class="fila"><h2>⚔️ Modo Enfoque / Batalla</h2><span class="chip">Hoy: ${dia().enfoque} min</span></div>
    ${activa ? `<p><strong>En batalla: ${esc(TIPOS.find(([t]) => t === activa.tipo)[1])}, ${activa.minutos} min.</strong> Deja el teléfono boca arriba y vuelve a lo tuyo.</p>` : `${segmentos('batalla-tipo', TIPOS, tipo)}${segmentos('batalla-minutos', [[25, '25 min'], [45, '45 min'], [60, '60 min']], minutos)}`}
    ${segmentos('batalla-ambiente', AMBIENTES, estado.ajustes.ambiente)}
    ${activa ? '<button class="boton" data-accion="rendirse">Terminar antes (sin XP)</button>' : `<button class="boton principal" data-accion="batallar">Empezar${hechos < TOPE ? ` · +${xpDe(XP_SESION)} XP al completar` : ''}</button>`}
    <small>${hechos >= TOPE ? 'Ya ganaste el XP de enfoque de hoy. Puedes seguir, pero descansa.' : 'El sonido se genera en tu dispositivo, sin internet.'}</small></section>`;
}
acciones['batalla-tipo'] = (el) => { tipo = el.dataset.valor; pintar(); };
acciones['batalla-minutos'] = (el) => { minutos = Number(el.dataset.valor); pintar(); };
acciones['batalla-ambiente'] = (el) => { estado.ajustes.ambiente = el.dataset.valor; guardar(); if (activa) sonarAmbiente(el.dataset.valor); pintar(); };

function correr() {
  const s = Math.max(1, Math.ceil((activa.fin - Date.now()) / 1000));
  iniciarReloj(s, `Enfoque · ${TIPOS.find(([t]) => t === activa.tipo)[1]}`, terminar, { exclusivo: true, alCerrar: abandonar });
}
acciones.batallar = () => {
  activa = { fin: Date.now() + minutos * 60000, minutos, tipo };
  correr();
  recordar();
  sonarAmbiente(estado.ajustes.ambiente);
  pintar();
};
function abandonar() { if (!activa) return; activa = null; recordar(); callarAmbiente(); pintar(); }
acciones.rendirse = () => { detenerReloj(); toast('Sesión terminada. Mañana hay revancha.'); };
function terminar() {
  const { minutos: m } = activa;
  activa = null;
  recordar();
  callarAmbiente();
  cambiar(() => {
    dia().enfoque = Math.min(1440, dia().enfoque + m);
    const n = conXP();
    return n < TOPE ? darXP(`enfoque:${n + 1}`, XP_SESION) : 0;
  }, { mensaje: 'Batalla ganada' });
  if (!esNativa) notificar({ titulo: '⚔️ Batalla ganada', texto: `Completaste ${m} minutos de enfoque. Levántate y descansa 5.`, clave: 'enfoque', ruta: 'habitos' });
}
/** Al abrir la app: continúa la sesión en curso o acredita la que terminó mientras estaba cerrada. */
export function reanudarEnfoque() {
  if (!sesion() || !estado.bienvenida.completada) return;
  try {
    const g = JSON.parse(localStorage.getItem(clave()));
    if (!g || !(g.fin > 0) || ![25, 45, 60].includes(g.minutos) || !TIPOS.some(([t]) => t === g.tipo)) return;
    activa = { fin: g.fin, minutos: g.minutos, tipo: g.tipo };
  } catch { return; }
  const pasado = Date.now() - activa.fin;
  if (pasado > 12 * 3600000) { activa = null; recordar(); } else if (pasado >= 0) terminar(); else { correr(); pintar(); }
}
