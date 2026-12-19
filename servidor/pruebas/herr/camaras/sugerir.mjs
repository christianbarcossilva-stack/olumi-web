// Ondi Cámaras · prueba (sin navegador) de lo sumado el 18/12: sugerir una cámara para una zona, leer planos DXF, el dibujo de
// costado y los modelos propios.   HERR=herr-beta node servidor/pruebas/herr/camaras/sugerir.mjs
// Sale con 1 si algo no da.
const HERR = process.env.HERR || 'herr-beta';
const B = `../../../../ondi/${HERR}/camaras/`;
const S = await import(B + 'sugerir.js?v=6'), E = await import(B + 'estado.js?v=6'), X = await import(B + 'dxf.js?v=6');
const { cobertura, bordes } = await import(B + 'cobertura.js?v=6'), { cumplimiento, CUMPLE } = await import(B + 'zonas.js?v=6');
const { perfil, anguloCara } = await import(B + 'perfil.js?v=6'), { resumen } = await import(B + 'optica.js?v=6');
const C = await import(B + 'catalogo.js?v=6');

let fallas = 0; const ok = (c, m) => { console.log((c ? '  bien  ' : '  FALLA ') + m); if (!c) fallas++; };
const f1 = (x, n = 1) => x.toFixed(n).replace('.', ',');

console.log('\n1) Sugerir una cámara para cada zona del ejemplo');
const P = E.proyectoEjemplo();
for (const z of P.zonas) {
  const t0 = Date.now(), r = await S.sugerir(P, z), q = r.lista[0];
  ok(q && q.pct >= CUMPLE, `${z.nombre} (${['Identificar', 'Reconocer', 'Observar', 'Detectar'][z.nivel]}): ${q ? `${C.MARCAS[q.M.marca]} ${q.M.modelo} ${f1(q.cam.f)} mm a ${f1(q.cam.alto)} m, ${f1(q.pct, 0)} %` : 'ninguna'} · ${r.probadas} probadas en ${Date.now() - t0} ms`);
  if (!q) continue;
  // la cuenta independiente: la misma cámara, calculada de nuevo desde cero, con 720 rayos
  const cam = Object.assign({ id: 'x' }, q.cam), L = E.lenteDe(cam), cob = cobertura(cam, L, z.alto, Infinity, bordes(P.paredes, P.obstaculos)), re = cumplimiento(z, [{ cam, cob }], P.obstaculos.filter(o => o.tipo !== 'techo'));
  ok(Math.abs(re.pct - q.pct) < 3, `   recalculada con 720 rayos da lo mismo: ${f1(re.pct, 0)} %`);
  ok(Date.now() - t0 < 8000, '   tarda menos de 8 s en una compu común');
  if (P.paredes.length) { const d = Math.min(...P.paredes.map(w => { const dx = w.b[0] - w.a[0], dy = w.b[1] - w.a[1], l2 = dx * dx + dy * dy, t = Math.max(0, Math.min(1, ((cam.x - w.a[0]) * dx + (cam.y - w.a[1]) * dy) / l2)); return Math.hypot(w.a[0] + dx * t - cam.x, w.a[1] + dy * t - cam.y); }));
    const col = P.obstaculos.filter(o => o.tipo === 'columna').map(o => Math.hypot(o.x - cam.x, o.y - cam.y) - Math.max(o.w, o.l) / 2), dc = col.length ? Math.min(...col) : Infinity;
    ok(d < 0.4 || dc < 0.4, `   va pegada a una pared o a una columna (a ${f1(Math.min(d, dc), 2)} m), donde se puede colgar`); }
  if (z.alto >= 1.2) ok(q.cam.alto <= 3.2, `   para caras, baja: ${f1(q.cam.alto)} m`);
}
console.log('\n2) Sin paredes: postes alrededor; una zona imposible no inventa nada');
const P2 = E.proyectoVacio('libre', 60, 40); P2.zonas.push({ id: 'z', nombre: 'Patio', x: 30, y: 20, w: 3, l: 3, rot: 0, nivel: 0, alto: 1.6 });
const r2 = await S.sugerir(P2, P2.zonas[0]); ok(r2.lista.length && r2.lista[0].pct >= CUMPLE, `zona de 3 × 3 m en un patio: ${r2.lista[0] ? r2.lista[0].M.modelo + ' a ' + f1(r2.lista[0].d) + ' m' : 'nada'}`);
P2.zonas.push({ id: 'z2', nombre: 'Enorme', x: 30, y: 20, w: 50, l: 30, rot: 0, nivel: 0, alto: 1.6 });
const r3 = await S.sugerir(P2, P2.zonas[1]); ok(!r3.lista.some(q => q.pct >= CUMPLE), `una zona de 50 × 30 m para identificar con una sola cámara: no dice que cumple (mejor ${r3.lista[0] ? f1(r3.lista[0].pct, 0) + ' %' : 'ninguna'})`);
const P3 = E.proyectoEjemplo(); P3.momento = 'noche'; const r4 = await S.sugerir(P3, P3.zonas[0]);
ok(r4.lista.every(q => Math.hypot(q.cam.x - P3.zonas[0].x, q.cam.y - P3.zonas[0].y) <= E.datosCam(q.cam).ir + 3), 'de noche solo propone cámaras cuya luz llega a la zona');

