// Motor común (beta) · el taller (23/12): lo que comparten las cosas de adentro que se arman con el obrador de naves.js (seguridad.js, maquinas.js): rótulos y pantallas en un solo
// lienzo por archivo, el vidrio fino y las curvas de caños y mangueras. Así cada cosa sale en una malla o dos, y los lotes juntan lo repetido.
import { THREE } from './nucleo.js?v=69';
import { alHora } from './escena.js?v=1';

export const TAU = Math.PI * 2, MONO = 'ui-monospace, Menlo, monospace', TEXTO = '"Instrument Sans", system-ui, sans-serif';
// una curva de a hasta b con la panza en c, en n tramos
export const arco = (a, c, b, n = 8) => Array.from({ length: n + 1 }, (_, i) => { const t = i / n, u = 1 - t; return [0, 1, 2].map(k => u * u * a[k] + 2 * u * t * c[k] + t * t * b[k]); });
const VID = new Map();
export const vidrio = (color = '#dfeaee', opacity = 0.22, roughness = 0.05) => { const k = color + opacity + roughness; if (!VID.has(k)) { const m = new THREE.MeshStandardMaterial({ color, roughness, metalness: 0.1, transparent: true, opacity, depthWrite: false }); m.userData.junta = true; VID.set(k, m); } return VID.get(k); };
// hojas de vidrio paradas, todas en una malla. Q: [x0, y0, x1, y1, z] mira hacia z+; con un sexto valor, corre por z y mira hacia x+ (el quinto es la x). doble: también se ven de atrás
export function vidrios(g, Q, m = vidrio(), doble = true) { const P = [], N = [], I = []; for (const [a, b, c, d, z, lado] of Q) for (const s of doble ? [1, -1] : [1]) { const i = P.length / 3; for (const [u, y] of [[a, b], [c, b], [c, d], [a, d]]) { lado ? P.push(z, y, u) : P.push(u, y, z); lado ? N.push(s, 0, 0) : N.push(0, 0, s); } I.push(...(s > 0 !== !!lado ? [i, i + 1, i + 2, i, i + 2, i + 3] : [i, i + 2, i + 1, i, i + 3, i + 2])); }
  const G = new THREE.BufferGeometry(); G.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); G.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); G.setIndex(I); const k = new THREE.Mesh(G, m); k.userData.noChoca = true; k.renderOrder = 2; g.add(k); return k; }

// L: { nombre: [x, y, ancho, alto] } en un lienzo de W × H. pinta(en, R, T, x): en(nombre, (ancho, alto) => …) dibuja uno; R: rectángulo; T: texto
export function rotulos(W, H, L, pinta) { let tela = null; const MATS = [];
  function lienzo() { if (tela) return tela; const c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d');
    pinta((k, f) => { const [a, b, w, h] = L[k]; x.save(); x.beginPath(); x.rect(a, b, w, h); x.clip(); x.translate(a, b); f(w, h); x.restore(); }, (c1, a, b, w, h, r = 0) => { x.fillStyle = c1; x.beginPath(); x.roundRect(a, b, w, h, r); x.fill(); }, (t, cx, cy, fs, c1, al = 'center', pe = 700, fam = TEXTO) => { x.fillStyle = c1; x.font = `${pe} ${fs}px ${fam}`; x.textAlign = al; x.textBaseline = 'middle'; x.fillText(t, cx, cy); }, x);
    tela = new THREE.CanvasTexture(c); tela.colorSpace = THREE.SRGBColorSpace; tela.anisotropy = 8; return tela; }
  // luz: los que se prenden (pantallas y carteles de salida)
  const material = luz => { const i = luz ? 1 : 0; let m = MATS[i]; if (!m) { const t = lienzo(); m = MATS[i] = new THREE.MeshStandardMaterial({ map: t, roughness: luz ? 0.25 : 0.42, ...(luz ? { emissiveMap: t, emissive: '#ffffff' } : {}) }); m.userData.junta = true; if (luz) alHora(n => { m.emissiveIntensity = n ? 0.75 : 0.35; }); } return m; }, pone = (g, G, luz) => { const m = new THREE.Mesh(G, material(luz)); m.receiveShadow = true; m.userData.noChoca = true; g.add(m); return m; };
  return { lamina(g, k, x0, y0, x1, y1, z, luz) { const [a, b, w, h] = L[k], G = new THREE.PlaneGeometry(x1 - x0, y1 - y0), U = G.attributes.uv; for (let i = 0; i < 4; i++) U.setXY(i, (a + 1 + U.getX(i) * (w - 2)) / W, 1 - (b + 1 + (1 - U.getY(i)) * (h - 2)) / H); const m = pone(g, G, luz); m.position.set((x0 + x1) / 2, (y0 + y1) / 2, z); return m; },
    // muchos rótulos chicos en una sola malla. Q: [[x, y, ancho, alto] en el lienzo, x0, y0, x1, y1, z]
    laminas(g, Q, luz) { const P = [], N = [], T = [], I = []; for (const [[a, b, w, h], x0, y0, x1, y1, z] of Q) { const i = P.length / 3; for (const [x, y, u, v] of [[x0, y0, 0, 1], [x1, y0, 1, 1], [x1, y1, 1, 0], [x0, y1, 0, 0]]) { P.push(x, y, z); N.push(0, 0, 1); T.push((a + 1 + u * (w - 2)) / W, 1 - (b + 1 + v * (h - 2)) / H); } I.push(i, i + 1, i + 2, i, i + 2, i + 3); } if (!I.length) return null;
      const G = new THREE.BufferGeometry(); G.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); G.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); G.setAttribute('uv', new THREE.Float32BufferAttribute(T, 2)); G.setIndex(I); return pone(g, G, luz); },
    // el que abraza un cilindro parado; de pie: el texto corre de arriba hacia abajo (cañerías)
    faja(g, k, x, z, r, y0, y1, a = 1.15, pie) { const [u, v, w, h] = L[k], n = 10, P = [], N = [], U = [], I = []; for (let i = 0; i <= n; i++) { const q = -a + 2 * a * i / n, s = Math.sin(q), c = Math.cos(q); for (const [y, t] of [[y0, 1], [y1, 0]]) { P.push(x + s * r, y, z + c * r); N.push(s, 0, c); const [e, f] = pie ? [t, 1 - i / n] : [i / n, t]; U.push((u + 1 + e * (w - 2)) / W, 1 - (v + 1 + f * (h - 2)) / H); } if (i < n) { const b = i * 2; I.push(b, b + 2, b + 1, b + 1, b + 2, b + 3); } }
      const G = new THREE.BufferGeometry(); G.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); G.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); G.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); G.setIndex(I); return pone(g, G); } }; }
