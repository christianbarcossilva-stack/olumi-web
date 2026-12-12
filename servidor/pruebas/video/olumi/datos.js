// Empresa ficticia para el video de Olumi: «Instalaciones Aurora» (Montevideo). Todo inventado: gente, clientes, montos, matrículas.
const HOY = '2026-12-15', T0 = Date.parse('2026-12-15T09:40:00-03:00'), H = 3600e3, DIA = 864e5;
const dia = n => new Date(Date.parse(HOY + 'T12:00:00-03:00') + n * DIA).toISOString().slice(0, 10);
const ORG = '7a1c0e00-0000-4000-8000-00000000a0a0';
const U = { lucia: 'u-lucia', martin: 'u-martin', bruno: 'u-bruno', diego: 'u-diego', vale: 'u-vale', paula: 'u-paula', andres: 'u-andres' };
const members = [
  [U.lucia, 'Lucía Ferreira', 'owner'], [U.vale, 'Valentina Rossi', 'ventas'], [U.paula, 'Paula Méndez', 'encargado'], [U.andres, 'Andrés Silva', 'administracion'],
  [U.martin, 'Martín Sosa', 'tecnico'], [U.bruno, 'Bruno Acosta', 'tecnico'], [U.diego, 'Diego Pereira', 'tecnico']
].map(([user_id, display_name, role]) => ({ user_id, display_name, email: display_name.split(' ')[0].toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '') + '@instalacionesaurora.uy', role, created_at: '2026-02-01T12:00:00Z', client_id: null }));

