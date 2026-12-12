// Pruebas de los bloques y del motor 0.4: bloques de lógica y memoria, fallas paso a paso, flujo de errores,
// pedidos que esperan respuesta, probar desde un paso, contactos protegidos e importador de n8n. Sin red: todo simulado.
// Correr: node --test servidor/automatizacion/prueba/
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { crearMotor, cargarDefiniciones } from '../motor.mjs';
import { BLOQUES as BLOQUES_BETA, calcular, leerRSS, numeroUY, protegido } from '../bloques.mjs';
import { importar, cronAHora } from '../../../girvo/importar-n8n.js';
import { memoria } from '../almacen.mjs';

const { catalogo, plantillas } = cargarDefiniciones();
const ORG = 'org-a', OTRA = 'org-b', TOK = 'b'.repeat(32), TOK2 = 'c'.repeat(32), DUENO = '59812345678';
const CLAVES = { evolution: 'evo', entrada: 'ent', gemini: 'gem', groq: 'grq', anthropic: 'ant' };
const RSS = (ids) => `<?xml version="1.0"?><rss><channel>${ids.map((i) => `<item><title><![CDATA[Llamado ${i} &amp; cámaras]]></title><link>https://compras.example.uy/${i}</link><guid>g-${i}</guid><category>tender</category></item>`).join('')}</channel></rss>`;

function armar({ flujos, T0 = Date.UTC(2026, 11, 14, 10, 40), rss = RSS([1, 2, 3]), web = {}, ia = {} } = {}) {
  let T = T0;
  const ahora = () => T, llamadas = [];
  const ok = (j) => ({ ok: true, status: 200, text: async () => (typeof j === 'string' ? j : JSON.stringify(j)) });
  const red = async (url, o = {}) => {
    let cuerpo = o.body; try { cuerpo = JSON.parse(o.body); } catch { /* texto */ }
    llamadas.push({ url, cuerpo, headers: o.headers, metodo: o.method });
    if (web[url]) return web[url](o);
    if (url.includes('compras.example.uy/rss')) return ok(rss);
    if (url.includes('api.anthropic.com')) return ok({ content: [{ type: 'text', text: ia.claude ?? 'Resumen del pliego.' }], usage: { input_tokens: 1000, output_tokens: 100 } });
    if (url.includes('generativelanguage')) return ok({ choices: [{ message: { content: JSON.stringify({ respuesta: 'Hola, te ayudo con eso.', ...ia.gemini }) } }], usage: { prompt_tokens: 100, completion_tokens: 20 } });
    if (url.includes('/instance/fetchInstances')) return ok([{ name: 'christian', ownerJid: DUENO + '@s.whatsapp.net' }]);
    if (url.includes('/message/sendText/')) return ok({ key: { id: 'enviado' } });
    if (url.includes('/functions/v1/entrada')) return ok({ ok: true, nuevo: true, ticket: 'T-1', quienEs: {} });
    throw new Error('url inesperada ' + url);
  };
  const almacen = memoria({ ahora, flujos, claves: { [ORG]: CLAVES, [OTRA]: CLAVES } });
  const motor = crearMotor({ almacen, catalogo, plantillas, ahora, red, log: () => {}, resolver: async () => ['93.184.216.34'] });
  const correrTodo = async () => { for (let i = 0; i < 400; i++) { if (!(await motor.vuelta())) { const p = almacen.T.filter((t) => t.estado === 'pendiente'); if (!p.length) return; T = Math.max(T, Math.min(...p.map((t) => t.correr_en))); } } };
  const enviados = () => llamadas.filter((l) => l.url.includes('/message/sendText/'));
  return { motor, almacen, llamadas, correrTodo, enviados, avanzar: (s) => (T += s * 1000), ahora };
}
const flujo = (id, nodos, enlaces, extra = {}) => ({ id, org_id: ORG, nombre: id, prendido: true, modo: 'real', token: TOK, ajustes: {}, definicion: { nodos, enlaces }, ...extra });
const nodo = (id, bloque, ajustes = {}) => ({ id, bloque, nombre: id, x: 0, y: 0, ajustes });
const wa = (texto, { de = '59891111111', fromMe = false, pushName = 'Ana', sender = DUENO + '@s.whatsapp.net', id = 'm1' } = {}) =>
  ({ event: 'messages.upsert', sender, data: { key: { id, fromMe, remoteJid: de + '@s.whatsapp.net' }, pushName, message: { conversation: texto } } });

