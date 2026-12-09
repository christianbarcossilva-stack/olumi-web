// @ts-nocheck
// Olumi 1.53i · Google Calendar en vivo (de Google a Olumi). Christian 23/11 23:30: «¿hay forma de traer online el calendario de Google?»
// Cada persona carga la «dirección secreta en formato iCal» de un calendario suyo (tabla cal_google, la ve solo ella).
// - El reloj de la base (cron «olumi-gcal», cada 15 min) llama con {accion:'todo'} y la llave de cal_google_cfg.
// - La app llama con la sesión de la persona: {accion:'uno', id} para leerlo ya, {accion:'quitar', id} para desconectarlo (se van sus eventos).
// Los eventos quedan en docs/eventos con el MISMO número que la importación a mano (mismo lector, copiado de la app por scripts/gcal-funcion.py),
// así nada se duplica; llevan origen 'google', calendario, agenda (ops/ventas/adm/pers), de (quién lo conectó) y sus (de qué conexión vienen).
// Lo de «Personal» va privado (lo ve solo quien lo conectó, regla docs_eventos_privados). Lo borrado en Google se va de Olumi (de 30 días atrás en adelante).
// Solo lee direcciones de calendar.google.com (/calendar/ical/…/….ics), sin seguir redirecciones, hasta 8 MB y 25 s.
// ESTE ARCHIVO SE ARMA SOLO: editar scripts/gcal-base.ts y correr scripts/gcal-funcion.py.
// Al publicar: «Verify JWT» apagado (el reloj no manda sesión; la función revisa la llave o la sesión).
import { createClient } from 'npm:@supabase/supabase-js@2';

const pickKey = (dict, legacy) => { const l = Deno.env.get(legacy); if (l) return l; try { const d = JSON.parse(Deno.env.get(dict) || '{}'); return d.default || Object.values(d)[0]; } catch (_) { return undefined; } };
const SERVICE_KEY = pickKey('SUPABASE_SECRET_KEYS', 'SUPABASE_SERVICE_ROLE_KEY');
const OFF = 3 * 3600e3, ICSTZ = 'America/Montevideo';   // hora de pared de Montevideo (UTC−3, sin horario de verano)

// @ts-nocheck
const localISO=d=>{const x=new Date(d);x.setMinutes(x.getMinutes()-x.getTimezoneOffset());return x.toISOString()};
const dISO=d=>localISO(d).slice(0,10);
const dMas=(f,n)=>{const d=new Date(f+'T12:00');d.setDate(d.getDate()+n);return dISO(d)};
const m2hm=m=>{m=Math.max(0,Math.min(1439,Math.round(m)));return String(Math.floor(m/60)).padStart(2,'0')+':'+String(m%60).padStart(2,'0')};
const icsTexto=s=>String(s||'').replace(/\\n/gi,'\n').replace(/\\([,;\\])/g,'$1').trim();
const icsHash=s=>{let a=0x811c9dc5,b=0x1b873593;for(let i=0;i<s.length;i++){const c=s.charCodeAt(i);a=Math.imul(a^c,16777619);b=Math.imul(b^c,0x85ebca6b)+c|0}return(a>>>0).toString(36)+(b>>>0).toString(36)};
function icsZona(a,tz){try{
  const f=new Intl.DateTimeFormat('en-US',{timeZone:tz,hourCycle:'h23',year:'numeric',month:'numeric',day:'numeric',hour:'numeric',minute:'numeric'}),quiero=Date.UTC(...a);let t=quiero;
  for(let i=0;i<2;i++){const p={};f.formatToParts(new Date(t)).forEach(x=>p[x.type]=+x.value);t-=Date.UTC(p.year,p.month-1,p.day,p.hour%24,p.minute)-quiero}
  return new Date(t)}catch(e){return null}}
