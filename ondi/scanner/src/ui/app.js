// Ondi Scanner: la pantalla. Habla solo con el programa que corre en esta compu.
'use strict';
const APP = window.webkit && window.webkit.messageHandlers && window.webkit.messageHandlers.ondi || null; // dentro de la app de Mac
const TOKEN = document.querySelector('meta[name="ondi-ui"]').content;
const CEL = (document.querySelector('meta[name="ondi-modo"]') || {}).content === 'celular';   // la pantalla abierta desde el teléfono
if (CEL) document.documentElement.classList.add('celu');
const $ = s => document.querySelector(s);
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const api = (p, body) => fetch(p, { method: body ? 'POST' : 'GET', headers: { 'X-Ondi-UI': TOKEN, 'Content-Type': 'application/json' }, body: body ? JSON.stringify(body) : undefined });
const IC = {
  camara: '<svg viewBox="0 0 24 24"><path d="M3 7h12l4-2v10l-4-2H3z"/><path d="M7 13v5M5 18h4"/></svg>',
  router: '<svg viewBox="0 0 24 24"><rect x="3" y="13" width="18" height="6" rx="2"/><path d="M7 16h.01M11 16h.01M8 9a6 6 0 0 1 8 0M5.5 6.5a10 10 0 0 1 13 0"/></svg>',
  ap: '<svg viewBox="0 0 24 24"><circle cx="12" cy="17" r="1.5"/><path d="M8.5 13.5a5 5 0 0 1 7 0M5.5 10.5a9 9 0 0 1 13 0"/></svg>',
  switch: '<svg viewBox="0 0 24 24"><rect x="3" y="8" width="18" height="8" rx="2"/><path d="M7 12h.01M10 12h.01M13 12h.01M16 12h.01"/></svg>',
  impresora: '<svg viewBox="0 0 24 24"><path d="M7 9V4h10v5"/><rect x="4" y="9" width="16" height="8" rx="2"/><path d="M7 14h10v6H7z"/></svg>',
  pc: '<svg viewBox="0 0 24 24"><rect x="3" y="4" width="18" height="12" rx="2"/><path d="M8 20h8M12 16v4"/></svg>',
  nas: '<svg viewBox="0 0 24 24"><rect x="5" y="3" width="14" height="18" rx="2"/><path d="M9 7h6M9 11h6M9 17h.01"/></svg>',
  iot: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="3"/><path d="M12 3v3M12 18v3M3 12h3M18 12h3"/></svg>',
  movil: '<svg viewBox="0 0 24 24"><rect x="7" y="3" width="10" height="18" rx="2"/><path d="M11 18h2"/></svg>',
  otro: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="8"/><path d="M12 8v4M12 16h.01"/></svg>' };
const TIPN = { camara: 'Cámara o grabador', router: 'Router', ap: 'Access point', switch: 'Switch', impresora: 'Impresora', pc: 'Computadora', nas: 'Almacenamiento (NAS)', iot: 'Equipo IoT', movil: 'Celular o compu', otro: 'Otro' };
const TIPP = { camara: 'Cámaras', router: 'Routers', ap: 'Access points', switch: 'Switches', impresora: 'Impresoras', pc: 'Compus', nas: 'NAS', iot: 'IoT', movil: 'Celulares', otro: 'Otros' };
const ST = { filas: [], vistos: new Set(), total: 0, hechos: 0, corre: null, filtro: '', q: '', orden: 'ip', inv: false, sel: null, lugar: '', lugares: [], cambios: null, est: '', anuncios: 0, ver: (() => { try { return localStorage.getItem('ondi.scanner.vista') || 'lista'; } catch (e) { return 'lista'; } })(), topo: null, boca: null, vlanF: 0 };
const V = window.OndiVisual || null;   // las ilustraciones y el frente del switch (ondi/herr/escaneo/visual.js)
// estados de una fila (desde la 1.3): sirven de filtro y de etiqueta
const EST = [['nuevo', 'Nuevos', r => r.nuevo], ['cambio', 'Cambiaron de IP', r => !!r.antes], ['falta', 'Ya no responden', r => r.falta], ['repetida', 'IP repetida', r => r.repetida], ['otra', 'En otra red', r => r.otra && !r.falta], ['sinact', 'Sin activar', r => r.activa === false], ['inseguro', 'Telnet o FTP abierto', r => inseguro(r).length > 0]];
// servicios que mandan la clave sin cifrar: con Telnet (23) o FTP (21) abiertos, cualquiera en la red puede leer la contraseña del equipo
const inseguro = r => [[23, 'Telnet abierto'], [21, 'FTP abierto']].filter(([p]) => (r.puertos || []).includes(p)).map(x => x[1]);
const kDe = r => r.k || r.ip;
const etiquetas = r => (r.falta ? '<span class="et gris">Ya no responde</span>' : '') + (r.nuevo ? '<span class="et nuevo">Nuevo</span>' : '') + (r.antes ? `<span class="et ama">Antes ${esc(r.antes)}</span>` : '') + (r.repetida ? '<span class="et roja">IP repetida</span>' : '') + (r.otra && !r.falta ? '<span class="et azul">Otra red</span>' : '') + (r.activa === false ? '<span class="et ama">Sin activar</span>' : '') + (r.falta ? '' : inseguro(r).map(t => `<span class="et roja" title="Manda la contraseña sin cifrar: apagá ese servicio en el equipo">${t}</span>`).join(''));

function toast(m) { const t = $('#toast'); t.textContent = m; t.hidden = false; clearTimeout(toast.t); toast.t = setTimeout(() => { t.hidden = true; }, 2600); }
const ipNum = ip => ip.split('.').reduce((a, b) => a * 256 + +b, 0);

async function estado() {
  try { const r = await api('/api/estado'), d = await r.json();
    if (r.status === 403 && CEL) { location.reload(); return; }   // se apagó «Usar desde el celular» en la compu
    if (d.canal && !estado.canal) { estado.canal = 1; $('#canal').textContent = ' · ' + d.canal; document.title += ' (' + d.canal + ')'; }
    if (!CEL) { $('#codigo').textContent = d.codigo; $('#ondiweb .dot').classList.toggle('ok', d.ondi); celPintar(d.cel); $('#nuevav').textContent = d.nueva || ''; $('#nueva').hidden = !d.nueva || estado.sinAviso; }
    $('#ondiest').textContent = d.ondi ? 'Ondi web está conectado ahora.' : 'Ondi web todavía no se conectó.';
    if (!estado.listo) { estado.listo = true; const R = d.redes || [];
      if (!$('#red').value && R[0]) $('#red').value = R[0].red;
      $('#mias').innerHTML = R.map(x => `<button type="button" data-red="${esc(x.red)}" title="${esc(x.placa)} · esta compu es ${esc(x.ip)}">${esc(x.red)}</button>`).join(''); } }
  catch (e) { /* el programa se cerró */ } }

function pintar() {
  const q = ST.q.toLowerCase(), cuenta = {};
  for (const r of ST.filas) cuenta[r.tipo] = (cuenta[r.tipo] || 0) + 1;
  $('#tipos').innerHTML = `<button data-tipo="" aria-pressed="${!ST.filtro}">Todos <b>${ST.filas.length}</b></button>` + Object.keys(TIPN).filter(k => cuenta[k]).map(k => `<button data-tipo="${k}" aria-pressed="${ST.filtro === k}">${IC[k]}${TIPP[k]} <b>${cuenta[k]}</b></button>`).join('');
  const fE = (EST.find(x => x[0] === ST.est) || [])[2];
  const F = ST.filas.filter(r => (!ST.filtro || r.tipo === ST.filtro) && (!fE || fE(r)) && (!q || [r.ip, r.nombre, r.web, r.fab, r.mac, r.modelo, r.nota, TIPN[r.tipo]].join(' ').toLowerCase().includes(q)));
  ST.vista = F;
  const C = ST.cambios, nE = EST.map(([k, n, f]) => [k, n, ST.filas.filter(f).length]).filter(x => x[2]);
  $('#cambios').hidden = !ST.filas.length || ST.corre || (!nE.length && !(C && C.antes));
  $('#cambios').innerHTML = (C && C.antes ? `<span class="muted">${C.nuevos + C.cambioIP + C.faltan ? 'Comparado con el escaneo del ' : 'Sin cambios desde el escaneo del '}${esc(fechaC(C.antes))}${ST.lugar ? ' en «' + esc(ST.lugar) + '»' : ''}${!ST.lugar && /\.$/.test(fechaC(C.antes)) ? '' : '.'}</span>` : '')
    + nE.map(([k, n, c]) => `<button data-est="${k}" aria-pressed="${ST.est === k}" class="e-${k}">${n} <b>${c}</b></button>`).join('')
    + (C && C.faltan ? '<span class="upsell">¿Querés que te avise solo cuando algo se cae? <a href="#" id="upsell">Ondi lo vigila todo el día</a></span>' : '');
  const k = ST.orden, s = ST.inv ? -1 : 1;
  F.sort((a, b) => s * (k === 'ip' ? ipNum(a.ip) - ipNum(b.ip) : k === 'ms' ? (a.ms ?? 1e9) - (b.ms ?? 1e9) : String(k === 'tipo' ? TIPN[a.tipo] : a[k] || '~').localeCompare(String(k === 'tipo' ? TIPN[b.tipo] : b[k] || '~'))));
  document.querySelectorAll('th[data-o]').forEach(th => { th.classList.toggle('on', th.dataset.o === k); th.classList.toggle('inv', th.dataset.o === k && ST.inv); });
  $('#filas').innerHTML = F.map(r => `<tr data-k="${esc(kDe(r))}" class="${ST.sel === kDe(r) ? 'sel' : ''}${r._nuevo ? ' nuevo' : ''}${r.falta ? ' falta' : ''}"><td class="ip">${esc(r.ip)}</td><td><b>${esc(r.nombre || r.web || r.modelo || '—')}</b>${r.web && r.nombre ? `<span class="sub">${esc(r.web)}</span>` : ''}${donde(r, true)}${etiquetas(r) ? `<span class="ets">${etiquetas(r)}</span>` : ''}${r.nota ? `<span class="nota">${esc(r.nota)}</span>` : ''}</td>
    <td><span class="tipo">${V ? `<span class="mini">${V.figura(r)}</span>` : IC[r.tipo] || IC.otro}${esc(TIPN[r.tipo] || 'Otro')}</span></td><td>${esc(r.fab || '—')}${r.modelo ? `<span class="sub">${esc(r.modelo)}</span>` : ''}</td><td class="mac">${esc(r.mac || '—')}</td>
    <td>${(r.puertos || []).map((p, i) => `<span class="sv" title="${esc((r.que || [])[i] || '')}">${esc((r.que || [])[i] || p)}</span>`).join('') || '<span class="muted">—</span>'}</td><td class="num">${r.ms == null ? '—' : Math.round(r.ms) + ' ms'}</td></tr>`).join('')
    || `<tr><td colspan="7" class="muted">${ST.corre ? 'Buscando…' : 'Nada con ese filtro.'}</td></tr>`;
  vistas(F);
  ST.filas.forEach(r => { r._nuevo = false; });
  $('#res').hidden = !ST.filas.length && !ST.corre; $('#vacio').hidden = !$('#res').hidden;
  $('#pie').textContent = ST.corre ? (ST.total ? `Recorriendo ${ST.hechos} de ${ST.total} direcciones… ${ST.vistos.size} responden` : 'Buscando cámaras y equipos que se anuncian…') + (ST.anuncios ? ` · ${ST.anuncios} se anunciaron` : '') : ST.fin || '';
  $('#prog').hidden = !ST.corre; $('#prog i').style.width = (ST.total ? ST.hechos / ST.total * 100 : 0) + '%';
  const b = $('#ir'); b.classList.toggle('pri', !ST.corre); b.classList.toggle('para', !!ST.corre); b.querySelector('span').textContent = ST.corre ? 'Parar' : 'Escanear';
  detalle(); }

function detalle() { const d = $('#detalle'), r = ST.filas.find(x => kDe(x) === ST.sel); d.hidden = !r; if (!r) return;
  const webs = r.otra || r.falta ? [] : (r.puertos || []).filter(p => [80, 443, 8080, 8443, 5000, 5001, 9000].includes(p));
  const FU = { sadp: 'Hikvision SADP', dahua: 'Dahua', onvif: 'ONVIF', ssdp: 'UPnP', arp: 'la tabla ARP del router (SNMP)' }, foco = document.activeElement && document.activeElement.id === 'notatxt';
  if (foco) return;   // no se pisa la nota mientras se escribe
  const aviso = (r.repetida ? `<p class="av roja"><b>IP repetida.</b> Otro equipo tiene ${esc(r.ip)}. Se pisan y alguno deja de andar: cambiale la IP a uno.</p>` : '')
    + (r.otra && !r.falta ? `<p class="av azul"><b>Está en otra red.</b> Tiene ${esc(r.ip)}${r.mascara ? ' / ' + esc(r.mascara) : ''} y esta compu no está en esa red. Para entrar, cambiale la IP con la herramienta de la marca${/hikvision/i.test(r.fab) ? ' (SADP)' : /dahua/i.test(r.fab) ? ' (ConfigTool)' : ''} o poné la compu en esa red.</p>` : '')
    + (r.activa === false ? '<p class="av ama"><b>Sin activar.</b> Esta cámara Hikvision todavía no tiene contraseña: activala desde SADP o desde su página antes de dejarla en la red.</p>' : '')
    + (r.falta ? `<p class="av gris"><b>Ya no responde.</b> Estaba en el escaneo del ${esc(fechaC(r.visto))}.</p>` : '');
  const rtsp = !r.falta && !r.otra && (r.puertos || []).includes(554) && !CEL;
  d.innerHTML = `<button class="cerrar" data-cerrar aria-label="Cerrar">×</button>
    <div class="fi-cab">${V ? `<div class="fi-fig">${V.figura(r)}</div>` : ''}<div class="fi-t">${V ? V.htmlMarca(r) : ''}<h2>${esc(r.nombre || r.modelo || r.web || TIPN[r.tipo])}</h2><span class="mono fi-ip">${esc(r.ip)}</span>
      ${r.web || r.icono ? `<span class="fi-web">${r.icono ? `<img src="${esc(r.icono)}" alt="" width="16" height="16">` : ''}<span>${esc(r.web || 'Tiene página web')}</span></span>` : ''}</div></div>
    ${V && V.chips(r).length ? `<div class="fi-chips">${V.htmlChips(r, 12)}</div>` : ''}
    ${donde(r)}${aviso}
    <dl><dt>Qué es</dt><dd>${esc(V && r.tipo === 'camara' ? V.nombreForma[V.forma(r)] : TIPN[r.tipo])}</dd><dt>Fabricante</dt><dd>${esc(r.fab || 'No se sabe')}</dd>${r.modelo ? `<dt>Modelo</dt><dd>${esc(r.modelo)}</dd>` : ''}${r.serie ? `<dt>Serie</dt><dd class="mac">${esc(r.serie)}</dd>` : ''}${r.version ? `<dt>Versión</dt><dd>${esc(r.version)}</dd>` : ''}
      <dt>MAC</dt><dd class="mac">${esc(r.mac || '—')}</dd>${r.antes ? `<dt>IP anterior</dt><dd class="mac">${esc(r.antes)}</dd>` : ''}${r.servidor ? `<dt>Servidor</dt><dd>${esc(r.servidor)}</dd>` : ''}${r.snmp ? `<dt>SNMP</dt><dd>${esc(r.snmp)}</dd>` : ''}
      <dt>Servicios</dt><dd>${(r.puertos || []).map((p, i) => `${esc((r.que || [])[i] || '')} (${p})`).join(', ') || '—'}</dd>${(r.fuentes || []).length ? `<dt>Se encontró por</dt><dd>${esc([...new Set(r.fuentes)].map(f => FU[f] || f).join(', '))}</dd>` : ''}</dl>
    <label class="nota-ed"><span>Nota${ST.lugar ? ' en «' + esc(ST.lugar) + '»' : ''}</span><textarea id="notatxt" rows="2" maxlength="300" placeholder="Ej.: cámara del portón, cambiada en marzo">${esc(r.nota || '')}</textarea><button class="btn" data-nota>Guardar nota</button></label>
    <div class="acc">${webs.map(p => `<button class="btn" data-web="${p}">Abrir página${webs.length > 1 ? ' :' + p : ''}</button>`).join('')}${rtsp ? '<button class="btn" data-rtsp title="Abre el video en el reproductor de la compu (VLC, por ejemplo)">Ver video (RTSP)</button>' : ''}${(r.puertos || []).includes(3389) && !CEL ? '<button class="btn" data-rdp>Escritorio remoto</button>' : ''}
      <button class="btn" data-copia="${esc(r.ip)}">Copiar IP</button>${r.mac ? `<button class="btn" data-copia="${esc(r.mac)}">Copiar MAC</button>${r.otra || r.tipo === 'camara' ? '' : `<button class="btn" data-wol="${esc(r.mac)}" title="Necesita Wake-on-LAN activado en la placa">Encender</button>`}` : ''}${r.swip ? `<button class="btn" data-boca="${esc(r.swip)}|${r.puertoN}">Ver en el switch</button>` : ''}</div>`; }
// dónde está enchufado (VLAN, switch y boca), en la fila (corto) o en la ficha
function donde(r, corto) { if (!r.vlan && !r.puerto) return '';
  const vl = (ST.topo && ST.topo.vlans) || [], v = vl.find(x => x.id === r.vlan), c = V ? V.colorVLAN(r.vlan, vl) : 'var(--accent)';
  const tv = r.vlan ? `<span class="vlan" style="--vc:${c}">VLAN ${r.vlan}${v && v.nombre && !corto ? ' · ' + esc(v.nombre) : ''}</span>` : '';
  if (corto) return `<span class="donde">${tv}${r.puerto ? `<span class="mono">${esc(r.sw)} · ${esc(r.puerto)}</span>` : ''}</span>`;
  return `<div class="fi-donde"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 7h14v10h-4v2H9v-2H5z"/><path d="M8.5 10v2M11 10v2M13 10v2M15.5 10v2"/></svg><div>${r.puerto ? `<b>Boca ${r.puertoN} · ${esc(r.puerto)}</b> de <b>${esc(r.sw)}</b>` : '<b>Sin boca conocida</b>'}<span class="fi-dl">${tv}${r.poe === 'da' ? '<span class="poe">PoE</span>' : ''}</span></div></div>`; }
// las vistas: lista (la tabla), tarjetas y red (la de red.js)
function vistas(F) { const v = V ? ST.ver : 'lista';
  document.querySelectorAll('.vistas [data-vista]').forEach(b => { b.setAttribute('aria-selected', String(b.dataset.vista === v)); if (b.dataset.vista !== 'lista') b.hidden = !V; });
  $('.tabla-caja').hidden = v !== 'lista'; $('#tarjetas').hidden = v !== 'tarjetas'; $('#vred').hidden = v !== 'red';
  if (v === 'tarjetas') $('#tarjetas').innerHTML = F.map(r => `<article class="tj${ST.sel === kDe(r) ? ' sel' : ''}${r._nuevo ? ' entra' : ''}${r.falta ? ' falta' : ''}" data-k="${esc(kDe(r))}" tabindex="0">
      <div class="tj-fig">${V.figura(r)}</div>
      <div class="tj-c">${V.htmlMarca(r)}<b>${esc(r.nombre || r.modelo || r.web || TIPN[r.tipo])}</b><span class="mono">${esc(r.ip)}</span>${r.web && (r.nombre || r.modelo) || r.icono ? `<span class="sub">${r.icono ? `<img class="tj-fav" src="${esc(r.icono)}" alt="">` : ''}${esc(r.web && (r.nombre || r.modelo) ? r.web : 'Su página')}</span>` : ''}
      <span class="tj-chips">${V.htmlChips(r, 4)}</span>${donde(r, true)}${etiquetas(r) ? `<span class="ets">${etiquetas(r)}</span>` : ''}</div></article>`).join('') || `<p class="muted">${ST.corre ? 'Buscando…' : 'Nada con ese filtro.'}</p>`;
  if (v === 'red' && typeof pintarRed === 'function') pintarRed(F); }
const fechaC = s => { if (!s) return ''; const d = new Date(s); return isNaN(d) ? s : d.toLocaleString('es-UY', { day: 'numeric', month: 'numeric', year: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }); };   // la hora siempre en 24 horas

async function escanear(solo) {
  if (ST.corre) { ST.corre.abort(); return; }
  const red = $('#red').value.trim(); if (!red && !solo) { $('#red').focus(); return; }
  Object.assign(ST, { filas: [], vistos: new Set(), total: 0, hechos: 0, fin: '', sel: null, cambios: null, est: '', anuncios: 0 }); const ac = new AbortController(); ST.corre = ac; pintar();
  let buf = '';
  try { const r = await fetch('/api/escanear', { method: 'POST', headers: { 'X-Ondi-UI': TOKEN, 'Content-Type': 'application/json' }, body: JSON.stringify(solo ? { solo: true, lugar: ST.lugar } : { red, puertos: $('#servicios').checked, lugar: ST.lugar }), signal: ac.signal });
    if (!r.ok) { let e = ''; try { e = (await r.json()).error; } catch (_) {} throw new Error(e || 'Error ' + r.status); }
    const rd = r.body.getReader(), td = new TextDecoder();
    for (;;) { const { value, done } = await rd.read(); if (done) break; buf += td.decode(value, { stream: true }); let i, cambio = false;
      while ((i = buf.indexOf('\n')) >= 0) { const ln = buf.slice(0, i); buf = buf.slice(i + 1); if (!ln) continue; const o = JSON.parse(ln); cambio = true;
        if (o.t === 'inicio') ST.total = o.total; else if (o.t === 'avance') ST.hechos = o.hechos; else if (o.t === 'visto') ST.vistos.add(o.ip);
        else if (o.t === 'anuncio') ST.anuncios++;
        else if (o.t === 'equipo') { o._nuevo = true; ST.filas.push(o); } else if (o.t === 'fin') { ST.cambios = o.cambios || null; ST.topo = o.topologia || ST.topo; ST.fin = `${o.encontrados} equipos en ${String(o.seg).replace('.', ',')} s · ${solo ? 'cámaras y equipos que se anuncian' : red} · ${new Date().toLocaleString('es-UY', { hourCycle: 'h23' })}`; } }
      if (cambio) pintar(); } }
  catch (e) { ST.fin = e.name === 'AbortError' ? 'Escaneo cortado.' : e.message; if (e.name !== 'AbortError') toast(e.message); }
  ST.corre = null; pintar(); }

function csv() { if (ST.ver === 'red' && ST.topo && typeof csvBocas === 'function') return guardarTexto(csvBocas(), 'ondi-scanner-bocas-');
  const estTxt = r => EST.filter(x => x[2](r)).map(x => x[1]).join(', ');
  const L = [['IP', 'Nombre', 'Qué es', 'Fabricante', 'Modelo', 'Serie', 'MAC', 'Página', 'Servicios', 'Respuesta (ms)', 'Estado', 'Nota', 'VLAN', 'Switch', 'Boca']].concat(ST.filas.map(r => [r.ip, r.nombre, TIPN[r.tipo], r.fab, r.modelo, r.serie, r.mac, r.web, (r.puertos || []).join(' '), r.ms == null ? '' : Math.round(r.ms), estTxt(r), r.nota, r.vlan || '', r.sw || '', r.puerto || '']));
  guardarTexto(L, 'ondi-scanner-'); }
function guardarTexto(L, pre) { const txt = '\ufeff' + L.map(f => f.map(x => '"' + String(x == null ? '' : x).replace(/"/g, '""') + '"').join(';')).join('\r\n'), nom = pre + new Date().toISOString().slice(0, 16).replace(/[T:]/g, '-') + '.csv';
  if (APP) { APP.postMessage({ guardar: nom, texto: txt }); return; } // la app de Mac abre «Guardar como»
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([txt], { type: 'text/csv' })); a.download = nom; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 3000); }

$('#form').addEventListener('submit', e => { e.preventDefault(); escanear(); });
$('#cambios').addEventListener('click', e => { const b = e.target.closest('[data-est]'); if (b) { ST.est = ST.est === b.dataset.est ? '' : b.dataset.est; pintar(); return; }
  if (e.target.id === 'upsell') { e.preventDefault(); $('#probar').click(); } });
$('#ir2').addEventListener('click', () => escanear());
$('#camaras').addEventListener('click', () => escanear(true));
$('#csv').addEventListener('click', csv);
$('#buscar').addEventListener('input', e => { ST.q = e.target.value; pintar(); });
$('#mias').addEventListener('click', e => { const b = e.target.closest('[data-red]'); if (b) { $('#red').value = b.dataset.red; $('#red').focus(); } });
$('#tipos').addEventListener('click', e => { const b = e.target.closest('[data-tipo]'); if (b) { ST.filtro = b.dataset.tipo; pintar(); } });
document.querySelector('thead').addEventListener('click', e => { const th = e.target.closest('th[data-o]'); if (!th) return; if (ST.orden === th.dataset.o) ST.inv = !ST.inv; else { ST.orden = th.dataset.o; ST.inv = false; } pintar(); });
function ponerVista(v) { ST.ver = v; try { localStorage.setItem('ondi.scanner.vista', v); } catch (e) {} pintar(); }
document.querySelector('.vistas').addEventListener('click', e => { const b = e.target.closest('[data-vista]'); if (b) ponerVista(b.dataset.vista); });
$('#tarjetas').addEventListener('click', e => { const t = e.target.closest('.tj[data-k]'); if (!t) return; ST.sel = ST.sel === t.dataset.k ? null : t.dataset.k; pintar(); });
$('#tarjetas').addEventListener('keydown', e => { const t = e.target.closest('.tj[data-k]'); if (t && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); t.click(); } });
$('#filas').addEventListener('click', e => { const tr = e.target.closest('tr[data-k]'); if (!tr) return; ST.sel = ST.sel === tr.dataset.k ? null : tr.dataset.k; pintar(); });
$('#detalle').addEventListener('click', async e => { const b = e.target.closest('button'); if (!b) return; const r = ST.filas.find(x => kDe(x) === ST.sel);
  if (b.hasAttribute('data-nota')) { e.preventDefault(); const t = $('#notatxt').value.trim(), clave = r.mac || r.ip;
    const x = await api('/api/lugares', { accion: 'nota', lugar: ST.lugar, clave, texto: t }); if (!x.ok) { toast('No se pudo guardar la nota'); return; }
    ST.filas.forEach(f => { if ((f.mac || f.ip) === clave) f.nota = t; }); $('#notatxt').blur(); toast(t ? 'Nota guardada' : 'Nota borrada'); pintar(); return; }
  if (b.hasAttribute('data-cerrar')) { ST.sel = null; pintar(); return; }
  if (b.dataset.web) { const p = +b.dataset.web; if (CEL) { window.open(((p === 443 || p === 8443) ? 'https' : 'http') + '://' + r.ip + (p !== 80 && p !== 443 ? ':' + p : '') + '/', '_blank', 'noopener'); } else api('/api/abrir', { que: 'web', ip: r.ip, puerto: p }); }
  if (b.hasAttribute('data-rdp')) api('/api/abrir', { que: 'rdp', ip: r.ip });
  if (b.hasAttribute('data-rtsp')) { api('/api/abrir', { que: 'rtsp', ip: r.ip, puerto: 554 }); toast('Se abre en el reproductor de video de la compu (si tiene uno, como VLC).'); }
  if (b.dataset.boca) { const [ip, n] = b.dataset.boca.split('|'); ST.boca = { ip, n: +n }; ST.vlanF = 0; ponerVista('red'); setTimeout(() => { const x = document.querySelector(`.vr-sw[data-ip="${ip}"]`); if (x) x.scrollIntoView({ block: 'center', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }); }, 30); }
  if (b.dataset.copia) { try { if (APP) APP.postMessage({ copiar: b.dataset.copia }); else if (navigator.clipboard && window.isSecureContext) await navigator.clipboard.writeText(b.dataset.copia); else copiarViejo(b.dataset.copia); toast('Copiado: ' + b.dataset.copia); } catch (_) { toast(b.dataset.copia); } }
  if (b.dataset.wol) { const x = await api('/api/wol', { mac: b.dataset.wol }); toast(x.ok ? 'Señal de encendido enviada a ' + b.dataset.wol : 'No se pudo enviar'); } });
$('#ondiweb').addEventListener('click', () => { const p = $('#pop'); p.hidden = !p.hidden; $('#ondiweb').setAttribute('aria-expanded', String(!p.hidden)); });
document.addEventListener('click', e => { if (!$('#pop').hidden && !e.target.closest('#pop,#ondiweb')) { $('#pop').hidden = true; $('#ondiweb').setAttribute('aria-expanded', 'false'); } });
document.addEventListener('keydown', e => { if (e.key === 'Escape') { $('#pop').hidden = true; $('#celpop').hidden = true; $('#redpop').hidden = true; $('#redbtn').setAttribute('aria-expanded', 'false'); $('#lugpop').hidden = true; $('#infpop').hidden = true; if (ST.sel) { ST.sel = null; pintar(); } } });
$('#probar').addEventListener('click', () => { if (CEL) window.open('https://unitytech.uy/ondi/?desde=scanner', '_blank', 'noopener'); else api('/api/abrir', { que: 'ondi', ip: '127.0.0.1' }); });

// en el teléfono la página no es «segura» (http en la red del lugar) y no hay portapapeles moderno
function copiarViejo(t) { const x = document.createElement('textarea'); x.value = t; x.setAttribute('readonly', ''); x.style.cssText = 'position:fixed;opacity:0;top:0'; document.body.appendChild(x); x.select(); x.setSelectionRange(0, t.length); const ok = document.execCommand('copy'); x.remove(); if (!ok) throw new Error('no'); }

// ----- lugares (cliente o sitio con su red) -----
async function cargarLugares() { try { ST.lugares = await (await api('/api/lugares')).json() || []; } catch (e) { ST.lugares = []; } lugaresPintar(); }
function lugaresPintar() { const s = $('#lugar'), L = ST.lugares;
  s.innerHTML = '<option value="">Sin lugar</option>' + L.map(l => `<option value="${esc(l.nombre)}">${esc(l.nombre)}</option>`).join('') + (ST.lugar && !L.some(l => l.nombre === ST.lugar) ? `<option value="${esc(ST.lugar)}">${esc(ST.lugar)}</option>` : '') + '<option value="__nuevo">Guardar esta red como lugar…</option>' + (ST.lugar ? '<option value="__editar">Cambiar o borrar este lugar…</option>' : '');
  s.value = ST.lugar; }
function lugPop(editar) { const p = $('#lugpop'); p.hidden = false; $('#lugtit').textContent = editar ? 'Lugar «' + ST.lugar + '»' : 'Guardar esta red como lugar'; $('#lugnom').value = editar ? ST.lugar : ''; $('#lugborrar').hidden = !editar; p.dataset.editar = editar ? '1' : ''; $('#lugnom').focus(); }
$('#lugar').addEventListener('change', e => { const v = e.target.value;
  if (v === '__nuevo' || v === '__editar') { e.target.value = ST.lugar; lugPop(v === '__editar'); return; }
  ST.lugar = v; const l = ST.lugares.find(x => x.nombre === v); if (l && l.red) $('#red').value = l.red; lugaresPintar(); });
$('#lugform').addEventListener('submit', async e => { e.preventDefault(); const nombre = $('#lugnom').value.trim(), red = $('#red').value.trim(); if (!nombre) return;
  if (!red) { toast('Primero poné la red de este lugar'); $('#red').focus(); return; }
  const r = await api('/api/lugares', { accion: 'guardar', nombre, red }), d = await r.json(); if (d.error) { toast(d.error); return; }
  ST.lugar = nombre; $('#lugpop').hidden = true; await cargarLugares(); toast('Lugar guardado: ' + nombre); });
$('#lugborrar').addEventListener('click', async () => { const b = $('#lugborrar'); if (b.dataset.ok !== '1') { b.dataset.ok = '1'; b.textContent = '¿Seguro? Se borran sus notas. Tocá de nuevo'; return; }
  b.dataset.ok = ''; b.textContent = 'Borrar este lugar'; await api('/api/lugares', { accion: 'borrar', nombre: ST.lugar }); ST.lugar = ''; $('#lugpop').hidden = true; await cargarLugares(); toast('Lugar borrado'); });

// ----- importar una lista (TXT o CSV): una IP, rango o red por línea, y lo que siga es el comentario -----
$('#importar').addEventListener('click', () => $('#archivo').click());
$('#archivo').addEventListener('change', async e => { const f = e.target.files[0]; e.target.value = ''; if (!f) return;
  if (f.size > 2e6) { toast('El archivo es muy grande'); return; }
  const txt = await f.text(), dirs = [], notas = {};
  for (const ln of txt.split(/\r?\n/)) { const m = /^\s*"?((?:\d{1,3}\.){3}\d{1,3}(?:\/\d{1,2}|-(?:(?:\d{1,3}\.){3})?\d{1,3})?)"?\s*(?:[;,\t]\s*"?(.*?)"?\s*)?$/.exec(ln); if (!m) continue;
    dirs.push(m[1]); if (m[2] && !/[\/-]/.test(m[1])) notas[m[1]] = m[2].replace(/"\s*[;,\t]\s*"/g, ' · ').slice(0, 300); }
  if (!dirs.length) { toast('No encontré direcciones IP en ese archivo'); return; }
  $('#red').value = [...new Set(dirs)].join(', ');
  const n = Object.keys(notas).length; if (n) await api('/api/lugares', { accion: 'notas', lugar: ST.lugar, notas }).catch(() => {});
  toast(`Importadas ${dirs.length} direcciones${n ? `, ${n} con comentario` : ''}. Tocá Escanear.`); });

// ----- copiar todas las IPs de lo que se ve -----
$('#copiar').addEventListener('click', async () => { const ips = [...new Set((ST.vista || ST.filas).filter(r => !r.falta).map(r => r.ip))].join('\n'); if (!ips) return;
  try { if (APP) APP.postMessage({ copiar: ips }); else if (navigator.clipboard && window.isSecureContext) await navigator.clipboard.writeText(ips); else copiarViejo(ips); toast(`Copiadas ${ips.split('\n').length} IPs`); } catch (_) { toast('No se pudo copiar'); } });

// ----- informe para el cliente -----
let MARCA = null;
async function infAbrir() { const p = $('#infpop'); p.hidden = !p.hidden; if (p.hidden) return; $('#infcli').value = ST.lugar || '';
  try { MARCA = await (await api('/api/marca')).json(); } catch (e) { MARCA = {}; } $('#infemp').value = MARCA.empresa || ''; $('#infcon').value = MARCA.contacto || ''; infLogo(); }
function infLogo() { const i = $('#inflogo'); i.hidden = !MARCA.logo; if (MARCA.logo) i.src = MARCA.logo; $('#inflogox').hidden = !MARCA.logo; $('#inflogob').textContent = MARCA.logo ? 'Cambiar' : 'Elegir imagen'; }
$('#informe').addEventListener('click', infAbrir);
$('#inflogob').addEventListener('click', () => $('#inflogof').click());
$('#inflogox').addEventListener('click', () => { MARCA.logo = ''; infLogo(); });
$('#inflogof').addEventListener('change', async e => { const f = e.target.files[0]; e.target.value = ''; if (!f) return;
  const img = new Image(); img.src = URL.createObjectURL(f); try { await img.decode(); } catch (_) { toast('Esa imagen no se pudo abrir'); return; }
  const k = Math.min(1, 480 / img.width, 200 / img.height), c = document.createElement('canvas'); c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
  c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); MARCA.logo = c.toDataURL('image/png'); URL.revokeObjectURL(img.src); infLogo(); });
