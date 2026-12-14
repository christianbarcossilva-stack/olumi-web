// Pruebas de las cuentas de Ondi Wifi (ondi/herr/wifi/modelo.js y datos.js) con casos de cuentas conocidas.
// Uso: node servidor/pruebas/herr/wifi/calculos.js
const D = require('../../../../ondi/herr/wifi/datos.js'), M = require('../../../../ondi/herr/wifi/modelo.js');
const R = []; const ok = (n, c, d = '') => { R.push(!!c); console.log((c ? 'PASA ' : 'FALLA') + ' ' + n + (d ? ' · ' + d : '')); };
const cerca = (a, b, t = .05) => Math.abs(a - b) <= t;
const f2 = x => Math.round(x * 100) / 100;

// ---- distancia ----
ok('espacio libre a 1 m en 2437 MHz = 40,19 dB (ITU-R P.525)', cerca(M.perdidaDist(1, 2437, D.AMBIENTES.general), 32.45 + 20 * Math.log10(2.437)), f2(M.perdidaDist(1, 2437, D.AMBIENTES.general)));
ok('espacio libre a 10 m en 5500 MHz = 67,26 dB', cerca(M.perdidaDist(10, 5500, D.AMBIENTES.general), 67.26, .01), f2(M.perdidaDist(10, 5500, D.AMBIENTES.general)));
ok('oficina ITU-R P.1238-12 (línea de vista) a 10 m en 5,5 GHz = 14,6 + 34,62 + 20,3·log(5,5) = 64,25 dB', cerca(M.perdidaDist(10, 5500, D.AMBIENTES.oficina), 64.25, .01), f2(M.perdidaDist(10, 5500, D.AMBIENTES.oficina)));
ok('menos de 1 m se toma como 1 m', M.perdidaDist(.2, 5500, D.AMBIENTES.general) === M.perdidaDist(1, 5500, D.AMBIENTES.general));

// ---- losa (ITU-R P.1238-12, Tabla 5) ----
ok('losa: 14 dB a 2,4 GHz, 16 a 5,2, 22 a 5,8, 19 a 5,5; dos pisos a 2,4 = 18; vivienda 10', D.losa(2437, 1) === 14 && D.losa(5200, 1) === 16 && D.losa(5800, 1) === 22 && cerca(D.losa(5500, 1), 19) && D.losa(2437, 2) === 18 && D.losa(2437, 1, 'vivienda') === 10 && D.losa(6105, 0) === 0);

// ---- diagrama ----
const T = M.diagrama('techo');
ok('diagrama de techo: −4 dB al horizonte, 0 a 45°, −3 abajo, −2,75 a 10° (interpolado)', T[90] === -4 && T[135] === 0 && T[180] === -3 && cerca(T[100], -2.75, .001));

// ---- paredes ----
const amb = D.AMBIENTES.general, ctx = (paredes, aberturas, banda = '5') => ({ P: M.prepararParedes(paredes, aberturas, banda), amb, hRx: 2.7, gRx: 0 });
const ap = { id: 'a', modelo: 'u6plus', x: 0, y: 0, z: 2.7, radios: { '5': { on: true, pot: 17, canal: 36, ancho: 40 } } };
const pared = [{ a: [5, -20], b: [5, 20], m: 'ladrillo' }];
const sin = M.senalEn(ctx([], []), ap, '5', 10, 0), con = M.senalEn(ctx(pared, []), ap, '5', 10, 0);
ok('una pared de ladrillo de frente resta 8,5 dB en 5 GHz', cerca(sin - con, 8.5, .001), f2(sin - con) + ' dB');
const sin45 = M.senalEn(ctx([], []), ap, '5', 10, 10), con45 = M.senalEn(ctx(pared, []), ap, '5', 10, 10), f45 = 1 / Math.sqrt(1 - .5 / 3.91);
ok('cruzarla a 45° recorre más material: 8,5 × 1/√(1 − sen²45°/3,91) = 9,10 dB (Snell, ITU-R P.2040)', cerca(sin45 - con45, 8.5 * f45, .001), f2(sin45 - con45) + ' dB');
const puerta = [{ a: [5, -.45], b: [5, .45], m: 'madera', tipo: 'puerta' }];
const conPuerta = M.senalEn(ctx(pared, puerta), ap, '5', 10, 0), alLado = M.senalEn(ctx(pared, puerta), ap, '5', 10, 3);
ok('una puerta sobre la pared la reemplaza en su tramo: pierde 4 dB y no 8,5', cerca(sin - conPuerta, 4, .001) && (M.senalEn(ctx([], []), ap, '5', 10, 3) - alLado) > 8.5, f2(sin - conPuerta) + ' dB');
const esquina = [{ a: [5, -5], b: [5, 0], m: 'ladrillo' }, { a: [5, 0], b: [5, 5], m: 'ladrillo' }];
ok('pasar justo por la unión de dos paredes cuenta una sola', cerca(M.senalEn(ctx([], []), ap, '5', 10, 0) - M.senalEn(ctx(esquina, []), ap, '5', 10, 0), 8.5, .001));
ok('dos paredes seguidas suman', cerca(sin - M.senalEn(ctx([{ a: [3, -9], b: [3, 9], m: 'durlock' }, { a: [6, -9], b: [6, 9], m: 'hormigon' }], []), ap, '5', 10, 0), 2 + 19.5, .001));

