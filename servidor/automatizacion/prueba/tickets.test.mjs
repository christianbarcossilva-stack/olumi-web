// Pruebas del motor y del flujo de Tickets dibujado en bloques, sin red: todo lo de afuera (IA, Evolution, Olumi) está simulado.
// Correr: node --test servidor/automatizacion/prueba/
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { crearMotor, cargarDefiniciones } from '../motor.mjs';
import { BLOQUES, plantilla } from '../bloques.mjs';
import { memoria, cifrar, descifrar } from '../almacen.mjs';
import { randomBytes } from 'node:crypto';

const { catalogo, plantillas } = cargarDefiniciones();
const ORG = 'org-phitel', TOK = 'a'.repeat(32), CLIENTE = '59891111111', DUENO = '59812345678';
const CLAVES = { evolution: 'evo', entrada: 'ent', gemini: 'gem', groq: 'grq' };

// El dibujo de Tickets con los ajustes de Phitel; cambios(def) permite editarlo como se haría en la página.
function dibujo(cambios) {
  const def = structuredClone(plantillas.tickets), nodo = (id) => def.nodos.find((n) => n.id === id);
  nodo('entra').ajustes.instancia = 'tickets';
  nodo('filtro').ajustes.bloqueados = { '59899999999': 'Familia' };
  cambios?.(def, nodo);
  return def;
}

function armar({ modo = 'real', ia = {}, olumi = {}, charla, geminiCae = false, evoFalla = 0, tope = 20, flujos, claves, def, prendido = true } = {}) {
  let T = Date.UTC(2026, 10, 27, 15, 0, 0);
  const ahora = () => T, llamadas = [];
  const red = async (url, o = {}) => {
    const cuerpo = o.body && typeof o.body === 'string' ? JSON.parse(o.body) : o.body;
    llamadas.push({ url, cuerpo, headers: o.headers });
    const ok = (j) => ({ ok: true, status: 200, text: async () => JSON.stringify(j) });
    if (url.includes('generativelanguage')) return geminiCae ? { ok: false, status: 401, text: async () => 'Missing or invalid Authorization header' } : ok({ choices: [{ message: { content: JSON.stringify({ carril: 'soporte', urgencia: 'alta', cliente: 'Doraline', respuesta: 'Hola Ana! Ya lo anoté, es el pedido {pedido}. Lo marqué urgente y te llaman enseguida.', ...ia }) } }], usage: { prompt_tokens: 2000, completion_tokens: 300 } });
    if (url.includes('api.groq.com/openai/v1/chat')) return ok({ choices: [{ message: { content: JSON.stringify({ carril: 'soporte', urgencia: 'media', cliente: 'Doraline', respuesta: 'Hola Ana! Ya lo anoté, es el pedido {pedido}. Lo vemos y te escribo.', ...ia }) } }], usage: { prompt_tokens: 2000, completion_tokens: 300 } });
    if (url.includes('audio/transcriptions')) return ok({ text: 'urgente, no anda el portón' });
    if (url.includes('/chat/findMessages/')) { if (evoFalla-- > 0) return { ok: false, status: 502, text: async () => 'bad gateway' }; return ok({ messages: { records: charla ?? [] } }); }
    if (url.includes('/instance/fetchInstances')) return ok([{ name: 'christian', ownerJid: DUENO + '@s.whatsapp.net' }]);
    if (url.includes('/message/sendText/')) return ok({ key: { id: 'enviado' } });
    if (url.includes('/functions/v1/entrada')) return cuerpo.modo === 'contexto'
      ? ok({ quienEs: { nombre: 'Ana', cliente: 'Doraline' }, clientesNombres: ['Doraline', 'Maosol'], ticketsAbiertos: [], ...olumi.contexto })
      : ok({ ok: true, nuevo: true, ticket: 'T-0045', respuesta: 'Hola Ana! Ya lo anoté, es el pedido T-0045. Lo vemos y te escribo.', ...olumi.registrar });
    throw new Error('url inesperada ' + url);
  };
  const almacen = memoria({ ahora, tope, flujos: flujos || [{ id: 'f1', org_id: ORG, nombre: 'Tickets', prendido, modo, token: TOK, ajustes: {}, definicion: def || dibujo() }], claves: claves || { [ORG]: CLAVES } });
  const motor = crearMotor({ almacen, catalogo, plantillas, ahora, red, log: () => {} });
  const correrTodo = async () => { for (let i = 0; i < 80; i++) { if (!(await motor.vuelta())) { const p = almacen.T.filter((t) => t.estado === 'pendiente'); if (!p.length) return; T = Math.max(T, Math.min(...p.map((t) => t.correr_en))); } } };
  // corre lo que está vencido hasta que quede en la cola el paso pedido (sin adelantar el reloj)
  const hasta = async (paso) => { for (let i = 0; i < 20 && !almacen.T.some((t) => t.estado === 'pendiente' && t.paso === paso); i++) if (!(await motor.vuelta())) break; return almacen.T.find((t) => t.estado === 'pendiente' && t.paso === paso); };
  const llegada = (msg, extra = {}) => motor.webhook(TOK, { event: 'messages.upsert', data: { key: { id: 'm1', fromMe: false, remoteJid: CLIENTE + '@s.whatsapp.net', ...extra.key }, pushName: 'Ana', message: msg, ...extra.data } });
  const enviados = () => llamadas.filter((l) => l.url.includes('/message/sendText/'));
  const registros = () => llamadas.filter((l) => l.url.includes('/entrada') && l.cuerpo.modo === 'registrar');
  return { motor, almacen, llamadas, llegada, correrTodo, hasta, enviados, registros, avanzar: (s) => (T += s * 1000), ahora };
}

