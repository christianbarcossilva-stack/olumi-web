// Unity Tech · aviso por correo de un ingreso desde un equipo nuevo (Olumi y Ondi, mismas cuentas). Pendiente B4 del plan de seguridad.
// La llama SOLO la base (disparador ingreso_anotar de servidor/supabase/seguridad-1.66.sql, por adentro: api-gw:8000) con {sesion}.
// No hace falta clave: con el número de una sesión solo se puede mandar el aviso a su dueño, una vez y en los 15 minutos
// después de entrar (lo controla ingreso_aviso_datos en la base). Sin SMTP_PASS no manda nada y contesta correo:false.
import { createClient } from 'npm:@supabase/supabase-js@2';
import nodemailer from 'npm:nodemailer@6.9.16';

const pickKey = (dict, legacy) => { const l = Deno.env.get(legacy); if (l) return l; try { const d = JSON.parse(Deno.env.get(dict) || '{}'); return d.default || Object.values(d)[0]; } catch (_) { return undefined; } };
const db = createClient(Deno.env.get('SUPABASE_URL'), pickKey('SUPABASE_SECRET_KEYS', 'SUPABASE_SERVICE_ROLE_KEY'), { auth: { persistSession: false } });
const USER = Deno.env.get('SMTP_USER') || 'ventas@unitytech.uy';
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const json = (b, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { 'Content-Type': 'application/json' } });
const esc = (x) => String(x ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
// «Chrome en Windows», «Safari en iPhone», «App de Olumi en iPhone»: lo mismo que muestra la app (/seguridad.js)
function equipo(ua = '') {
  const so = /iPhone/.test(ua) ? 'iPhone' : /iPad/.test(ua) ? 'iPad' : /Android/.test(ua) ? 'Android' : /Mac OS X|Macintosh/.test(ua) ? 'Mac' : /Windows/.test(ua) ? 'Windows' : /CrOS/.test(ua) ? 'Chromebook' : /Linux/.test(ua) ? 'Linux' : '';
  const app = /Olumi/i.test(ua) ? 'App de Olumi' : /Ondi/i.test(ua) ? 'App de Ondi' : '';
  const nav = app || (/Edg\//.test(ua) ? 'Edge' : /OPR\//.test(ua) ? 'Opera' : /Firefox\//.test(ua) ? 'Firefox' : /Chrome\//.test(ua) ? 'Chrome' : /Safari\//.test(ua) ? 'Safari' : '');
  return nav && so ? `${nav} en ${so}` : nav || so || 'Un equipo que no reconocemos';
}
const p = (t) => `<p style="margin:0 0 16px;font-size:16px;line-height:1.55;color:#191817">${t}</p>`;
const boton = (h, t) => `<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:8px 0 22px"><tr><td style="border-radius:999px;background:#191817"><a href="${h}" style="display:inline-block;padding:14px 26px;font-size:16px;font-weight:600;color:#f3f0eb;text-decoration:none;border-radius:999px">${t}</a></td></tr></table>`;

Deno.serve(async (req) => {
  if (req.method !== 'POST') return json({ error: 'Solo POST' }, 405);
  const { sesion } = await req.json().catch(() => ({}));
  if (!UUID.test(sesion || '')) return json({ error: 'Pedido incompleto.' }, 400);
  const pass = Deno.env.get('SMTP_PASS');
  if (!pass) return json({ ok: true, correo: false });   // el correo del servidor todavía no está prendido: la entrada ya quedó anotada igual
  const { data: d, error } = await db.rpc('ingreso_aviso_datos', { s: sesion });
  if (error) return json({ error: 'No se pudo leer.' }, 500);
  if (!d?.email) return json({ ok: true, correo: false, motivo: 'ya avisado o vencido' });
  const eq = equipo(d.equipo), cuando = new Date(d.cuando).toLocaleString('es-UY', { timeZone: 'America/Montevideo', weekday: 'long', day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
  const hola = d.nombre ? `Hola, ${esc(String(d.nombre).split(' ')[0])}:` : 'Hola:';
  const html = `<!doctype html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light dark"></head>
<body style="margin:0;padding:0;background:#f3f0eb;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:#f3f0eb"><tr><td align="center" style="padding:32px 16px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:520px">
<tr><td style="padding:0 6px 18px;font-size:17px;font-weight:600;color:#191817;letter-spacing:-.01em"><span style="display:inline-block;width:11px;height:11px;background:#ff6a13;transform:rotate(45deg);margin:0 10px 1px 3px"></span>Unity Tech</td></tr>
<tr><td style="background:#ffffff;border-radius:18px;padding:30px 28px 24px">
<h1 style="margin:0 0 16px;font-size:24px;line-height:1.2;font-weight:600;letter-spacing:-.02em;color:#191817">Nuevo ingreso a tu cuenta</h1>
${p(hola)}${p(`Alguien entró a tu cuenta de Unity Tech (<b>${esc(d.email)}</b>) desde un equipo que no habías usado:`)}
<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:0 0 18px;font-size:15px;line-height:1.6;color:#191817"><tr><td style="color:#7f7a73;padding-right:14px;vertical-align:top">Equipo</td><td><b>${esc(eq)}</b></td></tr><tr><td style="color:#7f7a73;padding-right:14px;vertical-align:top">Cuándo</td><td>${esc(cuando)} (hora de Uruguay)</td></tr>${d.ip ? `<tr><td style="color:#7f7a73;padding-right:14px;vertical-align:top">Dirección</td><td>${esc(d.ip)}</td></tr>` : ''}</table>
${p('<b>Si fuiste vos</b>, no tenés que hacer nada.')}${p('<b>Si no fuiste vos</b>, entrá ya, cambiá la contraseña y en <b>Ajustes → Seguridad</b> tocá «Cerrar sesión en los otros equipos». Para que no alcance con la contraseña, activá la doble verificación.')}
${boton('https://unitytech.uy/olumi/app/', 'Revisar mi cuenta en Olumi')}<p style="margin:0;font-size:13px;line-height:1.5;color:#7f7a73">¿Usás Ondi? Es la misma cuenta: <a href="https://unitytech.uy/ondi/app/" style="color:#7f7a73">unitytech.uy/ondi/app</a></p>
</td></tr>
<tr><td style="padding:18px 6px 0;font-size:13px;line-height:1.5;color:#7f7a73">Te avisamos cada vez que tu cuenta se usa en un equipo nuevo. Unity Tech nunca te va a pedir la contraseña ni el código por correo.<br>Unity Tech · Olumi, Ondi y Kliva · <a href="https://unitytech.uy" style="color:#7f7a73">unitytech.uy</a></td></tr>
</table></td></tr></table></body></html>`;
  const text = `${hola.replace(/&[a-z]+;/g, '')}\n\nAlguien entró a tu cuenta de Unity Tech (${d.email}) desde un equipo que no habías usado:\nEquipo: ${eq}\nCuándo: ${cuando} (hora de Uruguay)${d.ip ? `\nDirección: ${d.ip}` : ''}\n\nSi fuiste vos, no tenés que hacer nada.\nSi no fuiste vos, entrá ya, cambiá la contraseña y en Ajustes → Seguridad tocá «Cerrar sesión en los otros equipos».\n\nOlumi: https://unitytech.uy/olumi/app/\nOndi: https://unitytech.uy/ondi/app/\n\nUnity Tech nunca te va a pedir la contraseña ni el código por correo.`;
  try {
    const t = nodemailer.createTransport({ host: Deno.env.get('SMTP_HOST') || 'smtp.titan.email', port: Number(Deno.env.get('SMTP_PORT') || 465), secure: true, auth: { user: USER, pass } });
    await t.sendMail({ from: `Unity Tech <${USER}>`, to: d.email, subject: `Nuevo ingreso a tu cuenta: ${eq}`, text, html });
    return json({ ok: true, correo: true });
  } catch (_) { return json({ ok: false, correo: false }, 502); }
});
