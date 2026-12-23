/* Ondi Escaneo · la pantalla: conectar con Ondi Scanner, escanear con avance, la tabla (ordenar, buscar, filtrar),
   el detalle de cada equipo, qué cambió desde la vez anterior, bajar la lista y, adentro de Ondi web, agregar al cliente.
   Corre igual en unitytech.uy/ondi/herr/escaneo/, adentro de Ondi Scanner (127.0.0.1:47800, sin internet) y
   adentro de Ondi web en un iframe (?en=ondi). Con Ondi Scanner habla solo por ../puente.js (window.OndiPuente). */
(function () {
'use strict';
const D = window.OndiEscaneoDatos, P = window.OndiPuente, T = D.TIPOS, V = window.OndiVisual || null;   // V: los dibujos de cada equipo y el frente del switch (visual.js)
const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const Q = new URLSearchParams(location.search);
const EMBEBIDO = Q.get('en') === 'ondi' && window.parent !== window, EN_PROGRAMA = P.modo === 'escritorio';
const ls = { get: k => { try { return localStorage.getItem(k); } catch (e) { return null; } }, set: (k, v) => { try { v == null ? localStorage.removeItem(k) : localStorage.setItem(k, v); return true; } catch (e) { return false; } } };
// suena solo si la persona ya tocó algo (el navegador no deja sonar antes, y al abrir no corresponde)
const sonar = n => { try { if (navigator.userActivation && !navigator.userActivation.hasBeenActive) return; window.UTsonido && window.UTsonido.tocar(n); } catch (e) {} };
const ico = (t, cls = '') => `<span class="ico ${cls}" style="--c:${T[t].c}"><svg class="i"><use href="#t-${t}"/></svg></span>`;
const svg = (n, cls = '') => `<svg class="i ${cls}"><use href="#i-${n}"/></svg>`;
const fecha = f => { const d = new Date(f); if (isNaN(d)) return ''; const hoy = new Date(); const h = d.toLocaleTimeString('es-UY', { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
  return d.toDateString() === hoy.toDateString() ? 'hoy a las ' + h : d.toLocaleDateString('es-UY', { day: 'numeric', month: 'numeric', year: d.getFullYear() === hoy.getFullYear() ? undefined : 'numeric' }) + ' a las ' + h; };
const plural = (n, a, b) => n + ' ' + (n === 1 ? a : b);

/* ======================================================================
   Estado
   ====================================================================== */
const S = {
  est: null, red: '', modo: ls.get('ondi.escaneo.modo') === 'rapido' ? 'rapido' : 'completo',
  filas: [], res: null, corre: null, total: 0, hechos: 0, t0: 0, fin: null,
  filtro: 'todos', q: '', orden: { col: 'ip', dir: 1 }, sel: null, vistas: new Set(),
  agregados: new Map(), sumando: new Set(), cliente: '', despues: null, codigoMal: false, traerAlConectar: Q.has('traer') || Q.has('scanner')
};
const listo = () => !!(S.est && S.est.abierto && S.est.emparejado);
function conexion() {
  if (!EN_PROGRAMA && P.movil) return 'movil';
  if (!S.est) return 'buscando';
  if (!S.est.abierto) return S.est.safari ? 'safari' : 'cerrado';
  if (!S.est.emparejado) return 'codigo';
  return 'ok';
}

/* ---------- lo guardado en el navegador: el último y el anterior escaneo de cada red ---------- */
const HIST = 'ondi.escaneo.hist';
function leerHist() { try { const h = JSON.parse(ls.get(HIST) || 'null'); return h && h.redes ? h : { redes: {} }; } catch (e) { return { redes: {} }; } }
function guardarEscaneo(red, fechaE, equipos) {
  const h = leerHist(), r = h.redes[red] || {}; if (r.actual && (r.actual.fecha === fechaE || new Date(fechaE) < new Date(r.actual.fecha))) return; // uno viejo (traído) no pisa al último
  h.redes[red] = { anterior: r.actual || r.anterior || null, actual: { fecha: fechaE, equipos: equipos.map(D.resumir) }, usado: Date.now() };
  const ord = Object.keys(h.redes).sort((a, b) => (h.redes[b].usado || 0) - (h.redes[a].usado || 0)); for (const k of ord.slice(8)) delete h.redes[k];
  // si no entra (navegador lleno), se van borrando las redes más viejas
  for (let i = 0; i < 8; i++) { if (ls.set(HIST, JSON.stringify(h))) break; const o = Object.keys(h.redes).sort((a, b) => (h.redes[a].usado || 0) - (h.redes[b].usado || 0)); if (o.length <= 1) { h.redes[red].anterior = null; if (i > 1) break; } else delete h.redes[o[0]]; }
  ls.set('ondi.escaneo.ultimaRed', red);
}

/* ======================================================================
   Los equipos
   ====================================================================== */
function prep(e) {
  e = Object.assign({}, e); e.puertos = (e.puertos || []).filter(p => p > 0);
  e.k = e.prov ? 'prov|' + e.ip : (e.k || e.ip + '|' + (e.mac || '')) + (e.falta && !/\|falta$/.test(e.k || '') ? '|falta' : '');
  e.tipoV = e.prov ? 'otro' : D.tipoDe(e); e.fabV = D.fabricante(e); e.webV = e.falta ? null : D.webDe(e); e.ipN = D.ipNum(e.ip);
  e.busca = [e.ip, e.mac, e.fabV.t, e.nombre, e.modelo, e.web, e.serie, e.servidor, T[e.tipoV].n, e.antes, ...e.puertos.map(p => p + ' ' + D.queEs(p))].filter(Boolean).join(' ').toLowerCase();
  return e;
}
function avisosDe(e) {
  const a = [];
  if (e.prov || e.falta) return a;
  if (e.repetida) a.push(['IP repetida', 'Otro equipo tiene la misma IP: hay un conflicto de direcciones y alguno de los dos va a fallar.']);
  if (e.otra) a.push(['En otra red', 'Su IP no es de las redes de esta compu (se encontró porque se anunció). Para entrar, poné la compu en su red o cambiale la IP al equipo.', 'Otra red']);
  if (e.activa === false) a.push(['Sin activar', 'Cámara Hikvision sin activar: hay que ponerle una clave antes de usarla (desde su página o con SADP).']);
  for (const p of e.puertos) if (D.PUERTOS_OJO[p]) a.push([D.queEs(p) + ' abierto', D.PUERTOS_OJO[p], p === 7547 ? 'TR-069' : D.queEs(p).replace(/ \(.*\)/, '')]);
  return a;
}
// lo que llega de Ondi Scanner (un escaneo terminado o el último de su ventana): se compara con el anterior de la misma red
function cargarResultado(r, origen) {
  let eqs = (r.equipos || []).map(prep); const fechaE = r.fecha || new Date().toISOString(); let comp = null;
  const presentes = eqs.filter(e => !e.falta);
  if (r.cambios && r.cambios.antes) { // Ondi Scanner ya lo comparó con su historial (por MAC, sabe quién cambió de IP)
    for (const e of eqs) e.cambio = e.falta ? 'falta' : e.nuevo ? 'nuevo' : e.antes ? 'ip' : '';
    comp = { antes: r.cambios.antes, nuevos: eqs.filter(e => e.cambio === 'nuevo').length, faltan: eqs.filter(e => e.falta).length, cambioIP: eqs.filter(e => e.cambio === 'ip').length, de: 'programa' };
  } else {
    // se compara con el último escaneo guardado de esta red que sea anterior a este
    const h = leerHist().redes[r.red] || {}, prev = [h.actual, h.anterior].find(x => x && x.fecha !== fechaE && new Date(x.fecha) < new Date(fechaE));
    for (const e of presentes) { e.cambio = ''; delete e.antes; }
    const c = D.comparar(presentes, prev && prev.equipos);
    eqs = presentes.concat(c.faltan.map(prep));
    if (prev) comp = { antes: prev.fecha, nuevos: c.nuevos, faltan: c.faltan.length, cambioIP: c.cambioIP, de: 'navegador' };
  }
  if (origen !== 'guardado' && r.red) guardarEscaneo(r.red, fechaE, presentes);
  S.filas = eqs; S.res = { red: r.red || '', lugar: r.lugar || '', fecha: fechaE, seg: r.seg, origen, comp, n: presentes.length, topo: r.topologia || null };
  if (r.red && !S.corre) { S.red = r.red; $('#red').value = r.red; pintarCuantas(); }
  S.sel = null; S.vistas = new Set(eqs.map(e => e.k)); if (S.filtro !== 'todos' && !contar(S.filtro)) S.filtro = 'todos';
}
function cargarGuardado() {
  const red = ls.get('ondi.escaneo.ultimaRed'), h = red && leerHist().redes[red]; if (!h || !h.actual) return false;
  const prev = h.anterior; const eqs = h.actual.equipos.map(e => Object.assign({}, e));
  const c = D.comparar(eqs, prev && prev.equipos);
  S.filas = eqs.concat(c.faltan).map(prep); S.res = { red, fecha: h.actual.fecha, origen: 'guardado', comp: prev ? { antes: prev.fecha, nuevos: c.nuevos, faltan: c.faltan.length, cambioIP: c.cambioIP, de: 'navegador' } : null, n: eqs.length };
  S.red = red; S.vistas = new Set(S.filas.map(e => e.k)); return true;
}

/* ---------- filtrar, buscar y ordenar ---------- */
const FILTROS_EXTRA = { vlan: (e, f) => !e.falta && e.vlan === +f.slice(5), nuevo: e => e.cambio === 'nuevo', falta: e => e.cambio === 'falta', ip: e => e.cambio === 'ip', web: e => !!e.webV, avisos: e => avisosDe(e).length > 0 };
function pasa(e, f) { return f === 'todos' ? true : T[f] ? !e.prov && !e.falta && e.tipoV === f : /^vlan:/.test(f) ? FILTROS_EXTRA.vlan(e, f) : FILTROS_EXTRA[f] ? FILTROS_EXTRA[f](e) : true; }
const contar = f => S.filas.filter(e => pasa(e, f)).length;
const RANGO_EST = { nuevo: 0, ip: 1, '': 2, falta: 3 };
const ORDENES = {
  tipo: e => D.ORDEN_TIPOS.indexOf(e.tipoV), ip: e => e.ipN, eq: e => (D.nombreDe(e) || '').toLowerCase() || null, fab: e => (e.fabV.t || '').toLowerCase() || null,
  pto: e => e.puertos.length || null, ms: e => e.ms == null ? null : e.ms, est: e => RANGO_EST[e.cambio || ''] - (avisosDe(e).length ? .5 : 0)
};
function visibles() {
  const pal = S.q.toLowerCase().split(/\s+/).filter(Boolean), o = ORDENES[S.orden.col] || ORDENES.ip, dir = S.orden.dir;
  return S.filas.filter(e => pasa(e, S.filtro) && pal.every(p => e.busca.includes(p))).sort((a, b) => {
    const x = o(a), y = o(b); if (x !== y) { if (x == null) return 1; if (y == null) return -1; return (x < y ? -1 : 1) * dir; } return a.ipN - b.ipN; });
}

/* ======================================================================
   Pintar
   ====================================================================== */
let tPintar = 0;
function pintarLuego() { if (tPintar) return; tPintar = requestAnimationFrame(() => { tPintar = 0; pintar(); }); }
function pintar() { pintarBarra(); pintarFiltros(); pintarTabla(); pintarDetalle(); pintarEstado(); pintarVacio(); }

/* ---------- barra de arriba ---------- */
function pintarBarra() {
  const b = $('#escanear'), c = !!S.corre;
  b.className = 'btn escanear ' + (c ? 'rojo' : 'pri'); b.innerHTML = c ? svg('cortar') + '<span>Cortar</span>' : svg('radar') + '<span>Escanear</span>';
  b.title = c ? 'Cortar el escaneo' : 'Escanear la red (Enter)';
  $('#red').disabled = c; $('#redesBtn').disabled = c; $$('#modo button').forEach(x => { x.setAttribute('aria-pressed', String(x.dataset.modo === S.modo)); x.disabled = c; });
  $('#traer').disabled = c;
  const pb = $('#progBarra'); pb.hidden = !c; if (c) { const junt = S.total > 0 ? S.hechos >= S.total : true; pb.classList.toggle('juntando', junt); pb.firstChild.style.width = S.total ? Math.round(100 * S.hechos / S.total) + '%' : '0'; }
  const k = conexion(), [cl, tx, ti] = {
    movil: ['', 'Ondi Scanner', 'El escaneo se hace desde una compu con Ondi Scanner abierto.'],
    buscando: ['', 'Buscando…', 'Buscando Ondi Scanner en esta compu.'],
    safari: ['no', 'Safari no deja', 'Safari no deja que una página hable con un programa de la compu: abrila en Chrome, Edge o Firefox.'],
    cerrado: ['', 'Conectar Ondi Scanner', 'Ondi Scanner es el programa gratis que recorre la red desde esta compu. Tocá para ver cómo.'],
    codigo: [S.codigoMal ? 'no' : 'warn', S.codigoMal ? 'Código incorrecto' : 'Poné el código', 'Ondi Scanner está abierto: poné su código de 6 números.'],
    ok: ['ok', EN_PROGRAMA ? 'En esta compu' : 'Ondi Scanner', 'Ondi Scanner conectado' + (S.est && S.est.equipo ? ' en ' + S.est.equipo : '') + '.']
  }[k];
  $('#scannerPunto').className = 'punto ' + cl; $('#scannerTxt').textContent = tx; $('#scannerChip').title = ti;
}
function pintarCuantas() {
  const v = $('#red').value.trim(), r = v ? D.leerRed(v) : null, el = $('#cuantas');
  $('#campoRed').classList.toggle('mal', !!(r && !r.ok)); el.textContent = !r ? '' : r.ok ? plural(r.n, 'dirección', 'direcciones') : 'no válida'; el.title = r && !r.ok ? r.error : '';
}

/* ---------- filtros (columna y fichas) ---------- */
function pintarFiltros() {
  const hay = S.filas.length > 0, n = f => contar(f), btn = (f, cont, nn, extra = '') => `<button class="filtro ${extra}" data-filtro="${f}" aria-pressed="${S.filtro === f}" ${!nn && S.filtro !== f ? 'disabled' : ''}>${cont}<span class="n">${nn || ''}</span></button>`;
  let h = '<h3>Equipos</h3>' + btn('todos', `<span class="ico" style="--c:#0B5FFF">${svg('todos')}</span><span>Todos</span>`, S.filas.filter(e => !e.falta).length);
  for (const t of D.ORDEN_TIPOS) h += btn(t, `${ico(t)}<span>${esc(T[t].pl)}</span>`, n(t));
  const cmp = S.res && S.res.comp;
  if (cmp) h += '<h3>Desde la vez anterior</h3>' + btn('nuevo', `${svg('nuevo')}<span>Nuevos</span>`, n('nuevo'), 'nuevo') + btn('falta', `${svg('falta')}<span>Ya no responden</span>`, n('falta'), 'falta') + (n('ip') ? btn('ip', `${svg('cambio')}<span>Cambiaron de IP</span>`, n('ip'), 'ip') : '');
  const vls = (S.res && S.res.topo && S.res.topo.vlans || []).filter(v => n('vlan:' + v.id));
  if (vls.length) h += '<h3>VLAN</h3>' + vls.map(v => btn('vlan:' + v.id, `<span class="vlan-p" style="--vc:${V ? V.colorVLAN(v.id, S.res.topo.vlans) : 'var(--accent)'}"></span><span>VLAN ${v.id}${v.nombre ? ' · ' + esc(v.nombre) : ''}</span>`, n('vlan:' + v.id))).join('');
  if (hay) h += '<h3>Más</h3>' + btn('web', `${svg('web')}<span>Con página web</span>`, n('web')) + btn('avisos', `${svg('aviso')}<span>Con avisos</span>`, n('avisos'));
  $('#filtros').innerHTML = h;
  // fichas (tableta y celular)
  let c = ''; if (hay) { const ch = (f, ic, t, nn, col) => `<button data-filtro="${f}" aria-pressed="${S.filtro === f}" style="${col ? '--c:' + col : ''}">${ic}${esc(t)}<small>${nn}</small></button>`;
    c = ch('todos', '', 'Todos', S.filas.filter(e => !e.falta).length);
    for (const t of D.ORDEN_TIPOS) { const nn = n(t); if (nn) c += ch(t, `<svg class="i"><use href="#t-${t}"/></svg>`, T[t].pl, nn, T[t].c); }
    if (cmp) for (const [f, i, t, col] of [['nuevo', 'nuevo', 'Nuevos', 'var(--ok)'], ['falta', 'falta', 'Ya no responden', 'var(--crit)'], ['ip', 'cambio', 'Cambiaron de IP', '#C98500']]) { const nn = n(f); if (nn) c += ch(f, svg(i), t, nn, col); }
    if (n('avisos')) c += ch('avisos', svg('aviso'), 'Con avisos', n('avisos'), '#C98500'); }
  $('#chipsTipo').innerHTML = c;
}

/* ---------- la tabla ---------- */
const COLS = [['tipo', 'Tipo', ''], ['ip', 'IP', 'c-ip'], ['eq', 'Equipo', 'c-eq'], ['fab', 'Fabricante y MAC', 'c-fab'], ['pto', 'Puertos', 'c-pto'], ['ms', 'Respuesta', 'c-ms'], ['est', 'Estado', 'c-est'], ['', '', 'c-acc']];
function pintarCabeza() {
  $('#cabeza').innerHTML = COLS.map(([k, t, cl]) => k ? `<th class="${cl}" ${S.orden.col === k ? `aria-sort="${S.orden.dir > 0 ? 'ascending' : 'descending'}"` : ''}><button data-orden="${k}" title="Ordenar por ${t.toLowerCase()}">${t}</button></th>` : `<th class="${cl}"><span class="sr" style="position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0)">Acciones</span></th>`).join('');
  $('#ordenSel').innerHTML = [['ip', 'Por IP'], ['tipo', 'Por tipo'], ['eq', 'Por nombre'], ['fab', 'Por marca'], ['ms', 'Por respuesta'], ['est', 'Cambios primero']].map(([k, t]) => `<option value="${k}" ${S.orden.col === k ? 'selected' : ''}>${t}</option>`).join('');
}
function celdaPuertos(e) {
  if (!e.puertos.length) return '';
  // los que entran en la columna (unos 118 px); el resto, «+n»
  let ancho = 0, max = 0; for (const p of e.puertos) { const w = String(p).length * 6.6 + 13; if (ancho + w > (max + 1 < e.puertos.length ? 94 : 120)) break; ancho += w; max++; }
  max = Math.max(1, max); const L = e.puertos.slice(0, max).map(p => `<span class="pto${D.PUERTOS_OJO[p] ? ' ojo' : ''}" title="${esc(D.queEs(p))}">${p}</span>`).join('');
  return `<div class="ptos">${L}${e.puertos.length > max ? `<span class="pto mas" title="${esc(e.puertos.slice(max).map(p => p + ' ' + D.queEs(p)).join(', '))}">+${e.puertos.length - max}</span>` : ''}</div>`;
}
function etiquetas(e) {
  let h = '';
  if (e.cambio === 'nuevo') h += `<span class="etq nuevo">${svg('nuevo')}<span>Nuevo</span></span>`;
  else if (e.cambio === 'falta') h += `<span class="etq falta">${svg('falta')}<span>No responde</span></span>`;
  else if (e.cambio === 'ip') h += `<span class="etq ip" title="Antes: ${esc(e.antes)}">${svg('cambio')}<span>Otra IP</span></span>`;
  if (e.yo) h += '<span class="etq yo">Esta compu</span>';
  const av = avisosDe(e); if (av.length) h += `<span class="etq ojo" title="${esc(av.map(a => a[0]).join(' · '))}">${svg('aviso')}<span>${av.length === 1 ? esc(av[0][2] || av[0][0]) : av.length + ' avisos'}</span></span>`;
  return h ? `<span class="etqs">${h}</span>` : '';
}
function botonSumar(e, chico = true) {
  if (!EMBEBIDO || e.prov || e.falta || e.yo) return '';
  if (S.agregados.has(e.ip)) return `<span class="btn ${chico ? 'chico' : ''} hecho" role="status" title="Agregado${S.agregados.get(e.ip) ? ' a ' + esc(S.agregados.get(e.ip)) : ''}">${svg('ok')}<span>Agregado</span></span>`;
  if (S.sumando.has(e.ip)) return `<button class="btn ${chico ? 'chico' : ''}" disabled>Agregando…</button>`;
  return `<button class="btn ${chico ? 'chico' : ''}" data-a="sumar" data-k="${esc(e.k)}" title="Agregar este equipo al cliente en Ondi">${svg('mas')}<span>Agregar${chico ? '' : ' al cliente'}</span></button>`;
}
function botonAbrir(e, chico = true) {
  if (!e.webV) return '';
  if (chico) return `<a class="ib abrir" href="${esc(e.webV.url)}" target="_blank" rel="noopener noreferrer" data-a="abrir" data-k="${esc(e.k)}" title="Abrir su página: ${esc(e.webV.url)}" aria-label="Abrir su página">${svg('abrir')}</a>`;
  return `<a class="btn ${chico ? 'chico' : ''}" href="${esc(e.webV.url)}" target="_blank" rel="noopener noreferrer" data-a="abrir" data-k="${esc(e.k)}" title="Abrir ${esc(e.webV.url)}">${svg('abrir')}<span>Abrir${chico ? '' : ' su página'}</span></a>`;
}
let cabezaLista = '';
function pintarTabla() {
  const clave = S.orden.col + S.orden.dir; if (cabezaLista !== clave) { cabezaLista = clave; pintarCabeza(); }
  const L = visibles(), cuerpo = $('#filas');
  $('#tabla').hidden = !L.length;
  cuerpo.innerHTML = L.map(e => {
    const nom = D.nombreDe(e), t = T[e.tipoV], f = e.fabV, nuevaFila = !S.vistas.has(e.k);
    if (nuevaFila) S.vistas.add(e.k);
    const fab = e.prov ? '<span class="carga" style="width:76px"></span>' : f.t ? `<b class="${f.de === 'equipo' || f.de === 'privada' ? 'ded' : ''}" title="${esc(D.FAB_EXPLICA[f.de])}">${esc(f.t)}</b>` : `<b class="no" title="${esc(D.FAB_EXPLICA[f.de])}">${f.de === 'sinmac' ? 'Sin MAC' : 'Desconocido'}</b>`;
    return `<tr data-k="${esc(e.k)}" class="${e.falta ? 'falta' : ''}${e.prov ? ' prov' : ''}${nuevaFila && S.corre ? ' entra' : ''}" aria-selected="${S.sel === e.k}">
      <td>${ico(e.tipoV)}</td>
      <td class="c-ip">${esc(e.ip)}${e.cambio === 'ip' ? `<small>antes ${esc(e.antes)}</small>` : ''}${e.ms != null && !e.falta ? `<small class="msip">${esc(D.fmtMs(e.ms))}</small>` : ''}</td>
      <td class="c-eq">${e.prov ? `<b>${e.modelo ? esc(e.modelo) : 'Identificando…'}</b><small class="ipcel">${esc(e.ip)}</small><small><span class="carga" style="width:90px"></span></small>`
        : `<b title="${esc(nom || t.n)}">${esc(nom || t.n)}</b><small class="ipcel">${esc(e.ip)}${e.cambio === 'ip' ? ' · antes ' + esc(e.antes) : ''}</small><small>${e.vlan ? `<span class="vlan-p" style="--vc:${V ? V.colorVLAN(e.vlan, (S.res && S.res.topo || {}).vlans) : 'var(--accent)'}"></span>VLAN ${e.vlan}${e.puerto ? ' · ' + esc(e.sw) + ' ' + esc(e.puerto) : ''}` : nom ? esc(t.n) : e.falta && e.visto ? 'visto ' + esc(fecha(e.visto)) : '&nbsp;'}</small>`}</td>
      <td class="c-fab">${fab}<small>${esc(e.mac || '')}</small></td>
      <td class="c-pto">${celdaPuertos(e)}</td>
      <td class="c-ms">${e.ms != null && !e.falta ? `<span class="ms"><i class="${D.nivelMs(e.ms)}"></i>${esc(D.fmtMs(e.ms))}</span>` : ''}</td>
      <td class="c-est">${etiquetas(e)}</td>
      <td class="c-acc">${botonAbrir(e) || botonSumar(e) ? `<div class="btns">${botonAbrir(e)}${botonSumar(e)}</div>` : ''}</td></tr>`;
  }).join('');
  const sf = $('#sinFilas'); sf.hidden = L.length > 0 || (!S.filas.length && !S.corre);
  if (!sf.hidden) sf.innerHTML = S.corre && !S.filas.length ? `<b>Buscando equipos…</b>Los que respondan van a ir apareciendo acá.` : `<b>Nada con ese filtro</b>${S.q ? 'Probá con otra búsqueda o ' : ''}<button class="lnk" data-a="limpiar">mostrar todos</button>.`;
  const pres = S.filas.filter(e => !e.falta).length, vis = L.length;
  $('#cuenta').innerHTML = !S.filas.length ? '' : vis === S.filas.length || (S.filtro === 'todos' && !S.q && vis === pres) ? `<b>${plural(pres, 'equipo', 'equipos')}</b>` : `<b>${vis}</b> de ${pres}`;
  $('#exportar').disabled = !S.filas.some(e => !e.prov);
  const sb = $('#sumarTodos'); sb.hidden = !EMBEBIDO || !S.filas.length; if (EMBEBIDO) { const quedan = paraTodos(L).filter(e => !S.agregados.has(e.ip)); sb.disabled = !quedan.length || !!S.corre || S.sumando.size > 0;
    sb.title = quedan.length ? `Agregar ${plural(quedan.length, 'equipo', 'equipos')} al cliente en Ondi` : 'Ya están todos agregados'; sb.lastChild.textContent = quedan.length && quedan.length < pres ? `Agregar ${quedan.length}` : 'Agregar todos'; }
}

/* ---------- el detalle de un equipo, o el resumen del escaneo ---------- */
function pintarDetalle() {
  const el = $('#detalle'), e = S.sel && S.filas.find(x => x.k === S.sel);
  el.innerHTML = e ? detalleEquipo(e) : S.filas.length ? resumen() : ayuda();
}
function detalleEquipo(e) {
  const t = T[e.tipoV], nom = D.nombreDe(e), f = e.fabV;
  let h = `<div class="det-cab">${V && !e.prov ? `<span class="fig">${V.figura(e)}</span>` : ico(e.tipoV, 'grande')}<div class="t"><h2>${esc(e.prov ? 'Identificando…' : nom || t.n)}</h2><div class="sub">${esc(e.prov ? 'Respondió' : t.n)} · <span class="mono">${esc(e.ip)}</span></div></div><button class="ib" data-a="cerrarDet" aria-label="Cerrar" title="Cerrar (Esc)">${svg('cerrar')}</button></div><div class="det-cuerpo">`;
  if (e.prov) return h + `<div class="sec"><p>Este equipo respondió. Cuando termine el escaneo aparecen su nombre, su MAC, su fabricante y sus puertos.</p></div></div>`;
  h += `<div class="sec"><div class="acciones">${botonAbrir(e, false)}<button class="btn" data-a="copiar" data-v="${esc(e.ip)}">${svg('copiar')}<span>Copiar IP</span></button>${e.mac ? `<button class="btn" data-a="copiar" data-v="${esc(e.mac)}">${svg('copiar')}<span>Copiar MAC</span></button>` : ''}${botonSumar(e, false)}</div></div>`;
  if (V && (V.marca(e) || e.icono || V.chips(e).length)) h += `<div class="sec ov-sec">${V.htmlMarca(e)}${e.icono ? `<span class="fav"><img src="${esc(e.icono)}" alt="" width="16" height="16">${esc(e.web || '')}</span>` : ''}<div>${V.htmlChips(e, 12)}</div></div>`;
  if (e.vlan || e.puerto) { const vl = (S.res && S.res.topo && S.res.topo.vlans) || [], v = vl.find(x => x.id === e.vlan);
    h += `<div class="sec"><h3>Dónde está enchufado</h3><p class="donde">${e.puerto ? `Boca <b>${esc(e.puertoN)} · ${esc(e.puerto)}</b> de <b>${esc(e.sw)}</b>` : 'Sin boca conocida'}${e.vlan ? ` <span class="vlan" style="--vc:${V ? V.colorVLAN(e.vlan, vl) : 'var(--accent)'}">VLAN ${e.vlan}${v && v.nombre ? ' · ' + esc(v.nombre) : ''}</span>` : ''}${e.poe === 'da' ? ' <span class="poe">PoE</span>' : ''}</p></div>`; }
  const av = [];
  const antes = S.res && S.res.comp ? fecha(S.res.comp.antes) : '';
  if (e.cambio === 'nuevo') av.push(['bien', 'Nuevo', `No estaba en el escaneo anterior de esta red${antes ? ' (' + esc(antes) + ')' : ''}.`]);
  if (e.cambio === 'falta') av.push(['mal', 'Ya no responde', `Estaba en el escaneo anterior${e.visto || antes ? ' (' + esc(fecha(e.visto) || antes) + ')' : ''} y ahora no contestó. Puede estar apagado, desconectado o con otra IP.`]);
  if (e.cambio === 'ip') av.push(['', 'Cambió de IP', `Es el mismo equipo (misma MAC), pero antes tenía la IP <span class="mono">${esc(e.antes)}</span>. Si le das una IP fija, no se vuelve a mover.`]);
  for (const [a, b] of avisosDe(e)) av.push(['', a, esc(b)]);
  if (av.length) h += `<div class="sec avisos">${av.map(([c, a, b]) => `<div class="aviso ${c}"><b>${esc(a)}</b><span>${b}</span></div>`).join('')}</div>`;
  const fila = (k, v, s) => v ? `<dt>${k}</dt><dd>${v}${s ? `<small>${s}</small>` : ''}</dd>` : '';
  const fuentes = (e.fuentes || []).map(x => D.FUENTES[x]).filter(Boolean);
  const msTxt = e.ms == null ? '' : e.ms < 10 ? 'Rápido: está cerca, en la misma red.' : e.ms < 80 ? 'Normal para wifi o un equipo ocupado.' : 'Lento: wifi débil, equipo saturado o lejos.';
  h += `<div class="sec"><h3>Datos</h3><dl class="datos">${fila('Tipo', esc(t.n))}${fila('Fabricante', f.t ? esc(f.t) : f.de === 'sinmac' ? 'Sin MAC' : 'Desconocido', esc(D.FAB_EXPLICA[f.de]))}
    ${fila('MAC', e.mac ? `<span class="mono">${esc(e.mac)}</span>` : '')}${fila('Modelo', esc(e.modelo))}${fila('Serie', e.serie ? `<span class="mono">${esc(e.serie)}</span>` : '')}${fila('Versión', esc(e.version))}${fila('Máscara', e.mascara ? `<span class="mono">${esc(e.mascara)}</span>` : '')}
    ${fila('Nombre en la red', esc(e.nombre))}${fila('Su página dice', esc(e.web))}${fila('Servidor web', esc(e.servidor))}${fila('Respuesta', e.ms != null && !e.falta ? esc(D.fmtMs(e.ms)) : '', msTxt)}
    ${fila('Cómo se encontró', fuentes.length ? esc(fuentes.join(', ').replace(/^./, c => c.toUpperCase())) : '')}${fila('Nota', esc(e.nota))}</dl></div>`;
  if (e.puertos.length) h += `<div class="sec"><h3>Puertos abiertos<small>${e.puertos.length}</small></h3><ul class="lista-ptos">${e.puertos.map(p => `<li><span class="pto${D.PUERTOS_OJO[p] ? ' ojo' : ''}">${p}</span><span>${esc(D.queEs(p))}</span>${D.PUERTOS_OJO[p] ? `<small>${esc(D.PUERTOS_OJO[p])}</small>` : ''}</li>`).join('')}</ul></div>`;
  else if (!e.falta && S.res && S.res.modo === 'rapido') h += `<div class="sec"><p class="nota">Escaneo rápido: no se probaron los puertos. Usá «Completo» para verlos.</p></div>`;
  return h + '</div>';
}
function resumen() {
  const pres = S.filas.filter(e => !e.falta && !e.prov), cmp = S.res && S.res.comp, r = S.res || {};
  let h = `<div class="det-cab"><div class="t"><h2>${S.corre ? 'Escaneando' : 'Resumen'}</h2><div class="sub">${r.red ? `<span class="mono">${esc(r.red)}</span>` : ''}${r.fecha && !S.corre ? ' · ' + esc(fecha(r.fecha)) : ''}</div></div><button class="ib det-cerrar" data-a="cerrarDet" aria-label="Cerrar">${svg('cerrar')}</button></div><div class="det-cuerpo">`;
  const nWeb = pres.filter(e => e.webV).length;
  h += `<div class="sec"><div class="cifras"><div><b>${S.corre ? S.filas.length : pres.length}</b><span>${S.corre ? 'respondieron' : 'equipos'}</span></div>`
    + (cmp && !S.corre ? `<div class="verde"><b>${cmp.nuevos}</b><span>nuevos</span></div><div class="rojo"><b>${cmp.faltan}</b><span>ya no responden</span></div>` : `<div><b>${nWeb}</b><span>con página</span></div><div class="ambar"><b>${pres.filter(e => avisosDe(e).length).length}</b><span>con avisos</span></div>`) + '</div>';
  if (!S.corre) h += `<p class="nota">${cmp ? `Comparado con el escaneo ${esc(fecha(cmp.antes))}${cmp.de === 'programa' ? ', guardado en Ondi Scanner' : ', guardado en este navegador'}.${cmp.cambioIP ? ' ' + plural(cmp.cambioIP, 'equipo cambió', 'equipos cambiaron') + ' de IP.' : ''}` : 'Es el primer escaneo de esta red en este navegador: la próxima vez vas a ver qué equipos son nuevos y cuáles ya no responden.'}</p>`;
  h += '</div>';
  if (pres.length) { const max = Math.max(...D.ORDEN_TIPOS.map(t => pres.filter(e => e.tipoV === t).length));
    h += `<div class="sec"><h3>Qué hay en la red</h3><div class="reparto">${D.ORDEN_TIPOS.map(t => { const n = pres.filter(e => e.tipoV === t).length; if (!n) return '';
      return `<button data-filtro="${t}" style="--c:${T[t].c}" title="Ver solo ${esc(T[t].pl.toLowerCase())}"><svg class="i"><use href="#t-${t}"/></svg><span class="barrita"><i style="width:${Math.max(6, 100 * n / max)}%"></i><span>${esc(T[t].pl)}</span></span><span class="n">${n}</span></button>`; }).join('')}</div></div>`; }
  const av = {}; for (const e of pres) for (const [a] of avisosDe(e)) av[a] = (av[a] || 0) + 1;
  if (Object.keys(av).length) h += `<div class="sec"><h3>Para revisar</h3><div class="avisos">${Object.entries(av).map(([a, n]) => `<div class="aviso"><b>${esc(a)}</b><span>${plural(n, 'equipo', 'equipos')}. <button class="lnk" data-filtro="avisos">Ver cuáles</button></span></div>`).join('')}</div></div>`;
  const tp = S.res && S.res.topo;
  if (V && tp && (tp.equipos || []).length) { const m = new Map(S.filas.filter(e => e.mac).map(e => [e.mac, e]));
    h += `<div class="sec"><h3>Switches y VLAN<small>${(tp.vlans || []).length} VLAN</small></h3>${(tp.equipos || []).filter(d => d.rol === 'switch').map(d => `<p class="nota"><b>${esc(d.nombre || d.ip)}</b> · ${esc([d.marca, d.modelo, d.ip].filter(Boolean).join(' · '))}</p><div class="frente">${V.frente(d, { vlans: tp.vlans, equipos: m })}</div>`).join('')}
      <p class="nota">Leído por SNMP en Ondi Scanner ${esc(fecha(tp.fecha))}. Tocá una VLAN a la izquierda para ver sus equipos.</p>${EMBEBIDO && !S.corre ? `<p><button class="btn" data-a="racks">${svg('mas')}<span>Armar los racks en Ondi</span></button></p><p class="nota">Propone los racks del cliente con estos switches y lo que hay en cada boca. Lo revisás antes de guardar.</p>` : ''}</div>`; }
  else if (EN_PROGRAMA || listo()) h += `<div class="sec"><p class="nota">Para ver en qué VLAN y en qué boca del switch está cada equipo: en la ventana de Ondi Scanner tocá «Switches y VLAN» y después traé el escaneo.</p></div>`;
  const sinFab = pres.filter(e => !e.fabV.t || e.fabV.de === 'privada').length;
  if (sinFab && !S.corre) h += `<div class="sec"><p class="nota">${plural(sinFab, 'equipo no dice', 'equipos no dicen')} su marca: los celulares y las compus nuevas esconden su MAC, y los que están detrás de un router no muestran la suya. Tocá uno para ver por qué.</p></div>`;
  return h + '</div>';
}
function ayuda() {
  return `<div class="det-cab"><div class="t"><h2>Cómo se usa</h2><div class="sub">Escaneo de red con Ondi Scanner</div></div><button class="ib det-cerrar" data-a="cerrarDet" aria-label="Cerrar">${svg('cerrar')}</button></div><div class="det-cuerpo">
    <div class="sec"><h3>${svg('radar')}Escanear</h3><p>Poné la red (Ondi Scanner sugiere la de esta compu) y tocá Escanear. Una red común (/24, 254 direcciones) tarda entre 10 y 40 segundos.</p><p class="nota">«Rápido» solo busca quién responde. «Completo» además prueba 22 puertos en cada equipo: así sabe si es una cámara, un grabador o una impresora y si tiene página para entrar.</p></div>
    <div class="sec"><h3>${svg('cambio')}Qué cambió</h3><p>Cada escaneo se guarda en este navegador. La próxima vez que escanees la misma red vas a ver qué equipos son nuevos, cuáles ya no responden y cuáles cambiaron de IP.</p></div>
    <div class="sec"><h3>${svg('bajar')}Llevártelo</h3><p>Bajá la lista para Excel, una imagen de la tabla o un PDF para el cliente.</p></div></div>`;
}

/* ---------- barra de estado ---------- */
function pintarEstado() {
  const r = S.res, i = $('#info'), c = $('#comp'); let t = '', k = '';
  if (S.corre) { const s = Math.round((Date.now() - S.t0) / 1000);
    t = S.total && S.hechos < S.total ? `Recorriendo <b>${S.hechos}</b> de <b>${S.total}</b> · <b>${plural(S.filas.length, '</b>respondió', '</b>respondieron')} · ${s} s` : `Juntando nombres, MAC y fabricantes · <b>${plural(S.filas.length, '</b>equipo', '</b>equipos')} · ${s} s`; }
  else if (r) { t = `<b>${esc(r.red)}</b>${r.lugar ? ' · ' + esc(r.lugar) : ''} · <b>${plural(r.n, '</b>equipo', '</b>equipos')}${r.seg ? ' · ' + String(r.seg).replace('.', ',') + ' s' : ''} · ${esc({ escaneo: 'escaneado', traido: 'traído de Ondi Scanner, escaneado', guardado: 'guardado en este navegador, escaneado', cortado: 'cortado' }[r.origen] || '')} ${r.origen === 'cortado' ? '' : esc(fecha(r.fecha))}`;
    k = r.comp ? `Comparado con el escaneo ${esc(fecha(r.comp.antes))}` : r.origen === 'cortado' ? 'Sin terminar: no se guardó' : 'Primer escaneo de esta red'; }
  else t = listo() ? 'Listo para escanear' : 'Para escanear hace falta Ondi Scanner abierto en esta compu';
  i.innerHTML = t; c.textContent = k;
}

/* ---------- pantalla vacía: conectar y escanear ---------- */
function pintarVacio() {
  const el = $('#vacio'), ver = !S.filas.length && !S.corre; el.hidden = !ver; if (!ver) return;
  const ae = document.activeElement, enCaja = ae && ae.closest && ae.closest('#vacio .cajas') ? [...$$('#vacio .cajas input')].indexOf(ae) : -1;
  el.innerHTML = `<div><h1>Escaneá la red</h1><p>Encontrá en segundos todos los equipos de una red: cámaras, grabadores, routers, switches, access points, impresoras y compus, con su fabricante, sus puertos y qué cambió desde la última vez.</p>
    ${htmlConectar()}
    <div class="que"><div><b>${svg('red')}Qué es cada uno</b>Ícono por tipo, fabricante por la MAC y lo que dice su página.</div><div><b>${svg('cambio')}Qué cambió</b>Los nuevos, los que ya no responden y los que cambiaron de IP.</div><div><b>${svg('bajar')}Para llevar</b>La lista para Excel, una imagen o un PDF para el cliente.</div></div></div>`;
  if (enCaja >= 0) { const x = $$('#vacio .cajas input')[enCaja]; if (x) x.focus(); }
}
// conectar con Ondi Scanner: los pasos según en qué está (se usa en la pantalla vacía y en el diálogo)
function htmlConectar() {
  const k = conexion(), so = P.so;
  if (k === 'movil') return `<div class="aviso info"><b>El escaneo se hace desde una compu</b><span>Desde una página del celular no se puede recorrer la red. Abrí esta página en una compu con Windows o Mac, con Ondi Scanner abierto. Los escaneos guardados en este navegador se ven igual.</span></div>`;
  if (k === 'buscando') return `<p class="muted">Buscando Ondi Scanner en esta compu…</p>`;
  if (k === 'safari') return `<div class="aviso mal"><b>Safari no deja hablar con Ondi Scanner</b><span>Safari no permite que una página hable con un programa de la compu. Abrí esta página en Chrome, Edge o Firefox.</span></div>`;
  if (k === 'ok') { const st = S.est || {}, red = $('#red').value.trim() || S.red;
    return `<div class="conectado"><span class="punto ok"></span><span><b>${EN_PROGRAMA ? 'Ondi Scanner' : 'Ondi Scanner conectado'}</b>${st.equipo ? ' · ' + esc(st.equipo) : ''}${st.so ? ' · ' + esc(st.so === 'windows' ? 'Windows' : st.so === 'darwin' ? 'Mac' : st.so) : ''}</span></div>
      <div class="listo-escanear"><button class="btn pri grande" data-a="escanear">${svg('radar')}<span>Escanear${red ? ` <span class="mono">${esc(red)}</span>` : ''}</span></button><button class="btn grande" data-a="traer">${svg('traer')}<span>Traer el último de Ondi Scanner</span></button></div>`; }
  const bW = `<a class="btn${so === 'win' ? ' pri' : ''}" href="${esc(P.bajar('win'))}" download data-a="bajado">${svg('win')}<span>Bajar para Windows</span></a>`, bM = `<a class="btn${so === 'mac' ? ' pri' : ''}" href="${esc(P.bajar('mac'))}" download data-a="bajado">${svg('mac')}<span>Bajar para Mac</span></a>`;
  const abrir = so === 'mac' ? 'Abrí el zip y después <b>Ondi Scanner</b>. Si la Mac dice que no se puede abrir, andá a Configuración del Sistema › Privacidad y seguridad y tocá <b>Abrir igual</b>. Es una sola vez.'
    : so === 'win' ? 'Abrí el archivo. Si Windows avisa, tocá <b>Más información</b> › <b>Ejecutar de todas formas</b>. No se instala nada.' : 'Abrilo. La primera vez Windows o la Mac piden confirmar.';
  const abierto = k === 'codigo';
  return `<div class="conectar"><ol class="pasos">
      <li class="${abierto ? 'hecho' : ''}"><b>Bajá Ondi Scanner</b>, el programa gratis que recorre la red desde esta compu.${abierto ? '' : `<div class="btns">${so === 'mac' ? bM + bW : bW + bM}</div>`}</li>
      <li class="${abierto ? 'hecho' : ''}">${abierto ? '<b>Ondi Scanner está abierto</b> en esta compu.' : abrir}</li>
      <li>Arriba a la derecha de Ondi Scanner tocá <b>Ondi web</b> y poné acá el código de 6 números.
        ${abierto ? `<form class="codigo" data-f="codigo"><div class="cajas${S.codigoMal ? ' mal' : ''}" role="group" aria-label="Código de Ondi Scanner">${[0, 1, 2, 3, 4, 5].map(i => `${i === 3 ? '<span class="sep"></span>' : ''}<input inputmode="numeric" maxlength="1" autocomplete="off" aria-label="Número ${i + 1} del código" data-i="${i}">`).join('')}</div><button class="btn pri">Conectar</button></form>${S.codigoMal ? '<p class="nota" style="color:var(--crit)">Ese código no es. Miralo de nuevo en el botón «Ondi web» de Ondi Scanner.</p>' : ''}` : ''}</li></ol>
    ${abierto ? '' : '<div><button class="btn" data-a="buscar">Ya lo abrí, buscar de nuevo</button> <a class="lnk" href="../../scanner/" target="_blank" rel="noopener" style="margin-left:8px">Qué es Ondi Scanner</a></div>'}</div>`;
}
function abrirConectar(despues) {
  S.despues = despues || null;
  const d = $('#dlg'); $('#dlgTit').textContent = conexion() === 'ok' ? 'Ondi Scanner' : 'Conectar Ondi Scanner';
  pintarDialogo(); if (!d.open) d.showModal();
  const c = d.querySelector('.cajas input'); if (c) c.focus();
}
function pintarDialogo() {
  const d = $('#dlg'); if (!d.open && !d.dataset.abriendo) { /* se pinta igual al abrir */ }
  const k = conexion();
  $('#dlgCuerpo').innerHTML = k === 'ok' ? `<div class="conectado"><span class="punto ok"></span><span><b>Conectado</b>${S.est.equipo ? ' · ' + esc(S.est.equipo) : ''}${S.est.programa ? ' · ' + esc(S.est.programa) : ''}</span></div>
      ${(S.est.redes || []).length ? `<p class="nota" style="margin-bottom:12px">Redes de esta compu: ${S.est.redes.map(r => `<span class="mono">${esc(r.red)}</span>`).join(', ')}</p>` : ''}
      ${EN_PROGRAMA ? '' : '<button class="btn" data-a="desconectar">Desconectar</button>'}`
    : `<p style="margin:0 0 14px;color:var(--ink2)">Ondi Scanner es el programa gratis que recorre la red desde esta compu. Ondi Escaneo le pide qué escanear y muestra lo que encuentra.</p>${htmlConectar()}`;
}

/* ======================================================================
   Ondi Scanner
   ====================================================================== */
const textoError = e => e && e.name === 'AbortError' ? 'Cortado.' : /Failed to fetch|NetworkError|Load failed|network/i.test(e && e.message || '') ? 'Se cortó la conexión con Ondi Scanner. ¿Se cerró? Abrilo de nuevo.'
  : /\(400\)/.test(e && e.message || '') ? 'Ondi Scanner no entendió la red. Escribila así: 192.168.1.0/24 o 192.168.1.10-200.' : (e && e.message) || 'Algo falló.';
let chequeando = false;
async function chequear() {
  if (chequeando || S.corre) return; chequeando = true;
  const antes = listo(); try { S.est = await P.estado(); } catch (e) { S.est = { abierto: false }; } chequeando = false;
  if (listo() && !antes) alConectar(); else if (!listo() && antes && !EN_PROGRAMA) S.codigoMal = false;
  pintarBarra(); pintarVacio(); pintarEstado(); if ($('#dlg').open) pintarDialogo();
}
function alConectar() {
  S.codigoMal = false;
  const r = (S.est.redes || [])[0]; if (r && !$('#red').value.trim()) { S.red = r.red; $('#red').value = r.red; pintarCuantas(); }
  if (S.traerAlConectar) { S.traerAlConectar = false; traer(); }
  const d = S.despues; S.despues = null; if (d) { if ($('#dlg').open) $('#dlg').close(); d(); }
}
async function emparejar(c) {
  if (String(c).length !== 6) return;
  const st = await P.emparejar(c); S.est = st;
  if (st.emparejado) { S.codigoMal = false; sonar('listo'); toast('Ondi Scanner conectado.'); const hay = S.despues; alConectar(); if (!hay && $('#dlg').open) $('#dlg').close(); }
  else { S.codigoMal = !!st.abierto; sonar('no'); if (!st.abierto) toast('Ondi Scanner no contesta: ¿se cerró?'); }
  pintar(); if ($('#dlg').open) { pintarDialogo(); const x = $('#dlg .cajas input'); if (x) x.focus(); }
  else { const x = $('#vacio .cajas input'); if (x) x.focus(); }
}

/* ---------- escanear ---------- */
async function escanear() {
  if (S.corre) { S.corre.abort(); return; }
  const red = $('#red').value.trim(), v = D.leerRed(red);
  if (!v.ok) { pintarCuantas(); $('#campoRed').classList.add('mal'); toast(v.error); sonar('no'); $('#red').focus(); return; }
  if (!listo()) { abrirConectar(escanear); return; }
  if (v.n > 1024 && S.modo === 'completo') toast(`Son ${v.n} direcciones: puede tardar unos minutos.`);
  sonar('clic'); ls.set('ondi.escaneo.red', red);
  const ac = new AbortController(); S.corre = ac; S.filas = []; S.total = v.n; S.hechos = 0; S.t0 = Date.now(); S.sel = null; S.filtro = 'todos'; S.vistas = new Set();
  S.res = null; S.red = red; const finales = []; let fin = null;
  pintar(); const reloj = setInterval(pintarEstado, 1000);
  const linea = o => {
    if (o.t === 'inicio') { if (o.total) S.total = o.total; }
    else if (o.t === 'avance') S.hechos = o.hechos;
    else if (o.t === 'visto' || o.t === 'anuncio') { let e = S.filas.find(x => x.ip === o.ip); if (!e) { e = prep({ ip: o.ip, prov: true }); S.filas.push(e); } if (o.modelo) e.modelo = o.modelo; }
    else if (o.t === 'fin') fin = o;
    else if (o.ip) finales.push(o);
    else return;
    pintarLuego();
  };
  let error = null;
  try { await P.flujo('/escanear', { red, puertos: S.modo === 'completo' }, linea, ac.signal); } catch (e) { error = e; }
  clearInterval(reloj); S.corre = null;
  if (error && error.name === 'AbortError') {
    S.res = { red, fecha: new Date().toISOString(), origen: 'cortado', n: S.filas.length, comp: null, modo: S.modo };
    sonar('saca'); toast(S.filas.length ? `Escaneo cortado: ${plural(S.filas.length, 'equipo alcanzó', 'equipos alcanzaron')} a responder, sin identificar.` : 'Escaneo cortado.');
  } else if (error) {
    sonar('no'); toast(textoError(error)); if (error.codigo) { S.codigoMal = false; chequear(); }
    if (S.filas.length) S.res = { red, fecha: new Date().toISOString(), origen: 'cortado', n: S.filas.length, comp: null };
  } else {
    cargarResultado({ red, fecha: new Date().toISOString(), seg: fin && fin.seg, equipos: finales, cambios: fin && fin.cambios && fin.cambios.antes ? fin.cambios : null }, 'escaneo');
    S.res.modo = S.modo;
    const c = S.res.comp; sonar('listo');
    toast(`Listo: ${plural(S.res.n, 'equipo', 'equipos')}${fin && fin.seg ? ' en ' + String(fin.seg).replace('.', ',') + ' s' : ''}.${!c ? '' : c.nuevos || c.faltan || c.cambioIP ? ` ${plural(c.nuevos, 'nuevo', 'nuevos')}, ${c.faltan} que ya no ${c.faltan === 1 ? 'responde' : 'responden'}${c.cambioIP ? ', ' + c.cambioIP + ' con otra IP' : ''}.` : ' Sin cambios desde el escaneo anterior.'}`);
  }
  pintar();
}
// «Mandar a Ondi»: lo último que se escaneó en la ventana de Ondi Scanner, sin volver a recorrer la red
async function traer() {
  if (S.corre) return;
  if (!listo()) { abrirConectar(traer); return; }
  try {
    const r = await P.pedir('/ultimo', { ms: 8000 });
    if (!r || !(r.equipos || []).length) { toast('Ondi Scanner todavía no escaneó nada en su ventana.'); sonar('no'); return; }
    cargarResultado(r, 'traido'); sonar('listo');
    toast(`Traído de Ondi Scanner: ${plural(S.res.n, 'equipo', 'equipos')}${r.lugar ? ' de «' + r.lugar + '»' : ''}.`);
  } catch (e) { sonar('no'); toast(textoError(e)); if (e.codigo) chequear(); }
  pintar();
}

/* ======================================================================
   Bajar: CSV, imagen y PDF
   ====================================================================== */
const nombreArchivo = ext => 'escaneo-' + ((S.res && S.res.red) || 'red').replace(/[^\d]+/g, '-').replace(/^-|-$/g, '') + (S.res && S.res.fecha ? '-' + new Date(S.res.fecha).toLocaleDateString('sv-SE') : '') + '.' + ext;
function bajarBlob(b, nombre) { const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = nombre; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); }
const paraBajar = () => visibles().filter(e => !e.prov);
function bajarCSV() { const L = paraBajar(); bajarBlob(new Blob([D.csv(L)], { type: 'text/csv;charset=utf-8' }), nombreArchivo('csv')); sonar('clic'); toast(`Bajada la lista: ${plural(L.length, 'equipo', 'equipos')}.`); }
function titulo() { const r = S.res || {}; return { t: 'Escaneo de red · ' + (r.red || ''), s: [r.lugar, r.fecha ? new Date(r.fecha).toLocaleString('es-UY', { dateStyle: 'long', timeStyle: 'short', hourCycle: 'h23' }) : '', r.n != null ? plural(r.n, 'equipo', 'equipos') : '', r.comp ? `${plural(r.comp.nuevos, 'nuevo', 'nuevos')} y ${r.comp.faltan} que ya no ${r.comp.faltan === 1 ? 'responde' : 'responden'} desde el escaneo ${fecha(r.comp.antes)}` : ''].filter(Boolean).join(' · ') }; }
// la tabla como imagen: se dibuja limpia (siempre en claro), con los íconos de cada tipo
function bajarImagen() {
  const L = paraBajar().slice(0, 900), esc2 = L.length > 400 ? 1 : 2, W = 1480, FH = 34, CAB = 104, H = CAB + 36 + L.length * FH + 44;
  const cv = document.createElement('canvas'); cv.width = W * esc2; cv.height = H * esc2; const x = cv.getContext('2d'); x.scale(esc2, esc2);
  const F = '-apple-system, "Segoe UI", Roboto, Arial, sans-serif', FM = 'ui-monospace, Menlo, Consolas, monospace';
  x.fillStyle = '#fff'; x.fillRect(0, 0, W, H);
  ['#0B5FFF', '#FF7A1A', '#18A957', '#8A5A3C', '#8D979F', '#F4F5F2', '#E5383B', '#2B3036', '#F7C600', '#7A4FE0', '#F58FB6', '#19C6C1'].forEach((c, i) => { x.fillStyle = c; x.fillRect(i * W / 12, 0, W / 12 + 1, 5); });
  const tt = titulo(); x.fillStyle = '#0E1114'; x.font = `700 26px ${F}`; x.fillText(tt.t, 32, 50); x.fillStyle = '#59626A'; x.font = `14px ${F}`; x.fillText(tt.s, 32, 76);
  const cols = [[32, 'Tipo', 44], [80, 'IP', 140], [224, 'Equipo', 270], [500, 'Fabricante', 190], [696, 'MAC', 160], [862, 'Puertos', 400], [1268, 'Respuesta', 86], [1358, 'Estado', 100]];
  const corta = (t, w) => { t = String(t || ''); if (x.measureText(t).width <= w) return t; while (t.length > 1 && x.measureText(t + '…').width > w) t = t.slice(0, -1); return t + '…'; };
  let y = CAB; x.fillStyle = '#F2F4F6'; x.fillRect(20, y, W - 40, 36); x.fillStyle = '#59626A'; x.font = `600 12px ${F}`; for (const [cx, t] of cols) x.fillText(t.toUpperCase(), cx, y + 23); y += 36;
  for (const e of L) {
    x.strokeStyle = '#E3E6E9'; x.lineWidth = 1; x.beginPath(); x.moveTo(20, y + FH - .5); x.lineTo(W - 20, y + FH - .5); x.stroke();
    const t = T[e.tipoV]; x.fillStyle = t.c + '22'; x.beginPath(); x.roundRect ? x.roundRect(32, y + 5, 24, 24, 6) : x.rect(32, y + 5, 24, 24); x.fill();
    x.save(); x.translate(35, y + 8); x.scale(18 / 24, 18 / 24); x.strokeStyle = t.c; x.lineWidth = 2; x.lineCap = 'round'; x.lineJoin = 'round'; for (const d of t.d) { try { x.stroke(new Path2D(d)); } catch (err) {} } x.restore();
    const fy = y + 22, gris = e.falta ? '#8A939A' : '#0E1114';
    x.font = `500 13px ${FM}`; x.fillStyle = gris; x.fillText(e.ip, 80, fy);
    x.font = `600 13px ${F}`; x.fillText(corta(D.nombreDe(e) || t.n, 262), 224, fy);
    x.font = `13px ${F}`; x.fillStyle = e.fabV.t ? gris : '#8A939A'; x.fillText(corta(e.fabV.t || (e.fabV.de === 'sinmac' ? 'Sin MAC' : 'Desconocido'), 182), 500, fy);
    x.font = `12px ${FM}`; x.fillStyle = '#343C42'; x.fillText(e.mac || '', 696, fy);
    x.font = `12px ${F}`; x.fillText(corta(e.puertos.map(p => p + ' ' + D.queEs(p).toLowerCase()).join(' · '), 392), 862, fy);
    x.fillText(e.falta ? '' : D.fmtMs(e.ms), 1268, fy);
    const st = e.cambio === 'nuevo' ? ['Nuevo', '#11823F'] : e.cambio === 'falta' ? ['No responde', '#C11F28'] : e.cambio === 'ip' ? ['Cambió de IP', '#8A5D00'] : null;
    if (st) { x.fillStyle = st[1]; x.font = `600 12px ${F}`; x.fillText(st[0], 1358, fy); }
    y += FH;
  }
  x.fillStyle = '#8A939A'; x.font = `12px ${F}`; x.fillText((L.length < paraBajar().length ? `Primeros ${L.length} de ${paraBajar().length}. ` : '') + (EMBEBIDO ? '' : 'Hecho con Ondi Escaneo · unitytech.uy'), 32, H - 18);
  cv.toBlob(b => { if (!b) { toast('No se pudo armar la imagen.'); return; } bajarBlob(b, nombreArchivo('png')); sonar('clic'); toast('Bajada la imagen de la tabla.'); }, 'image/png');
}
function bajarPDF() {
  const tt = titulo(); $('#impresion').innerHTML = `<h1>${esc(tt.t)}</h1><p>${esc(tt.s)}${EMBEBIDO ? '' : ' · Ondi Escaneo'}</p>`;
  const antes = document.title; document.title = nombreArchivo('pdf').replace(/\.pdf$/, ''); toast('Elegí «Guardar como PDF» en la ventana de impresión.');
  setTimeout(() => { try { window.print(); } catch (e) {} document.title = antes; }, 60);
}

/* ======================================================================
   Adentro de Ondi web: agregar al cliente (lo guarda Ondi, no esta página)
   ====================================================================== */
let tSumar = 0;
// «Armar los racks» (22/12): lo que se leyó de los switches y los equipos, para que la documentación proponga los racks (ondi/beta/armado.js)
function mandarRacks() { const topo = S.res && S.res.topo; if (!EMBEBIDO || !topo) return; const equipos = S.filas.filter(e => !e.prov && !e.falta && !e.yo).map(e => ({ ip: e.ip, mac: e.mac || '', fab: ['privada', 'sinmac', 'desconocido'].includes(e.fabV.de) ? '' : e.fabV.t, tipo: e.tipoV, nombre: e.nombre || '', web: e.web || '', modelo: e.modelo || '', serie: e.serie || '' }));
  try { window.parent.postMessage({ ondi: 'racks', topo, equipos }, location.origin); } catch (err) { toast('No se pudo hablar con Ondi.'); } }
// «Agregar todos» (Ondi Scanner 1.7.2): sin los celulares ni las tablets, que se duermen y van y vienen (en Ondi darían
// alertas de caída falsas); uno por uno se pueden agregar igual
const paraTodos = L => L.filter(e => !e.prov && !e.falta && !e.yo && e.tipoV !== 'movil');
function sumar(lista) {
  if (!EMBEBIDO) return;
  const L = lista.filter(e => !e.prov && !e.falta && !e.yo && !S.agregados.has(e.ip) && !S.sumando.has(e.ip));
  if (!L.length) { toast('Ya están todos agregados.'); return; }
  for (const e of L) S.sumando.add(e.ip);
  const equipos = L.map(e => ({ ip: e.ip, mac: e.mac || '', fab: e.fabV.de === 'privada' || e.fabV.de === 'sinmac' || e.fabV.de === 'desconocido' ? '' : e.fabV.t, tipo: e.tipoV, nombre: e.nombre || '', web: e.web || '', modelo: e.modelo || '', serie: e.serie || '', puertos: e.puertos.slice(), vlan: e.vlan || 0, sw: e.sw || '', puerto: e.puerto || '' }));
  try { window.parent.postMessage({ ondi: 'sumar', equipos }, location.origin); } catch (err) { S.sumando.clear(); toast('No se pudo hablar con Ondi.'); }
  clearTimeout(tSumar); tSumar = setTimeout(() => { if (S.sumando.size) { S.sumando.clear(); sonar('no'); toast('Ondi no contestó. Probá de nuevo.'); pintar(); } }, 20000);
  pintar();
}
function alMensaje(e) {
  if (e.source !== window.parent || e.origin !== location.origin) return;
  const d = e.data || {};
  if (d.tema) { const t = /oscuro|dark|noche/.test(d.tema) ? 'dark' : /claro|light|dia/.test(d.tema) ? 'light' : null; if (t) document.documentElement.setAttribute('data-theme', t); else document.documentElement.removeAttribute('data-theme'); }
  if (d.ondi === 'cliente') { S.cliente = d.nombre || ''; }
  if (d.ondi === 'sumado') { const ips = d.ips || [], cli = d.cliente || S.cliente; S.cliente = cli || S.cliente;
    for (const ip of ips) { S.agregados.set(ip, cli || ''); S.sumando.delete(ip); } if (!S.sumando.size) clearTimeout(tSumar);
    sonar('equipo'); toast(ips.length === 1 ? `Agregado${cli ? ' a ' + cli : ''}.` : `${ips.length} equipos agregados${cli ? ' a ' + cli : ''}.`); pintar(); }
  if (d.ondi === 'error') { S.sumando.clear(); clearTimeout(tSumar); sonar('no'); toast(d.texto || 'Ondi no pudo agregarlos.'); pintar(); }
}

/* ======================================================================
   Menús, avisos y eventos
   ====================================================================== */
function menu(ancla, items) {
  const m = $('#menu'); m.innerHTML = items.map(it => it === '-' ? '<hr>' : typeof it === 'string' ? `<div class="tit">${esc(it)}</div>` : `<button role="menuitem" data-m="${esc(it[0])}" ${it[3] ? 'disabled' : ''}>${it[1] ? svg(it[1]) : ''}<span>${it[2]}</span></button>`).join('');
  m.hidden = false; const r = ancla.getBoundingClientRect(), w = m.offsetWidth; m.style.left = Math.max(8, Math.min(innerWidth - w - 8, r.left)) + 'px'; m.style.top = (r.bottom + 6) + 'px';
  const b = m.querySelector('button'); if (b) b.focus();
  return new Promise(ok => { const cerrar = v => { m.hidden = true; removeEventListener('pointerdown', fuera, true); removeEventListener('keydown', tecla, true); ok(v); };
    const fuera = ev => { if (!m.contains(ev.target)) cerrar(null); }, tecla = ev => { if (ev.key === 'Escape') { ev.preventDefault(); cerrar(null); ancla.focus(); } };
    m.onclick = ev => { const x = ev.target.closest('[data-m]'); if (x) cerrar(x.dataset.m); }; setTimeout(() => { addEventListener('pointerdown', fuera, true); addEventListener('keydown', tecla, true); }); });
}
let tToast = 0;
function toast(t) { let el = $('.toast'); if (!el) { el = document.createElement('div'); el.className = 'toast'; el.setAttribute('role', 'status'); el.setAttribute('aria-live', 'polite'); document.body.appendChild(el); }
  el.textContent = t; el.hidden = false; clearTimeout(tToast); tToast = setTimeout(() => { el.hidden = true; }, Math.max(3200, t.length * 55)); }
async function copiar(v) { try { await navigator.clipboard.writeText(v); } catch (e) { const t = document.createElement('textarea'); t.value = v; document.body.appendChild(t); t.select(); try { document.execCommand('copy'); } catch (_) {} t.remove(); } toast('Copiado: ' + v); sonar('clic'); }
const angosto = () => innerWidth <= 1100;
function elegir(k) { S.sel = k; pintarTabla(); pintarDetalle(); if (k && angosto()) $('#detalle').classList.add('abierto'); }
function cerrarDetalle() { if (angosto() && $('#detalle').classList.contains('abierto')) { $('#detalle').classList.remove('abierto'); if (!S.sel) return; } S.sel = null; pintarTabla(); pintarDetalle(); }
function ponerFiltro(f) { S.filtro = S.filtro === f && f !== 'todos' ? 'todos' : f; pintarFiltros(); pintarTabla(); if (angosto()) $('#detalle').classList.remove('abierto'); }

function eventos() {
  $('#redForm').addEventListener('submit', e => { e.preventDefault(); escanear(); });
  $('#red').addEventListener('input', () => { S.red = $('#red').value; pintarCuantas(); });
  $$('#modo button').forEach(b => b.addEventListener('click', () => { S.modo = b.dataset.modo; ls.set('ondi.escaneo.modo', S.modo); pintarBarra(); }));
  $('#redesBtn').addEventListener('click', async e => {
    const R = (S.est && S.est.redes) || [], b = e.currentTarget;
    const v = await menu(b, R.length ? ['Redes de esta compu'].concat(R.map((r, i) => ['r' + i, 'red', `<span class="mono">${esc(r.red)}</span><small>${esc([r.placa, r.ip ? 'esta compu es ' + r.ip : '', r.cuantos ? plural(r.cuantos, 'dirección', 'direcciones') : ''].filter(Boolean).join(' · '))}</small>`])) : [['conectar', 'red', listo() ? 'Ondi Scanner no encontró redes en esta compu' : 'Conectá Ondi Scanner para ver las redes de esta compu']]);
    if (v === 'conectar') abrirConectar(); else if (v && v[0] === 'r') { const r = R[+v.slice(1)]; $('#red').value = r.red; S.red = r.red; pintarCuantas(); pintarVacio(); $('#escanear').focus(); }
  });
  $('#traer').addEventListener('click', traer);
  $('#scannerChip').addEventListener('click', () => { chequear(); abrirConectar(); });
  $('#dlgCerrar').addEventListener('click', () => $('#dlg').close());
  $('#dlg').addEventListener('close', () => { S.despues = null; });
  $('#exportar').addEventListener('click', async e => {
    const n = paraBajar().length, v = await menu(e.currentTarget, [`Bajar ${plural(n, 'equipo', 'equipos')}${n < S.filas.filter(x => !x.prov).length ? ' (los que se ven)' : ''}`, ['csv', 'tabla', 'Lista para Excel<small>CSV, se abre en Excel o Google Sheets</small>'], ['png', 'imagen', 'Imagen de la tabla<small>PNG, para mandar por WhatsApp o correo</small>'], ['pdf', 'pdf', 'PDF para el cliente<small>Se guarda desde la ventana de imprimir</small>']]);
    if (v === 'csv') bajarCSV(); else if (v === 'png') bajarImagen(); else if (v === 'pdf') bajarPDF();
  });
  $('#sumarTodos').addEventListener('click', () => sumar(paraTodos(visibles())));
  $('#resumenBtn').addEventListener('click', () => { S.sel = null; pintarTabla(); pintarDetalle(); $('#detalle').classList.add('abierto'); });
  $('#buscar').addEventListener('input', e => { S.q = e.target.value; pintarTabla(); });
  $('#ordenSel').addEventListener('change', e => { S.orden = { col: e.target.value, dir: 1 }; pintarTabla(); });
  $('#cabeza').addEventListener('click', e => { const b = e.target.closest('[data-orden]'); if (!b) return; const k = b.dataset.orden; S.orden = S.orden.col === k ? { col: k, dir: -S.orden.dir } : { col: k, dir: k === 'ms' || k === 'eq' || k === 'fab' || k === 'ip' || k === 'tipo' ? 1 : 1 }; pintarTabla(); });
  $('#filas').addEventListener('click', e => {
    const a = e.target.closest('[data-a]'); if (a) return; // los botones de la fila se manejan abajo
    const tr = e.target.closest('tr[data-k]'); if (tr) elegir(S.sel === tr.dataset.k && !angosto() ? null : tr.dataset.k);
  });
  // botones con data-a en cualquier lado
  document.addEventListener('click', async e => {
    const f = e.target.closest('[data-filtro]'); if (f && !f.disabled) { ponerFiltro(f.dataset.filtro); return; }
    const a = e.target.closest('[data-a]'); if (!a) return; const k = a.dataset.a, eq = a.dataset.k && S.filas.find(x => x.k === a.dataset.k);
    if (k === 'abrir') { if (EN_PROGRAMA && eq && eq.webV) { e.preventDefault(); try { await P.pedir('/abrir', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ que: 'web', ip: eq.ip, puerto: eq.webV.puerto }) }); } catch (err) { window.open(eq.webV.url, '_blank', 'noopener'); } } sonar('clic'); return; }
    if (k === 'sumar' && eq) { e.stopPropagation(); sumar([eq]); }
    else if (k === 'racks') mandarRacks();
    else if (k === 'copiar') copiar(a.dataset.v);
    else if (k === 'cerrarDet') cerrarDetalle();
    else if (k === 'escanear') escanear();
    else if (k === 'traer') traer();
    else if (k === 'buscar') { S.est = null; pintar(); if ($('#dlg').open) pintarDialogo(); await chequear(); if (!listo() && conexion() === 'cerrado') toast('Todavía no lo encuentro. ¿Está abierto Ondi Scanner?'); }
    else if (k === 'desconectar') { P.olvidar(); S.est = Object.assign({}, S.est, { emparejado: false }); S.codigoMal = false; $('#dlg').close(); toast('Desconectado de Ondi Scanner.'); pintar(); }
    else if (k === 'limpiar') { S.filtro = 'todos'; S.q = ''; $('#buscar').value = ''; pintarFiltros(); pintarTabla(); }
    else if (k === 'bajado') setTimeout(() => toast('Cuando termine de bajar, abrilo y volvé acá.'), 300);
  });
  // el código de 6 números: una caja por número, avanza sola y se puede pegar
  document.addEventListener('input', e => { const x = e.target.closest('.cajas input'); if (!x) return; const cajas = [...x.closest('.cajas').querySelectorAll('input')], i = cajas.indexOf(x);
    const v = x.value.replace(/\D/g, ''); if (v.length > 1) { v.split('').slice(0, 6 - i).forEach((c, j) => { cajas[i + j].value = c; }); } else x.value = v;
    const sig = cajas.find(c => !c.value); if (sig && v) sig.focus(); if (cajas.every(c => c.value)) emparejar(cajas.map(c => c.value).join('')); });
  document.addEventListener('keydown', e => { const x = e.target.closest && e.target.closest('.cajas input'); if (!x) return; const cajas = [...x.closest('.cajas').querySelectorAll('input')], i = cajas.indexOf(x);
    if (e.key === 'Backspace' && !x.value && i > 0) { cajas[i - 1].value = ''; cajas[i - 1].focus(); e.preventDefault(); } else if (e.key === 'ArrowLeft' && i > 0) cajas[i - 1].focus(); else if (e.key === 'ArrowRight' && i < 5) cajas[i + 1].focus(); });
  document.addEventListener('paste', e => { const x = e.target.closest && e.target.closest('.cajas input'); if (!x) return; const v = (e.clipboardData.getData('text') || '').replace(/\D/g, '').slice(0, 6); if (!v) return; e.preventDefault();
    const cajas = [...x.closest('.cajas').querySelectorAll('input')]; v.split('').forEach((c, j) => { if (cajas[j]) cajas[j].value = c; }); if (v.length === 6) emparejar(v); else cajas[v.length].focus(); });
  document.addEventListener('submit', e => { const f = e.target.closest('[data-f="codigo"]'); if (!f) return; e.preventDefault(); const v = [...f.querySelectorAll('.cajas input')].map(c => c.value).join(''); if (v.length === 6) emparejar(v); else { toast('Faltan números del código.'); const c = [...f.querySelectorAll('.cajas input')].find(c => !c.value); if (c) c.focus(); } });
  // teclado: «/» busca, flechas recorren la tabla, Esc cierra
  addEventListener('keydown', e => {
    const escribiendo = /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement && document.activeElement.tagName); if ($('#dlg').open || !$('#menu').hidden) return;
    if (e.key === '/' && !escribiendo) { e.preventDefault(); $('#buscar').focus(); return; }
    if (e.key === 'Escape') { if (escribiendo && document.activeElement === $('#buscar') && S.q) { S.q = ''; $('#buscar').value = ''; pintarTabla(); return; } if (S.sel || $('#detalle').classList.contains('abierto')) cerrarDetalle(); return; }
    if ((e.key === 'ArrowDown' || e.key === 'ArrowUp') && !escribiendo) { const L = visibles(); if (!L.length) return; e.preventDefault(); let i = L.findIndex(x => x.k === S.sel); i = i < 0 ? 0 : Math.max(0, Math.min(L.length - 1, i + (e.key === 'ArrowDown' ? 1 : -1)));
      S.sel = L[i].k; pintarTabla(); pintarDetalle(); const tr = $(`#filas tr[data-k="${CSS.escape(S.sel)}"]`); if (tr) tr.scrollIntoView({ block: 'nearest' }); }
  });
  addEventListener('message', alMensaje);
  addEventListener('resize', () => { if (!angosto()) $('#detalle').classList.remove('abierto'); });
}