test('texto de un cliente conocido: espera, crea el ticket y contesta una vez con el número', async () => {
  const k = armar();
  assert.equal((await k.llegada({ conversation: 'Hola, se cayó la cámara del galpón 3' })).tomado, true);
  const t = await k.hasta('charla');
  assert.equal(t.correr_en - k.ahora(), 60e3, 'suena urgente: espera 1 minuto');
  await k.correrTodo();
  assert.equal(k.registros().length, 1);
  const p = k.registros()[0].cuerpo;
  assert.equal(p.org, ORG); assert.equal(p.destino, 'ticket'); assert.equal(p.urgente, true); assert.equal(p.empresa, 'Doraline');
  assert.equal(k.registros()[0].headers['x-entrada-key'], 'ent', 'usa la clave de esa empresa');
  assert.equal(k.enviados().length, 1);
  assert.match(k.enviados()[0].cuerpo.text, /T-0045/);
  assert.equal(k.almacen.T.every((t) => t.estado === 'listo' && !Object.keys(t.datos).length), true, 'la cola queda limpia, sin mensajes guardados');
  const pasos = k.almacen.R.map((e) => e.nodo);
  assert.deepEqual(pasos, ['entra', 'filtro', 'audio', 'esperar', 'charla', 'olumi', 'ia', 'spam', 'pedido', 'frenos', 'responder'], 'cada bloque deja su renglón, en orden');
  assert.equal(new Set(k.almacen.R.map((e) => e.corrida)).size, 1, 'todos los pasos son de la misma corrida');
  assert.match(k.almacen.R.at(-1).detalle.resumen, /^Contestó: «Hola Ana!/);
});

test('mensaje sin urgencia espera 4 minutos', async () => {
  const k = armar();
  await k.llegada({ conversation: 'Hola, quería consultar por el mantenimiento' });
  assert.equal((await k.hasta('charla')).correr_en - k.ahora(), 240e3);
});

test('cambiar el dibujo cambia lo que hace: otra espera y otras palabras de urgencia', async () => {
  const k = armar({ def: dibujo((d, n) => Object.assign(n('esperar').ajustes, { minutos: 10, urgente_minutos: 2, palabras: ['mantenimiento'] })) });
  await k.llegada({ conversation: 'Hola, quería consultar por el mantenimiento' });
  assert.equal((await k.hasta('charla')).correr_en - k.ahora(), 120e3);
});

test('no se toman: bloqueados, grupos, lo que manda el propio número, eventos que no son mensajes', async () => {
  const k = armar();
  assert.equal((await k.motor.webhook(TOK, { event: 'messages.upsert', data: { key: { remoteJid: '59899999999@s.whatsapp.net' }, message: { conversation: 'hola' } } })).tomado, false);
  await k.almacen.guardar('f1', 'bloq:59877777777', true);
  assert.equal((await k.motor.webhook(TOK, { event: 'messages.upsert', data: { key: { remoteJid: '59877777777@s.whatsapp.net' }, message: { conversation: 'hola' } } })).tomado, false, 'bloqueado desde el chat');
  assert.equal((await k.motor.webhook(TOK, { event: 'messages.upsert', data: { key: { remoteJid: '1203@g.us' }, message: { conversation: 'hola' } } })).tomado, false);
  assert.equal((await k.llegada({ conversation: 'hola' }, { key: { fromMe: true } })).tomado, false);
  assert.equal((await k.motor.webhook(TOK, { event: 'connection.update' })).tomado, false);
  assert.equal((await k.motor.webhook('b'.repeat(32), {})).status, 404, 'token desconocido');
  assert.equal(k.almacen.T.length, 0); assert.equal(k.almacen.R.length, 0, 'de los bloqueados no queda nada anotado');
});