function docs() {
  const cl = {
    c1: { nombre: 'Café Bruma', contacto: 'Sofía Lemos', telefono: '099 412 380', direccion: 'Bulevar Artigas 1820', departamento: 'Montevideo', origen: 'WhatsApp', creado: T0 - 40 * DIA },
    c2: { nombre: 'Colegio Los Robles', contacto: 'Ana Ibarra', telefono: '098 223 517', direccion: 'Camino Carrasco 4410', departamento: 'Montevideo', abonado: true, abonoMonto: 9800, abonoMoneda: 'UYU', abonoIncluye: 'CCTV y red · 4 h de soporte', creado: T0 - 200 * DIA },
    c3: { nombre: 'Farmacia del Parque', contacto: 'Jorge Viera', telefono: '094 870 213', direccion: 'Av. Italia 3120', departamento: 'Montevideo', creado: T0 - 90 * DIA },
    c4: { nombre: 'Edificio Mirador Sur', contacto: 'Carla Núñez', telefono: '099 655 104', direccion: 'Rambla Wilson 1450', departamento: 'Montevideo', abonado: true, abonoMonto: 14500, abonoMoneda: 'UYU', abonoIncluye: 'Control de acceso y portero', creado: T0 - 300 * DIA },
    c5: { nombre: 'Taller Gómez Hnos.', contacto: 'Raúl Gómez', telefono: '091 300 778', direccion: 'Ruta 8 km 21', departamento: 'Canelones', creado: T0 - 60 * DIA },
    c6: { nombre: 'Clínica Dental Sonrisa', contacto: 'Mariana Píriz', telefono: '092 118 640', direccion: 'Av. Brasil 2785', departamento: 'Montevideo', creado: T0 - 120 * DIA },
    c7: { nombre: 'Panadería La Espiga', contacto: 'Héctor Rivas', telefono: '098 774 902', direccion: 'Garibaldi 2310', departamento: 'Montevideo', creado: T0 - 15 * DIA },
    c8: { nombre: 'Estudio Contable Varela', contacto: 'Laura Varela', telefono: '099 360 455', direccion: '18 de Julio 1645 of. 702', departamento: 'Montevideo', creado: T0 - 70 * DIA },
    c9: { nombre: 'Hotel Costa Serena', contacto: 'Pablo Duarte', telefono: '094 225 330', direccion: 'Rambla de Punta del Este 320', departamento: 'Maldonado', creado: T0 - 25 * DIA },
  };
  const tk = {
    t1: { numero: 'T-0412', titulo: 'Cámara del portón sin imagen', clienteId: 'c2', tipo: 'reclamo', estado: 'agendado', origen: 'WhatsApp', responsable: U.paula, creado: T0 - 3 * H, obra: 'Portón de entrada, Camino Carrasco 4410', descripcion: 'La cámara 4 (portón) se ve en negro desde anoche.' },
    t2: { numero: 'T-0411', titulo: 'Portero del 4.º piso no abre', clienteId: 'c4', tipo: 'emergencia', estado: 'en_curso', origen: 'Llamada', responsable: U.paula, creado: T0 - 5 * H },
    t3: { numero: 'T-0410', titulo: 'Agregar 2 puestos de red en recepción', clienteId: 'c6', tipo: 'instalacion', estado: 'nuevo', origen: 'Web', responsable: U.vale, creado: T0 - 26 * H },
    t4: { numero: 'T-0409', titulo: 'Grabador pide contraseña nueva', clienteId: 'c8', tipo: 'consulta', estado: 'nuevo', origen: 'Email', responsable: U.paula, creado: T0 - 30 * H },
    t5: { numero: 'T-0408', titulo: 'Mantenimiento trimestral de cámaras', clienteId: 'c3', tipo: 'mantenimiento', estado: 'agendado', origen: 'Portal', responsable: U.paula, creado: T0 - 50 * H },
    t6: { numero: 'T-0407', titulo: 'Relevamiento para alarma y cámaras', clienteId: 'c5', tipo: 'relevamiento', estado: 'resuelto', origen: 'WhatsApp', responsable: U.vale, creado: T0 - 5 * DIA, resueltoEn: T0 - 2 * DIA },
  };
  const tr = {
    j1: { titulo: 'Cambio de cámara del portón', clienteId: 'c2', ticketId: 't1', estado: 'programado', fecha: HOY, hora: '11:00', duracion: 2, tecnicos: [U.martin], obra: 'Camino Carrasco 4410', creado: T0 - 2 * H },
    j2: { titulo: 'Portero 4.º piso', clienteId: 'c4', ticketId: 't2', estado: 'en_curso', fecha: HOY, hora: '08:30', duracion: 2, tecnicos: [U.bruno], obra: 'Rambla Wilson 1450', creado: T0 - 4 * H, inicio: T0 - 70 * 60e3 },
    j3: { titulo: 'Mantenimiento de cámaras', clienteId: 'c3', ticketId: 't5', estado: 'programado', fecha: HOY, hora: '14:30', duracion: 3, tecnicos: [U.martin], obra: 'Av. Italia 3120', creado: T0 - 40 * H },
    j4: { titulo: 'Instalación 6 cámaras y grabador', clienteId: 'c1', estado: 'programado', fecha: HOY, hora: '16:30', duracion: 4, tecnicos: [U.diego, U.martin], obra: 'Bulevar Artigas 1820', creado: T0 - 3 * DIA },
    j5: { titulo: 'Puestos de red en recepción', clienteId: 'c6', estado: 'programado', fecha: dia(1), hora: '09:00', duracion: 3, tecnicos: [U.diego], obra: 'Av. Brasil 2785', creado: T0 - 20 * H },
    j6: { titulo: 'Relevamiento alarma y cámaras', clienteId: 'c5', ticketId: 't6', estado: 'terminado', fecha: dia(-2), hora: '10:00', duracion: 2, tecnicos: [U.bruno], obra: 'Ruta 8 km 21', terminadoEn: T0 - 2 * DIA, creado: T0 - 5 * DIA,
      encuesta: { t: 'cal-gomez', pedida: T0 - 2 * DIA + H, n: 5, at: T0 - 2 * DIA + 5 * H, txt: 'Muy prolijos y puntuales. Explicaron todo.' } },
    j7: { titulo: 'Cambio de fuente del grabador', clienteId: 'c8', estado: 'terminado', fecha: dia(-3), hora: '15:00', duracion: 1, tecnicos: [U.martin], terminadoEn: T0 - 3 * DIA, creado: T0 - 4 * DIA,
      encuesta: { t: 'cal-varela', pedida: T0 - 3 * DIA + H, n: 5, at: T0 - 3 * DIA + 3 * H, txt: 'Lo resolvieron en el día. Excelente.' } },
    j8: { titulo: 'Cableado de oficina nueva', clienteId: 'c9', estado: 'terminado', fecha: dia(-6), hora: '09:00', duracion: 8, tecnicos: [U.diego, U.bruno], terminadoEn: T0 - 6 * DIA, creado: T0 - 9 * DIA,
      encuesta: { t: 'cal-costa', pedida: T0 - 6 * DIA + H, n: 4, at: T0 - 5 * DIA, txt: 'Buen trabajo, quedó todo etiquetado.' } },
    j9: { titulo: 'Revisión de portero', clienteId: 'c7', estado: 'terminado', fecha: dia(-4), hora: '11:00', duracion: 1, tecnicos: [U.bruno], terminadoEn: T0 - 4 * DIA, creado: T0 - 5 * DIA,
      encuesta: { t: 'cal-espiga', pedida: T0 - 4 * DIA + H, n: 3, at: T0 - 4 * DIA + 6 * H, txt: 'Llegaron una hora tarde.' } },
    j10: { titulo: 'Alarma del depósito', clienteId: 'c3', estado: 'terminado', fecha: dia(-8), hora: '10:00', duracion: 3, tecnicos: [U.martin], terminadoEn: T0 - 8 * DIA, creado: T0 - 10 * DIA,
      encuesta: { t: 'cal-farm', pedida: T0 - 8 * DIA + H, n: 5, at: T0 - 7 * DIA, txt: 'Impecable.' } },
    j11: { titulo: 'Ampliación de WiFi', clienteId: 'c2', estado: 'terminado', fecha: dia(-1), hora: '10:00', duracion: 4, tecnicos: [U.diego], terminadoEn: T0 - 1 * DIA, creado: T0 - 6 * DIA, encuesta: { t: 'cal-robles', pedida: T0 - 20 * H } },
    j12: { titulo: 'Visita técnica', clienteId: '', contactoWeb: { nombre: 'Gabriel Torres', telefono: '099 870 116', direccion: 'Av. Rivera 2950', departamento: 'Montevideo' }, estado: 'programado', fecha: dia(2), hora: '10:00', duracion: 1, tecnicos: [], reserva: { estado: 'pendiente', servicio: 'Visita técnica', creada: T0 - 40 * 60e3 }, creado: T0 - 40 * 60e3 },
  };
  const op = {
    o1: { numero: 'OP-0231', titulo: '8 cámaras para depósito', clienteId: 'c5', etapa: 'pres', prob: 50, monto: 186000, moneda: 'UYU', servicio: 'CCTV', responsable: U.vale, creado: T0 - 4 * DIA, actualizado: T0 - 1 * DIA },
    o2: { numero: 'OP-0230', titulo: 'Control de acceso con huella', clienteId: 'c6', etapa: 'neg', prob: 70, monto: 2400, moneda: 'USD', servicio: 'Control de acceso', responsable: U.vale, creado: T0 - 9 * DIA, actualizado: T0 - 2 * DIA },
    o3: { numero: 'OP-0229', titulo: 'Red y WiFi para el hotel', clienteId: 'c9', etapa: 'relev', prob: 25, monto: 5200, moneda: 'USD', servicio: 'Redes y WiFi', responsable: U.lucia, creado: T0 - 6 * DIA, actualizado: T0 - 3 * DIA },
    o4: { numero: 'OP-0228', titulo: 'Cámaras para el local nuevo', clienteId: 'c1', etapa: 'gan', prob: 100, monto: 98400, moneda: 'UYU', servicio: 'CCTV', responsable: U.vale, creado: T0 - 14 * DIA, ganadoEn: dia(-3), actualizado: T0 - 3 * DIA },
    o5: { numero: 'OP-0227', titulo: 'Fibra entre dos edificios', clienteId: 'c2', etapa: 'nuevo', prob: 10, monto: 3100, moneda: 'USD', servicio: 'Fibra óptica', responsable: U.lucia, creado: T0 - 1 * DIA, actualizado: T0 - 1 * DIA },
    o6: { numero: 'OP-0226', titulo: 'Portero con video', clienteId: 'c7', etapa: 'pres', prob: 50, monto: 41800, moneda: 'UYU', servicio: 'Control de acceso', responsable: U.vale, creado: T0 - 8 * DIA, actualizado: T0 - 4 * DIA },
    o7: { numero: 'OP-0232', titulo: 'Cableado para 12 puestos', clienteId: '', contactoWeb: { nombre: 'Natalia Cabrera', telefono: '098 431 207', email: 'natalia@correo.uy', direccion: 'Colonia 1120', departamento: 'Montevideo' }, fuente: 'formulario', etapa: 'nuevo', prob: 10, monto: 0, moneda: 'UYU', servicio: 'Cableado estructurado', responsable: U.vale, notas: 'Oficina nueva de 12 puestos, con rack chico.', creado: T0 - 25 * 60e3, actualizado: T0 - 25 * 60e3 },
  };
  const L = (desc, cant, precio, unidad = 'unidad') => ({ desc, cant, unidad, precio });
  const pr = {
    q1: { numero: 'P-0188', clienteId: 'c1', oportunidadId: 'o4', fecha: dia(-5), estado: 'aceptado', moneda: 'UYU', iva: true, descuento: 0, vendedor: U.vale,
      lineas: [L('Cámara IP 4 MP domo exterior', 6, 6900), L('Grabador NVR 8 canales', 1, 11800), L('Disco 2 TB para video', 1, 4200), L('Cable UTP Cat 6 exterior', 150, 38, 'metro'), L('Mano de obra de instalación', 2, 7400, 'jornal')] },
    q2: { numero: 'P-0189', clienteId: 'c5', oportunidadId: 'o1', fecha: dia(-1), estado: 'enviado', enviado: T0 - DIA, moneda: 'UYU', iva: true, descuento: 0, vendedor: U.vale,
      lineas: [L('Cámara IP 4 MP bala exterior', 8, 7200), L('Grabador NVR 16 canales', 1, 18900), L('Switch PoE 16 bocas', 1, 12400), L('Mano de obra', 3, 7400, 'jornal')] },
    q3: { numero: 'P-0187', clienteId: 'c7', oportunidadId: 'o6', fecha: dia(-6), estado: 'enviado', enviado: T0 - 6 * DIA, moneda: 'UYU', iva: true, descuento: 0, vendedor: U.vale, lineas: [L('Portero con video, frente y 1 monitor', 1, 26400), L('Instalación', 1, 7900, 'global')] },
  };
  const fa = {
    f1: { numero: 'F-0342', tipo: 'venta', clienteId: 'c1', presupuestoId: 'q1', fecha: dia(-1), vence: dia(14), moneda: 'UYU', iva: true, descuento: 0, cfe: 'A-10452', lineas: pr.q1.lineas, cobros: [{ fecha: dia(-1), monto: 40000, medio: 'Transferencia' }] },
    f2: { numero: 'F-0341', tipo: 'abono', periodo: '2026-12', clienteId: 'c2', fecha: dia(-14), vence: dia(-4), moneda: 'UYU', iva: true, descuento: 0, cfe: 'A-10431', lineas: [L('Abono mensual · diciembre', 1, 9800)], cobros: [] },
    f3: { numero: 'F-0340', tipo: 'abono', periodo: '2026-12', clienteId: 'c4', fecha: dia(-14), vence: dia(1), moneda: 'UYU', iva: true, descuento: 0, cfe: 'A-10430', lineas: [L('Abono mensual · diciembre', 1, 14500)], cobros: [{ fecha: dia(-6), monto: 17690, medio: 'Transferencia' }] },
    f4: { numero: 'F-0339', tipo: 'venta', clienteId: 'c9', fecha: dia(-6), vence: dia(9), moneda: 'USD', iva: true, descuento: 0, cfe: 'A-10422', lineas: [L('Cableado de 16 puestos Cat 6', 16, 85), L('Rack 9U con patchera', 1, 420)], cobros: [] },
    f5: { numero: 'F-0338', tipo: 'venta', clienteId: 'c8', fecha: dia(-3), vence: dia(12), moneda: 'UYU', iva: true, descuento: 0, cfe: 'A-10418', lineas: [L('Fuente 12 V 10 A', 1, 2300), L('Visita técnica', 1, 2900, 'global')], cobros: [{ fecha: dia(-3), monto: 6344, medio: 'Débito / crédito' }] },
  };
  const ent = {
    e1: { canal: 'whatsapp', tipo: 'falla', tema: 'soporte', estado: 'ticket', ticketId: 't1', clienteId: 'c2', titulo: 'Cámara del portón sin imagen', texto: 'Hola, la cámara del portón se ve negra desde anoche. ¿Pueden venir hoy?', de: '098 223 517', creado: T0 - 3 * H, actualizado: T0 - 3 * H },
    e2: { canal: 'whatsapp', tipo: 'presupuesto', tema: 'comercial', estado: 'nuevo', clienteId: 'c7', titulo: 'Presupuesto para alarma', texto: 'Buenas, queríamos presupuesto para una alarma en el local de Garibaldi.', de: '098 774 902', creado: T0 - 50 * 60e3, actualizado: T0 - 50 * 60e3 },
    e3: { canal: 'mail', tipo: 'consulta', tema: 'soporte', estado: 'nuevo', clienteId: 'c8', titulo: 'Grabador pide contraseña nueva', texto: 'El grabador nos pide una contraseña nueva al entrar.', de: 'laura@estudiovarela.uy', creado: T0 - 30 * H, actualizado: T0 - 30 * H },
    e4: { canal: 'web', tipo: 'presupuesto', tema: 'comercial', estado: 'nuevo', titulo: 'Cableado para 12 puestos', contacto: { nombre: 'Natalia Cabrera', telefono: '098 431 207' }, texto: 'Oficina nueva de 12 puestos.', creado: T0 - 25 * 60e3, actualizado: T0 - 25 * 60e3 },
  };
  const act = {
    a1: { tipo: 'llamada', fecha: HOY + 'T10:30', titulo: 'Responder la consulta · Natalia Cabrera', oportunidadId: 'o7', responsable: U.vale, hecha: false, creado: T0 - 25 * 60e3 },
    a2: { tipo: 'llamada', fecha: HOY + 'T09:00', titulo: 'Seguimiento del presupuesto P-0187 · Panadería La Espiga', oportunidadId: 'o6', clienteId: 'c7', responsable: U.vale, hecha: false, auto: 'pres', creado: T0 - 2 * H },
    a3: { tipo: 'mensaje', fecha: HOY + 'T09:00', titulo: 'Recordarle a Ana la visita de mañana', trabajoId: 'j5', clienteId: 'c6', responsable: U.lucia, hecha: false, auto: 'record', creado: T0 - H },
    a4: { tipo: 'reunion', fecha: dia(1) + 'T15:00', titulo: 'Relevamiento en el hotel', oportunidadId: 'o3', clienteId: 'c9', responsable: U.lucia, hecha: false, creado: T0 - 3 * DIA },
  };
  const tecs = {
    [U.martin]: { vehiculo: 'Furgón blanco', matricula: 'AUR 1024', color: 'blanco' },
    [U.bruno]: { vehiculo: 'Utilitario gris', matricula: 'AUR 2048', color: 'gris' },
    [U.diego]: { vehiculo: 'Camioneta', matricula: 'AUR 4096', color: 'blanco' },
  };
  const dep = { d1: { nombre: 'Depósito central', tipo: 'deposito', creado: T0 - 300 * DIA }, v1: { nombre: 'Furgón de Martín', tipo: 'vehiculo', tecnicoId: U.martin, creado: T0 - 200 * DIA }, v2: { nombre: 'Utilitario de Bruno', tipo: 'vehiculo', tecnicoId: U.bruno, creado: T0 - 200 * DIA } };
  const prod = {
    p1: { nombre: 'Cámara IP 4 MP domo', precio: 6900, costo: 3900, moneda: 'UYU', stock: true, stockMin: 4, unidad: 'unidad' },
    p2: { nombre: 'Cable UTP Cat 6', precio: 38, costo: 19, moneda: 'UYU', stock: true, stockMin: 300, unidad: 'metro' },
    p3: { nombre: 'Grabador NVR 8 canales', precio: 11800, costo: 7200, moneda: 'UYU', stock: true, stockMin: 1, unidad: 'unidad' },
    p4: { nombre: 'Conector RJ45 Cat 6', precio: 25, costo: 9, moneda: 'UYU', stock: true, stockMin: 100, unidad: 'unidad' },
  };
  const mov = {
    m1: { tipo: 'entrada', fecha: dia(-10), prodId: 'p1', cant: 14, desde: '', hacia: 'd1', creado: T0 - 10 * DIA }, m2: { tipo: 'entrada', fecha: dia(-10), prodId: 'p2', cant: 900, desde: '', hacia: 'd1', creado: T0 - 10 * DIA },
    m3: { tipo: 'entrada', fecha: dia(-10), prodId: 'p3', cant: 3, desde: '', hacia: 'd1', creado: T0 - 10 * DIA }, m4: { tipo: 'entrada', fecha: dia(-10), prodId: 'p4', cant: 500, desde: '', hacia: 'd1', creado: T0 - 10 * DIA },
    m5: { tipo: 'transf', fecha: HOY, prodId: 'p1', cant: 6, desde: 'd1', hacia: 'v1', creado: T0 - H }, m6: { tipo: 'transf', fecha: HOY, prodId: 'p2', cant: 150, desde: 'd1', hacia: 'v1', creado: T0 - H },
  };
  return { clientes: cl, tickets: tk, trabajos: tr, oportunidades: op, presupuestos: pr, facturas: fa, entradas: ent, actividades: act, tecnicos: tecs, depositos: dep, productos: prod, movimientos: mov };
}
const cfg = () => ({ nombre: 'Instalaciones Aurora', ciudad: 'Montevideo', moneda: 'UYU', telefono: '2600 1024', rut: '219999990011', setupDone: true, rubros: ['CCTV', 'Control de acceso', 'Cableado estructurado', 'Fibra óptica', 'Redes y WiFi'], publico: { presupuesto: { on: true, vendedores: [U.vale] }, falla: { on: true }, reservas: { on: true, servicios: [{ n: 'Visita técnica', h: 1 }, { n: 'Relevamiento para presupuesto', h: 2 }], dias: [1, 2, 3, 4, 5], desde: '09:00', hasta: '17:00', cupo: 2, antic: 24, adelante: 14, aviso: U.paula }, resenas: { google: 'https://g.page/r/demo/review', umbral: 3 } },
  autos: { pres: { on: true, dias: 3 }, quieta: { on: true, dias: 7 }, calif: { on: true }, record: { on: true } } });
