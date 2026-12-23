// Prueba fija del motor común (beta) y de Ondi beta. Se corre antes de subir cambios a /motor/beta/ u /ondi/beta/:
//   node servidor/pruebas/motor/correr.js            (todo, unos 4 minutos)
//   node servidor/pruebas/motor/correr.js 2d paseo   (solo esas partes: 2d, inspector, paseo)
// Usa Playwright con el Chromium que ya está instalado. Datos inventados (datos.js). Sale con código 1 si algo falla.
// Las capturas quedan en la carpeta temporal (se imprime dónde) para mirarlas si algo da distinto.
const { chromium } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path'), os = require('os');
const RAIZ = path.resolve(__dirname, '../../..'), AQUI = __dirname, FOTOS = fs.mkdtempSync(path.join(os.tmpdir(), 'prueba-motor-'));
const TIPOS = { '.js': 'text/javascript', '.html': 'text/html', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.glb': 'model/gltf-binary', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.svg': 'image/svg+xml' };
const srv = http.createServer((q, r) => { const u = decodeURIComponent(q.url.split('?')[0]); let f = u.startsWith('/_p/') ? path.join(AQUI, u.slice(4)) : path.join(RAIZ, u);
  if (!f.startsWith(RAIZ)) { r.writeHead(403); return r.end(); } if (fs.existsSync(f) && fs.statSync(f).isDirectory()) f = path.join(f, 'index.html');
  fs.readFile(f, (e, d) => { if (e) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'Content-Type': TIPOS[path.extname(f)] || 'application/octet-stream', 'Cache-Control': 'no-store' }); r.end(d); }); });
const PARTES = process.argv.slice(2).length ? process.argv.slice(2) : ['2d', 'relevar', 'inspector', 'conectar', 'copiar', 'muebles', 'ambientes', 'techos', 'pdf', 'planta2d', 'paseo', 'prefs', 'pedir', 'presencia', 'herr', 'autos', 'desarmar', 'puertas', 'construir', 'obra', 'lector', 'plano', 'luz', 'colgado', 'vision', 'pantalla'];
const R = []; const ok = (nom, bien, det = '') => { R.push([bien, nom, det]); console.log((bien ? 'PASA ' : 'FALLA') + '  ' + nom + (det ? '  · ' + det : '')); };

async function pagina(b, W, H, errs, tactil) {
  const p = await b.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: 1, reducedMotion: 'reduce', isMobile: !!tactil, hasTouch: !!tactil });
  p.setDefaultTimeout(150000);   // con la máquina cargada, abrir la maqueta puede pasar de los 30 s de siempre
  // sin rasterizar: la prueba mira lo que hace el motor, no cómo se ve; así tarda la mitad y casi no usa procesador (varias pueden correr a la vez). DIBUJA=1 dibuja de verdad, para mirar las capturas
  if (!process.env.DIBUJA) await p.addInitScript(() => { const P = WebGL2RenderingContext.prototype, g = P.getExtension; for (const k of ['drawElements', 'drawArrays', 'drawElementsInstanced', 'drawArraysInstanced', 'drawRangeElements', 'generateMipmap', 'blitFramebuffer']) P[k] = () => {}; P.getExtension = function (n) { return /multi_draw|base_vertex/i.test(n) ? null : g.call(this, n); }; });
  p.on('pageerror', e => errs.push(String(e).slice(0, 300))); p.on('console', m => { if (m.type() === 'error' && !/fonts\.g|ERR_|404|favicon/.test(m.text())) errs.push(m.text().slice(0, 300)); }); return p; }
async function maqueta(p, url) { await p.goto(url, { waitUntil: 'load' }); const fr = await (await p.waitForSelector('#mf')).contentFrame();
  await fr.waitForFunction(() => window.__maqueta && window.__maqueta.motor, null, { timeout: 120000 }); return fr; }

async function parte2d(b, base) {
  const errs = [], p = await pagina(b, 1300, 1000, errs);
  await p.goto(base + '/_p/host.html#2d'); await p.waitForTimeout(600);
  const r = await p.evaluate(() => { const us = [...document.querySelectorAll('.r-u')].map(x => x.textContent); return { a: us[0], z: us[us.length - 1], cap: __W.cabs['RK-01'].cap }; });
  ok('Ondi 2D · el riel va de 42 arriba a 01 abajo', r.a === String(r.cap) && r.z === '1', `arriba ${r.a}, abajo ${r.z}`);
  await p.click('[data-it="nv"]'); await p.waitForTimeout(300);
  const pos = await p.evaluate(() => { const it = __W.cabs['RK-01'].items.find(x => x.iid === 'nv'), U = (OndiRed.CAT[it.type] || {}).U || 1, c = __W.cabs['RK-01'].cap, esp = 'U' + (U > 1 ? (c - (it.u + U - 1) + 1) + '–' + (c - it.u + 1) : (c - it.u + 1));
    const t = [...document.querySelectorAll('.red-rows')].map(x => x.innerText).join(' '); return { esp, ok: t.includes(esp) }; });
  ok('Ondi 2D · la posición de un equipo se cuenta desde abajo', pos.ok, 'esperado ' + pos.esp);
  await p.screenshot({ path: path.join(FOTOS, '2d.png') });
  await p.goto(base + '/_p/host.html#2d-ed'); await p.reload(); await p.waitForTimeout(600);
  const np = await p.evaluate(() => { const o = document.querySelector('#red-np option'), it = o && __W.cabs['RK-01'].items.find(x => x.iid === o.value), U = it ? (OndiRed.CAT[it.type] || {}).U || 1 : 1, c = __W.cabs['RK-01'].cap;
    return { txt: o ? o.textContent : '', esp: it ? 'U' + (U > 1 ? (c - (it.u + U - 1) + 1) + '–' + (c - it.u + 1) : (c - it.u + 1)) : '(sin patcheras)' }; });
  ok('Ondi 2D · «Numerar bocas» muestra la U contada desde abajo', np.txt.endsWith(np.esp), `${np.txt} (esperado ${np.esp})`);
  const hay = await p.$('[data-r=cq]'); let n = 0; if (hay) { await p.fill('[data-r=cq]', 'organizador'); await p.waitForTimeout(400); n = await p.evaluate(() => document.querySelectorAll('.red-cres button, .red-cres li').length); }
  ok('Ondi 2D · el buscador de componentes encuentra «organizador»', n > 0, n + ' resultados');
  const rv = await p.evaluate(() => { const R = OndiRed.revisar(__H, ['RK-01']), k = new Set(R.L.map(x => x.k)); return { k: [...k], t: R.L.filter(x => ['fuente1', 'tapas', 'pesado'].includes(x.k)).map(x => x.t) }; });
  ok('Revisión · marca las dos fuentes del core en la misma regleta', rv.k.includes('fuente1'), rv.t.join(' | '));
  ok('Revisión · marca los huecos sin tapa ciega', rv.k.includes('tapas'));
  ok('Revisión · la UPS abajo no se marca como pesada arriba', !rv.k.includes('pesado'));
  await p.evaluate(() => { __V.sel = ['pdu']; OndiRed.pintar(document.getElementById('box'), __H, __V); }); await p.waitForTimeout(300); const sr = await p.$('.red-pent select[data-k="rama"]');
  if (sr) { await sr.selectOption('A'); await p.waitForTimeout(300); } const rama = await p.evaluate(() => ((__W.cabs['RK-01'].ports.pdu || {}).ent || {}).rama);
  ok('Energía · la regleta guarda su rama (A/B)', rama === 'A', 'rama ' + rama);
  const de = await p.$('.red-pent select[data-k="de"]'); if (de) { await de.selectOption('pared'); await p.waitForTimeout(300); } const de2 = await p.evaluate(() => ((__W.cabs['RK-01'].ports.pdu || {}).ent || {}).de);
  ok('Energía · «Se alimenta de» se guarda', de2 === 'pared', 'de ' + de2);
  // regletas verticales 0U: atrás se ven enteras con sus tomas; tocando una toma sale su ficha; en edición se agrega otra
  await p.evaluate(() => { __V.sel = null; __V.cara = 't'; OndiRed.pintar(document.getElementById('box'), __H, __V); }); await p.waitForTimeout(300);
  const z0 = await p.evaluate(() => ({ n: document.querySelectorAll('[data-z]').length, t: document.querySelectorAll('[data-rp^="pdu0-1:t"]').length, usa: !!document.querySelector('[data-rp="pdu0-1:t1"].usa'), pw: document.querySelectorAll('.r-pw').length }));
  ok('0U · atrás se ven las dos regletas verticales con sus 24 tomas', z0.n === 2 && z0.t === 24, `${z0.n} regletas, ${z0.t} tomas`);
  ok('0U · la toma con un equipo se ve ocupada', z0.usa);
  await p.click('[data-rp="pdu0-1:t3"]'); await p.waitForTimeout(300); const pwSel = await p.$('select[data-o="pw"][data-k="pw"]');
  if (pwSel) { await pwSel.selectOption('s1'); await p.waitForTimeout(300); } const t3 = await p.evaluate(() => ((__W.cabs['RK-01'].ports['pdu0-1'] || {}).t3 || {}).pw);
  ok('0U · tocando una toma se elige el equipo enchufado y se guarda', t3 === 's1', 'toma 3 → ' + t3);
  await p.click('[data-z="pdu0-2"] rect'); await p.waitForTimeout(300); const fz = await p.evaluate(() => document.querySelector('.red-h') ? document.querySelector('.red-h').innerText : '');
  ok('0U · tocando la regleta sale su ficha', /Regleta vertical 0U/i.test(fz) && /PDU B/i.test(fz), fz.replace(/\s+/g, ' '));
  await p.evaluate(() => { __V.sel = null; OndiRed.pintar(document.getElementById('box'), __H, __V); }); await p.waitForTimeout(300);
  const add = await p.$('[data-r="z0add"][data-v="der"]'); if (add) { await add.click(); await p.waitForTimeout(300); }
  const n3 = await p.evaluate(() => (__W.cabs['RK-01'].pdu0 || []).length); ok('0U · en edición se agrega una regleta vertical', n3 === 3, n3 + ' regletas');
  await p.evaluate(() => { __W.cabs['RK-01'].pdu0.pop(); delete __W.cabs['RK-01'].ports['pdu0-3']; __V.sel = null; OndiRed.pintar(document.getElementById('box'), __H, __V); });
  const rv2 = await p.evaluate(() => OndiRed.revisar(__H, ['RK-01']).L.some(x => x.k === 'fuente1')); ok('0U · la revisión sigue marcando las dos fuentes del core en una regleta', rv2);
  await p.screenshot({ path: path.join(FOTOS, '2d-atras.png') });
  ok('Ondi 2D · sin errores en la página', !errs.length, errs.slice(0, 2).join(' | ')); await p.close(); }

// relevar las conexiones de un rack armado: boca por boca, con lo que propone Ondi, tocando el puerto, sin patch cord, atrás, teclas y pegado desde Excel; en compu y en celular
async function parteRelevar(b, base) {
  const tiene = ([a, b2]) => __W.cabs['RK-01'].links.some(l => (l[0].join(':') === a && l[1].join(':') === b2) || (l[1].join(':') === a && l[0].join(':') === b2));
  for (const [W, H, tactil] of [[1300, 1000], [390, 844, true]]) {
    const errs = [], p = await pagina(b, W, H, errs, tactil), nom = 'Relevar ' + W + ' · ', toca = async sel => { if (tactil) await p.tap(sel); else await p.click(sel); await p.waitForTimeout(250); };
    await p.goto(base + '/_p/host.html#2d-ed'); await p.waitForTimeout(600);
    await toca('[data-r="relya"]'); const ya = await p.evaluate(() => __V.rel && [__V.rel.pp, __V.rel.i]); ok(nom + 'el botón «Relevar» de arriba arranca en la primera boca sin patch cord', !!ya && ya[0] === 'pa' && ya[1] === 2, JSON.stringify(ya));
    await p.screenshot({ path: path.join(FOTOS, 'relevar-barra-' + W + '.png') }); await toca('[data-r="relfin"]');
    await p.selectOption('#red-rpp', 'pa'); await p.fill('#red-rdes', '1'); await toca('[data-r="relini"]');
    const b1 = await p.evaluate(() => { const r = document.querySelector('.red-relb'), q = r && r.getBoundingClientRect(); return { hay: !!r, t: r ? r.innerText : '', dentro: !!q && q.top >= 0 && q.bottom <= innerHeight + 1 && q.left >= 0 && q.right <= innerWidth + 1, rel: document.querySelectorAll('.r-rel').length }; });
    ok(nom + 'aparece la barra con la boca 1 y se ve entera en pantalla', b1.hay && /Boca 1/.test(b1.t) && b1.dentro && b1.rel === 1, b1.t.replace(/\s+/g, ' ').slice(0, 90));
    ok(nom + 'la boca ya conectada ofrece «Dejarla así»', !!(await p.$('[data-r="relok"]')));
    await toca('[data-r="relok"]'); await toca('[data-r="relok"]');
    const s3 = await p.evaluate(() => { const x = document.querySelector('[data-r="relsug"]'); return { t: x ? x.textContent : '', sug: [...document.querySelectorAll('.r-sug')].map(g => g.dataset.rp) }; });
    ok(nom + 'en la boca 3 propone el puerto 3 del mismo switch', /puerto 3/.test(s3.t) && s3.sug[0] === 's1:p3', s3.t + ' · ' + s3.sug.join(','));
    await p.fill('#red-rdst', 'Cámara del portón'); await toca('[data-r="relsug"]');
    let r = await p.evaluate(tiene, ['pa:p3', 's1:p3']); const dst = await p.evaluate(() => (__W.cabs['RK-01'].ports.pa || {}).p3);
    ok(nom + 'un toque conecta la boca 3 al puerto 3 y anota lo del otro lado', r && dst && dst.txt === 'Cámara del portón', JSON.stringify(dst));
    await toca('[data-rp="s2:p7"]'); r = await p.evaluate(tiene, ['pa:p4', 's2:p7']);
    ok(nom + 'tocando otro puerto en el dibujo conecta la boca 4 ahí', r);
    const s5 = await p.evaluate(() => [...document.querySelectorAll('.r-sug')].map(g => g.dataset.rp).join(','));
    ok(nom + 'después propone el puerto siguiente de ese switch', s5 === 's2:p8', s5);
    if (!tactil) { await p.focus('body'); await p.keyboard.press('Enter'); await p.waitForTimeout(250); } else await toca('[data-r="relsug"]');
    r = await p.evaluate(tiene, ['pa:p5', 's2:p8']); ok(nom + (tactil ? 'toque' : 'Enter') + ' acepta lo propuesto (boca 5)', r);
    if (!tactil) { await p.keyboard.press('n'); await p.waitForTimeout(250); } else await toca('[data-r="relno"]');
    const i6 = await p.evaluate(() => __V.rel && __V.rel.i); ok(nom + '«Sin patch cord» pasa a la boca 7', i6 === 6, 'i=' + i6);
    if (!tactil) { await p.keyboard.press('Backspace'); await p.waitForTimeout(200); await p.keyboard.press('Backspace'); await p.waitForTimeout(250); } else { await toca('[data-r="relatr"]'); await toca('[data-r="relatr"]'); }
    r = await p.evaluate(tiene, ['pa:p5', 's2:p8']); const i4 = await p.evaluate(() => __V.rel && __V.rel.i);
    ok(nom + '«Atrás» dos veces vuelve a la boca 5 y saca su patch cord', !r && i4 === 4, 'i=' + i4);
    await toca('[data-rp="pb:p10"]'); const jb = await p.evaluate(() => __V.rel && [__V.rel.pp, __V.rel.i]);
    ok(nom + 'tocar una boca de otra patchera salta a esa boca', jb && jb[0] === 'pb' && jb[1] === 9, JSON.stringify(jb));
    if (!tactil) { await p.keyboard.press('Escape'); await p.waitForTimeout(250); } else await toca('[data-r="relfin"]');
    ok(nom + '«Terminar» cierra la barra', !(await p.$('.red-relb')) && !(await p.evaluate(() => __V.rel)));
    if (!tactil) {
      await p.evaluate(() => { const d = document.querySelector('.red-mas summary'); [...document.querySelectorAll('.red-mas')].forEach(x => x.open = true); });
      await p.selectOption('#red-rpp2', 'pc'); await p.selectOption('#red-rsw2', 's3'); await p.fill('#red-rpeg', '1\t1\n2\t3\n3\tSFP 1\n4\t99\n5\t—'); await toca('[data-r="relpeg"]');
      const pg = await p.evaluate(() => ({ a: window.__aviso, n: __W.cabs['RK-01'].links.filter(l => l[0][0] === 'pc' || l[1][0] === 'pc').length }));
      ok(nom + 'pegar desde Excel carga 2 conexiones y avisa de las 2 que no entran', pg.n === 2 && /2 patch cords cargados/.test(pg.a) && /No pude con 2/.test(pg.a), pg.a);
      // energía: equipo por equipo, en qué toma de qué regleta
      await p.evaluate(() => { __V.rel = null; OndiRed.pintar(document.getElementById('box'), __H, __V); }); await toca('[data-r="releini"]');
      const e1 = await p.evaluate(() => ({ eq: __V.relE && __V.relE.L[__V.relE.i], sug: (document.querySelector('[data-r="relesug"]') || {}).textContent || '', glow: !!document.querySelector('[data-it].r-releq'), t: [...document.querySelectorAll('.r-sug')].map(g => g.dataset.rp).join(',') }));
      ok(nom + 'energía: arranca en el primer equipo sin toma y propone la primera toma libre', e1.eq === 's3' && /toma 4/.test(e1.sug) && e1.glow && e1.t === 'pdu:t4', JSON.stringify(e1));
      await toca('[data-r="relesug"]'); await toca('[data-rp="pdu:t7"]');
      const e2 = await p.evaluate(() => ({ t4: (__W.cabs['RK-01'].ports.pdu.t4 || {}).pw, t7: (__W.cabs['RK-01'].ports.pdu.t7 || {}).pw, eq: __V.relE.L[__V.relE.i], ok: !!document.querySelector('[data-r="releok"]') }));
      ok(nom + 'energía: un toque a lo propuesto y otro a una toma del dibujo los anota', e2.t4 === 's3' && e2.t7 === 's4' && e2.eq === 'nv' && e2.ok, JSON.stringify(e2));
      await toca('[data-r="releok"]'); await p.keyboard.press('n'); await p.waitForTimeout(250);
      const e3 = await p.evaluate(() => ({ fin: !!document.querySelector('.red-relb.fin'), nv: (__W.cabs['RK-01'].ports['pdu0-2'].t2 || {}).pw }));
      ok(nom + 'energía: «Dejarlo así» y N llegan al final sin tocar lo que estaba', e3.fin && e3.nv === 'nv', JSON.stringify(e3));
      await toca('[data-r="releatr"]'); await toca('[data-r="relefin"]'); ok(nom + 'energía: «Atrás» y «Terminar»', !(await p.$('.red-relb')));
      await p.evaluate(() => { window.print = () => {}; const b = document.querySelector('[data-r="imp"]'); if (b) b.click(); else { __V.more = true; OndiRed.pintar(document.getElementById('box'), __H, __V); document.querySelector('[data-r="imp"]').click(); } }); await p.waitForTimeout(400);
      const ie = await p.evaluate(() => { const h = document.querySelector('.red-hoja'); const t = h ? h.innerText : ''; const r = /Energía[\s\S]*?SW-ACCESO-3/.test(t); if (h) h.remove(); return { r, hay: !!h }; });
      ok(nom + 'el informe impreso trae la tabla de energía', ie.hay && ie.r, JSON.stringify(ie));
      // planilla de conexiones: se baja (CSV con una fila por boca), y se sube un .xlsx que conecta por nombre de patchera y switch
      const [dl] = await Promise.all([p.waitForEvent('download', { timeout: 8000 }).catch(() => null), p.click('[data-r="relbaj"]')]);
      const txt = dl ? fs.readFileSync(await dl.path(), 'utf8') : ''; ok(nom + 'planilla: se baja con títulos y una fila por boca', /Patchera;Boca;Switch;Puerto/.test(txt) && /Patchera A;3;SW-ACCESO-1;3;Cámara del portón/.test(txt), txt.split('\n').slice(0, 2).join(' / '));
      await p.setInputFiles('input[data-r="relsub"]', path.join(__dirname, 'archivos', 'planilla-prueba.xlsx')); await p.waitForTimeout(800);
      const ps = await p.evaluate(() => ({ a: window.__aviso, l: __W.cabs['RK-01'].links.some(l => JSON.stringify(l) === JSON.stringify([['pc', 'p5'], ['s3', 'p7']])), d: (__W.cabs['RK-01'].ports.pc || {}).p5 }));
      ok(nom + 'planilla: el .xlsx conecta por nombre, anota lo del otro lado y avisa lo que no entra', ps.l && ps.d && ps.d.txt === 'Oficina 12' && /1 conexiones cargadas/.test(ps.a) && /No pude con 2/.test(ps.a), JSON.stringify(ps));
      // patchera de fibra fija: pasar de LC a SC y cambiar la cantidad, sin perder lo conectado; achicar dejando afuera uno en uso no se deja
      await p.evaluate(() => { __V.sel = ['ff']; __V.relE = null; __V.rel = null; OndiRed.pintar(document.getElementById('box'), __H, __V); }); await p.waitForTimeout(400);
      const f0 = await p.evaluate(() => ({ hay: !!document.querySelector('select[data-k="fcon"]'), n: [...document.querySelectorAll('select[data-k="fon"] option')].map(o => o.value).join(',') }));
      await p.selectOption('select[data-k="fcon"]', 'SC/APC'); await p.waitForTimeout(300); await p.selectOption('select[data-k="fon"]', '12'); await p.waitForTimeout(300);
      const f1 = await p.evaluate(() => { const it = __W.cabs['RK-01'].items.find(x => x.iid === 'ff'); return { con: it.con, apc: it.apc, fo: it.fo, fib: __W.cabs['RK-01'].links.filter(l => l.some(e => e[0] === 'ff')).map(l => l.map(e => e.join(':')).join('-')).join(',') }; });
      ok(nom + 'patchera de fibra: se pasa de LC a SC/APC y a 12 conectores sin perder las fibras', f0.hay && f1.con === 'SC' && f1.apc === 1 && f1.fo === 12 && f1.fib.length > 0, JSON.stringify([f0, f1]));
      await p.selectOption('select[data-k="fon"]', '4').catch(() => {}); await p.waitForTimeout(300);
      const f2 = await p.evaluate(() => ({ fo: __W.cabs['RK-01'].items.find(x => x.iid === 'ff').fo, a: window.__aviso, l: __W.cabs['RK-01'].links.filter(l => l.some(e => e[0] === 'ff')).length }));
      ok(nom + 'patchera de fibra: achicar a 4 se deja solo si no queda afuera nada en uso', f2.fo === 4 ? f2.l > 0 && !/quedan afuera/.test(f2.a || '') : /quedan afuera/.test(f2.a || ''), JSON.stringify(f2));
      // importar el mapeo de un rack (el molde de Excel de los técnicos: frente U por U y un bloque por patchera) en un rack vacío
      await p.evaluate(() => { __W.cabs['RK-MAPA'] = { cap: 42, items: [], links: [], ports: {}, name: 'Rack del mapeo' }; __V.cid = 'RK-MAPA'; __V.sel = null; __V.mapa = null; __V.mapaR = null; OndiRed.pintar(document.getElementById('box'), __H, __V); }); await p.waitForTimeout(400);
      await p.evaluate(() => { window.__snd = []; window.UTsonido = { tocar: n => window.__snd.push(n), on: () => true }; });
      { const b = await p.$('[data-r="addc"][data-v="org"]'); if (b) { await b.click(); await p.waitForTimeout(300); } const L = await p.evaluate(() => window.__snd.slice()); await p.evaluate(() => { const c = __W.cabs['RK-MAPA']; c.items = []; c.links = []; OndiRed.pintar(document.getElementById('box'), __H, __V); });
        ok(nom + 'sonido 2D · poner un equipo en el rack suena', !!b && L.includes('equipo'), JSON.stringify([!!b, L])); }
      await p.setInputFiles('input[data-r="mapasub"]', path.join(__dirname, 'archivos', 'mapeo-prueba.xlsx')); await p.waitForTimeout(900);
      const m0 = await p.evaluate(() => (document.querySelector('.red-mapa') || {}).innerText || '');
      ok(nom + 'mapeo: lee el frente, las patcheras y avisa la que está dos veces', /Frente de RACK PRUEBA: 10 equipos/.test(m0) && /2 patcheras: Patchera A, Patchera B/.test(m0) && /dos veces[^\n]*Patchera B/.test(m0), m0.replace(/\n+/g, ' | ').slice(0, 260));
      await p.click('[data-r="mapaok"]'); await p.waitForTimeout(700);
      ok(nom + 'sonido 2D · cargar el mapeo termina con «listo»', (await p.evaluate(() => window.__snd || [])).includes('listo'));
      const m1 = await p.evaluate(() => { const c = __W.cabs['RK-MAPA'], it = n => c.items.find(o => o.name === n), en = (a, b) => c.links.find(l => l[0].join(':') === a && l[1].join(':') === b), pa = it('Patchera A'), pb = it('Patchera B'), s1 = it('SW-PISO-1 48 PoE'), s2 = it('SW-PISO-2 48 PoE');
        return { u: [pa && pa.u, pb && pb.u, s1 && s1.u, s2 && s2.u, (it('UPS de prueba') || {}).u].join(','), org: c.items.filter(o => o.type === 'org').map(o => o.u).join(','), fo: (it('Patchera F.O') || {}).type, n: c.links.length,
          cord: pa && s2 ? JSON.stringify((en(pa.iid + ':p2', s2.iid + ':p12') || [])[2] || null) : '', casi: !!(pa && s1 && en(pa.iid + ':p6', s1.iid + ':p40')) && !it('SW-PISO-1 49 PoE'), dup: !!(pb && s2 && en(pb.iid + ':p2', s2.iid + ':p9')),
          dst: pa ? ((c.ports[pa.iid] || {}).p3 || {}).txt : '', nuevo: (it('SW-DEPOSITO 24') || {}).type, txt: (document.querySelector('.red-mapa') || {}).innerText || '' }; });
      ok(nom + 'mapeo: cada equipo en su U (la U 1 arriba), lo de 2U con celdas unidas y la fibra como fibra', m1.u === '6,7,3,10,12' && m1.org === '2,4,5,8,9' && m1.fo === 'pp24', JSON.stringify([m1.u, m1.org, m1.fo]));
      ok(nom + 'mapeo: hace los patch cords con largo y color, y de la patchera repetida usa la confirmada', m1.n === 7 && m1.cord === '{"m":1.5,"col":"blanco"}' && m1.dup, JSON.stringify([m1.n, m1.cord, m1.dup]));
      ok(nom + 'mapeo: «49» por «48» es el mismo switch, la patchera de telefonía queda como destino y el switch que falta se agrega', m1.casi && /Patchera 03/.test(m1.dst || '') && /Int\.183/.test(m1.dst || '') && m1.nuevo === 'sw24', JSON.stringify([m1.casi, m1.dst, m1.nuevo]));
      ok(nom + 'mapeo: informa lo que hay que revisar (equipo que no conoce, puerto repetido, puerto que no existe)', /Caja rara/.test(m1.txt) && /ya tiene cable/.test(m1.txt) && /no tiene el puerto 77/.test(m1.txt) && /lo tomé como/.test(m1.txt), m1.txt.replace(/\n+/g, ' | ').slice(0, 400));
      await p.setInputFiles('input[data-r="mapasub"]', path.join(__dirname, 'archivos', 'mapeo-prueba.xlsx')).catch(() => {}); await p.waitForTimeout(300);
      await p.evaluate(() => { __V.mapaR = null; OndiRed.pintar(document.getElementById('box'), __H, __V); }); await p.waitForTimeout(300);
      await p.setInputFiles('input[data-r="mapasub"]', path.join(__dirname, 'archivos', 'mapeo-prueba.xlsx')); await p.waitForTimeout(800); await p.click('[data-r="mapaok"]'); await p.waitForTimeout(600);
      const m2 = await p.evaluate(() => ({ n: __W.cabs['RK-MAPA'].items.length, l: __W.cabs['RK-MAPA'].links.length }));
      ok(nom + 'mapeo: subirlo dos veces no duplica equipos ni cables', m2.n === 12 && m2.l === 7, JSON.stringify(m2));
      await p.evaluate(() => { __V.cid = 'RK-01'; __V.mapaR = null; OndiRed.pintar(document.getElementById('box'), __H, __V); }); await p.waitForTimeout(300);
    }
    await p.screenshot({ path: path.join(FOTOS, 'relevar-' + W + '.png') });
    ok(nom + 'sin errores en la página', !errs.length, errs.slice(0, 2).join(' | ')); await p.close(); } }