test('si el cliente siguió escribiendo, este mensaje no hace nada (lo toma el último)', async () => {
  const t = Date.UTC(2026, 10, 27, 15, 0, 0) / 1000;
  const k = armar({ charla: [
    { key: { id: 'm1', fromMe: false }, message: { conversation: 'Hola' }, messageTimestamp: t },
    { key: { id: 'm2', fromMe: false }, message: { conversation: 'se cortó internet' }, messageTimestamp: t + 30 },
  ] });
  await k.llegada({ conversation: 'Hola' }); await k.correrTodo();
  assert.equal(k.registros().length, 0, 'm1 no registra');
  assert.match(k.almacen.R.at(-1).detalle.resumen, /Siguió escribiendo/);
  await k.llegada({ conversation: 'se cortó internet' }, { key: { id: 'm2' } }); await k.correrTodo();
  assert.equal(k.registros().length, 1, 'm2 registra una vez');
  assert.equal(k.registros()[0].cuerpo.texto, 'Hola\nse cortó internet', 'con los dos mensajes juntos');
});

test('spam: no se registra ni se contesta', async () => {
  const k = armar({ ia: { carril: 'spam' } });
  await k.llegada({ conversation: 'Ganá dinero fácil' }); await k.correrTodo();
  assert.equal(k.registros().length, 0); assert.equal(k.enviados().length, 0);
  assert.equal(k.almacen.R.at(-1).detalle.salida, 'si');
});

test('audio: se transcribe y, si suena urgente, espera 1 minuto', async () => {
  const k = armar();
  await k.llegada({ audioMessage: { mimetype: 'audio/ogg' }, base64: Buffer.from('ogg').toString('base64') });
  const t = await k.hasta('charla');
  assert.ok(k.llamadas.some((l) => l.url.includes('audio/transcriptions')));
  assert.equal(t.correr_en - k.ahora(), 60e3);
  assert.equal(t.datos.d.audio, undefined, 'el audio no queda guardado en la cola');
  await k.correrTodo();
  assert.match(k.registros()[0].cuerpo.texto, /^🎤 /);
});

test('modo sombra: hace todo menos registrar y mandar, y deja anotado qué habría mandado', async () => {
  const k = armar({ modo: 'sombra' });
  await k.llegada({ conversation: 'Hola, se cayó la cámara' }); await k.correrTodo();
  assert.equal(k.registros().length, 0); assert.equal(k.enviados().length, 0);
  const ef = k.almacen.R.flatMap((e) => e.detalle.efectos || []);
  assert.ok(ef.includes('olumi:registrar'));
  assert.match(ef.find((e) => e.nombre === 'whatsapp').texto, /T-SOMBRA/);
  assert.match(k.almacen.R.at(-1).detalle.resumen, /^Habría contestado/);
});

test('si la IA contesta como robot, va la respuesta de la función y la pregunta del dato que falta', async () => {
  const k = armar({ ia: { respuesta: 'Estimado cliente, hemos recibido su solicitud.', falta: 'la dirección' } });
  await k.llegada({ conversation: 'Hola' }); await k.correrTodo();
  assert.equal(k.enviados()[0].cuerpo.text, 'Hola Ana! Ya lo anoté, es el pedido T-0045. Lo vemos y te escribo.\n¿Me pasás la dirección?');
});

test('cliente desconocido: va a la bandeja y se pregunta la empresa', async () => {
  const k = armar({ olumi: { contexto: { quienEs: {} } }, ia: { cliente: '', respuesta: 'Hola! Ya lo anoté, es el pedido {pedido}.' } });
  await k.llegada({ conversation: 'Hola' }); await k.correrTodo();
  assert.equal(k.registros()[0].cuerpo.destino, 'bandeja');
  assert.match(k.enviados()[0].cuerpo.text, /¿De qué empresa me escribís\?$/);
});

