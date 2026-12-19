// Ondi Cámaras · prueba de las cuentas contra las hojas de datos.  node servidor/pruebas/herr/camaras/cuentas.mjs
// Sale con código 1 si algo no da. Revisa, por cada modelo del catálogo y cada lente:
//  1) que las distancias DORI que calcula la herramienta (densidad del centro ÷ 25, 62,5, 125 y 250 px/m) den las de la
//     tabla del fabricante (tolerancia: el redondeo de la hoja, que publica 6 m donde la cuenta da 6,7 m);
//  2) que los ángulos horizontal, vertical y diagonal de la lente armada den los de la hoja (±0,15°);
//  3) que la proyección de la lente vaya y vuelva al mismo píxel y que un metro a s metros ocupe fc/s píxeles en el centro;
//  4) una prueba independiente: la densidad que sale de la focal y del tamaño del sensor (lo que usa la cámara genérica),
//     comparada con la tabla DORI del fabricante;
//  5) zona ciega, alcance de la luz y paredes (alta, baja y más baja que lo que se mira) con escenas armadas a mano.
const HERR = process.env.HERR || 'herr';   // HERR=herr-beta prueba la versión en prueba
const { DORI, lente, datosLente, datosGenerica, pose, pixel, ppmEn, resumen, RAD, pixelDe } = await import(`../../../../ondi/${HERR}/camaras/optica.js`);
const { CATALOGO, MARCAS } = await import(`../../../../ondi/${HERR}/camaras/catalogo.js`);
const { cobertura, bordes, nivelEn, resumenArea, tapado } = await import(`../../../../ondi/${HERR}/camaras/cobertura.js`);

let fallas = 0; const mal = m => { fallas++; console.log('  FALLA: ' + m); };
const f1 = (x, n = 1) => x == null ? '—' : x.toFixed(n).replace('.', ',');
const decs = x => { const s = String(x); return s.includes('.') ? s.split('.')[1].length : 0; };

