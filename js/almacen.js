// Estado y persistencia: localStorage es la fuente principal; IndexedDB guarda una copia espejo.
import { claveFecha } from './logica/fechas.js';
import { recordatoriosPorHorario, TIPOS } from './logica/recordatorios.js';
import { xpConPlan } from './logica/pro.js';
import { TEMAS, TEMAS_PRO } from './logica/niveles.js';
import { claveRespaldo, fechaDeClave, sobrantes } from './logica/respaldos.js';

const CLAVE = 'kyzen';
export const VERSION_ESTADO = 5;

export const HABITOS = [
  { id: 'biblia', nombre: 'Tiempo espiritual / Leer Biblia', icono: '📖', xp: 40, pilar: 'espiritual' },
  { id: 'entrenar', nombre: 'Entrenar', icono: '💪', xp: 40, pilar: 'salud' },
  { id: 'agua', nombre: 'Beber agua', icono: '💧', xp: 20, pilar: 'salud' },
  { id: 'bateria', nombre: 'Practicar batería', icono: '🥁', xp: 30, pilar: 'musica' },
  { id: 'estudiar', nombre: 'Estudiar', icono: '🎓', xp: 40, pilar: 'estudio' },
  { id: 'proyectos', nombre: 'Trabajar en proyectos', icono: '🚀', xp: 30, pilar: 'finanzas' },
  { id: 'dormir', nombre: 'Dormir 8 horas', icono: '🌙', xp: 20, pilar: 'mental' },
  { id: 'finanzas', nombre: 'Registrar mis gastos', icono: '💰', xp: 20, pilar: 'finanzas' },
];
const HABITOS_BASE = HABITOS.slice(0, 6);
const SUPLEMENTOS = [
  { id: 'proteina', nombre: 'Proteína en polvo' },
  { id: 'omega3', nombre: 'Omega 3' },
  { id: 'multi', nombre: 'Multivitamínico' },
];

// Respuestas escritas por el usuario al elegir "Otro".
const TEXTOS_OTRO = ['sexoOtro', 'complexionOtro', 'objetivoOtro', 'entornoOtro', 'horarioOtro', 'restriccionesOtro', 'lesionOtro'];
const RESTRICCIONES = ['vegetariana', 'sin-lacteos', 'sin-gluten', 'sin-cacahuate', 'sin-mariscos', 'rodilla', 'hombro', 'espalda'];

export const estadoInicial = () => ({
  version: VERSION_ESTADO,
  modificado: 0,
  perfil: { nombre: 'Invitado', peso: null, estatura: null, edad: null, sexo: 'h', complexion: 'media', objetivo: 'disciplina', entorno: 'ambos', diasSemana: 3, foto: null, actividad: 'moderada', metaAgua: 8,
    horario: 'tarde', restricciones: [], ...Object.fromEntries(TEXTOS_OTRO.map((k) => [k, ''])) },
  alimentacion: { gustos: [], gustosOtro: '', evita: '', despensa: [], despensaOtro: '', presupuesto: 'medio', presupuestoOtro: '' },
  bienvenida: { completada: false, paso: 1 },
  recordatorios: recordatoriosPorHorario('tarde'),
  ajustes: { tema: null, sonidoAviso: 'campana', creador: false, notificaciones: true, camara: false, ambiente: 'lluvia' },
  habitos: structuredClone(HABITOS.filter((h) => ['entrenar', 'agua'].includes(h.id))), // punto de partida; se eligen en la bienvenida
  suplementos: structuredClone(SUPLEMENTOS),
  entrenos: [],
  propios: [],
  apuntes: [],
  capsulas: [],
  metas: [],
  fuerza: { elegidos: [] },
  super: [],
  dias: {},
});

