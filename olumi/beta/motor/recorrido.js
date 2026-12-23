// Motor común · el recorrido por adentro (23/12/2026). Elige solo desde dónde mirar cada ambiente, como un fotógrafo de inmuebles: parado donde se puede
// estar, con la mayor parte del ambiente y de sus muebles a la vista, y dando un paso corto mientras mira. Se calcula de a un ambiente, cuando le toca.
import { campo } from './campo.js?v=5d1ef50b';
const OJO = 1.58, LEJOS = 16, N = 72, TAU = Math.PI * 2, NO = /ba[ñn]o|ducha|vestuario|placard|ducto|\bwc\b|toilet/i, PRIMERO = /recep|hall|entrada|ingreso|lobby/i;
const dentro = (x, z, P) => { let d = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) if ((P[i][1] > z) !== (P[j][1] > z) && x < (P[j][0] - P[i][0]) * (z - P[i][1]) / (P[j][1] - P[i][1]) + P[i][0]) d = !d; return d; };
const m2 = P => Math.abs(P.reduce((a, p, i) => { const q = P[(i + 1) % P.length]; return a + p[0] * q[1] - q[0] * p[1]; }, 0)) / 2, medio = P => [0, 1].map(k => P.reduce((a, p) => a + p[k], 0) / P.length);
const aTramo = (x, z, s) => { const ex = s[2] - s[0], ez = s[3] - s[1], k = Math.max(0, Math.min(1, ((x - s[0]) * ex + (z - s[1]) * ez) / (ex * ex + ez * ez || 1))); return Math.hypot(x - s[0] - ex * k, z - s[1] - ez * k); };
const gira = (a, b) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));

// los ambientes que vale la pena mostrar, en el orden en que se caminan: la recepción primero y después siempre el de al lado
export function porDentro(M) { const { objs, E } = M, L = []; let hay = E.piezas.filter(p => p.t === 'recinto' && p.pts && p.pts.length > 2 && !p.oculta && !p._p && objs.has(p.id)).map(p => ({ p, a: m2(p.pts), y: objs.get(p.id).position.y, c: medio(p.pts) })).filter(q => q.a >= 5 && q.a < 2500);
  const lindos = hay.filter(q => !NO.test(q.p.nombre || '')); if (lindos.length) hay = lindos; if (hay.length > 10) hay = hay.sort((a, b) => b.a - a.a).slice(0, 10);
  let q = hay.find(q => PRIMERO.test(q.p.nombre || '')) || hay.sort((a, b) => b.a - a.a)[0]; while (q) { const n = q.a > 120 ? 3 : q.a > 40 ? 2 : 1; for (let i = 0; i < n; i++) L.push({ dentro: q, i }); hay = hay.filter(o => o !== q); const u = q; q = hay.sort((a, b) => Math.hypot(a.c[0] - u.c[0], a.c[1] - u.c[1], (a.y - u.y) * 9) - Math.hypot(b.c[0] - u.c[0], b.c[1] - u.c[1], (b.y - u.y) * 9))[0]; }
  return L; }

