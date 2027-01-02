// Ondi · el informe del mes que sale solo. La llama la base el día 1 (y el 2 y el 3, por si algo falló) con la clave interna: { accion: 'mensual' } + x-ondi-cron.
// Solo para los clientes donde la instaladora lo prendió (ondi_sites.data.informe.auto) y a quien ella puso. Sale por el mismo camino que los avisos:
// el webhook de n8n ('webhook_avisos' en ondi_config), con tipo 'informe', asunto, texto y html. Cada mes se reserva antes de mandar (ondi_informe_tomar): no sale dos veces.
// Sin "Verify JWT".
import { createClient } from 'npm:@supabase/supabase-js@2';
import { correo, cuenta, limites, mesAnterior } from './informe.js';

const pickKey = (dict: string, legacy: string) => { const l = Deno.env.get(legacy); if (l) return l; try { const d = JSON.parse(Deno.env.get(dict) || '{}'); return d.default || Object.values(d)[0]; } catch (_) { return undefined; } };
const db = createClient(Deno.env.get('SUPABASE_URL') as string, pickKey('SUPABASE_SECRET_KEYS', 'SUPABASE_SERVICE_ROLE_KEY') as string);
const json = (b: unknown, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { 'Content-Type': 'application/json' } });
const bien = <T,>(r: { data: T; error: any }) => { if (r.error) throw r.error; return r.data; };

Deno.serve(async (req) => {
  const b = await req.json().catch(() => ({}));
  try {
    const C = Object.fromEntries((bien(await db.from('ondi_config').select('k,v').in('k', ['cron', 'webhook_avisos'])) || []).map((r: any) => [r.k, r.v]));
    if (!C.cron || req.headers.get('x-ondi-cron') !== C.cron) return json({ error: 'No autorizado.' }, 401);
    if (b.accion !== 'mensual') return json({ error: 'Acción desconocida.' }, 400);
    if (!C.webhook_avisos) return json({ ok: false, nota: 'El envío todavía no está conectado (falta el flujo de n8n).' });   // no se reserva nada: sale cuando esté
    const mes = mesAnterior(), [ini, fin] = limites(mes).map((t: number) => new Date(t).toISOString()), nombres = new Map<string, string>(), res = { ok: true, mes, mandados: 0, fallos: 0, ya: 0 };
    for (const s of (bien(await db.from('ondi_sites').select('id,org_id,name,data')) || []) as any[]) {
      const f = (s.data && s.data.informe) || {}, emails = (Array.isArray(f.emails) ? f.emails : []).filter((x: any) => /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(x)).slice(0, 20), whatsapp = (Array.isArray(f.whatsapp) ? f.whatsapp : []).map((x: any) => String(x).replace(/\D/g, '')).filter((x: string) => x.length >= 8).slice(0, 20);
      if (f.auto !== true || !emails.length && !whatsapp.length) continue;
      const k = { org_id: s.org_id, site_id: s.id };
      try {
        const al: any[] = []; for (let i = 0; ; i += 1000) { const p: any[] = bien(await db.from('ondi_alertas').select('uid,equipo,tipo,estado,desde,volvio,cerrada').match(k).lt('desde', fin).or(`volvio.gte.${ini},volvio.is.null`).order('id').range(i, i + 999)) || []; al.push(...p); if (p.length < 1000) break; }
        const [ups, cortes] = await Promise.all([db.from('ondi_equipos').select('id').match(k).eq('tipo', 'ups').limit(1), db.from('ondi_cortes').select('desde,hasta').match(k).lt('desde', fin)]);
        const R = cuenta({ alertas: al, equipos: (s.data.resumen && s.data.resumen.total) || 0, cortes: ups.data && ups.data.length && !cortes.error ? cortes.data : null, mes });
        if (!nombres.has(s.org_id)) { const o: any = bien(await db.from('orgs').select('name').eq('id', s.org_id).maybeSingle()); nombres.set(s.org_id, (o && o.name) || 'Tu instaladora'); }
        const m = correo(R, { cliente: s.name, empresa: nombres.get(s.org_id) as string });
        if (!bien(await db.rpc('ondi_informe_tomar', { o: s.org_id, s: s.id, m: mes + '-01' }))) { res.ya++; continue; }
        const r = await fetch(C.webhook_avisos, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ tipo: 'informe', cliente: s.name, mes, ...m, emails, whatsapp }), signal: AbortSignal.timeout(20000) }).catch((e) => ({ ok: false, status: String(e && e.name || e) } as any));
        // si se venció el tiempo no se sabe si llegó: queda 'mandando' y no se repite
        if (!r.ok && /Timeout/.test(String(r.status))) { res.fallos++; continue; }
        await db.from('ondi_informes').update({ estado: r.ok ? 'mandado' : 'fallo', emails: emails.length, whatsapp: whatsapp.length, nota: r.ok ? null : 'n8n no lo tomó (' + r.status + ')', at: new Date().toISOString() }).match({ ...k, mes: mes + '-01' });
        r.ok ? res.mandados++ : res.fallos++;
      } catch (e) { res.fallos++; console.error('ondi-informe', s.id, String((e as Error).message || e)); }
    }
    return json(res);
  } catch (e) { console.error('ondi-informe', String((e as Error).message || e)); return json({ error: 'No se pudo armar.' }, 500); }
});
