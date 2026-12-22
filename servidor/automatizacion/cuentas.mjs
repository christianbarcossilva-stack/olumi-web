// Entrar con Google o Microsoft (OAuth). La persona se identifica en la página de ellos; a Girvo le llega un código de un solo uso, cifrado
// en el navegador, y el motor lo cambia por un permiso que se renueva solo. Girvo nunca ve la contraseña.
// En auto_claves queda, cifrado: { oauth: 'google'|'microsoft', cuenta, acceso, renovar, vence }. Los pasos lo usan como cualquier otra clave.
export const PROVEEDORES = {
  google: { nombre: 'Google', token: 'https://oauth2.googleapis.com/token', quien: 'https://openidconnect.googleapis.com/v1/userinfo' },
  microsoft: { nombre: 'Microsoft', token: 'https://login.microsoftonline.com/common/oauth2/v2.0/token', quien: 'https://graph.microsoft.com/v1.0/me' },
};
export const leerCuenta = (v) => { if (typeof v !== 'string' || !v.startsWith('{"oauth"')) return null; try { const c = JSON.parse(v); return PROVEEDORES[c.oauth] ? c : null; } catch { return null; } };
const VOLVER = 'https://unitytech.uy/girvo/app/';

async function pedirToken(red, prov, app, campos) {
  if (!app?.id || !app?.secreto) throw Object.assign(new Error(`falta cargar la aplicación de ${PROVEEDORES[prov].nombre} en Conexiones`), { sinReintento: true });
  const r = await red(PROVEEDORES[prov].token, { method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ client_id: app.id, client_secret: app.secreto, ...campos }).toString(), signal: AbortSignal.timeout(20000) });
  const t = await r.text(); let j = {}; try { j = JSON.parse(t); } catch { /* no era JSON */ }
  if (r.ok && j.access_token) return j;
  if (j.error === 'invalid_grant') throw Object.assign(new Error(`la cuenta de ${PROVEEDORES[prov].nombre} venció o le sacaron el permiso: hay que volver a entrar`), { sinReintento: true, vencida: true });
  if (j.error === 'invalid_client' || j.error === 'unauthorized_client') throw Object.assign(new Error(`${PROVEEDORES[prov].nombre} no reconoce la aplicación: revisá el identificador y el secreto cargados`), { sinReintento: true });
  throw new Error(`${PROVEEDORES[prov].nombre} respondió ${r.status}: ${String(j.error_description || j.error || '').slice(0, 160)}`);
}
// El código recién llegado → la cuenta guardable.
export async function entrar({ red, prov, app, codigo, verificador, ahora }) {
  if (!PROVEEDORES[prov]) throw new Error('proveedor desconocido');
  const j = await pedirToken(red, prov, app, { grant_type: 'authorization_code', code: codigo, code_verifier: verificador, redirect_uri: VOLVER });
  if (!j.refresh_token) throw Object.assign(new Error(`${PROVEEDORES[prov].nombre} no dio permiso para usar la cuenta cuando no estás: sacale el acceso a Girvo desde tu cuenta y volvé a entrar`), { sinReintento: true });
  let cuenta = ''; try { cuenta = await quienEs(red, prov, j.access_token); } catch { /* la cuenta anda igual, solo falta el nombre */ }
  return { oauth: prov, cuenta, acceso: j.access_token, renovar: j.refresh_token, vence: ahora() + (Number(j.expires_in) || 3600) * 1000 };
}
export async function renovar({ red, cuenta, app, ahora }) {
  const j = await pedirToken(red, cuenta.oauth, app, { grant_type: 'refresh_token', refresh_token: cuenta.renovar });
  return { ...cuenta, acceso: j.access_token, renovar: j.refresh_token || cuenta.renovar, vence: ahora() + (Number(j.expires_in) || 3600) * 1000 };
}
export async function quienEs(red, prov, acceso) {
  const r = await red(PROVEEDORES[prov].quien, { method: 'GET', headers: { authorization: 'Bearer ' + acceso }, signal: AbortSignal.timeout(15000) });
  if (!r.ok) throw new Error(`${PROVEEDORES[prov].nombre} respondió ${r.status}`);
  const j = JSON.parse(await r.text()); return String(j.email || j.mail || j.userPrincipalName || j.name || '').slice(0, 120);
}

