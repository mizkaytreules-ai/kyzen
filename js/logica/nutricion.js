const factores = { ligera: 1.375, moderada: 1.55, alta: 1.725 };

export function calcularMacros(perfil = {}) {
  const { peso, estatura, edad, sexo, actividad, objetivo, complexion } = perfil ?? {};
  if (!Number.isFinite(peso) || peso <= 0) return null;

  const factor = factores[actividad] ?? factores.moderada;
  const conEdad = Number.isFinite(edad) && edad > 0;
  // Sin medidas completas, estimar 32 kcal/kg con actividad moderada.
  const metros2 = Number.isFinite(estatura) && estatura > 0 ? (estatura / 100) ** 2 : 0;
  const basal = conEdad && metros2
    ? 10 * peso + 6.25 * estatura - 5 * edad + (sexo === 'm' ? -161 : sexo === 'otro' ? -78 : 5)
    : 32 * peso / factores.moderada;
  const mantenimiento = Math.max(0, Math.round(basal * factor));
  const adulto = conEdad && edad >= 18;
  let kcal = mantenimiento;
  if (objetivo === 'volumen') {
    const aumento = complexion === 'delgada' ? 12 : complexion === 'robusta' ? 7 : 10;
    kcal = Math.round(mantenimiento * (adulto ? 100 + aumento : 105) / 100);
  }
  if (objetivo === 'definicion' && peso >= 18.5 * metros2) {
    kcal = Math.ceil(mantenimiento * (adulto ? 0.85 : 0.95));
  }

  const pesoMacros = metros2 ? Math.min(peso, 27 * metros2) : peso;
  const proteina = Math.round(1.8 * pesoMacros);
  const grasa = Math.round(0.9 * pesoMacros);
  const carbos = Math.max(0, Math.round((kcal - 4 * proteina - 9 * grasa) / 4));
  return { kcal, proteina, grasa, carbos };
}
