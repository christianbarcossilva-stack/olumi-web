// Pruebas del sistema de gestión (tienda.mjs): catálogo con precio y stock, estado de un pedido, avisos cuando un pedido cambia
// y las herramientas del agente. Sin red: la tienda de ejemplo vive adentro y el sistema «de verdad» está simulado.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { crearMotor, cargarDefiniciones } from '../motor.mjs';
import { BLOQUES } from '../bloques.mjs';
import { tienda, producto, pedido } from '../tienda.mjs';
import { memoria } from '../almacen.mjs';

const { catalogo, plantillas } = cargarDefiniciones();
const ORG = 'org-t', TOK = 'd'.repeat(32), AG = 'ag-t';
const CLAVES = { evolution: 'evo', groq: 'grq', erp: 'clave-erp' };
const ok = (j) => ({ ok: true, status: 200, text: async () => JSON.stringify(j) });
const turno = (texto, llamadas = []) => ({ choices: [{ message: { content: texto, tool_calls: llamadas.map(([name, args], i) => ({ id: 'call_' + i, type: 'function', function: { name, arguments: JSON.stringify(args) } })) } }], usage: { prompt_tokens: 500, completion_tokens: 50 } });

function armar({ flujos = [], agentes = [], web = {}, turnos = [], T0 = Date.UTC(2026, 11, 15, 13, 5) } = {}) {
  let T = T0;
  const ahora = () => T, llamadas = [];
  const red = async (url, o = {}) => {
    let cuerpo = o.body; try { cuerpo = JSON.parse(o.body); } catch { /* texto */ }
    llamadas.push({ url, cuerpo, headers: o.headers, metodo: o.method || 'GET' });
    for (const [k, f] of Object.entries(web)) if (url.startsWith(k)) return f(url, o);
    if (url.includes('api.groq.com')) return ok(turnos.shift() || turno('Listo.'));
    if (url.includes('/instance/fetchInstances')) return ok([{ name: 'tienda', ownerJid: '59812345678@s.whatsapp.net' }]);
    if (url.includes('/message/sendText/')) return ok({ key: { id: 'enviado' } });
    throw new Error('url inesperada ' + url);
  };
  const almacen = memoria({ ahora, flujos, agentes, claves: { [ORG]: CLAVES } });
  const motor = crearMotor({ almacen, catalogo, plantillas, ahora, red, log: () => {}, resolver: async () => ['93.184.216.34'] });
  const correrTodo = async () => { for (let i = 0; i < 400; i++) { if (!(await motor.vuelta())) { const p = almacen.T.filter((t) => t.estado === 'pendiente'); if (!p.length) return; T = Math.max(T, Math.min(...p.map((t) => t.correr_en))); } } };
  return { motor, almacen, llamadas, correrTodo, avanzar: (s) => (T += s * 1000), enviados: () => llamadas.filter((l) => l.url.includes('/message/sendText/')) };
}
const ctxDe = (red, ahora = Date.UTC(2026, 11, 15, 13)) => ({ ahora: () => ahora, claveElegida: (n) => ({ erp: 'clave-erp' })[n], p: { web: async ({ url, cabeceras }) => red(url, cabeceras) } });

test('catálogo nuevo: los bloques y herramientas de la tienda tienen su ficha y las plantillas nuevas usan bloques que existen', () => {
  for (const k of ['tienda.buscar', 'tienda.pedido', 'tienda.cambios']) { assert.ok(BLOQUES[k], 'el motor conoce ' + k); assert.ok(catalogo.bloques[k], 'el catálogo tiene ' + k); }
  for (const k of ['catalogo_buscar', 'pedido_estado']) assert.ok(catalogo.agentes.herramientas[k], 'herramienta ' + k);
  for (const id of ['atencion-tienda', 'avisos-envio']) {
    const p = plantillas[id]; assert.ok(p, 'plantilla ' + id); assert.ok(catalogo.plantillas.some((x) => x.id === id));
    for (const n of p.nodos) assert.ok(catalogo.bloques[n.bloque], `${id}: ${n.bloque}`);
    for (const e of p.enlaces) assert.ok((e.salida || 'sigue') === 'sigue' || catalogo.bloques[p.nodos.find((n) => n.id === e.de).bloque].salidas.includes(e.salida), `${id}: salida ${e.salida}`);
  }
  const ag = catalogo.agentes.plantillas.find((p) => p.id === 'atencion');
  assert.ok(ag.config.herramientas.catalogo_buscar.on && ag.config.herramientas.persona_pasar.on);
});

