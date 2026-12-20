// Olumi · cobro en el portal con Mercado Pago (versión 1, 17/12).
// El CLIENTE de cada empresa le paga a ESA empresa (la factura con saldo o la seña del presupuesto aceptado), con la cuenta
// de Mercado Pago de ESA empresa. No tiene nada que ver con mp-suscribir / mp-webhook (el plan de Olumi que se le paga a Unity Tech).
//
// Cómo se conecta cada empresa (Ajustes › Cobros, solo dueño o administrador, solo en la web):
//   · «Conectar con Mercado Pago» (OAuth): entra a Mercado Pago, autoriza y vuelve. Olumi nunca ve su contraseña.
//   · o pega su Access token de producción: va directo a esta función y no se vuelve a mostrar nunca.
//   Las llaves quedan cifradas en la tabla cobros_mp (solo esta función la lee). En la app y en los documentos queda
//   únicamente config/empresa.mpCobros = {on, cuenta, desde} para que el portal sepa si mostrar el botón.
//
// Qué hace (body.accion, con la sesión de la persona):
//   estado · conectar (link de Mercado Pago) · token (pegar el Access token) · desconectar   → dueño o administrador
//   pagar {col:'facturas'|'presupuestos', id, vuelta} → arma el pago en Mercado Pago y devuelve el link.
//     La persona del cliente (portal) solo para lo suyo y con permiso de facturas o presupuestos; el equipo de la empresa
//     (dueño, administración, ventas, encargado) para mandar el link (vale 30 días; el del portal, 3). El monto lo calcula el servidor: el saldo de la factura
//     o la seña (Ajustes › Cobros, %) del presupuesto aceptado, en la moneda del documento.
// Sin sesión:
//   GET ?code=…&state=…  → vuelta de «Conectar con Mercado Pago».
//   POST ?n=empresa&k=firma → aviso de pago de Mercado Pago. La firma k es nuestra (la dirección no se puede inventar) y,
//     si la empresa se conectó con «Conectar», también se revisa la firma x-signature de Mercado Pago. Nunca se confía en el
//     aviso: el pago se vuelve a pedir a Mercado Pago con la llave de la empresa y se anota una sola vez (tabla cobros_pagos).
//   POST con x-signature y sin ?n → el aviso general de la aplicación «Olumi Cobros» (sus Webhooks, evento «Pagos»): la empresa
//     sale del vendedor (user_id) y la firma de Mercado Pago es obligatoria.
//   POST {accion:'renovar'} → renueva las llaves de «Conectar» que vencen en menos de 30 días (duran 180). La llama la tarea
//     diaria del SQL (como cobro-avisos, sin clave: solo renueva las que están por vencer y no devuelve nada más).
//
// Claves (config/funciones.env, «ut clave NOMBRE»):
//   MP_COBROS_APP_ID, MP_COBROS_CLIENT_SECRET  la aplicación «Olumi Cobros» de Unity Tech en Mercado Pago (para «Conectar»)
//   MP_COBROS_WEBHOOK_SECRET                   la «clave secreta» de Webhooks de esa misma aplicación (Webhooks → esta dirección,
//                                              https://unitytech.uy/base/functions/v1/cobro-cliente, evento «Pagos»)
//   BASE_PUBLICA (opcional)                    https://unitytech.uy/base (la dirección pública de la base)
// Sin las dos primeras igual anda pegando el Access token. Necesita servidor/supabase/cobro-portal-1.65.sql.
import { createClient } from 'npm:@supabase/supabase-js@2';

const pickKey = (dict, legacy) => { const l = Deno.env.get(legacy); if (l) return l; try { const d = JSON.parse(Deno.env.get(dict) || '{}'); return d.default || Object.values(d)[0]; } catch (_) { return undefined; } };
const ANON_KEY = pickKey('SUPABASE_PUBLISHABLE_KEYS', 'SUPABASE_ANON_KEY');
const SERVICE_KEY = pickKey('SUPABASE_SECRET_KEYS', 'SUPABASE_SERVICE_ROLE_KEY');
const env = (k, d = '') => Deno.env.get(k) || d;

