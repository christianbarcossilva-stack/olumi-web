// Motor común · guías al mover una pieza (lo que piden los foros de Planner 5D, Floorplanner y SketchUp: «medidas al acomodar» e «imanes que se vean»):
//   Medidas: mientras se lleva un mueble, un equipo o un rack salen hasta cuatro cotas, de cada cara a la pared o a lo que tiene enfrente (hasta 4 m).
//   Alineación: si el borde o el medio de lo que se lleva queda cerca del borde o el medio de otra pieza, se pega ahí (gana sobre la grilla) y se ve la línea.
//   Alt suelta todo (sin imán ni alineación), como siempre.
import { THREE } from './nucleo.js?v=60349feb';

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
      if (q.pts || !M.J.SOLIDO.has(q.t) || +q.y > 0.05 || Math.hypot((q.x || 0) - x0, (q.z || 0) - z0) > 14) continue; const k = caja(q); if (!k || k.H.y1 - k.H.y0 < 0.08) continue;   // lo que está apoyado arriba de otra cosa (un monitor) no cuenta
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
  // dibuja las cotas desde la posición donde quedó y las líneas de alineación
  function mostrar(D) { const P = D.p, k = caja(P); if (!k) return limpiar(); const G = prep(D), y = (motor.pisoY || 0) + 0.04, L = [], txt = []; const css = getComputedStyle(document.documentElement).getPropertyValue('--acc').trim() || '#0a7fa3';
    for (const [u, h, w, s] of [[k.ax, k.H.hx, k.H.hz, k.az], [k.az, k.H.hz, k.H.hx, k.ax]]) for (const sg of [1, -1]) { const ux = u[0] * sg, uz = u[1] * sg; let best = null;
      for (const f of [-0.9, 0, 0.9]) { const px = k.cx + ux * h + s[0] * w * f, pz = k.cz + uz * h + s[1] * w * f; for (const [a, b, g] of G.T) { const t = corte(px, pz, ux, uz, a, b); if (t != null && t - g < LEJOS && (!best || t - g < best.t)) best = { t: t - g, px, pz }; } }
      if (best && best.t > 0.015) { const qx = best.px + ux * best.t, qz = best.pz + uz * best.t, nx = -uz * 0.08, nz = ux * 0.08; L.push(best.px, y, best.pz, qx, y, qz, qx + nx, y, qz + nz, qx - nx, y, qz - nz); txt.push([fmt(best.t), (best.px + qx) / 2, (best.pz + qz) / 2]); } }
    for (const [eje, v, q] of rot) { const a = eje ? [Math.min(k.cx, q.cx) - 0.6, Math.max(k.cx, q.cx) + 0.6] : [Math.min(k.cz, q.cz) - 0.6, Math.max(k.cz, q.cz) + 0.6];
      if (eje) L.push(a[0], y, v, a[1], y, v); else L.push(v, y, a[0], v, y, a[1]); }
    raya.geometry.dispose(); raya.geometry = new THREE.BufferGeometry(); raya.geometry.setAttribute('position', new THREE.Float32BufferAttribute(L, 3)); raya.material.color.set(css); raya.visible = L.length > 0;
    lab = txt.map(([t, x, z], i) => { const el = etiqueta(i); el.textContent = t; el.hidden = false; return [el, new THREE.Vector3(x, y, z)]; }); for (let i = txt.length; i < pool.length; i++) pool[i].hidden = true; motor.dirty = true; }
  function limpiar() { rot.length = 0; if (!raya.visible && !lab.length) return; raya.visible = false; lab = []; pool.forEach(el => el.hidden = true); motor.dirty = true; }
  return { alinear, mostrar, limpiar };
}
