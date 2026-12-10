// Escenas en la documentación 2D. Uso: node dosd.js excel|cero|fibra
const L = require('./lib.js'), { S, fs, path } = L, cual = process.argv[2] || 'excel';
const real = ms => new Promise(r => setTimeout(r, ms));
// baja el panel de la derecha hasta dejar a la vista un elemento, de a poco
async function bajarA(sel, arriba = 150, ms = 700) { const d = await S.P.evaluate(([s, a]) => { const e = document.querySelector(s); if (!e) return null; let L = e.parentElement; while (L && !(L.scrollHeight > L.clientHeight + 4 && /auto|scroll/.test(getComputedStyle(L).overflowY))) L = L.parentElement; if (!L) return null; window.__vL = L; return [L.scrollTop, L.scrollTop + e.getBoundingClientRect().top - L.getBoundingClientRect().top - a]; }, [sel, arriba]);
  if (!d) return; const n = Math.round(ms * L.FPS / 1000); for (let i = 1; i <= n; i++) { await S.P.evaluate(v => { window.__vL.scrollTop = v; }, d[0] + (d[1] - d[0]) * L.suave(i / n)); await L.cuadro(); } }
const cabVacio = (cid, nombre) => S.P.evaluate(([cid, nombre]) => { for (const k of Object.keys(__W.cabs)) delete __W.cabs[k]; __W.cabs[cid] = { cap: 42, items: [], links: [], ports: {}, name: nombre }; __V.cid = cid; __V.sel = null; __V.fit = true; OndiRed.pintar(document.getElementById('box'), __H, __V); }, [cid, nombre]);
(async () => { const x = await L.abrir(cual), P = x.P; await P.goto(x.base + '/_p/host.html#2d-ed'); await real(700);
  if (cual === 'excel') { await cabVacio('RACK-01', 'Sala técnica'); await real(300); await L.pausar(); await L.capa();
    await L.cartel('1', 'De Excel al rack', 'Subís el mapeo que ya tenés y Ondi arma el rack con sus cables');
    const J = JSON.parse(fs.readFileSync(path.join(__dirname, 'mapeo-video.json'), 'utf8')), raya = '<td>—————————</td>';
    const t1 = '<table><tr class="tt"><td colspan="6">Patchera - A</td></tr><tr class="h"><td>Pachera A</td><td>Equipo</td><td>Conectado</td><td>Descripción</td><td>Confirmado</td><td>Patchcord</td></tr>' + [1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map(b => { const f = J.filas.find(z => z[0] === b); return '<tr class="g"><td class="n">' + b + '</td>' + (f ? `<td><b>${f[1]}</b></td><td class="p">${f[2]}</td><td>${f[3]}</td><td style="background:#fff;color:#2E9E5B;font-weight:700">ok</td><td style="background:#fff"><b>${f[4]}</b></td>` : raya + '<td class="p"><b>Libre</b></td>' + raya + '<td style="background:#fff"></td><td style="background:#fff"></td>') + '</tr>'; }).join('') + '</table>';
    const t2 = '<table><tr class="tt"><td colspan="2" style="background:#fff">Frente - RACK 01</td></tr>' + J.frente.map(([u, n], i) => n ? `<tr><td class="g" style="background:#d9d9d9;text-align:center">${u}</td><td style="text-align:center"${/U2/.test(n) ? ' rowspan="2"' : ''}>${n}</td></tr>` : (i && /U2/.test(J.frente[i - 1][1]) ? `<tr><td style="background:#d9d9d9;text-align:center">${u}</td></tr>` : `<tr><td style="background:#d9d9d9;text-align:center">${u}</td><td></td></tr>`)).join('') + '</table>';
    await L.rotulo('El mapeo del rack, como ya lo tenés en Excel o Google Sheets', 'Una tabla por patchera y el frente del rack, U por U'); await L.hoja('mapeo-sala-tecnica.xlsx', t1 + t2); await L.pasar(900); await L.quieto(4600);
    await L.hoja('', '', false); await L.pasar(600);
    await L.rotulo('En el rack vacío: «Importar el mapeo de un rack»', 'Con Editar prendido, a la derecha'); await bajarA('label:has(input[data-r="mapasub"])', 190); await L.quieto(900);
    let s = await L.cen('label:has(input[data-r="mapasub"])'); await L.clic(s[0], s[1], 200); await P.setInputFiles('input[data-r="mapasub"]', path.join(__dirname, 'mapeo-video.xlsx'));
    for (let i = 0; i < 30 && !(await P.$('[data-r="mapaok"]')); i++) { await real(100); await P.clock.fastForward(20); } L.ev('aparece');
    await bajarA('.red-mapa', 110, 300); await L.rotulo('Ondi lee la planilla y te muestra lo que encontró', 'Equipos, patcheras y bocas con patch cord'); await L.pasar(500); await L.quieto(3400);
    s = await L.cen('[data-r="mapaok"]'); await L.rotulo('«Cargar al rack»', ''); await L.clic(s[0], s[1], 300, 'cargar'); await real(500);
    await bajarA('.red-mapa', 110, 300); await L.rotulo('Listo: cada equipo en su U y cada boca con su patch cord', 'Con el largo y el color del cable, y a dónde va cada boca'); await L.pasar(600); await L.quieto(2600);
    for (let i = 0; i < 3; i++) { s = await L.cen('[data-r="zoom"][data-v="0.3"]'); await L.clic(s[0], s[1], 250); } await L.quieto(600);
    // pasar el mouse por el rack: el dibujo resalta por dónde va
    const r = await P.evaluate(() => { const e = document.querySelector('.red-fr svg, .red-fr'); const q = e.getBoundingClientRect(); return [q.left, q.top, q.width, q.height]; });
    await L.ir(390, 260, 900); await L.pasar(400); await L.ir(420, 420, 1100); await L.quieto(1400); await L.rotulo('', ''); await L.pasar(500); }
  if (cual === 'cero') { await cabVacio('RACK-02', 'Rack nuevo'); await real(300); await L.pausar(); await L.capa();
    await L.cartel('2', 'Armar un rack desde cero', 'Elegís los equipos del catálogo y quedan en su lugar');
    await L.rotulo('Tocá un equipo del catálogo', 'Queda en la primera U libre, de arriba hacia abajo'); await L.quieto(1300);
    for (const [k, t] of [['pc24', 0], ['org', 0], ['sw24', 1], ['org', 0], ['pc24', 0], ['org', 0], ['sw24', 0], ['ups', 2]]) { if (!(await P.$(`[data-r="addc"][data-v="${k}"]`))) { console.log('no está en el catálogo a la vista:', k); continue; }
      await bajarA(`[data-r="addc"][data-v="${k}"]`, 260, 250); const s = await L.cen(`[data-r="addc"][data-v="${k}"]`); await L.clic(s[0], s[1], 380, k === 'ups' ? 'equipo-pesado' : 'equipo');
      if (t === 1) await L.rotulo('Patcheras, organizadores, switches, UPS…', 'Más de 200 equipos, con marcas y modelos reales'); if (t === 2) await L.rotulo('Lo pesado, abajo', 'Y la revisión te avisa si algo quedó mal ubicado'); }
    await L.quieto(1600);
    // elegir el switch y ponerle nombre
    const sw = await P.evaluate(() => { const e = document.querySelector('[data-it="sw241"]'); if (!e) return null; const q = e.getBoundingClientRect(); return [q.left + q.width * 0.2, q.top + q.height / 2]; });
    if (sw) { await L.rotulo('Tocá un equipo para ver y editar sus datos', 'Nombre, modelo, IP, puertos, VLAN…'); await L.clic(sw[0], sw[1], 500); const inp = 'input[data-o="it"][data-k="name"]';
      if (await P.$(inp)) { await bajarA(inp, 200, 300); const s = await L.cen(inp); await L.clic(s[0], s[1], 200); for (const ch of 'SW-OFICINA-1') { L.ev('tecla'); await P.keyboard.type(ch); await L.cuadro(); await L.cuadro(); } L.ev('ajuste'); await P.keyboard.press('Tab'); await L.pasar(500); } await L.quieto(1800); }
    await L.rotulo('', ''); await L.pasar(500); }
  if (cual === 'fibra') { await P.evaluate(() => { __V.fit = true; OndiRed.pintar(document.getElementById('box'), __H, __V); }); await real(300); await L.pausar(); await L.capa();
    await L.cartel('5', 'Editar lo que ya está', 'Cambiar conectores, mover equipos, corregir un cable');
    await L.rotulo('La patchera de fibra: de LC a SC, y cuántos conectores tiene', 'Tocás la patchera y elegís en «Conectores»'); await L.quieto(900);
    const g = await P.evaluate(() => { const e = document.querySelector('[data-it="ff"]'); const q = e.getBoundingClientRect(); return [q.left + q.width * 0.25, q.top + q.height / 2]; }); await L.clic(g[0], g[1], 500);
    if (!(await P.$('select[data-k="fcon"]'))) { await P.evaluate(() => { __V.sel = ['ff']; OndiRed.pintar(document.getElementById('box'), __H, __V); }); await L.pasar(200); }
    await bajarA('select[data-k="fcon"]', 230); let s = await L.cen('select[data-k="fcon"]'); await L.clic(s[0], s[1], 250); L.ev('ajuste'); await P.selectOption('select[data-k="fcon"]', 'SC/APC'); await L.pasar(500); await L.quieto(900);
    await bajarA('select[data-k="fon"]', 230, 200); s = await L.cen('select[data-k="fon"]'); await L.clic(s[0], s[1], 250); L.ev('ajuste'); await P.selectOption('select[data-k="fon"]', '12'); await L.pasar(500);
    await L.rotulo('Los patch cords y las fibras que ya estaban, quedan', 'Y si algo quedaría afuera, Ondi no te deja y te dice qué sacar'); await L.quieto(3600); await L.rotulo('', ''); await L.pasar(500); }
  await L.cerrar(x, cual); })().catch(e => { console.error(e); process.exit(1); });
