import { estado } from '../almacen.js';
import { claveFecha, sumarDias } from '../logica/fechas.js';
import { calcularRacha } from '../logica/racha.js';
import { descubrimientos } from '../logica/espejo.js';
import { xpTotal, TEMAS } from '../logica/niveles.js';
import { vistas, acciones, PILARES, nivelActual, cabecera, pintar } from '../nucleo.js';
import { tarjetaEspejoPro } from './espejo-pro.js';
import { tarjetaMetas, tarjetaAvances } from './metas.js';
import { esc, num, barra, fechaCorta, segmentos } from '../ui.js';

let pilar = 'espiritual';
let periodo = 7;
let diaXP = null;

const ultimos = (n) => Array.from({ length: n }, (_, i) => sumarDias(claveFecha(), i - n + 1));
function promedio(id, n) {
  const v = ultimos(n).map((f) => estado.dias[f]?.checkin?.pilares?.[id]).filter(Number.isFinite);
  return v.length ? v.reduce((a, b) => a + b, 0) / v.length : null;
}

export function tarjetaRadar() {
  const valores = PILARES.map(([id]) => promedio(id, periodo));
  const hay = valores.some((v) => v !== null);
  const punto = (i, r) => { const a = (Math.PI / 3) * i - Math.PI / 2; return [170 + Math.cos(a) * r, 140 + Math.sin(a) * r]; };
  const poli = (f) => PILARES.map((_, i) => punto(i, f(i)).map((n) => n.toFixed(1)).join(',')).join(' ');
  const [, nombre, lema] = PILARES.find(([id]) => id === pilar);
  const actual = valores[PILARES.findIndex(([id]) => id === pilar)];
  const serie = ultimos(7).map((f) => [f, estado.dias[f]?.checkin?.pilares?.[pilar]]);
  return `<section class="tarjeta"><div class="fila"><h2>Tus 6 pilares</h2><small>promedio, 0 a 10</small></div>
    ${segmentos('periodo', [[7, '7 días'], [30, '30 días'], [90, '90 días']], periodo)}
    <svg class="radar" viewBox="0 0 340 282" role="group" aria-label="Gráfica de los seis pilares">
      ${[25, 50, 75, 100].map((r) => `<polygon class="malla" points="${poli(() => r)}"/>`).join('')}
      ${hay ? `<polygon class="area" points="${poli((i) => (valores[i] ?? 0) * 10)}"/>` : ''}
      ${PILARES.map(([id, t], i) => { const [x, y] = punto(i, 122); const [px, py] = punto(i, (valores[i] ?? 0) * 10);
    return `<g data-accion="pilar" data-valor="${id}" role="button" tabindex="0" aria-pressed="${id === pilar}" aria-label="${t}: ${valores[i] === null ? 'sin datos' : num(valores[i], 1)}"><circle class="toque" cx="${x}" cy="${y}" r="30"/>${hay ? `<circle cx="${px}" cy="${py}" r="${id === pilar ? 6 : 4}"/>` : ''}<text x="${x}" y="${y + 4}">${t}</text></g>`; }).join('')}
    </svg>
    <div class="aviso"><div class="fila"><div><strong>${nombre}</strong><br><small>${lema}</small></div><span class="numero grande">${actual === null ? '—' : num(actual, 1)}</span></div>
      ${hay ? `<div class="semana" style="margin-top:10px">${serie.map(([f, v]) => `<span><b>${v ?? '·'}</b>${esc(fechaCorta(f, { weekday: 'narrow' }))}</span>`).join('')}</div>` : '<p>Registra tu día para ver tu equilibrio aquí.</p>'}</div>
  </section>`;
}
acciones.pilar = (el) => { pilar = el.dataset.valor; pintar(); };
acciones.periodo = (el) => { periodo = Number(el.dataset.valor); pintar(); };

