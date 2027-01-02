// Ondi · integrador: el programa que corre en una máquina virtual del cliente (ondi/integrador) habla solo con esta función.
// No usa cuentas de Supabase: se enlaza una vez con un código de un solo uso y después se identifica con su token
// (acá se guarda solo el sha256). Sin "Verify JWT". Acciones (POST JSON):
//   { accion: 'enlazar', codigo }                    → { token, id, cliente }  (el código lo crea ondi_integrador_codigo())
//   { accion: 'config' }   + Authorization: Bearer   → equipos cargados a mano con IP, cada cuánto revisar
//   { accion: 'reporte', estados, cola } + Bearer    → estado de cada equipo; abre y cierra alertas como ondi-unifi
//   { accion: 'puertos', equipos } + Bearer          → lectura SNMP de switches y routers (puertos, tráfico, vecinos, MAC) cada 5 minutos
//   { accion: 'incendio', centrales, eventos, ajenas } + Bearer → centrales de incendio, solo lectura (ondi-1.7.sql). Nunca viaja una orden hacia la central
//   { accion: 'energia', ups, cortes } + Bearer      → UPS y cortes de luz, solo lectura (ondi-1.8.sql)
// Publicar: Supabase → Edge Functions → nombre "ondi-integrador", con Verify JWT apagado.
import { createClient } from 'npm:@supabase/supabase-js@2';

const pickKey = (dict: string, legacy: string) => { const l = Deno.env.get(legacy); if (l) return l; try { const d = JSON.parse(Deno.env.get(dict) || '{}'); return d.default || Object.values(d)[0]; } catch (_) { return undefined; } };
const db = createClient(Deno.env.get('SUPABASE_URL') as string, pickKey('SUPABASE_SECRET_KEYS', 'SUPABASE_SERVICE_ROLE_KEY') as string);
const json = (b: unknown, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { 'Content-Type': 'application/json' } });
const hex = (b: ArrayBuffer) => [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, '0')).join('');
const sha = async (t: string) => hex(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(t)));
const txt = (v: unknown, n = 120) => String(v ?? '').slice(0, n);
const fecha = (v: unknown, def: string) => { const t = Date.parse(String(v || '')); return t && t <= Date.now() + 60e3 && t > Date.now() - 2 * 864e5 ? new Date(t).toISOString() : def; };

async function equiposDe(o: string, s: string) {
  const { data } = await db.from('ondi_equipos').select('id,nombre,tipo,modelo,ip,puerto,data').eq('org_id', o).eq('site_id', s).not('ip', 'is', null).neq('ip', '').order('id');
  return data || [];
}
// switches y routers se leen por SNMP salvo que lo apaguen en el equipo
const conSNMP = (e: any) => ['switch', 'router'].includes(e.tipo) && !(e.data && e.data.snmp === false);
// cómo se lee cada UPS: por SNMP (de fábrica) o por un contacto en un módulo de entradas; data.ups = false la deja solo con el ping
const conUPS = (e: any) => { const u = e.data && e.data.ups; if (e.tipo !== 'ups' || u === false) return null; if (!u || u.via !== 'contacto') return { via: 'snmp', corte: 0 };
  return { via: 'contacto', puerto: ent(u.puerto, 65535) || 502, unidad: ent(u.unidad, 255) ?? 1, fc: u.fc === 1 ? 1 : 2, dir: Math.max(0, ent(u.dir, 65535) || 0), corte: u.corte ? 1 : 0 }; };