const esObjeto = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
const texto = (v, max = 200) => String(v ?? '').slice(0, max);
const numero = (v, min, max, porDefecto = null) => {
  if (v === null || v === undefined || v === '') return porDefecto;
  const n = Number(v);
  return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : porDefecto;
};
const opcion = (v, validas, porDefecto) => (validas.includes(v) ? v : porDefecto);
// RegExp.test convierte undefined en "undefined": solo se aceptan textos reales.
const ID = { test: (v) => typeof v === 'string' && /^[\w-]{1,60}$/.test(v) };
const FECHA = { test: (v) => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v) };
const HORA = { test: (v) => typeof v === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(v) };
const ETIQUETAS_ID = ['gym', 'comida', 'agua', 'estudio', 'personal'];
const lista = (v) => (Array.isArray(v) ? v.filter(esObjeto) : []);
/** Al llegar de una versión sin rangos: los 3 ejercicios que más días se han entrenado. */
function masEntrenados(entrenos) {
  const dias = {};
  for (const e of entrenos) for (const id of new Set(e.series.map((s) => s.ejercicioId))) dias[id] = (dias[id] ?? 0) + 1;
  return Object.keys(dias).sort((a, b) => dias[b] - dias[a]).slice(0, 3);
}
const mapa = (v, valido) => Object.fromEntries(Object.entries(esObjeto(v) ? v : {}).filter(([k, x]) => ID.test(k) && valido(x)));