function icsFecha(v,tz){
  v=String(v||'').trim();let m=/^(\d{4})(\d{2})(\d{2})$/.exec(v);if(m)return{d:new Date(+m[1],+m[2]-1,+m[3],12),dia:true};
  m=/^(\d{4})(\d{2})(\d{2})T(\d{2})(\d{2})(\d{2})?(Z)?$/.exec(v);if(!m)return null;const a=[+m[1],+m[2]-1,+m[3],+m[4],+m[5]];
  if(m[7])return{d:new Date(Date.UTC(...a)-OFF)};
  if(tz&&tz!==ICSTZ){const d=icsZona(a,tz);if(d)return{d:new Date(d.getTime()-OFF)}}
  return{d:new Date(...a)};
}
const icsDur=v=>{const m=/^[+-]?P(?:(\d+)W)?(?:(\d+)D)?(?:T(?:(\d+)H)?(?:(\d+)M)?(?:\d+S)?)?$/.exec(String(v||'').trim());return m?(+m[1]||0)*10080+(+m[2]||0)*1440+(+m[3]||0)*60+(+m[4]||0):0};
const icsClave=f=>f.dia?dISO(f.d):f.d.getTime()+OFF;
function icsLeer(txt){
  const L=String(txt).replace(/\r\n?/g,'\n').replace(/\n[ \t]/g,'').split('\n'),out=[];let ev=null,cal='',dentro=0;
  for(const l of L){
    if(l==='BEGIN:VEVENT'){ev={ex:[]};dentro=0;continue}
    if(l==='END:VEVENT'){if(ev){ev.cal=cal;out.push(ev)}ev=null;continue}
    if(/^BEGIN:/.test(l)){if(ev)dentro++;continue}
    if(/^END:/.test(l)){if(ev&&dentro)dentro--;continue}
    let i=-1,com=false;for(let k=0;k<l.length;k++){const c=l[k];if(c==='"')com=!com;else if(c===':'&&!com){i=k;break}}if(i<0)continue;
    const ps=l.slice(0,i).split(';'),nom=ps[0].toUpperCase(),val=l.slice(i+1),par={};ps.slice(1).forEach(x=>{const j=x.indexOf('=');if(j>0)par[x.slice(0,j).toUpperCase()]=x.slice(j+1).replace(/^"|"$/g,'')});
    if(!ev){if(nom==='X-WR-CALNAME')cal=icsTexto(val);continue}
    if(dentro)continue;
    if(nom==='UID')ev.uid=val.trim();else if(nom==='SUMMARY')ev.tit=icsTexto(val);else if(nom==='LOCATION')ev.lug=icsTexto(val);else if(nom==='DESCRIPTION')ev.des=icsTexto(val);
    else if(nom==='DTSTART')ev.ini=icsFecha(val,par.TZID);else if(nom==='DTEND')ev.fin=icsFecha(val,par.TZID);else if(nom==='DURATION')ev.dur=icsDur(val);
    else if(nom==='RRULE')ev.rr=val.trim();else if(nom==='EXDATE')val.split(',').forEach(x=>{const f=icsFecha(x,par.TZID);if(f)ev.ex.push(f)});
    else if(nom==='RECURRENCE-ID')ev.rid=icsFecha(val,par.TZID);else if(nom==='STATUS')ev.st=val.trim().toUpperCase();
  }
  return out;
}
function icsMes(y,mo,byday,bymd,pos,s){
  const ult=new Date(y,mo+1,0).getDate();let ds=[];
  if(bymd.length)bymd.forEach(d=>{const x=d<0?ult+1+d:d;if(x>=1&&x<=ult)ds.push(x)});
  else if(byday.length){
    for(const b of byday){const todos=[];for(let d=1;d<=ult;d++)if(new Date(y,mo,d).getDay()===b.d)todos.push(d);
      if(b.o>0){if(todos[b.o-1])ds.push(todos[b.o-1])}else if(b.o<0){if(todos[todos.length+b.o])ds.push(todos[todos.length+b.o])}else ds.push(...todos)}
    ds.sort((a,b)=>a-b);if(pos){const x=pos>0?ds[pos-1]:ds[ds.length+pos];ds=x?[x]:[]}
  }else if(s.getDate()<=ult)ds=[s.getDate()];
  return ds;
}
function icsRepite(e,desde,hasta){
  const R={};e.rr.split(';').forEach(x=>{const j=x.indexOf('=');if(j>0)R[x.slice(0,j).toUpperCase()]=x.slice(j+1)});
  const f=R.FREQ,iv=Math.max(1,+R.INTERVAL||1),cnt=+R.COUNT||0,s=e.ini.d,ex=new Set(e.ex.map(icsClave)),out=[];let until=null,n=0;
  if(R.UNTIL){const u=icsFecha(R.UNTIL);if(u){until=u.d;if(u.dia)until.setHours(23,59,59)}}
  const DS={SU:0,MO:1,TU:2,WE:3,TH:4,FR:5,SA:6};
  const byday=(R.BYDAY||'').split(',').map(x=>{const m=/^([+-]?\d+)?([A-Z]{2})$/.exec(x.trim());return m&&DS[m[2]]!=null?{o:+m[1]||0,d:DS[m[2]]}:null}).filter(Boolean);
  const bymd=(R.BYMONTHDAY||'').split(',').filter(Boolean).map(Number),pos=+R.BYSETPOS||0,meses=(R.BYMONTH||'').split(',').filter(Boolean).map(x=>+x-1);
  const con=(y,mo,d)=>new Date(y,mo,d,s.getHours(),s.getMinutes(),0);
  const p=new Date(s.getFullYear(),s.getMonth(),s.getDate(),12);
  if(f==='WEEKLY')p.setDate(p.getDate()-((p.getDay()+6)%7));else if(f==='MONTHLY')p.setDate(1);else if(f==='YEARLY')p.setMonth(0,1);
  if(!cnt&&(f==='DAILY'||f==='WEEKLY')){const paso=(f==='DAILY'?1:7)*iv,k=Math.floor((desde-p)/864e5/paso)-1;if(k>0)p.setDate(p.getDate()+k*paso)}
  for(let v=0;v<20000;v++){
    let c=[];const y=p.getFullYear(),mo=p.getMonth();
    if(f==='DAILY'){if(!byday.length||byday.some(b=>b.d===p.getDay()))c=[con(y,mo,p.getDate())]}
    else if(f==='WEEKLY'){c=(byday.length?byday.map(b=>b.d):[s.getDay()]).map(d=>con(y,mo,p.getDate()+((d+6)%7)))}
    else if(f==='MONTHLY')c=icsMes(y,mo,byday,bymd,pos,s).map(d=>con(y,mo,d));
    else if(f==='YEARLY'){for(const m2 of(meses.length?meses:[s.getMonth()])){if(byday.length)icsMes(y,m2,byday,[],pos,s).forEach(d=>c.push(con(y,m2,d)));else(bymd.length?bymd:[s.getDate()]).forEach(d=>{const x=con(y,m2,d);if(x.getMonth()===m2)c.push(x)})}}
    else break;
    c.sort((a,b)=>a-b);let sigue=true;
    for(const d of c){if(d<s)continue;if((until&&d>until)||d>hasta){sigue=false;break}n++;if(cnt&&n>cnt){sigue=false;break}if(d>=desde&&!ex.has(icsClave({d,dia:e.ini.dia})))out.push(d)}
    if(!sigue)break;
    if(f==='DAILY')p.setDate(p.getDate()+iv);else if(f==='WEEKLY')p.setDate(p.getDate()+7*iv);else if(f==='MONTHLY')p.setMonth(p.getMonth()+iv);else p.setFullYear(p.getFullYear()+iv);
    if(p>hasta)break;
  }
  return out;
}
function icsEventos(raw,desde,hasta){
  const over={},m={};raw.forEach(e=>{if(e.rid&&e.uid)(over[e.uid]=over[e.uid]||new Set()).add(icsClave(e.rid))});
  const pone=(e,d,clave)=>{
    const dia=!!e.ini.dia,durM=e.fin?Math.round((e.fin.d-e.ini.d)/6e4):e.dur||(dia?1440:60),fecha=dISO(d);
    const o={id:'g'+icsHash((e.uid||e.tit||'')+(clave?'|'+clave:'')),uidExt:e.uid||'',titulo:e.tit||'(Sin título)',fecha,hora:dia?'':m2hm(d.getHours()*60+d.getMinutes()),duracion:dia?0:Math.max(.25,Math.round(durM/15)/4),cal:e.cal||''};
    if(dia&&durM>1440)o.hasta=dMas(fecha,Math.round(durM/1440)-1);if(e.lug)o.lugar=e.lug.slice(0,300);if(e.des)o.notas=e.des.slice(0,2000);m[o.id]=o};
  for(const e of raw){
    if(!e.ini||e.st==='CANCELLED')continue;
    if(e.rid)pone(e,e.ini.d,icsClave(e.rid));
    else if(!e.rr)pone(e,e.ini.d,'');
    else for(const d of icsRepite(e,desde,hasta)){const c=icsClave({d,dia:e.ini.dia});if(over[e.uid]&&over[e.uid].has(c))continue;pone(e,d,c)}
  }
  return Object.values(m).sort((a,b)=>(a.fecha+a.hora).localeCompare(b.fecha+b.hora));
}

