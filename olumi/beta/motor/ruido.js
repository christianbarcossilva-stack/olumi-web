// Motor común (beta) · un dibujo de ruido de 256 × 256 que empalma en los bordes: lo leen los suelos (suelos.js) y las nubes (nucleo.js).
import * as THREE from 'three';

const azar = s => { let x = (Math.abs(s | 0) % 2147483646) + 1; return () => (x = (x * 16807) % 2147483647) / 2147483647; };
// el ruido, que empalma en los bordes: r = grano fino, g = manchitas, b = nube grande, a = piedritas
let RU = null; export function ruido() { if (RU) return RU; const N = 256, d = new Uint8Array(N * N * 4); const capa = (f, oct, s) => { const o = new Float32Array(N * N); let am = 1, tot = 0; for (let k = 0; k < oct && f <= N; k++, f *= 2, am *= 0.55) { const R = azar(s + k * 131), G = Float32Array.from({ length: f * f }, R); tot += am; for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const u = x * f / N, v = y * f / N, i = u | 0, j = v | 0, a = u - i, b = v - j, p = a * a * (3 - 2 * a), q = b * b * (3 - 2 * b), i1 = (i + 1) % f, j1 = (j + 1) % f; o[y * N + x] += am * ((G[j * f + i] * (1 - p) + G[j * f + i1] * p) * (1 - q) + (G[j1 * f + i] * (1 - p) + G[j1 * f + i1] * p) * q); } }
    // se estira para que use todo el rango, con el promedio en la mitad
    let m = 0, v = 0; for (let i = 0; i < o.length; i++) { o[i] /= tot; m += o[i]; } m /= o.length; for (let i = 0; i < o.length; i++) v += (o[i] - m) ** 2; v = Math.sqrt(v / o.length); for (let i = 0; i < o.length; i++) o[i] = Math.max(0, Math.min(1, 0.5 + (o[i] - m) / v * 0.18)); return o; };
  const a = capa(64, 3, 11), b = capa(16, 4, 29), c = capa(4, 5, 47), e = capa(96, 2, 83); for (let i = 0; i < N * N; i++) { d[i * 4] = a[i] * 255; d[i * 4 + 1] = b[i] * 255; d[i * 4 + 2] = c[i] * 255; d[i * 4 + 3] = e[i] * 255; }
  const t = new THREE.DataTexture(d, N, N); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.anisotropy = 4; t.needsUpdate = true; return RU = t; }
