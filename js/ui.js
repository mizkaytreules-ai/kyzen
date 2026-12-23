// Utilidades de interfaz compartidas por todas las vistas.
import { esNativa } from './nativo.js';
export const VERSION_APP = '3.2.1'; // igual que VERSION en sw.js
export const $ = (sel, raiz = document) => raiz.querySelector(sel);
export const $$ = (sel, raiz = document) => [...raiz.querySelectorAll(sel)];

const ESCAPES = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
export const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ESCAPES[c]);
export const num = (n, dec = 0) => Number(n).toLocaleString('es-MX', { maximumFractionDigits: dec });
export const fechaCorta = (clave, opciones = { day: 'numeric', month: 'short' }) => {
  const [a, m, d] = clave.split('-').map(Number);
  return new Date(a, m - 1, d).toLocaleDateString('es-MX', opciones);
};

const TRAZOS = {
  inicio: '<path d="M4 11l8-7 8 7v9h-5v-6H9v6H4z"/>',
  progreso: '<path d="M4 20V10M10 20V4M16 20v-8M21 20H3"/>',
  fitness: '<path d="M3 9v6M6 6v12M18 6v12M21 9v6M6 12h12"/>',
  habitos: '<rect x="4" y="4" width="16" height="16" rx="4"/><path d="M8.5 12.2l2.5 2.5 4.6-5.2"/>',
  perfil: '<circle cx="12" cy="8" r="4"/><path d="M4.5 20c1-4 4-6 7.5-6s6.5 2 7.5 6"/>',
};
export const icono = (id) => `<svg class="icono" viewBox="0 0 24 24" aria-hidden="true">${TRAZOS[id]}</svg>`;

/** Logotipo M1 con flecha ascendente. `rango` 0..5 añade detalle conforme se sube de tema. */
export function logo(rango = 0, tam = 44) {
  const extras = [
    '',
    '<path class="l-tenue" d="M10 57h44"/>',
    '<path class="l-tenue" d="M10 57h44M16 61h32"/>',
    '<path class="l-tenue" d="M32 2l26 15v30L32 62 6 47V17z"/>',
    '<path class="l-tenue" d="M32 2l26 15v30L32 62 6 47V17z"/><path class="l-relleno" d="M32 5l2 4 4 .5-3 3 .8 4.3L32 14.7l-3.8 2.1.8-4.3-3-3 4-.5z"/>',
    '<path class="l-tenue" d="M32 2l26 15v30L32 62 6 47V17zM6 17l26 9 26-9M32 26v36M32 2v24"/><path class="l-relleno" d="M32 5l2 4 4 .5-3 3 .8 4.3L32 14.7l-3.8 2.1.8-4.3-3-3 4-.5z"/>',
  ];
  return `<svg class="logo" width="${tam}" height="${tam}" viewBox="0 0 64 64" role="img" aria-label="Logotipo M1 de KYZEN">
    ${extras[rango]}<path class="l-m" d="M13 48V24l11 13 11-13v24"/><path class="l-uno" d="M47 48V20M40 27l7-8 7 8"/></svg>`;
}

let ocultar;
export function toast(mensaje, tipo = '') {
  const t = $('#toast');
  t.textContent = mensaje;
  // Como popover queda por encima de la hoja abierta. Un WebView de Android antiguo no lo tiene: ahí se muestra normal.
  const cerrar = () => { if (!t.showPopover) t.hidden = true; else if (t.matches(':popover-open')) t.hidePopover(); };
  cerrar();
  t.className = tipo;
  if (t.showPopover) t.showPopover(); else t.hidden = false;
  clearTimeout(ocultar);
  ocultar = setTimeout(() => { cerrar(); t.className = ''; }, 2600);
}

/** Abre la hoja inferior con el HTML dado. */
export function abrirHoja(titulo, html) {
  const h = $('#hoja');
  h.innerHTML = `<div class="hoja-cuerpo"><header class="fila"><h2>${esc(titulo)}</h2><button class="redondo" data-accion="cerrar-hoja" aria-label="Cerrar">✕</button></header>${html}</div>`;
  if (!h.open) h.showModal();
  h.scrollTop = 0;
}
export const cerrarHoja = () => { const h = $('#hoja'); if (h.open) h.close(); };

export const barra = (pct, etiqueta) => `<div class="barra" role="progressbar" aria-label="${esc(etiqueta)}" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${Math.round(pct)}"><i style="width:${Math.min(100, Math.max(0, pct))}%"></i></div>`;
export const segmentos = (accion, opciones, activo) => `<div class="segmentos" role="group">${opciones.map(([v, t]) => `<button type="button" data-accion="${accion}" data-valor="${esc(v)}" aria-pressed="${String(v) === String(activo)}">${esc(t)}</button>`).join('')}</div>`;
export const opciones = (pares, activo) => pares.map(([v, t]) => `<option value="${esc(v)}"${String(v) === String(activo) ? ' selected' : ''}>${esc(t)}</option>`).join('');

let audio;
/** Los navegadores exigen crear el audio tras un toque; se llama al iniciar un temporizador. */
export function prepararAudio() {
  if (esNativa) return; // la app no lo exige, y un audio abierto sin sonar gasta batería
  try { audio ??= new AudioContext(); if (audio.state === 'suspended') audio.resume(); } catch { audio = null; }
}
export function alertaSonora() {
  navigator.vibrate?.([200, 100, 200]);
  if (esNativa) try { audio = new AudioContext(); const este = audio; setTimeout(() => este.close(), 1500); } catch { return; }
  if (!audio) return;
  [0, 0.25, 0.5].forEach((t, i) => {
    const o = audio.createOscillator();
    const g = audio.createGain();
    o.frequency.value = i === 2 ? 1175 : 880;
    g.gain.setValueAtTime(0.25, audio.currentTime + t);
    g.gain.exponentialRampToValueAtTime(0.001, audio.currentTime + t + 0.22);
    o.connect(g).connect(audio.destination);
    o.start(audio.currentTime + t);
    o.stop(audio.currentTime + t + 0.23);
  });
}
