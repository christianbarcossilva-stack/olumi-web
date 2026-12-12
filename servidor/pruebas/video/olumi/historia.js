// La historia que cuenta el video, sobre los datos de «Instalaciones Aurora»: la Farmacia del Parque escribe por WhatsApp
// porque se cortó la alarma del depósito → ticket T-0413 → Martín → presupuesto → reporte con fotos y firma → cobro.
// etapa: 'b' (llega el mensaje) … 'g' (cobrado). Cada escena arranca con los datos de su etapa.
const { U, HOY, T0, dia } = require('./datos.js');
const MIN = 60e3, H = 3600e3;
const MSG = 'Hola, se cortó la alarma del depósito y una cámara no graba. ¿Pueden venir hoy?';
const entrada = (st) => ({ canal: 'whatsapp', tipo: 'falla', tema: 'soporte', estado: st, clienteId: 'c3', titulo: 'Se cortó la alarma del depósito', texto: MSG, de: '094 870 213', creado: T0 - 4 * MIN, actualizado: T0 - 4 * MIN, ...(st === 'ticket' ? { ticketId: 't7' } : {}) });
const L = (desc, cant, precio, unidad = 'unidad') => ({ desc, cant, unidad, precio });
const LINEAS = [L('Cámara IP 4 MP domo', 1, 6900), L('Batería 12 V 7 Ah para la alarma', 2, 1450), L('Mano de obra', 1, 3700, 'jornal')];
const HORA = '10:00';
function etapa(d, e) {
  const D = d.docs, ord = 'bcdefgh', k = ord.indexOf(e);
  // el técnico de la historia, y el día de Martín más liviano a la mañana para que entre el pedido
  D.trabajos.j1.hora = '12:00';
  if (k >= 1) { D.entradas.e9 = entrada('ticket');
    D.tickets.t7 = { numero: 'T-0413', titulo: 'Se cortó la alarma del depósito', clienteId: 'c3', tipo: 'reclamo', estado: 'nuevo', origen: 'WhatsApp', responsable: U.lucia, creado: T0 - 3 * MIN, descripcion: MSG, mensaje: MSG, entradaId: 'e9', obra: 'Av. Italia 3120' }; }
  if (k >= 2) { D.tickets.t7.estado = 'agendado';
    D.trabajos.j13 = { titulo: 'Alarma y cámara del depósito', clienteId: 'c3', ticketId: 't7', estado: 'programado', fecha: HOY, hora: HORA, duracion: 2, tecnicos: [U.martin], obra: 'Av. Italia 3120', creado: T0 - 2 * MIN }; }
  if (k >= 3) { D.trabajos.j13.estado = 'en_curso'; D.trabajos.j13.inicio = T0 + 20 * MIN; D.trabajos.j13.llegada = HORA; D.tickets.t7.estado = 'en_curso'; }
  if (k >= 4) { D.presupuestos.q4 = { numero: 'P-0190', clienteId: 'c3', fecha: HOY, estado: 'enviado', enviado: T0 + H, moneda: 'UYU', iva: true, descuento: 0, vendedor: U.vale, lineas: LINEAS.map(x => ({ ...x })) }; }
  if (k >= 5) { Object.assign(D.trabajos.j13, { estado: 'terminado', salida: '12:05', terminadoEn: T0 + 2.2 * H, informe: 'Se cambió la cámara del depósito y las baterías de la alarma. Todo probado.', fotos: [{ id: 'obra-1.jpg', type: 'image/jpeg' }, { id: 'obra-2.jpg', type: 'image/jpeg' }], firma: { id: 'firma-jorge.png', nombre: 'Jorge Viera', ci: '', en: T0 + 2.2 * H, por: U.martin }, numero: 'I-0221' });
    D.tickets.t7.estado = 'resuelto'; D.tickets.t7.resueltoEn = T0 + 2.2 * H; D.presupuestos.q4.estado = 'aceptado';
    D.facturas.f6 = { numero: 'F-0343', tipo: 'venta', clienteId: 'c3', presupuestoId: 'q4', fecha: HOY, vence: dia(15), moneda: 'UYU', iva: true, descuento: 0, cfe: 'A-10466', lineas: LINEAS.map(x => ({ ...x })), cobros: [] }; }
  if (k >= 6) { D.trabajos.j13.encuesta = { t: 'cal-farmacia', pedida: T0 + 2.3 * H, n: 5, at: T0 + 3 * H, txt: 'Vinieron en el día y quedó todo andando. ¡Gracias!' }; }
  return d;
}
const TOTAL = Math.round((6900 + 2900 + 3700) * 1.22);   // 16.470 con IVA
module.exports = { etapa, entrada, MSG, HORA, LINEAS, TOTAL };
