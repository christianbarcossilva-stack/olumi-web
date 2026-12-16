// Girvo · lo nuevo del 15/12, detrás de un interruptor y apagado: ?nuevo=1 lo prende en este navegador, ?nuevo=0 lo apaga.
// Con el interruptor prendido se suman:
//   · los bloques, herramientas y plantillas del sistema de gestión (catalogo-nuevo.json): catálogo con precio y stock, pedidos y avisos de envío;
//   · «Tablero»: lo que hizo cada agente y las horas que le ahorró al equipo;
//   · «¿Qué sigue?»: un panel al costado derecho que dice qué conviene hacer ahora y entiende órdenes cortas («errores», «apagá…»).
// Usa lo de app.js (S, sb, $, esc, icon, pix, PIX, VISTAS, titulo, tecla, teja, toast, confirmar, cambiar, cargar, hace, usd, corridas…).
const Nuevo = (() => {
  let on = false;
  try {
    const q = new URLSearchParams(location.search).get('nuevo');
    if (q === '1' || q === '0') localStorage.setItem('girvo.nuevo', q);
    on = localStorage.getItem('girvo.nuevo') === '1';
  } catch { /* sin permiso: queda apagado */ }

  // Dibujos en pixeles de lo nuevo (misma grilla de 12 y mismo relieve que los del riel).
  Object.assign(PIX, {
    tablero: ['............', '.........##.', '.........##.', '.....##..##.', '.....##..##.', '.##..##..##.', '.##..##..##.', '.##..##..##.', '.##..##..##.', '............', '############'],
    caja: ['.....##.....', '...######...', '.##########.', '############', '#####..#####', '###.####.###', '####.##.####', '#####..#####', '.####..####.', '...##..##...', '.....##.....'],
    camion: ['............', '#######.....', '#######.....', '#######.###.', '#######.####', '#######.####', '############', '############', '.##....##...', '.##....##...', '............'],
    juntar: ['##..........', '.##.........', '..##........', '...##...#...', '....##..##..', '.....#######', '....##..##..', '...##...#...', '..##........', '.##.........', '##..........'],
    chispa: ['.....#......', '.....#......', '....###.....', '..#######...', '....###...#.', '.....#...###', '.....#....#.', '..#.........', '.###........', '..#.........', '............'],
  });
  if (on) VISTAS.splice(4, 0, ['tablero', 'Tablero', 'tablero', '#5EEAD4', '#0E9F8A']);

  // El catálogo de siempre más el nuevo (lo mismo que hace el motor en sumarCatalogo).
  async function catalogo(c) {
    if (!on) return c;
    try {
      const n = await (await fetch('catalogo-nuevo.json?v=1', { cache: 'no-cache' })).json();
      return { ...c, bloques: { ...c.bloques, ...n.bloques }, iconos: { ...c.iconos, ...n.iconos }, grupos: { ...c.grupos, ...n.grupos }, plantillas: [...(c.plantillas || []), ...(n.plantillas || [])],
        agentes: { ...c.agentes, herramientas: { ...c.agentes?.herramientas, ...n.agentes?.herramientas }, plantillas: [...(c.agentes?.plantillas || []), ...(n.agentes?.plantillas || [])] } };
    } catch { return c; }
  }

  // ── Tablero ──
  // Cuánto tarda una persona en cada cosa que hace un agente (minutos). Se cambia desde el tablero y se recuerda en este navegador.
  const TAREAS = [['respuesta', 'Contestar un mensaje', 3], ['catalogo_buscar', 'Buscar precio y stock', 2], ['pedido_estado', 'Fijarse cómo va un pedido', 3],
    ['olumi_pedido', 'Cargar un pedido en Olumi', 5], ['olumi_consultar', 'Buscar al cliente en Olumi', 1], ['conocimiento_buscar', 'Buscar en los documentos', 1],
    ['persona_pasar', 'Pasarle la charla a alguien', 1], ['oportunidad_calificar', 'Calificar una oportunidad y anotar el próximo paso', 4], ['oportunidad_ver', 'Buscar la oportunidad en el CRM', 1], ['aviso', 'Avisarle a un cliente (envío, recordatorio)', 2], ['memoria_anotar', 'Anotar un dato del cliente', 0]];
  let minutos = Object.fromEntries(TAREAS.map(([k, , m]) => [k, m]));
  try { Object.assign(minutos, JSON.parse(localStorage.getItem('girvo.minutos') || '{}')); } catch { /* queda lo de fábrica */ }
  const T = { dias: 7, prueba: false, d: null, estimado: false, cargando: false };
  const totalMin = acc => Object.entries(acc || {}).reduce((a, [k, n]) => a + (Number(minutos[k]) || 0) * n, 0);
  const sumar = (a, b) => { for (const [k, n] of Object.entries(b || {})) a[k] = (a[k] || 0) + n; return a; };
  const acciones = x => (T.prueba ? sumar({ ...x.acciones }, x.en_prueba) : x.acciones || {});
  const horas = m => (m < 60 ? `${Math.round(m)} min` : `${(m / 60).toLocaleString('es-UY', { maximumFractionDigits: m < 600 ? 1 : 0 })} h`);
  const n0 = n => Number(n || 0).toLocaleString('es-UY');

  // Sin la función de la base (tablero-1512.sql, todavía sin instalar) se arma con lo último que pasó (los 200 pasos que trae Inicio).
  // Ahí no se sabe qué agente usó cada flujo: se agrupa por flujo.
  function estimar() {
    const desde = Date.now() - T.dias * 864e5, ag = new Map(), fl = new Map(), dias = new Map(), der = [];
    const dia = iso => new Date(iso).toLocaleDateString('en-CA', { timeZone: 'America/Montevideo' });
    for (const p of S.d.ejecuciones || []) {
      if (Date.parse(p.creado) < desde) continue;
      const d = p.detalle || {}, real = !d.sombra && !d.prueba, k = real ? 'acciones' : 'en_prueba';
      if (p.paso === 'ia.agente' && (d.resumen || d.usadas)) {
        const id = 'f:' + p.flujo_id; if (!ag.has(id)) ag.set(id, { id, nombre: 'Agente de «' + p.flujo + '»', empresa: p.empresa, flujo_id: p.flujo_id, conversaciones: new Set(), acciones: {}, en_prueba: {}, gasto: 0, ultimas: [] });
        const a = ag.get(id), suma = {};
        if (/^Contestó/.test(d.resumen || '')) suma.respuesta = 1;
        for (const u of d.usadas || []) if (u.herramienta && u.ok !== false) suma[u.herramienta] = (suma[u.herramienta] || 0) + 1;
        sumar(a[k], suma); a.conversaciones.add(p.corrida); a.gasto += Number(p.gasto_usd || 0);
        if (a.ultimas.length < 3) a.ultimas.push({ creado: p.creado, resumen: d.resumen || '', prueba: !real });
        if (real) sumar(dias.get(dia(p.creado)) || dias.set(dia(p.creado), {}).get(dia(p.creado)), suma);
        for (const u of d.usadas || []) if (u.herramienta === 'persona_pasar') der.push({ creado: p.creado, agente: a.nombre, flujo_id: p.flujo_id, flujo: p.flujo, corrida: p.corrida, motivo: u.resumen.replace(/^Se lo pasó al equipo:\s*/, ''), prueba: !real });
      }
      if (p.paso === 'whatsapp.enviar' && p.estado !== 'error') {
        if (!fl.has(p.flujo_id)) fl.set(p.flujo_id, { id: p.flujo_id, nombre: p.flujo, empresa: p.empresa, avisos: 0, habria: 0 });
        const f = fl.get(p.flujo_id); real ? f.avisos++ : f.habria++;
        if (real) sumar(dias.get(dia(p.creado)) || dias.set(dia(p.creado), {}).get(dia(p.creado)), { aviso: 1 });
      }
    }
    const serie = Array.from({ length: T.dias }, (_, i) => { const x = dia(new Date(Date.now() - (T.dias - 1 - i) * 864e5)); return { dia: x, acciones: dias.get(x) || {} }; });
    return { estimado: true, serie, agentes: [...ag.values()].map(a => ({ ...a, conversaciones: a.conversaciones.size })), flujos: [...fl.values()], derivaciones: der };
  }
  async function cargarTablero() {
    T.cargando = true;
    const { data, error } = await sb.rpc('auto_tablero', { dias: T.dias });
    T.cargando = false;
    T.d = error || !data ? estimar() : data; T.estimado = !!(error || !data);
    pintarTablero();
  }
  function barras(serie) {
    const W = matchMedia('(max-width:860px)').matches ? 380 : 700, H = 160, base = 128, v = serie.map(s => totalMin(s.acciones) / 60), max = Math.max(0.5, ...v), paso = W / serie.length, an = Math.min(46, paso * 0.62);
    return `<svg class="grafico" viewBox="0 0 ${W} ${H}" role="img" aria-label="Horas ahorradas por día"><line x1="0" x2="${W}" y1="${base}" y2="${base}"/>${serie.map((s, i) => {
      const x = i * paso + (paso - an) / 2, h = v[i] ? Math.max(3, Math.round(v[i] / max * 100)) : 2, d = new Date(s.dia + 'T12:00:00'), ult = i === serie.length - 1;
      const et = serie.length > 10 ? (i % 5 === 4 || ult ? d.getDate() : '') : ult ? 'hoy' : d.toLocaleDateString('es-UY', { weekday: 'short' }).replace('.', '');
      return `<rect class="c tb-c" x="${x}" y="${base - h}" width="${an}" height="${h}" rx="${Math.min(6, an / 3)}" style="${v[i] ? '' : 'opacity:.35'}"><title>${esc(d.toLocaleDateString('es-UY', { day: 'numeric', month: 'short' }))}: ${horas(v[i] * 60)}</title></rect>
        ${v[i] && serie.length <= 10 ? `<text x="${x + an / 2}" y="${base - h - 7}" text-anchor="middle" style="fill:var(--fg);font-weight:600">${horas(v[i] * 60)}</text>` : ''}<text x="${x + an / 2}" y="${H - 10}" text-anchor="middle">${et}</text>`; }).join('')}</svg>`;
  }
  const NOMBRE = Object.fromEntries(TAREAS.map(([k, t]) => [k, t]));
  const chips = acc => Object.entries(acc).filter(([, n]) => n).sort((a, b) => b[1] - a[1]).map(([k, n]) => `<span class="tb-chip"><b>${n0(n)}</b>${esc(NOMBRE[k] || k)}</span>`).join('') || '<span class="note">Todavía nada en este período.</span>';
  function tablero() {
    return titulo('Tablero', 'Lo que hicieron los agentes y los flujos, y cuánto tiempo le ahorraron al equipo.', `<span class="seg" role="group" aria-label="Período">${[[7, '7 días'], [30, '30 días']].map(([d, t]) => `<button data-tb-dias="${d}" aria-pressed="${T.dias === d}">${t}</button>`).join('')}</span>
      <button class="round sm" data-tb="minutos" aria-label="Cuánto tarda una persona" title="Cuánto tarda una persona en cada tarea">${icon('ajustes')}</button>`) + '<div id="tb-c"><div class="empty">Juntando lo que pasó…</div></div>';
  }
  function pintarTablero() {
    const box = $('#tb-c'); if (!box || !T.d) return;
    const d = T.d, ags = (d.agentes || []).map(a => ({ ...a, acc: acciones(a) })).map(a => ({ ...a, min: totalMin(a.acc) })).sort((a, b) => b.min - a.min);
    const tot = sumar({}, (d.serie || []).reduce((a, s) => sumar(a, s.acciones), {})), totPrueba = T.prueba ? ags.reduce((a, x) => sumar(a, x.en_prueba), {}) : {}, todo = sumar({ ...tot }, totPrueba);
    const charlas = ags.reduce((a, x) => a + (x.conversaciones || 0), 0), avisos = (d.flujos || []).reduce((a, f) => a + f.avisos + (T.prueba ? f.habria : 0), 0);
    const activos = ags.filter(a => a.conversaciones || a.min || Object.keys(a.en_prueba || {}).length), quietos = ags.filter(a => !activos.includes(a));
    const der = (d.derivaciones || []).filter(x => T.prueba || !x.prueba), apr = S.d.aprobaciones || [], hayPrueba = ags.some(a => Object.keys(a.en_prueba || {}).length) || (d.flujos || []).some(f => f.habria);
    box.innerHTML = `${T.estimado ? `<div class="aviso" style="--c:var(--acc);margin-bottom:16px">${icon('idea')}<span>Cuenta solo lo último que pasó (los 200 pasos más nuevos) y agrupa por flujo. Para ver el período entero y separar por agente falta instalar en el servidor <b>tablero-1512.sql</b> (está escrito, sin aplicar).</span></div>` : ''}
      <div class="tira tb-tira"><div><b class="tb-grande">${horas(totalMin(todo))}</b><span>Ahorradas en ${T.dias} días${T.prueba ? ', con lo de prueba' : ''}</span></div>
        <div><b>${n0(charlas)}</b><span>Charlas atendidas</span></div><div><b>${n0(todo.respuesta)}</b><span>Respuestas</span></div>
        <div><b>${n0((todo.catalogo_buscar || 0) + (todo.pedido_estado || 0))}</b><span>Precios y pedidos consultados</span></div>
        <a href="#" data-tb="derivadas"><b style="${der.length + apr.length ? 'color:var(--warn)' : ''}">${n0(der.length)}</b><span>${apr.length ? `Pasadas a alguien · ${apr.length} espera${apr.length > 1 ? 'n' : ''}` : 'Pasadas a una persona'}</span></a></div>
      <div class="dos"><div class="cuadro"><h2 class="sec">Horas ahorradas por día ${hayPrueba ? `<label class="switch der" style="font-size:13px;font-weight:400"><input type="checkbox" role="switch" data-tb="prueba" ${T.prueba ? 'checked' : ''}>Contar lo de prueba</label>` : ''}</h2>${barras(d.serie || [])}
          <p class="note" style="margin:6px 0 0">Cada cosa que hizo un agente o un flujo, por lo que tardaría una persona en hacerla. ${T.prueba ? 'Las barras muestran solo lo de verdad.' : 'Lo que pasó en prueba no cuenta.'}</p></div>
        <div class="cuadro"><h2 class="sec">De dónde salen</h2><div class="tb-de">${TAREAS.filter(([k]) => todo[k]).sort((a, b) => todo[b[0]] * minutos[b[0]] - todo[a[0]] * minutos[a[0]]).map(([k, t]) => `<div><span>${esc(t)}</span><span class="note">${n0(todo[k])} × ${minutos[k]} min</span><b>${horas(todo[k] * minutos[k])}</b></div>`).join('') || '<p class="note" style="margin:0">Todavía no hay nada en este período.</p>'}</div>
          <button class="enlace" data-tb="minutos" style="margin-top:10px">Cambiar cuánto tarda una persona</button></div></div>
      <h2 class="sec">Lo que hizo cada agente</h2>
      <div class="tb-ags">${activos.length ? activos.map(a => `<article class="cuadro tb-ag"><header>${tecla('agentes', [0, 0, 0, '#A78BFA', '#8463EE'], 'mini')}<div><h3>${a.id && !String(a.id).startsWith('f:') ? `<a class="titulo" href="#agente=${esc(a.id)}">${esc(a.nombre)}</a>` : a.flujo_id ? `<a class="titulo" href="#flujo=${esc(a.flujo_id)}">${esc(a.nombre)}</a>` : esc(a.nombre)}</h3><p class="note">${esc(a.empresa || '')}${a.gasto ? ' · IA ' + usd(a.gasto) : ''}</p></div><b class="tb-h">${horas(a.min)}</b></header>
          <div class="tb-chips"><span class="tb-chip"><b>${n0(a.conversaciones)}</b>charlas</span>${chips(a.acc)}</div>
          ${(a.ultimas || []).length ? `<ul class="tb-ult">${a.ultimas.map(u => `<li><time>${hace(u.creado)}</time><span>${esc(u.resumen)}</span>${u.prueba ? '<span class="state">prueba</span>' : ''}</li>`).join('')}</ul>` : ''}</article>`).join('')
        : `<div class="cuadro empty" style="grid-column:1/-1">Ningún agente trabajó en estos ${T.dias} días. Cuando un flujo use el paso «Agente», acá se ve lo que hizo.</div>`}</div>
      ${quietos.length ? `<p class="note" style="margin:-14px 0 26px">Sin actividad en estos ${T.dias} días: ${quietos.map(a => a.id && !String(a.id).startsWith('f:') ? `<a class="enlace" href="#agente=${esc(a.id)}">${esc(a.nombre)}</a>` : esc(a.nombre)).join(', ')}.</p>` : ''}
      ${(d.flujos || []).length ? `<h2 class="sec">Avisos automáticos</h2><div class="log" style="margin-bottom:26px">${d.flujos.map(f => `<a class="fila" href="#flujo=${esc(f.id)}" style="text-decoration:none;color:inherit;grid-template-columns:44px 1fr auto">${tecla('camion', [0, 0, 0, '#5EEAD4', '#0E9F8A'], 'mini')}
          <span class="q"><b>${esc(f.nombre)}</b><span>${esc(f.empresa)}${f.habria ? ` · en prueba habría mandado ${n0(f.habria)}` : ''}</span></span><span class="state" style="--c:${f.avisos ? 'var(--pass)' : 'var(--muted)'}">${n0(f.avisos)} mandado${f.avisos === 1 ? '' : 's'}</span></a>`).join('')}</div>` : ''}
      <h2 class="sec" id="tb-derivadas">Pasadas a una persona <small>lo que los agentes no resolvieron solos</small></h2>
      <div class="log" style="margin-bottom:26px">${[...apr.map(x => ({ creado: x.creado, t: x.resumen, s: `${x.empresa}${x.flujo ? ' · ' + x.flujo : ''}`, esp: true })), ...der.map(x => ({ creado: x.creado, t: x.motivo, s: `${x.agente}${x.flujo ? ' · ' + x.flujo : ''}`, corrida: x.corrida, prueba: x.prueba }))]
        .sort((a, b) => Date.parse(b.creado) - Date.parse(a.creado)).slice(0, 12).map(x => `<${x.esp ? 'a href="#"' : x.corrida ? `button data-tb="corrida" data-id="${esc(x.corrida)}"` : 'div'} class="fila" style="text-decoration:none;color:inherit"><time>${cuando(x.creado)}</time><span class="q"><b>${esc(x.t)}</b><span>${esc(x.s)}</span></span>
          <span class="state" style="--c:${x.esp ? 'var(--warn)' : x.prueba ? 'var(--muted)' : 'var(--acc-ink)'}">${x.esp ? 'Espera tu OK' : x.prueba ? 'Prueba' : 'Avisado'}</span></${x.esp ? 'a' : x.corrida ? 'button' : 'div'}>`).join('') || '<div class="empty">Nada que pasar a una persona en este período.</div>'}</div>`;
  }
  function verMinutos() {
    confirmar('Cuánto tarda una persona', 'Los minutos que le lleva a alguien del equipo cada tarea. Con eso se calculan las horas ahorradas. Se recuerdan en este navegador.', 'Guardar', () => {
      for (const [k] of TAREAS) { const v = Number($('#tb-m-' + k)?.value); if (Number.isFinite(v) && v >= 0 && v <= 120) minutos[k] = v; }
      try { localStorage.setItem('girvo.minutos', JSON.stringify(minutos)); } catch { /* sin permiso */ }
      pintarTablero(); toast('Listo: el tablero usa los minutos nuevos');
    }, `<div class="tb-min">${TAREAS.map(([k, t]) => `<label><span>${esc(t)}</span><span class="unidad"><input class="inp" type="number" min="0" max="120" step="0.5" id="tb-m-${k}" value="${minutos[k]}"><span>min</span></span></label>`).join('')}</div>`);
  }
  document.addEventListener('click', ev => {
    const d = ev.target.closest('[data-tb-dias]'); if (d) { T.dias = Number(d.dataset.tbDias); document.querySelectorAll('[data-tb-dias]').forEach(b => b.setAttribute('aria-pressed', b === d)); return cargarTablero(); }
    const t = ev.target.closest('[data-tb]'); if (!t) return;
    const a = t.dataset.tb;
    if (a === 'minutos') verMinutos();
    if (a === 'derivadas') { ev.preventDefault(); $('#tb-derivadas')?.scrollIntoView({ behavior: 'smooth', block: 'start' }); }
    if (a === 'corrida') Ej.abrir(t.dataset.id);
  });
  document.addEventListener('change', ev => { if (ev.target.matches?.('[data-tb=prueba]')) { T.prueba = ev.target.checked; pintarTablero(); } });

  // ── ¿Qué sigue? ──
  // Un panel escondido al costado derecho (como el asistente del panel de Hostinger). Arma la lista de lo que conviene hacer ahora con lo que
  // ya sabe la página, y entiende órdenes cortas. No usa IA: no gasta y no se equivoca de flujo; lo que cambia algo pide confirmación.
  const Q = { msgs: [], abierto: false };
  function pendientes() {
    const d = S.d, L = [];
    if (!d) return L;
    if (!vivo()) L.push({ t: d.motor ? 'El motor no da señal: revisá el servidor' : 'Falta instalar el motor en el servidor', c: 'var(--deny)', ir: '#' });
    if (d.aprobaciones?.length) L.push({ t: `${d.aprobaciones.length === 1 ? 'Hay algo que espera' : `Hay ${d.aprobaciones.length} cosas que esperan`} tu aprobación`, c: 'var(--warn)', ir: '#' });
    if (d.conexiones_rotas) L.push({ t: d.conexiones_rotas === 1 ? 'Una conexión dejó de andar' : `${d.conexiones_rotas} conexiones dejaron de andar`, c: 'var(--deny)', ir: '#conexiones' });
    for (const f of d.flujos.filter(f => f.fallas >= 3 && !f.archivado)) L.push({ t: `«${f.nombre}» falló ${f.fallas} veces seguidas`, c: 'var(--deny)', ir: '#flujo=' + f.id });
    const err = d.flujos.reduce((a, f) => a + f.errores, 0); if (err) L.push({ t: `${err} error${err > 1 ? 'es' : ''} en las últimas 24 h`, c: 'var(--deny)', ir: '#ejecuciones&solo=error' });
    if (d.cola?.trabados) L.push({ t: `${d.cola.trabados} paso${d.cola.trabados > 1 ? 's' : ''} trabado${d.cola.trabados > 1 ? 's' : ''} en la cola`, c: 'var(--warn)', ir: '#ejecuciones&solo=error' });
    for (const g of d.gasto.filter(g => g.tope && g.usd / g.tope >= 0.75)) L.push({ t: `${g.empresa} usó el ${Math.round(g.usd / g.tope * 100)} % de su tope de IA`, c: 'var(--warn)', ir: '#' });
    for (const f of d.flujos.filter(f => f.borrador && !f.archivado).slice(0, 3)) L.push({ t: `«${f.nombre}» tiene cambios sin publicar`, c: 'var(--acc-ink)', ir: '#flujo=' + f.id });
    for (const f of d.flujos.filter(f => f.prendido && f.modo !== 'real' && !f.archivado && f.hoy >= 3 && !f.errores).slice(0, 3)) L.push({ t: `«${f.nombre}» anduvo bien en prueba (${f.hoy} en 24 h): mirá qué habría hecho y pasalo a funcionando`, c: 'var(--pass)', ir: '#flujo=' + f.id });
    return L;
  }
  const AYUDA = ['qué sigue', 'errores', 'horas ahorradas', 'aprobaciones', 'abrí <flujo o agente>', 'apagá <flujo>', 'prendé <flujo>', 'nuevo flujo', 'nuevo agente'];
  const buscarCosa = q => { const w = sinTildes(q).split(/\s+/).filter(x => x.length > 1); if (!w.length) return [];
    const L = [...(S.d.flujos || []).filter(f => !f.archivado).map(f => ({ tipo: 'flujo', x: f, h: sinTildes(f.nombre + ' ' + f.empresa) })), ...(S.d.agentes || []).map(a => ({ tipo: 'agente', x: a, h: sinTildes(a.nombre + ' ' + a.empresa) })),
      ...VISTAS.map(v => ({ tipo: 'seccion', x: v, h: sinTildes(v[1]) }))];
    return L.filter(c => w.every(p => c.h.includes(p))); };
  function entender(texto) {
    const t = sinTildes(texto).replace(/[¿?¡!.]/g, ' ').replace(/\s+/g, ' ').trim();
    if (!t || /^(que sigue|q sigue|pendientes?|que hay|que hago|resumen|hola|buenas)/.test(t)) return resumen();
    if (/^(ayuda|que (sabes|entendes|podes))/.test(t)) return { t: 'Por ahora entiendo órdenes cortas. Probá con:', chips: AYUDA.filter(x => !x.includes('<')) };
    if (/error|falla|fallo/.test(t)) { location.hash = 'ejecuciones&solo=error'; return { t: 'Te abro las ejecuciones con error.' }; }
    if (/aprob|espera/.test(t)) { const n = S.d.aprobaciones.length; if (n) location.hash = ''; return { t: n ? `Hay ${n} esperando tu OK: están arriba de todo en Inicio.` : 'No hay nada esperando tu aprobación.' }; }
    if (/hora|ahorr|tablero|cuanto (hizo|hicieron)/.test(t)) { location.hash = 'tablero'; const e = T.d || (S.d && estimar()), m = e ? totalMin((e.serie || []).reduce((a, s) => sumar(a, s.acciones), {})) : 0; return { t: `En los últimos ${T.dias} días los agentes y los flujos ahorraron unas ${horas(m)}. Te abro el tablero con el detalle.` }; }
    if (/^nuevo flujo|^crea(r|me)? un flujo|^arma(r|me)? un flujo/.test(t)) { location.hash = 'flujos'; setTimeout(() => flujoNuevo(), 80); return { t: 'Abro «Nuevo flujo»: elegí la empresa y de dónde arrancar.' }; }
    if (/^nuevo agente|^crea(r|me)? un agente/.test(t)) { location.hash = 'agente=nuevo'; return { t: 'Abro «Nuevo agente».' }; }
    const orden = t.match(/^(apaga|apagar|prende|prender|abri|abrir|ir a|anda a|mostrame|mostra|ver)\s+(el |la |los |las |a )?(flujo |agente |seccion )?(.*)$/);
    if (orden) {
      const [, v, , , q] = orden, L = buscarCosa(q), apagar = /^apaga/.test(v), prender = /^prende/.test(v);
      if (!L.length) return { t: `No encontré nada que se llame «${q}». Probá con una parte del nombre.` };
      const fl = L.filter(c => c.tipo === 'flujo'), c = (apagar || prender ? fl : L)[0];
      if ((apagar || prender) && !c) return { t: 'Solo se pueden prender o apagar flujos.' };
      if ((apagar || prender ? fl : L).length > 1) return { t: `Encontré ${(apagar || prender ? fl : L).length}. ¿Cuál?`, chips: (apagar || prender ? fl : L).slice(0, 5).map(x => `${apagar ? 'apagá ' : prender ? 'prendé ' : 'abrí '}${x.tipo === 'seccion' ? x.x[1] : x.x.nombre}`) };
      if (apagar || prender) {
        const f = c.x;
        if (apagar && !f.prendido) return { t: `«${f.nombre}» ya está apagado.` };
        if (prender && f.prendido) return { t: `«${f.nombre}» ya está prendido.` };
        prenderFlujo(f);   // de app.js: apagar pide confirmación
        return { t: apagar ? `Para apagar «${f.nombre}» confirmá en la ventana.` : `Prendo «${f.nombre}». Sigue en ${f.modo === 'real' ? 'funcionando' : 'prueba'}.` };
      }
      location.hash = c.tipo === 'flujo' ? 'flujo=' + c.x.id : c.tipo === 'agente' ? 'agente=' + c.x.id : c.x[0] === 'inicio' ? '' : c.x[0];
      return { t: `Abro ${c.tipo === 'seccion' ? 'la sección' : c.tipo === 'flujo' ? 'el flujo' : 'el agente'} «${c.tipo === 'seccion' ? c.x[1] : c.x.nombre}».` };
    }
    const L = buscarCosa(t);
    if (L.length === 1) { const c = L[0]; location.hash = c.tipo === 'flujo' ? 'flujo=' + c.x.id : c.tipo === 'agente' ? 'agente=' + c.x.id : c.x[0] === 'inicio' ? '' : c.x[0]; return { t: `Abro «${c.tipo === 'seccion' ? c.x[1] : c.x.nombre}».` }; }
    return { t: 'Eso todavía no lo entiendo. Probá con alguna de estas:', chips: AYUDA.filter(x => !x.includes('<')) };
  }
  function resumen() {
    const L = pendientes(), h = new Date().getHours(), saludo = h < 12 ? 'Buen día' : h < 20 ? 'Buenas tardes' : 'Buenas noches';
    return L.length ? { t: `${saludo}. Esto es lo que sigue, en orden:`, items: L } : { t: `${saludo}. Todo en orden: nada espera tu OK, no hay errores y las conexiones andan. ¿Qué querés hacer?`, chips: ['horas ahorradas', 'nuevo flujo', 'nuevo agente'] };
  }
  const prenderFlujo = f => prender(f);
  function pintarQS() {
    const box = $('#qs-l'); if (!box) return;
    box.innerHTML = Q.msgs.map(m => m.yo ? `<div class="qs-yo">${esc(m.t)}</div>` : `<div class="qs-el"><p>${m.t}</p>${m.items ? `<ol class="qs-items">${m.items.map(x => `<li><a href="${esc(x.ir)}" data-qs-ir style="--c:${x.c}"><i></i><span>${esc(x.t)}</span>${icon('sig')}</a></li>`).join('')}</ol>` : ''}
      ${m.chips ? `<div class="qs-chips">${m.chips.map(c => `<button type="button" data-qs-chip="${esc(c)}">${esc(c)}</button>`).join('')}</div>` : ''}</div>`).join('');
    box.scrollTop = box.scrollHeight;
  }
  function decir(texto) { Q.msgs.push({ yo: true, t: texto }); Q.msgs.push(entender(texto)); Q.msgs = Q.msgs.slice(-30); pintarQS(); }
  function abrirQS() {
    if (!S.d) return;
    Q.abierto = true; document.body.classList.add('qs-on'); $('#qs').setAttribute('aria-hidden', 'false'); $('#qs-tab').setAttribute('aria-expanded', 'true');
    Q.msgs.push(resumen()); Q.msgs = Q.msgs.slice(-30); pintarQS();
    setTimeout(() => $('#qs-q')?.focus({ preventScroll: true }), 60);
  }
  function cerrarQS() { Q.abierto = false; document.body.classList.remove('qs-on'); $('#qs')?.setAttribute('aria-hidden', 'true'); $('#qs-tab')?.setAttribute('aria-expanded', 'false'); }
  function montarQS() {
    if (!on || $('#qs')) return;
    document.body.insertAdjacentHTML('beforeend', `<button type="button" class="qs-tab" id="qs-tab" aria-controls="qs" aria-expanded="false" title="¿Qué sigue? (${MAC ? '⌘' : 'Ctrl '}J)">${pix('chispa')}<span>¿Qué sigue?</span></button>
      <aside class="qs" id="qs" role="dialog" aria-label="¿Qué sigue?" aria-hidden="true"><header><span class="qs-marca">${pix('chispa')}</span><div><h2>¿Qué sigue?</h2><p>Lo que conviene hacer ahora en Girvo</p></div><button class="round sm" data-qs-cerrar aria-label="Cerrar">${icon('cerrar')}</button></header>
        <div class="qs-l" id="qs-l" aria-live="polite"></div>
        <form class="qs-f" id="qs-f"><input class="inp" id="qs-q" placeholder="Escribí qué querés hacer…" autocomplete="off" aria-label="Qué querés hacer"><button class="btn pri solo" aria-label="Mandar">${icon('sig')}</button></form>
        <p class="qs-pie">Sin IA: entiende órdenes cortas y lo que cambia algo pide confirmación.</p></aside>`);
    $('#qs-tab').addEventListener('click', () => (Q.abierto ? cerrarQS() : abrirQS()));
    $('#qs').addEventListener('click', ev => {
      if (ev.target.closest('[data-qs-cerrar]')) return cerrarQS();
      const c = ev.target.closest('[data-qs-chip]'); if (c) return decir(c.dataset.qsChip);
      if (ev.target.closest('[data-qs-ir]') && matchMedia('(max-width:860px)').matches) cerrarQS();
    });
    $('#qs-f').addEventListener('submit', ev => { ev.preventDefault(); const q = $('#qs-q'); if (!q.value.trim()) return; decir(q.value.trim()); q.value = ''; });
    document.addEventListener('keydown', ev => {
      if ((ev.metaKey || ev.ctrlKey) && ev.key.toLowerCase() === 'j') { ev.preventDefault(); Q.abierto ? cerrarQS() : abrirQS(); }
      if (ev.key === 'Escape' && Q.abierto && !document.body.classList.contains('open') && !Cmd.abierto()) cerrarQS();
    });
  }

  return { on, catalogo, montar: () => montarQS(), vistas: on ? { tablero } : {}, alEntrar: v => { if (v === 'tablero') { T.d = null; cargarTablero(); } }, _entender: entender, _estimar: estimar };
})();
