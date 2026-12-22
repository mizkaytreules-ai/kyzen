import { TEMAS } from './niveles.js';

export const FUNCIONES = [
  { id: 'tecnica', nombre: 'Guía de Técnica', nivel: 3 },
  { id: 'reemplazos', nombre: 'Buscador de Reemplazos', nivel: 5 },
  { id: 'records', nombre: 'Récords Personales', nivel: 8 },
  { id: 'gemini', nombre: 'Conexión con Gemini', nivel: 12 },
];

export function desbloqueada(id, nivel, creador) {
  return FUNCIONES.some(f => f.id === id && (creador || nivel >= f.nivel));
}

export function temaDisponible(idTema, nivel, creador) {
  return TEMAS.some(t => t.id === idTema && (creador || nivel >= t.nivel));
}

export function nuevasEntre(antes, ahora) {
  return FUNCIONES.filter(f => antes < f.nivel && f.nivel <= ahora);
}
