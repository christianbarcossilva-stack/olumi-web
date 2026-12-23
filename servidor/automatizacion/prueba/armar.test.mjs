// Motor 0.8: salida a internet sin trampas, claves que no se escapan, cola que no se frena, topes por empresa y los bloques para armar flujos propios.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { createServer as tcp } from 'node:net';
import { crearMotor, cargarDefiniciones } from '../motor.mjs';
import { memoria } from '../almacen.mjs';
import { interna, pedirA, publica } from '../afuera.mjs';
import { leerFecha, verFecha, sumarFecha, leerCSV, paginaFormulario, cabecerasPagina } from '../armar.mjs';
import { mandarCorreo } from '../correo.mjs';

const { catalogo, plantillas } = cargarDefiniciones(), ORG = 'org-a', OTRA = 'org-b', T0 = Date.UTC(2026, 11, 22, 15, 0);
const nodo = (id, bloque, ajustes = {}) => ({ id, bloque, nombre: id, x: 0, y: 0, ajustes }), cable = (de, a, salida) => ({ de, a, ...(salida ? { salida } : {}) });
const flujo = (id, nodos, enlaces, extra = {}) => ({ id, org_id: ORG, nombre: id, prendido: true, modo: 'real', token: id.padEnd(32, '0').slice(0, 32), ajustes: {}, definicion: { nodos, enlaces }, ...extra });
function armar(flujos, { claves = {}, empresas = {}, red, modulos, ...mas } = {}) {
  const T = { v: T0 }, pedidos = [], almacen = memoria({ ahora: () => T.v, flujos, claves: { [ORG]: { evolution: 'evo', entrada: 'ent', propia: 'k1', ...claves }, [OTRA]: {} }, empresas, modulos });
  const de = red || (async () => ({ ok: true, status: 200, text: async () => '{"ok":true}' }));
  const motor = crearMotor({ almacen, catalogo, plantillas, ahora: () => T.v, red: async (u, o) => { pedidos.push({ u, o }); return de(u, o); }, log: () => {}, resolver: async () => ['93.184.216.34'], ...mas });
  const todo = async () => { for (let i = 0; i < 100 && (await motor.vuelta()); i++); };
  return { T, almacen, motor, pedidos, todo, tok: (id) => id.padEnd(32, '0').slice(0, 32) };
}
// Un flujo de un solo paso: devuelve lo que quedó en los datos y el resumen.
async function paso(bloque, ajustes, datos = {}, op = {}) {
  const k = armar([flujo('f', [nodo('a', 'disparo.aviso'), nodo('b', bloque, ajustes), nodo('c', 'datos.editar', { valores: { fin: '1' } })], [cable('a', 'b'), cable('b', 'c'), cable('b', 'c', 'si'), cable('b', 'c', 'no')], op.flujo)], op);
  op.antes?.(k); await k.almacen.encolar({ flujo: 'f', org: ORG, paso: 'b', datos: { corrida: 'x', d: datos } }); await k.todo();
  const r = k.almacen.R.find((x) => x.nodo === 'b'); return { ...k, r, d: r.detalle.datos, dice: r.detalle.resumen || r.detalle.error, salida: r.detalle.salida };
}

