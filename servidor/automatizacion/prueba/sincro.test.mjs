// Sincronía · Girvo como cartero del buzón de las apps (sincro.mjs), sin red ni base: el buzón y las recetas de la base están simulados.
// Lo que hace cada receta adentro de la base (abrir el ticket, el corte general, el tope, «volvió») se prueba contra un Postgres de verdad
// con servidor/pruebas/sincro/probar-sql.sh.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { crearMotor, cargarDefiniciones } from '../motor.mjs';
import { memoria } from '../almacen.mjs';
import { crearCartero, RECETAS } from '../sincro.mjs';

const { catalogo, plantillas } = cargarDefiniciones();
const ORG = 'org-instaladora', OTRA = 'org-otra';
const flujoEvento = (id, org, tipos) => ({ id, org_id: org, nombre: 'Guardia ' + id, prendido: true, modo: 'sombra', token: id.padEnd(32, '0'), ajustes: {},
  definicion: { nodos: [{ id: 't', bloque: 'disparo.evento', ajustes: { tipos } }, { id: 'n', bloque: 'datos.editar', ajustes: {} }], enlaces: [{ de: 't', a: 'n' }] } });

function armar({ buzon = [], recetas, flujos = [] } = {}) {
  let T = Date.UTC(2026, 11, 19, 15, 0, 0);
  const ahora = () => T, logs = [], avisos = [];
  const almacen = memoria({ ahora, flujos, buzon, recetas });
  const motor = crearMotor({ almacen, catalogo, plantillas, ahora, red: async () => { throw new Error('sin red en la prueba'); }, log: () => {} });
  const cartero = crearCartero({ almacen, motor, ahora, log: (m) => logs.push(m), avisar: async (org, t) => avisos.push({ org, t }) });
  return { almacen, motor, cartero, logs, avisos, avanzar: (s) => (T += s * 1000), ahora };
}
const nota = (id, tipo, extra = {}) => ({ id, org_id: ORG, app: 'ondi', tipo, clave: `ondi:alerta:${id}:x`, lugar: 's1', datos: { alerta: id, equipo: 'Cámara portón', ip: '10.0.0.7' }, creado: '2026-12-19T14:00:00Z', proximo: 0, estado: 'pendiente', intentos: 0, ...extra });

test('sincro: sin sincro-1912.sql aplicado no reparte nada y lo dice una sola vez', async () => {
  const k = armar({ buzon: null });
  assert.equal(await k.cartero.vuelta(), 0);
  assert.equal(await k.cartero.vuelta(), 0);
  assert.equal(k.logs.filter((l) => /falta activar/.test(l)).length, 1);
  assert.equal(k.cartero.falta, true);
});

test('sincro: cada tipo va a su receta de la base; lo que no tiene receta queda «ignorado»', async () => {
  const pedidas = [];
  const k = armar({ buzon: [nota(1, 'ondi.equipo.caido'), nota(2, 'ondi.equipo.volvio'), nota(3, 'kliva.puerta.forzada')],
    recetas: async (fn, ev) => { pedidas.push([fn, ev.id]); return { estado: 'hecho', accion: fn === 'ut_ondi_caido' ? 'ticket' : 'anotado', numero: 'T-0128' }; } });
  assert.equal(await k.cartero.vuelta(), 3);
  assert.deepEqual(pedidas, [[RECETAS['ondi.equipo.caido'], 1], [RECETAS['ondi.equipo.volvio'], 2]]);
  assert.deepEqual(k.almacen.B.map((e) => e.estado), ['hecho', 'hecho', 'ignorado']);
  assert.match(k.almacen.B[2].resultado.motivo, /no hay receta/);
});

test('sincro: si la receta dice «esperar» (todavía no pasó la hora), la nota no se vuelve a tomar hasta esa hora', async () => {
  let veces = 0;
  const k = armar({ buzon: [nota(1, 'ondi.equipo.caido')], recetas: async () => (++veces === 1 ? { estado: 'pendiente', accion: 'esperar', hasta: k.ahora() + 3600e3 } : { estado: 'hecho', accion: 'ticket', numero: 'T-0001' }) });
  await k.cartero.vuelta();
  assert.equal(k.almacen.B[0].estado, 'pendiente');
  k.avanzar(30 * 60); assert.equal(await k.cartero.vuelta(), 0, 'a la media hora no la toma');
  k.avanzar(30 * 60); assert.equal(await k.cartero.vuelta(), 1, 'a la hora sí');
  assert.equal(k.almacen.B[0].estado, 'hecho');
  assert.equal(veces, 2);
});

