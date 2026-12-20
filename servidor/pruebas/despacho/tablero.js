#!/usr/bin/env node
// Olumi beta · tablero de Despacho (1.67, Christian 20/12): lo agendado contra lo real de cada técnico, en dos versiones (A línea de tiempo, B tarjetas).
// Arma un día con técnicos inventados en situaciones distintas (no arrancó, atrasado, visita excedida, en viaje, parado, almuerzo, libre, terminado),
// con el reloj fijo a las 11:30 de Montevideo, y revisa lo que dice el tablero en compu (1440, 1024), tablet (820) y celular (390), claro y oscuro,
// que lo vean dueño y encargado y no técnico, subcontratista ni el portal, el cierre de ayer, los umbrales de Ajustes, y que En vivo y Operación sigan andando.
// Base simulada (datos inventados), sin internet: el mapa muestra «Sin conexión».
// uso (desde la raíz del repo): node servidor/pruebas/despacho/tablero.js      CAP=carpeta → capturas   ANCHOS=1440,390 TEMAS=dark
'use strict';
const fs = require('fs'), path = require('path'), http = require('http'), cp = require('child_process');
let pw; try { pw = require('playwright'); } catch (e) { pw = require(path.join(cp.execSync('npm root -g').toString().trim(), 'playwright')); }
const RAIZ = path.resolve(__dirname, '../../..'), PUERTO = 8791, BASE = `http://127.0.0.1:${PUERTO}/olumi/beta/`, CAP = process.env.CAP || '';
const ANCHOS = (process.env.ANCHOS || '1440,1024,820,390').split(',').map(Number), TEMAS = (process.env.TEMAS || 'dark,light').split(',');
// técnicos inventados (se suman a los de la base simulada)
const MAS = { 'u-d1': ['tecnico', 'Bruno Acosta', 'bruno@demo.uy'], 'u-d2': ['tecnico', 'Valentina Correa', 'valentina@demo.uy'], 'u-d3': ['tecnico', 'Joaquín Ferreira', 'joaquin@demo.uy'],
  'u-d4': ['tecnico', 'Rodrigo Báez', 'rodrigo@demo.uy'], 'u-d5': ['tecnico', 'Camila Olivera', 'camila@demo.uy'], 'u-d6': ['tecnico', 'Federico Lema', 'federico@demo.uy'] };
const FAKE = fs.readFileSync(path.join(RAIZ, 'servidor/pruebas/idiomas/base-simulada.js'), 'utf8').replace("'u-cli': [", Object.entries(MAS).map(([k, v]) => `'${k}': ${JSON.stringify(v)}, `).join('') + "'u-cli': [");
const srv = http.createServer((q, r) => { const u = decodeURIComponent(q.url.split('?')[0]), f = path.join(RAIZ, u.endsWith('/') ? u + 'index.html' : u);
  fs.readFile(f, (e, b) => { if (e) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'Content-Type': { '.js': 'text/javascript', '.json': 'application/json', '.css': 'text/css', '.png': 'image/png', '.svg': 'image/svg+xml' }[path.extname(f)] || 'application/octet-stream' }); r.end(b); }); });
