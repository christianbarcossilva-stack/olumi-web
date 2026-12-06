// Código QR propio (el mismo de Ondi): modo byte, corrección M, versiones 1 a 10.
function qrMat(txt) { const B = [...new TextEncoder().encode(txt)], TOT = [26, 44, 70, 100, 134, 172, 196, 242, 292, 346], ECB = [10, 16, 26, 18, 24, 16, 18, 22, 22, 26], NB = [1, 1, 1, 2, 2, 4, 4, 4, 5, 5];
  let v = 0; while (v < 10 && B.length > TOT[v] - ECB[v] * NB[v] - (v < 9 ? 2 : 3)) v++; if (v > 9) return null;
  const ver = v + 1, n = 17 + 4 * ver, D = TOT[v] - ECB[v] * NB[v], ec = ECB[v], nb = NB[v], bits = [], put = (x, k) => { for (let i = k - 1; i >= 0; i--) bits.push((x >>> i) & 1); };
  put(4, 4); put(B.length, ver < 10 ? 8 : 16); B.forEach(b => put(b, 8)); put(0, Math.min(4, D * 8 - bits.length)); while (bits.length % 8) bits.push(0);
  const cw = []; for (let i = 0; i < bits.length; i += 8) cw.push(bits.slice(i, i + 8).reduce((a, b) => a << 1 | b, 0)); for (let k = 0; cw.length < D; k++) cw.push(k % 2 ? 0x11 : 0xEC);
  // Reed-Solomon sobre GF(256)
  const EXP = [], LOG = []; for (let i = 0, x = 1; i < 255; i++) { EXP[i] = x; LOG[x] = i; x = x << 1 ^ (x & 128 ? 0x11D : 0); } const mul = (a, b) => a && b ? EXP[(LOG[a] + LOG[b]) % 255] : 0;
  let gen = [1]; for (let i = 0; i < ec; i++) { const g = Array(gen.length + 1).fill(0); gen.forEach((c, j) => { g[j] ^= c; g[j + 1] ^= mul(c, EXP[i]); }); gen = g; }
  const rs = d => { const r = Array(ec).fill(0); for (const b of d) { const f = b ^ r.shift(); r.push(0); for (let j = 0; j < ec; j++) r[j] ^= mul(gen[j + 1], f); } return r; };
  const corto = Math.floor(D / nb), nCortos = nb - D % nb, blq = []; for (let b = 0, p = 0; b < nb; b++) { const l = corto + (b < nCortos ? 0 : 1), d = cw.slice(p, p + l); p += l; blq.push([d, rs(d)]); }
  const fin = []; for (let i = 0; i <= corto; i++) for (const [d] of blq) if (i < d.length) fin.push(d[i]); for (let i = 0; i < ec; i++) for (const [, e] of blq) fin.push(e[i]);
  // módulos fijos: buscadores, sincronismo, alineación, formato y versión
  const M = Array.from({ length: n }, () => Array(n).fill(false)), F = Array.from({ length: n }, () => Array(n).fill(false)), set = (x, y, d) => { if (x >= 0 && y >= 0 && x < n && y < n) { M[y][x] = !!d; F[y][x] = true; } };
  for (let i = 0; i < n; i++) { set(6, i, i % 2 === 0); set(i, 6, i % 2 === 0); }
  for (const [cx, cy] of [[3, 3], [n - 4, 3], [3, n - 4]]) for (let dy = -4; dy <= 4; dy++) for (let dx = -4; dx <= 4; dx++) { const d = Math.max(Math.abs(dx), Math.abs(dy)); set(cx + dx, cy + dy, d !== 2 && d !== 4); }
  const AL = [[], [6, 18], [6, 22], [6, 26], [6, 30], [6, 34], [6, 22, 38], [6, 24, 42], [6, 26, 46], [6, 28, 50]][v];
  for (const ay of AL) for (const ax of AL) { if ((ax === 6 && ay === 6) || (ax === 6 && ay === n - 7) || (ax === n - 7 && ay === 6)) continue; for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) set(ax + dx, ay + dy, Math.max(Math.abs(dx), Math.abs(dy)) !== 1); }
  const formato = m => { let r = m; for (let i = 0; i < 10; i++) r = r << 1 ^ (r >>> 9) * 0x537; const b = (m << 10 | r) ^ 0x5412, g = i => (b >>> i) & 1;
    for (let i = 0; i <= 5; i++) set(8, i, g(i)); set(8, 7, g(6)); set(8, 8, g(7)); set(7, 8, g(8)); for (let i = 9; i < 15; i++) set(14 - i, 8, g(i));
    for (let i = 0; i < 8; i++) set(n - 1 - i, 8, g(i)); for (let i = 8; i < 15; i++) set(8, n - 15 + i, g(i)); set(8, n - 8, 1); };
  formato(0);
  if (ver >= 7) { let r = ver; for (let i = 0; i < 12; i++) r = r << 1 ^ (r >>> 11) * 0x1F25; const b = ver << 12 | r; for (let i = 0; i < 18; i++) { const a = n - 11 + i % 3, c = Math.floor(i / 3), d = (b >>> i) & 1; set(a, c, d); set(c, a, d); } }
  // datos en zigzag, de abajo a la derecha hacia arriba
  for (let right = n - 1, i = 0; right >= 1; right -= 2) { if (right === 6) right = 5; for (let vert = 0; vert < n; vert++) for (let j = 0; j < 2; j++) { const x = right - j, y = ((right + 1) & 2) === 0 ? n - 1 - vert : vert;
      if (!F[y][x] && i < fin.length * 8) { M[y][x] = ((fin[i >>> 3] >>> (7 - (i & 7))) & 1) === 1; i++; } } }
  // máscara: la que deja menos rachas, bloques y desbalance
  const MK = [(x, y) => (x + y) % 2, (x, y) => y % 2, (x, y) => x % 3, (x, y) => (x + y) % 3, (x, y) => (Math.floor(x / 3) + Math.floor(y / 2)) % 2, (x, y) => x * y % 2 + x * y % 3, (x, y) => (x * y % 2 + x * y % 3) % 2, (x, y) => ((x + y) % 2 + x * y % 3) % 2];
  const enmascarar = m => { for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (!F[y][x] && MK[m](x, y) === 0) M[y][x] = !M[y][x]; };
  const pena = () => { let p = 0, osc = 0; for (let y = 0; y < n; y++) { for (let k = 0; k < 2; k++) { let run = 1; for (let x = 1; x < n; x++) { const a = k ? M[x][y] : M[y][x], b = k ? M[x - 1][y] : M[y][x - 1]; if (a === b) { run++; if (run === 5) p += 3; else if (run > 5) p++; } else run = 1; } }
      for (let x = 0; x < n; x++) { if (M[y][x]) osc++; if (x < n - 1 && y < n - 1 && M[y][x] === M[y][x + 1] && M[y][x] === M[y + 1][x] && M[y][x] === M[y + 1][x + 1]) p += 3; } }
    return p + Math.floor(Math.abs(osc * 20 - n * n * 10) / (n * n)) * 10; };
  let mejor = 0, min = Infinity; for (let m = 0; m < 8; m++) { enmascarar(m); formato(m); const p = pena(); if (p < min) { min = p; mejor = m; } enmascarar(m); }
  enmascarar(mejor); formato(mejor); return M; }
// dibujo vectorial: un solo trazo, con el margen blanco que pide la norma (4 módulos)
function qrSvg(txt, lado) { const M = qrMat(txt); if (!M) return ''; const n = M.length; let d = ''; for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (M[y][x]) d += `M${x + 4} ${y + 4}h1v1h-1z`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${n + 8} ${n + 8}" width="${lado || 160}" height="${lado || 160}" shape-rendering="crispEdges" role="img" aria-label="Código QR"><rect width="100%" height="100%" fill="#fff"/><path d="${d}" fill="#000"/></svg>`; }
