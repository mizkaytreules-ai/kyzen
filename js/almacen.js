// Estado y persistencia: localStorage es la fuente principal; IndexedDB guarda una copia espejo.
import { claveFecha } from './logica/fechas.js';

const CLAVE = 'kyzen';
export const VERSION_ESTADO = 1;

const HABITOS = [
  { id: 'biblia', nombre: 'Tiempo espiritual / Leer Biblia', icono: '📖', xp: 40, pilar: 'espiritual' },
  { id: 'entrenar', nombre: 'Entrenar', icono: '💪', xp: 40, pilar: 'salud' },
  { id: 'agua', nombre: 'Beber agua', icono: '💧', xp: 20, pilar: 'salud' },
  { id: 'bateria', nombre: 'Practicar batería', icono: '🥁', xp: 30, pilar: 'musica' },
  { id: 'estudiar', nombre: 'Estudiar', icono: '🎓', xp: 40, pilar: 'estudio' },
  { id: 'proyectos', nombre: 'Trabajar en proyectos', icono: '🚀', xp: 30, pilar: 'finanzas' },
];
const SUPLEMENTOS = [
  { id: 'proteina', nombre: 'Proteína en polvo' },
  { id: 'omega3', nombre: 'Omega 3' },
  { id: 'multi', nombre: 'Multivitamínico' },
];

