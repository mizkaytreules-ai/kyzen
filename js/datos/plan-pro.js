// ============================================================
//  AQUÍ VAN TUS ENLACES DE COBRO. Pega cada uno entre comillas, sube la versión y publica.
//  - Enlace de pago (Mercado Pago, Stripe, PayPal…): debe empezar con https://
//  - WhatsApp: solo números con lada de país. Ejemplo para México: '5215512345678'
//  Este archivo es público: no pongas aquí claves ni el código de activación.
// ============================================================
export const PAGO = {
  semanal: '',
  mensual: '',
  anual: '',
  whatsapp: '',
};

/** Enlace para contratar un plan: primero el de pago, si no WhatsApp, si no null. */
export function enlaceDePago(plan, pago = PAGO) {
  if (/^https:\/\/\S+$/.test(pago[plan.id] ?? '')) return pago[plan.id];
  const numero = String(pago.whatsapp ?? '').replace(/\D/g, '');
  return numero.length >= 10 ? `https://wa.me/${numero}?text=${encodeURIComponent(`Hola, quiero activar KYZEN PRO ${plan.nombre} ($${plan.precio} MXN).`)}` : null;
}