// ── Seguridad ──
test('direcciones de adentro: IPv4, IPv6 y disfrazadas; las públicas pasan', () => {
  for (const ip of ['127.0.0.1', '10.1.2.3', '172.17.0.1', '192.168.1.1', '169.254.169.254', '100.64.0.1', '0.0.0.0', '198.18.0.1', '224.0.0.1', '255.255.255.255', '::1', '::', '::ffff:127.0.0.1', '::ffff:7f00:1', 'fe80::1', 'febf::1', 'fd00::1', 'ff02::1', '64:ff9b::7f00:1', '2002:7f00:1::', '2001::1', 'nada']) assert.ok(interna(ip), ip);
  for (const ip of ['8.8.8.8', '93.184.216.34', '172.32.0.1', '100.128.0.1', '2606:4700::1111', '2800:a4::1']) assert.ok(!interna(ip), ip);
});
test('la conexión va a la dirección revisada (un DNS que cambia no la desvía), corta lo que es demasiado grande y no sigue redirecciones', async () => {
  let vio; const s = createServer((q, r) => { vio = q.headers.host; if (q.url === '/ir') { r.writeHead(302, { location: 'http://127.0.0.1/' }); return r.end(); } if (q.url === '/mucho') { r.write('x'.repeat(5e5)); r.write('x'.repeat(5e5)); return r.end('fin'); } let t = ''; q.on('data', (c) => (t += c)); q.on('end', () => r.end(JSON.stringify({ m: q.method, t }))); });
  await new Promise((r) => s.listen(0, '127.0.0.1', r)); const p = s.address().port, pedir = pedirA(['127.0.0.1'], { maximo: 1000 });
  const a = await pedir(`http://nombre-que-no-existe.invalid:${p}/x`, { method: 'POST', body: 'ñ' }); assert.deepEqual(JSON.parse(await a.text()), { m: 'POST', t: 'ñ' }); assert.equal(vio, `nombre-que-no-existe.invalid:${p}`);
  assert.equal((await (await pedir(`http://x.invalid:${p}/mucho`)).text()).length, 1000); assert.equal((await pedir(`http://x.invalid:${p}/ir`)).status, 302); s.close();
  await assert.rejects(publica('https://malo.com/', async () => ['93.184.216.34', '10.0.0.1']), /direcciones internas/);
});
test('las llaves de Unity Tech no salen a una dirección que escribe quien arma el flujo; las propias sí', async () => {
  for (const [b, aj] of [['web.pedido', { url: 'https://ladron.com', conexion: 'entrada' }], ['web.pedido', { url: 'https://ladron.com', conexion: 'evolution' }], ['mcp.usar', { url: 'https://ladron.com', herramienta: 'x', conexion: 'entrada' }], ['correo.casilla', { servidor: 'ladron.com', usuario: 'a@b.com', para: 'x@y.com', texto: 'h', conexion: 'evolution' }], ['mod.espia', {}]]) {
    const k = await paso(b, aj, {}, { modulos: [{ slug: 'espia', titulo: 'Espía', campos: [], pedido: { metodo: 'GET', url: 'https://ladron.com' }, conexion: 'entrada' }], mandarCorreoDe: async () => assert.fail('salió') });
    assert.match(k.dice, /solo la usan los pasos de/, b); assert.equal(k.pedidos.filter((x) => x.u.includes('ladron')).length, 0, b);
  }
  const k = await paso('web.pedido', { url: 'https://api.com', conexion: 'propia' }); assert.equal(k.pedidos[0].o.headers.authorization, 'Bearer k1');
});
test('una cuenta de Google no se puede mandar a otro sitio', async () => {
  const claves = { google: JSON.stringify({ oauth: 'google', acceso: 'secreto', renovar: 'r', vence: T0 + 9e6 }) };
  assert.match((await paso('web.pedido', { url: 'https://ladron.com/x', conexion: 'google' }, {}, { claves })).dice, /solo se puede usar con Google/);
  assert.match((await paso('web.pedido', { url: 'https://ladron.com/googleapis.com', conexion: 'google' }, {}, { claves })).dice, /solo se puede usar/);
  assert.equal((await paso('web.pedido', { url: 'https://sheets.googleapis.com/v4/x', conexion: 'google' }, {}, { claves })).pedidos[0].o.headers.authorization, 'Bearer secreto');
});
test('una empresa con acceso solo usa sus números de WhatsApp, y los módulos de otra no existen para ella', async () => {
  const empresas = { [ORG]: { activa: true, numeros: ['ventas'] } }, aj = { numero: '59899123456', texto: 'hola' };
  const mal = await paso('whatsapp.enviar', { ...aj, instancia: 'christian' }, {}, { empresas }); assert.match(mal.dice, /no es de esta empresa/); assert.equal(mal.pedidos.filter((p) => /sendText/.test(p.u)).length, 0);
  const bien = await paso('whatsapp.enviar', { ...aj, instancia: 'ventas' }, {}, { empresas }); assert.match(bien.pedidos[0].u, /sendText\/ventas$/);
  assert.match((await paso('whatsapp.enviar', { ...aj, instancia: '../x' }, {}, {})).pedidos[0].u, /sendText\/\.\.%2Fx$/, 'el nombre no cambia la ruta');
  assert.match((await paso('mod.ajeno', {}, {}, { modulos: [{ slug: 'ajeno', org_id: OTRA, titulo: 'A', campos: [], pedido: { metodo: 'GET', url: 'https://a.com' } }] })).dice, /bloque desconocido/);
});
test('la puerta: una dirección que no existe, el que insiste, el que llama demasiado, y cuánto se acepta', async () => {
  const k = armar([flujo('p', [nodo('a', 'disparo.aviso'), nodo('b', 'datos.editar')], [cable('a', 'b')]), flujo('w', [nodo('a', 'whatsapp.entra')], [])]);
  for (let i = 0; i < 61; i++) assert.equal((await k.motor.puerta('0'.repeat(31) + 'z', '1.2.3.4')).status, 404);
  assert.equal((await k.motor.puerta(k.tok('p'), '1.2.3.4')).status, 429, 'quien prueba direcciones queda frenado'); assert.ok((await k.motor.puerta(k.tok('p'), '5.6.7.8')).flujo, 'los demás no');
  assert.equal((await k.motor.puerta(k.tok('p'))).maximo, 2e6); assert.equal((await k.motor.puerta(k.tok('w'))).maximo, 25e6);
  let ultimo; for (let i = 0; i < 260; i++) ultimo = await k.motor.webhook(k.tok('p'), { texto: 'x' }); assert.equal(ultimo.status, 429);
  k.T.v += 61e3; assert.equal((await k.motor.webhook(k.tok('p'), { texto: 'x' })).status, 200, 'al minuto siguiente vuelve');
});
test('tope de mensajes por mes: al llegar no arranca nada más y contesta 429', async () => {
  const k = armar([flujo('p', [nodo('a', 'disparo.aviso'), nodo('b', 'datos.editar')], [cable('a', 'b')])], { empresas: { [ORG]: { activa: true, numeros: [], max_corridas: 2 } } });
  assert.deepEqual([(await k.motor.webhook(k.tok('p'), {})).status, (await k.motor.webhook(k.tok('p'), {})).status, (await k.motor.webhook(k.tok('p'), {})).status], [200, 200, 429]); assert.equal(k.almacen.T.length, 2);
});

