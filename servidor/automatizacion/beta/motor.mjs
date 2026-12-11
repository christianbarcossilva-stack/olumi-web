// Girvo BETA 0.4 · el motor de ../motor.mjs (0.3, el publicado) con lo que faltaba para apagar n8n. NO está en producción.
// Lo nuevo frente a 0.3:
//   · Bloques beta (./bloques.mjs) y su catálogo (./catalogo-extra.json sumado a girvo/catalogo.json).
//   · «Para cada uno»: un paso puede seguir en varias corridas (una por elemento de una lista).
//   · Qué hacer si un paso falla, paso por paso (n.ajustes.si_falla): reintentar (como antes), seguir igual con {{error}},
//     o ir por la salida «Si falla». Y cuántos reintentos (n.ajustes.reintentos, 0 a 3).
//   · Flujo de errores: si un flujo termina en error, arranca el flujo elegido en flujo.ajustes.si_falla_flujo
//     (de la misma empresa, que empiece con «Cuando un flujo falla»).
//   · Webhook que espera respuesta: un flujo que empieza con «Llega un pedido y espera respuesta» corre enseguida, en línea
//     (sin cola, hasta 25 s), y la app recibe lo que diga «Responder al pedido». Es lo que usan los agentes de las apps.
//   · Probar desde un paso: el trabajo «__desde» corre el dibujo desde un paso con los datos que se le den, en modo prueba
//     (como «pin data» de n8n). Necesita la función auto_probar_desde de beta/propuesta.sql (sin aplicar).
//   · Los contactos protegidos (familia) se filtran por número y por nombre antes de anotar nada.
import { createServer } from 'node:http';
import { readFileSync, readdirSync } from 'node:fs';
import { randomUUID } from 'node:crypto';
import { piezas } from '../piezas.mjs';
import { moduloImpl } from '../bloques.mjs';
import { BLOQUES_BETA, norm, protegido } from './bloques.mjs';
import { correrAgente } from '../agente.mjs';

export const VERSION = '0.4.0-beta';
const REINTENTOS = [30e3, 120e3, 600e3];   // 30 s, 2 min, 10 min; después queda en error y se puede reintentar desde la página
const EN_LINEA = { pasos: 60, ms: 25e3 };   // tope de un pedido que espera respuesta
const leerJSON = (u) => JSON.parse(readFileSync(u, 'utf8'));

// El catálogo publicado más los bloques beta (los beta reemplazan a los de igual nombre: son compatibles con los viejos).
export function cargarDefiniciones() {
  const dir = new URL('../../../girvo/plantillas/', import.meta.url), plantillas = {};
  for (const f of readdirSync(dir).filter((f) => f.endsWith('.json'))) plantillas[f.slice(0, -5)] = leerJSON(new URL(f, dir));
  const base = leerJSON(new URL('../../../girvo/catalogo.json', import.meta.url)), extra = leerJSON(new URL('./catalogo-extra.json', import.meta.url));
  return { catalogo: { ...base, comunes: extra.comunes, salidas_nombres: extra.salidas_nombres, iconos: { ...base.iconos, ...extra.iconos }, bloques: { ...base.bloques, ...extra.bloques } }, plantillas };
}

const foto = (d) => Object.fromEntries(Object.entries(d).filter(([k]) => k !== 'audio').map(([k, v]) => {
  const s = typeof v === 'string' ? v : JSON.stringify(v);
  return [k, typeof v === 'string' || s?.length > 400 ? (s?.length > 400 ? s.slice(0, 399) + '…' : s) : v];
}));
const falla = (m) => Object.assign(new Error(m), { sinReintento: true });

