// Núcleo: pintado de vistas, navegación, XP y temporizador.
import { estado, cuentas, guardar, darXP, quitarXP, dia, sesion, esPro } from './almacen.js';
import { claveFecha } from './logica/fechas.js';
import { rangosDe } from './logica/rangos.js';
import { escudosPorAplicar } from './logica/pro.js';
import { logo } from './logo.js';
import { nivelDesdeXP, temaDeNivel, xpTotal, xpAcumulado } from './logica/niveles.js';
import { habitoDelDia, BONO_GUERRA } from './logica/energia.js';
import { FUNCIONES, desbloqueada, temaDisponible, nuevasEntre } from './logica/desbloqueos.js';
import { pintarBarras } from './nativo.js';
import { $, $$, icono, toast, abrirHoja, prepararAudio, alertaSonora, esc } from './ui.js';

export const vistas = {};   // ruta → { titulo, render }
export const acciones = {}; // data-accion → función(elemento)
export const envios = {};   // data-enviar → función(datos, formulario)
export const cambios = {};  // data-cambio → función(elemento)

export const PILARES = [
  ['espiritual', 'Espiritual', 'Jesús primero'], ['mental', 'Mental', 'Calma y enfoque'], ['salud', 'Salud', 'Cuerpo y descanso'],
  ['estudio', 'Estudio', 'Aprender algo hoy'], ['finanzas', 'Finanzas', 'Orden y proyectos'], ['musica', 'Música', 'Batería y práctica'],
];

const PRIVADAS = ['acceso', 'bienvenida']; // solo se muestran cuando toca, nunca por la dirección
export const rutaActual = () => {
  if (!sesion()) return 'acceso';
  if (!estado.bienvenida.completada) return 'bienvenida';
  const r = location.hash.slice(1);
  return vistas[r] && !PRIVADAS.includes(r) ? r : 'inicio';
};
export const ir = (ruta) => { if (rutaActual() === ruta) pintar(); else location.hash = ruta; };
export const nivelActual = () => nivelDesdeXP(xpTotal(estado));
/** KYZEN PRO y el Modo Creador abren todo lo que se desbloquea por nivel. */
const todoAbierto = () => estado.ajustes.creador || esPro();
export const temaAbierto = (id) => temaDisponible(id, nivelActual().nivel, todoAbierto());
export const temaActivo = () => { const t = estado.ajustes.tema; return t && temaAbierto(t) ? t : temaDeNivel(nivelActual().nivel).id; };

// ---------- Funciones que se abren por nivel ----------
export const abierta = (id) => desbloqueada(id, nivelActual().nivel, todoAbierto());
export const candado = (id) => {
  const f = FUNCIONES.find((x) => x.id === id);
  return `<div class="candado"><span aria-hidden="true">🔒</span><div><strong>${esc(f.nombre)}</strong><br><small>Se abre en el nivel ${f.nivel}. Te faltan ${Math.max(0, xpAcumulado(f.nivel) - xpTotal(estado)).toLocaleString('es-MX')} XP, o ábrela ya con KYZEN PRO.</small></div></div>`;
};
/** Envuelve una acción: si la función sigue bloqueada, explica cómo abrirla. */
export const protegida = (id, accion) => (el) => {
  if (abierta(id)) return accion(el);
  return abrirHoja('Función bloqueada', `${candado(id)}<p>Completa hábitos, registra tu día y entrena para subir de nivel.</p>`);
};

// ---------- Rangos de fuerza y emblema ----------
/** En Gratis se rankean los ejercicios elegidos; en PRO, todos. */
export const misRangos = () => rangosDe(estado, esPro() ? null : estado.fuerza.elegidos);
/** Acabado del emblema para cada tema. */
export const ACABADO = { inicio: 'hierro', disciplina: 'platino', profesional: 'plata', crecimiento: 'esmeralda', imparable: 'oro', elite: 'elite' };
/** El emblema toma el acabado del tema elegido a mano; en automático, el del Rango Global. */
export const acabado = () => (estado.ajustes.tema && temaAbierto(estado.ajustes.tema) ? ACABADO[estado.ajustes.tema] : misRangos().global?.rango.id ?? 'hierro');
export const emblema = (tam) => logo(sesion() ? acabado() : 'hierro', tam);
export const insigniaPro = () => (esPro() ? '<span class="insignia-pro">PRO</span>' : '');
export const cabecera = (titulo, detalle = '') => `<header class="todo fila"><div><h1>${esc(titulo)}</h1>${detalle ? `<p>${esc(detalle)}</p>` : ''}</div><div class="fila fija">${insigniaPro()}${emblema(46)}</div></header>`;

