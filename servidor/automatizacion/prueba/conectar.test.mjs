// Motor 0.7: MCP en los dos sentidos, cuentas de Google y Microsoft, copiloto y costo por mensaje. Sin red: todo simulado.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { crearMotor, cargarDefiniciones } from '../motor.mjs';
import { memoria } from '../almacen.mjs';
import { atenderMCP, clienteMCP, nombreHerramienta, NUEVA } from '../mcp.mjs';
import { revisar, manual } from '../copiloto.mjs';
import { pista } from '../conexiones.mjs';

const { catalogo, plantillas } = cargarDefiniciones(), ORG = 'org-a', OTRA = 'org-b', T0 = Date.UTC(2026, 11, 22, 18, 0);
const nodo = (id, bloque, ajustes = {}) => ({ id, bloque, nombre: id, x: 0, y: 0, ajustes });
const cable = (de, a, salida) => ({ de, a, ...(salida ? { salida } : {}) });
const flujo = (id, nodos, enlaces, extra = {}) => ({ id, org_id: ORG, nombre: id, prendido: true, modo: 'real', token: id.padEnd(32, '0').slice(0, 32), ajustes: {}, definicion: { nodos, enlaces }, ...extra });
const ok = (j, status = 200, h = {}) => ({ ok: status < 400, status, headers: { get: (k) => h[k.toLowerCase()] ?? null }, text: async () => (typeof j === 'string' ? j : JSON.stringify(j)) });
function armar({ flujos = [], web = {}, claves = {}, agentes = [], apps = {}, modulos = [], ip = '93.184.216.34' } = {}) {
  const T = { v: T0 }, llamadas = [], almacen = memoria({ ahora: () => T.v, flujos, claves, agentes, apps, modulos });
  const red = async (url, o = {}) => { let c = o.body; try { c = JSON.parse(o.body); } catch { /* texto */ } llamadas.push({ url, cuerpo: c, headers: o.headers, metodo: o.method }); for (const [k, f] of Object.entries(web)) if (url.includes(k)) return f(c, o, llamadas); throw new Error('url inesperada ' + url); };
  const motor = crearMotor({ almacen, catalogo, plantillas, ahora: () => T.v, red, log: () => {}, resolver: async () => [ip] });
  const todo = async () => { for (let i = 0; i < 60; i++) { const n = await motor.vuelta(); await motor.fondo(); if (!n) { const p = almacen.T.filter((t) => t.estado === 'pendiente'); if (!p.length) return; T.v = Math.max(T.v, ...p.map((t) => +new Date(t.correr_en))); } } };
  return { motor, almacen, llamadas, todo, T };
}
const aviso = (f, d) => ({ flujo: f, org: ORG, paso: 'b', datos: { corrida: 'c', d } });

// ── MCP: Girvo como servidor ──
const meta = { 'io.modelcontextprotocol/protocolVersion': NUEVA, 'io.modelcontextprotocol/clientInfo': { name: 'x', version: '1' }, 'io.modelcontextprotocol/clientCapabilities': {} };
const cab = (method, name) => ({ 'mcp-protocol-version': NUEVA, 'mcp-method': method, ...(name ? { 'mcp-name': name } : {}) });
const DEF = { nombre: 'Consultar Stock', titulo: 'Stock', descripcion: 'Dice cuánto hay', parametros: { producto: 'Nombre del producto', '__proto__x y': 'no' } };