const MP = env('MP_API', 'https://api.mercadopago.com');   // solo las pruebas lo cambian
const AUTH = 'https://auth.mercadopago.com/authorization';
const YO = `${env('BASE_PUBLICA', 'https://unitytech.uy/base').replace(/\/$/, '')}/functions/v1/cobro-cliente`;
const APP_ID = env('MP_COBROS_APP_ID'), APP_SECRET = env('MP_COBROS_CLIENT_SECRET'), FIRMA_MP = env('MP_COBROS_WEBHOOK_SECRET');
const VUELTA = /^https:\/\/unitytech\.uy\/olumi\/(app|beta)\/[^\s#]*$/;   // a dónde se puede volver (nada de afuera)
const VUELTA0 = 'https://unitytech.uy/olumi/app/';
const JEFES = ['owner', 'admin'], EQUIPO = ['owner', 'admin', 'administracion', 'ventas', 'encargado'];
const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};
const json = (b, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { ...cors, 'Content-Type': 'application/json' } });
const ir = (u) => new Response(null, { status: 302, headers: { Location: u } });
const n0 = (x) => Number(x) || 0;
const r2 = (x) => Math.round(n0(x) * 100) / 100;
const cut = (s, n) => String(s || '').replace(/\s+/g, ' ').trim().slice(0, n);
const con = (u, q) => u + (u.includes('?') ? '&' : '?') + q;

// ---- firmas y cifrado (todo con la clave de servicio, que nunca sale del servidor) ----
const te = new TextEncoder();
const b64 = (u8) => btoa(String.fromCharCode(...u8)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const unb64 = (s) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));
async function hmac(secret, msg) {
  const k = await crypto.subtle.importKey('raw', te.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return new Uint8Array(await crypto.subtle.sign('HMAC', k, te.encode(msg)));
}
const hex = (u8) => [...u8].map((b) => b.toString(16).padStart(2, '0')).join('');
const igual = (a, b) => { a = String(a || ''); b = String(b || ''); let d = a.length ^ b.length; for (let i = 0; i < Math.max(a.length, b.length); i++) d |= (a.charCodeAt(i) || 0) ^ (b.charCodeAt(i) || 0); return d === 0; };
const firmaAviso = async (org) => hex(await hmac(SERVICE_KEY, 'cobro-aviso|' + org)).slice(0, 40);
async function sellar(o) { const p = b64(te.encode(JSON.stringify(o))); return p + '.' + b64(await hmac(SERVICE_KEY, 'cobro-estado|' + p)); }
async function abrir(s) {
  const [p, f] = String(s || '').split('.');
  if (!p || !f || !igual(f, b64(await hmac(SERVICE_KEY, 'cobro-estado|' + p)))) return null;
  try { const o = JSON.parse(new TextDecoder().decode(unb64(p))); return o.e > Date.now() ? o : null; } catch (_) { return null; }
}
let LLAVE = null;
const llave = async () => LLAVE || (LLAVE = await crypto.subtle.importKey('raw', await hmac(SERVICE_KEY, 'cobros-mp|v1'), 'AES-GCM', false, ['encrypt', 'decrypt']));
async function cifrar(t) {
  if (!t) return null;
  const iv = crypto.getRandomValues(new Uint8Array(12));
  return 'v1.' + b64(iv) + '.' + b64(new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, await llave(), te.encode(t))));
}
async function descifrar(s) {
  const [v, iv, c] = String(s || '').split('.');
  if (v !== 'v1') return null;
  try { return new TextDecoder().decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: unb64(iv) }, await llave(), unb64(c))); } catch (_) { return null; }
}

// ---- Mercado Pago ----
const mp = (path, token, init = {}) => fetch(MP + path, { ...init, headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json', ...(init.headers || {}) } });
async function mpToken(body) {
  const r = await fetch(MP + '/oauth/token', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ client_id: APP_ID, client_secret: APP_SECRET, ...body }) });
  const d = await r.json().catch(() => ({}));
  if (!r.ok || !d.access_token) { console.error('Mercado Pago oauth', r.status, JSON.stringify(d).slice(0, 300)); return null; }
  return d;
}
async function cuentaDe(token) {
  const r = await mp('/users/me', token);
  return r.ok ? r.json() : null;
}

