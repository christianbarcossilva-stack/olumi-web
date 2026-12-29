// Ondi Scanner: la pantalla. Habla solo con el programa que corre en esta compu.
'use strict';
const APP = window.webkit && window.webkit.messageHandlers && window.webkit.messageHandlers.ondi || null; // dentro de la app de Mac
const TOKEN = document.querySelector('meta[name="ondi-ui"]').content;
const CEL = (document.querySelector('meta[name="ondi-modo"]') || {}).content === 'celular';   // la pantalla abierta desde el teléfono
if (CEL) document.documentElement.classList.add('celu');
const I = window.OndiIdioma, t = I.t, tS = I.tS;   // idiomas (traducir.js): t('texto en español', { n })
const $ = s => document.querySelector(s);
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const api = (p, body) => fetch(p, { method: body ? 'POST' : 'GET', headers: { 'X-Ondi-UI': TOKEN, 'Content-Type': 'application/json' }, body: body ? JSON.stringify(body) : undefined });
I.traducirDOM(document.body);
const V = window.OndiVisual || null;   // los dibujos de cada equipo y el frente del switch (ondi/herr/escaneo/visual.js)
const TIPN = { camara: 'Cámara o grabador', router: 'Router', ap: 'Access point', switch: 'Switch', impresora: 'Impresora', pc: 'Computadora', nas: 'Almacenamiento (NAS)', iot: 'Equipo IoT', movil: 'Celular o tablet', otro: 'Otro' };
const TIPP = { camara: 'Cámaras', router: 'Routers', ap: 'Access points', switch: 'Switches', impresora: 'Impresoras', pc: 'Compus', nas: 'NAS', iot: 'IoT', movil: 'Celulares', otro: 'Otros' };
// el nombre corto de lo que es (la forma de la cámara, grabador…): el de la lista, la ficha y las tarjetas
// (1.7.2: un celular que se reconoció solo por la MAC privada es «probable»; con puertos abiertos puede ser una compu)
const formaDe = r => r.tipo === 'camara' ? (V.tipoV(r) === 'grabador' ? 'grabador' : V.forma(r)) : r.tipo === 'movil' && V.tablet(r) ? 'tablet' : r.tipo;
const queEs = r => r.tipo === 'movil' && r.prob ? ((r.puertos || []).length ? t('Celular o compu') : t('Probablemente un celular')) : t((V && V.nombreForma[formaDe(r)]) || TIPN[r.tipo] || 'Otro');
const ST = { filas: [], vistos: new Set(), total: 0, hechos: 0, corre: null, filtro: '', q: '', orden: 'ip', inv: false, sel: null, lugar: '', lugares: [], cambios: null, est: '', rv: '', rvRed: null, revision: null, anuncios: 0, ver: (() => { try { return localStorage.getItem('ondi.scanner.vista') || 'lista'; } catch (e) { return 'lista'; } })(), topo: null, boca: null, vlanF: 0, redes: [] };
// estados de una fila (desde la 1.3): sirven de filtro y de etiqueta. Desde la 1.7, lo que hay que revisar (IP repetida,
// otra red, sin activar, Telnet…) va en la revisión de la obra, con su semáforo
// 1.7.2: «Solo a nivel de red»: no contestan el ping ni los puertos, pero están (ARP o Bonjour): celulares bloqueados
const EST = [['nuevo', 'Nuevos', r => r.nuevo], ['cambio', 'Cambiaron de IP', r => !!r.antes], ['falta', 'Ya no responden', r => r.falta], ['red', 'Solo a nivel de red', r => r.soloRed && !r.falta]];
const SOLORED = () => t('No contesta el ping ni tiene puertos abiertos, pero está conectado: contesta a nivel de red (ARP o Bonjour). Es normal en celulares y tablets con la pantalla bloqueada.');
const kDe = r => r.k || r.ip;
// ----- 1.7: la revisión de la obra (revision.go, solo lectura): el semáforo de cada equipo, sus avisos y la red -----
const AVT = (window.__ondi && window.__ondi.avisos) || {};   // id → [título, por qué, qué hacer], en español
const SEMN = { r: 'Crítico', a: 'Para revisar', v: 'Bien' };
const GRUPO = { repetida_router: 'repetida', fabrica_otra: 'fabrica' };   // mismo título, un solo filtro
// los escaneos de antes de la 1.7 no traen avisos: se arman con lo que sí traen
const avisos = r => r.falta ? [] : r.avisos || [r.repetida && { id: 'repetida', n: 'r', p: { ip: r.ip } }, r.activa === false && { id: 'sinactivar', n: 'r' }, (r.puertos || []).includes(23) && { id: 'telnet', n: 'r' }, (r.puertos || []).includes(21) && { id: 'ftp', n: 'a' }, r.otra && { id: 'otra', n: 'a', p: { ip: r.ip } }].filter(Boolean);
const semDe = r => r.falta ? '' : r.sem || (avisos(r).some(a => a.n === 'r') ? 'r' : avisos(r).length ? 'a' : 'v');
const txtAv = a => (AVT[a.id] || [a.id, '', '']).map(s => s ? t(s, Object.assign({}, a.p, a.p && a.p.r ? { r: t(a.p.r) } : {})) : '');
const porNivel = L => L.slice().sort((a, b) => (a.n === 'r' ? 0 : 1) - (b.n === 'r' ? 0 : 1));
const led = (s, tit) => s ? `<i class="led ${s}" role="img" aria-label="${esc(tit || t(SEMN[s]))}"${tit ? ` title="${esc(tit)}"` : ''}></i>` : '';
const etiquetas = (r, max) => { const A = porNivel(avisos(r)), m = max || A.length;
  return (r.falta ? `<span class="et gris">${t('Ya no responde')}</span>` : '') + (r.soloRed && !r.falta ? `<span class="et gris" title="${esc(SOLORED())}">${t('Solo a nivel de red')}</span>` : '') + (r.nuevo ? `<span class="et nuevo">${t('Nuevo')}</span>` : '') + (r.antes ? `<span class="et ama">${t('Antes {ip}', { ip: esc(r.antes) })}</span>` : '')
    + A.slice(0, m).map(a => `<span class="et ${a.n === 'r' ? 'roja' : 'ama'}" title="${esc(txtAv(a)[1])}">${esc(txtAv(a)[0])}</span>`).join('') + (A.length > m ? `<span class="et gris" title="${esc(A.slice(m).map(a => txtAv(a)[0]).join(' · '))}">+${A.length - m}</span>` : ''); };
// los servicios con su nombre («RTSP», «SDK Dahua»…): en la lista sin el puerto, en la ficha con el puerto
const servN = p => (V && V.servicio(p)) || String(p);
const ICO = { wifi: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2.5 9a14 14 0 0 1 19 0M5.5 12.5a9.5 9.5 0 0 1 13 0M8.6 16a5 5 0 0 1 6.8 0"/><circle cx="12" cy="19.3" r=".9"/></svg>', cable: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 3h10v7l-2 2v3H9v-3l-2-2z"/><path d="M10 3v3M14 3v3M12 15v6"/></svg>', ping: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2 12h4l2-5 4 11 3-8 2 2h5"/></svg>' };

function toast(m) { const x = $('#toast'); x.textContent = m; x.hidden = false; clearTimeout(toast.t); toast.t = setTimeout(() => { x.hidden = true; }, 3200); }
const ipNum = ip => ip.split('.').reduce((a, b) => a * 256 + +b, 0);
const fechaC = s => s ? I.fecha(s, true) || s : '';   // la hora siempre en 24 horas

// ----- las redes de esta compu: arranca en la de la placa por donde sale (wifi o cable), con su máscara de verdad -----
function redesPintar() { const R = ST.redes, v = $('#red').value.trim();
  if (!R.length) { $('#mias').innerHTML = `<span class="muted sin-red">${t('Esta compu no está conectada a ninguna red.')}</span>`; return; }
  $('#mias').innerHTML = R.map(x => { const nom = x.wifi ? (x.ssid ? x.ssid : 'Wi-Fi') : t('Cable');
    const tit = t('Esta compu es {ip} · máscara {m} (/{p}) · placa {placa}', { ip: x.ip, m: x.mascara || '', p: x.prefijo || '', placa: x.placa }) + (x.entera ? '. ' + t('La red entera es {e}: se recorre la parte de esta compu.', { e: x.entera }) : '');
    return `<button type="button" data-red="${esc(x.red)}" aria-pressed="${v === x.red}" title="${esc(tit)}" class="${x.activa ? 'activa' : ''}">${x.wifi ? ICO.wifi : ICO.cable}<span class="rn">${esc(nom)}</span><span class="mono">${esc(x.red)}</span></button>`
      + (x.entera && x.prefijo >= 20 ? `<button type="button" data-red="${esc(x.entera)}" aria-pressed="${v === x.entera}" title="${esc(t('Toda la red ({n} direcciones)', { n: I.num(2 ** (32 - x.prefijo) - 2) }))}"><span class="rn">${t('Toda')}</span><span class="mono">${esc(x.entera)}</span></button>` : ''); }).join(''); }
