// Reto Relámpago del Día.
import { estado, dia, darXP, xpDe } from '../almacen.js';
import { claveFecha } from '../logica/fechas.js';
import { retoDelDia, XP_RETO } from '../logica/retos.js';
import { acciones, cambiar, iniciarReloj } from '../nucleo.js';
import { esc } from '../ui.js';

const TIPO = { fisico: 'Físico', mental: 'Mental', hidratacion: 'Hidratación', enfoque: 'Enfoque' };

export function tarjetaReto() {
  const guardado = dia().reto;
  if (!guardado) return `<section class="tarjeta reto" id="reto"><div class="fila"><h2>⚡ Reto Relámpago del Día</h2><span class="chip">+${xpDe(XP_RETO)} XP</span></div><p>Uno sorpresa, elegido para ti y solo por hoy.</p><button class="boton principal" data-accion="revelar-reto">Descubrir mi reto</button></section>`;
  const r = retoDelDia(estado, claveFecha());
  return `<section class="tarjeta reto" id="reto"><div class="fila"><h2>⚡ Reto Relámpago</h2><span class="chip">${TIPO[r.tipo]}</span></div>
    <div class="fila"><span aria-hidden="true" style="font-size:2rem">${esc(r.icono)}</span><div class="crece"><h3>${esc(r.titulo)}</h3><small>${esc(r.texto)}</small></div></div>
    ${guardado.hecho ? `<p class="aviso">✓ Reto cumplido: +${dia().xp.reto ?? xpDe(XP_RETO)} XP. Mañana hay otro.</p>` : `<div class="grupo">${r.segundos ? '<button class="boton" data-accion="cronometrar-reto">Iniciar tiempo</button>' : ''}<button class="boton principal crece" data-accion="cumplir-reto">Lo cumplí · +${xpDe(XP_RETO)} XP</button></div>`}</section>`;
}
acciones['revelar-reto'] = () => cambiar(() => { dia().reto = { id: retoDelDia(estado, claveFecha()).id, hecho: false }; });
acciones['cronometrar-reto'] = () => { const r = retoDelDia(estado, claveFecha()); iniciarReloj(r.segundos, `Reto · ${r.titulo}`); };
acciones['cumplir-reto'] = () => cambiar(() => { dia().reto.hecho = true; return darXP('reto', XP_RETO); }, { mensaje: '¡Reto cumplido!' });
