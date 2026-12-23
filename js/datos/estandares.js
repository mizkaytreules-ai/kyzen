// Referencias orientativas de 1RM como proporción del peso corporal.
const total = (base, elite) => ({ base, elite, fraccion: 0, unidad: 'total' })
const mancuerna = (base, elite) => ({ base, elite, fraccion: 0, unidad: 'mancuerna' })
const corporal = (fraccion, elite) => ({ base: fraccion, elite, fraccion, unidad: 'corporal' })

export const ESTANDARES = {
  // Pecho
  'press-de-banca': total(0.3, 2.15),
  'press-con-mancuernas': mancuerna(0.09, 0.81),
  'lagartija': corporal(0.64, 2.68),
  'press-inclinado-en-maquina': total(0.23, 1.94),
  'press-inclinado-con-mancuernas': mancuerna(0.08, 0.74),
  'lagartija-con-pies-elevados': corporal(0.72, 2.33),
  'aperturas-en-polea': total(0.06, 0.85),
  'aperturas-en-piso': mancuerna(0.04, 0.39),
  // Espalda
  'remo-sentado-en-polea': total(0.28, 1.98),
  'remo-a-una-mano': mancuerna(0.13, 0.94),
  'remo-invertido': corporal(0.59, 1.65),
  'jalon-al-pecho': total(0.26, 1.8),
  'dominada': corporal(1, 2.08),
  'pullover-con-mancuerna': mancuerna(0.12, 0.77),
  'jalon-de-brazos-rectos': total(0.1, 0.86),
  // Piernas
  'sentadilla-con-barra': total(0.42, 3),
  'sentadilla-de-copa': mancuerna(0.13, 1.03),
  'sentadilla-libre': corporal(0.87, 3.77),
  'prensa-de-piernas': total(0.85, 5.55),
  'desplante-atras': corporal(0.8, 2.4),
  'desplante-con-mancuernas': mancuerna(0.07, 0.62),
  'curl-femoral-sentado': total(0.18, 1.48),
  'curl-femoral-deslizante': corporal(0.34, 0.95),
  // Glúteos
  'empuje-de-cadera-con-barra': total(0.48, 3.65),
  'puente-con-mancuerna': mancuerna(0.16, 1.42),
  'puente-a-una-pierna': corporal(0.55, 1.83),
  'peso-muerto-rumano': total(0.44, 2.64),
  'rumano-con-mancuernas': mancuerna(0.12, 0.98),
  'bisagra-a-una-pierna': corporal(0.5, 1.42),
  'abduccion-en-maquina': total(0.24, 1.95),
  'abduccion-lateral-acostado': corporal(0.16, 0.59),
  // Hombros
  'press-militar': total(0.18, 1.34),
  'press-sentado-con-mancuernas': mancuerna(0.06, 0.61),
  'lagartija-en-pica': corporal(0.68, 1.7),
  'elevacion-lateral': mancuerna(0.025, 0.31),
  'elevacion-lateral-en-polea': total(0.02, 0.28),
  'pajaros-con-mancuernas': mancuerna(0.025, 0.29),
  'apertura-inversa-en-maquina': total(0.13, 1.38),
  // Bíceps
  'curl-con-barra-z': total(0.13, 0.98),
  'curl-alternado': mancuerna(0.04, 0.43),
  'curl-con-resistencia-manual': corporal(0.05, 0.15),
  'curl-martillo': mancuerna(0.05, 0.48),
  'curl-con-cuerda': total(0.11, 0.94),
  'curl-concentrado': mancuerna(0.035, 0.38),
  // Tríceps
  'extension-en-polea': total(0.14, 1.1),
  'patada-de-triceps': mancuerna(0.025, 0.265),
  'extension-en-pared': corporal(0.27, 1.02),
  'extension-sobre-la-cabeza': mancuerna(0.09, 0.76),
  'press-frances-con-barra-z': total(0.11, 0.91),
  'lagartija-cerrada': corporal(0.65, 2.27),
  'press-de-banca-cerrado': total(0.25, 1.91),
  // Core
  'crunch-en-polea': total(0.2, 1.72),
  'crunch-con-mancuerna': mancuerna(0.07, 0.69),
  'crunch-inverso': corporal(0.32, 1.06),
  'bicho-muerto': corporal(0.23, 0.92),
  'plancha-con-toque-de-hombro': corporal(0.65, 2.81),
  'press-pallof': total(0.06, 0.58),
  'marcha-con-mancuerna-lateral': mancuerna(0.12, 0.9),
}
