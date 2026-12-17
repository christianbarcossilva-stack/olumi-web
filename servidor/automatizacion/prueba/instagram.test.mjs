// Pruebas de Instagram (instagram.mjs), listo para conectar: entra firmado por Meta, la verificación de la dirección, contestar con
// aprobación y la plantilla. Sin red y sin ninguna cuenta: Meta está simulada y las claves son inventadas.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHmac } from 'node:crypto';
import { crearMotor, cargarDefiniciones } from '../motor.mjs';
import { memoria } from '../almacen.mjs';
import { BLOQUES } from '../bloques.mjs';
import { firmaValida, textoMalo } from '../instagram.mjs';
import { probarConexion } from '../conexiones.mjs';

const { catalogo, plantillas } = cargarDefiniciones();
const ORG = 'org-ig', TOK = 'f'.repeat(32), SECRETO = 'secreto-de-prueba', CUENTA = '17840000000000001', PERSONA = '17841400000000099';
const ok = (j) => ({ ok: true, status: 200, text: async () => JSON.stringify(j) });
const aviso = (texto, extra = {}) => ({ object: 'instagram', entry: [{ id: CUENTA, time: 1, messaging: [{ sender: { id: PERSONA }, recipient: { id: CUENTA }, timestamp: 1, message: { mid: 'mid-' + texto.length, text: texto, ...extra } }] }] });
const firmar = (crudo, s = SECRETO) => 'sha256=' + createHmac('sha256', s).update(crudo).digest('hex');
const nodo = (id, bloque, ajustes = {}) => ({ id, bloque, nombre: id, x: 0, y: 0, ajustes });

function armar({ claves = { instagram: 'token-ig', instagram_secreto: SECRETO, groq: 'g' }, def, modo = 'real', turnos = [] } = {}) {
  let T = Date.UTC(2026, 11, 16, 14);
  const llamadas = [], ahora = () => T;
  const red = async (url, o = {}) => { llamadas.push({ url, cuerpo: o.body && JSON.parse(o.body), headers: o.headers, metodo: o.method });
    if (url.includes('graph.instagram.com') && url.includes('/me/messages')) return ok({ recipient_id: PERSONA, message_id: 'm1' });
    if (url.includes('graph.instagram.com') && url.includes('/me?')) return ok({ user_id: CUENTA, username: 'negocio_ejemplo' });
    if (url.includes('api.groq.com')) return ok(turnos.shift() || { choices: [{ message: { content: 'Sí, lo tenemos a $ 18.990.' } }], usage: {} });
    throw new Error('url inesperada ' + url); };
  const f = { id: 'fl-ig', org_id: ORG, nombre: 'Instagram', prendido: true, modo, token: TOK, ajustes: {}, definicion: def || structuredClone(plantillas['atencion-instagram']) };
  const ag = { id: 'ag-ig', org_id: ORG, nombre: 'Atención', prendido: true, config: { instrucciones: 'Contestá corto. El generador de 2200 W sale $ 18.990.', modelos: ['groq:openai/gpt-oss-120b'], herramientas: {}, memoria: { charla: 12 } } };
  f.definicion.nodos.find((n) => n.bloque === 'ia.agente') && (f.definicion.nodos.find((n) => n.bloque === 'ia.agente').ajustes.agente = 'ag-ig');
  const almacen = memoria({ ahora, flujos: [f], agentes: [ag], claves: { [ORG]: claves } });
  const motor = crearMotor({ almacen, catalogo, plantillas, ahora, red, log: () => {}, resolver: async () => ['157.240.1.1'] });
  const correrTodo = async () => { for (let i = 0; i < 400; i++) { if (!(await motor.vuelta())) { const p = almacen.T.filter((t) => t.estado === 'pendiente'); if (!p.length) return; T = Math.max(T, Math.min(...p.map((t) => t.correr_en))); } } };
  const llega = (cuerpo, firma) => { const crudo = JSON.stringify(cuerpo); return motor.webhook(TOK, cuerpo, { crudo, firma: firma ?? firmar(crudo) }); };
  return { motor, almacen, llamadas, correrTodo, llega, enviados: () => llamadas.filter((l) => l.url.includes('/me/messages')) };
}

test('instagram: el motor y el catálogo conocen los dos bloques, la plantilla usa bloques que existen y pasa por «Filtrar contactos» antes del agente', () => {
  for (const k of ['instagram.entra', 'instagram.responder']) { assert.ok(BLOQUES[k], k); assert.ok(catalogo.bloques[k], k); }
  const p = plantillas['atencion-instagram']; assert.ok(catalogo.plantillas.some((x) => x.id === 'atencion-instagram'));
  for (const n of p.nodos) assert.ok(catalogo.bloques[n.bloque], n.bloque);
  assert.ok(p.nodos.findIndex((n) => n.bloque === 'contactos.filtrar') < p.nodos.findIndex((n) => n.bloque === 'ia.agente'));
  assert.equal(p.nodos.find((n) => n.bloque === 'instagram.responder').ajustes.aprobar, true, 'cada respuesta pide aprobación');
});

