import { estado, exportar, importar, normalizar } from '../almacen.js';
import { claveFecha } from '../logica/fechas.js';
import { TEMAS } from '../logica/niveles.js';
import { vistas, acciones, envios, cambios, cabecera, nivelActual, pintar, cambiar } from '../nucleo.js';
import { $, esc, logo, opciones, toast, abrirHoja, cerrarHoja } from '../ui.js';
import { OBJETIVOS } from './nutricion.js';

const ESTILO = { inicio: 'Blanco y morado', disciplina: 'Blanco y azul eléctrico', profesional: 'Negro y plata', crecimiento: 'Negro y esmeralda', imparable: 'Negro y dorado', elite: 'Cristal y diamante' };
let instalar = null;
addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); instalar = e; if (location.hash === '#perfil') pintar(); });
addEventListener('appinstalled', () => { instalar = null; toast('KYZEN instalada'); });

vistas.perfil = {
  titulo: 'Perfil',
  render() {
    const p = estado.perfil;
    const a = estado.ajustes;
    const { nivel } = nivelActual();
    const instalada = matchMedia('(display-mode: standalone)').matches || navigator.standalone;
    return `${cabecera(p.nombre, `Nivel ${nivel} de 100`)}
    <section class="tarjeta todo"><h2>Vista previa de temas</h2><p>Se desbloquean solos al subir de nivel. Aquí puedes probar cualquiera desde hoy.</p>
      <div class="temas">${TEMAS.map((t, i) => `<button class="tema" data-tema="${t.id}" data-accion="tema" data-valor="${t.id}" aria-pressed="${a.tema === t.id}">${logo(i, 48)}<strong>${esc(t.nombre)}</strong><small>${ESTILO[t.id]}<br>${nivel >= t.nivel ? 'Desbloqueado' : `Nivel ${t.nivel}`}</small></button>`).join('')}</div>
      <button class="boton" data-accion="tema" data-valor="" aria-pressed="${!a.tema}">${a.tema ? 'Volver al tema de mi nivel' : '✓ Usando el tema de tu nivel'}</button></section>
    <section class="tarjeta"><h2>Tus datos</h2><form data-enviar="perfil">
      <label>Nombre<input id="p-nombre" name="nombre" required maxlength="40" value="${esc(p.nombre)}"></label>
      <div class="campos"><label>Peso (kg)<input id="p-peso" name="peso" type="number" inputmode="decimal" step="any" min="25" max="350" value="${p.peso ?? ''}"></label><label>Estatura (cm)<input id="p-estatura" name="estatura" type="number" inputmode="numeric" min="100" max="250" value="${p.estatura ?? ''}"></label><label>Edad<input id="p-edad" name="edad" type="number" inputmode="numeric" min="10" max="110" value="${p.edad ?? ''}"></label>
      <label>Sexo (para el cálculo)<select id="p-sexo" name="sexo">${opciones([['h', 'Hombre'], ['m', 'Mujer']], p.sexo)}</select></label><label>Objetivo<select id="p-objetivo" name="objetivo">${opciones(OBJETIVOS, p.objetivo)}</select></label><label>Actividad<select id="p-actividad" name="actividad">${opciones([['ligera', 'Ligera'], ['moderada', 'Moderada'], ['alta', 'Alta']], p.actividad)}</select></label><label>Vasos de agua al día<input id="p-agua" name="metaAgua" type="number" inputmode="numeric" min="1" max="20" required value="${p.metaAgua}"></label></div>
      <button class="boton principal">Guardar datos</button></form></section>
    <section class="tarjeta"><h2>Respaldo</h2><p>Tus datos viven solo en este dispositivo. Exporta aquí e importa en tu celular, iPad o laptop.</p>
      <button class="boton principal" data-accion="exportar">Exportar Respaldo (.json)</button>
      <button class="boton" data-accion="elegir-archivo">Importar Respaldo (.json)</button><input id="archivo" type="file" accept=".json,application/json" data-cambio="archivo" hidden>
      <small>Importar reemplaza lo que haya en este dispositivo; no mezcla los dos.</small></section>
    <section class="tarjeta"><h2>Ajustes</h2>
      <button class="check" data-accion="sonido" aria-pressed="${a.sonido}">Sonido al terminar el cronómetro</button>
      <h3>Instalar</h3>${instalada ? '<p>KYZEN ya está instalada.</p>' : instalar ? '<button class="boton" data-accion="instalar">Instalar KYZEN</button>' : '<p>Android: menú ⋮ de Chrome, "Instalar app". iPad: Compartir en Safari, "Agregar a inicio".</p>'}
      <details id="gemini"><summary>Conectar Google Gemini (opcional)</summary><form data-enviar="gemini"><label>API Key<input id="g-key" name="key" type="password" autocomplete="off" maxlength="200" value="${esc(a.geminiKey)}"></label><label>Modelo<input id="g-modelo" name="modelo" required pattern="[A-Za-z0-9_.\\-]{3,60}" value="${esc(a.geminiModelo)}"></label><button class="boton">Guardar</button></form><small>La clave se guarda solo en este dispositivo y no se incluye en el respaldo. Déjala vacía para desconectar.</small></details>
    </section>`;
  },
};

