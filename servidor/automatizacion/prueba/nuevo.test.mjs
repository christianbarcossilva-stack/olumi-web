// Pruebas de lo que sumó el motor 0.4 al juntarse: correo (IMAP), «Cada tanto», «Correr otro flujo», probar el borrador,
// probar conexiones, la revisión diaria y las pistas de «qué hacer» cuando algo falla. Sin red: todo simulado.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { EventEmitter } from 'node:events';
import { crearMotor, cargarDefiniciones } from '../motor.mjs';
import { memoria } from '../almacen.mjs';
import { leerMensaje, leerCorreo, palabras, direccion } from '../correo.mjs';
import { pista } from '../conexiones.mjs';

const { catalogo, plantillas } = cargarDefiniciones();
const ORG = 'org-a', OTRA = 'org-b', DUENO = '59812345678';
const CLAVES = { evolution: 'evo', entrada: 'ent', gemini: 'gem', groq: 'grq', anthropic: 'ant', correo: 'secreta' };
const nodo = (id, bloque, ajustes = {}) => ({ id, bloque, nombre: id, x: 0, y: 0, ajustes });
const flujo = (id, nodos, enlaces, extra = {}) => ({ id, org_id: ORG, nombre: id, prendido: true, modo: 'real', token: id.padEnd(32, '0').slice(0, 32), ajustes: {}, definicion: { nodos, enlaces }, ...extra });

function armar({ flujos, T0 = Date.UTC(2026, 11, 14, 12, 0), web = {}, correoDe, claves = { [ORG]: CLAVES, [OTRA]: CLAVES } } = {}) {
  let T = T0;
  const ahora = () => T, llamadas = [];
  const ok = (j, status = 200) => ({ ok: status < 400, status, text: async () => (typeof j === 'string' ? j : JSON.stringify(j)) });
  const red = async (url, o = {}) => {
    let cuerpo = o.body; try { cuerpo = JSON.parse(o.body); } catch { /* texto */ }
    llamadas.push({ url, cuerpo, headers: o.headers, metodo: o.method });
    for (const [k, f] of Object.entries(web)) if (url.includes(k)) return f(o, ok);
    if (url.includes('/instance/fetchInstances')) return ok([{ name: 'christian', connectionStatus: 'open', ownerJid: DUENO + '@s.whatsapp.net' }]);
    if (url.includes('/message/sendText/')) return ok({ key: { id: 'enviado' } });
    if (url.includes('/functions/v1/entrada')) return ok({ ok: true, nuevo: true, ticket: 'T-1', quienEs: {} });
    if (url.includes('api.groq.com/openai/v1/models')) return ok({ data: [{ id: 'a' }, { id: 'b' }] });
    if (url.includes('generativelanguage') || url.includes('api.anthropic.com')) return ok({ data: [] });
    throw new Error('url inesperada ' + url);
  };
  const almacen = memoria({ ahora, flujos, claves });
  const motor = crearMotor({ almacen, catalogo, plantillas, ahora, red, log: () => {}, resolver: async () => ['93.184.216.34'], leerCorreoDe: correoDe });
  const correrTodo = async () => { for (let i = 0; i < 400; i++) { if (!(await motor.vuelta())) { const p = almacen.T.filter((t) => t.estado === 'pendiente'); if (!p.length) return; T = Math.max(T, Math.min(...p.map((t) => t.correr_en))); } } };
  const enviados = () => llamadas.filter((l) => l.url.includes('/message/sendText/'));
  return { motor, almacen, llamadas, correrTodo, enviados, avanzar: (s) => (T += s * 1000) };
}

// ── Correo ──
const MAIL = [
  'From: =?UTF-8?B?QW5hIFDDqXJleg==?= <Ana@Cliente.com.uy>', 'To: ventas@unitytech.uy', 'Subject: =?iso-8859-1?Q?C=E1mara_del_galp=F3n?=', 'Message-ID: <abc@cliente>', 'Date: Mon, 14 Dec 2026 09:00:00 -0300',
  'Content-Type: multipart/mixed; boundary="XX"', '', '--XX', 'Content-Type: multipart/alternative; boundary=YY', '',
  '--YY', 'Content-Type: text/plain; charset=utf-8', 'Content-Transfer-Encoding: base64', '',
  Buffer.from('Hola, se cayó la cámara del galpón 3.\nNo graba desde las 9.\n\nEl lun, 13 dic 2026 a las 10:00, Soporte escribió:\n> ¿Podés reiniciarla?\n', 'utf8').toString('base64'),
  '--YY', 'Content-Type: text/html; charset=utf-8', '', '<p>Hola, se cay&oacute;</p>', '--YY--',
  '--XX', 'Content-Type: application/pdf; name="foto.pdf"', 'Content-Disposition: attachment; filename="foto.pdf"', 'Content-Transfer-Encoding: base64', '', 'JVBERi0=', '--XX--', ''].join('\r\n');

