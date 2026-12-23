/* Ondi Wifi · las cuentas, sin pantalla: paredes, propagación (modelo multipared), señal de cada access point en el
   plano, interpolación de lo medido, calibración, plan de canales y ubicar APs solos.
   Lo usan la página, calculo.js (en segundo plano) y las pruebas (node servidor/pruebas/herr/wifi/calculos.js).
   Unidades: metros, dBm, dB y MHz. */
(function (raiz) {
'use strict';
const D = raiz.OndiDatos || (typeof require === 'function' ? require('./datos.js') : null);
const M = {};
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const BI = { '2.4': 0, '5': 1, '6': 2 };
M.clamp = clamp; M.BI = BI;

/* ======================================================================
   Geometría
   ====================================================================== */
// ¿el segmento AB cruza la pared CD? devuelve dónde (0 a 1 sobre AB) o -1. La pared se cuenta de [0, 1): si dos paredes
// comparten una punta, la señal que pasa justo por ahí cruza una sola.
function cruce(ax, ay, bx, by, cx, cy, dx, dy) {
  const rx = bx - ax, ry = by - ay, sx = dx - cx, sy = dy - cy, den = rx * sy - ry * sx;
  if (den === 0) return -1;
  const qx = cx - ax, qy = cy - ay, t = (qx * sy - qy * sx) / den, u = (qx * ry - qy * rx) / den;
  return t > 1e-9 && t < 1 - 1e-9 && u >= 0 && u < 1 ? t : -1;
}
M.cruce = cruce;
function distSeg(px, py, ax, ay, bx, by) {
  const dx = bx - ax, dy = by - ay, l2 = dx * dx + dy * dy, t = l2 ? clamp(((px - ax) * dx + (py - ay) * dy) / l2, 0, 1) : 0;
  return Math.hypot(px - ax - t * dx, py - ay - t * dy);
}
M.distSeg = distSeg;
M.dentro = function (pts, x, y) { // punto en polígono
  let s = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) { const [xi, yi] = pts[i], [xj, yj] = pts[j]; if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) s = !s; }
  return s;
};
M.area = pts => { let s = 0; for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) s += (pts[j][0] + pts[i][0]) * (pts[j][1] - pts[i][1]); return Math.abs(s / 2); };

/* ======================================================================
   Paredes
   ====================================================================== */
// Las paredes de un piso listas para la cuenta en una banda. Una puerta o ventana dibujada sobre una pared
// (a menos de 15 cm y paralela) reemplaza a la pared en ese tramo.
M.prepararParedes = function (paredes, aberturas, banda, mats) {
  mats = mats || D.MATERIALES; const bi = BI[banda] ?? 1, segs = [];
  const ab = (aberturas || []).filter(o => o && o.a && o.b);
  for (const w of paredes || []) {
    const dx = w.b[0] - w.a[0], dy = w.b[1] - w.a[1], L2 = dx * dx + dy * dy; if (L2 < 1e-4) continue;
    let tramos = [[0, 1]];
    for (const o of ab) {
      if (distSeg(o.a[0], o.a[1], w.a[0], w.a[1], w.b[0], w.b[1]) > .15 || distSeg(o.b[0], o.b[1], w.a[0], w.a[1], w.b[0], w.b[1]) > .15) continue;
      let t1 = ((o.a[0] - w.a[0]) * dx + (o.a[1] - w.a[1]) * dy) / L2, t2 = ((o.b[0] - w.a[0]) * dx + (o.b[1] - w.a[1]) * dy) / L2;
      if (t1 > t2) [t1, t2] = [t2, t1]; t1 = clamp(t1, 0, 1); t2 = clamp(t2, 0, 1); if (t2 - t1 < 1e-6) continue;
      const n = []; for (const [u, v] of tramos) { if (t2 <= u || t1 >= v) { n.push([u, v]); continue; } if (t1 > u) n.push([u, t1]); if (t2 < v) n.push([t2, v]); }
      tramos = n;
    }
    const L = Math.sqrt(L2);
    for (const [u, v] of tramos) if ((v - u) * L > .02) segs.push([w.a[0] + dx * u, w.a[1] + dy * u, w.a[0] + dx * v, w.a[1] + dy * v, w.m]);
  }
  for (const o of ab) segs.push([o.a[0], o.a[1], o.b[0], o.b[1], o.m]);
  const n = segs.length, P = { n, s: new Float64Array(n * 4), db: new Float32Array(n), er: new Float32Array(n), v: new Float32Array(n) };
  segs.forEach((g, i) => { P.s[4 * i] = g[0]; P.s[4 * i + 1] = g[1]; P.s[4 * i + 2] = g[2]; P.s[4 * i + 3] = g[3];
    const m = mats[g[4]] || mats.ladrillo; P.db[i] = m.a[bi]; P.er[i] = m.er; P.v[i] = m.sd * m.sd; });
  return P;
};

// Las paredes ordenadas por el ángulo con que se ven desde un punto (360 sectores): para un destino se prueban solo las
// del sector de su dirección. radio: solo las que están a menos de esa distancia.
const NB = 360, PI2 = Math.PI * 2;
const binDe = a => { const b = Math.floor((a + Math.PI) / PI2 * NB); return b < 0 ? 0 : b >= NB ? NB - 1 : b; };
M.sectores = function (P, x, y, radio) {
  const cuenta = new Int32Array(NB + 1), lista = [];
  for (let i = 0; i < P.n; i++) {
    const ax = P.s[4 * i] - x, ay = P.s[4 * i + 1] - y, bx = P.s[4 * i + 2] - x, by = P.s[4 * i + 3] - y;
    if (radio && distSeg(0, 0, ax, ay, bx, by) > radio) continue;
    let b0 = 0, n = NB; const la = Math.hypot(ax, ay), lb = Math.hypot(bx, by);
    if (Math.abs(ax * by - ay * bx) > 1e-9 * (la + lb + 1) && la > 1e-6 && lb > 1e-6) {
      let a0 = Math.atan2(ay, ax), d = Math.atan2(by, bx) - a0; while (d > Math.PI) d -= PI2; while (d < -Math.PI) d += PI2;
      if (d < 0) { a0 += d; d = -d; } if (a0 < -Math.PI) a0 += PI2;
      b0 = binDe(a0) - 1; n = Math.min(NB, Math.ceil(d / PI2 * NB) + 3);
    }
    lista.push(i, b0, n); for (let k = 0; k < n; k++) cuenta[((b0 + k) % NB + NB) % NB + 1]++;
  }
  for (let b = 0; b < NB; b++) cuenta[b + 1] += cuenta[b];
  const idx = new Int32Array(cuenta[NB]), pos = cuenta.slice(0, NB);
  for (let q = 0; q < lista.length; q += 3) { const i = lista[q], b0 = lista[q + 1], n = lista[q + 2]; for (let k = 0; k < n; k++) idx[pos[((b0 + k) % NB + NB) % NB]++] = i; }
  return { x, y, off: cuenta, idx };
};

