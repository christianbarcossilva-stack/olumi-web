// Ondi Scanner 1.6 · Switches y VLAN: leer los switches y el router por SNMP (solo lectura), escuchar al switch (LLDP/CDP),
// la vista «Red» (las VLAN como franjas, el frente de cada switch con sus bocas y lo enchufado, y los equipos por VLAN)
// y las otras redes que encontró para escanear a través del router. Usa lo de app.js (ST, api, pintar, esc, toast) y visual.js.
'use strict';
const RED = { corre: null, ver: '2c', guardada: null };
try { const g = JSON.parse(localStorage.getItem('ondi.scanner.snmp') || '{}'); RED.ver = g.ver || '2c'; if (g.usu) $('#redusu').value = g.usu; if (g.auth != null) $('#redauth').value = g.auth; if (g.priv != null) $('#redpriv').value = g.priv; } catch (e) {}

// ----- el panel: versión, comunidad o usuario y claves -----
function redVersion(v) { RED.ver = v; document.querySelectorAll('.seg-snmp [data-v]').forEach(b => b.setAttribute('aria-checked', String(b.dataset.v === v))); $('#redv2').hidden = v === '3'; $('#redv3').hidden = v !== '3'; redNiveles(); }
function redNiveles() { const a = $('#redauth').value, p = $('#redpriv'); $('#redak').disabled = !a; if (!a) p.value = ''; p.disabled = !a; $('#redpk').disabled = !a || !p.value; }
async function redGuardada() { try { RED.guardada = await (await api('/api/red/clave?lugar=' + encodeURIComponent(ST.lugar))).json(); } catch (e) { RED.guardada = null; }
  const g = RED.guardada, el = $('#redguard'); el.hidden = !(g && g.hay);
  if (g && g.hay) el.querySelector('span').textContent = (ST.lugar ? t('Hay una clave guardada para «{l}»:', { l: ST.lugar }) : t('Hay una clave guardada:')) + ` ${g.version === '3' ? 'v3 · ' + g.usuario + (g.priv ? ' · ' + g.priv : '') : 'v' + g.version}.`; }
$('#redbtn').addEventListener('click', () => { const p = $('#redpop'); p.hidden = !p.hidden; $('#redbtn').setAttribute('aria-expanded', String(!p.hidden)); if (!p.hidden) { redVersion(RED.ver); redGuardada(); } });
document.querySelector('.seg-snmp').addEventListener('click', e => { const b = e.target.closest('[data-v]'); if (b) redVersion(b.dataset.v); });
document.querySelector('.seg-snmp').addEventListener('keydown', e => { if (!/Arrow(Left|Right)/.test(e.key)) return; const l = ['2c', '3', '1'], i = (l.indexOf(RED.ver) + (e.key === 'ArrowRight' ? 1 : 2)) % 3; redVersion(l[i]); document.querySelector(`.seg-snmp [data-v="${l[i]}"]`).focus(); });
$('#redauth').addEventListener('change', redNiveles); $('#redpriv').addEventListener('change', redNiveles);
document.addEventListener('click', e => { if (!$('#redpop').hidden && !e.target.closest('#redpop,#redbtn')) { $('#redpop').hidden = true; $('#redbtn').setAttribute('aria-expanded', 'false'); } });
$('#redusar').addEventListener('click', () => leerSwitches(true));
$('#redolv').addEventListener('click', async () => { await api('/api/red/clave', { lugar: ST.lugar, olvidar: true }); toast(t('Se borró la clave guardada')); redGuardada(); });
$('#redform').addEventListener('submit', e => { e.preventDefault(); leerSwitches(false); });

