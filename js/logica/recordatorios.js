import { claveFecha } from './fechas.js';

export const TIPOS = ['agua', 'comidas', 'entreno', 'habitos'];
const momentos = ['desayuno', 'comida', 'cena'];

export function recordatoriosPorHorario(horario) {
  const [entreno, habitos] = horario === 'manana' ? ['07:00', '08:30']
    : horario === 'noche' ? ['20:00', '21:30'] : ['17:00', '18:30'];
  return {
    activos: true,
    agua: { activo: true, horas: ['08:00', '12:00', '16:00', '20:00'] },
    comidas: { activo: true, horas: ['08:00', '14:00', '20:00'] },
    entreno: { activo: true, horas: [entreno] },
    habitos: { activo: true, horas: [habitos] },
  };
}

const mensajes = {
  agua: { icono: '💧', titulo: 'Hora de tomar agua', texto: 'Registra tu siguiente vaso.', destino: 'nutricion' },
  comidas: { icono: '🍽️', titulo: 'Registra tu comida', texto: 'Anota lo que comiste.', destino: 'nutricion' },
  entreno: { icono: '💪', titulo: 'Hora de entrenar', texto: 'Empieza a tu ritmo.', destino: 'entrenar' },
  habitos: { icono: '✅', titulo: 'Tus hábitos', texto: 'Revisa qué te falta hoy.', destino: 'habitos' },
};

export function recordatoriosPendientes(estado, ahora = new Date()) {
  const config = estado.recordatorios;
  if (!config?.activos) return [];
  const hoy = claveFecha(ahora);
  const dia = estado.dias?.[hoy] ?? {};
  const minutos = ahora.getHours() * 60 + ahora.getMinutes();
  const falta = {
    agua: () => (dia.agua ?? 0) < (estado.perfil?.metaAgua ?? 8),
    comidas: i => !dia.comidas?.some(c => c.momento === momentos[i]),
    entreno: () => !dia.descarga && dia.habitos?.entrenar !== 'hecho'
      && !estado.entrenos?.some(e => e.fecha === hoy),
    habitos: () => !dia.descarga && estado.habitos?.some(h => !dia.habitos?.[h.id]),
  };

  const pendientes = [];
  for (const tipo of TIPOS) {
    if (!config[tipo]?.activo) continue;
    let reciente;
    // El índice de cada hora de comida identifica su momento, aunque cambie la hora.
    for (const [i, hora] of config[tipo].horas.entries()) {
      const [h, m] = hora.split(':').map(Number);
      const demora = minutos - (h * 60 + m);
      const clave = tipo + '@' + hora;
      if (demora < 0 || demora > 90 || dia.avisos?.[clave] || !falta[tipo](i)) continue;
      if (!reciente || hora > reciente.hora) {
        reciente = { clave, tipo, hora, ...mensajes[tipo] };
        if (tipo === 'comidas') reciente.titulo = 'Registra tu ' + momentos[i];
      }
    }
    if (reciente) pendientes.push(reciente);
  }
  return pendientes;
}
