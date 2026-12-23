// Ondi beta · «hilo» (15/12/2026): menú en dos niveles, escala de botones y espacios, tarjetas de medida arriba de cada pantalla,
// buscador de comandos (Ctrl K / ⌘K) y el asistente a la derecha. Todo APAGADO de fábrica (regla del 14/11: lo estético se propone).
// Se prende con ?diseno=hilo (menú y botones), ?diseno=asistente (la burbuja), ?diseno=futuro (noche futurista, con el menú nuevo y de noche),
// ?diseno=todo (las tres) o ?diseno=normal (apaga todo); o en Ajustes › Apariencia. Queda guardado en este navegador (ondi.diseno).
// La app le pasa sus datos por window.__ondiApp (ver el final de index.html); acá no se guarda nada en la base.
import { IC } from '../../motor/beta/iconos.js?v=3';
import { crearAsistente, parecido } from '../../asistente.js?v=1';

const ico = (k, s = 20) => `<svg width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${IC[k] || ''}</svg>`;
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const A = () => window.__ondiApp || {};
const D = document.documentElement, $ = s => document.querySelector(s);
const MAC = /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent);

/* ---------- qué está prendido ---------- */
const LLAVES = ['hilo', 'asistente', 'futuro'];
const OP = (() => { const o = { hilo: false, asistente: false, futuro: false }; let guardado = '';
  try { guardado = localStorage.getItem('ondi.diseno') || ''; } catch (e) {}
  const usar = v => { const t = String(v || '').toLowerCase().split(/[,\s+]+/).filter(Boolean); if (!t.some(x => LLAVES.includes(x) || x === 'todo' || x === 'normal')) return false;
    for (const k of LLAVES) o[k] = t.includes('todo') || t.includes(k); return true; };
  const q = new URLSearchParams(location.search).get('diseno');
  if (q != null && usar(q)) { try { localStorage.setItem('ondi.diseno', LLAVES.filter(k => o[k]).join(',')); } catch (e) {} }
  else usar(guardado);
  return o; })();
const guardar = () => { try { localStorage.setItem('ondi.diseno', LLAVES.filter(k => OP[k]).join(',')); } catch (e) {} };
let fuentes = false;
function aplicar() { D.classList.toggle('d-hilo', OP.hilo); D.classList.toggle('d-futuro', OP.hilo && OP.futuro); D.classList.toggle('d-asis', OP.asistente);
  // letras propias (/letras/, 22/12; antes, Google): al final del head, como iban las de Google (así el Barlow 700 de verdad le gana al 600 del estilo «Ondi»)
  if (OP.hilo && !fuentes) { fuentes = true; const l = document.createElement('style'), c = (f, a, w) => w.map(p => `@font-face{font-family:"${f}";font-weight:${p};font-display:swap;src:url(../../letras/${a}-${p}.woff2?v=1) format("woff2")}`).join('');
    l.textContent = c('Barlow', 'barlow', [400, 500, 600, 700]) + c('Barlow Condensed', 'barlow-condensed', [500, 600, 700]); document.head.appendChild(l); }
  asis(); }

/* ---------- el mapa de Ondi: áreas (barra de íconos) y sus opciones ---------- */
const PEST = [['maqueta', 'Maqueta'], ['equipos', 'Equipos'], ['doc', 'Documentación'], ['integ', 'Integraciones'], ['accesos', 'Accesos'], ['datos', 'Datos']];
const AJ = [['empresa', 'Empresa y equipo', 'persona'], ['roles', 'Roles y permisos', 'escudo'], ['clientes', 'Clientes', 'edificio'], ['avisos', 'Avisos', 'campana'], ['actividad', 'Actividad', 'doc'], ['cuenta', 'Mi cuenta', 'persona'], ['apariencia', 'Apariencia', 'tema']];
const abiertos = new Set();   // clientes desplegados en el menú
function areas() { const a = A(), S = a.S; if (!S || !S.ctx) return [];
  const staff = a.staff && a.staff(), admin = a.admin && a.admin();
  if (S.demo) return [{ id: 'inicio', t: 'Inicio', ic: 'tablero', ops: [{ t: 'Panel', nav: 'panel' }] },
    { id: 'sim', t: 'Simulación', ic: 'play', ops: [{ t: 'Simulación en 3D', nav: 'sim' }, ...(a.SIMS || []).map(x => ({ t: x.n, sim: x.id, s: x.r }))] }];
  if (!staff) { const st = S.site || (S.sites || [])[0];
    return [{ id: 'sitio', t: 'Mi sitio', ic: 'edificio', ops: st ? [['maqueta', 'Maqueta'], ['equipos', 'Equipos'], ...(S.qr === st.id ? [['doc', 'Documentación']] : [])].map(([k, n]) => ({ t: n, site: st.id, tab: k })) : [{ t: 'Mi sitio', nav: 'clientes' }] },
      { id: 'ayuda', t: 'Ayuda', ic: 'charla', ops: [{ t: 'Pedidos y ayuda', nav: 'ayuda' }] }]; }
  const sitios = a.ordenSitios ? a.ordenSitios(S.sites || []) : (S.sites || []), fij = (a.fijGet ? a.fijGet() : []).map(id => sitios.find(s => s.id === id)).filter(Boolean);
  const cl = (fij.length ? fij : sitios.slice(0, 6)).map(st => ({ t: st.name, site: st.id, dot: a.vigila && a.vigila(st), sub: PEST.map(([k, n]) => ({ t: n, site: st.id, tab: k })) }));
  return [
    { id: 'inicio', t: 'Inicio', ic: 'tablero', ops: [{ t: 'Panel', nav: 'panel', s: 'Alertas y clientes con monitoreo' }, { t: 'Pedidos', nav: 'pedidos', n: S.pedN || 0, s: 'Lo que piden tus clientes' }, { t: 'Informe del mes', hacer: 'informe', s: 'Disponibilidad y caídas, en PDF' }] },
    { id: 'clientes', t: 'Clientes', ic: 'edificio', ops: [{ t: 'Todos los clientes', nav: 'clientes', n: sitios.length, s: 'Maqueta, equipos y accesos de cada uno' }, ...(admin ? [{ t: 'Nuevo cliente', hacer: 'newsite', ic: 'mas' }] : []),
      ...(cl.length ? [{ sep: fij.length ? 'Fijados' : 'Recientes' }] : []), ...cl] },
    { id: 'red', t: 'Red', ic: 'red', ops: [{ t: 'Documentación', nav: 'docs', s: 'Racks, gabinetes, cables y fibras' }, { t: 'Integraciones', nav: 'integ', s: 'UniFi, Meraki y las demás marcas' }] },
    { id: 'herr', t: 'Herramientas', ic: 'maletin', ops: [...(a.HTABS || [['escaneo', 'Escaneo de red'], ['wifi', 'Wifi'], ['camaras', 'Cámaras']]).map(([k, n]) => ({ t: n, htab: k, s: { escaneo: 'Ondi Scanner', wifi: 'Ondi Wifi', camaras: 'Ondi Cámaras' }[k] })), { t: 'Simulación en 3D', nav: 'sim', s: 'Para mostrarle Ondi a un cliente' }] },
    { id: 'ajustes', t: 'Ajustes', ic: 'ajustes', ops: [...AJ.filter(([k]) => k !== 'actividad' || admin).map(([k, n]) => ({ t: n, atab: k })), ...(S.super ? [{ t: 'Unity Tech', nav: 'super', s: 'Solo para el equipo de Unity Tech' }] : [])] }]; }
