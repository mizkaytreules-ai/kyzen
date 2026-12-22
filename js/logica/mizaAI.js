import { claveFecha, sumarDias } from './fechas.js';
import { calcularMacros } from './nutricion.js';
import { calcularRacha } from './racha.js';

const PILARES = { espiritual: 'Espiritual', mental: 'Mental', salud: 'Salud', estudio: 'Estudio', finanzas: 'Finanzas', musica: 'Música' };

/** Pilar con menor promedio en 7 días; null si hay menos de 3 registros o ninguno está bajo. */
function pilarBajo(dias, hoy) {
  const registros = Array.from({ length: 7 }, (_, i) => dias?.[sumarDias(hoy, -i)]?.checkin?.pilares).filter(Boolean);
  if (registros.length < 3) return null;
  const [id, media] = Object.keys(PILARES)
    .map(p => [p, registros.reduce((s, r) => s + (r[p] ?? 0), 0) / registros.length])
    .sort((a, b) => a[1] - b[1])[0];
  return media < 6 ? { nombre: PILARES[id], media: Math.round(media * 10) / 10 } : null;
}

export function recomendaciones(estado, hoy = claveFecha()) {
  const { perfil, dias, habitos = [], entrenos = [] } = estado ?? {};
  const dia = dias?.[hoy] ?? {};
  const sugerencias = [];
  function agregar(icono, titulo, texto, destino) {
    sugerencias.push({ icono, titulo, texto, destino });
  }

  if (dia.descarga) {
    agregar('🌿', 'Día de descarga', 'Hoy tu descanso cuenta para la racha. Tómate el día con calma.', 'inicio');
  }
  if (Number.isFinite(dia.sueno) && dia.sueno < 6.5 && !dia.descarga) {
    agregar('😴', 'Dormiste poco', 'Registraste ' + dia.sueno + ' h. Baja la intensidad o activa un día de descarga.', 'habitos');
  }
  if (!habitos.length) {
    agregar('🌱', 'Empieza con un hábito', 'Elige una acción sencilla que puedas repetir mañana.', 'habitos');
  } else if (!dia.descarga) {
    const pendientes = habitos.filter(habito => !dia.habitos?.[habito.id]).length;
    if (pendientes) {
      agregar('🎯', 'Elige tu siguiente paso', pendientes === 1
        ? 'Te queda un hábito pendiente para hoy.'
        : 'Tienes ' + pendientes + ' hábitos pendientes. Empieza por el más sencillo.', 'habitos');
    }
  }
  if (!dia.checkin) {
    agregar('📝', '¿Cómo te sientes?', 'Registra tu ánimo y anota algo que quieras recordar de hoy.', 'inicio');
  }
  const macros = calcularMacros(perfil);
  const comidas = dia.comidas ?? [];
  const falta = macros ? Math.round(macros.proteina - comidas.reduce((s, c) => s + (c.proteina || 0), 0)) : 0;
  if (comidas.length && falta > 15) {
    agregar('🍳', 'Te faltan ' + falta + ' g de proteína', 'Huevo, atún, pollo o frijoles son opciones baratas para completarla.', 'fitness');
  }
  const ultimo = entrenos.map(e => e.fecha).filter(f => f <= hoy).sort().at(-1);
  if (ultimo && ultimo < sumarDias(hoy, -2) && !dia.descarga) {
    agregar('💪', 'Vuelve a entrenar', 'Llevas más de 2 días sin registrar un entreno. Una rutina de 20 minutos basta.', 'fitness');
  }
  const bajo = pilarBajo(dias, hoy);
  if (bajo) {
    agregar('🧭', 'Atiende tu pilar ' + bajo.nombre, 'Es tu promedio más bajo de la semana (' + bajo.media + ' de 10). Dale 15 minutos hoy.', 'progreso');
  }
  if (!(perfil?.peso > 0)) {
    agregar('⚙️', 'Completa tu perfil', 'Agrega tu peso para estimar tus metas de nutrición.', 'perfil');
  }
  if (perfil?.metaAgua > 0 && (dia.agua ?? 0) < perfil.metaAgua) {
    agregar('💧', 'Registra tu agua', 'Vasos registrados hoy sobre tu meta diaria: ' +
      (dia.agua ?? 0) + ' de ' + perfil.metaAgua + '.', 'fitness');
  }
  const { actual } = calcularRacha(dias, hoy);
  agregar('📈', 'Revisa tu progreso', actual
    ? 'Tu racha actual es de ' + actual + (actual === 1 ? ' día.' : ' días.')
    : 'Consulta tus registros para planear tu siguiente paso.', 'progreso');
  if (sugerencias.length < 2) {
    agregar('🗓️', 'Prepara mañana', 'Revisa qué hábitos quieres repetir mañana.', 'habitos');
  }
  return sugerencias.slice(0, 5);
}
