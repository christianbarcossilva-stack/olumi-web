// Motor común · guías al mover una pieza (lo que piden los foros de Planner 5D, Floorplanner y SketchUp: «medidas al acomodar» e «imanes que se vean»):
//   Medidas: mientras se lleva un mueble, un equipo o un rack salen hasta cuatro cotas, de cada cara a la pared o a lo que tiene enfrente (hasta 4 m).
//   Alineación: si el borde o el medio de lo que se lleva queda cerca del borde o el medio de otra pieza, se pega ahí (gana sobre la grilla) y se ve la línea.
//   Alt suelta todo (sin imán ni alineación), como siempre.
import { THREE } from './nucleo.js?v=d6d79ba2';

const LEJOS = 4, fmt = d => d < 0.995 ? Math.round(d * 100) + ' cm' : (Math.round(d * 100) / 100).toLocaleString('es-UY', { maximumFractionDigits: 2 }) + ' m';
const grosor = t => t === 'vidrio' ? 0.07 : t === 'cortina' ? 0.1 : t === 'reja' ? 0.05 : 0.15;
// dónde corta un rayo (p, dirección u) a un tramo a-b; null si no lo corta
function corte(px, pz, ux, uz, a, b) { const ex = b[0] - a[0], ez = b[1] - a[1], den = ux * ez - uz * ex; if (Math.abs(den) < 1e-9) return null;
  const wx = a[0] - px, wz = a[1] - pz, t = (wx * ez - wz * ex) / den, s = (wx * uz - wz * ux) / den; return t > 0.005 && s >= 0 && s <= 1 ? t : null; }

