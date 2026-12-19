/* Ondi Wifi · la aplicación: estado, deshacer, cálculo, paneles, barra, teclado, proyectos y la conexión con Ondi web.
   Corre igual en unitytech.uy/ondi/herr/wifi/ y adentro de Ondi Scanner (127.0.0.1:47800/ondi/herr/wifi/), sin internet. */
(function () {
'use strict';
const OW = window.OW = window.OW || {};
const D = window.OndiDatos, M = window.OndiModelo;
const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const fmt = OW.fmt = (v, n = 0) => (v < 0 ? '−' : '') + Math.abs(v).toFixed(n).replace('.', ',');
const ls = { get: k => { try { return localStorage.getItem(k); } catch (e) { return null; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch (e) {} } };
const EMBEBIDO = new URLSearchParams(location.search).get('en') === 'ondi';
// suena solo si la persona ya tocó algo (el navegador no deja sonar antes, y al abrir no corresponde)
const sonidoOn = () => { try { return !window.UTsonido || window.UTsonido.on(); } catch (e) { return true; } };
const sonar = OW.sonar = n => { try { if (navigator.userActivation && !navigator.userActivation.hasBeenActive) return; window.UTsonido && window.UTsonido.tocar(n); } catch (e) {} };

/* ======================================================================
   Estado
   ====================================================================== */
const E = OW.E = {
  p: null, rutas: {}, imgs: {}, blobs: {}, pisoId: null, sel: null, herr: 'sel', vistas: {}, dib: null, iman: null, mat: 'ladrillo', modelo: D.MODELO_INICIAL,
  capas: Object.assign({ plano: true, opPlano: .9, negativo: true, calor: true, opCalor: .72, paredes: true, aberturas: true, zonas: true, aps: true, medidos: false, rutas: true, etiquetas: true, requisito: true }, JSON.parse(ls.get('ondi.wifi.capas') || '{}')),
  hist: { atras: [], adelante: [] }, tab: 'detalles', guardado: true, panelMedir: false
};
OW.pisoActual = () => E.p && (E.p.pisos.find(p => p.id === E.pisoId) || E.p.pisos[0]);
const aj = () => E.p.ajustes;
/* ---------- lo que pide el cliente: los que vienen (datos.js) y los que arma cada uno (se guardan en el proyecto) ---------- */
OW.reqsPropios = () => (E.p && E.p.ajustes.reqs) || {};
OW.hayReq = k => !!(D.REQUISITOS[k] || OW.reqsPropios()[k]);
OW.req = k => OW.reqsPropios()[k] || D.REQUISITOS[k] || D.REQUISITOS.datos;
OW.reqLista = () => D.ORDEN_REQ.map(k => [k, D.REQUISITOS[k]]).concat(Object.entries(OW.reqsPropios()));
OW.reqTexto = r => `${fmt(r.senal)} dBm, SNR ${r.snr} dB${r.segunda ? ', segundo AP ' + fmt(r.segunda) + ' dBm' : ''}`;
OW.reqNombre = r => r.propio ? r.n : OW.t ? OW.t(r.n.toLowerCase()) : r.n.toLowerCase();

/* ---------- deshacer y rehacer (fotos de la estructura; los datos medidos y los planos no cambian) ---------- */
OW.foto = () => JSON.stringify({ nombre: E.p.nombre, ajustes: E.p.ajustes, pisos: E.p.pisos });
OW.registrar = function (foto, nombre) { E.hist.atras.push({ foto, nombre }); if (E.hist.atras.length > 100) E.hist.atras.shift(); E.hist.adelante = []; pintarHist(); };
function aplicarFoto(f) { const d = JSON.parse(f); E.p.nombre = d.nombre; E.p.ajustes = d.ajustes; E.p.pisos = d.pisos; D.ponerPropios(d.ajustes.modelos); if (!E.p.pisos.find(p => p.id === E.pisoId)) E.pisoId = E.p.pisos[0].id;
  if (E.sel && !buscarSel(E.sel)) E.sel = null; }
OW.deshacer = function () { if (E.dib) { if (E.dib.tipo === 'zona' && E.dib.pts.length > 1) { E.dib.pts.pop(); OW.redibujar(); return; } E.dib = null; OW.redibujar(); return; }
  if (OW.C.activo && OW.deshacerMarca()) return;
  const h = E.hist.atras.pop(); if (!h) return; E.hist.adelante.push({ foto: OW.foto(), nombre: h.nombre }); aplicarFoto(h.foto); OW.toast(OW.t('Deshecho') + ': ' + OW.t(h.nombre).toLowerCase()); cambio(true); pintarTodo(); };
OW.rehacer = function () { const h = E.hist.adelante.pop(); if (!h) return; E.hist.atras.push({ foto: OW.foto(), nombre: h.nombre }); aplicarFoto(h.foto); OW.toast(OW.t('Rehecho') + ': ' + OW.t(h.nombre).toLowerCase()); cambio(true); pintarTodo(); };
// hace un cambio con su paso de deshacer
function hacer(nombre, f, recalcular = true) { const foto = OW.foto(); const r = f(); OW.registrar(foto, nombre); cambio(recalcular); return r; }
OW.hacer = hacer;
function pintarHist() { $('#deshacer').disabled = !E.hist.atras.length; $('#rehacer').disabled = !E.hist.adelante.length;
  $('#deshacer').title = E.hist.atras.length ? OW.t('Deshacer') + ': ' + OW.t(E.hist.atras[E.hist.atras.length - 1].nombre).toLowerCase() + ' (Ctrl+Z)' : OW.t('Deshacer (Ctrl+Z)'); }

/* ---------- cada cambio: guardar en el navegador y recalcular ---------- */
let tGuardar = 0, tCalc = 0;
function cambio(recalcular, automatico) { E.guardado = false; if (!automatico) E.p.cambiado = Date.now(); // automático: el plan de canales que se reacomoda solo (no es un cambio de la persona)
  pintarGuardado(); clearTimeout(tGuardar); tGuardar = setTimeout(guardar, 700); if (recalcular) OW.recalcular(); OW.redibujar(); pintarPanelLuego(); pintarVacio(); }
OW.cambio = cambio;
function pintarGuardado() { const el = $('#guardado'); if (!el) return;
  if (OW.enOndi && E.p) { const o = E.p.ondi, al = o && !(E.p.cambiado > o.t); el.textContent = !o ? 'Sin guardar en Ondi' : al ? 'Guardado en Ondi' : 'Cambios sin guardar en Ondi';
    el.title = o ? `Estudio de Ondi${o.cliente ? ' de ' + o.cliente : ''}. Mientras tanto se guarda en este navegador.` : 'Se guarda en este navegador. Para que lo vea tu equipo: menú del proyecto › Guardar en Ondi.'; el.classList.toggle('pendiente', !al); return; }
  el.textContent = OW.BD.ok === false ? 'Sin guardar: bajá el archivo' : E.guardado ? 'Guardado' : 'Guardando…';
  el.title = OW.BD.ok === false ? 'Este navegador no deja guardar (ventana privada): bajá el proyecto como archivo .ondiwifi' : 'Se guarda solo en este navegador. Para llevarlo a otra compu, bajá el archivo .ondiwifi.'; }
OW.pintarGuardado = pintarGuardado;
async function guardar() {
  if (!E.p || OW.BD.ok === false) { pintarGuardado(); return; }
  const n = E.p.pisos.reduce((s, p) => ({ aps: s.aps + p.aps.length, rutas: s.rutas + p.rutas.length }), { aps: 0, rutas: 0 });
  try { await OW.BD.guardar({ id: E.p.id, nombre: E.p.nombre, cambiado: E.p.cambiado, resumen: { pisos: E.p.pisos.length, aps: n.aps, rutas: n.rutas }, datos: E.p }); E.guardado = true; ls.set('ondi.wifi.ultimo', E.p.id); }
  catch (e) { OW.BD.ok = false; }
  pintarGuardado();
}
window.addEventListener('beforeunload', () => { if (!E.guardado) guardar(); });

/* ======================================================================
   Abrir proyectos
   ====================================================================== */
async function abrirProyecto(p, rutas, imagenes, nuevoEnBD) {
  if (OW.C.activo) OW.terminarMedicion();
  E.p = p; E.rutas = rutas || {}; E.sel = null; E.dib = null; E.vistas = {}; E.hist = { atras: [], adelante: [] }; E.pisoId = p.pisos[0].id;
  p.ajustes = Object.assign(OW.proyectoNuevo().ajustes, p.ajustes || {}); D.ponerPropios(p.ajustes.modelos); E.propuesta = null;
  if (!D.MODELOS[E.modelo]) E.modelo = D.MODELO_INICIAL;
  CAMPOS.clear(); MED.version = ''; OW.calor = null;
  for (const [id, b] of Object.entries(imagenes || {})) { E.blobs[id] = b; if (nuevoEnBD) try { await OW.BD.guardarImagen(id, b); } catch (e) {} }
  if (nuevoEnBD) for (const [id, d] of Object.entries(E.rutas)) try { await OW.BD.guardarRuta(id, d); } catch (e) {}
  // los datos medidos y los planos que no están en memoria se traen de la base
  for (const pi of p.pisos) { for (const r of pi.rutas) if (!E.rutas[r.id]) { try { const x = await OW.BD.leerRuta(r.id); if (x) E.rutas[r.id] = x.datos; } catch (e) {} }
    if (pi.plano && pi.plano.img && !E.blobs[pi.plano.img]) { try { const x = await OW.BD.leerImagen(pi.plano.img); if (x) E.blobs[pi.plano.img] = x.blob; } catch (e) {} }
    if (pi.plano && pi.plano.img && E.blobs[pi.plano.img] && !E.imgs[pi.plano.img]) await cargarImagen(pi.plano.img); }
  pintarTodo(); OW.ajustarVista(); OW.pintarEstado(); OW.recalcular(); planCanalesLuego(); if (nuevoEnBD) guardar(); else { E.guardado = true; pintarGuardado(); }
  ls.set('ondi.wifi.ultimo', p.id);
}
OW.abrirProyecto = abrirProyecto;
function cargarImagen(id) { return new Promise(ok => { const b = E.blobs[id]; if (!b) return ok(); const im = new Image(); im.onload = () => { E.imgs[id] = im; ok(); OW.redibujar(); }; im.onerror = () => ok(); im.src = URL.createObjectURL(b); }); }
async function abrirGuardado(id) { const r = await OW.BD.leer(id); if (!r) { OW.toast('No encontré ese proyecto en este navegador.'); return; } await abrirProyecto(r.datos); }
async function nuevoProyecto(ejemplo) { const p = ejemplo ? OW.ejemplo() : OW.proyectoNuevo(); await abrirProyecto(p, {}, {}, true); if (!ejemplo) setHerr('sel'); sonar('listo'); }
OW.nuevoProyecto = nuevoProyecto;

/* ======================================================================
   Cálculo: la señal de cada AP (en segundo plano) y lo medido interpolado
   ====================================================================== */
const CAMPOS = new Map(), MED = { version: '', campos: new Map(), grupos: [], pendientes: 0 };
let motor = null, pedidoPred = 0, pedidoMed = 0, esperando = { pred: 0, med: 0 };
function iniciarMotor() {
  const recibir = r => {
    if (r.tipo === 'campo') { CAMPOS.set(r.clave, { r: r.r, v: r.v }); if (CAMPOS.size > 400) CAMPOS.delete(CAMPOS.keys().next().value); componerLuego(); }
    else if (r.tipo === 'medido') { if (r.id === pedidoMed) { MED.campos.set(r.clave, { r: r.r, dmin: r.dmin, nodos: r.nodos }); componerLuego(); } }
    else if (r.tipo === 'listo') { esperando[r.grupo] = 0; pintarCalculando(); componerLuego(); }
    else if (r.tipo === 'ubicar' || r.tipo === 'calibrar' || r.tipo === 'canales') { const f = RESP[r.id]; delete RESP[r.id]; if (f) f(r); }
    else if (r.tipo === 'error') { esperando.pred = esperando.med = 0; pintarCalculando(); console.warn('Ondi Wifi: error en el cálculo', r.msj); }
  };
  try { const w = new Worker('calculo.js'); w.onmessage = e => recibir(e.data); w.onerror = () => { motor = M.motor(recibir); CAMPOS.clear(); MED.version = ''; OW.recalcular(); }; motor = { recibir: m => w.postMessage(m) }; }
  catch (e) { motor = M.motor(recibir); } // sin Worker: el mismo motor en esta página
}
const RESP = {}; let nPed = 1;
const pedir = (m, f) => { const id = ++nPed; RESP[id] = f; motor.recibir(Object.assign({ id, propios: aj().modelos || {} }, m)); };
// la rejilla del piso: celdas de 20 cm a 1 m según el tamaño (hasta unas 45 000)
function rejilla(pi) { const L = OW.limites(pi), w = L.x1 - L.x0, h = L.y1 - L.y0, res = clamp(Math.sqrt(w * h / 45000), .2, 1), r = Math.round(res * 100) / 100;
  return { x0: L.x0, y0: L.y0, nx: Math.max(2, Math.ceil(w / r)), ny: Math.max(2, Math.ceil(h / r)), res: r }; }
// el AP como lo calcula el motor: con el canal automático y el ancho elegido
OW.apCalc = function (a) { const r = {}; for (const [b, x] of Object.entries(a.radios || {})) r[b] = Object.assign({}, x, { canal: x.canal || x.canalAuto || 0, ancho: x.ancho || aj().anchos[b] || D.BANDAS[b].ancho }); return Object.assign({}, a, { radios: r }); };
function hash(s) { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return (h >>> 0).toString(36); }
function zBase(pisos) { const z = []; let s = 0; for (const p of pisos) { z.push(s); s += +p.alto || 3; } return z; }
function contexto(pi, banda) { const a = aj(), eq = D.EQUIPOS[a.equipo] || D.EQUIPOS.notebook, cal = a.usarCal && a.cal && a.cal.banda === banda && a.cal.piso === pi.id ? a.cal : null;
  return { paredes: pi.paredes, aberturas: pi.aberturas, amb: D.AMBIENTES[a.amb] || D.AMBIENTES.general, hRx: eq.h, gRx: eq.g, losa: a.losa, cal: cal ? { alfa: cal.alfa, k: cal.k, off: cal.off, por: cal.por } : null }; }
// los APs que llegan a este piso: los del piso y los de hasta dos pisos arriba o abajo
function apsQueLlegan(pi, banda) {
  const i0 = E.p.pisos.indexOf(pi), z = zBase(E.p.pisos), out = [];
  E.p.pisos.forEach((p, i) => { if (Math.abs(i - i0) > 2) return; p.aps.forEach((a, k) => { const c = OW.apCalc(a); if (!M.radio(c, banda)) return; out.push(Object.assign(c, { zPiso: z[i] - z[i0], nPisos: Math.abs(i - i0), propio: i === i0, idx: k })); }); });
  return out;
}
OW.recalcular = () => { clearTimeout(tCalc); tCalc = setTimeout(calcular, 40); };
function calcular() {
  if (!E.p || !motor) return; const pi = OW.pisoActual(), banda = aj().banda, rej = rejilla(pi), ctx = contexto(pi, banda);
  const base = hash(JSON.stringify([pi.paredes, pi.aberturas, ctx.amb, ctx.hRx, ctx.gRx, ctx.losa, ctx.cal, rej, banda]));
  // la señal se calcula en la frecuencia de referencia de la banda: el canal solo cambia el término de la frecuencia
  // (10·γ·log f y la losa), que se suma después como un corrimiento exacto. Así cambiar canales no recalcula todo.
  const aps = apsQueLlegan(pi, banda); for (const a of aps) { const r = Object.assign({}, a.radios[banda], { canal: 0 }); a.clave = base + ':' + hash(JSON.stringify([a.id, a.x, a.y, a.z, a.modelo, D.MODELOS[a.modelo], a.diag, a.rumbo, a.incl, r.on, r.pot, r.gan, a.zPiso, a.nPisos])); a.ref = Object.assign({}, a, { radios: Object.assign({}, a.radios, { [banda]: r }) }); }
  E.calc = { piso: pi.id, banda, rej, aps, ctx };
  const faltan = aps.filter(a => !CAMPOS.has(a.clave));
  if (faltan.length) { pedidoPred++; esperando.pred = faltan.length; motor.recibir({ tipo: 'campos', grupo: 'pred', id: pedidoPred, propios: aj().modelos || {}, banda, rej, ctx, aps: faltan.map(a => Object.assign({}, a.ref, { clave: a.clave })) }); }
  // lo medido
  const red = aj().red === '' ? OW.redDefecto(pi) : aj().red, med = OW.medidos(pi, banda, red, +aj().corr || 0), R = +aj().radioMed || 5;
  MED.grupos = med.grupos; MED.info = med; MED.red = red; MED.ruido = med.ruido;
  const vm = hash(JSON.stringify([pi.rutas.map(r => [r.id, r.v || 0, r.marcas.length]), red, banda, aj().corr, R, rej, pi.paredes, pi.aberturas]));
  if (vm !== MED.version) { MED.version = vm; MED.campos = new Map(); if (med.grupos.length) { pedidoMed++; esperando.med = med.grupos.length; motor.recibir({ tipo: 'medido', grupo: 'med', id: pedidoMed, banda, rej, paredes: pi.paredes, aberturas: pi.aberturas, R, paso: Math.max(.5, rej.res), grupos: med.grupos.map(g => ({ clave: g.clave, obs: g.obs })) }); } }
  pintarCalculando(); componerLuego();
}
OW.ocupado = () => !!(esperando.pred || esperando.med || tComp || tCompT);
OW.zBase = zBase;
function pintarCalculando() { $('#calculando').hidden = !(esperando.pred || esperando.med); }

/* ---------- juntar los campos en el mapa que se ve ---------- */
// mientras van llegando los campos se junta cada 220 ms (así la página no se traba); al final, enseguida
let tComp = 0, tCompT = 0; function componerLuego() { if (tComp || tCompT) return; if (esperando.pred || esperando.med) tCompT = setTimeout(() => { tCompT = 0; componer(); }, 220); else tComp = requestAnimationFrame(() => { tComp = 0; componer(); }); }
const hex = h => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
const ESC_S = D.ESCALA_SENAL.map(([v, c]) => [v, hex(c)]), ESC_D = D.ESCALA_DIF.map(([v, c]) => [v, hex(c)]), HILOS = D.HILOS_MAPA.map(hex);
function interp(esc, v) { if (v >= esc[0][0]) return esc[0][1]; for (let i = 1; i < esc.length; i++) if (v >= esc[i][0]) { const [a, ca] = esc[i - 1], [b, cb] = esc[i], k = (v - b) / (a - b); return [0, 1, 2].map(j => cb[j] + (ca[j] - cb[j]) * k); } return esc[esc.length - 1][1]; }
OW.colorSenal = v => interp(ESC_S, v);
const colorDif = v => { const e = ESC_D; v = clamp(v, -15, 15); for (let i = 1; i < e.length; i++) if (v <= e[i][0]) { const [a, ca] = e[i - 1], [b, cb] = e[i], k = (v - a) / (b - a); return [0, 1, 2].map(j => ca[j] + (cb[j] - ca[j]) * k); } return e[e.length - 1][1]; };
// cada vista se pasa a la escala de colores de la señal (verde bien, rojo mal)
const ESCALAS = {
  senal: { a: v => v, min: -85, max: -40, marcas: [[-85, '−85'], [-75, '−75'], [-67, '−67'], [-55, '−55'], [-45, '−45 dBm']], u: 'dBm' },
  segunda: { a: v => v, min: -85, max: -40, marcas: [[-85, '−85'], [-75, '−75'], [-67, '−67'], [-55, '−55'], [-45, '−45 dBm']], u: 'dBm' },
  snr: { a: v => -85 + 45 * clamp((v - 5) / 35, 0, 1), min: 5, max: 40, marcas: [[5, '5'], [15, '15'], [25, '25'], [40, '40 dB']], u: 'dB' },
  inter: { a: v => [-40, -62, -72, -85][Math.min(3, v)], marcas: null, u: '' },
  vel: { a: v => v <= 0 ? -100 : -85 + 45 * clamp(Math.log(v / 8) / Math.log(1200 / 8), 0, 1), min: 0, max: 1200, marcas: [[8, '8'], [50, '50'], [200, '200'], [1200, '1200 Mbps']], log: true, u: 'Mbps' },
  cap: { a: v => -40 - 45 * clamp(v / 100, 0, 1), min: 0, max: 100, marcas: [[0, '0'], [50, '50'], [80, '80'], [100, '100 %']], u: '%' }
};
function componer() {
  if (!E.p || !E.calc) return; const pi = OW.pisoActual(), a = aj(), banda = a.banda, vista = a.vista, fuente = a.fuente, rej = E.calc.rej, n = rej.nx * rej.ny;
  if (E.calc.piso !== pi.id || E.calc.banda !== banda) return;
  const req = OW.req(a.req), ssEq = (D.EQUIPOS[a.equipo] || D.EQUIPOS.notebook).ss;
  const amb = E.calc.ctx.amb, fRef = D.BANDAS[banda].f;
  const pred = E.calc.aps.map(x => { const F = CAMPOS.get(x.clave), R = M.radio(x, banda); if (!F) return null;
    const off = -10 * amb.gamma * Math.log10(R.f / fRef) - (D.losa(R.f, x.nPisos, E.calc.ctx.losa) - D.losa(fRef, x.nPisos, E.calc.ctx.losa));
    return { r: corrido(x.clave, F.r, off), v: F.v, bloque: R.bloque, ancho: R.ancho, ss: R.ss, ap: x }; });
  const predListo = pred.every(Boolean), predC = pred.filter(Boolean);
  const med = MED.grupos.map(g => { const F = MED.campos.get(g.clave); return F && { r: F.r, dmin: F.dmin, nodos: F.nodos, bloque: g.bloque, ancho: g.ancho, ss: 2, g }; }), medC = med.filter(Boolean);
  // cada radio medida se junta con el AP predicho que mejor explica lo que se midió: el que tiene la misma forma
  // (la diferencia medido − predicho casi pareja en todos los lugares medidos); así lleva su nombre y su color
  const asoc = new Map(), pares = [];
  medC.forEach((m, i) => predC.forEach((pc, j) => { if (!pc.ap.propio) return; let s = 0, s2 = 0, c = 0;
    for (let k = 0; k < n; k++) { if (!(m.dmin[k] < 1.2)) continue; const d = m.r[k] - pc.r[k]; if (d === d) { s += d; s2 += d * d; c++; } }
    if (c >= 8) { const mu = s / c, sd = Math.sqrt(Math.max(0, s2 / c - mu * mu)); pares.push([sd, i, j, mu]); } }));
  // vale si la forma coincide bien (desvío ≤ 8 dB) o mucho mejor que con cualquier otro AP (y no es un disparate)
  const seg = new Map(); for (const [sd, i] of pares) { const q = seg.get(i) || [Infinity, Infinity]; if (sd < q[0]) { q[1] = q[0]; q[0] = sd; } else if (sd < q[1]) q[1] = sd; seg.set(i, q); }
  pares.sort((a, b) => a[0] - b[0]); { const uM = new Set(), uP = new Set(); for (const [sd, i, j, mu] of pares) { const q = seg.get(i), bueno = sd <= 8 || (sd <= 12 && sd < .65 * q[1]);
    if (!bueno || Math.abs(mu) > 20 || uM.has(i) || uP.has(j)) continue; asoc.set(i, j); uM.add(i); uP.add(j); } }
  let libre = predC.filter(p => p.ap.propio).length;
  // dónde quedó cada AP medido (donde se oyó más fuerte), su nombre y su color
  OW.medGrupos = medC.map((m, i) => { let mx = -200, px = 0, py = 0, sw = 0; for (const [x, y, r] of m.nodos || []) if (r > mx) mx = r; for (const [x, y, r] of m.nodos || []) if (r >= mx - 3) { const w = Math.pow(10, (r - mx) / 10); px += x * w; py += y * w; sw += w; }
    const j = asoc.get(i), ap = j != null ? predC[j].ap : null, ci = ap ? ap.idx : libre++;
    return { pos: sw ? [px / sw, py / sw] : null, canal: m.g.canal, nombre: ap ? ap.nombre : [...m.g.ssids][0], ssid: [...m.g.ssids][0], ap, color: D.HILOS[ci % 12][1], ci, g: m.g }; });
  let V, cat = null, alfa = null, tipo = vista;
  const op = { n, banda, req, ssEq }, opMed = MED.ruido != null ? Object.assign({}, op, { ruido: MED.ruido }) : op; // lo medido, con el ruido que leyó la placa
  OW.capac = predListo && predC.length ? capacidad(pi, predC, rej, banda, ssEq) : null;
  if (fuente === 'pred') { if (!predC.length) { V = null; }
    else if (vista === 'cap') { if (!OW.capac || !OW.capac.aps.length) V = null; else { const r = M.componer(predC, 'ap', op), K = OW.capac.aps; cat = r.cat; V = new Float32Array(n).fill(NaN); for (let k = 0; k < n; k++) if (r.v[k] === r.v[k]) V[k] = K[r.v[k]].canal; } }
    else { const r = M.componer(predC, vista, op); V = r.v; cat = r.cat; } }
  else if (fuente === 'med') { if (!medC.length || vista === 'cap') V = null; else { const r = M.componer(medC, vista, opMed); V = r.v; cat = r.cat; alfa = bordeMedido(medC, n, +a.radioMed || 5); } }
  else { tipo = 'dif'; if (!predC.length || !medC.length) V = null; else { const P = M.componer(predC, 'senal', op).v, Q = M.componer(medC, 'senal', op).v; V = new Float32Array(n); for (let k = 0; k < n; k++) V[k] = P[k] === P[k] && Q[k] === Q[k] ? Q[k] - P[k] : NaN; alfa = bordeMedido(medC, n, +a.radioMed || 5); } }
  // la imagen
  let img = null;
  if (V) { img = document.createElement('canvas'); img.width = rej.nx; img.height = rej.ny; const x = img.getContext('2d'), id = x.createImageData(rej.nx, rej.ny), d = id.data, E2 = ESCALAS[tipo];
    for (let k = 0; k < n; k++) { const v = V[k]; if (v !== v) continue; let c;
      if (tipo === 'dif') c = colorDif(v); else if (tipo === 'ap') c = fuente === 'med' ? HILOS[OW.medGrupos[v].ci % 12] : (predC[v].ap.propio ? HILOS[predC[v].ap.idx % 12] : [150, 158, 165]);
      else if (tipo === 'cumple') c = v ? [24, 169, 87] : [229, 56, 59]; else c = interp(ESC_S, E2.a(v));
      let al = 255; if ((tipo === 'senal' || tipo === 'segunda') && v < -85) al = Math.round(255 * clamp((v + 95) / 10, 0, 1)); if (alfa) al = Math.round(al * alfa[k]);
      d[4 * k] = c[0]; d[4 * k + 1] = c[1]; d[4 * k + 2] = c[2]; d[4 * k + 3] = al; }
    x.putImageData(id, 0, 0); }
  OW.calor = { piso: pi.id, banda, img, rej, cat, iso: V && (tipo === 'senal' || tipo === 'segunda') ? M.isolineas(rej, V, req.senal) : null, V, tipo, fuente, pred: predC, med: medC, listo: predListo };
  // cuánto de cada zona cumple lo que pide (con lo que se está viendo: predicho o medido)
  OW.cumplimiento = {}; const src = fuente === 'med' ? medC : predC;
  if (src.length && pi.zonas.length) { const porReq = {}; // un «cumple» por requisito, no por zona
    for (const z of pi.zonas) { if (z.pts.length < 3) continue; const rk = OW.hayReq(z.req) ? z.req : a.req, C2 = porReq[rk] || (porReq[rk] = M.componer(src, 'cumple', Object.assign({}, op, { req: OW.req(rk) })).v); let s = 0, t = 0;
      for (const k of mascara(z, rej)) { const v = C2[k]; if (fuente === 'med' && v !== v) continue; t++; if (v === 1) s++; }
      OW.cumplimiento[z.id] = t ? s / t : null; } }
  if (fuente === 'pred' && predListo && aj().disenos) resumenDiseno(pi, predC, op, banda);
  pintarLeyenda(); OW.redibujar(); pintarPanelLuego();
}
/* ---------- diseños: varias propuestas de APs sobre el mismo edificio (las paredes y zonas son las mismas) ----------
   El diseño activo vive en los pisos; los otros guardan sus APs (el rack es del edificio: el mismo para todos). Cada uno guarda su resumen (de la última vez que
   se calculó) para compararlos: APs, consumo PoE, cobertura de lo que pide y el canal más cargado. */
const disenos = () => aj().disenos || { act: 'A', lista: [{ id: 'A' }] };
OW.nombreDiseno = d => OW.t('Diseño') + ' ' + d.id;
function guardarDiseno(d) { d.aps = Object.fromEntries(E.p.pisos.map(pi => [pi.id, JSON.parse(JSON.stringify(pi.aps))])); }
function cargarDiseno(d) { for (const pi of E.p.pisos) pi.aps = JSON.parse(JSON.stringify((d.aps || {})[pi.id] || [])); delete d.aps; }
OW.cambiarDiseno = function (id) { const Z = aj().disenos; if (!Z || id === Z.act) return; const de = Z.lista.find(x => x.id === Z.act), a = Z.lista.find(x => x.id === id); if (!de || !a) return;
  hacer('Cambiar de diseño', () => { guardarDiseno(de); cargarDiseno(a); Z.act = id; E.sel = null; }); planCanalesLuego(); sonar('clic'); pintarPanel(); };
OW.nuevoDiseno = function () { const Z0 = disenos(), id = 'ABCDEF'.split('').find(l => !Z0.lista.some(x => x.id === l)); if (!id) { OW.toast('Hasta 6 diseños por proyecto.'); return; }
  hacer('Diseño nuevo', () => { const Z = aj().disenos = aj().disenos || { act: 'A', lista: [{ id: 'A' }] }, de = Z.lista.find(x => x.id === Z.act), C = OW.calor;
    if (C && C.listo && C.fuente === 'pred' && C.piso === E.pisoId && C.pred.length) resumenDiseno(OW.pisoActual(), C.pred, { n: C.rej.nx * C.rej.ny, banda: C.banda, req: OW.req(aj().req) }, C.banda); // el que estaba, con lo que ya se calculó
    guardarDiseno(de); Z.lista.push({ id }); Z.act = id; });
  sonar('clic'); pintarPanel(); OW.toast(`${OW.nombreDiseno({ id })}: arranca como copia del que estaba. Cambiá los APs y comparalos acá.`); };
OW.borrarDiseno = function () { const Z = aj().disenos; if (!Z || Z.lista.length < 2) return; const i = Z.lista.findIndex(x => x.id === Z.act), otro = Z.lista[i ? i - 1 : 1];
  hacer('Borrar diseño', () => { cargarDiseno(otro); Z.lista.splice(i, 1); Z.act = otro.id; E.sel = null; if (Z.lista.length === 1) delete aj().disenos; }); planCanalesLuego(); sonar('clic'); pintarPanel(); };
function resumenDiseno(pi, predC, op, banda) {
  const Z = aj().disenos, d = Z && Z.lista.find(x => x.id === Z.act); if (!d) return;
  const V = M.componer(predC, 'senal', op).v, req = OW.req(aj().req); let n = 0, s = 0; for (let k = 0; k < V.length; k++) { n++; if (V[k] >= req.senal) s++; }
  const zs = Object.values(OW.cumplimiento || {}).filter(x => x != null), K = OW.capac && OW.capac.piso === pi.id ? OW.capac : null;
  d.res = { banda, piso: pi.id, n: E.p.pisos.reduce((t, p) => t + p.aps.length, 0), w: OW.materiales ? Math.round(OW.materiales(E.p).wTot) : 0, cob: n ? s / n : 0, zonas: zs.length ? Math.min(...zs) : null, aire: K && K.aps.length ? Math.max(...K.aps.filter(x => x.ap.propio).map(x => x.canal), 0) : null,
    modelos: [...new Set(E.p.pisos.flatMap(p => p.aps.map(a => (D.MODELOS[a.modelo] || D.MODELOS.generico).n)))].join(', ') };
}

/* ---------- capacidad: equipos por AP y aire de cada canal (con lo predicho) ---------- */
OW.hay6 = () => !!E.p && E.p.pisos.some(p => p.aps.some(a => M.radio(OW.apCalc(a), '6')));
OW.reparto = b => { const r = aj().reparto || (OW.hay6() ? D.REPARTO6 : D.REPARTO); return +(r[b] ?? 0); };
OW.mbpsZona = z => +z.mbps > 0 ? +z.mbps : (D.PERFILES[z.perfil] || D.PERFILES.oficina).mbps;
OW.conEquipos = pi => pi.zonas.filter(z => z.pts.length >= 3 && +z.equipos > 0);
function capacidad(pi, predC, rej, banda, ssEq) {
  const zs = OW.conEquipos(pi); if (!zs.length) return null; const frac = OW.reparto(banda) / 100;
  const zonas = zs.map(z => ({ celdas: mascara(z, rej), equipos: +z.equipos * frac, mbps: OW.mbpsZona(z) }));
  const apCelda = predC.map(c => { const i = Math.floor((c.ap.x - rej.x0) / rej.res), j = Math.floor((c.ap.y - rej.y0) / rej.res); return i >= 0 && j >= 0 && i < rej.nx && j < rej.ny ? j * rej.nx + i : -1; });
  const r = M.capacidad(predC, { banda, ssEq, zonas, apCelda });
  r.aps.forEach((x, i) => { x.ap = predC[i].ap; });
  return Object.assign(r, { frac, banda, piso: pi.id, equiposZonas: zs.reduce((s, z) => s + +z.equipos, 0) });
}
OW.estadoAire = v => v < D.AIRE.ok ? 'ok' : v < D.AIRE.mal ? 'warn' : 'no';

// el campo con el corrimiento de su canal (se guarda: se recalcula solo si cambia el canal)
const CORR = new Map(); function corrido(clave, r, off) { if (Math.abs(off) < 1e-6) return r; const k = clave + '@' + off.toFixed(4); let c = CORR.get(k); if (!c) { c = new Float32Array(r.length); for (let i = 0; i < r.length; i++) c[i] = r[i] + off; CORR.set(k, c); if (CORR.size > 300) CORR.delete(CORR.keys().next().value); } return c; }
// qué celdas caen adentro de cada zona (se guarda mientras no cambien la zona ni la rejilla)
const MASC = new Map(); function mascara(z, rej) { const k = z.id + JSON.stringify(z.pts) + JSON.stringify(rej); let m = MASC.get(k); if (m) return m; m = [];
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity; for (const [x, y] of z.pts) { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); }
  const i0 = Math.max(0, Math.floor((x0 - rej.x0) / rej.res)), i1 = Math.min(rej.nx - 1, Math.ceil((x1 - rej.x0) / rej.res)), j0 = Math.max(0, Math.floor((y0 - rej.y0) / rej.res)), j1 = Math.min(rej.ny - 1, Math.ceil((y1 - rej.y0) / rej.res));
  for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) if (M.dentro(z.pts, rej.x0 + (i + .5) * rej.res, rej.y0 + (j + .5) * rej.res)) m.push(j * rej.nx + i);
  m = Int32Array.from(m); MASC.set(k, m); if (MASC.size > 200) MASC.delete(MASC.keys().next().value); return m; }
// lo medido se desvanece en el borde (hasta R metros de la lectura más cercana)
function bordeMedido(medC, n, R) { const a = new Float32Array(n); for (let k = 0; k < n; k++) { let dm = Infinity; for (const m of medC) if (m.dmin[k] < dm) dm = m.dmin[k]; a[k] = clamp((R - dm) / (R * .35), 0, 1); } return a; }

/* ---------- el valor en un lugar (para el puntero) ---------- */
OW.valorEn = function (x, y) {
  const C = OW.calor; if (!C || !C.V || C.piso !== E.pisoId) return null; const r = C.rej, i = Math.floor((x - r.x0) / r.res), j = Math.floor((y - r.y0) / r.res); if (i < 0 || j < 0 || i >= r.nx || j >= r.ny) return null;
  const k = j * r.nx + i, v = C.V[k], out = { v, k, tipo: C.tipo, fuente: C.fuente, cat: C.cat ? C.cat[k] : -1 };
  const top = (lista, nom) => lista.map(c => ({ n: nom(c), r: c.r[k], sd: c.v ? Math.sqrt(c.v[k]) : null })).filter(t => t.r === t.r).sort((a, b) => b.r - a.r).slice(0, 3);
  out.pred = top(C.pred, c => c.ap.nombre + (c.ap.propio ? '' : ' (otro piso)')); out.med = top(C.med, c => [...c.g.ssids][0] + ' · c' + c.g.canal);
  if (C.med.length) { let dm = Infinity; for (const m of C.med) dm = Math.min(dm, m.dmin[k]); out.dmin = dm; }
  return out;
};
function textoValor(o) {
  const a = aj(), t = o.tipo, v = o.v; if (v !== v) return null;
  if (t === 'dif') return [(v > 0 ? '+' : '') + fmt(v, 0) + ' dB', v < 0 ? 'llega menos de lo previsto' : 'llega más de lo previsto'];
  if (t === 'ap') return [o.fuente === 'med' ? (o.med[0] ? o.med[0].n : '') : (o.pred[0] ? o.pred[0].n : ''), 'el access point más fuerte acá'];
  if (t === 'cumple') return [v ? 'Cumple' : 'No cumple', OW.req(a.req).n];
  if (t === 'inter') return [v ? v + ' AP' + (v > 1 ? 's' : '') : 'Ninguno', 'en el mismo canal, más fuerte que −82 dBm'];
  if (t === 'vel') return [fmt(v, 0) + ' Mbps', 'tasa del enlace (no la velocidad de internet)'];
  if (t === 'cap') { const x = OW.capac && OW.capac.aps[o.cat]; return [fmt(v, 0) + ' % del aire', x ? `${x.ap.nombre} · ${fmt(x.clientes, 0)} equipos · ${fmt(x.mbps, 0)} Mbps` : '']; }
  if (t === 'snr') return [fmt(v, 0) + ' dB', 'señal sobre el ruido'];
  return [fmt(v, 0) + ' dBm', t === 'segunda' ? 'el segundo AP más fuerte' : 'el AP más fuerte'];
}
OW.mostrarPuntero = function (px, py, w) {
  const el = $('#puntero'), info = $('#info'); info.innerHTML = `<b>${fmt(w[0], 1)}</b> × <b>${fmt(w[1], 1)}</b> m`;
  const o = OW.valorEn(w[0], w[1]); if (!o || o.v !== o.v || E.dib || OW.C.activo) { el.hidden = true; return; }
  const t = textoValor(o); if (!t) { el.hidden = true; return; }
  let det = '';
  if (o.fuente === 'pred' || o.fuente === 'dif') { const p = o.pred[0]; if (p && o.tipo !== 'ap') det += `<small>Predicho: ${esc(p.n)} ${fmt(p.r, 0)} dBm · margen ±${fmt(p.sd || 0, 0)} dB</small>`; }
  if (o.fuente === 'med' || o.fuente === 'dif') { const m = o.med[0]; if (m) det += `<small>Medido: ${esc(m.n)} ${fmt(m.r, 0)} dBm · a ${fmt(o.dmin || 0, 1)} m de una lectura</small>`; }
  if (o.fuente === 'pred' && o.pred.length > 1 && o.tipo === 'senal') det += `<small>Después: ${o.pred.slice(1).map(p => esc(p.n) + ' ' + fmt(p.r, 0)).join(' · ')}</small>`;
  el.innerHTML = `<b>${esc(t[0])}</b> <span>${esc(t[1] || '')}</span>${det}`; el.hidden = false;
  const r = el.getBoundingClientRect(), cw = $('#lienzo').clientWidth; el.style.left = (px + 16 + r.width > cw ? px - r.width - 12 : px + 16) + 'px'; el.style.top = Math.max(6, py - 12) + 'px';
};
OW.ocultarPuntero = () => { $('#puntero').hidden = true; };

/* ---------- la leyenda: qué es cada color, de dónde sale y su margen ---------- */
function pintarLeyenda() {
  const el = $('#leyenda'), C = OW.calor, a = aj(); if (!C) { el.hidden = true; return; }
  const req = OW.req(a.req), nomV = { senal: 'Señal', segunda: 'Segunda señal', snr: 'Señal sobre ruido (SNR)', inter: 'APs en el mismo canal', ap: 'AP que atiende', vel: 'Velocidad esperada', cumple: 'Cumple: ' + OW.reqNombre(req), cap: 'Uso del aire (capacidad)' }[a.vista];
  let titulo = C.tipo === 'dif' ? 'Medido − predicho (señal)' : nomV, cuerpo = '', fuente = '', corta = '';
  const calOK = a.usarCal && a.cal && a.cal.banda === a.banda && a.cal.piso === E.pisoId;
  const amb = D.AMBIENTES[a.amb] || D.AMBIENTES.general;
  const sinParedes = C.fuente !== 'med' && OW.pisoActual().plano && !OW.pisoActual().paredes.length;
  // «corta» es la misma idea en pocas palabras, para el celular (ahí la leyenda no tiene lugar y no se corta con «…»)
  if (sinParedes) { fuente = '<b>El plano es solo una imagen:</b> dibujá las paredes encima (herramienta Pared, W) para que lo predicho las tenga en cuenta. Ahora se calcula como si no hubiera ninguna.'; corta = '<b>Sin paredes dibujadas:</b> se calcula como si no hubiera ninguna.'; }
  else if (C.fuente === 'pred') { const e = fmt(a.cal ? a.cal.cv ?? a.cal.e1 : 0, 1), s = fmt(amb.sigma, 0);
    fuente = calOK ? `<b>Predicho y calibrado</b> con ${a.cal.n} lugares medidos: erra ±${e} dB en lugares no medidos.` : `<b>Predicho</b> con el modelo multipared, ambiente ${esc(amb.n.replace(/ \(.*\)/, '').toLowerCase())}. Margen ±${s} dB en línea de vista; más detrás de cada pared. Para que sea exacto, medí y calibrá.`;
    corta = calOK ? `<b>Predicho y calibrado:</b> erra ±${e} dB donde no se midió.` : `<b>Predicho:</b> ±${s} dB en línea de vista, más detrás de cada pared.`; }
  else if (C.fuente === 'med') { const i = MED.info || {}, r = fmt(+a.radioMed || 5, 0); fuente = `<b>Medido</b> con Ondi Scanner${i.total ? ` (${i.total} lecturas)` : ''}, hasta ${r} m de cada lectura; las paredes de 6 dB o más la cortan.${i.aprox ? ' Parte de la señal vino en % (aproximada).' : ' La placa wifi tiene su error (IEEE 802.11 acepta ±5 dB).'}${+a.corr ? ` Corregido ${a.corr > 0 ? '+' : ''}${fmt(+a.corr, 0)} dB por el equipo.` : ''}${MED.ruido != null && ['snr', 'vel', 'cumple'].includes(a.vista) ? `<span> Ruido medido por la placa: ${fmt(MED.ruido, 0)} dBm.</span>` : ''}`;
    corta = `<b>Medido</b> con Ondi Scanner, hasta ${r} m de cada lectura.${i.aprox ? ' Parte vino en % (aproximada).' : ''}`; }
  if (C.tipo === 'cap') { const K = OW.capac; fuente = `<b>Uso del aire</b> de cada canal con ${K ? fmt(K.total, 0) : 0} equipos en ${esc(D.BANDAS[a.banda].n)} (${OW.reparto(a.banda)} % de los de las zonas): lo de cada AP más lo de los APs en su mismo canal que se oyen. Menos de 50 % es lo recomendado.`; corta = '<b>Uso del aire:</b> menos de 50 % es lo recomendado.'; }
  else if (C.fuente === 'dif') { fuente = `<b>Diferencia</b>: rojo, llega menos de lo previsto; azul, más. Menos de ±5 dB está dentro del margen de la placa wifi.`; corta = 'Rojo, llega menos de lo previsto; azul, más. ±5 dB es el margen de la placa.'; }
  fuente = `<span class="largo">${fuente}</span><span class="corto">${corta}</span>`;
  if (!C.V && a.vista === 'cap') { const pi = OW.pisoActual(), txt = C.fuente !== 'pred' ? 'La capacidad se calcula con lo predicho: tocá «Predicho».' : !pi.aps.length ? 'Poné access points en el plano.' : !OW.conEquipos(pi).length ? 'Elegí una zona y poné cuántos equipos la usan a la vez y qué hacen: con eso se calcula cuánto del aire de cada canal se usa.' : !OW.reparto(a.banda) ? `En ${D.BANDAS[a.banda].n} no se espera ningún equipo (reparto 0 %).` : 'Calculando…';
    el.innerHTML = `<div class="t"><span>${esc(titulo)}</span><span>${esc(D.BANDAS[a.banda].n)}</span></div><div class="fuente-txt">${esc(txt)}</div>`; el.hidden = false; tapaLeyenda(); return; }
  if (!C.V) { const hayAPs = OW.pisoActual().aps.length > 0, con6 = Object.entries(D.MODELOS).filter(([, m]) => m.b[a.banda]).map(([, m]) => m.n).slice(0, 3).join(', ');
    const vacio = C.fuente === 'pred' ? (hayAPs ? `Ningún AP de este piso tiene ${esc(D.BANDAS[a.banda].n)} (o está apagada). Modelos con esa banda: ${esc(con6)}.` : 'Poné access points en el plano (herramienta Access point o «Ubicar APs solos»).') : C.fuente === 'med' ? 'Todavía no hay mediciones en esta banda: medí caminando con Ondi Scanner.' : 'Para comparar hacen falta APs predichos y mediciones en esta banda.';
    el.innerHTML = `<div class="t"><span>${esc(titulo)}</span><span>${esc(D.BANDAS[a.banda].n)}</span></div><div class="fuente-txt">${vacio}</div>`; el.hidden = false; tapaLeyenda(); return; }
  if (C.tipo === 'ap') { const lista = C.fuente === 'med' ? (OW.medGrupos || []).map(m => [m.color, (m.ap ? m.nombre : m.ssid) + ' · ' + m.canal]) : C.pred.filter(p => p.ap.propio).map(p => [D.HILOS[p.ap.idx % 12][1], p.ap.nombre]);
    cuerpo = `<div class="cats">${lista.map(([c, n]) => `<span><i style="background:${c}"></i>${esc(n)}</span>`).join('')}</div>`; }
  else if (C.tipo === 'cumple') cuerpo = `<div class="cats"><span><i style="background:#18A957"></i>Cumple (≥ ${req.senal} dBm, SNR ≥ ${req.snr} dB${req.segunda ? `, segundo AP ≥ ${req.segunda} dBm` : ''})</span><span><i style="background:#E5383B"></i>No cumple</span></div>`;
  else if (C.tipo === 'inter') cuerpo = `<div class="cats">${[['Ninguno', -40], ['1', -62], ['2', -72], ['3 o más', -85]].map(([n, v]) => `<span><i style="background:rgb(${interp(ESC_S, v).map(Math.round).join(',')})"></i>${n}</span>`).join('')}</div>`;
  else if (C.tipo === 'dif') cuerpo = `<div class="barra-col" style="background:linear-gradient(90deg,${D.ESCALA_DIF.map(x => x[1]).join(',')})"></div><div class="marcas"><span class="ini" style="left:0">−15 dB</span><span style="left:50%">igual</span><span class="fin" style="left:100%">+15 dB</span></div>`;
  else { const E2 = ESCALAS[C.tipo], pos = v => E2.log ? (Math.log(Math.max(8, v) / 8) / Math.log(1200 / 8)) * 100 : (v - E2.min) / (E2.max - E2.min) * 100;
    const grad = 'linear-gradient(90deg,' + Array.from({ length: 11 }, (_, i) => { const v = E2.log ? 8 * Math.pow(150, i / 10) : E2.min + (E2.max - E2.min) * i / 10; return 'rgb(' + interp(ESC_S, E2.a(v)).map(Math.round).join(',') + ')'; }).join(',') + ')';
    const um = C.tipo === 'senal' || C.tipo === 'segunda' ? `<i style="left:${pos(req.senal)}%" title="Lo que pide: ${req.senal} dBm"></i>` : C.tipo === 'snr' ? `<i style="left:${pos(req.snr)}%"></i>` : C.tipo === 'cap' ? `<i style="left:${pos(D.AIRE.ok)}%" title="Lo recomendado: menos de ${D.AIRE.ok} %"></i>` : '';
    cuerpo = `<div class="barra-col" style="background:${grad}">${um}</div><div class="marcas">${E2.marcas.map(([v, t], i) => `<span class="${i === 0 ? 'ini' : i === E2.marcas.length - 1 ? 'fin' : ''}" style="left:${pos(v)}%">${t}</span>`).join('')}</div>`; }
  el.innerHTML = `<div class="t"><span>${esc(titulo)}</span><span>${esc(D.BANDAS[a.banda].n)}</span></div>${cuerpo}<div class="fuente-txt">${fuente}</div>`; el.hidden = false; tapaLeyenda(); ubicarToast();
}

/* ======================================================================
   Acciones sobre el plano
   ====================================================================== */
const buscarSel = s => { const pi = OW.pisoActual(); if (!s || !pi) return null;
  if (s.k === 'varias') { const ws = pi.paredes.filter(w => s.ids.includes(w.id)); return ws.length ? ws : null; } const L = { ap: pi.aps, pared: pi.paredes, abertura: pi.aberturas, zona: pi.zonas, ruta: pi.rutas }[s.k]; return L && L.find(x => x.id === s.id); };
OW.elegir = function (s) { E.sel = s && buscarSel(s) ? s : null; if (E.sel && window.innerWidth <= 760) {} pintarPanel(); OW.redibujar(); };
// las partes de un tramo a–b que no tapa ninguna pared que ya está en la misma línea: así una pared no se cuenta dos veces
// (dibujar encima de otra, o una habitación pegada a otra, sumaría la pérdida dos veces)
OW.piezasLibres = function (a, b, paredes) {
  const dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy); if (L < .05) return [];
  const ux = dx / L, uy = dy / L, tol = .03, cub = [];
  for (const w of paredes) { const d1 = Math.abs((w.a[0] - a[0]) * uy - (w.a[1] - a[1]) * ux), d2 = Math.abs((w.b[0] - a[0]) * uy - (w.b[1] - a[1]) * ux); if (d1 > tol || d2 > tol) continue;
    let t1 = (w.a[0] - a[0]) * ux + (w.a[1] - a[1]) * uy, t2 = (w.b[0] - a[0]) * ux + (w.b[1] - a[1]) * uy; if (t1 > t2) [t1, t2] = [t2, t1]; t1 = Math.max(0, t1); t2 = Math.min(L, t2); if (t2 - t1 > tol) cub.push([t1, t2]); }
  cub.sort((p, q) => p[0] - q[0]); const libres = []; let t = 0; for (const [s0, e0] of cub) { if (s0 > t + .05) libres.push([t, s0]); t = Math.max(t, e0); } if (L > t + .05) libres.push([t, L]);
  return libres.map(([s0, e0]) => [[a[0] + ux * s0, a[1] + uy * s0], [a[0] + ux * e0, a[1] + uy * e0]]);
};
function sumarTramos(tramos) { const pi = OW.pisoActual(), nuevas = []; for (const [a, b] of tramos) for (const [p, q] of OW.piezasLibres(a, b, pi.paredes)) { const w = { id: OW.nid(), a: p, b: q, m: E.mat }; pi.paredes.push(w); nuevas.push(w); } return nuevas; }
OW.agregarPared = (a, b) => { if (!OW.piezasLibres(a, b, OW.pisoActual().paredes).length) { OW.toast('Ahí ya hay una pared: no se suma dos veces.'); return []; }
  return hacer('Pared', () => { const n = sumarTramos([[a, b]]); sonar('clic'); return n; }); };