$('#infform').addEventListener('submit', async e => { e.preventDefault(); if (!ST.filas.length) { toast('Primero escaneá una red'); return; }
  const m = { empresa: $('#infemp').value.trim(), contacto: $('#infcon').value.trim(), logo: MARCA.logo || '' };
  const g = await (await api('/api/marca', m)).json().catch(() => ({})); if (g.error) { toast(g.error); return; }
  const d = await (await api('/api/informe', { cliente: $('#infcli').value.trim(), abrir: !CEL })).json();
  $('#infpop').hidden = true; if (CEL) window.open(d.url, '_blank'); else toast(d.ventana ? 'Se abrió el informe en otra ventana: ahí lo guardás en PDF' : 'Se abrió el informe en el navegador: ahí lo guardás en PDF'); });

// ----- Mandar a Ondi: Ondi web trae este escaneo (con el código de emparejado) -----
$('#aondi').addEventListener('click', () => { if (!ST.filas.length) { toast('Primero escaneá una red'); return; } api('/api/abrir', { que: 'ondi-traer', ip: '127.0.0.1' }); toast('Se abrió Ondi: entrá a tu cuenta, poné el código de «Ondi web» si te lo pide y tocá «Traer de Ondi Scanner»'); });
if (CEL) $('#aondi').hidden = true;
document.addEventListener('click', e => { for (const [p, b] of [['#lugpop', '#lugar'], ['#infpop', '#informe']]) if (!$(p).hidden && !e.target.closest(p + ',' + b) && !e.target.closest('#inflogof,#archivo')) $(p).hidden = true; });

