import { estado, dia, darXP, quitarXP, nuevoId } from '../almacen.js';
import { claveFecha, semanaDe, sumarDias } from '../logica/fechas.js';
import { vistas, acciones, envios, PILARES, cabecera, pintar, cambiar, marcarHabito, iniciarReloj } from '../nucleo.js';
import { esc, num, segmentos, opciones, fechaCorta, abrirHoja, cerrarHoja } from '../ui.js';

let desfase = 0; // semanas respecto a la actual
let bloque = 25;
const LETRAS = ['L', 'M', 'M', 'J', 'V', 'S', 'D'];
const SIGNO = { hecho: '✓', saltado: '–' };

vistas.habitos = {
  titulo: 'Hábitos',
  render() {
    const hoy = claveFecha();
    const d = dia(hoy);
    const semana = semanaDe(sumarDias(hoy, desfase * 7));
    const hechos = estado.habitos.reduce((n, h) => n + semana.filter((f) => estado.dias[f]?.habitos?.[h.id] === 'hecho').length, 0);
    return `${cabecera('Hábitos', 'Modo guerra y descanso')}
    <section class="tarjeta"><div class="fila"><button class="redondo" data-accion="semana" data-valor="-1" aria-label="Semana anterior">‹</button><div style="text-align:center"><h2>${esc(fechaCorta(semana[0]))} – ${esc(fechaCorta(semana[6]))}</h2><small>${hechos} completados</small></div><button class="redondo" data-accion="semana" data-valor="1" aria-label="Semana siguiente" ${desfase >= 0 ? 'disabled' : ''}>›</button></div>
      <small>Toca un día: ✓ completado, – saltado, vacío pendiente.</small>
      <ul class="lista">${estado.habitos.map((h) => `<li><div class="fila"><strong>${esc(h.icono)} ${esc(h.nombre)}</strong><span class="fila" style="gap:4px"><small>+${h.xp} XP</small><button class="redondo" style="background:none" data-accion="quitar-habito" data-valor="${esc(h.id)}" aria-label="Quitar ${esc(h.nombre)}">✕</button></span></div>
        <div class="semana">${semana.map((f, i) => { const e = estado.dias[f]?.habitos?.[h.id]; return `<button class="${e ?? ''} ${f === hoy ? 'hoy' : ''}" data-accion="habito-dia" data-valor="${esc(h.id)}" data-fecha="${f}" ${f > hoy ? 'disabled' : ''} aria-label="${esc(h.nombre)}, ${esc(fechaCorta(f))}: ${{ hecho: 'completado', saltado: 'saltado' }[e] ?? 'pendiente'}">${LETRAS[i]}<b>${SIGNO[e] ?? '·'}</b></button>`; }).join('')}</div></li>`).join('')}</ul>
      <details id="nuevo-habito"><summary>+ Agregar hábito</summary><form data-enviar="habito"><label>Nombre<input id="h-nombre" name="nombre" required maxlength="60" placeholder="Dormir 8 horas"></label><div class="campos"><label>Icono<input id="h-icono" name="icono" maxlength="8" value="⭐"></label><label>XP<select id="h-xp" name="xp">${opciones([[20, '20 · sencillo'], [30, '30 · medio'], [40, '40 · exigente']], 20)}</select></label><label>Pilar<select id="h-pilar" name="pilar">${opciones(PILARES, 'mental')}</select></label></div><button class="boton principal">Agregar</button></form></details>
    </section>
    <section class="tarjeta"><h2>Recuperación</h2>
      <form data-enviar="sueno" class="fila" style="align-items:end"><label class="crece">Horas que dormiste anoche<input id="sueno" name="horas" type="number" inputmode="decimal" min="0" max="24" step="any" required value="${d.sueno ?? ''}"></label><button class="boton">Guardar</button></form>
      ${d.sueno === null ? '' : `<p class="aviso">${d.sueno >= 8 ? `${num(d.sueno, 1)} h: buen descanso.` : d.sueno >= 7 ? `${num(d.sueno, 1)} h: suficiente. Intenta acercarte a 8.` : `${num(d.sueno, 1)} h: fue poco. Baja la intensidad hoy y acuéstate antes.`}</p>`}
      <h2>Bloques de trabajo</h2>
      ${segmentos('bloque', [[25, '25 min'], [50, '50 min'], [90, '90 min']], bloque)}
      <div class="grupo"><button class="boton principal crece" data-accion="trabajar">Iniciar bloque</button><button class="boton crece" data-accion="pausa">Pausa activa · 5 min</button></div>
      <small>Pausas activas hoy: ${d.pausas}. Camina, estira cuello y cadera, mira lejos. Las 3 primeras suman 5 XP.</small>
      <h2>Día de descarga</h2>
      <p>Reposar también es entrenar. Tu racha se mantiene aunque hoy no completes hábitos.</p>
      <button class="boton ${d.descarga ? '' : 'principal'}" data-accion="descarga" aria-pressed="${d.descarga}">${d.descarga ? '✓ Hoy es descarga · Cancelar' : 'Activar Día de Descarga / Reposar'}</button>
    </section>`;
  },
};

acciones.semana = (el) => { desfase = Math.min(0, desfase + Number(el.dataset.valor)); pintar(); };
acciones['habito-dia'] = (el) => {
  const { valor: id, fecha } = el.dataset;
  const siguiente = { hecho: 'saltado', saltado: null }[estado.dias[fecha]?.habitos?.[id]];
  cambiar(() => marcarHabito(id, siguiente === undefined ? 'hecho' : siguiente, fecha));
};
envios.habito = (d) => {
  if (!d.nombre.trim()) return;
  cambiar(() => { estado.habitos.push({ id: nuevoId(), nombre: d.nombre.trim(), icono: d.icono.trim() || '⭐', xp: Number(d.xp), pilar: d.pilar }); }, { mensaje: 'Hábito agregado', limpio: true });
};
acciones['quitar-habito'] = (el) => {
  const h = estado.habitos.find((x) => x.id === el.dataset.valor);
  abrirHoja(`¿Quitar "${h.nombre}"?`, `<p>Dejará de aparecer en tu lista. Conservas el XP que ya ganaste.</p><button class="boton peligro" data-accion="confirmar-quitar" data-valor="${esc(h.id)}">Quitar hábito</button>`);
};
acciones['confirmar-quitar'] = (el) => { cerrarHoja(); cambiar(() => { estado.habitos = estado.habitos.filter((h) => h.id !== el.dataset.valor); }, { mensaje: 'Hábito quitado' }); };

envios.sueno = (d) => cambiar(() => { dia().sueno = Number(d.horas); return darXP('sueno', 10); }, { mensaje: 'Sueño registrado', limpio: true });
acciones.bloque = (el) => { bloque = Number(el.dataset.valor); pintar(); };
acciones.trabajar = () => iniciarReloj(bloque * 60, 'Bloque de trabajo · luego, pausa activa');
acciones.pausa = () => iniciarReloj(300, 'Pausa activa · levántate y muévete', () => cambiar(() => {
  const d = dia();
  d.pausas = Math.min(99, d.pausas + 1);
  return d.pausas <= 3 ? darXP(`pausa:${d.pausas}`, 5) : 0;
}, { mensaje: 'Pausa completada' }));
acciones.descarga = () => {
  const activa = !dia().descarga;
  cambiar(() => {
    dia().descarga = activa;
    if (activa) return darXP('descarga', 20);
    quitarXP('descarga');
    return 0;
  }, { mensaje: activa ? 'Racha protegida. Descansa' : 'Descarga cancelada' });
};