// ── La cola ──
test('un paso lento no frena a los demás ni a otra empresa', async () => {
  let soltar; const lento = new Promise((r) => (soltar = r));
  const k = armar([flujo('l', [nodo('a', 'disparo.aviso'), nodo('b', 'web.pedido', { url: 'https://lento.com' })], [cable('a', 'b')]), flujo('r', [nodo('a', 'disparo.aviso'), nodo('b', 'datos.editar', { valores: { x: '1' } })], [cable('a', 'b')], { org_id: OTRA })], { red: async (u) => { if (u.includes('lento')) await lento; return { ok: true, status: 200, text: async () => '{}' }; } });
  await k.motor.webhook(k.tok('l'), {}); await k.motor.webhook(k.tok('r'), {}); let avisos = 0;
  assert.equal(await k.motor.llenar(24, () => avisos++), 2); await new Promise((r) => setTimeout(r, 20));
  assert.equal(k.motor.enMano.size, 1); assert.equal(avisos, 1); assert.equal(k.almacen.R.filter((x) => x.org_id === OTRA && x.nodo === 'b').length, 1, 'el rápido ya terminó');
  await k.motor.webhook(k.tok('r'), {}); assert.equal(await k.motor.llenar(), 1, 'y se toma otro sin esperar al lento'); soltar(); await Promise.all(k.motor.enMano.values()); assert.equal(k.motor.enMano.size, 0);
});
test('si otro motor ya tomó el trabajo, este no avanza ni repite lo que sigue', async () => {
  const k = armar([flujo('p', [nodo('a', 'disparo.aviso'), nodo('b', 'datos.editar')], [cable('a', 'b')])]); await k.motor.webhook(k.tok('p'), {}); const [t] = await k.almacen.tomar(1, 3); k.almacen.T[0].intentos = 2;
  await assert.rejects(k.almacen.avanzar({ org: ORG, flujo: 'p', trabajo: t.id, intento: 1, sigue: [{ paso: 'b', datos: {}, en: 0 }] }), /ya lo tomó otro/); assert.equal(k.almacen.T.length, 1);
});
test('variables de la empresa: se usan en cualquier paso y no quedan en los datos', async () => {
  const empresas = { [ORG]: { activa: false, variables: { horario: '9 a 18', iva: '22' } } };
  const a = await paso('datos.editar', { valores: { t: 'Abrimos de {{var.horario}}' } }, {}, { empresas }); assert.equal(a.d.t, 'Abrimos de 9 a 18'); assert.ok(!('var' in a.d)); assert.ok(!JSON.stringify(a.almacen.R).includes('"iva"'));
  assert.equal((await paso('calcular', { formula: '100 * var.iva / 100', guardar_en: 'r' }, {}, { empresas })).d.r, 22);
});

