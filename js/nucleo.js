// Núcleo: pintado de vistas, navegación, XP y temporizador.
import { estado, guardar, darXP, quitarXP, dia } from './almacen.js';
import { nivelDesdeXP, temaDeNivel, xpTotal, TEMAS } from './logica/niveles.js';
import { $, $$, icono, logo, toast, abrirHoja, prepararAudio, alertaSonora, esc } from './ui.js';

export const vistas = {};   // ruta → { titulo, render }
export const acciones = {}; // data-accion → función(elemento)
export const envios = {};   // data-enviar → función(datos, formulario)
export const cambios = {};  // data-cambio → función(elemento)

export const PILARES = [
  ['espiritual', 'Espiritual', 'Jesús primero'], ['mental', 'Mental', 'Calma y enfoque'], ['salud', 'Salud', 'Cuerpo y descanso'],
  ['estudio', 'Estudio', 'Aprender algo hoy'], ['finanzas', 'Finanzas', 'Orden y proyectos'], ['musica', 'Música', 'Batería y práctica'],
];

export const rutaActual = () => { const r = location.hash.slice(1); return vistas[r] ? r : 'inicio'; };
export const ir = (ruta) => { if (rutaActual() === ruta) pintar(); else location.hash = ruta; };
export const nivelActual = () => nivelDesdeXP(xpTotal(estado));
export const temaActivo = () => estado.ajustes.tema ?? temaDeNivel(nivelActual().nivel).id;
export const rango = () => Math.max(0, TEMAS.findIndex((t) => t.id === temaActivo()));
export const cabecera = (titulo, detalle = '') => `<header class="todo fila"><div><h1>${esc(titulo)}</h1>${detalle ? `<p>${esc(detalle)}</p>` : ''}</div>${logo(rango(), 46)}</header>`;

export function aplicarTema() {
  const raiz = document.documentElement;
  raiz.dataset.tema = temaActivo();
  $('meta[name="theme-color"]').content = getComputedStyle(raiz).getPropertyValue('--fondo').trim();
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
  aplicarTema();
  v.innerHTML = vistas[ruta].render();
  repartir(v);
  for (const [id, valor] of campos) { const c = document.getElementById(id); if (c) { c.value = valor; c.dataset.tocado = '1'; } }
  for (const id of abiertos) { const d = document.getElementById(id); if (d) d.open = true; }
  if (foco) $(foco, v)?.focus({ preventScroll: true });
  $('#nav').innerHTML = [['inicio', 'Inicio'], ['progreso', 'Progreso'], ['fitness', 'Fitness'], ['habitos', 'Hábitos'], ['perfil', 'Perfil']]
    .map(([id, t]) => `<button data-accion="ir" data-valor="${id}"${id === ruta ? ' aria-current="page"' : ''}${id === 'fitness' ? ' aria-label="Fitness y Nutrición"' : ''}>${icono(id)}${t}</button>`).join('');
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
    if (tema.id !== temaDeNivel(antes).id) abrirHoja(`¡Nivel ${ahora}!`, `<div style="text-align:center">${logo(TEMAS.indexOf(tema), 110)}</div><p>Desbloqueaste el tema <strong>${esc(tema.nombre)}</strong>. Cada día es una oportunidad para evolucionar.</p>`);
    toast(`¡Subiste al nivel ${ahora}!`);
  } else if (ganado || mensaje) toast([mensaje, ganado ? `+${ganado} XP` : ''].filter(Boolean).join(' · '));
}

export function marcarHabito(id, valor, fecha) {
  const h = estado.habitos.find((x) => x.id === id);
  if (!h) return 0;
  const d = dia(fecha);
  if (valor) d.habitos[id] = valor; else delete d.habitos[id];
  if (valor === 'hecho') return darXP(`h:${id}`, h.xp, fecha);
  quitarXP(`h:${id}`, fecha);
  return 0;
}

// ---------- Temporizador único (descanso, bloque de trabajo o pausa activa) ----------
let reloj = null;
let bloqueo = null;
const mmss = (s) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;

export function iniciarReloj(segundos, etiqueta, alTerminar) {
  prepararAudio();
  detenerReloj();
  reloj = { fin: Date.now() + segundos * 1000, etiqueta, alTerminar, ciclo: setInterval(latir, 250) };
  // Evita que la pantalla se apague: con el celular bloqueado el navegador no puede sonar.
  const mio = reloj;
  navigator.wakeLock?.request('screen').then((b) => { if (reloj === mio) bloqueo = b; else b.release(); }).catch(() => {});
  const c = $('#descanso');
  c.className = '';
  c.hidden = false;
  c.innerHTML = `<div class="crece"><small>${esc(etiqueta)}</small><div class="numero" role="timer"></div></div><button class="redondo" data-accion="reloj-mas" aria-label="Agregar 15 segundos">+15</button><button class="redondo" data-accion="reloj-parar" aria-label="Cerrar temporizador">✕</button>`;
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
  if (estado.ajustes.sonido) alertaSonora();
  reloj.alTerminar?.();
}
export function detenerReloj() {
  if (!reloj) return;
  clearInterval(reloj.ciclo);
  bloqueo?.release().catch(() => {});
  bloqueo = null;
  reloj = null;
  $('#descanso').hidden = true;
}
acciones['reloj-mas'] = () => {
  if (!reloj) return;
  if (reloj.terminado) { iniciarReloj(15, reloj.etiqueta); return; }
  reloj.fin += 15000;
  latir();
};
acciones['reloj-parar'] = detenerReloj;
