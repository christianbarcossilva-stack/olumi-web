// Video vertical de Olumi (1080×1920, 30 s) para Reels, TikTok y estados de WhatsApp. Una escena por corrida: node guion-v.js <escena>
// Ritmo de 120 BPM: cada escena dura un número entero de pulsos (1 pulso = 0,5 s = 15 cuadros) y el corte cae en el pulso.
const R = require('./rodaje.js'), HI = require('./historia.js'), path = require('path');
const { S, E, ev, pasar, hasta, clic, ir, teclear, fuera, enApp, desplazar, red } = R;
const B = n => n * 15;   // pulsos → cuadros
// la app en formato celular (390 px de ancho), grande, debajo del título
const AW = 390, AH = 650, AS = 1.12, AX = (540 - AW * AS) / 2, AY = 960 - AH * AS - 24;
const TS = .9, TW = 390, TH = 790, TX = (540 - (TW + 24) * TS) / 2, TY = 960 - (TH + 24) * TS - 18;
async function app(nombre, vista, etapa, op = {}) {
  await R.abrir(nombre, { f: 'v', vista, tema: op.tema, datos: d => { HI.etapa(d, etapa); if (op.datos) op.datos(d); } });
  if (op.tel) await R.ventana('a', { w: TW, h: TH, s: TS, x: TX, y: TY, marco: 'tel', q: op.q || '', listo: op.listo || 'body', hora: op.hora || '10:20' });
  else await R.ventana('a', { w: AW, h: AH, s: AS, x: AX, y: AY, radio: 30, q: op.q || '', listo: op.listo || '.vhead' });
  await S.P.waitForTimeout(op.espera || 3000);
  if (!op.tel && vista !== 'oficina') { await enApp('a', `go('${vista}')`); await S.P.waitForTimeout(800); }
}
const titulo = (t, n, extra = {}) => E('rotulo', Object.assign({ n, t, x: 30, y: 44, cl: 'gr', ancho: 480, al: 'cen', tam: 46 }, extra));
const entra = async () => { const v = await S.P.evaluate(() => { const o = E.VEN.a; return [o.x, o.y, o.s]; }); await E('mover', 'a', { o: 0, y: v[1] + 60, s: v[2] * .97 }, 0); await E('mover', 'a', { o: 1, y: v[1], s: v[2] }, 700); };
const RAP = { ms: 380, antes: 60, tras: 150, dedo: true };
const t = (o) => Object.assign({}, RAP, o || {});

