/* Ondi Wifi · el lienzo: dibuja el plano, el mapa de calor, paredes, puertas, ventanas, zonas, APs y recorridos,
   y maneja las herramientas (como en un editor de planos: clic, arrastrar, rueda para acercar, espacio para mover). */
(function () {
'use strict';
const OW = window.OW = window.OW || {};
const D = window.OndiDatos, M = window.OndiModelo;
const $ = s => document.querySelector(s);
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const ESP = { durlock: .1, durlock2: .13, vidrio: .06, dvh: .08, lowe: .08, madera: .05, chapa: .05, ladrillo: .15, ladrillo2: .28, bloque: .15, hormigon: .15, armado: .2, metal: .08, estanteria: .5 };
let cv, g, dpr = 1, W = 0, H = 0, raf = 0, colores = {};

/* ---------- vista: metros ↔ pantalla ---------- */
OW.vista = () => { const E = OW.E, v = E.vistas[E.pisoId] || (E.vistas[E.pisoId] = { z: 0, ox: 0, oy: 0 }); if (!v.z) OW.ajustarVista(v); return v; };
OW.aPantalla = (x, y, v) => { v = v || OW.vista(); return [x * v.z + v.ox, y * v.z + v.oy]; };
OW.aMundo = (px, py, v) => { v = v || OW.vista(); return [(px - v.ox) / v.z, (py - v.oy) / v.z]; };
OW.limites = function (pi) { // lo que ocupa el piso: el plano (o el tamaño elegido) y todo lo dibujado
  pi = pi || OW.pisoActual(); let x1 = pi.plano ? pi.plano.w * pi.plano.escala : pi.ancho, y1 = pi.plano ? pi.plano.h * pi.plano.escala : pi.largo, x0 = 0, y0 = 0;
  const ver = (x, y) => { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); };
  for (const w of pi.paredes) { ver(...w.a); ver(...w.b); } for (const a of pi.aps) ver(a.x, a.y); for (const z of pi.zonas) for (const p of z.pts) ver(...p);
  return { x0, y0, x1, y1 };
};
OW.ajustarVista = function (v) {
  const E = OW.E; v = v || E.vistas[E.pisoId] || (E.vistas[E.pisoId] = {}); if (!W) medir();
  const L = OW.limites(), w = Math.max(1, L.x1 - L.x0), h = Math.max(1, L.y1 - L.y0), movil = W < 600;
  const gu = document.getElementById('guia'), izq = 16 + (gu && !gu.hidden && W > 900 ? 292 : 0), der = movil ? 56 : 60, arr = movil ? 54 : 18, aba = movil ? 80 : 140; // abajo queda lugar para la leyenda
  v.z = Math.min((W - izq - der) / w, (H - arr - aba) / h); if (!(v.z > 0)) v.z = 10;
  v.ox = izq + ((W - izq - der) - w * v.z) / 2 - L.x0 * v.z; v.oy = arr + ((H - arr - aba) - h * v.z) / 2 - L.y0 * v.z;
  OW.redibujar(); return v;
};
OW.zoomEn = function (f, px, py) { const v = OW.vista(); if (px == null) { px = W / 2; py = H / 2; } const z = clamp(v.z * f, .5, 800), k = z / v.z; v.ox = px - (px - v.ox) * k; v.oy = py - (py - v.oy) * k; v.z = z; OW.redibujar(); OW.pintarEstado && OW.pintarEstado(); };

function medir() { const r = cv.getBoundingClientRect(); dpr = Math.min(2, window.devicePixelRatio || 1); W = r.width; H = r.height;
  if (cv.width !== Math.round(W * dpr) || cv.height !== Math.round(H * dpr)) { cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); } }
OW.leerColores = function () { const s = getComputedStyle(document.documentElement), c = n => s.getPropertyValue(n).trim();
  colores = { mesa: c('--mesa'), papel: c('--papel'), ink: c('--ink'), muted: c('--muted'), line: c('--line2'), accent: '#0B5FFF', accentInk: c('--accent-ink'), panel: c('--panel'), oscuro: c('color-scheme') === 'dark' || document.documentElement.getAttribute('data-theme') === 'dark' || (!document.documentElement.getAttribute('data-theme') && matchMedia('(prefers-color-scheme: dark)').matches) }; OW.redibujar(); };
OW.redibujar = () => { if (!raf && cv) raf = requestAnimationFrame(() => { raf = 0; dibujar(); }); };

