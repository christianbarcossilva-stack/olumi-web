// Dónde guarda el motor sus datos. Dos versiones con la misma forma:
//   supabase(url, clave) → producción (tablas auto_* de esquema.sql, solo con la clave de servicio)
//   memoria()            → pruebas, sin red
import { createCipheriv, createDecipheriv, randomBytes, createPrivateKey, createPublicKey, diffieHellman, hkdfSync } from 'node:crypto';

export const cifrar = (texto, llave) => {
  const iv = randomBytes(12), c = createCipheriv('aes-256-gcm', llave, iv);
  const ct = Buffer.concat([c.update(String(texto), 'utf8'), c.final()]);
  return Buffer.concat([iv, c.getAuthTag(), ct]).toString('base64');
};
export const descifrar = (b64, llave) => {
  const b = Buffer.from(b64, 'base64'), d = createDecipheriv('aes-256-gcm', llave, b.subarray(0, 12));
  d.setAuthTag(b.subarray(12, 28));
  return Buffer.concat([d.update(b.subarray(28)), d.final()]).toString('utf8');
};
// Claves cargadas desde la página: el navegador las cifra con la llave pública del motor (X25519 + AES-GCM) y solo el motor las abre.
// La llave privada sale de MOTOR_LLAVE, así que no hay otro archivo que cuidar.
export function llavesX(llave) {
  const d = Buffer.from(hkdfSync('sha256', llave, Buffer.alloc(0), 'girvo-x25519', 32));
  const priv = createPrivateKey({ key: Buffer.concat([Buffer.from('302e020100300506032b656e04220420', 'hex'), d]), format: 'der', type: 'pkcs8' });
  return { priv, publica: createPublicKey(priv).export({ format: 'der', type: 'spki' }).subarray(-32).toString('base64') };
}
export function abrirV2(texto, priv) {
  const j = JSON.parse(Buffer.from(texto.slice(3), 'base64').toString('utf8'));
  const epk = createPublicKey({ key: Buffer.concat([Buffer.from('302a300506032b656e032100', 'hex'), Buffer.from(j.e, 'base64')]), format: 'der', type: 'spki' });
  const k = Buffer.from(hkdfSync('sha256', diffieHellman({ privateKey: priv, publicKey: epk }), Buffer.alloc(0), 'girvo-clave', 32));
  const ct = Buffer.from(j.c, 'base64'), dc = createDecipheriv('aes-256-gcm', k, Buffer.from(j.i, 'base64'));
  dc.setAuthTag(ct.subarray(-16));
  return Buffer.concat([dc.update(ct.subarray(0, -16)), dc.final()]).toString('utf8');
}
const iso = (ms) => new Date(ms).toISOString();