async function estado() {
  try { const r = await api('/api/estado'), d = await r.json();
    if (r.status === 403 && CEL) { location.reload(); return; }   // se apagó «Usar desde el celular» en la compu
    if (d.canal && !estado.canal) { estado.canal = 1; $('#canal').textContent = ' · ' + t(d.canal); document.title += ' (' + t(d.canal) + ')'; $('#apprueba').hidden = d.canal !== 'prueba'; }
    if (!CEL) { $('#codigo').textContent = d.codigo; $('#ondiweb .dot').classList.toggle('ok', d.ondi); celPintar(d.cel); $('#nuevat').textContent = d.nueva ? t('Hay una versión nueva de Ondi Scanner: {v}. Tenés la {a}.', { v: d.nueva, a: d.version }) : ''; $('#nueva').hidden = !d.nueva || estado.sinAviso; }
    $('#ondiest').textContent = d.ondi ? t('Ondi web está conectado ahora.') : t('Ondi web todavía no se conectó.');
    const R = d.redes || [], antes = JSON.stringify(ST.redes); ST.redes = R;
    if (!estado.listo) { estado.listo = true; if (!$('#red').value && R[0]) $('#red').value = R[0].red; }
    if (antes !== JSON.stringify(R)) redesPintar(); }
  catch (e) { /* el programa se cerró */ } }

// ----- buscar en todo: cada palabra tiene que estar en algún dato del equipo; lo encontrado se marca -----
// la única marca que es un texto y no un nombre
const fabDe = r => /^MAC privada/.test(r.fab || '') ? t('MAC privada (celular o compu)') : r.fab;
const textoDe = r => [r.ip, r.nombre, r.web, fabDe(r), r.modelo, r.modeloId, (r.bonjour || []).join(' '), r.mac, (r.mac || '').replace(/[:-]/g, ''), r.nota, queEs(r), t(TIPN[r.tipo] || ''), r.vlan ? 'vlan ' + r.vlan + ' ' : '', r.sw, r.puerto, r.serie, (r.puertos || []).map(p => servN(p) + ' ' + p).join(' '), etiquetas(r).replace(/<[^>]+>/g, ' ')].join(' ').toLowerCase();
const palabras = () => ST.q.toLowerCase().replace(/\bvlan\s+(\d+)/g, 'vlan\u0001$1').split(/\s+/).filter(Boolean).map(x => x.replace('\u0001', ' '));   // «vlan 40» va junto
function marcar(s, P) { s = String(s == null ? '' : s); if (!P.length || !s) return esc(s); const l = s.toLowerCase(), on = new Array(s.length).fill(false);
  for (const p of P) { let i = 0; while ((i = l.indexOf(p, i)) >= 0) { for (let j = i; j < i + p.length; j++) on[j] = true; i += p.length; } }
  let o = '', a = false; for (let i = 0; i < s.length; i++) { if (on[i] !== a) { o += on[i] ? '<mark>' : '</mark>'; a = on[i]; } o += esc(s[i]); } return o + (a ? '</mark>' : ''); }

function pintar() {
  const P = palabras(), cuenta = {};
  for (const r of ST.filas) cuenta[r.tipo] = (cuenta[r.tipo] || 0) + 1;
  $('#tipos').innerHTML = `<button data-tipo="" aria-pressed="${!ST.filtro}">${t('Todos')} <b>${ST.filas.length}</b></button>` + Object.keys(TIPN).filter(k => cuenta[k]).map(k => `<button data-tipo="${k}" aria-pressed="${ST.filtro === k}">${V ? V.mini({ tipo: k }) : ''}${t(TIPP[k])} <b>${cuenta[k]}</b></button>`).join('');
  const fE = (EST.find(x => x[0] === ST.est) || [])[2], fR = !ST.rv ? null : ST.rv.length === 1 ? r => semDe(r) === ST.rv : r => avisos(r).some(a => 'g:' + (GRUPO[a.id] || a.id) === ST.rv);
  const F = ST.filas.filter(r => (!ST.filtro || r.tipo === ST.filtro) && (!fE || fE(r)) && (!fR || fR(r)) && (!P.length || (h => P.every(p => h.includes(p)))(r._h || (r._h = textoDe(r)))));
  ST.vista = F;
  const C = ST.cambios, nE = EST.map(([k, n, f]) => [k, n, ST.filas.filter(f).length]).filter(x => x[2]);
  $('#cambios').hidden = !ST.filas.length || ST.corre || (!nE.length && !(C && C.antes));
  $('#cambios').innerHTML = (C && C.antes ? `<span class="muted">${esc((C.nuevos + C.cambioIP + C.faltan ? (ST.lugar ? t('Comparado con el escaneo del {f} en «{l}».', { f: fechaC(C.antes), l: ST.lugar }) : t('Comparado con el escaneo del {f}.', { f: fechaC(C.antes) })) : (ST.lugar ? t('Sin cambios desde el escaneo del {f} en «{l}».', { f: fechaC(C.antes), l: ST.lugar }) : t('Sin cambios desde el escaneo del {f}.', { f: fechaC(C.antes) }))))}</span>` : '')
    + nE.map(([k, n, c]) => `<button data-est="${k}" aria-pressed="${ST.est === k}" class="e-${k}">${t(n)} <b>${c}</b></button>`).join('')
    + (C && C.faltan ? `<span class="upsell">${t('¿Querés que te avise solo cuando algo se cae?')} <a href="#" id="upsell">${t('Ondi lo vigila todo el día')}</a></span>` : '');
  const k = ST.orden, s = ST.inv ? -1 : 1, txt = x => String(x || '~');
  const clave = { sem: r => ({ r: 0, a: 1, v: 2 })[semDe(r)] ?? 3, tipo: r => queEs(r), vlan: r => (r.vlan || 1e5) * 1e4 + (r.puertoN || 0), serv: r => -(r.puertos || []).length, nombre: r => r.nombre || r.web || r.modelo, fab: r => [fabDe(r), r.modelo].join(' ') }[k];
  F.sort((a, b) => s * (k === 'ip' ? ipNum(a.ip) - ipNum(b.ip) : k === 'ms' ? (a.ms ?? 1e9) - (b.ms ?? 1e9) : k === 'vlan' || k === 'serv' || k === 'sem' ? clave(a) - clave(b) : txt(clave ? clave(a) : a[k]).localeCompare(txt(clave ? clave(b) : b[k]), I.idioma, { numeric: true })) || ipNum(a.ip) - ipNum(b.ip));
  document.querySelectorAll('th[data-o]').forEach(th => { const on = th.dataset.o === k; th.classList.toggle('on', on); th.classList.toggle('inv', on && ST.inv); th.setAttribute('aria-sort', on ? (ST.inv ? 'descending' : 'ascending') : 'none'); });
  const conVlan = ST.filas.some(r => r.vlan || r.puerto); $('.tabla').classList.toggle('sin-vlan', !conVlan);
  if (vista() === 'lista') $('#filas').innerHTML = F.map(r => fila(r, P)).join('') || `<tr class="vacia"><td colspan="10" class="muted">${ST.corre ? t('Buscando…') : sinNada(P)}</td></tr>`;
  revPintar();
  $('#cuenta').textContent = P.length || ST.filtro || ST.est || ST.rv ? t('{n} de {m}', { n: F.length, m: ST.filas.length }) : '';
  vistas(F, P);
  ST.filas.forEach(r => { r._nuevo = false; });
  $('#res').hidden = !ST.filas.length && !ST.corre && !PING.ips.size; $('#vacio').hidden = !$('#res').hidden;
  $('#pie').textContent = ST.corre ? (ST.total ? t('Recorriendo {h} de {n} direcciones… {v} responden', { h: ST.hechos, n: ST.total, v: ST.vistos.size }) : t('Buscando cámaras y equipos que se anuncian…')) + (ST.anuncios ? ' · ' + t('{n} se anunciaron', { n: ST.anuncios }) : '') : ST.fin || '';
  $('#prog').hidden = !ST.corre; $('#prog i').style.width = (ST.total ? ST.hechos / ST.total * 100 : 0) + '%';
  const b = $('#ir'); b.classList.toggle('pri', !ST.corre); b.classList.toggle('para', !!ST.corre); b.querySelector('span').textContent = ST.corre ? t('Parar') : t('Escanear');
  detalle(); pingPintar(); }