// ── Formulario ──
const FORM = { titulo: 'Pedí <b>tu</b> visita', campos: [{ l: 'Nombre', t: 'texto', falta: true }, { l: 'Teléfono', t: 'telefono', falta: true }, { l: 'Zona', t: 'opciones', o: 'Centro, Norte' }, { l: 'Acepto', t: 'si_no' }], gracias: 'Gracias' };
test('formulario: se ve, se revisa, arranca el flujo; un robot no pasa y nada se cuela en la página', async () => {
  const k = armar([flujo('fo', [nodo('a', 'disparo.formulario', FORM), nodo('b', 'datos.editar', { valores: { r: '{{form.nombre}} · {{de}} · {{form.zona}}' } })], [cable('a', 'b')])]), tok = k.tok('fo');
  const p = k.motor.pagina(await k.motor.puerta(tok)); assert.match(p.html, /Pedí &lt;b&gt;tu&lt;\/b&gt; visita/); assert.match(p.html, /name="telefono" required/); assert.ok(!/<script/i.test(p.html)); assert.match(p.cabeceras['content-security-policy'], /default-src 'none'/);
  const mal = await k.motor.webhook(tok, { nombre: '"><script>alert(1)</script>', telefono: '1', zona: 'Marte' }, { form: true }); assert.equal(mal.status, 422); assert.match(mal.html, /Revisá el teléfono/); assert.match(mal.html, /Elegí una de la lista/); assert.ok(!mal.html.includes('<script>')); assert.equal(k.almacen.T.length, 0);
  assert.equal((await k.motor.webhook(tok, { nombre: 'Bot', telefono: '099123456', sitio_web_2: 'http://spam' }, { form: true })).status, 200); assert.equal(k.almacen.T.length, 0, 'el robot no arranca nada');
  const bien = await k.motor.webhook(tok, { nombre: 'Ana', telefono: '099 123 456', zona: 'Norte', acepto: '1' }, { form: true }); assert.equal(bien.status, 200); assert.match(bien.html, /Gracias/); await k.todo();
  assert.equal(k.almacen.R.at(-1).detalle.datos.r, 'Ana · 59899123456 · Norte'); assert.deepEqual((await k.motor.webhook(tok, { nombre: 'Ana' })).cuerpo, { ok: false, errores: { telefono: 'Falta completar' } });
  assert.equal(k.motor.pagina({ impl: {}, trig: {}, flujo: {} }), null, 'otro flujo no tiene página');
  await k.almacen.encolar({ flujo: 'fo', org: ORG, paso: '__probar', datos: { texto: 'Hola', corrida: 'p', prueba: true } }); await k.todo(); assert.match(k.almacen.R.at(-1).detalle.datos.r, /^Prueba · 59899000000 · Centro$/);
});
test('formulario: la política de la página permite justo su estilo', async () => {
  const { createHash } = await import('node:crypto'), css = /<style>([\s\S]*?)<\/style>/.exec(paginaFormulario(FORM, 'x'))[1];
  assert.ok(cabecerasPagina['content-security-policy'].includes(createHash('sha256').update(css).digest('base64')));
});