test('correo: lee el asunto y el nombre con tildes, saca lo citado, lista los adjuntos y reconoce los automáticos', () => {
  const m = leerMensaje(Buffer.from(MAIL, 'latin1'));
  assert.equal(m.de, 'ana@cliente.com.uy'); assert.equal(m.nombre, 'Ana Pérez'); assert.equal(m.asunto, 'Cámara del galpón');
  assert.equal(m.texto, 'Hola, se cayó la cámara del galpón 3.\nNo graba desde las 9.');
  assert.match(m.completo, /reiniciarla/); assert.deepEqual(m.adjuntos, ['foto.pdf']); assert.equal(m.automatico, false); assert.equal(m.id, 'abc@cliente');
  const qp = leerMensaje('From: Banco <no-reply@banco.com>\r\nSubject: Aviso\r\nContent-Type: text/plain; charset=iso-8859-1\r\nContent-Transfer-Encoding: quoted-printable\r\n\r\nSu se=F1al lleg=F3 =\r\nbien');
  assert.equal(qp.texto, 'Su señal llegó bien'); assert.equal(qp.automatico, true);
  const html = leerMensaje('From: a@b.com\r\nList-Unsubscribe: <x>\r\nContent-Type: text/html\r\n\r\n<style>p{}</style><p>Uno</p><p>Dos &amp; tres</p>');
  assert.equal(html.texto, 'Uno\nDos & tres'); assert.equal(html.automatico, true);
  assert.equal(palabras('=?utf-8?Q?Jos=C3=A9?= =?utf-8?Q?_Luis?='), 'José Luis'); assert.deepEqual(direccion('"Pérez, Ana" <A@B.uy>'), { email: 'a@b.uy', nombre: 'Pérez, Ana' });
});