// una habitación: las cuatro paredes de un rectángulo (lo que ya está dibujado no se repite)
OW.agregarRect = function (p0, p1) { if (Math.abs(p1[0] - p0[0]) < .2 || Math.abs(p1[1] - p0[1]) < .2) return [];
  const q = [p0, [p1[0], p0[1]], p1, [p0[0], p1[1]]], tramos = q.map((a, i) => [a, q[(i + 1) % 4]]);
  if (!tramos.some(([a, b]) => OW.piezasLibres(a, b, OW.pisoActual().paredes).length)) { OW.toast('Esas paredes ya están dibujadas.'); return []; }
  const n = hacer('Habitación', () => sumarTramos(tramos)); sonar('clic'); OW.toast(`Habitación de ${fmt(Math.abs(p1[0] - p0[0]), 2)} × ${fmt(Math.abs(p1[1] - p0[1]), 2)} m (${n.length} pared${n.length === 1 ? '' : 'es'} nueva${n.length === 1 ? '' : 's'}).`); return n; };
/* ---------- varias paredes elegidas a la vez ---------- */
OW.paredElegida = id => !!E.sel && ((E.sel.k === 'pared' && E.sel.id === id) || (E.sel.k === 'varias' && E.sel.ids.includes(id)));
OW.elegirParedes = function (ids, avisar) { ids = [...new Set(ids)]; if (!ids.length) { OW.elegir(null); return; } if (ids.length === 1) OW.elegir({ k: 'pared', id: ids[0] }); else { E.sel = { k: 'varias', ids }; E.tab = 'detalles'; pintarPanel(); OW.redibujar(); }
  if (avisar && ids.length > 1) OW.toast(`${ids.length} paredes elegidas: cambiales el material en Detalles.`); };