async function comunidadDe(o: string, s: string) {
  const { data } = await db.from('ondi_secretos').select('value').eq('org_id', o).eq('scope', s).eq('kind', 'snmp').maybeSingle();
  return data ? String(data.value || '') : '';
}
// centrales de incendio del cliente, con su clave DC-09 si tiene. null = no se pudo leer (el integrador sigue con las que ya conoce)
async function incendioDe(o: string, s: string) {
  const { data: L, error } = await db.from('ondi_incendio').select('id,nombre,via,conf,limpia').eq('org_id', o).eq('site_id', s).order('id');
  if (error) return null;
  if (!L.length) return { puerto: 0, centrales: [] };
  const { data: K, error: e2 } = await db.from('ondi_secretos').select('scope,value').eq('org_id', o).eq('kind', 'incendio').like('scope', s.replace(/[%_\\]/g, '\\$&') + '/%');
  if (e2) return null;
  const C = new Map((K || []).map((k: any) => [k.scope, k.value]));
  return { puerto: (L.find((x: any) => x.via === 'dc09') || { conf: {} }).conf.puerto || 0, centrales: L.map((x: any) => ({ ...x.conf, id: x.id, nombre: x.nombre, via: x.via, limpia: x.limpia || '', clave: C.get(s + '/' + x.id) || '' })) };
}
const firma = async (eqs: any[], com: string, inc: any) => (await sha(JSON.stringify([eqs.map((e) => [e.id, e.ip, e.puerto || 0, conSNMP(e)]), com, ...(inc && inc.centrales.length ? [inc] : []), ...eqs.map((e) => [e.id, conUPS(e)]).filter((x) => x[1])]))).slice(0, 16);
const n = (v: unknown) => { const x = Number(v); return Number.isFinite(x) ? x : null; };
const ent = (v: unknown, max = 2147483647) => { const x = n(v); return x == null ? null : Math.max(-1, Math.min(max, Math.round(x))); };

// se avisa ya, sin esperar la vuelta de cada 5 minutos; si no sale, lo toma esa vuelta
async function avisarYa() {
  const { data: c } = await db.from('ondi_config').select('v').eq('k', 'cron').maybeSingle();
  if (c && c.v) await fetch(Deno.env.get('SUPABASE_URL') + '/functions/v1/ondi-unifi', { method: 'POST', headers: { 'Content-Type': 'application/json', 'x-ondi-cron': c.v }, body: '{"accion":"avisar"}', signal: AbortSignal.timeout(15000) }).catch(() => null);
}

// la misma regla que ondi-unifi: cada caída abre una sola alerta; si vuelve antes del ticket, se cierra sola
async function procesar(o: string, s: string, eqs: any[], estados: Map<string, any>) {
  const now = new Date().toISOString();
  const [{ data: prev }, { data: abiertas }] = await Promise.all([
    db.from('ondi_equipos_estado').select('uid,estado,desde,silenciado').eq('org_id', o).eq('site_id', s).like('uid', 'man:%'),
    db.from('ondi_alertas').select('id,uid,estado').eq('org_id', o).eq('site_id', s).like('uid', 'man:%').in('estado', ['nueva', 'notificada'])]);
  const P = new Map((prev || []).map((p: any) => [p.uid, p])), A = new Map((abiertas || []).map((a: any) => [a.uid, a])), primera = !(prev || []).length;
  const filas: any[] = [], nuevas: any[] = [], cerrar: number[] = [], volvio: number[] = [], on: string[] = [], off: string[] = [];
  for (const e of eqs) {
    const r = estados.get(e.id); if (!r) continue;
    const uid = 'man:' + e.id, est = r.ok ? 'online' : 'offline', p: any = P.get(uid), a: any = A.get(uid), desde = p && p.estado === est ? p.desde : fecha(r.desde, now);
    (r.ok ? on : off).push(e.id);
    filas.push({ org_id: o, site_id: s, uid, nombre: e.nombre, tipo: e.tipo, modelo: e.modelo || '', ip: e.ip, estado: est, desde, visto: now, silenciado: p ? !!p.silenciado : false });
    if (!r.ok && !a && !(p && p.silenciado) && !(p && p.estado === 'offline')) nuevas.push({ org_id: o, site_id: s, uid, equipo: e.nombre || e.ip, tipo: e.tipo, modelo: e.modelo || '', ip: e.ip,
      desde, avisada: primera ? now : null, avisos: primera ? [{ at: now, nota: 'Ya estaba caído cuando empezó el monitoreo: no se avisó.' }] : [] });
    if (r.ok && a) (a.estado === 'nueva' ? cerrar : volvio).push(a.id);
  }
  if (filas.length) await db.from('ondi_equipos_estado').upsert(filas, { onConflict: 'org_id,site_id,uid' });
  for (const n of nuevas) await db.from('ondi_alertas').insert(n); // si ya hay una abierta, el índice único la frena
  if (cerrar.length) await db.from('ondi_alertas').update({ estado: 'cerrada', cerrada: now, volvio: now, nota: 'Volvió solo', actualizado: now }).in('id', cerrar);
  if (volvio.length) await db.from('ondi_alertas').update({ volvio: now, actualizado: now }).in('id', volvio).is('volvio', null);
  if (on.length) await db.from('ondi_equipos').update({ estado: 'online', visto: now }).eq('org_id', o).eq('site_id', s).in('id', on);
  if (off.length) await db.from('ondi_equipos').update({ estado: 'offline' }).eq('org_id', o).eq('site_id', s).in('id', off);
  return { revisados: on.length + off.length, caidos: off.length };
}