export function supabase(url, clave, llave, red = fetch) {
  const x = llavesX(llave);
  const h = { apikey: clave, authorization: 'Bearer ' + clave, 'content-type': 'application/json' };
  const rest = async (ruta, { metodo = 'GET', cuerpo, pref } = {}) => {
    const r = await red(url + '/rest/v1/' + ruta, { method: metodo, headers: pref ? { ...h, prefer: pref } : h, body: cuerpo && JSON.stringify(cuerpo), signal: AbortSignal.timeout(15000) });
    const txt = await r.text();
    if (!r.ok) throw new Error(`la base respondió ${r.status} en ${metodo} ${ruta.split('?')[0]}: ${txt.slice(0, 200)}`);
    return txt ? JSON.parse(txt) : null;                            // guardar sin pedir la fila de vuelta contesta 201 o 204 sin cuerpo
  };
  const uno = async (ruta) => (await rest(ruta))[0] || null, rpc = (fn, cuerpo) => rest('rpc/' + fn, { metodo: 'POST', cuerpo });
  // Lo que se lee en cada paso y casi nunca cambia (las claves y los datos de la empresa) se recuerda unos segundos: leerlas y abrirlas
  // en cada paso era la mitad del trabajo del motor. Lo que cambia el motor se olvida en el momento.
  const guardado = new Map();
  const recordar = (k, buscar) => { const x = guardado.get(k); if (x && x.hasta > Date.now()) return x.v; if (guardado.size > 2000) guardado.clear(); const v = buscar(); guardado.set(k, { v, hasta: Date.now() + 10e3 }); Promise.resolve(v).catch(() => guardado.delete(k)); return v; };
  const FLUJO = 'select=id,org_id,nombre,descripcion,receta,prendido,modo,ajustes,token,definicion';   // sin el borrador: pesa y solo lo usa una prueba
  return {
    flujoPorToken: (t) => uno(`auto_flujos?token=eq.${encodeURIComponent(t)}&prendido=is.true&${FLUJO}&limit=1`),
    flujo: (id, borrador) => uno(`auto_flujos?id=eq.${id}&${FLUJO}${borrador ? ',borrador' : ''}&limit=1`),
    encolar: (t) => rest('auto_trabajos', { metodo: 'POST', cuerpo: { flujo_id: t.flujo, org_id: t.org, paso: t.paso, datos: t.datos, correr_en: iso(t.en) }, pref: 'return=minimal' }),
    tomar: (n, porEmpresa) => rpc('auto_tomar', { n, por_empresa: porEmpresa }),
    // «sigo con esto»: un trabajo que el motor no renueva en 5 minutos se da por perdido y se vuelve a tomar
    sigo: (ids) => rest(`auto_trabajos?id=in.(${ids.join()})&estado=eq.corriendo`, { metodo: 'PATCH', cuerpo: { tomado_en: iso(Date.now()) }, pref: 'return=minimal' }),
    // Cierra un trabajo, lo anota y pone en la cola lo que sigue, todo junto o nada (motor.mjs → avanzar). false: tope de mensajes del mes.
    // Si la base no contesta se insiste: el paso ya hizo lo suyo y repetirlo mandaría dos veces lo mismo.
    async avanzar(p) {
      const cuerpo = { p: { ...p, en: p.en && iso(p.en), sigue: (p.sigue || []).map((x) => ({ ...x, en: iso(x.en) })) } };
      for (let i = 0; ; i++) {
        try { return await rpc('auto_avanzar', cuerpo); }
        catch (e) { if (i && p.trabajo && /ya_tomado/.test(e.message)) return true; if (i > 3 || /respondió 4/.test(e.message)) throw e; await new Promise((r) => setTimeout(r, 500 * 3 ** i)); }
      }
    },
    // al terminar bien se borran los datos (mensajes, audios): lo que importa queda en auto_ejecuciones.
    // Si terminó en error se guardan 7 días, para poder reintentarlo desde la página.
    cerrar: (id, estado, error = null) => rest(`auto_trabajos?id=eq.${id}`, { metodo: 'PATCH', cuerpo: estado === 'listo' ? { estado, error, datos: {} } : { estado, error }, pref: 'return=minimal' }),
    leer: async (flujo, k) => (await uno(`auto_estado?flujo_id=eq.${flujo}&clave=eq.${encodeURIComponent(k)}&select=valor`))?.valor,
    // guardar «nada» es olvidar: se borra la fila (la columna no acepta vacío)
    guardar: (flujo, k, valor) => (valor == null ? rest(`auto_estado?flujo_id=eq.${flujo}&clave=eq.${encodeURIComponent(k)}`, { metodo: 'DELETE', pref: 'return=minimal' })
      : rest('auto_estado', { metodo: 'POST', cuerpo: { flujo_id: flujo, clave: k, valor, actualizado: iso(Date.now()) }, pref: 'resolution=merge-duplicates,return=minimal' })),
    registrar: (e) => rest('auto_ejecuciones', { metodo: 'POST', cuerpo: e, pref: 'return=minimal' }),
    // «Juntar»: todo lo que empieza igual (las claves no llevan % ni _, así que «like» no confunde nada), quedarse con una clave solo si nadie
    // la tenía (insert … on conflict do nothing: si dos llegan a la vez, uno solo recibe la fila) y borrar lo de un lote ya juntado.
    leerPrefijo: (flujo, pre) => rest(`auto_estado?flujo_id=eq.${flujo}&clave=like.${encodeURIComponent(pre + '*')}&select=clave,valor&limit=2000`),
    reclamar: async (flujo, k, valor) => ((await rest('auto_estado', { metodo: 'POST', cuerpo: { flujo_id: flujo, clave: k, valor, actualizado: iso(Date.now()) }, pref: 'resolution=ignore-duplicates,return=representation' })) || []).length > 0,
    borrarPrefijo: (flujo, pre) => rest(`auto_estado?flujo_id=eq.${flujo}&clave=like.${encodeURIComponent(pre + '*')}`, { metodo: 'DELETE', pref: 'return=minimal' }),
    // una clave que no se puede abrir (cargada con otra llave) se ignora: el bloque avisa «falta la clave»
    claves: (org) => recordar('c:' + org, async () => Object.fromEntries((await rest(`auto_claves?org_id=eq.${org}&select=nombre,valor`)).flatMap((c) => { try { return [[c.nombre, c.valor.startsWith('v2:') ? abrirV2(c.valor, x.priv) : descifrar(c.valor, llave)]]; } catch { return []; } }))),
    olvidar: (org) => { guardado.delete('c:' + org); guardado.delete('e:' + org); },
    // Lo de la empresa que mira el motor: si entra con su cuenta, qué números de WhatsApp son suyos y sus variables.
    deEmpresa: (org) => recordar('e:' + org, () => uno(`auto_empresas?org_id=eq.${org}&select=activa,numeros,variables&limit=1`)),
    // Las tablas propias de la empresa (auto_tablas): la función de la base revisa que la tabla sea de ella.
    tablas: (org) => (hacer, tabla, p = {}) => rpc('auto_tabla_usar', { org, hacer, tabla, p }),
    // Prospectos de Olumi (auto_prospecto_*): las reglas de a quién, cuándo y cuántos están en la base.
    prospectos: (org) => ({ tomar: (probar) => rpc('auto_prospecto_tomar', { org, probar: !!probar }), anotar: (prospecto, que, d) => rpc('auto_prospecto_anotar', { org, prospecto, que, d }), respuesta: (de, que, d) => rpc('auto_prospecto_respuesta', { org, de, que, d }) }),
    ponerClave: (org, nombre, valor) => (guardado.delete('c:' + org), rest('auto_claves', { metodo: 'POST', cuerpo: { org_id: org, nombre, valor: cifrar(valor, llave) }, pref: 'resolution=merge-duplicates,return=minimal' })),
    sumarGasto: (org, usd) => rpc('auto_sumar_gasto', { org, usd }),
    latido: (version) => rest('auto_motor', { metodo: 'POST', cuerpo: { id: 1, visto: iso(Date.now()), version, publica: x.publica }, pref: 'resolution=merge-duplicates,return=minimal' }),
    // Conexiones: el resultado de la última prueba queda al lado de la clave (lo muestra la página).
    clavesLista: () => rest('auto_claves?select=org_id,nombre,ok'),
    // La aplicación de Google o Microsoft de Unity Tech (una para todas las empresas) y abrir algo que cifró el navegador.
    app: async (prov) => { const a = (await uno('auto_motor?id=eq.1&select=apps'))?.apps?.[prov]; return a ? { id: a.id, secreto: abrirV2(a.secreto, x.priv) } : null; },
    abrir: (t) => abrirV2(t, x.priv),
    // Lo que el copiloto puede usar de una empresa (nombres nada más, nunca una clave).
    empresa: async (org) => {
      const [agentes, flujos, modulos, claves, tablas, emp] = await Promise.all([rest(`auto_agentes?org_id=eq.${org}&select=id,nombre&limit=60`), rest(`auto_flujos?org_id=eq.${org}&archivado=is.null&definicion=cs.${encodeURIComponent(JSON.stringify({ nodos: [{ bloque: 'disparo.flujo' }] }))}&select=id,nombre&limit=60`),
        rest(`auto_modulos?or=(org_id.is.null,org_id.eq.${org})&select=slug,titulo,ayuda,campos,guardar_en&limit=60`), rest(`auto_claves?org_id=eq.${org}&select=nombre`),
        rest(`auto_tablas?org_id=eq.${org}&select=nombre,columnas&limit=60`), uno(`auto_empresas?org_id=eq.${org}&select=variables&limit=1`)]);
      return { agentes, flujos, modulos, claves: claves.map((c) => c.nombre), tablas, variables: Object.keys(emp?.variables || {}) };
    },
    claveProbada: (org, nombre, ok, detalle) => rest(`auto_claves?org_id=eq.${org}&nombre=eq.${encodeURIComponent(nombre)}`, { metodo: 'PATCH', cuerpo: { ok, detalle: String(detalle || '').slice(0, 300), probada: iso(Date.now()) }, pref: 'return=minimal' }),
    // Los flujos prendidos que arrancan con ese disparador (los que dispara el reloj).
    flujosCon: (bloque) => rest(`auto_flujos?prendido=is.true&${FLUJO}&definicion=cs.${encodeURIComponent(JSON.stringify({ nodos: [{ bloque }] }))}`),
    // Agentes: su ficha, la memoria de cada persona, la búsqueda en sus documentos y su gasto del mes.
    agente: (id) => uno(`auto_agentes?id=eq.${id}&limit=1`),
    modulo: (slug, org) => uno(`auto_modulos?slug=eq.${encodeURIComponent(slug)}&or=(org_id.is.null,org_id.eq.${org})&limit=1`),
    memoria: (agente, contacto) => uno(`auto_memoria?agente_id=eq.${agente}&contacto=eq.${encodeURIComponent(contacto)}&select=nombre,hechos,charla,pasado,guardia&limit=1`),
    guardarMemoria: (agente, contacto, m) => rest('auto_memoria', { metodo: 'POST', cuerpo: { agente_id: agente, contacto, nombre: m.nombre || '', hechos: m.hechos, charla: m.charla, pasado: m.pasado || null, guardia: m.guardia || {}, actualizado: iso(Date.now()) }, pref: 'resolution=merge-duplicates,return=minimal' }),
    buscar: (agente, consulta, n) => rpc('auto_buscar', { agente, consulta, n }),
    gastoAgente: (agente, usd, tope) => rpc('auto_gasto_de_agente', { agente, usd, tope }),
    pedirAprobacion: (a) => rest('auto_aprobaciones', { metodo: 'POST', cuerpo: a, pref: 'return=minimal' }),
    // Olumi · la oportunidad de quien escribe y su calificación (funciones de propuestas/calificar-1512.sql; ahí están las reglas).
    oportunidad: (org, tel) => rpc('auto_oportunidad_ver', { org, tel }),
    calificar: (p) => rpc('auto_oportunidad_calificar', { org: p.org, tel: p.tel, agente: p.agente, calif: p.calif, paso: p.paso, nota: p.nota || '', crear: p.crear }),
    // Sincronía (sincro-1912.sql): el buzón común de las apps. Girvo toma las notas, corre la receta de la base y cierra o reintenta.
    eventosTomar: (n) => rpc('ut_eventos_tomar', { n }),
    receta: (fn, evento) => rpc(fn, { evento }),
    eventoFin: (evento, est, res, hasta) => rpc('ut_evento_fin', { evento, est, res: res ?? null, hasta: hasta ?? null }),
    limpiar: async () => {
      await rpc('ut_eventos_limpiar', {}).catch(() => {});   // sin sincro-1912.sql no hay buzón
      await rest(`auto_ejecuciones?creado=lt.${iso(Date.now() - 30 * 864e5)}`, { metodo: 'DELETE', pref: 'return=minimal' });
      await rest(`auto_trabajos?estado=in.(listo,error)&creado=lt.${iso(Date.now() - 7 * 864e5)}`, { metodo: 'DELETE', pref: 'return=minimal' });
      // restos de un «Juntar» que no terminó (el flujo se borró a mitad, un elemento llegó dos veces): a los 8 días
      await rest(`auto_estado?clave=like.j:*&actualizado=lt.${iso(Date.now() - 8 * 864e5)}`, { metodo: 'DELETE', pref: 'return=minimal' });
      // lo que nadie aprobó en 7 días vence, y se borra con qué seguía (mensajes de clientes)
      await rest(`auto_aprobaciones?estado=eq.pendiente&creado=lt.${iso(Date.now() - 7 * 864e5)}`, { metodo: 'PATCH', cuerpo: { estado: 'vencida', datos: {} }, pref: 'return=minimal' });
    },
  };
}

