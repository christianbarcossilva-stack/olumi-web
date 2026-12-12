// Rodaje del video de Olumi: cuadro por cuadro, con el reloj de la página frenado (30 cuadros por segundo exactos).
// Horizontal: escenario 1280×720 CSS × 1,5 = 1920×1080. Vertical: 540×960 CSS × 2 = 1080×1920.
// Cada escena anota sus eventos (clic, tecla, tarjeta, aviso, firma, cobro…) con su cuadro: de ahí sale el sonido (sonido.py).
const A = require('./arnes.js'), fs = require('fs'), path = require('path');
const FPS = 30, SECO = process.env.SECO === '1';
const S = { N: 0, P: null, OUT: null, ult: null, EV: [], cur: null, dedo: null, x: null, nombre: '' };
const ev = (tipo, mas) => { S.EV.push(Object.assign({ f: S.N, tipo }, mas || {})); };
const nom = n => path.join(S.OUT, 'f' + String(n).padStart(5, '0') + '.jpg');
const E = (fn, ...a) => S.P.evaluate(([fn, a]) => window.E[fn](...a), [fn, a]);
async function cuadro() {
  await S.P.clock.fastForward(1000 / FPS);
  await S.P.evaluate(() => window.E.domarTodo()).catch(() => 0);
  S.ult = nom(S.N++);
  if (!SECO) { const r = await S.cdp.send('Page.captureScreenshot', { format: 'jpeg', quality: 93, clip: S.clip }); fs.writeFileSync(S.ult, Buffer.from(r.data, 'base64')); }
  if (S.N % 60 === 0) { const t = Date.now(); console.log('  ', S.nombre, S.N, 'cuadros', S.t ? ((t - S.t) / 60).toFixed(0) + ' ms/cuadro' : ''); S.t = t; }
}
const pasar = async ms => { for (let i = 0, n = Math.round(ms * FPS / 1000); i < n; i++) await cuadro(); };
const hasta = async f => { while (S.N < f) await cuadro(); };          // sigue grabando hasta el cuadro f (para caer en el compás)
const red = (ms = 120) => S.P.waitForTimeout(ms);                         // deja que contesten las llamadas a la base simulada (sin mover el reloj)
async function pausar() {   // frena el reloj un poco adelante del que va más adelantado (la maqueta 3D a veces se adelanta)
  for (const m of [1000, 4000, 10000]) { let t = 0; for (const f of S.P.frames()) t = Math.max(t, await f.evaluate(() => Date.now()).catch(() => 0));
    try { await S.P.clock.pauseAt(new Date(t + m)); await S.P.clock.fastForward(50); return; } catch (e) { console.log('pausar: reintento', e.message.slice(0, 60)); } }
  throw new Error('no se pudo frenar el reloj'); }
