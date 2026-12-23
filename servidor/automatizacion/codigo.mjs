// El paso «Código»: corre JavaScript escrito por quien arma el flujo, encerrado.
// Cada corrida va en un proceso aparte que se mata al pasar el tope de tiempo, con 32 MB de memoria como mucho y sin las
// claves de la empresa (no hereda variables de entorno). Adentro, el código vive en un contexto vacío: no tiene require,
// process, fetch ni relojes; los datos entran y salen como texto JSON, así no recibe ningún objeto del proceso que lo aloja.
// El proceso arranca con --permission (sin disco, sin otros programas, sin hilos) y sin eval ni Function.
// En el servidor corre además en un contenedor aparte, SIN RED y sin nada adentro (servidor/propio/girvo/instalar.sh): el motor le habla por
// un archivo de conexión (CODIGO_SOCKET). Así, aunque alguien encontrara cómo salir de la jaula, no hay adónde ir ni qué leer.
import { spawn } from 'node:child_process';
import { connect, createServer } from 'node:net';
import { chmodSync, rmSync } from 'node:fs';

const CAJA = `
import vm from 'node:vm';
let t = ''; for await (const c of process.stdin) t += c;
const { codigo, datos, tope } = JSON.parse(t);
const ctx = vm.createContext(Object.create(null), { codeGeneration: { strings: false, wasm: false }, microtaskMode: 'afterEvaluate' });
ctx.__e = JSON.stringify(datos);
const antes = '(() => { "use strict"; const E = JSON.parse(__e), reg = []; delete globalThis.__e;'
  + ' const txt = (v) => { try { return typeof v === "string" ? v : JSON.stringify(v); } catch { return String(v); } };'
  + ' const log = (...a) => { if (reg.length < 50) reg.push(a.map(txt).join(" ").slice(0, 500)); };'
  + ' globalThis.console = { log, info: log, warn: log, error: log };'
  + ' const fin = (o) => { try { globalThis.__s = JSON.stringify(o); } catch { globalThis.__s = JSON.stringify({ error: "lo que devuelve tiene que ser texto, número, lista u objeto simple", reg }); } };'
  + ' (async (datos) => {\\n';
const despues = '\\n})(E).then((v) => fin({ v: v === undefined ? null : v, reg }), (e) => fin({ error: String((e && e.message) || e).slice(0, 400), reg })); })()';
const salir = (o) => process.stdout.write(JSON.stringify(o));
let guion;
try { guion = new vm.Script(antes + codigo + despues, { filename: 'codigo', lineOffset: -1 }); }
catch (e) { const l = /codigo:(\\d+)/.exec(String(e.stack || '')); salir({ error: 'está mal escrito' + (l ? ' en la línea ' + l[1] : '') + ': ' + e.message }); process.exit(0); }
try { guion.runInContext(ctx, { timeout: tope }); }
catch (e) { salir(e && e.code === 'ERR_SCRIPT_EXECUTION_TIMEOUT' ? { tiempo: true } : { error: String((e && e.message) || e).slice(0, 400) }); process.exit(0); }
const s = vm.runInContext('typeof __s === "string" ? __s : ""', ctx, { timeout: 1000 });
if (typeof s !== 'string' || !s) salir({ error: 'no terminó: quedó esperando algo que nunca llega' });
else if (s.length > 262144) salir({ error: 'devuelve demasiado (más de 256 KB)' });
else process.stdout.write(s);
`;

// De a dos como mucho: el contenedor del motor tiene 256 MB y una ráfaga de mensajes no puede llenarlo de procesos.
let corriendo = 0; const cola = [];
const turno = () => (corriendo < 2 ? (corriendo++, Promise.resolve()) : new Promise((r) => cola.push(r)));
const soltar = () => { const s = cola.shift(); if (s) s(); else corriendo--; };

// Los errores de JavaScript que más aparecen, dichos en palabras.
const claro = (m) => (/Code generation from strings/.test(m) ? 'eval y Function no están permitidos acá'
  : /dynamic import callback/.test(m) ? 'import no está permitido: el código no puede cargar módulos'
  : m.replace(/^(\w+) is not defined$/, '«$1» no existe (los datos del flujo se leen como datos.$1)')
    .replace(/^Cannot read properties of (undefined|null) \(reading '(.+)'\)$/, 'se quiso leer «$2» de algo que está vacío'));