async function leerSwitches(guardada) {
  if (RED.corre) { RED.corre.abort(); return; }
  const c = { version: RED.ver, comunidad: $('#redcom').value, usuario: $('#redusu').value.trim(), auth: $('#redauth').value, authClave: $('#redak').value, priv: $('#redpriv').value, privClave: $('#redpk').value };
  if (!guardada && RED.ver !== '3' && !c.comunidad) { $('#redcom').focus(); return; }
  if (!guardada && RED.ver === '3' && !c.usuario) { $('#redusu').focus(); return; }
  try { localStorage.setItem('ondi.scanner.snmp', JSON.stringify({ ver: RED.ver, usu: c.usuario, auth: c.auth, priv: c.priv })); } catch (e) {}   // nunca las claves
  const cuerpo = Object.assign(guardada ? {} : c, { equipos: $('#redeq').value.trim(), guardar: !guardada && $('#redrec').checked, guardada, lugar: ST.lugar });
  const ac = new AbortController(); RED.corre = ac; $('#redir').textContent = t('Parar'); $('#redpop').hidden = true; $('#redbtn').setAttribute('aria-expanded', 'false');
  let total = 0, hechos = 0, snmp = 0, leidos = 0, errores = [], fin = null, nadie = false;
  const pie = t => { $('#pie').textContent = t; }, prog = () => { $('#prog').hidden = false; $('#prog i').style.width = (total ? 100 * hechos / total : 0) + '%'; };
  try {
    const r = await fetch('/api/red', { method: 'POST', headers: { 'X-Ondi-UI': TOKEN, 'Content-Type': 'application/json' }, body: JSON.stringify(cuerpo), signal: ac.signal });
    if (!r.ok) { let m = ''; try { m = (await r.json()).error; } catch (_) {} throw new Error(m || 'Error ' + r.status); }
    const rd = r.body.getReader(), td = new TextDecoder(); let buf = '';
    for (;;) { const { value, done } = await rd.read(); if (done) break; buf += td.decode(value, { stream: true }); let i;
      while ((i = buf.indexOf('\n')) >= 0) { const o = JSON.parse(buf.slice(0, i)); buf = buf.slice(i + 1);
        if (o.t === 'inicio') total = o.total; else if (o.t === 'avance') hechos = o.hechos; else if (o.t === 'snmp') snmp++; else if (o.t === 'leido') leidos++;
        else if (o.t === 'error') errores.push(o.ip + ': ' + tS(o.error)); else if (o.t === 'nadie') nadie = true; else if (o.t === 'fin') fin = o;
        prog(); pie(o.t === 'leyendo' ? t('Leyendo {ip}: bocas, VLAN, tabla de MAC y vecinos…', { ip: o.ip }) : t('Preguntando por SNMP: {h} de {n} · {c} contestaron', { h: hechos, n: total, c: snmp })); } }
  } catch (e) { RED.corre = null; $('#redir').textContent = t('Leer switches'); $('#prog').hidden = true; pie(''); if (e.name !== 'AbortError') toast(tS(e.message)); pintar(); return; }
  RED.corre = null; $('#redir').textContent = t('Leer switches'); $('#prog').hidden = true;
  if (!fin) { pintar(); return; }
  if (fin.topologia) ST.topo = fin.topologia; if (fin.revision) ST.revision = fin.revision; if (fin.equipos && fin.equipos.length) { const sel = ST.sel; ST.filas = fin.equipos; ST.sel = sel; }
  const de = (ST.topo && ST.topo.equipos) || [], sw = de.filter(d => d.rol === 'switch').length, rt = de.filter(d => d.rol === 'router').length;
  if (nadie) toast(errores[0] || t('Ningún equipo contestó SNMP. Revisá la comunidad (o el usuario y las claves), que el equipo tenga SNMP prendido y que acepte consultas desde esta compu.'));
  else { toast(t('Listo: {s} switch(es), {r} router(s) y {v} VLAN.', { s: sw, r: rt, v: (ST.topo.vlans || []).length }) + (errores.length ? ' ' + t('{n} no se pudieron leer.', { n: errores.length }) : '')); ST.ver = 'red'; try { localStorage.setItem('ondi.scanner.vista', 'red'); } catch (e) {} }
  ST.fin = t('{n} contestaron SNMP · {l} leídos enteros', { n: snmp, l: leidos }) + (errores.length ? ' · ' + errores.slice(0, 2).join(' · ') : '');
  pintar();
}