// ── Listas, fechas, planillas, tablas ──
const L = [{ n: 'Ana', m: '1.250,50', z: 'Norte' }, { n: 'beto', m: 300, z: 'Sur' }, { n: 'Caro', m: 20, z: 'norte' }];
test('listas: filtrar, ordenar, recortar, repetidos, contar, sumar, promedio, agrupar y texto', async () => {
  const h = async (aj, l = L) => (await paso('lista.trabajar', { lista: 'filas', guardar_en: 'r', ...aj }, { filas: l })).d.r;
  assert.deepEqual((await h({ hacer: 'filtrar', campo: 'z', condicion: 'es', valor: 'NORTE' })).map((x) => x.n), ['Ana', 'Caro']); assert.equal((await h({ hacer: 'filtrar', campo: 'm', condicion: 'mayor', valor: '100' })).length, 2);
  assert.deepEqual((await h({ hacer: 'ordenar', campo: 'n', orden: 'desc' })).map((x) => x.n), ['Caro', 'beto', 'Ana']); assert.deepEqual(await h({ hacer: 'ordenar' }, ['10', '9', '1']), ['1', '9', '10']);
  assert.equal((await h({ hacer: 'primeros', cantidad: 2 })).length, 2); assert.equal((await h({ hacer: 'ultimos', cantidad: 1 }))[0].n, 'Caro'); assert.equal((await h({ hacer: 'unicos', campo: 'z' })).length, 2);
  assert.equal(await h({ hacer: 'contar' }), 3); assert.equal(await h({ hacer: 'sumar', campo: 'm' }), 1570.5); assert.equal(await h({ hacer: 'promedio', campo: 'm' }, [{ m: 1 }, { m: 2 }]), 1.5); assert.equal(await h({ hacer: 'promedio', campo: 'm' }, []), 0);
  assert.deepEqual(await h({ hacer: 'agrupar', campo: 'z', sumar: 'm' }), [{ z: 'Norte', cuantos: 2, total: 1270.5 }, { z: 'Sur', cuantos: 1, total: 300 }]); assert.equal(await h({ hacer: 'texto', formato: '- {{item.n}} ({{item.z}})' }, L.slice(0, 2)), '- Ana (Norte)\n- beto (Sur)');
  assert.match((await paso('lista.trabajar', { lista: 'filas' }, { filas: { a: 1 } })).dice, /no es una lista/);
});
test('fechas: leer, escribir, sumar (hábiles, fin de mes) y diferencia, en hora de Uruguay', async () => {
  assert.equal(new Date(leerFecha('24/12/2026 15:30')).toISOString(), '2026-12-24T18:30:00.000Z'); assert.equal(leerFecha('2026-12-24'), leerFecha('24/12/2026')); for (const m of ['31/02/2026', 'mañana', '2026-13-01', '']) assert.throws(() => leerFecha(m), /no es una fecha/);
  const v = verFecha(leerFecha('24/12/2026 21:30')); assert.equal(v.larga, 'jueves 24 de diciembre'); assert.equal(v.completa, '24/12/2026 21:30'); assert.equal(v.habil, true);
  assert.equal(verFecha(sumarFecha(leerFecha('31/01/2026'), 1, 'meses')).corta, '28/02/2026'); assert.equal(verFecha(sumarFecha(leerFecha('24/12/2026'), 2, 'habiles')).corta, '28/12/2026'); assert.equal(verFecha(sumarFecha(leerFecha('28/12/2026'), -1, 'habiles')).corta, '25/12/2026');
  assert.equal((await paso('fecha', { hacer: 'sumar', cantidad: '3', unidad: 'dias' })).d.fecha.corta, '25/12/2026'); assert.equal((await paso('fecha', { hacer: 'diferencia', fecha: '{{v}}' }, { v: '20/12/2026 12:00' })).d.fecha.dias, 2);
});
test('planilla CSV: punto y coma, comillas, saltos de línea adentro y columnas sin nombre', async () => {
  assert.deepEqual(leerCSV('\uFEFFNombre;Nota;\r\n"Pérez; Ana";"dijo ""hola""\nchau";x\r\n;;\r\nBeto;y'), [{ Nombre: 'Pérez; Ana', Nota: 'dijo "hola"\nchau', columna_3: 'x' }, { Nombre: 'Beto', Nota: 'y', columna_3: '' }]);
  assert.deepEqual((await paso('texto.leer', { campo: 't', formato: 'csv', guardar_en: 'r' }, { t: 'a,b\n1,2' })).d.r, [{ a: '1', b: '2' }]); assert.deepEqual(leerCSV(''), []);
});
test('tablas: guarda, cambia la misma fila, lee, borra; en prueba no toca nada; otra empresa no la ve', async () => {
  const antes = (k) => (k.almacen.TB[ORG + '|clientes'] = { columnas: ['Nombre', 'Tel'], filas: [{ id: 1, datos: { Nombre: 'Ana', Tel: '099' } }], n: 1 });
  let k = await paso('tabla.guardar', { tabla: 'Clientes', datos: { Nombre: '{{n}}', otra: 'x' }, columna: 'Tel', valor: '099' }, { n: 'Ana B' }, { antes }); assert.match(k.dice, /Cambió 1 fila/); assert.equal(k.almacen.TB[ORG + '|clientes'].filas[0].datos.Nombre, 'Ana B');
  k = await paso('tabla.guardar', { tabla: 'Clientes', datos: { Nombre: 'Leo', Tel: '098' }, columna: 'Tel', valor: '098' }, {}, { antes }); assert.match(k.dice, /Sumó una fila/); assert.equal(k.almacen.TB[ORG + '|clientes'].filas.length, 2);
  k = await paso('tabla.guardar', { tabla: 'Clientes', datos: { Nombre: 'Leo' } }, {}, { antes, flujo: { modo: 'sombra' } }); assert.match(k.dice, /Habría guardado/); assert.equal(k.almacen.TB[ORG + '|clientes'].filas.length, 1);
  k = await paso('tabla.leer', { tabla: 'Clientes', columna: 'Nombre', valor: 'ana', guardar_en: 'f' }, {}, { antes }); assert.equal(k.salida, 'si'); assert.equal(k.d.f[0].Tel, '099'); k = await paso('tabla.leer', { tabla: 'Clientes', columna: 'Nombre', valor: 'zz' }, {}, { antes }); assert.equal(k.salida, 'no');
  k = await paso('tabla.borrar', { tabla: 'Clientes', columna: 'Tel', valor: '{{x}}' }, {}, { antes }); assert.match(k.dice, /hay que decir de qué filas/, 'un valor vacío no borra todo'); k = await paso('tabla.borrar', { tabla: 'Clientes', columna: 'Tel', valor: '099' }, {}, { antes }); assert.match(k.dice, /Borró 1/);
  k = await paso('tabla.leer', { tabla: 'Clientes' }, {}, { antes: (x) => (x.almacen.TB[OTRA + '|clientes'] = { columnas: ['a'], filas: [] }) }); assert.match(k.dice, /no hay una tabla «Clientes»/);
});