// copiar una planta entera arriba: las paredes, recintos y puertas pasan a la planta vacía con identificadores nuevos y las puertas en su pared; los equipos no
async function parteCopiar(b, base) {
  const errs = [], p = await pagina(b, 1440, 900, errs), fr = await maqueta(p, `${base}/_p/host.html`); await p.waitForTimeout(3000);
  const r = await fr.evaluate(() => { const M = window.__maqueta, E = M.E, niv = q => +q.nivel || 0, top = 2, antes = E.piezas.length;
    // una oficina inventada en la planta 2 (vacía): recinto con puerta, una pared suelta, un escritorio y una cámara (que no se tiene que copiar)
    E.piezas.push({ id: 'prR', t: 'recinto', nivel: 2, nombre: 'Oficina', alto: 2.6, grosor: 0.15, tipo: 'maciza', color: '#eceeef', piso: 'ceramica', pts: [[20, 0], [26, 0], [26, 4], [20, 4]], huecos: [{ s: 0, a: 1, k: 'puerta' }] },
      { id: 'prP', t: 'pared', nivel: 2, alto: 2.6, grosor: 0.15, tipo: 'maciza', color: '#eceeef', pts: [[20, 6], [26, 6]] }, { id: 'prM', t: 'mueble', nivel: 2, x: 22, z: 2, r: 0 }, { id: 'prC', t: 'camara', nivel: 2, x: 21, z: 1, y: 2.4, montaje: 'techo' });
    M.armarTodo(); M.editar(true); M.cambio(); M.copiarPlanta(2, top + 1); const nuevas = E.piezas.filter(q => niv(q) === top + 1), ids = new Set(E.piezas.map(q => q.id));
    const huecos = nuevas.flatMap(q => (q.huecos || []).filter(h => h && h.acc)), bien = huecos.every(h => nuevas.some(q => q.id === h.acc)), equipos = nuevas.filter(q => q.uid || q.doc || q.t === 'rack' || q.t === 'camara').length;
    const n1 = nuevas.length; M.copiarPlanta(0, top + 1); const n2 = E.piezas.filter(q => niv(q) === top + 1).length;
    const rc = nuevas.find(q => q.t === 'recinto'); return { top, antes, n1, n2, unicos: ids.size === E.piezas.length, huecos: rc && rc.huecos ? rc.huecos.length : 0, bien, equipos, tipos: [...new Set(nuevas.map(q => q.t))].join(',') }; });
  ok('Copiar planta · la oficina se copia en la planta vacía de arriba (recinto, pared y mueble)', r.n1 === 3, `${r.n1} piezas en la planta ${r.top + 1} (${r.tipos})`);
  ok('Copiar planta · identificadores sin repetir y la puerta sigue en su pared', r.unicos && r.bien && r.huecos === 1, `${r.huecos} huecos en el recinto copiado`);
  ok('Copiar planta · no copia la cámara (los equipos van por la documentación)', r.equipos === 0);
  ok('Copiar planta · a una planta que ya tiene cosas no copia', r.n2 === r.n1);
  await p.waitForTimeout(1500); await p.screenshot({ path: path.join(FOTOS, 'copiar-planta.png') });
  const u = await fr.evaluate(() => { const M = window.__maqueta, top = Math.max(...M.E.piezas.map(q => +q.nivel || 0)); document.dispatchEvent(new KeyboardEvent('keydown', { key: 'z', ctrlKey: true, bubbles: true })); return { top, top2: Math.max(...M.E.piezas.map(q => +q.nivel || 0)) }; });
  ok('Copiar planta · Ctrl+Z la deshace de una vez', u.top2 === u.top - 1, `de la planta ${u.top} a la ${u.top2}`);
  ok('Copiar planta · sin errores', !errs.length, errs.slice(0, 2).join(' | ')); await p.close(); }

// varios conectados a la vez (16/12, se había perdido el 19/11): quién más está, la otra persona con su nombre mientras recorre,
// lo mío se manda solo mientras recorro (y «fuera» al dejar), tocar su nombre me lleva caminando al lado
async function partePresencia(b, base) {
  const errs = [], p = await pagina(b, 1440, 900, errs), fr = await maqueta(p, `${base}/_p/host.html?pres=1`); await p.waitForTimeout(2500);
  const manda = m => p.evaluate(m => window.__PRES_F(m), m);
  await manda({ t: 'lista', L: [{ id: 'u2', nombre: 'Ana' }] }); await p.waitForTimeout(150);
  const a = await fr.evaluate(() => { const c = document.querySelector('#motros'); return { vis: c && !c.hidden, txt: c && c.textContent }; });
  ok('Presencia · arriba dice quién más está mirando', a.vis && /También está acá/.test(a.txt) && /Ana/.test(a.txt) && !/recorriendo/.test(a.txt), a.txt);
  await manda({ t: 'pos', id: 'u2', nombre: 'Ana', x: 3, z: 3, y: 0, h: 1, sp: 1.2, per: 'no-existe' }); await p.waitForTimeout(2500);
  const b2 = await fr.evaluate(() => { const M = window.__maqueta, g = M.motor.scene.getObjectByProperty ? null : null, n = document.querySelector('#motrol .motro'), c = document.querySelector('#motros');
    let grupo = null; M.motor.scene.traverse(o => { if (o.userData && o.userData.otro === 'u2') grupo = o; }); let mallas = 0; if (grupo) grupo.traverse(k => { if (k.isMesh) mallas++; }); return { g: !!grupo && grupo.visible, hijos: mallas, x: grupo && +grupo.position.x.toFixed(1), n: n && n.textContent, nvis: n && !n.hidden, rec: /recorriendo/.test(c.textContent) }; });
  ok('Presencia · la otra persona aparece donde está, con su personaje (el de fábrica si no existe) y su nombre arriba', b2.g && b2.hijos > 0 && Math.abs(b2.x - 3) < 0.3 && b2.n === 'Ana' && b2.nvis && b2.rec, JSON.stringify(b2));
  const n0 = await p.evaluate(() => window.__PRES_OUT.length); await fr.evaluate(() => window.__maqueta.paseo(true)); await p.waitForTimeout(1500);
  const enviado = await p.evaluate(() => window.__PRES_OUT.slice(-1)[0]); await fr.evaluate(() => window.__maqueta.paseo(false)); await p.waitForTimeout(400);
  const ult = await p.evaluate(() => window.__PRES_OUT.slice(-1)[0]);
  ok('Presencia · mirando no se manda nada; recorriendo se manda dónde estoy y al dejar, que me fui', n0 === 0 && enviado && typeof enviado.x === 'number' && enviado.per && ult && ult.fuera === 1, JSON.stringify({ n0, enviado, ult }));
  await manda({ t: 'pos', id: 'u2', nombre: 'Ana', x: 3, z: 3, y: 0, h: 1, sp: 0 }); await p.waitForTimeout(200);
  await fr.click('#motros [data-otro="u2"]'); await p.waitForTimeout(1500);
  const c = await fr.evaluate(() => { const R = window.__maqueta.PASEO; return { on: R.on, d: Math.hypot(R.x - 3, R.z - 3) }; });
  ok('Presencia · tocar su nombre te lleva caminando al lado', c.on && c.d < 4, JSON.stringify(c)); await fr.evaluate(() => window.__maqueta.paseo(false));
  await manda({ t: 'pos', id: 'u2', fuera: 1 }); await manda({ t: 'lista', L: [] }); await p.waitForTimeout(300);
  const d = await fr.evaluate(() => { let g = 0; window.__maqueta.motor.scene.traverse(o => { if (o.userData && o.userData.otro) g++; }); return { g, chip: document.querySelector('#motros').hidden, n: document.querySelectorAll('#motrol .motro').length }; });
  ok('Presencia · cuando se va, desaparece', d.g === 0 && d.chip && d.n === 0, JSON.stringify(d));
  await p.screenshot({ path: path.join(FOTOS, 'presencia.png') });
  const p2 = await pagina(b, 1440, 900, errs), fr2 = await maqueta(p2, `${base}/_p/host.html`); await p2.waitForTimeout(2000);
  ok('Presencia · sin host.presencia no hay nada de esto', !(await fr2.$('#motros'))); await p2.close();
  ok('Presencia · sin errores', !errs.length, errs.slice(0, 2).join(' | ')); await p.close(); }