test('tienda de ejemplo: encuentra por palabras sueltas, con precio, stock y cuándo llega lo que no hay', async () => {
  const t = tienda(ctxDe(), {});
  const g = await t.buscar('¿Tienen generador de 2200?');
  assert.equal(g[0].sku, 'GE-2200'); assert.equal(g[0].precio, 18990); assert.equal(g[0].hay, true);
  const c = await t.buscar('carpas de techo');
  assert.deepEqual(c.map((p) => p.sku).slice(0, 2).sort(), ['CT-2', 'CT-4']);
  assert.equal(c.find((p) => p.sku === 'CT-4').hay, false); assert.equal(c.find((p) => p.sku === 'CT-4').llega, 'en enero');
  assert.deepEqual(await t.buscar('hola, buen día'), [], 'un saludo no trae productos');
  const p = await t.pedido('10422'); assert.equal(p.numero, '10422'); assert.ok(p.estado && p.telefono);
  assert.equal(await t.pedido('99999'), null);
});

test('sistema de la empresa: solo GET, con su clave, y entiende los nombres de campo de otros sistemas', async () => {
  const pedidos = [];
  const red = async (url, cab) => {
    pedidos.push({ url, cab });
    if (url.includes('/productos')) return { estado: 200, datos: { productos: [{ default_code: 'X1', name: 'Taladro', list_price: '2.490', qty_available: 0, currency: 'U$S' }, { sku: 'X2', title: 'Amoladora', price: 3100, stock_quantity: 4 }] } };
    if (url.includes('/pedidos/')) return { estado: 200, datos: { DocNum: 77, status: 'Enviado', customer: { name: 'Ana Gómez', phone: '+598 99 000 222' }, tracking_number: 'T-1' } };
    return { estado: 404, datos: null };
  };
  const t = tienda(ctxDe(red), { fuente: 'api', url: 'https://erp.ejemplo.uy/api/', conexion: 'erp' });
  const L = await t.buscar('taladro', 3);
  assert.equal(pedidos[0].url, 'https://erp.ejemplo.uy/api/productos?buscar=taladro&limite=3');
  assert.equal(pedidos[0].cab.authorization, 'Bearer clave-erp');
  assert.deepEqual(L[0], { sku: 'X1', nombre: 'Taladro', precio: 2490, moneda: 'USD', stock: 0, hay: false });
  assert.deepEqual([L[1].sku, L[1].precio, L[1].stock, L[1].moneda], ['X2', 3100, 4, 'UYU']);
  const p = await t.pedido('77');
  assert.deepEqual([p.numero, p.estado, p.cliente, p.nombre, p.telefono, p.seguimiento], ['77', 'enviado', 'Ana Gómez', 'Ana', '59899000222', 'T-1']);
  await assert.rejects(tienda(ctxDe(red), { fuente: 'api', url: 'http://erp.ejemplo.uy' }).buscar('x'), /https/);
  await assert.rejects(tienda(ctxDe(red), { fuente: 'api', url: 'https://erp.ejemplo.uy' }).pedidos(''), /contestó 404/);
  assert.equal(producto({ nombre: 'A', precio: 'US$ 1.200,50' }).precio, 1200.5);
  assert.equal(pedido({ id: 5, state: 'Listo para retirar' }).estado, 'listo para retirar');
});

const AVISOS = (modo, aprobar = false) => {
  const p = structuredClone(plantillas['avisos-envio']);
  for (const n of p.nodos) if (n.bloque === 'whatsapp.enviar') n.ajustes.aprobar = aprobar;
  return { id: 'avisos', org_id: ORG, nombre: 'Avisos', prendido: true, modo, token: TOK, ajustes: {}, definicion: p };
};