// la mejor vista de un ambiente. hechas: las que ya se mostraron de ese mismo ambiente; ancho: medio ángulo de lo que entra en la pantalla, de lado a lado
export function mejorVista(M, q, hechas, ancho) { const { objs, E, huella } = M, P = q.p.pts, W = [], C = [];
  // paredes y tabiques (también los de vidrio: por ahí se ve, pero no se pasa) y todo lo que ocupa lugar en el piso
  for (const p of E.piezas) { const g = objs.get(p.id); if (!g || Math.abs(g.position.y - q.y) > 1.2) continue; const { x, z } = g.position, r = g.rotation.y, c = Math.cos(r), s = Math.sin(r), SG = g.userData.segs;
    if (SG) { for (const t of SG) if (t[6] > 1 && t[5] < 1.5) W.push([x + t[0] * c + t[1] * s, z - t[0] * s + t[1] * c, x + t[2] * c + t[3] * s, z - t[2] * s + t[3] * c, t[4]]); continue; }
    if (p.pts || p.t === 'terreno') continue; const H = huella(g); if (H.vacia || H.y1 < 0.12 || H.y0 > 1.75) continue; const cx = x + H.cx * c + H.cz * s, cz = z - H.cx * s + H.cz * c; C.push({ cx, cz, hx: H.hx, hz: H.hz, c, s, v: H.hx * H.hz > 0.07 ? 1 : 0.3, en: dentro(cx, cz, P) }); }
  const libre = (x, z, m = 0.24) => dentro(x, z, P) && !W.some(t => aTramo(x, z, t) < t[4] + 0.38) && !C.some(o => { const dx = x - o.cx, dz = z - o.cz; return Math.abs(dx * o.c - dz * o.s) < o.hx + m && Math.abs(dx * o.s + dz * o.c) < o.hz + m; });
  const X = P.map(v => v[0]), Z = P.map(v => v[1]), paso = Math.max(0.45, Math.sqrt(q.a / 90)), D = Math.max(1, Math.round(ancho / TAU * N)); let mejor = null;
  for (const m of [0.24, 0.05]) { for (let x = Math.min(...X) + 0.5; x <= Math.max(...X) - 0.4; x += paso) for (let z = Math.min(...Z) + 0.5; z <= Math.max(...Z) - 0.4; z += paso) { if (!libre(x, z, m)) continue;
      const t = campo(M.tapan(x, z, LEJOS, q.y), { x, z, r: 0, h: OJO, ap: TAU, al: LEJOS }), V = new Float32Array(N), F = new Float32Array(N), K = u => (Math.round(u / TAU * N) % N + N) % N;
      for (let i = 0; i < t.length; i += 6) { const a = Math.abs((t[i + 2] - t[i]) * (t[i + 5] - t[i + 1]) - (t[i + 4] - t[i]) * (t[i + 3] - t[i + 1])) / 2; if (a < 1e-6) continue; const u = (t[i] + t[i + 2] + t[i + 4]) / 3, v = (t[i + 1] + t[i + 3] + t[i + 5]) / 3, k = K(Math.atan2(t[i + 2] + t[i + 4], t[i + 3] + t[i + 5])); V[k] += a * (dentro(x + u, z + v, P) ? 1 : 0.25); F[k] = Math.max(F[k], Math.hypot(t[i + 2], t[i + 3]), Math.hypot(t[i + 4], t[i + 5])); }
      for (let i = 0; i < N; i++) if (!F[i]) F[i] = Math.max(F[(i + 1) % N], F[(i + N - 1) % N]);
      for (const o of C) { const dx = o.cx - x, dz = o.cz - z, d = Math.hypot(dx, dz), k = K(Math.atan2(dx, dz)); if (d > 0.9 && d < 9 && d < F[k] + 0.6) V[k] += o.v * (o.en ? 0.9 : 0.25); }
      for (let k = 0; k < N; k += 2) { const a = k / N * TAU; if (hechas.some(h => gira(h.a, a) < 1 && Math.hypot(h.x - x, h.z - z) < 4.5)) continue; let s = 0, cerca = 99; for (let i = -D; i <= D; i++) { const j = (k + i + N) % N; s += V[j]; if (Math.abs(i) <= D / 2) cerca = Math.min(cerca, F[j]); } if (cerca < 1.6) s *= 0.5; if (!mejor || s > mejor.s) mejor = { s, x, z, a, f: F[k] }; } }
    if (mejor) break; }
  if (!mejor) return null; const { x, z, a, f } = mejor, sa = Math.sin(a), ca = Math.cos(a), da = (u, v) => [x + sa * u + ca * v, z + ca * u - sa * v], hasta = (u, v) => { let k = 0; while (k < 8 && libre(...da(u * (k + 1) / 8, v * (k + 1) / 8), 0.12)) k++; return k / 8; };
  // el paso: hacia adelante si hay lugar, si no de costado; la mirada queda clavada en el mismo punto y eso da el volumen
  const L = [[0.9, 0, f > 3.4 ? 1.25 : 0.5], [0, 0.75, 1], [0, -0.75, 1]].map(([u, v, w]) => { const k = hasta(u, v); return [u * k, v * k, k * w]; }).sort((p, q) => q[2] - p[2])[0], o2 = da(L[0], L[1]), dm = Math.max(1.6, Math.min(4.6, f * 0.62)), mira = [x + sa * dm, q.y + 1.16, z + ca * dm];
  return { x, z, a, ojo: [x, q.y + OJO, z], ojo2: [o2[0], q.y + OJO, o2[1]], mira }; }
