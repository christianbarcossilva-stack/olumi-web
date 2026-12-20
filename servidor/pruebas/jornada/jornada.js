#!/usr/bin/env node
// Olumi beta 1.67 · jornada del técnico (Christian 20/12: «arranca con todo si»). Con la base simulada (datos inventados, nunca la base de verdad)
// prueba las dos versiones (A «En Mi día» y B «Pantalla de arranque»): empezar el día (resumen, revisión del vehículo con aviso al encargado,
// ubicación solo si la empresa la prende), terminar (lo abierto y el parte), corregir con motivo, el cierre que faltó ayer, sin señal (se guarda en
// el equipo y sube sola), los roles (técnico, subcontratista, encargado, dueño, cliente) y que Mi día siga igual. Capturas en CAP.
// uso (desde la raíz del repo): node servidor/pruebas/jornada/jornada.js      CAP=/carpeta (por defecto /tmp/jornada)
'use strict';
const fs = require('fs'), path = require('path'), http = require('http'), cp = require('child_process');
let pw; try { pw = require('playwright'); } catch (e) { pw = require(path.join(cp.execSync('npm root -g').toString().trim(), 'playwright')); }
const RAIZ = path.resolve(__dirname, '../../..'), PUERTO = 8794, BASE = `http://127.0.0.1:${PUERTO}/olumi/beta/`, CAP = process.env.CAP || '/tmp/jornada';
const FAKE = fs.readFileSync(path.join(RAIZ, 'servidor/pruebas/idiomas/base-simulada.js'), 'utf8');
const APP = fs.readFileSync(path.join(RAIZ, 'olumi/beta/index.html'), 'utf8').replace(/\nboot\(\);\n\}\)\(\);/, '\nwindow.__T=s=>eval(s);boot();\n})();');
const srv = http.createServer((q, r) => { const u = decodeURIComponent(q.url.split('?')[0]), f = path.join(RAIZ, u.endsWith('/') ? u + 'index.html' : u);
  fs.readFile(f, (e, b) => { if (e) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'Content-Type': { '.js': 'text/javascript', '.json': 'application/json', '.css': 'text/css', '.svg': 'image/svg+xml' }[path.extname(f)] || 'application/octet-stream' }); r.end(b); }); });
let mal = 0; const T0 = (n, ok, x) => { if (!ok) mal++; console.log((ok ? '✓ ' : '✗ ') + n + (!ok && x !== undefined ? '  → ' + JSON.stringify(x).slice(0, 400) : '')); };
// datos de la prueba: la camioneta de Marcos con material, un ticket urgente suyo y una visita vieja sin terminar
const DATOS = `(async()=>{await put('depositos','dv',{nombre:'Fiorino · ABC 1234',tipo:'vehiculo',tecnicoId:'u-tec'});await put('depositos','dc',{nombre:'Depósito central',tipo:'central'});
  await put('productos','pr1',{nombre:'Cable UTP cat6',unidad:'metro'});await put('productos','pr2',{nombre:'Conector RJ45',unidad:'unidad'});await put('productos','pr3',{nombre:'Cámara domo 4 MP',unidad:'unidad'});await put('productos','pr4',{nombre:'Fuente 12 V',unidad:'unidad'});
  for(const [i,p,c] of [['m1','pr1',120],['m2','pr2',40],['m3','pr3',2],['m4','pr4',3]])await put('movimientos',i,{prodId:p,cant:c,desde:'dc',hacia:'dv',fecha:today(),tipo:'transf'});
  await put('tickets','t1',{...D.tickets.t1,responsable:'u-tec'});await put('trabajos','jv',{titulo:'Cambio de UPS',clienteId:'c4',fecha:addDays(today(),-2),hora:'10:00',tecnicos:['u-tec'],estado:'en_curso',llegada:'10:05',fotos:[],planos:[]});
  await put('trabajos','j1',{...D.trabajos.j1,materiales:'12 m de UTP, 4 RJ45'});await put('tecnicos','u-tec',{...D.tecnicos['u-tec'],jornada:8,vehiculo:'Fiorino',matricula:'ABC 1234'});return 1})()`;