// lo que se dice cuando no hay nada: si buscó una IP que no está, se le puede hacer ping igual
const esIP = s => /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.test(s) && s.split('.').every(x => +x < 256);
const sinNada = P => P.length === 1 && esIP(P[0]) ? `${t('{ip} no está en la lista.', { ip: esc(P[0]) })} <button class="btn chico" data-ping="${esc(P[0])}">${ICO.ping}${t('Hacerle ping')}</button>` : t('Nada con ese filtro.');
// una fila de la lista: una sola línea por equipo, con el ícono chico del tipo al principio
function fila(r, P) { const ky = esc(kDe(r)), nom = r.nombre || r.web || r.modelo || '', sv = (r.puertos || []).map(servN).filter((x, i, a) => a.indexOf(x) === i);
  return `<tr data-k="${ky}" class="${ST.sel === kDe(r) ? 'sel' : ''}${r._nuevo ? ' nuevo' : ''}${r.falta ? ' falta' : ''}" aria-selected="${ST.sel === kDe(r)}">`
    + `<td class="c-sem">${led(semDe(r), semDe(r) && t(SEMN[semDe(r)]) + (avisos(r).length ? ': ' + porNivel(avisos(r)).map(a => txtAv(a)[0]).join(' · ') : ''))}</td><td class="c-ico">${V ? V.mini(r) : ''}</td><td class="ip c-ip">${marcar(r.ip, P)}</td>`
    + `<td class="c-nom"><div class="nm"><span class="nom"><b>${nom ? marcar(nom, P) : '<span class="muted">—</span>'}</b>${r.nota ? `<span class="nota" title="${esc(r.nota)}">${marcar(r.nota, P)}</span>` : ''}</span>${etiquetas(r) ? `<span class="ets">${etiquetas(r, 1)}</span>` : ''}</div></td>`
    + `<td class="c-tipo">${esc(queEs(r))}</td><td class="c-fab"><div class="cel">${V && V.marca(r) ? V.htmlMarca(r) : r.fab ? `<span>${marcar(fabDe(r), P)}</span>` : ''}${r.modelo ? `<span class="sub">${marcar(r.modelo, P)}</span>` : !r.fab ? '<span class="muted">—</span>' : ''}</div></td>`
    + `<td class="mac c-mac">${r.mac ? marcar(r.mac, P) : '<span class="muted">—</span>'}</td><td class="c-vlan">${donde(r, true, P)}</td>`
    + `<td class="c-sv">${sv.slice(0, 3).map(x => `<span class="sv${(r.puertos || []).some(p => servN(p) === x && V && V.inseguroP(p)) ? ' ojo' : ''}">${marcar(x, P)}</span>`).join('')}${sv.length > 3 ? `<span class="sv mas">+${sv.length - 3}</span>` : ''}</td>`
    + `<td class="num c-ms">${msCelda(r)}</td></tr>`; }

function detalle() { const d = $('#detalle'), r = ST.filas.find(x => kDe(x) === ST.sel); d.hidden = !r; $('main').classList.toggle('con-ficha', !!r); if (!r) return;
  const webs = r.otra || r.falta ? [] : (r.puertos || []).filter(p => [80, 443, 8080, 8443, 5000, 5001, 9000].includes(p));
  const FU = { sadp: 'Hikvision SADP', dahua: 'Dahua', onvif: 'ONVIF', ssdp: 'UPnP', arp: t('la tabla ARP del router (SNMP)'), vecino: t('la tabla ARP de esta compu'), mdns: 'Bonjour (mDNS)' };
  if (document.activeElement && document.activeElement.id === 'notatxt') return;   // no se pisa la nota mientras se escribe
  const aviso = r.falta ? `<p class="av gris"><b>${t('Ya no responde.')}</b> ${t('Estaba en el escaneo del {f}.', { f: esc(fechaC(r.visto)) })}</p>` : fichaRev(r);
  const rtsp = !r.falta && !r.otra && (r.puertos || []).includes(554) && !CEL;
  const sv = (r.puertos || []).map(p => `<span class="ov-chip${V && V.inseguroP(p) ? ' ojo' : ''}">${esc(servN(p))}${servN(p) !== String(p) ? ` <i>${p}</i>` : ''}</span>`).join('');
  d.innerHTML = `<button class="cerrar" data-cerrar aria-label="${t('Cerrar')}">×</button>
    <div class="fi-cab">${V ? `<div class="fi-fig">${V.figura(r, null, semDe(r))}</div>` : ''}<div class="fi-t">${V ? V.htmlMarca(r) : ''}<h2>${esc(r.nombre || r.modelo || r.web || queEs(r))}</h2><span class="mono fi-ip">${esc(r.ip)}</span>
      ${r.web || r.icono ? `<span class="fi-web">${r.icono ? `<img src="${esc(r.icono)}" alt="" width="16" height="16">` : ''}<span>${esc(r.web || t('Tiene página web'))}</span></span>` : ''}</div></div>
    ${donde(r)}${aviso}
    ${!r.otra ? `<div class="fi-ping" data-pficha="${esc(r.ip)}"></div>` : ''}
    <dl><dt>${t('Qué es')}</dt><dd>${esc(queEs(r))}</dd><dt>${t('Fabricante')}</dt><dd>${esc(fabDe(r) || t('No se sabe'))}</dd>${r.modelo ? `<dt>${t('Modelo')}</dt><dd>${esc(r.modelo)}${r.modeloId ? ` <span class="mono muted">${esc(r.modeloId)}</span>` : ''}</dd>` : ''}${r.serie ? `<dt>${t('Serie')}</dt><dd class="mac">${esc(r.serie)}</dd>` : ''}${r.version ? `<dt>${t('Firmware')}</dt><dd>${esc(r.version)}</dd>` : ''}${r.enlVel ? `<dt>${t('Enlace')}</dt><dd>${r.enlVel >= 1000 ? r.enlVel / 1000 + ' Gb/s' : r.enlVel + ' Mb/s'}${r.enlDx ? ' · ' + (r.enlDx === 'half' ? t('medio dúplex') : t('dúplex completo')) : ''}${r.enlErr ? ' · ' + t('errores: {n}', { n: I.num(r.enlErr) }) : ''}</dd>` : ''}
      <dt>MAC</dt><dd class="mac">${esc(r.mac || '—')}</dd>${r.antes ? `<dt>${t('IP anterior')}</dt><dd class="mac">${esc(r.antes)}</dd>` : ''}${r.servidor ? `<dt>${t('Servidor')}</dt><dd>${esc(r.servidor)}</dd>` : ''}${r.snmp ? `<dt>SNMP</dt><dd>${esc(r.snmp)}</dd>` : ''}
      ${r.soloRed && !r.falta ? `<dt>${t('Responde')}</dt><dd>${t('Solo a nivel de red')}<span class="muted fi-nota">${esc(SOLORED())}</span></dd>` : ''}
      <dt>${t('Servicios')}</dt><dd class="fi-sv">${sv || '—'}</dd>${(r.bonjour || []).length ? `<dt>Bonjour</dt><dd class="fi-sv">${r.bonjour.map(x => `<span class="ov-chip">${esc(x.replace(/^_|\._(tcp|udp)$/g, ''))}</span>`).join('')}</dd>` : ''}${(r.fuentes || []).length ? `<dt>${t('Se encontró por')}</dt><dd>${esc([...new Set(r.fuentes)].map(f => FU[f] || f).join(', '))}</dd>` : ''}</dl>
    <label class="nota-ed"><span>${ST.lugar ? t('Nota en «{l}»', { l: esc(ST.lugar) }) : t('Nota')}</span><textarea id="notatxt" rows="2" maxlength="300" placeholder="${t('Ej.: cámara del portón, cambiada en marzo')}">${esc(r.nota || '')}</textarea><button class="btn" data-nota>${t('Guardar nota')}</button></label>
    <div class="acc">${webs.map(p => `<button class="btn" data-web="${p}">${t('Abrir página')}${webs.length > 1 ? ' :' + p : ''}</button>`).join('')}${rtsp ? `<button class="btn" data-rtsp title="${t('Abre el video en el reproductor de la compu (VLC, por ejemplo)')}">${t('Ver video (RTSP)')}</button>` : ''}${(r.puertos || []).includes(3389) && !CEL ? `<button class="btn" data-rdp>${t('Escritorio remoto')}</button>` : ''}
      <button class="btn" data-copia="${esc(r.ip)}">${t('Copiar IP')}</button>${r.mac ? `<button class="btn" data-copia="${esc(r.mac)}">${t('Copiar MAC')}</button>${r.otra || r.tipo === 'camara' || r.tipo === 'movil' ? '' : `<button class="btn" data-wol="${esc(r.mac)}" title="${t('Necesita Wake-on-LAN activado en la placa')}">${t('Encender')}</button>`}` : ''}${r.swip && typeof pintarRed === 'function' ? `<button class="btn" data-boca="${esc(r.swip)}|${r.puertoN}">${t('Ver en el switch')}</button>` : ''}</div>`;
  pingPintar(); }
// dónde está enchufado (VLAN, switch y boca), en la fila (corto) o en la ficha
function donde(r, corto, P) { if (!r.vlan && !r.puerto) return '';
  const vl = (ST.topo && ST.topo.vlans) || [], v = vl.find(x => x.id === r.vlan), c = V ? V.colorVLAN(r.vlan, vl) : 'var(--accent)';
  const tv = r.vlan ? `<span class="vlan" style="--vc:${c}">${corto ? r.vlan : 'VLAN ' + r.vlan}${v && v.nombre && !corto ? ' · ' + esc(v.nombre) : ''}</span>` : '';
  if (corto) return `<span class="donde">${tv}${r.puerto ? `<span class="mono">${marcar(r.sw + ' · ' + r.puerto, P || [])}</span>` : ''}</span>`;
  return `<div class="fi-donde"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 7h14v10h-4v2H9v-2H5z"/><path d="M8.5 10v2M11 10v2M13 10v2M15.5 10v2"/></svg><div>${r.puerto ? t('<b>Boca {n} · {p}</b> de <b>{sw}</b>', { n: r.puertoN, p: esc(r.puerto), sw: esc(r.sw) }) : `<b>${t('Sin boca conocida')}</b>`}<span class="fi-dl">${tv}${r.poe === 'da' ? '<span class="poe">PoE</span>' : ''}</span></div></div>`; }
