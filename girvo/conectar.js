// Girvo · lo nuevo del 22/12 (con «Probar lo nuevo»): copiloto, entrar con Google o Microsoft, MCP, qué depende de cada cosa y cuánto cuesta cada mensaje.
// Usa lo de app.js, editor.js y agentes.js. El motor hace el trabajo: la página lo pide con auto_pedir y espera la respuesta con auto_agente_corrida.
const Con = (() => {
  const on = typeof Nuevo === 'object' && Nuevo.on;
  Object.assign(PIX, {
    planilla: ['############', '############', '##..##..####', '############', '##..##..####', '##..##..####', '############', '##..##..####', '##..##..####', '############', '############'],
    agenda: ['..##....##..', '############', '############', '############', '#..........#', '#.##.##.##.#', '#.##.##.##.#', '#..........#', '#.##.##....#', '#.##.##....#', '############'],
    mcp: ['..##....##..', '..##....##..', '..##....##..', '.##########.', '.##########.', '.##########.', '..########..', '...######...', '....####....', '.....##.....', '.....##.....'],
  });
  const alDia = () => motorDesde('0.7.0');
  async function pedir(org, que, datos, max = 60e3) {
    const { data, error } = await sb.rpc('auto_pedir', { org, que, datos });
    if (error) return { error: /auto_pedir|PGRST202/.test(error.message + error.code) ? 'El motor del servidor todavía no tiene esto: hay que instalar la versión nueva.' : /sin_permiso/.test(error.message) ? 'Tu cuenta mira este flujo, pero no lo puede cambiar.' : 'No se pudo pedir: ' + error.message };
    for (const t0 = Date.now(); Date.now() - t0 < max; await new Promise(r => setTimeout(r, 1200))) {
      const { data: L } = await sb.rpc('auto_agente_corrida', { corrida: data }), f = (L || []).find(x => x.estado === 'fin' || x.estado === 'error');
      if (f) return { ...f.detalle, gasto: Number(f.gasto || 0), ms: f.ms };
    }
    return { error: vivo() ? 'Tardó demasiado. Probá de nuevo.' : 'El motor no está en línea: queda esperando.' };
  }

  // ── Qué depende de esto ──
  let U = null;
  async function cargar() { if (!on) return; const { data } = await sb.rpc('auto_usos'); if (data?.flujos) U = data; }
  const defecto = (b, k) => (S.cat.bloques[b]?.campos || []).find(c => c.k === k)?.d || '';
  function clavesDe(p) {
    const b = p.bloque || '', mod = b.startsWith('mod.') && (S.d.modulos || []).find(m => m.slug === b.slice(4));
    return [p.conexion || defecto(b, 'conexion'), p.secreto || defecto(b, 'secreto'), mod && mod.conexion, /^whatsapp\./.test(b) && b !== 'whatsapp.frenos' && 'evolution', /^olumi\.|^correo\.bandeja/.test(b) && 'entrada', b === 'audio.texto' && 'groq',
      ...(b === 'ia.pensar' ? ['gemini', 'groq'] : []), ...(b === 'ia.escribir' ? (Array.isArray(p.modelos) ? p.modelos : [].concat(defecto(b, 'modelos'))).map(m => S.cat.agentes.modelos[m]?.clave) : [])].filter(Boolean);
  }
  const HERR = { olumi_consultar: 'entrada', olumi_pedido: 'entrada', persona_pasar: 'evolution' };
  const clavesDeAgente = a => [...(a.modelos || []).map(m => S.cat.agentes.modelos[m]?.clave), ...(a.mcp || []), ...Object.entries(a.herramientas || {}).flatMap(([k, c]) => [c, HERR[k], k.startsWith('mod_') && (S.d.modulos || []).find(m => m.slug === k.slice(4))?.conexion])].filter(Boolean);
  const usa = (org, k) => (!U ? null : [...U.flujos.filter(f => f.org === org && (f.pasos || []).some(p => clavesDe(p).includes(k))).map(f => ({ ...f, ir: 'flujo=' + f.id })), ...U.agentes.filter(a => a.org === org && clavesDeAgente(a).includes(k)).map(a => ({ ...a, ir: 'agente=' + a.id, ag: true }))]);
  const usaModulo = slug => (!U ? null : [...U.flujos.filter(f => (f.pasos || []).some(p => p.bloque === 'mod.' + slug)).map(f => ({ ...f, ir: 'flujo=' + f.id })), ...U.agentes.filter(a => 'mod_' + slug in (a.herramientas || {})).map(a => ({ ...a, ir: 'agente=' + a.id, ag: true }))]);
  const enlaces = (L, max = 4) => (!L ? '' : !L.length ? '<span class="usan">Nada lo usa todavía</span>' : `<span class="usan">Lo usa${L.length > 1 ? 'n' : ''} ${L.slice(0, max).map(x => `<a href="#${x.ir}">${x.ag ? 'el agente ' : ''}${esc(x.nombre)}</a>${x.prendido ? '' : ' (apagado)'}`).join(', ')}${L.length > max ? ` y ${L.length - max} más` : ''}</span>`);
  const aviso = L => (!L?.length ? '' : ` <b>Se cae con esto:</b> ${L.map(x => esc(x.nombre)).join(', ')}.`);

  // ── Cuánto cuesta cada mensaje de un agente (últimos 30 días) ──
  const plata = n => 'US$ ' + n.toLocaleString('es-UY', { minimumFractionDigits: n < 0.01 ? 4 : 2, maximumFractionDigits: n < 0.01 ? 4 : 2 });
  function costo(id, tope) {
    const c = U?.costos?.find(x => x.agente === id); if (!c?.mensajes) return '';
    const m = c.usd / c.mensajes; return `${plata(m)} por mensaje en promedio (${c.mensajes} en 30 días, ${(c.ms / 1000).toLocaleString('es-UY', { maximumFractionDigits: 1 })} s cada uno)${tope > 0 ? `. Con el tope alcanza para unos ${Math.floor(tope / m).toLocaleString('es-UY')} por mes` : ''}`;
  }

  const porMensaje = id => { const c = U?.costos?.find(x => x.agente === id); return c?.mensajes ? plata(c.usd / c.mensajes) : ''; };

  // ── Entrar con Google o Microsoft ──
  const VOLVER = 'https://unitytech.uy/girvo/app/';
  const PROV = {
    google: { t: 'Google', d: 'Planillas, correo y agenda.', url: 'https://accounts.google.com/o/oauth2/v2/auth', alcance: 'openid email https://www.googleapis.com/auth/spreadsheets https://www.googleapis.com/auth/gmail.send https://www.googleapis.com/auth/calendar.events', mas: { access_type: 'offline', prompt: 'consent' }, consola: 'https://console.cloud.google.com/auth/clients',
      pasos: ['Entrá a Google Cloud con la cuenta de Unity Tech y creá un proyecto que se llame «Girvo».', 'En «Biblioteca de APIs» habilitá tres: Google Sheets, Gmail y Google Calendar.', 'En «Google Auth Platform» completá el nombre (Girvo) y en público elegí <b>Interno</b>. Si solo deja «Externo», después hay que tocar «Publicar app»: en modo de prueba Google corta el permiso a los 7 días.', 'En «Clientes» creá uno de tipo <b>Aplicación web</b> y pegá la dirección de abajo en «URI de redireccionamiento autorizados».', 'Copiá acá el ID de cliente y el secreto.'] },
    microsoft: { t: 'Microsoft', d: 'Correo y agenda de Outlook.', url: 'https://login.microsoftonline.com/common/oauth2/v2.0/authorize', alcance: 'openid email offline_access User.Read Mail.Send Calendars.ReadWrite', mas: { prompt: 'select_account' }, consola: 'https://entra.microsoft.com/#view/Microsoft_AAD_RegisteredApps/ApplicationsListBlade',
      pasos: ['Entrá a Microsoft Entra con la cuenta de administrador y tocá «Nuevo registro».', 'Nombre: Girvo. En tipos de cuenta elegí la opción que admite <b>cualquier directorio y cuentas personales</b>.', 'En «URI de redirección» elegí <b>Web</b> y pegá la dirección de abajo.', 'En «Certificados y secretos» creá un secreto de cliente y copiá su <b>valor</b> (se ve una sola vez).', 'Copiá acá el «Id. de aplicación (cliente)» y ese valor. El secreto vence: Microsoft deja como mucho 24 meses.'] },
  };
  const provDe = k => Object.keys(PROV).find(p => k === p || k.startsWith(p + '_')) || '';
  const b64u = b => btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  async function entrar(org, k) {
    const prov = provDe(k), P = PROV[prov], id = Cx.app(prov);
    if (!id) return Emp.unity() ? cargarApp(prov) : toast(`Falta que Unity Tech habilite ${P.t}. Avisanos y lo prendemos.`);
    const verificador = b64u(crypto.getRandomValues(new Uint8Array(48))), estado = b64u(crypto.getRandomValues(new Uint8Array(24)));
    const reto = b64u(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verificador)));
    sessionStorage.setItem('girvo.entrar', JSON.stringify({ org, k, prov, verificador, estado, hasta: Date.now() + 10 * 60e3 }));
    location.href = P.url + '?' + new URLSearchParams({ client_id: id, redirect_uri: VOLVER, response_type: 'code', scope: P.alcance, state: estado, code_challenge: reto, code_challenge_method: 'S256', ...P.mas });
  }
  // Volvió de la página de Google o Microsoft (index.html ya sacó el código de la dirección y lo dejó en window.VUELTA).
  async function volver() {
    const v = window.VUELTA; if (!v) return; window.VUELTA = null;
    let g = null; try { g = JSON.parse(sessionStorage.getItem('girvo.entrar') || 'null'); sessionStorage.removeItem('girvo.entrar'); } catch { /* nada guardado */ }
    if (!g || g.estado !== v.state || g.hasta < Date.now()) return toast('Ese ingreso no empezó acá o venció: volvé a tocar «Entrar»');
    location.hash = 'conexiones';
    if (v.error || !v.code) return toast(v.error === 'access_denied' ? `No diste el permiso: ${PROV[g.prov].t} no quedó conectado` : `${PROV[g.prov].t} no dejó entrar: ${String(v.error || 'sin código').slice(0, 80)}`);
    toast(`Conectando ${PROV[g.prov].t}…`); await Cx.cargar();
    const cifrado = await Cx.cifrar(JSON.stringify({ prov: g.prov, codigo: v.code, verificador: g.verificador, vence: Date.now() + 5 * 60e3 }));
    const r = await pedir(g.org, 'cuenta', { nombre: g.k, cifrado });
    toast(r.error ? 'No quedó conectado: ' + (r.pista || r.error) : `Conectado: ${r.cuenta || PROV[g.prov].t}`); await Cx.cargar(); if (S.vista === 'conexiones') dibujar();
  }
  function cargarApp(prov) {
    const P = PROV[prov];
    confirmar(`Aplicación de ${P.t}`, `Se hace una sola vez y sirve para todas las empresas. Es lo que le dice a ${P.t} que Girvo es de Unity Tech.`, 'Guardar cifrada', async () => {
      const id = $('#app-id').value.trim(), sec = $('#app-sec').value.trim(); if (id.length < 8 || sec.length < 8) { toast('Faltan el identificador o el secreto'); return false; }
      let cif; try { cif = await Cx.cifrar(sec); } catch { toast('Este navegador no puede cifrar: usá Chrome o Safari actualizados'); return false; }
      $('#app-sec').value = '';
      const { data, error } = await sb.rpc('auto_app_poner', { prov, id, cifrado: cif }); if (error || !data) { toast(alDia() ? 'No se pudo guardar: revisá el identificador' : 'Hace falta el motor 0.7 en el servidor'); return false; }
      await Cx.cargar(); dibujar(); toast(`Listo: ahora tocá «Entrar con ${P.t}» en la empresa que quieras`);
    }, `<ol class="guia">${P.pasos.map(x => `<li>${x}</li>`).join('')}</ol><p style="margin:0"><a href="${P.consola}" target="_blank" rel="noopener">Abrir ${new URL(P.consola).host}</a></p>
      <div class="caja"><h4>Dirección para pegar ahí</h4><code class="url">${VOLVER}</code><button type="button" class="btn chico" data-act="copiar" data-txt="${VOLVER}" style="justify-self:start">${icon('copiar')}Copiar</button></div>
      <label>Identificador (ID de cliente)<input class="inp" id="app-id" autocomplete="off" spellcheck="false"></label><label>Secreto<input class="inp" id="app-sec" type="password" autocomplete="off" spellcheck="false"></label>
      <p class="note">El secreto se cifra en este navegador: nadie lo puede volver a leer, solo el motor.</p>`);
  }
  const apps = () => (!on ? '' : `<h2 class="sec" style="margin-top:22px">Cuentas de Google y Microsoft</h2><div class="log">${Object.entries(PROV).map(([p, P]) => { const id = Cx.app(p);
    return `<div class="cx"><span class="teja" style="--g:${id ? 'var(--pass)' : '#4C9AFF'}">${glifo(p === 'google' ? 'planilla' : 'correo')}</span><span><b>Aplicación de ${P.t}</b><span class="d">${P.d} Una sola para todas las empresas.</span><span class="res" style="--c:${id ? 'var(--pass)' : 'var(--muted)'}">${id ? 'Cargada · ' + esc(id.slice(0, 18)) + '…' : 'Sin cargar: hace falta para poder entrar'}</span></span>
      <span class="acts"><button class="btn chico" data-con="app" data-p="${p}">${id ? 'Cambiar' : 'Cargar'}</button></span></div>`; }).join('')}</div>`);

  // ── Campos del editor: elegir la cuenta y la herramienta de un MCP ──
  function campoCuenta(f, v, n, l) {
    const org = S.f.org, solo = n.bloque.startsWith('hoja.') ? 'google' : '', L = Cx.nombres(org).filter(k => { const p = provDe(k); return p && (!solo || p === solo); });
    if (!Cx.listo()) Cx.cargar().then(() => pintarInsp());
    return `<label class="campo">${l}<select class="inp" data-k="${esc(f.k)}">${[...new Set([...L, v].filter(Boolean))].map(k => `<option value="${esc(k)}" ${k === v ? 'selected' : ''}>${esc(Cx.cuenta(org, k) || k)}${L.includes(k) ? '' : ' (sin conectar)'}</option>`).join('')}</select>
      ${Cx.listo() && !L.includes(v) ? `<span class="falta">Falta entrar con esa cuenta en ${esc(S.f.empresa)} · <a href="#conexiones">ir a Conexiones</a></span>` : ''}</label>`;
  }
  let M = null;                                                   // lo último que ofreció un servidor: { url, L, error }
  function campoMCP(f, v, l) {
    const a = nodoSel()?.ajustes || {}, m = M?.url === a.url ? M : null;
    return `<div class="campo">${l}<span class="fila-mcp"><input class="inp" data-k="${esc(f.k)}" value="${esc(v)}" placeholder="Nombre de la herramienta" spellcheck="false"><button type="button" class="btn chico" data-con="mcp-ver" ${m?.espera ? 'disabled' : ''}>${m?.espera ? 'Mirando…' : 'Ver qué ofrece'}</button></span>
      ${m?.error ? `<span class="falta">${esc(m.error)}</span>` : ''}${m?.L ? `<div class="opciones mcp-l">${m.L.map((h, i) => `<button type="button" class="opcion" data-con="mcp-usar" data-i="${i}" aria-pressed="${h.nombre === v}"><span><b>${esc(h.titulo)}</b><small>${esc(corto(h.descripcion, 160))}</small></span></button>`).join('') || '<p class="note">No ofrece ninguna herramienta.</p>'}</div>` : ''}</div>`;
  }
  async function verMCP(org, url, conexion) { const r = await pedir(org, 'mcp', { url, conexion: conexion || '' }); return { url, L: r.herramientas, error: r.error ? r.pista || r.error : '' }; }

  // ── MCP en un agente ──
  let MA = {};
  const mcpAgente = (c, sw) => (!on ? '' : `<h3 class="sub-h">Servidores MCP</h3><p class="note" style="margin:0">Muchos servicios ya ofrecen sus herramientas listas para una IA. Pegá la dirección y el agente las suma a las suyas. Poné solo servidores en los que confíes: lo que devuelven, el agente lo lee.</p>
    ${(c.mcp || []).map((s, i) => `<div class="prueba"><div class="cab">${sw(`mcp.${i}.on`, s.on, `<b>${esc(s.nombre || 'Servidor ' + (i + 1))}</b>`)}<button class="round sm" data-ag="mcp-x" data-i="${i}" aria-label="Quitar" style="margin-left:auto">${icon('x')}</button></div>
      <div class="fila3"><label class="campo"><span>Nombre</span><input class="inp" data-c="mcp.${i}.nombre" value="${esc(s.nombre || '')}" maxlength="40"></label><label class="campo" style="grid-column:span 2"><span>Dirección (https://…)</span><input class="inp" data-c="mcp.${i}.url" value="${esc(s.url || '')}" spellcheck="false"></label>
        <label class="campo"><span>Clave en Conexiones (si la pide)</span><input class="inp" data-c="mcp.${i}.conexion" value="${esc(s.conexion || '')}" spellcheck="false"></label></div>
      ${sw(`mcp.${i}.solo_lee`, s.solo_lee, 'Solo consulta: no cambia nada afuera')}${s.solo_lee ? '' : sw(`mcp.${i}.aprobar`, s.aprobar !== false, 'Pedir mi aprobación antes de cada uso')}
      <div><button class="btn chico" data-ag="mcp-ver" data-i="${i}" ${MA[i]?.espera ? 'disabled' : ''}>${MA[i]?.espera ? 'Mirando…' : 'Ver qué ofrece'}</button></div>
      ${MA[i]?.error ? `<p class="err">${esc(MA[i].error)}</p>` : MA[i]?.L ? `<div class="chips-g">${MA[i].L.map(h => `<span class="chip" title="${esc(h.descripcion)}">${esc(h.titulo)}</span>`).join('') || 'No ofrece ninguna.'}</div>` : ''}</div>`).join('')}
    ${(c.mcp || []).length < 5 ? `<button class="btn" data-ag="mcp-mas" style="justify-self:start">${icon('mas')}Sumar un servidor MCP</button>` : ''}`);
  async function agenteMCP(a, i, A, pintar) {
    const L = (A.e.config.mcp ||= []);
    if (a === 'mcp-mas') L.push({ on: true, nombre: '', url: '', conexion: '', solo_lee: false, aprobar: true });
    if (a === 'mcp-x') { L.splice(i, 1); MA = {}; }
    if (a === 'mcp-ver') { if (!L[i]?.url) return toast('Pegá la dirección primero'); MA[i] = { espera: true }; pintar(); MA[i] = await verMCP(A.a.org, L[i].url, L[i].conexion); }
    pintar();
  }

  // ── El flujo como herramienta de una IA ──
  const cajaMCP = dir => `<div class="caja"><h4>Dirección para la IA</h4><code class="url">${dir}</code><p class="note">En Claude: Ajustes → Conectores → sumar uno personalizado, y pegás esta dirección. Tiene que estar publicado y prendido. Cuidala como una contraseña: quien la tenga puede usar el flujo.</p><button class="btn chico" data-act="copiar" data-txt="${dir}" style="justify-self:start">${icon('copiar')}Copiar</button></div>`;

  // ── Copiloto: una charla al costado del dibujo ──
  const C = { charlas: {}, abierto: false };
  const charla = () => (C.charlas[S.f.id] ||= { L: [], espera: false });
  const fallo = () => { const p = (typeof corridaSel === 'function' && corridaSel()?.pasos || []).filter(x => x.estado === 'error').at(-1); return p ? `En el paso «${S.def.nodos.find(n => n.id === p.nodo)?.nombre || p.nodo || p.paso}»: ${p.detalle?.error || ''}` : ''; };
  const ideas = () => [fallo() && 'Arreglá lo que falló', S.def.nodos.length > 1 && 'Contame qué hace este flujo', S.def.nodos.length > 1 ? 'Si algo falla, que me avise por WhatsApp' : 'Todos los días a las 8 mandame por WhatsApp lo que tengo en la agenda', S.def.nodos.length < 2 && 'Cuando llega un correo con un pedido, sumalo a una planilla y avisame'].filter(Boolean);
  function pintar() {
    const box = $('#cop'); if (!box) return; const c = charla(), listo = alDia();
    box.classList.toggle('on', C.abierto); box.setAttribute('aria-hidden', !C.abierto); $('#b-cop')?.setAttribute('aria-pressed', C.abierto); if (!C.abierto) return;
    const escrito = $('#cop-q')?.value || '';
    box.innerHTML = `<header><span class="qs-marca">${pix('chispa')}</span><div><h2>Copiloto</h2><p>Arma y arregla el borrador. Publicar, publicás vos.</p></div><button class="round sm" data-con="cop" aria-label="Cerrar el copiloto">${icon('cerrar')}</button></header>
      <div class="qs-l" id="cop-l" aria-live="polite">${c.L.length ? '' : `<div class="qs-el"><p>Contame qué querés que haga el flujo, como se lo contarías a una persona: qué lo dispara, qué tiene que hacer y a quién avisar.</p></div>`}
        ${c.L.map((m, i) => m.r === 'u' ? `<div class="qs-yo">${esc(m.t)}</div>` : `<div class="qs-el${m.error ? ' mal' : ''}"><p>${esc(m.t).replace(/\n/g, '<br>')}</p>${m.cambios ? `<div class="cop-cambios">${m.cambios.map(x => `<span class="cmp-chip ${x[0]}">${esc(x[1])}</span>`).join('')}</div>` : ''}${m.guardado && i === c.L.length - 1 ? `<div class="qs-chips"><button type="button" data-con="cop-poner">Ponerlo igual</button></div>` : ''}${m.deshacer && i === c.L.length - 1 && !c.espera ? `<div class="qs-chips"><button type="button" data-con="cop-deshacer">Deshacer</button><button type="button" data-con="cop-probar">Probar</button></div>` : ''}${m.pie ? `<small class="note">${esc(m.pie)}</small>` : ''}</div>`).join('')}
        ${c.espera ? '<div class="msg ag pensando"><i></i><i></i><i></i></div>' : ''}
        ${!c.espera && c.L.length < 2 ? `<div class="qs-chips">${ideas().map(x => `<button type="button" data-con="cop-idea" data-t="${esc(x)}">${esc(x)}</button>`).join('')}</div>` : ''}</div>
      ${listo ? '' : '<p class="note" style="margin:0 14px">El motor del servidor todavía no tiene el copiloto: hace falta la versión 0.7.</p>'}
      <form class="qs-f" id="cop-f"><textarea class="inp" id="cop-q" rows="2" maxlength="4000" placeholder="Ej. cuando llega un WhatsApp fuera de hora, contestá que mañana lo vemos" aria-label="Qué querés que haga el flujo" ${c.espera ? 'disabled' : ''}>${esc(escrito)}</textarea><button class="btn pri solo" aria-label="Mandar" ${c.espera ? 'disabled' : ''}>${icon('enviar', S.cat.iconos)}</button></form>
      <p class="qs-pie">Usa la IA de ${esc(S.f.empresa)} y gasta de su tope. No ve tus claves.</p>`;
    const l = $('#cop-l'); l.scrollTop = l.scrollHeight;
  }
  function abrir(si = !C.abierto) { C.abierto = si; if (si && matchMedia('(max-width:860px)').matches) { S.sel = null; pintarInsp(); } pintar(); if (si && !matchMedia('(pointer:coarse)').matches) setTimeout(() => $('#cop-q')?.focus({ preventScroll: true }), 60); }
  function poner(m, dibujo) {
    const antes = structuredClone(S.def), D = diferencia(antes, dibujo), n = (x, uno, varios) => `${x} ${x === 1 ? uno : varios}`;
    S.def = structuredClone(dibujo); S.sel = S.selEnlace = S.selNota = S.selGrupo = null; S.multi = new Set(); cambios(); pintarInsp(); encuadrar(true);
    for (const x of D.mas) document.querySelector(`[data-nodo="${x.id}"]`)?.classList.add('pop');
    m.cambios = [[D.mas.length, 'mas', n(D.mas.length, 'paso nuevo', 'pasos nuevos')], [D.cambios.size, 'cambio', n(D.cambios.size, 'paso cambió', 'pasos cambiaron')], [D.menos.length, 'menos', n(D.menos.length, 'paso sacado', 'pasos sacados')]].filter(x => x[0]).map(x => x.slice(1));
    m.deshacer = true; m.antes = antes; m.puesto = JSON.stringify(S.def); delete m.guardado;
  }
  async function mandar(t) {
    const c = charla(), id = S.f.id; if (!t || c.espera) return;
    const antes = c.L.map(m => ({ r: m.r === 'u' ? 'u' : 'a', t: m.t })).slice(-8), foto = JSON.stringify(S.def); c.L.push({ r: 'u', t }); c.espera = true; if ($('#cop-q')) $('#cop-q').value = ''; pintar();
    const r = await pedir(S.f.org, 'copiloto', { pedido: t, charla: antes, dibujo: { nodos: S.def.nodos, enlaces: S.def.enlaces, notas: S.def.notas || [], grupos: S.def.grupos || [] }, error: fallo() }, 8 * 60e3);
    c.espera = false;
    const m = { r: 'a', t: r.error ? r.pista || r.error : r.mensaje || 'Listo.', error: !!r.error, pie: r.gasto ? `${plata(r.gasto)} · ${Math.round(r.ms / 1000)} s` : '' }; c.L.push(m); c.L = c.L.slice(-40);
    if (S.f?.id !== id) return toast('El copiloto terminó: volvé al flujo para verlo');
    if (r.dibujo && JSON.stringify(S.def) !== foto) { m.guardado = r.dibujo; m.t += '\n\nMientras pensaba cambiaste el dibujo, así que no lo toqué.'; }
    else if (r.dibujo) poner(m, r.dibujo);
    pintar();
  }

  if (on) {
    document.addEventListener('submit', ev => { if (ev.target.id !== 'cop-f') return; ev.preventDefault(); mandar($('#cop-q').value.trim()); });
    document.addEventListener('keydown', ev => {
      if (ev.target.id === 'cop-q' && ev.key === 'Enter' && !ev.shiftKey && !ev.isComposing) { ev.preventDefault(); mandar(ev.target.value.trim()); }
      if (ev.key === 'Escape' && C.abierto && ev.target.closest?.('#cop')) { ev.stopPropagation(); abrir(false); }
    }, true);
    document.addEventListener('click', async ev => {
      if (C.abierto && ev.target.closest('.nodo[data-nodo]')) abrir(false);   // tocar un paso muestra sus ajustes, que van en el mismo lugar
      const t = ev.target.closest('[data-con]'); if (!t) return; const a = t.dataset.con;
      if (a === 'app') return cargarApp(t.dataset.p);
      if (a === 'entrar') return entrar(t.dataset.org, t.dataset.k);
      if (a === 'otra-cuenta') { const p = t.dataset.p; return confirmar(`Otra cuenta de ${PROV[p].t}`, 'Ponele un nombre corto para reconocerla en los pasos (por ejemplo: ventas).', 'Seguir', async () => { const x = $('#ot-n').value.trim().toLowerCase().normalize('NFD').replace(/[^a-z0-9]/g, '').slice(0, 18); if (!x) { toast('Ponele un nombre'); return false; } entrar(t.dataset.org, `${p}_${x}`); }, '<label>Nombre<input class="inp" id="ot-n" maxlength="18" autocomplete="off"></label>'); }
      if (a === 'cop') return abrir();
      if (a === 'cop-idea') return mandar(t.dataset.t);
      if (a === 'cop-probar') return probar();
      if (a === 'cop-deshacer') { const m = charla().L.at(-1); if (JSON.stringify(S.def) !== m.puesto) return toast(`Cambiaste el dibujo después: volvé atrás con ${MAC ? '⌘' : 'Ctrl'} + Z`); S.def = m.antes; S.sel = null; cambios(); pintarInsp(); encuadrar(true); m.deshacer = false; m.cambios = null; m.t += '\n\nDeshecho.'; return pintar(); }
      if (a === 'cop-poner') { const m = charla().L.at(-1); poner(m, m.guardado); return pintar(); }
      if (a === 'mcp-ver') { const n = nodoSel(), x = n?.ajustes || {}; if (!x.url) return toast('Pegá la dirección del servidor primero'); M = { url: x.url, espera: true }; pintarInsp(); M = await verMCP(S.f.org, x.url, x.conexion); return pintarInsp(); }
      if (a === 'mcp-usar') { const h = M.L[+t.dataset.i], n = nodoSel(), v = n.ajustes?.datos || {}; n.ajustes = { ...n.ajustes, herramienta: h.nombre, datos: Object.fromEntries(h.datos.filter(d => d.falta || d.k in v).map(d => [d.k, v[d.k] || ''])) }; cambios(); return pintarInsp(); }
    });
  }
  return { on, cargar, usa, usaModulo, enlaces, aviso, costo, porMensaje, plata, apps, provDe, PROV, volver, campoCuenta, campoMCP, mcpAgente, agenteMCP, cajaMCP, pintar, abrir };
})();