test('MCP servidor: norma nueva (suelta) — descubrir, listar y llamar', async () => {
  const d = await atenderMCP({ jsonrpc: '2.0', id: 'a', method: 'server/discover', params: { _meta: meta } }, cab('server/discover'), DEF, null, '1');
  assert.equal(d.status, 200); assert.equal(d.cuerpo.result.resultType, 'complete'); assert.ok(d.cuerpo.result.supportedVersions.includes(NUEVA));
  const l = (await atenderMCP({ jsonrpc: '2.0', id: 1, method: 'tools/list', params: { _meta: meta } }, cab('tools/list'), DEF, null, '1')).cuerpo.result;
  assert.equal(l.tools[0].name, 'consultar_stock'); assert.deepEqual(Object.keys(l.tools[0].inputSchema.properties), ['producto']); assert.equal(l.cacheScope, 'private'); assert.ok(l.ttlMs > 0);
  const c = await atenderMCP({ jsonrpc: '2.0', id: 2, method: 'tools/call', params: { name: 'consultar_stock', arguments: { producto: 'cámara', otro: 'x' }, _meta: meta } }, cab('tools/call', 'consultar_stock'), DEF, async (a) => ({ texto: JSON.stringify(a) }), '1');
  assert.equal(c.cuerpo.result.content[0].text, '{"producto":"cámara"}');
});
test('MCP servidor: cabeceras que no coinciden, versión desconocida, método desconocido y pedido roto', async () => {
  const p = (method, h, params = { _meta: meta }) => atenderMCP({ jsonrpc: '2.0', id: 1, method, params }, h, DEF, async () => ({ texto: '' }), '1');
  assert.equal((await p('tools/list', cab('tools/call'))).cuerpo.error.code, -32020);
  assert.equal((await p('tools/call', cab('tools/call', 'otra'), { name: 'consultar_stock', _meta: meta })).cuerpo.error.code, -32020);
  assert.equal((await p('tools/call', cab('tools/call', '=?base64?' + Buffer.from('consultar_stock').toString('base64') + '?='), { name: 'consultar_stock', _meta: meta })).status, 200);
  const v = await p('tools/list', { 'mcp-protocol-version': '2030-01-01', 'mcp-method': 'tools/list' }, { _meta: { ...meta, 'io.modelcontextprotocol/protocolVersion': '2030-01-01' } });
  assert.equal(v.status, 400); assert.equal(v.cuerpo.error.code, -32022); assert.ok(v.cuerpo.error.data.supported.length);
  assert.equal((await p('cosas/raras', cab('cosas/raras'))).status, 404);
  assert.equal((await atenderMCP([], {}, DEF)).status, 400);
});
test('MCP servidor: las IA con la norma de 2025 (initialize, aviso, listar)', async () => {
  const i = await atenderMCP({ jsonrpc: '2.0', id: 0, method: 'initialize', params: { protocolVersion: '2025-06-18', capabilities: {} } }, {}, DEF, null, '1');
  assert.equal(i.cuerpo.result.protocolVersion, '2025-06-18'); assert.equal(i.cuerpo.result.serverInfo.name, 'Girvo');
  assert.deepEqual(await atenderMCP({ jsonrpc: '2.0', method: 'notifications/initialized' }, {}, DEF, null, '1'), { status: 202 });
  const l = await atenderMCP({ jsonrpc: '2.0', id: 1, method: 'tools/list' }, { 'mcp-protocol-version': '2025-06-18' }, DEF, null, '1');
  assert.equal(l.cuerpo.result.tools.length, 1); assert.equal(l.cuerpo.result.resultType, undefined);
  assert.equal(nombreHerramienta('¿Hay Señal?'), 'hay_senal');
});
test('MCP: un flujo «Lo llama una IA» corre y contesta; si falla no cuenta el motivo; apagado o en prueba no actúa', async () => {
  const f = flujo('mcp1', [nodo('a', 'disparo.mcp', { nombre: 'saludar', descripcion: 'saluda', parametros: { nombre: 'a quién' } }), nodo('b', 'webhook.responder', { cuerpo: 'Hola {{nombre}}' })], [cable('a', 'b')]);
  const g = flujo('mcp2', [nodo('a', 'disparo.mcp', { nombre: 'romper' }), nodo('b', 'detener', { motivo: 'clave interna 123' })], [cable('a', 'b')]);
  const h = flujo('mcp3', [nodo('a', 'disparo.mcp', { nombre: 'mandar', parametros: { x: 'x' } }), nodo('b', 'web.pedido', { metodo: 'POST', url: 'https://ejemplo.com/x', cuerpo: '{{x}}' }), nodo('c', 'webhook.responder', { cuerpo: 'ok' })], [cable('a', 'b'), cable('b', 'c')], { modo: 'sombra' });
  const { motor, almacen, llamadas } = armar({ flujos: [f, g, h], claves: { [ORG]: {} } });
  const pedir = (t, name, args) => motor.webhook(t.token, { jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name, arguments: args, _meta: meta } }, { todas: cab('tools/call', name) });
  assert.equal((await pedir(f, 'saludar', { nombre: 'Ana' })).cuerpo.result.content[0].text, 'Hola Ana');
  const mal = (await pedir(g, 'romper', {})).cuerpo.result; assert.equal(mal.isError, true); assert.doesNotMatch(JSON.stringify(mal), /123/);
  assert.ok(almacen.R.some((r) => /123/.test(r.detalle.error || '')));
  assert.equal((await pedir(h, 'mandar', { x: 'hola' })).cuerpo.result.content[0].text, 'ok'); assert.equal(llamadas.length, 0);
  f.prendido = false; assert.equal((await pedir(f, 'saludar', {})).status, 404);
});