// la revisión en la ficha: el semáforo y cada aviso con por qué y qué hacer (las fallas, con su fuente)
function fichaRev(r) { const s = semDe(r), A = porNivel(avisos(r));
  return `<div class="fi-rev"><div class="fi-rev-t">${led(s)}<b>${t(SEMN[s])}</b><span class="muted">${A.length ? t('{n} para revisar', { n: A.length }) : t('Nada para revisar a la vista')}</span></div>`
    + A.map(a => { const [ti, po, qu] = txtAv(a); return `<div class="av ${a.n === 'r' ? 'roja' : 'ama'}"><p><b>${esc(ti)}.</b> ${esc(po)}</p>${qu ? `<p class="que">${esc(qu)}</p>` : ''}${a.p && a.p.fuente ? `<p class="fte"><span>CVSS ${esc(a.p.cvss)}</span> <span class="mono">${esc(a.p.fuente)}</span></p>` : ''}</div>`; }).join('') + '</div>'; }
// la revisión arriba de la lista: el semáforo (filtra), lo que pasa en los equipos (filtra) y los chequeos de la red
const ICOE = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3l7.5 3v5.5c0 4.6-3.1 8.4-7.5 9.9-4.4-1.5-7.5-5.3-7.5-9.9V6z"/><path d="M8.8 12.2l2.2 2.2 4.2-4.4"/></svg>';
function revPintar() { const x = $('#revision'), L = ST.filas.filter(r => !r.falta), red = (ST.revision && ST.revision.red) || [];
  x.hidden = !L.length || !!ST.corre; if (x.hidden) return;
  const n = { r: 0, a: 0, v: 0 }, g = new Map();
  for (const r of L) { const s = semDe(r); if (s) n[s]++; for (const a of avisos(r)) { const k = GRUPO[a.id] || a.id, o = g.get(k) || { a, c: new Set(), n: 'a' }; o.c.add(kDe(r)); if (a.n === 'r') o.n = 'r'; g.set(k, o); } }
  const G = [...g].sort((a, b) => (a[1].n === 'r' ? 0 : 1) - (b[1].n === 'r' ? 0 : 1) || b[1].c.size - a[1].c.size), E = { ok: 'v', ojo: 'a', mal: 'r', nose: 'n' }, d = red[ST.rvRed];
  // un solo renglón: el semáforo, lo que pasa en los equipos y los problemas de la red; los chequeos que están bien se abren con «La red»
  const NE = { ok: 'Bien', ojo: 'Para revisar', mal: 'Crítico', nose: 'Sin revisar' }, chRed = c => { const i = red.indexOf(c); return `<button data-rvred="${i}" aria-expanded="${ST.rvRed === i}" class="ch">${led(E[c.e], t(NE[c.e]))}${esc(txtAv(c)[0])}</button>`; };
  const chEq = ([k, o]) => `<button data-rv="g:${esc(k)}" aria-pressed="${ST.rv === 'g:' + k}" class="ch ${o.n}">${esc(txtAv(o.a)[0])}<b>${o.c.size}</b></button>`;   // primero todo lo crítico: lo de la red (afecta a todos) y lo de los equipos
  const pro = red.filter(c => c.e === 'mal' || c.e === 'ojo'), res = red.filter(c => !pro.includes(c)), nota = t('Solo lectura: no entra a los equipos ni prueba contraseñas');
  x.innerHTML = `<div class="rv-cab"><b class="rv-t" title="${nota}">${ICOE}<span>${t('Revisión')}</span></b><div class="rv-sem" role="group" aria-label="${t('Filtrar por revisión')}">${['r', 'a', 'v'].map(s => `<button data-rv="${s}" aria-pressed="${ST.rv === s}" title="${t(SEMN[s])}">${led(s)}<span>${t(SEMN[s])}</span><b>${n[s]}</b></button>`).join('')}</div>`
    + (G.length || pro.length ? `<div class="rv-fila">${['r', 'a'].map(z => pro.filter(c => E[c.e] === z).map(chRed).join('') + G.filter(g => g[1].n === z).map(chEq).join('')).join('')}</div>` : '')
    + (res.length ? `<button class="rv-red" data-rvtodo aria-expanded="${!!ST.rvAb}" title="${res.map(c => esc(txtAv(c)[0])).join(' · ')}">${t('La red')}<span class="rv-leds">${res.map(c => led(E[c.e], txtAv(c)[0] + ': ' + t(NE[c.e]))).join('')}</span><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m7 10 5 5 5-5"/></svg></button>` : '') + '</div>'
    + (ST.rvAb && res.length ? `<div class="rv-fila rv-mas">${res.map(chRed).join('')}<span class="rv-nota">${nota}</span></div>` : '')
    + (d ? (([ti, po, qu]) => `<div class="av rv-det ${{ mal: 'roja', ojo: 'ama', ok: 'verde' }[d.e] || 'gris'}"><p><b>${esc(ti)}.</b> ${esc(po)}</p>${qu ? `<p class="que">${esc(qu)}</p>` : ''}</div>`)(txtAv(d)) : ''); revPronto(); }
// en la compu y la tablet, un renglón: lo que no entra queda detrás de «+N» (salvo que ahí esté lo que se eligió). Se mide justo antes de dibujar
function revAjustar() { const f = $('#revision .rv-cab .rv-fila'), v = $('#revision [data-rvmas]'); if (!f) return; if (v) v.remove();
  const H = [...f.children], bajo = b => b.offsetTop > H[0].offsetTop + 4; H.forEach(b => { b.hidden = false; }); if (innerWidth <= 640 || !H.some(bajo)) return;
  const m = document.createElement('button'), flecha = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m7 10 5 5 5-5"/></svg>', fuera = []; m.className = 'rv-red rv-n'; m.dataset.rvmas = ''; m.innerHTML = led('r') + '+' + H.length + flecha; f.append(m);
  while (H.length > 1 && bajo(m)) { const b = H.pop(); b.hidden = true; fuera.push(b); }
  const abre = ST.rvMas || fuera.some(b => b.matches('[aria-pressed="true"],[aria-expanded="true"]')); m.setAttribute('aria-expanded', String(abre)); m.title = fuera.map(b => b.textContent).reverse().join(' · ');
  if (abre) { fuera.forEach(b => { b.hidden = false; }); m.innerHTML = flecha; m.setAttribute('aria-label', '−' + fuera.length); } else m.innerHTML = led(fuera.some(b => b.matches('.r') || b.querySelector('.led.r')) ? 'r' : 'a') + '+' + fuera.length + flecha;
  if (ST.rvFoco) { ST.rvFoco = false; m.focus(); } }
function revPronto() { if (!revPronto.p) revPronto.p = requestAnimationFrame(() => { revPronto.p = 0; revAjustar(); }); }
new ResizeObserver(revPronto).observe($('#revision'));
// las vistas: lista (la tabla), íconos (tarjetas) y red (la de red.js)
const vista = () => !V || ST.ver === 'red' && typeof pintarRed !== 'function' ? 'lista' : ST.ver;
function vistas(F, P) { const conRed = typeof pintarRed === 'function', v = vista();
  document.querySelectorAll('.vistas [data-vista]').forEach(b => { b.setAttribute('aria-selected', String(b.dataset.vista === v)); if (b.dataset.vista !== 'lista') b.hidden = !V || (b.dataset.vista === 'red' && !conRed); });
  $('.tabla-caja').hidden = v !== 'lista'; $('#tarjetas').hidden = v !== 'tarjetas'; $('#vred').hidden = v !== 'red';
  if (v === 'tarjetas') $('#tarjetas').innerHTML = F.map(r => `<article class="tj${ST.sel === kDe(r) ? ' sel' : ''}${r._nuevo ? ' entra' : ''}${r.falta ? ' falta' : ''}" data-k="${esc(kDe(r))}" tabindex="0">
      <div class="tj-fig">${V.figura(r, null, semDe(r))}<span class="tj-t">${V.mini(r)}</span></div>
      <div class="tj-c">${V.htmlMarca(r)}<b>${marcar(r.nombre || r.modelo || r.web || queEs(r), P)}</b><span class="mono">${marcar(r.ip, P)}</span>${r.web && (r.nombre || r.modelo) || r.icono ? `<span class="sub">${r.icono ? `<img class="tj-fav" src="${esc(r.icono)}" alt="">` : ''}${esc(r.web && (r.nombre || r.modelo) ? r.web : t('Su página'))}</span>` : ''}
      <span class="tj-chips">${V.htmlChips(r, 4)}</span>${donde(r, true, P)}${etiquetas(r) ? `<span class="ets">${etiquetas(r)}</span>` : ''}<span class="tj-ms">${msCelda(r, true)}</span></div></article>`).join('') || `<p class="muted">${ST.corre ? t('Buscando…') : sinNada(P)}</p>`;
  if (v === 'red') pintarRed(F); }
// para no redibujar 250 filas por cada equipo que llega mientras se escanea
function pintarPronto() { if (!pintarPronto.p) pintarPronto.p = requestAnimationFrame(() => { pintarPronto.p = 0; pintar(); }); }

