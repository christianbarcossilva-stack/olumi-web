/* Ondi · Herramientas: «Escaneo de red», con Ondi Scanner abierto en la laptop del técnico.
   (12/12) Ondi Wifi y Ondi Cámaras dejaron de estar acá: son páginas propias en ondi/herr/<herramienta>/ y Ondi web las muestra
   adentro con ?en=ondi. Usa lo que ya tiene la app (S, SB, orgId, toast). */
(function () {
'use strict';
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const $ = s => document.querySelector(s), ls = { get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }, set(k, v) { try { localStorage.setItem(k, v); } catch (e) {} } };
const dec = (v, n = 1) => (Math.round(v * 10 ** n) / 10 ** n).toString().replace('.', ',');
const movil = /iPhone|iPad|iPod|Android/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const css = `
.hwrap{display:grid;grid-template-columns:minmax(0,1fr);gap:16px;min-width:0}
#herbox,.hwrap>*,.hl>*{min-width:0}
.hbar{display:flex;flex-wrap:wrap;gap:8px;align-items:center}
.hbar .grow{flex:1}
.hseg{display:inline-flex;max-width:100%;overflow-x:auto;scrollbar-width:none;border:1px solid var(--line);border-radius:10px;background:var(--surface);min-width:0;flex:0 1 auto}
.hseg button{border:0;background:none;padding:7px 11px;font-size:13.5px;color:var(--muted);white-space:nowrap}
.hseg button+button{border-left:1px solid var(--line)}
.hseg button[aria-pressed="true"]{background:var(--accent-soft);color:var(--ink);font-weight:600}
.hay{display:flex;flex-wrap:wrap;gap:8px 14px;align-items:center;padding:12px 14px;border:1px solid var(--line);border-radius:12px;background:var(--surface)}
.hay b{font-weight:600}.hay .dot{width:9px;height:9px;border-radius:50%;background:var(--muted)}.hay .dot.ok{background:var(--ok)}.hay .dot.no{background:var(--crit)}
.hay form{display:flex;gap:8px;align-items:center}.hay input{width:110px;padding:7px 9px;border:1px solid var(--line);border-radius:8px;background:var(--bg);font-family:var(--f-mono);letter-spacing:.12em}
.hchips{display:flex;flex-wrap:wrap;gap:6px}.hchips button{border:1px solid var(--line);background:var(--surface);border-radius:16px;padding:5px 11px;font-size:13px;font-family:var(--f-mono);color:var(--muted)}
.hchips button:hover{color:var(--ink);border-color:var(--accent)}
.hprog{height:6px;border-radius:3px;background:var(--sunken);overflow:hidden}.hprog i{display:block;height:100%;background:var(--accent);transition:width .2s}
.htab td,.htab th{white-space:nowrap}.htab td.w{white-space:normal;min-width:140px}
.hpto{display:inline-block;font-family:var(--f-mono);font-size:11.5px;border:1px solid var(--line);border-radius:6px;padding:0 5px;margin:1px 2px 1px 0;color:var(--muted)}
.hnota{font-size:12.5px;color:var(--muted);margin:0}
`;
if (!document.getElementById('hcss')) { const st = document.createElement('style'); st.id = 'hcss'; st.textContent = css; document.head.appendChild(st); }

/* ======================================================================
   Ondi Scanner (el programa de la laptop)
   ====================================================================== */
const AY = { url: 'http://127.0.0.1:47800', est: undefined, cod: ls.get('ondi.tec.cod') || '' };
async function ayHola() {
  try { const r = await fetch(AY.url + '/hola', { headers: AY.cod ? { 'X-Ondi-Codigo': AY.cod } : {}, signal: AbortSignal.timeout ? AbortSignal.timeout(2500) : undefined }); AY.est = await r.json(); }
  catch (e) { AY.est = false; }
  return AY.est; }
const ayListo = () => AY.est && AY.est.ok && AY.est.emparejado;
async function ayPost(path, body, alTexto, signal) {
  const r = await fetch(AY.url + path, { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Ondi-Codigo': AY.cod }, body: JSON.stringify(body), signal });
  if (!r.ok) { let e = ''; try { e = (await r.json()).error; } catch (_) {} if (r.status === 401) { AY.est = Object.assign({}, AY.est, { emparejado: false }); e = 'El código de emparejado cambió. Ponelo de nuevo.'; } throw new Error(e || 'Error ' + r.status); }
  const rd = r.body.getReader(), td = new TextDecoder();
  for (;;) { const { value, done } = await rd.read(); if (done) break; alTexto(td.decode(value, { stream: true })); } }
async function ayUltimo() { const r = await fetch(AY.url + '/ultimo', { headers: { 'X-Ondi-Codigo': AY.cod } }); if (r.status === 401) { AY.est = Object.assign({}, AY.est, { emparejado: false }); throw new Error('El código de emparejado cambió. Ponelo de nuevo.'); } if (!r.ok) throw new Error('Ondi Scanner no contestó (versión 1.3 o más nueva).'); return r.json(); }

const SO = /Win/i.test(navigator.platform || navigator.userAgent) ? 'win' : /Mac/i.test(navigator.platform || '') && !movil ? 'mac' : movil ? 'movil' : 'otro';
const safari = /Safari/.test(navigator.userAgent) && !/Chrome|Chromium|Edg|Firefox/.test(navigator.userAgent);
const DESC = '../scanner/descargas/';
function ayHtml(para) {
  if (AY.est === undefined) return `<div class="hay"><span class="dot"></span><span>Buscando Ondi Scanner en esta compu…</span></div>`;
  if (AY.est === false) {
    const bW = `<a class="btn sm${SO === 'win' ? ' pri' : ''}" href="${DESC}OndiScanner.exe" download>Bajar Ondi Scanner para Windows</a>`, bM = `<a class="btn sm${SO === 'mac' ? ' pri' : ''}" href="${DESC}OndiScanner-Mac.zip" download>Bajar Ondi Scanner para Mac</a>`;
    const bajar = SO === 'mac' ? bM : SO === 'win' ? bW : bW + ' ' + bM;
    const abrir = SO === 'mac' ? 'Abrí el zip y después «Ondi Scanner». Si la Mac dice «No se abrió», tocá <b>Listo</b> (no lo mandes al basurero), andá a Configuración del Sistema → Privacidad y seguridad, bajá hasta abajo y tocá <b>Abrir igual</b>. Es una sola vez.'
      : SO === 'win' ? 'Abrí el archivo. La primera vez Windows puede avisar: tocá «Más información» → «Ejecutar de todas formas».' : 'Abrilo. La primera vez Windows o la Mac piden confirmar (en la página «Qué es» están los pasos).';
    return `<div class="hay" style="display:grid;gap:8px"><div style="display:flex;gap:10px;align-items:center"><span class="dot no"></span><b>${SO === 'movil' ? para + ' se hace desde la laptop' : 'Falta abrir Ondi Scanner en esta compu'}</b></div>
    <p class="muted" style="margin:0">${para} usa Ondi Scanner, nuestro programa gratis para la laptop del técnico: el navegador solo no puede recorrer la red del cliente ni leer el wifi. Se baja una vez y no se instala nada.</p>
    ${SO === 'movil' ? '<p class="muted" style="margin:0">Abrí Ondi en una laptop con Windows o Mac y entrá acá mismo. Para escanear solo la red desde este teléfono: abrí Ondi Scanner en la laptop, tocá <b>Celular → Prender</b> y escaneá el código QR con la cámara. <a href="../scanner/#celular" target="_blank" rel="noopener">Cómo es</a></p>' : `<ol class="how" style="margin:0"><li>${bajar} <a href="../scanner/" target="_blank" rel="noopener">Qué es</a></li><li>${abrir}</li>
      <li>Arriba a la derecha de Ondi Scanner tocá <b>Ondi web</b>: ahí está el código de 6 números. Ponelo acá.</li></ol>
    <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center"><button class="btn sm" data-h="ayre">Ya lo abrí, buscar de nuevo</button>${safari ? '<span class="muted"><b>Usá Chrome:</b> Safari no deja que la página hable con el programa.</span>' : ''}</div>`}</div>`; }
  if (!AY.est.emparejado) return `<div class="hay"><span class="dot"></span><b>Ondi Scanner está abierto</b><span class="muted">Poné el código de 6 números que aparece en su botón «Ondi web».</span>
    <form data-hf="aycod"><input id="aycod" inputmode="numeric" maxlength="6" autocomplete="off" placeholder="000000" aria-label="Código de emparejado"><button class="btn sm pri" type="submit">Conectar</button></form></div>`;
  const R = AY.est.redes && AY.est.redes[0];
  return `<div class="hay"><span class="dot ok"></span><b>Ondi Scanner conectado</b><span class="muted">${esc(AY.est.equipo || '')} · ${esc(AY.est.so || '')}${R ? ' · ' + esc(R.ip) : ''}</span><span class="grow" style="flex:1"></span><button class="btn sm" data-h="ayoff">Desconectar</button></div>`; }

/* ======================================================================
   Escaneo de red
   ====================================================================== */
const ES = { filas: [], total: 0, hechos: 0, corre: null, red: '', puertos: true, q: '', fin: null, cli: '', agregados: {} };
const TIPN = { camara: 'Cámara o grabador', router: 'Router', ap: 'Access point', switch: 'Switch', impresora: 'Impresora', pc: 'Computadora', nas: 'Almacenamiento (NAS)', iot: 'Equipo IoT', sensor_puerta: 'Equipo IoT', movil: 'Celular o compu', otro: 'Otro' };
const MARCA = f => /hikvision/i.test(f) ? 'hikvision' : /dahua/i.test(f) ? 'dahua' : /ubiquiti/i.test(f) ? 'unifi' : /mikrotik|routerboard/i.test(f) ? 'mikrotik' : /tp-?link/i.test(f) ? 'tplink' : /intelbras/i.test(f) ? 'intelbras' : /espressif|sonoff|itead/i.test(f) ? 'sonoff' : /cisco|meraki/i.test(f) ? 'cisco' : 'otra';
function escaneoHtml() {
  if (!ES.red && AY.est && AY.est.redes && AY.est.redes[0]) ES.red = AY.est.redes[0].red;
  const q = ES.q.toLowerCase(), F = ES.filas.filter(r => !q || [r.ip, r.nombre, r.fab, r.web, r.mac, TIPN[r.tipo]].join(' ').toLowerCase().includes(q)), pct = ES.total ? Math.round(ES.hechos / ES.total * 100) : 0;
  const sites = A.S.sites || [];
  return `<div class="hwrap">${ayHtml('El escaneo')}
    <div class="card pad"><form class="hbar" data-hf="scan"><label class="fld" style="margin:0;min-width:200px;flex:1">Red a recorrer<input id="hred" class="mono" value="${esc(ES.red)}" placeholder="192.168.1.0/24" autocomplete="off" spellcheck="false"></label>
      <label class="chk" style="align-self:end;padding-bottom:8px"><input type="checkbox" id="hpto" ${ES.puertos ? 'checked' : ''}> Buscar puertos (cámaras, routers, web)</label>
      <button class="btn ${ES.corre ? 'danger' : 'pri'}" style="align-self:end" type="submit">${ES.corre ? 'Parar' : 'Escanear'}</button>${ayListo() && !ES.corre ? '<button class="btn" style="align-self:end" type="button" data-h="estraer" title="Lo último que escaneaste en Ondi Scanner, con sus cámaras, notas y cambios">Traer de Ondi Scanner</button>' : ''}</form>
      ${ES.corre || ES.fin ? `<div style="margin-top:12px"><div class="hprog"><i style="width:${ES.corre ? pct : 100}%"></i></div><p class="hnota" style="margin-top:6px">${ES.corre ? `Recorriendo ${ES.hechos} de ${ES.total}…` : esc(ES.fin)}</p></div>` : '<p class="hnota" style="margin-top:10px">Recorre una red de hasta 4096 direcciones desde esta compu: quién responde, fabricante por la MAC, nombre y qué puertos tiene abiertos. Una /24 tarda entre 10 y 40 segundos.</p>'}</div>
    ${ES.filas.length ? `<div class="card pad"><div class="hbar" style="margin-bottom:10px"><b>${ES.filas.length} equipos</b><input id="hesq" placeholder="Filtrar por IP, marca o nombre" value="${esc(ES.q)}" style="flex:1;min-width:160px;padding:7px 10px;border:1px solid var(--line);border-radius:8px;background:var(--surface)">
        <label class="muted" style="font-size:13px;display:flex;gap:6px;align-items:center">Agregar a<select id="hescli" style="padding:6px 8px;border:1px solid var(--line);border-radius:8px;background:var(--surface)"><option value="">elegí un cliente</option>${sites.map(s => `<option value="${esc(s.id)}" ${ES.cli === s.id ? 'selected' : ''}>${esc(s.name)}</option>`).join('')}</select></label>
        <button class="btn sm" data-h="esadd">Agregar todos</button><button class="btn sm" data-h="escsv">Bajar la lista</button></div>
      <div class="tscroll"><table class="htab"><thead><tr><th>IP</th><th>Qué es</th><th>Fabricante</th><th>Nombre o página</th><th>MAC</th><th>Puertos</th><th></th></tr></thead><tbody>
      ${F.map(r => { const k = ES.cli + ':' + (r.k || r.ip); return `<tr><td class="mono">${esc(r.ip)}${r.ms != null ? `<div class="muted" style="font-size:11.5px">${dec(r.ms, 0)} ms</div>` : ''}</td><td>${esc(TIPN[r.tipo] || 'Otro')}</td><td class="w">${esc(r.fab || '—')}</td><td class="w">${esc(r.nombre || r.web || '—')}</td><td class="mono" style="font-size:12.5px">${esc(r.mac || '—')}</td>
        <td class="w">${(r.puertos || []).map((p, i) => `<span class="hpto" title="${esc(r.que[i] || '')}">${p}</span>`).join('') || '—'}</td>
        <td><div class="cfga">${(r.puertos || []).some(p => [80, 443, 8080, 8443].includes(p)) ? `<a class="btn sm" href="${r.puertos.includes(80) || r.puertos.includes(8080) ? 'http' : 'https'}://${esc(r.ip)}${r.puertos.includes(80) ? '' : r.puertos.includes(8080) ? ':8080' : r.puertos.includes(443) ? '' : ':8443'}/" target="_blank" rel="noopener">Abrir</a>` : ''}
          ${r.fab === 'Esta compu' ? '' : ES.agregados[k] ? '<span class="pill ok">Agregado</span>' : `<button class="btn sm" data-hadd="${esc(r.k || r.ip)}">Agregar</button>`}</div></td></tr>`; }).join('')}</tbody></table></div></div>` : ''}</div>`; }
async function esCorrer() {
  if (ES.corre) { ES.corre.abort(); return; }
  ES.red = ($('#hred') || {}).value.trim(); ES.puertos = !!($('#hpto') || {}).checked;
  if (!ayListo()) { A.toast('Primero abrí Ondi Scanner y conectalo'); return; }
  ES.filas = []; ES.hechos = 0; ES.total = 0; ES.fin = null; const ac = new AbortController(); ES.corre = ac; montar(); let buf = '';
  try { await ayPost('/escanear', { red: ES.red, puertos: ES.puertos }, t => { buf += t; let i; while ((i = buf.indexOf('\n')) >= 0) { const ln = buf.slice(0, i); buf = buf.slice(i + 1); if (!ln) continue; const o = JSON.parse(ln);
      if (o.t === 'inicio') ES.total = o.total; else if (o.t === 'avance') ES.hechos = o.hechos; else if (o.t === 'equipo') ES.filas.push(o); else if (o.t === 'fin') ES.fin = `Listo: ${o.encontrados} equipos en ${dec(o.seg)} s.`; }
      montarLuego(); }, ac.signal); }
  catch (e) { ES.fin = e.name === 'AbortError' ? 'Cortado.' : /Failed to fetch|NetworkError|Load failed/.test(e.message) ? 'Se cortó la conexión con Ondi Scanner.' : e.message; }
  ES.corre = null; montar(); }
// «Mandar a Ondi» desde Ondi Scanner: trae su último escaneo tal cual (sin volver a recorrer la red)
async function esTraer() {
  try { const d = await ayUltimo(); ES.filas = (d.equipos || []).filter(r => !r.falta); ES.red = d.red || ES.red; ES.total = ES.hechos = 0;
    ES.fin = ES.filas.length ? `Traído de Ondi Scanner: ${ES.filas.length} equipos${d.lugar ? ' de «' + d.lugar + '»' : ''}${d.fecha ? ', escaneados el ' + new Date(d.fecha).toLocaleString('es-UY') : ''}` : 'Ondi Scanner todavía no escaneó nada.'; }
  catch (e) { ES.fin = e.message; }
  montar(); }
async function esAgregarTodos() {
  const st = (A.S.sites || []).find(s => s.id === ES.cli); if (!st) { A.toast('Elegí a qué cliente agregarlos'); const s = $('#hescli'); if (s) s.focus(); return; }
  const L = ES.filas.filter(r => r.fab !== 'Esta compu' && !ES.agregados[ES.cli + ':' + (r.k || r.ip)]); if (!L.length) { A.toast('Ya están todos agregados'); return; }
  let n = 0; for (const r of L) { if (await esAgregar(r.k || r.ip, true)) n++; }
  A.toast(`Agregados ${n} equipos a ${st.name}: aparecen en Equipos y en la maqueta «sin ubicar»`); montar(); }
async function esAgregar(clave, callado) {
  const st = (A.S.sites || []).find(s => s.id === ES.cli); if (!st) { A.toast('Elegí a qué cliente agregarlo'); const s = $('#hescli'); if (s) s.focus(); return; }
  const r = ES.filas.find(x => (x.k || x.ip) === clave); if (!r) return false; const ip = r.ip;
  const row = { org_id: st.org_id, site_id: st.id, marca: MARCA(r.fab + ' ' + r.web), tipo: ['camara', 'router', 'ap', 'switch'].includes(r.tipo) ? r.tipo : 'otro', nombre: (r.nombre || r.web || ((r.fab && !/privada/.test(r.fab) ? r.fab.split(/[ ,]/)[0] + ' ' : '') + ip)).slice(0, 80), ip, modelo: null, notas: r.mac ? 'MAC ' + r.mac : null };
  if (r.modelo) row.modelo = String(r.modelo).slice(0, 80);
  if (r.nota || r.serie) row.notas = [r.mac ? 'MAC ' + r.mac : '', r.serie ? 'Serie ' + r.serie : '', r.nota || ''].filter(Boolean).join(' · ').slice(0, 300);
  const q = await A.SB.from('ondi_equipos').insert(row).select().single();
  if (q.error) { A.toast(A.errTxt(q.error)); return false; }
  if (A.S.man && A.S.man[st.id]) A.S.man[st.id].push(q.data); if (A.S.eq) delete A.S.eq[st.id];
  ES.agregados[ES.cli + ':' + clave] = 1; if (!callado) { A.toast('Agregado a ' + st.name + ': aparece en Equipos y en la maqueta «sin ubicar»'); montar(); } return true; }
function esCSV() {
  const L = [['IP', 'Qué es', 'Fabricante', 'Nombre', 'Página', 'MAC', 'Puertos', 'ms']].concat(ES.filas.map(r => [r.ip, TIPN[r.tipo] || '', r.fab, r.nombre, r.web, r.mac, (r.puertos || []).join(' '), r.ms == null ? '' : r.ms]));
  const b = new Blob(['﻿' + L.map(f => f.map(x => '"' + String(x == null ? '' : x).replace(/"/g, '""') + '"').join(';')).join('\r\n')], { type: 'text/csv' });
  const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = 'escaneo-' + (ES.red || 'red').replace(/[^\d]+/g, '-') + '.csv'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000); }

/* ======================================================================
   Montaje y eventos
   ====================================================================== */
let actual = null, ultimoBox = null, A = { S: { sites: [] }, toast: m => console.log(m), errTxt: e => e.message, render() {}, orgId: () => '', SB: null };
let traerPend = /[?&]scanner=1/.test(location.search);   // vino de «Mandar a Ondi» en Ondi Scanner
function montar(app) { if (app) A = app;
  const box = $('#herbox'); if (!box) return; const t = box.dataset.h; actual = t;
  if (t === 'escaneo' && traerPend && ayListo() && !ES.corre) { traerPend = false; esTraer(); return; }
  if (t !== 'escaneo') return;
  if (AY.est === undefined) ayHola().then(() => montar());
  const ae = document.activeElement, foco = ae && box.contains(ae) && ae.id ? [ae.id, ae.selectionStart, ae.selectionEnd] : null;
  box.innerHTML = escaneoHtml();
  if (foco) { const e = document.getElementById(foco[0]); if (e) { e.focus(); try { if (foco[1] != null) e.setSelectionRange(foco[1], foco[2]); } catch (_) {} } }
  if (box !== ultimoBox) { ultimoBox = box; enganchar(box); } }
let tml = 0; function montarLuego() { clearTimeout(tml); tml = setTimeout(montar, 120); }

function enganchar(box) {
  box.addEventListener('click', async e => { const b = e.target.closest('[data-h],[data-hadd],[data-hcopia]'); if (!b || !box.contains(b)) return;
    if (b.dataset.hcopia) { try { await navigator.clipboard.writeText(b.dataset.hcopia); A.toast('Copiado. Pegalo en la Terminal y apretá Enter'); } catch (er) { A.toast('Seleccioná el texto y copialo a mano'); } return; }
    if (b.dataset.hadd) { esAgregar(b.dataset.hadd); return; }
    const h = b.dataset.h;
    if (h === 'ayre') { AY.est = undefined; montar(); return; }
    if (h === 'ayoff') { AY.cod = ''; ls.set('ondi.tec.cod', ''); AY.est = Object.assign({}, AY.est, { emparejado: false }); montar(); return; }
    if (h === 'escsv') { esCSV(); return; }
    if (h === 'estraer') { esTraer(); return; }
    if (h === 'esadd') { esAgregarTodos(); return; } });
  box.addEventListener('submit', async e => { const f = e.target.closest('[data-hf]'); if (!f) return; e.preventDefault(); const k = f.dataset.hf;
    if (k === 'aycod') { const v = ($('#aycod').value || '').replace(/\D/g, ''); if (v.length !== 6) { A.toast('Son 6 números'); return; } AY.cod = v; ls.set('ondi.tec.cod', v); await ayHola(); if (!AY.est || !AY.est.emparejado) A.toast('Ese código no coincide con el de la ventana de Ondi Scanner'); montar(); return; }
    if (k === 'scan') { esCorrer(); return; } });
  box.addEventListener('input', e => { if (e.target.id === 'hesq') { ES.q = e.target.value; montarLuego(); } });
  box.addEventListener('change', e => { if (e.target.id === 'hescli') { ES.cli = e.target.value; montar(); } });
}

window.OndiHerr = { montar, ver: 3 };
})();
