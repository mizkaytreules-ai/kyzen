// Prueba de extremo a extremo en Chrome real, sin dependencias (protocolo DevTools).
// Cada escenario usa un contexto aislado (almacenamiento propio); corren de dos en dos.
// Uso: node pruebas/navegador.mjs [carpeta-de-capturas]  (SOLO=texto filtra escenarios; MEDIR=1 mide el arranque)
import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync, readFileSync, readdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';

const RAIZ = fileURLToPath(new URL('..', import.meta.url));
const PUERTO = 20000 + Math.floor(Math.random() * 20000);
const URL_APP = process.env.KYZEN_URL ?? `http://localhost:${PUERTO}/`; // KYZEN_URL prueba la versión publicada
const CAPTURAS = process.argv[2];
if (CAPTURAS) mkdirSync(CAPTURAS, { recursive: true });
const CHROME = [process.env.CHROME, 'C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'].find((r) => r && existsSync(r));
if (!CHROME) throw new Error('No encontré Chrome ni Edge. Indica la ruta en la variable CHROME.');
const temporal = mkdtempSync(join(tmpdir(), 'kyzen-prueba-'));
const pausa = (ms) => new Promise((r) => { setTimeout(r, ms); });

const servidor = spawn(process.execPath, [join(RAIZ, 'servidor.mjs')], { env: { ...process.env, PUERTO }, stdio: ['ignore', 'pipe', 'inherit'] });
await new Promise((ok, mal) => { servidor.stdout.once('data', ok); servidor.once('exit', () => mal(new Error('El servidor no arrancó'))); });
const chrome = spawn(CHROME, ['--headless=new', '--remote-debugging-port=0', `--user-data-dir=${join(temporal, 'perfil')}`, '--no-first-run', '--disable-extensions', '--autoplay-policy=no-user-gesture-required', 'about:blank'], { stdio: ['ignore', 'ignore', 'pipe'] });
const ws = new WebSocket(await new Promise((ok, mal) => {
  let t = '';
  chrome.stderr.on('data', (d) => { t += d; const m = t.match(/ws:\/\/\S+/); if (m) ok(m[0]); });
  chrome.once('exit', () => mal(new Error(`Chrome no arrancó: ${t}`)));
}));
await new Promise((ok) => { ws.onopen = ok; });
let serie = 0;
const espera = new Map();
const oyentes = new Map();
ws.onmessage = ({ data }) => {
  const m = JSON.parse(data);
  if (m.id) { const p = espera.get(m.id); espera.delete(m.id); if (m.error) p.mal(new Error(m.error.message)); else p.ok(m.result); } else oyentes.get(m.sessionId)?.(m);
};
const cdp = (method, params = {}, sessionId) => new Promise((ok, mal) => { const id = ++serie; espera.set(id, { ok, mal }); ws.send(JSON.stringify({ id, method, params, sessionId })); });

