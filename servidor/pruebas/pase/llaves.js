#!/usr/bin/env node
// Olumi · las llaves del pase (servidor/olumi_pase.py) andando en la app de los clientes, contra la beta. Base simulada (datos inventados).
// Con una empresa que tiene TODO prendido (WhatsApp de la API en el plan, los tres avisos de la visita y Mercado Pago conectado, seña 30 %):
//   · WA_AVISOS apagada: la app no llama nunca a «wa-aviso» (ni al salir, ni llegar, ni terminar, ni a mano), Ajustes los muestra
//     sin poder prenderlos («falta activarlos») y la visita en viaje ofrece el aviso a mano de siempre.
//   · COBRO_PORTAL apagada: el portal no muestra «Pagar» ni «Pagar la seña» (sí los datos para transferir), la factura no tiene
//     «Link de pago», Ajustes › Cobros dice que se está terminando de instalar y la app no llama a «cobro-cliente».
// La beta, con la misma empresa, muestra todo prendido (así se ve que la prueba mira lo que tiene que mirar).
// Uso (desde la raíz del repo):  [ANCHOS=1440,390] [TEMAS=light,dark] [CAP=carpeta] node servidor/pruebas/pase/llaves.js
'use strict';
const fs = require('fs'), path = require('path'), http = require('http'), cp = require('child_process');
let pw; try { pw = require('playwright'); } catch (e) { pw = require(path.join(cp.execSync('npm root -g').toString().trim(), 'playwright')); }
const RAIZ = path.resolve(__dirname, '../../..'), PUERTO = +(process.env.PUERTO || 8799), CAP = process.env.CAP || '';
const ANCHOS = (process.env.ANCHOS || '1440,390').split(',').map(Number), TEMAS = (process.env.TEMAS || 'light,dark').split(',');
const COBRO = /^COBRO_PORTAL = True/m.test(fs.readFileSync(path.join(RAIZ, 'servidor/olumi_pase.py'), 'utf8'));   // la llave como está ahora en el pase
const FAKE = fs.readFileSync(path.join(RAIZ, 'servidor/pruebas/idiomas/base-simulada.js'), 'utf8');
const TIPOS = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.json': 'application/json', '.css': 'text/css', '.png': 'image/png', '.svg': 'image/svg+xml', '.webmanifest': 'application/manifest+json' };
const srv = http.createServer((q, r) => { let f = decodeURIComponent(q.url.split('?')[0]); if (f.endsWith('/')) f += 'index.html'; f = path.join(RAIZ, path.normalize(f));
  if (!f.startsWith(RAIZ)) { r.writeHead(403); return r.end(); } fs.readFile(f, (e, b) => { if (e) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'Content-Type': TIPOS[path.extname(f)] || 'application/octet-stream' }); r.end(b); }); });
let mal = 0; const ok = (n, c, x) => { if (!c) mal++; console.log((c ? '✓ ' : '✗ ') + n + (!c && x !== undefined ? '  → ' + JSON.stringify(x).slice(0, 300) : '')); };
// la empresa con todo prendido, una visita en viaje (el técnico ya salió), otra por salir, una factura con saldo y un presupuesto aceptado
const SEED = `(async()=>{const N=Date.now(),h=today(),L=(d,c,p)=>({desc:d,cant:c,unidad:'unidad',precio:p});
  await saveCfg({...CFG,autos:{...(CFG.autos||{}),wa:{camino:true,llego:true,termino:true},cobro:{...((CFG.autos||{}).cobro||{}),pago:'Transferencia a la cuenta 001234567 del banco de ejemplo'}},mpCobros:{on:true,cuenta:'DEMO',desde:N},cobros:{sena:30}});
  await put('trabajos','jv',{titulo:'Revisar la cámara del portón',clienteId:'c2',fecha:h,hora:'10:00',duracion:1,tecnicos:[ME],estado:'programado',salio:'09:40',fotos:[],planos:[],creado:N});
  await put('trabajos','jw',{titulo:'Mantenimiento del grabador',clienteId:'c2',fecha:h,hora:'15:00',duracion:1,tecnicos:[ME],estado:'programado',fotos:[],planos:[],creado:N});
  await put('facturas','fx',{numero:'F-0099',clienteId:'c2',tipo:'venta',fecha:h,vence:h,moneda:'UYU',iva:true,descuento:0,lineas:[L('Cámara domo',2,3200)],cobros:[],creado:N});
  await put('presupuestos','qx',{numero:'P-0099',clienteId:'c2',fecha:h,validez:15,estado:'aceptado',moneda:'UYU',iva:true,descuento:0,lineas:[L('Kit de cámaras',1,38000)],creado:N});
  PLAN={...(PLAN||{}),whatsapp:'(número de prueba)',features:[...((PLAN&&PLAN.features)||[]),'whatsapp']};return 1})()`;