// Lo que pierde la señal en las paredes entre el punto del sector (S.x, S.y) y (px, py).
// Al cruzar en diagonal recorre más material; con la refracción (ley de Snell, permitividad de ITU-R P.2040) el
// recorrido adentro crece poco: 1/√(1 − sen²θ/εr). En metal (εr 1) crece como 1/cos θ. Tope: el doble.
const SAL = new Float64Array(3); // [dB, varianza, paredes]
function paredesEntre(P, S, px, py) {
  SAL[0] = 0; SAL[1] = 0; SAL[2] = 0;
  const x0 = S.x, y0 = S.y, rx = px - x0, ry = py - y0, rl = Math.hypot(rx, ry); if (rl < 1e-9) return SAL;
  const b = binDe(Math.atan2(ry, rx)), o1 = S.off[b + 1];
  for (let q = S.off[b]; q < o1; q++) {
    const i = S.idx[q], s = P.s, k = 4 * i;
    if (cruce(x0, y0, px, py, s[k], s[k + 1], s[k + 2], s[k + 3]) < 0) continue;
    const wx = s[k + 2] - s[k], wy = s[k + 3] - s[k + 1], wl = Math.hypot(wx, wy) || 1;
    const cosI = Math.abs(rx * wy - ry * wx) / (rl * wl), sen2 = 1 - cosI * cosI, er = P.er[i];
    const f = er > 1.01 ? 1 / Math.sqrt(Math.max(.25, 1 - sen2 / er)) : 1 / Math.max(.5, cosI);
    SAL[0] += P.db[i] * Math.min(2, f); SAL[1] += P.v[i]; SAL[2]++;
  }
  return SAL;
}
M.paredesEntre = (P, S, px, py) => Array.from(paredesEntre(P, S, px, py));

/* ======================================================================
   Propagación
   ====================================================================== */
// pérdida con la distancia (sin paredes): 10·α·log10(d) + β + 10·γ·log10(f GHz); d desde 1 m
M.perdidaDist = (d, fMHz, amb) => 10 * amb.alfa * Math.log10(Math.max(1, d)) + amb.beta + 10 * amb.gamma * Math.log10(fMHz / 1000);
// diagrama de antena: dB respecto del máximo según la elevación (grados, positivo hacia abajo), cada 1°
const DIAG = {};
M.diagrama = function (tipo) {
  if (DIAG[tipo]) return DIAG[tipo];
  const p = (D.DIAGRAMAS[tipo] || D.DIAGRAMAS.techo).p, t = new Float32Array(181);
  for (let e = -90; e <= 90; e++) { let v = p[p.length - 1][1]; for (let i = 1; i < p.length; i++) if (e <= p[i][0]) { const [a, va] = p[i - 1], [b2, vb] = p[i]; v = va + (vb - va) * (e - a) / (b2 - a); break; } t[e + 90] = v; }
  return (DIAG[tipo] = t);
};
// lo que pone cada radio: potencia + ganancia, frecuencia, flujos y el bloque de espectro que ocupa
M.radio = function (ap, banda) {
  const m = D.MODELOS[ap.modelo] || D.MODELOS.generico, r = (ap.radios || {})[banda], h = m.b[banda];
  if (!h || !r || r.on === false) return null;
  const pot = r.pot ?? D.potInicial(ap.modelo, banda), gan = r.gan ?? h.gan, canal = r.canal || 0, ancho = r.ancho || D.BANDAS[banda].ancho;
  const diag = D.DIAGRAMAS[ap.diag] ? ap.diag : m.diag || 'techo', dd = D.DIAGRAMAS[diag];
  const sec = dd && dd.sector ? { haz: h.haz || D.SECTOR.haz, hel: h.hel || D.SECTOR.hel, tope: dd.tope || 25, rumbo: +ap.rumbo || 0, incl: +ap.incl || 0 } : null;
  return { pot, gan, eirp: pot + gan, canal, ancho, f: canal ? D.frec(banda, canal) : D.BANDAS[banda].f, ss: h.ss, bloque: canal ? D.bloque(banda, canal, ancho) : null, diag, sec };
};
// lo que gana o pierde la antena hacia (dx, dy) en metros, con elevación el (grados, positivo hacia abajo), respecto del
// máximo. Omni: el diagrama de elevación. Direccional: 3GPP TR 38.901 con el rumbo (0° = arriba en el plano, en el
// sentido de las agujas del reloj) y la inclinación hacia abajo.
const GR = 57.29577951308232;
M.antena = function (R, dx, dy, el, tabla) {
  const S = R.sec; if (!S) { const e = Math.round(el); return (tabla || M.diagrama(R.diag))[(e < -90 ? -90 : e > 90 ? 90 : e) + 90]; }
  const az = Math.atan2(dx, -dy) * GR - S.rumbo, d = ((az % 360) + 540) % 360 - 180, v = el - S.incl;
  return -Math.min(12 * (d / S.haz) * (d / S.haz) + 12 * (v / S.hel) * (v / S.hel), S.tope);
};

/* Contexto de cálculo de un piso en una banda:
   { P: paredes preparadas, amb, hRx (altura del equipo), gRx (ajuste del equipo, dB), k (multiplica las paredes),
     off (ajuste general, dB), por: {apId: dB}, pisos: [{id, z0}] (altura de cada piso), pisoRx, losa: 'oficina'|'vivienda' } */
