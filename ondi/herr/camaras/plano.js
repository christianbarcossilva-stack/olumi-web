/* Ondi Cámaras · el plano: dibujo, herramientas y arrastres. Todo en metros; la vista pasa de metros a píxeles de pantalla.
   Convenciones de los editores conocidos: rueda = zoom, espacio o botón del medio = mover la vista, dos dedos = zoom y
   mover, Mayús = suma a la selección y endereza ángulos, Alt = sin imán. */
import { DORI, RAD, ppmEn, pose as poseDe } from './optica.js?v=7';
import { cobertura, bordes, esquinas, dentro, resumenArea, nivelEn as nivelCob } from './cobertura.js?v=7';
import { camaraNueva, lenteDe, datosCam, nid, TIPOS_OBST, PERSONAS, VEHICULOS, patente, grados, NIVELES_ZONA } from './estado.js?v=7';
import { cumplimiento } from './zonas.js?v=7';
import { PUNTAS_CABLE, RESERVA_CABLE, MAX_TRAMO } from './grabacion.js?v=7';

const TAU = Math.PI * 2;
const tr = s => window.idiomas ? window.idiomas.traducir(s) : s;   // los textos del plano también van en el idioma elegido
const COLN = DORI.map(d => d.c);

export function crearPlano(canvas, api) {
  let cx2 = canvas.getContext('2d'), exportando = false;   // exportando: se dibuja para una imagen (el informe), sin selección ni ayudas
  let W = 0, H = 0, dpr = 1, V = { s: 20, tx: 40, ty: 40 }, K = {}, herr = 'sel', drag = null, hoverV = null, borrador = null, medida = null, espacio = false, pedido = false;
  let firmaB = '', B = [], ultimoCursor = null, toques = new Map(), pinza = null, img = null, imgSrc = '', patron = null;
  const COB = new Map(), TIEMPOS = [];   // id de cámara → { clave, cob, cam, caminos } · lo que tardó cada cobertura (para medir)
  const off = document.createElement('canvas'), oc = off.getContext('2d');
  const P = () => api.P();
  let expOp = {};   // lo que pide la imagen que se exporta: { sinFondo, nombres }
  let fantasma = null;   // la cámara que se sugiere para una zona: se ve punteada, con su cobertura, hasta que se acepta
  const capa = k => exportando ? (k === 'nombres' ? expOp.nombres !== false : k === 'ciegos' ? false : true) : api.capa(k);

  /* ---------- vista ---------- */
  const X = x => x * V.s + V.tx, Y = y => y * V.s + V.ty, aM = (sx, sy) => [(sx - V.tx) / V.s, (sy - V.ty) / V.s];
  let tocada = false, porAjustar = false;   // tocada: la persona movió o acercó la vista · porAjustar: se pidió encuadrar con el lienzo sin tamaño
  function medir(sinAjustar) { const r = canvas.getBoundingClientRect(), W0 = W, H0 = H; dpr = Math.min(2.5, window.devicePixelRatio || 1); W = r.width; H = r.height;
    const w = Math.max(1, Math.round(W * dpr)), h = Math.max(1, Math.round(H * dpr)); if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; off.width = w; off.height = h; }
    // mientras la persona no movió ni acercó la vista, cada vez que el lienzo cambia de tamaño (también de 0 a algo: adentro de
    // Ondi web antes de mostrarse, o si el primer encuadre llegó antes que la primera medida) el plano se vuelve a encuadrar
    if (!sinAjustar && (W !== W0 || H !== H0) && (porAjustar || !tocada)) ajustar(false);
    pedir(); }
  // encuadra el plano entero en lo que se ve del lienzo (en el celular, entre la barra de arriba y la hoja con las herramientas)
  function ajustar(anim) {
    if (!P()) return; tocada = false; medir(true);   // la medida de ahora, no la del último aviso de tamaño
    if (W < 40 || H < 40) { porAjustar = true; return; }   // el lienzo todavía no tiene tamaño: se encuadra cuando lo tenga
    porAjustar = false;
    const p = P().plano, ins = api.libre ? api.libre() : { arriba: 0, abajo: 0 }, chico = Math.min(W, H) < 560, mx = chico ? 12 : 56, my = chico ? 14 : 56;
    const Wv = Math.max(80, W - (ins.der || 0)), Hv = Math.max(80, H - ins.arriba - ins.abajo), s = Math.max(0.3, Math.min((Wv - 2 * mx) / p.ancho, (Hv - 2 * my) / p.alto));
    const nv = { s, tx: (Wv - p.ancho * s) / 2, ty: ins.arriba + (Hv - p.alto * s) / 2 };
    if (anim) animar(nv); else { cancelAnimationFrame(animT); V = nv; pedir(); api.vista && api.vista(V); }
  }
  // la persona movió o acercó la vista: desde ahora se respeta (hasta que pida «ver todo» o abra otro proyecto)
  function vistaMovida() { tocada = true; porAjustar = false; cancelAnimationFrame(animT); }
  let animT = 0;
  function animar(nv) { const v0 = { ...V }, t0 = performance.now(), d = 260; cancelAnimationFrame(animT);
    const paso = t => { const k = Math.min(1, (t - t0) / d), e = 1 - Math.pow(1 - k, 3); V = { s: v0.s + (nv.s - v0.s) * e, tx: v0.tx + (nv.tx - v0.tx) * e, ty: v0.ty + (nv.ty - v0.ty) * e }; pedir(); api.vista && api.vista(V); if (k < 1) animT = requestAnimationFrame(paso); };
    animT = requestAnimationFrame(paso); }
  function zoomEn(f, sx = W / 2, sy = H / 2) { vistaMovida(); const s = Math.max(0.3, Math.min(600, V.s * f)), k = s / V.s; V = { s, tx: sx - (sx - V.tx) * k, ty: sy - (sy - V.ty) * k }; pedir(); api.vista && api.vista(V); }
  function pedir() { if (pedido) return; pedido = true; requestAnimationFrame(() => { pedido = false; dibujar(); }); }

  /* ---------- colores del tema ---------- */
  function tema() { const cs = getComputedStyle(document.documentElement), g = n => cs.getPropertyValue(n).trim();
    const osc = g('--papel').toLowerCase() !== '#ffffff';
    K = { osc, lienzo: g('--lienzo'), papel: g('--papel'), grilla: g('--grilla'), grilla2: g('--grilla2'), ink: g('--ink'), ink2: g('--ink2'), muted: g('--muted'), acento: g('--accent'), linea: g('--line2'),
      pared: osc ? '#C9D0D5' : '#2C3238', paredBaja: osc ? '#7D878F' : '#8D979F', obst: osc ? 'rgba(141,151,159,.22)' : 'rgba(59,65,72,.10)', obstB: osc ? 'rgba(201,208,213,.55)' : 'rgba(44,50,56,.55)',
      persona: osc ? '#EEF1F3' : '#1B2026', auto: osc ? '#9AA4AC' : '#4E565C', cob: osc ? 0.44 : 0.42, ciego: osc ? 'rgba(255,255,255,.22)' : 'rgba(14,17,20,.22)', fuente: getComputedStyle(document.body).fontFamily };
    patron = null; pedir(); }

  /* ---------- coberturas ---------- */
  function bordesAhora() { const p = P(), f = JSON.stringify([p.paredes.map(w => [w.a, w.b, w.alto]), p.obstaculos.map(o => [o.x, o.y, o.w, o.l, o.rot, o.alto])]);
    if (f !== firmaB) { firmaB = f; B = bordes(p.paredes, p.obstaculos); } return B; }
  // solo cuentan las paredes que la cámara alcanza: mover una pared lejos no rehace las coberturas de todas
  const dPS = (x, y, b) => { const ex = b.bx - b.ax, ey = b.by - b.ay, l2 = ex * ex + ey * ey || 1e-9, t = Math.max(0, Math.min(1, ((x - b.ax) * ex + (y - b.ay) * ey) / l2)); return Math.hypot(b.ax + ex * t - x, b.ay + ey * t - y); };
  // h: la altura a la que se mira (la del plano o la de una zona); las de otra altura se guardan aparte, sin caminos para dibujar
  function cobDe(c, rapido, presupuesto, h) {
    const p = P(), noche = p.momento === 'noche', d = datosCam(c), L = lenteDe(c), Bo = bordesAhora(), alcance = Math.min(L.fc / 25 * 2.4, 900) + 1, hh = h == null ? p.analisis : h, otra = hh !== p.analisis, id = otra ? c.id + '@' + hh : c.id;
    const Bc = Bo.filter(b => dPS(c.x, c.y, b) < alcance), fB = Bc.map(b => [b.ax, b.ay, b.bx, b.by, b.alto].map(v => Math.round(v * 1000)).join(',')).join(';');
    const clave = JSON.stringify([c.x, c.y, c.alto, c.rumbo, c.incl, c.modelo, c.f, c.gen, hh, noche, fB]);
    const v = COB.get(id); if (v && v.clave === clave && (!v.rapido || rapido)) return v;
    if (presupuesto && v && performance.now() > presupuesto) { pedir(); return v; }   // se termina en el cuadro siguiente: la pantalla no se traba
    const t0 = performance.now(), cob = cobertura(c, L, hh, noche ? d.ir : Infinity, Bc, rapido ? { n: 180, muestras: 32, rapido: true } : { n: 720 }), ms = performance.now() - t0;
    TIEMPOS.push({ ms, rapido: !!rapido }); if (TIEMPOS.length > 200) TIEMPOS.shift();
    const nv = { clave, cob, rapido: !!rapido, caminos: otra ? null : caminos(cob) }; COB.set(id, nv); return nv;
  }
  // cuánto cumple cada zona con el nivel pedido (con la cobertura a la altura de la zona)
  const ZON = new Map();
  function zonas() { const p = P(); ZON.clear(); const obst = p.obstaculos.filter(o => o.tipo !== 'techo');
    for (const z of p.zonas || []) ZON.set(z.id, cumplimiento(z, p.camaras.map(c => ({ cam: c, cob: cobDe(c, false, 0, z.alto).cob })), obst));
    return ZON; }
  function caminos(cob) {
    const R = cob.rayos, n = R.length, cx = cob.cam.x, cy = cob.cam.y, Pn = [new Path2D(), new Path2D(), new Path2D(), new Path2D()], ciego = new Path2D();
    const q = (pa, a0, r0a, r1a, a1, r0b, r1b) => { const c0 = Math.cos(a0), s0 = Math.sin(a0), c1 = Math.cos(a1), s1 = Math.sin(a1);
      pa.moveTo(cx + r0a * c0, cy + r0a * s0); pa.lineTo(cx + r1a * c0, cy + r1a * s0); pa.lineTo(cx + r1b * c1, cy + r1b * s1); pa.lineTo(cx + r0b * c1, cy + r0b * s1); pa.closePath(); };
    for (let i = 0; i < n; i++) {
      const A = R[i], Bq = R[(i + 1) % n], a0 = A.a, a1 = i === n - 1 ? Bq.a + TAU : Bq.a; if (a1 - a0 > 0.1) continue;
      const igual = A.segs.length === Bq.segs.length && A.segs.every((s, j) => s[2] === Bq.segs[j][2] && Math.abs(s[0] - Bq.segs[j][0]) < 0.6 * Math.max(1, s[0] * 0.15) + 1);
      if (igual) for (let j = 0; j < A.segs.length; j++) q(Pn[A.segs[j][2]], a0, A.segs[j][0], A.segs[j][1], a1, Bq.segs[j][0], Bq.segs[j][1]);
      else { const am = (a0 + a1) / 2; for (const s of A.segs) q(Pn[s[2]], a0, s[0], s[1], am, s[0], s[1]); for (const s of Bq.segs) q(Pn[s[2]], am, s[0], s[1], a1, s[0], s[1]); }
      const c0 = cob.ciego[i], c1 = cob.ciego[(i + 1) % n]; if (c0 > 0 && c1 > 0) q(ciego, a0, 0, c0, a1, 0, c1);
    }
    // el borde de lo que abarca la imagen (sin paredes), para marcar la cámara elegida
    const borde = new Path2D(), tiene = R.map(r => r.base && r.base.length > 0); let ini = tiene.findIndex(t => !t);
    if (ini < 0) ini = 0;
    for (let k = 0; k < n; k++) { const i = (ini + k) % n; if (!tiene[i] || (k > 0 && tiene[(i - 1 + n) % n])) continue;
      const run = []; for (let j = i; run.length < n && tiene[j % n]; j++) run.push(j % n);
      const ext = run.map(j => { const r = R[j], e = r.base[r.base.length - 1][1]; return [cx + e * Math.cos(r.a), cy + e * Math.sin(r.a)]; });
      const int = run.map(j => { const r = R[j], e = r.base[0][0]; return [cx + e * Math.cos(r.a), cy + e * Math.sin(r.a)]; }).reverse();
      const pts = run.length === n ? ext : ext.concat(int); pts.forEach((p, m) => m ? borde.lineTo(p[0], p[1]) : borde.moveTo(p[0], p[1])); borde.closePath(); }
    return { niveles: Pn, ciego, borde };
  }
  function invalidar(id) { if (id === '*' || !id) COB.clear(); else { COB.delete(id); for (const k of [...COB.keys()]) if (k.startsWith(id + '@')) COB.delete(k); } pedir(); programarResumen(); }
  let tRes = 0;
  function programarResumen() { clearTimeout(tRes); tRes = setTimeout(() => { const p = P(); if (!p) return; const cobs = p.camaras.map(c => cobDe(c, false).cob);
      const r = resumenArea(cobs, { x0: 0, y0: 0, x1: p.plano.ancho, y1: p.plano.alto }, p.obstaculos.filter(o => o.tipo !== 'techo'), 16000); zonas(); api.resumen && api.resumen(r); pedir(); }, 260); }

  /* ---------- dibujo ---------- */
  function dibujar() {
    const p = P(), c = cx2; if (!p) return; c.setTransform(dpr, 0, 0, dpr, 0, 0); c.clearRect(0, 0, W, H);
    c.fillStyle = K.lienzo; c.fillRect(0, 0, W, H);
    const pl = p.plano, x0 = X(0), y0 = Y(0), pw = pl.ancho * V.s, ph = pl.alto * V.s;
    c.save(); c.shadowColor = K.osc ? 'rgba(0,0,0,.55)' : 'rgba(14,17,20,.16)'; c.shadowBlur = 24; c.shadowOffsetY = 6; c.fillStyle = K.papel; c.fillRect(x0, y0, pw, ph); c.restore();
    // la imagen del plano
    const f = pl.fondo, src = f && api.imagen ? api.imagen() : null;
    if (f && src) { if (imgSrc !== src) { imgSrc = src; img = new Image(); img.onload = pedir; img.src = src; }
      if (img && img.complete && img.naturalWidth && !(exportando && expOp.sinFondo)) { c.save(); c.beginPath(); c.rect(x0, y0, pw, ph); c.clip(); c.globalAlpha = f.opac ?? 0.85; if (f.gris) c.filter = 'grayscale(1)';
        if (f.negativo) c.filter = (f.gris ? 'grayscale(1) ' : '') + 'invert(1) hue-rotate(180deg) brightness(.9)';
        c.drawImage(img, X(f.x || 0), Y(f.y || 0), f.w / f.ppm * V.s, f.h / f.ppm * V.s); c.restore(); } }
    else { imgSrc = ''; img = null; }
    if (pl.grilla !== false) grilla(c, pl);
    c.save(); c.strokeStyle = K.linea; c.lineWidth = 1; c.strokeRect(Math.round(x0) + 0.5, Math.round(y0) + 0.5, Math.round(pw), Math.round(ph)); c.restore();
    // coberturas: la mejor de todas en cada punto (sin sumar transparencias), y la elegida más marcada
    const sel = exportando ? new Set() : api.sel(), camSel = p.camaras.find(q => sel.has(q.id)), arrastrando = drag && drag.mueve; rotulos.length = 0;
    const hover = exportando ? null : hoverV;
    if (capa('cobertura') && p.camaras.length) {
      oc.setTransform(1, 0, 0, 1, 0, 0); oc.clearRect(0, 0, off.width, off.height); oc.setTransform(dpr * V.s, 0, 0, dpr * V.s, dpr * V.tx, dpr * V.ty);
      const tope = exportando ? 0 : performance.now() + 40, cs = p.camaras.map(q => cobDe(q, !exportando && !!arrastrando, tope));
      for (let lv = 3; lv >= 0; lv--) { oc.fillStyle = COLN[lv]; for (const v of cs) oc.fill(v.caminos.niveles[lv]); }
      // todo lo de la cobertura queda adentro de la hoja del plano (el área cubierta se cuenta sobre la hoja)
      c.save(); c.beginPath(); c.rect(x0, y0, pw, ph); c.clip(); c.globalAlpha = K.cob; c.setTransform(1, 0, 0, 1, 0, 0); c.drawImage(off, 0, 0); c.restore();
      c.save(); c.beginPath(); c.rect(x0, y0, pw, ph); c.clip(); c.setTransform(dpr * V.s, 0, 0, dpr * V.s, dpr * V.tx, dpr * V.ty);
      if (!patron) patron = rayado(); const pt = c.createPattern(patron, 'repeat'); pt.setTransform(new DOMMatrix().scale(1 / V.s));
      for (const q of p.camaras) { if (!capa('ciegos') && q !== camSel) continue; const v = COB.get(q.id); if (!v) continue; c.fillStyle = pt; c.fill(v.caminos.ciego); }
      if (camSel) { const v = COB.get(camSel.id); if (v) { c.lineWidth = 1.5 / V.s; c.setLineDash([6 / V.s, 4 / V.s]); c.strokeStyle = camSel.color; c.stroke(v.caminos.borde); c.setLineDash([]); } }
      c.restore();
    }
    // zonas pedidas, obstáculos, paredes, vehículos y personas
    if (capa('zonas') !== false || exportando) for (const z of p.zonas || []) zona(c, z, sel.has(z.id), hover && hover.id === z.id);
    for (const o of p.obstaculos) if (o.tipo === 'techo') obstaculo(c, o, sel.has(o.id), hover && hover.id === o.id);
    for (const o of p.obstaculos) if (o.tipo !== 'techo') obstaculo(c, o, sel.has(o.id), hover && hover.id === o.id);
    for (const w of p.paredes) pared(c, w, sel.has(w.id), hover && hover.id === w.id);
    for (const v of p.vehiculos) vehiculo(c, v, sel.has(v.id), hover && hover.id === v.id);
    for (const h of p.personas) persona(c, h, sel.has(h.id), hover && hover.id === h.id);
    if (p.rack) rack(c, p.rack, sel.has('rack'), hover && hover.id === 'rack', camSel);
    for (const q of p.camaras) camara(c, q, sel.has(q.id), hover && hover.id === q.id);
    if (fantasma && !exportando) { const v = cobDe(fantasma, false, 0); c.save(); c.beginPath(); c.rect(x0, y0, pw, ph); c.clip(); c.setTransform(dpr * V.s, 0, 0, dpr * V.s, dpr * V.tx, dpr * V.ty);
      c.globalAlpha = .5; for (let lv = 3; lv >= 0; lv--) { c.fillStyle = COLN[lv]; c.fill(v.caminos.niveles[lv]); } c.globalAlpha = 1; c.lineWidth = 2 / V.s; c.setLineDash([7 / V.s, 5 / V.s]); c.strokeStyle = K.acento; c.stroke(v.caminos.borde); c.restore();
      c.save(); c.globalAlpha = .85; camara(c, fantasma, false, false, true); c.restore(); }
    for (const id of sel) { const o = buscar(id); if (o) manijas(c, o); }
    ubicarRotulos(c);
    if (exportando) return;
    // lo que se está dibujando
    if (borrador) { c.save(); c.strokeStyle = K.acento; c.lineWidth = Math.max(2, 0.2 * V.s); c.lineCap = 'round'; c.beginPath(); borrador.pts.forEach((q, i) => i ? c.lineTo(X(q[0]), Y(q[1])) : c.moveTo(X(q[0]), Y(q[1])));
      if (borrador.cur) c.lineTo(X(borrador.cur[0]), Y(borrador.cur[1])); c.globalAlpha = .9; c.setLineDash([8, 6]); c.stroke(); c.setLineDash([]);
      for (const q of borrador.pts) punto(c, X(q[0]), Y(q[1]), 4);
      if (borrador.cur && borrador.pts.length) { const a = borrador.pts[borrador.pts.length - 1]; etiqueta(c, (X(a[0]) + X(borrador.cur[0])) / 2, (Y(a[1]) + Y(borrador.cur[1])) / 2 - 14, m2(Math.hypot(borrador.cur[0] - a[0], borrador.cur[1] - a[1])) + ' m', true); }
      c.restore(); }
    if (drag && drag.tipo === 'rect') { const [a, b] = [drag.a, drag.b]; c.save(); const col = drag.zona ? '#0F9D58' : K.acento; c.fillStyle = col + '22'; c.strokeStyle = col; c.lineWidth = 1.5; c.setLineDash([5, 4]);
      c.fillRect(X(Math.min(a[0], b[0])), Y(Math.min(a[1], b[1])), Math.abs(b[0] - a[0]) * V.s, Math.abs(b[1] - a[1]) * V.s); c.strokeRect(X(Math.min(a[0], b[0])), Y(Math.min(a[1], b[1])), Math.abs(b[0] - a[0]) * V.s, Math.abs(b[1] - a[1]) * V.s); c.restore(); }
    if (drag && drag.tipo === 'marco') { const [a, b] = [drag.a0, drag.b0]; c.save(); c.fillStyle = K.acento + '14'; c.strokeStyle = K.acento; c.lineWidth = 1; c.fillRect(Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.abs(b[0] - a[0]), Math.abs(b[1] - a[1])); c.strokeRect(Math.min(a[0], b[0]) + .5, Math.min(a[1], b[1]) + .5, Math.abs(b[0] - a[0]), Math.abs(b[1] - a[1])); c.restore(); }
    if (medida) cota(c, medida.a, medida.b, medida.escala);
  }
  // rótulos sin pisarse: primero lo elegido, después cámaras, vehículos y personas; si no entra, el nombre corto o nada
  const rotulos = [];
  function ubicarRotulos(c) {
    c.save(); c.font = `600 11.5px ${K.fuente}`; const usados = [], choca = r => usados.some(u => r.x < u.x + u.w + 3 && r.x + r.w + 3 > u.x && r.y < u.y + u.h + 2 && r.y + r.h + 2 > u.y) || r.x < 4 || r.y < 4 || r.x + r.w > W - 4 || r.y + r.h > H - 4;
    for (const q of P().camaras) usados.push({ x: X(q.x) - 12, y: Y(q.y) - 12, w: 24, h: 24 });   // los íconos de las cámaras no se tapan
    rotulos.sort((a, b) => a.prio - b.prio);
    for (const q of rotulos) { let puesto = false;
      for (const txt of q.corto && q.corto !== q.txt ? [q.txt, q.corto] : [q.txt]) { const w = c.measureText(txt).width + 12, h = 18, cand = q.arriba ? [[0, -q.d], [0, q.d], [w / 2 + q.d * .8, 0], [-w / 2 - q.d * .8, 0]] : [[0, q.d], [0, -q.d], [w / 2 + q.d * .8, 0], [-w / 2 - q.d * .8, 0]];
        for (const [dx, dy] of cand) { const r = { x: q.x + dx - w / 2, y: q.y + dy - h / 2, w, h }; if (!choca(r) || (q.prio === 0 && txt === q.txt && dx === cand[0][0] && dy === cand[0][1] && false)) { usados.push(r); etiqueta(c, r.x + w / 2, r.y + h / 2, txt, q.fuerte, q.color); puesto = true; break; } }
        if (puesto) break; }
      if (!puesto && q.prio === 0) { const w = c.measureText(q.txt).width + 12, r = { x: Math.max(4, Math.min(W - w - 4, q.x - w / 2)), y: Math.max(4, Math.min(H - 22, q.y - (q.arriba ? q.d : -q.d) - 9)), w, h: 18 }; usados.push(r); etiqueta(c, r.x + w / 2, r.y + 9, q.txt, q.fuerte, q.color); } }
    c.restore(); }
  function grilla(c, pl) {
    const pasos = [0.5, 1, 2, 5, 10, 20, 50, 100], fino = pasos.find(q => q * V.s >= 9) || 100, grueso = pasos.find(q => q >= fino * 5 && q * V.s >= 50) || fino * 5;
    c.save(); c.beginPath(); c.rect(X(0), Y(0), pl.ancho * V.s, pl.alto * V.s); c.clip(); c.lineWidth = 1;
    for (const [paso, col] of [[fino, K.grilla], [grueso, K.grilla2]]) { c.strokeStyle = col; c.beginPath();
      for (let x = 0; x <= pl.ancho + 1e-6; x += paso) { const sx = Math.round(X(x)) + 0.5; c.moveTo(sx, Y(0)); c.lineTo(sx, Y(pl.alto)); }
      for (let y = 0; y <= pl.alto + 1e-6; y += paso) { const sy = Math.round(Y(y)) + 0.5; c.moveTo(X(0), sy); c.lineTo(X(pl.ancho), sy); } c.stroke(); }
    c.restore(); }
  function rayado() { const t = document.createElement('canvas'); t.width = t.height = 8; const g = t.getContext('2d'); g.strokeStyle = K.ciego; g.lineWidth = 1.4; g.beginPath(); g.moveTo(-2, 10); g.lineTo(10, -2); g.moveTo(-2, 2); g.lineTo(2, -2); g.moveTo(6, 10); g.lineTo(10, 6); g.stroke(); return t; }
  function punto(c, x, y, r, relleno) { c.beginPath(); c.arc(x, y, r, 0, TAU); c.fillStyle = relleno || K.papel; c.fill(); c.lineWidth = 1.5; c.strokeStyle = K.acento; c.stroke(); }
  function etiqueta(c, x, y, txt, fuerte, color) { c.save(); c.font = `600 11.5px ${K.fuente}`; const w = c.measureText(txt).width + 12;
    c.fillStyle = fuerte ? (color || K.acento) : (K.osc ? 'rgba(20,24,28,.92)' : 'rgba(255,255,255,.94)'); c.strokeStyle = fuerte ? 'transparent' : K.linea;
    c.beginPath(); c.roundRect(x - w / 2, y - 9, w, 18, 5); c.fill(); if (!fuerte) { c.lineWidth = 1; c.stroke(); }
    c.fillStyle = fuerte ? '#fff' : K.ink; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(txt, x, y + 0.5); c.restore(); }
  const m2 = v => (Math.round(v * 100) / 100).toLocaleString('es-UY', { maximumFractionDigits: v < 10 ? 2 : 1 });
  function obstaculo(c, o, sel, hov) {
    const P4 = esquinas(o).map(q => [X(q[0]), Y(q[1])]); c.save();
    if (o.tipo === 'techo') { c.beginPath(); P4.forEach((q, i) => i ? c.lineTo(q[0], q[1]) : c.moveTo(q[0], q[1])); c.closePath(); c.fillStyle = sel || hov ? K.acento + '12' : (K.osc ? 'rgba(255,255,255,.025)' : 'rgba(14,17,20,.025)'); c.fill();
      if (sel || hov) { c.setLineDash([10, 6]); c.lineWidth = sel ? 2 : 1.3; c.strokeStyle = sel ? K.acento : K.ink2; c.stroke(); c.setLineDash([]); const cx = P4.reduce((a, q) => a + q[0], 0) / 4, cy = P4.reduce((a, q) => a + q[1], 0) / 4; rotulos.push({ x: cx, y: cy, d: 0, txt: tr(`${o.nombre || 'Techo'} · ${m2(o.alto)} m`), prio: 0 }); }
      c.restore(); return; } c.beginPath(); P4.forEach((q, i) => i ? c.lineTo(q[0], q[1]) : c.moveTo(q[0], q[1])); c.closePath();
    c.fillStyle = K.obst; c.fill(); c.save(); c.clip();
    if (o.tipo === 'estanteria' || o.tipo === 'caja' || o.tipo === 'contenedor') { c.strokeStyle = K.obstB; c.globalAlpha = .35; c.lineWidth = 1; const paso = o.tipo === 'contenedor' ? 0.5 : 0.9, ang = (o.rot || 0) * RAD, cx = X(o.x), cy = Y(o.y), L = Math.hypot(o.w, o.l) * V.s;
      c.translate(cx, cy); c.rotate(ang); c.beginPath(); for (let t = -L; t < L; t += paso * V.s) { if (o.tipo === 'contenedor') { c.moveTo(t, -L); c.lineTo(t, L); } else { c.moveTo(t, -L); c.lineTo(t + L, L); } } c.stroke(); }
    c.restore(); c.beginPath(); P4.forEach((q, i) => i ? c.lineTo(q[0], q[1]) : c.moveTo(q[0], q[1])); c.closePath(); c.lineWidth = sel ? 2 : 1.2; c.strokeStyle = sel ? K.acento : hov ? K.ink2 : K.obstB; c.stroke();
    if (V.s * Math.min(o.w, o.l) > 26 && V.s * Math.max(o.w, o.l) > 70) { c.fillStyle = K.muted; c.font = `500 11px ${K.fuente}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(tr(`${o.nombre || TIPOS_OBST[o.tipo]?.n || 'Obstáculo'} · ${m2(o.alto)} m`), X(o.x), Y(o.y)); }
    c.restore(); }
  function pared(c, w, sel, hov) { c.save(); c.lineCap = 'butt'; c.strokeStyle = sel ? K.acento : (w.alto < 2.2 ? K.paredBaja : K.pared); c.lineWidth = Math.max(w.alto < 2.2 ? 2 : 3, (w.grosor || 0.2) * V.s);
    if (hov && !sel) c.globalAlpha = .75; c.beginPath(); c.moveTo(X(w.a[0]), Y(w.a[1])); c.lineTo(X(w.b[0]), Y(w.b[1])); c.stroke();
    if (w.alto < 2.2) { c.strokeStyle = K.papel; c.lineWidth = Math.max(1, (w.grosor || 0.2) * V.s * 0.35); c.setLineDash([4, 4]); c.stroke(); }
    c.restore(); }
  const EST_COL = { cumple: '#0F9D58', casi: '#C98A00', no: '#E5383B' };
  function zona(c, z, sel, hov) {
    const r = ZON.get(z.id), col = r ? EST_COL[r.estado] : '#5B646B', P4 = esquinas(z).map(q => [X(q[0]), Y(q[1])]); c.save();
    c.beginPath(); P4.forEach((q, i) => i ? c.lineTo(q[0], q[1]) : c.moveTo(q[0], q[1])); c.closePath(); c.fillStyle = col + (sel || hov ? '2e' : '1c'); c.fill();
    c.setLineDash([7, 4]); c.lineWidth = sel ? 2.5 : 1.8; c.strokeStyle = sel ? K.acento : col; c.stroke(); c.setLineDash([]); c.restore();
    const cx = P4.reduce((a, q) => a + q[0], 0) / 4, cy = P4.reduce((a, q) => a + q[1], 0) / 4, pct = r ? ` · ${Math.floor(r.pct)} %` : '';
    // si el nombre entero no entra en la zona (plano chico o zona angosta), solo el porcentaje; elegida, siempre entero
    c.save(); c.font = `600 11.5px ${K.fuente}`; const largo = tr(`${z.nombre || 'Zona'} · ${NIVELES_ZONA[z.nivel] || ''}`) + pct, anchoZ = Math.max(...P4.map(q => q[0])) - Math.min(...P4.map(q => q[0])), entra = c.measureText(largo).width + 12 <= anchoZ + 40; c.restore();
    const corto = r ? `${Math.floor(r.pct)} %` : (z.nombre || 'Zona');
    rotulos.push({ x: cx, y: cy, d: 0, txt: entra || sel ? largo : corto, corto, fuerte: true, color: col, prio: sel ? 0 : 1.5 }); }
  // el rack o el grabador: de ahí salen los cables; con una cámara elegida se ve el recorrido en L que se usa para estimar el cable
  function rack(c, r, sel, hov, camSel) { const x = X(r.x), y = Y(r.y);
    if (camSel) { const h = Math.abs(camSel.x - r.x) + Math.abs(camSel.y - r.y), tot = Math.ceil((h + (camSel.alto || 3) + PUNTAS_CABLE) * (1 + RESERVA_CABLE)), col = tot > MAX_TRAMO ? '#E5383B' : camSel.color;
      c.save(); c.strokeStyle = col; c.lineWidth = 1.6; c.setLineDash([2, 4]); c.lineCap = 'round'; c.beginPath(); c.moveTo(x, y); c.lineTo(X(camSel.x), y); c.lineTo(X(camSel.x), Y(camSel.y)); c.stroke(); c.restore();
      rotulos.push({ x: X(camSel.x), y, d: 14, txt: tr(`Cable ≈ ${tot} m`) + (tot > MAX_TRAMO ? ' · ' + tr('más de 90 m') : ''), color: col, fuerte: tot > MAX_TRAMO, prio: 0.5 }); }
    c.save(); c.translate(x, y); c.shadowColor = 'rgba(0,0,0,.3)'; c.shadowBlur = 5; c.fillStyle = K.osc ? '#C9D0D5' : '#2C3238'; c.beginPath(); c.roundRect(-9, -11, 18, 22, 3); c.fill(); c.shadowColor = 'transparent';
    c.strokeStyle = K.osc ? '#2C3238' : '#fff'; c.lineWidth = 1.4; c.beginPath(); for (const yy of [-6, -1, 4]) { c.moveTo(-5, yy); c.lineTo(5, yy); } c.stroke();
    c.fillStyle = '#3ADB86'; c.beginPath(); c.arc(5, 8, 1.3, 0, TAU); c.fill(); c.restore();
    if (sel || hov) { c.save(); c.strokeStyle = sel ? K.acento : K.ink2; c.lineWidth = 2; c.beginPath(); c.roundRect(x - 14, y - 16, 28, 32, 6); c.stroke(); c.restore(); }
    rotulos.push({ x, y, d: 24, txt: tr('Rack'), prio: sel ? 0 : 2 }); }
  function persona(c, h, sel, hov) { const x = X(h.x), y = Y(h.y), r = Math.max(5, 0.27 * V.s), a = (h.rumbo || 0) * RAD; c.save();
    c.translate(x, y); c.rotate(a); c.fillStyle = K.persona; c.beginPath(); c.ellipse(0, 0, r * 0.62, r, 0, 0, TAU); c.fill();
    c.beginPath(); c.moveTo(r * 0.55, -r * 0.45); c.lineTo(r * 1.25, 0); c.lineTo(r * 0.55, r * 0.45); c.closePath(); c.fill();
    c.fillStyle = K.papel; c.beginPath(); c.arc(0, 0, r * 0.38, 0, TAU); c.fill(); c.fillStyle = K.persona; c.beginPath(); c.arc(0, 0, r * 0.26, 0, TAU); c.fill();
    if (sel || hov) { c.strokeStyle = sel ? K.acento : K.ink2; c.lineWidth = 2; c.beginPath(); c.arc(0, 0, r * 1.45, 0, TAU); c.stroke(); }
    c.restore(); if (V.s > 14 || sel || hov) rotulos.push({ x, y, d: r + 13, txt: h.nombre, prio: sel ? 0 : hov ? 1 : 4 }); }
  function vehiculo(c, v, sel, hov) { const M = VEHICULOS.find(q => q.id === v.modelo) || VEHICULOS[0], L = M.largo * V.s, A = M.ancho * V.s, a = (v.rumbo || 0) * RAD; c.save();
    c.translate(X(v.x), Y(v.y)); c.rotate(a); c.fillStyle = v.color || K.auto; c.strokeStyle = K.osc ? 'rgba(0,0,0,.6)' : 'rgba(14,17,20,.45)'; c.lineWidth = 1;
    c.beginPath(); c.roundRect(-L / 2, -A / 2, L, A, Math.min(A * 0.32, L * 0.12)); c.fill(); c.stroke();
    c.fillStyle = 'rgba(10,14,18,.55)'; c.beginPath(); c.roundRect(L * 0.08, -A * 0.4, L * 0.2, A * 0.8, A * 0.08); c.fill(); c.beginPath(); c.roundRect(-L * 0.36, -A * 0.38, L * 0.12, A * 0.76, A * 0.08); c.fill();
    c.fillStyle = 'rgba(255,255,255,.28)'; c.fillRect(-L * 0.16, -A * 0.4, L * 0.24, A * 0.8);
    c.fillStyle = '#fff'; c.fillRect(L / 2 - 1.5, -0.2 * V.s, 2.5, 0.4 * V.s); c.fillRect(-L / 2 - 1, -0.2 * V.s, 2.5, 0.4 * V.s);
    if (sel || hov) { c.strokeStyle = sel ? K.acento : K.ink2; c.lineWidth = 2; c.beginPath(); c.roundRect(-L / 2 - 4, -A / 2 - 4, L + 8, A + 8, 6); c.stroke(); }
    c.restore(); if (V.s > 8 || sel || hov) rotulos.push({ x: X(v.x), y: Y(v.y), d: Math.max(A, L) / 2 + 12, txt: v.patente || v.nombre, prio: sel ? 0 : hov ? 1 : 3 }); }
  function camara(c, q, sel, hov, fant) { const x = X(q.x), y = Y(q.y), a = (q.rumbo || 0) * RAD, d = datosCam(q); c.save(); c.translate(x, y);
    c.shadowColor = 'rgba(0,0,0,.35)'; c.shadowBlur = 6; c.shadowOffsetY = 1.5;
    c.rotate(a); c.fillStyle = q.color; c.strokeStyle = '#fff'; c.lineWidth = 2;
    if (d.M.forma === 'domo' || d.M.forma === 'turret') { c.beginPath(); c.arc(0, 0, 10, 0, TAU); c.fill(); c.stroke(); c.shadowColor = 'transparent'; c.fillStyle = '#fff'; c.beginPath(); c.arc(3, 0, 3.6, 0, TAU); c.fill(); c.fillStyle = q.color; c.beginPath(); c.arc(3.6, 0, 1.8, 0, TAU); c.fill(); }
    else { c.beginPath(); c.roundRect(-11, -6.5, 20, 13, 3.5); c.fill(); c.stroke(); c.shadowColor = 'transparent'; c.fillStyle = '#fff'; c.beginPath(); c.moveTo(9, -4); c.lineTo(14, -6.5); c.lineTo(14, 6.5); c.lineTo(9, 4); c.closePath(); c.fill(); c.fillRect(-7, -1.2, 9, 2.4); }
    c.restore();
    if (sel || hov) { c.save(); c.strokeStyle = sel ? K.acento : K.ink2; c.lineWidth = 2; c.beginPath(); c.arc(x, y, 16, 0, TAU); c.stroke(); c.restore(); }
    if (fant) { c.save(); c.strokeStyle = K.acento; c.lineWidth = 2; c.setLineDash([3, 3]); c.beginPath(); c.arc(x, y, 16, 0, TAU); c.stroke(); c.restore(); rotulos.push({ x, y, d: 27, txt: tr(q.nombre), fuerte: true, color: K.acento, prio: 0, arriba: true }); return; }
    if (capa('nombres') || sel || hov) rotulos.push({ x, y, d: 27, txt: q.nombre, corto: q.nombre.split(' · ')[0], fuerte: sel, color: q.color, prio: sel ? 0 : hov ? 1 : 2, arriba: true }); }
  function manijas(c, o) {
    c.save();
    if (o.t === 'cam') { const q = o.o, m = mira(q); c.strokeStyle = q.color; c.lineWidth = 1.5; c.setLineDash([4, 4]); c.beginPath(); c.moveTo(X(q.x), Y(q.y)); c.lineTo(X(m[0]), Y(m[1])); c.stroke(); c.setLineDash([]);
      c.beginPath(); c.arc(X(m[0]), Y(m[1]), 7, 0, TAU); c.fillStyle = K.papel; c.fill(); c.lineWidth = 2; c.strokeStyle = q.color; c.stroke(); c.beginPath(); c.arc(X(m[0]), Y(m[1]), 2.5, 0, TAU); c.fillStyle = q.color; c.fill(); }
    if (o.t === 'pared') { cuadro(c, X(o.o.a[0]), Y(o.o.a[1])); cuadro(c, X(o.o.b[0]), Y(o.o.b[1])); const mx = (o.o.a[0] + o.o.b[0]) / 2, my = (o.o.a[1] + o.o.b[1]) / 2; etiqueta(c, X(mx), Y(my) - 16, tr(`${m2(Math.hypot(o.o.b[0] - o.o.a[0], o.o.b[1] - o.o.a[1]))} m · alto ${m2(o.o.alto)} m`)); }
    if (esRect(o.t)) { const E = esquinas(o.o); E.forEach(q => cuadro(c, X(q[0]), Y(q[1]))); const g = giroObs(o.o); c.strokeStyle = K.acento; c.lineWidth = 1.5; const mt = [(E[0][0] + E[1][0]) / 2, (E[0][1] + E[1][1]) / 2];
      c.beginPath(); c.moveTo(X(mt[0]), Y(mt[1])); c.lineTo(X(g[0]), Y(g[1])); c.stroke(); punto(c, X(g[0]), Y(g[1]), 5); }
    if (o.t === 'per' || o.t === 'veh') { const g = giroDe(o); c.strokeStyle = K.acento; c.lineWidth = 1.5; c.beginPath(); c.moveTo(X(o.o.x), Y(o.o.y)); c.lineTo(X(g[0]), Y(g[1])); c.stroke(); punto(c, X(g[0]), Y(g[1]), 5); }
    c.restore(); }
  function cuadro(c, x, y) { c.fillStyle = K.papel; c.strokeStyle = K.acento; c.lineWidth = 1.5; c.fillRect(x - 4, y - 4, 8, 8); c.strokeRect(x - 4, y - 4, 8, 8); }
  function cota(c, a, b, escala) { c.save(); const xa = X(a[0]), ya = Y(a[1]), xb = X(b[0]), yb = Y(b[1]), ang = Math.atan2(yb - ya, xb - xa), n = [-Math.sin(ang) * 6, Math.cos(ang) * 6];
    c.strokeStyle = escala ? '#E5383B' : K.acento; c.lineWidth = 1.6; c.beginPath(); c.moveTo(xa, ya); c.lineTo(xb, yb); c.moveTo(xa + n[0], ya + n[1]); c.lineTo(xa - n[0], ya - n[1]); c.moveTo(xb + n[0], yb + n[1]); c.lineTo(xb - n[0], yb - n[1]); c.stroke();
    punto(c, xa, ya, 3.5); punto(c, xb, yb, 3.5); etiqueta(c, (xa + xb) / 2, (ya + yb) / 2 - 15, escala ? tr('Marcá la medida real') : m2(Math.hypot(b[0] - a[0], b[1] - a[1])) + ' m', true, escala ? '#E5383B' : K.acento); c.restore(); }

  /* ---------- geometría de las manijas ---------- */
  function mira(q) { const h = P().analisis, dz = q.alto - h, t = (q.incl || 0) * RAD, a = (q.rumbo || 0) * RAD;
    let d = dz > 0.05 && t > 0.6 * RAD ? dz / Math.tan(t) : 0; const L = lenteDe(q), tope = Math.max(4, L.fc / 125); if (!(d > 0) || d > tope * 1.5) d = Math.min(Math.max(4, tope), 60);
    return [q.x + d * Math.cos(a), q.y + d * Math.sin(a)]; }
  function giroDe(o) { const a = (o.o.rumbo || 0) * RAD, d = o.t === 'veh' ? (VEHICULOS.find(q => q.id === o.o.modelo) || VEHICULOS[0]).largo / 2 + 0.9 : Math.max(0.8, 22 / V.s); return [o.o.x + d * Math.cos(a), o.o.y + d * Math.sin(a)]; }
  function giroObs(o) { const a = ((o.rot || 0) - 90) * RAD, d = o.l / 2 + Math.max(0.6, 24 / V.s); return [o.x + d * Math.cos(a), o.y + d * Math.sin(a)]; }
  function buscar(id) { const p = P(); if (id === 'rack') return p.rack ? { t: 'rack', o: p.rack, L: null } : null;
    for (const [t, L] of [['cam', p.camaras], ['pared', p.paredes], ['obs', p.obstaculos], ['per', p.personas], ['veh', p.vehiculos], ['zona', p.zonas || []]]) { const o = L.find(q => q.id === id); if (o) return { t, o, L }; } return null; }
  const esRect = t => t === 'obs' || t === 'zona';
  const dSeg = (x, y, a, b) => { const dx = b[0] - a[0], dy = b[1] - a[1], l2 = dx * dx + dy * dy || 1e-9, t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (y - a[1]) * dy) / l2)); return [Math.hypot(a[0] + dx * t - x, a[1] + dy * t - y), t]; };
  function tocar(sx, sy) {
    const p = P(), [mx, my] = aM(sx, sy), sel = api.sel(), cerca = (x, y, r) => Math.hypot(X(x) - sx, Y(y) - sy) <= r;
    for (const id of sel) { const o = buscar(id); if (!o) continue;
      if (o.t === 'cam') { const m = mira(o.o); if (cerca(m[0], m[1], 10)) return { t: 'manija', k: 'mira', o }; }
      if (o.t === 'pared') { if (cerca(o.o.a[0], o.o.a[1], 8)) return { t: 'manija', k: 'a', o }; if (cerca(o.o.b[0], o.o.b[1], 8)) return { t: 'manija', k: 'b', o }; }
      if (esRect(o.t)) { const g = giroObs(o.o); if (cerca(g[0], g[1], 9)) return { t: 'manija', k: 'giro', o }; const E = esquinas(o.o); for (let i = 0; i < 4; i++) if (cerca(E[i][0], E[i][1], 8)) return { t: 'manija', k: 'esq' + i, o }; }
      if (o.t === 'per' || o.t === 'veh') { const g = giroDe(o); if (cerca(g[0], g[1], 9)) return { t: 'manija', k: 'giro', o }; } }
    for (let i = p.camaras.length - 1; i >= 0; i--) { const q = p.camaras[i]; if (cerca(q.x, q.y, 14)) return { t: 'cam', o: q }; }
    if (p.rack && Math.abs(X(p.rack.x) - sx) <= 12 && Math.abs(Y(p.rack.y) - sy) <= 14) return { t: 'rack', o: p.rack };
    for (let i = p.personas.length - 1; i >= 0; i--) { const q = p.personas[i]; if (cerca(q.x, q.y, Math.max(10, 0.35 * V.s))) return { t: 'per', o: q }; }
    for (let i = p.vehiculos.length - 1; i >= 0; i--) { const q = p.vehiculos[i], M = VEHICULOS.find(v => v.id === q.modelo) || VEHICULOS[0]; if (dentro({ x: q.x, y: q.y, w: M.largo, l: M.ancho, rot: q.rumbo }, mx, my)) return { t: 'veh', o: q }; }
    for (let i = p.paredes.length - 1; i >= 0; i--) { const w = p.paredes[i]; if (dSeg(mx, my, w.a, w.b)[0] * V.s <= Math.max(6, (w.grosor || .2) * V.s / 2 + 3)) return { t: 'pared', o: w }; }
    for (let i = p.obstaculos.length - 1; i >= 0; i--) { const o = p.obstaculos[i]; if (o.tipo !== 'techo' && dentro(o, mx, my)) return { t: 'obs', o }; }
    for (let i = (p.zonas || []).length - 1; i >= 0; i--) { const z = p.zonas[i]; if (dentro(z, mx, my)) return { t: 'zona', o: z }; }
    for (let i = p.obstaculos.length - 1; i >= 0; i--) { const o = p.obstaculos[i]; if (o.tipo !== 'techo') continue; const E4 = esquinas(o); for (let k = 0; k < 4; k++) if (dSeg(mx, my, E4[k], E4[(k + 1) % 4])[0] * V.s <= 6) return { t: 'obs', o }; }
    return null; }

  /* ---------- imanes ---------- */
  const redondo = (v, paso = 0.05) => Math.round(v / paso) * paso;
  function iman(m, e, desde) {
    if (e && e.altKey) return m; const p = P(); let mejor = null, dm = 10 / V.s;
    for (const w of p.paredes) for (const q of [w.a, w.b]) { const d = Math.hypot(q[0] - m[0], q[1] - m[1]); if (d < dm) { dm = d; mejor = [q[0], q[1]]; } }
    if (mejor) return mejor;
    if (desde && e && e.shiftKey) { const dx = m[0] - desde[0], dy = m[1] - desde[1], L = Math.hypot(dx, dy), a = Math.round(Math.atan2(dy, dx) / (15 * RAD)) * 15 * RAD; return [redondo(desde[0] + L * Math.cos(a), .01), redondo(desde[1] + L * Math.sin(a), .01)]; }
    return [redondo(m[0]), redondo(m[1])]; }
  function pegarAPared(m, e) { if (e && e.altKey) return null; const p = P(); let mejor = null, dm = 14 / V.s;
    for (const w of p.paredes) { const [d, t] = dSeg(m[0], m[1], w.a, w.b); if (d < dm) { dm = d; const dx = w.b[0] - w.a[0], dy = w.b[1] - w.a[1], L = Math.hypot(dx, dy) || 1, nx = -dy / L, ny = dx / L, px = w.a[0] + dx * t, py = w.a[1] + dy * t, lado = Math.sign((m[0] - px) * nx + (m[1] - py) * ny) || 1, off = (w.grosor || .2) / 2 + 0.12;
      mejor = { pos: [px + nx * off * lado, py + ny * off * lado], rumbo: Math.atan2(ny * lado, nx * lado) / RAD, alto: Math.min(w.alto - 0.3, 4) }; } }
    return mejor; }

  /* ---------- herramientas ---------- */
  function setHerr(h) { if (borrador && h !== 'pared') terminarPared(); herr = h; medida = (h === 'medir' || h === 'escala') ? medida : null; canvas.className = h === 'mano' ? 'c-mano' : h === 'sel' ? '' : 'c-cruz'; api.herramienta && api.herramienta(h); pedir(); }
  function terminarPared() { borrador = null; api.pista && api.pista(null); pedir(); }
  function nuevaPared(a, b) { const p = P(); if (Math.hypot(b[0] - a[0], b[1] - a[1]) < 0.05) return; api.marcar(); const u = api.ultimo('pared') || { alto: 3, grosor: 0.2 };
    const w = { id: nid('w'), a: [...a], b: [...b], alto: u.alto, grosor: u.grosor }; p.paredes.push(w); api.cambio('paredes'); api.sonido('clic'); }
  function camaraCercana(x, y) { let m = null, dm = Infinity; for (const q of P().camaras) { const d = Math.hypot(q.x - x, q.y - y); if (d < dm) { dm = d; m = q; } } return m; }

  // con el dedo: la lupa muestra el punto exacto, y lo que se pone con un toque (paredes, personas, autos, rack y las dos
  // puntas de una medida o de la escala) queda donde se suelta, así se puede corregir antes
  const lupa = window.OndiLupa ? OndiLupa(canvas) : { ver() {}, fuera() {} }, AL_SOLTAR = new Set(['pared', 'per', 'veh', 'rack', 'medir', 'escala']); let apoyo = null;
  function abajo(e, suelta) {
    if (e.pointerType === 'touch' && !suelta) { apoyo = null; lupa.fuera(); toques.set(e.pointerId, [e.offsetX, e.offsetY]); if (toques.size === 2) { const [a, b] = [...toques.values()]; pinza = { d: Math.hypot(a[0] - b[0], a[1] - b[1]), m: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2] }; if (drag && drag.abierto) api.cerrar(); drag = null; return; } }
    canvas.focus({ preventScroll: true }); canvas.setPointerCapture(e.pointerId);
    const sx = e.offsetX, sy = e.offsetY, m = aM(sx, sy), p = P(), dedo = e.pointerType === 'touch';
    if (dedo && !suelta && AL_SOLTAR.has(herr)) { apoyo = e.pointerId; lupa.ver(sx, sy); apuntar(m, e); return; }
    if (e.button === 1 || espacio || herr === 'mano') { drag = { tipo: 'pan', sx, sy, V0: { ...V } }; canvas.className = 'c-arrastra'; return; }
    if (e.button === 2) return;
    if (herr === 'sel') {
      const h = tocar(sx, sy);
      if (h && h.t === 'manija') { api.abrir(); drag = { tipo: 'manija', h, sx, sy, abierto: true, mueve: false, ids: new Set([h.o.o.id]) }; return; }
      if (h) { const sel = api.sel();
        if (e.shiftKey || e.metaKey || e.ctrlKey) { api.seleccionar([h.o.id], 'alternar'); pedir(); return; }
        if (!sel.has(h.o.id)) api.seleccionar([h.o.id]);
        const ids = new Set(api.sel()), orig = new Map(); for (const id of ids) { const o = buscar(id); if (o) orig.set(id, JSON.parse(JSON.stringify(o.o))); }
        api.abrir(); drag = { tipo: 'mover', ids, orig, m0: m, sx, sy, abierto: true, mueve: false, primero: h }; canvas.className = 'c-mueve'; return; }
      if (e.pointerType === 'touch') { drag = { tipo: 'pan', sx, sy, V0: { ...V }, tocoVacio: true }; return; }
      drag = { tipo: 'marco', a0: [sx, sy], b0: [sx, sy], sx, sy, previo: e.shiftKey ? new Set(api.sel()) : new Set() }; return;
    }
    if (herr === 'cam') { const pg = pegarAPared(m, e), pos = pg ? pg.pos : iman(m, e); api.marcar();
      const base = api.ultimo('cam'), c = camaraNueva(p, redondo(pos[0], .01), redondo(pos[1], .01), base);
      if (pg) { c.rumbo = Math.round(pg.rumbo); c.alto = Math.max(2.2, Math.min(base ? base.alto : 3, pg.alto)); } else { const cx = p.plano.ancho / 2, cy = p.plano.alto / 2; c.rumbo = Math.round(Math.atan2(cy - c.y, cx - c.x) / RAD); }
      p.camaras.push(c); api.seleccionar([c.id]); api.cambio('camaras', c.id); api.sonido('equipo');
      drag = { tipo: 'manija', h: { t: 'manija', k: 'mira', o: { t: 'cam', o: c } }, sx, sy, abierto: false, mueve: false, nueva: true, ids: new Set([c.id]) }; return; }
    if (herr === 'per' || herr === 'veh') { const pos = iman(m, e), cam = camaraCercana(pos[0], pos[1]); api.marcar();
      const rumbo = cam ? Math.round(Math.atan2(cam.y - pos[1], cam.x - pos[0]) / RAD) : -90;
      if (herr === 'per') { const u = api.ultimo('per'), mod = PERSONAS[(p.sig.per - 1) % PERSONAS.length].id, h = { id: nid('h'), nombre: 'Persona ' + p.sig.per++, x: pos[0], y: pos[1], rumbo, modelo: u ? u.modelo : mod, pose: u ? u.pose : 'parado' }; p.personas.push(h); api.seleccionar([h.id]); }
      else { const v = { id: nid('v'), nombre: 'Vehículo ' + p.sig.veh++, x: pos[0], y: pos[1], rumbo, modelo: 'eq7', patente: patente(), color: ['#c8ccd2', '#2b3440', '#8c1c22', '#f2f2ef', '#3d4f63'][p.sig.veh % 5] }; p.vehiculos.push(v); api.seleccionar([v.id]); }
      api.cambio(herr === 'per' ? 'personas' : 'vehiculos'); api.sonido('equipo'); if (!e.shiftKey) setHerr('sel'); return; }
    if (herr === 'obs' || herr === 'zona') { const a = iman(m, e); drag = { tipo: 'rect', a, b: a, sx, sy, zona: herr === 'zona' }; return; }
    if (herr === 'rack') { const pos = iman(m, e); api.marcar(); p.rack = { id: 'rack', x: pos[0], y: pos[1] }; api.seleccionar(['rack']); api.cambio('rack'); api.sonido('equipo'); setHerr('sel'); return; }
    if (herr === 'pared') { const q = iman(m, e, borrador && borrador.pts[borrador.pts.length - 1]);
      if (!borrador) { borrador = { pts: [q], cur: q }; if (!dedo) api.pista && api.pista('<b>Pared</b> · hacé clic en cada esquina · doble clic, Enter o Esc para terminar · Mayús endereza'); }
      else { const ult = borrador.pts[borrador.pts.length - 1], pri = borrador.pts[0];
        if (dedo && Math.hypot(q[0] - ult[0], q[1] - ult[1]) * V.s < 14) { terminarPared(); return; }   // con el dedo, tocar de nuevo la última esquina termina
        if (borrador.pts.length > 2 && Math.hypot(q[0] - pri[0], q[1] - pri[1]) * V.s < 10) { nuevaPared(ult, pri); terminarPared(); return; }
        nuevaPared(ult, q); borrador.pts.push(q); }
      pedir(); return; }
    if (dedo && (herr === 'medir' || herr === 'escala')) { const esc = herr === 'escala', q = esc ? m : iman(m, e, medida && medida.espera ? medida.a : null);   // dos toques: una punta y la otra
      if (!medida || !medida.espera) { medida = { a: q, b: q, escala: esc, espera: true }; api.sonido('clic'); pedir(); return; }
      medida = { a: medida.a, b: q, escala: esc }; drag = { tipo: 'medir', sx, sy }; pedir(); return; }
    if (herr === 'medir' || herr === 'escala') { const a = herr === 'escala' ? m : iman(m, e); medida = { a, b: a, escala: herr === 'escala' }; drag = { tipo: 'medir', sx, sy }; pedir(); return; }
  }
  // por dónde va lo que se está por poner, mientras el dedo sigue apoyado
  function apuntar(m, e) { if (borrador) borrador.cur = iman(m, e, borrador.pts[borrador.pts.length - 1]); else if (medida && medida.espera) medida.b = medida.escala ? m : iman(m, e, medida.a); pedir(); }
  function mueve(e) {
    const sx = e.offsetX, sy = e.offsetY, m = aM(sx, sy); if (apoyo === e.pointerId) { lupa.ver(sx, sy); apuntar(m, e); return; }
    if (e.pointerType === 'touch' && drag && drag.tipo !== 'pan' && toques.size < 2) lupa.ver(sx, sy);
    ultimoCursor = m; api.cursor && api.cursor(m);
    if (e.pointerType === 'touch' && toques.has(e.pointerId)) { toques.set(e.pointerId, [sx, sy]); if (pinza && toques.size === 2) { const [a, b] = [...toques.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]), mm = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
      V.tx += mm[0] - pinza.m[0]; V.ty += mm[1] - pinza.m[1]; zoomEn(d / pinza.d, mm[0], mm[1]); pinza = { d, m: mm }; return; } }
    if (!drag) { if (borrador) { borrador.cur = iman(m, e, borrador.pts[borrador.pts.length - 1]); pedir(); }
      if (herr === 'sel' && e.pointerType !== 'touch') { const h = tocar(sx, sy), id = h ? (h.t === 'manija' ? h.o.o.id : h.o.id) : null; if ((hoverV && hoverV.id) !== id) { hoverV = id ? { id } : null; pedir(); }
        canvas.className = !h ? '' : h.t === 'manija' ? (h.k === 'mira' || h.k === 'giro' ? 'c-gira' : h.k.startsWith('esq') ? 'c-nwse' : 'c-mueve') : 'c-mano-punto'; }
      return; }
    const dx = sx - drag.sx, dy = sy - drag.sy; if (!drag.mueve && Math.hypot(dx, dy) > 3) drag.mueve = true;
    if (drag.tipo === 'pan') { if (Math.abs(dx) + Math.abs(dy) > 2) vistaMovida(); V = { ...drag.V0, tx: drag.V0.tx + dx, ty: drag.V0.ty + dy }; pedir(); api.vista && api.vista(V); return; }
    if (drag.tipo === 'marco') { drag.b0 = [sx, sy]; const a = aM(...drag.a0), b = m, x0 = Math.min(a[0], b[0]), x1 = Math.max(a[0], b[0]), y0 = Math.min(a[1], b[1]), y1 = Math.max(a[1], b[1]), p = P(), en = (x, y) => x >= x0 && x <= x1 && y >= y0 && y <= y1, ids = new Set(drag.previo);
      for (const q of [...p.camaras, ...p.personas, ...p.vehiculos, ...p.obstaculos, ...(p.zonas || []), ...(p.rack ? [p.rack] : [])]) if (en(q.x, q.y)) ids.add(q.id); for (const w of p.paredes) if (en(...w.a) && en(...w.b)) ids.add(w.id);
      api.seleccionar([...ids], 'poner', true); pedir(); return; }
    if (drag.tipo === 'rect') { drag.b = iman(m, e); pedir(); return; }
    if (drag.tipo === 'medir') { medida.b = medida.escala ? m : iman(m, e, medida.a); pedir(); api.medida && api.medida(Math.hypot(medida.b[0] - medida.a[0], medida.b[1] - medida.a[1])); return; }
    if (!drag.mueve) return;
    if (drag.tipo === 'mover') { let ddx = m[0] - drag.m0[0], ddy = m[1] - drag.m0[1]; const pri = drag.orig.get(drag.primero.o.id);
      if (pri && !e.altKey) { const bx = pri.x ?? pri.a[0], by = pri.y ?? pri.a[1]; ddx = redondo(bx + ddx) - bx; ddy = redondo(by + ddy) - by; }
      if (e.shiftKey) { if (Math.abs(ddx) > Math.abs(ddy)) ddy = 0; else ddx = 0; }
      let pegado = null; if (drag.ids.size === 1 && drag.primero.t === 'cam') pegado = pegarAPared([pri.x + ddx, pri.y + ddy], e);
      for (const [id, o0] of drag.orig) { const o = buscar(id); if (!o) continue;
        if (o.t === 'pared') { o.o.a = [o0.a[0] + ddx, o0.a[1] + ddy]; o.o.b = [o0.b[0] + ddx, o0.b[1] + ddy]; }
        else if (pegado) { o.o.x = redondo(pegado.pos[0], .01); o.o.y = redondo(pegado.pos[1], .01); }
        else { o.o.x = o0.x + ddx; o.o.y = o0.y + ddy; } }
      if ([...drag.ids].some(id => { const o = buscar(id); return o && (o.t === 'pared' || o.t === 'obs'); })) COB.clear();
      api.cambio('mover', [...drag.ids], true); pedir(); return; }
    if (drag.tipo === 'manija') { const { h } = drag, o = h.o.o;
      if (h.k === 'mira') { const dxm = m[0] - o.x, dym = m[1] - o.y, d = Math.hypot(dxm, dym); if (d < 0.1) return;
        o.rumbo = Math.round(Math.atan2(dym, dxm) / RAD * 2) / 2; if (!e.shiftKey) { const dz = o.alto - P().analisis; o.incl = Math.round(Math.max(0, Math.min(90, Math.atan2(Math.max(0.01, dz), d) / RAD)) * 2) / 2; }
        api.cambio('mira', [o.id], true); pedir(); return; }
      if (h.k === 'a' || h.k === 'b') { const otro = h.k === 'a' ? o.b : o.a; o[h.k] = iman(m, e, otro); COB.clear(); api.cambio('paredes', [o.id], true); pedir(); return; }
      if (h.k === 'giro') { const cx = o.x, cy = o.y, a = Math.atan2(m[1] - cy, m[0] - cx) / RAD; let v = esRect(h.o.t) ? a + 90 : a; if (e.shiftKey) v = Math.round(v / 15) * 15; else v = Math.round(v);
        if (esRect(h.o.t)) { o.rot = grados(v); if (h.o.t === 'obs') COB.clear(); } else o.rumbo = grados(v); api.cambio('girar', [o.id], true); pedir(); return; }
      if (h.k.startsWith('esq')) { const i = +h.k.slice(3), E = esquinas(o), op = E[(i + 2) % 4], a = (o.rot || 0) * RAD, c = Math.cos(a), s = Math.sin(a), mm = e.altKey ? m : [redondo(m[0]), redondo(m[1])];
        const ddx = mm[0] - op[0], ddy = mm[1] - op[1], u = ddx * c + ddy * s, v = -ddx * s + ddy * c; o.w = Math.max(0.1, Math.abs(u)); o.l = Math.max(0.1, Math.abs(v));
        o.x = op[0] + (u / 2) * c - (v / 2) * s; o.y = op[1] + (u / 2) * s + (v / 2) * c; if (h.o.t === 'obs') COB.clear(); api.cambio(h.o.t === 'obs' ? 'obstaculos' : 'zonas', [o.id], true); pedir(); return; } }
  }
  function arriba(e) {
    lupa.fuera(); if (apoyo === e.pointerId) { apoyo = null; if (e.type === 'pointerup') abajo(e, true); }
    if (e.pointerType === 'touch') { toques.delete(e.pointerId); if (toques.size < 2) pinza = null; }
    const d = drag; drag = null; if (!d) return;
    try { canvas.releasePointerCapture(e.pointerId); } catch (_) {}
    if (d.tipo === 'pan') { canvas.className = herr === 'mano' ? 'c-mano' : herr === 'sel' ? '' : 'c-cruz'; if (d.tocoVacio && !d.mueve) { api.seleccionar([]); pedir(); } return; }
    if (d.tipo === 'marco') { if (!d.mueve && !d.previo.size) api.seleccionar([]); pedir(); return; }
    if (d.tipo === 'rect' && d.zona) { const p = P(), a = d.a, b = d.b, u = api.ultimo('zona') || { nivel: 0, alto: p.analisis }; api.marcar(); if (!p.zonas) p.zonas = [];
      const chica = Math.abs(b[0] - a[0]) < 0.3 || Math.abs(b[1] - a[1]) < 0.3, z = { id: nid('z'), nombre: 'Zona ' + (p.sig.zona = (p.sig.zona || 1)) , x: chica ? a[0] : (a[0] + b[0]) / 2, y: chica ? a[1] : (a[1] + b[1]) / 2, w: chica ? 2 : Math.abs(b[0] - a[0]), l: chica ? 2 : Math.abs(b[1] - a[1]), rot: 0, nivel: u.nivel, alto: u.alto };
      for (const k of ['x', 'y', 'w', 'l']) z[k] = Math.round(z[k] * 100) / 100;
      p.sig.zona++; p.zonas.push(z); api.seleccionar([z.id]); api.cambio('zonas', [z.id]); api.sonido('equipo'); if (!e.shiftKey) setHerr('sel'); pedir(); return; }
    if (d.tipo === 'rect') { const p = P(); let a = d.a, b = d.b; api.marcar(); const t = api.ultimo('obs') || { tipo: 'estanteria' }, T = TIPOS_OBST[t.tipo] || TIPOS_OBST.estanteria;
      let o; if (Math.abs(b[0] - a[0]) < 0.3 || Math.abs(b[1] - a[1]) < 0.3) o = { id: nid('o'), tipo: t.tipo, x: a[0], y: a[1], w: T.w, l: T.l, rot: 0, alto: t.alto || T.alto, nombre: T.n };
      else o = { id: nid('o'), tipo: t.tipo, x: (a[0] + b[0]) / 2, y: (a[1] + b[1]) / 2, w: Math.abs(b[0] - a[0]), l: Math.abs(b[1] - a[1]), rot: 0, alto: t.alto || T.alto, nombre: T.n };
      p.obstaculos.push(o); api.seleccionar([o.id]); COB.clear(); api.cambio('obstaculos', [o.id]); api.sonido('equipo'); if (!e.shiftKey) setHerr('sel'); pedir(); return; }
    if (d.tipo === 'medir') { if (medida && medida.escala) { const L = Math.hypot(medida.b[0] - medida.a[0], medida.b[1] - medida.a[1]); if (L * V.s < 8) { medida = null; pedir(); return; } api.pedirEscala && api.pedirEscala(L, medida); } return; }
    if (d.tipo === 'manija' && d.nueva) { const o = d.h.o.o; if (!d.mueve) { o.incl = o.incl || 22; } else api.sonido('clic'); api.cambio('camaras', [o.id]); setHerr('sel'); invalidar(o.id); return; }
    if (d.abierto) { api.cerrar(); }
    if (d.mueve) { api.cambio('fin', [...(d.ids || [])]); if (d.tipo === 'mover' || d.tipo === 'manija') { invalidar('*'); api.sonido('clic'); } }
    else if (d.tipo === 'mover') { api.seleccionar([d.primero.o.id]); }
  }
  function doble(e) { if (herr === 'pared' && borrador) { terminarPared(); return; }
    if (herr === 'sel') { const h = tocar(e.offsetX, e.offsetY); if (h && h.t !== 'manija') api.abrirPropiedades && api.abrirPropiedades(h.o.id); } }
  function rueda(e) { e.preventDefault(); const sx = e.offsetX, sy = e.offsetY;
    const raton = e.deltaMode === 1 || (e.deltaX === 0 && e.wheelDeltaY && Math.abs(e.wheelDeltaY) % 120 === 0) || (e.deltaX === 0 && Number.isInteger(e.deltaY) && Math.abs(e.deltaY) >= 50), zoom = e.ctrlKey || e.metaKey || raton;
    if (zoom) { const k = Math.exp(-e.deltaY * (e.ctrlKey && !Number.isInteger(e.deltaY) ? 0.012 : e.deltaMode === 1 ? 0.06 : 0.0018)); zoomEn(k, sx, sy); }
    else { vistaMovida(); V.tx -= e.deltaX; V.ty -= e.deltaY; pedir(); api.vista && api.vista(V); } }

  canvas.addEventListener('pointerdown', abajo); canvas.addEventListener('pointermove', mueve); canvas.addEventListener('pointerup', arriba); canvas.addEventListener('pointercancel', arriba);
  canvas.addEventListener('pointerleave', () => { ultimoCursor = null; if (hoverV) { hoverV = null; pedir(); } api.cursor && api.cursor(null); });
  canvas.addEventListener('dblclick', doble); canvas.addEventListener('wheel', rueda, { passive: false });
  canvas.addEventListener('contextmenu', e => { e.preventDefault(); if (drag) return; const h = tocar(e.offsetX, e.offsetY); api.menu && api.menu(e.clientX, e.clientY, h && h.t !== 'manija' ? h.o.id : null, aM(e.offsetX, e.offsetY)); });
  new ResizeObserver(() => medir()).observe(canvas);

  /* ---------- lo que usa la app ---------- */
  function borrarSel() { const p = P(), sel = api.sel(); if (!sel.size) return false; api.marcar();
    for (const k of ['camaras', 'paredes', 'obstaculos', 'personas', 'vehiculos', 'zonas']) p[k] = (p[k] || []).filter(o => !sel.has(o.id)); if (sel.has('rack')) p.rack = null;
    for (const id of sel) COB.delete(id); api.seleccionar([]); COB.clear(); api.cambio('borrar'); api.sonido('saca'); return true; }
  function empujar(dx, dy) { const sel = api.sel(); if (!sel.size) return; api.marcar(); for (const id of sel) { const o = buscar(id); if (!o) continue; if (o.t === 'pared') { o.o.a = [o.o.a[0] + dx, o.o.a[1] + dy]; o.o.b = [o.o.b[0] + dx, o.o.b[1] + dy]; } else { o.o.x += dx; o.o.y += dy; } }
    COB.clear(); api.cambio('mover', [...sel]); }
  function girar(g) { const sel = api.sel(); if (!sel.size) return; api.marcar(); for (const id of sel) { const o = buscar(id); if (!o) continue; if (esRect(o.t)) o.o.rot = grados((o.o.rot || 0) + g); else if (o.t !== 'pared' && o.t !== 'rack') o.o.rumbo = grados((o.o.rumbo || 0) + g); }
    COB.clear(); api.cambio('girar', [...sel]); }
  function duplicar() { const p = P(), sel = api.sel(); if (!sel.size) return; api.marcar(); const nuevos = [];
    for (const id of sel) { const o = buscar(id); if (!o || o.t === 'rack') continue; const c = JSON.parse(JSON.stringify(o.o)); c.id = nid(o.t[0]);
      if (o.t === 'zona') c.nombre = 'Zona ' + p.sig.zona++;
      if (o.t === 'pared') { c.a = [c.a[0] + 1, c.a[1] + 1]; c.b = [c.b[0] + 1, c.b[1] + 1]; } else { c.x += 1; c.y += 1; }
      if (o.t === 'cam') { c.nombre = 'CAM ' + p.sig.cam++; c.color = ['#0B5FFF', '#FF7A1A', '#18A957', '#7A4FE0', '#E5383B', '#19C6C1'][p.sig.cam % 6]; }
      if (o.t === 'per') c.nombre = 'Persona ' + p.sig.per++; if (o.t === 'veh') { c.nombre = 'Vehículo ' + p.sig.veh++; c.patente = patente(); }
      o.L.push(c); nuevos.push(c.id); }
    api.seleccionar(nuevos); COB.clear(); api.cambio('duplicar'); api.sonido('equipo'); }
  /* copiar y pegar: lo copiado son copias de los objetos ({ t, o }); se pegan con ids y nombres nuevos, con su centro en el punto m
     (donde está el mouse) o corridos un metro si no hay punto */
  function copia() { const sel = api.sel(), L = []; for (const id of sel) { const o = buscar(id); if (o && o.t !== 'rack') L.push({ t: o.t, o: JSON.parse(JSON.stringify(o.o)) }); } return L; }
  function pegar(L, m) { const p = P(); if (!L || !L.length) return []; api.marcar();
    const cs = L.map(q => q.t === 'pared' ? [(q.o.a[0] + q.o.b[0]) / 2, (q.o.a[1] + q.o.b[1]) / 2] : [q.o.x, q.o.y]), cx = cs.reduce((a, q) => a + q[0], 0) / cs.length, cy = cs.reduce((a, q) => a + q[1], 0) / cs.length;
    const dx = m ? redondo(m[0] - cx) : 1, dy = m ? redondo(m[1] - cy) : 1, nuevos = [], LIS = { cam: 'camaras', pared: 'paredes', obs: 'obstaculos', per: 'personas', veh: 'vehiculos', zona: 'zonas' };
    for (const q of L) { const k = LIS[q.t]; if (!k) continue; const c = JSON.parse(JSON.stringify(q.o)); c.id = nid(q.t[0]);
      if (q.t === 'pared') { c.a = [c.a[0] + dx, c.a[1] + dy]; c.b = [c.b[0] + dx, c.b[1] + dy]; } else { c.x += dx; c.y += dy; }
      if (q.t === 'cam') { c.nombre = 'CAM ' + p.sig.cam++; c.color = ['#0B5FFF', '#FF7A1A', '#18A957', '#7A4FE0', '#E5383B', '#19C6C1'][p.sig.cam % 6]; }
      if (q.t === 'zona') c.nombre = 'Zona ' + p.sig.zona++; if (q.t === 'per') c.nombre = 'Persona ' + p.sig.per++; if (q.t === 'veh') { c.nombre = 'Vehículo ' + p.sig.veh++; c.patente = patente(); }
      if (!p[k]) p[k] = []; p[k].push(c); nuevos.push(c.id); }
    api.seleccionar(nuevos); COB.clear(); api.cambio('pegar'); api.sonido('equipo'); return nuevos; }
  function ponerEn(tipo, m) { const p = P(); api.marcar();
    if (tipo === 'cam') { const pg = pegarAPared(m), pos = pg ? pg.pos : [redondo(m[0]), redondo(m[1])], c = camaraNueva(p, pos[0], pos[1], api.ultimo('cam')); c.rumbo = pg ? Math.round(pg.rumbo) : Math.round(Math.atan2(p.plano.alto / 2 - c.y, p.plano.ancho / 2 - c.x) / RAD); p.camaras.push(c); api.seleccionar([c.id]); api.cambio('camaras', [c.id]); }
    if (tipo === 'per') { const cam = camaraCercana(m[0], m[1]), h = { id: nid('h'), nombre: 'Persona ' + p.sig.per++, x: redondo(m[0]), y: redondo(m[1]), rumbo: cam ? Math.round(Math.atan2(cam.y - m[1], cam.x - m[0]) / RAD) : -90, modelo: PERSONAS[(p.sig.per - 2) % PERSONAS.length].id, pose: 'parado' }; p.personas.push(h); api.seleccionar([h.id]); api.cambio('personas'); }
    api.sonido('equipo'); pedir(); }
  function escapar() { if (borrador) { terminarPared(); return true; } if (medida) { medida = null; pedir(); return true; } if (herr !== 'sel') { setHerr('sel'); return true; } if (api.sel().size) { api.seleccionar([]); pedir(); return true; } return false; }
  // lleva ese punto al medio de lo que se ve (en el celular, lo que deja libre la hoja); si ya se ve cómodo, no mueve nada
  function centrarEn(x, y) { const i = api.libre ? api.libre() : { arriba: 0, abajo: 0 }, w = W - (i.der || 0), h = H - i.arriba - i.abajo, px = x * V.s + V.tx, py = y * V.s + V.ty - i.arriba, mg = Math.min(60, w / 6, h / 6);
    if (px > mg && px < w - mg && py > mg && py < h - mg) return; vistaMovida(); animar({ ...V, tx: w / 2 - x * V.s, ty: i.arriba + h / 2 - y * V.s }); }
  function verTodo() { ajustar(true); }
  function imagenPNG(escala = 2) { // el plano tal cual se ve, para guardar
    return canvas.toDataURL('image/png'); }
  // el plano entero en una imagen aparte (para el informe y la miniatura de Ondi): colores claros, sin selección ni ayudas.
  // op: { ancho, alto (en px lógicos), dpr (píxeles por px lógico), noche (true/false: la cobertura de noche o de día), sinFondo, nombres, margen }
  const KCLARO = { osc: false, lienzo: '#FFFFFF', papel: '#FFFFFF', grilla: 'rgba(14,17,20,.055)', grilla2: 'rgba(14,17,20,.12)', ink: '#0E1114', ink2: '#363E45', muted: '#5B646B', acento: '#0B5FFF', linea: 'rgba(14,17,20,.18)',
    pared: '#2C3238', paredBaja: '#8D979F', obst: 'rgba(59,65,72,.10)', obstB: 'rgba(44,50,56,.55)', persona: '#1B2026', auto: '#4E565C', cob: 0.42, ciego: 'rgba(14,17,20,.22)' };
  function imagen(op = {}) {
    const p = P(), ancho = Math.round(op.ancho || 1600), alto = Math.round(op.alto || 1000), mg = op.margen ?? 24;
    const g0 = { cx2, W, H, dpr, V, K, patron, ow: off.width, oh: off.height, mom: p.momento };
    const k = op.dpr || 1, t = document.createElement('canvas'); t.width = Math.round(ancho * k); t.height = Math.round(alto * k);
    try {
      cx2 = t.getContext('2d'); W = ancho; H = alto; dpr = k; off.width = t.width; off.height = t.height; K = Object.assign({}, KCLARO, { fuente: g0.K.fuente }); patron = null;
      const s = Math.min((ancho - 2 * mg) / p.plano.ancho, (alto - 2 * mg) / p.plano.alto); V = { s, tx: (ancho - p.plano.ancho * s) / 2, ty: (alto - p.plano.alto * s) / 2 };
      if (op.noche != null) p.momento = op.noche ? 'noche' : 'dia';
      if (op.noche != null && op.noche !== (g0.mom === 'noche')) zonas();
      exportando = true; expOp = op; dibujar();
    } finally {
      exportando = false; expOp = {}; cx2 = g0.cx2; W = g0.W; H = g0.H; dpr = g0.dpr; V = g0.V; K = g0.K; patron = g0.patron; off.width = g0.ow; off.height = g0.oh;
      if (p.momento !== g0.mom) { p.momento = g0.mom; zonas(); } pedir();
    }
    return t;
  }
  function miniPNG(maxBytes = 60000) { for (const sinFondo of [false, true]) { const u = imagen({ ancho: 320, alto: 200, margen: 8, nombres: false, sinFondo }).toDataURL('image/png'); if (u.length * 0.75 < maxBytes || sinFondo) return u; } }
  function miniatura() { const p = P().plano, t = document.createElement('canvas'), w = 320, h = 200; t.width = w; t.height = h; const g = t.getContext('2d');
    const s = Math.min((w - 16) / p.ancho, (h - 16) / p.alto), ox = (w - p.ancho * s) / 2, oy = (h - p.alto * s) / 2; g.fillStyle = K.lienzo; g.fillRect(0, 0, w, h);
    g.drawImage(canvas, (X(0)) * dpr, (Y(0)) * dpr, p.ancho * V.s * dpr, p.alto * V.s * dpr, ox, oy, p.ancho * s, p.alto * s); try { return t.toDataURL('image/jpeg', .7); } catch (e) { return null; } }

  tema();
  return { get tocada() { return tocada; }, pedir, ajustar, zoomEn, invalidar, setHerr, get herr() { return herr; }, get vista() { return V; }, set vista(v) { V = v; pedir(); }, tema, borrarSel, empujar, girar, duplicar, escapar, terminarPared,
    set espacio(v) { espacio = v; canvas.className = v ? 'c-mano' : herr === 'sel' ? '' : herr === 'mano' ? 'c-mano' : 'c-cruz'; }, get medida() { return medida; }, set medida(v) { medida = v; pedir(); },
    cobDe, centrarEn, verTodo, tiempos: TIEMPOS, ponerEn, imagen, miniPNG, copia, pegar, get cursorM() { return ultimoCursor; }, get fantasma() { return fantasma; }, set fantasma(v) { fantasma = v; pedir(); }, zonas: () => ZON, calcularZonas: zonas,
    nivelEn(c, x, y) { const v = COB.get(c.id); if (!v) return null; const nv = nivelCob(v.cob, x, y), q = [x, P().analisis, y]; return { nivel: nv, ppm: ppmEn(lenteDe(c), poseDe(c), q) }; }, imagenPNG, miniatura, programarResumen, aM, X, Y, mira, get ancho() { return W; }, get alto() { return H; } };
}
