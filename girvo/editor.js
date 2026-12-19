// Girvo · el editor de un flujo: el dibujo (pasos, cables y notas), el panel de cada paso, probar, publicar y versiones.
// Se edita un borrador que se guarda solo; lo que está funcionando no cambia hasta tocar «Publicar».
// Usa lo de app.js (S, sb, $, esc, icon, toast, confirmar, menu, bloque, ajustesDe, corridas…).
const W = 224, P = 60;                                           // ancho de cada paso y margen del dibujo
const IDIOMA = { es: 'español', pt: 'portugués', en: 'inglés' };
const RUTA = new Set(['si.campo', 'elegir.campo', 'para.cada.lista', 'solo.nuevos.lista', 'texto.leer.campo', 'calcular.formula']);   // campos donde va el nombre del dato, sin llaves
const COLORES = ['#F0BE62', '#1FD1B2', '#6AA8FF', '#F28DB2', '#A9AFBB'];
const corto = (t, n = 28) => { t = String(t ?? '').replace(/\s+/g, ' ').trim(); return t.length > n ? t.slice(0, n - 1) + '…' : t; };
// Debajo del nombre de cada paso: lo más importante de sus ajustes, en palabras.
const SUB = {
  'whatsapp.entra': a => `Número «${a.instancia}»${a.mios ? ' · también lo tuyo' : ''}`,
  'correo.entra': a => a.usuario || 'Falta el usuario',
  'disparo.aviso': () => 'Desde una app', 'disparo.pedido': () => 'La app espera la respuesta', 'disparo.flujo': () => 'Sub-flujo', 'disparo.falla': () => 'Flujo de errores',
  'disparo.hora': a => `${(a.dias || []).join(', ')} · ${(a.horas || []).join(', ')}`,
  'disparo.cada': a => `Cada ${a.cada} ${a.unidad}`,
  'disparo.evento': a => String(a.tipos || '').trim() || 'Todo lo de las apps',
  'contactos.filtrar': a => { const n = Object.keys(a.bloqueados || {}).length + (a.nombres || []).length; return `${n} protegido${n === 1 ? '' : 's'}${a.familia !== false ? ' + familia' : ''}`; },
  'audio.texto': a => `Si es audio · en ${IDIOMA[a.idioma] || a.idioma}`,
  'esperar': a => `${a.minutos} min · ${a.urgente_minutos} si es urgente`,
  'whatsapp.charla': a => `Últimos ${a.mensajes} mensajes`,
  'olumi.consultar': () => 'Quién es y sus pedidos',
  'ia.pensar': a => `Guarda en «${a.guardar_en}»`, 'ia.escribir': a => `Guarda en «${a.guardar_en}»`,
  'si': a => `${a.campo} ${(S.cat.bloques.si.campos.find(c => c.k === 'condicion').o.find(o => o[0] === a.condicion) || [, ''])[1]} ${['vacio', 'no_vacio', 'verdadero'].includes(a.condicion) ? '' : '«' + a.valor + '»'}`,
  'elegir': a => `Según ${a.campo || '…'}`, 'para.cada': a => `Cada «${a.como || 'item'}» de ${a.lista || '…'}`, 'solo.nuevos': a => `De ${a.lista || '…'}`,
  'calcular': a => corto(a.formula, 30) || 'Falta la fórmula', 'memoria.leer': a => `«${corto(a.clave, 22)}»`, 'memoria.guardar': a => `«${corto(a.clave, 22)}»`,
  'olumi.pedido': a => `Origen «${a.origen}»`, 'olumi.crear': a => (a.solo_guardar ? 'Solo guarda en la charla' : corto(a.titulo, 30)),
  'whatsapp.frenos': a => `Un aviso cada ${a.horas} h`,
  'whatsapp.responder': a => (a.aprobar ? 'Espera tu aprobación · ' : '') + (a.preguntar_falta ? 'pregunta lo que falta' : 'manda el texto'),
  'whatsapp.enviar': a => (a.aprobar ? 'Espera tu aprobación · ' : '') + `a ${corto(a.numero, 18) || '…'}`, 'whatsapp.avisarme': a => corto(a.texto, 30),
  'ia.agente': a => (S.d?.agentes || []).find(x => x.id === a.agente)?.nombre || 'Sin agente elegido',
  'flujo.llamar': a => (S.d?.flujos || []).find(x => x.id === a.flujo)?.nombre || 'Sin flujo elegido',
  'web.pedido': a => { try { return `${a.metodo} ${new URL(a.url).host}`; } catch { return a.url ? corto(a.url, 28) : 'Falta la dirección'; } },
  'webhook.responder': a => `Responde ${a.estado || 200}`, 'detener': a => corto(a.motivo, 30), 'texto.leer': a => `De ${a.campo || '…'}`, 'datos.editar': a => Object.keys(a.valores || {}).slice(0, 3).join(', ') || 'Sin datos todavía',
};
const salidasDe = n => { const b = bloque(n.bloque), a = n.ajustes || {};
  const s = n.bloque === 'elegir' ? b.salidas.filter(k => k === 'otro' || String(a[k] ?? '').trim() || S.def.enlaces.some(e => e.de === n.id && e.salida === k)) : b.salidas;
  return a.si_falla === 'error' ? [...s, 'error'] : s; };
const alto = n => Math.max(72, 26 + 24 * salidasDe(n).length);
const etiqueta = (n, s) => (s === 'sigue' ? '' : n.bloque === 'elegir' && 'abcd'.includes(s) ? corto(n.ajustes?.[s], 16) : S.cat.salidas[s] || s);
const puertoY = (n, s) => { const ss = salidasDe(n), i = Math.max(0, ss.indexOf(s)); return n.y + P + alto(n) * (i + 1) / (ss.length + 1); };
const hayCambios = () => !!(S.def && S.pub && !igual(S.def, S.pub));
const hayCambiosSinGuardar = () => !!S.pend;
const nodoSel = () => S.def?.nodos.find(n => n.id === S.sel);
const corridaSel = () => (S.sinCorrida ? undefined : corridas(S.f.pasos).find(c => c.id === S.corrida));
const elegidos = () => S.def.nodos.filter(n => S.multi.has(n.id) || n.id === S.sel);
const escribiendo = ev => ev.target.closest?.('input,textarea,select,[contenteditable]');

// ── Abrir un flujo ──
async function cargarFlujo(callado) {
  const id = (location.hash.match(/flujo=([0-9a-f-]{36})/) || [])[1]; if (!id) return;
  const { data, error } = await sb.rpc('auto_flujo', { flujo: id });
  if (error || !data) { if (!callado) { toast('No se pudo abrir el flujo'); location.hash = 'flujos'; } return; }
  const mismo = S.def && S.f?.id === data.id;
  if (mismo && data.version !== S.f.version && !igual(data.definicion, S.pub)) { toast(hayCambios() ? 'Alguien publicó otra versión mientras editabas: al publicar te va a avisar.' : 'Se publicó una versión nueva: se actualizó el dibujo.'); if (!hayCambios()) S.def = structuredClone(data.definicion); }
  S.pub = structuredClone(data.definicion || { nodos: [], enlaces: [] });
  if (!mismo) { S.def = structuredClone(data.borrador?.nodos ? data.borrador : S.pub); S.sinCorrida = false; S.reales = null; S.llaves = null; S.multi = new Set(); S.selNota = S.selEnlace = null; S.hist = [JSON.stringify(S.def)]; S.hi = 0; S.itab = 'ajustes'; S.pend = false; S.borradorEn = data.borrador_en; }
  S.f = data;
  const cs = corridas(data.pasos);
  if (S.siguiendo) S.corrida = cs.some(c => c.id === S.siguiendo.id) ? S.siguiendo.id : null;
  else if (!S.corrida || !cs.some(c => c.id === S.corrida)) S.corrida = cs[0]?.id || null;
  if (callado && document.querySelector('.fhead')) return refrescarFlujo();
  dibujarFlujo();
  const inf = JSON.parse(sessionStorage.getItem('girvo.informe') || 'null'); if (inf?.id === data.id) { sessionStorage.removeItem('girvo.informe'); verInforme(inf.filas); }
}
function dibujarFlujo() {
  document.body.classList.add('flujo');
  $('#app').innerHTML = `<div class="fhead" id="fhead"></div><div id="fcuerpo"></div>`;
  pintarCabeza(); pintarCuerpo();
}
function refrescarFlujo() { if (arr || union || pan || caja || asa) return; pintarCabeza(); if (S.tab === 'dibujo') { pintarLienzo(); pintarCorrida(); if (!document.activeElement?.closest('.insp')) pintarInsp(); } else if (!document.querySelector('.menu-pop')) pintarCuerpo(); }

function pintarCabeza() {
  const f = S.f, c = hayCambios(), box = $('#fhead'); if (!box) return;
  const est = !f.prendido ? ['Apagado', 'var(--muted)'] : f.modo === 'real' ? ['Funcionando', 'var(--pass)'] : ['En prueba', 'var(--warn)'];
  box.innerHTML = `<div class="miga"><a class="round sm" href="#flujos" aria-label="Volver a los flujos" title="Volver a los flujos">${icon('atras')}</a>
      <span style="min-width:0"><button class="titulo-f" data-ed="ajustes-flujo" title="Nombre, descripción y qué hacer si falla">${esc(f.nombre)}</button><span class="sub" id="estado-b">${esc(f.empresa)} · versión ${f.version}${c ? ' · <b>borrador sin publicar</b>' : ''}</span></span>
      <span class="state" style="--c:${est[1]}">${f.archivado ? 'Archivado' : est[0]}</span>${f.fallas >= 3 ? `<span class="state" style="--c:var(--deny)">Falló ${f.fallas} veces seguidas</span>` : ''}</div>
    <span class="seg" role="tablist">${[['dibujo', 'Dibujo'], ['corridas', 'Ejecuciones'], ['versiones', 'Versiones']].map(([k, t]) => `<button data-tab="${k}" role="tab" aria-pressed="${S.tab === k}">${t}</button>`).join('')}</span>
    <button class="btn" data-ed="probar">${icon('probar')}<span class="lbl">Probar</span></button>
    <button class="btn pri" data-ed="publicar" ${c ? '' : 'disabled'} title="${c ? 'Pasar el borrador a lo que funciona' : 'No hay cambios para publicar'}">${icon('subir')}<span class="lbl">Publicar</span></button>
    <button class="round sm lupa-ed" data-act="buscar-todo" aria-label="Buscar en Girvo" title="Buscar (${ATAJO} o /)">${icon('lupa')}</button>
    <button class="round sm" data-ed="menu" aria-label="Más opciones" aria-haspopup="menu">${icon('puntos')}</button>`;
}