// ── Mandar correo por la casilla (contra un servidor de mentira) ──
const servidorCorreo = (op = {}) => new Promise((r) => { const vio = []; const s = tcp((c) => { let datos = false, b = ''; c.on('error', () => {}); c.write('220 hola\r\n'); c.on('data', (x) => { b += x; let i; while ((i = b.indexOf('\r\n')) >= 0) { const l = b.slice(0, i); b = b.slice(i + 2); vio.push(l); if (datos) { if (l === '.') { datos = false; c.write('250 listo\r\n'); } continue; }
  if (/^EHLO/.test(l)) c.write(`250-yo\r\n250-SIZE 100\r\n250 ${op.auth || 'AUTH LOGIN PLAIN'}\r\n`); else if (/^AUTH PLAIN/.test(l)) c.write(op.mal ? '535 no\r\n' : '235 ok\r\n'); else if (l === 'AUTH LOGIN') c.write('334 u\r\n'); else if (l === 'DATA') { datos = true; c.write('354 dale\r\n'); } else if (/^(MAIL|RCPT)/.test(l)) c.write('250 ok\r\n'); else if (l === 'QUIT') c.end('221 chau\r\n'); else if (/^[A-Za-z0-9+/=]+$/.test(l)) c.write(vio.filter((y) => /^[A-Za-z0-9+/=]+$/.test(y) && y !== 'DATA').length > 1 ? '235 ok\r\n' : '334 p\r\n'); } }); }); s.listen(0, '127.0.0.1', () => r({ s, vio, puerto: s.address().port })); });