// La señal de un access point (su radio en la banda) en una lista de puntos o en la rejilla del piso.
//   rssi = PIRE + diagrama + equipo − pérdida(d) − k·paredes − losas + ajustes
M.geo = function (ctx, ap, R, S, x, y) { // las partes que no dependen de la calibración (para calibrar)
  const zA = (ap.zPiso || 0) + (ap.z ?? 2.7), dz = zA - ctx.hRx, dh = Math.hypot(x - ap.x, y - ap.y), d3 = Math.max(1, Math.hypot(dh, dz));
  const dg = M.antena(R, x - ap.x, y - ap.y, Math.atan2(dz, Math.max(dh, 1e-6)) * GR);
  const w = paredesEntre(ctx.P, S, x, y), losa = D.losa(R.f, ap.nPisos || 0, ctx.losa);
  return { b: R.eirp + dg + (ctx.gRx || 0) - ctx.amb.beta - 10 * ctx.amb.gamma * Math.log10(R.f / 1000) - losa, lg: Math.log10(d3), w: w[0], v: w[1] };
};
M.campo = function (ctx, ap, banda, rej) {
  const R = M.radio(ap, banda), N = rej.nx * rej.ny, r = new Float32Array(N).fill(NaN), v = new Float32Array(N).fill(NaN);
  if (!R) return { r, v, R: null };
  const S = M.sectores(ctx.P, ap.x, ap.y), a = ctx.cal || {}, alfa = a.alfa ?? ctx.amb.alfa, k = a.k ?? 1, off = (a.off || 0) + ((a.por || {})[ap.id] || 0);
  const s2 = ctx.amb.sigma * ctx.amb.sigma, zA = (ap.zPiso || 0) + (ap.z ?? 2.7), dz = zA - ctx.hRx, dg = M.diagrama(R.diag);
  const base = R.eirp + (ctx.gRx || 0) - ctx.amb.beta - 10 * ctx.amb.gamma * Math.log10(R.f / 1000) - D.losa(R.f, ap.nPisos || 0, ctx.losa) + off;
  const { x0, y0, nx, ny, res } = rej;
  for (let j = 0; j < ny; j++) { const y = y0 + (j + .5) * res;
    for (let i = 0; i < nx; i++) { const x = x0 + (i + .5) * res, dh = Math.hypot(x - ap.x, y - ap.y), d3 = Math.max(1, Math.hypot(dh, dz));
      const el = Math.atan2(dz, Math.max(dh, 1e-6)) * GR, w = paredesEntre(ctx.P, S, x, y), q = j * nx + i;
      r[q] = base + M.antena(R, x - ap.x, y - ap.y, el, dg) - 10 * alfa * Math.log10(d3) - k * w[0];
      v[q] = s2 + k * k * w[1]; } }
  return { r, v, R };
};
M.senalEn = function (ctx, ap, banda, x, y) { // un punto suelto (para canales y pruebas)
  const R = M.radio(ap, banda); if (!R) return -Infinity;
  const q = M.geo(ctx, ap, R, M.sectores(ctx.P, ap.x, ap.y), x, y), a = ctx.cal || {};
  return q.b - 10 * (a.alfa ?? ctx.amb.alfa) * q.lg - (a.k ?? 1) * q.w + (a.off || 0) + ((a.por || {})[ap.id] || 0);
};

/* ======================================================================
   Lo que se ve: señal, segunda señal, SNR, interferencia, AP que atiende, velocidad, cumple
   ====================================================================== */
// campos: [{ r: Float32Array (dBm; NaN = sin dato), bloque, ancho, ss }] · op: { n, banda, req, ssEq, ruido? (dBm por celda) }
M.SIN_SENAL = -95;
M.componer = function (campos, vista, op) {
  const N = op.n, v = new Float32Array(N).fill(NaN), cat = new Int16Array(N).fill(-1), D2 = D, req = op.req || D.REQUISITOS.datos, n = campos.length;
  // el ruido: uno solo (el que midió la placa), uno por celda, o el térmico del ancho del canal
  const RF = typeof op.ruido === 'number' ? op.ruido : null, RA = RF == null ? op.ruido : null, ruido = (q, w) => RF != null ? RF : RA && RA[q] === RA[q] ? RA[q] : D2.ruido(op.banda, w);
  for (let q = 0; q < N; q++) {
    let b = -Infinity, bi = -1, s = -Infinity;
    for (let a = 0; a < n; a++) { const x = campos[a].r[q]; if (x !== x) continue; if (x > b) { s = b; b = x; bi = a; } else if (x > s) s = x; }
    if (bi < 0) continue;
    if (vista === 'cumple') { const sn = b - ruido(q, campos[bi].ancho); v[q] = b >= req.senal && sn >= req.snr && (!req.segunda || s >= req.segunda) ? 1 : 0; cat[q] = bi; continue; }
    if (b < M.SIN_SENAL) continue;
    cat[q] = bi;
    switch (vista) {
      case 'senal': v[q] = b; break;
      case 'segunda': if (s >= M.SIN_SENAL) v[q] = s; break;
      case 'snr': v[q] = b - ruido(q, campos[bi].ancho); break;
      case 'inter': { const bb = campos[bi].bloque; let c = 0; if (bb) for (let a = 0; a < n; a++) if (a !== bi && campos[a].r[q] >= D2.CCA && D2.solape(campos[a].bloque, bb) > 0) c++; v[q] = c; break; }
      case 'ap': v[q] = bi; break;
      case 'vel': { const sn = b - ruido(q, campos[bi].ancho); v[q] = M.tasa(sn, campos[bi].ancho, Math.min(campos[bi].ss || 2, op.ssEq || 2)).mbps; break; }
    }
  }
  return { v, cat };
};
// la tasa del enlace que se puede sostener con una SNR (802.11ax): el MCS más alto cuya SNR mínima se cumple
M.tasa = function (snr, ancho, flujos) {
  let mcs = -1; for (let m = 0; m < D.SNR_MCS.length; m++) if (snr >= D.SNR_MCS[m]) mcs = m;
  const w = ancho >= 160 ? 160 : ancho >= 80 ? 80 : ancho >= 40 ? 40 : 20;
  return mcs < 0 ? { mcs: -1, mbps: 0 } : { mcs, mbps: Math.round(D.TASAS[w][mcs] * (flujos || 1) * 10) / 10 };
};

/* ======================================================================
   Capacidad: cuántos equipos atiende cada AP y cuánto del aire de su canal ocupan
   campos: [{ r, ancho, ss, bloque }] · op: { banda, ssEq, efic, ruido?, zonas: [{ celdas, equipos, mbps }], apCelda: [celda de cada AP] }
   Cada zona reparte sus equipos parejo en su superficie; cada celda va al AP más fuerte. El aire de un equipo es lo que pide
   dividido la tasa que sostiene ahí (con la SNR) por la eficiencia. Los APs en el mismo canal que se oyen a más del umbral de
   802.11 (−82 dBm) se turnan: el aire del canal suma el de todos ellos (por lo que se solapan sus bloques).
   ====================================================================== */
M.capacidad = function (campos, op) {
  const na = campos.length, aire = new Float64Array(na), cli = new Float64Array(na), dem = new Float64Array(na), ef = op.efic || D.EFICIENCIA; let sinCob = 0, total = 0;
  for (const z of op.zonas || []) { const nc = z.celdas.length; if (!nc || !(z.equipos > 0)) continue; const pc = z.equipos / nc; total += z.equipos;
    for (const k of z.celdas) { let b = -Infinity, bi = -1; for (let a = 0; a < na; a++) { const x = campos[a].r[k]; if (x > b) { b = x; bi = a; } }
      if (bi < 0 || !(b >= M.SIN_SENAL)) { sinCob += pc; continue; }
      const c = campos[bi], t = M.tasa(b - (op.ruido != null ? op.ruido : D.ruido(op.banda, c.ancho)), c.ancho, Math.min(c.ss || 2, op.ssEq || 2)).mbps;
      if (!(t > 0)) { sinCob += pc; continue; }
      cli[bi] += pc; dem[bi] += pc * z.mbps; aire[bi] += pc * z.mbps / (t * ef); } }
  const vec = campos.map(() => []), ac = op.apCelda || [];
  for (let a = 0; a < na; a++) for (let c = a + 1; c < na; c++) { const s = D.solape(campos[a].bloque, campos[c].bloque); if (!(s > 0)) continue;
    const oye = Math.max(ac[a] >= 0 ? campos[c].r[ac[a]] : -200, ac[c] >= 0 ? campos[a].r[ac[c]] : -200); if (oye >= D.CCA) { vec[a].push([c, s]); vec[c].push([a, s]); } }
  return { total, sinCob, aps: campos.map((_, a) => ({ clientes: cli[a], mbps: dem[a], aire: aire[a] * 100, canal: vec[a].reduce((t, [c, s]) => t + aire[c] * s, aire[a]) * 100, vecinos: vec[a].map(v => v[0]) })) };
};