const suave = t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
// --- cursor (escritorio) o dedo (teléfono) ---
async function ponCur(x, y, op = {}) { await E('cursor', x, y, op); }
async function ir(x, y, ms = 650, dedo = false) {
  const c = dedo ? 'dedo' : 'cur', p0 = S[c] || [x + (dedo ? 0 : 140), y + (dedo ? 60 : 90)], n = Math.max(1, Math.round(ms * FPS / 1000));
  if (!S[c]) await ponCur(p0[0], p0[1], { dedo, o: 1, ms: 300 });
  for (let i = 1; i <= n; i++) { const k = suave(i / n), xx = p0[0] + (x - p0[0]) * k, yy = p0[1] + (y - p0[1]) * k - Math.sin(Math.PI * k) * (dedo ? 30 : 0); await ponCur(xx, yy, { dedo }); await S.P.mouse.move(xx, yy); await cuadro(); }
  S[c] = [x, y];
}
async function donde(id, sel, ax, ay) { const p = await E('donde', id, sel, ax == null ? .5 : ax, ay == null ? .5 : ay); if (!p) throw new Error('no está ' + sel + ' en ' + id); return p; }
// clic real: el ratón de Playwright toca el escenario y el navegador lo pasa al iframe (aunque esté escalado)
async function clic(id, sel, op = {}) {
  const p = await donde(id, sel, op.ax, op.ay), dedo = !!op.dedo;
  await ir(p[0] + (op.dx || 0), p[1] + (op.dy || 0), op.ms || 650, dedo); await pasar(op.antes == null ? 120 : op.antes);
  await ponCur(null, null, { dedo, clic: true, abajo: true }); ev(op.ev || 'clic'); await S.P.mouse.down(); await cuadro(); await S.P.mouse.up(); await red(op.red || 120);
  await ponCur(null, null, { dedo, abajo: false }); await pasar(op.tras == null ? 300 : op.tras);
}
async function teclear(texto, op = {}) { const cada = op.cada || 2; for (const ch of texto) { await S.P.keyboard.type(ch); if (ch !== ' ') ev('tecla'); for (let k = 0; k < cada; k++) await cuadro(); } }
async function fuera(dedo = false) { await ponCur(null, null, { dedo, o: 0, ms: 300 }); S[dedo ? 'dedo' : 'cur'] = null; }
// --- dentro de la app ---
const enApp = (id, js) => S.P.evaluate(([id, js]) => window.E.fr(id).__t.ev(js), [id, js]);
const enDoc = (id, fn, arg) => S.P.evaluate(([id, fn, arg]) => (new Function('d', 'arg', fn))(window.E.doc(id), arg), [id, fn.toString().replace(/^[^{]*{|}$/g, ''), arg]);
// desplaza un contenedor de la app de a poco (scroll suave a mano: el del navegador no sigue al reloj)
async function desplazar(id, sel, dy, ms = 800) { const n = Math.max(1, Math.round(ms * FPS / 1000)); const y0 = await S.P.evaluate(([id, sel]) => { const d = window.E.doc(id), e = sel ? d.querySelector(sel) : d.scrollingElement; return e.scrollTop; }, [id, sel]);
  for (let i = 1; i <= n; i++) { const y = y0 + dy * suave(i / n); await S.P.evaluate(([id, sel, y]) => { const d = window.E.doc(id), e = sel ? d.querySelector(sel) : d.scrollingElement; e.scrollTop = y; }, [id, sel, y]); await cuadro(); } }
// --- abrir y cerrar ---
async function abrir(nombre, op = {}) {
  const vert = op.f === 'v';
  S.nombre = nombre; S.OUT = path.join(__dirname, 'cuadros', nombre); if (!SECO) { fs.rmSync(S.OUT, { recursive: true, force: true }); fs.mkdirSync(S.OUT, { recursive: true }); }
  S.N = 0; S.EV = []; S.cur = null; S.dedo = null;
  const x = await A.abrir(Object.assign({ w: vert ? 540 : 1280, h: vert ? 960 : 720, dsf: vert ? 2 : 1.5, vista: op.vista || 'tickets' }, op));
  S.P = x.P; S.x = x; S.cdp = await x.P.context().newCDPSession(x.P); S.clip = { x: 0, y: 0, width: vert ? 540 : 1280, height: vert ? 960 : 720, scale: vert ? 2 : 1.5 };
  await x.P.goto(x.local + '/_v/escenario.html?f=' + (vert ? 'v' : 'h'));
  return x;
}
// carga una ventana con la app (o la página pública) y espera a que esté lista, todavía con el reloj andando
async function ventana(id, op) {
  const x = S.x, q = op.q || '', src = op.src || ('/olumi/beta/_prueba.html' + q);
  await E('app', id, Object.assign({}, op, { src }));
  const t0 = Date.now(); while (Date.now() - t0 < 25000) { const ok = await S.P.evaluate(id => { try { const w = window.E.fr(id); return !!(w && w.location.href !== 'about:blank' && w.document.readyState === 'complete' && (w.__t || !/_prueba/.test(w.location.pathname))); } catch (e) { return false; } }, id); if (ok) break; await S.P.waitForTimeout(250); }
  // lo que se ve en el video y no es de la app: el cartelito «Prueba» de la beta se esconde
  await S.P.evaluate(id => { const d = window.E.doc(id); if (d && !d.getElementById('vvid')) { const st = d.createElement('style'); st.id = 'vvid'; st.textContent = 'html body #pie p.note.beta-note.chip.beta-chip,html body p.note.beta-note.chip.beta-chip,html body .beta-chip.beta-chip{display:none!important;visibility:hidden!important}'; (d.head || d.documentElement).appendChild(st); } }, id).catch(() => 0);
  if (op.listo) { const t1 = Date.now(); while (Date.now() - t1 < 30000) { const ok = await S.P.evaluate(([id, s]) => { try { return !!window.E.doc(id).querySelector(s); } catch (e) { return false; } }, [id, op.listo]); if (ok) break; await S.P.waitForTimeout(250); } }
  return id;
}
async function cerrar(extra) {
  const x = S.x; fs.writeFileSync(path.join(__dirname, 'cuadros', S.nombre + '.json'), JSON.stringify(Object.assign({ escena: S.nombre, n: S.N, ev: S.EV }, extra || {})));
  await x.ctx.close(); await x.b.close(); A.srv.close(); console.log('listo', S.nombre, S.N, 'cuadros (' + (S.N / FPS).toFixed(2) + ' s),', S.EV.length, 'eventos');
}
// la firma del cliente con el dedo sobre el lienzo de la app: lazos de cursiva y un subrayado (dos trazos), en n cuadros
async function firmar(id, n = 48) {
  const [cx, cy, cw, ch] = await donde(id, '#sigCv'), X = u => cx - cw / 2 + cw * u, Y = v => cy - ch / 2 + ch * v;
  const lazo = [], sub = [], n1 = Math.round(n * .78), n2 = n - n1;
  for (let i = 0; i <= n1 * 4; i++) { const t = i / (n1 * 4); lazo.push([X(.09 + .74 * t - .04 * Math.sin(2 * Math.PI * 6.5 * t)), Y(.42 - .17 * Math.cos(2 * Math.PI * 6.5 * t) * (1 - .35 * t) - .08 * Math.sin(2 * Math.PI * 1.1 * t))]); }
  for (let i = 0; i <= n2 * 4; i++) { const u = i / (n2 * 4); sub.push([X(.11 + .78 * u), Y(.74 - .07 * Math.sin(Math.PI * u))]); }
  ev('firma', { dur: n });
  for (const tr of [lazo, sub]) {
    await ir(tr[0][0], tr[0][1], 220, true); await ponCur(null, null, { dedo: true, abajo: true }); await S.P.mouse.move(tr[0][0], tr[0][1]); await S.P.mouse.down();
    for (let i = 1; i < tr.length; i++) { await S.P.mouse.move(tr[i][0], tr[i][1]); if (i % 4 === 0) { await ponCur(tr[i][0], tr[i][1], { dedo: true }); await cuadro(); } }
    await S.P.mouse.up(); await ponCur(null, null, { dedo: true, abajo: false }); S.dedo = tr[tr.length - 1];
  }
}
// el color de fondo de la página de una ventana (para pintar la barra de estado del teléfono igual)
const fondo = async id => { await S.P.waitForTimeout(300); return S.P.evaluate(id => { const d = window.E.doc(id), c = getComputedStyle(d.body).backgroundColor; return c && c !== 'rgba(0, 0, 0, 0)' ? c : getComputedStyle(d.documentElement).backgroundColor; }, id); };
// la próxima foto que «sube» la app (el contenido de un archivo no llega a la base simulada)
const subir = async (frame, sel, archivo) => { require('./falso.js').PROXIMAS.push(archivo); await frame.setInputFiles(sel, archivo); };
module.exports = { subir, firmar, fondo, S, E, ev, cuadro, pasar, hasta, red, pausar, ir, donde, clic, teclear, fuera, enApp, enDoc, desplazar, abrir, ventana, cerrar, ponCur, FPS, SECO, A };
