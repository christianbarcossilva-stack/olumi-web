// Motor común (beta) · el ritmo (23/12): cuándo se dibuja un cuadro y con cuántos puntos, para que moverse por la maqueta sea parejo en cualquier equipo.
//   · Lo que vale es cada cuánto TERMINA un cuadro cuando se le piden seguidos a la placa. Lo que tarda en avisar que terminó no dice nada: con la Mac ocupada avisa a los 60 u 80 ms de un
//     cuadro que le costó 10, y esperar ese aviso para pedir el siguiente la dejaba en 18 cuadros por segundo y con la mitad de los puntos (medido el 23/12). Su cronómetro tampoco: con poco
//     trabajo la placa baja la marcha y dice que tarda más.
//   · Con la vista en movimiento, si no llega a 60 cuadros por segundo, la escena se dibuja con menos puntos: los justos y mientras haga falta. Si con menos puntos no mejora, el que no
//     llega es otro (el procesador, una pantalla que va a 30): vuelven todos. Quieta, siempre con todos.
//   · Si ni así llega, no se le junta trabajo: cuanto más tarda, menos cuadros quedan en espera, y entre uno y otro responden los botones.
// No sabe nada de la maqueta: gl es la placa y lo demás le llega en cada llamada. Por eso se prueba sola, con una placa de mentira (servidor/pruebas/motor/ritmo.mjs).
const LISTO = 17.6, LENTO = 19.5, MENOS = 0.5, FILA = [[30, 6], [60, 3], [120, 2], [Infinity, 1]];   // entre LISTO y LENTO (ms por cuadro) no se toca nada · MENOS: puntos por lado, como mucho la mitad · FILA: hasta qué costo, cuántos cuadros sin terminar