async function abrir(nombre, { ancho = 390, alto = 844 } = {}) {
  const { browserContextId } = await cdp('Target.createBrowserContext');
  const { targetId } = await cdp('Target.createTarget', { url: 'about:blank', browserContextId });
  const { sessionId } = await cdp('Target.attachToTarget', { targetId, flatten: true });
  const errores = [];
  oyentes.set(sessionId, (m) => {
    if (m.method === 'Runtime.exceptionThrown') errores.push(m.params.exceptionDetails.exception?.description ?? m.params.exceptionDetails.text);
    if (m.method === 'Runtime.consoleAPICalled' && ['error', 'warning'].includes(m.params.type)) errores.push(m.params.args.map((a) => a.value ?? a.description).join(' '));
    if (m.method === 'Log.entryAdded' && ['error', 'warning'].includes(m.params.entry.level)) errores.push(`${m.params.entry.text} ${m.params.entry.url ?? ''}`);
  });
  const c = (method, params) => cdp(method, params, sessionId);
  await Promise.all([c('Page.enable'), c('Runtime.enable'), c('Log.enable'), c('Emulation.setDeviceMetricsOverride', { width: ancho, height: alto, deviceScaleFactor: 1, mobile: ancho < 700 }), c('Emulation.setFocusEmulationEnabled', { enabled: true })]);
  const p = {
    errores, c, browserContextId,
    async js(expresion) {
      const r = await c('Runtime.evaluate', { expression: expresion, awaitPromise: true, returnByValue: true, userGesture: true });
      if (r.exceptionDetails) throw new Error(`${nombre}: ${r.exceptionDetails.exception?.description ?? r.exceptionDetails.text}\n  en: ${expresion.slice(0, 200)}`);
      return r.result.value;
    },
    async hasta(expresion, ms = 15000) {
      const fin = Date.now() + ms;
      for (;;) {
        if (await p.js(expresion).catch(() => false)) return;
        if (Date.now() > fin) throw new Error(`${nombre}: no se cumplió: ${expresion}. Consola: ${errores.join(' | ')}`);
        await pausa(40);
      }
    },
    async cargar(ruta = '') { await c('Page.navigate', { url: 'about:blank' }); await c('Page.navigate', { url: URL_APP + ruta }); await p.hasta('!!document.querySelector("#vista")?.dataset.listo'); },
    clic: (sel) => p.js(`(()=>{const e=document.querySelector(${JSON.stringify(sel)}); if(!e) throw new Error('No existe ' + ${JSON.stringify(sel)}); if(e.disabled) throw new Error('Deshabilitado ' + ${JSON.stringify(sel)}); if(e.click) e.click(); else e.dispatchEvent(new MouseEvent('click',{bubbles:true}));})()`),
    poner: (sel, v) => p.js(`(()=>{const e=document.querySelector(${JSON.stringify(sel)}); e.value=${JSON.stringify(String(v))}; e.dispatchEvent(new Event('input',{bubbles:true})); e.dispatchEvent(new Event('change',{bubbles:true}));})()`),
    enviar: (f) => p.js(`(()=>{const f=document.querySelector('[data-enviar="${f}"]'); if(!f.checkValidity()) throw new Error('Formulario inválido: ${f}'); f.requestSubmit();})()`),
    texto: (sel = '#vista') => p.js(`document.querySelector(${JSON.stringify(sel)}).textContent`),
    ir: async (r) => { await p.clic(`#nav [data-valor="${r}"]`); await p.hasta(`document.querySelector('#nav [data-valor="${r}"]').hasAttribute('aria-current')`); },
    guardado: () => p.js('JSON.parse(localStorage.getItem("kyzen"))'),
    async captura(n) { if (CAPTURAS) writeFileSync(join(CAPTURAS, `${n}.png`), Buffer.from((await c('Page.captureScreenshot', { format: 'png' })).data, 'base64')); },
    async sinDesborde(donde) { assert.ok(await p.js('document.documentElement.scrollWidth <= innerWidth'), `${donde}: la página se desborda a lo ancho`); },
  };
  return p;
}
const xp = (e) => Object.values(e.dias).reduce((t, d) => t + Object.values(d.xp).reduce((a, b) => a + b, 0), 0);