async function escanear(solo) {
  if (ST.corre) { ST.corre.abort(); return; }
  const red = $('#red').value.trim(); if (!red && !solo) { $('#red').focus(); return; }
  Object.assign(ST, { filas: [], vistos: new Set(), total: 0, hechos: 0, fin: '', sel: null, cambios: null, est: '', rv: '', rvRed: null, revision: null, anuncios: 0 }); const ac = new AbortController(); ST.corre = ac; pintar();
  let buf = '';
  try { const r = await fetch('/api/escanear', { method: 'POST', headers: { 'X-Ondi-UI': TOKEN, 'Content-Type': 'application/json' }, body: JSON.stringify(solo ? { solo: true, lugar: ST.lugar } : { red, puertos: $('#servicios').checked, lugar: ST.lugar }), signal: ac.signal });
    if (!r.ok) { let e = ''; try { e = (await r.json()).error; } catch (_) {} throw new Error(e || 'Error ' + r.status); }
    const rd = r.body.getReader(), td = new TextDecoder();
    for (;;) { const { value, done } = await rd.read(); if (done) break; buf += td.decode(value, { stream: true }); let i, cambio = false;
      while ((i = buf.indexOf('\n')) >= 0) { const ln = buf.slice(0, i); buf = buf.slice(i + 1); if (!ln) continue; const o = JSON.parse(ln); cambio = true;
        if (o.t === 'inicio') ST.total = o.total; else if (o.t === 'avance') ST.hechos = o.hechos; else if (o.t === 'visto') ST.vistos.add(o.ip);
        else if (o.t === 'anuncio') ST.anuncios++;
        else if (o.t === 'equipo') { o._nuevo = true; ST.filas.push(o); } else if (o.t === 'fin') { ST.cambios = o.cambios || null; ST.topo = o.topologia || ST.topo; ST.revision = o.revision || null; ST.fin = t('{n} equipos en {s} s', { n: o.encontrados, s: I.num(o.seg, 1) }) + ' · ' + (solo ? t('cámaras y equipos que se anuncian') : red) + ' · ' + I.fecha(new Date()); } }
      if (cambio) pintarPronto(); } }
  catch (e) { ST.fin = e.name === 'AbortError' ? t('Escaneo cortado.') : tS(e.message); if (e.name !== 'AbortError') toast(tS(e.message)); }
  ST.corre = null; pintar(); }

function csv() { if (ST.ver === 'red' && ST.topo && typeof csvBocas === 'function') return guardarTexto(csvBocas(), 'ondi-scanner-bocas-');
  const estTxt = r => EST.filter(x => x[2](r)).map(x => t(x[1])).join(', ');
  const L = [['IP', t('Nombre'), t('Qué es'), t('Fabricante'), t('Modelo'), t('Serie'), 'MAC', t('Página'), t('Servicios'), t('Respuesta (ms)'), t('Estado'), t('Nota'), 'VLAN', 'Switch', t('Boca'), t('Revisión'), t('Qué pasa y qué hacer'), t('Firmware')]].concat(ST.filas.map(r => [r.ip, r.nombre, queEs(r), fabDe(r), [r.modelo, r.modeloId && '(' + r.modeloId + ')'].filter(Boolean).join(' '), r.serie, r.mac, r.web, (r.puertos || []).map(p => servN(p) === String(p) ? p : servN(p) + ' ' + p).join(', '), r.ms == null ? '' : Math.round(r.ms), estTxt(r), r.nota, r.vlan || '', r.sw || '', r.puerto || '',
    semDe(r) ? t(SEMN[semDe(r)]) : '', porNivel(avisos(r)).map(a => { const x = txtAv(a); return x[0] + ': ' + x[1] + (x[2] ? ' ' + x[2] : '') + (a.p && a.p.fuente ? ' (' + a.p.fuente + ')' : ''); }).join(' | '), r.version || '']));
  guardarTexto(L, 'ondi-scanner-'); }
// en el CSV, un texto de un equipo que empieza con = + @ o - no se vuelve fórmula en Excel (se le antepone ')
const celdaCSV = x => { const s = String(x == null ? '' : x); return '"' + (/^[=+@\t\r]|^-(?!\d)/.test(s) ? "'" + s : s).replace(/"/g, '""') + '"'; };
function guardarTexto(L, pre) { const txt = '\ufeff' + L.map(f => f.map(celdaCSV).join(';')).join('\r\n'), nom = pre + new Date().toISOString().slice(0, 16).replace(/[T:]/g, '-') + '.csv';
  if (APP) { APP.postMessage({ guardar: nom, texto: txt }); return; } // la app de Mac abre «Guardar como»
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([txt], { type: 'text/csv' })); a.download = nom; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 3000); }

// ----- ping continuo: a uno o a varios (desde la fila, la ficha o una IP que no está en la lista) -----
const PING = { ips: new Map(), nuevos: new Set(), corre: false };   // ip → { n, perdidos, ult, min, max, prom, ttl }
function pingOn(ip) { if (PING.ips.has(ip)) return; if (PING.ips.size >= 64) { toast(t('Hasta 64 equipos a la vez')); return; } PING.ips.set(ip, null); PING.nuevos.add(ip); pingTick(); pintar(); }
function pingOff(ip) { PING.ips.delete(ip); pintar(); }
async function pingTick() { if (PING.corre) return; PING.corre = true;
  while (PING.ips.size) { const t0 = Date.now(), re = [...PING.nuevos]; PING.nuevos.clear();
    try { const d = await (await api('/api/ping', { ips: [...PING.ips.keys()], reiniciar: re })).json(); for (const [ip, x] of Object.entries(d || {})) if (PING.ips.has(ip)) PING.ips.set(ip, x); } catch (e) {}
    pingPintar(); await new Promise(r => setTimeout(r, Math.max(250, 1000 - (Date.now() - t0)))); }
  PING.corre = false; }
const ms = v => v < 0 ? '—' : v < 1 ? '<1 ms' : I.num(v, v < 10 ? 1 : 0) + ' ms';
// el latido: los últimos tiempos como una línea; los que no contestaron, una marca roja abajo
function latido(x, W, H, ejes) { const u = (x && x.ult) || [], n = Math.max(u.length, W > 100 ? 60 : 20), ok = u.filter(v => v >= 0), top = Math.max(4, ...ok) * 1.15, px = i => W - (u.length - 1 - i) * (W / (n - 1)), py = v => H - 2 - (H - 6) * Math.sqrt(v / top);
  let d = '', pen = false; u.forEach((v, i) => { if (v < 0) { pen = false; return; } d += (pen ? 'L' : 'M') + px(i).toFixed(1) + ' ' + py(v).toFixed(1); pen = true; });
  const per = u.map((v, i) => v < 0 ? `<rect class="lt-p" x="${(px(i) - 1).toFixed(1)}" y="${H - 5}" width="2.4" height="5" rx="1"/>` : '').join(''), ul = u[u.length - 1];
  return `<svg class="latido" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" aria-hidden="true">${ejes ? `<path class="lt-g" d="M0 ${H - 1.5}H${W}M0 ${(H / 2).toFixed(1)}H${W}"/>` : ''}<path class="lt-l" d="${d}"/>${per}${ul >= 0 ? `<circle class="lt-u" cx="${px(u.length - 1).toFixed(1)}" cy="${py(ul).toFixed(1)}" r="${ejes ? 3 : 2}"/>` : ''}</svg>`; }
const perd = x => x && x.n ? Math.round(100 * x.perdidos / x.n) : 0;
function msCelda(r, chico) { if (r.falta || r.otra) return r.ms == null ? '<span class="muted">—</span>' : esc(ms(r.ms));
  const on = PING.ips.has(r.ip), x = PING.ips.get(r.ip), u = x && x.ult && x.ult[x.ult.length - 1];
  return `<span class="msv" data-pms="${esc(r.ip)}">${on ? pingTxt(x, u) : r.ms == null ? (r.soloRed ? `<span class="muted" title="${esc(SOLORED())}">ARP</span>` : '—') : esc(ms(r.ms))}</span>${chico ? '' : `<button class="pg" data-ping="${esc(r.ip)}" aria-pressed="${on}" title="${on ? t('Parar el ping') : t('Ping continuo')}" aria-label="${on ? t('Parar el ping a {ip}', { ip: esc(r.ip) }) : t('Ping continuo a {ip}', { ip: esc(r.ip) })}">${ICO.ping}</button>`}`; }