test('catálogo: cada bloque tiene su ficha y cada ficha su bloque; las salidas existen', () => {
  for (const k of Object.keys(BLOQUES_BETA)) assert.ok(catalogo.bloques[k], `falta en el catálogo: ${k}`);
  for (const k of Object.keys(catalogo.bloques)) assert.ok(BLOQUES_BETA[k], `el catálogo tiene un bloque que el motor no conoce: ${k}`);
  for (const [k, b] of Object.entries(catalogo.bloques)) {
    for (const s of b.salidas) assert.ok(s === 'sigue' || catalogo.salidas[s], `${k}: la salida «${s}» no tiene nombre`);
    assert.ok(b.titulo && b.ayuda && catalogo.categorias[b.categoria] && catalogo.iconos[b.icono] && catalogo.grupos[b.grupo], `${k}: ficha incompleta`);
    assert.equal(!!BLOQUES_BETA[k].disparo, b.categoria === 'cuando', `${k}: solo los «cuando» arrancan flujos`);
  }
});

test('«Llega un WhatsApp»: separa cliente, lo que escribo yo y mi chat propio; lo del asistente no entra', () => {
  const b = BLOQUES_BETA['whatsapp.entra'];
  assert.equal(b.disparo(wa('Hola'), {}, 1).tipo, 'cliente');
  assert.equal(b.disparo(wa('Hola', { fromMe: true }), {}, 1), null, 'sin «también lo mío» no toma lo que mando');
  const mio = b.disparo(wa('Ya voy', { fromMe: true, pushName: 'Yo' }), { mios: true }, 1);
  assert.equal(mio.tipo, 'mio'); assert.equal(mio.de, '59891111111'); assert.equal(mio.nombre, '', 'el nombre de lo mío no es el del cliente');
  assert.equal(b.disparo(wa('ayuda', { de: DUENO, fromMe: true }), { mios: true }, 1).tipo, 'propio');
  assert.equal(b.disparo(wa('🤖 Le contesté a Ana', { de: DUENO, fromMe: true }), { mios: true }, 1), null);
  assert.equal(b.disparo({ event: 'messages.upsert', data: { key: { remoteJid: '123@g.us' }, message: { conversation: 'grupo' } } }, {}, 1), null);
});