function slots() { const o = []; for (let i = 1, k = 0; k < 7; i++) { const d = new Date(Date.parse(HOY + 'T12:00:00-03:00') + i * DIA), w = d.getUTCDay(); if (w === 0 || w === 6) continue; k++;
  const hs = ['09:00', '10:00', '11:00', '12:00', '14:00', '15:00', '16:00'].filter((h, j) => (j + k) % 3 !== 0); o.push({ fecha: d.toISOString().slice(0, 10), horas: hs }); } return o; }
function base(me = U.lucia, role) {
  const m = members.find(x => x.user_id === me);
  return { org: ORG, orgNombre: 'Instalaciones Aurora', me, role: role || m.role, members, docs: docs(), cfg: cfg(),
    pub: { codigo: 'aurora24', info: { nombre: 'Instalaciones Aurora', telefono: '2600 1024', presupuesto: true, falla: true, reservas: { servicios: [{ n: 'Visita técnica', h: 1 }, { n: 'Relevamiento para presupuesto', h: 2 }] } }, slots: slots(),
      survey: { empresa: 'Instalaciones Aurora', cliente: 'Sofía Lemos', trabajo: 'Instalación 6 cámaras y grabador', fecha: HOY, telefono: '2600 1024' } } };
}
module.exports = { base, U, HOY, T0, ORG, dia, members };
