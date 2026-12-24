import { estado, abierta, esPro, exportar, importar, normalizar, sesion, guardarCuentas, puntos, leerPunto } from '../almacen.js';
import { salir, proteger, usuarioVisible } from '../cuentas.js';
import { camposCuenta, NOMBRE_LLAVE } from './acceso.js';
import { agregarLlave } from '../acceso-rapido.js';
import { equipo, abiertaComoApp, alCambiarInstalacion, instalar } from '../instalar.js';
import { pasosInstalar } from '../logica/plataforma.js';
import { compartirKyzen, AVISO_COMPARTIR } from '../compartir.js';
import { CONFIG, enlaceParaCompartir } from '../datos/config.js';
import { claveFecha } from '../logica/fechas.js';
import { TEMAS, TEMAS_PRO } from '../logica/niveles.js';
import { actividadPorDias } from '../logica/plan.js';
import { vistas, acciones, envios, cambios, cabecera, nivelActual, pintar, cambiar, temaAbierto, temaActivo, misRangos } from '../nucleo.js';
import { $, esc, opciones, toast, abrirHoja, cerrarHoja, VERSION_APP, fechaCorta } from '../ui.js';
import { botonPro } from './pro.js';
import { tarjetaPermisos } from '../permisos.js';
import { esNativa, entregarArchivo } from '../nativo.js';
import { pedirFoto, guardarFoto, borrarFoto } from '../fotos.js';
import { SONIDOS } from '../logica/sonidos.js';
import { OBJETIVOS, conOpcionOtro } from './nutricion.js';

const ESTILO = { inicio: 'Blanco y morado', disciplina: 'Blanco y azul eléctrico', profesional: 'Negro y plata', crecimiento: 'Negro y esmeralda', imparable: 'Negro y dorado', elite: 'Cristal y diamante', obsidiana: 'Negro puro y champán', aurora: 'Cristal boreal' };
const TODOS = [...TEMAS, ...TEMAS_PRO];
alCambiarInstalacion((lista) => { if (lista) toast(`${CONFIG.marca} instalada`); if (location.hash === '#perfil') pintar(); });

export const COMPLEXIONES = [['delgada', 'Delgada'], ['media', 'Media'], ['robusta', 'Robusta']];
export const ENTORNOS = [['casa', 'En casa'], ['gym', 'Gimnasio completo'], ['ambos', 'Ambos']];

function tarjetaCuenta() {
  const c = sesion();
  return `<section class="tarjeta"><h2>Tu cuenta</h2>
    <p>${c.hash ? `Usuario: <strong>${esc(usuarioVisible(c.usuario))}</strong>${c.llave ? '. También entras con el bloqueo de tu dispositivo.' : ''}` : c.google ? 'Entras con Google. Tu avance se guarda solo en este dispositivo, no en tu cuenta de Google.' : c.llave ? 'Entras con el bloqueo de tu dispositivo. Agrega una contraseña por si algún día lo cambias.' : c.invitado ? 'Estás como invitado. Crea tu cuenta para proteger este perfil; conservas todo tu avance.' : 'Este perfil no tiene contraseña. Puedes agregarle una.'}</p>
    ${c.hash ? '' : `<details id="proteger"><summary>${c.invitado ? 'Crear mi cuenta' : 'Agregar usuario y contraseña'}</summary><form data-enviar="proteger">${camposCuenta()}<button class="boton principal">Guardar cuenta</button></form></details>`}
    ${c.llave ? '' : `<button class="boton" data-accion="agregar-llave">${abierta(c) ? 'Proteger' : 'Entrar también'} con ${NOMBRE_LLAVE}</button>`}
    <button class="boton" data-accion="salir">Cerrar sesión</button>
    <small>Tus datos se quedan en este dispositivo y vuelven al entrar.</small></section>`;
}
acciones.salir = () => salir();
envios.proteger = async (d) => {
  try { await proteger(d); pintar({ limpio: true }); toast('Cuenta protegida'); } catch (e) { toast(e.message, 'error'); }
};
acciones['agregar-llave'] = async (el) => {
  el.disabled = true;
  try { await agregarLlave(); pintar({ limpio: true }); toast('Listo: ya puedes entrar con el bloqueo de tu dispositivo'); } catch (e) { el.disabled = false; toast(e.message, 'error'); }
};
function tarjetaCompartir() {
  const enlace = enlaceParaCompartir();
  return `<section class="tarjeta" id="compartir"><h2>Comparte ${esc(CONFIG.marca)}</h2><p>Invita a alguien a evolucionar contigo.</p>
    <button class="boton principal" data-accion="compartir">Compartir ${esc(CONFIG.marca)}</button>${enlace ? `<small>${esc(enlace.replace('https://', ''))}</small>` : ''}</section>`;
}
acciones.compartir = async () => { const r = await compartirKyzen(); if (AVISO_COMPARTIR[r]) toast(AVISO_COMPARTIR[r], r === 'error' ? 'error' : ''); };
function bloqueInstalar() {
  if (esNativa) return '<small>¿Venías de la web? Exporta allá tu respaldo e impórtalo aquí.</small>';
  const pc = equipo.familia === 'computadora';
  return `<h3>Instalar</h3>${abiertaComoApp() ? '<p>Ya la estás usando como app.</p>' : equipo.familia === 'android' ? '<a class="boton enlazado" href="descargar.html">Descargar la app para Android</a>' : `<button class="boton" data-accion="instalar">${pc ? 'Instalar App en tu Computadora' : 'Instalar en este dispositivo'}</button>`}
    <a class="enlace" href="descargar.html" style="display:inline-grid;align-items:center">Instalar en otros dispositivos</a>`;
}
acciones.creador = () => abrirHoja('¿Apagar el Modo Creador?', '<p>Los temas volverán a abrirse por nivel o con KYZEN PRO.</p><button class="boton peligro" data-accion="apagar-creador">Apagar</button>');
acciones['apagar-creador'] = () => { cerrarHoja(); cambiar(() => { estado.ajustes.creador = false; }, { mensaje: 'Modo Creador apagado' }); };

