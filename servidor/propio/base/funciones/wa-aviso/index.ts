// Olumi · avisos de la visita al cliente por el WhatsApp oficial de la empresa (1.63).
// Sale solo cuando la empresa lo prendió en Ajustes › Automatizaciones (vienen apagados):
//   camino  → al tocar «Salí para allá»: quién va, de qué empresa y a qué hora llega
//   llego   → al marcar la llegada
//   termino → al terminar el trabajo
// Usa plantillas aprobadas por Meta (salen aunque el cliente no haya escrito en 24 h). El texto lo arma este
// servidor con los datos de la base: la app solo dice qué visita, qué aviso y la hora estimada.
// Cada aviso queda anotado en la visita (trabajos.avisos). Plantillas (categoría Utilidad, idioma «es»):
//   olumi_en_camino           Hola {{1}}, {{2}} de {{3}} ya salió para tu visita y llega a eso de las {{4}}. Si necesitás algo, respondé este mensaje.
//                             + botón «Ver la visita» → https://unitytech.uy/olumi/app/   (si el cliente tiene acceso al portal)
//   olumi_en_camino_simple    el mismo texto, sin el botón
//   olumi_llego               Hola {{1}}, {{2}} de {{3}} ya llegó para tu visita. Cualquier cosa, respondé este mensaje.
//   olumi_termino             Hola {{1}}, {{2}} de {{3}} terminó el trabajo de hoy. Si algo no quedó bien, respondé este mensaje y lo vemos. ¡Gracias!
import { createClient } from 'npm:@supabase/supabase-js@2';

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
const STAFF = ['owner', 'admin', 'encargado', 'tecnico', 'subcontratista'];
const LIDER = ['owner', 'admin', 'encargado'];
const digits = (s) => String(s || '').replace(/\D/g, '');
const toWa = (tel) => { let d = digits(tel); if (d.startsWith('00')) d = d.slice(2); return d.startsWith('598') ? d : '598' + d.replace(/^0/, ''); };
const corto = (s, n = 40) => String(s || '').replace(/\s+/g, ' ').trim().slice(0, n);
const primero = (s) => corto(s).split(' ')[0];
const TOPE = { camino: 3, llego: 1, termino: 1 };   // cuántas veces por visita

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  const url = Deno.env.get('SUPABASE_URL');
  const userDb = createClient(url, ANON_KEY, { global: { headers: { Authorization: req.headers.get('Authorization') || '' } } });
  const { data: { user } } = await userDb.auth.getUser();
  if (!user) return json({ error: 'Iniciá sesión de nuevo.' }, 401);
  const db = createClient(url, SERVICE_KEY);
  const { org, trabajo, tipo, eta } = await req.json().catch(() => ({}));
  if (!TOPE[tipo] || !trabajo) return json({ error: 'Falta qué aviso mandar.' }, 400);
  if (tipo === 'camino' && !/^([01]\d|2[0-3]):[0-5]\d$/.test(String(eta || ''))) return json({ error: 'Falta la hora de llegada.' }, 400);

  const { data: m } = await db.from('members').select('role,display_name').eq('org_id', org).eq('user_id', user.id).maybeSingle();
  if (!m || !STAFF.includes(m.role)) return json({ error: 'No tenés permiso para mandar avisos.' }, 403);
  const { data: ok } = await db.rpc('org_has', { o: org, f: 'whatsapp' });
  if (!ok) return json({ error: 'WhatsApp automático no está incluido en el plan.' }, 403);
  const { data: num } = await db.from('wa_numbers').select('*').eq('org_id', org).maybeSingle();
  if (!num) return json({ error: 'sin_whatsapp' });

  const doc = (col, id) => db.from('docs').select('data').match({ org_id: org, col, id: String(id) }).maybeSingle().then((r) => r.data?.data || null);
  const [cfg, j] = await Promise.all([doc('config', 'empresa'), doc('trabajos', trabajo)]);
  if (!cfg?.autos?.wa?.[tipo]) return json({ error: 'apagado' });   // la empresa no lo prendió
  if (!j) return json({ error: 'No está la visita.' }, 404);
  if (!(j.tecnicos || []).includes(user.id) && !LIDER.includes(m.role)) return json({ error: 'La visita no es tuya.' }, 403);
  const hoy = new Date().toLocaleDateString('en-CA', { timeZone: 'America/Montevideo' });
  if (j.fecha !== hoy) return json({ error: 'Solo se avisa el día de la visita.' }, 400);
  const st = j.estado || 'programado';
  if ((tipo === 'camino' && (st !== 'programado' || !j.salio)) || (tipo === 'llego' && st !== 'en_curso') || (tipo === 'termino' && st !== 'terminado')) return json({ error: 'La visita no está en ese paso.' }, 409);
  const ya = (j.avisos || []).filter((a) => a.k === tipo && a.canal === 'auto');
  if (ya.length >= TOPE[tipo]) return json({ error: 'Ya se le mandó ese aviso.' }, 409);
  if (ya.some((a) => Date.now() - Number(a.at || 0) < 120e3)) return json({ error: 'Se acaba de mandar: esperá un par de minutos.' }, 429);

  const cli = j.clienteId ? await doc('clientes', j.clienteId) : null;
  const tel = cli?.telefono || j.contactoWeb?.telefono || '';
  if (digits(tel).length < 8) return json({ error: 'El cliente no tiene celular cargado.' });
  const nom = primero(cli?.contacto || cli?.nombre || j.contactoWeb?.nombre || j.clienteNombre) || 'qué tal';
  const yo = primero(m.display_name) || 'El técnico';
  let empresa = corto(cfg.nombre, 60);
  if (!empresa) { const { data: o } = await db.from('orgs').select('name').eq('id', org).maybeSingle(); empresa = corto(o?.name, 60) || 'tu proveedor'; }
  let portal = false;
  if (tipo === 'camino' && j.clienteId) { const { data: pm } = await db.from('members').select('user_id').eq('org_id', org).eq('role', 'cliente').eq('client_id', j.clienteId).limit(1); portal = !!pm?.length; }
  const name = tipo === 'camino' ? (portal ? 'olumi_en_camino' : 'olumi_en_camino_simple') : tipo === 'llego' ? 'olumi_llego' : 'olumi_termino';
  const params = [nom, yo, empresa, ...(tipo === 'camino' ? [eta] : [])].map((text) => ({ type: 'text', text }));

  const r = await fetch(`${GRAPH}/${num.phone_number_id}/messages`, {
    method: 'POST', headers: { Authorization: `Bearer ${num.access_token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ messaging_product: 'whatsapp', to: toWa(tel), type: 'template', template: { name, language: { code: 'es' }, components: [{ type: 'body', parameters: params }] } }),
  });
  const d = await r.json().catch(() => ({}));
  if (!r.ok) {
    console.error('wa-aviso', r.status, JSON.stringify(d));
    return json({ error: d?.error?.code === 132001 ? 'Falta aprobar la plantilla en Meta.' : 'WhatsApp no aceptó el aviso.' }, 502);
  }
  // queda anotado en la visita (la app suma lo mismo a su copia, con el mismo id)
  const a = { k: tipo, at: Date.now(), canal: 'auto', por: user.id, id: d.messages?.[0]?.id || 'wa-' + Date.now().toString(36), ...(tipo === 'camino' ? { eta } : {}) };
  const cur = (await doc('trabajos', trabajo)) || j;
  await db.from('docs').update({ data: { ...cur, avisos: [...(cur.avisos || []), a].slice(-20) }, updated_at: new Date().toISOString() }).match({ org_id: org, col: 'trabajos', id: String(trabajo) });
  return json({ ok: true, ...a });
});
