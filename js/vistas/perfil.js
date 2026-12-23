import { estado, exportar, importar, normalizar, sesion, guardarCuentas } from '../almacen.js';
import { salir, proteger } from '../cuentas.js';
import { camposCuenta } from './acceso.js';
import { claveFecha } from '../logica/fechas.js';
import { TEMAS } from '../logica/niveles.js';
import { actividadPorDias } from '../logica/plan.js';
import { vistas, acciones, envios, cambios, cabecera, nivelActual, pintar, cambiar, abierta, candado, temaAbierto, temaActivo } from '../nucleo.js';
import { $, esc, logo, opciones, toast, abrirHoja, cerrarHoja, VERSION_APP } from '../ui.js';
import { tarjetaPermisos } from '../permisos.js';
import { esNativa, entregarArchivo } from '../nativo.js';
import { pedirFoto, guardarFoto, borrarFoto } from '../fotos.js';
import { OBJETIVOS, conOpcionOtro } from './nutricion.js';

const ESTILO = { inicio: 'Blanco y morado', disciplina: 'Blanco y azul eléctrico', profesional: 'Negro y plata', crecimiento: 'Negro y esmeralda', imparable: 'Negro y dorado', elite: 'Cristal y diamante' };
let instalar = null;
addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); instalar = e; if (location.hash === '#perfil') pintar(); });
addEventListener('appinstalled', () => { instalar = null; toast('KYZEN instalada'); });

export const COMPLEXIONES = [['delgada', 'Delgada'], ['media', 'Media'], ['robusta', 'Robusta']];
export const ENTORNOS = [['casa', 'En casa'], ['gym', 'Gimnasio completo'], ['ambos', 'Ambos']];

function tarjetaCuenta() {
  const c = sesion();
  return `<section class="tarjeta"><h2>Tu cuenta</h2>
    <p>${c.hash ? `Usuario: <strong>${esc(c.usuario)}</strong>` : c.invitado ? 'Estás como invitado. Crea tu cuenta para proteger este perfil; conservas todo tu avance.' : 'Este perfil no tiene contraseña. Puedes agregarle una.'}</p>
    ${c.hash ? '' : `<details id="proteger"><summary>${c.invitado ? 'Crear mi cuenta' : 'Agregar usuario y contraseña'}</summary><form data-enviar="proteger">${camposCuenta()}<button class="boton principal">Guardar cuenta</button></form></details>`}
    <button class="boton" data-accion="salir">Cerrar sesión</button>
    <small>Tus datos se quedan en este dispositivo y vuelven al entrar.</small></section>`;
}
acciones.salir = () => salir();
envios.proteger = async (d) => {
  try { await proteger(d); pintar({ limpio: true }); toast('Cuenta protegida'); } catch (e) { toast(e.message, 'error'); }
};
acciones.creador = () => cambiar(() => { estado.ajustes.creador = !estado.ajustes.creador; }, { mensaje: estado.ajustes.creador ? 'Modo Creador apagado' : 'Modo Creador activo' });

