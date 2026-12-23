import { ETIQUETAS, ocurreEn } from './apuntes.js';
import { claveFecha, sumarDias } from './fechas.js';
import { TIPOS, recordatoriosPendientes } from './recordatorios.js';

const limite = 2147483647;

function idDe(clave, usados) {
  let hash = 2166136261;
  for (let i = 0; i < clave.length; i++) {
    hash = Math.imul(hash ^ clave.charCodeAt(i), 16777619);
  }
  let id = 100 + (hash >>> 0) % (limite - 99);
  while (usados.has(id)) id = id === limite ? 100 : id + 1;
  usados.add(id);
  return id;
}

export function programarAvisos(estado, ahora, { enfoque = null, maximo = 400 } = {}) {
  if (!estado?.bienvenida?.completada || estado.ajustes?.notificaciones === false || maximo <= 0) return [];

  const hoy = claveFecha(ahora);
  const inicio = ahora.getTime();
  const candidatos = new Map();
  function agregar(clave, dia, fecha, titulo, texto, ruta, prioridad = 2) {
    if (fecha > inicio) {
      const llave = clave + '|' + dia;
      candidatos.set(llave, { llave, prioridad, fecha, titulo, texto, ruta });
    }
  }

  if (enfoque) {
    agregar('enfoque', hoy, enfoque.fin, 'Terminó tu sesión de enfoque',
      'Completaste ' + enfoque.minutos + ' min de enfoque.', 'habitos', 0);
  }
  for (const c of estado.capsulas ?? []) {
    if (!c.abierta) {
      agregar('c:' + c.id, c.abre, Date.parse(c.abre + 'T09:00:00'),
        'Tu cápsula está lista', 'Ya puedes abrirla en Apuntes.', 'apuntes', 1);
    }
  }

  // Cada día se construye en hora local, incluso si el anterior duró 23 o 25 horas.
  const dias = Array.from({ length: 60 }, (_, i) => sumarDias(hoy, i));
  const config = estado.recordatorios;
  if (config?.activos) {
    const horas = new Set(TIPOS.flatMap(tipo => config[tipo]?.activo ? config[tipo].horas : []));
    for (const dia of dias.slice(0, 14)) {
      for (const hora of horas) {
        const instante = new Date(dia + 'T' + hora + ':00');
        if (instante <= ahora) continue;
        for (const aviso of recordatoriosPendientes(estado, instante)) {
          // También puede devolver pendientes de los 90 minutos anteriores.
          if (aviso.hora !== hora) continue;
          agregar(aviso.clave, dia, instante.getTime(), aviso.titulo, aviso.texto,
            aviso.destino === 'habitos' ? 'habitos' : 'fitness');
        }
      }
    }
  }

  for (const r of estado.propios ?? []) {
    if (!r.activo) continue;
    const clave = 'p:' + r.id + '@' + r.hora;
    const icono = ETIQUETAS.find(([id]) => id === r.etiqueta)?.[1] ?? '🔔';
    const unico = r.repetir === 'no';
    for (const dia of unico ? [r.fecha] : dias) {
      if (!ocurreEn(r, dia) || (dia === hoy && estado.dias?.[hoy]?.avisos?.[clave])) continue;
      agregar(clave, dia, Date.parse(dia + 'T' + r.hora + ':00'),
        icono + ' ' + r.titulo, 'Hoy a las ' + r.hora, 'apuntes', unico ? 1 : 2);
    }
  }

  const usados = new Set();
  return [...candidatos.values()]
    .sort((a, b) => a.prioridad - b.prioridad || a.fecha - b.fecha ||
      (a.llave < b.llave ? -1 : a.llave > b.llave ? 1 : 0))
    .slice(0, maximo)
    .map(({ llave, prioridad, titulo, texto, fecha, ruta }) => ({
      id: prioridad === 0 ? 1 : idDe(llave, usados), titulo, texto, fecha, ruta,
    }))
    .sort((a, b) => a.fecha - b.fecha);
}
