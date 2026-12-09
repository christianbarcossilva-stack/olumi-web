// Olumi · avisos al celular (notificaciones).
// La app la llama cuando alguien le asigna a otro un ticket, una tarea o una visita,
// cuando entra un pedido por el link público y cuando alguien pide entrar a la empresa.
// iPhone: Apple (APNs) con la clave .p8 · Android: Firebase (FCM).
// Si todavía no están cargadas las claves, no hace nada y no da error.
import { createClient } from 'npm:@supabase/supabase-js@2';

const pickKey = (dict, legacy) => { const l = Deno.env.get(legacy); if (l) return l; try { const d = JSON.parse(Deno.env.get(dict) || '{}'); return d.default || Object.values(d)[0]; } catch (_) { return undefined; } };
const ANON_KEY = pickKey('SUPABASE_PUBLISHABLE_KEYS', 'SUPABASE_ANON_KEY');
const SERVICE_KEY = pickKey('SUPABASE_SECRET_KEYS', 'SUPABASE_SERVICE_ROLE_KEY');
const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};
const json = (b, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { ...cors, 'Content-Type': 'application/json' } });
const STAFF = ['owner', 'admin', 'encargado', 'ventas', 'administracion', 'tecnico', 'subcontratista'];
const cut = (s, n) => String(s || '').replace(/\s+/g, ' ').trim().slice(0, n);

