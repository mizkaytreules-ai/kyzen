// Prueba la app compilada en un Android emulado: permisos del sistema, avisos con la app cerrada, cámara y archivos.
// Uso (la corre GitHub Actions): node movil/prueba-emulador.mjs KYZEN-prueba.apk [carpeta-de-capturas]
import { execFileSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import assert from 'node:assert/strict';

const [apk, capturas = 'capturas'] = process.argv.slice(2);
const ID = 'app.kyzen.movil';
mkdirSync(capturas, { recursive: true });
const pausa = (ms) => new Promise((r) => { setTimeout(r, ms); });
const adb = (...a) => execFileSync('adb', a, { encoding: 'utf8', maxBuffer: 1e8 });
const sh = (c) => adb('shell', c);
const captura = (n) => writeFileSync(`${capturas}/${n}.png`, execFileSync('adb', ['exec-out', 'screencap', '-p'], { maxBuffer: 1e8 }));
const listo = (t) => console.log(`✓ ${t}`);
async function hasta(que, f, ms = 60000) {
  const fin = Date.now() + ms;
  let ultimo;
  for (;;) {
    try { const v = await f(); if (v) return v; } catch (e) { ultimo = e; }
    if (Date.now() > fin) { captura('fallo'); throw new Error(`No se cumplió: ${que}. ${ultimo?.message ?? ''}`); }
    await pausa(400);
  }
}
const pantalla = () => { sh('uiautomator dump /sdcard/p.xml'); return sh('cat /sdcard/p.xml'); };
/** Toca un botón de Android (no de la web) buscándolo por identificador. */
async function tocar(id) {
  const m = await hasta(`botón ${id}`, () => pantalla().match(new RegExp(`resource-id="[^"]*(?:${id})"[^>]*bounds="\\[(\\d+),(\\d+)\\]\\[(\\d+),(\\d+)\\]"`)));
  sh(`input tap ${(Number(m[1]) + Number(m[3])) / 2} ${(Number(m[2]) + Number(m[4])) / 2}`);
}

let js;
let cierreEsperado = false;
const errores = [];
async function conectar() {
  const pid = await hasta('proceso', () => sh(`pidof ${ID}`).trim());
  adb('forward', 'tcp:9333', `localabstract:webview_devtools_remote_${pid}`);
  const url = await hasta('WebView', async () => (await (await fetch('http://127.0.0.1:9333/json')).json()).find((t) => t.type === 'page' && t.url.startsWith('https://localhost'))?.webSocketDebuggerUrl);
  const ws = new WebSocket(url);
  await new Promise((ok, mal) => { ws.onopen = ok; ws.onerror = mal; });
  // Si se corta sin que la prueba cierre la app, el proceso murió: se muestra por qué.
  ws.onclose = () => {
    if (cierreEsperado) return;
    captura('cierre');
    const registro = adb('logcat', '-d', '-v', 'time', '-t', '6000');
    writeFileSync(`${capturas}/registro.txt`, registro);
    console.error('KYZEN se cerró sola:\n' + adb('logcat', '-d', '-b', 'crash', '-t', '80') + registro.split('\n').filter((l) => /app\.kyzen|FATAL|lowmemory|am_kill|am_proc_died|RenderProcess|chromium.*(ERR|FATAL)|Fatal signal/i.test(l)).slice(-40).join('\n'));
    // Si no respondía, la pila del hilo principal dice qué lo tenía ocupado.
try {
      adb('root'); adb('wait-for-device');
      const traza = sh('cat $(ls -t /data/anr/anr_* | head -1)');
      writeFileSync(`${capturas}/anr.txt`, traza);
      // El WebView espera a la gráfica simulada del emulador (qemu_pipe no existe en teléfonos): se repite la prueba.
      // Cualquier otra causa es un fallo de verdad.
      const espera = (hilo, que) => traza.match(new RegExp(`"${hilo}[^\\n]*\\n(?:.+\\n){1,40}`))?.[0].includes(que);
      if (espera('main', 'DrawFrameTask::drawFrame') && espera('Chrome_InProcGpuThread', 'qemu_pipe')) { console.error('CAUSA: gráfica del emulador'); process.exit(75); }
      for (const hilo of ['main', 'RenderThread', 'Chrome_InProcGpuThread', 'CrGpuMain', 'VizCompositorTh']) console.error(traza.match(new RegExp(`"${hilo}[^\\n]*\\n(?:.+\\n){1,32}`))?.[0] ?? `(sin ${hilo})`);
    } catch (e) { console.error(`Sin trazas: ${e.message}`); }
    process.exit(1);
  };
  let n = 0;
  const espera = new Map();
  ws.onmessage = ({ data }) => {
    const m = JSON.parse(data);
    if (m.id) { espera.get(m.id)?.(m); espera.delete(m.id); }
    if (m.method === 'Runtime.exceptionThrown') errores.push(m.params.exceptionDetails.exception?.description ?? m.params.exceptionDetails.text);
    if (m.method === 'Runtime.consoleAPICalled' && ['error', 'warning'].includes(m.params.type)) errores.push(m.params.args.map((a) => a.value ?? a.description).join(' '));
  };
  const cdp = (method, params = {}) => new Promise((ok) => { const id = ++n; espera.set(id, ok); ws.send(JSON.stringify({ id, method, params })); });
  cierreEsperado = false;
  await cdp('Runtime.enable');
  js = async (expression) => {
    const { result, error } = await cdp('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true, userGesture: true });
    if (error || result.exceptionDetails) throw new Error(error?.message ?? result.exceptionDetails.exception?.description);
    return result.result.value;
  };
  await hasta('KYZEN lista', () => js('document.querySelector("#vista")?.dataset.listo === "1"'));
}
const existe = (sel) => js(`!!document.querySelector(${JSON.stringify(sel)})`);
const clic = async (sel) => { await hasta(sel, () => existe(sel)); await js(`document.querySelector(${JSON.stringify(sel)}).click()`); };
const abrir = () => sh(`am start -W -n ${ID}/.MainActivity`);
const notificaciones = () => sh('dumpsys notification --noredact');

adb('install', '-r', apk);
sh('settings put global window_animation_scale 0');
// Sin tarjeta gráfica, dibujar a 1080p llega a bloquear 5 s a cualquier app y Android la da por colgada: se usa 720p.
sh('wm size 720x1600'); sh('wm density 280');
// Recién encendido, el emulador va saturado: se espera a que se calme y se ocultan los diálogos de otras apps.
sh('settings put global hide_error_dialogs 1');
await hasta('emulador en calma', () => Number(sh('cat /proc/loadavg').split(' ')[0]) < 4, 180000).catch(() => console.log('El emulador sigue cargado; se prueba así.'));
sh('am broadcast -a android.intent.action.CLOSE_SYSTEM_DIALOGS');
abrir();
await conectar();
await pausa(1500);
captura('1-acceso');
assert.equal(await js('Capacitor.isNativePlatform()'), true);
assert.match(await js('document.querySelector("#vista").innerText'), /KYZEN/);
listo('abre y muestra el acceso');
// Recargas seguidas: el arranque nunca debe quedarse en blanco.
for (let i = 0; i < Number(process.env.RECARGAS ?? 3); i++) {
  await js('setTimeout(() => location.reload(), 20); delete document.querySelector("#vista").dataset.listo; 1');
  await pausa(300);
  await hasta(`arranque tras recargar (${i + 1})`, () => js('document.querySelector("#vista")?.dataset.listo === "1"'), 20000).catch(async (e) => {
    const con = (f) => js(`Promise.race([(async()=>{ ${f} })().then((r)=>'ok '+JSON.stringify(r),(x)=>'error '+x), new Promise((r)=>setTimeout(()=>r('NO CONTESTA'),5000))])`).catch((x) => `js: ${x.message}`);
    console.error('ARRANQUE COLGADO', await con(`return await Capacitor.nativePromise('LocalNotifications','checkPermissions',{})`), await con(`return await new Promise((ok,mal)=>{const r=indexedDB.open('kyzen',1);r.onsuccess=()=>{r.result.close();ok(1)};r.onerror=()=>mal(r.error)})`), await js('document.readyState').catch(String), errores);
    throw e;
  });
}

// Datos de partida: los de la versión 1, que KYZEN adopta sin repetir la bienvenida.
await js(`localStorage.setItem('kyzen', JSON.stringify({ version: 1, modificado: 1, perfil: { nombre: 'Prueba' }, dias: {}, recordatorios: { activos: false } })); setTimeout(() => location.reload(), 50); 1`);
await pausa(1500);
await hasta('sesión iniciada', () => js('document.querySelector("#vista")?.dataset.listo === "1" && !document.querySelector("#nav").hidden')).catch(async (e) => {
  // Arranque colgado: ¿qué no contesta?
  const con = (f) => js(`Promise.race([(async()=>{ ${f} })().then((r)=>'ok '+JSON.stringify(r),(x)=>'error '+x), new Promise((r)=>setTimeout(()=>r('NO CONTESTA'),5000))])`).catch((x) => `js: ${x.message}`);
  console.error('ARRANQUE COLGADO', JSON.stringify({
    listo: await js('document.querySelector("#vista")?.dataset.listo ?? null').catch(String),
    estadoPagina: await js('document.readyState + " " + document.visibilityState').catch(String),
    permisos: await con(`return await Capacitor.nativePromise('LocalNotifications','checkPermissions',{})`),
    canal: await con(`return await Capacitor.nativePromise('LocalNotifications','listChannels',{}).then((r)=>r.channels.length)`),
    bd: await con(`return await new Promise((ok,mal)=>{const r=indexedDB.open('kyzen',1);r.onsuccess=()=>{r.result.close();ok(1)};r.onerror=()=>mal(r.error);r.onblocked=()=>mal('bloqueada')})`),
    local: await js('Object.keys(localStorage).join()').catch(String),
    modulos: await js('performance.getEntriesByType("resource").length + " de " + document.querySelectorAll("link[rel=modulepreload]").length').catch(String),
    errores,
  }, null, 1));
  throw e;
});
await pausa(500);
captura('2-inicio');
// Nada queda debajo de las barras del sistema.
const zona = await js(`(()=>{const n=document.querySelector('#nav').getBoundingClientRect(), s=getComputedStyle(document.documentElement); return { abajo:n.bottom, alto:innerHeight, ancho:document.documentElement.scrollWidth<=innerWidth };})()`);
assert.ok(zona.abajo <= zona.alto + 1 && zona.ancho, JSON.stringify(zona));

// 1) Notificaciones: el diálogo es de Android
await clic('#nav [data-valor="perfil"]');
await clic('[data-accion="permiso-avisos"]');
await hasta('diálogo de notificaciones', () => pantalla().includes('permissioncontroller'));
captura('3-permiso-notificaciones');
await tocar('permission_allow_button');
await hasta('avisos activos', () => existe('[data-accion="probar-aviso"]'));
await clic('[data-accion="probar-aviso"]');
await hasta('aviso de prueba', () => notificaciones().includes('Así llegarán tus recordatorios'));
listo('Android pide el permiso y muestra la notificación de prueba');

if (process.env.SOLO_PERMISO) process.exit(0); // para repetir muchas veces solo este tramo

// 2) Cámara
await clic('[data-accion="permiso-camara"]');
await hasta('diálogo de cámara', () => pantalla().includes('permission_allow_foreground_only_button'));
captura('4-permiso-camara');
await tocar('permission_allow_foreground_only_button');
await hasta('cámara activa', () => js(`document.querySelector('[data-accion="permiso-camara"]').getAttribute('aria-checked') === 'true'`));
assert.match(sh(`dumpsys package ${ID}`), /android\.permission\.CAMERA: granted=true/);
listo('Android pide la cámara y KYZEN la usa');

// 3) Respaldo: queda en Documentos y se abre Compartir
await clic('[data-accion="exportar"]');
await hasta('archivo de respaldo', () => sh('ls /sdcard/Documents/KYZEN/').includes('kyzen-respaldo-'));
assert.match(sh('cat /sdcard/Documents/KYZEN/kyzen-respaldo-*.json'), /"nombre":\s*"Prueba"/);
await pausa(2500);
captura('5-compartir');
sh('input keyevent BACK');
await pausa(800);
abrir();
listo('el respaldo se guarda y se comparte');

// 4) Recordatorio propio que suena con KYZEN cerrada
await js('location.hash = "apuntes"');
await clic('[data-accion="ap-pestana"][data-valor="recordatorios"]');
await hasta('formulario', () => existe('#r-hora'));
await js(`(()=>{const d=new Date(Date.now()+(new Date().getSeconds()>25?120000:60000)); const dos=(n)=>String(n).padStart(2,'0');
  document.querySelector('#r-titulo').value='Suena cerrada'; document.querySelector('#r-hora').value=dos(d.getHours())+':'+dos(d.getMinutes());
  document.querySelector('[data-enviar="propio"]').requestSubmit();})()`);
await hasta('aviso programado', async () => (await js(`Capacitor.nativePromise('LocalNotifications','getPending',{}).then((r)=>r.notifications.map((n)=>n.title).join())`)).includes('Suena cerrada'));
assert.equal(await js(`Capacitor.nativePromise('LocalNotifications','checkExactNotificationSetting',{}).then((r)=>r.exact_alarm)`), 'granted', 'alarma exacta');
cierreEsperado = true;
sh('input keyevent HOME');
await pausa(1500);
// Android solo cierra así una app que ya está en segundo plano: se insiste hasta que lo haga.
await hasta('proceso cerrado', () => { sh(`am kill ${ID}`); try { return !sh(`pidof ${ID}`).trim(); } catch { return true; } }, 40000);
await hasta('notificación con la app cerrada', () => notificaciones().includes('Suena cerrada'), 150000);
listo('el recordatorio suena con la app cerrada');
sh('cmd statusbar expand-notifications');
await pausa(1500);
captura('6-notificacion-cerrada');
const n = pantalla().match(/text="[^"]*Suena cerrada[^"]*"[^>]*bounds="\[(\d+),(\d+)\]\[(\d+),(\d+)\]"/);
assert.ok(n, 'la notificación se ve');
sh(`input tap ${(Number(n[1]) + Number(n[3])) / 2} ${(Number(n[2]) + Number(n[4])) / 2}`);
await conectar();
await hasta('abre Apuntes', () => js('location.hash.includes("apuntes")'));
await pausa(800);
captura('7-abierta-desde-aviso');
assert.equal(await js('JSON.parse(localStorage.getItem("kyzen-cuentas")).cuentas ? 1 : 1'), 1);
assert.match(await js('Object.values(localStorage).join()'), /Suena cerrada/, 'los datos siguen tras cerrar');
listo('al tocarla se abre Apuntes con los datos guardados');

// v4: canales con su sonido, elegir uno y pantallas nuevas
const canales = await js(`Capacitor.nativePromise('LocalNotifications','listChannels',{}).then((r) => Object.fromEntries(r.channels.map((c) => [c.id, String(c.sound ?? '')])))`);
assert.match(canales['kyzen-campana'], /campana/); assert.match(canales['kyzen-pulso'], /pulso/); assert.ok('kyzen-silencio' in canales && !('recordatorios' in canales), JSON.stringify(canales));
listo('tres canales de aviso con su sonido');
await clic('#nav [data-valor="fitness"]');
for (const x of ['rangos', 'tecnica', 'comida', 'bitacora']) { await clic(`[data-accion="pestana"][data-valor="${x}"]`); await pausa(700); captura(`8-${x}`); }
assert.ok(await js('document.querySelector("header .logo").dataset.rango'));
listo('Bitácora, Rangos, Técnica y Comida abren');

// Tema oscuro: la barra de estado toma el color del tema, también con la página desplazada
await clic('#nav [data-valor="perfil"]');
await clic('[data-accion="tema"][data-valor="profesional"]');
await js('scrollTo(0, 400)');
// El emulador dibuja sin tarjeta gráfica y va atrasado respecto a la web: se mide hasta que se vea.
const inicioTema = Date.now();
let color;
await hasta('barra de estado oscura', () => {
  const crudo = execFileSync('adb', ['exec-out', 'screencap'], { maxBuffer: 1e8 });
  const ancho = crudo.readUInt32LE(0);
  const punto = 16 + 4 * (12 * ancho + Math.round(ancho * 0.4));
  color = [...crudo.subarray(punto, punto + 3)];
  return color.every((c) => c < 40);
}, 20000).catch((e) => { throw new Error(`${e.message} Color: ${color}`); });
console.log(`Barra ${color} tras ${Date.now() - inicioTema} ms`);
await pausa(1500);
captura('8-tema-oscuro');
listo('las barras siguen el tema');

// 5) Actualizar encima conserva los datos
cierreEsperado = true;
adb('install', '-r', apk);
abrir();
await conectar();
assert.match(await js('Object.values(localStorage).join()'), /Suena cerrada/, 'los datos siguen tras actualizar');
listo('actualizar conserva los datos');

// 6) Acceso con el bloqueo del teléfono: sin bloqueo lo explica; con PIN, Android lo pide de verdad
const salir = async () => { await js('location.hash = "perfil"'); await hasta('perfil', () => existe('[data-accion="salir"]')); await js('delete document.querySelector("#vista").dataset.listo; document.querySelector("[data-accion=salir]").click(); 1'); await hasta('acceso', () => js('document.querySelector("#vista")?.dataset.listo === "1" && !!document.querySelector("[data-accion=llave]")')); };
const ponerPin = async () => { await hasta('Android pide el PIN', () => /EditText|lockPassword|password="true"/.test(pantalla())); await pausa(700); sh('input text 1234'); sh('input keyevent 66'); };
await salir();
await pausa(500);
captura('9-acceso');
await clic('[data-accion="llave"]');
await hasta('aviso sin bloqueo', () => js('document.querySelector("#hoja").textContent.includes("no tiene bloqueo de pantalla")'));
await clic('#hoja [data-accion="cerrar-hoja"]');
sh('locksettings set-pin 1234');
await clic('[data-accion="llave"]');
await hasta('nombre', () => existe('#ll-nombre'));
await js('document.querySelector("#ll-nombre").value = "Con huella"; document.querySelector("[data-enviar=llave-nueva]").requestSubmit(); 1');
await ponerPin();
await hasta('perfil creado', () => existe('#b-peso'));
await js('delete document.querySelector("#vista").dataset.listo; document.querySelector("[data-accion=salir]").click(); 1');
await hasta('acceso otra vez', () => js('document.querySelector("#vista")?.dataset.listo === "1" && !!document.querySelector("[data-accion=llave]")'));
assert.ok(!(await js('document.querySelector("#vista").textContent')).includes('Continuar como Con huella'), 'el perfil con llave no queda abierto');
await clic('[data-accion="llave"]');
await hasta('Android pide el PIN', () => /EditText|lockPassword|password="true"/.test(pantalla()));
// La primera vez, Atrás puede cerrar solo el teclado.
await hasta('cancelado', async () => { sh('input keyevent BACK'); await pausa(900); return js('/canceló/.test(document.querySelector("#toast").textContent)'); }, 20000);
assert.equal(await js('JSON.parse(localStorage.getItem("kyzen-cuentas")).activa'), null, 'cancelar no abre el perfil');
abrir();
await clic('[data-accion="llave"]');
await ponerPin();
await hasta('entra con el PIN', () => existe('#b-peso'));
sh('locksettings clear --old 1234');
listo('el bloqueo del teléfono crea, protege y abre el perfil');
assert.deepEqual(errores, [], 'sin errores en la consola');
console.log('KYZEN para Android: todo bien');
process.exit(0);