const esta = o => { const S = A().S; if (!S || o.sep || o.hacer) return false;
  if (o.site) return S.view === 'site' && S.site && S.site.id === o.site && (!o.tab || S.tab === o.tab);
  if (o.htab) return S.view === 'herr' && (S.htab === o.htab || (o.htab === 'escaneo' && !S.htab));
  if (o.atab) return S.view === 'ajustes' && (S.atab || 'empresa') === o.atab;
  if (o.sim) return S.view === 'sim' && S.sim === o.sim;
  if (o.nav) return S.view === o.nav && (o.nav !== 'sim' || !S.sim) || (o.nav === 'clientes' && S.view === 'clientes'); return false; };
function areaActual(L) { L = L || areas(); const S = A().S || {};
  for (const ar of L) for (const o of ar.ops) if (esta(o) && !o.site) return ar;
  if (S.view === 'site') return L.find(x => x.id === 'clientes' || x.id === 'sitio') || L[0];
  for (const ar of L) for (const o of ar.ops) if (esta(o)) return ar;
  return L[0]; }
const opActual = ar => { if (!ar) return null; for (const o of ar.ops) { if (o.sub) { const s = o.sub.find(esta); if (s) return s; } if (esta(o)) return o; } return null; };
// ir a una opción: la misma navegación que hace la app con sus botones
function ir(o) { const a = A(), S = a.S; if (!o || !S) return;
  if (o.hacer) { const b = document.createElement('button'); b.type = 'button'; b.dataset.do = o.hacer; b.hidden = true; (document.getElementById('main') || document.body).appendChild(b); b.click(); b.remove(); return; }
  if (o.site) { if (a.openSite) a.openSite(o.site, o.tab); return; }
  S.site = null; S.sim = null; S.modal = null;
  if (o.htab) { S.view = 'herr'; S.htab = o.htab; }
  else if (o.atab) { S.view = 'ajustes'; S.atab = o.atab; }
  else if (o.sim) { S.view = 'sim'; S.sim = o.sim; }
  else if (o.nav) { S.view = o.nav; if (o.nav === 'super') S.sp = null; if (o.nav === 'pedidos' || o.nav === 'ayuda') S.ped = null; }
  try { history.replaceState(null, '', location.pathname + location.hash.replace(/^#c$/, '')); } catch (e) {}
  a.render(); scrollTo(0, 0); }
let OPS = [];   // opciones pintadas (se llaman por número desde data-hl)
const reg = o => OPS.push(o) - 1;

/* ---------- menú de la compu: barra de íconos + opciones del área ---------- */
let subCerrado = (() => { try { return localStorage.getItem('ondi.hl.sub') === '0'; } catch (e) { return false; } })();
let areaVista = null;   // área que se está mirando en el menú (puede no ser la de la pantalla)
function navHTML(L, ar) { const a = A(), S = a.S, ver = L.find(x => x.id === areaVista) || ar;
  const rail = L.map(x => `<button class="hl-ra${x === ar ? ' on' : ''}${x === ver && !subCerrado ? ' ve' : ''}" data-hl-area="${x.id}" aria-label="${esc(x.t)}"${x === ar ? ' aria-current="true"' : ''}><span class="hl-ri">${ico(x.ic, 22)}</span><span class="hl-rt">${esc(x.t)}</span></button>`).join('');
  const op = o => { if (o.sep) return `<div class="hl-sep">${esc(o.sep)}</div>`; const on = esta(o), i = reg(o), ab = o.sub && !abiertos.has('-' + o.site) && (abiertos.has(o.site) || (S.view === 'site' && S.site && S.site.id === o.site));
    const padre = on && ab && o.sub.some(esta);   // el cliente abierto con su sección elegida debajo: se marca la sección, el cliente queda en negrita
    return `<div class="hl-opw"><button class="hl-op${on ? (padre ? ' padre' : ' on') : ''}${o.hacer ? ' accion' : ''}" data-hl="${i}"${on && !padre ? ' aria-current="page"' : ''}>${o.ic ? ico(o.ic, 18) : o.dot != null ? `<i class="hl-dot${o.dot ? ' ok' : ''}" aria-hidden="true"></i>` : ''}<span>${esc(o.t)}</span>${o.n ? `<em class="hl-n${o.nav === 'pedidos' ? ' alerta' : ''}">${o.n}</em>` : ''}</button>${o.sub ? `<button class="hl-exp" data-hl-exp="${esc(o.site)}" aria-expanded="${!!ab}" aria-label="${ab ? 'Cerrar' : 'Ver'} las secciones de ${esc(o.t)}">${ico('derecha', 16)}</button>` : ''}</div>${o.sub && ab ? `<div class="hl-subops">${o.sub.map(s => { const on2 = esta(s), j = reg(s); return `<button class="hl-op chico${on2 ? ' on' : ''}" data-hl="${j}"${on2 ? ' aria-current="page"' : ''}><span>${esc(s.t)}</span></button>`; }).join('')}</div>` : ''}`; };
  const yo = a.nombreYo ? a.nombreYo() : '', ini = a.inicial ? a.inicial() : '·', oscuro = a.temaOscuro && a.temaOscuro();
  return `<div class="hl-rail"><a class="hl-logo" href="./" aria-label="Ondi"><img src="../app/icono-192.png" alt="" width="34" height="34"></a><nav class="hl-areas" aria-label="Áreas de Ondi">${rail}</nav>
      <div class="hl-rpie"><button class="hl-ra chico" data-hl-k aria-label="Buscar o ir a… (${MAC ? '⌘' : 'Ctrl'} K)"><span class="hl-ri">${ico('buscar', 20)}</span><span class="hl-rt">Buscar</span></button>
        <button class="hl-ra chico" data-tema aria-label="${oscuro ? 'Pasar a modo día' : 'Pasar a modo noche'}"><span class="hl-ri">${ico(oscuro ? 'sol' : 'luna', 20)}</span><span class="hl-rt">${oscuro ? 'Día' : 'Noche'}</span></button>
        ${S.demo ? '' : `<button class="hl-av" data-hl-cuenta aria-label="Mi cuenta: ${esc(yo)}" title="${esc(yo)}">${esc(ini)}</button>`}
        <button class="hl-ra chico" data-a="logout" aria-label="${S.demo ? 'Salir de la demostración' : 'Salir'}"><span class="hl-ri">${ico('salir', 20)}</span><span class="hl-rt">Salir</span></button></div></div>
    <div class="hl-sub"${subCerrado ? ' hidden' : ''}><div class="hl-subh"><h2>${esc(ver.t)}</h2><button class="hl-cerrar" data-hl-sub aria-label="Achicar el menú" title="Achicar el menú">${ico('atras', 18)}</button></div>
      <div class="hl-org"></div><div class="hl-ops">${ver.ops.map(op).join('')}</div></div>`; }
function pintarNav() { const app = $('#root > .app'); if (!app) return; OPS = []; const L = areas(); if (!L.length) return; const ar = areaActual(L);
  if (areaVista && !L.find(x => x.id === areaVista)) areaVista = null;
  let n = app.querySelector(':scope > .hl-nav'); if (!n) { n = document.createElement('div'); n.className = 'hl-nav'; app.prepend(n); }
  const org = app.querySelector('.side .orgsel') || n.querySelector('.orgsel'), sopo = app.querySelector('.side .sopo') || n.querySelector('.sopo');
  n.innerHTML = navHTML(L, ar); const box = n.querySelector('.hl-org'); if (box) { if (org) box.appendChild(org); if (sopo) box.appendChild(sopo); }
  D.classList.toggle('hl-subno', subCerrado);
  // celular: barra de áreas abajo y las opciones del área arriba
  const col = app.querySelector(':scope > div:not(.hl-nav)'); if (!col) return;
  let tb = app.querySelector('.hl-tabs'); if (!tb) { tb = document.createElement('nav'); tb.className = 'hl-tabs'; tb.setAttribute('aria-label', 'Áreas de Ondi'); app.appendChild(tb); }
  tb.innerHTML = L.map(x => `<button data-hl-area="${x.id}" class="${x === ar ? 'on' : ''}"${x === ar ? ' aria-current="true"' : ''}>${ico(x.ic, 22)}<span>${esc(x.t)}</span></button>`).join('');
  tb.style.setProperty('--n', L.length);
  const mt = col.querySelector('.mtop'); if (mt && !mt.querySelector('.hl-mk')) mt.insertAdjacentHTML('beforeend', `<button class="hl-mk" data-hl-k aria-label="Buscar o ir a…">${ico('buscar', 20)}</button>`);
  let mo = col.querySelector('.hl-mops'); const lugares = ar.ops.filter(o => !o.sep && !o.hacer && !o.site);
  if (lugares.length > 1) { if (!mo) { mo = document.createElement('nav'); mo.className = 'hl-mops'; mo.setAttribute('aria-label', ar.t); (mt || col.firstChild).after(mo); }
    mo.innerHTML = lugares.map(o => { const i = reg(o), on = esta(o); return `<button data-hl="${i}" class="${on ? 'on' : ''}"${on ? ' aria-current="page"' : ''}>${esc(o.t)}${o.n ? ` <em class="hl-n${o.nav === 'pedidos' ? ' alerta' : ''}">${o.n}</em>` : ''}</button>`; }).join('');
    const on = mo.querySelector('.on'); if (on && on.scrollIntoView) { const r = on.getBoundingClientRect(); if (r.right > innerWidth || r.left < 0) mo.scrollLeft = on.offsetLeft - 16; } }
  else if (mo) mo.remove(); }

/* ---------- barra de arriba: dónde estás y el buscador ---------- */
function pintarArriba() { const main = $('#main'); if (!main) return; const S = A().S; let b = main.querySelector(':scope > .hl-top');
  const L = areas(), ar = areaActual(L), o = opActual(ar);
  const migas = [ar && ar.t, S.view === 'site' && S.site ? S.site.name : null, o && !(S.view === 'site' && !o.tab) ? o.t : null].filter(Boolean).filter((x, i, l) => l.indexOf(x) === i);
  const html = `<nav class="hl-migas" aria-label="Estás en">${migas.map((m, i) => `${i ? ico('derecha', 14) : ''}<span${i === migas.length - 1 ? ' aria-current="page"' : ''}>${esc(m)}</span>`).join('')}</nav>
    <button class="hl-busca" data-hl-k>${ico('buscar', 18)}<span>Buscar o ir a…</span><kbd>${MAC ? '⌘' : 'Ctrl'} K</kbd></button>`;
  if (!b) { b = document.createElement('div'); b.className = 'hl-top'; main.prepend(b); } b.innerHTML = html; }

/* ---------- tarjetas de medida (número grande, rayita de avance, flecha para ver más) ---------- */
const pct = (a, b) => b ? Math.max(0, Math.min(1, a / b)) : 0;
const nf = n => (+n || 0).toLocaleString('es-UY');
function medidas() { const a = A(), S = a.S; if (!S || S.demo || !(a.staff && a.staff())) return null; const sites = S.sites || [], vig = sites.filter(st => a.vigila(st));
  const res = st => (st.data && st.data.resumen) || null, enl = st => a.linksOf ? a.linksOf(st).length > 0 : false;
  if (S.view === 'panel') { const tot = vig.length, vivo = vig.filter(enl).length, eq = vig.reduce((x, st) => { const r = res(st); return r ? { t: x.t + (r.total || 0), c: x.c + (r.caidos || 0), n: x.n + 1 } : x; }, { t: 0, c: 0, n: 0 });
    const ab = a.alAb ? a.alAb() : [], sin = ab.filter(x => x.estado === 'nueva').length, hay = S.al && S.al.list;
    return [{ t: 'Con monitoreo', n: nf(tot), de: `de ${nf(sites.length)} clientes`, v: pct(tot, sites.length), ir: { nav: 'clientes' }, ver: 'Ver los clientes' },
      { t: 'En vivo', n: nf(vivo), de: tot ? `de ${nf(tot)} con monitoreo` : 'Enlazá un cliente con su marca', v: pct(vivo, tot), ir: { nav: 'integ' }, ver: 'Ver integraciones' },
      { t: 'Equipos en línea', n: eq.n ? nf(eq.t - eq.c) : '—', de: eq.n ? `de ${nf(eq.t)}${eq.c ? '' : ', ninguno caído'}` : 'Todavía sin datos en vivo', mal: eq.c ? `${nf(eq.c)} caído${eq.c === 1 ? '' : 's'}` : '', v: pct(eq.t - eq.c, eq.t), tono: eq.c ? 'crit' : 'ok', ir: { nav: 'clientes' }, ver: 'Ver los clientes' },
      { t: 'Alertas abiertas', n: hay ? nf(ab.length) : '—', de: hay ? (ab.length ? `${nf(ab.length - sin)} con ticket` : 'Todo en orden') : 'Leyendo…', mal: sin ? `${nf(sin)} sin ticket` : '', v: hay ? (ab.length ? pct(ab.length - sin, ab.length) : 1) : 0, tono: sin ? 'crit' : 'ok', ir: { ancla: '.alrow, .eqtabs' }, ver: 'Ir a las alertas' }]; }
  if (S.view === 'clientes') { const vivo = sites.filter(enl).length, caidos = sites.filter(st => res(st) && res(st).caidos).length;
    return [{ t: 'Con monitoreo', n: nf(vig.length), de: `de ${nf(sites.length)} clientes`, v: pct(vig.length, sites.length), ir: { nav: 'panel' }, ver: 'Ver el panel' },
      { t: 'Enlazados con su marca', n: nf(vivo), de: `de ${nf(sites.length)}`, v: pct(vivo, sites.length), ir: { nav: 'integ' }, ver: 'Ver integraciones' },
      { t: 'Con equipos caídos', n: nf(caidos), de: caidos ? 'ahora mismo' : 'ninguno ahora', v: pct(sites.length - caidos, sites.length), tono: caidos ? 'crit' : 'ok', ir: { nav: 'panel' }, ver: 'Ver las alertas' }]; }
  if (S.view === 'docs') { const G = S.docsG; if (!G || !G.por || G.cargando) return null; const con = sites.filter(st => (G.por[st.id] || []).length).length, racks = sites.reduce((x, st) => x + (G.por[st.id] || []).length, 0);
    return [{ t: 'Racks y gabinetes', n: nf(racks), de: `en ${nf(con)} cliente${con === 1 ? '' : 's'}`, v: null, ir: { ancla: '.docl, .doc' }, ver: 'Ver la lista' },
      { t: 'Clientes documentados', n: nf(con), de: `de ${nf(sites.length)}`, v: pct(con, sites.length), ir: { nav: 'clientes' }, ver: 'Ver los clientes' }]; }
  if (S.view === 'integ') { const nube = a.CLOUD || [], con = nube.filter(k => a.claveDe && a.claveDe('', k)).length, enlz = sites.filter(enl).length;
    return [{ t: 'Marcas con clave', n: nf(con), de: `de ${nf(nube.length)} que se conectan por la nube`, v: pct(con, nube.length), ir: { ancla: '.brands' }, ver: 'Ver las marcas' },
      { t: 'Clientes enlazados', n: nf(enlz), de: `de ${nf(sites.length)}`, v: pct(enlz, sites.length), ir: { nav: 'clientes' }, ver: 'Ver los clientes' }]; }
  if (S.view === 'pedidos' && Array.isArray(S.ped)) { const P = S.ped, ab = P.filter(p => p.estado === 'abierto').length, cu = P.filter(p => p.estado === 'en_curso').length;
    return [{ t: 'Sin atender', n: nf(ab), de: ab ? 'esperan respuesta' : 'nada pendiente', v: pct(P.length - ab, P.length), tono: ab ? 'crit' : 'ok', ir: { ancla: '.ped, .card' }, ver: 'Ver los pedidos' },
      { t: 'En curso', n: nf(cu), de: `de ${nf(P.length)} pedidos`, v: pct(cu, P.length), ir: { ancla: '.ped, .card' }, ver: 'Ver los pedidos' }]; }
  return null; }
let MED = [];
function pintarMedidas() { const L = medidas(), w = $('#main > .wrap') || ($('#main > .pagehead') ? $('#main') : null); if (!w) return; const old = w.querySelector(':scope > .hl-med'); if (old) old.remove(); if (!L) return; MED = L;
  const html = `<section class="hl-med" aria-label="Medidas">${L.map((m, i) => `<button class="hl-m${m.tono ? ' ' + m.tono : ''}" data-hl-med="${i}" aria-label="${esc(m.t)}: ${esc(m.n)}. ${esc(m.ver)}"><span class="hl-mt">${esc(m.t)}<i>${ico('ir', 16)}</i></span><b>${esc(m.n)}</b><small>${esc(m.de)}${m.mal ? ` · <em>${esc(m.mal)}</em>` : ''}</small>${m.v != null ? `<span class="hl-mb" aria-hidden="true"><i style="width:${Math.round(m.v * 100)}%"></i></span>` : ''}</button>`).join('')}</section>`;
  const h = w.querySelector(':scope > .head, :scope > .pagehead'); if (h) h.insertAdjacentHTML('afterend', html); else w.insertAdjacentHTML('afterbegin', html); }

/* ---------- después de cada pintada de la app ---------- */
function pintado() { if (!OP.hilo) { asisSync(); return; } try { pintarNav(); pintarArriba(); pintarMedidas(); } catch (e) { console.warn('[ondi hilo]', e); } asisSync(); }

/* ---------- buscador de comandos (Ctrl K / ⌘K) ---------- */
let PAL = null;
function palItems(q) { const a = A(), S = a.S || {}, out = [], L = areas();
  const acc = [...(a.admin && a.admin() && !S.demo ? [{ t: 'Nuevo cliente', s: 'Acción', ic: 'mas', o: { hacer: 'newsite' }, k: 'crear alta cliente' }] : []),
    ...(a.staff && a.staff() ? [{ t: 'Informe del mes', s: 'Acción', ic: 'doc', o: { hacer: 'informe' }, k: 'pdf disponibilidad caidas' }] : []),
    { t: a.temaOscuro && a.temaOscuro() ? 'Pasar a modo día' : 'Pasar a modo noche', s: 'Acción', ic: a.temaOscuro && a.temaOscuro() ? 'sol' : 'luna', f: () => a.temaPoner(a.temaOscuro() ? 'light' : 'dark'), k: 'tema oscuro claro noche dia' },
    ...(OP.asistente ? [{ t: 'Abrir el asistente', s: 'Acción', ic: 'chispa', f: () => { if (ASIS) { ASIS.mostrar(true); ASIS.abrir(); } }, k: 'ayuda preguntar' }] : []),
    { t: 'Salir', s: 'Acción', ic: 'salir', o: null, f: () => { const b = document.createElement('button'); b.dataset.a = 'logout'; b.hidden = true; document.body.appendChild(b); b.click(); b.remove(); }, k: 'cerrar sesion' }];
  const pant = []; for (const ar of L) for (const o of ar.ops) { if (o.sep || o.site) continue; pant.push({ t: o.t, s: ar.t + (o.s ? ' · ' + o.s : ''), ic: o.hacer ? (o.ic || 'mas') : ar.ic, o, k: (CLAVES[o.nav || o.htab || o.atab || o.hacer] || []).join(' ') }); }
  if (!q.trim()) return [...pant.slice(0, 7).map(x => ({ ...x, g: 'Ir a' })), ...acc.map(x => ({ ...x, g: 'Acciones' }))];
  const p = x => parecido(q, x.t, x.s || '', x.k || '');
  for (const x of pant) { const v = p(x); if (v) out.push({ ...x, g: 'Pantallas', v }); }
  if (a.topBuscar) { if (!S.docsG && a.docsCargar && a.staff && a.staff()) a.docsCargar(); for (const r of a.topBuscar(q)) { if (r.k === 'nav') continue;
    out.push({ t: r.n, s: r.s, ic: r.k === 'site' ? 'edificio' : 'rack', g: r.k === 'site' ? 'Clientes' : 'Racks y gabinetes', v: 5, f: () => a.topIr(r) }); } }
  for (const x of acc) { const v = p(x); if (v) out.push({ ...x, g: 'Acciones', v }); }
  const G = ['Clientes', 'Racks y gabinetes', 'Pantallas', 'Acciones']; return out.sort((x, y) => G.indexOf(x.g) - G.indexOf(y.g) || y.v - x.v).slice(0, 12); }
function palAbrir() { if (!PAL) { PAL = document.createElement('div'); PAL.className = 'hl-pal'; PAL.hidden = true;
    PAL.innerHTML = `<div class="hl-palc" role="dialog" aria-modal="true" aria-label="Buscar o ir a"><label class="hl-palq">${ico('buscar', 20)}<input type="search" placeholder="Buscá un cliente, un rack, una pantalla o una acción" aria-label="Buscar o ir a" autocomplete="off" role="combobox" aria-expanded="true" aria-controls="hl-pall"><kbd>Esc</kbd></label><div class="hl-pall" id="hl-pall" role="listbox"></div><p class="hl-palp"><span><kbd>↑</kbd><kbd>↓</kbd> elegir</span><span><kbd>Enter</kbd> ir</span><span><kbd>Esc</kbd> cerrar</span></p></div>`;
    document.body.appendChild(PAL);
    PAL.addEventListener('click', e => { if (e.target === PAL) return palCerrar(); const b = e.target.closest('[data-pi]'); if (b) palHacer(+b.dataset.pi); });
    PAL.querySelector('input').addEventListener('input', () => { PAL.i = 0; palPintar(); });
    PAL.addEventListener('keydown', e => { const n = (PAL.L || []).length; if (e.key === 'Escape') { e.preventDefault(); palCerrar(); } else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); PAL.i = (PAL.i + (e.key === 'ArrowDown' ? 1 : n - 1)) % Math.max(1, n); palPintar(); } else if (e.key === 'Enter') { e.preventDefault(); palHacer(PAL.i); } else if (e.key === 'Tab') e.preventDefault(); }); }
  PAL.foco = document.activeElement; PAL.hidden = false; PAL.i = 0; const q = PAL.querySelector('input'); q.value = ''; palPintar(); q.focus(); }
function palPintar() { const q = PAL.querySelector('input').value, L = PAL.L = palItems(q), box = PAL.querySelector('.hl-pall'); let g = '';
  box.innerHTML = L.length ? L.map((x, i) => `${x.g !== g ? `<div class="hl-palg">${esc(g = x.g)}</div>` : ''}<button type="button" role="option" id="hl-po${i}" aria-selected="${i === PAL.i}" class="${i === PAL.i ? 'on' : ''}" data-pi="${i}">${ico(x.ic || 'derecha', 18)}<span><b>${esc(x.t)}</b>${x.s ? `<small>${esc(x.s)}</small>` : ''}</span>${ico('derecha', 16)}</button>`).join('')
    : `<p class="hl-paln">Nada con «${esc(q)}». Probá con el nombre de un cliente o de un rack.${OP.asistente ? ' O preguntale al asistente.' : ''}</p>`;
  PAL.querySelector('input').setAttribute('aria-activedescendant', L.length ? 'hl-po' + PAL.i : '');
  const on = box.querySelector('.on'); if (on) on.scrollIntoView({ block: 'nearest' }); }
function palHacer(i) { const x = (PAL.L || [])[i]; if (!x) return; palCerrar(false); if (x.f) x.f(); else if (x.o) ir(x.o); }
function palCerrar(volver = true) { if (!PAL || PAL.hidden) return; PAL.hidden = true; if (volver && PAL.foco && PAL.foco.focus) PAL.foco.focus(); }

/* ---------- clics y teclas propios (lo demás lo atiende la app con sus data-*) ---------- */
document.addEventListener('click', e => { if (!OP.hilo) return; const t = e.target.closest('[data-hl],[data-hl-area],[data-hl-exp],[data-hl-sub],[data-hl-k],[data-hl-med],[data-hl-cuenta]'); if (!t) return;
  if (t.dataset.hl != null) { e.preventDefault(); ir(OPS[+t.dataset.hl]); return; }
  if (t.dataset.hlArea) { const L = areas(), x = L.find(a => a.id === t.dataset.hlArea), ar = areaActual(L); if (!x) return;
    if (t.closest('.hl-tabs')) { const pri = x.ops.find(o => !o.sep && !o.hacer); if (x !== ar && pri) { areaVista = null; ir(pri); } else palAbrir(); return; }
    if (subCerrado) { subCerrado = false; try { localStorage.setItem('ondi.hl.sub', '1'); } catch (er) {} }
    if (x === ar) { areaVista = null; pintarNav(); return; }
    areaVista = x.id; const pri = x.ops.find(o => !o.sep && !o.hacer); if (pri) { areaVista = null; ir(pri); } return; }
  if (t.dataset.hlExp) { const b = t.closest('.hl-opw'), ab = t.getAttribute('aria-expanded') === 'true', id = t.dataset.hlExp;   // «-id»: cerrado a mano aunque sea el cliente abierto
    if (ab) { abiertos.delete(id); abiertos.add('-' + id); } else { abiertos.add(id); abiertos.delete('-' + id); } pintarNav(); return; }
  if (t.dataset.hlSub != null) { subCerrado = !subCerrado; try { localStorage.setItem('ondi.hl.sub', subCerrado ? '0' : '1'); } catch (er) {} pintarNav(); return; }
  if (t.dataset.hlK != null) { palAbrir(); return; }
  if (t.dataset.hlCuenta != null) { ir({ atab: 'cuenta' }); return; }
  if (t.dataset.hlMed != null) { const m = MED[+t.dataset.hlMed]; if (!m) return; if (m.ir.ancla) { const el = document.querySelector('#main ' + m.ir.ancla.split(',')[0]) || document.querySelector('#main ' + (m.ir.ancla.split(',')[1] || '').trim()); if (el) el.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' }); } else ir(m.ir); } });
addEventListener('keydown', e => { if (!OP.hilo) return; if ((e.metaKey || e.ctrlKey) && !e.altKey && e.key.toLowerCase() === 'k') { const S = A().S; if (!S || S.auth) return; e.preventDefault(); e.stopImmediatePropagation(); if (PAL && !PAL.hidden) palCerrar(); else palAbrir(); } }, true);

/* ---------- Ajustes › Apariencia ---------- */
function apariencia() { const a = A(), osc = a.temaOscuro && a.temaOscuro();
  const fila = (k, t, d, on, dis) => `<label class="hl-row"><span><b>${t}</b><small>${d}</small></span><input type="checkbox" role="switch" class="hl-sw" data-hl-sw="${k}" ${on ? 'checked' : ''} ${dis ? 'disabled' : ''}></label>`;
  return `${a.estiloHTML ? a.estiloHTML() : ''}<div class="grid2"><div class="card pad hl-apar"><h2>Más opciones</h2><p class="muted" style="margin:0 0 6px">Lo nuevo de diseño se prueba acá, apagado de fábrica. Queda guardado en este navegador; no cambia lo que ven los demás.</p>
    ${fila('tema', 'Modo noche', 'Fondo grafito del rack. También con el botón de la luna.', osc)}
    ${fila('hilo', 'Menú y botones nuevos', 'Menú en dos niveles (áreas a la izquierda y sus opciones al lado), medidas arriba de cada pantalla, botones rectos y buscador con ' + (MAC ? '⌘' : 'Ctrl') + ' K.', OP.hilo)}
    ${fila('asistente', 'Asistente a la derecha', 'Una burbuja abajo a la derecha: busca clientes y racks, te explica la pantalla y te lleva a donde le pidas.', OP.asistente)}
    ${fila('futuro', 'Noche futurista', 'Grafito más profundo, brillo azul detrás y tarjetas con borde que brilla. Solo de noche y con el menú nuevo.', OP.futuro, !OP.hilo)}
    <p class="muted" style="margin:10px 0 0;font-size:13px">Para mostrarlo sin tocar nada: agregá <span class="mono">?diseno=hilo,asistente</span> a la dirección. <span class="mono">?diseno=normal</span> lo apaga.</p></div></div>`; }
document.addEventListener('change', e => { const k = e.target.dataset && e.target.dataset.hlSw; if (!k) return; const a = A();
  if (k === 'tema') { a.temaPoner && a.temaPoner(e.target.checked ? 'dark' : 'light'); return; }
  OP[k] = e.target.checked; guardar(); aplicar(); a.render && a.render();
  if (a.toast) a.toast(k === 'hilo' ? (OP.hilo ? 'Menú y botones nuevos prendidos' : 'Volvió el menú de siempre') : k === 'asistente' ? (OP.asistente ? 'Asistente prendido: la burbuja está abajo a la derecha' : 'Asistente apagado') : OP.futuro ? 'Noche futurista prendida (se ve de noche)' : 'Noche futurista apagada'); });

/* ---------- el asistente de Ondi ---------- */
const CLAVES = { panel: ['inicio', 'alertas', 'caidas', 'tablero', 'resumen'], clientes: ['sitios', 'empresas', 'lista de clientes'], pedidos: ['tickets', 'reclamos', 'soporte', 'pedidos de clientes'], informe: ['informe', 'pdf', 'disponibilidad'],
  docs: ['racks', 'gabinetes', 'cables', 'fibra', 'puertos', 'patch', 'documentacion'], integ: ['marcas', 'unifi', 'meraki', 'claves', 'api', 'agente', 'integrador', 'snmp'], sim: ['demo', 'demostracion', 'simular', 'caida', '3d', 'mostrar a un cliente'],
  escaneo: ['scanner', 'escanear', 'ips', 'red local', 'buscar equipos'], wifi: ['senal', 'access point', 'ap', 'mapa de calor', 'cobertura wifi'], camaras: ['cctv', 'dori', 'nvr', 'grabacion', 'camaras de seguridad'],
  empresa: ['equipo', 'codigo', 'sumar a alguien', 'empresa'], roles: ['permisos', 'usuarios', 'roles'], avisos: ['alertas', 'notificaciones', 'whatsapp', 'correo', 'clave de borrado'], actividad: ['historial', 'quien hizo'], cuenta: ['contrasena', 'idioma', 'mi cuenta', 'perfil'],
  apariencia: ['diseno', 'tema', 'colores', 'menu nuevo', 'asistente'], newsite: ['crear cliente', 'alta', 'agregar cliente'], super: ['unity tech', 'empresas'] };
const EXPL = {
  panel: ['El panel', 'Lo primero que mirás en el día: los clientes con monitoreo contratado, sus equipos y las alertas abiertas.', ['Arriba ves cuántos clientes están en vivo y cuántos equipos andan.', 'En Alertas, cada caída aparece una sola vez: levantás el ticket en Olumi y la seguís hasta cerrarla.', 'Abajo, los clientes con monitoreo: tocá uno para ver su maqueta.']],
  clientes: ['Tus clientes', 'Cada cliente tiene su maqueta en 3D, sus equipos, la documentación de sus racks y el acceso para su gente de IT.', ['Tocá un cliente para entrar.', 'Con la estrella lo fijás arriba en el menú.', 'Con «Nuevo cliente» das de alta uno.']],
  maqueta: ['La maqueta del cliente', 'El lugar en 3D con sus equipos donde están de verdad. Si algo se cae, lo ves en rojo en su lugar.', ['Con el lápiz la editás: paredes, racks, cámaras.', 'Tocá un rack para ver adentro.', 'Con pantalla completa la mostrás en una reunión.']],
  equipos: ['Los equipos del cliente', 'Todo lo que Ondi ve en la red del cliente, con su estado en vivo.', ['Si no aparece nada, enlazá el cliente con su marca en Integraciones.', 'También podés cargar equipos a mano.']],
  doc: ['La documentación', 'Los racks y gabinetes del cliente: qué equipo va en cada U, qué boca va a dónde, los cables y las fibras.', ['Elegí un rack de la lista.', 'Tocá una boca para ver a dónde va.', 'Revisión te marca lo que falta documentar.']],
  integcli: ['Integraciones del cliente', 'Acá se enlaza este cliente con la nube de su marca (UniFi, Meraki) o con el agente de Ondi en su red.', ['Elegí el sitio de la marca que es este cliente.', 'Si la marca no tiene nube, instalá el integrador en una compu del cliente.']],
  accesos: ['Accesos', 'Quién del cliente puede entrar a ver su red, y con qué permiso.', ['Invitá a la gente de IT del cliente: ve su maqueta y sus equipos, sin tocar nada de tu empresa.']],
  datos: ['Datos del cliente', 'Nombre, dirección y datos de contacto del cliente.', []],
  docs: ['Documentación de todos los clientes', 'Todos los racks y gabinetes de tus clientes en un solo lugar, para buscar rápido.', ['Buscá por nombre de rack o de cliente.', 'Tocá uno para abrirlo en su cliente.']],
  integ: ['Integraciones', 'Las marcas que lee Ondi. UniFi y Meraki se conectan con una clave de su nube; las demás, con el agente de Ondi en la red del cliente.', ['Abrí una marca para ver cómo se conecta, paso a paso.', 'Con la clave puesta, elegí qué sitio de la marca es de qué cliente.']],
  herr: ['Herramientas', 'Escaneo de red, Wifi y Cámaras: las herramientas para relevar y diseñar en la obra.', ['Escaneo: quién responde en la red del cliente.', 'Wifi: la señal antes de instalar, y medida caminando.', 'Cámaras: qué ve cada cámara en el plano, según la norma DORI.']],
  sim: ['Simulación en 3D', 'Clientes inventados para mostrarle Ondi a alguien: simulá una caída y mirá cómo avisa.', ['Elegí una escena.', 'Tocá «Simular una caída».']],
  pedidos: ['Pedidos', 'Lo que te piden tus clientes desde su acceso, y lo que le pediste a Unity Tech.', ['Respondé cada pedido y cambiale el estado cuando lo resuelvas.']],
  ayuda: ['Ayuda', 'Desde acá le pedís algo a tu instaladora y ves cómo va.', []],
  ajustes: ['Ajustes', 'Los datos de tu empresa, tu equipo, los permisos, los avisos y tu cuenta.', ['Empresa y equipo: el código para sumar a alguien.', 'Avisos: quién se entera cuando algo se cae.', 'Apariencia: lo nuevo de diseño, para probar.']],
  super: ['Unity Tech', 'Solo para el equipo de Unity Tech: las empresas que usan Ondi.', []] };
let ASIS = null, asisCargando = false;
function asis() { if (!OP.asistente) { if (ASIS) ASIS.mostrar(false); return; } if (ASIS) { asisSync(); return; } if (asisCargando) return; asisCargando = true;
  ASIS = crearAsistente({ app: 'Ondi', visible: false,
    saludo: 'Hola. Escribí un cliente, un rack o una pantalla y te llevo. También te explico la pantalla en la que estás.',
    pantalla: () => { const S = A().S || {}; const k = S.view === 'site' ? (S.tab === 'integ' ? 'integcli' : S.tab) : S.view; const E = EXPL[k] || EXPL.panel;
      const titulo = S.view === 'site' && S.site ? E[0] + ' · ' + S.site.name : E[0];
      const acciones = []; if (S.view === 'panel') acciones.push({ t: 'Ver los clientes', s: 'Clientes', ir: () => ir({ nav: 'clientes' }) });
      if (S.view === 'site' && S.tab === 'equipos') acciones.push({ t: 'Enlazar con su marca', s: 'Integraciones de este cliente', ir: () => A().openSite(S.site.id, 'integ') });
      if (S.view === 'integ' || (S.view === 'site' && S.tab === 'integ')) acciones.push({ t: 'Cómo se conecta cada marca', s: 'Integraciones', ir: () => ir({ nav: 'integ' }) });
      return { titulo, texto: E[1], pasos: E[2], acciones }; },
    destinos: () => { const out = []; for (const ar of areas()) for (const o of ar.ops) { if (o.sep || o.site) continue; out.push({ t: o.t, s: ar.t, claves: CLAVES[o.nav || o.htab || o.atab || o.hacer] || [], ir: () => ir(o) }); } return out; },
    buscar: q => { const a = A(); if (!a.topBuscar) return []; if (!(a.S || {}).docsG && a.docsCargar && a.staff && a.staff()) a.docsCargar();
      return a.topBuscar(q).filter(r => r.k !== 'nav').map(r => ({ t: r.n, s: r.s, grupo: r.k === 'site' ? 'Clientes' : 'Racks y gabinetes', ir: () => a.topIr(r) })); },
    comandos: () => { const a = A(); return [{ t: 'Pasar a modo noche', claves: ['modo noche', 'modo oscuro', 'pone oscuro'], hacer: () => { a.temaPoner('dark'); return 'Listo, modo noche.'; } },
      { t: 'Pasar a modo día', claves: ['modo dia', 'modo claro', 'pone claro'], hacer: () => { a.temaPoner('light'); return 'Listo, modo día.'; } },
      ...(a.admin && a.admin() ? [{ t: 'Nuevo cliente', claves: ['nuevo cliente', 'crear un cliente', 'crear cliente', 'agregar un cliente', 'dar de alta'], hacer: () => { ir({ hacer: 'newsite' }); return 'Te abrí «Nuevo cliente».'; } }] : [])]; },
    sugerencias: () => { const S = A().S || {}, s1 = (S.sites || [])[0]; return ['¿Qué es esta pantalla?', S.view === 'integ' ? 'Llevame a documentación' : 'Llevame a integraciones', ...(s1 ? ['Buscar ' + s1.name.split(' ').slice(0, 2).join(' ')] : []), 'Modo noche']; },
  });
  asisCargando = false; asisSync(); }
// la burbuja solo con sesión abierta (no en «Entrar»), y se esconde cuando hay una ventana encima
function asisSync() { if (!ASIS) return; const S = A().S || {}, maq = (S.view === 'site' && S.tab === 'maqueta') || (S.view === 'sim' && S.sim);
  // no tapa las herramientas (tienen sus controles abajo a la derecha) ni, en el celular, la maqueta: ahí queda en el buscador («Abrir el asistente»)
  ASIS.mostrar(OP.asistente && !S.auth && !!S.ctx && S.view !== 'herr' && !(maq && innerWidth <= 860)); }
addEventListener('resize', () => asisSync());

/* ---------- arranque ---------- */
window.ondiHilo = { pintado, apariencia, abrirBuscador: () => palAbrir(), get prendido() { return { ...OP }; }, asistente: () => ASIS,
  poner(k, v) { if (!LLAVES.includes(k)) return; OP[k] = !!v; guardar(); aplicar(); const a = A(); a.render && a.render(); } };
aplicar();
if (A().render) A().render();   // la app pintó antes de que esto cargara: una vez más, ya con el menú nuevo
