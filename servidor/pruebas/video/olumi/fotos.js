// Arma las «fotos» de obra inventadas (three.js) que el técnico sube en el video: fotos/obra-1.jpg … obra-3.jpg
const A = require('./arnes.js'), fs = require('fs'), path = require('path');
(async () => { const x = await A.abrir({ w: 1200, h: 900, reloj: false });
  for (const n of [1, 2, 3]) { await x.P.goto(x.local + '/_v/fotos.html?n=' + n); await x.P.waitForFunction(() => window.LISTO, null, { timeout: 60000 });
    const d = await x.P.evaluate(() => window.LISTO); fs.writeFileSync(path.join(__dirname, 'fotos', 'obra-' + n + '.jpg'), Buffer.from(d.split(',')[1], 'base64')); console.log('foto', n); }
  await x.b.close(); A.srv.close(); })();