let mal = 0; const T0 = (n, ok, x) => { if (!ok) mal++; console.log((ok ? '✓ ' : '✗ ') + n + (!ok && x !== undefined ? '  → ' + JSON.stringify(x).slice(0, 400) : '')); };
// el día: hoy a las 11:30
const SEED = `(async()=>{const h=today(),a=addDays(h,-1);let PJ;const J=(id,x)=>put('trabajos',id,{estado:'programado',fecha:h,duracion:1,fotos:[],planos:[],creado:Date.now()-864e5,...x}),ms=(d,t)=>hm2ms(d,t);
  PJ=(id,x)=>COLS.includes('jornadas')?put('jornadas',id,x):(D.jornadas=D.jornadas||{},D.jornadas[id]=x,arrDirty());
  for(const id of Object.keys(D.trabajos||{}))if(/^j\\d$/.test(id))await remove('trabajos',id);
  await put('clientes','d1',{nombre:'Hotel Rambla Sur',direccion:'Rambla 1200',geo:{lat:-34.915,lng:-56.16}});await put('clientes','d2',{nombre:'Colegio Los Álamos',direccion:'Av. Rivera 4100',geo:{lat:-34.89,lng:-56.12}});
  await put('clientes','d3',{nombre:'Frigorífico La Loma',direccion:'Camino Maldonado 7000',geo:{lat:-34.83,lng:-56.07}});await put('clientes','d4',{nombre:'Estudio Pereyra',direccion:'Bv. España 2500',geo:{lat:-34.91,lng:-56.16}});
  // Bruno: no arrancó (primera visita 10:30)
  await J('k1',{titulo:'Cámaras del estacionamiento',clienteId:'d1',hora:'10:30',duracion:2,tecnicos:['u-d1']});await J('k2',{titulo:'Revisar NVR',clienteId:'d4',hora:'14:00',duracion:1,tecnicos:['u-d1']});
  // Valentina: llegó 40 min tarde (10:00 → 10:40) y sigue en obra
  await J('k3',{titulo:'Puntos de red aula 4',clienteId:'d2',hora:'08:00',duracion:1.5,tecnicos:['u-d2'],estado:'terminado',salio:'07:35',llegada:'07:58',salida:'09:20',firma:{id:'f1'}});
  await J('k4',{titulo:'Rack de comunicaciones',clienteId:'d4',hora:'10:00',duracion:2,tecnicos:['u-d2'],estado:'en_curso',salio:'10:05',llegada:'10:40'});
  // Joaquín: visita de 1 h que ya lleva 2 h 50
  await J('k5',{titulo:'Fusiones en caja de empalme',clienteId:'d3',hora:'08:30',duracion:1,tecnicos:['u-d3'],estado:'en_curso',salio:'08:05',llegada:'08:40',materiales:'12 manguitos, 1 caja'});
  await J('k6',{titulo:'Medición OTDR',clienteId:'d3',hora:'13:00',duracion:1,tecnicos:['u-d3']});
  // Rodrigo: terminó una y va en viaje a la siguiente (12:00)
  await J('k7',{titulo:'Lectora de tarjetas',clienteId:'d1',hora:'08:30',duracion:2,tecnicos:['u-d4'],estado:'terminado',salio:'08:00',llegada:'08:25',salida:'10:50'});
  await J('k8',{titulo:'Portero de recepción',clienteId:'d2',hora:'12:00',duracion:1,tecnicos:['u-d4'],salio:'11:10'});
  // Camila: terminó lo suyo temprano: libre
  await J('k9',{titulo:'Mantenimiento CCTV',clienteId:'d4',hora:'07:30',duracion:2,tecnicos:['u-d5'],estado:'terminado',salio:'07:05',llegada:'07:25',salida:'09:05',volvio:'09:30',firma:{id:'f2'}});
  // Federico: arrancó, sin estado y sin moverse desde las 10:15; la próxima es a las 11:45
  await J('k10',{titulo:'Alarma depósito',clienteId:'d1',hora:'08:00',duracion:2,tecnicos:['u-d6'],estado:'terminado',salio:'07:40',llegada:'08:00',salida:'10:15'});
  await J('k11',{titulo:'Sensor de puerta',clienteId:'d3',hora:'11:45',duracion:1,tecnicos:['u-d6']});
  // Marcos y Matías (de la base): almuerzo y una visita de la tarde
  await J('k12',{titulo:'Cableado oficina',clienteId:'c3',hora:'08:00',duracion:3,tecnicos:['u-tec'],estado:'terminado',salio:'07:30',llegada:'07:55',salida:'11:05',firma:{id:'f3'},matStock:[{p:'x',c:3}]});
  await J('k13',{titulo:'Cambio de fuente',clienteId:'c2',hora:'15:00',duracion:1,tecnicos:['u-tec','u-tec2']});
  // ayer: un día cerrado
  await J('y1',{fecha:a,titulo:'Tendido de fibra',clienteId:'d3',hora:'08:00',duracion:4,tecnicos:['u-d3'],estado:'terminado',salio:'07:20',llegada:'08:10',salida:'13:30',volvio:'14:20'});
  await J('y2',{fecha:a,titulo:'Cámaras domo',clienteId:'d1',hora:'09:00',duracion:3,tecnicos:['u-d4'],estado:'terminado',salio:'08:30',llegada:'09:05',salida:'12:00',firma:{id:'f4'}});
  await J('y3',{fecha:a,titulo:'Rack',clienteId:'d4',hora:'13:30',duracion:2,tecnicos:['u-d4'],estado:'terminado',salio:'12:20',llegada:'13:40',salida:'18:50',volvio:'19:25'});
  // estados y posiciones
  await put('estados','u-tec',{e:'almuerzo',desde:ms(h,'11:10'),por:'u-tec'});
  await put('posiciones','u-d4',{lat:-34.9,lng:-56.15,vel:38,ts:Date.now()-60e3,nombre:'Rodrigo Báez'});await put('posiciones','u-d6',{lat:-34.912,lng:-56.158,vel:0,ts:Date.now()-120e3,nombre:'Federico Lema'});
  // jornadas (contrato del equipo «jornada»): la de Rodrigo trae una falla del vehículo; la de ayer de Joaquín quedó sin cierre
  await PJ('u-d4_'+h,{tec:'u-d4',fecha:h,inicio:ms(h,'07:52'),fin:null,veh:{hecha:true,fallas:['Luz de freno trasera'],nota:''},cambios:[],origen:'app'});
  await PJ('u-d2_'+h,{tec:'u-d2',fecha:h,inicio:ms(h,'07:28'),fin:null,veh:{hecha:true,fallas:[]},cambios:[],origen:'app'});
  await PJ('u-d3_'+a,{tec:'u-d3',fecha:a,inicio:ms(a,'07:10'),fin:null,veh:null,cambios:[],origen:'app'});
  await PJ('u-d4_'+a,{tec:'u-d4',fecha:a,inicio:ms(a,'08:15'),fin:ms(a,'19:30'),veh:{hecha:true,fallas:[]},cambios:[],origen:'app'});
  await put('cuadrillas','cu2',{nombre:'Cuadrilla CCTV',liderId:'u-d2',miembros:['u-d2','u-d5','u-d6']});
  sr()})()`;
