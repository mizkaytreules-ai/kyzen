export const MODOS = [
  ['supervivencia', '🛡️', 'Supervivencia', 'Dedica hasta 5 minutos a cada hábito y gana la mitad de los XP, redondeada a múltiplos de 5.'],
  ['normal', '🔋', 'Normal', 'Sigue tu rutina a tu ritmo y gana los XP de siempre.'],
  ['guerra', '🔥', 'Guerra', 'Ve por todos tus hábitos y un bono de 30 XP.'],
]

export const BONO_GUERRA = 30

const minimos = new Map([
  ['biblia', 'Lee un versículo de la Biblia'],
  ['entrenar', 'Haz la rutina de 5 minutos'],
  ['agua', 'Toma un vaso de agua'],
  ['bateria', 'Practica un ritmo de batería por 2 minutos'],
  ['estudiar', 'Repasa tus apuntes por 5 minutos'],
  ['proyectos', 'Anota el siguiente paso de tu proyecto'],
  ['dormir', 'Dedica 2 minutos a prepararte para dormir'],
  ['finanzas', 'Registra un gasto'],
])

export function habitoDelDia({ id, nombre, xp }, modo) {
  if (modo !== 'supervivencia') return { nombre, xp }
  return { nombre: minimos.get(id) ?? `5 minutos: ${nombre}`, xp: Math.round(xp / 10) * 5 }
}