OW.sumarPared = function (id) { const s = E.sel, ids = s && s.k === 'varias' ? s.ids.slice() : s && s.k === 'pared' ? [s.id] : [];
  const i = ids.indexOf(id); if (i >= 0) ids.splice(i, 1); else ids.push(id); sonar('clic'); OW.elegirParedes(ids); };
OW.agregarAbertura = (tipo, a, b) => hacer(D.ABERTURAS[tipo].n, () => { const o = { id: OW.nid(), tipo, a, b, m: E.matAb && E.matAb[tipo] || D.ABERTURAS[tipo].mat }; OW.pisoActual().aberturas.push(o); E.sel = { k: 'abertura', id: o.id }; sonar('clic'); pintarPanel(); });
// clic sobre una pared con la herramienta puerta o ventana: se pone del ancho de siempre, alineada con la pared
OW.ponerAbertura = function (tipo, p) {
  const pi = OW.pisoActual(), v = OW.vista(); let mej = null, md = 12 / v.z;
  for (const w of pi.paredes) { const d = M.distSeg(p[0], p[1], w.a[0], w.a[1], w.b[0], w.b[1]); if (d < md) { md = d; mej = w; } }
  if (!mej) return false;
  const dx = mej.b[0] - mej.a[0], dy = mej.b[1] - mej.a[1], L = Math.hypot(dx, dy), ux = dx / L, uy = dy / L, an = Math.min(D.ABERTURAS[tipo].ancho, L * .9);
  let t = ((p[0] - mej.a[0]) * ux + (p[1] - mej.a[1]) * uy); t = clamp(t, an / 2, L - an / 2);
  OW.agregarAbertura(tipo, [mej.a[0] + ux * (t - an / 2), mej.a[1] + uy * (t - an / 2)], [mej.a[0] + ux * (t + an / 2), mej.a[1] + uy * (t + an / 2)]); return true;
};
OW.ponerRack = (x, y) => { hacer('Lugar del rack', () => { E.p.rack = { piso: E.pisoId, x, y }; }, false); sonar('equipo'); setHerr('sel'); if (OW.dlgInforme) setTimeout(() => OW.dlgInforme(), 250); };
OW.agregarAP = (x, y) => hacer('Access point', () => { const pi = OW.pisoActual(), a = OW.apNuevo(x, y, E.modelo, pi.aps.length + 1); pi.aps.push(a); E.sel = { k: 'ap', id: a.id }; sonar('equipo'); pintarPanel(); planCanalesLuego(); });
OW.terminarDibujo = function () { const d = E.dib; E.dib = null; E.iman = null;
  if (d && d.tipo === 'zona' && d.pts.length >= 3 && M.area(d.pts) > .5) hacer('Zona', () => { const pi = OW.pisoActual(), z = { id: OW.nid(), nombre: OW.t('Zona') + ' ' + (pi.zonas.length + 1), req: aj().req, pts: d.pts.map(p => p.slice()) }; pi.zonas.push(z); E.sel = { k: 'zona', id: z.id }; pintarPanel(); });
  OW.redibujar(); pintarCartel(); };
OW.borrarSel = function () { const s = E.sel, pi = OW.pisoActual(); if (!s) return;
  if (s.k === 'varias') { hacer(`Borrar ${s.ids.length} paredes`, () => { pi.paredes = pi.paredes.filter(w => !s.ids.includes(w.id)); E.sel = null; }); sonar('saca'); pintarPanel(); return; }
  const nom = { ap: 'Borrar access point', pared: 'Borrar pared', abertura: 'Borrar abertura', zona: 'Borrar zona', ruta: 'Borrar medición' }[s.k];
  hacer(nom, () => { const k = { ap: 'aps', pared: 'paredes', abertura: 'aberturas', zona: 'zonas', ruta: 'rutas' }[s.k]; pi[k] = pi[k].filter(x => x.id !== s.id); E.sel = null; });
  if (s.k === 'ap') planCanalesLuego(); sonar('clic'); pintarPanel(); };
OW.agregarRuta = (r, d) => { E.rutas[r.id] = d; OW.BD.guardarRuta(r.id, d).catch(() => {}); hacer(r.tipo === 'caminar' ? 'Medición caminando' : 'Medición en un punto', () => { OW.pisoActual().rutas.push(r); });
  if (aj().fuente === 'pred' && r.tipo === 'caminar') { aj().fuente = 'med'; pintarBarra(); } OW.recalcular(); };

/* ---------- escala ---------- */
OW.pedirEscala = function () { pintarCartel(); setTimeout(() => { const i = $('#escalaM'); if (i) i.focus(); }, 30); };
function aplicarEscala(m) {
  const d = E.dib; if (!d || d.pts.length < 2 || !(m > 0)) return; const largo = Math.hypot(d.pts[1][0] - d.pts[0][0], d.pts[1][1] - d.pts[0][1]); if (!(largo > 0)) return; const f = m / largo;
  hacer('Escala', () => { const pi = OW.pisoActual(), s = p => [p[0] * f, p[1] * f];
    if (pi.plano) { pi.plano.escala *= f; pi.plano.escalaOk = true; } else { pi.ancho *= f; pi.largo *= f; }
    for (const w of pi.paredes) { w.a = s(w.a); w.b = s(w.b); } for (const o of pi.aberturas) { o.a = s(o.a); o.b = s(o.b); } for (const z of pi.zonas) z.pts = z.pts.map(s);
    for (const a of pi.aps) { a.x *= f; a.y *= f; } for (const r of pi.rutas) { r.marcas.forEach(q => { q.x *= f; q.y *= f; }); r.v = (r.v || 0) + 1; } });
  E.dib = null; setHerr('sel'); OW.ajustarVista(); pintarCartel(); sonar('listo');
  OW.toast(`Escala lista: esa línea mide ${fmt(m, 2)} m. El piso mide ${fmt(OW.limites().x1 - OW.limites().x0, 1)} × ${fmt(OW.limites().y1 - OW.limites().y0, 1)} m.`);
}

/* ---------- el plano de un piso ---------- */
async function subirPlano(f) {
  if (!f) return; if (/\.ondiwifi$|\.json$/i.test(f.name)) { importarArchivo(f); return; }
  OW.toast('Abriendo el plano…');
  let r; try { r = await OW.leerPlano(f); } catch (e) { OW.toast(e.message); sonar('no'); return; }
  const id = OW.nid(); E.blobs[id] = r.blob; try { await OW.BD.guardarImagen(id, r.blob); } catch (e) {} await cargarImagen(id);
  const pi = OW.pisoActual(), habia = pi.paredes.length || pi.aps.length;
  hacer('Plano', () => { const ancho0 = pi.plano ? pi.plano.w * pi.plano.escala : pi.ancho; pi.plano = { img: id, w: r.w, h: r.h, escala: (habia ? ancho0 : 30) / r.w, nombre: f.name, escalaOk: false }; });
  E.vistas[E.pisoId] = null; OW.ajustarVista(); setHerr('escala');
  OW.toast(r.paginas > 1 ? `El PDF tiene ${r.paginas} páginas: usé la primera. Ahora marcá dos puntos de algo que sepas cuánto mide.` : 'Ahora marcá dos puntos de algo que sepas cuánto mide (una pared, una puerta de 0,9 m).');
}
OW.subirPlano = subirPlano;

/* ---------- archivos ---------- */
async function importarArchivo(f) {
  try { const r = await OW.importar(await f.text()); await abrirProyecto(r.proyecto, r.rutas, r.imagenes, true); OW.toast(r.aviso || `Abierto: ${r.proyecto.nombre}`); sonar('listo'); }
  catch (e) { OW.toast(e.message || 'No pude abrir ese archivo.'); sonar('no'); }
}
async function exportar() { const b = await OW.exportar(E.p, E.rutas, E.blobs); OW.bajar(b, OW.nombreArchivo(E.p.nombre, '.ondiwifi')); OW.toast('Bajado: ' + OW.nombreArchivo(E.p.nombre, '.ondiwifi')); }
function bajarPNG() {
  const a = aj(), C = OW.calor, req = OW.req(a.req), pi = OW.pisoActual(), ley = $('#leyenda');
  const pie = [`${E.p.nombre} · ${pi.nombre} · ${D.BANDAS[a.banda].n} · ${$('#vistaSel').selectedOptions[0].textContent}${C && C.tipo === 'dif' ? ' (medido − predicho)' : ''} · lo que pide: ${OW.reqNombre(req)} (${req.senal} dBm)`,
    ley && ley.querySelector('.fuente-txt') ? (ley.querySelector('.fuente-txt .largo') || ley.querySelector('.fuente-txt')).textContent : '', 'Hecho con Ondi Wifi (Unity Tech) · ' + new Date().toLocaleDateString('es-UY')];
  const r = OW.imagenPNG(E.p.nombre + ' · ' + pi.nombre, pie); leyendaPNG(r.g, r.x, r.y, Math.min(900, r.ancho));
  r.c.toBlob(b => OW.bajar(b, OW.nombreArchivo(E.p.nombre + '-' + pi.nombre, '.png')));
}
// la leyenda en la imagen: la misma barra de colores con sus marcas (o los colores de cada AP)
function leyendaPNG(g, x, y, ancho) { // en unidades de la imagen (que está a escala 2)
  const C = OW.calor; if (!C || !C.V) return; const fam = getComputedStyle(document.body).fontFamily, a = aj(), req = OW.req(a.req);
  g.font = '600 11px ' + fam; g.fillStyle = '#14171A'; g.textBaseline = 'alphabetic';
  if (C.tipo === 'ap' || C.tipo === 'cumple') { const L = C.tipo === 'cumple' ? [['#18A957', 'Cumple'], ['#E5383B', 'No cumple']] : C.fuente === 'med' ? (OW.medGrupos || []).map(m => [m.color, m.nombre + ' · ' + m.canal]) : C.pred.filter(p => p.ap.propio).map(p => [D.HILOS[p.ap.idx % 12][1], p.ap.nombre]);
    let cx = x; for (const [c, n] of L) { g.fillStyle = c; g.fillRect(cx, y, 12, 12); g.strokeStyle = 'rgba(0,0,0,.25)'; g.lineWidth = .5; g.strokeRect(cx, y, 12, 12); g.fillStyle = '#14171A'; g.fillText(n, cx + 17, y + 10); cx += 17 + g.measureText(n).width + 16; } return; }
  const pasos = 80, w = ancho / pasos;
  for (let i = 0; i < pasos; i++) { let c; if (C.tipo === 'dif') c = colorDif(-15 + 30 * i / (pasos - 1)); else if (C.tipo === 'inter') c = interp(ESC_S, [-40, -62, -72, -85][Math.min(3, Math.floor(i / pasos * 4))]);
    else { const E2 = ESCALAS[C.tipo], v = E2.log ? 8 * Math.pow(150, i / (pasos - 1)) : E2.min + (E2.max - E2.min) * i / (pasos - 1); c = interp(ESC_S, E2.a(v)); }
    g.fillStyle = 'rgb(' + c.map(Math.round).join(',') + ')'; g.fillRect(x + i * w, y, w + .5, 10); }
  g.fillStyle = '#4E565C'; g.font = '500 10px ' + fam;
  const marcas = C.tipo === 'dif' ? [[0, '−15 dB'], [.5, 'igual'], [1, '+15 dB']] : C.tipo === 'inter' ? [[0, 'ninguno'], [.33, '1'], [.66, '2'], [1, '3 o más']]
    : ESCALAS[C.tipo].marcas.map(([v, t]) => { const E2 = ESCALAS[C.tipo]; return [E2.log ? Math.log(Math.max(8, v) / 8) / Math.log(150) : (v - E2.min) / (E2.max - E2.min), t]; });
  for (const [k, t] of marcas) { const tw = g.measureText(t).width; g.fillText(t, clamp(x + k * ancho - tw / 2, x, x + ancho - tw), y + 23); }
  if (C.tipo === 'senal' || C.tipo === 'segunda') { const k = (req.senal + 85) / 45; g.fillStyle = '#14171A'; g.fillRect(x + k * ancho - .75, y - 3, 1.5, 16); }
}

/* ---------- paredes del plano, solas (paredes-auto.js) ---------- */
// ¿ya hay una pared dibujada ahí? (paralela, a menos de 15 cm y tapando al menos el 70 % del tramo)
function yaDibujada(p, paredes) {
  const dx = p.b[0] - p.a[0], dy = p.b[1] - p.a[1], L = Math.hypot(dx, dy); if (L < .05) return true; const ux = dx / L, uy = dy / L;
  for (const w of paredes) { const d1 = Math.abs((w.a[0] - p.a[0]) * uy - (w.a[1] - p.a[1]) * ux), d2 = Math.abs((w.b[0] - p.a[0]) * uy - (w.b[1] - p.a[1]) * ux); if (d1 > .15 || d2 > .15) continue;
    let t1 = (w.a[0] - p.a[0]) * ux + (w.a[1] - p.a[1]) * uy, t2 = (w.b[0] - p.a[0]) * ux + (w.b[1] - p.a[1]) * uy; if (t1 > t2) [t1, t2] = [t2, t1]; if (Math.min(L, t2) - Math.max(0, t1) >= .7 * L) return true; }
  return false;
}
async function detectarParedes() {
  const pi = OW.pisoActual(), im = pi.plano && E.imgs[pi.plano.img]; if (!im) { OW.toast('Primero subí el plano (imagen o PDF).'); return; }
  $('#calculando').hidden = false; await new Promise(r => setTimeout(r, 30)); let r;
  try { r = OW.detectarParedes(im, pi.plano); } catch (e) { console.warn(e); $('#calculando').hidden = !(esperando.pred || esperando.med); OW.toast('No pude leer el plano para buscar paredes.'); sonar('no'); return; }
  $('#calculando').hidden = !(esperando.pred || esperando.med);
  r.grupos.forEach((g, i) => g.ids.forEach(k => { r.paredes[k].g = i; }));
  const paredes = r.paredes.filter(p => !yaDibujada(p, pi.paredes)), puertas = r.puertas.filter(q => !pi.aberturas.some(o => Math.hypot((o.a[0] + o.b[0]) / 2 - (q.a[0] + q.b[0]) / 2, (o.a[1] + o.b[1]) / 2 - (q.a[1] + q.b[1]) / 2) < .5));
  if (!paredes.length) { E.propuesta = null; sonar('no'); OW.toast(r.paredes.length ? 'Las paredes del plano ya están dibujadas.' : 'No encontré muros en el plano: dibujalos con la herramienta Pared (W).'); pintarPanel(); OW.redibujar(); return; }
  E.propuesta = { piso: pi.id, paredes, puertas, grupos: r.grupos.map(g => ({ esp: g.esp, m: g.m })), conPuertas: puertas.length > 0 };
  E.sel = null; E.tab = 'detalles'; E.panelMedir = false; if (innerWidth <= 760) $('#lado').classList.add('abierto');
  pintarPanel(); OW.redibujar(); sonar('listo');
  OW.toast(`Encontré ${paredes.length} pared${paredes.length === 1 ? '' : 'es'}${puertas.length ? ` y ${puertas.length} hueco${puertas.length === 1 ? '' : 's'} de puerta` : ''}. Elegí el material de cada grupo y tocá «Poner».`);
}
function ponerPropuesta() {
  const P = E.propuesta, pi = OW.pisoActual(); if (!P || P.piso !== pi.id) return; let n = 0;
  hacer('Paredes del plano', () => { for (const p of P.paredes) for (const [a, b] of OW.piezasLibres(p.a, p.b, pi.paredes)) { pi.paredes.push({ id: OW.nid(), a, b, m: P.grupos[p.g].m }); n++; }
    if (P.conPuertas) for (const q of P.puertas) pi.aberturas.push({ id: OW.nid(), tipo: 'puerta', a: q.a, b: q.b, m: 'madera' }); });
  E.propuesta = null; sonar('listo'); pintarPanel(); OW.toast(`Listo: ${n} pared${n === 1 ? '' : 'es'}${P.conPuertas && P.puertas.length ? ` y ${P.puertas.length} puerta${P.puertas.length === 1 ? '' : 's'}` : ''}. Se deshace con Ctrl+Z.`);
}

/* ---------- un access point que no está en la lista: se carga con su hoja de datos y queda en el proyecto ---------- */
function dlgAPPropio(error) {
  const P = aj().modelos || {}, usados = k => E.p.pisos.reduce((s, pi) => s + pi.aps.filter(a => a.modelo === k).length, 0);
  const banda = b => `<fieldset class="ap-banda"><legend><label><input type="checkbox" name="b${b}" ${b !== '6' ? 'checked' : ''}> ${esc(D.BANDAS[b].n)}</label></legend>
    <label><span>Potencia máx.</span><span class="con"><input type="number" name="pot${b}" min="1" max="36" step="0.5" placeholder="${b === '2.4' ? 22 : 24}"><small>dBm</small></span></label>
    <label><span>Ganancia</span><span class="con"><input type="number" name="gan${b}" min="0" max="25" step="0.1" placeholder="${b === '2.4' ? 4 : 5}"><small>dBi</small></span></label>
    <label><span>Flujos</span><select name="ss${b}">${[1, 2, 3, 4].map(n => `<option${n === 2 ? ' selected' : ''}>${n}</option>`).join('')}</select></label>
    <label><span>Apertura</span><span class="con"><input type="number" name="haz${b}" min="10" max="180" step="5" placeholder="${D.SECTOR.haz}"><small>° (direccional)</small></span></label></fieldset>`;
  dialogo('Un access point que no está', `<p class="muted" style="margin:0 0 10px">Cargalo con los datos de su hoja de datos: queda en este proyecto y viaja en el archivo. En el informe sale como «cargado por quien hizo el estudio».</p>
    ${Object.keys(P).length ? `<div class="reqs">${Object.entries(P).map(([k, m]) => `<div class="req"><b>${esc(m.marca + ' ' + m.n)}</b><span>${D.ORDEN_BANDAS.filter(b => m.b[b]).map(b => D.BANDAS[b].corto).join(' / ')} GHz${m.poe ? ' · ' + fmt(m.poe, m.poe % 1 ? 1 : 0) + ' W' : ''}</span><small>${usados(k) ? `Lo usan ${usados(k)} AP${usados(k) === 1 ? '' : 's'}` : 'Sin usar'} · <button type="button" class="lnk" data-apborrar="${esc(k)}">Borrar</button></small></div>`).join('')}</div>` : ''}
    <form class="ap-form" novalidate data-f="apPropio">
      <div class="inf-dos"><label><span>Marca</span><input name="marca" maxlength="40" placeholder="Ej.: Ruijie" required></label><label><span>Modelo</span><input name="n" maxlength="40" placeholder="Ej.: RG-RAP2260" required></label></div>
      <div class="inf-tres"><label><span>Generación</span><select name="gen"><option value="6">Wi-Fi 6</option><option value="6E">Wi-Fi 6E</option><option value="7">Wi-Fi 7</option></select></label>
        <label><span>Antena</span><select name="diag">${Object.entries(D.DIAGRAMAS).map(([k, d]) => `<option value="${k}">${esc(d.n)}</option>`).join('')}</select></label>
        <label><span>Consumo PoE</span><span class="con"><input type="number" name="poe" min="1" max="90" step="0.1" placeholder="—"><small>W</small></span></label></div>
      <label class="chk"><input type="checkbox" name="ext"> De exterior</label>
      <div class="ap-bandas">${D.ORDEN_BANDAS.map(banda).join('')}</div>
      ${error ? `<p class="req-error" role="alert">${esc(error)}</p>` : ''}
      <div class="btns"><button class="btn pri"><svg class="i"><use href="#i-mas"/></svg>Cargar el modelo</button></div></form>`);
}
function leerAPPropio(f) {
  const v = n => (f.elements[n] ? String(f.elements[n].value).trim() : ''), num = n => parseFloat(v(n).replace(',', '.'));
  if (!v('marca') || !v('n')) return 'Poné la marca y el modelo.';
  const m = { marca: v('marca'), n: v('n'), gen: v('gen'), diag: v('diag'), ext: f.elements.ext.checked, b: {} }; if (num('poe') > 0) m.poe = num('poe');
  for (const b of D.ORDEN_BANDAS) { if (!f.elements['b' + b].checked) continue; const pot = num('pot' + b), gan = num('gan' + b);
    if (!(pot >= 1 && pot <= 36)) return `La potencia en ${D.BANDAS[b].n} va de 1 a 36 dBm.`; if (!(gan >= 0 && gan <= 25)) return `La ganancia en ${D.BANDAS[b].n} va de 0 a 25 dBi.`;
    m.b[b] = { pot, gan, ss: +v('ss' + b) || 2 }; if (num('haz' + b) > 0) { m.b[b].haz = num('haz' + b); m.b[b].hel = num('haz' + b); } }
  if (!Object.keys(m.b).length) return 'Marcá al menos una banda.';
  return m;
}