// la curva donde el valor cruza un umbral (cuadrados en marcha), en metros
M.isolinea = function (rej, v, u) {
  const S = [], { nx, ny, res, x0, y0 } = rej, P = (i, j) => [x0 + (i + .5) * res, y0 + (j + .5) * res];
  const L = (a, b, va, vb) => { const t = (u - va) / (vb - va); return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]; };
  for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    const a = v[j * nx + i], b = v[j * nx + i + 1], d = v[(j + 1) * nx + i], e = v[(j + 1) * nx + i + 1];
    if (a !== a || b !== b || d !== d || e !== e) continue;
    const k = (a >= u ? 8 : 0) | (b >= u ? 4 : 0) | (e >= u ? 2 : 0) | (d >= u ? 1 : 0); if (k === 0 || k === 15) continue;
    const pa = P(i, j), pb = P(i + 1, j), pe = P(i + 1, j + 1), pd = P(i, j + 1), ar = L(pa, pb, a, b), de = L(pb, pe, b, e), ab = L(pd, pe, d, e), iz = L(pa, pd, a, d);
    const T = { 1: [[iz, ab]], 2: [[ab, de]], 3: [[iz, de]], 4: [[ar, de]], 5: [[iz, ar], [ab, de]], 6: [[ar, ab]], 7: [[iz, ar]], 8: [[iz, ar]], 9: [[ar, ab]], 10: [[iz, ab], [ar, de]], 11: [[ar, de]], 12: [[iz, de]], 13: [[ab, de]], 14: [[iz, ab]] }[k];
    for (const s of T) S.push(s);
  }
  return S;
};
// la misma curva, pero en líneas seguidas y sin los escalones de la grilla (Chaikin): donde la señal cambia de golpe (la
// sombra de una pared) la curva seguía las celdas en escalera. Se corre menos de media celda, muy por debajo del margen
// del modelo. Cada punto de corte se nombra por el lado de la grilla donde cae, así unir los tramos es directo.
// Devuelve líneas [[x, y], …] en metros; las cerradas terminan en su primer punto.
M.isolineas = function (rej, v, u, pasadas = 2) {
  const { nx, ny, res, x0, y0 } = rej, NH = nx * ny, px = new Float64Array(4 * NH), a1 = new Int32Array(2 * NH).fill(-1), a2 = new Int32Array(2 * NH).fill(-1), sa = [], sb = [];
  // lados: horizontal j*nx+i entre los nodos (i,j) y (i+1,j); vertical NH+j*nx+i entre (i,j) y (i,j+1)
  const corte = (id, i, j, di, dj, va, vb) => { const t = (u - va) / (vb - va); px[2 * id] = x0 + (i + .5 + di * t) * res; px[2 * id + 1] = y0 + (j + .5 + dj * t) * res; return id; };
  const tramo = (p, q) => { const s = sa.length; sa.push(p); sb.push(q); if (a1[p] < 0) a1[p] = s; else a2[p] = s; if (a1[q] < 0) a1[q] = s; else a2[q] = s; };
  for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    const a = v[j * nx + i], b = v[j * nx + i + 1], d = v[(j + 1) * nx + i], e = v[(j + 1) * nx + i + 1];
    if (a !== a || b !== b || d !== d || e !== e) continue;
    const k = (a >= u ? 8 : 0) | (b >= u ? 4 : 0) | (e >= u ? 2 : 0) | (d >= u ? 1 : 0); if (k === 0 || k === 15) continue;
    const ar = () => corte(j * nx + i, i, j, 1, 0, a, b), ab = () => corte((j + 1) * nx + i, i, j + 1, 1, 0, d, e), iz = () => corte(NH + j * nx + i, i, j, 0, 1, a, d), de = () => corte(NH + j * nx + i + 1, i + 1, j, 0, 1, b, e);
    if (k === 5) { tramo(iz(), ar()); tramo(ab(), de()); } else if (k === 10) { tramo(iz(), ab()); tramo(ar(), de()); }
    else { const T = { 1: [iz, ab], 2: [ab, de], 3: [iz, de], 4: [ar, de], 6: [ar, ab], 7: [iz, ar], 8: [iz, ar], 9: [ar, ab], 11: [ar, de], 12: [iz, de], 13: [ab, de], 14: [iz, ab] }[k]; tramo(T[0](), T[1]()); }
  }
  const usado = new Uint8Array(sa.length), L = [], otro = (s, id) => sa[s] === id ? sb[s] : sa[s], sig = (id, s) => a1[id] === s ? a2[id] : a1[id];
  for (let s0 = 0; s0 < sa.length; s0++) { if (usado[s0]) continue; usado[s0] = 1;
    let id = sb[s0], s = s0, cerrada = false; const ade = [id];
    for (;;) { const n = sig(id, s); if (n < 0) break; if (usado[n]) { cerrada = n === s0; break; } usado[n] = 1; id = otro(n, id); s = n; ade.push(id); }
    let ids = ade;
    if (cerrada) ids.pop(); // el último corte es el primero del tramo s0: ya está
    else { const atr = [sa[s0]]; id = sa[s0]; s = s0; for (;;) { const n = sig(id, s); if (n < 0 || usado[n]) break; usado[n] = 1; id = otro(n, id); s = n; atr.push(id); } ids = atr.reverse().concat(ade); }
    if (cerrada) ids.unshift(sa[s0]);
    let p = ids.map(c => [px[2 * c], px[2 * c + 1]]);
    // primero un promedio corto (±2 cortes, menos en las puntas; las curvas chicas no, para que no se achiquen): saca la
    // escalera; después Chaikin redondea
    const w0 = !pasadas ? 0 : p.length >= 40 ? 2 : p.length >= 16 ? 1 : 0;
    if (w0 > 0) { const m = p.length; p = p.map((q, i) => { const w = cerrada ? w0 : Math.min(w0, i, m - 1 - i); if (!w) return q; let x = 0, y = 0;
      for (let k = -w; k <= w; k++) { const r = p[(i + k + m) % m]; x += r[0]; y += r[1]; } return [x / (2 * w + 1), y / (2 * w + 1)]; }); }
    for (let n = 0; n < pasadas && p.length > 2; n++) { const m = p.length, q = cerrada ? [] : [p[0]];
      for (let i = 0; i < (cerrada ? m : m - 1); i++) { const A = p[i], B = p[(i + 1) % m]; q.push([A[0] * .75 + B[0] * .25, A[1] * .75 + B[1] * .25], [A[0] * .25 + B[0] * .75, A[1] * .25 + B[1] * .75]); }
      if (!cerrada) q.push(p[m - 1]); p = q; }
    L.push(cerrada ? p.concat([p[0]]) : p); }
  return L;
};