test('familia protegida: por número (en cualquier formato), por nombre agendado y desde el chat propio; no queda rastro', async () => {
  assert.equal(numeroUY('099 123 456'), '59899123456'); assert.equal(numeroUY('+598 99 123 456'), '59899123456');
  const aj = { bloqueados: { '099 123 456': 'Familia' }, nombres: ['Pepa'], familia: true };
  assert.equal(await protegido({ de: '59899123456', nombre: 'X', tipo: 'cliente' }, aj), 'número protegido');
  assert.equal(await protegido({ de: '598911', nombre: 'Mamá ❤️', tipo: 'cliente' }, aj), 'nombre protegido');
  assert.equal(await protegido({ de: '598911', nombre: 'Mamá❤️', tipo: 'cliente' }, aj), 'nombre protegido');
  assert.equal(await protegido({ de: '598911', nombre: 'pepa del barrio', tipo: 'cliente' }, aj), 'nombre protegido');
  assert.equal(await protegido({ de: '598911', nombre: 'Amorim Construcciones', tipo: 'cliente' }, aj), '', '«Amorim» no es «amor»');
  assert.equal(await protegido({ de: '59899123456', nombre: '', tipo: 'mio' }, aj), 'número protegido', 'tampoco se anota lo que yo le escribo');
  assert.equal(await protegido({ de: DUENO, nombre: '', tipo: 'propio' }, aj), '');

  const f = flujo('wa', [nodo('entra', 'whatsapp.entra', { instancia: 'christian', mios: true }), nodo('filtro', 'contactos.filtrar', aj), nodo('cmd', 'whatsapp.comandos'),
    nodo('resp', 'whatsapp.avisarme', { texto: '{{respuesta}}' }), nodo('eco', 'whatsapp.enviar', { instancia: 'christian', numero: '{{de}}', texto: 'Recibido' })],
  [{ de: 'entra', a: 'filtro' }, { de: 'filtro', a: 'cmd' }, { de: 'cmd', a: 'resp', salida: 'comando' }, { de: 'cmd', a: 'eco' }]);
  const k = armar({ flujos: [f] });
  assert.equal((await k.motor.webhook(TOK, wa('hola hijo', { pushName: 'Mamá' }))).tomado, false);
  assert.equal(k.almacen.R.length, 0, 'de la familia no se anota nada');
  assert.equal((await k.motor.webhook(TOK, wa('bloquear 091 111 111', { de: DUENO, fromMe: true }))).tomado, true);
  await k.correrTodo();
  assert.match(k.enviados().at(-1).cuerpo.text, /^🤖 Bloqueado \+59891111111/);
  assert.equal(k.enviados().at(-1).cuerpo.number, DUENO, 'la respuesta del comando va a mi chat');
  assert.equal((await k.motor.webhook(TOK, wa('Hola, ¿me pasás el precio?'))).tomado, false, 'el número bloqueado desde el chat ya no entra');
  assert.equal((await k.motor.webhook(TOK, wa('Hola', { de: '59892222222' }))).tomado, true);
  await k.correrTodo();
  assert.equal(k.enviados().at(-1).cuerpo.text, 'Recibido');
});

test('elegir camino, calcular y memoria (gasto del mes que se suma)', async () => {
  const f = flujo('m', [nodo('aviso', 'disparo.aviso'), nodo('leer', 'memoria.leer', { clave: 'gasto:{{mes}}', si_no_hay: '0', guardar_en: 'gasto' }),
    nodo('cuenta', 'calcular', { formula: 'gasto + aviso.costo >= 1', guardar_en: 'pasado' }), nodo('sumar', 'memoria.guardar', { clave: 'gasto:{{mes}}', modo: 'sumar', valor: '{{aviso.costo}}' }),
    nodo('camino', 'elegir', { campo: 'aviso.tipo', a: 'soporte', b: 'Comercial' }), nodo('A', 'datos.editar', { valores: { fue: 'a' } }), nodo('B', 'datos.editar', { valores: { fue: 'b' } }), nodo('O', 'datos.editar', { valores: { fue: 'otro' } })],
  [{ de: 'aviso', a: 'leer' }, { de: 'leer', a: 'cuenta' }, { de: 'cuenta', a: 'sumar' }, { de: 'sumar', a: 'camino' }, { de: 'camino', a: 'A', salida: 'a' }, { de: 'camino', a: 'B', salida: 'b' }, { de: 'camino', a: 'O', salida: 'otro' }]);
  const k = armar({ flujos: [f] });
  await k.motor.webhook(TOK, { tipo: 'comercial', costo: 0.6 }); await k.correrTodo();
  await k.motor.webhook(TOK, { tipo: 'nada', costo: 0.6 }); await k.correrTodo();
  assert.equal(await k.almacen.leer('m', 'm:gasto:2026-12'), 1.2);
  const fines = k.almacen.R.filter((r) => r.estado === 'fin');
  assert.deepEqual(fines.map((r) => r.nodo), ['B', 'O']);
  const cuentas = k.almacen.R.filter((r) => r.nodo === 'cuenta').map((r) => r.detalle.resumen);
  assert.match(cuentas[0], /= false$/); assert.match(cuentas[1], /= true$/);
  assert.throws(() => calcular('process.exit()', {}), /no existe la función/);
  assert.throws(() => calcular('constructor("x")', {}), /no existe la función/);
  assert.equal(calcular('redondear(10 / 3, 2)', {}), 3.33);
  assert.equal(calcular('"T-" + n', { n: 7 }), 'T-7');
});