test('avisos de envío: la primera vuelta solo anota; después le escribe a cada cliente cuyo pedido salió o está para retirar', async () => {
  const k = armar({ flujos: [AVISOS('real')] });
  await k.motor.reloj(); await k.correrTodo();
  assert.equal(k.enviados().length, 0, 'la primera vez no avisa a nadie');
  const primera = k.almacen.R.find((r) => r.paso === 'tienda.cambios');
  assert.match(primera.detalle.resumen, /Primera vuelta: anotó 5 pedidos/);
  // dos horas después los pedidos de ejemplo cambiaron de estado
  k.avanzar(2 * 3600); await k.motor.reloj(); await k.correrTodo();
  const env = k.enviados();
  assert.ok(env.length >= 1, 'avisó al menos a uno');
  for (const e of env) {
    assert.match(e.cuerpo.number, /^5989900010\d$/, 'solo a los teléfonos de los pedidos');
    assert.match(e.cuerpo.text, /tu pedido 1042\d ya (salió con Envíos Rápidos\. Lo podés seguir acá: https:\/\/envios\.ejemplo\.uy|está listo para retirar)/);
  }
  const cambio = k.almacen.R.filter((r) => r.paso === 'tienda.cambios').at(-1);
  assert.match(cambio.detalle.resumen, /→ (enviado|listo para retirar)/);
});

test('avisos de envío en prueba: no le manda nada a nadie, queda anotado qué habría mandado', async () => {
  const k = armar({ flujos: [AVISOS('sombra')] });
  await k.motor.reloj(); await k.correrTodo(); k.avanzar(2 * 3600); await k.motor.reloj(); await k.correrTodo();
  assert.equal(k.enviados().length, 0);
  assert.ok(k.almacen.R.some((r) => r.paso === 'whatsapp.enviar' && /Habría mandado/.test(r.detalle.resumen)));
});

test('agente de atención: busca el precio en el catálogo y no da datos de un pedido ajeno', async () => {
  const pl = catalogo.agentes.plantillas.find((p) => p.id === 'atencion');
  const k = armar({ agentes: [{ id: AG, org_id: ORG, nombre: 'Atención', prendido: true, config: { ...structuredClone(pl.config), modelos: ['groq:openai/gpt-oss-120b'] } }],
    turnos: [turno('', [['catalogo_buscar', { buscar: 'generador 2200' }]]), turno('Sí, el generador de 2200 W sale $ 18.990 y hay 6.'),
      turno('', [['pedido_estado', { numero: '10422' }]]), turno('Tu pedido está en camino.')] });
  const charla = async (mensaje, contacto) => { await k.almacen.encolar({ org: ORG, agente: AG, paso: '__agente', datos: { mensaje, contacto, corrida: 'c' + k.almacen.T.length, prueba: true } }); await k.correrTodo(); return k.almacen.R.at(-1); };
  const r = await charla('¿Tienen generador de 2200?', '59891234567');
  assert.equal(r.detalle.respuesta, 'Sí, el generador de 2200 W sale $ 18.990 y hay 6.');
  assert.deepEqual(r.detalle.usadas.map((u) => u.resumen), ['Buscó «generador 2200» en el catálogo: 2 productos']);
  const modelo = k.llamadas.filter((l) => l.url.includes('groq'));
  assert.match(modelo[0].cuerpo.messages[0].content, /buscalo con catalogo_buscar/);
  assert.match(JSON.stringify(modelo[1].cuerpo.messages.at(-1)), /18990/, 'el modelo recibe el precio real');
  await charla('¿Cómo va el pedido 10422?', '59891234567');
  const visto = JSON.parse(k.llamadas.filter((l) => l.url.includes('groq')).at(-1).cuerpo.messages.at(-1).content);
  assert.deepEqual(Object.keys(visto).sort(), ['estado', 'nota', 'numero'], 'a otro número solo le dice el estado');
});