/* ---------- dibujar ---------- */
const NEG = new Map(); // planos en negativo para el modo noche (se arman una vez)
function planoNegativo(im) {
  let c = NEG.get(im); if (c) return c;
  c = document.createElement('canvas'); c.width = im.naturalWidth || im.width; c.height = im.naturalHeight || im.height; const x = c.getContext('2d'); x.drawImage(im, 0, 0);
  try { const d = x.getImageData(0, 0, c.width, c.height), p = d.data; for (let i = 0; i < p.length; i += 4) { const l = .299 * p[i] + .587 * p[i + 1] + .114 * p[i + 2], k = 255 - l; // grises invertidos, color conservado a medias
    p[i] = clamp(k + (p[i] - l) * .5, 0, 255); p[i + 1] = clamp(k + (p[i + 1] - l) * .5, 0, 255); p[i + 2] = clamp(k + (p[i + 2] - l) * .5, 0, 255); } x.putImageData(d, 0, 0); } catch (e) {}
  NEG.set(im, c); return c;
}
let familia = ''; const fuente = () => familia || (familia = getComputedStyle(document.body).fontFamily);
function etiqueta(x, y, texto, color, opc = {}) { // etiqueta de cable: blanca con la banda del color del hilo a la izquierda
  g.font = '600 11.5px ' + fuente(); const tw = g.measureText(texto).width, w = tw + 16, h = 19, x0 = opc.izq ? x : x - w / 2, y0 = y;
  g.save(); g.shadowColor = 'rgba(0,0,0,.28)'; g.shadowBlur = 4; g.shadowOffsetY = 1; g.fillStyle = opc.fondo || '#FFFFFF'; g.beginPath(); g.roundRect(x0, y0, w, h, 3); g.fill(); g.restore();
  if (color) { g.fillStyle = color; g.beginPath(); g.roundRect(x0, y0, 5, h, [3, 0, 0, 3]); g.fill(); }
  g.strokeStyle = 'rgba(0,0,0,.16)'; g.lineWidth = 1; g.beginPath(); g.roundRect(x0 + .5, y0 + .5, w - 1, h - 1, 3); g.stroke();
  g.fillStyle = opc.tinta || '#111417'; g.textBaseline = 'middle'; g.fillText(texto, x0 + 10, y0 + h / 2 + .5); return w;
}
function dibujar() {
  if (!cv) return; medir(); g = cv.getContext('2d'); g.setTransform(dpr, 0, 0, dpr, 0, 0);
  const E = OW.E, pi = OW.pisoActual(); if (!pi) return; const v = OW.vista(), P = (x, y) => [x * v.z + v.ox, y * v.z + v.oy];
  g.fillStyle = colores.mesa; g.fillRect(0, 0, W, H);
  const L = OW.limites(pi), [ax, ay] = P(L.x0, L.y0), [bx, by] = P(L.x1, L.y1);
  // el papel y el plano
  g.save(); g.shadowColor = 'rgba(0,0,0,.18)'; g.shadowBlur = 14; g.shadowOffsetY = 2; g.fillStyle = colores.papel; g.fillRect(ax, ay, bx - ax, by - ay); g.restore();
  const im = pi.plano && pi.plano.img && E.imgs[pi.plano.img];
  if (im && E.capas.plano) { const [px, py] = P(0, 0), pw = pi.plano.w * pi.plano.escala * v.z, ph = pi.plano.h * pi.plano.escala * v.z;
    g.globalAlpha = E.capas.opPlano; g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high'; g.drawImage(colores.oscuro && E.capas.negativo ? planoNegativo(im) : im, px, py, pw, ph); g.globalAlpha = 1; }
  else if (!im) { // papel cuadriculado: 1 m y 5 m
    g.save(); g.beginPath(); g.rect(ax, ay, bx - ax, by - ay); g.clip(); const paso = v.z * 1 >= 8 ? 1 : 5;
    for (let m = Math.ceil(L.x0 / paso) * paso; m <= L.x1; m += paso) { const [x] = P(m, 0); g.strokeStyle = colores.line; g.globalAlpha = m % 5 ? .18 : .4; g.beginPath(); g.moveTo(Math.round(x) + .5, ay); g.lineTo(Math.round(x) + .5, by); g.stroke(); }
    for (let m = Math.ceil(L.y0 / paso) * paso; m <= L.y1; m += paso) { const [, y] = P(0, m); g.strokeStyle = colores.line; g.globalAlpha = m % 5 ? .18 : .4; g.beginPath(); g.moveTo(ax, Math.round(y) + .5); g.lineTo(bx, Math.round(y) + .5); g.stroke(); }
    g.restore(); g.globalAlpha = 1; }
  // el mapa de calor
  const C = OW.calor;
  if (C && C.img && C.piso === pi.id && E.capas.calor) { const [cx, cy] = P(C.rej.x0, C.rej.y0); g.save(); g.beginPath(); g.rect(ax, ay, bx - ax, by - ay); g.clip();
    g.globalAlpha = E.capas.opCalor; g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high'; g.drawImage(C.img, cx, cy, C.rej.nx * C.rej.res * v.z, C.rej.ny * C.rej.res * v.z); g.restore(); g.globalAlpha = 1;
    if (C.iso && C.iso.length && E.capas.requisito) { g.save(); g.beginPath();
      for (const l of C.iso) { const [x0, y0] = P(l[0][0], l[0][1]); g.moveTo(x0, y0); for (let i = 1; i < l.length; i++) { const [x, y] = P(l[i][0], l[i][1]); g.lineTo(x, y); } }
      g.strokeStyle = 'rgba(255,255,255,.75)'; g.lineWidth = 3.4; g.stroke(); g.strokeStyle = '#14171A'; g.lineWidth = 1.6; g.setLineDash([6, 4]); g.stroke(); g.restore(); } }
  // zonas
  const rotulosZona = []; // los nombres de las zonas van después de paredes y recorridos, para que nada los cruce
  if (E.capas.zonas) for (const z of pi.zonas) { if (z.pts.length < 2) continue; const sel = E.sel && E.sel.k === 'zona' && E.sel.id === z.id;
    g.beginPath(); z.pts.forEach((p, i) => { const [x, y] = P(p[0], p[1]); i ? g.lineTo(x, y) : g.moveTo(x, y); }); g.closePath();
    g.fillStyle = 'rgba(11,95,255,.05)'; g.fill(); g.save(); g.setLineDash(sel ? [] : [7, 5]); g.strokeStyle = sel ? '#0B5FFF' : (colores.oscuro ? 'rgba(141,178,255,.7)' : 'rgba(11,95,255,.6)'); g.lineWidth = sel ? 2.2 : 1.6; g.stroke(); g.restore();
    if (E.capas.etiquetas) rotulosZona.push(() => { // arriba a la izquierda de la zona, adentro (el centro suele tener un AP)
      let q = z.pts[0]; for (const p of z.pts) if (p[1] < q[1] - .01 || (Math.abs(p[1] - q[1]) < .01 && p[0] < q[0])) q = p; const [lx, ly] = P(q[0], q[1]);
      const cu = OW.cumplimiento && OW.cumplimiento[z.id], req = OW.req(z.req), pc = cu != null ? Math.round(cu * 100) + ' %' : ''; let txt = z.nombre + ' · ' + OW.reqNombre(req);
      g.font = '600 11.5px ' + fuente(); let tw = g.measureText(txt).width; const pw = pc ? g.measureText(pc).width + 12 : 0, x0 = lx + 6, y0 = ly + 6;
      let zx1 = -Infinity; for (const p of z.pts) zx1 = Math.max(zx1, p[0] * v.z + v.ox); if (x0 + tw + 14 + pw > zx1 - 4) { txt = z.nombre; tw = g.measureText(txt).width; } const entra = x0 + tw + 14 + pw <= zx1 - 4;
      if (entra) { g.fillStyle = colores.oscuro ? 'rgba(20,23,26,.88)' : 'rgba(255,255,255,.92)'; g.beginPath(); g.roundRect(x0, y0, tw + 14 + pw, 21, 4); g.fill();
      g.fillStyle = colores.ink; g.textBaseline = 'middle'; g.fillText(txt, x0 + 7, y0 + 11); }
      if (pc && entra) { const c = cu >= .95 ? '#18A957' : cu >= .8 ? '#E0A800' : '#E5383B'; g.fillStyle = c; g.beginPath(); g.roundRect(x0 + tw + 12, y0 + 3, pw - 2, 15, 3); g.fill(); g.fillStyle = cu >= .8 && cu < .95 ? '#14171A' : '#FFFFFF'; g.fillText(pc, x0 + tw + 17, y0 + 11); } });
    if (sel) for (const p of z.pts) { const [x, y] = P(p[0], p[1]); manija(x, y); } }
  // paredes
  g.lineCap = 'round'; g.lineJoin = 'round';
  if (E.capas.paredes) for (const w of pi.paredes) { const [x1, y1] = P(...w.a), [x2, y2] = P(...w.b), m = D.MATERIALES[w.m] || D.MATERIALES.ladrillo, sel = OW.paredElegida(w.id), ancho = clamp((ESP[w.m] || .15) * v.z, 2, 12);
    if (sel) { g.strokeStyle = 'rgba(11,95,255,.35)'; g.lineWidth = ancho + 8; g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.stroke(); }
    g.strokeStyle = m.c; g.lineWidth = ancho; g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.stroke();
    if (w.m === 'estanteria' && ancho > 6) { g.save(); g.strokeStyle = 'rgba(255,255,255,.35)'; g.lineWidth = 1; g.setLineDash([3, 3]); g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.stroke(); g.restore(); } }
  // las paredes encontradas en el plano, punteadas con el color del material de su grupo (todavía no son paredes)
  const PR = E.propuesta && E.propuesta.piso === pi.id ? E.propuesta : null;
  if (PR) { g.save(); g.lineCap = 'butt';
    for (const p of PR.paredes) { const [x1, y1] = P(...p.a), [x2, y2] = P(...p.b), m = D.MATERIALES[PR.grupos[p.g].m] || D.MATERIALES.ladrillo; g.strokeStyle = colores.oscuro ? 'rgba(0,0,0,.6)' : 'rgba(255,255,255,.85)'; g.lineWidth = clamp(p.esp * v.z, 3, 12) + 3; g.setLineDash([]); g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.stroke();
      g.strokeStyle = m.c; g.lineWidth = clamp(p.esp * v.z, 3, 12); g.setLineDash([9, 5]); g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.stroke(); }
    if (PR.conPuertas) for (const q of PR.puertas) { const [x1, y1] = P(...q.a), [x2, y2] = P(...q.b); g.setLineDash([2, 3]); g.strokeStyle = '#0B5FFF'; g.lineWidth = 2.5; g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.stroke(); g.setLineDash([]); g.fillStyle = '#0B5FFF'; for (const [a, b] of [[x1, y1], [x2, y2]]) { g.beginPath(); g.arc(a, b, 3, 0, 7); g.fill(); } }
    g.restore(); }
  // puertas y ventanas: un hueco en la pared con su símbolo
  if (E.capas.aberturas) for (const o of pi.aberturas) { const [x1, y1] = P(...o.a), [x2, y2] = P(...o.b), m = D.MATERIALES[o.m] || D.MATERIALES.madera, sel = E.sel && E.sel.k === 'abertura' && E.sel.id === o.id;
    const dx = x2 - x1, dy = y2 - y1, l = Math.hypot(dx, dy) || 1, nx = -dy / l, ny = dx / l, a = clamp(.16 * v.z, 4, 14);
    g.lineCap = 'butt'; g.strokeStyle = colores.papel; g.lineWidth = a + 2; g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.stroke();
    if (o.tipo === 'ventana') { g.strokeStyle = m.c; g.lineWidth = 1.6; for (const s of [-.28, .28]) { g.beginPath(); g.moveTo(x1 + nx * a * s, y1 + ny * a * s); g.lineTo(x2 + nx * a * s, y2 + ny * a * s); g.stroke(); } }
    else { g.strokeStyle = m.c; g.lineWidth = 2; g.beginPath(); g.moveTo(x1, y1); g.lineTo(x1 + nx * l * .92, y1 + ny * l * .92); g.stroke(); g.save(); g.setLineDash([3, 3]); g.lineWidth = 1.2; g.beginPath();
      const a0 = Math.atan2(dy, dx), a1 = Math.atan2(ny, nx); g.arc(x1, y1, l, a0, a1, ((a1 - a0 + Math.PI * 3) % (Math.PI * 2)) - Math.PI < 0); g.stroke(); g.restore(); }
    g.lineCap = 'round'; if (sel) { g.strokeStyle = 'rgba(11,95,255,.55)'; g.lineWidth = a + 6; g.globalAlpha = .6; g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.stroke(); g.globalAlpha = 1; manija(x1, y1); manija(x2, y2); } }
  if (E.sel && E.sel.k === 'pared') { const w = pi.paredes.find(x => x.id === E.sel.id); if (w) { manija(...P(...w.a)); manija(...P(...w.b)); } }
  // recorridos medidos
  if (E.capas.rutas) { for (const ru of pi.rutas) dibujarRuta(ru, P, E.sel && E.sel.k === 'ruta' && E.sel.id === ru.id); if (OW.C.activo && OW.C.ruta) dibujarRuta(OW.C.ruta, P, true, true); }
  rotulosZona.forEach(f => f());
  // los APs que se oyeron al medir, donde se oyeron más fuerte
  if (E.capas.medidos && OW.medGrupos) for (const gr of OW.medGrupos) { if (!gr.pos) continue; const [x, y] = P(gr.pos[0], gr.pos[1]);
    g.save(); g.translate(x, y); g.rotate(Math.PI / 4); g.fillStyle = colores.papel; g.strokeStyle = gr.color || colores.ink; g.lineWidth = 2.5; g.beginPath(); g.rect(-6, -6, 12, 12); g.fill(); g.stroke(); g.restore();
    if (E.capas.etiquetas) etiqueta(x + 11, y - 9, (gr.ap ? gr.nombre + ' (' + (OW.t ? OW.t('medido') : 'medido') + ')' : gr.ssid || 'AP') + ' · ' + gr.canal, gr.color, { izq: true }); }
  // access points
  if (E.capas.aps) { const banda = E.p.ajustes.banda;
    pi.aps.forEach((a, i) => { const [x, y] = P(a.x, a.y), sel = E.sel && E.sel.k === 'ap' && E.sel.id === a.id, col = D.HILOS[i % 12][1], R = M.radio(OW.apCalc ? OW.apCalc(a) : a, banda);
      if (sel) { g.fillStyle = 'rgba(11,95,255,.2)'; g.beginPath(); g.arc(x, y, 20, 0, 7); g.fill(); }
      if (R && R.sec) { // antena direccional: el haz (su apertura) hacia donde apunta; elegido, con la manija para girarlo
        const ang = (R.sec.rumbo - 90) * Math.PI / 180, ab = Math.min(170, R.sec.haz) * Math.PI / 360, L = sel ? 62 : 46;
        g.save(); g.beginPath(); g.moveTo(x, y); g.arc(x, y, L, ang - ab, ang + ab); g.closePath(); const gr = g.createRadialGradient(x, y, 6, x, y, L); gr.addColorStop(0, col + '99'); gr.addColorStop(1, col + '14');
        g.fillStyle = gr; g.fill(); g.strokeStyle = col; g.globalAlpha = .7; g.lineWidth = 1.2; g.setLineDash([3, 3]); g.stroke(); g.restore();
        if (sel) { const hx = x + Math.cos(ang) * L, hy = y + Math.sin(ang) * L; g.strokeStyle = '#0B5FFF'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(x, y); g.lineTo(hx, hy); g.stroke(); g.fillStyle = '#FFFFFF'; g.beginPath(); g.arc(hx, hy, 6, 0, 7); g.fill(); g.lineWidth = 2; g.stroke(); } }
      g.save(); g.shadowColor = 'rgba(0,0,0,.35)'; g.shadowBlur = 6; g.shadowOffsetY = 1.5; g.fillStyle = '#FFFFFF'; g.beginPath(); g.arc(x, y, 11, 0, 7); g.fill(); g.restore();
      g.lineWidth = 3.4; g.strokeStyle = R ? col : '#9AA3AA'; g.beginPath(); g.arc(x, y, 9.2, 0, 7); g.stroke(); if (i % 12 === 5) { g.lineWidth = 1; g.strokeStyle = '#9AA3AA'; g.beginPath(); g.arc(x, y, 11, 0, 7); g.stroke(); }
      g.fillStyle = R ? '#14171A' : '#9AA3AA'; g.beginPath(); g.arc(x, y, 2.6, 0, 7); g.fill();
      if (sel) { g.strokeStyle = '#0B5FFF'; g.lineWidth = 2; g.beginPath(); g.arc(x, y, 14, 0, 7); g.stroke(); }
      if (E.capas.etiquetas) { const c = R && R.canal ? ' · ' + R.canal : R ? '' : ' · sin ' + D.BANDAS[banda].corto, chico = v.z < 14 || W < 600;
        etiqueta(x, R && R.sec && Math.cos(R.sec.rumbo * Math.PI / 180) < -.3 ? y - 34 : y + 15, (chico ? String(i + 1) : (a.nombre || 'AP ' + (i + 1))) + (chico ? '' : c), col); } }); }
  // el rack o switch de donde salen los cables (para la lista de materiales)
  if (E.p.rack && E.p.rack.piso === pi.id) { const [x, y] = P(E.p.rack.x, E.p.rack.y); g.save(); g.fillStyle = '#2B3036'; g.strokeStyle = '#FFFFFF'; g.lineWidth = 2; g.beginPath(); g.roundRect(x - 9, y - 11, 18, 22, 3); g.fill(); g.stroke();
    g.strokeStyle = '#8DB2FF'; g.lineWidth = 1.5; for (const dy of [-5, 0, 5]) { g.beginPath(); g.moveTo(x - 5, y + dy); g.lineTo(x + 5, y + dy); g.stroke(); } g.restore();
    if (E.capas.etiquetas) etiqueta(x, y + 15, 'Rack', '#2B3036'); }
  // lo que se está dibujando
  const dib = E.dib;
  if (dib && dib.pts.length) { const pts = dib.cursor ? dib.pts.concat([dib.cursor]) : dib.pts; g.save(); g.setLineDash([6, 4]); g.lineWidth = dib.tipo === 'pared' ? 3 : 2;
    g.strokeStyle = dib.tipo === 'pared' ? ((D.MATERIALES[E.mat] || {}).c || '#0B5FFF') : '#0B5FFF'; g.beginPath(); pts.forEach((p, i) => { const [x, y] = P(p[0], p[1]); i ? g.lineTo(x, y) : g.moveTo(x, y); });
    if ((dib.tipo === 'zona' || dib.tipo === 'pared') && dib.rect) g.closePath(); g.stroke(); g.restore();
    for (const p of dib.pts) { const [x, y] = P(p[0], p[1]); g.fillStyle = '#0B5FFF'; g.beginPath(); g.arc(x, y, 3.5, 0, 7); g.fill(); }
    if (dib.cursor && dib.pts.length) { const a = dib.pts[dib.pts.length - 1], b = dib.cursor, m = Math.hypot(b[0] - a[0], b[1] - a[1]); if (m > .05 && dib.tipo !== 'zona') { const [x, y] = P(b[0], b[1]); etiqueta(x + 12, y - 24, (dib.largo ? dib.largo.replace('.', ',') + '▏ m' : OW.fmt(m, m < 10 ? 2 : 1) + ' m'), null, { izq: true, fondo: '#16191C', tinta: '#F1F3F4' }); } }
    if (dib.tipo === 'pared' && dib.rect && dib.pts.length === 4) { const [p0, , p2] = dib.pts, [x, y] = P(p2[0], p2[1]); etiqueta(x + 12, y - 24, OW.fmt(Math.abs(p2[0] - p0[0]), 2) + ' × ' + OW.fmt(Math.abs(p2[1] - p0[1]), 2) + ' m', null, { izq: true, fondo: '#16191C', tinta: '#F1F3F4' }); } }
  if (E.iman) { const [x, y] = P(E.iman[0], E.iman[1]); g.strokeStyle = '#0B5FFF'; g.lineWidth = 2; g.beginPath(); g.arc(x, y, 7, 0, 7); g.stroke(); }
  // guías: alineado con la punta de otra pared (en horizontal o vertical)
  if (E.guias && E.guias.length && E.dib) { g.save(); g.strokeStyle = 'rgba(11,95,255,.7)'; g.lineWidth = 1; g.setLineDash([4, 4]);
    for (const [a, b] of E.guias) { const [x1, y1] = P(a[0], a[1]), [x2, y2] = P(b[0], b[1]); g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.stroke(); } g.restore(); }
  // la caja para elegir varias paredes (Mayús + arrastrar)
  if (E.caja) { const [x1, y1] = P(E.caja[0][0], E.caja[0][1]), [x2, y2] = P(E.caja[1][0], E.caja[1][1]); g.save(); g.fillStyle = 'rgba(11,95,255,.08)'; g.strokeStyle = '#0B5FFF'; g.lineWidth = 1; g.setLineDash([5, 3]);
    g.fillRect(Math.min(x1, x2), Math.min(y1, y2), Math.abs(x2 - x1), Math.abs(y2 - y1)); g.strokeRect(Math.min(x1, x2) + .5, Math.min(y1, y2) + .5, Math.abs(x2 - x1), Math.abs(y2 - y1)); g.restore(); }
  // escala gráfica
  // en el celular la leyenda ocupa casi todo el ancho de abajo: la escala va justo arriba de ella
  const ley = W < 600 && cv.isConnected && document.getElementById('leyenda'), hLey = ley && !ley.hidden && !ley.classList.contains('tapada') ? ley.offsetHeight + 8 : 0;
  const pasos = [.5, 1, 2, 5, 10, 20, 50, 100, 200], m = pasos.find(s => s * v.z >= 70) || 200, sx = W - 18 - m * v.z, sy = H - (hLey ? hLey + 14 : 22);
  if (OW._sinEscala) return;
  g.strokeStyle = colores.ink; g.fillStyle = colores.ink; g.lineWidth = 2; g.beginPath(); g.moveTo(sx, sy - 5); g.lineTo(sx, sy); g.lineTo(sx + m * v.z, sy); g.lineTo(sx + m * v.z, sy - 5); g.stroke();
  g.font = '600 11.5px ' + fuente(); g.textAlign = 'right'; g.textBaseline = 'alphabetic'; g.fillText(OW.fmt(m, m < 1 ? 1 : 0) + ' m', sx - 6, sy + 1); g.textAlign = 'start';
}
function manija(x, y) { g.fillStyle = '#FFFFFF'; g.strokeStyle = '#0B5FFF'; g.lineWidth = 2; g.beginPath(); g.rect(x - 4.5, y - 4.5, 9, 9); g.fill(); g.stroke(); }
function dibujarRuta(ru, P, sel, vivo) {
  const m = ru.marcas; if (!m || !m.length) return;
  if (ru.tipo === 'punto') { for (const q of m) { const [x, y] = P(q.x, q.y); g.fillStyle = sel ? '#0B5FFF' : colores.ink; g.beginPath(); g.arc(x, y, sel ? 6 : 4.5, 0, 7); g.fill(); g.strokeStyle = '#FFFFFF'; g.lineWidth = 2; g.stroke(); } return; }
  g.save(); g.strokeStyle = sel ? '#0B5FFF' : colores.ink; g.globalAlpha = sel ? .9 : .55; g.lineWidth = sel ? 2.4 : 1.6; g.setLineDash([2, 4]); g.beginPath();
  m.forEach((q, i) => { const [x, y] = P(q.x, q.y); i && !q.corte ? g.lineTo(x, y) : g.moveTo(x, y); }); g.stroke(); g.restore();
  if (sel || vivo) { // las lecturas sobre el recorrido, con el color de su señal
    const d = vivo ? OW.C.datos : OW.E.rutas[ru.id]; if (d) { const lista = OW.posicionar(ru, d.enlace && d.enlace.length ? d.enlace : d.obs);
      for (const o of lista) { const [x, y] = P(o.x, o.y), c = OW.colorSenal(o.r); g.fillStyle = 'rgb(' + c.join(',') + ')'; g.beginPath(); g.arc(x, y, 3.2, 0, 7); g.fill(); } } }
  m.forEach((q, i) => { if (i && i < m.length - 1 && !sel && !vivo) return; const [x, y] = P(q.x, q.y); g.fillStyle = '#FFFFFF'; g.strokeStyle = sel || vivo ? '#0B5FFF' : colores.ink; g.lineWidth = 2; g.beginPath(); g.arc(x, y, i === 0 ? 5 : 3.5, 0, 7); g.fill(); g.stroke(); });
  if (vivo) { const q = m[m.length - 1], [x, y] = P(q.x, q.y); g.fillStyle = 'rgba(11,95,255,.22)'; g.beginPath(); g.arc(x, y, 14 + 4 * Math.sin(Date.now() / 220), 0, 7); g.fill(); g.fillStyle = '#0B5FFF'; g.beginPath(); g.arc(x, y, 6, 0, 7); g.fill(); OW.redibujar(); }
}

/* ---------- qué hay bajo el puntero ---------- */
function tocar(px, py) {
  const E = OW.E, pi = OW.pisoActual(), v = OW.vista(), P = (x, y) => [x * v.z + v.ox, y * v.z + v.oy], d2 = (x, y) => Math.hypot(px - x, py - y);
  // las manijas de lo elegido
  if (E.sel) {
    if (E.sel.k === 'pared') { const w = pi.paredes.find(x => x.id === E.sel.id); if (w) for (const k of ['a', 'b']) if (d2(...P(...w[k])) < 10) return { k: 'pared', id: w.id, punta: k }; }
    if (E.sel.k === 'abertura') { const o = pi.aberturas.find(x => x.id === E.sel.id); if (o) for (const k of ['a', 'b']) if (d2(...P(...o[k])) < 10) return { k: 'abertura', id: o.id, punta: k }; }
    if (E.sel.k === 'zona') { const z = pi.zonas.find(x => x.id === E.sel.id); if (z) for (let i = 0; i < z.pts.length; i++) if (d2(...P(...z.pts[i])) < 10) return { k: 'zona', id: z.id, vert: i }; }
    if (E.sel.k === 'ap') { const a = pi.aps.find(x => x.id === E.sel.id), R = a && M.radio(OW.apCalc ? OW.apCalc(a) : a, E.p.ajustes.banda); if (R && R.sec) { const ang = (R.sec.rumbo - 90) * Math.PI / 180, [x, y] = P(a.x, a.y); if (d2(x + Math.cos(ang) * 62, y + Math.sin(ang) * 62) < 11) return { k: 'ap', id: a.id, giro: true }; } }
  }
  if (E.capas.aps) for (let i = pi.aps.length - 1; i >= 0; i--) { const a = pi.aps[i]; if (d2(...P(a.x, a.y)) < 15) return { k: 'ap', id: a.id }; }
  if (E.capas.aberturas) for (const o of pi.aberturas) { const [x1, y1] = P(...o.a), [x2, y2] = P(...o.b); if (M.distSeg(px, py, x1, y1, x2, y2) < 8) return { k: 'abertura', id: o.id }; }
  if (E.capas.paredes) { let mej = null, md = 9; for (const w of pi.paredes) { const [x1, y1] = P(...w.a), [x2, y2] = P(...w.b), d = M.distSeg(px, py, x1, y1, x2, y2) - clamp((ESP[w.m] || .15) * v.z, 2, 12) / 2; if (d < md) { md = d; mej = w; } } if (mej) return { k: 'pared', id: mej.id }; }
  if (E.capas.rutas) for (const ru of pi.rutas) { for (let i = 0; i < ru.marcas.length; i++) { const q = ru.marcas[i], [x, y] = P(q.x, q.y); if (d2(x, y) < 8) return { k: 'ruta', id: ru.id, marca: i };
      if (i && !q.corte && ru.tipo === 'caminar') { const [xa, ya] = P(ru.marcas[i - 1].x, ru.marcas[i - 1].y); if (M.distSeg(px, py, xa, ya, x, y) < 5) return { k: 'ruta', id: ru.id }; } } }
  if (E.capas.zonas) { const [x, y] = OW.aMundo(px, py); for (let i = pi.zonas.length - 1; i >= 0; i--) if (M.dentro(pi.zonas[i].pts, x, y)) return { k: 'zona', id: pi.zonas[i].id }; }
  return null;
}
OW.tocar = tocar;

/* ---------- imán: puntas de paredes, la línea de una pared y ángulos de 45° ---------- */
function iman(p, desde, forzar, ign) {
  const E = OW.E, pi = OW.pisoActual(), v = OW.vista(), tol = 10 / v.z; let mej = null, md = tol; E.guias = null;
  const salta = q => ign && ign.punto && Math.hypot(q[0] - ign.punto[0], q[1] - ign.punto[1]) < .01;
  for (const w of pi.paredes) for (const q of [w.a, w.b]) { if (salta(q)) continue; const d = Math.hypot(q[0] - p[0], q[1] - p[1]); if (d < md) { md = d; mej = [q[0], q[1]]; } }
  for (const o of pi.aberturas) for (const q of [o.a, o.b]) { const d = Math.hypot(q[0] - p[0], q[1] - p[1]); if (d < md) { md = d; mej = [q[0], q[1]]; } }
  // el primer punto del trazo que se está dibujando (para cerrar la habitación)
  const d0 = E.dib && E.dib.tipo === 'pared' && E.dib.pts.length > 2 ? E.dib.pts[0] : null; if (d0 && Math.hypot(d0[0] - p[0], d0[1] - p[1]) < md) mej = [d0[0], d0[1]];
  if (mej) { E.iman = mej; return mej; }
  let x = p[0], y = p[1], recto = 0; // recto: 1 si quedó horizontal, 2 si vertical
  if (desde) { const dx = x - desde[0], dy = y - desde[1], r = Math.hypot(dx, dy), ang = Math.atan2(dy, dx), s = Math.round(ang / (Math.PI / 4)) * Math.PI / 4;
    if (forzar || Math.abs(ang - s) < .1) { x = desde[0] + Math.cos(s) * r; y = desde[1] + Math.sin(s) * r; const k = ((Math.round(s / (Math.PI / 4)) % 4) + 4) % 4; recto = k === 0 ? 1 : k === 2 ? 2 : 3; } }
  // alineado con la punta de otra pared: en horizontal se ajusta el largo (x), en vertical el alto (y)
  if (desde && recto !== 3 || !desde) { const ptas = []; for (const w of pi.paredes) ptas.push(w.a, w.b); if (E.dib && E.dib.pts) ptas.push(...E.dib.pts.slice(0, -1));
    let bx = null, by = null, mx = 8 / v.z, my = 8 / v.z;
    for (const q of ptas) { if (salta(q)) continue; if (recto !== 2 && Math.abs(q[0] - x) < mx) { mx = Math.abs(q[0] - x); bx = q; } if (recto !== 1 && Math.abs(q[1] - y) < my) { my = Math.abs(q[1] - y); by = q; } }
    if (bx && !(recto === 1 && Math.abs(bx[0] - (desde ? desde[0] : x)) < 1e-6)) { x = bx[0]; (E.guias = E.guias || []).push([bx, [x, y]]); }
    if (by && !(recto === 2 && Math.abs(by[1] - (desde ? desde[1] : y)) < 1e-6)) { y = by[1]; (E.guias = E.guias || []).push([by, [x, y]]); }
    if (E.guias) for (const gq of E.guias) gq[1] = [x, y]; }
  // sobre la línea de una pared (una T)
  for (const w of pi.paredes) { if (ign && ign.pared === w.id) continue; const dx = w.b[0] - w.a[0], dy = w.b[1] - w.a[1], l2 = dx * dx + dy * dy; if (!l2) continue; const t = ((x - w.a[0]) * dx + (y - w.a[1]) * dy) / l2; if (t <= 0 || t >= 1) continue;
    const qx = w.a[0] + t * dx, qy = w.a[1] + t * dy; if (Math.hypot(qx - x, qy - y) < 6 / v.z) { E.iman = [qx, qy]; return [qx, qy]; } }
  E.iman = null; return [x, y];
}

/* ---------- manejo del puntero ---------- */
OW.lienzoIniciar = function () {
  cv = $('#cv'); const caja = $('#lienzo'); OW.leerColores(); medir();
  new ResizeObserver(() => { const v = OW.E.vistas[OW.E.pisoId], w0 = W, h0 = H; medir(); if (v && v.z && w0) { v.ox += (W - w0) / 2; v.oy += (H - h0) / 2; } OW.redibujar(); }).observe(caja);
  const ptr = new Map(); let arr = null, pinza = null, espacio = false, ultimoClic = 0, ultimoPunto = null;
  const pos = e => { const r = cv.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
  const cursor = c => { if (caja.dataset.cursor !== c) caja.dataset.cursor = c; };
  OW.espacio = v => { espacio = v; cursor(v ? 'mano' : ''); };
  // con el dedo: la lupa muestra el punto exacto; lo que se pone con un toque queda donde se suelta (una pared sigue desde su primera esquina)
  const lupa = window.OndiLupa ? OndiLupa(cv) : { ver() {}, fuera() {} }, AL_SOLTAR = h => ['escala', 'ap', 'rack', 'punto'].includes(h) || h === 'pared' && OW.E.trazo !== 'rect' && !!OW.E.dib; let apoyo = null;
  const baja = (e, suelta) => {
    if (e.pointerType === 'touch' && !suelta) { apoyo = null; lupa.fuera(); }
    if (e.button === 2) return; cv.focus({ preventScroll: true }); cv.setPointerCapture(e.pointerId); if (!suelta) ptr.set(e.pointerId, pos(e)); OW.ocultarPuntero && OW.ocultarPuntero();
    if (ptr.size === 2) { const [a, b] = [...ptr.values()], v = OW.vista(); pinza = { d: Math.hypot(a[0] - b[0], a[1] - b[1]), z: v.z, ox: v.ox, oy: v.oy, c: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2] }; arr = null; return; }
    const E = OW.E, [px, py] = pos(e), w = OW.aMundo(px, py), herr = E.herr, v = OW.vista();
    if (e.pointerType === 'touch' && !suelta && AL_SOLTAR(herr) && !(herr === 'ap' && (tocar(px, py) || {}).k === 'ap')) { apoyo = e.pointerId; lupa.ver(px, py); return; }
    const doble = Date.now() - ultimoClic < 350 && ultimoPunto && Math.hypot(ultimoPunto[0] - px, ultimoPunto[1] - py) < 8; ultimoClic = Date.now(); ultimoPunto = [px, py];
    if (e.button === 1 || espacio || herr === 'mano') { arr = { k: 'mover', d0: [px, py], o0: [v.ox, v.oy] }; cursor('arrastra'); return; }
    if (herr === 'pared' && E.trazo === 'rect') { // habitación: dos esquinas (clic y clic, o arrastrar)
      const p = iman(w, null, false);
      if (E.dib && E.dib.rect && E.dib.p0) { OW.agregarRect(E.dib.p0, p); E.dib = null; E.iman = null; OW.redibujar(); OW.pintarCartel(); return; }
      E.dib = { tipo: 'pared', rect: true, p0: p, pts: [p, p, p, p] }; arr = { k: 'paredRect', d0: [px, py], p0: p }; OW.redibujar(); OW.pintarCartel(); return; }
    if (herr === 'pared') { const p = iman(w, E.dib && E.dib.pts.length ? E.dib.pts[E.dib.pts.length - 1] : null, e.shiftKey);
      if (doble && E.dib) { OW.terminarDibujo(); return; }
      if (!E.dib) E.dib = { tipo: 'pared', pts: [p], cursor: p }; else { const a = E.dib.pts[E.dib.pts.length - 1]; if (Math.hypot(p[0] - a[0], p[1] - a[1]) > .05) { OW.agregarPared(a, p); E.dib.pts.push(p); E.dib.largo = '';
        // tocar el punto donde empezó cierra la habitación y termina el trazo
        const p0 = E.dib.pts[0]; if (E.dib.pts.length > 3 && Math.hypot(p[0] - p0[0], p[1] - p0[1]) < 1e-6) { OW.terminarDibujo(); OW.toast('Habitación cerrada.'); return; } } }
      arr = { k: 'pared', d0: [px, py] }; OW.redibujar(); OW.pintarCartel(); return; }
    if (herr === 'zona') { const p = iman(w, null, false);
      if (E.dib && E.dib.pts.length >= 3) { const [fx, fy] = OW.aPantalla(...E.dib.pts[0]); if (Math.hypot(fx - px, fy - py) < 10 || doble) { OW.terminarDibujo(); return; } }
      if (!E.dib) E.dib = { tipo: 'zona', pts: [p], cursor: p }; else E.dib.pts.push(p);
      arr = { k: 'zona', d0: [px, py], p0: p }; OW.redibujar(); return; }
    if (herr === 'escala') { const p = iman(w, E.dib && E.dib.pts[0], e.shiftKey); if (!E.dib) { E.dib = { tipo: 'escala', pts: [p], cursor: p }; } else { E.dib.pts = [E.dib.pts[0], p]; E.dib.cursor = null; OW.pedirEscala(); } OW.redibujar(); return; }
    if (herr === 'puerta' || herr === 'ventana') { if (OW.ponerAbertura(herr, w)) return; arr = { k: 'abertura', p0: iman(w), tipo: herr }; E.dib = { tipo: 'abertura', pts: [arr.p0], cursor: arr.p0 }; return; }
    if (herr === 'caminar') { if (OW.C.activo && OW.C.tipo === 'caminar') OW.marcarCamino(...dentro(w)); else OW.empezarCaminar(...dentro(w)); return; }
    if (herr === 'punto') { OW.medirPunto(...dentro(w)); return; }
    if (herr === 'rack') { OW.ponerRack(...dentro(w)); return; }
    const t = tocar(px, py);
    if (herr === 'ap' && (!t || t.k !== 'ap')) { OW.agregarAP(...dentro(w)); return; }
    // Mayús + clic en una pared: la suma o la saca de las elegidas (para cambiarles el material a todas juntas)
    if (t && t.k === 'pared' && !t.punta && e.shiftKey) { OW.sumarPared(t.id); return; }
    if (t && E.sel && E.sel.k === 'varias' && t.k === 'pared' && E.sel.ids.includes(t.id)) { arr = { k: 'arrastrar', t: { k: 'varias', ids: E.sel.ids.slice() }, d0: [px, py], w0: w, movio: false, foto: null }; return; }
    if (t) { OW.elegir({ k: t.k, id: t.id }); arr = { k: 'arrastrar', t, d0: [px, py], w0: w, movio: false, foto: null }; return; }
    // Mayús + arrastrar en un lugar vacío: una caja que elige las paredes que quedan adentro
    if (e.shiftKey) { arr = { k: 'caja', d0: [px, py], w0: w }; E.caja = [w, w]; return; }
    OW.elegir(null); arr = { k: 'mover', d0: [px, py], o0: [v.ox, v.oy], vacio: true }; cursor('arrastra');
  };
  cv.addEventListener('pointerdown', e => baja(e));
  cv.addEventListener('pointermove', e => {
    const [px, py] = pos(e); if (ptr.has(e.pointerId)) ptr.set(e.pointerId, [px, py]);
    const E = OW.E, v = OW.vista();
    if (pinza && ptr.size === 2) { const [a, b] = [...ptr.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]), z = clamp(pinza.z * d / pinza.d, .5, 800), f = z / pinza.z, c = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
      v.z = z; v.ox = c[0] - (pinza.c[0] - pinza.ox) * f; v.oy = c[1] - (pinza.c[1] - pinza.oy) * f; OW.redibujar(); OW.pintarEstado(); return; }
    const w = OW.aMundo(px, py);
    if (apoyo === e.pointerId || e.pointerType === 'touch' && arr && arr.k !== 'mover') lupa.ver(px, py);
    if (arr && arr.k === 'mover') { v.ox = arr.o0[0] + px - arr.d0[0]; v.oy = arr.o0[1] + py - arr.d0[1]; OW.redibujar(); return; }
    if (arr && arr.k === 'arrastrar') { if (!arr.movio && Math.hypot(px - arr.d0[0], py - arr.d0[1]) < 4) return; if (!arr.movio) { arr.movio = true; arr.foto = OW.foto(); } OW.arrastrar(arr.t, arr.w0, w, e.shiftKey); arr.w0 = w; cursor('mueve'); return; }
    if (arr && arr.k === 'zona' && E.dib && E.dib.pts.length === 1 && Math.hypot(px - arr.d0[0], py - arr.d0[1]) > 6) { const p0 = arr.p0, p1 = iman(w); E.dib.rect = true; E.dib.cursor = null;
      E.dib.pts = [p0, [p1[0], p0[1]], p1, [p0[0], p1[1]]]; arr.k = 'rect'; OW.redibujar(); return; }
    if (arr && arr.k === 'rect') { const p0 = arr.p0, p1 = iman(w); E.dib.pts = [p0, [p1[0], p0[1]], p1, [p0[0], p1[1]]]; OW.redibujar(); return; }
    if (arr && arr.k === 'abertura') { E.dib.cursor = iman(w, arr.p0, e.shiftKey); OW.redibujar(); return; }
    if (arr && arr.k === 'caja') { E.caja = [arr.w0, w]; OW.redibujar(); return; }
    if (E.dib && E.dib.rect && E.dib.tipo === 'pared' && E.dib.p0) { const p0 = E.dib.p0, p1 = iman(w); E.dib.pts = [p0, [p1[0], p0[1]], p1, [p0[0], p1[1]]]; if (arr && arr.k === 'paredRect' && Math.hypot(px - arr.d0[0], py - arr.d0[1]) > 8) arr.movio = true; OW.redibujar(); return; }
    if (E.dib && !E.dib.rect) { E.dib.cursor = iman(w, E.dib.pts[E.dib.pts.length - 1], e.shiftKey); OW.redibujar(); }
    // el cursor y el valor bajo el puntero
    if (!arr) { const herr = E.herr; if (espacio || herr === 'mano') cursor('mano'); else if (['pared', 'zona', 'escala', 'puerta', 'ventana', 'ap', 'caminar', 'punto', 'rack'].includes(herr)) cursor('cruz'); else cursor(tocar(px, py) ? 'punta' : '');
      if (e.pointerType === 'mouse') OW.mostrarPuntero && OW.mostrarPuntero(px, py, w); }
  });
  const soltar = e => {
    lupa.fuera(); if (apoyo === e.pointerId) { apoyo = null; if (e.type === 'pointerup' && ptr.size < 2) baja(e, true); }
    ptr.delete(e.pointerId); if (ptr.size < 2) pinza = null; const E = OW.E;
    if (arr && arr.k === 'arrastrar' && arr.movio) { OW.registrar(arr.foto, 'Mover'); OW.cambio(true); }
    if (arr && arr.k === 'rect') { OW.terminarDibujo(); }
    if (arr && arr.k === 'paredRect' && arr.movio && E.dib && E.dib.p0) { OW.agregarRect(E.dib.p0, E.dib.pts[2]); E.dib = null; E.iman = null; }
    if (arr && arr.k === 'caja') { const [a, b] = E.caja, x0 = Math.min(a[0], b[0]), x1 = Math.max(a[0], b[0]), y0 = Math.min(a[1], b[1]), y1 = Math.max(a[1], b[1]), en = q => q[0] >= x0 && q[0] <= x1 && q[1] >= y0 && q[1] <= y1;
      E.caja = null; OW.elegirParedes(OW.pisoActual().paredes.filter(w => en(w.a) && en(w.b)).map(w => w.id), true); }
    if (arr && arr.k === 'abertura' && E.dib) { const [a, b] = [E.dib.pts[0], E.dib.cursor]; E.dib = null; if (b && Math.hypot(b[0] - a[0], b[1] - a[1]) > .2) OW.agregarAbertura(arr.tipo, a, b); OW.redibujar(); }
    if (arr && arr.k === 'pared' && E.dib && E.dib.pts.length === 1) { const [px, py] = pos(e); if (Math.hypot(px - arr.d0[0], py - arr.d0[1]) > 8) { const p = iman(OW.aMundo(px, py), E.dib.pts[0], e.shiftKey); OW.agregarPared(E.dib.pts[0], p); E.dib.pts.push(p); } }
    if (arr && arr.k === 'mover' && arr.vacio && Math.hypot(pos(e)[0] - arr.d0[0], pos(e)[1] - arr.d0[1]) < 3) OW.elegir(null);
    arr = null; cursor(''); OW.redibujar(); OW.pintarCartel();
  };
  cv.addEventListener('pointerup', soltar); cv.addEventListener('pointercancel', soltar);
  cv.addEventListener('pointerleave', () => OW.ocultarPuntero && OW.ocultarPuntero());
  cv.addEventListener('contextmenu', e => { e.preventDefault(); if (OW.E.dib) OW.terminarDibujo(); });
  cv.addEventListener('wheel', e => { e.preventDefault(); const [px, py] = pos(e);
    if (!e.ctrlKey && Math.abs(e.deltaX) > Math.abs(e.deltaY) * .6 && e.deltaMode === 0 && Math.abs(e.deltaX) > 1) { const v = OW.vista(); v.ox -= e.deltaX; v.oy -= e.deltaY; OW.redibujar(); return; }
    const d = e.deltaMode === 1 ? e.deltaY * 16 : e.deltaY; OW.zoomEn(Math.exp(-d * (e.ctrlKey ? .01 : .0018)), px, py); }, { passive: false });
  const dentro = p => { const L = OW.limites(); return [clamp(p[0], L.x0, L.x1), clamp(p[1], L.y0, L.y1)]; };
  OW.dentroPiso = dentro;
};