/* ---------- ubicar APs solos, plan de canales y calibrar ---------- */
function ubicarSolos() {
  const pi = OW.pisoActual(), a = aj(), banda = a.banda, L = OW.limites(pi), area = (L.x1 - L.x0) * (L.y1 - L.y0), paso = clamp(Math.sqrt(area / 900), .8, 3), celdas = [], umbral = [];
  const zonas = pi.zonas.filter(z => z.pts.length >= 3), req0 = (OW.req(a.req)).senal;
  for (let y = L.y0 + paso / 2; y < L.y1; y += paso) for (let x = L.x0 + paso / 2; x < L.x1; x += paso) { if (zonas.length) { const z = zonas.find(z => M.dentro(z.pts, x, y)); if (!z) continue; celdas.push([x, y]); umbral.push((OW.req(z.req)).senal); } else { celdas.push([x, y]); umbral.push(req0); } }
  if (!celdas.length) { OW.toast('No hay dónde ubicar: dibujá el piso o una zona a cubrir.'); return; }
  const pc = clamp(Math.sqrt(area / 350), 1.5, 5), cand = []; for (let y = L.y0 + pc / 2; y < L.y1; y += pc) for (let x = L.x0 + pc / 2; x < L.x1; x += pc) if (!zonas.length || zonas.some(z => M.dentro(z.pts, x, y))) cand.push([x, y]);
  const plantilla = OW.apCalc(OW.apNuevo(0, 0, E.modelo, 1)); if (!M.radio(plantilla, banda)) { OW.toast(`El ${D.MODELOS[E.modelo].n} no tiene ${D.BANDAS[banda].n}. Elegí otro modelo en Detalles.`); return; }
  // lo que ya dan los APs puestos en cada celda
  const base = celdas.map(([x, y]) => { const o = OW.valorEnPred ? OW.valorEnPred(x, y) : -200; return o; });
  OW.toast('Buscando dónde van los APs…'); $('#calculando').hidden = false;
  pedir({ tipo: 'ubicar', banda, ctx: contexto(pi, banda), cand, celdas, umbral, base, plantilla, max: 40, meta: .95 }, r => {
    $('#calculando').hidden = !(esperando.pred || esperando.med);
    if (!r.puntos.length) { OW.toast(base.every((b, i) => b >= umbral[i]) ? 'Con los APs que hay ya alcanza.' : 'No encontré dónde mejorar la cobertura.'); return; }
    hacer('Ubicar APs solos', () => { for (const [x, y] of r.puntos) pi.aps.push(OW.apNuevo(x, y, E.modelo, pi.aps.length + 1)); });
    planCanalesLuego(); sonar('listo'); OW.toast(`Puse ${r.puntos.length} AP${r.puntos.length > 1 ? 's' : ''}: cubren el ${Math.round(r.cubierto * 100)} % de lo que pide. Movelos adonde se puedan colgar de verdad.`); });
}
OW.valorEnPred = function (x, y) { const C = OW.calor; if (!C || !C.pred || !C.pred.length || C.piso !== E.pisoId) return -200; const r = C.rej, i = Math.floor((x - r.x0) / r.res), j = Math.floor((y - r.y0) / r.res); if (i < 0 || j < 0 || i >= r.nx || j >= r.ny) return -200; let b = -200; for (const c of C.pred) { const v = c.r[j * r.nx + i]; if (v > b) b = v; } return b; };
let tCanales = 0; function planCanalesLuego() { clearTimeout(tCanales); tCanales = setTimeout(() => planCanales(false), 300); }
// el plan de canales: los radios en automático (canal 0) reciben el que menos se pisa con los vecinos
function planCanales(avisar) {
  const a = aj(), zb = zBase(E.p.pisos);
  for (const banda of D.ORDEN_BANDAS) { const aps = [];
    E.p.pisos.forEach((p, i) => p.aps.forEach(x => { const c = OW.apCalc(x); if (!M.radio(c, banda)) return; aps.push(Object.assign(c, { zPiso: zb[i], pisoIdx: i, fijo: x.radios[banda].canal || 0, ref: x })); }));
    if (!aps.length) continue; const pi = OW.pisoActual();
    pedir({ tipo: 'canales', banda, ancho: a.anchos[banda] || D.BANDAS[banda].ancho, dfs: !!a.dfs, ctx: contexto(pi, banda), aps: aps.map(x => { const y = Object.assign({}, x); delete y.ref; return y; }) }, r => {
      const m = new Map(r.plan); let cambio = false; for (const x of aps) { const rad = x.ref.radios[banda]; if (rad && !rad.canal && rad.canalAuto !== m.get(x.id)) { rad.canalAuto = m.get(x.id); cambio = true; } }
      if (cambio) { OW.cambio(true, true); } if (avisar && banda === a.banda) OW.toast('Plan de canales listo: ' + aps.map(x => x.nombre + ' ' + (x.ref.radios[banda].canal || x.ref.radios[banda].canalAuto)).join(', ')); });
  }
}
// los lugares medidos: uno por metro, con la mejor señal medida ahí. La mejor sale de lo interpolado de cada radio en
// ese mismo punto (cada escaneo oye a cada AP en otro momento: el máximo de las lecturas sueltas de una celda se pierde
// al AP más fuerte si justo no cayó en esa celda)
function lugaresMedidos() {
  const C = OW.calor; if (!C || !C.med || !C.med.length) return []; const r = C.rej, vistos = new Set(), out = [];
  for (const m of C.med) for (const [x, y] of m.nodos || []) { const k = Math.floor(x) + ':' + Math.floor(y); if (vistos.has(k)) continue; vistos.add(k);
    const i = Math.floor((x - r.x0) / r.res), j = Math.floor((y - r.y0) / r.res); if (i < 0 || j < 0 || i >= r.nx || j >= r.ny) continue;
    let b = -200; for (const q of C.med) { const v = q.r[j * r.nx + i]; if (v > b) b = v; } if (b > -90) out.push([x, y, b]); }
  return out;
}
function calibrar() {
  const pi = OW.pisoActual(), a = aj(), banda = a.banda, red = MED.red, puntos = lugaresMedidos();
  const aps = apsQueLlegan(pi, banda).filter(x => x.propio);
  if (!aps.length) { OW.toast('Para calibrar hace falta el predictivo: poné los APs donde están en el plano.'); return; }
  if (puntos.length < 8) { OW.toast(`Para calibrar hacen falta al menos 8 lugares medidos en ${D.BANDAS[banda].n} (hay ${puntos.length}).`); return; }
  const ctx = contexto(pi, banda); ctx.cal = null; $('#calculando').hidden = false;
  pedir({ tipo: 'calibrar', banda, ctx, aps, puntos }, r => { $('#calculando').hidden = !(esperando.pred || esperando.med); const c = r.cal;
    if (c.error) { OW.toast(c.error); sonar('no'); return; }
    hacer('Calibrar', () => { a.cal = Object.assign(c, { banda, piso: pi.id, red, fecha: new Date().toISOString().slice(0, 10) }); a.usarCal = true; });
    sonar('listo'); OW.toast(`Calibrado con ${c.n} lugares: el predictivo erraba ±${fmt(c.e0, 1)} dB y ahora ±${fmt(c.e1, 1)} dB${c.cv != null ? ` (±${fmt(c.cv, 1)} dB en lugares no medidos)` : ''}.`); });
}

/* ======================================================================
   Panel de la derecha
   ====================================================================== */
let tPanel = 0; function pintarPanelLuego() { if (!tPanel) tPanel = requestAnimationFrame(() => { tPanel = 0; pintarPanel(); }); }
OW.mostrarTab = t => { E.tab = t; pintarPanel(); if (window.innerWidth <= 760) $('#lado').classList.add('abierto'); };
const opts = (lista, sel) => lista.map(([v, n]) => `<option value="${esc(v)}"${String(v) === String(sel) ? ' selected' : ''}>${esc(n)}</option>`).join('');
const fila = (et, ctl) => `<label class="fila"><span>${et}</span>${ctl}</label>`;
const sw = c => `<i class="sw" style="background:${c}"></i>`;
function pintarPanel() {
  if (!E.p) return; const el = $('#panel'); if (el.contains(document.activeElement) && document.activeElement.matches('input[type=text],input:not([type]),input[type=number]')) { tPanel = 0; return; }
  $$('.pestanas [data-tab]').forEach(b => b.setAttribute('aria-selected', String(b.dataset.tab === E.tab)));
  const top = el.scrollTop; el.innerHTML = E.tab === 'aps' ? panelAPs() : E.tab === 'capas' ? panelCapas() : panelDetalles(); el.scrollTop = top;
}
function panelDetalles() {
  const s = E.sel, o = buscarSel(s), med = E.herr === 'caminar' || E.herr === 'punto' || OW.C.activo || E.panelMedir;
  let h = '';
  if (med) h += panelMedir();
  if (E.propuesta && E.propuesta.piso === E.pisoId) h += panelPropuesta();
  if (o && s.k === 'varias') h += panelVarias(o); else if (o && s.k === 'ap') h += panelAP(o); else if (o && s.k === 'pared') h += panelPared(o); else if (o && s.k === 'abertura') h += panelAbertura(o); else if (o && s.k === 'zona') h += panelZona(o); else if (o && s.k === 'ruta') h += panelRuta(o);
  else if (!med) h += panelHerramienta() + panelResumen() + panelPiso() + panelProyecto();
  return h;
}
function panelHerramienta() {
  const h = E.herr;
  if (h === 'pared') return `<div class="sec"><h3>Pared</h3>
    <div class="seg trazo" role="group" aria-label="Cómo dibujar"><button data-a="trazo" data-t="linea" aria-pressed="${E.trazo !== 'rect'}"><svg class="i"><use href="#i-pared"/></svg>Paredes seguidas</button><button data-a="trazo" data-t="rect" aria-pressed="${E.trazo === 'rect'}"><svg class="i"><use href="#i-rect"/></svg>Habitación</button></div>
    ${E.trazo === 'rect' ? '<p>Marcá dos esquinas opuestas (clic y clic, o arrastrá). Pone las cuatro paredes; las que ya están no se repiten. <kbd>R</kbd> cambia el modo.</p>'
      : '<p>Clic en cada esquina: cada clic sigue desde el anterior. Tocá el primer punto para cerrar la habitación. Para un largo exacto escribí el número (por ejemplo 3,5) y Enter. Doble clic o Esc termina. Se alinea solo con las otras paredes; con Mayús queda recta.</p>'}<div class="mats">${D.ORDEN_MAT.map(k => { const m = D.MATERIALES[k]; return `<button data-mat="${k}" aria-pressed="${E.mat === k}"><i style="background:${m.c}"></i><span>${esc(m.n)} <small class="d">${esc(m.d)}</small></span><small>${m.a.map(x => fmt(x, x % 1 ? 1 : 0)).join(' / ')} dB</small></button>`; }).join('')}</div><p class="nota">dB que pierde la señal al atravesarla, en 2,4 / 5 / 6 GHz. De dónde sale cada valor: <button class="lnk" data-a="fuentes">fuentes</button>.</p>
    ${OW.pisoActual().plano ? `<div class="btns"><button class="btn" data-a="detectar"><svg class="i"><use href="#i-auto"/></svg>Detectar las del plano</button></div><p class="nota">Busca en la imagen los muros horizontales y verticales, los agrupa por espesor y propone las puertas. Las diagonales y curvas se dibujan a mano.</p>` : ''}</div>`;
  if (h === 'puerta' || h === 'ventana') return `<div class="sec"><h3>${h === 'puerta' ? 'Puerta' : 'Ventana'}</h3><p>Clic sobre una pared: se pone de ${fmt(D.ABERTURAS[h].ancho, 1)} m alineada con la pared. Lejos de una pared, arrastrá para dibujarla.</p>${fila('Material', `<select data-c="matAb" data-tipo="${h}">${opts(D.ORDEN_MAT.map(k => [k, D.MATERIALES[k].n]), (E.matAb || {})[h] || D.ABERTURAS[h].mat)}</select>`)}</div>`;
  if (h === 'zona') return `<div class="sec"><h3>Zona a cubrir</h3><p>Arrastrá un rectángulo o marcá los puntos (clic en el primero para cerrar). Cada zona tiene lo que necesita: voz, datos o escáneres.</p></div>`;
  if (h === 'ap') return `<div class="sec"><h3>Access point</h3><p>Clic donde va colgado cada uno.</p>${fila('Modelo', selModelo('modeloNuevo', E.modelo))}${fichaModelo(E.modelo)}<div class="btns"><button class="btn" data-a="ubicar"><svg class="i"><use href="#i-auto"/></svg>Ubicar APs solos</button><button class="btn" data-a="apPropio"><svg class="i"><use href="#i-mas"/></svg>Un modelo que no está</button></div></div>`;
  if (h === 'escala') return `<div class="sec"><h3>Escala del plano</h3><p>Marcá los dos extremos de algo que sepas cuánto mide: una pared acotada o una puerta (0,9 m). Después escribí la medida.</p></div>`;
  return '';
}
function selModelo(c, v) { const L = Object.entries(D.MODELOS), marcas = [...new Set(L.filter(([, m]) => !m.propio).map(([, m]) => m.marca))], op = ([k, m]) => `<option value="${k}"${k === v ? ' selected' : ''}>${esc(m.propio ? m.marca + ' ' + m.n : m.n)} (${D.ORDEN_BANDAS.filter(b => m.b[b]).map(b => D.BANDAS[b].corto).join(' / ')} GHz)</option>`, pr = L.filter(([, m]) => m.propio);
  return `<select data-c="${c}">${pr.length ? `<optgroup label="Cargados en este proyecto">${pr.map(op).join('')}</optgroup>` : ''}${marcas.map(mc => `<optgroup label="${esc(mc)}">${L.filter(([, m]) => !m.propio && m.marca === mc).map(op).join('')}</optgroup>`).join('')}</select>`; }
/* ---------- la ficha de un modelo: el equipo dibujado con su luz y lo que hay que saber para comprarlo ---------- */
const GEN = { '6': 'Wi-Fi 6', '6E': 'Wi-Fi 6E', '7': 'Wi-Fi 7' };
// clase de PoE según lo que consume el equipo (IEEE 802.3af: hasta 12,95 W; 802.3at: 25,5 W; 802.3bt: más)
OW.clasePoE = w => !(w > 0) ? '' : w <= 12.95 ? 'PoE (802.3af)' : w <= 25.5 ? 'PoE+ (802.3at)' : 'PoE++ (802.3bt)';
function dibujoAP(m, color) { // de techo: el disco con el anillo de luz; de exterior: el gabinete con su soporte
  return m.ext ? `<svg class="ap-dib" viewBox="0 0 64 64" aria-hidden="true"><rect x="27" y="4" width="10" height="9" rx="2" class="soporte"/><rect x="19" y="11" width="26" height="46" rx="5" class="cuerpo"/><rect x="24" y="17" width="16" height="30" rx="3" class="cara"/><circle cx="32" cy="51.5" r="2.4" style="fill:${color}" class="luz"/></svg>`
    : `<svg class="ap-dib" viewBox="0 0 64 64" aria-hidden="true"><circle cx="32" cy="32" r="27" class="cuerpo"/><circle cx="32" cy="32" r="20.5" class="cara"/><circle cx="32" cy="32" r="21.5" fill="none" style="stroke:${color}" stroke-width="2.6" class="luz"/><circle cx="32" cy="32" r="3" class="logo"/></svg>`; }
function fichaModelo(k, color, extra) {
  const m = D.MODELOS[k] || D.MODELOS.generico, bandas = D.ORDEN_BANDAS.filter(b => m.b[b]), f = D.F[m.fpoe || m.f] || {}, poe = OW.clasePoE(m.poe);
  const chips = [GEN[m.gen] || '', bandas.map(b => D.BANDAS[b].corto).join(' · ') + ' GHz', m.poe ? `${poe.split(' ')[0]} ${fmt(m.poe, m.poe % 1 ? 1 : 0)} W` : '', m.ext ? 'Exterior' : '', m.diag === 'sector' ? 'Direccional' : ''].filter(Boolean);
  return `<div class="ficha">${dibujoAP(m, color || '#0B5FFF')}<div><b>${esc(m.marca)} ${esc(m.n)}</b><span class="chips">${chips.map(c => `<i>${esc(c)}</i>`).join('')}</span>${extra || ''}${m.poe ? `<small title="${esc(f.n || '')}">${esc(poe)}: consume hasta ${fmt(m.poe, m.poe % 1 ? 1 : 0)} W</small>` : '<small>Sin el consumo PoE en la hoja de datos</small>'}</div></div>`; }
function panelResumen() {
  const pi = OW.pisoActual(), a = aj(), C = OW.calor, req = OW.req(a.req); let h = '';
  if (C && C.V && C.fuente !== 'dif') { const V = M.componer(C.fuente === 'med' ? C.med : C.pred, 'senal', { n: C.rej.nx * C.rej.ny, banda: a.banda }).v; let n = 0, ok = 0, b75 = 0;
    for (let k = 0; k < V.length; k++) { const v = V[k]; if (C.fuente === 'med' && v !== v) continue; n++; if (v >= req.senal) ok++; if (v >= -75) b75++; }
    const zonas = pi.zonas.map(z => [z, OW.cumplimiento[z.id]]).filter(x => x[1] != null);
    h += `<div class="sec"><h3>${C.fuente === 'med' ? 'Lo medido' : 'Lo predicho'} <small>${esc(D.BANDAS[a.banda].n)}</small></h3><div class="datos">
      <span>Con ${req.senal} dBm o más (${esc(OW.reqNombre(req))})</span><b>${n ? Math.round(ok / n * 100) : 0} %</b><span>Con −75 dBm o más</span><b>${n ? Math.round(b75 / n * 100) : 0} %</b>
      ${C.fuente === 'pred' ? `<span>Access points en este piso</span><b>${pi.aps.length}</b>` : `<span>Lecturas</span><b>${(MED.info || {}).total || 0}</b><span>APs oídos en ${esc(D.BANDAS[a.banda].n)}</span><b>${MED.grupos.length}</b>`}</div>
      ${zonas.length ? `<div class="datos" style="margin-top:8px">${zonas.map(([z, c]) => `<span>${esc(z.nombre)} (${esc(OW.reqNombre(OW.req(z.req)))})</span><b style="color:${c >= .95 ? 'var(--ok)' : c >= .8 ? 'var(--warn)' : 'var(--crit)'}">${Math.round(c * 100)} %</b>`).join('')}</div>` : ''}
      ${C.fuente === 'pred' ? `<div class="btns"><button class="btn" data-a="ubicar"><svg class="i"><use href="#i-auto"/></svg>Ubicar APs solos</button><button class="btn" data-a="canales"><svg class="i"><use href="#i-canales"/></svg>Plan de canales</button></div>` : ''}</div>`; }
  else if (C && C.fuente === 'dif' && C.V) h += panelDiferencia();
  if (!C || C.fuente === 'pred') h += panelCapacidad();
  h += panelCalibracion();
  return h;
}
// la capacidad: cuántos equipos atiende cada AP y cuánto aire de su canal se usa (con luces como las bocas de un switch)
function panelCapacidad() {
  const pi = OW.pisoActual(), a = aj(), K = OW.capac && OW.capac.piso === pi.id && OW.capac.banda === a.banda ? OW.capac : null, zs = pi.zonas.filter(z => z.pts.length >= 3), b = a.banda;
  if (!zs.length || !pi.aps.length) return '';
  let h = `<div class="sec"><h3><svg class="i" style="width:16px;height:16px"><use href="#i-equipos"/></svg>Capacidad <small>${esc(D.BANDAS[b].n)}</small></h3>`;
  if (!OW.conEquipos(pi).length) return h + `<p class="nota" style="margin-top:0">Para saber si los APs aguantan a la gente, elegí cada zona y poné cuántos equipos la usan a la vez y qué hacen.</p></div>`;
  h += `<div class="fila" title="Qué parte de los equipos de las zonas se conecta en esta banda (los de hoy prefieren 5 GHz)"><span>En esta banda</span><span class="con"><input type="number" data-c="reparto" value="${OW.reparto(b)}" min="0" max="100" step="5"><small>% de los equipos</small></span></div>`;
  if (!K) return h + '<p class="nota">Calculando…</p></div>';
  const filas = K.aps.filter(x => x.ap.propio).map(x => { const st = OW.estadoAire(x.canal), col = D.HILOS[x.ap.idx % 12][1];
    return `<div class="cap-f" title="${esc(`${x.ap.nombre}: ${fmt(x.clientes, 0)} equipos piden ${fmt(x.mbps, 0)} Mbps; usan ${fmt(x.aire, 0)} % del aire${x.vecinos.length ? ` y con ${x.vecinos.length} AP${x.vecinos.length > 1 ? 's' : ''} en su canal el canal está ocupado ${fmt(x.canal, 0)} %` : ''}`)}"><span class="etq" style="--c:${col}">${esc(x.ap.nombre)}</span><span class="num">${fmt(x.clientes, 0)} eq · ${fmt(x.mbps, 0)} Mbps</span><span class="aire"><i class="${st}" style="width:${Math.min(100, x.canal).toFixed(1)}%"></i><u style="left:${D.AIRE.ok}%"></u></span><b class="led ${st}">${fmt(x.canal, 0)} %</b></div>`; }).join('');
  const mal = K.aps.filter(x => x.ap.propio && x.canal >= D.AIRE.mal);
  h += `<div class="cap">${filas}</div>`;
  h += `<div class="datos" style="margin-top:8px"><span>Equipos en esta banda</span><b>${fmt(K.total, 0)} de ${fmt(K.equiposZonas, 0)}</b>${K.sinCob >= .5 ? `<span>Sin señal para conectarse</span><b style="color:var(--crit)">${fmt(K.sinCob, 0)}</b>` : ''}</div>`;
  if (mal.length) h += `<div class="aviso mal"><b>${mal.length === 1 ? esc(mal[0].ap.nombre) + ' no da abasto' : mal.length + ' APs no dan abasto'}</b><span>Más de ${D.AIRE.mal} % del aire ocupado: va a andar lento. Sumá un AP en esa zona, pasá equipos a otra banda o usá canales que no se pisen.</span></div>`;
  return h + `<p class="nota">Aire del canal: lo que usan sus equipos más lo de los APs en su mismo canal que se oyen. Menos de ${D.AIRE.ok} % es lo recomendado (Zebra). La luz: verde bien, ámbar justo, roja no da abasto. En el mapa: «Uso del aire».</p></div>`;
}
function panelDiferencia() { // en los lugares medidos (no en lo interpolado lejos de las lecturas)
  let n = 0, s = 0, ab = 0, en5 = 0;
  for (const [x, y, v] of lugaresMedidos()) { const p = OW.valorEnPred(x, y); if (p < -95) continue; const d = v - p; n++; s += d; ab += Math.abs(d); if (Math.abs(d) <= 5) en5++; }
  if (!n) return '';
  return `<div class="sec"><h3>Medido contra predicho</h3><div class="datos"><span>Lugares comparados</span><b>${n}</b><span>Diferencia promedio</span><b>${s / n > 0 ? '+' : ''}${fmt(s / n, 1)} dB</b><span>Error típico (en valor absoluto)</span><b>±${fmt(ab / n, 1)} dB</b><span>Dentro de ±5 dB</span><b>${Math.round(en5 / n * 100)} %</b></div>
    <p class="nota">${s / n < -3 ? 'Llega menos de lo previsto: hay más pérdida que la dibujada (paredes más pesadas, muebles, gente) o la potencia real es menor.' : s / n > 3 ? 'Llega más de lo previsto: las paredes pierden menos de lo supuesto o la potencia es mayor.' : 'En promedio coinciden.'} Calibrar ajusta el modelo a lo medido.</p></div>`; }