export function memoria({ prospectos = null, flujos = [], claves = {}, tope = 20, ahora = Date.now, agentes = [], documentos = [], modulos = [], oportunidades = null, buzon = null, recetas = null, apps = {}, empresas = {} } = {}) {
  const T = [], TB = {}, E = new Map(), G = new Map(), R = [], M = new Map(), GA = new Map(), A = [], P = new Map();
  let sig = 1;
  const palabras = (t) => String(t || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').match(/[a-z0-9]{4,}/g) || [];
  return {
    T, R, G, M, GA, A, P,
    flujosCon: async (bloque) => flujos.filter((f) => f.prendido && f.definicion?.nodos?.some((n) => n.bloque === bloque)),
    app: async (prov) => apps[prov] || null,
    abrir: (t) => t,
    ponerClave: async (org, nombre, valor) => void ((claves[org] ??= {})[nombre] = valor),
    empresa: async (org) => ({ agentes: agentes.filter((a) => a.org_id === org), flujos: flujos.filter((f) => f.org_id === org && f.definicion?.nodos?.some((n) => n.bloque === 'disparo.flujo')).map((f) => ({ id: f.id, nombre: f.nombre })), modulos, claves: Object.keys(claves[org] || {}) }),
    clavesLista: async () => Object.entries(claves).flatMap(([org_id, c]) => Object.keys(c).map((nombre) => ({ org_id, nombre, ok: P.get(org_id + '|' + nombre)?.ok ?? null }))),
    claveProbada: async (org, nombre, ok, detalle) => void P.set(org + '|' + nombre, { ok, detalle }),
    agente: async (id) => structuredClone(agentes.find((a) => a.id === id) || null),
    modulo: async (slug, org) => structuredClone(modulos.find((m) => m.slug === slug && (!m.org_id || m.org_id === org)) || null),
    deEmpresa: async (org) => empresas[org] || null,
    TB,
    tablas: (org) => async (hacer, tabla, p = {}) => tablaDeMentira(TB, org, hacer, tabla, p),
    prospectos: (org) => prospectos?.(org),
    olvidar: () => {},
    sigo: async () => {},
    memoria: async (ag, c) => structuredClone(M.get(ag + '|' + c) || null),
    guardarMemoria: async (ag, c, m) => void M.set(ag + '|' + c, structuredClone(m)),
    buscar: async (ag, q, n) => { const w = palabras(q); return documentos.filter((d) => d.agente === ag && palabras(d.texto).some((x) => w.includes(x))).slice(0, n).map((d) => ({ titulo: d.titulo, texto: d.texto })); },
    gastoAgente: async (ag, usd, top) => { const v = (GA.get(ag) || 0) + usd; GA.set(ag, v); return v < top; },
    pedirAprobacion: async (a) => void A.push({ id: A.length + 1, estado: 'pendiente', ...structuredClone(a) }),
    flujoPorToken: async (t) => flujos.find((f) => f.token === t && f.prendido) || null,
    flujo: async (id) => flujos.find((f) => f.id === id) || null,
    encolar: async (t) => { T.push({ id: sig++, flujo_id: t.flujo ?? null, agente_id: t.agente ?? null, org_id: t.org, paso: t.paso, datos: structuredClone(t.datos), correr_en: t.en ?? ahora(), intentos: 0, estado: 'pendiente' }); },
    tomar: async (n, porEmpresa) => {
      const t0 = ahora(), ocup = {};
      T.filter((t) => t.estado === 'corriendo').forEach((t) => (ocup[t.org_id] = (ocup[t.org_id] || 0) + 1));
      const out = [];
      for (const t of T.filter((t) => t.estado === 'pendiente' && t.correr_en <= t0).sort((a, b) => a.correr_en - b.correr_en)) {
        if (out.length >= n || (ocup[t.org_id] || 0) >= porEmpresa) continue;
        ocup[t.org_id] = (ocup[t.org_id] || 0) + 1; t.estado = 'corriendo'; t.intentos++; out.push(structuredClone(t));
      }
      return out;
    },
    cerrar: async (id, estado, error = null) => Object.assign(T.find((t) => t.id === id), estado === 'listo' ? { estado, error, datos: {} } : { estado, error }),
    async avanzar({ org, flujo = null, trabajo, intento, estado = 'listo', error = null, en, registro, sigue = [], bien, cuenta }) {
      if (cuenta && empresas[org]) { const e = empresas[org]; e.corridas = (e.corridas || 0) + 1; if (e.max_corridas != null && e.corridas > e.max_corridas) return false; }
      if (trabajo) { const t = T.find((x) => x.id === trabajo); if (intento != null && (t.estado !== 'corriendo' || t.intentos !== intento)) throw new Error('ese trabajo ya lo tomó otro'); Object.assign(t, { estado, error, ...(estado === 'listo' ? { datos: {} } : {}), ...(en ? { correr_en: en } : {}) }); }
      for (const x of sigue) await this.encolar({ flujo, org, ...x });
      if (registro) R.push(structuredClone(registro));
      if (bien) E.delete(flujo + '|fallas');
      return true;
    },
    leer: async (f, k) => structuredClone(E.get(f + '|' + k)),
    guardar: async (f, k, v) => void (v == null ? E.delete(f + '|' + k) : E.set(f + '|' + k, structuredClone(v))),
    leerPrefijo: async (f, pre) => [...E.entries()].filter(([k]) => k.startsWith(f + '|' + pre)).map(([k, valor]) => ({ clave: k.slice(String(f).length + 1), valor: structuredClone(valor) })),
    reclamar: async (f, k, v) => { if (E.has(f + '|' + k)) return false; E.set(f + '|' + k, structuredClone(v)); return true; },
    borrarPrefijo: async (f, pre) => { for (const k of [...E.keys()]) if (k.startsWith(f + '|' + pre)) E.delete(k); },
    registrar: async (e) => void R.push(e),
    // Buzón de la Sincronía de mentira: «buzon» es la lista de notas y «recetas(fn, nota)» hace de la base. Sin buzón, como sin sincro-1912.sql.
    B: buzon,
    eventosTomar: async (n) => {
      if (!buzon) throw new Error('la base respondió 404 en POST rpc/ut_eventos_tomar: Could not find the function');
      const t0 = ahora(), L = buzon.filter((e) => (e.estado === 'pendiente' && e.proximo <= t0) || (e.estado === 'tomado' && e.tomado < t0 - 600e3)).sort((a, b) => a.proximo - b.proximo).slice(0, n);
      for (const e of L) Object.assign(e, { estado: 'tomado', tomado: t0, intentos: (e.intentos || 0) + 1 });
      return structuredClone(L);
    },
    receta: async (fn, id) => { const e = buzon.find((x) => x.id === id), r = await recetas(fn, e); if (r?.estado) Object.assign(e, { estado: r.estado, resultado: r, ...(r.hasta ? { proximo: r.hasta, intentos: 0 } : {}) }); return structuredClone(r); },
    eventoFin: async (id, est, res, hasta) => void Object.assign(buzon.find((x) => x.id === id), { estado: est, resultado: res ?? null, ...(hasta ? { proximo: new Date(hasta).getTime() } : {}) }),
    claves: async (org) => ({ ...(claves[org] || {}) }),
    sumarGasto: async (org, usd) => { const v = (G.get(org) || 0) + usd; G.set(org, v); return v < tope; },
    latido: async () => {},
    limpiar: async () => {},
    // Olumi de mentira para las pruebas: las mismas reglas que calificar-1512.sql, en corto. Sin «oportunidades» hace como si la función no existiera.
    O: oportunidades,
    oportunidad: async (org, tel) => {
      if (!oportunidades) throw new Error('la base respondió 404 en POST rpc/auto_oportunidad_ver: Could not find the function');
      const o = oportunidades.find((x) => x.org_id === org && x.tel.slice(-8) === String(tel).slice(-8) && !['gan', 'per'].includes(x.etapa));
      const a = o?.actividades?.find((x) => !x.hecha);
      return { oportunidad: o ? { id: o.id, titulo: o.titulo, etapa: o.etapa, calif: o.calif || {}, proximo: a ? { titulo: a.titulo, fecha: a.fecha, del_agente: a.auto === 'agente' } : null } : null };
    },
    calificar: async (p) => {
      if (!oportunidades) throw new Error('la base respondió 404 en POST rpc/auto_oportunidad_calificar: Could not find the function');
      let o = oportunidades.find((x) => x.org_id === p.org && x.tel.slice(-8) === String(p.tel).slice(-8) && !['gan', 'per'].includes(x.etapa)), creada = false;
      if (!o && !p.crear) return { ok: false, motivo: 'sin_oportunidad' };
      if (!o) { o = { id: 'op' + (oportunidades.length + 1), org_id: p.org, tel: p.tel, titulo: p.crear.titulo || 'Consulta por WhatsApp', etapa: 'nuevo', origen: 'WhatsApp', calif: {}, actividades: [], bitacora: [] }; oportunidades.push(o); creada = true; }
      const cf = o.calif || {}, persona = cf.por && cf.por !== 'agente', puestos = [], respetados = [];
      for (const k of ['pres', 'decide', 'cuando', 'nec']) { const v = p.calif?.[k]; if (!v) continue; if (cf[k] && persona) { if (cf[k] !== v) respetados.push(k); continue; } if (cf[k] !== v) { cf[k] = v; puestos.push(k); } }
      if (puestos.length) Object.assign(cf, { en: ahora() }, persona ? {} : { por: 'agente', agente: p.agente }, p.nota ? { nota: p.nota } : {});
      o.calif = cf; o.actividades ||= [];
      let paso = null;
      if (p.paso) {
        const a = o.actividades.find((x) => !x.hecha && x.auto !== 'agente') || o.actividades.find((x) => !x.hecha);
        if (a && a.auto !== 'agente') paso = { estado: 'ya_habia', titulo: a.titulo, fecha: a.fecha };
        else if (a) { Object.assign(a, p.paso); paso = { estado: 'movido', ...p.paso }; }
        else { o.actividades.push({ ...p.paso, hecha: false, auto: 'agente' }); paso = { estado: 'nuevo', ...p.paso }; }
      }
      if (puestos.length || ['nuevo', 'movido'].includes(paso?.estado)) (o.bitacora ||= []).push({ by: p.agente, texto: 'Calificación de ' + p.agente });
      return { ok: true, oportunidad: o.id, titulo: o.titulo, creada, puestos, respetados, paso, calif: { ...cf } };
    },
  };
}

// Las tablas propias, en memoria, para las pruebas: lo mismo que auto_tabla_usar en la base.
function tablaDeMentira(TB, org, hacer, tabla, p) {
  const k = org + '|' + String(tabla).trim().toLowerCase(), t = TB[k]; if (!t) throw new Error(`no hay una tabla «${tabla}»`);
  const es = (f) => !p.columna || String(f.datos[p.columna] ?? '').trim().toLowerCase() === String(p.valor ?? '').trim().toLowerCase();
  if (hacer === 'leer') { const L = t.filas.filter(es); return { cuantas: L.length, filas: L.slice(0, p.maximo || 100).map((f) => ({ fila: f.id, ...f.datos })) }; }
  if (hacer === 'borrar') { const n = t.filas.length; t.filas = t.filas.filter((f) => !es(f)); return { borradas: n - t.filas.length }; }
  const datos = Object.fromEntries(Object.entries(p.datos || {}).filter(([c]) => t.columnas.includes(c))), viejas = p.columna ? t.filas.filter(es) : [];
  if (viejas.length) { for (const f of viejas) Object.assign(f.datos, datos); return { cambiadas: viejas.length }; }
  t.filas.push({ id: (t.n = (t.n || 0) + 1), datos }); return { nueva: t.n };
}
