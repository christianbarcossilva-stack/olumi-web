// Motor común (beta) · de noche, afuera: la grilla con la luz de los faroles, los portones y las ventanas prendidas (luz.js). Una casilla por metro y NF alturas; en cada una,
// cuánta luz hay y desde dónde viene. Solo cuentas: corre en un Worker (faroles-obrero.js) o, si no se puede, acá.
const F32 = new Float32Array(1), U32 = new Uint32Array(F32.buffer);
// a medio punto flotante, que es como lo guarda la placa
const medio = v => { F32[0] = v > 65504 ? 65504 : v < -65504 ? -65504 : v; const x = U32[0], s = x >>> 16 & 0x8000, e = (x >>> 23 & 255) - 112, m = x & 0x7fffff; return e <= 0 ? e < -10 ? s : s | (m | 0x800000) >> 14 - e : s | e << 10 | m >> 13; };
// F: [{ x, y, z, r: hasta dónde llega, e: [r, g, b], n: hacia dónde da (una ventana) o null }]
export function grilla({ n: turno, F, NF, ALTO_F }) { let x0 = 1e9, z0 = 1e9, x1 = -1e9, z1 = -1e9; for (const q of F) { x0 = Math.min(x0, q.x - q.r); x1 = Math.max(x1, q.x + q.r); z0 = Math.min(z0, q.z - q.r); z1 = Math.max(z1, q.z + q.r); }
  const t = Math.max(0.75, Math.max(x1 - x0, z1 - z0) / 256), nx = Math.ceil((x1 - x0) / t) + 2, nz = Math.ceil((z1 - z0) / t) + 2, N = nx * nz * NF, A = new Float32Array(N * 3), D = new Float32Array(N * 3), S = new Float32Array(N); x0 -= t; z0 -= t;
  for (const q of F) { const a0 = Math.max(0, Math.floor((q.x - q.r - x0) / t)), a1 = Math.min(nx - 1, Math.ceil((q.x + q.r - x0) / t)), b0 = Math.max(0, Math.floor((q.z - q.r - z0) / t)), b1 = Math.min(nz - 1, Math.ceil((q.z + q.r - z0) / t)), [e0, e1, e2] = q.e, lu = 0.2126 * e0 + 0.7152 * e1 + 0.0722 * e2;
    for (let k = 0; k < NF; k++) { const dy = q.y - ALTO_F * (k / (NF - 1)) ** 2; for (let b = b0; b <= b1; b++) for (let a = a0; a <= a1; a++) { const dx = q.x - x0 - (a + 0.5) * t, dz = q.z - z0 - (b + 0.5) * t, d2 = dx * dx + dy * dy + dz * dz, u = d2 / (q.r * q.r); if (u > 1) continue;
      const d = Math.sqrt(d2) || 1e-3, w = (1 - u * u) ** 2 * (q.n ? Math.max(0, -(dx * q.n[0] + dz * q.n[2]) / d - 0.12) : dy > 0 ? 0.35 + 0.65 * Math.min(1, dy / d * 1.7) : 0.3) / Math.max(0.5, d2); if (w <= 0) continue; const c = (k * nz + b) * nx + a, i = c * 3, l = lu * w / d; A[i] += e0 * w; A[i + 1] += e1 * w; A[i + 2] += e2 * w; D[i] += dx * l; D[i + 1] += dy * l; D[i + 2] += dz * l; S[c] += lu * w; } } }
  const d = new Uint16Array(N * 8); for (let c = 0; c < N; c++) if (S[c] > 1e-5) for (let j = 0; j < 3; j++) { d[c * 4 + j] = medio(A[c * 3 + j]); d[(N + c) * 4 + j] = medio(D[c * 3 + j] / S[c]); }
  return { n: turno, d, nx, nz, x0, z0, t }; }
