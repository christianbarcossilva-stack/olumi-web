// Pruebas de «Juntar»: los caminos de «Para cada uno» se juntan y el flujo sigue una sola vez con la lista (lo que le faltaba a Girvo para
// dejar n8n). Con la cola (varios a la vez, por empresa), en línea (pedido que espera respuesta), anidados, con elementos que se cortan y con
// la espera vencida. Y que un flujo sin «Juntar» siga exactamente igual que antes. Sin red.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { crearMotor, cargarDefiniciones } from '../motor.mjs';
import { memoria } from '../almacen.mjs';
import { BLOQUES } from '../bloques.mjs';

const { catalogo, plantillas } = cargarDefiniciones();
const ORG = 'org-j', DUENO = '59812345678';
const nodo = (id, bloque, ajustes = {}) => ({ id, bloque, nombre: id, x: 0, y: 0, ajustes });
const e = (de, a, salida) => ({ de, a, ...(salida ? { salida } : {}) });
const flujo = (nodos, enlaces, extra = {}) => ({ id: 'fl-j', org_id: ORG, nombre: 'Juntar', prendido: true, modo: 'real', token: 'e'.repeat(32), ajustes: {}, definicion: { nodos, enlaces }, ...extra });
const ok = (j) => ({ ok: true, status: 200, text: async () => JSON.stringify(j) });

function armar(f, T0 = Date.UTC(2026, 11, 16, 13)) {
  let T = T0;
  const ahora = () => T, llamadas = [];
  const red = async (url, o = {}) => {
    llamadas.push({ url, cuerpo: JSON.parse(o.body || 'null') });
    if (url.includes('/instance/fetchInstances')) return ok([{ name: 'christian', connectionStatus: 'open', ownerJid: DUENO + '@s.whatsapp.net' }]);
    if (url.includes('/message/sendText/')) return ok({ key: { id: 'x' } });
    throw new Error('url inesperada ' + url);
  };
  const almacen = memoria({ ahora, flujos: [f], claves: { [ORG]: { evolution: 'evo' } } });
  const motor = crearMotor({ almacen, catalogo, plantillas, ahora, red, log: () => {}, resolver: async () => ['93.184.216.34'] });
  const correrTodo = async (hasta = Infinity) => { for (let i = 0; i < 800; i++) { if (!(await motor.vuelta())) { const p = almacen.T.filter((t) => t.estado === 'pendiente'); if (!p.length) return; const sig = Math.min(...p.map((t) => t.correr_en)); if (sig > hasta) return; T = Math.max(T, sig); } } };
  const avisos = () => llamadas.filter((l) => l.url.includes('/message/sendText/')).map((l) => l.cuerpo.text);
  return { motor, almacen, correrTodo, avisos, ahora, resumenes: (paso) => almacen.R.filter((r) => r.nodo === paso).map((r) => r.detalle?.resumen) };
}
const AVISO = nodo('aviso', 'disparo.aviso'), CADA = (lista = 'aviso.items', como = 'n') => nodo('cada', 'para.cada', { lista, como });
const DOBLE = nodo('doble', 'calcular', { formula: 'n * 2', guardar_en: 'doble' }), AVISAR = nodo('avisar', 'whatsapp.avisarme', { texto: 'Total: {{juntos}} ({{juntos_cuantos}}, faltaron {{juntos_faltaron}})', instancia: 'christian' });

test('juntar: el motor y el catálogo lo conocen; «Para cada uno» reparte', () => {
  assert.ok(BLOQUES.juntar && catalogo.bloques.juntar); assert.equal(BLOQUES['para.cada'].reparte, true);
  assert.deepEqual(catalogo.bloques.juntar.campos.map((c) => c.k), ['tomar', 'guardar_en', 'esperar_max']);
});

test('juntar: sin «Juntar» todo sigue igual que antes (una corrida por elemento y nada guardado de más)', async () => {
  const k = armar(flujo([AVISO, CADA(), DOBLE, nodo('avisar', 'whatsapp.avisarme', { texto: 'Uno: {{doble}}' })], [e('aviso', 'cada'), e('cada', 'doble'), e('doble', 'avisar')]));
  await k.motor.webhook('e'.repeat(32), { items: [1, 2, 3] });
  await k.correrTodo();
  assert.deepEqual(k.avisos().sort(), ['🤖 Uno: 2', '🤖 Uno: 4', '🤖 Uno: 6']);
  assert.deepEqual(await k.almacen.leerPrefijo('fl-j', 'j:'), []);
  assert.ok(!k.almacen.T.some((t) => t.paso === '__juntar'));
});

