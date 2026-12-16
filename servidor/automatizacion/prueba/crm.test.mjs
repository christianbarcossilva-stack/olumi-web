// Pruebas del agente que califica prospectos y deja el CRM de Olumi al día (crm.mjs). Sin red: Olumi, WhatsApp y la IA están simulados.
// Las reglas de la base (calificar-1512.sql) se prueban aparte, contra un Postgres de prueba; acá, que el motor las use bien.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { crearMotor, cargarDefiniciones } from '../motor.mjs';
import { memoria } from '../almacen.mjs';
import { HERRAMIENTAS } from '../agente.mjs';
import { fechaPaso } from '../crm.mjs';

const { catalogo, plantillas } = cargarDefiniciones();
const ORG = 'org-c', TOK = 'c'.repeat(32), AG = 'ag-c', DUENO = '59812345678', CLIENTE = '59899000301';
const CLAVES = { evolution: 'evo', groq: 'grq' };
const ok = (j) => ({ ok: true, status: 200, text: async () => JSON.stringify(j) });
const turno = (texto, llamadas = []) => ({ choices: [{ message: { content: texto, tool_calls: llamadas.map(([name, args], i) => ({ id: 'call_' + i, type: 'function', function: { name, arguments: JSON.stringify(args) } })) } }], usage: { prompt_tokens: 800, completion_tokens: 60 } });
const plantillaAgente = catalogo.agentes.plantillas.find((p) => p.id === 'califica');
const agente = (cambios = {}) => ({ id: AG, org_id: ORG, nombre: 'Carolina', prendido: true, config: { ...structuredClone(plantillaAgente.config), modelos: ['groq:openai/gpt-oss-120b'], ...cambios } });
const flujoDe = (modo = 'real') => { const def = structuredClone(plantillas['califica-prospectos']); def.nodos.find((n) => n.id === 'agente').ajustes.agente = AG;
  return { id: 'fl-c', org_id: ORG, nombre: 'Calificar prospectos', prendido: true, modo, token: TOK, ajustes: {}, definicion: def }; };
const LA_CHARLA = [['Hola, quiero poner 4 cámaras en mi local. Lo necesito antes de fin de mes y ya tengo la plata.', 0]];

function armar({ flujos = [flujoDe()], agentes = [agente()], turnos = [], oportunidades = [], T0 = Date.UTC(2026, 11, 15, 14, 0) } = {}) {
  let T = T0;
  const ahora = () => T, llamadas = [];
  const red = async (url, o = {}) => {
    let cuerpo = o.body; try { cuerpo = JSON.parse(o.body); } catch { /* texto */ }
    llamadas.push({ url, cuerpo });
    if (url.includes('api.groq.com')) return ok(turnos.shift() || turno('(no contestar)'));
    if (url.includes('/chat/findMessages/')) return ok({ messages: { records: LA_CHARLA.map(([t], i) => ({ key: { id: 'm' + (i + 1), fromMe: false }, messageTimestamp: Math.floor(T0 / 1000) + i, message: { conversation: t } })) } });
    if (url.includes('/instance/fetchInstances')) return ok([{ name: 'ventas', connectionStatus: 'open', ownerJid: DUENO + '@s.whatsapp.net' }]);
    if (url.includes('/message/sendText/')) return ok({ key: { id: 'enviado' } });
    throw new Error('url inesperada ' + url);
  };
  const almacen = memoria({ ahora, flujos, agentes, claves: { [ORG]: CLAVES }, oportunidades });
  const motor = crearMotor({ almacen, catalogo, plantillas, ahora, red, log: () => {}, resolver: async () => ['93.184.216.34'] });
  const correrTodo = async () => { for (let i = 0; i < 400; i++) { if (!(await motor.vuelta())) { const p = almacen.T.filter((t) => t.estado === 'pendiente'); if (!p.length) return; T = Math.max(T, Math.min(...p.map((t) => t.correr_en))); } } };
  const llega = (texto = LA_CHARLA[0][0], nombre = 'Lucía Ejemplo', de = CLIENTE) => motor.webhook(TOK, { event: 'messages.upsert', data: { key: { id: 'm1', remoteJid: de + '@s.whatsapp.net' }, pushName: nombre, message: { conversation: texto } } });
  return { motor, almacen, llamadas, correrTodo, llega, enviados: () => llamadas.filter((l) => l.url.includes('/message/sendText/')), ia: () => llamadas.filter((l) => l.url.includes('api.groq.com')) };
}
const califica = (args) => turno('', [['oportunidad_calificar', args]]);
const ARGS = { pres: 'si', cuando: 'ya', nec: 'si', porque: 'antes de fin de mes, ya tiene la plata', paso: 'Mandarle el presupuesto de 4 cámaras', paso_tipo: 'mensaje', paso_en_dias: 1 };

