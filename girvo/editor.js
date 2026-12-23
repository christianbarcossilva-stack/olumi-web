// Girvo · el editor de un flujo: el dibujo (pasos, cables y notas), el panel de cada paso, probar, publicar y versiones.
// Se edita un borrador que se guarda solo; lo que está funcionando no cambia hasta tocar «Publicar».
// Usa lo de app.js (S, sb, $, esc, icon, toast, confirmar, menu, bloque, ajustesDe, corridas…).
const W = 224, P = 60;                                           // ancho de cada paso y margen del dibujo
const IDIOMA = { es: 'español', pt: 'portugués', en: 'inglés' };
const RUTA = new Set(['si.campo', 'elegir.campo', 'para.cada.lista', 'solo.nuevos.lista', 'texto.leer.campo', 'calcular.formula', 'lista.trabajar.lista']);   // campos donde va el nombre del dato, sin llaves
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
  'calcular': a => corto(a.formula, 30) || 'Falta la fórmula', 'codigo': a => corto(String(a.codigo || '').split('\n').find(l => l.trim() && !l.trim().startsWith('//')), 30) || 'Falta el código', 'memoria.leer': a => `«${corto(a.clave, 22)}»`, 'memoria.guardar': a => `«${corto(a.clave, 22)}»`,
  'olumi.pedido': a => `Origen «${a.origen}»`, 'olumi.crear': a => (a.solo_guardar ? 'Solo guarda en la charla' : corto(a.titulo, 30)),
  'whatsapp.frenos': a => `Un aviso cada ${a.horas} h`,
  'whatsapp.responder': a => (a.aprobar ? 'Espera tu aprobación · ' : '') + (a.preguntar_falta ? 'pregunta lo que falta' : 'manda el texto'),
  'whatsapp.enviar': a => (a.aprobar ? 'Espera tu aprobación · ' : '') + `a ${corto(a.numero, 18) || '…'}`, 'whatsapp.avisarme': a => corto(a.texto, 30),
  'ia.agente': a => (S.d?.agentes || []).find(x => x.id === a.agente)?.nombre || 'Sin agente elegido',
  'flujo.llamar': a => (S.d?.flujos || []).find(x => x.id === a.flujo)?.nombre || 'Sin flujo elegido',
  'web.pedido': a => { try { return `${a.metodo} ${new URL(a.url).host}`; } catch { return a.url ? corto(a.url, 28) : 'Falta la dirección'; } },
  'disparo.mcp': a => corto(a.nombre, 28) || 'Falta el nombre', 'mcp.usar': a => corto(a.herramienta, 28) || 'Falta la herramienta', 'hoja.leer': a => (a.columna ? `Donde ${corto(a.columna, 14)} = ${corto(a.valor, 14)}` : a.planilla ? 'Todas las filas' : 'Falta la planilla'), 'hoja.sumar': a => Object.keys(a.valores || {}).slice(0, 3).join(', ') || 'Falta la planilla',
  'correo.enviar': a => (a.aprobar !== false ? 'Espera tu aprobación · ' : '') + `a ${corto(a.para, 20) || '…'}`, 'agenda.crear': a => (a.aprobar !== false ? 'Espera tu aprobación · ' : '') + (corto(a.titulo, 24) || 'Falta el título'), 'agenda.leer': a => (Number(a.dias) > 1 ? `Próximos ${a.dias} días` : 'Próximas 24 horas'),
  'disparo.formulario': a => `${(a.campos || []).length} preguntas`, 'lista.trabajar': a => `${(S.cat.bloques['lista.trabajar'].campos.find(c => c.k === 'hacer').o.find(o => o[0] === a.hacer) || [, ''])[1]}`, 'fecha': a => ({ sumar: `${a.fecha ? corto(a.fecha, 14) : 'Ahora'} ${String(a.cantidad).startsWith('-') ? '' : '+ '}${a.cantidad} ${a.unidad === 'habiles' ? 'días hábiles' : a.unidad === 'dias' ? 'días' : a.unidad}`, diferencia: 'Cuánto falta' }[a.hacer] || corto(a.fecha, 28) || 'Ahora'),
  'tabla.leer': a => (a.tabla ? `${corto(a.tabla, 14)}${a.columna ? ` · ${corto(a.columna, 12)}` : ''}` : 'Falta la tabla'), 'tabla.guardar': a => a.tabla ? `En ${corto(a.tabla, 22)}` : 'Falta la tabla', 'tabla.borrar': a => a.tabla ? `De ${corto(a.tabla, 22)}` : 'Falta la tabla',
  'correo.casilla': a => (a.aprobar ? 'Espera tu aprobación · ' : '') + (a.servidor ? `a ${corto(a.para, 20) || '…'}` : 'Falta el servidor'),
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
// ── Con «Probar lo nuevo» (nuevo.js): grupos que se pliegan, datos fijados, repetir la corrida y cuántos datos pasaron por cada cable ──
const NUE = () => typeof Nuevo === 'object' && Nuevo.on;
const grupos = () => (NUE() && S.def?.grupos) || [];
const grupoDe = id => grupos().find(g => g.nodos.includes(id));
const oculto = n => !!grupoDe(n.id)?.plegado;
const GH = 104;                                                  // alto de un grupo plegado
// El marco de un grupo se acomoda solo a sus pasos (no se estira a mano); plegado es una tarjeta del ancho de un paso.
function marco(g) {
  const ns = S.def.nodos.filter(n => g.nodos.includes(n.id)); if (!ns.length) return null;
  const x = Math.min(...ns.map(n => n.x)), y = Math.min(...ns.map(n => n.y));
  return g.plegado ? { x, y, w: W, h: GH } : { x: x - 24, y: y - 52, w: Math.max(...ns.map(n => n.x + W)) - x + 48, h: Math.max(...ns.map(n => n.y + alto(n))) - y + 76 };
}
function limpiarGrupos() {
  if (!S.def.grupos) return; const ids = new Set(S.def.nodos.map(n => n.id));
  S.def.grupos = S.def.grupos.map(g => ({ ...g, nodos: g.nodos.filter(id => ids.has(id)) })).filter(g => g.nodos.length);
  if (!S.def.grupos.length) delete S.def.grupos; if (S.selGrupo && !grupos().some(g => g.id === S.selGrupo)) S.selGrupo = null;
}
function agrupar() {
  const L = elegidos(); if (!NUE() || !L.length) return;
  const ids = L.map(n => n.id), gs = (S.def.grupos || []).map(g => ({ ...g, nodos: g.nodos.filter(id => !ids.includes(id)) }));
  const id = 'g-' + Math.random().toString(36).slice(2, 7), color = COLORES[(gs.length + 1) % COLORES.length];
  S.def.grupos = [...gs, { id, titulo: 'Grupo nuevo', color, nodos: ids, plegado: false }];
  S.selGrupo = id; S.sel = S.selNota = S.selEnlace = null; S.multi = new Set(); cambios(); pintarInsp();
  setTimeout(() => { const i = $('[data-grupo-titulo]'); i?.focus(); i?.select(); }, 40);
}
const motorDesde = v => String(S.d?.motor?.version || '0').localeCompare(v, undefined, { numeric: true }) >= 0, motorFija = () => motorDesde('0.5.0');
async function fijar(n = nodoSel()) {
  if (!n || !NUE() || bloque(n.bloque).categoria === 'cuando') return;
  if (n.fijado) { delete n.fijado; cambios(); pintarInsp(); return toast(`«${n.nombre}» vuelve a correr al probar`); }
  const p = corridaSel()?.pasos.filter(x => x.nodo === n.id && x.estado !== 'error' && x.estado !== 'espera').at(-1);
  if (!p) return toast('Primero hacé que corra una vez con «Probar»: así hay datos para fijar');
  const { data } = await sb.rpc('auto_paso', { ejecucion: p.id }), d = data?.detalle?.datos;
  if (!d || typeof d !== 'object') return toast('Esa ejecución no guardó los datos de este paso');
  if (JSON.stringify(d).length > 20000) return toast('Son demasiados datos para fijar (más de 20 KB)');
  n.fijado = { d, salida: salidasDe(n).includes(p.detalle?.salida) ? p.detalle.salida : 'sigue', resumen: corto(p.detalle?.resumen, 120), de: p.corrida || null, en: p.creado };
  cambios(); pintarInsp(); toast(`Fijado: al probar, «${n.nombre}» no corre y usa estos datos`);
}
function editarFijado() {
  const n = nodoSel(); if (!n?.fijado) return;
  confirmar(`Datos fijados de «${n.nombre}»`, 'Al probar, este paso no corre: le pasa estos datos a los siguientes. Cambialos para probar otros casos.', 'Guardar', () => {
    let d; try { d = JSON.parse($('#fj-d').value || '{}'); if (!d || typeof d !== 'object' || Array.isArray(d)) throw 0; } catch { toast('Tienen que ser un JSON entre llaves { }'); return false; }
    if (JSON.stringify(d).length > 20000) { toast('Son demasiados datos (más de 20 KB)'); return false; }
    n.fijado = { ...n.fijado, d, salida: $('#fj-s')?.value || 'sigue', en: new Date().toISOString(), editado: true }; cambios(); pintarInsp();
  }, `<label>Datos<textarea class="inp" id="fj-d" rows="12" style="font-family:ui-monospace,Menlo,monospace;font-size:12.5px">${esc(JSON.stringify(n.fijado.d, null, 2))}</textarea></label>
    ${salidasDe(n).length > 1 ? `<label>Sale por<select class="inp" id="fj-s">${salidasDe(n).map(s => `<option value="${s}" ${n.fijado.salida === s ? 'selected' : ''}>${esc(etiqueta(n, s) || 'Sigue')}</option>`).join('')}</select></label>` : ''}`);
}
// Repetir la corrida sobre el dibujo: los pasos se encienden en el orden en que corrieron.
function repetir() {
  const c = corridaSel(), e = $('#escena'); if (!c || !e) return;
  clearTimeout(S.tRep); pintarLienzo(); e.classList.add('repite');
  const ver = id => e.querySelector(`[data-nodo="${CSS.escape(id)}"]`) || (grupoDe(id)?.plegado ? e.querySelector(`[data-grupo-card="${grupoDe(id).id}"]`) : null);
  e.querySelectorAll('.nodo.llego, .nodo.plegado, #cables path.c.paso, #cables .cuenta').forEach(x => x.classList.add('apagado'));
  const orden = c.pasos.filter(p => p.nodo), b = $('[data-ed="repetir"]'); if (b) b.disabled = true;
  let i = 0;
  (function paso() {
    const p = orden[i++]; if (!p) { e.classList.remove('repite'); if (b) b.disabled = false; return; }
    const el = ver(p.nodo); if (el) { el.classList.remove('apagado'); el.classList.remove('pop'); void el.offsetWidth; el.classList.add('pop'); }
    e.querySelectorAll(`#cables [data-a="${CSS.escape(p.nodo)}"]`).forEach(x => { x.classList.remove('apagado');
      if (x.matches('path.c')) x.insertAdjacentHTML('afterend', `<circle class="pulso" r="4"><animateMotion dur=".45s" path="${x.getAttribute('d')}" fill="freeze"/><animate attributeName="opacity" values="1;1;0" dur=".9s" fill="freeze"/></circle>`); });
    S.tRep = setTimeout(paso, 520);
  })();
}