export function crearMotor({ resolver, almacen, catalogo, plantillas = {}, bloques = BLOQUES_BETA, porEmpresa = 3, ahora = Date.now, red = fetch, log = console.log, aviso = { instancia: 'christian' } }) {
  const defDe = (f) => (f.definicion?.nodos ? f.definicion : plantillas[f.receta]) || { nodos: [], enlaces: [] };
  const ajustes = (n, campos = catalogo.bloques[n.bloque]?.campos || []) => Object.assign(Object.fromEntries(campos.map((c) => [c.k, structuredClone(c.d)])), n.ajustes);
  const siguientes = (def, id, salida) => def.enlaces.filter((e) => e.de === id && (e.salida || 'sigue') === salida && def.nodos.some((n) => n.id === e.a)).map((e) => e.a);
  // Política de fallas de un paso: «reintentar» (la de siempre), «seguir» o «error». Y cuántos reintentos.
  const politica = (nodo) => { const a = nodo?.ajustes || {}, r = a.reintentos; return { si: ['seguir', 'error'].includes(a.si_falla) ? a.si_falla : 'reintentar', esperas: r == null || r === '' ? REINTENTOS : REINTENTOS.slice(0, Math.max(0, Math.min(3, Math.round(Number(r)) || 0))) }; };

  async function contexto(flujo, prueba) {
    const claves = await almacen.claves(flujo.org_id), sombra = flujo.modo !== 'real' || !!prueba, pre = prueba ? 'prueba:' : '';
    const ctx = {
      org: flujo.org_id, flujo: flujo.id, ajustes: flujo.ajustes || {}, sombra, prueba: !!prueba, ahora, gasto: 0, efectos: [],
      clave: (n) => { if (!claves[n]) throw falla(`falta la clave «${n}» de esta empresa`); return claves[n]; },
      leer: async (k, def) => (await almacen.leer(flujo.id, pre + k)) ?? def,
      guardar: (k, v) => almacen.guardar(flujo.id, pre + k, v),
      efecto: async (nombre, hacer, simulado = {}, detalle) => { ctx.efectos.push(detalle ? { nombre, ...detalle } : nombre); return sombra ? { ...simulado, _sombra: true } : hacer(); },
      sumarGasto: async (usd) => { ctx.gasto += usd; return almacen.sumarGasto(flujo.org_id, usd); },
      correrAgente: async (id, entrada, estado) => {
        const ag = id && (await almacen.agente(id));
        if (!ag || ag.org_id !== flujo.org_id) throw falla('el agente elegido no existe o es de otra empresa');
        if (!ag.prendido) return { respuesta: '', usadas: [], resumen: `«${ag.nombre}» está apagado: no contestó` };
        return correrAgente({ ctx, almacen, catalogo, agente: ag, entrada: { origen: flujo.nombre, ...entrada }, estado, aviso: aviso?.instancia });
      },
    };
    ctx.p = piezas(ctx, red, resolver);
    return ctx;
  }

  const fila = (flujo, t, nodo, extra) => ({ flujo_id: flujo.id, org_id: flujo.org_id, trabajo_id: t?.id ?? null, corrida: t?.datos?.corrida ?? extra.corrida ?? null, nodo: nodo?.id ?? null, paso: nodo?.bloque ?? '', ms: 0, gasto_usd: 0, ...extra });
  // Qué datos siguen: uno solo, o uno por elemento si el paso devolvió «varios».
  const lotes = (datos, d, r) => (Array.isArray(r.varios) && r.varios.length ? r.varios.map((x) => ({ ...datos, d: { ...d, ...x } })) : [{ ...datos, d }]);
  async function seguir(flujo, def, desde, salida, lista, esperar = 0) {
    const sig = siguientes(def, desde, salida);
    for (const datos of Array.isArray(lista) ? lista : [lista]) for (const a of sig) await almacen.encolar({ flujo: flujo.id, org: flujo.org_id, paso: a, datos, en: ahora() + (datos.prueba ? 0 : esperar) * 1000 });
    return sig.length;
  }
  async function implDe(nodo) {
    let impl = nodo && bloques[nodo.bloque], campos;
    if (!impl && nodo?.bloque.startsWith('mod.')) { const m = await almacen.modulo(nodo.bloque.slice(4)); if (m) { impl = moduloImpl(m); campos = m.campos || []; } }
    return { impl, campos };
  }

  async function correr(t) {
    if (t.paso === '__agente') return charla(t);
    const t0 = ahora(), flujo = await almacen.flujo(t.flujo_id);
    if (!flujo) return almacen.cerrar(t.id, 'listo', 'el flujo ya no existe');
    if (!flujo.prendido && !t.datos?.prueba && t.paso !== '__probar' && t.paso !== '__desde') return almacen.cerrar(t.id, 'listo', 'flujo apagado');
    const def = defDe(flujo), datos = t.datos || {}, d = datos.d || {};
    let ctx, nodo;
    try {
      if (t.paso === '__probar') return await probar(flujo, def, t);
      if (t.paso === '__desde') return await probarDesde(flujo, def, t);
      nodo = def.nodos.find((n) => n.id === t.paso);
      const { impl, campos } = await implDe(nodo);
      if (!impl?.correr) throw falla(nodo ? `bloque desconocido: ${nodo.bloque}` : `el paso «${t.paso}» ya no está en el dibujo`);
      ctx = await contexto(flujo, datos.prueba);
      ctx.aprobado = datos.aprobado || null;
      const r = (await impl.correr(ctx, d, ajustes(nodo, campos))) || {}, salida = r.salida || 'sigue';
      if (r.espera) {
        const { aprobado, ...resto } = datos;
        await almacen.pedirAprobacion({ org_id: flujo.org_id, flujo_id: flujo.id, nodo: nodo.id, corrida: datos.corrida || null, resumen: String(r.espera.resumen).slice(0, 300),
          detalle: { bloque: nodo.bloque, ...r.espera.detalle }, datos: { ...resto, d } });
        await almacen.cerrar(t.id, 'listo');
        return almacen.registrar(fila(flujo, t, nodo, { estado: 'espera', ms: ahora() - t0, gasto_usd: ctx.gasto,
          detalle: { resumen: 'Espera aprobación: ' + r.espera.resumen, salida: 'espera', efectos: ctx.efectos, sombra: ctx.sombra, datos: foto(d) } }));
      }
      if (datos.prueba && r.esperar) r.resumen += ' · en la prueba no espera';
      const { aprobado, ...resto } = datos;
      const n = salida === 'fin' ? 0 : await seguir(flujo, def, nodo.id, salida, lotes(resto, d, r), r.esperar);
      await almacen.cerrar(t.id, 'listo');
      if (r.privado) return;
      await almacen.registrar(fila(flujo, t, nodo, { estado: n ? 'ok' : 'fin', ms: ahora() - t0, gasto_usd: ctx.gasto,
        detalle: { resumen: r.resumen || '', salida, efectos: ctx.efectos, sombra: ctx.sombra, prueba: ctx.prueba, ...(r.usadas ? { usadas: r.usadas } : {}), ...(aprobado ? { aprobado: true } : {}), datos: foto(d) } }));
      if (!n && !datos.prueba) await almacen.guardar(flujo.id, 'fallas', 0);
    } catch (e) {
      const pol = politica(nodo), espera = pol.esperas[t.intentos - 1], msg = String(e?.message || e).slice(0, 500), final = espera === undefined || !!e?.sinReintento;
      // Falló del todo, pero el paso dice que siga: se anota la falla y el flujo continúa (por el camino normal o por «Si falla»).
      if (final && nodo && pol.si !== 'reintentar') {
        const err = { paso: nodo.nombre || nodo.id, mensaje: msg }, { aprobado, ...resto } = datos;
        const n = await seguir(flujo, def, nodo.id, pol.si === 'error' ? 'error' : 'sigue', { ...resto, d: { ...d, error: err } });
        await almacen.cerrar(t.id, 'listo', msg);
        return almacen.registrar(fila(flujo, t, nodo, { estado: n ? 'ok' : 'fin', ms: ahora() - t0, gasto_usd: ctx?.gasto || 0,
          detalle: { resumen: `Falló («${msg.slice(0, 120)}») y sigue ${pol.si === 'error' ? 'por «Si falla»' : 'igual'}`, salida: pol.si === 'error' ? 'error' : 'sigue', fallo: true, intento: t.intentos, sombra: ctx?.sombra, prueba: !!datos.prueba, efectos: ctx?.efectos, datos: foto(d) } }));
      }
      if (final) await almacen.cerrar(t.id, 'error', msg); else await almacen.reintentar(t.id, ahora() + espera, msg);
      await almacen.registrar(fila(flujo, t, nodo, { estado: 'error', ms: ahora() - t0, gasto_usd: ctx?.gasto || 0,
        detalle: { error: msg, intento: t.intentos, final, sombra: ctx?.sombra, prueba: !!datos.prueba, datos: foto(d) } }));
      log(`[${flujo.nombre || flujo.id}/${t.paso}] error (intento ${t.intentos}): ${msg}`);
      if (final && !datos.prueba) await fallo(flujo, def, nodo, msg, datos.corrida);
    }
  }

  // Al fallar del todo: arranca el flujo de errores (si hay uno elegido) y, cada tres fallas seguidas, avisa por WhatsApp.
  async function fallo(flujo, def, nodo, msg, corrida) {
    const destino = flujo.ajustes?.si_falla_flujo, esDeErrores = def.nodos.some((n) => bloques[n.bloque]?.falla);
    if (destino && destino !== flujo.id && !esDeErrores) {
      try {
        const f2 = await almacen.flujo(destino), def2 = f2 && defDe(f2), trig = def2?.nodos.find((n) => bloques[n.bloque]?.falla);
        if (f2 && f2.org_id === flujo.org_id && f2.prendido && trig) {               // nunca un flujo de otra empresa
          const c2 = randomUUID(), d = { error: { flujo: flujo.nombre || '', flujo_id: flujo.id, paso: nodo?.nombre || nodo?.id || '', mensaje: msg, corrida: corrida || null } };
          await almacen.registrar(fila(f2, null, trig, { corrida: c2, estado: 'ok', detalle: { resumen: `Falló «${flujo.nombre || 'un flujo'}»`, sombra: f2.modo !== 'real' } }));
          await seguir(f2, def2, trig.id, 'sigue', { corrida: c2, d });
        }
      } catch (e) { log('flujo de errores: ' + e.message); }
    }
    const n = ((await almacen.leer(flujo.id, 'fallas')) || 0) + 1;
    await almacen.guardar(flujo.id, 'fallas', n);
    if (n % 3 || !aviso?.instancia) return;
    try {
      const ctx = await contexto({ ...flujo, modo: 'real' });
      await ctx.p.wa.avisarDueno(aviso.instancia, `⚠️ Girvo: «${flujo.nombre || 'un flujo'}» falló ${n} veces seguidas${nodo ? ` en «${nodo.nombre}»` : ''}.\n${msg.slice(0, 200)}\nhttps://unitytech.uy/girvo/`);
    } catch (e) { log('aviso de falla: ' + e.message); }
  }

  async function probar(flujo, def, t) {
    const trig = def.nodos.find((n) => bloques[n.bloque]?.disparo), aj = trig ? ajustes(trig) : {}, texto = String(t.datos?.texto || 'Hola').slice(0, 2000);
    const de = String(t.datos?.de || '').replace(/\D/g, '').slice(0, 15) || '59800000000';
    const d = { instancia: aj.instancia || 'tickets', jid: de + '@s.whatsapp.net', de, nombre: 'Prueba', tipo: 'cliente', texto, msgId: 'prueba-' + t.id, llego: ahora(), esAudio: false };
    const datos = { corrida: t.datos?.corrida || randomUUID(), d, prueba: true };
    if (trig) await seguir(flujo, def, trig.id, 'sigue', datos);
    await almacen.cerrar(t.id, 'listo');
    await almacen.registrar(fila(flujo, { ...t, datos }, trig, { estado: 'ok', detalle: { resumen: `Mensaje de prueba: «${texto.slice(0, 80)}»`, sombra: true, prueba: true } }));
  }

  // Probar desde un paso con datos fijados: corre en línea y en modo prueba (nada sale afuera), sin tocar la cola.
  async function probarDesde(flujo, def, t) {
    const nodo = def.nodos.find((n) => n.id === t.datos?.nodo);
    if (!nodo) throw falla('ese paso ya no está en el dibujo');
    const d = t.datos?.d && typeof t.datos.d === 'object' && !Array.isArray(t.datos.d) ? structuredClone(t.datos.d) : {};
    const r = await enLinea(flujo, def, [{ paso: nodo.id, d }], { prueba: true, corrida: t.datos?.corrida || randomUUID(), trabajo: t });
    await almacen.cerrar(t.id, 'listo');
    return r;
  }

  // Corre el dibujo en línea, sin cola: para los pedidos que esperan respuesta y para probar desde un paso.
  // No espera (las esperas se saltean) ni pide aprobaciones (eso es un error acá). Las fallas siguen la política de cada paso.
  async function enLinea(flujo, def, inicio, { prueba = false, corrida = randomUUID(), trabajo = null } = {}) {
    const t0 = ahora(), cola = [...inicio], hechos = [];
    let respuesta = null, ctx = null, pasos = 0;
    while (cola.length) {
      const { paso, d } = cola.shift(), nodo = def.nodos.find((n) => n.id === paso), t1 = ahora();
      if (++pasos > EN_LINEA.pasos || ahora() - t0 > EN_LINEA.ms) { hechos.push({ nodo: paso, error: 'se pasó del tope de pasos o de tiempo' }); break; }
      ctx = await contexto(flujo, prueba);
      if (!respuesta) ctx.responder = (x) => { respuesta ??= x; };
      try {
        const { impl, campos } = await implDe(nodo);
        if (!impl?.correr) throw falla(nodo ? `bloque desconocido: ${nodo.bloque}` : `el paso «${paso}» ya no está en el dibujo`);
        const r = (await impl.correr(ctx, d, ajustes(nodo, campos))) || {}, salida = r.salida || 'sigue';
        if (r.espera) throw falla('acá no se puede esperar una aprobación: la app está esperando la respuesta');
        const sig = salida === 'fin' ? [] : siguientes(def, nodo.id, salida);
        for (const lote of lotes({}, d, r)) for (const a of sig) cola.push({ paso: a, d: structuredClone(lote.d) });
        hechos.push({ nodo: nodo.id, salida });
        if (!r.privado) await almacen.registrar(fila(flujo, trabajo, nodo, { corrida, estado: sig.length ? 'ok' : 'fin', ms: ahora() - t1, gasto_usd: ctx.gasto,
          detalle: { resumen: (r.resumen || '') + (r.esperar ? ' · en línea no espera' : ''), salida, efectos: ctx.efectos, sombra: ctx.sombra, prueba, enLinea: true, datos: foto(d) } }));
      } catch (e) {
        const pol = politica(nodo), msg = String(e?.message || e).slice(0, 500);
        hechos.push({ nodo: paso, error: msg });
        await almacen.registrar(fila(flujo, trabajo, nodo, { corrida, estado: pol.si === 'reintentar' ? 'error' : 'ok', ms: ahora() - t1, gasto_usd: ctx?.gasto || 0,
          detalle: { ...(pol.si === 'reintentar' ? { error: msg, final: true } : { resumen: `Falló («${msg.slice(0, 120)}») y sigue`, fallo: true }), sombra: ctx?.sombra, prueba, enLinea: true, datos: foto(d) } }));
        if (pol.si === 'reintentar' || !nodo) { if (!prueba) await fallo(flujo, def, nodo, msg, corrida); break; }
        for (const a of siguientes(def, nodo.id, pol.si === 'error' ? 'error' : 'sigue')) cola.push({ paso: a, d: { ...d, error: { paso: nodo.nombre || nodo.id, mensaje: msg } } });
      }
    }
    return { respuesta, hechos, corrida };
  }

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
      await almacen.cerrar(t.id, 'error', msg);
      await almacen.registrar({ ...base, estado: 'error', ms: ahora() - t0, gasto_usd: ctx?.gasto || 0, detalle: { prueba: true, mensaje: String(datos.mensaje || '').slice(0, 1000), error: msg } });
    }
  }

  const vuelta = async (n = 10) => { const ts = await almacen.tomar(n, porEmpresa); await Promise.all(ts.map(correr)); return ts.length; };

  // Entrada de un webhook. Si el disparador espera respuesta, el flujo corre en línea y se devuelve lo que diga «Responder al pedido».
  async function webhook(token, cuerpo, cabeceras = {}) {
    const flujo = await almacen.flujoPorToken(token);
    if (!flujo) return { status: 404 };
    const def = defDe(flujo), trig = def.nodos.find((n) => bloques[n.bloque]?.disparo);
    if (!trig) return { status: 404 };
    const impl = bloques[trig.bloque], d = impl.disparo(cuerpo, ajustes(trig), ahora(), cabeceras);
    if (!d) return { status: 200, tomado: false };
    for (const n of def.nodos.filter((n) => n.bloque === 'contactos.filtrar'))   // de un contacto protegido no se anota nada
      if (await protegido(d, ajustes(n), (k) => almacen.leer(flujo.id, k))) return { status: 200, tomado: false };
    const corrida = randomUUID();
    await almacen.registrar(fila(flujo, null, trig, { corrida, estado: 'ok', detalle: { resumen: impl.resumen?.(d) || 'Arrancó', sombra: flujo.modo !== 'real' } }));
    if (impl.responde) {
      const r = await enLinea(flujo, def, siguientes(def, trig.id, 'sigue').map((paso) => ({ paso, d: structuredClone(d) })), { corrida });
      return { status: r.respuesta?.estado || (r.hechos.some((h) => h.error) ? 500 : 200), cuerpo: r.respuesta ? r.respuesta.cuerpo : { ok: !r.hechos.some((h) => h.error) }, tomado: true };
    }
    await seguir(flujo, def, trig.id, 'sigue', { corrida, d });
    return { status: 200, tomado: true };
  }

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

  return { vuelta, webhook, correr, reloj, enLinea };
}