test('juntar: con la cola (tres a la vez), espera a todos y sigue UNA vez con la lista en orden; no queda nada guardado', async () => {
  const k = armar(flujo([AVISO, CADA(), DOBLE, nodo('junta', 'juntar', { tomar: 'doble' }), AVISAR], [e('aviso', 'cada'), e('cada', 'doble'), e('doble', 'junta'), e('junta', 'avisar')]));
  await k.motor.webhook('e'.repeat(32), { items: [1, 2, 3, 4, 5, 6, 7] });
  await k.correrTodo(k.ahora() + 60e3);
  assert.deepEqual(k.avisos(), ['🤖 Total: [2,4,6,8,10,12,14] (7, faltaron 0)']);
  assert.ok(k.resumenes('junta').includes('Juntó 7 de 7'));
  assert.equal(k.resumenes('junta').filter((r) => /^Llegó el \d de 7/.test(r)).length, 6, 'los otros seis quedan anotados');
  assert.deepEqual(await k.almacen.leerPrefijo('fl-j', 'j:'), []);
  await k.correrTodo();                                            // el vencimiento llega después y no hace nada
  assert.equal(k.avisos().length, 1);
});

test('juntar: sin «Qué juntar», cada uno trae lo que sumó; los que se cortan en el camino no se esperan', async () => {
  const k = armar(flujo([AVISO, CADA(), nodo('dos', 'si', { campo: 'n', condicion: 'es', valor: '2' }), DOBLE, nodo('junta', 'juntar'), nodo('avisar', 'whatsapp.avisarme', { texto: '{{juntos|json}} {{juntos_faltaron}}' })],
    [e('aviso', 'cada'), e('cada', 'dos'), e('dos', 'doble', 'no'), e('doble', 'junta'), e('junta', 'avisar')]));
  await k.motor.webhook('e'.repeat(32), { items: [1, 2, 3] });
  await k.correrTodo(k.ahora() + 60e3);                           // sin esperar los 15 minutos
  assert.deepEqual(k.avisos(), ['🤖 [{"n":1,"doble":2},{"n":3,"doble":6}] 1']);
  assert.ok(k.resumenes('junta').includes('Juntó 2 de 3 (1 se cortó en el camino)'));
});

test('juntar: si uno tarda más que «Esperar como mucho», sigue con los que llegaron; el que llega tarde no arranca otra vez', async () => {
  const k = armar(flujo([AVISO, CADA(), nodo('dos', 'si', { campo: 'n', condicion: 'es', valor: '2' }), nodo('lento', 'esperar', { minutos: 30 }), DOBLE, nodo('junta', 'juntar', { tomar: 'doble', esperar_max: 10 }), AVISAR],
    [e('aviso', 'cada'), e('cada', 'dos'), e('dos', 'lento', 'si'), e('dos', 'doble', 'no'), e('lento', 'doble'), e('doble', 'junta'), e('junta', 'avisar')]));
  const t0 = k.ahora();
  await k.motor.webhook('e'.repeat(32), { items: [1, 2, 3] });
  await k.correrTodo(t0 + 11 * 60e3);
  assert.deepEqual(k.avisos(), ['🤖 Total: [2,6] (2, faltaron 1)']);
  assert.ok(k.resumenes('junta').includes('Juntó 2 de 3 (1 no llegó a tiempo)'));
  await k.correrTodo();
  assert.equal(k.avisos().length, 1, 'el lento no vuelve a arrancar lo que sigue');
  assert.ok(k.resumenes('junta').includes('Llegó tarde: ya se había juntado sin este'));
});

test('juntar: anidados (un «Para cada uno» adentro de otro), cada «Juntar» con el suyo', async () => {
  const k = armar(flujo([AVISO, CADA('aviso.grupos', 'g'), nodo('cada2', 'para.cada', { lista: 'g', como: 'n' }), DOBLE, nodo('j1', 'juntar', { tomar: 'doble', guardar_en: 'dobles' }),
    nodo('j2', 'juntar', { tomar: 'dobles' }), AVISAR], [e('aviso', 'cada'), e('cada', 'cada2'), e('cada2', 'doble'), e('doble', 'j1'), e('j1', 'j2'), e('j2', 'avisar')]));
  await k.motor.webhook('e'.repeat(32), { grupos: [[1, 2], [3], [4, 5, 6]] });
  await k.correrTodo(k.ahora() + 60e3);
  assert.deepEqual(k.avisos(), ['🤖 Total: [[2,4],[6],[8,10,12]] (3, faltaron 0)']);
});

test('juntar: en línea (un pedido que espera respuesta) contesta con la lista juntada', async () => {
  const k = armar(flujo([nodo('pide', 'disparo.pedido'), CADA('pedido.items'), DOBLE, nodo('junta', 'juntar', { tomar: 'doble' }), nodo('resp', 'webhook.responder', { estado: '200', cuerpo: '{"total": {{juntos|json}} }' })],
    [e('pide', 'cada'), e('cada', 'doble'), e('doble', 'junta'), e('junta', 'resp')]));
  const r = await k.motor.webhook('e'.repeat(32), { items: [5, 6] });
  assert.deepEqual([r.status, r.cuerpo], [200, { total: [10, 12] }]);
});

test('juntar: si llega sin venir de un «Para cada uno», sigue igual', async () => {
  const k = armar(flujo([AVISO, nodo('junta', 'juntar'), nodo('avisar', 'whatsapp.avisarme', { texto: 'Pasó' })], [e('aviso', 'junta'), e('junta', 'avisar')]));
  await k.motor.webhook('e'.repeat(32), { texto: 'hola' });
  await k.correrTodo();
  assert.deepEqual(k.avisos(), ['🤖 Pasó']);
});
