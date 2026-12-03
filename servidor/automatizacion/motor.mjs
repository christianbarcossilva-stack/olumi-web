// Girvo · motor de automatización de Unity Tech (reemplazo de n8n). Sin dependencias: Node 22.
// Cada flujo es un dibujo de bloques guardado en la base (auto_flujos.definicion: nodos + enlaces). El motor lo recorre paso a paso:
// cada paso es un trabajo de una cola durable, así que un reinicio en medio de una espera no pierde nada.
// Multiempresa: cada flujo es de una org, con sus claves y su tope de gasto; una empresa no frena a las otras.
// Qué hace cada bloque: bloques.mjs. Cómo se ve y qué ajustes tiene: admin/automatizacion/catalogo.json (lo lee también la página).
import { createServer } from 'node:http';
import { readFileSync, readdirSync } from 'node:fs';
import { randomUUID } from 'node:crypto';
import { piezas } from './piezas.mjs';
import { BLOQUES, norm, moduloImpl } from './bloques.mjs';
import { correrAgente } from './agente.mjs';

export const VERSION = '0.3.0';
const REINTENTOS = [30e3, 120e3, 600e3];   // 30 s, 2 min, 10 min; después queda en error y se puede reintentar desde la página
const leerJSON = (u) => JSON.parse(readFileSync(u, 'utf8'));

// El catálogo y las plantillas viven con la página (la web los sirve y la página arma flujos nuevos con ellas).
export function cargarDefiniciones() {
  const dir = new URL('../../admin/automatizacion/plantillas/', import.meta.url), plantillas = {};
  for (const f of readdirSync(dir).filter((f) => f.endsWith('.json'))) plantillas[f.slice(0, -5)] = leerJSON(new URL(f, dir));
  return { catalogo: leerJSON(new URL('../../admin/automatizacion/catalogo.json', import.meta.url)), plantillas };
}

// Lo que se guarda de los datos en cada paso, para verlo en la página: sin audios y con los textos largos recortados.
const foto = (d) => Object.fromEntries(Object.entries(d).filter(([k]) => k !== 'audio').map(([k, v]) => {
  const s = typeof v === 'string' ? v : JSON.stringify(v);
  return [k, typeof v === 'string' || s?.length > 400 ? (s?.length > 400 ? s.slice(0, 399) + '…' : s) : v];
}));