// ---- la señal completa en un punto, a mano ----
{ const c = ctx(pared, []), x = 12, y = 4, dz = 2.7 - 1, d3 = Math.hypot(Math.hypot(x, y), dz), el = Math.round(Math.atan2(dz, Math.hypot(x, y)) * 180 / Math.PI);
  c.hRx = 1; const f = D.frec('5', 36), esperado = 17 + 5.4 + T[el + 90] - M.perdidaDist(d3, f, amb) - 8.5 * (1 / Math.sqrt(1 - Math.pow(y / Math.hypot(x, y), 2) / 3.91));
  ok('señal = PIRE (17 + 5,4) + diagrama − espacio libre − pared', cerca(M.senalEn(c, ap, '5', x, y), esperado, .01), f2(M.senalEn(c, ap, '5', x, y)) + ' dBm, a mano ' + f2(esperado));
  const rej = { x0: 0, y0: 0, nx: 30, ny: 10, res: .5 }, F = M.campo(c, ap, '5', rej), q = Math.floor(y / .5) * 30 + Math.floor(x / .5);
  const xc = (Math.floor(x / .5) + .5) * .5, yc = (Math.floor(y / .5) + .5) * .5;
  ok('el campo en la rejilla da lo mismo que el punto suelto', cerca(F.r[q], M.senalEn(c, ap, '5', xc, yc), .01), f2(F.r[q]) + ' dBm');
  ok('el margen crece detrás de la pared (σ² del ambiente + σ² del material)', cerca(F.v[q], 16 + 2.5 * 2.5, .01) && cerca(F.v[2], 16, .01)); }

// ---- canales y ruido ----
const b80 = D.bloque('5', 44, 80), b36 = D.bloque('5', 36, 80);
ok('bloque de 80 MHz con el canal 44: 5170 a 5250 MHz, igual que el 36', b80.lo === 5170 && b80.hi === 5250 && D.solape(b80, b36) === 1);
ok('2,4 GHz: el 1 y el 6 no se pisan; el 1 y el 3 a medias', D.solape(D.bloque('2.4', 1, 20), D.bloque('2.4', 6, 20)) === 0 && D.solape(D.bloque('2.4', 1, 20), D.bloque('2.4', 3, 20)) === .5);
ok('6 GHz a 160 MHz: el 37 va del 33 al 61', (b => b.lo === D.frec('6', 33) - 10 && b.hi === D.frec('6', 61) + 10)(D.bloque('6', 37, 160)));
ok('canal 165 no tiene bloque de 40: queda en 20', D.bloque('5', 165, 40).ancho === 20);
ok('ruido en 20 MHz: −174 + 73 + 7 = −94 dBm (2,4 GHz: −91)', cerca(D.ruido('5', 20), -93.99, .01) && cerca(D.ruido('2.4', 20), -90.99, .01));
const t = M.tasa(30, 80, 2);
ok('SNR 30 dB a 80 MHz con 2 flujos: MCS 7, 720,6 Mbps', t.mcs === 7 && t.mbps === 720.6, JSON.stringify(t));
ok('SNR 5 dB: no alcanza ni el MCS 0', M.tasa(5, 20, 2).mbps === 0);

