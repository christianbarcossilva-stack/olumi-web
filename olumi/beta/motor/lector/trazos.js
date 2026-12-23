// Lector de planos · de trazos sueltos a líneas útiles: qué es cada capa, metros, arcos hechos de rayitas, rayados, cuadriculados, rayas cortadas y líneas unidas. Puro.
import { RAD, hip, med, lim, area, vuelta, unir, tapa, circulo, cuadros, caja } from './geo.js?v=60349feb';
import { rolCapa, rolBloque, MUEBLES, EQUIPOS } from './nombres.js?v=60349feb';

// el papel de cada trazo: el del bloque que lo trae (el de más adentro que diga algo) o el de su capa
export function papeles(O) { for (const c of O.capas) c.rol = rolCapa(c.n); for (const b of O.I) b.rol = rolBloque(b.n); for (const b of O.I) { let q = b; b.rolT = null; while (q) { if (q.rol) { b.rolT = q.rol; b.raiz = q; } q = q.b != null ? O.I[q.b] : null; } if (!b.raiz) b.raiz = b; }
  const de = q => q.cota ? 'cota' : (q.b != null && O.I[q.b] && O.I[q.b].rolT) || (O.capas[q.c] && O.capas[q.c].rol) || null; O.ov = O.ov || []; for (const L of [O.L, O.A, O.F, O.T, O.ov]) for (const q of L) q.rol = de(q); for (const b of O.I) b.rolC = O.capas[b.c] && O.capas[b.c].rol; }

// todo a metros, con el (0, 0) en el centro del dibujo
export function aMetros(O, k, ox, oy) { for (const l of O.L) { l.x1 = (l.x1 - ox) * k; l.y1 = (l.y1 - oy) * k; l.x2 = (l.x2 - ox) * k; l.y2 = (l.y2 - oy) * k; if (l.an) l.an *= k; } for (const a of O.A) { a.x = (a.x - ox) * k; a.y = (a.y - oy) * k; a.r *= k; } for (const f of O.F) for (const c of f.C) for (const p of c) { p[0] = (p[0] - ox) * k; p[1] = (p[1] - oy) * k; }
  for (const t of O.T) { t.x = (t.x - ox) * k; t.y = (t.y - oy) * k; t.h *= k; t.w *= k; } for (const b of O.I) { b.x = (b.x - ox) * k; b.y = (b.y - oy) * k; } for (const v of O.ov) { v.x = (v.x - ox) * k; v.y = (v.y - oy) * k; v.rx *= k; v.ry *= k; } for (const d of O.D) { d.a = [(d.a[0] - ox) * k, (d.a[1] - oy) * k]; d.b = [(d.b[0] - ox) * k, (d.b[1] - oy) * k]; } O.k = k; O.ox = ox; O.oy = oy; }

// arcos que el PDF trae como rayitas seguidas: se vuelven a armar. eps: cuánto se pueden separar las puntas; rmin: el radio más chico que interesa
export function rehacerArcos(O, eps, rmin) { const L = O.L, fuera = new Uint8Array(L.length), n = L.length; let i = 0;
  const seg = q => { const a = L[q]; return hip(a.x2 - a.x1, a.y2 - a.y1); };
  while (i < n) { let j = i; while (j + 1 < n && L[j + 1].c === L[i].c && L[j + 1].col === L[i].col && Math.abs(L[j].x2 - L[j + 1].x1) < eps && Math.abs(L[j].y2 - L[j + 1].y1) < eps) j++;
    if (j - i >= 3) { let a = i; while (a < j) { let b = a, s = 0; const g0 = q => Math.atan2(L[q].y2 - L[q].y1, L[q].x2 - L[q].x1); while (b < j) { let d = g0(b + 1) - g0(b); while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; if (Math.abs(d) < 0.6 * RAD || Math.abs(d) > 38 * RAD || (s && Math.sign(d) !== s) || Math.max(seg(b + 1), seg(b)) > 2.6 * Math.min(seg(b + 1), seg(b)) && b > a && b + 1 < j) break; s = Math.sign(d); b++; }
        if (b - a >= 3) { const P = [[L[a].x1, L[a].y1]]; for (let q = a; q <= b; q++) P.push([L[q].x2, L[q].y2]); const c = circulo(P); if (c && c.r > rmin && c.e < Math.max(eps * 2, 0.02 * c.r)) { const A0 = Math.atan2(P[0][1] - c.y, P[0][0] - c.x) / RAD; let d = 0, u = A0; for (const p of P.slice(1)) { const v = Math.atan2(p[1] - c.y, p[0] - c.x) / RAD; let w = v - u; while (w > 180) w -= 360; while (w < -180) w += 360; d += w; u = v; } if (Math.abs(d) >= 25) { const { x1, y1, x2, y2, ...s2 } = L[a]; O.A.push({ ...s2, x: c.x, y: c.y, r: c.r, a0: d > 0 ? A0 : A0 + d, d: Math.min(360, Math.abs(d)) }); for (let q = a; q <= b; q++) fuera[q] = 1; } } }
        a = Math.max(b, a + 1); } }
    i = j + 1; }
  O.L = L.filter((_, q) => !fuera[q]); }

