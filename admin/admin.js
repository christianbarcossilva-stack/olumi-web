/* Panel de administración de Unity Tech (unitytech.uy/admin/) · v2 «master» 19/12/2026.
   Christian (19/12): «tenemos que poder ver el flujo de todo, porque si a alguien se le tranca algo o algo no funciona, poder verlo», desde un
   panel secreto, master, con mucha seguridad. v2 suma: Flujo (la torre de control: lo trancado arriba, con el porqué y el botón para rescatarlo),
   «Qué le pasó» en la ficha de cada empresa (todas las apps en una línea), la salud de cada pieza y la seguridad en capas:
     1. nginx no sirve esta página a un equipo que no esté habilitado con «ut admin-equipo» (404, como si no existiera);
     2. cuenta de administrador + doble verificación obligatoria (sin ella, solo se ofrece activarla), comprobadas también en la base (master-1912.sql);
     3. sesión propia de esta pestaña (no la de Olumi y Ondi), que se cierra a los 15 minutos sin uso; lo peligroso pide el código otra vez;
     4. cada entrada avisa por correo (y WhatsApp) con equipo, hora e IP; 5. el registro solo admite agregar.
   Pedido de Christian (26/11): un panel general para ver facturación, administrar cada plataforma y cada cliente, y recibir los reclamos.
   Junta lo que ya existía suelto: el «Panel Unity Tech» de Olumi (admin_*), el «Panel de Unity Tech» de Ondi (ondi_super_*),
   las licencias de Kliva, Girvo y el vigía del servidor. Usa solo funciones que ya están en la base; lo nuevo (registro de acciones,
   lista unificada de empresas, cobros de todas juntas y días de gracia) está en servidor/supabase/admin-1912.sql y, mientras no se
   aplique, la página anda igual y dice «Falta activar» donde corresponde. Anda con cobro-2.0.sql aplicado o sin aplicar.
   Seguridad: sin sesión no se pide ningún dato; con sesión, primero is_platform_admin() y, si la cuenta tiene doble verificación,
   el código. Cada acción sobre una empresa pide confirmación y se anota (admin_anotar) con la cuenta de quien la hizo.
   Sin on…= en el HTML (CSP del sitio): todo va por delegación de eventos. */