const pingTxt = (x, u) => !x || !x.n ? `<i class="pg-esp">${t('…')}</i>` : `${latido(x, 40, 14)}<b class="${u < 0 ? 'mal' : ''}">${u == null ? '—' : u < 0 ? t('sin respuesta') : esc(ms(u))}</b>${x.perdidos ? `<small class="mal">${perd(x)} %</small>` : ''}`;
// lo que cambia cada segundo se pinta solo donde está (la celda, la tira de arriba y la ficha), sin redibujar la lista
function pingPintar() {
  for (const [ip, x] of PING.ips) { const u = x && x.ult && x.ult[x.ult.length - 1]; document.querySelectorAll(`[data-pms="${CSS.escape(ip)}"]`).forEach(el => { el.innerHTML = pingTxt(x, u); }); }
  const tira = $('#pings'); tira.hidden = !PING.ips.size;
  if (PING.ips.size) tira.innerHTML = `<b>${ICO.ping}${t('Ping')}</b>` + [...PING.ips].map(([ip, x]) => { const r = ST.filas.find(f => f.ip === ip && !f.falta), u = x && x.ult && x.ult[x.ult.length - 1];
    return `<span class="pi${u < 0 ? ' cae' : ''}">${r && V ? V.mini(r) : ''}<button class="pi-n" data-ir="${esc(r ? kDe(r) : '')}" ${r ? '' : 'disabled'}><span>${esc(r && (r.nombre || r.modelo) || ip)}</span>${r && (r.nombre || r.modelo) ? `<span class="mono">${esc(ip)}</span>` : ''}</button>${pingTxt(x, u)}<button class="pi-x" data-pingoff="${esc(ip)}" aria-label="${t('Parar el ping a {ip}', { ip: esc(ip) })}">×</button></span>`; }).join('')
    + (PING.ips.size > 1 ? `<button class="enlace-txt" data-pingtodos>${t('Parar todos')}</button>` : '');
  const f = document.querySelector('[data-pficha]'); if (!f) return;
  const ip = f.dataset.pficha, on = PING.ips.has(ip), x = PING.ips.get(ip), u = x && x.ult && x.ult[x.ult.length - 1];
  f.innerHTML = `<div class="fp-t"><b>${t('Ping')}</b>${on && x && x.n ? `<span class="fp-ms${u < 0 ? ' mal' : ''}">${u < 0 ? t('sin respuesta') : esc(ms(u))}</span>` : ''}<button class="btn chico${on ? '' : ' pri'}" data-ping="${esc(ip)}" aria-pressed="${on}">${ICO.ping}${on ? t('Parar') : t('Ping continuo')}</button></div>`
    + (on ? `${latido(x, 320, 56, true)}<p class="fp-est">${x && x.n ? t('Mín. {a} · prom. {b} · máx. {c} · perdidos {p} de {n} ({q} %)', { a: x.min || x.prom ? ms(x.min) : '—', b: x.prom ? ms(x.prom) : '—', c: x.max ? ms(x.max) : '—', p: x.perdidos, n: x.n, q: perd(x) }) + (x.ttl ? ' · TTL ' + x.ttl : '') : t('Esperando la primera respuesta…')}</p>` : ''); }

$('#form').addEventListener('submit', e => { e.preventDefault(); escanear(); });
$('#cambios').addEventListener('click', e => { const b = e.target.closest('[data-est]'); if (b) { ST.est = ST.est === b.dataset.est ? '' : b.dataset.est; pintar(); return; }
  if (e.target.id === 'upsell') { e.preventDefault(); $('#probar').click(); } });
$('#revision').addEventListener('click', e => { const b = e.target.closest('[data-rv]'); if (b) { ST.rv = ST.rv === b.dataset.rv ? '' : b.dataset.rv; pintar(); return; }
  if (e.target.closest('[data-rvmas]')) { ST.rvMas = e.target.closest('[data-rvmas]').getAttribute('aria-expanded') !== 'true'; if (!ST.rvMas) { ST.rv = ''; ST.rvRed = null; } ST.rvFoco = true; pintar(); return; }
  if (e.target.closest('[data-rvtodo]')) { ST.rvAb = !ST.rvAb; const c = ((ST.revision || {}).red || [])[ST.rvRed]; if (!ST.rvAb && c && (c.e === 'ok' || c.e === 'nose')) ST.rvRed = null; pintar(); $('#revision [data-rvtodo]').focus(); return; }
  const n = e.target.closest('[data-rvred]'); if (n) { ST.rvRed = ST.rvRed === +n.dataset.rvred ? null : +n.dataset.rvred; pintar(); } });
$('#ir2').addEventListener('click', () => escanear());
$('#camaras').addEventListener('click', () => escanear(true));
$('#csv').addEventListener('click', csv);
$('#buscar').addEventListener('input', e => { ST.q = e.target.value.trim(); pintarPronto(); });
$('#buscar').addEventListener('keydown', e => { if (e.key === 'ArrowDown' && ST.vista && ST.vista.length) { e.preventDefault(); mover(1); } if (e.key === 'Escape' && e.target.value) { e.stopPropagation(); e.target.value = ''; ST.q = ''; pintar(); } });
$('#red').addEventListener('input', () => document.querySelectorAll('#mias [data-red]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.red === $('#red').value.trim()))));
$('#mias').addEventListener('click', e => { const b = e.target.closest('[data-red]'); if (b) { $('#red').value = b.dataset.red; $('#red').dispatchEvent(new Event('input')); $('#red').focus(); } });
$('#tipos').addEventListener('click', e => { const b = e.target.closest('[data-tipo]'); if (b) { ST.filtro = b.dataset.tipo; pintar(); } });
const ordenar = th => { if (ST.orden === th.dataset.o) ST.inv = !ST.inv; else { ST.orden = th.dataset.o; ST.inv = false; } pintar(); };
document.querySelectorAll('th[data-o]').forEach(th => { th.tabIndex = 0; th.addEventListener('click', () => ordenar(th)); th.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); ordenar(th); } }); });
function ponerVista(v) { ST.ver = v; try { localStorage.setItem('ondi.scanner.vista', v); } catch (e) {} pintar(); }
document.querySelector('.vistas').addEventListener('click', e => { const b = e.target.closest('[data-vista]'); if (b) ponerVista(b.dataset.vista); });
// elegir: tocar la fila o la tarjeta abre la ficha; el ping se prende y apaga sin elegir
function elegir(k) { ST.sel = ST.sel === k ? null : k; pintar(); }
document.addEventListener('click', e => { const p = e.target.closest('[data-ping]'); if (p) { e.stopPropagation(); const ip = p.dataset.ping; PING.ips.has(ip) ? pingOff(ip) : pingOn(ip); return; }
  const o = e.target.closest('[data-pingoff]'); if (o) { pingOff(o.dataset.pingoff); return; }
  if (e.target.closest('[data-pingtodos]')) { PING.ips.clear(); pintar(); return; }
  const ir = e.target.closest('[data-ir]'); if (ir && ir.dataset.ir) { ST.sel = ir.dataset.ir; pintar(); ver(); } }, true);
$('#tarjetas').addEventListener('click', e => { const x = e.target.closest('.tj[data-k]'); if (x) elegir(x.dataset.k); });
$('#tarjetas').addEventListener('keydown', e => { const x = e.target.closest('.tj[data-k]'); if (x && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); x.click(); } });
$('#filas').addEventListener('click', e => { const tr = e.target.closest('tr[data-k]'); if (tr) elegir(tr.dataset.k); });
// el teclado: «/» busca, las flechas recorren la lista (la ficha sigue a la elegida), Esc cierra
const escribiendo = e => /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName) || e.target.isContentEditable;
function ver() { const x = document.querySelector(`#filas tr.sel, #tarjetas .tj.sel`); if (x) x.scrollIntoView({ block: 'nearest' }); }
function mover(d) { const L = ST.vista || []; if (!L.length) return; const i = L.findIndex(r => kDe(r) === ST.sel), j = i < 0 ? (d > 0 ? 0 : L.length - 1) : Math.min(L.length - 1, Math.max(0, i + d)); ST.sel = kDe(L[j]); pintar(); ver(); if (document.activeElement && document.activeElement.id === 'buscar') document.activeElement.blur(); }
document.addEventListener('keydown', e => {
  if (e.key === 'Escape') { for (const p of ['#pop', '#celpop', '#redpop', '#lugpop', '#infpop', '#idpop', '#appop']) { const x = $(p); if (x) x.hidden = true; } ['#redbtn', '#idbtn', '#ondiweb', '#celbtn', '#apbtn'].forEach(s => $(s) && $(s).setAttribute('aria-expanded', 'false')); if (ST.sel) { ST.sel = null; pintar(); } return; }
  if (escribiendo(e) || e.metaKey || e.ctrlKey || e.altKey || $('#res').hidden) { if ((e.ctrlKey || e.metaKey) && e.key === 'f' && !$('#res').hidden) { e.preventDefault(); $('#buscar').focus(); $('#buscar').select(); } return; }
  if (e.key === '/') { e.preventDefault(); $('#buscar').focus(); $('#buscar').select(); }
  else if ((e.key === 'ArrowDown' || e.key === 'ArrowUp') && ST.ver !== 'red' && !e.target.closest('.vistas,.tipos,.cambios,.id-grilla,.seg-snmp,.vred')) { e.preventDefault(); mover(e.key === 'ArrowDown' ? 1 : -1); } });
