// Lo de adentro de los racks y gabinetes, sacado de la documentación de Ondi (ctx.doc → host.docCab, que arma OndiRed.gab3d / rack3d).
// Cada equipo va a su medida, como una caja con su frente dibujado igual que en la documentación (con un brillo de chapa encima)
// y los costados del color de ese frente. El gabinete tiene placa, costados, techo y piso con lo que tienen montado, y la puerta con bisagras
// a la derecha; el rack, parantes con orejas, adelante y atrás, medio rack o completo, y puerta de vidrio. La puerta se abre sin rearmar nada:
// la pieza deja en userData.hoja = { piv, ang } y la maqueta la gira (ctx.abiertaCab dice cómo está). Estas piezas no se aplanan (sinAplanar):
// la puerta y cada equipo siguen siendo cosas sueltas.
import * as THREE from 'three';
import { frente as frenteMano, tapa as tapaMano, trasera as traseraMano, cuerpoDe } from './frentes.js?v=4486656a';

const CUBO = new THREE.BoxGeometry(1, 1, 1);
const sombra = m => { m.castShadow = !(m.material.transparent && m.material.opacity < 0.6); m.receiveShadow = true; return m; };   // un vidrio deja pasar el sol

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
const matLado = () => new THREE.MeshStandardMaterial({ color: '#3a4046', roughness: 0.78, metalness: 0.12 });

// ---------- frente hecho a mano (equipos conocidos) y dónde queda cada boca en 3D ----------
const MANO = new Map();   // cid|versión|iid → { map, bump, luz } (texturas), una vez por versión
function frenteHecho(D, it, wmm, hmm, aj) { if (!it.eq || !it.eq.fam) return null; const k = D.cid + '|' + (D.ver || '') + '|' + it.iid + '|' + Math.round(wmm) + '|' + Math.round(hmm); let T = MANO.get(k);
  if (T === undefined) { const eq = aj ? { ...it.eq, bocas: it.eq.bocas.map(b => ({ ...b, ...aj(b) })) } : it.eq, L = frenteMano(eq, wmm, hmm);
    if (!L) T = null; else { const tx = (c, srgb) => { const t = new THREE.CanvasTexture(c); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; }; T = { map: tx(L.c, true), bump: tx(L.cb, false), luz: tx(L.cl, true) }; }
    MANO.set(k, T); }
  if (!T) return null; return new THREE.MeshStandardMaterial({ color: '#ffffff', map: T.map, bumpMap: T.bump, bumpScale: 0.0016, emissive: '#ffffff', emissiveMap: T.luz, emissiveIntensity: 0.9, roughness: 0.48, metalness: 0.25 }); }
// bocas en 3D: centro del frente c, ejes R, U, N (N hacia afuera), ancho y alto del frente (m); aj pasa (u, v) del dibujo a los del frente
function anotarBocas(PT, it, c, R, U, N, W, H, aj) { if (!it.eq) return; const q = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(R, U, N));
  for (const b0 of it.eq.bocas) { const b = aj ? { ...b0, ...aj(b0) } : b0; if (b.u < -0.02 || b.u > 1.02) continue; PT.set(it.iid + ':' + b.pid, { p: c.clone().addScaledVector(R, (b.u - 0.5) * W).addScaledVector(U, (0.5 - b.v) * H), R, U, N, q, b }); } }