(() => {
  'use strict';
  // sesión propia de esta pestaña (sessionStorage): cerrar la pestaña es salir, y salir de acá no saca a nadie de Olumi ni de Ondi
  const CFG = window.OLUMI_CONFIG, sb = window.supabase.createClient(CFG.supabaseUrl, CFG.supabaseAnonKey, { auth: { persistSession: true, autoRefreshToken: true, storage: window.sessionStorage, storageKey: 'ut-admin' } });
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const sinTildes = t => String(t || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  const MAC = /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent), ATAJO = MAC ? '⌘K' : 'Ctrl K';
  const DIA = 864e5;

  // ── íconos propios (trazo 1,8) ──
  const P = {
    inicio: '<path d="M4 11.2 12 4.8l8 6.4v7.6a1.2 1.2 0 0 1-1.2 1.2H15v-5.5H9V20H5.2A1.2 1.2 0 0 1 4 18.8z"/>',
    empresas: '<path d="M4 20V6.6L11.5 4v16M11.5 8.8h7.3a1.2 1.2 0 0 1 1.2 1.2v10M3 20h18M7.3 8.5h.01M7.3 12h.01M7.3 15.5h.01M15.5 12.5h.01M15.5 16h.01"/>',
    cobros: '<rect x="3" y="5.5" width="18" height="13" rx="2.2"/><path d="M3 9.6h18M6.8 14.6h3.6"/>',
    reclamos: '<path d="M4 13.4 6.4 6a1.7 1.7 0 0 1 1.6-1.2h8a1.7 1.7 0 0 1 1.6 1.2L20 13.4v4.4a1.6 1.6 0 0 1-1.6 1.6H5.6A1.6 1.6 0 0 1 4 17.8z"/><path d="M4 13.4h4.4l1.3 2.2h4.6l1.3-2.2H20"/>',
    plataformas: '<rect x="4" y="4" width="16" height="6.6" rx="1.8"/><rect x="4" y="13.4" width="16" height="6.6" rx="1.8"/><path d="M7.6 7.3h.01M7.6 16.7h.01M11 7.3h5.4M11 16.7h5.4"/>',
    registro: '<path d="M9 6.5h10.5M9 12h10.5M9 17.5h10.5M4.8 6.5h.01M4.8 12h.01M4.8 17.5h.01"/>',
    lupa: '<circle cx="11" cy="11" r="6.5"/><path d="M16 16l4.5 4.5"/>',
    menu: '<path d="M4 7h16M4 12h16M4 17h16"/>', cerrar: '<path d="M6.5 6.5l11 11M17.5 6.5l-11 11"/>',
    salir: '<path d="M14 4.5h3.8a1.7 1.7 0 0 1 1.7 1.7v11.6a1.7 1.7 0 0 1-1.7 1.7H14M10 16l-4-4 4-4M6 12h10"/>',
    recargar: '<path d="M19.4 12a7.4 7.4 0 1 1-2.1-5.2M19.4 4.6v4h-4"/>',
    afuera: '<path d="M14 4.8h5.2V10M19.2 4.8l-8 8M17.2 13.6v4.2a1.6 1.6 0 0 1-1.6 1.6H6.4a1.6 1.6 0 0 1-1.6-1.6V8.6A1.6 1.6 0 0 1 6.4 7h4.2"/>',
    alerta: '<path d="M12 4.2 3.2 19.4h17.6z"/><path d="M12 10v4.3M12 16.9h.01"/>', ok: '<path d="m5 12.6 4.4 4.4L19 7.4"/>',
    reloj: '<circle cx="12" cy="12" r="8.2"/><path d="M12 7.6V12l3 1.9"/>', sobre: '<rect x="3.5" y="5.5" width="17" height="13" rx="2"/><path d="m4.5 7.2 7.5 5.8 7.5-5.8"/>',
    usuario: '<circle cx="12" cy="8.6" r="3.6"/><path d="M5 19.6c.8-3.4 3.6-5.4 7-5.4s6.2 2 7 5.4"/>', flecha: '<path d="m9.5 6 6 6-6 6"/>', atras: '<path d="m14.5 6-6 6 6 6"/>',
    servidor: '<rect x="4" y="4" width="16" height="16" rx="2.4"/><path d="M4 12h16M7.6 8h.01M7.6 16h.01"/>',
    llave: '<circle cx="8" cy="15" r="3.8"/><path d="m10.8 12.2 8.4-8.4M16 7l2.6 2.6M13.8 9.2l2 2"/>',
    mano: '<path d="M8.5 12.5V6.2a1.4 1.4 0 0 1 2.8 0v5.3M11.3 11V4.9a1.4 1.4 0 0 1 2.8 0V11M14.1 11V6.2a1.4 1.4 0 0 1 2.8 0v7.3c0 3.6-2.3 6.5-5.6 6.5-2.4 0-3.8-1.2-5.1-3.3l-2-3.3a1.4 1.4 0 0 1 2.3-1.6l1.8 2"/>',
    pausa: '<rect x="6.5" y="5" width="3.6" height="14" rx="1"/><rect x="13.9" y="5" width="3.6" height="14" rx="1"/>', play: '<path d="M7.5 5.2v13.6L18.5 12z"/>',
    mas: '<path d="M12 5.5v13M5.5 12h13"/>', flujo: '<circle cx="6" cy="6.5" r="2.3"/><circle cx="18" cy="17.5" r="2.3"/><path d="M8.3 6.5h4.2a2 2 0 0 1 2 2v7a2 2 0 0 0 2 2h-.8"/>',
    tarjeta: '<rect x="3" y="5.5" width="18" height="13" rx="2.2"/><path d="M3 9.6h18"/>', pulso: '<path d="M3 12.5h4.2l2.3-5.5 4.2 11 2.6-5.5H21"/>',
    candado: '<rect x="5" y="10.5" width="14" height="9.5" rx="2.2"/><path d="M8.5 10.5V8a3.5 3.5 0 0 1 7 0v2.5"/>', charla: '<path d="M5 18.6V7.2A2.2 2.2 0 0 1 7.2 5h9.6A2.2 2.2 0 0 1 19 7.2v6.6a2.2 2.2 0 0 1-2.2 2.2H8.6z"/>', nota: '<path d="M5 4.5h10l4 4v11H5z"/><path d="M14.5 4.5v4.3h4.3M8.5 13h7M8.5 16.5h5"/>'
  };
  const ico = (n, extra = '') => `<svg class="i"${extra} viewBox="0 0 24 24" aria-hidden="true">${P[n] || ''}</svg>`;
  const SIMBOLO = '<svg aria-hidden="true"><use href="#ut"/></svg>', MARCA = '<span class="ut-p">Unity <b>Tech</b></span>';

  // ── números, plata y fechas (es-UY, 24 h) ──
  const N = n => Number(n || 0).toLocaleString('es-UY');
  const dinero = (n, mon) => { const m = String(mon || 'USD').toUpperCase(), v = Number(n || 0);
    return (m === 'USD' ? 'US$ ' : m === 'UYU' ? '$ ' : m + ' ') + v.toLocaleString('es-UY', { minimumFractionDigits: v % 1 ? 2 : 0, maximumFractionDigits: 2 }); };
  const pl = (n, uno, varios) => `${N(n)} ${Number(n) === 1 ? uno : varios}`;
  const fecha = iso => { if (!iso) return '—'; const d = new Date(iso); return d.toLocaleDateString('es-UY', { day: 'numeric', month: 'short', ...(d.getFullYear() !== new Date().getFullYear() ? { year: 'numeric' } : {}) }); };
  const hora = iso => new Date(iso).toLocaleTimeString('es-UY', { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
  const fechaHora = iso => (iso ? `${fecha(iso)} · ${hora(iso)}` : '—');
  const hace = iso => { if (!iso) return 'Nunca'; const s = (Date.now() - Date.parse(iso)) / 1e3;
    return s < 60 ? 'Recién' : s < 3600 ? `Hace ${Math.round(s / 60)} min` : s < DIA / 1e3 ? `Hace ${Math.round(s / 3600)} h` : s < 30 * DIA / 1e3 ? `Hace ${pl(Math.round(s * 1e3 / DIA), 'día', 'días')}` : fecha(iso); };
  const enDias = iso => Math.floor((Date.parse(iso) - Date.now()) / DIA);   // negativo: ya pasó
  const diaISO = iso => (iso ? new Date(iso).toLocaleDateString('en-CA') : '');
  const finDelDia = d => (d ? new Date(d + 'T23:59:59').toISOString() : null);
  const sumarMeses = (iso, n) => { const d = new Date(Math.max(Date.now(), Date.parse(iso || 0) || 0)); d.setMonth(d.getMonth() + n); return d.toLocaleDateString('en-CA'); };
  const cap = s => ({ basico: 'Básico' })[s] || String(s || '').charAt(0).toUpperCase() + String(s || '').slice(1);
  const peso = b => (b < 1048576 ? Math.round(b / 1024) + ' KB' : b < 1073741824 ? (b / 1048576).toFixed(1).replace('.', ',') + ' MB' : (b / 1073741824).toFixed(2).replace('.', ',') + ' GB');
  // lo que dice el navegador en un error, en castellano (igual que el panel de Olumi)
  const errHumano = m => String(m || '').replace(/^(Aviso: )?(?:\w*Error: )?/, '$1').replace(/Cannot read propert(?:y|ies) of (?:undefined|null)(?: \(reading '([^']+)'\))?/g, (_, k) => 'faltaba un dato' + (k ? ` al leer «${k}»` : ''))
    .replace(/([\w$.]+) is not defined/g, 'no existe «$1»').replace(/([\w$.]+) is not a function/g, '«$1» no se puede usar así').replace(/\b(undefined|null|NaN)\b/g, '(vacío)');

  // ── apps y planes ──
  const APPS = { olumi: ['Olumi', 'var(--olumi)'], ondi: ['Ondi', 'var(--ondi)'], kliva: ['Kliva', 'var(--kliva)'], girvo: ['Girvo', 'var(--girvo)'], sincro: ['Sincronía', 'var(--acc)'], panel: ['Panel', 'var(--dim)'], cuenta: ['Cuenta', 'var(--info)'] };
  const appDe = a => (/^ondi/.test(a || '') ? 'ondi' : /^kliva/.test(a || '') ? 'kliva' : APPS[a] ? a : 'olumi');
  const chipApp = (k, txt = APPS[k][0], apagada) => `<span class="chip app${apagada ? ' apagada' : ''}" style="--c:${APPS[k][1]}">${esc(txt)}</span>`;
  const chipEst = e => (e ? `<span class="chip est ${e.tono || ''}">${esc(e.t)}</span>` : '');
  const PLAN_OLUMI = { gratis: 'Gratis', pro: 'Pro', empresa: 'Empresa' }, PLAN_ONDI = { prueba: 'Prueba', pro: 'Pro', empresa: 'Empresa' };
  const EXTRA_USD = 9;   // usuario extra de Olumi por mes (el mismo número que usa Olumi)
  const EXTRAS = [['presupuestos', 'Presupuestos y facturas en PDF'], ['abonos', 'Abonos con prioridad en tickets'], ['gcal', 'Google Calendar'], ['reportes', 'Reportes y rentabilidad'],
    ['inventario', 'Inventario y equipos'], ['whatsapp', 'WhatsApp automático'], ['cfe', 'Factura electrónica (CFE)'], ['marca', 'Logo y colores propios'], ['portal', 'Portal de clientes'],
    ['vivo', 'En vivo: mapa de la operación'], ['relojes', 'Relojes de control de personal'], ['odoo', 'Sincronización con Odoo'], ['medida', 'Desarrollo a medida (ver nota)']];
  const PTIPO = { agregar: 'Agregar algo', cambio: 'Cambio en la maqueta', problema: 'Algo no anda', otro: 'Otra cosa' }, PEST = { abierto: 'Abierto', en_curso: 'En curso', resuelto: 'Resuelto' };
  const MP = s => ({ approved: 'aprobado', authorized: 'activa', pending: 'pendiente', in_process: 'en proceso', rejected: 'rechazado', cancelled: 'cancelada', paused: 'pausada', refunded: 'devuelto', usd_rechazado: 'no aceptó dólares' })[s] || s || '';
  const PROL = { ver: 'Solo ver', pedir: 'Ver y pedir cambios', editar: 'Ver y editar su maqueta' };
  const GRACIA_PEDIDA = 21;   // Christian 26/11: más de 20 días antes de suspender (como Netflix)

  // ── los datos: cada uno sale de una función que ya existe (o de admin-1912.sql, marcadas con *) ──
  const FUENTES = {
    olumi: () => sb.rpc('admin_orgs'),
    planes: () => sb.from('plans').select('id,price_usd'),
    ondi: () => sb.rpc('ondi_super_panel'),
    kliva: () => sb.from('kliva_licencias').select('id,org_id,cliente,plan,equipos,hasta,estado,origen,email,pais,creado,enviada_en').eq('estado', 'activa').order('hasta', { ascending: true }),
    errores: () => sb.rpc('admin_errores', { dias: 7 }),
    mensajes: () => sb.rpc('admin_mensajes', { dias: 90 }),
    facturacion: () => sb.rpc('admin_facturacion'),
    gracia: () => sb.rpc('cobro_gracia'),                    // cobro-2.0.sql (si no está, 30 días como antes)
    vigia: () => sb.rpc('auto_vigia_ver'),
    base: () => sb.rpc('auto_base'),
    girvo: () => sb.rpc('auto_panel'),
    empresas: () => sb.rpc('admin_empresas'),              // *
    cobros: () => sb.rpc('admin_cobros', { dias: 180 }),    // *
    registro: () => sb.rpc('admin_registro_ver', { dias: 90 }),   // *
    ajustes: () => sb.rpc('admin_cobro_ajustes'),           // *
    flujo: () => sb.rpc('master_flujo')                      // master-1912.sql
  };
  const LIVIANAS = ['mensajes', 'errores', 'vigia', 'ondi', 'registro', 'flujo', 'girvo'];   // las que se vuelven a pedir solas (cada 15 s en Flujo, cada minuto en lo demás)
  const S = { d: {}, err: {}, falta: {}, vista: 'inicio', E: [], B: [], fil: { q: '', app: 'todas', est: 'todas', band: 'abiertos', bapp: 'todas' }, sel: null, cuando: 0, cargando: 0, yo: '', gracia: 30 };
  const noExiste = e => !!e && (['PGRST202', 'PGRST205', '42883', '42P01'].includes(e.code) || /could not find|does not exist|no existe/i.test(e.message || ''));
  const vencida = e => !!e && (e.code === 'PGRST301' || e.status === 401 || /JWT expired|invalid JWT/i.test(e.message || ''));
  const humano = e => { const m = String((e && (e.message || e.error_description)) || e || '');
    return /pedir_codigo/.test(m) ? 'falta el código del teléfono.' : /falta_doble_verificacion/.test(m) ? 'esta sesión no pasó el código del teléfono.' : /sin_permiso|solo_unitytech|permission/i.test(m) ? 'tu cuenta no tiene permiso para esto.'
      : /network|fetch|Failed/i.test(m) ? 'no hay conexión con el servidor.' : m || 'probá de nuevo.'; };

  async function traer(k) {
    try { const { data, error } = await FUENTES[k]();
      if (error) { if (vencida(error)) S.vencida = true; S.falta[k] = noExiste(error); S.err[k] = error; S.d[k] = undefined; }
      else { S.d[k] = data; delete S.err[k]; delete S.falta[k]; } }
    catch (e) { S.err[k] = e; }
  }
  async function traerTodo(lista = Object.keys(FUENTES)) {
    S.cargando++; pintarVivo();
    await Promise.all(lista.map(k => traer(k).then(() => { if (!S.cuando) { armar(); pedirPintar(); } })));
    S.cargando--; S.cuando = Date.now();
    if (S.vencida) return puerta('Tu sesión venció. Entrá de nuevo.');
    armar(); pintar(); pintarVivo();
  }

  // ── la lista única de empresas, con lo que tiene cada una en cada app ──
  function estOlumi(o) {
    if (!o) return null;
    if (o.founder) return { k: 'fundador', t: 'Fundador', tono: 'info' };
    if (o.plan !== 'gratis' && o.paid_until) {
      const d = enDias(o.paid_until);
      if (d >= 0) return d <= 7 ? { k: 'vence', t: d === 0 ? 'Vence hoy' : `Vence en ${pl(d, 'día', 'días')}`, tono: 'aviso', hasta: o.paid_until } : { k: 'al_dia', t: 'Al día', tono: 'ok', hasta: o.paid_until };
      const a = -d, susp = new Date(Date.parse(o.paid_until) + S.gracia * DIA).toISOString();
      return a >= S.gracia ? { k: 'suspendida', t: 'Suspendida', tono: 'mal', hasta: o.paid_until, atraso: a } : { k: 'atrasada', t: `Atrasada ${pl(a, 'día', 'días')}`, tono: 'mal', hasta: o.paid_until, atraso: a, suspende: susp };
    }
    if (o.trial_ends && enDias(o.trial_ends) >= 0) return { k: 'prueba', t: `Prueba hasta ${fecha(o.trial_ends)}`, tono: 'acc', hasta: o.trial_ends };
    if (o.plan !== 'gratis') return { k: 'atrasada', t: 'Sin fecha de pago', tono: 'mal' };
    return { k: 'gratis', t: 'Gratis', tono: '' };
  }
  const estOndi = x => (!x ? null : !x.activo ? { k: 'suspendida', t: 'Suspendida', tono: 'mal' } : x.plan === 'prueba' ? { k: 'prueba', t: 'Prueba', tono: 'acc' } : { k: 'manual', t: `${PLAN_ONDI[x.plan] || cap(x.plan)} · cobro a mano`, tono: 'ok' });
  function estKliva(L) {
    if (!L.length) return null;
    const h = L.map(l => l.hasta).filter(Boolean).sort().pop();
    if (!h || L.some(l => !l.hasta)) return { k: 'al_dia', t: 'Sin vencimiento', tono: 'ok' };
    const d = enDias(h);
    return d < 0 ? { k: 'vencida', t: 'Licencia vencida', tono: 'mal', hasta: h } : d <= 7 ? { k: 'vence', t: `Vence en ${pl(d, 'día', 'días')}`, tono: 'aviso', hasta: h } : { k: 'al_dia', t: `Hasta ${fecha(h)}`, tono: 'ok', hasta: h };
  }
  const PESO = { suspendida: 6, vencida: 5, atrasada: 5, vence: 4, prueba: 3, manual: 2, al_dia: 2, fundador: 1, gratis: 0 };
  function armar() {
    // la gracia: la de admin_cobro_ajustes (admin-1912), si no la de cobro_gracia (cobro-2.0) y, sin ninguna, 30 días (org_plan de antes de cobro-2.0)
    const g = Number(S.d.ajustes?.gracia_dias ?? S.d.gracia);
    S.gracia = g > 0 ? g : 30; S.graciaDe = S.d.ajustes ? 'ajustes' : Number(S.d.gracia) > 0 ? 'cobro_gracia' : 'fija';
    const precio = Object.fromEntries((S.d.planes || []).map(p => [p.id, Number(p.price_usd) || 0]));
    const U = new Map((S.d.empresas || []).map(x => [x.id, x])), ondiIds = new Set((S.d.ondi?.empresas || []).map(x => x.org_id)), M = new Map();
    const una = (id, nombre) => { let e = M.get(id); if (!e) M.set(id, e = { id, nombre: nombre || 'Sin nombre', olumi: null, ondi: null, kliva: [], usuarios: null, ultimo: null, creado: null, duenio: '', real: !String(id).startsWith('kliva:') }); return e; };
    for (const o of S.d.olumi || []) {
      const e = una(o.id, o.name), u = U.get(o.id);
      if (u ? u.olumi?.usa : !ondiIds.has(o.id) || o.founder || o.plan !== 'gratis' || o.trial_ends) e.olumi = o;
      e.creado = o.created_at; e.duenio = o.owner_email || ''; e.usuarios = o.users;
    }
    for (const x of S.d.ondi?.empresas || []) { const e = una(x.org_id, x.name); e.ondi = x; e.ultimo = x.ultimo || e.ultimo; e.creado ||= x.created_at; }
    for (const l of S.d.kliva || []) una(l.org_id || 'kliva:' + l.id, l.cliente).kliva.push(l);
    for (const u of S.d.empresas || []) { const e = una(u.id, u.nombre); e.usuarios = u.usuarios; e.duenio = u.duenio || e.duenio; if (u.ultimo_ingreso && (!e.ultimo || u.ultimo_ingreso > e.ultimo)) e.ultimo = u.ultimo_ingreso; }
    for (const e of M.values()) {
      e.est = { olumi: estOlumi(e.olumi), ondi: estOndi(e.ondi), kliva: estKliva(e.kliva) };
      e.peor = Object.values(e.est).filter(Boolean).sort((a, b) => PESO[b.k] - PESO[a.k])[0] || { k: 'gratis', t: 'Sin apps', tono: '' };
      e.paga = ['al_dia', 'vence'].includes(e.est.olumi?.k) || e.est.ondi?.k === 'manual' || (e.kliva.some(l => l.origen === 'pago') && e.est.kliva?.k !== 'vencida');
      e.mrr = ['al_dia', 'vence'].includes(e.est.olumi?.k) ? (precio[e.olumi.plan] || 0) + (Number(e.olumi.extra_users) || 0) * EXTRA_USD : 0;
      e.apps = ['olumi', 'ondi', 'kliva'].filter(k => k === 'kliva' ? e.kliva.length : e[k]);
      e.busca = sinTildes([e.nombre, e.duenio, ...e.apps].join(' '));
    }
    S.E = [...M.values()].sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));
    S.B = bandeja();
  }
  // la bandeja: lo que llega de las apps (mensajes de Olumi, pedidos de Ondi a Unity Tech y pedidos de acceso a Ondi)
  function bandeja() {
    const L = [];
    for (const m of S.d.mensajes || []) L.push({ id: 'm' + m.id, tipo: 'mensaje', app: appDe(m.app), empresa: m.empresa, quien: m.nombre, email: m.email, texto: m.mensaje, creado: m.creado, abierto: !m.leido, sub: `Pantalla ${m.vista || '—'} · ${m.app || ''} ${m.version || ''}`, raw: m });
    for (const p of (S.d.ondi?.pedidos || []).filter(p => p.para === 'unity')) L.push({ id: 'p' + p.id, tipo: 'pedido', app: 'ondi', empresa: p.empresa, quien: p.nombre, email: p.email, texto: p.texto, creado: p.created_at, abierto: p.estado !== 'resuelto', sub: (PTIPO[p.tipo] || p.tipo) + (p.cliente ? ' · ' + p.cliente : ''), raw: p });
    for (const s of S.d.ondi?.solicitudes || []) L.push({ id: 's' + s.id, tipo: 'acceso', app: 'ondi', empresa: s.empresa || s.instaladora, quien: s.nombre, email: s.email, texto: s.mensaje || '', creado: s.created_at, abierto: s.estado === 'nueva', sub: [s.instaladora && 'Instaladora: ' + s.instaladora, s.telefono].filter(Boolean).join(' · '), raw: s });
    return L.sort((a, b) => (b.abierto - a.abierto) || Date.parse(b.creado) - Date.parse(a.creado));
  }
  const TIPO = { mensaje: 'Mensaje', pedido: 'Pedido a Unity Tech', acceso: 'Pide acceso' };

  // ── pedazos de pantalla ──
  const falta = (que, archivo = 'admin-1912.sql') => `<div class="falta">${ico('alerta')}<span>${que} <b>falta activar</b> <code>${esc(archivo)}</code> (está listo en el repositorio, sin aplicar).</span></div>`;
  const cargando = (n = 3) => `<div class="lista">${Array.from({ length: n }, () => '<div class="fila"><div class="t"><div class="cargando" style="width:60%"></div></div></div>').join('')}</div>`;
  const vacio = (t, i = 'ok') => `<div class="vacio">${ico(i)}<div>${t}</div></div>`;
  const sinOndi = () => (S.err.ondi && !S.falta.ondi ? `<div class="falta">${ico('alerta')}<span>Ondi no respondió: ${/sin_permiso/.test(S.err.ondi.message || '') ? 'tu cuenta no está en el equipo de Unity Tech de Ondi (<code>ondi_super</code>).' : esc(humano(S.err.ondi))}</span></div>` : '');
  const cifra = (t, v, sub = '', tono = '', ir = '') => `<${ir ? `a href="#${ir}"` : 'div'} class="cifra ${tono}"><span>${t}</span><b>${v}</b>${sub ? `<small>${sub}</small>` : ''}</${ir ? 'a' : 'div'}>`;
  const seg = (k, ops) => `<div class="seg" role="group">${ops.map(([v, t]) => `<button data-seg="${k}" data-v="${v}" aria-pressed="${S.fil[k] === v}">${t}</button>`).join('')}</div>`;
  const VISTAS = [['inicio', 'Inicio', 'inicio'], ['flujo', 'Flujo', 'pulso'], ['empresas', 'Empresas', 'empresas'], ['cobros', 'Facturación', 'cobros'], ['reclamos', 'Reclamos', 'reclamos'], ['plataformas', 'Plataformas', 'plataformas'], ['registro', 'Registro', 'registro']];
  const cab = (t, p, acc = '') => `<div class="cab"><div><h1>${t}</h1>${p ? `<p>${p}</p>` : ''}</div><div class="acc">${acc}</div></div>`;
  const recargar = () => `<button class="btn chico" data-a="recargar" title="Actualizar">${ico('recargar', S.cargando ? ' style="animation:gira .9s linear infinite"' : '')}Actualizar</button>`;
  const listo = () => S.cuando || S.d.olumi;

  // Inicio: lo que hay, lo que cobra y lo que necesita atención
  function vInicio() {
    const E = S.E, n = k => E.filter(e => k === 'kliva' ? e.kliva.length : e[k]).length;
    const pagan = E.filter(e => e.paga), mrr = E.reduce((a, e) => a + e.mrr, 0);
    const venc = E.filter(e => Object.values(e.est).some(x => x && x.hasta && ['al_dia', 'vence'].includes(x.k) && enDias(x.hasta) <= 30)).length;
    const atr = E.filter(e => Object.values(e.est).some(x => x && ['atrasada', 'vencida', 'suspendida'].includes(x.k))).length;
    const err24 = (S.d.errores || []).filter(x => Date.now() - Date.parse(x.ultimo) < DIA), abiertos = S.B.filter(b => b.abierto).length;
    return cab(saludo(), 'Todo Unity Tech de un vistazo: las empresas de Olumi, Ondi y Kliva, lo que se cobra y lo que espera respuesta.', recargar()) +
      `<div class="cifras">
        ${cifra('Empresas', listo() ? N(E.length) : '—', `<span class="partes"><span><i class="punto" style="--c:var(--olumi)"></i>Olumi ${n('olumi')}</span><span><i class="punto" style="--c:var(--ondi)"></i>Ondi ${n('ondi')}</span><span><i class="punto" style="--c:var(--kliva)"></i>Kliva ${n('kliva')}</span></span>`, '', 'empresas')}
        ${cifra('Pagan', listo() ? N(pagan.length) : '—', mrr ? `≈ ${dinero(mrr)} por mes en Olumi` : 'Sin cobros en línea todavía', '', 'cobros')}
        ${cifra('Vencen en 30 días', listo() ? N(venc) : '—', atr ? pl(atr, 'atrasada', 'atrasadas') : 'Ninguna atrasada', atr ? 'mal' : venc ? 'aviso' : '', 'cobros')}
        ${cifra('Errores en 24 h', S.err.errores || !S.d.errores ? '—' : N(err24.reduce((a, x) => a + (Number(x.veces) || 1), 0)), err24.length ? pl(err24.length, 'error distinto', 'errores distintos') : 'Las apps andan sin errores', err24.length ? 'aviso' : S.d.errores ? 'bien' : '', 'plataformas')}
        ${cifra('Sin responder', listo() ? N(abiertos) : '—', 'Mensajes, pedidos y accesos', abiertos ? 'aviso' : '', 'reclamos')}
      </div>
      <div class="rejilla"><section class="caja g7 atencion"><h2>Necesita atención <small>${S.cuando ? 'Actualizado a las ' + hora(new Date(S.cuando).toISOString()) : ''}</small></h2>${atencion()}</section>
        <div class="g5"><section class="caja">${servidorHtml(true)}</section><section class="caja"><h2>Últimos movimientos <a class="btn chico fantasma" href="#registro">Ver todo${ico('flecha')}</a></h2>${movimientos(6)}</section></div></div>`;
  }
  function saludo() { const h = new Date().getHours(); return h < 6 || h >= 20 ? 'Buenas noches' : h < 13 ? 'Buen día' : 'Buenas tardes'; }
  function atencion() {
    if (!listo()) return cargando(4);
    const L = [], fila = (c, i, t, s, href) => L.push(`<a class="fila" href="${href}"><span class="ico-est" style="--c:${c}">${ico(i)}</span><span class="t"><b>${t}</b><span>${s}</span></span>${ico('flecha')}</a>`);
    for (const e of S.E) for (const k of ['olumi', 'ondi', 'kliva']) { const x = e.est[k], ir = `#${S.vista}/e/${encodeURIComponent(e.id)}`; if (!x) continue;
      if (['atrasada', 'suspendida', 'vencida'].includes(x.k)) fila('var(--mal)', 'tarjeta', `${esc(e.nombre)} · ${APPS[k][0]}: ${esc(x.t.toLowerCase())}`, x.suspende ? `Pasa a «solo mirar» el ${fecha(x.suspende)}` : x.k === 'vencida' ? 'Kliva volvió a 2 equipos' : k === 'ondi' ? 'No puede usar Ondi' : 'Ya no tiene el plan', ir);
      else if (x.k === 'vence') fila('var(--warn)', 'reloj', `${esc(e.nombre)} · ${APPS[k][0]}: ${esc(x.t.toLowerCase())}`, `Pago hasta el ${fecha(x.hasta)}`, ir); }
    const ab = t => S.B.filter(b => b.abierto && b.tipo === t).length;
    if (ab('mensaje')) fila('var(--acc)', 'sobre', pl(ab('mensaje'), 'mensaje sin responder', 'mensajes sin responder'), 'Llegaron con «Escribirle a Unity Tech»', '#reclamos');
    if (ab('pedido')) fila('var(--acc)', 'reclamos', pl(ab('pedido'), 'pedido de Ondi abierto', 'pedidos de Ondi abiertos'), 'Pedidos de las empresas a Unity Tech', '#reclamos');
    if (ab('acceso')) fila('var(--info)', 'usuario', pl(ab('acceso'), 'persona pide', 'personas piden') + ' acceso a Ondi', 'Entraron sin código', '#reclamos');
    const fal = S.d.vigia?.fallando || []; if (fal.length) fila('var(--mal)', 'servidor', `El servidor: ${pl(fal.length, 'cosa caída', 'cosas caídas')}`, esc(fal.map(f => f.que).join(' · ')), '#plataformas');
    const err24 = (S.d.errores || []).filter(x => Date.now() - Date.parse(x.ultimo) < DIA); if (err24.length) fila('var(--warn)', 'alerta', pl(err24.length, 'error nuevo en las apps', 'errores nuevos en las apps'), esc(errHumano(err24[0].mensaje)), '#plataformas');
    const T = S.d.flujo ? trancados() : [], tm = T.filter(x => x.tono === 'mal').length;
    if (T.length) L.unshift(`<a class="fila" href="#flujo"><span class="ico-est" style="--c:var(--${tm ? 'mal' : 'warn'})">${ico('pulso')}</span><span class="t"><b>${pl(T.length, 'cosa trancada o con error', 'cosas trancadas o con error')} en el flujo</b><span>${esc(T[0].t)}</span></span>${ico('flecha')}</a>`);
    const apr = S.d.girvo?.aprobaciones?.length; if (apr) fila('var(--girvo)', 'flujo', `Girvo: ${pl(apr, 'paso espera', 'pasos esperan')} tu aprobación`, 'Nada sale a un cliente sin que lo apruebes', '/girvo/app/#ejecuciones');
    return L.length ? `<div class="lista">${L.slice(0, 12).join('')}</div>${L.length > 12 ? `<p class="nota" style="padding:8px 12px 0">Y ${pl(L.length - 12, 'cosa más', 'cosas más')}.</p>` : ''}` : vacio('Nada pendiente. Todo al día.');
  }
  function movimientos(max) {
    const R = (S.d.registro || []).map(r => ({ c: r.creado, t: r.accion, s: [r.empresa, r.email].filter(Boolean).join(' · ') }));
    const O = (S.d.ondi?.actividad || []).map(a => ({ c: a.created_at, t: a.que, s: [a.empresa, a.detalle, a.email].filter(Boolean).join(' · ') }));
    const L = [...R, ...O].sort((a, b) => Date.parse(b.c) - Date.parse(a.c)).slice(0, max);
    if (!L.length) return S.cuando ? vacio('Todavía no hay movimientos.', 'registro') : cargando(3);
    return `<div class="lista">${L.map(x => `<div class="fila"><span class="t"><b>${esc(x.t)}</b><span>${esc(x.s)}</span></span><span class="m d mono">${esc(hace(x.c))}</span></div>`).join('')}</div>`;
  }
  function servidorHtml(corto) {
    const v = S.d.vigia, b = S.d.base;
    let h = `<h2>Servidor ${v ? `<span class="chip est ${v.fallando?.length ? 'mal' : 'ok'}">${v.fallando?.length ? 'Con fallas' : 'Todo anda'}</span>` : ''}</h2>`;
    if (S.falta.vigia) h += falta('El vigía mira el servidor cada 5 minutos, pero para verlo acá', 'vigia-1612.sql');
    else if (!v) h += S.err.vigia ? `<p class="nota">No se pudo leer el vigía: ${esc(humano(S.err.vigia))}</p>` : cargando(2);
    else {
      h += v.fallando?.length ? `<div class="lista">${v.fallando.map(f => `<div class="fila"><span class="t"><b>${esc(f.que)}</b><span>${esc(f.falla)}</span></span><span class="m d mono">${f.desde ? esc(hace(new Date(f.desde * 1e3).toISOString())) : ''}</span></div>`).join('')}</div>`
        : `<p class="nota">La web, las apps, la base, los respaldos y el candado andan. Última vuelta del vigía: <b>${esc(hace(v.visto).toLowerCase())}</b>.</p>`;
      if (!corto && v.historia?.length) h += `<details class="mas"><summary>Lo último que anotó</summary><ul class="historia">${v.historia.slice(-12).reverse().map(x => `<li>${esc(x)}</li>`).join('')}</ul></details>`;
    }
    if (b) h += `<div class="pares" style="margin-top:12px"><div><span>Base</span><b>${peso(b.bytes)}</b></div><div><span>Usuarios</span><b>${N(b.usuarios)}</b></div><div><span>Archivos</span><b>${b.archivos ? peso(b.archivos.bytes) : '—'}</b></div>${corto ? '' : `<div><span>Conexiones</span><b>${N(b.conectados)}</b></div>`}</div>`;
    return h;
  }

  // Flujo: la torre de control. Todo lo que se mueve entre las apps; arriba, lo trancado o con error, con el porqué en palabras simples
  // y el botón para rescatarlo. Los datos salen de master_flujo (master-1912.sql); la salud, del vigía y del motor de Girvo.
  const MIN = 60e3, viejo = (iso, ms) => !iso || Date.now() - Date.parse(iso) > ms, hace2 = iso => hace(iso).toLowerCase();
  const TIPO_EV = t => ({ 'ondi.equipo.caido': 'un equipo caído de Ondi', 'ondi.equipo.volvio': 'un equipo que volvió en Ondi' })[t] || `«${t}»`;
  const COBRO_T = { preapproval: 'Suscripción', payment: 'Cobro', cancel: 'Cancelación', licencia: 'Licencia', moneda: 'Moneda' };
  const motor = () => { const m = S.d.flujo?.girvo?.motor || S.d.girvo?.motor; return { visto: m?.visto, vivo: !!m && !viejo(m.visto, 2 * MIN), hay: !!(S.d.flujo?.girvo || S.d.girvo) }; };
  // lo que mira el vigía cada 5 minutos (los mismos textos que ut-vigia), más el motor de Girvo y el vigía mismo
  const SALUD = [['Web', 'La web ('], ['Olumi', 'La app de Olumi'], ['Ondi', 'La app de Ondi'], ['Kliva', 'La web de Kliva'], ['Cuentas', 'Las cuentas'], ['Datos', 'Los datos'], ['Archivos', 'Las fotos'], ['Funciones', 'Las funciones'], ['Servicios', 'Los servicios'], ['Respaldo', 'El respaldo']];
  function saludHtml() {
    const v = S.d.vigia, m = motor(), sal = (t, est, sub) => `<a class="sal ${est}" href="#plataformas"><i></i><b>${t}</b><small>${esc(sub)}</small></a>`;
    const vig = !v ? sal('Vigía', '', S.falta.vigia ? 'falta activar' : 'sin dato') : viejo(v.visto, 12 * MIN) ? sal('Vigía', 'mal', 'no mira desde ' + hace2(v.visto)) : sal('Vigía', 'ok', 'mira cada 5 min');
    return `<div class="salud" aria-label="Salud de cada pieza">${SALUD.map(([t, pre]) => { const f = (v?.fallando || []).find(x => String(x.que).startsWith(pre));
        return !v ? sal(t, '', 'sin dato') : f ? sal(t, 'mal', f.desde ? 'caído ' + hace2(new Date(f.desde * 1e3).toISOString()) : f.falla) : sal(t, 'ok', 'anda'); }).join('')}
      ${m.hay ? sal('Girvo', m.vivo ? 'ok' : 'mal', m.vivo ? 'motor en marcha' : m.visto ? 'sin señal ' + hace2(m.visto) : 'sin señal') : sal('Girvo', '', 'sin dato')}${vig}</div>`;
  }
  function trancados() {
    const F = S.d.flujo || {}, L = [], m = motor(), add = (tono, i, t, s, x = {}) => L.push({ tono, i, t, s, ...x });
    if (F.girvo && !m.vivo) add('mal', 'flujo', 'El motor de Girvo no da señales', `${m.visto ? 'Lo último fue ' + hace2(m.visto) : 'Nunca dio señales'}. Sin el motor no se reparte nada: ni la Sincronía ni los flujos. En la consola del servidor: ut estado.`);
    if (F.freno) add('aviso', 'pausa', 'La Sincronía está frenada para todas las empresas', 'Las notas esperan en el buzón y salen solas cuando sueltes el freno.', { freno: true });
    for (const e of F.buzon?.mal || []) add(e.motivo === 'error' ? 'mal' : 'aviso', 'pulso', `Sincronía · ${e.empresa || '—'}: ${TIPO_EV(e.tipo)}`,
      e.motivo === 'espera' ? `Espera desde ${hace2(e.proximo)} y nadie la tomó. ${m.vivo ? 'El motor anda: puede que el cartero esté trabado.' : 'El motor de Girvo no da señales.'}`
        : e.motivo === 'tomado' ? `Girvo la tomó ${hace2(e.tomado)} y no terminó (¿se reinició a mitad?). Se retoma sola a los 10 minutos; si no, reintentala.`
        : `No se pudo${e.intentos > 1 ? ` después de ${e.intentos} intentos` : ''}: ${errHumano(e.detalle || 'sin detalle')}.`, { org: e.org, re: e.motivo !== 'espera' && ['buzon', e.id] });
    for (const t of F.girvo?.mal || []) add(t.motivo === 'error' ? 'mal' : 'aviso', 'flujo', `Girvo · ${t.empresa || '—'} · ${t.flujo || 'flujo'}`,
      t.motivo === 'espera' ? `El paso «${t.paso}» tenía que correr ${hace2(t.correr_en)} y no arrancó.${m.vivo ? '' : ' El motor no da señales.'}`
        : t.motivo === 'corriendo' ? `El paso «${t.paso}» arrancó ${hace2(t.tomado_en)} y no terminó.` : `Falló el paso «${t.paso}»: ${errHumano(t.detalle || 'sin detalle')}.`, { org: t.org, re: t.motivo !== 'espera' && ['girvo', t.id] });
    for (const r of F.ondi?.revision || []) if (r.nombre === 'ondi-revisar' && (!r.activa || viejo(r.bien, 15 * MIN)))
      add('mal', 'servidor', 'Ondi no está revisando los equipos', `La revisión de cada 5 minutos ${!r.activa ? 'está apagada' : r.bien ? 'anduvo bien por última vez ' + hace2(r.bien) : 'nunca anduvo'}. Sin ella no se abren alertas ni tickets.`);
    for (const i of F.ondi?.integradores || []) if (viejo(i.visto, 15 * MIN))
      add('mal', 'servidor', `Ondi · ${i.empresa || '—'}: el integrador de ${i.sitio} no reporta`, `${i.visto ? 'Su último reporte fue ' + hace2(i.visto) : 'Nunca reportó'}. Puede que la máquina del cliente esté apagada o sin internet.`, { org: i.org });
    for (const t of F.tareas || []) add('mal', 'reloj', `La tarea «${t.nombre}» de la base falló`, `${hace(t.cuando)}: ${errHumano(t.detalle || t.estado)}.`);
    if (F.llamadas?.fallas) add('aviso', 'alerta', `${pl(F.llamadas.fallas, 'llamada', 'llamadas')} de la base a sus funciones ${F.llamadas.fallas === 1 ? 'no anduvo' : 'no anduvieron'}`, `De ${N(F.llamadas.total)} en 24 h. La última, ${hace2(F.llamadas.ultima_falla)}.`);
    for (const b of F.cobros || []) if (/rejected|cancelled|usd_rechazado|^error/.test(b.estado || ''))
      add('aviso', 'tarjeta', `Mercado Pago · ${b.empresa || '—'}: ${MP(b.estado)}`, `${COBRO_T[b.tipo] || b.tipo} de ${APPS[appDe(b.app)][0]} · ${hace2(b.creado)}.`, { org: b.org });
    for (const l of F.kliva || []) if (l.visto && viejo(l.visto, 7 * 1440 * MIN)) add('aviso', 'llave', `Kliva · ${l.cliente}: no pide su licencia`, `La pidió por última vez ${hace2(l.visto)}. Puede que ese Kliva esté apagado o sin internet.`, { org: l.org });
    return L.sort((a, b) => (b.tono === 'mal') - (a.tono === 'mal'));
  }
  const irEmpresa = (id, nom, cls = 'lnk') => (id ? `<a class="${cls}" href="#${S.vista}/e/${encodeURIComponent(id)}">${esc(nom || '—')}</a>` : `<b>${esc(nom || '—')}</b>`);
  const sw = (a, on, attrs, etiqueta) => `<button class="sw" role="switch" aria-checked="${!!on}" data-a="${a}" data-v="${on ? 0 : 1}" ${attrs} aria-label="${esc(etiqueta)}"><i></i></button>`;
  const num = (t, v, tono = '') => `<div class="nm ${tono}"><b>${v == null ? '—' : N(v)}</b><span>${t}</span></div>`;
  const mas = (n, max) => (n > max ? `<p class="nota" style="padding:6px 12px 0">Y ${pl(n - max, 'más', 'más')}.</p>` : '');
  const corr = (k, c, i, t, sub, cuerpo) => `<section class="caja corr" id="c-${k}"><h2><span class="t-ico" style="--c:${c}">${ico(i)}</span><span class="tt">${t}</span><small>${sub}</small></h2>${cuerpo}</section>`;
  function vFlujo() {
    const F = S.d.flujo, T = F ? trancados() : [], malos = T.filter(x => x.tono === 'mal').length;
    const re = (tipo, n) => (n > 1 ? `<button class="btn chico" data-a="reintentar-todo" data-tipo="${tipo}">${ico('recargar')}Reintentar todo ${tipo === 'buzon' ? 'de la Sincronía' : 'de Girvo'} (${n})</button>` : '');
    const nB = T.filter(x => x.re?.[0] === 'buzon').length, nG = T.filter(x => x.re?.[0] === 'girvo').length;
    const filaT = x => `<div class="fila trn"><span class="ico-est" style="--c:var(--${x.tono === 'mal' ? 'mal' : 'warn'})">${ico(x.i)}</span><span class="t"><b>${esc(x.t)}</b><span class="pq">${esc(x.s)}</span></span>
      <span class="acc-f">${x.re ? `<button class="btn chico" data-a="reintentar" data-tipo="${x.re[0]}" data-id="${x.re[1]}">${ico('recargar')}Reintentar</button>` : ''}${x.freno ? '<button class="btn chico" data-a="freno" data-v="0">Soltar el freno</button>' : ''}${x.org ? irEmpresa(x.org, 'Ver empresa', 'btn chico fantasma') : ''}</span></div>`;
    return cab('Flujo', 'Todo lo que se mueve entre las apps, en vivo. Arriba, lo trancado o con error y por qué; al lado, el botón para destrabarlo.', recargar()) + saludHtml() +
      (S.falta.flujo ? falta('Para ver el flujo de todo (Sincronía, Girvo, entradas, cobros, Ondi y Kliva) y rescatar lo trancado,', 'master-1912.sql')
        : S.err.flujo && !F ? `<div class="falta">${ico('alerta')}<span>No se pudo leer el flujo: ${esc(humano(S.err.flujo))}</span></div>` : !F ? cargando(5)
        : `<section class="caja trancados"><h2><span>Trancado o con error <span class="chip est ${malos ? 'mal' : T.length ? 'aviso' : 'ok'}">${T.length ? N(T.length) : 'Nada'}</span></span><span class="acc-f">${re('buzon', nB)}${re('girvo', nG)}</span></h2>
            ${T.length ? `<div class="lista">${T.slice(0, 30).map(filaT).join('')}</div>${mas(T.length, 30)}` : vacio('Nada trancado. Todo fluye.')}</section>
          <div class="corrientes">${cSincro(F)}${cGirvo(F)}${cOndi(F)}${cEntradas(F)}${cCobros(F)}${cKliva(F)}</div>`);
  }
  function cSincro(F) {
    const X = F.sincro || [], b = F.buzon || {}, on = X.filter(s => s.activa).length;
    return corr('sincro', 'var(--acc)', 'pulso', 'Sincronía', X.length ? `${on} de ${pl(X.length, 'empresa', 'empresas')}` : '', !F.sincro ? '<p class="nota">No está en esta base.</p>' : `
      <div class="nums">${num('En el buzón', (b.pendientes || 0) + (b.tomadas || 0))}${num('Hechas hoy', b.hechas)}${num('Errores (7 días)', b.errores, b.errores ? 'mal' : '')}</div>
      <div class="ctrl"><div><span><b>Freno general</b><small>${F.freno ? 'Puesto: no sale nada, todo espera en el buzón' : 'Suelto: corre normal'}</small></span>${F.freno ? '<button class="btn chico" data-a="freno" data-v="0">Soltar</button>' : '<button class="btn chico peligro" data-a="freno" data-v="1">Frenar todo</button>'}</div>
        <div><span><b>Quién la prende</b><small>${F.solo_unitytech ? 'Solo Unity Tech, hasta que exista el cobro' : 'También el dueño de cada empresa'}</small></span><button class="btn chico" data-a="sincro-quien" data-v="${F.solo_unitytech ? 0 : 1}">Cambiar</button></div></div>
      ${X.length ? `<div class="lista">${X.slice(0, 8).map(s => `<div class="fila"><span class="t">${irEmpresa(s.org, s.empresa)}<span>${!s.activa ? 'Apagada' : [s.errores && pl(s.errores, 'error', 'errores'), s.pendientes && `${s.pendientes} esperando`, s.ultima ? 'último ' + hace2(s.ultima) : 'sin movimiento'].filter(Boolean).join(' · ')}</span></span>${sw('sincro', s.activa, `data-o="${esc(s.org)}"`, 'Sincronía de ' + s.empresa)}</div>`).join('')}</div>${mas(X.length, 8)}` : vacio('Ninguna empresa con Ondi todavía.', 'empresas')}`);
  }
  function cGirvo(F) {
    const g = F.girvo, m = motor(), L = [...(g?.flujos || [])].sort((a, b) => b.errores - a.errores || (b.prendido - a.prendido));
    return corr('girvo', 'var(--girvo)', 'flujo', 'Girvo', g ? `<span class="chip est ${m.vivo ? 'ok' : 'mal'}">${m.vivo ? 'En marcha' : 'Sin señal'}</span>` : '', !g ? '<p class="nota">Girvo no está instalado en esta base.</p>' : `
      <div class="nums">${num('Esperando', g.esperando)}${num('Corriendo', g.corriendo)}${num('Flujos prendidos', L.filter(f => f.prendido).length)}</div>
      ${L.length ? `<div class="lista">${L.slice(0, 8).map(f => `<div class="fila"><span class="t"><b>${esc(f.nombre)}</b><span>${irEmpresa(f.org, f.empresa, 'lnk sub')} · ${f.errores ? `<em class="mal">${pl(f.errores, 'error', 'errores')} hoy</em> · ` : ''}${f.ultima ? hace2(f.ultima) : 'nunca corrió'}</span></span>${sw('girvo', f.prendido, `data-id="${esc(f.id)}"`, (f.prendido ? 'Pausar ' : 'Prender ') + f.nombre)}</div>`).join('')}</div>${mas(L.length, 8)}` : vacio('Sin flujos.', 'flujo')}
      <a class="btn chico fantasma" href="/girvo/app/" target="_blank" rel="noopener" style="margin-top:8px">Abrir Girvo${ico('afuera')}</a>`);
  }
  function cOndi(F) {
    const A = F.ondi?.alertas || [], I = F.ondi?.integradores || [], rv = (F.ondi?.revision || []).find(r => r.nombre === 'ondi-revisar'), mal = I.filter(i => viejo(i.visto, 15 * MIN));
    return corr('ondi', 'var(--ondi)', 'servidor', 'Ondi', rv ? `Revisa cada 5 min · ${rv.bien ? hace2(rv.bien) : 'nunca'}` : '', `
      <div class="nums">${num('Alertas abiertas', A.reduce((a, x) => a + Number(x.n), 0), A.length ? 'aviso' : '')}${num('Sin ticket', A.reduce((a, x) => a + Number(x.sin_ticket || 0), 0))}${num('Integradores sin reportar', I.length ? mal.length : null, mal.length ? 'mal' : '')}</div>
      ${A.length || I.length ? `<div class="lista">${A.slice(0, 4).map(x => `<div class="fila"><span class="t">${irEmpresa(x.org, x.empresa)}<span>${pl(x.n, 'alerta abierta', 'alertas abiertas')} · la primera ${hace2(x.desde)}</span></span></div>`).join('')}
        ${[...mal, ...I.filter(i => !mal.includes(i))].slice(0, 5).map(i => `<div class="fila"><span class="t"><b>Integrador · ${esc(i.sitio)}</b><span>${irEmpresa(i.org, i.empresa, 'lnk sub')} · ${viejo(i.visto, 15 * MIN) ? `<em class="mal">${i.visto ? 'último reporte ' + hace2(i.visto) : 'nunca reportó'}</em>` : 'reportó ' + hace2(i.visto)}</span></span></div>`).join('')}</div>` : vacio('Sin alertas abiertas.', 'ok')}`);
  }
  function cEntradas(F) {
    const E = F.entradas || [];
    return corr('entradas', 'var(--olumi)', 'charla', 'Entradas a Olumi', 'WhatsApp y correo', !F.entradas ? '<p class="nota">No está en esta base.</p>' : E.length ? `<div class="lista">${E.slice(0, 7).map(x => `<div class="fila"><span class="t">${irEmpresa(x.org, x.empresa)}<span>${x.canal === 'correo' ? 'Correo' : 'WhatsApp'} · ${viejo(x.ultima, 2880 * MIN) ? `<em class="aviso">lo último ${hace2(x.ultima)}</em>` : 'lo último ' + hace2(x.ultima)}</span></span><span class="m d mono">${x.hoy ? N(x.hoy) + ' hoy' : ''}</span></div>`).join('')}</div>${mas(E.length, 7)}<p class="nota" style="margin-top:8px">Si una empresa que siempre recibe deja de recibir, puede que su WhatsApp o su casilla se haya desconectado.</p>` : vacio('No entró nada en 30 días.', 'charla'));
  }
  function cCobros(F) {
    const C = F.cobros || [];
    return corr('cobros', 'var(--ok)', 'tarjeta', 'Mercado Pago', 'Últimos 7 días', !F.cobros ? '<p class="nota">No está en esta base.</p>' : C.length ? `<div class="lista">${C.slice(0, 7).map(b => `<div class="fila"><span class="t">${irEmpresa(b.org, b.empresa)}<span>${esc(COBRO_T[b.tipo] || b.tipo)} de ${APPS[appDe(b.app)][0]} · ${/rejected|cancelled|usd_rechazado|^error/.test(b.estado || '') ? `<em class="mal">${esc(MP(b.estado))}</em>` : esc(MP(b.estado))} · ${hace2(b.creado)}</span></span><span class="m d mono">${b.monto != null ? dinero(b.monto, b.moneda) : ''}</span></div>`).join('')}</div>${mas(C.length, 7)}` : vacio('Mercado Pago no avisó nada esta semana.', 'tarjeta'));
  }
  function cKliva(F) {
    const K = F.kliva || [];
    return corr('kliva', 'var(--kliva)', 'llave', 'Kliva', 'Cuándo pidió cada uno su licencia', !F.kliva ? '<p class="nota">No está en esta base.</p>' : K.length ? `<div class="lista">${K.slice(0, 6).map(l => `<div class="fila"><span class="t">${irEmpresa(l.org, l.cliente)}<span>${cap(l.plan)} · ${pl(l.equipos, 'equipo', 'equipos')} · ${!l.visto ? 'todavía sin dato' : viejo(l.visto, 7 * 1440 * MIN) ? `<em class="aviso">la pidió ${hace2(l.visto)}</em>` : 'la pidió ' + hace2(l.visto)}</span></span><span class="m d">${chipEst(estKliva([l]))}</span></div>`).join('')}</div>${mas(K.length, 6)}` : vacio('Sin licencias vigentes.', 'llave'));
  }

  // Empresas: una lista con todas, filtros por app y por estado, y la ficha de cada una
  const COLS_E = 'minmax(0,2.2fr) minmax(0,1.5fr) minmax(0,1.4fr) 76px 116px';
  function vEmpresas() {
    const f = S.fil, q = sinTildes(f.q.trim());
    const L = S.E.filter(e => (!q || e.busca.includes(q)) && (f.app === 'todas' || e.apps.includes(f.app)) &&
      (f.est === 'todas' || (f.est === 'pagan' ? e.paga : f.est === 'atrasadas' ? ['atrasada', 'vencida', 'suspendida'].includes(e.peor.k) : f.est === 'prueba' ? e.peor.k === 'prueba' : !e.paga && !['atrasada', 'vencida', 'suspendida', 'prueba'].includes(e.peor.k))));
    return cab('Empresas', 'Cada empresa una sola vez, con lo que tiene en cada app. Tocá una para ver su ficha y sus acciones.', recargar()) +
      `<div class="filtros"><label class="lupa">${ico('lupa')}<input class="inp" id="q-emp" placeholder="Buscar por nombre o correo" value="${esc(f.q)}" autocomplete="off" aria-label="Buscar empresas"></label>
        ${seg('app', [['todas', 'Todas'], ['olumi', 'Olumi'], ['ondi', 'Ondi'], ['kliva', 'Kliva']])}${seg('est', [['todas', 'Todas'], ['pagan', 'Pagan'], ['atrasadas', 'Atrasadas'], ['prueba', 'En prueba'], ['gratis', 'Gratis']])}</div>
      ${sinOndi()}<section class="caja"><div class="encab" style="--cols:${COLS_E}"><span>Empresa</span><span>Apps</span><span>Estado</span><span class="d">Usuarios</span><span class="d">Último ingreso</span></div>
      ${!listo() ? cargando(6) : L.length ? `<div class="lista">${L.map(e => `<button class="fila" style="--cols:${COLS_E}" data-ficha="${esc(e.id)}"><span class="t"><b>${esc(e.nombre)}</b><span>${esc(e.duenio || (e.real ? 'Sin dueño cargado' : 'Licencia de Kliva sin empresa en la base'))}</span></span>
          <span class="m chips">${e.apps.map(k => chipApp(k, APPS[k][0], ['suspendida', 'vencida'].includes(e.est[k]?.k))).join('') || '<span class="nota">Ninguna</span>'}</span><span class="m">${chipEst(e.peor)}</span>
          <span class="m d mono">${e.usuarios ?? '—'}</span><span class="m d">${esc(e.ultimo ? hace(e.ultimo) : '—')}</span></button>`).join('')}</div>`
        : vacio(q || f.app !== 'todas' || f.est !== 'todas' ? 'Ninguna empresa con esos filtros.' : 'Todavía no hay empresas.', 'empresas')}</section>
      <p class="nota" style="margin-top:12px">${pl(L.length, 'empresa', 'empresas')}${L.length !== S.E.length ? ` de ${N(S.E.length)}` : ''}.</p>
      ${S.falta.empresas ? `<div style="margin-top:12px">${falta('La lista se arma con lo que manda cada app. Para saber con certeza quién usa Olumi, y ver usuarios y último ingreso de todas,')}</div>` : ''}`;
  }

  // Facturación: al día, vencidas, próximos cobros, lo cobrado, los días de gracia y los datos para facturar (en dólares)
  function graciaHtml() {
    const poca = S.gracia < GRACIA_PEDIDA, edita = S.d.ajustes && !S.falta.ajustes;
    const de = S.graciaDe === 'fija' ? 'La base no tiene <code>cobro-2.0.sql</code>: rige lo de antes (30 días en <code>org_plan</code>).' : 'Después de la fecha pagada, antes de pasar a «solo mirar». Nada se borra: al pagar vuelve todo.';
    return `<section class="caja"><h2>Días de gracia <small>Lo pedido: más de 20 días, como Netflix y otras plataformas</small></h2>
      <div class="gracia"><span class="cifra ${poca ? 'aviso' : 'bien'}" style="box-shadow:none;padding:0;background:none"><b>${S.gracia} días</b></span>
        ${edita ? `<form data-f="gracia"><label class="campo" style="display:flex;align-items:center;gap:8px;margin:0">Cambiar a<input class="inp" name="dias" type="number" min="1" max="120" step="1" value="${Math.max(S.gracia, GRACIA_PEDIDA)}" aria-label="Días de gracia"></label><button class="btn" type="submit">Guardar</button></form>` : ''}</div>
      <p class="nota">${de}${poca ? ` <b>Hoy son menos de los pedidos.</b>` : ''}</p>
      ${!edita ? `<div style="margin-top:10px">${S.falta.ajustes ? falta(`Para cambiarlos desde acá (y dejarlos en ${GRACIA_PEDIDA} días),`) : S.d.ajustes === null ? `<p class="nota">Para cambiarlos hace falta aplicar antes <code>cobro-2.0.sql</code>.</p>` : ''}</div>` : ''}</section>`;
  }
  function vCobros() {
    const E = S.E, ol = E.filter(e => e.olumi), c = k => ol.filter(e => e.est.olumi.k === k).length, mrr = E.reduce((a, e) => a + e.mrr, 0), V = [];
    for (const e of E) for (const k of ['olumi', 'kliva']) { const x = e.est[k]; if (x && x.hasta && x.k !== 'prueba') V.push({ e, k, x, plan: k === 'olumi' ? PLAN_OLUMI[e.olumi.plan] || e.olumi.plan : cap(e.kliva[0]?.plan) }); }
    V.sort((a, b) => Date.parse(a.x.hasta) - Date.parse(b.x.hasta));
    const COLS = 'minmax(0,2fr) 90px minmax(0,1fr) 120px minmax(0,1.4fr)', cob = S.d.cobros || S.sueltos;
    if (S.falta.cobros && !S.sueltos && !S.pidiendoSueltos) cobrosSueltos();
    return cab('Facturación', 'Factura Unity Tech, en dólares, por transferencia o con tarjeta (Mercado Pago).', recargar()) +
      `<div class="cifras">${cifra('Ingreso mensual de Olumi', mrr ? '≈ ' + dinero(mrr) : '—', 'Planes al día más usuarios extra')}${cifra('Al día', listo() ? N(c('al_dia') + c('vence')) : '—', `${pl(c('fundador'), 'fundador', 'fundadores')} sin cobro`, 'bien')}
        ${cifra('Vencen en 7 días', N(c('vence')), 'Mirá que entre el pago', c('vence') ? 'aviso' : '')}${cifra('Atrasadas', N(c('atrasada') + c('suspendida')), c('suspendida') ? pl(c('suspendida'), 'ya suspendida', 'ya suspendidas') : `Se suspenden a los ${S.gracia} días`, c('atrasada') + c('suspendida') ? 'mal' : '')}
        ${cifra('En prueba', N(c('prueba')), 'Olumi, sin pagar todavía')}</div>
      <section class="caja"><h2>Vencimientos <small>Olumi y Kliva, el más cercano primero</small></h2>
        ${V.length ? `<div class="encab" style="--cols:${COLS}"><span>Empresa</span><span>App</span><span>Plan</span><span>Pago hasta</span><span>Estado</span></div><div class="lista">${V.map(({ e, k, x, plan }) => `<button class="fila" style="--cols:${COLS}" data-ficha="${esc(e.id)}"><span class="t"><b>${esc(e.nombre)}</b><span>${esc(e.duenio)}</span></span><span class="m">${chipApp(k)}</span><span class="m">${esc(plan)}</span><span class="m mono">${fecha(x.hasta)}</span><span class="m">${chipEst(x)}</span></button>`).join('')}</div>`
          : listo() ? vacio('Ninguna empresa con fecha de pago todavía.', 'tarjeta') : cargando(4)}</section>
      ${graciaHtml()}
      <section class="caja"><h2>Cobros recibidos <small>${S.d.cobros ? 'Últimos 180 días, todas las apps' : 'Olumi, leídos empresa por empresa'}</small></h2>
        ${S.falta.cobros ? `<div style="margin-bottom:10px">${falta('Para ver los cobros de todas las empresas juntos (también Ondi y Kliva),')}</div>` : ''}
        ${!cob ? cargando(3) : cob.length ? `<div class="lista">${cob.slice(0, 60).map(b => `<div class="fila" style="--cols:minmax(0,2fr) 90px 110px 120px"><span class="t"><b>${esc(b.empresa || '—')}</b><span>${esc(({ preapproval: 'Suscripción', payment: 'Cobro', cancel: 'Cancelación', moneda: 'Moneda' })[b.tipo] || b.tipo || '')}${b.estado ? ' · ' + esc(MP(b.estado)) : ''}</span></span><span class="m">${chipApp(appDe(b.app))}</span><span class="m mono">${fecha(b.creado)}</span><span class="m d mono">${b.monto != null ? dinero(b.monto, b.moneda) : ''}</span></div>`).join('')}</div>` : vacio('Todavía no hay cobros registrados.', 'tarjeta')}</section>
      <section class="caja"><h2>Datos para facturar <small>Los carga cada empresa antes de su primer pago</small></h2>
        ${!S.d.facturacion ? (S.err.facturacion ? `<p class="nota">No se pudieron leer: ${esc(humano(S.err.facturacion))}</p>` : cargando(2)) : S.d.facturacion.length ? `<div class="lista">${S.d.facturacion.map(f => { const x = f.facturacion || {}; return `<button class="fila" style="--cols:minmax(0,1.6fr) minmax(0,1.4fr) 130px minmax(0,1.6fr)" data-ficha="${esc(f.org_id)}"><span class="t"><b>${esc(x.razon || f.empresa)}</b><span>${esc(f.empresa)}</span></span><span class="m">${esc([x.direccion, x.depto].filter(Boolean).join(', '))}</span><span class="m mono">${esc(x.rut || '')}</span><span class="m">${esc([x.email, x.contacto, x.tel].filter(Boolean).join(' · '))}</span></button>`; }).join('')}</div>` : vacio('Ninguna empresa los cargó todavía.', 'nota')}</section>`;
  }
  // sin admin_cobros: los cobros de cada empresa que paga o pagó, con admin_billing (la de siempre), de a una
  async function cobrosSueltos() {
    S.pidiendoSueltos = true;
    const ids = (S.d.olumi || []).filter(o => o.plan !== 'gratis' || o.paid_until).slice(0, 30);
    const R = await Promise.all(ids.map(async o => { const { data } = await sb.rpc('admin_billing', { o: o.id }); return (data || []).map(b => ({ empresa: o.name, app: 'olumi', tipo: b.kind, estado: b.status, monto: b.amount, moneda: b.currency, creado: b.created_at })); }));
    S.sueltos = R.flat().sort((a, b) => Date.parse(b.creado) - Date.parse(a.creado)); S.pidiendoSueltos = false; if (S.vista === 'cobros') pintar();
  }

  // Reclamos: una sola bandeja con lo que llega de las apps
  function vReclamos() {
    const f = S.fil, L = S.B.filter(b => (f.band === 'todos' || b.abierto) && (f.bapp === 'todas' || b.app === f.bapp));
    const ancho = matchMedia('(min-width:1061px)').matches, sel = L.find(b => b.id === S.sel) || (ancho ? L[0] : null);
    return cab('Reclamos y mensajes', 'Todo lo que llega de las apps en un solo lugar: «Escribirle a Unity Tech» de Olumi, los pedidos de Ondi a Unity Tech y quienes piden acceso.', recargar()) +
      `<div class="filtros">${seg('band', [['abiertos', 'Sin responder'], ['todos', 'Todos']])}${seg('bapp', [['todas', 'Todas las apps'], ['olumi', 'Olumi'], ['ondi', 'Ondi']])}</div>${sinOndi()}
      <div class="bandeja${sel && (S.sel || ancho) ? ' con-sel' : ''}"><section class="caja lista-caja">${!listo() ? cargando(5) : L.length ? `<div class="lista">${L.map(b => `<button class="fila${b.abierto ? '' : ' leido'}" data-sel="${b.id}" aria-current="${sel?.id === b.id}"><span class="t"><b>${esc(b.empresa || b.quien || b.email || '—')}</b><span>${esc(TIPO[b.tipo])} · ${esc(b.texto || b.sub)}</span></span><span class="m d"><span class="chips" style="justify-content:flex-end">${chipApp(b.app)}</span><small class="mono" style="color:var(--dim)">${esc(hace(b.creado))}</small></span></button>`).join('')}</div>`
        : vacio(f.band === 'abiertos' ? 'Nada sin responder. Todo contestado.' : 'Todavía no llegó nada.', 'reclamos')}</section>
        <section class="caja det-caja">${sel ? detalle(sel) : vacio('Elegí uno de la lista.', 'sobre')}</section></div>`;
  }
  function detalle(b) {
    const r = b.raw, quien = [b.quien, b.email].filter(Boolean).join(' · ');
    let h = `<button class="btn chico fantasma solo-movil" data-a="volver" style="margin:-4px 0 8px -6px">${ico('atras')}Volver</button>
      <h2>${esc(TIPO[b.tipo])} ${b.abierto ? '<span class="chip est acc">Sin responder</span>' : '<span class="chip est ok">Respondido</span>'}</h2>
      <div class="meta">${chipApp(b.app)}<span><b>${esc(b.empresa || '—')}</b></span><span>${esc(quien)}</span><span class="mono">${esc(fechaHora(b.creado))}</span></div>
      ${b.texto ? `<p class="msj">${esc(b.texto)}</p>` : ''}${b.sub ? `<p class="nota" style="margin:-6px 0 14px">${esc(b.sub)}</p>` : ''}`;
    if (b.tipo === 'mensaje') h += `<div class="acciones">${b.email ? `<a class="btn pri" href="mailto:${esc(b.email)}?subject=${encodeURIComponent('Unity Tech · tu consulta')}&body=${encodeURIComponent('Hola' + (b.quien ? ' ' + b.quien : '') + ':\n\n\n\n> ' + String(b.texto || '').split('\n').join('\n> '))}">${ico('sobre')}Responder por correo</a>` : ''}
      ${b.abierto ? `<button class="btn" data-a="leido" data-id="${r.id}">${ico('ok')}Marcar como respondido</button>` : ''}</div><p class="nota" style="margin-top:10px">La respuesta sale por correo desde tu casilla. Después marcalo como respondido.</p>`;
    if (b.tipo === 'pedido') h += `<form class="form" data-f="pedido" data-id="${r.id}"><label class="campo ancho">Respuesta (la ve la empresa en Ondi)<textarea name="r" maxlength="2000" placeholder="Lo que le contestás">${esc(r.respuesta || '')}</textarea></label>
      <label class="campo">Estado<select name="e">${Object.entries(PEST).map(([k, v]) => `<option value="${k}"${r.estado === k ? ' selected' : ''}>${v}</option>`).join('')}</select></label><div class="acciones" style="align-self:end;margin:0"><button class="btn pri" type="submit">Guardar respuesta</button></div></form>`;
    if (b.tipo === 'acceso') { const cl = S.d.ondi?.clientes || [];
      h += b.abierto ? `<form class="form" data-f="acceso" data-id="${r.id}"><label class="campo ancho">Cliente al que entra<select name="c" required><option value="">Elegí el cliente</option>${cl.map(c => `<option value="${esc(c.org_id)}|${esc(c.id)}">${esc(c.empresa)} · ${esc(c.name)}</option>`).join('')}</select></label>
        <label class="campo">Permiso<select name="r">${Object.entries(PROL).map(([k, v]) => `<option value="${k}">${v}</option>`).join('')}</select></label><div class="acciones" style="align-self:end;margin:0"><button class="btn pri" type="submit">Dar acceso</button><button class="btn peligro" type="button" data-a="rechazar" data-id="${r.id}">Rechazar</button></div></form>`
        : `<p class="nota">${r.estado === 'resuelta' ? 'Ya tiene acceso.' : 'Se rechazó.'}</p>`; }
    return h;
  }

  // Plataformas: servidor, base, Girvo, cada app, licencias de Kliva y errores
  function vPlataformas() {
    const g = S.d.girvo, vivoG = g?.motor && Date.now() - Date.parse(g.motor.visto) < 120e3, O = S.d.ondi, ol = S.E.filter(e => e.olumi), err = S.d.errores || [];
    const tarj = (k, icono, cuerpo, enlace) => `<section class="caja plat"><header><span class="marca-app" style="--c:${APPS[k][1]}">${ico(icono)}</span><b>${APPS[k][0]}</b>${enlace ? `<a class="btn chico" href="${enlace}" target="_blank" rel="noopener" style="margin-left:auto">Abrir${ico('afuera')}</a>` : ''}</header>${cuerpo}</section>`;
    const dl = F => `<dl>${F.map(([a, b]) => `<dt>${a}</dt><dd class="mono">${b}</dd>`).join('')}</dl>`;
    const KL = 'minmax(0,2fr) 100px 90px minmax(0,1.2fr) 110px';
    const Fl = S.d.flujo, tar = Fl?.tareas || [], ll = Fl?.llamadas;
    return cab('Plataformas', 'Cómo anda cada pieza de Unity Tech y el acceso a cada una.', recargar()) + saludHtml() +
      `<div class="tarjetas">
        <section class="caja plat">${servidorHtml(false)}</section>
        ${tarj('girvo', 'flujo', S.err.girvo ? `<p class="nota">${S.falta.girvo ? 'Girvo no está instalado en esta base.' : 'No se pudo leer Girvo: ' + esc(humano(S.err.girvo))}</p>` : !g ? cargando(3)
          : dl([['Motor', vivoG ? '<span class="chip est ok">En marcha</span>' : '<span class="chip est mal">Sin señal</span>'], ['Flujos prendidos', N((g.flujos || []).filter(f => f.prendido && !f.archivado).length)], ['Esperan aprobación', N(g.aprobaciones?.length)], ['Conexiones con problemas', N(g.conexiones_rotas)], ['Gasto de IA del mes', dinero((g.gasto || []).reduce((a, x) => a + Number(x.usd || 0), 0))]]), '/girvo/app/')}
        ${tarj('olumi', 'empresas', dl([['Empresas', N(ol.length)], ['Pagan', N(ol.filter(e => ['al_dia', 'vence'].includes(e.est.olumi.k)).length)], ['En prueba', N(ol.filter(e => e.est.olumi.k === 'prueba').length)], ['Errores en 7 días', N(err.filter(x => appDe(x.app) === 'olumi').length)]]), '/olumi/app/')}
        ${tarj('ondi', 'servidor', !O ? (sinOndi() || cargando(3)) : dl([['Instaladoras', N(O.empresas.length)], ['Clientes', N(O.clientes.length)], ['Usuarios', N(O.usuarios.length)], ['Piden acceso', N(O.solicitudes.filter(s => s.estado === 'nueva').length)]]), '/ondi/app/')}
        ${tarj('kliva', 'llave', S.err.kliva ? `<p class="nota">No se pudieron leer las licencias: ${esc(humano(S.err.kliva))}</p>` : !S.d.kliva ? cargando(3) : dl([['Licencias vigentes', N(S.d.kliva.length)], ['Equipos con licencia', N(S.d.kliva.reduce((a, l) => a + (l.equipos || 0), 0))], ['Vencen en 15 días', N(S.d.kliva.filter(l => l.hasta && enDias(l.hasta) <= 15 && enDias(l.hasta) >= 0).length)], ['Vencidas', N(S.d.kliva.filter(l => l.hasta && enDias(l.hasta) < 0).length)]]), '/kliva/cuenta/')}
      </div>
      <section class="caja" style="margin-top:14px" id="tareas"><h2>Tareas y funciones del servidor <small>Últimas 24 h · lo que la base ve de sus tareas programadas y de sus llamadas a las funciones</small></h2>
        ${S.falta.flujo ? falta('Para ver las tareas que fallaron y las llamadas a funciones con error,', 'master-1912.sql') : !Fl ? cargando(2)
          : `${tar.length ? `<div class="lista">${tar.map(t => `<div class="fila" style="--cols:minmax(0,1fr) 130px"><span class="t"><b>${esc(t.nombre)}</b><span>${esc(errHumano(t.detalle || t.estado))}</span></span><span class="m d mono">${esc(fechaHora(t.cuando))}</span></div>`).join('')}</div>` : vacio('Ninguna tarea falló.')}
            ${ll ? `<p class="nota" style="margin-top:10px">Llamadas de la base a sus funciones: <b>${N(ll.total)}</b>${ll.fallas ? `, <b>${N(ll.fallas)} con error</b> (la última, ${esc(hace2(ll.ultima_falla))})` : ', todas bien'}. Los errores adentro de cada función no llegan acá: se ven en su registro del servidor.</p>` : ''}`}</section>
      <section class="caja" style="margin-top:14px" id="licencias"><h2>Licencias de Kliva <small>Se emiten y se renuevan solas con cada cobro</small></h2>
        ${!S.d.kliva ? (S.err.kliva ? '' : cargando(3)) : S.d.kliva.length ? `<div class="encab" style="--cols:${KL}"><span>Cliente</span><span>Plan</span><span class="d">Equipos</span><span>Vence</span><span>Origen</span></div><div class="lista">${S.d.kliva.map(l => `<${l.org_id ? `button data-ficha="${esc(l.org_id)}"` : 'div'} class="fila" style="--cols:${KL}"><span class="t"><b>${esc(l.cliente)}</b><span>${esc([l.email, l.pais].filter(Boolean).join(' · '))}</span></span><span class="m">${esc(cap(l.plan))}</span><span class="m d mono">${N(l.equipos)}</span><span class="m">${chipEst(estKliva([l]))}</span><span class="m">${l.origen === 'pago' ? 'Con el pago' : 'A mano'}</span></${l.org_id ? 'button' : 'div'}>`).join('')}</div>` : vacio('Todavía no hay licencias de Kliva.', 'llave')}</section>
      <section class="caja" style="margin-top:14px" id="errores"><h2>Errores en las apps <small>Últimos 7 días · sin datos de los clientes: qué falló y dónde</small></h2>
        ${S.err.errores ? `<p class="nota">No se pudieron leer: ${esc(humano(S.err.errores))}</p>` : !S.d.errores ? cargando(3) : err.length ? `<div class="lista">${err.map(e => `<div class="fila" style="--cols:minmax(0,3fr) minmax(0,1.2fr) 120px 60px"><span class="t" title="${esc(e.mensaje)}"><b>${esc(errHumano(e.mensaje))}</b><span>${esc([e.empresa, 'pantalla ' + (e.vista || '—'), e.app, e.version, e.navegador].filter(Boolean).join(' · '))}</span></span><span class="m">${esc(errHumano(e.donde || ''))}</span><span class="m mono">${esc(fechaHora(e.ultimo))}</span><span class="m d mono">${N(e.veces)}×</span></div>`).join('')}</div>` : vacio('Ningún error en los últimos 7 días.')}</section>`;
  }

  // Registro: quién hizo qué desde el panel, y la actividad de Ondi
  const detalleTxt = d => (d && typeof d === 'object' ? Object.entries(d).filter(([k]) => k !== 'recortado').map(([k, v]) => `${k}: ${typeof v === 'object' ? Object.values(v).join(' → ') : v}`).join(', ').slice(0, 160) : '');
  function vRegistro() {
    const R = S.d.registro, A = S.d.ondi?.actividad || [], COLS = '130px minmax(0,2fr) minmax(0,1.4fr) 90px';
    return cab('Registro', 'Cada entrada, cada mirada a una empresa y cada cambio queda anotado con la cuenta, el equipo y la IP. No se puede cambiar ni borrar: la base solo deja agregar.', recargar()) +
      `<section class="caja"><h2>Desde el panel <small>Últimos 90 días</small></h2>${S.falta.registro ? falta('Para que cada acción del panel quede anotada,') : !R ? (S.err.registro ? `<p class="nota">No se pudo leer: ${esc(humano(S.err.registro))}</p>` : cargando(4))
        : R.length ? `<div class="encab" style="--cols:${COLS}"><span>Cuándo</span><span>Qué</span><span>Quién</span><span>App</span></div><div class="lista">${R.map(r => `<${r.org_id ? `button data-ficha="${esc(r.org_id)}"` : 'div'} class="fila" style="--cols:${COLS}"><span class="m mono">${esc(fechaHora(r.creado))}</span><span class="t"><b>${r.con_codigo ? ico('candado', ' style="width:14px;height:14px;vertical-align:-2px;margin-right:5px;color:var(--dim)" aria-label="con el código"') : ''}${esc(r.accion)}</b><span>${esc([r.empresa, r.equipo && window.UTseg && UTseg.equipo(r.equipo).nombre, r.ip, detalleTxt(r.detalle)].filter(Boolean).join(' · '))}</span></span><span class="m">${esc(r.email || '')}</span><span class="m">${r.app && APPS[r.app] ? chipApp(r.app) : ''}</span></${r.org_id ? 'button' : 'div'}>`).join('')}</div>` : vacio('Todavía no se hizo nada desde el panel.', 'registro')}</section>
      <section class="caja"><h2>Actividad en Ondi <small>Lo que pasa adentro de cada empresa</small></h2>${sinOndi() || (A.length ? `<div class="lista">${A.slice(0, 100).map(a => `<div class="fila" style="--cols:${COLS}"><span class="m mono">${esc(fechaHora(a.created_at))}</span><span class="t"><b>${esc(a.que)}</b><span>${esc([a.empresa, a.detalle].filter(Boolean).join(' · '))}</span></span><span class="m">${esc(a.email || '')}</span><span class="m">${chipApp('ondi')}</span></div>`).join('')}</div>` : S.d.ondi ? vacio('Sin actividad todavía.', 'registro') : cargando(3))}</section>`;
  }

  // ── ficha de una empresa ──
  const F = { id: null };
  function abrirFicha(id) {
    const nueva = F.id !== id;
    if (nueva) Object.assign(F, { id, extras: undefined, sop: undefined, bill: undefined, reg: undefined, linea: undefined, dias: 7, cargada: false });
    document.body.classList.add('con-ficha'); pintarFicha(nueva); cargarFicha();
  }
  // lo de cada parte se pide una vez por ficha, apenas se sabe qué apps tiene la empresa (si se abrió por la dirección, cuando llegan los datos)
  function cargarFicha() {
    const id = F.id, e = S.E.find(x => x.id === id); if (!e || F.cargada) return; F.cargada = true;
    if (e.olumi) { cargarParte('extras', () => sb.rpc('admin_get_extras', { o: id })); cargarParte('sop', () => sb.rpc('soporte_estado', { o: id })); cargarParte('bill', () => sb.rpc('admin_billing', { o: id })); }
    if (e.real && !S.falta.registro) cargarParte('reg', () => sb.rpc('admin_registro_ver', { dias: 365, o: id }));
    if (e.real) cargarLinea();
  }
  // «Qué le pasó»: la línea de todas las apps (master_empresa; mirarla queda anotado en la base). Sin master-1912.sql, se anota desde acá.
  function cargarLinea() { const id = F.id; F.linea = undefined; const el = $('#f-linea'); if (el) el.innerHTML = parte.linea();
    cargarParte('linea', () => sb.rpc('master_empresa', { o: id, dias: F.dias })).then(() => {
      if (F.id === id && F.linea?.error && noExiste(F.linea.error) && F.mirada !== id) { F.mirada = id; anotar('Miró la ficha de la empresa', 'panel', id); } }); }
  async function cargarParte(k, fn) { const id = F.id; let v; try { const { data, error } = await fn(); v = error ? { error } : { data }; } catch (e) { v = { error: e }; } if (F.id !== id) return; F[k] = v; const el = $('#f-' + k); if (el) el.innerHTML = parte[k](); }
  const DIA_TXT = d => { const h = new Date(); h.setHours(0, 0, 0, 0); const t = new Date(d); t.setHours(0, 0, 0, 0); const n = Math.round((h - t) / DIA);
    return n === 0 ? 'Hoy' : n === 1 ? 'Ayer' : t.toLocaleDateString('es-UY', { weekday: 'long', day: 'numeric', month: 'long' }); };
  function cerrarFicha() { if (!document.body.classList.contains('con-ficha')) return; document.body.classList.remove('con-ficha'); F.id = null; if (/\/e\//.test(location.hash)) history.replaceState(null, '', '#' + S.vista); const v = F.volver; F.volver = null; (v && document.contains(v) ? v : $('#main'))?.focus?.(); }
  const parte = {
    linea() { const x = F.linea; if (!x) return cargando(4);
      if (x.error) return noExiste(x.error) ? falta('Para ver todo lo que le pasó a esta empresa en Olumi, Ondi, Kliva, Girvo y la Sincronía, en una sola línea,', 'master-1912.sql') : `<p class="nota">No se pudo leer: ${esc(humano(x.error))}</p>`;
      const d = x.data || {}, L = d.linea || [], fl = d.flujos || [], it = d.integradores || [], e = empF(); let dia = '';
      const estado = `<div class="estado-e">${e?.ondi || d.sincro?.activa ? `<div class="sw-f"><span><b>Sincronía</b><small>${d.sincro?.activa ? 'Prendida' : 'Apagada'}</small></span>${sw('sincro', d.sincro?.activa, `data-o="${esc(F.id)}"`, 'Sincronía de ' + (e?.nombre || ''))}</div>` : ''}
        ${fl.map(f => `<div class="sw-f"><span><b>${esc(f.nombre)}</b><small>Flujo de Girvo · ${f.prendido ? 'prendido' : 'en pausa'}</small></span>${sw('girvo', f.prendido, `data-id="${esc(f.id)}"`, (f.prendido ? 'Pausar ' : 'Prender ') + f.nombre)}</div>`).join('')}
        ${it.map(i => `<div class="sw-f"><span><b>Integrador · ${esc(i.sitio)}</b><small>${viejo(i.visto, 15 * MIN) ? `<em class="mal">${i.visto ? 'último reporte ' + hace2(i.visto) : 'nunca reportó'}</em>` : 'reportó ' + hace2(i.visto)}</small></span></div>`).join('')}</div>`;
      const fila = v => { const t = DIA_TXT(v.c), cab = t !== dia ? `<h4 class="dia">${esc((dia = t))}</h4>` : '', det = v.app === 'cuenta' && window.UTseg ? UTseg.equipo(v.det).nombre : v.det;
        return cab + `<div class="ev ${v.tono || ''}"><span class="hora mono">${hora(v.c)}</span>${chipApp(APPS[v.app] ? v.app : 'olumi')}<span class="t"><b>${esc(v.que)}</b>${det ? `<span>${esc(det)}</span>` : ''}</span>${v.reintentar ? `<button class="btn chico" data-a="reintentar" data-tipo="${esc(v.reintentar.tipo)}" data-id="${Number(v.reintentar.id)}">Reintentar</button>` : ''}</div>`; };
      return estado + `<div class="filtros" style="margin:12px 0 4px"><div class="seg" role="group" aria-label="Cuántos días">${[[1, '24 h'], [7, '7 días'], [30, '30 días']].map(([n, t]) => `<button data-a="linea-dias" data-v="${n}" aria-pressed="${F.dias === n}">${t}</button>`).join('')}</div><span class="nota" style="margin-left:auto">${pl(L.length, 'cosa', 'cosas')}</span></div>
        ${L.length ? `<div class="linea">${L.map(fila).join('')}</div>` : '<p class="nota">No pasó nada en estos días.</p>'}<p class="nota" style="margin-top:10px">${ico('candado', ' style="width:14px;height:14px;vertical-align:-2px"')} Mirar esto queda anotado en el registro.</p>`; },
    extras() { const x = F.extras; if (!x) return cargando(1); if (x.error) return `<p class="nota">${noExiste(x.error) ? 'Los extras todavía no están en esta base.' : 'No se pudieron leer: ' + esc(humano(x.error))}</p>`;
      const set = new Set(x.data?.extras || []); return `<div class="chips" style="gap:8px 16px">${EXTRAS.map(([k, n]) => `<label class="check" style="font-size:13px"><input type="checkbox" data-extra="${k}"${set.has(k) ? ' checked' : ''}>${esc(n)}</label>`).join('')}</div>
        <label class="campo" style="margin-top:12px">Nota de lo cotizado (solo Unity Tech)<textarea id="f-extras-nota" rows="2" placeholder="Ej.: reloj biométrico en 2 sedes, US$ 60 por mes desde enero">${esc(x.data?.nota || '')}</textarea></label>
        <div class="acciones"><button class="btn" data-a="extras">Guardar extras</button></div>`; },
    sop() { const x = F.sop; if (!x) return cargando(1); if (x.error) return `<p class="nota">No se pudo leer el soporte: ${esc(humano(x.error))}</p>`; const s = x.data || {};
      return s.activo ? `<p class="nota" style="margin-bottom:10px"><span class="chip est ok">Habilitado hasta ${esc(fechaHora(s.hasta))}</span></p><button class="btn pri" data-a="sop-olumi">${ico('mano')}Entrar como soporte</button><p class="nota" style="margin-top:8px">Se abre Olumi en otra pestaña como administrador de esta empresa, con una marca visible. Todo lo que toques queda registrado y el cliente lo ve.</p>`
        : '<p class="nota">Sin acceso. El dueño o un administrador de la empresa lo habilita en <b>Catálogo y ajustes → Equipo → Soporte de Unity Tech</b>.</p>'; },
    bill() { const x = F.bill; if (!x) return cargando(2); if (x.error) return `<p class="nota">No se pudieron leer: ${esc(humano(x.error))}</p>`;
      return (x.data || []).length ? `<div class="lista">${x.data.map(b => `<div class="fila" style="--cols:1fr 110px 110px"><span class="t"><b>${esc(({ preapproval: 'Suscripción', payment: 'Cobro', cancel: 'Cancelación' })[b.kind] || b.kind)}</b><span>${esc(MP(b.status))}</span></span><span class="m mono">${fecha(b.created_at)}</span><span class="m d mono">${b.amount != null ? dinero(b.amount, b.currency) : ''}</span></div>`).join('')}</div>` : '<p class="nota">Sin cobros registrados todavía.</p>'; },
    reg() { const x = F.reg; if (S.falta.registro) return falta('Para ver lo que se hizo con esta empresa,'); if (!x) return cargando(2); if (x.error) return `<p class="nota">No se pudo leer: ${esc(humano(x.error))}</p>`;
      return (x.data || []).length ? `<div class="lista">${x.data.map(r => `<div class="fila"><span class="t"><b>${esc(r.accion)}</b><span>${esc([r.email, detalleTxt(r.detalle)].filter(Boolean).join(' · '))}</span></span><span class="m d mono">${esc(fechaHora(r.creado))}</span></div>`).join('')}</div>` : '<p class="nota">Nada todavía.</p>'; }
  };
  function pintarFicha(foco) {
    const el = $('#ficha'), e = S.E.find(x => x.id === F.id);
    if (!e) { el.innerHTML = `<header><div class="t"><h2 id="ficha-t">Empresa</h2><p>${listo() ? 'No la encontramos. Puede que se haya borrado.' : 'Cargando…'}</p></div><button class="btn solo fantasma" data-a="cerrar" aria-label="Cerrar">${ico('cerrar')}</button></header>`; return; }
    const o = e.olumi, x = e.ondi, fac = (S.d.facturacion || []).find(f => f.org_id === e.id)?.facturacion;
    let h = `<header><div class="t"><h2 id="ficha-t">${esc(e.nombre)}</h2><p>${esc([e.duenio, e.creado && 'Desde ' + fecha(e.creado), e.usuarios != null && pl(e.usuarios, 'usuario', 'usuarios'), e.ultimo && 'Último ingreso: ' + hace(e.ultimo).toLowerCase()].filter(Boolean).join(' · '))}</p>
      <div class="chips">${e.apps.map(k => chipApp(k)).join('')}${chipEst(e.peor)}</div></div><button class="btn solo fantasma" data-a="cerrar" aria-label="Cerrar la ficha">${ico('cerrar')}</button></header><div class="cuerpo">`;
    if (e.real) h += `<section class="parte"><h3>${ico('pulso')}Qué le pasó</h3><div id="f-linea">${parte.linea()}</div></section>`;
    if (o) { const est = e.est.olumi;
      h += `<section class="parte"><h3><i class="punto" style="--c:var(--olumi)"></i>Olumi ${chipEst(est)}</h3>
        <div class="pares"><div><span>Plan</span><b>${esc(PLAN_OLUMI[o.plan] || o.plan)}</b></div><div><span>Rige</span><b>${esc(PLAN_OLUMI[o.efectivo] || o.efectivo || '—')}</b></div><div><span>Usuarios</span><b>${N(o.users)} de ${N(o.max_users)}</b></div><div><span>Archivos</span><b>${o.storage_bytes != null ? peso(o.storage_bytes) : '—'}</b></div></div>
        ${est?.suspende ? `<p class="nota" style="margin:-2px 0 12px">Si no paga, pasa a «solo mirar» el <b>${fecha(est.suspende)}</b>.</p>` : ''}
        <form class="form" data-f="olumi"><label class="campo">Plan<select name="plan">${Object.entries(PLAN_OLUMI).map(([k, v]) => `<option value="${k}"${o.plan === k ? ' selected' : ''}>${v}</option>`).join('')}</select></label>
          <label class="campo">Usuarios extra<input name="extra" type="number" min="0" step="1" value="${Number(o.extra_users) || 0}"></label>
          <label class="campo">Pago hasta<input name="pago" type="date" value="${diaISO(o.paid_until)}"></label><label class="campo">Prueba hasta<input name="prueba" type="date" value="${diaISO(o.trial_ends)}"></label>
          <label class="check ancho"><input name="fundador" type="checkbox"${o.founder ? ' checked' : ''}>Cliente fundador: el plan no vence nunca</label>
          <label class="campo ancho">Notas internas (el cliente no las ve)<textarea name="notas" rows="2">${esc(o.notes || '')}</textarea></label>
          <div class="acciones ancho" style="margin:0"><button class="btn pri" type="submit">Guardar cambios</button><button class="btn" type="button" data-a="pago" data-m="1"${o.plan === 'gratis' ? ' disabled title="Elegí un plan primero"' : ''}>${ico('mas')}Pagó 1 mes</button><button class="btn" type="button" data-a="pago" data-m="12"${o.plan === 'gratis' ? ' disabled' : ''}>${ico('mas')}Pagó 1 año</button></div></form>
        <p class="nota" style="margin-top:8px">«Pagó 1 mes» y «Pagó 1 año» son para cuando paga por transferencia: corren la fecha desde hoy o desde la que ya tenía. Con tarjeta, Mercado Pago lo hace solo.</p>
        <h3 style="margin-top:18px">Extras</h3><div id="f-extras">${parte.extras()}</div>
        <h3 style="margin-top:18px">Soporte</h3><div id="f-sop">${parte.sop()}</div>
        <h3 style="margin-top:18px">Cobros</h3><div id="f-bill">${parte.bill()}</div></section>`; }
    if (x) h += `<section class="parte"><h3><i class="punto" style="--c:var(--ondi)"></i>Ondi ${chipEst(e.est.ondi)}</h3>
        <div class="pares"><div><span>Clientes</span><b>${N(x.clientes)}</b></div><div><span>Equipo</span><b>${N(x.equipo)}</b></div><div><span>IT de clientes</span><b>${N(x.usuarios_cliente)}</b></div><div><span>Pedidos abiertos</span><b>${N(x.pedidos)}</b></div></div>
        <form class="form" data-f="ondi-plan"><label class="campo">Plan<select name="plan">${Object.entries(PLAN_ONDI).map(([k, v]) => `<option value="${k}"${x.plan === k ? ' selected' : ''}>${v}</option>`).join('')}</select></label><div class="acciones" style="align-self:end;margin:0"><button class="btn" type="submit">Cambiar plan</button></div></form>
        <form class="form" data-f="ondi-nota" style="margin-top:12px"><label class="campo ancho">Nota interna<textarea name="nota" rows="2" placeholder="Solo la ve Unity Tech">${esc(x.notas || '')}</textarea></label><div class="acciones ancho" style="margin:0"><button class="btn" type="submit">Guardar nota</button></div></form>
        <div class="acciones">${x.soporte ? `<button class="btn pri" data-a="ir-ondi">${ico('afuera')}Ir a Ondi como soporte</button><button class="btn" data-a="sop-ondi-salir">Salir del modo soporte</button>` : `<button class="btn pri" data-a="sop-ondi">${ico('mano')}Entrar a ayudar (2 horas)</button>`}
          <button class="btn peligro" data-a="ondi-activa">${x.activo ? ico('pausa') + 'Suspender' : ico('play') + 'Reactivar'}</button></div>
        <p class="nota" style="margin-top:8px">«Entrar a ayudar» da permisos de administrador en esa empresa por 2 horas, para destrabar lo que haga falta. Queda anotado en su actividad.</p></section>`;
    if (e.kliva.length) h += `<section class="parte"><h3><i class="punto" style="--c:var(--kliva)"></i>Kliva ${chipEst(e.est.kliva)}</h3><div class="lista">${e.kliva.map(l => `<div class="fila" style="--cols:1fr auto auto"><span class="t"><b>Plan ${esc(cap(l.plan))} · ${pl(l.equipos, 'equipo', 'equipos')}</b><span>${l.origen === 'pago' ? 'Se renueva sola con cada cobro' : 'Emitida a mano'}${l.enviada_en ? ' · enlace mandado el ' + fecha(l.enviada_en) : ''}</span></span><span class="m mono">${l.hasta ? 'Hasta ' + fecha(l.hasta) : 'Sin vencimiento'}</span><span class="m">${chipEst(estKliva([l]))}</span></div>`).join('')}</div></section>`;
    if (fac) h += `<section class="parte"><h3>Datos para facturar</h3><div class="pares"><div><span>Razón social</span><b style="font:600 14px/1.3 var(--fb)">${esc(fac.razon || '—')}</b></div><div><span>RUT</span><b>${esc(fac.rut || '—')}</b></div></div><p class="nota">${esc([[fac.direccion, fac.depto].filter(Boolean).join(', '), fac.email, fac.contacto, fac.tel].filter(Boolean).join(' · '))}</p></section>`;
    if (e.real) h += `<section class="parte"><h3>${ico('registro')}Lo que se hizo desde el panel</h3><div id="f-reg">${parte.reg()}</div></section>`;
    const y = $('.cuerpo', el)?.scrollTop || 0; el.innerHTML = h + '</div>'; if (!foco) $('.cuerpo', el).scrollTop = y;
    if (foco) el.focus({ preventScroll: true });
  }

  // ── confirmar, hacer y anotar ──
  // codigo: lo peligroso pide el código del teléfono (si no se puso uno en los últimos 4 minutos; la base acepta hasta 5).
  const codigoReciente = () => Date.now() - (S.codigoEn || 0) < 4 * MIN;
  function confirmar({ titulo, texto = '', cambios = [], boton = 'Confirmar', peligro = false, anotado, codigo = false, forzar = false }) {
    return new Promise(listoP => {
      const w = document.createElement('div'), antes = document.activeElement, pide = codigo && (forzar || !codigoReciente()); w.className = 'dlg-fondo';
      w.innerHTML = `<div class="dlg" role="alertdialog" aria-modal="true" aria-labelledby="dlg-t"><h2 id="dlg-t">${esc(titulo)}</h2>${texto ? `<p>${texto}</p>` : ''}
        ${cambios.length ? `<div class="cambios">${cambios.map(([k, a, b]) => `<div><span>${esc(k)}</span><span>${a !== undefined && a !== '' ? `<s>${esc(a)}</s> → ` : ''}<b>${esc(b)}</b></span></div>`).join('')}</div>` : ''}
        ${pide ? `<label class="campo codigo">${ico('candado')}<span>Es una acción delicada: escribí el código de 6 números del teléfono</span><input id="dlg-cod" inputmode="numeric" autocomplete="one-time-code" maxlength="6" placeholder="000000" aria-label="Código del teléfono"></label><p class="err" role="alert"></p>` : ''}
        ${anotado === false ? '' : `<p class="reg">${ico('registro')}${S.falta.registro && !anotado ? 'El registro de acciones del panel falta activarlo: esto no va a quedar anotado.' : `Queda anotado en el registro con tu cuenta (${esc(S.yo)})${codigo ? ', con el código' : ''}.`}</p>`}
        <div class="acciones"><button class="btn" data-r="0">Cancelar</button><button class="btn ${peligro ? 'peligro lleno' : 'pri'}" data-r="1">${esc(boton)}</button></div></div>`;
      const fin = v => { w.remove(); document.removeEventListener('keydown', tecla, true); antes?.focus?.(); listoP(v); };
      const si = async () => { if (!pide) return fin(true);
        const i = $('#dlg-cod', w), b = $('[data-r="1"]', w), err = $('.err', w); b.disabled = true; err.textContent = '';
        const m = window.UTseg ? await UTseg.mfaVerificar(i.value) : 'Falta /seguridad.js.';
        if (m) { err.textContent = m; b.disabled = false; i.select(); return; }
        S.codigoEn = Date.now(); fin(true); };
      const tecla = ev => { if (ev.key === 'Escape') { ev.stopPropagation(); fin(false); } if (ev.key === 'Enter' && ev.target.id === 'dlg-cod') { ev.preventDefault(); si(); }
        if (ev.key === 'Tab') { const b = $$('button,input', w), i = b.indexOf(document.activeElement); ev.preventDefault(); b[(i + (ev.shiftKey ? b.length - 1 : 1)) % b.length].focus(); } };
      w.addEventListener('click', ev => { if (ev.target === w) return fin(false); const b = ev.target.closest('[data-r]'); if (b) b.dataset.r === '1' ? si() : fin(false); });
      w.addEventListener('input', ev => { if (ev.target.id === 'dlg-cod') { ev.target.value = ev.target.value.replace(/\D/g, '').slice(0, 6); if (ev.target.value.length === 6) si(); } });
      document.addEventListener('keydown', tecla, true); document.body.append(w); (pide ? $('#dlg-cod', w) : $('[data-r="1"]', w)).focus();
    });
  }
  // la base dice que falta el código (pasaron más de 5 minutos, o la hora del equipo anda corrida): se pide y se prueba una vez más
  async function conCodigo(fn) { let r = await fn();
    if (r?.error && /pedir_codigo/.test(r.error.message || '') && await confirmar({ titulo: 'Falta el código del teléfono', texto: 'Por seguridad, lo delicado pide el código de nuevo cada pocos minutos.', boton: 'Seguir', codigo: true, forzar: true, anotado: false })) r = await fn();
    return r; }
  async function anotar(accion, app, o, detalle) {
    if (S.falta.registro) return false;
    const { error } = await sb.rpc('admin_anotar', { accion, app, o: o || null, detalle: detalle || {} });
    if (error) { if (noExiste(error)) S.falta.registro = true; return false; }
    traer('registro').then(() => { if (['registro', 'inicio'].includes(S.vista)) pedirPintar(); }); return true;
  }
  // confirma, hace, anota y vuelve a leer lo que cambió. «anotado»: la función de la base ya se anota sola (admin_set_gracia).
  // codigo: pide el código del teléfono. Si la acción es de las de siempre (no master_*), antes la base lo comprueba y lo anota (master_peligro).
  async function hacer({ accion, app, o, detalle, correr, recargar: rec = [], anotado, codigo, ...dlg }) {
    if (!await confirmar({ ...dlg, anotado, codigo })) return false;
    let ya = anotado;
    if (codigo && !anotado && !S.falta.master) { const r = await conCodigo(() => sb.rpc('master_peligro', { accion, app: app || null, o: o || null, detalle: detalle || {} }));
      if (!r.error) ya = true; else if (noExiste(r.error)) S.falta.master = true; else { aviso('No se pudo: ' + humano(r.error)); return false; } }
    try { const r = await (codigo && anotado ? conCodigo(correr) : correr()); if (r && r.error) throw r.error; } catch (e) { aviso('No se pudo: ' + humano(e)); return false; }
    const ok = ya || await anotar(accion, app, o, detalle);
    aviso(ok ? 'Listo. Quedó en el registro.' : S.falta.registro ? 'Listo. (El registro del panel falta activarlo.)' : 'Listo, pero no se pudo anotar en el registro.');
    await Promise.all([...rec, ...(ya ? ['registro'] : [])].map(traer)); armar(); pintar();
    if (F.id) { pintarFicha(); if (o && F.id === o && !S.falta.registro) cargarParte('reg', () => sb.rpc('admin_registro_ver', { dias: 365, o })); if (rec.includes('flujo')) cargarLinea(); }
    return true;
  }
  const ver = (v, m = PLAN_OLUMI) => (v === true ? 'Sí' : v === false ? 'No' : v == null || v === '' ? '—' : m[v] || (/^\d{4}-\d\d-\d\d$/.test(v) ? fecha(v + 'T12:00') : String(v)));
  function guardarOlumi(e, v) {
    const o = e.olumi, antes = { plan: o.plan, extra: Number(o.extra_users) || 0, pago: diaISO(o.paid_until), prueba: diaISO(o.trial_ends), fundador: !!o.founder, notas: o.notes || '' };
    const NOM = { plan: 'Plan', extra: 'Usuarios extra', pago: 'Pago hasta', prueba: 'Prueba hasta', fundador: 'Fundador', notas: 'Notas' }, dif = Object.keys(NOM).filter(k => String(antes[k]) !== String(v[k]));
    if (!dif.length) return aviso('No cambiaste nada.');
    return hacer({ titulo: `Cambiar Olumi de ${e.nombre}`, texto: 'Se guarda enseguida y la empresa lo ve la próxima vez que abra Olumi.', boton: 'Guardar', codigo: !(dif.length === 1 && dif[0] === 'notas'),
      cambios: dif.map(k => [NOM[k], k === 'notas' ? '' : ver(antes[k]), k === 'notas' ? (v[k] ? 'Texto nuevo' : '(vacías)') : ver(v[k])]),
      accion: v.motivo || 'Cambió Olumi', app: 'olumi', o: e.id, detalle: Object.fromEntries(dif.filter(k => k !== 'notas').map(k => [k, { de: antes[k], a: v[k] }])),
      correr: () => sb.rpc('admin_set_plan', { o: e.id, p: v.plan, until: finDelDia(v.pago), trial: finDelDia(v.prueba), extra: Math.max(0, Math.round(Number(v.extra) || 0)), is_founder: !!v.fundador, note: v.notas || null }), recargar: ['olumi', 'empresas'] });
  }
  const formOlumi = f => ({ plan: f.plan.value, extra: Number(f.extra.value) || 0, pago: f.pago.value, prueba: f.prueba.value, fundador: f.fundador.checked, notas: f.notas.value.trim() });
  const empF = () => S.E.find(x => x.id === F.id);

  // ── acciones (todo por delegación: la CSP no deja on…=) ──
  const ACC = {
    menu: () => document.body.classList.toggle('con-menu'), cmd: () => abrirCmd(), cerrar: () => cerrarFicha(), recargar: () => traerTodo(), volver: () => { S.sel = null; pintar(); },
    otra: () => salir(),
    salir: async () => { if (await confirmar({ titulo: 'Salir del panel', texto: 'Se cierra el panel en esta pestaña. Olumi y Ondi siguen abiertos donde estén.', boton: 'Salir', anotado: false })) salir(); },
    leido: async b => { b.disabled = true; const id = Number(b.dataset.id), { error } = await sb.rpc('admin_mensaje_leido', { i: id }); if (error) { b.disabled = false; return aviso('No se pudo: ' + humano(error)); }
      const m = (S.d.mensajes || []).find(x => x.id === id); if (m) m.leido = true; await anotar('Marcó un mensaje como respondido', appDe(m?.app), null, { mensaje: id, empresa: m?.empresa });
      aviso('Marcado como respondido.'); armar(); pintar(); },
    rechazar: b => { const s = (S.d.ondi?.solicitudes || []).find(x => x.id === Number(b.dataset.id));
      hacer({ titulo: 'Rechazar el pedido de acceso', texto: `${esc(s?.nombre || s?.email || 'Esta persona')} no va a entrar a Ondi.`, boton: 'Rechazar', peligro: true, accion: 'Rechazó un pedido de acceso a Ondi', app: 'ondi', detalle: { email: s?.email },
        correr: () => sb.rpc('ondi_super_asignar', { sol: Number(b.dataset.id), o: null, s: null, nuevo: null }), recargar: ['ondi'] }); },
    pago: b => { const e = empF(), m = Number(b.dataset.m), v = formOlumi($('form[data-f=olumi]'));
      v.pago = sumarMeses(e.olumi.paid_until, m); v.motivo = `Registró un pago por transferencia de Olumi (${m === 12 ? '1 año' : '1 mes'})`; guardarOlumi(e, v); },
    extras: () => { const e = empF(), ex = $$('[data-extra]:checked').map(i => i.dataset.extra), nota = ($('#f-extras-nota')?.value || '').trim(), notaAntes = F.extras?.data?.nota || '', antes = new Set(F.extras?.data?.extras || []);
      const mas = ex.filter(k => !antes.has(k)), menos = [...antes].filter(k => !ex.includes(k)), nom = k => (EXTRAS.find(x => x[0] === k) || [k, k])[1];
      if (!mas.length && !menos.length && nota === notaAntes) return aviso('No cambiaste nada.');
      hacer({ titulo: `Extras de Olumi para ${e.nombre}`, cambios: [...mas.map(k => ['Suma', '', nom(k)]), ...menos.map(k => ['Saca', '', nom(k)]), ...(nota !== notaAntes ? [['Nota', '', nota || '(vacía)']] : [])], boton: 'Guardar extras',
        accion: 'Cambió los extras de Olumi', app: 'olumi', o: e.id, detalle: { suma: mas.join(', '), saca: menos.join(', ') }, correr: () => sb.rpc('admin_set_extras', { o: e.id, ex, nota: nota || null }) })
        .then(ok => { if (ok) { F.extras = undefined; cargarParte('extras', () => sb.rpc('admin_get_extras', { o: e.id })); } }); },
    'sop-olumi': () => { const e = empF();
      hacer({ codigo: true, titulo: `Entrar a Olumi de ${e.nombre}`, texto: 'Se abre Olumi en otra pestaña como administrador de esta empresa, con una marca visible. El cliente ve lo que hagas. Para volver a tu empresa: «Salir del soporte», adentro de Olumi.', boton: 'Entrar',
        accion: 'Entró como soporte a Olumi', app: 'olumi', o: e.id, correr: async () => { try { localStorage.setItem('olumi.soporte', e.id); localStorage.setItem('olumi.org', e.id); localStorage.setItem('crm.view', 'hoy'); } catch (_) {} window.open('/olumi/app/', '_blank', 'noopener'); } }); },
    'sop-ondi': () => { const e = empF();
      hacer({ codigo: true, titulo: `Entrar a ayudar en Ondi de ${e.nombre}`, texto: 'Te da permisos de administrador en esa empresa por 2 horas y abre Ondi en otra pestaña. Queda anotado también en su actividad.', boton: 'Entrar 2 horas',
        accion: 'Entró a ayudar en Ondi (2 horas)', app: 'ondi', o: e.id, correr: async () => { const r = await sb.rpc('ondi_super_soporte', { o: e.id, entrar: true }); if (r.error) return r; irOndi(e.id); }, recargar: ['ondi'] }); },
    'ir-ondi': () => irOndi(F.id),
    'sop-ondi-salir': () => { const e = empF();
      hacer({ titulo: 'Salir del modo soporte', texto: `Dejás de tener permisos de administrador en ${esc(e.nombre)}.`, boton: 'Salir', accion: 'Salió del modo soporte de Ondi', app: 'ondi', o: e.id, correr: () => sb.rpc('ondi_super_soporte', { o: e.id, entrar: false }), recargar: ['ondi'] }); },
    'ondi-activa': () => { const e = empF(), on = e.ondi.activo;
      hacer({ codigo: true, titulo: on ? `Suspender Ondi de ${e.nombre}` : `Reactivar Ondi de ${e.nombre}`, texto: on ? 'La empresa y sus clientes dejan de usar Ondi hasta que la reactives. No se borra nada.' : 'Vuelve a andar todo como antes.', boton: on ? 'Suspender' : 'Reactivar', peligro: on,
        accion: on ? 'Suspendió Ondi' : 'Reactivó Ondi', app: 'ondi', o: e.id, correr: () => sb.rpc('ondi_super_empresa', { o: e.id, nuevo_plan: null, activa: !on, nota: null }), recargar: ['ondi', 'empresas'] }); }
  };
  // rescate (master-1912.sql): la base exige el código de hace menos de 5 minutos y lo anota ella misma
  const nomE = o => S.E.find(x => x.id === o)?.nombre || (S.d.flujo?.sincro || []).find(x => x.org === o)?.empresa || 'la empresa';
  const rescate = (dlg, correr, rec = ['flujo']) => hacer({ ...dlg, codigo: true, anotado: true, correr, recargar: rec });
  Object.assign(ACC, {
    reintentar: b => { const tipo = b.dataset.tipo, id = Number(b.dataset.id);
      rescate({ titulo: tipo === 'buzon' ? 'Reintentar la nota de la Sincronía' : 'Reintentar el trabajo de Girvo', texto: 'Vuelve a la cola ahora, con los mismos datos. Si la causa sigue (por ejemplo, un WhatsApp desconectado), va a volver a fallar.', boton: 'Reintentar' },
        () => sb.rpc('master_reintentar', { tipo, id })); },
    'reintentar-todo': b => { const tipo = b.dataset.tipo;
      rescate({ titulo: `Reintentar todo lo trancado ${tipo === 'buzon' ? 'de la Sincronía' : 'de Girvo'}`, texto: 'Todo lo que tiene error o quedó trancado en los últimos 7 días vuelve a la cola, de todas las empresas.', boton: 'Reintentar todo', peligro: true },
        () => sb.rpc('master_reintentar_todo', { tipo, o: null })); },
    freno: b => { const si = b.dataset.v === '1';
      rescate({ titulo: si ? 'Frenar la Sincronía de todas las empresas' : 'Soltar el freno de la Sincronía', texto: si ? 'No se abre ni se anota nada en ninguna empresa hasta que lo sueltes. Lo que pase mientras tanto espera en el buzón y sale después.' : 'Todo lo que esperaba en el buzón sale ahora, empresa por empresa.', boton: si ? 'Frenar todo' : 'Soltar el freno', peligro: si },
        () => sb.rpc('master_freno', { si })); },
    sincro: b => { const o = b.dataset.o, activa = b.dataset.v === '1';
      rescate({ titulo: `${activa ? 'Prender' : 'Pausar'} la Sincronía de ${nomE(o)}`, texto: activa ? 'Empieza a llevar lo que pase en sus apps (por ejemplo, el ticket automático de Ondi en Olumi) con los ajustes que tenga.' : 'Deja de llevar lo que pase entre sus apps. Sus ajustes no se pierden.', boton: activa ? 'Prender' : 'Pausar', peligro: !activa },
        () => sb.rpc('master_sincro', { o, activa })); },
    'sincro-quien': b => { const solo = b.dataset.v === '1';
      rescate({ titulo: 'Quién prende la Sincronía', cambios: [['La prende', solo ? 'el dueño también' : 'solo Unity Tech', solo ? 'solo Unity Tech' : 'el dueño también']], texto: solo ? 'Mientras no exista el cobro, una empresa que la tiene apagada no la puede prender sola.' : 'Cualquier dueño la puede prender desde Ajustes de Ondi, aunque todavía no se cobre.', boton: 'Cambiar' },
        () => sb.rpc('master_sincro_quien', { solo_unitytech: solo })); },
    girvo: b => { const id = b.dataset.id, prender = b.dataset.v === '1', f = (S.d.flujo?.girvo?.flujos || []).find(x => x.id === id) || (F.linea?.data?.flujos || []).find(x => x.id === id);
      rescate({ titulo: `${prender ? 'Prender' : 'Pausar'} el flujo «${f?.nombre || ''}»`, texto: prender ? 'Vuelve a correr con lo que le llegue desde ahora.' : `Deja de correr para ${esc(f?.empresa || nomE(F.id))} hasta que lo prendas. Lo que ya estaba en la cola espera.`, boton: prender ? 'Prender' : 'Pausar', peligro: !prender },
        () => sb.rpc('master_girvo', { flujo: id, prender }), ['flujo', 'girvo']); },
    'linea-dias': b => { F.dias = Number(b.dataset.v); cargarLinea(); },
    'seguir-panel': () => { S.codigoEn = Date.now(); arrancar(); }
  });
  function irOndi(id) { try { localStorage.setItem('ondi.ctx', 'org:' + id); } catch (_) {} window.open('/ondi/app/', '_blank', 'noopener'); }
  const FORMS = {
    olumi: f => guardarOlumi(empF(), formOlumi(f)),
    'ondi-plan': f => { const e = empF(), p = f.plan.value; if (p === e.ondi.plan) return aviso('Ya tiene ese plan.');
      hacer({ codigo: true, titulo: `Cambiar el plan de Ondi de ${e.nombre}`, cambios: [['Plan', ver(e.ondi.plan, PLAN_ONDI), ver(p, PLAN_ONDI)]], boton: 'Cambiar plan', accion: 'Cambió el plan de Ondi', app: 'ondi', o: e.id, detalle: { plan: { de: e.ondi.plan, a: p } },
        correr: () => sb.rpc('ondi_super_empresa', { o: e.id, nuevo_plan: p, activa: null, nota: null }), recargar: ['ondi', 'empresas'] }); },
    'ondi-nota': f => { const e = empF(), n = f.nota.value.trim(); if (n === (e.ondi.notas || '')) return aviso('No cambiaste nada.');
      hacer({ titulo: 'Guardar la nota interna', texto: 'Solo la ve Unity Tech.', boton: 'Guardar', accion: 'Cambió la nota interna de Ondi', app: 'ondi', o: e.id, correr: () => sb.rpc('ondi_super_empresa', { o: e.id, nuevo_plan: null, activa: null, nota: n }), recargar: ['ondi'] }); },
    pedido: f => { const p = (S.d.ondi?.pedidos || []).find(x => x.id === Number(f.dataset.id)), r = f.r.value.trim(), est = f.e.value;
      hacer({ titulo: 'Guardar la respuesta', texto: `La ve ${esc(p?.empresa || 'la empresa')} en Ondi, en sus pedidos.`, cambios: [['Estado', ver(p?.estado, PEST), ver(est, PEST)]], boton: 'Guardar respuesta', accion: 'Respondió un pedido de Ondi', app: 'ondi', detalle: { pedido: p?.id, estado: est },
        o: p?.org_id, correr: () => sb.rpc('ondi_super_responder', { p: Number(f.dataset.id), nuevo_estado: est, resp: r || null }), recargar: ['ondi'] }); },
    acceso: f => { const s = (S.d.ondi?.solicitudes || []).find(x => x.id === Number(f.dataset.id)), [o, sitio] = String(f.c.value).split('|'), c = (S.d.ondi?.clientes || []).find(x => x.org_id === o && x.id === sitio);
      if (!o) return aviso('Elegí el cliente.');
      hacer({ codigo: true, titulo: 'Dar acceso a Ondi', cambios: [['Persona', '', s?.nombre || s?.email || ''], ['Cliente', '', `${c?.empresa || ''} · ${c?.name || ''}`], ['Permiso', '', PROL[f.r.value]]], boton: 'Dar acceso', accion: 'Dio acceso a Ondi', app: 'ondi', o, detalle: { email: s?.email, cliente: c?.name, permiso: f.r.value },
        correr: () => sb.rpc('ondi_super_asignar', { sol: Number(f.dataset.id), o, s: sitio, nuevo: f.r.value }), recargar: ['ondi'] }); },
    gracia: f => { const d = Math.round(Number(f.dias.value)); if (!(d >= 1 && d <= 120)) return aviso('Poné un número de días entre 1 y 120.'); if (d === S.gracia) return aviso('Ya son ' + d + ' días.');
      hacer({ codigo: true, titulo: 'Cambiar los días de gracia', texto: `Vale para Olumi, Ondi y Kliva: cuántos días después de la fecha pagada se pasa a «solo mirar».${d <= 20 ? ' <b>Ojo: lo pedido es más de 20 días.</b>' : ''}`, cambios: [['Días de gracia', String(S.gracia), String(d)]], boton: 'Guardar', anotado: true,
        correr: () => sb.rpc('admin_set_gracia', { dias: d }), recargar: ['ajustes', 'gracia'] }); }
  };

  // ── buscador ⌘K ──
  let CMD = [], cmdI = 0;
  function abrirCmd() { document.body.classList.remove('con-menu'); $('#cmd').classList.add('on'); const q = $('#cmd-q'); q.value = ''; listarCmd(); q.focus(); }
  const cerrarCmd = () => $('#cmd').classList.remove('on');
  function listarCmd() {
    const q = sinTildes($('#cmd-q').value.trim()), hay = t => !q || sinTildes(t).includes(q), abrir = u => () => window.open(u, '_blank', 'noopener'), bajar = (v, id) => () => { location.hash = '#' + v; setTimeout(() => $('#' + id)?.scrollIntoView({ behavior: 'smooth' }), 80); };
    const emp = q ? S.E.filter(e => e.busca.includes(q)).slice(0, 8).map(e => ({ g: 'Empresas', t: e.nombre, s: e.apps.map(k => APPS[k][0]).join(' · '), i: 'empresas', f: () => { location.hash = `#${S.vista}/e/${encodeURIComponent(e.id)}`; } })) : [];
    const sec = VISTAS.filter(v => hay(v[1])).map(([k, n, i]) => ({ g: 'Secciones', t: n, i, f: () => { location.hash = '#' + k; } }));
    const acc = [['Actualizar los datos', 'recargar', () => traerTodo()], ['Frenar la Sincronía de todas las empresas', 'pausa', () => ACC.freno({ dataset: { v: '1' } })], ['Lo trancado o con error', 'pulso', () => { location.hash = '#flujo'; }], ['Licencias de Kliva', 'llave', bajar('plataformas', 'licencias')], ['Errores en las apps', 'alerta', bajar('plataformas', 'errores')],
      ['Abrir Girvo', 'afuera', abrir('/girvo/app/')], ['Abrir Olumi', 'afuera', abrir('/olumi/app/')], ['Abrir Ondi', 'afuera', abrir('/ondi/app/')], ['Salir', 'salir', () => ACC.salir()]]
      .filter(a => hay(a[0])).map(([t, i, f]) => ({ g: 'Acciones', t, i, f }));
    CMD = [...emp, ...sec, ...acc]; cmdI = 0; let g = '';
    $('#cmd-l').innerHTML = CMD.length ? CMD.map((c, n) => (c.g !== g ? `<li class="grupo" role="presentation">${(g = c.g)}</li>` : '') + `<li role="option" id="cmd-${n}" data-n="${n}" aria-selected="${n === 0}">${ico(c.i)}<span>${esc(c.t)}</span>${c.s ? `<small>${esc(c.s)}</small>` : ''}</li>`).join('') : '<li class="grupo" role="presentation">Nada con ese nombre</li>';
  }
  function moverCmd(d) { if (!CMD.length) return; cmdI = (cmdI + d + CMD.length) % CMD.length; $$('#cmd-l [role=option]').forEach(li => li.setAttribute('aria-selected', String(Number(li.dataset.n) === cmdI))); $('#cmd-' + cmdI)?.scrollIntoView({ block: 'nearest' }); }
  function elegirCmd(n) { const c = CMD[n]; if (!c) return; cerrarCmd(); c.f(); }

  // ── armazón, rutas y pintado ──
  let pedido = 0;
  const pedirPintar = () => { if (!pedido) pedido = requestAnimationFrame(() => { pedido = 0; pintar(); }); };
  function montar() {
    document.body.classList.add('dentro');
    $('#raiz').innerHTML = `<div class="armazon"><header class="tope"><button class="btn solo fantasma" data-a="menu" aria-label="Menú">${ico('menu')}</button><a class="marca" href="#inicio" aria-label="Unity Tech, inicio">${SIMBOLO}${MARCA}</a><button class="btn solo fantasma" data-a="cmd" aria-label="Buscar">${ico('lupa')}</button></header>
      <aside class="lado" id="lado" aria-label="Menú del panel"><a class="marca" href="#inicio" aria-label="Unity Tech, administración">${SIMBOLO}<span>${MARCA}<small>Administración</small></span></a>
        <button class="buscar" data-a="cmd">${ico('lupa')}<span>Buscar</span><kbd>${ATAJO}</kbd></button><nav class="nav" id="nav"></nav>
        <h6>Apps</h6><div class="apps">${Object.entries({ olumi: '/olumi/app/', ondi: '/ondi/app/', kliva: '/kliva/cuenta/', girvo: '/girvo/app/' }).map(([k, u]) => `<a href="${u}" target="_blank" rel="noopener"><i class="punto" style="--c:${APPS[k][1]};margin:0"></i>${APPS[k][0]}</a>`).join('')}</div>
        <div class="pie"><span class="vivo" id="vivo"></span><div class="fila-pie"><ut-tema clave="admin.tema" auto chico></ut-tema></div>
          <div class="yo">${ico('usuario')}<span title="${esc(S.yo)}">${esc(S.yo)}</span><button class="btn solo chico fantasma" data-a="salir" aria-label="Salir" title="Salir">${ico('salir')}</button></div></div></aside>
      <main id="main" tabindex="-1"></main></div>`;
  }
  function pintarNav() {
    const nab = S.B.filter(b => b.abierto).length, n = $('#nav'); if (!n) return;
    n.innerHTML = VISTAS.map(([k, t, i]) => `<a href="#${k}"${S.vista === k ? ' aria-current="page"' : ''}>${ico(i)}<span>${t}</span>${k === 'reclamos' && nab ? `<em class="nb" aria-label="${nab} sin responder">${nab}</em>` : ''}</a>`).join('');
  }
  function pintarVivo() { const v = $('#vivo'); if (v) v.innerHTML = S.cargando ? '<i style="background:var(--warn)"></i>Actualizando…' : S.cuando ? `<i></i>Al día · ${hora(new Date(S.cuando).toISOString())}` : ''; }
  const VISTA = { inicio: vInicio, flujo: vFlujo, empresas: vEmpresas, cobros: vCobros, reclamos: vReclamos, plataformas: vPlataformas, registro: vRegistro };
  function pintar() {
    const m = $('#main'); if (!m) return;
    const a = document.activeElement, id = a && m.contains(a) && a.id, ini = id && a.selectionStart, fin = id && a.selectionEnd;
    m.innerHTML = VISTA[S.vista](); pintarNav(); pintarVivo();
    document.title = `${VISTAS.find(v => v[0] === S.vista)[1]} · Administración · Unity Tech`;
    if (id) { const b = document.getElementById(id); if (b) { b.focus(); try { b.setSelectionRange(ini, fin); } catch (_) {} } }
    if (F.id) { if (!$('#ficha .cuerpo')) pintarFicha(); cargarFicha(); }
  }
  function ruta() {
    const [, v, e] = location.hash.match(/^#(\w+)(?:\/e\/(.+))?$/) || [], nueva = VISTA[v] ? v : 'inicio', cambio = nueva !== S.vista;
    S.vista = nueva; document.body.classList.remove('con-menu'); pintar(); if (cambio) scrollTo(0, 0);
    if (e) abrirFicha(decodeURIComponent(e)); else cerrarFicha();
  }

  // ── entrada: sesión, doble verificación y administrador ──
  // modos: entrar (correo y contraseña) · codigo (el del teléfono) · activar (la cuenta no tiene doble verificación: solo se ofrece activarla) · no
  const PUERTA = { entrar: ['Administración', 'Entrá con tu cuenta de Unity Tech, la misma de Olumi y Ondi. Solo para administradores de la plataforma.'],
    codigo: ['Falta un paso', 'Escribí el código de 6 números que muestra la app de códigos de tu teléfono.'],
    activar: ['Activá la doble verificación', 'El panel de administración no se abre solo con la contraseña: hace falta además el código de tu teléfono.'],
    no: ['Administración', ''] };
  function puerta(msg = '', modo = 'entrar') {
    document.body.className = ''; F.id = null; cerrarCmd(); inact.fin(); S.modo = modo;
    const campos = modo === 'codigo' ? '<label class="campo">Código del teléfono<input name="codigo" class="uts-codigo" inputmode="numeric" autocomplete="one-time-code" maxlength="6" required placeholder="000000"></label>'
      : modo === 'activar' ? `<div id="mfa-alta" class="mfa-alta">${window.UTseg ? UTseg.mfaHtml({ obligatoria: true }) : ''}</div>`
      : modo === 'no' ? '' : '<label class="campo">Correo<input type="email" name="email" autocomplete="username" required></label><label class="campo">Contraseña<input type="password" name="password" autocomplete="current-password" required></label>';
    $('#raiz').innerHTML = `<div class="puerta"><form id="entrar" data-modo="${modo}" novalidate${modo === 'activar' ? ' class="ancha"' : ''}><div class="marca">${SIMBOLO}${MARCA}</div>
      <h1>${PUERTA[modo][0]}</h1>${PUERTA[modo][1] ? `<p>${PUERTA[modo][1]}</p>` : ''}
      ${campos}<p class="err" role="alert">${esc(msg)}</p>
      ${modo === 'entrar' || modo === 'codigo' ? `<button class="btn pri" type="submit">${modo === 'codigo' ? 'Comprobar' : 'Entrar'}</button>` : ''}
      ${modo === 'activar' ? '<button class="btn pri" type="button" data-a="seguir-panel" id="seguir" hidden>Entrar al panel</button>' : ''}
      ${modo !== 'entrar' ? '<button class="btn fantasma" type="button" data-a="otra">Entrar con otra cuenta</button>' : ''}
      <p class="sello">${ico('candado')}Cada entrada se avisa por correo con el equipo, la hora y la IP.</p></form></div>`;
    pintarAlta(); (modo === 'activar' ? null : $('#entrar input'))?.focus();
  }
  // mientras activa la doble verificación (seguridad.js): cuando ya quedó activa y guardó sus códigos de rescate, «Entrar al panel»
  function pintarAlta() { const el = $('#mfa-alta'); if (!el || !window.UTseg) return; el.innerHTML = UTseg.mfaHtml({ obligatoria: true });
    const s = $('#seguir'); if (s) s.hidden = !(UTseg.mfaActiva() && !UTseg.codigosAbiertos()); }
  async function nivel() { const a = sb.auth.mfa; if (!a?.getAuthenticatorAssuranceLevel) return { actual: 'aal1', tiene: false };
    try { const { data } = await a.getAuthenticatorAssuranceLevel(); return { actual: data?.currentLevel, tiene: data?.nextLevel === 'aal2' }; } catch (_) { return { actual: 'aal1', tiene: false }; } }
  async function arrancar() {
    if (window.UTseg) UTseg.usar({ sb, app: 'el panel', toast: aviso, pintar: pintarAlta, clases: { pri: 'btn pri', sec: 'btn', chico: 'btn chico', peligro: 'btn peligro', campo: 'campo', fondo: 'dlg-fondo', caja: 'dlg' } });
    let session = null; try { ({ data: { session } } = await sb.auth.getSession()); } catch (_) {}
    if (!session) return puerta(S.salio || '');
    const { data: admin, error } = await sb.rpc('is_platform_admin');
    if (error && vencida(error)) return puerta('Tu sesión venció. Entrá de nuevo.');
    if (error || !admin) return puerta(error ? 'No se pudo comprobar tu cuenta. Probá de nuevo en un momento.' : 'Tu cuenta no es de administración de Unity Tech.', 'no');
    // la doble verificación es obligatoria: sin ella, solo se ofrece activarla; con ella, el código de esta sesión
    const nv = await nivel();
    if (!nv.tiene && nv.actual !== 'aal2') return puerta('', 'activar');
    if (nv.actual !== 'aal2') return puerta('', 'codigo');
    // «Entró al panel» con equipo, hora e IP, y el aviso por correo (master-1912.sql; la base lo hace igual si alguien la llama sin esta página)
    const r = await sb.rpc('master_entrada'); S.falta.master = !!r.error && noExiste(r.error);
    if (r.error && !S.falta.master) return puerta('No se pudo abrir el panel: ' + humano(r.error), 'no');
    S.yo = session.user?.email || ''; S.vencida = false; S.cuando = 0; S.salio = ''; montar(); ruta(); traerTodo(); inact.empezar();
    clearInterval(arrancar.t); arrancar.t = setInterval(() => { if (document.visibilityState === 'visible' && !$('.dlg-fondo') && document.body.classList.contains('dentro') && (S.vista === 'flujo' || ++arrancar.n % 4 === 0)) traerTodo(LIVIANAS); }, 15e3); arrancar.n = 0;
  }
  async function entrar(f) {
    const err = $('.err', f), b = $('[type=submit]', f); err.textContent = ''; b.disabled = true;
    try {
      if (f.dataset.modo === 'codigo') { const m = await UTseg.mfaVerificar(f.codigo.value); if (m) throw new Error(m); S.codigoEn = Date.now(); }
      else { if (!f.email.value || !f.password.value) throw new Error('Escribí tu correo y tu contraseña.');
        const { error } = await sb.auth.signInWithPassword({ email: f.email.value.trim(), password: f.password.value });
        if (error) throw new Error(/invalid/i.test(error.message || '') ? 'El correo o la contraseña no son correctos.' : /many|rate/i.test(error.message || '') ? 'Demasiados intentos. Esperá un minuto.' : 'No se pudo entrar. Probá de nuevo.'); }
      await arrancar();
    } catch (e) { err.textContent = e.message; b.disabled = false; }
  }
  // salir solo de esta pestaña: la sesión de Olumi y Ondi (en otras pestañas o equipos) sigue
  async function salir(msg = '') { clearInterval(arrancar.t); inact.fin(); S.d = {}; S.salio = msg; try { await sb.auth.signOut({ scope: 'local' }); } catch (_) {} try { sessionStorage.removeItem('ut-admin'); } catch (_) {} puerta(msg); }
  // cierre a los 15 minutos sin uso: un minuto antes pregunta «¿Seguís ahí?» con la cuenta regresiva
  const inact = (() => { const TOPE = 15 * MIN; let ult = Date.now(), t = 0, w = null;
    const marca = () => { if (!w) ult = Date.now(); };
    ['pointerdown', 'keydown', 'wheel', 'touchstart', 'scroll'].forEach(e => addEventListener(e, marca, { capture: true, passive: true }));
    const quitar = () => { w?.remove(); w = null; };
    function mirar() { const resta = TOPE - (Date.now() - ult);
      if (resta <= 0) { quitar(); return salir('Cerramos la sesión porque pasaron 15 minutos sin uso. Entrá de nuevo.'); }
      if (resta > MIN) return quitar();
      const seg = Math.ceil(resta / 1e3), txt = `${Math.floor(seg / 60)}:${String(seg % 60).padStart(2, '0')}`;
      if (!w) { w = document.createElement('div'); w.className = 'dlg-fondo'; w.innerHTML = `<div class="dlg" role="alertdialog" aria-modal="true" aria-labelledby="inact-t"><h2 id="inact-t">¿Seguís ahí?</h2>
          <p>Por seguridad, el panel se cierra a los 15 minutos sin uso. Se cierra en <b class="mono" id="inact-c">${txt}</b>.</p><div class="acciones"><button class="btn" data-i="0">Salir</button><button class="btn pri" data-i="1">Seguir</button></div></div>`;
        w.addEventListener('click', ev => { const b = ev.target.closest('[data-i]'); if (!b) return; quitar(); if (b.dataset.i === '1') ult = Date.now(); else salir(); });
        document.body.append(w); $('[data-i="1"]', w).focus(); }
      else $('#inact-c', w).textContent = txt; }
    return { empezar() { ult = Date.now(); clearInterval(t); t = setInterval(mirar, 1e3); }, fin() { clearInterval(t); quitar(); } }; })();
  function aviso(t) { const el = $('#aviso'); el.textContent = t; el.classList.add('on'); clearTimeout(aviso.t); aviso.t = setTimeout(() => el.classList.remove('on'), 3800); }

  // ── eventos ──
  document.addEventListener('click', ev => {
    const t = ev.target;
    const a = t.closest('[data-a]'); if (a) { if (a.disabled) return; ev.preventDefault(); return ACC[a.dataset.a]?.(a); }
    const fi = t.closest('[data-ficha]'); if (fi) { F.volver = fi; location.hash = `#${S.vista}/e/${encodeURIComponent(fi.dataset.ficha)}`; return; }
    const sg = t.closest('[data-seg]'); if (sg) { S.fil[sg.dataset.seg] = sg.dataset.v; if (sg.dataset.seg.startsWith('b')) S.sel = null; return pintar(); }
    const se = t.closest('[data-sel]'); if (se) { S.sel = se.dataset.sel; pintar(); if (!matchMedia('(min-width:1061px)').matches) scrollTo(0, 0); return; }
    const li = t.closest('#cmd-l [data-n]'); if (li) return elegirCmd(Number(li.dataset.n));
    if (t.id === 'cmd') return cerrarCmd();
    if (t.id === 'velo') { if (document.body.classList.contains('con-ficha')) cerrarFicha(); else document.body.classList.remove('con-menu'); return; }
    if (t.closest('.lado a[href^="#"]')) document.body.classList.remove('con-menu');
  });
  document.addEventListener('submit', ev => { const f = ev.target; ev.preventDefault(); if (f.id === 'entrar') return entrar(f); FORMS[f.dataset.f]?.(f); });
  document.addEventListener('input', ev => { if (ev.target.id === 'q-emp') { S.fil.q = ev.target.value; pintar(); } if (ev.target.id === 'cmd-q') listarCmd(); });
  document.addEventListener('keydown', ev => {
    const k = ev.key, on = $('#cmd').classList.contains('on'), dentro = document.body.classList.contains('dentro');
    if ((ev.metaKey || ev.ctrlKey) && k.toLowerCase() === 'k' && dentro) { ev.preventDefault(); return on ? cerrarCmd() : abrirCmd(); }
    if (on) { if (k === 'Escape') cerrarCmd(); else if (k === 'ArrowDown') { ev.preventDefault(); moverCmd(1); } else if (k === 'ArrowUp') { ev.preventDefault(); moverCmd(-1); } else if (k === 'Enter') { ev.preventDefault(); elegirCmd(cmdI); } return; }
    if (k === 'Escape') { if (document.body.classList.contains('con-ficha')) cerrarFicha(); else document.body.classList.remove('con-menu'); }
    if (k === '/' && dentro && !$('.dlg-fondo') && !/INPUT|TEXTAREA|SELECT/.test(document.activeElement?.tagName || '')) { ev.preventDefault(); abrirCmd(); }
  });
  addEventListener('hashchange', () => { if (document.body.classList.contains('dentro')) ruta(); });
  sb.auth.onAuthStateChange(ev => { if (ev === 'SIGNED_OUT' && document.body.classList.contains('dentro')) salir('Tu sesión se cerró. Entrá de nuevo.'); });
  arrancar();
})();
