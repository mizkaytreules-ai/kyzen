// Servidor local mínimo de KYZEN: solo archivos de esta carpeta y solo para esta computadora.
import { spawn } from 'node:child_process';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const RAIZ = fileURLToPath(new URL('.', import.meta.url));
const PUERTO = Number(process.env.PUERTO) || 4173;
const TIPOS = {
  '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.webmanifest': 'application/manifest+json', '.svg': 'image/svg+xml', '.png': 'image/png', '.ico': 'image/x-icon', '.webp': 'image/webp',
};

async function atender(req, res) {
  try {
    let ruta = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    if (ruta.endsWith('/')) ruta += 'index.html';
    const archivo = normalize(join(RAIZ, ruta));
    const tipo = TIPOS[extname(archivo)];
    if (!archivo.startsWith(RAIZ.endsWith(sep) ? RAIZ : RAIZ + sep) || !tipo) throw new Error('no permitido');
    const datos = await readFile(archivo);
    res.writeHead(200, { 'Content-Type': tipo, 'Cache-Control': 'no-cache' }).end(datos);
  } catch {
    res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' }).end('No encontrado');
  }
}

// Se escucha en IPv4 e IPv6 porque Windows prueba primero ::1 al abrir "localhost" y perdería unos 2 s.
createServer(atender).on('error', (e) => {
  console.error(e.code === 'EADDRINUSE' ? `El puerto ${PUERTO} ya está en uso.` : e.message);
  process.exit(1);
}).listen(PUERTO, '127.0.0.1', () => {
  createServer(atender).on('error', listo).listen(PUERTO, '::1', listo); // sin IPv6 también funciona
});

function listo() {
  const url = `http://localhost:${PUERTO}`;
  console.log(`KYZEN listo en ${url}`);
  if (process.argv.includes('--abrir')) spawn('cmd', ['/c', 'start', '', url], { stdio: 'ignore' });
}
