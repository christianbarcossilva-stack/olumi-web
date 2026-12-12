// Pruebas de los agentes: memoria, conocimiento, herramientas, respaldo de modelos, aprobaciones y tope. Sin red: los modelos están simulados.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { crearMotor, cargarDefiniciones } from '../motor.mjs';
import { memoria } from '../almacen.mjs';

const { catalogo, plantillas } = cargarDefiniciones();
const ORG = 'org-phitel', AG = 'ag-1', TOK = 'c'.repeat(32);
const CLAVES = { evolution: 'evo', entrada: 'ent', groq: 'grq', anthropic: 'ant' };
const config = (extra = {}) => ({ instrucciones: 'Sos el asistente de Phitel.', modelos: ['groq:openai/gpt-oss-120b'], tope_usd: 10, pasos: 5, memoria: { charla: 12 },
  herramientas: { olumi_consultar: { on: true }, olumi_pedido: { on: true }, conocimiento_buscar: { on: true }, memoria_anotar: { on: true }, persona_pasar: { on: true } }, ...extra });

// Un modelo simulado: cada vuelta devuelve la siguiente respuesta de la lista (texto o llamadas a herramientas).
const oa = (r) => ({ ok: true, status: 200, text: async () => JSON.stringify(r) });
const turno = (texto, llamadas = []) => ({ choices: [{ message: { content: texto, tool_calls: llamadas.map(([name, args], i) => ({ id: 'call_' + i, type: 'function', function: { name, arguments: JSON.stringify(args) } })) } }], usage: { prompt_tokens: 1000, completion_tokens: 100 } });

function armar({ turnos = [], claude = [], agentes, documentos = [], flujo, claves = CLAVES, sinGroq = false } = {}) {
  let T = Date.UTC(2026, 10, 28, 15, 0, 0);
  const ahora = () => T, llamadas = [];
  const red = async (url, o = {}) => {
    const cuerpo = o.body && typeof o.body === 'string' ? JSON.parse(o.body) : o.body;
    llamadas.push({ url, cuerpo, headers: o.headers });
    if (url.includes('api.groq.com/openai/v1/chat')) { if (sinGroq) return { ok: false, status: 503, text: async () => 'caído' }; return oa(turnos.shift() || turno('Listo.')); }
    if (url.includes('api.anthropic.com')) return oa(claude.shift() || { content: [{ type: 'text', text: 'Listo.' }], usage: { input_tokens: 1000, output_tokens: 100 } });
    if (url.includes('/functions/v1/entrada')) return cuerpo.modo === 'contexto' ? oa({ quienEs: { nombre: 'Ana', cliente: 'Galponia' } }) : oa({ ok: true, nuevo: true, ticket: 'T-0099' });
    if (url.includes('/instance/fetchInstances')) return oa([{ ownerJid: '59812345678@s.whatsapp.net' }]);
    if (url.includes('/message/sendText/')) return oa({ ok: true });
    if (url.includes('/chat/findMessages/')) return oa({ messages: { records: [] } });
    throw new Error('url inesperada ' + url);
  };
  const almacen = memoria({ ahora, agentes: agentes || [{ id: AG, org_id: ORG, nombre: 'Asistente de Christian', prendido: true, config: config() }], documentos,
    flujos: flujo ? [flujo] : [], claves: { [ORG]: claves } });
  const motor = crearMotor({ almacen, catalogo, plantillas, ahora, red, log: () => {} });
  const correrTodo = async () => { for (let i = 0; i < 60; i++) { if (!(await motor.vuelta())) { const p = almacen.T.filter((t) => t.estado === 'pendiente'); if (!p.length) return; T = Math.max(T, Math.min(...p.map((t) => t.correr_en))); } } };
  const charla = async (mensaje, contacto = 'prueba') => { await almacen.encolar({ org: ORG, agente: AG, paso: '__agente', datos: { mensaje, contacto, corrida: 'c' + almacen.T.length, prueba: true } }); await correrTodo(); return almacen.R.at(-1); };
  const modelo = () => llamadas.filter((l) => /groq.com\/openai\/v1\/chat|anthropic/.test(l.url));
  return { motor, almacen, llamadas, correrTodo, charla, modelo, avanzar: (s) => (T += s * 1000) };
}

