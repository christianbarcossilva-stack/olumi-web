// La base de Olumi (unitytech.uy/base) simulada en Playwright: auth, docs, members, plan y las funciones públicas de la 1.57.
// Todo inventado. Las escrituras de la app (upsert de docs) se guardan en memoria y se contestan como si el servidor las aceptara.
const BASE = 'https://unitytech.uy/base';
const SUBIDAS = new Map(), PROXIMAS = [];   // archivos «subidos» a la base simulada (fotos, firmas): id → {b, t}
const b64 = o => Buffer.from(JSON.stringify(o)).toString('base64url');
const JWT = (uid, exp) => b64({ alg: 'HS256', typ: 'JWT' }) + '.' + b64({ sub: uid, role: 'authenticated', aal: 'aal1', amr: [{ method: 'password', timestamp: 1 }], exp, iat: 1, email: 'dueno@instalacionesaurora.uy', session_id: 'ses-video' }) + '.firma';
function sesion(uid, nombre) {
  const exp = Math.floor(Date.UTC(2030, 0, 1) / 1000);
  return { access_token: JWT(uid, exp), refresh_token: 'r-video', expires_at: exp, expires_in: 99999999, token_type: 'bearer',
    user: { id: uid, aud: 'authenticated', role: 'authenticated', email: 'dueno@instalacionesaurora.uy', user_metadata: { name: nombre }, app_metadata: {}, factors: [] } };
}
// datos: { org, orgNombre, me, role, members:[...], docs:{col:{id:data}}, cfg, pub:{...} }
function instalar(ctx, datos, log) {
  const filas = () => { const o = []; for (const c in datos.docs) for (const id in datos.docs[c]) o.push({ col: c, id, data: datos.docs[c][id] }); if (datos.cfg) o.push({ col: 'config', id: 'empresa', data: datos.cfg }); return o; };
  const plan = { plan: 'empresa', efectivo: 'empresa', nombre: 'Empresa', founder: true, users: datos.members.length, max_users: 50, storage_mb: 20000, used_mb: 820, docs: 1400, max_docs: 200000,
    features: ['presupuestos', 'facturas', 'abonos', 'gcal', 'reportes', 'inventario', 'whatsapp', 'cfe', 'marca', 'portal'], paid_until: '2027-12-31' };
  const json = (r, body, st = 200, h = {}) => r.fulfill({ status: st, contentType: 'application/json', headers: Object.assign({ 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-expose-headers': 'content-range', 'content-range': '0-' + Math.max(0, (Array.isArray(body) ? body.length : 1) - 1) + '/*' }, h), body: JSON.stringify(body) });
  return ctx.route(BASE + '/**', async (r) => {
    const q = r.request(), u = new URL(q.url()), p = u.pathname.replace('/base', ''), m = q.method();
    if (m === 'OPTIONS') return r.fulfill({ status: 204, headers: { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*' } });
    const una = /vnd\.pgrst\.object/.test(q.headers()['accept'] || '');
    if (log) log(m + ' ' + p + u.search.slice(0, 120));
    if (p.startsWith('/auth/v1/user')) return json(r, sesion(datos.me, 'Dueño').user);
    if (p.startsWith('/auth/v1/factors') || p.includes('/auth/v1/')) return json(r, {});
    if (p.startsWith('/realtime')) return r.abort();
    if (p.includes('/_v/subida/') && m === 'GET') {   // la URL firmada que arma supabase-js: …/storage/v1/_v/subida/<id>
      let id = p.slice(p.indexOf('/_v/subida/') + 11); for (let k = 0; k < 3; k++) { const d = decodeURIComponent(id); if (d === id) break; id = d; }   // viene codificado dos veces
      const x = SUBIDAS.get(id);
      if (x) return r.fulfill({ status: 200, contentType: x.t, headers: { 'access-control-allow-origin': '*' }, body: x.b });
      const f = require('path').join(__dirname, 'fotos', require('path').basename(id)), fs = require('fs');
      if (fs.existsSync(f)) return r.fulfill({ status: 200, contentType: /\.png$/.test(f) ? 'image/png' : 'image/jpeg', headers: { 'access-control-allow-origin': '*' }, body: fs.readFileSync(f) });
      return r.fulfill({ status: 404, body: '' });
    }
    if (p.startsWith('/storage/v1/object/sign/')) {   // una sola URL firmada (después de subir)
      const id = decodeURIComponent(p.slice('/storage/v1/object/sign/archivos/'.length)); return json(r, { signedURL: '/_v/subida/' + encodeURIComponent(id), signedUrl: datos.local + '/_v/subida/' + encodeURIComponent(id) });
    }
    if (p.startsWith('/storage/v1/object/sign')) {   // varias: las fotos ya cargadas y lo que se subió
      let b = {}; try { b = q.postDataJSON() || {}; } catch (e) { }
      const fx = id => '/_v/subida/' + encodeURIComponent(id);
      if (b.paths) return json(r, b.paths.map(id => ({ path: id, signedURL: fx(id), signedUrl: datos.local + fx(id), error: null })));
      return json(r, []);
    }
    if (p.startsWith('/storage/v1/object/archivos/') && m === 'POST') {   // subir: se guarda en memoria y lo sirve el servidor local
      const id = decodeURIComponent(p.slice('/storage/v1/object/archivos/'.length)); let b = null, t = q.headers()['content-type'] || 'image/jpeg'; try { b = q.postDataBuffer(); } catch (e) { }
      // Chromium no le pasa a Playwright el contenido de un archivo subido: se usa el que la escena dijo que iba a subir
      // (PROXIMAS, en orden) y, para la firma (png), la firma inventada de fotos/
      if (!b || b.length < 2000) { const fs = require('fs'), path = require('path'), png = /\.png$/i.test(id);
        const f = png ? path.join(__dirname, 'fotos', 'firma-jorge.png') : (PROXIMAS.shift() || path.join(__dirname, 'fotos', 'obra-1.jpg'));
        SUBIDAS.set(id, { b: fs.readFileSync(f), t: png ? 'image/png' : 'image/jpeg' }); return json(r, { Key: 'archivos/' + id, Id: id }); }
      const mb = /multipart\/form-data;\s*boundary=(.+)$/.exec(t);
      if (mb) {   // supabase-js sube el archivo dentro de un formulario: se saca la parte del archivo
        const sep = Buffer.from('--' + mb[1]); let i = b.indexOf(sep);
        while (i >= 0) { const j = b.indexOf(sep, i + sep.length); if (j < 0) break; const parte = b.slice(i + sep.length, j), k = parte.indexOf('\r\n\r\n');
          const cab = parte.slice(0, k).toString(); const ct = /content-type:\s*([^\r\n]+)/i.exec(cab);
          if (ct && !/text\/plain/.test(ct[1])) { b = parte.slice(k + 4, parte.length - 2); t = ct[1].trim(); break; } i = j; }
      }
      SUBIDAS.set(id, { b, t });
      return json(r, { Key: 'archivos/' + id, Id: id });
    }
    if (p.startsWith('/storage/')) return json(r, { Key: 'x', Id: 'x' });
    if (p.startsWith('/functions/')) return json(r, { ok: true });
    if (p.startsWith('/rest/v1/rpc/')) {
      const fn = p.slice(13); let a = {}; try { a = q.postDataJSON() || {}; } catch (e) { }
      const P = datos.pub || {};
      const R = { claim_invites: 0, org_plan_info: plan, is_platform_admin: false, cobro_estado: null, list_invites: [], portal_staff: [], request_code: P.codigo || 'aurora24',
        public_request_info: P.info || null, public_slots: P.slots || [], public_book: (a.d ? { fecha: a.d.fecha, hora: a.d.hora, servicio: 'Visita técnica' } : {}), public_lead: { ok: true },
        public_survey_info: P.survey || null, public_survey: { ok: true, google: (a.n >= 4 ? 'https://g.page/r/demo/review' : '') }, portal_docs: [] };
      if (datos.onRpc) datos.onRpc(fn, a);
      return json(r, fn in R ? R[fn] : null);
    }
    if (p.startsWith('/rest/v1/')) {
      const t = p.slice(9);
      if (m !== 'GET' && m !== 'HEAD') {
        if (t === 'docs' && m === 'POST') { try { const b = q.postDataJSON(); [].concat(b).forEach(x => { if (x.col === 'config' && x.id === 'empresa') datos.cfg = x.data; else (datos.docs[x.col] = datos.docs[x.col] || {})[x.id] = x.data; }); } catch (e) { } }
        return r.fulfill({ status: 201, headers: { 'access-control-allow-origin': '*' }, body: '' });
      }
      let rows = [];
      if (t === 'docs') { const off = +(u.searchParams.get('offset') || 0); rows = off ? [] : filas(); const rg = q.headers()['range']; if (rg && !rg.startsWith('0-')) rows = []; }
      else if (t === 'members') { const sel = u.search; if (/user_id=eq/.test(sel) && /orgs/.test(sel)) rows = [{ org_id: datos.org, role: datos.role, orgs: { name: datos.orgNombre, join_code: 'AURORA' } }];
        else if (/user_id=eq/.test(sel)) rows = [{ role: datos.role, org_id: datos.org, created_at: '2026-01-01' }]; else rows = datos.members; }
      else if (t === 'plans') rows = [plan];
      else if (t === 'orgs') rows = [{ id: datos.org, name: datos.orgNombre, join_code: 'AURORA' }];
      if (una) return rows.length ? json(r, rows[0]) : json(r, { code: 'PGRST116', message: 'no rows' }, 406);
      return json(r, rows);
    }
    return json(r, {});
  });
}
module.exports = { instalar, sesion, BASE, SUBIDAS, PROXIMAS };