test('licitaciones sin n8n: a la hora lee el RSS, deja solo lo nuevo, resume cada uno con Claude y me avisa; la segunda vez no repite', async () => {
  const f = flujo('lic', [
    nodo('hora', 'disparo.hora', cronAHora('40 7-19/2 * * 1-5')),
    nodo('rss', 'web.pedido', { metodo: 'GET', url: 'https://compras.example.uy/rss', guardar_en: 'web' }),
    nodo('leer', 'texto.leer', { campo: 'web', formato: 'rss' }),
    nodo('nuevos', 'solo.nuevos', { lista: 'lista', campo: 'id' }),
    nodo('cada', 'para.cada', { lista: 'nuevos', como: 'llamado' }),
    nodo('resumir', 'ia.escribir', { modelos: ['claude:claude-haiku-5-5'], instrucciones: 'Resumí el llamado.', mensaje: '{{llamado.titulo}} {{llamado.enlace}}' }),
    nodo('aviso', 'whatsapp.avisarme', { instancia: 'christian', texto: 'Llamado {{indice}}/{{total}}: {{llamado.titulo}}\n{{texto}}' })],
  [['hora', 'rss'], ['rss', 'leer'], ['leer', 'nuevos'], ['nuevos', 'cada', 'si'], ['cada', 'resumir'], ['resumir', 'aviso']].map(([de, a, salida]) => ({ de, a, ...(salida ? { salida } : {}) })));
  const k = armar({ flujos: [f] });
  assert.equal(await k.motor.reloj(), 1, 'lunes 07:40 de Uruguay: arranca');
  await k.correrTodo();
  const avisos = k.enviados();
  assert.equal(avisos.length, 3, 'un aviso por llamado');
  assert.ok(avisos.every((a) => a.cuerpo.number === DUENO && a.cuerpo.text.startsWith('🤖 Llamado ')), 'al chat propio y con la marca del asistente');
  assert.match(avisos[0].cuerpo.text, /Llamado 1\/3: Llamado 1 & cámaras\nResumen del pliego\./);
  assert.equal(k.llamadas.filter((l) => l.url.includes('anthropic')).length, 3);
  assert.ok(k.almacen.G.get(ORG) > 0, 'el gasto de IA queda anotado');
  k.avanzar(2 * 3600); assert.equal(await k.motor.reloj(), 1);
  await k.correrTodo();
  assert.equal(k.enviados().length, 3, 'nada nuevo: no avisa de nuevo');
  assert.equal(k.almacen.R.filter((r) => r.nodo === 'nuevos').at(-1).detalle.salida, 'no');
  assert.deepEqual(leerRSS(RSS([9]))[0], { titulo: 'Llamado 9 & cámaras', enlace: 'https://compras.example.uy/9', descripcion: '', fecha: '', id: 'g-9', categoria: 'tender' });
});

