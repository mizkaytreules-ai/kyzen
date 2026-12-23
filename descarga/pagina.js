// Página de descarga: pone arriba la opción del dispositivo que la visita y deja las demás abajo.
import { equipo, abiertaComoApp, alCambiarInstalacion, instalar } from '../js/instalar.js';
import { detectar, pasosInstalar } from '../js/logica/plataforma.js';
import { compartirKyzen, AVISO_COMPARTIR } from '../js/compartir.js';

const $ = (s) => document.querySelector(s);
const esc = (t) => String(t).replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);
const NOMBRES = { android: 'Android', ios: 'iPhone', ipados: 'iPad', windows: 'Windows', mac: 'Mac', linux: 'Linux', chromeos: 'Chromebook' };
const { so, familia, dentroDe } = equipo;
const nombre = NOMBRES[so];
document.documentElement.dataset.so = so;

// Dibujos de los 2 pasos en iPhone y iPad.
const COMPARTIR = '<path d="M0-9V5M-5-4.5 0-9.5 5-4.5M-4-1h-3.5V11h15V-1H4" fill="none" stroke="#6d3fe0" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>';
const BARRA_IPAD = `<svg viewBox="0 0 300 66" role="img" aria-label="Barra de Safari en iPad con el botón Compartir resaltado arriba a la derecha"><rect width="300" height="66" rx="18" fill="#f0edf9"/><path d="M26 26l-7 7 7 7M44 26l7 7-7 7" fill="none" stroke="#b3aac9" stroke-width="2.4" stroke-linecap="round"/><rect x="66" y="21" width="140" height="24" rx="12" fill="#fff"/><rect x="100" y="30" width="72" height="6" rx="3" fill="#c9c1de"/><circle cx="234" cy="33" r="21" fill="#fff" stroke="#6d3fe0" stroke-width="2.5"/><g transform="translate(234 32)">${COMPARTIR}</g><path d="M274 26v14M267 33h14" stroke="#b3aac9" stroke-width="2.4" stroke-linecap="round"/></svg>`;
const DIBUJOS = [
  `<svg viewBox="0 0 300 92" role="img" aria-label="Barra de Safari con el botón Compartir resaltado"><rect width="300" height="92" rx="18" fill="#f0edf9"/><rect x="20" y="12" width="260" height="24" rx="12" fill="#fff"/><rect x="100" y="21" width="100" height="6" rx="3" fill="#c9c1de"/><path d="M36 58l-7 7 7 7M88 58l7 7-7 7" fill="none" stroke="#b3aac9" stroke-width="2.4" stroke-linecap="round"/><circle cx="150" cy="64" r="21" fill="#fff" stroke="#6d3fe0" stroke-width="2.5"/><g transform="translate(150 63)">${COMPARTIR}</g><path d="M206 57h16v16h-16zM258 57h11v11h-11zM262 72h11V61" fill="none" stroke="#b3aac9" stroke-width="2.2" stroke-linejoin="round"/></svg>`,
  '<svg viewBox="0 0 300 118" role="img" aria-label="Menú Compartir con Agregar a inicio resaltado"><rect width="300" height="118" rx="18" fill="#f0edf9"/><rect x="16" y="12" width="268" height="26" rx="9" fill="#fff"/><rect x="28" y="22" width="96" height="6" rx="3" fill="#c9c1de"/><rect x="16" y="44" width="268" height="34" rx="10" fill="#fff" stroke="#6d3fe0" stroke-width="2.5"/><text x="28" y="66" font-size="14" font-weight="700" fill="#1b1726" font-family="system-ui,sans-serif">Agregar a inicio</text><rect x="250" y="52" width="18" height="18" rx="5" fill="none" stroke="#6d3fe0" stroke-width="2.2"/><path d="M259 56.5v9M254.5 61h9" stroke="#6d3fe0" stroke-width="2.2" stroke-linecap="round"/><rect x="16" y="84" width="268" height="26" rx="9" fill="#fff"/><rect x="28" y="94" width="124" height="6" rx="3" fill="#c9c1de"/></svg>',
];