function panelCalibracion() {
  const a = aj(), c = a.cal, ok = c && c.banda === a.banda && c.piso === E.pisoId, hay = MED.grupos.length > 0;
  if (!hay && !ok) return '';
  return `<div class="sec"><h3><svg class="i" style="width:16px;height:16px"><use href="#i-calibrar"/></svg>Calibrar con lo medido</h3>
    ${ok ? `<div class="datos"><span>Lugares medidos usados</span><b>${c.n}</b><span>Error antes</span><b>±${fmt(c.e0, 1)} dB</b><span>Error ahora</span><b>±${fmt(c.e1, 1)} dB</b>${c.cv != null ? `<span>En lugares no medidos</span><b>±${fmt(c.cv, 1)} dB</b>` : ''}
      <span>Caída con la distancia</span><b>${fmt(c.alfa, 2)} (era ${fmt((D.AMBIENTES[a.amb] || D.AMBIENTES.general).alfa, 2)})</b><span>Peso de las paredes</span><b>× ${fmt(c.k, 2)}</b><span>Ajuste general</span><b>${c.off > 0 ? '+' : ''}${fmt(c.off, 1)} dB</b></div>
      <label class="capas" style="margin-top:6px"><label><input type="checkbox" data-c="usarCal" ${a.usarCal ? 'checked' : ''}> Usar la calibración en lo predicho</label></label>`
      : '<p>Ajusta el modelo (caída con la distancia, peso de las paredes y la potencia de cada AP) para que lo predicho dé lo mismo que lo medido. El error en lugares no medidos se calcula dejando zonas afuera.</p>'}
    ${hay ? `<div class="btns"><button class="btn${ok ? '' : ' pri'}" data-a="calibrar"><svg class="i"><use href="#i-calibrar"/></svg>${ok ? 'Calibrar de nuevo' : 'Calibrar el predictivo'}</button></div>` : ''}</div>`;
}
function panelPiso() {
  const pi = OW.pisoActual(), L = OW.limites(pi);
  return `<div class="sec"><h3><svg class="i" style="width:16px;height:16px"><use href="#i-piso"/></svg>${esc(pi.nombre)}</h3>
    ${fila('Nombre', `<input data-c="pisoNombre" value="${esc(pi.nombre)}" maxlength="40">`)}
    ${pi.plano ? `<div class="datos"><span>Plano</span><b>${esc(pi.plano.nombre || 'imagen')}</b><span>Tamaño</span><b>${fmt(L.x1 - L.x0, 1)} × ${fmt(L.y1 - L.y0, 1)} m</b></div>`
      : `<div class="dos">${fila('Ancho', `<span class="con"><input type="number" data-c="pisoAncho" value="${fmt(pi.ancho, 1).replace(',', '.')}" min="2" max="2000" step="0.5"><small>m</small></span>`)}${fila('Largo', `<span class="con"><input type="number" data-c="pisoLargo" value="${fmt(pi.largo, 1).replace(',', '.')}" min="2" max="2000" step="0.5"><small>m</small></span>`)}</div>`}
    ${fila('Altura del piso', `<span class="con"><input type="number" data-c="pisoAlto" value="${pi.alto}" min="2" max="12" step="0.1"><small>m de losa a losa</small></span>`)}
    <div class="btns"><button class="btn" data-a="subirPlano"><svg class="i"><use href="#i-subir"/></svg>${pi.plano ? 'Cambiar el plano' : 'Subir el plano'}</button>${pi.plano ? '<button class="btn" data-a="escala"><svg class="i"><use href="#i-escala"/></svg>Medir la escala</button><button class="btn peligro" data-a="sacarPlano">Sacar el plano</button>' : ''}</div></div>`;
}
function panelProyecto() {
  const a = aj();
  return `<div class="sec"><h3>Proyecto</h3>
    ${fila('Nombre', `<input data-c="nombre" value="${esc(E.p.nombre)}" maxlength="80">`)}
    ${fila('Lo que pide', `<select data-c="req" title="Lo que necesita el cliente donde no hay una zona con otro pedido">${opts(OW.reqLista().map(([k, r]) => [k, (r.propio ? r.n : r.n.split(' ')[0]) + ' · ' + r.senal + ' dBm']), a.req)}</select>`)}
    <div class="btns" style="margin-top:-2px"><button class="btn" data-a="requisitos"><svg class="i"><use href="#i-lapiz"/></svg>Requisitos: ver y armar los tuyos</button></div>
    ${fila('Equipo', `<select data-c="equipo" title="El equipo que va a usar la red: recibe distinto y se usa a otra altura">${opts(Object.entries(D.EQUIPOS).map(([k, e]) => [k, e.n]), a.equipo)}</select>`)}
    ${fila('Ambiente', `<select data-c="amb">${opts(D.ORDEN_AMB.map(k => [k, D.AMBIENTES[k].n]), a.amb)}</select>`)}
    <p class="nota">${esc((D.AMBIENTES[a.amb] || D.AMBIENTES.general).nota)}</p>
    <div class="sub">Ancho de canal</div><div class="tres">${D.ORDEN_BANDAS.map(b => `<label>${esc(D.BANDAS[b].n)}<select data-c="anchoBanda" data-b="${b}">${opts(D.BANDAS[b].anchos.map(w => [w, w + ' MHz']), a.anchos[b] || D.BANDAS[b].ancho)}</select></label>`).join('')}</div>
    <label class="capas"><label><input type="checkbox" data-c="dfs" ${a.dfs ? 'checked' : ''}> Usar canales DFS en 5 GHz (52 a 144)</label></label>
    <div class="btns"><button class="btn" data-a="fuentes"><svg class="i"><use href="#i-libro"/></svg>De dónde salen los números</button></div></div>`;
}
function panelAP(a) {
  const pi = OW.pisoActual(), i = pi.aps.indexOf(a), m = D.MODELOS[a.modelo] || D.MODELOS.generico, f = D.F[m.f] || {}, col = D.HILOS[i % 12];
  const radios = D.ORDEN_BANDAS.filter(b => m.b[b]).map(b => { const r = a.radios[b] || { on: false }, h = m.b[b], an = r.ancho || aj().anchos[b] || D.BANDAS[b].ancho, canal = r.canal || 0, ops = M.opcionesCanal(b, 20, true);
    return `<div class="radio${r.on === false ? ' apagada' : ''}"><header>${esc(D.BANDAS[b].n)}<label><input type="checkbox" data-c="radioOn" data-b="${b}" ${r.on !== false ? 'checked' : ''}> Prendida</label></header>
      ${fila('Potencia', `<span class="con"><input type="number" data-c="radioPot" data-b="${b}" value="${r.pot ?? D.potInicial(a.modelo, b)}" min="1" max="${h.pot}" step="1"><small>de ${fmt(h.pot, h.pot % 1 ? 1 : 0)} dBm${h.supuesta ? '*' : ''}</small></span>`)}
      ${fila('Canal', `<select data-c="radioCanal" data-b="${b}"><option value="0">Automático${r.canalAuto ? ' (' + r.canalAuto + ')' : ''}</option>${ops.map(c => `<option value="${c}"${c === canal ? ' selected' : ''}>${c}${D.BANDAS[b].dfs && D.BANDAS[b].dfs.includes(c) ? ' (DFS)' : ''}</option>`).join('')}</select>`)}
      ${fila('Ancho', `<select data-c="radioAncho" data-b="${b}"><option value="0">Del proyecto (${an} MHz)</option>${opts(D.BANDAS[b].anchos.map(w => [w, w + ' MHz']), r.ancho || '')}</select>`)}
      <div class="datos"><span>Potencia + ganancia (PIRE)</span><b>${fmt((r.pot ?? D.potInicial(a.modelo, b)) + h.gan, 1)} dBm</b><span>Ganancia de antena</span><b>${fmt(h.gan, 1)} dBi</b></div></div>`; }).join('');
  const K = OW.capac && OW.capac.piso === pi.id && OW.capac.banda === aj().banda ? OW.capac.aps.find(x => x.ap.id === a.id) : null, st = K ? OW.estadoAire(K.canal) : '';
  const cap = K ? `<span class="cap-ap"><b class="led ${st}"></b>${esc(D.BANDAS[aj().banda].corto)} GHz: ${fmt(K.clientes, 0)} equipos · ${fmt(K.mbps, 0)} Mbps · ${fmt(K.canal, 0)} % del aire</span>` : '';
  const diag = D.DIAGRAMAS[a.diag] ? a.diag : m.diag, sec = diag === 'sector';
  return `<div class="sec"><h3><span class="etq" style="--c:${col[1]}">${esc(a.nombre)}</span><small>hilo ${esc(col[0].toLowerCase())}</small></h3>
    ${fichaModelo(a.modelo, col[1], cap)}
    ${fila('Nombre', `<input data-c="apNombre" value="${esc(a.nombre)}" maxlength="40">`)}
    ${fila('Modelo', selModelo('apModelo', a.modelo))}
    ${fila('Altura', `<span class="con"><input type="number" data-c="apZ" value="${a.z ?? 2.7}" min="0.5" max="20" step="0.1"><small>m del piso</small></span>`)}
    ${fila('Antena', `<select data-c="apDiag">${opts(Object.entries(D.DIAGRAMAS).map(([k, d]) => [k, d.n]), diag)}</select>`)}
    ${sec ? `<div class="dos dir">${fila('Apunta', `<span class="con"><input type="number" data-c="apRumbo" value="${Math.round(+a.rumbo || 0)}" min="0" max="359" step="5" aria-label="Hacia dónde apunta, en grados"><small>°</small></span>`)}${fila('Baja', `<span class="con"><input type="number" data-c="apIncl" value="${+a.incl || 0}" min="0" max="60" step="1" aria-label="Inclinación hacia abajo, en grados"><small>°</small></span>`)}</div>
      <p class="nota" style="margin:-2px 0 6px">0° es hacia arriba en el plano. También se gira arrastrando la manija de la punta del haz.</p>` : ''}
    ${radios}
    <p class="nota">Datos del ${esc(m.marca)} ${esc(m.n)}: ${m.url || f.url ? `<a href="${esc(m.url || f.url)}" target="_blank" rel="noopener">${esc(m.url ? (m.nota || 'especificaciones del fabricante') : f.n)}</a>` : esc(f.n || 'estimados')}.${!m.url && m.nota ? ' ' + esc(m.nota) + '.' : ''} ${sec ? 'Antena direccional: pierde −12·(desvío/apertura)² (3GPP TR 38.901)' + (m.b[aj().banda] && m.b[aj().banda].haz ? `, apertura de la hoja de datos: ${m.b[aj().banda].haz}° × ${m.b[aj().banda].hel}° en ${esc(D.BANDAS[aj().banda].n)}` : `, apertura supuesta de ${D.SECTOR.haz}°`) + '.' : 'El diagrama de antena es genérico (no es el del fabricante).'}</p>
    <div class="btns"><button class="btn" data-a="duplicar"><svg class="i"><use href="#i-copiar"/></svg>Duplicar</button><button class="btn peligro" data-a="borrar"><svg class="i"><use href="#i-borrar"/></svg>Sacar</button></div></div>`;
}
function panelPared(w) {
  const m = D.MATERIALES[w.m] || D.MATERIALES.ladrillo, f = D.F[m.f] || {}, l = Math.hypot(w.b[0] - w.a[0], w.b[1] - w.a[1]);
  return `<div class="sec"><h3>${sw(m.c)}Pared <small>${fmt(l, 2)} m</small></h3>
    <div class="mats">${D.ORDEN_MAT.map(k => { const x = D.MATERIALES[k]; return `<button data-matsel="${k}" aria-pressed="${w.m === k}" title="${esc(x.d)}"><i style="background:${x.c}"></i><span>${esc(x.n)}</span><small>${x.a.map(v => fmt(v, v % 1 ? 1 : 0)).join(' / ')} dB</small></button>`; }).join('')}</div>
    <p class="nota" style="margin-top:0">dB en 2,4 / 5 / 6 GHz al cruzarla de frente.</p>
    <p class="nota">${esc(m.nota)} Fuente: ${f.url ? `<a href="${esc(f.url)}" target="_blank" rel="noopener">${esc(f.n)}</a>` : esc(f.n || '')}.</p>
    <div class="btns"><button class="btn" data-a="mismoMat" title="Para cambiarlas todas juntas">Elegir todas: ${esc(m.n)}</button><button class="btn peligro" data-a="borrar"><svg class="i"><use href="#i-borrar"/></svg>Borrar la pared</button></div>
    <p class="nota">Para elegir varias: Mayús + clic en cada una, o Mayús + arrastrar una caja.</p></div>`;
}
// las paredes que se encontraron en el plano, por grupo de espesor, antes de ponerlas
function panelPropuesta() {
  const P = E.propuesta, pi = OW.pisoActual(), n = P.paredes.length, cuenta = P.grupos.map((_, g) => P.paredes.filter(p => p.g === g).length);
  return `<div class="sec propuesta"><h3><svg class="i" style="width:16px;height:16px"><use href="#i-auto"/></svg>Paredes encontradas <small>${n} en el plano</small></h3>
    <p class="nota" style="margin:0 0 8px">Se ven punteadas sobre el plano. Están agrupadas por el espesor del trazo: elegí el material de cada grupo.</p>
    <div class="grupos">${P.grupos.map((gr, g) => cuenta[g] ? `<label class="grupo"><i style="background:${(D.MATERIALES[gr.m] || {}).c}"></i><span><b>${cuenta[g]} pared${cuenta[g] === 1 ? '' : 'es'}</b><small>${pi.plano.escalaOk === false ? 'trazo ' + ['fino', 'medio', 'grueso', 'muy grueso'][Math.min(3, g)] : 'unos ' + fmt(gr.esp * 100, 0) + ' cm'}</small></span><select data-c="propMat" data-g="${g}" aria-label="Material">${opts(D.ORDEN_MAT.map(k => [k, D.MATERIALES[k].n]), gr.m)}</select></label>` : '').join('')}</div>
    ${P.puertas.length ? `<label class="capas"><label><input type="checkbox" data-c="propPuertas" ${P.conPuertas ? 'checked' : ''}> ${P.puertas.length === 1 ? 'Poner una puerta de madera en el hueco' : `Poner puertas de madera en los ${P.puertas.length} huecos`}</label></label>` : ''}
    ${pi.plano.escalaOk === false ? '<div class="aviso"><b>Falta la escala</b><span>Sin la escala los espesores son aproximados. Marcala y volvé a detectar para que los grupos salgan en centímetros.</span></div>' : ''}
    <div class="btns"><button class="btn pri" data-a="propPoner"><svg class="i"><use href="#i-ok"/></svg>Poner ${n + (P.conPuertas ? P.puertas.length : 0) === 1 ? 'la pared' : 'las ' + n + ' paredes'}</button><button class="btn" data-a="propNo">Descartar</button></div></div>`;
}
function panelVarias(ws) {
  const L = ws.reduce((s, w) => s + Math.hypot(w.b[0] - w.a[0], w.b[1] - w.a[1]), 0), cuenta = {}; for (const w of ws) cuenta[w.m] = (cuenta[w.m] || 0) + 1; const uno = Object.keys(cuenta).length === 1 ? ws[0].m : null;
  return `<div class="sec"><h3>${ws.length} paredes <small>${fmt(L, 1)} m en total</small></h3>
    <p class="nota" style="margin:0 0 8px">${Object.entries(cuenta).map(([k, n]) => `${esc((D.MATERIALES[k] || {}).n || k)}: ${n}`).join(' · ')}</p>
    <div class="mats">${D.ORDEN_MAT.map(k => { const x = D.MATERIALES[k]; return `<button data-matsel="${k}" aria-pressed="${uno === k}" title="${esc(x.d)}"><i style="background:${x.c}"></i><span>${esc(x.n)}</span><small>${x.a.map(v => fmt(v, v % 1 ? 1 : 0)).join(' / ')} dB</small></button>`; }).join('')}</div>
    <p class="nota" style="margin-top:0">Tocá un material para ponérselo a las ${ws.length}. Se deshace con Ctrl+Z.</p>
    <div class="btns"><button class="btn peligro" data-a="borrar"><svg class="i"><use href="#i-borrar"/></svg>Borrar las ${ws.length}</button></div></div>`;
}
function panelAbertura(o) {
  const m = D.MATERIALES[o.m] || D.MATERIALES.madera, l = Math.hypot(o.b[0] - o.a[0], o.b[1] - o.a[1]);
  return `<div class="sec"><h3>${sw(m.c)}${esc(D.ABERTURAS[o.tipo] ? D.ABERTURAS[o.tipo].n : 'Abertura')} <small>${fmt(l, 2)} m</small></h3>
    ${fila('Tipo', `<select data-c="abTipo">${opts(Object.entries(D.ABERTURAS).map(([k, x]) => [k, x.n]), o.tipo)}</select>`)}
    ${fila('Material', `<select data-c="abMat">${opts(D.ORDEN_MAT.map(k => [k, D.MATERIALES[k].n + ' · ' + D.MATERIALES[k].a.map(v => fmt(v, v % 1 ? 1 : 0)).join('/') + ' dB']), o.m)}</select>`)}
    <p class="nota">Reemplaza a la pared en su tramo: la señal pierde lo de la puerta o ventana y no lo de la pared.</p>
    <div class="btns"><button class="btn peligro" data-a="borrar"><svg class="i"><use href="#i-borrar"/></svg>Borrar</button></div></div>`;
}
function panelZona(z) {
  const c = OW.cumplimiento && OW.cumplimiento[z.id], req = OW.req(z.req), f = D.F[req.f] || {};
  return `<div class="sec"><h3>Zona <small>${fmt(M.area(z.pts), 0)} m²</small></h3>
    ${fila('Nombre', `<input data-c="zonaNombre" value="${esc(z.nombre)}" maxlength="40">`)}
    ${fila('Lo que necesita', `<select data-c="zonaReq">${opts(OW.reqLista().map(([k, r]) => [k, r.n + ' (' + OW.reqTexto(r) + ')']), OW.hayReq(z.req) ? z.req : aj().req)}</select>`)}
    ${c != null ? `<div class="datos"><span>Cumple</span><b style="color:${c >= .95 ? 'var(--ok)' : c >= .8 ? 'var(--warn)' : 'var(--crit)'}">${Math.round(c * 100)} % de la zona</b></div>` : ''}
    <p class="nota">${esc(f.n || '')}</p>
    <div class="sub">Capacidad</div>
    ${fila('Equipos', `<span class="con"><input type="number" data-c="zonaEquipos" value="${+z.equipos || ''}" min="0" max="5000" step="1" placeholder="0"><small>a la vez${+z.equipos > 0 ? ' · ' + fmt(M.area(z.pts) / z.equipos, 1) + ' m² c/u' : ''}</small></span>`)}
    ${fila('Qué hacen', `<select data-c="zonaPerfil">${opts(D.ORDEN_PERF.map(k => [k, D.PERFILES[k].n + ' · ' + fmt(D.PERFILES[k].mbps, D.PERFILES[k].mbps % 1 ? 1 : 0) + ' Mbps']), z.perfil || 'oficina')}</select>`)}
    ${fila('Por equipo', `<span class="con"><input type="number" data-c="zonaMbps" value="${+z.mbps || ''}" min="0.1" max="500" step="0.5" placeholder="${OW.mbpsZona(Object.assign({}, z, { mbps: 0 }))}"><small>Mbps (vacío: el del uso)</small></span>`)}
    <div class="btns"><button class="btn peligro" data-a="borrar"><svg class="i"><use href="#i-borrar"/></svg>Borrar la zona</button></div></div>`;
}
function panelRuta(r) {
  const d = E.rutas[r.id] || { obs: [], enlace: [] }, dur = r.fin && r.inicio ? (r.fin - r.inicio) / 1000 : 0, redes = new Set(d.obs.map(o => o.b));
  return `<div class="sec"><h3>${esc(r.nombre)}</h3><div class="datos"><span>Fecha</span><b>${r.inicio ? new Date(r.inicio).toLocaleString('es-UY', { dateStyle: 'short', timeStyle: 'short' }) : '—'}</b>
    ${dur ? `<span>Duración</span><b>${dur >= 60 ? Math.floor(dur / 60) + ' min ' : ''}${Math.round(dur % 60)} s</b>` : ''}<span>Lecturas</span><b>${d.obs.length}</b><span>Redes (BSSID)</span><b>${redes.size}</b>
    <span>Medido con</span><b>${esc([r.equipo && r.equipo.fuente, r.equipo && r.equipo.adaptador].filter(Boolean).join(' · ') || '—')}</b>${r.equipo && r.equipo.exacto === false ? '<span>Señal</span><b>aproximada (en %)</b>' : ''}</div>
    ${r.tipo === 'caminar' ? '<p class="nota">Podés arrastrar los puntos del recorrido si quedaron corridos: las lecturas se reubican solas.</p>' : ''}
    <div class="btns"><button class="btn peligro" data-a="borrar"><svg class="i"><use href="#i-borrar"/></svg>Borrar esta medición</button></div></div>`;
}
// los diseños y su comparación (arriba de la lista de APs)
function panelDisenos() {
  const Z = disenos(), pi = OW.pisoActual(), banda = aj().banda;
  let h = `<div class="sec"><h3><svg class="i" style="width:16px;height:16px"><use href="#i-copiar"/></svg>Diseños <small>para comparar</small></h3><div class="seg disenos" role="group" aria-label="Diseño">${Z.lista.map(d => `<button data-diseno="${d.id}" aria-pressed="${d.id === Z.act}" title="${esc(OW.nombreDiseno(d))}">${esc(d.id)}</button>`).join('')}<button data-a="disenoNuevo" title="Otro diseño: arranca como copia del actual" aria-label="Otro diseño"><svg class="i"><use href="#i-mas"/></svg></button></div>`;
  if (Z.lista.length < 2) return h + '<p class="nota">Armá otra propuesta de APs sobre el mismo plano (con menos APs, de otra marca o en otro lugar) y compará cobertura, capacidad y consumo.</p></div>';
  const fila = d => { const r = d.res && d.res.banda === banda && d.res.piso === pi.id ? d.res : null, act = d.id === Z.act, pc = v => v == null ? '—' : Math.round(v * 100) + ' %';
    return `<tr${act ? ' class="act"' : ''}><th scope="row"><button class="lnk" data-diseno="${d.id}">${esc(d.id)}</button></th><td>${r ? r.n : '—'}</td><td>${r ? r.w + ' W' : '—'}</td><td>${r ? `<b class="led ${r.cob >= .95 ? 'ok' : r.cob >= .8 ? 'warn' : 'no'}">${pc(r.cob)}</b>` : '—'}</td><td>${r && r.aire != null ? `<b class="led ${OW.estadoAire(r.aire)}">${Math.round(r.aire)} %</b>` : '—'}</td></tr>`; };
  h += `<table class="comp"><thead><tr><th></th><th>APs</th><th>PoE</th><th title="Parte del piso con lo que pide el cliente">Cobertura</th><th title="El canal más cargado">Aire máx.</th></tr></thead><tbody>${Z.lista.map(fila).join('')}</tbody></table>`;
  return h + `<p class="nota">En ${esc(pi.nombre)}, ${esc(D.BANDAS[banda].n)}, con lo predicho. Cada diseño se calcula al abrirlo: tocá su letra.</p><div class="btns"><button class="btn peligro" data-a="disenoBorrar"><svg class="i"><use href="#i-borrar"/></svg>Borrar este diseño</button></div></div>`;
}
function panelAPs() {
  const pi = OW.pisoActual(), banda = aj().banda; let h = panelDisenos() + `<div class="sec"><h3>Predichos <small>${pi.aps.length} en este piso</small></h3>`;
  h += pi.aps.length ? `<div class="lista">${pi.aps.map((a, i) => { const R = M.radio(OW.apCalc(a), banda); return `<button data-elegir="ap:${a.id}" aria-current="${E.sel && E.sel.id === a.id}"><span class="etq" style="--c:${D.HILOS[i % 12][1]}">${i + 1}</span><span class="nom"><b>${esc(a.nombre)}</b><small>${esc((D.MODELOS[a.modelo] || {}).n || '')}</small></span><span class="val">${R ? 'canal ' + (R.canal || '—') + ' · ' + R.pot + ' dBm' : 'sin ' + D.BANDAS[banda].corto + ' GHz'}</span></button>`; }).join('')}</div>`
    : '<p>Todavía no hay. Usá la herramienta Access point o «Ubicar APs solos».</p>';
  h += `<div class="btns"><button class="btn" data-a="ubicar"><svg class="i"><use href="#i-auto"/></svg>Ubicar APs solos</button><button class="btn" data-a="canales"><svg class="i"><use href="#i-canales"/></svg>Plan de canales</button></div></div>`;
  const G = OW.medGrupos || [];
  if (MED.grupos.length) { const redes = OW.redesVistas(pi), red = aj().red;
    h += `<div class="sec"><h3>Medidos <small>${MED.grupos.length} radios en ${esc(D.BANDAS[banda].n)}</small></h3>
      ${fila('Red', `<select data-c="red"><option value=""${red === '' ? ' selected' : ''}>La conectada (${esc(MED.red || '—')})</option><option value="*"${red === '*' ? ' selected' : ''}>Todas las redes</option>${redes.map(s => `<option value="${esc(s)}"${red === s ? ' selected' : ''}>${esc(s)}</option>`).join('')}</select>`)}
      <div class="lista">${MED.grupos.map((g, i) => { const m = G.find(x => x.g.clave === g.clave); return `<button data-ir="${m && m.pos ? m.pos.join(',') : ''}"><span class="sw" style="background:${m ? m.color : '#8D979F'}"></span><span class="nom"><b>${m && m.ap ? esc(m.ap.nombre) : esc([...g.ssids].join(', '))}</b><small title="${esc([...g.bssids].join(' · '))}">${esc([...g.ssids].join(', '))} · ${g.soloConectada ? 'red conectada (sin MAC)' : esc([...g.bssids][0] || '')}${g.bssids.size > 1 ? ' +' + (g.bssids.size - 1) : ''}</small></span><span class="val" title="${g.ancho && !g.anchoSupuesto ? g.ancho + ' MHz' : 'ancho desconocido'}${g.uso != null ? ' · el AP dice que el canal está ocupado ' + g.uso + ' % del tiempo' : ''}">c${g.canal} · ${fmt(g.max, 0)}</span></button>`; }).join('')}</div>
      <p class="nota">Cada radio junta las redes (BSSID) que emite el mismo access point en ese canal. Si lo medido tiene la forma de un AP del plano, lleva su nombre y su color. El rombo en el plano (capa «APs medidos») marca dónde se oyó más fuerte.</p></div>`; }
  return h;
}
function panelCapas() {
  const c = E.capas, ch = (k, n) => `<label><input type="checkbox" data-capa="${k}" ${c[k] ? 'checked' : ''}> ${n}</label>`;
  return `<div class="sec"><h3>Capas</h3><div class="capas">
    <label><input type="checkbox" data-capa="plano" ${c.plano ? 'checked' : ''}> Plano<input type="range" data-opac="opPlano" min="0.2" max="1" step="0.05" value="${c.opPlano}" aria-label="Opacidad del plano"></label>
    ${ch('negativo', 'Plano en negativo en modo noche')}
    <label><input type="checkbox" data-capa="calor" ${c.calor ? 'checked' : ''}> Mapa de calor<input type="range" data-opac="opCalor" min="0.2" max="1" step="0.05" value="${c.opCalor}" aria-label="Opacidad del mapa"></label>
    ${ch('requisito', 'Línea de lo que pide el cliente')}${ch('paredes', 'Paredes')}${ch('aberturas', 'Puertas y ventanas')}${ch('zonas', 'Zonas')}${ch('aps', 'Access points')}${ch('medidos', 'APs medidos (donde se oyeron más fuerte)')}${ch('rutas', 'Recorridos y puntos medidos')}${ch('etiquetas', 'Nombres')}</div></div>
    <div class="sec"><h3>Lo medido</h3>
    ${fila('Interpolar hasta', `<span class="con"><input type="number" data-c="radioMed" value="${aj().radioMed}" min="1" max="15" step="0.5"><small>m de cada lectura</small></span>`)}
    ${fila('Corrección del equipo', `<span class="con"><input type="number" data-c="corr" value="${aj().corr}" min="-20" max="20" step="1"><small>dB</small></span>`)}
    <p class="nota">Cada placa wifi lee distinto. Si medís con una notebook y el cliente usa celulares, restale unos 3 dB; si tenés una medida de referencia en el mismo lugar, poné la diferencia.</p>
    ${MED.grupos.length ? panelPlaca() : ''}</div>`;
}
// la corrección por placa automática: lo que lee la placa cerca de cada AP contra lo que tendría que leer
function estimarPlaca() {
  const pi = OW.pisoActual(), a = aj(), banda = a.banda, red = a.red === '' ? OW.redDefecto(pi) : a.red, med = OW.medidos(pi, banda, red, 0);
  const asoc = (OW.medGrupos || []).filter(m => m.ap && m.ap.propio), grupos = [];
  for (const m of asoc) { const g = med.grupos.find(x => x.clave === m.g.clave); if (g) grupos.push({ ap: Object.assign(OW.apCalc(pi.aps.find(x => x.id === m.ap.id) || m.ap), { zPiso: 0, nPisos: 0 }), obs: g.obs }); }
  const ctx = contexto(pi, banda); ctx.cal = null; ctx.P = M.prepararParedes(pi.paredes, pi.aberturas, banda); ctx.paredesCrudas = pi.paredes;
  E.placa = Object.assign(M.desvioPlaca(grupos, ctx, banda), { banda, piso: pi.id, conAP: grupos.length }); pintarPanel();
}
function panelPlaca() {
  const r = E.placa && E.placa.piso === E.pisoId && E.placa.banda === aj().banda ? E.placa : null;
  let h = `<div class="sub">Corrección automática por placa</div>`;
  if (!r) return h + `<p class="nota" style="margin-top:0">Compara lo que leyó la placa a 1,5–5 m de cada AP, sin paredes en el medio, con lo que tendría que leer según la potencia y la antena de la hoja de datos.</p><div class="btns"><button class="btn" data-a="estimarPlaca"><svg class="i"><use href="#i-calibrar"/></svg>Estimar con las lecturas cerca de los APs</button></div>`;
  if (r.error) return h + `<div class="aviso"><b>Faltan lecturas cerca de los APs</b><span>Hay ${r.n} lectura${r.n === 1 ? '' : 's'} a 1,5–5 m de los APs reconocidos sin paredes en el medio; hacen falta al menos 10. Pasá caminando cerca de cada AP${r.conAP ? '' : ' (y que lo medido se reconozca como el AP del plano: mismo lugar y canal)'}.</span></div><div class="btns"><button class="btn" data-a="estimarPlaca">Estimar de nuevo</button></div>`;
  const d = r.mediana, txt = Math.abs(d) < 1.5 ? 'lee prácticamente lo esperado' : d < 0 ? `lee ${fmt(-d, 1)} dB menos de lo esperado` : `lee ${fmt(d, 1)} dB más de lo esperado`;
  return h + `<div class="aviso info"><b>La placa ${txt}</b><span>Mediana de ${r.n} lecturas cerca de ${r.aps} AP${r.aps === 1 ? '' : 's'}; las lecturas varían ±${fmt(r.sd, 1)} dB entre sí. Corrección sugerida: ${r.corr > 0 ? '+' : ''}${fmt(r.corr, 0)} dB.</span>
    <span><b>Ojo:</b> esto junta el error de la placa con la diferencia entre la potencia cargada en el plano y la real de cada AP. Aplicalo solo si la potencia de cada AP en el plano es la que tiene configurada (miralo en el controlador). Si no, lo medido sin corregir es lo que va a ver un equipo parecido al tuyo.</span></div>
    <div class="btns">${Math.abs(r.corr) >= 1 && +aj().corr !== r.corr ? `<button class="btn pri" data-a="aplicarPlaca">Aplicar ${r.corr > 0 ? '+' : ''}${fmt(r.corr, 0)} dB</button>` : ''}<button class="btn" data-a="estimarPlaca">Estimar de nuevo</button></div>`;
}