test('charla de prueba: usa una herramienta, contesta y recuerda a la persona', async () => {
  const k = armar({ turnos: [turno('', [['memoria_anotar', { dato: 'Trabaja en Galponia, galpón 3' }]]), turno('¡Listo Ana! Ya lo tengo anotado.')] });
  const r = await k.charla('Hola, soy Ana de Galponia, galpón 3');
  assert.equal(r.estado, 'fin'); assert.equal(r.agente_id, AG); assert.equal(r.flujo_id, null);
  assert.equal(r.detalle.respuesta, '¡Listo Ana! Ya lo tengo anotado.');
  assert.deepEqual(r.detalle.usadas.map((u) => u.resumen), ['Anotó: «Trabaja en Galponia, galpón 3»']);
  const m = k.almacen.M.get(AG + '|prueba');
  assert.equal(m.hechos[0].t, 'Trabaja en Galponia, galpón 3');
  assert.deepEqual(m.charla.map((x) => x.r), ['u', 'a']);
  assert.ok(k.almacen.GA.get(AG) > 0, 'cuenta el gasto del agente');
  // la segunda vez ya sabe quién es y tiene la charla anterior
  await k.charla('¿Me recordás?');
  const pedido = k.modelo().at(-1).cuerpo;
  assert.match(pedido.messages[0].content, /## Lo que sabés de esta persona\n- Trabaja en Galponia, galpón 3/);
  assert.deepEqual(pedido.messages.slice(1).map((m) => m.role), ['user', 'assistant', 'user']);
  assert.ok(pedido.tools.some((t) => t.function.name === 'conocimiento_buscar'));
});

test('conocimiento: lo más parecido al mensaje entra solo, y también lo puede buscar', async () => {
  const k = armar({ documentos: [{ agente: AG, titulo: 'Precios 2026', texto: 'Mantenimiento de cámaras: US$ 45 por cámara por visita.' }],
    turnos: [turno('', [['conocimiento_buscar', { consulta: 'mantenimiento cámaras' }]]), turno('El mantenimiento sale US$ 45 por cámara.')] });
  const r = await k.charla('¿Cuánto sale el mantenimiento de cámaras?');
  assert.match(k.modelo()[0].cuerpo.messages[0].content, /### Precios 2026\nMantenimiento de cámaras/);
  assert.match(r.detalle.usadas[0].resumen, /Buscó «mantenimiento cámaras» en los documentos: 1 resultado/);
  assert.match(k.modelo()[1].cuerpo.messages.at(-1).content, /US\$ 45/);
});

test('respaldo de modelos: si el primero no tiene clave o se cae, usa el siguiente', async () => {
  const agentes = [{ id: AG, org_id: ORG, nombre: 'A', prendido: true, config: config({ modelos: ['claude:claude-sonnet-5-5', 'groq:openai/gpt-oss-120b'] }) }];
  const k = armar({ agentes, claves: { ...CLAVES, anthropic: undefined }, turnos: [turno('Hola!')] });
  const r = await k.charla('Hola');
  assert.equal(r.detalle.respuesta, 'Hola!'); assert.equal(r.detalle.modelo, 'groq:openai/gpt-oss-120b');
  const k2 = armar({ agentes: [{ ...agentes[0], config: config({ modelos: ['groq:openai/gpt-oss-120b', 'claude:claude-haiku-5-5'] }) }], sinGroq: true });
  assert.equal((await k2.charla('Hola')).detalle.modelo, 'claude:claude-haiku-5-5');
});

test('Claude: herramientas y resultados con el formato de Anthropic', async () => {
  const agentes = [{ id: AG, org_id: ORG, nombre: 'A', prendido: true, config: config({ modelos: ['claude:claude-sonnet-5-5'] }) }];
  const k = armar({ agentes, claude: [
    { content: [{ type: 'text', text: 'Busco.' }, { type: 'tool_use', id: 'toolu_1', name: 'olumi_consultar', input: {} }], usage: { input_tokens: 900, output_tokens: 40 } },
    { content: [{ type: 'text', text: 'Hola Ana, ¿en qué te ayudo?' }], usage: { input_tokens: 1200, output_tokens: 20 } }] });
  const r = await k.charla('Hola', '59891111111');
  assert.equal(r.detalle.respuesta, 'Hola Ana, ¿en qué te ayudo?');
  const [a, b] = k.modelo();
  assert.equal(a.headers['x-api-key'], 'ant'); assert.equal(a.cuerpo.model, 'claude-sonnet-5-5'); assert.match(a.cuerpo.system, /Sos el asistente de Phitel/);
  assert.ok(a.cuerpo.tools.every((t) => t.input_schema && /^[\w-]+$/.test(t.name)));
  assert.deepEqual(b.cuerpo.messages.map((m) => m.role), ['user', 'assistant', 'user']);
  assert.equal(b.cuerpo.messages[2].content[0].type, 'tool_result'); assert.equal(b.cuerpo.messages[2].content[0].tool_use_id, 'toolu_1');
  assert.ok(k.almacen.M.has(AG + '|prueba:59891111111'), 'la memoria de una prueba va aparte de la del cliente real');
});

test('«(no contestar)» deja la respuesta vacía, y pasado el tope no llama a la IA', async () => {
  const k = armar({ turnos: [turno('(no contestar)')] });
  assert.equal((await k.charla('ok gracias')).detalle.respuesta, '');
  const k2 = armar({ agentes: [{ id: AG, org_id: ORG, nombre: 'A', prendido: true, config: config({ tope_usd: 0 }) }] });
  const r = await k2.charla('Hola');
  assert.equal(r.detalle.respuesta, ''); assert.match(r.detalle.resumen, /tope/); assert.equal(k2.modelo().length, 0);
});

// Un flujo de WhatsApp con el agente: llega → agente → responder.
const flujo = (agente = AG, { modo = 'real', aprobarRespuesta = false, org = ORG } = {}) => ({ id: 'f1', org_id: org, nombre: 'Christian · WhatsApp', prendido: true, modo, token: TOK, ajustes: {},
  definicion: { nodos: [
    { id: 'entra', bloque: 'whatsapp.entra', nombre: 'Llega', x: 0, y: 0, ajustes: { instancia: 'christian' } },
    { id: 'ag', bloque: 'ia.agente', nombre: 'Asistente', x: 280, y: 0, ajustes: { agente, contexto: '' } },
    { id: 'resp', bloque: 'whatsapp.responder', nombre: 'Responder', x: 560, y: 0, ajustes: { texto: '{{agente.respuesta}}', respaldo: '', preguntar_falta: false, preguntar_empresa: false, aprobar: aprobarRespuesta } }],
    enlaces: [{ de: 'entra', a: 'ag' }, { de: 'ag', a: 'resp' }] } });
const llega = (k, texto) => k.motor.webhook(TOK, { event: 'messages.upsert', data: { key: { id: 'm1', remoteJid: '59891111111@s.whatsapp.net' }, pushName: 'Ana', message: { conversation: texto } } });
const aprobar = async (k, n = 0) => { const a = k.almacen.A[n]; a.estado = 'aprobada'; await k.almacen.encolar({ flujo: a.flujo_id, org: a.org_id, paso: a.nodo, datos: { ...a.datos, aprobado: a.id } }); await k.correrTodo(); };

test('aprobación: crear el pedido espera tu OK, y con el OK sigue donde estaba', async () => {
  const agentes = [{ id: AG, org_id: ORG, nombre: 'Asistente', prendido: true, config: config({ herramientas: { olumi_pedido: { on: true, aprobar: true } } }) }];
  const k = armar({ agentes, flujo: flujo(), turnos: [turno('', [['olumi_pedido', { titulo: 'Cámara caída', resumen: 'Galpón 3', tipo: 'soporte', empresa: 'Galponia' }]]), turno('Listo Ana, es el pedido T-0099.')] });
  await llega(k, 'Se cayó la cámara del galpón 3'); await k.correrTodo();
  const registros = () => k.llamadas.filter((l) => l.url.includes('/entrada') && l.cuerpo.modo === 'registrar');
  assert.equal(k.almacen.A.length, 1); assert.match(k.almacen.A[0].resumen, /quiere crear o sumar un pedido en Olumi · Cámara caída/);
  assert.equal(registros().length, 0, 'sin el OK no se crea nada');
  assert.equal(k.almacen.R.at(-1).estado, 'espera');
  await aprobar(k);
  assert.equal(registros().length, 1); assert.equal(registros()[0].cuerpo.empresa, 'Galponia');
  const enviados = k.llamadas.filter((l) => l.url.includes('/message/sendText/'));
  assert.equal(enviados.length, 1); assert.equal(enviados[0].cuerpo.text, 'Listo Ana, es el pedido T-0099.');
  assert.equal(k.modelo().length, 2, 'no vuelve a pensar lo que ya había pensado');
});

test('aprobación de la respuesta antes de mandarla; en modo prueba no se pausa', async () => {
  const k = armar({ flujo: flujo(AG, { aprobarRespuesta: true }), turnos: [turno('Hola Ana, ya lo vemos.')] });
  await llega(k, 'Hola'); await k.correrTodo();
  assert.equal(k.llamadas.filter((l) => l.url.includes('/message/sendText/')).length, 0);
  assert.equal(k.almacen.A[0].resumen, 'Mandarle un WhatsApp a Ana (+59891111111)'); assert.equal(k.almacen.A[0].detalle.texto, 'Hola Ana, ya lo vemos.');
  await aprobar(k);
  assert.equal(k.llamadas.filter((l) => l.url.includes('/message/sendText/')).length, 1);
  const s = armar({ flujo: flujo(AG, { modo: 'sombra', aprobarRespuesta: true }), turnos: [turno('Hola Ana.')] });
  await llega(s, 'Hola'); await s.correrTodo();
  assert.equal(s.almacen.A.length, 0); assert.match(s.almacen.R.at(-1).detalle.resumen, /^Habría contestado/);
});

test('un flujo no puede usar el agente de otra empresa', async () => {
  const k = armar({ flujo: flujo(AG, { org: 'otra-empresa' }), claves: CLAVES });
  await llega(k, 'Hola'); await k.correrTodo();
  const e = k.almacen.R.find((r) => r.estado === 'error');
  assert.match(e.detalle.error, /otra empresa/); assert.equal(e.detalle.final, true); assert.equal(k.modelo().length, 0);
});

test('conexiones: una clave cifrada en el navegador (WebCrypto) solo la abre el motor', async () => {
  const { llavesX, abrirV2 } = await import('../almacen.mjs');
  const { randomBytes } = await import('node:crypto');
  const llave = randomBytes(32), { priv, publica } = llavesX(llave), sub = globalThis.crypto.subtle, b64 = (b) => Buffer.from(b).toString('base64');
  // lo mismo que hace la página
  const pub = await sub.importKey('raw', Buffer.from(publica, 'base64'), { name: 'X25519' }, false, []);
  const e = await sub.generateKey({ name: 'X25519' }, true, ['deriveBits']);
  const s = await sub.deriveBits({ name: 'X25519', public: pub }, e.privateKey, 256);
  const k = await sub.deriveKey({ name: 'HKDF', hash: 'SHA-256', salt: new Uint8Array(), info: new TextEncoder().encode('girvo-clave') }, await sub.importKey('raw', s, 'HKDF', false, ['deriveKey']), { name: 'AES-GCM', length: 256 }, false, ['encrypt']);
  const iv = globalThis.crypto.getRandomValues(new Uint8Array(12)), c = await sub.encrypt({ name: 'AES-GCM', iv }, k, new TextEncoder().encode('sk-ant-secreta'));
  const cifrada = 'v2:' + b64(JSON.stringify({ e: b64(await sub.exportKey('raw', e.publicKey)), i: b64(iv), c: b64(c) }));
  assert.match(cifrada, /^v2:[A-Za-z0-9+/=]{40,4000}$/);
  assert.equal(abrirV2(cifrada, priv), 'sk-ant-secreta');
  assert.equal(llavesX(llave).publica, publica, 'la llave pública sale siempre igual de MOTOR_LLAVE');
  assert.throws(() => abrirV2(cifrada, llavesX(randomBytes(32)).priv));
});

test('«A una hora»: arranca los días y horas elegidos, una sola vez por minuto', async () => {
  const f = { id: 'fh', org_id: ORG, nombre: 'Resumen', prendido: true, modo: 'sombra', token: 'd'.repeat(32), ajustes: {}, definicion: { nodos: [
    { id: 'h', bloque: 'disparo.hora', nombre: 'Lunes a viernes 9:00', x: 0, y: 0, ajustes: { dias: ['lun', 'mar', 'mié', 'jue', 'vie'], horas: ['9:00'] } },
    { id: 'e', bloque: 'esperar', nombre: 'Esperar', x: 280, y: 0, ajustes: { minutos: 0, palabras: [] } }], enlaces: [{ de: 'h', a: 'e' }] } };
  const k = armar({ flujo: f });
  k.avanzar(-3 * 3600);                                  // 28/11/2026 15:00 UTC → 09:00 en Uruguay, sábado
  assert.equal(await k.motor.reloj(), 0, 'el sábado no');
  k.avanzar(-86400);                                     // viernes 09:00
  assert.equal(await k.motor.reloj(), 1);
  assert.equal(await k.motor.reloj(), 0, 'el mismo minuto no dispara dos veces');
  await k.correrTodo();
  assert.match(k.almacen.R[0].detalle.resumen, /Llegó la hora: 09:00/); assert.equal(k.almacen.R.at(-1).nodo, 'e');
  assert.equal(await k.motor.webhook('d'.repeat(32), { event: 'x' }).then((r) => r.tomado), false, 'no arranca por webhook');
});

test('«Llega un aviso»: arranca con lo que manda la app', async () => {
  const f = { id: 'fa', org_id: ORG, nombre: 'Alertas', prendido: true, modo: 'sombra', token: 'e'.repeat(32), ajustes: {}, definicion: { nodos: [
    { id: 'a', bloque: 'disparo.aviso', nombre: 'Aviso de Ondi', x: 0, y: 0, ajustes: {} },
    { id: 's', bloque: 'si', nombre: '¿Es urgente?', x: 280, y: 0, ajustes: { campo: 'aviso.nivel', condicion: 'es', valor: 'alto' } }], enlaces: [{ de: 'a', a: 's' }] } };
  const k = armar({ flujo: f });
  assert.equal((await k.motor.webhook('e'.repeat(32), { texto: 'Cámara 4 sin imagen', nivel: 'alto' })).tomado, true);
  await k.correrTodo();
  assert.match(k.almacen.R[0].detalle.resumen, /Llegó un aviso: «Cámara 4 sin imagen»/); assert.equal(k.almacen.R.at(-1).detalle.salida, 'si');
});

// ── Bloques para armar a mano (sin IA) y módulos propios ──
function aMano(nodos, enlaces, { modo = 'real', modulos = [], dns = { 'api.ejemplo.com': ['93.184.216.34'], 'interna.ejemplo.com': ['10.0.0.5'] } } = {}) {
  let T = Date.UTC(2026, 11, 3, 12), llamadas = [];
  const red = async (url, o = {}) => { llamadas.push({ url, o }); if (url.includes('/functions/v1/entrada')) return { ok: true, status: 200, text: async () => JSON.stringify({ ok: true, nuevo: true, ticket: 'T-0123' }) };
    return { ok: true, status: 200, text: async () => JSON.stringify({ ok: true, eco: o.body ? JSON.parse(o.body) : null }) }; };
  const flujo = { id: 'fm', org_id: ORG, nombre: 'A mano', prendido: true, modo, token: 'f'.repeat(32), ajustes: {}, definicion: { nodos: [{ id: 'av', bloque: 'disparo.aviso', nombre: 'Aviso', x: 0, y: 0, ajustes: {} }, ...nodos], enlaces: [{ de: 'av', a: nodos[0].id }, ...enlaces] } };
  const almacen = memoria({ ahora: () => T, flujos: [flujo], claves: { [ORG]: { ...CLAVES, hubspot: 'hs-123' } }, modulos });
  const motor = crearMotor({ almacen, catalogo, plantillas, ahora: () => T, red, log: () => {}, resolver: async (h) => dns[h] || [] });
  const correr = async (b) => { await motor.webhook('f'.repeat(32), b); for (let i = 0; i < 30 && (await motor.vuelta()); i++); };
  return { almacen, llamadas, correr };
}

test('a mano: poner datos, pedido web y crear el pedido en Olumi, sin IA', async () => {
  const k = aMano([
    { id: 'p', bloque: 'datos.editar', nombre: 'Datos', x: 0, y: 0, ajustes: { valores: { saludo: 'Hola {{nombre}}', __proto__x: 'no' } } },
    { id: 'w', bloque: 'web.pedido', nombre: 'API', x: 0, y: 0, ajustes: { metodo: 'POST', url: 'https://api.ejemplo.com/v1/{{aviso.id}}', cuerpo: '{"msg":{{saludo|json}}}', conexion: 'hubspot', guardar_en: 'api' } },
    { id: 'o', bloque: 'olumi.crear', nombre: 'Pedido', x: 0, y: 0, ajustes: { titulo: 'Alarma {{aviso.id}}', empresa: 'Galponia', urgente: true } }],
    [{ de: 'p', a: 'w' }, { de: 'w', a: 'o' }]);
  await k.correr({ id: 'A7', nombre: 'Ana', de: '59891111111', texto: 'Se disparó la alarma' });
  const api = k.llamadas.find((l) => l.url.startsWith('https://api.ejemplo.com'));
  assert.equal(api.url, 'https://api.ejemplo.com/v1/A7'); assert.equal(api.o.method, 'POST'); assert.equal(api.o.headers.authorization, 'Bearer hs-123'); assert.equal(api.o.redirect, 'manual');
  assert.deepEqual(JSON.parse(api.o.body), { msg: 'Hola Ana' });
  const ol = k.llamadas.find((l) => l.url.includes('/entrada')); const c = JSON.parse(ol.o.body);
  assert.equal(c.titulo, 'Alarma A7'); assert.equal(c.destino, 'ticket'); assert.equal(c.urgente, true); assert.equal(c.de, '+59891111111');
  assert.match(k.almacen.R.at(-1).detalle.resumen, /Ticket T-0123/);
  assert.deepEqual(k.almacen.R.find((r) => r.nodo === 'w').detalle.datos.api, { ok: true, eco: { msg: 'Hola Ana' } });
});

test('pedido web: nunca a direcciones internas, y en prueba solo los GET', async () => {
  for (const url of ['http://evolution:8080/x', 'https://interna.ejemplo.com/', 'http://127.0.0.1/', 'http://169.254.169.254/latest', 'file:///etc/passwd', 'https://usuario:clave@api.ejemplo.com/']) {
    const k = aMano([{ id: 'w', bloque: 'web.pedido', nombre: 'API', x: 0, y: 0, ajustes: { url } }], []);
    await k.correr({ texto: 'x' });
    const e = k.almacen.R.find((r) => r.estado === 'error');
    assert.ok(e && e.detalle.final, url); assert.equal(k.llamadas.length, 0, url);
  }
  const s = aMano([{ id: 'w', bloque: 'web.pedido', nombre: 'API', x: 0, y: 0, ajustes: { metodo: 'DELETE', url: 'https://api.ejemplo.com/x' } }], [], { modo: 'sombra' });
  await s.correr({ texto: 'x' });
  assert.equal(s.llamadas.length, 0); assert.match(s.almacen.R.at(-1).detalle.resumen, /en prueba no se manda/);
});

test('módulo propio: se arma con campos y un pedido web, y usa la clave de la empresa', async () => {
  const modulos = [{ slug: 'hubspot', titulo: 'HubSpot · crear contacto', conexion: 'hubspot', guardar_en: 'contacto', campos: [{ k: 'correo', l: 'Correo', t: 'texto', d: '{{aviso.email}}' }],
    pedido: { metodo: 'POST', url: 'https://api.ejemplo.com/crm/contacts', cabeceras: { 'x-origen': 'girvo' }, cuerpo: '{"email":{{correo|json}},"nombre":{{nombre|json}}}' } }];
  const k = aMano([{ id: 'm', bloque: 'mod.hubspot', nombre: 'Crear contacto', x: 0, y: 0, ajustes: {} }], [], { modulos });
  await k.correr({ email: 'ana@galponia.uy', nombre: 'Ana' });
  const r = k.llamadas[0];
  assert.equal(r.url, 'https://api.ejemplo.com/crm/contacts'); assert.equal(r.o.headers.authorization, 'Bearer hs-123'); assert.equal(r.o.headers['x-origen'], 'girvo');
  assert.deepEqual(JSON.parse(r.o.body), { email: 'ana@galponia.uy', nombre: 'Ana' });
  assert.match(k.almacen.R.at(-1).detalle.resumen, /HubSpot · crear contacto: respondió 200/);
});

test('mandar un WhatsApp a mano, con aprobación', async () => {
  const k = aMano([{ id: 'wa', bloque: 'whatsapp.enviar', nombre: 'Avisar', x: 0, y: 0, ajustes: { numero: '{{aviso.tel}}', texto: 'Alarma en {{aviso.sitio}}', aprobar: true } }], []);
  await k.correr({ tel: '+598 99 123 456', sitio: 'Galpón 3' });
  assert.equal(k.llamadas.length, 0); assert.equal(k.almacen.A[0].resumen, 'Mandarle un WhatsApp a +59899123456'); assert.equal(k.almacen.A[0].detalle.texto, 'Alarma en Galpón 3');
});