function tapaHecha(D, it, wmm, hmm) { const k = D.cid + '|' + (D.ver || '') + '|' + it.iid + '|tapa|' + Math.round(wmm) + '|' + Math.round(hmm); let t = MANO.get(k);
  if (t === undefined) { const L = tapaMano(it.eq, wmm, hmm); t = new THREE.CanvasTexture(L.c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; MANO.set(k, t); }
  return new THREE.MeshStandardMaterial({ color: '#ffffff', map: t, roughness: 0.5, metalness: 0.25 }); }
function traseraHecha(D, it, wmm, hmm) { if (!it.eq || !it.eq.fam) return null; const k = D.cid + '|' + (D.ver || '') + '|' + it.iid + '|tras|' + Math.round(wmm) + '|' + Math.round(hmm); let T = MANO.get(k);
  if (T === undefined) { const L = traseraMano(it.eq, wmm, hmm); if (!L) T = null; else { const a = new THREE.CanvasTexture(L.c); a.colorSpace = THREE.SRGBColorSpace; a.anisotropy = 8; T = { map: a, bump: new THREE.CanvasTexture(L.cb) }; } MANO.set(k, T); }
  return T && new THREE.MeshStandardMaterial({ color: '#ffffff', map: T.map, bumpMap: T.bump, bumpScale: 0.0012, roughness: 0.55, metalness: 0.22 }); }
// en ménsulas el equipo cuelga con las bocas para arriba: las filas de bocas del dibujo pasan al frente de verdad (que mira al techo)
const filasMens = (it) => { const vs = [...new Set(it.eq.bocas.filter(b => b.k !== 'tom').map(b => Math.round(b.v * 50)))].sort((a, b) => a - b), n = Math.max(1, vs.length);
  return b => ({ u: (b.u * it.w - it.mw) / (it.w - 2 * it.mw), v: n === 1 ? 0.55 : 0.3 + 0.5 * vs.indexOf(Math.round(b.v * 50)) / (n - 1) }); };
// fichas en las bocas y cables en curva: patch cords de boca a boca, los que salen del equipo y los de poder
const MATC = new Map(), matCable = col => { if (!MATC.has(col)) MATC.set(col, new THREE.MeshStandardMaterial({ color: col, roughness: 0.55, metalness: 0.02 })); return MATC.get(col); };
const GLC = new THREE.MeshStandardMaterial({ color: '#2F6FD6', roughness: 0.4 }), GLA = new THREE.MeshStandardMaterial({ color: '#2E9E5B', roughness: 0.4 }), NEGRO = new THREE.MeshStandardMaterial({ color: '#16181b', roughness: 0.6 });
function ficha(g, e, col, pw) { const k = e.b.k, fo = k === 'fo', m = new THREE.Mesh(CUBO, pw ? NEGRO : fo ? (e.b.apc ? GLA : GLC) : matCable(col)), [w, h, d] = pw ? [0.034, 0.034, 0.03] : fo ? (e.b.con === 'LC' ? [0.0058, 0.0085, 0.022] : [0.0088, 0.0092, 0.026]) : k === 'sfp' ? [0.0135, 0.0085, 0.03] : [0.0122, 0.0105, 0.022];
  m.scale.set(w, h, d); m.quaternion.copy(e.q); m.position.copy(e.p).addScaledVector(e.N, d / 2 + 0.0005); m.castShadow = true; m.userData.cable = CABLE.de || 1; m.userData.cableI = CABLE.i; g.add(m); return e.p.clone().addScaledVector(e.N, d + 0.001); }
const CABLE = { de: null };   // a qué equipos toca el cable que se está armando (el inspector lo usa para el armado paso a paso)
function tubo(g, pts, col, r) { const cu = new THREE.CatmullRomCurve3(pts, false, 'catmullrom', 0.5), m = new THREE.Mesh(new THREE.TubeGeometry(cu, Math.min(96, 12 + pts.length * 10), r, 6), matCable(col)); m.castShadow = true; m.userData.cable = CABLE.de || 1; m.userData.cableI = CABLE.i; g.add(m); return m; }
function cablear(g, D, PT, EQ, salida, guia) { let n = 0;
  (D.cables || []).forEach((c, i) => { c._i = i; }); for (const c of D.cables || []) { if (n > 400) break; const A = PT.get(c.a[0] + ':' + c.a[1]); if (!A) continue; CABLE.de = [c.a[0], c.b ? c.b[0] : null]; CABLE.i = c._i; const r = c.pw ? 0.0034 : c.fo ? 0.0016 : 0.0029, col = c.pw ? '#1c1e21' : c.col || '#2F6FD6';
    const sa = ficha(g, A, col, c.pw), abajo = A.U.clone().negate();
    if (c.b && c.b[1]) { const B = PT.get(c.b[0] + ':' + c.b[1]); if (!B) continue; const sb = ficha(g, B, col, false), Nm = A.N.clone().add(B.N).normalize(), lar = sa.distanceTo(sb);
      const m = sa.clone().add(sb).multiplyScalar(0.5).addScaledVector(Nm, 0.05 + lar * 0.12).addScaledVector(abajo, 0.02 + lar * 0.18), por = guia && guia(sa, sb, A, B, n);
      if (por) { tubo(g, [sa, sa.clone().addScaledVector(A.N, 0.022), ...por, sb.clone().addScaledVector(B.N, 0.022), sb], col, r); n++; continue; }
      tubo(g, [sa, sa.clone().addScaledVector(A.N, 0.03).addScaledVector(abajo, 0.006), m, sb.clone().addScaledVector(B.N, 0.03).addScaledVector(abajo, 0.006), sb], col, r); n++; continue; }
    if (c.pw && c.b) { const E = EQ.get(c.b[0]); if (!E) continue; const fin = E.lado.clone(), por = guia && guia(sa, fin, A, null, n, true); if (por) { tubo(g, [sa, sa.clone().addScaledVector(A.N, 0.025), ...por, fin], col, r); n++; continue; }
      const m = sa.clone().add(fin).multiplyScalar(0.5).addScaledVector(A.N, 0.05).addScaledVector(abajo, 0.06);
      tubo(g, [sa, sa.clone().addScaledVector(A.N, 0.04).addScaledVector(abajo, 0.01), m, fin.clone().addScaledVector(E.R, 0.04), fin], col, r); n++; continue; }
    if (c.sale && salida) { const P = salida(sa, A); tubo(g, [sa, sa.clone().addScaledVector(A.N, 0.03).addScaledVector(abajo, 0.01), ...P], col, r); n++; } } CABLE.de = null; CABLE.i = null; }

// caja orientada: centro c, ejes R (derecha), U (arriba), N (hacia afuera del frente); tamaños w, h, d
function cajaEn(g, c, Q, w, h, d, mats) { const m = sombra(new THREE.Mesh(CUBO, mats)); m.scale.set(Math.max(0.001, w), Math.max(0.001, h), Math.max(0.001, d)); m.position.copy(c); m.quaternion.copy(Q); g.add(m); return m; }
const V = (x, y, z) => new THREE.Vector3(x, y, z);

// ---------- canal ranurado: cuerpo con dedos (ranuras de verdad, se ve lo de adentro) y tapa encima ----------
const DEDOS = {}; function dedos(vert) { if (DEDOS[vert]) return DEDOS[vert]; const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, 64, 64); x.fillStyle = '#000';
  if (vert) x.fillRect(8, 26, 48, 16); else x.fillRect(26, 8, 16, 48); const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; DEDOS[vert] = t; return t; }
const M_CANAL = new THREE.MeshStandardMaterial({ color: '#949aa0', roughness: 0.55, metalness: 0.04 }), M_CANALF = new THREE.MeshStandardMaterial({ color: '#2c3034', roughness: 0.9 });
function canalEn(g, c, Q, w, h, d, vert, tapa) { const t = dedos(vert).clone(); t.needsUpdate = true; if (vert) t.repeat.set(1, Math.max(2, Math.round(h / 0.013))); else t.repeat.set(Math.max(2, Math.round(w / 0.013)), 1);
  const dm = new THREE.MeshStandardMaterial({ color: '#949aa0', roughness: 0.55, metalness: 0.04, alphaMap: t, alphaTest: 0.5, side: THREE.DoubleSide }), m = cajaEn(g, c, Q, w, h, d * 0.94, vert ? [dm, dm, M_CANAL, M_CANAL, M_CANALF, M_CANALF] : [M_CANAL, M_CANAL, dm, dm, M_CANALF, M_CANALF]);
  m.position.addScaledVector(new THREE.Vector3(0, 0, 1).applyQuaternion(Q), -d * 0.03); const N = new THREE.Vector3(0, 0, 1).applyQuaternion(Q);
  cajaEn(g, c.clone().addScaledVector(N, d / 2 - 0.002), Q, w + (vert ? 0.004 : 0), h + (vert ? 0 : 0.004), 0.004, [M_CANAL, M_CANAL, M_CANAL, M_CANAL, tapa || M_CANAL, M_CANAL]); return m; }

