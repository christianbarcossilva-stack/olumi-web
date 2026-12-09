// Olumi · mandar un aviso al cliente desde el WhatsApp de la empresa.
// WhatsApp deja mandar texto libre solo si el cliente escribió en las últimas 24 h;
// si no, la app abre WhatsApp para mandarlo a mano.
import { createClient } from 'npm:@supabase/supabase-js@2';

// Claves del proyecto: sirve tanto con las claves nuevas (sb_publishable / sb_secret) como con las viejas
const pickKey = (dict, legacy) => { const l = Deno.env.get(legacy); if (l) return l; try { const d = JSON.parse(Deno.env.get(dict) || '{}'); return d.default || Object.values(d)[0]; } catch (_) { return undefined; } };
const ANON_KEY = pickKey('SUPABASE_PUBLISHABLE_KEYS', 'SUPABASE_ANON_KEY');
const SERVICE_KEY = pickKey('SUPABASE_SECRET_KEYS', 'SUPABASE_SERVICE_ROLE_KEY');

const GRAPH = 'https://graph.facebook.com/v22.0';
const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};
const json = (b, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { ...cors, 'Content-Type': 'application/json' } });
const digits = (s) => String(s || '').replace(/\D/g, '');
function toWa(tel) {
  let d = digits(tel);
  if (d.startsWith('00')) d = d.slice(2);
  if (d.startsWith('598')) return d;
  return '598' + d.replace(/^0/, '');
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  const url = Deno.env.get('SUPABASE_URL');
  const userDb = createClient(url, ANON_KEY, { global: { headers: { Authorization: req.headers.get('Authorization') || '' } } });
  const { data: { user } } = await userDb.auth.getUser();
  if (!user) return json({ error: 'Iniciá sesión de nuevo.' }, 401);
  const db = createClient(url, SERVICE_KEY);

  const { org, to, text, ticket } = await req.json().catch(() => ({}));
  const { data: m } = await db.from('members').select('role').eq('org_id', org).eq('user_id', user.id).maybeSingle();
  if (!m || !['owner', 'admin', 'encargado', 'ventas', 'administracion', 'tecnico'].includes(m.role)) return json({ error: 'No tenés permiso para mandar mensajes.' }, 403);
  const { data: ok } = await db.rpc('org_has', { o: org, f: 'whatsapp' });
  if (!ok) return json({ error: 'WhatsApp automático no está incluido en el plan.' }, 403);
  const { data: num } = await db.from('wa_numbers').select('*').eq('org_id', org).maybeSingle();
  if (!num) return json({ error: 'La empresa no tiene WhatsApp conectado.' }, 400);
  const body = String(text || '').trim().slice(0, 4000);
  if (!body || digits(to).length < 8) return json({ error: 'Falta el teléfono o el mensaje.' }, 400);

  const r = await fetch(`${GRAPH}/${num.phone_number_id}/messages`, {
    method: 'POST', headers: { Authorization: `Bearer ${num.access_token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ messaging_product: 'whatsapp', to: toWa(to), type: 'text', text: { body } }),
  });
  const d = await r.json().catch(() => ({}));
  if (!r.ok) {
    const code = d?.error?.code;
    if (code === 131047 || code === 131026 || code === 470) return json({ error: 'fuera_de_ventana' });
    console.error('WhatsApp', r.status, JSON.stringify(d));
    return json({ error: 'WhatsApp no aceptó el mensaje. Probá de nuevo.' }, 502);
  }
  // Queda anotado en el ticket
  if (ticket) {
    const { data: t } = await db.from('docs').select('data').match({ org_id: org, col: 'tickets', id: String(ticket) }).maybeSingle();
    if (t) {
      const chat = [...(t.data.chat || []), { id: d.messages?.[0]?.id, dir: 'out', text: body, ts: Date.now(), by: user.id }];
      await db.from('docs').update({ data: { ...t.data, chat, actualizado: Date.now() }, updated_at: new Date().toISOString() }).match({ org_id: org, col: 'tickets', id: String(ticket) });
    }
  }
  return json({ ok: true });
});