console.log('\n3) Planos DXF');
const L = ['0', 'SECTION', '2', 'HEADER', '9', '$INSUNITS', '70', '4', '0', 'ENDSEC', '0', 'SECTION', '2', 'BLOCKS', '0', 'BLOCK', '8', '0', '2', 'PUERTA', '10', '0', '20', '0', '0', 'LINE', '8', '0', '10', '0', '20', '0', '11', '900', '21', '0', '0', 'ENDBLK', '0', 'ENDSEC',
  '0', 'SECTION', '2', 'ENTITIES', '0', 'LWPOLYLINE', '8', 'A-MUROS', '90', '4', '70', '1', '10', '0', '20', '0', '10', '20000', '20', '0', '10', '20000', '20', '10000', '10', '0', '20', '10000',
  '0', 'LINE', '8', 'MUEBLES', '10', '1000', '20', '1000', '11', '3000', '21', '1000', '0', 'INSERT', '8', 'PUERTAS', '2', 'PUERTA', '10', '5000', '20', '0', '50', '90',
  '0', 'POLYLINE', '8', 'TABIQUES', '70', '0', '10', '0', '20', '0', '0', 'VERTEX', '8', 'TABIQUES', '10', '8000', '20', '0', '0', 'VERTEX', '8', 'TABIQUES', '10', '8000', '20', '6000', '0', 'SEQEND',
  '0', 'CIRCLE', '8', 'COLUMNAS', '10', '15000', '20', '5000', '40', '200', '0', 'ENDSEC', '0', 'EOF'];
const D = X.leerDXF(L.join('\r\n'));
ok(D.esc === 0.001 && D.unidadDicha, 'unidades del archivo ($INSUNITS = 4, milímetros)');
ok(D.capas['A-MUROS'] === 4 && D.capas.TABIQUES === 1 && D.capas.MUEBLES === 1 && D.capas.PUERTAS === 1 && D.capas.COLUMNAS >= 24, `capas: ${JSON.stringify(D.capas)} (polilínea cerrada, POLYLINE con vértices, bloque insertado, círculo en tramos)`);
const Pl = X.aPlano(D, Object.keys(D.capas).filter(X.pareceDePared));
ok(Pl.ancho === 22 && Pl.alto === 12, `a metros con 1 m de margen: ${Pl.ancho} × ${Pl.alto} m`);
ok(Pl.paredes.length === 5 && Pl.paredes.some(w => w.a[0] === 1 && w.a[1] === 11 && w.b[0] === 21 && w.b[1] === 11), 'muros y tabiques como paredes, con la «y» hacia abajo (la esquina de abajo del DXF queda abajo en el plano)');
const pu = Pl.dibujo.find(s => !s.pared && Math.abs(s.a[0] - 6) < 1e-6 && Math.abs(s.a[1] - 11) < 1e-6); ok(pu && Math.abs(pu.b[0] - 6) < 1e-6 && Math.abs(pu.b[1] - 10.1) < 1e-6, 'el bloque de la puerta, girado 90° y en su lugar');
const sinU = X.leerDXF(L.join('\n').replace('$INSUNITS\n70\n4', '$X\n70\n4')); ok(sinU.esc === 0.001 && !sinU.unidadDicha, 'sin $INSUNITS, un dibujo de 20.000 unidades se toma en milímetros');
let tiro = false; try { X.leerDXF('hola'); } catch (e) { tiro = true; } ok(tiro, 'un archivo que no es DXF da un aviso');

