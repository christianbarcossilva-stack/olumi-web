// El ritmo del motor (motor/beta/ritmo.js) con una placa de mentira: una fila de trabajo, un navegador que también la usa y que frena cuando se atrasa, y la noticia de que un cuadro terminó, que llega tarde.
//   node servidor/pruebas/motor/ritmo.mjs     (también corre con: node servidor/pruebas/motor/correr.js ritmo)
import fs from 'fs'; import { fileURLToPath } from 'url';
const { ritmo } = await import('data:text/javascript,' + encodeURIComponent(fs.readFileSync(new URL('../../../motor/beta/ritmo.js', import.meta.url), 'utf8')));

// entera: ms de placa de un cuadro con todos los puntos (o una función del tiempo) · pie: la parte que cuesta igual con menos · navegador: ms de placa que se lleva él en cada vuelta · aviso: lo que demora la noticia · cpu: ms de procesador por cuadro
function mundo({ entera, pie = 0.25, navegador = 3, aviso = 40, hz = 60, cpu = 5, celular = false }) {
  let ahora = 0, libre = 0, sem = 7; const az = () => (sem = sem * 16807 % 2147483647) / 2147483647, vs = 1000 / hz, costo = typeof entera === 'function' ? entera : () => entera;
  const gl = { TIMEOUT_EXPIRED: 'T', SYNC_GPU_COMMANDS_COMPLETE: 0, fenceSync: () => ({ fin: libre + aviso }), clientWaitSync: f => ahora >= f.fin ? 'S' : 'T', deleteSync() {}, flush() {} }, R = ritmo(gl);
  return { R, get ahora() { return ahora; }, pasa(ms) { ahora += ms; }, corre(ms, mueve, avisa) { const fin = ahora + ms, E = []; let n = 0, cola = 0, prox = ahora + vs; while (ahora < fin) { ahora = prox; prox = ahora + vs; if (libre - ahora > 50) continue; libre = Math.max(ahora, libre) + navegador; R.mira(ahora); if (mueve === null) continue;   // quieta y ya afinada: no se dibuja
        const e = mueve ? celular ? R.salta(ahora) : R.mueve(ahora) : 1; if (!R.cabe()) continue; R.abre(e); libre = Math.max(ahora + 4, libre) + costo(ahora) * (pie + (1 - pie) * e * e) * (0.88 + az() * 0.24) * (az() < 0.08 ? 1.6 : 1); R.cierra(ahora, true, avisa ? [avisa] : null); avisa = null; n++; E.push(e); cola = Math.max(cola, libre - ahora); const pc = typeof cpu === 'function' ? cpu(ahora) : cpu; while (prox < ahora + pc) prox += vs; }
      const U = E.slice(-40); return { cps: Math.round(n * 1000 / ms), esc: [Math.min(...U), Math.max(...U)], ms: +R.ms.toFixed(1), cola: Math.round(cola) }; } }; }

export function casos() { const L = [], ok = (n, b, d) => L.push(['Ritmo · ' + n, !!b, typeof d === 'string' ? d : JSON.stringify(d)]), anda = o => { const m = mundo(o); m.corre(1500, false); m.corre(2500, true); return [m.corre(5000, true), m]; };
  { const [r, m] = anda({ entera: 9, aviso: 12 }); ok('si a la placa le sobra, 60 por segundo con todos los puntos', r.cps > 58 && r.esc[0] === 1 && r.cola < 40, r); ok('y pasa a cuatro muestras por punto', m.R.finos === 1); }
  { const [r] = anda({ entera: 18, aviso: 45, navegador: 5 }); ok('que la noticia llegue tarde no frena los cuadros', r.cps >= 50 && r.esc[0] >= 0.6 && r.esc[1] < 1, r); }
  { const [r] = anda({ entera: 60, navegador: 5, aviso: 15 }); ok('una placa integrada llega a 30 con la mitad de los puntos por lado', r.cps >= 28 && r.esc[1] === 0.5, r); }
  { const [r, m] = anda({ entera: 150, navegador: 8, aviso: 15 }); ok('a una placa vieja no se le junta trabajo', r.cps >= 11 && r.cola < 200 && m.R.espera <= 2, r); }
  { const [r] = anda({ entera: 8, cpu: 30, aviso: 30 }); ok('si el que no llega es el procesador, no se pierden puntos', r.esc[0] === 1, r); }
  { const [r] = anda({ entera: 8, hz: 30, aviso: 30 }); ok('en una pantalla que va a 30 por ahorro, tampoco', r.esc[0] === 1, r); }
  { const m = mundo({ entera: t => t < 4200 ? 46 : 8, hz: 30, aviso: 30 }); m.corre(1500, false); m.corre(4500, true); m.corre(400, false); m.corre(900, null); m.corre(3500, true); const r = m.corre(3000, true); ok('ni si arrancó pesada, todo cargando: después de una pausa vuelven todos', r.esc[0] === 1 && r.cps >= 28, r); }
  { const [r] = anda({ entera: 60, hz: 30, navegador: 5, aviso: 15 }); ok('en esa pantalla, si la placa no llega a 30 sí baja', r.esc[1] < 1 && r.cps >= 24, r); }
  { const m = mundo({ entera: 22, hz: 30, aviso: 20 }); m.corre(500, false); m.corre(900, null); const r = m.corre(6000, true); ok('sabiendo que la pantalla va a 30, ni lo intenta', r.esc[0] === 1 && m.R.esc === 1, r); }
  { const m = mundo({ entera: 8, cpu: t => t < 4200 ? 40 : 20, aviso: 30 }); m.corre(1500, false); m.corre(4500, true); const r = m.corre(4000, true); ok('con el procesador justo, un arranque lento no la deja borrosa', r.esc[0] === 1, r); }
  { const m = mundo({ entera: t => t > 6000 && t < 12000 ? 40 : 9 }); m.corre(1500, false); m.corre(4500, true); const a = m.corre(6000, true); m.corre(2500, true); const b = m.corre(3000, true); ok('un rato ocupada: baja lo que hace falta y después vuelven todos', a.esc[1] <= 0.6 && a.cps > 38 && b.esc[1] === 1 && b.cps > 57, [a, b]); }
  { const f = o => { const m = mundo({ ...o, celular: true }); m.corre(1000, false); m.corre(12000, true); return m.R.lienzo; }, a = f({ entera: 9 }), b = f({ entera: 90 }); ok('en el celular sube de a saltos si puede, y baja si no', a === 0.85 && b === 0.4, [a, b]); }
  { const m = mundo({ entera: 10 }); let y = 0; m.corre(17, false, () => { y = m.ahora; }); const t0 = m.ahora; m.corre(200, false); ok('avisa cuando el cuadro terminó, no antes', y >= t0 + 40, [Math.round(t0), Math.round(y)]); const a = () => {}; m.corre(17, false, a); const q = m.R.olvida(true); ok('si se pierde la placa, devuelve a quienes esperaban', q.length === 1 && q[0] === a && m.R.espera === 0); }
  { const m = mundo({ entera: 9 }); m.corre(2000, true); const a = m.R.ms; m.pasa(60000); m.corre(300, true); ok('un rato con la página tapada no cuenta como lentitud', Math.abs(m.R.ms - a) < 4, [a, m.R.ms]); }
  return L; }
if (process.argv[1] === fileURLToPath(import.meta.url)) { let mal = 0; for (const [n, b, d] of casos()) { console.log((b ? 'PASA ' : 'FALLA') + '  ' + n + (d ? '  · ' + d : '')); if (!b) mal++; } process.exit(mal ? 1 : 0); }