test('si un paso falla: por defecto reintenta; con «Si falla» sigue por esa salida con el error a mano', async () => {
  const caido = { 'https://api.example.uy/x': async () => ({ ok: false, status: 503, text: async () => 'caído' }) };
  const pasos = (aj) => [nodo('aviso', 'disparo.aviso'), nodo('api', 'web.pedido', { url: 'https://api.example.uy/x', ...aj }), nodo('bien', 'datos.editar', { valores: { ok: 'si' } }), nodo('mal', 'whatsapp.avisarme', { texto: 'Falló {{error.paso}}: {{error.mensaje}}' })];
  const enl = [{ de: 'aviso', a: 'api' }, { de: 'api', a: 'bien' }, { de: 'api', a: 'mal', salida: 'error' }];
  const k = armar({ flujos: [flujo('f', pasos({}), enl)], web: caido });
  await k.motor.webhook(TOK, { texto: 'x' }); await k.motor.vuelta(); await k.motor.vuelta();
  const t = k.almacen.T.find((x) => x.paso === 'api');
  assert.equal(t.estado, 'pendiente'); assert.equal(t.correr_en - k.ahora(), 30e3, 'como antes: reintenta a los 30 s');
  const k2 = armar({ flujos: [flujo('f', pasos({ si_falla: 'error', reintentos: 0 }), enl)], web: caido });
  await k2.motor.webhook(TOK, { texto: 'x' }); await k2.correrTodo();
  assert.equal(k2.enviados().length, 1); assert.match(k2.enviados()[0].cuerpo.text, /^🤖 Falló api: api\.example\.uy respondió 503/);
  assert.ok(!k2.almacen.R.some((r) => r.nodo === 'bien'));
  assert.match(k2.almacen.R.find((r) => r.nodo === 'api').detalle.resumen, /y sigue por «Si falla»/);
  const k3 = armar({ flujos: [flujo('f', pasos({ si_falla: 'seguir', reintentos: 1 }), enl)], web: caido });
  await k3.motor.webhook(TOK, { texto: 'x' }); await k3.correrTodo();
  assert.equal(k3.llamadas.filter((l) => l.url.includes('api.example')).length, 2, 'un reintento y después sigue');
  assert.equal(k3.almacen.R.find((r) => r.nodo === 'bien').estado, 'fin');
});

test('flujo de errores: cuando un flujo falla arranca el elegido, solo si es de la misma empresa', async () => {
  const errores = { ...flujo('errores', [nodo('cuando', 'disparo.falla'), nodo('av', 'whatsapp.avisarme', { texto: '«{{error.flujo}}» falló en {{error.paso}}: {{error.mensaje}}' })], [{ de: 'cuando', a: 'av' }]), token: TOK2 };
  const malo = flujo('ventas', [nodo('aviso', 'disparo.aviso'), nodo('alto', 'detener', { motivo: 'no llegó el {{texto}}' })], [{ de: 'aviso', a: 'alto' }], { ajustes: { si_falla_flujo: 'errores' } });
  const k = armar({ flujos: [malo, errores] });
  await k.motor.webhook(TOK, { texto: 'pedido' }); await k.correrTodo();
  assert.equal(k.enviados().length, 1); assert.equal(k.enviados()[0].cuerpo.text, '🤖 «ventas» falló en alto: no llegó el pedido');
  const k2 = armar({ flujos: [malo, { ...errores, org_id: OTRA }] });
  await k2.motor.webhook(TOK, { texto: 'pedido' }); await k2.correrTodo();
  assert.equal(k2.enviados().length, 0, 'nunca el flujo de otra empresa');
});

test('pedido que espera respuesta (agentes de las apps): sin permiso contesta 401, con permiso la respuesta de la IA', async () => {
  const sesion = { 'https://base.example.uy/auth/v1/user': async (o) => (o.headers.authorization === 'Bearer bueno' ? { ok: true, status: 200, text: async () => '{"id":"u1"}' } : { ok: false, status: 401, text: async () => 'no' }) };
  const f = flujo('lumi', [nodo('pide', 'disparo.pedido'), nodo('quien', 'web.pedido', { url: 'https://base.example.uy/auth/v1/user', cabeceras: { authorization: 'Bearer {{pedido.token}}' }, guardar_en: 'yo', si_falla: 'error', reintentos: 0 }),
    nodo('no', 'webhook.responder', { estado: '401', cuerpo: '{"error":"sin sesión"}' }), nodo('ia', 'ia.pensar', { instrucciones: 'Sos Carolina.', mensaje: '{{pedido.mensaje}}' }),
    nodo('si', 'webhook.responder', { estado: '200', cuerpo: '{"respuesta": {{ia.respuesta|json}}}' })],
  [{ de: 'pide', a: 'quien' }, { de: 'quien', a: 'no', salida: 'error' }, { de: 'quien', a: 'ia' }, { de: 'ia', a: 'si' }], { modo: 'sombra' });
  const k = armar({ flujos: [f], web: sesion });
  const malo = await k.motor.webhook(TOK, { token: 'malo', mensaje: 'Hola' });
  assert.equal(malo.status, 401); assert.deepEqual(malo.cuerpo, { error: 'sin sesión' });
  const bueno = await k.motor.webhook(TOK, { token: 'bueno', mensaje: 'Hola' });
  assert.equal(bueno.status, 200); assert.deepEqual(bueno.cuerpo, { respuesta: 'Hola, te ayudo con eso.' });
  assert.equal(k.almacen.T.length, 0, 'corre en línea: no pasa por la cola');
  assert.ok(k.almacen.R.filter((r) => r.detalle?.enLinea).length >= 3, 'cada paso queda en el registro, como siempre');
});