const escenarios = {
  async 'inicio, check-in, hábitos y recarga'(p) {
    await p.cargar();
    assert.match(await p.texto(), /Hola, Miza — Un día a la vez/);
    await p.captura('inicio-vacio');
    await p.clic('[data-accion="abrir-checkin"]');
    await p.clic('#hoja [data-accion="animo"][data-valor="5"]');
    await p.poner('#hoja [name="espiritual"]', 9);
    await p.poner('#hoja [name="reflexion"]', '<img src=x onerror="console.error(1)"> Jesús primero');
    await p.captura('checkin');
    await p.enviar('checkin');
    await p.clic('[data-accion="habito-hoy"][data-valor="biblia"]');
    assert.equal(xp(await p.guardado()), 90);
    await p.clic('[data-accion="habito-hoy"][data-valor="biblia"]');
    assert.equal(xp(await p.guardado()), 50, 'desmarcar devuelve el XP');
    await p.clic('[data-accion="habito-hoy"][data-valor="biblia"]');
    await p.clic('[data-accion="pilar"][data-valor="musica"]');
    assert.equal(await p.js('document.querySelector("[data-accion=pilar][data-valor=musica]").getAttribute("aria-pressed")'), 'true');
    await p.cargar();
    assert.equal(xp(await p.guardado()), 90, 'el XP sobrevive a la recarga');
    assert.match(await p.texto(), /🔥 1/);
    await p.captura('inicio');
    await p.ir('progreso');
    assert.match(await p.texto(), /<img src=x.*Jesús primero/, 'la reflexión se muestra como texto');
    await p.captura('progreso');
    // Copia espejo: si se pierde localStorage, se recupera de IndexedDB.
    await pausa(200);
    await p.js('localStorage.clear()');
    await p.cargar();
    assert.match(await p.texto(), /🔥 1/, 'IndexedDB recupera los datos');
  },
  async 'hábitos semanales, sueño y descarga'(p) {
    await p.cargar('#habitos');
    const boton = '.semana .hoy[data-valor="estudiar"]';
    for (const esperado of ['hecho', 'saltado', undefined]) {
      await p.clic(boton);
      const e = await p.guardado();
      assert.equal(Object.values(e.dias)[0].habitos.estudiar, esperado);
      assert.equal(xp(e), esperado === 'hecho' ? 40 : 0);
    }
    assert.equal(await p.js('document.querySelector(".semana").children.length'), 7);
    await p.poner('#sueno', 7.5); await p.enviar('sueno');
    await p.clic('[data-accion="descarga"]');
    assert.equal(xp(await p.guardado()), 30);
    await p.clic('[data-accion="semana"][data-valor="-1"]');
    await p.clic('[data-accion="semana"][data-valor="1"]');
    await p.poner('#h-nombre', 'Dormir 8 horas'); await p.enviar('habito');
    assert.equal((await p.guardado()).habitos.length, 7);
    await p.js('document.querySelector("[aria-label=\'Quitar Dormir 8 horas\']").click()');
    await p.clic('[data-accion="confirmar-quitar"]');
    assert.equal((await p.guardado()).habitos.length, 6);
    await p.captura('habitos');
    // La pausa activa termina, suma y suena; se adelanta el reloj para no esperar 5 minutos.
    await p.clic('[data-accion="pausa"]');
    await p.js('(()=>{const r=Date.now; Date.now=()=>r()+301000;})()');
    await p.hasta('document.querySelector("#descanso").classList.contains("fin")');
    assert.equal(Object.values((await p.guardado()).dias)[0].pausas, 1);
  },
  async 'entrenamiento, cronómetro, récords y reemplazos'(p) {
    await p.cargar('#fitness');
    for (const entorno of ['gym', 'casa']) {
      await p.clic(`[data-accion="entorno"][data-valor="${entorno}"]`);
      for (const min of [20, 40, 60]) {
        await p.clic(`[data-accion="minutos"][data-valor="${min}"]`);
        await p.clic('[data-accion="generar"]');
        assert.ok(await p.js('document.querySelectorAll("[data-accion=elegir]").length') >= 2, `rutina ${entorno} ${min}`);
      }
    }
    await p.captura('rutina');
    await p.clic('[data-accion="reemplazar"][data-rutina]');
    assert.equal(await p.js('document.querySelectorAll("#hoja [data-accion=usar-reemplazo]").length'), 3);
    // Un reemplazo repetido avisa por encima de la hoja abierta.
    await p.js('(()=>{const b=document.querySelector("#hoja [data-accion=usar-reemplazo]"); b.dataset.valor=b.dataset.por; b.click();})()');
    assert.ok(await p.js('document.querySelector("#hoja").open && document.querySelector("#toast").matches(":popover-open")'), 'el aviso queda sobre la hoja');
    await p.clic('[data-accion="cerrar-hoja"]');
    await p.poner('#s-peso', 20); await p.poner('#s-reps', 10); await p.enviar('serie');
    await p.hasta('/^1:|^2:|^0:/.test(document.querySelector("#descanso .numero").textContent)');
    await p.poner('#s-peso', 22.5); await p.enviar('serie');
    assert.match(await p.texto('#toast'), /récord/i);
    let e = await p.guardado();
    assert.equal(e.entrenos[0].series.length, 2);
    assert.equal(xp(e), 100, 'entreno 60 + hábito 40, una sola vez');
    for (const s of [60, 90, 120, 180]) {
      await p.clic(`[data-accion="descanso"][data-valor="${s}"]`);
      await p.clic('[data-accion="descansar"]');
      assert.equal(await p.texto('#descanso .numero'), `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`);
    }
    await p.captura('descanso');
    await p.js('(()=>{const r=Date.now; Date.now=()=>r()+181000;})()');
    await p.hasta('document.querySelector("#descanso .numero").textContent === "¡Tiempo!"');
    await p.clic('[data-accion="reloj-parar"]');
    await p.clic('[data-accion="pestana"][data-valor="records"]');
    assert.match(await p.texto(), /22\.5 kg × 10/);
    await p.captura('records');
    await p.clic('[data-accion="pestana"][data-valor="ejercicios"]');
    await p.poner('#buscar', 'sentadilla');
    assert.ok(await p.js('document.querySelectorAll("#lista-ejercicios [data-accion=ficha]").length') >= 1);
    await p.clic('#lista-ejercicios [data-accion="ficha"]');
    assert.equal(await p.js('document.querySelectorAll("#hoja ol li").length'), 3);
    await p.captura('tecnica');
    await p.clic('[data-accion="cerrar-hoja"]');
    // El registro de otro día aparece como "Anterior".
    await p.js('(()=>{const e=JSON.parse(localStorage.kyzen); e.entrenos[0].fecha="2026-01-05"; e.modificado=Date.now()+9e5; localStorage.kyzen=JSON.stringify(e);})()');
    const id = e.entrenos[0].series[0].ejercicioId;
    await p.cargar('#fitness');
    await p.clic('[data-accion="entorno"][data-valor="casa"]');
    await p.poner('[data-cambio="ejercicio"]', id);
    assert.match(await p.texto(), /Anterior.*20 kg × 10 @8/s);
    await p.captura('anterior');
    await p.poner('#s-reps', 8); await p.enviar('serie');
    await p.clic('[data-accion="borrar-serie"]');
    e = await p.guardado();
    assert.equal(e.entrenos.length, 1, 'borrar la última serie quita el entreno del día');
  },
  async 'nutrición, agua, recetas y Miza AI'(p) {
    await p.cargar('#fitness');
    await p.clic('[data-accion="pestana"][data-valor="nutricion"]');
    const metas = [];
    for (const o of ['definicion', 'mantenimiento', 'volumen']) {
      await p.poner('#n-peso', 70); await p.poner('#n-objetivo', o); await p.enviar('macros');
      metas.push(await p.js('Number(document.querySelector(".tres .grande").textContent.replace(/\\D/g,""))'));
    }
    assert.ok(metas[0] < metas[1] && metas[1] < metas[2], `metas ordenadas: ${metas}`);
    await p.poner('#n-texto', '2 huevos, 3 tortillas, 150 g de pollo y unicornio'); await p.enviar('analizar');
    assert.match(await p.texto(), /580 kcal · 62 g/);
    assert.match(await p.texto(), /No incluí: unicornio/);
    await p.captura('nutricion');
    await p.clic('[data-accion="registrar-analisis"]');
    await p.poner('#c-nombre', 'Licuado'); await p.poner('#c-kcal', 300); await p.poner('#c-prot', 20); await p.enviar('comida');
    let d = Object.values((await p.guardado()).dias)[0];
    assert.equal(d.comidas.length, 2);
    for (let i = 0; i < 8; i++) await p.clic('[data-accion="agua"][data-valor="1"]');
    await p.clic('[data-accion="suplemento"][data-valor="omega3"]');
    d = Object.values((await p.guardado()).dias)[0];
    assert.equal(d.agua, 8); assert.equal(d.habitos.agua, 'hecho'); assert.equal(d.suplementos.omega3, true);
    for (const m of ['desayuno', 'comida', 'cena', 'snack']) { await p.clic(`[data-accion="momento"][data-valor="${m}"]`); assert.ok(await p.js('document.querySelectorAll("[data-accion=receta]").length') >= 3, `recetas de ${m}`); }
    await p.clic('[data-accion="proponer"]');
    assert.equal(await p.js('document.querySelectorAll("[data-accion=receta]").length'), 3);
    await p.clic('[data-accion="receta"]');
    await p.captura('receta');
    await p.clic('[data-accion="comer-receta"]');
    assert.equal(Object.values((await p.guardado()).dias)[0].comidas.length, 3);
    // Gemini simulado: comprueba la petición sin usar internet ni una clave real.
    await p.ir('perfil');
    await p.poner('#g-key', 'clave-de-prueba'); await p.enviar('gemini');
    await p.js('window.fetch=async(u,o)=>{window.pedido={u,k:o.headers["x-goog-api-key"]};return new Response(JSON.stringify({candidates:[{content:{parts:[{text:"Cena <b>atún</b>"}]}}]}))}');
    await p.ir('fitness');
    await p.poner('#ia-texto', '¿Qué ceno?'); await p.enviar('preguntar');
    await p.hasta('document.querySelector("#ia-respuesta").textContent === "Cena <b>atún</b>"');
    const pedido = await p.js('pedido');
    assert.match(pedido.u, /gemini-2\.5-flash:generateContent$/); assert.equal(pedido.k, 'clave-de-prueba');
  },
  async 'temas, niveles, exportar e importar'(p) {
    const bajadas = join(temporal, 'bajadas');
    mkdirSync(bajadas);
    await cdp('Browser.setDownloadBehavior', { behavior: 'allow', downloadPath: bajadas, browserContextId: p.browserContextId });
    await p.cargar('#perfil');
    const fondos = new Set();
    for (const t of ['inicio', 'disciplina', 'profesional', 'crecimiento', 'imparable', 'elite']) {
      await p.clic(`[data-accion="tema"][data-valor="${t}"]`);
      assert.equal(await p.js('document.documentElement.dataset.tema'), t);
      fondos.add(await p.js('getComputedStyle(document.documentElement).getPropertyValue("--acento")'));
      await p.captura(`tema-${t}`);
    }
    assert.equal(fondos.size, 6);
    await p.poner('#p-nombre', 'Miza <b>'); await p.poner('#p-peso', 68.5); await p.enviar('perfil');
    await p.poner('#g-key', 'SECRETA'); await p.enviar('gemini');
    await p.clic('[data-accion="exportar"]');
    let archivo;
    for (let i = 0; i < 100 && !archivo; i++) { archivo = readdirSync(bajadas).find((f) => f.endsWith('.json')); await pausa(50); }
    assert.ok(archivo, 'se descargó el respaldo');
    const ruta = join(bajadas, archivo);
    const texto = readFileSync(ruta, 'utf8');
    assert.ok(!texto.includes('SECRETA'), 'la clave no sale en el respaldo');
    // Se modifica el respaldo para tener XP de nivel alto y se importa por el selector de archivos.
    const r = JSON.parse(texto);
    r.ajustes.tema = null;
    for (let i = 1; i <= 28; i++) r.dias[`2025-02-${String(i).padStart(2, '0')}`] = { xp: { a: 500, b: 500, c: 500, d: 500, e: 500, f: 500, g: 500, h: 500, i: 500, j: 500 } };
    writeFileSync(ruta, JSON.stringify(r));
    const subir = async (f) => { const { root } = await p.c('DOM.getDocument'); const { nodeId } = await p.c('DOM.querySelector', { nodeId: root.nodeId, selector: '#archivo' }); await p.c('DOM.setFileInputFiles', { nodeId, files: [f] }); };
    await subir(ruta);
    await p.hasta('!!document.querySelector("[data-accion=confirmar-importar]")');
    await p.clic('[data-accion="confirmar-importar"]');
    const e = await p.guardado();
    assert.equal(Object.keys(e.dias).filter((f) => f.startsWith('2025-02')).length, 28);
    assert.equal(e.perfil.nombre, 'Miza <b>'); assert.equal(e.ajustes.geminiKey, 'SECRETA');
    assert.notEqual(await p.js('document.documentElement.dataset.tema'), 'inicio', 'el tema sube solo con el nivel');
    const malo = join(temporal, 'malo.json');
    for (const contenido of ['{no es json', '{"otra":"app"}']) {
      writeFileSync(malo, contenido);
      await p.js('document.querySelector("#toast").className=""');
      await subir(malo);
      await p.hasta('document.querySelector("#toast").classList.contains("error")');
    }
    assert.deepEqual(await p.guardado(), e, 'un archivo inválido no toca los datos');
  },
  async 'pantallas sin desbordes en celular, iPad y laptop'(p) {
    await p.cargar();
    for (const [ancho, alto] of [[320, 640], [390, 844], [820, 1180], [1366, 768]]) {
      await p.c('Emulation.setDeviceMetricsOverride', { width: ancho, height: alto, deviceScaleFactor: 1, mobile: ancho < 700 });
      for (const r of ['inicio', 'progreso', 'habitos', 'perfil', 'fitness']) {
        await p.ir(r);
        await p.sinDesborde(`${r} a ${ancho}px`);
        if (ancho >= 820) await p.captura(`${r}-${ancho}`);
      }
      for (const t of ['ejercicios', 'records', 'nutricion', 'entrenar']) { await p.clic(`[data-accion="pestana"][data-valor="${t}"]`); await p.sinDesborde(`${t} a ${ancho}px`); }
    }
  },
  async 'instalable y sin internet'(p) {
    await p.cargar();
    await p.hasta('navigator.serviceWorker.controller !== null');
    const { installabilityErrors } = await p.c('Page.getInstallabilityErrors');
    // El modo incógnito del contexto de prueba no cuenta como fallo de la app.
    assert.deepEqual(installabilityErrors.map((x) => x.errorId).filter((x) => x !== 'in-incognito'), []);
    const faltan = await p.js(`(async()=>{const c=await caches.open((await caches.keys())[0]); const g=(await c.keys()).map(r=>r.url); return performance.getEntriesByType('resource').map(r=>r.name).filter(u=>!g.includes(u)&&!u.endsWith('sw.js'));})()`);
    assert.deepEqual(faltan, [], 'todo lo que carga la app está en la caché');
    await p.c('Network.enable');
    await p.c('Network.emulateNetworkConditions', { offline: true, latency: 0, downloadThroughput: 0, uploadThroughput: 0 });
    await p.cargar('#fitness');
    assert.match(await p.texto(), /Arma tu rutina/);
  },
};

