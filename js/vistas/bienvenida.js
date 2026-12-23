// Cuestionario inicial de 5 pasos. Cada paso se guarda al avanzar, así que se puede retomar.
import { estado, guardar, sesion, guardarCuentas, nuevoId, HABITOS } from '../almacen.js';
import { calcularMacros } from '../logica/nutricion.js';
import { OBJETIVOS, vasosRecomendados, actividadPorDias } from '../logica/plan.js';
import { recordatoriosPorHorario } from '../logica/recordatorios.js';
import { interpretarHora, recordatoriosDesde } from '../logica/horario.js';
import { vistas, acciones, envios, pintar } from '../nucleo.js';
import { esc, num, toast, prepararAudio } from '../ui.js';
import { logo } from '../logo.js';
import { permitido } from './pro.js';
import { LIMITES } from '../logica/pro.js';
import { tarjetaPermisos } from '../permisos.js';
import { COMPLEXIONES } from './perfil.js';
import { grupo, completo, marcados, textoOtro, conOtro, nombreObjetivo, camposAlimentacion, guardarAlimentacion, RESTRICCIONES_CUERPO } from './preguntas.js';

const TOTAL = 5;
const RESUMEN = TOTAL + 1;
const HORARIOS = [['manana', 'Mañana'], ['tarde', 'Tarde'], ['noche', 'Noche']];
const campo = (nombre, titulo, min, max, valor, paso = 1) => `<label>${titulo}<input id="b-${nombre}" name="${nombre}" type="number" inputmode="decimal" min="${min}" max="${max}" step="${paso}" required value="${valor ?? ''}"></label>`;
const propios = () => estado.habitos.filter((h) => !HABITOS.some((x) => x.id === h.id));

const PASOS = {
  1: ['Tus datos físicos', 'Con esto calculamos tus calorías y proteína.', (p) => `<div class="campos">${campo('peso', 'Peso (kg)', 25, 350, p.peso, 'any')}${campo('estatura', 'Estatura (cm)', 100, 250, p.estatura)}${campo('edad', 'Edad', 10, 110, p.edad)}</div>
    ${grupo('sexo', 'Sexo (para la fórmula)', [['h', 'Hombre'], ['m', 'Mujer']], p.sexo, { otro: p.sexoOtro, enLinea: true, ayuda: 'Como prefieras; usamos un promedio' })}
    ${grupo('complexion', 'Complexión', COMPLEXIONES, p.complexion, { otro: p.complexionOtro, enLinea: true, ayuda: 'Atlética, delgada con pancita…' })}`],
  2: ['Tu objetivo principal', 'Puedes cambiarlo cuando quieras.', (p) => grupo('objetivo', '¿Qué buscas primero?', OBJETIVOS, p.objetivo, { otro: p.objetivoOtro, ayuda: 'Correr 10 km, tener más energía…' })],
  3: ['Entorno y ritmo', 'Te mostramos ejercicios para lo que tienes.', (p) => `${grupo('entorno', '¿Dónde entrenas?', [['casa', 'En casa', 'Pesas y peso corporal'], ['gym', 'Gimnasio completo', 'Barras, poleas y máquinas'], ['ambos', 'Ambos', 'Cambias según el día']], p.entorno, { otro: p.entornoOtro, ayuda: 'En el parque, en la azotea…' })}
    <label>Días disponibles a la semana<select id="b-dias" name="diasSemana">${[1, 2, 3, 4, 5, 6, 7].map((n) => `<option ${n === p.diasSemana ? 'selected' : ''}>${n}</option>`).join('')}</select></label>
    ${grupo('cuerpo', '¿Algo que debamos cuidar al entrenar?', RESTRICCIONES_CUERPO, conOtro(p.restricciones, p.lesionOtro), { otro: p.lesionOtro, enLinea: true, ayuda: 'Muñeca lastimada, asma…' })}
    <small>Déjalo vacío si no aplica. Con una lesión o enfermedad, consulta antes a un profesional.</small>`],
  4: ['Tu comida', 'Para recomendarte lo que sí te gusta y ya tienes.', () => camposAlimentacion()],
  5: ['Tu enfoque inicial', 'Elige pocos y cúmplelos. El plan Gratis incluye hasta 5.', (p) => `${grupo('habito', 'Hábitos prioritarios', [...HABITOS, ...propios()].map((h) => [h.id, `${h.icono} ${h.nombre}`]), estado.habitos.map((h) => h.id), { otro: '', ayuda: 'Leer 10 minutos, tender la cama…' })}
    ${grupo('horario', '¿Cuándo prefieres tus recordatorios de entreno y hábitos?', HORARIOS, p.horario, { otro: p.horarioOtro, enLinea: true, ayuda: '6:30 am, 7 de la noche…' })}`],
};