test('instagram: lee el aviso de Meta (texto, quién, id del mensaje) y no toma lo que manda la propia cuenta ni otra cosa', () => {
  const b = BLOQUES['instagram.entra'];
  const d = b.disparo(aviso('¿Tienen generador?'), {}, 5);
  assert.deepEqual([d.canal, d.de, d.texto, d.msgId, d.cuenta], ['instagram', PERSONA, '¿Tienen generador?', 'mid-18', CUENTA]);
  assert.equal(b.disparo(aviso('hola', { is_echo: true }), {}, 5), null, 'lo que manda la cuenta');
  assert.equal(b.disparo({ object: 'page', entry: [] }, {}, 5), null);
  assert.equal(b.disparo({ object: 'instagram', entry: [{ id: CUENTA, messaging: [{ sender: { id: PERSONA }, read: { mid: 'x' } }] }] }, {}, 5), null, 'un «visto» no arranca nada');
  assert.match(b.disparo(aviso('', { attachments: [{ type: 'image' }] }), {}, 5).texto, /foto/);
});

test('instagram: sin firma válida de Meta (o sin el secreto cargado) no entra nada', async () => {
  assert.equal(firmaValida('{"a":1}', firmar('{"a":1}'), SECRETO), true);
  assert.equal(firmaValida('{"a":1}', firmar('{"a":2}'), SECRETO), false);
  assert.equal(firmaValida('{"a":1}', firmar('{"a":1}'), ''), false);
  let k = armar(); assert.equal((await k.llega(aviso('hola'), 'sha256=' + '0'.repeat(64))).status, 401); assert.equal(k.almacen.R.length, 0, 'ni se anota');
  k = armar({ claves: { instagram: 't' } }); assert.equal((await k.llega(aviso('hola'))).status, 401, 'sin el secreto en Conexiones');
  k = armar(); assert.equal((await k.llega(aviso('hola'))).status, 200);
});

test('instagram: Meta verifica la dirección con el token del flujo', async () => {
  const k = armar();
  assert.deepEqual(await k.motor.verificar(TOK, { 'hub.mode': 'subscribe', 'hub.verify_token': TOK, 'hub.challenge': '1158201444' }), { status: 200, texto: '1158201444' });
  assert.equal((await k.motor.verificar(TOK, { 'hub.mode': 'subscribe', 'hub.verify_token': 'otra', 'hub.challenge': '1' })).status, 403);
  assert.equal((await k.motor.verificar(TOK, { 'hub.mode': 'subscribe', 'hub.verify_token': TOK, 'hub.challenge': '<script>' })).status, 403);
});

test('instagram: la plantilla espera a que termine de escribir, contesta una vez al último y la respuesta espera aprobación; aprobada, sale por Meta con su token', async () => {
  const k = armar();
  await k.llega(aviso('Hola'));
  await k.llega({ ...aviso('¿tienen el generador de 2200?') });
  await k.correrTodo();
  assert.equal(k.llamadas.filter((l) => l.url.includes('api.groq.com')).length, 1, 'el agente piensa una sola vez');
  assert.equal(k.enviados().length, 0, 'nada sale sin aprobación');
  assert.equal(k.almacen.A.length, 1); assert.match(k.almacen.A[0].resumen, /Contestarle por Instagram/);
  // la aprobación: el motor sigue desde el paso que esperaba con «aprobado»
  const a = k.almacen.A[0];
  await k.almacen.encolar({ flujo: a.flujo_id, org: ORG, paso: a.nodo, datos: { ...a.datos, aprobado: true } });
  await k.correrTodo();
  const e = k.enviados();
  assert.equal(e.length, 1); assert.match(e[0].url, /^https:\/\/graph\.instagram\.com\/v26\.0\/me\/messages$/);
  assert.equal(e[0].headers.authorization, 'Bearer token-ig'); assert.deepEqual(e[0].cuerpo, { recipient: { id: PERSONA }, message: { text: 'Sí, lo tenemos a $ 18.990.' } });
});

test('instagram: en prueba no manda; un texto con frases de robot no sale; la conexión se prueba leyendo la cuenta', async () => {
  const def = { nodos: [nodo('entra', 'instagram.entra'), nodo('resp', 'instagram.responder', { texto: '{{texto}}', aprobar: false })], enlaces: [{ de: 'entra', a: 'resp' }] };
  let k = armar({ def, modo: 'sombra' }); await k.llega(aviso('Dale, te espero')); await k.correrTodo();
  assert.equal(k.enviados().length, 0); assert.match(k.almacen.R.at(-1).detalle.resumen, /^Habría contestado por Instagram/);
  k = armar({ def }); await k.llega(aviso('Gracias por comunicarte, a la brevedad le respondemos')); await k.correrTodo();
  assert.equal(k.enviados().length, 0); assert.match(k.almacen.R.at(-1).detalle.resumen, /no pasa el control/);
  assert.equal(textoMalo('Sale $ 18.990 y hay 6. ¿Te lo reservo?'), false);
  const p = { http: async (url, o) => (assert.equal(o.headers.authorization, 'Bearer tk'), { username: 'negocio_ejemplo' }) };
  assert.deepEqual(await probarConexion({ clave: () => 'tk', p }, 'instagram'), { ok: true, detalle: 'Cuenta @negocio_ejemplo' });
});
