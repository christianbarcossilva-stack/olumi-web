// Olumi · tiempos de manejo entre las paradas de la ruta del día (1.63).
// La app manda las coordenadas de las paradas (y de donde está el técnico) y recibe la tabla de minutos y metros
// entre todas, para calcular a qué hora llega a cada una y cuál es el orden más corto.
// Servicio de rutas, el primero que esté:
//   1) OSRM propio de Unity Tech (OSRM_URL, lo arma rutas.sh con el mapa de Uruguay de OpenStreetMap)
//   2) OpenRouteService con la clave de la cuenta de Unity Tech (ORS_KEY)
//   3) el servidor público de FOSSGIS (solo si RUTA_PUBLICO=si: 1 pedido por segundo, uso liviano, para probar)
// Si no hay ninguno, contesta {error:'sin_servicio'} y la app sigue con la estimación en línea recta.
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
const UA = 'Olumi-ruta/1.0 (+https://unitytech.uy/olumi)';
const MAX = 16;   // paradas por pedido (con el origen)

// lo mismo no se vuelve a pedir en 6 horas; y cada empresa, hasta 40 pedidos cada 10 minutos
const CACHE = new Map(), USO = new Map();
const guardar = (k, v) => { if (CACHE.size > 800) CACHE.delete(CACHE.keys().next().value); CACHE.set(k, { at: Date.now(), v }); };
function cupo(org) { const t = Date.now(), l = (USO.get(org) || []).filter((x) => t - x < 600e3); if (l.length >= 40) return false; l.push(t); USO.set(org, l); return true; }

const conTiempo = (url, init = {}, ms = 6000) => fetch(url, { ...init, headers: { 'User-Agent': UA, ...(init.headers || {}) }, signal: AbortSignal.timeout(ms) });
async function osrm(base, pts) {
  const c = pts.map(([la, ln]) => `${ln},${la}`).join(';');
  const r = await conTiempo(`${base.replace(/\/$/, '')}/table/v1/driving/${c}?annotations=duration,distance`);
  const d = await r.json().catch(() => ({}));
  if (!r.ok || d.code !== 'Ok') throw new Error('osrm ' + r.status + ' ' + (d.code || ''));
  return { s: d.durations, m: d.distances };
}
async function ors(key, pts) {
  const r = await conTiempo('https://api.openrouteservice.org/v2/matrix/driving-car', {
    method: 'POST', headers: { Authorization: key, 'Content-Type': 'application/json' },
    body: JSON.stringify({ locations: pts.map(([la, ln]) => [ln, la]), metrics: ['duration', 'distance'] }),
  });
  const d = await r.json().catch(() => ({}));
  if (!r.ok || !Array.isArray(d.durations)) throw new Error('ors ' + r.status);
  return { s: d.durations, m: d.distances };
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  const url = Deno.env.get('SUPABASE_URL');
  const userDb = createClient(url, ANON_KEY, { global: { headers: { Authorization: req.headers.get('Authorization') || '' } } });
  const { data: { user } } = await userDb.auth.getUser();
  if (!user) return json({ error: 'Iniciá sesión de nuevo.' }, 401);
  const { org, puntos } = await req.json().catch(() => ({}));
  const db = createClient(url, SERVICE_KEY);
  const { data: m } = await db.from('members').select('role').eq('org_id', org).eq('user_id', user.id).maybeSingle();
  if (!m || !STAFF.includes(m.role)) return json({ error: 'No tenés permiso.' }, 403);

  const pts = Array.isArray(puntos) ? puntos.slice(0, MAX).map((p) => [Math.round(+p[0] * 1e5) / 1e5, Math.round(+p[1] * 1e5) / 1e5]) : [];
  if (pts.length < 2 || pts.some(([la, ln]) => !isFinite(la) || !isFinite(ln) || Math.abs(la) > 85 || Math.abs(ln) > 180)) return json({ error: 'Faltan las paradas.' }, 400);
  const k = pts.map((p) => p.join(',')).join(';'), c = CACHE.get(k);
  if (c && Date.now() - c.at < 6 * 3600e3) return json(c.v);
  if (!cupo(org)) return json({ error: 'Demasiados pedidos seguidos. Esperá un minuto.' }, 429);

  const prov = [
    Deno.env.get('OSRM_URL') && ['osrm', () => osrm(Deno.env.get('OSRM_URL'), pts)],
    Deno.env.get('ORS_KEY') && ['openrouteservice', () => ors(Deno.env.get('ORS_KEY'), pts)],
    Deno.env.get('RUTA_PUBLICO') === 'si' && ['fossgis', () => osrm('https://routing.openstreetmap.de/routed-car', pts)],
  ].filter(Boolean);
  for (const [fuente, pedir] of prov) {
    try {
      const r = await pedir(), red = (t) => (t || []).map((f) => f.map((x) => (x == null ? null : Math.round(x))));
      const v = { fuente, s: red(r.s), m: r.m ? red(r.m) : null };
      guardar(k, v);
      return json(v);
    } catch (e) { console.error('ruta', fuente, String(e)); }
  }
  return json({ error: 'sin_servicio' });
});