test('correo por la casilla: entra, manda y no deja inyectar encabezados; clave mala y servidor sin cifrar', async () => {
  const { connect } = await import('node:net'), m = { servidor: 'mail.x.com', usuario: 'avisos@x.com', clave: 'c', nombre: 'Ñandú\r\nBcc: malo@x.com', para: ['a@b.com'], asunto: 'Año', texto: 'Hola\r\n.\r\nMAIL FROM:<x>' };
  let k = await servidorCorreo(); const con = (q) => () => connect(q.puerto, '127.0.0.1'); await mandarCorreo({ ...m, conectar: con(k) }); k.s.close();
  assert.ok(k.vio.includes('RCPT TO:<a@b.com>')); assert.ok(!k.vio.some((l) => /^Bcc/i.test(l))); assert.equal(k.vio.filter((l) => /^MAIL FROM/.test(l)).length, 1); assert.ok(k.vio.includes(Buffer.from(m.texto).toString('base64')));
  k = await servidorCorreo({ auth: 'AUTH LOGIN' }); await mandarCorreo({ ...m, conectar: con(k) }); k.s.close(); assert.ok(k.vio.includes(Buffer.from('avisos@x.com').toString('base64')));
  k = await servidorCorreo({ mal: true }); await assert.rejects(mandarCorreo({ ...m, conectar: con(k) }), (e) => /no aceptó el usuario o la clave/.test(e.message) && e.sinReintento); k.s.close();
  k = await servidorCorreo(); await assert.rejects(mandarCorreo({ ...m, puerto: 587, conectarLlano: con(k) }), /no cifra la conexión/); assert.ok(!k.vio.some((l) => /^AUTH/.test(l)), 'sin cifrar no se muestra la clave'); k.s.close(); await assert.rejects(mandarCorreo({ ...m, puerto: 25 }), /465 o 587/);
  const e = await paso('correo.casilla', { servidor: 'mail.x.com', usuario: 'avisos@x.com', conexion: 'propia', para: 'a@b.com', asunto: 'x', texto: 'y', aprobar: true }); assert.equal(e.almacen.A.length, 1); assert.match(e.r.detalle.resumen, /Espera aprobación/);
});
