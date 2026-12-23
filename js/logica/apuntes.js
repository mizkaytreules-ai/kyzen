import { claveFecha, sumarDias } from './fechas.js';

export const ETIQUETAS = [
  ['gym', '💪', 'Gym'],
  ['comida', '🍽️', 'Comida'],
  ['agua', '💧', 'Agua'],
  ['estudio', '📚', 'Estudio'],
  ['personal', '📝', 'Personal'],
];
export const REPETIR = [
  ['no', 'Una vez'],
  ['diario', 'Diario'],
  ['laborables', 'Lunes a viernes'],
  ['semanal', 'Semanal'],
];

function etiquetaDe(id) {
  return ETIQUETAS.find(([clave]) => clave === id);
}

export function diasPara(hoy, fecha) {
  // Usamos UTC solo como escala uniforme para contar fechas de calendario.
  return (Date.parse(fecha + 'T00:00:00Z') - Date.parse(hoy + 'T00:00:00Z')) / 86400000;
}

export function ocurreEn(r, fecha) {
  if (!r.activo || fecha < r.fecha) return false;
  switch (r.repetir) {
    case 'no': return fecha === r.fecha;
    case 'diario': return true;
    case 'semanal': return diasPara(r.fecha, fecha) % 7 === 0;
    case 'laborables': {
      const dia = new Date(fecha + 'T12:00:00').getDay();
      return dia >= 1 && dia <= 5;
    }
    default: return false;
  }
}

function horaLocal(ahora) {
  return [ahora.getHours(), ahora.getMinutes()].map(n => String(n).padStart(2, '0')).join(':');
}

export function propiosPendientes(estado, ahora = new Date()) {
  const hoy = claveFecha(ahora);
  const actual = horaLocal(ahora);
  const pendientes = [];
  for (const r of estado.propios ?? []) {
    const { id, hora, titulo } = r;
    const clave = 'p:' + id + '@' + hora;
    const fecha = r.repetir === 'no' ? r.fecha : hoy;
    if (!ocurreEn(r, fecha) || fecha > hoy || (fecha === hoy && hora > actual)) continue;
    if (r.repetir !== 'no' && estado.dias?.[hoy]?.avisos?.[clave] === true) continue;
    const icono = etiquetaDe(r.etiqueta)?.[1] ?? '🔔';
    const texto = fecha < hoy ? 'Pendiente del ' + fecha + ' a las ' + hora : 'Hoy a las ' + hora;
    pendientes.push({ clave, id, hora, fecha, icono, titulo, texto, destino: 'apuntes' });
  }
  return pendientes.sort((a, b) => a.fecha.localeCompare(b.fecha) || a.hora.localeCompare(b.hora));
}

function siguienteFecha(r, desde) {
  if (!r.activo) return null;
  // Todas las frecuencias recurrentes tienen una ocurrencia en siete días.
  for (let i = 0; i < 7; i++) {
    const fecha = sumarDias(desde, i);
    if (ocurreEn(r, fecha)) return fecha;
  }
  return null;
}

export function proximaVez(r, ahora = new Date()) {
  const hoy = claveFecha(ahora);
  const desde = r.hora < horaLocal(ahora) ? sumarDias(hoy, 1) : hoy;
  const fecha = siguienteFecha(r, desde < r.fecha ? r.fecha : desde);
  return fecha ? { fecha, hora: r.hora } : null;
}

function normalizar(texto) {
  return texto.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '');
}

export function buscarApuntes(apuntes, consulta = '', etiqueta = '') {
  const palabras = normalizar(consulta).split(/\s+/).filter(Boolean);
  return (apuntes ?? []).filter(a => {
    if (etiqueta && a.etiqueta !== etiqueta) return false;
    const contenido = normalizar(a.texto + ' ' + (etiquetaDe(a.etiqueta)?.[2] ?? ''));
    return palabras.every(p => contenido.includes(p));
  }).sort((a, b) => (b.editado ?? b.creado) - (a.editado ?? a.creado));
}

export function capsulasListas(capsulas, hoy) {
  return (capsulas ?? []).filter(c => !c.abierta && c.abre <= hoy);
}

const reglas = {
  diario: 'FREQ=DAILY',
  semanal: 'FREQ=WEEKLY',
  laborables: 'FREQ=WEEKLY;BYDAY=MO,TU,WE,TH,FR',
};

function escapar(texto) {
  return String(texto).replace(/[\\;,]/g, '\\$&').replace(/\r\n?|\n/g, '\\n');
}

const utf8 = new TextEncoder();
function plegar(linea) {
  let salida = '';
  let usados = 0;
  for (const caracter of linea) {
    const bytes = utf8.encode(caracter).length;
    if (usados + bytes > 75) {
      salida += '\r\n ';
      usados = 1;
    }
    salida += caracter;
    usados += bytes;
  }
  return salida;
}

export function aICS(recordatorios, ahora = new Date()) {
  const sello = ahora.toISOString().replace(/[-:]|\.\d{3}/g, '');
  const lineas = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//KYZEN//Recordatorios//ES'];
  for (const r of recordatorios ?? []) {
    const fecha = siguienteFecha(r, r.fecha);
    if (!fecha) continue;
    const inicio = fecha.replaceAll('-', '') + 'T' + r.hora.replace(':', '') + '00';
    const titulo = escapar(r.titulo);
    lineas.push('BEGIN:VEVENT', 'UID:' + escapar(r.id) + '@kyzen', 'DTSTAMP:' + sello,
      'DTSTART:' + inicio, 'DURATION:PT10M', 'SUMMARY:' + titulo);
    if (reglas[r.repetir]) lineas.push('RRULE:' + reglas[r.repetir]);
    lineas.push('BEGIN:VALARM', 'ACTION:DISPLAY', 'TRIGGER:PT0S', 'DESCRIPTION:' + titulo,
      'END:VALARM', 'END:VEVENT');
  }
  lineas.push('END:VCALENDAR');
  return lineas.map(plegar).join('\r\n') + '\r\n';
}