// ── Abrir un flujo ──
async function cargarFlujo(callado) {
  const id = (location.hash.match(/flujo=([0-9a-f-]{36})/) || [])[1]; if (!id) return;
  const { data, error } = await sb.rpc('auto_flujo', { flujo: id });
  if (error || !data) { if (!callado) { toast('No se pudo abrir el flujo'); location.hash = 'flujos'; } return; }
  const mismo = S.def && S.f?.id === data.id;
  if (mismo && data.version !== S.f.version && !igual(data.definicion, S.pub)) { toast(hayCambios() ? 'Alguien publicó otra versión mientras editabas: al publicar te va a avisar.' : 'Se publicó una versión nueva: se actualizó el dibujo.'); if (!hayCambios()) S.def = structuredClone(data.definicion); }
  S.pub = structuredClone(data.definicion || { nodos: [], enlaces: [] });
  if (!mismo) { S.cmp = null; S.zoom = 0; S.def = structuredClone(data.borrador?.nodos ? data.borrador : S.pub); S.sinCorrida = false; S.reales = null; S.llaves = null; S.multi = new Set(); S.selNota = S.selEnlace = null; S.hist = [JSON.stringify(S.def)]; S.hi = 0; S.itab = 'ajustes'; S.pend = false; S.borradorEn = data.borrador_en; }
  S.f = data;
  const cs = corridas(data.pasos);
  if (S.siguiendo) S.corrida = cs.some(c => c.id === S.siguiendo.id) ? S.siguiendo.id : null;
  else if (!S.corrida || !cs.some(c => c.id === S.corrida)) S.corrida = cs[0]?.id || null;
  if (callado && document.querySelector('.fhead')) return refrescarFlujo();
  dibujarFlujo();
  const inf = JSON.parse(sessionStorage.getItem('girvo.informe') || 'null'); if (inf?.id === data.id) { sessionStorage.removeItem('girvo.informe'); verInforme(inf.filas); }
}
function dibujarFlujo() {
  document.body.classList.add('flujo'); document.body.classList.toggle('mira', soloMira());
  $('#app').innerHTML = `<div class="fhead" id="fhead"></div><div id="fcuerpo"></div>`;
  pintarCabeza(); pintarCuerpo();
}
function refrescarFlujo() { if (arr || union || pan || caja || asa || dedos.size) return; pintarCabeza(); if (S.tab === 'dibujo') { pintarLienzo(); pintarCorrida(); if (!document.activeElement?.closest('.insp')) pintarInsp(); } else if (!S.cmp && !document.querySelector('.menu-pop')) pintarCuerpo(); }

function pintarCabeza() {
  const f = S.f, c = hayCambios(), box = $('#fhead'); if (!box) return;
  const est = !f.prendido ? ['Apagado', 'var(--muted)'] : f.modo === 'real' ? ['Funcionando', 'var(--pass)'] : ['En prueba', 'var(--warn)'];
  box.innerHTML = `<div class="miga"><a class="round sm" href="#flujos" aria-label="Volver a los flujos" title="Volver a los flujos">${icon('atras')}</a>
      <span style="min-width:0"><button class="titulo-f" data-ed="ajustes-flujo" title="Nombre, descripción y qué hacer si falla">${esc(f.nombre)}</button><span class="sub" id="estado-b">${esc(f.empresa)} · versión ${f.version}${c ? ' · <b>borrador sin publicar</b>' : ''}</span></span>
      <span class="state" style="--c:${est[1]}">${f.archivado ? 'Archivado' : est[0]}</span>${f.fallas >= 3 ? `<span class="state" style="--c:var(--deny)">Falló ${f.fallas} veces seguidas</span>` : ''}</div>
    <span class="seg" role="tablist">${[['dibujo', 'Dibujo'], ['corridas', 'Ejecuciones'], ['versiones', 'Versiones']].map(([k, t]) => `<button data-tab="${k}" role="tab" aria-pressed="${S.tab === k}">${t}</button>`).join('')}</span>
    ${soloMira() ? '' : `<button class="btn" data-ed="probar">${icon('probar')}<span class="lbl">Probar</span></button>
    <button class="btn pri" data-ed="publicar" ${c ? '' : 'disabled'} title="${c ? 'Pasar el borrador a lo que funciona' : 'No hay cambios para publicar'}">${icon('subir')}<span class="lbl">Publicar</span></button>`}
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
          <button data-ed="nota" title="Poner una nota en el dibujo" aria-label="Poner una nota">${icon('nota')}</button><button data-ed="ordenar" title="Ordenar el dibujo solo" aria-label="Ordenar el dibujo">${icon('ordenar')}</button><hr>${NUE() ? `<button data-con="cop" id="b-cop" aria-pressed="false" title="Contale al copiloto qué querés y arma el borrador">${pix('chispa')}Copiloto</button><hr>` : ''}
          <button data-ed="zoom" data-z="-1" aria-label="Alejar">${icon('menos')}</button><button data-ed="zoom" data-z="0" class="pct" id="b-pct" title="Ajustar a la pantalla" aria-label="Ajustar a la pantalla">100%</button><button data-ed="zoom" data-z="1" aria-label="Acercar">${icon('mas')}</button>
          ${tactil ? `<hr><button data-ed="mover" aria-pressed="${S.mover}" title="Mover pasos con el dedo">${icon('mano')}Mover</button>` : ''}</div>
        <div class="mini-mapa" id="mini" title="Mapa del dibujo: tocá para ir"></div>
        <div class="corr" id="corr"></div></div>
      <aside class="insp" id="insp" aria-label="Ajustes del paso"></aside>${NUE() ? '<aside class="cop" id="cop" aria-label="Copiloto" aria-hidden="true"></aside>' : ''}</div>`;
    if (S.zoom) pintarLienzo(); else encuadrar(); pintarCorrida(); pintarInsp(); if (NUE()) { if (sessionStorage.getItem('girvo.cop') === S.f.id) { sessionStorage.removeItem('girvo.cop'); Con.abrir(true); } else Con.pintar(); }
    // Rueda y trackpad, como en n8n: dos dedos mueven el dibujo; pellizcar (o Ctrl/⌘ + rueda) acerca y aleja donde está el puntero.
    const li = $('#lienzo'); let z0 = 1;
    li.addEventListener('wheel', ev => { ev.preventDefault(); const u = ev.deltaMode ? 16 : 1, dx = ev.deltaX * u, dy = ev.deltaY * u;
      if (ev.ctrlKey || ev.metaKey) zoomEn(S.zoom * Math.exp(-Math.max(-25, Math.min(25, dy)) * 0.012), ev.clientX, ev.clientY);
      else ev.shiftKey && !dx ? vista(S.vx - dy, S.vy) : vista(S.vx - dx, S.vy - dy); }, { passive: false });
    li.addEventListener('scroll', () => { if (li.scrollLeft || li.scrollTop) { const x = li.scrollLeft, y = li.scrollTop; li.scrollLeft = li.scrollTop = 0; vista(S.vx - x, S.vy - y); } });   // el foco del teclado desplaza la caja: se pasa a la vista
    li.addEventListener('gesturestart', ev => { ev.preventDefault(); z0 = S.zoom; });                       // Safari avisa el pellizco aparte
    li.addEventListener('gesturechange', ev => { ev.preventDefault(); zoomEn(z0 * ev.scale, ev.clientX, ev.clientY); });
  } else if (S.tab === 'corridas') {
    const cs = corridas(S.f.pasos);
    box.innerHTML = `<div class="tabla log">${cs.length ? cs.map(c => filaCorrida(c, false, S.def)).join('') : '<div class="empty">Todavía no pasó ningún mensaje por este flujo. Probalo con «Probar».</div>'}</div>
      <p class="note" style="margin:0 16px 20px">Acá están las últimas 30. Para buscar entre todas, andá a <a href="#ejecuciones">Ejecuciones</a>. Cada paso queda guardado 30 días.</p>`;
  } else if (S.cmp && NUE()) pintarComparar();
  else {
    box.innerHTML = `<div class="tabla">${S.f.versiones.map(v => `<div class="vrow"><span class="n">v${v.numero}</span><div><p>${esc(v.nota || 'Sin nota')}</p><small>${fecha(v.creado)}${v.autor ? ' · ' + esc(v.autor) : ''}</small></div>
        <div class="acts">${NUE() ? `<button class="btn chico" data-ed="cmp" data-n="${v.numero}" title="Ver qué cambió, sobre el dibujo">Comparar</button>` : ''}${v.numero === S.f.version ? '<span class="state" style="--c:var(--pass)">Publicada</span>' : `<button class="btn chico" data-ed="volver-v" data-n="${v.numero}">Volver a esta</button>`}</div></div>`).join('') || '<div class="empty">Sin versiones.</div>'}</div>
      <p class="note" style="margin:0 16px 20px">Cada vez que se publica queda una versión, sin límite. Volver a una vieja la publica como nueva: no se pierde nada.</p>`;
  }
}

