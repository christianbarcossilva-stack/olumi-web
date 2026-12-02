// Lo de adentro de los racks y gabinetes, sacado de la documentación de Ondi (ctx.doc → host.docCab, que arma OndiRed.gab3d / rack3d).
// Cada equipo va a su medida, como una caja con su frente dibujado igual que en la documentación (con un brillo de chapa encima)
// y los costados del color de ese frente. El gabinete tiene placa, costados, techo y piso con lo que tienen montado, y la puerta con bisagras
// a la derecha; el rack, parantes con orejas, adelante y atrás, medio rack o completo, y puerta de vidrio. La puerta se abre sin rearmar nada:
// la pieza deja en userData.hoja = { piv, ang } y la maqueta la gira (ctx.abiertaCab dice cómo está). Estas piezas no se aplanan (sinAplanar):
// la puerta y cada equipo siguen siendo cosas sueltas.
import * as THREE from 'three';

const CUBO = new THREE.BoxGeometry(1, 1, 1);
const sombra = m => { m.castShadow = m.receiveShadow = true; return m; };

// ---------- el dibujo de la documentación hecho imagen y recortado por equipo ----------
// Una vez por versión de la documentación; los lienzos grandes se sueltan a los 30 s y quedan solo los recortes.
const DOC = new Map();
function hojasDe(D) { const k = D.cid + '|' + (D.ver || ''); let e = DOC.get(k); if (!e) { e = { crops: new Map() }; DOC.set(k, e); }
  if (!e.big) e.big = Promise.all(D.hojas.map(async h => { const img = new Image(); img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(h.svg); await img.decode();
    const kk = Math.min(3, 2400 / Math.max(h.W, h.HH)), c = document.createElement('canvas'); c.width = Math.round(h.W * kk); c.height = Math.round(h.HH * kk); c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); return { c, k: kk }; }));
  clearTimeout(e.t); e.t = setTimeout(() => { e.big = null; }, 30000); return e; }
// un poco de chapa: brillo arriba, sombra abajo y grano fino, para que el dibujo plano parezca un frente de verdad
function chapa(x, W, H) { const g = x.createLinearGradient(0, 0, 0, H); g.addColorStop(0, 'rgba(255,255,255,.13)'); g.addColorStop(0.18, 'rgba(255,255,255,0)'); g.addColorStop(0.82, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,.22)');
  x.fillStyle = g; x.fillRect(0, 0, W, H); let v = 7; const R = () => (v = (v * 16807) % 2147483647) / 2147483647; for (let i = 0, n = Math.min(4000, W * H * 0.01); i < n; i++) { x.fillStyle = `rgba(${R() < 0.5 ? '255,255,255' : '0,0,0'},${0.03 + R() * 0.04})`; x.fillRect(R() * W, R() * H, 1, 1); } }
const promedio = c => { const g = document.createElement('canvas'); g.width = g.height = 1; const x = g.getContext('2d', { willReadFrequently: true }); x.drawImage(c, 0, 0, 1, 1); const d = x.getImageData(0, 0, 1, 1).data; return new THREE.Color(`rgb(${d[0]},${d[1]},${d[2]})`); };
// pone el recorte r = [x, y, w, h] (en el dibujo) en los materiales de frente y tiñe los de costado; si ya estaba, al toque
function pintar(D, hoja, r, frente, lados, efecto, ctx) { const e = hojasDe(D), key = hoja + '|' + r.map(v => (+v).toFixed(1)).join(',') + (efecto ? '|c' : '');
  const usar = q => { for (const m of frente) { m.map = q.tx; m.color.set('#ffffff'); m.needsUpdate = true; } for (const m of lados) { m.color.copy(q.col).multiplyScalar(0.82); m.needsUpdate = true; } if (ctx && ctx.dirty) ctx.dirty(); };
  const q = e.crops.get(key); if (q) { usar(q); return; }
  e.big.then(L => { const H0 = L[hoja] || L[0], W = Math.max(2, Math.round(r[2] * H0.k)), Hh = Math.max(2, Math.round(r[3] * H0.k)), cv = document.createElement('canvas'); cv.width = W; cv.height = Hh;
    const x = cv.getContext('2d'); x.drawImage(H0.c, r[0] * H0.k, r[1] * H0.k, r[2] * H0.k, r[3] * H0.k, 0, 0, W, Hh); if (efecto) chapa(x, W, Hh);
    const tx = new THREE.CanvasTexture(cv); tx.colorSpace = THREE.SRGBColorSpace; tx.anisotropy = 8; const q2 = { tx, col: promedio(cv) }; e.crops.set(key, q2); usar(q2); }).catch(() => {}); }
