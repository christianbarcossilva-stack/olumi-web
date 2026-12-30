// Girvo · motor de automatización de Unity Tech (reemplazo de n8n). Sin dependencias: Node 22.
// Cada flujo es un dibujo de bloques guardado en la base (auto_flujos.definicion: nodos + enlaces). El motor lo recorre paso a paso:
// cada paso es un trabajo de una cola durable, así que un reinicio en medio de una espera no pierde nada.
// Multiempresa: cada flujo es de una org, con sus claves y su tope de gasto; una empresa no frena a las otras.
// Qué hace cada bloque: bloques.mjs. Cómo se ve y qué ajustes tiene: girvo/catalogo.json (lo lee también la página).
//   · Un paso puede seguir en varias corridas («Para cada uno»), fallar con política propia (reintentar, seguir igual o salir por «Si falla»)
//     y llamar a otro flujo de la misma empresa. Si un flujo termina en error arranca su flujo de errores.
//   · Un flujo que empieza con «Llega un pedido y espera respuesta» corre en línea (sin cola, hasta 25 s) y contesta lo que diga «Responder al pedido».
//   · El reloj arranca los flujos «A una hora», «Cada tanto» y «Llega un correo», y una vez por día prueba las conexiones.
//   · Borrador y publicado: los mensajes de verdad usan siempre lo publicado; una prueba puede correr el borrador sin publicarlo.
import { createServer } from 'node:http';
import { readFileSync, readdirSync } from 'node:fs';
import { randomUUID } from 'node:crypto';
import { piezas } from './piezas.mjs';
import { servidorPublico, resolverDNS } from './afuera.mjs';
import { BLOQUES, norm, protegido, moduloImpl, dato } from './bloques.mjs';
import { correrAgente } from './agente.mjs';
import { leerCorreo, mandarCorreo } from './correo.mjs';
import { leerFormulario, paginaFormulario, paginaGracias, cabecerasPagina, camposDe } from './armar.mjs';
import { probarConexion, pista } from './conexiones.mjs';
import { firmaValida } from './instagram.mjs';
import { atenderMCP } from './mcp.mjs';
import { copiloto } from './copiloto.mjs';
import { leerCuenta, entrar, renovar, PROVEEDORES } from './cuentas.mjs';

export const VERSION = '0.9.0';
const REINTENTOS = [30e3, 120e3, 600e3];   // 30 s, 2 min, 10 min; después queda en error y se puede reintentar desde la página
const EN_LINEA = { pasos: 60, ms: 25e3, porEmpresa: 6 };   // tope de un pedido que espera respuesta, y cuántos a la vez por empresa
const RITMO = { porMinuto: 240, erradas: 60 };              // llamadas por minuto a la dirección de un flujo; y a direcciones que no existen, por visitante
const DE_GIRVO = ['entrada', 'evolution'];                  // claves de Unity Tech: las usan los pasos de Olumi y WhatsApp, nunca una dirección que escriba otro
const leerJSON = (u) => JSON.parse(readFileSync(u, 'utf8'));

// El catálogo y las plantillas viven con la página (la web los sirve y la página arma flujos nuevos con ellas).
export function cargarDefiniciones() {
  const dir = new URL('../../girvo/plantillas/', import.meta.url), plantillas = {};
  for (const f of readdirSync(dir).filter((f) => f.endsWith('.json'))) plantillas[f.slice(0, -5)] = leerJSON(new URL(f, dir));
  return { catalogo: sumarCatalogo(leerJSON(new URL('../../girvo/catalogo.json', import.meta.url)), (() => { try { return leerJSON(new URL('../../girvo/catalogo-nuevo.json', import.meta.url)); } catch { return {}; } })()), plantillas };
}
// Lo nuevo (girvo/catalogo-nuevo.json: bloques, herramientas y plantillas que la página muestra solo con «Probar lo nuevo» prendido).
// El motor los conoce siempre: no cambian nada de lo que ya funciona hasta que un flujo o un agente los usa.
export function sumarCatalogo(c, n = {}) {
  return { ...c, bloques: { ...c.bloques, ...n.bloques }, iconos: { ...c.iconos, ...n.iconos }, grupos: { ...c.grupos, ...n.grupos }, plantillas: [...(c.plantillas || []), ...(n.plantillas || [])],
    agentes: { ...c.agentes, herramientas: { ...c.agentes?.herramientas, ...n.agentes?.herramientas }, plantillas: [...(c.agentes?.plantillas || []), ...(n.agentes?.plantillas || [])] } };
}

// Lo que se guarda de los datos en cada paso, para verlo en la página: sin audios y con los textos largos recortados.
// Datos fijados desde el editor (tecla P): en una PRUEBA el paso no corre y devuelve lo que se fijó, así se prueba lo de abajo sin gastar
// IA ni mandar nada. En un mensaje de verdad se ignoran siempre. Lo fijado pisa los datos que trae el paso (como la salida que dio esa vez).
async function correrPaso(impl, ctx, d, nodo, aj, prueba) {
  const f = prueba && nodo?.fijado && typeof nodo.fijado === 'object' ? nodo.fijado : null;
  if (!f) return (await impl.correr(ctx, d, aj)) || {};
  Object.assign(d, structuredClone(f.d && typeof f.d === 'object' ? f.d : {}));
  return { salida: typeof f.salida === 'string' ? f.salida : 'sigue', resumen: 'Datos fijados' + (f.resumen ? ': ' + String(f.resumen).slice(0, 200) : '') };
}
const foto = (d) => Object.fromEntries(Object.entries(d).filter(([k]) => k !== 'audio').map(([k, v]) => {
  const s = typeof v === 'string' ? v : JSON.stringify(v);
  return [k, typeof v === 'string' || s?.length > 400 ? (s?.length > 400 ? s.slice(0, 399) + '…' : s) : v];
}));
const falla = (m) => Object.assign(new Error(m), { sinReintento: true });