/* ---------- arrastrar lo elegido ---------- */
OW.arrastrar = function (t, w0, w, forzar) {
  const pi = OW.pisoActual(), dx = w[0] - w0[0], dy = w[1] - w0[1];
  if (t.k === 'ap') { const a = pi.aps.find(x => x.id === t.id); if (a && t.giro) { let r = Math.atan2(w[0] - a.x, -(w[1] - a.y)) * 180 / Math.PI; r = ((r % 360) + 360) % 360; a.rumbo = forzar ? r : Math.round(r / 5) * 5 % 360; } else if (a) { a.x += dx; a.y += dy; } }
  else if (t.k === 'pared') { const p = pi.paredes.find(x => x.id === t.id); if (!p) return;
    if (t.punta) { const viejo = p[t.punta].slice(), otro = t.punta === 'a' ? p.b : p.a; t.libre = t.libre || viejo.slice(); t.libre = [t.libre[0] + dx, t.libre[1] + dy];
      const n = iman(t.libre, otro, forzar, { punto: viejo, pared: p.id });
      // las paredes unidas en esa punta se mueven juntas
      for (const q of pi.paredes) for (const k of ['a', 'b']) if (q !== p && Math.hypot(q[k][0] - viejo[0], q[k][1] - viejo[1]) < .01) q[k] = n.slice();
      p[t.punta] = n.slice(); OW.E.iman = null; }
    else { p.a = [p.a[0] + dx, p.a[1] + dy]; p.b = [p.b[0] + dx, p.b[1] + dy]; } }
  else if (t.k === 'abertura') { const o = pi.aberturas.find(x => x.id === t.id); if (!o) return; if (t.punta) o[t.punta] = [o[t.punta][0] + dx, o[t.punta][1] + dy]; else { o.a = [o.a[0] + dx, o.a[1] + dy]; o.b = [o.b[0] + dx, o.b[1] + dy]; } }
  else if (t.k === 'zona') { const z = pi.zonas.find(x => x.id === t.id); if (!z) return; if (t.vert != null) z.pts[t.vert] = [z.pts[t.vert][0] + dx, z.pts[t.vert][1] + dy]; else z.pts = z.pts.map(p => [p[0] + dx, p[1] + dy]); }
  else if (t.k === 'varias') { for (const p of pi.paredes) if (t.ids.includes(p.id)) { p.a = [p.a[0] + dx, p.a[1] + dy]; p.b = [p.b[0] + dx, p.b[1] + dy]; } }
  else if (t.k === 'ruta' && t.marca != null) { const r = pi.rutas.find(x => x.id === t.id); if (r) { const q = r.marcas[t.marca]; q.x += dx; q.y += dy; r.v = (r.v || 0) + 1; } }
  OW.cambio(true); OW.redibujar();
};