// ── Pasos que usan esas cuentas: planilla, correo y agenda ──
const API = { hoja: 'https://sheets.googleapis.com/v4/spreadsheets/', gmail: 'https://gmail.googleapis.com/gmail/v1/users/me/messages/send', cal: 'https://www.googleapis.com/calendar/v3/calendars/', graph: 'https://graph.microsoft.com/v1.0/me/' };
const falla = (m) => Object.assign(new Error(m), { sinReintento: true });
const idHoja = (t) => { const s = String(t || '').trim(), m = /\/spreadsheets\/d\/([\w-]{20,})/.exec(s); const id = m ? m[1] : s; if (!/^[\w-]{20,}$/.test(id)) throw falla('la dirección de la planilla no es de Google Sheets'); return id; };
const rango = (pestania) => encodeURIComponent(pestania ? `'${String(pestania).replace(/'/g, "''")}'` : 'A:ZZ');
const palabra = (t) => `=?UTF-8?B?${Buffer.from(String(t), 'utf8').toString('base64')}?=`;
const correos = (t) => String(t || '').split(/[,;\s]+/).map((x) => x.trim()).filter(Boolean);

export function pasosDeCuentas({ plantilla, comoTexto, nombreSeguro, corto }) {
  const con = (ctx, aj, solo) => { const k = String(aj.conexion || 'google').trim(), clave = ctx.clave(k), prov = ctx.cuenta(k);
    if (!prov) throw falla(`«${k}» no es una cuenta de Google o Microsoft: entrá con la cuenta en Conexiones`);
    if (solo && prov !== solo) throw falla(`este paso necesita una cuenta de ${PROVEEDORES[solo].nombre}`);
    return { prov, h: { authorization: 'Bearer ' + clave } }; };
  const zona = 'America/Montevideo';
  // «2026-12-24 15:30», «24/12/2026 15:30» o una fecha ISO → «2026-12-24T15:30:00» (hora de Uruguay).
  function fecha(t, que) {
    const s = String(t || '').trim(); let m = /^(\d{4})-(\d{2})-(\d{2})(?:[T ](\d{1,2}):(\d{2}))?/.exec(s), y, mo, d, hh, mm;
    if (m) [, y, mo, d, hh, mm] = m; else if ((m = /^(\d{1,2})\/(\d{1,2})\/(\d{4})(?:[ ,]+(\d{1,2}):(\d{2}))?/.exec(s))) [, d, mo, y, hh, mm] = m; else throw falla(`${que}: «${corto(s, 30)}» no es una fecha (va como 24/12/2026 15:30)`);
    const dos = (x) => String(x ?? 0).padStart(2, '0'); if (+mo < 1 || +mo > 12 || +d < 1 || +d > 31 || +(hh || 0) > 23 || +(mm || 0) > 59) throw falla(`${que}: «${corto(s, 30)}» no es una fecha`);
    return `${y}-${dos(mo)}-${dos(d)}T${dos(hh)}:${dos(mm)}:00`;
  }
  const mas = (f, min) => new Date(Date.parse(f + 'Z') + min * 60e3).toISOString().slice(0, 19);
  return {
    'hoja.leer': { async correr(ctx, d, aj) {
      const { h } = con(ctx, aj, 'google'), g = nombreSeguro(aj.guardar_en, 'filas');
      const r = await ctx.p.http(`${API.hoja}${idHoja(plantilla(aj.planilla, d))}/values/${rango(plantilla(aj.pestania, d))}`, { metodo: 'GET', headers: h, tiempo: 30 });
      const [tit = [], ...filas] = r.values || [], max = Math.max(1, Math.min(Number(aj.maximo) || 200, 2000)), nombres = tit.map((t, i) => String(t || 'columna_' + (i + 1)).trim());
      let L = filas.map((f, i) => ({ ...Object.fromEntries(nombres.map((n, j) => [n, f[j] ?? ''])), fila: i + 2 }));
      const col = plantilla(aj.columna, d).trim(), v = plantilla(aj.valor, d).trim().toLowerCase();
      if (col) { if (!nombres.includes(col)) throw falla(`la planilla no tiene una columna «${corto(col, 40)}»`); L = L.filter((x) => String(x[col]).trim().toLowerCase() === v); }
      d[g] = L.slice(0, max); d[g + '_cuantas'] = L.length;
      return { salida: L.length ? 'si' : 'no', resumen: `Leyó ${L.length} fila${L.length === 1 ? '' : 's'}${col ? ` con ${col} = «${corto(v, 30)}»` : ''}` };
    } },
    'hoja.sumar': { async correr(ctx, d, aj) {
      const { h } = con(ctx, aj, 'google'), id = idHoja(plantilla(aj.planilla, d)), pest = plantilla(aj.pestania, d), vals = Object.fromEntries(Object.entries(aj.valores || {}).filter(([k]) => k.trim()).map(([k, v]) => [k.trim(), plantilla(v, d)]));
      if (!Object.keys(vals).length) return { salida: 'fin', resumen: 'Faltan las columnas' };
      const cab = ((await ctx.p.http(`${API.hoja}${id}/values/${encodeURIComponent((pest ? `'${pest.replace(/'/g, "''")}'!` : '') + '1:1')}`, { metodo: 'GET', headers: h, tiempo: 30 })).values || [[]])[0].map((x) => String(x).trim());
      const falta = Object.keys(vals).filter((k) => !cab.includes(k)); if (falta.length) throw falla(`la planilla no tiene la columna «${corto(falta[0], 40)}» en la primera fila`);
      // RAW: lo que llega de afuera se guarda como texto; una celda que empieza con «=» no se vuelve una fórmula.
      await ctx.efecto('hoja', () => ctx.p.http(`${API.hoja}${id}/values/${rango(pest)}:append?valueInputOption=RAW&insertDataOption=INSERT_ROWS`, { json: { values: [cab.map((c) => vals[c] ?? '')] }, headers: h, tiempo: 30 }), {}, { a: 'planilla', texto: corto(Object.entries(vals).map(([k, v]) => `${k}: ${v}`).join(' · '), 300) });
      return { resumen: `${ctx.sombra ? 'Habría sumado' : 'Sumó'} una fila: ${corto(Object.values(vals).join(' · '), 80)}` };
    } },
    'correo.enviar': { async correr(ctx, d, aj) {
      const para = correos(plantilla(aj.para, d)), asunto = plantilla(aj.asunto, d).replace(/[\r\n]+/g, ' ').trim().slice(0, 250), texto = plantilla(aj.texto, d).trim().slice(0, 50000);
      if (!para.length || !texto) return { salida: 'fin', resumen: 'Falta a quién o el texto' };
      if (para.length > 20 || para.some((x) => !/^[^\s@<>"]+@[^\s@<>"]+\.[a-z]{2,}$/i.test(x))) throw falla(`«${corto(para.join(', '), 60)}» no es una lista de correos válida (hasta 20)`);
      if (aj.aprobar && !ctx.sombra && !ctx.aprobado) return { espera: { resumen: `Mandarle un correo a ${corto(para.join(', '), 80)}`, detalle: { a: para.join(', '), texto: `${asunto}\n\n${texto}`.slice(0, 3000) } } };
      const { prov, h } = con(ctx, aj);
      await ctx.efecto('correo', () => prov === 'google'
        ? ctx.p.http(API.gmail, { json: { raw: Buffer.from(`To: ${para.join(', ')}\r\nSubject: ${palabra(asunto)}\r\nMIME-Version: 1.0\r\nContent-Type: text/plain; charset=utf-8\r\nContent-Transfer-Encoding: base64\r\n\r\n${Buffer.from(texto, 'utf8').toString('base64').replace(/(.{76})/g, '$1\r\n')}`).toString('base64url') }, headers: h })
        : ctx.p.http(API.graph + 'sendMail', { json: { message: { subject: asunto, body: { contentType: 'Text', content: texto }, toRecipients: para.map((a) => ({ emailAddress: { address: a } })) } }, headers: h }), {}, { a: para.join(', '), texto: corto(`${asunto} · ${texto}`, 400) });
      return { resumen: `${ctx.sombra ? 'Habría mandado' : 'Mandó'} un correo a ${corto(para.join(', '), 60)}: «${corto(asunto, 50)}»` };
    } },
    'agenda.crear': { async correr(ctx, d, aj) {
      const titulo = plantilla(aj.titulo, d).trim().slice(0, 200), ini = fecha(plantilla(aj.cuando, d), 'cuándo'), fin = mas(ini, Math.max(5, Math.min(Number(aj.minutos) || 60, 1440))), lugar = plantilla(aj.lugar, d).slice(0, 300), detalle = plantilla(aj.detalle, d).slice(0, 5000), inv = correos(plantilla(aj.invitados, d)).slice(0, 20), g = nombreSeguro(aj.guardar_en, 'evento');
      if (!titulo) return { salida: 'fin', resumen: 'Falta el título' };
      if (aj.aprobar && !ctx.sombra && !ctx.aprobado) return { espera: { resumen: `Agendar «${corto(titulo, 60)}» el ${ini.replace('T', ' ').slice(0, 16)}`, detalle: { a: inv.join(', ') || 'mi agenda', texto: `${titulo}\n${detalle}` } } };
      const { prov, h } = con(ctx, aj);
      const r = await ctx.efecto('agenda', () => prov === 'google'
        ? ctx.p.http(`${API.cal}primary/events?sendUpdates=${inv.length ? 'all' : 'none'}`, { json: { summary: titulo, description: detalle, location: lugar, start: { dateTime: ini, timeZone: zona }, end: { dateTime: fin, timeZone: zona }, attendees: inv.map((email) => ({ email })) }, headers: h })
        : ctx.p.http(API.graph + 'events', { json: { subject: titulo, body: { contentType: 'text', content: detalle }, location: { displayName: lugar }, start: { dateTime: ini, timeZone: zona }, end: { dateTime: fin, timeZone: zona }, attendees: inv.map((address) => ({ emailAddress: { address }, type: 'required' })) }, headers: h }), { id: 'prueba' }, { a: inv.join(', ') || 'agenda', texto: `${titulo} · ${ini.replace('T', ' ').slice(0, 16)}` });
      d[g] = { id: r.id || '', enlace: r.htmlLink || r.webLink || '', titulo, inicio: ini, fin };
      return { resumen: `${ctx.sombra ? 'Habría agendado' : 'Agendó'} «${corto(titulo, 50)}» el ${ini.replace('T', ' ').slice(0, 16)}` };
    } },
    'agenda.leer': { async correr(ctx, d, aj) {
      const { prov, h } = con(ctx, aj), g = nombreSeguro(aj.guardar_en, 'eventos'), t0 = ctx.ahora(), dias = Math.max(1, Math.min(Number(aj.dias) || 1, 60)), a = new Date(t0).toISOString(), b = new Date(t0 + dias * 864e5).toISOString();
      const r = prov === 'google' ? await ctx.p.http(`${API.cal}primary/events?singleEvents=true&orderBy=startTime&maxResults=50&timeMin=${encodeURIComponent(a)}&timeMax=${encodeURIComponent(b)}&timeZone=${encodeURIComponent(zona)}`, { metodo: 'GET', headers: h, tiempo: 30 })
        : await ctx.p.http(`${API.graph}calendarView?startDateTime=${encodeURIComponent(a)}&endDateTime=${encodeURIComponent(b)}&$orderby=start/dateTime&$top=50&$select=subject,start,end,location`, { metodo: 'GET', headers: { ...h, prefer: `outlook.timezone="${zona}"` }, tiempo: 30 });
      const hora = (x) => String(x?.dateTime || x?.date || '').slice(0, 16).replace('T', ' ');
      d[g] = (r.items || r.value || []).map((e) => ({ titulo: comoTexto(e.summary ?? e.subject ?? ''), inicio: hora(e.start), fin: hora(e.end), lugar: comoTexto(e.location?.displayName ?? e.location ?? '') }));
      return { salida: d[g].length ? 'si' : 'no', resumen: `${d[g].length} evento${d[g].length === 1 ? '' : 's'} en ${dias === 1 ? 'las próximas 24 horas' : `los próximos ${dias} días`}` };
    } },
  };
}
