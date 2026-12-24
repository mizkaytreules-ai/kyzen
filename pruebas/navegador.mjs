// Prueba de extremo a extremo en Chrome real, sin dependencias (protocolo DevTools).
// Cada escenario usa un contexto aislado (almacenamiento propio); corren de dos en dos.
// Uso: node pruebas/navegador.mjs [carpeta-de-capturas]  (SOLO=texto|otro filtra escenarios; MEDIR=1 mide el arranque)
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
const chrome = spawn(CHROME, ['--headless=new', '--remote-debugging-port=0', `--user-data-dir=${join(temporal, 'perfil')}`, '--no-first-run', '--disable-extensions', '--autoplay-policy=no-user-gesture-required', '--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream', 'about:blank'], { stdio: ['ignore', 'ignore', 'pipe'] });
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
    errores, c, browserContextId, sesion: sessionId,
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
    // Instalar guarda toda la app: con la laptop cargada puede tardar más que cualquier otra espera.
    // Con poca memoria, Chrome puede apagar la instalación a medias (sin error de la app): se reintenta como al volver a abrirla.
    trabajador: () => p.hasta('navigator.serviceWorker.getRegistration().then((r) => (r ? r.active?.state === "activated" : navigator.serviceWorker.register("sw.js").then(() => false)))', 180000).catch(async (e) => {
      const estado = await p.js(`(async()=>{const r=await navigator.serviceWorker.getRegistration(); const c=await caches.keys(); return JSON.stringify({hay:!!r,instalando:r?.installing?.state,espera:r?.waiting?.state,activo:r?.active?.state,caches:c,archivos:c[0]?(await (await caches.open(c[0])).keys()).length:0})})()`);
      throw new Error(`${e.message}\n  Service worker: ${estado}`);
    }),
    async cargar(ruta = '') { await c('Page.navigate', { url: 'about:blank' }); await c('Page.navigate', { url: URL_APP + ruta }); await p.hasta('!!document.querySelector("#vista")?.dataset.listo'); },
    clic: (sel) => p.js(`(()=>{const e=document.querySelector(${JSON.stringify(sel)}); if(!e) throw new Error('No existe ' + ${JSON.stringify(sel)}); if(e.disabled) throw new Error('Deshabilitado ' + ${JSON.stringify(sel)}); if(e.click) e.click(); else e.dispatchEvent(new MouseEvent('click',{bubbles:true}));})()`),
    poner: (sel, v) => p.js(`(()=>{const e=document.querySelector(${JSON.stringify(sel)}); e.value=${JSON.stringify(String(v))}; e.dispatchEvent(new Event('input',{bubbles:true})); e.dispatchEvent(new Event('change',{bubbles:true}));})()`),
    enviar: (f) => p.js(`(()=>{const f=document.querySelector('[data-enviar="${f}"]'); if(!f.checkValidity()) throw new Error('Formulario inválido: ${f}'); f.requestSubmit();})()`),
    texto: (sel = '#vista') => p.js(`document.querySelector(${JSON.stringify(sel)}).textContent`),
    ir: async (r) => { await p.clic(`#nav [data-valor="${r}"]`); await p.hasta(`document.querySelector('#nav [data-valor="${r}"]').hasAttribute('aria-current')`); },
    // Parte de datos de la versión 1 (sin cuentas): comprueba de paso que se adoptan sin repetir la bienvenida.
    async entrar(ruta = '') {
      await p.cargar();
      await p.js(`localStorage.setItem('kyzen', JSON.stringify({ version: 1, modificado: 1, perfil: { nombre: 'Miza' }, dias: {}, recordatorios: { activos: false } }))`);
      await p.cargar(ruta);
    },
    guardado: () => p.js('JSON.parse(localStorage.getItem("kyzen:" + JSON.parse(localStorage.getItem("kyzen-cuentas")).activa))'),
    async captura(n) { if (CAPTURAS) writeFileSync(join(CAPTURAS, `${n}.png`), Buffer.from((await c('Page.captureScreenshot', { format: 'png' })).data, 'base64')); },
    /** Nada debe salirse de su tarjeta, aunque la página no se desborde. */
    async dentroDeTarjetas(donde) { assert.deepEqual(await p.js('[...document.querySelectorAll("#vista .tarjeta")].filter((t) => t.scrollWidth > t.clientWidth + 1).map((t) => `${t.id || t.querySelector("h2")?.textContent}: ${[...t.querySelectorAll("*")].filter((e) => e.getBoundingClientRect().right > t.getBoundingClientRect().right).slice(0, 3).map((e) => `${e.tagName}.${e.className} ${e.textContent.slice(0, 30)}`).join(" | ")}`)'), [], `${donde}: contenido fuera de su tarjeta`); },
    async sinDesborde(donde) { assert.ok(await p.js('document.documentElement.scrollWidth <= document.documentElement.clientWidth'), `${donde}: la página se desborda a lo ancho`); },
  };
  return p;
}
const xp = (e) => Object.values(e.dias).reduce((t, d) => t + Object.values(d.xp).reduce((a, b) => a + b, 0), 0);