// ---------- gabinete ----------
// g: grupo de la pieza. Medidas de la documentación en cm (D.an, D.al, D.fo); b: altura del borde de abajo; z0: donde apoya atrás (sobre los perfiles)
export function gabineteDoc(g, p, D, ctx, o) { const { b, z0, chapaM, pieza, traba } = o, an = D.an / 100, al = D.al / 100, fo = D.fo / 100, t = D.mat === 'plas' ? 0.006 : 0.004, A = an + 2 * t, HH = al + 2 * t;
  const zp = z0 + 0.012 + 0.003, x0 = -an / 2, y0 = b + t;   // frente de la placa; esquina de abajo a la izquierda del hueco
  const caja = (a, bb, c, d, e, f, m) => { const k = sombra(new THREE.Mesh(CUBO, m)); k.scale.set(Math.max(0.001, d - a), Math.max(0.001, e - bb), Math.max(0.001, f - c)); k.position.set((a + d) / 2, (bb + e) / 2, (c + f) / 2); g.add(k); return k; };
  // las cinco chapas y el frente con la luz de la puerta
  caja(-A / 2, b, z0, A / 2, b + HH, z0 + 0.012, chapaM).userData.cerr = 'fondo';
  caja(-A / 2, b, z0 + 0.012, -A / 2 + t, b + HH, zp + fo, chapaM).userData.cerr = 'lado'; caja(A / 2 - t, b, z0 + 0.012, A / 2, b + HH, zp + fo, chapaM).userData.cerr = 'lado'; // costados
  caja(-A / 2 + t, b + HH - t, z0 + 0.012, A / 2 - t, b + HH, zp + fo, chapaM).userData.cerr = 'techo'; caja(-A / 2 + t, b, z0 + 0.012, A / 2 - t, b + t, zp + fo, chapaM); // techo y piso
  caja(-A / 2 - 0.008, b + HH - 0.004, z0 - 0.004, A / 2 + 0.008, b + HH + 0.012, zp + fo + 0.03, pieza).userData.cerr = 'techo';   // techito que corta el agua
  caja(-A / 2, b - 0.012, z0, A / 2, b, zp + fo + 0.02, pieza);                                                 // pie con los pasacables
  // cada cara con su dibujo (lo montado en las paredes se ve en el lugar)
  const CARA = { placa: { o: V(x0, y0 + al, zp), R: V(1, 0, 0), U: V(0, 1, 0), N: V(0, 0, 1) }, izq: { o: V(x0, y0 + al, zp + fo), R: V(0, 0, -1), U: V(0, 1, 0), N: V(1, 0, 0) },
    der: { o: V(x0 + an, y0 + al, zp), R: V(0, 0, 1), U: V(0, 1, 0), N: V(-1, 0, 0) }, techo: { o: V(x0, y0 + al, zp + fo), R: V(1, 0, 0), U: V(0, 0, 1), N: V(0, -1, 0) }, piso: { o: V(x0, y0, zp), R: V(1, 0, 0), U: V(0, 0, -1), N: V(0, 1, 0) } };
  for (const f of Object.values(CARA)) f.q = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(f.R, f.U, f.N));
  const punto = (f, x, y, n) => f.o.clone().addScaledVector(f.R, x).addScaledVector(f.U, -y).addScaledVector(f.N, n);
  for (const [k, F] of Object.entries(D.F || {})) { const f = CARA[k]; if (!f) continue; const w = F.w / 100, h = F.h / 100, fr = matFrente(), m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), fr);
    m.scale.set(w, h, 1); m.position.copy(punto(f, w / 2, h / 2, k === 'placa' ? 0 : 0.0015)); m.quaternion.copy(f.q); m.receiveShadow = true; g.add(m); pintar(D, 0, [F.x, F.y, F.w * D.sc, F.h * D.sc], [fr], [], false, ctx); }
  if (D.F && D.F.placa) caja(x0, y0, z0 + 0.012, x0 + an, y0 + al, zp - 0.0005, new THREE.MeshStandardMaterial({ color: D.placaCol || '#C9CBC7', roughness: D.placaCol ? 0.32 : 0.5, metalness: D.placaCol ? 0.05 : 0.3 }));   // la placa de montaje
  // lo montado: caja a su medida con su frente; en ménsulas, el equipo entre dos escuadras
  const metal = new THREE.MeshStandardMaterial({ color: '#B8BEC4', roughness: 0.4, metalness: 0.6 }), piezas = [], PT = new Map(), EQ = new Map();
  // canales ranurados: el horizontal que llega a uno vertical se corta contra su costado (unión en T, como en los tableros), no se pisan
  const VC = D.items.filter(it => it.eq && it.eq.fam === 'canal' && it.h > it.w);
  const corte = it => { if (!(it.eq && it.eq.fam === 'canal') || it.h > it.w || it.mens) return null; let x0 = it.x, x1 = it.x + it.w, toca = false;
    for (const v of VC) { if (v.cara !== it.cara || !(it.y < v.y + v.h && it.y + it.h > v.y && x0 < v.x + v.w && x1 > v.x)) continue; toca = true; if (v.x + v.w / 2 <= (x0 + x1) / 2) x0 = Math.max(x0, v.x + v.w); else x1 = Math.min(x1, v.x); }
    return toca && x1 - x0 > 2 ? [x0, x1 - x0] : null; };
  for (const it of D.items) { const f = CARA[it.cara]; if (!f) continue; const mal = it.ho > 0 || it.fuera;
    const una = (x, w, rx, rw) => { const d = Math.max(0.002, it.d / 100), mensH = it.mens && it.eq && it.eq.fam, aj = mensH ? filasMens(it) : null;
      const hecho = mensH ? frenteHecho(D, it, w * 10, Math.max(20, (it.d - 2) * 10), aj) : frenteHecho(D, it, w * 10, it.h * 10), la = matLado(); if (mal) { la.emissive = new THREE.Color('#D2474B'); la.emissiveIntensity = 0.3; }
      // en ménsulas: arriba (mirando al techo) el frente con las bocas; hacia la puerta, la tapa del equipo
      const fr = mensH && hecho ? tapaHecha(D, it, w * 10, it.h * 10) : hecho || matFrente(), arriba = mensH && hecho ? hecho : la, canal = it.eq && it.eq.fam === 'canal',
        m = canal ? canalEn(g, punto(f, (x + w / 2) / 100, (it.y + it.h / 2) / 100, d / 2), f.q, w / 100, it.h / 100, d, it.h > w, hecho) : cajaEn(g, punto(f, (x + w / 2) / 100, (it.y + it.h / 2) / 100, d / 2), f.q, w / 100, it.h / 100, d, [la, la, arriba, la, fr, la]);
      if (mensH && hecho) anotarBocas(PT, it, punto(f, (x + w / 2) / 100, it.y / 100, d / 2), f.R, f.N.clone().negate(), f.U, w / 100, d, aj);
      else anotarBocas(PT, it, punto(f, (x + w / 2) / 100, (it.y + it.h / 2) / 100, d), f.R, f.U, f.N, w / 100, it.h / 100, it.mens ? b => ({ u: (b.u * it.w - it.mw) / (it.w - 2 * it.mw) }) : null);
      EQ.set(it.iid, { lado: punto(f, (x + w) / 100, (it.y + it.h / 2) / 100, d * 0.5), R: f.R });
      m.userData.eqDoc = { cid: D.cid, iid: it.iid, nom: it.nom, tipo: it.tipo, pp: !!it.pp, fam: it.eq ? it.eq.fam : '', marca: it.eq ? it.eq.marca : '', modelo: it.eq ? it.eq.modelo : '', info: it.info || null, sgn: 1, cara: it.cara, lugar: { placa: 'En la placa', izq: 'En el costado izquierdo', der: 'En el costado derecho', techo: 'En el techo', piso: 'En el piso' }[it.cara] + (it.mens ? ', en ménsulas' : ''), medida: `${dec(it.w)} × ${dec(it.h)} cm, sobresale ${dec(it.d)} cm`, mal: mal ? (it.fuera ? 'No entra en esa cara' : `No entra de fondo: sobresale ${dec(it.ho)} cm`) : '' };
      piezas.push(m); if (hecho) { if (!mal) la.color.set(cuerpoDe(it.eq)); } else pintar(D, it.hoja || 0, [rx, it.r[1], rw, it.r[3]], [fr], [la], !it.plano, ctx); };
    if (it.mens) { const mw = it.mw, k = it.r[2] / it.w; una(it.x + mw, it.w - 2 * mw, it.r[0] + mw * k, (it.w - 2 * mw) * k);
      for (const xm of [it.x, it.x + it.w - mw]) cajaEn(g, punto(f, (xm + mw / 2) / 100, (it.y + it.h / 2 - 0.6) / 100, (it.d + 1) / 200), f.q, (mw - 0.4) / 100, (it.h + 1.2) / 100, (it.d + 1) / 100, metal); }
    else { const cc = corte(it), k = it.r[2] / Math.max(0.01, it.w); if (cc) una(cc[0], cc[1], it.r[0] + (cc[0] - it.x) * k, cc[1] * k); else una(it.x, it.w, it.r[0], it.r[2]); } }
  // cables: los que salen van al piso del gabinete, hacia los pasacables del medio
  cablear(g, D, PT, EQ, (sa) => [V(sa.x * 0.7, y0 + 0.05, zp + 0.04), V(sa.x * 0.25, y0 + 0.012, zp + 0.05), V(0, y0 - 0.01, zp + 0.06)]);
  // la puerta: bisagras a la derecha, dos trabas del lado de la manija; se abre hacia afuera
  const piv = new THREE.Group(); piv.position.set(A / 2, b + HH / 2, zp + fo); g.add(piv);
  const pu = sombra(new THREE.Mesh(CUBO, chapaM)); pu.scale.set(A, HH, 0.012); pu.position.set(-A / 2, 0, 0.006); piv.add(pu);
  for (const yy of [HH * 0.32, -HH * 0.32]) { const tr = sombra(new THREE.Mesh(CUBO, traba)); tr.scale.set(0.035, 0.06, 0.012); tr.position.set(-A + 0.05, yy, 0.018); piv.add(tr);
    const bi = sombra(new THREE.Mesh(CUBO, pieza)); bi.scale.set(0.018, 0.08, 0.03); bi.position.set(0.004, yy * 1.08, 0.0); piv.add(bi); }
  if (D.mat === 'plas') { const bu = new THREE.MeshStandardMaterial({ color: '#2b2f33', roughness: 0.85 }); for (const [x, y, w, h] of [[-A / 2, HH / 2 - 0.02, A - 0.03, 0.01], [-A / 2, -HH / 2 + 0.02, A - 0.03, 0.01], [-0.02, 0, 0.01, HH - 0.03], [-A + 0.02, 0, 0.01, HH - 0.03]]) { const j = new THREE.Mesh(CUBO, bu); j.scale.set(w, h, 0.004); j.position.set(x, y, -0.002); piv.add(j); } }
  const ab = ctx.abiertaCab ? ctx.abiertaCab(p) : false; piv.rotation.y = ab ? 1.9 : 0; const raiz = g.parent || g; piv.userData.cerr = 'puerta'; raiz.userData.hoja = { piv, ang: 1.9, eje: 'y', alto: HH, ancho: A, lado: -1 }; raiz.userData.eqDoc = piezas; raiz.userData.docCables = D.cables || []; raiz.userData.bocas = { PT, g }; raiz.userData.sinAplanar = true; return g; }