/* ======================================================================
   Lo medido
   ====================================================================== */
// La radio (no el equipo) a la que pertenece un BSSID: cada red extra que emite un access point usa una MAC parecida.
// UniFi cambia el primer byte (bits de «MAC local»), Meraki, Aruba, Cisco y TP-Link los últimos 4 bits. Se agrupan las
// que coinciden en todo lo demás y están en la misma banda y canal.
M.claveRadio = function (bssid, banda, canal) {
  const p = String(bssid || '').split(/[:-]/).map(h => parseInt(h, 16));
  if (p.length !== 6 || p.some(x => !(x >= 0 && x <= 255))) return banda + '|' + canal + '|' + (bssid || '?');
  return banda + '|' + canal + '|' + [p[0] & 0xF0, p[1], p[2], p[3], p[4], p[5] & 0xF0].map(x => x.toString(16).padStart(2, '0')).join(':');
};
// junta las lecturas en celdas de «paso» metros: el promedio (en dB) y dónde, para no pesar de más donde se caminó lento
M.nodos = function (obs, paso) {
  const G = new Map();
  for (const o of obs) { if (!(o.r > -120)) continue; const k = Math.floor(o.x / paso) + ':' + Math.floor(o.y / paso); let g = G.get(k);
    if (!g) G.set(k, g = { x: 0, y: 0, r: 0, n: 0, min: 0, max: -200, cx: (Math.floor(o.x / paso) + .5) * paso, cy: (Math.floor(o.y / paso) + .5) * paso });
    g.x += o.x; g.y += o.y; g.r += o.r; g.n++; if (o.r > g.max) g.max = o.r; }
  return [...G.values()].map(g => ({ x: g.x / g.n, y: g.y / g.n, r: g.r / g.n, n: g.n, max: g.max, cx: g.cx, cy: g.cy }));
};
// Interpolación de lo medido (distancia inversa al cuadrado) hasta R metros de cada lectura. Las paredes cortan:
// detrás de una pared que pierde 6 dB o más no se extiende; detrás de una liviana se le resta lo que pierde.
// Devuelve el valor y la distancia a la lectura más cercana (para el margen y el borde).
M.interpolar = function (nodos, rej, P, R, cache) {
  const { x0, y0, nx, ny, res } = rej, N = nx * ny, sw = new Float32Array(N), sv = new Float32Array(N), dm = new Float32Array(N).fill(Infinity), d0 = Math.max(res / 2, .25);
  for (const q of nodos) {
    const key = q.cx + ':' + q.cy; let S = cache && cache.get(key);
    if (!S) { S = M.sectores(P, q.cx, q.cy, R); if (cache) cache.set(key, S); }
    const i0 = Math.max(0, Math.floor((q.x - R - x0) / res)), i1 = Math.min(nx - 1, Math.ceil((q.x + R - x0) / res)), j0 = Math.max(0, Math.floor((q.y - R - y0) / res)), j1 = Math.min(ny - 1, Math.ceil((q.y + R - y0) / res));
    for (let j = j0; j <= j1; j++) { const y = y0 + (j + .5) * res;
      for (let i = i0; i <= i1; i++) { const x = x0 + (i + .5) * res, d = Math.hypot(x - q.x, y - q.y); if (d > R) continue;
        const w = S.idx.length ? paredesEntre(P, S, x, y)[0] : 0; if (w >= 6) continue;
        const k = j * nx + i, p = 1 / Math.pow(Math.max(d, d0), 2) * Math.sqrt(q.n); sw[k] += p; sv[k] += p * (q.r - w); if (d < dm[k]) dm[k] = d; } }
  }
  const v = new Float32Array(N); for (let k = 0; k < N; k++) v[k] = sw[k] > 0 ? sv[k] / sw[k] : NaN;
  return { r: v, dmin: dm };
};

/* ======================================================================
   Calibrar el predictivo con lo medido
   Se ajustan la caída con la distancia (α), cuánto pesan las paredes (k) y un corrimiento general, y después un
   corrimiento por AP, para que lo predicho coincida con lo medido. Se compara la mejor señal predicha con la mejor
   medida de la red del cliente en cada lugar. El error «en lugares no medidos» sale de validación cruzada por zonas:
   se calibra sin una zona y se mide el error en ella.
   ====================================================================== */