// ----- escuchar al switch (LLDP/CDP) -----
$('#escbtn').addEventListener('click', async () => { const b = $('#escbtn'), est = $('#escest');
  if (b.dataset.corre) return; b.dataset.corre = '1'; b.disabled = true; let seg = 65; const tm = setInterval(() => { seg--; b.textContent = t('Escuchando… {n} s', { n: seg }); }, 1000); b.textContent = t('Escuchando…');
  try { const r = await fetch('/api/escuchar', { headers: { 'X-Ondi-UI': TOKEN } }); const txt = await r.text(); if (!r.ok) throw new Error(tS((JSON.parse(txt) || {}).error || 'Error'));
    const l = txt.trim().split('\n').map(x => JSON.parse(x)), f = l[l.length - 1];
    if (f.t === 'fin') { ST.topo = Object.assign(ST.topo || { equipos: [], vlans: [], redes: [] }, { escucha: f.vecino }); est.innerHTML = yoTexto(f.vecino); toast(t('El switch contestó: {n}', { n: f.vecino.nombre })); pintar(); }
    else if (f.t === 'no') est.textContent = tS(f.motivo);
    else est.textContent = t('En un minuto no llegó ningún aviso: el switch no tiene LLDP ni CDP prendido, o es uno no administrable. Probá con SNMP.'); }
  catch (e) { est.textContent = tS(e.message); }
  clearInterval(tm); delete b.dataset.corre; b.disabled = false; b.textContent = t('Escuchar al switch'); });
const yoTexto = v => `<b>${esc(v.nombre)}</b>${v.puerto ? ', ' + t('boca {b}', { b: `<b>${esc(v.puerto)}</b>` }) : ''}${v.vlan ? `, VLAN <b>${v.vlan}</b>${v.vlans && v.vlans[v.vlan] ? ' (' + esc(v.vlans[v.vlan]) + ')' : ''}` : ''} · ${t('por {x}', { x: esc(v.por) })}${v.ip ? ' · ' + esc(v.ip) : ''}`;