function resumen(p) {
  const m = calcularMacros(p);
  const avisos = [];
  if (p.objetivo === 'otro') avisos.push(`Para "${p.objetivoOtro}" partimos de calorías de mantenimiento. Puedes ajustarlas cambiando tu objetivo en Perfil.`);
  if (p.entorno === 'otro') avisos.push(`Para "${p.entornoOtro}" te mostraremos ejercicios que no necesitan gimnasio.`);
  if (p.lesionOtro) avisos.push(`Guardamos "${p.lesionOtro}", pero KYZEN no puede adaptar ejercicios a eso: consulta a un profesional antes de entrenar.`);
  if (p.horario === 'otro' && !interpretarHora(p.horarioOtro)) avisos.push(`No encontré una hora en "${p.horarioOtro}". Dejé tus recordatorios por la tarde; cámbialos en la campana de Inicio.`);
  return `<header class="portada">${logo('hierro', 84)}<h1 style="letter-spacing:0">Tu plan está listo, ${esc(p.nombre)}</h1><p>${esc(nombreObjetivo(p))} · ${p.diasSemana} ${p.diasSemana === 1 ? 'día' : 'días'} por semana</p></header>
    <section class="tarjeta" id="plan"><div class="tres"><div><div class="numero grande" id="plan-kcal">${num(m.kcal)}</div><small>kcal al día</small></div><div><div class="numero grande" id="plan-proteina">${num(m.proteina)}</div><small>g de proteína</small></div><div><div class="numero grande" id="plan-agua">${p.metaAgua}</div><small>vasos de agua</small></div></div>
      ${avisos.map((a) => `<p class="aviso">${esc(a)}</p>`).join('')}
      <p>¿Un día pesado? Elige <strong>Supervivencia</strong> en Inicio: tus hábitos bajan a 5 minutos y tu racha sigue.</p>
      <small>Son estimaciones, no una indicación médica.${p.edad < 18 ? ' Como eres menor de 18, usamos ajustes suaves: coméntalo con tu familia o un profesional.' : ''}</small></section>
    ${tarjetaPermisos()}
    <button class="boton principal" data-accion="empezar">Empezar mi día</button><button class="enlace" data-accion="paso-atras" style="text-align:center">Corregir mis respuestas</button>`;
}

vistas.bienvenida = {
  titulo: 'Tu plan',
  render() {
    const p = estado.perfil;
    const { paso } = estado.bienvenida;
    if (paso === RESUMEN) return resumen(p);
    const [titulo, detalle, cuerpo] = PASOS[paso];
    const numeros = Array.from({ length: TOTAL }, (_, i) => i + 1);
    return `<header><div class="pasos" role="progressbar" aria-label="Paso ${paso} de ${TOTAL}" aria-valuemin="1" aria-valuemax="${TOTAL}" aria-valuenow="${paso}">${numeros.map((n) => `<i class="${n <= paso ? 'hecho' : ''}"></i>`).join('')}</div>
      <small style="display:block;margin:12px 0 2px">Paso ${paso} de ${TOTAL}${paso === 1 ? ` · Hola, ${esc(p.nombre)}` : ''}</small><h1>${titulo}</h1><p>${detalle}</p></header>
      <form data-enviar="paso">${cuerpo(p)}<div class="fila">${paso > 1 ? '<button type="button" class="boton" data-accion="paso-atras">Atrás</button>' : ''}<button class="boton principal crece">${paso === TOTAL ? 'Calcular mi plan' : 'Siguiente'}</button></div></form>
      ${paso === 1 ? '<button class="enlace" data-accion="elegir-archivo" style="text-align:center">¿Ya usabas KYZEN? Importa tu respaldo</button><input id="archivo" type="file" accept=".json,application/json" data-cambio="archivo" hidden><button class="enlace" data-accion="salir" style="text-align:center">Usar otro perfil</button>' : ''}`;
  },
};