export function aplicarTema() {
  const raiz = document.documentElement;
  raiz.dataset.tema = temaActivo();
  const fondo = getComputedStyle(raiz).getPropertyValue('--fondo').trim();
  $('meta[name="theme-color"]').content = fondo;
  pintarBarras(fondo);
}

const ancha = matchMedia('(min-width: 760px)');
ancha.addEventListener('change', () => pintar());
/** En pantallas anchas reparte las tarjetas en dos columnas independientes para no dejar huecos. */
function repartir(v) {
  const tarjetas = $$(':scope > section:not(.todo)', v);
  if (!ancha.matches || tarjetas.length < 2) return;
  const columnas = [0, 1].map(() => Object.assign(document.createElement('div'), { className: 'columna' }));
  tarjetas.forEach((t, i) => columnas[i % 2].append(t));
  v.append(...columnas);
}

/** Escudos de racha (PRO): cubren solos los días perdidos. Se revisa una vez por cuenta y día. */
let escudosRevisados = '';
function protegerRacha() {
  const hoy = claveFecha();
  const clave = `${sesion()?.id}|${hoy}|${cuentas.pro?.desde}`;
  if (!sesion() || !esPro() || clave === escudosRevisados) return;
  escudosRevisados = clave;
  const fechas = escudosPorAplicar(estado.dias, hoy, cuentas.pro.desde);
  if (!fechas.length) return;
  for (const f of fechas) dia(f).escudo = true;
  guardar();
  setTimeout(() => toast(`🛡️ ${fechas.length === 1 ? 'Un escudo protegió' : 'Dos escudos protegieron'} tu racha`), 800);
}

let ultimaRuta;
/** Repinta la vista. Conserva lo escrito en campos con id, los detalles abiertos y el foco, salvo con `limpio`. */
export function pintar({ limpio = false } = {}) {
  const ruta = rutaActual();
  const misma = ruta === ultimaRuta && !limpio;
  const v = $('#vista');
  const campos = misma ? $$('input[id], select[id], textarea[id]', v).filter((c) => c.type !== 'file' && (c.type === 'checkbox' ? c.checked !== c.defaultChecked : c.dataset.tocado)).map((c) => [c.id, c.value]) : [];
  const abiertos = misma ? $$('details[id][open]', v).map((d) => d.id) : [];
  const a = document.activeElement;
  const foco = misma && v.contains(a) ? (a.id ? `#${CSS.escape(a.id)}` : a.dataset.accion && `[data-accion="${a.dataset.accion}"]${a.dataset.valor ? `[data-valor="${CSS.escape(a.dataset.valor)}"]` : ''}${a.dataset.fecha ? `[data-fecha="${a.dataset.fecha}"]` : ''}`) : null;
  protegerRacha();
  aplicarTema();
  v.innerHTML = vistas[ruta].render();
  repartir(v);
  for (const [id, valor] of campos) { const c = document.getElementById(id); if (c) { c.value = valor; c.dataset.tocado = '1'; } }
  for (const id of abiertos) { const d = document.getElementById(id); if (d) d.open = true; }
  if (foco) $(foco, v)?.focus({ preventScroll: true });
  const privada = PRIVADAS.includes(ruta);
  $('#nav').hidden = privada;
  v.classList.toggle('privada', privada);
  $('#nav').innerHTML = [['inicio', 'Inicio'], ['progreso', 'Progreso'], ['fitness', 'Entreno'], ['habitos', 'Hábitos'], ['perfil', 'Perfil']]
    .map(([id, t]) => `<button data-accion="ir" data-valor="${id}"${id === ruta ? ' aria-current="page"' : ''}${id === 'fitness' ? ' aria-label="Entreno y comida"' : ''}>${icono(id)}${t}</button>`).join('');
  document.title = `${vistas[ruta].titulo} · KYZEN`;
  if (ultimaRuta && ruta !== ultimaRuta) { scrollTo(0, 0); v.focus({ preventScroll: true }); }
  ultimaRuta = ruta;
}