export const estadoInicial = () => ({
  version: VERSION_ESTADO,
  modificado: 0,
  perfil: { nombre: 'Miza', peso: null, estatura: null, edad: null, sexo: 'h', objetivo: 'volumen', actividad: 'moderada', metaAgua: 8 },
  ajustes: { tema: null, sonido: true, geminiKey: '', geminiModelo: 'gemini-2.5-flash' },
  habitos: structuredClone(HABITOS),
  suplementos: structuredClone(SUPLEMENTOS),
  entrenos: [],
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
const ID = /^[\w-]{1,60}$/;
const FECHA = /^\d{4}-\d{2}-\d{2}$/;
const lista = (v) => (Array.isArray(v) ? v.filter(esObjeto) : []);
const mapa = (v, valido) => Object.fromEntries(Object.entries(esObjeto(v) ? v : {}).filter(([k, x]) => ID.test(k) && valido(x)));

/** Reconstruye un estado seguro a partir de datos guardados o importados. Lanza si no es de KYZEN. */
export function normalizar(crudo) {
  if (!esObjeto(crudo) || !esObjeto(crudo.perfil) || !esObjeto(crudo.dias)) throw new Error('El archivo no es un respaldo de KYZEN.');
  if (Number(crudo.version) > VERSION_ESTADO) throw new Error('El respaldo es de una versión más nueva de KYZEN. Actualiza la app primero.');
  const base = estadoInicial();
  const p = crudo.perfil;
  const a = esObjeto(crudo.ajustes) ? crudo.ajustes : {};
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
        proteina: numero(x.proteina, 0, 999, 0), momento: opcion(x.momento, ['desayuno', 'comida', 'cena', 'snack'], 'comida'),
      })),
      agua: numero(d.agua, 0, 40, 0),
      suplementos: mapa(d.suplementos, (v) => v === true),
      sueno: numero(d.sueno, 0, 24),
      descarga: d.descarga === true,
      pausas: numero(d.pausas, 0, 99, 0),
    };
  }
  return {
    version: VERSION_ESTADO,
    modificado: numero(crudo.modificado, 0, Number.MAX_SAFE_INTEGER, 0),
    perfil: {
      nombre: texto(p.nombre, 40).trim() || 'Miza', peso: numero(p.peso, 25, 350), estatura: numero(p.estatura, 100, 250), edad: numero(p.edad, 10, 110),
      sexo: opcion(p.sexo, ['h', 'm'], 'h'), objetivo: opcion(p.objetivo, ['volumen', 'definicion', 'mantenimiento'], 'mantenimiento'),
      actividad: opcion(p.actividad, ['ligera', 'moderada', 'alta'], 'moderada'), metaAgua: numero(p.metaAgua, 1, 20, 8),
    },
    ajustes: {
      tema: opcion(a.tema, ['inicio', 'disciplina', 'profesional', 'crecimiento', 'imparable', 'elite'], null),
      sonido: a.sonido !== false, geminiKey: texto(a.geminiKey, 200),
      geminiModelo: /^[\w.-]{3,60}$/.test(a.geminiModelo) ? a.geminiModelo : base.ajustes.geminiModelo,
    },
    habitos: Array.isArray(crudo.habitos)
      ? lista(crudo.habitos).filter((h) => ID.test(h.id)).map((h) => ({ id: h.id, nombre: texto(h.nombre, 60), icono: texto(h.icono, 8), xp: numero(h.xp, 20, 40, 20), pilar: texto(h.pilar, 20) }))
      : base.habitos,
    suplementos: Array.isArray(crudo.suplementos)
      ? lista(crudo.suplementos).filter((s) => ID.test(s.id)).map((s) => ({ id: s.id, nombre: texto(s.nombre, 60) }))
      : base.suplementos,
    entrenos: lista(crudo.entrenos).filter((e) => FECHA.test(e.fecha)).map((e) => ({
      id: ID.test(e.id) ? e.id : nuevoId(), fecha: e.fecha, entorno: opcion(e.entorno, ['gym', 'casa'], 'gym'),
      series: lista(e.series).filter((s) => ID.test(s.ejercicioId)).map((s) => ({
        ejercicioId: s.ejercicioId, reps: numero(s.reps, 1, 1000, 1), peso: numero(s.peso, 0, 1000, 0), rpe: numero(s.rpe, 1, 10, 8),
      })),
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

// ---------- API ----------
export let estado = estadoInicial();
export const avisos = { alFallar: () => {}, alCambiarFuera: () => {} };

export async function cargar() {
  let local = null;
  let espejo = null;
  const crudo = localStorage.getItem(CLAVE);
  if (crudo) {
    try { local = normalizar(JSON.parse(crudo)); } catch (e) {
      // Nunca se pisa un dato ilegible: se aparta para poder rescatarlo.
      localStorage.setItem(`${CLAVE}-danado-${Date.now()}`, crudo);
      console.warn('KYZEN: estado local ilegible, se intentará la copia.', e);
    }
  }
  try {
    // Con datos locales válidos no se retrasa el arranque por una base lenta; sin ellos se espera más, porque la copia puede ser la única.
    const limite = new Promise((_, mal) => { setTimeout(() => mal(new Error('IndexedDB tardó demasiado')), local ? 1500 : 10000); });
    const c = await Promise.race([enBD('readonly', (s) => s.get('estado')), limite]);
    if (c) espejo = normalizar(JSON.parse(c));
  } catch (e) { console.warn('KYZEN: sin copia espejo.', e); }
  estado = [local, espejo].filter(Boolean).sort((a, b) => b.modificado - a.modificado)[0] ?? estadoInicial();
  navigator.storage?.persist?.().catch(() => {});
  addEventListener('storage', (e) => {
    if (e.key !== CLAVE || !e.newValue) return;
    try { estado = normalizar(JSON.parse(e.newValue)); avisos.alCambiarFuera(); } catch { /* otra pestaña a medio escribir */ }
  });
}

export function guardar() {
  estado.modificado = Date.now();
  const json = JSON.stringify(estado);
  let guardado = true;
  try { localStorage.setItem(CLAVE, json); } catch { guardado = false; }
  enBD('readwrite', (s) => s.put(json, 'estado')).catch(() => { if (!guardado) avisos.alFallar(); });
}

export const nuevoId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);

/** Devuelve el día (creándolo si falta) con todos sus campos. */
export function dia(fecha = claveFecha()) {
  const vacio = { xp: {}, habitos: {}, checkin: null, comidas: [], agua: 0, suplementos: {}, sueno: null, descarga: false, pausas: 0 };
  return (estado.dias[fecha] = Object.assign(vacio, estado.dias[fecha]));
}

/** Suma XP una sola vez por clave y día. Devuelve lo ganado realmente. */
export function darXP(clave, cantidad, fecha = claveFecha()) {
  const d = dia(fecha);
  if (d.xp[clave]) return 0;
  d.xp[clave] = cantidad;
  return cantidad;
}
export function quitarXP(clave, fecha = claveFecha()) { delete dia(fecha).xp[clave]; }

export function exportar() {
  const copia = structuredClone(estado);
  delete copia.ajustes.geminiKey;
  return JSON.stringify({ app: 'KYZEN', exportado: new Date().toISOString(), ...copia }, null, 2);
}

/** Sustituye el estado por el del respaldo y conserva la API key de este dispositivo. */
export function importar(json) {
  let crudo;
  try { crudo = JSON.parse(json); } catch { throw new Error('El archivo no es un JSON válido.'); }
  const nuevo = normalizar(crudo);
  nuevo.ajustes.geminiKey = estado.ajustes.geminiKey;
  estado = nuevo;
  guardar();
}