// ---------- rack ----------
// a, f: ancho y fondo del rack (m); y0: donde empieza la U de abajo; cap: U; zf: plano de los parantes de adelante
// detalles con forma (no solo dibujados): tornillos de las orejas, aros de los organizadores, manijas de servidores y UPS, parantes perforados con su número de U
const TORN = new THREE.CylinderGeometry(0.0033, 0.0033, 0.0028, 14); TORN.rotateX(Math.PI / 2);
const arco = (r, t) => { const g = new THREE.TorusGeometry(r, t, 8, 24, Math.PI); g.rotateZ(-Math.PI / 2); g.rotateY(-Math.PI / 2); return g; };   // medio aro que sale para adelante (+z)
const AROV = (() => { const g = new THREE.TorusGeometry(0.019, 0.003, 8, 24, Math.PI); g.rotateX(Math.PI / 2); return g; })();   // aro del organizador vertical: abraza el canal de costado, abierto hacia atrás
const M_TORN = new THREE.MeshStandardMaterial({ color: '#c8cdd2', roughness: 0.28, metalness: 0.9 }), M_ARO = new THREE.MeshStandardMaterial({ color: '#17191c', roughness: 0.62, metalness: 0.1 });
const M_MAN = new THREE.MeshStandardMaterial({ color: '#b9c0c6', roughness: 0.25, metalness: 0.85 }), MANIJAS = new Map();
const PARANTE = new Map(); function paranteTx(cap) { if (PARANTE.has(cap)) return PARANTE.get(cap); const px = 22, c = document.createElement('canvas'); c.width = 40; c.height = cap * px * 3; const x = c.getContext('2d');
  x.fillStyle = '#4a5158'; x.fillRect(0, 0, c.width, c.height); for (let i = 0; i < cap * 3; i++) { const y = i * px + px / 2; x.fillStyle = '#0d0f11'; x.fillRect(20, y - 6, 12, 12); x.fillStyle = 'rgba(255,255,255,.18)'; x.fillRect(20, y + 6, 12, 1.5); }
  x.fillStyle = '#e8ecef'; x.font = '600 15px Arial, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; for (let u = 1; u <= cap; u++) x.fillText(String(cap - u + 1), 10, (u - 1) * px * 3 + px * 1.5);
  x.fillStyle = 'rgba(255,255,255,.22)'; for (let u = 1; u < cap; u++) x.fillRect(0, u * px * 3 - 0.5, 18, 1);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; PARANTE.set(cap, t); return t; }
