// Informe para pasar un flujo de n8n a Girvo, desde la consola. La lógica vive con la página: girvo/importar-n8n.js.
// Uso:  node servidor/automatizacion/importar-n8n.mjs servidor/n8n/*.json            (informe)
//       node servidor/automatizacion/importar-n8n.mjs --dibujo servidor/n8n/licitaciones.json   (borrador JSON)
import { readFileSync } from 'node:fs';
import { importar } from '../../girvo/importar-n8n.js';

const args = process.argv.slice(2), soloDibujo = args[0] === '--dibujo';
for (const f of args.filter((a) => !a.startsWith('--'))) {
  const r = importar(JSON.parse(readFileSync(f, 'utf8')));
  if (soloDibujo) { console.log(JSON.stringify(r.dibujo, null, 1)); continue; }
  console.log(`\n## ${f.split('/').pop()} · ${r.nombre}\n${Object.entries(r.cuenta).map(([k, v]) => `${k}: ${v}`).join(' · ')}`);
  for (const x of r.filas) console.log(`  [${x.estado.padEnd(7)}] ${x.nodo.padEnd(46).slice(0, 46)} → ${x.bloque || '—'}${x.si_falla ? ` (si falla: ${x.si_falla})` : ''}${x.nota ? ' · ' + x.nota : ''}`);
}
