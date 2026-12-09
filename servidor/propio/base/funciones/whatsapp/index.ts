// Olumi · WhatsApp automático (Meta Cloud API).
// Cada mensaje que llega al número de la empresa se convierte en un ticket,
// o se suma al ticket abierto de ese cliente. Llega en vivo a todos los celulares.
// Secretos: WA_VERIFY_TOKEN (una palabra que inventás) y WA_APP_SECRET (de la app de Meta).
// Esta función NO pide sesión (desactivá "Enforce JWT verification").
import { createClient } from 'npm:@supabase/supabase-js@2';

// Claves del proyecto: sirve tanto con las claves nuevas (sb_publishable / sb_secret) como con las viejas
const pickKey = (dict, legacy) => { const l = Deno.env.get(legacy); if (l) return l; try { const d = JSON.parse(Deno.env.get(dict) || '{}'); return d.default || Object.values(d)[0]; } catch (_) { return undefined; } };
const ANON_KEY = pickKey('SUPABASE_PUBLISHABLE_KEYS', 'SUPABASE_ANON_KEY');
const SERVICE_KEY = pickKey('SUPABASE_SECRET_KEYS', 'SUPABASE_SERVICE_ROLE_KEY');

const db = createClient(Deno.env.get('SUPABASE_URL'), SERVICE_KEY);
const GRAPH = 'https://graph.facebook.com/v22.0';
const URGENTE = /urgen|emergenc|robo|incendio|se cort[oó]|sin internet|no anda nada|no funciona nada|ya mismo|cuanto antes/i;
const digits = (s) => String(s || '').replace(/\D/g, '');
const last8 = (s) => digits(s).slice(-8);
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);

