#!/usr/bin/env node
// Olumi beta · recorre las pantallas en otro idioma con una base simulada (datos inventados) y dice qué quedó en castellano,
// qué texto se corta y qué errores hubo en la consola. Complementa a textos.js (que lee el código): esto mira la app andando.
// Uso (desde la raíz del repo; necesita Playwright con Chromium):
//   node servidor/pruebas/idiomas/pantallas.js                        → inglés y portugués, compu (1440) y celular (390)
//   IDIOMAS=fr,zh ANCHOS=390 TEMAS=light,dark node servidor/pruebas/idiomas/pantallas.js   (tema claro por defecto)
//   SOLO=informes,senal CAP=/tmp/cap node servidor/pruebas/idiomas/pantallas.js   → algunas pantallas, con capturas en esa carpeta
//   IDIOMAS=es CORTE_TODO=1 SOLO=en-vivo …   → en castellano, para comparar qué ya se cortaba antes de traducir
// Sirve la carpeta del repo en el puerto 8787 (PUERTO=…) y cambia la base por servidor/pruebas/idiomas/base-simulada.js.
'use strict';
const fs = require('fs'), path = require('path'), http = require('http'), cp = require('child_process');
let pw; try { pw = require('playwright'); } catch (e) { pw = require(path.join(cp.execSync('npm root -g').toString().trim(), 'playwright')); }
const RAIZ = path.resolve(__dirname, '../../..'), PUERTO = +(process.env.PUERTO || 8787), BASE = `http://127.0.0.1:${PUERTO}/olumi/beta/`;
const IDIOMAS = (process.env.IDIOMAS || 'en,pt').split(','), ANCHOS = (process.env.ANCHOS || '1440,390').split(',').map(Number);
const SOLO = process.env.SOLO ? process.env.SOLO.split(',') : null, CAP = process.env.CAP || '', TEMAS = (process.env.TEMAS || 'light').split(',');
const FAKE = fs.readFileSync(path.join(__dirname, 'base-simulada.js'), 'utf8');
const SRC = fs.readFileSync(path.join(RAIZ, 'olumi/beta/index.html'), 'utf8').replace(/\s+/g, ' ');
const ES = /[áéíóúñÁÉÍÓÚÑ¿¡]|\b(el|la|los|las|del|que|con|para|por|una|sin|hay|está|tocá|elegí|podés)\b/i;
const DIC = ['en', 'pt', 'fr', 'zh', 'hi'].map(l => JSON.parse(fs.readFileSync(path.join(RAIZ, 'olumi/beta/i18n', l + '.json'), 'utf8')).t), CLAVES = new Set(DIC.flatMap(Object.keys));
const OK = new Set(['Ctrl K', 'Plan', 'CRM', 'Email', 'WhatsApp', 'PDF', 'Fixed', 'Zureo', 'Total', 'Normal', 'Ticket', 'Tickets', 'Color', 'Material', 'Manual', 'Live']);   // iguales en varios idiomas
// datos de prueba (inventados) que no son textos de la app
const DATOS = /Parque Norte|Lácteos|Clínica Prado|Depósito Cerro|Fibra Sur|Barraca del Sur|cámaras en el depósito|hilos en la caja|Fusiones caja|portón|Revisar fuente|Revisión lectora|Se cambió|sin subir|Tendido|Replanteo|Canalización|Agregar 2 puntos|Fusión de fibra|Lectora|Mantenimiento trimestral|Puntos de red|Cableado oficina|Instalaciones Demo|Ruta 1|Av\. Italia|Bulevar|Camino Cibils|Montevideo|Ana Rivas|Laura Méndez|Marcos Silva|Matías Pintos|Diego Pereira|Nicolás Rodríguez|Pablo Gómez|Lucía Ferrer|Cambio de equipos|Planta Ruta 8|Sala de racks|Andén 2|Grabador NVR 16|Cámara domo|Kit 8 cámaras|Switch PoE|Mano de obra|Carla|cobros@ejemplo|Transferencia a BROU|DS-7616|IPC-HDW|TL-SG|^(Ana|Laura|Marcos|Matías|Diego|Nicolás|Pablo|Lucía)$|@demo\.uy|acceso\.fixed|g\.page/;
const UID = { owner: 'u-owner', encargado: 'u-enc', tecnico: 'u-tec', sub: 'u-sub', adm: 'u-adm', cli: 'u-cli' };
// ¿es un texto de la app en castellano? (y no un dato de prueba): por palabras del castellano, porque está en los diccionarios o porque está escrito así en el código
const enSRC = q => q.length > 2 && ["'", '"', '>', '`'].some(c => SRC.includes(c + q + (c === '>' ? '<' : c)));
const caste = q => { const n = q.replace(/\d+(?:[.,]\d+)*/g, '{n}'), sinN = q.replace(/\d+(?:[.,]\d+)*/g, '').trim();
  return q.length > 1 && !DATOS.test(q) && !OK.has(q) && (ES.test(q) || CLAVES.has(q) || CLAVES.has(n) || enSRC(q) || enSRC(sinN)); };