// la letra dibujada con líneas (SHX): lo que cae entero adentro del recuadro de su texto no es dibujo
export function sacarLetra(O) { const T = O.T.filter(t => t.shx); if (!T.length) return; const Q = cuadros(1), B = t => { const c = Math.abs(Math.cos(t.r * RAD)), s = Math.abs(Math.sin(t.r * RAD)), w = (t.w * c + t.h * s) / 2 * 1.12 + t.h * 0.3, h = (t.w * s + t.h * c) / 2 * 1.12 + t.h * 0.3; return [t.x - w, t.y - h, t.x + w, t.y + h]; }; for (const t of T) { t.B = B(t); Q.pone(t.B, t); }
  const en = (x0, y0, x1, y1) => { for (const t of Q.en([x0, y0, x0, y0])) { const b = t.B; if (x0 >= b[0] && x1 >= b[0] && x0 <= b[2] && x1 <= b[2] && y0 >= b[1] && y1 >= b[1] && y0 <= b[3] && y1 <= b[3] && hip(x1 - x0, y1 - y0) < t.h * 2.2) return true; } return false; };
  O.L = O.L.filter(l => !en(l.x1, l.y1, l.x2, l.y2)); O.A = O.A.filter(a => !(a.r < 0.4 && en(a.x - a.r, a.y - a.r, a.x + a.r, a.y + a.r))); }