console.log('\n1 y 2) Catálogo contra la hoja de datos (DORI en metros: hoja / Ondi · ángulos en grados: hoja / Ondi)\n');
let nModelos = 0, nLentes = 0, nDori = 0, peorDori = 0, peorAng = 0;
for (const M of CATALOGO) {
  nModelos++; console.log(`${MARCAS[M.marca]} ${M.modelo} · ${M.W}×${M.H}${M.sensor ? ' · ' + M.sensor : ''} · ${M.fuente}`);
  for (const q of M.lentes) {
    nLentes++; const D = datosLente(M, q.f), L = lente({ W: M.W, H: M.H, fc: D.fc, h: D.h, v: D.v, d: D.d, rect: D.rect });
    let lin = `   ${q.f ? f1(q.f) + ' mm' : 'fija'} · densidad ${Math.round(L.fc)} px/rad (${D.fuente}) · k=${L.k.toFixed(2)} cx=${L.cx.toFixed(2)} cy=${L.cy.toFixed(2)}`;
    if (q.dori) {
      nDori++; const calc = [25, 62.5, 125, 250].map(p => L.fc / p);
      lin += '\n     DORI ' + ['D', 'O', 'R', 'I'].map((k, i) => `${k} ${f1(q.dori[i])}/${f1(calc[i])}`).join(' · ');
      q.dori.forEach((v, i) => { const tol = Math.max(Math.pow(10, -decs(v)) * 1.0001, v * 0.01), dif = Math.abs(calc[i] - v); peorDori = Math.max(peorDori, dif / v);
        if (dif > tol) mal(`${M.modelo} ${q.f} mm: ${['Detectar', 'Observar', 'Reconocer', 'Identificar'][i]} da ${f1(calc[i], 2)} m y la hoja dice ${v} m`); });
    } else lin += `\n     DORI (${q.doriHoja ? 'la tabla de la hoja no sigue la norma: ' + q.doriHoja.join(' · ') + ' m; acá' : 'sin tabla en la hoja'}) D ${f1(L.fc / 25)} · O ${f1(L.fc / 62.5)} · R ${f1(L.fc / 125)} · I ${f1(L.fc / 250)} m`;
    const ang = [['H', q.h, L.hfov], ['V', q.v, L.vfov], ['D', q.d, L.dfov]];
    lin += '\n     ángulos ' + ang.map(([k, a, b]) => `${k} ${a == null ? '—' : f1(a)}/${f1(b)}`).join(' · ');
    // la diagonal de una lente angosta (< 45°) queda libre: con grados enteros en la hoja, horizontal, vertical y diagonal no cierran entre sí
    for (const [k, a, b] of ang) if (a != null && !(k === 'D' && D.rect)) { const tol = k === 'D' && D.h < 45 ? 1.2 : 0.15; if (tol < 1) peorAng = Math.max(peorAng, Math.abs(a - b)); if (Math.abs(a - b) > tol) mal(`${M.modelo} ${q.f} mm: ángulo ${k} da ${f1(b, 2)}° y la hoja dice ${a}°`); }
    if (D.rect && q.d) lin += `\n     (la densidad sale del ángulo: lente tomada sin deformación, la diagonal da ${f1(L.dfov)}° y la hoja dice ${f1(q.d)}°)`;
    console.log(lin);
    // 3) ida y vuelta de la proyección, y un metro en el centro
    for (let t = 0; t < 200; t++) { const x = (Math.random() - 0.5) * M.W, y = (Math.random() - 0.5) * M.H, r = L.rayo(x, y), p = L.proyectar(r[0], r[1], r[2]);
      if (!p || Math.hypot(p[0] - x, p[1] - y) > 1e-3) { mal(`${M.modelo} ${q.f} mm: la proyección no vuelve al mismo píxel (${f1(x)}, ${f1(y)})`); break; } }
    for (const s of [3, 10, 30]) { const a = L.proyectar(-0.01, 0, s), b = L.proyectar(0.01, 0, s), px = (b[0] - a[0]) / 0.02;   // densidad en el centro
      if (Math.abs(px / (L.fc / s) - 1) > 0.002) mal(`${M.modelo} ${q.f} mm: en el centro, a ${s} m, da ${f1(px)} px/m y debería dar ${f1(L.fc / s)} px/m`); }
    let prev = -Infinity; for (let i = 0; i <= 60; i++) { const a = (i / 60) * (L.hfov / 2) * RAD, p = L.proyectar(Math.sin(a), 0, Math.cos(a)); if (!p || p[0] < prev) { mal(`${M.modelo} ${q.f} mm: la proyección no crece hacia el borde`); break; } prev = p[0]; }
  }
}
// varifocales: en las puntas tiene que dar lo publicado, y en el medio crecer parejo
for (const M of CATALOGO.filter(m => m.vari)) { const a = M.lentes[0], b = M.lentes[M.lentes.length - 1]; let ant = 0;
  for (let i = 0; i <= 10; i++) { const f = a.f * Math.pow(b.f / a.f, i / 10), D = datosLente(M, f); if (D.fc <= ant) mal(`${M.modelo}: la densidad no crece con la focal en ${f1(f)} mm`); ant = D.fc; } }
console.log(`\n   ${nModelos} modelos, ${nLentes} lentes, ${nDori} con tabla DORI. Mayor diferencia DORI ${f1(peorDori * 100)} % (redondeo de la hoja), mayor diferencia de ángulo ${f1(peorAng, 2)}° (la diagonal de las lentes de menos de 45°, hasta 1,2°).`);