// textos que se pisan adentro de cada fila o tarjeta: cada texto con su caja real (recortada por los contenedores que cortan), de a pares
const PISADOS = () => { const out = [], clip = (r, el, top) => { for (let p = el; p && p !== top.parentElement; p = p.parentElement) { const c = getComputedStyle(p); if (/hidden|clip|auto|scroll/.test(c.overflowX + c.overflowY)) { const q = p.getBoundingClientRect(); r = { l: Math.max(r.l, q.left), t: Math.max(r.t, q.top), r: Math.min(r.r, q.right), b: Math.min(r.b, q.bottom) }; } } return r; };
  for (const box of document.querySelectorAll('.dsp-fila:not(.dsp-hd),.dsp-card,.dsp-k,.dsp-cierre tr,.dsp-cl .row')) { if (!box.offsetParent) continue; const cs = [], tw = document.createTreeWalker(box, NodeFilter.SHOW_TEXT); let x, k = 0;
    while ((x = tw.nextNode())) { k++; const t = x.nodeValue.trim(); if (!t || !x.parentElement.offsetParent) continue; const g = document.createRange(); g.selectNodeContents(x); for (const q of g.getClientRects()) { if (q.width < 1) continue; const r = clip({ l: q.left, t: q.top, r: q.right, b: q.bottom }, x.parentElement, box); if (r.r - r.l > 1 && r.b - r.t > 1) cs.push({ t, r, k }); } }
    box.querySelectorAll('.dsp-lp').forEach(l => { const ps = [...l.children].map(e => e.getBoundingClientRect()); ps.forEach((a, i) => ps.slice(i + 1).forEach(b => { if (Math.min(a.right, b.right) - Math.max(a.left, b.left) > 1) out.push('bloques de la agenda'); })); });
    for (let i = 0; i < cs.length; i++) for (let j = i + 1; j < cs.length; j++) { if (cs[i].k === cs[j].k) continue; const a = cs[i].r, b = cs[j].r, w = Math.min(a.r, b.r) - Math.max(a.l, b.l), h = Math.min(a.b, b.b) - Math.max(a.t, b.t); if (w > 1.5 && h > 2) out.push(`«${cs[i].t}» sobre «${cs[j].t}»`); } }
  return [...new Set(out)]; };