// ── El dibujo ──
function pintarLienzo() {
  const def = S.def, esc_ = $('#escena'); if (!esc_) return;
  const c = corridaSel(), ult = {}; c?.pasos.forEach(p => (ult[p.nodo] = p));
  const notas = def.notas || [];
  const w = Math.max(0, ...def.nodos.map(n => n.x), ...notas.map(n => n.x + n.w - W), ...grupos().map(g => { const m = marco(g); return m ? m.x + m.w - W : 0; })) + W + P * 2 + 360, h = Math.max(0, ...def.nodos.map(n => n.y + alto(n)), ...notas.map(n => n.y + n.h)) + P * 2 + 240;
  esc_.style.width = w + 'px'; esc_.style.height = h + 'px'; aplicarVista();
  if ($('#b-des')) { $('#b-des').disabled = S.hi <= 0; $('#b-reh').disabled = S.hi >= S.hist.length - 1; }
  const gs = grupos(), M = new Map(gs.map(g => [g.id, marco(g)]));
  esc_.innerHTML = gs.filter(g => !g.plegado && M.get(g.id)).map(g => { const m = M.get(g.id);
      return `<div class="grupo${S.selGrupo === g.id ? ' sel' : ''}" data-grupo="${esc(g.id)}" style="left:${m.x + P}px;top:${m.y + P}px;width:${m.w}px;height:${m.h}px;--n:${esc(g.color || COLORES[0])}">
        <header data-grupo-asa="${esc(g.id)}"><b>${esc(g.titulo || 'Grupo')}</b><span>${g.nodos.length} paso${g.nodos.length === 1 ? '' : 's'}</span><button class="round sm" data-ed="g-plegar" data-g="${esc(g.id)}" aria-label="Plegar el grupo" title="Plegar">${icon('menos')}</button></header></div>`; }).join('')
    + notas.map(n => `<div class="nota${S.selNota === n.id ? ' sel' : ''}" data-nota="${esc(n.id)}" style="left:${n.x + P}px;top:${n.y + P}px;width:${n.w}px;height:${n.h}px;--n:${esc(n.color || COLORES[0])}">${esc(n.texto) || '<span class="vacio">Doble clic para escribir</span>'}<span class="asa" data-asa="${esc(n.id)}"></span></div>`).join('')
    + `<svg class="cables" id="cables" aria-hidden="true"></svg>` + gs.filter(g => g.plegado && M.get(g.id)).map(g => { const m = M.get(g.id), ns = def.nodos.filter(n => g.nodos.includes(n.id)), llego = c && ns.some(n => ult[n.id]), err = c && ns.some(n => ult[n.id]?.estado === 'error');
      return `<div role="button" tabindex="0" class="nodo plegado${S.selGrupo === g.id ? ' sel' : ''}${llego ? ' llego' : ''}${c && !llego ? ' no-llego' : ''}" data-grupo="${esc(g.id)}" data-grupo-card="${esc(g.id)}" style="left:${m.x + P}px;top:${m.y + P}px;height:${GH}px;--n:${esc(g.color || COLORES[0])}" aria-label="Grupo ${esc(g.titulo)}, plegado">
        <span class="tx"><b>${esc(g.titulo || 'Grupo')}</b><small>${ns.length} paso${ns.length === 1 ? '' : 's'} adentro${err ? ' · uno falló' : ''}</small><span class="chips">${ns.slice(0, 7).map(n => teja(n.bloque, true)).join('')}${ns.length > 7 ? `<i>+${ns.length - 7}</i>` : ''}</span></span>
        <span class="entra"></span><button class="round sm abrir-g" data-ed="g-plegar" data-g="${esc(g.id)}" aria-label="Desplegar el grupo" title="Desplegar">${icon('mas')}</button>${llego ? `<span class="pin" style="--c:${err ? 'var(--deny)' : 'var(--pass)'}"></span>` : ''}</div>`; }).join('')
    + def.nodos.filter(n => !oculto(n)).map(n => {
    const b = bloque(n.bloque), a = ajustesDe(n), p = ult[n.id], sal = salidasDe(n), H = alto(n);
    let sub; try { sub = SUB[n.bloque]?.(a); } catch { sub = ''; }
    if (!sub || sub === n.nombre) sub = b.titulo === n.nombre ? S.cat.grupos[b.grupo]?.t || '' : b.titulo;
    const est = !c ? '' : p ? `<em style="--c:${p.estado === 'error' ? 'var(--deny)' : p.estado === 'espera' || p.detalle?.fallo ? 'var(--warn)' : 'var(--pass)'}">${p.estado === 'error' ? esc(p.detalle?.error || 'error') : esc(p.detalle?.resumen || hora(p.creado))}</em>` : '';
    const salio = p && p.estado !== 'error' ? p.detalle?.salida || 'sigue' : null;
    return `<div role="button" tabindex="0" class="nodo${S.sel === n.id ? ' sel' : ''}${S.multi.has(n.id) && S.sel !== n.id ? ' multi' : ''}${c && !p ? ' no-llego' : ''}${p ? ' llego' : ''}${NUE() && n.fijado ? ' fijado' : ''}" data-nodo="${esc(n.id)}" data-cat="${b.categoria}" style="left:${n.x + P}px;top:${n.y + P}px;height:${H}px;--g:${colorDe(n.bloque)}" aria-label="${esc(n.nombre)}" aria-pressed="${S.sel === n.id}">
      <span class="lomo">${glifo(b.icono)}</span><span class="tx"><b>${esc(n.nombre)}</b><small>${esc(sub)}</small>${est}</span>${b.categoria === 'cuando' ? '' : '<span class="entra"></span>'}
      ${p ? `<span class="pin" style="--c:${p.estado === 'error' ? 'var(--deny)' : p.estado === 'espera' ? 'var(--warn)' : 'var(--pass)'}"></span>` : ''}${NUE() && n.fijado ? `<span class="fij" title="Datos fijados: al probar, este paso no corre y usa lo fijado">${icon('fijar')}Fijado</span>` : ''}${n.ajustes?.si_falla && n.ajustes.si_falla !== 'reintentar' ? `<span class="marca-f" title="Si falla, el flujo sigue">${icon('alerta')}</span>` : ''}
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
  const pos = Object.fromEntries(def.nodos.map(n => [n.id, n])), out = [], pulsar = S.pulso && !matchMedia('(prefers-reduced-motion:reduce)').matches, vistos = new Set();
  // Cuántos datos pasaron por cada cable en la ejecución pintada: las veces que el paso salió por ahí, o las veces que corrió el de destino si es su única entrada.
  const veces = (id, s) => c ? c.pasos.filter(p => p.nodo === id && p.estado !== 'error' && (s == null || (p.detalle?.salida || 'sigue') === s)).length : 0;
  const entradas = id => def.enlaces.filter(e => e.a === id && ult[e.de] && ult[e.de].estado !== 'error').length;
  def.enlaces.forEach((e, i) => {
    const n = pos[e.de], m = pos[e.a]; if (!n || !m) return;
    const g1 = grupoDe(n.id)?.plegado ? grupoDe(n.id) : null, g2 = grupoDe(m.id)?.plegado ? grupoDe(m.id) : null;
    if (g1 && g1 === g2) return;
    const s = e.salida || 'sigue', m1 = g1 && marco(g1), m2 = g2 && marco(g2);
    const d = curva(g1 ? [m1.x + P + W + 10, m1.y + P + GH / 2] : [n.x + P + W + 10, puertoY(n, s)], g2 ? [m2.x + P - 6, m2.y + P + GH / 2] : [m.x + P - 6, m.y + P + alto(m) / 2], g1 ? GH : alto(n));
    if (vistos.has(d)) return; vistos.add(d);
    const pasa = ult[n.id] && ult[n.id].estado !== 'error' && (ult[n.id].detalle?.salida || 'sigue') === s && ult[m.id];
    const cuenta = NUE() && pasa ? (entradas(m.id) === 1 ? Math.max(veces(m.id), 1) : Math.max(veces(n.id, s), 1)) : 0;
    out.push(`<path class="toque" data-enlace="${i}" d="${d}"/><path class="c${s === 'error' ? ' falla' : ''}${pasa ? ' paso' : ''}${S.selEnlace === i ? ' sel' : ''}" d="${d}" data-de="${esc(n.id)}" data-a="${esc(m.id)}"${cuenta ? ` data-cuenta="${cuenta}"` : ''}/>${pasa && pulsar ? `<circle class="pulso" r="4"><animateMotion dur="1.1s" repeatCount="2" path="${d}" fill="freeze"/><animate attributeName="opacity" values="1;1;0" dur="2.2s" fill="freeze"/></circle>` : ''}`);
  });
  svg.innerHTML = out.join(''); S.pulso = false;
  if (NUE() && S.zoom >= 0.5) svg.querySelectorAll('path[data-cuenta]').forEach(x => { const L = x.getTotalLength(), q = x.getPointAtLength(L / 2), k = Number(x.dataset.cuenta), n = k > 99 ? '99+' : String(k), w = Math.max(18, 8 + n.length * 7);
    x.insertAdjacentHTML('afterend', `<g class="cuenta" data-a="${x.dataset.a}" transform="translate(${q.x - w / 2} ${q.y - 9})"><title>Pasó ${k === 1 ? '1 dato' : k + ' datos'} por acá</title><rect width="${w}" height="18" rx="9"/><text x="${w / 2}" y="12.5">${n}</text></g>`); });
}
function pintarMini() {
  const box = $('#mini'), li = $('#lienzo'); if (!box || !li || !S.def.nodos.length) return;
  const ns = S.def.nodos, x0 = 0, y0 = 0, x1 = Math.max(...ns.map(n => n.x + W)) + P * 2, y1 = Math.max(...ns.map(n => n.y + alto(n))) + P * 2;
  const w = Math.max(x1 - x0, li.clientWidth / S.zoom), h = Math.max(y1 - y0, li.clientHeight / S.zoom);
  box.innerHTML = `<svg viewBox="0 0 ${w} ${h}" preserveAspectRatio="xMidYMid meet">${ns.filter(n => !oculto(n)).map(n => `<rect class="n" x="${n.x + P}" y="${n.y + P}" width="${W}" height="${alto(n)}" rx="18" style="--g:${colorDe(n.bloque)}"/>`).join('')}${grupos().filter(g => g.plegado).map(g => { const m = marco(g); return m ? `<rect class="n" x="${m.x + P}" y="${m.y + P}" width="${W}" height="${GH}" rx="18" style="--g:${esc(g.color)}"/>` : ''; }).join('')}
    <rect class="v" x="${-S.vx / S.zoom}" y="${-S.vy / S.zoom}" width="${li.clientWidth / S.zoom}" height="${li.clientHeight / S.zoom}" rx="14"/></svg>`;
  box.dataset.w = w; box.dataset.h = h;
}
function ajustarZoom() {
  const l = $('#lienzo'); if (!l || !S.def?.nodos.length) return 1;
  const w = Math.max(...S.def.nodos.map(n => n.x)) + W + P * 2 + 40, h = Math.max(...S.def.nodos.map(n => n.y + alto(n))) + P * 2 + 20;
  const z = Math.min(1, (l.clientWidth - 8) / w, (l.clientHeight - 54) / h < 0.55 ? 1 : (l.clientHeight - 54) / h);
  return Math.max(l.clientWidth < 700 ? 0.72 : 0.45, z);                // en el teléfono no se achica tanto: se recorre con el dedo
}
// La vista del dibujo: cuánto está corrido (S.vx, S.vy, en pixeles de pantalla) y el zoom. Se mueve libre, como en n8n,
// pero siempre queda un pedazo del dibujo a la vista. El punteado del fondo acompaña.
function aplicarVista() {
  const l = $('#lienzo'), e = $('#escena'); if (!l || !e) return; S.zoom ||= 1; S.vx ||= 0; S.vy ||= 0;
  e.style.transform = `translate(${S.vx}px,${S.vy}px) scale(${S.zoom})`;
  const g = 20 * S.zoom * (S.zoom < 0.6 ? 2 : 1); l.style.backgroundSize = `${g}px ${g}px`; l.style.backgroundPosition = `${S.vx}px ${S.vy + 46}px`;
  const pct = $('#b-pct'); if (pct) pct.textContent = Math.round(S.zoom * 100) + '%';
  cancelAnimationFrame(aplicarVista.r); aplicarVista.r = requestAnimationFrame(pintarMini);
}
function vista(x, y, suave) {
  const l = $('#lienzo'), e = $('#escena'); if (!l || !e) return; const m = 120;
  S.vx = Math.max(m - e.offsetWidth * S.zoom, Math.min(l.clientWidth - m, x)); S.vy = Math.max(m - e.offsetHeight * S.zoom, Math.min(l.clientHeight - m, y));
  if (suave && !matchMedia('(prefers-reduced-motion:reduce)').matches) { e.classList.add('suave'); clearTimeout(vista.t); vista.t = setTimeout(() => e.classList.remove('suave'), 280); }
  aplicarVista();
}
function zoomEn(z, cx, cy) {
  const l = $('#lienzo'), r = l.getBoundingClientRect(), antes = S.zoom; z = Math.max(0.2, Math.min(2, z));
  const px = (cx ?? r.left + r.width / 2) - r.left, py = (cy ?? r.top + r.height / 2) - r.top - 46;          // el punto bajo el puntero queda donde está
  S.zoom = z; vista(px - (px - S.vx) / antes * z, py - (py - S.vy) / antes * z);
  // El dibujo entero se repinta al soltar: con un dedo apoyado no, porque el navegador le sigue mandando los movimientos al elemento que tocó.
  clearTimeout(zoomEn.t); zoomEn.t = setTimeout(function f() { if (dedos.size || pan) zoomEn.t = setTimeout(f, 160); else pintarLienzo(); }, 160);
}
// «Ver todo»: el zoom que entra en pantalla y el dibujo centrado si sobra lugar.
function encuadrar(suave) {
  const l = $('#lienzo'); if (!l) return; S.zoom = ajustarZoom();
  const ns = S.def.nodos, w = ns.length ? (Math.max(...ns.map(n => n.x)) + W + P * 2) * S.zoom : 0, h = ns.length ? (Math.max(...ns.map(n => n.y + alto(n))) + P * 2) * S.zoom : 0;
  pintarLienzo(); vista(Math.max(0, (l.clientWidth - w) / 2), Math.max(0, Math.min(60, (l.clientHeight - 46 - h) / 2)), suave);
}
// Deja un paso a la vista (al sumarlo o al saltar a él).
function verNodo(id) {
  const n = S.def.nodos.find(x => x.id === id), l = $('#lienzo'); if (!n || !l) return;
  const x = (n.x + P) * S.zoom + S.vx, y = (n.y + P) * S.zoom + S.vy + 46, w = W * S.zoom, h = alto(n) * S.zoom, m = 40;
  if (x < m || y < m + 46 || x + w > l.clientWidth - m || y + h > l.clientHeight - m) vista(S.vx + (x < m ? m - x : x + w > l.clientWidth - m ? l.clientWidth - m - x - w : 0), S.vy + (y < m + 46 ? m + 46 - y : y + h > l.clientHeight - m ? l.clientHeight - m - y - h : 0), true);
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
      <button class="round sm" data-ed="corr-ir" data-d="-1" aria-label="Ejecución siguiente" ${i <= 0 ? 'disabled' : ''}>${icon('sig')}</button>${NUE() && !matchMedia('(prefers-reduced-motion:reduce)').matches ? `<button class="round sm" data-ed="repetir" aria-label="Repetir la ejecución en el dibujo" title="Repetir: ver de nuevo cómo recorrió el dibujo">${icon('probar')}</button>` : ''}<button class="btn chico" data-act="corrida" data-id="${esc(c.id)}">Ver pasos</button>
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
  const gr = !n && !nota && !en && S.selGrupo && grupos().find(g => g.id === S.selGrupo);
  box.classList.toggle('on', !!(n || nota || en || gr));
  if (gr) { const ns = S.def.nodos.filter(x => gr.nodos.includes(x.id));
    box.innerHTML = `<div class="cab-i"><span class="tag" style="--g:${esc(gr.color || COLORES[0])}">Grupo</span>${cerrar}</div>
      <input class="nombre" data-grupo-titulo value="${esc(gr.titulo)}" aria-label="Nombre del grupo" maxlength="60">
      <div class="campo"><span>Color</span><div class="iconos">${COLORES.map(c => `<label class="ico"><input type="radio" name="gcol" value="${c}" ${(gr.color || COLORES[0]) === c ? 'checked' : ''}><span style="background:color-mix(in srgb,${c} 30%,transparent)"></span></label>`).join('')}</div></div>
      <div class="caja"><h4>${ns.length} paso${ns.length === 1 ? '' : 's'} adentro</h4><div class="chips-g">${ns.map(x => `<span class="chip">${teja(x.bloque, true)}${esc(x.nombre)}</span>`).join('')}</div></div>
      <p class="note">Plegado, el grupo se ve como una sola tarjeta y sus cables entran y salen de ella. Es solo para ordenar el dibujo: el motor corre igual.</p>
      <div style="display:flex;gap:8px;flex-wrap:wrap"><button class="btn chico pri" data-ed="g-plegar" data-g="${esc(gr.id)}">${icon(gr.plegado ? 'mas' : 'menos')}${gr.plegado ? 'Desplegar' : 'Plegar'}</button><button class="btn chico" data-ed="g-desarmar">${icon('x')}Desarmar el grupo</button></div>`; return; }
  if (en) { const a = S.def.nodos.find(x => x.id === en.de), b = S.def.nodos.find(x => x.id === en.a), et = etiqueta(a, en.salida || 'sigue');
    box.innerHTML = `<div class="cab-i"><span class="tag">Cable</span>${cerrar}</div><p style="margin:0;font-size:15px">De <b>${esc(a?.nombre)}</b>${et ? ` (por «${esc(et)}»)` : ''} a <b>${esc(b?.nombre)}</b>.</p>
      <button class="btn" data-ed="en-medio">${icon('mas')}Poner un paso en el medio</button><button class="btn peligro" data-ed="quitar" style="align-self:start">${icon('x')}Quitar el cable</button>`; return; }
  if (varios.length > 1) { box.innerHTML = `<div class="cab-i"><span class="tag">${varios.length} pasos elegidos</span>${cerrar}</div>
      <p class="note">Arrastrá uno para moverlos juntos. Con las flechas del teclado se mueven de a poco.</p>
      ${NUE() ? `<button class="btn pri" data-ed="agrupar" title="Juntarlos en un grupo con nombre (${/Mac|iPhone|iPad/.test(navigator.platform) ? '⌘' : 'Ctrl'} + G)">${icon('marco')}Agrupar</button>` : ''}<button class="btn" data-ed="duplicar">${icon('copiar')}Duplicar</button><button class="btn peligro" data-ed="quitar" style="align-self:start">${icon('x')}Quitar los ${varios.length}</button>`; return; }
  if (!n) { const mac = /Mac|iPhone|iPad/.test(navigator.platform), k = mac ? '⌘' : 'Ctrl';
    box.innerHTML = `<div class="vacia">${icon('dibujo')}<p style="margin:0"><b style="color:var(--fg)">Tocá un paso para ver qué hace y cambiarlo.</b></p>
      <p class="note">Lo que cambies queda en un borrador que se guarda solo. Lo que está funcionando no cambia hasta que toques <b>Publicar</b>.</p>
      <dl class="atajos"><dt><kbd>Tab</kbd></dt><dd>Sumar un paso</dd><dt><kbd>${k}</kbd> <kbd>Z</kbd></dt><dd>Deshacer</dd><dt><kbd>${k}</kbd> <kbd>C</kbd> <kbd>V</kbd></dt><dd>Copiar y pegar pasos</dd><dt><kbd>${k}</kbd> <kbd>D</kbd></dt><dd>Duplicar</dd>
        <dt><kbd>Mayús</kbd> + clic</dt><dd>Elegir varios</dd><dt><kbd>Supr</kbd></dt><dd>Quitar lo elegido</dd>${NUE() ? `<dt><kbd>P</kbd></dt><dd>Fijar los datos del paso</dd><dt><kbd>${k}</kbd> <kbd>G</kbd></dt><dd>Agrupar lo elegido</dd><dt><kbd>Mayús</kbd> <kbd>S</kbd></dt><dd>Poner una nota</dd>` : ''}<dt>Dos dedos · <kbd>Espacio</kbd> + arrastrar</dt><dd>Mover el dibujo</dd><dt>Pellizcar · <kbd>${k}</kbd> + rueda</dt><dd>Acercar y alejar</dd><dt><kbd>1</kbd> <kbd>0</kbd></dt><dd>Ver todo · tamaño real</dd><dt><kbd>${k}</kbd> <kbd>K</kbd></dt><dd>Buscar en todo Girvo</dd></dl></div>`; return; }
  const b = bloque(n.bloque), a = ajustesDe(n), c = corridaSel(), p = c?.pasos.filter(x => x.nodo === n.id).at(-1), esDisparo = b.categoria === 'cuando';
  const tabs = [['ajustes', 'Ajustes'], !esDisparo && ['falla', 'Si falla'], ['datos', 'Última vez']].filter(Boolean);
  if (!tabs.some(t => t[0] === S.itab)) S.itab = 'ajustes';
  const dir = `https://unitytech.uy/h/${esc(S.f.token || '')}`;
  const cuerpo = S.itab === 'ajustes' ? `${b.desde && !motorDesde(b.desde) ? `<div class="aviso">${icon('alerta')}<span>Este paso empieza a andar cuando se instale el motor ${b.desde} en el servidor.</span></div>` : ''}${n.bloque.startsWith('tabla.') ? Emp.columnas() : ''}${b.campos.filter(f => !f.si || Object.entries(f.si).every(([k, v]) => v.includes(a[k]))).map(f => campo(f, a[f.k], n)).join('') || '<p class="note">Este paso no tiene ajustes.</p>'}
      ${S.f.token && ['disparo.aviso', 'disparo.pedido', 'whatsapp.entra'].includes(n.bloque) ? `<div class="caja"><h4>Dirección de este flujo</h4><code class="url">${dir}</code><p class="note">${n.bloque === 'whatsapp.entra' ? 'Es la dirección que se pone como «webhook» del número en WhatsApp (Evolution).' : 'La app manda un POST con JSON a esta dirección.'} Tratala como una contraseña: quien la tenga puede arrancar el flujo.</p><button class="btn chico" data-act="copiar" data-txt="${dir}" style="justify-self:start">${icon('copiar')}Copiar</button></div>` : n.bloque === 'disparo.mcp' ? Con.cajaMCP(dir) : n.bloque === 'disparo.formulario' ? Emp.cajaFormulario(dir) : ''}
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
      ${NUE() && !esDisparo ? (n.fijado ? `<div class="caja fijada"><h4>${icon('fijar')}Datos fijados</h4><p class="note">Al probar, este paso <b>no corre</b>: les pasa estos datos a los siguientes${n.fijado.salida !== 'sigue' ? ` y sale por «${esc(etiqueta(n, n.fijado.salida))}»` : ''}. Así probás lo de abajo sin gastar IA ni esperar. Los mensajes de verdad corren normal.</p>
          <code class="url" style="max-height:110px;overflow:auto">${esc(corto(JSON.stringify(n.fijado.d), 400))}</code>${motorFija() ? '' : '<p class="note">Se empieza a usar cuando el motor del servidor esté actualizado (versión 0.5).</p>'}
          <div style="display:flex;gap:8px;flex-wrap:wrap"><button class="btn chico" data-ed="fijar-editar">${icon('editar')}Cambiar los datos</button><button class="btn chico" data-ed="fijar">${icon('x')}Soltar (P)</button></div></div>`
        : p && p.estado !== 'error' && p.estado !== 'espera' ? `<div class="caja"><h4>Fijar estos datos</h4><p class="note">Congela lo que dio este paso: al probar no vuelve a correr y lo de abajo recibe siempre lo mismo. Ideal para la IA o lo que cuesta plata.</p><button class="btn chico" data-ed="fijar" style="justify-self:start">${icon('fijar')}Fijar (P)</button></div>` : '') : ''}
      ${esDisparo ? '' : `<div class="caja"><h4>Probar desde este paso</h4><p class="note">Corre el flujo desde acá con los datos que tenía la última ejecución (o los que escribas), sin mandar nada. Sirve para ajustar un paso sin repetir todo lo anterior.</p><button class="btn chico" data-ed="probar-desde" style="justify-self:start">${icon('probar')}Probar desde acá</button></div>`}`;
  box.innerHTML = `<div class="cab-i">${teja(n.bloque, true)}<span class="note" style="flex:1;min-width:0">${esc(b.titulo)}</span>${cerrar}</div>
    <input class="nombre" data-nombre value="${esc(n.nombre)}" aria-label="Nombre del paso" maxlength="60">
    <p class="ayuda">${esc(b.ayuda)}</p>
    <span class="seg" role="tablist">${tabs.map(([k, t]) => `<button data-itab="${k}" role="tab" aria-pressed="${S.itab === k}">${t}</button>`).join('')}</span>${cuerpo}`;
}

function campo(f, v, n) {
  const k = esc(f.k), llaves = ['texto', 'largo', 'codigo'].includes(f.t) && bloque(n.bloque).categoria !== 'cuando' ? `<button type="button" class="llaves" data-llaves="${k}" aria-expanded="${S.llaves === f.k}" title="Insertar un dato de los pasos anteriores">{ } datos</button>` : '';
  const l = `<span>${esc(f.l)}${llaves}</span>`, pop = S.llaves === f.k ? `<div class="datos-pop" id="datos-pop">${datosHTML(n, f)}</div>` : '';
  if (f.t === 'agente') { const ags = (S.d?.agentes || []).filter(a => a.org === S.f?.org);
    return `<label class="campo">${l}<select class="inp" data-k="${k}"><option value="">Elegí un agente…</option>${ags.map(a => `<option value="${a.id}" ${a.id === v ? 'selected' : ''}>${esc(a.nombre)}${a.prendido ? '' : ' (apagado)'}</option>`).join('')}</select>
      ${v ? `<a href="#agente=${esc(v)}" class="enlace">Abrir el agente</a>` : ags.length ? '' : `<span class="note">${esc(S.f?.empresa)} no tiene agentes todavía. <a href="#agente=nuevo">Crear uno</a></span>`}</label>`; }
  if (f.t === 'flujo') { const fs = (S.d?.flujos || []).filter(x => x.org === S.f?.org && x.id !== S.f.id && !x.archivado && (x.bloques || []).includes('disparo.flujo'));
    return `<label class="campo">${l}<select class="inp" data-k="${k}"><option value="">Elegí un flujo…</option>${fs.map(x => `<option value="${x.id}" ${x.id === v ? 'selected' : ''}>${esc(x.nombre)}${x.prendido ? '' : ' (apagado)'}</option>`).join('')}</select>
      ${v ? `<a href="#flujo=${esc(v)}" class="enlace">Abrir ese flujo</a>` : fs.length ? '' : `<span class="note">No hay flujos de ${esc(S.f?.empresa)} que empiecen con «Cuando lo llama otro flujo». Creá uno con ese disparador.</span>`}</label>`; }
  if (f.t === 'cuenta') return Con.campoCuenta(f, v, n, l);
  if (f.t === 'mcp') return Con.campoMCP(f, v, l);
  if (f.t === 'tabla') return Emp.campoTabla(f, v, l);
  if (f.t === 'preguntas') return Emp.campoPreguntas(f, v, l);
  if (f.t === 'texto') return `<div class="campo"><label style="display:contents">${l}<input class="inp" data-k="${k}" value="${esc(v)}" ${f.ph ? `placeholder="${esc(f.ph)}"` : ''} ${n.bloque.startsWith('tabla.') && f.k === 'columna' ? 'list="cols"' : ''}></label>${pop}</div>`;
  if (f.t === 'numero') return `<label class="campo">${l}<span class="unidad"><input class="inp" type="number" min="0" step="any" inputmode="decimal" data-k="${k}" value="${esc(v)}"><span>${esc(f.u || '')}</span></span></label>`;
  if (f.t === 'codigo') return `<div class="campo"><label style="display:contents">${l}<textarea class="inp codigo" data-k="${k}" rows="${Math.max(8, Math.min(22, String(v || '').split('\n').length + 1))}" wrap="off" spellcheck="false" autocapitalize="off" autocomplete="off" autocorrect="off">${esc(v)}</textarea></label>${pop}
    <small class="note">Tab pone sangría y Mayús+Tab sale del cuadro.${motorDesde('0.6.0') ? '' : ' El motor del servidor todavía no conoce este paso: empieza a andar cuando se instale la versión 0.6.'}</small></div>`;
  if (f.t === 'largo') return `<div class="campo"><label style="display:contents">${l}<textarea class="inp" data-k="${k}" rows="${String(v || '').length > 400 ? 12 : 4}">${esc(v)}</textarea></label>${pop}</div>`;
  if (f.t === 'elegir') return `<label class="campo">${l}<select class="inp" data-k="${k}">${f.o.map(([a, b]) => `<option value="${esc(a)}" ${a === v ? 'selected' : ''}>${esc(b)}</option>`).join('')}</select></label>`;
  if (f.t === 'si_no') return `<label class="switch"><input type="checkbox" role="switch" data-k="${k}" ${v ? 'checked' : ''}>${esc(f.l)}</label>`;
  if (f.t === 'lista') return `<div class="campo">${l}<div class="chips">${(Array.isArray(v) ? v : []).map((x, i) => `<span class="chip">${esc(x)}<button type="button" data-ed="lista-x" data-k="${k}" data-i="${i}" aria-label="Quitar ${esc(x)}">${icon('x')}</button></span>`).join('')}
      <input data-lista="${k}" placeholder="Agregar y Enter" aria-label="Agregar a ${esc(f.l)}"></div></div>`;
  if (f.t === 'pares') return `<div class="campo">${l}<div class="pares" data-pares="${k}">${Object.entries(v || {}).map(e => parFila(f, e)).join('')}
      <button type="button" class="btn chico" data-ed="par-mas" data-k="${k}" style="justify-self:start">${icon('mas')}Agregar</button></div></div>`;
  return '';
}
const parFila = (f, [a, b]) => `<div class="par"><input class="inp" data-par="${esc(f.k)}" value="${esc(a)}" placeholder="${esc(f.a || 'nombre')}" ${f.a === 'columna' ? 'list="cols"' : ''} ${f.num ? 'inputmode="tel"' : ''} aria-label="${esc(f.a || 'nombre')}"><input class="inp" data-par="${esc(f.k)}" value="${esc(b)}" placeholder="${esc(f.b || 'valor')}" aria-label="${esc(f.b || 'valor')}"><button type="button" data-ed="par-x" data-k="${esc(f.k)}" aria-label="Quitar">${icon('x')}</button></div>`;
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
    const L = (bloque(m.bloque).da || []).flatMap(d => d === '{valores}' || d === '{parametros}' ? Object.keys(a[d.slice(1, -1)] || {}) : d === '{preguntas}' ? (a.campos || []).filter(c => c.l).map(c => 'form.' + Emp.claveDe(c.l)) : [d.replace(/\{(\w+)\}/g, (_, c) => a[c] || c)]).filter(Boolean);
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
  const txt = RUTA.has(n.bloque + '.' + k) ? ruta : el.classList.contains('codigo') ? 'datos.' + ruta : `{{${ruta}}}`, c = el.dataset.foco && el.selectionStart != null ? { i: el.selectionStart, j: el.selectionEnd } : S.cursor?.k === k ? S.cursor : null, i = Math.min(c ? c.i : el.value.length, el.value.length), j = Math.min(c ? c.j : i, el.value.length);
  el.value = RUTA.has(n.bloque + '.' + k) && n.bloque !== 'calcular' ? txt : el.value.slice(0, i) + txt + el.value.slice(j);
  poner(k, el.value, 'texto'); el.focus(); S.cursor = { k, i: i + txt.length, j: i + txt.length }; try { el.setSelectionRange(i + txt.length, i + txt.length); } catch { /* select */ }
}

// ── Cambiar el dibujo: historia para deshacer y borrador que se guarda solo ──
const soloMira = () => Emp.nivel(S.f?.org) < 2;
function cambios(tipo) {
  if (soloMira()) { S.def = JSON.parse(S.hist[S.hi]); pintarLienzo(); pintarInsp(); return toast('Este flujo lo podés mirar, no cambiar'); }
  limpiarGrupos();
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
    else { x = Math.max(0, Math.round(((li?.clientWidth || 600) / 2 - (S.vx || 0)) / S.zoom / 20) * 20 - P - 100); y = Math.max(0, Math.round(((li?.clientHeight || 400) / 2 - (S.vy || 0)) / S.zoom / 20) * 20 - P - 40); while (ocupado(x, y)) y += 120; }
    S.def.nodos.push({ id, bloque: k, nombre: b.titulo, x: Math.max(0, x), y: Math.max(0, y), ajustes: {} });
  }
  S.enMedio = null; S.desde = null; S.sel = id; S.multi = new Set(); S.selEnlace = S.selNota = null; S.itab = 'ajustes'; cambios(); pintarInsp();
  verNodo(id);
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
  cambios(); encuadrar(true); toast('Dibujo ordenado. Si no te gusta, deshacer lo vuelve como estaba.');
}
function notaNueva() {
  const li = $('#lienzo'), id = 'nota-' + Math.random().toString(36).slice(2, 6);
  if ((S.def.notas || []).length >= 40) return toast('Hasta 40 notas por dibujo');
  S.def.notas = [...(S.def.notas || []), { id, x: Math.max(0, Math.round((60 - S.vx) / S.zoom / 20) * 20), y: Math.max(0, Math.round((li.clientHeight - 260 - S.vy) / S.zoom / 20) * 20), w: 240, h: 120, texto: '', color: COLORES[0] }];
  S.selNota = id; S.sel = null; S.multi = new Set(); S.selEnlace = null; cambios(); pintarInsp(); setTimeout(() => $('[data-nota-texto]')?.focus(), 50);
}

