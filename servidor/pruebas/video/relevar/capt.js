// capturas del video «Relevar con la red»: pantallas reales de la beta, red inventada
'use strict';
const R = '/home/claude/olumi-web', D = R + '/servidor/pruebas/documentacion', fs = require('fs'), path = require('path'), Mod = require('module');
let src = fs.readFileSync(D + '/relevar-red.js', 'utf8').replace(/^#!.*/, '');
const i = src.indexOf("console.log('\\n· Conectarse')"); src = src.slice(0, i) + `await (require('/tmp/vid-relevar/' + (process.env.G || 'guion.js')))({ br, abrir, F, ej, base, esp, S, A, C, PUERTO, errores }); await br.close(); srv.close(); await F.cerrar(); console.log('errores', errores); process.exit(0); })().catch(e => { console.error(e); process.exit(1); });`;
src = src.replace('newContext({ viewport: vp,', 'newContext({ viewport: vp, deviceScaleFactor: +(process.env.DSF || 2),').replace("path.resolve(__dirname, '../../..')", "'" + R + "'");
const m = new Mod(D + '/_video.js', module); m.filename = D + '/_video.js'; m.paths = Mod._nodeModulePaths(D).concat((process.env.NODE_PATH || '').split(':')); m._compile(src, m.filename);
