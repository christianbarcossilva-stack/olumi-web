// Arma los diccionarios de Ondi Scanner (src/ui/i18n/<idioma>.json) a partir de es.txt («id|texto en español») y de
// <idioma>.txt («id|traducción», en cualquier orden). Revisa que cada traducción tenga las mismas marcas que el español
// ({ip}, %d, %s, <b>…; los %d y %s en el mismo orden, porque los usa Go) y avisa lo que falta o sobra. Uso: node ondi/scanner/i18n/armar.js
const fs = require('fs'), path = require('path');
const IDIOMAS = ['en', 'pt', 'fr', 'de', 'it', 'ru', 'zh-CN', 'ja', 'ko', 'ar', 'hi', 'tr', 'pl', 'id', 'vi'];
const leer = f => Object.fromEntries(fs.readFileSync(f, 'utf8').split('\n').filter(l => l.includes('|')).map(l => { const i = l.indexOf('|'); return [l.slice(0, i).trim(), l.slice(i + 1).trim()]; }));
const ES = leer(path.join(__dirname, 'es.txt')), marcas = s => (s.match(/\{\w+\}|%[ds]|<\/?\w+[^>]*>/g) || []).sort().join(' ');
const SAL = path.join(__dirname, '../src/ui/i18n'); fs.mkdirSync(SAL, { recursive: true });
let mal = 0;
for (const l of IDIOMAS) { const f = path.join(__dirname, l + '.txt'); if (!fs.existsSync(f)) { console.log(l + ': falta ' + l + '.txt'); mal++; continue; }
  const X = leer(f), t = {}, faltan = [], raras = [];
  for (const [id, es] of Object.entries(ES)) { const x = X[id]; if (!x) { faltan.push(id + '|' + es); continue; } if (marcas(x) !== marcas(es) || (es.match(/%[ds]/g) || []).join('') !== (x.match(/%[ds]/g) || []).join('')) raras.push(`${id}: «${es}» → «${x}»`); t[es] = x; }
  const sobran = Object.keys(X).filter(id => !ES[id]);
  fs.writeFileSync(path.join(SAL, l + '.json'), JSON.stringify({ t }));
  console.log(`${l}: ${Object.keys(t).length} de ${Object.keys(ES).length}` + (faltan.length ? ` · faltan ${faltan.length}` : '') + (raras.length ? ` · marcas distintas ${raras.length}` : '') + (sobran.length ? ` · sobran ${sobran.join(',')}` : ''));
  if (faltan.length || raras.length) { mal++; [...faltan.slice(0, 8), ...raras.slice(0, 8)].forEach(x => console.log('   ' + x)); } }
process.exit(mal ? 1 : 0);
