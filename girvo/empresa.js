// Girvo · la empresa: quién entra y qué puede, sus variables, sus tablas de datos y los campos del editor que las usan (22/12).
// Los niveles los decide la base (auto_nivel): acá solo se esconde lo que a cada uno no le va a dejar hacer.
const Emp = (() => {
  const on = typeof Nuevo === 'object' && Nuevo.on, NIVEL = ['No entra', 'Mira', 'Arma', 'Administra', 'Unity Tech'], DICE = ['', 've los flujos y lo que hicieron', 'arma y prueba flujos y agentes, y aprueba', 'además prende, pone a funcionar, carga claves y maneja el equipo'];
  Object.assign(PIX, {
    formulario: ['.##########.', '############', '##......####', '############', '##........##', '##........##', '############', '##....######', '############', '.##########.', '............'],
    lista: ['##.#########', '##.#########', '............', '##.#######..', '##.#######..', '............', '##.#########', '##.#########', '............', '##.#####....', '##.#####....'],
    tabla: ['############', '############', '###.####.###', '###.####.###', '............', '###.####.###', '###.####.###', '............', '###.####.###', '###.####.###', '............'],
  });
  const nivel = org => (S.yo?.nueva ? S.d?.empresas.find(e => e.id === org)?.nivel ?? 0 : 4);
  const mias = n => (S.d?.empresas || []).filter(e => nivel(e.id) >= n), unity = () => S.yo?.nivel === 4;
  const boton = (t, act, ic = 'mas', cl = 'pri') => `<button class="btn ${cl}" data-emp="${act}">${icon(ic)}${t}</button>`;

  // ── Datos: las tablas de cada empresa y, para Unity Tech, la base del servidor ──
  const D = { L: null, t: null, F: null, desde: 0, q: '', base: false, reloj: 0 };
  const tablasDe = org => (D.L || []).filter(t => t.org === org), laTabla = () => D.L?.find(t => t.id === D.t);
  async function cargar() { if (!on || !S.yo?.nueva) { D.L = []; return; } const { data } = await sb.rpc('auto_tablas_ver'); D.L = data || []; }
  function vista() {
    const seg = unity() ? `<span class="seg" role="tablist" style="margin-bottom:16px"><button data-emp="ver" data-b="" role="tab" aria-pressed="${!D.base}">Tablas de las empresas</button><button data-emp="ver" data-b="1" role="tab" aria-pressed="${D.base}">Base del servidor</button></span>` : '';
    if (D.base) return Base.vista().replace('</header>', '</header>' + seg);
    return titulo('Datos', 'Tablas propias de la empresa: clientes, turnos, pedidos, precios. Los flujos las leen y las completan; vos las ves y las cambiás acá, como una planilla.', mias(2).length && S.yo?.nueva ? boton('Nueva tabla', 'tabla-nueva') : '') + seg
      + (S.yo?.nueva ? '<div id="datos-c"><div class="empty">Cargando…</div></div>' : `<div class="aviso">${icon('alerta')}<span>Las tablas empiezan a andar cuando se instale el motor 0.8 en el servidor.</span></div>`);
  }
  async function entrar() { if (D.base) return Base.cargar(); await cargar(); if (D.t && !laTabla()) D.t = null; if (!D.t && D.L.length && (D.L.length === 1 || !matchMedia('(max-width:860px)').matches)) D.t = D.L[0].id; pintar(); if (D.t) filas(); }
  async function filas() { const { data, error } = await sb.rpc('auto_tabla_filas', { tabla: D.t, buscar: D.q, desde: D.desde, limite: 50 }); if (error) return toast('No se pudo leer la tabla'); D.F = data; pintar(); }
  function pintar() {
    const box = $('#datos-c'); if (!box || !D.L) return;
    const t = laTabla(), n = t ? nivel(t.org) : 0, F = D.F, foco = document.activeElement?.id === 'dt-q', pos = foco ? document.activeElement.selectionStart : 0;
    if (!D.L.length) { box.innerHTML = `<div class="cuadro vacia">${icon('base')}<p style="margin:0"><b style="color:var(--fg)">Todavía no hay tablas.</b></p><p class="note">Creá una (por ejemplo «Clientes», con Nombre y Teléfono) o traé una planilla. Después la usás en los flujos con «Buscar en una tabla» y «Guardar en una tabla».</p></div>`; return; }
    box.innerHTML = `<div class="tablas"><nav aria-label="Tablas">${S.d.empresas.filter(e => tablasDe(e.id).length).map(e => `<h4>${esc(e.nombre)}</h4>${tablasDe(e.id).map(x => `<button data-emp="tabla" data-id="${x.id}" aria-current="${x.id === D.t}"><span>${esc(x.nombre)}</span><small>${Number(x.filas).toLocaleString('es-UY')}</small></button>`).join('')}`).join('')}</nav>
      <div>${!t ? '<div class="cuadro empty">Elegí una tabla.</div>' : `<div class="filtros"><b>${esc(t.nombre)}</b><span class="busca">${icon('lupa')}<input class="inp" id="dt-q" placeholder="Buscar en la tabla" value="${esc(D.q)}" aria-label="Buscar en la tabla"></span>
          ${n >= 2 ? `<button class="btn chico pri" data-emp="fila" data-id="">${icon('mas')}Sumar fila</button>` : ''}<button class="round sm" data-emp="tabla-menu" aria-label="Más opciones de la tabla" aria-haspopup="menu">${icon('puntos')}</button></div>
        ${!F ? '<div class="cuadro empty">Cargando…</div>' : F.filas.length ? `<div class="rejilla-w"><table class="rejilla"><thead><tr>${t.columnas.map(c => `<th>${esc(c)}</th>`).join('')}</tr></thead><tbody>${F.filas.map(f => `<tr ${n >= 2 ? `data-emp="fila" data-id="${f.id}" tabindex="0" class="toca"` : ''}>${t.columnas.map(c => `<td title="${esc(f.datos[c] ?? '')}">${esc(f.datos[c] ?? '')}</td>`).join('')}</tr>`).join('')}</tbody></table></div>
          <div class="filtros" style="justify-content:space-between;margin-top:12px"><span class="note">${Number(F.total).toLocaleString('es-UY')} fila${F.total === 1 ? '' : 's'}${F.total > 50 ? ` · de la ${D.desde + 1} a la ${Math.min(F.total, D.desde + 50)}` : ''}</span>${F.total > 50 ? `<span style="display:flex;gap:6px"><button class="btn chico" data-emp="pag" data-n="-50" ${D.desde ? '' : 'disabled'}>${icon('atras')}Anteriores</button><button class="btn chico" data-emp="pag" data-n="50" ${D.desde + 50 < F.total ? '' : 'disabled'}>Siguientes${icon('sig')}</button></span>` : ''}</div>`
          : `<div class="cuadro empty">${D.q ? 'Nada coincide con lo que buscás.' : 'La tabla está vacía. Sumá una fila, traé una planilla o dejá que la complete un flujo.'}</div>`}`}</div></div>`;
    if (foco) { $('#dt-q').focus(); $('#dt-q').setSelectionRange(pos, pos); }
  }
  const elegir = id => { Object.assign(D, { t: id, F: null, desde: 0, q: '' }); pintar(); filas(); };
  const malo = (e, otro) => toast(/tabla_invalida: /.test(e.message) ? 'No se guardó: ' + e.message.replace(/.*tabla_invalida: /, '') : /tabla_llena/.test(e.message) ? 'La tabla llegó a su límite de 50.000 filas (y hasta 5.000 por planilla)' : otro);
  function editarTabla(t) {
    const col = (c = '') => `<div class="par uno"><input class="inp" data-col="${esc(c)}" value="${esc(c)}" maxlength="40" placeholder="Nombre de la columna" aria-label="Columna"><button type="button" data-emp="col-x" aria-label="Quitar la columna">${icon('x')}</button></div>`;
    confirmar(t ? 'Nombre y columnas' : 'Nueva tabla', t ? 'Si le cambiás el nombre a una columna, los datos quedan. Si la sacás, se deja de ver. Revisá los flujos que la usan.' : 'Poné las columnas que necesites; después se pueden cambiar.', t ? 'Guardar' : 'Crear', async () => {
      const I = [...document.querySelectorAll('#tb-cols input')].map(i => [i.dataset.col, i.value.trim()]).filter(([, v]) => v), nombre = $('#tb-nombre').value.trim();
      if (!nombre || !I.length) { toast('Falta el nombre o alguna columna'); return false; }
      const { data, error } = await sb.rpc('auto_tabla_guardar', { tabla: t?.id || null, org: t?.org || $('#tb-org').value, nombre, columnas: I.map(x => x[1]), renombrar: Object.fromEntries(I.filter(([a, b]) => a && a !== b)) });
      if (error) { malo(error, 'No se pudo guardar'); return false; }
      await cargar(); elegir(data); toast(t ? 'Tabla guardada' : 'Tabla creada');
    }, `${t ? '' : `<label>Empresa<select class="inp" id="tb-org">${mias(2).map(e => `<option value="${e.id}">${esc(e.nombre)}</option>`).join('')}</select></label>`}<label>Nombre<input class="inp" id="tb-nombre" maxlength="60" value="${esc(t?.nombre || '')}" placeholder="Ej. Clientes"></label>
      <div class="campo"><span>Columnas</span><div class="pares" id="tb-cols">${(t?.columnas || ['Nombre', 'Teléfono']).map(col).join('')}<button type="button" class="btn chico" data-emp="col-mas" style="justify-self:start">${icon('mas')}Sumar columna</button></div></div>`);
    editarTabla.col = col;
  }
  function editarFila(id) {
    const t = laTabla(), f = D.F?.filas.find(x => String(x.id) === id);
    confirmar(f ? 'Cambiar la fila' : 'Sumar una fila', '', 'Guardar', async () => {
      const datos = Object.fromEntries([...document.querySelectorAll('#sheet [data-celda]')].map(i => [i.dataset.celda, i.value.trim()]).filter(([, v]) => v));
      const { error } = await sb.rpc('auto_tabla_fila', { tabla: t.id, fila: f ? f.id : null, datos }); if (error) { malo(error, 'No se pudo guardar'); return false; }
      await cargar(); await filas(); toast('Guardado');
    }, `${t.columnas.map(c => { const v = f?.datos[c] ?? ''; return `<label>${esc(c)}${v.length > 60 || v.includes('\n') ? `<textarea class="inp" rows="4" data-celda="${esc(c)}" maxlength="5000">${esc(v)}</textarea>` : `<input class="inp" data-celda="${esc(c)}" maxlength="5000" value="${esc(v)}">`}</label>`; }).join('')}${f ? `<button class="enlace" style="justify-self:start;color:var(--deny)" data-emp="fila-x" data-id="${f.id}">Borrar esta fila</button>` : ''}`);
  }
  // Traer una planilla CSV: las columnas que falten en la tabla se suman.
  async function traer(archivo) {
    const t = laTabla(); if (!archivo || !t) return; if (archivo.size > 4e6) return toast('La planilla pesa más de 4 MB: partila en dos');
    const { leerCSV } = await import('./csv.js?v=1'), b = new Uint8Array(await archivo.arrayBuffer()); let txt; try { txt = new TextDecoder('utf-8', { fatal: true }).decode(b); } catch { txt = new TextDecoder('windows-1252').decode(b); }   // Excel guarda en cualquiera de los dos
    const L = leerCSV(txt); if (!L.length) return toast('No encontré filas. Guardala como CSV, con los nombres de las columnas en el primer renglón.');
    const cols = Object.keys(L[0]).map(c => c.slice(0, 40)), faltan = cols.filter(c => !t.columnas.some(x => sinTildes(x) === sinTildes(c)));
    confirmar(`Traer ${L.length.toLocaleString('es-UY')} filas`, `Se suman a <b>${esc(t.nombre)}</b>. ${faltan.length ? `Se agregan estas columnas: ${faltan.map(esc).join(', ')}.` : 'Las columnas coinciden.'} Lo que ya estaba no se toca.`, 'Traer', async () => {
      const columnas = [...t.columnas, ...faltan]; if (faltan.length) { const { error } = await sb.rpc('auto_tabla_guardar', { tabla: t.id, org: t.org, nombre: t.nombre, columnas }); if (error) { malo(error, 'No se pudieron sumar las columnas'); return false; } }
      const nom = Object.fromEntries(cols.map(c => [c, columnas.find(x => sinTildes(x) === sinTildes(c))])), F = L.map(f => Object.fromEntries(Object.entries(f).map(([k, v]) => [nom[k.slice(0, 40)], v])));
      const { data, error } = await sb.rpc('auto_tabla_sumar', { tabla: t.id, filas: F }); if (error) { malo(error, 'No se pudo traer'); return false; }
      await cargar(); elegir(t.id); toast(`${data} filas traídas`);
    });
  }
  async function bajar() {
    const t = laTabla(), { data, error } = await sb.rpc('auto_tabla_filas', { tabla: t.id, limite: 5000 }); if (error) return toast('No se pudo bajar');
    const { armarCSV } = await import('./csv.js?v=1'), a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([armarCSV(t.columnas, data.filas.map(f => f.datos))], { type: 'text/csv' })); a.download = t.nombre + '.csv'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
    if (data.total > 5000) toast('Bajaron las 5.000 filas más nuevas');
  }

  // ── La empresa: acceso, equipo, topes, variables y quién hizo qué ──
  const E = { id: null, d: null, v: {} };
  async function abrir(id) {
    if (E.id !== id) Object.assign(E, { id, d: null, v: null }); dibujar(); if (!S.yo?.nueva) return;
    const [a, b] = await Promise.all([nivel(id) >= 3 ? sb.rpc('auto_equipo', { org: id }) : {}, sb.rpc('auto_variables', { org: id })]); if (b.error) return toast('No se pudo abrir la empresa');
    E.d = a.data || null; E.v = b.data || {}; if (S.vista === 'empresa' && E.id === id) dibujar();
  }
  function empresa() {
    const e = S.d.empresas.find(x => x.id === E.id), d = E.d, n = nivel(E.id), cab = titulo(esc(e?.nombre || 'Empresa'), 'Quién entra a Girvo y qué puede hacer, las variables que usan los flujos y el registro de cambios.', `<a class="btn" href="#conexiones">${icon('atras')}Conexiones</a>`);
    if (!e) return cab; if (!S.yo?.nueva) return cab + `<div class="aviso">${icon('alerta')}<span>Esto empieza a andar cuando se instale el motor 0.8 en el servidor.</span></div>`;
    if (!E.v) return cab + '<div class="empty">Cargando…</div>';
    return cab + `<div class="emp-c">${n === 4 && d ? `<section class="cuadro"><h2 class="sec">Acceso de la empresa <small>lo maneja Unity Tech</small></h2>
        <label class="switch"><input type="checkbox" role="switch" id="em-activa" ${d.activa ? 'checked' : ''}>Puede entrar a Girvo con sus cuentas de Olumi</label>
        <p class="note">Al prenderlo, cada persona ve solo esta empresa. Los clientes de la empresa no entran nunca.</p>
        <label class="campo"><span>Sus números de WhatsApp (los nombres en Evolution, separados por coma)</span><input class="inp" id="em-numeros" value="${esc(d.numeros.join(', '))}" placeholder="Ninguno: no puede mandar" spellcheck="false"></label>
        <div class="fila3 dos-c"><label class="campo"><span>Flujos prendidos a la vez</span><input class="inp" type="number" min="0" id="em-flujos" value="${d.max_flujos ?? ''}" placeholder="Sin tope"></label><label class="campo"><span>Mensajes por mes</span><input class="inp" type="number" min="0" id="em-corridas" value="${d.max_corridas ?? ''}" placeholder="Sin tope"></label></div>
        <button class="btn pri" data-emp="acceso" style="justify-self:start">Guardar</button></section>` : ''}
      ${d ? `<section class="cuadro${n === 4 ? '' : ' ancho'}"><h2 class="sec">Este mes</h2><p style="margin:0"><b>${Number(d.corridas).toLocaleString('es-UY')}</b> mensaje${d.corridas === 1 ? '' : 's'} de verdad${d.max_corridas != null ? ` de ${Number(d.max_corridas).toLocaleString('es-UY')}. Al llegar, los flujos no arrancan hasta el mes que viene` : ''}.</p>
        <label class="campo"><span>Tope de gasto de IA por mes (US$)</span><span style="display:flex;gap:8px"><input class="inp" type="number" min="0" step="1" id="em-tope" value="${Number(d.tope ?? 20)}" style="max-width:160px"><button class="btn" data-emp="tope">Guardar</button></span></label></section>
      <section class="cuadro ancho"><h2 class="sec">Equipo</h2>${d.activa ? '' : '<p class="note">El acceso está apagado: por ahora solo entra Unity Tech.</p>'}<div class="gente">${d.personas.map(p => `<div><span><b>${esc(p.nombre)}</b><small>${esc(p.email || '')}</small></span>${p.fijo ? '<span class="state" style="--c:var(--pass)">Administra</span>' : `<select class="inp chico" data-gente="${p.id}" aria-label="Qué puede ${esc(p.nombre)}">${[0, 1, 2, 3].map(i => `<option value="${i}" ${p.nivel === i ? 'selected' : ''}>${NIVEL[i]}</option>`).join('')}</select>`}</div>`).join('') || '<p class="note">La empresa no tiene personas cargadas en Olumi.</p>'}</div>
        <p class="note">${[1, 2, 3].map(i => `<b>${NIVEL[i]}:</b> ${DICE[i]}.`).join(' ')} El dueño y los administradores de Olumi administran siempre.</p></section>` : ''}
      <section class="cuadro ancho"><h2 class="sec">Variables</h2><p class="note">Datos que se repiten en varios flujos (horario, dirección, porcentaje). Se escriben <code>{{var.horario}}</code> en cualquier paso, y al cambiarlos acá cambian en todos. No pongas claves: esas van en Conexiones.</p>
        <div class="pares" id="em-vars">${Object.entries(E.v).map(variable).join('')}${n >= 2 ? `<button type="button" class="btn chico" data-emp="var-mas" style="justify-self:start">${icon('mas')}Sumar variable</button>` : ''}</div>${n >= 2 ? '<button class="btn pri" data-emp="vars" style="justify-self:start">Guardar las variables</button>' : ''}</section>
      ${d?.registro.length ? `<section class="cuadro ancho"><h2 class="sec">Quién hizo qué</h2><ul class="hizo">${d.registro.map(r => `<li><time>${fecha(r.creado)}</time><span><b>${esc(r.quien || 'Girvo')}</b> ${esc(r.que)} ${esc(r.sobre)}</span></li>`).join('')}</ul></section>` : ''}</div>`;
  }
  const variable = ([k, v] = ['', '']) => `<div class="par"><input class="inp" value="${esc(k)}" maxlength="41" placeholder="nombre (ej. horario)" aria-label="Nombre" spellcheck="false" autocapitalize="off"><input class="inp" value="${esc(v)}" maxlength="2000" placeholder="valor" aria-label="Valor"><button type="button" data-emp="col-x" aria-label="Quitar">${icon('x')}</button></div>`;

  // ── Campos del editor: elegir una tabla, una de sus columnas y las preguntas de un formulario ──
  const traerTablas = () => { if (!D.L) { D.L = []; cargar().then(() => S.f && pintarInsp()); } };
  function campoTabla(f, v, l) {
    traerTablas(); const L = tablasDe(S.f.org), hay = L.some(t => t.nombre === v);
    return `<label class="campo">${l}<select class="inp" data-k="${esc(f.k)}"><option value="">Elegí una tabla…</option>${L.map(t => `<option ${t.nombre === v ? 'selected' : ''}>${esc(t.nombre)}</option>`).join('')}${v && !hay ? `<option selected>${esc(v)}</option>` : ''}</select>${L.length ? '' : `<span class="note">${esc(S.f.empresa)} no tiene tablas todavía. <a href="#base">Crear una</a></span>`}</label>`;
  }
  const columnas = () => { traerTablas(); const t = tablasDe(S.f.org).find(x => x.nombre === nodoSel()?.ajustes?.tabla); return `<datalist id="cols">${(t?.columnas || []).map(c => `<option value="${esc(c)}">`).join('')}</datalist>`; };
  const TIPOS = [['texto', 'Texto corto'], ['largo', 'Texto largo'], ['telefono', 'Teléfono'], ['correo', 'Correo'], ['numero', 'Número'], ['fecha', 'Fecha'], ['opciones', 'Elegir de una lista'], ['si_no', 'Casilla sí / no']];
  const campoPreguntas = (f, v, l) => `<div class="campo">${l}<div class="pregs" data-pregs="${esc(f.k)}">${(v || []).map(pregunta).join('')}<button type="button" class="btn chico" data-emp="preg-mas" style="justify-self:start">${icon('mas')}Sumar una pregunta</button></div></div>`;
  const pregunta = (p, i, L) => `<div class="preg"><input class="inp" data-p="l" value="${esc(p.l)}" maxlength="120" placeholder="Qué se pregunta" aria-label="Pregunta"><span class="preg-b"><button type="button" data-emp="preg-sube" aria-label="Subir" ${i ? '' : 'disabled'}>${icon('atras')}</button><button type="button" data-emp="preg-x" aria-label="Quitar" ${L?.length === 1 ? 'disabled' : ''}>${icon('x')}</button></span>
    <select class="inp chico" data-p="t" aria-label="Tipo">${TIPOS.map(([k, t]) => `<option value="${k}" ${p.t === k ? 'selected' : ''}>${t}</option>`).join('')}</select><label class="switch"><input type="checkbox" role="switch" data-p="falta" ${p.falta ? 'checked' : ''}>Obligatoria</label>
    ${p.t === 'opciones' ? `<input class="inp opc" data-p="o" value="${esc(p.o || '')}" maxlength="1000" placeholder="Opciones, separadas por coma" aria-label="Opciones">` : ''}</div>`;
  const leerPregs = box => [...box.querySelectorAll('.preg')].map(r => { const g = k => r.querySelector(`[data-p="${k}"]`); return { l: g('l').value, t: g('t').value, falta: g('falta').checked, ...(g('o') ? { o: g('o').value } : {}) }; });
  const claveDe = l => String(l || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '').slice(0, 40).replace(/^(\d)/, '_$1') || 'campo';   // igual que claveCampo en el motor
  const cajaFormulario = dir => `<div class="caja"><h4>Tu formulario</h4><code class="url">${dir}</code><p class="note">${S.f.prendido ? 'Ya se puede compartir. Lo que cambies se ve cuando toques «Publicar».' : 'La dirección anda cuando publiques y prendas el flujo.'}</p><span style="display:flex;gap:8px;flex-wrap:wrap"><button class="btn chico" data-act="copiar" data-txt="${dir}">${icon('copiar')}Copiar</button>${S.f.prendido ? `<a class="btn chico" href="${dir}" target="_blank" rel="noopener">Abrir</a>` : ''}</span></div>`;

  document.addEventListener('input', ev => {
    if (ev.target.id === 'dt-q') { D.q = ev.target.value; D.desde = 0; clearTimeout(D.reloj); D.reloj = setTimeout(filas, 300); }
    const p = ev.target.closest?.('[data-pregs]'); if (p && ev.target.dataset.p) { poner(p.dataset.pregs, leerPregs(p), ev.target.dataset.p === 'l' || ev.target.dataset.p === 'o' ? 'texto' : undefined); if (ev.target.dataset.p === 't') pintarInsp(); }
  });
  document.addEventListener('change', async ev => {
    if (ev.target.id === 'dt-csv') { traer(ev.target.files[0]); ev.target.remove(); }
    const g = ev.target.dataset?.gente; if (g) { const { error } = await sb.rpc('auto_equipo_poner', { org: E.id, usuario: g, nivel: Number(ev.target.value) }); toast(error ? 'No se pudo cambiar' : 'Listo: ' + NIVEL[ev.target.value].toLowerCase()); abrir(E.id); }
  });
  document.addEventListener('keydown', ev => { if (ev.key === 'Enter' && ev.target.matches?.('tr[data-emp=fila]')) editarFila(ev.target.dataset.id); });
  document.addEventListener('click', async ev => {
    const x = ev.target.closest('[data-emp]'); if (!x) return; const a = x.dataset.emp, t = laTabla();
    if (a === 'ver') { D.base = !!x.dataset.b; dibujar(); return entrar(); }
    if (a === 'tabla') return elegir(x.dataset.id);
    if (a === 'tabla-nueva') return editarTabla();
    if (a === 'fila') return editarFila(x.dataset.id);
    if (a === 'pag') { D.desde = Math.max(0, D.desde + Number(x.dataset.n)); return filas(); }
    if (a === 'col-x') return x.closest('.par').remove();
    if (a === 'col-mas') { x.insertAdjacentHTML('beforebegin', editarTabla.col()); return x.previousElementSibling.querySelector('input').focus(); }
    if (a === 'fila-x') { const { error } = await sb.rpc('auto_tabla_fila', { tabla: t.id, fila: Number(x.dataset.id), datos: null }); if (error) return toast('No se pudo borrar'); document.body.classList.remove('open'); await cargar(); await filas(); return toast('Fila borrada'); }
    if (a === 'tabla-menu') { const n = nivel(t.org); return menu(x, [n >= 2 && { t: 'Traer una planilla (CSV)', icono: 'subir', f: () => { document.body.insertAdjacentHTML('beforeend', '<input type="file" id="dt-csv" accept=".csv,text/csv,text/plain" hidden>'); $('#dt-csv').click(); } }, { t: 'Bajar como planilla (CSV)', icono: 'bajar', f: bajar }, n >= 2 && { t: 'Nombre y columnas', icono: 'ajustes', f: () => editarTabla(t) }, n >= 3 && '-',
      n >= 3 && { t: 'Borrar la tabla', icono: 'x', peligro: true, f: () => confirmar('Borrar la tabla', `Se borran <b>${esc(t.nombre)}</b> y sus ${Number(t.filas).toLocaleString('es-UY')} filas. No se puede deshacer, y los flujos que la usen van a fallar.`, 'Borrar', async () => { const { error } = await sb.rpc('auto_tabla_borrar', { tabla: t.id }); if (error) { toast('No se pudo borrar'); return false; } D.t = null; await entrar(); toast('Tabla borrada'); }) }]); }
    if (a === 'preg-mas' || a === 'preg-x' || a === 'preg-sube') { const box = x.closest('[data-pregs]'), L = leerPregs(box), i = [...box.querySelectorAll('.preg')].indexOf(x.closest('.preg')); if (a === 'preg-mas') L.push({ l: '', t: 'texto', falta: false }); else if (a === 'preg-x') L.splice(i, 1); else L.splice(i - 1, 0, L.splice(i, 1)[0]); poner(box.dataset.pregs, L); pintarInsp(); if (a === 'preg-mas') [...document.querySelectorAll('[data-p=l]')].at(-1)?.focus(); return; }
    if (a === 'var-mas') { x.insertAdjacentHTML('beforebegin', variable()); return x.previousElementSibling.querySelector('input').focus(); }
    if (a === 'vars') { const v = Object.fromEntries([...document.querySelectorAll('#em-vars .par')].map(r => [claveDe(r.children[0].value), r.children[1].value, r.children[0].value.trim()]).filter(y => y[2]).map(y => y.slice(0, 2))); const { data, error } = await sb.rpc('auto_variables', { org: E.id, nuevas: v }); if (error) return toast('No se pudo guardar'); E.v = data; dibujar(); return toast('Variables guardadas'); }
    if (a === 'tope') { const { error } = await sb.rpc('auto_poner_tope', { org: E.id, tope: Math.max(0, Number($('#em-tope').value) || 0) }); return toast(error ? 'No se pudo guardar' : 'Tope guardado'); }
    if (a === 'acceso') { const n = k => ($(k).value === '' ? null : Math.max(0, Math.round(Number($(k).value) || 0))), datos = { activa: $('#em-activa').checked, numeros: $('#em-numeros').value.split(',').map(y => y.trim()).filter(Boolean), max_flujos: n('#em-flujos'), max_corridas: n('#em-corridas') };
      const { error } = await sb.rpc('auto_empresa_poner', { org: E.id, datos }); toast(error ? 'No se pudo guardar' : datos.activa ? 'Guardado: la empresa ya puede entrar' : 'Guardado: solo entra Unity Tech'); if (!error) { await cargarPanel(true); abrir(E.id); } }
  });
  const cargarPanel = (...a) => window.cargar(...a);
  return { on, nivel, mias, unity, vista, entrar, empresa, abrir, campoTabla, columnas, campoPreguntas, claveDe, cajaFormulario };
})();