test('Gemini caído: usa Groq', async () => {
  const k = armar({ geminiCae: true });
  await k.llegada({ conversation: 'Hola' }); await k.correrTodo();
  assert.ok(k.llamadas.some((l) => l.url.includes('api.groq.com/openai/v1/chat')));
  assert.equal(k.enviados().length, 1);
});

test('tope de gasto: pasado el tope no llama a la IA, pero el pedido igual entra', async () => {
  const k = armar({ tope: 0.001 });
  await k.llegada({ conversation: 'Hola' }); await k.correrTodo();   // el primero gasta y pasa el tope
  const antes = k.llamadas.filter((l) => /generativelanguage|groq.com\/openai\/v1\/chat/.test(l.url)).length;
  await k.llegada({ conversation: 'Otra cosa' }, { key: { id: 'm9' } }); await k.correrTodo();
  assert.equal(k.llamadas.filter((l) => /generativelanguage|groq.com\/openai\/v1\/chat/.test(l.url)).length, antes);
  assert.equal(k.registros().length, 2);
  assert.ok(k.almacen.G.get(ORG) > 0.001);
});

test('Evolution falla una vez: reintenta a los 30 segundos y sigue', async () => {
  const k = armar({ evoFalla: 1 });
  await k.llegada({ conversation: 'Hola' }); await k.correrTodo();
  const err = k.almacen.R.filter((e) => e.estado === 'error');
  assert.equal(err.length, 1); assert.equal(err[0].nodo, 'charla'); assert.equal(err[0].detalle.final, false);
  assert.equal(k.enviados().length, 1);
});

test('tres corridas seguidas con error: avisa por WhatsApp al chat propio, una sola vez', async () => {
  const k = armar({ evoFalla: 99 });
  for (const id of ['m1', 'm2', 'm3']) { await k.llegada({ conversation: 'Hola' }, { key: { id } }); await k.correrTodo(); }
  const avisos = k.enviados().filter((l) => l.cuerpo.number === DUENO);
  assert.equal(avisos.length, 1);
  assert.match(avisos[0].url, /sendText\/christian$/);
  assert.match(avisos[0].cuerpo.text, /«Tickets» falló 3 veces seguidas en «Leer la charla»/);
  assert.equal(k.almacen.T.filter((t) => t.estado === 'error').every((t) => t.datos.d?.texto === 'Hola'), true, 'lo que falló guarda sus datos para reintentarlo');
  assert.equal(k.registros().length, 0);
});

test('pidió que no le escriban: se anota en Olumi pero no se contesta', async () => {
  const k = armar({ ia: { pidioQueNoEscriba: true } });
  await k.llegada({ conversation: 'no me escriban más' }); await k.correrTodo();
  assert.equal(k.registros().length, 1); assert.equal(k.enviados().length, 0);
  assert.equal(k.almacen.R.at(-1).nodo, 'frenos');
});

test('sumado a un pedido abierto: como mucho un aviso cada 2 horas', async () => {
  const k = armar({ olumi: { registrar: { nuevo: false } }, ia: { respuesta: 'Dale, lo sumo.' } });
  await k.llegada({ conversation: 'Hola' }); await k.correrTodo();
  await k.llegada({ conversation: 'Otra cosa' }, { key: { id: 'm2' } }); await k.correrTodo();
  assert.equal(k.enviados().length, 1);
});

test('multiempresa: una empresa con mucha carga no frena a la otra, y cada una usa sus claves', async () => {
  const flujos = [
    { id: 'fa', org_id: 'A', nombre: 'A', prendido: true, modo: 'real', token: '1'.repeat(32), ajustes: {}, definicion: dibujo() },
    { id: 'fb', org_id: 'B', nombre: 'B', prendido: true, modo: 'real', token: '2'.repeat(32), ajustes: {}, definicion: dibujo() },
  ];
  const k = armar({ flujos, claves: { A: { ...CLAVES, entrada: 'clave-A' }, B: { ...CLAVES, entrada: 'clave-B' } } });
  for (let i = 0; i < 6; i++) await k.motor.webhook('1'.repeat(32), { event: 'messages.upsert', data: { key: { id: 'a' + i, remoteJid: `5989${i}@s.whatsapp.net` }, message: { conversation: 'hola' } } });
  await k.motor.webhook('2'.repeat(32), { event: 'messages.upsert', data: { key: { id: 'b1', remoteJid: '59880@s.whatsapp.net' }, message: { conversation: 'hola' } } });
  const tomados = await k.almacen.tomar(10, 3);
  assert.equal(tomados.filter((t) => t.org_id === 'A').length, 3);
  assert.equal(tomados.filter((t) => t.org_id === 'B').length, 1);
  tomados.forEach((t) => { const x = k.almacen.T.find((x) => x.id === t.id); x.estado = 'pendiente'; x.intentos = 0; });
  await k.correrTodo();
  const porClave = (c) => k.registros().filter((r) => r.headers['x-entrada-key'] === c);
  assert.equal(porClave('clave-A').length, 6); assert.equal(porClave('clave-B').length, 1);
  assert.ok(porClave('clave-A').every((r) => r.cuerpo.org === 'A'));
});