console.log('\n4) La cámara de costado');
const cam = { id: 'p', x: 0, y: 0, alto: 3, rumbo: 0, incl: 20, modelo: 'hik-2023g2-i', f: 2.8, color: '#0B5FFF' }, Lc = E.lenteDe(cam), Rc = resumen(Lc, cam, 1.6, 40), pf = perfil(cam, Lc, Rc, 1.6);
ok(/<svg[^>]+data-perfil/.test(pf.svg) && pf.escala.k > 5, `SVG a escala (${f1(pf.escala.k)} px por metro, lo mismo de alto que de largo)`);
ok((pf.svg.match(/fill="#0F9D58"/g) || []).length === 1, 'el tramo de Identificar está dibujado');
ok(Math.abs(anguloCara(3, 1.6, 1.4) - 45) < 0.01 && anguloCara(2.6, 1.6, 6) < 10, 'ángulo hacia abajo a una cara: 45° a 1,4 m de una cámara a 3 m; menos de 10° a 6 m de una a 2,6 m');

console.log('\n5) Modelos propios');
const M = C.sumarPropio({ id: 'mio-prueba1', modelo: 'Mi 4 MP', nombre: 'Bala 4 MP', forma: 'bala', W: 2560, H: 1440, sensor: '1/3"', ir: 30, luz: 'ir', w: 6, lentes: [{ f: 4, h: 85 }] }, false);
ok(M && C.modelo('mio-prueba1') === M && M.marca === 'mio', 'se suma y se encuentra como cualquier modelo');
const g = E.datosCam({ gen: { W: 2560, H: 1440, sensor: '1/3"', f: 4, h: 85, ir: 30, luz: 'ir' } }), p = E.datosCam({ modelo: 'mio-prueba1', f: 4 });
ok(Math.abs(g.D.fc - p.D.fc) < 1e-6 && Math.abs(E.lenteDe({ modelo: 'mio-prueba1', f: 4 }).hfov - 85) < 0.2, `da lo mismo que la genérica con los mismos datos (${Math.round(p.D.fc)} px/rad, ${f1(E.lenteDe({ modelo: 'mio-prueba1', f: 4 }).hfov)}°)`);
ok(!C.sumarPropio({ id: 'mal', W: 1, H: 1, lentes: [{ f: 2 }] }, false) && !C.sumarPropio({ id: 'mio-xyz', W: 0, H: 1, lentes: [{ f: 2 }] }, false), 'rechaza datos que no sirven');
const Pm = E.proyectoVacio('x'); Pm.camaras.push({ id: 'c', nombre: 'A', x: 1, y: 1, alto: 3, rumbo: 0, incl: 20, modelo: 'mio-prueba1', f: 4, gen: null });
const txt = E.exportar(Pm, null); C.quitarPropio('mio-prueba1'); ok(!C.modelo('mio-prueba1'), 'se quita');
const im = E.importar(txt); ok(C.modelo('mio-prueba1') && im.P.camaras[0].modelo === 'mio-prueba1', 'un proyecto que lo usa lo lleva adentro: al abrirlo en otra compu, la cámara sigue siendo ese modelo');

console.log(fallas ? `\n${fallas} cosas fallaron.\n` : '\nTodo da.\n'); process.exit(fallas ? 1 : 0);
