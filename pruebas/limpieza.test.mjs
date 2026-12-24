// La app publicada no conserva rastros de lo eliminado en la v4, ni secretos, y no olvida archivos en la caché.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { EJERCICIOS } from '../js/datos/ejercicios.js';
import { RECETAS } from '../js/datos/recetas.js';
import { VIDEOS_EJERCICIOS, VIDEOS_RECETAS } from '../js/datos/videos.js';
import { FOTOS_COMIDA } from '../js/datos/fotos-comida.js';
import { tieneFigura, figuraAnimada } from '../js/figuras.js';
import { enlaceDePago } from '../js/datos/plan-pro.js';
import { enlaceParaCompartir } from '../js/datos/config.js';
import { mensajeParaCompartir } from '../js/compartir.js';
import { PLANES } from '../js/logica/pro.js';

const raiz = fileURLToPath(new URL('..', import.meta.url));
const leer = (f) => readFileSync(raiz + f, 'utf8');
const js = readdirSync(`${raiz}js`, { recursive: true }).filter((f) => f.endsWith('.js')).map((f) => `js/${f.replaceAll('\\', '/')}`);

test('sin Gemini, claves externas, generador de rutinas ni botón de actualización', () => {
  for (const f of [...js, 'index.html', 'sw.js', 'descargar.html', 'manifest.webmanifest', 'css/estilos.css']) {

    assert.doesNotMatch(leer(f), /gemini|generativelanguage|api[ _-]?key|generar(Rutina| rutina)|buscar actualizaci|miza ?ai/i, f);
  }
  assert.match(leer('index.html'), /connect-src 'self';/);
});
test('versión entera: ninguna herramienta pide nivel ni tiene tope en Gratis', () => {
  for (const f of js) assert.doesNotMatch(leer(f), /\b(LIMITES|ofrecerPro)\b|\b(candado|protegida|desbloqueada)\(|permitido\('/, f);
});
test('todos los módulos están en la caché sin internet y se precargan', () => {
  const [sw, html] = [leer('sw.js'), leer('index.html')];
  for (const f of js) { assert.ok(sw.includes(`'${f}'`), `sw.js: ${f}`); assert.ok(html.includes(`modulepreload" href="${f}"`), `index.html: ${f}`); }
  for (const [, f] of sw.matchAll(/'((?:js|css|iconos)\/[^']+)'/g)) assert.ok(existsSync(raiz + f), f);
  assert.equal(leer('sw.js').match(/kyzen-([\d.]+)'/)[1], leer('js/ui.js').match(/VERSION_APP = '([\d.]+)'/)[1]);
});
test('cada ejercicio tiene figura animada y video; cada receta, video', () => {
  for (const { id, nombre } of EJERCICIOS) {
    assert.ok(tieneFigura(id), id);
    const svg = figuraAnimada(id, nombre);
    assert.match(svg, /<animate/); assert.doesNotMatch(svg, /NaN|undefined/, id);
    assert.match(VIDEOS_EJERCICIOS[id][0], /^[\w-]{11}$/, id);
  }
  for (const { id } of RECETAS) assert.match(VIDEOS_RECETAS[id][0], /^[\w-]{11}$/, id);
});
test('cada foto existe y lleva autor y licencia que permite uso comercial y cambios', () => {
  const archivos = existsSync(`${raiz}comidas`) ? readdirSync(`${raiz}comidas`).filter((f) => f.endsWith('.webp')).sort() : [];
  assert.deepEqual(archivos, Object.keys(FOTOS_COMIDA).map((id) => `${id}.webp`).sort());
  for (const [id, f] of Object.entries(FOTOS_COMIDA)) {
    assert.ok(RECETAS.some((r) => r.id === id), id);
    assert.ok(f.autor && /^https:\/\//.test(f.origen) && /^https?:\/\//.test(f.licenciaUrl), id);
    assert.match(f.licencia, /^(CC0|CC BY|Public|Dominio)/, id); assert.doesNotMatch(f.licencia, /NC|ND/, id);
  }
});
test('los enlaces de cobro solo aceptan https o WhatsApp', () => {
  const [semanal] = PLANES;
  assert.equal(enlaceDePago(semanal, {}), null);
  assert.equal(enlaceDePago(semanal, { semanal: 'javascript:alert(1)' }), null);
  assert.equal(enlaceDePago(semanal, { semanal: 'https://mpago.la/x', whatsapp: '5215512345678' }), 'https://mpago.la/x');
  assert.match(enlaceDePago(semanal, { whatsapp: '+52 1 55 1234 5678' }), /^https:\/\/wa\.me\/5215512345678\?text=Hola/);
});
test('marca limpia: el usuario de GitHub y los correos solo aparecen en direcciones técnicas', () => {
  for (const f of [...js, 'index.html', 'manifest.webmanifest', 'descarga/pagina.js', 'css/estilos.css']) assert.doesNotMatch(leer(f), /mizkaytreules|github|@gmail/i, f);
  const pagina = leer('descargar.html').replace(/(href|content)="https:\/\/[^"]+"/g, '');
  assert.doesNotMatch(pagina, /mizkaytreules|github|@gmail/i);
});
test('el enlace corto acepta lo que se pega y rechaza lo peligroso', () => {
  assert.equal(enlaceParaCompartir('cutt.ly/kyzen-app'), 'https://cutt.ly/kyzen-app');
  assert.equal(enlaceParaCompartir(' http://cutt.ly/kyzen-app '), 'https://cutt.ly/kyzen-app');
  for (const malo of ['', null, 'javascript:alert(1)', 'https://', 'hola mundo', 'x"><b>.com']) assert.equal(enlaceParaCompartir(malo), '', String(malo));
  assert.deepEqual(Object.keys(mensajeParaCompartir('')), ['title', 'text'], 'sin enlace no se inventa otro');
  assert.equal(mensajeParaCompartir('https://cutt.ly/kyzen-app').url, 'https://cutt.ly/kyzen-app');
});
test('iconos: medidas exactas para web, Apple, Windows y cada densidad de Android', () => {
  const lado = (f) => { const b = readFileSync(raiz + f); assert.equal(b.toString('latin1', 1, 4), 'PNG', f); return [b.readUInt32BE(16), b.readUInt32BE(20)]; };
  for (const [f, n] of [['apple-touch-icon', 180], ['icon-192', 192], ['icon-512', 512], ['icon-maskable-512', 512]]) assert.deepEqual(lado(`iconos/${f}.png`), [n, n]);
  const ico = readFileSync(`${raiz}iconos/favicon.ico`);
  assert.deepEqual([ico.readUInt16LE(2), ico.readUInt16LE(4), ico[6], ico[22], ico[38]], [1, 3, 16, 32, 48]);
  for (const [d, n] of Object.entries({ mdpi: 48, hdpi: 72, xhdpi: 96, xxhdpi: 144, xxxhdpi: 192 })) for (const t of ['', '_round']) assert.deepEqual(lado(`movil/android/app/src/main/res/mipmap-${d}/ic_launcher${t}.png`), [n, n]);
});
test('la instalación sin internet reintenta los archivos que fallan', async () => {
  const oyentes = {}; const guardados = new Set(); const fallos = {}; let enVuelo = 0; let maximo = 0;
  const entorno = {
    self: { addEventListener: (t, f) => { oyentes[t] = f; }, skipWaiting: () => { guardados.add('listo'); } },
    caches: { open: async () => ({ put: async (a) => { guardados.add(a); } }) },
    Request: class { constructor(u) { this.url = u; } },
    setTimeout: (f) => setTimeout(f, 0),
    fetch: async ({ url }) => {
      maximo = Math.max(maximo, ++enVuelo); await new Promise((ok) => { setTimeout(ok, 1); }); enVuelo--;
      if (url === 'js/app.js' && (fallos[url] = (fallos[url] ?? 0) + 1) < 3) throw new TypeError('sin red');
      return { ok: true };
    },
  };
  new Function(...Object.keys(entorno), leer('sw.js'))(...Object.values(entorno));
  let fin; oyentes.install({ waitUntil: (x) => { fin = x; } }); await fin;
  assert.ok(guardados.has('js/app.js') && guardados.has('listo') && guardados.size > 70); assert.equal(fallos['js/app.js'], 3); assert.ok(maximo <= 6);
});
