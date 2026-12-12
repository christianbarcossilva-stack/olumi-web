// Girvo · la base propia a la vista: cuánto pesa, qué tablas tiene, las tareas programadas y los archivos. Solo se mira.
// Es la misma base de Olumi, Ondi, Kliva y Girvo, en el servidor de Unity Tech. Lo que parece una clave sale tapado.
const Base = (() => {
  let B = null, T = null, sel = null, desde = 0, q = '';
  const GRUPO = n => (n.startsWith('auto_') ? 'Girvo' : n.startsWith('ondi_') ? 'Ondi' : /^(kliva_|kl_)/.test(n) ? 'Kliva' : 'Olumi y lo común');
  const num = n => Number(n || 0).toLocaleString('es-UY');
  async function cargar() {
    const { data, error } = await sb.rpc('auto_base');
    if (error) { const box = $('#base-c'); if (box) box.innerHTML = `<div class="aviso">${icon('alerta')}<span>No se pudo leer la base. Si Girvo se acaba de actualizar, falta correr su instalador en el servidor.</span></div>`; return; }
    B = data; pintar();
  }
  async function abrir(tabla, d = 0) {
    sel = tabla; desde = d; T = null; pintar();
    const { data, error } = await sb.rpc('auto_base_filas', { tabla, limite: 30, desde });
    if (error) { toast('No se pudo leer esa tabla'); sel = null; return pintar(); }
    T = data; pintar();
  }
  const celda = v => (v === null || v === undefined ? '<td class="nulo">vacío</td>' : `<td title="${esc(typeof v === 'object' ? JSON.stringify(v) : v)}">${esc(v === true ? 'sí' : v === false ? 'no' : typeof v === 'object' ? JSON.stringify(v) : v)}</td>`);
  function pintar() {
    const box = $('#base-c'); if (!box || !B) return;
    const grupos = {}; for (const t of B.tablas.filter(t => !q || t.nombre.includes(q))) (grupos[GRUPO(t.nombre)] ||= []).push(t);
    const filas = B.tablas.reduce((a, t) => a + Number(t.filas), 0), foco = document.activeElement?.id === 'base-q', pos = foco ? document.activeElement.selectionStart : 0;
    box.innerHTML = `<div class="tira" style="grid-template-columns:repeat(5,1fr)">
        <div><b>${peso(B.bytes)}</b><span>Tamaño de la base</span></div><div><b>${B.tablas.length}</b><span>Tablas · ${num(filas)} filas</span></div>
        <div><b>${B.usuarios ?? '—'}</b><span>Usuarios de las apps</span></div><div><b>${B.archivos ? num(B.archivos.cantidad) : '—'}</b><span>Archivos${B.archivos ? ' · ' + peso(B.archivos.bytes) : ''}</span></div>
        <div><b>${B.conectados}</b><span>Conexiones abiertas · Postgres ${esc(B.version)}</span></div></div>
      ${B.tareas?.length ? `<h2 class="sec">Tareas programadas <small>corren solas en la base</small></h2><div class="log" style="margin-bottom:24px">${B.tareas.map(t => `<div class="fila" style="cursor:default;grid-template-columns:1fr auto"><span class="q"><b>${esc(t.nombre || 'sin nombre')}</b><span>${esc(t.cuando)}</span></span><span class="state" style="--c:${t.activa ? 'var(--pass)' : 'var(--muted)'}">${t.activa ? 'Activa' : 'Pausada'}</span></div>`).join('')}</div>` : ''}
      <h2 class="sec">Tablas <span class="busca der" style="max-width:240px">${icon('lupa')}<input class="inp" id="base-q" placeholder="Buscar una tabla" value="${esc(q)}" aria-label="Buscar una tabla"></span></h2>
      <div class="tablas"><nav aria-label="Tablas">${Object.entries(grupos).map(([g, L]) => `<h4>${esc(g)}</h4>${L.map(t => `<button data-base="${esc(t.nombre)}" aria-current="${sel === t.nombre}"><span>${esc(t.nombre)}</span><small>${num(t.filas)}</small></button>`).join('')}`).join('') || '<p class="note" style="padding:10px">Ninguna tabla con ese nombre.</p>'}</nav>
        <div>${!sel ? `<div class="cuadro vacia">${icon('base')}<p style="margin:0"><b style="color:var(--fg)">Elegí una tabla para ver sus filas.</b></p><p class="note">Se ven de a 30, las más nuevas primero. Los textos largos salen recortados y lo que parece una clave, tapado. Desde acá no se cambia nada.</p></div>`
          : !T ? '<div class="cuadro empty">Cargando…</div>'
          : `<div class="filtros" style="justify-content:space-between"><b>${esc(T.tabla)} <span class="note" style="font-weight:400">· ${num(T.total)} fila${T.total === 1 ? '' : 's'}${T.total > 30 ? ` · de la ${desde + 1} a la ${Math.min(T.total, desde + 30)}` : ''}</span></b>
              <span style="display:flex;gap:6px"><button class="btn chico" data-base-ir="${desde - 30}" ${desde <= 0 ? 'disabled' : ''}>${icon('atras')}Anteriores</button><button class="btn chico" data-base-ir="${desde + 30}" ${desde + 30 >= T.total ? 'disabled' : ''}>Siguientes${icon('sig')}</button></span></div>
            <div class="rejilla-w">${T.filas.length ? `<table class="rejilla"><thead><tr>${T.columnas.map(c => `<th>${esc(c.nombre)}<small>${esc(c.tipo)}</small></th>`).join('')}</tr></thead><tbody>${T.filas.map(f => `<tr>${T.columnas.map(c => celda(f[c.nombre])).join('')}</tr>`).join('')}</tbody></table>` : '<div class="empty">Esta tabla está vacía.</div>'}</div>`}</div></div>`;
    if (foco) { $('#base-q').focus(); $('#base-q').setSelectionRange(pos, pos); }
  }
  const vista = () => titulo('Base', 'La base de datos propia de Unity Tech: la misma que usan Olumi, Ondi, Kliva y Girvo. Vive en el servidor nuevo y se respalda sola todas las noches. Desde acá se mira; no se cambia nada.',
    `<button class="round sm" data-base-recargar aria-label="Actualizar" title="Actualizar">${icon('recargar')}</button>`) + '<div id="base-c"><div class="empty">Leyendo la base…</div></div>';
  document.addEventListener('click', ev => {
    const t = ev.target.closest('[data-base]'); if (t) return abrir(t.dataset.base);
    const ir = ev.target.closest('[data-base-ir]'); if (ir && sel) return abrir(sel, Math.max(0, Number(ir.dataset.baseIr)));
    if (ev.target.closest('[data-base-recargar]')) { cargar(); if (sel) abrir(sel, desde); }
  });
  document.addEventListener('input', ev => { if (ev.target.id === 'base-q') { q = ev.target.value.trim().toLowerCase(); pintar(); } });
  return { vista, cargar };
})();