acciones.tema = (el) => cambiar(() => { estado.ajustes.tema = el.dataset.valor || null; });
acciones.sonido = () => cambiar(() => { estado.ajustes.sonido = !estado.ajustes.sonido; });
acciones.instalar = async () => { await instalar?.prompt(); instalar = null; pintar(); };
envios.perfil = (d) => cambiar(() => {
  const n = (v) => (v === '' ? null : Number(v));
  Object.assign(estado.perfil, { nombre: d.nombre.trim() || 'Miza', peso: n(d.peso), estatura: n(d.estatura), edad: n(d.edad), sexo: d.sexo, objetivo: d.objetivo, actividad: d.actividad, metaAgua: Number(d.metaAgua) });
}, { mensaje: 'Datos guardados', limpio: true });
envios.gemini = (d) => cambiar(() => { estado.ajustes.geminiKey = d.key.trim(); estado.ajustes.geminiModelo = d.modelo.trim(); }, { mensaje: d.key.trim() ? 'Gemini conectado' : 'Gemini desconectado', limpio: true });

acciones.exportar = () => {
  const url = URL.createObjectURL(new Blob([exportar()], { type: 'application/json' }));
  const a = Object.assign(document.createElement('a'), { href: url, download: `kyzen-respaldo-${claveFecha()}.json` });
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
  toast('Respaldo exportado');
};
acciones['elegir-archivo'] = () => $('#archivo').click();
let pendiente = null;
cambios.archivo = async (el) => {
  const f = el.files[0];
  el.value = '';
  if (!f) return;
  try {
    pendiente = await f.text();
    let crudo;
    try { crudo = JSON.parse(pendiente); } catch { throw new Error('El archivo no es un JSON válido.'); }
    const r = normalizar(crudo);
    abrirHoja('¿Importar este respaldo?', `<p>Contiene <strong>${Object.keys(r.dias).length} días</strong> y <strong>${r.entrenos.length} entrenos</strong> de ${esc(r.perfil.nombre)}. Reemplazará lo que tienes ahora (${Object.keys(estado.dias).length} días y ${estado.entrenos.length} entrenos).</p><button class="boton" data-accion="exportar">Exportar primero lo actual</button><button class="boton principal" data-accion="confirmar-importar">Importar y reemplazar</button>`);
  } catch (e) { pendiente = null; toast(e.message, 'error'); }
};
acciones['confirmar-importar'] = () => {
  cerrarHoja();
  try { importar(pendiente); pintar({ limpio: true }); toast('Respaldo importado'); } catch (e) { toast(e.message, 'error'); }
  pendiente = null;
};