// pedir servicio desde la maqueta (16/12, se había perdido el 19/11): botón en la ficha de equipos y racks, el pedido con lo que se sabe ya escrito,
// un borrador que no se pierde si la ficha se redibuja, y sin host.ticket no hay botón
async function partePedir(b, base) {
  const errs = [], p = await pagina(b, 1440, 900, errs), fr = await maqueta(p, `${base}/_p/host.html?ticket=1`); await p.waitForTimeout(2500);
  await fr.evaluate(() => { const M = window.__maqueta; M.E.piezas.push({ id: 'cPed', t: 'camara', nombre: 'Cámara portón', x: 4, z: 4, y: 2.6, ip: '10.0.0.31' }); M.armarTodo(); M.elegir(M.E.piezas.find(q => q.id === 'cPed')); });
  await p.waitForTimeout(300); const hay = await fr.$('#minfo [data-acc="pedir"]'); ok('Pedir servicio · el botón está en la ficha de un equipo', !!hay);
  if (hay) await hay.click(); await p.waitForTimeout(200);
  const f = await fr.evaluate(() => { const t = document.querySelector('#f_ptxt'); return t && { v: t.value, foco: document.activeElement === t }; });
  ok('Pedir servicio · el pedido arranca con el nombre, el tipo y la IP del equipo, y con el cursor para escribir', !!f && /^Cámara portón \(Cámara · 10\.0\.0\.31/.test(f.v) && f.foco, f && f.v);
  await p.screenshot({ path: path.join(FOTOS, 'pedir-1440.png') });
  await fr.type('#f_ptxt', 'no se ve de noche'); await fr.evaluate(() => window.__maqueta.rehacerId('cPed')); await fr.evaluate(() => { const M = window.__maqueta; M.elegir(M.E.piezas.find(q => q.id === 'cPed')); });
  const g = await fr.evaluate(() => { const t = document.querySelector('#f_ptxt'); return t && t.value; });
  ok('Pedir servicio · si la ficha se redibuja, lo escrito sigue ahí', !!g && /no se ve de noche$/.test(g), g);
  await fr.selectOption('#f_ptipo', 'problema'); await fr.click('#minfo [type=submit]'); await p.waitForTimeout(300);
  const T = await p.evaluate(() => window.__TICKETS), form = await fr.$('#f_ptxt');
  ok('Pedir servicio · se manda con el tipo, el texto y la pieza, y se cierra', T.length === 1 && T[0].tipo === 'problema' && /no se ve de noche$/.test(T[0].texto) && T[0].pieza === 'cPed' && !form, JSON.stringify(T));
  // corto o con error: no se cierra; el rack también tiene el botón
  await fr.click('#minfo [data-acc="pedir"]'); await fr.fill('#f_ptxt', 'mal'); await fr.click('#minfo [type=submit]'); await p.waitForTimeout(150);
  const corto = await p.evaluate(() => window.__TICKETS.length); await fr.fill('#f_ptxt', 'esto falla a propósito'); await fr.click('#minfo [type=submit]'); await p.waitForTimeout(250);
  const sigue = await fr.evaluate(() => !!document.querySelector('#f_ptxt') && !document.querySelector('#minfo [type=submit]').disabled);
  ok('Pedir servicio · un texto muy corto no se manda y un error deja el pedido abierto para reintentar', corto === 1 && sigue);
  const rk = await fr.evaluate(() => { const M = window.__maqueta; M.elegir(M.E.piezas.find(q => q.t === 'rack')); return !!document.querySelector('#minfo [data-acc="pedir"]') && !document.querySelector('#f_ptxt'); });
  ok('Pedir servicio · también en un rack, y al cambiar de pieza el pedido abierto se cierra', rk);
  const p2 = await pagina(b, 1440, 900, errs), fr2 = await maqueta(p2, `${base}/_p/host.html`); await p2.waitForTimeout(2500);
  const sin = await fr2.evaluate(() => { const M = window.__maqueta; M.elegir(M.E.piezas.find(q => q.t === 'rack')); return !document.querySelector('#minfo [data-acc="pedir"]'); });
  ok('Pedir servicio · sin host.ticket no aparece', sin); await p2.close();
  ok('Pedir servicio · sin errores', !errs.length, errs.slice(0, 2).join(' | ')); await p.close(); }

// ajustes y barra rápida en la cuenta (16/12): lo que trae la app (host.prefs) gana sobre lo del equipo, salvo la calidad de imagen;
// un cambio se manda a la cuenta una sola vez, un segundo después, con la barra de esta app y sin tocar la de las otras
async function partePrefs(b, base) {
  const errs = [], p = await pagina(b, 1440, 900, errs);
  await p.addInitScript(() => { try { localStorage.setItem('motor.ajustes', JSON.stringify({ sens: 0.7, calidad: 'alta', teclas: {} })); localStorage.setItem('motor.barra.ondi', JSON.stringify([{ h: 'mano' }, null, null, null, null, null, null, null, null, null])); } catch (e) {} });
  const fr = await maqueta(p, `${base}/_p/host.html?prefs=1`); await p.waitForTimeout(2500);
  const a = await fr.evaluate(() => { const M = window.__maqueta, m = M.motor, B = M.juego.barra; return { sens: m.aj.sens, invY: m.aj.invY, per: m.aj.personaje, tecla: m.teclaDe('adelante'), cal: m.calidad(), b0: B[0] && B[0].h, b9: B[9] && B[9].h }; });
  ok('Cuenta · los ajustes de la cuenta ganan sobre los del equipo (sensibilidad, eje, personaje, tecla)', a.sens === 2.2 && a.invY === true && a.per === 'tec-m' && a.tecla === 'i', JSON.stringify(a));
  ok('Cuenta · la calidad de imagen queda la de este equipo', a.cal === 'alta', a.cal);
  ok('Cuenta · la barra rápida es la de la cuenta', a.b0 === 'pared' && a.b9 === 'maza', `${a.b0} … ${a.b9}`);
  const n0 = await p.evaluate(() => window.__PREFS_OUT.length);
  await fr.evaluate(() => { const M = window.__maqueta, m = M.motor; m.aj.sens = 1.5; m.guardarAj(); m.aj.invY = false; m.guardarAj(); M.juego.poner(2, { h: 'ventana' }); });
  await p.waitForTimeout(1600); const o = await p.evaluate(() => window.__PREFS_OUT);
  const ult = o[o.length - 1] || {};
  ok('Cuenta · al abrir no se guarda nada', n0 === 0, n0 + ' guardados');
  ok('Cuenta · tres cambios seguidos se mandan una sola vez', o.length === 1, o.length + ' veces');
  ok('Cuenta · se manda lo nuevo: ajustes y la barra de esta app, sin la calidad', ult.ajustes && ult.ajustes.sens === 1.5 && ult.ajustes.invY === false && !('calidad' in ult.ajustes) && ult.barra && ult.barra.ondi && ult.barra.ondi[2] && ult.barra.ondi[2].h === 'ventana', JSON.stringify(ult).slice(0, 160));
  ok('Cuenta · no toca la barra de las otras apps', ult.barra && Array.isArray(ult.barra.kliva) && ult.barra.kliva[0].h === 'puerta');
  ok('Cuenta · sin errores', !errs.length, errs.slice(0, 2).join(' | ')); await p.close(); }

// muebles de pared: cerca de una pared se apoyan de espaldas contra ella, sin salirse del tramo; una silla queda suelta; Alt los deja sueltos
async function parteMuebles(b, base) {
  const errs = [], p = await pagina(b, 1440, 900, errs); await p.addInitScript(() => localStorage.setItem('motor.barra.ondi', JSON.stringify([...Array(6).fill({ h: 'mano' }), { of: 'mueble:0', n: 'x' }, { h: 'gotero' }, { h: 'maza' }, { of: 'mueble:2', n: 'x' }])));
  const fr = await maqueta(p, `${base}/_p/host.html`); await p.waitForTimeout(3000);
  const r = await fr.evaluate(async () => { const M = window.__maqueta, E = M.E; E.piezas.push({ id: 'mbR', t: 'recinto', nivel: 0, nombre: 'Sala de prueba', alto: 2.6, grosor: 0.15, tipo: 'maciza', color: '#eceeef', piso: 'ceramica', pts: [[20, 0], [26, 0], [26, 5], [20, 5]] }); M.armarTodo(); M.editar(true);
    await new Promise(r => setTimeout(r, 1500));
    const esc = { id: 'x1', t: 'mueble', modelo: 'desk', nivel: 0 }, a = M.contraPared(esc, 23, 0.6), borde = M.contraPared(esc, 20.5, 0.2), silla = M.contraPared({ t: 'mueble', modelo: 'chairDesk' }, 23, 0.6), alt = M.contraPared(esc, 23, 0.6, true), lejos = M.contraPared(esc, 23, 2.5), otra = M.contraPared({ t: 'mueble', modelo: 'bookcaseOpen' }, 25.7, 3);
    // tres muebles puestos contra las paredes para la foto
    const pon = (id, modelo, x, z) => { const q = { id, t: 'mueble', modelo, nivel: 0 }, s2 = M.contraPared(q, x, z); Object.assign(q, s2 ? { x: s2.x, z: s2.z, r: s2.r } : { x, z }); E.piezas.push(q); };
    pon('mb1', 'desk', 22, 0.5); pon('mb2', 'bookcaseOpen', 25.6, 2.5); pon('mb3', 'loungeSofa', 23, 4.6); pon('mb4', 'kitchenFridge', 20.4, 3.5); M.armarTodo();
    const mv = M.motor; mv.ir && mv.ir({ tx: 23, tz: 2.5, d: 11, pitch: 1.1 }, 0); return { a, borde, silla, alt, lejos, otra }; });
  const cerca = (v, w) => Math.abs(v - w) < 0.01;
  ok('Muebles · el escritorio se apoya de espaldas contra la pared', !!r.a && cerca(r.a.x, 23) && cerca(r.a.z, 0.075 + 0.785 / 2 + 0.005) && cerca(r.a.r, 0), JSON.stringify(r.a));
  ok('Muebles · en una esquina no se mete en la pared de al lado', !!r.borde && cerca(r.borde.r, 0) && r.borde.x >= 20 + 0.075 + 1.469 / 2 - 0.001, JSON.stringify(r.borde));
  ok('Muebles · contra la pared de la derecha mira hacia adentro', !!r.otra && cerca(r.otra.x, 26 - 0.075 - 0.25 - 0.005) && cerca(Math.abs(r.otra.r), Math.PI / 2), JSON.stringify(r.otra));
  ok('Muebles · la silla, con Alt o lejos de la pared quedan sueltos', !r.silla && !r.alt && !r.lejos);
  // la barra rápida guardada con los números de orden de antes, y una maqueta con un nombre del kit viejo o de una versión más nueva
  const v = await fr.evaluate(async () => { const M = window.__maqueta, E = M.E, barra = [...document.querySelectorAll('#mbarra .mslot')].map(b => b.title), pon = (id, modelo, x) => { E.piezas.push({ id, t: 'mueble', modelo, x, z: 9 }); M.rehacerId(id); }; pon('v1', 'paneling', 20); pon('v2', 'del-futuro', 22); pon('v3', 'chairDesk', 24); for (let i = 0; i < 40 && !M.objs.get('v3').children.some(k => k.userData.mueble); i++) await new Promise(r => setTimeout(r, 250));
    const cj = id => { const g = M.objs.get(id); g.updateMatrixWorld(true); const b = new M.motor.THREE.Box3().setFromObject(g); return [b.max.x - b.min.x, b.max.y - b.min.y].map(q => Math.round(q * 100) / 100); }; M.elegir(E.piezas.find(q => q.id === 'v3')); await new Promise(r => setTimeout(r, 200)); const s = document.querySelector('#minfo select[data-k="modelo"]'), o = { barra: [barra[6], barra[9]], panel: cj('v1'), futuro: cj('v2'), silla: s && s.selectedOptions[0].textContent }; M.elegir(null); return o; });
  ok('Muebles · la barra rápida de antes sigue teniendo su escritorio y su silla', /^Escritorio/.test(v.barra[0]) && /^Silla/.test(v.barra[1]), JSON.stringify(v.barra)); ok('Muebles · un nombre del kit viejo se dibuja con su equivalente y uno desconocido queda como una caja', v.panel[0] === 1 && v.panel[1] === 1.19 && v.futuro[0] === 0.8 && /Silla/.test(v.silla || ''), JSON.stringify(v));
  // un juego de escritorio se separa en sus piezas, en el mismo lugar; y cada zona de un mueble acepta un color propio
  const w = await fr.evaluate(async () => { const M = window.__maqueta, E = M.E, esp = ms => new Promise(r => setTimeout(r, ms)); E.piezas.push({ id: 'jg', t: 'mueble', modelo: 'equipo-2', x: 26, z: 9, y: 0.74, r: 1 }); M.rehacerId('jg'); M.desarmar('jg'); const L = E.piezas.filter(q => q.conj && q.t === 'mueble'), o = { n: L.length, alto: L.every(q => q.y >= 0.74), cerca: L.every(q => Math.hypot(q.x - 26, q.z - 9) < 0.9), modelos: L.map(q => q.modelo).join() };
    M.elegir(E.piezas.find(q => q.id === 'v3')); await esp(200); const b = document.querySelector('#minfo .mzb'); if (b) { b.click(); await esp(200); const c = document.querySelector('#mmues .mcox input'); if (c) { c.value = '#aa3322'; for (const e of ['input', 'change']) c.dispatchEvent(new Event(e, { bubbles: true })); } document.querySelector('#mmues [data-x]').click(); } await esp(200); o.mat = E.piezas.find(q => q.id === 'v3').mat; M.elegir(null); return o; });
  ok('Muebles · un juego de escritorio se separa en sus piezas, sobre la misma mesa', w.n >= 5 && w.alto && w.cerca, JSON.stringify(w)); ok('Muebles · una zona acepta un color propio', /:#aa3322$/.test(Object.values(w.mat || {})[0] || ''), JSON.stringify(w.mat));
  await p.waitForTimeout(2500); await p.screenshot({ path: path.join(FOTOS, 'muebles-pared.png') });
  ok('Muebles · sin errores', !errs.length, errs.slice(0, 2).join(' | ')); await p.close(); }

// ambientes armados: un recinto se amuebla de un toque (oficina, reunión, cocina, baño, recepción); todo queda adentro y Ctrl+Z lo deshace
async function parteAmbientes(b, base) {
  const errs = [], p = await pagina(b, 1440, 900, errs), fr = await maqueta(p, `${base}/_p/host.html`); await p.waitForTimeout(3000);
  const r = await fr.evaluate(async () => { const M = window.__maqueta, E = M.E, salas = [['oficina', 20, 0], ['reunion', 28, 0], ['cocina', 20, 7], ['bano', 28, 7], ['recepcion', 36, 0]], out = {};
    for (const [k, x, z] of salas) E.piezas.push({ id: 'am' + k, t: 'recinto', nombre: k, alto: 2.6, grosor: 0.15, tipo: 'maciza', color: '#eceeef', piso: 'ceramica', pts: k === 'bano' ? [[x, z], [x + 2, z], [x + 2, z + 2.5], [x, z + 2.5]] : [[x, z], [x + 7, z], [x + 7, z + 5], [x, z + 5]] });
    M.armarTodo(); M.editar(true); M.cambio(); await new Promise(r => setTimeout(r, 1000));
    for (const [k, x, z] of salas) { const n0 = E.piezas.length; await M.amueblar(E.piezas.find(q => q.id === 'am' + k), k); const L = E.piezas.slice(n0); const w = k === 'bano' ? 2 : 7, h = k === 'bano' ? 2.5 : 5;
      out[k] = { n: L.length, adentro: L.every(q => q.x > x && q.x < x + w && q.z > z && q.z < z + h), modelos: [...new Set(L.map(q => q.modelo))].join(',') }; }
    const total = E.piezas.length; document.dispatchEvent(new KeyboardEvent('keydown', { key: 'z', ctrlKey: true, bubbles: true })); out.deshace = total - E.piezas.length;
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'y', ctrlKey: true, bubbles: true })); M.motor.ir && M.motor.ir({ tx: 28, tz: 5, d: 22, pitch: 1.15 }, 0); return out; });
  for (const k of ['oficina', 'reunion', 'cocina', 'bano', 'recepcion']) ok('Ambientes · ' + k + ': amueblado y todo adentro', r[k].n >= (k === 'bano' ? 2 : 4) && r[k].adentro, `${r[k].n} muebles (${r[k].modelos})`);
  ok('Ambientes · Ctrl+Z saca el último ambiente de una vez', r.deshace === r.recepcion.n, `${r.deshace} piezas`);
  await p.waitForTimeout(2500); await p.screenshot({ path: path.join(FOTOS, 'ambientes.png') });
  // por el menú, como lo usa la gente: clic derecho en el piso del baño → «Amueblar…» → la lista de ambientes
  const pt = await fr.evaluate(() => { const E = window.__maqueta.E, M = window.__maqueta.motor, T = M.THREE; let m = [28.5, 8.6, 0]; for (let x = 28.4; x < 29.7; x += 0.1) for (let z = 7.4; z < 9.2; z += 0.1) { const d = Math.min(...E.piezas.filter(q => q.t === 'mueble' && (q.y || 0) < 1.9).map(q => Math.hypot(q.x - x, q.z - z))); if (d > m[2]) m = [x, z, d]; } const v = new T.Vector3(m[0], 0.05, m[1]), r = M.canvas.getBoundingClientRect(); M.cam.updateMatrixWorld(); v.project(M.cam); return [r.left + (v.x + 1) / 2 * r.width, r.top + (1 - v.y) / 2 * r.height]; });
  await p.mouse.click(pt[0], pt[1], { button: 'right' }); await p.waitForTimeout(600);
  const m1 = await fr.evaluate(() => { const m = document.querySelector('#mmenu'); return m && !m.hidden ? m.innerText : ''; });
  let m2 = ''; if (/Amueblar/.test(m1)) { await fr.evaluate(() => [...document.querySelectorAll('#mmenu button')].find(b => /Amueblar/.test(b.textContent)).click()); await p.waitForTimeout(500); m2 = await fr.evaluate(() => { const m = document.querySelector('#mmenu'); return m && !m.hidden ? m.innerText : ''; }); }
  ok('Ambientes · clic derecho en un recinto ofrece «Amueblar…» con los ambientes y, si ya está amueblado, otra propuesta y otro estilo', /Oficina/.test(m2) && /Sala de reunión/.test(m2) && /Baño/.test(m2) && /Otra propuesta/.test(m2) && /Estilo industrial/.test(m2) && /Sacar estos muebles/.test(m2), (m1 + ' → ' + m2).replace(/\s+/g, ' ').slice(0, 160));
  // otra propuesta cambia el reparto y respeta lo puesto a mano; otro estilo cambia los materiales y no el reparto; se puede sacar todo; la ficha tiene el botón
  const q = await fr.evaluate(async () => { const M = window.__maqueta, E = M.E, R = E.piezas.find(q => q.id === 'amoficina'), mios = () => E.piezas.filter(q => q.amb && q.x > 20 && q.x < 27 && q.z > 0 && q.z < 5), lugar = () => mios().filter(q => q.t === 'mueble' && !q.y).map(q => [q.modelo, q.x, q.z].join()).sort().join('|'), mat = () => JSON.stringify(mios().map(q => q.mat || 0)); await M.amueblar(R, 'oficina'); const a = lugar(), n0 = mios().length, tipo = R.amb && R.amb.t; const libre = { id: 'manual', t: 'mueble', modelo: 'planta-ficus', x: 26.4, z: 4.4 }; E.piezas.push(libre); M.rehacerId('manual');
    await M.amueblar(R, 'oficina', { v: 1 }); const b = lugar(), sigue = E.piezas.includes(libre), choca = mios().some(q => q.t === 'mueble' && !q.y && Math.hypot(q.x - 26.4, q.z - 4.4) < 0.3); const m0 = mat(); await M.amueblar(R, 'oficina', { e: 'industrial', v: 1 }); const c = lugar(), m1 = mat(); M.elegir(R); await new Promise(r => setTimeout(r, 200)); const boton = !!document.querySelector('#minfo [data-acc="amueblar"]');
    // la pared de acento queda del lado de adentro: lo pintado mira al medio del ambiente
    await M.amueblar(R, 'oficina', { e: 'nordico', v: 0 }); const T3 = M.motor.THREE, V = new T3.Vector3(), N = new T3.Vector3(), pin = { p: (R.amb.p || []).length, ad: 0, af: 0 }; M.objs.get(R.id).updateMatrixWorld(true); M.objs.get(R.id).traverse(k => { if (!k.isMesh || !/^obra:(durlock|ladrillo|hormigonVisto)/.test(k.material.name || '')) return; const P = k.geometry.attributes.position, Q = k.geometry.attributes.normal; for (let i = 0; i < P.count; i++) { V.fromBufferAttribute(P, i).applyMatrix4(k.matrixWorld); N.fromBufferAttribute(Q, i).transformDirection(k.matrixWorld); if (Math.abs(N.y) < 0.1) (23.5 - V.x) * N.x + (2.5 - V.z) * N.z > 0 ? pin.ad++ : pin.af++; } });
    return { pin, tipo, n0, cambia: a !== b, sigue, choca, igual: b === c, pinta: m0 !== m1, boton }; });
  ok('Ambientes · «Otra propuesta» cambia el reparto y respeta lo puesto a mano', q.tipo === 'oficina' && q.cambia && q.sigue && !q.choca, JSON.stringify(q)); ok('Ambientes · otro estilo cambia los materiales, no el reparto', q.igual && q.pinta, JSON.stringify(q)); ok('Ambientes · el botón está en la ficha del recinto', q.boton); ok('Ambientes · la pared de acento queda pintada del lado de adentro', q.pin.p > 0 && q.pin.ad > 0 && q.pin.af === 0, JSON.stringify(q.pin));
  ok('Ambientes · sin errores', !errs.length, errs.slice(0, 2).join(' | ')); await p.close(); }

// techos a dos aguas y a una agua sobre recintos: se arman, tienen su faldón, cumbrera y hastiales, y se esconden con los techos
async function parteTechos(b, base) {
  const errs = [], p = await pagina(b, 1440, 900, errs), fr = await maqueta(p, `${base}/_p/host.html`); await p.waitForTimeout(3000);
  const r = await fr.evaluate(async () => { const M = window.__maqueta, E = M.E, R = (id, techo, x, pend) => ({ id, t: 'recinto', nombre: id, alto: 2.6, grosor: 0.15, tipo: 'maciza', color: '#eceeef', piso: 'ceramica', techo, pend, pts: [[x, 0], [x + 8, 0], [x + 8, 5], [x, 5]] });
    E.piezas.push(R('tDos', 'dos', 20), R('tCh', 'dosch', 30, 35), R('tUna', 'una', 40)); M.armarTodo(); await new Promise(r => setTimeout(r, 800));
    const info = id => { const g = M.objs.get(id); let n = 0, top = 0; g.updateMatrixWorld(true); g.traverse(o => { if (o.isMesh && o.userData.techo) { n++; const bb = new M.motor.THREE.Box3().setFromObject(o); top = Math.max(top, bb.max.y); } }); return { n, top: Math.round(top * 100) / 100 }; };
    M.motor.ir && M.motor.ir({ tx: 34, tz: 2.5, d: 30, pitch: 0.7, yaw: 0.6 }, 0); return { dos: info('tDos'), ch: info('tCh'), una: info('tUna') }; });
  ok('Techos · a dos aguas de tejas: faldones, cumbrera y hastiales, más alto que las paredes', r.dos.n >= 5 && r.dos.top > 3.5 && r.dos.top < 4.2, JSON.stringify(r.dos));
  ok('Techos · con más pendiente queda más alto', r.ch.top > r.dos.top + 0.5, JSON.stringify(r.ch));
  ok('Techos · a una agua: un faldón y hastiales', r.una.n >= 3 && r.una.top > 3, JSON.stringify(r.una));
  await p.waitForTimeout(2500); await p.screenshot({ path: path.join(FOTOS, 'techos.png') });
  ok('Techos · sin errores', !errs.length, errs.slice(0, 2).join(' | ')); await p.close(); }

// vehículos (17/12, «que se vean más reales, como Tesla»): pintura con barniz, vidrio que espeja, sombra de apoyo, luces que siguen a la hora y camión con vidrios y luces propios
async function parteAutos(b, base) {
  const errs = [], p = await pagina(b, 1440, 900, errs), fr = await maqueta(p, `${base}/_p/host.html`); await p.waitForTimeout(2500);
  const r = await fr.evaluate(async () => { const M = window.__maqueta, E = M.E, esperar = ms => new Promise(r => setTimeout(r, ms));
    E.piezas.push({ id: 'aVan', t: 'vehiculo', modelo: 'fiorino', color: '#f2f4f5', luces: true, x: 60, z: 0, r: 0 }, { id: 'aCam', t: 'camion', carga: '#c2415b', cabina: '#2f6fd6', x: 60, z: 20, r: 0 }); M.armarTodo();
    let mats = {}; for (let i = 0; i < 60 && !mats.pintura; i++) { await esperar(250); mats = {}; M.objs.get('aVan').traverse(o => { if (o.isMesh) for (const m of [].concat(o.material)) mats[m.name || m.type] = m; }); }
    const faro = () => mats.faro ? +mats.faro.color.r.toFixed(2) : -1, sombra = []; M.objs.get('aVan').traverse(o => { if (o.isMesh && o.userData.noPica && o.material.transparent && o.material.map) sombra.push(o); });
    M.motor.ponerHora('dia'); await esperar(400); const fDia = faro(); M.motor.ponerHora('noche'); await esperar(1500); mats = {}; M.objs.get('aVan').traverse(o => { if (o.isMesh) for (const m of [].concat(o.material)) mats[m.name || m.type] = m; }); const fNoche = faro();
    const cam = {}; M.objs.get('aCam').traverse(o => { if (o.isMesh) cam[o.material.name || o.material.type] = (cam[o.material.name || o.material.type] || 0) + 1; });
    M.motor.ponerHora('dia'); M.motor.ir && M.motor.ir({ tx: 60, tz: 8, d: 26, pitch: 0.45, yaw: 0.7 }, 0);
    return { pintura: mats.pintura ? [mats.pintura.type, mats.pintura.clearcoat] : null, vidrio: mats.vidrio ? mats.vidrio.type : null, sombra: sombra.length, fDia, fNoche, cam }; });
  ok('Vehículos · la pintura lleva barniz y el vidrio espeja (materiales físicos)', r.pintura && r.pintura[0] === 'MeshPhysicalMaterial' && r.pintura[1] > 0.5 && r.vidrio === 'MeshPhysicalMaterial', JSON.stringify(r));
  ok('Vehículos · tienen sombra de apoyo', r.sombra >= 1, 'sombras: ' + r.sombra);
  ok('Vehículos · con las luces prendidas, de noche los faros brillan más que de día', r.fDia > 0 && r.fNoche > r.fDia, `día ${r.fDia} · noche ${r.fNoche}`);
  ok('Vehículos · el camión tiene vidrios y luces propios', r.cam.vidrio >= 1 && (r.cam.lucesA >= 1 || r.cam.luces >= 1), JSON.stringify(r.cam));
  await p.waitForTimeout(2500); await p.screenshot({ path: path.join(FOTOS, 'autos.png') });
  ok('Vehículos · sin errores', !errs.length, errs.slice(0, 2).join(' | ')); await p.close(); }

// plano en PDF: se lee la primera página con pdf.js y queda como plano de la planta (antes pedía pasarlo a imagen)
async function partePlanoPdf(b, base) {
  const errs = [], p = await pagina(b, 1440, 900, errs), fr = await maqueta(p, `${base}/_p/host.html`); await p.waitForTimeout(3000);
  const r = await fr.evaluate(async () => { const M = window.__maqueta;
    // un PDF mínimo armado acá: una hoja apaisada con el contorno de un local y una pared al medio (dos páginas, para ver el aviso)
    const pag = '0.15 w 40 40 m 800 40 l 800 550 l 40 550 l h S 420 40 m 420 550 l S', objs = ['<< /Type /Catalog /Pages 2 0 R >>', '<< /Type /Pages /Kids [3 0 R 5 0 R] /Count 2 >>', '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 842 595] /Contents 4 0 R >>', `<< /Length ${pag.length} >>\nstream\n${pag}\nendstream`, '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 842 595] /Contents 4 0 R >>'];
    let t = '%PDF-1.4\n'; const off = []; objs.forEach((o, i) => { off.push(t.length); t += `${i + 1} 0 obj\n${o}\nendobj\n`; }); const x = t.length; t += `xref\n0 ${objs.length + 1}\n0000000000 65535 f \n` + off.map(o => String(o).padStart(10, '0') + ' 00000 n \n').join('') + `trailer\n<< /Size ${objs.length + 1} /Root 1 0 R >>\nstartxref\n${x}\n%%EOF`;
    const f = new File([t], 'Plano del local.pdf', { type: 'application/pdf' }), antes = M.E.piezas.filter(q => q.t === 'plano').length; M.editar(true); await M.subirPlano(f); await new Promise(r => setTimeout(r, 2500));
    const pl = M.E.piezas.filter(q => q.t === 'plano'), q = pl[pl.length - 1]; return { n: pl.length - antes, img: q && String(q.img || '').slice(0, 15), aspecto: q && q.aspecto, nombre: q && q.nombre, toast: (document.querySelector('.mtoast, #mtoast, [role="status"]') || {}).textContent || '' }; });
  ok('Plano PDF · un plano en PDF queda como plano de la planta', r.n === 1 && /^data:image/.test(r.img || ''), JSON.stringify(r).slice(0, 200));
  ok('Plano PDF · respeta la hoja apaisada', r.aspecto > 0.65 && r.aspecto < 0.75, 'alto/ancho ' + r.aspecto);
  await p.screenshot({ path: path.join(FOTOS, 'plano-pdf.png') });
  ok('Plano PDF · sin errores', !errs.length, errs.slice(0, 2).join(' | ')); await p.close(); }

// planta 2D recta (T): lente cerrado desde más lejos y mirando derecho para abajo; al inclinar vuelve sola
async function partePlanta2d(b, base) {
  const errs = [], p = await pagina(b, 1440, 900, errs), fr = await maqueta(p, `${base}/_p/host.html`); await p.waitForTimeout(3000);
  const a = await fr.evaluate(async () => { const M = window.__maqueta.motor, f0 = M.cam.fov; document.querySelector('#bplano').click(); await new Promise(r => setTimeout(r, 1400)); return { f0, fov: M.cam.fov, pitch: M.C.pitch, on: document.querySelector('#bplano').getAttribute('aria-pressed') }; });
  ok('Planta 2D · T deja la cámara derecho para abajo con lente cerrado', a.on === 'true' && a.fov < 10 && a.pitch > 1.55, JSON.stringify(a));
  await p.screenshot({ path: path.join(FOTOS, 'planta-2d.png') });
  const c = await fr.evaluate(async () => { const M = window.__maqueta.motor; M.C.pitch = 0.8; M.dirty = true; await new Promise(r => setTimeout(r, 600)); return { fov: M.cam.fov, on: document.querySelector('#bplano').getAttribute('aria-pressed'), d: M.C.d }; });
  ok('Planta 2D · al inclinar la vista vuelve sola al lente normal', c.on === 'false' && c.fov === a.f0, JSON.stringify(c));
  ok('Planta 2D · sin errores', !errs.length, errs.slice(0, 2).join(' | ')); await p.close(); }

// el rack se ve: desde la cámara, lo primero que se toca camino al centro del rack es el rack (nada de paredes, muebles ni el muñeco en el medio)
const seVe = () => { const M = window.__maqueta.motor, I = window.__maqueta._ins._estado(), T = M.THREE; if (!I) return { ok: false, det: 'sin inspector' };
  M.cam.updateMatrixWorld(); const c = M.cam.position.clone(), t = I.caja.getCenter(new T.Vector3()), d = t.clone().sub(c), L = d.length(), r = new T.Raycaster(c, d.normalize(), 0, L + 1); r.camera = M.cam;
  const vis = o => { for (let n = o; n; n = n.parent) if (!n.visible) return false; return true; }, de = o => { for (let n = o; n; n = n.parent) if (n === I.g) return true; return false; };
  const h = r.intersectObjects(M.scene.children, true).find(x => x.object.isMesh && vis(x.object) && !(x.object.material && x.object.material.opacity < 0.3)); return { ok: !!h && de(h.object), det: h ? (de(h.object) ? 'el rack' : 'lo tapa ' + (h.object.name || h.object.type)) : 'nada' }; };