const CORS = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type', 'Access-Control-Allow-Methods': 'POST, OPTIONS' };
const json = (o, s = 200) => new Response(JSON.stringify(o), { status: s, headers: { ...CORS, 'Content-Type': 'application/json' } });
const okUrl = (s) => { try { const u = new URL(s); return u.protocol === 'https:' && ['calendar.google.com', 'www.google.com'].includes(u.hostname) && !u.port && !u.username && /^\/calendar\/ical\/[^/]+\/[^/]+\/[^/]+\.ics$/.test(u.pathname); } catch (_) { return false; } };
const orden = (o) => JSON.stringify(Object.keys(o || {}).sort().map((k) => [k, o[k]]));
async function leerTope(r, max) {
  const rd = r.body.getReader(), partes = []; let n = 0;
  for (;;) { const { done, value } = await rd.read(); if (done) break; n += value.length; if (n > max) { try { await rd.cancel(); } catch (_) {} throw new Error('El calendario es demasiado grande'); } partes.push(value); }
  const b = new Uint8Array(n); let i = 0; for (const p of partes) { b.set(p, i); i += p.length; } return new TextDecoder().decode(b);
}

async function sincroniza(db, row) {
  const ahora = Date.now(), hoy = new Date(ahora - OFF).toISOString().slice(0, 10), desde = dMas(hoy, -30);
  let estado = 'ok', n = 0;
  try {
    if (!okUrl(row.url)) throw new Error('La dirección no es de Google Calendar');
    const r = await fetch(row.url, { redirect: 'manual', signal: AbortSignal.timeout(25000), headers: { 'User-Agent': 'Olumi-Calendario/1.0' } });
    if ([401, 403, 404].includes(r.status)) throw new Error('Google no reconoce la dirección: puede que la hayan cambiado');
    if (!r.ok) throw new Error('Google respondió ' + r.status);
    const txt = await leerTope(r, 8e6);
    if (!/BEGIN:VCALENDAR/.test(txt)) throw new Error('No es un calendario');
    const evs = icsEventos(icsLeer(txt), new Date(ahora - OFF - 31 * 864e5), new Date(ahora - OFF + 366 * 864e5)).filter((e) => (e.hasta || e.fecha) >= desde);
    n = evs.length;
    // lo que ya está: lo de esta conexión y los mismos eventos traídos a mano
    const ya = new Map();
    for (let i = 0; i < 50000; i += 1000) { const q = await db.from('docs').select('id,data').eq('org_id', row.org_id).eq('col', 'eventos').eq('data->>sus', row.id).order('id').range(i, i + 999); if (q.error) throw q.error; q.data.forEach((x) => ya.set(x.id, x.data)); if (q.data.length < 1000) break; }
    const faltan = evs.map((e) => e.id).filter((id) => !ya.has(id));
    for (let i = 0; i < faltan.length; i += 200) { const q = await db.from('docs').select('id,data').eq('org_id', row.org_id).eq('col', 'eventos').in('id', faltan.slice(i, i + 200)); if (q.error) throw q.error; q.data.forEach((x) => ya.set(x.id, x.data)); }
    const filas = [];
    for (const e of evs) {
      const { id, cal, ...x } = e, prev = ya.get(id) || {}, d = { ...prev };
      for (const k of ['hasta', 'lugar', 'notas']) delete d[k];
      Object.assign(d, x, { calendario: row.nombre, origen: 'google', de: row.user_id, agenda: row.agenda, privado: row.agenda === 'pers', sus: row.id });
      if (!d.creado) d.creado = ahora;
      if (orden(d) !== orden(prev)) filas.push({ org_id: row.org_id, col: 'eventos', id, data: d, updated_at: new Date().toISOString() });
    }
    for (let i = 0; i < filas.length; i += 200) { const u = await db.from('docs').upsert(filas.slice(i, i + 200), { onConflict: 'org_id,col,id' }); if (u.error) throw u.error; }
    // lo que se borró en Google se va de Olumi (solo lo de esta conexión, de 30 días atrás en adelante)
    const nuevos = new Set(evs.map((e) => e.id));
    const fuera = [...ya].filter(([id, d]) => d.sus === row.id && !nuevos.has(id) && (d.hasta || d.fecha || '') >= desde).map(([id]) => id);
    for (let i = 0; i < fuera.length; i += 200) { const x = await db.from('docs').delete().eq('org_id', row.org_id).eq('col', 'eventos').in('id', fuera.slice(i, i + 200)); if (x.error) throw x.error; }
    estado = `ok · ${filas.length} cambios · ${fuera.length} quitados`;
  } catch (e) { estado = 'error: ' + String((e && e.message) || e).slice(0, 200); }
  await db.from('cal_google').update({ ultimo: new Date().toISOString(), estado, n }).eq('id', row.id);
  return { estado, n };
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  try {
    const db = createClient(Deno.env.get('SUPABASE_URL'), SERVICE_KEY, { auth: { persistSession: false } });
    const body = await req.json().catch(() => ({}));
    if (body.accion === 'todo') {
      const k = req.headers.get('x-gcal-cron') || '', c = await db.from('cal_google_cfg').select('v').eq('k', 'cron').maybeSingle();
      if (!c.data || !k || k !== c.data.v) return json({ error: 'no' }, 401);
      const rows = await db.from('cal_google').select('*'); let hechos = 0;
      for (const row of rows.data || []) {
        const mb = await db.from('members').select('role').eq('org_id', row.org_id).eq('user_id', row.user_id).maybeSingle();
        if (!mb.data) continue;                                   // ya no es de la empresa: no se lee más
        await sincroniza(db, row); hechos++;
      }
      return json({ ok: true, hechos });
    }
    // desde la app, con la sesión de la persona: solo sus propias conexiones
    const jwt = (req.headers.get('authorization') || '').replace(/^Bearer\s+/i, '');
    const u = await db.auth.getUser(jwt); if (u.error || !u.data.user) return json({ error: 'sesion' }, 401);
    const row = (await db.from('cal_google').select('*').eq('id', String(body.id || '')).eq('user_id', u.data.user.id).maybeSingle()).data;
    if (!row) return json({ error: 'no encontrado' }, 404);
    const mb = await db.from('members').select('role').eq('org_id', row.org_id).eq('user_id', row.user_id).maybeSingle(); if (!mb.data) return json({ error: 'no' }, 403);
    if (body.accion === 'uno') return json(await sincroniza(db, row));
    if (body.accion === 'quitar') {
      const x = await db.from('docs').delete().eq('org_id', row.org_id).eq('col', 'eventos').eq('data->>sus', row.id).select('id'); if (x.error) throw x.error;
      const y = await db.from('cal_google').delete().eq('id', row.id); if (y.error) throw y.error;
      return json({ ok: true, quitados: (x.data || []).length });
    }
    return json({ error: 'accion' }, 400);
  } catch (e) { return json({ error: String((e && e.message) || e) }, 500); }
});
