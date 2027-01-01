// Motor común · el cuerpo del que recorre: con qué choca, qué pisa y por dónde se llega a un lugar. No atraviesa nada: forma.js lo saca de lo que se ve, y solidos.js dice qué ocupa lugar en lo que tiene puertas e interiores.
// R (recorrer.js) trae dónde está (x, y, z), su velocidad (vx, vz) y, de acá, lo que hay para chocar.
import { THREE } from './nucleo.js?v=71';
import { planea, toca, tope, porForma, alturaS } from './forma.js?v=1';
import { solidos, enMundo, enCaja, enMarco, aTramo } from './solidos.js?v=10';

export const RADIO = 0.22;

export function cuerpo(M, R) { const { motor, objs, TIPOS } = M, v3 = new THREE.Vector3(); Object.assign(R, { piezas: [], edif: [], pis: [], hash: new Map(), sillas: [] });
  // userData.pisables son superficies que se pisan (rampas, descansos, escaleras), macizas hasta el suelo (o hasta S.base; con S.abierta, abiertas por abajo a esa distancia de la superficie):
  // se sube si el escalón es de menos de 60 cm, si no, son pared.
  const VA = new THREE.Vector3();
  function obstaculos() { R.piezas = []; R.edif = []; R.pis = []; R.hash = new Map(); R.n = 0; R.sillas = []; R.formas = [];
    for (const g of objs.values()) g.traverse(o => { if (o.userData.silla) R.sillas.push(o); });
    const meter = (P, c, de, w = enMundo(P, c)) => { const it = { P, c, w, de }; R.n++;
      for (let i = Math.floor((w.x0 - 1) / 8); i <= Math.floor((w.x1 + 1) / 8); i++) for (let j = Math.floor((w.z0 - 1) / 8); j <= Math.floor((w.z1 + 1) / 8); j++) { const k = i + ',' + j; (R.hash.get(k) || R.hash.set(k, []).get(k)).push(it); } };
    for (const g of objs.values()) { const p = g.userData.pieza; if ((!g.visible && !g.userData.pieOculto) || !p || p.t === 'persona') continue; const U = g.userData, { P, cajas, segs } = solidos(g, { area: (TIPOS[p.t] || {}).forma === 'area' });
      if (U.suelos) R.edif.push(g);
      if (U.pisables && U.pisables.length) { const b = new THREE.Box3(); for (const S of U.pisables) for (const [x, z] of [[S.x0, S.z0], [S.x1, S.z0], [S.x0, S.z1], [S.x1, S.z1]]) b.expandByPoint(VA.set(x, 0, z).applyMatrix4(g.matrixWorld)); R.pis.push({ P, S: U.pisables, b: b.expandByScalar(1) }); }
      const caja = () => new THREE.Box3().setFromObject(g), sg = U.pisoEn ? U.segsPie : segs; let de = null; if (U.pisoEn) R.pis.push({ P, S: [], en: U.pisoEn, b: caja().expandByScalar(1) });
      // por su forma: mientras no haga falta (o si es demasiado grande) valen sus cajas
      if (porForma(g, TIPOS[p.t])) { const b = caja(); if (!b.isEmpty() && b.max.x - b.min.x < 500 && b.max.z - b.min.z < 500) { de = { g, P, F: undefined, w: { x0: b.min.x, x1: b.max.x, z0: b.min.z, z1: b.max.z, y0: b.min.y, y1: b.max.y } }; R.formas.push(de); meter(P, null, de, de.w); } }
      if (sg && sg.length) R.piezas.push({ g, P, b: caja().expandByScalar(0.6), segs: sg, de, inv: g.matrixWorld.clone().invert() });
      for (const c of cajas) meter(P, c, de); } }
  // la forma de una pieza se hace de a pedacitos: al tocarla, hasta 4 ms; si es grande, sigue un poco en cada cuadro (prepara) y mientras tanto valen sus cajas
  const sigue = (de, ms) => { if (!de.G) (de.G = planea(de.g)).next(); const q = de.G.next(performance.now() + ms); if (q.done) { de.F = q.value; de.G = null; } return q.done; };
  const forma = (de, yy = 0) => { if (de.F === undefined && !de.G) sigue(de, 4); return de.F && yy + 1.7 <= de.F.alto + 0.01 ? de.F : null; };
  let VE = []; function prepara(ms = 2) { const t = performance.now() + ms; if (!R.formas.length) return; if (!VE.length || Math.hypot(R.x - VE.x, R.z - VE.z) > 6 || VE.de !== R.formas) { const d = q => Math.hypot(Math.max(q.w.x0 - R.x, R.x - q.w.x1, 0), Math.max(q.w.z0 - R.z, R.z - q.w.z1, 0)); VE = R.formas.filter(q => q.F === undefined && d(q) < 30).sort((a, b) => d(b) - d(a)); Object.assign(VE, { x: R.x, z: R.z, de: R.formas }); }
    while (VE.length && performance.now() < t) if (VE.at(-1).F !== undefined || sigue(VE.at(-1), t - performance.now())) VE.pop(); }
  function formas() { for (const q of R.formas) if (q.F === undefined) sigue(q, 1e9); }   // todas, ya (las pruebas)
  // un terreno con forma propia (una montaña de tierra, un viaducto, una vía): en(x, z) da su altura y desde dónde es macizo, o null. Se sube caminando hasta unos 55°
  function cuesta(en, x, z, r, y) { const c = en(x, z), b = c && c[0] <= y + 0.6 ? Math.max(y, c[0]) : y; if (c && c[0] > y + 0.6 && c[1] < y + 1.7) return true; for (const [u, v] of [[r, 0], [-r, 0], [0, r], [0, -r]]) { const q = en(x + u, z + v); if (q && q[0] > b + 0.32 && q[1] < b + 1.7) return true; } return false; }
  // ¿el cuerpo (de 0,35 a 1,7 m sobre donde pisa) toca algo en ese lugar?
  function choca(x, z, y = R.y, r = RADIO) { const L = R.hash.get(Math.floor(x / 8) + ',' + Math.floor(z / 8));
    if (L) for (const { P, c, w, de } of L) { if (w.y1 <= y + 0.35 || w.y0 >= y + 1.7 || x < w.x0 - r || x > w.x1 + r || z < w.z0 - r || z > w.z1 + r) continue; if (c && de && forma(de, y - P.oy)) continue; const [lx, lz] = enMarco(P, x, z); if (!c) { if (forma(de, y - P.oy) && toca(de.F, lx, lz, r, y + 0.35 - P.oy, y + 1.7 - P.oy)) return true; continue; } if (enCaja(c, lx, lz, r, y + 0.35 - P.oy, y + 1.7 - P.oy)) return true; }
    for (const Q of R.piezas) { if (x < Q.b.min.x || x > Q.b.max.x || z < Q.b.min.z || z > Q.b.max.z || Q.de && forma(Q.de, y - Q.P.oy)) continue; const [lx, lz] = enMarco(Q.P, x, z), yy = y - Q.P.oy;
      for (const s of Q.segs) if (s[6] > yy + 0.35 && s[5] < yy + 1.7 && !(R.porPuertas && s[9] === 'puerta') && aTramo(lx, lz, s) < s[4] + r) return true; }
    for (const Q of R.pis) { if (x < Q.b.min.x || x > Q.b.max.x || z < Q.b.min.z || z > Q.b.max.z) continue; const [lx, lz] = enMarco(Q.P, x, z), yy = y - Q.P.oy; if (Q.en && cuesta(Q.en, lx, lz, r, yy)) return true;
      for (const S of Q.S) { const h = alturaS(S, lx, lz, Math.min(r, 0.1)); if (h != null && h > yy + 0.6 && (S.abierta ? h - S.abierta : S.base || 0) < yy + 1.7) return true; } }
    // las escaleras de adentro de los edificios son macizas desde el piso donde arrancan
    for (const g of R.edif) { const [lx, lz] = enEdif(g, x, z); for (const S of g.userData.suelos) { if (!S.rampa) continue; const h = alturaS(S, lx, lz, Math.min(r, 0.1)); if (h != null && h > y + 0.6 && Math.min(S.y0, S.y1) < y + 1.7) return true; } }
    return false; }
  // las sillas de oficina se corren cuando uno camina contra ellas (ruedan); si atrás hay una pared, frenan al muñeco en vez de meterse en ella
  const VS = new THREE.Vector3();
  function empujarSillas() { const rr = RADIO + 0.3; for (const c of R.sillas || []) { if (!c.parent || !c.parent.visible) continue; c.getWorldPosition(VS); if (Math.abs(VS.y - R.y) > 1) continue; const dx = VS.x - R.x, dz = VS.z - R.z, d = Math.hypot(dx, dz); if (d >= rr || d < 1e-4) continue;
    const ux = dx / d, uz = dz / d, push = rr - d, nx = VS.x + ux * push, nz = VS.z + uz * push;
    if (!choca(nx, nz, R.y, 0.28)) { VS.set(nx, VS.y, nz); c.parent.worldToLocal(VS); c.position.x = VS.x; c.position.z = VS.z; c.rotation.y += (ux * R.vz - uz * R.vx) * 0.03; motor.dirty = true; }
    else { R.x -= ux * push; R.z -= uz * push; } } }
  // el lugar libre más cercano a menos de 0,8 m (para salir de adentro de algo sin atravesarlo)
  function salida(x, z) { for (let r = 0.05; r <= 0.8; r += 0.05) for (let a = 0; a < 6.28; a += 0.35 / Math.max(1, r * 4)) { const px = x + Math.cos(a) * r, pz = z + Math.sin(a) * r; if (!choca(px, pz)) return [px, pz]; } return null; }
  // choca de frente o de costado: prueba el paso girado de a 15° hacia los dos lados, con el largo que le toca (coseno), y se queda con el primero libre
  function desliza(paso) { const a0 = Math.atan2(R.vz, R.vx); for (let k = 1; k <= 5; k++) for (const s of [1, -1]) { const a = a0 + s * k * 0.2618, l = paso * Math.cos(k * 0.2618), px = R.x + Math.cos(a) * l, pz = R.z + Math.sin(a) * l; if (!choca(px, pz)) { R.x = px; R.z = pz; const v = Math.hypot(R.vx, R.vz) * Math.cos(k * 0.2618); R.vx = Math.cos(a) * v; R.vz = Math.sin(a) * v; return true; } } return false; }
  // lo bajo a lo que uno se sube (un escritorio, un cantero, la plataforma de la balanza)
  function sobre(x, z, y) { const L = R.hash.get(Math.floor(x / 8) + ',' + Math.floor(z / 8)); let m = 0; if (L) for (const { P, c, w, de } of L) { if (de && (c ? forma(de) : x >= w.x0 && x <= w.x1 && z >= w.z0 && z <= w.z1 && forma(de))) { if (c) continue; const [lx, lz] = enMarco(P, x, z), t = tope(de.F, lx, lz) + P.oy; if (t <= y + 0.3 && t > m) m = t; continue; } if (!c || w.y1 > y + 0.3 || w.y1 <= m || x < w.x0 - 0.05 || x > w.x1 + 0.05 || z < w.z0 - 0.05 || z > w.z1 + 0.05) continue; if (c.k === 3) continue; const [lx, lz] = enMarco(P, x, z); if (enCaja(c, lx, lz, 0.05)) m = w.y1; } return m; }
  // arranca donde mira la cámara; si ahí hay algo (un edificio, una pila), busca el lugar libre más cercano dando vueltas
  function libre(x, z) { if (!choca(x, z)) return [x, z]; for (let r = 1; r < 120; r += 1) for (let a = 0; a < 6.28; a += 0.9 / r) { const px = x + Math.cos(a) * r, pz = z + Math.sin(a) * r; if (!choca(px, pz)) return [px, pz]; } return [x, z]; }
  // pisos que se pisan (edificios por dentro): el más alto que queda a un paso (60 cm) de donde uno está; afuera, el suelo
  function enEdif(g, x, z) { v3.set(x, 0, z); g.worldToLocal(v3); return [v3.x, v3.z]; }
  function alturaEn(x, z, y) { let mejor = motor.cota ? Math.max(0, motor.cota(x, z)) : 0; for (const g of R.edif) { const [lx, lz] = enEdif(g, x, z);
      for (const S of g.userData.suelos) { const h = alturaS(S, lx, lz); if (h != null && h <= y + 0.6 && h > mejor) mejor = h; } }
    for (const Q of R.pis) { if (x < Q.b.min.x || x > Q.b.max.x || z < Q.b.min.z || z > Q.b.max.z) continue; const [lx, lz] = enMarco(Q.P, x, z); if (Q.en) { const c = Q.en(lx, lz), h = c && c[0] + Q.P.oy; if (c && h <= y + 0.6 && h > mejor) mejor = h; }
      for (const S of Q.S) { const h = alturaS(S, lx, lz); if (h != null && h + Q.P.oy <= y + 0.6 && h + Q.P.oy > mejor) mejor = h + Q.P.oy; } } return mejor; }
  // ---------- camino hasta donde se hizo clic: A* sobre una grilla de 40 cm, sin cortar esquinas, y después se endereza ----------
  function recta(x0, z0, x1, z1) { const d = Math.hypot(x1 - x0, z1 - z0), n = Math.ceil(d / 0.2); for (let i = 1; i <= n; i++) if (choca(x0 + (x1 - x0) * i / n, z0 + (z1 - z0) * i / n)) return false; return true; }
  function camino(x0, z0, x1, z1) { R.porPuertas = true; try { return camino0(x0, z0, x1, z1); } finally { R.porPuertas = false; } }   // el camino pasa por las puertas cerradas (se abren al llegar)
  function camino0(x0, z0, x1, z1) { if (recta(x0, z0, x1, z1)) return [[x1, z1]];
    // grilla de 20 cm (en una de 40 la puerta de 90 cm a veces no tenía ninguna celda libre en el medio); lejos, 40 cm
    const mg = 12, P = (Math.abs(x1 - x0) + 2 * mg) * (Math.abs(z1 - z0) + 2 * mg) / 0.04 <= 60000 ? 0.2 : 0.4, ox = Math.min(x0, x1) - mg, oz = Math.min(z0, z1) - mg, W = Math.ceil((Math.abs(x1 - x0) + 2 * mg) / P), H = Math.ceil((Math.abs(z1 - z0) + 2 * mg) / P); if (W * H > 60000) return null;
    const est = new Uint8Array(W * H), pasa = i => { if (!est[i]) est[i] = choca(ox + (i % W + 0.5) * P, oz + (Math.floor(i / W) + 0.5) * P, R.y, RADIO + 0.05) ? 2 : 1; return est[i] === 1; };
    const celda = (x, z) => Math.min(H - 1, Math.max(0, Math.floor((z - oz) / P))) * W + Math.min(W - 1, Math.max(0, Math.floor((x - ox) / P)));
    const ini = celda(x0, z0); let fin = celda(x1, z1); est[ini] = 1;
    if (!pasa(fin)) { let m = -1, md = 1e9; const fi = fin % W, fj = Math.floor(fin / W), rr = Math.round(2.4 / P); for (let dj = -rr; dj <= rr; dj++) for (let di = -rr; di <= rr; di++) { const i = fi + di, j = fj + dj; if (i < 0 || j < 0 || i >= W || j >= H) continue; const d = di * di + dj * dj; if (d < md && pasa(j * W + i)) { md = d; m = j * W + i; } } if (m < 0) return null; fin = m; }
    const g = new Float32Array(W * H).fill(1e9), de = new Int32Array(W * H).fill(-1), cerr = new Uint8Array(W * H), heap = [], fi = fin % W, fj = Math.floor(fin / W), h = i => Math.hypot(i % W - fi, Math.floor(i / W) - fj);
    const mete = (i, f) => { heap.push([f, i]); let c = heap.length - 1; while (c > 0) { const p = (c - 1) >> 1; if (heap[p][0] <= heap[c][0]) break; [heap[p], heap[c]] = [heap[c], heap[p]]; c = p; } };
    const saca = () => { const t = heap[0], u = heap.pop(); if (heap.length) { heap[0] = u; let c = 0; for (;;) { const l = c * 2 + 1, r = l + 1; let m = c; if (l < heap.length && heap[l][0] < heap[m][0]) m = l; if (r < heap.length && heap[r][0] < heap[m][0]) m = r; if (m === c) break; [heap[m], heap[c]] = [heap[c], heap[m]]; c = m; } } return t; };
    g[ini] = 0; mete(ini, h(ini)); let ok = false, vueltas = 0;
    while (heap.length && vueltas++ < 120000) { const [, i] = saca(); if (cerr[i]) continue; cerr[i] = 1; if (i === fin) { ok = true; break; } const ci = i % W, cj = Math.floor(i / W);
      for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) { if (!di && !dj) continue; const ni = ci + di, nj = cj + dj; if (ni < 0 || nj < 0 || ni >= W || nj >= H) continue; const n = nj * W + ni; if (cerr[n] || !pasa(n)) continue;
        if (di && dj && (!pasa(cj * W + ni) || !pasa(nj * W + ci))) continue; const c = g[i] + (di && dj ? 1.414 : 1); if (c < g[n]) { g[n] = c; de[n] = i; mete(n, c + h(n)); } } }
    if (!ok) return null; const pts = []; for (let i = fin; i !== -1 && i !== ini; i = de[i]) pts.push([ox + (i % W + 0.5) * P, oz + (Math.floor(i / W) + 0.5) * P]); pts.reverse();
    if (fin === celda(x1, z1) && !choca(x1, z1)) pts.push([x1, z1]);
    const out = []; let ax = x0, az = z0, k = 0; while (k < pts.length) { let j = pts.length - 1; while (j > k && !recta(ax, az, pts[j][0], pts[j][1])) j--; out.push(pts[j]); [ax, az] = pts[j]; k = j + 1; } return out; }
  return { obstaculos, prepara, formas, choca, empujarSillas, salida, desliza, sobre, libre, enEdif, alturaEn, camino }; }