// la conexión de la empresa, con la llave ya descifrada (y renovada si le falta poco para vencer)
async function conexion(db, org) {
  const { data: c } = await db.from('cobros_mp').select('*').eq('org_id', org).maybeSingle();
  if (!c) return null;
  c.token = await descifrar(c.access_token);
  if (c.modo === 'oauth' && c.expira && Date.parse(c.expira) - Date.now() < 30 * 864e5) {
    const n = await renovar(db, c);
    if (n) return n;
    if (Date.parse(c.expira) < Date.now()) return null;
  }
  return c.token ? c : null;
}
async function renovar(db, c) {
  const ref = await descifrar(c.refresh_token);
  const d = ref && APP_ID && APP_SECRET ? await mpToken({ grant_type: 'refresh_token', refresh_token: ref }) : null;
  if (!d) return null;
  const n = { access_token: await cifrar(d.access_token), refresh_token: await cifrar(d.refresh_token || ref),
    expira: new Date(Date.now() + (n0(d.expires_in) || 15552000) * 1000).toISOString(), actualizado: new Date().toISOString() };
  await db.from('cobros_mp').update(n).eq('org_id', c.org_id);
  return { ...c, ...n, token: d.access_token };
}
async function guardar(db, org, modo, d, cta, por) {
  await db.from('cobros_mp').upsert({ org_id: org, modo, access_token: await cifrar(d.access_token), refresh_token: await cifrar(d.refresh_token),
    expira: d.expires_in ? new Date(Date.now() + n0(d.expires_in) * 1000).toISOString() : null,
    mp_user_id: String(cta.id || d.user_id || ''), cuenta: cut(cta.nickname || cta.email, 80), por, creado: new Date().toISOString(), actualizado: new Date().toISOString() });
  // lo único que ven la app y el portal: que está conectada (sin llaves)
  await db.rpc('cobro_mp_doc', { o: org, c: 'config', i: 'empresa', cobro: null, poner: { mpCobros: { on: true, cuenta: cut(cta.nickname, 40), desde: Date.now() } }, sacar: null });
}

// misma cuenta que calcQ() de la app: cada línea redondeada, descuento %, IVA 22 %
function total(x) {
  const sub = (Array.isArray(x.lineas) ? x.lineas : []).reduce((s, l) => s + r2(n0(l.cant) * n0(l.precio)), 0);
  const base = r2(sub - r2(sub * n0(x.descuento) / 100));
  return r2(base + (x.iva ? r2(base * 0.22) : 0));
}
const pagado = (x) => r2((Array.isArray(x.cobros) ? x.cobros : []).reduce((s, c) => s + n0(c.monto), 0));
// lo que se cobra ahora: el saldo de la factura o lo que falta de la seña
function aCobrar(col, x, cfg) {
  if (col === 'facturas') {
    if (x.anulada) return { error: 'Esa factura está anulada.' };
    return { monto: r2(total(x) - pagado(x)), concepto: 'saldo', titulo: `Factura ${cut(x.numero, 20)}` };
  }
  const pct = Math.min(100, Math.max(0, n0(cfg?.cobros?.sena)));
  if (x.estado !== 'aceptado') return { error: 'El presupuesto tiene que estar aceptado.' };
  if (!pct) return { error: 'Esta empresa no pide seña.' };
  return { monto: r2(r2(total(x) * pct / 100) - pagado(x)), concepto: 'sena', pct, titulo: `Seña ${pct} % · presupuesto ${cut(x.numero, 20)}` };
}

