// Motor común · modo construcción, a la manera de Los Sims: paredes punto por punto, recintos que se arrastran de esquina a esquina,
// puertas y ventanas que se apoyan en la pared, y cada pared se elige y se edita por separado.
//   Pared (B):    tocar punto por punto; cerrar sobre el primero arma un recinto. Enter termina, Retroceso deshace, Shift traba a 45°.
//   Recinto (N):  arrastrar de una esquina a la otra (o tocar las dos esquinas).
//   Abertura:     pasar por una pared y tocar. Después se desliza a lo largo de la pared.
//   Pincel de terreno: arrastrar sube (Alt baja); nivelar lleva a la altura donde se empezó; alisar empareja. + y − (o [ y ]) cambian el tamaño.
//   Mayús, Ctrl o el botón «Borrar» de la tira de opciones: con Pared o Recinto en la mano, Ctrl + arrastrar borra lo que hay en ese tramo (paredes y cercos).
//   Pintar (Z), Techo y «Mis construcciones»: pintar.js, techos.js y biblioteca.js; acá solo se enganchan (EXT).
//   Con la mano:  tocar una pared la elige (tipo, color, aberturas, arrastrarla estira el recinto); tocar el piso elige el recinto entero,
//                 que se mueve con todo lo que tiene adentro (Alt lo mueve solo) y gira con R , y .
// Imán: las puntas se pegan a esquinas y paredes que ya existen y, si no, a la grilla de 25 cm (Alt: libre).
import { THREE } from './nucleo.js?v=d1201eb9';
import { camposAbertura } from './aberturas.js?v=d1201eb9';
import { ABERTURAS, PAREDES, areaSig, centro, cotaEn, nivelDe, arcoDe, curvaDe } from './piezas.js?v=d1201eb9';
import { pintar, mapaParedes, alrededor, heredar } from './pintar.js?v=d1201eb9';
import { FORMAS_TECHO, INCLINADO } from './techos.js?v=d1201eb9';
import { biblioteca } from './biblioteca.js?v=d1201eb9';