// ---- componer ----
{ const n = 3, A = { r: Float32Array.from([-50, -70, -100]), bloque: D.bloque('5', 36, 20), ancho: 20, ss: 2 }, B = { r: Float32Array.from([-60, -65, NaN]), bloque: D.bloque('5', 36, 20), ancho: 20, ss: 2 }, C = { r: Float32Array.from([-75, -90, NaN]), bloque: D.bloque('5', 149, 20), ancho: 20, ss: 2 };
  const s = M.componer([A, B, C], 'senal', { n, banda: '5' }), ap2 = M.componer([A, B, C], 'ap', { n, banda: '5' }), seg = M.componer([A, B, C], 'segunda', { n, banda: '5' });
  const it = M.componer([A, B, C], 'inter', { n, banda: '5' }), cu = M.componer([A, B, C], 'cumple', { n, banda: '5', req: D.REQUISITOS.voz });
  ok('componer: mejor señal, AP que atiende y segunda señal', s.v[0] === -50 && s.v[1] === -65 && isNaN(s.v[2]) && ap2.v[0] === 0 && ap2.v[1] === 1 && seg.v[0] === -60 && seg.v[1] === -70);
  ok('interferencia: cuenta los del mismo canal arriba de −82 dBm', it.v[0] === 1 && it.v[1] === 1);
  ok('cumple voz (−67 dBm y SNR 25): sí donde llega −50, no con −100', cu.v[0] === 1 && cu.v[1] === 1 && cu.v[2] === 0); }

// ---- isolínea ----
{ const rej = { x0: 0, y0: 0, nx: 3, ny: 2, res: 1 }, S = M.isolinea(rej, Float32Array.from([-60, -66, -72, -60, -66, -72]), -67);
  ok('isolínea de −67 entre las columnas de −66 y −72 (en x = 1,67 m)', S.length === 1 && cerca(S[0][0][0], 1.5 + 1 / 6, .001)); }
// la curva que se dibuja: tramos unidos en líneas y sin la escalera de la grilla, sin correrse más de media celda
{ const nx = 41, ny = 41, res = .25, rej = { x0: 0, y0: 0, nx, ny, res }, c = 5.2, desv = [];
  for (const r of [4, 1, .6, .4]) { const V = new Float32Array(nx * ny); for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) V[j * nx + i] = -50 - 4 * Math.hypot((i + .5) * res - c, (j + .5) * res - c);
    const L = M.isolineas(rej, V, -50 - 4 * r), cerr = L.length === 1 && L[0][0] + '' === L[0][L[0].length - 1] + ''; desv.push(cerr ? Math.max(...L[0].map(p => Math.abs(Math.hypot(p[0] - c, p[1] - c) - r))) : 9); }
  ok('curva del requisito: un círculo sale en una sola línea cerrada y no se corre más de media celda', Math.max(...desv) < res / 2, desv.map(d => Math.round(d * 1000) + ' mm').join(', '));
  const largo = l => l.slice(1).reduce((s, p, i) => s + Math.hypot(p[0] - l[i][0], p[1] - l[i][1]), 0), V = new Float32Array(48 * 32), rej2 = { x0: 0, y0: 0, nx: 48, ny: 32, res };
  for (let j = 0; j < 32; j++) for (let i = 0; i < 48; i++) V[j * 48 + i] = (i + .5) > 1.6 * (j + .5) ? -60 : -80; // la sombra de una pared en diagonal: la señal cambia de golpe
  const crudo = M.isolineas(rej2, V, -70, 0), suave = M.isolineas(rej2, V, -70), a = crudo[0], b = suave[0], recta = Math.hypot(a[a.length - 1][0] - a[0][0], a[a.length - 1][1] - a[0][1]);
  ok('la sombra de una pared en diagonal ya no sale en escalera (mismas puntas)', crudo.length === 1 && suave.length === 1 && largo(a) / recta > 1.05 && largo(b) / recta < 1.01 && a[0] + '' === b[0] + '' && a[a.length - 1] + '' === b[b.length - 1] + '',
    'escalera ' + Math.round((largo(a) / recta - 1) * 1000) / 10 + ' % más larga que la recta → ' + Math.round((largo(b) / recta - 1) * 1000) / 10 + ' %'); }

