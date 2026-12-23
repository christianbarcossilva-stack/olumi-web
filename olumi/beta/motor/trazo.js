// Motor común (beta) · por dónde va una calle (23/12). Se dibuja con unos pocos puntos y quedaba quebrada, como un alambre doblado. Acá cada quiebre pasa a ser una curva que toca las dos rectas:
// la usan el dibujo (la calle, su cordón, sus líneas), lo que pregunta qué hay en un lugar y los camiones, así todos van por la misma.
// La curva se aparta del quiebre dibujado hasta sesenta centímetros (en una ruta, que va suelta por el campo, dos metros y medio). Una vuelta tan cerrada que no entra (el borde de adentro se plegaría) queda como está
export function eje(p) { const P = p.pts, n = P ? P.length : 0; if (n < 3) return P; const tope = p.tipo === 'ruta' ? 2.5 : 0.6, chico = (+p.ancho || 8) * 0.58, out = [P[0]];
  for (let i = 1; i < n - 1; i++) { const [a, b, c] = [P[i - 1], P[i], P[i + 1]], l1 = Math.hypot(b[0] - a[0], b[1] - a[1]), l2 = Math.hypot(c[0] - b[0], c[1] - b[1]); if (l1 < 0.5 || l2 < 0.5) { out.push(b); continue; }
    const ux = (b[0] - a[0]) / l1, uz = (b[1] - a[1]) / l1, vx = (c[0] - b[0]) / l2, vz = (c[1] - b[1]) / l2, cr = ux * vz - uz * vx, g = Math.atan2(Math.abs(cr), ux * vx + uz * vz), T = Math.min(tope / Math.tan(g / 4), l1 * 0.48, l2 * 0.48), R = T / Math.tan(g / 2); if (g < 0.02 || !(R > chico)) { out.push(b); continue; }
    const s = Math.sign(cr), x = b[0] - ux * T, z = b[1] - uz * T, m = Math.max(2, Math.ceil(g / 0.05)); for (let k = 0; k <= m; k++) { const t = g * k / m, d = R * Math.sin(t), e = R * (1 - Math.cos(t)) * s; out.push([x + ux * d - uz * e, z + uz * d + ux * e]); } }
  out.push(P[n - 1]); return out; }