const mostrar = (paso) => { estado.bienvenida.paso = paso; guardar(); pintar({ limpio: true }); scrollTo(0, 0); };
acciones['paso-atras'] = () => mostrar(Math.max(1, estado.bienvenida.paso - 1));

const GUARDAR = {
  1: (d, f, p) => Object.assign(p, { peso: Number(d.peso), estatura: Number(d.estatura), edad: Number(d.edad), sexo: d.sexo, sexoOtro: textoOtro(f, 'sexo'), complexion: d.complexion, complexionOtro: textoOtro(f, 'complexion') }),
  2: (d, f, p) => Object.assign(p, { objetivo: d.objetivo, objetivoOtro: textoOtro(f, 'objetivo') }),
  3(d, f, p) {
    const comida = p.restricciones.filter((r) => !RESTRICCIONES_CUERPO.some(([id]) => id === r));
    Object.assign(p, { entorno: d.entorno, entornoOtro: textoOtro(f, 'entorno'), diasSemana: Number(d.diasSemana), actividad: actividadPorDias(Number(d.diasSemana)), restricciones: [...comida, ...marcados(f, 'cuerpo')], lesionOtro: textoOtro(f, 'cuerpo') });
  },
  4: (d, f) => guardarAlimentacion(f),
  5(d, f, p) {
    const elegidos = marcados(f, 'habito');
    const nuevos = textoOtro(f, 'habito').split(/[,;\n]/).map((t) => t.trim().slice(0, 60)).filter(Boolean).slice(0, 5);
    if (!elegidos.length && !nuevos.length) { toast('Elige o escribe al menos un hábito', 'error'); return false; }
    // Quien ya tenía más de los que incluye su plan los conserva; solo no puede pasar de ahí.
    const total = elegidos.length + nuevos.length;
    if (total > Math.max(LIMITES.habitos, estado.habitos.length) && !permitido('habitos', total)) return false;
    estado.habitos = [...structuredClone([...HABITOS, ...propios()].filter((h) => elegidos.includes(h.id))), ...nuevos.map((nombre) => ({ id: nuevoId(), nombre, icono: '⭐', xp: 20, pilar: 'mental' }))];
    const horarioOtro = textoOtro(f, 'horario');
    // Repetir el cuestionario sin cambiar el horario respeta las horas ya ajustadas a mano.
    if (d.horario !== p.horario || horarioOtro !== p.horarioOtro) {
      const hora = d.horario === 'otro' ? interpretarHora(horarioOtro) : null;
      estado.recordatorios = hora ? recordatoriosDesde(hora) : recordatoriosPorHorario(d.horario === 'otro' ? 'tarde' : d.horario);
    }
    Object.assign(p, { horario: d.horario, horarioOtro, metaAgua: vasosRecomendados(p.peso) });
  },
};
envios.paso = (d, f) => {
  const { paso } = estado.bienvenida;
  if (completo(f) && GUARDAR[paso](d, f, estado.perfil) !== false) mostrar(paso + 1);
};
acciones['repetir-cuestionario'] = () => mostrarDeNuevo();
function mostrarDeNuevo() { estado.bienvenida.completada = false; mostrar(1); }
acciones.empezar = () => {
  prepararAudio();
  estado.bienvenida.completada = true;
  sesion().nombre = estado.perfil.nombre;
  guardar();
  guardarCuentas();
  history.replaceState(null, '', '#inicio');
  pintar({ limpio: true });
  scrollTo(0, 0);
};