async function pagar(db, userDb, org, m, b, user) {
  const col = b.col === 'presupuestos' ? 'presupuestos' : 'facturas', id = cut(b.id, 80);
  const { data: d } = await db.from('docs').select('data').match({ org_id: org, col, id }).maybeSingle();
  const x = d?.data, cliente = m.role === 'cliente';
  if (!x) return json({ error: 'No encontramos ese documento.' }, 404);
  if (cliente) {
    const { data: ok } = await userDb.rpc('my_portal_perm', { o: org, k: col });
    if (!m.client_id || x.clienteId !== m.client_id || ok === false) return json({ error: 'No tenés permiso para pagar esto.' }, 403);
  } else if (!EQUIPO.includes(m.role)) return json({ error: 'No tenés permiso para cobrar.' }, 403);
  const { data: cf } = await db.from('docs').select('data').match({ org_id: org, col: 'config', id: 'empresa' }).maybeSingle();
  const cfg = cf?.data || {};
  const a = aCobrar(col, x, cfg);
  if (a.error) return json({ error: a.error }, 400);
  if (a.monto < 1) return json({ error: col === 'facturas' ? 'Esa factura ya está paga.' : 'La seña ya está paga.', pagado: true }, 400);
  const c = await conexion(db, org);
  if (!c) return json({ error: 'La empresa todavía no conectó Mercado Pago.', sinConectar: true }, 400);
  const moneda = x.moneda === 'USD' ? 'USD' : 'UYU', ref = crypto.randomUUID().replace(/-/g, '');
  const vuelta = VUELTA.test(String(b.vuelta || '')) ? String(b.vuelta) : VUELTA0;
  const back = (s) => con(vuelta, `mp=${col === 'facturas' ? 'f' : 'p'}.${encodeURIComponent(id)}&mpr=${s}`);
  const empresa = cut(cfg.nombre, 60) || 'la empresa';
  await db.from('cobros_intentos').insert({ id: ref, org_id: org, col, doc_id: id, monto: a.monto, moneda, concepto: a.concepto, por: user.id });
  const r = await mp('/checkout/preferences', c.token, { method: 'POST', headers: { 'X-Idempotency-Key': ref }, body: JSON.stringify({
    items: [{ id: id.slice(0, 60), title: cut(`${a.titulo} · ${empresa}`, 120), quantity: 1, unit_price: a.monto, currency_id: moneda }],
    external_reference: ref,
    notification_url: `${YO}?n=${org}&k=${await firmaAviso(org)}`,
    // desde el portal vuelve al portal; el link que manda la empresa (por WhatsApp o correo) termina en la página de Mercado Pago
    ...(cliente ? { back_urls: { success: back('ok'), pending: back('pend'), failure: back('no') }, auto_return: 'approved' } : {}),
    expires: true, expiration_date_to: new Date(Date.now() + (cliente ? 3 : 30) * 864e5).toISOString().replace('Z', '-00:00'),
    metadata: { olumi: { col, id, concepto: a.concepto } },
  }) });
  const p = await r.json().catch(() => ({}));
  if (!r.ok || !p.init_point) {
    console.error('Mercado Pago preferencia', org, r.status, JSON.stringify(p).slice(0, 400));
    await db.from('cobros_intentos').update({ estado: 'error', actualizado: new Date().toISOString() }).eq('id', ref);
    return json({ error: r.status === 401 ? 'Mercado Pago no acepta la conexión de la empresa. Avisale para que la vuelva a conectar.' : 'Mercado Pago no pudo armar el pago. Probá de nuevo en un rato.' }, 502);
  }
  await db.from('cobros_intentos').update({ pref_id: String(p.id || ''), actualizado: new Date().toISOString() }).eq('id', ref);
  return json({ url: p.init_point, monto: a.monto, moneda });
}

// un pago de Mercado Pago (ya pedido con la llave de la empresa) → la factura o el presupuesto
async function aplicar(db, org, p) {
  const { data: it } = await db.from('cobros_intentos').select('*').eq('id', String(p.external_reference || '')).eq('org_id', org).maybeSingle();
  if (!it) return 'sin intento';
  const mpId = String(p.id), ahora = Date.now(), at = new Date().toISOString();
  const fecha = new Date(p.date_approved || p.date_created || ahora).toLocaleDateString('sv-SE', { timeZone: 'America/Montevideo' });
  const doc = (cobro, poner, sacar) => db.rpc('cobro_mp_doc', { o: org, c: it.col, i: it.doc_id, cobro, poner, sacar });
  if (p.status === 'approved') {
    const monto = p.currency_id === it.moneda ? r2(p.transaction_amount) : n0(it.monto);   // si Mercado Pago lo pasó a pesos, vale lo pedido
    const { error } = await db.from('cobros_pagos').insert({ mp_id: mpId, org_id: org, intento: it.id, estado: 'approved', monto, moneda: it.moneda });
    if (error) { if (error.code === '23505') return 'repetido'; throw error; }   // ese pago ya se anotó
    await doc({ fecha, monto, medio: 'Mercado Pago', mp: mpId, at: ahora, concepto: it.concepto, forma: cut(p.payment_method_id, 30) }, null, ['mpPago']);
    await db.from('cobros_intentos').update({ estado: 'aprobado', mp_payment_id: mpId, actualizado: at }).eq('id', it.id);
    return 'anotado';
  }
  if (p.status === 'refunded' || p.status === 'charged_back') {
    const { data: pg } = await db.from('cobros_pagos').update({ estado: p.status }).eq('mp_id', mpId).eq('estado', 'approved').select('monto');
    if (pg?.length) await doc({ fecha, monto: -n0(pg[0].monto), medio: 'Mercado Pago (devolución)', mp: mpId + '-dev', at: ahora, concepto: it.concepto }, null, null);
    return pg?.length ? 'devuelto' : 'nada';
  }
  if (it.estado === 'aprobado') return 'ya aprobado';   // un aviso viejo no pisa un pago que ya entró
  const estado = p.status === 'rejected' || p.status === 'cancelled' ? 'rechazado' : 'en_proceso';
  await doc(null, { mpPago: { estado, at: ahora, monto: n0(it.monto), ref: it.id } }, null);
  await db.from('cobros_intentos').update({ estado, mp_payment_id: mpId, actualizado: at }).eq('id', it.id);
  return estado;
}

