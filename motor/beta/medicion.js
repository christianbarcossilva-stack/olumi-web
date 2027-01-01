// Motor común (beta) · «Medir este equipo» (1/1/2027): siempre la misma prueba en cualquier equipo. La vista da una vuelta entera en doce segundos alrededor de lo que se está mirando y al
// final sale una tarjeta con los números, para copiar y mandar. Está en Ajustes › Imagen. Nació en el motor del juego (medicion.js); acá las cuentas son las nuestras.
// Se cuentan los cuadros DIBUJADOS (motor.despues), no los que pide el navegador: con la placa ocupada esos siguen diciendo 60 aunque la maqueta vaya a 18.
const DURA = 12000, ANTES = 800, n1 = v => v.toFixed(1).replace('.', ','), n0 = v => Math.round(v).toLocaleString('es-UY');

export function cuenta(T, E) {   // T: a qué hora terminó cada cuadro (ms) · E: con qué parte de los puntos salió
  const D = T.slice(1).map((t, i) => t - T[i]), O = [...D].sort((a, b) => a - b), q = p => O[Math.min(O.length - 1, Math.floor(O.length * p))] || 0, s = D.reduce((a, b) => a + b, 0);
  const fps = s ? D.length / s * 1000 : 0, bajos = q(0.95) ? 1000 / q(0.95) : 0, peor = O[O.length - 1] || 0, nitidez = E.length ? E.reduce((a, b) => a + b, 0) / E.length : 1;
  const nota = D.length < 5 ? ['No llegó a medir', 'Salieron muy pocos cuadros. Probá de nuevo con la maqueta ya abierta del todo.'] : fps >= 50 && bajos >= 30 ? ['Anda muy bien', 'La vista se mueve pareja.'] : fps >= 28 && bajos >= 18 ? ['Anda bien', 'Se puede trabajar cómodo. En un lugar muy grande puede sentirse algún salto.'] : ['Le cuesta', 'Probá con Calidad › Liviana. En una compu, revisá que esté enchufada y que el navegador tenga prendida la aceleración gráfica.'];
  return { cuadros: D.length, fps, bajos, peor, nitidez, nota }; }

function equipo(gl) { let p = ''; try { const x = gl.getExtension('WEBGL_debug_renderer_info'); p = gl.getParameter(x ? x.UNMASKED_RENDERER_WEBGL : gl.RENDERER) || ''; } catch (e) {} p = p.replace(/^ANGLE \((.*)\)$/, '$1').replace(/^[^,]*, (ANGLE Metal Renderer: )?/, '').replace(/ Direct3D.*| \(0x.*|, Unspecified.*/, '').trim(); const u = navigator.userAgent;
  const nav = (/Edg\/(\d+)/.exec(u) && 'Edge ' + RegExp.$1) || (/Firefox\/(\d+)/.exec(u) && 'Firefox ' + RegExp.$1) || (/Chrom(?:e|ium)\/(\d+)/.exec(u) && 'Chrome ' + RegExp.$1) || (/Version\/(\d+)[\d.]* .*Safari/.exec(u) && 'Safari ' + RegExp.$1) || 'Navegador', sis = /iPhone/.test(u) ? 'iPhone' : /iPad/.test(u) || (/Mac/.test(u) && navigator.maxTouchPoints > 1) ? 'iPad' : /Android/.test(u) ? 'Android' : /Windows/.test(u) ? 'Windows' : /Mac/.test(u) ? 'Mac' : 'Linux'; return { placa: p || 'no lo dice', nav: `${nav} en ${sis}` }; }

// da la vuelta y mide. va(segundos que faltan) · devuelve los números, o null si se cortó (Esc o tocar la pantalla)
export function medir(motor, va) { const { C, canvas, renderer } = motor, de = { ...C }, T = [], E = []; let t0 = 0, fin = null, dice = -1;
  return new Promise(listo => {
    const cierra = ok => { if (!fin) return; fin = null; motor.despues.splice(motor.despues.indexOf(cuadro), 1); removeEventListener('keydown', corta, true); canvas.removeEventListener('pointerdown', corta, true); document.removeEventListener('visibilitychange', corta); Object.assign(C, de); motor.dirty = true;
      listo(ok ? { ...cuenta(T, E), puntos: [Math.round(canvas.clientWidth * renderer.getPixelRatio()), Math.round(canvas.clientHeight * renderer.getPixelRatio())], calidad: motor.calidad(), ...equipo(renderer.getContext()) } : null); };
    const corta = e => { if (e.type === 'keydown') { if (e.key !== 'Escape') return; e.preventDefault(); e.stopImmediatePropagation(); } cierra(false); };
    const cuadro = () => { const t = performance.now(); if (t - t0 < ANTES) return; T.push(t); E.push(motor.puntosDe()); };
    fin = t => { if (!fin) return; if (!t0) t0 = t; const k = (t - t0 - ANTES) / DURA; if (k >= 1) return cierra(true); C.yaw = de.yaw + Math.max(0, k) * Math.PI * 2; motor.dirty = true; const q = Math.ceil((1 - Math.max(0, k)) * DURA / 1000); if (q !== dice) va(dice = q); requestAnimationFrame(fin); };
    motor.despues.push(cuadro); addEventListener('keydown', corta, true); canvas.addEventListener('pointerdown', corta, true); document.addEventListener('visibilitychange', corta); requestAnimationFrame(fin); }); }

export const filas = r => [['Cuadros por segundo', n0(r.fps)], ['En los momentos más pesados', n0(r.bajos)], ['La pausa más larga', n0(r.peor) + ' ms'], ['Nitidez al moverse', n0(r.nitidez * 100) + ' %'], ['Tamaño de la imagen', r.puntos.join(' × ')], ['Calidad elegida', { auto: 'Automática', alta: 'Alta', liviana: 'Liviana' }[r.calidad] || r.calidad], ['Placa de video', r.placa], ['Navegador', r.nav]];
export const texto = (r, lugar) => [`Maqueta «${lugar}» · ${new Date().toLocaleString('es-UY', { dateStyle: 'short', timeStyle: 'short', hour12: false })}`, r.nota[0], ...filas(r).map(([k, v]) => `${k}: ${v}`), `Cuadros medidos: ${r.cuadros}`].join('\n');