(async () => {
  await new Promise(r => srv.listen(PUERTO, '127.0.0.1', r)); if (CAP) fs.mkdirSync(CAP, { recursive: true });
  const br = await pw.chromium.launch();
  for (const canal of ['app', 'beta']) for (const w of ANCHOS) for (const tema of TEMAS) {
    const app = canal === 'app', capp = app && !COBRO, n = `${canal} ${w} ${tema === 'dark' ? 'noche' : 'día'}`, foto = async k => CAP && app && await p.screenshot({ path: `${CAP}/${k}-${w}-${tema === 'dark' ? 'noche' : 'dia'}.png` });
    const ctx = await br.newContext({ viewport: { width: w, height: w < 500 ? 844 : 900 }, colorScheme: tema, locale: 'es-UY', timezoneId: 'America/Montevideo', serviceWorkers: 'block', isMobile: w < 500, hasTouch: w < 900 });
    await ctx.route('**/*', r => { const u = r.request().url();
      if (/vendor\/supabase\.js/.test(u)) return r.fulfill({ body: FAKE, contentType: 'application/javascript' });
      if (new RegExp(`/olumi/${canal}/(index\\.html)?(\\?.*)?$`).test(u)) return r.fulfill({ body: fs.readFileSync(path.join(RAIZ, `olumi/${canal}/index.html`), 'utf8').replace(/\nboot\(\);\n\}\)\(\);/, '\nwindow.__T=s=>eval(s);boot();\n})();'), contentType: 'text/html; charset=utf-8' });
      { const m = u.match(/\/olumi\/app\/(app-\w+\.js)/); if (m) return r.fulfill({ body: fs.readFileSync(path.join(RAIZ, 'olumi/app', m[1]), 'utf8').replace(/boot\(\);?\s*\}\)\(\);?\s*$/, 'window.__T=s=>eval(s);boot()})();'), contentType: 'text/javascript' }); }   // la página partida (PARTIR en el pase)
      if (!u.startsWith(`http://127.0.0.1:${PUERTO}/`) && !/^data:|^blob:/.test(u)) return r.abort(); return r.continue(); });
    // cada llamada a una función del servidor queda anotada; contestan «bien» (así, si la app llamara, el aviso «saldría»)
    await ctx.addInitScript(() => { window.__fns = JSON.parse(sessionStorage.getItem('fns') || '[]');
      window.__fn = (nm, b) => { window.__fns.push(nm); sessionStorage.setItem('fns', JSON.stringify(window.__fns));
        return { data: nm === 'cobro-cliente' ? (b && b.accion === 'estado' ? { oauth: true, conectado: true } : { url: 'about:blank#mp' }) : { ok: true, at: Date.now() }, error: null }; };
      if (!sessionStorage.getItem('fk')) { sessionStorage.setItem('fk', 1); localStorage.clear(); localStorage.setItem('fake.user', 'u-owner'); localStorage.setItem('olumi.onb', '1'); localStorage.setItem('olumi.idioma', 'es'); } });
    const p = await ctx.newPage(), err = [], T = s => p.evaluate(s => window.__T(s), s), fns = () => p.evaluate(() => window.__fns || []);
    p.on('pageerror', e => err.push(e.message.slice(0, 200))); p.on('console', m => { if (m.type() === 'error' && !/Failed to load resource|ERR_|net::/.test(m.text())) err.push(m.text().slice(0, 200)); });
    const listo = () => p.waitForFunction(() => window.__T && __T("mode==='live'&&liveCol('trabajos').loaded"), null, { timeout: 25000 });
    await p.goto(`http://127.0.0.1:${PUERTO}/olumi/${canal}/`); await listo(); await p.waitForTimeout(700);
    await T(SEED); await p.waitForTimeout(500);
    // ---- avisos por WhatsApp ----
    ok(`${n}: la llave dice ${app ? 'apagado' : 'prendido (beta)'} (waAuto)`, await T("waAuto('camino')&&waAuto('llego')&&waAuto('termino')") === !app);
    const id = await T("(()=>{AJTAB='';VIEW='ajustes';render();const a=document.querySelector('.auto-wa');if(!a)return'';let v='';for(const h of document.querySelectorAll('.vhead[id]'))if(h.compareDocumentPosition(a)&4)v=h.id;return v})()");
    if (id) { await T(`AJTAB='${id}';render()`); await p.waitForTimeout(400); }
    const aw = await p.evaluate(() => { const a = document.querySelector('.auto-wa'); if (!a) return null; a.scrollIntoView({ block: 'center' }); const i = [...a.querySelectorAll('input[data-autow]')];
      return { txt: a.querySelector('.hint').textContent, n: i.length, off: i.every(x => x.disabled), marcados: i.filter(x => x.checked).length }; });
    await foto('avisos-whatsapp');
    ok(`${n}: Ajustes › Automatizaciones: ${app ? 'los tres avisos sin poder prenderse y «falta activarlos»' : 'los tres avisos se pueden prender'}`, !!aw && aw.n === 3 && (app ? aw.off && /falta activarlos/.test(aw.txt) : !aw.off && /salen solos/.test(aw.txt)), aw);
    await T("openSheet('trab','jv')"); await p.waitForSelector('.cam-b', { timeout: 8000 }).catch(() => {}); await p.waitForTimeout(400);
    const cb = await p.evaluate(() => { const b = document.querySelector('.cam-b'); if (!b) return null; b.scrollIntoView({ block: 'center' }); return { api: !!b.querySelector('[data-cam^="api:"]'), mano: !!b.querySelector('[data-cam^="wa:"]'), copiar: !!b.querySelector('[data-cam^="copiar:"]'), txt: b.innerText.slice(0, 200) }; });
    await foto('visita-en-viaje');
    ok(`${n}: la visita en viaje ${app ? 'ofrece el aviso a mano (WhatsApp con el texto o copiar), no «Mandar el aviso»' : 'ofrece «Mandar el aviso» (sale solo)'}`, !!cb && (app ? !cb.api && cb.mano && cb.copiar : cb.api), cb);
    await T("__l63.waAviso('jv','camino','10:15',15)"); await T("closeSheet()");
    // salir, llegar y terminar la otra visita (los tres momentos en que sale solo)
    await T("openSheet('trab','jw')"); await p.waitForTimeout(300); await T("jViajeMarca('salio')").catch(() => {}); await p.waitForTimeout(6500);
    await T("openSheet('trab','jw')"); await p.waitForTimeout(300); await T("saveTrab(false,'en_curso')").catch(() => {}); await p.waitForTimeout(700);
    await T("openSheet('trab','jw')"); await p.waitForTimeout(300); await T("saveTrab(false,'terminado')").catch(() => {}); await p.waitForTimeout(700);
    await T("document.querySelectorAll('dialog[open]').forEach(d=>d.close());closeSheet()").catch(() => {});   // «Terminar» abre la lista de control sin completar
    const wa = (await fns()).filter(x => x === 'wa-aviso').length;
    ok(`${n}: llamadas a wa-aviso: ${wa}${app ? ' (tiene que ser 0)' : ' (la beta sí llama)'}`, app ? wa === 0 : wa > 0, await fns());
    // ---- cobro en el portal ----
    await T("VIEW='ajustes';AJTAB='aj-cobros';render()"); await p.waitForTimeout(700);
    const mc = await p.evaluate(() => { const m = document.querySelector('.mpc'); if (!m) return null; m.scrollIntoView({ block: 'center' }); return { txt: m.innerText.slice(0, 300), con: !!m.querySelector('[data-mpc=con],#mp_tk'), desc: !!m.querySelector('[data-mpc=desc]'), sena: !!m.querySelector('select[data-mpc=sena]') }; });
    await foto('ajustes-cobros');
    ok(`${n}: Ajustes › Cobros ${capp ? 'dice que se está terminando de instalar, sin conectar ni pegar la llave (la seña se puede elegir)' : 'muestra Mercado Pago conectado'}`, !!mc && (capp ? /terminando de instalar/.test(mc.txt) && !mc.con && !mc.desc && mc.sena : mc.desc), mc);
    await T("openSheet('fact','fx')"); await p.waitForTimeout(600);
    const lk = await p.evaluate(() => !!document.querySelector('[data-mplink]'));
    ok(`${n}: la factura ${capp ? 'no tiene' : 'tiene'} «Link de pago»`, lk === !capp); await T('closeSheet()').catch(() => {});
    // el portal del cliente
    await p.evaluate(() => localStorage.setItem('fake.user', 'u-cli')); await p.reload(); await listo(); await p.waitForTimeout(900);
    for (const tab of ['facturas', 'presupuestos']) {
      await T(`PTAB='${tab}';render()`); await p.waitForTimeout(600);
      const po = await p.evaluate(() => ({ pagar: [...document.querySelectorAll('[data-mppag]')].map(b => b.textContent.trim()), como: (document.querySelector('.mp-como') || {}).innerText || '', sena: !!document.querySelector('.mp-s') }));
      await foto('portal-' + tab);
      if (tab === 'facturas') ok(`${n}: portal › Facturas ${capp ? 'sin «Pagar», con los datos para transferir' : 'con «Pagar»'}`, capp ? !po.pagar.length && /Para pagar/.test(po.como) && /001234567/.test(po.como) : po.pagar.length > 0, po);
      else ok(`${n}: portal › Presupuestos ${capp ? 'muestra la seña sin «Pagar la seña»' : 'con «Pagar la seña»'}`, capp ? !po.pagar.length && po.sena : po.pagar.some(t => /seña/.test(t)), po);
    }
    const mp = (await fns()).filter(x => x === 'cobro-cliente').length;
    ok(`${n}: llamadas a cobro-cliente: ${mp}${capp ? ' (tiene que ser 0)' : ''}`, capp ? mp === 0 : true, await fns());
    ok(`${n}: sin errores en la consola`, !err.length, err);
    await ctx.close();
  }
  await br.close(); srv.close();
  console.log(mal ? `\n${mal} con problemas` : '\nTodo bien'); process.exit(mal ? 1 : 0);
})();