/** Reconstruye un estado seguro a partir de datos guardados o importados. Lanza si no es de KYZEN. */
export function normalizar(crudo) {
  if (!esObjeto(crudo) || !esObjeto(crudo.perfil) || !esObjeto(crudo.dias)) throw new Error('El archivo no es un respaldo de KYZEN.');
  if (Number(crudo.version) > VERSION_ESTADO) throw new Error('El respaldo es de una versión más nueva de KYZEN. Actualiza la app primero.');
  const base = estadoInicial();
  const v1 = !(Number(crudo.version) >= 2);
  const p = crudo.perfil;
  const a = esObjeto(crudo.ajustes) ? crudo.ajustes : {};
  const b = esObjeto(crudo.bienvenida) ? crudo.bienvenida : {};
  const r = esObjeto(crudo.recordatorios) ? crudo.recordatorios : {};
  const al = esObjeto(crudo.alimentacion) ? crudo.alimentacion : {};
  const ids = (v) => [...new Set((Array.isArray(v) ? v : []).filter((x) => ID.test(x)))].slice(0, 100);
  const dias = {};
  for (const [fecha, d] of Object.entries(crudo.dias)) {
    if (!FECHA.test(fecha) || !esObjeto(d)) continue;
    const c = esObjeto(d.checkin) ? d.checkin : null;
    const xp = {};
    for (const [k, v] of Object.entries(esObjeto(d.xp) ? d.xp : {})) {
      const n = numero(v, 0, 500, 0);
      if (/^[\w:-]{1,80}$/.test(k) && n > 0) xp[k] = n;
    }
    dias[fecha] = {
      xp,
      habitos: mapa(d.habitos, (v) => v === 'hecho' || v === 'saltado'),
      checkin: c && {
        animo: numero(c.animo, 1, 5, 3),
        pilares: Object.fromEntries(Object.entries(mapa(c.pilares, (v) => Number.isFinite(v))).map(([k, v]) => [k, numero(v, 0, 10, 0)])),
        reflexion: texto(c.reflexion, 5000),
      },
      comidas: lista(d.comidas).map((x) => ({
        id: ID.test(x.id) ? x.id : nuevoId(), nombre: texto(x.nombre, 120), kcal: numero(x.kcal, 0, 9999, 0),
        proteina: numero(x.proteina, 0, 999, 0), momento: opcion(x.momento, ['desayuno', 'comida', 'cena', 'snack'], 'comida'), foto: ID.test(x.foto) ? x.foto : null,
      })),
      agua: numero(d.agua, 0, 40, 0),
      suplementos: mapa(d.suplementos, (v) => v === true),
      sueno: numero(d.sueno, 0, 24),
      energia: opcion(d.energia, ['supervivencia', 'normal', 'guerra'], null),
      reto: esObjeto(d.reto) && ID.test(d.reto.id) ? { id: d.reto.id, hecho: d.reto.hecho === true } : null,
      enfoque: numero(d.enfoque, 0, 1440, 0),
      descarga: d.descarga === true,
      escudo: d.escudo === true,
      usos: { analisis: numero(d.usos?.analisis, 0, 9999, 0), alacena: numero(d.usos?.alacena, 0, 9999, 0) },
      pausas: numero(d.pausas, 0, 99, 0),
      avisos: Object.fromEntries(Object.entries(esObjeto(d.avisos) ? d.avisos : {}).filter(([k, v]) => /^((p:[\w-]{1,60}|[a-z]+)@\d\d:\d\d|capsula:[\w-]{1,60})$/.test(k) && v === true)),
    };
  }
  const entrenos = lista(crudo.entrenos).filter((e) => FECHA.test(e.fecha)).map((e) => ({
    id: ID.test(e.id) ? e.id : nuevoId(), fecha: e.fecha, entorno: opcion(e.entorno, ['gym', 'casa'], 'gym'),
    series: lista(e.series).filter((s) => ID.test(s.ejercicioId)).map((s) => ({
      ejercicioId: s.ejercicioId, reps: Math.round(numero(s.reps, 1, 1000, 1)), peso: numero(s.peso, 0, 1000, 0), rpe: numero(s.rpe, 1, 10, 8),
    })),
  }));
  return {
    version: VERSION_ESTADO,
    modificado: numero(crudo.modificado, 0, Number.MAX_SAFE_INTEGER, 0),
    perfil: {
      nombre: texto(p.nombre, 40).trim() || 'Invitado', peso: numero(p.peso, 25, 350), estatura: numero(p.estatura, 100, 250), edad: numero(p.edad, 10, 110),
      sexo: opcion(p.sexo, ['h', 'm', 'otro'], 'h'), objetivo: opcion(p.objetivo, ['volumen', 'definicion', 'mantenimiento', 'disciplina', 'otro'], 'mantenimiento'),
      complexion: opcion(p.complexion, ['delgada', 'media', 'robusta', 'otro'], 'media'), entorno: opcion(p.entorno, ['casa', 'gym', 'ambos', 'otro'], 'ambos'), diasSemana: Math.round(numero(p.diasSemana, 1, 7, 3)),
      actividad: opcion(p.actividad, ['ligera', 'moderada', 'alta'], 'moderada'), metaAgua: numero(p.metaAgua, 1, 20, 8), foto: ID.test(p.foto) ? p.foto : null,
      horario: opcion(p.horario, ['manana', 'tarde', 'noche', 'otro'], 'tarde'), restricciones: ids(p.restricciones).filter((x) => RESTRICCIONES.includes(x)),
      ...Object.fromEntries(TEXTOS_OTRO.map((k) => [k, texto(p[k])])),
    },
    alimentacion: {
      gustos: ids(al.gustos), gustosOtro: texto(al.gustosOtro, 300), evita: texto(al.evita, 300), despensa: ids(al.despensa), despensaOtro: texto(al.despensaOtro, 300),
      presupuesto: opcion(al.presupuesto, ['bajo', 'medio', 'libre', 'otro'], 'medio'), presupuestoOtro: texto(al.presupuestoOtro),
    },
    // Quien ya usaba la versión 1 conserva acceso a todo y no repite la bienvenida.
    bienvenida: { completada: v1 || b.completada === true, // En la versión 2 el paso 4 eran los hábitos; ahora es la comida, así que se retoma ahí.
      paso: Math.round(numero(b.paso, 1, Number(crudo.version) >= 3 ? 6 : 4, 1)) },
    recordatorios: {
      activos: r.activos !== false,
      ...Object.fromEntries(TIPOS.map((t) => {
        const x = esObjeto(r[t]) ? r[t] : base.recordatorios[t];
        const horas = (Array.isArray(x.horas) ? x.horas : []).filter((h) => /^([01]\d|2[0-3]):[0-5]\d$/.test(h)).slice(0, 12);
        return [t, { activo: x.activo !== false, horas: horas.length === base.recordatorios[t].horas.length ? horas : base.recordatorios[t].horas }];
      })),
    },
    ajustes: {
      creador: v1 || a.creador === true,
      tema: opcion(a.tema, [...TEMAS, ...TEMAS_PRO].map((t) => t.id), null),
      sonidoAviso: opcion(a.sonidoAviso, ['campana', 'pulso', 'silencio'], a.sonido === false ? 'silencio' : 'campana'), notificaciones: a.notificaciones !== false, camara: a.camara === true,
      ambiente: opcion(a.ambiente, ['lluvia', 'blanco', 'silencio'], 'lluvia'),
    },
    habitos: Array.isArray(crudo.habitos)
      ? lista(crudo.habitos).filter((h) => ID.test(h.id)).map((h) => ({ id: h.id, nombre: texto(h.nombre, 60), icono: texto(h.icono, 8), xp: numero(h.xp, 20, 40, 20), pilar: texto(h.pilar, 20) }))
      : structuredClone(HABITOS_BASE),
    suplementos: Array.isArray(crudo.suplementos)
      ? lista(crudo.suplementos).filter((s) => ID.test(s.id)).map((s) => ({ id: s.id, nombre: texto(s.nombre, 60) }))
      : base.suplementos,
    entrenos,
    fuerza: { elegidos: esObjeto(crudo.fuerza) ? ids(crudo.fuerza.elegidos).slice(0, 3) : masEntrenados(entrenos) },
    super: lista(crudo.super).filter((x) => texto(x.nombre).trim()).slice(0, 300).map((x) => ({ id: ID.test(x.id) ? x.id : nuevoId(), nombre: texto(x.nombre, 80), hecho: x.hecho === true })),
    propios: lista(crudo.propios).filter((x) => FECHA.test(x.fecha) && HORA.test(x.hora) && texto(x.titulo).trim()).map((x) => ({
      id: ID.test(x.id) ? x.id : nuevoId(), titulo: texto(x.titulo, 80), etiqueta: opcion(x.etiqueta, ETIQUETAS_ID, 'personal'), fecha: x.fecha, hora: x.hora,
      repetir: opcion(x.repetir, ['no', 'diario', 'laborables', 'semanal'], 'no'), activo: x.activo !== false,
    })),
    apuntes: lista(crudo.apuntes).filter((x) => texto(x.texto).trim()).map((x) => ({
      id: ID.test(x.id) ? x.id : nuevoId(), texto: texto(x.texto, 5000), etiqueta: opcion(x.etiqueta, ETIQUETAS_ID, 'personal'), creado: numero(x.creado, 0, 8e15, 0), editado: numero(x.editado, 0, 8e15, 0),
    })),
    capsulas: lista(crudo.capsulas).filter((x) => FECHA.test(x.creada) && FECHA.test(x.abre)).map((x) => ({ id: ID.test(x.id) ? x.id : nuevoId(), texto: texto(x.texto, 5000), creada: x.creada, abre: x.abre, abierta: x.abierta === true })),
    metas: lista(crudo.metas).filter((x) => FECHA.test(x.inicio) && FECHA.test(x.fin)).slice(0, 50).map((x) => ({
      id: ID.test(x.id) ? x.id : nuevoId(), titulo: texto(x.titulo, 80), inicio: x.inicio, fin: x.fin,
      hitos: lista(x.hitos).slice(0, 100).map((h) => ({ id: ID.test(h.id) ? h.id : nuevoId(), texto: texto(h.texto, 120), hecho: h.hecho === true })),
    })),
    dias,
  };
}

