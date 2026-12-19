// Unity Tech · licencias de Kliva en línea (versión 2, 3/12/2026).
//   GET  ?c=<clave>   el cliente (o su Kliva) abre su enlace y ve la licencia vigente (la clave del enlace es el permiso)
//   GET  ?pub=1       clave pública con la que Kliva comprueba estas licencias
//   POST {org}        con la clave secreta del servidor: la llama mp-webhook cuando entra un cobro de Kliva.
//                     Emite o renueva la licencia de esa empresa según su suscripción y, si es nueva o cambió el plan,
//                     le manda el enlace por correo a los dueños y administradores.
//   POST {cliente…}   un administrador de Unity Tech emite o renueva una licencia a mano (con su sesión)
// La licencia vence el día pagado más los días de gracia (cobro_ajustes.gracia_dias): si no se paga, Kliva vuelve a 2 equipos
// y, si tiene más, queda «solo para mirar». Con cada cobro la licencia se renueva sola y Kliva la toma del enlace.
// La clave privada se crea sola la primera vez y queda en la bóveda de Supabase; nunca sale de acá.
// Secretos: SMTP_PASS (la misma de ventas-enviar). No pide sesión del proveedor: valida adentro.
import { createClient } from 'npm:@supabase/supabase-js@2';
import nodemailer from 'npm:nodemailer@6.9.16';
import { nuevaClave, pem, firmar, masMeses } from './licencia.js';

const pickKey = (dict, legacy) => { const l = Deno.env.get(legacy); if (l) return l; try { const d = JSON.parse(Deno.env.get(dict) || '{}'); return d.default || Object.values(d)[0]; } catch (_) { return undefined; } };
const SERVICE_KEY = pickKey('SUPABASE_SECRET_KEYS', 'SUPABASE_SERVICE_ROLE_KEY');
const DIA = 86400e3;
const ENLACE = (c: string) => `https://unitytech.uy/kliva/licencia/?c=${c}`;
// Equipos que trae cada plan (cobro_planes, app kliva); los extra se suman
const EQUIPOS: Record<string, number> = { basico: 5, pro: 15, empresa: 40, corporativo: 40, instaladora: 60 };   // instaladora: plan viejo, ya no se vende (3/12)

const ORIGENES = ['https://unitytech.uy', 'https://www.unitytech.uy'];
const cors = (req: Request) => ({
  'access-control-allow-origin': ORIGENES.includes(req.headers.get('origin') ?? '') ? req.headers.get('origin')! : '*',
  'access-control-allow-headers': 'authorization, content-type, apikey, x-client-info', 'access-control-allow-methods': 'GET, POST, OPTIONS', vary: 'origin',
});
const db = () => createClient(Deno.env.get('SUPABASE_URL')!, SERVICE_KEY, { auth: { persistSession: false } });
const limpio = (v: unknown, max: number) => String(v ?? '').replace(/\s+/g, ' ').trim().slice(0, max);
const otraClave = () => crypto.randomUUID().replace(/-/g, '') + crypto.randomUUID().replace(/-/g, '');

async function clave(s: ReturnType<typeof db>) {
  let { data, error } = await s.rpc('kliva_clave_firma');
  if (error) throw error;
  if (!data) {
    await s.rpc('kliva_clave_firma', { nueva: JSON.stringify(await nuevaClave()) }); // si otro pedido la creó primero, vale la suya
    ({ data, error } = await s.rpc('kliva_clave_firma'));
    if (error || !data) throw error ?? new Error('sin clave');
  }
  return JSON.parse(data);
}

