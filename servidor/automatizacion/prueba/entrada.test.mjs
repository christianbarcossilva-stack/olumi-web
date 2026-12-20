// La función «entrada» de Olumi (servidor/propio/base/funciones/entrada/index.ts) corrida en Node con una base de mentira:
// lo que sumó el correo de trabajo (19/12): la «agenda» en el modo contexto y «aparte» en registrar. Lo de antes sigue igual.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const ORG = 'org-a', KEY = 'clave-de-prueba', DIA = 864e5;
const fecha = (dias) => new Date(Date.now() - 3 * 3600e3 + dias * DIA).toISOString().slice(0, 10);   // fecha de Uruguay
let filas = [], escritos = [];
// supabase-js de mentira: lo justo que usa entrada (select encadenado, update().match(), insert)
const db = { from: (tabla) => { let cambio = null; const q = {
  select: () => q, eq: () => q, in: () => q, ilike: () => q, not: () => q, limit: () => q,
  maybeSingle: async () => ({ data: tabla === 'orgs' ? { id: ORG } : null }),
  update: (v) => { cambio = v; return q; }, match: async (m) => { escritos.push({ op: 'update', ...m, data: cambio.data }); return {}; },
  insert: async (v) => { escritos.push({ op: 'insert', ...v }); return {}; },
  then: (ok, mal) => Promise.resolve({ data: tabla === 'docs' ? filas : [] }).then(ok, mal) }; return q; }, storage: { from: () => ({}) } };
globalThis.__supabase = { createClient: () => db };
let atender;
globalThis.Deno = { env: { get: (k) => ({ ENTRADA_KEY: KEY, SUPABASE_URL: 'http://base' }[k]) }, serve: (f) => { atender = f; } };
const fuente = readFileSync(new URL('../../propio/base/funciones/entrada/index.ts', import.meta.url), 'utf8')
  .replace("import { createClient } from 'npm:@supabase/supabase-js@2';", 'const { createClient } = globalThis.__supabase;');
await import('data:text/javascript;base64,' + Buffer.from(fuente).toString('base64'));
const pedir = async (b) => (await atender(new Request('http://x/entrada', { method: 'POST', headers: { 'x-entrada-key': KEY }, body: JSON.stringify({ org: ORG, ...b }) }))).json();

const doc = (col, id, data) => ({ col, id, data });
function base() {
  const ahora = Date.now();
  filas = [
    doc('clientes', 'c1', { nombre: 'Depósito Ejemplo', email: 'ana@deposito-ejemplo.uy' }),
    doc('clientes', 'c2', { nombre: 'Otro Cliente', email: 'otro@cliente-ejemplo.uy' }),
    doc('tickets', 't1', { numero: 'T-0101', titulo: 'Cámaras del galpón 2', estado: 'nuevo', clienteId: 'c1', creado: ahora - DIA, actualizado: ahora - DIA, chat: [] }),
    doc('trabajos', 'j1', { numero: 'J-1', titulo: 'Revisar cámaras', fecha: fecha(3), hora: '10:00', estado: 'programado', ticketId: 't1', clienteId: 'c1' }),
    doc('trabajos', 'j2', { numero: 'J-2', titulo: 'Mantenimiento del rack', fecha: fecha(1), hora: '08:30', estado: 'programado', clienteId: 'c1' }),
    doc('trabajos', 'j3', { numero: 'J-3', titulo: 'Ya hecho', fecha: fecha(2), estado: 'terminado', clienteId: 'c1' }),
    doc('trabajos', 'j4', { numero: 'J-4', titulo: 'Pasado', fecha: fecha(-2), estado: 'programado', clienteId: 'c1' }),
    doc('trabajos', 'j5', { numero: 'J-5', titulo: 'Lejos', fecha: fecha(25), estado: 'programado', clienteId: 'c1' }),
    doc('trabajos', 'j6', { numero: 'J-6', titulo: 'De otro cliente', fecha: fecha(2), estado: 'programado', clienteId: 'c2' }),
  ];
  escritos = [];
}

test('entrada · contexto: suma la agenda del cliente (próximos 14 días, sin lo terminado ni lo pasado ni lo de otros) y deja todo lo de antes', async () => {
  base();
  const r = await pedir({ modo: 'contexto', email: 'ana@deposito-ejemplo.uy', nombre: 'Ana' });
  assert.equal(r.ok, true); assert.equal(r.ctxV, 3); assert.equal(r.cliente.nombre, 'Depósito Ejemplo');
  assert.deepEqual(r.agenda.map((v) => [v.numero, v.ticket]), [['J-2', ''], ['J-1', 'T-0101']], 'en orden, con el ticket si cuelga de uno');
  assert.deepEqual(r.ticketsAbiertos.map((t) => [t.numero, t.visita?.hora]), [['T-0101', '10:00']], 'los tickets abiertos con su visita, como antes');
  for (const k of ['quienEs', 'pedidosPendientes', 'historial', 'presupuestos', 'mails', 'soporte']) assert.ok(k in r, 'sigue devolviendo ' + k);
  assert.equal(escritos.length, 0, 'contexto no escribe nada');
  assert.deepEqual((await pedir({ modo: 'contexto', email: 'ana@deposito-ejemplo.uy', diasAgenda: 30 })).agenda.map((v) => v.numero), ['J-2', 'J-1', 'J-5']);
  assert.deepEqual((await pedir({ modo: 'contexto', email: 'nadie@correo-ejemplo.com' })).agenda, [], 'quien no es cliente no tiene agenda');
});

test('entrada · registrar: con «aparte» es una entrada nueva en la bandeja y no toca el ticket abierto; sin «aparte», como siempre', async () => {
  base();
  const b = { modo: 'registrar', email: 'ana@deposito-ejemplo.uy', nombre: 'Ana', texto: 'Depósito Ejemplo: pide presupuesto de control de acceso', resumen: 'x', titulo: 'Control de acceso', tipoEntrada: 'presupuesto', destino: 'bandeja', canal: 'mail', msgId: 'mail:a1' };
  const r = await pedir({ ...b, aparte: true });
  assert.equal(r.nuevo, true); assert.equal(r.aTicket, false);
  assert.ok(!escritos.some((e) => e.col === 'tickets'), 'no escribió en el ticket');
  const ent = escritos.find((e) => e.op === 'insert' && e.col === 'entradas');
  assert.equal(ent.data.texto, b.texto); assert.equal(ent.data.estado, 'nuevo'); assert.equal(ent.data.clienteId, 'c1');
  base();
  const r2 = await pedir({ ...b, msgId: 'mail:a2' });
  assert.equal(r2.nuevo, false); assert.equal(r2.ticket, 'T-0101', 'sin «aparte» se suma al ticket abierto (lo que usan n8n y WhatsApp)');
  assert.ok(escritos.some((e) => e.op === 'update' && e.col === 'tickets'));
});
