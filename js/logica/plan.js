export const OBJETIVOS = [
  ['volumen', 'Ganar masa muscular', 'Combina fuerza y un poco más de energía.'],
  ['definicion', 'Bajar grasa', 'Cuida tu alimentación y conserva tu fuerza.'],
  ['mantenimiento', 'Mantenerse en forma', 'Mantén el equilibrio entre comida y actividad.'],
  ['disciplina', 'Disciplina integral', 'Avanza con pequeños hábitos diarios.'],
];

export function vasosRecomendados(peso) {
  if (!Number.isFinite(peso) || peso <= 0) return 8;
  return Math.min(14, Math.max(6, Math.round(peso * 35 / 250)));
}

export function actividadPorDias(dias) {
  return dias <= 2 ? 'ligera' : dias >= 6 ? 'alta' : 'moderada';
}

export function ordenarRecetas(recetas, objetivo) {
  function puntaje(receta) {
    if (objetivo === 'volumen') return receta.kcal;
    return receta.proteina / (objetivo === 'definicion' ? receta.kcal : receta.costo);
  }
  return [...recetas].sort((a, b) => puntaje(b) - puntaje(a));
}