export function construir(M) {
  const { motor, TIPOS, objs } = M, esMuro = p => !!p && (p.t === 'pared' || p.t === 'recinto');
  const T = { h: null }; let SUB = null, D = null;
  const guias = new THREE.Group(); motor.scene.add(guias);
  const mG = new THREE.MeshBasicMaterial({ color: 0x1d9bf0, transparent: true, opacity: 0.32, depthTest: false }), CAJA = new THREE.BoxGeometry(1, 1, 1), BOL = new THREE.SphereGeometry(1, 14, 10), mB = new THREE.MeshBasicMaterial({ color: 0x1d9bf0, depthTest: false });
  const gr = (v, libre) => { const p = libre ? 0.01 : motor.paso || 0.25; return Math.round(Math.round(v / p) * p * 100) / 100; }, fmt = n => (Math.round(n * 100) / 100).toLocaleString('es-UY', { maximumFractionDigits: 2 });
  const pieza = id => M.E.piezas.find(q => q.id === id), anchoDe = h => h.w || ABERTURAS[h.k].w, nombreDe = p => p.nombre || TIPOS[p.t].n;
  const lados = p => { const P = p.pts, n = P.length, out = []; for (let i = 0; i < (p.t === 'recinto' ? n : n - 1); i++) out.push([P[i], P[(i + 1) % n], i]); return out; };
  // el lado de una pieza más cercano a un punto: i (cuál), s (metros desde su inicio), d (distancia), len (largo)
  function ladoDe(p, x, z, solo) { let m = null; for (const [a, b, i] of lados(p)) { if (solo != null && i !== solo) continue; const ax = b[0] - a[0], az = b[1] - a[1], len = Math.hypot(ax, az); if (len < 0.01) continue;
      const f = curvaDe(p, i); if (f) { const A = arcoDe(a, b, f), n = Math.max(8, Math.ceil(A.len / 0.25)); let q = null; for (let k = 0; k <= n; k++) { const w = A.en(A.len * k / n), d = Math.hypot(x - w.x, z - w.z); if (!q || d < q.d) q = { s: A.len * k / n, d }; } for (let e = A.len / n; e > 0.005; e /= 2) for (const g of [-e, e]) { const s = Math.max(0, Math.min(A.len, q.s + g)), w = A.en(s), d = Math.hypot(x - w.x, z - w.z); if (d < q.d) q = { s, d }; } if (!m || q.d < m.d) m = { i, s: q.s, d: q.d, len: A.len, a, b, curva: f }; continue; }
      const t = Math.max(0, Math.min(1, ((x - a[0]) * ax + (z - a[1]) * az) / (len * len))), d = Math.hypot(x - a[0] - ax * t, z - a[1] - az * t); if (!m || d < m.d) m = { i, s: t * len, d, len, a, b }; } return m; }
  // un lado entero (su largo) y un punto a s metros de su comienzo: { x, z, t: hacia adelante, n: hacia la izquierda }; sirve igual derecho o curvo
  const lado = (p, i) => { const [a, b] = lados(p)[i], f = curvaDe(p, i); return { a, b, len: f ? arcoDe(a, b, f).len : Math.hypot(b[0] - a[0], b[1] - a[1]) }; };
  function enLado(p, i, s) { const [a, b] = lados(p)[i], f = curvaDe(p, i); if (f) return arcoDe(a, b, f).en(s); const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, dx = (b[0] - a[0]) / l, dz = (b[1] - a[1]) / l; return { x: a[0] + dx * s, z: a[1] + dz * s, t: [dx, dz], n: [-dz, dx] }; }
  function curvar(p, i, f) { const K = { ...(p.lados || {}) }, v = { ...(K[i] || {}) }; if (Math.abs(f) > 0.02) v.curva = Math.round(f * 100) / 100; else delete v.curva; if (Object.keys(v).length) K[i] = v; else delete K[i]; if (Object.keys(K).length) p.lados = K; else delete p.lados; const len = lado(p, i).len; for (const h of p.huecos || []) if (h.s === i) h.a = Math.max(0.1, Math.min(h.a, len - anchoDe(h) - 0.1)); M.rehacer(p); marcar(); }
  function paredCerca(x, z, max, menos, nivel) { let m = null; for (const p of M.E.piezas) { if (!esMuro(p) || p === menos || !objs.has(p.id) || (nivel != null && nivelDe(p) !== nivel)) continue; const l = ladoDe(p, x, z); if (l && l.d < max && (!m || l.d < m.d) && ((p.lados || {})[l.i] || {}).tipo !== 'sin') m = { p, ...l }; } return m; }
  // imán: esquina que ya existe, pared que ya existe, ángulo de 45° (con Shift) o grilla
  function iman(p, e, prev) { const x = p.x, z = p.z, r = Math.max(0.3, motor.C.d * 0.012);
    if (!e.altKey) { let m = null, md = r; const prueba = q => { const d = Math.hypot(q[0] - x, q[1] - z); if (d < md) { md = d; m = q; } };
      for (const q of M.E.piezas) if (esMuro(q) && q !== T.p) q.pts.forEach(prueba); if (T.h === 'pared' && T.pts.length > 2) prueba(T.pts[0]); if (m) return [m[0], m[1]];
      const w = paredCerca(x, z, r * 0.7, T.p); if (w && w.curva) { const q = enLado(w.p, w.i, w.s); return [q.x, q.z]; } if (w) { const k = w.s / w.len; return [w.a[0] + (w.b[0] - w.a[0]) * k, w.a[1] + (w.b[1] - w.a[1]) * k]; } }
    if (prev && e.shiftKey) { const a = Math.round(Math.atan2(z - prev[1], x - prev[0]) / (Math.PI / 4)) * Math.PI / 4, d = gr(Math.hypot(x - prev[0], z - prev[1]), e.altKey); return [prev[0] + Math.cos(a) * d, prev[1] + Math.sin(a) * d]; }
    return [gr(x, e.altKey), gr(z, e.altKey)]; }
  // medida que acompaña lo que se dibuja o se estira
  document.body.insertAdjacentHTML('beforeend', '<div id="mmed" class="vidrio" hidden></div>'); const med = document.getElementById('mmed'); let medV = null;
  function medir(txt, x, z, y = 1.4) { if (!txt) { med.hidden = true; medV = null; return; } med.textContent = txt; med.hidden = false; medV = new THREE.Vector3(x, y, z); motor.dirty = true; }
  motor.despues.push(() => { if (!medV) return; const s = motor.aPantalla(medV); med.style.transform = `translate(${s.x.toFixed(1)}px,${s.y.toFixed(1)}px) translate(-50%,-140%)`; });
  const nombreNuevo = zona => { const b = zona ? 'Zona ' : 'Recinto '; let n = 1; while (M.E.piezas.some(q => q.nombre === b + n)) n++; return b + n; };
  const punto = (x, z) => { const m = new THREE.Mesh(BOL, mB); m.scale.setScalar(Math.max(0.12, motor.C.d * 0.005)); m.position.set(x, 0.3, z); m.renderOrder = 9; guias.add(m); motor.dirty = true; };

  // ---------- herramientas ----------
  function empezar(h, k) { const antes = M.SEL; cancelar(); SUB = null; T.h = h; T.zona = false; T.contorno = false; T.op = k && typeof k === 'object' ? k : null; T.modo2 = (T.op && T.op.modo) || ''; M.elegir(null); guias.position.y = motor.pisoY || 0;   // las guías, a la altura de la planta en la que se dibuja
    if (h === 'pared' && k === 'contorno') { T.pts = []; T.p = null; T.arr = null; T.contorno = true; M.hint(`<b>Contorno ${M.planta ? 'del ' + M.nomPlanta(M.planta).toLowerCase() : 'de la planta baja'}</b>: tocá cada esquina de afuera del edificio sobre el plano y terminá tocando la primera. Salen el piso y las paredes de afuera de esta planta. <kbd>Retroceso</kbd> deshace · <kbd>Shift</kbd> 45° · <kbd>Esc</kbd> sale`); }
    else if (h === 'pared') { T.pts = []; T.p = null; T.arr = null; M.hint('<b>Pared</b>: arrastrá de punta a punta, o tocá punto por punto. Si cerrás sobre el primero queda un recinto. <kbd>Enter</kbd> termina · <kbd>Retroceso</kbd> deshace · <kbd>Mayús</kbd> a 45° · <kbd>Esc</kbd> sale'); }
    if (h === 'recinto') { T.a = null; T.p = null; T.zona = k === 'zona'; M.hint(T.zona ? '<b>Zona</b>: arrastrá de una esquina a la otra sobre el sector que querés nombrar (una oficina, un depósito). No lleva paredes ni piso. <kbd>Esc</kbd> sale' : '<b>Recinto</b>: arrastrá de una esquina a la otra, o tocá las dos esquinas · <kbd>Shift</kbd> dibuja varios seguidos · <kbd>Esc</kbd> sale'); }
    if (h === 'piso') { T.losa = antes && antes.t === 'losas' && !antes.candado ? antes : null; T.base = k && typeof k === 'object' ? k : {}; M.hint(M.motor.tactil ? '<b>Piso por sector</b>: arrastrá un rectángulo y se pinta (reemplaza lo que había, sin encimar) · tocá un cuadro para sumar uno solo · si había un piso elegido, se suma a ese · el material se cambia en su ficha · con dos dedos se mueve la vista' : '<b>Piso por sector</b>: <kbd>Shift</kbd> + arrastrar pinta un rectángulo (reemplaza lo que había, sin encimar) · <kbd>Shift</kbd> + clic suma un cuadro · <kbd>Shift</kbd> + <kbd>Alt</kbd> borra · sin <kbd>Shift</kbd> el arrastre mueve la vista · si había un piso elegido, se suma a ese · <kbd>Esc</kbd> sale'); }
    if (h === 'relieve') { T.modo = (k && PINCEL[k.modo] && k.modo) || T.modo || 'subir'; T.radio = T.radio || 6; T.mat = (k && k.mat) || 'pasto'; pincelPista(); }
    if (h === 'abertura') { T.k = ABERTURAS[k] ? k : 'puerta'; T.en = null; M.hint(`<b>${ABERTURAS[T.k].n}</b>: pasá por una pared y tocá donde va. <kbd>Shift</kbd> pone varias · <kbd>Esc</kbd> sale`); }
    if (EXT[h]) EXT[h].empezar(k);
    M.herrVis(h === 'abertura' ? T.k : h); opciones(); }
  // ---------- piso por losas ----------
  // el cuadro (i, j) de un punto, en la grilla del piso (su x, z es la esquina de la celda 0, 0)
  const celdaDe = (L, x, z) => { const c = L.celda || 5; return [Math.floor((x - (L.x || 0)) / c), Math.floor((z - (L.z || 0)) / c)]; };
  function losaNueva(x, z) { const b = T.base || {}, c = b.celda || 5;
    const L = { id: M.nuevoId('losas'), t: 'losas', mat: b.mat || 'hormigon', celda: c, x: 0, z: 0, celdas: [] }; M.E.piezas.push(L); return L; }
  function losaPinta(L, cel, borra) { const C = L.celdas, i = C.findIndex(q => q[0] === cel[0] && q[1] === cel[1]); if (borra) { if (i < 0) return false; C.splice(i, 1); return true; } if (i >= 0) return false; C.push(cel); return true; }
  function losaPaso(e, p) { const A = T.pint; if (!A) return; const cel = celdaDe(A.L, p.x, p.z); let cambio = false;
    { A.L.celdas = A.antes.map(q => [...q]); const [i0, j0] = A.c0; for (let i = Math.min(i0, cel[0]); i <= Math.max(i0, cel[0]); i++) for (let j = Math.min(j0, cel[1]); j <= Math.max(j0, cel[1]); j++) losaPinta(A.L, [i, j], A.borra); cambio = true;
      const c = A.L.celda || 5; medir(`${Math.abs(cel[0] - i0) + 1} × ${Math.abs(cel[1] - j0) + 1} losas · ${fmt((Math.abs(cel[0] - i0) + 1) * c)} × ${fmt((Math.abs(cel[1] - j0) + 1) * c)} m`, p.x, p.z, 1); }
    if (cambio) M.rehacer(A.L); }
  // ---------- pincel de terreno ----------
  // Un solo relieve por maqueta: crece donde se pinta. Mientras se mantiene apretado sigue subiendo (o bajando).
  const PINCEL = { subir: 'Subir', bajar: 'Bajar', nivelar: 'Nivelar', alisar: 'Alisar' };
  const anillo = new THREE.Mesh(new THREE.RingGeometry(0.95, 1, 64).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x1d9bf0, transparent: true, opacity: 0.9, depthTest: false, side: THREE.DoubleSide }));
  anillo.renderOrder = 9; anillo.visible = false; motor.scene.add(anillo);
  const pincelPista = () => M.hint(`<b>Pincel de terreno · ${PINCEL[T.modo]}</b>: ${M.motor.tactil ? '' : '<kbd>Shift</kbd> + '}${{ subir: 'mantené apretado y pasá por donde querés que suba', bajar: 'mantené apretado y pasá por donde querés que baje (hasta el nivel del piso)', nivelar: 'empezá donde está la altura que querés y arrastrá: lo demás queda a esa altura', alisar: 'pasá por encima para emparejar los pozos y los picos' }[T.modo]} · <kbd>Alt</kbd> ${T.modo === 'bajar' ? 'sube' : 'baja'} · <kbd>+</kbd> <kbd>−</kbd> tamaño (${fmt(T.radio * 2)} m) · ${M.motor.tactil ? 'con dos dedos se mueve la vista' : 'sin <kbd>Shift</kbd> el arrastre mueve la vista'} · <kbd>Esc</kbd> sale`);
  // dónde cae el puntero sobre el terreno (con lomas y relieve, no sobre el plano del piso)
  function enTerreno(e) { let p = M.enSuelo(e); if (!p) return null; for (let k = 0; k < 3; k++) { const q = motor.enPiso(e.clientX, e.clientY, cotaEn(p.x, p.z)); if (!q) break; p = q; } return p; }
  function verAnillo(p) { anillo.visible = !!p; if (p) { anillo.position.set(p.x, cotaEn(p.x, p.z) + 0.15, p.z); anillo.scale.setScalar(T.radio); } motor.dirty = true; }
  function relieveParaPintar() { const R = M.E.piezas.find(q => q.t === 'relieve'); if (R && (R.candado || R.fijo)) { M.toast('El relieve tiene candado: tocalo en su ficha para poder pintarlo'); return null; } if (R) return R;
    const N = { id: M.nuevoId('relieve'), t: 'relieve', mat: T.mat || 'pasto', celda: 2, x: 0, z: 0, alt: {} }; M.E.piezas.push(N); return N; }
  function pincelAplica() { const A = T.pin; if (!A || !A.p) return; const R = A.R, c = R.celda || 2, rad = T.radio, x = A.p.x - (R.x || 0), z = A.p.z - (R.z || 0), alt = R.alt || (R.alt = {}), H = (i, j) => alt[i + ',' + j] || 0;
    const modo = A.alt ? { subir: 'bajar', bajar: 'subir' }[A.modo] || A.modo : A.modo, cambios = [], ahora = performance.now(), paso = 1.5 * Math.min(0.25, A.t ? (ahora - A.t) / 1000 : 0.06); let hubo = false; A.t = ahora;   // 1,5 m por segundo en el centro, vaya rápida o lenta la compu
    for (let i = Math.floor((x - rad) / c); i <= Math.ceil((x + rad) / c); i++) for (let j = Math.floor((z - rad) / c); j <= Math.ceil((z + rad) / c); j++) {
      const d = Math.hypot(i * c - x, j * c - z); if (d > rad) continue; const w0 = 1 - (d / rad) ** 2, w = w0 * w0, h = H(i, j); let n = h;
      if (modo === 'subir') n = h + paso * w; else if (modo === 'bajar') n = h - paso * w; else if (modo === 'nivelar') n = h + (A.nivel - h) * Math.min(1, 0.35 * w + 0.05);
      else n = h + ((H(i - 1, j) + H(i + 1, j) + H(i, j - 1) + H(i, j + 1)) / 4 - h) * 0.5 * w;
      n = Math.max(0, Math.min(40, Math.round(n * 100) / 100)); if (n !== h) cambios.push([i + ',' + j, n]); }
    for (const [k, n] of cambios) { if (n < 0.01) delete alt[k]; else alt[k] = n; hubo = true; }
    A.toco = A.toco || [1e9, 1e9, -1e9, -1e9]; A.toco = [Math.min(A.toco[0], A.p.x - rad), Math.min(A.toco[1], A.p.z - rad), Math.max(A.toco[2], A.p.x + rad), Math.max(A.toco[3], A.p.z + rad)];
    if (hubo) { R.v = (R.v | 0) + 1; A.mov = true; M.rehacer(R); } verAnillo(A.p); const y = cotaEn(A.p.x, A.p.z); medir(`${PINCEL[modo]} · ${fmt(y)} m de alto`, A.p.x, A.p.z, y + 1.6); }
  function pincelEmpieza(e) { const p = enTerreno(e), R = p && relieveParaPintar(); if (!R) return; T.pin = { R, p, modo: T.modo, alt: e.altKey, nivel: cotaEn(p.x, p.z), mov: false }; pincelAplica();
    clearInterval(T.reloj); if (T.modo !== 'alisar') T.reloj = setInterval(pincelAplica, 60); }
  function pincelFin() { clearInterval(T.reloj); T.reloj = null; const A = T.pin; T.pin = null; medir(''); if (!A) return;
    if (A.R.alt && !Object.keys(A.R.alt).length) { M.quitar(A.R, true); return; }
    if (A.mov) { // lo que estaba apoyado en lo que se pintó acompaña al terreno
      const b = A.toco; for (const q of M.E.piezas) if (q !== A.R && q.x != null && !q.pts && q.t !== 'losas' && q.x >= b[0] && q.x <= b[2] && q.z >= b[1] && q.z <= b[3]) M.rehacer(q); M.cambio(); } }
  function cancelar() { if (!T.h) return false; if (EXT[T.h]) EXT[T.h].cancelar(); T.bor = null; if (T.h === 'relieve') { pincelFin(); verAnillo(null); } if (T.p) M.quitar(T.p, true); quitaPrev(); T.h = null; T.p = null; T.pts = []; T.a = null; guias.clear(); medir(''); marcar(); M.herrVis(null); opciones(); return true; }
  // pared
  function paredPasar(p, e) { if (!T.pts.length) return; const a = T.pts[T.pts.length - 1], q = iman(p, e, a), pts = [...T.pts, q];
    if (!T.p) { T.p = { id: M.nuevoId('pared'), t: 'pared', pts, ...(T.modo2 === 'media' && { tipo: 'media', alto: 1 }), _p: 1 }; M.E.piezas.push(T.p); } T.p.pts = pts; M.rehacer(T.p); medir(fmt(Math.hypot(q[0] - a[0], q[1] - a[1])) + ' m', (a[0] + q[0]) / 2, (a[1] + q[1]) / 2, 3); }
  function paredClic(p, e) { const prev = T.pts[T.pts.length - 1], q = iman(p, e, prev);
    if (prev && Math.hypot(q[0] - prev[0], q[1] - prev[1]) < 0.05) { paredFin(); return; }                       // dos toques en el mismo lugar: termina
    if (T.pts.length > 2 && Math.hypot(q[0] - T.pts[0][0], q[1] - T.pts[0][1]) < 0.05) { recintoDe(T.pts); return; }   // volvió al primero: recinto
    T.pts.push(q); if (T.pts.length === 1) punto(q[0], q[1]); else { paredPasar(p, e); if (T.modo2 === 'curva') paredFin(); } }
  function paredFin() { const pts = T.pts; guias.clear(); medir(''); if (T.p && pts.length >= 2) { const p = T.p; p.pts = pts.map(q => [...q]); delete p._p; heredar(p, M.E.piezas); M.rehacer(p); T.p = null; T.pts = []; if (T.modo2 === 'curva') { const [a, b] = p.pts, l = Math.hypot(b[0] - a[0], b[1] - a[1]); p.lados = { 0: { curva: Math.round(l * 0.2 * 100) / 100 } }; M.rehacer(p); M.cambio(); T.h = null; M.herrVis(null); opciones(); SUB = { id: p.id, lado: 0 }; M.elegir(p); M.toast('Pared curva lista: arrastrá la manija del medio para curvarla más o menos', 4500); return; } M.cambio(); M.toast(T.modo2 === 'media' ? 'Media pared lista' : 'Pared lista'); } else { if (T.p) M.quitar(T.p, true); T.p = null; T.pts = []; } }
  function recintoDe(pts) { if (T.p) M.quitar(T.p, true); T.p = null; T.pts = []; T.a = null; guias.clear(); medir('');
    if (T.contorno) { const p = { id: M.nuevoId('recinto'), t: 'recinto', nombre: M.nomPlanta(M.planta), grosor: 0.2, piso: 'hormigon', pts: pts.map(q => [...q]) }; M.E.piezas.push(p); M.rehacer(p); M.cambio(); T.contorno = false; cancelar(); M.hint('');
      M.toast(`${p.nombre}: ${fmt(Math.abs(areaSig(p.pts)))} m² con su piso y las paredes de afuera. Ahora los ambientes de adentro con Pared (B) o Recinto (N)${M.planta ? '' : '; la planta de arriba, con Re Pág'}`, 6000); M.elegir(p); return p; }
    const p = { id: M.nuevoId('recinto'), t: 'recinto', nombre: nombreNuevo(T.zona), pts: pts.map(q => [...q]), ...(T.zona && { tipo: 'sin', piso: 'sin' }) }; M.E.piezas.push(p); M.rehacer(p); M.cambio(); M.toast(`${p.nombre}: ${fmt(Math.abs(areaSig(p.pts)))} m². Tocá el piso para moverlo entero`); return p; }
  // recinto de esquina a esquina
  function recPrev(p, e) { const q = iman(p, e), a = T.a, pts = [[a[0], a[1]], [q[0], a[1]], [q[0], q[1]], [a[0], q[1]]], w = Math.abs(q[0] - a[0]), f = Math.abs(q[1] - a[1]); T.q = q;
    if (w < 0.25 || f < 0.25) { if (T.p) { M.quitar(T.p, true); T.p = null; } medir(''); return false; }
    if (!T.p) { T.p = { id: M.nuevoId('recinto'), t: 'recinto', pts, _p: 1, ...(T.zona && { tipo: 'sin', piso: 'sin' }), ...(T.modo2 === 'plat' && { tipo: 'sin', piso: 'hormigon', plat: 0.6 }) }; M.E.piezas.push(T.p); } T.p.pts = pts; M.rehacer(T.p); medir(`${fmt(w)} × ${fmt(f)} m · ${fmt(w * f)} m²`, (a[0] + q[0]) / 2, (a[1] + q[1]) / 2, 3); return w >= 0.5 && f >= 0.5; }
  // abertura sobre una pared
  function quitaPrev() { if (!T.en) return; const p = T.en.p; p.huecos = (p.huecos || []).filter(h => h !== T.en.h); if (!p.huecos.length) delete p.huecos; M.rehacer(p); T.en = null; }
  function entra(p, i, a, w, menos) { return !(p.huecos || []).some(h => h !== menos && h.s === i && a < h.a + anchoDe(h) + 0.1 && a + w > h.a - 0.1); }
  function abPasar(p, e) { quitaPrev(); p = (!e.altKey && M.puntoMuro(e)) || p; const w = paredCerca(p.x, p.z, 1.5), def = ABERTURAS[T.k]; M.canvas.classList.toggle('sobre', !!w); if (!w || w.len < def.w + 0.2) return;
    const a = Math.max(0.1, Math.min(w.len - def.w - 0.1, gr(w.s - def.w / 2, e.altKey))); if (!entra(w.p, w.i, a, def.w)) return;
    const h = { s: w.i, a, k: T.k, _p: 1 }; (w.p.huecos = w.p.huecos || []).push(h); T.en = { p: w.p, h }; M.rehacer(w.p); }
  function abClic(p, e) { abPasar(p, e); if (!T.en) { M.toast('Acercala a una pared con lugar libre'); return; } const en = T.en; delete en.h._p; T.en = null; M.cambio();
    if (!e.shiftKey) { T.h = null; M.herrVis(null); SUB = { id: en.p.id, hueco: en.p.huecos.indexOf(en.h) }; M.elegir(en.p); { const o = el(en.h.k); M.toast(`${ABERTURAS[en.h.k].n} puest${o}. Arrastral${o} para correrl${o}`); }; } }

  // ---------- elegir y mover paredes y aberturas (con la mano) ----------
  function marcar() { guias.clear(); const p = SUB && pieza(SUB.id); if (!p || !M.ED.on || (SUB.hueco != null && !(p.huecos || [])[SUB.hueco])) { if (!T.h) SUB = SUB && p && M.ED.on ? SUB : null; motor.dirty = true; return; }
    const L = lados(p), h = SUB.hueco != null ? p.huecos[SUB.hueco] : null, l = L[h ? h.s : SUB.lado]; if (!l) { SUB = null; return; } const [a, b] = l, len = Math.hypot(b[0] - a[0], b[1] - a[1]), dx = (b[0] - a[0]) / len, dz = (b[1] - a[1]) / len;
    const s0 = h ? h.a : 0, s1 = h ? h.a + anchoDe(h) : len, alto = h ? (h.h || ABERTURAS[h.k].h) : (p.alto ?? TIPOS[p.t].def.alto), y0 = (p.y || 0) + (+p.plat || 0) + ((objs.get(p.id) || { userData: {} }).userData.platY || 0) + (h ? (h.y ?? ABERTURAS[h.k].y ?? 0) : 0), li = h ? h.s : SUB.lado, f = curvaDe(p, li); if (f) { const l1 = h ? s1 : lado(p, li).len, n = Math.max(1, Math.ceil((l1 - s0) / 0.4)); for (let k = 0; k < n; k++) { const w = enLado(p, li, s0 + (l1 - s0) * (k + 0.5) / n), m = new THREE.Mesh(CAJA, mG); m.scale.set((l1 - s0) / n * 0.97, alto + 0.06, (p.grosor || 0.15) + 0.14); m.position.set(w.x, y0 + alto / 2, w.z); m.rotation.y = Math.atan2(-w.t[1], w.t[0]); m.renderOrder = 8; guias.add(m); } motor.dirty = true; return; }
    const m = new THREE.Mesh(CAJA, mG); m.scale.set(s1 - s0 + 0.06, alto + 0.06, (p.grosor || 0.15) + 0.14); m.position.set(a[0] + dx * (s0 + s1) / 2, y0 + alto / 2, a[1] + dz * (s0 + s1) / 2); m.rotation.y = Math.atan2(-dz, dx); m.renderOrder = 8; guias.add(m); motor.dirty = true; }
  // lo que está adentro de un recinto (se mueve y gira con él)
  const adentro = (x, z, P) => { let c = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const a = P[i], b = P[j]; if ((a[1] > z) !== (b[1] > z) && x < (b[0] - a[0]) * (z - a[1]) / (b[1] - a[1]) + a[0]) c = !c; } return c; };
  function contenido(p) { if (p.t === 'recinto') return M.E.piezas.filter(q => q !== p && !q._p && (q.pts ? q.pts.every(k => adentro(k[0], k[1], p.pts)) : adentro(q.x || 0, q.z || 0, p.pts)));
    // el plano del lugar se lleva todo lo que está apoyado arriba (menos el terreno y otros planos)
    if (p.t === 'plano') { const d = { ...TIPOS.plano.def, ...p }, c = Math.cos(p.r || 0), s = Math.sin(p.r || 0), hw = d.ancho / 2, hd = d.ancho * (d.aspecto || 0.62) / 2;
      const sobre = (x, z) => { const dx = x - (p.x || 0), dz = z - (p.z || 0); return Math.abs(dx * c - dz * s) <= hw && Math.abs(dx * s + dz * c) <= hd; };
      return M.E.piezas.filter(q => q !== p && !q._p && !['terreno', 'plano'].includes(q.t) && (q.pts ? q.pts.every(k => sobre(k[0], k[1])) : sobre(q.x || 0, q.z || 0))); }
    // un edificio o un galpón se lleva los equipos y las puertas con control de acceso que tiene puestos (adentro o en sus paredes)
    // una columna de luz se lleva lo que tiene adosado (cámaras, Wi-Fi, sensores)
    if (p.t === 'columna') return M.E.piezas.filter(q => q !== p && !q._p && !q.pts && TIPOS[q.t] && TIPOS[q.t].equipo && Math.hypot((q.x || 0) - (p.x || 0), (q.z || 0) - (p.z || 0)) < 1.6);
    if (!['edificio', 'galpon', 'modulo', 'alero'].includes(p.t)) return []; const d = { ...TIPOS[p.t].def, ...p }, c = Math.cos(p.r || 0), s = Math.sin(p.r || 0), hw = d.ancho / 2 + 0.8, hd = d.fondo / 2 + 0.8;
    return M.E.piezas.filter(q => { if (q === p || q._p || q.pts || !(TIPOS[q.t].equipo || TIPOS[q.t].vivo)) return false; const dx = (q.x || 0) - (p.x || 0), dz = (q.z || 0) - (p.z || 0); return Math.abs(dx * c - dz * s) <= hw && Math.abs(dx * s + dz * c) <= hd; }); }
  // girar una línea, un área o un recinto (con lo que tiene adentro) alrededor de su centro
  function girar(p, ang, solo) { const [cx, cz] = centro(p), c = Math.cos(ang), s = Math.sin(ang), rot = q => [Math.round((cx + (q[0] - cx) * c + (q[1] - cz) * s) * 1000) / 1000, Math.round((cz - (q[0] - cx) * s + (q[1] - cz) * c) * 1000) / 1000];
    const dentro = solo ? [] : contenido(p); p.pts = p.pts.map(rot); M.rehacer(p);
    for (const q of dentro) { if (q.pts) q.pts = q.pts.map(rot); else { [q.x, q.z] = rot([q.x || 0, q.z || 0]); q.r = (q.r || 0) + ang; } M.rehacer(q); } }
  // al sumar o sacar una esquina, las paredes cambian de número: se corren sus tipos y sus aberturas
  function insertado(p, m) { if (!esMuro(p)) return; const P = p.pts, a = P[(m - 1 + P.length) % P.length], d = Math.hypot(P[m][0] - a[0], P[m][1] - a[1]), viejo = m - 1;
    if (p.lados) { const n = {}; for (const k in p.lados) { const i = +k; if (i >= m) n[i + 1] = p.lados[k]; else n[i] = p.lados[k]; if (i === viejo) { n[i] = { ...p.lados[k] }; delete n[i].curva; n[m] = { ...n[i] }; } } p.lados = n; }
    for (const h of p.huecos || []) { if (h.s >= m) h.s++; else if (h.s === viejo && h.a >= d) { h.s = m; h.a = Math.round((h.a - d) * 100) / 100; } } }
  function quitado(p, i) { if (!esMuro(p)) return; const n = p.pts.length + 1, va = p.t === 'recinto' ? (i - 1 + n) % n : i - 1;   // la pared i se pierde; la anterior se estira
    if (p.lados) { const o = {}; for (const k in p.lados) { const j = +k; if (j === i) continue; o[j > i ? j - 1 : j] = p.lados[k]; } p.lados = o; }
    if (p.huecos) { p.huecos = p.huecos.filter(h => h.s !== i && h.s !== va).map(h => ({ ...h, s: h.s > i ? h.s - 1 : h.s })); if (!p.huecos.length) delete p.huecos; } }

  // ---------- lo que le llega del mouse (maqueta.js le pasa cada evento antes de usarlo) ----------
  // sobre qué pared o abertura cayó el toque (null si fue el piso de un recinto u otra cosa)
  function sobre(hit) { if (M.ED.h !== 'mano' || !hit || !esMuro(hit.p)) return null; const p = hit.p, l = ladoDe(p, hit.h.point.x, hit.h.point.z); if (!l) return null;
    const j = (p.huecos || []).findIndex(u => !u.acc && u.s === l.i && l.s >= u.a - 0.05 && l.s <= u.a + anchoDe(u) + 0.05);   // el hueco de una puerta con control se elige tocando la puerta
    // la hoja de una puerta abierta sobresale hasta un metro de la pared: tocándola también se elige la puerta
    if (l.d > (p.grosor || 0.15) / 2 + (j >= 0 ? 1.1 : 0.22)) return null; return { p, l, j }; }
  // un toque con la mano: si cayó en una pared o una abertura, la elige
  function tocar(hit) { const s = sobre(hit); if (!s) { if (SUB) { SUB = null; marcar(); } return false; } SUB = s.j >= 0 ? { id: s.p.id, hueco: s.j } : { id: s.p.id, lado: s.l.i }; M.elegir(s.p); marcar(); M.ficha(); return true; }
  function agarrar(e, p0, hit) {
    if (EXT[T.h]) return false;
    if ((T.h === 'pared' || T.h === 'recinto') && (e.ctrlKey || e.metaKey || T.modo2 === 'borrar')) { T.bor = { q0: iman(p0, e), q1: null }; return true; }
    if (T.h === 'recinto') { if (!T.a) { T.a = iman(p0, e); T.recien = true; punto(T.a[0], T.a[1]); } return true; }
    // pared: arrastrar dibuja un tramo (de punta a punta). Recién al moverse se decide si sigue la pared de antes (arrancó en su punta) o empieza otra
    if (T.h === 'pared') { T.arr = { q0: iman(p0, e, null), x: e.clientX, y: e.clientY, mov: false }; return true; }
    if (T.h === 'relieve') { pincelEmpieza(e); return true; }
    if (T.h === 'piso') { const L = T.losa && M.E.piezas.includes(T.losa) ? T.losa : (T.losa = losaNueva(p0.x, p0.z)); T.pint = { L, borra: e.altKey, c0: celdaDe(L, p0.x, p0.z), antes: L.celdas.map(q => [...q]), ult: null }; losaPaso(e, p0); return true; }
    if (T.h) return false;   // con abertura, arrastrar mueve la vista; el toque es el que la pone
    // una pared o una abertura se arrastra solo si ya estaba elegida (se elige con un toque): así arrastrar para moverse nunca corre nada por error
    const s = sobre(hit); if (!s || s.p.candado || !SUB || SUB.id !== s.p.id || (s.j >= 0 ? SUB.hueco !== s.j : SUB.lado !== s.l.i)) return false; const { p, l, j } = s;
    if (j >= 0) D = { p, h: p.huecos[j], off: l.s - p.huecos[j].a }; else if (p.t === 'recinto') D = { p, lado: l.i, x0: p0.x, z0: p0.z, orig: p.pts.map(q => [...q]) }; else return false;   // una pared suelta se mueve entera, como cualquier pieza
    return true; }
  function mover(e) { const p = M.enSuelo(e); if (!p) return !!(D || T.h);
    if (T.bor) { T.bor.q1 = iman(p, e, T.bor.q0); borraVer(); return true; }
    if (T.h === 'recinto' && T.a) { recPrev(p, e); return true; }
    if (T.h === 'piso' && T.pint) { losaPaso(e, p); return true; }
    if (T.h === 'relieve') { const q = enTerreno(e); if (T.pin && q) { T.pin.p = q; pincelAplica(); } else verAnillo(q); return true; }
    if (T.h === 'pared' && T.arr) { const A = T.arr; if (!A.mov) { if (Math.hypot(e.clientX - A.x, e.clientY - A.y) < 7) return true; A.mov = true; const ult = T.pts[T.pts.length - 1];
        if (!ult || Math.hypot(A.q0[0] - ult[0], A.q0[1] - ult[1]) > 0.3) { if (T.pts.length >= 2) paredFin(); else { if (T.p) M.quitar(T.p, true); T.p = null; guias.clear(); } T.pts = [A.q0]; punto(A.q0[0], A.q0[1]); } }
      paredPasar(p, e); return true; }
    if (T.h) return true; if (!D) return false;
    if (D.h) { const l0 = ladoDe(D.p, p.x, p.z, D.h.s), w = anchoDe(D.h);
      // lejos de su pared, la abertura salta a la pared que se apunta (si entra): se saca de una y se pone en la otra
      if (l0 && l0.d > 0.75) { const o = paredCerca(p.x, p.z, 0.6, null, nivelDe(D.p)); if (o && (o.p !== D.p || o.i !== D.h.s) && o.len >= w + 0.2) { const a = Math.max(0.1, Math.min(o.len - w - 0.1, gr(o.s - w / 2, e.altKey)));
          if (entra(o.p, o.i, a, w, D.h)) { const de = D.p; de.huecos = de.huecos.filter(u => u !== D.h); if (!de.huecos.length) delete de.huecos; D.h.s = o.i; D.h.a = a; (o.p.huecos = o.p.huecos || []).push(D.h); D.p = o.p; D.off = w / 2; D.mov = true;
            if (de !== o.p) { M.rehacer(de); M.elegir(o.p); } SUB = { id: o.p.id, hueco: o.p.huecos.indexOf(D.h) }; M.rehacer(o.p); marcar(); } } return true; }
      const l = l0, a = Math.max(0.1, Math.min(l.len - w - 0.1, gr(l.s - D.off, e.altKey))); if (a !== D.h.a && entra(D.p, D.h.s, a, w, D.h)) { D.h.a = a; D.mov = true; M.rehacer(D.p); marcar(); } return true; }
    const P = D.orig, n = P.length, i = D.lado, a = P[i], b = P[(i + 1) % n], len = Math.hypot(b[0] - a[0], b[1] - a[1]), nx = -(b[1] - a[1]) / len, nz = (b[0] - a[0]) / len, k = gr((p.x - D.x0) * nx + (p.z - D.z0) * nz, e.altKey);
    if (!D.mov && Math.abs(k) < 0.01) return true; D.mov = true; const pts = P.map(q => [...q]); for (const j of [i, (i + 1) % n]) pts[j] = [Math.round((P[j][0] + nx * k) * 100) / 100, Math.round((P[j][1] + nz * k) * 100) / 100];
    D.p.pts = pts; M.rehacer(D.p); marcar(); const ant = pts[(i - 1 + n) % n]; medir(fmt(Math.hypot(pts[i][0] - ant[0], pts[i][1] - ant[1])) + ' m', (pts[i][0] + ant[0]) / 2, (pts[i][1] + ant[1]) / 2, 3); return true; }
  function soltar(e) {
    if (T.bor) { const B = T.bor; T.bor = null; guias.clear(); medir(''); if (B.q1) borrarTramo(B.q0, B.q1); else M.toast('Para borrar, arrastrá a lo largo de la pared o del cerco'); return true; }
    if (T.h === 'relieve') { pincelFin(); return true; }
    if (T.h === 'piso' && T.pint) { const A = T.pint, L = A.L; T.pint = null; medir('');
      // lo que se pintó deja de ser de los otros pisos pintados: nunca quedan dos encimados. Un piso con candado no se toca: se le respeta su lugar.
      if (!A.borra && L.celdas.length) { const antes = new Set(A.antes.map(q => q.join(','))), nuevas = new Set(L.celdas.map(q => q.join(',')).filter(k => !antes.has(k))); let sacadas = 0, trabadas = 0;
        for (const O of M.E.piezas.slice()) { if (O === L || O.t !== 'losas' || (O.celda || 5) !== (L.celda || 5) || (O.x || 0) !== (L.x || 0) || (O.z || 0) !== (L.z || 0)) continue;
          const quedan = O.celdas.filter(q => !nuevas.has(q.join(','))); if (quedan.length === O.celdas.length) continue;
          if (O.candado || O.fijo) { const suyas = new Set(O.celdas.map(q => q.join(','))); trabadas += L.celdas.length - (L.celdas = L.celdas.filter(q => !suyas.has(q.join(',')))).length; continue; }
          sacadas += O.celdas.length - quedan.length; O.celdas = quedan; if (!quedan.length) M.quitar(O, true); else M.rehacer(O); }
        if (trabadas) M.rehacer(L); if (sacadas || trabadas) M.toast(`${sacadas ? `Reemplazó ${sacadas} cuadros de otro piso` : ''}${sacadas && trabadas ? ' · ' : ''}${trabadas ? `${trabadas} cuadros quedaron como estaban (ese piso tiene candado)` : ''}`); }
      if (!L.celdas.length) { M.quitar(L, true); T.losa = null; } else M.cambio(); return true; }
    if (T.h === 'pared' && T.arr) { const A = T.arr; T.arr = null; if (!A.mov) return true;   // fue un toque: lo pone el clic, punto por punto
      const p = M.enSuelo(e); if (!p) return true; const prev = T.pts[T.pts.length - 1], q = iman(p, e, prev); if (Math.hypot(q[0] - prev[0], q[1] - prev[1]) < 0.2) return true;
      if (T.pts.length > 2 && Math.hypot(q[0] - T.pts[0][0], q[1] - T.pts[0][1]) < 0.05) { recintoDe(T.pts); return true; } T.pts.push(q); punto(q[0], q[1]); paredPasar(p, e); if (T.modo2 === 'curva') paredFin(); return true; }
    if (T.h === 'recinto') { const p = M.enSuelo(e), ok = p && T.a && recPrev(p, e); if (ok) { const pz = T.p, pl = T.modo2 === 'plat'; delete pz._p; pz.nombre = pl ? 'Plataforma' : nombreNuevo(); T.p = null; T.a = null; guias.clear(); medir(''); heredar(pz, M.E.piezas); M.rehacer(pz); M.cambio(); if (!e.shiftKey && !T.zona) { T.h = null; M.herrVis(null); opciones(); M.elegir(pz); } M.toast(pl ? 'Plataforma lista: la flecha azul le cambia la altura; lo que pongas encima se apoya arriba' : `${pz.nombre}: ${fmt(Math.abs(areaSig(pz.pts)))} m². Tocá una medida para escribirla`, 4500); } else if (!T.recien) M.toast('Muy chico: estiralo un poco más'); T.recien = false; return true; }
    if (T.h) return true; if (!D) return false; const d = D; D = null; medir(''); if (d.mov) { M.cambio(); M.ficha(); M.refresca(); } else M.ficha(); return true; }
  function pasar(e) { if (!T.h) return false; const p = M.enSuelo(e); if (EXT[T.h]) { EXT[T.h].pasar(e, p); return true; } if (!p || T.modo2 === 'borrar') return true;
    if (T.h === 'relieve') { verAnillo(enTerreno(e)); return true; }
    if (T.h === 'pared') paredPasar(p, e); else if (T.h === 'recinto' && T.a) recPrev(p, e); else if (T.h === 'abertura') abPasar(p, e); return true; }
  function clic(e, p) { if (!T.h) return false; if (EXT[T.h]) { if (EXT[T.h].clic(e, p) === 'listo') { T.h = null; EXT.construccion.cancelar(); M.herrVis(null); opciones(); } return true; } if (T.modo2 === 'borrar' || e.ctrlKey || e.metaKey) return true; if (T.h === 'pared') paredClic(p, e); else if (T.h === 'abertura') abClic(p, e); return true; }
  function tecla(e, k) {
    if (EXT[T.h]) { const g = k === 'r' ? Math.PI / 2 : k === '.' ? Math.PI / 4 : k === ',' ? -Math.PI / 4 : 0; return !!(g && EXT[T.h].girar && EXT[T.h].girar(g)); }
    if (T.h === 'pared') { if (k === 'enter') { paredFin(); return true; } if (k === 'backspace') { e.preventDefault(); T.pts.pop(); if (T.p) { if (T.pts.length) { T.p.pts = [...T.pts, T.p.pts[T.p.pts.length - 1]]; M.rehacer(T.p); } else { M.quitar(T.p, true); T.p = null; guias.clear(); medir(''); } } return true; } }
    if (T.h === 'relieve' && ['+', '=', ']', '-', '_', '['].includes(k)) { e.preventDefault(); T.radio = Math.max(2, Math.min(40, T.radio * (['+', '=', ']'].includes(k) ? 1.25 : 0.8))); T.radio = Math.round(T.radio * 4) / 4; if (anillo.visible) anillo.scale.setScalar(T.radio); motor.dirty = true; pincelPista(); return true; }
    if (T.h) return false; const p = SUB && pieza(SUB.id);
    if ((k === 'delete' || k === 'backspace') && p) { e.preventDefault(); borrarSub(p); return true; }
    return false; }
  function borrarSub(p) { if (SUB.hueco != null) { const h = p.huecos[SUB.hueco]; p.huecos.splice(SUB.hueco, 1); if (!p.huecos.length) delete p.huecos; SUB = null; M.rehacer(p); M.cambio(); M.ficha(); marcar(); M.toast(`${ABERTURAS[h.k].n} sacad${el(h.k)} · Ctrl+Z para volver`); return; }
    const i = SUB.lado; SUB = null;
    if (p.t === 'recinto') { p.lados = { ...(p.lados || {}), [i]: { ...((p.lados || {})[i] || {}), tipo: 'sin' } }; if (p.huecos) { p.huecos = p.huecos.filter(h => h.s !== i); if (!p.huecos.length) delete p.huecos; } M.rehacer(p); M.cambio(); M.ficha(); marcar(); M.toast('Pared sacada: ese lado queda abierto · Ctrl+Z para volver'); return; }
    // pared suelta: se saca ese tramo; si era del medio, la pared queda partida en dos
    const P = p.pts, izq = P.slice(0, i + 1), der = P.slice(i + 1), parte = (pts, corr) => ({ ...JSON.parse(JSON.stringify(p)), pts, lados: Object.fromEntries(Object.entries(p.lados || {}).filter(([k]) => +k - corr >= 0 && +k - corr < pts.length - 1).map(([k, v]) => [+k - corr, v])), huecos: (p.huecos || []).filter(h => h.s - corr >= 0 && h.s - corr < pts.length - 1).map(h => ({ ...h, s: h.s - corr })) });
    M.quitar(p, true); for (const [pts, corr] of [[izq, 0], [der, i + 1]]) if (pts.length >= 2) { const q = parte(pts, corr); q.id = M.nuevoId('pared'); if (!q.huecos.length) delete q.huecos; if (!Object.keys(q.lados).length) delete q.lados; M.E.piezas.push(q); M.rehacer(q); }
    M.cambio(); M.toast('Tramo de pared sacado · Ctrl+Z para volver'); }

  // la abertura elegida: su ancho, su alto y dónde está, para estirarla con la mano (manijas.js). Se deja solo si entra en la pared
  function hueco() { const p = SUB && SUB.hueco != null && pieza(SUB.id), h = p && (p.huecos || [])[SUB.hueco]; if (!h || h.acc) return null; const D = ABERTURAS[h.k] || ABERTURAS.puerta; return { p, h, a: h.a, w: anchoDe(h), alto: h.h || D.h, y: h.y ?? D.y ?? 0, len: lado(p, h.s).len }; }
  function ponerHueco(o) { const H = hueco(); if (!H) return false; const { p, h } = H, R = v => Math.round(v * 100) / 100, w = R(Math.max(0.3, o.w ?? H.w)), a = R(o.a ?? H.a), al = +p.alto || TIPOS[p.t].def.alto; if (a < 0.095 || a + w > H.len - 0.095 || !entra(p, h.s, a, w, h)) return false; if (o.alto != null) { const v = R(Math.max(0.3, Math.min(al - H.y - 0.05, o.alto))); h.h = v; } if (o.y != null) h.y = R(Math.max(0, Math.min(al - H.alto - 0.05, o.y))); if (o.w != null) h.w = w; h.a = a; M.rehacer(p); marcar(); return true; }
  // ---------- borrar arrastrando (Ctrl): lo que haya de pared o de cerco a lo largo del trazo ----------
  function enTrazo(q0, q1) { const out = [], L = Math.hypot(q1[0] - q0[0], q1[1] - q0[1]); if (L < 0.2) return out; for (const p of M.E.piezas) { if (!(esMuro(p) || p.t === 'cerco') || p._p || p.candado || p.fijo || !objs.has(p.id) || nivelDe(p) !== M.planta) continue; const P = p.pts, n = P.length, cie = p.t === 'recinto' || p.cerrado;
      for (let i = 0; i < (cie ? n : n - 1); i++) { const a = P[i], b = P[(i + 1) % n], l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (l < 0.05 || ((p.lados || {})[i] || {}).tipo === 'sin') continue; const ux = (b[0] - a[0]) / l, uz = (b[1] - a[1]) / l, pr = q => [(q[0] - a[0]) * ux + (q[1] - a[1]) * uz, Math.abs((q[0] - a[0]) * uz - (q[1] - a[1]) * ux)], [t0, d0] = pr(q0), [t1, d1] = pr(q1); if (Math.max(d0, d1) > 0.4 && !curvaDe(p, i)) continue; if (curvaDe(p, i) && Math.min(Math.hypot(q0[0] - a[0], q0[1] - a[1]) + Math.hypot(q1[0] - b[0], q1[1] - b[1]), Math.hypot(q0[0] - b[0], q0[1] - b[1]) + Math.hypot(q1[0] - a[0], q1[1] - a[1])) > 0.8) continue;
        let d = Math.max(0, Math.min(t0, t1)), h = Math.min(l, Math.max(t0, t1)); if (d < 0.3) d = 0; if (h > l - 0.3) h = l; if (h - d > 0.15) out.push({ p, i, d, h, l, a, ux, uz }); } } return out; }
  function borraVer() { guias.clear(); const B = T.bor, X = enTrazo(B.q0, B.q1); for (const x of X) { const m = new THREE.Mesh(CAJA, mBo), al = x.p.alto ?? TIPOS[x.p.t].def.alto ?? 2; m.scale.set(x.h - x.d, al + 0.1, 0.4); m.position.set(x.a[0] + x.ux * (x.d + x.h) / 2, al / 2, x.a[1] + x.uz * (x.d + x.h) / 2); m.rotation.y = Math.atan2(-x.uz, x.ux); m.renderOrder = 8; guias.add(m); } const s = X.reduce((q, x) => Math.max(q, x.h - x.d), 0); medir(s ? 'Borrar ' + fmt(s) + ' m' : '', (B.q0[0] + B.q1[0]) / 2, (B.q0[1] + B.q1[1]) / 2, 3); motor.dirty = true; }
  const mBo = new THREE.MeshBasicMaterial({ color: 0xff453a, transparent: true, opacity: 0.45, depthTest: false });
  function borrarTramo(q0, q1) { const X = enTrazo(q0, q1); if (!X.length) { M.toast('Ahí no hay ninguna pared ni cerco para borrar'); return; } const porP = new Map(); for (const x of X) (porP.get(x.p) || porP.set(x.p, []).get(x.p)).push(x);
    for (const [p, L] of porP) { L.sort((a, b) => b.i - a.i || b.d - a.d); const fuera = new Set(); let P = p.pts.map(q => [...q]);   // de atrás para adelante, para que los números de los lados sigan valiendo
      if (p.t === 'cerco') { const cie = p.cerrado, Q = cie ? [...P, [...P[0]]] : P, par = []; let act = [Q[0]]; for (let i = 0; i < Q.length - 1; i++) { const x = L.find(k => k.i === i), en = t => [Math.round((x.a[0] + x.ux * t) * 100) / 100, Math.round((x.a[1] + x.uz * t) * 100) / 100]; if (x) { if (x.d > 0.05) act.push(en(x.d)); if (act.length > 1) par.push(act); act = x.h < x.l - 0.05 ? [en(x.h)] : []; } if (!act.length) act.push(Q[i + 1]); else if (!x || x.h < x.l - 0.05) act.push(Q[i + 1]); } if (act.length > 1) par.push(act); if (cie && par.length > 1 && !L.some(k => k.i === 0 && k.d < 0.05) && !L.some(k => k.i === Q.length - 2 && k.h > k.l - 0.05)) { const u = par.pop(); par[0] = [...u, ...par[0].slice(1)]; }
        M.quitar(p, true); for (const pts of par) { const q = { ...JSON.parse(JSON.stringify(p)), id: M.nuevoId('cerco'), pts }; delete q.cerrado; M.E.piezas.push(q); M.rehacer(q); } continue; }
      for (const x of L) { const en = t => [Math.round((x.a[0] + x.ux * t) * 100) / 100, Math.round((x.a[1] + x.uz * t) * 100) / 100]; let i = x.i; const corre = j => { const n = new Set(); for (const v of fuera) n.add(v >= j ? v + 1 : v); fuera.clear(); for (const v of n) fuera.add(v); };
        if (x.h < x.l - 0.05) { p.pts.splice(x.i + 1, 0, en(x.h)); insertado(p, x.i + 1); corre(x.i + 1); } if (x.d > 0.05) { p.pts.splice(x.i + 1, 0, en(x.d)); insertado(p, x.i + 1); corre(x.i + 1); i = x.i + 1; } fuera.add(i); }
      for (const i of [...fuera].sort((a, b) => b - a)) p.lados = { ...(p.lados || {}), [i]: { ...((p.lados || {})[i] || {}), tipo: 'sin' } }; if (p.huecos) { p.huecos = p.huecos.filter(h => !fuera.has(h.s)); if (!p.huecos.length) delete p.huecos; }
      if (p.t === 'recinto') { M.rehacer(p); continue; }
      // pared suelta: quedan los pedazos que no se borraron
      const n = p.pts.length, par = []; let ini = 0; for (let i = 0; i < n; i++) if (i === n - 1 || fuera.has(i)) { if (i > ini) par.push([ini, i]); ini = i + 1; } M.quitar(p, true);
      for (const [a, b] of par) { const q = { ...JSON.parse(JSON.stringify(p)), id: M.nuevoId('pared'), pts: p.pts.slice(a, b + 1), lados: Object.fromEntries(Object.entries(p.lados || {}).filter(([k]) => +k >= a && +k < b).map(([k, v]) => [+k - a, v])), huecos: (p.huecos || []).filter(h => h.s >= a && h.s < b).map(h => ({ ...h, s: h.s - a })) }; if (!q.huecos.length) delete q.huecos; if (!Object.keys(q.lados).length) delete q.lados; M.E.piezas.push(q); M.rehacer(q); } }
    M.cambio(); M.toast('Borrado · Ctrl+Z para volver'); }

  // ---------- techo: se elige la forma y se toca un recinto (o adentro de paredes que cierran) ----------
  const TECHO = (() => { let v = null, F = 'dosch', giro = 0; const datos = () => F ? { techo: F, alero: INCLINADO.has(F) ? 0.4 : F === 'chapa' ? 0.2 : 0, ...(giro && /^(una|dos)/.test(F) && { giroT: giro }) } : { techo: '', alero: null, giroT: null };
    const limpia = () => { if (!v) return; if (v.nuevo) M.quitar(v.nuevo, true); else if (v.p._pinta) { delete v.p._pinta; if (objs.has(v.p.id)) M.rehacer(v.p); } v = null; };
    function blanco(e, p) { const L = [...objs.values()].filter(g => g.visible && ['recinto', 'techo', 'pared'].includes((g.userData.pieza || {}).t) && !g.userData.pieza._p && M.elegible(g.userData.pieza)), h = motor.tocar(e.clientX, e.clientY, L)[0], hp = h && h.object.userData.dueño && h.object.userData.dueño.userData.pieza; if (hp && (hp.t === 'recinto' && hp.tipo !== 'sin' || hp.t === 'techo')) return { p: hp }; if (!p) return null;
      let m = null; for (const q of M.E.piezas) if (q.t === 'recinto' && !q._p && q.tipo !== 'sin' && nivelDe(q) === M.planta && adentro(p.x, p.z, q.pts) && (!m || Math.abs(areaSig(q.pts)) < Math.abs(areaSig(m.pts)))) m = q; if (m) return { p: m };
      const G = mapaParedes(M.E.piezas, M.planta); for (const t of G.tramos.map(t => { const a = G.N[t.u], b = G.N[t.v], l2 = (b.x - a.x) ** 2 + (b.z - a.z) ** 2, k = Math.max(0, Math.min(1, ((p.x - a.x) * (b.x - a.x) + (p.z - a.z) * (b.z - a.z)) / l2)); return { t, a, b, d: Math.hypot(p.x - a.x - (b.x - a.x) * k, p.z - a.z - (b.z - a.z) * k) }; }).sort((x, y) => x.d - y.d).slice(0, 4)) { const der = -(t.b.z - t.a.z) * (p.x - t.a.x) + (t.b.x - t.a.x) * (p.z - t.a.z) > 0, A = alrededor(G, t.t, der); if (!A.cierra || A.P.length < 3 || !adentro(p.x, p.z, A.P)) continue; const W = A.L.map(q => q.e.ow[0].s.p); return { P: A.P, alto: Math.max(...W.map(q => (+q.y || 0) + (+q.alto || TIPOS.pared.def.alto))), grosor: W[0].grosor, color: W[0].color, k: A.P.join() }; } return null; }
    const nuevo = (b, o) => { const q = { id: M.nuevoId('techo'), t: 'techo', pts: b.P.map(k => [...k]), alto: b.alto, ...(b.grosor && { grosor: b.grosor }), ...(b.color && { color: b.color }), ...datos(), ...o }; M.E.piezas.push(q); M.rehacer(q); return q; };
    return { get forma() { return F; }, poner(f) { F = f; giro = 0; limpia(); }, empezar(k) { F = (k && k.forma) ?? F; giro = 0; M.verTechos(true); M.hint('<b>Techo</b>: tocá un recinto, o adentro de paredes que cierran · <kbd>R</kbd> gira hacia dónde cae · <kbd>Esc</kbd> sale'); }, cancelar() { limpia(); M.verTechos(false); },
      pasar(e, p) { if (e.pointerType === 'touch') return; const b = blanco(e, p), k = b ? (b.p ? b.p.id : b.k) + F + giro : ''; M.canvas.classList.toggle('sobre', !!b); if (v && v.k === k) return; limpia(); if (!b || (b.P && !F)) return; if (b.p) { b.p._pinta = datos(); M.rehacer(b.p); v = { p: b.p, k }; } else v = { nuevo: nuevo(b, { _p: 1 }), k }; },
      clic(e, p) { limpia(); const b = blanco(e, p); if (!b) { M.toast('Tocá un recinto, o adentro de paredes que cierren'); return; } let q = b.p; if (q) { if (q.candado) { M.toast('Tiene candado'); return; } if (!F && q.t === 'techo') { M.quitar(q, true); M.cambio(); return; } const D = datos(); for (const k in D) if (D[k] === '' || D[k] == null) delete q[k]; else q[k] = D[k]; if (F) delete q.pend; M.rehacer(q); } else { if (!F) return; q = nuevo(b, {}); } M.cambio(); if (!F) return;
        cancelar(); M.verTechos(true, true); M.elegir(q); M.toast('Techo listo: la flecha naranja de arriba cambia la pendiente y la del borde, el alero', 5000); },
      girar() { giro = (giro + 1) % 4; if (v) { const w = v; limpia(); if (w.p) { w.p._pinta = datos(); M.rehacer(w.p); v = { ...w, k: w.p.id + F + giro }; } } return true; } }; })();
  const BIB = biblioteca(M, { contenido, foto: M.fotoDe, clonar: M.clonar, limpiar: M.limpiar, nivel: () => M.planta, soltar: () => M.elegir(null) });
  const EXT = { pintar: pintar(M, { ladoDe, enLado, elegible: M.elegible, verTechos: M.verTechos, fotoAcabado: M.fotoAcabado, MUE: M.MUE }), techo: TECHO, construccion: BIB };

  // ---------- tira de opciones de la herramienta en uso (arriba de la barra): lo que antes solo estaba en el teclado, también con el dedo ----------
  document.body.insertAdjacentHTML('beforeend', '<div id="mopc" class="vidrio" role="toolbar" aria-label="Opciones de la herramienta" hidden></div>'); const opc = document.getElementById('mopc'), PASOS = [[1, '1 m'], [0.5, '50 cm'], [0.25, '25 cm'], [0.1, '10 cm']];
  const ICT = { '': 'borrar', losa: 'tlosa', chapa: 'tplano', una: 'tuna', dos: 'tejas', dosch: 'tdos', cuatro: 'tejascuatro', cuatroch: 'tcuatro' }, CORTO = { losa: 'Losa', chapa: 'Chapa plana', una: 'A un agua', dos: 'Dos aguas, tejas', dosch: 'Dos aguas, chapa', cuatro: 'Cuatro aguas, tejas', cuatroch: 'Cuatro aguas, chapa' };
  function opciones() { const h = T.h, bt = (k, v, n, on, ic) => `<button type="button" data-o="${k}" data-v="${v}" aria-pressed="${!!on}"${ic && FO[h] ? ` class="f-${FO[h]}"` : ''}>${ic ? M.svg(ic, 28) : ''}<span>${n}</span></button>`, FO = { pared: 'obra', recinto: 'obra', techo: 'techo' }; let x = '';
    if (h === 'pared' && !T.contorno) x = `<div>${bt('modo', '', 'Pared', !T.modo2, 'pared')}${bt('modo', 'media', 'Media pared', T.modo2 === 'media', 'media')}${bt('modo', 'curva', 'Curva', T.modo2 === 'curva', 'curva')}${bt('modo', 'borrar', 'Borrar', T.modo2 === 'borrar', 'borrar')}</div>`;
    if (h === 'recinto' && !T.zona) x = `<div>${bt('modo', '', 'Recinto', !T.modo2, 'recinto')}${bt('modo', 'plat', 'Plataforma', T.modo2 === 'plat', 'plataforma')}${bt('modo', 'borrar', 'Borrar', T.modo2 === 'borrar', 'borrar')}</div>`;
    if (h === 'techo') x = `<div class="mopt">${FORMAS_TECHO.map(([k]) => bt('techo', k, CORTO[k], TECHO.forma === k, ICT[k])).join('')}${bt('techo', '', 'Quitar', !TECHO.forma, 'borrar')}</div><div class="mopt">${bt('gira', '', 'Girar', false, 'girar')}</div>`;
    if (h === 'construccion') x = `<div>${bt('gira', '', 'Girar', false, 'girar')}</div>`;
    if (x && h !== 'techo') x += `<div class="mopg"><small>Grilla</small>${PASOS.map(([v, n]) => bt('paso', v, n, (motor.paso || 0.25) === v)).join('')}</div>`;
    opc.innerHTML = x; opc.hidden = !x; document.documentElement.classList.toggle('conopc', !!x); document.documentElement.classList.toggle('opcalta', h === 'techo'); }
  opc.addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; const { o, v } = b.dataset; if (o === 'paso') M.ponerPaso(+v); if (o === 'modo') { if (T.h === 'pared' && T.p && T.pts.length > 1) paredFin(); if (T.p) { M.quitar(T.p, true); T.p = null; } T.pts = []; T.a = null; guias.clear(); medir(''); T.modo2 = v; const Q = { media: '<b>Media pared</b>: arrastrá de punta a punta. El alto se cambia después con su flecha', curva: '<b>Pared curva</b>: arrastrá de una punta a la otra; después se curva con la manija del medio', borrar: `<b>Borrar</b>: arrastrá a lo largo de una pared o de un cerco y se borra ese tramo${motor.tactil ? '' : ' (también con <kbd>Ctrl</kbd> + arrastrar)'}`, plat: '<b>Plataforma</b>: arrastrá de una esquina a la otra (un andén, una tarima, un cimiento)', '': T.h === 'pared' ? '<b>Pared</b>: arrastrá de punta a punta, o tocá punto por punto' : '<b>Recinto</b>: arrastrá de una esquina a la otra' }; M.hint(Q[v] + ' · <kbd>Esc</kbd> sale'); } if (o === 'techo') TECHO.poner(v); if (o === 'gira') EXT[T.h].girar(Math.PI / 2); opciones(); });

  // ---------- ficha de una pared o de una abertura ----------
  const el = k => /^(Port|Pa|Ventil|Muro)/.test(ABERTURAS[k].n) ? 'o' : 'a';   // «puesto» o «puesta»
  // el tipo de abertura, por grupos; y cada campo propio de la abertura (los define aberturas.js)
  const opsAb = k0 => [['Puertas', a => a.de === 'puerta' || /^Puerta/.test(a.n)], ['Ventanas', a => a.de === 'ventana' || a.n === 'Ventana'], ['Portones y pasos', a => a.de === 'porton' || /^(Port|Paso)/.test(a.n)]].map(([g, va]) => `<optgroup label="${g}">${Object.entries(ABERTURAS).filter(([, a]) => va(a)).map(([k, a]) => `<option value="${k}" ${k === k0 ? 'selected' : ''}>${a.n}</option>`).join('')}</optgroup>`).join('');
  const unidad = n => { const m = / \((m|°|%)\)/.exec(n); return m ? [n.replace(m[0], ''), m[1]] : [n, '']; };
  const campoAb = (c, h) => { const v = h[c.k] ?? ABERTURAS[h.k][c.k] ?? c.def ?? '', at = `data-c="ab:${c.k}"`, [n, u] = unidad(c.n); return c.t === 'color' ? M.MUE.color(c.n, v, at) : `<label><span>${n}</span>${c.t === 'sel' ? `<select ${at}>${c.ops.map(([k, n]) => `<option value="${k}" ${String(k) === String(v) ? 'selected' : ''}>${n}</option>`).join('')}</select>` : `<span class="muni"><input type="number" ${at} step="${c.paso}" min="${c.min}" max="${c.max}" value="${c.auto && !v ? '' : +v || 0}"${c.auto ? ' placeholder="Solo"' : ''}>${u ? `<em>${u}</em>` : ''}</span>`}</label>`; };
  function ficha() { const p = SUB && pieza(SUB.id); if (!p || M.SEL !== p || !M.ED.on) return null; const L = lados(p), cerrar = `<button class="mx" data-sel="no" aria-label="Cerrar">${M.svg('cerrar', 16)}</button>`, cabeza = (f, ic, chico, tit, foto) => `<div class="mfila f-${f}"><span class="mff">${foto ? `<img src="${foto}" alt="">` : M.svg(ic, 44)}</span><div class="mtit"><small>${M.esc(chico)}</small><b>${tit}</b></div>${cerrar}</div>`, hace = (c, ic, n, cl = '', at = '') => `<button type="button" class="${cl}" data-c="${c}"${at}>${M.svg(ic, 20)}${n}</button>`;
    if (SUB.hueco != null) { const h = (p.huecos || [])[SUB.hueco]; if (!h) return null; const C = camposAbertura(h), hoja = h.k === 'puerta' || h.k === 'doble', sel = (k, n) => `<label class="msw"><span>${n}</span><input type="checkbox" data-c="${k}" value="1"${h[k] ? ' checked' : ''}><i></i></label>`, por = t => C.filter(c => t === 'color' ? c.t === 'color' : t === 'num' ? c.t === 'num' : c.t !== 'color' && c.t !== 'num').map(c => campoAb(c, h)).join('');
      return `${cabeza('abre', /^V|^Pa[ñn]|^Ban|^Muro/.test(ABERTURAS[h.k].n) ? 'ventana' : /^Port/.test(ABERTURAS[h.k].n) ? 'porton' : /^Paso/.test(ABERTURAS[h.k].n) ? 'paso' : 'puerta', 'En ' + nombreDe(p), ABERTURAS[h.k].n, M.fotoCosa('ab:' + h.k))}
        <div class="mhace f-abre">${CON_CTRL.has(h.k) ? hace('control', 'acceso', 'Con lector', '', ' title="Con lector: pasa a tener electroimán, pulsador, lector y sensor, en el mismo lugar"') : ''}${hace('borrar', 'borrar', 'Sacar', 'peligro', ' title="Sacar (Supr)"')}</div>
         <div class="mform mque"><label><select data-c="k" aria-label="Tipo de abertura">${opsAb(h.k)}</select></label>${por('sel')}${hoja ? `<label><span>Cartel</span><input type="text" data-c="rotulo" maxlength="60" value="${M.esc(h.rotulo || '')}"></label>` : ''}</div>
        <h5 class="mgru">Medidas</h5><div class="mform mmeds"><label><span>Ancho</span><span class="muni"><input type="number" data-c="w" step="0.1" min="0.4" max="12" value="${anchoDe(h)}"><em>m</em></span></label>${por('num')}</div>${hoja || por('color') ? `<h5 class="mgru">Color</h5><div class="mrens">${hoja ? M.MUE.color('Color de la hoja', h.hc || '#e8e6e0', 'data-c="hc"') : ''}${por('color')}</div>` : ''}
        ${hoja ? `<h5 class="mgru">Opciones</h5><div class="mform">${sel('visor', 'Visor de vidrio')}${sel('cierra', 'Cierrapuertas')}</div>` : ''}<p class="mnota">Arrastrala para correrla por la pared, o llevala a otra pared.</p>`; }
    const l = L[SUB.lado]; if (!l) return null; const o = (p.lados || {})[SUB.lado] || {}, len = lado(p, SUB.lado).len, tipo = o.tipo || p.tipo || TIPOS[p.t].def.tipo, color = o.color || p.color || TIPOS[p.t].def.color;
    return `${cabeza('obra', 'pared', 'Pared de ' + nombreDe(p), fmt(len) + ' m')}<div class="mhace f-obra">${p.t === 'pared' || p.t === 'recinto' ? hace('curvar', 'curva', curvaDe(p, SUB.lado) ? 'Enderezar' : 'Curvar') : ''}${hace('todo', p.t === 'recinto' ? 'recinto' : 'pared', p.t === 'recinto' ? 'Recinto' : 'Entera', '', ` title="${p.t === 'recinto' ? 'Recinto: ver la ficha del recinto entero' : 'Entera: ver la ficha de toda la pared'}"`)}${hace('borrar', 'borrar', 'Sacar', 'peligro', ' title="Sacar esta pared (Supr)"')}</div>
      <h5 class="mgru">Abrir en esta pared</h5><div class="mhace f-abre">${['puerta', 'ventana', 'paso'].map(k => hace('mas', k, ABERTURAS[k].n.replace(' sin puerta', ''), '', ` data-k="${k}"`)).join('')}</div>
      <h5 class="mgru">Material y color</h5><div class="mrens"><div data-mk="tipo">${M.MUE.renglon('Tipo de pared', '', `<select class="mocu" tabindex="-1" aria-hidden="true" data-c="tipo">${PAREDES.slice(0, p.t === 'recinto' ? 6 : 5).map(([k, n]) => `<option value="${k}" ${k === tipo ? 'selected' : ''}>${n}</option>`).join('')}</select>`, { dice: (PAREDES.find(q => q[0] === tipo) || [, ''])[1], foto: M.muestraDe('muro', tipo) })}</div>${M.MUE.color('Color', color, 'data-c="color"')}</div><p class="mnota">${p.t === 'recinto' ? 'Arrastrá la pared para agrandar o achicar el recinto.' : 'Arrastrá los puntos celestes para mover cada punta.'}</p>`; }
  // un campo de la ficha cambió (devuelve true si era de acá)
  function entrada(el) { const c = el.dataset.c, p = SUB && pieza(SUB.id); if (!c || !p) return false;
    if (SUB.hueco != null) { const h = p.huecos[SUB.hueco]; if (c === 'k') { h.k = el.value; delete h.w; delete h.h; delete h.y; delete h.ab; } if (c.startsWith('ab:')) { const q = camposAbertura(h).find(u => u.k === c.slice(3)); if (q) { let v = el.value; if (q.t === 'num') v = v === '' ? 0 : Math.max(q.min, Math.min(q.max, +v || 0)); if (v === '' || (q.auto && !v)) delete h[q.k]; else h[q.k] = q.t === 'sel' && v === '1' ? 1 : v; if (q.k === 'dos') setTimeout(M.ficha, 0); } } if (c === 'hc') h.hc = el.value; if (c === 'visor' || c === 'cierra') { if (el.checked) h[c] = 1; else delete h[c]; } if (c === 'rotulo') { if (el.value.trim()) h.rotulo = el.value.trim(); else delete h.rotulo; } if (c === 'w') { const w = Math.max(0.4, +el.value || anchoDe(h)), l = lados(p)[h.s], len = Math.hypot(l[1][0] - l[0][0], l[1][1] - l[0][1]); if (w < len - 0.2) { h.w = w; h.a = Math.min(h.a, len - w - 0.1); } } }
    else p.lados = { ...(p.lados || {}), [SUB.lado]: { ...((p.lados || {})[SUB.lado] || {}), [c]: el.value } };
    M.rehacer(p); marcar(); if (el.dataset.va) return true; M.cambio(true, el.type === 'number'); if (c === 'k' || c === 'tipo') M.ficha(); return true; }
  // una puerta común pasa a ser una con control de acceso en el mismo lugar, equipada igual que la más cercana que ya haya (si no hay ninguna, con lo de fábrica)
  const CON_CTRL = new Set(['puerta', 'doble', 'vidrio']);
  function ponerControl(p) { const h = p.huecos && p.huecos[SUB.hueco], l = h && lados(p)[h.s]; if (!h) return; const [a, b] = l, len = Math.hypot(b[0] - a[0], b[1] - a[1]), t = (h.a + anchoDe(h) / 2) / len, x = a[0] + (b[0] - a[0]) * t, z = a[1] + (b[1] - a[1]) * t, n = nivelDe(p);
    const igual = M.E.piezas.filter(q => q.t === 'acceso' && q.enMuro).sort((u, v) => Math.hypot(u.x - x, u.z - z) - Math.hypot(v.x - x, v.z - z))[0], q = { ...JSON.parse(JSON.stringify(TIPOS.acceso.def)), id: M.nuevoId('acceso'), t: 'acceso', clase: h.k, x, z, r: 0, ...(h.hc && { hc: h.hc }), ...(h.visor && { visor: true }), ...(h.cierra && { cierra: true }), ...(h.rotulo && { rotulo: h.rotulo, nombre: h.rotulo }), ...(h.w && { ancho: Math.round((h.w - 0.07) * 100) / 100 }), ...(n && { nivel: n }) };
    if (igual) for (const k of ['lector', 'tipoLector', 'cerradura', 'sensor', 'boton', 'emergencia']) if (igual[k] !== undefined) q[k] = igual[k];
    const antes = p.huecos.slice(); p.huecos = antes.filter(u => u !== h); M.E.piezas.push(q); M.rehacer(q); M.pegarAlMuro(q);
    if (!q.enMuro) { M.quitar(q, true); p.huecos = antes; M.rehacer(p); M.toast('No entra: necesita 10 cm libres a cada lado'); return; }
    SUB = null; M.elegir(q); M.cambio(); M.toast('Puerta con control lista · ponele nombre y elegí con cuál hace esclusa'); }
  function accion(b) { const c = b.dataset.c, p = SUB && pieza(SUB.id); if (!c || !p) return false;
    if (c === 'borrar') borrarSub(p);
    if (c === 'control') ponerControl(p);
    if (c === 'curvar') { const l = lado(p, SUB.lado), f = curvaDe(p, SUB.lado); if ((p.huecos || []).some(h => h.acc && h.s === SUB.lado)) { M.toast('Esta pared tiene una puerta con control de acceso: va derecha'); return true; } curvar(p, SUB.lado, f ? 0 : l.len * 0.2); M.cambio(); M.ficha(); M.refresca(); if (!f) M.toast('Arrastrá la manija del medio para curvarla más, menos o para el otro lado', 4500); }
    if (c === 'todo') { SUB = null; marcar(); M.ficha(); }
    if (c === 'mas') { const k = b.dataset.k, i = SUB.lado, l = lados(p)[i], len = Math.hypot(l[1][0] - l[0][0], l[1][1] - l[0][1]), w = ABERTURAS[k].w; let a = null;
      for (const q of [(len - w) / 2, 0.3, len - w - 0.3, ...Array.from({ length: Math.max(0, Math.floor(len / 0.5)) }, (_, n) => 0.1 + n * 0.5)]) if (q >= 0.1 && q + w <= len - 0.1 && entra(p, i, q, w)) { a = gr(q); break; }
      if (a == null) { M.toast('No entra en esta pared'); return true; } (p.huecos = p.huecos || []).push({ s: i, a, k }); SUB = { id: p.id, hueco: p.huecos.length - 1 }; M.rehacer(p); M.cambio(); marcar(); M.ficha(); }
    return true; }
  return { paredCerca, hueco, ponerHueco, lados, lado, enLado, curvar, ladoDe, opciones, BIB, anchoDe, T, empezar, cancelar, tocar, agarrar, mover, soltar, pasar, clic, tecla, ficha, entrada, accion, marcar, contenido, girar, insertado, quitado, esMuro, get sub() { return SUB; }, set sub(v) { SUB = v; marcar(); }, alElegir(p) { if (SUB && (!p || p.id !== SUB.id)) { SUB = null; } marcar(); } }; }