// ── Publicar, versiones, bajar y cargar ──
// Qué cambió entre dos dibujos (A antes, B después): pasos agregados, sacados y cambiados (cada ajuste con su antes y su después) y cables.
function diferencia(A, B) {
  const ida = new Map(A.nodos.map(n => [n.id, n])), idb = new Map(B.nodos.map(n => [n.id, n])), cambios = new Map();
  for (const n of B.nodos) { const a = ida.get(n.id); if (!a) continue;
    const va = ajustesDe(a), vb = ajustesDe(n), L = a.nombre !== n.nombre ? [{ k: 'nombre', l: 'Nombre', a: a.nombre, b: n.nombre }] : [];
    for (const f of [...bloque(n.bloque).campos, { k: 'si_falla', l: 'Qué hace si falla' }, { k: 'reintentos', l: 'Reintentos' }]) if (!igual(va[f.k], vb[f.k])) L.push({ k: f.k, l: f.l, u: f.u, a: va[f.k], b: vb[f.k] });
    if (!igual(a.fijado || null, n.fijado || null)) L.push({ k: 'fijado', l: 'Datos fijados', a: a.fijado ? 'Fijados' : 'Sin fijar', b: n.fijado ? 'Fijados' : 'Sin fijar' });
    if (L.length) cambios.set(n.id, L); }
  const ck = e => `${e.de}|${e.salida || 'sigue'}|${e.a}`, ka = new Set(A.enlaces.map(ck)), kb = new Set(B.enlaces.map(ck));
  return { mas: B.nodos.filter(n => !ida.has(n.id)), menos: A.nodos.filter(n => !idb.has(n.id)), cambios, cablesMas: B.enlaces.filter(e => !ka.has(ck(e))), cablesMenos: A.enlaces.filter(e => !kb.has(ck(e))),
    movidos: B.nodos.filter(n => { const a = ida.get(n.id); return a && (a.x !== n.x || a.y !== n.y); }).length, notas: !igual(A.notas || [], B.notas || []), grupos: !igual(A.grupos || [], B.grupos || []) };
}
function resumenCambios() {
  const D = diferencia(S.pub, S.def), nuevos = new Set(D.mas), L = [], fij = [];
  const c = x => { const t = x == null ? '' : typeof x === 'object' ? String(Array.isArray(x) ? x.length : Object.keys(x || {}).length) : typeof x === 'boolean' ? (x ? 'sí' : 'no') : String(x); return t.length > 30 ? null : t; };
  for (const n of S.def.nodos) {
    if (nuevos.has(n)) { L.push(`Agregó «${n.nombre}»`); continue; }
    for (const f of D.cambios.get(n.id) || []) {
      if (f.k === 'nombre') { L.push(`Cambió el nombre de «${f.a}» a «${f.b}»`); continue; }
      if (f.k === 'fijado') { fij.push(n.fijado ? `Fijó datos en «${n.nombre}»` : `Soltó los datos fijados de «${n.nombre}»`); continue; }
      const ca = c(f.a), cb = c(f.b), u = f.u ? ' ' + f.u : typeof f.a === 'object' && f.a ? ' en la lista' : '';
      L.push(`«${n.nombre}»: ${f.l.toLowerCase()}${ca != null && cb != null && ca !== '' ? ` (${ca} → ${cb}${u})` : ' cambió'}`);
    }
  }
  for (const a of D.menos) L.push(`Quitó «${a.nombre}»`);
  if (!igual(S.def.enlaces, S.pub.enlaces)) L.push('Cambiaron los cables');
  if (D.notas) L.push('Cambiaron las notas');
  if (D.grupos) L.push('Cambiaron los grupos');
  L.push(...fij);
  if (D.movidos) L.push(`Movió ${D.movidos} paso${D.movidos > 1 ? 's' : ''} en el dibujo`);
  return L;
}