console.log('\n4) Prueba independiente: densidad por focal y sensor (cámara genérica) contra la tabla DORI del fabricante\n');
const indep = [];
for (const M of CATALOGO) for (const q of M.lentes) if (q.dori && q.f && M.sensor) {
  const g = datosGenerica({ W: M.W, H: M.H, sensor: M.sensor, f: q.f }), d = g.fc / 25, dif = (d / q.dori[0] - 1) * 100; indep.push(Math.abs(dif));
  console.log(`   ${MARCAS[M.marca]} ${M.modelo} ${f1(q.f)} mm (${M.sensor}, píxel ${f1(g.pixel * 1000, 2)} µm): Detectar ${f1(d)} m · hoja ${q.dori[0]} m · ${dif >= 0 ? '+' : ''}${f1(dif)} %`);
}
indep.sort((a, b) => a - b);
console.log(`   Mediana de la diferencia: ${f1(indep[indep.length >> 1])} %, peor ${f1(indep[indep.length - 1])} %. (La genérica solo sabe el formato nominal del sensor; por eso el catálogo usa la tabla del fabricante.)`);
{ const M = CATALOGO.find(m => m.id === 'dahua-hfw1230s1-s5');   // sensor conocido (1/2,8" de 2 MP, píxel de 2,9 µm): ahí la física tiene que dar la tabla
  for (const q of M.lentes) { const g = datosGenerica({ W: M.W, H: M.H, sensor: M.sensor, f: q.f }); if (Math.abs(g.fc / 25 / q.dori[0] - 1) > 0.03) mal(`focal y sensor no dan la tabla de ${M.modelo} ${q.f} mm`); } }