async function aviso(req, u, raw, db) {
  let org = u.searchParams.get('n') || '', body = {};
  try { body = JSON.parse(raw || '{}'); } catch (_) { /* aviso viejo, sin cuerpo */ }
  const tipo = body.type || u.searchParams.get('type') || u.searchParams.get('topic') || '';
  const id = String(body?.data?.id || u.searchParams.get('data.id') || u.searchParams.get('id') || '');
  if (org) { if (!/^[0-9a-f-]{36}$/i.test(org) || !igual(u.searchParams.get('k'), await firmaAviso(org))) return new Response('firma inválida', { status: 401 }); }
  else {
    // aviso general de la aplicación «Olumi Cobros» (sus Webhooks): la empresa sale del vendedor y la firma de Mercado Pago es obligatoria
    const { data: e } = FIRMA_MP ? await db.from('cobros_mp').select('org_id').eq('modo', 'oauth').eq('mp_user_id', String(body.user_id || '')).maybeSingle() : { data: null };
    if (!e) return new Response('ok');
    org = e.org_id;
  }
  if (tipo !== 'payment' || !/^\d{1,20}$/.test(id)) return new Response('ok');
  const c = await conexion(db, org);
  if (!c) return new Response('ok');   // se desconectó: nada que anotar
  if (c.modo === 'oauth' && FIRMA_MP) {
    // x-signature = "ts=…,v1=…", firmado con la clave secreta de la aplicación de Unity Tech
    const f = Object.fromEntries((req.headers.get('x-signature') || '').split(',').map((s) => s.trim().split('=')));
    const man = `id:${(u.searchParams.get('data.id') || id).toLowerCase()};request-id:${req.headers.get('x-mp-request-id') ?? req.headers.get('x-request-id') ?? ''};ts:${f.ts};`;
    if (!f.v1 || !igual(hex(await hmac(FIRMA_MP, man)), f.v1)) return new Response('firma inválida', { status: 401 });
  }
  const r = await mp(`/v1/payments/${id}`, c.token);
  if (r.status === 404) return new Response('ok');
  if (!r.ok) return new Response('reintentar', { status: 502 });   // Mercado Pago lo vuelve a mandar
  console.log('cobro', org, id, await aplicar(db, org, await r.json()));
  return new Response('ok');
}