test('crm: el catálogo nuevo trae las dos herramientas, el agente «califica» con sus pruebas y la plantilla usa bloques que existen', () => {
  for (const k of ['oportunidad_ver', 'oportunidad_calificar']) { assert.ok(HERRAMIENTAS[k], 'el motor conoce ' + k); assert.ok(catalogo.agentes.herramientas[k], 'ficha de ' + k); }
  assert.equal(catalogo.agentes.herramientas.oportunidad_calificar.efecto, true);
  const p = plantillas['califica-prospectos']; assert.ok(catalogo.plantillas.some((x) => x.id === 'califica-prospectos'));
  for (const n of p.nodos) assert.ok(catalogo.bloques[n.bloque], n.bloque);
  assert.ok(p.nodos.findIndex((n) => n.bloque === 'contactos.filtrar') < p.nodos.findIndex((n) => n.bloque === 'ia.agente'), 'la familia se corta antes del agente');
  assert.ok(!p.nodos.some((n) => ['whatsapp.responder', 'whatsapp.enviar'].includes(n.bloque)), 'no le escribe al cliente');
  assert.equal(plantillaAgente.config.pruebas.length, 4);
  assert.match(plantillaAgente.config.instrucciones, /\(no contestar\)/);
});

test('crm: el próximo paso cae en día hábil y a la hora pedida (hora de Uruguay)', () => {
  const lunes = Date.UTC(2026, 11, 14, 15), viernes = Date.UTC(2026, 11, 18, 15), sabNoche = Date.UTC(2026, 11, 20, 2);   // sáb 19 a las 23 en Uruguay
  assert.equal(fechaPaso(lunes, 1, '11:00'), '2026-12-15T11:00');
  assert.equal(fechaPaso(viernes, 1), '2026-12-21T09:00', 'viernes + 1 → lunes');
  assert.equal(fechaPaso(viernes, 0, '17:30'), '2026-12-18T17:30', 'hoy es hoy');
  assert.equal(fechaPaso(sabNoche, 0), '2026-12-19T09:00', 'el día de Uruguay, no el de Greenwich');
  assert.equal(fechaPaso(lunes, 99, '25:00'), '2027-01-13T09:00', 'tope de 30 días y hora inválida → 9:00');
});

test('crm: con el flujo funcionando, lee la charla, califica la oportunidad, anota el próximo paso, no le escribe al cliente y avisa que quedó caliente', async () => {
  const O = [{ id: 'op1', org_id: ORG, tel: CLIENTE, titulo: 'Cámaras para un local', etapa: 'nuevo', calif: {}, actividades: [] }];
  const k = armar({ oportunidades: O, turnos: [turno('', [['oportunidad_ver', {}]]), califica(ARGS), turno('(no contestar)')] });
  assert.equal((await k.llega()).status, 200);
  await k.correrTodo();
  assert.deepEqual([O[0].calif.pres, O[0].calif.cuando, O[0].calif.nec, O[0].calif.decide], ['si', 'ya', 'si', undefined], 'solo lo que dijo; «decide» queda vacío');
  assert.equal(O[0].calif.por, 'agente'); assert.equal(O[0].calif.agente, 'Carolina'); assert.match(O[0].calif.nota, /fin de mes/);
  assert.deepEqual(O[0].actividades.map((a) => [a.titulo, a.tipo, a.fecha, a.auto]), [['Mandarle el presupuesto de 4 cámaras', 'mensaje', '2026-12-16T09:00', 'agente']]);
  const env = k.enviados();
  assert.equal(env.length, 1, 'un solo mensaje: el aviso al chat propio');
  assert.equal(env[0].cuerpo.number, DUENO); assert.match(env[0].cuerpo.text, /^🤖 Prospecto caliente: Lucía Ejemplo .*Mandarle el presupuesto/);
  const paso = k.almacen.R.find((r) => r.paso === 'ia.agente');
  assert.match(paso.detalle.resumen, /Decidió no contestar/);
  assert.match(paso.detalle.usadas.find((u) => u.herramienta === 'oportunidad_calificar').resumen, /^Calificó la oportunidad: plata: sí · para cuándo: este mes · necesidad: la tiene clara · próximo paso: Mandarle/);
  // La segunda charla con lo mismo: no vuelve a avisar (ya estaba caliente) y mueve su propio paso en vez de sumar otro
  const k2 = armar({ oportunidades: O, turnos: [califica({ ...ARGS, paso: 'Llamarlo para coordinar la visita', paso_tipo: 'llamada', paso_hora: '15:00' }), turno('(no contestar)')] });
  await k2.llega(); await k2.correrTodo();
  assert.equal(k2.enviados().length, 0, 'no avisa dos veces');
  assert.deepEqual(O[0].actividades.map((a) => a.titulo), ['Llamarlo para coordinar la visita']);
});