function tarjetaEspejo() {
  const e = descubrimientos(estado, claveFecha());
  return `<section class="tarjeta" id="espejo"><h2>🪞 Espejo KYZEN</h2>
    ${e.faltan > 0 ? `<p>Registra ${e.faltan} ${e.faltan === 1 ? 'día' : 'días'} más y empezaré a mostrarte patrones reales tuyos.</p>${barra(((7 - e.faltan) / 7) * 100, 'Días para tu primer patrón')}<small>Sueño, agua, entreno, hábitos y check-in: entre más registres, mejor te conoces.</small>`
    : e.hallazgos.length ? `<ul class="lista">${e.hallazgos.map((h) => `<li class="fila"><span aria-hidden="true" style="font-size:1.4rem">${esc(h.icono)}</span><div class="crece"><h3>${esc(h.titulo)}</h3><small>${esc(h.texto)}</small></div></li>`).join('')}</ul><small>Calculado con tus últimos ${e.dias} días con registros. Son coincidencias, no pruebas de causa.</small>`
    : `<p>Revisé ${e.dias} días y aún no hay un patrón claro. Prefiero decirte eso a inventar uno.</p><small>Ayuda registrar sueño, agua y tu check-in también en los días malos.</small>`}</section>`;
}

vistas.progreso = {
  titulo: 'Progreso',
  render() {
    const hoy = claveFecha();
    const n = nivelActual();
    const racha = calcularRacha(estado.dias, hoy);
    const semana = ultimos(7).map((f) => [f, Object.values(estado.dias[f]?.xp ?? {}).reduce((a, b) => a + b, 0)]);
    const max = Math.max(...semana.map(([, v]) => v), 1);
    const elegido = semana.find(([f]) => f === diaXP) ?? semana[6];
    const sig = TEMAS.find((t) => t.nivel > n.nivel);
    const notas = Object.entries(estado.dias).filter(([, d]) => d.checkin?.reflexion).sort(([a], [b]) => b.localeCompare(a)).slice(0, 30);
    const suenos = ultimos(7).map((f) => estado.dias[f]?.sueno).filter((s) => s > 0);
    return `${cabecera('Progreso', 'Lo que haces cada día, sumado')}
    <section class="tarjeta">
      <div class="tres"><div><div class="numero grande">${n.nivel}</div><small>nivel</small></div><div><div class="numero grande">${racha.actual}</div><small>racha</small></div><div><div class="numero grande">${racha.mejor}</div><small>mejor racha</small></div></div>
      ${barra(n.pct, 'Progreso al siguiente nivel')}
      <small>${num(xpTotal(estado))} XP en total. ${sig ? `Siguiente tema: ${esc(sig.nombre)}, nivel ${sig.nivel}.` : 'Tienes todos los temas.'}</small>
    </section>
    <section class="tarjeta"><div class="fila"><h2>XP de los últimos 7 días</h2><span class="numero acento">${num(elegido[1])} XP</span></div>
      <div class="columnas">${semana.map(([f, v]) => `<button data-accion="dia-xp" data-valor="${f}" aria-pressed="${f === elegido[0]}" aria-label="${esc(fechaCorta(f))}: ${v} XP"><i style="height:${(v / max) * 80}%"></i>${esc(fechaCorta(f, { weekday: 'short' }))}</button>`).join('')}</div>
      <small>${suenos.length ? `Sueño promedio: ${num(suenos.reduce((a, b) => a + b, 0) / suenos.length, 1)} h` : 'Registra tu sueño en Hábitos para ver tu promedio.'}</small>
    </section>
    ${tarjetaMetas()}
    ${tarjetaEspejo()}
    ${tarjetaEspejoPro()}
    ${tarjetaAvances()}
    ${tarjetaRadar()}
    <section class="tarjeta"><h2>Diario de reflexiones</h2>
      ${notas.length ? `<ul class="lista">${notas.map(([f, d]) => `<li><small>${['', '😔', '😴', '😐', '🙂', '😄'][d.checkin.animo]} ${esc(fechaCorta(f, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' }))}</small><div class="respuesta">${esc(d.checkin.reflexion)}</div></li>`).join('')}</ul>` : '<p>Tus reflexiones aparecerán aquí cuando registres tu día.</p>'}
    </section>`;
  },
};
acciones['dia-xp'] = (el) => { diaXP = el.dataset.valor; pintar(); };
