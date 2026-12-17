// Base simulada de Supabase para probar Olumi beta sin tocar la base de verdad (datos inventados).
// Guarda todo en localStorage (fake.docs / fake.user), así se puede cambiar de rol recargando.
var supabase = (function () {
  const ORG = 'org-demo', LS = window.localStorage;
  const pad = n => String(n).padStart(2, '0'), d0 = new Date(), iso = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const hoy = iso(d0), ayer = iso(new Date(Date.now() - 864e5)), man = iso(new Date(Date.now() + 864e5));
  const hm = m => { const t = new Date(Date.now() + m * 60000); return pad(t.getHours()) + ':' + pad(t.getMinutes()); };
  const USERS = {
    'u-owner': ['owner', 'Ana Rivas', 'ana@demo.uy'], 'u-enc': ['encargado', 'Laura Méndez', 'laura@demo.uy'],
    'u-tec': ['tecnico', 'Marcos Silva', 'marcos@demo.uy'], 'u-tec2': ['tecnico', 'Matías Pintos', 'matias@demo.uy'],
    'u-sub': ['subcontratista', 'Diego Pereira', 'diego@fibrasur.uy'], 'u-sub2': ['subcontratista', 'Nicolás Rodríguez', 'nico@fibrasur.uy'],
    'u-sub3': ['subcontratista', 'Pablo Gómez', 'pablo@redesgomez.uy'], 'u-adm': ['administracion', 'Lucía Ferrer', 'lucia@demo.uy'], 'u-cli': ['cliente', 'Carla Núñez', 'carla@ejemplo.uy']
  };
  function seed() {
    const now = Date.now(), D = {};
    const put = (c, id, x) => { (D[c] = D[c] || {})[id] = x; };
    put('config', 'empresa', { nombre: 'Instalaciones Demo', setupDone: true, rubros: ['cctv', 'fibra', 'cableado', 'accesos'] });
    [['c1', 'Parque Norte', 'Ruta 1 km 24', '099 111 222'], ['c2', 'Lácteos del Sur SA', 'Av. Italia 3200', '098 333 444'], ['c3', 'Clínica Prado', 'Bulevar Artigas 1100', '094 555 666'], ['c4', 'Depósito Cerro', 'Camino Cibils 5000', '091 777 888']]
      .forEach(([id, n, dir, tel]) => put('clientes', id, { nombre: n, direccion: dir, departamento: 'Montevideo', telefono: tel, creado: now - 9e8 }));
    put('proyectos', 'p1', { nombre: 'Fibra Parque Norte etapa 2', clienteId: 'c1', estado: 'en_curso', etapas: [{ id: 'rep', nombre: 'Replanteo' }, { id: 'can', nombre: 'Canalización y cableado' }], creado: now - 5e8 });
    put('tareas', 'ta1', { proyectoId: 'p1', etapaId: 'can', titulo: 'Tendido troncal 48 hilos galpón 3', estado: 'pendiente', fecha: hoy, asignados: ['u-sub'], creado: now - 4e8 });
    put('tareas', 'ta2', { proyectoId: 'p1', etapaId: 'rep', titulo: 'Replanteo de cámaras perimetrales', estado: 'hecha', fecha: ayer, asignados: ['u-tec'], creado: now - 4e8 });
    put('cuadrillas', 'cu1', { nombre: 'Cuadrilla fibra', liderId: 'u-tec', miembros: ['u-tec', 'u-tec2'], creado: now - 9e8 });
    let n = 100; const tk = (id, cli, tit, tipo, est, extra) => put('tickets', id, { numero: 'TK-' + (++n), clienteId: cli, titulo: tit, tipo, estado: est, origen: 'WhatsApp', creado: now - 864e5 * (n % 4) - 3600e3, ...extra });
    tk('t1', 'c2', 'Cámara del portón sin imagen', 'emergencia', 'nuevo');
    tk('t2', 'c3', 'Agregar 2 puntos de red en recepción', 'instalacion', 'agendado');
    tk('t3', 'c1', 'Fusión de fibra cortada en galpón 3', 'reclamo', 'en_curso');
    tk('t4', 'c4', 'Lectora de la barrera no abre', 'emergencia', 'nuevo');
    tk('t5', 'c2', 'Mantenimiento trimestral CCTV', 'mantenimiento', 'resuelto', { resueltoEn: now - 3600e3 });
    const tj = (id, x) => put('trabajos', id, { estado: 'programado', fecha: hoy, duracion: 2, fotos: [], planos: [], creado: now - 864e5, ...x });
    tj('j1', { titulo: 'Puntos de red recepción', clienteId: 'c3', ticketId: 't2', hora: hm(-90), tecnicos: ['u-tec'] });
    tj('j2', { titulo: 'Fusión de fibra galpón 3', clienteId: 'c1', ticketId: 't3', hora: hm(-150), tecnicos: ['u-tec2'], estado: 'en_curso', llegada: hm(-140) });
    tj('j3', { titulo: 'Mantenimiento trimestral CCTV', clienteId: 'c2', ticketId: 't5', hora: '08:00', fecha: hoy, tecnicos: ['u-tec'], estado: 'terminado', llegada: '08:05', salida: '10:10' });
    tj('j4', { titulo: 'Revisión lectora barrera', clienteId: 'c4', hora: hm(120), tecnicos: ['u-tec', 'u-tec2'] });
    tj('j5', { titulo: 'Cableado oficina nueva', clienteId: 'c3', fecha: man, hora: '09:00', tecnicos: ['u-tec'] });
    Object.entries(USERS).forEach(([id, [r, nm]]) => { if (r !== 'owner') put('tecnicos', id, { nombre: nm, completada: true }); });
    const docs = []; Object.entries(D).forEach(([col, o]) => Object.entries(o).forEach(([id, data]) => docs.push({ org_id: ORG, col, id, data })));
    return docs;
  }
  const load = () => { try { return JSON.parse(LS.getItem('fake.docs') || 'null'); } catch (e) { return null; } };
  let DOCS = load(); if (!DOCS) { DOCS = seed(); try { LS.setItem('fake.docs', JSON.stringify(DOCS)); } catch (e) {} }
  const save = () => { try { LS.setItem('fake.docs', JSON.stringify(DOCS)); } catch (e) {} };
  const me = () => LS.getItem('fake.user') || 'u-owner';
  const members = () => Object.entries(USERS).map(([id, [role, n, e]]) => ({ org_id: ORG, user_id: id, role, display_name: n, email: e, created_at: '2026-01-01', client_id: role === 'cliente' ? 'c2' : null, orgs: { name: 'Instalaciones Demo', join_code: 'ABC123' } }));
  const session = () => ({ access_token: 'x.' + btoa(JSON.stringify({ aal: 'aal1' })) + '.y', refresh_token: 'r', user: { id: me(), email: USERS[me()][2], factors: [] } });
  try { LS.setItem('sb-fake-auth', JSON.stringify(session())); } catch (e) {}
  const CH = []; const emitRT = (ev, row) => CH.forEach(c => (c.h[ev] || []).forEach(f => { try { f(ev === 'DELETE' ? { old: row } : { new: row }); } catch (e) {} }));
  const NET = () => window.__lento ? new Promise(() => {}) : !navigator.onLine ? Promise.resolve({ data: null, error: { message: 'TypeError: Failed to fetch' }, status: 0 }) : null;
  const LOG = x => { try { const l = JSON.parse(LS.getItem('fake.log') || '[]'); l.push({ ...x, at: Date.now() }); LS.setItem('fake.log', JSON.stringify(l)); } catch (e) {} };
  window.__fake = { docs: () => DOCS, get: (c, i) => (DOCS.find(x => x.col === c && x.id === i) || {}).data, srv(c, i, f) { const r = DOCS.find(x => x.col === c && x.id === i); if (r) { r.data = f(r.data); save(); } }, log: () => JSON.parse(LS.getItem('fake.log') || '[]') };
  function Q(table) {
    const f = { eq: [], op: 'select', row: null };
    const run = () => {
      if (table === 'docs') {
        if (f.op === 'upsert') { const r = f.row, i = DOCS.findIndex(x => x.col === r.col && x.id === r.id); const nr = { org_id: r.org_id, col: r.col, id: r.id, data: r.data }; if (i >= 0) DOCS[i] = nr; else DOCS.push(nr); save(); LOG({ op: 'set', col: r.col, id: r.id, updated_at: r.updated_at }); window.__writes = (window.__writes || 0) + 1; return { data: null, error: null, status: 201 }; }
        if (f.op === 'delete') { const m = f.match; LOG({ op: 'del', col: m.col, id: m.id }); DOCS = DOCS.filter(x => !(x.col === m.col && x.id === m.id)); save(); return { data: null, error: null, status: 204 }; }
        let l = DOCS.filter(x => f.eq.every(([k, v]) => x[k] === v)); if (f.range) l = l.slice(f.range[0], f.range[1] + 1); return { data: f.single ? (l[0] || null) : l, error: null, status: 200 };
      }
      if (table === 'members') { let l = members().filter(x => f.eq.every(([k, v]) => x[k] === v)); return { data: f.single ? (l[0] || null) : l, error: null, status: 200 }; }
      if (table === 'orgs') return { data: [{ id: ORG, name: 'Instalaciones Demo', join_code: 'ABC123' }], error: null };
      return { data: f.single ? null : [], error: null, status: 200 };
    };
    const b = {
      select() { return b; }, eq(k, v) { f.eq.push([k, v]); return b; }, order() { return b; }, limit() { return b; }, in() { return b; }, neq() { return b; }, gte() { return b; }, lte() { return b; }, is() { return b; },
      range(a, z) { f.range = [a, z]; return b; }, maybeSingle() { f.single = true; return b; }, single() { f.single = true; return b; },
      upsert(r) { f.op = 'upsert'; f.row = r; return b; }, insert(r) { f.op = table === 'docs' ? 'upsert' : 'x'; f.row = r; return b; }, update() { f.op = 'x'; return b; },
      delete() { f.op = 'delete'; return b; }, match(m) { f.match = m; return b; },
      then(ok, no) { const go = () => NET() || Promise.resolve(run()), d = window.__demora; return (d ? new Promise(r => setTimeout(r, d)).then(go) : go()).then(ok, no); }
    };
    return b;
  }
  const RPC = { claim_invites: 0, is_platform_admin: false, list_invites: [], org_plan_info: null, cobro_estado: null, soporte_estado: null };
  const blobs = {}, ph = 'data:image/svg+xml;utf8,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="400" height="300"><rect width="400" height="300" fill="#3a3d45"/><circle cx="200" cy="150" r="60" fill="#FF7A1A"/></svg>');
  const urlOf = p => blobs[p] || ph;
  return {
    createClient() {
      return {
        auth: {
          storageKey: 'sb-fake-auth',
          getSession: async () => ({ data: { session: session() }, error: null }), getUser: async () => ({ data: { user: session().user }, error: null }),
          refreshSession: async () => ({ data: { session: session() }, error: null }), onAuthStateChange() { return { data: { subscription: { unsubscribe() {} } } }; },
          signOut: async () => ({ error: null }), updateUser: async () => ({ data: {}, error: null }), signInWithPassword: async () => ({ data: { session: session() }, error: null }),
          signUp: async () => ({ data: {}, error: null }), resetPasswordForEmail: async () => ({ data: {}, error: null }),
          mfa: { getAuthenticatorAssuranceLevel: async () => ({ data: { currentLevel: 'aal1', nextLevel: 'aal1' }, error: null }), listFactors: async () => ({ data: { all: [] }, error: null }) }
        },
        from: Q,
        rpc(n, a) { const nn = NET(); if (nn) { nn.range = () => nn; return nn; } let r = { data: n in RPC ? RPC[n] : null, error: null };
          // portal del cliente: ve solo lo suyo (cliente c2)
          if (n === 'portal_docs') r = { data: DOCS.filter(x => (x.col === 'config' && x.id === 'empresa') || (x.col === 'clientes' && x.id === 'c2') || (['tickets', 'trabajos', 'proyectos', 'facturas', 'equipos'].includes(x.col) && x.data.clienteId === 'c2') || (x.col === 'presupuestos' && x.data.clienteId === 'c2' && x.data.estado !== 'borrador')).map(x => ({ col: x.col, id: x.id, data: x.data })), error: null };
          if (n === 'my_portal_perm') r = { data: !(a && a.k === 'admin'), error: null };
          if (n === 'portal_staff') r = { data: [], error: null }; const p = Promise.resolve(r); p.range = () => p; return p; },
        storage: { from() { return {
          async upload(p, b, o) { if (window.__demora) await new Promise(r => setTimeout(r, window.__demora)); const n = NET(); if (n) return n; if (o && o.upsert) return { data: null, error: { message: 'new row violates row-level security policy', statusCode: '403', status: 400 } }; if (blobs[p] || (JSON.parse(LS.getItem('fake.files') || '[]')).includes(p)) return { data: null, error: { message: 'The resource already exists', statusCode: '409', status: 400 } }; LOG({ op: 'up', path: p, size: b.size }); try { const fl = JSON.parse(LS.getItem('fake.files') || '[]'); fl.push(p); LS.setItem('fake.files', JSON.stringify(fl)); } catch (e) {} try { blobs[p] = URL.createObjectURL(b); } catch (e) {} return { data: { path: p }, error: null }; },
          async createSignedUrl(p) { return { data: { signedUrl: urlOf(p) }, error: null }; },
          async createSignedUrls(l) { const n = NET(); if (n) return n; return { data: l.map(p => ({ path: p, signedUrl: urlOf(p) })), error: null }; },
          async remove() { return { data: [], error: null }; } }; } },
        functions: { invoke: async (name, o) => window.__fn ? window.__fn(name, o && o.body) : ({ data: null, error: { message: 'simulado', context: { status: 404, json: async () => ({}) } } }) },
        channel() { const c = { h: {}, on(t, o, fn) { (c.h[o.event] = c.h[o.event] || []).push(fn); return c; }, subscribe(cb) { CH.push(c); cb && setTimeout(() => cb('SUBSCRIBED')); return c; } }; return c; },
        removeChannel(c) { const i = CH.indexOf(c); if (i >= 0) CH.splice(i, 1); }
      };
    }
  };
})();