async function hmacHex(secret, msg) {
  const k = await crypto.subtle.importKey('raw', new TextEncoder().encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const sig = await crypto.subtle.sign('HMAC', k, new TextEncoder().encode(msg));
  return [...new Uint8Array(sig)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

function textOf(m) {
  switch (m.type) {
    case 'text': return m.text?.body || '';
    case 'image': return '📷 Foto' + (m.image?.caption ? ': ' + m.image.caption : '');
    case 'video': return '🎥 Video' + (m.video?.caption ? ': ' + m.video.caption : '');
    case 'audio': return '🎤 Audio (escuchalo en WhatsApp)';
    case 'document': return '📄 ' + (m.document?.filename || 'Documento');
    case 'location': return `📍 Ubicación: https://maps.google.com/?q=${m.location?.latitude},${m.location?.longitude}` + (m.location?.address ? ' · ' + m.location.address : '');
    case 'button': return m.button?.text || '';
    case 'interactive': return m.interactive?.button_reply?.title || m.interactive?.list_reply?.title || '';
    default: return `[${m.type}]`;
  }
}

async function send(num, to, body) {
  const r = await fetch(`${GRAPH}/${num.phone_number_id}/messages`, {
    method: 'POST', headers: { Authorization: `Bearer ${num.access_token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ messaging_product: 'whatsapp', to, type: 'text', text: { body } }),
  });
  if (!r.ok) console.error('respuesta automática', r.status, await r.text());
}

async function handle(num, m, contact) {
  const org = num.org_id, from = digits(m.from), text = textOf(m).trim();
  if (!text) return;
  // Ya procesado (Meta a veces reenvía el mismo aviso)
  const { data: dup } = await db.from('docs').select('id').eq('org_id', org).eq('col', 'tickets').contains('data', { chat: [{ id: m.id }] }).limit(1);
  if (dup && dup.length) return;
  const ts = Number(m.timestamp) * 1000 || Date.now();
  const line = { id: m.id, dir: 'in', text, ts, name: contact?.profile?.name || '' };

  const { data: rows } = await db.from('docs').select('col,id,data').eq('org_id', org).in('col', ['clientes', 'tickets', 'config']);
  const clientes = (rows || []).filter((r) => r.col === 'clientes');
  const tickets = (rows || []).filter((r) => r.col === 'tickets');
  const cfg = (rows || []).find((r) => r.col === 'config' && r.id === 'empresa')?.data || {};
  let cli = clientes.find((c) => last8(c.data.telefono) && last8(c.data.telefono) === last8(from));

  // ¿Hay un ticket abierto de este número o de este cliente en los últimos 3 días? Se suma ahí.
  const abierto = tickets
    .filter((t) => !['resuelto', 'cerrado'].includes(t.data.estado || 'nuevo'))
    .filter((t) => digits(t.data.waFrom) === from || (cli && t.data.clienteId === cli.id))
    .filter((t) => ts - Number(t.data.actualizado || t.data.creado || 0) < 3 * 864e5)
    .sort((a, b) => Number(b.data.actualizado || b.data.creado) - Number(a.data.actualizado || a.data.creado))[0];
  if (abierto) {
    const d = { ...abierto.data, chat: [...(abierto.data.chat || []), line], mensaje: [abierto.data.mensaje, text].filter(Boolean).join('\n'), actualizado: Date.now() };
    if (URGENTE.test(text) && d.tipo !== 'emergencia') d.tipo = 'emergencia';
    await db.from('docs').update({ data: d, updated_at: new Date().toISOString() }).match({ org_id: org, col: 'tickets', id: abierto.id });
    return;
  }

  if (!cli) {
    const id = uid();
    const data = { nombre: line.name || '+' + from, telefono: '+' + from, creado: Date.now(), notas: 'Creado solo desde WhatsApp' };
    await db.from('docs').insert({ org_id: org, col: 'clientes', id, data });
    cli = { id, data };
  }
  const max = Math.max(0, ...tickets.map((t) => parseInt(String(t.data.numero || '').replace(/\D/g, ''), 10) || 0));
  const numero = 'T-' + String(max + 1).padStart(4, '0');
  const tipo = URGENTE.test(text) ? 'emergencia' : 'consulta';
  const ticket = {
    numero, titulo: text.split('\n')[0].slice(0, 80) || 'Mensaje de WhatsApp', descripcion: text, mensaje: text,
    origen: 'WhatsApp', tipo, estado: 'nuevo', clienteId: cli.id, responsable: '',
    creado: Date.now(), actualizado: Date.now(), waFrom: from, waNombre: line.name, chat: [line],
  };
  await db.from('docs').insert({ org_id: org, col: 'tickets', id: uid(), data: ticket });

  if (num.auto_reply) {
    const nm = (line.name || '').split(' ')[0];
    const co = cfg.nombre || 'nuestro equipo';
    await send(num, from, `Hola${nm ? ' ' + nm : ''}, recibimos tu mensaje en ${co}. Tu número de pedido es ${numero}. ${tipo === 'emergencia' ? 'Lo tomamos como urgente y te contactamos enseguida.' : 'Te respondemos a la brevedad.'}`);
  }
}

Deno.serve(async (req) => {
  const u = new URL(req.url);
  // Verificación inicial que hace Meta al configurar el webhook
  if (req.method === 'GET') {
    const ok = u.searchParams.get('hub.mode') === 'subscribe' && u.searchParams.get('hub.verify_token') === Deno.env.get('WA_VERIFY_TOKEN');
    return ok ? new Response(u.searchParams.get('hub.challenge') || '') : new Response('no', { status: 403 });
  }
  const raw = await req.text();
  const secret = Deno.env.get('WA_APP_SECRET');
  if (!secret) return new Response('falta WA_APP_SECRET', { status: 500 });
  {
    const sig = (req.headers.get('x-hub-signature-256') || '').replace(/^sha256=/, '');
    if (!sig || (await hmacHex(secret, raw)) !== sig) return new Response('firma inválida', { status: 401 });
  }
  let body = {}; try { body = JSON.parse(raw); } catch (_) { return new Response('ok'); }
  for (const e of body.entry || []) for (const ch of e.changes || []) {
    const v = ch.value || {};
    if (!v.messages || !v.metadata) continue;
    const { data: num } = await db.from('wa_numbers').select('*').eq('phone_number_id', v.metadata.phone_number_id).maybeSingle();
    if (!num) continue;
    const { data: ok } = await db.rpc('org_has', { o: num.org_id, f: 'whatsapp' });
    if (!ok) continue;
    for (const m of v.messages) {
      const contact = (v.contacts || []).find((c) => digits(c.wa_id) === digits(m.from));
      try { await handle(num, m, contact); } catch (err) { console.error('mensaje', m.id, err); }
    }
  }
  return new Response('ok');
});