// ---------- IndexedDB (copia espejo) ----------
let bd;
function abrirBD() {
  bd ??= new Promise((ok, mal) => {
    const r = indexedDB.open(CLAVE, 1);
    r.onupgradeneeded = () => r.result.createObjectStore('copias');
    r.onsuccess = () => ok(r.result);
    r.onerror = () => mal(r.error);
  });
  return bd;
}
async function enBD(modo, accion) {
  const base = await abrirBD();
  return new Promise((ok, mal) => {
    const t = base.transaction('copias', modo);
    const r = accion(t.objectStore('copias'));
    t.oncomplete = () => ok(r.result);
    t.onerror = t.onabort = () => mal(t.error);
  });
}

// ---------- Cuentas y API ----------
// Las cuentas separan perfiles en este dispositivo. No cifran los datos.
const CLAVE_CUENTAS = 'kyzen-cuentas';
export let cuentas = { modificado: 0, activa: null, pro: null, lista: [] };
export let estado = estadoInicial();
export const avisos = { alFallar: () => {}, alCambiarFuera: () => {} };
/** KYZEN PRO pertenece a este dispositivo: vale para todas sus cuentas y no viaja en el respaldo. */
export const esPro = () => cuentas.pro !== null;
export const cambiarPro = (activo) => { cuentas.pro = activo ? { desde: claveFecha() } : null; guardarPunto(); return guardarCuentas(); };
/** XP que da una acción según el plan. */
export const xpDe = (cantidad) => xpConPlan(cantidad, esPro());
export const sesion = () => cuentas.lista.find((c) => c.id === cuentas.activa) ?? null;
const claveEstado = (id) => `${CLAVE}:${id}`;

