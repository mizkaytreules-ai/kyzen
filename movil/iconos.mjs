// Genera todos los iconos de KYZEN a partir de iconos/icono.svg: web, Apple, Windows (.ico) y Android por densidad.
// Uso: node movil/iconos.mjs   (dibuja con Chrome sin ventana; no instala nada)
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const raiz = fileURLToPath(new URL('..', import.meta.url));
const res = 'movil/android/app/src/main/res';
const CHROME = [process.env.CHROME, 'C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', '/usr/bin/google-chrome'].find((r) => r && existsSync(r));
if (!CHROME) throw new Error('No encontré Chrome ni Edge. Indica la ruta en la variable CHROME.');

// forma: 'lleno' (Apple y enmascarables recortan ellos), 'redondeado' o 'circulo'. escala = parte del lado que ocupa el emblema.
const DENSIDADES = { mdpi: 1, hdpi: 1.5, xhdpi: 2, xxhdpi: 3, xxxhdpi: 4 };
const piezas = [
  { a: 'iconos/apple-touch-icon.png', lado: 180, forma: 'lleno', escala: 0.76 },
  { a: 'iconos/icon-192.png', lado: 192, forma: 'redondeado', escala: 0.8 },
  { a: 'iconos/icon-512.png', lado: 512, forma: 'redondeado', escala: 0.8 },
  { a: 'iconos/icon-maskable-512.png', lado: 512, forma: 'lleno', escala: 0.62 }, // dentro del círculo seguro del 80 %
  ...[16, 32, 48].map((lado) => ({ ico: true, lado, forma: 'redondeado', escala: 0.94 })),
  ...Object.entries(DENSIDADES).flatMap(([d, x]) => [
    { a: `${res}/mipmap-${d}/ic_launcher.png`, lado: 48 * x, forma: 'redondeado', escala: 0.8 },
    { a: `${res}/mipmap-${d}/ic_launcher_round.png`, lado: 48 * x, forma: 'circulo', escala: 0.72 },
  ]),
];

const svg = readFileSync(`${raiz}iconos/icono.svg`, 'utf8');
const ALTO = 55.4; // alto del emblema (hexágono con su borde) en sus propias unidades; su centro es 32,32
function dibujo({ forma, escala, lado }) {
  const k = (512 * escala) / ALTO;
  const radio = { lleno: 0, redondeado: 112, circulo: 256 }[forma];
  return svg.replace('<svg ', `<svg width="${lado}" height="${lado}" `)
    .replace('<rect width="512" height="512"', `<rect width="512" height="512" rx="${radio}"`)
    .replace(/translate\([^)]*\) scale\([^)]*\)/, `translate(${256 - 32 * k} ${256 - 32 * k}) scale(${k})`);
}
const temporal = mkdtempSync(join(tmpdir(), 'kyzen-iconos-'));
try {
  const pagina = join(temporal, 'p.html');
  writeFileSync(pagina, `<!DOCTYPE html><meta charset="utf-8"><pre></pre><script>
    (async () => { const r = [];
      for (const [lado, s] of ${JSON.stringify(piezas.map((p) => [p.lado, dibujo(p)]))}) {
        const i = new Image(); i.src = 'data:image/svg+xml,' + encodeURIComponent(s); await i.decode();
        const c = document.createElement('canvas'); c.width = c.height = lado; c.getContext('2d').drawImage(i, 0, 0, lado, lado); r.push(c.toDataURL('image/png').split(',')[1]);
      } document.querySelector('pre').textContent = '[[' + r.join() + ']]'; })();
  </script>`);
  const html = execFileSync(CHROME, ['--headless=new', '--disable-gpu', '--no-first-run', `--user-data-dir=${join(temporal, 'perfil')}`, '--virtual-time-budget=20000', '--dump-dom', pathToFileURL(pagina).href], { encoding: 'utf8', maxBuffer: 5e7, stdio: ['ignore', 'pipe', 'ignore'] });
  const datos = html.match(/\[\[([\w+/=,]+)\]\]/)?.[1].split(',').map((b) => Buffer.from(b, 'base64'));
  if (datos?.length !== piezas.length) throw new Error('Chrome no dibujó todos los iconos.');
  piezas.forEach((p, i) => { p.png = datos[i]; if (p.a) { mkdirSync(join(raiz, p.a, '..'), { recursive: true }); writeFileSync(raiz + p.a, p.png); } });
  // .ico con los tres tamaños en PNG
  const ico = piezas.filter((p) => p.ico);
  let lugar = 6 + 16 * ico.length;
  const cabeza = Buffer.alloc(lugar);
  cabeza.writeUInt16LE(1, 2); cabeza.writeUInt16LE(ico.length, 4);
  ico.forEach(({ lado, png }, i) => {
    const o = 6 + 16 * i;
    cabeza[o] = lado; cabeza[o + 1] = lado; cabeza.writeUInt16LE(1, o + 4); cabeza.writeUInt16LE(32, o + 6); cabeza.writeUInt32LE(png.length, o + 8); cabeza.writeUInt32LE(lugar, o + 12);
    lugar += png.length;
  });
  writeFileSync(`${raiz}iconos/favicon.ico`, Buffer.concat([cabeza, ...ico.map((p) => p.png)]));
  console.log(`${piezas.length - ico.length + 1} iconos listos`);
} finally { try { rmSync(temporal, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }); } catch { /* Windows tarda en soltar el perfil */ } }