// Un servidor IMAP de mentira: contesta lo justo, con el correo como «literal».
function imapFalso({ clave = 'secreta', validez = 7, uids = [5, 6, 7], cuerpo = MAIL } = {}) {
  const pedidos = [];
  const conectar = () => {
    const s = new EventEmitter(), dar = (t) => setImmediate(() => s.emit('data', Buffer.from(t, 'latin1')));
    s.destroy = () => {};
    s.write = (linea) => {
      const [tag, ...r] = linea.trim().split(' '), cmd = r.join(' '); pedidos.push(cmd.replace(/"[^"]*"$/, '"***"'));
      if (/^LOGIN/.test(cmd)) return dar(cmd.endsWith(`"${clave}"`) ? `${tag} OK listo\r\n` : `${tag} NO [AUTHENTICATIONFAILED] mal\r\n`);
      if (/^SELECT/.test(cmd)) return dar(`* ${uids.length} EXISTS\r\n* OK [UIDVALIDITY ${validez}] ok\r\n* OK [UIDNEXT ${Math.max(...uids) + 1}] ok\r\n${tag} OK [READ-WRITE] listo\r\n`);
      if (/^UID SEARCH/.test(cmd)) { const desde = Number(cmd.match(/UID (\d+):/)[1]); return dar(`* SEARCH ${uids.filter((u) => u >= desde).join(' ') || Math.max(...uids)}\r\n${tag} OK\r\n`); }
      if (/^UID FETCH/.test(cmd)) { const u = cmd.match(/FETCH (\d+)/)[1], b = Buffer.from(cuerpo, 'latin1'); return dar(`* 1 FETCH (UID ${u} BODY[]<0> {${b.length}}\r\n` + b.toString('latin1') + `)\r\n${tag} OK\r\n`); }
      dar(`${tag} OK\r\n`);
    };
    dar('* OK IMAP de prueba\r\n');
    return s;
  };
  return { conectar, pedidos };
}

test('IMAP: la primera vez solo anota dónde está la casilla; después trae lo nuevo sin marcarlo como leído; clave mala no reintenta', async () => {
  const srv = imapFalso(), base = { servidor: 'imap.ejemplo.com', usuario: 'ventas@unitytech.uy', clave: 'secreta', conectar: srv.conectar };
  const r1 = await leerCorreo(base);
  assert.deepEqual({ validez: r1.validez, ultimo: r1.ultimo, n: r1.mensajes.length }, { validez: 7, ultimo: 7, n: 0 });
  const r2 = await leerCorreo({ ...base, desde: { validez: 7, uid: 5 } });
  assert.deepEqual(r2.mensajes.map((m) => m.uid), [6, 7]); assert.equal(r2.ultimo, 7); assert.equal(r2.mensajes[0].asunto, 'Cámara del galpón');
  assert.ok(srv.pedidos.some((p) => /BODY\.PEEK/.test(p)), 'usa PEEK: no marca como leído');
  assert.ok(!srv.pedidos.some((p) => /STORE|EXPUNGE|DELETE/.test(p)), 'no cambia nada en la casilla');
  const r3 = await leerCorreo({ ...base, desde: { validez: 7, uid: 7 } });
  assert.equal(r3.mensajes.length, 0, 'n:* devuelve el último aunque sea viejo: se descarta');
  const r4 = await leerCorreo({ ...base, desde: { validez: 3, uid: 900 } });
  assert.equal(r4.mensajes.length, 0); assert.equal(r4.ultimo, 7, 'si la casilla se rearmó, empieza de nuevo sin traer lo viejo');
  await assert.rejects(leerCorreo({ ...base, clave: 'otra' }), (e) => /no aceptó el usuario o la clave/.test(e.message) && e.sinReintento === true);
  await assert.rejects(leerCorreo({ ...base, clave: 'con\nsalto' }), /salto de línea/);
});

test('«Llega un correo»: una corrida por cada correo nuevo; salta los automáticos y a los protegidos; si la casilla falla se anota y avisa una sola vez', async () => {
  const casilla = { validez: 1, uid: 10, nuevos: [], falla: null }, pedidos = [];
  const correoDe = async (o) => { pedidos.push(o); if (casilla.falla) throw new Error(casilla.falla); if (!o.desde) return { validez: 1, ultimo: casilla.uid, mensajes: [], primera: true };
    const m = casilla.nuevos.splice(0); if (m.length) casilla.uid = m.at(-1).uid; return { validez: 1, ultimo: casilla.uid, mensajes: m }; };
  const f = flujo('mail', [nodo('c', 'correo.entra', { servidor: 'imap.ejemplo.com', usuario: 'yo@unitytech.uy', cada: 2 }), nodo('f', 'contactos.filtrar', { nombres: ['Sofi'] }), nodo('p', 'olumi.crear', { titulo: '{{asunto}}', texto: '{{texto}}', contacto: '{{de}}', nombre: '{{nombre}}' })], [{ de: 'c', a: 'f' }, { de: 'f', a: 'p' }]);
  const k = armar({ flujos: [f], correoDe });
  await k.motor.reloj(); await k.motor.fondo();
  assert.equal(pedidos[0].clave, 'secreta'); assert.equal(pedidos[0].servidor, 'imap.ejemplo.com'); assert.equal(k.almacen.R.length, 0, 'la primera vez no arranca nada');
  const m = (uid, extra = {}) => ({ uid, de: 'ana@cliente.com', nombre: 'Ana', asunto: 'Cámara ' + uid, texto: 'No graba', completo: 'No graba', adjuntos: [], automatico: false, id: 'id' + uid, ...extra });
  casilla.nuevos = [m(11), m(12, { automatico: true }), m(13, { nombre: 'Sofi casa' }), m(14)];
  k.avanzar(60); await k.motor.reloj(); await k.motor.fondo();
  assert.equal(k.almacen.R.length, 0, 'todavía no pasaron los 2 minutos');
  k.avanzar(60); await k.motor.reloj(); await k.motor.fondo(); await k.correrTodo();
  const arranques = k.almacen.R.filter((r) => r.nodo === 'c');
  assert.deepEqual(arranques.map((r) => r.detalle.resumen), ['Llegó un correo de Ana: «Cámara 11»', 'Llegó un correo de Ana: «Cámara 14»']);
  assert.ok(!JSON.stringify(k.almacen.R).includes('Sofi'), 'del contacto protegido no queda rastro');
  const olumi = k.llamadas.filter((l) => l.url.includes('/entrada') && l.cuerpo.modo === 'registrar');   // (a las 9 además se prueban las conexiones)
  assert.equal(olumi.length, 2); assert.equal(olumi[0].cuerpo.email, 'ana@cliente.com'); assert.equal(olumi[0].cuerpo.canal, 'mail'); assert.equal(olumi[0].cuerpo.titulo, 'Cámara 11');
  assert.deepEqual(pedidos.at(-1).desde, { validez: 1, uid: 10 });
  for (const f of ['tardó demasiado', 'tardó demasiado', null, 'tardó demasiado', null]) { casilla.falla = f; k.avanzar(120); await k.motor.reloj(); await k.motor.fondo(); }
  assert.ok(!k.almacen.R.some((r) => r.estado === 'error') && !k.enviados().length, 'un tropiezo que se arregla solo no se anota ni se avisa');
  casilla.falla = 'el correo no aceptó el usuario o la clave';
  for (let i = 0; i < 3; i++) { k.avanzar(120); await k.motor.reloj(); await k.motor.fondo(); }
  const errores = k.almacen.R.filter((r) => r.estado === 'error');
  assert.equal(errores.length, 1, 'el mismo error no se repite en cada vuelta'); assert.match(errores[0].detalle.pista, /Conexiones/);
  assert.equal(k.enviados().length, 1); assert.match(k.enviados()[0].cuerpo.text, /no puede leer el correo/);
  casilla.falla = null; casilla.nuevos = [m(15)];
  k.avanzar(120); await k.motor.reloj(); await k.motor.fondo();
  assert.equal(k.almacen.R.filter((r) => r.nodo === 'c' && r.estado === 'ok').length, 3, 'cuando vuelve, sigue desde donde estaba');
  assert.equal(pedidos.at(-1).desde.uid, 14);
});

test('«Llega un correo»: un servidor interno no se acepta', async () => {
  const f = flujo('mail', [nodo('c', 'correo.entra', { servidor: 'localhost', usuario: 'x' })], []);
  const k = armar({ flujos: [f], correoDe: async () => { throw new Error('no debería llamarse'); } });
  await k.motor.reloj(); await k.motor.fondo();
  assert.match(k.almacen.R[0].detalle.error, /no es una dirección pública válida/);
});

test('«Cada tanto»: arranca una vez por tramo, no una por minuto', async () => {
  const f = flujo('cada', [nodo('c', 'disparo.cada', { cada: 5, unidad: 'minutos' }), nodo('d', 'datos.editar', { valores: { visto: '{{hora}}' } })], [{ de: 'c', a: 'd' }]);
  const k = armar({ flujos: [f] });
  for (let i = 0; i < 11; i++) { await k.motor.reloj(); k.avanzar(60); }
  assert.equal(k.almacen.R.filter((r) => r.nodo === 'c').length, 3, 'minutos 0, 5 y 10');
  assert.equal(k.almacen.R[0].detalle.resumen, 'Pasaron 5 min');
  await k.correrTodo();
  assert.match(k.almacen.R.find((r) => r.nodo === 'd').detalle.resumen, /visto = «09:00»/);
});

test('«Correr otro flujo»: solo de la misma empresa y que empiece con «Cuando lo llama otro flujo»; en sombra el llamado tampoco manda nada', async () => {
  const sub = flujo('sub', [nodo('t', 'disparo.flujo'), nodo('w', 'whatsapp.enviar', { instancia: 'christian', numero: '59891111111', texto: 'Hola {{quien}} ({{extra}})' })], [{ de: 't', a: 'w' }]);
  const ajeno = flujo('ajeno', [nodo('t', 'disparo.flujo')], [], { org_id: OTRA });
  const sinDisparo = flujo('sin', [nodo('t', 'disparo.aviso')], []);
  const principal = (id, destino, extra) => flujo(id, [nodo('a', 'disparo.aviso'), nodo('l', 'flujo.llamar', { flujo: destino, datos: { extra: '{{aviso.n}}' } })], [{ de: 'a', a: 'l' }], extra);
  const k = armar({ flujos: [sub, ajeno, sinDisparo, principal('p1', 'sub'), principal('p2', 'ajeno'), principal('p3', 'sin'), principal('p4', 'sub', { modo: 'sombra' }), principal('p5', 'p5')] });
  await k.motor.webhook(principal('p1').token, { quien: 'Ana', n: 7 }); await k.correrTodo();
  assert.equal(k.enviados().length, 1); assert.equal(k.enviados()[0].cuerpo.text, 'Hola  (7)', 'recibe los datos del flujo que llama y los de más');
  assert.match(k.almacen.R.find((r) => r.flujo_id === 'p1' && r.nodo === 'l').detalle.resumen, /Arrancó «sub»/);
  assert.match(k.almacen.R.find((r) => r.flujo_id === 'sub' && r.nodo === 't').detalle.resumen, /Lo llamó «p1»/);
  for (const [id, re] of [['p2', /otra empresa/], ['p3', /no empieza con/], ['p5', /no existe/]]) {
    await k.motor.webhook(principal(id).token, {}); await k.correrTodo();
    const e = k.almacen.R.find((r) => r.flujo_id === id && r.estado === 'error');
    assert.match(e.detalle.error, re, id); assert.equal(e.detalle.final, true); assert.match(e.detalle.pista, /Correr otro flujo/);
  }
  assert.equal(k.enviados().length, 1);
  await k.motor.webhook(principal('p4').token, { n: 1 }); await k.correrTodo();
  assert.equal(k.enviados().length, 1, 'el flujo en sombra llama, pero el llamado no manda nada');
  assert.equal(k.almacen.R.filter((r) => r.flujo_id === 'sub' && r.nodo === 'w').at(-1).detalle.sombra, true);
});

test('borrador y publicado: los mensajes de verdad usan lo publicado; «Probar el borrador» corre el borrador sin publicarlo', async () => {
  const pub = { nodos: [nodo('a', 'disparo.aviso'), nodo('d', 'datos.editar', { valores: { v: 'publicado' } })], enlaces: [{ de: 'a', a: 'd' }] };
  const bor = { nodos: [nodo('a', 'disparo.aviso'), nodo('d', 'datos.editar', { valores: { v: 'borrador {{aviso.x}}' } }), nodo('n', 'calcular', { formula: '1 + 1' })], enlaces: [{ de: 'a', a: 'd' }, { de: 'd', a: 'n' }] };
  const f = { ...flujo('f', pub.nodos, pub.enlaces), borrador: bor };
  const k = armar({ flujos: [f] });
  await k.motor.webhook(f.token, { x: 1 }); await k.correrTodo();
  assert.match(k.almacen.R.at(-1).detalle.resumen, /v = «publicado»/);
  await k.almacen.encolar({ flujo: 'f', org: ORG, paso: '__probar', datos: { texto: '{"x": 5}', borrador: true, corrida: 'c-b' } }); await k.correrTodo();
  const R = k.almacen.R.filter((r) => r.corrida === 'c-b');
  assert.match(R.find((r) => r.nodo === 'd').detalle.resumen, /v = «borrador 5»/, 'usa el borrador y el JSON de la prueba como aviso');
  assert.ok(R.some((r) => r.nodo === 'n'), 'el paso que solo está en el borrador corrió');
  assert.match(R.find((r) => r.nodo === 'a').detalle.resumen, /^Prueba del borrador/);
  await k.almacen.encolar({ flujo: 'f', org: ORG, paso: '__probar', datos: { texto: 'hola', corrida: 'c-p' } }); await k.correrTodo();
  assert.ok(!k.almacen.R.some((r) => r.corrida === 'c-p' && r.nodo === 'n'), 'sin pedir el borrador, la prueba usa lo publicado');
});

test('probar una conexión: guarda si anda y por qué no; la revisión de cada día avisa solo cuando una que andaba deja de andar', async () => {
  let groq = 200;
  const k = armar({ flujos: [], claves: { [ORG]: { groq: 'g', evolution: 'e', mimodulo: 'x' } }, web: { 'api.groq.com/openai/v1/models': (o, ok) => ok(groq === 200 ? { data: [1, 2] } : 'no', groq) } });
  const probar = async (nombre) => { await k.almacen.encolar({ org: ORG, paso: '__clave', datos: { nombre } }); await k.correrTodo(); return k.almacen.P.get(ORG + '|' + nombre); };
  assert.deepEqual(await probar('groq'), { ok: true, detalle: 'Responde · 2 modelos' });
  assert.deepEqual(await probar('evolution'), { ok: true, detalle: 'christian: conectado' });
  assert.deepEqual(await probar('mimodulo'), { ok: true, detalle: 'Guardada y legible por el motor' });
  assert.equal((await probar('nohay')).ok, false);
  assert.equal(await k.motor.revisarConexiones(), 0); assert.equal(k.enviados().length, 0);
  groq = 401;
  assert.equal(await k.motor.revisarConexiones(), 1);
  assert.match(k.almacen.P.get(ORG + '|groq').detalle, /rechazó la clave/);
  assert.equal(k.enviados().length, 1); assert.match(k.enviados()[0].cuerpo.text, /la conexión «groq» dejó de andar/);
  assert.equal(await k.motor.revisarConexiones(), 0, 'al otro día no vuelve a avisar por la misma');
  assert.equal(k.enviados().length, 1);
});

test('«qué hacer» en palabras para los errores más comunes; en el registro y en el aviso de tres fallas', async () => {
  assert.match(pista('falta la clave «groq» de esta empresa'), /cargar la clave «groq»/);
  assert.match(pista('api.x.com respondió 401: no'), /rechazó la clave/); assert.match(pista('x respondió 503: caído'), /reintenta solo/);
  assert.match(pista('The operation was aborted due to timeout'), /tardó demasiado/); assert.match(pista('fórmula: falta «)»'), /Calcular/);
  assert.equal(pista('algo rarísimo'), '');
  const f = flujo('f', [nodo('a', 'disparo.aviso'), nodo('w', 'web.pedido', { url: 'https://api.ejemplo.com/x', conexion: 'noexiste' })], [{ de: 'a', a: 'w' }]);
  const k = armar({ flujos: [f] });
  for (let i = 0; i < 3; i++) { await k.motor.webhook(f.token, {}); await k.correrTodo(); }
  const e = k.almacen.R.filter((r) => r.estado === 'error');
  assert.equal(e.length, 3); assert.match(e[0].detalle.pista, /Conexiones/); assert.equal(e[0].detalle.de, 4);
  assert.equal(k.enviados().length, 1); assert.match(k.enviados()[0].cuerpo.text, /👉 Falta cargar la clave «noexiste»/); assert.match(k.enviados()[0].cuerpo.text, /#flujo=f/);
});

test('«Crear pedido en Olumi» con «Solo guardar en la charla»: no crea pedido', async () => {
  const f = flujo('f', [nodo('a', 'disparo.aviso'), nodo('o', 'olumi.crear', { solo_guardar: true, autor: 'christian', contacto: '{{de}}', texto: '{{texto}}' })], [{ de: 'a', a: 'o' }]);
  const k = armar({ flujos: [f] });
  await k.motor.webhook(f.token, { texto: 'Te paso el presupuesto mañana', de: '+59891111111' }); await k.correrTodo();
  const c = k.llamadas.find((l) => l.url.includes('/entrada')).cuerpo;
  assert.equal(c.soloGuardar, true); assert.equal(c.autor, 'christian'); assert.equal(c.de, '+59891111111'); assert.equal(c.registrar, undefined);
  assert.match(k.almacen.R.at(-1).detalle.resumen, /sin crear pedido/);
});

test('un agente usa un módulo propio como herramienta: completa sus campos, y si el módulo cambia algo afuera en prueba no se manda', async () => {
  const modulos = [
    { slug: 'stock', titulo: 'Consultar stock', ayuda: 'Dice cuántas unidades hay de un producto.', conexion: 'almacen', guardar_en: 'stock', campos: [{ k: 'producto', l: 'Código del producto', d: '' }], pedido: { metodo: 'GET', url: 'https://api.ejemplo.com/stock/{{producto}}' } },
    { slug: 'reservar', titulo: 'Reservar producto', conexion: 'almacen', campos: [{ k: 'producto', l: 'Código', d: '' }], pedido: { metodo: 'POST', url: 'https://api.ejemplo.com/reservas', cuerpo: '{"p":{{producto|json}}}' } }];
  const turno = (texto, llamadas = []) => ({ choices: [{ message: { content: texto, tool_calls: llamadas.map(([name, args], i) => ({ id: 'c' + i, type: 'function', function: { name, arguments: JSON.stringify(args) } })) } }], usage: { prompt_tokens: 10, completion_tokens: 5 } });
  const turnos = [turno('', [['mod_stock', { producto: 'CAM-4K' }], ['mod_reservar', { producto: 'CAM-4K' }]]), turno('Hay 7 y te reservé una.')], llamadas = [];
  const red = async (url, o = {}) => {
    llamadas.push({ url, metodo: o.method, headers: o.headers, body: o.body });
    if (url.includes('api.groq.com')) return { ok: true, status: 200, text: async () => JSON.stringify(turnos.shift()) };
    if (url.includes('/stock/')) return { ok: true, status: 200, text: async () => '{"unidades":7}' };
    throw new Error('no debería salir: ' + url);
  };
  const ag = { id: 'ag1', org_id: ORG, nombre: 'Vendedor', prendido: true, config: { instrucciones: 'Vendé.', modelos: ['groq:openai/gpt-oss-120b'], herramientas: { mod_stock: { on: true }, mod_reservar: { on: true }, mod_noexiste: { on: true } }, tope_usd: 5 } };
  const almacen = memoria({ agentes: [ag], modulos, claves: { [ORG]: { groq: 'g', almacen: 'k-alm' } } });
  const motor = crearMotor({ almacen, catalogo, plantillas, red, log: () => {}, resolver: async () => ['93.184.216.34'] });
  await almacen.encolar({ org: ORG, agente: 'ag1', paso: '__agente', datos: { mensaje: '¿Hay cámaras 4K?', contacto: 'prueba', corrida: 'c1', prueba: true } });
  while (await motor.vuelta());
  const r = almacen.R.at(-1), pedido = JSON.parse(llamadas[0].body);
  assert.equal(r.detalle.respuesta, 'Hay 7 y te reservé una.', JSON.stringify(r.detalle));
  assert.deepEqual(pedido.tools.map((t) => t.function.name), ['mod_stock', 'mod_reservar'], 'el módulo que no existe no se ofrece');
  assert.equal(pedido.tools[0].function.parameters.properties.producto.description, 'Código del producto');
  const stock = llamadas.find((l) => l.url.includes('/stock/'));
  assert.equal(stock.url, 'https://api.ejemplo.com/stock/CAM-4K'); assert.equal(stock.headers.authorization, 'Bearer k-alm');
  assert.ok(!llamadas.some((l) => l.url.includes('/reservas')), 'en la prueba, el POST no sale');
  assert.deepEqual(r.detalle.usadas.map((u) => u.resumen), ['Usó «Consultar stock»', 'Usó «Reservar producto»']);
  assert.deepEqual(JSON.parse(JSON.parse(llamadas.at(-1).body).messages.find((m) => m.role === 'tool').content), { unidades: 7 });
});

test('plantillas: todas usan bloques y salidas que existen, sus cables llegan a un paso y los datos {{…}} salen de algún paso anterior o del disparador', () => {
  const salidas = (n) => [...catalogo.bloques[n.bloque].salidas, ...(n.ajustes?.si_falla === 'error' ? ['error'] : [])];
  for (const p of catalogo.plantillas) {
    const d = plantillas[p.id]; assert.ok(d, `falta el archivo de la plantilla ${p.id}`); assert.ok(catalogo.bloques[p.b], `${p.id}: ícono`);
    const ids = new Set(d.nodos.map((n) => n.id));
    assert.equal(ids.size, d.nodos.length, `${p.id}: ids repetidos`);
    assert.equal(d.nodos.filter((n) => catalogo.bloques[n.bloque]?.categoria === 'cuando').length, 1, `${p.id}: un solo disparador`);
    for (const n of d.nodos) { assert.ok(catalogo.bloques[n.bloque], `${p.id}: bloque ${n.bloque}`); assert.match(n.id, /^[a-z0-9_-]{1,40}$/); }
    for (const e of d.enlaces) { assert.ok(ids.has(e.de) && ids.has(e.a), `${p.id}: cable suelto`); assert.ok(salidas(d.nodos.find((n) => n.id === e.de)).includes(e.salida || 'sigue'), `${p.id}: salida «${e.salida}» de ${e.de}`); }
  }
});

test('plantilla «Asistente de una app»: contesta en el momento lo que dice el agente, y si el agente falla responde 503 con un texto claro', async () => {
  const d = structuredClone(plantillas.app); d.nodos.find((n) => n.id === 'agente').ajustes.agente = 'ag1';
  const f = { ...flujo('app', d.nodos, d.enlaces), modo: 'real' };
  let caido = false;
  const red = async (url) => { if (url.includes('api.groq.com')) return caido ? { ok: false, status: 500, text: async () => 'caído' } : { ok: true, status: 200, text: async () => JSON.stringify({ choices: [{ message: { content: 'Tenés 3 visitas hoy.' } }], usage: {} }) }; throw new Error('url ' + url); };
  const almacen = memoria({ flujos: [f], agentes: [{ id: 'ag1', org_id: ORG, nombre: 'Carolina', prendido: true, config: { instrucciones: 'Sos Carolina.', modelos: ['groq:openai/gpt-oss-120b'], herramientas: {} } }], claves: { [ORG]: { groq: 'g' } } });
  const motor = crearMotor({ almacen, catalogo, plantillas, red, log: () => {} });
  const r = await motor.webhook(f.token, { mensaje: '¿Qué tengo hoy?' });
  assert.deepEqual([r.status, r.cuerpo], [200, { respuesta: 'Tenés 3 visitas hoy.' }]);
  caido = true;
  const r2 = await motor.webhook(f.token, { mensaje: '¿Y mañana?' });
  assert.equal(r2.status, 503); assert.match(r2.cuerpo.error, /No pude contestar/);
});

// El almacén de verdad habla con la base por HTTP (PostgREST). Acá se simula cómo contesta: guardar sin pedir la fila de vuelta
// devuelve 201 o 204 SIN cuerpo, y eso no puede tomarse como un error (pasó el 12/12 al instalar en el servidor).
test('almacén de la base: respuestas sin cuerpo (201, 204) no son errores; los errores dicen qué pasó; las claves se abren', async () => {
  const { supabase, cifrar } = await import('../almacen.mjs');
  const llave = Buffer.alloc(32, 7), pedidos = [];
  const red = async (url, o) => {
    const ruta = url.split('/rest/v1/')[1]; pedidos.push([o.method, ruta.split('?')[0], o.headers.prefer || '', o.body ? JSON.parse(o.body) : null]);
    const r = (status, txt = '') => ({ ok: status < 400, status, text: async () => txt });
    if (o.method === 'POST' && ruta === 'rpc/auto_tomar') return r(200, JSON.stringify([{ id: 5, paso: 'a', flujo_id: 'f', org_id: 'o', intentos: 1, datos: {} }]));
    if (o.method === 'POST' && ruta === 'rpc/auto_sumar_gasto') return r(200, 'true');
    if (o.method === 'POST') return r(201);
    if (o.method === 'PATCH' || o.method === 'DELETE') return r(204);
    if (ruta.startsWith('auto_estado')) return r(200, JSON.stringify([{ valor: { n: 3 } }]));
    if (ruta.startsWith('auto_claves')) return r(200, JSON.stringify([{ nombre: 'groq', valor: cifrar('gsk-123', llave) }, { nombre: 'rota', valor: 'no-se-puede-abrir' }]));
    if (ruta.startsWith('auto_flujos?id=eq.nohay')) return r(200, '[]');
    if (ruta.startsWith('auto_flujos?id=eq.mal')) return r(500, '{"message":"se cayó"}');
    return r(200, JSON.stringify([{ id: 'f', nombre: 'Flujo' }]));
  };
  const a = supabase('http://base', 'clave-de-servicio', llave, red);
  assert.equal(await a.encolar({ flujo: 'f', org: 'o', paso: 'a', datos: {}, en: 0 }), null);
  assert.equal(await a.registrar({ flujo_id: 'f', estado: 'ok' }), null);
  assert.equal(await a.guardar('f', 'k', 1), null); assert.equal(await a.guardar('f', 'bloq:598', null), null); assert.deepEqual(pedidos.at(-1).slice(0, 2), ['DELETE', 'auto_estado'], 'guardar «nada» borra la fila');
  assert.equal(await a.cerrar(5, 'listo'), null);
  assert.equal(await a.latido('0.4.0'), null); assert.equal(await a.claveProbada('o', 'groq', true, 'Responde'), null); assert.equal(await a.pedirAprobacion({ resumen: 'x' }), null);
  await a.limpiar();
  assert.equal((await a.tomar(10, 3))[0].id, 5); assert.equal(await a.sumarGasto('o', 0), true);
  assert.deepEqual(await a.leer('f', 'k'), { n: 3 }); assert.equal((await a.flujo('f')).nombre, 'Flujo'); assert.equal(await a.flujo('nohay'), null);
  assert.deepEqual(await a.claves('o'), { groq: 'gsk-123' }, 'la que no se puede abrir se saltea');
  await assert.rejects(a.flujo('mal'), /la base respondió 500 en GET auto_flujos: .*se cayó/);
  assert.ok(pedidos.every(([, , , c]) => !JSON.stringify(c || '').includes('gsk-123')), 'la clave abierta nunca vuelve a la base');
  assert.equal(pedidos.find(([m, r]) => m === 'POST' && r === 'auto_trabajos')[2], 'return=minimal');
});

test('datos fijados: en una prueba el paso no corre y devuelve lo fijado; en un mensaje de verdad se ignoran', async () => {
  const fij = { d: { ia: { carril: 'soporte' } }, salida: 'si', resumen: 'carril soporte' };
  const nodos = [nodo('a', 'disparo.aviso'), { ...nodo('p', 'calcular', { formula: '1 / 0 + ' }), fijado: fij }, nodo('s', 'datos.editar', { valores: { v: 'va {{ia.carril}}' } })];
  const f = flujo('f', nodos, [{ de: 'a', a: 'p' }, { de: 'p', a: 's', salida: 'si' }, { de: 'p', a: 's', salida: 'sigue' }]);
  const k = armar({ flujos: [f] });
  await k.almacen.encolar({ flujo: 'f', org: ORG, paso: '__probar', datos: { texto: '{}', corrida: 'c-f' } }); await k.correrTodo();
  const R = k.almacen.R.filter((r) => r.corrida === 'c-f');
  assert.match(R.find((r) => r.nodo === 'p').detalle.resumen, /^Datos fijados: carril soporte/);
  assert.equal(R.find((r) => r.nodo === 'p').detalle.salida, 'si', 'sale por la salida fijada');
  assert.match(R.find((r) => r.nodo === 's').detalle.resumen, /v = «va soporte»/, 'lo de abajo recibe lo fijado');
  await k.motor.webhook(f.token, {}); await k.correrTodo();
  const real = k.almacen.R.filter((r) => r.corrida !== 'c-f' && r.nodo === 'p').at(-1);
  assert.ok(!/Datos fijados/.test(real.detalle.resumen || real.detalle.error || ''), 'en un mensaje de verdad el paso corre como siempre');
});


// ── Motor 0.6 · el paso «Código»: JavaScript encerrado en un proceso aparte (codigo.mjs) ──
import { correrCodigo } from '../codigo.mjs';

test('código: devuelve un valor, lee los datos, acepta await y anota con console.log', async () => {
  assert.deepEqual(await correrCodigo('return datos.a + datos.b', { a: 2, b: 3 }), { valor: 5, registro: [] });
  const r = await correrCodigo('const t = datos.items.reduce((s, i) => s + i.precio * i.cant, 0); console.log("total", t); return { total: t, iva: await Promise.resolve(Math.round(t * 0.22)) }', { items: [{ precio: 100, cant: 2 }, { precio: 50, cant: 1 }] });
  assert.deepEqual(r, { valor: { total: 250, iva: 55 }, registro: ['total 250'] });
  assert.equal((await correrCodigo('const a = 1', {})).valor, null);
});

test('código: los errores se dicen en palabras y con la línea', async () => {
  await assert.rejects(correrCodigo('const a = 1;\nconst b = ;\nreturn a', {}), /mal escrito en la línea 2/);
  await assert.rejects(correrCodigo('throw new Error("no hay stock")', {}), /no hay stock/);
  await assert.rejects(correrCodigo('return precio * 2', {}), /«precio» no existe \(los datos del flujo se leen como datos\.precio\)/);
  await assert.rejects(correrCodigo('return datos.cliente.nombre', {}), /se quiso leer «nombre» de algo que está vacío/);
  await assert.rejects(correrCodigo('const o = {}; o.o = o; return o', {}), /texto, número, lista u objeto simple/);
  await assert.rejects(correrCodigo('return "x".repeat(400000)', {}), /demasiado/);
  await assert.rejects(correrCodigo('await new Promise(() => {})', {}), /no terminó/);
});

test('código: se corta por tiempo y por memoria, también si el bucle es con await', async () => {
  await assert.rejects(correrCodigo('while (true) {}', {}, { tope: 1 }), /tardó más de 1 segundo/);
  await assert.rejects(correrCodigo('while (true) { await 0 }', {}, { tope: 1 }), /tardó más de 1 segundo/);
  await assert.rejects(correrCodigo('const a = []; while (true) a.push(new Array(1e6).fill(7))', {}, { tope: 10 }), /sin memoria/);
});

test('código: encerrado — sin require, process, fetch, relojes, eval, import ni salida por los constructores', async () => {
  assert.equal((await correrCodigo('return [typeof require, typeof process, typeof fetch, typeof setTimeout, typeof globalThis.global, typeof Buffer].join()', {})).valor, 'undefined,undefined,undefined,undefined,undefined,undefined');
  for (const c of ['return eval("1+1")', 'return new Function("return 1")()', 'return this.constructor.constructor("return process")()', 'return (async () => {}).constructor("return process")()',
    'try { null.x } catch (e) { return e.constructor.constructor("return process")() }', 'function r() { r() } try { r() } catch (e) { return e.constructor.constructor("return process")() }'])
    await assert.rejects(correrCodigo(c, {}), /eval y Function no están permitidos/, c);
  for (const m of ['node:fs', 'node:net', 'node:child_process']) await assert.rejects(correrCodigo(`return Object.keys(await import("${m}")).length`, {}), /import no está permitido/);
  // Un «then» armado para recibir una función del proceso que aloja: tampoco sale.
  assert.match((await correrCodigo('return { then(ok) { try { ok(ok.constructor("return process.version")()) } catch (e) { ok("frenado: " + e.message) } } }', {})).valor, /^frenado/);
  // La pila de llamadas no entrega funciones ni objetos de afuera.
  const pila = (await correrCodigo('Error.prepareStackTrace = (e, f) => f.map((c) => { let a, b; try { a = c.getFunction(); } catch {} try { b = c.getThis(); } catch {} return typeof a + typeof b; }); return new Error().stack', {})).valor;
  assert.ok(pila.length && pila.every((x) => x === 'undefinedundefined'), JSON.stringify(pila));
});

test('código: no hereda las variables de entorno del motor (ahí viven las claves)', async () => {
  process.env.GIRVO_SECRETO_DE_PRUEBA = 'no-deberia-verse';
  try { assert.equal((await correrCodigo('return typeof process === "undefined" ? "sin process" : JSON.stringify(process.env)', {})).valor, 'sin process'); }
  finally { delete process.env.GIRVO_SECRETO_DE_PRUEBA; }
});

test('código en un flujo: guarda lo que devuelve para el paso siguiente y un error no se reintenta', async () => {
  const f = flujo('cod', [nodo('a', 'disparo.aviso'), nodo('b', 'codigo', { codigo: 'console.log("llegó", datos.texto); return datos.texto.split(" ").length', guardar_en: 'palabras' }), nodo('c', 'codigo', { codigo: 'return datos.palabras * 2 + noExiste' })],
    [{ de: 'a', a: 'b', salida: 'sigue' }, { de: 'b', a: 'c', salida: 'sigue' }]);
  const k = armar({ flujos: [f] });
  await k.almacen.encolar({ flujo: 'cod', org: ORG, paso: '__probar', datos: { texto: '{"texto":"uno dos tres"}', corrida: 'c-cod' } }); await k.correrTodo();
  const R = k.almacen.R.filter((r) => r.corrida === 'c-cod'), b = R.find((r) => r.nodo === 'b').detalle, c = R.filter((r) => r.nodo === 'c');
  assert.match(b.resumen, /Devolvió 3 · anotó: llegó uno dos tres/);
  assert.equal(c.length, 1, 'un error de código no se reintenta');
  assert.match(c[0].detalle.error, /código: «noExiste» no existe/);
  assert.match(pista('código: «x» no existe'), /Código/);
});