/** Un perfil abierto no pide contraseña, llave del dispositivo ni Google. */
export const abierta = (c) => !c.hash && !c.llave && !c.google;
const B64U = { test: (v) => typeof v === 'string' && /^[\w-]{16,4000}$/.test(v) };
function llaveValida(l) {
  if (!esObjeto(l)) return null;
  // Una llave ilegible sigue cerrando el perfil: nunca se abre por un dato dañado.
  if (l.tipo === 'nativa') return { tipo: 'nativa' };
  return { tipo: 'web', id: B64U.test(l.id) ? l.id : '', publica: B64U.test(l.publica) ? l.publica : '', alg: l.alg === -257 ? -257 : -7 };
}

function normalizarCuentas(c) {
  if (!esObjeto(c) || !Array.isArray(c.lista)) throw new Error('Registro de cuentas ilegible');
  return {
    modificado: numero(c.modificado, 0, Number.MAX_SAFE_INTEGER, 0), activa: typeof c.activa === 'string' ? c.activa : null,
    pro: esObjeto(c.pro) && FECHA.test(c.pro.desde) ? { desde: c.pro.desde } : null,
    lista: lista(c.lista).filter((x) => ID.test(x.id)).map((x) => ({
      id: x.id, nombre: texto(x.nombre, 40), usuario: texto(x.usuario, 120), invitado: x.invitado === true,
      sal: typeof x.sal === 'string' ? x.sal : '', hash: typeof x.hash === 'string' ? x.hash : '', llave: llaveValida(x.llave),
      google: esObjeto(x.google) && typeof x.google.sub === 'string' && x.google.sub ? { sub: texto(x.google.sub, 255) } : null,
    })),
  };
}

/** Lee la versión más reciente entre localStorage y su copia en IndexedDB. Devuelve null si no hay ninguna. */
async function leer(claveLocal, claveBD, validar) {
  let local = null;
  let espejo = null;
  const crudo = localStorage.getItem(claveLocal);
  if (crudo) {
    try { local = validar(JSON.parse(crudo)); } catch (e) {
      // Nunca se pisa un dato ilegible: se aparta para poder rescatarlo.
      localStorage.setItem(`${claveLocal}-danado-${Date.now()}`, crudo);
      console.warn('KYZEN: dato local ilegible, se intentará la copia.', e);
    }
  }
  try {
    // Con datos locales válidos no se retrasa el arranque por una base lenta; sin ellos se espera más, porque la copia puede ser la única.
    const limite = new Promise((_, mal) => { setTimeout(() => mal(new Error('IndexedDB tardó demasiado')), local ? 1500 : 10000); });
    const c = await Promise.race([enBD('readonly', (s) => s.get(claveBD)), limite]);
    if (c) espejo = validar(JSON.parse(c));
  } catch (e) { console.warn('KYZEN: sin copia espejo.', e); }
  if (espejo && (!local || espejo.modificado > local.modificado)) {
    try { localStorage.setItem(claveLocal, JSON.stringify(espejo)); } catch { /* sigue disponible en la copia */ }
    return espejo;
  }
  return local;
}

function escribir(claveLocal, claveBD, dato) {
  dato.modificado = Date.now();
  const json = JSON.stringify(dato);
  let guardado = true;
  try { localStorage.setItem(claveLocal, json); } catch { guardado = false; }
  const copia = enBD('readwrite', (s) => s.put(json, claveBD)).catch(() => { if (!guardado) avisos.alFallar(); });
  // Ya guardado en localStorage, una base que no contesta no detiene la app; la copia sigue en curso.
  return guardado ? Promise.race([copia, new Promise((ok) => { setTimeout(ok, 3000); })]) : copia;
}
export const guardar = () => (sesion() ? escribir(claveEstado(cuentas.activa), `estado:${cuentas.activa}`, estado) : Promise.resolve());
export const guardarCuentas = () => escribir(CLAVE_CUENTAS, 'cuentas', cuentas);

/** Activa una cuenta y carga sus datos. */
export async function activar(id) {
  const guardado = await leer(claveEstado(id), `estado:${id}`, normalizar);
  cuentas.activa = id;
  estado = guardado ?? { ...estadoInicial(), perfil: { ...estadoInicial().perfil, nombre: sesion().nombre } };
  guardarPunto();
  await guardarCuentas();
}