// ── Comparar dos versiones sobre el dibujo (Probar lo nuevo, 20/12) ──
// «ahora» es lo que hay en el editor (con el borrador); la publicada ya está cargada; las viejas se piden a la base (auto_version).
async function dibujoDe(v) {
  if (v === 'ahora') return S.def; if (v === S.f.version) return S.pub;
  const k = S.f.id + ':' + v; S.vdef ||= new Map(); if (S.vdef.has(k)) return S.vdef.get(k);
  const { data, error } = await sb.rpc('auto_version', { flujo: S.f.id, numero: v }); if (error || !data?.nodos) return null;
  S.vdef.set(k, data); return data;
}
const nombreV = v => (v === 'ahora' ? (hayCambios() ? 'Lo que hay ahora (borrador)' : `Lo que hay ahora (v${S.f.version})`) : `v${v}${v === S.f.version ? ' · publicada' : ''}`);
async function pintarComparar() {
  const box = $('#fcuerpo'), C = S.cmp; if (!box || !C) return;
  const ops = sel => [['ahora', nombreV('ahora')], ...S.f.versiones.map(v => [v.numero, nombreV(v.numero) + (v.nota ? ' · ' + corto(v.nota, 26) : '')])].map(([k, t]) => `<option value="${k}" ${String(k) === String(sel) ? 'selected' : ''}>${esc(t)}</option>`).join('');
  const cab = `<header class="cmp-cab"><button class="btn chico" data-ed="cmp-x">${icon('atras')}Versiones</button>
    <label><span>Antes</span><select class="inp" data-cmp="a">${ops(C.a)}</select></label><label><span>Después</span><select class="inp" data-cmp="b">${ops(C.b)}</select></label></header>`;
  box.innerHTML = `<div class="cmp">${cab}<div class="empty">Cargando las dos versiones…</div></div>`;
  const [A, B] = await Promise.all([dibujoDe(C.a), dibujoDe(C.b)]); if (S.cmp !== C || S.tab !== 'versiones') return;
  if (!A || !B) return void (box.innerHTML = `<div class="cmp">${cab}<div class="empty">No se pudo traer ${esc(nombreV(A ? C.b : C.a))}. Las versiones viejas se leen del servidor con el motor 0.6, que todavía no está instalado; mientras tanto se puede comparar la publicada con lo que hay ahora.</div></div>`);
  const D = diferencia(A, B), mas = new Set(D.mas.map(n => n.id)), N = [...B.nodos.map(n => [n, mas.has(n.id) ? 'mas' : D.cambios.has(n.id) ? 'cambio' : 'igual']), ...D.menos.map(n => [n, 'menos'])];
  const sal = n => { const b = bloque(n.bloque).salidas; return n.ajustes?.si_falla === 'error' ? [...b, 'error'] : b; }, H = n => Math.max(72, 26 + 24 * sal(n).length);
  const x0 = Math.min(0, ...N.map(([n]) => n.x)), y0 = Math.min(0, ...N.map(([n]) => n.y)), w = Math.max(...N.map(([n]) => n.x), 0) - x0 + W + P * 2, h = Math.max(...N.map(([n]) => n.y + H(n)), 0) - y0 + P * 2;
  const pos = new Map(N.map(([n]) => [n.id, n])), ck = e => `${e.de}|${e.salida || 'sigue'}|${e.a}`, cm = new Set(D.cablesMas.map(ck));
  const cable = (e, cl) => { const n = pos.get(e.de), m = pos.get(e.a); if (!n || !m) return ''; const ss = sal(n), i = Math.max(0, ss.indexOf(e.salida || 'sigue'));
    return `<path class="c ${cl}" d="${curva([n.x - x0 + P + W + 10, n.y - y0 + P + H(n) * (i + 1) / (ss.length + 1)], [m.x - x0 + P - 6, m.y - y0 + P + H(m) / 2], H(n))}"/>`; };
  const EST = { mas: 'Agregado', menos: 'Sacado', cambio: 'Cambió', igual: '' }, cuenta = (n, uno, varios) => `${n} ${n === 1 ? uno : varios}`;
  const txt = x => (x == null || x === '' ? 'Vacío' : typeof x === 'boolean' ? (x ? 'Sí' : 'No') : typeof x === 'object' ? JSON.stringify(x, null, 1) : String(x));
  // De cada ajuste se marca lo que cambió, palabra por palabra, y los tramos largos que quedaron iguales se acortan.
  const lados = (a, b) => { const tk = t => t.match(/^\s+|\S+\s*/g) || [], A = tk(a), B = tk(b); let p = 0, q = 0;
    while (p < A.length && p < B.length && A[p] === B[p]) p++;
    while (q < A.length - p && q < B.length - p && A[A.length - 1 - q] === B[B.length - 1 - q]) q++;
    const X = A.slice(p, A.length - q), Y = B.slice(p, B.length - q), n = X.length, m = Y.length, ka = [], kb = [];
    if (n * m <= 4e5) { const L = Array.from({ length: n + 1 }, () => new Uint16Array(m + 1));          // la parte común más larga entre los dos textos
      for (let i = n - 1; i >= 0; i--) for (let k = m - 1; k >= 0; k--) L[i][k] = X[i] === Y[k] ? L[i + 1][k + 1] + 1 : Math.max(L[i + 1][k], L[i][k + 1]);
      for (let i = 0, k = 0; i < n && k < m;) if (X[i] === Y[k]) ka[i++] = kb[k++] = true; else if (L[i + 1][k] >= L[i][k + 1]) i++; else k++; }
    const pinta = (T, K) => { const R = []; T.forEach((t, i) => { const ig = i < p || i >= T.length - q || !!K[i - p], u = R.at(-1); if (u && u.ig === ig) u.t += t; else R.push({ t, ig }); });
      return R.map((r, i) => r.ig ? esc(r.t.length > 170 ? (i ? r.t.slice(0, 70) : '') + ' … ' + (i < R.length - 1 ? r.t.slice(-70) : '') : r.t) : `<mark>${esc(r.t.length > 700 ? r.t.slice(0, 700) + '…' : r.t)}</mark>`).join(''); };
    return [pinta(A, ka), pinta(B, kb)]; };
  const ley = [[D.mas.length, 'mas', cuenta(D.mas.length, 'paso agregado', 'pasos agregados')], [D.menos.length, 'menos', cuenta(D.menos.length, 'paso sacado', 'pasos sacados')], [D.cambios.size, 'cambio', cuenta(D.cambios.size, 'paso cambió', 'pasos cambiaron')],
    [D.cablesMas.length, 'mas', cuenta(D.cablesMas.length, 'cable nuevo', 'cables nuevos')], [D.cablesMenos.length, 'menos', cuenta(D.cablesMenos.length, 'cable sacado', 'cables sacados')]].filter(x => x[0]);
  const otros = [D.movidos && cuenta(D.movidos, 'paso se movió de lugar', 'pasos se movieron de lugar'), D.notas && 'cambiaron las notas', D.grupos && 'cambiaron los grupos'].filter(Boolean);
  const nada = !ley.length && !otros.length;
  box.innerHTML = `<div class="cmp">${cab}
    <p class="cmp-ley">${nada ? 'Las dos versiones son iguales.' : ley.map(([, k, t]) => `<span class="cmp-chip ${k}">${t}</span>`).join('') + (otros.length ? `<span class="note">${ley.length ? 'Además, ' : ''}${otros.join(' y ')}.</span>` : '')}</p>
    <div class="cmp-d" id="cmp-d"><div class="escena" style="width:${w}px;height:${h}px"><svg class="cables" aria-hidden="true">${B.enlaces.map(e => cable(e, cm.has(ck(e)) ? 'mas' : '')).join('')}${D.cablesMenos.map(e => cable(e, 'menos')).join('')}</svg>
      ${N.map(([n, e]) => `<${e === 'cambio' ? 'button type="button"' : 'div'} class="nodo cmp-${e}" ${e === 'cambio' ? `data-ed="cmp-ir" data-n="${esc(n.id)}"` : ''} style="left:${n.x - x0 + P}px;top:${n.y - y0 + P}px;height:${H(n)}px;--g:${colorDe(n.bloque)}">
        <span class="lomo">${glifo(bloque(n.bloque).icono)}</span><span class="tx"><b>${esc(n.nombre)}</b><small>${EST[e] || esc(bloque(n.bloque).titulo === n.nombre ? S.cat.grupos[bloque(n.bloque).grupo]?.t || '' : bloque(n.bloque).titulo)}</small></span></${e === 'cambio' ? 'button' : 'div'}>`).join('')}</div></div>
    ${D.cambios.size ? `<div class="cmp-l">${B.nodos.filter(n => D.cambios.has(n.id)).map(n => `<section id="cmp-${esc(n.id)}"><h4>${teja(n.bloque, true)}${esc(n.nombre)}</h4>
      ${D.cambios.get(n.id).map(f => { const [x, y] = lados(txt(f.a), txt(f.b)); return `<div class="cmp-f"><span>${esc(f.l)}</span><pre class="a" aria-label="Antes">${x}</pre><pre class="b" aria-label="Después">${y}</pre></div>`; }).join('')}</section>`).join('')}</div>` : ''}</div>`;
  const d = $('#cmp-d'), z = Math.max(.5, Math.min(1, (d.clientWidth - 2) / w)), e = d.firstElementChild;
  e.style.transform = `scale(${z})`; e.style.marginRight = (w * z - w) + 'px'; e.style.marginBottom = (h * z - h) + 'px';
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
  const fj = def.nodos.filter(n => n.fijado);
  if (fj.length) L.push(`${fj.length === 1 ? `«${fj[0].nombre}» tiene` : `${fj.length} pasos tienen`} datos fijados: solo se usan al probar. Los mensajes de verdad corren el paso como siempre.`);
  return L;
}
function publicar() {
  if (S.f.prendido && S.f.modo === 'real' && Emp.nivel(S.f.org) < 3) return toast('Este flujo está funcionando: publicar lo hace quien administra. Tu borrador quedó guardado.');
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
  const trig = S.def.nodos.find(n => bloque(n.bloque).categoria === 'cuando'), k = trig?.bloque, wa = k === 'whatsapp.entra', json = ['disparo.aviso', 'disparo.pedido', 'disparo.flujo', 'disparo.evento', 'disparo.mcp'].includes(k), nada = ['disparo.hora', 'disparo.cada'].includes(k);
  const ej = wa ? 'Hola, se cayó la cámara del galpón 3, no graba desde las 9' : k === 'correo.entra' ? 'Buen día, necesito un presupuesto para cablear una oficina de 12 puestos.' : k === 'disparo.mcp' ? JSON.stringify(Object.fromEntries(Object.keys(trig.ajustes?.parametros || {}).map(x => [x, ''])), null, 2) : k === 'disparo.evento' ? '{\n  "tipo": "ondi.equipo.caido",\n  "app": "ondi",\n  "datos": { "equipo": "Cámara portón", "ip": "192.168.1.20" },\n  "resultado": { "accion": "ticket", "numero": "T-0001" }\n}' : json ? '{\n  "texto": "Hola",\n  "nombre": "Ana"\n}' : k === 'disparo.falla' ? 'api.ejemplo.com respondió 500' : '';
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
// Si la dirección del flujo se le escapó a alguien: se cambia y la de antes deja de andar.
const direccionNueva = () => confirmar('Cambiar la dirección', `La dirección de <b>${esc(S.f.nombre)}</b> cambia y la de ahora <b>deja de andar en el momento</b>. Después hay que ponerla de nuevo donde la usabas (la app, el número de WhatsApp, tu web).`, 'Cambiar', async () => {
  const { error } = await sb.rpc('auto_flujo_direccion', { flujo: S.f.id }); if (error) { toast('No se pudo cambiar'); return false; } await cargarFlujo(true); pintarInsp(); toast('Listo: ya tiene una dirección nueva'); });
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
let arr = null, union = null, pan = null, caja = null, asa = null, arrastre = 0, espacio = false, pellizco = null, envion = 0;
const dedos = new Map();                                     // los dedos apoyados en el dibujo (pantalla táctil)
const panDesde = ev => ({ x: ev.clientX, y: ev.clientY, vx: S.vx, vy: S.vy, movio: false, id: ev.pointerId, t: ev.pointerType === 'touch', h: [] });
const enEscena = ev => { const e = $('#escena').getBoundingClientRect(); return [(ev.clientX - e.left) / S.zoom, (ev.clientY - e.top) / S.zoom]; };
document.addEventListener('pointerdown', ev => {
  if (!S.f || S.tab !== 'dibujo' || !ev.target.closest?.('#lienzo')) return;
  envion = 0;
  if (ev.pointerType === 'touch') { if (ev.isPrimary) dedos.clear(); dedos.set(ev.pointerId, [ev.clientX, ev.clientY]);
    if (dedos.size === 2) { const [a, b] = [...dedos.values()]; arr = union = pan = caja = null; $('#union')?.remove();        // dos dedos: pellizcar y correr
      pellizco = { d: Math.hypot(a[0] - b[0], a[1] - b[1]) || 1, z: S.zoom, mx: (a[0] + b[0]) / 2, my: (a[1] + b[1]) / 2 }; return ev.preventDefault(); } }
  if (ev.button === 1 || (espacio && ev.button === 0)) { pan = panDesde(ev); return ev.preventDefault(); }                       // botón del medio o Espacio: mover el dibujo desde donde sea
  const pu = ev.target.closest('.puerto');
  if (pu && ev.button === 0) { const [de, salida] = pu.dataset.puerto.split('|'), r = pu.getBoundingClientRect();
    union = { de, salida, x0: r.left + r.width / 2, y0: r.top + r.height / 2, cx: ev.clientX, cy: ev.clientY, id: ev.pointerId, movio: false, libre: pu.classList.contains('libre') }; ev.preventDefault(); ev.stopPropagation(); return; }
  const as = ev.target.closest('.asa');
  if (as && ev.button === 0) { const n = S.def.notas.find(x => x.id === as.dataset.asa); asa = { n, x0: ev.clientX, y0: ev.clientY, w: n.w, h: n.h, id: ev.pointerId }; as.setPointerCapture?.(ev.pointerId); ev.preventDefault(); return; }
  const ga = ev.target.closest('[data-grupo-asa],[data-grupo-card]');
  if (ga && !ev.target.closest('button') && ev.button === 0 && !(ev.pointerType === 'touch' && !S.mover)) { const g = grupos().find(x => x.id === (ga.dataset.grupoAsa || ga.dataset.grupoCard));
    const ms = S.def.nodos.filter(n => g.nodos.includes(n.id)); arr = { el: ga, grupo: ms, pos: ms.map(m => [m.x, m.y]), x0: ev.clientX, y0: ev.clientY, movio: false, id: ev.pointerId, marco: true }; return; }
  const el = ev.target.closest('.nodo,.nota');
  if (el?.dataset.grupoCard) return;
  if (el && ev.pointerType === 'touch' && !S.mover) return void (pan = panDesde(ev));
  if (el) { if (ev.button > 0) return;
    const nota = el.dataset.nota && S.def.notas.find(x => x.id === el.dataset.nota), n = el.dataset.nodo && S.def.nodos.find(x => x.id === el.dataset.nodo);
    const grupo = n && S.multi.has(n.id) ? S.def.nodos.filter(x => S.multi.has(x.id)) : [n || nota];
    arr = { el, grupo, pos: grupo.map(g => [g.x, g.y]), x0: ev.clientX, y0: ev.clientY, movio: false, id: ev.pointerId }; return; }
  if (ev.target.closest('.toque') || ev.button !== 0) return;
  if (ev.shiftKey) { const [x, y] = enEscena(ev); caja = { x, y, id: ev.pointerId }; ev.preventDefault(); }
  else pan = panDesde(ev);
});
document.addEventListener('pointermove', ev => {
  if (dedos.has(ev.pointerId)) dedos.set(ev.pointerId, [ev.clientX, ev.clientY]);
  if (pellizco && dedos.size === 2) { const [a, b] = [...dedos.values()], mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2;
    S.vx += mx - pellizco.mx; S.vy += my - pellizco.my; pellizco.mx = mx; pellizco.my = my; return zoomEn(pellizco.z * Math.hypot(a[0] - b[0], a[1] - b[1]) / pellizco.d, mx, my); }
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
  if (pan && ev.pointerId === pan.id) { const dx = ev.clientX - pan.x, dy = ev.clientY - pan.y; if (!pan.movio && Math.hypot(dx, dy) < 5) return; pan.movio = true; $('#lienzo').classList.add('pan');
    pan.h.push([performance.now(), ev.clientX, ev.clientY]); if (pan.h.length > 5) pan.h.shift(); return vista(pan.vx + dx, pan.vy + dy); }
  if (!arr || ev.pointerId !== arr.id) return;
  const dx = (ev.clientX - arr.x0) / S.zoom, dy = (ev.clientY - arr.y0) / S.zoom;
  if (!arr.movio && Math.hypot(dx, dy) < 6) return;
  if (!arr.movio) { arr.movio = true; arr.el.classList.add('arrastra'); arr.el.setPointerCapture?.(ev.pointerId); }
  ev.preventDefault();
  arr.grupo.forEach((g, i) => { g.x = Math.max(0, Math.round((arr.pos[i][0] + dx) / 20) * 20); g.y = Math.max(0, Math.round((arr.pos[i][1] + dy) / 20) * 20);
    const el = g.bloque ? $(`[data-nodo="${g.id}"]`) : $(`[data-nota="${g.id}"]`); if (el) { el.style.left = g.x + P + 'px'; el.style.top = g.y + P + 'px'; } });
  if (grupos().length) { grupos().forEach(g => { const m = marco(g), el = $(`[data-grupo="${CSS.escape(g.id)}"]`); if (m && el) Object.assign(el.style, { left: m.x + P + 'px', top: m.y + P + 'px', width: (g.plegado ? W : m.w) + 'px', height: (g.plegado ? GH : m.h) + 'px' }); }); }
  pintarCables();
});
const sueltaDedo = ev => { if (!dedos.delete(ev.pointerId) || !pellizco) return false; pellizco = null; arrastre = Date.now();
  const [r] = [...dedos.entries()]; pan = r ? { x: r[1][0], y: r[1][1], vx: S.vx, vy: S.vy, movio: true, id: r[0], t: true, h: [] } : null; return true; };   // el dedo que queda sigue moviendo, sin salto
document.addEventListener('pointercancel', ev => { sueltaDedo(ev); if (pan?.id === ev.pointerId) pan = null; if (arr?.id === ev.pointerId) arr = null; });
document.addEventListener('pointerup', ev => {
  if (sueltaDedo(ev)) return;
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
  if (pan && ev.pointerId === pan.id) { const p = pan; pan = null; $('#lienzo')?.classList.remove('pan'); if (p.movio) arrastre = Date.now();
    // Con el dedo, el dibujo sigue un poco con el envión, como cualquier pantalla que se desliza.
    const a = p.h[0], b = p.h.at(-1), dt = a && b ? b[0] - a[0] : 0;
    if (p.t && dt > 0 && performance.now() - b[0] < 80 && !matchMedia('(prefers-reduced-motion:reduce)').matches) { let vx = (b[1] - a[1]) / dt, vy = (b[2] - a[2]) / dt, t0 = performance.now(); const yo = envion = t0;
      const paso = t => { if (envion !== yo || !$('#lienzo')) return; const d = Math.min(40, t - t0); t0 = t; vista(S.vx + vx * d, S.vy + vy * d); vx *= 0.94 ** (d / 16); vy *= 0.94 ** (d / 16); if (Math.hypot(vx, vy) > 0.03) requestAnimationFrame(paso); };
      if (Math.hypot(vx, vy) > 0.25) requestAnimationFrame(paso); }
    return; }
  if (!arr || ev.pointerId !== arr.id) return;
  const a = arr; arr = null;
  if (a.movio) { a.el.classList.remove('arrastra'); arrastre = Date.now(); cambios('mover'); pintarLienzo(); }
});

document.addEventListener('click', async ev => {
  if (!S.f) return;
  const t = ev.target.closest('[data-ed],[data-tab],[data-itab],[data-llaves],[data-ficha]');
  if (t?.dataset.tab) { S.tab = t.dataset.tab; return pintarCuerpo(); }
  if (t?.dataset.itab) { S.itab = t.dataset.itab; S.llaves = null; return pintarInsp(); }
  if (t?.dataset.llaves) { const el = document.querySelector(`.insp [data-k="${t.dataset.llaves}"]`); S.cursor = el && el.selectionStart != null ? { k: t.dataset.llaves, i: el.selectionStart, j: el.selectionEnd } : null;   // el dato va donde estaba el cursor
    S.llaves = S.llaves === t.dataset.llaves ? null : t.dataset.llaves; pintarInsp(); if (S.llaves) cargarReales(nodoSel()); return; }
  if (t?.dataset.ficha) return insertarDato(t.dataset.ficha, t.dataset.para);
  if (!t && ev.target.closest('#lienzo') && Date.now() - arrastre > 300) {
    if (ev.target.closest('.puerto')) return;
    const nd = ev.target.closest('.nodo'), nt = ev.target.closest('.nota'), en = ev.target.closest('.toque'), gq = ev.target.closest('[data-grupo]');
    S.selGrupo = null;
    if (gq && (!nd || nd.dataset.grupoCard)) { S.selGrupo = gq.dataset.grupo; S.sel = S.selNota = S.selEnlace = null; S.multi = new Set(); pintarLienzo(); return pintarInsp(); }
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
  if (a === 'desel') { S.sel = S.selNota = S.selEnlace = S.selGrupo = null; S.multi = new Set(); pintarLienzo(); pintarInsp(); }
  if (a === 'agrupar') agrupar();
  if (a === 'g-plegar') { const g = grupos().find(x => x.id === t.dataset.g); if (g) { g.plegado = !g.plegado; if (g.plegado && g.nodos.includes(S.sel)) S.sel = null; S.multi = new Set([...S.multi].filter(id => !g.nodos.includes(id))); cambios(); pintarInsp(); } }
  if (a === 'g-desarmar') { S.def.grupos = (S.def.grupos || []).filter(g => g.id !== S.selGrupo); S.selGrupo = null; cambios(); pintarInsp(); }
  if (a === 'fijar') fijar();
  if (a === 'fijar-editar') editarFijado();
  if (a === 'repetir') repetir();
  if (a === 'corr-ir') { const cs = corridas(S.f.pasos), i = cs.findIndex(c => c.id === S.corrida) + Number(t.dataset.d); if (cs[i]) { S.corrida = cs[i].id; S.pulso = true; S.reales = null; pintarLienzo(); pintarCorrida(); pintarInsp(); } }
  if (a === 'corr-quitar') { S.sinCorrida = true; pintarLienzo(); pintarCorrida(); pintarInsp(); }
  if (a === 'corr-ver') { S.sinCorrida = false; S.pulso = true; pintarLienzo(); pintarCorrida(); pintarInsp(); }
  if (a === 'zoom') { const z = Number(t.dataset.z); z ? zoomEn(S.zoom * (z > 0 ? 1.2 : 1 / 1.2)) : encuadrar(true); }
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
  if (a === 'cmp') { const n = Number(t.dataset.n), ant = S.f.versiones.map(v => v.numero).filter(x => x < n).sort((x, y) => y - x)[0];   // la publicada sin borrador se compara con la anterior
    S.cmp = n === S.f.version && !hayCambios() && ant ? { a: ant, b: n } : { a: n, b: 'ahora' }; pintarCuerpo(); }
  if (a === 'cmp-x') { S.cmp = null; pintarCuerpo(); }
  if (a === 'cmp-ir') { const x = document.getElementById('cmp-' + t.dataset.n); x?.scrollIntoView({ block: 'center', behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth' }); x?.classList.add('ir'); setTimeout(() => x?.classList.remove('ir'), 1400); }
  if (a === 'menu') { const f = S.f, n = Emp.nivel(f.org); menu(t, [n >= 2 && { t: 'Ajustes del flujo', icono: 'ajustes', f: ajustesFlujo },
    n >= 3 && !f.archivado && { t: f.prendido ? 'Apagar' : 'Prender', icono: f.prendido ? 'x' : 'probar', f: () => prender(f) },
    n >= 3 && f.prendido && { t: f.modo === 'real' ? 'Volver a prueba' : 'Pasar a funcionando', icono: 'ok', f: () => modo(f) },
    n >= 3 && S.yo?.nueva && { t: 'Cambiar la dirección', icono: 'recargar', f: direccionNueva }, n >= 2 && '-',
    { t: 'Bajar el dibujo como archivo', icono: 'bajar', f: exportar }, n >= 2 && { t: 'Cargar un archivo (de Girvo o de n8n)', icono: 'subir', f: () => { if (hayCambios() && !confirm('El archivo reemplaza tu borrador. ¿Seguir?')) return; $('#archivo').click(); } },
    n >= 2 && { t: Emp.mias(2).length > 1 ? 'Copiar (a esta u otra empresa)' : 'Hacer una copia', icono: 'copiar', f: () => flujoNuevo(f) }, n >= 2 && '-',
    n >= 2 && hayCambios() && { t: 'Descartar el borrador', icono: 'deshacer', peligro: true, f: descartar }, n >= 3 && { t: f.archivado ? 'Sacar del archivo' : 'Archivar', icono: 'archivo', peligro: !f.archivado, f: () => archivar(f) }]); }
  if (a === 'lista-x') { const n = nodoSel(), v = [...ajustesDe(n)[t.dataset.k]]; v.splice(Number(t.dataset.i), 1); poner(t.dataset.k, v); pintarInsp(); }
  if (a === 'par-x') { t.closest('.par').remove(); leerPares(t.dataset.k); }
  if (a === 'par-mas') { t.insertAdjacentHTML('beforebegin', parFila(bloque(nodoSel().bloque).campos.find(c => c.k === t.dataset.k), ['', ''])); t.previousElementSibling.querySelector('input').focus(); }
});
document.addEventListener('dblclick', ev => { const nt = ev.target.closest?.('.nota'); if (nt && S.f) { S.selNota = nt.dataset.nota; S.sel = null; pintarLienzo(); pintarInsp(); setTimeout(() => $('[data-nota-texto]')?.focus(), 30); } });
document.addEventListener('focusin', ev => { if (ev.target.dataset?.k && ev.target.closest('.insp')) ev.target.dataset.foco = '1'; });   // un campo recién pintado todavía no tiene cursor propio
document.addEventListener('change', ev => {
  if (!S.f) return;
  if (ev.target.dataset.cmp && S.cmp) { S.cmp = { ...S.cmp, [ev.target.dataset.cmp]: ev.target.value === 'ahora' ? 'ahora' : Number(ev.target.value) }; return pintarComparar(); }
  const sel = ev.target.closest('[data-unir]'); if (sel?.value) return unir(S.sel, sel.value, sel.dataset.unir);
  if (ev.target.name === 'sf') { const n = nodoSel(); if (!n) return; n.ajustes = { ...(n.ajustes || {}) }; if (ev.target.value === 'reintentar') delete n.ajustes.si_falla; else n.ajustes.si_falla = ev.target.value;
    if (ev.target.value !== 'error') S.def.enlaces = S.def.enlaces.filter(e => !(e.de === n.id && e.salida === 'error')); cambios(); }
  if (ev.target.name === 'gcol') { const g = grupos().find(x => x.id === S.selGrupo); if (g) { g.color = ev.target.value; cambios(); } }
  if (ev.target.name === 'ncol') { const nota = (S.def.notas || []).find(x => x.id === S.selNota); if (nota) { nota.color = ev.target.value; cambios(); } }
});
// Lo que se escribe en el panel del paso va directo al borrador.
document.addEventListener('input', ev => {
  if (!S.f) return;
  const el = ev.target;
  if (el.dataset.grupoTitulo !== undefined) { const g = grupos().find(x => x.id === S.selGrupo); if (g) { g.titulo = el.value.slice(0, 60); cambios('texto'); } return; }
  if (el.dataset.notaTexto !== undefined) { const nota = (S.def.notas || []).find(x => x.id === S.selNota); if (nota) { nota.texto = el.value.slice(0, 2000); cambios('texto'); } return; }
  const n = nodoSel(); if (!n) return;
  if (el.dataset.nombre !== undefined) { n.nombre = el.value.slice(0, 60) || bloque(n.bloque).titulo; return cambios('texto'); }
  if (el.dataset.reint !== undefined) { const v = Math.max(0, Math.min(3, Math.round(Number(el.value) || 0))); n.ajustes = { ...(n.ajustes || {}) }; if (v === 3) delete n.ajustes.reintentos; else n.ajustes.reintentos = v; return cambios('texto'); }
  if (el.dataset.k && el.closest('.insp')) { const f = bloque(n.bloque).campos.find(c => c.k === el.dataset.k); if (!f) return;
    poner(f.k, f.t === 'numero' ? (el.value === '' ? f.d : Number(el.value)) : f.t === 'si_no' ? el.checked : el.value, ['texto', 'largo', 'codigo', 'numero'].includes(f.t) ? 'texto' : undefined);
    if (['agente', 'flujo', 'si_no', 'elegir', 'tabla'].includes(f.t)) pintarInsp(); }
  if (el.dataset.par) leerPares(el.dataset.par);
});
document.addEventListener('keydown', ev => {
  if (!S.f || S.tab !== 'dibujo' || Cmd.abierto()) return;
  const abierta = document.body.classList.contains('open'), mod = ev.metaKey || ev.ctrlKey, k = ev.key.toLowerCase();
  if (ev.target.dataset?.lista && (ev.key === 'Enter' || ev.key === ',')) { ev.preventDefault(); const kk = ev.target.dataset.lista, v = ev.target.value.trim(); if (!v) return;
    poner(kk, [...(ajustesDe(nodoSel())[kk] || []), v]); pintarInsp(); return $(`[data-lista="${kk}"]`)?.focus(); }
  if (ev.key === 'Tab' && !ev.shiftKey && !mod && ev.target.classList?.contains('codigo')) { ev.preventDefault(); const el = ev.target, i = el.selectionStart; el.setRangeText('  ', i, el.selectionEnd, 'end'); return el.dispatchEvent(new Event('input', { bubbles: true })); }
  if (mod && k === 's') { ev.preventDefault(); if (hayCambios() && !abierta) publicar(); return; }
  if (ev.key === 'Escape') { if (abierta) document.body.classList.remove('open'); else if (S.llaves) { S.llaves = null; pintarInsp(); } else if (S.sel || S.multi.size || S.selNota || S.selEnlace != null || S.selGrupo) { S.sel = S.selNota = S.selEnlace = S.selGrupo = null; S.multi = new Set(); pintarLienzo(); pintarInsp(); } return; }
  if (abierta || escribiendo(ev)) return;
  if (ev.key === ' ' && S.tab === 'dibujo' && !ev.target.closest?.('.nodo,button,a,[role="button"]')) { ev.preventDefault(); espacio = true; return $('#lienzo')?.classList.add('mano'); }   // Espacio apretado: arrastrar mueve el dibujo
  if (mod && k === 'z') { ev.preventDefault(); return historia(ev.shiftKey ? 1 : -1); }
  if (mod && k === 'y') { ev.preventDefault(); return historia(1); }
  if (mod && k === 'c') { if (copiar()) ev.preventDefault(); return; }
  if (mod && k === 'v') { if (S.porta) { ev.preventDefault(); pegar(); } return; }
  if (mod && k === 'd') { ev.preventDefault(); if (copiar()) pegar(); return; }
  if (mod && k === 'g' && NUE()) { ev.preventDefault(); return agrupar(); }
  if (mod && k === 'a') { ev.preventDefault(); S.multi = new Set(S.def.nodos.map(n => n.id)); S.sel = null; pintarLienzo(); return pintarInsp(); }
  if (mod) return;
  if (k === 'p' && NUE() && nodoSel()) { ev.preventDefault(); return fijar(); }
  if (NUE() && k === 's' && ev.shiftKey) { ev.preventDefault(); return notaNueva(); }
  if (ev.key === '1') { ev.preventDefault(); return encuadrar(true); }
  if (ev.key === '0') { ev.preventDefault(); return zoomEn(1); }
  if (ev.key === '+' || ev.key === '=' || ev.key === '-') { ev.preventDefault(); return zoomEn(S.zoom * (ev.key === '-' ? 1 / 1.2 : 1.2)); }
  if ((ev.key === 'Delete' || ev.key === 'Backspace') && S.selGrupo && !S.sel) { ev.preventDefault(); S.def.grupos = (S.def.grupos || []).filter(g => g.id !== S.selGrupo); S.selGrupo = null; cambios(); return pintarInsp(); }
  if (ev.key === 'Delete' || ev.key === 'Backspace') { ev.preventDefault(); return quitar(); }
  if (ev.key === 'Tab' && (document.activeElement === document.body || ev.target.closest?.('#lienzo'))) { ev.preventDefault(); S.enMedio = null; return paleta(); }
  if (ev.key === 'Enter' || ev.key === ' ') { const nd = ev.target.closest?.('.nodo'); if (nd) { ev.preventDefault(); S.sel = nd.dataset.nodo; S.multi = new Set(); pintarLienzo(); pintarInsp(); } return; }
  const fl = { ArrowLeft: [-20, 0], ArrowRight: [20, 0], ArrowUp: [0, -20], ArrowDown: [0, 20] }[ev.key];
  if (fl && elegidos().length) { ev.preventDefault(); for (const n of elegidos()) { n.x = Math.max(0, n.x + fl[0]); n.y = Math.max(0, n.y + fl[1]); } cambios('flechas'); }
});
addEventListener('DOMContentLoaded', () => {
  $('#archivo').addEventListener('change', ev => { const f = ev.target.files[0]; ev.target.value = ''; if (f) importar(f); });
  document.addEventListener('pointerdown', ev => { const m = ev.target.closest?.('#mini'); if (!m || !S.f) return; const li = $('#lienzo'), r = m.getBoundingClientRect(), w = Number(m.dataset.w), h = Number(m.dataset.h), s = Math.min(r.width / w, r.height / h);
    const ox = (r.width - w * s) / 2, oy = (r.height - h * s) / 2; vista(li.clientWidth / 2 - ((ev.clientX - r.left - ox) / s) * S.zoom, li.clientHeight / 2 - ((ev.clientY - r.top - oy) / s) * S.zoom, true); });
});
addEventListener('keyup', ev => { if (ev.key === ' ') { espacio = false; $('#lienzo')?.classList.remove('mano'); } });
addEventListener('blur', () => { espacio = false; dedos.clear(); pellizco = null; $('#lienzo')?.classList.remove('mano'); });
addEventListener('beforeunload', ev => { if (S.f && S.pend) { guardarBorrador(true); ev.preventDefault(); ev.returnValue = ''; } });
addEventListener('resize', () => { if (S.f && S.tab === 'dibujo') { pintarCables(); pintarMini(); } });
