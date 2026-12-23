// Copia la web (sin pruebas, service worker ni página de descarga) a www/, de donde la toma Capacitor.
import { cpSync, mkdirSync, rmSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
const raiz = fileURLToPath(new URL('..', import.meta.url));
const www = fileURLToPath(new URL('www', import.meta.url));
rmSync(www, { recursive: true, force: true });
mkdirSync(www);
for (const x of ['index.html', 'manifest.webmanifest', 'css', 'js', 'iconos', 'comidas']) cpSync(`${raiz}/${x}`, `${www}/${x}`, { recursive: true });
console.log('Web copiada a movil/www');