function pintarCuerpo() {
  const box = $('#fcuerpo'); if (!box) return; document.querySelectorAll('[data-tab]').forEach(b => b.setAttribute('aria-pressed', b.dataset.tab === S.tab)); box.scrollTop = 0;
  if (S.tab === 'dibujo') {
    const tactil = matchMedia('(pointer:coarse)').matches;
    box.innerHTML = `<div class="fmain"><div class="lienzo-w"><div class="lienzo${S.mover ? ' mover' : ''}" id="lienzo"><div class="escena" id="escena"></div></div>
        <div class="barra-h" role="toolbar" aria-label="Herramientas del dibujo"><button class="pri" data-ed="paleta" title="Sumar un paso (Tab)">${icon('mas')}Paso</button><hr>
          <button data-ed="deshacer" id="b-des" title="Deshacer (Ctrl o ⌘ + Z)" aria-label="Deshacer">${icon('deshacer')}</button><button data-ed="rehacer" id="b-reh" title="Rehacer (Ctrl o ⌘ + Mayús + Z)" aria-label="Rehacer">${icon('rehacer')}</button><hr>
          <button data-ed="nota" title="Poner una nota en el dibujo" aria-label="Poner una nota">${icon('nota')}</button><button data-ed="ordenar" title="Ordenar el dibujo solo" aria-label="Ordenar el dibujo">${icon('ordenar')}</button><hr>
          <button data-ed="zoom" data-z="-1" aria-label="Alejar">${icon('menos')}</button><button data-ed="zoom" data-z="0" class="pct" id="b-pct" title="Ajustar a la pantalla" aria-label="Ajustar a la pantalla">100%</button><button data-ed="zoom" data-z="1" aria-label="Acercar">${icon('mas')}</button>
          ${tactil ? `<hr><button data-ed="mover" aria-pressed="${S.mover}" title="Mover pasos con el dedo">${icon('mano')}Mover</button>` : ''}</div>
        <div class="mini-mapa" id="mini" title="Mapa del dibujo: tocá para ir"></div>
        <div class="corr" id="corr"></div></div>
      <aside class="insp" id="insp" aria-label="Ajustes del paso"></aside></div>`;
    if (!S.zoom) S.zoom = ajustarZoom();
    pintarLienzo(); pintarCorrida(); pintarInsp();
    $('#lienzo').addEventListener('scroll', pintarMini, { passive: true });
    $('#lienzo').addEventListener('wheel', ev => { if (!ev.ctrlKey && !ev.metaKey) return; ev.preventDefault(); zoomEn(S.zoom * (ev.deltaY < 0 ? 1.1 : 0.9), ev.clientX, ev.clientY); }, { passive: false });
  } else if (S.tab === 'corridas') {
    const cs = corridas(S.f.pasos);
    box.innerHTML = `<div class="tabla log">${cs.length ? cs.map(c => filaCorrida(c, false, S.def)).join('') : '<div class="empty">Todavía no pasó ningún mensaje por este flujo. Probalo con «Probar».</div>'}</div>
      <p class="note" style="margin:0 16px 20px">Acá están las últimas 30. Para buscar entre todas, andá a <a href="#ejecuciones">Ejecuciones</a>. Cada paso queda guardado 30 días.</p>`;
  } else {
    box.innerHTML = `<div class="tabla">${S.f.versiones.map(v => `<div class="vrow"><span class="n">v${v.numero}</span><div><p>${esc(v.nota || 'Sin nota')}</p><small>${fecha(v.creado)}${v.autor ? ' · ' + esc(v.autor) : ''}</small></div>
        <div class="acts">${v.numero === S.f.version ? '<span class="state" style="--c:var(--pass)">Publicada</span>' : `<button class="btn chico" data-ed="volver-v" data-n="${v.numero}">Volver a esta</button>`}</div></div>`).join('') || '<div class="empty">Sin versiones.</div>'}</div>
      <p class="note" style="margin:0 16px 20px">Cada vez que se publica queda una versión, sin límite. Volver a una vieja la publica como nueva: no se pierde nada.</p>`;
  }
}

// ── El dibujo ──
function pintarLienzo() {
  const def = S.def, esc_ = $('#escena'); if (!esc_) return;
  const c = corridaSel(), ult = {}; c?.pasos.forEach(p => (ult[p.nodo] = p));
  const notas = def.notas || [];
  const w = Math.max(0, ...def.nodos.map(n => n.x), ...notas.map(n => n.x + n.w - W)) + W + P * 2 + 360, h = Math.max(0, ...def.nodos.map(n => n.y + alto(n)), ...notas.map(n => n.y + n.h)) + P * 2 + 240;
  esc_.style.width = w + 'px'; esc_.style.height = h + 'px'; esc_.style.transform = `scale(${S.zoom})`;
  esc_.style.marginRight = (w * S.zoom - w) + 'px'; esc_.style.marginBottom = (h * S.zoom - h) + 'px';
  const pct = $('#b-pct'); if (pct) pct.textContent = Math.round(S.zoom * 100) + '%';
  if ($('#b-des')) { $('#b-des').disabled = S.hi <= 0; $('#b-reh').disabled = S.hi >= S.hist.length - 1; }
  esc_.innerHTML = notas.map(n => `<div class="nota${S.selNota === n.id ? ' sel' : ''}" data-nota="${esc(n.id)}" style="left:${n.x + P}px;top:${n.y + P}px;width:${n.w}px;height:${n.h}px;--n:${esc(n.color || COLORES[0])}">${esc(n.texto) || '<span class="vacio">Doble clic para escribir</span>'}<span class="asa" data-asa="${esc(n.id)}"></span></div>`).join('')
    + `<svg class="cables" id="cables" aria-hidden="true"></svg>` + def.nodos.map(n => {
    const b = bloque(n.bloque), a = ajustesDe(n), p = ult[n.id], sal = salidasDe(n), H = alto(n);
    let sub; try { sub = SUB[n.bloque]?.(a); } catch { sub = ''; }
    if (!sub || sub === n.nombre) sub = b.titulo === n.nombre ? S.cat.grupos[b.grupo]?.t || '' : b.titulo;
    const est = !c ? '' : p ? `<em style="--c:${p.estado === 'error' ? 'var(--deny)' : p.estado === 'espera' || p.detalle?.fallo ? 'var(--warn)' : 'var(--pass)'}">${p.estado === 'error' ? esc(p.detalle?.error || 'error') : esc(p.detalle?.resumen || hora(p.creado))}</em>` : '';
    const salio = p && p.estado !== 'error' ? p.detalle?.salida || 'sigue' : null;
    return `<div role="button" tabindex="0" class="nodo${S.sel === n.id ? ' sel' : ''}${S.multi.has(n.id) && S.sel !== n.id ? ' multi' : ''}${c && !p ? ' no-llego' : ''}" data-nodo="${esc(n.id)}" data-cat="${b.categoria}" style="left:${n.x + P}px;top:${n.y + P}px;height:${H}px;--g:${colorDe(n.bloque)}" aria-label="${esc(n.nombre)}" aria-pressed="${S.sel === n.id}">
      <span class="lomo">${glifo(b.icono)}</span><span class="tx"><b>${esc(n.nombre)}</b><small>${esc(sub)}</small>${est}</span>${b.categoria === 'cuando' ? '' : '<span class="entra"></span>'}
      ${p ? `<span class="pin" style="--c:${p.estado === 'error' ? 'var(--deny)' : p.estado === 'espera' ? 'var(--warn)' : 'var(--pass)'}"></span>` : ''}${n.ajustes?.si_falla && n.ajustes.si_falla !== 'reintentar' ? `<span class="marca-f" title="Si falla, el flujo sigue">${icon('alerta')}</span>` : ''}
      ${sal.map((s, i) => { const libre = !def.enlaces.some(e => e.de === n.id && (e.salida || 'sigue') === s), et = etiqueta(n, s);
        return `<span class="puerto${libre ? ' libre' : ''}${s === 'error' ? ' falla' : ''}${salio === s ? ' salio' : ''}" data-puerto="${esc(n.id)}|${s}" title="${libre ? 'Tocá para sumar un paso acá, o arrastrá hasta otro paso' : 'Arrastrá para unir con otro paso'}" style="top:${H * (i + 1) / (sal.length + 1) - 10}px">${icon('mas')}${et ? `<i>${esc(et)}</i>` : ''}</span>`; }).join('')}</div>`;
  }).join('');
  pintarCables(); pintarMini();
}
const curva = ([x1, y1], [x2, y2], hBajo = 72) => {
  if (x2 >= x1 + 30) { const k = Math.max(36, (x2 - x1) / 2); return `M${x1} ${y1}C${x1 + k} ${y1} ${x2 - k} ${y2} ${x2} ${y2}`; }
  const my = y2 > y1 ? y2 - 60 : y1 + hBajo, r = 12;              // vuelve hacia atrás: baja, cruza por el pasillo y entra por la izquierda
  return `M${x1} ${y1}H${x1 + 24 - r}Q${x1 + 24} ${y1} ${x1 + 24} ${y1 + r}V${my - r}Q${x1 + 24} ${my} ${x1 + 24 - r} ${my}H${x2 - 24 + r}Q${x2 - 24} ${my} ${x2 - 24} ${my + r}V${y2 - r}Q${x2 - 24} ${y2} ${x2 - 24 + r} ${y2}H${x2}`;
};
function pintarCables() {
  const def = S.def, svg = $('#cables'); if (!svg) return;
  const c = corridaSel(), ult = {}; c?.pasos.forEach(p => (ult[p.nodo] = p));
  const pos = Object.fromEntries(def.nodos.map(n => [n.id, n])), out = [], pulsar = S.pulso && !matchMedia('(prefers-reduced-motion:reduce)').matches;
  def.enlaces.forEach((e, i) => {
    const n = pos[e.de], m = pos[e.a]; if (!n || !m) return;
    const s = e.salida || 'sigue', d = curva([n.x + P + W + 10, puertoY(n, s)], [m.x + P - 6, m.y + P + alto(m) / 2], alto(n));
    const pasa = ult[n.id] && ult[n.id].estado !== 'error' && (ult[n.id].detalle?.salida || 'sigue') === s && ult[m.id];
    out.push(`<path class="toque" data-enlace="${i}" d="${d}"/><path class="c${s === 'error' ? ' falla' : ''}${pasa ? ' paso' : ''}${S.selEnlace === i ? ' sel' : ''}" d="${d}"/>${pasa && pulsar ? `<circle class="pulso" r="4"><animateMotion dur="1.1s" repeatCount="2" path="${d}" fill="freeze"/><animate attributeName="opacity" values="1;1;0" dur="2.2s" fill="freeze"/></circle>` : ''}`);
  });
  svg.innerHTML = out.join(''); S.pulso = false;
}
function pintarMini() {
  const box = $('#mini'), li = $('#lienzo'); if (!box || !li || !S.def.nodos.length) return;
  const ns = S.def.nodos, x0 = 0, y0 = 0, x1 = Math.max(...ns.map(n => n.x + W)) + P * 2, y1 = Math.max(...ns.map(n => n.y + alto(n))) + P * 2;
  const w = Math.max(x1 - x0, li.clientWidth / S.zoom), h = Math.max(y1 - y0, li.clientHeight / S.zoom);
  box.innerHTML = `<svg viewBox="0 0 ${w} ${h}" preserveAspectRatio="xMidYMid meet">${ns.map(n => `<rect class="n" x="${n.x + P}" y="${n.y + P}" width="${W}" height="${alto(n)}" rx="18" style="--g:${colorDe(n.bloque)}"/>`).join('')}
    <rect class="v" x="${li.scrollLeft / S.zoom}" y="${li.scrollTop / S.zoom}" width="${li.clientWidth / S.zoom}" height="${li.clientHeight / S.zoom}" rx="14"/></svg>`;
  box.dataset.w = w; box.dataset.h = h;
}
function ajustarZoom() {
  const l = $('#lienzo'); if (!l || !S.def?.nodos.length) return 1;
  const w = Math.max(...S.def.nodos.map(n => n.x)) + W + P * 2 + 40, h = Math.max(...S.def.nodos.map(n => n.y + alto(n))) + P * 2 + 20;
  const z = Math.min(1, (l.clientWidth - 8) / w, (l.clientHeight - 54) / h < 0.55 ? 1 : (l.clientHeight - 54) / h);
  return Math.max(l.clientWidth < 700 ? 0.72 : 0.45, z);                // en el teléfono no se achica tanto: se recorre con el dedo
}
function zoomEn(z, cx, cy) {
  const l = $('#lienzo'), r = l.getBoundingClientRect(), antes = S.zoom; z = Math.max(0.3, Math.min(1.6, z));
  const px = (cx ?? r.left + r.width / 2) - r.left, py = (cy ?? r.top + r.height / 2) - r.top, ex = (l.scrollLeft + px) / antes, ey = (l.scrollTop + py) / antes;
  S.zoom = z; pintarLienzo(); l.scrollLeft = ex * z - px; l.scrollTop = ey * z - py;
}