test('crm: lo que contestó una persona en Olumi no se pisa, y el paso que programó una persona tampoco', async () => {
  const O = [{ id: 'op2', org_id: ORG, tel: CLIENTE, titulo: 'Cableado oficina', etapa: 'relev', calif: { pres: 'no', por: 'diego@ejemplo.uy', en: 1 }, actividades: [{ titulo: 'Visita el jueves', fecha: '2026-12-17T10:00', hecha: false }] }];
  const k = armar({ oportunidades: O, turnos: [califica(ARGS), turno('(no contestar)')] });
  await k.llega(); await k.correrTodo();
  assert.equal(O[0].calif.pres, 'no', 'la persona dijo «no» y queda'); assert.equal(O[0].calif.por, 'diego@ejemplo.uy'); assert.equal(O[0].calif.cuando, 'ya', 'lo vacío sí se llena');
  assert.equal(O[0].actividades.length, 1, 'no suma otro paso');
  const T = k.ia()[1].cuerpo.messages.at(-1);
  assert.equal(T.role, 'tool'); assert.match(T.content, /quedó como estaba: plata/); assert.match(T.content, /Ya había uno programado por una persona: Visita el jueves/);
});

test('crm: en prueba no escribe en Olumi (dice qué habría hecho); sin oportunidad abierta la crea; y la familia nunca llega al agente', async () => {
  const O = [];
  const k = armar({ flujos: [flujoDe('sombra')], oportunidades: O, turnos: [califica(ARGS), turno('(no contestar)')] });
  await k.llega(); await k.correrTodo();
  assert.equal(O.length, 0, 'en prueba no crea nada');
  const u = k.almacen.R.find((r) => r.paso === 'ia.agente').detalle.usadas[0];
  assert.match(u.resumen, /^Habría calificado: plata: sí/);
  assert.equal(k.enviados().length, 0, 'en prueba tampoco avisa');
  // funcionando: la crea con origen WhatsApp
  const k2 = armar({ oportunidades: O, turnos: [califica({ ...ARGS, titulo: 'Kit de cámaras para un local' }), turno('(no contestar)')] });
  await k2.llega(); await k2.correrTodo();
  assert.deepEqual([O.length, O[0].titulo, O[0].origen, O[0].calif.cuando], [1, 'Kit de cámaras para un local', 'WhatsApp', 'ya']);
  // la familia: ni se llama a la IA
  const k3 = armar({ oportunidades: O, turnos: [califica(ARGS)] });
  await k3.llega('Hola hijo, ¿venís a comer el domingo?', 'Mamá', '59899000999'); await k3.correrTodo();
  assert.equal(k3.ia().length, 0); assert.equal(O.length, 1);
});

test('crm: con «pedir mi aprobación» se pausa antes de escribir en Olumi; sin la función en la base avisa y no rompe', async () => {
  const O = [{ id: 'op3', org_id: ORG, tel: CLIENTE, titulo: 'Fibra', etapa: 'nuevo', calif: {}, actividades: [] }];
  const ag = agente(); ag.config.herramientas.oportunidad_calificar.aprobar = true;
  const k = armar({ agentes: [ag], oportunidades: O, turnos: [califica(ARGS)] });
  await k.llega(); await k.correrTodo();
  assert.equal(k.almacen.A.length, 1, 'quedó esperando el OK'); assert.match(k.almacen.A[0].resumen, /Carolina quiere calificar la oportunidad en Olumi/);
  assert.deepEqual(O[0].calif, {}, 'todavía no escribió');
  // Sin calificar-1512.sql aplicada: la herramienta contesta que falta, el agente termina sin contestar y el flujo sigue
  const k2 = armar({ oportunidades: null, turnos: [turno('', [['oportunidad_ver', {}]]), califica(ARGS), turno('(no contestar)')] });
  await k2.llega(); await k2.correrTodo();
  const p = k2.almacen.R.find((r) => r.paso === 'ia.agente');
  assert.equal(p.estado, 'ok'); assert.ok(p.detalle.usadas.every((u) => u.ok === false));
  assert.match(k2.ia()[2].cuerpo.messages.at(-1).content, /calificar-1512\.sql sin aplicar/);
  assert.equal(k2.enviados().length, 0);
});