export function ritmo(gl) {
  const F = [], H = [], en = v => Math.round(v * 20) / 20; let visto = 0, ultimo = 0, usa = 1, tM = 0, tU = -1e9, tE = -1e9, subio = 0, tope = 1, libre = 0, calma = 20000, antes = null, duda = null, cola = 0, parejo = 0;
  // ms: cada cuánto termina un cuadro · esc: puntos por lado con la vista en movimiento · lienzo: lo mismo en el celular · finos: 1 si le sobra para cuatro muestras por punto · espera: cuadros pedidos sin terminar
  const R = { ms: 16.7, esc: 1, lienzo: 0.6, finos: 0, get espera() { return F.length; } };
  let sabe = false; const anota = v => { H.push(v); if (H.length > 24) H.shift(); if (!(sabe = H.length > 2 && H.reduce((a, b) => a + b, 0) > 130)) return; const m = 4 * [...H].sort((a, b) => a - b)[H.length >> 1], O = H.filter(v => v <= m); R.ms = O.reduce((a, b) => a + b, 0) / O.length; };   // sabe: ya hay con qué opinar de estos puntos. Uno larguísimo no cuenta: fue otra cosa que hizo la página

  // al empezar cada vuelta: lo que terminó desde la anterior
  R.mira = t => { const corte = t - visto > 3000; visto = t;   // corte: la página estuvo tapada y los tiempos no valen
    while (F.length && gl.clientWaitSync(F[0].f, 0, 0) !== gl.TIMEOUT_EXPIRED) { const c = F.shift(); gl.deleteSync(c.f); if (c.avisa) for (const f of c.avisa) f();
      if (!corte && c.vale && c.s === usa) { if (c.t - ultimo < 40) anota(t - ultimo); else if (!F.length && !sabe) R.ms = Math.max(1, t - c.t - 25); } ultimo = t; } };   // uno suelto, sin nadie cerca: queda lo que tardó menos lo que suele demorar la noticia
  // ¿se le puede pedir otro?
  R.cabe = () => F.length < FILA.find(f => R.ms < f[0])[1];
  // antes y después de dibujar. escala: puntos por lado de este cuadro · vale: uno que estrenó programas no dice nada del equipo · avisa: a quiénes, cuando esté en la pantalla
  R.abre = escala => { if (escala !== usa) { usa = escala; H.length = 0; sabe = false; } };
  R.cierra = (t, vale, avisa) => { cola += (F.length - cola) * 0.05; F.push({ f: gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0), t, vale, avisa, s: usa }); gl.flush(); };

  // los puntos por lado que harían falta para llegar. Una cuarta parte del cuadro (mallas, sombras) cuesta lo mismo con menos
  const ideal = () => Math.max(MENOS, Math.min(1, en(Math.sqrt(Math.max(0, (16.7 / R.ms * (0.25 + 0.75 * usa * usa) - 0.25) / 0.75)))));
  // gana: cuánto tiene que mejorar para creer que fue por los puntos y no de casualidad
  const gana = (b, a) => 0.12 * (1 - (b / a) ** 2), baja = (s, t) => { antes = { ms: R.ms, esc: R.esc }; R.esc = s; tE = t; };
  R.mueve = t => { const arranca = t - tU > 1000; tU = t; if (arranca && usa === 1 && sabe && t - tE > 15000) { antes = duda = null; tM = t; R.esc = 1; if (t > libre && R.ms > LENTO) baja(ideal(), t); return R.esc; }   // recién se mueve: ya se sabe cuánto venía costando quieta, con todos los puntos
    if (t - tM < 250 || usa !== R.esc || !sabe) return R.esc; tM = t; if (t > libre) tope = 1; const falta = R.ms > LENTO;
    // bordes más limpios al moverse: tres segundos parejos con todos los puntos y sin trabajo atrasado, y pasa de dos muestras por punto a cuatro. Si después no alcanza, vuelve y no se prueba más
    if (!R.finos) { parejo = R.esc === 1 && R.ms < 17.2 && cola < 2.2 ? parejo || t : 0; if (parejo && t - parejo > 3000) R.finos = 1; } else if (falta) R.finos = -1;
    // con menos puntos tarda lo mismo: no era eso y vuelven todos. Si al volver tarda más que recién, sí era: el equipo se había puesto lento justo en el medio
    if (duda) { const d = duda; duda = null; if (R.ms > d.ms * (1 + gana(d.esc, R.esc))) { libre = 0; R.esc = d.esc; tE = t; return R.esc; } }
    if (antes) { const a = antes; antes = null; if (falta && R.ms > a.ms * (1 - gana(R.esc, a.esc))) { duda = { ms: R.ms, esc: R.esc }; R.esc = a.esc; libre = t + calma; calma *= 3; return R.esc; } }
    if (!falta) { calma = 20000; if (R.ms < LISTO && R.esc < tope) { R.esc = Math.min(tope, en(R.esc + 0.05)); subio = tE = t; } return R.esc; }
    if (t - subio < 1500) { tope = Math.max(MENOS, en(R.esc - 0.05)); libre = t + 25000; R.esc = tope; return R.esc; }   // recién subió y ya no llega: un escalón menos, y por un rato no se prueba otra vez
    if (R.esc > MENOS && (t > libre || tope < 1)) baja(Math.min(ideal(), Math.max(MENOS, en(R.esc - 0.05))), t); return R.esc; };
  // en el celular la imagen va derecho a la pantalla y cambiarle los puntos rehace el lienzo: de a saltos, cada casi un segundo, y con 30 cuadros alcanza
  R.salta = t => { if (t - tM < 900 || !sabe) return R.lienzo; tM = t; if (R.ms > 31) { R.lienzo = Math.max(0.4, en(R.lienzo - 0.1)); libre = t + 20000; } else if (R.ms < 18.5 && t > libre) R.lienzo = Math.min(0.85, en(R.lienzo + 0.1)); return R.lienzo; };
  // se eligió otra calidad, o la placa se perdió y volvió: se empieza de nuevo. Devuelve a quienes esperaban un cuadro que ya no va a llegar
  R.olvida = perdida => { H.length = parejo = libre = 0; sabe = false; antes = duda = null; tE = -1e9; calma = 20000; R.esc = tope = 1; return perdida ? F.splice(0).flatMap(c => c.avisa || []) : []; };
  return R; }