$('#detalle').addEventListener('click', async e => { const b = e.target.closest('button'); if (!b) return; const r = ST.filas.find(x => kDe(x) === ST.sel);
  if (b.hasAttribute('data-nota')) { e.preventDefault(); const tx = $('#notatxt').value.trim(), clave = r.mac || r.ip;
    const x = await api('/api/lugares', { accion: 'nota', lugar: ST.lugar, clave, texto: tx }); if (!x.ok) { toast(t('No se pudo guardar la nota')); return; }
    ST.filas.forEach(f => { if ((f.mac || f.ip) === clave) { f.nota = tx; f._h = ''; } }); $('#notatxt').blur(); toast(tx ? t('Nota guardada') : t('Nota borrada')); pintar(); return; }
  if (b.hasAttribute('data-cerrar')) { ST.sel = null; pintar(); return; }
  if (b.dataset.web) { const p = +b.dataset.web; if (CEL) { window.open(((p === 443 || p === 8443) ? 'https' : 'http') + '://' + r.ip + (p !== 80 && p !== 443 ? ':' + p : '') + '/', '_blank', 'noopener'); } else api('/api/abrir', { que: 'web', ip: r.ip, puerto: p }); }
  if (b.hasAttribute('data-rdp')) api('/api/abrir', { que: 'rdp', ip: r.ip });
  if (b.hasAttribute('data-rtsp')) { api('/api/abrir', { que: 'rtsp', ip: r.ip, puerto: 554 }); toast(t('Se abre en el reproductor de video de la compu (si tiene uno, como VLC).')); }
  if (b.dataset.boca) { const [ip, n] = b.dataset.boca.split('|'); ST.boca = { ip, n: +n }; ST.vlanF = 0; ponerVista('red'); setTimeout(() => { const x = document.querySelector(`.vr-sw[data-ip="${ip}"]`); if (x) x.scrollIntoView({ block: 'center', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }); }, 30); }
  if (b.dataset.copia) { try { if (APP) APP.postMessage({ copiar: b.dataset.copia }); else if (navigator.clipboard && window.isSecureContext) await navigator.clipboard.writeText(b.dataset.copia); else copiarViejo(b.dataset.copia); toast(t('Copiado: {x}', { x: b.dataset.copia })); } catch (_) { toast(b.dataset.copia); } }
  if (b.dataset.wol) { const x = await api('/api/wol', { mac: b.dataset.wol }); toast(x.ok ? t('Señal de encendido enviada a {m}', { m: b.dataset.wol }) : t('No se pudo enviar')); } });
// los paneles de arriba (Ondi web, celular, idioma): uno a la vez, se cierran tocando afuera
function panel(btn, pop) { $(btn).addEventListener('click', () => { const p = $(pop), abrir = p.hidden; for (const [b, q] of PANELES) { $(q).hidden = true; $(b).setAttribute('aria-expanded', 'false'); } p.hidden = !abrir; $(btn).setAttribute('aria-expanded', String(abrir)); if (abrir) { const f = p.querySelector('[aria-checked="true"]'); if (f) f.focus(); } }); }
const PANELES = [['#ondiweb', '#pop'], ['#apbtn', '#appop']];
document.addEventListener('click', e => { if (e.target.isConnected) for (const [b, q] of PANELES) if (!$(q).hidden && !e.target.closest(q + ',' + b)) { $(q).hidden = true; $(b).setAttribute('aria-expanded', 'false'); } });
// ----- 1.8: Apariencia: el estilo (A «Estudio» o B «Vidrio») y el tema (claro, oscuro o como la compu). Queda en esta compu.
// El modo noche es el interruptor común de las apps de Unity Tech (tema.js); sin él, un botón común con el mismo papel.
const AP = { estilo: k => { try { localStorage.setItem('ondi.scanner.estilo', k); } catch (e) {} document.documentElement.setAttribute('data-estilo', k); apPintar(); },
  tema: k => { try { localStorage.setItem('ondi.scanner.tema', k); } catch (e) {} if (k) document.documentElement.setAttribute('data-theme', k); else document.documentElement.removeAttribute('data-theme'); apPintar(); },
  pref: () => { try { const v = localStorage.getItem('ondi.scanner.tema'); return v === 'dark' || v === 'light' ? v : ''; } catch (e) { return ''; } } };
const oscuro = () => AP.pref() ? AP.pref() === 'dark' : matchMedia('(prefers-color-scheme: dark)').matches;
function apPintar() { const e = document.documentElement.getAttribute('data-estilo') || 'estudio', p = AP.pref(), o = oscuro(), TM = window.utTema;
  document.querySelectorAll('#appop [data-estilo]').forEach(b => b.setAttribute('aria-checked', String(b.dataset.estilo === e)));
  $('#aptema').innerHTML = TM ? TM.boton({ oscuro: o, chico: true, etiqueta: t('Modo noche'), attrs: 'data-noche' }) + TM.auto({ activo: !p, texto: t('Automático'), title: t('Como la compu'), attrs: 'data-auto' })
    : `<button type="button" class="ap-m" role="switch" aria-checked="${o}" data-noche>${t('Modo noche')}</button><button type="button" class="ap-m" aria-pressed="${!p}" data-auto>${t('Automático')}</button>`; }
$('#appop').addEventListener('click', e => { const b = e.target.closest('[data-estilo],[data-noche],[data-auto]'); if (!b) return;
  if (b.dataset.estilo) AP.estilo(b.dataset.estilo); else if (b.hasAttribute('data-noche')) AP.tema(oscuro() ? 'light' : 'dark'); else AP.tema(''); });
$('#appop').addEventListener('keydown', e => { const b = e.target.closest('[data-estilo]'); if (!b || !/^Arrow/.test(e.key)) return; e.preventDefault(); const o = b.dataset.estilo === 'estudio' ? 'vidrio' : 'estudio'; AP.estilo(o); $(`#appop [data-estilo="${o}"]`).focus(); });
matchMedia('(prefers-color-scheme: dark)').addEventListener('change', apPintar);
apPintar(); panel('#apbtn', '#appop');
$('#probar').addEventListener('click', () => { if (CEL) window.open('https://unitytech.uy/ondi/?desde=scanner', '_blank', 'noopener'); else api('/api/abrir', { que: 'ondi', ip: '127.0.0.1' }); });

// en el teléfono la página no es «segura» (http en la red del lugar) y no hay portapapeles moderno
function copiarViejo(x) { const a = document.createElement('textarea'); a.value = x; a.setAttribute('readonly', ''); a.style.cssText = 'position:fixed;opacity:0;top:0'; document.body.appendChild(a); a.select(); a.setSelectionRange(0, x.length); const ok = document.execCommand('copy'); a.remove(); if (!ok) throw new Error('no'); }

// ----- lugares (cliente o sitio con su red) -----
async function cargarLugares() { try { ST.lugares = await (await api('/api/lugares')).json() || []; } catch (e) { ST.lugares = []; } lugaresPintar(); }
function lugaresPintar() { const s = $('#lugar'), L = ST.lugares;
  s.innerHTML = `<option value="">${t('Sin lugar')}</option>` + L.map(l => `<option value="${esc(l.nombre)}">${esc(l.nombre)}</option>`).join('') + (ST.lugar && !L.some(l => l.nombre === ST.lugar) ? `<option value="${esc(ST.lugar)}">${esc(ST.lugar)}</option>` : '') + `<option value="__nuevo">${t('Guardar esta red como lugar…')}</option>` + (ST.lugar ? `<option value="__editar">${t('Cambiar o borrar este lugar…')}</option>` : '');
  s.value = ST.lugar; }
function lugPop(editar) { const p = $('#lugpop'); p.hidden = false; $('#lugtit').textContent = editar ? t('Lugar «{l}»', { l: ST.lugar }) : t('Guardar esta red como lugar'); $('#lugnom').value = editar ? ST.lugar : ''; $('#lugborrar').hidden = !editar; p.dataset.editar = editar ? '1' : ''; $('#lugnom').focus(); }
$('#lugar').addEventListener('change', e => { const v = e.target.value;
  if (v === '__nuevo' || v === '__editar') { e.target.value = ST.lugar; lugPop(v === '__editar'); return; }
  ST.lugar = v; const l = ST.lugares.find(x => x.nombre === v); if (l && l.red) { $('#red').value = l.red; $('#red').dispatchEvent(new Event('input')); } lugaresPintar(); });
$('#lugform').addEventListener('submit', async e => { e.preventDefault(); const nombre = $('#lugnom').value.trim(), red = $('#red').value.trim(); if (!nombre) return;
  if (!red) { toast(t('Primero poné la red de este lugar')); $('#red').focus(); return; }
  const r = await api('/api/lugares', { accion: 'guardar', nombre, red }), d = await r.json(); if (d.error) { toast(tS(d.error)); return; }
  ST.lugar = nombre; $('#lugpop').hidden = true; await cargarLugares(); toast(t('Lugar guardado: {l}', { l: nombre })); });
$('#lugborrar').addEventListener('click', async () => { const b = $('#lugborrar'); if (b.dataset.ok !== '1') { b.dataset.ok = '1'; b.textContent = t('¿Seguro? Se borran sus notas. Tocá de nuevo'); return; }
  b.dataset.ok = ''; b.textContent = t('Borrar este lugar'); await api('/api/lugares', { accion: 'borrar', nombre: ST.lugar }); ST.lugar = ''; $('#lugpop').hidden = true; await cargarLugares(); toast(t('Lugar borrado')); });

