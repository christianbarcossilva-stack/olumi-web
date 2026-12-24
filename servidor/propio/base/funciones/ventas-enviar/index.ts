// Unity Tech · el agente de ventas manda sus correos desde ventas@unitytech.uy (Titan, de HostGator).
// Pedido de Christian (27/11 y 28/11): que el agente haga la venta por correo, con tope de 15 por día.
// Código en servidor/supabase/ventas-enviar.ts del repositorio olumi-web.
import { createClient } from 'npm:@supabase/supabase-js@2';
import nodemailer from 'npm:nodemailer@6.9.16';

const pickKey = (dict, legacy) => { const l = Deno.env.get(legacy); if (l) return l; try { const d = JSON.parse(Deno.env.get(dict) || '{}'); return d.default || Object.values(d)[0]; } catch (_) { return undefined; } };
const ANON_KEY = pickKey('SUPABASE_PUBLISHABLE_KEYS', 'SUPABASE_ANON_KEY');
const SERVICE_KEY = pickKey('SUPABASE_SECRET_KEYS', 'SUPABASE_SERVICE_ROLE_KEY');
const URL_ = Deno.env.get('SUPABASE_URL');
const db = createClient(URL_, SERVICE_KEY);

const TOPE_DIA = 15;
const USER = Deno.env.get('SMTP_USER') || 'ventas@unitytech.uy';
const DE = `Unity Tech <${USER}>`;
const cors = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type', 'Access-Control-Allow-Methods': 'POST, OPTIONS' };
const json = (b, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { ...cors, 'Content-Type': 'application/json' } });
const emailOk = (e) => /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(String(e || '').trim());

function transporte() {
  const pass = Deno.env.get('SMTP_PASS');
  if (!pass) return null;
  return nodemailer.createTransport({
    host: Deno.env.get('SMTP_HOST') || 'smtp.titan.email',
    port: Number(Deno.env.get('SMTP_PORT') || 465),
    secure: true,
    auth: { user: USER, pass },
  });
}
// Firma de Unity Tech (pedido de Christian, 28/11). El teléfono se guarda en cobro_ajustes.firma_telefono.
const esc = (x) => String(x).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const linkear = (x) => esc(x).replace(/(?<![@\w.\/])(unitytech\.uy(?:\/[\w\-\/]*)?)/g, '<a href="https://$1" style="color:#E85D04;text-decoration:none">$1</a>');
function partes(msg, idioma) {
  const lineas = String(msg || '').replace(/\r/g, '').split('\n');
  const cuerpo = lineas.filter((l) => !/^\s*(Christian Barcos|Unity Tech)\s*[·|-]/i.test(l) && !/^\s*(Christian Barcos|Unity Tech|Equipo de Unity Tech)\s*$/i.test(l) && !/«?baja»?|descadastr|não (te )?escrev/i.test(l)).join('\n').trim();
  const baja = idioma === 'pt' ? 'Se preferir não receber mais mensagens, responda «baixa».'
    : 'Si preferís que no te escribamos más, respondé «baja» y listo.';
  return { cuerpo, baja };
}
// Ondi Scanner gratis en todas las firmas (Christian, 7/12: «que el agente de venta ponga por todos lados Ondi Scanner»)
const scannerTxt = (idioma) => idioma === 'pt' ? 'Grátis: Ondi Scanner, scanner de rede para Windows e Mac' : idioma === 'en' ? 'Free: Ondi Scanner, network scanner for Windows and Mac' : 'Gratis: Ondi Scanner, el escáner de red para Windows y Mac';
const SCANNER_URL = 'https://unitytech.uy/ondi/scanner/?desde=firma';
const firmaTxt = (tel, idioma) => `--\nUnity Tech\nSoporte IT y software · Montevideo, Uruguay\nventas@unitytech.uy${tel ? ' · ' + tel : ''} · unitytech.uy\nKliva · Olumi · Ondi\n${scannerTxt(idioma)}: unitytech.uy/ondi/scanner`;
const firmaHtml = (tel, idioma) => `
<table cellpadding="0" cellspacing="0" border="0" style="margin-top:22px;border-top:1px solid #e5e5e5;padding-top:14px;font-family:Arial,Helvetica,sans-serif">
  <tr>
    <td style="vertical-align:top;padding-right:12px"><img src="https://unitytech.uy/img/firma/unitytech.png" width="44" height="44" alt="Unity Tech" style="display:block;border-radius:9px"></td>
    <td style="vertical-align:top;font-size:13px;line-height:1.5;color:#444">
      <div style="font-size:15px;font-weight:bold;color:#111">Unity Tech</div>
      <div>Soporte IT y software · Montevideo, Uruguay</div>
      <div><a href="mailto:ventas@unitytech.uy" style="color:#E85D04;text-decoration:none">ventas@unitytech.uy</a>${tel ? ` · <a href="tel:${tel.replace(/\s/g, '')}" style="color:#E85D04;text-decoration:none">${tel}</a>` : ''} · <a href="https://unitytech.uy" style="color:#E85D04;text-decoration:none">unitytech.uy</a></div>
      <div style="color:#777"><a href="https://unitytech.uy/kliva" style="color:#777;text-decoration:none">Kliva</a> · <a href="https://unitytech.uy/olumi" style="color:#777;text-decoration:none">Olumi</a> · <a href="https://unitytech.uy/ondi" style="color:#777;text-decoration:none">Ondi</a></div>
      <div style="margin-top:6px"><a href="${SCANNER_URL}" style="color:#0a7fa3;text-decoration:none;font-weight:bold">${scannerTxt(idioma)} →</a></div>
    </td>
  </tr>
</table>`;
function armar(p, para, prueba, tel) {
  const { cuerpo, baja } = partes(p.mensaje, p.idioma);
  const html = `<div style="font-family:Arial,Helvetica,sans-serif;font-size:14px;line-height:1.55;color:#222;max-width:600px">`
    + cuerpo.split(/\n{2,}/).map((par) => `<p style="margin:0 0 12px">${linkear(par).replace(/\n/g, '<br>')}</p>`).join('')
    + firmaHtml(tel, p.idioma)
    + `<p style="margin:14px 0 0;font-size:11px;color:#999">${esc(baja)}</p></div>`;
  return {
    from: DE,
    to: para,
    replyTo: USER,
    subject: (prueba ? '[PRUEBA] ' : '') + String(p.asunto || 'Kliva · Unity Tech').slice(0, 150),
    text: `${cuerpo}\n\n${firmaTxt(tel, p.idioma)}\n\n${baja}`,
    html,
    headers: { 'List-Unsubscribe': `<mailto:${USER}?subject=baja>` },
  };
}