// aviso de versión nueva: no baja nada solo; lleva a la página de descarga
$('#nuevab').addEventListener('click', () => api('/api/abrir', { que: 'bajar', ip: '127.0.0.1' }));
$('#nuevax').addEventListener('click', () => { estado.sinAviso = true; $('#nueva').hidden = true; });
$('#nuevano').addEventListener('click', async () => { estado.sinAviso = true; $('#nueva').hidden = true; await api('/api/abrir', { que: 'sin-avisos', ip: '127.0.0.1' }).catch(() => {}); toast('Listo: no te avisamos más de versiones nuevas.'); });

// «Usar desde el celular» (solo en la compu)
const hace = s => s < 60 ? 'recién' : s < 3600 ? 'hace ' + Math.round(s / 60) + ' min' : 'hace más de una hora';
function celPintar(c) { if (!c) return; $('#celdot').classList.toggle('ok', !!c.on); $('#celoff').hidden = !!c.on; $('#celsi').hidden = !c.on; if (!c.on) return;
  if (celPintar.url !== c.url) { celPintar.url = c.url; $('#celqr').innerHTML = typeof qrSvg === 'function' ? qrSvg(c.url, 200) : ''; }
  $('#celurl').textContent = (c.corta || [])[0] || ''; $('#celcod').textContent = c.codigo || '';
  $('#celest').textContent = (c.usado >= 0 ? 'El teléfono lo usó ' + hace(c.usado) + '. ' : 'Todavía no entró ningún teléfono. ') + 'Se apaga solo a los 30 minutos sin uso.' + ((c.corta || []).length > 1 ? ' Otras direcciones de esta compu: ' + c.corta.slice(1).join(', ') : ''); }