// ---- firmas (JWT) ----
const b64u = (buf) => { const b = buf instanceof Uint8Array ? buf : new Uint8Array(buf); let s = ''; for (const x of b) s += String.fromCharCode(x); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); };
const enc = (o) => b64u(new TextEncoder().encode(JSON.stringify(o)));
const pem2der = (pem) => { const b = atob(String(pem).replace(/\\n/g, '\n').replace(/-----[^-]+-----/g, '').replace(/\s+/g, '')); const u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return u; };
async function jwt(header, claims, pem, alg) {
  const key = await crypto.subtle.importKey('pkcs8', pem2der(pem), alg === 'ES256' ? { name: 'ECDSA', namedCurve: 'P-256' } : { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['sign']);
  const data = enc(header) + '.' + enc(claims);
  const sig = await crypto.subtle.sign(alg === 'ES256' ? { name: 'ECDSA', hash: 'SHA-256' } : { name: 'RSASSA-PKCS1-v1_5' }, key, new TextEncoder().encode(data));
  return data + '.' + b64u(sig);
}

// ---- iPhone (Apple) ----
let apnsTok = null, apnsAt = 0;
async function apnsJwt() {
  if (apnsTok && Date.now() - apnsAt < 45 * 60e3) return apnsTok;
  apnsTok = await jwt({ alg: 'ES256', kid: Deno.env.get('APNS_KEY_ID') }, { iss: Deno.env.get('APNS_TEAM_ID') || 'BK488K7F9V', iat: Math.floor(Date.now() / 1000) }, Deno.env.get('APNS_KEY'), 'ES256');
  apnsAt = Date.now();
  return apnsTok;
}
async function sendApns(t, msg) {
  const host = (sb) => sb ? 'https://api.sandbox.push.apple.com' : 'https://api.push.apple.com';
  const body = JSON.stringify({ aps: { alert: { title: msg.titulo, subtitle: msg.empresa || undefined, body: msg.texto }, sound: 'default', 'thread-id': msg.ir || 'olumi' }, ir: msg.ir || '' });
  const go = async (sb) => {
    const r = await fetch(`${host(sb)}/3/device/${t.token}`, { method: 'POST', body, headers: {
      authorization: `bearer ${await apnsJwt()}`, 'apns-topic': Deno.env.get('APNS_BUNDLE') || 'uy.unitytech.olumi',
      'apns-push-type': 'alert', 'apns-priority': '10', 'content-type': 'application/json' } });
    const d = r.ok ? {} : await r.json().catch(() => ({}));
    return { ok: r.ok, status: r.status, reason: d.reason };
  };
  let r = await go(t.env === 'sandbox');
  // una app instalada desde Xcode usa el servidor de prueba de Apple
  if (!r.ok && r.reason === 'BadDeviceToken' && t.env !== 'sandbox') { const r2 = await go(true); if (r2.ok) return { ok: true, env: 'sandbox' }; r = r2; }
  return { ok: r.ok, borrar: r.status === 410 || r.reason === 'BadDeviceToken' || r.reason === 'Unregistered', err: r.ok ? null : `${r.status} ${r.reason || ''}` };
}

// ---- Android (Firebase) ----
let fcmTok = null, fcmAt = 0;
async function fcmAccess(sa) {
  if (fcmTok && Date.now() - fcmAt < 45 * 60e3) return fcmTok;
  const now = Math.floor(Date.now() / 1000);
  const a = await jwt({ alg: 'RS256', typ: 'JWT' }, { iss: sa.client_email, scope: 'https://www.googleapis.com/auth/firebase.messaging', aud: 'https://oauth2.googleapis.com/token', iat: now, exp: now + 3600 }, sa.private_key, 'RS256');
  const r = await fetch('https://oauth2.googleapis.com/token', { method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded' }, body: `grant_type=${encodeURIComponent('urn:ietf:params:oauth:grant-type:jwt-bearer')}&assertion=${a}` });
  const d = await r.json();
  if (!d.access_token) throw new Error('Firebase no aceptó la cuenta de servicio');
  fcmTok = d.access_token; fcmAt = Date.now();
  return fcmTok;
}
async function sendFcm(t, msg, sa) {
  const r = await fetch(`https://fcm.googleapis.com/v1/projects/${sa.project_id}/messages:send`, {
    method: 'POST', headers: { authorization: `Bearer ${await fcmAccess(sa)}`, 'content-type': 'application/json' },
    body: JSON.stringify({ message: { token: t.token, notification: { title: msg.titulo, body: [msg.empresa, msg.texto].filter(Boolean).join(' · ') }, data: { ir: msg.ir || '' }, android: { priority: 'high', notification: { sound: 'default', tag: msg.ir || undefined } } } }),
  });
  if (r.ok) return { ok: true };
  const d = await r.json().catch(() => ({}));
  const code = d?.error?.details?.find?.((x) => x.errorCode)?.errorCode || d?.error?.status;
  return { ok: false, borrar: r.status === 404 || code === 'UNREGISTERED' || code === 'INVALID_ARGUMENT', err: `${r.status} ${code || ''}` };
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  const url = Deno.env.get('SUPABASE_URL');
  const db = createClient(url, SERVICE_KEY);
  const b = await req.json().catch(() => ({}));
  let org, to = [], msg;

  if (b.pedido) {
    // pedido por el link público: avisa una sola vez al dueño, administradores y encargados
    const { data: o } = await db.from('orgs').select('id').eq('request_code', String(b.pedido).toLowerCase().trim()).maybeSingle();
    if (!o) return json({ ok: false }, 404);
    const { data: tk } = await db.from('docs').select('id,data').eq('org_id', o.id).eq('col', 'tickets').eq('data->>numero', cut(b.numero, 20)).eq('data->>origen', 'Web').maybeSingle();
    if (!tk || tk.data.avisado || Date.now() - Number(tk.data.creado || 0) > 10 * 60e3) return json({ ok: true, enviados: 0 });
    await db.from('docs').update({ data: { ...tk.data, avisado: true } }).match({ org_id: o.id, col: 'tickets', id: tk.id });
    org = o.id;
    const { data: ms } = await db.from('members').select('user_id').eq('org_id', org).in('role', ['owner', 'admin', 'encargado']);
    to = (ms || []).map((m) => m.user_id);
    msg = { titulo: `Pedido nuevo ${tk.data.numero}${tk.data.tipo === 'emergencia' ? ' 🚨' : ''}`, texto: cut([tk.data.contactoWeb?.nombre, tk.data.titulo].filter(Boolean).join(' · '), 240), ir: 'tk:' + tk.id };
  } else {
    const userDb = createClient(url, ANON_KEY, { global: { headers: { Authorization: req.headers.get('Authorization') || '' } } });
    const { data: { user } } = await userDb.auth.getUser();
    if (!user) return json({ error: 'Iniciá sesión de nuevo.' }, 401);
    if (b.ingreso) {
      // alguien pidió entrar con el código de la empresa
      org = b.ingreso;
      const { data: me } = await db.from('members').select('role,display_name,email,created_at').eq('org_id', org).eq('user_id', user.id).maybeSingle();
      if (!me || me.role !== 'pendiente' || Date.now() - Date.parse(me.created_at) > 15 * 60e3) return json({ ok: true, enviados: 0 });
      const { data: ms } = await db.from('members').select('user_id').eq('org_id', org).in('role', ['owner', 'admin']);
      to = (ms || []).map((m) => m.user_id);
      msg = { titulo: `${cut(me.display_name || me.email, 60)} pide entrar a la empresa`, texto: 'Aprobalo en Olumi y elegí qué rol tiene.', ir: 'view:inicio' };
    } else {
      org = b.org;
      const { data: me } = await db.from('members').select('role').eq('org_id', org).eq('user_id', user.id).maybeSingle();
      if (!me || !STAFF.includes(me.role)) return json({ error: 'Sin permiso.' }, 403);
      const pedidos = [...new Set((Array.isArray(b.to) ? b.to : []).map(String))].filter((u) => u !== user.id).slice(0, 30);
      if (!pedidos.length) return json({ ok: true, enviados: 0 });
      const { data: ms } = await db.from('members').select('user_id,role').eq('org_id', org).in('user_id', pedidos);
      to = (ms || []).filter((m) => STAFF.includes(m.role)).map((m) => m.user_id);   // solo gente de la misma empresa
      msg = { titulo: cut(b.titulo, 120) || 'Olumi', texto: cut(b.texto, 240), ir: cut(b.ir, 80) };
    }
  }
  if (!to.length) return json({ ok: true, enviados: 0 });
  const { data: g } = await db.from('orgs').select('name').eq('id', org).maybeSingle();
  msg.empresa = cut(g?.name, 60);

  const { data: toks } = await db.from('push_tokens').select('token,platform,env').in('user_id', to);
  const iosOn = !!(Deno.env.get('APNS_KEY') && Deno.env.get('APNS_KEY_ID'));
  let sa = null; try { sa = JSON.parse(Deno.env.get('FCM_SERVICE_ACCOUNT') || 'null'); } catch (_) { sa = null; }
  let enviados = 0; const errores = [];
  for (const t of toks || []) {
    let r = null;
    try {
      if (t.platform === 'ios' && iosOn) r = await sendApns(t, msg);
      else if (t.platform === 'android' && sa?.private_key) r = await sendFcm(t, msg, sa);
    } catch (e) { r = { ok: false, err: String(e?.message || e) }; }
    if (!r) continue;
    if (r.ok) { enviados++; if (r.env) await db.from('push_tokens').update({ env: r.env }).eq('token', t.token); }
    else { errores.push(`${t.platform}: ${r.err}`); if (r.borrar) await db.from('push_tokens').delete().eq('token', t.token); }
  }
  if (errores.length) console.error('avisar', errores.join(' | '));
  return json({ ok: true, enviados, telefonos: (toks || []).length, faltanClaves: !iosOn && !sa ? true : undefined });
});