if (process.env.MEDIR) {
  const p = await abrir("medir");
  for (const v of ["primera", "segunda"]) {
    const t = Date.now();
    await p.cargar();
    console.log(v, Date.now() - t, "ms", await p.js(`(async()=>{const n=performance.getEntriesByType("navigation")[0]; const r=performance.getEntriesByType("resource"); const a=performance.now(); await new Promise(o=>{const q=indexedDB.open("x"+a); q.onsuccess=o;}); return JSON.stringify({dom:n.domContentLoadedEventEnd|0,ultimoRecurso:Math.max(...r.map(x=>x.responseEnd))|0,masLento:r.sort((x,y)=>y.duration-x.duration).slice(0,2).map(x=>[x.name.split("/").pop(),x.duration|0]),idb:performance.now()-a|0})})()`));
  }
  await cdp("Browser.close").catch(() => {}); servidor.kill(); process.exit(0);
}
let fallos = 0;
try {
  // Dos a la vez: más saturan una laptop de 2 núcleos y provocan falsos fallos.
  const cola = Object.entries(escenarios).filter(([n]) => !process.env.SOLO || n.includes(process.env.SOLO));
  const correr = async ([nombre, prueba]) => {
    const inicio = Date.now();
    let p;
    try {
      p = await abrir(nombre);
      await prueba(p);
      assert.deepEqual(p.errores, [], 'consola sin errores ni advertencias');
      console.log(`✔ ${nombre} (${((Date.now() - inicio) / 1000).toFixed(1)} s)`);
    } catch (e) {
      fallos++;
      console.log(`✖ ${nombre}\n  ${e.message}\n  ${e.stack?.split('\n').find((l) => l.includes('navegador.mjs')) ?? ''}\n  Consola: ${p?.errores.join(' | ')}`);
    } finally {
      if (p) await cdp('Target.disposeBrowserContext', { browserContextId: p.browserContextId }).catch(() => {});
    }
  };
  await Promise.all([1, 2].map(async () => { while (cola.length) await correr(cola.shift()); }));
} finally {
  await cdp('Browser.close').catch(() => {});
  servidor.kill();
  await pausa(500);
  if (!process.env.CONSERVAR) try { rmSync(temporal, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }); } catch { /* Windows puede tardar en soltar el perfil */ }
}
console.log(fallos ? `\n${fallos} escenario(s) con fallos` : '\nTodo en orden');
process.exit(fallos ? 1 : 0);