// ----- la vista «Red» -----
const dur = s => !s ? '' : s < 3600 ? Math.round(s / 60) + ' min' : s < 86400 ? Math.round(s / 3600) + ' h' : t('{n} días', { n: Math.round(s / 86400) });
function porMAC() { const m = new Map(); for (const r of ST.filas) if (r.mac && !r.falta) m.set(r.mac, r); return m; }
function pintarRed(F) {
  const el = $('#vred'), T = ST.topo;
  if (!T || !(T.equipos || []).length && !T.escucha) {
    el.innerHTML = `<div class="vr-vacio">${V.figura({ tipo: 'switch' })}<h2>${t('Las VLAN y las bocas de cada switch')}</h2><p>${t('Con la comunidad SNMP (o el usuario v3) del switch y del router, Ondi Scanner muestra en qué VLAN y en qué boca está cada equipo, el frente de cada switch y las otras redes para escanear. Solo lee: no cambia nada.')}</p>${CEL ? '' : `<button class="btn pri grande" data-abrir-red>${t('Leer switches y VLAN')}</button>`}</div>`;
    return; }
  const vl = T.vlans || [], col = id => V.colorVLAN(id, vl), eqs = porMAC(), cuenta = {}, todos = T.equipos || [];
  for (const r of ST.filas) if (r.vlan && !r.falta) cuenta[r.vlan] = (cuenta[r.vlan] || 0) + 1;
  let h = '';
  const yo = T.yo ? { nombre: T.yo.sw, puerto: T.yo.puerto, vlan: T.yo.vlan, por: 'SNMP', vlans: Object.fromEntries(vl.map(v => [v.id, v.nombre])) } : T.escucha;
  if (yo) h += `<div class="vr-yo"><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="4.5" width="18" height="11.5" rx="1.5"/><path d="M8 20h8M12 16v4"/></svg><span>${t('Esta compu está en {x}', { x: yoTexto(yo) })}</span></div>`;
  const prop = (T.redes || []).filter(p => !ST.filas.some(r => r.ip && enRed(r.ip, p.red)));
  if (prop.length) h += `<div class="vr-prop"><div><b>${prop.length === 1 ? t('El router tiene otra red') : t('El router tiene {n} redes más', { n: prop.length })}</b><span>${prop.map(p => `<span class="mono">${esc(p.red)}</span>${p.vlan ? ` <span class="vlan" style="--vc:${col(p.vlan)}">VLAN ${p.vlan}${p.nombre ? ' · ' + esc(p.nombre) : ''}</span>` : ''}`).join(' · ')}</span><small>${t('Se escanean a través del router, desde esta compu: la MAC y el fabricante salen de la tabla ARP del router.')}</small></div><button class="btn pri" data-prop>${prop.length === 1 ? t('Escanear esa red') : t('Escanear esas redes')}</button></div>`;
  if (vl.length) h += `<div class="vr-vlans" role="group" aria-label="VLAN">${vl.map(v => `<button class="vr-vlan" data-vlan="${v.id}" aria-pressed="${ST.vlanF === v.id}" style="--vc:${col(v.id)}"><i></i><b>VLAN ${v.id}</b><span>${esc(v.nombre || '')}</span>${v.red ? `<span class="mono">${esc(v.red)}</span>` : ''}<em>${cuenta[v.id] || 0}</em></button>`).join('')}</div>`;
  for (const d of todos.filter(d => d.rol === 'switch')) {
    const sel = ST.boca && ST.boca.ip === d.ip ? ST.boca.n : null, bocas = (d.puertos || []).filter(p => !p.lag), arriba = bocas.filter(p => p.estado === 'arriba').length, poe = bocas.filter(p => p.poe === 'da').length;
    h += `<section class="vr-sw" data-ip="${esc(d.ip)}"><header><div class="vr-fig">${V.figura({ tipo: 'switch' })}</div><div><span class="ov-marca">${esc(d.marca || '')}</span><h3>${esc(d.nombre || d.ip)}</h3><span class="muted">${esc([d.modelo, d.ip, d.ubicacion].filter(Boolean).join(' · '))}</span></div>
      <dl><div><dt>${t('Bocas')}</dt><dd>${t('{a} de {n} conectadas', { a: arriba, n: bocas.length })}</dd></div>${poe ? `<div><dt>PoE</dt><dd>${t('{n} dando energía', { n: poe })}${d.poeW ? ` · ${t('{a} de {b} W', { a: d.poeUso || 0, b: d.poeW })}` : ''}</dd></div>` : ''}${d.uptime ? `<div><dt>${t('Prendido hace')}</dt><dd>${dur(d.uptime)}</dd></div>` : ''}${d.serie ? `<div><dt>${t('Serie')}</dt><dd class="mono">${esc(d.serie)}</dd></div>` : ''}</dl></header>
      <div class="vr-frente">${V.frente(d, { vlans: vl, equipos: eqs, sel, filtro: ST.vlanF })}</div>${sel ? bocaDetalle(d, d.puertos.find(p => p.n === sel), eqs, col) : `<p class="vr-ayuda muted">${t('Tocá una boca para ver qué tiene enchufado.')}</p>`}</section>`;
  }
  for (const d of todos.filter(d => d.rol === 'router')) h += `<section class="vr-rt"><div class="vr-fig">${V.figura({ tipo: 'router' })}</div><div><span class="ov-marca">${esc(d.marca || '')}</span><h3>${esc(d.nombre || d.ip)}</h3><span class="muted">${esc([d.modelo || d.descr, d.ip].filter(Boolean).join(' · '))}</span>
    <ul>${(d.redes || []).map(r => `<li>${r.vlan ? `<span class="vlan" style="--vc:${col(r.vlan)}">VLAN ${r.vlan}</span>` : `<span class="vlan" style="--vc:#8D979F">${esc(r.if || '')}</span>`}<span class="mono">${esc(r.red)}</span><span class="muted">${t('puerta de enlace {ip}', { ip: esc(r.ip) })}</span></li>`).join('')}</ul>${d.arp ? `<small class="muted">${t('{n} equipos en su tabla ARP', { n: d.arp })}</small>` : ''}</div></section>`;
  const otros = todos.filter(d => d.rol === 'equipo');
  if (otros.length) h += `<p class="vr-otros muted">${t('También contestaron SNMP:')} ${otros.map(d => `<b>${esc(d.nombre || d.ip)}</b> <span class="mono">${esc(d.ip)}</span>`).join(' · ')}</p>`;
  // los equipos por VLAN
  const grupos = new Map(); for (const r of F) { if (r.falta) continue; const k = r.vlan || 0; if (!grupos.has(k)) grupos.set(k, []); grupos.get(k).push(r); }
  const ord = [...grupos.keys()].filter(k => !ST.vlanF || k === ST.vlanF).sort((a, b) => (a || 1e4) - (b || 1e4));
  h += ord.map(k => { const v = vl.find(x => x.id === k); return `<section class="vr-grupo" style="--vc:${col(k)}"><h4><i></i>${k ? `VLAN ${k}${v && v.nombre ? ' · ' + esc(v.nombre) : ''}` : t('Sin VLAN conocida')}<span class="muted">${grupos.get(k).length}</span>${v && v.red ? `<span class="mono muted">${esc(v.red)}</span>` : ''}</h4>
    <div class="vr-lista">${grupos.get(k).map(r => `<button class="vr-eq${ST.sel === kDe(r) ? ' sel' : ''}" data-k="${esc(kDe(r))}"><span class="vr-mini">${V.figura(r, null, semDe(r))}</span><span><b>${esc(r.nombre || r.modelo || r.web || queEs(r))}</b><span class="mono">${esc(r.ip)}</span></span><span class="vr-boca">${r.puerto ? `${esc(r.sw)} · ${esc(r.puerto)}` : ''}</span></button>`).join('')}</div></section>`; }).join('');
  el.innerHTML = h;
}
function bocaDetalle(d, p, eqs, col) {
  if (!p) return '';
  const macs = Object.keys(p.macs || {}), en = macs.map(m => eqs.get(m)).filter(Boolean), sin = macs.filter(m => !eqs.get(m));
  const est = p.estado === 'arriba' ? t('Conectada a {v}', { v: p.vel >= 1000 ? p.vel / 1000 + ' Gb/s' : p.vel + ' Mb/s' }) : p.estado === 'apagado' ? t('Apagada por el administrador') : t('Sin cable o sin equipo');
  return `<div class="vr-boca-det"><div class="vr-bt"><b>${t('Boca {n}', { n: p.n })} · ${esc(p.nombre)}</b>${p.alias ? `<span>«${esc(p.alias)}»</span>` : ''}<button class="cerrar" data-boca-cerrar aria-label="${t('Cerrar')}">×</button></div>
    <div class="vr-bchips"><span class="et ${p.estado === 'arriba' ? 'nuevo' : 'gris'}">${est}</span>${p.pvid ? `<span class="vlan" style="--vc:${col(p.pvid)}">${t('VLAN {n} sin etiqueta', { n: p.pvid })}</span>` : ''}${(p.tag || []).length ? `<span class="vlan raya">${t('Etiquetadas: {l}', { l: p.tag.join(', ') })}</span>` : ''}${p.poe === 'da' ? `<span class="poe">${t('Dando PoE')}</span>` : p.poe === 'falla' ? `<span class="et roja">${t('Falla de PoE')}</span>` : ''}${p.fibra ? '<span class="et gris">SFP</span>' : ''}${p.agg ? `<span class="et gris">${t('Parte de {x}', { x: esc(p.agg) })}</span>` : ''}</div>
    ${p.vecino ? `<p class="vr-vec"><b>${esc(p.vecino.por)}:</b> ${t('del otro lado está {x}', { x: `<b>${esc(p.vecino.nombre)}</b>` })}${p.vecino.puerto ? ' (' + t('boca {b}', { b: esc(p.vecino.puerto) }) + ')' : ''}${p.vecino.ip ? ' · <span class="mono">' + esc(p.vecino.ip) + '</span>' : ''}${p.vecino.switch ? '. ' + t('Es un enlace entre equipos de red: lo que pasa por acá no está enchufado acá.') : ''}</p>` : ''}
    ${en.length ? `<div class="vr-lista">${en.map(r => `<button class="vr-eq" data-k="${esc(kDe(r))}"><span class="vr-mini">${V.figura(r, null, semDe(r))}</span><span><b>${esc(r.nombre || r.modelo || r.web || queEs(r))}</b><span class="mono">${esc(r.ip)}</span></span><span class="vr-boca">${esc(r.fab || '')}</span></button>`).join('')}</div>` : ''}
    ${sin.length ? `<p class="muted vr-macs">${t(en.length ? 'Y además {n} MAC que no están en el escaneo:' : '{n} MAC que no están en el escaneo:', { n: sin.length })} ${sin.slice(0, 6).map(m => `<span class="mono">${esc(m)}</span>`).join(', ')}${sin.length > 6 ? '…' : ''}</p>` : !en.length && !p.vecino ? `<p class="muted">${t('El switch no aprendió ningún equipo en esta boca.')}</p>` : ''}</div>`;
}
const enRed = (ip, cidr) => { const [b, n] = cidr.split('/'), a = x => x.split('.').reduce((s, y) => s * 256 + +y, 0), k = 2 ** (32 - n); return Math.floor(a(ip) / k) === Math.floor(a(b) / k); };
$('#vred').addEventListener('click', e => {
  const b = e.target.closest('.boca[data-n]'); if (b) { const ip = b.closest('.vr-sw').dataset.ip, n = +b.dataset.n; ST.boca = ST.boca && ST.boca.ip === ip && ST.boca.n === n ? null : { ip, n }; pintar(); const x = document.querySelector(`.vr-sw[data-ip="${ip}"] .boca[data-n="${n}"]`); if (x) x.focus({ preventScroll: true }); return; }
  if (e.target.closest('[data-boca-cerrar]')) { ST.boca = null; pintar(); return; }
  const v = e.target.closest('[data-vlan]'); if (v) { ST.vlanF = ST.vlanF === +v.dataset.vlan ? 0 : +v.dataset.vlan; pintar(); return; }
  const q = e.target.closest('.vr-eq[data-k]'); if (q) { ST.sel = ST.sel === q.dataset.k ? null : q.dataset.k; pintar(); return; }
  if (e.target.closest('[data-abrir-red]')) { e.stopPropagation(); $('#redbtn').click(); return; }
  if (e.target.closest('[data-prop]')) { const l = (ST.topo.redes || []).filter(p => !ST.filas.some(r => enRed(r.ip, p.red))).map(p => p.red); $('#red').value = l.join(', '); toast(t('Se escanean {l} a través del router', { l: l.join(', ') })); escanear(); } });