async function celPedir(on) { $('#celerr').hidden = true; try { const r = await api('/api/celular', { on }), d = await r.json(); if (d.error) { $('#celerr').textContent = d.error; $('#celerr').hidden = false; } celPintar(d); } catch (e) { $('#celerr').textContent = 'No se pudo. Probá de nuevo.'; $('#celerr').hidden = false; } }
if (!CEL) { $('#celbtn').addEventListener('click', () => { const p = $('#celpop'); p.hidden = !p.hidden; $('#celbtn').setAttribute('aria-expanded', String(!p.hidden)); $('#pop').hidden = true; });
  $('#celon').addEventListener('click', () => celPedir(true)); $('#celoffb').addEventListener('click', () => celPedir(false));
  document.addEventListener('click', e => { if (!$('#celpop').hidden && !e.target.closest('#celpop,#celbtn')) { $('#celpop').hidden = true; $('#celbtn').setAttribute('aria-expanded', 'false'); } }); }
else { ['#salir', '#ondiweb', '#celbtn', '#redbtn'].forEach(s => { const x = $(s); if (x) x.hidden = true; }); }
$('#salir').addEventListener('click', async () => { await api('/api/salir', {}).catch(() => {}); document.body.innerHTML = '<main style="display:grid;place-content:center;text-align:center;min-height:100vh"><h1 style="font-size:22px">Ondi Scanner se cerró</h1><p class="muted">Podés cerrar esta pestaña.</p></main>'; });
estado(); setInterval(estado, 5000);
api('/api/ultimo').then(r => r.json()).then(d => { if (d.equipos && d.equipos.length && !ST.filas.length) { ST.filas = d.equipos; ST.cambios = d.cambios || null; ST.topo = d.topologia || null; ST.lugar = d.lugar || ''; ST.fin = 'Último escaneo: ' + (d.lugar ? d.lugar + ' · ' : '') + (d.red || 'cámaras y equipos que se anuncian') + (d.fecha ? ' · ' + fechaC(d.fecha) : ''); if (d.red) $('#red').value = d.red; lugaresPintar(); pintar(); } }).catch(() => {});
cargarLugares();
pintar();