// ---- lo medido ----
ok('misma radio: UniFi cambia el primer byte, Meraki los últimos bits', M.claveRadio('74:83:C2:AA:BB:CC', '5', 36) === M.claveRadio('7A:83:C2:AA:BB:CC', '5', 36) && M.claveRadio('E0:55:3D:11:22:A0', '5', 36) === M.claveRadio('E0:55:3D:11:22:A3', '5', 36));
ok('otra radio: otro canal o MAC distinta', M.claveRadio('74:83:C2:AA:BB:CC', '5', 36) !== M.claveRadio('74:83:C2:AA:BB:CC', '5', 40) && M.claveRadio('74:83:C2:AA:BB:CC', '5', 36) !== M.claveRadio('74:83:C2:AA:BC:CC', '5', 36));
{ const obs = [{ x: 1, y: 1, r: -50 }, { x: 1.1, y: 1.2, r: -52 }, { x: 8, y: 1, r: -70 }], N = M.nodos(obs, .5);
  ok('nodos: junta las lecturas cercanas (promedio en dB)', N.length === 2 && N.some(q => q.n === 2 && cerca(q.r, -51)));
  const rej = { x0: 0, y0: 0, nx: 40, ny: 10, res: .5 }, P = M.prepararParedes([{ a: [4, 0], b: [4, 5], m: 'hormigon' }], [], '5'), I = M.interpolar(N, rej, P, 3, new Map());
  const en = (x, y) => I.r[Math.floor(y / .5) * 40 + Math.floor(x / .5)];
  ok('interpolar: en la lectura da lo medido', cerca(en(1, 1), -51, 1.2) && cerca(en(8, 1), -70, .01), f2(en(1, 1)) + ' / ' + f2(en(8, 1)));
  ok('interpolar: lejos de las lecturas no inventa (sin dato)', isNaN(en(1, 4.8)) || isNaN(en(15, 4)));
  ok('interpolar: no pasa detrás de una pared de hormigón', isNaN(en(4.6, 1)) && !isNaN(en(3.6, 1)), f2(en(3.6, 1)));
  const P2 = M.prepararParedes([{ a: [3, 0], b: [3, 5], m: 'durlock' }], [], '5'), I2 = M.interpolar(N, rej, P2, 3, new Map());
  ok('interpolar: detrás de un tabique liviano resta lo que pierde (2 dB)', cerca(I2.r[2 * 40 + 7] - I.r[2 * 40 + 7], -2 * (1 / Math.sqrt(1 - Math.pow(Math.sin(Math.atan2(.25, 2.65)), 2) / 2.73)), .3)); }