const ESC = {
  async apertura() {
    await R.abrir('v-apertura', { f: 'v', vista: 'hoy' }); await S.P.waitForTimeout(800); await R.pausar();
    ev('marca'); await E('marca', 'intro'); await pasar(1750); await E('marcaFuera', 220); await hasta(B(4));
    await R.cerrar();
  },
  async bandeja() {
    await app('v-bandeja', 'bandeja', 'b', { listo: '[data-btid]' }); await R.pausar();
    await entra(); await titulo('Te llega un <em>pedido</em>.', 'Del pedido al cobro'); ev('rotulo');
    await pasar(250);
    await enApp('a', `(()=>{const e=${JSON.stringify(HI.entrada('nuevo'))};e.creado=e.actualizado=Date.now();liveCol('entradas').map.e9=e;emit('entradas')})()`); ev('aviso');
    await pasar(100); await E('foco', 'a', '[data-btid="e9"]'); await pasar(450);
    await clic('a', '[data-btid="e9"]', t({ tras: 250 })); await E('foco', 'a', null, false);
    await clic('a', '[data-act="ent2tk"]', t({ tras: 200 }));
    await fuera(true); await hasta(B(7) - 8); await E('limpiar'); await hasta(B(7));
    await R.cerrar();
  },
  async asignar() {
    await app('v-asignar', 'tickets', 'c', { listo: '[data-act^="tqmenu:t7"]' }); await R.pausar();
    await titulo('Lo asignás en un toque.', 'Del pedido al cobro'); ev('rotulo');
    await pasar(150);
    await clic('a', '[data-act^="tqmenu:t7"]', t({ tras: 120 }));
    await clic('a', '.btmenu button::Martín', t({ tras: 350 }));
    await clic('a', '[data-act="save"]::Agendar', t({ ev: 'tarjeta', tras: 200 }));
    await fuera(true); await hasta(B(6) - 8); await E('limpiar'); await hasta(B(6));
    await R.cerrar();
  },
  async oficina() {
    await app('v-oficina', 'oficina', 'd', { listo: '#ofiFrame', espera: 9000 });
    const f = S.P.frame({ url: /oficina\.html/ }); await f.click('#b_full').catch(e => console.log('sin pantalla completa', e.message)); await S.P.waitForTimeout(2500);
    const p0 = [AX + AW * AS * .32, AY + AH * AS * .74]; await S.P.mouse.move(p0[0], p0[1]);
    for (let i = 0; i < 6; i++) { await S.P.mouse.wheel(0, -120); await S.P.waitForTimeout(300); }
    await S.P.waitForTimeout(4000);
    await R.pausar();
    await titulo('Tu oficina, <em>en vivo</em>.', 'Ves a tu equipo moverse'); ev('rotulo');
    // Bruno termina su trabajo: la camioneta vuelve y estaciona, y él entra a la oficina
    await enApp('a', `(()=>{const j={...D.trabajos.j2,estado:'terminado',terminadoEn:Date.now()};liveCol('trabajos').map.j2=j;emit('trabajos')})()`); ev('vuelve');
    for (let i = 0; i < 5; i++) { await S.P.mouse.wheel(0, -30); await pasar(120); }
    await pasar(900);
    await enApp('a', `(()=>{const e={canal:'whatsapp',tipo:'presupuesto',tema:'comercial',estado:'nuevo',clienteId:'c6',titulo:'Presupuesto para 4 cámaras',texto:'¿Me pasan precio?',de:'092 118 640',creado:Date.now(),actualizado:Date.now()};liveCol('entradas').map.e10=e;emit('entradas')})()`); ev('vuela');
    await hasta(B(8) - 8); await E('limpiar'); await hasta(B(8));
    await R.cerrar();
  },
  async tecnico() {
    await app('v-tecnico', 'campo', 'd', { tel: true, listo: '.vhead' });
    await enApp('a', `ME='u-martin';ROLE='tecnico';readonly=false;VIEW='campo';sr();setTimeout(()=>openSheet('rep','j13'),300)`); await S.P.waitForTimeout(1800);
    await S.P.evaluate(() => { const d = E.doc('a'), b = d.querySelector('.sh-b'), f = d.querySelector('.fotos2'); if (b && f) b.scrollTop = f.getBoundingClientRect().top - b.getBoundingClientRect().top + b.scrollTop - 240; });
    await R.pausar();
    await titulo('En la calle: <em>fotos</em> y firma.', 'El técnico, con el celular'); ev('rotulo');
    const tel = S.P.frame({ name: 'a' });
    await clic('a', '.fotos2 label.pri', t({ ev: 'foto', tras: 50 }));
    await R.subir(tel, '.fotos2 input[capture]', path.join(__dirname, 'fotos', 'obra-1.jpg')); await red(400); await pasar(450);
    await desplazar('a', '.sh-b', 3000, 350);
    await clic('a', '[data-act="firmar"]', t({ tras: 200 }));
    await R.firmar('a', 27);
    await clic('a', '[data-act="sigsave"]', t({ ev: 'listo', red: 600, tras: 100 }));
    await fuera(true); await hasta(B(9) - 6); await E('limpiar'); await hasta(B(9));
    await R.cerrar();
  },
  async cobro() {
    await app('v-cobro', 'facturacion', 'g', { listo: '.kpis' });
    await enApp('a', `openSheet('fact','f6')`); await S.P.waitForTimeout(1200);
    await S.P.evaluate(() => { const d = E.doc('a'), b = d.querySelector('.sh-b'), f = d.querySelector('#co_monto'); if (b && f) b.scrollTop = f.getBoundingClientRect().top - b.getBoundingClientRect().top + b.scrollTop - 330; });
    await S.P.frame({ name: 'a' }).fill('#co_monto', String(HI.TOTAL)); await S.P.waitForTimeout(300);
    await R.pausar();
    await titulo('Y cobrás.', 'Del pedido al cobro'); ev('rotulo');
    await pasar(200);
    await clic('a', '[data-act="addcobro"]', t({ ev: 'cobro', red: 400, tras: 300 }));
    await E('limpiar'); await titulo('<em>Cobrado.</em>', 'Del pedido al cobro');
    await fuera(true); await hasta(B(5) - 6); await E('limpiar'); await hasta(B(5));
    await R.cerrar();
  },
  async reserva() {
    await app('v-reserva', 'tickets', 'f', { tel: true, q: '?pedir=aurora24&que=reserva', listo: '.pq-dia', hora: '19:42' });
    await enApp('a', `themePref='light';applyTheme()`); await E('barra', 'a', await R.fondo('a'), '#111215');
    const tel = S.P.frame({ name: 'a' }); await tel.fill('#pb_nom', 'Gabriel Torres'); await tel.fill('#pb_tel', '099 870 116'); await S.P.waitForTimeout(300);
    await R.pausar();
    await titulo('Nuevo: <em>te reservan</em> solos.', 'Tu página para clientes'); ev('rotulo');
    await clic('a', '.pq-dia[data-pday]:nth-child(2)', t({ tras: 80 }));
    await clic('a', '.pq-hora[data-phora]:nth-child(3)', t({ tras: 80 }));
    await desplazar('a', null, 700, 300);
    await clic('a', 'form[data-form="pedbook"] button[type="submit"]', t({ ev: 'listo', red: 500, tras: 100 }));
    await fuera(true); await hasta(B(6) - 6); await E('limpiar'); await hasta(B(6));
    await R.cerrar();
  },
  async estrellas() {
    await app('v-estrellas', 'tickets', 'f', { tel: true, q: '?calificar=cal-farmacia', listo: '[data-cstar]', hora: '12:31', datos: d => { d.pub.survey = { empresa: 'Instalaciones Aurora', cliente: 'Jorge Viera', trabajo: 'Alarma y cámara del depósito', fecha: d.docs.trabajos.j13.fecha, telefono: '2600 1024' }; } });
    await enApp('a', `themePref='light';applyTheme()`); await E('barra', 'a', await R.fondo('a'), '#111215'); await S.P.waitForTimeout(400);
    await R.pausar();
    await titulo('Te califican con <em>estrellas</em>.', 'Calificaciones'); ev('rotulo');
    await clic('a', '[data-cstar="5"]', t({ ev: 'estrella', tras: 300 }));
    await fuera(true); await hasta(B(4) - 6); await E('limpiar'); await hasta(B(4));
    await R.cerrar();
  },
  async autos() {
    await app('v-autos', 'ajustes', 'g', { listo: '.panel.auto' });
    await S.P.evaluate(() => { const d = E.doc('a'), p = d.querySelector('.panel.auto'); d.scrollingElement.scrollTop = p.getBoundingClientRect().top + d.scrollingElement.scrollTop - 8; });
    await R.pausar();
    await titulo('Y los seguimientos <em>se arman solos</em>.', 'Automatizaciones'); ev('rotulo');
    await clic('a', '[data-autok="cobro"]', t({ tras: 300 }));
    await fuera(true); await hasta(B(4) - 6); await E('limpiar'); await hasta(B(4));
    await R.cerrar();
  },
  async cierre() {
    await R.abrir('v-cierre', { f: 'v', vista: 'hoy' }); await S.P.waitForTimeout(800); await R.pausar();
    ev('cierre'); await E('marca', 'cierre'); await pasar(1700); ev('sting');
    await hasta(B(7));
    await R.cerrar();
  },
};
const cual = process.argv[2];
if (!ESC[cual]) { console.log('escenas:', Object.keys(ESC).join(', ')); process.exit(1); }
ESC[cual]().catch(e => { console.error(e); process.exit(1); });
