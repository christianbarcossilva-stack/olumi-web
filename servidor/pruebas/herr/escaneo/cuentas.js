// Ondi Escaneo · lo que no depende de la pantalla (ondi/herr/escaneo/datos.js): redes, tipos, fabricante, comparación y CSV.
// Uso: node servidor/pruebas/herr/escaneo/cuentas.js
const D = require('../../../../ondi/' + (process.env.HERR || 'herr') + '/escaneo/datos.js');
const R = []; const ok = (n, c, d = '') => { R.push(!!c); console.log((c ? 'PASA ' : 'FALLA') + ' ' + n + (d ? ' · ' + d : '')); };
// redes: lo mismo que acepta Ondi Scanner (direcciones() en escaneo.go)
ok('una /24 son 254 direcciones', D.leerRed('192.168.1.0/24').n === 254);
ok('una /20 son 4094 y una /19 es muy grande', D.leerRed('10.0.0.0/20').n === 4094 && !D.leerRed('10.0.0.0/19').ok);
ok('rango corto «192.168.1.10-200»', D.leerRed('192.168.1.10-200').n === 191);
ok('rango largo y varias con coma', D.leerRed('10.0.0.1-10.0.0.50, 192.168.1.5').n === 51);
ok('lo que no es una red da un error en castellano', /No entiendo/.test(D.leerRed('hola').error) && !D.leerRed('192.168.1.300').ok && !D.leerRed('').ok);
ok('IP en número para ordenar (no como texto)', D.ipNum('192.168.1.100') > D.ipNum('192.168.1.20') && D.numIp(D.ipNum('10.1.2.3')) === '10.1.2.3');
// tipos
ok('un grabador Hikvision (DS-76…) es grabador, no cámara', D.tipoDe({ tipo: 'camara', modelo: 'DS-7608NI-K2' }) === 'grabador');
ok('una cámara Hikvision (DS-2CD…) sigue siendo cámara', D.tipoDe({ tipo: 'camara', modelo: 'DS-2CD2143G2-I' }) === 'camara');
ok('Dahua XVR y NVR son grabadores', D.tipoDe({ tipo: 'camara', modelo: 'DH-XVR5104HS' }) === 'grabador' && D.tipoDe({ tipo: 'camara', web: 'NVR4108HS' }) === 'grabador');
ok('esta compu es computadora; lo desconocido, otro', D.tipoDe({ yo: true, tipo: 'otro' }) === 'pc' && D.tipoDe({ tipo: 'raro' }) === 'otro' && D.tipoDe({ tipo: 'sensor_puerta' }) === 'iot');
ok('cada tipo tiene nombre, color e ícono', D.ORDEN_TIPOS.every(t => D.TIPOS[t].n && /^#/.test(D.TIPOS[t].c) && D.TIPOS[t].d.length));
// fabricante
ok('fabricante que da Ondi Scanner', D.fabricante({ fab: 'Seiko Epson Corporation', mac: '64:EB:8C:00:00:40' }).t === 'Seiko Epson Corporation');
ok('sin fabricante: la lista chica por MAC', D.fabricante({ fab: '', mac: '44:19:B6:00:00:01' }).t === 'Hikvision');
ok('sin MAC conocida: la marca que dice su página', D.fabricante({ fab: '', mac: '00:1A:2B:00:00:01', web: 'MikroTik RouterOS' }).de === 'equipo');
ok('MAC privada y sin MAC se explican', D.fabricante({ fab: 'MAC privada (celular o compu)', mac: 'DA:A1:19:00:00:70' }).de === 'privada' && D.fabricante({ ip: '10.0.0.1' }).de === 'sinmac' && !!D.FAB_EXPLICA.sinmac);
// página web
ok('«Abrir»: la página en el puerto que corresponde', D.webDe({ ip: '1.2.3.4', puertos: [443] }).url === 'https://1.2.3.4/' && D.webDe({ ip: '1.2.3.4', puertos: [8080] }).url === 'http://1.2.3.4:8080/' && D.webDe({ ip: '1.2.3.4', puertos: [554] }) === null);
// comparar
const antes = [{ ip: '192.168.1.1', mac: 'AA:00:00:00:00:01' }, { ip: '192.168.1.2', mac: 'AA:00:00:00:00:02' }, { ip: '192.168.1.3', mac: '' }];
const ahora = [{ ip: '192.168.1.1', mac: 'AA:00:00:00:00:01' }, { ip: '192.168.1.9', mac: 'AA:00:00:00:00:02' }, { ip: '192.168.1.4', mac: 'AA:00:00:00:00:04' }];
const c = D.comparar(ahora, antes);
ok('compara por MAC: nuevo, cambió de IP y ya no responde', c.nuevos === 1 && c.cambioIP === 1 && c.faltan.length === 1 && c.faltan[0].ip === '192.168.1.3' && ahora[1].cambio === 'ip' && ahora[1].antes === '192.168.1.2' && ahora[2].cambio === 'nuevo');
ok('sin escaneo anterior no marca nada', D.comparar([{ ip: '1.1.1.1' }], null).nuevos === 0);
// CSV
const csv = D.csv([{ ip: '192.168.1.30', mac: '44:19:B6:A0:00:30', fab: 'Hikvision', tipo: 'camara', modelo: 'DS-7608NI-K2', puertos: [80, 554], ms: 1.25, cambio: 'nuevo' }, { ip: '10.0.0.1', nombre: 'dice "hola"; chau' }]);
const L = csv.slice(1).split('\r\n');
ok('CSV con BOM, «;» y comillas', csv.charCodeAt(0) === 0xFEFF && L.length === 3 && L[0].startsWith('"IP";"Tipo"') && L[1].includes('"Grabador"') && L[1].includes('"80 Página web, 554 Video RTSP"') && L[1].includes('"1,3"') && L[2].includes('"dice ""hola""; chau"'));
if (process.env.HERR === 'herr-beta') { // la de prueba (Ondi Scanner 1.7.1): lo que manda un equipo no se vuelve fórmula en Excel
  const F = D.csv([{ ip: '10.0.0.2', nombre: '=HYPERLINK("http://x","y")', modelo: '-x', serie: '-12', web: '+1' }]).split('\r\n')[1];
  ok('CSV · un texto que empieza con = + - @ va con \' adelante (los números negativos no)', F.includes('"\'=HYPERLINK(""http://x"",""y"")"') && F.includes('"\'-x"') && F.includes('"-12"') && F.includes('"\'+1"'), F); }
ok('lo que se guarda no lleva lo que se recalcula', JSON.stringify(D.resumir({ ip: '1.1.1.1', tipoV: 'x', busca: 'y', puertos: [], yo: false, ms: 0 })) === '{"ip":"1.1.1.1","ms":0}');
console.log(R.filter(x => x).length + ' de ' + R.length + ' pasan'); process.exit(R.every(x => x) ? 0 : 1);