// ── MCP: Girvo como cliente ──
const HERR = [{ name: 'buscar', description: 'Busca', inputSchema: { type: 'object', required: ['q'], properties: { q: { type: 'string', 'x-mcp-header': 'Region' }, filtro: { type: 'object', properties: { n: { type: 'integer' } } } } } }];
const moderno = (m, o) => { if (m.method === 'tools/list') return ok({ jsonrpc: '2.0', id: m.id, result: { resultType: 'complete', tools: HERR } });
  assert.equal(o.headers['mcp-method'], m.method); assert.equal(m.params._meta['io.modelcontextprotocol/protocolVersion'], NUEVA);
  return ok(`event: message\ndata: {"jsonrpc":"2.0","method":"notifications/progress","params":{}}\n\nevent: message\ndata: ${JSON.stringify({ jsonrpc: '2.0', id: m.id, result: { resultType: 'complete', content: [{ type: 'text', text: '{"hay":3}' }] } })}\n\n`); };
function antiguo() { const pasos = []; const f = (m, o) => { pasos.push(m.method);
  if (m.method === 'initialize') return ok({ jsonrpc: '2.0', id: m.id, result: { protocolVersion: '2025-06-18', capabilities: {} } }, 200, { 'mcp-session-id': 's1' });
  if (o.headers['mcp-session-id'] !== 's1') return ok('Bad Request: no session', 400);
  if (m.method.startsWith('notifications/')) return ok('', 202);
  assert.equal(o.headers['mcp-protocol-version'], '2025-06-18'); assert.equal(m.params._meta, undefined);
  return ok({ jsonrpc: '2.0', id: m.id, result: m.method === 'tools/list' ? { tools: HERR } : { content: [{ type: 'text', text: 'hola' }] } }); }; f.pasos = pasos; return f; }