/** Muestra los pasos a mano para un equipo (por omisión, el del visitante). */
function mostrarPasos(e = equipo) {
  const { titulo, pasos } = pasosInstalar(e);
  const apple = e.familia === 'apple' && !e.dentroDe;
  const d = $('#pasos');
  d.innerHTML = `<h2 id="pasos-titulo">${esc(titulo)}</h2><ol class="pasos">${pasos.map((p, i) => `<li><div><h3>${esc(p.titulo)}</h3><p>${esc(p.texto)}</p>${apple ? (i === 0 && e.so === 'ipados' ? BARRA_IPAD : DIBUJOS[i]) ?? '' : ''}</div></li>`).join('')}</ol>
    ${apple ? '<p>Ábrela desde su icono antes de crear tu perfil: iPhone y iPad guardan aparte los datos de Safari.</p><br>' : ''}<form method="dialog"><button class="boton morado">Entendido</button></form>${e === equipo ? '<a class="enlace-abrir" href="./">Usarla en el navegador sin instalar</a>' : ''}`;
  d.showModal();
}
$('#pasos').addEventListener('click', (e) => { if (e.target.id === 'pasos') e.target.close(); });

const boton = $('#instalar');
function principal(texto, nota, accion) {
  $('#descargar').hidden = true;
  boton.hidden = false;
  boton.querySelector('span').textContent = texto;
  $('#nota').innerHTML = nota;
  boton.querySelector('svg').style.display = accion === abrirApp ? 'none' : '';
  boton.onclick = accion;
}
const abrirApp = () => { location.href = './'; };
const otros = '<a href="#equipos">Otros dispositivos</a>';

if (nombre) {
  $('#detectado').textContent = `Detectamos tu ${so === 'android' ? 'dispositivo Android' : so === 'windows' || so === 'linux' ? `computadora con ${nombre}` : nombre}`;
  $(`.equipo[data-familia="${familia}"]`).hidden = true;
  $('.equipos').style.gridTemplateColumns = 'repeat(auto-fit, minmax(min(100%, 280px), 1fr))';
  $('#titulo-equipos').textContent = 'También en tus otros dispositivos';
}
if (familia === 'android') {
  $('#nota').innerHTML = `${dentroDe ? `Estás dentro de ${esc(dentroDe)}: si no descarga, toca ⋮ y elige "Abrir en el navegador". ` : ''}Para Android 8 o posterior. <a href="#android">Ver los pasos</a> · ${otros}`;
} else if (abiertaComoApp()) principal('Abrir KYZEN App', `Ya la tienes instalada aquí. ${otros}`, abrirApp);
else if (familia === 'apple') principal(`Instalar en tu ${nombre}`, `Son 2 pasos. Si ya la agregaste, ábrela desde tu pantalla de inicio. ${otros}`, () => mostrarPasos());
else if (familia === 'computadora') {
  const nota = `Tu navegador te pedirá confirmar. Si ya la instalaste, búscala entre tus programas. ${otros}`;
  principal('Instalar App en tu Computadora', nota, async () => {
    boton.disabled = true;
    const r = await instalar().catch(() => 'manual');
    boton.disabled = false;
    if (r === 'manual') mostrarPasos();
  });
  alCambiarInstalacion((lista) => { if (lista) principal('Abrir KYZEN App', `Listo, KYZEN App quedó instalada. Búscala entre tus programas. ${otros}`, abrirApp); });
}

const EJEMPLO = { apple: { ua: 'iPhone Safari', plataforma: 'iPhone', toques: 5 }, computadora: { ua: 'Windows NT 10.0 Chrome/140 Safari', plataforma: 'Win32', toques: 0 } };
document.querySelectorAll('[data-pasos]').forEach((b) => { b.onclick = () => mostrarPasos(detectar(EJEMPLO[b.dataset.pasos])); });

$('#compartir').onclick = async () => { $('#compartido').textContent = AVISO_COMPARTIR[await compartirKyzen()] ?? ''; };
