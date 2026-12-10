// Escenas en el inspector 3D (rack de prueba inventado). Uso: node tresd.js armado|cables
const L = require('./lib.js'), { S } = L, cual = process.argv[2] || 'armado';
(async () => { const x = await L.abrir(cual), P = x.P; S.arriba = true; await P.goto(x.base + '/_p/host.html?abrir=1'); const fr = await (await P.waitForSelector('#mf')).contentFrame();
  for (let i = 0; i < 600; i++) { if (await fr.evaluate(() => !!(window.__maqueta && window.__maqueta._ins && window.__maqueta._ins.on())).catch(() => false)) break; await new Promise(r => setTimeout(r, 100)); }
  await new Promise(r => setTimeout(r, 2500)); await L.pausar(); await L.asentar(1500); await L.capa();
  const enFr = async sel => { const r = await fr.evaluate(s => { const e = [...document.querySelectorAll(s)].find(e => e.offsetParent); if (!e) return null; const q = e.getBoundingClientRect(); return [q.left + q.width / 2, q.top + q.height / 2]; }, sel); if (!r) throw new Error('no está ' + sel); return r; };
  const porTexto = async t => { const r = await fr.evaluate(t => { const e = [...document.querySelectorAll('button')].find(b => b.offsetParent && b.textContent.trim() === t); if (!e) return null; const q = e.getBoundingClientRect(); return [q.left + q.width / 2, q.top + q.height / 2]; }, t); if (!r) throw new Error('no está el botón ' + t); return r; };
  const pos = k => fr.evaluate(k => { const I = window.__maqueta._ins._estado(), M = window.__maqueta.motor, T = M.THREE, mk = I.con.mk; if (!mk) return null; const m = new T.Matrix4(), v = new T.Vector3(), r = M.canvas.getBoundingClientRect(), i = I.con.keys.indexOf(k); if (i < 0) return null;
    mk.getMatrixAt(i, m); v.setFromMatrixPosition(m); mk.parent.localToWorld(v); M.cam.updateMatrixWorld(); v.project(M.cam); const x0 = (v.x + 1) / 2 * r.width, y0 = (1 - v.y) / 2 * r.height, da = (x, y) => { const h = M.tocar(r.left + x, r.top + y, [mk])[0]; return h && I.con.keys[h.instanceId] === k; };
    for (let rad = 0; rad <= 160; rad += 3) for (let a = 0; a < 6.28; a += rad ? 3 / rad : 7) { const x = x0 + rad * Math.cos(a), y = y0 + rad * Math.sin(a); if (da(x, y)) { let sx = 0, sy = 0, n = 0; for (let dx = -10; dx <= 10; dx += 2) for (let dy = -10; dy <= 10; dy += 2) if (da(x + dx, y + dy)) { sx += x + dx; sy += y + dy; n++; } return [r.left + sx / n, r.top + sy / n]; } } return null; }, k);
  const tecla = k => fr.evaluate(k => document.dispatchEvent(new KeyboardEvent('keydown', { key: k, bubbles: true })), k);
  if (cual === 'armado') { S.arriba = 318; await L.cartel('3', 'El rack en 3D', 'Cada equipo en su U, con sus bocas y sus cables');
    await L.rotulo('«Ver el armado»: el rack se arma pieza por pieza', 'Primero los equipos, de abajo hacia arriba; después los cables'); await L.pasar(900);
    const b = await enFr('.ins-play'); await L.clic(b[0], b[1], 200); L.ev('armar', await fr.evaluate(() => { const I = window.__maqueta._ins._estado(); return { N: I.eqs.length, nC: I.cables.length, seg: I.anim ? I.anim.dur : 0, hace: I.anim ? (performance.now() - I.anim.t0) / 1000 : 0, cap: I.capas.cables }; }));
    for (let i = 0; i < 17 * 30; i++) { await L.cuadro(); if (i > 60 && i % 15 === 0 && await fr.evaluate(() => !window.__maqueta._ins._estado().anim).catch(() => false)) break; } L.ev('armado-fin');
    await L.pasar(900); await tecla('j'); S.arriba = true; await L.rotulo('', ''); await L.pasar(400);
    await L.rotulo('Giralo con el mouse', 'Mirá el frente, los costados y la parte de atrás'); await L.arrastrar([560, 420], [900, 400], 2200, ['giro', 'giro-fin']); await L.pasar(700); await L.arrastrar([900, 400], [420, 380], 2600, ['giro', 'giro-fin']); await L.pasar(900);
    await L.rotulo('', ''); await L.pasar(500); }
  if (cual === 'cables') { await L.cartel('4', 'Cablear en 3D', 'Tocás una boca y la otra, o arrastrás el cable');
    await L.rotulo('El botón del cable prende las bocas', 'Grises: libres. Verdes: ya tienen cable'); await L.pasar(700);
    const bc = await enFr('[data-a="conectar"]'); await L.clic(bc[0], bc[1], 500, 'modo'); await tecla('j'); await L.pasar(700);
    let A = await pos('pd:p10'); await L.rotulo('Acercate con la rueda, como en cualquier editor 3D', 'Para ver bien dónde va cada cable'); await L.ir(A[0], A[1], 900); await L.rueda(-3200, 28, 2); await L.pasar(900);
    await L.rotulo('Tocá la boca de la patchera y después el puerto del switch', 'Así se tira un patch cord'); await L.pasar(500);
    A = await pos('pc:p7'); let B = await pos('s3:p7'); await L.clic(A[0], A[1], 500, 'boca'); await L.clic(B[0], B[1], 900, 'cable'); await L.pasar(600);
    await L.rotulo('Ondi pasa sola a la boca siguiente y te propone el puerto', 'Si es ese, un toque. Si no, tocás el que sea'); await L.pasar(900);
    for (let i = 0; i < 2; i++) { const s = await enFr('[data-a="con-sug"]'); await L.clic(s[0], s[1], 900, 'cable'); } await tecla('Escape'); await L.pasar(600);
    await L.rotulo('También se arrastra de una boca a la otra', 'La línea punteada muestra a dónde va'); await L.pasar(500);
    A = await pos('pc:p12'); B = await pos('s3:p12'); await L.arrastrar(A, B, 1500, ['boca', 'cable']); await L.pasar(900);
    await L.rotulo('Para mover un cable, arrastrá su punta a otro puerto', 'La otra punta queda donde estaba'); await L.pasar(500);
    A = await pos('s3:p12'); B = await pos('s3:p20'); await L.arrastrar(A, B, 1500, ['saca-punta', 'cable']); await L.pasar(1100);
    await L.rotulo('Para sacarlo: tocá su boca verde y «Sacar el cable»', 'Y con Ctrl+Z vuelve'); await L.pasar(500);
    A = await pos('pc:p12'); await L.clic(A[0], A[1], 700, 'boca'); const bx = await enFr('[data-a="con-sacar"]'); await L.clic(bx[0], bx[1], 1100, 'saca');
    await L.rotulo('', ''); await L.rueda(3200, 28, 2); await L.pasar(900); }
  await L.cerrar(x, cual); })().catch(e => { console.error(e); process.exit(1); });