test('MCP cliente: servidor nuevo (con eventos y x-mcp-header) y servidor de 2025 (con saludo y sesión)', async () => {
  const A = armar({ web: { 'nuevo.com': moderno } }), pedir = (f) => async (url, o) => { const r = f(JSON.parse(o.body), o); return { status: r.status, headers: r.headers, texto: await r.text() }; };
  let cabs; const c = clienteMCP({ url: 'https://nuevo.com/mcp', clave: 'k', pedir: (u, o) => { cabs = o.headers; return pedir(moderno)(u, o); } }), [h] = await c.herramientas();
  assert.deepEqual(await c.usar('buscar', { q: 'ñandú' }, h.esquema), { hay: 3 });
  assert.equal(cabs['mcp-param-region'], '=?base64?' + Buffer.from('ñandú').toString('base64') + '?='); assert.equal(cabs.authorization, 'Bearer k'); assert.equal(cabs['mcp-name'], 'buscar');
  const v = antiguo(), c2 = clienteMCP({ url: 'https://viejo.com/mcp', pedir: pedir(v) });
  assert.equal((await c2.herramientas())[0].nombre, 'buscar'); assert.equal(await c2.usar('buscar', { q: 'x' }), 'hola');
  assert.deepEqual(v.pasos, ['tools/list', 'initialize', 'notifications/initialized', 'tools/list', 'tools/call']); assert.ok(A);
});
test('MCP cliente: página que no es un MCP, clave rechazada y error de la herramienta', async () => {
  const con = (f) => clienteMCP({ url: 'https://x.com/mcp', pedir: async (u, o) => { const r = f(JSON.parse(o.body)); return { status: r.status, headers: r.headers, texto: await r.text() }; } });
  await assert.rejects(con(() => ok('<html>hola</html>')).herramientas(), (e) => /no contestó como un servidor MCP/.test(e.message) && /termina|MCP/.test(pista(e.message)));
  let n = 0; await assert.rejects(con(() => { n++; return ok('no', 401); }).herramientas(), /respondió 401/); assert.equal(n, 1);
  await assert.rejects(con((m) => ok({ jsonrpc: '2.0', id: m.id, result: { isError: true, content: [{ type: 'text', text: 'sin saldo' }] } })).usar('a'), /sin saldo/);
});
test('MCP: el paso «Usar un MCP» en real, en prueba, y nunca a una dirección interna', async () => {
  const f = (modo, x = {}) => flujo('u' + modo, [nodo('a', 'disparo.aviso'), nodo('b', 'mcp.usar', { url: 'https://nuevo.com/mcp', herramienta: 'buscar', datos: { q: '{{aviso.t}}' }, ...x })], [cable('a', 'b')], { modo });
  const R = armar({ flujos: [f('real'), f('sombra')], web: { 'nuevo.com': moderno }, claves: { [ORG]: {} } });
  await R.almacen.encolar(aviso('ureal', { aviso: { t: 'x' } })); await R.todo();
  assert.deepEqual(R.almacen.R.at(-1).detalle.datos.mcp, { hay: 3 });
  const n = R.llamadas.length; await R.almacen.encolar(aviso('usombra', { aviso: { t: 'x' } })); await R.todo();
  assert.equal(R.llamadas.length, n); assert.match(R.almacen.R.at(-1).detalle.resumen, /Habría usado/);
  const I = armar({ flujos: [f('real')], web: { 'nuevo.com': moderno }, claves: { [ORG]: {} }, ip: '10.0.0.5' });
  await I.almacen.encolar(aviso('ureal', { aviso: {} })); await I.todo(); assert.equal(I.llamadas.length, 0); assert.match(I.almacen.R.at(-1).detalle.error, /direcciones internas/);
});

// ── Agente con MCP y costo ──
const agente = (mcp, extra = {}) => ({ id: 'ag1', org_id: ORG, nombre: 'Ana', prendido: true, config: { modelos: ['claude:claude-haiku-5-5'], instrucciones: 'x', herramientas: {}, mcp, ...extra } });
const claude = (pasos) => { let i = 0; return () => ok({ content: pasos[Math.min(i++, pasos.length - 1)], usage: { input_tokens: 1000, output_tokens: 100 } }); };
const FA = (modo = 'real') => flujo('fa', [nodo('a', 'disparo.aviso'), nodo('b', 'ia.agente', { agente: 'ag1', mensaje: 'hay camaras?', contacto: '59899000111' })], [cable('a', 'b')], { modo });
test('agente: usa una herramienta MCP que solo lee; queda el costo con el agente y las fichas', async () => {
  const web = { 'nuevo.com': moderno, 'api.anthropic.com': claude([[{ type: 'tool_use', id: 't1', name: 'mcp1_buscar', input: { q: 'camara', filtro: { n: 2 } } }], [{ type: 'text', text: 'Hay 3.' }]]) };
  const R = armar({ flujos: [FA()], agentes: [agente([{ on: true, nombre: 'Stock', url: 'https://nuevo.com/mcp', solo_lee: true }])], web, claves: { [ORG]: { anthropic: 'k' } } });
  await R.almacen.encolar(aviso('fa', {})); await R.todo(); const r = R.almacen.R.at(-1);
  assert.match(r.detalle.resumen, /Contestó: «Hay 3/); assert.deepEqual(r.detalle.ia, { agente: 'ag1', modelo: 'claude:claude-haiku-5-5', fichas: [2000, 200] }); assert.ok(Math.abs(r.gasto_usd - 0.003) < 1e-9);
  assert.deepEqual(R.llamadas.find((l) => l.cuerpo?.method === 'tools/call').cuerpo.params.arguments, { q: 'camara', filtro: { n: 2 } });
});
test('agente: una herramienta MCP que actúa espera aprobación, y si el servidor está caído el agente contesta igual', async () => {
  const uso = [[{ type: 'tool_use', id: 't1', name: 'mcp1_buscar', input: { q: 'x' } }], [{ type: 'text', text: 'Listo.' }]];
  const R = armar({ flujos: [FA()], agentes: [agente([{ on: true, nombre: 'S', url: 'https://nuevo.com/mcp' }])], web: { 'nuevo.com': moderno, 'api.anthropic.com': claude(uso) }, claves: { [ORG]: { anthropic: 'k' } } });
  await R.almacen.encolar(aviso('fa', {})); await R.todo();
  assert.equal(R.almacen.A.length, 1); assert.ok(!R.llamadas.some((l) => l.cuerpo?.method === 'tools/call'));
  const C = armar({ flujos: [FA()], agentes: [agente([{ on: true, nombre: 'Caído', url: 'https://nuevo.com/mcp' }])], web: { 'nuevo.com': () => ok('x', 503), 'api.anthropic.com': claude([[{ type: 'text', text: 'Hola.' }]]) }, claves: { [ORG]: { anthropic: 'k' } } });
  await C.almacen.encolar(aviso('fa', {})); await C.todo(); assert.match(C.almacen.R.at(-1).detalle.resumen, /Contestó/); assert.match(C.almacen.R.at(-1).detalle.usadas[0].resumen, /Caído no contestó/);
});