vistas.perfil = {
  titulo: 'Perfil',
  render() {
    const p = estado.perfil;
    const a = estado.ajustes;
    const { nivel } = nivelActual();
    const instalada = matchMedia('(display-mode: standalone)').matches || navigator.standalone;
    return `${cabecera(p.nombre, `Nivel ${nivel} de 100`)}
    <section class="tarjeta todo"><h2>Vista previa de temas</h2><p>Se desbloquean al subir de nivel. Con el Modo Creador puedes probarlos todos.</p>
      <div class="temas">${TEMAS.map((t, i) => `<button class="tema" data-tema="${t.id}" data-accion="tema" data-valor="${t.id}" aria-pressed="${temaActivo() === t.id}">${logo(i, 48)}<strong>${esc(t.nombre)}</strong><small>${ESTILO[t.id]}<br>${nivel >= t.nivel ? 'Desbloqueado' : `${temaAbierto(t.id) ? '' : '🔒 '}Nivel ${t.nivel}`}</small></button>`).join('')}</div>
      <button class="boton" data-accion="tema" data-valor="" aria-pressed="${!a.tema}">${a.tema ? 'Volver al tema de mi nivel' : '✓ Usando el tema de tu nivel'}</button>
      <button class="check" data-accion="creador" aria-pressed="${a.creador}"><span>Modo Creador<br><small>Abre todas las funciones y temas sin esperar al nivel</small></span></button></section>
    ${tarjetaPermisos()}
    ${tarjetaCuenta()}
    <section class="tarjeta"><h2>Tus datos</h2>
      <div class="fila"><span class="retrato">${p.foto ? `<img data-foto="${esc(p.foto)}" alt="Tu foto de perfil">` : '👤'}</span><div class="grupo crece"><button class="boton" data-accion="foto-perfil">${p.foto ? 'Cambiar foto' : 'Agregar foto'}</button>${p.foto ? '<button class="boton" data-accion="quitar-foto-perfil">Quitar</button>' : ''}</div></div>
      <form data-enviar="perfil">
      <label>Nombre<input id="p-nombre" name="nombre" required maxlength="40" value="${esc(p.nombre)}"></label>
      <div class="campos"><label>Peso (kg)<input id="p-peso" name="peso" type="number" inputmode="decimal" step="any" min="25" max="350" value="${p.peso ?? ''}"></label><label>Estatura (cm)<input id="p-estatura" name="estatura" type="number" inputmode="numeric" min="100" max="250" value="${p.estatura ?? ''}"></label><label>Edad<input id="p-edad" name="edad" type="number" inputmode="numeric" min="10" max="110" value="${p.edad ?? ''}"></label>
      <label>Complexión<select id="p-complexion" name="complexion">${opciones(conOpcionOtro(COMPLEXIONES, p.complexionOtro), p.complexion)}</select></label><label>Entrenas en<select id="p-entorno" name="entorno">${opciones(conOpcionOtro(ENTORNOS, p.entornoOtro), p.entorno)}</select></label>
      <label>Sexo (para el cálculo)<select id="p-sexo" name="sexo">${opciones(conOpcionOtro([['h', 'Hombre'], ['m', 'Mujer']], p.sexoOtro), p.sexo)}</select></label><label>Objetivo<select id="p-objetivo" name="objetivo">${opciones(conOpcionOtro(OBJETIVOS, p.objetivoOtro), p.objetivo)}</select></label><label>Días de entreno a la semana<input id="p-dias" name="diasSemana" type="number" inputmode="numeric" min="1" max="7" required value="${p.diasSemana}"></label><label>Vasos de agua al día<input id="p-agua" name="metaAgua" type="number" inputmode="numeric" min="1" max="20" required value="${p.metaAgua}"></label></div>
      <button class="boton principal">Guardar datos</button></form>
      <button class="boton" data-accion="gustos">Mis gustos y despensa</button>
      <button class="boton" data-accion="repetir-cuestionario">Repetir el cuestionario</button><small>Conservas tu nivel, racha y registros.</small></section>
    <section class="tarjeta"><h2>Respaldo</h2><p>Tus datos viven solo en este dispositivo. Exporta aquí e importa en tu celular, iPad o laptop.</p>
      <button class="boton principal" data-accion="exportar">Exportar Respaldo (.json)</button>
      <button class="boton" data-accion="elegir-archivo">Importar Respaldo (.json)</button><input id="archivo" type="file" accept=".json,application/json" data-cambio="archivo" hidden>
      <small>Importar reemplaza lo que haya en este dispositivo; no mezcla los dos. Las fotos no van en el respaldo: descárgalas desde Progreso o tus comidas.</small></section>
    <section class="tarjeta"><h2>Ajustes</h2>
      <button class="check" data-accion="sonido" aria-pressed="${a.sonido}">Sonido en cronómetro y recordatorios</button>
      <button class="boton" data-accion="recordatorios">Configurar recordatorios</button>
      ${esNativa ? `<h3>KYZEN para Android</h3><a class="boton enlazado" href="https://mizkaytreules-ai.github.io/kyzen/descargar.html" target="_blank" rel="noopener">Buscar actualización</a><small>Instala la versión nueva encima de esta: conservas tus datos. ¿Venías de la web? Exporta allá tu respaldo e impórtalo aquí.</small>` : `<h3>Instalar</h3><a class="boton enlazado" href="descargar.html">Descargar la app para Android</a>`}
      ${esNativa ? '' : instalada ? '<p>KYZEN ya está instalada.</p>' : instalar ? '<button class="boton" data-accion="instalar">Instalar KYZEN</button>' : '<p>iPhone o iPad: Compartir en Safari, "Agregar a inicio". En Android también puedes usar el menú ⋮ de Chrome, "Instalar app".</p>'}
      <small id="version">KYZEN v${VERSION_APP}</small>
      ${abierta('gemini') ? `<details id="gemini"><summary>Conectar Google Gemini (opcional)</summary><form data-enviar="gemini"><label>API Key<input id="g-key" name="key" type="password" autocomplete="off" maxlength="200" value="${esc(a.geminiKey)}"></label><label>Modelo<input id="g-modelo" name="modelo" required pattern="[A-Za-z0-9_.\\-]{3,60}" value="${esc(a.geminiModelo)}"></label><button class="boton">Guardar</button></form><small>La clave se guarda solo en este dispositivo y no se incluye en el respaldo. Déjala vacía para desconectar.</small></details>` : candado('gemini')}
    </section>`;
  },
};