function resolver3(A, b) {
  const m = A.map((r, i) => [...r, b[i]]);
  for (let i = 0; i < 3; i++) { let p = i; for (let j = i + 1; j < 3; j++) if (Math.abs(m[j][i]) > Math.abs(m[p][i])) p = j; [m[i], m[p]] = [m[p], m[i]]; if (Math.abs(m[i][i]) < 1e-12) return null;
    for (let j = 0; j < 3; j++) if (j !== i) { const f = m[j][i] / m[i][i]; for (let k = i; k < 4; k++) m[j][k] -= f * m[i][k]; } }
  return [m[0][3] / m[0][0], m[1][3] / m[1][1], m[2][3] / m[2][2]];
}
// datos: [{ y: medido, g: [{b, lg, w}] por AP }], ids: id de cada AP, alfa0: el del ambiente
function ajustar(datos, ids, alfa0) {
  let al = alfa0, k = 1, off = 0, por = {};
  const pred = (q, a) => q.b - 10 * al * q.lg - k * q.w + off + (por[ids[a]] || 0);
  const mejor = d => { let b = -1e9, bi = 0; for (let a = 0; a < d.g.length; a++) { const v = pred(d.g[a], a); if (v > b) { b = v; bi = a; } } return bi; };
  for (let it = 0; it < 14; it++) {
    const A = [[0, 0, 0], [0, 0, 0], [0, 0, 0]], b = [0, 0, 0], peso = [8, 20, .4], pri = [alfa0, 1, 0], lam = Math.max(1, datos.length / 40);
    for (const d of datos) { const a = mejor(d), q = d.g[a], x = [-10 * q.lg, -q.w, 1], y = d.y - q.b - (por[ids[a]] || 0);
      for (let i = 0; i < 3; i++) { b[i] += x[i] * y; for (let j = 0; j < 3; j++) A[i][j] += x[i] * x[j]; } }
    for (let i = 0; i < 3; i++) { A[i][i] += peso[i] * lam; b[i] += peso[i] * lam * pri[i]; } // un poco de peso a lo de partida, para que no se dispare con pocos datos
    const s = resolver3(A, b); if (!s) break; al = clamp(s[0], 1, 4.5); k = clamp(s[1], .3, 3); off = clamp(s[2], -20, 20);
    if (it >= 4) { const sum = {}, cnt = {}; for (const d of datos) { const a = mejor(d), id = ids[a], q = d.g[a]; sum[id] = (sum[id] || 0) + d.y - (q.b - 10 * al * q.lg - k * q.w + off); cnt[id] = (cnt[id] || 0) + 1; }
      por = {}; for (const id in sum) por[id] = clamp(sum[id] / (cnt[id] + 4), -10, 10); }
  }
  return { al, k, off, por, pred: d => { let b = -1e9; for (let a = 0; a < d.g.length; a++) b = Math.max(b, pred(d.g[a], a)); return b; } };
}
M.calibrar = function (datos, ids, alfa0) {
  if (datos.length < 8) return { error: 'Hacen falta al menos 8 lugares medidos (hay ' + datos.length + ').' };
  const antes = d => { let b = -1e9; for (const q of d.g) b = Math.max(b, q.b - 10 * alfa0 * q.lg - q.w); return b; };
  const e0 = datos.reduce((s, d) => s + Math.abs(d.y - antes(d)), 0) / datos.length, sesgo0 = datos.reduce((s, d) => s + d.y - antes(d), 0) / datos.length;
  const A = ajustar(datos, ids, alfa0), e1 = datos.reduce((s, d) => s + Math.abs(d.y - A.pred(d)), 0) / datos.length, rmse = Math.sqrt(datos.reduce((s, d) => s + (d.y - A.pred(d)) ** 2, 0) / datos.length);
  // validación cruzada: 5 grupos por zonas de 5 × 5 m
  let ecv = 0, ncv = 0;
  for (let f = 0; f < 5; f++) { const ent = datos.filter(d => d.zona % 5 !== f), pru = datos.filter(d => d.zona % 5 === f); if (ent.length < 8 || !pru.length) continue;
    const B = ajustar(ent, ids, alfa0); for (const d of pru) { ecv += Math.abs(d.y - B.pred(d)); ncv++; } }
  const r1 = x => Math.round(x * 10) / 10;
  return { alfa: Math.round(A.al * 100) / 100, k: Math.round(A.k * 100) / 100, off: r1(A.off), por: Object.fromEntries(Object.entries(A.por).map(([a, v]) => [a, r1(v)])),
    n: datos.length, e0: r1(e0), sesgo0: r1(sesgo0), e1: r1(e1), rmse: r1(rmse), cv: ncv >= 5 ? r1(ecv / ncv) : null, ncv };
};

/* ======================================================================
   Plan de canales: a cada AP el canal (bloque) que menos se pisa con los que lo oyen fuerte.
   mutuo[i][j]: dBm con que la radio i oye a la j. Costo de un par = 10^(dBm/10) × cuánto se solapan los bloques.
   ====================================================================== */
M.opcionesCanal = function (banda, ancho, dfs) {
  const B = D.BANDAS[banda];
  if (banda === '2.4') return B.recomendados.slice();
  if (banda === '6') { const w = ancho || 80, n = w / 20, out = []; for (let i0 = 0; i0 < 59; i0 += n) { const blq = []; for (let i = i0; i < i0 + n && i < 59; i++) blq.push(1 + 4 * i); const psc = blq.find(c => B.psc.includes(c)); if (blq.length === n) out.push(psc || blq[0]); } return out; }
  const per = B.canales.filter(c => dfs || !B.dfs.includes(c)), out = [], vistos = new Set();
  for (const c of per) { const b = D.bloque('5', c, ancho); if (!b || b.ancho < (ancho || 20)) continue; const k = b.lo + ':' + b.hi; if (vistos.has(k)) continue; vistos.add(k); out.push(c); }
  return out.length ? out : per;
};
M.planCanales = function (n, mutuo, opciones, banda, ancho, fijos) {
  const blq = opciones.map(c => D.bloque(banda, c, ancho)), W = [], asig = new Array(n).fill(-1);
  for (let i = 0; i < n; i++) { W.push([]); for (let j = 0; j < n; j++) { const s = Math.max(mutuo[i][j], mutuo[j][i]); W[i].push(i === j || !(s > -92) ? 0 : Math.pow(10, s / 10)); } }
  const costo = (i, o) => { let c = 0; for (let j = 0; j < n; j++) if (j !== i && asig[j] >= 0) c += W[i][j] * D.solape(blq[o], blq[asig[j]]); return c; };
  (fijos || []).forEach((c, i) => { if (c) { const o = opciones.indexOf(c); if (o >= 0) asig[i] = o; } });
  const orden = [...Array(n).keys()].filter(i => asig[i] < 0).sort((a, b) => W[b].reduce((s, x) => s + x, 0) - W[a].reduce((s, x) => s + x, 0));
  for (const i of orden) { let bo = 0, bc = Infinity; for (let o = 0; o < opciones.length; o++) { const c = costo(i, o); if (c < bc - 1e-15) { bc = c; bo = o; } } asig[i] = bo; }
  for (let ronda = 0; ronda < 30; ronda++) { let cambio = false;
    for (const i of orden) { const ac = costo(i, asig[i]); let bo = asig[i], bc = ac; for (let o = 0; o < opciones.length; o++) { const c = costo(i, o); if (c < bc - 1e-15) { bc = c; bo = o; } } if (bo !== asig[i]) { asig[i] = bo; cambio = true; } }
    if (!cambio) break; }
  return asig.map(o => opciones[o]);
};

/* ======================================================================
   Ubicar APs solos: se prueban lugares en una grilla y se elige, de a uno, el que más superficie sin cubrir cubre.
   tabla[c][k]: dBm que el candidato c daría en la celda k · umbral[k]: lo que necesita esa celda · base: lo que ya hay
   ====================================================================== */
M.ubicar = function (tabla, umbral, base, max, meta) {
  const nc = umbral.length, mejor = Float32Array.from(base), elegidos = [];
  const cubierto = () => { let s = 0; for (let k = 0; k < nc; k++) if (mejor[k] >= umbral[k]) s++; return nc ? s / nc : 1; };
  for (let it = 0; it < (max || 40); it++) {
    if (cubierto() >= (meta || .95)) break;
    let bi = -1, bg = 0;
    for (let c = 0; c < tabla.length; c++) { if (elegidos.includes(c)) continue; const t = tabla[c]; let g = 0; for (let k = 0; k < nc; k++) if (mejor[k] < umbral[k] && t[k] >= umbral[k]) g++; if (g > bg) { bg = g; bi = c; } }
    if (bi < 0 || bg < Math.max(1, nc * .01)) break;
    elegidos.push(bi); const t = tabla[bi]; for (let k = 0; k < nc; k++) if (t[k] > mejor[k]) mejor[k] = t[k];
  }
  return { elegidos, cubierto: cubierto() };
};

