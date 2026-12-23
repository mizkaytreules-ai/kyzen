// Fotos del usuario: solo en este dispositivo (IndexedDB), reducidas y sin metadatos de ubicación.
import { estado, sesion, nuevoId } from './almacen.js';
import { claveFecha } from './logica/fechas.js';
import { acciones, cambios } from './nucleo.js';
import { $, $$, abrirHoja, cerrarHoja, toast } from './ui.js';

const LADO = 1280;
let bd;
function abrirBD() {
  bd ??= new Promise((ok, mal) => {
    const r = indexedDB.open('kyzen-fotos', 1);
    r.onupgradeneeded = () => r.result.createObjectStore('fotos', { keyPath: 'id' });
    r.onsuccess = () => ok(r.result);
    r.onerror = () => { bd = undefined; mal(r.error); };
  });
  return bd;
}
async function en(modo, accion) {
  const t = (await abrirBD()).transaction('fotos', modo);
  return new Promise((ok, mal) => {
    const r = accion(t.objectStore('fotos'));
    t.oncomplete = () => ok(r.result);
    t.onerror = t.onabort = () => mal(t.error);
  });
}

/** Dibujar en un lienzo reduce el tamaño y elimina los datos EXIF (GPS, modelo del teléfono). */
export async function reducir(archivo) {
  const img = await createImageBitmap(archivo).catch(() => { throw new Error('No pude leer esa imagen. Prueba con una foto JPG o PNG.'); });
  const escala = Math.min(1, LADO / Math.max(img.width, img.height));
  const c = Object.assign(document.createElement('canvas'), { width: Math.round(img.width * escala), height: Math.round(img.height * escala) });
  c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
  img.close();
  return new Promise((ok, mal) => { c.toBlob((b) => (b ? ok(b) : mal(new Error('No pude procesar la foto.'))), 'image/jpeg', 0.82); });
}
export async function guardarFoto(blob, tipo) {
  const foto = { id: nuevoId(), cuenta: sesion().id, tipo, fecha: claveFecha(), creada: Date.now(), blob };
  try { await en('readwrite', (s) => s.put(foto)); } catch { throw new Error('No hay espacio para guardar la foto.'); }
  return foto.id;
}
export const leerFoto = async (id) => { const f = await en('readonly', (s) => s.get(id)); return f?.cuenta === sesion()?.id ? f : null; };
export const fotosDe = async (tipo) => (await en('readonly', (s) => s.getAll())).filter((f) => f.cuenta === sesion()?.id && f.tipo === tipo).sort((a, b) => a.creada - b.creada);
const urls = new Map();
export async function borrarFoto(id) {
  await en('readwrite', (s) => s.delete(id));
  if (urls.has(id)) { URL.revokeObjectURL(urls.get(id)); urls.delete(id); }
}

// Las vistas solo escriben <img data-foto="id">; aquí se llena la imagen cuando aparece.
async function llenar(img) {
  const id = img.dataset.foto;
  if (!urls.has(id)) {
    const f = await leerFoto(id).catch(() => null);
    if (!f) { img.hidden = true; return; } // p. ej. un respaldo importado en otro dispositivo
    if (!urls.has(id)) urls.set(id, URL.createObjectURL(f.blob));
  }
  img.src = urls.get(id);
}
new MutationObserver(() => { for (const i of $$('img[data-foto]:not([src]):not([hidden])')) llenar(i); }).observe(document.body, { childList: true, subtree: true });

// ---------- Tomar o elegir una foto ----------
let camara = null;
let alTener = null;
let lado = 'environment';
export function apagarCamara() { camara?.getTracks().forEach((t) => t.stop()); camara = null; }
$('#hoja').addEventListener('close', apagarCamara);

const hayCamara = () => estado.ajustes.camara && !!navigator.mediaDevices?.getUserMedia;
export function pedirFoto(titulo, accion, { frontal = false } = {}) {
  alTener = accion;
  lado = frontal ? 'user' : 'environment';
  const viva = hayCamara();
  abrirHoja(titulo, `${viva ? '<video id="camara" class="camara" autoplay muted playsinline></video><div class="grupo"><button class="boton principal crece" data-accion="disparar" disabled>Tomar foto</button><button class="boton" data-accion="voltear-camara">Voltear</button></div>'
    : '<label class="boton principal" style="text-align:center">Abrir la cámara<input type="file" accept="image/*" capture="environment" data-cambio="foto" class="oculto"></label>'}
    <label class="boton" style="text-align:center">Elegir de la galería<input type="file" id="foto-galeria" accept="image/*" data-cambio="foto" class="oculto"></label>
    <small>La foto se guarda solo en este dispositivo, sin ubicación. No va en el respaldo .json: descárgala si quieres conservarla aparte.</small>`);
  if (viva) encender();
}
async function encender() {
  apagarCamara();
  try {
    const s = await navigator.mediaDevices.getUserMedia({ video: { facingMode: lado, width: { ideal: LADO } } });
    const v = $('#camara');
    if (!v || !$('#hoja').open) { s.getTracks().forEach((t) => t.stop()); return; } // se cerró mientras pedía permiso
    camara = s;
    v.srcObject = s;
    v.onloadeddata = () => { const b = $('[data-accion="disparar"]'); if (b) b.disabled = false; };
  } catch (e) {
    toast(e.name === 'NotAllowedError' ? 'Sin permiso de cámara. Puedes elegir una foto de tu galería.' : 'No encontré una cámara disponible.', 'error');
  }
}
acciones['voltear-camara'] = () => { lado = lado === 'user' ? 'environment' : 'user'; encender(); };
async function entregar(blob) {
  const accion = alTener;
  try {
    const foto = await reducir(blob);
    apagarCamara();
    cerrarHoja();
    await accion(foto);
  } catch (e) { toast(e.message, 'error'); }
}
acciones.disparar = () => {
  const v = $('#camara');
  const c = Object.assign(document.createElement('canvas'), { width: v.videoWidth, height: v.videoHeight });
  c.getContext('2d').drawImage(v, 0, 0);
  c.toBlob((b) => (b ? entregar(b) : toast('No pude tomar la foto.', 'error')), 'image/jpeg', 0.92);
};
cambios.foto = (el) => { const f = el.files[0]; el.value = ''; if (f) entregar(f); };