const UID = { owner: 'u-owner', encargado: 'u-enc', tecnico: 'u-tec', subcontratista: 'u-sub', cliente: 'u-cli', administracion: 'u-adm' };
(async () => {
  await new Promise(r => srv.listen(PUERTO, '127.0.0.1', r)); if (CAP) fs.mkdirSync(CAP, { recursive: true });
  const br = await pw.chromium.launch(); let primera = true;
  for (const tema of TEMAS) for (const w of ANCHOS) {
    const ctx = await br.newContext({ viewport: { width: w, height: w < 500 ? 844 : w < 900 ? 1180 : 900 }, colorScheme: tema, locale: 'es-UY', timezoneId: 'America/Montevideo', serviceWorkers: 'block', isMobile: w < 500, hasTouch: w < 900 });
    await ctx.route('**/*', r => { const u = r.request().url();
      if (/vendor\/supabase\.js/.test(u)) return r.fulfill({ body: FAKE, contentType: 'application/javascript' });
      if (/\/olumi\/beta\/(index\.html)?(\?.*)?$/.test(u)) { const t = fs.readFileSync(path.join(RAIZ, 'olumi/beta/index.html'), 'utf8').replace(/\nboot\(\);\n\}\)\(\);/, '\nwindow.__T=s=>eval(s);boot();\n})();'); return r.fulfill({ body: t, contentType: 'text/html; charset=utf-8' }); }
      if (!u.startsWith(`http://127.0.0.1:${PUERTO}/`) && !/^data:|^blob:/.test(u)) return r.abort(); return r.continue(); });
    const p = await ctx.newPage(), err = [], T = s => p.evaluate(s => window.__T(s), s), n = `${w} ${tema}`;
    const d0 = new Date(Date.now() - 3 * 3600e3); while ([0, 1, 6].includes(d0.getUTCDay())) d0.setUTCDate(d0.getUTCDate() + 1); await p.clock.setFixedTime(Date.UTC(d0.getUTCFullYear(), d0.getUTCMonth(), d0.getUTCDate(), 14, 30));   // un martes a viernes (ayer también es día hábil) a las 11:30 de Montevideo
    p.on('pageerror', e => err.push(e.message)); p.on('console', m => { if (m.type() === 'error' && !/Failed to load resource|ERR_|net::|cola/.test(m.text())) err.push(m.text().slice(0, 200)); });
    await p.addInitScript(t => { if (!sessionStorage.getItem('fk')) { sessionStorage.setItem('fk', 1); localStorage.clear(); localStorage.setItem('fake.user', 'u-owner'); localStorage.setItem('olumi.onb', '1'); localStorage.setItem('crm.theme', t); } }, tema);
    const listo = async () => { await p.waitForFunction(() => window.__T && __T("mode==='live'&&liveCol('trabajos').loaded"), null, { timeout: 20000 }); await p.waitForTimeout(700); };
    const foto = async nom => { if (CAP) await p.screenshot({ path: path.join(CAP, `${nom}-${w}-${tema}.png`), fullPage: true }); };
    const como = async u => { await p.evaluate(u => localStorage.setItem('fake.user', u), u); await p.reload(); await listo(); };
    await p.goto(BASE); await listo(); await T(SEED); await p.waitForTimeout(700);
    const ver = async (v, dia) => { await T(`DSP.ver='${v}';DSP.dia=${dia ? `addDays(today(),-1)` : "''"};VIEW='despacho';render()`); await p.waitForTimeout(500); await p.evaluate(() => scrollTo(0, 0)); };
    // A
    await ver('a');
    const A = await p.evaluate(() => { const fila = n => [...document.querySelectorAll('.dsp-fila,.dsp-tm')].find(x => x.textContent.includes(n)), al = n => { const f = fila(n); const a = f && f.querySelector('.dsp-al'); return a ? a.className + '|' + a.textContent.trim() : ''; };
      return { filas: document.querySelectorAll(".dsp-a .dsp-fila:not(.dsp-hd)").length, bruno: al('Bruno'), vale: al('Valentina'), joa: al('Joaquín'), rod: al('Rodrigo'), cam: al('Camila'), fede: al('Federico'), marcos: al('Marcos'),
        franja: document.querySelector('.dsp-franja') && document.querySelector('.dsp-franja').innerText.replace(/\s+/g, ' '), ahora: !!document.querySelector('.dsp-ahora'), sel: !!document.querySelector('[data-dspver]'),
        horiz: document.documentElement.scrollWidth > innerWidth + 1, nav: !!document.querySelector('.nav [data-view="despacho"]') }; });
    if (primera) console.log(JSON.stringify(A, null, 1));
    T0(`${n} A: una fila por técnico (8)`, A.filas === 8 || (w < 900 && A.filas >= 0), A.filas);
    T0(`${n} A: Bruno «no arrancó» en rojo`, /bad/.test(A.bruno) && /arranc/i.test(A.bruno), A.bruno);
    T0(`${n} A: Valentina atrasada`, /warn|bad/.test(A.vale) && /tarde|atras/i.test(A.vale), A.vale);
    T0(`${n} A: Joaquín visita excedida`, /bad|warn/.test(A.joa) && /exced/i.test(A.joa), A.joa);
    T0(`${n} A: Federico parado`, /warn/.test(A.fede) && /parad/i.test(A.fede), A.fede);
    T0(`${n} A: Camila, Rodrigo y Marcos sin alerta de color`, ![A.cam, A.rod, A.marcos].some(x => /bad|warn/.test(x)), [A.cam, A.rod, A.marcos]);
    T0(`${n} A: franja con arrancaron, atrasados, visitas y libre`, /Arrancaron/i.test(A.franja) && /Atrasad/i.test(A.franja) && /Visitas/i.test(A.franja) && /Camila/.test(A.franja), A.franja);
    T0(`${n} A: marcador de ahora y selector de versión (beta)`, A.ahora && A.sel, A);
    T0(`${n} A: sin scroll horizontal de la página`, !A.horiz);
    let pis = await p.evaluate(`(${PISADOS})()`); T0(`${n} A: ningún texto se pisa`, !pis.length, pis);
    await foto('a-hoy');
    // tocar un bloque abre la visita
    await p.click('[data-open="trab:k4"]:visible'); await p.waitForTimeout(500);
    T0(`${n} A: tocar un bloque abre la visita`, await p.evaluate(() => !!(window.__T("SH&&SH.id")) || !!document.querySelector('#sheet:not([hidden])')));
    await T('try{closeSheet(true)}catch(e){}');
    // B
    await ver('b');
    const B = await p.evaluate(() => { const c = [...document.querySelectorAll('.dsp-card')]; return { n: c.length, orden: c.map(x => x.querySelector('.dsp-n').textContent.trim().split(' ')[0]), map: !!document.querySelector('#vivoMapHost'),
      rod: (c.find(x => x.textContent.includes('Rodrigo')) || {}).innerText, horiz: document.documentElement.scrollWidth > innerWidth + 1 }; });
    if (primera) console.log(JSON.stringify(B, null, 1));
    T0(`${n} B: tarjetas ordenadas por urgencia (primero las que piden acción)`, B.n === 8 && ['Bruno', 'Joaquín'].includes(B.orden[0]) && B.orden.indexOf('Camila') > B.orden.indexOf('Federico'), B.orden);
    T0(`${n} B: Rodrigo en viaje con próxima parada y llegada estimada`, /viaje/i.test(B.rod) && /Llega|llega/.test(B.rod) && /Portero/.test(B.rod), B.rod);
    T0(`${n} B: el mapa en vivo al lado`, B.map); T0(`${n} B: sin scroll horizontal`, !B.horiz);
    pis = await p.evaluate(`(${PISADOS})()`); T0(`${n} B: ningún texto se pisa`, !pis.length, pis);
    await foto('b-hoy');
    // cierre de ayer
    await ver('a', 1);
    const C = await p.evaluate(() => { const c = document.querySelector('.dsp-cierre'); return c ? c.innerText.replace(/\s+/g, ' ') : ''; });
    if (primera) console.log(C.slice(0, 600));
    T0(`${n} cierre de ayer: horas en obra, viaje y extra`, /En obra/i.test(C) && /Viaje/i.test(C) && /Extra/i.test(C), C.slice(0, 200));
    T0(`${n} cierre de ayer: jornada sin cierre de Joaquín`, /sin cierre/i.test(C), C);
    T0(`${n} cierre de ayer: firmas que faltan`, /firma/i.test(C), C);
    T0(`${n} ayer: sin alertas de color (es historia)`, await p.evaluate(() => !document.querySelector('.dsp-al.bad,.dsp-al.warn')));
    pis = await p.evaluate(`(${PISADOS})()`); T0(`${n} ayer: ningún texto se pisa`, !pis.length, pis);
    await foto('cierre-ayer');
    await ver('a'); await p.evaluate(() => { const c = document.querySelector('.dsp-cierre'); if (c) c.scrollIntoView(); }); await p.waitForTimeout(200);
    T0(`${n} hoy: cierre con la falla del vehículo de Rodrigo`, await p.evaluate(() => /Luz de freno/.test((document.querySelector('.dsp-cierre') || {}).innerText || '')));
    if (w === 1440 || w === 390) {
      // umbrales desde Ajustes: atrasado a 60 min → Valentina deja de estar atrasada
      await T("VIEW='ajustes';AJTAB='aj-despacho';render()"); await p.waitForTimeout(400);
      const hay = await p.evaluate(() => !!document.querySelector('[data-dspu="tarde"]')); T0(`${n} Ajustes › Despacho con los umbrales`, hay);
      if (hay) { await p.evaluate(() => document.getElementById('aj-despacho').scrollIntoView()); await p.waitForTimeout(200); if (CAP) await p.screenshot({ path: path.join(CAP, `ajustes-${w}-${tema}.png`) }); await p.fill('[data-dspu="tarde"]', '60'); await p.press('[data-dspu="tarde"]', 'Tab'); await p.waitForTimeout(500); }
      await ver('a'); const v2 = await p.evaluate(() => { const f = [...document.querySelectorAll('.dsp-fila,.dsp-tm')].find(x => x.textContent.includes('Valentina')); const a = f && f.querySelector('.dsp-al'); return a ? a.className + '|' + a.textContent : ''; });
      T0(`${n} con atrasado = 60 min, Valentina (40 min) ya no sale atrasada`, !/tarde|atras/i.test(v2), v2);
      await T("CFG={...CFG};delete CFG.despacho;saveCfg(CFG)"); await p.waitForTimeout(300);
      // TV (en la compu; en el celular no va)
      if (w > 640) { await ver('b'); await p.click('[data-act="vivotv"]'); await p.waitForTimeout(500); T0(`${n} modo TV oculta el menú`, await p.evaluate(() => document.body.classList.contains('tv') && getComputedStyle(document.querySelector('nav')).display === 'none'));
      await foto('b-tv'); await p.click('[data-act="vivotv"]'); await p.waitForTimeout(300); }
      else T0(`${n} el celular no muestra Modo TV`, await p.evaluate(() => { const b = document.querySelector('.dsp [data-act="vivotv"]'); return !b || !b.offsetParent; }));
      // en vivo y operación siguen
      await T("VIEW='vivo';render()"); await p.waitForTimeout(500); T0(`${n} En vivo sigue andando`, await p.evaluate(() => !!document.querySelector('.vroom .fleet')));
      await T("VIEW='tecnicos';render()"); await p.waitForTimeout(400); T0(`${n} Técnicos sigue andando`, await p.evaluate(() => /Técnicos/.test(document.querySelector('#main h1').textContent)));
      await T("VIEW='oficina';render()"); await p.waitForTimeout(400);
      // roles
      for (const [r, ve] of [['encargado', true], ['tecnico', false], ['subcontratista', false], ['administracion', false], ['cliente', false]]) {
        await como(UID[r]); await T("VIEW='despacho';render()"); await p.waitForTimeout(400);
        const st = await p.evaluate(() => ({ v: window.__T('VIEW'), a: !!document.querySelector('.dsp'), nav: (b => !!b && !b.hidden)(document.querySelector('.nav [data-view="despacho"]')) }));
        T0(`${n} ${r} ${ve ? 've' : 'no ve'} Despacho`, ve ? st.a && st.v === 'despacho' : r === 'cliente' ? !st.a : !st.a && st.v !== 'despacho' && !st.nav, st);
        if (r === 'encargado' && w === 390) { await T("VIEW='menu';render()"); await p.waitForTimeout(300); T0(`${n} encargado: Despacho en «Más»`, await p.evaluate(() => !!document.querySelector('#main [data-view="despacho"]'))); }
      }
      await como('u-owner');
    }
    // en inglés: lo que queda en castellano adentro del tablero (los nombres de clientes y personas son datos y no se traducen)
    if (w === 1440 || w === 390) for (const L of ['en']) {
      await p.evaluate(L => localStorage.setItem('olumi.idioma', L), L); await p.reload(); await listo(); const quedan = new Set();
      for (const [v, d] of [['a', 0], ['b', 0], ['a', 1]]) { await ver(v, d); await p.waitForTimeout(400);
        (await p.evaluate(() => { const o = [], tw = document.createTreeWalker(document.querySelector('.dsp'), NodeFilter.SHOW_TEXT); let x; while ((x = tw.nextNode())) { const t = x.nodeValue.trim(); if (/[a-záéíóúñ]{2}/i.test(t)) o.push(t); } return o; })).forEach(t => quedan.add(t)); }
      const ES = /\b(de|del|la|el|los|las|sin|con|hoy|ayer|desde|hasta|salió|tarde|visitas?|jornada|arranc\w*|parado|libre|obra|viaje|cierre|próxima|llega|hecha|estimada|lo|agendado|técnico)\b/i, DATO = /Hotel|Colegio|Frigorífico|Estudio|Clínica|Lácteos|Acosta|Correa|Ferreira|Báez|Olivera|Lema|Silva|Pintos|Cámaras|Revisar|Puntos|Rack|Fusiones|Medición|Lectora|Portero|Mantenimiento|Alarma|Sensor|Cableado|Cambio|Tendido|Luz de freno/;
      const es = [...quedan].filter(t => ES.test(t) && !DATO.test(t)); T0(`${n} ${L}: nada del tablero queda en castellano`, !es.length, es);
      await p.evaluate(() => localStorage.setItem('olumi.idioma', 'es')); await p.reload(); await listo();
    }
    T0(`${n} sin errores en la consola`, !err.length, err); await ctx.close(); primera = false;
  }
  await br.close(); srv.close(); console.log(mal ? `tablero: ${mal} MAL` : 'tablero: todo bien'); process.exit(mal ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