const matFrente = () => new THREE.MeshStandardMaterial({ color: '#3a4046', roughness: 0.5, metalness: 0.12 });
const matLado = () => new THREE.MeshStandardMaterial({ color: '#3a4046', roughness: 0.55, metalness: 0.2 });

// caja orientada: centro c, ejes R (derecha), U (arriba), N (hacia afuera del frente); tamaños w, h, d
function cajaEn(g, c, Q, w, h, d, mats) { const m = sombra(new THREE.Mesh(CUBO, mats)); m.scale.set(Math.max(0.001, w), Math.max(0.001, h), Math.max(0.001, d)); m.position.copy(c); m.quaternion.copy(Q); g.add(m); return m; }
const V = (x, y, z) => new THREE.Vector3(x, y, z);

// ---------- gabinete ----------
// g: grupo de la pieza. Medidas de la documentación en cm (D.an, D.al, D.fo); b: altura del borde de abajo; z0: donde apoya atrás (sobre los perfiles)
export function gabineteDoc(g, p, D, ctx, o) { const { b, z0, chapaM, pieza, traba } = o, an = D.an / 100, al = D.al / 100, fo = D.fo / 100, t = D.mat === 'plas' ? 0.006 : 0.004, A = an + 2 * t, HH = al + 2 * t;
  const zp = z0 + 0.012 + 0.003, x0 = -an / 2, y0 = b + t;   // frente de la placa; esquina de abajo a la izquierda del hueco
  const caja = (a, bb, c, d, e, f, m) => { const k = sombra(new THREE.Mesh(CUBO, m)); k.scale.set(Math.max(0.001, d - a), Math.max(0.001, e - bb), Math.max(0.001, f - c)); k.position.set((a + d) / 2, (bb + e) / 2, (c + f) / 2); g.add(k); return k; };
  // las cinco chapas y el frente con la luz de la puerta
  caja(-A / 2, b, z0, A / 2, b + HH, z0 + 0.012, chapaM);                                  // fondo
  caja(-A / 2, b, z0 + 0.012, -A / 2 + t, b + HH, zp + fo, chapaM); caja(A / 2 - t, b, z0 + 0.012, A / 2, b + HH, zp + fo, chapaM); // costados
  caja(-A / 2 + t, b + HH - t, z0 + 0.012, A / 2 - t, b + HH, zp + fo, chapaM); caja(-A / 2 + t, b, z0 + 0.012, A / 2 - t, b + t, zp + fo, chapaM); // techo y piso
  caja(-A / 2 - 0.008, b + HH - 0.004, z0 - 0.004, A / 2 + 0.008, b + HH + 0.012, zp + fo + 0.03, pieza);   // techito que corta el agua
  caja(-A / 2, b - 0.012, z0, A / 2, b, zp + fo + 0.02, pieza);                                                 // pie con los pasacables
  // cada cara con su dibujo (lo montado en las paredes se ve en el lugar)
  const CARA = { placa: { o: V(x0, y0 + al, zp), R: V(1, 0, 0), U: V(0, 1, 0), N: V(0, 0, 1) }, izq: { o: V(x0, y0 + al, zp + fo), R: V(0, 0, -1), U: V(0, 1, 0), N: V(1, 0, 0) },
    der: { o: V(x0 + an, y0 + al, zp), R: V(0, 0, 1), U: V(0, 1, 0), N: V(-1, 0, 0) }, techo: { o: V(x0, y0 + al, zp + fo), R: V(1, 0, 0), U: V(0, 0, 1), N: V(0, -1, 0) }, piso: { o: V(x0, y0, zp), R: V(1, 0, 0), U: V(0, 0, -1), N: V(0, 1, 0) } };
  for (const f of Object.values(CARA)) f.q = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(f.R, f.U, f.N));
  const punto = (f, x, y, n) => f.o.clone().addScaledVector(f.R, x).addScaledVector(f.U, -y).addScaledVector(f.N, n);
  for (const [k, F] of Object.entries(D.F || {})) { const f = CARA[k]; if (!f) continue; const w = F.w / 100, h = F.h / 100, fr = matFrente(), m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), fr);
    m.scale.set(w, h, 1); m.position.copy(punto(f, w / 2, h / 2, k === 'placa' ? 0 : 0.0015)); m.quaternion.copy(f.q); m.receiveShadow = true; g.add(m); pintar(D, 0, [F.x, F.y, F.w * D.sc, F.h * D.sc], [fr], [], false, ctx); }
  if (D.F && D.F.placa) caja(x0, y0, z0 + 0.012, x0 + an, y0 + al, zp - 0.0005, new THREE.MeshStandardMaterial({ color: '#C9CBC7', roughness: 0.5, metalness: 0.3 }));   // la placa de montaje
  // lo montado: caja a su medida con su frente; en ménsulas, el equipo entre dos escuadras
  const metal = new THREE.MeshStandardMaterial({ color: '#B8BEC4', roughness: 0.4, metalness: 0.6 }), piezas = [];
  for (const it of D.items) { const f = CARA[it.cara]; if (!f) continue; const mal = it.ho > 0 || it.fuera;
    const una = (x, w, rx, rw) => { const fr = matFrente(), la = matLado(); if (mal) { la.emissive = new THREE.Color('#D2474B'); la.emissiveIntensity = 0.3; }
      const d = Math.max(0.002, it.d / 100), m = cajaEn(g, punto(f, (x + w / 2) / 100, (it.y + it.h / 2) / 100, d / 2), f.q, w / 100, it.h / 100, d, [la, la, la, la, fr, la]);
      m.userData.eqDoc = { cid: D.cid, iid: it.iid, nom: it.nom, tipo: it.tipo, lugar: { placa: 'En la placa', izq: 'En el costado izquierdo', der: 'En el costado derecho', techo: 'En el techo', piso: 'En el piso' }[it.cara] + (it.mens ? ', en ménsulas' : ''), medida: `${dec(it.w)} × ${dec(it.h)} cm, sobresale ${dec(it.d)} cm`, mal: mal ? (it.fuera ? 'No entra en esa cara' : `No entra de fondo: sobresale ${dec(it.ho)} cm`) : '' };
      piezas.push(m); pintar(D, it.hoja || 0, [rx, it.r[1], rw, it.r[3]], [fr], [la], !it.plano, ctx); };
    if (it.mens) { const mw = it.mw, k = it.r[2] / it.w; una(it.x + mw, it.w - 2 * mw, it.r[0] + mw * k, (it.w - 2 * mw) * k);
      for (const xm of [it.x, it.x + it.w - mw]) cajaEn(g, punto(f, (xm + mw / 2) / 100, (it.y + it.h / 2 - 0.6) / 100, (it.d + 1) / 200), f.q, (mw - 0.4) / 100, (it.h + 1.2) / 100, (it.d + 1) / 100, metal); }
    else una(it.x, it.w, it.r[0], it.r[2]); }
  // la puerta: bisagras a la derecha, dos trabas del lado de la manija; se abre hacia afuera
  const piv = new THREE.Group(); piv.position.set(A / 2, b + HH / 2, zp + fo); g.add(piv);
  const pu = sombra(new THREE.Mesh(CUBO, chapaM)); pu.scale.set(A, HH, 0.012); pu.position.set(-A / 2, 0, 0.006); piv.add(pu);
  for (const yy of [HH * 0.32, -HH * 0.32]) { const tr = sombra(new THREE.Mesh(CUBO, traba)); tr.scale.set(0.035, 0.06, 0.012); tr.position.set(-A + 0.05, yy, 0.018); piv.add(tr);
    const bi = sombra(new THREE.Mesh(CUBO, pieza)); bi.scale.set(0.018, 0.08, 0.03); bi.position.set(0.004, yy * 1.08, 0.0); piv.add(bi); }
  if (D.mat === 'plas') { const bu = new THREE.MeshStandardMaterial({ color: '#2b2f33', roughness: 0.85 }); for (const [x, y, w, h] of [[-A / 2, HH / 2 - 0.02, A - 0.03, 0.01], [-A / 2, -HH / 2 + 0.02, A - 0.03, 0.01], [-0.02, 0, 0.01, HH - 0.03], [-A + 0.02, 0, 0.01, HH - 0.03]]) { const j = new THREE.Mesh(CUBO, bu); j.scale.set(w, h, 0.004); j.position.set(x, y, -0.002); piv.add(j); } }
  const ab = ctx.abiertaCab ? ctx.abiertaCab(p) : false; piv.rotation.y = ab ? 1.9 : 0; const raiz = g.parent || g; raiz.userData.hoja = { piv, ang: 1.9, eje: 'y', alto: HH, ancho: A, lado: -1 }; raiz.userData.eqDoc = piezas; raiz.userData.sinAplanar = true; return g; }