/* ---------- el piso actual dibujado en un canvas aparte (miniatura para Ondi, mapas del informe) ----------
   ancho × alto en pixeles; el piso entra entero y centrado, sin nada elegido ni a medio dibujar, en colores de día.
   opc: { etiquetas (true), fondo ('#FFFFFF'), escala (1: pixeles por unidad de dibujo; 2 = letras más chicas y nítidas), margen (8), capas: {…} } */
OW.lamina = function (ancho, alto, opc = {}) {
  const E = OW.E, pi = OW.pisoActual(), L = OW.limites(pi), w = Math.max(1, L.x1 - L.x0), h = Math.max(1, L.y1 - L.y0), k = opc.escala || 1, mg = opc.margen == null ? 8 : opc.margen;
  const c = document.createElement('canvas'); c.width = Math.round(ancho * k); c.height = Math.round(alto * k);
  const Wd = ancho, Hd = alto, z = Math.min((Wd - 2 * mg) / w, (Hd - 2 * mg) / h), v = { z, ox: (Wd - w * z) / 2 - L.x0 * z, oy: (Hd - h * z) / 2 - L.y0 * z };
  const viejo = [cv, g, W, H, dpr], vg = E.vistas[E.pisoId], col0 = colores, capas0 = E.capas, sel0 = E.sel, dib0 = E.dib, iman0 = E.iman, caja0 = E.caja;
  E.vistas[E.pisoId] = v; E.sel = null; E.dib = null; E.iman = null; E.caja = null;
  E.capas = Object.assign({}, capas0, { etiquetas: opc.etiquetas !== false, plano: true, negativo: false }, opc.capas || {});
  colores = Object.assign({}, colores, { mesa: opc.fondo || '#FFFFFF', papel: '#FFFFFF', ink: '#14171A', muted: '#4E565C', line: 'rgba(20,23,26,.22)', oscuro: false });
  cv = c; W = Wd; H = Hd; dpr = k; const med = medir, esc0 = OW._sinEscala; OW._sinEscala = opc.sinEscala;
  try { medir = () => {}; dibujar(); }
  finally { medir = med; OW._sinEscala = esc0; [cv, g, W, H, dpr] = viejo; colores = col0; E.capas = capas0; E.vistas[E.pisoId] = vg; E.sel = sel0; E.dib = dib0; E.iman = iman0; E.caja = caja0; OW.redibujar(); }
  return c;
};

