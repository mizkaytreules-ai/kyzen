const factores = { ligera: 1.375, moderada: 1.55, alta: 1.725 };

export function calcularMacros(perfil = {}) {
  const { peso, estatura, edad, sexo, actividad, objetivo } = perfil ?? {};
  if (!Number.isFinite(peso) || peso <= 0) return null;

  const factor = factores[actividad] ?? factores.moderada;
  const conEdad = Number.isFinite(edad) && edad > 0;
  // Sin medidas completas, estimar 32 kcal/kg con actividad moderada.
  const basal = conEdad && Number.isFinite(estatura) && estatura > 0
    ? 10 * peso + 6.25 * estatura - 5 * edad + (sexo === 'm' ? -161 : 5)
    : 32 * peso / factores.moderada;
  const mantenimiento = Math.max(0, Math.round(basal * factor));
  const adulto = conEdad && edad >= 18;
  let kcal = mantenimiento;
  if (objetivo === 'volumen') kcal = Math.round(mantenimiento * (adulto ? 1.1 : 1.05));
  if (objetivo === 'definicion') kcal = Math.ceil(mantenimiento * (adulto ? 0.85 : 0.95));

  const proteina = Math.round(1.8 * peso);
  const grasa = Math.round(0.9 * peso);
  const carbos = Math.max(0, Math.round((kcal - 4 * proteina - 9 * grasa) / 4));
  return { kcal, proteina, grasa, carbos };
}