/* ======================================================================
   Arranque
   ====================================================================== */
function arrancar() {
  // los íconos de cada tipo, una vez, como símbolos (la tabla los usa con <use>)
  const sp = document.querySelector('svg[aria-hidden="true"]'); sp.insertAdjacentHTML('beforeend', D.ORDEN_TIPOS.map(t => `<symbol id="t-${t}" viewBox="0 0 24 24">${T[t].d.map(d => `<path d="${d}"/>`).join('')}</symbol>`).join(''));
  if (!EMBEBIDO) $('.temas').innerHTML = '<ut-tema clave="ondi.herr.tema" chico></ut-tema>'; // sin «Auto»: la misma clave que Ondi Cámaras y Ondi Wifi
  $('#bajarApp').hidden = EMBEBIDO || EN_PROGRAMA || Q.get('en') === 'ondi';
  if (EN_PROGRAMA) $('#traer').title = 'Traer lo último que escaneaste en la ventana de Ondi Scanner';
  const red = ls.get('ondi.escaneo.red'); if (red) { S.red = red; }
  if (!S.traerAlConectar) cargarGuardado();
  $('#red').value = S.red; pintarCuantas();
  eventos(); pintar();
  chequear(); let vuelta = 0; setInterval(() => { vuelta++; if (!listo() || vuelta % 5 === 0) chequear(); }, 3000);
  if (EMBEBIDO) try { window.parent.postMessage({ ondi: 'listo', tipo: 'escaneo' }, location.origin); } catch (e) {}
  window.OndiEscaneo = { S, visibles, cargarResultado }; // para las pruebas
}
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', arrancar); else arrancar();
})();