console.log('\n5) Escenas armadas a mano\n');
{ // zona ciega y niveles en el eje: cámara a 3 m mirando 25° hacia abajo, lo que se mira a 1,6 m
  const M = CATALOGO.find(m => m.id === 'dahua-hfw2441s-s'), D = datosLente(M, 2.8), L = lente({ W: M.W, H: M.H, fc: D.fc, h: D.h, v: D.v, d: D.d });
  const cam = { x: 0, y: 0, alto: 3, rumbo: 0, incl: 25 }, h = 1.6, R = resumen(L, cam, h, M.ir), esperado = (3 - h) / Math.tan((25 + L.vfov / 2) * RAD);
  console.log(`   Zona ciega (3 m, 25°, vertical ${f1(L.vfov)}°): ${f1(R.ciego, 2)} m · a mano ${f1(esperado, 2)} m`);
  if (Math.abs(R.ciego - esperado) > 0.005) mal('zona ciega');
  const cob = cobertura(cam, L, h, Infinity, [], { n: 720 }), eje = cob.rayos.find(r => r.a === 0);
  console.log(`   Entrada a la imagen sobre el eje: ${f1(cob.ciego[0], 2)} m (debe ser la zona ciega)`);
  if (Math.abs(cob.ciego[0] - esperado) > 0.02) mal('la cobertura no empieza donde termina la zona ciega');
  // cada nivel termina donde la densidad del centro (fc / s) llega a su umbral: se apunta la cámara justo a ese punto
  for (let i = 0; i < 4; i++) { const s = L.fc / DORI[i].ppm, r = Math.sqrt(s * s - 1.4 * 1.4), c3 = { ...cam, incl: Math.atan2(1.4, r) / RAD };
    const cb = cobertura(c3, L, h, Infinity, [], { n: 720 }), e3 = cb.rayos.find(q => q.a === 0), seg = e3.segs.filter(q => q[2] === i).pop();
    console.log(`   ${DORI[i].n} (cámara apuntada a ${f1(r, 2)} m): termina a ${seg ? f1(seg[1], 2) : '—'} m del pie · a mano ${f1(r, 2)} m (${f1(s, 2)} m en línea recta)`);
    if (!seg || Math.abs(seg[1] - r) / r > 0.003) mal(`nivel ${DORI[i].n} sobre el eje`); }
  // de noche: la luz llega a 30 m en línea recta
  const cn = cobertura(cam, L, h, M.ir, [], { n: 720 }), en = cn.rayos.find(r => r.a === 0), fin = Math.max(...en.segs.map(s => s[1])), rl = Math.sqrt(30 * 30 - 1.4 * 1.4);
  console.log(`   De noche (infrarrojo 30 m): se ve hasta ${f1(fin, 2)} m · a mano ${f1(rl, 2)} m`); if (Math.abs(fin - rl) > 0.05) mal('alcance de la luz');
  // paredes: una alta a 10 m tapa todo lo de atrás; una de 2,2 m tapa de 10 a 17,5 m; una de 1,2 m (más baja que 1,6) no tapa
  for (const [alto, desde, hasta] of [[4, 10, Infinity], [2.2, 10, 10 * 1.4 / 0.8], [1.2, null, null]]) {
    const B = bordes([{ a: [10, -5], b: [10, 5], alto }]), c2 = cobertura(cam, L, h, Infinity, B, { n: 720 }), e2 = c2.rayos.find(r => Math.abs(r.a) < 1e-9);
    const hueco = []; let ult = 0; for (const s of e2.segs) { if (s[0] > ult + 1e-6) hueco.push([ult, s[0]]); ult = s[1]; }
    const tap = hueco.find(x => x[0] > 5);
    console.log(`   Pared de ${f1(alto)} m a 10 m: ${tap ? `tapa de ${f1(tap[0], 2)} a ${f1(tap[1], 2)} m` : (e2.segs.length && ult < 12 ? `tapa desde ${f1(ult, 2)} m` : 'no tapa')}`);
    if (desde == null) { if (tap && tap[1] - tap[0] > 0.01) mal('una pared más baja que lo que se mira no debería tapar'); }
    else if (hasta === Infinity) { if (Math.abs(ult - 10) > 0.01 || tap) mal('la pared alta tendría que tapar todo desde 10 m'); }
    else if (!tap || Math.abs(tap[0] - desde) > 0.02 || Math.abs(tap[1] - hasta) > 0.05) mal('sombra de la pared baja');
    // la línea de la cámara a lo que se mira (la que usa «Mirar a» para elegir) dice lo mismo que la sombra de la cobertura
    for (const d of [8, 12, 20]) { const enSombra = desde != null && d > desde && d < hasta; if (tapado(B, [0, 0, cam.alto], [d, 0, h]) !== enSombra) mal(`pared de ${f1(alto)} m: la línea a ${d} m`); } }
  console.log('   La línea de la cámara a lo que se mira (para «Mirar a») coincide con la sombra de cada pared a 8, 12 y 20 m');
  // la vista 3D y el plano dicen lo mismo: px/m de una persona parada sobre el eje, por la proyección
  const P = [8, h, 0], p = pose(cam), v = ppmEn(L, p, P), s = Math.hypot(8, 1.4);
  console.log(`   Persona a 8 m sobre el eje: ${f1(v)} px/m por la proyección · fc/s = ${f1(L.fc / s)} px/m · nivel en el plano: ${DORI[nivelEn(cob, 8, 0)].n}`);
  if (Math.abs(v / (L.fc / s) - 1) > 0.01) mal('px/m en el eje');
  const ar = resumenArea([cob], { x0: 0, y0: -10, x1: 30, y1: 10 }, []);
  console.log(`   Área 30 × 20 m: ${['I', 'R', 'O', 'D'].map((k, i) => `${k} ${f1(ar.niveles[i])} m²`).join(' · ')} · sin ver ${f1(ar.nada)} m² (celda ${f1(ar.paso, 2)} m)`);
  if (Math.abs(ar.niveles.reduce((a, b) => a + b, 0) + ar.nada - 600) > 1) mal('el área no suma');
}
{ // la cámara genérica: el ángulo sale del ancho del sensor y la focal
  const g = datosGenerica({ W: 1920, H: 1080, sensor: '1/2,8"', f: 3.6 }), L = lente({ W: 1920, H: 1080, fc: g.fc });
  const ancho = g.pixel * 1920, esperado = 2 * Math.atan(ancho / 2 / 3.6) / RAD;
  console.log(`   Genérica 2 MP 1/2,8" 3,6 mm: sensor de ${f1(ancho, 2)} mm de ancho → ${f1(L.hfov, 2)}° horizontal (a mano ${f1(esperado, 2)}°), Detectar a ${f1(g.fc / 25)} m`);
  if (Math.abs(L.hfov - esperado) > 0.01) mal('ángulo de la genérica');
}
console.log(fallas ? `\n${fallas} cosas no dan.\n` : '\nTodo da.\n');
process.exit(fallas ? 1 : 0);