/* ======================================================================
   El motor de cálculo (corre en calculo.js, o en la página si no hay Worker): recibe pedidos { tipo, id, grupo, … }
   y contesta con enviar(respuesta, buffers). Hace un AP (o un grupo medido) por vez y entre uno y otro deja pasar
   los mensajes: un pedido nuevo del mismo grupo reemplaza lo que quedaba del anterior.
   ====================================================================== */
M.motor = function (enviar) {
  let cola = [], trabajando = false;
  const programar = typeof setTimeout === 'function' ? f => setTimeout(f, 0) : f => f();
  function preparar(m) {
    if (m.tipo === 'campos') {
      const ctx = Object.assign({}, m.ctx, { P: M.prepararParedes(m.ctx.paredes, m.ctx.aberturas, m.banda) });
      for (const ap of m.aps) cola.push({ tipo: m.tipo, grupo: m.grupo, hacer: () => {
        const F = M.campo(ctx, ap, m.banda, m.rej); return [{ tipo: 'campo', grupo: m.grupo, id: m.id, clave: ap.clave, apId: ap.id, r: F.r, v: F.v }, [F.r.buffer, F.v.buffer]]; } });
    } else {
      const P = M.prepararParedes(m.paredes, m.aberturas, m.banda), cache = new Map();
      for (const g of m.grupos) cola.push({ tipo: m.tipo, grupo: m.grupo, hacer: () => {
        const N = M.nodos(g.obs, m.paso), I = M.interpolar(N, m.rej, P, m.R, cache);
        return [{ tipo: 'medido', grupo: m.grupo, id: m.id, clave: g.clave, r: I.r, dmin: I.dmin, nodos: N.map(q => [q.x, q.y, q.r, q.n]) }, [I.r.buffer, I.dmin.buffer]]; } });
    }
    cola.push({ tipo: m.tipo, grupo: m.grupo, hacer: () => [{ tipo: 'listo', grupo: m.grupo, id: m.id }] });
  }
  function seguir() {
    const t = cola.shift(); if (!t) { trabajando = false; return; }
    trabajando = true;
    try { const [r, buf] = t.hacer(); enviar(r, buf); } catch (err) { enviar({ tipo: 'error', grupo: t.grupo, id: t.id, msj: String(err && err.message || err) }); }
    programar(seguir);
  }
  function recibir(m) {
    if (m.propios !== undefined) D.ponerPropios(m.propios); // los APs que cargó cada uno viajan con cada pedido
    if (m.tipo === 'campos' || m.tipo === 'medido') { cola = cola.filter(t => !(t.tipo === m.tipo && t.grupo === m.grupo)); preparar(m); }
    else if (m.tipo === 'ubicar' || m.tipo === 'calibrar' || m.tipo === 'canales') cola.push({ tipo: m.tipo, id: m.id, hacer: () => [M['_' + m.tipo](m)] });
    if (!trabajando) { trabajando = true; programar(seguir); }
  }
  return { recibir };
};
const ctxDe = (m, extra) => Object.assign({}, m.ctx, { P: M.prepararParedes(m.ctx.paredes, m.ctx.aberturas, m.banda) }, extra || {});
// ubicar APs solos: candidatos, celdas y umbrales los arma la página (dentro de las zonas o del piso)
M._ubicar = function (m) {
  const ctx = ctxDe(m), a = ctx.cal || {};
  const tabla = m.cand.map(([x, y]) => { const ap = Object.assign({}, m.plantilla, { x, y }), R = M.radio(ap, m.banda), S = M.sectores(ctx.P, x, y);
    return Float32Array.from(m.celdas, ([cx, cy]) => { const q = M.geo(ctx, ap, R, S, cx, cy); return q.b - 10 * (a.alfa ?? ctx.amb.alfa) * q.lg - (a.k ?? 1) * q.w + (a.off || 0); }); });
  const u = M.ubicar(tabla, m.umbral, m.base, m.max, m.meta);
  return { tipo: 'ubicar', id: m.id, puntos: u.elegidos.map(i => m.cand[i]), cubierto: u.cubierto };
};
// calibrar: para cada lugar medido, las partes del modelo de cada AP
M._calibrar = function (m) {
  const ctx = ctxDe(m), aps = m.aps.filter(a => M.radio(a, m.banda)), S = aps.map(a => M.sectores(ctx.P, a.x, a.y));
  if (!aps.length) return { tipo: 'calibrar', id: m.id, cal: { error: 'El predictivo no tiene access points en ' + D.BANDAS[m.banda].n + '.' } };
  const datos = m.puntos.map(([x, y, r]) => ({ y: r, zona: Math.floor(x / 5) + 3 * Math.floor(y / 5), g: aps.map((a, i) => M.geo(ctx, a, M.radio(a, m.banda), S[i], x, y)) }));
  return { tipo: 'calibrar', id: m.id, cal: M.calibrar(datos, aps.map(a => a.id), ctx.amb.alfa) };
};
// plan de canales: cuánto se oyen entre sí los APs (a la altura de los APs). Entre APs del mismo piso cuentan las
// paredes de ese piso; con los de otros pisos, la distancia y las losas (pisoIdx: el número de piso de cada AP)
M._canales = function (m) {
  const ctx = ctxDe(m), ctx0 = Object.assign({}, ctx, { P: M.prepararParedes([], [], m.banda) }), aps = m.aps;
  const mutuo = aps.map(a => aps.map(b => { if (a === b) return -Infinity;
    const otro = (a.pisoIdx || 0) !== (b.pisoIdx || 0), c = Object.assign({}, otro ? ctx0 : ctx, { hRx: (a.zPiso || 0) + (a.z ?? 2.7) });
    return M.senalEn(c, Object.assign({}, b, { nPisos: Math.abs((a.pisoIdx || 0) - (b.pisoIdx || 0)) }), m.banda, a.x, a.y); }));
  const opciones = M.opcionesCanal(m.banda, m.ancho, m.dfs), plan = M.planCanales(aps.length, mutuo, opciones, m.banda, m.ancho, aps.map(a => a.fijo || 0));
  return { tipo: 'canales', id: m.id, plan: aps.map((a, i) => [a.id, plan[i]]) };
};

/* ======================================================================
   Lo guardado por la herramienta anterior (Integraciones de Ondi beta): un plano con paredes, APs y puntos medidos
   ====================================================================== */