acciones.tema = (el) => {
  const t = TEMAS.find((x) => x.id === el.dataset.valor);
  if (t && !temaAbierto(t.id)) { toast(`El tema ${t.nombre} se abre en el nivel ${t.nivel}`); return; }
  cambiar(() => { estado.ajustes.tema = el.dataset.valor || null; });
};
const cambiarFoto = async (id) => { const previa = estado.perfil.foto; cambiar(() => { estado.perfil.foto = id; }, { mensaje: id ? 'Foto guardada' : 'Foto quitada' }); if (previa) await borrarFoto(previa); };
acciones['foto-perfil'] = () => pedirFoto('Foto de perfil', async (b) => cambiarFoto(await guardarFoto(b, 'perfil')), { frontal: true });
acciones['quitar-foto-perfil'] = () => cambiarFoto(null);
acciones.sonido = () => cambiar(() => { estado.ajustes.sonido = !estado.ajustes.sonido; });
acciones.instalar = async () => { await instalar?.prompt(); instalar = null; pintar(); };
envios.perfil = (d) => cambiar(() => {
  const n = (v) => (v === '' ? null : Number(v));
  Object.assign(estado.perfil, { nombre: d.nombre.trim() || estado.perfil.nombre, peso: n(d.peso), estatura: n(d.estatura), edad: n(d.edad), sexo: d.sexo, objetivo: d.objetivo, complexion: d.complexion, entorno: d.entorno, diasSemana: Number(d.diasSemana), actividad: actividadPorDias(Number(d.diasSemana)), metaAgua: Number(d.metaAgua) });
  sesion().nombre = estado.perfil.nombre;
  guardarCuentas();
}, { mensaje: 'Datos guardados', limpio: true });
envios.gemini = (d) => cambiar(() => { estado.ajustes.geminiKey = d.key.trim(); estado.ajustes.geminiModelo = d.modelo.trim(); }, { mensaje: d.key.trim() ? 'Gemini conectado' : 'Gemini desconectado', limpio: true });

acciones.exportar = async () => {
  try {
    const lugar = await entregarArchivo(`kyzen-respaldo-${claveFecha()}.json`, new Blob([exportar()], { type: 'application/json' }));
    toast(lugar ? `Respaldo guardado en ${lugar}` : 'Respaldo exportado');
  } catch { toast('No se pudo exportar. Libera espacio e inténtalo otra vez.', 'error'); }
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