function pintarCorrida() {
  const box = $('#corr'); if (!box) return;
  const cs = corridas(S.f.pasos), i = cs.findIndex(c => c.id === S.corrida), c = cs[i];
  if (S.siguiendo && !c) { box.innerHTML = `<span class="luz late" style="--c:var(--acc)"></span><b>Corriendo la prueba…</b><span>${vivo() ? 'el motor la toma enseguida' : 'el motor no está en línea: queda esperando en la cola'}</span>`; return; }
  if (S.sinCorrida && cs.length) { box.innerHTML = '<span>La ejecución no se está pintando en el dibujo.</span><span class="der"><button class="btn chico" data-ed="corr-ver">Volver a pintarla</button></span>'; return; }
  if (!c) { box.innerHTML = '<span>Todavía no pasó ningún mensaje. Tocá «Probar» para verlo recorrer el dibujo.</span>'; return; }
  const [t, col] = CORR[c.estado];
  box.innerHTML = `<span class="luz" style="--c:${col}"></span><b>${c.prueba ? 'Prueba' : 'Mensaje'} de ${fecha(c.inicio)}</b><span class="state" style="--c:${col}">${S.siguiendo?.id === c.id && c.estado === 'curso' ? 'Corriendo…' : t}</span>
    <span>${c.pasos.length} paso${c.pasos.length > 1 ? 's' : ''}${c.gasto ? ' · IA ' + usd(c.gasto) : ''}${c.sombra || c.prueba ? ' · no mandó nada' : ''}</span>
    <span class="der"><button class="round sm" data-ed="corr-ir" data-d="1" aria-label="Ejecución anterior" ${i >= cs.length - 1 ? 'disabled' : ''}>${icon('atras')}</button><span>${i + 1} de ${cs.length}</span>
      <button class="round sm" data-ed="corr-ir" data-d="-1" aria-label="Ejecución siguiente" ${i <= 0 ? 'disabled' : ''}>${icon('sig')}</button><button class="btn chico" data-act="corrida" data-id="${esc(c.id)}">Ver pasos</button>
      <button class="btn chico" data-ed="corr-quitar" title="Dejar de pintar la ejecución en el dibujo">Ocultar</button></span>`;
}

// ── El panel del paso elegido: ajustes, qué hacer si falla y los datos de la última ejecución ──
function pintarInsp() {
  const box = $('#insp'); if (!box) return;
  const n = nodoSel(), nota = (S.def.notas || []).find(x => x.id === S.selNota), en = S.selEnlace != null ? S.def.enlaces[S.selEnlace] : null, varios = elegidos();
  box.classList.toggle('on', !!(n || nota || en));
  const cerrar = `<button class="round sm cerrar-insp" data-ed="desel" aria-label="Cerrar">${icon('cerrar')}</button>`;
  if (nota) { box.innerHTML = `<div class="cab-i"><span class="tag" style="--g:${esc(nota.color || COLORES[0])}">Nota</span>${cerrar}</div>
      <label class="campo"><span>Texto</span><textarea class="inp" data-nota-texto rows="6" maxlength="2000">${esc(nota.texto)}</textarea></label>
      <div class="campo"><span>Color</span><div class="iconos">${COLORES.map(c => `<label class="ico"><input type="radio" name="ncol" value="${c}" ${(nota.color || COLORES[0]) === c ? 'checked' : ''}><span style="background:color-mix(in srgb,${c} 30%,transparent)"></span></label>`).join('')}</div></div>
      <p class="note">Las notas son para las personas: el motor no las mira. Se mueven arrastrando y cambian de tamaño desde la esquina.</p>
      <button class="btn peligro" data-ed="quitar" style="align-self:start">${icon('x')}Quitar la nota</button>`; return; }
  if (en) { const a = S.def.nodos.find(x => x.id === en.de), b = S.def.nodos.find(x => x.id === en.a), et = etiqueta(a, en.salida || 'sigue');
    box.innerHTML = `<div class="cab-i"><span class="tag">Cable</span>${cerrar}</div><p style="margin:0;font-size:15px">De <b>${esc(a?.nombre)}</b>${et ? ` (por «${esc(et)}»)` : ''} a <b>${esc(b?.nombre)}</b>.</p>
      <button class="btn" data-ed="en-medio">${icon('mas')}Poner un paso en el medio</button><button class="btn peligro" data-ed="quitar" style="align-self:start">${icon('x')}Quitar el cable</button>`; return; }
  if (varios.length > 1) { box.innerHTML = `<div class="cab-i"><span class="tag">${varios.length} pasos elegidos</span>${cerrar}</div>
      <p class="note">Arrastrá uno para moverlos juntos. Con las flechas del teclado se mueven de a poco.</p>
      <button class="btn" data-ed="duplicar">${icon('copiar')}Duplicar</button><button class="btn peligro" data-ed="quitar" style="align-self:start">${icon('x')}Quitar los ${varios.length}</button>`; return; }
  if (!n) { const mac = /Mac|iPhone|iPad/.test(navigator.platform), k = mac ? '⌘' : 'Ctrl';
    box.innerHTML = `<div class="vacia">${icon('dibujo')}<p style="margin:0"><b style="color:var(--fg)">Tocá un paso para ver qué hace y cambiarlo.</b></p>
      <p class="note">Lo que cambies queda en un borrador que se guarda solo. Lo que está funcionando no cambia hasta que toques <b>Publicar</b>.</p>
      <dl class="atajos"><dt><kbd>Tab</kbd></dt><dd>Sumar un paso</dd><dt><kbd>${k}</kbd> <kbd>Z</kbd></dt><dd>Deshacer</dd><dt><kbd>${k}</kbd> <kbd>C</kbd> <kbd>V</kbd></dt><dd>Copiar y pegar pasos</dd><dt><kbd>${k}</kbd> <kbd>D</kbd></dt><dd>Duplicar</dd>
        <dt><kbd>Mayús</kbd> + clic</dt><dd>Elegir varios</dd><dt><kbd>Supr</kbd></dt><dd>Quitar lo elegido</dd><dt><kbd>${k}</kbd> + rueda</dt><dd>Acercar y alejar</dd><dt><kbd>${k}</kbd> <kbd>K</kbd></dt><dd>Buscar en todo Girvo</dd></dl></div>`; return; }
  const b = bloque(n.bloque), a = ajustesDe(n), c = corridaSel(), p = c?.pasos.filter(x => x.nodo === n.id).at(-1), esDisparo = b.categoria === 'cuando';
  const tabs = [['ajustes', 'Ajustes'], !esDisparo && ['falla', 'Si falla'], ['datos', 'Última vez']].filter(Boolean);
  if (!tabs.some(t => t[0] === S.itab)) S.itab = 'ajustes';
  const dir = `https://unitytech.uy/h/${esc(S.f.token || '')}`;
  const cuerpo = S.itab === 'ajustes' ? `${b.campos.map(f => campo(f, a[f.k], n)).join('') || '<p class="note">Este paso no tiene ajustes.</p>'}
      ${['disparo.aviso', 'disparo.pedido', 'whatsapp.entra'].includes(n.bloque) ? `<div class="caja"><h4>Dirección de este flujo</h4><code class="url">${dir}</code><p class="note">${n.bloque === 'whatsapp.entra' ? 'Es la dirección que se pone como «webhook» del número en WhatsApp (Evolution).' : 'La app manda un POST con JSON a esta dirección.'} Tratala como una contraseña: quien la tenga puede arrancar el flujo.</p><button class="btn chico" data-act="copiar" data-txt="${dir}" style="justify-self:start">${icon('copiar')}Copiar</button></div>` : ''}
      <div class="caja"><h4>Sigue en</h4>${salidasDe(n).map(sal => { const es = S.def.enlaces.filter(e => e.de === n.id && (e.salida || 'sigue') === sal), libres = S.def.nodos.filter(m => m.id !== n.id && !es.some(e => e.a === m.id) && bloque(m.bloque).categoria !== 'cuando'), et = etiqueta(n, sal);
        return `<div class="salida">${et ? `<b>${esc(et)}</b>` : ''}${es.map(e => `<span class="chip">${esc(S.def.nodos.find(m => m.id === e.a)?.nombre)}<button type="button" data-ed="desunir" data-de="${esc(n.id)}" data-a="${esc(e.a)}" data-s="${sal}" aria-label="Quitar el cable">${icon('x')}</button></span>`).join('') || '<span class="note">Termina acá</span>'}
          ${libres.length ? `<select class="inp chico" data-unir="${sal}" aria-label="Unir con otro paso"><option value="">Unir con…</option>${libres.map(m => `<option value="${esc(m.id)}">${esc(m.nombre)}</option>`).join('')}</select>` : ''}</div>`; }).join('') || '<span class="note">Este paso corta el flujo: no sigue en nada.</span>'}</div>
      <div style="display:flex;gap:8px;flex-wrap:wrap"><button class="btn chico" data-ed="duplicar">${icon('copiar')}Duplicar</button><button class="btn chico peligro" data-ed="quitar">${icon('x')}Quitar este paso</button></div>`
    : S.itab === 'falla' ? `<p class="ayuda" style="margin:0">Qué hace el flujo si este paso no puede terminar (el servicio no contesta, falta un dato, la clave venció).</p>
      <div class="opciones">${[['reintentar', 'Reintentar y avisar', 'Prueba de nuevo a los 30 segundos, 2 minutos y 10 minutos. Si sigue fallando, la ejecución queda en error y, a las tres seguidas, te avisa por WhatsApp.'],
        ['seguir', 'Seguir igual', 'El flujo continúa por el camino normal y el error queda en {{error.mensaje}}, por si un paso siguiente lo quiere usar.'],
        ['error', 'Ir por otro camino', 'Aparece una salida «Si falla» en este paso: la unís con lo que quieras que pase cuando falla (avisarte, guardar el dato, responder otra cosa).']]
        .map(([k, t, d]) => `<label class="opcion"><input type="radio" name="sf" value="${k}" ${(n.ajustes?.si_falla || 'reintentar') === k ? 'checked' : ''}><span><b>${t}</b><small>${d}</small></span></label>`).join('')}</div>
      <label class="campo"><span>Cuántas veces reintenta antes</span><span class="unidad"><input class="inp" type="number" min="0" max="3" step="1" data-reint value="${esc(n.ajustes?.reintentos ?? 3)}"><span>de 0 a 3</span></span></label>`
    : `<div class="caja"><h4>${p ? `${fecha(p.creado)}${p.detalle?.prueba ? ' · prueba' : p.detalle?.sombra ? ' · en prueba' : ''}${p.ms ? ' · ' + dur(p.ms) : ''}` : 'Última vez'}</h4>
      ${p ? `<p style="margin:0;font-size:14px">${esc(p.detalle?.resumen || (p.estado === 'error' ? '' : 'Pasó'))}</p>${p.estado === 'error' ? `<p class="err">${esc(p.detalle?.error)}</p>${pistaHTML(p.detalle)}` : ''}
        ${(p.detalle?.efectos || []).filter(x => x.texto).map(x => `<div class="burbuja">${esc(x.texto)}</div>`).join('')}
        <div style="display:flex;gap:10px;flex-wrap:wrap;align-items:center">${p.reintentable && p.detalle?.final ? `<button class="btn chico pri" data-act="reintentar" data-id="${p.trabajo}">Reintentar</button>` : ''}<button class="enlace" data-act="datos" data-id="${p.id}">Ver los datos que había</button></div><div id="datos-${p.id}"></div>`
      : `<p class="note">${c ? 'En esta ejecución no llegó hasta acá.' : 'Todavía no corrió.'}</p>`}</div>
      ${esDisparo ? '' : `<div class="caja"><h4>Probar desde este paso</h4><p class="note">Corre el flujo desde acá con los datos que tenía la última ejecución (o los que escribas), sin mandar nada. Sirve para ajustar un paso sin repetir todo lo anterior.</p><button class="btn chico" data-ed="probar-desde" style="justify-self:start">${icon('probar')}Probar desde acá</button></div>`}`;
  box.innerHTML = `<div class="cab-i">${teja(n.bloque, true)}<span class="note" style="flex:1;min-width:0">${esc(b.titulo)}</span>${cerrar}</div>
    <input class="nombre" data-nombre value="${esc(n.nombre)}" aria-label="Nombre del paso" maxlength="60">
    <p class="ayuda">${esc(b.ayuda)}</p>
    <span class="seg" role="tablist">${tabs.map(([k, t]) => `<button data-itab="${k}" role="tab" aria-pressed="${S.itab === k}">${t}</button>`).join('')}</span>${cuerpo}`;
}

