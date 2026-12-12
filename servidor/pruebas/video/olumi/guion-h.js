// Video horizontal de Olumi (1920×1080, 2 min). Una escena por corrida: node guion-h.js <escena>
// Cada escena dura un número entero de compases (120 BPM: 1 compás = 2 s = 60 cuadros) para que los cortes caigan con la música.
const R = require('./rodaje.js'), HI = require('./historia.js'), path = require('path');
const { S, E, ev, pasar, hasta, clic, ir, teclear, fuera, enApp, desplazar, red } = R;
const C = n => n * 60;   // compases → cuadros
// la ventana de escritorio: la app a 1280×760, achicada para que respire y entre el rótulo
const VX = 98, VY = 24, VS = .845;
async function escritorio(vista, etapa, op = {}) {
  await R.abrir(op.nombre, { vista, datos: d => HI.etapa(d, etapa) });
  await R.ventana('ofi', { w: 1280, h: 760, s: op.s || VS, x: op.x == null ? VX : op.x, y: op.y == null ? VY : op.y, o: op.o == null ? 1 : op.o, listo: op.listo || '.vhead' });
  await S.P.waitForTimeout(op.espera || 2500);
  if (vista !== 'oficina') { await enApp('ofi', `go('${vista}')`); await S.P.waitForTimeout(800); }
}
const entra = async (id = 'ofi', y = VY, s = VS, x = VX) => { await E('mover', id, { o: 0, y: y + 36, s: s * .97, x: x + 1280 * s * .015 }, 0); await E('mover', id, { o: 1, y, s, x }, 1100); };
const rot = (n, t, s, x = 44, y = 548, extra = {}) => E('rotulo', Object.assign({ n, t, s, x, y, cl: 'vid' }, extra));
// teléfono a la derecha y texto grande a la izquierda
const TS = .74, TW = 390, TH = 844, TX = 1280 - (TW + 24) * TS - 150, TY = (720 - (TH + 24) * TS) / 2;
async function telefono(nombre, etapa, op = {}) {
  await R.abrir(nombre, { vista: op.vista || 'campo', tema: op.tema, datos: d => { HI.etapa(d, etapa); if (op.datos) op.datos(d); } });
  await R.ventana('tel', { w: TW, h: TH, s: TS, x: op.x == null ? TX : op.x, y: TY, marco: 'tel', q: op.q || '', listo: op.listo || 'body', hora: op.hora || '10:20' });
  await S.P.waitForTimeout(op.espera || 3000);
  if (op.martin) { await enApp('tel', `ME='u-martin';ROLE='tecnico';readonly=false;VIEW='campo';campoDay=0;sr()`); await S.P.waitForTimeout(1500); }
}
const grande = (n, t, s, y = 250, extra = {}) => E('rotulo', Object.assign({ n, t, s, x: 96, y, cl: 'gr', ancho: 560 }, extra));