test('sincro: si la base falla reintenta a los 30 s, 2 min y 10 min; después queda en error y avisa una vez', async () => {
  const k = armar({ buzon: [nota(1, 'ondi.equipo.caido')], recetas: async () => { throw new Error('la base respondió 503 en POST rpc/ut_ondi_caido'); } });
  const esperas = [];
  for (let i = 0; i < 4; i++) {
    assert.equal(await k.cartero.vuelta(), 1);
    const e = k.almacen.B[0];
    if (i < 3) { assert.equal(e.estado, 'pendiente'); esperas.push((e.proximo - k.ahora()) / 1000); k.avanzar(esperas.at(-1)); }
  }
  assert.deepEqual(esperas, [30, 120, 600]);
  assert.equal(k.almacen.B[0].estado, 'error');
  assert.equal(k.avisos.length, 1);
  assert.match(k.avisos[0].t, /no se pudo entregar «ondi\.equipo\.caido» después de 4 intentos/);
});

test('sincro: una nota que quedó tomada (Girvo se reinició a mitad) se vuelve a tomar a los 10 minutos', async () => {
  const k = armar({ buzon: [nota(1, 'ondi.equipo.caido', { estado: 'tomado', tomado: Date.UTC(2026, 11, 19, 14, 58, 0), intentos: 1 })], recetas: async () => ({ estado: 'hecho', accion: 'ticket' }) });
  assert.equal(await k.cartero.vuelta(), 0, 'hace 2 min: sigue siendo de quien la tomó');
  k.avanzar(9 * 60);
  assert.equal(await k.cartero.vuelta(), 1);
  assert.equal(k.almacen.B[0].estado, 'hecho');
});

test('«Pasa algo en una app»: arranca solo los flujos de la MISMA empresa cuyo tipo coincide, con el ticket y lo que pasó en palabras', async () => {
  const flujos = [flujoEvento('a', ORG, 'ondi.*'), flujoEvento('b', ORG, 'kliva.puerta.forzada'), flujoEvento('c', OTRA, 'ondi.*'), flujoEvento('d', ORG, 'ondi.equipo.caido, ondi.equipo.volvio')];
  const k = armar({ flujos, buzon: [nota(1, 'ondi.equipo.caido')], recetas: async () => ({ estado: 'hecho', accion: 'ticket', numero: 'T-0128' }) });
  await k.cartero.vuelta();
  const arrancados = k.almacen.T.map((t) => t.flujo_id).sort();
  assert.deepEqual(arrancados, ['a', 'd'], 'ni el de otra empresa ni el de otro tipo');
  const d = k.almacen.T[0].datos.d;
  assert.equal(d.numero, 'T-0128'); assert.equal(d.tipo, 'ondi.equipo.caido'); assert.equal(d.evento.ip, '10.0.0.7');
  assert.equal(d.texto, 'se cayó Cámara portón · ticket T-0128');
  assert.ok(k.almacen.R.some((r) => r.detalle?.resumen === 'Pasó algo en Ondi: se cayó Cámara portón · ticket T-0128'));
});

test('«Pasa algo en una app»: si la Sincronía está apagada (sin_sincro) o la nota se ignoró, no arranca ningún flujo', async () => {
  const k = armar({ flujos: [flujoEvento('a', ORG, 'ondi.*')], buzon: [nota(1, 'ondi.equipo.caido'), nota(2, 'ondi.equipo.volvio')],
    recetas: async (fn) => (fn === 'ut_ondi_caido' ? { estado: 'sin_sincro', motivo: 'apagada' } : { estado: 'ignorado', motivo: 'la alerta no tiene ticket' }) });
  await k.cartero.vuelta();
  assert.equal(k.almacen.T.length, 0);
  assert.deepEqual(k.almacen.B.map((e) => e.estado), ['sin_sincro', 'ignorado']);
});

test('«Pasa algo en una app»: nadie lo puede disparar desde afuera (la dirección del flujo da 404) y «Probar» usa una caída de ejemplo', async () => {
  const f = flujoEvento('a', ORG, 'ondi.*'), k = armar({ flujos: [f], buzon: [] });
  assert.equal((await k.motor.webhook(f.token, { tipo: 'ondi.equipo.caido', org_id: ORG })).status, 404);
  await k.almacen.encolar({ flujo: 'a', org: ORG, paso: '__probar', datos: { texto: '' } });
  await k.motor.vuelta();
  const sig = k.almacen.T.find((t) => t.paso === 'n');
  assert.equal(sig.datos.prueba, true);
  assert.equal(sig.datos.d.texto, 'se cayó Cámara de prueba · ticket T-0001');
});

test('«Pasa algo en una app»: si un flujo propio falla, la receta ya quedó hecha y no se repite', async () => {
  let veces = 0;
  const k = armar({ buzon: [nota(1, 'ondi.equipo.caido')], recetas: async () => (veces++, { estado: 'hecho', accion: 'ticket', numero: 'T-0002' }) });
  k.motor.evento = async () => { throw new Error('flujo roto'); };
  const k2 = crearCartero({ almacen: k.almacen, motor: k.motor, ahora: k.ahora, log: (m) => k.logs.push(m) });
  await k2.vuelta();
  assert.equal(veces, 1); assert.equal(k.almacen.B[0].estado, 'hecho');
  assert.ok(k.logs.some((l) => /flujos de «ondi\.equipo\.caido»: flujo roto/.test(l)));
});