(async () => {
  await new Promise(r => srv.listen(PUERTO, '127.0.0.1', r)); fs.mkdirSync(CAP, { recursive: true });
  const br = await pw.chromium.launch();
  const abrir = async ({ user = 'u-tec', w = 390, modo = 'light', ver = 'a', ls = {}, geo = false, app = false } = {}) => {
    const ctx = await br.newContext({ viewport: { width: w, height: w < 500 ? 844 : w < 1100 ? 1180 : 900 }, locale: 'es-UY', timezoneId: 'America/Montevideo', serviceWorkers: 'block', isMobile: w < 500, hasTouch: w < 1100, colorScheme: modo,
      ...(geo ? { permissions: ['geolocation'], geolocation: { latitude: -34.8836, longitude: -56.1819, accuracy: 12 } } : {}) });
    await ctx.route('**/*', r => { const u = r.request().url();
      if (/vendor\/supabase\.js/.test(u)) return r.fulfill({ body: FAKE, contentType: 'application/javascript' });
      if (/\/olumi\/beta\/(index\.html)?(\?.*)?$/.test(u)) return r.fulfill({ body: app ? APP.replace('const jrnOn=()=>true;', 'const jrnOn=()=>false;') : APP, contentType: 'text/html; charset=utf-8' });
      if (!u.startsWith(`http://127.0.0.1:${PUERTO}/`) && !/^data:|^blob:/.test(u)) return r.abort(); return r.continue(); });
    const p = await ctx.newPage(), err = []; p.T = s => p.evaluate(s => window.__T(s), s); p.err = err; p.ctx = ctx;
    p.on('pageerror', e => err.push(e.message)); p.on('console', m => { if (m.type() === 'error' && !/Failed to load resource|ERR_|net::|cola/.test(m.text())) err.push(m.text().slice(0, 200)); });
    await p.addInitScript(([u, m, v, ls]) => { if (!sessionStorage.getItem('fk')) { sessionStorage.setItem('fk', 1); localStorage.clear(); localStorage.setItem('fake.user', u); localStorage.setItem('olumi.onb', '1'); localStorage.setItem('crm.theme', m); localStorage.setItem('olumi.jrnV', v);
      Object.entries(ls).forEach(([k, x]) => localStorage.setItem(k, x)); } window.__avisos = []; window.__fn = (n, b) => { if (n === 'avisar') window.__avisos.push(b); return { data: { ok: true }, error: null }; }; }, [user, modo, ver, ls]);
    await p.goto(BASE); await p.waitForFunction(() => window.__T && __T("mode==='live'&&liveCol('trabajos').loaded"), null, { timeout: 20000 }); await p.waitForTimeout(700);
    return p;
  };
  const midia = async p => { await p.T("closeSheet();VIEW='campo';lsSet('olumi.md','dia');campoDay=0;campoAll=false;render();1"); await p.waitForTimeout(500); };
  const foto = (p, n, full) => p.screenshot({ path: `${CAP}/${n}.png`, fullPage: !!full });
  const doc = (p, u = 'u-tec', f) => p.T(`__fake.get('jornadas','${u}_'+(${f ? `'${f}'` : 'today()'}))||null`);

  /* ---------- A · técnico, celular claro: empezar (con revisión y ubicación), terminar, corregir ---------- */
  for (const modo of ['light', 'dark']) {
    const p = await abrir({ modo, geo: true }), n = `A 390 ${modo}`;
    await p.T(DATOS); await p.T("saveCfg({...CFG,jornadaCfg:{veh:true,geo:true,vehLista:['Combustible','Herramientas','Escalera','Elementos de seguridad','Limpieza']}})"); await midia(p);
    const a = await p.evaluate(() => { const c = document.querySelector('#main section.jrn'), e = document.querySelector('#main section.md-est'); return c && { arriba: !!(c.compareDocumentPosition(e) & 4), txt: c.innerText, go: !!c.querySelector('[data-jrn="empezar"]'), chk: c.querySelectorAll('[data-jrnchk]').length }; });
    T0(`${n}: la tarjeta está arriba de «¿En qué estás?» con «Empezar mi día»`, a && a.arriba && a.go, a);
    T0(`${n}: el resumen trae visitas, primera, urgencia, sin terminar y material`, a && /Primera 09|Primera \d/.test(a.txt) && /1\s*urgencia/.test(a.txt) && /1\s*sin terminar/.test(a.txt) && /4\s*materiales/.test(a.txt) && a.chk === 5, a && a.txt);
    await foto(p, `A-celular-${modo}-1-arranque`, true);
    if (modo === 'light') {
      for (const i of [0, 1, 2]) await p.click(`[data-jrnchk="${i}"]`);
      await p.fill('#jrnNota', 'Falta el matafuego'); await p.click('[data-jrn="empezar"]'); await p.waitForTimeout(900);
      const d = await doc(p);
      T0(`${n}: guarda la jornada con la hora, la ubicación y la revisión`, d && d.tec === 'u-tec' && d.fecha && d.inicio > Date.now() - 6e4 && d.fin === null && d.geoIni && Math.abs(d.geoIni.lat + 34.8836) < 1e-3 && d.veh && d.veh.hecha && d.veh.fallas.join() === 'Elementos de seguridad,Limpieza' && d.veh.nota === 'Falta el matafuego' && Array.isArray(d.cambios) && d.origen === 'app', d);
      const av = await p.evaluate(() => window.__avisos);
      T0(`${n}: le avisa al encargado y al dueño lo del vehículo`, av.length === 1 && av[0].to.includes('u-enc') && av[0].to.includes('u-owner') && /Limpieza/.test(av[0].texto) && av[0].ir === 'view:despacho', av);
      T0(`${n}: jornadaDe() devuelve el mismo doc`, await p.T("JSON.stringify(jornadaDe(ME,today()))===JSON.stringify(__fake.get('jornadas',ME+'_'+today()))"));
      T0(`${n}: «¿En qué estás?» queda en Disponible`, await p.T("(D.estados[ME]||{}).e==='disp'"));
    } else { await p.click('[data-jrn="empezar"]'); await p.waitForTimeout(900); }
    const m = await p.evaluate(() => { const c = document.querySelector('#main section.jrn'); return c && { min: c.classList.contains('jrn-min'), txt: c.innerText }; });
    T0(`${n}: ya empezado, se achica a una línea con la hora y «Terminar mi día»`, m && m.min && /Empezaste a las \d\d:\d\d/.test(m.txt) && /Terminar mi día/.test(m.txt), m);
    await foto(p, `A-celular-${modo}-2-empezado`);
    await p.click('[data-jrn="cierre"]'); await p.waitForTimeout(400);
    const c = await p.evaluate(() => document.querySelector('#main section.jrn').innerText);
    T0(`${n}: antes de cerrar muestra lo abierto y el parte`, /Quedó abierto/.test(c) && /Clínica Prado/.test(c) && /Tu parte de hoy/.test(c) && /Visitas cerradas/i.test(c) && /12 m de UTP/.test(c), c);
    await p.evaluate(() => document.querySelector('#main section.jrn').scrollIntoView({ block: 'start' })); await p.waitForTimeout(200); await foto(p, `A-celular-${modo}-3-cierre`);
    await p.click('[data-jrn="terminar"]'); await p.waitForTimeout(700);
    const f = await doc(p); T0(`${n}: cierra con la hora real`, f && f.fin >= f.inicio && f.fin > Date.now() - 6e4, f);
    const l = await p.evaluate(() => document.querySelector('#main section.jrn').innerText);
    T0(`${n}: queda «Día cerrado» con el horario`, /Día cerrado \d\d:\d\d – \d\d:\d\d/.test(l), l);
    await foto(p, `A-celular-${modo}-4-cerrado`);
    if (modo === 'light') {
      await p.click('[data-jrn="editar"]'); await p.waitForSelector('#jrnEi');
      await p.fill('#jrnEi', '07:30'); await p.click('[data-jrn="guarda"]'); await p.waitForTimeout(200);
      T0(`${n}: corregir sin motivo no deja`, await p.evaluate(() => !document.getElementById('jrnEe').hidden && /motivo/.test(document.getElementById('jrnEe').textContent)));
      await p.fill('#jrnEm', 'Me olvidé de tocar Empezar'); await foto(p, 'A-celular-light-5-corregir'); await p.click('[data-jrn="guarda"]'); await p.waitForTimeout(600);
      const g = await doc(p), c0 = g && g.cambios[0];
      T0(`${n}: la corrección queda anotada (quién, cuándo, antes, después, motivo)`, g && g.cambios.length === 1 && c0.campo === 'inicio' && c0.por === 'u-tec' && c0.at && c0.antes && new Date(c0.despues).getHours() === 7 && new Date(c0.despues).getMinutes() === 30 && c0.motivo === 'Me olvidé de tocar Empezar', g);
      const parte = await p.T("parteDoc(today(),false)"); T0(`${n}: el parte diario trae la jornada`, /<h2>Jornada<\/h2>/.test(parte) && /07:30/.test(parte), parte.slice(0, 200));
      // Mi día sigue igual: «¿En qué estás?», la ruta, las visitas y las otras pestañas
      const md = await p.evaluate(() => ({ est: !!document.querySelector('#main .md-est'), ruta: !!document.querySelector('#main .ruta'), jobs: document.querySelectorAll('#main .job').length, acc: document.querySelectorAll('#main .jacc .jac').length }));
      T0(`${n}: Mi día sigue completo`, md.est && md.ruta && md.jobs >= 3 && md.acc === 4, md);
      for (const t of ['tk', 'rel', 'veh', 'fac', 'rep', 'ubi']) { await p.T(`lsSet('olumi.md','${t}');render();1`); await p.waitForTimeout(150); }
      T0(`${n}: en las otras pestañas no aparece la tarjeta`, await p.evaluate(() => !document.querySelector('#main section.jrn')));
    }
    T0(`${n}: sin errores en la consola`, !p.err.length, p.err); await p.ctx.close();
  }

  /* ---------- A · se olvidó de cerrar ayer: se le pide la hora (no se inventa) ---------- */
  {
    const p = await abrir({ w: 1440 }), n = 'A ayer 1440';
    await p.T("put('jornadas','u-tec_'+addDays(today(),-1),{tec:'u-tec',fecha:addDays(today(),-1),inicio:hm2ms(addDays(today(),-1),'08:10'),fin:null,geoIni:null,veh:null,cambios:[],origen:'app'})"); await midia(p);
    T0(`${n}: pide la hora de salida de ayer`, await p.evaluate(() => /Te faltó cerrar el día/.test(document.querySelector('#main .jrn-ayer')?.innerText || '')));
    await foto(p, 'A-compu-ayer', true);
    await p.fill('#jrnAyerH', '7'); await p.click('[data-jrn="ayer"]'); await p.waitForTimeout(300);
    T0(`${n}: una hora antes del inicio no se toma como de ese día (07:00 < 08:10 → pasa la medianoche y se rechaza por más de 20 h)`, (await p.T("__fake.get('jornadas','u-tec_'+addDays(today(),-1)).fin")) === null);
    await p.fill('#jrnAyerH', '1815'); await p.click('[data-jrn="ayer"]'); await p.waitForTimeout(600);
    const y = await p.T("__fake.get('jornadas','u-tec_'+addDays(today(),-1))");
    T0(`${n}: guarda 18:15 y lo anota como cambio`, y.fin === await p.T("hm2ms(addDays(today(),-1),'18:15')") && y.cambios.length === 1 && y.cambios[0].campo === 'fin' && y.cambios[0].antes === null, y);
    T0(`${n}: ya no lo pide`, await p.evaluate(() => !document.querySelector('#main .jrn-ayer')));
    await foto(p, 'A-compu-arranque', true);
    T0(`${n}: sin errores en la consola`, !p.err.length, p.err); await p.ctx.close();
  }

  /* ---------- sin señal: empezar el día sin conexión y que suba después ---------- */
  {
    const p = await abrir({ w: 390 }), n = 'sin señal';
    await midia(p); await p.ctx.setOffline(true); await p.waitForTimeout(300);
    await p.click('[data-jrn="empezar"]'); await p.waitForTimeout(800);
    const q = await p.T("({local:!!(jornadaDe(ME)||{}).inicio,cola:OFF.q.some(x=>x.col==='jornadas'),srv:!!__fake.get('jornadas',ME+'_'+today())})");
    T0(`${n}: queda en el equipo y en la cola, todavía no en el servidor`, q.local && q.cola && !q.srv, q);
    T0(`${n}: la tarjeta ya se ve empezada`, await p.evaluate(() => !!document.querySelector('#main section.jrn-min')));
    await p.ctx.setOffline(false); await p.evaluate(() => dispatchEvent(new Event('online')));
    await p.waitForFunction(() => __T("!!__fake.get('jornadas',ME+'_'+today())"), null, { timeout: 20000 }).catch(() => {});
    T0(`${n}: vuelve la señal y sube sola`, await p.T("!!(__fake.get('jornadas',ME+'_'+today())||{}).inicio&&!OFF.q.some(x=>x.col==='jornadas')"));
    T0(`${n}: sin errores en la consola`, !p.err.length, p.err); await p.ctx.close();
  }

  /* ---------- B · pantalla de arranque y de cierre ---------- */
  for (const [w, modo] of [[390, 'light'], [390, 'dark'], [1440, 'light'], [820, 'dark']]) {
    const p = await abrir({ w, modo, ver: 'b' }), n = `B ${w} ${modo}`;
    await p.T(DATOS); await midia(p); await p.waitForTimeout(300);
    T0(`${n}: al abrir sin jornada aparece la pantalla de buenos días`, await p.evaluate(() => !!document.querySelector('#jrnPant [data-jrn="empezar"]') && /Buen día/.test(document.getElementById('jrnPant').innerText)));
    await foto(p, `B-${w}-${modo}-1-arranque`);
    if (w === 390 && modo === 'light') {
      await p.click('[data-jrn="saltar"]'); await p.waitForTimeout(300); await p.T("render();1"); await p.waitForTimeout(300);
      T0(`${n}: «Ahora no» la cierra y no vuelve a saltar`, await p.evaluate(() => !document.getElementById('jrnPant')));
      const b = await p.evaluate(() => { const x = document.querySelector('#main [data-jrn="pant"]'); return x && { t: x.innerText.trim(), acc: document.querySelectorAll('#main .jacc .jac').length }; });
      T0(`${n}: en Mi día queda «Empezar día» al lado de «Tu día» (los accesos de siempre, igual)`, b && b.t === 'Empezar día' && b.acc === 4, b);
      await p.click('[data-jrn="pant"]'); await p.waitForTimeout(300);
    }
    await p.click('#jrnPant [data-jrn="empezar"]'); await p.waitForTimeout(800);
    T0(`${n}: empieza y cierra la pantalla`, !!(await doc(p) || {}).inicio && await p.evaluate(() => !document.getElementById('jrnPant')));
    await foto(p, `B-${w}-${modo}-2-empezado`);
    await p.click('#main [data-jrn="pant"]'); await p.waitForTimeout(300);
    T0(`${n}: «Terminar día» abre el cierre con lo abierto y el parte`, await p.evaluate(() => /Terminar mi día/.test(document.getElementById('jrnPant')?.innerText || '') && /Tu parte de hoy/.test(document.getElementById('jrnPant').innerText)));
    await foto(p, `B-${w}-${modo}-3-cierre`);
    await p.click('#jrnPant [data-jrn="terminar"]'); await p.waitForTimeout(700);
    T0(`${n}: queda la pantalla de resumen «Día cerrado»`, !!(await doc(p) || {}).fin && await p.evaluate(() => /Día cerrado/.test(document.getElementById('jrnPant')?.innerText || '')));
    await foto(p, `B-${w}-${modo}-4-cerrado`);
    await p.click('#jrnPant [data-jrn="pantx"]'); await p.waitForTimeout(300);
    const sc = await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1);
    T0(`${n}: sin scroll de costado`, sc);
    T0(`${n}: sin errores en la consola`, !p.err.length, p.err); await p.ctx.close();
  }

  /* ---------- tablet y compu con A ---------- */
  for (const [w, modo] of [[820, 'light'], [1024, 'dark'], [1440, 'dark']]) {
    const p = await abrir({ w, modo }), n = `A ${w} ${modo}`; await p.T(DATOS); await midia(p);
    T0(`${n}: tarjeta visible y sin scroll de costado`, await p.evaluate(() => !!document.querySelector('#main section.jrn') && document.documentElement.scrollWidth <= innerWidth + 1));
    await foto(p, `A-${w}-${modo}-arranque`);
    await p.click('[data-jrn="empezar"]'); await p.waitForTimeout(700); await foto(p, `A-${w}-${modo}-empezado`);
    T0(`${n}: sin errores en la consola`, !p.err.length, p.err); await p.ctx.close();
  }

  /* ---------- roles ---------- */
  {
    let p = await abrir({ user: 'u-sub', w: 390 }), n = 'subcontratista';
    await p.T("put('trabajos','js',{titulo:'Tendido troncal',clienteId:'c1',fecha:today(),hora:'10:00',tecnicos:['u-sub'],estado:'programado',fotos:[],planos:[]})"); await midia(p);
    T0(`${n}: ve la tarjeta y empieza su día`, await p.evaluate(() => !!document.querySelector('#main section.jrn [data-jrn="empezar"]')));
    await p.click('[data-jrn="empezar"]'); await p.waitForTimeout(700); T0(`${n}: guarda su propia jornada`, !!(await doc(p, 'u-sub') || {}).inicio);
    await foto(p, 'roles-subcontratista'); T0(`${n}: sin errores`, !p.err.length, p.err); await p.ctx.close();
    p = await abrir({ user: 'u-owner', w: 1440 }); n = 'dueño';
    await p.T("put('jornadas','u-tec_'+today(),{tec:'u-tec',fecha:today(),inicio:hm2ms(today(),'07:58'),fin:null,geoIni:null,veh:null,cambios:[],origen:'app'})"); await midia(p);
    T0(`${n}: sin visitas propias no tiene tarjeta ni pantalla`, await p.evaluate(() => !document.querySelector('#main section.jrn') && !document.getElementById('jrnPant')));
    await p.T("jornadaEditar('u-tec',today())"); await p.waitForSelector('#jrnEi');
    await p.fill('#jrnEi', '08:00'); await p.fill('#jrnEm', 'Llegó a las 8, lo vi en el portón'); await foto(p, 'roles-duenio-corrige'); await p.click('[data-jrn="guarda"]'); await p.waitForTimeout(500);
    const g = await doc(p); T0(`${n}: corrige la jornada de un técnico y queda a su nombre`, g.cambios.length === 1 && g.cambios[0].por === 'u-owner', g);
    await p.T("VIEW='ajustes';AJTAB='aj-jornada';render();1"); await p.waitForTimeout(400);
    T0(`${n}: Ajustes → Jornada (revisión y ubicación, apagadas por defecto)`, await p.evaluate(() => !!document.getElementById('jrnCfgVeh') && !document.getElementById('jrnCfgVeh').checked && !document.getElementById('jrnCfgGeo').checked));
    await p.evaluate(() => document.getElementById('aj-jornada').scrollIntoView()); await foto(p, 'ajustes-jornada');
    await p.T("AJTAB='aj-apariencia';render();1"); await p.waitForTimeout(300);
    T0(`${n}: en la beta, Apariencia trae el selector A / B`, await p.evaluate(() => document.querySelectorAll('[data-jrnv]').length === 2));
    await p.evaluate(() => document.querySelector('[data-jrnv]').scrollIntoView({ block: 'center' })); await foto(p, 'ajustes-selector');
    await p.click('[data-jrnv="b"]'); T0(`${n}: el selector cambia la versión en este dispositivo`, await p.T("lsGet('olumi.jrnV')==='b'"));
    T0(`${n}: sin errores`, !p.err.length, p.err); await p.ctx.close();
    p = await abrir({ user: 'u-enc', w: 820 }); n = 'encargado';
    await p.T("put('jornadas','u-tec_'+today(),{tec:'u-tec',fecha:today(),inicio:hm2ms(today(),'07:58'),fin:null,geoIni:null,veh:null,cambios:[],origen:'app'})");
    T0(`${n}: puede corregir la de un técnico`, await p.T("jrnPuede('u-tec')")); T0(`${n}: sin errores`, !p.err.length, p.err); await p.ctx.close();
    p = await abrir({ user: 'u-tec2', w: 390 }); n = 'otro técnico';
    T0(`${n}: no puede corregir la jornada de un compañero`, !(await p.T("jrnPuede('u-tec')"))); await p.ctx.close();
    p = await abrir({ user: 'u-cli', w: 390 }); n = 'cliente (portal)';
    T0(`${n}: no ve nada de jornadas`, await p.evaluate(() => !document.querySelector('.jrn,#jrnPant') && __T("!arr('jornadas').length&&!jrnAplica()")));
    T0(`${n}: sin errores`, !p.err.length, p.err); await p.ctx.close();
  }
  /* ---------- la app de los clientes con la llave apagada (como la deja servidor/olumi_pase.py): no aparece nada ---------- */
  {
    const p = await abrir({ w: 390, ver: 'b', app: true }), n = 'llave apagada';
    await midia(p); await p.T("VIEW='ajustes';render();1"); await p.waitForTimeout(300);
    T0(`${n}: ni tarjeta, ni pantalla, ni Ajustes → Jornada, ni selector`, await p.evaluate(() => !document.querySelector('.jrn,#jrnPant,#jrnCfgVeh,[data-jrnv]')));
    T0(`${n}: sin errores`, !p.err.length, p.err); await p.ctx.close();
  }
  await br.close(); srv.close(); console.log(mal ? `jornada: ${mal} MAL` : 'jornada: todo bien'); process.exit(mal ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