vistas.perfil = {
  titulo: 'Perfil',
  render() {
    const p = estado.perfil;
    const a = estado.ajustes;
    const { nivel } = nivelActual();
    return `${cabecera(p.nombre, `Nivel ${nivel} de 100`)}
    <section class="tarjeta todo" id="tarjeta-pro">${botonPro()}<small>${esPro() ? 'Tus beneficios están activos en este dispositivo.' : 'Escudos de racha, x1.5 XP, Espejo avanzado, respaldos extra y temas exclusivos.'}</small></section>
    <section class="tarjeta todo"><h2>Temas</h2><p>${esPro() ? 'Tienes todos los temas abiertos.' : 'Se abren al subir de nivel o con KYZEN PRO.'} Tu emblema evoluciona con tu Rango Global${misRangos().global ? ` (${esc(misRangos().global.nombre)})` : ''}.</p>
      <div class="temas">${TODOS.map((t) => `<button class="tema" data-tema="${t.id}" data-accion="tema" data-valor="${t.id}" aria-pressed="${temaActivo() === t.id}"><span class="muestra" aria-hidden="true"><i></i><i></i><i></i></span><strong>${esc(t.nombre)}</strong><small>${ESTILO[t.id]}<br>${temaAbierto(t.id) ? 'Desbloqueado' : t.nivel ? `🔒 Nivel ${t.nivel} o PRO` : '🔒 Exclusivo PRO'}</small></button>`).join('')}</div>
      <button class="boton" data-accion="tema" data-valor="" aria-pressed="${!a.tema}">${a.tema ? 'Volver al tema automático por nivel' : '✓ Tema automático por nivel'}</button>
      ${a.creador ? '<button class="check" data-accion="creador" aria-pressed="true"><span>Modo Creador<br><small>Lo tienes de una versión anterior. Si lo apagas, no se puede volver a encender.</small></span></button>' : ''}</section>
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
      <button class="boton" data-accion="puntos">Respaldos automáticos${esPro() ? '' : ' · PRO'}</button>
      <small>Importar reemplaza lo que haya en este dispositivo; no mezcla los dos. Las fotos no van en el respaldo: descárgalas desde Progreso o tus comidas.</small></section>
    ${tarjetaCompartir()}
    <section class="tarjeta"><h2>Ajustes</h2>
      <button class="boton" data-accion="recordatorios">🔔 Sonido de avisos: ${SONIDOS.find(([id]) => id === a.sonidoAviso)[2]}</button>
      ${bloqueInstalar()}
      <small id="version">${esc(CONFIG.marca)} v${VERSION_APP}</small>
    </section>`;
  },
};