const escenarios = {
  async 'usuario nuevo de principio a fin'(p) {
    const plano = () => p.js('document.querySelector("#vista").innerText');
    const marcar = (nombre, valor) => p.clic(`[name="${nombre}"][value="${valor}"]`);
    // 1) App limpia
    await p.cargar('#perfil');
    assert.match(await plano(), /KYZEN[\s\S]*Cada día es una oportunidad para evolucionar/);
    assert.ok(await p.js('document.querySelector("#nav").hidden'), 'sin navegación antes de entrar');
    await p.captura('acceso');
    // 2) Crear cuenta
    await p.poner('#a-nombre', 'Ana <i>'); await p.poner('#a-usuario', 'Ana@Correo.mx'); await p.poner('#a-clave', '12');
    assert.equal(await p.js('document.querySelector("[data-enviar=crear-cuenta]").noValidate'), false);
    await p.poner('#a-clave', '4821'); await p.enviar('crear-cuenta');
    await p.hasta('!!document.querySelector("#b-peso")');
    const registro = await p.js('localStorage.getItem("kyzen-cuentas")');
    assert.ok(!registro.includes('4821') && registro.includes('ana@correo.mx'), 'la contraseña no se guarda en claro');
    // 3) Cuestionario
    await p.captura('paso-1');
    await p.poner('#b-peso', 70); await p.poner('#b-estatura', 175); await p.poner('#b-edad', 25);
    await marcar('sexo', 'h'); await marcar('complexion', 'media'); await p.enviar('paso');
    await p.captura('paso-2');
    await marcar('objetivo', 'definicion');
    await p.cargar();
    assert.match(await plano(), /Paso 2 de 5/, 'el cuestionario se retoma al recargar');
    await marcar('objetivo', 'definicion'); await p.enviar('paso');
    await p.captura('paso-3');
    await marcar('entorno', 'casa'); await p.poner('#b-dias', 4); await p.enviar('paso');
    await p.captura('paso-4');
    await p.sinDesborde('paso 4');
    assert.match(await plano(), /Qué comidas y snacks te gustan más[\s\S]*NO te gustan[\s\S]*sueles tener en casa/);
    await p.enviar('paso');
    await p.captura('paso-5');
    await marcar('habito', 'biblia');
    await marcar('horario', 'noche');
    await p.c('Emulation.setDeviceMetricsOverride', { width: 320, height: 640, deviceScaleFactor: 1, mobile: true });
    await p.sinDesborde('paso 4 a 320px');
    await p.c('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 1, mobile: true });
    await p.enviar('paso');
    // 4) Metas: Mifflin-St Jeor = 1673.75 × 1.55 × 0.85
    const plan = await p.js('["kcal","proteina","agua"].map(x=>Number(document.querySelector("#plan-"+x).textContent.replace(/\\D/g,"")))');
    assert.ok(Math.abs(plan[0] - 1673.75 * 1.55 * 0.85) < 3, `calorías: ${plan[0]}`);
    assert.deepEqual(plan.slice(1), [126, 10]);
    await p.captura('plan');
    await p.clic('[data-accion="empezar"]');
    assert.match(await plano(), /Hola, Ana <i> — Un día a la vez/);
    await p.cargar();
    assert.match(await plano(), /Hola, Ana <i>/, 'la sesión sigue al recargar');
    let e = await p.guardado();
    assert.deepEqual(e.habitos.map((h) => h.id), ['biblia', 'entrenar', 'agua']);
    assert.deepEqual([e.perfil.objetivo, e.perfil.entorno, e.perfil.diasSemana, e.perfil.metaAgua], ['definicion', 'casa', 4, 10]);
    // En el nivel 1 y sin PRO, todas las herramientas están abiertas.
    await p.ir('fitness');
    assert.equal(await p.js('document.querySelector("[data-accion=entorno][data-valor=casa]").getAttribute("aria-pressed")'), 'true', 'el entorno viene del cuestionario');
    await p.clic('[data-accion="reemplazar"]');
    assert.match(await p.texto('#hoja'), /En lugar de/); assert.ok(await p.js('document.querySelectorAll("#hoja [data-accion=elegir]").length') > 0);
    await p.clic('[data-accion="cerrar-hoja"]');
    await p.clic('[data-accion="pestana"][data-valor="tecnica"]');
    await p.clic('#lista-ejercicios [data-accion="ficha"]');
    assert.match(await p.texto('#hoja'), /Alineación.*Errores a evitar.*Para mejorar/s);
    await p.clic('[data-accion="cerrar-hoja"]');
    await p.ir('perfil');
    await p.clic('[data-accion="tema"][data-valor="elite"]');
    assert.equal(await p.js('document.documentElement.dataset.tema'), 'inicio', 'tema superior bloqueado');
    await p.clic('[data-accion="tema"][data-valor="aurora"]'); assert.match(await p.texto('#toast'), /exclusivo de KYZEN PRO/);
    assert.ok(!(await p.js('!!document.querySelector("[data-accion=creador]")')), 'el Modo Creador no se ofrece a usuarios nuevos');
    // 5) Comida, snacks, recordatorios y ejercicio
    await p.ir('fitness');
    await p.clic('[data-accion="pestana"][data-valor="comida"]');
    await p.poner('#n-texto', '2 huevos y 3 tortillas'); await p.enviar('analizar');
    assert.match(await plano(), /330 kcal/);
    await p.clic('[data-accion="registrar-analisis"]');
    await p.clic('[data-accion="momento"][data-valor="snack"]');
    assert.ok(await p.js('document.querySelectorAll("[data-accion=receta]").length') >= 5);
    assert.match(await plano(), /para bajar grasa/);
    await p.captura('snacks');
    await p.ir('inicio');
    await p.clic('[data-accion="recordatorios"]');
    assert.deepEqual(await p.js('[...document.querySelectorAll("#hoja .sonido")].map(b=>b.dataset.valor+b.getAttribute("aria-pressed"))'), ['campanatrue', 'pulsofalse', 'silenciofalse']);
    assert.ok(!(await p.js('!!document.querySelector("#hoja input")')), 'solo se elige el sonido');
    await p.captura('sonidos');
    await p.clic('#hoja [data-valor="pulso"]');
    assert.equal((await p.guardado()).ajustes.sonidoAviso, 'pulso');
    await p.clic('[data-accion="cerrar-hoja"]');
    const ahora = await p.js('(()=>{const d=new Date();return String(d.getHours()).padStart(2,"0")+":"+String(d.getMinutes()).padStart(2,"0")})()');
    await p.js(`(()=>{const k='kyzen:'+JSON.parse(localStorage['kyzen-cuentas']).activa; const e=JSON.parse(localStorage[k]); e.recordatorios.agua.horas[0]='${ahora}'; e.modificado=Date.now()+1000; localStorage[k]=JSON.stringify(e);})()`);
    await p.cargar();
    await p.hasta('!!document.querySelector("#recordatorios")');
    assert.match(await p.texto('#toast'), /agua|recordatorios/i, 'se anuncia el recordatorio');
    await p.captura('aviso');
    const clave = `agua@${ahora}`;
    await p.clic(`[data-accion="descartar-aviso"][data-valor="${clave}"]`);
    assert.ok(!(await p.js(`!!document.querySelector('[data-accion="descartar-aviso"][data-valor="${clave}"]')`)), 'descartado');
    await p.ir('fitness');
    await p.clic('[data-accion="pestana"][data-valor="bitacora"]');
    await p.poner('#s-peso', 10); await p.poner('#s-reps', 12); await p.enviar('serie');
    assert.match(await plano(), /Semana: 1\/4 días/);
    await p.ir('inicio');
    await p.clic('[data-accion="abrir-checkin"]'); await p.enviar('checkin');
    assert.match(await p.texto('#toast'), /Subiste al nivel 3/);
    await p.captura('nivel-3');
    // 6) Cerrar sesión, clave incorrecta, otro perfil y volver
    e = await p.guardado();
    const salir = async () => {
      await p.ir('perfil');
      await p.js('window.vieja = true');
      await p.clic('[data-accion="salir"]');
      await p.hasta('!window.vieja && !!document.querySelector("#vista")?.dataset.listo');
    };
    await salir();
    assert.ok(!(await plano()).includes('Ana'), 'fuera de sesión no se muestran datos');
    await p.captura('entrar');
    await p.poner('#a-usuario', 'ana@correo.mx'); await p.poner('#a-clave', '0000'); await p.enviar('entrar');
    await p.hasta('document.querySelector("#toast").classList.contains("error")');
    assert.ok(await p.js('document.querySelector("#nav").hidden'), 'la clave incorrecta no entra');
    await p.clic('[data-accion="invitado"]');
    await p.hasta('!!document.querySelector("#b-peso")');
    assert.equal(await p.js('document.querySelector("#b-peso").value'), '', 'el invitado no ve datos de Ana');
    await p.js('window.vieja = true');
    await p.clic('[data-accion="salir"]');
    await p.hasta('!window.vieja && !!document.querySelector("#vista")?.dataset.listo');
    await p.poner('#a-usuario', ' ANA@correo.mx '); await p.poner('#a-clave', '4821'); await p.enviar('entrar');
    await p.hasta('!document.querySelector("#nav").hidden');
    const { modificado: _a, ...antes } = e;
    const { modificado: _b, ...despues } = await p.guardado();
    assert.deepEqual(despues, antes, 'los datos siguen intactos');
    assert.match(await plano(), /Hola, Ana <i>/);
    await p.sinDesborde('inicio de usuario nuevo');
    await p.captura('inicio-nuevo');
  },
  async 'respuestas abiertas, gustos, energía y Espejo'(p) {
    const plano = () => p.js('document.querySelector("#vista").innerText');
    const marcar = (nombre, valor) => p.clic(`[name="${nombre}"][value="${valor}"]`);
    const otro = async (nombre, texto) => {
      await marcar(nombre, 'otro');
      assert.ok(await p.js(`getComputedStyle(document.querySelector('[name="${nombre}Otro"]')).display !== 'none'`), `se despliega el campo de ${nombre}`);
      await p.poner(`[name="${nombre}Otro"]`, texto);
    };
    await p.cargar();
    await p.poner('#a-nombre', 'Leo'); await p.poner('#a-usuario', 'leo'); await p.poner('#a-clave', '1234'); await p.enviar('crear-cuenta');
    await p.hasta('!!document.querySelector("#b-peso")');
    await p.poner('#b-peso', 80); await p.poner('#b-estatura', 180); await p.poner('#b-edad', 30);
    assert.equal(await p.js('getComputedStyle(document.querySelector("[name=sexoOtro]")).display'), 'none', 'el campo libre empieza oculto');
    await otro('sexo', 'Prefiero no decir'); await otro('complexion', 'Atlética'); await p.enviar('paso');
    await marcar('objetivo', 'otro'); await p.enviar('paso');
    assert.match(await plano(), /Paso 2 de 5/, 'no avanza con "Otro" vacío');
    await otro('objetivo', 'Correr 10 km <b>'); await p.captura('otro'); await p.enviar('paso');
    await otro('entorno', 'Parque'); await marcar('cuerpo', 'rodilla'); await otro('cuerpo', 'muñeca'); await p.enviar('paso');
    await marcar('gustos', await p.js('document.querySelector("[name=gustos]").value')); await otro('gustos', 'pozole');
    await p.poner('[name="evita"]', 'atún, cebolla'); await marcar('comida', 'sin-lacteos'); await otro('comida', 'alergia a la piña');
    await otro('despensa', 'lentejas'); await otro('presupuesto', '50 pesos');
    for (const ancho of [320, 390]) { await p.c('Emulation.setDeviceMetricsOverride', { width: ancho, height: 844, deviceScaleFactor: 1, mobile: true }); await p.sinDesborde(`gustos a ${ancho}px`); }
    await p.enviar('paso');
    // Volver atrás conserva lo escrito
    await p.clic('[data-accion="paso-atras"]');
    assert.equal(await p.js('document.querySelector("[name=gustosOtro]").value'), 'pozole');
    await p.enviar('paso');
    await otro('habito', 'Tender la cama, Leer 10 minutos'); await otro('horario', '6:30 am'); await p.enviar('paso');
    assert.match(await plano(), /Correr 10 km <b>/);
    await p.captura('plan-otro');
    await p.clic('[data-accion="empezar"]');
    await p.cargar();
    let e = await p.guardado();
    const { perfil: q, alimentacion: a } = e;
    assert.deepEqual([q.sexoOtro, q.complexionOtro, q.objetivoOtro, q.entornoOtro, q.lesionOtro, q.restriccionesOtro, q.horarioOtro], ['Prefiero no decir', 'Atlética', 'Correr 10 km <b>', 'Parque', 'muñeca', 'alergia a la piña', '6:30 am']);
    assert.deepEqual([...q.restricciones].sort(), ['rodilla', 'sin-lacteos']);
    assert.deepEqual([a.gustosOtro, a.evita, a.despensaOtro, a.presupuestoOtro, a.gustos.length], ['pozole', 'atún, cebolla', 'lentejas', '50 pesos', 1]);
    assert.deepEqual([e.recordatorios.entreno.horas, e.recordatorios.habitos.horas], [['06:30'], ['08:00']]);
    assert.deepEqual(e.habitos.map((h) => h.nombre).slice(-2), ['Tender la cama', 'Leer 10 minutos']);
    // A) Energía
    await p.captura('energia-normal');
    await p.clic('[data-accion="energia"][data-valor="supervivencia"]');
    assert.match(await plano(), /5 minutos: Tender la cama[\s\S]*\+10 XP/);
    await p.captura('supervivencia');
    await p.clic('.energia [data-accion="rapida"]');
    await p.clic('#hoja [data-accion="cerrar-hoja"]');
    await p.clic('[data-accion="habito-hoy"][data-valor="entrenar"]');
    assert.equal(xp(await p.guardado()), 20, 'en Supervivencia el hábito mínimo vale la mitad');
    await p.ir('inicio');
    assert.match(await plano(), /racha de hoy ya está a salvo/);
    assert.match(await plano(), /🔥 1/);
    await p.clic('[data-accion="energia"][data-valor="guerra"]');
    for (const h of e.habitos.filter((x) => x.id !== 'entrenar')) await p.clic(`[data-accion="habito-hoy"][data-valor="${h.id}"]`);
    assert.equal(xp(await p.guardado()), 20 + 20 + 20 + 20 + 30, 'bono por completar todo en Modo Guerra');
    await p.captura('guerra');
    await p.clic('[data-accion="habito-hoy"][data-valor="agua"]');
    assert.equal(xp(await p.guardado()), 60, 'el bono se retira si deja de cumplirse');
    // B) Con lo que tengo en casa y recetas según gustos
    await p.js('document.querySelector("#hoja").open && document.querySelector("#hoja").close()');
    await p.ir('fitness');
    await p.clic('[data-accion="pestana"][data-valor="comida"]');
    for (const m of ['desayuno', 'comida', 'cena', 'snack']) {
      await p.clic(`[data-accion="momento"][data-valor="${m}"]`);
      for (const id of await p.js('[...document.querySelectorAll("[data-accion=receta]")].map(x=>x.dataset.valor)')) {
        await p.clic(`[data-accion="receta"][data-valor="${id}"]`);
        assert.doesNotMatch(await p.js('document.querySelector("#hoja ul").textContent'), /at[uú]n|cebolla|queso|leche|yogur|panela|reques[oó]n/i, `receta ${id} respeta lo evitado`);
        await p.clic('[data-accion="cerrar-hoja"]');
      }
    }
    await p.poner('#k-texto', 'huevo, tortilla, queso'); await p.poner('#k-momento', 'cena'); await p.enviar('con-lo-que-tengo');
    assert.match(await p.texto('#idea'), /Huevo[\s\S]*Dejé fuera por tus restricciones: .*queso/i);
    await p.js('document.querySelector("#idea").scrollIntoView({block:"center"})');
    await p.captura('idea');
    await p.clic('[data-accion="otra-idea"]');
    await p.clic('[data-accion="comer-idea"]');
    e = await p.guardado();
    const comida = Object.values(e.dias).at(-1).comidas[0];
    assert.ok(comida.kcal >= 300 && comida.proteina >= 15 && comida.momento === 'cena', JSON.stringify(comida));
    await p.poner('#k-texto', 'xyz'); await p.enviar('con-lo-que-tengo');
    assert.match(await plano(), /xyz|reconoc/i);
    // C) Espejo: primero sin datos, luego con 24 días donde dormir bien coincide con cumplir más
    await p.ir('progreso');
    assert.match(await p.texto('#espejo'), /Registra \d días? más/);
    await p.js(`(()=>{const k='kyzen:'+JSON.parse(localStorage['kyzen-cuentas']).activa; const e=JSON.parse(localStorage[k]); const d=new Date();
      for(let i=1;i<=24;i++){const x=new Date(d.getFullYear(),d.getMonth(),d.getDate()-i); const f=[x.getFullYear(),String(x.getMonth()+1).padStart(2,'0'),String(x.getDate()).padStart(2,'0')].join('-'); const bien=i%2===0;
        const h={}; e.habitos.slice(0,bien?4:1).forEach(y=>{h[y.id]='hecho'}); e.dias[f]={xp:{a:10},habitos:h,sueno:bien?8:5,agua:bien?12:2,checkin:{animo:bien?5:3,pilares:{},reflexion:''},comidas:[]};}
      e.modificado=Date.now()+9e5; localStorage[k]=JSON.stringify(e);})()`);
    await p.cargar('#progreso');
    assert.match(await p.texto('#espejo'), /sue[ñn]o|dorm/i);
    assert.match(await p.texto('#espejo'), /24 días/);
    await p.js('document.querySelector("#espejo").scrollIntoView({block:"center"})');
    await p.captura('espejo');
    // Editar gustos después y repetir el cuestionario sin perder avance
    const antes = xp(await p.guardado());
    await p.ir('perfil');
    await p.clic('[data-accion="gustos"]');
    await p.poner('#hoja [name="evita"]', 'pollo'); await p.enviar('gustos');
    assert.equal((await p.guardado()).alimentacion.evita, 'pollo');
    await p.clic('[data-accion="repetir-cuestionario"]');
    for (let i = 0; i < 5; i++) await p.enviar('paso');
    await p.clic('[data-accion="empezar"]');
    e = await p.guardado();
    assert.equal(xp(e), antes); assert.equal(e.habitos.length, 4); assert.equal(e.perfil.objetivoOtro, 'Correr 10 km <b>');
  },
  async 'permisos, notificaciones, cámara y fotos'(p) {
    await cdp('Browser.grantPermissions', { permissions: ['notifications'], browserContextId: p.browserContextId });
    await p.entrar('#perfil');
    assert.match(await p.texto('#version'), /^KYZEN v\d+\.\d+\.\d+$/);
    assert.match(readFileSync(join(RAIZ, 'sw.js'), 'utf8'), /'kyzen-\d+\.\d+\.\d+'/);
    await p.trabajador();
    // Con el permiso concedido, el interruptor apaga y enciende de verdad.
    const encendido = (a) => p.js(`document.querySelector('[data-accion="${a}"]').getAttribute('aria-checked')`);
    assert.equal(await encendido('permiso-avisos'), 'true');
    await p.clic('[data-accion="permiso-avisos"]');
    assert.equal(await encendido('permiso-avisos'), 'false');
    assert.ok(!(await p.js('!!document.querySelector("[data-accion=probar-aviso]")')));
    await p.clic('[data-accion="permiso-avisos"]');
    await p.hasta('!!document.querySelector("[data-accion=probar-aviso]")');
    await p.clic('[data-accion="probar-aviso"]');
    const avisos = 'navigator.serviceWorker.ready.then(r=>r.getNotifications()).then(l=>l.map(n=>n.tag+"|"+n.title))';
    await p.hasta(`${avisos}.then(l=>l.includes("prueba|KYZEN"))`);
    assert.equal(await encendido('permiso-camara'), 'false');
    await p.clic('[data-accion="permiso-camara"]');
    await p.hasta('document.querySelector("[data-accion=permiso-camara]").getAttribute("aria-checked")==="true"');
    await p.js('document.querySelector("#permisos").scrollIntoView({block:"center"})');
    await p.captura('permisos');
    const disparar = async () => { await p.hasta('document.querySelector("[data-accion=disparar]")?.disabled===false'); await p.clic('[data-accion="disparar"]'); await p.hasta('!document.querySelector("#hoja").open'); };
    const visible = (sel) => p.hasta(`(()=>{const i=document.querySelector('${sel}'); return !!i && i.complete && i.naturalWidth>0;})()`);
    await p.clic('[data-accion="foto-perfil"]');
    await p.hasta('document.querySelector("[data-accion=disparar]")?.disabled===false');
    await p.captura('camara');
    await disparar();
    await visible('.retrato img');
    // Al cerrar sin tomar foto, la cámara se apaga.
    await p.clic('[data-accion="foto-perfil"]');
    await p.hasta('!!document.querySelector("#camara")?.srcObject');
    await p.js('window.pista=document.querySelector("#camara").srcObject.getTracks()[0]');
    await p.clic('[data-accion="cerrar-hoja"]');
    await p.hasta('window.pista.readyState==="ended"');
    // Plato: foto en vivo y registro con texto
    await p.ir('fitness');
    await p.clic('[data-accion="pestana"][data-valor="comida"]');
    await p.clic('[data-accion="foto-plato"]'); await disparar();
    assert.match(await p.texto(), /no adivina qué hay en ella/);
    await p.clic('[data-accion="agregar-alimento"][data-valor="2 huevos"]'); await p.clic('[data-accion="agregar-alimento"][data-valor="3 tortillas"]');
    assert.equal(await p.js('document.querySelector("#n-texto").value'), '2 huevos, 3 tortillas'); await p.enviar('analizar');
    await p.captura('plato');
    await p.clic('[data-accion="registrar-analisis"]');
    await visible('.mini img');
    let e = await p.guardado();
    assert.ok(Object.values(e.dias)[0].comidas[0].foto && e.perfil.foto);
    // Avance: desde la galería, reducida a 1280 px y sin metadatos
    await p.ir('progreso');
    await p.clic('[data-accion="foto-avance"]');
    await p.js(`(async()=>{const c=Object.assign(document.createElement('canvas'),{width:3000,height:2000}); c.getContext('2d').fillRect(0,0,3000,2000); const b=await new Promise(o=>c.toBlob(o,'image/png')); const t=new DataTransfer(); t.items.add(new File([b],'a.png',{type:'image/png'})); const i=document.querySelector('#foto-galeria'); i.files=t.files; i.dispatchEvent(new Event('change',{bubbles:true}));})()`);
    await visible('#avances img');
    assert.equal(await p.js('document.querySelector("#avances img").naturalWidth'), 1280);
    await p.cargar('#progreso');
    await visible('#avances img');
    await p.clic('[data-accion="ver-foto"]'); await visible('#hoja img');
    await p.clic('[data-accion="borrar-foto"]'); await p.clic('[data-accion="confirmar-foto"]');
    await p.hasta('!document.querySelector("#avances img")');
    assert.ok(!JSON.stringify(await p.guardado()).includes('blob'), 'las fotos no viven en el estado');
  },
  async 'apuntes, avisos reales, cápsula, enfoque, reto y metas'(p) {
    await cdp('Browser.grantPermissions', { permissions: ['notifications'], browserContextId: p.browserContextId });
    const bajadas = join(temporal, 'ics'); mkdirSync(bajadas);
    await cdp('Browser.setDownloadBehavior', { behavior: 'allow', downloadPath: bajadas, browserContextId: p.browserContextId });
    const adelantar = (ms) => p.js(`(()=>{const D=Date; const r=D.now.bind(D); const m=${ms}; window.Date=class extends D{constructor(...a){if(a.length)super(...a); else super(r()+m);} static now(){return r()+m;}};})()`);
    await p.entrar();
    await p.trabajador();
    // Reto
    await p.clic('[data-accion="revelar-reto"]');
    await p.js('document.querySelector("#reto").scrollIntoView({block:"center"})'); await p.captura('reto');
    const reto = await p.texto('#reto h3');
    await p.cargar();
    assert.equal(await p.texto('#reto h3'), reto, 'el reto no cambia al recargar');
    await p.clic('[data-accion="cumplir-reto"]');
    assert.equal(xp(await p.guardado()), 50);
    // Apuntes
    await p.clic('#acceso-apuntes [data-accion="ir"]');
    await p.hasta('!!document.querySelector("#ap-texto")');
    await p.poner('#ap-texto', 'Repasar matemáticas <img src=x onerror=alert(1)>'); await p.poner('#ap-etiqueta', 'estudio'); await p.enviar('apunte');
    await p.poner('#ap-texto', 'Comprar huevo'); await p.enviar('apunte');
    assert.equal(xp(await p.guardado()), 60, 'solo el primer apunte del día suma');
    await p.poner('#ap-buscar', 'MATEMATICAS');
    assert.equal(await p.js('document.querySelectorAll("#lista-apuntes [data-accion=editar-apunte]").length'), 1);
    assert.equal(await p.js('document.querySelectorAll("#lista-apuntes img").length'), 0, 'el texto se escapa');
    await p.captura('apuntes');
    await p.clic('[data-accion="editar-apunte"]');
    await p.poner('#hoja textarea', 'Repasar álgebra'); await p.enviar('editar-apunte');
    assert.ok((await p.guardado()).apuntes.some((a) => a.texto === 'Repasar álgebra'));
    // Cápsula
    await p.clic('[data-accion="ap-pestana"][data-valor="capsulas"]');
    await p.poner('#cap-texto', 'SECRETO DEL FUTURO'); await p.clic('[name="dias"][value="30"]'); await p.enviar('capsula');
    assert.doesNotMatch(await p.js('document.body.innerHTML'), /SECRETO DEL FUTURO/, 'sellada: no aparece en la página');
    assert.ok(!(await p.js('!!document.querySelector("[data-accion=abrir-capsula]")')));
    await p.captura('capsula');
    // Recordatorio exacto con notificación real; el reloj se adelanta en vez de esperar
    await p.clic('[data-accion="ap-pestana"][data-valor="recordatorios"]');
    const hora = await p.js('(()=>{const d=new Date(Date.now()+120000); return [d.getHours(),d.getMinutes()].map(n=>String(n).padStart(2,"0")).join(":")})()');
    await p.poner('#r-titulo', 'Estudiar, ya'); await p.poner('#r-hora', hora); await p.poner('#r-etiqueta', 'estudio'); await p.poner('#r-repetir', 'diario'); await p.enviar('propio');
    await p.captura('recordatorio-propio');
    await p.clic('[data-accion="al-calendario"]');
    let ics; for (let i = 0; i < 100 && !ics; i++) { ics = readdirSync(bajadas).find((f) => f.endsWith('.ics')); await pausa(50); }
    assert.match(readFileSync(join(bajadas, ics), 'utf8'), /BEGIN:VALARM[\s\S]*END:VCALENDAR/);
    // Se anota lo que Chrome confirma haber mostrado: getNotifications() consulta el centro de avisos de Windows y a veces no contesta.
    await p.js('(()=>{window.mostradas=[];const P=ServiceWorkerRegistration.prototype;const o=P.showNotification;P.showNotification=function(t,x){return o.call(this,t,x).then((r)=>{mostradas.push(t);return r})}})()');
    await adelantar(125000);
    await p.js('document.dispatchEvent(new Event("visibilitychange"))');
    await p.hasta('mostradas.some((t) => t.includes("Estudiar, ya"))', 45000); // depende del service worker, como trabajador()
    await p.ir('inicio');
    assert.match(await p.texto('#recordatorios'), /Estudiar, ya/);
    // Cápsula 31 días después
    await p.cargar('#apuntes'); await adelantar(31 * 864e5);
    await p.clic('[data-accion="ap-pestana"][data-valor="capsulas"]');
    await p.clic('[data-accion="abrir-capsula"]');
    assert.match(await p.texto('#hoja'), /SECRETO DEL FUTURO/);
    // Enfoque: sonido, bloqueo de otros relojes, recarga y XP
    await p.cargar('#habitos');
    const antes = xp(await p.guardado());
    await p.clic('[data-accion="batalla-minutos"][data-valor="45"]');
    await p.clic('[data-accion="batallar"]');
    assert.equal(await p.js('import("./js/ambiente.js").then(m=>new Promise(o=>setTimeout(()=>o(m.ambienteSonando()),300)))'), true, 'suena la lluvia');
    assert.match(await p.texto('#descanso .numero'), /^4[45]:/);
    await p.js('document.querySelector("#enfoque").scrollIntoView({block:"center"})'); await p.captura('enfoque');
    await p.clic('[data-accion="pausa"]');
    assert.match(await p.texto('#descanso'), /Enfoque/, 'otro cronómetro no lo interrumpe');
    await p.cargar('#habitos');
    assert.match(await p.texto('#enfoque'), /En batalla/, 'sobrevive a una recarga');
    await adelantar(45 * 60000 + 1000);
    await p.hasta('document.querySelector("#descanso").classList.contains("fin")');
    let e = await p.guardado();
    assert.equal(xp(e), antes + 25);
    assert.equal(Math.max(...Object.values(e.dias).map((d) => d.enfoque ?? 0)), 45);
    await p.cargar('#habitos');
    await p.clic('[data-accion="batallar"]'); await p.clic('[data-accion="rendirse"]');
    assert.equal(xp(await p.guardado()), antes + 25, 'rendirse no suma');
    assert.equal(await p.js('document.querySelector("#descanso").hidden'), true);
    // Metas
    await p.ir('progreso');
    await p.clic('[data-accion="nueva-meta"]'); await p.poner('#m-titulo', 'Correr 5 km'); await p.poner('#m-hitos', 'Uno\nDos\nTres'); await p.enviar('meta');
    for (const n of [2, 3]) { await p.clic('[data-accion="nueva-meta"]'); await p.poner('#m-titulo', `Meta ${n}`); await p.poner('#m-hitos', ''); await p.enviar('meta'); }
    assert.equal((await p.guardado()).metas.length, 3, 'metas sin tope');
    await p.clic('[data-accion="hito"]');
    assert.match(await p.texto('.meta'), /33%/);
    await p.js('document.querySelector("#metas").scrollIntoView({block:"start"})'); await p.captura('metas');
    // Rutina rápida guiada completa
    await p.ir('fitness');
    for (const t of ['hiit', 'core', 'movilidad']) { await p.clic(`[data-accion="rapida-tipo"][data-valor="${t}"]`); assert.ok(await p.js('document.querySelectorAll("[data-accion=rapida]").length') >= 5); }
    await p.js('document.querySelector("#rapidas").scrollIntoView({block:"center"})'); await p.captura('rapidas');
    await p.clic('[data-accion="rapida"]'); await p.captura('rapida');
    const previo = xp(await p.guardado());
    await p.clic('[data-accion="empezar-rapida"]');
    await p.js('(()=>{const r=Date.now; let m=0; Date.now=()=>r()+(m+=20000);})()');
    await p.hasta('/completada/.test(document.querySelector("#toast").textContent)');
    assert.equal(xp(await p.guardado()), previo + 20);
    // Momentos nuevos de recetas
    await p.cargar('#fitness');
    await p.clic('[data-accion="pestana"][data-valor="comida"]');
    for (const m of ['preentreno', 'escuela']) { await p.clic(`[data-accion="momento"][data-valor="${m}"]`); assert.ok(await p.js('document.querySelectorAll("[data-accion=receta]").length') >= 10, m); }
    await p.js('document.querySelector("[data-accion=momento]").scrollIntoView({block:"center"})'); await p.captura('recetas');
    await p.clic('[data-accion="receta"]'); await p.clic('[data-accion="comer-receta"]');
    e = await p.guardado();
    assert.equal(Object.values(e.dias).flatMap((d) => d.comidas ?? []).at(-1).momento, 'comida');
  },
  async 'invitado que crea cuenta y conserva su avance'(p) {
    await p.cargar();
    await p.clic('[data-accion="invitado"]');
    await p.hasta('!!document.querySelector("#b-peso")');
    await p.poner('#b-peso', 60); await p.poner('#b-estatura', 165); await p.poner('#b-edad', 16); await p.enviar('paso');
    await p.enviar('paso'); await p.enviar('paso'); await p.enviar('paso');
    await p.clic('[name="habito"][value="biblia"]'); await p.enviar('paso');
    assert.match(await p.texto(), /menor de 18/);
    await p.clic('[data-accion="empezar"]');
    await p.clic('[data-accion="habito-hoy"][data-valor="biblia"]');
    await p.ir('perfil');
    await p.poner('#a-usuario', 'luis'); await p.poner('#a-clave', 'secreto'); await p.enviar('proteger');
    await p.hasta('document.querySelector("#vista").textContent.includes("Usuario: luis")');
    await p.js('window.vieja = true');
    await p.clic('[data-accion="salir"]');
    await p.hasta('!window.vieja && !!document.querySelector("#vista")?.dataset.listo');
    // Se borra localStorage: la cuenta y sus datos vuelven desde IndexedDB.
    await p.js('localStorage.clear()');
    await p.cargar();
    await p.poner('#a-usuario', 'luis'); await p.poner('#a-clave', 'secreto'); await p.enviar('entrar');
    await p.hasta('!document.querySelector("#nav").hidden');
    assert.equal(xp(await p.guardado()), 40);
  },
  async 'inicio, check-in, hábitos y recarga'(p) {
    await p.entrar();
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
    await p.entrar('#habitos');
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
    assert.equal((await p.guardado()).habitos.length, 7, 'sin tope de hábitos');
    for (const id of ['bateria', 'proyectos']) { await p.clic(`[data-accion="quitar-habito"][data-valor="${id}"]`); await p.clic('[data-accion="confirmar-quitar"]'); }
    assert.equal((await p.guardado()).habitos.length, 5);
    await p.captura('habitos');
    // La pausa activa termina, suma y suena; se adelanta el reloj para no esperar 5 minutos.
    await p.clic('[data-accion="pausa"]');
    await p.js('(()=>{const r=Date.now; Date.now=()=>r()+301000;})()');
    await p.hasta('document.querySelector("#descanso").classList.contains("fin")');
    assert.equal(Object.values((await p.guardado()).dias)[0].pausas, 1);
  },
  async 'bitácora, marca a superar, historial y cronómetro'(p) {
    await p.entrar('#fitness');
    await p.clic('[data-accion="entorno"][data-valor="gym"]');
    await p.poner('#b-ejercicio', 'press-de-banca');
    assert.match(await p.texto('#marca'), /Primera vez/);
    await p.clic('[data-accion="reemplazar"]');
    assert.equal(await p.js('document.querySelectorAll("#hoja [data-accion=elegir]").length'), 3);
    await p.clic('[data-accion="cerrar-hoja"]');
    await p.poner('#s-peso', 0); await p.poner('#s-reps', 10); await p.enviar('serie');
    assert.ok(await p.js('document.querySelector("#toast").classList.contains("error")'), 'pide los kilos');
    await p.poner('#s-fecha', '2026-01-05'); await p.poner('#s-peso', 40); await p.poner('#s-series', 3); await p.poner('#s-reps', 10); await p.enviar('serie');
    assert.ok(await p.js('document.querySelector("#descanso").hidden'), 'un registro pasado no inicia el descanso');
    assert.match(await p.texto('#marca'), /Marca a superar.*40 kg × 10.*Última vez/s);
    await p.poner('#s-peso', 45); await p.poner('#s-reps', 8); await p.enviar('serie');
    await p.hasta('/^1:/.test(document.querySelector("#descanso .numero").textContent)');
    let e = await p.guardado();
    assert.deepEqual(e.entrenos.map((x) => x.series.length), [3, 1]);
    assert.equal(xp(e), 200, 'cada día: entreno 60 + hábito 40, una sola vez');
    assert.match(await p.texto('#historial'), /2 sesiones/);
    assert.equal(await p.js('document.querySelectorAll(".grafica circle").length'), 2);
    await p.clic('.grafica g[data-valor="0"]');
    assert.match(await p.texto('#g-valor'), /53\.3 kg/, 'la gráfica da el dato de cada punto');
    await p.js('document.querySelector("#historial").scrollIntoView({block:"center"})'); await p.captura('historial');
    for (const s of [60, 90, 120, 180]) {
      await p.clic(`[data-accion="descanso"][data-valor="${s}"]`);
      await p.clic('[data-accion="descansar"]');
      assert.equal(await p.texto('#descanso .numero'), `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`);
    }
    await p.js('(()=>{const r=Date.now; Date.now=()=>r()+181000;})()');
    await p.hasta('document.querySelector("#descanso .numero").textContent === "¡Tiempo!"');
    await p.clic('[data-accion="reloj-parar"]');
    await p.clic('[data-accion="borrar-serie"]');
    e = await p.guardado();
    assert.equal(e.entrenos.length, 1, 'borrar la última serie quita el entreno del día');
    await p.clic('[data-accion="borrar-sesion"]'); await p.clic('[data-accion="confirmar-sesion"]');
    e = await p.guardado();
    assert.equal(e.entrenos.length, 0); assert.equal(xp(e), 0);
    await p.cargar('#fitness'); await p.captura('bitacora');
  },
  async 'rangos, emblema y silueta por fuerza'(p) {
    await p.entrar('#fitness');
    await p.clic('[data-accion="pestana"][data-valor="rangos"]');
    await p.poner('#r-peso', 70); await p.enviar('peso-corporal');
    assert.match(await p.texto('#rango-global'), /Por descubrir/);
    assert.equal(await p.js('document.querySelectorAll(".musculo.vacio").length'), 9, 'todo en gris sin registros');
    await p.captura('rangos-vacio');
    // Fuerza creciente en 3 grupos: el emblema debe pasar por los 9 rangos con dibujos distintos.
    const vistos = new Map();
    const colores = new Set();
    for (const f of [0.02, 0.16, 0.29, 0.41, 0.54, 0.66, 0.78, 0.92, 1.05]) {
      await p.js(`(async()=>{const {ESTANDARES}=await import('./js/datos/estandares.js'); const s=(id)=>({ejercicioId:id,peso:Math.max(1,Math.ceil(70*(ESTANDARES[id].base+(ESTANDARES[id].elite-ESTANDARES[id].base)*${f})*2)/2),reps:1,rpe:9});
        const e=JSON.parse(localStorage['kyzen:local']); e.ajustes.tema=null; e.fuerza={elegidos:['press-de-banca','jalon-al-pecho','sentadilla-con-barra']}; e.entrenos=[{id:'x',fecha:'2026-01-05',entorno:'gym',series:e.fuerza.elegidos.map(s)}]; e.modificado=Date.now()+1e6*${f}+1e5; localStorage['kyzen:local']=JSON.stringify(e);})()`);
      await p.cargar('#fitness');
      await p.clic('[data-accion="pestana"][data-valor="rangos"]');
      const r = await p.js('document.querySelector("header .logo").dataset.rango');
      assert.equal(await p.js('document.querySelector("#rango-global").dataset.rango'), r, 'el emblema es el del Rango Global');
      vistos.set(r, await p.js('document.querySelector("header .logo").innerHTML.replace(/lg\\d+/g,"")'));
      colores.add(await p.js('getComputedStyle(document.querySelector(".musculo[data-valor=pecho] path")).fill'));
      await p.captura(`rango-${vistos.size}-${r}`);
    }
    assert.deepEqual([...vistos.keys()], ['hierro', 'bronce', 'plata', 'oro', 'platino', 'esmeralda', 'diamante', 'campeon', 'elite']);
    assert.equal(new Set(vistos.values()).size, 9, 'cada rango dibuja un emblema distinto');
    assert.equal(colores.size, 9, 'la silueta cambia de color con cada rango');
    assert.equal(await p.js('document.querySelectorAll(".musculo.vacio").length'), 5, 'hombros, brazos y core siguen sin registro, de frente y espalda');
    await p.clic('.musculo[data-valor="brazos"]');
    assert.match(await p.texto('#detalle-grupo'), /Brazos: sin registro/);
    // El simulador no guarda nada y dice cuánto falta.
    const antes = await p.guardado();
    await p.poner('#sim-peso', 60); await p.poner('#sim-reps', 8); await p.enviar('simular');
    assert.match(await p.texto('#sim-resultado'), /(Bronce|Plata|Oro) (I|II|III).*\+[\d.]+ kg/s);
    assert.deepEqual((await p.guardado()).entrenos, antes.entrenos);
    await p.js('document.querySelector("#simulador").scrollIntoView({block:"center"})'); await p.captura('simulador');
    // El emblema es el del Rango Global con cualquier tema.
    await p.ir('perfil');
    for (const tema of ['imparable', 'crecimiento', 'disciplina', 'profesional']) {
      await p.clic(`[data-accion="tema"][data-valor="${tema}"]`);
      assert.equal(await p.js('document.querySelector("header .logo").dataset.rango'), 'elite');
    }
    await p.clic('[data-accion="tema"][data-valor=""]');
    assert.equal(await p.js('document.querySelector("header .logo").dataset.rango'), 'elite');
  },
  async 'KYZEN PRO: planes, código, beneficios y herramientas abiertas'(p) {
    const CODIGO = process.env.KYZEN_CODIGO ?? readFileSync(join(RAIZ, 'pruebas/codigo-pro.local'), 'utf8').trim();
    const bajadas = join(temporal, 'super'); mkdirSync(bajadas);
    await cdp('Browser.setDownloadBehavior', { behavior: 'allow', downloadPath: bajadas, browserContextId: p.browserContextId });
    await p.entrar();
    await p.js(`(()=>{const e=JSON.parse(localStorage['kyzen:local']); e.ajustes.creador=false; e.perfil.peso=70; const d=new Date(); const f=(i)=>{const x=new Date(d.getFullYear(),d.getMonth(),d.getDate()-i); return [x.getFullYear(),String(x.getMonth()+1).padStart(2,'0'),String(x.getDate()).padStart(2,'0')].join('-')}; for(const i of [2,3,4]) e.dias[f(i)]={xp:{a:10}}; e.modificado=Date.now()+1000; localStorage['kyzen:local']=JSON.stringify(e);})()`);
    await p.cargar();
    assert.match(await p.texto(), /🔥 0/, 'un día perdido rompe la racha en Gratis');
    await p.clic('[data-accion="ir"][data-valor="pro"]');
    await p.hasta('!!document.querySelector("#planes")');
    const planes = await p.js('[...document.querySelectorAll(".plan")].map(b=>b.innerText.replace(/\\s+/g," ").trim())');
    assert.match(planes.join('|'), /Semanal \$39 MXN \/ semana\|Mensual \$99 MXN \/ mes\|Más popular \/ Ahorra 40% Anual \$699 MXN \/ año/);
    await p.captura('pro');
    await p.clic('.plan[data-valor="mensual"]');
    assert.match(await p.texto('#activar-pro'), /\$99 MXN/);
    assert.match(await p.texto('#comparar'), /Sin límiteSin límite.*Escudos de racha.*2 al mes.*x1\.5.*Espejo KYZEN.*Avanzado.*Respaldo.*7 días.*Obsidiana y Aurora/s);
    for (const w of [320, 820, 390]) { await p.c('Emulation.setDeviceMetricsOverride', { width: w, height: 844, deviceScaleFactor: 1, mobile: w < 700 }); await p.sinDesborde(`PRO a ${w}px`); }
    // Gratis: sin topes en ninguna herramienta.
    await p.ir('fitness'); await p.clic('[data-accion="pestana"][data-valor="comida"]');
    await p.poner('#n-texto', 'unicornio'); await p.enviar('analizar');
    for (let i = 0; i < 6; i++) { await p.poner('#n-texto', '2 huevos'); await p.enviar('analizar'); assert.ok(!(await p.js('document.querySelector("#hoja").open')), `análisis ${i + 1}`); }
    assert.ok(await p.js('document.querySelectorAll("#sugerencias [data-accion=receta]").length') === 2, 'sugiere recetas');
    await p.poner('#k-texto', 'huevo, tortilla, espinaca'); await p.enviar('con-lo-que-tengo');
    for (let i = 0; i < 5; i++) await p.clic('[data-accion="otra-idea"]');
    assert.ok(await p.js('!!document.querySelector("#idea") && !document.querySelector("#hoja").open'), 'alacena sin tope');
    await p.poner('#super-texto', 'Huevo, tortillas, huevo'); await p.enviar('super');
    assert.equal((await p.guardado()).super.length, 2);
    await p.clic('[data-accion="super-exportar"]');
    let lista; for (let i = 0; i < 100 && !lista; i++) { lista = readdirSync(bajadas).find((f) => f.endsWith('.txt')); await pausa(50); }
    assert.match(readFileSync(join(bajadas, lista), 'utf8'), /☐ Huevo/);
    await p.clic('[data-accion="pestana"][data-valor="rangos"]');
    assert.ok(!(await p.js('!!document.querySelector("#comparativa")'))); assert.match(await p.texto('#rankeados'), /de 58/, 'los 58 se rankean en Gratis');
    await p.ir('habitos');
    for (let i = 0; i < 3; i++) { await p.poner('#h-nombre', `Extra ${i}`); await p.enviar('habito'); }
    assert.equal((await p.guardado()).habitos.length, 9, 'hábitos sin tope');
    await p.ir('progreso'); assert.ok(!(await p.js('!!document.querySelector("#espejo-pro .columnas")')));
    await p.ir('perfil'); await p.clic('[data-accion="puntos"]'); await p.hasta('document.querySelector("#hoja").open');
    assert.ok(!(await p.js('!!document.querySelector("[data-accion=volver-a]")'))); await p.clic('[data-accion="cerrar-hoja"]');
    // Código
    await p.js('location.hash="pro"'); await p.hasta('!!document.querySelector("#pro-codigo")');
    await p.poner('#pro-codigo', 'KYZEN-PRO-0000'); await p.enviar('codigo-pro');
    await p.hasta('document.querySelector("#toast").classList.contains("error")');
    assert.ok(!(await p.js('!!document.querySelector("#pro-activo")')));
    await p.poner('#pro-codigo', ` ${CODIGO.toLowerCase()} `); await p.enviar('codigo-pro');
    await p.hasta('!!document.querySelector("#pro-activo")');
    await p.captura('pro-activo');
    // Beneficios
    await p.ir('inicio');
    assert.ok(await p.js('!!document.querySelector("header .insignia-pro")'), 'insignia PRO');
    const antes = xp(await p.guardado());
    await p.clic('[data-accion="habito-hoy"][data-valor="biblia"]');
    assert.equal(xp(await p.guardado()) - antes, 60, 'x1.5 de 40 XP');
    await p.ir('perfil'); await p.clic('[data-accion="tema"][data-valor="elite"]');
    assert.equal(await p.js('document.documentElement.dataset.tema'), 'elite');
    await p.captura('perfil-pro');
    for (const t of ['obsidiana', 'aurora']) { await p.clic(`[data-accion="tema"][data-valor="${t}"]`); assert.equal(await p.js('document.documentElement.dataset.tema'), t); await p.ir('inicio'); await pausa(700); await p.captura(`pro-${t}`); await p.ir('perfil'); }
    // Respaldo automático: guarda cómo estaba el día y permite volver.
    await p.clic('[data-accion="puntos"]'); await p.hasta('document.querySelector("#hoja").open && !!document.querySelector("[data-accion=volver-a]")');
    await pausa(700); await p.captura('respaldos'); await p.clic('[data-accion="cerrar-hoja"]');
    await p.poner('#p-nombre', 'Cambiado'); await p.enviar('perfil'); assert.equal((await p.guardado()).perfil.nombre, 'Cambiado');
    await p.clic('[data-accion="puntos"]'); await p.hasta('document.querySelector("#hoja").open && !!document.querySelector("[data-accion=volver-a]")');
    await p.clic('[data-accion="volver-a"]'); await p.hasta('!!document.querySelector("[data-accion=confirmar-importar]")');
    await p.clic('[data-accion="confirmar-importar"]');
    assert.equal((await p.guardado()).perfil.nombre, 'Miza', 'vuelve al punto del día');
    await p.ir('inicio'); await p.clic('[data-accion="habito-hoy"][data-valor="biblia"]'); // el punto era de antes de marcarlo
    // Espejo avanzado
    await p.ir('progreso');
    assert.equal(await p.js('document.querySelectorAll("#espejo-pro .columnas button").length'), 8);
    for (const m of ['entrenos', 'volumen', 'habitos', 'animo', 'sueno', 'xp']) { await p.clic(`[data-accion="medida-pro"][data-valor="${m}"]`); assert.doesNotMatch(await p.js('document.querySelector("#espejo-pro").innerHTML'), /NaN|undefined|null/, m); }
    assert.match(await p.texto('#espejo-pro'), /30 días contra los 30 anteriores.*Hábitos cumplidos.*Constancia/s);
    for (const w of [320, 820, 390]) { await p.c('Emulation.setDeviceMetricsOverride', { width: w, height: 844, deviceScaleFactor: 1, mobile: w < 700 }); await p.dentroDeTarjetas(`Espejo avanzado a ${w}px`); }
    await p.js('document.querySelector("#espejo-pro").scrollIntoView({block:"start"})'); await p.captura('espejo-pro');
    await p.ir('fitness'); await p.clic('[data-accion="pestana"][data-valor="rangos"]');
    assert.ok(await p.js('!!document.querySelector("#comparativa")'));
    // Escudo: con PRO desde hace una semana, un día perdido se cubre solo.
    await p.js(`(()=>{const c=JSON.parse(localStorage['kyzen-cuentas']); c.pro.desde='2026-01-01'; c.modificado=Date.now()+1000; localStorage['kyzen-cuentas']=JSON.stringify(c); const e=JSON.parse(localStorage['kyzen:local']); const d=new Date(); for(const [f] of Object.entries(e.dias)) if(e.dias[f].escudo) throw new Error('escudo antes de tiempo'); e.modificado=Date.now()+2000; localStorage['kyzen:local']=JSON.stringify(e);})()`);
    await p.cargar();
    assert.equal(Object.values((await p.guardado()).dias).filter((d) => d.escudo).length, 1);
    assert.match(await p.texto(), /🔥 4/, 'la racha sigue: 3 días y hoy, sin sumar el escudo');
    // PRO no viaja en el respaldo y quitarlo no borra nada.
    assert.ok(!JSON.stringify(await p.guardado()).includes('"pro"'));
    await p.js('location.hash="pro"'); await p.hasta('!!document.querySelector("[data-accion=quitar-pro]")');
    await p.clic('[data-accion="quitar-pro"]'); await p.clic('[data-accion="confirmar-quitar-pro"]');
    await p.hasta('!!document.querySelector("#planes")');
    assert.equal((await p.guardado()).habitos.length, 9);
    assert.equal(await p.js('document.documentElement.dataset.tema'), 'inicio');
  },
  async 'ilustraciones, videos y fotos'(p) {
    await p.entrar('#fitness');
    await p.clic('[data-accion="pestana"][data-valor="tecnica"]');
    const ids = await p.js('[...document.querySelectorAll("#lista-ejercicios [data-accion=ficha]")].map(b=>b.dataset.valor)');
    assert.equal(ids.length, 58);
    const videos = new Set();
    for (const id of ids) {
      await p.clic(`#lista-ejercicios [data-valor="${id}"]`);
      const f = await p.js('(()=>{const h=document.querySelector("#hoja"); const a=h.querySelector(".video a"); return {anima:h.querySelectorAll(".ilustra > .figura animate").length, fases:h.querySelectorAll(".fases svg").length, distintas:h.querySelectorAll(".fases svg")[0]?.innerHTML!==h.querySelectorAll(".fases svg")[1]?.innerHTML, url:a.href, t:a.textContent, r:a.rel, mal:/NaN|undefined/.test(h.innerHTML)}})()');
      assert.ok(f.anima > 0 && f.fases === 2 && f.distintas && !f.mal, `ilustración de ${id}`);
      assert.match(f.url, /^https:\/\/www\.youtube\.com\/watch\?v=[\w-]{11}$/); assert.match(f.t, /Ver video de técnica correcta/); assert.equal(f.r, 'noopener');
      videos.add(f.url);
    }
    assert.ok(videos.size >= 56);
    await p.captura('ficha');
    // La animación se mueve de verdad.
    const forma = () => p.js('(()=>{const e=document.querySelector("#hoja .ilustra > .figura animate").parentElement; return e.getBoundingClientRect().toJSON()})()');
    const a = await forma(); await p.js('document.querySelector("#hoja .ilustra > .figura").setCurrentTime(1.6)'); await pausa(80);
    assert.notDeepEqual(await forma(), a);
    await p.clic('[data-accion="cerrar-hoja"]');
    await p.clic('[data-accion="pestana"][data-valor="comida"]');
    let total = 0; let fotos = 0;
    for (const m of ['desayuno', 'comida', 'cena', 'snack', 'escuela', 'preentreno']) {
      await p.clic(`[data-accion="momento"][data-valor="${m}"]`);
      await p.js('document.querySelectorAll("img[data-plato]").forEach(i=>{i.loading="eager"})');
      await p.hasta('[...document.querySelectorAll("img[data-plato]")].every(i=>i.complete&&i.naturalWidth>0)');
      for (const id of await p.js('[...document.querySelectorAll("section:last-of-type [data-accion=receta], [data-accion=receta]")].map(b=>b.dataset.valor)')) {
        await p.clic(`[data-accion="receta"][data-valor="${id}"]`);
        const r = await p.js('(()=>{const h=document.querySelector("#hoja"); return {svg:!!h.querySelector(".plato svg"), foto:!!h.querySelector(".plato img"), credito:h.querySelector(".credito").textContent, url:h.querySelector(".video a").href, t:h.querySelector(".video a").textContent}})()');
        assert.ok(r.svg && (!r.foto || /Foto de referencia: .+, .*(CC|domain|Dominio|PDM)/i.test(r.credito)), `foto de ${id}: ${r.credito}`);
        assert.match(r.url, /watch\?v=[\w-]{11}$/); assert.match(r.t, /Ver video de preparación/);
        total++; fotos += r.foto;
      }
    }
    assert.equal(total, 64); console.log(`  ${fotos} de 64 recetas con foto real`);
    await p.captura('receta-foto');
    // Sin la foto queda el dibujo.
    await p.js('document.querySelector("#hoja .plato img")?.dispatchEvent(new Event("error"))');
    assert.ok(await p.js('!document.querySelector("#hoja .plato img") && !!document.querySelector("#hoja .plato svg")'));
    // Sin rastros de lo eliminado en ninguna pantalla.
    await p.clic('[data-accion="cerrar-hoja"]');
    let todo = '';
    for (const r of ['inicio', 'progreso', 'habitos', 'perfil', 'fitness']) { await p.ir(r); todo += await p.js('document.body.innerHTML'); }
    for (const x of ['bitacora', 'rangos', 'tecnica', 'comida']) { await p.clic(`[data-accion="pestana"][data-valor="${x}"]`); todo += await p.js('document.body.innerHTML'); }
    assert.doesNotMatch(todo, /gemini|api key|generar (otra )?rutina|buscar actualizaci|miza ai/i);
  },
  async 'nutrición, agua y recetas'(p) {
    await p.entrar('#fitness');
    await p.clic('[data-accion="pestana"][data-valor="comida"]');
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
  },
  async 'temas, niveles, exportar e importar'(p) {
    const bajadas = join(temporal, 'bajadas');
    mkdirSync(bajadas);
    await cdp('Browser.setDownloadBehavior', { behavior: 'allow', downloadPath: bajadas, browserContextId: p.browserContextId });
    await p.entrar('#perfil');
    const fondos = new Set();
    for (const t of ['inicio', 'disciplina', 'profesional', 'crecimiento', 'imparable', 'elite']) {
      await p.clic(`[data-accion="tema"][data-valor="${t}"]`);
      assert.equal(await p.js('document.documentElement.dataset.tema'), t);
      fondos.add(await p.js('getComputedStyle(document.documentElement).getPropertyValue("--acento")'));
      await p.captura(`tema-${t}`);
    }
    assert.equal(fondos.size, 6);
    await p.poner('#p-nombre', 'Miza <b>'); await p.poner('#p-peso', 68.5); await p.enviar('perfil');
    await p.clic('[data-accion="exportar"]');
    let archivo;
    for (let i = 0; i < 100 && !archivo; i++) { archivo = readdirSync(bajadas).find((f) => f.endsWith('.json')); await pausa(50); }
    assert.ok(archivo, 'se descargó el respaldo');
    const ruta = join(bajadas, archivo);
    const texto = readFileSync(ruta, 'utf8');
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
    assert.equal(e.perfil.nombre, 'Miza <b>');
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
    await p.entrar();
    for (const [ancho, alto] of [[320, 640], [390, 844], [820, 1180], [1366, 768]]) {
      await p.c('Emulation.setDeviceMetricsOverride', { width: ancho, height: alto, deviceScaleFactor: 1, mobile: ancho < 700 });
      for (const r of ['inicio', 'progreso', 'habitos', 'perfil', 'fitness']) {
        await p.ir(r);
        await p.sinDesborde(`${r} a ${ancho}px`); await p.dentroDeTarjetas(`${r} a ${ancho}px`);
        if (ancho >= 820) await p.captura(`${r}-${ancho}`);
      }
      for (const t of ['tecnica', 'rangos', 'comida', 'bitacora']) { await p.clic(`[data-accion="pestana"][data-valor="${t}"]`); await p.sinDesborde(`${t} a ${ancho}px`); await p.dentroDeTarjetas(`${t} a ${ancho}px`); }
      await p.js('location.hash="apuntes"'); await p.hasta('!!document.querySelector("#ap-texto")');
      for (const t of ['recordatorios', 'capsulas', 'apuntes']) { await p.clic(`[data-accion="ap-pestana"][data-valor="${t}"]`); await p.sinDesborde(`apuntes/${t} a ${ancho}px`); }
    }
  },
  async 'instalable y sin internet'(p) {
    await p.entrar();
    // Una página abierta justo durante la instalación puede no quedar controlada; la siguiente apertura sí debe estarlo.
    await p.trabajador();
    await p.cargar();
    await p.hasta('navigator.serviceWorker.controller !== null').catch(async (e) => {
      const estado = await p.js(`(async()=>{const r=await navigator.serviceWorker.getRegistration(); const c=await caches.keys(); return JSON.stringify({instalando:r?.installing?.state,espera:r?.waiting?.state,activo:r?.active?.state,caches:c,archivos:c[0]?(await (await caches.open(c[0])).keys()).length:0})})()`);
      throw new Error(`${e.message}\n  Service worker: ${estado}`);
    });
    const { installabilityErrors } = await p.c('Page.getInstallabilityErrors');
    // El modo incógnito del contexto de prueba no cuenta como fallo de la app.
    assert.deepEqual(installabilityErrors.map((x) => x.errorId).filter((x) => x !== 'in-incognito'), []);
    const faltan = await p.js(`(async()=>{const c=await caches.open((await caches.keys()).find((k)=>/^kyzen-\\d/.test(k))); const g=(await c.keys()).map(r=>r.url); return performance.getEntriesByType('resource').map(r=>r.name).filter(u=>!g.includes(u)&&!u.endsWith('sw.js')&&!u.includes('/comidas/'));})()`);
    assert.deepEqual(faltan, [], 'todo lo que carga la app está en la caché');
    await p.c('Network.enable');
    await p.c('Network.emulateNetworkConditions', { offline: true, latency: 0, downloadThroughput: 0, uploadThroughput: 0 });
    await p.cargar('#fitness');
    assert.match(await p.texto(), /Guardar en mi bitácora/);
  },
  async 'app nativa: el puente pierde respuestas y aun así arranca y programa'(p) {
    await p.entrar();
    await p.js(`(()=>{const k='kyzen:'+JSON.parse(localStorage.getItem('kyzen-cuentas')).activa, e=JSON.parse(localStorage.getItem(k)); e.ajustes.notificaciones=true; e.ajustes.sonidoAviso='pulso'; e.propios=[{id:'a',titulo:'Repasar',etiqueta:'estudio',fecha:'2020-01-01',hora:'23:59',repetir:'diario',activo:true}]; e.modificado=Date.now()+1000; localStorage.setItem(k,JSON.stringify(e));})()`);
    await p.c('Page.addScriptToEvaluateOnNewDocument', { source: `(() => {
      const veces = {}; window.llamadas = [];
      const r = { checkPermissions: { display: 'granted' }, getPending: { notifications: [] }, checkExactNotificationSetting: { exact_alarm: 'granted' } };
      window.Capacitor = { isNativePlatform: () => true, nativeCallback() {}, nativePromise: (p, m, o) => { llamadas.push([m, o]); veces[m] = (veces[m] ?? 0) + 1; return veces[m] === 1 ? new Promise(() => {}) : Promise.resolve(r[m] ?? {}); } };
    })()` });
    await p.c('Page.navigate', { url: 'about:blank' }); await p.c('Page.navigate', { url: URL_APP });
    await p.hasta('document.querySelector("#vista")?.dataset.listo === "1" && !document.querySelector("#nav").hidden', 8000);
    await p.hasta('llamadas.filter(([m]) => m === "schedule").length >= 2', 20000);
    const avisos = await p.js('llamadas.filter(([m]) => m === "schedule").at(-1)[1].notifications');
    assert.ok(avisos.length >= 59 && avisos.every((n) => n.title.includes('Repasar') && n.schedule.allowWhileIdle && n.isExactNotification && n.channelId === 'kyzen-pulso'), 'programa todos los días con el sonido elegido');
    const canales = Object.fromEntries((await p.js('llamadas.filter(([m]) => m === "createChannel").map(([, o]) => o)')).map((c) => [c.id, c.sound ?? c.importance]));
    assert.deepEqual(canales, { 'kyzen-campana': 'campana.wav', 'kyzen-pulso': 'pulso.wav', 'kyzen-silencio': 2 });
    await p.ir('perfil');
    assert.equal(await p.js('document.querySelector("[data-accion=permiso-avisos]").getAttribute("aria-checked")'), 'true', 'el permiso se refleja aunque haya llegado tarde');
  },
  async 'zonas seguras del teléfono'(p) {
    await p.entrar();
    await p.c('Emulation.setSafeAreaInsetsOverride', { insets: { top: 40, bottom: 24 } });
    await p.ir('perfil');
    await p.js('scrollTo(0, 300)');
    assert.equal(await p.js('getComputedStyle(document.body, "::before").height'), '40px', 'la franja del reloj queda cubierta');
    assert.ok(await p.js('document.querySelector("#nav button").getBoundingClientRect().bottom <= innerHeight - 24'), 'la navegación queda sobre los gestos');
    await p.captura('zonas-seguras');
  },
  async 'página de descarga'(p) {
    await p.c('Page.navigate', { url: `${URL_APP}descargar.html` });
    await p.hasta('document.readyState === "complete" && !!document.querySelector("#descargar")');
    assert.ok(await p.js('[...document.querySelectorAll("a.boton")].every((b) => b.href === "https://github.com/mizkaytreules-ai/kyzen/releases/latest/download/KYZEN.apk")'));
    for (const [w, h] of [[320, 640], [390, 844], [820, 1180], [1366, 768]]) {
      await p.c('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 1, mobile: w < 700 });
      await p.sinDesborde(`descarga a ${w}px`);
      await p.js('document.querySelectorAll("img").forEach((i) => { i.loading = "eager"; })');
      await p.hasta('[...document.images].every((i) => i.complete && i.naturalWidth > 0)');
      if (CAPTURAS) writeFileSync(join(CAPTURAS, `descarga-${w}.png`), Buffer.from((await p.c('Page.captureScreenshot', { format: 'png', captureBeyondViewport: true, clip: { x: 0, y: 0, width: w, height: await p.js('document.documentElement.scrollHeight'), scale: 1 } })).data, 'base64'));
    }
    const rotos = await p.js('[...document.querySelectorAll("a[href^=\\"#\\"]")].filter((a) => !document.querySelector(a.getAttribute("href"))).length');
    assert.equal(rotos, 0, 'enlaces internos válidos');
  },
  async 'descarga universal: detecta cada equipo y ofrece su opción'(p) {
    const CROMO = 'AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0';
    const EQUIPOS = [
      ['android', `Mozilla/5.0 (Linux; Android 15; CPH2637) ${CROMO} Mobile Safari/537.36`, 'Linux armv8l', 5, /Android/, null],
      ['ios', 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.5 Mobile/15E148 Safari/604.1', 'iPhone', 5, /iPhone/, 'Instalar en tu iPhone'],
      ['ipados', 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.5 Safari/605.1.15', 'MacIntel', 5, /iPad/, 'Instalar en tu iPad'],
      ['mac', 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.5 Safari/605.1.15', 'MacIntel', 0, /Mac/, 'Instalar App en tu Computadora'],
      ['windows', `Mozilla/5.0 (Windows NT 10.0; Win64; x64) ${CROMO} Safari/537.36`, 'Win32', 0, /Windows/, 'Instalar App en tu Computadora'],
      ['linux', `Mozilla/5.0 (X11; Linux x86_64) ${CROMO} Safari/537.36`, 'Linux x86_64', 0, /Linux/, 'Instalar App en tu Computadora'],
      ['chromeos', `Mozilla/5.0 (X11; CrOS x86_64 14541.0.0) ${CROMO} Safari/537.36`, 'Linux x86_64', 0, /Chromebook/, 'Instalar App en tu Computadora'],
    ];
    const abrirComo = async ([so, userAgent, platform, toques]) => {
      await p.c('Emulation.setUserAgentOverride', { userAgent, platform });
      await p.c('Emulation.setTouchEmulationEnabled', { enabled: toques > 0, maxTouchPoints: toques || 1 });
      await p.c('Page.navigate', { url: 'about:blank' }); await p.c('Page.navigate', { url: `${URL_APP}descargar.html` });
      await p.hasta(`document.documentElement.dataset.so === "${so}"`);
    };
    for (const e of EQUIPOS) {
      const [so, , , , nombre, boton] = e;
      await abrirComo(e);
      assert.match(await p.texto('#detectado'), nombre, so);
      const visibles = await p.js('[...document.querySelectorAll("#principal .boton")].filter((b) => b.offsetParent).map((b) => b.textContent.trim())');
      assert.deepEqual(visibles, [boton ?? 'Descargar KYZEN.apk'], so);
      assert.equal(await p.js('[...document.querySelectorAll(".equipo")].filter((b) => b.offsetParent).length'), 2, `${so}: abajo quedan las demás plataformas`);
      await p.captura(`descarga-${so}`);
      if (boton?.includes('iP')) {
        await p.clic('#instalar');
        assert.equal(await p.js('document.querySelectorAll("#pasos[open] .pasos li svg").length'), 2, 'modal visual de 2 pasos');
        assert.match(await p.texto('#pasos'), /Compartir[\s\S]*Agregar a inicio/);
        await p.captura(`pasos-${so}`);
      }
      await p.sinDesborde(so);
    }
    // Safari en Mac no ofrece instalador: el botón explica cómo hacerlo.
    await p.c('Page.addScriptToEvaluateOnNewDocument', { source: 'delete window.onbeforeinstallprompt; delete Window.prototype.onbeforeinstallprompt;' });
    await abrirComo(EQUIPOS[3]);
    await p.clic('#instalar'); await p.hasta('document.querySelector("#pasos").open');
    assert.match(await p.texto('#pasos'), /Agregar al Dock/);
    // Con beforeinstallprompt, un clic abre el instalador del navegador.
    await abrirComo(EQUIPOS[4]);
    await p.js('(() => { const e = new Event("beforeinstallprompt", { cancelable: true }); e.prompt = async () => { window.pidio = (window.pidio ?? 0) + 1; }; e.userChoice = Promise.resolve({ outcome: "accepted" }); dispatchEvent(e); window.frenado = e.defaultPrevented; })()');
    await p.clic('#instalar'); await p.hasta('window.pidio === 1');
    assert.ok(await p.js('window.frenado && !document.querySelector("#pasos").open'));
    assert.match(await p.texto('#instalar'), /Instalar App/, 'no dice instalada antes de tiempo');
    await p.js('dispatchEvent(new Event("appinstalled"))');
    assert.match(await p.texto('#principal'), /Abrir KYZEN[\s\S]*quedó instalada/);
    await p.captura('descarga-instalada');
  },
  async 'iconos y requisitos de instalación'(p) {
    for (const ruta of ['descargar.html', '']) {
      await p.c('Page.navigate', { url: 'about:blank' }); await p.c('Page.navigate', { url: URL_APP + ruta });
      await p.hasta('document.readyState === "complete" && !!document.querySelector("link[rel=manifest]")');
      const { installabilityErrors } = await p.c('Page.getInstallabilityErrors');
      assert.deepEqual(installabilityErrors.map((e) => e.errorId).filter((e) => e !== 'in-incognito'), [], `${ruta || 'index'}: Chrome la acepta como instalable`);
      const { errors, data } = await p.c('Page.getAppManifest');
      assert.deepEqual(errors, []); assert.equal(JSON.parse(data).name, 'KYZEN');
      const medidas = await p.js(`(async () => { const m = await (await fetch('manifest.webmanifest')).json(); const lista = [...m.icons.map((i) => [i.src, i.sizes]), ...[...document.querySelectorAll('link[rel~=icon],link[rel=apple-touch-icon]')].map((l) => [l.getAttribute('href'), l.sizes.value])];
        return Promise.all(lista.map(async ([src, sizes]) => { const i = new Image(); i.src = src; await i.decode(); return [src, sizes, i.naturalWidth]; })); })()`);
      for (const [src, sizes, ancho] of medidas) assert.ok(sizes === 'any' ? ancho > 0 : sizes.split(' ').some((t) => t === `${ancho}x${ancho}`), `${src}: ${ancho} de ${sizes}`);
      assert.ok(medidas.length >= 8);
      assert.equal(await p.js('document.querySelector("meta[name=apple-mobile-web-app-capable]").content'), 'yes');
    }
  },
  async 'acceso con llave del dispositivo'(p) {
    await p.c('WebAuthn.enable');
    const { authenticatorId } = await p.c('WebAuthn.addVirtualAuthenticator', { options: { protocol: 'ctap2', transport: 'internal', hasResidentKey: true, hasUserVerification: true, isUserVerified: true, automaticPresenceSimulation: true } });
    await p.cargar();
    assert.match(await p.texto('.rapido'), /Continuar con Google[\s\S]*Continuar con (Windows Hello|Apple|huella)/);
    await p.captura('acceso-rapido');
    await p.clic('[data-accion=google]');
    assert.match(await p.texto('#hoja'), /todavía no está activo/, 'sin configurar no finge que funciona');
    await p.clic('#hoja [data-accion=llave-nueva]'); await p.hasta('!!document.querySelector("#ll-nombre")');
    await p.poner('#ll-nombre', 'Eva <b>'); await p.enviar('llave-nueva');
    await p.hasta('!!document.querySelector("#b-peso")');
    assert.equal(await p.js('document.querySelector("#hoja").open'), false);
    const cuenta = () => p.js('JSON.parse(localStorage.getItem("kyzen-cuentas")).lista[0]');
    const c = await cuenta();
    assert.ok(c.llave.tipo === 'web' && c.llave.id && c.llave.publica && !c.hash, JSON.stringify(c));
    // Cerrar sesión: no se abre sin la llave
    await p.js('delete document.querySelector("#vista").dataset.listo'); await p.clic('[data-accion=salir]');
    await p.hasta('!!document.querySelector("#vista")?.dataset.listo && !!document.querySelector("[data-accion=llave]")');
    assert.equal(await p.js('document.querySelectorAll("[data-accion=abrir-perfil]").length'), 0, 'un perfil con llave no aparece como abierto');
    await assert.rejects(p.js(`import('./js/cuentas.js').then((m) => m.entrarSinClave(${JSON.stringify(c.id)}))`), /protegido/);
    await p.c('WebAuthn.setUserVerified', { authenticatorId, isUserVerified: false });
    await p.clic('[data-accion=llave]'); await p.hasta('document.querySelector("#toast").textContent.includes("Inténtalo otra vez")', 100000);
    assert.equal(await p.js('JSON.parse(localStorage.getItem("kyzen-cuentas")).activa'), null, 'sin verificar no entra');
    await p.c('WebAuthn.setUserVerified', { authenticatorId, isUserVerified: true });
    await p.clic('[data-accion=llave]'); await p.hasta('!!document.querySelector("#b-peso")');
    assert.match(await p.texto(), /Hola, Eva <b>/);
  },
  async 'acceso con Google configurado (Google simulado)'(p) {
    const ID = 'prueba-123.apps.googleusercontent.com';
    let ultima; let alterar = (d) => d;
    const b64 = (x) => Buffer.from(JSON.stringify(x)).toString('base64url');
    const previo = oyentes.get(p.sesion);
    oyentes.set(p.sesion, (m) => {
      if (m.method !== 'Fetch.requestPaused') { previo(m); return; }
      const { requestId, request } = m.params;
      const responder = (tipo, cuerpo, codigo = 200, mas = []) => p.c('Fetch.fulfillRequest', { requestId, responseCode: codigo, responseHeaders: [{ name: 'Content-Type', value: tipo }, ...mas], body: Buffer.from(cuerpo).toString('base64') });
      if (request.url.includes('config.js')) { responder('text/javascript', readFileSync(join(RAIZ, 'js/datos/config.js'), 'utf8').replace("googleClienteId: ''", `googleClienteId: '${ID}'`)); return; }
      ultima = new URL(request.url).searchParams;
      const token = [b64({ alg: 'RS256' }), b64(alterar({ iss: 'https://accounts.google.com', aud: ID, sub: '1077', name: 'Íñigo Núñez', nonce: ultima.get('nonce'), exp: Date.now() / 1000 + 3600 })), 'firma'].join('.');
      responder('text/html', '', 302, [{ name: 'Location', value: `${ultima.get('redirect_uri')}#state=${ultima.get('state')}&id_token=${token}` }]);
    });
    await p.c('Network.enable'); await p.c('Network.setBypassServiceWorker', { bypass: true });
    await p.c('Fetch.enable', { patterns: [{ urlPattern: '*/js/datos/config.js' }, { urlPattern: 'https://accounts.google.com/*' }] });
    await p.cargar();
    const entrar = async () => { await p.js('delete document.querySelector("#vista").dataset.listo'); await p.clic('[data-accion=google]'); await p.hasta('!!document.querySelector("#vista")?.dataset.listo'); };
    // Una respuesta para otra app no entra
    alterar = (d) => ({ ...d, aud: 'otra.apps.googleusercontent.com' });
    await entrar();
    assert.match(await p.texto('#toast'), /otra aplicación/); assert.ok(await p.js('!!document.querySelector("[data-accion=google]")'));
    alterar = (d) => d;
    await entrar();
    await p.hasta('!!document.querySelector("#b-peso")');
    assert.equal(ultima.get('scope'), 'openid profile', 'no pide el correo'); assert.equal(ultima.get('redirect_uri'), URL_APP);
    assert.match(await p.texto(), /Hola, Íñigo Núñez/);
    assert.ok(await p.js('!location.href.includes("id_token") && !JSON.stringify(localStorage).includes("firma")'), 'el token no se conserva');
    await p.js('delete document.querySelector("#vista").dataset.listo'); await p.clic('[data-accion=salir]'); await p.hasta('!!document.querySelector("#vista")?.dataset.listo');
    await entrar(); await p.hasta('!!document.querySelector("#b-peso")');
    assert.equal(await p.js('JSON.parse(localStorage.getItem("kyzen-cuentas")).lista.length'), 1, 'la misma cuenta abre el mismo perfil');
    // Un enlace con una respuesta que este dispositivo no pidió se rechaza
    await p.js('delete document.querySelector("#vista").dataset.listo'); await p.clic('[data-accion=salir]'); await p.hasta('!!document.querySelector("#vista")?.dataset.listo');
    await p.cargar('#state=x&id_token=a.b.c');
    assert.match(await p.texto('#toast'), /venció/); assert.equal(await p.js('JSON.parse(localStorage.getItem("kyzen-cuentas")).activa'), null);
  },
  async 'marca limpia: sin usuario de GitHub ni correos, y compartir'(p) {
    const PRIVADO = /github|mizkay|@[\w-]+\.\w/i;
    await p.c('Page.addScriptToEvaluateOnNewDocument', { source: 'navigator.share = async (d) => { window.compartio = d; };' });
    await p.cargar();
    await p.poner('#a-nombre', 'Ana'); await p.poner('#a-usuario', 'ana@correo.mx'); await p.poner('#a-clave', '4821'); await p.enviar('crear-cuenta');
    await p.hasta('!!document.querySelector("#b-peso")');
    await p.js(`(()=>{const k='kyzen:'+JSON.parse(localStorage.getItem('kyzen-cuentas')).activa, e=JSON.parse(localStorage.getItem(k)); e.bienvenida.completada=true; e.modificado=Date.now()+1000; localStorage.setItem(k,JSON.stringify(e));})()`);
    for (const ruta of ['inicio', 'progreso', 'fitness', 'habitos', 'apuntes', 'pro', 'perfil']) {
      await p.cargar(`#${ruta}`);
      assert.doesNotMatch(await p.js('document.body.innerText + document.title'), PRIVADO, ruta);
    }
    assert.match(await p.texto(), /Usuario: an•••[\s\S]*Comparte KYZEN/);
    await p.js('document.querySelector("#compartir").scrollIntoView()'); await p.captura('compartir');
    await p.clic('[data-accion=compartir]'); await p.hasta('!!window.compartio');
    const enviado = await p.js('window.compartio');
    assert.equal(enviado.title, 'KYZEN'); assert.doesNotMatch(JSON.stringify(enviado), PRIVADO);
    await p.c('Page.navigate', { url: `${URL_APP}descargar.html` }); await p.hasta('!!document.documentElement.dataset.so');
    assert.doesNotMatch(await p.js('document.body.innerText + document.title'), PRIVADO, 'descargar');
    await p.clic('#compartir'); await p.hasta('!!window.compartio');
    assert.doesNotMatch(JSON.stringify(await p.js('window.compartio')), PRIVADO);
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
  const cola = Object.entries(escenarios).filter(([n]) => !process.env.SOLO || process.env.SOLO.split('|').some((t) => n.includes(t)));
  // La instalación sin internet va primero: al final compite con las que dejan en curso los demás escenarios.
  cola.sort(([a], [b]) => b.startsWith('instalable') - a.startsWith('instalable'));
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
  // Chrome puede cerrarse sin contestar: no se le espera indefinidamente.
  await Promise.race([cdp('Browser.close').catch(() => {}), pausa(3000)]);
  chrome.kill();
  servidor.kill();
  await pausa(500);
  if (!process.env.CONSERVAR) try { rmSync(temporal, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }); } catch { /* Windows puede tardar en soltar el perfil */ }
}
console.log(fallos ? `\n${fallos} escenario(s) con fallos` : '\nTodo en orden');
process.exit(fallos ? 1 : 0);