// ---------- líneas unidas, por dirección ----------
// Cada haz es un grupo de rectas paralelas: { th, ux, uy, nx, ny, R }. Cada recta: o (corrimiento), a y b (desde y hasta, sobre la dirección), e (estilo), ll (de qué lado es macizo: 1 hacia +n, −1 hacia −n)…
export function haces(O) { const S = [], est = new Map(), E = [];
  const estilo = l => { const k = l.c + '|' + l.col + '|' + Math.round((l.g || 0) / 4) + '|' + (l.lt || 0) + '|' + (l.rol || ''); let i = est.get(k); if (i == null) { est.set(k, i = E.length); E.push({ c: l.c, col: l.col, g: l.g, lt: l.lt || 0, rol: l.rol, largo: 0 }); } return i; };
  const pone = (x1, y1, x2, y2, l, x) => { const dx = x2 - x1, dy = y2 - y1, len = hip(dx, dy); if (len < 0.004) return; let th = Math.atan2(dy, dx) / RAD, inv = false; if (th < 0) { th += 180; inv = true; } if (th >= 179.9) { th -= 180; inv = !inv; } S.push({ x1: inv ? x2 : x1, y1: inv ? y2 : y1, x2: inv ? x1 : x2, y2: inv ? y1 : y2, th, len, e: estilo(l), c: l.c, rol: l.rol, g: l.g || 0, lt: l.lt || 0, an: l.an || 0, b: l.b, cur: l.cur, ll: x ? (inv ? -x : x) : 0 }); };
  for (const l of O.L) if (!l.cur) pone(l.x1, l.y1, l.x2, l.y2, l, 0);
  // de los rellenos y rayados finitos (paredes pintadas), su contorno, que además dice de qué lado está lo macizo
  for (const f of O.F) { let A = 0, V = 0; for (const c of f.C) { A += area(c); V += vuelta(c); } A = 0; for (const c of f.C) A = Math.max(A, Math.abs(area(c))); const hoyos = f.C.reduce((s, c) => s + Math.abs(area(c)), 0) - A; f.A = Math.max(0, A - hoyos); f.fino = V > 0 ? 2 * f.A / V : 9; f.B = caja(f.C.flat()); if (f.fino > 0.6 || f.fino < 0.02 || f.rol === 'mueble' || f.rol === 'cota' || f.rol === 'texto') continue; f.pared = 1;
    f.C.forEach((c, i) => { const ext = Math.abs(area(c)) >= A - 1e-9, s = Math.sign(area(c)) * (ext ? 1 : -1); for (let q = 0; q < c.length; q++) { const p = c[q], r = c[(q + 1) % c.length]; pone(p[0], p[1], r[0], r[1], { ...f, g: f.g, lt: 0 }, s); } }); }
  // direcciones: las líneas largas mandan y las cortitas se suman a la más parecida
  const lar = S.filter(s => s.len >= 0.12).sort((a, b) => a.th - b.th), H = []; for (const s of lar) { const u = H[H.length - 1]; if (u && s.th - u.fin < 0.3) { u.fin = s.th; u.S.push(s); } else H.push({ ini: s.th, fin: s.th, S: [s] }); }
  if (H.length > 1 && H[0].ini + 180 - H[H.length - 1].fin < 0.3) { const u = H.pop(); for (const s of u.S) { s.th -= 180; s.ll = -s.ll; [s.x1, s.y1, s.x2, s.y2] = [s.x2, s.y2, s.x1, s.y1]; H[0].S.push(s); } }
  for (const h of H) { let w = 0, t = 0; for (const s of h.S) { const p = s.len * s.len; w += p; t += s.th * p; } h.th = t / w; }
  for (const s of S) if (s.len < 0.12) { let m = null, md = 2.5; for (const h of H) { let d = Math.abs(s.th - h.th); d = Math.min(d, 180 - d); if (d < md) { md = d; m = h; } } if (m) { if (Math.abs(s.th - m.th) > 90) { s.ll = -s.ll; [s.x1, s.y1, s.x2, s.y2] = [s.x2, s.y2, s.x1, s.y1]; } m.S.push(s); } }
  const out = []; for (const h of H) { const t = h.th * RAD, ux = Math.cos(t), uy = Math.sin(t), nx = -uy, ny = ux; for (const s of h.S) { const o1 = s.x1 * nx + s.y1 * ny, o2 = s.x2 * nx + s.y2 * ny; s.o = (o1 + o2) / 2; s.a = s.x1 * ux + s.y1 * uy; s.b = s.x2 * ux + s.y2 * uy; if (s.a > s.b) [s.a, s.b] = [s.b, s.a]; }
    // juntar lo que sigue en la misma recta: del mismo estilo, tocándose o encimado
    const P = new Map(); for (const s of h.S) { const k = s.e + '|' + s.ll + '|' + (s.b != null && MUEBLES.has((O.I[s.b] || {}).rolT) ? s.b : ''); if (P.has(k)) P.get(k).push(s); else P.set(k, [s]); } const R = [];
    for (const L of P.values()) { L.sort((x, y) => x.o - y.o); const ab = []; for (const s of L) { let g = null; for (let i = ab.length - 1; i >= 0 && s.o - ab[i].o < 0.004; i--) { g = ab[i]; break; } if (g) g.L.push(s); else ab.push({ o: s.o, L: [s] }); }
      for (const g of ab) { g.L.sort((x, y) => x.a - y.a); let u = null; for (const s of g.L) { if (u && s.a <= u.b + 0.005) { if (s.b > u.b) u.b = s.b; u.oo += s.o * s.len; u.ll2 += s.len; u.n++; u.an = Math.max(u.an, s.an); } else { u = { o: s.o, oo: s.o * s.len, ll2: s.len, a: s.a, b: s.b, e: s.e, c: s.c, rol: s.rol, g: s.g, lt: s.lt, an: s.an, bl: s.b, ll: s.ll, n: 1 }; R.push(u); } } } }
    for (const r of R) { r.o = r.oo / r.ll2; E[r.e].largo += r.b - r.a; } R.sort((x, y) => x.o - y.o); out.push({ th: h.th, ux, uy, nx, ny, R }); }
  O.E = E; return out; }

