// apertura y cierre con la marca. Uso: node marca.js intro|cierre
const L = require('./lib.js'), cual = process.argv[2] || 'intro';
(async () => { L.EXTRA['/_v/marca.html'] = __dirname + '/marca.html'; const x = await L.abrir(cual); await x.P.goto(x.base + '/_v/marca.html' + (cual === 'cierre' ? '?fin=1' : '')); await L.pausar(); await x.P.evaluate(() => empezar()); await L.pasar(cual === 'cierre' ? 6500 : 5000); await L.cerrar(x, cual); })().catch(e => { console.error(e); process.exit(1); });