function detalles(ge, it, y0, y1, zc, sgn) { const fam = it.eq && it.eq.fam, h = y1 - y0, n = Math.max(1, Math.round(h / 0.04445)), z = zc + sgn * 0.0055, rot = sgn < 0 ? Math.PI : 0;
  const pon = (geo, mat, x, y, zz) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, zz); m.rotation.y = rot; m.castShadow = true; ge.add(m); return m; };
  if (fam === 'srv' || fam === 'ups' || fam === 'nvr') { const r = Math.min(0.03, h * 0.3); let G = MANIJAS.get(r.toFixed(3)); if (!G) { G = arco(r, 0.0032); G.scale(1, 1, 0.55); MANIJAS.set(r.toFixed(3), G); }
    for (const s of [-1, 1]) { pon(G, M_MAN, s * 0.2333, (y0 + y1) / 2, z); for (const yy of [y1 - 0.007, y0 + 0.007]) pon(TORN, M_TORN, s * 0.2333, yy, z - sgn * 0.002); } }
  else if (it.eq || !it.apo) for (const s of [-1, 1]) for (let k = 0; k < n; k++) pon(TORN, M_TORN, s * 0.2333, y1 - (k + 0.5) * (h / n), z - sgn * 0.002);
  if (fam === 'org') { // ducto horizontal: dos filas de dedos que salen 5 cm y la tapa encima (los patch cords van por adentro, se ven entrar entre los dedos)
    const nf = 13, dz = 0.055, IM = new THREE.InstancedMesh(DEDO, M_ARO, nf * 2), M4 = new THREE.Matrix4(), Qr = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), rot);
    let k = 0; for (const yy of [y1 - 0.0045, y0 + 0.0045]) for (let i = 0; i < nf; i++) { M4.compose(new THREE.Vector3(-0.2 + i * (0.4 / (nf - 1)), yy, zc + sgn * dz / 2), Qr, new THREE.Vector3(1, 1, dz / 0.05)); IM.setMatrixAt(k++, M4); }
    IM.castShadow = true; ge.add(IM); const t = new THREE.Mesh(CUBO, M_TAPA); t.scale.set(0.438, Math.max(0.02, h - 0.012), 0.004); t.position.set(0, (y0 + y1) / 2, zc + sgn * (dz + 0.002)); t.castShadow = true; t.userData.tapaOrg = 1; ge.add(t);
    for (const s2 of [-1, 1]) { const b2 = new THREE.Mesh(CUBO, M_ARO); b2.scale.set(0.006, h - 0.004, dz); b2.position.set(s2 * 0.221, (y0 + y1) / 2, zc + sgn * dz / 2); ge.add(b2); } } }