Deno.serve(async (req) => {
  if (req.method !== 'POST') return json({ error: 'Usá POST.' }, 405);
  const b = await req.json().catch(() => ({}));
  const quien = { host: txt(b.host, 80), so: txt(b.so, 120), version: txt(b.version, 20), ip: txt(b.ip, 45) };
  try {
    if (b.accion === 'enlazar') {
      const code = txt(b.codigo, 9).toUpperCase();
      const { data: c } = await db.from('ondi_integrador_codigos').select('*').eq('code', code).gt('creado', new Date(Date.now() - 864e5).toISOString()).maybeSingle();
      if (!c) { await new Promise((r) => setTimeout(r, 800)); return json({ error: 'Ese código no existe o ya venció. Pedí uno nuevo en Ondi: Cliente → Integraciones.' }, 400); }
      const { data: s } = await db.from('ondi_sites').select('name').eq('org_id', c.org_id).eq('id', c.site_id).maybeSingle();
      const { data: act } = await db.from('ondi_integradores').select('id').eq('org_id', c.org_id).eq('site_id', c.site_id).eq('estado', 'activo').maybeSingle();
      if (act && act.id !== c.reemplaza) return json({ error: 'Este cliente ya tiene un integrador. En Ondi tocá «Pasar a otra máquina» para cambiarlo por este.' }, 409);
      if (act) {
        await db.from('ondi_integradores').update({ estado: 'reemplazado' }).eq('id', act.id);
        await db.from('ondi_alertas').update({ estado: 'cerrada', cerrada: new Date().toISOString(), nota: 'Se pasó el integrador a otra máquina', actualizado: new Date().toISOString() }).eq('org_id', c.org_id).eq('site_id', c.site_id).eq('uid', 'int:' + act.id).in('estado', ['nueva', 'notificada']);
      }
      const token = btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(32)))).replace(/[+/=]/g, (x) => ({ '+': '-', '/': '_', '=': '' } as any)[x]);
      const { data: n, error } = await db.from('ondi_integradores').insert({ org_id: c.org_id, site_id: c.site_id, token_hash: await sha(token), reemplaza: c.reemplaza, por: c.por, ...quien }).select('id').single();
      if (error) throw error;
      await db.from('ondi_integrador_codigos').delete().eq('code', code);
      return json({ token, id: n.id, cliente: s ? s.name : c.site_id });
    }

    const tok = (req.headers.get('Authorization') || '').replace(/^Bearer\s+/i, '');
    if (tok.length < 30) return json({ error: 'Falta el enlace.' }, 401);
    const { data: it } = await db.from('ondi_integradores').select('*').eq('token_hash', await sha(tok)).maybeSingle();
    if (!it || it.estado !== 'activo') return json({ error: it ? 'Este integrador fue dado de baja o pasado a otra máquina.' : 'Enlace desconocido.' }, it ? 410 : 401);
    if (b.accion === 'incendio') {
      const C = Array.isArray(b.centrales) ? b.centrales.slice(0, 40) : [], E = Array.isArray(b.eventos) ? b.eventos.slice(0, 500) : [], aj: Record<string, string> = {};
      if (b.ajenas && typeof b.ajenas === 'object') for (const [k, v] of Object.entries(b.ajenas).slice(0, 20)) if (/^[0-9A-F]{3,16}$/.test(k)) aj[k] = txt(v, 45);
      const { data: faltan, error } = await db.rpc('ondi_incendio_reporte', { i: it.id, centrales: C, eventos: E, ajenas: aj });
      if (error) throw error;
      if (faltan) await avisarYa();
      return json({ ok: true });
    }
    if (b.accion === 'energia') {
      const ult = (v: unknown) => { const t = Date.parse(String(v || '')); return t && t > Date.now() - 60 * 864e5 ? new Date(Math.min(t, Date.now())).toISOString() : null; }, obj = (x: any) => x && typeof x === 'object' && typeof x.id === 'string', val = (v: unknown, max: number) => { const x = v == null ? null : n(v); return x == null || x < 0 || x > max ? null : x; };
      const ups = (Array.isArray(b.ups) ? b.ups.slice(0, 100) : []).filter(obj).map((x: any) => ({ id: x.id, ok: x.ok === true, error: txt(x.error, 200), estado: txt(x.estado, 10), texto: txt(x.texto), modelo: txt(x.modelo, 80), carga: val(x.carga, 100), minutos: val(x.minutos, 1e5), salida: val(x.salida, 300), entrada: val(x.entrada, 1000), desde: ult(x.desde), corte: ult(x.corte) }));
      const cortes = (Array.isArray(b.cortes) ? b.cortes.slice(0, 500) : []).filter(obj).map((x: any) => ({ id: x.id, desde: ult(x.desde), hasta: ult(x.hasta) })).filter((x: any) => x.desde && x.hasta);
      const { data: faltan, error } = await db.rpc('ondi_energia_reporte', { i: it.id, ups, cortes });
      if (error) { if (['PGRST202', '42883'].includes(error.code)) return json({ ok: true, falta: true }); throw error; }   // todavía sin ondi-1.8.sql
      if (faltan) await avisarYa();
      return json({ ok: true });
    }
    const [eqs, com, inc] = await Promise.all([equiposDe(it.org_id, it.site_id), comunidadDe(it.org_id, it.site_id), incendioDe(it.org_id, it.site_id)]), cfg = await firma(eqs, com, inc), now = new Date().toISOString();

    if (b.accion === 'config') {
      await db.from('ondi_integradores').update({ visto: now, ...quien }).eq('id', it.id);
      return json({ equipos: eqs.map((e: any) => ({ id: e.id, nombre: e.nombre, ip: e.ip, puerto: e.puerto || 0, snmp: conSNMP(e), ups: conUPS(e) })), intervalo: 60, cfg,
        snmp: com ? { comunidad: com, intervalo: 300 } : null, incendio: inc });
    }

    if (b.accion === 'puertos') {
      const validos = new Map(eqs.filter(conSNMP).map((e: any) => [e.id, e]));
      const L = (Array.isArray(b.equipos) ? b.equipos.slice(0, 200) : []).filter((x: any) => x && validos.has(x.id));
      let np = 0;
      for (const x of L) {
        const base = { org_id: it.org_id, site_id: it.site_id, eq_id: x.id };
        const arp: Record<string, string> = {};
        if (x.arp && typeof x.arp === 'object') for (const [m, ip] of Object.entries(x.arp).slice(0, 4000)) if (/^[0-9a-f:]{17}$/.test(m)) arp[m] = txt(ip, 45);
        const sys: Record<string, string> = {}; for (const k of ['nombre', 'descr', 'lugar', 'oid', 'arranco']) if (x.sys && x.sys[k]) sys[k] = txt(x.sys[k], 300);
        await db.from('ondi_snmp').upsert({ ...base, ok: !!x.ok, error: x.ok ? null : txt(x.error, 300), sys, arp: x.ok ? arp : {}, at: now }, { onConflict: 'org_id,site_id,eq_id' });
        if (!x.ok) continue;
        const P = (Array.isArray(x.puertos) ? x.puertos.slice(0, 600) : []).filter((p: any) => p && Number.isInteger(p.i) && p.i > 0);
        const filas = P.map((p: any) => ({ ...base, if_index: p.i, nombre: txt(p.n, 80), descr: txt(p.d, 200), alias: txt(p.a, 200), tipo: ent(p.t), fisico: !!p.f,
          adm: ent(p.adm, 9), op: ent(p.op, 9), vel: ent(p.vel, 1e9), in_bps: n(p.inBps), out_bps: n(p.outBps), err: ent(p.err), poe: typeof p.poe === 'boolean' ? p.poe : null, vlan: p.vlan > 0 && p.vlan < 4095 ? ent(p.vlan) : null, vlan_n: p.vlann ? txt(p.vlann, 60) : null,
          cambio: (() => { const t = Date.parse(String(p.cambio || '')); return t && t < Date.now() + 60e3 && t > Date.UTC(2000, 0) ? new Date(t).toISOString() : null; })(),
          vecinos: (Array.isArray(p.vec) ? p.vec.slice(0, 8) : []).map((v: any) => ({ nombre: txt(v.nombre, 120), puerto: txt(v.puerto, 120), desc: txt(v.desc, 200), ip: txt(v.ip, 45), por: v.por === 'cdp' ? 'cdp' : 'lldp' })),
          macs: (Array.isArray(p.macs) ? p.macs.slice(0, 32) : []).filter((m: any) => typeof m === 'string' && /^[0-9a-f:]{17}$/.test(m)), nmacs: ent(p.nmacs) || 0, at: now }));
        if (filas.length) await db.from('ondi_puertos').upsert(filas, { onConflict: 'org_id,site_id,eq_id,if_index' });
        await db.from('ondi_puertos').delete().eq('org_id', it.org_id).eq('site_id', it.site_id).eq('eq_id', x.id).lt('at', now);   // interfaces que ya no están
        const hist = filas.filter((f: any) => f.fisico && f.op === 1 && (f.in_bps != null || f.out_bps != null)).map((f: any) => ({ ...base, if_index: f.if_index, at: now, in_bps: f.in_bps, out_bps: f.out_bps, err: f.err }));
        if (hist.length) await db.from('ondi_trafico').insert(hist);
        np += filas.length;
      }
      await db.from('ondi_integradores').update({ visto: now, ...quien }).eq('id', it.id);
      return json({ ok: true, equipos: L.length, puertos: np, cfg });
    }

    if (b.accion === 'reporte') {
      const est = new Map((Array.isArray(b.estados) ? b.estados.slice(0, 3000) : []).filter((x: any) => x && typeof x.id === 'string').map((x: any) => [x.id, { ok: !!x.ok, desde: x.desde }]));
      const r = await procesar(it.org_id, it.site_id, eqs, est);
      const cola = Array.isArray(b.cola) ? b.cola : [];
      const reporte: any = { at: now, ...r };
      if (cola.length) reporte.sinInternet = { desde: fecha(cola[0].at, now), hasta: fecha(cola[cola.length - 1].at, now), reportes: cola.length };
      else if (it.reporte && it.reporte.sinInternet) reporte.sinInternet = it.reporte.sinInternet; // queda a la vista hasta el próximo corte
      await db.from('ondi_integradores').update({ visto: now, reporte, ...quien }).eq('id', it.id);
      const { data: a } = await db.from('ondi_alertas').select('id,estado').eq('org_id', it.org_id).eq('site_id', it.site_id).eq('uid', 'int:' + it.id).in('estado', ['nueva', 'notificada']).maybeSingle();
      if (a) await db.from('ondi_alertas').update(a.estado === 'nueva' ? { estado: 'cerrada', cerrada: now, volvio: now, nota: 'El integrador volvió a reportar', actualizado: now } : { volvio: now, actualizado: now }).eq('id', a.id);
      const { data: s } = await db.from('ondi_sites').select('data').eq('org_id', it.org_id).eq('id', it.site_id).maybeSingle();
      const d = (s && s.data) || {};
      if (!(d.unifi && d.unifi.hostId) && !(d.meraki && d.meraki.hostId)) await db.rpc('ondi_set_resumen', { o: it.org_id, s: it.site_id, res: { total: r.revisados, caidos: r.caidos, at: now } });
      return json({ ok: true, cfg });
    }
    return json({ error: 'Acción desconocida.' }, 400);
  } catch (e) {
    console.error('ondi-integrador', b.accion, String((e as Error).message || e));
    return json({ error: 'Ondi no pudo procesarlo. Se reintenta solo.' }, 500);
  }
});