// ---------- lo que se repite parejo no es pared: rayados, cerámicas, deck, escalones; y las rayas de trazos cortos ----------
export function tramas(H, O) { const E = O.E, rayas = [], pel = [];
  for (const h of H) { const porE = new Map(); for (const r of h.R) { if (porE.has(r.e)) porE.get(r.e).push(r); else porE.set(r.e, [r]); }
    for (const L of porE.values()) { // rayas: trazos cortos en la misma recta con huecos parejos
      let i = 0; while (i < L.length) { let j = i; while (j + 1 < L.length && L[j + 1].o - L[i].o < 0.004) j++; if (j - i >= 4) { const g = L.slice(i, j + 1).filter(r => !r.ll).sort((a, b) => a.a - b.a); let k = 0; while (k < g.length) { let q = k; const hu = []; while (q + 1 < g.length && g[q + 1].a - g[q].b < 0.3 && Math.min(g[q].b - g[q].a, g[q + 1].b - g[q + 1].a) < 0.62) { hu.push(g[q + 1].a - g[q].b); q++; } const m = med(hu); if (hu.length >= 4 && m > 0.012 && hu.filter(x => Math.abs(x - m) < Math.max(0.012, 0.3 * m)).length >= 0.6 * hu.length) { const lar = g.slice(k, q + 1).map(r => r.b - r.a); for (let z = k; z <= q; z++) g[z].raya = 1; rayas.push({ h, o: g[k].o, a: g[k].a, b: g[q].b, c: g[k].c, eje: Math.max(...lar) > 4 * Math.min(...lar) }); } k = q + 1; } } i = j + 1; }
      // parejas: rectas de largo parecido, una atrás de la otra a la misma distancia
      const M = L.filter(r => !r.raya && r.b - r.a > 0.02); if (M.length < 5) continue; const usa = new Set();
      for (let s = 0; s < M.length; s++) { if (usa.has(M[s])) continue; const ini = M[s], cad = [ini]; let paso = 0, ult = ini; for (let k = s + 1; k < M.length; k++) { const r = M[k], d = r.o - ult.o; if (d < 0.012) continue; if (d > 0.68 || (paso && d > paso * 1.06 + 0.003)) break; const so = Math.min(r.b, ult.b) - Math.max(r.a, ult.a), lm = Math.min(r.b - r.a, ult.b - ult.a), lM = Math.max(r.b - r.a, ult.b - ult.a); if (so < 0.72 * lm || (paso && lm < 0.4 * lM) || (!paso && lm < 0.75 * lM)) continue; if (!paso) paso = d; else if (Math.abs(d - paso) > Math.max(0.003, 0.05 * paso)) continue; cad.push(r); ult = r; }
        if (cad.length >= (paso < 0.13 ? 6 : 5)) { const lar = med(cad.map(r => r.b - r.a)), rec = med(cad.map(r => (r.a + r.b) / 2)); for (const r of cad) usa.add(r); const T = { h, L: cad, paso, largo: lar, medio: rec, o0: cad[0].o, o1: ult.o, tipo: '' }; T.tipo = paso >= 0.2 && paso <= 0.36 && lar >= 0.6 && lar <= 3.2 && cad.length <= 26 ? 'escalon' : 'trama'; pel.push(T); } }
      // rayado oblicuo cortito (el de las paredes): muchos trazos cortos del mismo estilo a distancias iguales, aunque no estén enfrentados
      const C = M.filter(r => r.b - r.a < 0.75 && !usa.has(r)); if (C.length >= 14) { const D = []; for (let k = 1; k < C.length; k++) { const d = C[k].o - C[k - 1].o; if (d > 0.012 && d < 0.2) D.push(d); } const m = med(D), par = D.filter(d => Math.abs(d - m) < 0.12 * m || Math.abs(d - 2 * m) < 0.12 * m).length; const ob = Math.min(...[0, 90, 180].map(g => Math.abs(h.th - g))); if (D.length >= 8 && par > 0.6 * D.length && (ob > 12 || C.length > 40 && m < 0.1)) for (const r of C) r.trama = 2; } } }
  // una trama con otra cruzada encima es un piso de cerámicas, no una escalera
  for (const T of pel) if (T.tipo === 'escalon') { const c = [T.h.ux * T.medio + T.h.nx * (T.o0 + T.o1) / 2, T.h.uy * T.medio + T.h.ny * (T.o0 + T.o1) / 2]; if (pel.some(U => U !== T && Math.abs(U.h.ux * T.h.ux + U.h.uy * T.h.uy) < 0.2 && Math.abs(c[0] * U.h.nx + c[1] * U.h.ny - (U.o0 + U.o1) / 2) < (U.o1 - U.o0) / 2 + 0.3 && Math.abs(c[0] * U.h.ux + c[1] * U.h.uy - U.medio) < U.largo / 2 + 0.3)) T.tipo = 'trama'; }
  for (const T of pel) for (const r of T.L) r.trama = 1; return { rayas, pel }; }