function campo(f, v, n) {
  const k = esc(f.k), llaves = ['texto', 'largo'].includes(f.t) && bloque(n.bloque).categoria !== 'cuando' ? `<button type="button" class="llaves" data-llaves="${k}" aria-expanded="${S.llaves === f.k}" title="Insertar un dato de los pasos anteriores">{ } datos</button>` : '';
  const l = `<span>${esc(f.l)}${llaves}</span>`, pop = S.llaves === f.k ? `<div class="datos-pop" id="datos-pop">${datosHTML(n, f)}</div>` : '';
  if (f.t === 'agente') { const ags = (S.d?.agentes || []).filter(a => a.org === S.f?.org);
    return `<label class="campo">${l}<select class="inp" data-k="${k}"><option value="">Elegí un agente…</option>${ags.map(a => `<option value="${a.id}" ${a.id === v ? 'selected' : ''}>${esc(a.nombre)}${a.prendido ? '' : ' (apagado)'}</option>`).join('')}</select>
      ${v ? `<a href="#agente=${esc(v)}" class="enlace">Abrir el agente</a>` : ags.length ? '' : `<span class="note">${esc(S.f?.empresa)} no tiene agentes todavía. <a href="#agente=nuevo">Crear uno</a></span>`}</label>`; }
  if (f.t === 'flujo') { const fs = (S.d?.flujos || []).filter(x => x.org === S.f?.org && x.id !== S.f.id && !x.archivado && (x.bloques || []).includes('disparo.flujo'));
    return `<label class="campo">${l}<select class="inp" data-k="${k}"><option value="">Elegí un flujo…</option>${fs.map(x => `<option value="${x.id}" ${x.id === v ? 'selected' : ''}>${esc(x.nombre)}${x.prendido ? '' : ' (apagado)'}</option>`).join('')}</select>
      ${v ? `<a href="#flujo=${esc(v)}" class="enlace">Abrir ese flujo</a>` : fs.length ? '' : `<span class="note">No hay flujos de ${esc(S.f?.empresa)} que empiecen con «Cuando lo llama otro flujo». Creá uno con ese disparador.</span>`}</label>`; }
  if (f.t === 'texto') return `<div class="campo"><label style="display:contents">${l}<input class="inp" data-k="${k}" value="${esc(v)}"></label>${pop}</div>`;
  if (f.t === 'numero') return `<label class="campo">${l}<span class="unidad"><input class="inp" type="number" min="0" step="any" inputmode="decimal" data-k="${k}" value="${esc(v)}"><span>${esc(f.u || '')}</span></span></label>`;
  if (f.t === 'largo') return `<div class="campo"><label style="display:contents">${l}<textarea class="inp" data-k="${k}" rows="${String(v || '').length > 400 ? 12 : 4}">${esc(v)}</textarea></label>${pop}</div>`;
  if (f.t === 'elegir') return `<label class="campo">${l}<select class="inp" data-k="${k}">${f.o.map(([a, b]) => `<option value="${esc(a)}" ${a === v ? 'selected' : ''}>${esc(b)}</option>`).join('')}</select></label>`;
  if (f.t === 'si_no') return `<label class="switch"><input type="checkbox" role="switch" data-k="${k}" ${v ? 'checked' : ''}>${esc(f.l)}</label>`;
  if (f.t === 'lista') return `<div class="campo">${l}<div class="chips">${(Array.isArray(v) ? v : []).map((x, i) => `<span class="chip">${esc(x)}<button type="button" data-ed="lista-x" data-k="${k}" data-i="${i}" aria-label="Quitar ${esc(x)}">${icon('x')}</button></span>`).join('')}
      <input data-lista="${k}" placeholder="Agregar y Enter" aria-label="Agregar a ${esc(f.l)}"></div></div>`;
  if (f.t === 'pares') return `<div class="campo">${l}<div class="pares" data-pares="${k}">${Object.entries(v || {}).map(e => parFila(f, e)).join('')}
      <button type="button" class="btn chico" data-ed="par-mas" data-k="${k}" style="justify-self:start">${icon('mas')}Agregar</button></div></div>`;
  return '';
}
const parFila = (f, [a, b]) => `<div class="par"><input class="inp" data-par="${esc(f.k)}" value="${esc(a)}" placeholder="${esc(f.a || 'nombre')}" ${f.num ? 'inputmode="tel"' : ''} aria-label="${esc(f.a || 'nombre')}"><input class="inp" data-par="${esc(f.k)}" value="${esc(b)}" placeholder="${esc(f.b || 'valor')}" aria-label="${esc(f.b || 'valor')}"><button type="button" data-ed="par-x" data-k="${esc(f.k)}" aria-label="Quitar">${icon('x')}</button></div>`;
// Los pares de números (contactos protegidos) se guardan solo con dígitos, como llegan de WhatsApp (598…); los demás, tal cual.
function leerPares(k) { const f = bloque(nodoSel().bloque).campos.find(c => c.k === k), box = document.querySelector(`[data-pares="${k}"]`);
  poner(k, Object.fromEntries([...box.querySelectorAll('.par')].map(r => r.querySelectorAll('input')).map(([a, b]) => [f?.num ? a.value.replace(/\D/g, '') : a.value.trim(), f?.num ? b.value.trim() : b.value]).filter(([a]) => a)), 'texto'); }
function poner(k, v, tipo) { const n = nodoSel(); if (!n) return; n.ajustes = { ...(n.ajustes || {}), [k]: v }; cambios(tipo); }

// Qué datos tiene a mano un paso: lo que dejan los pasos anteriores (según el catálogo) y, si hay una ejecución elegida, lo que hubo de verdad.
function anteriores(n) {
  const vistos = new Set([n.id]), cola = [n.id], out = [];
  while (cola.length) { const id = cola.shift(); for (const e of S.def.enlaces.filter(e => e.a === id)) if (!vistos.has(e.de)) { vistos.add(e.de); cola.push(e.de); const m = S.def.nodos.find(x => x.id === e.de); if (m) out.push(m); } }
  return out;
}
function datosHTML(n, f) {
  const ants = anteriores(n), grupos = ants.map(m => { const a = ajustesDe(m);
    const L = (bloque(m.bloque).da || []).flatMap(d => d === '{valores}' ? Object.keys(a.valores || {}) : [d.replace(/\{(\w+)\}/g, (_, c) => a[c] || c)]).filter(Boolean);
    return L.length ? `<h5>${esc(m.nombre)}</h5><div class="fichas">${L.map(d => `<button type="button" class="ficha" data-ficha="${esc(d)}" data-para="${esc(f.k)}">${esc(d)}</button>`).join('')}</div>` : ''; }).join('');
  const reales = S.reales?.nodo === n.id ? `<h5>En la última ejecución</h5><div class="fichas">${S.reales.L.map(([d, v]) => `<button type="button" class="ficha" data-ficha="${esc(d)}" data-para="${esc(f.k)}" title="${esc(v)}">${esc(d)}<small>${esc(corto(v, 22))}</small></button>`).join('') || '<span class="note">Sin datos guardados.</span>'}</div>` : '';
  return (reales + grupos) || '<p class="note" style="margin:0">Este paso todavía no tiene pasos anteriores unidos. Unilo con un cable y acá aparecen los datos que le llegan.</p>';
}
// Los datos de verdad: de la ejecución elegida, lo que había justo antes de este paso.
async function cargarReales(n) {
  const c = corridaSel(), ids = new Set(anteriores(n).map(m => m.id)), p = c?.pasos.filter(x => ids.has(x.nodo)).at(-1);
  if (!p || S.reales?.paso === p.id) return;
  const { data } = await sb.rpc('auto_paso', { ejecucion: p.id }), L = [];
  (function plano(o, pre, niv) { for (const [k, v] of Object.entries(o || {})) { if (k.startsWith('__') || L.length > 60) continue; const r = pre ? pre + '.' + k : k;
    if (v && typeof v === 'object' && !Array.isArray(v) && niv < 2) plano(v, r, niv + 1); else L.push([r, typeof v === 'object' ? JSON.stringify(v) : String(v)]); } })(data?.detalle?.datos, '', 0);
  S.reales = { nodo: n.id, paso: p.id, L, datos: data?.detalle?.datos || {} };
  if (S.llaves && nodoSel()?.id === n.id) { const pop = $('#datos-pop'), f = bloque(n.bloque).campos.find(x => x.k === S.llaves); if (pop && f) pop.innerHTML = datosHTML(n, f); }
}
function insertarDato(ruta, k) {
  const n = nodoSel(), el = document.querySelector(`.insp [data-k="${k}"]`); if (!n || !el) return;
  const txt = RUTA.has(n.bloque + '.' + k) ? ruta : `{{${ruta}}}`, i = el.selectionStart ?? el.value.length, j = el.selectionEnd ?? i;
  el.value = RUTA.has(n.bloque + '.' + k) && n.bloque !== 'calcular' ? txt : el.value.slice(0, i) + txt + el.value.slice(j);
  poner(k, el.value, 'texto'); el.focus(); try { el.setSelectionRange(i + txt.length, i + txt.length); } catch { /* select */ }
}

// ── Cambiar el dibujo: historia para deshacer y borrador que se guarda solo ──
function cambios(tipo) {
  const js = JSON.stringify(S.def);
  if (js !== S.hist[S.hi]) {
    if (tipo && tipo === S.histTipo && Date.now() - S.histT < 1500 && S.hi === S.hist.length - 1 && S.hi > 0) S.hist[S.hi] = js;   // lo que se escribe seguido es un solo paso para deshacer
    else { S.hist = S.hist.slice(0, S.hi + 1).concat(js).slice(-80); S.hi = S.hist.length - 1; }
    S.histTipo = tipo; S.histT = Date.now();
  }
  S.pend = true; clearTimeout(S.tBorr); S.tBorr = setTimeout(() => guardarBorrador(), 1200);
  if (tipo !== 'mover') pintarLienzo(); else { pintarCables(); pintarMini(); }
  pintarCabeza();
}
async function guardarBorrador(ya) {
  clearTimeout(S.tBorr); if (!S.f || !S.pend) return true;
  const flujo = S.f.id, dibujo = hayCambios() ? S.def : null;
  S.pend = false;
  const { data, error } = await sb.rpc('auto_borrador', { flujo, dibujo });
  if (error) { S.pend = true; if (!ya) toast(/dibujo_invalido/.test(error.message) ? 'El borrador tiene algo mal: ' + error.message.replace(/.*dibujo_invalido:\s*/, '') : 'No se pudo guardar el borrador (¿sin conexión?). Se reintenta con el próximo cambio.'); return false; }
  S.borradorEn = dibujo ? data : null; if (S.f?.id === flujo) pintarCabeza();
  return true;
}
function historia(d) {
  const i = S.hi + d; if (i < 0 || i >= S.hist.length) return;
  S.hi = i; S.def = JSON.parse(S.hist[i]); S.histTipo = null;
  if (!S.def.nodos.some(n => n.id === S.sel)) S.sel = null; S.multi = new Set([...S.multi].filter(id => S.def.nodos.some(n => n.id === id))); S.selEnlace = null; if (!(S.def.notas || []).some(n => n.id === S.selNota)) S.selNota = null;
  S.pend = true; clearTimeout(S.tBorr); S.tBorr = setTimeout(() => guardarBorrador(), 1200);
  pintarLienzo(); pintarCabeza(); pintarInsp();
}
const idNuevo = k => k.split('.').pop().replace(/[^a-z]/g, '').slice(0, 20) + '-' + Math.random().toString(36).slice(2, 6);