// ----- importar una lista (TXT o CSV): una IP, rango o red por línea, y lo que siga es el comentario -----
$('#importar').addEventListener('click', () => $('#archivo').click());
$('#archivo').addEventListener('change', async e => { const f = e.target.files[0]; e.target.value = ''; if (!f) return;
  if (f.size > 2e6) { toast(t('El archivo es muy grande')); return; }
  const txt = await f.text(), dirs = [], notas = {};
  for (const ln of txt.split(/\r?\n/)) { const m = /^\s*"?((?:\d{1,3}\.){3}\d{1,3}(?:\/\d{1,2}|-(?:(?:\d{1,3}\.){3})?\d{1,3})?)"?\s*(?:[;,\t]\s*"?(.*?)"?\s*)?$/.exec(ln); if (!m) continue;
    dirs.push(m[1]); if (m[2] && !/[\/-]/.test(m[1])) notas[m[1]] = m[2].replace(/"\s*[;,\t]\s*"/g, ' · ').slice(0, 300); }
  if (!dirs.length) { toast(t('No encontré direcciones IP en ese archivo')); return; }
  $('#red').value = [...new Set(dirs)].join(', '); $('#red').dispatchEvent(new Event('input'));
  const n = Object.keys(notas).length; if (n) await api('/api/lugares', { accion: 'notas', lugar: ST.lugar, notas }).catch(() => {});
  toast(n ? t('Importadas {n} direcciones, {c} con comentario. Tocá Escanear.', { n: dirs.length, c: n }) : t('Importadas {n} direcciones. Tocá Escanear.', { n: dirs.length })); });

// ----- copiar todas las IPs de lo que se ve -----
$('#copiar').addEventListener('click', async () => { const ips = [...new Set((ST.vista || ST.filas).filter(r => !r.falta).map(r => r.ip))].join('\n'); if (!ips) return;
  try { if (APP) APP.postMessage({ copiar: ips }); else if (navigator.clipboard && window.isSecureContext) await navigator.clipboard.writeText(ips); else copiarViejo(ips); toast(t('Copiadas {n} IPs', { n: ips.split('\n').length })); } catch (_) { toast(t('No se pudo copiar')); } });

// ----- informe para el cliente -----
let MARCA = null;
async function infAbrir() { const p = $('#infpop'); p.hidden = !p.hidden; if (p.hidden) return; $('#infcli').value = ST.lugar || '';
  try { MARCA = await (await api('/api/marca')).json(); } catch (e) { MARCA = {}; } $('#infemp').value = MARCA.empresa || ''; $('#infcon').value = MARCA.contacto || ''; infLogo(); }
function infLogo() { const i = $('#inflogo'); i.hidden = !MARCA.logo; if (MARCA.logo) i.src = MARCA.logo; $('#inflogox').hidden = !MARCA.logo; $('#inflogob').textContent = MARCA.logo ? t('Cambiar') : t('Elegir imagen'); }
$('#informe').addEventListener('click', infAbrir);
$('#inflogob').addEventListener('click', () => $('#inflogof').click());
$('#inflogox').addEventListener('click', () => { MARCA.logo = ''; infLogo(); });
$('#inflogof').addEventListener('change', async e => { const f = e.target.files[0]; e.target.value = ''; if (!f) return;
  const img = new Image(); img.src = URL.createObjectURL(f); try { await img.decode(); } catch (_) { toast(t('Esa imagen no se pudo abrir')); return; }
  const k = Math.min(1, 480 / img.width, 200 / img.height), c = document.createElement('canvas'); c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
  c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); MARCA.logo = c.toDataURL('image/png'); URL.revokeObjectURL(img.src); infLogo(); });
$('#infform').addEventListener('submit', async e => { e.preventDefault(); if (!ST.filas.length) { toast(t('Primero escaneá una red')); return; }
  const m = { empresa: $('#infemp').value.trim(), contacto: $('#infcon').value.trim(), logo: MARCA.logo || '' };
  const g = await (await api('/api/marca', m)).json().catch(() => ({})); if (g.error) { toast(tS(g.error)); return; }
  const d = await (await api('/api/informe', { cliente: $('#infcli').value.trim(), abrir: !CEL })).json();
  $('#infpop').hidden = true; if (CEL) window.open(d.url, '_blank'); else toast(d.ventana ? t('Se abrió el informe en otra ventana: ahí lo guardás en PDF') : t('Se abrió el informe en el navegador: ahí lo guardás en PDF')); });

// ----- Mandar a Ondi: Ondi web trae este escaneo (con el código de emparejado) -----
$('#aondi').addEventListener('click', () => { if (!ST.filas.length) { toast(t('Primero escaneá una red')); return; } api('/api/abrir', { que: 'ondi-traer', ip: '127.0.0.1' }); toast(t('Se abrió Ondi: entrá a tu cuenta, poné el código de «Ondi web» si te lo pide y tocá «Traer de Ondi Scanner»')); });
if (CEL) $('#aondi').hidden = true;
document.addEventListener('click', e => { for (const [p, b] of [['#lugpop', '#lugar'], ['#infpop', '#informe']]) if (!$(p).hidden && !e.target.closest(p + ',' + b) && !e.target.closest('#inflogof,#archivo')) $(p).hidden = true; });

// aviso de versión nueva: no baja nada solo; lleva a la página de descarga
$('#nuevab').addEventListener('click', () => api('/api/abrir', { que: 'bajar', ip: '127.0.0.1' }));
$('#nuevax').addEventListener('click', () => { estado.sinAviso = true; $('#nueva').hidden = true; });
$('#nuevano').addEventListener('click', async () => { estado.sinAviso = true; $('#nueva').hidden = true; await api('/api/abrir', { que: 'sin-avisos', ip: '127.0.0.1' }).catch(() => {}); toast(t('Listo: no te avisamos más de versiones nuevas.')); });

// «Usar desde el celular» (solo en la compu)
const hace = s => s < 60 ? t('recién') : s < 3600 ? t('hace {n} min', { n: Math.round(s / 60) }) : t('hace más de una hora');
function celPintar(c) { if (!c) return; $('#celdot').classList.toggle('ok', !!c.on); $('#celoff').hidden = !!c.on; $('#celsi').hidden = !c.on; if (!c.on) return;
  if (celPintar.url !== c.url) { celPintar.url = c.url; $('#celqr').innerHTML = typeof qrSvg === 'function' ? qrSvg(c.url, 200) : ''; }
  $('#celurl').textContent = (c.corta || [])[0] || ''; $('#celcod').textContent = c.codigo || '';
  $('#celest').textContent = (c.usado >= 0 ? t('El teléfono lo usó {h}.', { h: hace(c.usado) }) : t('Todavía no entró ningún teléfono.')) + ' ' + t('Se apaga solo a los 30 minutos sin uso.') + ((c.corta || []).length > 1 ? ' ' + t('Otras direcciones de esta compu: {l}', { l: c.corta.slice(1).join(', ') }) : ''); }
async function celPedir(on) { $('#celerr').hidden = true; try { const r = await api('/api/celular', { on }), d = await r.json(); if (d.error) { $('#celerr').textContent = tS(d.error); $('#celerr').hidden = false; } celPintar(d); } catch (e) { $('#celerr').textContent = t('No se pudo. Probá de nuevo.'); $('#celerr').hidden = false; } }
// el idioma: el menú común de todas las apps (/idiomas.js: el globo y el idioma actual; español primero, inglés segundo); sin él, el panel propio
if (!CEL && window.idiomaMenu) { $('#idbtn').outerHTML = idiomaMenu.html(I.idioma, I.lista, t('Idioma')); idiomaMenu.alElegir = k => api('/api/idioma', { idioma: k }).then(() => location.reload()); }
if (!CEL) { PANELES.push(['#celbtn', '#celpop']); panel('#ondiweb', '#pop'); panel('#celbtn', '#celpop');
  if ($('#idbtn')) { PANELES.push(['#idbtn', '#idpop']); document.body.appendChild(I.selector(api)); panel('#idbtn', '#idpop'); $('#idnom').textContent = I.nombre(I.idioma); }
  $('#celon').addEventListener('click', () => celPedir(true)); $('#celoffb').addEventListener('click', () => celPedir(false)); }
else { ['#salir', '#ondiweb', '#celbtn', '#redbtn', '#idbtn'].forEach(s => { const x = $(s); if (x) x.hidden = true; }); }
$('#salir').addEventListener('click', async () => { await api('/api/salir', {}).catch(() => {}); document.body.innerHTML = `<main style="display:grid;place-content:center;text-align:center;min-height:100vh"><h1 style="font-size:22px">${t('Ondi Scanner se cerró')}</h1><p class="muted">${t('Podés cerrar esta pestaña.')}</p></main>`; });
// al abrir: la red de la placa activa en «Red a recorrer»; el último escaneo se muestra, y su lugar queda si es esta misma red
estado().then(() => api('/api/ultimo')).then(r => r.json()).then(d => { if (!d.equipos || !d.equipos.length || ST.filas.length) return; const misma = !d.red || d.red === $('#red').value.trim() || !ST.redes.length;
  ST.filas = d.equipos; ST.cambios = d.cambios || null; ST.topo = d.topologia || null; ST.revision = d.revision || null; ST.lugar = misma ? d.lugar || '' : '';
  ST.fin = t('Último escaneo: {x}', { x: (d.lugar ? d.lugar + ' · ' : '') + (d.red || t('cámaras y equipos que se anuncian')) + (d.fecha ? ' · ' + fechaC(d.fecha) : '') }); if (!ST.redes.length && d.red) $('#red').value = d.red; lugaresPintar(); pintar(); }).catch(() => {});
setInterval(estado, 5000);
cargarLugares();
pintar();
if (!CEL) I.bienvenida(api);