// ── Correo con el enlace (desde ventas@, igual que ventas-enviar) ─────────────
async function mandar(para: string[], empresa: string, plan: string, equipos: number, hasta: number, c: string, cambio: boolean) {
  const pass = Deno.env.get('SMTP_PASS');
  if (!pass || !para.length) return false;
  const user = Deno.env.get('SMTP_USER') || 'ventas@unitytech.uy';
  const t = nodemailer.createTransport({ host: Deno.env.get('SMTP_HOST') || 'smtp.titan.email', port: Number(Deno.env.get('SMTP_PORT') || 465), secure: true, auth: { user, pass } });
  const fecha = new Date(hasta).toLocaleDateString('es-UY', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'America/Montevideo' });
  const text = [
    'Hola:',
    '',
    `${cambio ? 'Tu licencia de Kliva cambió' : 'Ya está activa tu licencia de Kliva'} para ${empresa}: plan ${plan}, hasta ${equipos} equipos, con personas sin límite.`,
    '',
    'Para cargarla, entrá a tu Kliva con el usuario de la instaladora y andá a Instaladora → Licencia y usuarios → «Cargar una licencia». Pegá este enlace:',
    '',
    ENLACE(c),
    '',
    'Si tu Kliva tiene internet, desde ahí la renueva solo cada vez que se cobra el mes: no hace falta volver a cargarla.',
    `Si no tiene internet, abrí el mismo enlace después de cada pago y copiá la licencia nueva. La de hoy vale hasta el ${fecha}.`,
    '',
    'También la ves en https://unitytech.uy/kliva/cuenta/ con tu cuenta Unity Tech.',
    '',
    'Este enlace es solo para tu empresa: no lo publiques.',
    '',
    'Cualquier duda, respondé este correo.',
    'Unity Tech',
  ].join('\n');
  await t.sendMail({ from: `Kliva · Unity Tech <${user}>`, to: para.join(', '), replyTo: 'soporte@unitytech.uy',
    subject: `Tu licencia de Kliva · ${plan} · ${empresa}`.slice(0, 150), text });
  return true;
}

// ── Emisión por pago: la llama mp-webhook ────────────────────────────────────
async function porPago(s: ReturnType<typeof db>, org: string) {
  const { data: sub } = await s.from('suscripciones').select('plan, extra, pago_hasta').eq('org_id', org).eq('app', 'kliva').maybeSingle();
  if (!sub?.pago_hasta) return { omitida: 'La empresa no tiene un pago de Kliva' };
  const base = EQUIPOS[sub.plan];
  if (!base) return { omitida: `Plan desconocido: ${sub.plan}` };
  const [{ data: o }, { data: p }, { data: g }] = await Promise.all([
    s.from('orgs').select('name').eq('id', org).single(),
    s.from('cobro_planes').select('nombre').eq('app', 'kliva').eq('id', sub.plan).maybeSingle(),
    s.rpc('cobro_gracia'),
  ]);
  const plan = p?.nombre || sub.plan, equipos = base + Math.max(0, Number(sub.extra) || 0);
  const hasta = Date.parse(sub.pago_hasta) + (Number(g) || 14) * DIA;
  const { data: ant } = await s.from('kliva_licencias').select('id, clave, plan, equipos, hasta')
    .eq('org_id', org).eq('estado', 'activa').order('creado', { ascending: false }).limit(1).maybeSingle();
  if (ant && ant.plan === plan && ant.equipos === equipos && ant.hasta && Date.parse(ant.hasta) >= hasta) return { igual: ant.id };

  const { data: ms } = await s.from('members').select('email').eq('org_id', org).in('role', ['owner', 'admin']);
  const para = [...new Set((ms || []).map((m) => String(m.email || '').trim().toLowerCase()).filter((e) => /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(e)))];
  const { id, token: licencia } = await firmar(await clave(s), { customer: o?.name || 'Empresa', plan, maxDevices: equipos, expires: hasta });
  if (ant) await s.from('kliva_licencias').update({ estado: 'reemplazada', clave: otraClave() }).eq('id', ant.id);
  const { data: nueva, error } = await s.from('kliva_licencias').insert({
    org_id: org, cliente: o?.name || 'Empresa', plan, equipos, hasta: new Date(hasta).toISOString(), licencia, licencia_id: id,
    origen: 'pago', email: para.join(', ') || null, ...(ant && { clave: ant.clave }),
  }).select('id, clave').single();
  if (error) throw error;
  // Correo solo la primera vez o si cambió el plan o los equipos; la renovación de cada mes la toma Kliva del enlace
  const cambio = !!ant && (ant.plan !== plan || ant.equipos !== equipos);
  if (!ant || cambio) {
    try {
      if (await mandar(para, o?.name || 'tu empresa', plan, equipos, hasta, nueva.clave, cambio)) {
        await s.from('kliva_licencias').update({ enviada_en: new Date().toISOString() }).eq('id', nueva.id);
      }
    } catch (e) { console.error('correo de la licencia', e); }
  }
  return { emitida: nueva.id, renovada: !!ant, equipos, hasta: new Date(hasta).toISOString() };
}