/* ---------- el panel de medir: Ondi Scanner y lo que dice el sistema ---------- */
function panelMedir() {
  const st = OW.S.est, P = OW.puente(), L = OW.S.ult || OW.C.ult, so = P ? P.so : 'otro'; let h = '<div class="sec"><h3><svg class="i" style="width:16px;height:16px"><use href="#i-caminar"/></svg>Medir con Ondi Scanner</h3>';
  if (P && P.movil) return h + '<p>Para medir hace falta una laptop con Windows o Mac: el celular no deja que una página lea el wifi. Desde acá podés dibujar, predecir y ver lo medido.</p></div>';
  if (!st) return h + '<p class="muted">Buscando Ondi Scanner en esta compu…</p></div>';
  if (!st.abierto) {
    if (st.safari) return h + '<div class="aviso"><b>Safari no deja medir</b><span>Safari no permite que una página hable con un programa de la compu. Abrí esta página en Chrome, Edge o Firefox.</span></div></div>';
    const url = P ? P.bajar(so) : '/ondi/scanner/descargas/OndiScanner.exe';
    return h + `<p>Ondi Scanner es el programa gratis que lee el wifi de esta compu (Windows o Mac). Se baja una vez y no se instala nada.</p>
      <ol class="pasos" style="margin:0 0 8px;padding-left:18px;line-height:1.55"><li><a href="${esc(url)}" download>Bajá Ondi Scanner${so === 'mac' ? ' para Mac' : so === 'win' ? ' para Windows' : ''}</a>${so !== 'mac' && so !== 'win' ? ' (<a href="/ondi/scanner/descargas/OndiScanner-Mac.zip" download>Mac</a>)' : ''}.</li>
      <li>${so === 'mac' ? 'Abrí el zip y después Ondi Scanner. Si la Mac dice que no se puede abrir, andá a Configuración del Sistema › Privacidad y seguridad y tocá «Abrir igual».' : 'Abrilo. Si Windows avisa, tocá «Más información» › «Ejecutar de todas formas».'}</li>
      <li>Arriba a la derecha de Ondi Scanner tocá «Ondi web» y poné acá el código de 6 números.</li></ol>
      <div class="btns"><button class="btn" data-a="buscarScanner">Ya lo abrí, buscar de nuevo</button></div></div>`; }
  if (!st.emparejado) return h + `<p>${OW.codigoCambio() && !OW.S.codigoProbado ? 'El código de Ondi Scanner cambió. Poné el que aparece ahora en su botón «Ondi web».' : 'Ondi Scanner está abierto en esta compu. Poné el código de 6 números que aparece en su botón «Ondi web».'}</p>
    <form class="codigo" data-f="codigo"><input id="codigo" inputmode="numeric" maxlength="6" autocomplete="off" placeholder="000000" aria-label="Código de Ondi Scanner"><button class="btn pri">Conectar</button></form></div>`;
  // conectado
  h += `<div class="datos"><span>Programa</span><b>${esc(st.programa || 'Ondi Scanner')}</b><span>Compu</span><b>${esc([st.equipo, st.so].filter(Boolean).join(' · '))}</b>${L && L.adaptador ? `<span>Placa wifi</span><b title="${esc(L.adaptador)}">${esc(L.adaptador.length > 28 ? L.adaptador.slice(0, 27) + '…' : L.adaptador)}</b>` : ''}</div>`;
  if (L) h += avisosLectura(L);
  const C = OW.C;
  if (C.activo && C.tipo === 'caminar') { const a = C.ult && C.ult.actual, d = C.datos;
    h += `<div class="medidor"><b>${a ? fmt(a.r, 0) : '—'}</b><span>dBm${a && a.s ? ' en ' + esc(a.s) : ''}</span></div><div class="datos"><span>Lecturas guardadas</span><b>${d.obs.length}</b><span>Redes oídas ahora</span><b>${C.ult ? C.ult.redes.length : 0}</b><span>Marcas en el plano</span><b>${C.ruta.marcas.length}</b></div>
      ${C.err > 2 ? '<div class="aviso mal"><b>Ondi Scanner no contesta</b><span>¿Se cerró? Abrilo de nuevo: la medición sigue cuando vuelva.</span></div>' : ''}
      <p class="nota">${C.pausa ? 'En pausa: tocá el plano donde estás para seguir.' : 'Tocá el plano cada vez que doblás o pasás por un lugar que reconocés. Caminá a paso parejo.'}</p>
      <div class="btns"><button class="btn" data-a="pausa"><svg class="i"><use href="#i-${C.pausa ? 'play' : 'pausa'}"/></svg>${C.pausa ? 'Seguir' : 'Pausa'}</button><button class="btn pri" data-a="terminar"><svg class="i"><use href="#i-fin"/></svg>Terminar</button><button class="btn peligro" data-a="descartar">Descartar</button></div>`; }
  else if (C.activo && C.tipo === 'punto') h += `<p>Midiendo en este punto: quedate quieto unos segundos…</p><div class="prog"><i style="width:${Math.round((C.punto.avance || 0) * 100)}%"></i></div>`;
  else h += E.herr === 'punto' ? '<p>Parate en un lugar y tocalo en el plano: junta lecturas unos segundos y guarda el promedio de cada red.</p>' : '<p>Tocá en el plano dónde estás parado para empezar y caminá con la laptop abierta. Cada vez que doblás, tocá dónde estás.</p>';
  return h + '</div>';
}
// lo que el sistema no deja leer, explicado y con cómo arreglarlo
function avisosLectura(L) {
  let h = '';
  if (L.permiso === 'ubicacion' && /win/i.test(L.fuente)) h += `<div class="aviso mal"><b>Windows no deja leer las redes</b><span>Desde Windows 11 24H2 hace falta permiso de ubicación para ver las redes wifi.</span><ol><li>Abrí Configuración › Privacidad y seguridad › Ubicación.</li><li>Activá «Servicios de ubicación».</li><li>Activá «Permitir que las aplicaciones de escritorio accedan a tu ubicación».</li><li>Volvé acá: se actualiza solo.</li></ol><span>Ondi Scanner no guarda ni manda dónde estás. <a href="${esc(D.F.ms.url)}" target="_blank" rel="noopener">Por qué lo pide Windows</a>. Mientras tanto se mide solo la red conectada.</span></div>`;
  else if (L.permiso === 'ubicacion') h += `<div class="aviso mal"><b>La Mac no deja ver las redes</b><span>La Mac solo da el nombre y la MAC de las redes a los programas con Localización.</span><ol><li>Abrí Configuración del Sistema › Privacidad y seguridad › Localización.</li><li>Activá Localización y, en la lista, Ondi Scanner.</li><li>Cerrá Ondi Scanner y abrilo de nuevo.</li></ol></div>`;
  else if (L.permiso === 'oculto' || L.sinNombres) h += `<div class="aviso"><b>La Mac esconde los nombres de las redes</b><span>Da la señal pero sin nombre ni MAC, aunque Ondi Scanner tenga Localización (pasa en macOS 15.1 o más nuevo).</span><ol><li>Cerrá Ondi Scanner y abrilo de nuevo.</li><li>En Configuración del Sistema › Privacidad y seguridad › Localización, apagá Ondi Scanner y volvelo a prender.</li><li>Actualizá macOS.</li></ol><span>Mientras tanto se mide igual con la señal de la red conectada, pero sin separar por access point (no sirven «AP que atiende» ni «Interferencia»). <a href="${esc(D.F.apple.url)}" target="_blank" rel="noopener">El problema en el foro de Apple</a>.</span></div>`;
  if (!L.exacto) h += '<div class="aviso"><b>Señal aproximada</b><span>Esta compu da la señal en porcentaje y se pasa a dBm: puede errar varios dB y no baja de −50 dBm cuando es muy fuerte.</span></div>';
  else if (/win/i.test(L.fuente) && L.redes.length && !L.conEdad) h += '<div class="aviso info"><b>Ondi Scanner de una versión anterior</b><span>Mide igual, pero no dice cuándo oyó cada red: caminando rápido las lecturas pueden quedar corridas unos metros. Bajá la versión nueva cuando puedas.</span></div>';
  return h;
}
OW.pintarMedicion = () => { pintarPanelLuego(); pintarCartel(); pintarHerr(); if (!$('#guia').hidden === OW.C.activo) pintarGuia(); };
OW.pintarScanner = function () {
  const st = OW.S.est, p = $('#scannerPunto'), t = $('#scannerTxt'), L = OW.S.ult;
  // sin el programa abierto no es un error (para predecir no hace falta): punto gris. Rojo solo si algo falla de verdad.
  const estado = !st || !st.abierto ? ['', 'Medir con Ondi Scanner', 'Ondi Scanner lee el wifi de esta compu para medir caminando. Para predecir no hace falta.']
    : !st.emparejado ? (OW.S.codigoProbado ? ['no', 'Código incorrecto', 'Ese código no es: miralo en el botón «Ondi web» de Ondi Scanner.'] : OW.codigoCambio() ? ['no', 'El código cambió', 'El código de Ondi Scanner cambió: ponelo de nuevo para medir.'] : ['warn', 'Conectar Ondi Scanner', 'Ondi Scanner está abierto: poné su código de 6 números para medir.'])
    : L && L.permiso === 'ubicacion' ? ['no', 'Falta permiso', 'El sistema no deja que Ondi Scanner vea las redes: tocá para ver cómo darle permiso.']
    : L && (L.permiso === 'oculto' || L.sinNombres) ? ['no', 'Redes ocultas', 'La Mac esconde los nombres de las redes: tocá para ver qué hacer.']
    : ['ok', 'Ondi Scanner', 'Ondi Scanner conectado: listo para medir.'];
  p.className = 'punto ' + estado[0]; t.textContent = estado[1]; $('#scannerChip').title = estado[2]; pintarPanelLuego();
};

/* ======================================================================
   Barra de arriba, herramientas, pisos, cartel
   ====================================================================== */