// ---------- rack ----------
// a, f: ancho y fondo del rack (m); y0: donde empieza la U de abajo; cap: U; zf: plano de los parantes de adelante
export function rackDoc(g, p, D, ctx, o) { const { a, f, b, h, clase } = o, cap = D.cap, U = 0.04445, yTop = o.yTop, zf = f / 2 - (clase === 'abierto' ? f / 2 - 0.04 : 0.09), zb = clase === 'abierto' ? -0.04 : -f / 2 + 0.07;
  const acero = new THREE.MeshStandardMaterial({ color: '#2b3035', roughness: 0.45, metalness: 0.6 }), perfo = new THREE.MeshStandardMaterial({ color: '#3a4047', roughness: 0.45, metalness: 0.55 });
  const caja = (x0, y0, z0, x1, y1, z1, m) => { const k = sombra(new THREE.Mesh(CUBO, m)); k.scale.set(Math.max(0.001, x1 - x0), Math.max(0.001, y1 - y0), Math.max(0.001, z1 - z0)); k.position.set((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2); g.add(k); return k; };
  // parantes de 19" (adelante y, si no es abierto, atrás) con sus agujeros
  const xP = 0.4826 / 2, yb = yTop - cap * U;
  for (const z of clase === 'abierto' ? [zf] : [zf, zb]) for (const s of [-1, 1]) { caja(s * xP - (s > 0 ? 0.016 : 0), yb, z - 0.012, s * xP + (s > 0 ? 0 : 0.016), yTop, z, perfo);
    caja(s * (xP - 0.016) - (s > 0 ? 0.03 : 0), yb, z - 0.03, s * (xP - 0.016) + (s > 0 ? 0 : 0.03), yTop, z - 0.012, acero); }
  const piezas = [];
  for (const it of D.items) { const y1 = yTop - (it.u - 1) * U, y0 = y1 - it.U * U + 0.0008, atras = it.lado === 't', comp = it.prof === 'completa', fondoEq = comp ? (zf - zb) - 0.01 : Math.min(0.42, (zf - zb) * 0.55);
    const fr = matFrente(), la = matLado(), ore = matLado(), zc = atras ? zb : zf, sgn = atras ? -1 : 1;
    // panel con orejas (19") en el plano de los parantes y el cuerpo (44 cm) para adentro
    const pan = sombra(new THREE.Mesh(CUBO, [ore, ore, ore, ore, atras ? ore : fr, atras ? fr : ore])); pan.scale.set(0.4826, y1 - y0, 0.004); pan.position.set(0, (y0 + y1) / 2, zc + sgn * 0.002); g.add(pan);
    if (!it.apo) { const cu = sombra(new THREE.Mesh(CUBO, la)); cu.scale.set(0.44, (y1 - y0) - 0.002, fondoEq); cu.position.set(0, (y0 + y1) / 2, zc - sgn * fondoEq / 2); g.add(cu); }
    else { caja(-0.22, y0, zc - sgn * 0.35, 0.22, y0 + 0.004, zc, acero); }   // bandeja fija
    pan.userData.eqDoc = { cid: D.cid, iid: it.iid, nom: it.nom, tipo: it.tipo, lugar: (it.U > 1 ? 'U' + it.u + ' a U' + (it.u + it.U - 1) : 'U' + it.u) + (atras ? ' · atrás' : '') + (comp ? ' · rack completo' : ' · medio rack'), medida: '', mal: '' };
    piezas.push(pan); pintar(D, it.hoja || 0, it.r, [fr], [la, ore], !it.apo, ctx); }
  const raiz = g.parent || g; raiz.userData.eqDoc = piezas; raiz.userData.sinAplanar = true; return g; }
const dec = n => String(Math.round(n * 10) / 10).replace('.', ',');
