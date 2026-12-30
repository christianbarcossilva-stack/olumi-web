// Girvo · Agentes y Conexiones. Usa lo de index.html (S, sb, $, esc, icon, toast, confirmar, hace, fecha, usd, vivo, cargar).
// Un agente: instrucciones, modelos con respaldo, herramientas (con aprobación), memoria por persona, conocimiento y pruebas.

const Ag = (() => {
  const A = { a: null, base: null, e: null, tab: 'ajustes', charla: [], pendiente: null, res: {}, corriendo: false, verPruebas: false, buscar: '', nuevo: false };
  const cat = () => S.cat.agentes;
  const tel = c => /^\d{8,15}$/.test(c) ? '+' + c : c;
  const limpio = c => ({ instrucciones: '', modelos: [Object.keys(cat().modelos)[0]], temperatura: 0.3, pasos: 5, tope_usd: 10, memoria: { charla: 12, persona: true, conocimiento: true }, herramientas: {}, pruebas: [], ...structuredClone(c || {}) });
  const sucio = () => A.e && A.base && JSON.stringify(A.e) !== JSON.stringify(A.base);
  const nombreModelo = m => cat().modelos[m] ? `${cat().modelos[m].nombre} · ${cat().modelos[m].proveedor}` : m;
  const abierto = () => !!(A.a || A.nuevo);
  const TABS = [['ajustes', 'Ajustes'], ['probar', 'Probar'], ['herramientas', 'Herramientas'], ['memoria', 'Memoria'], ['conocimiento', 'Conocimiento'], ['pruebas', 'Pruebas'], ['versiones', 'Versiones']];

  // ── Lista ──
  function lista() {
    const ags = S.d.agentes || [];
    return titulo('Agentes', 'Un agente piensa con sus instrucciones, recuerda a cada persona, busca en los documentos de su empresa y usa herramientas. Se pone a trabajar desde un flujo con el paso «Agente».', Emp.mias(2).length ? `<a class="btn pri" href="#agente=nuevo">${icon('mas')}Nuevo agente</a>` : '') + `
      <div class="list">${ags.length ? ags.map(a => { const p = Math.min(100, a.gasto / (a.tope || 10) * 100);
        return `<div class="item"><div><h3><a class="titulo" href="#agente=${a.id}">${esc(a.nombre)}</a></h3>
          <div class="meta"><span>${esc(a.empresa)}</span><span>${esc(nombreModelo(a.modelo))}</span><span class="state" style="--c:${a.prendido ? 'var(--pass)' : 'var(--muted)'}">${a.prendido ? 'Prendido' : 'Apagado'}</span></div>
          ${a.descripcion ? `<p class="note" style="margin:6px 0 0">${esc(a.descripcion)}</p>` : ''}
          <div class="meta" style="margin-top:6px"><span>${a.herramientas} herramienta${a.herramientas === 1 ? '' : 's'}</span><span>Recuerda a ${a.personas} persona${a.personas === 1 ? '' : 's'}</span><span>${a.documentos} documento${a.documentos === 1 ? '' : 's'}</span><span>${usd(a.gasto)} de ${usd(a.tope || 10)} este mes</span></div>
          <div class="barra" style="margin-top:8px;max-width:320px"><i style="width:${p}%;--c:${p >= 100 ? 'var(--deny)' : p >= 75 ? 'var(--warn)' : 'var(--acc)'}"></i></div></div>
          <div class="acts"><a class="btn pri" href="#agente=${a.id}">${icon('agente', S.cat.iconos)}Abrir</a></div></div>`; }).join('')
        : '<div class="item"><p class="note">Todavía no hay agentes. Tocá «Nuevo agente» y elegí una plantilla: el asistente de WhatsApp ya viene armado.</p></div>'}</div>`;
  }

  // ── Abrir uno (o el formulario para crear) ──
  async function abrir(id) {
    document.body.classList.remove('flujo');
    if (id === 'nuevo') { A.a = null; A.nuevo = true; return nuevo(); }
    if (A.a?.id !== id) { Object.assign(A, { a: null, tab: matchMedia('(max-width:860px)').matches ? 'ajustes' : A.tab === 'probar' ? 'ajustes' : A.tab, res: {}, pendiente: null }); }
    A.nuevo = false;
    const { data, error } = await sb.rpc('auto_agente', { agente: id });
    if (error || !data) { toast('No se pudo abrir el agente'); location.hash = 'agentes'; return; }
    poner(data);
    await Cx.cargar(); await Con.cargar();
    pintar();
  }
  function poner(data) {
    const keep = sucio() && A.a?.id === data.id ? A.e : null;
    A.a = data;
    A.base = { nombre: data.nombre, descripcion: data.descripcion, config: limpio(data.config) };
    A.e = keep || structuredClone(A.base);
    const pr = data.memoria.find(m => m.contacto === 'prueba');
    if (!A.pendiente) A.charla = (pr?.charla || []).map(m => ({ r: m.r, t: m.t }));
  }
  function cerrar() { A.a = null; A.nuevo = false; }
  async function refrescar() {
    if (!A.a || document.body.classList.contains('open') || document.activeElement?.closest('#ag-cuerpo,.chat')) return;
    const { data } = await sb.rpc('auto_agente', { agente: A.a.id });
    if (data) { poner(data); if (['memoria', 'conocimiento', 'versiones'].includes(A.tab)) pintarCuerpo(); pintarCabeza(); }
  }

  function nuevo() {
    const emp = Emp.mias(2), pl = cat().plantillas;
    $('#app').innerHTML = `<div class="nuevo"><h2 class="sec">Nuevo agente</h2>
      <div class="item" style="grid-template-columns:1fr;gap:14px">
        <label>Empresa<select class="inp" id="na-org">${emp.map(e => `<option value="${e.id}">${esc(e.nombre)}</option>`).join('')}</select></label>
        <label>Nombre<input class="inp" id="na-nombre" maxlength="80" placeholder="Ej. Asistente de Christian"></label>
        <div class="campo"><span>Arranca desde</span><div class="opciones">${pl.map((p, i) => `<label class="opcion"><input type="radio" name="na-pl" value="${p.id}" ${i ? '' : 'checked'}><span><b>${esc(p.nombre)}</b><small>${esc(p.descripcion)}</small></span></label>`).join('')}</div></div>
        <div style="display:flex;gap:8px"><button class="btn pri" data-ag="crear">Crear agente</button><a class="btn" href="#agentes">Cancelar</a></div>
        <p class="note">Nace prendido, pero solo trabaja si un flujo lo usa. Lo podés probar enseguida en «Probar», sin que mande nada.</p></div></div>`;
  }
  async function crear(btn) {
    const nombre = $('#na-nombre').value.trim(), p = cat().plantillas.find(x => x.id === document.querySelector('[name=na-pl]:checked')?.value);
    if (!nombre) return toast('Ponele un nombre');
    btn.disabled = true;
    const { data, error } = await sb.rpc('auto_agente_guardar', { agente: null, org: $('#na-org').value, nombre, descripcion: p.descripcion, config: p.config, base: 0, nota: 'Creado desde «' + p.nombre + '»' });
    btn.disabled = false;
    if (error) return toast(error.message.replace(/.*agente_invalido:\s*/, '') || 'No se pudo crear');
    await cargar(true); A.tab = 'ajustes'; location.hash = 'agente=' + data.id;
  }

  // ── Vista del agente ──
  function pintar() {
    $('#app').innerHTML = `<div class="ag"><div id="ag-cabeza"></div><div class="ag-main"><div><nav class="seg ag-tabs" id="ag-tabs" role="tablist"></nav><div id="ag-cuerpo"></div></div>
      <aside class="chat" id="ag-chat" aria-label="Probar el agente"></aside></div></div>`;
    pintarCabeza(); pintarCuerpo(); pintarChat();
  }
  function pintarCabeza() {
    const a = A.a, c = sucio();
    $('#ag-cabeza').innerHTML = `<div class="fhead" style="position:static;padding:0 0 14px;border:0;background:none"><div class="miga"><a class="round sm" href="#agentes" aria-label="Volver a los agentes">${icon('atras')}</a>
        <span class="ruta"><span>${esc(a.empresa)}</span><i>/</i><b>${esc(A.e.nombre || a.nombre)}</b></span>
        <span class="state" style="--c:${a.prendido ? 'var(--pass)' : 'var(--muted)'}">${a.prendido ? 'Prendido' : 'Apagado'}</span></div>
      <button class="btn ${a.prendido ? 'peligro' : ''}" data-ag="prender">${a.prendido ? 'Apagar' : 'Prender'}</button>
      <button class="btn pri" data-ag="guardar" ${c ? '' : 'disabled'}>${icon('guardar')}${c ? 'Guardar' : 'Guardado'}</button></div>`;
    const n = { memoria: a.memoria.filter(m => !m.contacto.startsWith('prueba')).length, conocimiento: a.documentos.length, pruebas: A.e.config.pruebas.length };
    $('#ag-tabs').innerHTML = TABS.map(([k, t]) => `<button data-agtab="${k}" class="${k === 'probar' ? 'solo-tel' : ''}" aria-pressed="${A.tab === k}">${t}${n[k] ? ` <small>${n[k]}</small>` : ''}</button>`).join('');
  }
  const temp = t => t <= 0.2 ? 'preciso' : t >= 0.7 ? 'creativo' : 'equilibrado';
  // De dónde lee una herramienta del sistema de gestión (catálogo, pedidos): la tienda de ejemplo o el sistema de la empresa (solo con «Probar lo nuevo»).
  const fuente = (k, v) => `<div class="fuente"><label class="campo"><span>De dónde lee</span><select class="inp chico" data-c="herramientas.${k}.fuente">${[['ejemplo', 'Tienda de ejemplo (datos inventados)'], ['api', 'Sistema de gestión de la empresa']].map(([x, t]) => `<option value="${x}" ${(v.fuente || 'ejemplo') === x ? 'selected' : ''}>${t}</option>`).join('')}</select></label>
    ${v.fuente === 'api' ? `<label class="campo"><span>Dirección (https://…)</span><input class="inp chico" data-c="herramientas.${k}.url" value="${esc(v.url || '')}" placeholder="https://sistema.empresa.com/api"></label><label class="campo"><span>Clave en Conexiones</span><input class="inp chico" data-c="herramientas.${k}.conexion" value="${esc(v.conexion || '')}" placeholder="Ej. erp"></label>` : ''}</div>`;
  // Lo nuevo (solo con «Probar lo nuevo» o si la prueba ya lo usa): qué tiene que anotar (en lo que hizo con las herramientas) y qué no puede usar.
  const conNuevo = () => typeof Nuevo === 'object' && Nuevo.on;
  const masPrueba = (p, i) => (conNuevo() || p.hizo || p.no_usa ? `<label class="campo"><span>Tiene que anotar</span><input class="inp" data-c="pruebas.${i}.hizo" value="${esc(p.hizo || '')}" placeholder="Ej. este mes"></label>
    <label class="campo"><span>No puede usar</span><select class="inp" data-c="pruebas.${i}.no_usa"><option value="">Da igual</option>${Object.entries(cat().herramientas).map(([k, h]) => `<option value="${k}" ${p.no_usa === k ? 'selected' : ''}>${esc(h.titulo)}</option>`).join('')}</select></label>` : '');
  // Herramientas del CRM de Olumi (solo con «Probar lo nuevo»): si no tiene oportunidad abierta, crearla, y para qué vendedor.
  const crmOpc = (k, v) => `<div class="fuente">${sw(`herramientas.${k}.crear`, v.crear !== false, 'Si no tiene una oportunidad abierta, crearla (origen WhatsApp)')}
    ${v.crear !== false ? `<label class="campo"><span>Vendedor de las nuevas (correo, opcional)</span><input class="inp chico" data-c="herramientas.${k}.responsable" value="${esc(v.responsable || '')}" placeholder="vendedor@empresa.com"></label>` : ''}</div>`;
  const sw = (path, on, txt) => `<label class="switch"><input type="checkbox" role="switch" data-c="${path}" data-tipo="bool" ${on ? 'checked' : ''}>${txt}</label>`;
  function pintarCuerpo() {
    const c = A.e.config, a = A.a, box = $('#ag-cuerpo');
    document.querySelectorAll('[data-agtab]').forEach(b => b.setAttribute('aria-pressed', b.dataset.agtab === A.tab));
    $('#ag-chat').classList.toggle('on', A.tab === 'probar');
    if (A.tab === 'probar') { box.innerHTML = ''; return; }
    const faltaClave = m => { const k = cat().modelos[m]?.clave; return k && Cx.listo() && !Cx.tiene(a.org, k) ? `<span class="falta">Falta la clave de ${esc(cat().modelos[m].proveedor)} · <a href="#conexiones">cargarla</a></span>` : ''; };
    const html = {
      ajustes: () => `<div class="panel">
        <label class="campo"><span>Nombre</span><input class="inp" data-c="nombre" data-raiz="1" maxlength="80" value="${esc(A.e.nombre)}"></label>
        <label class="campo"><span>Para qué es (se ve en la lista)</span><input class="inp" data-c="descripcion" data-raiz="1" maxlength="300" value="${esc(A.e.descripcion)}"></label>
        <label class="campo"><span>Instrucciones · quién es, cómo habla y qué nunca hace <em class="cuenta-letras" id="cl">${c.instrucciones.length.toLocaleString('es-UY')} letras</em></span>
          <textarea class="inp" data-c="instrucciones" rows="16" maxlength="30000" placeholder="Ej. Sos el asistente de… Escribís corto, con voseo… Nunca inventes precios…">${esc(c.instrucciones)}</textarea></label>
        <div class="campo"><span>Modelos · si el primero falla o no tiene clave, usa el siguiente</span>
          <ol class="modelos">${c.modelos.map((m, i) => `<li><span><b>${esc(nombreModelo(m))}</b><small>${esc(cat().modelos[m]?.nota || '')}${cat().modelos[m] ? ` US$ ${cat().modelos[m].precio.join(' / ')} por millón de tokens (lo que lee / lo que escribe).` : ''}</small>${faltaClave(m)}</span>
            <span class="acts"><button class="round sm" data-ag="mod" data-i="${i}" data-d="-1" aria-label="Subir" ${i ? '' : 'disabled'}>↑</button><button class="round sm" data-ag="mod" data-i="${i}" data-d="1" aria-label="Bajar" ${i < c.modelos.length - 1 ? '' : 'disabled'}>↓</button>
            <button class="round sm" data-ag="mod" data-i="${i}" data-d="0" aria-label="Quitar" ${c.modelos.length > 1 ? '' : 'disabled'}>${icon('x')}</button></span></li>`).join('')}</ol>
          ${Object.keys(cat().modelos).some(m => !c.modelos.includes(m)) ? `<select class="inp chico" data-agsel="mod-suma" style="justify-self:start"><option value="">Sumar un modelo de respaldo…</option>${Object.keys(cat().modelos).filter(m => !c.modelos.includes(m)).map(m => `<option value="${esc(m)}">${esc(nombreModelo(m))}</option>`).join('')}</select>` : ''}</div>
        <div class="fila3">
          <label class="campo"><span id="temp-l">Cómo piensa: ${temp(c.temperatura)}</span><input type="range" min="0" max="1" step="0.1" data-c="temperatura" data-tipo="num" value="${c.temperatura}"></label>
          <label class="campo"><span>Herramientas seguidas como máximo</span><span class="unidad"><input class="inp" type="number" min="1" max="10" data-c="pasos" data-tipo="num" value="${c.pasos}"></span></label>
          <label class="campo"><span>Tope de gasto por mes</span><span class="unidad"><span>US$</span><input class="inp" type="number" min="0" step="1" data-c="tope_usd" data-tipo="num" value="${c.tope_usd}"></span><small class="note">Este mes: ${usd(a.gasto)}. Al llegar al tope deja de contestar hasta el mes que viene.${Con.on && Con.costo(a.id, c.tope_usd) ? ' ' + Con.costo(a.id, c.tope_usd) + '.' : ''}</small></label></div>
        <div class="campo"><span>Memoria</span>
          ${sw('memoria.persona', c.memoria.persona !== false, 'Recordar lo que anota de cada persona')}
          ${sw('memoria.conocimiento', c.memoria.conocimiento !== false, 'Leer solo los documentos que más se parecen al mensaje')}
          <label class="campo" style="margin-top:6px"><span>Mensajes de charla que recuerda (si el flujo no le pasa la charla real)</span><span class="unidad"><input class="inp" type="number" min="0" max="40" data-c="memoria.charla" data-tipo="num" value="${c.memoria.charla ?? 12}"></span></label></div>
        ${a.flujos.length ? `<p class="note">Lo usa${a.flujos.length > 1 ? 'n' : ''}: ${a.flujos.map(f => `<a href="#flujo=${f.id}">${esc(f.nombre)}</a>`).join(', ')}.</p>` : `<p class="note">Todavía ningún flujo lo usa. En un flujo, sumá el paso «Agente» y elegilo.</p>`}</div>`,
      herramientas: () => `<div class="panel"><p class="note" style="margin:0">Lo que el agente puede hacer. Las que actúan afuera pueden pedir tu aprobación: el flujo se pausa y el pedido aparece en Inicio para que lo apruebes. En las pruebas nunca se pausa porque no sale nada.</p>
        ${[...Object.entries(cat().herramientas), ...(S.d.modulos || []).map(m => ['mod_' + m.slug, { titulo: 'Módulo · ' + m.titulo, ayuda: m.ayuda || 'Integración armada en «Módulos»: el agente completa sus campos.', efecto: (m.pedido?.metodo || 'POST') !== 'GET' }])].map(([k, h]) => { const v = c.herramientas[k] || {};
          return `<div class="herr"><div>${sw(`herramientas.${k}.on`, v.on, `<b>${esc(h.titulo)}</b>`)}<p class="note">${esc(h.ayuda)}${h.efecto ? ' · Actúa afuera.' : ' · Solo lee.'}</p></div>
            ${h.efecto ? `<div class="aprob ${v.on ? '' : 'apagada'}">${sw(`herramientas.${k}.aprobar`, v.aprobar, 'Pedir mi aprobación antes')}</div>` : ''}${h.fuente && v.on ? fuente(k, v) : ''}${h.crm && v.on ? crmOpc(k, v) : ''}</div>`; }).join('')}${Con.mcpAgente(c, sw)}</div>`,
      memoria: () => { const L = a.memoria.filter(m => (A.verPruebas || !m.contacto.startsWith('prueba')) && (!A.buscar || (m.nombre + ' ' + m.contacto + ' ' + m.hechos.map(h => h.t).join(' ')).toLowerCase().includes(A.buscar.toLowerCase())));
        return `<div class="panel"><p class="note" style="margin:0">Lo que el agente sabe de cada persona: lo anota solo cuando le dan un dato útil y lo usa la próxima vez. Tocá una persona para corregir o borrar lo que sabe.</p>
          <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center"><input class="inp" style="max-width:280px" data-agbuscar placeholder="Buscar persona o dato" value="${esc(A.buscar)}">${sw('__verPruebas', A.verPruebas, 'Ver las de prueba')}</div>
          <div class="log">${L.length ? L.map(m => `<button class="fila" data-ag="persona" data-id="${esc(m.contacto)}"><time>${hace(m.actualizado)}</time>
            <span class="q"><b>${esc(m.nombre || tel(m.contacto))}</b><span>${m.nombre ? esc(tel(m.contacto)) + ' · ' : ''}${m.hechos.length} dato${m.hechos.length === 1 ? '' : 's'} · ${m.mensajes} mensaje${m.mensajes === 1 ? '' : 's'}${m.hechos[0] ? ' · ' + esc(m.hechos.at(-1).t) : ''}</span></span>
            ${m.pasado ? '<span class="state" style="--c:var(--warn)">Pasado al equipo</span>' : '<span></span>'}</button>`).join('') : '<div class="empty">Todavía no recuerda a nadie. Cuando hable con alguien y le den un dato útil, aparece acá.</div>'}</div></div>`; },
      conocimiento: () => `<div class="panel"><p class="note" style="margin:0">Documentos de ${esc(a.empresa)} que este agente puede leer: precios, manuales, preguntas frecuentes. Antes de contestar lee solo lo que más se parece al mensaje, así no gasta de más.</p>
        <button class="btn pri" data-ag="doc-nuevo" style="justify-self:start">${icon('subir')}Cargar documento</button>
        <div class="log">${a.documentos.length ? a.documentos.map(d => `<div class="fila" style="cursor:default"><time>${hace(d.creado)}</time><span class="q"><b>${esc(d.titulo)}</b><span>${d.letras.toLocaleString('es-UY')} letras · ${d.partes} parte${d.partes === 1 ? '' : 's'}${d.origen ? ' · ' + esc(d.origen) : ''}</span></span>
          <button class="round sm" data-ag="doc-borrar" data-id="${d.id}" aria-label="Borrar ${esc(d.titulo)}">${icon('x')}</button></div>`).join('') : '<div class="empty">Sin documentos todavía.</div>'}</div></div>`,
      pruebas: () => `<div class="panel"><p class="note" style="margin:0">Mensajes de ejemplo con lo que tiene que pasar. Se corren solos cada vez que guardás, así un cambio en las instrucciones no rompe lo que andaba. Corren en modo prueba: no sale nada.</p>
        ${c.pruebas.map((p, i) => { const r = A.res[i];
          return `<div class="prueba"><div class="cab"><b>Prueba ${i + 1}</b>${r ? `<span class="state" style="--c:${r.ok ? 'var(--pass)' : r.error ? 'var(--deny)' : r.espera ? 'var(--acc-ink)' : 'var(--deny)'}">${r.espera ? 'Corriendo…' : r.ok ? '✓ Bien' : '✕ Mal'}</span>` : ''}<button class="round sm" data-ag="prueba-x" data-i="${i}" aria-label="Quitar prueba" style="margin-left:auto">${icon('x')}</button></div>
            <textarea class="inp" rows="2" data-c="pruebas.${i}.mensaje" placeholder="Lo que escribe la persona">${esc(p.mensaje || '')}</textarea>
            <div class="fila3"><label class="campo"><span>Tiene que contestar</span><select class="inp" data-c="pruebas.${i}.contesta">${[['', 'Da igual'], ['si', 'Sí'], ['no', 'No']].map(([v, t]) => `<option value="${v}" ${(p.contesta || '') === v ? 'selected' : ''}>${t}</option>`).join('')}</select></label>
              <label class="campo"><span>Tiene que decir</span><input class="inp" data-c="pruebas.${i}.contiene" value="${esc(p.contiene || '')}" placeholder="Ej. pedido"></label>
              <label class="campo"><span>No puede decir</span><input class="inp" data-c="pruebas.${i}.no_contiene" value="${esc(p.no_contiene || '')}" placeholder="Ej. US$"></label>
              <label class="campo"><span>Tiene que usar</span><select class="inp" data-c="pruebas.${i}.herramienta"><option value="">Ninguna en especial</option>${Object.entries(cat().herramientas).map(([k, h]) => `<option value="${k}" ${p.herramienta === k ? 'selected' : ''}>${esc(h.titulo)}</option>`).join('')}</select></label>
              ${masPrueba(p, i)}</div>
            ${r && !r.espera ? `<div class="resultado">${r.respuesta ? `<div class="burbuja">${esc(r.respuesta)}</div>` : `<p class="note">${r.error ? '' : 'No contestó.'}</p>`}${(r.usadas || []).map(u => `<span class="uso">${esc(u.resumen)}</span>`).join('')}${r.motivos.length ? `<p class="err">${esc(r.motivos.join(' · '))}</p>` : ''}</div>` : ''}</div>`; }).join('') || '<div class="empty" style="padding:16px">Sin pruebas todavía.</div>'}
        <div style="display:flex;gap:8px;flex-wrap:wrap"><button class="btn" data-ag="prueba-mas">${icon('mas')}Sumar prueba</button><button class="btn pri" data-ag="probar-todo" ${c.pruebas.length && !A.corriendo ? '' : 'disabled'}>${icon('probar')}${A.corriendo ? 'Corriendo…' : 'Correr pruebas'}</button></div>
        ${sucio() ? '<p class="note">Las pruebas corren con lo guardado: guardá primero si querés probar los cambios.</p>' : ''}</div>`,
      versiones: () => `<div class="panel"><div class="log">${a.versiones.map(v => `<div class="fila" style="cursor:default"><time>v${v.numero}</time><span class="q"><b>${esc(v.nota || 'Sin nota')}</b><span>${fecha(v.creado)}${v.autor ? ' · ' + esc(v.autor) : ''}</span></span>
        ${v.numero === a.version ? '<span class="state" style="--c:var(--pass)">En uso</span>' : `<button class="btn chico" data-ag="volver-v" data-n="${v.numero}">Volver a esta</button>`}</div>`).join('')}</div>
        <p class="note">Cada vez que guardás queda una versión. Volver a una vieja la guarda como nueva: no se pierde nada.</p></div>`,
    };
    box.innerHTML = html[A.tab]();
  }

  // ── Charla de prueba (al costado en la compu, pestaña «Probar» en el teléfono) ──
  function pintarChat() {
    const box = $('#ag-chat'); if (!box) return;
    box.innerHTML = `<div class="chat-cab"><b>Probar</b><span class="note">Habla con lo guardado · no manda nada</span><button class="enlace" data-ag="olvidar-prueba" style="margin-left:auto">Empezar de nuevo</button></div>
      <div class="chat-msgs" id="chat-msgs">${A.charla.length ? '' : `<div class="vacia" style="padding:24px 8px">${icon('agente', S.cat.iconos)}<p class="note" style="margin:0">Escribile como si fueras un cliente. Ves lo que contesta, qué herramientas usa y qué anota de vos.</p></div>`}
        ${A.charla.map(m => `<div class="msg ${m.r === 'a' ? 'ag' : 'yo'}${m.error ? ' error' : ''}">${m.t ? esc(m.t) : '<em>(no contestó)</em>'}${m.costo ? `<span class="uso costo">${esc(m.costo)}</span>` : ''}${(m.usadas || []).map(u => `<span class="uso">${esc(u.resumen)}</span>`).join('')}${(m.efectos || []).filter(x => x.nombre).map(x => `<span class="uso">Habría hecho: ${esc(x.nombre === 'olumi:registrar' ? 'crear el pedido en Olumi' : x.nombre === 'whatsapp:aviso' ? 'avisar al equipo' : x.nombre)}</span>`).join('')}</div>`).join('')}
        ${A.pendiente ? `<div class="msg ag pensando"><i></i><i></i><i></i>${vivo() ? '' : '<span class="uso">El motor no está en línea: queda esperando</span>'}</div>` : ''}</div>
      <form class="chat-in" id="chat-form"><textarea class="inp" id="chat-txt" rows="1" placeholder="Escribí un mensaje…" ${A.pendiente ? 'disabled' : ''}></textarea><button class="btn pri" ${A.pendiente ? 'disabled' : ''} aria-label="Mandar">${icon('enviar', S.cat.iconos)}</button></form>
      ${sucio() ? '<p class="note" style="margin:0 12px 10px">Tenés cambios sin guardar: la prueba usa lo guardado.</p>' : ''}`;
    const m = $('#chat-msgs'); m.scrollTop = m.scrollHeight;
  }
  async function mandar(texto) {
    if (!texto || A.pendiente) return;
    A.charla.push({ r: 'u', t: texto });
    const { data, error } = await sb.rpc('auto_agente_charla', { agente: A.a.id, mensaje: texto, contacto: 'prueba' });
    if (error) { A.charla.push({ r: 'a', t: 'No se pudo mandar el mensaje.', error: true }); return pintarChat(); }
    A.pendiente = data; pintarChat();
    const r = await esperar(data);
    A.pendiente = null;
    A.charla.push(r ? (r.estado === 'error' ? { r: 'a', t: 'Error: ' + (r.detalle?.error || ''), error: true } : { r: 'a', t: r.detalle?.respuesta || '', usadas: r.detalle?.usadas, efectos: r.detalle?.efectos, costo: Con.on && Number(r.gasto) ? `${Con.plata(Number(r.gasto))} · ${(r.ms / 1000).toLocaleString('es-UY', { maximumFractionDigits: 1 })} s` : '' }) : { r: 'a', t: 'Sigue esperando en la cola: el motor no la tomó todavía.', error: true });
    pintarChat(); $('#chat-txt')?.focus();
  }
  async function esperar(corrida, max = 120e3) {
    for (const t0 = Date.now(); Date.now() - t0 < max; await new Promise(r => setTimeout(r, 1200))) {
      const { data } = await sb.rpc('auto_agente_corrida', { corrida });
      const f = (data || []).find(x => x.estado === 'fin' || x.estado === 'error');
      if (f) return f;
    }
    return null;
  }

  // ── Pruebas automáticas: cada una arranca de cero con su propio contacto de prueba ──
  const normal = t => String(t || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
  function evaluar(p, r) {
    if (!r) return { ok: false, motivos: ['No corrió: el motor no la tomó'], error: true };
    if (r.estado === 'error') return { ok: false, motivos: [r.detalle?.error || 'Error'], error: true };
    const d = r.detalle || {}, resp = d.respuesta || '', usadas = d.usadas || [], m = [];
    if (p.contesta === 'si' && !resp) m.push('Tenía que contestar y no contestó');
    if (p.contesta === 'no' && resp) m.push('No tenía que contestar');
    if (p.contiene && !normal(resp).includes(normal(p.contiene))) m.push(`No dijo «${p.contiene}»`);
    if (p.no_contiene && normal(resp).includes(normal(p.no_contiene))) m.push(`Dijo «${p.no_contiene}»`);
    if (p.herramienta && !usadas.some(u => u.herramienta === p.herramienta)) m.push(`No usó «${cat().herramientas[p.herramienta]?.titulo}»`);
    if (p.no_usa && usadas.some(u => u.herramienta === p.no_usa)) m.push(`Usó «${cat().herramientas[p.no_usa]?.titulo || p.no_usa}» y no tenía que usarla`);
    if (p.hizo && !usadas.some(u => normal(u.resumen).includes(normal(p.hizo)))) m.push(`No anotó «${p.hizo}»`);
    return { ok: !m.length, motivos: m, respuesta: resp, usadas };
  }
  async function probarTodo() {
    const ps = A.base.config.pruebas.map((p, i) => ({ ...p, i })).filter(p => p.mensaje?.trim());
    if (!ps.length || A.corriendo) return;
    A.corriendo = true; A.res = Object.fromEntries(ps.map(p => [p.i, { espera: true }])); if (A.tab === 'pruebas') pintarCuerpo();
    const rs = await Promise.all(ps.map(async p => {
      await sb.rpc('auto_memoria_borrar', { agente: A.a.id, contacto: 'prueba-caso-' + (p.i + 1) });
      const { data } = await sb.rpc('auto_agente_charla', { agente: A.a.id, mensaje: p.mensaje, contacto: 'prueba-caso-' + (p.i + 1) });
      return [p.i, evaluar(p, data && await esperar(data, 150e3))];
    }));
    A.res = Object.fromEntries(rs); A.corriendo = false;
    const bien = rs.filter(([, r]) => r.ok).length;
    toast(`Pruebas: ${bien} de ${rs.length} bien`);
    if (A.a && A.tab === 'pruebas') pintarCuerpo();
  }

  // ── Guardar, versiones, prender ──
  function guardar() {
    const b = A.base, e = A.e, L = [];
    if (b.nombre !== e.nombre) L.push(`Nombre: «${e.nombre}»`);
    if (b.descripcion !== e.descripcion) L.push('Descripción');
    const bc = b.config, ec = e.config;
    if (bc.instrucciones !== ec.instrucciones) L.push(`Instrucciones (${bc.instrucciones.length} → ${ec.instrucciones.length} letras)`);
    if (JSON.stringify(bc.modelos) !== JSON.stringify(ec.modelos)) L.push('Modelos: ' + ec.modelos.map(nombreModelo).join(', '));
    for (const k of ['temperatura', 'pasos', 'tope_usd']) if (bc[k] !== ec[k]) L.push({ temperatura: 'Cómo piensa', pasos: 'Herramientas seguidas', tope_usd: 'Tope de gasto' }[k] + `: ${bc[k]} → ${ec[k]}`);
    if (JSON.stringify(bc.memoria) !== JSON.stringify(ec.memoria)) L.push('Memoria');
    for (const [k, h] of Object.entries(cat().herramientas)) { const x = bc.herramientas[k] || {}, y = ec.herramientas[k] || {};
      if (!!x.on !== !!y.on) L.push(`${y.on ? 'Prendió' : 'Apagó'} «${h.titulo}»`); else if (!!x.aprobar !== !!y.aprobar) L.push(`«${h.titulo}»: ${y.aprobar ? 'pide' : 'no pide'} aprobación`); }
    if (JSON.stringify(bc.mcp || []) !== JSON.stringify(ec.mcp || [])) L.push('Servidores MCP');
    if (JSON.stringify(bc.pruebas) !== JSON.stringify(ec.pruebas)) L.push(`Pruebas (${ec.pruebas.length})`);
    confirmar('Guardar el agente', `Se guarda como <b>versión ${A.a.version + 1}</b>. Los flujos que lo usan toman los cambios desde el próximo mensaje.${ec.pruebas.length ? ' Después corren solas las pruebas.' : ''}`, 'Guardar', async () => {
      const ec2 = { ...ec, pruebas: ec.pruebas.filter(p => p.mensaje?.trim()) };
      const { data, error } = await sb.rpc('auto_agente_guardar', { agente: A.a.id, org: A.a.org, nombre: e.nombre.trim(), descripcion: e.descripcion, config: ec2, base: A.a.version, nota: $('#nota').value.trim() || L.join('; ').slice(0, 200) });
      if (error) { toast(/otro_cambio/.test(error.message) ? 'Alguien guardó otra versión mientras tanto: recargá la página.' : error.message.replace(/.*agente_invalido:\s*/, '') || 'No se pudo guardar'); return false; }
      A.base = null; toast(`Guardado: versión ${data.version}`);
      const r = await sb.rpc('auto_agente', { agente: A.a.id }); poner(r.data); pintar(); cargar(true);
      if (ec2.pruebas.length) probarTodo();
    }, `<ul style="margin:0;padding-left:18px;font-size:14px;display:grid;gap:4px">${L.map(x => `<li>${esc(x)}</li>`).join('')}</ul><label>Nota de la versión (opcional)<input class="inp" id="nota" maxlength="200"></label>`);
  }

  // ── Memoria de una persona ──
  function persona(contacto) {
    const m = A.a.memoria.find(x => x.contacto === contacto); if (!m) return;
    const fila = (t = '') => `<div class="par" style="grid-template-columns:1fr 32px"><input class="inp" data-hecho value="${esc(t)}" maxlength="200"><button type="button" data-ag="hecho-x" aria-label="Quitar">${icon('x')}</button></div>`;
    $('#sheet').innerHTML = `<div class="sheet-head"><h2>${esc(m.nombre || tel(m.contacto))}</h2><button class="round" data-act="cerrar" aria-label="Cerrar">${icon('cerrar')}</button></div>
      <div class="sheet-body"><dl class="facts"><dt>Contacto</dt><dd>${esc(tel(m.contacto))}</dd><dt>Última vez</dt><dd>${fecha(m.actualizado)}</dd>${m.pasado ? `<dt>Pasado al equipo</dt><dd>${fecha(m.pasado)}</dd>` : ''}</dl>
        <label>Nombre<input class="inp" id="p-nombre" maxlength="120" value="${esc(m.nombre)}"></label>
        <div class="campo"><span>Lo que sabe</span><div class="pares" id="p-hechos">${m.hechos.map(h => fila(h.t)).join('')}<button type="button" class="btn chico" data-ag="hecho-mas" style="justify-self:start">${icon('mas')}Agregar dato</button></div></div>
        ${m.charla.length ? `<div class="campo"><span>Últimos mensajes</span><div class="chat-msgs mini">${m.charla.map(x => `<div class="msg ${x.r === 'a' ? 'ag' : 'yo'}">${esc(x.t)}</div>`).join('')}</div></div>` : ''}
        <div style="display:flex;gap:8px;flex-wrap:wrap"><button class="btn pri" data-ag="persona-guardar" data-id="${esc(m.contacto)}">Guardar</button><button class="btn peligro" data-ag="persona-olvidar" data-id="${esc(m.contacto)}">Olvidar a esta persona</button></div>
        <p class="note">«Olvidar» borra todo lo que el agente sabe de esta persona y la charla guardada. No toca Olumi.</p></div>`;
    document.body.classList.add('open'); persona.fila = fila;
  }

  // ── Documentos ──
  function partir(texto) {
    const out = []; let cur = '';
    for (const p of texto.replace(/\r/g, '').split(/\n\s*\n/).map(x => x.trim()).filter(Boolean)) {
      const trozos = p.length <= 1500 ? [p] : p.match(/[\s\S]{1,1500}(?=\s|$)|[\s\S]{1,1500}/g);
      for (const t of trozos) { if (cur && cur.length + t.length + 2 > 1500) { out.push(cur); cur = ''; } cur = cur ? cur + '\n\n' + t : t; }
    }
    if (cur) out.push(cur);
    return out;
  }
  function docNuevo() {
    $('#sheet').innerHTML = `<div class="sheet-head"><h2>Cargar documento</h2><button class="round" data-act="cerrar" aria-label="Cerrar">${icon('cerrar')}</button></div>
      <div class="sheet-body"><label>Título<input class="inp" id="d-titulo" maxlength="160" placeholder="Ej. Precios 2026"></label>
        <label>Archivo de texto (.txt, .md, .csv, .json, .html)<input type="file" id="d-archivo" accept=".txt,.md,.csv,.json,.html,.htm,text/*"></label>
        <label>…o pegá el texto<textarea class="inp" id="d-texto" rows="12" placeholder="Pegá acá el contenido"></textarea></label>
        <p class="note" id="d-info">Se parte en pedazos para buscar rápido. Para un PDF, copiá el texto y pegalo acá.</p>
        <div style="display:flex;gap:8px"><button class="btn pri" data-ag="doc-cargar">Cargar</button><button class="btn" data-act="cerrar">Cancelar</button></div></div>`;
    document.body.classList.add('open');
    $('#d-archivo').onchange = async ev => { const f = ev.target.files[0]; if (!f) return; if (f.size > 2e6) return toast('El archivo es muy grande (máximo 2 MB)');
      let t = await f.text(); if (/\.html?$/i.test(f.name)) t = new DOMParser().parseFromString(t, 'text/html').body.innerText;
      $('#d-texto').value = t; if (!$('#d-titulo').value) $('#d-titulo').value = f.name.replace(/\.[^.]+$/, ''); $('#d-titulo').dataset.origen = f.name; info(); };
    const info = () => { const n = partir($('#d-texto').value).length; $('#d-info').textContent = n ? `${$('#d-texto').value.length.toLocaleString('es-UY')} letras · ${n} parte${n > 1 ? 's' : ''}${n > 400 ? ' · es demasiado largo (máximo 400 partes)' : ''}` : 'Se parte en pedazos para buscar rápido. Para un PDF, copiá el texto y pegalo acá.'; };
    $('#d-texto').oninput = info;
  }
  async function docCargar(btn) {
    const titulo = $('#d-titulo').value.trim(), partes = partir($('#d-texto').value);
    if (!titulo || !partes.length) return toast('Falta el título o el texto');
    if (partes.length > 400) return toast('Es demasiado largo: dividilo en varios documentos');
    btn.disabled = true;
    const { error } = await sb.rpc('auto_doc_cargar', { agente: A.a.id, titulo, origen: $('#d-titulo').dataset.origen || 'Pegado', partes });
    btn.disabled = false;
    if (error) return toast('No se pudo cargar el documento');
    document.body.classList.remove('open'); toast('Documento cargado'); await abrir(A.a.id);
  }

  // ── Eventos ──
  const ruta = (o, path) => path.split('.').reduce((x, k, i, arr) => i === arr.length - 1 ? x : (x[k] ??= /^\d+$/.test(arr[i + 1]) ? [] : {}), o);
  document.addEventListener('input', ev => {
    const el = ev.target;
    if (el.dataset.agbuscar !== undefined) { A.buscar = el.value; const pos = el.selectionStart; pintarCuerpo(); const n = $('[data-agbuscar]'); n.focus(); n.setSelectionRange(pos, pos); return; }
    if (!el.dataset.c || !A.a) return;
    if (el.dataset.c === '__verPruebas') { A.verPruebas = el.checked; return pintarCuerpo(); }
    const raiz = el.dataset.raiz ? A.e : A.e.config, k = el.dataset.c.split('.').pop(), o = ruta(raiz, el.dataset.c);
    o[k] = el.dataset.tipo === 'bool' ? el.checked : el.dataset.tipo === 'num' ? (el.value === '' ? 0 : Number(el.value)) : el.value;
    if (el.dataset.c === 'instrucciones') $('#cl').textContent = el.value.length.toLocaleString('es-UY') + ' letras';
    if (el.type === 'range') $('#temp-l').textContent = 'Cómo piensa: ' + temp(o[k]);
    if (/\.(on|fuente|crear)$/.test(el.dataset.c)) pintarCuerpo();
    pintarCabeza();
  });
  document.addEventListener('change', ev => {
    const el = ev.target;
    if (el.dataset.agsel === 'mod-suma' && el.value) { A.e.config.modelos.push(el.value); pintarCuerpo(); pintarCabeza(); }
  });
  document.addEventListener('submit', ev => { if (ev.target.id !== 'chat-form') return; ev.preventDefault(); const t = $('#chat-txt'); const v = t.value.trim(); t.value = ''; mandar(v); });
  document.addEventListener('keydown', ev => {
    if (ev.target.id === 'chat-txt' && ev.key === 'Enter' && !ev.shiftKey) { ev.preventDefault(); $('#chat-form').requestSubmit(); }
    if ((ev.metaKey || ev.ctrlKey) && ev.key === 's' && A.a && sucio()) { ev.preventDefault(); guardar(); }
  });
  document.addEventListener('click', async ev => {
    const tb = ev.target.closest('[data-agtab]'); if (tb) { A.tab = tb.dataset.agtab; pintarCuerpo(); if (A.tab === 'probar') pintarChat(); return; }
    const t = ev.target.closest('[data-ag]'); if (!t) return;
    const a = t.dataset.ag, c = A.e?.config;
    if (a === 'crear') return crear(t);
    if (a === 'guardar') return guardar();
    if (a === 'prender') { const { error } = await sb.rpc('auto_agente_prender', { agente: A.a.id, prender: !A.a.prendido }); if (error) return toast('No se pudo cambiar'); A.a.prendido = !A.a.prendido; pintarCabeza(); toast(A.a.prendido ? 'Agente prendido' : 'Agente apagado: los flujos siguen, pero él no contesta'); return cargar(true); }
    if (a === 'mod') { const i = +t.dataset.i, d = +t.dataset.d, L = c.modelos; if (d) [L[i], L[i + d]] = [L[i + d], L[i]]; else L.splice(i, 1); pintarCuerpo(); return pintarCabeza(); }
    if (a === 'prueba-mas') { c.pruebas.push({ mensaje: '', contesta: 'si' }); pintarCuerpo(); pintarCabeza(); return document.querySelector(`[data-c="pruebas.${c.pruebas.length - 1}.mensaje"]`)?.focus(); }
    if (a === 'prueba-x') { c.pruebas.splice(+t.dataset.i, 1); A.res = {}; pintarCuerpo(); return pintarCabeza(); }
    if (/^mcp-/.test(a)) return Con.agenteMCP(a, +t.dataset.i, A, () => { if (A.a && A.tab === 'herramientas') pintarCuerpo(); pintarCabeza(); });
    if (a === 'probar-todo') return probarTodo();
    if (a === 'volver-v') { if (sucio()) return toast('Primero guardá o descartá los cambios');
      return confirmar(`Volver a la versión ${t.dataset.n}`, `El agente queda como estaba en la versión ${t.dataset.n}, guardado como versión ${A.a.version + 1}.`, 'Volver', async () => {
        const { error } = await sb.rpc('auto_agente_volver', { agente: A.a.id, numero: +t.dataset.n, base: A.a.version }); if (error) { toast('No se pudo volver'); return false; }
        A.base = null; await abrir(A.a.id); toast('Listo'); }); }
    if (a === 'olvidar-prueba') { await sb.rpc('auto_memoria_borrar', { agente: A.a.id, contacto: 'prueba' }); A.charla = []; pintarChat(); return toast('Charla de prueba borrada: arranca de cero'); }
    if (a === 'persona') return persona(t.dataset.id);
    if (a === 'hecho-mas') { t.insertAdjacentHTML('beforebegin', persona.fila()); return t.previousElementSibling.querySelector('input').focus(); }
    if (a === 'hecho-x') return t.closest('.par').remove();
    if (a === 'persona-guardar') { const hechos = [...document.querySelectorAll('[data-hecho]')].map(i => i.value.trim()).filter(Boolean).map(x => ({ t: x, c: new Date().toISOString() }));
      const { error } = await sb.rpc('auto_memoria_poner', { agente: A.a.id, contacto: t.dataset.id, nombre: $('#p-nombre').value.trim(), hechos }); if (error) return toast('No se pudo guardar');
      document.body.classList.remove('open'); toast('Memoria corregida'); return abrir(A.a.id); }
    if (a === 'persona-olvidar') return confirmar('Olvidar a esta persona', 'El agente borra todo lo que sabe de ella y la charla guardada. No se puede deshacer.', 'Olvidar', async () => {
      const { error } = await sb.rpc('auto_memoria_borrar', { agente: A.a.id, contacto: t.dataset.id }); if (error) { toast('No se pudo'); return false; } toast('Olvidada'); await abrir(A.a.id); });
    if (a === 'doc-nuevo') return docNuevo();
    if (a === 'doc-cargar') return docCargar(t);
    if (a === 'doc-borrar') return confirmar('Borrar documento', 'El agente deja de usarlo enseguida. No se puede deshacer.', 'Borrar', async () => {
      const { error } = await sb.rpc('auto_doc_borrar', { documento: +t.dataset.id }); if (error) { toast('No se pudo'); return false; } toast('Documento borrado'); await abrir(A.a.id); });
  });
  addEventListener('beforeunload', ev => { if (A.a && sucio()) { ev.preventDefault(); ev.returnValue = ''; } });
  // se registra antes que el de index.html: si no querés perder los cambios, frena la navegación ahí mismo
  addEventListener('hashchange', ev => { if (A.a && sucio() && !location.hash.includes(A.a.id) && !confirm('Tenés cambios sin guardar en el agente. ¿Salir igual?')) { ev.stopImmediatePropagation(); location.hash = 'agente=' + A.a.id; } });

  return { lista, abrir, cerrar, abierto, refrescar, sucio };
})();

// ── Conexiones: las claves de cada empresa. Se cargan cifradas desde el navegador, se prueban solas y avisan cuando dejan de andar ──
const Cx = (() => {
  let C = null, mirando = null; const DE_UNITY = ['entrada', 'evolution'];   // las carga Unity Tech: abren sus servidores
  const BASE = [
    { k: 'anthropic', t: 'Claude (Anthropic)', d: 'Para los agentes con Claude y para «Escribir con IA».', url: 'https://console.anthropic.com/settings/keys', b: 'ia.agente' },
    { k: 'groq', t: 'Groq', d: 'IA rápida y barata, y pasar audios a texto.', url: 'https://console.groq.com/keys', b: 'ia.pensar' },
    { k: 'gemini', t: 'Gemini (Google)', d: 'IA de respaldo.', url: 'https://aistudio.google.com/apikey', b: 'ia.pensar' },
    { k: 'evolution', t: 'WhatsApp (Evolution)', d: 'Leer charlas y mandar mensajes desde los números conectados.', b: 'whatsapp.entra' },
    { k: 'entrada', t: 'Olumi', d: 'Consultar quién escribe y crear pedidos.', b: 'olumi.crear' },
    { k: 'correo', t: 'Correo', d: 'La clave de la casilla: con ella los flujos leen y mandan correos.', b: 'correo.entra' }];
  // Instagram, listo para conectar (solo con «Probar lo nuevo»): falta la cuenta de Meta del negocio.
  const IG = [
      { k: 'instagram', t: 'Instagram (Meta)', d: 'Contestar los mensajes directos de la cuenta del negocio. Es el token de la cuenta («API de Instagram con inicio de sesión de Instagram»). Falta abrir la cuenta de Meta.', url: 'https://developers.facebook.com/apps/', b: 'instagram.responder' },
      { k: 'instagram_secreto', t: 'Instagram · secreto de la app', d: 'Para comprobar que los mensajes que llegan son de Meta. Sin él, «Llega un mensaje de Instagram» no toma nada.', url: 'https://developers.facebook.com/apps/', b: 'instagram.entra' }];
  // las fijas, las que piden los módulos propios y cualquier otra que ya esté cargada
  const lista = org => { const mods = [...new Set((S.d?.modulos || []).map(m => m.conexion).filter(Boolean))], BASE2 = [...BASE, ...(typeof Nuevo === 'object' && Nuevo.on ? [...CUENTAS(), ...IG] : [])];
    const L = [...BASE2, ...mods.filter(k => !BASE2.some(b => b.k === k)).map(k => ({ k, t: k, d: 'La usan los módulos: ' + S.d.modulos.filter(m => m.conexion === k).map(m => m.titulo).join(', ') + '.', b: 'web.pedido' }))];
    return [...L, ...(C?.claves || []).filter(c => c.org === org && !L.some(l => l.k === c.nombre)).map(c => Con.on && Con.provDe(c.nombre) ? { k: c.nombre, t: `${Con.PROV[Con.provDe(c.nombre)].t} · ${c.nombre.split('_').slice(1).join(' ')}`, d: Con.PROV[Con.provDe(c.nombre)].d, b: 'correo.enviar' } : ({ k: c.nombre, t: c.nombre, d: 'Clave cargada a mano, para un «Pedido web» o un correo.', b: 'web.pedido' }))]; };
  async function cargar() { const { data } = await sb.rpc('auto_conexiones'); if (data) C = data; }
  const nombres = org => (C?.claves || []).filter(c => c.org === org).map(c => c.nombre), cuenta = (org, k) => { const c = C?.claves.find(x => x.org === org && x.nombre === k); return c?.ok && /@/.test(c.detalle || '') ? c.detalle : ''; };
  const CUENTAS = () => (typeof Con === 'object' && Con.on ? Object.entries(Con.PROV).map(([k, P]) => ({ k, t: P.t, d: P.d + ' Entrás con tu cuenta, sin claves.', b: k === 'google' ? 'hoja.sumar' : 'correo.enviar' })) : []);
  const listo = () => !!C, tiene = (org, k) => !!C?.claves.some(c => c.org === org && c.nombre === k);
  // después de cargar o probar una clave se mira cada 2 s hasta que el motor deje el resultado (como mucho 30 s)
  function mirar(org, k) { clearInterval(mirando); const t0 = Date.now(), antes = C?.claves.find(c => c.org === org && c.nombre === k)?.probada;
    mirando = setInterval(async () => { await cargar(); const c = C?.claves.find(x => x.org === org && x.nombre === k);
      if ((c?.probada && c.probada !== antes) || Date.now() - t0 > 30e3) { clearInterval(mirando); mirando = null; window.cargar(true); }
      if (S.vista === 'conexiones' && !document.body.classList.contains('open')) dibujar(); }, 2000); }
  function vista() {
    if (!C) return titulo('Conexiones', '') + '<div class="empty">Cargando…</div>';
    const x25519 = !!globalThis.crypto?.subtle;
    return titulo('Conexiones', 'Las claves de cada empresa. Se cifran en este navegador con la llave del motor antes de salir: ni la base ni esta página las pueden volver a leer, solo el motor. Se prueban solas al cargarlas y una vez por día; si una deja de andar, llega un aviso por WhatsApp.')
      + `${!C.publica && Emp.unity() ? `<div class="aviso" style="margin-bottom:16px">${icon('alerta')}<span>Para cargar claves desde acá, el motor tiene que estar instalado: él da la llave con la que se cifran. Mientras tanto se ve qué hay cargado.</span></div>` : ''}
      ${Emp.unity() ? Con.apps() : ''}${S.d.empresas.map(e => `<h2 class="sec" style="margin-top:22px">${esc(e.nombre)}<span class="der" style="display:flex;gap:6px">${Emp.on ? `<a class="btn chico" href="#empresa=${e.id}">${icon('ajustes')}Equipo y variables</a>` : ''}${C.publica && x25519 && Emp.nivel(e.id) >= 3 ? `<button class="btn chico" data-cx="otra" data-org="${e.id}">${icon('mas')}Otra conexión</button>` : ''}</span></h2><div class="log">${lista(e.id).map(l => { const nivel = Emp.nivel(e.id), pone = nivel >= (DE_UNITY.includes(l.k) ? 4 : 3), c = C.claves.find(x => x.org === e.id && x.nombre === l.k);
        const col = !c ? 'var(--muted)' : c.ok === false ? 'var(--deny)' : c.ok ? 'var(--pass)' : 'var(--warn)';
        const res = !c ? 'Sin cargar' : c.ok === false ? 'No anda: ' + (c.detalle || 'sin detalle') : c.ok ? `Anda${c.detalle ? ' · ' + c.detalle : ''} · probada ${hace(c.probada)}` : vivo() ? 'Probando…' : 'Cargada. Se prueba cuando el motor esté en línea.';
        return `<div class="cx"><span class="teja" style="--g:${c ? col : colorDe(l.b)}">${glifo(bloque(l.b).icono)}</span><span><b>${esc(l.t)}</b><span class="d">${esc(l.d)}</span><span class="res" style="--c:${col}">${esc(res)}</span>${c && Con.on ? Con.enlaces(Con.usa(e.id, l.k)) : ''}</span>
          <span class="acts" style="align-items:center">${c && vivo() && nivel >= 2 ? `<button class="btn chico" data-cx="probar" data-org="${e.id}" data-k="${esc(l.k)}">Probar</button>` : ''}
          ${!pone ? (c ? '' : DE_UNITY.includes(l.k) ? '<span class="note">La carga Unity Tech</span>' : '') : Con.on && Con.provDe(l.k) ? `${c && l.k === Con.provDe(l.k) ? `<button class="round sm" data-con="otra-cuenta" data-org="${e.id}" data-p="${esc(l.k)}" aria-label="Sumar otra cuenta de ${esc(l.t)}" title="Sumar otra cuenta">${icon('mas')}</button>` : ''}<button class="btn chico" data-con="entrar" data-org="${e.id}" data-k="${esc(l.k)}">${c ? 'Volver a entrar' : 'Entrar con ' + esc(l.t)}</button>` : C.publica && x25519 ? `<button class="btn chico" data-cx="poner" data-org="${e.id}" data-k="${esc(l.k)}">${c ? 'Cambiar' : 'Cargar'}</button>` : ''}${c && pone ? `<button class="round sm" data-cx="quitar" data-org="${e.id}" data-k="${esc(l.k)}" aria-label="Quitar ${esc(l.t)}">${icon('x')}</button>` : ''}</span></div>`; }).join('')}</div>`).join('')}`;
  }
  const b64 = b => btoa(String.fromCharCode(...new Uint8Array(b)));
  async function cifrar(valor) {
    const sub = crypto.subtle, pub = await sub.importKey('raw', Uint8Array.from(atob(C.publica), ch => ch.charCodeAt(0)), { name: 'X25519' }, false, []);
    const e = await sub.generateKey({ name: 'X25519' }, true, ['deriveBits']), s = await sub.deriveBits({ name: 'X25519', public: pub }, e.privateKey, 256);
    const k = await sub.deriveKey({ name: 'HKDF', hash: 'SHA-256', salt: new Uint8Array(), info: new TextEncoder().encode('girvo-clave') }, await sub.importKey('raw', s, 'HKDF', false, ['deriveKey']), { name: 'AES-GCM', length: 256 }, false, ['encrypt']);
    const iv = crypto.getRandomValues(new Uint8Array(12)), c = await sub.encrypt({ name: 'AES-GCM', iv }, k, new TextEncoder().encode(valor));
    return 'v2:' + btoa(JSON.stringify({ e: b64(await sub.exportKey('raw', e.publicKey)), i: b64(iv), c: b64(c) }));
  }
  document.addEventListener('click', async ev => {
    const t = ev.target.closest('[data-cx]'); if (!t) return;
    const org = t.dataset.org, otra = t.dataset.cx === 'otra', l = otra ? { k: '', t: 'Otra conexión', d: 'Una clave con el nombre que elijas, para usarla en un «Pedido web», un módulo o un correo.' } : lista(org).find(x => x.k === t.dataset.k), emp = S.d.empresas.find(e => e.id === org)?.nombre;
    if (t.dataset.cx === 'probar') { t.disabled = true; t.textContent = 'Probando…'; const { data, error } = await sb.rpc('auto_clave_probar', { org, nombre: l.k }); if (error || !data) { toast('No se pudo pedir la prueba'); return dibujar(); } return mirar(org, l.k); }
    if (t.dataset.cx === 'quitar') return confirmar(`Quitar ${l.t}`, `Lo que use esta conexión en ${esc(emp)} deja de andar hasta que se cargue otra clave.${Con.aviso(Con.on && Con.usa(org, l.k))}`, 'Quitar', async () => {
      const { error } = await sb.rpc('auto_clave_borrar', { org, nombre: l.k }); if (error) { toast('No se pudo'); return false; } await cargar(); dibujar(); toast('Conexión quitada'); });
    confirmar(`${l.t} · ${emp}`, `${esc(l.d)}${l.url ? ` La clave se crea en <a href="${l.url}" target="_blank" rel="noopener">${new URL(l.url).host}</a>.` : ''}`, 'Guardar cifrada', async () => {
      const v = $('#cx-valor').value.trim(), k = otra ? $('#cx-nombre').value.trim().toLowerCase() : l.k;
      if (!/^[a-z0-9_-]{2,30}$/.test(k)) { toast('El nombre va en minúsculas, sin espacios (letras, números, guion)'); return false; }
      if (v.length < 6) { toast('Esa clave es muy corta'); return false; }
      let cif; try { cif = await cifrar(v); } catch { toast('Este navegador no puede cifrar la clave: usá Chrome o Safari actualizados'); return false; }
      $('#cx-valor').value = '';
      const { error } = await sb.rpc('auto_clave_poner', { org, nombre: k, cifrada: cif }); if (error) { toast('No se pudo guardar'); return false; }
      await cargar(); dibujar(); toast(vivo() ? 'Clave guardada cifrada: el motor la está probando' : 'Clave guardada cifrada'); if (vivo()) mirar(org, k);
    }, `${otra ? '<label>Nombre (el que vas a escribir en «Conexión» del paso)<input class="inp" id="cx-nombre" maxlength="30" placeholder="Ej. hubspot" autocomplete="off" spellcheck="false"></label>' : ''}
      <label>Clave<input class="inp" id="cx-valor" type="password" autocomplete="off" spellcheck="false" placeholder="Pegá la clave acá"></label><p class="note">Se cifra antes de salir de este navegador. Nadie la va a poder ver, ni siquiera desde esta página.</p>`);
  });
  return { cargar, vista, listo, tiene, nombres, cuenta, cifrar, app: p => C?.apps?.[p] || '' };
})();

// ── Módulos propios: integraciones que se arman acá, sin código, y aparecen en la paleta de todos los flujos ──
const Md = (() => {
  const ICONOS = ['modulo', 'web', 'enviar', 'olumi', 'buscar', 'datos', 'aviso', 'charla', 'agente'];
  function alCatalogo() {
    for (const k of Object.keys(S.cat.bloques)) if (S.cat.bloques[k].modulo) delete S.cat.bloques[k];
    for (const m of S.d?.modulos || []) S.cat.bloques['mod.' + m.slug] = { titulo: m.titulo, categoria: 'hacer', icono: S.cat.iconos[m.icono] ? m.icono : 'modulo', salidas: ['sigue'], modulo: true, grupo: 'modulos', da: [m.guardar_en || m.slug],
      ayuda: (m.ayuda || 'Módulo propio.') + ` La respuesta queda en {{${m.guardar_en || m.slug}}}.`, campos: (m.campos || []).map(c => ({ ...c, d: c.d ?? (c.t === 'si_no' ? false : c.t === 'numero' ? 0 : '') })) };
  }
  const puede = m => (m.org_id ? Emp.nivel(m.org_id) >= 2 : Emp.unity());
  function lista() {
    const ms = S.d.modulos || [];
    return titulo('Módulos', 'Un módulo conecta Girvo con otro sistema (un CRM, una planilla, un sistema de alarmas) sin escribir código: le decís a qué dirección llamar y qué campos pide. Aparece en la paleta de todos los flujos, lo pueden usar los agentes como herramienta, y cada empresa usa su propia clave.', Emp.mias(2).length ? `<button class="btn pri" data-md="editar">${icon('mas')}Nuevo módulo</button>` : '') + `
      <div class="list">${ms.length ? ms.map(m => `<div class="item"><div><h3>${puede(m) ? `<button data-md="editar" data-id="${m.id}">${esc(m.titulo)}</button>` : esc(m.titulo)}</h3>
          <div class="meta"><span>${esc(m.pedido?.metodo)} ${esc((m.pedido?.url || '').replace(/^https:\/\//, '').split('/')[0])}</span><span>${(m.campos || []).length} campo${(m.campos || []).length === 1 ? '' : 's'}</span>${m.conexion ? `<span>Clave: ${esc(m.conexion)}</span>` : ''}<span>versión ${m.version}</span>${m.org_id && S.d.empresas.length > 1 ? `<span>Solo ${esc(S.d.empresas.find(e => e.id === m.org_id)?.nombre || 'una empresa')}</span>` : ''}</div>
          ${m.ayuda ? `<p class="note" style="margin:6px 0 0">${esc(m.ayuda)}</p>` : ''}${Con.on ? Con.enlaces(Con.usaModulo(m.slug)) : ''}</div>
        <div class="acts">${puede(m) ? `<button class="btn" data-md="editar" data-id="${m.id}">Editar</button>` : '<span class="note">De Unity Tech</span>'}</div></div>`).join('')
        : '<div class="item"><p class="note">Todavía no hay módulos. Ejemplo: «Crear contacto en HubSpot», «Agregar fila en una planilla» o «Consultar el estado de una alarma».</p></div>'}</div>`;
  }
  const campoFila = (c = { k: '', l: '', t: 'texto', d: '' }) => `<div class="md-campo"><input class="inp" data-mc="l" value="${esc(c.l)}" placeholder="Etiqueta (ej. Correo)"><input class="inp" data-mc="k" value="${esc(c.k)}" placeholder="nombre (ej. correo)">
    <select class="inp" data-mc="t">${[['texto', 'Texto'], ['largo', 'Texto largo'], ['numero', 'Número'], ['si_no', 'Sí / no']].map(([v, t]) => `<option value="${v}" ${c.t === v ? 'selected' : ''}>${t}</option>`).join('')}</select>
    <input class="inp" data-mc="d" value="${esc(c.d ?? '')}" placeholder="Por defecto (ej. {{aviso.email}})"><button type="button" class="round sm" data-md="campo-x" aria-label="Quitar campo">${icon('x')}</button></div>`;
  const parFila = ([a, b] = ['', '']) => `<div class="par"><input class="inp" data-cab="0" value="${esc(a)}" placeholder="Nombre"><input class="inp" data-cab="1" value="${esc(b)}" placeholder="Valor"><button type="button" data-md="cab-x" aria-label="Quitar">${icon('x')}</button></div>`;
  const slug = t => t.toLowerCase().normalize('NFD').replace(/[^a-z]/g, '').slice(0, 30);
  function editar(id) {
    const m = (S.d.modulos || []).find(x => x.id === id && puede(x)) || { titulo: '', slug: '', ayuda: '', icono: 'modulo', campos: [], pedido: { metodo: 'POST', url: 'https://', cabeceras: {}, cuerpo: '' }, conexion: '', guardar_en: '' }, p = m.pedido || {};
    $('#sheet').innerHTML = `<div class="sheet-head"><h2>${id ? esc(m.titulo) : 'Nuevo módulo'}</h2><button class="round" data-act="cerrar" aria-label="Cerrar">${icon('cerrar')}</button></div>
      <div class="sheet-body" id="md-form">
        ${!id && S.yo?.nueva && !(Emp.mias(2).length === 1 && !Emp.unity()) ? `<label>Para quién<select class="inp" id="md-org">${Emp.unity() ? '<option value="">Todas las empresas</option>' : ''}${Emp.mias(2).map(e => `<option value="${e.id}">Solo ${esc(e.nombre)}</option>`).join('')}</select></label>` : ''}
        <label>Título · lo que se ve en la paleta<input class="inp" id="md-titulo" maxlength="60" value="${esc(m.titulo)}" placeholder="Ej. HubSpot · crear contacto"></label>
        <label>Nombre corto · no cambia nunca${id ? '' : ', solo letras'}<input class="inp" id="md-slug" maxlength="30" value="${esc(m.slug)}" ${id ? 'disabled' : ''} placeholder="ej. hubspot"></label>
        <label>Para qué sirve<input class="inp" id="md-ayuda" maxlength="600" value="${esc(m.ayuda)}"></label>
        <div class="campo"><span>Ícono</span><div class="iconos">${ICONOS.map(i => `<label class="ico"><input type="radio" name="md-icono" value="${i}" ${m.icono === i ? 'checked' : ''}><span>${glifo(i)}</span></label>`).join('')}</div></div>
        <div class="campo"><span>Campos · lo que se completa en cada paso (se usan con {{nombre}})</span><div id="md-campos" class="pares">${(m.campos || []).map(campoFila).join('')}</div>
          <button type="button" class="btn chico" data-md="campo-mas" style="justify-self:start">${icon('mas')}Sumar campo</button></div>
        <div class="fila3"><label class="campo"><span>Método</span><select class="inp" id="md-metodo">${['GET', 'POST', 'PUT', 'PATCH', 'DELETE'].map(x => `<option ${p.metodo === x ? 'selected' : ''}>${x}</option>`).join('')}</select></label>
          <label class="campo" style="grid-column:span 2"><span>Dirección</span><input class="inp" id="md-url" value="${esc(p.url || 'https://')}" placeholder="https://api.ejemplo.com/v1/contactos"></label></div>
        <div class="campo"><span>Cabeceras</span><div id="md-cab" class="pares">${Object.entries(p.cabeceras || {}).map(parFila).join('')}</div><button type="button" class="btn chico" data-md="cab-mas" style="justify-self:start">${icon('mas')}Sumar cabecera</button></div>
        <label>Cuerpo (JSON) · usá {{campo|json}} para meter un texto entre comillas<textarea class="inp" id="md-cuerpo" rows="5" placeholder='{"email": {{correo|json}}}'>${esc(p.cuerpo || '')}</textarea></label>
        <div class="fila3"><label class="campo"><span>Conexión (clave de cada empresa)</span><input class="inp" id="md-conexion" maxlength="30" value="${esc(m.conexion)}" placeholder="ej. hubspot"></label>
          <label class="campo"><span>Va en la cabecera</span><input class="inp" id="md-authc" value="${esc(p.auth_cabecera || 'authorization')}"></label>
          <label class="campo"><span>Antes de la clave</span><input class="inp" id="md-authp" value="${esc(p.auth_prefijo ?? 'Bearer ')}"></label></div>
        <label>Guardar la respuesta como<input class="inp" id="md-guardar" maxlength="40" value="${esc(m.guardar_en)}" placeholder="${esc(m.slug || 'nombre corto')}"></label>
        <p class="note">La clave se carga en Conexiones para cada empresa; nunca va escrita acá. El módulo nunca llama a direcciones internas del servidor. En modo prueba solo se hacen los GET.</p>
        <div style="display:flex;gap:8px;flex-wrap:wrap"><button class="btn pri" data-md="guardar" data-id="${id || ''}" data-v="${m.version || 0}">Guardar</button>${id ? `<button class="btn peligro" data-md="borrar" data-id="${id}">Borrar</button>` : ''}</div></div>`;
    document.body.classList.add('open');
    if (!id) $('#md-titulo').oninput = e => { $('#md-slug').value = slug(e.target.value.split(/[·:-]/)[0]); };
  }
  async function guardar(t) {
    const campos = [...document.querySelectorAll('.md-campo')].map(r => Object.fromEntries([...r.querySelectorAll('[data-mc]')].map(i => [i.dataset.mc, i.value.trim()]))).filter(c => c.k || c.l)
      .map(c => ({ ...c, d: c.t === 'si_no' ? c.d === 'true' || c.d === 'sí' : c.t === 'numero' ? Number(c.d) || 0 : c.d }));
    const datos = { ...(t.dataset.id ? {} : { org: $('#md-org') ? $('#md-org').value : Emp.unity() ? '' : Emp.mias(2)[0]?.id }), titulo: $('#md-titulo').value.trim(), slug: $('#md-slug').value.trim(), ayuda: $('#md-ayuda').value.trim(), icono: document.querySelector('[name=md-icono]:checked')?.value || 'modulo', campos,
      pedido: { metodo: $('#md-metodo').value, url: $('#md-url').value.trim(), cuerpo: $('#md-cuerpo').value, auth_cabecera: $('#md-authc').value.trim() || 'authorization', auth_prefijo: $('#md-authp').value,
        cabeceras: Object.fromEntries([...document.querySelectorAll('#md-cab .par')].map(r => [r.children[0].value.trim(), r.children[1].value]).filter(([k]) => k)) },
      conexion: $('#md-conexion').value.trim(), guardar_en: $('#md-guardar').value.trim() };
    t.disabled = true;
    const { error } = await sb.rpc('auto_modulo_guardar', { modulo: t.dataset.id || null, datos, base: +t.dataset.v });
    t.disabled = false;
    if (error) return toast(/otro_cambio/.test(error.message) ? 'Alguien lo cambió mientras tanto: recargá' : error.message.replace(/.*modulo_invalido:\s*/, '') || 'No se pudo guardar');
    document.body.classList.remove('open'); toast('Módulo guardado: ya está en la paleta de los flujos'); await cargar(true);
  }
  document.addEventListener('click', async ev => {
    const t = ev.target.closest('[data-md]'); if (!t) return;
    const a = t.dataset.md;
    if (a === 'editar') editar(t.dataset.id);
    if (a === 'campo-mas') $('#md-campos').insertAdjacentHTML('beforeend', campoFila());
    if (a === 'campo-x' || a === 'cab-x') t.closest('.md-campo,.par').remove();
    if (a === 'cab-mas') $('#md-cab').insertAdjacentHTML('beforeend', parFila());
    if (a === 'guardar') guardar(t);
    if (a === 'borrar') confirmar('Borrar módulo', 'Desaparece de la paleta. Si algún flujo lo usa, no se puede borrar.', 'Borrar', async () => {
      const { error } = await sb.rpc('auto_modulo_borrar', { modulo: t.dataset.id }); if (error) { toast(/en_uso/.test(error.message) ? 'Hay flujos que lo usan: sacalo de esos flujos primero' : 'No se pudo borrar'); return false; }
      toast('Módulo borrado'); await cargar(true); });
  });
  return { lista, alCatalogo };
})();