export function crearMotor({ resolver, almacen, catalogo, plantillas = {}, bloques = BLOQUES, porEmpresa = 3, ahora = Date.now, red = fetch, log = console.log, aviso = { instancia: 'christian' } }) {
  const defDe = (f) => (f.definicion?.nodos ? f.definicion : plantillas[f.receta]) || { nodos: [], enlaces: [] };
  const ajustes = (n, campos = catalogo.bloques[n.bloque]?.campos || []) => Object.assign(Object.fromEntries(campos.map((c) => [c.k, structuredClone(c.d)])), n.ajustes);
  const siguientes = (def, id, salida) => def.enlaces.filter((e) => e.de === id && (e.salida || 'sigue') === salida && def.nodos.some((n) => n.id === e.a)).map((e) => e.a);

  // Lo que ve un bloque: sus claves, la memoria del flujo y las piezas (IA, WhatsApp, Olumi). En prueba o en modo sombra no manda nada.
  async function contexto(flujo, prueba) {
    const claves = await almacen.claves(flujo.org_id), sombra = flujo.modo !== 'real' || !!prueba, pre = prueba ? 'prueba:' : '';
    const ctx = {
      org: flujo.org_id, flujo: flujo.id, ajustes: flujo.ajustes || {}, sombra, prueba: !!prueba, ahora, gasto: 0, efectos: [],
      clave: (n) => { if (!claves[n]) throw Object.assign(new Error(`falta la clave «${n}» de esta empresa`), { sinReintento: true }); return claves[n]; },
      // en una prueba la memoria del flujo va aparte, para no mezclarla con la de los clientes
      leer: async (k, def) => (await almacen.leer(flujo.id, pre + k)) ?? def,
      guardar: (k, v) => almacen.guardar(flujo.id, pre + k, v),
      efecto: async (nombre, hacer, simulado = {}, detalle) => { ctx.efectos.push(detalle ? { nombre, ...detalle } : nombre); return sombra ? { ...simulado, _sombra: true } : hacer(); },
      sumarGasto: async (usd) => { ctx.gasto += usd; return almacen.sumarGasto(flujo.org_id, usd); },
      // Un agente solo lo puede usar un flujo de su misma empresa.
      correrAgente: async (id, entrada, estado) => {
        const ag = id && (await almacen.agente(id));
        if (!ag || ag.org_id !== flujo.org_id) throw Object.assign(new Error('el agente elegido no existe o es de otra empresa'), { sinReintento: true });
        if (!ag.prendido) return { respuesta: '', usadas: [], resumen: `«${ag.nombre}» está apagado: no contestó` };
        return correrAgente({ ctx, almacen, catalogo, agente: ag, entrada: { origen: flujo.nombre, ...entrada }, estado, aviso: aviso?.instancia });
      },
    };
    ctx.p = piezas(ctx, red, resolver);
    return ctx;
  }

  const fila = (flujo, t, nodo, extra) => ({ flujo_id: flujo.id, org_id: flujo.org_id, trabajo_id: t?.id ?? null, corrida: t?.datos?.corrida ?? extra.corrida ?? null, nodo: nodo?.id ?? null, paso: nodo?.bloque ?? '', ms: 0, gasto_usd: 0, ...extra });
  async function seguir(flujo, def, desde, salida, datos, esperar = 0) {
    const sig = siguientes(def, desde, salida);
    for (const a of sig) await almacen.encolar({ flujo: flujo.id, org: flujo.org_id, paso: a, datos, en: ahora() + (datos.prueba ? 0 : esperar) * 1000 });
    return sig.length;
  }

  async function correr(t) {
    if (t.paso === '__agente') return charla(t);
    const t0 = ahora(), flujo = await almacen.flujo(t.flujo_id);
    if (!flujo) return almacen.cerrar(t.id, 'listo', 'el flujo ya no existe');
    if (!flujo.prendido && !t.datos?.prueba && t.paso !== '__probar') return almacen.cerrar(t.id, 'listo', 'flujo apagado');
    const def = defDe(flujo), datos = t.datos || {}, d = datos.d || {};
    let ctx, nodo;
    try {
      if (t.paso === '__probar') return await probar(flujo, def, t);
      nodo = def.nodos.find((n) => n.id === t.paso);
      let impl = nodo && bloques[nodo.bloque], campos;
      if (!impl && nodo?.bloque.startsWith('mod.')) { const m = await almacen.modulo(nodo.bloque.slice(4)); if (m) { impl = moduloImpl(m); campos = m.campos || []; } }
      if (!impl?.correr) throw Object.assign(new Error(nodo ? `bloque desconocido: ${nodo.bloque}` : `el paso «${t.paso}» ya no está en el dibujo`), { sinReintento: true });
      ctx = await contexto(flujo, datos.prueba);
      ctx.aprobado = datos.aprobado || null;
      const r = (await impl.correr(ctx, d, ajustes(nodo, campos))) || {}, salida = r.salida || 'sigue';
      if (r.espera) {                                                // espera el OK de una persona: queda en la bandeja de aprobaciones
        const { aprobado, ...resto } = datos;
        await almacen.pedirAprobacion({ org_id: flujo.org_id, flujo_id: flujo.id, nodo: nodo.id, corrida: datos.corrida || null, resumen: String(r.espera.resumen).slice(0, 300),
          detalle: { bloque: nodo.bloque, ...r.espera.detalle }, datos: { ...resto, d } });
        await almacen.cerrar(t.id, 'listo');
        return almacen.registrar(fila(flujo, t, nodo, { estado: 'espera', ms: ahora() - t0, gasto_usd: ctx.gasto,
          detalle: { resumen: 'Espera aprobación: ' + r.espera.resumen, salida: 'espera', efectos: ctx.efectos, sombra: ctx.sombra, datos: foto(d) } }));
      }
      if (datos.prueba && r.esperar) r.resumen += ' · en la prueba no espera';
      const { aprobado, ...resto } = datos;
      const n = salida === 'fin' ? 0 : await seguir(flujo, def, nodo.id, salida, { ...resto, d }, r.esperar);
      await almacen.cerrar(t.id, 'listo');
      if (r.privado) return;                                         // de un contacto bloqueado no queda rastro
      await almacen.registrar(fila(flujo, t, nodo, { estado: n ? 'ok' : 'fin', ms: ahora() - t0, gasto_usd: ctx.gasto,
        detalle: { resumen: r.resumen || '', salida, efectos: ctx.efectos, sombra: ctx.sombra, prueba: ctx.prueba, ...(r.usadas ? { usadas: r.usadas } : {}), ...(aprobado ? { aprobado: true } : {}), datos: foto(d) } }));
      if (!n && !datos.prueba) await almacen.guardar(flujo.id, 'fallas', 0);   // la corrida terminó bien: se borra la cuenta de fallas
    } catch (e) {
      const espera = REINTENTOS[t.intentos - 1], msg = String(e?.message || e).slice(0, 500), final = espera === undefined || !!e?.sinReintento;
      if (final) await almacen.cerrar(t.id, 'error', msg); else await almacen.reintentar(t.id, ahora() + espera, msg);
      await almacen.registrar(fila(flujo, t, nodo, { estado: 'error', ms: ahora() - t0, gasto_usd: ctx?.gasto || 0,
        detalle: { error: msg, intento: t.intentos, final, sombra: ctx?.sombra, prueba: !!datos.prueba, datos: foto(d) } }));
      log(`[${flujo.nombre || flujo.id}/${t.paso}] error (intento ${t.intentos}): ${msg}`);
      if (final && !datos.prueba) await fallo(flujo, nodo, msg);
    }
  }

  // Tres corridas seguidas que terminan en error: aviso por WhatsApp al número de Unity Tech (al chat propio).
  async function fallo(flujo, nodo, msg) {
    const n = ((await almacen.leer(flujo.id, 'fallas')) || 0) + 1;
    await almacen.guardar(flujo.id, 'fallas', n);
    if (n % 3 || !aviso?.instancia) return;
    try {
      const ctx = await contexto({ ...flujo, modo: 'real' });
      await ctx.p.wa.avisarDueno(aviso.instancia, `⚠️ Girvo: «${flujo.nombre || 'un flujo'}» falló ${n} veces seguidas${nodo ? ` en «${nodo.nombre}»` : ''}.\n${msg.slice(0, 200)}\nhttps://unitytech.uy/admin/automatizacion/`);
    } catch (e) { log('aviso de falla: ' + e.message); }
  }

  // «Probar con un mensaje» desde la página: arranca después del disparador, con un mensaje inventado, sin esperas y sin mandar nada.
  async function probar(flujo, def, t) {
    const trig = def.nodos.find((n) => bloques[n.bloque]?.disparo), aj = trig ? ajustes(trig) : {}, texto = String(t.datos?.texto || 'Hola').slice(0, 2000);
    const de = String(t.datos?.de || '').replace(/\D/g, '').slice(0, 15) || '59800000000';   // se puede probar como si escribiera un cliente
    const d = { instancia: aj.instancia || 'tickets', jid: de + '@s.whatsapp.net', de, nombre: 'Prueba', texto, msgId: 'prueba-' + t.id, llego: ahora(), esAudio: false };
    const datos = { corrida: t.datos?.corrida || randomUUID(), d, prueba: true };
    if (trig) await seguir(flujo, def, trig.id, 'sigue', datos);
    await almacen.cerrar(t.id, 'listo');
    await almacen.registrar(fila(flujo, { ...t, datos }, trig, { estado: 'ok', detalle: { resumen: `Mensaje de prueba: «${texto.slice(0, 80)}»`, sombra: true, prueba: true } }));
  }

  // Charla de prueba con un agente desde la página: corre en modo prueba (nada sale afuera) y deja la respuesta en el registro.
  async function charla(t) {
    const t0 = ahora(), datos = t.datos || {}, ag = await almacen.agente(t.agente_id), base = { flujo_id: null, agente_id: t.agente_id, org_id: t.org_id, trabajo_id: t.id, corrida: datos.corrida || null, nodo: null, paso: 'agente' };
    let ctx;
    try {
      if (!ag) throw new Error('el agente ya no existe');
      ctx = await contexto({ id: null, org_id: ag.org_id, modo: 'sombra', ajustes: {}, nombre: 'Prueba' }, true);
      const r = await correrAgente({ ctx, almacen, catalogo, agente: ag, entrada: { mensaje: datos.mensaje, contacto: datos.contacto, canal: 'prueba', origen: 'Prueba de ' + ag.nombre }, aviso: aviso?.instancia });
      await almacen.cerrar(t.id, 'listo');
      await almacen.registrar({ ...base, estado: 'fin', ms: ahora() - t0, gasto_usd: ctx.gasto,
        detalle: { prueba: true, mensaje: String(datos.mensaje || '').slice(0, 1000), respuesta: r.respuesta, resumen: r.resumen, usadas: r.usadas, efectos: ctx.efectos, modelo: r.modelo, pasado: r.pasado } });
    } catch (e) {
      const msg = String(e?.message || e).slice(0, 500);
      await almacen.cerrar(t.id, 'error', msg);                     // en una charla de prueba no se reintenta: se muestra el error enseguida
      await almacen.registrar({ ...base, estado: 'error', ms: ahora() - t0, gasto_usd: ctx?.gasto || 0, detalle: { prueba: true, mensaje: String(datos.mensaje || '').slice(0, 1000), error: msg } });
    }
  }

  // Una vuelta de la cola: toma lo vencido y lo corre en paralelo (con el tope por empresa que pone almacen.tomar).
  const vuelta = async (n = 10) => { const ts = await almacen.tomar(n, porEmpresa); await Promise.all(ts.map(correr)); return ts.length; };

  // Entrada de un webhook: el bloque disparador decide si le interesa; se contesta enseguida y el resto va a la cola.
  async function webhook(token, cuerpo) {
    const flujo = await almacen.flujoPorToken(token);
    if (!flujo) return { status: 404 };
    const def = defDe(flujo), trig = def.nodos.find((n) => bloques[n.bloque]?.disparo);
    if (!trig) return { status: 404 };
    const impl = bloques[trig.bloque], d = impl.disparo(cuerpo, ajustes(trig), ahora());
    if (!d) return { status: 200, tomado: false };
    for (const n of def.nodos.filter((n) => n.bloque === 'contactos.filtrar'))   // de un contacto bloqueado no se anota nada
      if (ajustes(n).bloqueados?.[d.de] || (await almacen.leer(flujo.id, 'bloq:' + d.de))) return { status: 200, tomado: false };
    const corrida = randomUUID();
    await almacen.registrar(fila(flujo, null, trig, { corrida, estado: 'ok', detalle: { resumen: impl.resumen?.(d) || 'Arrancó', sombra: flujo.modo !== 'real' } }));
    await seguir(flujo, def, trig.id, 'sigue', { corrida, d });
    return { status: 200, tomado: true };
  }

  // El reloj: una vez por minuto mira los flujos «A una hora» y arranca los que tocan (hora de Uruguay). No dispara dos veces el mismo minuto.
  let ultimoMinuto = '';
  async function reloj() {
    const p = Object.fromEntries(new Intl.DateTimeFormat('es-UY', { timeZone: 'America/Montevideo', weekday: 'short', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hour12: false })
      .formatToParts(new Date(ahora())).map((x) => [x.type, x.value]));
    const hhmm = `${p.hour === '24' ? '00' : p.hour}:${p.minute}`, marca = `${p.year}-${p.month}-${p.day} ${hhmm}`, dia = norm(p.weekday).slice(0, 2);
    if (marca === ultimoMinuto) return 0;
    ultimoMinuto = marca;
    let n = 0;
    for (const flujo of await almacen.flujosConHora()) {
      const def = defDe(flujo), trig = def.nodos.find((x) => x.bloque === 'disparo.hora'), aj = trig ? ajustes(trig) : {};
      if (!trig || !(aj.dias || []).map((x) => norm(x).slice(0, 2)).includes(dia) || !(aj.horas || []).map((h) => String(h).trim().padStart(5, '0')).includes(hhmm)) continue;
      if ((await almacen.leer(flujo.id, 'hora:ultimo')) === marca) continue;
      await almacen.guardar(flujo.id, 'hora:ultimo', marca);
      const corrida = randomUUID();
      await almacen.registrar(fila(flujo, null, trig, { corrida, estado: 'ok', detalle: { resumen: `Llegó la hora: ${hhmm}`, sombra: flujo.modo !== 'real' } }));
      await seguir(flujo, def, trig.id, 'sigue', { corrida, d: { hora: hhmm, dia: p.weekday, fecha: `${p.day}/${p.month}/${p.year}` } });
      n++;
    }
    return n;
  }

  return { vuelta, webhook, correr, reloj };
}

