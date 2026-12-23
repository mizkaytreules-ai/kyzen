// Único puente con la app de Android (Capacitor). En la web, `esNativa` es false y nada de esto actúa.
const cap = globalThis.Capacitor;
export const esNativa = cap?.isNativePlatform?.() === true;
const llamar = (plugin, metodo, opciones = {}) => cap.nativePromise(plugin, metodo, opciones);
const conLimite = (promesa, ms) => { let t; return Promise.race([promesa, new Promise((_, mal) => { t = setTimeout(() => mal(new Error('Android no contestó')), ms); })]).finally(() => clearTimeout(t)); };
/** Para llamadas que no esperan al usuario. El puente puede perder la respuesta de un mensaje enviado al cargar la página: se repite. */
async function insistir(plugin, metodo, opciones) {
  for (let i = 1; ; i++) {
    try { return await conLimite(llamar(plugin, metodo, opciones), i * 1500); } catch (e) { if (i === 5) throw e; }
  }
}
const AVISOS = 'LocalNotifications';
// En Android el sonido pertenece al canal y no puede cambiarse después: hay un canal por sonido.
const CANALES = { campana: 'Campana suave', pulso: 'Pulso energético', silencio: 'Silencio' };
const canal = (sonido) => `kyzen-${CANALES[sonido] ? sonido : 'campana'}`;

// ---------- Permiso de notificaciones ----------
let permiso = 'default';
const anotar = ({ display }) => { permiso = { granted: 'granted', denied: 'denied' }[display] ?? 'default'; return permiso; };
/** Equivale a Notification.permission. */
export const permisoNativo = () => permiso;
export const pedirPermisoNativo = async () => anotar(await llamar(AVISOS, 'requestPermissions'));

/** Se llama una vez al arrancar. La app no debe esperarla para dibujarse. `alTocar(ruta)` corre al abrir una notificación. */
export async function prepararNativo(alTocar) {
  if (!esNativa) return;
  try {
    anotar(await insistir(AVISOS, 'checkPermissions'));
    for (const [id, nombre] of Object.entries(CANALES)) {
      const mudo = id === 'silencio';
      await insistir(AVISOS, 'createChannel', { id: canal(id), name: `Avisos: ${nombre}`, description: 'Recordatorios, cápsulas y sesiones de enfoque', importance: mudo ? 2 : 4, visibility: 1, vibration: !mudo, ...(mudo ? {} : { sound: `${id}.wav` }) });
    }
    insistir(AVISOS, 'deleteChannel', { id: 'recordatorios' }).catch(() => {}); // el canal único de la versión 3
    cap.nativeCallback(AVISOS, 'addListener', { eventName: 'localNotificationActionPerformed' }, (e) => { const ruta = e?.notification?.extra?.ruta; if (ruta) alTocar(ruta); });
  } catch (e) { console.warn('KYZEN: avisos nativos no disponibles.', e); }
}

// ---------- Avisos programados: suenan aunque KYZEN esté cerrada ----------
let programados = null; // id → { huella, fecha } de lo que ya tiene Android
let enCurso = Promise.resolve();
const aNativo = (a, exacto, sonido) => ({ id: a.id, title: a.titulo, body: a.texto, channelId: canal(sonido), extra: { ruta: a.ruta }, isExactNotification: exacto, ...(a.fecha ? { schedule: { at: new Date(a.fecha).toISOString(), allowWhileIdle: true } } : {}) });

/** Deja en Android exactamente la lista dada, enviando solo lo que cambió. */
export function sincronizarNativo(lista, sonido) {
  enCurso = enCurso.then(async () => {
    if (permiso !== 'granted') return;
    if (!programados) {
      const { notifications } = await insistir(AVISOS, 'getPending');
      programados = new Map(notifications.map((n) => [n.id, { fecha: Infinity }]));
    }
    const nuevos = new Map(lista.map((a) => [a.id, { huella: `${sonido}${JSON.stringify(a)}`, fecha: a.fecha }]));
    // Los que ya sonaron no se cancelan: eso los quitaría de la barra de notificaciones.
    const sobran = [...programados].filter(([id, n]) => !nuevos.has(id) && n.fecha > Date.now()).map(([id]) => id);
    if (sobran.length) await insistir(AVISOS, 'cancel', { notifications: sobran.map((id) => ({ id })) });
    const faltan = lista.filter((a) => programados.get(a.id)?.huella !== nuevos.get(a.id).huella);
    if (faltan.length) {
      // Sin permiso de alarma exacta se programa aproximado, en vez de abrir los ajustes en cada cambio.
      const exacto = (await insistir(AVISOS, 'checkExactNotificationSetting')).exact_alarm === 'granted';
      await insistir(AVISOS, 'schedule', { notifications: faltan.map((a) => aNativo(a, exacto, sonido)) });
    }
    programados = nuevos;
  }).catch((e) => { programados = null; console.warn('KYZEN: no se pudieron programar los avisos.', e); });
  return enCurso;
}
export const avisarYa = (a) => llamar(AVISOS, 'schedule', { notifications: [aNativo({ id: 2, ...a }, false, a.sonido)] });

// ---------- Archivos ----------
const enBase64 = (blob) => new Promise((ok, mal) => { const l = new FileReader(); l.onload = () => ok(l.result.split(',')[1]); l.onerror = () => mal(l.error); l.readAsDataURL(blob); });
/** Entrega un archivo al usuario. En Android lo guarda en Documentos/KYZEN y abre Compartir. Devuelve dónde quedó. */
export async function entregarArchivo(nombre, blob) {
  if (!esNativa) {
    const url = URL.createObjectURL(blob);
    Object.assign(document.createElement('a'), { href: url, download: nombre }).click();
    setTimeout(() => URL.revokeObjectURL(url), 10000);
    return '';
  }
  const data = await enBase64(blob);
  let lugar = '';
  try { await llamar('Filesystem', 'writeFile', { path: `KYZEN/${nombre}`, data, directory: 'DOCUMENTS', recursive: true }); lugar = 'Documentos/KYZEN'; } catch { /* queda Compartir */ }
  const { uri } = await llamar('Filesystem', 'writeFile', { path: nombre, data, directory: 'CACHE' });
  // Cancelar Compartir no es un error. No se espera: la hoja del sistema puede quedar abierta.
  llamar('Share', 'share', { title: nombre, files: [uri], dialogTitle: 'Guardar o compartir' }).catch(() => {});
  return lugar;
}

/** Hoja de compartir de Android con texto y enlace. */
export const compartirNativo = ({ title, text, url }) => llamar('Share', 'share', { title, text, dialogTitle: `Compartir ${title}`, ...(url ? { url } : {}) });

// ---------- Bloqueo del teléfono (huella, rostro o PIN) ----------
export const biometriaDisponible = () => insistir('Biometria', 'disponible');
/** Pide la huella, el rostro o el PIN del teléfono. Lanza si se cancela. */
export const pedirBiometria = (titulo) => llamar('Biometria', 'pedir', { titulo });

let barras = null;
/** Barras del sistema con el fondo del tema y sus iconos claros u oscuros según haga falta. */
export function pintarBarras(fondo) {
  if (!esNativa || fondo === barras) return;
  barras = fondo;
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(fondo.slice(i, i + 2), 16));
  llamar('SystemBars', 'setStyle', { style: r * 0.3 + g * 0.6 + b * 0.1 < 128 ? 'DARK' : 'LIGHT' }).catch(() => {});
  llamar('Barras', 'fondo', { color: fondo }).catch(() => {});
}