// ── Sumar pasos, unirlos, quitarlos, copiarlos y ordenarlos ──
function paleta(desde) {
  S.desde = desde || (S.sel ? { id: S.sel } : null);
  const hay = S.def.nodos.some(n => bloque(n.bloque).categoria === 'cuando'), src = S.desde && S.def.nodos.find(n => n.id === S.desde.id);
  const lista = q => Object.entries(S.cat.grupos).map(([g, G]) => { const bs = Object.entries(S.cat.bloques).filter(([k, b]) => (g === 'modulos' ? b.modulo : b.grupo === g && !b.modulo) && !(b.categoria === 'cuando' && hay) && (!q || sinTildes(b.titulo + ' ' + b.ayuda + ' ' + G.t).includes(q)));
    return bs.length ? `<h2 class="sec" style="margin:6px 0 0;font-size:14px">${esc(G.t)}</h2><div class="opciones">${bs.map(([k, b]) => `<button class="opcion" data-ed="sumar" data-b="${esc(k)}">${teja(k, true)}<span><b>${esc(b.titulo)}</b><small>${esc(b.ayuda.split('. ')[0])}.</small></span></button>`).join('')}</div>` : ''; }).join('')
    || '<p class="note">Ningún paso con ese nombre. Si es una integración que falta, se puede armar en «Módulos» sin escribir código.</p>';
  $('#sheet').innerHTML = `<div class="sheet-head"><h2>Sumar un paso</h2><button class="round" data-act="cerrar" aria-label="Cerrar">${icon('cerrar')}</button></div>
    <div class="sheet-body"><span class="busca" style="max-width:none">${icon('lupa')}<input class="inp" id="pal-q" placeholder="Buscar un paso" aria-label="Buscar un paso" autocomplete="off"></span>
    ${src ? `<p class="note" style="margin:0">Se suma después de «${esc(src.nombre)}»${S.desde.salida && etiqueta(src, S.desde.salida) ? `, por «${esc(etiqueta(src, S.desde.salida))}»` : ''}, y queda unido.</p>` : S.enMedio != null ? '<p class="note" style="margin:0">Se pone en el medio del cable elegido.</p>' : ''}
    <div id="pal-l" style="display:grid;gap:10px">${lista('')}</div>${hay ? '<p class="note">Cada flujo arranca con un solo disparador: este ya tiene el suyo.</p>' : ''}</div>`;
  document.body.classList.add('open');
  const q = $('#pal-q'); q.oninput = () => ($('#pal-l').innerHTML = lista(sinTildes(q.value)));
  q.onkeydown = ev => { if (ev.key === 'Enter') { ev.preventDefault(); $('#pal-l [data-ed=sumar]')?.click(); } };
  if (!matchMedia('(pointer:coarse)').matches) setTimeout(() => q.focus(), 80);
}
function sumarPaso(k) {
  const b = bloque(k), d = S.desde, src = d && S.def.nodos.find(n => n.id === d.id), ocupado = (x, y) => S.def.nodos.some(n => Math.abs(n.x - x) < W + 20 && Math.abs(n.y - y) < alto(n) + 24);
  const id = idNuevo(k), li = $('#lienzo');
  let x, y;
  if (S.enMedio != null && S.def.enlaces[S.enMedio]) {                 // en el medio de un cable: A → nuevo → B
    const e = S.def.enlaces[S.enMedio], A = S.def.nodos.find(n => n.id === e.de), B = S.def.nodos.find(n => n.id === e.a);
    x = Math.round((A.x + B.x) / 40) * 20; y = Math.round((A.y + B.y) / 40) * 20; while (ocupado(x, y)) y += 120;
    S.def.nodos.push({ id, bloque: k, nombre: b.titulo, x, y, ajustes: {} });
    S.def.enlaces.splice(S.enMedio, 1, { ...e, a: id }, ...(b.salidas.length ? [{ de: id, a: e.a, ...(b.salidas[0] !== 'sigue' ? { salida: b.salidas[0] } : {}) }] : []));
  } else {
    if (src) { const sal = d.salida || salidasDe(src).find(s => !S.def.enlaces.some(e => e.de === src.id && (e.salida || 'sigue') === s)); x = src.x + 300; y = Math.round((puertoY(src, sal || 'sigue') - P - 36) / 20) * 20;
      while (ocupado(x, y)) y += 120;
      if (sal && b.categoria !== 'cuando') S.def.enlaces.push({ de: src.id, a: id, ...(sal !== 'sigue' ? { salida: sal } : {}) }); }
    else { x = Math.max(0, Math.round(((li?.scrollLeft || 0) + (li?.clientWidth || 600) / 2) / S.zoom / 20) * 20 - P - 100); y = Math.max(0, Math.round(((li?.scrollTop || 0) + (li?.clientHeight || 400) / 2) / S.zoom / 20) * 20 - P - 40); while (ocupado(x, y)) y += 120; }
    S.def.nodos.push({ id, bloque: k, nombre: b.titulo, x: Math.max(0, x), y: Math.max(0, y), ajustes: {} });
  }
  S.enMedio = null; S.desde = null; S.sel = id; S.multi = new Set(); S.selEnlace = S.selNota = null; S.itab = 'ajustes'; cambios(); pintarInsp();
  $(`[data-nodo="${id}"]`)?.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: 'smooth' });
}
function unir(de, a, salida) {
  if (!de || !a || de === a) return;
  if (bloque(S.def.nodos.find(n => n.id === a)?.bloque).categoria === 'cuando') return toast('Un disparador no puede venir después de otro paso');
  if (S.def.enlaces.some(e => e.de === de && e.a === a && (e.salida || 'sigue') === (salida || 'sigue'))) return;
  S.def.enlaces.push({ de, a, ...(salida && salida !== 'sigue' ? { salida } : {}) }); cambios(); pintarInsp();
}
function quitar() {
  if (S.selNota) { S.def.notas = (S.def.notas || []).filter(n => n.id !== S.selNota); if (!S.def.notas.length) delete S.def.notas; S.selNota = null; cambios(); return pintarInsp(); }
  if (S.selEnlace != null) { S.def.enlaces.splice(S.selEnlace, 1); S.selEnlace = null; cambios(); return pintarInsp(); }
  const L = elegidos(); if (!L.length) return;
  const ids = new Set(L.map(n => n.id));
  S.def.nodos = S.def.nodos.filter(n => !ids.has(n.id)); S.def.enlaces = S.def.enlaces.filter(e => !ids.has(e.de) && !ids.has(e.a));
  S.sel = null; S.multi = new Set(); cambios(); pintarInsp(); toast(L.length === 1 ? `Quitaste «${L[0].nombre}». Con deshacer vuelve.` : `Quitaste ${L.length} pasos. Con deshacer vuelven.`);
}
function copiar() { const L = elegidos(); if (!L.length) return false; const ids = new Set(L.map(n => n.id));
  S.porta = { nodos: structuredClone(L), enlaces: structuredClone(S.def.enlaces.filter(e => ids.has(e.de) && ids.has(e.a))) }; toast(L.length === 1 ? 'Paso copiado' : `${L.length} pasos copiados`); return true; }
function pegar() {
  if (!S.porta) return;
  const hay = S.def.nodos.some(n => bloque(n.bloque).categoria === 'cuando'), mapa = {}, nuevos = [];
  for (const n of S.porta.nodos) { if (hay && bloque(n.bloque).categoria === 'cuando') continue; if (!S.cat.bloques[n.bloque]) continue; const id = idNuevo(n.bloque); mapa[n.id] = id; nuevos.push({ ...structuredClone(n), id, x: n.x + 40, y: n.y + 40 }); }
  if (!nuevos.length) return toast('Este flujo ya tiene su disparador');
  if (S.def.nodos.length + nuevos.length > 80) return toast('Un flujo puede tener hasta 80 pasos');
  S.def.nodos.push(...nuevos); S.def.enlaces.push(...S.porta.enlaces.filter(e => mapa[e.de] && mapa[e.a]).map(e => ({ ...e, de: mapa[e.de], a: mapa[e.a] })));
  S.porta = { nodos: structuredClone(nuevos).map(n => ({ ...n, id: Object.keys(mapa).find(k => mapa[k] === n.id) })), enlaces: S.porta.enlaces };   // pegar otra vez corre un poco más
  S.multi = new Set(nuevos.map(n => n.id)); S.sel = nuevos.length === 1 ? nuevos[0].id : null; S.selEnlace = S.selNota = null; cambios(); pintarInsp();
}
// Ordena el dibujo de izquierda a derecha: cada paso a la derecha del que lo llama, y los caminos de un «Si» uno debajo del otro.
function ordenar() {
  const def = S.def, hijos = id => { const n = def.nodos.find(x => x.id === id), ss = salidasDe(n); return def.enlaces.filter(e => e.de === id).sort((a, b) => ss.indexOf(a.salida || 'sigue') - ss.indexOf(b.salida || 'sigue')).map(e => e.a); };
  const conEntrada = new Set(def.enlaces.map(e => e.a)), raices = def.nodos.filter(n => !conEntrada.has(n.id)).sort((a, b) => (bloque(b.bloque).categoria === 'cuando') - (bloque(a.bloque).categoria === 'cuando') || a.y - b.y);
  const puesto = new Map(); let fila = 0;
  const poner_ = (id, col) => {
    if (puesto.has(id)) return puesto.get(id).y;
    puesto.set(id, { x: col * 300, y: 0 });                          // se marca antes de bajar, por si hay una vuelta
    const n = def.nodos.find(x => x.id === id), ys = hijos(id).filter(h => !puesto.has(h)).map(h => poner_(h, col + 1));
    const y = ys.length ? Math.round((ys[0] + ys.at(-1)) / 40) * 20 : fila;
    if (!ys.length) fila += Math.ceil((alto(n) + 44) / 20) * 20;
    puesto.get(id).y = y; return y;
  };
  for (const r of raices) poner_(r.id, 0);
  for (const n of def.nodos) if (!puesto.has(n.id)) poner_(n.id, 0);
  for (const n of def.nodos) Object.assign(n, puesto.get(n.id));
  cambios(); S.zoom = ajustarZoom(); pintarLienzo(); toast('Dibujo ordenado. Si no te gusta, deshacer lo vuelve como estaba.');
}
function notaNueva() {
  const li = $('#lienzo'), id = 'nota-' + Math.random().toString(36).slice(2, 6);
  if ((S.def.notas || []).length >= 40) return toast('Hasta 40 notas por dibujo');
  S.def.notas = [...(S.def.notas || []), { id, x: Math.max(0, Math.round((li.scrollLeft + 60) / S.zoom / 20) * 20), y: Math.max(0, Math.round((li.scrollTop + li.clientHeight - 260) / S.zoom / 20) * 20), w: 240, h: 120, texto: '', color: COLORES[0] }];
  S.selNota = id; S.sel = null; S.multi = new Set(); S.selEnlace = null; cambios(); pintarInsp(); setTimeout(() => $('[data-nota-texto]')?.focus(), 50);
}

