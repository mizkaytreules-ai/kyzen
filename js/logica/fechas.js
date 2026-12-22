export function claveFecha(fecha = new Date()) {
  const anio = String(fecha.getFullYear()).padStart(4, '0');
  const mes = String(fecha.getMonth() + 1).padStart(2, '0');
  const dia = String(fecha.getDate()).padStart(2, '0');
  return `${anio}-${mes}-${dia}`;
}

function mediodia(clave) {
  return new Date(clave + 'T12:00:00');
}

export function sumarDias(clave, n) {
  const fecha = mediodia(clave);
  fecha.setDate(fecha.getDate() + n);
  return claveFecha(fecha);
}

export function semanaDe(clave) {
  const desdeLunes = (mediodia(clave).getDay() + 6) % 7;
  return Array.from({ length: 7 }, (_, i) => sumarDias(clave, i - desdeLunes));
}