/** Registra una cuenta nueva con un estado vacío y la deja activa. */
export async function agregarCuenta(cuenta, inicial = estadoInicial()) {
  cuentas.lista.push(cuenta);
  cuentas.activa = cuenta.id;
  estado = inicial;
  estado.perfil.nombre = cuenta.nombre;
  await Promise.all([guardar(), guardarCuentas()]);
}

export async function cargar() {
  const registro = await leer(CLAVE_CUENTAS, 'cuentas', normalizarCuentas);
  if (registro) {
    cuentas = registro;
    if (sesion()) await activar(cuentas.activa);
  } else {
    // Datos de la versión 1, cuando no había cuentas: se adoptan tal cual.
    const previo = await leer(CLAVE, 'estado', normalizar);
    if (previo) await agregarCuenta({ id: 'local', nombre: previo.perfil.nombre, usuario: '', invitado: false, sal: '', hash: '' }, previo);
  }
  navigator.storage?.persist?.().catch(() => {});
  addEventListener('storage', (e) => {
    if (e.key === CLAVE_CUENTAS && e.newValue) {
      // Otra pestaña cambió de sesión: se recarga solo si afecta a la cuenta abierta aquí.
      try { const n = JSON.parse(e.newValue); if (n.activa !== cuentas.activa || !!n.pro !== esPro()) location.reload(); } catch { /* a medio escribir */ }
      return;
    }
    if (!sesion() || e.key !== claveEstado(cuentas.activa) || !e.newValue) return;
    try { estado = normalizar(JSON.parse(e.newValue)); avisos.alCambiarFuera(); } catch { /* otra pestaña a medio escribir */ }
  });
}

export const nuevoId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);

/** Devuelve el día (creándolo si falta) con todos sus campos. */
export function dia(fecha = claveFecha()) {
  const vacio = { xp: {}, habitos: {}, checkin: null, comidas: [], agua: 0, suplementos: {}, sueno: null, descarga: false, escudo: false, usos: { analisis: 0, alacena: 0 }, energia: null, reto: null, enfoque: 0, pausas: 0, avisos: {} };
  // Se completa el mismo objeto: devolver una copia haría perder cambios entre dos llamadas seguidas.
  const d = (estado.dias[fecha] ??= {});
  return Object.assign(d, { ...vacio, ...d });
}

/** Suma XP una sola vez por clave y día. Devuelve lo ganado realmente. */
export function darXP(clave, cantidad, fecha = claveFecha()) {
  const d = dia(fecha);
  if (d.xp[clave]) return 0;
  d.xp[clave] = xpDe(cantidad);
  return d.xp[clave];
}
export function quitarXP(clave, fecha = claveFecha()) { delete dia(fecha).xp[clave]; }

export function exportar() {
  return JSON.stringify({ app: 'KYZEN', exportado: new Date().toISOString(), ...estado }, null, 2);
}

// ---------- Respaldos automáticos (PRO): un punto por día en este dispositivo ----------
/** Guarda cómo estaba todo al empezar el día. No retrasa ni interrumpe nada si falla. */
export async function guardarPunto() {
  if (!esPro() || !sesion() || !estado.bienvenida.completada) return;
  const { id } = sesion();
  const clave = claveRespaldo(id, claveFecha());
  const json = JSON.stringify(estado);
  try {
    const claves = await enBD('readonly', (s) => s.getAllKeys());
    if (claves.includes(clave)) return;
    await enBD('readwrite', (s) => s.put(json, clave));
    for (const k of sobrantes([...claves, clave], id)) await enBD('readwrite', (s) => s.delete(k));
  } catch (e) { console.warn('KYZEN: sin respaldo automático.', e); }
}
/** Fechas con respaldo automático de esta cuenta, de la más reciente a la más antigua. */
export async function puntos() {
  const { id } = sesion();
  return (await enBD('readonly', (s) => s.getAllKeys())).map((k) => fechaDeClave(k, id)).filter(Boolean).sort().reverse();
}
export const leerPunto = (fecha) => enBD('readonly', (s) => s.get(claveRespaldo(sesion().id, fecha)));

/** Sustituye el estado por el del respaldo. */
export function importar(json) {
  let crudo;
  try { crudo = JSON.parse(json); } catch { throw new Error('El archivo no es un JSON válido.'); }
  estado = normalizar(crudo);
  guardar();
}