function pintarBarra() {
  const a = aj(); $('#proyNom').textContent = E.p.nombre;
  $$('#fuente [data-fuente]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.fuente === a.fuente)));
  $$('#banda [data-banda]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.banda === a.banda)));
  $('#vistaSel').value = a.vista; pintarHist(); pintarGuardado();
}
function pintarHerr() { $$('#herr [data-herr]').forEach(b => { b.setAttribute('aria-pressed', String(b.dataset.herr === E.herr)); b.classList.toggle('grabando', b.dataset.herr === 'caminar' && OW.C.activo && OW.C.tipo === 'caminar'); }); }
function setHerr(h) {
  if (E.herr === h) return; if (E.dib && E.dib.tipo === 'zona') OW.terminarDibujo(); E.dib = null; E.iman = null; E.herr = h; E.panelMedir = false;
  if ((h === 'caminar' || h === 'punto') && !OW.S.est) OW.chequearScanner();
  if (h === 'caminar' || h === 'punto') { E.tab = 'detalles'; OW.chequearScanner().then(() => OW.probarLectura()); }
  pintarHerr(); pintarPanel(); pintarCartel(); pintarGuia(); OW.redibujar();
}
OW.setHerr = setHerr;
function pintarPisos() {
  $('#pisos').innerHTML = E.p.pisos.map(p => `<button data-piso="${p.id}" aria-current="${p.id === E.pisoId}">${esc(p.nombre)}</button>`).join('') + '<button class="mas" data-a="piso+" title="Agregar un piso" aria-label="Agregar un piso"><svg class="i" style="width:15px;height:15px"><use href="#i-mas"/></svg></button>';
}
// zoom: 100 % es un pixel del plano por pixel de pantalla (sin plano, 5 cm por pixel)
OW.pintarEstado = function () { const v = E.vistas[E.pisoId], pi = OW.pisoActual(); $('#zoomTxt').textContent = v && v.z && pi ? Math.round(v.z * (pi.plano ? pi.plano.escala : .05) * 100) + ' %' : ''; };
function pintarCartel() {
  const el = $('#cartel'), d = E.dib, C = OW.C;
  if (d && d.tipo === 'escala' && d.pts.length === 2) { const l = Math.hypot(d.pts[1][0] - d.pts[0][0], d.pts[1][1] - d.pts[0][1]);
    el.innerHTML = `<span>Esa línea mide</span><form data-f="escala" style="display:flex;gap:8px;align-items:center"><input id="escalaM" type="number" step="0.01" min="0.05" inputmode="decimal" value="${l > 0 ? (Math.round(l * 100) / 100) : ''}" aria-label="Metros"><span>m</span><button class="btn pri">Listo</button><button class="btn" type="button" data-a="escalaNo">Cancelar</button></form>`; el.hidden = false; return; }
  if (E.herr === 'rack') { el.innerHTML = '<span>Tocá dónde va el rack o el switch</span><button class="btn" data-a="escalaNo">Cancelar</button>'; el.hidden = false; return; }
  if (E.herr === 'escala') { el.innerHTML = `<span>${d ? 'Ahora marcá el otro extremo.' : 'Marcá un extremo de algo que sepas cuánto mide.'}</span><button class="btn" data-a="escalaNo">Cancelar</button>`; el.hidden = false; return; }
  if (C.activo && C.tipo === 'caminar') { const a = C.ult && C.ult.actual; el.innerHTML = `<span class="rec"></span><span>${C.pausa ? 'En pausa' : 'Caminando'} · <b>${C.datos.obs.length}</b> lecturas${a ? ` · ahora <b>${fmt(a.r, 0)} dBm</b>` : ''}</span><button class="btn" data-a="pausa">${C.pausa ? 'Seguir' : 'Pausa'}</button><button class="btn pri" data-a="terminar">Terminar</button>`; el.hidden = false; return; }
  if (C.activo && C.tipo === 'punto') { el.innerHTML = '<span class="rec"></span><span>Midiendo en este punto…</span>'; el.hidden = false; return; }
  if (E.herr === 'pared' && E.dib && E.dib.largo) { el.innerHTML = `<span>Largo: <b>${esc(E.dib.largo.replace('.', ','))} m</b> · Enter para ponerla, Esc para borrar el número</span>`; el.hidden = false; return; }
  if (E.herr === 'pared' && E.dib && E.dib.rect) { el.innerHTML = '<span>Marcá la esquina opuesta de la habitación · Esc cancela</span>'; el.hidden = false; return; }
  if (E.herr === 'pared' && E.dib) { el.innerHTML = '<span>Seguí marcando esquinas · tocá el primer punto para cerrar · Esc termina</span>'; el.hidden = false; return; }
  el.hidden = true;
}
OW.pintarCartel = () => pintarCartel();
function pintarVacio() {
  const pi = OW.pisoActual(), el = $('#vacio'), vacio = pi && !pi.plano && !pi.paredes.length && !pi.aps.length && !pi.rutas.length && !pi.zonas.length && !E.dib;
  if (!vacio || E.herr !== 'sel') { el.hidden = true; $('#leyenda').classList.remove('tapada'); pintarGuia(); return; }
  $('#leyenda').classList.add('tapada');
  el.innerHTML = `<div><h1>Empezá con el plano</h1><p>Ondi Wifi predice cómo va a llegar el wifi con las paredes y los access points, y lo compara con lo que medís caminando con Ondi Scanner. Todo en el mismo plano.</p>
    <div class="opciones"><button data-a="subirPlano"><svg class="i"><use href="#i-plano"/></svg><b>Subir el plano</b><span>Imagen o PDF. Después marcás la escala con una medida conocida.</span></button>
    <button data-a="ejemplo"><svg class="i"><use href="#i-ejemplo"/></svg><b>Abrir el ejemplo</b><span>Una oficina inventada con paredes, zonas y tres APs.</span></button>
    <button data-a="dibujar"><svg class="i"><use href="#i-pared"/></svg><b>Dibujar sin plano</b><span>Sobre papel cuadriculado de ${fmt(pi.ancho, 0)} × ${fmt(pi.largo, 0)} m.</span></button></div>
    <ol class="camino" aria-label="El camino">${PASOS.map((p, k) => `<li><i>${k + 1}</i>${esc(p.n.replace(/^(Subí|Marcá|Dibujá|Poné|Caminá) (el |la |las |los )?/, '').replace(/^./, c => c.toUpperCase()))}</li>`).join('')}</ol>
    <div class="pie">¿Ya tenés un proyecto? <button data-a="abrirArchivo">Abrir un archivo .ondiwifi</button> o arrastralo acá.</div></div>`;
  el.hidden = false; pintarGuia();
}
function pintarTodo() { if (!E.p) return; pintarBarra(); pintarHerr(); pintarPisos(); pintarPanel(); pintarCartel(); pintarVacio(); OW.pintarEstado(); OW.redibujar(); }

/* ---------- los primeros pasos: una guía corta que se ve hasta terminar el primer estudio (o hasta saltearla) ----------
   Cada paso se marca solo con lo que hay en el proyecto; no hay que tocar «siguiente». */
const PASOS = [
  { n: 'Subí el plano', d: 'Imagen o PDF del piso.', hecho: pi => !!pi.plano || pi.paredes.length >= 3, a: 'subirPlano', b: 'Subir el plano', i: 'plano' },
  { n: 'Marcá la escala', d: 'Dos puntos de algo que sepas cuánto mide.', hecho: pi => !pi.plano ? pi.paredes.length >= 3 : pi.plano.escalaOk !== false, a: 'escala', b: 'Marcar la escala', i: 'escala' },
  { n: 'Dibujá las paredes', d: 'Elegí el material de cada una: es lo que más cambia la señal. Con plano, Ondi Wifi las detecta.', hecho: pi => pi.paredes.length >= 3, a: 'herrPared', b: 'Dibujar paredes', i: 'pared', a2: pi => pi.plano ? ['detectar', 'Detectar las paredes', 'auto'] : null },
  { n: 'Poné los access points', d: 'Donde van colgados, o «Ubicar APs solos».', hecho: pi => pi.aps.length > 0, a: 'herrAP', b: 'Poner un AP', i: 'ap' },
  { n: 'Caminá midiendo', d: 'Con Ondi Scanner en la laptop: compara lo medido con lo predicho.', hecho: pi => pi.rutas.some(r => r.tipo === 'caminar'), a: 'herrCaminar', b: 'Medir caminando', i: 'caminar' }
];
OW.PASOS = PASOS;
function pintarGuia() {
  const el = $('#guia'), pi = OW.pisoActual(), est = ls.get('ondi.wifi.guia'); if (!el) return;
  const vacio = !$('#vacio').hidden, oculto = !pi || est === 'no' || (est === 'hecha' && E.guiaFin !== E.p.id) || vacio || OW.C.activo || E.p.ejemplo || (innerWidth <= 760 && (!$('#cartel').hidden || $('#lado').classList.contains('abierto')));
  if (oculto) { el.hidden = true; tapaLeyenda(); return; }
  const hechos = PASOS.map(p => p.hecho(pi)), i = hechos.indexOf(false);
  if (i < 0) { ls.set('ondi.wifi.guia', 'hecha'); E.guiaFin = E.p.id; el.innerHTML = `<div class="guia-fin"><svg class="i"><use href="#i-ok"/></svg><div><b>Listo: predicho y medido en el mismo plano</b><span>Mirá «Diferencia» y calibrá para que lo predicho acierte en todo el piso.</span></div><button class="ib" data-a="guiaNo" aria-label="Cerrar"><svg class="i"><use href="#i-cerrar"/></svg></button></div>`; el.hidden = false; return; }
  const P = PASOS[i], plegada = ls.get('ondi.wifi.guiaPlegada') === '1', angosto = $('#lienzo').clientWidth < 900, estaba = !el.hidden;
  el.classList.toggle('plegada', plegada || angosto); // en tableta va chica: título y el botón del paso (no tapa el plano)
  el.innerHTML = `<header><button class="guia-tit" data-a="guiaPlegar" aria-expanded="${!plegada}"><span>Paso ${i + 1} de ${PASOS.length}</span><b>${esc(P.n)}</b></button><button class="ib" data-a="guiaNo" title="No mostrar más" aria-label="No mostrar más los pasos"><svg class="i"><use href="#i-cerrar"/></svg></button></header>
    <ol>${PASOS.map((p, k) => `<li class="${hechos[k] ? 'hecho' : k === i ? 'ahora' : ''}"><i>${hechos[k] ? '<svg class="i"><use href="#i-ok"/></svg>' : k + 1}</i><span>${esc(p.n)}${k === i ? `<small>${esc(p.d)}</small>` : ''}</span></li>`).join('')}</ol>
    <div class="btns">${(() => { const x = P.a2 && P.a2(pi); return x ? `<button class="btn pri" data-a="${x[0]}"><svg class="i"><use href="#i-${x[2]}"/></svg>${esc(x[1])}</button><button class="btn" data-a="${P.a}">${esc(P.b)}</button>` : `<button class="btn pri" data-a="${P.a}"><svg class="i"><use href="#i-${P.i}"/></svg>${esc(P.b)}</button>`; })()}<button class="btn" data-a="guiaNo">Ya sé usarla</button></div>`;
  el.hidden = false; tapaLeyenda(); if (!estaba && !angosto) OW.ajustarVista(); // en la compu el plano se corre para que la guía no lo tape
}
OW.pintarGuia = pintarGuia;
// mientras la guía está y todavía no hay mapa, el cartel vacío de la leyenda sobra (dice lo mismo que la guía)
function tapaLeyenda() { const g = $('#guia'); $('#leyenda').classList.toggle('por-guia', !!g && !g.hidden && !(OW.calor && OW.calor.V)); }
OW.pintarTodo = pintarTodo;

/* ---------- menú del proyecto ---------- */
function abrirMenu(boton, items) {
  const m = $('#menu'); m.innerHTML = items.map(i => i === '-' ? '<hr>' : `<button role="menuitem" data-a="${i[0]}"><svg class="i"><use href="#i-${i[1]}"/></svg>${esc(i[2])}${i[3] ? `<kbd>${esc(i[3])}</kbd>` : ''}</button>`).join('');
  const r = boton.getBoundingClientRect(); m.hidden = false; const w = m.offsetWidth; m.style.left = clamp(r.left, 8, innerWidth - w - 8) + 'px'; m.style.top = (r.bottom + 6) + 'px'; boton.setAttribute('aria-expanded', 'true');
  const cerrar = e => { if (e && m.contains(e.target) && e.type !== 'keydown') return; if (e && e.type === 'keydown' && e.key !== 'Escape') return; m.hidden = true; boton.setAttribute('aria-expanded', 'false'); removeEventListener('pointerdown', cerrar, true); removeEventListener('keydown', cerrar, true); };
  setTimeout(() => { addEventListener('pointerdown', cerrar, true); addEventListener('keydown', cerrar, true); }, 0); m._cerrar = () => cerrar();
}
const MENU_PROY = () => (OW.enOndi ? [['ondiGuardar', 'ondi-guardar', 'Guardar en Ondi', OW.mac ? '⌘S' : 'Ctrl+S'], ['ondiAbrir', 'ondi-abrir', 'Abrir de Ondi…'], '-'] : []).concat([['proyectos', 'carpeta', 'Mis proyectos…'], ['nuevo', 'nuevo', 'Proyecto nuevo'], ['abrirArchivo', 'subir', 'Abrir un archivo .ondiwifi…'], '-', ['exportar', 'bajar', 'Bajar el proyecto (.ondiwifi)', OW.enOndi ? '' : OW.mac ? '⌘S' : 'Ctrl+S'], ['informe', 'informe', 'Informe para el cliente (PDF)…'], ['png', 'imagen', 'Bajar la imagen del mapa (PNG)'], '-', ['subirPlano', 'plano', 'Subir o cambiar el plano…'], ['ejemplo', 'ejemplo', 'Abrir el ejemplo'], '-', ['fuentes', 'libro', 'De dónde salen los números'], ['atajos', 'teclado', 'Atajos de teclado', '?'], ['guia', 'guia', 'Ver los pasos de nuevo'], ...(window.idiomas && !EMBEBIDO ? [['idioma', 'idioma', window.idiomas.nombre() + ': ' + (window.idiomas.lista.find(x => x[0] === window.idiomas.actual()) || ['', 'Español'])[1]]] : []), sonidoOn() ? ['sonido', 'mudo', 'Apagar los sonidos'] : ['sonido', 'sonido', 'Prender los sonidos']]).concat(EN_PROGRAMA ? [] : ['-', ['bajarApp', 'bajar', 'Usala sin internet: bajar Ondi Wifi']]);
// adentro del programa no se ofrece bajarlo; la página de descarga de Ondi Wifi la arma el comando (igual que la de Ondi Cámaras)
const EN_PROGRAMA = !!window.__ondiUI, URL_BAJAR_APP = '../../wifi/#bajar';
OW.mac = /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent);

/* ---------- diálogos ---------- */
function dialogo(titulo, html) { const d = $('#dlg'); $('#dlgTit').textContent = titulo; $('#dlgCuerpo').innerHTML = html; if (!d.open) d.showModal(); }
OW.dialogo = dialogo; OW.esc = esc;
async function dlgProyectos() {
  let L = []; try { L = (await OW.BD.listar()).sort((a, b) => b.cambiado - a.cambiado); } catch (e) {}
  dialogo('Mis proyectos', `<p class="muted" style="margin:0 0 12px">Se guardan en este navegador. Para pasarlos a otra compu o mandarlos, bajá el archivo .ondiwifi.</p>
    <div class="btns" style="margin:0 0 12px"><button class="btn pri" data-a="nuevo"><svg class="i"><use href="#i-nuevo"/></svg>Proyecto nuevo</button><button class="btn" data-a="abrirArchivo"><svg class="i"><use href="#i-subir"/></svg>Abrir un archivo</button><button class="btn" data-a="ejemplo"><svg class="i"><use href="#i-ejemplo"/></svg>Abrir el ejemplo</button></div>
    <div class="proyectos">${L.length ? L.map(p => `<div class="p${p.id === E.p.id ? ' actual' : ''}"><div><b>${esc(p.nombre)}</b><small>${new Date(p.cambiado).toLocaleString('es-UY', { dateStyle: 'medium', timeStyle: 'short' })} · ${p.resumen ? `${p.resumen.pisos} piso${p.resumen.pisos > 1 ? 's' : ''}, ${p.resumen.aps} APs, ${p.resumen.rutas} mediciones` : ''}</small></div>
      <div class="btns">${p.id === E.p.id ? '<span class="muted" style="align-self:center">Abierto</span>' : `<button class="btn" data-abrir="${p.id}">Abrir</button>`}<button class="ib" data-borrarp="${p.id}" title="Borrar" aria-label="Borrar ${esc(p.nombre)}"><svg class="i"><use href="#i-borrar"/></svg></button></div></div>`).join('') : '<p>Todavía no hay proyectos guardados.</p>'}</div>`);
}
function dlgAtajos() { const k = OW.mac ? '⌘' : 'Ctrl';
  dialogo('Atajos de teclado', `<div class="atajos">${[['Seleccionar', 'V'], ['Mover el plano', 'H o Espacio'], ['Pared', 'W'], ['Puerta', 'D'], ['Ventana', 'N'], ['Zona', 'Z'], ['Access point', 'A'], ['Medir caminando', 'M'], ['Medir en un punto', 'P'], ['Escala', 'S'], ['Habitación (4 paredes)', 'R'], ['Largo exacto de la pared', 'número + Enter'], ['Cerrar la habitación', 'clic en el primer punto'], ['Elegir varias paredes', 'Mayús + clic o caja'],
    ['Deshacer', k + '+Z'], ['Rehacer', k + '+Mayús+Z'], ['Borrar lo elegido', 'Supr'], ['Duplicar el AP', k + '+D'], ['Terminar o cancelar', 'Esc o Enter'], ['Mover lo elegido', 'Flechas (Mayús: 1 m)'], ['Acercar y alejar', 'Rueda, + y −'], ['Ver todo', '0'],
    ['Banda 2,4 / 5 / 6 GHz', '1 · 2 · 3'], ['Bajar el proyecto', k + '+S']].map(([a, b]) => `<div><span>${esc(a)}</span><kbd>${esc(b)}</kbd></div>`).join('')}</div>`); }
function dlgFuentes() {
  const usadas = ['p1238', 'cost231', 'p525', 'p2040', 'nyu', 'hamina', 'ieee', 'cisco', 'zebra', 'ms', 'apple'];
  dialogo('De dónde salen los números', `<p style="margin-top:0">Lo <b>predicho</b> usa el modelo multipared: la pérdida con la distancia según el ambiente, más lo que pierde cada pared que la señal cruza (más si la cruza en diagonal), más las losas entre pisos. Cada AP pone su potencia y la ganancia de su antena según la hoja de datos.</p>
    <p>Lo <b>medido</b> sale de Ondi Scanner: cada red con su señal en dBm y la hora en que se oyó; se ubica en el recorrido y se interpola hasta unos metros, sin pasar paredes pesadas. Donde no se midió, no hay dato.</p>
    <p><b>Calibrar</b> ajusta el modelo a lo medido y dice cuánto erraba antes y después, y cuánto erra en lugares que no se midieron.</p>
    <h3 style="font-size:14px">Fuentes</h3><ol class="fuentes">${usadas.map(k => D.F[k]).map(f => `<li>${f.url ? `<a href="${esc(f.url)}" target="_blank" rel="noopener">${esc(f.n)}</a>` : esc(f.n)}</li>`).join('')}</ol>
    <h3 style="font-size:14px">Access points</h3><ol class="fuentes">${Object.values(D.MODELOS).map(m => { const f = D.F[m.f] || {}; return `<li>${esc(m.marca + ' ' + m.n)}: ${f.url ? `<a href="${esc(f.url)}" target="_blank" rel="noopener">${esc(f.n)}</a>` : esc(f.n || '')}</li>`; }).join('')}</ol>`); }

// los requisitos: los que vienen (con su fuente) y los que arma cada uno para este proyecto
function dlgRequisitos(error) {
  const P = OW.reqsPropios(), num = (v, n) => v == null || v === '' ? '' : String(v);
  const campos = (r, k) => `<label><span>Nombre</span><input data-rq="n" value="${esc(r.n || '')}" maxlength="40" placeholder="Ej.: Cámaras de seguridad" required></label>
    <label><span>Señal mínima</span><span class="con"><input type="number" data-rq="senal" value="${num(r.senal)}" min="-90" max="-40" step="1" placeholder="−70" required><small>dBm</small></span></label>
    <label><span>Señal sobre ruido</span><span class="con"><input type="number" data-rq="snr" value="${num(r.snr)}" min="0" max="50" step="1" placeholder="20" required><small>dB</small></span></label>
    <label><span>Segundo AP</span><span class="con"><input type="number" data-rq="segunda" value="${num(r.segunda)}" min="-90" max="-40" step="1" placeholder="opcional"><small>dBm</small></span></label>`;
  dialogo('Lo que pide el cliente', `<p class="muted" style="margin:0 0 10px">Cada zona se compara con un requisito: la señal del access point más fuerte, la relación señal/ruido y, si hace falta que los equipos pasen de un AP a otro sin cortarse (voz, escáneres que se mueven), la señal del segundo AP más fuerte.</p>
    <div class="reqs">${D.ORDEN_REQ.map(k => { const r = D.REQUISITOS[k], f = D.F[r.f] || {}; return `<div class="req"><b>${esc(r.n)}</b><span>${esc(OW.reqTexto(r))}</span><small>${f.url ? `<a href="${esc(f.url)}" target="_blank" rel="noopener">${esc(f.n)}</a>` : esc(f.n || '')}</small></div>`; }).join('')}</div>
    <h3 class="dlg-sub">Los tuyos <small>se guardan en este proyecto y viajan en el archivo</small></h3>
    ${Object.entries(P).map(([k, r]) => `<form class="req-form" novalidate data-req="${esc(k)}">${campos(r, k)}<button type="button" class="ib" data-rqborrar="${esc(k)}" title="Borrar" aria-label="Borrar ${esc(r.n)}"><svg class="i"><use href="#i-borrar"/></svg></button></form>`).join('') || '<p class="muted" style="margin:0 0 8px">Todavía no armaste ninguno.</p>'}
    <form class="req-form nuevo" novalidate data-f="reqNuevo">${campos({}, '')}<button class="btn pri">Agregar</button></form>
    ${error ? `<p class="req-error" role="alert">${esc(error)}</p>` : ''}
    <p class="nota">Los valores son tuyos: en el informe salen como «requisito del proyecto», sin fuente externa.</p>`);
}
// lee un formulario de requisito; devuelve el requisito o un texto con lo que está mal
function leerReq(f) {
  const v = n => f.querySelector(`[data-rq="${n}"]`).value.trim(), nm = v('n'), s = parseFloat(v('senal').replace(',', '.').replace('−', '-')), r = parseFloat(v('snr').replace(',', '.')), sg = v('segunda') === '' ? null : parseFloat(v('segunda').replace(',', '.').replace('−', '-'));
  if (!nm) return 'Ponele un nombre.';
  if (!(s >= -90 && s <= -40)) return 'La señal mínima va entre −90 y −40 dBm.';
  if (!(r >= 0 && r <= 50)) return 'La señal sobre ruido va entre 0 y 50 dB.';
  if (sg != null && !(sg >= -90 && sg <= -40)) return 'La señal del segundo AP va entre −90 y −40 dBm (o dejala vacía).';
  return { n: nm, senal: Math.round(s), snr: Math.round(r), segunda: sg == null ? null : Math.round(sg), f: 'propio', propio: true };
}

/* ======================================================================
   Eventos
   ====================================================================== */
function acciones(a, el) {
  const pi = OW.pisoActual();
  switch (a) {
    case 'proyectos': dlgProyectos(); break;
    case 'nuevo': $('#dlg').open && $('#dlg').close(); nuevoProyecto(false); break;
    case 'ejemplo': $('#dlg').open && $('#dlg').close(); nuevoProyecto(true); break;
    case 'abrirArchivo': $('#archProy').click(); break;
    case 'exportar': exportar(); break;
    case 'png': bajarPNG(); break;
    case 'subirPlano': $('#archPlano').click(); break;
    case 'dibujar': setHerr('pared'); pintarVacio(); break;
    case 'fuentes': dlgFuentes(); break;
    case 'bajarApp': window.open(URL_BAJAR_APP, '_blank', 'noopener'); break;
    case 'atajos': dlgAtajos(); break;
    case 'idioma': dialogo(window.idiomas.nombre(), `<p class="muted" style="margin:0 0 12px">Ondi Wifi se muestra en este idioma en esta compu. Tus proyectos no se traducen; el informe en PDF sale en español.</p>${window.idiomas.selector()}`); break;
    case 'requisitos': dlgRequisitos(); break;
    case 'estimarPlaca': estimarPlaca(); break;
    case 'aplicarPlaca': if (E.placa && !E.placa.error) { const c = E.placa.corr; hacer('Corrección por placa', () => { aj().corr = c; }); sonar('listo'); OW.toast(`Lo medido corregido ${c > 0 ? '+' : ''}${fmt(c, 0)} dB por la placa. Se deshace con Ctrl+Z.`); } break;
    case 'ondiGuardar': OW.guardarEnOndi(); break;
    case 'ondiAbrir': OW.abrirDeOndi(); break;
    case 'informe': OW.dlgInforme ? OW.dlgInforme() : OW.toast('El informe todavía no está.'); break;
    case 'guiaNo': if (ls.get('ondi.wifi.guia') !== 'hecha') ls.set('ondi.wifi.guia', 'no'); E.guiaFin = null; pintarGuia(); OW.ajustarVista(); break;
    case 'guiaPlegar': ls.set('ondi.wifi.guiaPlegada', ls.get('ondi.wifi.guiaPlegada') === '1' ? '0' : '1'); pintarGuia(); break;
    case 'guia': ls.set('ondi.wifi.guia', ''); ls.set('ondi.wifi.guiaPlegada', '0'); if (E.p.ejemplo) { nuevoProyecto(false); } else pintarGuia(); break;
    case 'herrPared': setHerr('pared'); break;
    case 'rack': setHerr('rack'); OW.toast('Tocá en el plano dónde va el rack (o el switch) de donde salen los cables.'); break;
    case 'herrAP': setHerr('ap'); break;
    case 'herrCaminar': setHerr('caminar'); break;
    case 'sonido': { const on = !sonidoOn(); try { window.UTsonido.poner(on); } catch (e) {} OW.toast(on ? 'Sonidos prendidos.' : 'Sonidos apagados (también en las otras herramientas de Ondi en esta compu).'); break; }
    case 'escala': setHerr('escala'); break;
    case 'escalaNo': E.dib = null; setHerr('sel'); pintarCartel(); break;
    case 'sacarPlano': hacer('Sacar el plano', () => { const L = OW.limites(pi); pi.ancho = L.x1; pi.largo = L.y1; pi.plano = null; }); break;
    case 'ubicar': ubicarSolos(); break;
    case 'canales': for (const p of E.p.pisos) for (const x of p.aps) for (const r of Object.values(x.radios)) delete r.canalAuto; planCanales(true); break;
    case 'calibrar': calibrar(); break;
    case 'detectar': detectarParedes(); break;
    case 'propPoner': ponerPropuesta(); break;
    case 'propNo': E.propuesta = null; pintarPanel(); OW.redibujar(); break;
    case 'apPropio': dlgAPPropio(); break;
    case 'disenoNuevo': OW.nuevoDiseno(); break;
    case 'disenoBorrar': OW.borrarDiseno(); break;
    case 'borrar': OW.borrarSel(); break;
    case 'mismoMat': { const o = buscarSel(E.sel); if (o && E.sel.k === 'pared') OW.elegirParedes(pi.paredes.filter(w => w.m === o.m).map(w => w.id), true); break; }
    case 'trazo': E.trazo = el.dataset.t; ls.set('ondi.wifi.trazo', E.trazo); E.dib = null; pintarPanel(); pintarCartel(); OW.redibujar(); break;
    case 'duplicar': { const o = buscarSel(E.sel); if (o && E.sel.k === 'ap') hacer('Duplicar access point', () => { const c = JSON.parse(JSON.stringify(o)); c.id = OW.nid(); c.x += 1.5; c.y += 1.5; c.nombre = 'AP ' + (pi.aps.length + 1); for (const r of Object.values(c.radios)) delete r.canalAuto; pi.aps.push(c); E.sel = { k: 'ap', id: c.id }; planCanalesLuego(); }); break; }
    case 'pausa': OW.pausarCaminar(); break;
    case 'terminar': OW.terminarMedicion(); setHerr('sel'); break;
    case 'descartar': OW.terminarMedicion(true); OW.toast('Medición descartada.'); break;
    case 'buscarScanner': OW.chequearScanner(); break;
    case 'piso+': hacer('Piso', () => { const L = OW.limites(pi), n = OW.pisoNuevo(OW.t('Piso') + ' ' + E.p.pisos.length, L.x1, L.y1); E.p.pisos.push(n); E.pisoId = n.id; E.sel = null; }); pintarTodo(); OW.ajustarVista(); break;
    case 'pisoBorrar': if (E.p.pisos.length < 2) { OW.toast('Es el único piso.'); break; } hacer('Borrar piso', () => { E.p.pisos = E.p.pisos.filter(p => p.id !== pi.id); E.pisoId = E.p.pisos[0].id; E.sel = null; }); pintarTodo(); OW.ajustarVista(); break;
    case 'pisoArriba': case 'pisoAbajo': { const i = E.p.pisos.indexOf(pi), j = a === 'pisoArriba' ? i + 1 : i - 1; if (j < 0 || j >= E.p.pisos.length) break; hacer('Ordenar pisos', () => { [E.p.pisos[i], E.p.pisos[j]] = [E.p.pisos[j], E.p.pisos[i]]; }); pintarPisos(); break; }
  }
}
function controles(el) { // un campo del panel cambió
  const c = el.dataset.c, a = aj(), pi = OW.pisoActual(), o = buscarSel(E.sel), v = el.type === 'checkbox' ? el.checked : el.value, num = parseFloat(String(v).replace(',', '.'));
  const set = (nombre, f, rec = true) => hacer(nombre, f, rec);
  switch (c) {
    case 'nombre': set('Nombre del proyecto', () => { E.p.nombre = String(v).trim() || 'Proyecto sin nombre'; }, false); pintarBarra(); break;
    case 'req': set('Lo que pide', () => { a.req = v; }); break;
    case 'equipo': set('Equipo del cliente', () => { a.equipo = v; }); break;
    case 'amb': set('Ambiente', () => { a.amb = v; }); break;
    case 'anchoBanda': set('Ancho de canal', () => { a.anchos[el.dataset.b] = +v; }); planCanalesLuego(); break;
    case 'dfs': set('Canales DFS', () => { a.dfs = !!v; }); planCanalesLuego(); break;
    case 'usarCal': set('Usar la calibración', () => { a.usarCal = !!v; }); break;
    case 'red': set('Red medida', () => { a.red = v; }); break;
    case 'radioMed': if (num >= 1 && num <= 15) set('Interpolación', () => { a.radioMed = num; }); break;
    case 'corr': if (num >= -20 && num <= 20) set('Corrección del equipo', () => { a.corr = num; }); break;
    case 'pisoNombre': set('Nombre del piso', () => { pi.nombre = String(v).trim() || 'Piso'; }, false); pintarPisos(); break;
    case 'pisoAncho': if (num >= 2) { set('Tamaño del piso', () => { pi.ancho = num; }); OW.ajustarVista(); } break;
    case 'pisoLargo': if (num >= 2) { set('Tamaño del piso', () => { pi.largo = num; }); OW.ajustarVista(); } break;
    case 'pisoAlto': if (num >= 2) set('Altura del piso', () => { pi.alto = num; }); break;
    case 'modeloNuevo': E.modelo = v; ls.set('ondi.wifi.modelo', v); break;
    case 'matAb': E.matAb = Object.assign({}, E.matAb, { [el.dataset.tipo]: v }); break;
    case 'apNombre': if (o) set('Nombre del AP', () => { o.nombre = String(v).trim() || o.nombre; }, false); break;
    case 'apModelo': if (o) { set('Modelo del AP', () => { const n = OW.apNuevo(o.x, o.y, v); o.modelo = v; o.radios = n.radios; delete o.diag; }); E.modelo = v; planCanalesLuego(); } break;
    case 'apZ': if (o && num > 0) set('Altura del AP', () => { o.z = num; }); break;
    case 'apDiag': if (o) set('Antena', () => { o.diag = v; }); break;
    case 'radioOn': if (o) set('Radio', () => { (o.radios[el.dataset.b] = o.radios[el.dataset.b] || {}).on = !!v; }); planCanalesLuego(); break;
    case 'radioPot': if (o && num > 0) set('Potencia', () => { o.radios[el.dataset.b].pot = num; }); break;
    case 'radioCanal': if (o) set('Canal', () => { o.radios[el.dataset.b].canal = +v; }); planCanalesLuego(); break;
    case 'radioAncho': if (o) set('Ancho', () => { o.radios[el.dataset.b].ancho = +v; }); planCanalesLuego(); break;
    case 'abTipo': if (o) set('Tipo de abertura', () => { o.tipo = v; }); break;
    case 'abMat': if (o) set('Material', () => { o.m = v; }); break;
    case 'zonaNombre': if (o) set('Nombre de la zona', () => { o.nombre = String(v).trim() || o.nombre; }, false); break;
    case 'zonaReq': if (o) set('Lo que necesita la zona', () => { o.req = v; }); break;
    case 'zonaEquipos': if (o && (v === '' || num >= 0)) set('Equipos de la zona', () => { o.equipos = num > 0 ? Math.round(num) : 0; }); break;
    case 'zonaPerfil': if (o) set('Uso de la zona', () => { o.perfil = v; }); break;
    case 'zonaMbps': if (o && (v === '' || num > 0)) set('Mbps por equipo', () => { o.mbps = num > 0 ? num : 0; }); break;
    case 'reparto': if (num >= 0 && num <= 100) set('Equipos en la banda', () => { a.reparto = Object.assign({}, a.reparto || (OW.hay6() ? D.REPARTO6 : D.REPARTO), { [a.banda]: num }); }); break;
    case 'apRumbo': if (o && num === num) set('Hacia dónde apunta', () => { o.rumbo = ((Math.round(num) % 360) + 360) % 360; }); break;
    case 'apIncl': if (o && num >= 0) set('Inclinación', () => { o.incl = clamp(num, 0, 60); }); break;
    case 'propMat': if (E.propuesta) { E.propuesta.grupos[+el.dataset.g].m = v; OW.redibujar(); } break;
    case 'propPuertas': if (E.propuesta) { E.propuesta.conPuertas = !!v; OW.redibujar(); } break;
  }
  pintarPanelLuego();
}
function teclado(e) {
  const t = e.target, escribiendo = t.matches && t.matches('input,select,textarea') && t.type !== 'checkbox' && t.type !== 'range', mod = e.ctrlKey || e.metaKey;
  if (e.key === ' ' && !escribiendo) { if (!e.repeat) OW.espacio(true); e.preventDefault(); return; }
  if (mod && e.key.toLowerCase() === 'z' && !escribiendo) { e.preventDefault(); e.shiftKey ? OW.rehacer() : OW.deshacer(); return; }
  if (mod && e.key.toLowerCase() === 'y' && !escribiendo) { e.preventDefault(); OW.rehacer(); return; }
  if (mod && e.key.toLowerCase() === 's') { e.preventDefault(); if (OW.enOndi) OW.guardarEnOndi(); else exportar(); return; }
  if (mod && e.key.toLowerCase() === 'd' && !escribiendo) { e.preventDefault(); acciones('duplicar'); return; }
  if (escribiendo || mod || e.altKey) return;
  if ($('#dlg').open) return;
  const k = e.key;
  // dibujando paredes seguidas: un número y Enter pone la próxima esquina a ese largo, en la dirección del puntero
  const dp = E.dib && E.dib.tipo === 'pared' && !E.dib.rect && E.dib.pts.length ? E.dib : null;
  if (dp && (/^[0-9]$/.test(k) || ((k === ',' || k === '.') && !/[.]/.test(dp.largo || '')))) { dp.largo = ((dp.largo || '') + (k === ',' ? '.' : k)).slice(0, 7); pintarCartel(); OW.redibujar(); e.preventDefault(); return; }
  if (dp && dp.largo && k === 'Backspace') { dp.largo = dp.largo.slice(0, -1); pintarCartel(); OW.redibujar(); e.preventDefault(); return; }
  if (dp && dp.largo && k === 'Escape') { dp.largo = ''; pintarCartel(); OW.redibujar(); return; }
  if (dp && dp.largo && k === 'Enter') { const m = parseFloat(dp.largo); dp.largo = ''; if (m > .05) { const a = dp.pts[dp.pts.length - 1], c = dp.cursor || [a[0] + 1, a[1]]; let dx = c[0] - a[0], dy = c[1] - a[1], l = Math.hypot(dx, dy); if (l < 1e-6) { dx = 1; dy = 0; l = 1; }
      const b = [a[0] + dx / l * m, a[1] + dy / l * m]; OW.agregarPared(a, b); dp.pts.push(b); dp.cursor = b; } pintarCartel(); OW.redibujar(); return; }
  if (k === 'Escape') { if (!$('#menu').hidden) return; if (OW.C.activo && OW.C.tipo === 'caminar') { OW.terminarMedicion(); setHerr('sel'); return; } if (E.dib) { if (E.dib.tipo === 'zona' && E.dib.pts.length >= 3) OW.terminarDibujo(); else { E.dib = null; E.iman = null; pintarCartel(); OW.redibujar(); } return; } if (E.herr !== 'sel') { setHerr('sel'); return; } OW.elegir(null); return; }
  if (k === 'Enter') { if (E.dib) { if (E.dib.tipo === 'escala') return; OW.terminarDibujo(); } return; }
  if (k === 'Delete' || k === 'Backspace') { e.preventDefault(); OW.borrarSel(); return; }
  if (k.startsWith('Arrow') && E.sel && E.sel.k !== 'ruta') { e.preventDefault(); const d = e.shiftKey ? 1 : .1, dx = k === 'ArrowLeft' ? -d : k === 'ArrowRight' ? d : 0, dy = k === 'ArrowUp' ? -d : k === 'ArrowDown' ? d : 0;
    const foto = OW.foto(); OW.arrastrar(E.sel, [0, 0], [dx, dy]); OW.registrar(foto, 'Mover'); OW.cambio(true); return; }
  if (k === 'r' || k === 'R') { const rect = !(E.herr === 'pared' && E.trazo === 'rect'); setHerr('pared'); acciones('trazo', { dataset: { t: rect ? 'rect' : 'linea' } }); return; }
  const H = { v: 'sel', h: 'mano', w: 'pared', d: 'puerta', n: 'ventana', z: 'zona', a: 'ap', m: 'caminar', p: 'punto', s: 'escala' }[k.toLowerCase()];
  if (H) { setHerr(H); return; }
  if (k === '+' || k === '=') { OW.zoomEn(1.25); return; } if (k === '-' || k === '_') { OW.zoomEn(.8); return; } if (k === '0') { OW.ajustarVista(); OW.pintarEstado(); return; }
  if (k === '1' || k === '2' || k === '3') { cambiarBanda(['2.4', '5', '6'][+k - 1]); return; }
  if (k === '?') { dlgAtajos(); return; }
}
function cambiarBanda(b) { aj().banda = b; pintarBarra(); OW.recalcular(); cambio(false); pintarPanelLuego(); }
function iniciarEventos() {
  $('#proyBtn').onclick = e => abrirMenu(e.currentTarget, MENU_PROY());
  $('#menu').addEventListener('click', e => { const b = e.target.closest('[data-a]'); if (!b) return; $('#menu')._cerrar && $('#menu')._cerrar(); acciones(b.dataset.a, b); });
  $('#deshacer').onclick = () => OW.deshacer(); $('#rehacer').onclick = () => OW.rehacer();
  $('#fuente').onclick = e => { const b = e.target.closest('[data-fuente]'); if (!b) return; aj().fuente = b.dataset.fuente; if (b.dataset.fuente === 'dif' && aj().vista !== 'senal') aj().vista = 'senal'; pintarBarra(); cambio(false); componerLuego(); };
  $('#banda').onclick = e => { const b = e.target.closest('[data-banda]'); if (b) cambiarBanda(b.dataset.banda); };
  $('#vistaSel').onchange = e => { aj().vista = e.target.value; if (aj().fuente === 'dif' && e.target.value !== 'senal') aj().fuente = 'pred'; pintarBarra(); cambio(false); componerLuego(); };
  $('#scannerChip').onclick = () => { E.panelMedir = true; E.tab = 'detalles'; OW.chequearScanner(); pintarPanel(); if (window.innerWidth <= 760) $('#lado').classList.add('abierto'); };
  $('#herr').addEventListener('click', e => { const b = e.target.closest('[data-herr]'); if (b) { setHerr(b.dataset.herr); pintarVacio(); } });
  $('#detallesBtn').onclick = () => $('#lado').classList.toggle('abierto');
  $('#deshacerCel').onclick = () => OW.deshacer();
  $('#ladoCerrar').onclick = () => $('#lado').classList.remove('abierto');
  // el globo con el nombre de cada herramienta
  const globo = document.createElement('div'); globo.className = 'globo'; globo.hidden = true; document.body.appendChild(globo);
  $('#herr').addEventListener('pointerover', e => { const b = e.target.closest('[data-globo]'); if (!b || e.pointerType !== 'mouse') return; const [n, k] = b.dataset.globo.split('|'); globo.innerHTML = esc(n) + (k ? `<kbd>${esc(k)}</kbd>` : ''); globo.hidden = false; const r = b.getBoundingClientRect(); globo.style.left = (r.right + 8) + 'px'; globo.style.top = (r.top + r.height / 2 - globo.offsetHeight / 2) + 'px'; });
  $('#herr').addEventListener('pointerout', () => { globo.hidden = true; });
  $('.pestanas').addEventListener('click', e => { const b = e.target.closest('[data-tab]'); if (b) { E.tab = b.dataset.tab; E.panelMedir = false; pintarPanel(); } });
  const panel = $('#panel');
  panel.addEventListener('click', e => { const b = e.target.closest('[data-a],[data-mat],[data-matsel],[data-elegir],[data-ir],[data-diseno]'); if (!b) return;
    if (b.dataset.diseno) OW.cambiarDiseno(b.dataset.diseno);
    else if (b.dataset.a) acciones(b.dataset.a, b);
    else if (b.dataset.mat) { E.mat = b.dataset.mat; ls.set('ondi.wifi.mat', E.mat); pintarPanel(); }
    else if (b.dataset.matsel) { const o = buscarSel(E.sel); if (o) hacer(Array.isArray(o) ? `Material de ${o.length} paredes` : 'Material', () => { for (const w of [].concat(o)) w.m = b.dataset.matsel; }); E.mat = b.dataset.matsel; sonar('clic'); }
    else if (b.dataset.elegir) { const [k, id] = b.dataset.elegir.split(':'); OW.elegir({ k, id }); E.tab = 'detalles'; pintarPanel(); }
    else if (b.dataset.ir) { const [x, y] = b.dataset.ir.split(',').map(Number); if (x === x) { const v = OW.vista(), [px, py] = OW.aPantalla(x, y); const r = $('#cv').getBoundingClientRect(); v.ox += r.width / 2 - px; v.oy += r.height / 2 - py; E.capas.medidos = true; OW.redibujar(); } } });
  panel.addEventListener('change', e => { const el = e.target; if (el.dataset.c) controles(el); else if (el.dataset.capa) { E.capas[el.dataset.capa] = el.checked; ls.set('ondi.wifi.capas', JSON.stringify(E.capas)); OW.redibujar(); } });
  panel.addEventListener('input', e => { const el = e.target; if (el.dataset.opac) { E.capas[el.dataset.opac] = +el.value; ls.set('ondi.wifi.capas', JSON.stringify(E.capas)); OW.redibujar(); } });
  panel.addEventListener('submit', async e => { e.preventDefault(); if (e.target.dataset.f === 'codigo') { const c = $('#codigo').value; const st = await OW.puente().emparejar(c); OW.S.est = st; OW.S.codigoProbado = !!st.abierto && !st.emparejado; if (st.emparejado) OW.S.codigoMal = false; OW.pintarScanner(); if (st.emparejado) { sonar('listo'); OW.toast('Ondi Scanner conectado.'); OW.probarLectura(); } else { sonar('no'); OW.toast('Ese código no es: miralo en el botón «Ondi web» de Ondi Scanner.'); } } });
  $('#cartel').addEventListener('submit', e => { e.preventDefault(); aplicarEscala(parseFloat(String($('#escalaM').value).replace(',', '.'))); });
  $('#cartel').addEventListener('click', e => { const b = e.target.closest('[data-a]'); if (b) acciones(b.dataset.a, b); });
  $('#guia').addEventListener('click', e => { const b = e.target.closest('[data-a]'); if (b) acciones(b.dataset.a, b); });
  $('#vacio').addEventListener('click', e => { const b = e.target.closest('[data-a]'); if (b) acciones(b.dataset.a, b); });
  $('#pisos').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; if (b.dataset.a) return acciones(b.dataset.a, b); if (b.dataset.piso && b.dataset.piso !== E.pisoId) { E.pisoId = b.dataset.piso; E.sel = null; E.dib = null; pintarTodo(); OW.recalcular(); }
    else if (b.dataset.piso) abrirMenu(b, [['pisoArriba', 'subir', 'Subir este piso'], ['pisoAbajo', 'bajar', 'Bajar este piso'], '-', ['pisoBorrar', 'borrar', 'Borrar este piso']]); });
  $('#dlgCerrar').onclick = () => $('#dlg').close();
  // los requisitos propios: agregar, cambiar (al salir de cada campo) y borrar, con su paso de deshacer
  $('#dlg').addEventListener('submit', e => { const f = e.target; if (f.dataset.f === 'apPropio') { e.preventDefault(); const m = leerAPPropio(f);
      if (typeof m === 'string') { sonar('no'); dlgAPPropio(m); return; }
      const k = 'p' + OW.nid(); hacer('Modelo cargado', () => { aj().modelos = Object.assign({}, aj().modelos, { [k]: m }); D.ponerPropios(aj().modelos); }, false); E.modelo = k; ls.set('ondi.wifi.modelo', k);
      sonar('clic'); $('#dlg').close(); pintarPanel(); OW.toast(`${m.marca} ${m.n} cargado: los APs nuevos van con ese modelo.`); return; }
    if (f.dataset.f !== 'reqNuevo') return; e.preventDefault(); const r = leerReq(f);
    if (typeof r === 'string') { sonar('no'); dlgRequisitos(r); return; }
    hacer('Requisito nuevo', () => { const a = aj(); a.reqs = Object.assign({}, a.reqs, { ['p' + OW.nid()]: r }); }); sonar('clic'); dlgRequisitos(); pintarPanel(); });
  $('#dlg').addEventListener('change', e => { const f = e.target.closest('form[data-req]'); if (!f) return; const r = leerReq(f), k = f.dataset.req;
    if (typeof r === 'string') { sonar('no'); dlgRequisitos(r); return; }
    hacer('Cambiar requisito', () => { aj().reqs[k] = r; }); pintarPanel(); });
  $('#dlg').addEventListener('click', async e => { const b = e.target.closest('[data-a],[data-abrir],[data-borrarp],[data-rqborrar],[data-apborrar]'); if (!b) return;
    if (b.dataset.apborrar) { const k = b.dataset.apborrar, n = E.p.pisos.reduce((s, pi) => s + pi.aps.filter(a => a.modelo === k).length, 0);
      if (n) { sonar('no'); OW.toast(`Lo usan ${n} AP${n === 1 ? '' : 's'}: cambiales el modelo antes de borrarlo.`); return; }
      hacer('Borrar modelo', () => { const a = aj(); a.modelos = Object.assign({}, a.modelos); delete a.modelos[k]; D.ponerPropios(a.modelos); }, false); if (E.modelo === k) E.modelo = D.MODELO_INICIAL; sonar('clic'); dlgAPPropio(); pintarPanel(); return; }
    if (b.dataset.rqborrar) { const k = b.dataset.rqborrar; hacer('Borrar requisito', () => { const a = aj(); a.reqs = Object.assign({}, a.reqs); delete a.reqs[k]; if (a.req === k) a.req = 'datos';
      for (const pi of E.p.pisos) for (const z of pi.zonas) if (z.req === k) z.req = a.req; }); sonar('clic'); dlgRequisitos(); pintarPanel(); return; }
    if (b.dataset.a) { $('#dlg').close(); acciones(b.dataset.a, b); }
    else if (b.dataset.abrir) { $('#dlg').close(); abrirGuardado(b.dataset.abrir); }
    else if (b.dataset.borrarp) { if (b.dataset.seguro) { await OW.BD.borrar(b.dataset.borrarp); dlgProyectos(); } else { b.dataset.seguro = '1'; b.classList.add('btn', 'rojo'); b.textContent = '¿Borrar?'; } } });
  $('#zmas').onclick = () => OW.zoomEn(1.25); $('#zmenos').onclick = () => OW.zoomEn(.8); $('#zver').onclick = () => { OW.ajustarVista(); OW.pintarEstado(); };
  $('#archPlano').onchange = e => { const f = e.target.files[0]; e.target.value = ''; subirPlano(f); };
  $('#archProy').onchange = e => { const f = e.target.files[0]; e.target.value = ''; if (f) importarArchivo(f); };
  addEventListener('keydown', teclado); addEventListener('keyup', e => { if (e.key === ' ') OW.espacio(false); });
  // arrastrar un plano o un proyecto
  const caja = $('#lienzo'); let n = 0;
  caja.addEventListener('dragenter', e => { if (e.dataTransfer && [...e.dataTransfer.types].includes('Files')) { n++; $('#soltar').hidden = false; e.preventDefault(); } });
  caja.addEventListener('dragover', e => { if (e.dataTransfer && [...e.dataTransfer.types].includes('Files')) e.preventDefault(); });
  caja.addEventListener('dragleave', () => { if (--n <= 0) { n = 0; $('#soltar').hidden = true; } });
  caja.addEventListener('drop', e => { e.preventDefault(); n = 0; $('#soltar').hidden = true; const f = e.dataTransfer.files[0]; if (f) subirPlano(f); });
  // el tema: el interruptor guarda y avisa; el modo noche de la compu también cambia
  document.addEventListener('ut-tema', () => setTimeout(OW.leerColores, 30));
  matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => setTimeout(OW.leerColores, 30));
  // Ondi web (cuando la herramienta va adentro): el tema, guardar y abrir (ondi.js)
  if (OW.ondiIniciar) OW.ondiIniciar();
}