// ── Cuentas de Google y Microsoft ──
const APPS = { google: { id: 'app-g', secreto: 'sec' }, microsoft: { id: 'app-m', secreto: 'sec' } };
const cuenta = (p = 'google', vence = T0 + 36e5) => JSON.stringify({ oauth: p, cuenta: 'a@b.uy', acceso: 'viejo', renovar: 'r1', vence });
const planilla = 'https://docs.google.com/spreadsheets/d/1AbCdEfGhIjKlMnOpQrStUvWx/edit#gid=0', HOJA = { values: [['Nombre', 'Tel'], ['Ana', '1'], ['Luis', '2']] };
const uno = (bloque, aj, modo = 'real') => flujo('f1', [nodo('a', 'disparo.aviso'), nodo('b', bloque, aj)], [cable('a', 'b')], { modo });
test('cuentas: el código se cambia por el permiso, queda guardado y dice de quién es', async () => {
  const claves = { [ORG]: {} }, R = armar({ claves, apps: APPS, web: { 'oauth2.googleapis.com': (c) => { const q = new URLSearchParams(c); assert.equal(q.get('code'), 'cod'); assert.equal(q.get('code_verifier'), 'ver'); assert.equal(q.get('client_secret'), 'sec'); return ok({ access_token: 'at', refresh_token: 'rt', expires_in: 3599 }); }, 'openidconnect': () => ok({ email: 'yo@unitytech.uy' }) } });
  await R.almacen.encolar({ org: ORG, paso: '__cuenta', datos: { corrida: 'x', nombre: 'google', cifrado: JSON.stringify({ prov: 'google', codigo: 'cod', verificador: 'ver', vence: T0 + 1e5 }) } }); await R.todo();
  const g = JSON.parse(claves[ORG].google); assert.equal(g.renovar, 'rt'); assert.equal(g.cuenta, 'yo@unitytech.uy');
  const r = R.almacen.R.at(-1); assert.equal(r.corrida, 'x'); assert.equal(r.detalle.cuenta, 'yo@unitytech.uy'); assert.doesNotMatch(JSON.stringify(R.almacen.R), /"at"|"rt"|sec/);
});
test('cuentas: se renueva sola una vez aunque la pidan varios, y si venció solo falla el paso que la usa', async () => {
  const claves = { [ORG]: { google: cuenta('google', T0 + 1000) } }, L = [uno('hoja.leer', { planilla })];
  const R = armar({ flujos: L, claves, apps: APPS, web: { 'oauth2.googleapis.com': async () => { await new Promise((r) => setTimeout(r, 15)); return ok({ access_token: 'nuevo', expires_in: 3599 }); }, 'sheets.googleapis.com': (c, o) => { assert.equal(o.headers.authorization, 'Bearer nuevo'); return ok(HOJA); } } });
  for (let i = 0; i < 3; i++) await R.almacen.encolar(aviso('f1', {})); await R.todo();
  assert.equal(R.llamadas.filter((l) => l.url.includes('oauth2')).length, 1); assert.equal(JSON.parse(claves[ORG].google).renovar, 'r1');
  const M = armar({ flujos: [uno('hoja.leer', { planilla }), { ...uno('datos.editar', { valores: { x: '1' } }), id: 'f2', token: '2'.repeat(32) }], claves: { [ORG]: { google: cuenta('google', T0) } }, apps: APPS, web: { 'oauth2.googleapis.com': () => ok({ error: 'invalid_grant' }, 400) } });
  await M.almacen.encolar(aviso('f1', {})); await M.almacen.encolar(aviso('f2', {})); await M.todo();
  assert.match(M.almacen.R.find((r) => r.flujo_id === 'f1').detalle.pista, /Volver a entrar/); assert.equal(M.almacen.R.find((r) => r.flujo_id === 'f2').estado, 'fin');
});
test('planilla: lee con filtro, suma en la columna que toca y como texto (sin fórmulas); en prueba no escribe', async () => {
  const web = { ':append': (c, o) => ok({}), 'sheets.googleapis.com': () => ok(HOJA) }, claves = () => ({ [ORG]: { google: cuenta() } });
  const L = armar({ flujos: [uno('hoja.leer', { planilla, columna: 'Nombre', valor: 'ana' })], claves: claves(), web }); await L.almacen.encolar(aviso('f1', {})); await L.todo();
  assert.deepEqual(L.almacen.R.at(-1).detalle.datos.filas, [{ Nombre: 'Ana', Tel: '1', fila: 2 }]);
  const S = armar({ flujos: [uno('hoja.sumar', { planilla, valores: { Tel: '=1+1' } })], claves: claves(), web }); await S.almacen.encolar(aviso('f1', {})); await S.todo();
  const p = S.llamadas.find((l) => l.url.includes(':append')); assert.deepEqual(p.cuerpo.values, [['', '=1+1']]); assert.match(p.url, /valueInputOption=RAW/);
  const P = armar({ flujos: [uno('hoja.sumar', { planilla, valores: { Tel: 'x' } }, 'sombra')], claves: claves(), web }); await P.almacen.encolar(aviso('f1', {})); await P.todo(); assert.ok(!P.llamadas.some((l) => l.url.includes(':append')));
  const N = armar({ flujos: [uno('hoja.sumar', { planilla, valores: { Mail: 'x' } })], claves: claves(), web }); await N.almacen.encolar(aviso('f1', {})); await N.todo(); assert.match(N.almacen.R.at(-1).detalle.error, /no tiene la columna «Mail»/);
});
test('correo: Gmail y Outlook, sin colar encabezados, con aprobación, y rechaza lo que no es un correo', async () => {
  const web = { 'gmail.googleapis.com': () => ok({ id: '1' }), 'graph.microsoft.com': () => ok('', 202) }, claves = { [ORG]: { google: cuenta(), microsoft: cuenta('microsoft') } };
  const mandar = async (aj, modo) => { const R = armar({ flujos: [uno('correo.enviar', { para: 'ana@x.uy', asunto: 'Señal\r\nBcc: malo@x.uy', texto: 'Hola ñ', aprobar: false, ...aj }, modo)], claves: structuredClone(claves), web }); await R.almacen.encolar(aviso('f1', {})); await R.todo(); return R; };
  const g = Buffer.from((await mandar({})).llamadas[0].cuerpo.raw, 'base64url').toString('utf8'), [h, c] = g.split('\r\n\r\n');
  assert.equal(h.split('\r\n').length, 5); assert.doesNotMatch(h, /^Bcc/m); assert.equal(Buffer.from(c, 'base64').toString('utf8'), 'Hola ñ');
  assert.equal((await mandar({ conexion: 'microsoft' })).llamadas[0].cuerpo.message.toRecipients[0].emailAddress.address, 'ana@x.uy');
  const a = await mandar({ aprobar: true }); assert.equal(a.llamadas.length, 0); assert.equal(a.almacen.A.length, 1);
  assert.match((await mandar({ para: 'ana@x.uy, <x>' })).almacen.R.at(-1).detalle.error, /lista de correos válida/);
  assert.equal((await mandar({}, 'sombra')).llamadas.length, 0);
});
test('agenda: crea con hora de Uruguay (dos formas de escribir la fecha) y lee', async () => {
  const web = { 'events?sendUpdates': () => ok({ id: 'e', htmlLink: 'https://c' }), 'events?single': () => ok({ items: [{ summary: 'Visita', start: { dateTime: '2026-12-23T10:00:00-03:00' }, end: { dateTime: '2026-12-23T11:00:00-03:00' } }] }) };
  for (const cuando of ['24/12/2026 23:30', '2026-12-24 23:30']) { const R = armar({ flujos: [uno('agenda.crear', { titulo: 'Cena', cuando, minutos: 60, aprobar: false })], claves: { [ORG]: { google: cuenta() } }, web }); await R.almacen.encolar(aviso('f1', {})); await R.todo();
    assert.equal(R.llamadas[0].cuerpo.start.dateTime, '2026-12-24T23:30:00'); assert.equal(R.llamadas[0].cuerpo.end.dateTime, '2026-12-25T00:30:00'); assert.equal(R.llamadas[0].cuerpo.start.timeZone, 'America/Montevideo'); }
  const L = armar({ flujos: [uno('agenda.leer', { dias: 2 })], claves: { [ORG]: { google: cuenta() } }, web }); await L.almacen.encolar(aviso('f1', {})); await L.todo(); assert.equal(L.almacen.R.at(-1).detalle.datos.eventos[0].inicio, '2026-12-23 10:00');
  const M = armar({ flujos: [uno('agenda.crear', { titulo: 'x', cuando: 'mañana', aprobar: false })], claves: { [ORG]: { google: cuenta() } }, web }); await M.almacen.encolar(aviso('f1', {})); await M.todo(); assert.match(M.almacen.R.at(-1).detalle.error, /no es una fecha/);
});