// ── Publicar, versiones, bajar y cargar ──
function resumenCambios() {
  const L = []; let movidos = 0;
  for (const n of S.def.nodos) {
    const a = S.pub.nodos.find(x => x.id === n.id);
    if (!a) { L.push(`Agregó «${n.nombre}»`); continue; }
    if (a.nombre !== n.nombre) L.push(`Cambió el nombre de «${a.nombre}» a «${n.nombre}»`);
    const va = ajustesDe(a), vb = ajustesDe(n);
    for (const f of [...bloque(n.bloque).campos, { k: 'si_falla', l: 'Qué hace si falla' }, { k: 'reintentos', l: 'Reintentos' }]) if (!igual(va[f.k], vb[f.k])) {
      const c = x => { const s = x == null ? '' : typeof x === 'object' ? String(Array.isArray(x) ? x.length : Object.keys(x || {}).length) : typeof x === 'boolean' ? (x ? 'sí' : 'no') : String(x); return s.length > 30 ? null : s; };
      const ca = c(va[f.k]), cb = c(vb[f.k]), u = f.u ? ' ' + f.u : typeof va[f.k] === 'object' && va[f.k] ? ' en la lista' : '';
      L.push(`«${n.nombre}»: ${f.l.toLowerCase()}${ca != null && cb != null && ca !== '' ? ` (${ca} → ${cb}${u})` : ' cambió'}`);
    }
    if (a.x !== n.x || a.y !== n.y) movidos++;
  }
  for (const a of S.pub.nodos) if (!S.def.nodos.some(n => n.id === a.id)) L.push(`Quitó «${a.nombre}»`);
  if (!igual(S.def.enlaces, S.pub.enlaces)) L.push('Cambiaron los cables');
  if (!igual(S.def.notas || [], S.pub.notas || [])) L.push('Cambiaron las notas');
  if (movidos) L.push(`Movió ${movidos} paso${movidos > 1 ? 's' : ''} en el dibujo`);
  return L;
}
function avisos() {                                                // lo que conviene mirar antes de publicar
  const L = [], def = S.def, conEntrada = new Set(def.enlaces.map(e => e.a));
  if (!def.nodos.some(n => bloque(n.bloque).categoria === 'cuando')) L.push('No tiene disparador: nada lo va a arrancar.');
  const sueltos = def.nodos.filter(n => bloque(n.bloque).categoria !== 'cuando' && !conEntrada.has(n.id));
  if (sueltos.length) L.push(`${sueltos.length === 1 ? `«${sueltos[0].nombre}» no está unido` : `${sueltos.length} pasos no están unidos`} a nada: no ${sueltos.length === 1 ? 'va' : 'van'} a correr.`);
  for (const n of def.nodos) { const a = ajustesDe(n);
    if (n.bloque === 'ia.agente' && !a.agente) L.push(`«${n.nombre}» no tiene un agente elegido.`);
    if (n.bloque === 'flujo.llamar' && !a.flujo) L.push(`«${n.nombre}» no tiene un flujo elegido.`);
    if (n.bloque === 'correo.entra' && !a.usuario) L.push(`«${n.nombre}» no tiene el usuario del correo.`);
    if (n.bloque === 'web.pedido' && !a.url) L.push(`«${n.nombre}» no tiene dirección.`); }
  return L;
}
function publicar() {
  const L = resumenCambios(), A = avisos();
  confirmar('Publicar los cambios', `Queda como <b>versión ${S.f.version + 1}</b> de «${esc(S.f.nombre)}». ${S.f.prendido ? (S.f.modo === 'real' ? 'El flujo está <b>funcionando</b>: los próximos mensajes ya usan este dibujo.' : 'El flujo está en prueba: los próximos mensajes lo usan, sin mandar nada.') : 'El flujo está apagado.'}`, 'Publicar', async () => {
    clearTimeout(S.tBorr);
    const { data, error } = await sb.rpc('auto_guardar', { flujo: S.f.id, dibujo: S.def, base: S.f.version, nota: $('#nota').value.trim() || L.join('; ').slice(0, 200) });
    if (error) { toast(/otro_cambio/.test(error.message) ? 'Alguien publicó otra versión mientras tanto: bajá tu borrador con «Bajar», recargá y volvé a cargarlo.' : /dibujo_invalido/.test(error.message) ? 'El dibujo tiene algo mal: ' + error.message.replace(/.*dibujo_invalido:\s*/, '') : 'No se pudo publicar'); return false; }
    S.pub = structuredClone(S.def); S.pend = false; S.f.version = data; toast(`Publicado: versión ${data}`); await cargarFlujo(true); cargar(true);
  }, `${A.length ? `<div class="aviso">${icon('alerta')}<div><b>Para mirar antes</b><ul style="margin:4px 0 0;padding-left:18px">${A.map(x => `<li>${esc(x)}</li>`).join('')}</ul></div></div>` : ''}
    <ul style="margin:0;padding-left:18px;font-size:14px;display:grid;gap:4px">${L.map(x => `<li>${esc(x)}</li>`).join('')}</ul>
    <label>Nota de la versión (opcional)<input class="inp" id="nota" maxlength="200" placeholder="${esc(L.join('; ').slice(0, 90))}"></label>`);
}
function descartar() {
  confirmar('Descartar el borrador', 'El dibujo vuelve a como está publicado. Lo que cambiaste desde la última publicación se pierde.', 'Descartar', async () => {
    S.def = structuredClone(S.pub); S.hist = [JSON.stringify(S.def)]; S.hi = 0; S.sel = null; S.multi = new Set(); S.selEnlace = S.selNota = null; S.pend = true;
    await guardarBorrador(true); pintarCuerpo(); pintarCabeza(); toast('Borrador descartado');
  });
}
function volverA(n) {
  if (hayCambios()) return toast('Primero publicá o descartá el borrador');
  confirmar(`Volver a la versión ${n}`, `El dibujo queda como estaba en la versión ${n}, publicado como versión ${S.f.version + 1}. La actual sigue en la lista por si querés volver.`, 'Volver', async () => {
    const { error } = await sb.rpc('auto_volver', { flujo: S.f.id, numero: n, base: S.f.version });
    if (error) { toast('No se pudo volver'); return false; }
    S.def = null; toast(`Listo: versión ${n} restaurada`); await cargarFlujo(true); pintarCuerpo();
  });
}
function exportar() {
  const j = { girvo: 1, flujo: S.f.nombre, empresa: S.f.empresa, version: S.f.version, bajado: new Date().toISOString(), definicion: S.def };
  const a = document.createElement('a'), slug = S.f.nombre.toLowerCase().normalize('NFD').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  a.href = URL.createObjectURL(new Blob([JSON.stringify(j, null, 1)], { type: 'application/json' })); a.download = `girvo-${slug}-v${S.f.version}${hayCambios() ? '-borrador' : ''}.json`;
  a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000); toast('Dibujo bajado como archivo');
}
// Cargar un archivo: uno bajado de Girvo o uno de n8n. Queda en el borrador, sin publicar, para mirarlo antes.
async function importar(file) {
  let j; try { j = JSON.parse(await file.text()); } catch { return toast('Ese archivo no es un dibujo'); }
  let d = j.definicion || j, informe = null;
  if (Array.isArray(j.nodes)) { const r = await deN8n(j); if (!r) return; d = r.dibujo; informe = r.filas; }
  const ids = new Set(), SAL = ['sigue', ...Object.keys(S.cat.salidas)];
  const mal = !Array.isArray(d.nodos) || !Array.isArray(d.enlaces) || !d.nodos.length ? 'no tiene pasos'
    : d.nodos.find(n => !/^[a-z0-9_-]{1,40}$/.test(n.id) || ids.has(n.id) || !ids.add(n.id)) ? 'tiene pasos repetidos o con nombre raro'
    : d.nodos.find(n => !S.cat.bloques[n.bloque]) ? 'usa un bloque que esta versión no conoce'
    : d.enlaces.find(e => !ids.has(e.de) || !ids.has(e.a) || !SAL.includes(e.salida || 'sigue')) ? 'tiene cables a pasos que no existen' : '';
  if (mal) return toast('No se cargó: el archivo ' + mal);
  S.def = { v: d.v || 1, nodos: d.nodos.map(n => ({ id: n.id, bloque: n.bloque, nombre: String(n.nombre || bloque(n.bloque).titulo).slice(0, 60), x: Math.max(0, Math.round(+n.x || 0)), y: Math.max(0, Math.round(+n.y || 0)), ajustes: n.ajustes && typeof n.ajustes === 'object' ? n.ajustes : {} })),
    enlaces: d.enlaces.map(e => ({ de: e.de, a: e.a, ...(e.salida && e.salida !== 'sigue' ? { salida: e.salida } : {}) })),
    ...(Array.isArray(d.notas) && d.notas.length ? { notas: d.notas.slice(0, 40).map((n, i) => ({ id: 'nota-' + i, x: Math.max(0, Math.round(+n.x || 0)), y: Math.max(0, Math.round(+n.y || 0)), w: Math.max(120, Math.min(600, +n.w || 240)), h: Math.max(60, Math.min(500, +n.h || 120)), texto: String(n.texto || '').slice(0, 2000), color: COLORES.includes(n.color) ? n.color : COLORES[0] })) } : {}) };
  S.sel = null; S.multi = new Set(); S.selEnlace = S.selNota = null; S.tab = 'dibujo'; S.zoom = 0; pintarCuerpo(); cambios();
  if (informe) verInforme(informe); else toast(`Cargado ${j.flujo ? '«' + j.flujo + '»' : 'el dibujo'}${j.version ? ' v' + j.version : ''} en el borrador: revisalo y tocá Publicar`);
}

// ── Probar ──
function probar() {
  const trig = S.def.nodos.find(n => bloque(n.bloque).categoria === 'cuando'), k = trig?.bloque, wa = k === 'whatsapp.entra', json = ['disparo.aviso', 'disparo.pedido', 'disparo.flujo', 'disparo.evento'].includes(k), nada = ['disparo.hora', 'disparo.cada'].includes(k);
  const ej = wa ? 'Hola, se cayó la cámara del galpón 3, no graba desde las 9' : k === 'correo.entra' ? 'Buen día, necesito un presupuesto para cablear una oficina de 12 puestos.' : k === 'disparo.evento' ? '{\n  "tipo": "ondi.equipo.caido",\n  "app": "ondi",\n  "datos": { "equipo": "Cámara portón", "ip": "192.168.1.20" },\n  "resultado": { "accion": "ticket", "numero": "T-0001" }\n}' : json ? '{\n  "texto": "Hola",\n  "nombre": "Ana"\n}' : k === 'disparo.falla' ? 'api.ejemplo.com respondió 500' : '';
  const extra = `${!vivo() ? `<div class="aviso">${icon('alerta')}<span>${S.d?.motor ? 'El motor no da señal ahora' : 'El motor todavía no está instalado en el servidor'}: la prueba queda esperando en la cola y corre apenas vuelva.</span></div>` : ''}
    ${nada ? '<p class="note">Este flujo arranca por reloj: la prueba lo arranca ahora, con la fecha y la hora de este momento.</p>' : `<label>${wa ? 'Mensaje' : k === 'correo.entra' ? 'Texto del correo' : json ? 'Lo que manda la app (JSON) o un texto' : 'Texto'}<textarea class="inp" id="p-texto" rows="${json ? 6 : 4}" maxlength="4000" ${json ? 'style="font-family:ui-monospace,Menlo,monospace;font-size:13px"' : ''}>${esc(S.ultPrueba?.[S.f.id] ?? ej)}</textarea></label>`}
    ${wa ? '<label>Como si escribiera el número (opcional)<input class="inp" id="p-de" inputmode="tel" maxlength="20" placeholder="Ej. 598 99 123 456 · vacío = número de prueba"></label>' : ''}
    ${hayCambios() ? `<label class="switch"><input type="checkbox" role="switch" id="p-borr" checked>Probar el borrador (lo que estás editando)</label>` : ''}
    <p class="note">No se manda ningún mensaje ni se crea nada, y no hay esperas. Lo que sí es de verdad: lo que solo lee (consultar Olumi, pedidos web GET) y la IA, que gasta unos centavos del tope de ${esc(S.f.empresa)}.</p>`;
  confirmar('Probar el flujo', `Corre «${esc(S.f.nombre)}» y lo vas viendo pasar por el dibujo, paso por paso.`, 'Probar', async () => {
    const texto = nada ? 'ahora' : $('#p-texto').value.trim(); if (!texto) { toast('Escribí algo para probar'); return false; }
    const borrador = !!$('#p-borr')?.checked;
    if (borrador && !(await guardarBorrador(true))) { toast('No se pudo guardar el borrador para probarlo'); return false; }
    (S.ultPrueba ||= {})[S.f.id] = texto;
    const { data, error } = await sb.rpc('auto_probar', { flujo: S.f.id, texto, de: $('#p-de')?.value.trim() || '', borrador });
    if (error) { toast('No se pudo arrancar la prueba'); return false; }
    S.tab = 'dibujo'; S.corrida = null; seguir(data); pintarCuerpo();
  }, extra);
}
async function probarDesde() {
  const n = nodoSel(); if (!n) return;
  await cargarReales(n);
  const datos = S.reales?.nodo === n.id ? S.reales.datos : {};
  confirmar(`Probar desde «${n.nombre}»`, 'Corre desde este paso con estos datos, sin mandar nada. Podés cambiarlos antes.', 'Probar desde acá', async () => {
    let d; try { d = JSON.parse($('#pd-datos').value || '{}'); if (!d || typeof d !== 'object' || Array.isArray(d)) throw 0; } catch { toast('Los datos tienen que ser un JSON entre llaves { }'); return false; }
    const borrador = hayCambios(); if (borrador && !(await guardarBorrador(true))) { toast('No se pudo guardar el borrador para probarlo'); return false; }
    const { data, error } = await sb.rpc('auto_probar_desde', { flujo: S.f.id, nodo: n.id, datos: d, borrador });
    if (error) { toast('No se pudo arrancar la prueba'); return false; }
    S.corrida = null; seguir(data); pintarCorrida();
  }, `<label>Datos con los que arranca<textarea class="inp" id="pd-datos" rows="10" style="font-family:ui-monospace,Menlo,monospace;font-size:12.5px">${esc(JSON.stringify(datos, null, 2))}</textarea></label>
    <p class="note">${Object.keys(datos).length ? 'Son los que había justo antes de este paso en la ejecución elegida.' : 'No hay una ejecución anterior de la que tomar datos: escribilos a mano.'}</p>`);
}
// Mientras corre una prueba se mira cada 1,5 s y se va pintando (hasta 2 minutos).
function seguir(id) {
  clearInterval(S.siguiendo?.t); S.sinCorrida = false;
  const t0 = Date.now(); let pasos = 0;
  S.siguiendo = { id, t: setInterval(async () => {
    await cargarFlujo(true);
    const c = corridas(S.f.pasos).find(x => x.id === id);
    if (c && c.pasos.length !== pasos) { pasos = c.pasos.length; S.pulso = true; pintarCables(); }
    if ((c && ['listo', 'error', 'espera'].includes(c.estado)) || Date.now() - t0 > 120e3) {
      clearInterval(S.siguiendo.t); S.siguiendo = null; pintarCorrida();
      toast(c ? (c.estado === 'listo' ? 'Prueba terminada: tocá un paso para ver qué hizo' : c.estado === 'espera' ? 'La prueba quedó esperando una aprobación' : 'La prueba terminó con un error: tocá el paso en rojo') : 'La prueba sigue en la cola: el motor no la tomó todavía');
    }
  }, 1500) };
}