Deno.serve(async (req) => {
  const url = new URL(req.url), h = cors(req);
  const json = (status: number, data: unknown) => new Response(JSON.stringify(data), { status, headers: { ...h, 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' } });
  if (req.method === 'OPTIONS') return new Response(null, { headers: h });
  try {
    const s = db();
    if (req.method === 'GET' && url.searchParams.has('pub')) return json(200, { publicKey: pem((await clave(s)).spki) });
    if (req.method === 'GET') {
      const c = url.searchParams.get('c') ?? '';
      if (!/^[a-f0-9]{64}$/.test(c)) return json(404, { error: 'Este enlace no es válido' });
      const { data } = await s.from('kliva_licencias').select('cliente, plan, equipos, hasta, estado, licencia').eq('clave', c).eq('estado', 'activa').maybeSingle();
      // el panel master muestra cuándo la pidió Kliva por última vez (master-1912.sql suma la columna; sin ella, esto no hace nada)
      if (data) await s.from('kliva_licencias').update({ visto: new Date().toISOString() }).eq('clave', c).eq('estado', 'activa');
      return data ? json(200, data) : json(404, { error: 'Este enlace no es válido' });
    }
    if (req.method !== 'POST') return json(405, { error: 'Método no admitido' });

    const token = /^Bearer (.+)$/.exec(req.headers.get('authorization') ?? '')?.[1];
    const b = await req.json().catch(() => ({}));
    // El servidor mismo (mp-webhook): emitir según el pago
    if (token && SERVICE_KEY && token === SERVICE_KEY) {
      if (!/^[0-9a-f-]{36}$/.test(String(b.org || ''))) return json(400, { error: 'Falta la empresa' });
      return json(200, await porPago(s, b.org));
    }

    const { data: who } = token ? await s.auth.getUser(token) : { data: { user: null } };
    if (!who?.user) return json(401, { error: 'Iniciá sesión' });
    const { data: admin } = await s.from('platform_admins').select('user_id').eq('user_id', who.user.id).maybeSingle();
    if (!admin) return json(403, { error: 'Solo administradores de Unity Tech' });

    const cliente = limpio(b.cliente, 120), plan = limpio(b.plan, 40), equipos = Number(b.equipos), meses = Number(b.meses);
    if (!cliente || !plan) return json(400, { error: 'Faltan el cliente o el plan' });
    if (!Number.isInteger(equipos) || equipos < 1 || equipos > 5000) return json(400, { error: 'La cantidad de equipos va de 1 a 5000' });
    if (!Number.isInteger(meses) || meses < 1 || meses > 36) return json(400, { error: 'El plazo va de 1 a 36 meses' });

    // renovar: sigue desde el vencimiento de la anterior si todavía no venció
    let desde = Date.now(), anterior = null;
    if (b.renueva) {
      ({ data: anterior } = await s.from('kliva_licencias').select('id, hasta, clave, prospecto_id, email, pais, org_id').eq('id', b.renueva).maybeSingle());
      if (!anterior) return json(404, { error: 'Esa licencia ya no existe' });
      if (anterior.hasta && Date.parse(anterior.hasta) > desde) desde = Date.parse(anterior.hasta);
    }
    const hasta = masMeses(desde, meses);
    const { id, token: licencia } = await firmar(await clave(s), { customer: cliente, plan, maxDevices: equipos, expires: hasta });
    const fila = {
      cliente, plan, equipos, hasta: new Date(hasta).toISOString(), licencia, licencia_id: id, origen: 'panel', emitida_por: who.user.id,
      email: limpio(b.email ?? anterior?.email, 160) || null, pais: limpio(b.pais ?? anterior?.pais, 60) || null,
      org_id: b.org_id ?? anterior?.org_id ?? null,
      prospecto_id: b.prospecto_id ?? anterior?.prospecto_id ?? null, notas: limpio(b.notas, 500) || null,
      ...(anterior && { clave: anterior.clave }), // el cliente conserva su enlace: ahí ve la licencia nueva
    };
    if (anterior) await s.from('kliva_licencias').update({ estado: 'reemplazada', clave: otraClave() }).eq('id', anterior.id);
    const { data: nueva, error } = await s.from('kliva_licencias').insert(fila).select('id, cliente, plan, equipos, hasta, estado, clave, creado, email, pais, prospecto_id, origen').single();
    if (error) throw error;
    if (fila.prospecto_id) await s.from('ventas_prospectos').update({ estado: 'cliente' }).eq('id', fila.prospecto_id);
    return json(200, { ...nueva, enlace: ENLACE(nueva.clave) });
  } catch (e) {
    console.error(e);
    return json(500, { error: 'No se pudo completar. Probá de nuevo.' });
  }
});
