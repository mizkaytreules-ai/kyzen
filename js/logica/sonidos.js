// Sonidos de aviso, descritos como notas: [inicio s, frecuencia Hz, duración s, volumen 0..1].
// La web los genera al momento; movil/sonidos.mjs crea con ellos los .wav de Android.
export const SONIDOS = [['campana', '🔔', 'Campana suave'], ['pulso', '⚡', 'Pulso energético'], ['silencio', '🔕', 'Silencio']];
export const NOTAS = {
  campana: [[0, 784, 1.5, 0.26], [0, 1568, 0.9, 0.09], [0.02, 2352, 0.5, 0.04], [0.42, 1047, 1.6, 0.2], [0.42, 2094, 0.8, 0.06]],
  pulso: [[0, 523, 0.13, 0.3], [0.15, 659, 0.13, 0.3], [0.3, 784, 0.13, 0.3], [0.48, 1047, 0.42, 0.34], [0.48, 523, 0.42, 0.16]],
};
export const duracion = (id) => Math.max(...NOTAS[id].map(([t, , d]) => t + d));