function hoyUY() { const d = new Date(Date.now() - 3 * 3600e3); d.setUTCHours(0, 0, 0, 0); return new Date(d.getTime() + 3 * 3600e3).toISOString(); }

// Quién puede llamarla (23/12, seguridad): solo el reloj de la base, con la llave de tareas (ondi_config, clave «tareas»; la crea funciones.sh).
// Si la llave no está cargada, no entra nadie.
async function esTarea(req) {
  const dio = req.headers.get('x-ut-tarea') || '';
  const { data } = await db.from('ondi_config').select('v').eq('k', 'tareas').maybeSingle();
  const va = String(data?.v || '');
  if (va.length < 32 || dio.length !== va.length) return false;
  let d = 0; for (let i = 0; i < va.length; i++) d |= va.charCodeAt(i) ^ dio.charCodeAt(i);
  return d === 0;
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  const body = await req.json().catch(() => ({}));
  if (!body.prueba && !(await esTarea(req))) return json({ error: 'No autorizado.' }, 401);   // las pruebas las revisa más abajo (administrador con sesión)
  const t = transporte();
  if (!t) return json({ error: 'Falta cargar SMTP_PASS en el servidor.' }, 500);
  const { data: aj } = await db.from('cobro_ajustes').select('valor').eq('clave', 'firma_telefono').maybeSingle();
  const tel = aj?.valor ? String(aj.valor) : '';

  if (body.prueba) {
    const userDb = createClient(URL_, ANON_KEY, { global: { headers: { Authorization: req.headers.get('Authorization') || '' } } });
    const { data: { user } } = await userDb.auth.getUser();
    const { data: adm } = user ? await db.from('platform_admins').select('user_id').eq('user_id', user.id).maybeSingle() : { data: null };
    if (!adm) return json({ error: 'Solo un administrador de la plataforma puede mandar pruebas.' }, 403);
    if (!emailOk(body.prueba)) return json({ error: 'Correo de prueba inválido.' }, 400);
    let q = db.from('ventas_prospectos').select('id,empresa,asunto,mensaje,idioma');
    q = body.id ? q.eq('id', String(body.id)) : q.eq('envio_estado', 'en_cola').order('puntaje', { ascending: false });
    let { data: p } = await q.limit(1).maybeSingle();
    if (!p) ({ data: p } = await db.from('ventas_prospectos').select('id,empresa,asunto,mensaje,idioma').order('puntaje', { ascending: false }).limit(1).maybeSingle());
    if (!p) return json({ error: 'No hay prospectos.' }, 404);
    try { const r = await t.sendMail(armar(p, String(body.prueba).trim(), true, tel)); return json({ ok: true, prueba: true, empresa: p.empresa, id: r.messageId }); }
    catch (e) { return json({ error: String(e?.message || e) }, 502); }
  }

  const { count } = await db.from('ventas_prospectos').select('id', { count: 'exact', head: true }).eq('envio_estado', 'enviado').gte('enviado_en', hoyUY());
  const quedan = Math.max(0, TOPE_DIA - (count || 0));
  if (!quedan) return json({ ok: true, enviados: 0, motivo: 'tope del día' });
  const { data: cola } = await db.from('ventas_prospectos').select('id,empresa,email,asunto,mensaje,estado,idioma')
    .eq('envio_estado', 'en_cola').order('puntaje', { ascending: false }).order('creado', { ascending: true }).limit(quedan);
  const hechos = [];
  for (const p of cola || []) {
    const ahora = new Date().toISOString();
    if (!emailOk(p.email) || !p.mensaje) {
      await db.from('ventas_prospectos').update({ envio_estado: 'error', envio_error: 'sin email válido o sin mensaje' }).eq('id', p.id);
      hechos.push({ empresa: p.empresa, ok: false }); continue;
    }
    if (p.estado === 'descartado') { await db.from('ventas_prospectos').update({ envio_estado: null }).eq('id', p.id); continue; }
    try {
      await t.sendMail(armar(p, p.email.trim(), false, tel));
      await db.from('ventas_prospectos').update({ envio_estado: 'enviado', enviado_en: ahora, envio_error: null,
        estado: p.estado === 'nuevo' ? 'contactado' : p.estado, contactado_en: ahora }).eq('id', p.id);
      hechos.push({ empresa: p.empresa, ok: true });
    } catch (e) {
      await db.from('ventas_prospectos').update({ envio_estado: 'error', envio_error: String(e?.message || e).slice(0, 300) }).eq('id', p.id);
      hechos.push({ empresa: p.empresa, ok: false });
    }
    await new Promise((r) => setTimeout(r, 4000));
  }
  return json({ ok: true, enviados: hechos.filter((h) => h.ok).length, hechos });
});