acciones.tema = (el) => {
  const t = TODOS.find((x) => x.id === el.dataset.valor);
  if (t && !temaAbierto(t.id)) { toast(t.nivel ? `El tema ${t.nombre} se abre en el nivel ${t.nivel}` : `${t.nombre} es exclusivo de KYZEN PRO`); return; }
  cambiar(() => { estado.ajustes.tema = el.dataset.valor || null; });
};
const cambiarFoto = async (id) => { const previa = estado.perfil.foto; cambiar(() => { estado.perfil.foto = id; }, { mensaje: id ? 'Foto guardada' : 'Foto quitada' }); if (previa) await borrarFoto(previa); };
acciones['foto-perfil'] = () => pedirFoto('Foto de perfil', async (b) => cambiarFoto(await guardarFoto(b, 'perfil')), { frontal: true });
acciones['quitar-foto-perfil'] = () => cambiarFoto(null);
acciones.instalar = async () => {
  if (await instalar() !== 'manual') return;
  const { titulo, pasos } = pasosInstalar(equipo);
  abrirHoja(titulo, `<ol class="tecnica">${pasos.map((p) => `<li><strong>${esc(p.titulo)}</strong><br>${esc(p.texto)}</li>`).join('')}</ol>${equipo.familia === 'apple' ? '<p>iPhone guarda aparte los datos de la app instalada: exporta tu respaldo aquí e impórtalo allá.</p>' : ''}`);
};
envios.perfil = (d) => cambiar(() => {
  const n = (v) => (v === '' ? null : Number(v));
  Object.assign(estado.perfil, { nombre: d.nombre.trim() || estado.perfil.nombre, peso: n(d.peso), estatura: n(d.estatura), edad: n(d.edad), sexo: d.sexo, objetivo: d.objetivo, complexion: d.complexion, entorno: d.entorno, diasSemana: Number(d.diasSemana), actividad: actividadPorDias(Number(d.diasSemana)), metaAgua: Number(d.metaAgua) });
  sesion().nombre = estado.perfil.nombre;
  guardarCuentas();
}, { mensaje: 'Datos guardados', limpio: true });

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
  try { proponer(await f.text(), '¿Importar este respaldo?'); } catch (e) { toast(e.message, 'error'); }
};
/** Muestra qué contiene un respaldo y pide confirmar antes de reemplazar. */
function proponer(json, titulo) {
  let crudo;
  try { crudo = JSON.parse(json); } catch { throw new Error('El archivo no es un JSON válido.'); }
  const r = normalizar(crudo);
  pendiente = json;
  abrirHoja(titulo, `<p>Contiene <strong>${Object.keys(r.dias).length} días</strong> y <strong>${r.entrenos.length} entrenos</strong> de ${esc(r.perfil.nombre)}. Reemplazará lo que tienes ahora (${Object.keys(estado.dias).length} días y ${estado.entrenos.length} entrenos).</p><button class="boton" data-accion="exportar">Exportar primero lo actual</button><button class="boton principal" data-accion="confirmar-importar">Reemplazar lo actual</button>`);
}
acciones.puntos = async () => {
  let l;
  try { l = await puntos(); } catch { toast('No se pudieron leer los respaldos automáticos', 'error'); return; }
  abrirHoja('Respaldos automáticos', `<p>${esPro() ? 'KYZEN guarda cómo estaba todo al empezar cada día y conserva los últimos 7.' : 'Con KYZEN PRO se guarda una copia cada día y se conservan las últimas 7.'}</p>
    ${l.length ? `<ul class="lista">${l.map((f) => `<li class="fila"><strong>${esc(fechaCorta(f, { weekday: 'long', day: 'numeric', month: 'long' }))}</strong><button class="boton" data-accion="volver-a" data-valor="${f}">Restaurar</button></li>`).join('')}</ul>` : esPro() ? '<p>El primero se guarda al abrir la app.</p>' : ''}
    ${esPro() ? '' : '<button class="boton pro" data-accion="ir" data-valor="pro">Ver KYZEN PRO</button>'}
    <small>Viven en este dispositivo: te salvan de un error, no de perder el equipo. Para eso exporta tu respaldo. No incluyen fotos.</small>`);
};
acciones['volver-a'] = async (el) => {
  try { proponer(await leerPunto(el.dataset.valor), `¿Volver al ${fechaCorta(el.dataset.valor, { day: 'numeric', month: 'long' })}?`); } catch { toast('No se pudo leer ese respaldo', 'error'); }
};
acciones['confirmar-importar'] = () => {
  cerrarHoja();
  try { importar(pendiente); pintar({ limpio: true }); toast('Respaldo restaurado'); } catch (e) { toast(e.message, 'error'); }
  pendiente = null;
};