test('probar desde un paso con datos fijados: en modo prueba, sin mandar nada', async () => {
  const f = flujo('p', [nodo('entra', 'whatsapp.entra'), nodo('c', 'calcular', { formula: 'total * 2', guardar_en: 'doble' }), nodo('m', 'whatsapp.enviar', { instancia: 'x', numero: '{{de}}', texto: 'Total {{doble}}' })],
    [{ de: 'entra', a: 'c' }, { de: 'c', a: 'm' }]);
  const k = armar({ flujos: [f] });
  await k.almacen.encolar({ flujo: 'p', org: ORG, paso: '__desde', datos: { nodo: 'c', d: { total: 21, de: '59891111111' } } });
  await k.correrTodo();
  assert.equal(k.enviados().length, 0);
  const m = k.almacen.R.find((r) => r.nodo === 'm');
  assert.equal(m.detalle.prueba, true); assert.match(m.detalle.resumen, /^Habría mandado a \+59891111111: «Total 42»/);
  assert.equal(k.almacen.T[0].estado, 'listo');
});

test('importar de n8n: todos los flujos guardados se leen, el dibujo usa solo bloques que existen y no copia claves', () => {
  const dir = new URL('../../n8n/', import.meta.url);
  for (const f of readdirSync(dir).filter((x) => x.endsWith('.json'))) {
    const r = importar(JSON.parse(readFileSync(new URL(f, dir), 'utf8')));
    assert.ok(r.filas.length > 0, f);
    for (const n of r.dibujo.nodos) assert.ok(BLOQUES_BETA[n.bloque], `${f}: ${n.bloque}`);
    for (const e of r.dibujo.enlaces) assert.ok(r.dibujo.nodos.some((n) => n.id === e.de) && r.dibujo.nodos.some((n) => n.id === e.a), `${f}: flecha suelta`);
    assert.doesNotMatch(JSON.stringify(r.dibujo), /apikey|eyJhbGci|credentials|Bearer/i, `${f}: no copia claves`);
  }
  const lic = importar(JSON.parse(readFileSync(new URL('licitaciones.json', dir), 'utf8')));
  assert.deepEqual(lic.dibujo.nodos[0].ajustes.horas, ['07:40', '09:40', '11:40', '13:40', '15:40', '17:40', '19:40']);
  assert.deepEqual(lic.dibujo.nodos[0].ajustes.dias, ['lun', 'mar', 'mié', 'jue', 'vie']);
  const tic = importar(JSON.parse(readFileSync(new URL('tickets.json', dir), 'utf8')));
  assert.equal(tic.filas.filter((x) => x.bloque === 'ia.pensar').length, 1, 'Gemini + ¿respondió? + Groq + juntar = un solo paso');
  assert.ok(!tic.filas.some((x) => x.estado === 'falta'), 'tickets: no le falta nada a Girvo');
  const correo = importar(JSON.parse(readFileSync(new URL('correo.json', dir), 'utf8')));
  assert.equal(correo.filas.find((x) => x.tipo === 'emailReadImap').bloque, 'correo.entra', 'el correo se lee con «Llega un correo»');
  assert.ok(!correo.filas.some((x) => x.estado === 'falta'), 'correo: no le falta nada a Girvo');
});