async function parteInspector(b, base) {
  for (const [W, H, tema, tactil] of [[1440, 900, 'claro'], [1024, 700, 'oscuro'], [390, 844, 'claro', true]]) {
    const errs = [], p = await pagina(b, W, H, errs, tactil), nom = `Inspector ${W}×${H} ${tema}`;
    const fr = await maqueta(p, `${base}/_p/host.html?tema=${tema}&abrir=1`);
    await fr.waitForFunction(() => window.__maqueta._ins.on(), null, { timeout: 60000 }).catch(() => {}); await p.waitForTimeout(7000);
    const abierto = await fr.evaluate(() => window.__maqueta._ins.on()); ok(nom + ' · se abre el rack', abierto); if (!abierto) { await p.close(); continue; }
    const e = await fr.evaluate(() => { const n = window.__maqueta._ins._estado().eqs.length, L = [...document.querySelectorAll('.ins-etq')], fuera = L.filter(x => { const r = x.getBoundingClientRect(); return r.top < -1 || r.bottom > innerHeight + 1 || r.left < -1 || r.right > innerWidth + 1; });
      const R = L.map(x => x.getBoundingClientRect()); let pisa = 0; for (let i = 0; i < R.length; i++) for (let j = i + 1; j < R.length; j++) { const a = R[i], c = R[j], ix = Math.min(a.right, c.right) - Math.max(a.left, c.left), iy = Math.min(a.bottom, c.bottom) - Math.max(a.top, c.top); if (ix > 2 && iy > 2) pisa++; }
      const u0 = document.querySelector('#insRiel .ins-u span'); return { n, et: L.length, fuera: fuera.length, pisa, u0: u0 ? u0.textContent : '' }; });
    ok(nom + ' · una etiqueta por equipo', e.et === e.n, `${e.et} etiquetas, ${e.n} equipos`);
    ok(nom + ' · todas las etiquetas entran en pantalla', e.fuera === 0, e.fuera + ' afuera');
    ok(nom + ' · las etiquetas no se pisan entre sí', e.pisa === 0, e.pisa + ' pares encimados');
    ok(nom + ' · el riel arranca en la U42', /^U42\b/.test(e.u0), e.u0);
    const v = await fr.evaluate(seVe); ok(nom + ' · el rack se ve (las paredes de la sala no lo tapan)', v.ok, v.det);
    if (W === 1440) { const pz = await fr.evaluate(() => { const M = window.__maqueta.motor, T = M.THREE, I = window.__maqueta._ins._estado(), c = I.caja.getCenter(new T.Vector3()), r = new T.Raycaster(new T.Vector3(c.x, 0.5, c.z), new T.Vector3(0, -1, 0));
        const h = r.intersectObjects(M.scene.children, true).filter(x => x.object.isMesh && x.point.y < 0.4); let deRack = false; for (let n = h[0] && h[0].object; n; n = n.parent) if (n === I.g) deRack = true;
        let z0 = 0; I.g.traverse(o => { if (o.userData.pdu0) z0++; }); return { deRack, y: h[0] ? h[0].point.y : null, z0 }; });
      ok(nom + ' · el piso del rack queda encima del piso del edificio', pz.deRack && pz.y > 0.1, 'primer toque a ' + (pz.y == null ? '—' : pz.y.toFixed(3)) + ' m, ' + (pz.deRack ? 'del rack' : 'no es del rack'));
      ok(nom + ' · las regletas verticales 0U están en el 3D', pz.z0 === 2, pz.z0 + ' regletas'); }
    await p.screenshot({ path: path.join(FOTOS, `inspector-${W}-${tema}.png`) });
    ok(nom + ' · sin errores en la página', !errs.length, errs.slice(0, 2).join(' | ')); await p.close(); } }

// conectar en el 3D: Editar → Conectar, se tocan dos bocas libres en la pantalla y queda el patch cord; deshacer lo saca; «Sacar el cable» también
async function parteConectar(b, base) {
  const errs = [], p = await pagina(b, 1440, 900, errs), fr = await maqueta(p, `${base}/_p/host.html?abrir=1`);
  await fr.waitForFunction(() => window.__maqueta._ins.on(), null, { timeout: 60000 }); await p.waitForTimeout(6000);
  await fr.evaluate(() => { const b = document.querySelector('[data-a="camara"], .ins-cams [data-cam="frente"]'); if (b) b.click(); }); await p.waitForTimeout(1500);
  const hay = await fr.evaluate(() => { const b = document.querySelector('[data-a="conectar"]'); return !!b && !b.hidden; }); ok('Conectar · el botón está en el inspector', hay); if (!hay) { await p.close(); return; }
  await fr.click('[data-a="conectar"]'); await p.waitForTimeout(800);
  const pts = await fr.evaluate(() => { const I = window.__maqueta._ins._estado(), M = window.__maqueta.motor, T = M.THREE, mk = I.con.mk, m = new T.Matrix4(), v = new T.Vector3(), r = M.canvas.getBoundingClientRect();
    const scr = k => { const i = I.con.keys.indexOf(k); if (i < 0) return null; mk.getMatrixAt(i, m); v.setFromMatrixPosition(m); mk.parent.localToWorld(v); v.project(M.cam); return [r.left + (v.x + 1) / 2 * r.width, r.top + (1 - v.y) / 2 * r.height]; };
    const libres = I.con.keys.filter(k => !I.con.U.has(k)); return { n: I.con.keys.length, a: 's1:p6', b: 'pa:p6', pa: scr('s1:p6'), pb: scr('pa:p6'), libres: libres.length }; });
  ok('Conectar · se marcan las bocas', pts.n > 50 && !!pts.pa && !!pts.pb, pts.n + ' bocas, ' + pts.libres + ' libres');
  if (!pts.pa || !pts.pb) { await p.close(); return; }
  await p.mouse.click(pts.pa[0], pts.pa[1]); await p.waitForTimeout(500); await p.mouse.click(pts.pb[0], pts.pb[1]); await p.waitForTimeout(2500);
  const tiene = () => p.evaluate(() => __W.cabs['RK-01'].links.some(l => (l[0][0] === 's1' && l[0][1] === 'p6' && l[1][0] === 'pa' && l[1][1] === 'p6') || (l[1][0] === 's1' && l[1][1] === 'p6' && l[0][0] === 'pa' && l[0][1] === 'p6')));
  ok('Conectar · tocando las dos bocas queda el patch cord guardado', await tiene());
  const verde = await fr.evaluate(() => { const I = window.__maqueta._ins._estado(); return !!(I.con && I.con.on && I.con.U && I.con.U.has('s1:p6')); });
  ok('Conectar · el 3D se rearma y la boca queda marcada con cable', verde);
  await p.screenshot({ path: path.join(FOTOS, 'conectar.png') });
  await fr.evaluate(() => document.querySelector('[data-a="deshacer"]').click()); await p.waitForTimeout(1500);
  ok('Conectar · deshacer saca el patch cord', !(await tiene()));
  await fr.evaluate(() => document.querySelector('[data-a="rehacer"]').click()); await p.waitForTimeout(1500);
  ok('Conectar · rehacer lo vuelve a poner', await tiene());
  const pts2 = await fr.evaluate(() => { const I = window.__maqueta._ins._estado(), M = window.__maqueta.motor, T = M.THREE, mk = I.con.mk, m = new T.Matrix4(), v = new T.Vector3(), r = M.canvas.getBoundingClientRect(), i = I.con.keys.indexOf('s1:p6'); mk.getMatrixAt(i, m); v.setFromMatrixPosition(m); mk.parent.localToWorld(v); v.project(M.cam); return [r.left + (v.x + 1) / 2 * r.width, r.top + (1 - v.y) / 2 * r.height]; });
  await p.mouse.click(pts2[0], pts2[1]); await p.waitForTimeout(500);
  const btn = await fr.$('[data-a="con-sacar"]'); ok('Conectar · una boca con cable ofrece «Sacar el cable»', !!btn);
  if (btn) { await btn.click(); await p.waitForTimeout(2000); ok('Conectar · «Sacar el cable» lo saca', !(await tiene())); }
  const mal = await fr.evaluate(() => { const I = window.__maqueta._ins._estado(); const f = I.con.keys.find(k => /:f\d/.test(k)), c = I.con.keys.find(k => /:p\d/.test(k) && !I.con.U.has(k)); return [f, c]; });
  if (mal[0] && mal[1]) { const r = await fr.evaluate(([f, c]) => { const I = window.__maqueta._ins._estado(); return window.parent.__ondiMaqueta.conectar('RK-01', f.split(':'), c.split(':')); }, mal); ok('Conectar · no deja unir fibra con cobre', typeof r === 'string', String(r)); }
  // relevar de corrido en 3D: de una boca de patchera a un puerto del switch → queda elegida la boca siguiente y se propone el puerto siguiente
  const pos = k => fr.evaluate(k => { const I = window.__maqueta._ins._estado(), M = window.__maqueta.motor, T = M.THREE, mk = I.con.mk, m = new T.Matrix4(), v = new T.Vector3(), r = M.canvas.getBoundingClientRect(), i = I.con.keys.indexOf(k); if (i < 0) return null; mk.getMatrixAt(i, m); v.setFromMatrixPosition(m); mk.parent.localToWorld(v); M.cam.updateMatrixWorld(); v.project(M.cam); return [r.left + (v.x + 1) / 2 * r.width, r.top + (1 - v.y) / 2 * r.height]; }, k);
  const tieneL = (a, b2) => p.evaluate(([a, b2]) => __W.cabs['RK-01'].links.some(l => (l[0].join(':') === a && l[1].join(':') === b2) || (l[1].join(':') === a && l[0].join(':') === b2)), [a, b2]);
  { const A = await pos('pa:p7'), B = await pos('s1:p7'); if (A && B) { await p.mouse.click(A[0], A[1]); await p.waitForTimeout(400); await p.mouse.click(B[0], B[1]); await p.waitForTimeout(2500); }
    const st = await fr.evaluate(() => { const C = window.__maqueta._ins._estado().con; return { A: C.A, sug: C.sug, btn: (document.querySelector('[data-a="con-sug"]') || {}).textContent || '' }; });
    ok('Relevar 3D · después de la boca 7 queda elegida la 8 y propone el puerto 8', (await tieneL('pa:p7', 's1:p7')) && st.A === 'pa:p8' && st.sug === 's1:p8', JSON.stringify(st));
    const sb = await fr.$('[data-a="con-sug"]'); if (sb) { await sb.click(); await p.waitForTimeout(2500); }
    const st2 = await fr.evaluate(() => window.__maqueta._ins._estado().con.A); ok('Relevar 3D · el botón de lo propuesto conecta la 8 y pasa a la 9', (await tieneL('pa:p8', 's1:p8')) && st2 === 'pa:p9', st2);
    const sl = await fr.$('[data-a="con-salta"]'); if (sl) { await sl.click(); await p.waitForTimeout(500); }
    const st3 = await fr.evaluate(() => window.__maqueta._ins._estado().con.A); ok('Relevar 3D · «Sin cable» pasa a la 10 sin conectar', st3 === 'pa:p10' && !(await tieneL('pa:p9', 's1:p9')), st3);
    await p.screenshot({ path: path.join(FOTOS, 'relevar-3d.png') });
    ok('Relevar 3D · el botón dice «Listo» mientras se releva', !!(await fr.$('[data-a="con-fin"]')));
    await fr.evaluate(() => { const C = window.__maqueta._ins._estado().con; C.A = null; C.sug = null; C.seguir = false; }); }
  // arrastrar (Christian, 9/12: «porque no me deja agarrar y arrastrar?»): de una boca libre a otra tira el cable; desde una verde lleva esa punta; misma patchera no
  const arrastrar = async (k0, k1) => { const A = await pos(k0), B = await pos(k1); if (!A || !B) return false; await p.mouse.move(A[0], A[1]); await p.mouse.down(); for (let i = 1; i <= 8; i++) await p.mouse.move(A[0] + (B[0] - A[0]) * i / 8, A[1] + (B[1] - A[1]) * i / 8); await p.waitForTimeout(150); await p.mouse.up(); await p.waitForTimeout(2500); return true; };
  // sonidos al editar (Christian, 12/12): se anota qué suena sin dejar de sonar
  const snd0 = await fr.evaluate(() => { if (!window.UTsonido) return false; const t = window.UTsonido.tocar; window.__snd = []; window.UTsonido.tocar = (n, k) => { window.__snd.push(n); t(n, k); }; return true; });
  await arrastrar('pa:p12', 's1:p12'); ok('Arrastrar 3D · de una boca libre a un puerto tira el patch cord', await tieneL('pa:p12', 's1:p12'));
  await arrastrar('s1:p12', 's1:p20'); ok('Arrastrar 3D · arrastrar la punta verde la lleva a otro puerto', (await tieneL('pa:p12', 's1:p20')) && !(await tieneL('pa:p12', 's1:p12')), (await fr.evaluate(() => (document.querySelector('.ins-aviso') || {}).textContent || '')) + ' | ' + (await p.evaluate(() => JSON.stringify(__W.cabs['RK-01'].links.filter(l => JSON.stringify(l).includes('p12') || JSON.stringify(l).includes('p14'))))));
  await arrastrar('pa:p13', 'pa:p15'); ok('Arrastrar 3D · no une dos bocas de la misma patchera', !(await tieneL('pa:p13', 'pa:p15')));
  { const A = await pos('pa:p16'), B = await pos('pa:p12'); if (A && B) { await p.mouse.click(A[0], A[1]); await p.waitForTimeout(400); await p.mouse.click(B[0], B[1]); await p.waitForTimeout(800); }
    const st = await fr.evaluate(() => ({ A: window.__maqueta._ins._estado().con.A, sacar: !!document.querySelector('[data-a="con-sacar"]') }));
    ok('Borrar 3D · con una boca elegida, tocar una verde la elige y ofrece «Sacar el cable»', st.A === 'pa:p12' && st.sacar && (await tieneL('pa:p12', 's1:p20')), JSON.stringify(st));
    const bs = await fr.$('[data-a="con-sacar"]'); if (bs) { await bs.click(); await p.waitForTimeout(2500); } ok('Borrar 3D · «Sacar el cable» lo saca', !(await tieneL('pa:p12', 's1:p20'))); }
  { const L = await fr.evaluate(() => window.__snd || []); ok('Sonido 3D · suena al enchufar, al rechazar y al sacar un patch cord, y hay interruptor', snd0 && L.includes('cable') && L.includes('no') && L.includes('saca') && !!(await fr.$('input[data-snd]')), JSON.stringify(L)); }
  await fr.evaluate(() => { const C = window.__maqueta._ins._estado().con; C.A = null; C.sug = null; C.seguir = false; });
  // zoom: la rueda acerca hacia la boca que está bajo el puntero y la deja en el mismo lugar de la pantalla; doble toque en una boca la encuadra de cerca
  const scrK = k => fr.evaluate(k => { const I = window.__maqueta._ins._estado(), M = window.__maqueta.motor, T = M.THREE, mk = I.con.mk, m = new T.Matrix4(), v = new T.Vector3(), r = M.canvas.getBoundingClientRect(), i = I.con.keys.indexOf(k); mk.getMatrixAt(i, m); v.setFromMatrixPosition(m); mk.parent.localToWorld(v); M.cam.updateMatrixWorld(); v.project(M.cam); return [r.left + (v.x + 1) / 2 * r.width, r.top + (1 - v.y) / 2 * r.height]; }, k);
  const zb = await scrK('pb:p2'); await p.mouse.dblclick(zb[0], zb[1]); await p.waitForTimeout(1500);
  const d3 = await fr.evaluate(() => window.__maqueta.motor.C.d); ok('Zoom · doble toque en una boca la encuadra de cerca', Math.abs(d3 - 0.32) < 0.05, d3.toFixed(2) + ' m');
  await fr.evaluate(() => { const b = document.querySelector('.ins-cams [data-cam="frente"]'); if (b) b.click(); }); await p.waitForTimeout(1500);
  const z0 = await scrK('s2:p3'), d0 = await fr.evaluate(() => window.__maqueta.motor.C.d); await p.mouse.move(z0[0], z0[1]);
  for (let i = 0; i < 12; i++) { await p.mouse.wheel(0, -400); await p.waitForTimeout(120); } await p.waitForTimeout(800);
  const z1 = await scrK('s2:p3'), d1 = await fr.evaluate(() => window.__maqueta.motor.C.d), corr = Math.hypot(z1[0] - z0[0], z1[1] - z0[1]);
  ok('Zoom · la rueda se acerca hasta pocos centímetros', d1 < 0.25, `de ${d0.toFixed(2)} m a ${d1.toFixed(2)} m`);
  ok('Zoom · la boca bajo el puntero queda en su lugar', corr < 40, Math.round(corr) + ' px');
  await p.screenshot({ path: path.join(FOTOS, 'zoom-boca.png') });
  ok('Conectar · sin errores en la página', !errs.length, errs.slice(0, 2).join(' | ')); await p.close(); }

