// Cuentas simuladas para probar la seguridad (Olumi y Ondi beta) sin tocar la base de verdad: va DESPUÉS de una base simulada
// (servidor/pruebas/idiomas/base-simulada.js para Olumi; la de ondi.js para Ondi) y le cambia la parte de cuentas por una que entiende
// doble verificación (el código bueno es 123456), sesiones abiertas, códigos de rescate y cerrar sesión. Todo inventado; queda en localStorage (fake.seg).
(function () {
  const LS = localStorage, K = 'fake.seg', N = Date.now();
  const ini = () => ({ firmado: true, aal: 'aal1', factores: [], codigos: [], fallas: 0, salidas: [], falta: false,
    sesiones: [
      { id: 's-esta', creada: new Date(N - 2 * 864e5).toISOString(), usada: new Date().toISOString(), equipo: navigator.userAgent, ip: '190.64.10.21', actual: true, nuevo: false },
      { id: 's-tel', creada: new Date(N - 30 * 864e5).toISOString(), usada: new Date(N - 3 * 3600e3).toISOString(), equipo: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 Safari/604.1', ip: '200.40.33.7', actual: false, nuevo: false },
      { id: 's-win', creada: new Date(N - 40 * 60e3).toISOString(), usada: new Date(N - 25 * 60e3).toISOString(), equipo: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/131.0.0.0 Safari/537.36', ip: '181.92.4.150', actual: false, nuevo: true }] });
  const st = () => { try { return JSON.parse(LS.getItem(K)) || ini(); } catch (e) { return ini(); } }, guardar = s => LS.setItem(K, JSON.stringify(s));
  if (!LS.getItem(K)) guardar(st());
  window.__seg = { st, guardar, poner: o => guardar({ ...st(), ...o }), reset: () => LS.removeItem(K) };
  const b64 = o => btoa(JSON.stringify(o)).replace(/=+$/, '').replace(/\+/g, '-').replace(/\//g, '_');
  const QR = 'data:image/svg+xml;utf8,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 29 29" shape-rendering="crispEdges"><rect width="29" height="29" fill="#fff"/>'
    + Array.from({ length: 29 * 29 }, (_, i) => { const x = i % 29, y = (i / 29) | 0, f = (a, b) => x >= a && x < a + 7 && y >= b && y < b + 7, r = (a, b) => (Math.max(Math.abs(x - a - 3), Math.abs(y - b - 3)) % 2 === 0 || Math.max(Math.abs(x - a - 3), Math.abs(y - b - 3)) === 0);
      const on = f(0, 0) ? r(0, 0) : f(22, 0) ? r(22, 0) : f(0, 22) ? r(0, 22) : ((x * 7 + y * 13 + x * y) % 5 < 2); return on ? `<rect x="${x}" y="${y}" width="1" height="1"/>` : ''; }).join('') + '</svg>');
  const orig = supabase.createClient;
  supabase.createClient = function () {
    const c = orig.apply(this, arguments), uid = () => LS.getItem('fake.user') || 'u-owner';
    const ses = () => { const s = st(); if (!s.firmado) return null; const v = s.factores.filter(f => f.status === 'verified');
      return { access_token: b64({ alg: 'HS256' }) + '.' + b64({ sub: uid(), aal: s.aal, session_id: 's-esta', exp: Math.floor(Date.now() / 1000) + 3600 }) + '.x', refresh_token: 'r', expires_at: Math.floor(Date.now() / 1000) + 3600,
        user: { id: uid(), email: 'ana@demo.uy', user_metadata: { name: 'Ana Rivas' }, factors: v } }; };
    const sinSesion = () => ({ message: 'Auth session missing!', name: 'AuthSessionMissingError', status: 400 });
    const subs = [];
    Object.assign(c.auth, {
      getSession: async () => ({ data: { session: ses() }, error: null }),
      getUser: async () => { const s = ses(); return { data: { user: s && s.user }, error: s ? null : sinSesion() }; },
      refreshSession: async () => ({ data: { session: ses() }, error: ses() ? null : sinSesion() }),
      onAuthStateChange(fn) { subs.push(fn); return { data: { subscription: { unsubscribe() {} } } }; },
      signInWithPassword: async () => { const s = st(); s.firmado = true; s.aal = 'aal1'; guardar(s); return { data: { session: ses() }, error: null }; },
      signOut: async (o = {}) => { const s = st(); s.salidas.push(o.scope || 'global'); if (o.scope === 'others') s.sesiones = s.sesiones.filter(x => x.actual); else s.firmado = false; guardar(s);
        if (o.scope !== 'others') subs.forEach(f => { try { f('SIGNED_OUT', null); } catch (e) {} }); return { error: null }; },
      mfa: {
        listFactors: async () => { const f = st().factores; return { data: { all: f, totp: f }, error: null }; },
        getAuthenticatorAssuranceLevel: async () => { const s = st(); return { data: { currentLevel: s.aal, nextLevel: s.factores.some(f => f.status === 'verified') ? 'aal2' : 'aal1' }, error: null }; },
        enroll: async () => { const s = st(), id = 'f-' + Date.now(); s.factores.push({ id, status: 'unverified', factor_type: 'totp', created_at: new Date().toISOString() }); guardar(s);
          return { data: { id, totp: { qr_code: QR, secret: 'JBSWY3DPEHPK3PXPJBSWY3DPEHPK3PXP', uri: 'otpauth://totp/Unity%20Tech:ana@demo.uy?secret=JBSWY3DPEHPK3PXP&issuer=Unity%20Tech' } }, error: null }; },
        challengeAndVerify: async ({ factorId, code }) => { const s = st(), f = s.factores.find(x => x.id === factorId); if (!f || code !== '123456') return { data: null, error: { message: 'Invalid TOTP code entered', status: 422 } };
          f.status = 'verified'; f.updated_at = new Date().toISOString(); s.aal = 'aal2'; guardar(s); return { data: {}, error: null }; },
        unenroll: async ({ factorId }) => { const s = st(), f = s.factores.find(x => x.id === factorId); if (f && f.status === 'verified' && s.aal !== 'aal2') return { data: null, error: { message: 'AAL2 required', code: 'insufficient_aal' } };
          s.factores = s.factores.filter(x => x.id !== factorId); guardar(s); return { data: {}, error: null }; }
      }
    });
    const rpc0 = c.rpc.bind(c), falta = { message: 'Could not find the function public.x without parameters in the schema cache', code: 'PGRST202' }, R = x => { const p = Promise.resolve(x); p.range = () => p; return p; };
    c.rpc = (n, a) => {
      const s = st();
      if (['mis_sesiones', 'cerrar_sesion', 'mfa_rescate_crear', 'mfa_rescate_estado', 'mfa_rescate_usar'].includes(n) && s.falta) return R({ data: null, error: falta, status: 404 });
      if (n === 'mis_sesiones') return R({ data: s.sesiones, error: null });
      if (n === 'cerrar_sesion') { const h = s.sesiones.some(x => x.id === a.s && !x.actual); s.sesiones = s.sesiones.filter(x => x.id !== a.s || x.actual); guardar(s); return R({ data: h, error: null }); }
      if (n === 'mfa_rescate_crear') { if (s.aal !== 'aal2') return R({ data: null, error: { message: 'mfa_aal2' } });
        s.codigos = ['4k7mq-x2r9h', 'bd3wz-8n6tc', 'p0yh5-qa2fm', '7rjke-c4v1s', 'x9m2n-td8gw', 'h6q3p-z5bya', 'n1wfx-7kr4e', 'aj8tc-3mdq9', 'v2s6h-g0wnk', 'e5zp7-yb3rx']; guardar(s); return R({ data: s.codigos, error: null }); }
      if (n === 'mfa_rescate_estado') return R({ data: s.factores.some(f => f.status === 'verified') ? { quedan: s.codigos.length, creado: new Date().toISOString() } : null, error: null });
      if (n === 'mfa_rescate_usar') { const x = String(a.codigo || '').toLowerCase().replace(/[^0-9a-z]/g, ''), i = s.codigos.findIndex(k => k.replace('-', '') === x);
        if (s.fallas >= 5) return R({ data: null, error: { message: 'demasiados_intentos' } });
        if (i < 0 || !s.factores.some(f => f.status === 'verified')) { s.fallas++; guardar(s); return R({ data: false, error: null }); }
        s.codigos = []; s.factores = []; s.fallas = 0; guardar(s); return R({ data: true, error: null }); }
      return rpc0(n, a);
    };
    return c;
  };
})();
