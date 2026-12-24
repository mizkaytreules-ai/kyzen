export const TEMAS = [
  { id: 'inicio', nivel: 1, nombre: 'Inicio' },
  { id: 'disciplina', nivel: 20, nombre: 'Disciplina' },
  { id: 'profesional', nivel: 40, nombre: 'Profesional' },
  { id: 'crecimiento', nivel: 60, nombre: 'Crecimiento' },
  { id: 'imparable', nivel: 80, nombre: 'Imparable' },
  { id: 'elite', nivel: 100, nombre: 'Élite' },
];

// Exclusivos de KYZEN PRO: no se abren por nivel.
export const TEMAS_PRO = [
  { id: 'obsidiana', nombre: 'Obsidiana' },
  { id: 'aurora', nombre: 'Aurora' },
];

// El primer ascenso cuesta 59 XP y cada ascenso agrega 32 XP.
export function xpAcumulado(nivel) {
  const pasos = Math.max(0, Math.floor(nivel) - 1);
  return pasos * (59 + 16 * (pasos - 1));
}

export function nivelDesdeXP(xp) {
  const total = Math.max(0, Number(xp) || 0);
  let nivel = 1;
  while (nivel < 100 && total >= xpAcumulado(nivel + 1)) nivel++;
  if (nivel === 100) return { nivel, xpEnNivel: 0, xpNivel: 0, pct: 100 };
  const base = xpAcumulado(nivel);
  const xpEnNivel = total - base;
  const xpNivel = xpAcumulado(nivel + 1) - base;
  return { nivel, xpEnNivel, xpNivel, pct: 100 * xpEnNivel / xpNivel };
}

export function temaDeNivel(nivel) {
  return TEMAS.findLast(tema => nivel >= tema.nivel) ?? TEMAS[0];
}

export function xpDelDia(dia) {
  return Object.values(dia?.xp ?? {}).reduce((suma, xp) =>
    Number.isFinite(xp) ? suma + xp : suma, 0);
}

export function xpTotal(estado) {
  return Object.values(estado?.dias ?? {}).reduce((suma, dia) => suma + xpDelDia(dia), 0);
}