// Devuelve { valor, registro } o tira un error con el motivo en palabras.
export async function correrCodigo(codigo, datos, { tope = 5 } = {}) {
  const seg = Math.max(1, Math.min(Number(tope) || 5, 30)), lento = new Error(`tardó más de ${seg} segundo${seg === 1 ? '' : 's'} y se cortó`);
  let entrada; try { entrada = JSON.stringify({ codigo: String(codigo ?? ''), datos, tope: seg * 1000 }); } catch { throw new Error('los datos del flujo no se pueden pasar al código'); }
  const caja = process.env.CODIGO_SOCKET;
  if (caja) return porLaCaja(caja, JSON.stringify({ codigo: String(codigo ?? ''), datos, tope: seg }), seg);
  await turno();
  try {
    const r = await new Promise((listo, mal) => {
      const h = spawn(process.execPath, ['--permission', '--disallow-code-generation-from-strings', '--max-old-space-size=32', '--no-warnings', '--input-type=module', '-e', CAJA], { env: {}, stdio: ['pipe', 'pipe', 'pipe'] });
      let sale = '', queja = '', cortado = false;
      const reloj = setTimeout(() => { cortado = true; h.kill('SIGKILL'); }, seg * 1000 + 2000);
      h.stdout.on('data', (c) => { sale += c; if (sale.length > 400000) { cortado = true; h.kill('SIGKILL'); } });
      h.stderr.on('data', (c) => { if (queja.length < 4000) queja += c; });
      h.on('error', (e) => { clearTimeout(reloj); mal(new Error('no se pudo arrancar: ' + e.message)); });
      h.on('close', () => {
        clearTimeout(reloj);
        if (cortado) return mal(lento);
        try { listo(JSON.parse(sale)); } catch { mal(new Error(/heap out of memory|Allocation failed/i.test(queja) ? 'se quedó sin memoria (el tope es 32 MB)' : /bad option/.test(queja) ? 'este servidor tiene un Node viejo: el paso «Código» necesita Node 22.13 o más nuevo' : 'se cortó sin devolver nada')); }
      });
      h.stdin.on('error', () => {}); h.stdin.end(entrada);
    });
    if (r.tiempo) throw lento;
    if (r.error) throw Object.assign(new Error(claro(r.error)), { registro: r.reg || [] });
    return { valor: r.v ?? null, registro: Array.isArray(r.reg) ? r.reg : [] };
  } finally { soltar(); }
}

// Del lado del motor: manda el código a la caja sin red y espera la respuesta.
const porLaCaja = (archivo, pedido, seg) => new Promise((bien, mal) => {
  const c = connect(archivo), partes = []; c.setTimeout(seg * 1000 + 60e3, () => c.destroy(new Error('no contestó')));
  c.on('connect', () => c.end(pedido)); c.on('data', (x) => partes.push(x));
  c.on('error', (e) => mal(new Error('la caja donde corre el código no está andando (' + (e.code || e.message) + ')')));
  c.on('end', () => { let r; try { r = JSON.parse(Buffer.concat(partes).toString('utf8')); } catch { return mal(new Error('se cortó sin devolver nada')); } r.error ? mal(Object.assign(new Error(r.error), { registro: r.registro || [] })) : bien(r); });
});
// Del lado de la caja: node codigo.mjs <archivo de conexión>
if (import.meta.url === `file://${process.argv[1]}`) {
  const archivo = process.argv[2]; delete process.env.CODIGO_SOCKET; rmSync(archivo, { force: true });
  createServer({ allowHalfOpen: true }, (c) => { const partes = []; let n = 0; c.on('error', () => {});
    c.on('data', (x) => { if ((n += x.length) > 8e6) c.destroy(); else partes.push(x); });
    c.on('end', async () => { let r; try { const p = JSON.parse(Buffer.concat(partes).toString('utf8')); r = await correrCodigo(p.codigo, p.datos, { tope: p.tope }); } catch (e) { r = { error: String(e?.message || e), registro: e?.registro || [] }; } c.end(JSON.stringify(r)); });
  }).listen(archivo, () => { chmodSync(archivo, 0o600); console.log('Código: escuchando en ' + archivo); });
}