/* ---------- avisos ---------- */
// en el celular el aviso va arriba de la leyenda (si no, la tapa); se vuelve a ubicar si la leyenda cambia de alto
function ubicarToast() { const el = $('.toast'); if (!el || el.hidden) return;
  const ley = $('#leyenda'), r = innerWidth <= 760 && ley && !ley.hidden && ley.offsetParent ? ley.getBoundingClientRect() : null; el.style.bottom = r && r.height ? Math.round(innerHeight - r.top + 8) + 'px' : ''; }
let tToast = 0; OW.toast = function (t) { let el = $('.toast'); if (!el) { el = document.createElement('div'); el.className = 'toast'; el.setAttribute('role', 'status'); document.body.appendChild(el); } el.textContent = t; el.hidden = false; clearTimeout(tToast); ubicarToast(); tToast = setTimeout(() => { el.hidden = true; }, Math.max(3200, t.length * 55)); };

/* ======================================================================
   Arranque
   ====================================================================== */
async function arrancar() {
  // el interruptor de día y noche va solo afuera de Ondi web (adentro manda el tema de Ondi)
  if (!EMBEBIDO) $('.temas').innerHTML = '<ut-tema clave="ondi.herr.tema" chico></ut-tema>'; // sin «Auto»: la misma clave que Ondi Cámaras
  $('#bajarApp').hidden = EMBEBIDO || EN_PROGRAMA; // en Ondi web va en el menú del proyecto
  E.mat = ls.get('ondi.wifi.mat') || 'ladrillo'; E.trazo = ls.get('ondi.wifi.trazo') === 'rect' ? 'rect' : 'linea'; E.modelo = D.MODELOS[ls.get('ondi.wifi.modelo')] ? ls.get('ondi.wifi.modelo') : D.MODELO_INICIAL;
  iniciarMotor(); OW.lienzoIniciar(); iniciarEventos();
  await OW.BD.probar();
  // en otro idioma, los nombres del proyecto nuevo y del ejemplo salen traducidos: se espera el diccionario (hasta 1,5 s)
  if (window.idiomas && window.idiomas.actual() !== 'es') for (let i = 0; i < 30 && OW.t('Planta baja') === 'Planta baja'; i++) await new Promise(r => setTimeout(r, 50));
  const q = new URLSearchParams(location.search); let abierto = false;
  if (q.get('ejemplo') != null) { await nuevoProyecto(true); abierto = true; }
  if (!abierto && OW.BD.ok) { const id = ls.get('ondi.wifi.ultimo'); if (id) { try { const r = await OW.BD.leer(id); if (r) { await abrirProyecto(r.datos); abierto = true; } } catch (e) {} } }
  if (!abierto) { await abrirProyecto(OW.proyectoNuevo(), {}, {}, false); E.guardado = true; }
  pintarGuardado();
  // Ondi Scanner: se busca al abrir y cada tanto; con las herramientas de medir, además se lee el wifi para mostrar cómo está
  let vuelta = 0; OW.chequearScanner(); setInterval(async () => { if (OW.C.activo) return; const midiendo = E.herr === 'caminar' || E.herr === 'punto' || E.panelMedir; vuelta++;
    if (midiendo || (!OW.scannerListo() && vuelta % 5 === 0)) await OW.chequearScanner(); if (midiendo) OW.probarLectura(); }, 3000);
}
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', arrancar); else arrancar();
})();