// ---- calibrar: datos sintéticos de un modelo conocido + ruido ----
{ let s = 7; const azar = () => { s = (s * 16807) % 2147483647; return s / 2147483647; }, gauss = () => Math.sqrt(-2 * Math.log(azar() + 1e-12)) * Math.cos(2 * Math.PI * azar());
  const paredes = [{ a: [10, 0], b: [10, 14], m: 'ladrillo' }, { a: [20, 0], b: [20, 14], m: 'durlock' }, { a: [0, 7], b: [8, 7], m: 'vidrio' }, { a: [12, 7], b: [30, 7], m: 'durlock' }];
  const c = ctx(paredes, []); c.hRx = 1;
  const aps = [{ id: 'a1', modelo: 'u6plus', x: 4, y: 3, z: 2.7, radios: { '5': { pot: 17, canal: 36 } } }, { id: 'a2', modelo: 'u6plus', x: 16, y: 10, z: 2.7, radios: { '5': { pot: 17, canal: 149 } } }, { id: 'a3', modelo: 'u6plus', x: 26, y: 4, z: 2.7, radios: { '5': { pot: 17, canal: 44 } } }];
  const verdad = { alfa: 2.4, k: 1.4, off: -3, por: { a2: 2 } }, Sx = aps.map(a => M.sectores(c.P, a.x, a.y)), datos = [];
  for (let i = 0; i < 160; i++) { const x = .5 + azar() * 29, y = .5 + azar() * 13, g = aps.map((a, j) => M.geo(c, a, M.radio(a, '5'), Sx[j], x, y));
    let y0 = -1e9; g.forEach((q, j) => { y0 = Math.max(y0, q.b - 10 * verdad.alfa * q.lg - verdad.k * q.w + verdad.off + (verdad.por[aps[j].id] || 0)); });
    datos.push({ y: y0 + 2 * gauss(), g, zona: Math.floor(x / 5) + 3 * Math.floor(y / 5) }); }
  const cal = M.calibrar(datos, aps.map(a => a.id), amb.alfa);
  ok('calibrar recupera la caída con la distancia (2,4 ± 0,3)', cerca(cal.alfa, 2.4, .3), 'α = ' + cal.alfa);
  ok('calibrar recupera el peso de las paredes (1,4 ± 0,3)', cerca(cal.k, 1.4, .3), 'k = ' + cal.k);
  ok('calibrar baja el error: antes ' + cal.e0 + ' dB, después ' + cal.e1 + ' dB (el ruido puesto es de 2 dB)', cal.e1 < cal.e0 && cal.e1 < 2.2);
  ok('calibrar da el error en lugares no medidos (validación cruzada por zonas)', cal.cv != null && cal.cv < cal.e0 && cal.cv < 3, 'cv ±' + cal.cv + ' dB en ' + cal.ncv + ' lugares');
  ok('calibrar con pocos datos avisa', !!M.calibrar(datos.slice(0, 5), ['a1'], 2).error);
  // plan de canales: los tres APs se oyen fuerte en 2,4 GHz
  const ap24 = aps.map(a => Object.assign({}, a, { radios: { '2.4': { pot: 14 } } })), c24 = ctx(paredes, [], '2.4');
  const mut = ap24.map(a => ap24.map(b => a === b ? -Infinity : M.senalEn(Object.assign({}, c24, { hRx: 2.7 }), b, '2.4', a.x, a.y)));
  const pl = M.planCanales(3, mut, M.opcionesCanal('2.4', 20), '2.4', 20);
  ok('plan de canales en 2,4 GHz: tres APs, tres canales distintos (1, 6, 11)', new Set(pl).size === 3 && pl.every(x => [1, 6, 11].includes(x)), pl.join(', '));
  const op5 = M.opcionesCanal('5', 80, false);
  ok('opciones de 5 GHz a 80 MHz sin DFS: dos bloques (36 y 149)', op5.length === 2 && op5[0] === 36 && op5[1] === 149, op5.join(', '));
  ok('opciones de 6 GHz a 80 MHz: canales PSC (5, 21, 37…)', (o => o[0] === 5 && o[1] === 21 && o.length === 14)(M.opcionesCanal('6', 80)));
  // ubicar: un salón vacío de 20 × 10 m para voz
  const cv = ctx([], []); cv.hRx = 1; const celdas = [], cand = [];
  for (let y = .5; y < 10; y += 1) for (let x = .5; x < 20; x += 1) celdas.push([x, y]);
  for (let y = 1; y < 10; y += 2) for (let x = 1; x < 20; x += 2) cand.push([x, y]);
  const plantilla = { id: 'n', modelo: 'u6plus', z: 2.7, radios: { '5': { pot: 17, canal: 36 } } };
  const tabla = cand.map(([x, y]) => { const a = Object.assign({}, plantilla, { x, y }); return Float32Array.from(celdas, ([cx, cy]) => M.senalEn(cv, a, '5', cx, cy)); });
  const u = M.ubicar(tabla, celdas.map(() => -67), celdas.map(() => -200), 10, .95);
  ok('ubicar solos: cubre el 95 % del salón con −67 dBm', u.cubierto >= .95 && u.elegidos.length >= 1 && u.elegidos.length <= 3, u.elegidos.length + ' APs, ' + Math.round(u.cubierto * 100) + ' %'); }