// ---------- servidor de archivos ----------
const TIPOS = { '.html': 'text/html; charset=utf-8', '.js': 'application/javascript', '.mjs': 'application/javascript', '.webp': 'image/webp', '.json': 'application/json', '.css': 'text/css', '.png': 'image/png', '.svg': 'image/svg+xml', '.webmanifest': 'application/manifest+json', '.woff2': 'font/woff2', '.jpg': 'image/jpeg' };
const srv = http.createServer((q, r) => { let f = decodeURIComponent(q.url.split('?')[0]); if (f.endsWith('/')) f += 'index.html'; f = path.join(RAIZ, path.normalize(f));
  if (!f.startsWith(RAIZ)) { r.writeHead(403); return r.end(); } fs.readFile(f, (e, b) => { if (e) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'Content-Type': TIPOS[path.extname(f)] || 'application/octet-stream' }); r.end(b); }); });
// ---------- lo que se mira en cada pantalla ----------
function mirar([zona, todo]) {
  const W = innerWidth, sin = [], cort = [], NO = new Set(['SCRIPT', 'STYLE', 'TEXTAREA', 'CODE', 'PRE', 'OPTION']);
  const Z = zona ? [...document.querySelectorAll(zona)] : [document.body], enZ = e => Z.some(z => z.contains(e));
  const vis = e => { for (let x = e; x && x !== document.body; x = x.parentElement) { const c = getComputedStyle(x); if (c.display === 'none' || c.visibility === 'hidden' || +c.opacity === 0 || x.hidden) return false; } const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0 && r.right > 0 && r.left < W; };
  for (const z of Z) { const w = document.createTreeWalker(z, NodeFilter.SHOW_TEXT); let n;
    while ((n = w.nextNode())) { const p = n.parentElement, v = n.nodeValue; if (!p || NO.has(p.tagName) || !/[A-Za-zÁÉÍÓÚáéíóúñ]/.test(v) || p.closest('[data-noi18n],[contenteditable="true"],.rte,svg')) continue;
      if (n.__i18n === v || !vis(p)) continue; sin.push(v.replace(/\s+/g, ' ').trim()); } }
  for (const e of document.querySelectorAll('[title],[placeholder],[aria-label]')) { if (!enZ(e) || !vis(e) || e.closest('[data-noi18n]')) continue;
    for (const a of ['title', 'placeholder', 'aria-label']) { const v = e.getAttribute(a); if (v && e['__i18n' + a] !== v && /[A-Za-zÁÉÍÓÚáéíóúñ]/.test(v)) sin.push('[' + a + '] ' + v.replace(/\s+/g, ' ').trim()); } }
  // texto de la interfaz (traducido) que no entra: con «…» o tapado
  for (const e of document.querySelectorAll('button,.btn,.tag,label,h1,h2,h3,th,td,.seg *,b,strong,span,small,a,p,dt,dd')) {
    if (!enZ(e) || !vis(e)) continue; const tx = [...e.childNodes].filter(c => c.nodeType === 3 && c.nodeValue.trim()); if (!tx.length || !todo && !tx.some(c => c.__i18n === c.nodeValue)) continue; const c = getComputedStyle(e);
    if (e.scrollWidth > e.clientWidth + 2 && (c.overflow === 'hidden' || c.overflowX === 'hidden' || c.textOverflow === 'ellipsis' || c.overflow === 'clip')) cort.push(e.textContent.trim().slice(0, 70)); }
  const sale = document.documentElement.scrollWidth > W + 1 ? [`la página se sale de costado (${document.documentElement.scrollWidth} en ${W})`] : [];
  return { sin: [...new Set(sin)], cort: [...new Set(cort)], sale };
}
// ---------- datos de prueba (todo inventado) ----------
const SEED = `(async()=>{const h=today(),ayer=dISO(new Date(Date.now()-864e5)),N=Date.now();
  await put('tercerizadas','tz1',{nombre:'Fibra Sur SRL',rut:'217654320018',gente:['u-sub','u-sub2'],rubros:['Fibra óptica'],estado:'activa',contacto:{nombre:'Diego Pereira',telefono:'099 123 456'},tarifas:[{n:'Hora',tipo:'hora',precio:900,moneda:'UYU'},{n:'Metro de tendido',tipo:'metro',precio:35,moneda:'UYU'}],papeles:{A:{archivos:[{id:'x.png',name:'aportes.png',type:'image/png'}],fecha:h,vence:'2027-01-31'},B:{archivos:[{id:'y.png',name:'bps.png'}],vence:ayer}}});
  await put('tickets','t9',{numero:'TK-201',clienteId:'c2',titulo:'Instalar 4 cámaras en el depósito',tipo:'instalacion',estado:'agendado',origen:'WhatsApp',creado:N-864e5});
  await put('trabajos','jc',{titulo:'Instalación de 4 cámaras en el depósito',clienteId:'c2',ticketId:'t9',fecha:h,hora:'08:30',duracion:3,tecnicos:['u-tec'],estado:'en_curso',llegada:'08:40',fotos:[],planos:[],creado:N-864e5});
  await put('tickets','t8',{numero:'TK-202',clienteId:'c1',titulo:'Fusión de 12 hilos en la caja 7',tipo:'instalacion',estado:'agendado',origen:'Llamada',creado:N-864e5,tercerizadaId:'tz1'});
  await put('trabajos','jf',{titulo:'Fusión de 12 hilos en la caja 7',clienteId:'c1',ticketId:'t8',fecha:h,hora:'09:00',duracion:3,tecnicos:['u-sub'],tercerizadaId:'tz1',asignacion:{estado:'aceptada',at:N-3600e3,por:'u-sub'},estado:'en_curso',llegada:'09:05',fotos:[],planos:[],creado:N-864e5});
  await put('trabajos','j7',{titulo:'Fusiones caja 12',clienteId:'c1',fecha:h,hora:'14:00',duracion:2,tecnicos:['u-sub','u-sub2'],tercerizadaId:'tz1',asignacion:{estado:'enviada',at:N-3*3600e3},estado:'programado',fotos:[],planos:[]});
  await put('partes','u-sub2-'+h,{por:'u-sub2',tercerizadaId:'tz1',fecha:h,lineas:[{trabajoId:'j7',titulo:'Parque Norte · Fusiones',horas:3,metros:120}],estado:'enviado',enviadoAt:N-3600e3});
  await put('tickets','t1',{...D.tickets.t1,tipo:'reclamo',prioridad:2,creado:N-30*3600e3,estado:'resuelto',resueltoEn:N-2*3600e3,cierre:{causa:'alimentacion',solucion:'Se cambió la fuente de 12 V del portón.',conforme:'si'}});
  await put('tickets','t6',{numero:'TK-110',clienteId:'c2',titulo:'Cámara del portón sin imagen otra vez',tipo:'reclamo',estado:'en_curso',prioridad:2,origen:'WhatsApp',creado:N-26*3600e3});
  const DD=n=>dISO(new Date(N+n*864e5)),HH=m=>{const d=new Date(N+m*6e4);return String(d.getHours()).padStart(2,'0')+':'+String(d.getMinutes()).padStart(2,'0')};
  for(const [id,lat,lng] of [['c1',-34.835,-56.255],['c2',-34.872,-56.150],['c3',-34.905,-56.180],['c4',-34.860,-56.210]])await put('clientes',id,{...D.clientes[id],geo:{lat,lng}});
  await put('posiciones','u-tec',{lat:-34.895,lng:-56.165,acc:10,ts:N,nombre:'Marcos Silva'});
  await put('equipos','e1',{clienteId:'c2',tipo:'grabador',marca:'Hikvision',modelo:'DS-7616NI-K2',descripcion:'Grabador NVR 16 canales',serie:'DS7616K2-2024AB123',lugar:'Planta Ruta 8',ubicacion:'Sala de racks',ip:'192.168.1.20',instalado:DD(-400),garantiaHasta:DD(20),mantCada:6,ultMant:DD(-200),proxMant:DD(-20),estado:'activo',creado:N-4e9});
  await put('equipos','e2',{clienteId:'c2',tipo:'camara',marca:'Dahua',modelo:'IPC-HDW2431T',descripcion:'Cámara domo andén 2',serie:'7G0A1B2C3D',lugar:'Planta Ruta 8',ubicacion:'Andén 2',instalado:DD(-400),garantiaHasta:DD(-35),estado:'activo',creado:N-4e9});
  await put('equipos','e3',{clienteId:'c2',tipo:'switch',marca:'TP-Link',modelo:'TL-SG1218MP',serie:'22179Q8000412',lugar:'Planta Ruta 8',ubicacion:'Sala de racks',instalado:DD(-400),garantiaHasta:DD(330),estado:'activo',creado:N-4e9});
  const L=(d,c,p,u)=>({desc:d,cant:c,unidad:u||'unidad',precio:p});
  await put('facturas','f1',{numero:'F-0012',clienteId:'c2',tipo:'venta',fecha:ayer,vence:DD(-5),moneda:'UYU',iva:true,descuento:0,lineas:[L('Cámara domo 4 MP',4,3200),L('Mano de obra',6,1100,'hora')],cobros:[{fecha:ayer,monto:5000,medio:'Transferencia'}],creado:N-5e8});
  await put('facturas','f2',{numero:'F-0013',clienteId:'c2',tipo:'venta',fecha:h,vence:DD(10),moneda:'USD',iva:false,descuento:0,lineas:[L('Switch PoE 16 puertos',1,350)],cobros:[],creado:N-1e8,mpPago:{estado:'en_proceso',at:N-600e3,monto:350}});
  await put('presupuestos','q1',{numero:'P-0031',clienteId:'c2',fecha:ayer,validez:15,estado:'aceptado',moneda:'UYU',iva:true,descuento:0,lineas:[L('Kit 8 cámaras IP con NVR',1,38000)],creado:N-2e8});
  await put('trabajos','j4',{...D.trabajos.j4,salio:HH(-12),avisos:[{k:'camino',canal:'whatsapp',at:N-11*6e4,eta:HH(15),por:'u-tec'}]});
  await saveCfg({...CFG,mpCobros:{on:true,cuenta:'cobros@ejemplo.uy',desde:N-20*864e5},cobros:{sena:30},autos:{...(CFG.autos||{}),cobro:{...((CFG.autos||{}).cobro||{}),pago:'Transferencia a BROU, caja de ahorro en pesos 000000000-00000'}}});
  await put('trabajos','j8',{titulo:'Revisar fuente del portón',clienteId:'c2',ticketId:'t6',fecha:ayer,hora:'10:00',duracion:1,tecnicos:['u-tec'],estado:'terminado',salio:'09:30',llegada:'10:05',salida:'11:00',informe:'Se cambió la fuente.',fotos:[],planos:[],creado:N-25*3600e3});
})()`;
// ---------- las pantallas ----------
const ver = (p, s) => p.evaluate(s => { const e = document.querySelector(s); if (e) e.scrollIntoView({ block: 'center' }); }, s);
const ESC = [
  ['catalogo', 'owner', async (p, T) => { await T("VIEW='mas';render()"); await p.waitForTimeout(500); await ver(p, '[data-open="chk:fab-fibra"],[data-act=chknew]'); }, '#main'],
  ['lista-editor', 'owner', async (p, T) => { await T("openSheet('chk','fab-fibra')"); await p.waitForSelector('#sheet'); }, '#sheet'],
  ['lista-visita', 'tecnico', async (p, T) => { await T("openSheet('rep','jc')"); await p.waitForSelector('#ckBox'); await ver(p, '#ckBox'); }, '#sheet'],
  ['lista-falta', 'tecnico', async (p, T) => { await T("openSheet('rep','jc')"); await p.waitForSelector('#ckBox'); await ver(p, '#sheet [data-act=firmar]'); await p.click('#sheet [data-act=firmar]'); await p.waitForSelector('#ckDlg'); }, '#ckDlg,#sheet #ckBox'],
  ['lista-autorizar', 'encargado', async (p, T) => { await T("openSheet('trab','jc')"); await p.waitForTimeout(700); await ver(p, '#ckBox'); const b = await p.$('#sheet [data-ckexc],#sheet [data-act^=ckexc]'); if (b) { await b.click(); await p.waitForTimeout(300); } }, '#sheet #ckBox'],
  ['tercerizadas', 'owner', async (p, T) => { await T("VIEW='tecnicos';OP.tab='tz';render()"); await p.waitForTimeout(500); }, '#main'],
  ['tercerizada-ficha', 'owner', async (p, T) => { await T("VIEW='tecnicos';OP.tab='tz';render()"); await p.waitForTimeout(300); await p.click('#main [data-tz="ver:tz1"],#main [data-open="tz:tz1"],#main [data-tz^="ver:"]').catch(() => T("openSheet('tz','tz1')")); await p.waitForTimeout(500); }, '#sheet'],
  ['parte-revisar', 'encargado', async (p, T) => { await T("VIEW='tecnicos';OP.tab='tz';render()"); await p.waitForTimeout(300); await p.click('#main [data-tzparte]'); await p.waitForSelector('#sheet .sh-b'); }, '#sheet'],
  ['sub-mi-dia', 'sub2', async (p, T) => { await T("VIEW='campo';render()"); await p.waitForTimeout(500); }, '#main'],
  ['sub-rechazar', 'sub2', async (p, T) => { await T("VIEW='campo';render()"); await p.waitForTimeout(300); await p.click('#main [data-tzr^="rech:"]'); await p.waitForTimeout(300); }, '#main'],
  ['sub-visita', 'sub', async (p, T) => { await T("openSheet('rep','jf')"); await p.waitForTimeout(700); }, '#sheet'],
  ['en-vivo', 'owner', async (p, T) => { await T("VIEW='vivo';render()"); await p.waitForTimeout(700); }, '#main'],
  ['ticket-reclamo', 'owner', async (p, T) => { await T("openSheet('tk','t6')"); await p.waitForSelector('#infCierre'); await ver(p, '#infCierre'); }, '#infCierre'],
  ['informe-reclamo', 'owner', async (p, T) => { await T("__l61.infAbrir('tk','t6')"); await p.waitForSelector('#infDlg'); }, '#infDlg'],
  ['informe-interno', 'owner', async (p, T) => { await T("__l61.infAbrir('tk','t6')"); await p.waitForSelector('#infDlg'); await p.click('#infDlg [data-inf="ver:interno"]'); await p.waitForTimeout(200); }, '#infDlg'],
  ['informe-obra', 'owner', async (p, T) => { await T("__l61.infAbrir('pry','p1')"); await p.waitForSelector('#infDlg'); }, '#infDlg'],
  ['informe-visita', 'tecnico', async (p, T) => { await T("__l61.infAbrir('trab','j8')"); await p.waitForSelector('#infDlg'); }, '#infDlg'],
  ['reportes-op', 'owner', async (p, T) => { await T("VIEW='reportes';REPT='op';render()"); await p.waitForTimeout(700); }, '#main'],
  ['reportes-casos', 'owner', async (p, T) => { await T("VIEW='reportes';REPT='op';render()"); await p.waitForTimeout(500); await p.click('[data-rop]'); await p.waitForSelector('#ropDlg'); }, '#ropDlg'],
  ['ajustes-informes', 'owner', async (p, T) => { await T("VIEW='ajustes';AJTAB='aj-informes';render()"); await p.waitForTimeout(500); await ver(p, '#aj-informes'); }, '#aj-informes,.inf-aj'],
  ['ajustes-automatizaciones', 'owner', async (p, T) => { await T("VIEW='ajustes';render()"); await p.waitForTimeout(300); const id = await p.evaluate(() => { const a = document.querySelector('[data-autok=nollego]'); if (!a) return ''; let v = null; for (const h of document.querySelectorAll('.vhead[id]')) if (h.compareDocumentPosition(a) & 4) v = h.id; return v || ''; });
    if (id) { await T(`AJTAB='${id}';render()`); await p.waitForTimeout(400); } await ver(p, '[data-autok=nollego]'); }, '.panel:has([data-autok=nollego])'],
  ['apariencia-menu', 'owner', async (p, T) => { await T("VIEW='ajustes';AJTAB='aj-apariencia';render()"); await p.waitForTimeout(400); await ver(p, '[data-nvap="menu:nuevo"]'); await p.click('[data-nvap="menu:nuevo"]'); await p.waitForTimeout(400); await ver(p, '[data-nvap="menu:nuevo"]'); }, '.panel:has([data-nvap])'],
  ['menu-nuevo', 'owner', async (p, T) => { await T("VIEW='ajustes';AJTAB='aj-apariencia';render()"); await p.waitForTimeout(300); await p.click('[data-nvap="menu:nuevo"]'); await p.waitForTimeout(300); await T("VIEW='hoy';render()"); await p.waitForTimeout(400); }, '.nav'],
  ['menu-mas', 'owner', async (p, T) => { await T("VIEW='ajustes';AJTAB='aj-apariencia';render()"); await p.waitForTimeout(300); await p.click('[data-nvap="menu:nuevo"]'); await p.waitForTimeout(300); await T("VIEW='menu';render()"); await p.waitForTimeout(400); }, '#main'],
  ['equipos-lista', 'owner', async (p, T) => { await T("VIEW='inventario';INVT='equipos';render()"); await p.waitForTimeout(500); }, '#main'],
  ['equipo-ficha', 'owner', async (p, T) => { await T("openSheet('eq','e1')"); await p.waitForTimeout(600); }, '#sheet'],
  ['equipo-nuevo', 'owner', async (p, T) => { await T("openSheet('eq',null,{cli:'c2'})"); await p.waitForTimeout(500); }, '#sheet'],
  ['cliente-equipos', 'owner', async (p, T) => { await T("openSheet('cli','c2')"); await p.waitForTimeout(600); await ver(p, '#cliEq'); }, '#cliEq'],
  ['avisos-wa', 'owner', async (p, T) => { await T("VIEW='ajustes';render()"); await p.waitForTimeout(300); const id = await p.evaluate(() => { const a = document.querySelector('.auto-wa'); if (!a) return ''; let v = ''; for (const h of document.querySelectorAll('.vhead[id]')) if (h.compareDocumentPosition(a) & 4) v = h.id; return v; });
    if (id) { await T(`AJTAB='${id}';render()`); await p.waitForTimeout(400); } await ver(p, '.auto-wa'); }, '.auto-wa,.panel:has([data-autok=garantia]) .auto-f:has([data-autok=garantia])'],
  ['ajustes-cobros', 'owner', async (p, T) => { await T("VIEW='ajustes';AJTAB='aj-cobros';render()"); await p.waitForTimeout(500); await ver(p, '#aj-cobros'); }, '#aj-cobros,.mpc'],
  ['ajustes-cobros-conectar', 'owner', async (p, T) => { await T("CFG={...CFG};delete CFG.mpCobros;L65.est={oauth:true};VIEW='ajustes';AJTAB='aj-cobros';render()"); await p.waitForTimeout(500); await ver(p, '#aj-cobros'); }, '#aj-cobros,.mpc'],
  ['equipo-alta', 'tecnico', async (p, T) => { await T("openSheet('rep','jc')"); await p.waitForSelector('#jEq'); await p.click('#jEq [data-eqa=alta]'); await p.waitForTimeout(400); await ver(p, '#jEq'); }, '#jEq'],
  ['ruta-mi-dia', 'tecnico', async (p, T) => { await T("VIEW='campo';render()"); await p.waitForTimeout(1500); await T('sr()'); await p.waitForTimeout(500); await ver(p, '.ruta'); }, '#main .ruta'],
  ['ruta-aviso', 'tecnico', async (p, T) => { await T("openSheet('rep','j4')"); await p.waitForTimeout(1200); await ver(p, '.cam-b,.avz'); }, '#sheet .cam-b,#sheet .avz'],
  ['portal-equipos', 'cli', async (p, T) => { await T("PTAB='equipos';render()"); await p.waitForTimeout(500); }, '#main'],
  ['portal-facturas', 'cli', async (p, T) => { await T("PTAB='facturas';render()"); await p.waitForTimeout(500); }, '#main'],
  ['portal-presupuestos', 'cli', async (p, T) => { await T("PTAB='presupuestos';render()"); await p.waitForTimeout(500); }, '#main'],
  ['portal-pagado', 'cli', async (p, T) => { await T("L65.vuelta={col:'facturas',id:'f1',r:'ok',t0:Date.now()};PTAB='facturas';render()"); await p.waitForTimeout(500); }, '#main .mp-v'],
  ['sin-senal', 'tecnico', async (p, T, w, ctx) => { await T("VIEW='campo';render()"); await ctx.setOffline(true); await p.waitForTimeout(400); await T("put('trabajos','j4',{...D.trabajos.j4,notas:'sin subir',actualizado:Date.now()})"); await p.waitForTimeout(500); await T('sr()'); await p.waitForTimeout(300); }, 'button.senal,#banner'],
  ['sin-senal-detalle', 'tecnico', async (p, T, w, ctx) => { await T("VIEW='campo';render()"); await ctx.setOffline(true); await p.waitForTimeout(400); await T("put('trabajos','j4',{...D.trabajos.j4,notas:'sin subir',actualizado:Date.now()})"); await p.waitForTimeout(500); await T('sr()'); await p.waitForTimeout(300); await p.click('button.senal'); await p.waitForTimeout(500); }, '#sheet'],
  // 1.68 · relevamientos con el lugar (las dos maneras de verlo). Se cierra al terminar cada una: tapa la pantalla
  ...[['lugar', "rvAbrir('r1',{ver:'a'})", '.rv-p,.rv-h,.rv-cs,.rv-iz'], ['lugar-lista', "rvAbrir('r1',{ver:'a'}).then(()=>__rv.haz('hoja:lista'))", '.rv-p'], ['lugar-precios', "rvAbrir('r1',{ver:'a'}).then(()=>__rv.haz('hoja:precios'))", '.rv-p'], ['lugar-equipo', "rvAbrir('r1',{ver:'a'}).then(()=>{__rv.haz('sel:e4');__rv.haz('cab')})", '.rv-p'], ['lugar-rack', "rvAbrir('r1',{ver:'a'}).then(()=>__rv.haz('sel:e1'))", '.rv-p'], ['lugar-poner', "rvAbrir('r1',{ver:'a'}).then(()=>__rv.haz('hoja:poner'))", '.rv-p'], ['lugar-cliente', "rvAbrir('r1',{ver:'a'}).then(()=>__rv.haz('cliente'))", '.rv-p'], ['lugar-opciones', "rvAbrir('r1',{ver:'a'}).then(()=>__rv.haz('hoja:mas'))", '.rv-p'], ['lugar-medir', "rvAbrir('r1',{ver:'a'}).then(()=>__rv.haz('medir'))", '.rv-p'], ['lugar-numeros', "rvAbrir('r1',{ver:'b'}).then(()=>__rv.haz('medidas'))", '.rv-p'], ['lugar-recorrida', "rvAbrir('r1',{ver:'b'})", '.rv-p,.rv-h,.rv-as,.rv-iz'], ['lugar-empezar', "rvAbrir('r2')", '.rv-q0']]
    .map(([n, js, zona]) => [n, 'owner', async (p, T) => { await T(LUGAR); await T(`(async()=>{await ${js};return 1})()`); await p.waitForTimeout(900); }, zona.split(',').map(z => '#rv ' + z).join(',')]),
];
const LUGAR = `(async()=>{const m=await import('/servidor/pruebas/relevar/clinica.mjs');await put('relevamientos','r2',{titulo:'Fibra Sur',clienteId:'c4',servicio:'CCTV',fecha:today(),estado:'relevando',creado:Date.now(),fotos:[],items:[]});await put('relevamientos','r1',{titulo:'Barraca del Sur',clienteId:'c3',servicio:'CCTV',fecha:today(),responsable:'u-tec',estado:'relevando',creado:Date.now(),fotos:[],items:[],lugar:{...m.clinica(),act:Date.now()}});return 1})()`;
(async () => {
  await new Promise(r => srv.listen(PUERTO, '127.0.0.1', r));
  const br = await pw.chromium.launch(); const informe = []; let malas = 0;
  for (const L of IDIOMAS) for (const w of ANCHOS) for (const tema of TEMAS) {
    const ctx = await br.newContext({ viewport: { width: w, height: w < 500 ? 844 : 900 }, colorScheme: tema, locale: 'es-UY', timezoneId: 'America/Montevideo', serviceWorkers: 'block', isMobile: w < 500, hasTouch: w < 900, geolocation: { latitude: -34.88, longitude: -56.17 }, permissions: ['geolocation'] });
    await ctx.route('**/*', r => { const u = r.request().url();
      if (/vendor\/supabase\.js/.test(u)) return r.fulfill({ body: FAKE, contentType: 'application/javascript' });
      if (/\/olumi\/beta\/(index\.html)?(\?.*)?$/.test(u)) { let t = fs.readFileSync(path.join(RAIZ, 'olumi/beta/index.html'), 'utf8'); t = t.replace(/\nboot\(\);\n\}\)\(\);/, '\nwindow.__T=s=>eval(s);boot();\n})();'); return r.fulfill({ body: t, contentType: 'text/html; charset=utf-8' }); }
      if (!u.startsWith(`http://127.0.0.1:${PUERTO}/`) && !/^data:|^blob:/.test(u)) return r.abort(); return r.continue(); });
    const p = await ctx.newPage(), err = []; const T = s => p.evaluate(s => window.__T(s), s);
    p.on('pageerror', e => err.push('error: ' + e.message)); p.on('console', m => { if (m.type() === 'error' && !/Failed to load resource|ERR_|net::|cola/.test(m.text())) err.push('consola: ' + m.text().slice(0, 200)); });
    const listo = async () => { await p.waitForFunction(() => window.__T && __T("mode==='live'&&liveCol('trabajos').loaded"), null, { timeout: 20000 }); await p.waitForTimeout(900); await T('try{if(SH)closeSheet(true)}catch(e){}'); };
    await p.addInitScript(([L, t]) => { if (!sessionStorage.getItem('fk')) { sessionStorage.setItem('fk', 1); localStorage.clear(); localStorage.setItem('fake.user', 'u-owner'); localStorage.setItem('olumi.onb', '1'); localStorage.setItem('olumi.idioma', L); localStorage.setItem('crm.theme', t); } }, [L, tema]);
    await p.goto(BASE); await listo(); await T(SEED); await p.waitForTimeout(600);
    let rol = 'owner';
    for (const [nom, r, paso, zona] of ESC) { if (SOLO && !SOLO.includes(nom)) continue;
      await ctx.setOffline(false);
      if (r !== rol) { await p.evaluate(u => localStorage.setItem('fake.user', u), UID[r] || 'u-' + r); await p.reload(); await listo(); rol = r; }
      else { await T("try{closeSheet(true)}catch(e){};document.querySelectorAll('#infDlg,#ropDlg,#ckDlg').forEach(x=>x.remove());if(typeof RVM!=='undefined'&&RVM)RVM.cerrar(1)"); await p.evaluate(() => scrollTo(0, 0)); }
      const e0 = err.length; let fallo = '';
      try { await paso(p, T, w, ctx); await p.waitForTimeout(500); } catch (e) { fallo = e.message.split('\n')[0]; }
      const m = await p.evaluate(mirar, [zona || null, !!process.env.CORTE_TODO]);
      const sin = m.sin.filter(t => { const x = t.replace(/^\[[\w-]+\] /, ''); return x.length > 2 && !/^[A-Z0-9 -]+$/.test(x) && !OK.has(x) && x.split(' · ').some(caste); });
      if (CAP) { fs.mkdirSync(CAP, { recursive: true }); await p.screenshot({ path: path.join(CAP, `${L}-${w}${TEMAS.length > 1 ? '-' + tema : ''}-${nom}.png`), timeout: 120000 }).catch(() => {}); }
      const errs = err.slice(e0), mal = sin.length || m.cort.length || m.sale.length || errs.length || fallo; if (mal) malas++;
      informe.push(`${mal ? '✗' : '✓'} ${L} ${w}${TEMAS.length > 1 ? ' ' + tema : ''} ${nom}${fallo ? '  (no se pudo abrir: ' + fallo + ')' : ''}` + (sin.length ? '\n    en castellano: ' + sin.join(' ┆ ') : '') + (m.cort.length ? '\n    cortado: ' + m.cort.join(' ┆ ') : '') + (m.sale.length ? '\n    ' + m.sale.join(' ') : '') + (errs.length ? '\n    ' + errs.join('\n    ') : '')); console.log(informe[informe.length - 1]);
    }
    await ctx.close();
  }
  await br.close(); srv.close();
  console.log(`\n${informe.length - malas} de ${informe.length} pantallas sin problemas.`);
})().catch(e => { console.error(e); process.exit(1); });