M.desdeViejo = function (d, nid) {
  nid = nid || (() => Math.random().toString(36).slice(2, 10));
  if (d && d.data && (d.data.paredes || d.data.aps)) d = Object.assign({ nombre: d.nombre }, d.data);
  if (!d || !Array.isArray(d.paredes) || !Array.isArray(d.aps)) return null;
  const MAT = { yeso: 'durlock', vidrio: 'vidrio', madera: 'madera', ladrillo: 'ladrillo', bloque: 'bloque', losa: 'armado', metal: 'metal' };
  const MOD = { u6l: 'u6plus', u6p: 'u6pro', u6m: 'u6plus', u7p: 'u7pro', u6x: 'generico', e610: 'eap650', e650: 'eap650', e670: 'eap650', mr36: 'mr36', ap22: 'ap22', ib: 'ap3000ax', gen: 'generico' };
  const REQ = { '-67': 'voz', '-70': 'escaner', '-72': 'datos', '-75': 'basico' }, POT = { alta: 0, media: 6, baja: 12 }, AMB = { oficina: 'general', casa: 'general', galpon: 'deposito', exterior: 'general' };
  const ancho = +d.anchoM || 30, largo = +d.altoM || 20, cambios = [];
  const piso = { id: nid(), nombre: 'Piso 1', alto: 3, ancho, largo, plano: null, paredes: [], aberturas: [], zonas: [], aps: [], rutas: [] };
  if (d.fondo && d.fondo.data && d.fondo.w) piso.plano = { img: null, dataURL: d.fondo.data, w: d.fondo.w, h: d.fondo.h, escala: ancho / d.fondo.w, op: .9 };
  for (const w of d.paredes) if (w && w.a && w.b) piso.paredes.push({ id: nid(), a: [+w.a[0], +w.a[1]], b: [+w.b[0], +w.b[1]], m: MAT[w.m] || 'ladrillo' });
  d.aps.forEach((a, i) => { const modelo = MOD[a.m] || 'generico'; if (a.m && MOD[a.m] && !['u6p', 'u7p', 'mr36', 'ap22', 'e650'].includes(a.m)) cambios.push(a.m);
    const radios = {}; for (const b of D.ORDEN_BANDAS) { const h = D.MODELOS[modelo].b[b]; if (h) radios[b] = { on: true, pot: Math.max(2, h.pot - (POT[a.pot] ?? 6)), canal: 0, ancho: D.BANDAS[b].ancho }; }
    piso.aps.push({ id: nid(), nombre: a.nom || 'AP ' + (i + 1), modelo, x: +a.x, y: +a.y, z: +d.altAP || 2.7, radios }); });
  const obs = [], marcas = [];
  (d.puntos || []).forEach((p, k) => { if (!(p.x >= 0)) return; marcas.push({ x: +p.x, y: +p.y, t: p.t || 0 });
    const R = (p.redes || []).filter(r => r.r > -120).map(r => ({ k, t: p.t || 0, b: (r.m || '').toUpperCase(), s: r.s || '', r: +r.r, c: +r.c || 0, ban: r.b || '' }));
    if (R.length) obs.push(...R); else if (p.rssi != null) obs.push({ k, t: p.t || 0, b: (p.bssid || '').toUpperCase(), s: p.ssid || '', r: +p.rssi, c: +p.canal || 0, ban: p.b || '' }); });
  const rutas = {};
  if (obs.length) { const id = nid(); piso.rutas.push({ id, tipo: 'punto', nombre: 'Medición de la herramienta anterior', inicio: marcas[0].t || 0, marcas, equipo: { fuente: 'Herramienta anterior' }, n: obs.length }); rutas[id] = { obs, enlace: [] }; }
  return { proyecto: { formato: 'ondi-wifi', v: 1, id: nid(), nombre: d.nombre || 'Estudio de la herramienta anterior', creado: Date.now(), cambiado: Date.now(),
    ajustes: { banda: D.BANDAS[d.banda] ? d.banda : '5', amb: AMB[d.amb] || 'general', req: REQ[String(d.umbral)] || 'datos', equipo: D.EQUIPOS[d.equipo] ? d.equipo : 'notebook', corr: +d.corr || 0, red: d.ssid && d.ssid !== '*' ? d.ssid : '' },
    pisos: [piso] }, rutas, cambios };
};

/* ---------- el desvío de la placa wifi que mide ----------
   Cerca de un AP (de 1,5 a 5 m, sin paredes en el medio) lo predicho depende casi solo de la potencia y la ganancia de
   la hoja de datos y del espacio libre (ITU-R P.525): ahí el modelo erra poco y lo que sobra es, sobre todo, cuánto lee
   de más o de menos la placa. Se toma la mediana de (medido − predicho) de esas lecturas. No separa la placa de un AP
   configurado con otra potencia: por eso se muestra y se aplica solo si la persona quiere.
   grupos: [{ ap (como lo calcula el motor), obs: [{x, y, r}] }] · ctx: contexto sin calibrar (con P) */
M.desvioPlaca = function (grupos, ctx, banda, opc = {}) {
  const dmin = opc.dmin ?? 1.5, dmax = opc.dmax ?? 5, difs = [], porAP = {};
  for (const { ap, obs } of grupos) { const R = M.radio(ap, banda); if (!R) continue;
    for (const o of obs) { const d = Math.hypot(o.x - ap.x, o.y - ap.y); if (d < dmin || d > dmax) continue;
      let pared = false; for (const w of ctx.paredesCrudas || []) if (cruce(ap.x, ap.y, o.x, o.y, w.a[0], w.a[1], w.b[0], w.b[1]) >= 0) { pared = true; break; } if (pared) continue;
      const p = M.senalEn(ctx, ap, banda, o.x, o.y); if (!(p > -120)) continue; difs.push(o.r - p); porAP[ap.id] = (porAP[ap.id] || 0) + 1; } }
  if (difs.length < (opc.min || 10)) return { n: difs.length, aps: Object.keys(porAP).length, error: true };
  const ord = difs.slice().sort((a, b) => a - b), med = ord.length % 2 ? ord[(ord.length - 1) / 2] : (ord[ord.length / 2 - 1] + ord[ord.length / 2]) / 2;
  const mu = difs.reduce((s, x) => s + x, 0) / difs.length, sd = Math.sqrt(difs.reduce((s, x) => s + (x - mu) * (x - mu), 0) / difs.length);
  return { n: difs.length, aps: Object.keys(porAP).length, mediana: Math.round(med * 10) / 10, sd: Math.round(sd * 10) / 10, corr: -Math.round(med) };
};

if (typeof module !== 'undefined' && module.exports) module.exports = M;
raiz.OndiModelo = M;
})(typeof self !== 'undefined' ? self : this);