// ---- la herramienta anterior ----
{ const viejo = { nombre: 'Prueba', data: { anchoM: 25, altoM: 15, paredes: [{ a: [1, 1], b: [1, 9], m: 'yeso' }, { a: [2, 2], b: [9, 2], m: 'losa' }], aps: [{ id: 'x', m: 'u6l', pot: 'alta', x: 3, y: 4, nom: 'Recepción' }],
  puntos: [{ x: 5, y: 5, t: 1, rssi: -60, ssid: 'Oficina', bssid: 'aa:bb:cc:dd:ee:ff', canal: 36, b: '5', redes: [{ m: 'aa:bb:cc:dd:ee:ff', s: 'Oficina', r: -60, c: 36, b: '5' }] }], banda: '5', umbral: -72, amb: 'galpon', equipo: 'celular', altAP: 3.2 } };
  const r = M.desdeViejo(viejo), p = r && r.proyecto, pi = p && p.pisos[0];
  ok('abre lo guardado por la herramienta anterior', !!pi && pi.paredes.length === 2 && pi.paredes[0].m === 'durlock' && pi.paredes[1].m === 'armado' && pi.aps[0].nombre === 'Recepción' && pi.aps[0].modelo === 'u6plus' && pi.aps[0].z === 3.2
    && pi.aps[0].radios['5'].pot === 23 && p.ajustes.req === 'datos' && p.ajustes.amb === 'deposito' && pi.rutas.length === 1 && r.rutas[pi.rutas[0].id].obs[0].b === 'AA:BB:CC:DD:EE:FF' && r.cambios.includes('u6l'));
  ok('lo que no es de la herramienta anterior no se abre como tal', M.desdeViejo({ hola: 1 }) === null); }

// ---- los materiales «P.2040» salen de la cuenta (ver materiales.js) ----
const mat = require('./materiales.js');
const malos = mat.revisar(D.MATERIALES);
ok('los valores de pared marcados «P.2040» coinciden con la cuenta (± 0,6 dB)', !malos.length, malos.join(' · ') || D.ORDEN_MAT.filter(k => D.MATERIALES[k].f === 'p2040').length + ' materiales');

// ---- corrección por placa automática ----
{ const ap0 = { id: 'p', modelo: 'u6plus', x: 0, y: 0, z: 2.7, radios: { '5': { on: true, pot: 17, canal: 36, ancho: 40 } } }, pw = [{ id: 'w', a: [-10, 3.2], b: [10, 3.2], m: 'ladrillo' }];
  const cx = { P: M.prepararParedes(pw, [], '5'), amb: D.AMBIENTES.general, hRx: 1, gRx: 0, paredesCrudas: pw };
  let sem = 7; const az = () => { sem = (sem * 16807) % 2147483647; return sem / 2147483647 - .5; };
  const obs = []; for (let i = 0; i < 60; i++) { const ang = i * .7, d = 1 + (i % 7) * .7, x = Math.cos(ang) * d, y = Math.sin(ang) * d; obs.push({ x, y, r: M.senalEn(cx, ap0, '5', x, y) - 4 + az() * 3 }); }
  const est = M.desvioPlaca([{ ap: ap0, obs }], cx, '5');
  ok('placa automática: una placa que lee 4 dB de menos da corrección +4 dB (solo lecturas a 1,5–5 m y sin cruzar la pared)', est.corr === 4 && Math.abs(est.mediana + 4) < .6 && est.n >= 10 && est.n < 60, JSON.stringify(est));
  ok('placa automática: con menos de 10 lecturas cerca no estima', M.desvioPlaca([{ ap: ap0, obs: obs.slice(0, 6) }], cx, '5').error === true); }

console.log(R.filter(x => x).length + ' de ' + R.length + ' pasan'); process.exit(R.every(x => x) ? 0 : 1);
