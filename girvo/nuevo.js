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

  // Dibujos de lo nuevo (misma grilla de 12 que los del riel; app.js los muestra en pixel suave).
  Object.assign(PIX, {
    tablero: ['............', '.........##.', '.........##.', '.....##..##.', '.....##..##.', '.##..##..##.', '.##..##..##.', '.##..##..##.', '.##..##..##.', '............', '############'],
    caja: ['.....##.....', '...######...', '.##########.', '############', '#####..#####', '###.####.###', '####.##.####', '#####..#####', '.####..####.', '...##..##...', '.....##.....'],
    camion: ['............', '#######.....', '#######.....', '#######.###.', '#######.####', '#######.####', '############', '############', '.##....##...', '.##....##...', '............'],
    instagram: ['.##########.', '#..........#', '#.......##.#', '#...####...#', '#..##..##..#', '#..#....#..#', '#..##..##..#', '#...####...#', '#..........#', '#..........#', '.##########.'],
    juntar: ['##..........', '.##.........', '..##........', '...##...#...', '....##..##..', '.....#######', '....##..##..', '...##...#...', '..##........', '.##.........', '##..........'],
    apps: ['#####.......', '#####..###..', '#####....#..', '#####....#..', '#####....#..', '............', '..#....#####', '..#....#####', '..#....#####', '..###..#####', '.......#####'],
    codigo: ['............', '.......##...', '.......##...', '.##...##.##.', '##....##..##', '##...##...##', '.##..##..##.', '....##......', '....##......', '............', '............'],
    chispa: ['.....#......', '.....#......', '....###.....', '..#######...', '....###...#.', '.....#...###', '.....#....#.', '..#.........', '.###........', '..#.........', '............'],
  });
  // Íconos de línea de lo nuevo (fijar datos, grupos, editar).
  Object.assign(I, { fijar: '<path d="M9 4h6l-1 6 3 3v2H7v-2l3-3-1-6zM12 15v5"/>', marco: '<rect x="3.5" y="6" width="17" height="13" rx="3"/><path d="M3.5 10h17M7 3.5h5"/>',
    editar: '<path d="M4 20h4L19 9l-4-4L4 16v4zM13.5 6.5l4 4"/>', candado: '<rect x="5" y="11" width="14" height="9" rx="2.5"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>' });
  PIX.mapa = ['####....####', '####....####', '####....####', '..#......#..', '..########..', '.....##.....', '.....##.....', '....####....', '....####....', '....####....', '............'];
  if (on) { VISTAS.find(v => v[0] === 'base')[1] = 'Datos'; VISTAS.splice(2, 0, ['mapa', 'Mapa', 'mapa', '#BEF264', '#5E9E0C']); VISTAS.splice(5, 0, ['tablero', 'Tablero', 'tablero', '#5EEAD4', '#0E9F8A']); }

  // El catálogo de siempre más el nuevo (lo mismo que hace el motor en sumarCatalogo).
  async function catalogo(c) {
    try {
      const n = await (await fetch('/girvo/catalogo-nuevo.json?v=5')).json();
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
  // Los avisos del vigía del servidor (ut-vigia: la web, las apps, la base, los respaldos, el candado). Los deja en la base después de cada
  // vuelta (propuesta vigia-1612.sql). Sin esa función, o si no hay nada caído, el panel no dice nada del servidor.
  const V = { d: null, t: 0 };
  async function cargarVigia() {
    if (Date.now() - V.t < 60e3) return;
    V.t = Date.now();
    try { const r = await Promise.race([sb.rpc('auto_vigia_ver'), new Promise(ok => setTimeout(() => ok({ error: 'tarda' }), 4000))]); V.d = r.error ? null : r.data || null; } catch { V.d = null; }
  }
  const diaUY = ms => new Date(ms).toLocaleDateString('en-CA', { timeZone: 'America/Montevideo' });
  const horaDe = s => { const ms = s * 1000, h = new Date(ms).toLocaleTimeString('es-UY', { hour: '2-digit', minute: '2-digit', hour12: false, timeZone: 'America/Montevideo' });
    return diaUY(ms) === diaUY(Date.now()) ? 'las ' + h : diaUY(ms) === diaUY(Date.now() - 864e5) ? 'ayer ' + h : new Date(ms).toLocaleDateString('es-UY', { day: 'numeric', month: 'numeric', timeZone: 'America/Montevideo' }) + ' ' + h; };
  const vigiaCallado = () => V.d?.visto && Date.now() - Date.parse(V.d.visto) > 20 * 60e3;
  function avisosVigia() {
    const L = [];
    if (!V.d) return L;
    for (const f of (V.d.fallando || []).slice(0, 6)) L.push({ t: `Servidor · ${f.que}: ${f.falla}${f.desde ? ` (desde ${horaDe(f.desde)})` : ''}`, c: 'var(--deny)', chip: 'servidor' });
    if (vigiaCallado()) L.push({ t: `El vigía del servidor no mira desde hace ${hace(V.d.visto).replace(/^hace /, '')}`, c: 'var(--warn)', chip: 'servidor' });
    return L;
  }
  function pendientes() {
    const d = S.d, L = [];
    if (!d) return L;
    L.push(...avisosVigia());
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
  const AYUDA = ['qué sigue', 'errores', 'horas ahorradas', 'aprobaciones', 'servidor', 'gasto de IA', 'qué está apagado', 'qué está en prueba', 'sin publicar', 'cola', 'motor', 'conexiones',
    'abrí <flujo o agente>', 'apagá <flujo>', 'prendé <flujo>', 'pasá <flujo> a funcionando', 'pasá <flujo> a prueba', 'nuevo flujo', 'nuevo agente'];
  const vivos = () => (S.d.flujos || []).filter(f => !f.archivado);
  const lista = (L, max = 6) => L.slice(0, max);
  // Órdenes cortas que solo cuentan cómo está algo (no cambian nada).
  function consulta(t) {
    const d = S.d;
    if (/servidor|vigia|esta todo (andando|bien)|anda todo|se cayo algo/.test(t)) {
      if (!V.d) return { t: 'Todavía no tengo los avisos del vigía del servidor (falta conectarlo con la base: propuesta vigia-1612.sql). Para mirarlo a mano: consola del servidor → <b>ut vigia</b>.' };
      const F = V.d.fallando || [], h = (V.d.historia || []).slice(-3).reverse();
      const pie = h.length ? `<br><small>Lo último: ${h.map(esc).join(' · ')}</small>` : '';
      if (vigiaCallado()) return { t: `El vigía no mira desde hace ${esc(hace(V.d.visto).replace(/^hace /, ''))}: puede que el servidor esté apagado o que se haya parado su reloj. En la consola del servidor: <b>ut vigia instalar</b>.${pie}` };
      if (!F.length) return { t: `El vigía miró ${esc(hace(V.d.visto))}: todo anda (la web, las apps, la base, los respaldos y el candado).${pie}` };
      return { t: `El vigía dice que ${F.length === 1 ? 'hay algo caído' : `hay ${F.length} cosas caídas`}:`, items: F.map(f => ({ t: `${f.que}: ${f.falla}${f.desde ? ` (desde ${horaDe(f.desde)})` : ''}`, c: 'var(--deny)' })),
        pie: `Qué hacer: entrá a la consola del servidor (Hostinger, «Consola web») y escribí <b>ut revisar</b>. Ahí dice qué falta.${pie}` };
    }
    if (/gast|plata de (la )?ia|cuanto (va|vamos|llevamos)/.test(t)) {
      const G = (d.gasto || []).filter(g => g.usd > 0 || g.tope).sort((a, b) => b.usd - a.usd);
      if (!G.length) return { t: 'Este mes todavía no se gastó nada de IA.' };
      const tot = G.reduce((a, g) => a + Number(g.usd || 0), 0);
      return { t: `Este mes van ${usd(tot)} de IA:`, items: lista(G).map(g => ({ t: `${g.empresa}: ${usd(g.usd)}${g.tope ? ` de ${usd(g.tope)} (${Math.round(g.usd / g.tope * 100)} %)` : ''}`, c: g.tope && g.usd / g.tope >= 0.75 ? 'var(--warn)' : 'var(--pass)' })) };
    }
    if (/apagad/.test(t)) {
      const L = vivos().filter(f => !f.prendido);
      return L.length ? { t: `${L.length === 1 ? 'Hay un flujo apagado' : `Hay ${L.length} flujos apagados`}. ¿Prendo alguno?`, chips: lista(L, 5).map(f => 'prendé ' + f.nombre) } : { t: 'No hay flujos apagados.' };
    }
    if (/en prueba|sombra/.test(t)) {
      const L = vivos().filter(f => f.prendido && f.modo !== 'real');
      return L.length ? { t: `${L.length === 1 ? 'Un flujo está' : `${L.length} flujos están`} en prueba (${L.length === 1 ? 'hace' : 'hacen'} todo menos mandar). Antes de pasarlos, mirá qué habrían hecho:`, chips: lista(L, 5).map(f => 'abrí ' + f.nombre) } : { t: 'No hay flujos prendidos en prueba.' };
    }
    if (/sin publicar|borrador/.test(t)) {
      const L = vivos().filter(f => f.borrador);
      return L.length ? { t: `${L.length === 1 ? 'Un flujo tiene' : `${L.length} flujos tienen`} cambios sin publicar:`, chips: lista(L, 5).map(f => 'abrí ' + f.nombre) } : { t: 'No hay cambios sin publicar.' };
    }
    if (/^cola|trabad/.test(t)) { const c = d.cola || {}; return { t: c.trabados ? `En la cola hay ${c.esperando || 0} esperando y ${c.trabados} trabado${c.trabados > 1 ? 's' : ''}.` : `En la cola hay ${c.esperando || 0} esperando y nada trabado.`, chips: c.trabados ? ['errores'] : undefined }; }
    if (/^motor|version|esta (prendido|andando) el motor/.test(t)) return { t: vivo() ? `El motor está en línea (versión ${esc(d.motor.version)}, dio señal ${esc(hace(d.motor.visto))}).` : d.motor ? `El motor no da señal desde ${esc(hace(d.motor.visto))}. En la consola del servidor: <b>ut revisar</b>.` : 'El motor todavía no está instalado en el servidor.' };
    if (/conexion|clave/.test(t)) { location.hash = 'conexiones'; return { t: d.conexiones_rotas ? `${d.conexiones_rotas === 1 ? 'Una conexión dejó' : `${d.conexiones_rotas} conexiones dejaron`} de andar. Te abro Conexiones.` : 'Las conexiones andan. Te abro Conexiones.' }; }
    if (/^(gracias|ok|dale|listo|joya|buenisimo)\b/.test(t)) return { t: 'De nada. Acá estoy si necesitás algo.' };
    return null;
  }
  const buscarCosa = q => { const w = sinTildes(q).split(/\s+/).filter(x => x.length > 1); if (!w.length) return [];
    const L = [...(S.d.flujos || []).filter(f => !f.archivado).map(f => ({ tipo: 'flujo', x: f, h: sinTildes(f.nombre + ' ' + f.empresa) })), ...(S.d.agentes || []).map(a => ({ tipo: 'agente', x: a, h: sinTildes(a.nombre + ' ' + a.empresa) })),
      ...VISTAS.map(v => ({ tipo: 'seccion', x: v, h: sinTildes(v[1]) }))];
    return L.filter(c => w.every(p => c.h.includes(p))); };
  function entender(texto) {
    const t = sinTildes(texto).replace(/[¿?¡!.]/g, ' ').replace(/\s+/g, ' ').trim();
    if (!t || /^(que sigue|q sigue|pendientes?|que hay|que hago|resumen|hola|buenas)/.test(t)) return resumen();
    if (/^(ayuda|que (sabes|entendes|podes))/.test(t)) return { t: 'Por ahora entiendo órdenes cortas. Probá con:', chips: AYUDA.filter(x => !x.includes('<')) };
    const pasa = t.match(/^(pasa|pasar|pone|poner)\s+(el |la )?(flujo )?(.+?)\s+(a|en)\s+(funcionando|real|prueba|sombra)$/);
    if (pasa) {
      const fl = buscarCosa(pasa[4]).filter(c => c.tipo === 'flujo'), real = /funcionando|real/.test(pasa[6]), verbo = real ? 'funcionando' : 'prueba';
      if (!fl.length) return { t: `No encontré un flujo que se llame «${esc(pasa[4])}».` };
      if (fl.length > 1) return { t: `Encontré ${fl.length}. ¿Cuál?`, chips: fl.slice(0, 5).map(x => `pasá ${x.x.nombre} a ${verbo}`) };
      const f = fl[0].x;
      if (!f.prendido) return { t: `«${esc(f.nombre)}» está apagado: primero prendelo.`, chips: ['prendé ' + f.nombre] };
      if ((f.modo === 'real') === real) return { t: `«${esc(f.nombre)}» ya está en ${verbo}.` };
      modoFlujo(f);   // de app.js: pasar a funcionando pide confirmación
      return { t: real ? `Para pasar «${esc(f.nombre)}» a funcionando confirmá en la ventana.` : `«${esc(f.nombre)}» vuelve a prueba: no manda nada.` };
    }
    if (/error|falla|fallo/.test(t)) { location.hash = 'ejecuciones&solo=error'; return { t: 'Te abro las ejecuciones con error.' }; }
    if (/aprob|espera/.test(t)) { const n = S.d.aprobaciones.length; if (n) location.hash = ''; return { t: n ? `Hay ${n} esperando tu OK: están arriba de todo en Inicio.` : 'No hay nada esperando tu aprobación.' }; }
    if (/hora|ahorr|tablero|cuanto (hizo|hicieron)/.test(t)) { location.hash = 'tablero'; const e = T.d || (S.d && estimar()), m = e ? totalMin((e.serie || []).reduce((a, s) => sumar(a, s.acciones), {})) : 0; return { t: `En los últimos ${T.dias} días los agentes y los flujos ahorraron unas ${horas(m)}. Te abro el tablero con el detalle.` }; }
    if (/^nuevo flujo|^crea(r|me)? un flujo|^arma(r|me)? un flujo/.test(t)) { location.hash = 'flujos'; setTimeout(() => flujoNuevo(), 80); return { t: 'Abro «Nuevo flujo»: elegí la empresa y de dónde arrancar.' }; }
    if (/^nuevo agente|^crea(r|me)? un agente/.test(t)) { location.hash = 'agente=nuevo'; return { t: 'Abro «Nuevo agente».' }; }
    const orden = t.match(/^(apaga|apagar|prende|prender|abri|abrir|ir a|anda a|mostrame|mostra|ver)\s+(el |la |los |las |a )?(flujo |agente |seccion )?(.*)$/);
    if (orden) {
      const [, v, , , q] = orden, L = buscarCosa(q), apagar = /^apaga/.test(v), prender = /^prende/.test(v);
      if (!L.length) return (!apagar && !prender && consulta(q)) || { t: `No encontré nada que se llame «${esc(q)}». Probá con una parte del nombre.` };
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
    const c0 = consulta(t); if (c0) return c0;
    const L = buscarCosa(t);
    if (L.length === 1) { const c = L[0]; location.hash = c.tipo === 'flujo' ? 'flujo=' + c.x.id : c.tipo === 'agente' ? 'agente=' + c.x.id : c.x[0] === 'inicio' ? '' : c.x[0]; return { t: `Abro «${c.tipo === 'seccion' ? c.x[1] : c.x.nombre}».` }; }
    return { t: 'Eso todavía no lo entiendo. Probá con alguna de estas:', chips: AYUDA.filter(x => !x.includes('<')) };
  }
  function resumen() {
    const L = pendientes(), h = new Date().getHours(), saludo = h < 12 ? 'Buen día' : h < 20 ? 'Buenas tardes' : 'Buenas noches';
    return L.length ? { t: `${saludo}. Esto es lo que sigue, en orden:`, items: L } : { t: `${saludo}. Todo en orden: nada espera tu OK, no hay errores y las conexiones andan. ¿Qué querés hacer?`, chips: ['horas ahorradas', 'nuevo flujo', 'nuevo agente'] };
  }
  const prenderFlujo = f => prender(f);
  const modoFlujo = f => modo(f);
  function pintarQS() {
    const box = $('#qs-l'); if (!box) return;
    const item = x => x.ir ? `<a href="${esc(x.ir)}" data-qs-ir style="--c:${x.c}"><i></i><span>${esc(x.t)}</span>${icon('sig')}</a>`
      : x.chip ? `<button type="button" data-qs-chip="${esc(x.chip)}" style="--c:${x.c}"><i></i><span>${esc(x.t)}</span>${icon('sig')}</button>` : `<span class="qs-dato" style="--c:${x.c}"><i></i><span>${esc(x.t)}</span></span>`;
    box.innerHTML = Q.msgs.map(m => m.yo ? `<div class="qs-yo">${esc(m.t)}</div>` : `<div class="qs-el"><p>${m.t}</p>${m.items ? `<ol class="qs-items">${m.items.map(x => `<li>${item(x)}</li>`).join('')}</ol>` : ''}${m.pie ? `<p class="qs-pie2">${m.pie}</p>` : ''}
      ${m.chips ? `<div class="qs-chips">${m.chips.map(c => `<button type="button" data-qs-chip="${esc(c)}">${esc(c)}</button>`).join('')}</div>` : ''}</div>`).join('');
    box.scrollTop = box.scrollHeight;
  }
  function decir(texto) { Q.msgs.push({ yo: true, t: texto }); Q.msgs.push(entender(texto)); Q.msgs = Q.msgs.slice(-30); pintarQS(); }
  async function abrirQS() {
    if (!S.d) return;
    Q.abierto = true; document.body.classList.add('qs-on'); $('#qs').setAttribute('aria-hidden', 'false'); $('#qs-tab').setAttribute('aria-expanded', 'true');
    await cargarVigia();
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


  // ── Mapa del sistema (19/12, idea del video «AI Sales Department»): todo lo que tiene armado una empresa en una pantalla.
  //    Dos formas de verlo para comparar: «Carriles» (por dónde entra cada cosa, con los agentes en una franja, como el video)
  //    y «Recorrido» (de dónde viene → qué flujo lo toma → qué agente lo atiende → adónde va).
  //    Lee los dibujos con auto_flujo y los agentes con auto_agente (lo mismo que ya usa la página): no necesita nada nuevo en la base.
  const MP = { emp: null, forma: 'carriles', z: 1, defs: new Map(), ags: new Map(), cargando: false, sl: 0, st: 0 };
  try { const f = localStorage.getItem('girvo.mapa.forma'); if (f === 'carriles' || f === 'recorrido') MP.forma = f; } catch { /* sin permiso */ }
  const ENTRADAS = [['wa', 'Llega por WhatsApp', 'wa', b => b === 'whatsapp.entra'], ['ig', 'Llega por Instagram', 'instagram', b => b.startsWith('instagram')],
    ['correo', 'Llega un correo', 'correo', b => b === 'correo.entra'], ['apps', 'Desde las apps', 'aviso', b => ['disparo.aviso', 'disparo.pedido', 'disparo.evento'].includes(b)], ['mcp', 'Lo llama una IA', 'mcp', b => b === 'disparo.mcp'],
    ['reloj', 'Con el reloj', 'reloj', b => ['disparo.hora', 'disparo.cada'].includes(b)], ['sub', 'Lo llama otro flujo', 'flujo', b => b === 'disparo.flujo'],
    ['falla', 'Cuando algo falla', 'falla', b => b === 'disparo.falla'], ['otro', 'Otras entradas', 'nuevo', () => true]];
  const DESTINOS = [['wa', 'WhatsApp', 'wa', ['whatsapp.responder', 'whatsapp.enviar', 'whatsapp.avisarme']], ['olumi', 'Olumi', 'olumi', ['olumi.crear', 'olumi.pedido']],
    ['app', 'La app que preguntó', 'responder', ['webhook.responder']], ['web', 'Otro sistema (web)', 'web', ['web.pedido', 'mcp.usar']], ['cuentas', 'Planilla, correo o agenda', 'planilla', ['hoja.sumar', 'correo.enviar', 'agenda.crear']], ['mem', 'Memoria', 'memoria', ['memoria.guardar']]];
  const TOOL_DEST = { olumi_pedido: 'olumi', oportunidad_calificar: 'olumi', persona_pasar: 'wa' };
  const empresasConAlgo = () => S.d.empresas.filter(e => S.d.flujos.some(f => f.org === e.id && !f.archivado) || S.d.agentes.some(a => a.org === e.id));
  const flujosDe = org => S.d.flujos.filter(f => f.org === org && !f.archivado);
  async function cargarMapa() {
    if (MP.cargando) return; MP.cargando = true;
    try {
      const fs = flujosDe(MP.emp).filter(f => MP.defs.get(f.id)?.v !== f.actualizado + '|' + f.version), as = S.d.agentes.filter(a => a.org === MP.emp && !MP.ags.has(a.id));
      await Promise.all([...fs.slice(0, 40).map(async f => { const { data } = await sb.rpc('auto_flujo', { flujo: f.id }); if (data) MP.defs.set(f.id, { v: f.actualizado + '|' + f.version, def: data.definicion || { nodos: [], enlaces: [] }, error: data.si_falla_flujo || null }); }),
        ...as.map(async a => { const { data } = await sb.rpc('auto_agente', { agente: a.id }); if (data) MP.ags.set(a.id, data); })]);
    } finally { MP.cargando = false; }
    if (S.vista === 'mapa') dibujar(); else if (S.vista === 'agentes' && !Ag.abierto()) dibujar();
  }
  // Los pasos en el orden en que corren (desde el disparador, siguiendo los cables).
  function enOrden(def) {
    const ns = def.nodos || [], ini = ns.find(n => bloque(n.bloque).categoria === 'cuando') || ns[0], vist = new Set(), L = [];
    const cola = ini ? [ini.id] : [];
    while (cola.length) { const id = cola.shift(); if (vist.has(id)) continue; vist.add(id); const n = ns.find(x => x.id === id); if (n) L.push(n); (def.enlaces || []).filter(e => e.de === id).forEach(e => cola.push(e.a)); }
    return [...L, ...ns.filter(n => !vist.has(n.id))];
  }
  function leer(f) {
    const x = MP.defs.get(f.id), def = x?.def || { nodos: [], enlaces: [] }, ns = enOrden(def), trig = ns.find(n => bloque(n.bloque).categoria === 'cuando');
    const b = trig?.bloque || disparoDe(f.bloques) || '', ent = ENTRADAS.find(e => e[3](b))[0];
    const agentes = [...new Set(def.nodos.filter(n => n.bloque === 'ia.agente' && n.ajustes?.agente).map(n => n.ajustes.agente))];
    const llama = [...new Set(def.nodos.filter(n => n.bloque === 'flujo.llamar' && n.ajustes?.flujo).map(n => n.ajustes.flujo))];
    const dest = DESTINOS.filter(d => def.nodos.some(n => d[3].includes(n.bloque))).map(d => d[0]);
    return { f, ns, trig, ent, agentes, llama, dest, error: x?.error, listo: !!x };
  }
  const herramientasDe = a => { const H = S.cat.agentes?.herramientas || {}, cfg = a?.config?.herramientas || {};
    return Object.entries(cfg).filter(([, v]) => v?.on).map(([k, v]) => { const m = k.startsWith('mod_') && (S.d.modulos || []).find(x => 'mod_' + x.slug === k), h = H[k];
      return { k, t: h?.titulo || m?.titulo || k, efecto: !!(h?.efecto ?? (m && m.metodo && m.metodo !== 'GET')), aprobar: !!v.aprobar }; }); };
  // Tarjeta de un agente: lo que hace, a la vista, sin abrirlo.
  function tarjetaAgente(a, chico) {
    const det = MP.ags.get(a.id), cfg = det?.config || {}, mem = cfg.memoria || {}, hs = det ? herramientasDe(det) : [], usan = det?.flujos || [];
    const p = Math.min(100, a.gasto / (a.tope || 10) * 100), nm = S.cat.agentes?.modelos?.[a.modelo]?.nombre || a.modelo || '';
    const chip = (txt, cl = '', ic = '') => `<span class="ch ${cl}">${ic}${esc(txt)}</span>`;
    return `<article class="tag-ag${chico ? ' chico' : ''}${a.prendido ? '' : ' apagado'}" data-ag-id="${a.id}">
      <header><span class="teja" style="--g:#A78BFA">${glifo('agente')}</span><div><h3><a href="#agente=${a.id}">${esc(a.nombre)}</a></h3><small>${esc(a.empresa)}${nm ? ' · ' + esc(nm) : ''}</small></div>
        <span class="state" style="--c:${a.prendido ? 'var(--pass)' : 'var(--muted)'}">${a.prendido ? 'Prendido' : 'Apagado'}</span></header>
      ${chico || !a.descripcion ? '' : `<p class="note">${esc(a.descripcion)}</p>`}
      <div class="filas">
        <div><b>Herramientas</b><span>${det ? (hs.length ? hs.map(h => chip(h.t, h.efecto ? (h.aprobar ? 'pide' : 'actua') : 'lee', h.efecto && h.aprobar ? icon('candado') : '')).join('') : '<i class="nada">Ninguna: solo conversa</i>') : '<i class="cargando"></i>'}</span></div>
        <div><b>Memoria</b><span>${det ? [mem.persona !== false ? chip(`Recuerda a ${a.personas} persona${a.personas === 1 ? '' : 's'}`) : chip('No recuerda personas', 'apagada'), chip(`Lee ${mem.charla ?? 12} mensajes de la charla`),
          mem.conocimiento !== false && a.documentos ? chip(`Busca en ${a.documentos} documento${a.documentos === 1 ? '' : 's'}`) : ''].join('') : '<i class="cargando"></i>'}</span></div>
        ${chico ? '' : `<div><b>Lo usan</b><span>${det ? (usan.length ? usan.map(f => `<a class="ch flujo" href="#flujo=${f.id}">${esc(f.nombre)}</a>`).join('') : '<i class="nada">Ningún flujo todavía</i>') : '<i class="cargando"></i>'}</span></div>`}
      </div>
      <footer><span${Con.costo(a.id) ? ` title="${esc(Con.costo(a.id, a.tope || 10))}"` : ''}>${usd(a.gasto)} de ${usd(a.tope || 10)} este mes${Con.costo(a.id) ? ' · ' + Con.porMensaje(a.id) + ' por mensaje' : ''}</span><span class="barra"><i style="width:${p}%;--c:${p >= 100 ? 'var(--deny)' : p >= 75 ? 'var(--warn)' : '#A78BFA'}"></i></span></footer></article>`;
  }
  function agentesLista() {
    const ags = S.d.agentes || [];
    if (ags.some(a => !MP.ags.has(a.id)) && !MP.cargando) setTimeout(async () => { if (MP.cargando) return; MP.cargando = true;
      try { await Promise.all(ags.filter(a => !MP.ags.has(a.id)).map(async a => { const { data } = await sb.rpc('auto_agente', { agente: a.id }); if (data) MP.ags.set(a.id, data); })); } finally { MP.cargando = false; }
      if (S.vista === 'agentes' && !Ag.abierto()) dibujar(); }, 0);
    return titulo('Agentes', 'Un agente piensa con sus instrucciones, recuerda a cada persona, busca en los documentos de su empresa y usa herramientas. Se pone a trabajar desde un flujo con el paso «Agente».', `<a class="btn pri" href="#agente=nuevo">${icon('mas')}Nuevo agente</a>`)
      + (ags.length ? `<div class="ags-grid">${ags.map(a => tarjetaAgente(a)).join('')}</div><p class="note leyenda"><span class="ch lee">Solo lee</span><span class="ch actua">Hace algo</span><span class="ch pide">${icon('candado')}Pide tu OK antes</span></p>`
        : '<div class="item"><p class="note">Todavía no hay agentes. Tocá «Nuevo agente» y elegí una plantilla: el asistente de WhatsApp ya viene armado.</p></div>');
  }
  function tarjetaFlujo(x) {
    const f = x.f, est = !f.prendido ? ['Apagado', 'var(--muted)'] : f.modo === 'real' ? ['Funcionando', 'var(--pass)'] : ['En prueba', 'var(--warn)'], pasos = x.ns.filter(n => n !== x.trig);
    return `<a class="mp-fl${f.prendido ? '' : ' apagado'}" href="#flujo=${f.id}" data-mp-fl="${f.id}" draggable="false">
      <header>${teja(x.trig?.bloque || disparoDe(f.bloques), true)}<b>${esc(f.nombre || f.receta)}</b><span class="punto" style="--c:${est[1]}" title="${est[0]}"></span></header>
      <span class="chs">${x.listo ? pasos.slice(0, 6).map(n => `<span class="ch" style="--g:${colorDe(n.bloque)}">${esc(n.nombre.length > 20 ? n.nombre.slice(0, 19) + '…' : n.nombre)}</span>`).join('') + (pasos.length > 6 ? `<span class="ch mas">+${pasos.length - 6}</span>` : '') : '<i class="cargando"></i>'}</span>
      <footer><span>${f.hoy} hoy</span>${f.errores ? `<span class="err">${f.errores} con error</span>` : ''}${f.borrador ? '<span>Borrador</span>' : ''}<span class="sp">${chispa(f.semana)}</span></footer></a>`;
  }
  // La tubería: cómo le fue hoy a lo que entró (de lo último que registró el motor).
  function tuberia(org, X) {
    const nombres = new Set(flujosDe(org).map(f => f.id)), desde = (Date.parse(S.d.ahora) || Date.now()) - 864e5;
    const cs = corridas((S.d.ejecuciones || []).filter(e => nombres.has(e.flujo_id) && Date.parse(e.creado) > desde));
    const conAgente = cs.filter(c => c.pasos.some(p => { const x = X.find(y => y.f.id === p.flujo_id); return x?.ns.some(n => n.id === p.nodo && n.bloque === 'ia.agente'); })).length;
    const esperan = (S.d.aprobaciones || []).filter(a => nombres.has(a.flujo_id)).length;
    const E = [['Entraron', cs.length, '#6AA8FF'], ['Los vio un agente', conAgente, '#A78BFA'], ['Esperan tu OK', esperan, '#F0BE62'], ['Terminaron bien', cs.filter(c => c.estado === 'listo').length, '#4ADE80'], ['Con error', cs.filter(c => c.estado === 'error' || c.estado === 'reintenta').length, '#F87171']];
    return `<div class="mp-tubo" aria-label="Cómo le fue hoy a lo que entró">${E.map(([t, n, c]) => `<span style="--c:${c}"><b>${n}</b>${t}</span>`).join('')}<small>Últimas 24 horas, de lo último que registró el motor</small></div>`;
  }
  function mapa() {
    const emps = empresasConAlgo();
    if (!emps.some(e => e.id === MP.emp)) MP.emp = (emps.find(e => S.d.flujos.some(f => f.org === e.id && f.prendido)) || emps[0])?.id || null;
    const cab = titulo('Mapa', 'Todo lo que tiene armada una empresa, de un vistazo: por dónde entra cada cosa, quién la atiende y adónde va.', `
      ${emps.length > 1 ? `<select class="inp chico" id="mp-emp" aria-label="Empresa">${emps.map(e => `<option value="${e.id}" ${e.id === MP.emp ? 'selected' : ''}>${esc(e.nombre)}</option>`).join('')}</select>` : ''}
      <span class="seg" role="tablist" aria-label="Forma del mapa"><button data-mp-forma="carriles" aria-pressed="${MP.forma === 'carriles'}">Carriles</button><button data-mp-forma="recorrido" aria-pressed="${MP.forma === 'recorrido'}">Recorrido</button></span>
      <span class="seg solo-compu" aria-label="Zoom"><button data-mp-z="ver" title="Ver todo en la pantalla">Ver todo</button><button data-mp-z="100" title="Tamaño real">100 %</button></span>`);
    if (!MP.emp) return cab + '<div class="item"><p class="note">Todavía no hay flujos ni agentes. Creá el primero desde Flujos.</p></div>';
    const fs = flujosDe(MP.emp), ags = S.d.agentes.filter(a => a.org === MP.emp);
    if (fs.some(f => MP.defs.get(f.id)?.v !== f.actualizado + '|' + f.version) || ags.some(a => !MP.ags.has(a.id))) setTimeout(cargarMapa, 0);
    const X = fs.map(leer), porId = new Map(X.map(x => [x.f.id, x]));
    let cuerpo;
    if (MP.forma === 'carriles') {
      const carriles = ENTRADAS.map(e => [e, X.filter(x => x.ent === e[0])]).filter(([, L]) => L.length);
      cuerpo = `<div class="mp-carriles">${carriles.map(([e, L]) => `<section class="mp-col" data-col="${e[0]}"><h2><span class="teja ch" style="--g:${colorDe(L[0].trig?.bloque || 'disparo.aviso')}">${glifo(e[2])}</span>${e[1]}<i>${L.length}</i></h2>${L.map(tarjetaFlujo).join('')}</section>`).join('')
          || '<p class="note">Esta empresa no tiene flujos.</p>'}</div>
        ${ags.length ? `<section class="mp-franja"><h2><span class="teja ch" style="--g:#A78BFA">${glifo('agente')}</span>Agentes de ${esc(S.d.empresas.find(e => e.id === MP.emp)?.nombre || '')}<i>${ags.length}</i></h2><div class="mp-ags">${ags.map(a => tarjetaAgente(a, true)).join('')}</div></section>` : ''}`;
    } else {
      const ents = ENTRADAS.filter(e => X.some(x => x.ent === e[0])), usados = new Set(X.flatMap(x => x.agentes)), agsU = ags.filter(a => usados.has(a.id) || true);
      const dests = DESTINOS.filter(d => X.some(x => x.dest.includes(d[0])) || agsU.some(a => herramientasDe(MP.ags.get(a.id)).some(h => TOOL_DEST[h.k] === d[0])));
      const caja = (id, t, g, sub) => `<div class="mp-nodo" data-mp="${id}"><span class="teja ch" style="--g:${sub}">${glifo(g)}</span><b>${esc(t)}</b></div>`;
      cuerpo = `<div class="mp-rec"><section><h2>Llega por</h2>${ents.map(e => caja('e-' + e[0], e[1].replace(/^Llega (por|un) /, '').replace(/^./, c => c.toUpperCase()), e[2], colorDe(X.find(x => x.ent === e[0])?.trig?.bloque || 'disparo.aviso'))).join('')}</section>
        <section><h2>Lo toma</h2>${[...X].sort((p, q) => ENTRADAS.findIndex(e => e[0] === p.ent) - ENTRADAS.findIndex(e => e[0] === q.ent)).map(tarjetaFlujo).join('') || '<p class="note">Sin flujos.</p>'}</section>
        <section><h2>Lo atiende</h2>${agsU.length ? agsU.map(a => tarjetaAgente(a, true)).join('') : '<p class="note">Sin agentes: los flujos trabajan solos.</p>'}</section>
        <section><h2>Termina en</h2>${dests.map(d => caja('d-' + d[0], d[1], d[2], '#4ADE80')).join('') || '<p class="note">Nada sale afuera.</p>'}</section></div>`;
    }
    setTimeout(() => cablesMapa(X, porId), 0);
    return cab + tuberia(MP.emp, X) + `<div class="mp-w" id="mp-w"><div class="mp" id="mp" style="--z:${MP.z}">${cuerpo}<svg class="mp-cables" id="mp-cables" aria-hidden="true"></svg></div></div>
      <p class="note leyenda"><span><i class="l ag"></i>usa al agente</span><span><i class="l ll"></i>llama a otro flujo</span><span><i class="l er"></i>si falla, avisa a</span>${MP.forma === 'recorrido' ? '<span><i class="l en"></i>entra y sale</span>' : ''}<span class="solo-compu">${MAC ? '⌘' : 'Ctrl'} + rueda para acercar · arrastrá el fondo para moverte</span></p>`;
  }
  // Las líneas del mapa se dibujan después de acomodar las tarjetas, midiendo dónde quedó cada una.
  function cablesMapa(X, porId) {
    const mp = $('#mp'), svg = $('#mp-cables'), w = $('#mp-w'); if (!mp || !svg) return;
    w.scrollLeft = MP.sl; w.scrollTop = MP.st;
    if (matchMedia('(max-width:860px)').matches) { svg.innerHTML = ''; return; }
    const R = mp.getBoundingClientRect(), z = MP.z, caja = el => { const r = el.getBoundingClientRect(); return { l: (r.left - R.left) / z, r: (r.right - R.left) / z, t: (r.top - R.top) / z, b: (r.bottom - R.top) / z, cy: (r.top + r.height / 2 - R.top) / z, cx: (r.left + r.width / 2 - R.left) / z }; };
    svg.setAttribute('width', mp.scrollWidth); svg.setAttribute('height', mp.scrollHeight);
    const L = [], de = (a, b, cl) => { if (!a || !b) return; const A = caja(a), B = caja(b);
      if (B.l > A.r + 8) { const k = Math.max(30, (B.l - A.r) / 2); L.push(`<path class="${cl}" d="M${A.r} ${A.cy}C${A.r + k} ${A.cy} ${B.l - k} ${B.cy} ${B.l} ${B.cy}"/>`); }
      else if (B.r < A.l - 8) { const k = Math.max(30, (A.l - B.r) / 2); L.push(`<path class="${cl}" d="M${A.l} ${A.cy}C${A.l - k} ${A.cy} ${B.r + k} ${B.cy} ${B.r} ${B.cy}"/>`); }
      else { const [s, e] = B.t > A.b ? [[A.cx, A.b], [B.cx, B.t]] : [[A.cx, A.t], [B.cx, B.b]], k = Math.max(26, Math.abs(e[1] - s[1]) / 2), sg = e[1] > s[1] ? 1 : -1; L.push(`<path class="${cl}" d="M${s[0]} ${s[1]}C${s[0]} ${s[1] + k * sg} ${e[0]} ${e[1] - k * sg} ${e[0]} ${e[1]}"/>`); } };
    const fl = id => mp.querySelector(`[data-mp-fl="${id}"]`), ag = id => mp.querySelector(`[data-ag-id="${id}"]`);
    for (const x of X) {
      x.agentes.forEach(a => de(fl(x.f.id), ag(a), 'ag'));
      x.llama.forEach(o => porId.has(o) && de(fl(x.f.id), fl(o), 'll'));
      if (x.error && porId.has(x.error)) de(fl(x.f.id), fl(x.error), 'er');
      if (MP.forma === 'recorrido') { de(mp.querySelector(`[data-mp="e-${x.ent}"]`), fl(x.f.id), 'en');
        x.dest.forEach(d => de(fl(x.f.id), mp.querySelector(`[data-mp="d-${d}"]`), 'en')); }
    }
    if (MP.forma === 'recorrido') for (const a of S.d.agentes.filter(a => a.org === MP.emp)) herramientasDe(MP.ags.get(a.id)).forEach(h => TOOL_DEST[h.k] && de(ag(a.id), mp.querySelector(`[data-mp="d-${TOOL_DEST[h.k]}"]`), 'en'));
    svg.innerHTML = L.join('');
  }
  function zoomMapa(z, cx, cy) {
    const w = $('#mp-w'), mp = $('#mp'); if (!w || !mp) return;
    const r = w.getBoundingClientRect(), antes = MP.z; z = Math.max(0.35, Math.min(1.4, z));
    const px = (cx ?? r.left + r.width / 2) - r.left, py = (cy ?? r.top + r.height / 2) - r.top, ex = (w.scrollLeft + px) / antes, ey = (w.scrollTop + py) / antes;
    MP.z = z; mp.style.setProperty('--z', z); w.scrollLeft = MP.sl = ex * z - px; w.scrollTop = MP.st = ey * z - py;
  }
  function verTodo() {
    const w = $('#mp-w'), mp = $('#mp'); if (!w || !mp) return;
    mp.style.setProperty('--z', 1); const z = Math.min(1, (w.clientWidth - 8) / mp.scrollWidth, (w.clientHeight - 8) / mp.scrollHeight);
    MP.z = Math.max(0.35, z); mp.style.setProperty('--z', MP.z); w.scrollLeft = w.scrollTop = MP.sl = MP.st = 0;
  }
  if (on) {
    document.addEventListener('click', ev => {
      if (S.vista !== 'mapa' || S.f) return;
      const fo = ev.target.closest('[data-mp-forma]'); if (fo) { MP.forma = fo.dataset.mpForma; try { localStorage.setItem('girvo.mapa.forma', MP.forma); } catch { /* sin permiso */ } MP.sl = MP.st = 0; return dibujar(); }
      const zz = ev.target.closest('[data-mp-z]'); if (zz) return zz.dataset.mpZ === 'ver' ? verTodo() : zoomMapa(1);
      if (MP.movio && ev.target.closest('#mp-w')) { ev.preventDefault(); ev.stopPropagation(); MP.movio = false; }
    }, true);
    document.addEventListener('change', ev => { if (ev.target.id === 'mp-emp') { MP.emp = ev.target.value; MP.sl = MP.st = 0; dibujar(); } });
    document.addEventListener('wheel', ev => { if (S.vista !== 'mapa' || S.f || !(ev.ctrlKey || ev.metaKey) || !ev.target.closest?.('#mp-w')) return; ev.preventDefault(); zoomMapa(MP.z * Math.exp(-Math.max(-25, Math.min(25, ev.deltaY * (ev.deltaMode ? 16 : 1))) * 0.012), ev.clientX, ev.clientY); }, { passive: false });   // pellizco del trackpad: parejo, no a saltos
    let mz0 = 1; for (const g of ['gesturestart', 'gesturechange']) document.addEventListener(g, ev => { if (S.vista !== 'mapa' || S.f || !ev.target.closest?.('#mp-w')) return; ev.preventDefault(); if (g === 'gesturestart') mz0 = MP.z; else zoomMapa(mz0 * ev.scale, ev.clientX, ev.clientY); });   // Safari
    document.addEventListener('scroll', ev => { if (ev.target?.id === 'mp-w') { MP.sl = ev.target.scrollLeft; MP.st = ev.target.scrollTop; } }, true);
    let pan = null;
    document.addEventListener('pointerdown', ev => { if (S.vista !== 'mapa' || S.f || ev.button !== 0 || ev.pointerType === 'touch') return; const w = ev.target.closest?.('#mp-w'); if (!w || ev.target.closest('select,button,input')) return;
      pan = { x: ev.clientX, y: ev.clientY, sl: w.scrollLeft, st: w.scrollTop, w }; MP.movio = false; });
    document.addEventListener('pointermove', ev => { if (!pan) return; const dx = ev.clientX - pan.x, dy = ev.clientY - pan.y; if (!MP.movio && Math.hypot(dx, dy) < 6) return;
      MP.movio = true; pan.w.classList.add('pan'); pan.w.scrollLeft = pan.sl - dx; pan.w.scrollTop = pan.st - dy; });
    document.addEventListener('pointerup', () => { if (pan) { pan.w.classList.remove('pan'); pan = null; } });
    addEventListener('resize', () => { if (S.vista === 'mapa' && !S.f && $('#mp')) { const X = flujosDe(MP.emp).map(leer); cablesMapa(X, new Map(X.map(x => [x.f.id, x]))); } });
  }

  return { on, catalogo, montar: () => montarQS(), vistas: on ? { tablero, mapa, agentes: agentesLista } : {}, alEntrar: v => { if (v === 'tablero') { T.d = null; cargarTablero(); } }, _entender: entender, _estimar: estimar, _vigia: V };
})();
