// Motor común (beta) · los contenedores de un depósito: los colores de cada naviera y el contenedor tanque. Los demás son modelos (afuera.js).
import { THREE } from './nucleo.js?v=4486656a';
import { mergeGeometries } from 'three/addons/BufferGeometryUtils.js';

export const H_CONT = 2.59, W_CONT = 2.44;

// ---------- colores de las navieras y de las empresas que alquilan contenedores ----------
// Aproximados a cómo se ven en un patio (el color de fábrica gastado por el sol). Solo el color: ni nombres ni logos en la maqueta.
export const NAVIERAS = [
  ['Maersk', '#4a9fcc'], ['Hapag-Lloyd', '#e0631b'], ['MSC', '#d3ad55'], ['CMA CGM', '#22468f'], ['Evergreen', '#2c7944'], ['ONE', '#c02d70'],
  ['COSCO', '#2d5bb0'], ['Hamburg Süd', '#bd3a2c'], ['Triton', '#6c777d'], ['Textainer', '#c9bc9b'], ['Seaco', '#3d6ea3'], ['CAI', '#d9dbd7'],
  ['Yang Ming', '#85603a'], ['ZIM', '#2d3977'], ['Beacon', '#b04a34'], ['Florens', '#26808d'], ['Sea Lease', '#86976f'], ['Óxido', '#8f5638']];
const _a = new THREE.Color(), _b = new THREE.Color(), HA = {}, HB = {};
// el color real más parecido a uno medido (por ejemplo, sacado del satélite, que aclara y apaga todo)
export function navieraDe(hex) { _a.set(hex).getHSL(HA); let mejor = NAVIERAS[0], dm = 1e9;
  for (const n of NAVIERAS) { _b.set(n[1]).getHSL(HB); let dh = Math.abs(HA.h - HB.h); dh = Math.min(dh, 1 - dh);
    const s = Math.min(HA.s, HB.s), d = dh * 4 * s + Math.abs(HA.l - HB.l) * 1.1 + Math.abs(HA.s - HB.s) * 0.7; if (d < dm) { dm = d; mejor = n; } }
  return mejor; }
// mezcla de otras navieras en una fila: pesos parecidos a un depósito de vacíos de la región
const PESOS = [9, 7, 8, 6, 4, 3, 4, 4, 8, 7, 4, 4, 2, 2, 3, 2, 2, 3];
export function navieraAlAzar(R) { const t = PESOS.reduce((a, b) => a + b, 0); let k = R() * t; for (let i = 0; i < NAVIERAS.length; i++) { k -= PESOS[i]; if (k <= 0) return NAVIERAS[i][1]; } return NAVIERAS[0][1]; }

// ---------- contenedor tanque (ISO tank de 20 pies): cilindro en un marco abierto con diagonales y pasarela arriba ----------
let TANQUE = null;
export function tanque() { if (TANQUE) return TANQUE; const L = 6.06, H = H_CONT, W = W_CONT, hx = L / 2, hz = W / 2, M = [], C = [];
  const bx = (A, x0, x1, y0, y1, z0, z1) => { const g = new THREE.BoxGeometry(Math.abs(x1 - x0), Math.abs(y1 - y0), Math.abs(z1 - z0)); g.translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2); A.push(g.toNonIndexed()); };
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) bx(M, sx * hx - sx * 0.17, sx * hx, 0, H, sz * hz - sz * 0.17, sz * hz);
  for (const sz of [-1, 1]) for (const y of [0, H - 0.14]) bx(M, -hx, hx, y, y + 0.14, sz * hz - sz * 0.12, sz * hz);
  for (const sx of [-1, 1]) for (const y of [0, H - 0.14]) bx(M, sx * hx - sx * 0.12, sx * hx, y, y + 0.14, -hz, hz);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) { const d = new THREE.BoxGeometry(0.09, Math.hypot(1.6, H - 0.3), 0.09); d.rotateZ(sx * Math.atan2(1.6, H - 0.3)); d.translate(sx * (hx - 0.95), H / 2, sz * (hz - 0.05)); M.push(d.toNonIndexed()); }   // diagonales
  bx(M, -1.2, 1.2, H - 0.06, H - 0.02, -0.3, 0.3);   // pasarela de arriba
  const cil = new THREE.CylinderGeometry(1.08, 1.08, L - 1.0, 28, 1, true); cil.rotateZ(Math.PI / 2); cil.translate(0, H / 2 + 0.04, 0); C.push(cil.toNonIndexed());
  for (const sx of [-1, 1]) { const t = new THREE.SphereGeometry(1.08, 28, 10, 0, Math.PI * 2, 0, Math.PI / 2); t.scale(1, 0.3, 1); t.rotateZ(-sx * Math.PI / 2); t.translate(sx * (hx - 0.5), H / 2 + 0.04, 0); C.push(t.toNonIndexed()); }
  const tapa = new THREE.CylinderGeometry(0.25, 0.25, 0.12, 14); tapa.translate(0, H / 2 + 1.12, 0); C.push(tapa.toNonIndexed());   // boca de carga
  TANQUE = { marco: mergeGeometries(M), cuerpo: mergeGeometries(C) }; TANQUE.marco.computeVertexNormals(); TANQUE.cuerpo.computeVertexNormals(); return TANQUE; }