const DEDO = new THREE.BoxGeometry(0.011, 0.008, 0.05), M_TAPA = new THREE.MeshStandardMaterial({ color: '#1d2024', roughness: 0.55, metalness: 0.2 });
// regletas verticales 0U: atrás, detrás del parante y pegadas al costado, con las tomas mirando a la puerta de atrás.
// «izq» y «der» son mirando desde atrás: la izquierda queda del lado +x del rack (el frente mira a +z). Las ocupadas llevan la ficha puesta y un tramo de cable.
const M_PDU = new THREE.MeshStandardMaterial({ color: '#16181b', roughness: 0.55, metalness: 0.35 }), M_TOMA = new THREE.MeshStandardMaterial({ color: '#8b949c', roughness: 0.6 }), M_HUECO = new THREE.MeshStandardMaterial({ color: '#0b0c0d', roughness: 0.9 }), M_LCD = new THREE.MeshStandardMaterial({ color: '#1fb6c9', emissive: '#1fb6c9', emissiveIntensity: 0.7 }), M_FICHA = new THREE.MeshStandardMaterial({ color: '#0c0d0e', roughness: 0.6 });
const M_DUDA = new THREE.MeshStandardMaterial({ color: '#E6BE1E', roughness: 0.5, emissive: '#5a4600', emissiveIntensity: 0.4 });
function etqPdu(txt) { const c = document.createElement('canvas'); c.width = 256; c.height = 64; const x = c.getContext('2d'); x.fillStyle = '#0f1113'; x.fillRect(0, 0, 256, 64); x.fillStyle = '#e8ecef'; x.font = '600 26px Arial, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(txt.slice(0, 18), 128, 33);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return new THREE.MeshBasicMaterial({ map: t }); }
function regletas0(g, D, caja, o) { const { a, f, xP, yb, yTop } = o, xc = Math.min(xP + 0.014, a / 2 - 0.042), zA = -f / 2 + 0.016, zB = zA + 0.04, L = Math.min(yTop - yb - 0.1, 1.8), y0 = (yb + yTop) / 2 - L / 2;
  for (const z of D.pdu0) { const s = z.lado === 'der' ? -1 : 1, x = s * xc, G = new THREE.Group(); G.userData.pdu0 = z.iid; g.add(G);
    caja(x - 0.026, y0, zA, x + 0.026, y0 + L, zB, M_PDU, G);
    if (z.dudosa) caja(x - 0.027, y0 + L - 0.004, zA - 0.0005, x + 0.027, y0 + L + 0.002, zB + 0.0005, M_DUDA, G);
    const n = Math.max(4, Math.min(48, z.tom || 24)), sp = (L - 0.16) / n, IM = new THREE.InstancedMesh(CUBO, M_TOMA, n), FI = [], M4 = new THREE.Matrix4();
    for (let k = 0; k < n; k++) { const yy = y0 + L - 0.1 - (k + 0.5) * sp; M4.makeScale(0.026, Math.min(0.022, sp * 0.55), 0.004).setPosition(x, yy, zA - 0.002); IM.setMatrixAt(k, M4); if (z.tomas && z.tomas[k]) FI.push(yy); }
    IM.castShadow = true; G.add(IM); const HU = new THREE.InstancedMesh(CUBO, M_HUECO, n); for (let k = 0; k < n; k++) { IM.getMatrixAt(k, M4); const e = new THREE.Vector3(); e.setFromMatrixPosition(M4); M4.makeScale(0.017, Math.min(0.012, sp * 0.3), 0.002).setPosition(e.x, e.y, zA - 0.0045); HU.setMatrixAt(k, M4); } G.add(HU);
    caja(x - 0.016, y0 + L - 0.075, zA - 0.003, x + 0.016, y0 + L - 0.058, zA, M_LCD, G);   // el medidor de consumo de arriba
    // fichas enchufadas: un taco negro y el cable que sube por el canal hacia los equipos
    for (const yy of FI) { caja(x - 0.012, yy - 0.014, zA - 0.03, x + 0.012, yy + 0.014, zA - 0.004, M_FICHA, G); const cb = sombra(new THREE.Mesh(CUBO, M_FICHA)); cb.scale.set(0.007, 0.06, 0.007); cb.position.set(x - s * 0.006, yy + 0.04, zA - 0.022); cb.rotation.z = s * 0.35; G.add(cb); }
    // etiqueta arriba (nombre y rama) y el cable de entrada que baja al piso
    const nm = [z.nom, z.rama && 'rama ' + z.rama].filter(Boolean).join(' · '), et = new THREE.Mesh(new THREE.PlaneGeometry(0.05, 0.0125), etqPdu(nm)); et.rotation.y = Math.PI; et.position.set(x, y0 + L - 0.035, zA - 0.001); G.add(et);
    const ent = sombra(new THREE.Mesh(CUBO, M_FICHA)); ent.scale.set(0.012, Math.max(0.02, y0 - yb), 0.012); ent.position.set(x, yb + (y0 - yb) / 2, (zA + zB) / 2); G.add(ent); } }
export function rackDoc(g, p, D, ctx, o) { const { a, f, h, clase } = o, cap = D.cap, U = 0.04445, yTop = o.yTop, zf = f / 2 - (clase === 'abierto' ? f / 2 - 0.04 : 0.09), zb = clase === 'abierto' ? -0.04 : -f / 2 + 0.07;
  const acero = new THREE.MeshStandardMaterial({ color: '#2b3035', roughness: 0.45, metalness: 0.6 }), perfo = new THREE.MeshStandardMaterial({ color: '#3a4047', roughness: 0.45, metalness: 0.55 }), numerado = new THREE.MeshStandardMaterial({ color: '#ffffff', map: paranteTx(cap), roughness: 0.45, metalness: 0.5 });
  const caja = (x0, y0, z0, x1, y1, z1, m, en = g) => { const k = sombra(new THREE.Mesh(CUBO, m)); k.scale.set(Math.max(0.001, x1 - x0), Math.max(0.001, y1 - y0), Math.max(0.001, z1 - z0)); k.position.set((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2); en.add(k); return k; };
  // parantes de 19" (adelante y, si no es abierto, atrás) con sus agujeros y el número de cada U
  const xP = 0.4826 / 2, yb = yTop - cap * U;
  for (const z of clase === 'abierto' ? [zf] : [zf, zb]) for (const s of [-1, 1]) { const fr = z === zf ? numerado : perfo; caja(s * xP - (s > 0 ? 0.016 : 0), yb, z - 0.012, s * xP + (s > 0 ? 0 : 0.016), yTop, z, [perfo, perfo, perfo, perfo, fr, z === zb ? numerado : perfo]).userData.cerr = 'parante';
    caja(s * (xP - 0.016) - (s > 0 ? 0.03 : 0), yb, z - 0.03, s * (xP - 0.016) + (s > 0 ? 0 : 0.03), yTop, z - 0.012, acero).userData.cerr = 'parante'; }
  if (clase !== 'abierto' && D.pdu0 && D.pdu0.length) regletas0(g, D, caja, { a, f, xP, yb, yTop, zb });
  // los organizadores: los patch cords que van de una boca a otra pasan por sus aros (en mazo), si hay uno cerca
  const ORG = D.items.filter(it => it.eq && it.eq.fam === 'org').map(it => ({ y: yTop - (it.u - 1) * U - it.U * U / 2, z: (it.lado === 't' ? zb : zf), sg: it.lado === 't' ? -1 : 1 }));
  const AROS = [-0.176, -0.088, 0, 0.088, 0.176], cerca = x => AROS.reduce((m, v) => Math.abs(v - x) < Math.abs(m - x) ? v : m, AROS[0]);
  const guia = (sa, sb, A, B, n) => { if (!ORG.length || A.N.z * B.N.z <= 0) return null; const ym = (sa.y + sb.y) / 2, sg = Math.sign(A.N.z), O = ORG.filter(q => q.sg === sg).sort((q, r) => Math.abs(q.y - ym) - Math.abs(r.y - ym))[0];
    if (!O || Math.abs(O.y - ym) > Math.max(0.2, Math.abs(sa.y - sb.y) / 2 + 0.12)) return null; const j = ((n * 37) % 9 - 4) * 0.0016, zr = O.z + sg * (0.012 + Math.abs(j)), yr = O.y + j * 0.8, xa = cerca(sa.x), xb = cerca(sb.x);
    const P = [V(sa.x, sa.y + (O.y > sa.y ? 0.012 : -0.012), sa.z + sg * 0.035), V(xa, yr, zr)]; if (Math.abs(xa - xb) > 0.01) P.push(V((xa + xb) / 2, yr - 0.004, zr + sg * 0.004), V(xb, yr, zr)); P.push(V(sb.x, sb.y + (O.y > sb.y ? 0.012 : -0.012), sb.z + sg * 0.035)); return P; };
  // organizadores verticales a los dos costados (si entra): un aro cada 2 U, los cables que salen y los patch cords largos bajan por ahí
  const xV = xP + 0.024, hayV = a >= 0.55, M_V = new THREE.MeshStandardMaterial({ color: '#15171a', roughness: 0.6, metalness: 0.15 });
  if (hayV) for (const s of [-1, 1]) { const tira = caja(s * xP + (s > 0 ? 0 : -0.006), yb, zf - 0.03, s * xP + (s > 0 ? 0.006 : 0), yTop, zf - 0.012, M_V); tira.userData.cerr = 'parante';
    for (let k = 0; k < cap; k += 2) { const r = new THREE.Mesh(AROV, M_V); r.position.set(s * xV, yTop - (k + 1) * U, zf - 0.012); r.castShadow = true; r.userData.cerr = 'parante'; g.add(r); } }
  const canal = (x, sg) => (x < 0 ? -1 : 1) * xV, zC = zf + 0.002;
  const guiaV = (sa, sb, A, B, n) => { if (!hayV || A.N.z <= 0 || B.N.z <= 0 || Math.abs(sa.y - sb.y) < 0.16) return null; const xc = canal((sa.x + sb.x) / 2) + ((n * 13) % 7 - 3) * 0.0018, z = zC + ((n * 7) % 5 - 2) * 0.0016, su = sb.y > sa.y ? 1 : -1;
    return [V(sa.x + (xc - sa.x) * 0.35, sa.y - 0.01, sa.z + 0.03), V(xc, sa.y + su * 0.015, z), V(xc, sb.y - su * 0.015, z), V(sb.x + (xc - sb.x) * 0.35, sb.y - 0.01, sb.z + 0.03)]; };
  // ruta prolija de un patch cord por delante: sale al organizador horizontal más cercano, va por sus aros hasta el canal vertical, baja (o sube) por adentro del canal
  // y entra al organizador horizontal del otro equipo; nunca cruza derecho por delante de los equipos. Si los dos están junto al mismo organizador, va solo por ese.
  const ruta = (sa, sb, A, B, n) => { if (!hayV || A.N.z <= 0 || !B || B.N.z <= 0) return null; const OF = ORG.filter(q => q.sg > 0), cerc = y => OF.slice().sort((q, r) => Math.abs(q.y - y) - Math.abs(r.y - y))[0];
    let oa = cerc(sa.y), ob = cerc(sb.y); if (oa && Math.abs(oa.y - sa.y) > 0.16) oa = null; if (ob && Math.abs(ob.y - sb.y) > 0.16) ob = null;
    if (Math.abs(sa.y - sb.y) < 0.03 && !oa) return null; if (oa && ob && oa === ob) return guia(sa, sb, A, B, n);
    const j = ((n * 37) % 9 - 4) * 0.0016, xc = canal((sa.x + sb.x) / 2) + ((n * 13) % 7 - 3) * 0.0018, zc = zC + ((n * 7) % 5 - 2) * 0.0016, sx = Math.sign(xc);
    const tramo = (s, o, ida) => { if (!o) return [V(s.x + (xc - s.x) * 0.35, s.y - 0.008, s.z + 0.03), V(xc - sx * 0.01, s.y - 0.012, zc + 0.006)];
      const zr = o.z + (0.012 + Math.abs(j)), yr = o.y + j * 0.8, P = [V(s.x, s.y + (o.y > s.y ? 0.012 : -0.012), s.z + 0.035), V(cerca(s.x), yr, zr), V(sx * 0.2, yr, zr), V(xc - sx * 0.008, yr, zc + 0.004)]; return ida ? P : P.reverse(); };
    const ya = oa ? oa.y + j * 0.8 : sa.y - 0.012, yb2 = ob ? ob.y + j * 0.8 : sb.y - 0.012, su = Math.sign(yb2 - ya) || -1;
    return [...tramo(sa, oa, true), V(xc, ya + su * 0.012, zc), V(xc, yb2 - su * 0.012, zc), ...tramo(sb, ob, false)]; };
  const piezas = [], PT = new Map(), EQ = new Map(), EG = new Map();
  for (const it of D.items) { const y1 = yTop - (it.u - 1) * U, y0 = y1 - it.U * U + 0.0008, atras = it.lado === 't', comp = it.prof === 'completa', fondoEq = comp ? (zf - zb) - 0.01 : it.eq && ['ppc', 'ppf', 'org', 'tapa'].includes(it.eq.fam) ? (it.eq.fam === 'tapa' ? 0.02 : it.eq.fam === 'org' ? 0.03 : 0.11) : Math.min(0.42, (zf - zb) * 0.55);
    const zc = atras ? zb : zf, sgn = atras ? -1 : 1, hecho = frenteHecho(D, it, 482.6, (y1 - y0) * 1000), fr = hecho || matFrente(), la = matLado(), ore = matLado(), ge = new THREE.Group(); ge.userData.eqIid = it.iid; g.add(ge); EG.set(it.iid, ge);
    anotarBocas(PT, it, V(0, (y0 + y1) / 2, zc + sgn * 0.004), V(sgn, 0, 0), V(0, 1, 0), V(0, 0, sgn), 0.4826, y1 - y0);
    EQ.set(it.iid, { lado: V(0.225, (y0 + y1) / 2, zc - sgn * Math.min(0.12, fondoEq * 0.5)), R: V(1, 0, 0) });
    // panel con orejas (19") en el plano de los parantes y el cuerpo (44 cm) para adentro
    const pan = sombra(new THREE.Mesh(CUBO, [ore, ore, ore, ore, atras ? ore : fr, atras ? fr : ore])); pan.scale.set(0.4826, y1 - y0, 0.004); pan.position.set(0, (y0 + y1) / 2, zc + sgn * 0.002); ge.add(pan);
    if (!it.apo) { const tr = traseraHecha(D, it, 440, (y1 - y0) * 1000), cu = sombra(new THREE.Mesh(CUBO, tr ? [la, la, la, la, sgn > 0 ? la : tr, sgn > 0 ? tr : la] : la)); cu.scale.set(0.44, (y1 - y0) - 0.002, fondoEq); cu.position.set(0, (y0 + y1) / 2, zc - sgn * fondoEq / 2); ge.add(cu); }
    else { caja(-0.22, y0, zc - sgn * 0.35, 0.22, y0 + 0.004, zc, acero, ge); }   // bandeja fija
    detalles(ge, it, y0, y1, zc, sgn);
    pan.userData.eqDoc = { cid: D.cid, iid: it.iid, nom: it.nom, tipo: it.tipo, pp: !!it.pp, u: it.u, U: it.U, fam: it.eq ? it.eq.fam : '', marca: it.eq ? it.eq.marca : '', modelo: it.eq ? it.eq.modelo : '', info: it.info || null, sgn, comp, lugar: (it.U > 1 ? 'U' + (cap - it.u - it.U + 2) + ' a U' + (cap - it.u + 1) : 'U' + (cap - it.u + 1)) + (atras ? ' · atrás' : '') + (comp ? ' · rack completo' : ' · medio rack'), medida: '', mal: '' };
    piezas.push(pan); if (hecho) { la.color.set(cuerpoDe(it.eq)).multiplyScalar(0.8); ore.color.set(cuerpoDe(it.eq)); } else pintar(D, it.hoja || 0, it.r, [fr], [la, ore], !it.apo, ctx); }
  // cables: los que salen bajan por el costado izquierdo hasta el piso del rack; los de boca a boca pasan por el organizador más cercano
  cablear(g, D, PT, EQ, (sa, A) => { if (hayV && A.N.z > 0) { const jit = k => ((Math.sin(sa.x * 91.7 + sa.y * 47.3 + k * 13.1) * 43758.5453) % 1 + 1) % 1 - 0.5, xc = canal(sa.x) + jit(1) * 0.006, z = zC + jit(2) * 0.005; return [V(sa.x + (xc - sa.x) * 0.4, sa.y - 0.012, sa.z + 0.028), V(xc, sa.y - 0.03, z), V(xc, (sa.y + yb) / 2, z), V(xc, yb + 0.02, z), V(xc * 0.96, yb - 0.04, zf - 0.08)]; }
    return [V(-0.215, sa.y - 0.02, sa.z + A.N.z * 0.05), V(-0.228, (sa.y + yb) / 2, sa.z + A.N.z * 0.04), V(-0.232, yb - 0.02, sa.z)]; }, (sa, sb, A, B, n, pw) => { if (pw) { if (!hayV || A.N.z <= 0) return null; const xc = xV + ((n * 11) % 5 - 2) * 0.002, z = zC - 0.004 - ((n * 7) % 3) * 0.002;   // los de poder suben por el canal de la derecha y entran por el costado
    return [V(sa.x + (xc - sa.x) * 0.5, sa.y - 0.008, sa.z + 0.02), V(xc, sa.y, z), V(xc, sb.y, z), V(xc - 0.012, sb.y, Math.min(z - 0.05, sb.z + 0.08)), V(sb.x + 0.012, sb.y, sb.z + 0.01)]; }
    return ruta(sa, sb, A, B, n) || guia(sa, sb, A, B, n) || guiaV(sa, sb, A, B, n); });
  // cableado horizontal: de atrás de cada patchera sale un cable por boca hasta el costado de atrás, se juntan en una boa atada con abrojos y entra por el techo o por el piso (D.entrada)
  { const { b } = o, piso = D.entrada === 'piso', xs = -(xP - 0.03), zR = clase === 'abierto' ? zb - 0.04 : -f / 2 + 0.085, yE = piso ? (clase === 'pared' ? b - 0.05 : b - 0.08) : b + h + 0.18, M_UTP = new THREE.MeshStandardMaterial({ color: '#4f7cc4', roughness: 0.6 }), M_ABR = new THREE.MeshStandardMaterial({ color: '#111315', roughness: 0.9 });
    const tub = (P, r, m, seg = 24) => { const t = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(P, false, 'catmullrom', 0.4), seg, r, 7), m); t.castShadow = true; t.userData.cable = 1; t.userData.boa = 1; g.add(t); return t; };
    const llegan = []; let total = 0;
    for (const it of D.items) { const fam = it.eq && it.eq.fam; if (!['ppc', 'ppf'].includes(fam) || it.lado === 't') continue; const B = (it.eq.bocas || []).filter(q => q.hor); if (!B.length) continue;
      const y1 = yTop - (it.u - 1) * U, yc = y1 - it.U * U / 2, zBk = zf - 0.11 - 0.004, zJ = zBk - 0.05;
      if (fam === 'ppf') { tub([V(0, yc, zBk), V(-0.05, yc, zBk - 0.04), V(xs, yc, zJ), V(xs, yc, zR)], 0.0045, new THREE.MeshStandardMaterial({ color: '#1c1e21', roughness: 0.5 }), 20); llegan.push([yc, 0.0045]); total += 4; continue; }
      B.slice(0, 48).forEach((q, i) => { const e = PT.get(it.iid + ':' + q.pid); if (!e) return; const p0 = V(e.p.x, e.p.y, zBk), jy = ((i % 4) - 1.5) * 0.0028, jz = (Math.floor(i / 4) % 3 - 1) * 0.0028;
        tub([p0, V(p0.x, p0.y - 0.004, zBk - 0.02), V(p0.x + (xs - p0.x) * 0.55, yc + jy, zJ + 0.012 + jz), V(xs, yc + jy, zJ + jz)], 0.0024, M_UTP, 12); });
      const r = Math.min(0.022, 0.0032 * Math.sqrt(B.length) * 1.1); tub([V(xs, yc, zJ), V(xs, yc, (zJ + zR) / 2), V(xs, yc, zR)], r, M_UTP, 10); llegan.push([yc, r]); total += B.length; }
    if (llegan.length) { const ys = llegan.map(q => q[0]), lejos = piso ? Math.max(...ys) : Math.min(...ys), R = Math.min(0.03, 0.0032 * Math.sqrt(total) * 1.1);
      const P = [V(xs, lejos, zR), V(xs, (lejos + yE) / 2, zR), V(xs, piso ? b + 0.08 : b + h - 0.06, zR), V(xs * 0.92, yE, zR)]; tub(P, R, M_UTP, 32);
      // abrojos cada 20 cm sobre la boa vertical
      const y0 = Math.min(lejos, piso ? b + 0.1 : b + h - 0.1), y1 = Math.max(lejos, piso ? b + 0.1 : b + h - 0.1); for (let y = y0 + 0.08; y < y1; y += 0.2) { const ab = new THREE.Mesh(new THREE.TorusGeometry(R + 0.0015, 0.0035, 6, 18), M_ABR); ab.rotation.x = Math.PI / 2; ab.position.set(xs, y, zR); ab.userData.cable = 1; ab.userData.boa = 1; g.add(ab); } }
    // ranura con cepillo en el piso del rack (atrás), por donde entra el cableado cuando viene de abajo
    if (clase !== 'abierto') { const fl = clase === 'pared' ? b + 0.012 : b + 0.06, cep = new THREE.MeshStandardMaterial({ color: '#0c0d0f', roughness: 1 }); caja(xs - 0.06, fl, zR - 0.04, xs + 0.14, fl + 0.004, zR + 0.04, cep).userData.cerr = 'piso'; } }
  const raiz = g.parent || g; raiz.userData.eqDoc = piezas; raiz.userData.docCables = D.cables || []; raiz.userData.bocas = { PT, g }; raiz.userData.eqG = EG; raiz.userData.rackU = { cap, yTop, U, zf, zb }; raiz.userData.sinAplanar = true; return g; }
const dec = n => String(Math.round(n * 10) / 10).replace('.', ',');