async function vueltaOauth(u, db) {
  const st = await abrir(u.searchParams.get('state'));
  if (!st) return ir(con(VUELTA0, 'mpcon=vencido'));
  const v = (q) => ir(con(st.v, 'mpcon=' + q));
  if (!u.searchParams.get('code')) return v('no');
  const { data: m } = await db.from('members').select('role').eq('org_id', st.o).eq('user_id', st.u).maybeSingle();
  if (!m || !JEFES.includes(m.role)) return v('no');
  const d = await mpToken({ grant_type: 'authorization_code', code: u.searchParams.get('code'), redirect_uri: YO });
  if (!d) return v('error');
  const cta = await cuentaDe(d.access_token);
  if (!cta) return v('error');
  if (cta.site_id && cta.site_id !== 'MLU') return v('pais');
  await guardar(db, st.o, 'oauth', d, cta, st.u);
  return v('ok');
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  const url = Deno.env.get('SUPABASE_URL'), u = new URL(req.url);
  const db = createClient(url, SERVICE_KEY);
  try {
    if (req.method === 'GET' && u.searchParams.has('state')) return await vueltaOauth(u, db);
    const raw = await req.text();
    if (u.searchParams.has('n') || req.headers.get('x-signature')) return await aviso(req, u, raw, db);
    let b = {}; try { b = JSON.parse(raw || '{}'); } catch (_) { /* nada */ }

    // tarea diaria: renovar las llaves de «Conectar» antes de que venzan
    if (b.accion === 'renovar') {
      const { data: l } = await db.from('cobros_mp').select('*').eq('modo', 'oauth').lt('expira', new Date(Date.now() + 30 * 864e5).toISOString());
      let ok = 0; for (const c of l || []) if (await renovar(db, c)) ok++;
      if ((l || []).length) console.log('cobro-cliente renovar', ok, 'de', l.length);
      return json({ ok: true });
    }

    const userDb = createClient(url, ANON_KEY, { global: { headers: { Authorization: req.headers.get('Authorization') || '' } } });
    const { data: { user } } = await userDb.auth.getUser();
    if (!user) return json({ error: 'Iniciá sesión de nuevo.' }, 401);
    const org = String(b.org || '');
    const { data: m } = await db.from('members').select('role,client_id').eq('org_id', org).eq('user_id', user.id).maybeSingle();
    if (!m) return json({ error: 'No tenés permiso.' }, 403);
    if (b.accion === 'pagar') return await pagar(db, userDb, org, m, b, user);
    if (!JEFES.includes(m.role)) return json({ error: 'Solo el dueño o un administrador puede conectar Mercado Pago.' }, 403);
    const oauth = !!(APP_ID && APP_SECRET);

    if (b.accion === 'estado') {
      const { data: c } = await db.from('cobros_mp').select('modo,cuenta,creado,expira').eq('org_id', org).maybeSingle();
      return json({ oauth, conectado: !!c, cuenta: c?.cuenta || '', modo: c?.modo || '', desde: c?.creado || null, vence: c?.expira || null });
    }
    if (b.accion === 'conectar') {
      if (!oauth) return json({ error: 'Conectar con un toque todavía no está prendido. Pegá tu Access token.' }, 400);
      const st = await sellar({ o: org, u: user.id, v: VUELTA.test(String(b.vuelta || '')) ? String(b.vuelta) : VUELTA0, e: Date.now() + 15 * 60e3 });
      return json({ url: `${AUTH}?client_id=${encodeURIComponent(APP_ID)}&response_type=code&platform_id=mp&state=${encodeURIComponent(st)}&redirect_uri=${encodeURIComponent(YO)}` });
    }
    if (b.accion === 'token') {
      const t = String(b.token || '').trim();
      if (!/^APP_USR-[\w-]{20,200}$/.test(t)) return json({ error: 'Ese no parece un Access token de producción (empieza con APP_USR-).' }, 400);
      const cta = await cuentaDe(t);
      if (!cta) return json({ error: 'Mercado Pago no reconoce ese Access token. Copialo de nuevo.' }, 400);
      if (cta.site_id && cta.site_id !== 'MLU') return json({ error: 'La cuenta de Mercado Pago tiene que ser de Uruguay.' }, 400);
      await guardar(db, org, 'token', { access_token: t }, cta, user.id);
      return json({ ok: true, cuenta: cut(cta.nickname, 40) });
    }
    if (b.accion === 'desconectar') {
      await db.from('cobros_mp').delete().eq('org_id', org);
      await db.rpc('cobro_mp_doc', { o: org, c: 'config', i: 'empresa', cobro: null, poner: null, sacar: ['mpCobros'] });
      return json({ ok: true });
    }
    return json({ error: 'Pedido desconocido.' }, 400);
  } catch (e) {
    console.error('cobro-cliente', e);
    return json({ error: 'El servidor no pudo completar el pedido. Probá de nuevo en un momento.' }, 500);
  }
});
