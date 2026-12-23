// Genera los sonidos de aviso para Android a partir de js/logica/sonidos.js. Uso: node movil/sonidos.mjs
import { mkdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { NOTAS, duracion } from '../js/logica/sonidos.js';
const destino = fileURLToPath(new URL('android/app/src/main/res/raw/', import.meta.url));
const HZ = 22050;
mkdirSync(destino, { recursive: true });
for (const [id, notas] of Object.entries(NOTAS)) {
  const n = Math.ceil(duracion(id) * HZ);
  const onda = new Float64Array(n);
  for (const [t, f, d, v] of notas) {
    const inicio = Math.round(t * HZ);
    const largo = Math.round(d * HZ);
    for (let i = 0; i < largo && inicio + i < n; i++) onda[inicio + i] += Math.sin((2 * Math.PI * f * i) / HZ) * v * (0.001 / v) ** (i / largo) * Math.min(1, i / 60);
  }
  const pico = onda.reduce((m, x) => Math.max(m, Math.abs(x)), 0);
  const b = Buffer.alloc(44 + n * 2);
  b.write('RIFF', 0); b.writeUInt32LE(36 + n * 2, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22);
  b.writeUInt32LE(HZ, 24); b.writeUInt32LE(HZ * 2, 28); b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(n * 2, 40);
  onda.forEach((x, i) => b.writeInt16LE(Math.round((x / pico) * 26000), 44 + i * 2));
  writeFileSync(`${destino}${id}.wav`, b);
  console.log(`${id}.wav: ${(b.length / 1024).toFixed(0)} KB`);
}