export function crearMotor({ resolver = resolverDNS, almacen, catalogo, plantillas = {}, bloques = BLOQUES, porEmpresa = 3, ahora = Date.now, red = fetch, log = console.log, aviso = { instancia: 'christian' }, leerCorreoDe = leerCorreo, mandarCorreoDe = mandarCorreo }) {
  // El dibujo que corre: el publicado. Solo una prueba del borrador usa el borrador (si hay).
  const defDe = (f, borrador) => (borrador && f.borrador?.nodos ? f.borrador : f.definicion?.nodos ? f.definicion : plantillas[f.receta]) || { nodos: [], enlaces: [] };
  const ajustes = (n, campos = catalogo.bloques[n.bloque]?.campos || []) => Object.assign(Object.fromEntries(campos.map((c) => [c.k, structuredClone(c.d)])), n.ajustes);
  const siguientes = (def, id, salida) => def.enlaces.filter((e) => e.de === id && (e.salida || 'sigue') === salida && def.nodos.some((n) => n.id === e.a)).map((e) => e.a);
  // Política de fallas de un paso: «reintentar» (la de siempre), «seguir» o «error». Y cuántos reintentos.
  const politica = (nodo) => { const a = nodo?.ajustes || {}, r = a.reintentos; return { si: ['seguir', 'error'].includes(a.si_falla) ? a.si_falla : 'reintentar', esperas: r == null || r === '' ? REINTENTOS : REINTENTOS.slice(0, Math.max(0, Math.min(3, Math.round(Number(r)) || 0))) }; };

  // Cuentas de Google y Microsoft: el permiso dura una hora. Si está por vencer se renueva acá, una sola vez aunque lo pidan varios a la vez.
  // Si no se puede renovar, solo falla el paso que la usa (y dice qué hacer), no todo el flujo.
  const renovando = new Map();
  async function alDia(org, nombre, cuenta) {
    if (cuenta.vence - ahora() > 5 * 60e3) return cuenta;
    const k = org + '|' + nombre;
    if (!renovando.has(k)) renovando.set(k, (async () => {
      const c = await renovar({ red, cuenta, app: await almacen.app(cuenta.oauth), ahora });
      await almacen.ponerClave(org, nombre, JSON.stringify(c)); return c;
    })().finally(() => renovando.delete(k)));
    return renovando.get(k);
  }
  // Lo que ve un bloque: sus claves, la memoria del flujo y las piezas (IA, WhatsApp, Olumi). En prueba o en modo sombra no manda nada.
  async function contexto(flujo, prueba, forzarSombra) {
    const [guardadas, emp] = await Promise.all([almacen.claves(flujo.org_id), almacen.deEmpresa(flujo.org_id)]), claves = { ...guardadas }, cuentas = {}, rotas = {}, sombra = flujo.modo !== 'real' || !!prueba || !!forzarSombra, pre = prueba ? 'prueba:' : '';
    for (const [n, v] of Object.entries(claves)) { const c = leerCuenta(v); if (!c) continue;
      cuentas[n] = c.oauth; try { claves[n] = (await alDia(flujo.org_id, n, c)).acceso; } catch (e) { rotas[n] = e; } }
    const ctx = {
      version: VERSION, cuenta: (n) => cuentas[n] || '',
      org: flujo.org_id, flujo: flujo.id, ajustes: flujo.ajustes || {}, sombra, prueba: !!prueba, ahora, gasto: 0, efectos: [],
      clave: (n) => { if (rotas[n]) throw rotas[n]; if (!claves[n]) throw falla(`falta la clave «${n}» de esta empresa`); return claves[n]; },
      // Una clave que se manda a la dirección que eligió quien arma el flujo: nunca una de Girvo, y la de una cuenta solo al sitio de esa cuenta.
      claveElegida: (n, url) => {
        if (DE_GIRVO.includes(n)) throw falla(`la clave «${n}» solo la usan los pasos de ${n === 'entrada' ? 'Olumi' : 'WhatsApp'}`);
        if (cuentas[n] && !(url && PROVEEDORES[cuentas[n]].sitios.test(new URL(url).hostname))) throw falla(`la cuenta «${n}» solo se puede usar con ${PROVEEDORES[cuentas[n]].nombre}`);
        return ctx.clave(n);
      },
      numeros: emp?.activa ? emp.numeros || [] : null, variables: emp?.variables || {}, tablas: almacen.tablas?.(flujo.org_id), prospectos: almacen.prospectos?.(flujo.org_id),
      leer: async (k, def) => (await almacen.leer(flujo.id, pre + k)) ?? def,
      guardar: (k, v) => almacen.guardar(flujo.id, pre + k, v),
      efecto: async (nombre, hacer, simulado = {}, detalle) => { ctx.efectos.push(detalle ? { nombre, ...detalle } : nombre); return sombra ? { ...simulado, _sombra: true } : hacer(); },
      sumarGasto: async (usd) => { ctx.gasto += usd; return almacen.sumarGasto(flujo.org_id, usd); },
      correrAgente: async (id, entrada, estado) => {
        const ag = id && (await almacen.agente(id));
        if (!ag || ag.org_id !== flujo.org_id) throw falla('el agente elegido no existe o es de otra empresa');
        if (!ag.prendido) return { respuesta: '', usadas: [], resumen: `«${ag.nombre}» está apagado: no contestó` };
        return correrAgente({ ctx, almacen, catalogo, agente: ag, entrada: { origen: flujo.nombre, ...entrada }, estado, aviso: numeroDe(emp) });
      },
    };
    ctx.red = red; ctx.p = piezas(ctx, red, resolver, mandarCorreoDe);
    return ctx;
  }

  // El número por donde avisa Girvo: el de Unity Tech o, en una empresa que entra con su cuenta, el primero de los suyos.
  const numeroDe = (emp) => (emp?.activa ? emp.numeros?.[0] : aviso?.instancia);
  // Las variables de la empresa ({{var.nombre}}) se ven desde cualquier paso, pero no viajan con los datos ni quedan en el registro.
  const conVariables = (d, v) => Object.defineProperty(d, 'var', { value: v, enumerable: false, configurable: true, writable: true });
  const fila = (flujo, t, nodo, extra) => ({ flujo_id: flujo.id, org_id: flujo.org_id, trabajo_id: t?.id ?? null, corrida: t?.datos?.corrida ?? extra.corrida ?? null, nodo: nodo?.id ?? null, paso: nodo?.bloque ?? '', ms: 0, gasto_usd: 0, ...extra });
  // Qué datos siguen: uno solo, o uno por elemento si el paso devolvió «varios».
  const lotes = (datos, d, r) => (Array.isArray(r.varios) && r.varios.length ? r.varios.map((x) => ({ ...datos, d: { ...d, ...x } })) : [{ ...datos, d }]);

  // ── Juntar los caminos después de «Para cada uno» (el «Merge» / «Aggregate» de n8n) ──
  // Si después de un paso que reparte en varios hay un «Juntar», cada elemento lleva una marca (datos.lotes: [{ id, n, i }], una por nivel)
  // y lo que hay que recordar va en auto_estado con claves «j:<lote>:…»: base (los datos de antes de repartir), e:<i> (lo que trajo cada uno),
  // x:<i> (un elemento que se cortó en el camino) y listo (quién lo juntó: lo reclama uno solo, aunque lleguen dos a la vez).
  // Cuando están todos (llegados + cortados) sigue UNA corrida con la lista. Si alguno tarda más de «Esperar como mucho», sigue con los que hay.
  // Un flujo sin «Juntar» no cambia en nada: no se marca ni se guarda nada de más.
  const JUNTAR = 'juntar';
  const nombreOk = (k, def) => (/^[a-zA-Z_]\w{0,40}$/.test(String(k || '')) && !['__proto__', 'constructor', 'prototype'].includes(k) ? k : def);
  // El «Juntar» que le toca a un reparto: el primero del camino que no sea de un «Para cada uno» de adentro.
  function juntaDe(def, desde) {
    const vistos = new Set(), cola = siguientesTodos(def, desde).map((a) => [a, 0]);
    while (cola.length) {
      const [id, prof] = cola.shift(), k = id + '|' + prof, n = def.nodos.find((x) => x.id === id);
      if (!n || vistos.has(k) || vistos.size > 500) continue;
      vistos.add(k);
      if (n.bloque === JUNTAR && prof === 0) return n;
      const p2 = n.bloque === JUNTAR ? prof - 1 : bloques[n.bloque]?.reparte ? prof + 1 : prof;
      for (const a of siguientesTodos(def, id)) cola.push([a, p2]);
    }
    return null;
  }
  const siguientesTodos = (def, id) => def.enlaces.filter((e) => e.de === id && (e.salida || 'sigue') !== 'vacio').map((e) => e.a);
  const esperaJunta = (n) => Math.max(1, Math.min(Number(ajustes(n).esperar_max) || 15, 1440)) * 60e3;
  // Lo que se guarda de cada elemento: el dato elegido, o lo que ese elemento sumó o cambió respecto de antes de repartir.
  function valorDe(base, d, aj) {
    if (String(aj.tomar || '').trim()) return dato(d, String(aj.tomar).trim()) ?? null;
    return Object.fromEntries(Object.entries(d).filter(([k, v]) => !['indice', 'total', '__agente'].includes(k) && JSON.stringify(v) !== JSON.stringify(base[k])));
  }
  function juntado(junta, base, llegadas, vencido) {
    const aj = ajustes(junta), g = nombreOk(aj.guardar_en, 'juntos'), lista = [...llegadas.entries()].sort((a, b) => a[0] - b[0]).map(([, v]) => v), faltan = base.n - lista.length;
    return { d: { ...base.d, [g]: lista, [g + '_cuantos']: lista.length, [g + '_faltaron']: faltan },
      resumen: `Juntó ${lista.length} de ${base.n}${faltan ? ` (${faltan === 1 ? (vencido ? '1 no llegó a tiempo' : '1 se cortó en el camino') : `${faltan} ${vencido ? 'no llegaron a tiempo' : 'se cortaron en el camino'}`})` : ''}` };
  }
  // Al repartir: si hay un «Juntar» más adelante, marca cada elemento y deja anotado lo de antes y el vencimiento.
  async function repartir(flujo, def, nodo, datos, d, r) {
    const L = lotes(datos, d, r), junta = Array.isArray(r.varios) && r.varios.length ? juntaDe(def, nodo.id) : null;
    if (!junta) return L;
    const id = randomUUID(), { d: _d, lotes: lt = [], ...marcas } = datos;
    await almacen.guardar(flujo.id, `j:${id}:base`, { d, n: L.length, junta: junta.id, lotes: lt, marcas });
    await almacen.encolar({ flujo: flujo.id, org: flujo.org_id, paso: '__juntar', datos: { lote: id, corrida: datos.corrida || null, ...(datos.prueba ? { prueba: true } : {}), ...(datos.borrador ? { borrador: true } : {}) }, en: ahora() + esperaJunta(junta) });
    return L.map((x, i) => ({ ...x, lotes: [...lt, { id, n: L.length, i }] }));
  }
  // ¿Están todos? Si sí (o si se venció la espera), lo reclama uno solo y sigue una corrida con la lista.
  async function intentarJuntar(flujo, def, id, base, vencido) {
    const pre = `j:${id}:`, llegadas = new Map(), cortados = new Set();
    for (const f of await almacen.leerPrefijo(flujo.id, pre)) {
      let m = f.clave.slice(pre.length).match(/^e:(\d+)$/);
      if (m) llegadas.set(Number(m[1]), f.valor); else if ((m = f.clave.slice(pre.length).match(/^x:(\d+)$/))) cortados.add(Number(m[1]));
    }
    if (!vencido && new Set([...llegadas.keys(), ...cortados]).size < base.n) return false;
    if (!(await almacen.reclamar(flujo.id, pre + 'listo', ahora()))) return 'otro';        // llegaron dos juntos: lo junta el otro
    const junta = def.nodos.find((n) => n.id === base.junta), t0 = ahora();
    if (!junta) { await almacen.borrarPrefijo(flujo.id, pre); return true; }
    const j = juntado(junta, base, llegadas, vencido), datos = { ...base.marcas, d: j.d, ...(base.lotes.length ? { lotes: base.lotes } : {}) };
    const L = sigue(def, junta.id, 'sigue', datos), n = L.length;
    await avanzar(flujo, null, { sigue: L, registro: fila(flujo, null, junta, { corrida: base.marcas.corrida || null, estado: n ? 'ok' : 'fin', ms: ahora() - t0,
      detalle: { resumen: j.resumen, salida: 'sigue', sombra: flujo.modo !== 'real' || !!base.marcas.prueba || !!base.marcas.sombra, prueba: !!base.marcas.prueba, datos: foto(j.d) } }) });
    await almacen.borrarPrefijo(flujo.id, pre);
    if (!n) await terminoRama(flujo, def, datos);
    return true;
  }
  // Un elemento que se cortó (filtro, «fin», falla que sigue sin camino): cuenta como hecho, para no esperarlo de balde.
  async function terminoRama(flujo, def, datos) {
    const top = datos?.lotes?.at(-1); if (!top) return;
    const base = await almacen.leer(flujo.id, `j:${top.id}:base`); if (!base) return;
    await almacen.guardar(flujo.id, `j:${top.id}:x:${top.i}`, 1);
    await intentarJuntar(flujo, def, top.id, base, false);
  }
  async function llegaAJuntar(flujo, def, t, nodo, datos, d, t0) {
    const top = datos.lotes.at(-1), base = await almacen.leer(flujo.id, `j:${top.id}:base`);
    const reg = (resumen) => avanzar(flujo, t, { registro: fila(flujo, t, nodo, { estado: 'ok', ms: ahora() - t0, detalle: { resumen, salida: 'espera', sombra: flujo.modo !== 'real' || !!datos.prueba || !!datos.sombra, prueba: !!datos.prueba, datos: foto(d) } }) });
    if (!base || base.junta !== nodo.id) return reg('Llegó tarde: ya se había juntado sin este');
    await almacen.guardar(flujo.id, `j:${top.id}:e:${top.i}`, valorDe(base.d, d, ajustes(nodo)));
    const r = await intentarJuntar(flujo, def, top.id, base, false);
    if (r === true) return almacen.cerrar(t.id, 'listo');
    await reg(`Llegó el ${top.i + 1} de ${top.n}${r ? '' : ': espera a los demás'}`);
  }
  // Lo que sigue después de un paso: un trabajo por cada flecha y por cada elemento.
  function sigue(def, desde, salida, lista, esperar = 0) {
    const sig = siguientes(def, desde, salida);
    return [].concat(lista).flatMap((datos) => sig.map((a) => ({ paso: a, datos, en: ahora() + (datos.prueba ? 0 : esperar) * 1000 })));
  }
  // El avance de un paso va en UN solo pedido a la base y es todo o nada: cierra el trabajo, lo anota y pone en la cola lo que sigue.
  // Un corte en el medio no puede mandar dos veces lo mismo, y si otro motor ya tomó ese trabajo, este no avanza.
  const avanzar = (flujo, t, { estado = 'listo', error = null, en, registro, sigue = [], bien = false }) =>
    almacen.avanzar({ org: flujo.org_id, flujo: flujo.id, trabajo: t?.id ?? null, intento: t?.intentos ?? null, estado, error, en, registro, sigue, bien });
  async function implDe(nodo, org) {
    let impl = nodo && bloques[nodo.bloque], campos;
    if (!impl && nodo?.bloque.startsWith('mod.')) { const m = await almacen.modulo(nodo.bloque.slice(4), org); if (m) { impl = moduloImpl(m); campos = m.campos || []; } }
    return { impl, campos };
  }

  async function correr(t) {
    if (t.paso === '__agente') return charla(t);
    if (t.paso === '__clave') return probarClave(t);
    if (t.paso === '__cuenta') return entrarCuenta(t);
    // Lo que puede tardar minutos corre de fondo: la cola de los mensajes no lo espera.
    if (t.paso === '__copiloto') return void alFondo('copiloto ' + t.id, () => largo(t, pedirCopiloto));
    if (t.paso === '__mcp') return void alFondo('mcp ' + t.id, () => largo(t, mirarMCP));
    const t0 = ahora(), flujo = await almacen.flujo(t.flujo_id, !!t.datos?.borrador);
    if (!flujo) return almacen.cerrar(t.id, 'listo', 'el flujo ya no existe');
    if (!flujo.prendido && !t.datos?.prueba && t.paso !== '__probar' && t.paso !== '__desde') return almacen.cerrar(t.id, 'listo', 'flujo apagado');
    const datos = t.datos || {}, def = defDe(flujo, datos.prueba && datos.borrador), d = datos.d || {};
    let ctx, nodo;
    try {
      if (t.paso === '__probar') return await probar(flujo, def, t);
      if (t.paso === '__desde') return await probarDesde(flujo, def, t);
      if (t.paso === '__juntar') {                                   // venció la espera de un «Juntar»: sigue con los que llegaron
        const base = await almacen.leer(flujo.id, `j:${datos.lote}:base`);
        if (base) await intentarJuntar(flujo, def, datos.lote, base, true);
        return almacen.cerrar(t.id, 'listo');
      }
      nodo = def.nodos.find((n) => n.id === t.paso);
      if (nodo?.bloque === JUNTAR && datos.lotes?.length) return await llegaAJuntar(flujo, def, t, nodo, datos, d, t0);
      const { impl, campos } = await implDe(nodo, flujo.org_id);
      if (!impl?.correr) throw falla(nodo ? `bloque desconocido: ${nodo.bloque}` : `el paso «${t.paso}» ya no está en el dibujo`);
      ctx = await contexto(flujo, datos.prueba, datos.sombra);
      ctx.aprobado = datos.aprobado || null; conVariables(d, ctx.variables);
      const r = await correrPaso(impl, ctx, d, nodo, ajustes(nodo, campos), !!datos.prueba), salida = r.salida || 'sigue';
      if (r.llamar) r.resumen = await llamar(flujo, ctx, r.llamar, datos);
      if (r.espera) {
        const { aprobado, ...resto } = datos;
        await almacen.pedirAprobacion({ org_id: flujo.org_id, flujo_id: flujo.id, nodo: nodo.id, corrida: datos.corrida || null, resumen: String(r.espera.resumen).slice(0, 300),
          detalle: { bloque: nodo.bloque, ...r.espera.detalle }, datos: { ...resto, d } });
        return avanzar(flujo, t, { registro: fila(flujo, t, nodo, { estado: 'espera', ms: ahora() - t0, gasto_usd: ctx.gasto,
          detalle: { resumen: 'Espera aprobación: ' + r.espera.resumen, salida: 'espera', efectos: ctx.efectos, sombra: ctx.sombra, datos: foto(d) } }) });
      }
      if (datos.prueba && r.esperar) r.resumen += ' · en la prueba no espera';
      const { aprobado, ...resto } = datos;
      const L = salida === 'fin' ? [] : sigue(def, nodo.id, salida, await repartir(flujo, def, nodo, resto, d, r), r.esperar), n = L.length;
      await avanzar(flujo, t, { sigue: L, bien: !n && !datos.prueba, registro: r.privado ? null : fila(flujo, t, nodo, { estado: n ? 'ok' : 'fin', ms: ahora() - t0, gasto_usd: ctx.gasto,
        detalle: { resumen: r.resumen || '', salida, efectos: ctx.efectos, sombra: ctx.sombra, prueba: ctx.prueba, ...(r.usadas ? { usadas: r.usadas } : {}), ...(r.ia ? { ia: r.ia } : {}), ...(aprobado ? { aprobado: true } : {}), datos: foto(d) } }) });
      if (!n && resto.lotes?.length) await terminoRama(flujo, def, resto);
    } catch (e) {
      const pol = politica(nodo), espera = pol.esperas[t.intentos - 1], msg = String(e?.message || e).slice(0, 500), final = espera === undefined || !!e?.sinReintento;
      // Falló del todo, pero el paso dice que siga: se anota la falla y el flujo continúa (por el camino normal o por «Si falla»).
      if (final && nodo && pol.si !== 'reintentar') {
        const err = { paso: nodo.nombre || nodo.id, mensaje: msg }, { aprobado, ...resto } = datos;
        const L = sigue(def, nodo.id, pol.si === 'error' ? 'error' : 'sigue', { ...resto, d: { ...d, error: err } }), n = L.length;
        await avanzar(flujo, t, { error: msg, sigue: L, registro: fila(flujo, t, nodo, { estado: n ? 'ok' : 'fin', ms: ahora() - t0, gasto_usd: ctx?.gasto || 0,
          detalle: { resumen: `Falló («${msg.slice(0, 120)}») y sigue ${pol.si === 'error' ? 'por «Si falla»' : 'igual'}`, salida: pol.si === 'error' ? 'error' : 'sigue', fallo: true, intento: t.intentos, sombra: ctx?.sombra, prueba: !!datos.prueba, efectos: ctx?.efectos, datos: foto(d) } }) });
        if (!n && resto.lotes?.length) await terminoRama(flujo, def, resto);
        return;
      }
      await avanzar(flujo, t, { ...(final ? { estado: 'error' } : { estado: 'pendiente', en: ahora() + espera }), error: msg, registro: fila(flujo, t, nodo, { estado: 'error', ms: ahora() - t0, gasto_usd: ctx?.gasto || 0,
        detalle: { error: msg, pista: pista(msg), intento: t.intentos, de: pol.esperas.length + 1, final, sombra: ctx?.sombra, prueba: !!datos.prueba, datos: foto(d) } }) });
      log(`[${flujo.nombre || flujo.id}/${t.paso}] error (intento ${t.intentos}): ${msg}`);
      if (final && !datos.prueba) await fallo(flujo, def, nodo, msg, datos.corrida);
      if (final && datos.lotes?.length) await terminoRama(flujo, def, datos).catch((e2) => log('juntar: ' + e2.message));
    }
  }

  // Arranca una corrida nueva de un flujo desde su disparador. Devuelve null si la empresa llegó a su tope de mensajes del mes (lo usan el reloj, el correo, los avisos, otro flujo y el flujo de errores).
  async function arrancar(flujo, def, trig, d, resumen, extra = {}) {
    const corrida = extra.corrida || randomUUID();
    return (await almacen.avanzar({ org: flujo.org_id, flujo: flujo.id, cuenta: !extra.prueba, sigue: sigue(def, trig.id, 'sigue', { corrida, d, ...extra }),
      registro: fila(flujo, null, trig, { corrida, estado: 'ok', detalle: { resumen, sombra: flujo.modo !== 'real' || !!extra.sombra, ...(extra.prueba ? { prueba: true } : {}) } }) })) ? corrida : null;
  }

  // «Correr otro flujo»: arranca otro flujo de la misma empresa con los datos que se le pasen. Si el que llama está en prueba o en sombra,
  // el llamado tampoco manda nada. Hasta 5 en cadena, para que dos flujos no se llamen para siempre.
  async function llamar(flujo, ctx, { flujo: destino, d }, datos) {
    const nivel = (datos.nivel || 0) + 1;
    if (nivel > 5) throw falla('demasiados flujos llamándose entre sí (más de 5 en cadena)');
    const f2 = destino && destino !== flujo.id ? await almacen.flujo(destino) : null, def2 = f2 && defDe(f2), trig = def2?.nodos.find((n) => bloques[n.bloque]?.flujo);
    if (!f2 || f2.org_id !== flujo.org_id) throw falla('el flujo elegido no existe o es de otra empresa');
    if (!trig) throw falla(`«${f2.nombre}» no empieza con «Cuando lo llama otro flujo»`);
    if (!f2.prendido) return `«${f2.nombre}» está apagado: no arrancó`;
    ctx.efectos.push({ nombre: 'flujo', a: f2.nombre });
    await arrancar(f2, def2, trig, d, `Lo llamó «${flujo.nombre || 'otro flujo'}»`, { ...(datos.prueba ? { prueba: true } : {}), ...(ctx.sombra ? { sombra: true } : {}), nivel });
    return `Arrancó «${f2.nombre}»`;
  }

  // Al fallar del todo: arranca el flujo de errores (si hay uno elegido) y, cada tres fallas seguidas, avisa por WhatsApp.
  async function fallo(flujo, def, nodo, msg, corrida) {
    const destino = flujo.ajustes?.si_falla_flujo, esDeErrores = def.nodos.some((n) => bloques[n.bloque]?.falla);
    if (destino && destino !== flujo.id && !esDeErrores) {
      try {
        const f2 = await almacen.flujo(destino), def2 = f2 && defDe(f2), trig = def2?.nodos.find((n) => bloques[n.bloque]?.falla);
        if (f2 && f2.org_id === flujo.org_id && f2.prendido && trig)                 // nunca un flujo de otra empresa
          await arrancar(f2, def2, trig, { error: { flujo: flujo.nombre || '', flujo_id: flujo.id, paso: nodo?.nombre || nodo?.id || '', mensaje: msg, pista: pista(msg), corrida: corrida || null } }, `Falló «${flujo.nombre || 'un flujo'}»`);
      } catch (e) { log('flujo de errores: ' + e.message); }
    }
    const n = ((await almacen.leer(flujo.id, 'fallas')) || 0) + 1;
    await almacen.guardar(flujo.id, 'fallas', n);
    if (n % 3 || def.nodos.some((x) => bloques[x.bloque]?.disparo && x.ajustes?.avisar === false)) return;   // el disparador dice «sin WhatsApp»
    await avisar(flujo.org_id, `⚠️ Girvo: «${flujo.nombre || 'un flujo'}» falló ${n} veces seguidas${nodo ? ` en «${nodo.nombre}»` : ''}.\n${msg.slice(0, 200)}${pista(msg) ? '\n👉 ' + pista(msg) : ''}\nhttps://unitytech.uy/girvo/app/#flujo=${flujo.id}`);
  }
  // Aviso por WhatsApp al número que corresponde (a su chat propio). Si no se puede, queda en el registro del servidor.
  async function avisar(org, texto) {
    try {
      const inst = numeroDe(await almacen.deEmpresa(org)); if (!inst) return;
      const ctx = await contexto({ id: null, org_id: org, modo: 'real', ajustes: {} }); await ctx.p.wa.avisarDueno(inst, texto);
    }
    catch (e) { log('aviso por WhatsApp: ' + e.message); }
  }

  // «Probar» desde la página: arranca después del disparador con datos inventados que se parecen a lo que ese disparador entrega,
  // sin esperas y sin mandar nada. Si el texto es un JSON, se usa como el aviso o los datos que llegan.
  async function probar(flujo, def, t) {
    const trig = def.nodos.find((n) => bloques[n.bloque]?.disparo), aj = trig ? ajustes(trig) : {}, impl = trig && bloques[trig.bloque], texto = String(t.datos?.texto || 'Hola').slice(0, 4000);
    const de = String(t.datos?.de || '').replace(/\D/g, '').slice(0, 15) || '59800000000', f = fechaUY();
    let json = null; try { const j = JSON.parse(texto); if (j && typeof j === 'object' && !Array.isArray(j)) json = j; } catch { /* es texto */ }
    const d = impl?.correo ? { canal: 'correo', de: 'prueba@ejemplo.com', nombre: 'Prueba', asunto: 'Mensaje de prueba', texto, llego: ahora(), correo: { de: 'prueba@ejemplo.com', nombre: 'Prueba', asunto: 'Mensaje de prueba', texto, completo: texto, adjuntos: [], automatico: false } }
      : impl?.hora || impl?.cada ? { hora: f.hhmm, dia: f.dia, fecha: f.fecha }
      : impl?.falla ? { error: { flujo: 'Flujo de prueba', paso: 'Un paso', mensaje: texto, pista: pista(texto) } }
      : impl?.evento ? impl.disparo(json || { id: 0, tipo: 'ondi.equipo.caido', app: 'ondi', lugar: 'prueba', creado: new Date(ahora()).toISOString(), datos: { equipo: 'Cámara de prueba', ip: '192.168.1.20' }, resultado: { accion: 'ticket', numero: 'T-0001' } }, {}) || { texto }
      : impl?.flujo ? json || { texto }
      : impl?.meta && !json ? { canal: 'instagram', cuenta: '17840000000000000', de: '17841400000000001', nombre: '', tipo: 'cliente', texto, msgId: 'prueba-' + t.id, llego: ahora(), esAudio: false }
      : impl?.formulario ? impl.disparo(json || Object.fromEntries(camposDe(aj).map((c) => [c.k, { correo: 'prueba@ejemplo.com', telefono: '099 000 000', numero: '10', fecha: f.marca.slice(0, 10), opciones: c.o[0] || '', si_no: '1' }[c.t] ?? (/nombre/i.test(c.l) ? 'Prueba' : texto)])), aj, ahora())
      : trig && trig.bloque !== 'whatsapp.entra' ? impl.disparo(json || { texto }, aj, ahora(), {}) || { texto }
      : { instancia: aj.instancia || 'tickets', jid: de + '@s.whatsapp.net', de, nombre: 'Prueba', tipo: 'cliente', texto, msgId: 'prueba-' + t.id, llego: ahora(), esAudio: false };
    const datos = { corrida: t.datos?.corrida || randomUUID(), d, prueba: true, ...(t.datos?.borrador ? { borrador: true } : {}) };
    await avanzar(flujo, t, { sigue: trig ? sigue(def, trig.id, 'sigue', datos) : [], registro: fila(flujo, { ...t, datos }, trig, { estado: 'ok', detalle: { resumen: `Prueba${datos.borrador ? ' del borrador' : ''}: «${texto.slice(0, 80)}»`, sombra: true, prueba: true } }) });
  }

  // Trabajos que pide la página y contestan en el registro (los lee con auto_agente_corrida).
  const contestar = async (t, detalle, gasto = 0, ms = 0, estado = 'fin') => {
    await avanzar({ id: null, org_id: t.org_id }, t, { estado: estado === 'error' ? 'error' : 'listo', error: estado === 'error' ? detalle.error : null,
      registro: { flujo_id: null, org_id: t.org_id, trabajo_id: t.id, corrida: t.datos?.corrida || null, nodo: null, paso: t.paso.slice(2), estado, ms, gasto_usd: gasto, detalle } });
  };
  // Volvió de entrar con Google o Microsoft: el código (cifrado en el navegador) se cambia por el permiso, que se guarda cifrado.
  async function entrarCuenta(t) {
    try {
      const { prov, codigo, verificador, vence } = JSON.parse(almacen.abrir(t.datos?.cifrado || '')), nombre = String(t.datos?.nombre || '');
      if (!/^[a-z0-9_-]{2,30}$/.test(nombre) || !codigo || Number(vence) < ahora()) throw new Error('el permiso llegó vencido: volvé a entrar');
      const c = await entrar({ red, prov, app: await almacen.app(prov), codigo, verificador, ahora });
      await almacen.ponerClave(t.org_id, nombre, JSON.stringify(c));
      await almacen.claveProbada(t.org_id, nombre, true, c.cuenta || PROVEEDORES[prov].nombre);
      await contestar(t, { cuenta: c.cuenta, nombre });
    } catch (e) { const m = String(e?.message || e).slice(0, 300); await contestar(t, { error: m, pista: pista(m) }, 0, 0, 'error'); }
  }
  async function pedirCopiloto(t) {
    const t0 = ahora(), d = t.datos || {}; let ctx;
    try {
      ctx = await contexto({ id: null, org_id: t.org_id, modo: 'sombra', ajustes: {}, nombre: 'Copiloto' }, true);
      const r = await copiloto({ ctx, catalogo, pedido: d.pedido, charla: Array.isArray(d.charla) ? d.charla : [], dibujo: d.dibujo, error: d.error, empresa: await almacen.empresa(t.org_id) });
      await contestar(t, r, ctx.gasto, ahora() - t0);
    } catch (e) { const m = String(e?.message || e).slice(0, 400); await contestar(t, { error: m, pista: pista(m) }, ctx?.gasto || 0, ahora() - t0, 'error'); }
  }
  // Qué herramientas ofrece un servidor MCP (para elegirlas desde la página).
  async function mirarMCP(t) {
    try {
      const ctx = await contexto({ id: null, org_id: t.org_id, modo: 'sombra', ajustes: {} }, true), d = t.datos || {};
      const L = await ctx.p.mcp(String(d.url || ''), d.conexion ? ctx.claveElegida(d.conexion, String(d.url || '')) : '', VERSION).herramientas();
      await contestar(t, { herramientas: L.map((h) => ({ nombre: h.nombre, titulo: h.titulo, descripcion: h.descripcion.slice(0, 300), datos: Object.entries(h.esquema.properties || {}).slice(0, 30).map(([k, s]) => ({ k, d: String(s?.description || '').slice(0, 160), falta: (h.esquema.required || []).includes(k) })) })) });
    } catch (e) { const m = String(e?.message || e).slice(0, 300); await contestar(t, { error: m, pista: pista(m) }, 0, 0, 'error'); }
  }

  // Probar una conexión desde la página (o en la revisión de cada día): el resultado queda guardado al lado de la clave.
  async function probarClave(t) {
    const nombre = String(t.datos?.nombre || ''); almacen.olvidar(t.org_id);         // se acaba de cambiar: que no use la de antes
    try {
      const ctx = await contexto({ id: null, org_id: t.org_id, modo: 'real', ajustes: {} }), r = await probarConexion(ctx, nombre);
      await almacen.claveProbada(t.org_id, nombre, r.ok, r.detalle);
      await almacen.cerrar(t.id, 'listo');
      return r;
    } catch (e) { await almacen.cerrar(t.id, 'error', String(e?.message || e).slice(0, 300)); }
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
  async function enLinea(flujo, def, inicio, { prueba = false, corrida = randomUUID(), trabajo = null, nivel = 0 } = {}) {
    const t0 = ahora(), cola = [...inicio], hechos = [], J = new Map();
    let respuesta = null, ctx = null, pasos = 0;
    // «Juntar» en línea: lo mismo que con la cola, pero en memoria (todo corre acá, uno detrás de otro).
    const juntarAca = async (id, vencido) => {
      const x = J.get(id); if (!x || x.listo || (!vencido && new Set([...x.e.keys(), ...x.x]).size < x.base.n)) return;
      x.listo = true;
      const junta = def.nodos.find((n) => n.id === x.base.junta), j = juntado(junta, x.base, x.e, vencido), sig = siguientes(def, junta.id, 'sigue');
      for (const a of sig) cola.push({ paso: a, d: structuredClone(j.d), lotes: x.base.lotes });
      hechos.push({ nodo: junta.id, salida: 'sigue' });
      await almacen.registrar(fila(flujo, trabajo, junta, { corrida, estado: sig.length ? 'ok' : 'fin', detalle: { resumen: j.resumen, salida: 'sigue', sombra: flujo.modo !== 'real' || prueba, prueba, enLinea: true, datos: foto(j.d) } }));
      if (!sig.length) await cortadoAca(x.base.lotes);
    };
    const cortadoAca = async (lt) => { const top = lt?.at(-1); if (top && J.has(top.id)) { J.get(top.id).x.add(top.i); await juntarAca(top.id, false); } };
    while (cola.length || [...J.values()].some((x) => !x.listo)) {
      if (!cola.length) { await juntarAca([...J.entries()].find(([, x]) => !x.listo)[0], true); continue; }   // se cortó alguno sin avisar: sigue con lo que hay
      const { paso, d, lotes: lt } = cola.shift(), nodo = def.nodos.find((n) => n.id === paso), t1 = ahora();
      if (++pasos > EN_LINEA.pasos || ahora() - t0 > EN_LINEA.ms) { hechos.push({ nodo: paso, error: 'se pasó del tope de pasos o de tiempo' }); break; }
      if (nodo?.bloque === JUNTAR && lt?.length && J.has(lt.at(-1).id)) {
        const top = lt.at(-1), x = J.get(top.id);
        if (!x.listo) { x.e.set(top.i, valorDe(x.base.d, d, ajustes(nodo))); hechos.push({ nodo: nodo.id, salida: 'espera' }); await juntarAca(top.id, false); }
        continue;
      }
      ctx = await contexto(flujo, prueba); conVariables(d, ctx.variables);
      if (!respuesta) ctx.responder = (x) => { respuesta ??= x; };
      try {
        const { impl, campos } = await implDe(nodo, flujo.org_id);
        if (!impl?.correr) throw falla(nodo ? `bloque desconocido: ${nodo.bloque}` : `el paso «${paso}» ya no está en el dibujo`);
        const r = await correrPaso(impl, ctx, d, nodo, ajustes(nodo, campos), !!prueba), salida = r.salida || 'sigue';
        if (r.espera) throw falla('acá no se puede esperar una aprobación: la app está esperando la respuesta');
        if (r.llamar) r.resumen = await llamar(flujo, ctx, r.llamar, { prueba, nivel });
        const sig = salida === 'fin' ? [] : siguientes(def, nodo.id, salida), L = lotes({}, d, r), junta = sig.length && Array.isArray(r.varios) && r.varios.length ? juntaDe(def, nodo.id) : null;
        if (junta) { const id = randomUUID(); J.set(id, { base: { d: structuredClone(d), n: L.length, junta: junta.id, lotes: lt || [] }, e: new Map(), x: new Set(), listo: false }); L.forEach((x, i) => (x.lotes = [...(lt || []), { id, n: L.length, i }])); }
        for (const lote of L) for (const a of sig) cola.push({ paso: a, d: structuredClone(lote.d), lotes: lote.lotes || lt });
        hechos.push({ nodo: nodo.id, salida });
        if (!sig.length) await cortadoAca(lt);
        if (!r.privado) await almacen.registrar(fila(flujo, trabajo, nodo, { corrida, estado: sig.length ? 'ok' : 'fin', ms: ahora() - t1, gasto_usd: ctx.gasto,
          detalle: { resumen: (r.resumen || '') + (r.esperar ? ' · en línea no espera' : ''), salida, efectos: ctx.efectos, sombra: ctx.sombra, prueba, enLinea: true, datos: foto(d) } }));
      } catch (e) {
        const pol = politica(nodo), msg = String(e?.message || e).slice(0, 500);
        hechos.push({ nodo: paso, error: msg });
        await almacen.registrar(fila(flujo, trabajo, nodo, { corrida, estado: pol.si === 'reintentar' ? 'error' : 'ok', ms: ahora() - t1, gasto_usd: ctx?.gasto || 0,
          detalle: { ...(pol.si === 'reintentar' ? { error: msg, pista: pista(msg), final: true } : { resumen: `Falló («${msg.slice(0, 120)}») y sigue`, fallo: true }), sombra: ctx?.sombra, prueba, enLinea: true, datos: foto(d) } }));
        if (pol.si === 'reintentar' || !nodo) { if (!prueba) await fallo(flujo, def, nodo, msg, corrida); break; }
        const sig2 = siguientes(def, nodo.id, pol.si === 'error' ? 'error' : 'sigue');
        for (const a of sig2) cola.push({ paso: a, d: { ...d, error: { paso: nodo.nombre || nodo.id, mensaje: msg } }, lotes: lt });
        if (!sig2.length) await cortadoAca(lt);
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
      const r = await correrAgente({ ctx, almacen, catalogo, agente: ag, entrada: { mensaje: datos.mensaje, contacto: datos.contacto, canal: 'prueba', origen: 'Prueba de ' + ag.nombre }, aviso: numeroDe(await almacen.deEmpresa(ag.org_id)) });
      await almacen.cerrar(t.id, 'listo');
      await almacen.registrar({ ...base, estado: 'fin', ms: ahora() - t0, gasto_usd: ctx.gasto,
        detalle: { prueba: true, mensaje: String(datos.mensaje || '').slice(0, 1000), respuesta: r.respuesta, resumen: r.resumen, usadas: r.usadas, efectos: ctx.efectos, modelo: r.modelo, pasado: r.pasado, ia: { agente: ag.id, modelo: r.modelo, fichas: r.fichas } } });
    } catch (e) {
      const msg = String(e?.message || e).slice(0, 500);
      await almacen.cerrar(t.id, 'error', msg);
      await almacen.registrar({ ...base, estado: 'error', ms: ahora() - t0, gasto_usd: ctx?.gasto || 0, detalle: { prueba: true, mensaje: String(datos.mensaje || '').slice(0, 1000), error: msg, pista: pista(msg) } });
    }
  }

  // La cola: los trabajos corren cada uno por su lado. Apenas uno termina se toma otro, así un paso lento (una IA que piensa un minuto)
  // no frena a los demás ni a las otras empresas. «vuelta» toma una tanda y la espera: la usan las pruebas.
  const enMano = new Map(), largos = new Set();                      // largos: los que siguen de fondo (el copiloto) y no ocupan lugar
  const largo = async (t, f) => { largos.add(t.id); try { await f(t); } finally { largos.delete(t.id); } };
  const sigo = () => { const ids = [...enMano.keys(), ...largos]; return ids.length ? almacen.sigo(ids) : null; };
  async function llenar(max = 24, alTerminar = () => {}) {
    if (enMano.size >= max) return 0;
    const ts = await almacen.tomar(max - enMano.size, porEmpresa);
    for (const t of ts) enMano.set(t.id, correr(t).catch((e) => log(`trabajo ${t.id}: ${e.message}`)).finally(() => { enMano.delete(t.id); alTerminar(); }));
    return ts.length;
  }
  const vuelta = async (n = 10) => { const ts = await almacen.tomar(n, porEmpresa); await Promise.all(ts.map(correr)); return ts.length; };

  // La puerta: a quién le llega un pedido de afuera, antes de leer lo que trae. Frena a quien prueba direcciones que no existen y al que
  // llama demasiado seguido. Devuelve { status } si no pasa, o { flujo, def, trig, impl, maximo } con cuántos bytes se le aceptan.
  const ritmos = new Map(), atendiendo = new Map();
  const pasado = (k, tope) => { const m = Math.floor(ahora() / 60e3), r = ritmos.get(k); if (ritmos.size > 5000) for (const [x, v] of ritmos) if (v.m !== m) ritmos.delete(x); if (r?.m !== m) { ritmos.set(k, { m, n: 1 }); return false; } return ++r.n > tope; };
  async function puerta(token, visita = '') {
    const mal = 'mal:' + visita, r = ritmos.get(mal);
    if (visita && r?.m === Math.floor(ahora() / 60e3) && r.n > RITMO.erradas) return { status: 429 };
    const flujo = await almacen.flujoPorToken(token), def = flujo && defDe(flujo), trig = def?.nodos.find((n) => bloques[n.bloque]?.disparo), impl = trig && bloques[trig.bloque];
    if (!trig || impl.evento) { if (visita) pasado(mal, RITMO.erradas); return { status: 404 }; }   // «Pasa algo en una app» llega solo del buzón, nunca de afuera
    if (pasado('h:' + token, RITMO.porMinuto)) return { status: 429 };
    return { flujo, def, trig, impl, maximo: trig.bloque === 'whatsapp.entra' ? 25e6 : 2e6 };        // solo un WhatsApp trae audios
  }
  // Un pedido que espera respuesta ocupa al motor hasta que termina: por empresa, unos pocos a la vez.
  async function atender(flujo, tarea) {
    const n = atendiendo.get(flujo.org_id) || 0; if (n >= EN_LINEA.porEmpresa) return null;
    atendiendo.set(flujo.org_id, n + 1);
    try { return await tarea(); } finally { const q = atendiendo.get(flujo.org_id) - 1; q ? atendiendo.set(flujo.org_id, q) : atendiendo.delete(flujo.org_id); }
  }
  // Entrada de un webhook. Si el disparador espera respuesta, el flujo corre en línea y se devuelve lo que diga «Responder al pedido».
  async function webhook(token, cuerpo, cabeceras = {}, paso = null) {
    const p = paso || (await puerta(token)); if (p.status) return p;
    const { flujo, def, trig, impl } = p;
    // Los avisos de Meta (Instagram) vienen firmados con el secreto de la app: sin firma válida no se toma nada.
    if (impl.meta && !firmaValida(cabeceras.crudo, cabeceras.firma, (await almacen.claves(flujo.org_id))[ajustes(trig).secreto || 'instagram_secreto'])) return { status: 401 };
    const abrir = (d, corrida, resumen) => almacen.avanzar({ org: flujo.org_id, flujo: flujo.id, cuenta: true, registro: fila(flujo, null, trig, { corrida, estado: 'ok', detalle: { resumen, sombra: flujo.modo !== 'real' } }) });
    const enVivo = async (d, resumen) => { const corrida = randomUUID(); if (!(await abrir(d, corrida, resumen))) return null;
      return atender(flujo, () => enLinea(flujo, def, siguientes(def, trig.id, 'sigue').map((paso) => ({ paso, d: structuredClone(d) })), { corrida })); };
    // Una IA que llama por MCP: la norma la atiende mcp.mjs; acá solo se corre el flujo y se le devuelve lo que diga «Responder al pedido».
    if (impl.mcp) {
      const aj = ajustes(trig);
      return atenderMCP(cuerpo, cabeceras.todas || {}, { nombre: aj.nombre || flujo.nombre, titulo: flujo.nombre, descripcion: aj.descripcion || flujo.descripcion, parametros: aj.parametros }, async (args) => {
        const d = impl.disparo(args, aj, ahora()), r = await enVivo(d, impl.resumen(d)); if (!r) return { texto: 'Hay demasiados pedidos a la vez. Probá en un momento.', error: true };
        const mal = r.hechos.find((h) => h.error), c = r.respuesta?.cuerpo;
        if (r.respuesta) return { texto: typeof c === 'string' ? c : JSON.stringify(c), error: r.respuesta.estado >= 400 };
        return mal ? { texto: 'El flujo falló y no pudo terminar.', error: true } : { texto: 'Listo.' };      // el motivo de la falla queda en Girvo, no se le cuenta a quien llama
      }, VERSION);
    }
    // Un formulario: se revisa lo que completaron y se contesta con una página (o en JSON, si lo mandó otro programa).
    const pag = impl.formulario && { aj: ajustes(trig), ...leerFormulario(cuerpo, ajustes(trig)) };
    const contesta = (status, cuerpoJSON, html) => (cabeceras.form ? { status, html, cabeceras: cabecerasPagina } : { status, cuerpo: cuerpoJSON });
    if (pag && !pag.trampa && Object.keys(pag.errores).length) return contesta(422, { ok: false, errores: pag.errores }, paginaFormulario(pag.aj, flujo.nombre, { valores: pag.form, errores: pag.errores }));
    if (pag?.trampa) return contesta(200, { ok: true }, paginaGracias(pag.aj, flujo.nombre));              // un robot: se le dice que sí y no pasa nada
    const d = impl.disparo(cuerpo, ajustes(trig), ahora(), cabeceras);
    if (!d) return { status: 200, tomado: false };
    for (const n of def.nodos.filter((n) => n.bloque === 'contactos.filtrar'))   // de un contacto protegido no se anota nada
      if (await protegido(d, ajustes(n), (k) => almacen.leer(flujo.id, k))) return { status: 200, tomado: false };
    const resumen = impl.resumen?.(d) || 'Arrancó';
    if (impl.responde) {
      const r = await enVivo(d, resumen); if (!r) return { status: 429 };
      return { status: r.respuesta?.estado || (r.hechos.some((h) => h.error) ? 500 : 200), cuerpo: r.respuesta ? r.respuesta.cuerpo : { ok: !r.hechos.some((h) => h.error) }, tomado: true };
    }
    if (!(await arrancar(flujo, def, trig, d, resumen))) return { status: 429 };
    return pag ? { ...contesta(200, { ok: true }, paginaGracias(pag.aj, flujo.nombre)), tomado: true } : { status: 200, tomado: true };
  }
  // Lo que se ve al abrir la dirección de un flujo en el navegador: solo los que empiezan con un formulario tienen página.
  const pagina = ({ flujo, trig, impl }) => (impl.formulario ? { html: paginaFormulario(ajustes(trig), flujo.nombre), cabeceras: cabecerasPagina } : null);

  // Meta (Instagram) verifica la dirección antes de mandar nada: GET con hub.mode=subscribe, hub.verify_token y hub.challenge.
  // La palabra de verificación es el token del flujo (ya va en la dirección, así que no hay otro secreto que cuidar).
  async function verificar(token, q = {}) {
    const flujo = await almacen.flujoPorToken(token), def = flujo && defDe(flujo), trig = def?.nodos.find((n) => bloques[n.bloque]?.meta);
    if (!trig || q['hub.mode'] !== 'subscribe' || q['hub.verify_token'] !== token || !/^[\w-]{1,200}$/.test(String(q['hub.challenge'] || ''))) return { status: 403 };
    return { status: 200, texto: String(q['hub.challenge']) };
  }

  // Sincronía: una nota del buzón ya entregada por su receta (sincro.mjs) arranca los flujos de ESA empresa que empiezan con «Pasa algo en una app».
  async function evento(ev) {
    let n = 0;
    for (const flujo of await almacen.flujosCon('disparo.evento')) {
      if (!ev?.org_id || flujo.org_id !== ev.org_id) continue;                    // nunca de otra empresa
      const def = defDe(flujo), trig = def.nodos.find((x) => x.bloque === 'disparo.evento'), impl = bloques['disparo.evento'];
      const d = trig && impl.disparo(ev, ajustes(trig));
      if (!d) continue;
      await arrancar(flujo, def, trig, d, impl.resumen(d));
      n++;
    }
    return n;
  }

  // Fecha y hora de Uruguay, para el reloj y las pruebas.
  function fechaUY() {
    const p = Object.fromEntries(new Intl.DateTimeFormat('es-UY', { timeZone: 'America/Montevideo', weekday: 'short', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hour12: false })
      .formatToParts(new Date(ahora())).map((x) => [x.type, x.value]));
    const hhmm = `${p.hour === '24' ? '00' : p.hour}:${p.minute}`;
    return { hhmm, dia: p.weekday, fecha: `${p.day}/${p.month}/${p.year}`, marca: `${p.year}-${p.month}-${p.day} ${hhmm}` };
  }

  // El reloj: una vez por minuto arranca los flujos «A una hora» y «Cada tanto» que tocan, mira las casillas de «Llega un correo»
  // y, a las 9, prueba las conexiones. Lo que tarda (correo, conexiones) corre de fondo para no frenar la cola.
  let ultimoMinuto = '', diaRevisado = '';
  const enCurso = new Set(), deFondo = new Set();
  const alFondo = (clave, tarea) => { if (enCurso.has(clave)) return; enCurso.add(clave); const p = tarea().catch((e) => log(`${clave}: ${e.message}`)).finally(() => { enCurso.delete(clave); deFondo.delete(p); }); deFondo.add(p); };
  async function reloj() {
    const f = fechaUY(), dia = norm(f.dia).slice(0, 2);
    if (f.marca === ultimoMinuto) return 0;
    ultimoMinuto = f.marca;
    let n = 0;
    for (const flujo of await almacen.flujosCon('disparo.hora')) {
      const def = defDe(flujo), trig = def.nodos.find((x) => x.bloque === 'disparo.hora'), aj = trig ? ajustes(trig) : {};
      if (!trig || !(aj.dias || []).map((x) => norm(x).slice(0, 2)).includes(dia) || !(aj.horas || []).map((h) => String(h).trim().padStart(5, '0')).includes(f.hhmm)) continue;
      if ((await almacen.leer(flujo.id, 'hora:ultimo')) === f.marca) continue;
      await almacen.guardar(flujo.id, 'hora:ultimo', f.marca);
      await arrancar(flujo, def, trig, { hora: f.hhmm, dia: f.dia, fecha: f.fecha }, `Llegó la hora: ${f.hhmm}`);
      n++;
    }
    for (const flujo of await almacen.flujosCon('disparo.cada')) {
      const def = defDe(flujo), trig = def.nodos.find((x) => x.bloque === 'disparo.cada'); if (!trig) continue;
      const aj = ajustes(trig), min = Math.max(1, Math.round((Number(aj.cada) || 15) * (aj.unidad === 'horas' ? 60 : 1))), tramo = Math.floor(ahora() / (min * 60e3));
      if ((await almacen.leer(flujo.id, 'cada:tramo')) === tramo) continue;
      await almacen.guardar(flujo.id, 'cada:tramo', tramo);
      await arrancar(flujo, def, trig, { hora: f.hhmm, dia: f.dia, fecha: f.fecha }, `Pasaron ${min >= 60 && min % 60 === 0 ? min / 60 + ' h' : min + ' min'}`);
      n++;
    }
    for (const flujo of await almacen.flujosCon('correo.entra')) alFondo('correo ' + flujo.id, () => correo(flujo));
    if (f.hhmm === '09:00' && diaRevisado !== f.fecha) { diaRevisado = f.fecha; alFondo('conexiones', revisarConexiones); }
    return n;
  }

  // «Llega un correo»: mira la casilla cada tantos minutos y arranca una corrida por cada correo nuevo. Si la casilla falla, se anota
  // una sola vez (y se avisa por WhatsApp, salvo que el disparador diga que no), no en cada vuelta. Un tropiezo de la red no es una falla:
  // recién a la tercera vuelta seguida; una clave rechazada, enseguida.
  async function correo(flujo) {
    const def = defDe(flujo), trig = def.nodos.find((x) => x.bloque === 'correo.entra'); if (!trig) return 0;
    const aj = ajustes(trig), min = Math.max(1, Math.round(Number(aj.cada) || 2)), tramo = Math.floor(ahora() / (min * 60e3));
    if ((await almacen.leer(flujo.id, 'correo:tramo')) === tramo) return 0;
    await almacen.guardar(flujo.id, 'correo:tramo', tramo);
    const antes = (await almacen.leer(flujo.id, 'correo:error')) || '';
    let r;
    try {
      const ctx = await contexto(flujo), { host, ip } = await servidorPublico(aj.servidor, resolver);
      r = await leerCorreoDe({ servidor: host, ip, puerto: aj.puerto, usuario: String(aj.usuario || '').trim(), clave: ctx.claveElegida(aj.conexion || 'correo'), carpeta: aj.carpeta, desde: await almacen.leer(flujo.id, 'correo:uid'), max: aj.maximo });
    } catch (e) {
      const msg = String(e?.message || e).slice(0, 300);
      const van = e?.sinReintento ? 3 : ((await almacen.leer(flujo.id, 'correo:van')) || 0) + 1;
      if (van <= 3) await almacen.guardar(flujo.id, 'correo:van', van);
      if (van >= 3 && msg !== antes) {
        await almacen.guardar(flujo.id, 'correo:error', msg);
        await almacen.registrar(fila(flujo, null, trig, { corrida: randomUUID(), estado: 'error', detalle: { error: msg, pista: pista(msg), final: true, sombra: flujo.modo !== 'real' } }));
        if (aj.avisar !== false) await avisar(flujo.org_id, `⚠️ Girvo: «${flujo.nombre || 'un flujo'}» no puede leer el correo.\n${msg}${pista(msg) ? '\n👉 ' + pista(msg) : ''}`);
      }
      return 0;
    }
    for (const k of ['correo:error', 'correo:van']) if (await almacen.leer(flujo.id, k)) await almacen.guardar(flujo.id, k, null);
    await almacen.guardar(flujo.id, 'correo:uid', { validez: r.validez, uid: r.ultimo });
    let n = 0;
    for (const c of r.mensajes) {
      if (aj.saltar_automaticos !== false && c.automatico) continue;
      const d = { canal: 'correo', de: c.de, nombre: c.nombre, asunto: c.asunto, texto: c.texto, llego: ahora(), casilla: String(aj.usuario || '').trim().toLowerCase(), correo: c };
      let fuera = false;
      for (const x of def.nodos.filter((x) => x.bloque === 'contactos.filtrar')) if (await protegido(d, ajustes(x), (k) => almacen.leer(flujo.id, k))) fuera = true;
      if (fuera) continue;                                                           // de un contacto protegido no se anota nada
      await arrancar(flujo, def, trig, d, `Llegó un correo de ${c.nombre || c.de}: «${c.asunto.slice(0, 60)}»`);
      n++;
    }
    return n;
  }

  // Una vez por día se prueban todas las conexiones. Si una que andaba dejó de andar, se avisa por WhatsApp: una clave vencida
  // no puede enterarse recién cuando un cliente se queda sin respuesta.
  async function revisarConexiones() {
    const rotas = [];
    for (const c of await almacen.clavesLista()) {
      const ctx = await contexto({ id: null, org_id: c.org_id, modo: 'real', ajustes: {} }), r = await probarConexion(ctx, c.nombre);
      await almacen.claveProbada(c.org_id, c.nombre, r.ok, r.detalle);
      if (!r.ok && c.ok !== false) rotas.push(c);
    }
    for (const org of new Set(rotas.map((c) => c.org_id)))
      await avisar(org, `⚠️ Girvo: ${rotas.filter((c) => c.org_id === org).map((c) => `la conexión «${c.nombre}»`).join(' y ')} dejó de andar. Lo que la use va a fallar hasta que se arregle.\nhttps://unitytech.uy/girvo/app/#conexiones`);
    return rotas.length;
  }

  return { vuelta, llenar, enMano, sigo, puerta, pagina, webhook, verificar, correr, reloj, enLinea, correo, revisarConexiones, evento, avisar, fondo: () => Promise.all([...deFondo]) };
}

// Arranque en el servidor: node motor.mjs   ·   guardar una clave: echo -n 'valor' | node motor.mjs clave <org> <nombre>
if (import.meta.url === `file://${process.argv[1]}`) {
  const { supabase } = await import('./almacen.mjs');
  const { SUPABASE_URL, SUPABASE_SERVICE_KEY, MOTOR_LLAVE, PUERTO = 8080, ESCUCHA = '0.0.0.0', AVISO_INSTANCIA = 'christian' } = process.env;
  const llave = Buffer.from(MOTOR_LLAVE || '', 'hex');
  if (!SUPABASE_URL || !SUPABASE_SERVICE_KEY || llave.length !== 32) { console.error('Faltan SUPABASE_URL, SUPABASE_SERVICE_KEY o MOTOR_LLAVE (64 letras hex).'); process.exit(1); }
  const almacen = supabase(SUPABASE_URL, SUPABASE_SERVICE_KEY, llave);

  if (process.argv[2] === 'clave') {
    const [, , , org, nombre] = process.argv; let v = ''; for await (const c of process.stdin) v += c;
    await almacen.ponerClave(org, nombre, v.trim()); console.log(`Clave «${nombre}» guardada (cifrada).`); process.exit(0);
  }
  const motor = crearMotor({ almacen, ...cargarDefiniciones(), aviso: { instancia: AVISO_INSTANCIA } });
  const { crearCartero } = await import('./sincro.mjs'), cartero = crearCartero({ almacen, motor, avisar: motor.avisar });   // Sincronía: el buzón de las apps
  let corriendo = true, ultimaLimpieza = 0, ultimoLatido = 0, ultimoBuzon = 0, despertar = null, pendiente = false, enElAire = 0;
  const dormir = (ms) => new Promise((r) => { if (pendiente) { pendiente = false; return r(); } const t = setTimeout(r, ms); despertar = () => { clearTimeout(t); r(); }; });
  const despierta = () => { pendiente = true; despertar?.(); };          // un webhook o un paso que terminó cortan la siesta: lo que sigue se toma enseguida
  const servidor = createServer(async (req, res) => {
    const fin = (estado, cuerpo = '', tipo = '') => { res.statusCode = estado; if (tipo) res.setHeader('content-type', tipo); res.end(cuerpo); };
    let u; try { u = new URL(req.url, 'http://motor'); } catch { return fin(400); }
    const m = u.pathname.match(/^\/h\/([a-f0-9]{32})$/), ver = req.method === 'GET';
    if (ver && u.pathname === '/salud') return fin(200, 'ok');
    if (!m) return fin(404);
    let mio = 0;
    try {
      if (ver && u.searchParams.has('hub.challenge')) { const r = await motor.verificar(m[1], Object.fromEntries(u.searchParams)); return fin(r.status, r.texto); }   // Meta verifica la dirección (Instagram)
      if (!ver && req.method !== 'POST') { res.setHeader('allow', 'GET, POST'); return fin(405); }
      // Primero la puerta y recién después lo que trae: a una dirección que no existe no se le lee nada.
      const paso = await motor.puerta(m[1], String(req.headers['x-real-ip'] || ''));
      if (paso.status) return fin(paso.status);
      if (ver) { const r = motor.pagina(paso); if (!r) { res.setHeader('allow', 'POST'); return fin(405); } for (const [k, v] of Object.entries(r.cabeceras)) res.setHeader(k, v); return fin(200, r.html, 'text/html; charset=utf-8'); }
      const partes = [];
      for await (const c of req) { mio += c.length; enElAire += c.length; if (mio > paso.maximo) return fin(413); if (enElAire > 60e6) return fin(503); partes.push(c); }
      const crudo = Buffer.concat(partes).toString('utf8'), form = /^application\/x-www-form-urlencoded/i.test(req.headers['content-type'] || '');
      let cuerpo; try { cuerpo = form ? Object.fromEntries(new URLSearchParams(crudo)) : JSON.parse(crudo || '{}'); } catch { return fin(400); }
      const r = await motor.webhook(m[1], cuerpo, { authorization: req.headers.authorization || '', firma: req.headers['x-hub-signature-256'] || '', crudo, form, todas: req.headers }, paso);
      despierta();
      if (r.html) { for (const [k, v] of Object.entries(r.cabeceras)) res.setHeader(k, v); return fin(r.status, r.html, 'text/html; charset=utf-8'); }
      if (r.cuerpo !== undefined) return fin(r.status, JSON.stringify(r.cuerpo), 'application/json; charset=utf-8');
      fin(r.status, r.status === 200 ? 'ok' : '');
    } catch (e) { console.error('webhook:', e.message); if (!res.headersSent) fin(500); else res.destroy(); }
    finally { enElAire -= mio; }
  });
  servidor.requestTimeout = 30e3; servidor.headersTimeout = 10e3;                                  // el que manda de a gotas no se queda con el lugar
  servidor.listen(PUERTO, ESCUCHA, () => console.log(`Girvo ${VERSION} escuchando en ${ESCUCHA}:${PUERTO}`));
  process.on('SIGTERM', () => { corriendo = false; servidor.close(); despierta(); });
  while (corriendo) {
    try {
      let n = (await motor.llenar(24, despierta)) + (await motor.reloj());
      if (Date.now() - ultimoBuzon > 15e3) { ultimoBuzon = Date.now(); n += await cartero.vuelta().catch((e) => (console.error('sincro:', e.message), 0)); }
      if (Date.now() - ultimoLatido > 30e3) { ultimoLatido = Date.now(); await motor.sigo(); await almacen.latido(VERSION); }
      if (Date.now() - ultimaLimpieza > 36e5) { ultimaLimpieza = Date.now(); await almacen.limpiar().catch((e) => console.error('limpieza:', e.message)); }
      if (!n) await dormir(2000);
    } catch (e) { console.error('cola:', e.message); await new Promise((r) => setTimeout(r, 5000)); }
  }
  // Al actualizar: se termina lo que está en la mano (hasta 25 s) antes de apagar, así ningún paso queda a medias.
  await Promise.race([Promise.all(motor.enMano.values()), new Promise((r) => setTimeout(r, 25e3))]);
  process.exit(0);
}