// Ajustes del flujo: nombre, descripción y a qué flujo avisar si este falla.
function ajustesFlujo() {
  const f = S.f, errs = (S.d?.flujos || []).filter(x => x.org === f.org && x.id !== f.id && !x.archivado && (x.bloques || []).includes('disparo.falla'));
  confirmar('Ajustes del flujo', '', 'Guardar', async () => {
    const nombre = $('#af-nombre').value.trim(), si = $('#af-err').value; if (!nombre) { toast('Ponele un nombre'); return false; }
    const { error } = await sb.rpc('auto_flujo_ajustar', { flujo: f.id, nuevo_nombre: nombre, nueva_descripcion: $('#af-desc').value.trim(), errores: si || null, sin_errores: !si });
    if (error) { toast('No se pudo guardar'); return false; }
    toast('Guardado'); await cargarFlujo(true); cargar(true);
  }, `<label>Nombre<input class="inp" id="af-nombre" maxlength="80" value="${esc(f.nombre)}"></label>
    <label>Para qué es (opcional)<textarea class="inp" id="af-desc" maxlength="400" rows="3" placeholder="Una línea para acordarse qué hace y para quién">${esc(f.descripcion || '')}</textarea></label>
    <label>Si este flujo falla, arrancar<select class="inp" id="af-err"><option value="">Nada: solo el aviso por WhatsApp a las tres fallas seguidas</option>${errs.map(x => `<option value="${x.id}" ${f.si_falla_flujo === x.id ? 'selected' : ''}>${esc(x.nombre)}${x.prendido ? '' : ' (apagado)'}</option>`).join('')}</select></label>
    <p class="note">${errs.length ? 'El flujo elegido recibe qué flujo falló, en qué paso, el error y qué hacer.' : `Para elegir uno, creá un flujo de ${esc(f.empresa)} que empiece con «Cuando un flujo falla».`}</p>
    <div class="caja"><h4>Dirección de este flujo</h4><code class="url">https://unitytech.uy/h/${esc(f.token || '')}</code><p class="note">Sirve si arranca con «Llega un aviso», «Llega un pedido» o «Llega un WhatsApp».</p></div>`);
}

// ── Mouse, dedo y teclado sobre el dibujo ──
let arr = null, union = null, pan = null, caja = null, asa = null, arrastre = 0;
const enEscena = ev => { const e = $('#escena').getBoundingClientRect(); return [(ev.clientX - e.left) / S.zoom, (ev.clientY - e.top) / S.zoom]; };
document.addEventListener('pointerdown', ev => {
  if (!S.f || S.tab !== 'dibujo' || !ev.target.closest?.('#lienzo')) return;
  const pu = ev.target.closest('.puerto');
  if (pu && ev.button === 0) { const [de, salida] = pu.dataset.puerto.split('|'), r = pu.getBoundingClientRect();
    union = { de, salida, x0: r.left + r.width / 2, y0: r.top + r.height / 2, cx: ev.clientX, cy: ev.clientY, id: ev.pointerId, movio: false, libre: pu.classList.contains('libre') }; ev.preventDefault(); ev.stopPropagation(); return; }
  const as = ev.target.closest('.asa');
  if (as && ev.button === 0) { const n = S.def.notas.find(x => x.id === as.dataset.asa); asa = { n, x0: ev.clientX, y0: ev.clientY, w: n.w, h: n.h, id: ev.pointerId }; as.setPointerCapture?.(ev.pointerId); ev.preventDefault(); return; }
  const el = ev.target.closest('.nodo,.nota');
  if (el) { if (ev.button > 0 || (ev.pointerType === 'touch' && !S.mover)) return;
    const nota = el.dataset.nota && S.def.notas.find(x => x.id === el.dataset.nota), n = el.dataset.nodo && S.def.nodos.find(x => x.id === el.dataset.nodo);
    const grupo = n && S.multi.has(n.id) ? S.def.nodos.filter(x => S.multi.has(x.id)) : [n || nota];
    arr = { el, grupo, pos: grupo.map(g => [g.x, g.y]), x0: ev.clientX, y0: ev.clientY, movio: false, id: ev.pointerId }; return; }
  if (ev.target.closest('.toque') || ev.pointerType === 'touch' || ev.button !== 0) return;
  const li = $('#lienzo');
  if (ev.shiftKey) { const [x, y] = enEscena(ev); caja = { x, y, id: ev.pointerId }; ev.preventDefault(); }
  else pan = { x: ev.clientX, y: ev.clientY, sl: li.scrollLeft, st: li.scrollTop, movio: false, id: ev.pointerId };
});
document.addEventListener('pointermove', ev => {
  if (union && ev.pointerId === union.id) {
    if (!union.movio && Math.hypot(ev.clientX - union.cx, ev.clientY - union.cy) < 6) return; union.movio = true;
    const e = $('#escena').getBoundingClientRect(), x1 = (union.x0 - e.left) / S.zoom, y1 = (union.y0 - e.top) / S.zoom, [x2, y2] = enEscena(ev), k = Math.max(30, Math.abs(x2 - x1) / 2);
    let g = $('#union'); if (!g) { $('#cables').insertAdjacentHTML('beforeend', '<path id="union" class="c paso"/>'); g = $('#union'); }
    g.setAttribute('d', `M${x1} ${y1}C${x1 + k} ${y1} ${x2 - k} ${y2} ${x2} ${y2}`); return;
  }
  if (asa && ev.pointerId === asa.id) { asa.n.w = Math.max(120, Math.min(600, Math.round((asa.w + (ev.clientX - asa.x0) / S.zoom) / 20) * 20)); asa.n.h = Math.max(60, Math.min(500, Math.round((asa.h + (ev.clientY - asa.y0) / S.zoom) / 20) * 20));
    const el = $(`[data-nota="${asa.n.id}"]`); el.style.width = asa.n.w + 'px'; el.style.height = asa.n.h + 'px'; asa.movio = true; return; }
  if (caja && ev.pointerId === caja.id) { const [x, y] = enEscena(ev); let r = $('#caja'); if (!r) { $('#cables').insertAdjacentHTML('beforeend', '<rect id="caja" class="caja" rx="8"/>'); r = $('#caja'); }
    Object.entries({ x: Math.min(x, caja.x), y: Math.min(y, caja.y), width: Math.abs(x - caja.x), height: Math.abs(y - caja.y) }).forEach(([k, v]) => r.setAttribute(k, v)); caja.x2 = x; caja.y2 = y; return; }
  if (pan && ev.pointerId === pan.id) { const dx = ev.clientX - pan.x, dy = ev.clientY - pan.y; if (!pan.movio && Math.hypot(dx, dy) < 5) return; pan.movio = true; const li = $('#lienzo'); li.classList.add('pan'); li.scrollLeft = pan.sl - dx; li.scrollTop = pan.st - dy; return; }
  if (!arr || ev.pointerId !== arr.id) return;
  const dx = (ev.clientX - arr.x0) / S.zoom, dy = (ev.clientY - arr.y0) / S.zoom;
  if (!arr.movio && Math.hypot(dx, dy) < 6) return;
  if (!arr.movio) { arr.movio = true; arr.el.classList.add('arrastra'); arr.el.setPointerCapture?.(ev.pointerId); }
  ev.preventDefault();
  arr.grupo.forEach((g, i) => { g.x = Math.max(0, Math.round((arr.pos[i][0] + dx) / 20) * 20); g.y = Math.max(0, Math.round((arr.pos[i][1] + dy) / 20) * 20);
    const el = g.bloque ? $(`[data-nodo="${g.id}"]`) : $(`[data-nota="${g.id}"]`); if (el) { el.style.left = g.x + P + 'px'; el.style.top = g.y + P + 'px'; } });
  pintarCables();
});
document.addEventListener('pointerup', ev => {
  if (union && ev.pointerId === union.id) {
    const u = union, el = document.elementFromPoint(ev.clientX, ev.clientY)?.closest('.nodo'); union = null; $('#union')?.remove(); arrastre = Date.now();
    if (!u.movio) { if (u.libre) paleta({ id: u.de, salida: u.salida }); else toast('Esa salida ya tiene cable: arrastrá desde ella para unirla con otro paso más'); return; }
    if (el && el.dataset.nodo !== u.de) unir(u.de, el.dataset.nodo, u.salida); else if (!el) paleta({ id: u.de, salida: u.salida });   // soltar en el vacío: sumar un paso ahí
    return;
  }
  if (asa && ev.pointerId === asa.id) { const m = asa.movio; asa = null; arrastre = Date.now(); if (m) cambios(); return; }
  if (caja && ev.pointerId === caja.id) { const c = caja; caja = null; $('#caja')?.remove(); arrastre = Date.now(); if (c.x2 == null) return;
    const x1 = Math.min(c.x, c.x2) - P, x2 = Math.max(c.x, c.x2) - P, y1 = Math.min(c.y, c.y2) - P, y2 = Math.max(c.y, c.y2) - P;
    S.multi = new Set(S.def.nodos.filter(n => n.x < x2 && n.x + W > x1 && n.y < y2 && n.y + alto(n) > y1).map(n => n.id)); S.sel = S.multi.size === 1 ? [...S.multi][0] : null; S.selEnlace = S.selNota = null; pintarLienzo(); pintarInsp(); return; }
  if (pan && ev.pointerId === pan.id) { const p = pan; pan = null; $('#lienzo')?.classList.remove('pan'); if (p.movio) arrastre = Date.now(); return; }
  if (!arr || ev.pointerId !== arr.id) return;
  const a = arr; arr = null;
  if (a.movio) { a.el.classList.remove('arrastra'); arrastre = Date.now(); cambios('mover'); pintarLienzo(); }
});