export function guias(M) {
  const { motor, objs } = M, raya = new THREE.LineSegments(new THREE.BufferGeometry(), new THREE.LineBasicMaterial({ depthTest: false, transparent: true, toneMapped: false }));
  raya.renderOrder = 12; raya.frustumCulled = false; raya.visible = false; motor.scene.add(raya);
  const rot = [], pool = []; let lab = [];
  // las cotas son textos sobre la escena; se ubican después de cada cuadro
  motor.despues.push(() => { if (!raya.visible) return; lab.forEach(([el, v]) => { const s = motor.aPantalla(v); el.style.transform = `translate(${s.x.toFixed(1)}px,${s.y.toFixed(1)}px) translate(-50%,-50%)`; el.hidden = s.z > 1; }); });
  const etiqueta = i => pool[i] || (pool[i] = Object.assign(document.body.appendChild(document.createElement('div')), { className: 'mguia vidrio', hidden: true }));
  // la caja de una pieza en el piso: centro, medias medidas en sus ejes y los ejes en el mundo
  function caja(q) { const g = objs.get(q.id); if (!g || !M.J) return null; const H = M.J.huella(g); if (H.vacia) return null; const r = g.rotation.y, c = Math.cos(r), s = Math.sin(r);
    const ox = H.cx * c + H.cz * s, oz = -H.cx * s + H.cz * c; return { H, ox, oz, ax: [c, -s], az: [s, c], cx: (q.x || 0) + ox, cz: (q.z || 0) + oz, recto: Math.abs(Math.sin(2 * r)) < 1e-3, gira: Math.abs(s) > 0.7 }; }
  const esquinas = k => [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, j]) => [k.cx + k.ax[0] * k.H.hx * i + k.az[0] * k.H.hz * j, k.cz + k.ax[1] * k.H.hx * i + k.az[1] * k.H.hz * j]);
  // lo que no se mueve se junta una vez por arrastre: tramos de pared (corridos medio grosor, a la cara) y cajas de las piezas cercanas
  function prep(D) { if (D._gu) return D._gu; const p = D.p, n = M.nivelDe(p), lleva = new Set([p, ...D.con.map(c => c.q)]), x0 = D.orig[0], z0 = D.orig[1], T = [], C = [];
    for (const q of M.E.piezas) { if (lleva.has(q) || q._p || q._vivo || M.nivelDe(q) !== n) continue; const g = objs.get(q.id); if (!g || !g.visible) continue;
      if (M.CON.esMuro(q)) { for (const [a, b, i] of M.CON.lados(q)) { const tp = ((q.lados || {})[i] || {}).tipo || q.tipo; if (tp === 'sin') continue; T.push([a, b, (q.grosor || grosor(tp)) / 2]); } continue; }
      if (D.muros || q.pts || !M.J.SOLIDO.has(q.t) || +q.y > 0.05 || Math.hypot((q.x || 0) - x0, (q.z || 0) - z0) > 14) continue; const k = caja(q); if (!k || k.H.y1 - k.H.y0 < 0.08) continue;   // lo que está apoyado arriba de otra cosa (un monitor) no cuenta
      const e = esquinas(k); for (let i = 0; i < 4; i++) T.push([e[i], e[(i + 1) % 4], 0]); C.push(k); }
    return D._gu = { T, C }; }
  // alinear: devuelve la posición pegada al borde o al medio de otra pieza (por eje), o null en ese eje
  function alinear(D, x, z) { rot.length = 0; const P = D.p, k0 = objs.get(P.id) && caja(P); if (!k0 || !k0.recto) return [null, null]; const G = prep(D), tol = Math.max(0.06, motor.C.d * 0.006);
    const ox = k0.ox, oz = k0.oz, ex = k0.gira ? k0.H.hz : k0.H.hx, ez = k0.gira ? k0.H.hx : k0.H.hz, out = [null, null];
    for (const [eje, c, e, o] of [[0, x + ox, ex, ox], [1, z + oz, ez, oz]]) { let mejor = null;
      for (const k of G.C) { if (!k.recto) continue; const kx = k.gira ? k.H.hz : k.H.hx, kz = k.gira ? k.H.hx : k.H.hz, kc = eje ? k.cz : k.cx, ke = eje ? kz : kx, lejos = Math.abs(eje ? k.cx - (x + ox) : k.cz - (z + oz));
        if (lejos > 8) continue; for (const a of [-1, 0, 1]) for (const b of [-1, 0, 1]) { if (a !== b && (a === 0 || b === 0)) continue; const d = kc + b * ke - (c + a * e); if (Math.abs(d) < tol && (!mejor || Math.abs(d) < Math.abs(mejor.d) - 1e-4 || (Math.abs(Math.abs(d) - Math.abs(mejor.d)) < 1e-4 && lejos < mejor.lejos))) mejor = { d, v: kc + b * ke, k, lejos }; } }
      if (mejor) { out[eje] = Math.round((c + mejor.d - o) * 1000) / 1000; rot.push([eje, mejor.v, mejor.k]); } }
    return out; }
  // las cuatro distancias de una pieza quieta a lo que tiene enfrente (las muestra y las deja escribir manijas.js): { t: metros, p y q: de dónde a dónde, u: para qué lado }
  const cuatro = (k, G) => { const out = []; for (const [u, h, w, s] of [[k.ax, k.H.hx, k.H.hz, k.az], [k.az, k.H.hz, k.H.hx, k.ax]]) for (const sg of [1, -1]) { const ux = u[0] * sg, uz = u[1] * sg; let b0 = null; for (const f of [-0.9, 0, 0.9]) { const px = k.cx + ux * h + s[0] * w * f, pz = k.cz + uz * h + s[1] * w * f; for (const [a, b, g] of G.T) { const t = corte(px, pz, ux, uz, a, b); if (t != null && t - g < LEJOS && (!b0 || t - g < b0.t)) b0 = { t: t - g, p: [px, pz], u: [ux, uz] }; } } if (b0 && b0.t > -0.02) out.push({ ...b0, t: Math.max(0, b0.t), q: [b0.p[0] + ux * b0.t, b0.p[1] + uz * b0.t], eje: u === k.ax ? 0 : 1 }); } return out; };
  function medidas(q) { const k = caja(q); return k ? cuatro(k, prep({ p: q, con: [], orig: [q.x || 0, q.z || 0], muros: +(q.y ?? 0) > 1.6 })) : []; }   // lo que va en alto (una cámara, un Wi-Fi) se mide solo a las paredes
  // lo mismo para una pared suelta de un solo tramo: hasta lo que tiene a cada lado
  function medidasPared(p) { const [a, b] = p.pts, l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, n = [-(b[1] - a[1]) / l, (b[0] - a[0]) / l], G = prep({ p, con: [], orig: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2] }), g0 = (+p.grosor || grosor(p.tipo)) / 2, out = []; for (const sg of [1, -1]) { const u = [n[0] * sg, n[1] * sg]; let m = null; for (const f of [0.5, 0.25, 0.75]) { const px = a[0] + (b[0] - a[0]) * f + u[0] * g0, pz = a[1] + (b[1] - a[1]) * f + u[1] * g0; for (const [c, d, g] of G.T) { const t = corte(px, pz, u[0], u[1], c, d); if (t != null && t - g < 12 && (!m || t - g < m.t - 1e-6)) m = { t: t - g, p: [px, pz], u }; } if (m) break; } if (m && m.t > 0.02) out.push({ ...m, q: [m.p[0] + u[0] * m.t, m.p[1] + u[1] * m.t] }); } return out; }
  // dibuja las cotas desde la posición donde quedó y las líneas de alineación
  function mostrar(D) { const P = D.p, k = caja(P); if (!k) return limpiar(); const G = prep(D), y = (motor.pisoY || 0) + 0.04, L = [], txt = []; const css = getComputedStyle(document.documentElement).getPropertyValue('--acc').trim() || '#0a7fa3';
    for (const [u, h, w, s] of [[k.ax, k.H.hx, k.H.hz, k.az], [k.az, k.H.hz, k.H.hx, k.ax]]) for (const sg of [1, -1]) { const ux = u[0] * sg, uz = u[1] * sg; let best = null;
      for (const f of [-0.9, 0, 0.9]) { const px = k.cx + ux * h + s[0] * w * f, pz = k.cz + uz * h + s[1] * w * f; for (const [a, b, g] of G.T) { const t = corte(px, pz, ux, uz, a, b); if (t != null && t - g < LEJOS && (!best || t - g < best.t)) best = { t: t - g, px, pz }; } }
      if (best && best.t > 0.015) { const qx = best.px + ux * best.t, qz = best.pz + uz * best.t, nx = -uz * 0.08, nz = ux * 0.08; L.push(best.px, y, best.pz, qx, y, qz, qx + nx, y, qz + nz, qx - nx, y, qz - nz); txt.push([fmt(best.t), (best.px + qx) / 2, (best.pz + qz) / 2]); } }
    for (const [eje, v, q] of rot) { const a = eje ? [Math.min(k.cx, q.cx) - 0.6, Math.max(k.cx, q.cx) + 0.6] : [Math.min(k.cz, q.cz) - 0.6, Math.max(k.cz, q.cz) + 0.6];
      if (eje) L.push(a[0], y, v, a[1], y, v); else L.push(v, y, a[0], v, y, a[1]); }
    raya.geometry.dispose(); raya.geometry = new THREE.BufferGeometry(); raya.geometry.setAttribute('position', new THREE.Float32BufferAttribute(L, 3)); raya.material.color.set(css); raya.visible = L.length > 0;
    lab = txt.map(([t, x, z], i) => { const el = etiqueta(i); el.textContent = t; el.hidden = false; return [el, new THREE.Vector3(x, y, z)]; }); for (let i = txt.length; i < pool.length; i++) pool[i].hidden = true; motor.dirty = true; }
  // el dibujo de los materiales (ladrillo, baldosas, tablas) va con la pieza mientras se la lleva o se la gira; al soltarla vuelve a calzar con lo de al lado
  const LLEVA = [0, 1].map(() => ({ value: new THREE.Vector3() })), MEL = [new Map(), new Map()], VEST = new Set();
  function llevar(q, dx, dy, dz) { const g = objs.get(q.id), k = dy ? 1 : 0; if (!g) return; LLEVA[k].value.set(dx, dy, dz); if (g.userData._lle === k) return; g.userData._lle = k; VEST.add(g); g.traverse(m => { const f = m.isMesh && !Array.isArray(m.material) && m.material.userData.lleva; if (!f) return; const b = m.userData.deObra || m.material; if (!MEL[k].has(b)) MEL[k].set(b, f(LLEVA[k])); m.userData.deObra = b; m.material = MEL[k].get(b); }); }
  // un giro de a radianes alrededor de (cx, cz): lo que se corre el dibujo para que gire con la pieza
  const girado = (q, cx, cz, a) => { const c = Math.cos(a), s = Math.sin(a); llevar(q, cx - (cx * c + cz * s), 0, cz - (-cx * s + cz * c)); };
  function soltarDibujo() { for (const g of VEST) { delete g.userData._lle; g.traverse(m => { if (m.userData.deObra) { m.material = m.userData.deObra; delete m.userData.deObra; } }); } if (VEST.size) motor.dirty = true; VEST.clear(); for (const v of LLEVA) v.value.set(0, 0, 0); }
  function limpiar() { rot.length = 0; soltarDibujo(); if (!raya.visible && !lab.length) return; raya.visible = false; lab = []; pool.forEach(el => el.hidden = true); motor.dirty = true; }
  return { alinear, mostrar, limpiar, llevar, girado, medidas, medidasPared };
}