$('#vred').addEventListener('keydown', e => { const b = e.target.closest('.boca[data-n]'); if (b && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); b.dispatchEvent(new MouseEvent('click', { bubbles: true })); } });

// ----- las bocas en CSV (la vista «Red» baja esto) -----
function csvBocas() { const eqs = porMAC(), L = [['Switch', t('IP del switch'), t('Boca'), t('Nombre'), t('Descripción'), t('Estado'), t('Velocidad (Mb/s)'), 'VLAN', t('Etiquetadas'), 'PoE', t('Vecino'), t('Equipos (IP · nombre · MAC)')]];
  for (const d of (ST.topo.equipos || []).filter(d => d.rol === 'switch')) for (const p of d.puertos || []) { if (p.lag) continue;
    L.push([d.nombre, d.ip, p.n, p.nombre, p.alias, t({ arriba: 'Conectada', abajo: 'Sin cable', apagado: 'Apagada' }[p.estado] || p.estado || ''), p.vel || '', p.pvid || '', (p.tag || []).join(' '), t({ da: 'Da energía', busca: 'Sin equipo PoE', apagado: 'Apagado', falla: 'Falla' }[p.poe] || ''), p.vecino ? `${p.vecino.por}: ${p.vecino.nombre} ${p.vecino.puerto || ''}`.trim() : '',
      Object.keys(p.macs || {}).map(m => { const r = eqs.get(m); return r ? `${r.ip} · ${r.nombre || r.modelo || queEs(r)} · ${m}` : m; }).join(' | ')]); }
  return L; }