test('flujo apagado a mitad de la espera: no sigue', async () => {
  const k = armar();
  await k.llegada({ conversation: 'Hola' }); await k.hasta('charla');
  (await k.almacen.flujo('f1')).prendido = false;
  await k.correrTodo();
  assert.equal(k.registros().length, 0);
});

test('«Probar con un mensaje»: recorre el dibujo sin esperas y sin mandar nada, aunque el flujo esté apagado', async () => {
  const k = armar({ prendido: false });
  await k.almacen.encolar({ flujo: 'f1', org: ORG, paso: '__probar', datos: { texto: 'Hola, se cayó la cámara', corrida: 'c1', de: '+598 91 111 111' }, en: k.ahora() });
  const t0 = k.ahora(); await k.correrTodo();
  assert.equal(k.ahora(), t0, 'no espera los 4 minutos');
  assert.equal(k.registros().length, 0); assert.equal(k.enviados().length, 0);
  assert.equal(k.llamadas.some((l) => l.url.includes('findMessages')), false, 'no lee chats reales');
  assert.equal(k.llamadas.find((l) => l.cuerpo?.modo === 'contexto').cuerpo.de, '+59891111111', 'pregunta a Olumi por el número elegido');
  const R = k.almacen.R.filter((e) => e.corrida === 'c1');
  assert.equal(R.length, 11); assert.ok(R.every((e) => e.detalle.prueba));
  assert.match(R.at(-1).detalle.resumen, /^Habría contestado: «Hola Ana!/);
  assert.equal(await k.almacen.leer('f1', 'ult:59891111111'), undefined, 'no toca la memoria de los clientes');
  assert.ok(await k.almacen.leer('f1', 'prueba:ult:59891111111'));
});

test('un bloque desconocido o un paso que ya no está: queda en error sin reintentar', async () => {
  const k = armar({ def: dibujo((d, n) => { n('audio').bloque = 'no.existe'; }) });
  await k.llegada({ conversation: 'Hola' }); await k.correrTodo();
  const e = k.almacen.R.filter((r) => r.estado === 'error');
  assert.equal(e.length, 1); assert.match(e[0].detalle.error, /bloque desconocido/); assert.equal(e[0].detalle.final, true);
});

test('{{dato}} solo lee datos de los pasos anteriores', () => {
  const d = { ia: { respuesta: 'hola' }, lista: [1, 2] };
  assert.equal(plantilla('{{ia.respuesta}} {{lista|json}} {{nada.x}} {{constructor}} {{ia.__proto__}}', d), 'hola [1,2]   ');
});

test('el catálogo de la página y los bloques del motor coinciden, y la plantilla de Tickets está bien armada', () => {
  assert.deepEqual(Object.keys(catalogo.bloques).sort(), Object.keys(BLOQUES).sort());
  for (const [k, b] of Object.entries(catalogo.bloques)) {
    assert.ok(b.titulo && b.ayuda && catalogo.categorias[b.categoria] && catalogo.iconos[b.icono], k);
    assert.equal(!!BLOQUES[k].disparo, b.categoria === 'cuando', k);
  }
  for (const def of Object.values(plantillas)) {
    const ids = new Set(def.nodos.map((n) => n.id));
    assert.equal(ids.size, def.nodos.length);
    for (const n of def.nodos) assert.ok(catalogo.bloques[n.bloque], n.bloque);
    for (const e of def.enlaces) { assert.ok(ids.has(e.de) && ids.has(e.a)); assert.ok(catalogo.bloques[def.nodos.find((n) => n.id === e.de).bloque].salidas.includes(e.salida || 'sigue')); }
  }
});

test('claves: se guardan cifradas y solo se leen con la llave del servidor', () => {
  const llave = randomBytes(32), c = cifrar('secreto', llave);
  assert.notEqual(c, 'secreto'); assert.equal(descifrar(c, llave), 'secreto');
  assert.throws(() => descifrar(c, randomBytes(32)));
});