const ESC = {
  // ---------- apertura: la firma de Olumi ----------
  async apertura() {
    await R.abrir('h-apertura', { vista: 'hoy' }); await S.P.waitForTimeout(800); await R.pausar();
    await pasar(300); ev('marca'); await E('marca', 'intro'); await pasar(2400);
    await E('marcaFuera', 700); await pasar(500);
    await E('rotulo', { t: 'La empresa virtual para<br>tu empresa de <em>instalaciones</em>.', x: 140, y: 290, cl: 'gr', al: 'cen', ancho: 1000, tam: 58 }); ev('rotulo');
    await hasta(C(3) - 12); await E('limpiar'); await hasta(C(3));
    await R.cerrar();
  },
  // ---------- 1. del pedido al cobro: llega el WhatsApp y pasa a ticket ----------
  async bandeja() {
    await escritorio('bandeja', 'b', { nombre: 'h-bandeja', listo: '[data-btid]' }); await R.pausar();
    await entra(); await pasar(300);
    await rot('01 · Del pedido al cobro', 'Llega el pedido del cliente.', 'Mensajes y correos entran a la Bandeja, ordenados.'); ev('rotulo');
    await pasar(900);
    await enApp('ofi', `(()=>{const e=${JSON.stringify(HI.entrada('nuevo'))};e.creado=e.actualizado=Date.now();liveCol('entradas').map.e9=e;emit('entradas')})()`); ev('aviso');
    await pasar(120); await E('foco', 'ofi', '[data-btid="e9"]'); await pasar(900);
    await clic('ofi', '[data-btid="e9"]', { tras: 100 }); await E('foco', 'ofi', null, false);
    // la cámara se acerca a la ficha que se abrió a la derecha
    await E('mover', 'ofi', { s: .96, x: VX - 150, y: VY - 30 }, 1000); await pasar(1050);
    await clic('ofi', '[data-act="ent2tk"]', { tras: 500 }); await pasar(300);
    await clic('ofi', '.sh-h [data-act="save"]', { ev: 'listo', tras: 300 });
    await pasar(900); await fuera(); await hasta(C(4) - 15); await E('limpiar'); await hasta(C(4));
    await R.cerrar();
  },
  // ---------- elegir el técnico ----------
  async asignar() {
    await escritorio('tickets', 'c', { nombre: 'h-asignar', listo: '[data-tkid="t7"]' }); await R.pausar();
    await rot('01 · Del pedido al cobro', 'Elegís quién va.', 'Olumi le busca el primer hueco libre en su agenda.'); ev('rotulo');
    await pasar(300);
    await clic('ofi', '[data-act^="tqmenu:t7"]', { tras: 250 });
    await clic('ofi', '.btmenu button::Martín', { tras: 400 }); await pasar(300);
    await E('foco', 'ofi', '.tqsug'); await pasar(1000); await E('foco', 'ofi', null, false);
    await clic('ofi', '[data-act="save"]::Agendar', { ev: 'tarjeta', tras: 300 });
    await pasar(300); await fuera(); await hasta(C(3) - 15); await E('limpiar'); await hasta(C(3));
    const j = await enApp('ofi', `JSON.stringify(Object.values(D.trabajos).filter(j=>j.ticketId==='t7'))`); console.log('trabajo creado:', j);
    await R.cerrar();
  },
  // ---------- 2. la oficina 3D en vivo ----------
  async oficina() {
    const OS = .92, OX = (1280 - 1280 * OS) / 2, OY = 14;
    await escritorio('oficina', 'd', { nombre: 'h-oficina', listo: '#ofiFrame', espera: 9000, s: OS, x: OX, y: OY });
    const f = S.P.frame({ url: /oficina\.html/ }); await f.click('#b_full').catch(e => console.log('sin pantalla completa', e.message)); await S.P.waitForTimeout(2500);
    // la cámara se acerca a la entrada y al estacionamiento (con la rueda, como cualquiera)
    const p0 = [OX + 1280 * OS * .36, OY + 760 * OS * .6]; await S.P.mouse.move(p0[0], p0[1]);
    for (let i = 0; i < 3; i++) { await S.P.mouse.wheel(0, -120); await S.P.waitForTimeout(300); }
    await S.P.waitForTimeout(5000);
    await R.pausar();
    await rot('02 · Tu oficina, en vivo', 'Ves a tu equipo moverse.', 'Bruno vuelve de una obra y Martín sale para la farmacia.', 1280 - 44 - 470, 548, { ancho: 470 }); ev('rotulo');
    await pasar(300);
    // Bruno termina su trabajo: su camioneta vuelve y estaciona; Martín empieza el suyo y sale
    await enApp('ofi', `(()=>{const j={...D.trabajos.j2,estado:'terminado',terminadoEn:Date.now()};liveCol('trabajos').map.j2=j;emit('trabajos')})()`); ev('vuelve');
    // un acercamiento lento: un toque chiquito de rueda por cuadro (de a saltos grandes se nota el escalón)
    for (let i = 0; i < 40; i++) { await S.P.mouse.wheel(0, -6); await R.cuadro(); }
    await pasar(700);
    await enApp('ofi', `(()=>{const j={...D.trabajos.j13,estado:'en_curso',inicio:Date.now(),llegada:'10:00'};liveCol('trabajos').map.j13=j;emit('trabajos')})()`); ev('sale');
    await pasar(2600);
    await enApp('ofi', `(()=>{const e={canal:'whatsapp',tipo:'presupuesto',tema:'comercial',estado:'nuevo',clienteId:'c6',titulo:'Presupuesto para 4 cámaras',texto:'¿Me pasan precio por 4 cámaras para el consultorio?',de:'092 118 640',creado:Date.now(),actualizado:Date.now()};liveCol('entradas').map.e10=e;emit('entradas')})()`); ev('vuela');
    await hasta(C(5) - 15); await E('limpiar'); await hasta(C(5));
    await R.cerrar();
  },
  // ---------- 3. el técnico en la calle, con el celular ----------
  async tecnico() {
    await telefono('h-tecnico', 'd', { martin: true, listo: '.vhead' }); await R.pausar();
    await E('mover', 'tel', { y: TY + 120, o: 0 }, 0); await E('mover', 'tel', { y: TY, o: 1 }, 1100);
    await grande('03 · En la calle', 'Su día, en el celular.', 'La agenda, la ruta y cada trabajo con todo lo que necesita.'); ev('rotulo');
    await pasar(900);
    await E('aviso', 'tel', { id: 'av1', t: 'Nuevo trabajo · hoy 10:00', s: 'Farmacia del Parque · Se cortó la alarma del depósito' }); ev('aviso');
    await pasar(1800); await E('avisoFuera', 'av1');
    await desplazar('tel', null, 420, 800); await pasar(150);
    await clic('tel', '.job::Alarma', { dedo: true, tras: 500 });
    await E('limpiar'); await pasar(300);
    await grande('03 · En la calle', 'Fotos del trabajo.', 'Quedan en el reporte, en el cliente y en el ticket.'); ev('rotulo');
    await desplazar('tel', '.sh-b', 470, 900); await pasar(200);
    const tel = S.P.frame({ name: 'tel' });
    for (const n of [1, 2]) { await clic('tel', '.fotos2 label.pri', { dedo: true, ev: 'foto', tras: 100 });
      await R.subir(tel, '.fotos2 input[capture]', path.join(__dirname, 'fotos', 'obra-' + n + '.jpg')); await red(400); await pasar(700); }
    await pasar(600); await E('limpiar'); await pasar(200);
    await grande('03 · En la calle', 'La firma del cliente, ahí mismo.', 'Y el reporte le llega a la oficina al instante.'); ev('rotulo');
    await desplazar('tel', '.sh-b', 3000, 1100); await pasar(200);
    await clic('tel', '[data-act="firmar"]', { dedo: true, tras: 500 });
    // la firma: con el dedo, sobre el lienzo de la app
    await R.firmar('tel', 48); await pasar(400);
    await clic('tel', '[data-act="sigsave"]', { dedo: true, ev: 'listo', red: 600, tras: 300 });
    await pasar(1200); await fuera(true); await hasta(C(9) - 15); await E('limpiar'); await hasta(C(9));
    await R.cerrar();
  },
  // ---------- 4. presupuesto ----------
  async presupuesto() {
    await escritorio('presupuestos', 'f', { nombre: 'h-presupuesto', listo: '[data-open="pres:q4"]' });
    await enApp('ofi', `openSheet('pres','q4')`); await S.P.waitForTimeout(1200);
    await R.pausar();
    await rot('04 · Presupuesto y cobro', 'El presupuesto, en un minuto.', 'Con tu catálogo de precios. Sale en PDF, listo para mandar.'); ev('rotulo');
    await pasar(300);
    await clic('ofi', 'select[data-q="estado"], #q_estado', { tras: 100 });
    await S.P.frame({ name: 'ofi' }).selectOption('select[data-q="estado"], #q_estado', 'aceptado').catch(e => console.log('estado', e.message.slice(0, 80))); ev('clic'); await pasar(500);
    const dy = await S.P.evaluate(() => { const d = E.doc('ofi'), b = d.querySelector('.sh-b'), t = [...d.querySelectorAll('.sh-b *')].find(e => /^Total$/.test(e.textContent.trim())); return t ? t.getBoundingClientRect().top - b.getBoundingClientRect().top - 420 : 420; });
    await desplazar('ofi', '.sh-b', dy, 1000); await pasar(200);
    // la cámara se acerca a las líneas y al total
    await E('mover', 'ofi', { s: 1.08, x: VX - 400, y: VY - 150 }, 1100); await pasar(1500);
    await E('mover', 'ofi', { s: VS, x: VX, y: VY }, 900); await pasar(950);
    await clic('ofi', '.sh-h [data-act="save"]', { ev: 'listo', tras: 300 });
    await pasar(800); await fuera(); await hasta(C(4) - 15); await E('limpiar'); await hasta(C(4));
    await R.cerrar();
  },
  // ---------- cobro ----------
  async cobro() {
    await escritorio('facturacion', 'g', { nombre: 'h-cobro', listo: '.kpis' });
    await enApp('ofi', `openSheet('fact','f6')`); await S.P.waitForTimeout(1200);
    await S.P.evaluate(() => { const d = E.doc('ofi'), b = d.querySelector('.sh-b'), f = d.querySelector('#co_monto'); b.scrollTop = f.getBoundingClientRect().top - b.getBoundingClientRect().top + b.scrollTop - 330; });
    await R.pausar();
    await rot('04 · Presupuesto y cobro', 'Trabajo hecho, cobro registrado.', 'Facturación sabe qué falta cobrar y le avisa al cliente.'); ev('rotulo');
    await pasar(400);
    await clic('ofi', '#co_monto', { tras: 100 }); await S.P.keyboard.press('Control+A'); await teclear(String(HI.TOTAL)); await pasar(200);
    await clic('ofi', '[data-act="addcobro"]', { red: 400, tras: 300 });
    await clic('ofi', '.sh-h [data-act="save"]', { tras: 400 });
    await E('foco', 'ofi', '[data-open="fact:f6"]'); ev('cobro');
    await pasar(1200); await E('foco', 'ofi', null, false); await fuera(); await hasta(C(4) - 15); await E('limpiar'); await hasta(C(4));
    await R.cerrar();
  },
  // ---------- 5. lo nuevo de la 1.57: la página para clientes ----------
  async pagina() {
    await R.abrir('h-pagina', { vista: 'calendario', datos: d => { HI.etapa(d, 'g'); delete d.docs.trabajos.j12; } });
    await R.ventana('ofi', { w: 1280, h: 760, s: VS, x: VX, y: VY, o: 0, listo: '.vhead' }); await S.P.waitForTimeout(2500);
    await R.ventana('tel', { w: TW, h: TH, s: TS, x: TX, y: TY, marco: 'tel', q: '?pedir=aurora24', listo: '.pq-b', hora: '19:42' }); await S.P.waitForTimeout(1500);
    await enApp('tel', `themePref='light';applyTheme()`); await E('barra', 'tel', await R.fondo('tel'), '#111215'); await S.P.waitForTimeout(500);
    await enApp('ofi', `go('calendario')`); await S.P.waitForTimeout(800);
    await R.pausar();
    await E('mover', 'tel', { y: TY + 120, o: 0 }, 0); await E('mover', 'tel', { y: TY, o: 1 }, 1100);
    await grande('05 · Nuevo en la 1.57', 'Tu página para clientes.', 'Piden un presupuesto o reservan una visita en un horario libre. Sin crear cuenta.'); ev('rotulo');
    await pasar(700);
    const T = o => Object.assign({ dedo: true, ms: 450, antes: 80 }, o);
    await clic('tel', '.pq-b[data-pq="reserva"]', T({ tras: 300 }));
    await clic('tel', '.pq-dia[data-pday]:nth-child(2)', T({ tras: 150 }));
    await clic('tel', '.pq-hora[data-phora]:nth-child(3)', T({ tras: 200 }));
    await desplazar('tel', null, 330, 500);
    await clic('tel', '#pb_nom', T({ tras: 60 })); await teclear('Gabriel Torres', { cada: 1 });
    await clic('tel', '#pb_tel', T({ tras: 60 })); await teclear('099 870 116', { cada: 1 });
    await desplazar('tel', null, 600, 400);
    await clic('tel', 'form[data-form="pedbook"] button[type="submit"]', T({ ev: 'listo', red: 500, tras: 800 }));
    await fuera(true);
    // en la oficina: la reserva entra al Calendario como «reserva pendiente»
    const pr = JSON.parse(await enApp('tel', `JSON.stringify(PRES||{})`) || '{}');
    await enApp('ofi', `(()=>{const j={titulo:'Visita técnica',clienteId:'',contactoWeb:{nombre:'Gabriel Torres',telefono:'099 870 116',direccion:'Av. Rivera 2950',departamento:'Montevideo'},estado:'programado',fecha:${JSON.stringify(pr.fecha || '')}||today(),hora:${JSON.stringify(pr.hora || '12:00')},duracion:1,tecnicos:[],reserva:{estado:'pendiente',servicio:'Visita técnica',creada:Date.now()},creado:Date.now()};liveCol('trabajos').map.r1=j;emit('trabajos')})()`);
    await E('limpiar'); await E('mover', 'tel', { x: TX + 160, o: 0, s: TS * .96 }, 600); ev('paso'); await pasar(300);
    await E('mover', 'ofi', { o: 1 }, 700); await pasar(300);
    await rot('05 · Nuevo en la 1.57', 'Y entra sola a tu agenda.', 'Alguien la confirma, se asigna el técnico y se le avisa al cliente.'); ev('rotulo');
    await E('foco', 'ofi', '[data-ce="j:r1"]'); await pasar(500);
    await clic('ofi', '[data-ce="j:r1"]', { tras: 300 }); await E('foco', 'ofi', null, false);
    await clic('ofi', 'button::Abrir', { tras: 500 });
    await clic('ofi', '[data-rsv^="ok:"]', { ev: 'tarjeta', red: 400, tras: 400 });
    await pasar(500); await fuera(); await hasta(C(7) - 15); await E('limpiar'); await hasta(C(7));
    await R.cerrar();
  },
  // ---------- calificaciones ----------
  async calif() {
    await R.abrir('h-calif', { vista: 'calif', datos: d => { HI.etapa(d, 'g'); d.pub.survey = { empresa: 'Instalaciones Aurora', cliente: 'Jorge Viera', trabajo: 'Alarma y cámara del depósito', fecha: d.docs.trabajos.j13.fecha, telefono: '2600 1024' }; } });
    await R.ventana('ofi', { w: 1280, h: 760, s: VS, x: VX, y: VY, o: 0, listo: '.vhead' }); await S.P.waitForTimeout(2500);
    await R.ventana('tel', { w: TW, h: TH, s: TS, x: TX, y: TY, marco: 'tel', q: '?calificar=cal-farmacia', listo: '[data-cstar]', hora: '12:31' }); await S.P.waitForTimeout(1500);
    await enApp('tel', `themePref='light';applyTheme()`); await E('barra', 'tel', await R.fondo('tel'), '#111215'); await S.P.waitForTimeout(500);
    await enApp('ofi', `go('calif')`); await S.P.waitForTimeout(800);
    await R.pausar();
    await E('mover', 'tel', { y: TY + 120, o: 0 }, 0); await E('mover', 'tel', { y: TY, o: 1 }, 1100);
    await grande('05 · Nuevo en la 1.57', 'Calificaciones.', 'Al terminar, el cliente califica el trabajo de 1 a 5 estrellas.'); ev('rotulo');
    await pasar(900);
    await clic('tel', '[data-cstar="5"]', { dedo: true, ms: 500, ev: 'estrella', tras: 300 });
    await clic('tel', '#cf_txt', { dedo: true, ms: 450, tras: 80 }); await teclear('Vinieron en el día. ¡Gracias!', { cada: 1 });
    await clic('tel', 'form[data-form="calif"] button[type="submit"]', { dedo: true, ms: 450, ev: 'listo', red: 500, tras: 300 });
    await E('limpiar'); await pasar(200);
    await grande('05 · Nuevo en la 1.57', 'Cinco estrellas: lo invitás a tu reseña.', 'Con nota baja, se abre un reclamo para vos.'); ev('rotulo');
    await E('foco', 'tel', '#authBody a.btn.pri'); await pasar(1700); await E('foco', 'tel', null, false); await fuera(true);
    await enApp('ofi', `(()=>{const j={...D.trabajos.j13,encuesta:{t:'cal-farmacia',pedida:Date.now()-3600e3,n:5,at:Date.now(),txt:'Vinieron en el día. ¡Gracias!'}};liveCol('trabajos').map.j13=j;emit('trabajos')})()`);
    await E('limpiar'); await E('mover', 'tel', { x: TX + 160, o: 0, s: TS * .96 }, 600); ev('paso'); await pasar(300);
    await E('mover', 'ofi', { o: 1 }, 700); await pasar(300);
    await rot('05 · Nuevo en la 1.57', 'Todo lo que dicen de tu trabajo.', 'El promedio, las de 5 estrellas y las que hay que resolver.'); ev('rotulo');
    await pasar(900);
    await clic('ofi', '[data-calf="bajas"]', { tras: 900 });
    await pasar(500); await fuera(); await hasta(C(7) - 15); await E('limpiar'); await hasta(C(7));
    await R.cerrar();
  },
  // ---------- automatizaciones ----------
  async autos() {
    await escritorio('ajustes', 'g', { nombre: 'h-autos', listo: '.panel.auto', datos: true });
    const y = await S.P.evaluate(() => { const d = E.doc('ofi'), p = d.querySelector('.panel.auto'); return p.getBoundingClientRect().top + d.scrollingElement.scrollTop - 190; });
    await R.pausar();
    await rot('05 · Nuevo en la 1.57', 'Automatizaciones.', '«Cuando pasa esto, entonces…»: los seguimientos se crean solos.'); ev('rotulo');
    await desplazar('ofi', null, y, 1500); await pasar(400);
    await clic('ofi', '[data-autok="cobro"]', { tras: 600 });
    await clic('ofi', '[data-pub="aguardar"]', { ev: 'listo', red: 400, tras: 500 });
    await E('limpiar'); await pasar(200);
    await rot('05 · Nuevo en la 1.57', 'Nada le llega al cliente sin tu «Mandar».', 'Cada seguimiento queda en la agenda de quien corresponde.'); ev('rotulo');
    await clic('ofi', '[data-view="agenda"]', { tras: 900 }).catch(async () => { await enApp('ofi', `go('agenda')`); await pasar(600); });
    await pasar(1500); await fuera(); await hasta(C(6) - 15); await E('limpiar'); await hasta(C(6));
    await R.cerrar();
  },
  // ---------- todo en un solo lugar ----------
  async montaje() {
    await escritorio('hoy', 'h', { nombre: 'h-montaje', listo: '.vhead' }); await R.pausar();
    await rot('', 'Todo tu negocio, en un solo lugar.', 'Bandeja, tickets, agenda, CRM, presupuestos, facturación y tu oficina en vivo.'); ev('rotulo');
    await E('mover', 'ofi', { s: VS * 1.02 }, 2000); await pasar(1500);
    await clic('ofi', '[data-view="calendario"]', { tras: 1200 }); await E('mover', 'ofi', { s: VS }, 1500);
    await clic('ofi', '[data-view="pipeline"]', { tras: 900 });
    await fuera(); await hasta(C(3) - 15); await E('limpiar'); await E('velo', 1, 450); await hasta(C(3));
    await R.cerrar();
  },
  // ---------- cierre ----------
  async cierre() {
    await R.abrir('h-cierre', { vista: 'hoy' }); await S.P.waitForTimeout(800); await R.pausar();
    await pasar(200); ev('cierre'); await E('marca', 'cierre');
    await pasar(2250); ev('sting');
    await hasta(C(5) - 20); await E('velo', 1, 600); await hasta(C(5));
    await R.cerrar();
  },
};
const cual = process.argv[2];
if (!ESC[cual]) { console.log('escenas:', Object.keys(ESC).join(', ')); process.exit(1); }
ESC[cual]().catch(e => { console.error(e); process.exit(1); });
