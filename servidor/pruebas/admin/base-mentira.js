// Base de mentira para probar el panel de administración (/admin/) sin servidor. Todo inventado: ninguna empresa real.
// localStorage 'mock.sesion' = 'no' → sin sesión (pide entrar) · 'comun' → cuenta que no es administradora.
// localStorage 'mock.sql' = '1' → como si admin-1912.sql estuviera aplicado (admin_empresas, admin_cobros, admin_registro_ver, admin_anotar, admin_cobro_ajustes, admin_set_gracia).
// localStorage 'mock.cobro2' = 'no' → como si cobro-2.0.sql no estuviera aplicado (no hay cobro_gracia ni cobro_ajustes).
// localStorage 'mock.ondi' = 'no' → la cuenta no está en ondi_super (ondi_super_panel da sin_permiso).
// localStorage 'mock.vigia' = 'caido' | 'bien' → existe auto_vigia_ver; si no, falta vigia-1612.sql.
// localStorage 'mock.vacio' = '1' → base sin empresas.
// localStorage 'mock.master' = '1' → como si master-1912.sql estuviera aplicado (master_flujo, master_empresa, master_entrada y el rescate).
// localStorage 'mock.mfa' = 'no' → la cuenta no tiene doble verificación (el panel solo ofrece activarla) · 'aal1' → la tiene y falta el código.
//   El código que sirve es 123456. Lo peligroso de master_* pide el código de hace menos de 5 minutos (como la base).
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
  // ── doble verificación (supabase-js auth.mfa) y master-1912.sql ──
  const ss = { get: k => sessionStorage.getItem(k), set: (k, v) => sessionStorage.setItem(k, v) };
  const MFA = ls('mock.mfa') || 'si', MASTER = ls('mock.master') === '1';
  const factor = () => (MFA !== 'no' || ss.get('mock.alta') === 'si' ? { id: 'f1', status: 'verified', factor_type: 'totp', created_at: iso(ahora - 30 * D), updated_at: iso(ahora - 30 * D) } : ss.get('mock.alta') ? { id: 'f1', status: 'unverified', factor_type: 'totp' } : null);
  const verificada = () => MFA === 'si' || ss.get('mock.verif') === '1';
  const reciente = () => Date.now() - (+ss.get('mock.codigoEn') || 0) < 5 * 60e3;
  const QR = 'data:image/svg+xml;utf-8,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 21 21"><path fill="#000" d="M0 0h7v7H0zM14 0h7v7h-7zM0 14h7v7H0zM9 2h2v2H9zM9 9h3v3H9zM15 10h2v4h-2zM10 15h4v2h-4zM18 16h3v3h-3z"/><path fill="#fff" d="M1 1h5v5H1zM15 1h5v5h-5zM1 15h5v5H1z"/><path fill="#000" d="M2 2h3v3H2zM16 2h3v3h-3zM2 16h3v3H2z"/></svg>');
  const mfa = {
    getAuthenticatorAssuranceLevel: async () => ({ data: { currentLevel: verificada() ? 'aal2' : 'aal1', nextLevel: factor()?.status === 'verified' ? 'aal2' : 'aal1' }, error: null }),
    listFactors: async () => { const f = factor(); return { data: { all: f ? [f] : [], totp: f ? [f] : [] }, error: null }; },
    enroll: async () => { ss.set('mock.alta', 'pendiente'); return { data: { id: 'f1', totp: { qr_code: QR, uri: 'otpauth://totp/Unity%20Tech:admin@ejemplo.uy?secret=JBSWY3DPEHPK3PXP&issuer=Unity%20Tech', secret: 'JBSWY3DPEHPK3PXP' } }, error: null }; },
    unenroll: async () => { sessionStorage.removeItem('mock.alta'); return { data: {}, error: null }; },
    challengeAndVerify: async ({ code }) => { await new Promise(r => setTimeout(r, 40)); if (code !== '123456') return { data: null, error: { message: 'Invalid TOTP code entered' } };
      if (ss.get('mock.alta')) ss.set('mock.alta', 'si'); ss.set('mock.verif', '1'); ss.set('mock.codigoEn', String(Date.now())); return { data: {}, error: null }; }
  };
  const FL = MASTER && !vacio ? {
    freno: false, solo_unitytech: true,
    buzon: { pendientes: 3, tomadas: 0, hechas: 14, ignoradas: 5, errores: 1, mal: [
      { id: 501, org: O(4), empresa: 'Redes Costa Azul', app: 'ondi', tipo: 'ondi.equipo.caido', estado: 'error', creado: iso(ahora - 50 * 60e3), proximo: iso(ahora - 40 * 60e3), intentos: 4, detalle: 'la base no contestó a tiempo', motivo: 'error' },
      { id: 502, org: O(2), empresa: 'Barraca Norte', app: 'ondi', tipo: 'ondi.equipo.volvio', estado: 'pendiente', creado: iso(ahora - 9 * 60e3), proximo: iso(ahora - 6 * 60e3), intentos: 0, detalle: null, motivo: 'espera' }] },
    girvo: { motor: { visto: iso(ahora - 20e3), version: '0.9' }, esperando: 2, corriendo: 0, mal: [
      { id: 7001, org: O(4), empresa: 'Redes Costa Azul', flujo: 'Avisar a la guardia', paso: 'Mandar WhatsApp', estado: 'error', creado: iso(ahora - 2 * H), detalle: 'La conexión de WhatsApp de la empresa está desconectada (código 401)', motivo: 'error' }],
      flujos: [{ id: 'fl1', org: O(4), empresa: 'Redes Costa Azul', nombre: 'Avisar a la guardia', prendido: true, errores: 2, ultima: iso(ahora - 2 * H) },
        { id: 'fl2', org: O(1), empresa: 'Instalaciones Demo', nombre: 'Bandeja de WhatsApp', prendido: true, errores: 0, ultima: iso(ahora - 6 * 60e3) },
        { id: 'fl3', org: O(2), empresa: 'Barraca Norte', nombre: 'Recordatorio de visitas', prendido: false, errores: 0, ultima: iso(ahora - 5 * D) }] },
    entradas: [{ org: O(1), empresa: 'Instalaciones Demo', canal: 'whatsapp', ultima: iso(ahora - 11 * 60e3), hoy: 6 }, { org: O(1), empresa: 'Instalaciones Demo', canal: 'correo', ultima: iso(ahora - 2 * H), hoy: 2 },
      { org: O(4), empresa: 'Redes Costa Azul', canal: 'whatsapp', ultima: iso(ahora - 3 * D), hoy: 0 }],
    cobros: [{ id: 1, org: O(2), empresa: 'Barraca Norte', app: 'olumi', tipo: 'payment', estado: 'approved', monto: 59.78, moneda: 'USD', creado: iso(ahora - 5 * H) },
      { id: 2, org: O(3), empresa: 'Seguridad del Sur', app: 'olumi', tipo: 'payment', estado: 'rejected', monto: 59.78, moneda: 'USD', creado: iso(ahora - 20 * H) },
      { id: 3, org: O(11), empresa: 'Accesos Uruguay', app: 'kliva', tipo: 'licencia', estado: 'ok', monto: null, moneda: null, creado: iso(ahora - 2 * D) }],
    ondi: { alertas: [{ org: O(4), empresa: 'Redes Costa Azul', n: 3, desde: iso(ahora - 3 * H), sin_ticket: 1 }, { org: O(2), empresa: 'Barraca Norte', n: 1, desde: iso(ahora - 40 * 60e3), sin_ticket: 1 }],
      integradores: [{ id: 'i1', org: O(4), empresa: 'Redes Costa Azul', sitio: 'Oficinas Centro', visto: iso(ahora - 3 * H), version: '1.5.2', reporte: {} },
        { id: 'i2', org: O(2), empresa: 'Barraca Norte', sitio: 'Parque Industrial Oeste', visto: iso(ahora - 2 * 60e3), version: '1.5.2', reporte: {} }],
      revision: [{ nombre: 'ondi-revisar', activa: true, bien: iso(ahora - 3 * 60e3), ultimo: 'succeeded' }, { nombre: 'ondi-integradores', activa: true, bien: iso(ahora - 3 * 60e3), ultimo: 'succeeded' }] },
    kliva: [{ id: 'k1', org: O(11), cliente: 'Accesos Uruguay', plan: 'pro', equipos: 15, hasta: iso(ahora + 24 * D), visto: iso(ahora - 2 * H) },
      { id: 'k2', org: O(12), cliente: 'Frigorífico Ejemplo', plan: 'basico', equipos: 5, hasta: iso(ahora - 3 * D), visto: iso(ahora - 9 * D) }, { id: 'k3', org: null, cliente: 'Edificio Torre Sur', plan: 'empresa', equipos: 40, hasta: iso(ahora + 5 * D), visto: null }],
    tareas: [{ nombre: 'cobro-avisos', estado: 'failed', detalle: 'connection refused', cuando: iso(ahora - 5 * H) }],
    llamadas: { fallas: 2, total: 288, ultima_falla: iso(ahora - 5 * H) },
    sincro: [{ org: O(2), empresa: 'Barraca Norte', activa: true, actualizado: iso(ahora - 4 * D), pendientes: 1, errores: 0, ultima: iso(ahora - 50 * 60e3) },
      { org: O(4), empresa: 'Redes Costa Azul', activa: true, actualizado: iso(ahora - 6 * D), pendientes: 0, errores: 1, ultima: iso(ahora - 3 * H) },
      { org: O(9), empresa: 'Electro Martínez', activa: false }, { org: O(10), empresa: 'Cámaras Pando', activa: false }, { org: O(11), empresa: 'Accesos Uruguay', activa: false }]
  } : { freno: false, solo_unitytech: true, buzon: { pendientes: 0, tomadas: 0, hechas: 0, ignoradas: 0, errores: 0, mal: [] }, girvo: { motor: { visto: iso(ahora - 20e3) }, esperando: 0, corriendo: 0, mal: [], flujos: [] }, entradas: [], cobros: [], ondi: { alertas: [], integradores: [], revision: [] }, kliva: [], tareas: [], llamadas: { fallas: 0, total: 0 }, sincro: [] };
  const anotarM = (accion, app, o, detalle = {}) => registro.unshift({ id: registro.length + 1, creado: iso(Date.now()), email: 'admin@ejemplo.uy', accion, app, org_id: o, empresa: nombreDe(o), detalle, ip: '203.0.113.7', equipo: navigator.userAgent, con_codigo: true });
  const fuerte = f => a => (reciente() ? f(a) : { error: { message: 'pedir_codigo', code: 'P0001' } });
  const linea = o => { const L = [], m = t => iso(ahora - t), e = FL.sincro.find(x => x.org === o);
    L.push({ c: m(4 * 60e3), app: 'cuenta', que: 'Entró it@' + (nombreDe(o) || 'empresa').split(' ')[0].toLowerCase() + '.uy', det: 'Mozilla/5.0 (Windows NT 10.0) Chrome/131.0 Safari/537.36' },
      { c: m(40 * 60e3), app: 'ondi', que: 'Se cayó Cámara portón 2', det: 'Oficinas Centro · 10.0.0.23', tono: 'mal' }, { c: m(25 * 60e3), app: 'ondi', que: 'Volvió Cámara portón 2', det: 'Oficinas Centro', tono: 'ok' },
      { c: m(50 * 60e3), app: 'sincro', que: 'La Sincronía no pudo con «ondi.equipo.caido»', det: 'la base no contestó a tiempo', tono: 'mal', reintentar: { tipo: 'buzon', id: 501 } },
      { c: m(2 * H), app: 'girvo', que: 'Girvo · Avisar a la guardia: falló en «Mandar WhatsApp»', det: '3 pasos', tono: 'mal' }, { c: m(2 * H + 60e3), app: 'girvo', que: 'Girvo · trabajo con error: Mandar WhatsApp', det: 'La conexión de WhatsApp de la empresa está desconectada', tono: 'mal', reintentar: { tipo: 'girvo', id: 7001 } },
      { c: m(3 * H), app: 'olumi', que: 'Ticket T-0131 · Ondi', det: 'Equipo caído: NVR planta baja · Oficinas Centro' }, { c: m(5 * H), app: 'olumi', que: 'Entró un WhatsApp a la bandeja', det: 'falla' },
      { c: m(26 * H), app: 'olumi', que: 'Mercado Pago: payment', det: 'approved · 119.56 USD', tono: 'ok' }, { c: m(30 * H), app: 'panel', que: 'Cambió el plan de Ondi', det: 'admin@ejemplo.uy' },
      { c: m(3 * D), app: 'olumi', que: 'Error en la app (4×)', det: 'No se pudo leer el plano', tono: 'aviso' });
    return { dias: 7, linea: L.sort((a, b) => Date.parse(b.c) - Date.parse(a.c)), sincro: { activa: !!e?.activa }, flujos: FL.girvo.flujos.filter(f => f.org === o).map(f => ({ id: f.id, nombre: f.nombre, prendido: f.prendido })),
      integradores: FL.ondi.integradores.filter(i => i.org === o).map(i => ({ sitio: i.sitio, visto: i.visto, version: i.version })) }; };
  const MRPC = !MASTER ? {} : {
    master_entrada: () => { if (!registro.some(r => r.accion === 'Entró al panel' && r.sesion === 'esta')) { anotarM('Entró al panel', 'panel', null); registro[0].sesion = 'esta'; return { nueva: true, aviso: true }; } return { nueva: false }; },
    master_flujo: () => JSON.parse(JSON.stringify(FL)),
    master_empresa: ({ o }) => { if (!registro.some(r => r.org_id === o && r.accion.startsWith('Miró'))) anotarM('Miró lo que le pasó a la empresa', 'panel', o, { dias: 7 }); return linea(o); },
    master_reintentar: fuerte(({ tipo, id }) => { const L = tipo === 'buzon' ? FL.buzon.mal : FL.girvo.mal, i = L.findIndex(x => x.id === id), x = L.splice(i, 1)[0]; if (tipo === 'buzon') FL.buzon.errores = FL.buzon.mal.filter(y => y.motivo === 'error').length; anotarM(tipo === 'buzon' ? 'Reintentó una nota de la Sincronía' : 'Reintentó un trabajo de Girvo', tipo === 'buzon' ? 'sincro' : 'girvo', x?.org, { id }); return true; }),
    master_reintentar_todo: fuerte(({ tipo }) => { const L = tipo === 'buzon' ? FL.buzon.mal : FL.girvo.mal, n = L.length; L.length = 0; anotarM('Reintentó todo lo trancado ' + (tipo === 'buzon' ? 'de la Sincronía' : 'de Girvo'), tipo === 'buzon' ? 'sincro' : 'girvo', null, { cuantos: n }); return n; }),
    master_sincro: fuerte(({ o, activa }) => { FL.sincro.find(x => x.org === o).activa = activa; anotarM(activa ? 'Prendió la Sincronía' : 'Pausó la Sincronía', 'sincro', o); return activa; }),
    master_freno: fuerte(({ si }) => { FL.freno = si; anotarM(si ? 'Frenó la Sincronía de todas las empresas' : 'Soltó el freno de la Sincronía', 'sincro', null); return si; }),
    master_sincro_quien: fuerte(({ solo_unitytech }) => { FL.solo_unitytech = solo_unitytech; anotarM(solo_unitytech ? 'La Sincronía la prende solo Unity Tech' : 'La Sincronía la puede prender el dueño de la empresa', 'sincro', null); return solo_unitytech; }),
    master_girvo: fuerte(({ flujo, prender }) => { const f = FL.girvo.flujos.find(x => x.id === flujo); f.prendido = prender; anotarM(prender ? 'Prendió un flujo de Girvo' : 'Pausó un flujo de Girvo', 'girvo', f.org, { flujo: f.nombre }); return prender; }),
    master_peligro: fuerte(a => { anotarM(a.accion, a.app, a.o, a.detalle); return registro.length; })
  };
  const nombreDe = o => orgs.find(x => x.id === o)?.name;
  const RPC = {
    is_platform_admin: () => ls('mock.sesion') !== 'comun',
    ...MRPC,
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
    auth: { mfa, getSession: async () => ({ data: { session: sesion() } }), signInWithPassword: async () => { localStorage.removeItem('mock.sesion'); return { error: null }; },
      signOut: async () => { localStorage.setItem('mock.sesion', 'no'); return {}; }, onAuthStateChange: () => ({ data: { subscription: { unsubscribe() {} } } }) },
    from: t => q(TABLAS[t] || []),
    rpc: async (n, a = {}) => { window.__rpcs.push([n, a]); await new Promise(r => setTimeout(r, 30)); const f = RPC[n]; const d = f ? f(a) : undefined;
      if (d && d.error) return { data: null, error: d.error };
      return d === undefined ? { data: null, error: { message: 'Could not find the function public.' + n, code: 'PGRST202' } } : { data: d, error: null }; }
  }) };
})();