// ── Copiloto ──
const bueno = { nodos: [{ id: 'llega', bloque: 'disparo.aviso', nombre: 'Llega', ajustes: {} }, { id: 'avisa', bloque: 'whatsapp.avisarme', nombre: 'Avisarme', ajustes: { texto: '{{aviso.t}}' } }], enlaces: [{ de: 'llega', a: 'avisa' }] };
const dice = (...R) => { let i = 0; return () => ok({ content: [{ type: 'text', text: typeof R[Math.min(i, R.length - 1)] === 'string' ? R[Math.min(i++, R.length - 1)] : JSON.stringify(R[Math.min(i++, R.length - 1)]) }], usage: { input_tokens: 5000, output_tokens: 500 } }); };
const pedir = async (web, datos = {}, claves = { [ORG]: { anthropic: 'SECRETO-1', groq: 'SECRETO-2' }, [OTRA]: { rara: 'x' } }) => { const R = armar({ claves, web, agentes: [{ ...agente([]), id: 'aj', org_id: OTRA, nombre: 'Ajeno' }] }); await R.almacen.encolar({ org: ORG, paso: '__copiloto', datos: { corrida: 'k', pedido: 'avisame', ...datos } }); await R.todo(); return { ...R, r: R.almacen.R.at(-1) }; };
test('copiloto: devuelve un dibujo ubicado, cobra el gasto y nunca manda claves ni datos de otra empresa a la IA', async () => {
  const { r, llamadas } = await pedir({ 'api.anthropic.com': dice({ mensaje: 'Listo.', dibujo: bueno }) });
  assert.equal(r.paso, 'copiloto'); assert.equal(r.detalle.dibujo.nodos[1].x, 300); assert.ok(r.gasto_usd > 0);
  const env = JSON.stringify(llamadas[0].cuerpo); assert.doesNotMatch(env, /SECRETO|Ajeno|rara/); assert.match(env, /anthropic, groq/); assert.equal(llamadas[0].cuerpo.max_tokens, 16000);
});
test('copiloto: si propone algo que no cierra, se lo devuelve para corregir; si insiste, lo dice sin dibujo', async () => {
  const roto = { mensaje: 'x', dibujo: { nodos: [...bueno.nodos, { id: 'z', bloque: 'no.existe' }], enlaces: bueno.enlaces } };
  const a = await pedir({ 'api.anthropic.com': dice('bla bla', roto, { mensaje: 'Ahora sí', dibujo: bueno }) }); assert.equal(a.r.detalle.mensaje, 'Ahora sí'); assert.match(JSON.stringify(a.llamadas[2].cuerpo.messages), /no\.existe.*no existe/);
  const b = await pedir({ 'api.anthropic.com': dice(roto), 'api.groq.com': () => ok('x', 500) }); assert.equal(b.r.detalle.dibujo, undefined); assert.match(b.r.detalle.mensaje, /No me salió/);
  const c = await pedir({}, {}, { [ORG]: {} }); assert.match(c.r.detalle.mensaje, /cargá la clave/);
  const d = await pedir({ 'api.anthropic.com': () => ok('no', 401), 'api.groq.com': () => ok('no', 401) }); assert.equal(d.r.estado, 'error');
});
test('copiloto: revisar — respeta el lugar, lo fijado, las notas y los grupos; frena lo que no va', () => {
  const antes = { nodos: [{ id: 'llega', bloque: 'disparo.aviso', nombre: 'Llega', x: 40, y: 80, ajustes: {} }, { id: 'avisa', bloque: 'whatsapp.avisarme', nombre: 'A', x: 500, y: 90, ajustes: {}, fijado: { d: {} } }], enlaces: [{ de: 'llega', a: 'avisa' }], notas: [{ id: 'n', texto: 'hola' }], grupos: [{ id: 'g', nodos: ['avisa', 'otro'] }] };
  const r = revisar({ nodos: [...bueno.nodos, { id: 'mas', bloque: 'whatsapp.avisarme', nombre: 'Otra', ajustes: {} }], enlaces: [...bueno.enlaces, { de: 'avisa', a: 'mas' }] }, { bloques: catalogo.bloques, antes });
  assert.deepEqual(r.problemas, []); const [a, b, c] = r.dibujo.nodos; assert.deepEqual([a.x, b.x, c.x, c.y], [40, 500, 800, 90]); assert.ok(b.fijado); assert.equal(r.dibujo.notas.length, 1); assert.deepEqual(r.dibujo.grupos[0].nodos, ['avisa']);
  const mal = (p) => revisar({ nodos: bueno.nodos, enlaces: bueno.enlaces, ...p }, { bloques: catalogo.bloques }).problemas.join(' | ');
  assert.match(mal({ enlaces: [] }), /quedó suelto/); assert.match(mal({ enlaces: [{ de: 'llega', a: 'avisa', salida: 'no' }] }), /no tiene la salida/);
  assert.match(mal({ nodos: [bueno.nodos[1]], enlaces: [] }), /falta el disparador/); assert.match(mal({ nodos: [...bueno.nodos, { ...bueno.nodos[0], id: 'dos' }] }), /uno solo/);
  assert.match(mal({ nodos: [bueno.nodos[0], { ...bueno.nodos[1], ajustes: { inventado: 1 } }] }), /no tiene el ajuste/); assert.match(mal({ nodos: 'x' }), /no trae pasos/);
  assert.ok(manual(catalogo.bloques).length < 45000, 'el manual entra cómodo');
});
test('el catálogo y el motor conocen los mismos bloques', async () => {
  const { BLOQUES } = await import('../bloques.mjs'); assert.deepEqual(Object.keys(catalogo.bloques).filter((k) => !BLOQUES[k] && k !== 'juntar'), []);
});
