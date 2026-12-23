// Sonido ambiental generado en el dispositivo (Web Audio), sin archivos ni internet.
let ctx = null;
let fuente = null;
let volumen = null;

/** Crea un ciclo de ruido. La lluvia mezcla ruido suavizado con gotas; las puntas se funden para que no truene al repetir. */
function crearCiclo(tipo) {
  const n = ctx.sampleRate * 6;
  const cruce = ctx.sampleRate / 4;
  const d = new Float32Array(n + cruce);
  let grave = 0;
  let gota = 0;
  let fase = 0;
  let tono = 0;
  for (let i = 0; i < d.length; i++) {
    const r = Math.random() * 2 - 1;
    if (tipo === 'blanco') { d[i] = r * 0.35; continue; }
    grave += (r - grave) * 0.12;
    if (Math.random() < 28 / ctx.sampleRate) { gota = 0.05 + Math.random() * 0.14; tono = 0.07 + Math.random() * 0.18; fase = 0; }
    gota *= 0.9985;
    fase += tono;
    d[i] = grave * 0.9 + r * 0.05 + Math.sin(fase) * gota;
  }
  for (let i = 0; i < cruce; i++) { const k = i / cruce; d[i] = d[i] * k + d[n + i] * (1 - k); }
  const b = ctx.createBuffer(1, n, ctx.sampleRate);
  b.copyToChannel(d.subarray(0, n), 0);
  return b;
}
/** Debe llamarse tras un toque del usuario. 'silencio' lo detiene. */
export function sonarAmbiente(tipo) {
  callarAmbiente();
  if (tipo === 'silencio') return;
  try {
    ctx ??= new AudioContext();
    ctx.resume();
    fuente = Object.assign(ctx.createBufferSource(), { buffer: crearCiclo(tipo), loop: true });
    volumen = ctx.createGain();
    volumen.gain.setValueAtTime(0, ctx.currentTime);
    volumen.gain.linearRampToValueAtTime(0.5, ctx.currentTime + 1.5);
    fuente.connect(volumen).connect(ctx.destination);
    fuente.start();
  } catch { fuente = null; }
}
export function callarAmbiente() {
  if (!fuente) return;
  volumen.gain.cancelScheduledValues(ctx.currentTime);
  volumen.gain.setTargetAtTime(0, ctx.currentTime, 0.15);
  fuente.stop(ctx.currentTime + 0.8);
  fuente = null;
  setTimeout(() => { if (!fuente) ctx.suspend(); }, 1000); // un audio abierto sin sonar gasta batería
}
export const ambienteSonando = () => !!fuente && ctx.state === 'running';
