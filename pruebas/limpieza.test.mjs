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
