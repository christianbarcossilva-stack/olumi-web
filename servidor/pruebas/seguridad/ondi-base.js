// Base simulada mínima para abrir Ondi beta con una instaladora inventada (sin tocar la base de verdad). La parte de cuentas la pone cuentas-falsas.js.
var supabase = (function () {
  const LS = localStorage, USERS = { 'u-owner': ['owner', 'Ana Rivas', 'ana@demo.uy'], 'u-tec': ['tecnico', 'Marcos Silva', 'marcos@demo.uy'], 'u-enc': ['encargado', 'Laura Méndez', 'laura@demo.uy'] };
  const me = () => LS.getItem('fake.user') || 'u-owner', ORG = 'o-demo';
  const tablas = () => { try { return JSON.parse(LS.getItem('fake.ondi')) || {}; } catch (e) { return {}; } }, guardar = t => LS.setItem('fake.ondi', JSON.stringify(t));
  const R = x => { const p = Promise.resolve(x); p.range = () => p; return p; };
  function Q(tabla) { const f = { eq: [], op: 'sel' }, b = {
      select() { return b; }, eq(k, v) { f.eq.push([k, v]); return b; }, order() { return b; }, limit() { return b; }, in() { return b; }, neq() { return b; }, gte() { return b; }, lte() { return b; }, is() { return b; }, or() { return b; }, not() { return b; },
      maybeSingle() { f.uno = true; return b; }, single() { f.uno = true; return b; }, range() { return b; },
      upsert(r) { f.op = 'up'; f.row = r; return b; }, insert(r) { f.op = 'up'; f.row = r; return b; }, update(r) { f.op = 'upd'; f.row = r; return b; }, delete() { f.op = 'del'; return b; },
      then(ok, no) { const t = tablas(), L = t[tabla] || (tabla === 'orgs' ? [{ id: ORG, name: 'Instaladora Demo', plan: 'pro', join_code: 'ABC123' }] : tabla === 'members' ? Object.entries(USERS).map(([id, [role, n, e]]) => ({ org_id: ORG, user_id: id, role, display_name: n, email: e })) : []);
        let out = L.filter(r => f.eq.every(([k, v]) => r[k] === v));
        if (f.op === 'up') { const r = { ...f.row }; t[tabla] = L.filter(x => !(tabla === 'ondi_ajustes' && x.org_id === r.org_id)).concat([r]); guardar(t); out = [r]; }
        return Promise.resolve({ data: f.uno ? out[0] || null : out, error: null, status: 200 }).then(ok, no); } }; return b; }
  return { createClient() { return {
    auth: { storageKey: 'sb-fake-auth', getSession: async () => ({ data: { session: null } }), onAuthStateChange() { return { data: { subscription: { unsubscribe() {} } } }; } },
    from: Q,
    rpc(n) { const [rol, nom] = USERS[me()];
      if (n === 'ondi_mis_empresas') return R({ data: [{ org_id: ORG, role: rol, name: 'Instaladora Demo', plan: 'pro', activo: true, soporte: false }], error: null });
      if (n === 'ondi_equipo') return R({ data: Object.entries(USERS).map(([id, [role, n2, e]]) => ({ user_id: id, role, display_name: n2, email: e })), error: null });
      if (n === 'ondi_soy_super') return R({ data: false, error: null });
      return R({ data: n.startsWith('ondi_mis') || n === 'ondi_claves' ? [] : null, error: null }); },
    functions: { invoke: async () => ({ data: { quitados: 1 }, error: null }) },
    channel() { const c = { on() { return c; }, subscribe() { return c; } }; return c; }, removeChannel() {},
    storage: { from() { return { createSignedUrl: async () => ({ data: null }), upload: async () => ({ data: null }) }; } } }; } };
})();
