// Cuestionario inicial de 4 pasos. Cada paso se guarda al avanzar, así que se puede retomar.
import { estado, guardar, sesion, guardarCuentas, HABITOS } from '../almacen.js';
import { calcularMacros } from '../logica/nutricion.js';
import { OBJETIVOS, vasosRecomendados, actividadPorDias } from '../logica/plan.js';
import { recordatoriosPorHorario } from '../logica/recordatorios.js';
import { vistas, acciones, envios, pintar } from '../nucleo.js';
import { $$, esc, num, logo, toast, prepararAudio } from '../ui.js';
import { COMPLEXIONES, ENTORNOS } from './perfil.js';

const HORARIOS = [['manana', 'Mañana'], ['tarde', 'Tarde'], ['noche', 'Noche']];
const grupo = (nombre, titulo, pares, activo, enLinea = false) => `<fieldset class="${enLinea ? 'enlinea' : ''}"><legend>${titulo}</legend>${pares.map(([v, t, d]) => `<label class="eleccion"><input type="radio" name="${nombre}" value="${v}" required ${v === activo ? 'checked' : ''}><span><strong>${esc(t)}</strong>${d ? `<br><small>${esc(d)}</small>` : ''}</span></label>`).join('')}</fieldset>`;
const campo = (nombre, titulo, min, max, valor, paso = 1) => `<label>${titulo}<input id="b-${nombre}" name="${nombre}" type="number" inputmode="decimal" min="${min}" max="${max}" step="${paso}" required value="${valor ?? ''}"></label>`;

const PASOS = {
  1: ['Tus datos físicos', 'Con esto calculamos tus calorías y proteína.', (p) => `<div class="campos">${campo('peso', 'Peso (kg)', 25, 350, p.peso, 'any')}${campo('estatura', 'Estatura (cm)', 100, 250, p.estatura)}${campo('edad', 'Edad', 10, 110, p.edad)}</div>
    ${grupo('sexo', 'Sexo (para la fórmula)', [['h', 'Hombre'], ['m', 'Mujer']], p.sexo, true)}${grupo('complexion', 'Complexión', COMPLEXIONES, p.complexion, true)}`],
  2: ['Tu objetivo principal', 'Puedes cambiarlo cuando quieras.', (p) => grupo('objetivo', '¿Qué buscas primero?', OBJETIVOS, p.objetivo)],
  3: ['Entorno y ritmo', 'Adaptamos tus rutinas a lo que tienes.', (p) => `${grupo('entorno', '¿Dónde entrenas?', [['casa', 'En casa', 'Pesas y peso corporal'], ['gym', 'Gimnasio completo', 'Barras, poleas y máquinas'], ['ambos', 'Ambos', 'Cambias según el día']], p.entorno)}
    <label>Días disponibles a la semana<select id="b-dias" name="diasSemana">${[1, 2, 3, 4, 5, 6, 7].map((n) => `<option ${n === p.diasSemana ? 'selected' : ''}>${n}</option>`).join('')}</select></label>`],
  4: ['Tu enfoque inicial', 'Elige pocos y cúmplelos: después puedes agregar más.', () => `<fieldset><legend>Hábitos prioritarios</legend>${HABITOS.map((h) => `<label class="eleccion"><input type="checkbox" name="habito" value="${h.id}" ${estado.habitos.some((x) => x.id === h.id) ? 'checked' : ''}>${h.icono} ${esc(h.nombre)}</label>`).join('')}</fieldset>
    ${grupo('horario', '¿Cuándo prefieres tus recordatorios de entreno y hábitos?', HORARIOS, 'tarde', true)}`],
};

vistas.bienvenida = {
  titulo: 'Tu plan',
  render() {
    const p = estado.perfil;
    const paso = estado.bienvenida.paso;
    if (paso === 5) {
      const m = calcularMacros(p);
      return `<header class="portada">${logo(0, 84)}<h1 style="letter-spacing:0">Tu plan está listo, ${esc(p.nombre)}</h1><p>${esc(OBJETIVOS.find(([id]) => id === p.objetivo)[1])} · ${p.diasSemana} ${p.diasSemana === 1 ? 'día' : 'días'} por semana</p></header>
      <section class="tarjeta" id="plan"><div class="tres"><div><div class="numero grande" id="plan-kcal">${num(m.kcal)}</div><small>kcal al día</small></div><div><div class="numero grande" id="plan-proteina">${num(m.proteina)}</div><small>g de proteína</small></div><div><div class="numero grande" id="plan-agua">${p.metaAgua}</div><small>vasos de agua</small></div></div>
        <p>Empiezas en el nivel 1 con comidas, snacks, entrenos, hábitos y recordatorios. Al subir de nivel abrirás más herramientas.</p>
        <small>Son estimaciones, no una indicación médica.${p.edad < 18 ? ' Como eres menor de 18, usamos ajustes suaves: coméntalo con tu familia o un profesional.' : ''}</small></section>
      <button class="boton principal" data-accion="empezar">Empezar mi día 1</button><button class="enlace" data-accion="paso-atras" style="text-align:center">Corregir mis respuestas</button>`;
    }
    const [titulo, detalle, cuerpo] = PASOS[paso];
    return `<header><div class="pasos" role="progressbar" aria-label="Paso ${paso} de 4" aria-valuemin="1" aria-valuemax="4" aria-valuenow="${paso}">${[1, 2, 3, 4].map((n) => `<i class="${n <= paso ? 'hecho' : ''}"></i>`).join('')}</div>
      <small style="display:block;margin:12px 0 2px">Paso ${paso} de 4${paso === 1 ? ` · Hola, ${esc(p.nombre)}` : ''}</small><h1>${titulo}</h1><p>${detalle}</p></header>
      <form data-enviar="paso">${cuerpo(p)}<div class="fila">${paso > 1 ? '<button type="button" class="boton" data-accion="paso-atras">Atrás</button>' : ''}<button class="boton principal crece">${paso === 4 ? 'Calcular mi plan' : 'Siguiente'}</button></div></form>
      ${paso === 1 ? '<button class="enlace" data-accion="elegir-archivo" style="text-align:center">¿Ya usabas KYZEN? Importa tu respaldo</button><input id="archivo" type="file" accept=".json,application/json" data-cambio="archivo" hidden><button class="enlace" data-accion="salir" style="text-align:center">Usar otro perfil</button>' : ''}`;
  },
};

const mostrar = (paso) => { estado.bienvenida.paso = paso; guardar(); pintar({ limpio: true }); scrollTo(0, 0); };
acciones['paso-atras'] = () => mostrar(Math.max(1, estado.bienvenida.paso - 1));
envios.paso = (d, f) => {
  const { perfil } = estado;
  const { paso } = estado.bienvenida;
  if (paso === 1) Object.assign(perfil, { peso: Number(d.peso), estatura: Number(d.estatura), edad: Number(d.edad), sexo: d.sexo, complexion: d.complexion });
  if (paso === 2) perfil.objetivo = d.objetivo;
  if (paso === 3) Object.assign(perfil, { entorno: d.entorno, diasSemana: Number(d.diasSemana), actividad: actividadPorDias(Number(d.diasSemana)) });
  if (paso === 4) {
    const elegidos = $$('[name="habito"]:checked', f).map((c) => c.value);
    if (!elegidos.length) { toast('Elige al menos un hábito', 'error'); return; }
    estado.habitos = structuredClone(HABITOS.filter((h) => elegidos.includes(h.id)));
    estado.recordatorios = recordatoriosPorHorario(d.horario);
    perfil.metaAgua = vasosRecomendados(perfil.peso);
  }
  mostrar(paso + 1);
};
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