/* ---------- imagen para bajar (PNG) ---------- */
OW.imagenPNG = function (titulo, pie) { // se dibuja a escala 2 (como una pantalla retina): letras y líneas proporcionadas
  const pi = OW.pisoActual(), L = OW.limites(pi), w = L.x1 - L.x0, h = L.y1 - L.y0, ancho = 1100, alto = Math.round(ancho * h / w), marg = 30, cab = 48, pieH = 118, k = 2;
  const c = document.createElement('canvas'); c.width = (ancho + 2 * marg) * k; c.height = (alto + cab + pieH) * k; const viejo = [cv, g, W, H, dpr];
  { const x = c.getContext('2d'); x.fillStyle = '#FFFFFF'; x.fillRect(0, 0, c.width, c.height); }
  const v = { z: ancho / w, ox: marg - L.x0 * ancho / w, oy: cab - L.y0 * ancho / w };
  const E = OW.E, vg = E.vistas[E.pisoId]; E.vistas[E.pisoId] = v; const col0 = colores; colores = Object.assign({}, colores, { mesa: '#FFFFFF', papel: '#FFFFFF', ink: '#14171A', line: 'rgba(20,23,26,.22)', oscuro: false });
  cv = c; W = c.width / k; H = cab + alto + 34; dpr = k; const med = medir; try { medir = () => {}; dibujar(); } finally { medir = med; }
  g.setTransform(k, 0, 0, k, 0, 0); g.fillStyle = '#14171A'; g.font = '700 19px ' + fuente(); g.textBaseline = 'alphabetic'; g.fillText(titulo, marg, 30);
  g.font = '500 11px ' + fuente(); g.fillStyle = '#4E565C'; (pie || []).forEach((t, i) => g.fillText(t, marg, cab + alto + 72 + i * 15));
  const gc = g; [cv, g, W, H, dpr] = viejo; colores = col0; E.vistas[E.pisoId] = vg; OW.redibujar();
  return { c, g: gc, x: marg, y: cab + alto + 18, ancho: Math.min(520, ancho) };
};
})();