// Arranque (solo para probar la beta en un servidor de pruebas, nunca en lugar del publicado): node beta/motor.mjs
if (import.meta.url === `file://${process.argv[1]}`) {
  const { supabase } = await import('../almacen.mjs');
  const { SUPABASE_URL, SUPABASE_SERVICE_KEY, MOTOR_LLAVE, PUERTO = 8080, ESCUCHA = '0.0.0.0', AVISO_INSTANCIA = 'christian' } = process.env;
  const llave = Buffer.from(MOTOR_LLAVE || '', 'hex');
  if (!SUPABASE_URL || !SUPABASE_SERVICE_KEY || llave.length !== 32) { console.error('Faltan SUPABASE_URL, SUPABASE_SERVICE_KEY o MOTOR_LLAVE (64 letras hex).'); process.exit(1); }
  const almacen = supabase(SUPABASE_URL, SUPABASE_SERVICE_KEY, llave);
  const motor = crearMotor({ almacen, ...cargarDefiniciones(), aviso: { instancia: AVISO_INSTANCIA } });
  let corriendo = true, ultimaLimpieza = 0, ultimoLatido = 0;
  createServer(async (req, res) => {
    const m = req.url.match(/^\/h\/([a-f0-9]{32})$/);
    if (req.method === 'GET' && req.url === '/salud') return res.end('ok');
    if (req.method !== 'POST' || !m) { res.statusCode = 404; return res.end(); }
    const partes = []; let tam = 0;
    for await (const c of req) { if ((tam += c.length) > 25e6) { res.statusCode = 413; return res.end(); } partes.push(c); }
    try {
      const r = await motor.webhook(m[1], JSON.parse(Buffer.concat(partes).toString('utf8') || '{}'), { authorization: req.headers.authorization || '' });
      res.statusCode = r.status;
      if (r.cuerpo !== undefined) { res.setHeader('content-type', 'application/json; charset=utf-8'); return res.end(JSON.stringify(r.cuerpo)); }
      res.end(r.status === 200 ? 'ok' : '');
    } catch (e) { console.error('webhook:', e.message); res.statusCode = 500; res.end(); }
  }).listen(PUERTO, ESCUCHA, () => console.log(`Girvo ${VERSION} escuchando en ${ESCUCHA}:${PUERTO}`));
  process.on('SIGTERM', () => (corriendo = false));
  while (corriendo) {
    try {
      const n = (await motor.vuelta()) + (await motor.reloj());
      if (Date.now() - ultimoLatido > 30e3) { ultimoLatido = Date.now(); await almacen.latido(VERSION); }
      if (Date.now() - ultimaLimpieza > 36e5) { ultimaLimpieza = Date.now(); await almacen.limpiar(); }
      if (!n) await new Promise((r) => setTimeout(r, 2000));
    } catch (e) { console.error('cola:', e.message); await new Promise((r) => setTimeout(r, 5000)); }
  }
  process.exit(0);
}
