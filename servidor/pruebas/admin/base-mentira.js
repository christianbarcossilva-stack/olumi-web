// Base de mentira para probar el panel de administración (/admin/) sin servidor. Todo inventado: ninguna empresa real.
// localStorage 'mock.sesion' = 'no' → sin sesión (pide entrar) · 'comun' → cuenta que no es administradora.
// localStorage 'mock.sql' = '1' → como si admin-1912.sql estuviera aplicado (admin_empresas, admin_cobros, admin_registro_ver, admin_anotar, admin_cobro_ajustes, admin_set_gracia).
// localStorage 'mock.cobro2' = 'no' → como si cobro-2.0.sql no estuviera aplicado (no hay cobro_gracia ni cobro_ajustes).
// localStorage 'mock.ondi' = 'no' → la cuenta no está en ondi_super (ondi_super_panel da sin_permiso).
// localStorage 'mock.vigia' = 'caido' | 'bien' → existe auto_vigia_ver; si no, falta vigia-1612.sql.
// localStorage 'mock.vacio' = '1' → base sin empresas.
(() => {
  const ls = k => localStorage.getItem(k), H = 3600e3, D = 24 * H, ahora = Date.now(), iso = t => new Date(t).toISOString();
  const SQL = ls('mock.sql') === '1', COBRO2 = ls('mock.cobro2') !== 'no', vacio = ls('mock.vacio') === '1';
  window.__rpcs = [];
  const id = n => `0000000${n}-0000-4000-8000-${String(n).padStart(12, '0')}`;
  const E = vacio ? [] : [
    ['Instalaciones Demo', 'empresa', 40, 0, null, true, 'hola@demo.uy'], ['Barraca Norte', 'pro', 4, 2, null, false, 'compras@barracanorte.uy'],
    ['Seguridad del Sur', 'pro', -6, 0, null, false, 'admin@segsur.uy'], ['Redes Costa Azul', 'empresa', 21, 3, null, false, 'it@costaazul.uy'],
    ['Clínica del Parque', 'gratis', null, 0, 9, false, 'sistemas@clinicaparque.uy'], ['Colegio Horizonte', 'pro', -35, 0, null, false, 'direccion@horizonte.edu.uy'],
    ['Hotel Rambla Este', 'gratis', null, 0, null, false, 'gerencia@ramblaeste.uy'], ['Logística Delta', 'pro', 2, 1, null, false, 'ti@logdelta.uy'],
    ['Electro Martínez', 'gratis', null, 0, -20, false, 'ventas@electromartinez.uy'], ['Cámaras Pando', 'gratis', null, 0, null, false, 'contacto@camaraspando.uy'],
    ['Accesos Uruguay', 'gratis', null, 0, null, false, 'soporte@accesosuy.uy'], ['Frigorífico Ejemplo', 'gratis', null, 0, null, false, 'mantenimiento@frigoejemplo.uy']];
  const orgs = E.map(([name, plan, pago, extra, prueba, founder, owner], i) => ({ id: id(i + 1), name, plan, efectivo: founder ? plan : pago != null && pago > -21 ? plan : prueba != null && prueba > 0 ? 'pro' : 'gratis', founder,
    trial_ends: prueba != null ? iso(ahora + prueba * D) : null, paid_until: pago != null ? iso(ahora + pago * D) : null, extra_users: extra, ciclo: 'mensual', mp_status: pago != null ? 'authorized' : null,
    users: 2 + (i * 3) % 9, max_users: plan === 'empresa' ? 15 : plan === 'pro' ? 5 : 2, storage_bytes: (i + 1) * 23e6, owner_email: owner, created_at: iso(ahora - (60 - i * 4) * D), notes: i === 1 ? 'Paga por transferencia el 5 de cada mes.' : '' }));
  const O = n => orgs[n - 1]?.id;
  const ondiEmp = vacio ? [] : [[2, 'pro', true], [4, 'empresa', true], [9, 'prueba', true], [10, 'pro', false], [11, 'prueba', true]].map(([n, plan, activo], i) => ({ org_id: O(n), name: orgs[n - 1].name, plan, activo, notas: n === 10 ? 'Suspendida por falta de pago (nov).' : '', created_at: iso(ahora - 40 * D),
    clientes: 3 + i * 2, equipo: 2 + i, usuarios_cliente: 4 + i, pedidos: i % 3, ultimo: iso(ahora - (i + 1) * 5 * H), soporte: n === 4 }));
  const clientes = ondiEmp.flatMap(e => Array.from({ length: Math.min(e.clientes, 3) }, (_, k) => ({ org_id: e.org_id, id: 's' + k, name: ['Parque Industrial Oeste', 'Depósito Las Piedras', 'Oficinas Centro'][k], empresa: e.name, direccion: 'Ruta 1 km ' + (20 + k), usuarios: 2 + k, maqueta: iso(ahora - k * D) })));
  let ondi = { empresas: ondiEmp, clientes, usuarios: ondiEmp.flatMap(e => [{ email: 'tec@' + e.name.split(' ')[0].toLowerCase() + '.uy', nombre: 'Técnico', empresa: e.name, rol: 'tecnico', tipo: 'equipo', ultimo: iso(ahora - 3 * H) }]),
    solicitudes: vacio ? [] : [{ id: 31, email: 'jefe.it@depositolaspiedras.uy', nombre: 'Laura Gómez', empresa: 'Depósito Las Piedras', instaladora: 'Barraca Norte', telefono: '099 000 111', mensaje: 'Quiero ver la maqueta de mi depósito.', estado: 'nueva', created_at: iso(ahora - 2 * H) }],
    pedidos: vacio ? [] : [{ id: 51, org_id: O(4), para: 'unity', tipo: 'problema', texto: 'El integrador de un cliente quedó sin conexión desde ayer y no sabemos por qué.', estado: 'abierto', respuesta: null, email: 'it@costaazul.uy', nombre: 'Martín', empresa: 'Redes Costa Azul', cliente: 'Oficinas Centro', created_at: iso(ahora - 20 * H) },
      { id: 52, org_id: O(2), para: 'unity', tipo: 'agregar', texto: 'Se puede sumar un plano en PDF de otra planta?', estado: 'resuelto', respuesta: 'Sí, desde Maqueta → Planos.', email: 'compras@barracanorte.uy', nombre: 'Diego', empresa: 'Barraca Norte', cliente: null, created_at: iso(ahora - 5 * D) }],
    actividad: vacio ? [] : [{ que: 'Unity Tech entró en modo soporte', empresa: 'Redes Costa Azul', detalle: 'Por 2 horas', email: 'admin@ejemplo.uy', created_at: iso(ahora - 1 * H) }, { que: 'Cliente nuevo', empresa: 'Barraca Norte', detalle: 'Depósito Las Piedras', email: 'compras@barracanorte.uy', created_at: iso(ahora - 26 * H) }] };
  const kliva = vacio ? [] : [{ id: 'k1', org_id: O(11), cliente: 'Accesos Uruguay', plan: 'pro', equipos: 15, hasta: iso(ahora + 24 * D), estado: 'activa', origen: 'pago', email: 'soporte@accesosuy.uy', pais: 'UY', creado: iso(ahora - 6 * D), enviada_en: iso(ahora - 6 * D) },
    { id: 'k2', org_id: O(12), cliente: 'Frigorífico Ejemplo', plan: 'basico', equipos: 5, hasta: iso(ahora - 3 * D), estado: 'activa', origen: 'pago', email: 'mantenimiento@frigoejemplo.uy', pais: 'UY', creado: iso(ahora - 40 * D), enviada_en: null },
    { id: 'k3', org_id: null, cliente: 'Edificio Torre Sur', plan: 'empresa', equipos: 40, hasta: iso(ahora + 5 * D), estado: 'activa', origen: 'panel', email: 'adm@torresur.uy', pais: 'UY', creado: iso(ahora - 25 * D), enviada_en: iso(ahora - 25 * D) }];
  const mensajes = vacio ? [] : [{ id: 7, empresa: 'Seguridad del Sur', nombre: 'Pablo', email: 'admin@segsur.uy', mensaje: 'No me deja descargar el presupuesto en PDF desde el teléfono.', vista: 'presupuestos', app: 'olumi-iphone', version: '1.66', creado: iso(ahora - 3 * H), leido: false },
    { id: 6, empresa: 'Instalaciones Demo', nombre: 'Ana', email: 'hola@demo.uy', mensaje: '¿Cómo cambio el logo de los presupuestos?', vista: 'ajustes', app: 'olumi', version: '1.66', creado: iso(ahora - 2 * D), leido: true }];
  const errores = vacio ? [] : [{ id: 1, empresa: 'Seguridad del Sur', app: 'olumi', version: '1.66', vista: 'presupuestos', mensaje: "TypeError: Cannot read properties of undefined (reading 'items')", donde: 'at pdfArmar (index.html:1:2)', navegador: 'Safari · iOS', veces: 4, primero: iso(ahora - 5 * H), ultimo: iso(ahora - 3 * H) },
    { id: 2, empresa: 'Redes Costa Azul', app: 'ondi', version: '1.6', vista: 'maqueta', mensaje: 'Aviso: no se pudo leer el plano', donde: '', navegador: 'Chrome · Windows', veces: 1, primero: iso(ahora - 3 * D), ultimo: iso(ahora - 3 * D) }];
  const registro = SQL && !vacio ? [{ id: 2, creado: iso(ahora - 4 * H), email: 'admin@ejemplo.uy', accion: 'Registró un pago por transferencia de Olumi (1 mes)', app: 'olumi', org_id: O(2), empresa: 'Barraca Norte', detalle: { pago: { de: '2026-11-23', a: '2026-12-23' } } },
    { id: 1, creado: iso(ahora - 3 * D), email: 'admin@ejemplo.uy', accion: 'Cambió el plan de Ondi', app: 'ondi', org_id: O(9), empresa: 'Electro Martínez', detalle: { plan: { de: 'pro', a: 'prueba' } } }] : [];
  let gracia = 14;
  const nombreDe = o => orgs.find(x => x.id === o)?.name;
  const RPC = {
    is_platform_admin: () => ls('mock.sesion') !== 'comun',
    admin_orgs: () => orgs,
    ondi_super_panel: () => (ls('mock.ondi') === 'no' ? { error: { message: 'sin_permiso', code: 'P0001' } } : ondi),
    admin_errores: () => errores, admin_mensajes: () => mensajes, admin_facturacion: () => (vacio ? [] : [{ org_id: O(1), empresa: 'Instalaciones Demo', facturacion: { razon: 'Instalaciones Demo S.R.L.', rut: '210000000019', direccion: 'Av. Ejemplo 1234', depto: 'Montevideo', email: 'facturas@demo.uy', contacto: 'Ana', tel: '099 000 000' } }]),
    cobro_gracia: () => (COBRO2 ? gracia : undefined),
    auto_vigia_ver: () => { const m = ls('mock.vigia'); if (!m) return undefined; return m === 'caido' ? { visto: iso(ahora - 2 * 60e3), fallando: [{ que: 'Las fotos y archivos', falla: 'no responden', desde: Math.floor(ahora / 1e3) - 25 * 60 }], historia: ['18/12 21:40 cayó: Las fotos y archivos: no responden'] } : { visto: iso(ahora - 3 * 60e3), fallando: [], historia: ['18/12 03:41 respaldo de la noche: bien', '18/12 03:52 copia fuera del servidor: bien'] }; },
    auto_base: () => ({ bytes: 412e6, tablas: [], usuarios: 37, archivos: { cantidad: 1204, bytes: 2.3e9 }, conectados: 14, version: '15.8', tareas: [] }),
    auto_panel: () => ({ motor: { visto: iso(ahora - 20e3) }, flujos: [{ prendido: true }, { prendido: true }, { prendido: false }], aprobaciones: vacio ? [] : [{ id: 1 }], conexiones_rotas: 1, gasto: [{ usd: 7.9 }, { usd: 1.2 }] }),
    admin_get_extras: () => ({ extras: ['whatsapp', 'relojes'], nota: 'Reloj biométrico en una sede, US$ 30 por mes.' }), admin_set_extras: () => null,
    soporte_estado: ({ o }) => (o === O(1) ? { activo: true, hasta: iso(ahora + 20 * H), log: [] } : { activo: false, log: [] }),
    admin_billing: ({ o }) => (orgs.find(x => x.id === o)?.paid_until ? [{ created_at: iso(ahora - 26 * D), kind: 'payment', status: 'approved', amount: 59.78, currency: 'USD' }] : []),
    admin_set_plan: a => { const g = orgs.find(x => x.id === a.o); Object.assign(g, { plan: a.p, paid_until: a.until, trial_ends: a.trial, extra_users: a.extra, founder: a.is_founder, notes: a.note || '' }); return null; },
    admin_mensaje_leido: ({ i }) => { const m = mensajes.find(x => x.id === i); if (m) m.leido = true; return null; },
    ondi_super_empresa: a => { const e = ondiEmp.find(x => x.org_id === a.o); if (a.nuevo_plan) e.plan = a.nuevo_plan; if (a.activa != null) e.activo = a.activa; if (a.nota != null) e.notas = a.nota; return null; },
    ondi_super_soporte: a => { const e = ondiEmp.find(x => x.org_id === a.o); e.soporte = a.entrar; return null; },
    ondi_super_responder: a => { const p = ondi.pedidos.find(x => x.id === a.p); p.estado = a.nuevo_estado; p.respuesta = a.resp; return null; },
    ondi_super_asignar: a => { const s = ondi.solicitudes.find(x => x.id === a.sol); s.estado = a.o ? 'resuelta' : 'rechazada'; return null; },
    ...(SQL ? {
      admin_empresas: () => orgs.map((g, i) => ({ id: g.id, nombre: g.name, creado: g.created_at, olumi: { usa: i < 9 }, usuarios: g.users, ultimo_ingreso: iso(ahora - (i + 1) * 7 * H), duenio: g.owner_email })),
      admin_cobros: () => orgs.filter(g => g.paid_until).map((g, i) => ({ id: i, org_id: g.id, empresa: g.name, app: 'olumi', tipo: 'payment', estado: 'approved', monto: g.plan === 'empresa' ? 119.56 : 59.78, moneda: 'USD', creado: iso(ahora - (i + 2) * 4 * D) }))
        .concat(vacio ? [] : [{ id: 99, org_id: O(11), empresa: 'Accesos Uruguay', app: 'kliva', tipo: 'payment', estado: 'approved', monto: 120.78, moneda: 'USD', creado: iso(ahora - 6 * D) }]),
      admin_registro_ver: ({ o }) => registro.filter(r => !o || r.org_id === o),
      admin_anotar: a => { registro.unshift({ id: registro.length + 1, creado: iso(Date.now()), email: 'admin@ejemplo.uy', accion: a.accion, app: a.app, org_id: a.o, empresa: nombreDe(a.o), detalle: a.detalle }); return registro.length; },
      admin_cobro_ajustes: () => (COBRO2 ? { gracia_dias: gracia, avisos_dias: [1, 5, 10] } : null),
      admin_set_gracia: ({ dias }) => { gracia = dias; registro.unshift({ id: registro.length + 1, creado: iso(Date.now()), email: 'admin@ejemplo.uy', accion: 'Cambió los días de gracia antes de suspender', app: 'panel', detalle: { dias } }); return null; }
    } : {})
  };
  const TABLAS = { plans: [{ id: 'gratis', price_usd: 0 }, { id: 'pro', price_usd: 49 }, { id: 'empresa', price_usd: 98 }], kliva_licencias: kliva };
  const q = datos => { const p = Promise.resolve({ data: datos, error: null }); const c = { select: () => c, eq: () => c, order: () => c, neq: () => c, then: (a, b) => p.then(a, b) }; return c; };
  const sesion = () => (ls('mock.sesion') === 'no' ? null : { user: { email: ls('mock.sesion') === 'comun' ? 'tecnico@ejemplo.uy' : 'admin@ejemplo.uy' } });
  window.supabase = { createClient: () => ({
    auth: { getSession: async () => ({ data: { session: sesion() } }), signInWithPassword: async () => { localStorage.removeItem('mock.sesion'); return { error: null }; },
      signOut: async () => { localStorage.setItem('mock.sesion', 'no'); return {}; }, onAuthStateChange: () => ({ data: { subscription: { unsubscribe() {} } } }) },
    from: t => q(TABLAS[t] || []),
    rpc: async (n, a = {}) => { window.__rpcs.push([n, a]); await new Promise(r => setTimeout(r, 30)); const f = RPC[n]; const d = f ? f(a) : undefined;
      if (d && d.error) return { data: null, error: d.error };
      return d === undefined ? { data: null, error: { message: 'Could not find the function public.' + n, code: 'PGRST202' } } : { data: d, error: null }; }
  }) };
})();