// Herramientas de Ondi beta (12/12): Ondi Wifi y Ondi Cámaras van adentro en un iframe que no se recarga cuando Ondi se vuelve a dibujar
async function parteHerr(b, base) {
  const errs = [], p = await b.newPage({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1, reducedMotion: 'reduce', locale: 'es-UY' });
  p.on('pageerror', e => errs.push(String(e).slice(0, 300))); p.on('console', m => { if (m.type() === 'error' && !/fonts\.g|ERR_|404|favicon|loopback|127\.0\.0\.1:4780/.test(m.text())) errs.push(m.text().slice(0, 300)); });   // Ondi Scanner no está abierto en la prueba
  await p.route(/^https?:\/\/(?!127\.0\.0\.1)/, r => r.abort());
  await p.route(/\/ondi\/beta\/(index\.html)?(\?.*)?$/, async r => { const res = await r.fetch(), L = (await res.text()).split('\n'), i = L.findIndex((x, j) => j > 2000 && x.startsWith('})();'));   // deja tocar S y render desde la prueba
    L.splice(i, 0, 'window.__S = S; window.__render = render; window.__SB = SB; window.__maqPrefs = maqPrefs;'); r.fulfill({ response: res, body: L.join('\n') }); });
  await p.goto(base + '/ondi/beta/'); await p.waitForFunction(() => window.__S && window.__render, null, { timeout: 20000 });
  const ver = t => p.evaluate(t => { const S = window.__S, ctx = { key: 'o1', kind: 'org', role: 'owner', name: 'Unity Tech', id: 'o1' }; S.auth = null; S.user = { id: 'u1', email: 'demo@ejemplo.com' }; S.ctxs = [ctx]; S.ctx = ctx; S.sites = []; S.falta = ''; S.modal = null; S.view = 'herr'; S.htab = t; window.__render(); }, t);
  await ver('camaras'); await p.waitForTimeout(300);
  const f0 = await p.evaluate(() => { const f = document.querySelector('#hfr'); return f && { src: f.getAttribute('src'), h: f.getBoundingClientRect().height, t: f.title, d: f.dataset.h, tabs: [...document.querySelectorAll('[data-htab]')].map(x => x.textContent.trim()).join(',') }; });
  ok('Herramientas · Ondi Cámaras va adentro con ?en=ondi y el tema, y ocupa el alto', !!f0 && /^\.\.\/herr(-beta)?\/camaras\/\?en=ondi&tema=(claro|oscuro)$/.test(f0.src) && f0.h > 450 && f0.t === 'Ondi Cámaras' && f0.tabs === 'Escaneo de red,Wifi,Cámaras', JSON.stringify(f0));
  const fr = await (await p.waitForSelector('#hfr')).contentFrame(); await fr.waitForFunction(() => window.__camaras && window.__camaras.P, null, { timeout: 30000 }).catch(() => {});
  await fr.evaluate(() => { window.__sigue = 1; }).catch(() => {});
  await p.evaluate(() => window.__render()); await p.evaluate(() => window.__render()); await p.waitForTimeout(300);
  const fr2 = await (await p.$('#hfr')).contentFrame(), sigue = fr2 && await fr2.evaluate(() => window.__sigue === 1 && !!(window.__camaras && window.__camaras.P)).catch(() => false);
  ok('Herramientas · cuando Ondi se vuelve a dibujar, la herramienta no se recarga', !!sigue);
  await p.evaluate(() => { document.documentElement.dataset.theme = 'dark'; }); await p.waitForTimeout(400);
  const tema = fr2 && await fr2.evaluate(() => document.documentElement.getAttribute('data-theme')).catch(() => null);
  ok('Herramientas · el modo noche de Ondi pasa a la herramienta', tema === 'dark', String(tema));
  await p.screenshot({ path: path.join(FOTOS, 'herramientas-camaras.png') });
  // guardar, listar y abrir en Ondi, y sumar equipos al cliente: la herramienta pide por postMessage y Ondi contesta (base de mentira en memoria)
  await p.evaluate(() => { const S = window.__S; S.ctx.org = 'o1'; S.sites = [{ id: 's1', org_id: 'o1', name: 'Depósito Norte' }, { id: 's2', org_id: 'o1', name: 'Oficina Centro' }];
    const T = window.__T = { ondi_estudios: [], ondi_equipos: [] }; let n = 0;
    window.__SB.from = tabla => { const q = { t: tabla, f: [], op: 'sel', row: null };
      const fin = () => { let L = T[q.t].filter(r => q.f.every(([k, v]) => r[k] === v));
        if (q.op === 'ins') { const r = Object.assign({ id: 'e' + (++n), updated_at: new Date().toISOString() }, q.row); T[q.t].push(r); L = [r]; }
        if (q.op === 'upd') { L.forEach(r => Object.assign(r, q.row)); }
        return L.map(r => Object.assign({}, r, { mini: r.data && r.data.mini })); };
      const api = { insert: r => { q.op = 'ins'; q.row = r; return api; }, update: r => { q.op = 'upd'; q.row = r; return api; }, select: () => api, eq: (k, v) => { q.f.push([k, v]); return api; }, order: () => api, limit: () => api,
        single: async () => ({ data: fin()[0], error: null }), maybeSingle: async () => ({ data: fin()[0] || null, error: null }), then: (ok, mal) => Promise.resolve({ data: fin(), error: null }).then(ok, mal) };
      return api; }; });
  const pedir = async (m, alDialogo) => { const r = fr2.evaluate(m => new Promise(res => { const f = e => { if (e.data && e.data.ondi && e.data.ondi !== m.ondi + '_') { removeEventListener('message', f); res(e.data); } }; addEventListener('message', f); parent.postMessage(m, location.origin); setTimeout(() => res({ ondi: 'sin respuesta' }), 8000); }), m);
    if (alDialogo) { await p.waitForSelector('dialog.hdlg[open]', { timeout: 5000 }).catch(() => {}); await alDialogo(); } return r; };
  const g1 = await pedir({ ondi: 'guardar', tipo: 'camaras', id: null, nombre: 'Depósito, primera versión', datos: { camaras: [1, 2] }, mini: null }, async () => { await p.fill('dialog.hdlg input[name="n"]', 'Depósito, renombrado'); await p.selectOption('dialog.hdlg select', 's1', { force: true }); await p.click('dialog.hdlg button[value="si"]'); });
  const ls = await pedir({ ondi: 'lista', tipo: 'camaras' });
  const ab = await pedir({ ondi: 'abrir', id: g1.id });
  const g2 = await pedir({ ondi: 'guardar', tipo: 'camaras', id: g1.id, nombre: 'Depósito, segunda versión', datos: { camaras: [1, 2, 3] }, mini: null });
  const cant = await p.evaluate(() => window.__T.ondi_estudios.length);
  ok('Herramientas · guardar en Ondi con el cliente, listar, abrir y volver a guardar encima', g1.ondi === 'guardado' && g1.cliente === 'Depósito Norte' && g1.nombre === 'Depósito, renombrado' && ls.items && ls.items.length === 1 && ab.ondi === 'abrir' && ab.datos && ab.datos.camaras.length === 2 && g2.ondi === 'guardado' && g2.id === g1.id && g2.nombre === 'Depósito, segunda versión' && cant === 1, JSON.stringify({ g1, n: ls.items && ls.items.length, g2, cant }).slice(0, 220));
  const cn = await pedir({ ondi: 'guardar', tipo: 'camaras', id: null, nombre: 'otro', datos: {}, mini: null }, async () => { await p.click('dialog.hdlg button[value="no"]'); });
  const sm = await pedir({ ondi: 'sumar', equipos: [{ ip: '10.0.0.21', mac: '00:11:22:33:44:55', fab: 'Hikvision', tipo: 'camara', nombre: 'Cámara portón' }, { ip: '10.0.0.1', fab: 'MikroTik', tipo: 'router' }] }, async () => { await p.selectOption('dialog.hdlg select', 's2', { force: true }); await p.click('dialog.hdlg button[value="si"]'); });
  const eqs = await p.evaluate(() => window.__T.ondi_equipos.map(r => [r.site_id, r.marca, r.tipo, r.ip].join('|')));
  ok('Herramientas · cancelar no guarda, y sumar equipos los agrega al cliente elegido con marca y tipo', cn.cancelado === true && sm.ondi === 'sumado' && sm.cliente === 'Oficina Centro' && eqs.join(',') === 's2|hikvision|camara|10.0.0.21,s2|mikrotik|router|10.0.0.1', JSON.stringify({ cn, sm, eqs }).slice(0, 220));
  await ver('calor'); await p.waitForTimeout(300);
  const w = await p.evaluate(() => ({ d: (document.querySelector('#hfr') || {}).dataset ? document.querySelector('#hfr').dataset.h : null, src: document.querySelector('#hfr') && document.querySelector('#hfr').getAttribute('src'), t: window.__S.htab }));
  ok('Herramientas · el mapa de calor de antes (#v/herr/calor) abre Ondi Wifi', w.d === 'wifi' && w.t === 'wifi' && /^\.\.\/herr(-beta)?\/wifi\/\?en=ondi&tema=oscuro$/.test(w.src || ''), JSON.stringify(w));
  await ver('escaneo'); await p.waitForTimeout(600);
  const e = await p.evaluate(() => { const f = document.querySelector('#hfr'); return { src: f && f.getAttribute('src'), t: f && f.title, baj: (document.querySelector('.hprod-baj') || {}).getAttribute && document.querySelector('.hprod-baj').getAttribute('href'), mherr: document.querySelector('#main').classList.contains('mherr') }; });
  const fe = await (await p.waitForSelector('#hfr')).contentFrame(); const listo = fe && await fe.waitForFunction(() => document.querySelector('#tabla, table, .tabla, main'), null, { timeout: 15000 }).then(() => true).catch(() => false);
  ok('Herramientas · Escaneo de red es la herramienta nueva de Ondi Scanner adentro, y «Usala sin internet» lleva a su descarga', /^\.\.\/herr(-beta)?\/escaneo\/\?en=ondi&tema=(claro|oscuro)$/.test(e.src || '') && e.t === 'Ondi Scanner' && e.baj === '../scanner/#bajar' && e.mherr && listo, JSON.stringify(e));
  // Equipos → el lugar del equipo lleva a la maqueta con el equipo elegido (16/12; se había perdido con el pase del 19/11)
  { const r = await p.evaluate(async () => { const S = window.__S, st = { id: 's1', org_id: 'o1', name: 'Depósito Norte', data: {} }; S.sites = [st]; window.__T = window.__T || {}; window.__T.ondi_maquetas = []; window.__T.ondi_sites = []; window.__T.ondi_equipos = window.__T.ondi_equipos || []; const ch0 = window.__SB.channel; window.__SB.channel = undefined; const f0 = window.__SB.from; window.__SB.from = t => { if (!window.__T[t]) window.__T[t] = []; return f0(t); };
      S.eq = S.eq || {}; S.man = S.man || {}; S.maqExt = S.maqExt || {}; S.eq[st.id] = { list: [{ id: 'd1', mac: 'aa:bb', marca: 'unifi', nombre: 'Switch core', estado: 'online', tipo: 'switch' }, { id: 'd2', mac: 'cc:dd', marca: 'unifi', nombre: 'AP pasillo', estado: 'online', tipo: 'ap' }], errs: [], at: new Date().toISOString() };
      S.man[st.id] = []; S.maqExt[st.id] = [{ uid: 'unifi:aa:bb', id: 'sw1', lugar: 'Sala técnica' }]; S.view = 'site'; S.site = st; S.tab = 'equipos'; window.__render(); await new Promise(r => setTimeout(r, 200));
      const bs = [...document.querySelectorAll('[data-do="eqver"]')]; const out = { n: bs.length, id: bs[0] && bs[0].dataset.id, txt: bs[0] && bs[0].textContent.trim(), sin: [...document.querySelectorAll('td .muted')].some(x => x.textContent === 'Sin ubicar') };
      if (bs[0]) bs[0].click(); await new Promise(r => setTimeout(r, 1500)); out.tab = S.tab; out.ir = window.__ondiMaqueta && window.__ondiMaqueta.ir; out.frame = !!document.querySelector('#maqframe');
      S.view = 'herr'; S.site = null; window.__SB.channel = ch0; window.__render(); return out; });
    ok('Herramientas · en Equipos, el lugar de un equipo ubicado lleva a la maqueta con ese equipo elegido', r.n === 1 && r.id === 'sw1' && r.txt === 'Sala técnica' && r.sin && r.tab === 'maqueta' && r.ir === 'sw1' && r.frame, JSON.stringify(r)); }
  // la maqueta guarda los ajustes y la barra en la cuenta (user_metadata.motor_prefs); en la demostración, no
  { const r = await p.evaluate(async () => { const S = window.__S, SB = window.__SB, va = [], orig = SB.auth.updateUser; SB.auth.updateUser = async d => { va.push(d); return { data: { user: S.user }, error: null }; };
      S.demo = false; S.user = { id: 'u1', email: 'demo@ejemplo.com', user_metadata: { name: 'Prueba', motor_prefs: { v: 1, ajustes: { sens: 1.8 } } } };
      const P = window.__maqPrefs(), leido = P && P.leer(); P.guardar({ v: 1, ajustes: { sens: 1.1 } }); P.guardar({ v: 1, ajustes: { sens: 1.3 } }); await new Promise(r => setTimeout(r, 700));
      S.demo = true; const enDemo = window.__maqPrefs(); S.demo = false; SB.auth.updateUser = orig;
      return { leido: leido && leido.ajustes.sens, n: va.length, dato: va[0] && va[0].data && va[0].data.motor_prefs && va[0].data.motor_prefs.ajustes.sens, local: S.user.user_metadata.motor_prefs.ajustes.sens, enDemo }; });
    ok('Herramientas · la maqueta lee los ajustes de la cuenta y los guarda una vez en user_metadata', r.leido === 1.8 && r.n === 1 && r.dato === 1.3 && r.local === 1.3, JSON.stringify(r));
    ok('Herramientas · en la demostración no hay cuenta: no guarda', r.enDemo === null); }
  ok('Herramientas · sin errores en la página', !errs.length, errs.slice(0, 3).join(' | '));
  await p.close();
  // en inglés: las pestañas y la franja de la herramienta salen traducidas (diccionario de Ondi beta)
  const p2 = await b.newPage({ viewport: { width: 1440, height: 900 }, locale: 'en-US' }); await p2.route(/^https?:\/\/(?!127\.0\.0\.1)/, r => r.abort());
  await p2.route(/\/ondi\/beta\/(index\.html)?(\?.*)?$/, async r => { const res = await r.fetch(), L = (await res.text()).split('\n'), i = L.findIndex((x, j) => j > 2000 && x.startsWith('})();')); L.splice(i, 0, 'window.__S = S; window.__render = render;'); r.fulfill({ response: res, body: L.join('\n') }); });
  await p2.goto(base + '/ondi/beta/?idioma=en');   // desde el 18/12 arranca en español aunque el navegador esté en inglés: el inglés se elige await p2.waitForFunction(() => window.__S && window.__render, null, { timeout: 20000 });
  await p2.evaluate(() => { const S = window.__S, ctx = { key: 'o1', kind: 'org', role: 'owner', name: 'Unity Tech', id: 'o1' }; S.auth = null; S.user = { id: 'u1', email: 'demo@ejemplo.com' }; S.ctxs = [ctx]; S.ctx = ctx; S.sites = []; S.falta = ''; S.view = 'herr'; S.htab = 'camaras'; window.__render(); }); await p2.waitForTimeout(800);
  const en = await p2.evaluate(() => ({ tabs: [...document.querySelectorAll('[data-htab]')].map(x => x.textContent.trim()).join(','), d: (document.querySelector('.hprod-t p') || {}).textContent || '', b: (document.querySelector('.hprod-baj') || {}).textContent || '' }));
  ok('Herramientas · en inglés las pestañas y la franja salen traducidas', en.tabs === 'Network scan,Wi-Fi,Cameras' && /^Design the CCTV/.test(en.d) && /Use it offline/.test(en.b), JSON.stringify(en).slice(0, 200));
  await p2.evaluate(() => { window.__S.htab = 'escaneo'; window.__render(); }); await p2.waitForTimeout(800);
  const en2 = await p2.evaluate(() => ((document.querySelector('.hprod-t p') || {}).textContent || '').replace(/\s+/g, ' '));
  ok('Herramientas · en inglés Ondi Scanner también sale traducido', /^Scan the customer's network/.test(en2) && !/Recorré/.test(en2), en2.slice(0, 160));
  await p2.close(); }

async function partePaseo(b, base) {
  const errs = [], p = await pagina(b, 1440, 900, errs), fr = await maqueta(p, `${base}/_p/host.html`); await p.waitForTimeout(5000);
  const esp = ms => p.waitForTimeout(ms), cam = () => fr.evaluate(() => { const c = window.__maqueta.motor.cam.position; return [c.x, c.y, c.z]; });
  await fr.evaluate(() => { const L = window.parent.__LUG; window.__maqueta.paseo(true, L.adentroSala); }); await esp(3500);
  const a = await fr.evaluate(() => { const M = window.__maqueta, R = M.PASEO, L = window.parent.__LUG; return { on: R.on, av: !!R.g, puerta: M.fisica.choca(...L.puertaSala), pl: Object.keys(M.objs.get('EDI').userData.puertasPl || {}).length }; });
  ok('Paseo · arranca con el muñeco', a.on && a.av);
  ok('Paseo · las puertas del plano quedan anotadas', a.pl >= 4, a.pl + ' puertas');
  ok('Paseo · la puerta cerrada de la sala no se atraviesa', a.puerta === true);
  await fr.evaluate(() => window.__maqueta.inspeccionar('RK-01')); await esp(2500);
  const P = []; for (let i = 0; i < 6; i++) { P.push(await cam()); await esp(200); } const mueve = Math.max(...P.map(q => Math.hypot(q[0] - P[0][0], q[1] - P[0][1], q[2] - P[0][2])));
  const b2 = await fr.evaluate(() => { const R = window.__maqueta.PASEO; return { pausa: !!R.pausa, oculto: !!R.g && !R.g.visible }; });
  ok('Paseo → rack · la cámara queda quieta en el rack', mueve < 1e-3, 'se movió ' + mueve.toFixed(4) + ' m');
  ok('Paseo → rack · el paseo queda en pausa y el muñeco escondido', b2.pausa && b2.oculto);
  const v = await fr.evaluate(seVe); ok('Paseo → rack · el rack se ve', v.ok, v.det);
  await p.screenshot({ path: path.join(FOTOS, 'paseo-rack.png') });
  await fr.evaluate(() => window.__maqueta._ins.cerrar()); await esp(2500);
  const c = await fr.evaluate(() => { const R = window.__maqueta.PASEO; return { on: R.on, pausa: !!R.pausa, ve: !!R.g && R.g.visible }; });
  ok('Rack → paseo · se sigue caminando desde el mismo lugar', c.on && !c.pausa && c.ve);
  await p.screenshot({ path: path.join(FOTOS, 'paseo-vuelta.png') });
  ok('Paseo · sin errores en la página', !errs.length, errs.slice(0, 2).join(' | ')); await p.close(); }

// construir (22/12): pintar, techos, curva, plataforma, borrar arrastrando, medidas que se tocan, grilla y «Mis construcciones», todo con el mouse (o el dedo) como lo haría una persona
async function parteConstruir(b, base) { const errs = [], p = await pagina(b, 1440, 900, errs), fr = await maqueta(p, base + '/_p/host.html#3d'), esp = ms => p.waitForTimeout(ms), k = async t => { await p.keyboard.press(t); await esp(250); };
  const cargar = (L, cam) => fr.evaluate(([L, cam]) => { const M = window.__maqueta; M.cargar({ v: 1, nombre: 'Construir', piezas: [{ id: 'ter', t: 'terreno', mat: 'pasto', pts: [[-40, -40], [40, -40], [40, 40], [-40, 40]] }, ...L] }); return new Promise(r => setTimeout(() => { Object.assign(M.motor.C, { tx: 0, tz: 0, ty: 0, d: 22, yaw: 0.3, pitch: 0.95, ...cam }); M.motor.dirty = true; setTimeout(r, 400); }, 300)); }, [L, cam || {}]);
  const pant = (x, y, z) => fr.evaluate(([x, y, z]) => { const M = window.__maqueta.motor, v = new M.THREE.Vector3(x, y, z).project(M.cam), r = document.querySelector('canvas').getBoundingClientRect(); return [r.left + (v.x + 1) / 2 * r.width, r.top + (1 - v.y) / 2 * r.height]; }, [x, y, z]);
  const clic = async (x, y, z, m = []) => { const [X, Y] = await pant(x, y, z); for (const q of m) await p.keyboard.down(q); await p.mouse.move(X - 3, Y); await p.mouse.move(X, Y); await esp(120); await p.mouse.down(); await p.mouse.up(); for (const q of m) await p.keyboard.up(q); await esp(300); };
  const arr = async (A, B, m = []) => { const a = await pant(...A), c = await pant(...B); for (const q of m) await p.keyboard.down(q); await p.mouse.move(...a); await p.mouse.down(); for (let i = 1; i <= 6; i++) await p.mouse.move(a[0] + (c[0] - a[0]) * i / 6, a[1] + (c[1] - a[1]) * i / 6); await esp(120); await p.mouse.up(); for (const q of m) await p.keyboard.up(q); await esp(300); };
  const E = () => fr.evaluate(() => window.__maqueta.snapshot().escena.piezas), pz = async id => (await E()).find(q => q.id === id), elegir = id => fr.evaluate(id => { const M = window.__maqueta; M.elegir(M.E.piezas.find(q => q.id === id)); }, id), mat = async id => { await fr.click(`#mpin [data-m="${id}"]`); await esp(150); };
  const man = f => fr.evaluate(f => { let r = null; window.__maqueta.motor.scene.traverse(o => { const u = o.userData; if (o.isMesh && u.mx === f[0] && (f[1] == null || u.cm === f[1]) && (f[2] == null || u.lado === f[2])) r = o.position.toArray(); }); return r; }, f), tira = async (f, dx, dy) => { const m = await man(f); if (!m) return false; const a = await pant(...m); await p.mouse.move(...a); await p.mouse.down(); for (let i = 1; i <= 6; i++) await p.mouse.move(a[0] + dx * i / 6, a[1] + dy * i / 6); await esp(120); await p.mouse.up(); await esp(400); return true; };
  // pintar: dos ambientes con un tabique suelto en el medio
  const casa = [{ id: 'r', t: 'recinto', pts: [[-4, -3], [4, -3], [4, 3], [-4, 3]] }, { id: 'm', t: 'pared', pts: [[0, -3], [0, 3]] }];
  await cargar(casa, { pitch: 0.6 }); await fr.click('#bedit'); await esp(400); await k('z'); await mat('ladrillo'); const [px, py] = await pant(2, 1.4, 3.08); await p.mouse.move(px, py); await esp(300);
  const pv = await fr.evaluate(() => [!!window.__maqueta.E.piezas.find(q => q.id === 'r')._pinta, JSON.stringify(window.__maqueta.snapshot()).includes('_pinta')]); ok('Pintar · al pasar por encima se ve, y la vista previa no se guarda', pv[0] && !pv[1], JSON.stringify(pv));
  await clic(2, 1.4, 3.08); let r = await pz('r'); ok('Pintar · un toque pinta la fachada de ese lado, entera, y solo por fuera', JSON.stringify(r.lados) === '{"2":{"caras":{"b":[{"m":"ladrillo"}]}}}', JSON.stringify(r.lados));
  await clic(2, 1.4, 3.08, ['Shift']); r = await pz('r'); ok('Pintar · Mayús pinta toda la fachada', [0, 1, 2, 3].every(i => r.lados[i].caras.b[0].m === 'ladrillo' && !r.lados[i].caras.a), JSON.stringify(r.lados));
  await mat('azulejo'); await clic(-2, 1.5, -2.9, ['Shift']); r = await pz('r'); let m = await pz('m'); ok('Pintar · Mayús adentro pinta ese ambiente y no el de al lado', r.lados[0].caras.a[0].h === 4 && r.lados[2].caras.a[0].d === 4 && r.lados[3].caras.a[0].m === 'azulejo' && !r.lados[1].caras.a && !!(m.lados && m.lados[0].caras.a) && !m.lados[0].caras.b, JSON.stringify([r.lados, m.lados]));
  await k('Control+z'); r = await pz('r'); m = await pz('m'); ok('Pintar · un solo Ctrl+Z vuelve todo el ambiente', !m.lados && !r.lados[3].caras.a);
  await k('z'); await clic(2, 1.4, 3.08, ['Alt']); ok('Pintar · Alt copia el material', (await fr.evaluate(() => JSON.parse(localStorage.getItem('motor.pintura')).m)) === 'ladrillo'); await fr.evaluate(() => { Object.assign(window.__maqueta.motor.C, { pitch: 1.3 }); window.__maqueta.motor.dirty = true; }); await esp(300);
  await mat('flotante'); await clic(2, 0.05, 0); await mat('granza'); await clic(6, 0, 1); const pis = [(await pz('r')).piso, (await pz('ter')).mat]; ok('Pintar · pisos y terreno', pis.join() === 'ob:flotante,ob:granza', pis.join()); await p.screenshot({ path: path.join(FOTOS, 'construir-pintar.png') });
  // techos
  await cargar([{ id: 'r', t: 'recinto', pts: [[1, -3], [7, -3], [7, 2], [1, 2]] }, { id: 'a', t: 'pared', pts: [[-8, -3], [-2, -3]] }, { id: 'b', t: 'pared', pts: [[-2, -3], [-2, 2], [-8, 2], [-8, -3]] }]); await k('Tab'); await fr.fill('#mcq', 'techo a cuatro'); await esp(300); await fr.click('#mcl [data-of="her:tcu"]'); await clic(4, 0, 0); r = await pz('r'); ok('Techo · se elige la forma y se toca el recinto', r.techo === 'cuatro' && r.alero === 0.4, JSON.stringify([r.techo, r.alero]));
  const fl = await tira(['techo'], 0, -50); r = await pz('r'); ok('Techo · la flecha de arriba cambia la pendiente', fl && r.pend > 27, 'pend ' + r.pend);
  await fr.evaluate(() => window.__maqueta.herramienta('techo')); await esp(200); await clic(-5, 0, 0); let te = (await E()).find(q => q.t === 'techo'); ok('Techo · también adentro de paredes sueltas que cierran', !!te && te.pts.length === 4, JSON.stringify(te || 0));
  await fr.evaluate(() => window.__maqueta.empezar({ t: 'claraboya' })); await esp(400); await clic(3, 3.2, 0.6); await esp(400); const cl = (await E()).find(q => q.t === 'claraboya'); ok('Claraboya · se apoya en el techo que se toca y lo abre', !!cl && cl.y > 2.6 && !!cl.inc, JSON.stringify(cl || 0)); await p.screenshot({ path: path.join(FOTOS, 'construir-techos.png') });
  const L = await fr.evaluate(async () => { const T = await import('/motor/beta/' + [...performance.getEntriesByType('resource')].map(q => q.name).find(n => /motor\/beta\/techos\.js/.test(n)).split('/beta/')[1]), P = [[0, 0], [10, 0], [10, 4], [5, 4], [5, 9], [0, 9]], C = T.cuerpos({ techo: 'dos', alero: 0 }, P, 3); let mal = 0; for (let x = 0.3; x < 10; x += 0.37) for (let z = 0.3; z < 9; z += 0.37) { const ad = z < 4 || x < 5, h = T.alturaEn(C, x, z); if (ad ? !h || h.y < 2.95 : !!h && Math.min(x - 5, z - 4) > 0.12) mal++; } return [C.length, mal]; }); ok('Techo · una planta en L queda toda cubierta y nada más', L[0] === 2 && L[1] === 0, JSON.stringify(L));
  // borrar, curva, media, plataforma
  await cargar([{ id: 'r', t: 'recinto', pts: [[-4, -3], [4, -3], [4, 3], [-4, 3]], huecos: [{ s: 2, a: 1, k: 'puerta' }] }, { id: 'c', t: 'cerco', pts: [[-10, 6], [10, 6]] }]); await k('b'); await arr([-1, 0, -3], [1, 0, -3], ['Control']); await arr([-3, 0, 6], [2, 0, 6], ['Control']); let P = await E(); r = P.find(q => q.id === 'r'); const ce = P.filter(q => q.t === 'cerco');
  ok('Borrar · Ctrl + arrastrar abre un tramo del recinto y la puerta de enfrente queda en su lugar', r.pts.length === 6 && r.lados[1].tipo === 'sin' && r.huecos[0].s === 4 && r.huecos[0].a === 1, JSON.stringify([r.pts, r.lados, r.huecos])); ok('Borrar · un cerco queda en dos', ce.length === 2 && ce[0].pts[1][0] === -3 && ce[1].pts[0][0] === 2, JSON.stringify(ce.map(q => q.pts)));
  const op = async t => { await fr.click(`#mopc button:has-text("${t}")`); await esp(200); }; await op('Media pared'); await arr([-9, 0, -3], [-9, 0, 3]); await op('Curva'); await arr([6, 0, -4], [6, 0, 2]); P = await E(); const me = P.find(q => q.tipo === 'media'), cu = P.find(q => q.lados && q.lados[0] && q.lados[0].curva); ok('Pared · media y curva', !!me && !!cu, JSON.stringify([me && me.pts, cu && cu.lados]));
  const c0 = cu.lados[0].curva, ti = await tira(['curva'], 60, 0); ok('Pared curva · la manija del medio la curva', ti && Math.abs(((await pz(cu.id)).lados || { 0: {} })[0].curva || 0) !== Math.abs(c0), `${c0} → ${JSON.stringify((await pz(cu.id)).lados)}`);
  await k('n'); await op('Plataforma'); await arr([-3, 0, -8], [3, 0, -5]); P = await E(); const pl = P.find(q => q.plat); ok('Plataforma · se arrastra como un recinto', !!pl && pl.plat === 0.6, JSON.stringify(pl || 0));
  await fr.evaluate(() => { const M = window.__maqueta; M.E.piezas.push({ id: 'cj', t: 'mueble', modelo: 'desk', x: 0, z: -6.5 }); M.rehacerId('cj'); }); const pa = await fr.evaluate(async () => { const M = window.__maqueta; M.editar(false); await M.paseo(true, [-1.5, -6.5]); await new Promise(r => setTimeout(r, 900)); const y = M.PASEO.y; await M.paseo(false); M.editar(true); return y; }); ok('Plataforma · se camina por arriba', Math.abs(pa - 0.645) < 0.06, 'y ' + pa); const yy = await fr.evaluate(() => window.__maqueta.objs.get('cj').position.y); ok('Plataforma · lo que se pone encima se apoya arriba', Math.abs(yy - 0.645) < 0.01, 'y ' + yy); await p.screenshot({ path: path.join(FOTOS, 'construir-paredes.png') });
  // medidas
  await cargar([{ id: 'mo', t: 'modulo', x: 0, z: 0, ancho: 4, fondo: 3 }, { id: 'es', t: 'mueble', modelo: 'desk', x: 6, z: 3 }, { id: 'pi', t: 'pilar', x: -5, z: 0 }]); await elegir('mo'); await esp(400); await tira(['medida', 'ancho', 1], 70, 20); let o = await pz('mo'); ok('Medidas · se estira un costado y el de enfrente queda quieto', o.ancho > 4.4 && Math.abs(o.x - o.ancho / 2 + 2) < 0.02, JSON.stringify(o));
  await fr.click('#mmeds button:has-text("Fondo")'); await esp(150); await p.keyboard.type('5,35'); await k('Enter'); o = await pz('mo'); ok('Medidas · tocar el número deja escribir el justo', o.fondo === 5.35, 'fondo ' + o.fondo); await elegir('pi'); await esp(400); const a0 = await tira(['alto', 'alto'], 0, -50); ok('Medidas · la flecha de arriba cambia el alto', a0 && (await pz('pi')).alto > 2.6, 'alto ' + (await pz('pi')).alto); await fr.evaluate(() => { Object.assign(window.__maqueta.motor.C, { tx: 3, tz: 1 }); window.__maqueta.motor.dirty = true; }); await elegir('es'); await esp(400); await tira(['medida', 'ancho', -1], -40, -10); ok('Medidas · los muebles también se estiran', (await pz('es')).ancho > 1.5, 'ancho ' + (await pz('es')).ancho); await p.screenshot({ path: path.join(FOTOS, 'construir-medidas.png') });
  // grilla y mis construcciones
  await k('b'); await op('10 cm'); await arr([-6.1, 0, 5.1], [-2.3, 0, 5.1]); await k('Enter'); o = (await E()).find(q => q.t === 'pared'); ok('Grilla · de a 10 cm', !!o && o.pts.every(q => q.every(v => Math.abs(v * 10 - Math.round(v * 10)) < 1e-6)) && o.pts.some(q => q.some(v => Math.abs(v * 4 - Math.round(v * 4)) > 0.01)), JSON.stringify(o && o.pts)); await op('25 cm'); await k('Escape');
  await cargar([{ id: 'r', t: 'recinto', nombre: 'Oficina', techo: 'dosch', alero: 0.4, pts: [[-4, -3], [2, -3], [2, 2], [-4, 2]] }, { id: 'd', t: 'mueble', modelo: 'desk', x: -2, z: -2 }, { id: 'cam', t: 'camara', x: -3, z: 1, uid: 'xx', ip: '10.0.0.9' }]); await elegir('r'); const [gx, gy] = await pant(-1, 0.05, 0.5); await p.mouse.click(gx, gy, { button: 'right' }); await esp(300); await fr.click('#mmenu button:has-text("Guardar como construcción")'); await esp(300); await p.keyboard.press('Control+A'); await p.keyboard.type('Oficina chica'); await k('Enter'); await esp(400);
  const g = await fr.evaluate(() => JSON.parse(localStorage.getItem('motor.construcciones') || '[]')); ok('Mis construcciones · se guarda con lo que tiene adentro y sin datos del cliente', g.length === 1 && g[0].n === 'Oficina chica' && g[0].L.length === 3 && !/uid|10\.0/.test(JSON.stringify(g[0].L)), JSON.stringify(g.map(q => [q.n, q.L.length])));
  await cargar([]); await k('Tab'); await fr.click('#mfams [data-f="mias"]'); await fr.click('#mcl [data-of^="mia:"]'); await esp(300); await p.mouse.move(...await pant(3, 0, 0)); await k('r'); await clic(3, 0, 0); P = (await E()).filter(q => q.id !== 'ter'); ok('Mis construcciones · se pone en otra maqueta, girada', P.length === 3 && P.find(q => q.t === 'recinto').techo === 'dosch' && Math.abs(P.find(q => q.t === 'mueble').r - Math.PI / 2) < 0.01, JSON.stringify(P.map(q => q.t))); await k('Control+z'); ok('Mis construcciones · un solo Ctrl+Z la saca', (await E()).length === 1);
  await fr.evaluate(() => localStorage.removeItem('motor.construcciones')); ok('Construir · sin errores', !errs.length, errs.slice(0, 2).join(' | ')); await p.close();
  // tamaños y noche: los paneles nuevos entran en la pantalla y no se pisan con la barra
  for (const [W, H, tema] of [[820, 1180, 'oscuro'], [390, 844, 'claro']]) { const er = [], q = await pagina(b, W, H, er, true), f2 = await maqueta(q, `${base}/_p/host.html?tema=${tema}#3d`); await q.waitForTimeout(800); await f2.evaluate(L => { const M = window.__maqueta; M.cargar({ v: 1, nombre: 'Chico', piezas: L }); }, casa); await q.waitForTimeout(500); await f2.tap('#bedit'); await q.waitForTimeout(300); await f2.tap('#mtool [data-h="pintar"]'); await q.waitForTimeout(1200);
    const en = sel => f2.evaluate(sel => { const x = document.querySelector(sel), r = x.getBoundingClientRect(), t = document.querySelector('#mtool').getBoundingClientRect(); return !x.hidden && r.left >= -1 && r.right <= innerWidth + 1 && r.top >= 0 && r.bottom <= t.top + 1; }, sel); const v1 = await en('#mpin'); await q.screenshot({ path: path.join(FOTOS, `construir-${W}.png`) }); await f2.tap('#mpin [data-m="ladrillo"]'); const c = await f2.evaluate(() => { const M = window.__maqueta.motor; Object.assign(M.C, { tx: 0, tz: 2, d: 26, yaw: 0, pitch: 0.6 }); M.dirty = true; return new Promise(r => setTimeout(() => { const v = new M.THREE.Vector3(1, 1.6, 3.08).project(M.cam); r([(v.x + 1) / 2 * innerWidth, (1 - v.y) / 2 * innerHeight]); }, 500)); }); await q.touchscreen.tap(...c); await q.waitForTimeout(400); const pin = await f2.evaluate(() => JSON.stringify(window.__maqueta.E.piezas.find(x => x.id === 'r').lados || 0));
    await f2.evaluate(() => window.__maqueta.herramienta('pared')); await q.waitForTimeout(300); const v2 = await en('#mopc'); await q.screenshot({ path: path.join(FOTOS, `construir-${W}-pared.png`) }); ok(`Construir · ${W} ${tema}: los paneles entran y con el dedo se pinta`, v1 && v2 && /ladrillo/.test(pin) && !er.length, JSON.stringify([v1, v2, pin, er.slice(0, 1)])); await q.close(); } }

// puertas: al ponerlas manda la pared que se toca (no el piso de atrás), cancelar no deja huecos, y una puerta común pasa a tener control en el mismo lugar
async function partePuertas(b, base) { const errs = [], p = await pagina(b, 1300, 850, errs), fr = await maqueta(p, base + '/_p/host.html#3d'), esp = ms => p.waitForTimeout(ms);
  await fr.evaluate(() => { const M = window.__maqueta; M.cargar({ v: 1, nombre: 'Puertas', piezas: [{ id: 'ter', t: 'terreno', mat: 'pasto', pts: [[-20, -20], [20, -20], [20, 20], [-20, 20]] }, { id: 'pa', t: 'pared', alto: 3, pts: [[-6, 0], [6, 0]], huecos: [{ s: 0, a: 1.5, k: 'puerta' }] }, { id: 'pb', t: 'pared', alto: 3, pts: [[-6, -2.5], [6, -2.5]] }] }); Object.assign(M.motor.C, { tx: 0, tz: 0, d: 14, yaw: 0, pitch: 0.6 }); M.motor.dirty = true; }); await esp(1200);
  await fr.click('#bedit').catch(() => {}); await esp(500);
  const pant = (x, y, z) => fr.evaluate(([x, y, z]) => { const M = window.__maqueta.motor, v = new M.THREE.Vector3(x, y, z).project(M.cam), r = document.querySelector('canvas').getBoundingClientRect(); return [r.left + (v.x + 1) / 2 * r.width, r.top + (1 - v.y) / 2 * r.height]; }, [x, y, z]);
  const est = () => fr.evaluate(() => { const E = window.__maqueta.E, H = id => ((E.piezas.find(q => q.id === id) || {}).huecos || []); return { acc: E.piezas.filter(q => q.t === 'acceso').map(q => ({ id: q.id, x: q.x, z: q.z, m: q.enMuro, cer: q.cerradura, boton: q.boton, rot: q.rotulo })), pa: H('pa').map(h => h.k + (h.acc ? '*' : '')), pb: H('pb').length }; });
  const [X, Y] = await pant(2, 2.4, 0), poner = async () => { await fr.evaluate(() => window.__maqueta.empezar({ t: 'acceso', clase: 'puerta' })); for (const k of [-20, -10, 0]) { await p.mouse.move(X + k, Y); await esp(150); } };
  await poner(); let e = await est(); ok('Puertas · se engancha en la pared que se toca', e.acc.length === 1 && e.acc[0].m && Math.abs(e.acc[0].z) < 0.05 && e.pb === 0, JSON.stringify(e));
  await p.keyboard.press('Escape'); await esp(400); e = await est(); ok('Puertas · cancelar no deja huecos', !e.acc.length && e.pa.length === 1, JSON.stringify(e));
  await poner(); await p.mouse.click(X, Y); await esp(600); e = await est(); ok('Puertas · al tocar queda puesta', e.acc.length === 1 && e.acc[0].m && Math.abs(e.acc[0].x - 2) < 0.3 && e.pa.length === 2, JSON.stringify(e));
  await fr.evaluate(() => window.__maqueta.elegir(null)); const [x2, y2] = await pant(-4.05, 1.4, 0.1); await p.mouse.click(x2, y2); await esp(600); { const i = await fr.$('[data-c="rotulo"]'); if (i) { await i.click(); await p.keyboard.type('07 Envasado', { delay: 40 }); await (await fr.$('[data-c="hc"]')).evaluate(el => { el.value = '#1f63b5'; el.dispatchEvent(new Event('input', { bubbles: true })); }); } const h = await fr.evaluate(() => window.__maqueta.E.piezas.find(q => q.id === 'pa').huecos.find(u => !u.acc)); ok('Puertas · cartel y color de la hoja', h.rotulo === '07 Envasado' && h.hc === '#1f63b5', JSON.stringify(h)); }
  const hay = await fr.$('[data-c="control"]'); if (hay) await hay.click(); await esp(600); e = await est();
  ok('Puertas · una común pasa a tener control en el mismo lugar', !!hay && e.acc.length === 2 && e.pa.join() === 'paso*,paso*' && e.acc.some(a => Math.abs(a.x + 4.05) < 0.15 && a.cer === 'iman' && a.boton && a.rot === '07 Envasado'), JSON.stringify(e));
  await p.keyboard.press('Control+z'); await esp(700); e = await est(); ok('Puertas · deshacer la vuelve común', e.acc.length === 1 && e.pa.includes('puerta'), JSON.stringify(e));
  { const M = () => fr.evaluate(() => document.querySelector('[data-pelar][aria-pressed="true"]').dataset.pelar); await fr.evaluate(() => { const m = window.__maqueta; m.E.piezas.push({ id: 'cuarto', t: 'recinto', pts: [[20, 20], [24, 20], [24, 24], [20, 24]], alto: 2.7, grosor: 0.15, tipo: 'maciza', color: '#eceeef', piso: 'ceramica', techo: 'yeso' }); }); const a = await M(); await fr.evaluate(() => document.querySelector('#bplano').click()); await esp(900); const b = await M(); await fr.evaluate(() => document.querySelector('#bplano').click()); await esp(900); const c = await M(); await fr.evaluate(() => { const L = window.__maqueta.E.piezas; L.splice(L.findIndex(q => q.id === 'cuarto'), 1); }); ok('Techo · se saca al mirar desde arriba y vuelve', b === '1' && c === a, [a, b, c].join()); }
  await fr.click('#mnom'); await p.keyboard.type('Nombre nuevo'); await p.keyboard.press('Enter'); await esp(300); ok('Nombre · se cambia tocándolo en la barra', await fr.evaluate(() => window.__maqueta.E.nombre + '|' + document.querySelector('#mnom').textContent) === 'Nombre nuevo|Nombre nuevo');
  await p.screenshot({ path: path.join(FOTOS, 'puertas.png') }); ok('Puertas · sin errores', !errs.length, errs.slice(0, 2).join(' | ')); await p.close(); }
// desarmar: una construcción pasa a piezas sueltas en el mismo lugar; cada una se corre y se saca sola, y deshacer la vuelve a armar
async function parteDesarmar(b, base) { const errs = [], p = await pagina(b, 1300, 850, errs), fr = await maqueta(p, base + '/_p/host.html#3d'), esp = ms => p.waitForTimeout(ms);
  await fr.evaluate(() => { const M = window.__maqueta; M.cargar({ v: 1, nombre: 'Desarmar', piezas: [{ id: 'ter', t: 'terreno', mat: 'pasto', pts: [[-40, -30], [40, -30], [40, 30], [-40, 30]] }, { id: 'al', t: 'alero', x: 0, z: 0, ancho: 10, fondo: 6, alto: 3 }, { id: 'ed', t: 'edificio', x: 25, z: -10, ancho: 14, fondo: 10, pisos: 2 }, { id: 'ar', t: 'arboles', tipo: 'fronda', paso: 7, alto: 1, pts: [[-35, 20], [0, 20]] }, { id: 'raro', t: 'tipoQueNoExiste', x: 1 }] }); }); await esp(1200);
  await fr.click('#bedit, [data-acc="editar"]').catch(() => {}); await esp(500);
  const caja = id => fr.evaluate(ids => { const M = window.__maqueta, B = new M.motor.THREE.Box3(); for (const i of ids) { const g = M.objs.get(i); g.updateMatrixWorld(true); B.expandByObject(g); } return [...B.min.toArray(), ...B.max.toArray()]; }, id);
  const a0 = await caja(['al']), r = await fr.evaluate(() => { const M = window.__maqueta, R = {}; for (const id of ['ar', 'ed', 'al']) { const n = M.E.piezas.length; M.desarmar(id); R[id] = M.E.piezas.length - n + 1; } R.pil = M.E.piezas.filter(q => q.t === 'pilar').map(q => q.id); R.conj = M.E.piezas.filter(q => q.conj === M.E.piezas.find(x => x.id === R.pil[0]).conj).map(q => q.id); R.pared = M.E.piezas.filter(q => q.t === 'pared').length; R.hue = M.E.piezas.filter(q => q.t === 'pared').reduce((s, q) => s + (q.huecos || []).length, 0); R.ajenas = (M.E.ajenas || []).length; return R; }); await esp(800);
  ok('Desarmar · el techado queda en losa y columnas sueltas', r.al === 7 && r.pil.length === 6, JSON.stringify([r.al, r.pil.length]));
  ok('Desarmar · el edificio queda en paredes con sus puertas y ventanas, losas y escalera', r.pared === 8 && r.hue > 15 && r.ed >= 12, JSON.stringify([r.ed, r.pared, r.hue])); ok('Desarmar · la hilera queda en árboles sueltos', r.ar >= 4, String(r.ar));
  const a1 = await caja(r.conj); ok('Desarmar · queda en el mismo lugar y del mismo tamaño', a0.every((v, i) => Math.abs(v - a1[i]) < 0.06), a0.map(v => v.toFixed(2)).join() + ' / ' + a1.map(v => v.toFixed(2)).join());
  ok('Desarmar · una pieza que el motor no conoce no se pierde', r.ajenas === 1);
  await fr.evaluate(() => { const M = window.__maqueta; Object.assign(M.motor.C, { tx: 0, tz: 0, ty: 0, d: 26, yaw: 0, pitch: 0.4 }); M.motor.dirty = true; }); await p.keyboard.press('Escape'); await esp(900);
  const pt = id => fr.evaluate(id => { const M = window.__maqueta, q = M.E.piezas.find(x => x.id === id); if (!q) return null; const v = new M.motor.THREE.Vector3(q.x, 0.9, q.z).project(M.motor.cam), c = M.motor.canvas.getBoundingClientRect(); return { x: c.left + (v.x + 1) / 2 * c.width, y: c.top + (1 - v.y) / 2 * c.height, wx: q.x, wz: q.z }; }, id);
  const frente = await fr.evaluate(L => window.__maqueta.E.piezas.filter(q => L.includes(q.id)).sort((a, b) => b.z - a.z || a.x - b.x)[0].id, r.pil), q0 = await pt(frente);
  await p.mouse.click(q0.x, q0.y); await esp(400); await p.mouse.move(q0.x, q0.y); await p.mouse.down(); await p.mouse.move(q0.x - 40, q0.y + 20, { steps: 5 }); await p.mouse.move(q0.x - 90, q0.y + 40, { steps: 6 }); await p.mouse.up(); await esp(600);
  const q1 = await pt(frente), quietas = await fr.evaluate(([L, f]) => window.__maqueta.E.piezas.filter(q => L.includes(q.id) && q.id !== f).every(q => Math.abs(Math.abs(q.x) - 4.7) < 0.02 || Math.abs(q.x) < 0.02), [r.pil, frente]);
  ok('Desarmar · una columna se corre sola y las demás quedan', !!q1 && Math.hypot(q1.wx - q0.wx, q1.wz - q0.wz) > 0.5 && quietas, q1 ? `${q0.wx},${q0.wz} → ${q1.wx},${q1.wz}` : 'no está');
  await p.keyboard.press('Delete'); await esp(500); ok('Desarmar · y se saca sola', (await pt(frente)) === null && (await fr.evaluate(L => window.__maqueta.E.piezas.filter(q => L.includes(q.id)).length, r.pil)) === 5);
  for (let i = 0; i < 3; i++) { await p.keyboard.press('Control+z'); await esp(350); } ok('Desarmar · deshacer la vuelve a armar', await fr.evaluate(() => { const L = window.__maqueta.E.piezas; return L.some(q => q.id === 'al') && !L.some(q => q.t === 'pilar'); }));
  await p.screenshot({ path: path.join(FOTOS, 'desarmar.png') }); ok('Desarmar · sin errores', !errs.length, errs.slice(0, 2).join(' | ')); await p.close(); }

// obra: los materiales de obra se dibujan sin errores y las puertas, ventanas y portones de obra se ponen con clics, se editan y se guardan
async function parteObra(b, base) { for (const [W, H, tema, tac] of [[1440, 900, 'claro'], [820, 1100, 'oscuro', 1], [390, 844, 'claro', 1]]) { const errs = [], p = await pagina(b, W, H, errs, tac), fr = await maqueta(p, base + `/_p/host.html?tema=${tema}#3d`), esp = ms => p.waitForTimeout(ms), n = `Obra ${W} · `;
  const m = await fr.evaluate(async () => { const M = window.__maqueta, u = [...performance.getEntriesByType('resource')].map(e => e.name).find(x => /\/obra\.js/.test(x)), O = await import(u); M.cargar({ v: 1, nombre: 'Obra', piezas: [{ id: 'ter', t: 'terreno', mat: 'pasto', pts: [[-20, -20], [20, -20], [20, 20], [-20, 20]] }, { id: 'pa', t: 'pared', alto: 3, grosor: 0.2, pts: [[-6, 0], [6, 0]] }] }); const g = new M.motor.THREE.Group(); O.MATERIALES.forEach((q, i) => { const k = new M.motor.THREE.Mesh(new M.motor.THREE.BoxGeometry(1, 1, 1), q.material('')); k.position.set(i % 9 - 4, 0.5, -3 - (i / 9 | 0) * 1.2); g.add(k); }); M.objs.get('ter').add(g); Object.assign(M.motor.C, { tx: 0, tz: 0, d: 14, yaw: 0, pitch: 0.6, ty: 1 }); M.motor.dirty = true;
    return { n: O.MATERIALES.length, mal: O.MATERIALES.filter(q => !q.id || !q.nombre || !q.grupo || q.metros.length !== 2 || q.material('#aabbcc') !== q.material('#aabbcc') || !/^data:image/.test(O.muestra(q.id, '', 24))).map(q => q.id), rep: new Set(O.MATERIALES.map(q => q.id)).size }; }); await esp(1500);
  ok(n + 'los materiales están completos y no se repiten', m.n >= 40 && !m.mal.length && m.rep === m.n, JSON.stringify(m));
  await fr.click('#bedit').catch(() => {}); await esp(600); if (W < 1000) { await fr.evaluate(() => window.__maqueta.CON.empezar('abertura', 'seccional')); } else { await fr.click('[data-h="catalogo"]'); await esp(500); await fr.fill('#mcq', 'seccional'); await esp(500); await fr.click('[data-of="ab:seccional"]'); } await esp(400);
  const pt = (x, y, z) => fr.evaluate(([x, y, z]) => { const M = window.__maqueta.motor, v = new M.THREE.Vector3(x, y, z).project(M.cam), r = document.querySelector('canvas').getBoundingClientRect(); return [r.left + (v.x + 1) / 2 * r.width, r.top + (1 - v.y) / 2 * r.height]; }, [x, y, z]), hs = () => fr.evaluate(() => window.__maqueta.E.piezas.find(q => q.id === 'pa').huecos || []);
  const [X, Y] = await pt(1, 1, 0.1); if (tac) { await p.touchscreen.tap(X, Y); await esp(500); if (!(await hs()).some(h => !h._p)) { await p.touchscreen.tap(X, Y); await esp(500); } } else { await p.mouse.move(X - 15, Y); await esp(200); await p.mouse.move(X, Y); await esp(200); await p.mouse.click(X, Y); await esp(500); }
  let L = await hs(); ok(n + 'el portón seccional queda puesto con un toque', L.length === 1 && L[0].k === 'seccional' && !L[0]._p, JSON.stringify(L));
  const campo = async (k, v) => { const i = await fr.$(`[data-c="ab:${k}"]`); if (!i) return false; await i.evaluate((el, v) => { el.value = v; el.dispatchEvent(new Event('input', { bubbles: true })); el.dispatchEvent(new Event('change', { bubbles: true })); }, v); await esp(250); return true; };
  const hay = [await campo('ab', '60'), await campo('hc', '#2f5f8f'), await campo('visor', '1'), await campo('h', '2.6')]; L = await hs(); ok(n + 'se edita: abierto, color, visores y alto', hay.every(Boolean) && L[0].ab === 60 && L[0].hc === '#2f5f8f' && L[0].visor === 1 && L[0].h === 2.6, JSON.stringify([hay, L]));
  const t = await fr.evaluate(() => { const M = window.__maqueta, p = M.E.piezas.find(q => q.id === 'pa'), sale = {}, KS = [...document.querySelectorAll('select[data-c="k"] option')].map(o => o.value); for (const v of ['alta', 'corte', 'baja']) { M.paredes(v, false); for (const k of KS) { p.huecos = [{ s: 0, a: 1, k, ab: 30, reja: 'curva', per: 50, visor: 1, dos: 1 }]; try { M.objs.get('pa'); M.CON.sub = null; M.armarTodo(); let n = 0; M.objs.get('pa').traverse(o => { if (o.isMesh && !Number.isFinite(o.geometry.attributes.position.array[0])) n++; }); if (n) sale[k] = n; } catch (e) { sale[k + v] = String(e).slice(0, 90); } } } M.paredes('alta', false); return { KS: KS.length, sale }; }); ok(n + 'todas las aberturas se dibujan con paredes altas, cortadas y al ras', t.KS >= 22 && !Object.keys(t.sale).length, JSON.stringify(t));
  // detalles: se pegan a la pared que se toca, toman su largo y su altura, se editan y vuelven a abrir igual
  if (W >= 1000) { const M0 = await fr.evaluate(() => { const M = window.__maqueta; M.cargar({ v: 1, nombre: 'Detalles', piezas: [{ id: 'ter', t: 'terreno', mat: 'pasto', pts: [[-30, -30], [30, -30], [30, 30], [-30, 30]] }, { id: 'pa', t: 'pared', alto: 3, grosor: 0.2, pts: [[-6, 0], [6, 0]] }, { id: 'ga', t: 'galpon', x: 14, z: -4, ancho: 10, fondo: 8, alto: 5, portones: 0 }] }); Object.assign(M.motor.C, { tx: 3, tz: 0, d: 22, yaw: 0.1, pitch: 0.35, ty: 1 }); M.motor.dirty = true; return 1; }); await esp(1200);
    const pone = async (tpl, x, y, z) => { await fr.evaluate(t => window.__maqueta.empezar(t), tpl); const [a, b2] = await pt(x, y, z); await p.mouse.move(a - 12, b2); await esp(150); await p.mouse.move(a, b2); await esp(150); await p.mouse.click(a, b2); await esp(350); return fr.evaluate(() => { const q = window.__maqueta.E.piezas; return q[q.length - 1]; }); };
    let q = await pone({ t: 'dpared', tipo: 'canaleta', y: 3, ancho: 4 }, 2, 1.5, 0.1); ok(n + 'la canaleta toma el largo y el alto de la pared', q.t === 'dpared' && Math.abs(q.ancho - 12) < 0.05 && Math.abs(q.x) < 0.02 && Math.abs(q.z - 0.102) < 0.01 && Math.abs(q.y - 2.98) < 0.02, JSON.stringify(q));
    q = await pone({ t: 'dpared', tipo: 'senal', y: 1.7, ancho: 0.3 }, -3, 1.6, 0.1); ok(n + 'un cartel queda donde se toca, mirando hacia afuera', Math.abs(q.x + 3) < 0.15 && Math.abs(q.y - 1.6) < 0.15 && Math.abs(q.r) < 0.01, JSON.stringify(q));
    q = await pone({ t: 'dpared', tipo: 'condens', y: 2.4 }, 13, 2.6, 0.01); ok(n + 'también se pega a un galpón', Math.abs(q.z - 0.004) < 0.06 && Math.abs(q.r) < 0.01 && q.y > 1.8, JSON.stringify(q));
    const f = await fr.evaluate(async () => { const M = window.__maqueta, T = (await import(performance.getEntriesByType('resource').map(e => e.name).find(x => /\/piezas\.js/.test(x)))).TIPOS, sale = []; let k = 0; for (const t of ['dpared', 'dpiso', 'canos', 'cordon', 'nivelador', 'cochera']) for (const v of T[t].variantes || [{ o: {} }]) { const o = { id: 'z' + ++k, t, ...v.o, ...(T[t].forma === 'linea' ? { pts: [[-20, 10 + k % 9], [-14, 10 + k % 9], [-14, 14]] } : { x: -20 + k % 12 * 3, z: 14 + (k / 12 | 0) * 4 }) }; M.E.piezas.push(o); }
      M.armarTodo(); for (const q of M.E.piezas) if (/^z/.test(q.id)) { const g = M.objs.get(q.id); let n = 0, mal = 0; if (g) g.traverse(m => { if (m.isMesh) { n++; const a = m.geometry.attributes.position.array; for (let i = 0; i < a.length; i += 97) if (!Number.isFinite(a[i])) mal++; } }); if (!n || mal) sale.push(q.t + ':' + q.tipo); } const a = JSON.stringify(M.E.piezas), b = JSON.parse(a); M.cargar({ v: 1, nombre: 'D2', piezas: b }); return { k, sale, igual: JSON.stringify(M.E.piezas) === a }; }); await esp(1200);
    ok(n + 'todos los detalles se dibujan y se guardan igual', f.k > 45 && !f.sale.length && f.igual, JSON.stringify(f)); }
  await p.screenshot({ path: path.join(FOTOS, `obra-${W}.png`) }); ok(n + 'sin errores', !errs.length, errs.slice(0, 2).join(' | ')); await p.close(); } }

// lector: cada plano inventado de servidor/pruebas/planos/archivos se lee y se compara con lo que tiene que dar; después, uno en el navegador, para ver que corre aparte y no traba
async function parteLector(b, base) { const { medirTodo } = await import(require('url').pathToFileURL(path.join(AQUI, '../planos/medir.mjs')).href), pc = q => q[1] ? q[0] / q[1] : 1;
  for (const r of await medirTodo([], () => {})) { const img = /\.png$/.test(r.f), n = 'Lector · ' + r.f; if (r.error) { ok(n, false, r.error); continue; } const bien = Math.abs(r.escala - 1) < (img ? 0.03 : 0.01) && pc(r.pared) >= (img ? 0.8 : 0.95) && pc(r.hueco) >= (img ? 0.8 : 0.9) && pc(r.lado) >= (img ? 0.8 : 0.9) && pc(r.amb) >= (img ? 0.8 : 1) && r.demas * 0.05 < (img ? 4 : 1);
    ok(n, bien, `paredes ${r.pared.join('/')}, huecos ${r.hueco.join('/')}, lado ${r.lado.join('/')}, ambientes ${r.amb.join('/')}, escala ${r.escala.toFixed(3)}`); }
  const errs = [], p = await pagina(b, 800, 600, errs); await p.goto(base + '/_p/datos.js');
  for (const [f, tipo] of [['06-cad-partido.pdf', ''], ['03-bloques-mm.dxf', 'image/vnd.dxf'], ['13-captura.png', 'image/png'], ['18-foto.png', 'image/png']]) { const r = await p.evaluate(async ([f, tipo]) => { const L = await import('/motor/beta/leerplano.js'), d = await (await fetch('/servidor/pruebas/planos/archivos/' + f)).arrayBuffer(); let u = performance.now(), peor = 0, av = 0; const t = setInterval(() => { const n = performance.now(); peor = Math.max(peor, n - u); u = n; }, 10);
      const R = await L.leerPlano(new File([d], f, { type: tipo }), { avance: () => av++ }); clearInterval(t); const g = L.fondoPlano(R, { px: 600 }); return { w: R.paredes.length, a: R.ambientes.length, o: performance.getEntriesByType('resource').some(e => /obrero\.js/.test(e.name)), peor: Math.round(peor), av, fondo: /^data:image/.test(g.img) && g.ancho > 5 }; }, [f, tipo]);
    ok(`Lector · en el navegador, ${f}: corre aparte y avisa cómo va`, r.w > 6 && r.a > 3 && r.o && r.av > 3 && r.fondo && r.peor < 1200, JSON.stringify(r)); }
  ok('Lector · sin errores', !errs.length, errs.slice(0, 2).join(' | ')); await p.close(); }

// plano: la pantalla de repaso usada como una persona, en compu, tablet y celular, sin el motor 3D (rápida)
async function partePlano(b, base) { const PL = '/servidor/pruebas/planos/archivos/'; for (const [W, H, tema, tac] of [[1440, 860, 'claro'], [820, 1100, 'oscuro', 1], [390, 844, 'claro', 1]]) { const errs = [], p = await pagina(b, W, H, errs, tac), n = `Plano ${W} · `; await p.goto(base + '/_p/plano.html#' + tema); await p.waitForFunction(() => window.listo); const traer = f => p.evaluate(u => window.traer(u), PL + f), S = f => p.evaluate(f), esp = ms => p.waitForTimeout(ms);
    const px = (x, z) => p.evaluate(([x, z]) => { const v = PL._s.v; return [(x - v.x) * v.k + innerWidth / 2, (z - v.z) * v.k + innerHeight / 2]; }, [x, z]), toca = async (x, z) => { const q = await px(x, z); tac ? await p.touchscreen.tap(...q) : await p.mouse.click(...q); await esp(80); };
    const cuenta = () => S(() => { const P = PL._s.P, H = P.paredes.flatMap(w => w.huecos || []); return { w: P.paredes.length, h: H.length, v: H.filter(h => h.k === 'ventana').length, a: PL._s.am.length, e: P.equipos.length, u: PL._s.undo.length, mpp: P.mpp, m2: PL._s.am.reduce((s, a) => s + a.m2, 0), d: P.dudas.filter(d => !d.ok).length }; });
    await traer('01-rayado-m.dxf'); await esp(350); const c0 = await cuenta(); ok(n + 'muestra lo leído', c0.w === 11 && c0.h === 17 && c0.a === 9 && c0.e === 6, JSON.stringify(c0));
    const fuera = await p.evaluate(() => { const V = innerWidth, A = innerHeight; return [...document.querySelectorAll('#mplanos .vidrio')].filter(e => e.offsetParent).map(e => [e.className, e.getBoundingClientRect()]).filter(([, r]) => r.width && (r.left < -1 || r.right > V + 1 || r.top < -1 || r.bottom > A + 1)).map(([c]) => c); }), chicos = await p.evaluate(() => [...document.querySelectorAll('#mplanos button')].filter(e => e.offsetParent && !e.matches('.pl-link')).map(e => e.getBoundingClientRect()).filter(r => r.width && Math.min(r.width, r.height) < 28).length); ok(n + 'los paneles entran en la pantalla y los botones se pueden tocar', !fuera.length && !chicos, fuera.join(' ') + ' ' + chicos);
    const pu = await S(() => { const w = PL._s.P.paredes.find(w => (w.huecos || []).some(h => h.k === 'puerta')), h = w.huecos.find(h => h.k === 'puerta'), [a, b] = w.pts, L = Math.hypot(b[0] - a[0], b[1] - a[1]), t = (h.a + h.w / 2) / L; return { id: h.id, x: a[0] + (b[0] - a[0]) * t, z: a[1] + (b[1] - a[1]) * t }; }); await toca(pu.x, pu.z); const el = await S(() => PL._s.sel && PL._s.sel.c); await p.click('#mplanos [data-k=ventana]'); const c1 = await cuenta(); ok(n + 'tocar una puerta la elige y se cambia de tipo', el === 'hueco' && c1.v === c0.v + 1 && c1.u === 1, el + ' ' + JSON.stringify(c1));
    await p.click('#mplanos [data-a=deshacer]'); const c2 = await cuenta(); ok(n + 'se deshace', c2.v === c0.v && c2.u === 0); await p.click('#mplanos [data-a=rehacer]'); await p.click('#mplanos [data-a=deshacer]');
    // una pared nueva parte un ambiente en dos
    const am = await S(() => { const a = PL._s.am.find(a => a.nombre === 'Recepción'), X = a.cara.map(p => p[0]), Z = a.cara.map(p => p[1]); return [Math.min(...X), Math.max(...X), Math.min(...Z), Math.max(...Z)]; }), z = am[2] + (am[3] - am[2]) * 0.3; await p.click('#mplanos [data-h=pared]'); await toca(am[0] - 0.05, z); await toca(am[1] + 0.05, z); const c3 = await cuenta(); ok(n + 'se dibuja una pared y el ambiente queda partido', c3.w === c0.w + 1 && c3.a === c0.a + 1, JSON.stringify(c3)); await p.click('#mplanos [data-h=mano]');
    await toca((am[0] + am[1]) / 2, am[2] + (z - am[2]) / 2); const i = await p.$('#mplanos [data-c=nombre]'); if (i) { await i.fill('Depósito'); await i.press('Enter'); await esp(80); } const t = await S(() => (PL._s.am.find(a => a.nombre === 'Depósito') || {}).tipo); ok(n + 'al ponerle nombre, sabe para qué es', !!i && (t === 'deposito'), String(t)); while ((await cuenta()).u) await p.click('#mplanos [data-a=deshacer]');
    // la escala: escribir la medida de verdad agranda todo
    await S(() => { PL._s.sel = null; }); if (!(await p.$('#mplanos [data-c=medida]'))) await p.click('#mplanos [data-a=suelta]').catch(() => {}); const med = await p.$('#mplanos [data-c=medida]'), v0 = med && parseFloat((await med.inputValue()).replace(',', '.')); if (med) { await med.fill(String(Math.round(v0 * 1.05 * 100) / 100).replace('.', ',')); await med.press('Enter'); await esp(200); } const c4 = await cuenta(); ok(n + 'la medida se corrige escribiendo', Math.abs(c4.m2 / c0.m2 - 1.05 ** 2) < 0.01, `${v0} · ${c0.m2.toFixed(1)} → ${c4.m2.toFixed(1)} m²`);
    await p.click('#mplanos [data-a=construir]'); await p.waitForFunction(() => !PL.abierto, null, { timeout: 60000 }); const r = await S(() => ({ on: PL.abierto, n: hecho && hecho.piezas.length, m: hecho && hecho.vestidos.map(v => v.piezas.length), aparte: performance.getEntriesByType('resource').some(e => /planos-obrero/.test(e.name)), techo: hecho && hecho.piezas.filter(q => q.t === 'techo').length, t: hecho && hecho.piezas.reduce((c, q) => (c[q.t] = (c[q.t] || 0) + 1, c), {}) })); ok(n + 'construir entrega las piezas y los muebles (pensados aparte) y cierra', !r.on && r.t.pared === 11 && r.t.recinto === 9 && r.t.camara === 2 && r.t.rack === 1 && r.techo === 1 && r.aparte && r.m.length === 9 && r.m.every(k => k > 3), JSON.stringify(r));
    if (W > 1000) { await traer('05-dos-plantas.dxf'); await esp(300); const a = await S(() => [document.querySelectorAll('.pl-hoja').length, PL._s.P.paredes.length]); await p.click('.pl-hoja[data-planta="1"]'); const b2 = await S(() => [PL._s.i, PL._s.P.paredes.length]); ok(n + 'con dos plantas en la hoja se elige tocando la miniatura', a[0] === 2 && b2[0] === 1, JSON.stringify([a, b2])); await S(() => PL.cerrar()); await traer('07-hoja-girada.pdf'); await esp(500); const h7 = await S(() => [PL._s.R.hoja, PL._s.R.hojas.length, PL._s.am.length]); ok(n + 'de un PDF de varias hojas abre sola la que tiene la planta', h7[0] === 1 && h7[1] === 2 && h7[2] === 6, JSON.stringify(h7)); await S(() => PL.cerrar()); }
    await traer('13-captura.png'); await esp(300); const im = await cuenta(); ok(n + 'una captura de pantalla también se lee', im.a === 7 && im.h === 12, JSON.stringify(im)); await p.screenshot({ path: path.join(FOTOS, `plano-${W}.png`) }); ok(n + 'sin errores', !errs.length, errs.slice(0, 2).join(' | ')); await p.close(); } }

// luz (22/12): los ambientes se encuentran solos, su luz se calcula aparte, los muebles hacen sombra en el piso, el cielorraso aparece al entrar y no se ve de
// arriba, de noche los faroles alumbran, y con todo quieto se deja de dibujar
async function parteLuz(b, base) { const errs = [], p = await pagina(b, 900, 600, errs), fr = await maqueta(p, base + '/_p/host.html#3d'), esp = ms => p.waitForTimeout(ms);
  await fr.evaluate(() => { const M = window.__maqueta; M.motor.ponerHora('dia'); M.cargar({ v: 1, nombre: 'Luz', piezas: [{ id: 'ter', t: 'terreno', mat: 'hormigon', pts: [[-20, -20], [20, -20], [20, 20], [-20, 20]] }, { id: 'of', t: 'recinto', nombre: 'Oficina', alto: 2.8, piso: 'ceramica', pts: [[0, 0], [6, 0], [6, 5], [0, 5]], huecos: [{ s: 0, a: 2, k: 'ventana', w: 1.8, h: 1.2, y: 1 }] }, { id: 'pa', t: 'recinto', nombre: 'Patio', alto: 2.8, pts: [[6, 0], [11, 0], [11, 5], [6, 5]] },
      { id: 'me', t: 'mueble', modelo: 'tableCross', x: 3, z: 2.5, r: 0 }, { id: 'po', t: 'farol', x: -8, z: 8 }] }); });
  const lista = await fr.waitForFunction(() => { const L = window.__maqueta.motor.luz; return L && L.regs.length && L.listo >= 1; }, null, { timeout: 170000 }).then(() => true).catch(() => false);
  const r = await fr.evaluate(() => { const L = window.__maqueta.motor.luz, A = L.atlas, R = L.regs.find(q => q.p && q.p.id === 'of'), Q = L.regs.find(q => q.p && q.p.id === 'pa'), c = R && R.cartas[0], m = h => { const e = h >> 10 & 31, f = h & 1023; return e ? 2 ** (e - 15) * (1 + f / 1024) : f * 2 ** -24; }, en = (x, z) => m(A.ds[((c.y + Math.floor((z - R.v0) / R.tp)) * A.SW + c.x + Math.floor((x - R.u0) / R.tp)) * 4 + 1]);
    return { n: L.regs.length, patio: Q && Q.estilo, est: R && R.estilo, luces: R && R.luces.length, libre: c && en(1, 1.2), mesa: c && en(3, 2.5) }; });
  ok('Luz · encuentra los dos ambientes y el patio queda sin cielorraso', lista && r.n === 2 && r.est === 'placas' && r.patio === 'no' && r.luces > 0, JSON.stringify(r)); ok('Luz · abajo de la mesa llega bastante menos luz que en el piso libre', r.mesa > 0 && r.mesa < r.libre * 0.6, `${(r.mesa || 0).toFixed(3)} contra ${(r.libre || 0).toFixed(3)}`);
  const cie = () => fr.evaluate(() => { const L = window.__maqueta.motor.luz, R = L.regs.find(q => q.p && q.p.id === 'of'); return !!(R && R.g && R.g.visible); }), mira = (o, a) => fr.evaluate(([o, a]) => { const C = window.__maqueta.motor.C, d = o.map((v, i) => v - a[i]), l = Math.hypot(...d); C.min = 0.1; C.pmin = -1.5; Object.assign(C, { tx: a[0], ty: a[1], tz: a[2], d: l, pitch: Math.asin(d[1] / l), yaw: Math.atan2(d[0], d[2]) }); window.__maqueta.motor.dirty = true; }, [o, a]);
  await mira([20, 14, 20], [3, 0, 2]); await esp(2500); const arriba = await cie(); await mira([5.4, 1.6, 4.4], [2, 1.2, 1]); await esp(2500); const adentro = await cie(); ok('Luz · el cielorraso se ve al entrar y no desde arriba', !arriba && adentro, `arriba ${arriba}, adentro ${adentro}`);
  const quieta = await fr.evaluate(() => new Promise(r => { const m = window.__maqueta.motor, R = m.renderer.info.render, t0 = Date.now(); if (m.post) m.post.tope = 3; let a = R.frame, t = Date.now(); const i = setInterval(() => { if (R.frame !== a) { a = R.frame; t = Date.now(); } if (Date.now() - t > 3000 || Date.now() - t0 > 60000) { clearInterval(i); r([Date.now() - t > 3000, Math.round((t - t0) / 1000)]); } }, 200); })); ok('Luz · con todo quieto deja de dibujar', quieta[0], `a los ${quieta[1]} s`);
  await p.screenshot({ path: path.join(FOTOS, 'luz-dia.png') }); await fr.evaluate(() => window.__maqueta.motor.ponerHora('noche')); const far = await fr.waitForFunction(() => { const L = window.__maqueta.motor.luz; return L.faroles > 0 && L.LUZ.f1.w === 1 && L.gruesos > 0; }, null, { timeout: 60000 }).then(() => true).catch(() => false); ok('Luz · de noche el farol y la ventana alumbran afuera', far, JSON.stringify(await fr.evaluate(() => ({ n: window.__maqueta.motor.luz.faroles, f1: window.__maqueta.motor.luz.LUZ.f1 }))));
  await fr.evaluate(() => window.__maqueta.motor.ponerHora('dia')); await esp(1500); await p.screenshot({ path: path.join(FOTOS, 'luz.png') }); const fo = await (async () => { await fr.evaluate(() => { window.__maqueta.motor.ladoFoto = 640; }); await fr.click('#bcapas'); await fr.click('#bfoto'); const va = await fr.waitForSelector('#mfoto [role=status]', { timeout: 15000 }).then(() => true).catch(() => false), lista = await fr.waitForSelector('#mfoto.lista img', { timeout: 170000 }).then(() => true).catch(() => false), q = await fr.evaluate(async () => { const e = document.querySelector('#mfoto'), i = e && e.querySelector('img'), a = e && e.querySelector('a[download]'); if (i) await i.decode().catch(() => {}); return { w: i && i.naturalWidth, h: i && i.naturalHeight, nom: a && a.download }; }); await p.keyboard.press('Escape'); await esp(200); return { va, lista, ...q, cerro: !(await fr.$('#mfoto')) }; })();
  ok('Luz · sacar una foto: avanza, queda lista para bajar y se cierra con Esc', fo.va && fo.lista && fo.w === 640 && /^luz-dia\.jpg$/.test(fo.nom) && fo.cerro, JSON.stringify(fo)); ok('Luz · sin errores', !errs.length, errs.slice(0, 2).join(' | ')); await p.close(); }

// colgado: lo que cuelga de una pared o del techo no queda en el aire cuando esa pared o ese techo no se ven; los equipos y lo elegido quedan siempre
async function parteColgado(b, base) { const errs = [], p = await pagina(b, 1440, 900, errs), fr = await maqueta(p, `${base}/_p/host.html`); await p.waitForTimeout(2000); const n = 'Colgado · ';
  const R = await fr.evaluate(async () => { const M = window.__maqueta, m = M.motor, esp = t => new Promise(r => setTimeout(r, t)); M.cargar({ v: 1, nombre: 'Colgado', piezas: [{ id: 'ter', t: 'terreno', mat: 'pasto', pts: [[-20, -20], [20, -20], [20, 20], [-20, 20]] }, { id: 'pa', t: 'pared', alto: 2.6, grosor: 0.15, pts: [[-4, -3], [4, -3], [4, 3], [-4, 3], [-4, -3]] }, { id: 're', t: 'recinto', tipo: 'sin', alto: 2.6, grosor: 0.002, piso: 'alfombra', techo: 'yeso', pts: [[-4, -3], [4, -3], [4, 3], [-4, 3]] },
      { id: 'cuadro', t: 'mueble', modelo: 'cuadro-ancho', x: 0, z: -2.9, y: 1.2, r: 0 }, { id: 'reloj', t: 'mueble', modelo: 'reloj', x: 2, z: -2.9, y: 1.95, r: 0 }, { id: 'mesa', t: 'mueble', modelo: 'escritorio', x: 0, z: 1, r: 0 }, { id: 'panel', t: 'plafon', x: 0, z: 0, y: 2.58 }, { id: 'cam', t: 'camara', nombre: 'C1', clase: 'torreta', montaje: 'pared', x: -3, z: -2.9, y: 2.3, r: 0 }, { id: 'ap', t: 'ap', nombre: 'W1', clase: 'techo', montaje: 'techo', x: 2, z: 1, y: 2.58 }] });
    const K = ['cuadro', 'reloj', 'mesa', 'panel', 'cam', 'ap'], ve = () => K.filter(k => { const g = M.objs.get(k); return g && g.visible && !g.userData.escondida; }).join(), cam = async o => { Object.assign(m.C, o); m.dirty = true; await esp(700); }, afuera = { tx: 0, ty: 0, tz: 0, d: 22, yaw: 0.4, pitch: 0.9 }, B = document.querySelector('#bpelar'), hasta = async t => { for (let i = 0; i < 6 && !(document.querySelector(`[data-pelar="${t}"]`) || {}).ariaPressed?.includes('true'); i++) { B.click(); await esp(60); } await esp(300); };
    for (let i = 0; i < 120 && !(m.luz && m.luz.regs.some(R => (R.cuelgan || []).length)); i++) await esp(250); const llega = async (k, si) => { for (let i = 0; i < 60 && ve().split(',').includes(k) !== si; i++) await esp(100); return ve(); };   /* luz.js encuentra el ambiente en un par de vueltas */
    await cam(afuera); const r = { entera: ve() }; await hasta(1); r.sinTecho = await llega('panel', false); m.C.min = 0.1; await cam({ tx: 0, ty: 1.2, tz: 0, d: 2, yaw: 0, pitch: 0.05 }); r.adentro = await llega('panel', true); await cam(afuera); r.afuera = await llega('panel', false); await hasta(3); r.cortadas = ve(); M.elegir(M.E.piezas.find(q => q.id === 'reloj')); await esp(100); r.elegido = ve(); M.elegir(null); await esp(100); r.soltado = ve(); await hasta(0); r.vuelve = ve(); return r; });
  const T = 'cuadro,reloj,mesa,panel,cam,ap'; ok(n + 'con paredes y techo se ve todo', R.entera === T && R.vuelve === T, JSON.stringify(R)); ok(n + 'sin techo no quedan los paneles en el aire', R.sinTecho === 'cuadro,reloj,mesa,cam,ap' && R.afuera === R.sinTecho, R.sinTecho); ok(n + 'con la cámara adentro, los paneles están', R.adentro === T, R.adentro); ok(n + 'con las paredes cortadas se van los cuadros y quedan los equipos', R.cortadas === 'mesa,cam,ap', R.cortadas); ok(n + 'lo elegido queda a la vista y al soltarlo se va', R.elegido === 'reloj,mesa,cam,ap' && R.soltado === R.cortadas, R.elegido + ' · ' + R.soltado);
  ok(n + 'sin errores', !errs.length, errs.slice(0, 2).join(' | ')); await p.close(); }

// visión: el campo de una cámara se corta en las paredes y en las puertas cerradas, pasa por los vidrios, se rehace solo cuando algo cambia y no molesta al recorrer; de cerca, la cámara queda en su medida real
async function parteVision(b, base) { const errs = [], p = await pagina(b, 1200, 760, errs), fr = await maqueta(p, `${base}/_p/host.html`); await p.waitForTimeout(1500); const n = 'Visión · ';
  const R = await fr.evaluate(async () => { const M = window.__maqueta, m = M.motor, esp = t => new Promise(r => setTimeout(r, t)), re = (id, pts, o) => ({ id, t: 'recinto', alto: 2.6, grosor: 0.15, piso: 'alfombra', pts, ...o });
    M.cargar({ v: 1, nombre: 'Visión', piezas: [{ id: 'ter', t: 'terreno', mat: 'pasto', pts: [[-30, -30], [30, -30], [30, 30], [-30, 30]] }, re('a', [[-4, -3], [4, -3], [4, 3], [-4, 3]], { lados: { 1: { tipo: 'vidrio' } }, ab: [{ s: 2, a: 3.5, k: 'puerta' }] }), re('b', [[4, -3], [9, -3], [9, 3], [4, 3]], { lados: { 3: { tipo: 'sin' } } }),
      { id: 'c1', t: 'camara', nombre: 'C1', clase: 'domo', montaje: 'pared', x: -3.9, z: 0, y: 2.4, r: Math.PI / 2, alcance: 25 }, { id: 'c2', t: 'camara', nombre: 'C2', clase: 'bullet', montaje: 'poste', x: 0, z: 20, y: 6, r: 0, alcance: 20 }, { id: 'fi', t: 'fila', x: 0, z: 27, r: 0, largo: 40, ancho: 2, alto: 3, pies: 40, ocupacion: 100 }] });
    const ve = (id, x, z) => { const g = M.objs.get(id), k = g && g.userData.campoM, P = k && k.geometry.attributes.position; if (!P) return null; const c = Math.cos(g.rotation.y), s = Math.sin(g.rotation.y), dx = x - g.position.x, dz = z - g.position.z, u = dx * c - dz * s, v = dx * s + dz * c, q = (a, b, d, e) => (d - a) * (v - b) - (e - b) * (u - a);
      for (let i = 0; i < P.count; i += 3) { const X = j => P.getX(i + j), Z = j => P.getZ(i + j), k1 = q(X(0), Z(0), X(1), Z(1)), k2 = q(X(1), Z(1), X(2), Z(2)), k3 = q(X(2), Z(2), X(0), Z(0)); if ((k1 >= -1e-6 && k2 >= -1e-6 && k3 >= -1e-6) || (k1 <= 1e-6 && k2 <= 1e-6 && k3 <= 1e-6)) return true; } return false; }, hasta = async f => { for (let i = 0; i < 80 && !f(); i++) await esp(100); return f(); };
    await hasta(() => ve('c1', 0, 0) === true && ve('c2', 0, 24) !== null); const r = { sala: ve('c1', 3, 2), vidrio: ve('c1', 7, 0), atras: ve('c1', -6, 0), pared: ve('c1', 0, 5), fondo: ve('c1', 12, 0), frente: ve('c2', 0, 24), estiba: ve('c2', 0, 33) };
    const cu = M.objs.get('c1').userData.cuerpo, ojo = async (d, q) => { m.C.min = 0.1; Object.assign(m.C, { tx: -3.9, ty: 2.4, tz: 0, d, yaw: 1.5, pitch: 0.3 }); m.dirty = true; await hasta(() => cu.scale.x === q); return +cu.scale.x.toFixed(2); }; r.lejos = await ojo(40, 1); r.cerca = await ojo(3, 0.4); const kc = () => M.objs.get('c1').userData.campoM.visible; r.ojos = await hasta(() => !kc()); Object.assign(m.C, { d: 40, pitch: 0.9 }); m.dirty = true; r.arriba = await hasta(kc);
    const w = M.E.piezas.find(q => q.id === 'a'); w.lados = {}; M.probarRehacer ? M.probarRehacer(w) : M.cargar(JSON.parse(JSON.stringify(M.E))); r.cambio = await hasta(() => ve('c1', 0, 0) === true && ve('c1', 7, 0) === false);
    // el dintel: arriba de una puerta hay pared (si no, la fachada queda con almenas)
    Object.assign(m.C, { tx: 0, ty: 1.3, tz: 3, d: 9, yaw: 0, pitch: 0.12 }); m.dirty = true; await esp(600); const P = m.aPantalla(m.cam.position.clone().set(0.05, 2.35, 3)), L = m.canvas ? m.canvas.getBoundingClientRect() : document.querySelector('#m3d').getBoundingClientRect(), T = m.tocar(L.left + P.x, L.top + P.y, [M.objs.get('a')]).find(t => !t.object.userData.campo); r.dintel = !!T && Math.abs(T.point.z - 3) < 0.3;
    const q = M.E.piezas.find(z => z.id === 'c1'); M.elegir(q); await esp(300); r.sel = M.objs.get('c1').userData.campoM.material.userData.u.uSel.value; r.txt = (document.body.textContent.match(/Una cara se identifica hasta[^;]+;[^.]+ m/) || [''])[0]; return r; });
  ok(n + 've la sala y se corta en las paredes', R.sala === true && R.pared === false && R.fondo === false, JSON.stringify(R)); ok(n + 'por el vidrio se ve la sala de al lado', R.vidrio === true); ok(n + 'colgada de una pared, no ve lo de atrás', R.atras === false); ok(n + 'una estiba de contenedores tapa lo que tiene atrás', R.frente === true && R.estiba === false); ok(n + 'al cambiar la pared se rehace solo', R.cambio === true); ok(n + 'arriba de la puerta sigue habiendo pared', R.dintel === true);
  ok(n + 'desde arriba se ve el campo y a la altura de los ojos el piso queda limpio', R.ojos === true && R.arriba === true); ok(n + 'la cámara queda en su medida real de cerca', R.lejos === 1 && R.cerca === 0.4, `${R.lejos} de lejos, ${R.cerca} de cerca`); ok(n + 'elegida, dice hasta dónde se reconoce una cara', R.sel === 1 && /identifica/.test(R.txt), R.txt); ok(n + 'sin errores', !errs.length, errs.slice(0, 2).join(' | ')); await p.close(); }

// la pantalla del editor (22/12): barras, inventario por familias, buscador con palabras de todos los días, favoritos, teclado, arrastrar a la barra, muestrario y los dos estilos de íconos,
// en compu, compu chica, tablet y celular: nada se sale, nada se pisa y, con el dedo, nada mide menos de 44 px
async function partePantalla(b, base) {
  for (const [W, H, tema, tac] of [[1440, 900, 'claro'], [1366, 680, 'oscuro'], [1024, 768, 'claro'], [820, 1180, 'oscuro', 1], [390, 844, 'claro', 1]]) { const errs = [], p = await pagina(b, W, H, errs, tac), n = `Pantalla ${W}×${H} · `, fr = await maqueta(p, `${base}/_p/host.html?tema=${tema}`), esp = ms => p.waitForTimeout(ms); await esp(2500);
    // lo que se ve de cada panel: afuera de la pantalla, pisado con otro, texto cortado y botones chicos para el dedo
    const mide = (S, dedo = tac) => fr.evaluate(([S, dedo]) => { const ve = e => { const r = e.getBoundingClientRect(), c = getComputedStyle(e); return r.width > 1 && r.height > 1 && c.visibility !== 'hidden' && +c.opacity > 0.05; }, P = S.flatMap(s => [...document.querySelectorAll(s)].filter(ve).map(e => [s, e, e.getBoundingClientRect()])), o = { n: P.length, fuera: [], pisa: [], chico: [], corta: [] };
      for (const [s, , r] of P) if (r.left < -1 || r.top < -1 || r.right > innerWidth + 1 || r.bottom > innerHeight + 1) o.fuera.push(s);
      P.forEach((a, i) => P.slice(i + 1).forEach(c => { if (!a[1].contains(c[1]) && !c[1].contains(a[1]) && Math.min(a[2].right, c[2].right) - Math.max(a[2].left, c[2].left) > 2 && Math.min(a[2].bottom, c[2].bottom) - Math.max(a[2].top, c[2].top) > 2) o.pisa.push(a[0] + ' y ' + c[0]); }));
      for (const [, e] of P) for (const q of e.querySelectorAll('button,[role=button],select,input:not([type=color]):not([type=checkbox]):not([type=file])')) { if (!ve(q)) continue; const r = q.getBoundingClientRect(), nom = (q.getAttribute('aria-label') || q.title || q.textContent || q.id).trim().slice(0, 26); if (dedo && Math.min(r.width, r.height) < 43.5) o.chico.push(`${nom} ${Math.round(r.width)}×${Math.round(r.height)}`); if (q.tagName === 'BUTTON' && q.scrollWidth > q.clientWidth + 1 && !q.closest('.mcard')) o.corta.push(nom); } return o; }, [S, !!dedo]), bien = (que, m) => ok(n + que, m.n > 0 && !m.fuera.length && !m.pisa.length && !m.chico.length && !m.corta.length, [m.fuera.length && 'afuera: ' + m.fuera, m.pisa.length && 'se pisan: ' + m.pisa, m.chico.length && 'chicos: ' + m.chico.slice(0, 8), m.corta.length && 'cortados: ' + m.corta].filter(Boolean).join(' · ') || m.n + ' paneles');
    await fr.evaluate(() => window.__maqueta.editar(true)); await esp(1200); bien('las barras entran, no se pisan y se pueden tocar', await mide(['.mbar', '#mtool .mtg', '#mhint:not(.tenue)']));
    const nom = await fr.evaluate(() => [...document.querySelectorAll('.mbtns .mbtn:not(.pri)')].filter(x => x.offsetWidth).map(x => ((x.querySelector('small') || {}).textContent || '').trim())); ok(n + 'cada botón de arriba dice qué hace', nom.length >= 6 && nom.every(Boolean), nom.join(' · '));
    // inventario: familias, fotos de verdad, buscador
    await fr.evaluate(() => document.querySelector('[data-h=catalogo]').click()); await esp(700); await fr.evaluate(() => document.querySelector('#mfams [data-f=muebles]').click()); bien('el inventario entra y no tapa las barras', await mide(tac && W < 760 ? ['.mbar', '#mcat', '#mtool .mtc'] : ['.mbar', '#mcat', '#mtool .mtg'], false));
    const F = await fr.evaluate(() => [...document.querySelectorAll('#mfams [data-f]')].map(x => x.dataset.f)), f0 = await fr.evaluate(() => document.querySelectorAll('#mcl .mcard').length); ok(n + 'están las familias y las cosas', ['obra', 'abre', 'techo', 'verde', 'muebles', 'red', 'seg'].every(k => F.includes(k)) && f0 > 15, `${F.join(' ')} · ${f0} muebles`);
    let fotos = [0, 1]; for (let i = 0; i < 40 && fotos[0] < fotos[1]; i++) { await esp(300); fotos = await fr.evaluate(() => { const v = document.querySelector('#mcl').getBoundingClientRect(), L = [...document.querySelectorAll('#mcl .mmini')].filter(x => { const r = x.getBoundingClientRect(); return r.top >= v.top && r.bottom <= v.bottom; }); return [L.filter(x => x.querySelector('img,svg')).length, L.length]; }); } ok(n + 'todo lo que se ve tiene su foto', fotos[1] > 2 && fotos[0] === fotos[1], fotos.join(' de '));
    const busca = t => fr.evaluate(t => { const q = document.querySelector('#mcq'); q.value = t; q.dispatchEvent(new Event('input', { bubbles: true })); return [...document.querySelectorAll('#mcl .mcard > button:first-child')].slice(0, 6).map(x => x.getAttribute('aria-label')); }, t), B = {}; for (const t of ['tele', 'sillas', 'eskritorio', 'camara', 'enchufe', 'pasto', 'xyzxyz']) B[t] = await busca(t);
    ok(n + 'el buscador entiende palabras de todos los días y errores de tipeo', /Televisor/.test(B.tele) && /Silla/.test(B.sillas[0]) && /Escritorio/.test(B.eskritorio) && /[Cc]ámara/.test(B.camara[0]) && B.enchufe.length > 0 && /[Pp]asto/.test(B.pasto) && !B.xyzxyz.length, JSON.stringify(B).slice(0, 300)); await busca('');
    // favoritos: queda en los ajustes de la persona
    const fav = await fr.evaluate(() => { const M = window.__maqueta, e = document.querySelector('#mcl [data-fav]'), k = e.dataset.fav; e.click(); document.querySelector('#mfams [data-f=fav]').click(); const L = [...document.querySelectorAll('#mcl [data-of]')].map(x => x.dataset.of), a = (M.motor.aj.fav || []).slice(); document.querySelector(`#mcl [data-fav="${k}"]`).click(); return { k, L, a, z: (M.motor.aj.fav || []).length }; }); ok(n + 'la estrella guarda en Favoritos y la saca', fav.L.includes(fav.k) && fav.a.includes(fav.k) && fav.z === 0, JSON.stringify(fav));
    if (!tac) { // teclado y mouse: Tab cierra y abre, las flechas pasean, Enter elige; una tarjeta se arrastra a un número de la barra
      await fr.evaluate(() => document.querySelector('#mcq').focus()); await p.keyboard.press('Tab'); await esp(200); const c1 = await fr.evaluate(() => document.querySelector('#mcat').hidden); await p.keyboard.press('Tab'); await esp(400); const c2 = await fr.evaluate(() => [document.querySelector('#mcat').hidden, document.activeElement.id]); ok(n + 'Tab cierra y abre el inventario, listo para escribir', c1 && !c2[0] && c2[1] === 'mcq', JSON.stringify([c1, ...c2]));
      await p.keyboard.type('silla'); await esp(300); await p.keyboard.press('ArrowDown'); await p.keyboard.press('ArrowRight'); const el = await fr.evaluate(() => document.activeElement.dataset.of); await p.keyboard.press('Enter'); await esp(500); const mano = await fr.evaluate(() => ({ cerrado: document.querySelector('#mcat').hidden, ult: JSON.parse(localStorage.getItem('motor.ultimos') || localStorage.getItem('motor.usados') || 'null') })); ok(n + 'con las flechas y Enter se elige una cosa', !!el && mano.cerrado, el); await p.keyboard.press('Escape'); await esp(300);
      await fr.evaluate(() => { document.querySelector('[data-h=catalogo]').click(); document.querySelector('#mfams [data-f=muebles]').click(); }); await esp(500); const r = await fr.evaluate(() => { const q = e => { const r = e.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; }, c = document.querySelectorAll('#mcl [data-of]')[1]; return { k: c.dataset.of, de: q(c), a: q(document.querySelector('#mbarra [data-slot="6"]')) }; });
      await p.mouse.move(...r.de); await p.mouse.down(); await p.mouse.move(r.de[0] + 20, r.de[1] + 20, { steps: 3 }); await p.mouse.move(...r.a, { steps: 6 }); await p.mouse.up(); await esp(300); const s7 = await fr.evaluate(() => (window.__maqueta.juego.barra[6] || {}).of); ok(n + 'una tarjeta se arrastra al 7 de la barra', s7 === r.k, `${s7} (se arrastró ${r.k})`); }
    await fr.evaluate(() => { const x = document.querySelector('[data-cerrar=mcat]'); if (!document.querySelector('#mcat').hidden) x.click(); }); await esp(200);
    // ficha y muestrario: se elige un recinto, se le cambia el color de una pared y se deshace
    const id = await fr.evaluate(() => { const M = window.__maqueta, q = M.E.piezas.find(x => x.t === 'recinto') || (M.E.piezas.push({ id: 'pzR', t: 'recinto', nombre: 'Sala', alto: 2.6, grosor: 0.15, tipo: 'maciza', color: '#eceeef', piso: 'ceramica', pts: [[20, 0], [26, 0], [26, 5], [20, 5]] }), M.armarTodo(), M.E.piezas.find(x => x.id === 'pzR')); M.elegir(q); return q.id; }); await esp(900);
    bien('la ficha entra y no tapa las barras', await mide(tac && W < 760 ? ['.mbar', '#minfo', '#mtool .mtc'] : ['.mbar', '#minfo', '#mtool .mtg'], false)); await fr.evaluate(() => [...document.querySelectorAll('#minfo .mrb')].find(x => /Color/.test(x.textContent)).click()); await esp(300);
    const m1 = await fr.evaluate(id => { const M = window.__maqueta, de = () => (M.E.piezas.find(x => x.id === id) || {}).color, a = de(), c = document.querySelector('#mmues'), v = !c.hidden, b = [...c.querySelectorAll('.mco[data-co]')].find(x => x.dataset.co && x.dataset.co !== a); b.click(); const r = c.getBoundingClientRect(); return { v, a, puso: b.dataset.co, z: de(), entra: r.left >= 0 && r.top >= 0 && r.right <= innerWidth && r.bottom <= innerHeight }; }, id); ok(n + 'el muestrario se abre, entra y cambia el color', m1.v && m1.entra && m1.z === m1.puso, JSON.stringify(m1));
    await fr.evaluate(() => { document.querySelector('#mmues [data-x]').click(); window.__maqueta.elegir(null); });
    // un mueble: cada parte con su material (dos elecciones seguidas con el muestrario abierto) y el giro, corriendo el número; cada cosa se deshace de una vez
    const mz = await fr.evaluate(async () => { const M = window.__maqueta, q = { id: 'pzM', t: 'mueble', modelo: 'escritorio', x: 22, z: 2, r: 0 }; M.E.piezas.push(q); M.armarTodo(); M.cambio(); M.elegir(q); await new Promise(r => setTimeout(r, 900)); const b = document.querySelector('#minfo [data-zona] .mzb'), z = b && b.parentNode.dataset.zona; if (!b) return { z }; b.click(); await new Promise(r => setTimeout(r, 300)); const de = () => ((M.E.piezas.find(x => x.id === 'pzM') || {}).mat || {})[z], out = [de() || '']; for (const i of [3, 5]) { const L = document.querySelectorAll('#mmues .mmat button'); L[i].click(); await new Promise(r => setTimeout(r, 150)); out.push(de() === L[i].dataset.v ? de() : 'mal: ' + de()); } document.querySelector('#mmues [data-x]').click(); return { z, n: document.querySelectorAll('#minfo .mzb').length, out }; });
    ok(n + 'un mueble cambia de material por partes, varias veces seguidas', mz.n > 1 && mz.out[1] && mz.out[2] && !/mal/.test(mz.out.join()) && mz.out[1] !== mz.out[2], JSON.stringify(mz));
    const giro = () => fr.evaluate(() => Math.round(((window.__maqueta.E.piezas.find(x => x.id === 'pzM') || {}).r || 0) * 180 / Math.PI)), lg = await fr.evaluate(() => { const l = [...document.querySelectorAll('#minfo label')].find(x => /^Giro/.test(x.textContent.trim())); l.scrollIntoView({ block: 'center' }); const a = l.querySelector('span').getBoundingClientRect(), m = l.querySelector('.muni').getBoundingClientRect(); return { n: [a.left + 12, a.top + a.height / 2], mas: [m.right - 20, m.top + m.height / 2] }; });
    if (tac) await p.touchscreen.tap(...lg.mas); else { await p.mouse.move(...lg.n); await p.mouse.down(); for (let i = 1; i <= 8; i++) await p.mouse.move(lg.n[0] + i * 3, lg.n[1]); await p.mouse.up(); } await esp(300); const g1 = await giro(); await fr.evaluate(() => document.dispatchEvent(new KeyboardEvent('keydown', { key: 'z', ctrlKey: true, bubbles: true }))); await esp(300); const g2 = await giro();
    ok(n + (tac ? 'el + del giro lo corre 15°' : 'el giro se cambia arrastrando su nombre') + ' y se deshace de una vez', g1 === (tac ? 15 : 45) && g2 === 0, `${g1}° → ${g2}°`); await fr.evaluate(() => window.__maqueta.elegir(null));
    // los dos estilos de íconos: se cambia en Ajustes y toda la pantalla cambia en el momento
    const est = await fr.evaluate(() => { const M = window.__maqueta, d = document.documentElement, f = () => { const e = document.querySelector('#mbarra .v3'); return e ? getComputedStyle(e).backgroundImage.includes('volumen') : null; }, r = [d.dataset.iconos, f()]; M.juego.pausa(true); document.querySelector('[data-p=ajustes]').click(); document.querySelector('[data-ico=trazo]').click(); r.push(d.dataset.iconos, f(), M.motor.aj.iconos); document.querySelector('[data-ico=volumen]').click(); r.push(d.dataset.iconos, f(), M.motor.aj.iconos || ''); M.juego.pausa(false); return r; }); ok(n + 'Ajustes › Apariencia cambia los íconos de toda la pantalla', JSON.stringify(est) === JSON.stringify(['volumen', true, 'trazo', false, 'trazo', 'volumen', true, '']), JSON.stringify(est));
    await p.screenshot({ path: path.join(FOTOS, `pantalla-${W}.png`) }); ok(n + 'sin errores', !errs.length, errs.slice(0, 2).join(' | ')); await p.close(); } }

(async () => { await new Promise(r => srv.listen(0, '127.0.0.1', r)); const base = 'http://127.0.0.1:' + srv.address().port, t0 = Date.now();
  const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
  try { if (PARTES.includes('luz')) await parteLuz(b, base); if (PARTES.includes('lector')) await parteLector(b, base); if (PARTES.includes('plano')) await partePlano(b, base); if (PARTES.includes('colgado')) await parteColgado(b, base); if (PARTES.includes('vision')) await parteVision(b, base); if (PARTES.includes('construir')) await parteConstruir(b, base); if (PARTES.includes('obra')) await parteObra(b, base); if (PARTES.includes('pantalla')) await partePantalla(b, base); if (PARTES.includes('puertas')) await partePuertas(b, base); if (PARTES.includes('desarmar')) await parteDesarmar(b, base); if (PARTES.includes('2d')) await parte2d(b, base); if (PARTES.includes('prefs')) await partePrefs(b, base); if (PARTES.includes('pedir')) await partePedir(b, base); if (PARTES.includes('presencia')) await partePresencia(b, base); if (PARTES.includes('relevar')) await parteRelevar(b, base); if (PARTES.includes('inspector')) await parteInspector(b, base); if (PARTES.includes('conectar')) await parteConectar(b, base); if (PARTES.includes('copiar')) await parteCopiar(b, base); if (PARTES.includes('muebles')) await parteMuebles(b, base); if (PARTES.includes('ambientes')) await parteAmbientes(b, base); if (PARTES.includes('techos')) await parteTechos(b, base); if (PARTES.includes('pdf')) await partePlanoPdf(b, base); if (PARTES.includes('planta2d')) await partePlanta2d(b, base); if (PARTES.includes('paseo')) await partePaseo(b, base); if (PARTES.includes('herr')) await parteHerr(b, base); if (PARTES.includes('autos')) await parteAutos(b, base); }
  catch (e) { ok('La prueba terminó sin romperse', false, String(e).slice(0, 300)); }
  await b.close(); srv.close(); const mal = R.filter(x => !x[0]).length;
  console.log(`\n${R.length - mal} de ${R.length} pasan · ${Math.round((Date.now() - t0) / 1000)} s · capturas en ${FOTOS}`); process.exit(mal ? 1 : 0); })();