// Arranque en el servidor: node motor.mjs   ·   guardar una clave: echo -n 'valor' | node motor.mjs clave <org> <nombre>
if (import.meta.url === `file://${process.argv[1]}`) {
  const { supabase } = await import('./almacen.mjs');
  const { SUPABASE_URL, SUPABASE_SERVICE_KEY, MOTOR_LLAVE, PUERTO = 8080, AVISO_INSTANCIA = 'christian' } = process.env;
  const llave = Buffer.from(MOTOR_LLAVE || '', 'hex');
  if (!SUPABASE_URL || !SUPABASE_SERVICE_KEY || llave.length !== 32) { console.error('Faltan SUPABASE_URL, SUPABASE_SERVICE_KEY o MOTOR_LLAVE (64 letras hex).'); process.exit(1); }
  const almacen = supabase(SUPABASE_URL, SUPABASE_SERVICE_KEY, llave);

  if (process.argv[2] === 'clave') {
    const [, , , org, nombre] = process.argv; let v = ''; for await (const c of process.stdin) v += c;
    await almacen.ponerClave(org, nombre, v.trim()); console.log(`Clave «${nombre}» guardada (cifrada).`); process.exit(0);
  }

  const motor = crearMotor({ almacen, ...cargarDefiniciones(), aviso: { instancia: AVISO_INSTANCIA } });
  let corriendo = true, ultimaLimpieza = 0, ultimoLatido = 0;
  createServer(async (req, res) => {
    const m = req.url.match(/^\/h\/([a-f0-9]{32})$/);
    if (req.method === 'GET' && req.url === '/salud') return res.end('ok');
    if (req.method !== 'POST' || !m) { res.statusCode = 404; return res.end(); }
    const partes = []; let tam = 0;
    for await (const c of req) { if ((tam += c.length) > 25e6) { res.statusCode = 413; return res.end(); } partes.push(c); }
    try { const r = await motor.webhook(m[1], JSON.parse(Buffer.concat(partes).toString('utf8') || '{}')); res.statusCode = r.status; res.end(r.status === 200 ? 'ok' : ''); }
    catch (e) { console.error('webhook:', e.message); res.statusCode = 500; res.end(); }
  }).listen(PUERTO, () => console.log(`Girvo ${VERSION} escuchando en ${PUERTO}`));
  process.on('SIGTERM', () => (corriendo = false));
  while (corriendo) {
    try {
      const n = (await motor.vuelta()) + (await motor.reloj());
      if (Date.now() - ultimoLatido > 30e3) { ultimoLatido = Date.now(); await almacen.latido(VERSION); }   // la página muestra si está en línea
      if (Date.now() - ultimaLimpieza > 36e5) { ultimaLimpieza = Date.now(); await almacen.limpiar(); }
      if (!n) await new Promise((r) => setTimeout(r, 2000));
    } catch (e) { console.error('cola:', e.message); await new Promise((r) => setTimeout(r, 5000)); }
  }
  process.exit(0);
}