/** Aplica un cambio al estado, guarda, repinta y celebra si hubo XP o subida de nivel. */
export function cambiar(accion, { mensaje = '', limpio = false } = {}) {
  const antes = nivelActual().nivel;
  const ganado = accion() || 0;
  guardar();
  pintar({ limpio });
  const ahora = nivelActual().nivel;
  if (ahora > antes) {
    const tema = temaDeNivel(ahora);
    const premios = nuevasEntre(antes, ahora).map((f) => f.nombre);
    if (tema.id !== temaDeNivel(antes).id) premios.push(`Tema ${tema.nombre}`);
    if (premios.length) abrirHoja(`¡Nivel ${ahora}!`, `<div style="text-align:center">${logo(ACABADO[tema.id], 110)}</div><p>Desbloqueaste:</p><ul class="tecnica">${premios.map((x) => `<li><strong>${esc(x)}</strong></li>`).join('')}</ul><button class="boton principal" data-accion="cerrar-hoja">Seguir</button>`);
    toast(`¡Subiste al nivel ${ahora}!`);
  } else if (ganado || mensaje) toast([mensaje, ganado ? `+${ganado} XP` : ''].filter(Boolean).join(' · '));
}

export function marcarHabito(id, valor, fecha) {
  const h = estado.habitos.find((x) => x.id === id);
  if (!h) return 0;
  const d = dia(fecha);
  if (valor) d.habitos[id] = valor; else delete d.habitos[id];
  if (valor !== 'hecho') quitarXP(`h:${id}`, fecha);
  const ganado = valor === 'hecho' ? darXP(`h:${id}`, habitoDelDia(h, d.energia).xp, fecha) : 0;
  return ganado + revisarBono(fecha);
}
/** Modo Guerra: bono por completar todos los hábitos del día. Se retira si deja de cumplirse. */
export function revisarBono(fecha) {
  const d = dia(fecha);
  if (d.energia === 'guerra' && estado.habitos.length && estado.habitos.every((h) => d.habitos[h.id] === 'hecho')) return darXP('guerra', BONO_GUERRA, fecha);
  quitarXP('guerra', fecha);
  return 0;
}

// ---------- Temporizador único (descanso, bloque de trabajo o pausa activa) ----------
let reloj = null;
let bloqueo = null;
const mmss = (s) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;

/** Un reloj `exclusivo` (Modo Enfoque) no se reemplaza por otro; `alCerrar` corre si se cierra antes de terminar. */
export function iniciarReloj(segundos, etiqueta, alTerminar, { exclusivo = false, alCerrar } = {}) {
  if (reloj?.exclusivo && !reloj.terminado) { toast('Estás en Modo Enfoque. Termínalo antes de usar otro cronómetro.', 'error'); return; }
  prepararAudio();
  detenerReloj();
  reloj = { fin: Date.now() + segundos * 1000, etiqueta, alTerminar, exclusivo, alCerrar, ciclo: setInterval(latir, 250) };
  // Evita que la pantalla se apague: con el celular bloqueado el navegador no puede sonar.
  const mio = reloj;
  navigator.wakeLock?.request('screen').then((b) => { if (reloj === mio) bloqueo = b; else b.release(); }).catch(() => {});
  const c = $('#descanso');
  c.className = '';
  c.hidden = false;
  c.innerHTML = `<div class="crece"><small>${esc(etiqueta)}</small><div class="numero" role="timer"></div></div>${exclusivo ? '' : '<button class="redondo" data-accion="reloj-mas" aria-label="Agregar 15 segundos">+15</button>'}<button class="redondo" data-accion="reloj-parar" aria-label="Cerrar temporizador">✕</button>`;
  latir();
}
function latir() {
  if (!reloj) return;
  const falta = Math.max(0, Math.ceil((reloj.fin - Date.now()) / 1000));
  $('#descanso .numero').textContent = falta ? mmss(falta) : '¡Tiempo!';
  if (falta || reloj.terminado) return;
  reloj.terminado = true;
  clearInterval(reloj.ciclo);
  bloqueo?.release().catch(() => {});
  bloqueo = null;
  $('#descanso').classList.add('fin');
  alertaSonora(estado.ajustes.sonidoAviso);
  reloj.alTerminar?.();
}
export function detenerReloj() {
  if (!reloj) return;
  clearInterval(reloj.ciclo);
  bloqueo?.release().catch(() => {});
  bloqueo = null;
  const { terminado, alCerrar } = reloj;
  reloj = null;
  $('#descanso').hidden = true;
  if (!terminado) alCerrar?.();
}
acciones['reloj-mas'] = () => {
  if (!reloj) return;
  if (reloj.terminado) { iniciarReloj(15, reloj.etiqueta); return; }
  reloj.fin += 15000;
  latir();
};
acciones['reloj-parar'] = detenerReloj;
