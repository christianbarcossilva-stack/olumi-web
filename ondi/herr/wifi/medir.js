/* Ondi Wifi · medir con Ondi Scanner (el programa de la compu que lee el wifi), caminando o parado en un punto.
   Caminando: se toca el plano donde uno arranca y cada vez que dobla; cada red que oye la compu se ubica en el
   recorrido según la hora en que la oyó (Ondi Scanner dice hace cuánto oyó cada una). Nada se inventa: donde no
   se midió no hay dato. */
(function () {
'use strict';
const OW = window.OW = window.OW || {};
const D = window.OndiDatos, M = window.OndiModelo;

/* ---------- el programa ---------- */
const S = OW.S = { est: null, ult: null, err: 0, viejo: false };
OW.puente = () => window.OndiPuente || null;
OW.chequearScanner = async function () {
  const P = OW.puente(); if (!P) { S.est = { abierto: false, sinPuente: true }; OW.pintarScanner && OW.pintarScanner(); return S.est; }
  try { S.est = await P.estado(); } catch (e) { S.est = { abierto: false }; }
  if (S.est && S.est.emparejado) S.codigoMal = S.codigoProbado = false;
  OW.pintarScanner && OW.pintarScanner(); return S.est;
};
OW.scannerListo = () => !!(S.est && S.est.abierto && S.est.emparejado);
// el programa está abierto pero no acepta el código: el que estaba guardado ya no sirve (Ondi Scanner se abrió de nuevo
// con otro) o el que se acaba de poner está mal. Eso sí es un error; no haber puesto nunca un código, no.
OW.codigoCambio = () => { if (S.codigoMal) return true; try { return !!localStorage.getItem('ondi.tec.cod'); } catch (e) { return false; } };
// una lectura suelta para mostrar cómo está (señal de ahora, permisos del sistema) antes de medir
OW.probarLectura = async function () {
  if (!OW.scannerListo() || C.activo) return; const P = OW.puente();
  try { const L = OW.normalizar(await P.wifi()); if (L) { S.ult = L; S.err = 0; } } catch (e) { S.err++; if (e && e.codigo) { S.est = Object.assign({}, S.est, { emparejado: false }); S.codigoMal = true; } }
  OW.pintarScanner && OW.pintarScanner();
};

// una lectura de Ondi Scanner, pareja venga de la versión que venga
const bandaDe = (b, c) => b || (c > 0 && c <= 14 ? '2.4' : c > 0 ? '5' : '');
OW.normalizar = function (w) {
  if (!w) return null;
  const t = w.t ? Math.round(w.t * 1000) : Date.now();
  const red = r => ({ b: String(r.bssid || '').toUpperCase(), s: r.ssid || '', r: Math.round(+r.rssi), c: +r.canal || 0, ban: bandaDe(r.banda, +r.canal), w: +r.ancho || 0, n: +r.ruido || 0,
    e: r.edad != null ? +r.edad : null, u: r.uso != null ? +r.uso : null, k: r.clientes != null ? +r.clientes : null, g: +r.gen || 0, ap: !!r.aprox, tasa: +r.tasa || 0 });
  const redes = (w.redes || []).filter(r => r && r.rssi != null && +r.rssi < 0 && +r.rssi > -120).map(red);
  const a = w.actual && w.actual.rssi != null && +w.actual.rssi < 0 ? red(w.actual) : null;
  return { t, seq: w.seq, fuente: w.fuente || '', exacto: w.exacto !== false && !redes.some(r => r.ap), adaptador: w.adaptador || '', permiso: w.permiso || '', actual: a, redes,
    conEdad: redes.some(r => r.e != null), sinNombres: redes.length > 0 && redes.every(r => !r.b && !r.s) };
};

/* ---------- medir ---------- */
const C = OW.C = { activo: false, tipo: '', pausa: false, sonido: 0, ruta: null, datos: null, seq: -1, ultObs: new Map(), tm: 0, err: 0, ult: null, n: 0, punto: null };
const ahora = () => Date.now();

async function leerUna() {
  const P = OW.puente(); if (!P) throw new Error('sin puente');
  return OW.normalizar(await P.wifi());
}
// guarda lo nuevo de una lectura: cada red con la hora en que se oyó (sin repetir la misma escucha) y la red conectada
function guardarLectura(L) {
  const d = C.datos;
  for (const r of L.redes) {
    const to = L.t - (r.e != null ? r.e : 0), k = r.b || ('?' + r.s + r.c);
    const prev = C.ultObs.get(k); if (prev != null && Math.abs(prev - to) < 250 && r.e != null) continue; // la misma escucha que ya estaba (Windows repite el último escaneo)
    if (prev != null && r.e == null && prev === L.t) continue;
    C.ultObs.set(k, r.e != null ? to : L.t);
    const o = { t: to, b: r.b, s: r.s, r: r.r, c: r.c, ban: r.ban, w: r.w }; if (r.n) o.n = r.n; if (r.ap) o.ap = 1; if (r.u != null) o.u = r.u;
    if (C.tipo === 'punto') o.k = C.ruta.marcas.length - 1;
    d.obs.push(o);
  }
  if (L.actual) { const a = L.actual; const o = { t: L.t, b: a.b, s: a.s, r: a.r, c: a.c, ban: a.ban, w: a.w }; if (a.tasa) o.tasa = a.tasa; if (a.n) o.n = a.n; if (C.tipo === 'punto') o.k = C.ruta.marcas.length - 1; d.enlace.push(o); }
}
async function bucle() {
  if (!C.activo) return;
  const t0 = ahora();
  try { const L = await leerUna(); if (L && L.seq !== C.seq) { C.seq = L.seq; C.ult = L; C.err = 0; C.n++; S.ult = L;
      if (!C.pausa) { const n0 = C.datos.obs.length; guardarLectura(L);
        // caminando, un clic suave con cada escaneo nuevo (no con cada red): se oye que sigue midiendo sin mirar la pantalla
        if (C.tipo === 'caminar' && C.datos.obs.length > n0 && ahora() - C.sonido > 800) { C.sonido = ahora(); UTsonidoTocar('clic'); } } } }
  catch (e) { C.err++; if (C.err === 3) UTsonidoTocar('no'); if (e && e.codigo) { S.est = Object.assign({}, S.est, { emparejado: false }); S.codigoMal = true; OW.pintarScanner && OW.pintarScanner(); } }
  OW.pintarMedicion && OW.pintarMedicion(); OW.redibujar && OW.redibujar();
  if (C.activo) C.tm = setTimeout(bucle, Math.max(120, 350 - (ahora() - t0)));
}
function base(tipo, x, y) {
  const n = OW.pisoActual().rutas.filter(r => r.tipo === tipo).length + 1;
  return { id: OW.nid(), tipo, nombre: (OW.t ? OW.t(tipo === 'caminar' ? 'Recorrido' : 'Punto') : tipo === 'caminar' ? 'Recorrido' : 'Punto') + ' ' + n, inicio: ahora(), fin: 0, marcas: [{ x, y, t: ahora() }], n: 0,
    equipo: { fuente: (S.ult && S.ult.fuente) || (S.est && S.est.so) || '', adaptador: (S.ult && S.ult.adaptador) || '', exacto: S.ult ? S.ult.exacto : true } };
}
OW.empezarCaminar = function (x, y) {
  if (!OW.scannerListo()) { UTsonidoTocar('no'); OW.toast('Para medir caminando hace falta Ondi Scanner abierto y conectado: mirá el panel de la derecha.'); OW.mostrarTab('detalles'); return false; }
  Object.assign(C, { activo: true, tipo: 'caminar', pausa: false, ruta: base('caminar', x, y), datos: { obs: [], enlace: [] }, seq: -1, ultObs: new Map(), err: 0, n: 0 });
  UTsonidoTocar('equipo'); bucle(); OW.pintarMedicion(); return true;
};
OW.marcarCamino = function (x, y) {
  if (!C.activo || C.tipo !== 'caminar') return;
  if (C.pausa) { C.pausa = false; C.ruta.marcas.push({ x, y, t: ahora(), corte: true }); } else C.ruta.marcas.push({ x, y, t: ahora() });
  UTsonidoTocar('clic'); OW.pintarMedicion(); OW.redibujar();
};
OW.pausarCaminar = function () { if (!C.activo) return; C.pausa = !C.pausa; if (C.pausa) C.ruta.marcas.push(Object.assign({}, C.ruta.marcas[C.ruta.marcas.length - 1], { t: ahora() })); OW.pintarMedicion(); OW.redibujar(); };
OW.deshacerMarca = function () { if (!C.activo || C.ruta.marcas.length < 2) return false; C.ruta.marcas.pop(); OW.redibujar(); OW.pintarMedicion(); return true; };
OW.terminarMedicion = function (descartar) {
  if (!C.activo) return; clearTimeout(C.tm); C.activo = false;
  const r = C.ruta, d = C.datos; r.fin = ahora();
  if (descartar || !d.obs.length && !d.enlace.length) { C.ruta = null; OW.pintarMedicion(); OW.redibujar(); if (!descartar) { UTsonidoTocar('no'); OW.toast('No llegó ninguna lectura de Ondi Scanner: no se guardó nada.'); } return; }
  if (C.tipo === 'caminar' && !C.pausa) r.marcas.push(Object.assign({}, r.marcas[r.marcas.length - 1], { t: r.fin }));
  r.n = d.obs.length;
  OW.agregarRuta(r, d);
  C.ruta = null; C.ult = null; UTsonidoTocar('listo');
  OW.toast(C.tipo === 'caminar' ? `Recorrido guardado: ${d.obs.length} lecturas de ${new Set(d.obs.map(o => o.b)).size} redes.` : `Punto medido: ${new Set(d.obs.map(o => o.b)).size} redes.`);
  OW.pintarMedicion();
};
// parado: junta lecturas unos segundos (al menos dos escaneos nuevos) y guarda el promedio de cada red en ese lugar
OW.medirPunto = function (x, y) {
  if (C.activo) return;
  if (!OW.scannerListo()) { UTsonidoTocar('no'); OW.toast('Para medir hace falta Ondi Scanner abierto y conectado: mirá el panel de la derecha.'); OW.mostrarTab('detalles'); return; }
  const r = base('punto', x, y), t0 = ahora(); r.marcas[0].t = t0;
  Object.assign(C, { activo: true, tipo: 'punto', pausa: false, ruta: r, datos: { obs: [], enlace: [] }, seq: -1, ultObs: new Map(), err: 0, n: 0, punto: { t0, x, y } });
  const vigilar = () => { if (!C.activo || C.tipo !== 'punto') return;
    const dt = ahora() - t0, frescas = C.datos.obs.filter(o => o.t >= t0 - 300).length;
    C.punto.avance = Math.min(1, dt / 4000);
    if ((dt >= 4000 && C.n >= 2 && (frescas > 0 || !C.ult || !C.ult.conEdad)) || dt > 14000) {
      // solo lo que se oyó después de pararse ahí (lo de antes puede ser de otro lugar)
      if (frescas > 0) C.datos.obs = C.datos.obs.filter(o => o.t >= t0 - 300);
      C.datos.obs = promediar(C.datos.obs); OW.terminarMedicion(); return; }
    OW.pintarMedicion(); setTimeout(vigilar, 250); };
  UTsonidoTocar('clic'); bucle(); vigilar();
};
// el promedio (en dB) de cada red durante la medición parada
function promediar(obs) { const G = new Map(); for (const o of obs) { const k = o.b || '?' + o.s + o.c; const g = G.get(k); if (g) { g.sr += o.r; g.n++; } else G.set(k, Object.assign({}, o, { sr: o.r, n: 1 })); }
  return [...G.values()].map(g => { const o = Object.assign({}, g, { r: Math.round(g.sr / g.n * 10) / 10 }); delete o.sr; delete o.n; return o; }); }
const UTsonidoTocar = n => { try { window.UTsonido && window.UTsonido.tocar(n); } catch (e) {} };

/* ---------- dónde quedó cada lectura ---------- */
// caminando: entre dos marcas, según la hora (a paso parejo). Antes de la primera o después de la última, en la
// punta (si pasó poco tiempo). Tramos «cortados» (pausa) no tienen lecturas.
OW.posicionar = function (ruta, lista) {
  const out = [], m = ruta.marcas; if (!m || !m.length) return out;
  for (const o of lista) {
    if (ruta.tipo === 'punto') { const q = m[o.k || 0] || m[0]; out.push(Object.assign({ x: q.x, y: q.y }, o)); continue; }
    if (o.t < m[0].t) { if (m[0].t - o.t <= 1500) out.push(Object.assign({ x: m[0].x, y: m[0].y }, o)); continue; }
    let lo = 0, hi = m.length - 1; if (o.t >= m[hi].t) { if (!ruta.fin || o.t <= ruta.fin + 600) out.push(Object.assign({ x: m[hi].x, y: m[hi].y }, o)); continue; }
    while (hi - lo > 1) { const md = (lo + hi) >> 1; if (m[md].t <= o.t) lo = md; else hi = md; }
    const a = m[lo], b = m[hi]; if (b.corte) continue;
    const f = (o.t - a.t) / Math.max(1, b.t - a.t); out.push(Object.assign({ x: a.x + (b.x - a.x) * f, y: a.y + (b.y - a.y) * f }, o));
  }
  return out;
};

/* ---------- lo medido de un piso, por radio ---------- */
// red: el nombre de la red del cliente ('' = la que estaba conectada la compu; '*' = todas)
OW.redDefecto = function (piso) {
  const c = new Map(); for (const ru of piso.rutas) { const d = OW.E.rutas[ru.id]; if (!d) continue; for (const o of d.enlace || []) if (o.s) c.set(o.s, (c.get(o.s) || 0) + 1); }
  if (!c.size) for (const ru of piso.rutas) { const d = OW.E.rutas[ru.id]; if (d) for (const o of d.obs) if (o.s) c.set(o.s, (c.get(o.s) || 0) + 1); }
  return [...c.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] || '';
};
OW.redesVistas = function (piso) {
  const c = new Map(); for (const ru of piso.rutas) { const d = OW.E.rutas[ru.id]; if (d) for (const o of d.obs) if (o.s) c.set(o.s, (c.get(o.s) || 0) + 1); }
  return [...c.entries()].sort((a, b) => b[1] - a[1]).map(x => x[0]);
};
OW.medidos = function (piso, banda, red, corr) {
  const G = new Map(); let total = 0, sinMac = 0, aprox = false; const conec = [], ruidos = [];
  for (const ru of piso.rutas) { const d = OW.E.rutas[ru.id]; if (!d) continue;
    for (const o of OW.posicionar(ru, d.obs)) { total++; if (o.ap) aprox = true; if (!o.b) { sinMac++; continue; } if ((o.ban || bandaDe('', o.c)) !== banda) continue; if (red !== '*' && red && o.s !== red) continue;
      if (o.n < -60 && o.n > -120) ruidos.push(o.n); // el ruido que dio la placa en ese canal (Mac y Linux lo dan)
      const k = M.claveRadio(o.b, banda, o.c); let g = G.get(k); if (!g) G.set(k, g = { clave: k, obs: [], ssids: new Set(), bssids: new Set(), canal: o.c, ancho: 0, max: -200, uso: null, n: 0 });
      g.obs.push({ x: o.x, y: o.y, r: o.r + corr }); g.ssids.add(o.s || 'red oculta'); g.bssids.add(o.b); if (o.w > g.ancho) g.ancho = o.w; if (o.r > g.max) g.max = o.r; if (o.u != null) g.uso = o.u; g.n++; }
    for (const o of OW.posicionar(ru, d.enlace || [])) if ((o.ban || bandaDe('', o.c)) === banda || !o.ban) conec.push({ x: o.x, y: o.y, r: o.r + corr, b: o.b, s: o.s, c: o.c, w: o.w });
  }
  // sin MAC (la Mac las esconde): se usa la señal de la red conectada, sin separar por access point
  if (!G.size && conec.length) { const g = { clave: 'conectada', obs: conec.map(o => ({ x: o.x, y: o.y, r: o.r })), ssids: new Set([conec[0].s || 'red conectada']), bssids: new Set(), canal: conec[0].c || 0, ancho: conec[0].w || 0, max: Math.max(...conec.map(o => o.r - corr)), n: conec.length, soloConectada: true }; G.set('conectada', g); }
  const grupos = [...G.values()].sort((a, b) => b.max - a.max);
  // sin el ancho (programa viejo o la Mac sin la app) se supone 20 MHz: lo más prudente para velocidad e interferencia
  grupos.forEach(g => { g.anchoSupuesto = !g.ancho; if (!g.ancho) g.ancho = 20; g.bloque = g.canal ? D.bloque(banda, g.canal, g.ancho) : null; });
  // el piso de ruido medido (la mediana, con al menos 5 lecturas): la SNR de lo medido usa ese y no el teórico
  const ord = ruidos.sort((a, b) => a - b), ruido = ord.length >= 5 ? ord[ord.length >> 1] : null;
  return { grupos, total, sinMac, aprox, ruido, soloConectada: grupos.length === 1 && grupos[0].soloConectada };
};
})();