document.addEventListener('click', async ev => {
  if (!S.f) return;
  const t = ev.target.closest('[data-ed],[data-tab],[data-itab],[data-llaves],[data-ficha]');
  if (t?.dataset.tab) { S.tab = t.dataset.tab; return pintarCuerpo(); }
  if (t?.dataset.itab) { S.itab = t.dataset.itab; S.llaves = null; return pintarInsp(); }
  if (t?.dataset.llaves) { S.llaves = S.llaves === t.dataset.llaves ? null : t.dataset.llaves; pintarInsp(); if (S.llaves) cargarReales(nodoSel()); return; }
  if (t?.dataset.ficha) return insertarDato(t.dataset.ficha, t.dataset.para);
  if (!t && ev.target.closest('#lienzo') && Date.now() - arrastre > 300) {
    if (ev.target.closest('.puerto')) return;
    const nd = ev.target.closest('.nodo'), nt = ev.target.closest('.nota'), en = ev.target.closest('.toque');
    if (nd) { const id = nd.dataset.nodo;
      if (ev.shiftKey) { if (S.sel && !S.multi.size) S.multi.add(S.sel); S.multi.has(id) ? S.multi.delete(id) : S.multi.add(id); S.sel = S.multi.size === 1 ? [...S.multi][0] : null; }
      else { S.multi = new Set(); S.sel = S.sel === id && !matchMedia('(max-width:860px)').matches ? null : id; if (S.reales?.nodo !== id) S.llaves = null; }
      S.selNota = S.selEnlace = null; }
    else if (nt) { S.selNota = nt.dataset.nota; S.sel = S.selEnlace = null; S.multi = new Set(); }
    else if (en) { S.selEnlace = Number(en.dataset.enlace); S.sel = S.selNota = null; S.multi = new Set(); }
    else { S.sel = S.selNota = S.selEnlace = null; S.multi = new Set(); }
    pintarLienzo(); return pintarInsp();
  }
  if (!t) return;
  const a = t.dataset.ed;
  if (a === 'desel') { S.sel = S.selNota = S.selEnlace = null; S.multi = new Set(); pintarLienzo(); pintarInsp(); }
  if (a === 'corr-ir') { const cs = corridas(S.f.pasos), i = cs.findIndex(c => c.id === S.corrida) + Number(t.dataset.d); if (cs[i]) { S.corrida = cs[i].id; S.pulso = true; S.reales = null; pintarLienzo(); pintarCorrida(); pintarInsp(); } }
  if (a === 'corr-quitar') { S.sinCorrida = true; pintarLienzo(); pintarCorrida(); pintarInsp(); }
  if (a === 'corr-ver') { S.sinCorrida = false; S.pulso = true; pintarLienzo(); pintarCorrida(); pintarInsp(); }
  if (a === 'zoom') { const z = Number(t.dataset.z); z ? zoomEn(S.zoom + z * 0.15) : (S.zoom = ajustarZoom(), pintarLienzo()); }
  if (a === 'mover') { S.mover = !S.mover; $('#lienzo').classList.toggle('mover', S.mover); t.setAttribute('aria-pressed', S.mover); toast(S.mover ? 'Arrastrá los pasos con el dedo para ordenarlos' : 'Listo: el dibujo vuelve a moverse con el dedo'); }
  if (a === 'publicar') publicar();
  if (a === 'paleta') { S.enMedio = null; paleta(); }
  if (a === 'en-medio') { S.enMedio = S.selEnlace; paleta(null); }
  if (a === 'sumar') { document.body.classList.remove('open'); document.activeElement?.blur(); sumarPaso(t.dataset.b); }
  if (a === 'desunir') { S.def.enlaces = S.def.enlaces.filter(e => !(e.de === t.dataset.de && e.a === t.dataset.a && (e.salida || 'sigue') === t.dataset.s)); cambios(); pintarInsp(); }
  if (a === 'quitar') quitar();
  if (a === 'duplicar') { if (copiar()) pegar(); }
  if (a === 'deshacer') historia(-1);
  if (a === 'rehacer') historia(1);
  if (a === 'ordenar') ordenar();
  if (a === 'nota') notaNueva();
  if (a === 'probar') probar();
  if (a === 'probar-desde') probarDesde();
  if (a === 'ajustes-flujo') ajustesFlujo();
  if (a === 'volver-v') volverA(Number(t.dataset.n));
  if (a === 'menu') { const f = S.f; menu(t, [{ t: 'Ajustes del flujo', icono: 'ajustes', f: ajustesFlujo },
    !f.archivado && { t: f.prendido ? 'Apagar' : 'Prender', icono: f.prendido ? 'x' : 'probar', f: () => prender(f) },
    f.prendido && { t: f.modo === 'real' ? 'Volver a prueba' : 'Pasar a funcionando', icono: 'ok', f: () => modo(f) }, '-',
    { t: 'Bajar el dibujo como archivo', icono: 'bajar', f: exportar }, { t: 'Cargar un archivo (de Girvo o de n8n)', icono: 'subir', f: () => { if (hayCambios() && !confirm('El archivo reemplaza tu borrador. ¿Seguir?')) return; $('#archivo').click(); } },
    { t: 'Copiar a otra empresa', icono: 'copiar', f: () => flujoNuevo(f) }, '-',
    hayCambios() && { t: 'Descartar el borrador', icono: 'deshacer', peligro: true, f: descartar }, { t: f.archivado ? 'Sacar del archivo' : 'Archivar', icono: 'archivo', peligro: !f.archivado, f: () => archivar(f) }]); }
  if (a === 'lista-x') { const n = nodoSel(), v = [...ajustesDe(n)[t.dataset.k]]; v.splice(Number(t.dataset.i), 1); poner(t.dataset.k, v); pintarInsp(); }
  if (a === 'par-x') { t.closest('.par').remove(); leerPares(t.dataset.k); }
  if (a === 'par-mas') { t.insertAdjacentHTML('beforebegin', parFila(bloque(nodoSel().bloque).campos.find(c => c.k === t.dataset.k), ['', ''])); t.previousElementSibling.querySelector('input').focus(); }
});
document.addEventListener('dblclick', ev => { const nt = ev.target.closest?.('.nota'); if (nt && S.f) { S.selNota = nt.dataset.nota; S.sel = null; pintarLienzo(); pintarInsp(); setTimeout(() => $('[data-nota-texto]')?.focus(), 30); } });
document.addEventListener('change', ev => {
  if (!S.f) return;
  const sel = ev.target.closest('[data-unir]'); if (sel?.value) return unir(S.sel, sel.value, sel.dataset.unir);
  if (ev.target.name === 'sf') { const n = nodoSel(); if (!n) return; n.ajustes = { ...(n.ajustes || {}) }; if (ev.target.value === 'reintentar') delete n.ajustes.si_falla; else n.ajustes.si_falla = ev.target.value;
    if (ev.target.value !== 'error') S.def.enlaces = S.def.enlaces.filter(e => !(e.de === n.id && e.salida === 'error')); cambios(); }
  if (ev.target.name === 'ncol') { const nota = (S.def.notas || []).find(x => x.id === S.selNota); if (nota) { nota.color = ev.target.value; cambios(); } }
});
// Lo que se escribe en el panel del paso va directo al borrador.
document.addEventListener('input', ev => {
  if (!S.f) return;
  const el = ev.target;
  if (el.dataset.notaTexto !== undefined) { const nota = (S.def.notas || []).find(x => x.id === S.selNota); if (nota) { nota.texto = el.value.slice(0, 2000); cambios('texto'); } return; }
  const n = nodoSel(); if (!n) return;
  if (el.dataset.nombre !== undefined) { n.nombre = el.value.slice(0, 60) || bloque(n.bloque).titulo; return cambios('texto'); }
  if (el.dataset.reint !== undefined) { const v = Math.max(0, Math.min(3, Math.round(Number(el.value) || 0))); n.ajustes = { ...(n.ajustes || {}) }; if (v === 3) delete n.ajustes.reintentos; else n.ajustes.reintentos = v; return cambios('texto'); }
  if (el.dataset.k && el.closest('.insp')) { const f = bloque(n.bloque).campos.find(c => c.k === el.dataset.k); if (!f) return;
    poner(f.k, f.t === 'numero' ? (el.value === '' ? f.d : Number(el.value)) : f.t === 'si_no' ? el.checked : el.value, ['texto', 'largo', 'numero'].includes(f.t) ? 'texto' : undefined);
    if (['agente', 'flujo', 'si_no', 'elegir'].includes(f.t)) pintarInsp(); }
  if (el.dataset.par) leerPares(el.dataset.par);
});
document.addEventListener('keydown', ev => {
  if (!S.f || S.tab !== 'dibujo' || Cmd.abierto()) return;
  const abierta = document.body.classList.contains('open'), mod = ev.metaKey || ev.ctrlKey, k = ev.key.toLowerCase();
  if (ev.target.dataset?.lista && (ev.key === 'Enter' || ev.key === ',')) { ev.preventDefault(); const kk = ev.target.dataset.lista, v = ev.target.value.trim(); if (!v) return;
    poner(kk, [...(ajustesDe(nodoSel())[kk] || []), v]); pintarInsp(); return $(`[data-lista="${kk}"]`)?.focus(); }
  if (mod && k === 's') { ev.preventDefault(); if (hayCambios() && !abierta) publicar(); return; }
  if (ev.key === 'Escape') { if (abierta) document.body.classList.remove('open'); else if (S.llaves) { S.llaves = null; pintarInsp(); } else if (S.sel || S.multi.size || S.selNota || S.selEnlace != null) { S.sel = S.selNota = S.selEnlace = null; S.multi = new Set(); pintarLienzo(); pintarInsp(); } return; }
  if (abierta || escribiendo(ev)) return;
  if (mod && k === 'z') { ev.preventDefault(); return historia(ev.shiftKey ? 1 : -1); }
  if (mod && k === 'y') { ev.preventDefault(); return historia(1); }
  if (mod && k === 'c') { if (copiar()) ev.preventDefault(); return; }
  if (mod && k === 'v') { if (S.porta) { ev.preventDefault(); pegar(); } return; }
  if (mod && k === 'd') { ev.preventDefault(); if (copiar()) pegar(); return; }
  if (mod && k === 'a') { ev.preventDefault(); S.multi = new Set(S.def.nodos.map(n => n.id)); S.sel = null; pintarLienzo(); return pintarInsp(); }
  if (mod) return;
  if (ev.key === 'Delete' || ev.key === 'Backspace') { ev.preventDefault(); return quitar(); }
  if (ev.key === 'Tab' && (document.activeElement === document.body || ev.target.closest?.('#lienzo'))) { ev.preventDefault(); S.enMedio = null; return paleta(); }
  if (ev.key === 'Enter' || ev.key === ' ') { const nd = ev.target.closest?.('.nodo'); if (nd) { ev.preventDefault(); S.sel = nd.dataset.nodo; S.multi = new Set(); pintarLienzo(); pintarInsp(); } return; }
  const fl = { ArrowLeft: [-20, 0], ArrowRight: [20, 0], ArrowUp: [0, -20], ArrowDown: [0, 20] }[ev.key];
  if (fl && elegidos().length) { ev.preventDefault(); for (const n of elegidos()) { n.x = Math.max(0, n.x + fl[0]); n.y = Math.max(0, n.y + fl[1]); } cambios('flechas'); }
});
addEventListener('DOMContentLoaded', () => {
  $('#archivo').addEventListener('change', ev => { const f = ev.target.files[0]; ev.target.value = ''; if (f) importar(f); });
  document.addEventListener('pointerdown', ev => { const m = ev.target.closest?.('#mini'); if (!m || !S.f) return; const li = $('#lienzo'), r = m.getBoundingClientRect(), w = Number(m.dataset.w), h = Number(m.dataset.h), s = Math.min(r.width / w, r.height / h);
    const ox = (r.width - w * s) / 2, oy = (r.height - h * s) / 2; li.scrollTo({ left: ((ev.clientX - r.left - ox) / s) * S.zoom - li.clientWidth / 2, top: ((ev.clientY - r.top - oy) / s) * S.zoom - li.clientHeight / 2, behavior: 'smooth' }); });
});
addEventListener('beforeunload', ev => { if (S.f && S.pend) { guardarBorrador(true); ev.preventDefault(); ev.returnValue = ''; } });
addEventListener('resize', () => { if (S.f && S.tab === 'dibujo') { pintarCables(); pintarMini(); } });
