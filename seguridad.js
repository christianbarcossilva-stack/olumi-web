/* Seguridad de la cuenta · pieza común de las apps de Unity Tech que entran con la base propia (Olumi y Ondi). 17/12/2026.
   Pendientes B4 del plan de seguridad: cierre por inactividad con «¿Seguís ahí?», equipos con la sesión abierta, aviso de
   ingreso desde un equipo nuevo, códigos de rescate y la doble verificación (TOTP de la base de cuentas: supabase-js auth.mfa).
   Olumi y Ondi comparten la sesión en el navegador (misma base, misma dirección): por eso el «último uso» es uno solo (ut.uso)
   y lo que pasa en una app vale para la otra.
   Uso: <script src="../../seguridad.js?v=1"></script> y después UTseg.usar({ sb, app, clases, toast, pintar, irSeguridad }).
     clases: las de la app para que todo se vea propio, por ejemplo { fondo:'modal', caja:'', pri:'btn pri', sec:'btn', chico:'btn sm', peligro:'btn danger', campo:'fld' }.
   Lo que necesita de la base: seguridad-1.66.sql (lista de equipos y códigos de rescate). Sin eso, esas dos partes no se muestran. */
(() => {
  if (window.UTseg) return;
  const ls = { get: k => { try { return localStorage.getItem(k); } catch (e) { return null; } }, set: (k, v) => { try { v == null ? localStorage.removeItem(k) : localStorage.setItem(k, v); } catch (e) {} } };
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const svg = d => `<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${d}</svg>`;
  const ICO = {
    compu: svg('<rect x="4" y="5" width="16" height="11" rx="1.6"/><path d="M2.5 19h19"/>'),
    tel: svg('<rect x="7" y="2.8" width="10" height="18.4" rx="2.4"/><path d="M11 18h2"/>'),
    tableta: svg('<rect x="4.5" y="3" width="15" height="18" rx="2.2"/><path d="M11 18h2"/>'),
    escudo: svg('<path d="M12 3 5 6v5.5c0 4.3 2.9 7.8 7 9.5 4.1-1.7 7-5.2 7-9.5V6z"/><path d="m9 12 2.2 2.2L15.5 10"/>'),
    reloj: svg('<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>'),
    llave: svg('<circle cx="8" cy="15" r="4"/><path d="m11 12 8.5-8.5M16 7l2.5 2.5M14 9l2 2"/>')
  };
  const C = { app: 'la app', clases: {}, toast: m => alert(m), pintar: () => {}, irSeguridad: () => {} };
  const cls = k => C.clases[k] || '';
  const ahora = () => Date.now();

  // ── textos y equipos ──────────────────────────────────────────────────────────────────────────────
  const OPCIONES = [[15, '15 minutos'], [60, '1 hora'], [480, '8 horas'], [1440, '24 horas'], [0, 'Nunca']];
  const POR_DEFECTO = 480;
  const durTxt = m => (OPCIONES.find(o => o[0] === m) || [0, m >= 60 ? `${Math.round(m / 60)} horas` : `${m} minutos`])[1];
  /** «Chrome en Windows», «Safari en iPhone», «App de Olumi en iPhone» (lo mismo que dice el correo del servidor) y el dibujo que le toca */
  function equipo(ua = '') {
    const so = /iPhone/.test(ua) ? 'iPhone' : /iPad/.test(ua) ? 'iPad' : /Android/.test(ua) ? 'Android' : /Mac OS X|Macintosh/.test(ua) ? 'Mac' : /Windows/.test(ua) ? 'Windows' : /CrOS/.test(ua) ? 'Chromebook' : /Linux/.test(ua) ? 'Linux' : '';
    const app = /Olumi/i.test(ua) ? 'App de Olumi' : /Ondi/i.test(ua) ? 'App de Ondi' : '';
    const nav = app || (/Edg\//.test(ua) ? 'Edge' : /OPR\//.test(ua) ? 'Opera' : /Firefox\//.test(ua) ? 'Firefox' : /Chrome\//.test(ua) ? 'Chrome' : /Safari\//.test(ua) ? 'Safari' : '');
    const tipo = /iPad|Tablet/.test(ua) || (/Android/.test(ua) && !/Mobile/.test(ua)) ? 'tableta' : /iPhone|Android|Mobile/.test(ua) ? 'tel' : 'compu';
    return { nombre: nav && so ? `${nav} en ${so}` : nav || so || 'Equipo sin nombre', tipo };
  }
  const hm = d => d.toLocaleTimeString('es-UY', { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
  function cuando(f) {
    const d = new Date(f), s = (ahora() - d) / 1000;
    if (!(s < 9e9)) return '';
    if (s < 120) return 'ahora';
    if (s < 3600) return `hace ${Math.floor(s / 60)} minutos`;
    const hoy = new Date(); hoy.setHours(0, 0, 0, 0);
    if (d >= hoy) return `hoy a las ${hm(d)}`;
    if (d >= hoy - 864e5) return `ayer a las ${hm(d)}`;
    return d.toLocaleDateString('es-UY', { day: 'numeric', month: 'long', ...(d.getFullYear() !== hoy.getFullYear() && { year: 'numeric' }) });
  }

  // ── estilos: los colores y la letra son los de cada app (sus variables); acá solo el armado ───────────
  const st = document.createElement('style'); st.id = 'uts-css';
  st.textContent = `
.uts-sub{margin:0 0 12px;color:var(--muted);font-size:14px;line-height:1.45}
.uts-lista{list-style:none;margin:0 0 12px;padding:0;display:grid;gap:2px}
.uts-fila{display:grid;grid-template-columns:auto minmax(0,1fr) auto;gap:12px;align-items:center;padding:10px 0;border-top:1px solid var(--line)}
.uts-fila:first-child{border-top:0}
.uts-ico{display:inline-grid;place-items:center;width:38px;height:38px;border-radius:11px;background:color-mix(in srgb,var(--fg,var(--ink,#222)) 7%,transparent);color:var(--fg,var(--ink))}
.uts-txt{display:grid;gap:2px;min-width:0}.uts-txt b{font-weight:600;overflow-wrap:anywhere}
.uts-txt small{color:var(--muted);font-size:13px;overflow-wrap:anywhere}
.uts-tag{display:inline-block;margin-left:8px;padding:1px 8px;border-radius:99px;font-size:11.5px;font-weight:600;vertical-align:1px;background:color-mix(in srgb,var(--ok,#1d8a4c) 16%,transparent);color:var(--ok,#1d8a4c)}
.uts-acc{display:flex;gap:8px;flex-wrap:wrap;align-items:center}
.uts-cods{margin:12px 0;padding:14px 16px;border-radius:12px;background:color-mix(in srgb,var(--fg,var(--ink,#222)) 5%,transparent);border:1px solid var(--line)}
.uts-cods ol{margin:0;padding:0;list-style:none;display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px 22px;counter-reset:c}
.uts-cods li{font-family:var(--f-mono,ui-monospace,Menlo,monospace);font-size:15.5px;letter-spacing:.06em;font-variant-numeric:tabular-nums;user-select:all;counter-increment:c}
.uts-cods li::before{content:counter(c);display:inline-block;width:1.6em;color:var(--muted);font-size:12px;letter-spacing:0;user-select:none}
div.uts-dlg{width:min(440px,100%);text-align:left}.uts-dlg .uts-ico{width:44px;height:44px;margin-bottom:4px;color:var(--uts-acento,var(--accent));background:color-mix(in srgb,var(--uts-acento,var(--accent)) 15%,transparent)}
.uts-dlg h2{margin:6px 0 4px}.uts-dlg p{margin:0 0 16px;line-height:1.5}
.uts-dlg .uts-cuenta{font-variant-numeric:tabular-nums;font-weight:700}
.uts-dlg .uts-acc{justify-content:flex-end}
.uts-alta{display:grid;grid-template-columns:auto minmax(0,1fr);gap:8px 22px;align-items:start}.uts-alta>*:not(.uts-qr){grid-column:2}
.uts-qr{grid-row:1 / span 5;padding:10px;border-radius:16px;background:#fff;border:1px solid var(--line);line-height:0}.uts-qr img{display:block;width:176px;height:176px;image-rendering:pixelated}
.uts-pasos{margin:0;padding-left:20px;display:grid;gap:6px;font-size:14px;line-height:1.45}
.uts-codigo{font-family:var(--f-mono,ui-monospace,monospace);font-size:22px!important;letter-spacing:.3em;text-align:center;max-width:220px}
.uts-clave summary{cursor:pointer;color:var(--muted);font-size:13px}.uts-clave code{display:inline-block;margin-top:6px;padding:6px 10px;border-radius:8px;background:color-mix(in srgb,var(--fg,var(--ink,#222)) 6%,transparent);font-size:14px;letter-spacing:.06em;user-select:all;overflow-wrap:anywhere}
.uts-on{display:flex;gap:12px;align-items:flex-start}.uts-on .uts-ico{color:var(--ok,#1d8a4c);background:color-mix(in srgb,var(--ok,#1d8a4c) 15%,transparent)}
.uts-rescate{margin-top:16px;padding-top:14px;border-top:1px solid var(--line)}
.uts-link{background:none;border:0;padding:6px 0 0;margin:0;font:inherit;font-size:13.5px;color:var(--muted);text-decoration:underline;text-underline-offset:3px;cursor:pointer}
.uts-aviso{position:fixed;z-index:96;right:max(16px,env(safe-area-inset-right));bottom:calc(env(safe-area-inset-bottom) + var(--uts-abajo,16px));width:min(380px,calc(100vw - 32px));display:grid;grid-template-columns:auto minmax(0,1fr);gap:4px 12px;padding:16px;border-radius:16px;background:linear-gradient(var(--surface),var(--surface)),var(--bg);-webkit-backdrop-filter:blur(20px);backdrop-filter:blur(20px);color:var(--fg,var(--ink));border:1px solid var(--line);box-shadow:0 18px 50px rgb(0 0 0 / .28)}
.uts-aviso .uts-ico{grid-row:span 3;color:var(--warn,#b67a00);background:color-mix(in srgb,var(--warn,#b67a00) 15%,transparent)}
.uts-aviso b{font-size:15px}.uts-aviso p{margin:0;font-size:13.5px;line-height:1.45;color:var(--muted)}.uts-aviso .uts-acc{margin-top:8px}
@media (max-width:699px){.uts-alta{grid-template-columns:minmax(0,1fr)}.uts-alta>*:not(.uts-qr){grid-column:1}.uts-qr{grid-row:auto;justify-self:center}.uts-codigo{max-width:none}}
@media (max-width:560px){.uts-fila{grid-template-columns:auto minmax(0,1fr)}.uts-fila>button{grid-column:2;justify-self:start}.uts-cods ol{grid-template-columns:minmax(0,1fr)}
  .uts-dlg .uts-acc{flex-direction:column-reverse;align-items:stretch}.uts-aviso{left:16px;right:16px;width:auto}}
@media print{body>*:not(.uts-imprimir){display:none!important}.uts-imprimir{display:block!important;font:14px/1.6 ui-monospace,Menlo,monospace;color:#000}}`;
  (document.head || document.documentElement).appendChild(st);

  // ── 1. cierre por inactividad ──────────────────────────────────────────────────────────────────────
  // ut.uso: última vez que alguien usó Olumi u Ondi en este navegador · ut.inact.<app>: el tope que esa app tenía (para mirarlo al abrir)
  const USO = 'ut.uso', MOTIVO = 'ut.inact.motivo';
  let I = null, marca = 0, dlg = null, titulo = '', tic = null;
  const ultimo = () => +ls.get(USO) || 0;
  function uso(forzar) { const t = ahora(); if (forzar || t - marca > 10000) { marca = t; ls.set(USO, String(t)); } }
  const minutos = () => { if (!I) return 0; const m = typeof I.minutos === 'function' ? I.minutos() : I.minutos; return m == null || m === '' ? POR_DEFECTO : +m; };
  const msgFin = m => `Cerramos la sesión porque pasaron ${durTxt(m)} sin uso. Entrá de nuevo para seguir.`;   // sin nombrar la app: el uso cuenta en Olumi y en Ondi
  /** Al abrir la app, antes de cargar nada: si pasó más tiempo sin uso que el tope que tenía, el mensaje para «Entrar» (si no, '') */
  function vencida(app) { const m = +ls.get('ut.inact.' + app), u = ultimo(); if (!(m > 0 && u > 0 && ahora() - u > m * 60000)) return ''; uso(true); return msgFin(m); }   // se avisa una vez: el que entra de nuevo no vuelve a quedar afuera
  /** El mensaje para «Entrar» si la sesión se cerró por inactividad hace poco (en esta pestaña o en otra) */
  function motivo() { const x = (ls.get(MOTIVO) || '').split('|'); return ahora() - (+x[0] || 0) < 120000 ? x[1] : ''; }
  function esconder() { if (!dlg) return; dlg.remove(); dlg = null; clearInterval(tic); tic = null; if (titulo) document.title = titulo; titulo = ''; }
  function revisar() {
    if (!I) return;
    const m = minutos(); ls.set('ut.inact.' + I.app, String(m));
    if (!m) return esconder();
    if (I.mantener && I.mantener()) { uso(); return esconder(); }   // pantalla de monitoreo con «Mantener abierto»
    if (!ultimo()) uso(true);
    const lim = m * 60000, quieto = ahora() - ultimo();
    if (quieto >= lim) return fin();
    if (quieto >= lim - 60000) mostrar(lim - quieto); else esconder();
  }
  function mostrar(resta) {
    const s = Math.max(0, Math.ceil(resta / 1000)), txt = `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
    if (!dlg) {
      dlg = document.createElement('div'); dlg.className = cls('fondo'); dlg.setAttribute('role', 'alertdialog'); dlg.setAttribute('aria-modal', 'true');
      dlg.setAttribute('aria-labelledby', 'utsT'); dlg.setAttribute('aria-describedby', 'utsD');
      const puede = I.puedeMantener && I.puedeMantener();
      dlg.innerHTML = `<div class="${cls('caja')} uts-dlg"><span class="uts-ico">${ICO.reloj}</span><h2 id="utsT">¿Seguís ahí?</h2>
        <p id="utsD">Por seguridad, ${esc(C.app)} cierra la sesión después de ${esc(durTxt(minutos()))} sin uso. Se va a cerrar en <span class="uts-cuenta">${txt}</span>.</p>
        <div class="uts-acc"><button type="button" class="${cls('sec')}" data-uts="salir">Cerrar sesión</button><button type="button" class="${cls('pri')}" data-uts="seguir">Seguir conectado</button></div>
        ${puede ? '<button type="button" class="uts-link" data-uts="mantener">Mantener abierto mientras esté en el monitoreo</button>' : ''}</div>`;
      document.body.appendChild(dlg); titulo = document.title; tic = setInterval(revisar, 1000);
      setTimeout(() => dlg && dlg.querySelector('[data-uts="seguir"]').focus(), 30);
    }
    const c = dlg.querySelector('.uts-cuenta'); if (c) c.textContent = txt;
    document.title = (s % 2 ? '¿Seguís ahí? · ' : '') + titulo;
  }
  async function fin() {
    if (!I || I.cerrando) return; I.cerrando = true; esconder();
    const msg = msgFin(minutos());
    ls.set(MOTIVO, ahora() + '|' + msg);
    try { await I.cerrar(msg); } finally { I = null; }
  }
  /** Prende (o actualiza) el cierre por inactividad. Se llama cuando la persona ya entró.
      { app:'olumi', minutos: número o función (0 = nunca), cerrar: async msg => …, mantener: () => bool, puedeMantener: () => bool, alMantener: () => … } */
  function inactividad(o) { I = { ...o, cerrando: false }; uso(true); revisar(); }
  ['pointerdown', 'keydown', 'wheel', 'touchstart', 'pointermove'].forEach(ev => addEventListener(ev, e => { if (!dlg || dlg.contains(e.target)) uso(); }, { capture: true, passive: true }));
  setInterval(revisar, 5000);
  addEventListener('visibilitychange', () => { if (!document.hidden) revisar(); });
  addEventListener('storage', e => { if (e.key === USO && dlg) revisar(); });

  // ── 2. equipos con la sesión abierta y aviso de equipo nuevo ─────────────────────────────────────────
  const E = { ses: undefined, armado: '', resc: undefined, cods: null, ocupado: false };
  const falta = e => !!e && (/PGRST202|42883/.test(String(e.code || '')) || e.status === 404 || /Could not find the function|does not exist/i.test(String(e.message || '')));
  async function cargarSesiones() {
    if (!C.sb || E.ses === 'cargando') return; E.ses = 'cargando';
    try { const r = await C.sb.rpc('mis_sesiones'); E.ses = r.error ? { error: r.error, falta: falta(r.error), lista: [] } : { lista: r.data || [] }; }
    catch (e) { E.ses = { error: e, lista: [] }; }
    C.pintar();
  }
  // dos toques para lo que no se deshace (igual que el resto de las apps): el botón dice qué pasa y espera el segundo toque 4 segundos
  function armar(clave) { clearTimeout(E.armT); if (E.armado === clave) { E.armado = ''; return true; }
    E.armado = clave; C.pintar(); E.armT = setTimeout(() => { if (E.armado === clave) { E.armado = ''; C.pintar(); } }, 4000); return false; }
  const boton = (k, clase, txt, armado, extra = '') => `<button type="button" class="${cls(clase)}${E.armado === k ? ' arm' : ''}" data-uts="${k}"${extra}>${E.armado === k ? armado : txt}</button>`;
  /** «Dónde iniciaste sesión»: la lista de equipos (si está la función en la base) y cerrar la sesión en los otros. */
  function sesionesHtml() {
    if (E.ses === undefined) setTimeout(cargarSesiones, 0);
    const S = E.ses && E.ses !== 'cargando' ? E.ses : null, otras = (S && S.lista.filter(x => !x.actual).length) || 0;
    const fila = x => { const q = equipo(x.equipo);
      return `<li class="uts-fila"><span class="uts-ico">${ICO[q.tipo]}</span><span class="uts-txt"><b>${esc(q.nombre)}${x.actual ? '<span class="uts-tag">Este equipo</span>' : ''}</b>
        <small>${x.actual ? 'Activo ahora' : 'Último uso ' + esc(cuando(x.usada))}${x.ip ? ' · ' + esc(x.ip) : ''} · Entró ${esc(cuando(x.creada))}</small></span>
        ${x.actual ? '' : `<button type="button" class="${cls('chico')}" data-uts="cerrar" data-id="${esc(x.id)}">Cerrar sesión</button>`}</li>`; };
    const lista = !S ? `<p class="uts-sub">Buscando tus equipos…</p>` : S.lista.length ? `<ul class="uts-lista">${S.lista.map(fila).join('')}</ul>` : '';
    return `<p class="uts-sub">Olumi y Ondi usan la misma cuenta. Si no reconocés un equipo, cerrá su sesión y cambiá la contraseña.</p>${lista}
      ${S && S.error && !S.falta ? '<p class="uts-sub">No se pudo leer la lista de equipos ahora.</p>' : ''}
      <div class="uts-acc">${boton('otras', 'sec', 'Cerrar sesión en los otros equipos', '¿Cerrar en los otros equipos? Tocá de nuevo', S && S.lista.length && !otras ? ' disabled' : '')}</div>`;
  }
  /** Después de entrar: si desde la última visita en este equipo alguien entró a la cuenta desde un equipo NUEVO, se avisa (una vez). */
  async function avisoNuevos(uid) {
    if (!C.sb || !uid) return; const k = 'ut.ses.visto.' + uid, visto = +ls.get(k); ls.set(k, String(ahora()));
    if (!visto) return;   // primera vez en este equipo: nada con qué comparar
    let r; try { r = await C.sb.rpc('mis_sesiones'); } catch (e) { return; }
    const nuevos = ((r && !r.error && r.data) || []).filter(x => x.nuevo && !x.actual && Date.parse(x.creada) > visto);
    if (!nuevos.length || document.querySelector('.uts-aviso')) return;
    const x = nuevos[0], q = equipo(x.equipo), a = document.createElement('div'); a.className = 'uts-aviso'; a.setAttribute('role', 'alert');
    a.innerHTML = `<span class="uts-ico">${ICO.escudo}</span><b>Nuevo ingreso a tu cuenta</b><p>${esc(q.nombre)} · ${esc(cuando(x.creada))}${x.ip ? ' · ' + esc(x.ip) : ''}${nuevos.length > 1 ? ` y ${nuevos.length - 1} más` : ''}. Si no fuiste vos, cerrá esa sesión y cambiá la contraseña.</p>
      <div class="uts-acc"><button type="button" class="${cls('pri')}" data-uts="revisar">Revisar</button><button type="button" class="${cls('sec')}" data-uts="fuiyo">Fui yo</button></div>`;
    document.body.appendChild(a);
  }

  // ── 3. doble verificación (TOTP) y códigos de rescate ────────────────────────────────────────────────
  const M = { cargado: false, factores: [], alta: null, err: '' };
  const api = () => C.sb && C.sb.auth && C.sb.auth.mfa;
  const activa = () => M.factores.some(f => f.status === 'verified');
  async function mfaCargar() { if (!api()) return; try { const { data, error } = await api().listFactors(); if (!error) { M.factores = (data && data.all) || []; M.cargado = true; } } catch (e) {} C.pintar(); }
  /** Al entrar: true si puede seguir; false si su cuenta tiene doble verificación y esta sesión todavía no pasó el código. */
  async function mfaPaso() { const a = api(); if (!a || !a.getAuthenticatorAssuranceLevel) return true;
    try { const { data } = await a.getAuthenticatorAssuranceLevel(); return !(data && data.nextLevel === 'aal2' && data.currentLevel !== 'aal2'); } catch (e) { return true; } }
  const codigoMal = e => /invalid|incorrect|verification|expired/i.test((e && e.message) || '') ? 'El código no es correcto o ya cambió. Mirá el que está ahora en el teléfono.' : 'No se pudo comprobar el código. Probá de nuevo.';
  /** Entrar: comprueba el código de 6 números del teléfono. Devuelve '' si está bien o el texto del error. */
  async function mfaVerificar(code) { code = String(code || '').replace(/\D/g, ''); if (code.length !== 6) return 'Escribí los 6 números que muestra el teléfono.';
    try { const { data, error } = await api().listFactors(); if (error) throw error; const f = (data.totp || []).find(x => x.status === 'verified'); if (!f) return 'No encontramos tu doble verificación. Probá entrar de nuevo.';
      const r = await api().challengeAndVerify({ factorId: f.id, code }); return r.error ? codigoMal(r.error) : ''; } catch (e) { return codigoMal(e); } }
  /** Entrar con un código de rescate (sin el teléfono). '' si entró (la doble verificación queda apagada para activarla de nuevo). */
  async function rescateUsar(code) {
    if (String(code || '').replace(/[^0-9a-z]/gi, '').length !== 10) return 'Los códigos de rescate tienen 10 letras y números, por ejemplo 4k7mq-x2r9h.';
    try { const r = await C.sb.rpc('mfa_rescate_usar', { codigo: code });
      if (r.error) return falta(r.error) ? 'Los códigos de rescate todavía no están disponibles. Pedile al dueño de tu empresa que te quite la doble verificación desde Ajustes → Seguridad.' : /demasiados/.test(r.error.message || '') ? 'Demasiados intentos. Esperá 15 minutos y probá de nuevo.' : 'No se pudo comprobar. Probá de nuevo.';
      if (!r.data) return 'Ese código no sirve. Revisalo: cada código se usa una sola vez.';
      await C.sb.auth.refreshSession(); M.cargado = false; E.resc = undefined; return '';
    } catch (e) { return 'No se pudo comprobar. Revisá la conexión y probá de nuevo.'; } }
  async function rescateEstado() { try { const r = await C.sb.rpc('mfa_rescate_estado'); E.resc = r.error ? (falta(r.error) ? 'no' : null) : r.data || { quedan: 0 }; } catch (e) { E.resc = null; } C.pintar(); }
  async function rescateCrear() { try { const r = await C.sb.rpc('mfa_rescate_crear'); if (r.error) throw r.error; E.cods = r.data; E.resc = { quedan: r.data.length, creado: new Date().toISOString() }; }
    catch (e) { E.resc = falta(e) ? 'no' : E.resc; if (!falta(e)) C.toast(/aal2/.test(e.message || '') ? 'Para crear códigos nuevos, cerrá sesión y entrá de nuevo con el código del teléfono.' : 'No se pudieron crear los códigos. Probá de nuevo.'); }
    C.pintar(); }
  const codigosTxt = () => `Códigos de rescate de tu cuenta de Unity Tech (Olumi y Ondi)\nCreados el ${new Date().toLocaleString('es-UY')}\n\n${(E.cods || []).map((c, i) => `${String(i + 1).padStart(2, ' ')}. ${c}`).join('\n')}\n\nCada código sirve una sola vez. Si perdés el teléfono, entrás con tu contraseña y uno de estos códigos, y volvés a activar la doble verificación con el teléfono nuevo.\n`;
  /** Los códigos de rescate dentro del cuadro de la doble verificación activa: recién creados (para guardarlos) o cuántos quedan. */
  function rescateHtml() {
    if (E.cods) return `<div class="uts-rescate"><b>Guardá tus códigos de rescate</b><p class="uts-sub" style="margin-top:4px">Si perdés el teléfono, entrás con tu contraseña y uno de estos códigos. Cada uno sirve una sola vez. Guardalos en tu gestor de contraseñas o impresos: no los vas a volver a ver.</p>
      <div class="uts-cods"><ol>${E.cods.map(c => `<li>${esc(c)}</li>`).join('')}</ol></div>
      <div class="uts-acc"><button type="button" class="${cls('sec')}" data-uts="bajar">Descargar</button><button type="button" class="${cls('sec')}" data-uts="copiar">Copiar</button><button type="button" class="${cls('sec')}" data-uts="imprimir">Imprimir</button><button type="button" class="${cls('pri')}" data-uts="guardados">Ya los guardé</button></div></div>`;
    if (E.resc === undefined) { E.resc = 'cargando'; setTimeout(rescateEstado, 0); return ''; }
    if (!E.resc || E.resc === 'no' || E.resc === 'cargando') return '';
    const q = E.resc.quedan;
    return `<div class="uts-rescate"><b>Códigos de rescate</b><p class="uts-sub" style="margin-top:4px">${q ? `Te ${q === 1 ? 'queda 1 código' : `quedan ${q} códigos`} para entrar si perdés el teléfono.` : 'Todavía no tenés códigos para entrar si perdés el teléfono.'}</p>
      <div class="uts-acc">${boton('nuevos', q ? 'sec' : 'pri', q ? 'Crear códigos nuevos' : 'Crear códigos de rescate', 'Los anteriores dejan de servir. Tocá de nuevo')}</div></div>`;
  }
  /** El cuadro de la doble verificación de la propia cuenta (Ondi; Olumi tiene el suyo desde la 1.51 y usa rescateHtml).
      o.pide: el texto si la empresa la pide · o.obligatoria: la empresa la pide (no se ofrece desactivarla). */
  function mfaHtml(o = {}) {
    if (!api()) return '<p class="uts-sub">La doble verificación no está disponible en esta vista.</p>';
    if (!M.cargado) { mfaCargar(); return '<p class="uts-sub">Cargando…</p>'; }
    const err = M.err ? `<p class="uts-sub" role="alert" style="color:var(--crit,var(--bad,#c33))">${esc(M.err)}</p>` : '';
    if (M.alta) { const tactil = matchMedia('(pointer:coarse)').matches, sec = String(M.alta.secret || '').match(/.{1,4}/g) || [];
      return `<div class="uts-alta">${M.alta.qr ? `<div class="uts-qr"><img src="${esc(M.alta.qr)}" alt="Código QR para la doble verificación de ${esc(C.app)}" width="176" height="176"></div>` : ''}
        <ol class="uts-pasos"><li>Abrí una app de códigos en el teléfono: la app Contraseñas del iPhone, Google Authenticator, Microsoft Authenticator o 1Password.</li>
          <li>${tactil ? `Si estás en el teléfono que vas a usar, <a href="${esc(M.alta.uri)}">agregala en este teléfono</a>. Si no, escaneá el código con la cámara.` : 'Escaneá el código con la cámara del teléfono.'}</li>
          <li>Escribí el código de 6 números que aparece.</li></ol>
        <label class="${cls('campo')}"><span>Código</span><input id="uts_cod" class="uts-codigo" type="text" inputmode="numeric" autocomplete="one-time-code" maxlength="6" placeholder="000000"></label>
        <details class="uts-clave"><summary>¿No podés escanear? Usá esta clave</summary><code>${esc(sec.join(' '))}</code></details>
        ${err}<div class="uts-acc"><button type="button" class="${cls('pri')}" data-uts="mfa-confirmar">Confirmar y activar</button><button type="button" class="${cls('sec')}" data-uts="mfa-cancelar">Cancelar</button></div></div>`; }
    if (activa()) { const f = M.factores.find(x => x.status === 'verified');
      return `<div class="uts-on"><span class="uts-ico">${ICO.escudo}</span><div><b>Doble verificación activada</b><p class="uts-sub" style="margin:2px 0 0">Desde el ${esc(new Date(f.updated_at || f.created_at).toLocaleDateString('es-UY', { day: 'numeric', month: 'long', year: 'numeric' }))}. Al entrar en un equipo nuevo te pedimos el código del teléfono.</p></div></div>
        ${rescateHtml()}${err}${o.obligatoria ? (o.pide ? `<p class="uts-sub" style="margin:12px 0 0">${esc(o.pide)} No se puede desactivar.</p>` : '') : `<div class="uts-acc" style="margin-top:12px">${boton('mfa-baja', 'peligro', 'Desactivar', '¿Desactivar? Tocá de nuevo')}</div>`}`; }
    return `<p class="uts-sub" style="color:inherit">Además de la contraseña, al entrar en un equipo nuevo te pedimos un código de 6 números que cambia cada 30 segundos y solo está en tu teléfono. Si alguien consigue tu contraseña, igual no puede entrar.</p>
      ${o.pide ? `<p class="uts-sub"><b>${esc(o.pide)}</b></p>` : ''}${err}<div class="uts-acc"><button type="button" class="${cls('pri')}" data-uts="mfa-alta">Activar doble verificación</button></div>`;
  }
  async function mfaAlta() { M.err = ''; E.ocupado = true;
    try { for (const f of M.factores.filter(f => f.status !== 'verified')) await api().unenroll({ factorId: f.id }).catch(() => {});   // un alta que quedó a medias
      const { data, error } = await api().enroll({ factorType: 'totp', friendlyName: `${C.app} ${new Date().toISOString().slice(0, 16).replace('T', ' ')}`, issuer: 'Unity Tech' }); if (error) throw error;
      M.alta = { id: data.id, qr: data.totp && data.totp.qr_code, uri: data.totp && data.totp.uri, secret: data.totp && data.totp.secret }; }
    catch (e) { M.err = /disabled|not enabled|enroll/i.test((e && e.message) || '') ? 'La doble verificación todavía no está prendida en el servidor.' : 'No se pudo empezar. Probá de nuevo.'; }
    E.ocupado = false; C.pintar(); setTimeout(() => { const i = document.getElementById('uts_cod'); if (i) i.focus(); }, 50); }
  async function mfaConfirmar() { if (E.ocupado || !M.alta) return; const i = document.getElementById('uts_cod'), code = ((i && i.value) || '').replace(/\D/g, ''); M.err = '';
    if (code.length !== 6) { M.err = 'Escribí los 6 números que muestra el teléfono.'; return C.pintar(); }
    E.ocupado = true; try { const r = await api().challengeAndVerify({ factorId: M.alta.id, code }); if (r.error) throw r.error; M.alta = null; C.toast('Doble verificación activada'); await mfaCargar(); await rescateCrear(); }
    catch (e) { M.err = codigoMal(e); } E.ocupado = false; C.pintar(); }
  async function mfaBaja() { M.err = '';
    try { for (const f of M.factores.filter(f => f.status === 'verified')) { const r = await api().unenroll({ factorId: f.id }); if (r.error) throw r.error; } M.cargado = false; E.cods = null; E.resc = undefined; C.toast('Doble verificación desactivada'); await mfaCargar(); }
    catch (e) { M.err = /aal2|insufficient/i.test((e && (e.code || e.message)) || '') ? 'Para desactivarla, cerrá sesión y volvé a entrar con el código. Después probá de nuevo.' : 'No se pudo desactivar.'; C.pintar(); } }

  // ── botones ───────────────────────────────────────────────────────────────────────────────────────
  const bajar = (nombre, txt) => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([txt], { type: 'text/plain;charset=utf-8' })); a.download = nombre; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500); };
  document.addEventListener('click', async e => {
    const b = e.target.closest && e.target.closest('[data-uts]'); if (!b) return; const k = b.dataset.uts;
    if (k === 'seguir') { uso(true); esconder(); }
    else if (k === 'salir') fin();
    else if (k === 'mantener') { uso(true); esconder(); I && I.alMantener && I.alMantener(); }
    else if (k === 'fuiyo' || k === 'revisar') { b.closest('.uts-aviso').remove(); if (k === 'revisar') { E.ses = undefined; C.irSeguridad(); } }
    else if (k === 'cerrar') { b.disabled = true; let ok = false; try { const r = await C.sb.rpc('cerrar_sesion', { s: b.dataset.id }); ok = !r.error && r.data; } catch (x) {}
      C.toast(ok ? 'Listo: esa sesión se cerró. Ese equipo sale en menos de una hora.' : 'No se pudo cerrar esa sesión. Probá de nuevo.'); E.ses = undefined; C.pintar(); }
    else if (k === 'otras') { if (!armar('otras')) return; b.disabled = true;
      let r; try { r = await C.sb.auth.signOut({ scope: 'others' }); } catch (x) { r = { error: x }; }
      C.toast(r && r.error ? 'No se pudo. Revisá la conexión y probá de nuevo.' : 'Listo: tu sesión quedó abierta solo en este equipo. Los otros salen en menos de una hora.'); E.ses = undefined; C.pintar(); }
    else if (k === 'nuevos') { if (E.resc && E.resc.quedan && !armar('nuevos')) return; b.disabled = true; await rescateCrear(); }
    else if (k === 'guardados') { E.cods = null; C.pintar(); }
    else if (k === 'bajar') bajar('codigos-de-rescate-unity-tech.txt', codigosTxt());
    else if (k === 'copiar') { try { await navigator.clipboard.writeText(codigosTxt()); C.toast('Códigos copiados'); } catch (x) { C.toast('No se pudo copiar: usá Descargar.'); } }
    else if (k === 'imprimir') { const p = document.createElement('pre'); p.className = 'uts-imprimir'; p.style.display = 'none'; p.textContent = codigosTxt(); document.body.appendChild(p); print(); setTimeout(() => p.remove(), 500); }
    else if (k === 'mfa-alta') { b.disabled = true; mfaAlta(); }
    else if (k === 'mfa-confirmar') mfaConfirmar();
    else if (k === 'mfa-cancelar') { const id = M.alta && M.alta.id; M.alta = null; M.err = ''; C.pintar(); if (id) api().unenroll({ factorId: id }).catch(() => {}); }
    else if (k === 'mfa-baja') { if (armar('mfa-baja')) mfaBaja(); }
  });
  document.addEventListener('input', e => { const t = e.target; if (t && t.id === 'uts_cod') { const v = t.value.replace(/\D/g, '').slice(0, 6); if (v !== t.value) t.value = v; if (v.length === 6) mfaConfirmar(); } });

  window.UTseg = {
    usar(o) { Object.assign(C, o); return window.UTseg; },
    OPCIONES, POR_DEFECTO, durTxt, equipo, cuando, ICO,
    inactividad, vencida, motivo, uso: () => uso(true),
    sesionesHtml, cargarSesiones, avisoNuevos,
    mfaHtml, mfaPaso, mfaVerificar, mfaActiva: () => activa(), codigosAbiertos: () => !!E.cods, mfaCargado: () => M.cargado, mfaCargar, rescateUsar, rescateHtml, rescateCrear,
    olvidar() { E.ses = undefined; E.resc = undefined; E.cods = null; M.cargado = false; M.factores = []; M.alta = null; M.err = ''; }
  };
})();
