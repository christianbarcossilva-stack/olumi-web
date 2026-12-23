/* Ondi Wifi · el informe para el cliente, en PDF (con el módulo común ondi/herr/comun/informe.js, sin internet).
   Portada; por piso y banda el mapa predicho y el medido, el cumplimiento de cada zona, los APs con su canal y potencia y
   el plan de canales; de dónde salen los números y su margen; y la lista de materiales (APs, switch PoE y cable).
   Para armarlo recorre cada piso y banda con el mismo cálculo de la pantalla y después deja todo como estaba. */
(function () {
'use strict';
const OW = window.OW = window.OW || {};
const D = window.OndiDatos, M = window.OndiModelo;
const $ = s => document.querySelector(s);
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fmt = (v, n = 0) => (v < 0 ? '−' : '') + Math.abs(v).toFixed(n).replace('.', ',');
const ls = { get: k => { try { return localStorage.getItem(k); } catch (e) { return null; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch (e) {} } };
const espera = ms => new Promise(r => setTimeout(r, ms));
const POE_AT = 30, MARGEN_POE = .2; // IEEE 802.3at: 30 W por puerto en el switch · margen de trabajo (práctica, no norma)
const PUERTOS = [8, 16, 24, 48];

/* ---------- lo que hay en el proyecto ---------- */
const bandasUsadas = p => D.ORDEN_BANDAS.filter(b => p.pisos.some(pi => pi.aps.some(a => M.radio(OW.apCalc(a), b))));
const modelosUsados = p => { const c = {}; for (const pi of p.pisos) for (const a of pi.aps) c[a.modelo] = (c[a.modelo] || 0) + 1; return c; };
const hayMedido = (p, pi) => (pi ? [pi] : p.pisos).some(x => x.rutas.length > 0);
const totalAPs = p => p.pisos.reduce((s, pi) => s + pi.aps.length, 0);

/* ---------- el cable: del rack a cada AP ----------
   Criterio (estimado, dicho en el informe): por el techo en ángulo recto (no en diagonal: los cables van por bandeja o
   cielorraso siguiendo las paredes), más subir del rack al techo y bajar al AP (la altura del piso), más la diferencia de
   altura entre pisos, más 3 m de reserva (1,5 m en cada punta) y 10 % de desperdicio. TIA-568: el enlace fijo llega hasta 90 m. */
OW.cableAP = function (p, pi, a) {
  const r = p.rack; if (!r) return null; const pr = p.pisos.find(x => x.id === r.piso); if (!pr) return null;
  const z = OW.zBase(p.pisos), iR = p.pisos.indexOf(pr), iA = p.pisos.indexOf(pi), dz = Math.abs(z[iA] - z[iR]);
  const horiz = Math.abs(a.x - r.x) + Math.abs(a.y - r.y), vert = (+pr.alto || 3) + dz;
  return Math.ceil((horiz + vert + 3) * 1.1);
};

/* ---------- la lista de materiales (la usan el PDF y la planilla) ---------- */
OW.materiales = function (p) {
  const mod = modelosUsados(p), poe = p.ajustes.poe || {}, nAP = totalAPs(p); let wTot = 0, sinDato = 0;
  const aps = Object.entries(mod).map(([k, n]) => { const m = D.MODELOS[k] || D.MODELOS.generico, w = poe[k] || m.poe || POE_AT, origen = poe[k] ? 'cargado' : m.poe ? 'hoja' : 'sin';
    if (origen === 'sin') sinDato += n; wTot += w * n; return { k, m, n, w, origen }; });
  const puertos = PUERTOS.find(x => x >= nAP + 1), presu = Math.ceil(wTot * (1 + MARGEN_POE));
  let cable = null; if (p.rack) { const filas = []; let total = 0, largos = 0; for (const pi of p.pisos) for (const x of pi.aps) { const mt = OW.cableAP(p, pi, x); total += mt; if (mt > 90) largos++; filas.push({ ap: x.nombre, piso: pi.nombre, m: mt }); } cable = { filas, total, largos }; }
  return { aps, nAP, wTot, sinDato, puertos, presu, cable, exterior: aps.filter(x => x.m.ext).reduce((s, x) => s + x.n, 0) };
};
const GEN = { '6': 'Wi-Fi 6', '6E': 'Wi-Fi 6E', '7': 'Wi-Fi 7' };
OW.materialesCSV = function (p) {
  const B = OW.materiales(p), q = v => { const t = String(v == null ? '' : v); return /[;"\n]/.test(t) ? '"' + t.replace(/"/g, '""') + '"' : t; }, n = v => String(v).replace('.', ',');
  const L = [['Tipo', 'Descripción', 'Cantidad', 'Unidad', 'Detalle']];
  for (const x of B.aps) L.push(['Access point', x.m.marca + ' ' + x.m.n, x.n, 'u', [GEN[x.m.gen], D.ORDEN_BANDAS.filter(b => x.m.b[b]).map(b => D.BANDAS[b].corto).join(' / ') + ' GHz', x.m.ext ? 'de exterior' : '', OW.clasePoE(x.w) + ' ' + n(x.w) + ' W' + (x.origen === 'sin' ? ' (sin dato: máximo de 802.3at)' : '')].filter(Boolean).join(' · ')]);
  L.push(['Switch PoE', (B.puertos ? B.puertos + ' puertos o más' : (B.nAP + 1) + ' puertos o más (varios switches)') + ', presupuesto PoE de ' + B.presu + ' W o más', 1, 'u', 'Un puerto PoE por AP + uno de subida; consumo de los APs ' + n(Math.round(B.wTot * 10) / 10) + ' W + ' + Math.round(MARGEN_POE * 100) + ' % de margen']);
  if (B.cable) { L.push(['Cable UTP categoría 6 o superior', 'Total estimado', B.cable.total, 'm', 'Del rack a cada AP por el techo, con 3 m de reserva y 10 % de desperdicio']);
    for (const c of B.cable.filas) L.push(['Cable a un AP', c.ap + ' (' + c.piso + ')', c.m, 'm', c.m > 90 ? 'Más de 90 m: supera el enlace fijo de TIA-568' : '']); }
  else L.push(['Cable UTP categoría 6 o superior', 'Uno por AP (marcá el rack para estimar los metros)', B.nAP, 'tiradas', '']);
  return L.map(r => r.map(q).join(';')).join('\r\n') + '\r\n';
};

/* ---------- el diálogo ---------- */
OW.dlgInforme = function () {
  const E = OW.E, p = E.p, bs = bandasUsadas(p), elegidas = (p.ajustes.informe && p.ajustes.informe.bandas) || [p.ajustes.banda].filter(b => bs.includes(b)), mod = modelosUsados(p), poe = p.ajustes.poe || {};
  if (!totalAPs(p)) { OW.dialogo('Informe para el cliente', '<p>Para el informe hace falta al menos un access point en el plano.</p>'); return; }
  const autor = p.autor || ls.get('ondi.wifi.autor') || '';
  OW.dialogo('Informe para el cliente', `<form class="inf-form" data-f="informe">
    <div class="inf-dos"><label><span>Cliente</span><input name="cliente" value="${esc(p.cliente || '')}" maxlength="80" placeholder="Nombre del cliente"></label>
    <label><span>Hecho por</span><input name="autor" value="${esc(autor)}" maxlength="80" placeholder="Tu nombre o el de la empresa"></label></div>
    <fieldset><legend>Bandas</legend>${bs.map(b => `<label class="chk"><input type="checkbox" name="banda" value="${b}" ${elegidas.includes(b) || !elegidas.length && b === bs[0] ? 'checked' : ''}> ${esc(D.BANDAS[b].n)}</label>`).join('')}</fieldset>
    ${hayMedido(p) ? '<label class="chk"><input type="checkbox" name="medido" checked> Incluir lo medido con Ondi Scanner (mapa y cumplimiento medido)</label>' : '<p class="nota">No hay mediciones: el informe va solo con lo predicho.</p>'}
    <fieldset><legend>Lista de materiales</legend>
      <p class="nota" style="margin:0 0 6px">Consumo PoE máximo de cada modelo. Ondi Wifi pone el de la hoja de datos cuando lo tiene; si no, presupuesta ${POE_AT} W por puerto (el máximo de IEEE 802.3at), lo más prudente. Cambialo si hace falta.</p>
      <div class="inf-poe">${Object.keys(mod).map(k => { const m = D.MODELOS[k] || D.MODELOS.generico; return `<label><span>${esc(m.marca + ' ' + m.n)} <small>× ${mod[k]}</small></span><span class="con"><input type="number" name="poe" data-m="${esc(k)}" value="${poe[k] || ''}" min="1" max="90" step="0.1" placeholder="${m.poe ? String(m.poe).replace('.', ',') : POE_AT}"><small>W</small></span></label>`; }).join('')}</div>
      <div class="inf-rack"><span>${p.rack ? `Rack marcado en ${esc((p.pisos.find(x => x.id === p.rack.piso) || {}).nombre || 'un piso')}: se estiman los metros de cable.` : 'Marcá dónde va el rack o el switch para estimar los metros de cable.'}</span><button type="button" class="btn" data-a="rack">${p.rack ? 'Moverlo' : 'Marcar el rack'}</button></div>
    </fieldset>
    <div class="btns"><button class="btn pri"><svg class="i"><use href="#i-informe"/></svg>Armar el PDF</button><button type="button" class="btn" data-csv="1" title="La lista de materiales en una planilla (se abre con Excel o Numbers)"><svg class="i"><use href="#i-bajar"/></svg>Lista de materiales (CSV)</button></div>
    <p class="nota">Sin precios. Lo estimado dice que es estimado y cada número dice de dónde sale.</p></form><div class="inf-prog" hidden></div>`);
};
function leerForm(f) { const E = OW.E, p = E.p, bandas = [...f.querySelectorAll('[name=banda]:checked')].map(x => x.value);
  OW.hacer('Datos del informe', () => { p.cliente = f.cliente.value.trim(); p.autor = f.autor.value.trim(); if (bandas.length) p.ajustes.informe = { bandas };
    const poe = {}; for (const i of f.querySelectorAll('[name=poe]')) { const v = parseFloat(i.value.replace(',', '.')); if (v > 0 && v <= 90) poe[i.dataset.m] = v; } p.ajustes.poe = poe; }, false);
  ls.set('ondi.wifi.autor', p.autor); return bandas; }
document.addEventListener('click', e => { const b = e.target.closest('[data-csv]'); if (!b) return; const f = b.closest('form'); if (f) leerForm(f);
  const p = OW.E.p; OW.bajar(new Blob(['\uFEFF' + OW.materialesCSV(p)], { type: 'text/csv;charset=utf-8' }), OW.nombreArchivo(p.nombre + ' materiales', '.csv')); OW.sonar('listo'); OW.toast('Bajada la lista de materiales (CSV).'); });
document.addEventListener('submit', async e => {
  const f = e.target; if (f.dataset.f !== 'informe') return; e.preventDefault(); const E = OW.E, p = E.p;
  const bandas = leerForm(f); if (!bandas.length) { OW.toast('Elegí al menos una banda.'); return; }
  const prog = $('.inf-prog'); f.hidden = true; prog.hidden = false;
  try { const r = await OW.armarInforme({ bandas, medido: !f.medido || f.medido.checked, avance: t => { prog.innerHTML = `<div class="prog"><i style="width:${Math.round(t.k * 100)}%"></i></div><p>${esc(t.txt)}</p>`; } });
    OW.ultimoInforme = r; r.inf.bajar(OW.nombreArchivo(p.nombre + ' informe wifi', '.pdf')); OW.sonar('listo');
    prog.innerHTML = `<div class="aviso bien"><b>Informe listo</b><span>${r.paginas} páginas · ${Math.round(r.bytes / 1024)} kB. Se bajó como ${esc(OW.nombreArchivo(p.nombre + ' informe wifi', '.pdf'))}.</span></div><div class="btns"><button class="btn" data-a="informe">Armarlo de nuevo</button></div>`; }
  catch (err) { console.warn(err); OW.sonar('no'); prog.innerHTML = `<div class="aviso mal"><b>No se pudo armar el informe</b><span>${esc(err.message || err)}</span></div><div class="btns"><button class="btn" data-a="informe">Probar de nuevo</button></div>`; }
});

/* ---------- recorrer pisos y bandas con el cálculo de la pantalla ---------- */
async function esperarCalculo(pisoId, banda, fuente) {
  const t0 = Date.now(); await espera(60);
  while (Date.now() - t0 < 60000) { const C = OW.calor;
    if (!OW.ocupado() && C && C.piso === pisoId && C.banda === banda && C.fuente === fuente && OW.E.calc && OW.E.calc.banda === banda && (fuente !== 'pred' || C.listo)) { await espera(40); if (!OW.ocupado()) return C; }
    await espera(80); }
  throw new Error('El cálculo tardó demasiado.');
}
function captura(ancho) { // el mapa del piso tal como se ve, en colores de día, con nombres; JPEG para el PDF
  const pi = OW.pisoActual(), L = OW.limites(pi), w = L.x1 - L.x0, h = L.y1 - L.y0, alto = Math.round(Math.min(ancho * 1.25, Math.max(ancho * .35, ancho * h / w)));
  return OW.lamina(ancho, alto, { escala: 2, margen: 10, etiquetas: true }).toDataURL('image/jpeg', .86);
}
// los pares de APs del piso en el mismo canal que se oyen fuerte (más de −82 dBm, el umbral de 802.11 para compartir el aire)
function cocanal(C, rej) {
  const out = [], pred = C.pred.filter(c => c.ap.propio && c.bloque);
  for (let i = 0; i < pred.length; i++) for (let j = i + 1; j < pred.length; j++) { const a = pred[i], b = pred[j]; if (D.solape(a.bloque, b.bloque) <= 0) continue;
    const celda = ap => { const x = Math.floor((ap.x - rej.x0) / rej.res), y = Math.floor((ap.y - rej.y0) / rej.res); return Math.max(0, Math.min(rej.ny - 1, y)) * rej.nx + Math.max(0, Math.min(rej.nx - 1, x)); };
    const s = Math.max(a.r[celda(b.ap)], b.r[celda(a.ap)]); if (s >= D.CCA) out.push([a.ap.nombre, b.ap.nombre, s]); }
  return out;
}

OW.armarInforme = async function (op) {
  const E = OW.E, p = E.p, a = p.ajustes, I = window.OndiInforme; if (!I) throw new Error('Falta el módulo de informes (ondi/herr/comun/informe.js).');
  const antes = { piso: E.pisoId, banda: a.banda, fuente: a.fuente, vista: a.vista, sel: E.sel, herr: E.herr };
  const avance = op.avance || (() => {}), bandas = op.bandas, conMed = op.medido !== false;
  const pasos = p.pisos.length * bandas.length * (conMed ? 2 : 1); let hecho = 0;
  const R = {}; // R[piso][banda] = { pred: {img, cumple, aps, co}, med: {...} }
  try {
    E.sel = null; if (E.herr !== 'sel') OW.setHerr('sel');
    for (const pi of p.pisos) { R[pi.id] = {};
      for (const b of bandas) { const r = R[pi.id][b] = {};
        for (const fuente of conMed && pi.rutas.length ? ['pred', 'med'] : ['pred']) {
          avance({ k: hecho / pasos, txt: `Calculando ${pi.nombre}, ${D.BANDAS[b].n}, ${fuente === 'pred' ? 'lo predicho' : 'lo medido'}…` });
          E.pisoId = pi.id; a.banda = b; a.fuente = fuente; a.vista = 'senal'; OW.pintarTodo(); OW.recalcular();
          const C = await esperarCalculo(pi.id, b, fuente);
          r[fuente] = { img: C.V ? captura(1100) : null, cumple: Object.assign({}, OW.cumplimiento), lecturas: fuente === 'med' ? C.med.reduce((s, m) => s + m.g.n, 0) : 0, radios: C.med.length };
          if (fuente === 'pred') { r.co = cocanal(C, C.rej); const K = OW.capac && OW.capac.piso === pi.id && OW.capac.banda === b ? OW.capac : null;
            r.cap = K && { total: K.total, sinCob: K.sinCob, frac: K.frac, aps: K.aps.filter(x => x.ap.propio).map(x => ({ nombre: x.ap.nombre, idx: x.ap.idx, clientes: x.clientes, mbps: x.mbps, aire: x.aire, canal: x.canal })) }; }
          hecho++; } } }
  } finally {
    E.pisoId = antes.piso; a.banda = antes.banda; a.fuente = antes.fuente; a.vista = antes.vista; E.sel = antes.sel; OW.pintarTodo(); OW.recalcular();
  }
  avance({ k: .98, txt: 'Armando el PDF…' });
  return componerPDF(p, R, bandas, conMed, I);
};

/* ---------- el PDF ---------- */
async function componerPDF(p, R, bandas, conMed, I) {
  const a = p.ajustes, amb = D.AMBIENTES[a.amb] || D.AMBIENTES.general, eq = D.EQUIPOS[a.equipo] || D.EQUIPOS.notebook, hoy = new Date();
  const fecha = hoy.toLocaleDateString('es-UY', { day: 'numeric', month: 'long', year: 'numeric' }), nAP = totalAPs(p), medidoAlgo = conMed && hayMedido(p);
  const inf = I.crear({ titulo: p.nombre, marca: 'Ondi Wifi', color: '#0B5FFF', autor: p.autor || '' });
  let logo = null; try { logo = await I.cargarImagen(new URL('icono.svg', location.href).href); } catch (e) {}
  const primero = R[p.pisos[0].id][bandas[0]];
  inf.portada({ logo, herramienta: 'Ondi Wifi', lema: 'Cobertura wifi predicha y medida', titulo: p.nombre, subtitulo: medidoAlgo ? 'Estudio de cobertura wifi: diseño predicho y verificación medida en el lugar' : 'Estudio de cobertura wifi: diseño predicho',
    datos: [['Cliente', p.cliente || '—'], ['Fecha', fecha], ['Hecho por', p.autor || '—'], ['Pisos', String(p.pisos.length)], ['Access points', String(nAP)], ['Bandas', bandas.map(b => D.BANDAS[b].n).join(', ')]],
    imagen: primero.pred && primero.pred.img, nota: 'Mapa de la portada: señal predicha en ' + p.pisos[0].nombre + ', ' + D.BANDAS[bandas[0]].n + '. Rojo es señal floja y verde fuerte; la línea punteada marca lo que pide el cliente.' });

  // ---- resumen ----
  inf.seccion('Resumen'); // la portada ya deja la hoja siguiente lista
  const req0 = OW.req(a.req);
  inf.texto(`Se estudió la cobertura wifi de ${p.pisos.length === 1 ? 'un piso' : p.pisos.length + ' pisos'} con ${nAP} access point${nAP === 1 ? '' : 's'}. Lo que pide el cliente donde no hay una zona con otro pedido: ${OW.reqNombre(req0)} (${OW.reqTexto(req0)}).${medidoAlgo ? ' Además se midió en el lugar caminando con Ondi Scanner.' : ''}`);
  const filasRes = [];
  for (const pi of p.pisos) for (const b of bandas) { const r = R[pi.id][b]; for (const z of pi.zonas) { if (z.pts.length < 3) continue; const cp = r.pred && r.pred.cumple[z.id], cm = r.med && r.med.cumple[z.id];
    filasRes.push([pi.nombre, z.nombre, D.BANDAS[b].corto + ' GHz', celdaPc(cp), r.med ? celdaPc(cm) : '—']); } }
  if (filasRes.length) inf.tabla({ columnas: ['Piso', 'Zona', 'Banda', 'Cumple (predicho)', 'Cumple (medido)'], filas: filasRes, anchos: [1.4, 2, .9, 1.3, 1.3], alinear: ['izq', 'izq', 'izq', 'der', 'der'] });
  else inf.nota('No hay zonas dibujadas: el cumplimiento se ve en el mapa de cada piso.');
  inf.nota('Cumple: parte de la zona (en superficie) donde la señal del AP más fuerte, la relación señal/ruido y, si el requisito lo pide, la señal del segundo AP alcanzan lo pedido. Verde 95 % o más, amarillo de 80 a 95 %, rojo menos de 80 %. «Medido» cuenta solo donde hubo lecturas.');

  // ---- cada piso ----
  for (const pi of p.pisos) {
    const L = OW.limites(pi);
    inf.seccion(pi.nombre, { nueva: true, texto: `${fmt(L.x1 - L.x0, 1)} × ${fmt(L.y1 - L.y0, 1)} m · ${pi.aps.length} access point${pi.aps.length === 1 ? '' : 's'} · ${pi.paredes.length} paredes dibujadas${pi.plano ? ' sobre el plano ' + (pi.plano.nombre || '') : ''}.` });
    for (const b of bandas) { const r = R[pi.id][b];
      inf.asegurar(280); inf.subtitulo('Señal en ' + D.BANDAS[b].n);
      const imgs = []; if (r.pred && r.pred.img) imgs.push({ src: r.pred.img, pie: 'Predicha' + (a.usarCal && a.cal && a.cal.banda === b && a.cal.piso === pi.id ? ' (calibrada con lo medido)' : '') });
      if (r.med && r.med.img) imgs.push({ src: r.med.img, pie: `Medida con Ondi Scanner (${r.med.lecturas} lecturas, hasta ${fmt(+a.radioMed || 5, 0)} m de cada una)` });
      if (imgs.length === 2) { inf.imagen(imgs[0].src, { maxAlto: 300, pie: imgs[0].pie }); inf.imagen(imgs[1].src, { maxAlto: 300, pie: imgs[1].pie }); }
      else if (imgs.length) inf.imagen(imgs[0].src, { maxAlto: 420, pie: imgs[0].pie }); else inf.aviso('Ningún AP de este piso tiene ' + D.BANDAS[b].n + '.');
      inf.leyenda(leyendaSenal(OW.req(a.req)));
      // zonas
      const zs = pi.zonas.filter(z => z.pts.length >= 3);
      if (zs.length) inf.tabla({ columnas: ['Zona', 'Lo que necesita', 'Superficie', 'Predicho', r.med ? 'Medido' : ''], filas: zs.map(z => { const q = OW.req(OW.hayReq(z.req) ? z.req : a.req); return [z.nombre, `${q.n} (${OW.reqTexto(q)})`, fmt(M.area(z.pts), 0) + ' m²', celdaPc(r.pred && r.pred.cumple[z.id]), r.med ? celdaPc(r.med.cumple[z.id]) : '']; }),
        anchos: [1.6, 2.8, 1, 1, r.med ? 1 : .01], alinear: ['izq', 'izq', 'der', 'der', 'der'] });
      // APs y canales
      const filas = pi.aps.map((x, i) => { const c = OW.apCalc(x), R0 = M.radio(c, b), m = D.MODELOS[x.modelo] || D.MODELOS.generico, rad = x.radios[b] || {};
        if (!R0) return [{ texto: x.nombre, color: D.HILOS[i % 12][1] }, m.marca + ' ' + m.n, { texto: 'sin ' + D.BANDAS[b].n, gris: true }, '', '', '', ''];
        const dfs = b === '5' && D.BANDAS['5'].dfs.includes(R0.canal) ? ' (DFS)' : '', psc = b === '6' && D.BANDAS['6'].psc.includes(R0.canal) ? ' (PSC)' : '';
        return [{ texto: x.nombre, color: D.HILOS[i % 12][1] }, m.marca + ' ' + m.n, (R0.canal || '—') + dfs + psc + (rad.canal ? '' : ' auto'), R0.ancho + ' MHz', fmt(R0.pot, 0) + ' dBm', fmt(R0.eirp, 1) + ' dBm', fmt(x.z ?? 2.7, 1) + ' m']; });
      inf.tabla({ columnas: ['AP', 'Modelo', 'Canal', 'Ancho', 'Potencia', 'PIRE', 'Altura'], filas, anchos: [1.5, 2.2, 1.2, .9, 1, 1, .8], alinear: ['izq', 'izq', 'izq', 'der', 'der', 'der', 'der'] });
      const usados = pi.aps.map(x => M.radio(OW.apCalc(x), b)).filter(Boolean).map(x => x.canal).filter(Boolean);
      inf.nota(`Plan de canales en ${D.BANDAS[b].n}: ${usados.length ? [...new Set(usados)].sort((x, y) => x - y).join(', ') : 'sin canales'} (ancho del proyecto ${a.anchos[b] || D.BANDAS[b].ancho} MHz${b === '5' ? (a.dfs ? ', con canales DFS' : ', sin canales DFS') : ''}). «auto» es el que eligió Ondi Wifi para que se pisen lo menos posible. PIRE = potencia + ganancia de la antena.`);
      if (r.cap && r.cap.aps.length) { inf.asegurar(120); inf.subtitulo('Capacidad en ' + D.BANDAS[b].n);
        inf.tabla({ columnas: ['AP', 'Equipos', 'Piden', 'Aire propio', 'Aire del canal'], filas: r.cap.aps.map(x => [{ texto: x.nombre, color: D.HILOS[x.idx % 12][1] }, fmt(x.clientes, 0), fmt(x.mbps, 0) + ' Mbps', fmt(x.aire, 0) + ' %', celdaAire(x.canal)]), anchos: [1.8, .9, 1.1, 1, 1.2], alinear: ['izq', 'der', 'der', 'der', 'der'] });
        inf.nota(`${fmt(r.cap.total, 0)} equipos en ${D.BANDAS[b].n} (${Math.round(r.cap.frac * 100)} % de los de las zonas)${r.cap.sinCob >= .5 ? `; ${fmt(r.cap.sinCob, 0)} quedan sin señal para conectarse` : ''}. Cada zona reparte sus equipos en su superficie y cada uno se conecta al AP más fuerte. Aire = lo que pide cada equipo dividido la tasa que sostiene ahí por ${Math.round(D.EFICIENCIA * 100)} % de eficiencia (práctica); el del canal suma los APs en su mismo canal que se oyen a más de −82 dBm. Verde menos de ${D.AIRE.ok} % (lo recomendado por Zebra), amarillo hasta ${D.AIRE.mal} %, rojo más.`); }
      if (r.co && r.co.length) inf.aviso('Comparten el canal y se oyen entre sí (más de −82 dBm, el umbral de 802.11): ' + r.co.map(([x, y, s]) => `${x} y ${y} (${fmt(s, 0)} dBm)`).join('; ') + '. Se reparten el tiempo de aire: conviene otro canal o menos potencia.', { color: '#C8222B' });
      else if (usados.length > 1) inf.nota('Ningún par de APs de este piso comparte el canal oyéndose a más de −82 dBm.');
    }
  }

  // ---- lista de materiales ----
  inf.seccion('Lista de materiales', { nueva: true, texto: 'Lo que hace falta para instalar este diseño. Sin precios.' });
  const mod = modelosUsados(p), BOM = OW.materiales(p), { wTot, sinDato } = BOM;
  inf.tabla({ columnas: ['Access point', 'Wi-Fi', 'Bandas', 'Cantidad'], filas: BOM.aps.map(x => [x.m.marca + ' ' + x.m.n + (x.m.ext ? ' (exterior)' : ''), GEN[x.m.gen] || '', D.ORDEN_BANDAS.filter(b => x.m.b[b]).map(b => D.BANDAS[b].corto).join(' / ') + ' GHz', String(x.n)]), anchos: [3, 1, 1.6, 1], alinear: ['izq', 'izq', 'izq', 'der'], total: ['Total', '', '', String(nAP)] });
  if (BOM.exterior) inf.nota(`${BOM.exterior} AP${BOM.exterior === 1 ? ' es' : 's son'} de exterior: el cable que sale a la intemperie va con cubierta para exterior (o en caño) y conviene un protector contra descargas en la entrada.`);
  const filasPoe = BOM.aps.map(x => [x.m.marca + ' ' + x.m.n, String(x.n), fmt(x.w, x.w % 1 ? 1 : 0) + ' W', x.origen === 'cargado' ? 'Cargado en el estudio' : x.origen === 'hoja' ? (D.F[x.m.fpoe || x.m.f] || {}).n || 'Hoja de datos' : { texto: 'Sin dato: máximo de 802.3at', gris: true }, fmt(x.w * x.n, x.w * x.n % 1 ? 1 : 0) + ' W']);
  inf.asegurar(130); inf.subtitulo('Switch PoE');
  inf.tabla({ columnas: ['Modelo', 'Cant.', 'Por AP', 'De dónde sale', 'Subtotal'], filas: filasPoe, anchos: [2.2, .7, .9, 2.4, 1], alinear: ['izq', 'der', 'der', 'izq', 'der'], total: ['Consumo PoE', String(nAP), '', '', fmt(wTot, wTot % 1 ? 1 : 0) + ' W'] });
  const { puertos, presu } = BOM;
  inf.datos([['Puertos PoE (uno por AP)', String(nAP)], ['Switch sugerido', puertos ? `${puertos} puertos o más` : `${nAP + 1} puertos o más (varios switches)`], ['Presupuesto PoE mínimo del switch', `${presu} W`], ['Margen sobre el consumo', `${Math.round(MARGEN_POE * 100)} %`]], { columnas: 2 });
  inf.nota(`Presupuesto = consumo de todos los APs + ${Math.round(MARGEN_POE * 100)} % de margen para no trabajar al límite (práctica habitual, no es una norma). ${sinDato ? `Para ${sinDato} AP${sinDato === 1 ? '' : 's'} sin el dato del fabricante se tomaron ${POE_AT} W, lo máximo que entrega un puerto 802.3at (IEEE 802.3at-2009): el consumo real suele ser menor. ` : ''}El switch sugerido tiene un puerto más para la subida (uplink); sumá los de otros equipos.`);
  inf.asegurar(130); inf.subtitulo('Cable');
  if (p.rack) {
    const filasC = BOM.cable.filas.map(c => [c.ap, c.piso, c.m > 90 ? { texto: c.m + ' m · más de 90 m', negrita: true } : c.m + ' m']), mTot = BOM.cable.total, largos = BOM.cable.largos;
    inf.tabla({ columnas: ['AP', 'Piso', 'Cable estimado'], filas: filasC, anchos: [2, 2, 1.6], alinear: ['izq', 'izq', 'der'], total: ['Total estimado', '', mTot + ' m'] });
    inf.nota(`Estimado, desde el rack marcado en ${(p.pisos.find(x => x.id === p.rack.piso) || {}).nombre}: recorrido por el techo en ángulo recto (siguiendo paredes, no en diagonal), más subir del rack al techo y bajar al AP (la altura de losa a losa del piso), más la diferencia de altura entre pisos, más 3 m de reserva (1,5 m en cada punta) y 10 % de desperdicio. Cable UTP categoría 6 o superior, uno por AP.`);
    if (largos) inf.aviso(`${largos} AP${largos === 1 ? '' : 's'} quedan a más de 90 m del rack: es el máximo del enlace fijo de cobre según TIA-568. Hace falta otro rack, un switch más cerca o fibra.`, { color: '#C8222B' });
  } else inf.nota('No se marcó dónde va el rack: no se estiman los metros de cable. Se necesita un cable UTP categoría 6 o superior por AP.');

  // ---- de dónde salen los números ----
  inf.seccion('De dónde salen los números', { nueva: true });
  inf.texto(`Lo predicho usa el modelo multipared (COST 231): la pérdida con la distancia según el ambiente «${amb.n}», más lo que pierde cada pared que la señal cruza (más si la cruza en diagonal), más las losas entre pisos. Cada AP pone su potencia y la ganancia de su antena según la hoja de datos. Se calcula para ${eq.n.toLowerCase()} a ${fmt(eq.h, 1)} m del piso.`);
  const cal = a.usarCal && a.cal && p.pisos.find(x => x.id === a.cal.piso) ? a.cal : null, pisoCal = cal && p.pisos.find(x => x.id === cal.piso);
  const pares = [['Ambiente', amb.n], ['Margen de lo predicho', `±${fmt(amb.sigma, 1)} dB`]]; if (cal) pares.push([`Calibrado en ${pisoCal.nombre}, ${D.BANDAS[cal.banda].n}`, `±${fmt(cal.cv != null ? cal.cv : cal.e1, 1)} dB`]);
  inf.datos(pares, { columnas: 2 });
  inf.nota(`Margen: ±${fmt(amb.sigma, 1)} dB en línea de vista (el desvío del modelo del ambiente), y más detrás de cada pared según cuánto varía su material (columna «±» abajo). ${cal ? `En ${pisoCal.nombre}, ${D.BANDAS[cal.banda].n}, el modelo se calibró con ${cal.n} lugares medidos: erraba ±${fmt(cal.e0, 1)} dB y quedó en ±${fmt(cal.e1, 1)} dB${cal.cv != null ? `, y ±${fmt(cal.cv, 1)} dB en lugares que no se usaron para calibrar` : ''}. Los demás pisos y bandas no están calibrados. ` : ''}${amb.nota}`);
  if (medidoAlgo) { const eqs = [...new Set(p.pisos.flatMap(pi => pi.rutas.map(r => [r.equipo && r.equipo.fuente, r.equipo && r.equipo.adaptador].filter(Boolean).join(' · '))).filter(Boolean))];
    inf.texto(`Lo medido sale de Ondi Scanner: cada red con su señal en dBm y la hora en que se oyó, ubicada en el recorrido e interpolada hasta ${fmt(+a.radioMed || 5, 0)} m sin pasar paredes pesadas. Donde no se midió no hay dato. Medido con: ${eqs.join('; ') || '—'}.${+a.corr ? ` Corregido ${a.corr > 0 ? '+' : ''}${fmt(+a.corr, 0)} dB por el equipo.` : ''} La placa wifi de una laptop tiene su error: IEEE 802.11 acepta ±5 dB.`); }
  const mats = [...new Set(p.pisos.flatMap(pi => pi.paredes.map(w => w.m).concat(pi.aberturas.map(o => o.m))))].filter(k => D.MATERIALES[k]);
  if (mats.length) { inf.asegurar(140); inf.subtitulo('Materiales de las paredes');
    inf.tabla({ columnas: ['Material', '2,4 GHz', '5 GHz', '6 GHz', '±', 'Fuente'], filas: mats.map(k => { const m = D.MATERIALES[k], f = D.F[m.f] || {}; return [{ texto: m.n, color: m.c }, ...m.a.map(v => fmt(v, v % 1 ? 1 : 0) + ' dB'), fmt(m.sd, m.sd % 1 ? 1 : 0) + ' dB', f.n || '']; }),
      anchos: [2, .8, .8, .8, .6, 3.4], alinear: ['izq', 'der', 'der', 'der', 'der', 'izq'], tam: 8.5 });
    inf.nota('Pérdida al atravesar cada material de frente. «±» es cuánto puede variar (entra en el margen). Lo marcado como estimado no tiene una medición publicada: medir y calibrar lo corrige.'); }
  inf.asegurar(110); inf.subtitulo('Access points');
  inf.tabla({ columnas: ['Modelo', 'Datos'], filas: Object.keys(mod).map(k => { const m = D.MODELOS[k] || D.MODELOS.generico, f = D.F[m.f] || {}; return [m.marca + ' ' + m.n, (f.n || '') + (m.nota ? '. ' + m.nota : '') + (m.poe ? `. Consumo máximo ${fmt(m.poe, m.poe % 1 ? 1 : 0)} W` : '') + (m.diag === 'sector' ? '. Antena direccional según 3GPP TR 38.901 con la apertura de la hoja de datos.' : '. Diagrama de antena genérico (no el del fabricante).')]; }), anchos: [1.4, 4], tam: 8.5 });
  inf.asegurar(110); inf.subtitulo('Requisitos');
  const reqs = new Set([a.req]); for (const pi of p.pisos) for (const z of pi.zonas) reqs.add(OW.hayReq(z.req) ? z.req : a.req);
  inf.tabla({ columnas: ['Requisito', 'Valores', 'Fuente'], filas: [...reqs].map(k => { const q = OW.req(k); return [q.n, OW.reqTexto(q), (D.F[q.f] || {}).n || '']; }), anchos: [1.6, 2, 3], tam: 8.5 });
  const fuentes = ['p1238', 'cost231', 'p525', 'p2040', 'nyu', 'hamina', 'ieee', 'cisco', 'zebra'].map(k => D.F[k]);
  inf.asegurar(90); inf.subtitulo('Fuentes'); for (const f of fuentes) inf.nota(f.n + (f.url ? ' — ' + f.url : ''), { despues: 2 });
  inf.espacio(6); inf.nota('Ondi Wifi (Unity Tech). Este informe es una estimación de ingeniería: el predictivo no reemplaza una medición en el lugar con los equipos instalados.');
  const bytes = inf.bytes();
  return { inf, bytes: bytes.length, paginas: inf.pagina, datos: bytes };
}
function celdaAire(v) { return { texto: fmt(v, 0) + ' %', color: v < D.AIRE.ok ? '#18A957' : v < D.AIRE.mal ? '#E0A800' : '#E5383B' }; }
function celdaPc(v) { if (v == null) return { texto: '—', gris: true }; const pc = Math.round(v * 100); return { texto: pc + ' %', color: v >= .95 ? '#18A957' : v >= .8 ? '#E0A800' : '#E5383B' }; }
function leyendaSenal(req) {
  const marcas = [-45, -55, -62, -67, -72, -78, -85], col = v => { const c = OW.colorSenal(v).map(Math.round); return '#' + c.map(x => x.toString(16).padStart(2, '0')).join(''); };
  return marcas.map(v => ({ color: col(v), texto: fmt(v) + ' dBm' })).concat([{ color: '#14171A', texto: 'línea punteada: ' + fmt(req.senal) + ' dBm (lo que pide)' }]);
}
})();
