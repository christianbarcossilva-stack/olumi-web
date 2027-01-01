// Motor común · la cámara al recorrer (23/12, hecha de nuevo). Tres vistas, y se elige cuál:
//   ojos: por los ojos. La de entrada: para andar, mirar y editar de cerca.
//   tercera: de atrás y de más arriba, para tener perspectiva en un lugar grande. La rueda o el pellizco la acercan y la alejan.
//   vuelo: la cámara sola. Va para donde se mira, arranca y frena de a poco; la rueda o el pellizco cambian la velocidad.
// La vista cambia solo cuando uno lo pide: ni entrar a un edificio, ni una pared atrás, ni lo que le queda de envión a la rueda la tocan. Cada una recuerda su inclinación, y la tercera también su distancia.
// Mientras se recorre, lo único que mueve a la cámara es este archivo (motor.apie): motor.ir no hace nada.
import { THREE } from './nucleo.js?v=71';
import { enCaja, enMarco, aTramo } from './solidos.js?v=10';

const OJOS = 1.62, CERCA = 2.4, LEJOS = 70, VISTA = { ojos: { lente: 60, pitch: 0.05, pmin: -1.45, pmax: 1.5 }, tercera: { lente: 45, pitch: 0.5, pmin: -0.6, pmax: 1.45 }, vuelo: { lente: 56, pmin: -1.45, pmax: 1.5 } };
// lo que en tercera persona puede quedar entre la cámara y el muñeco y la hace adelantarse: lo grande y macizo. Un poste, un árbol, un cerco o un auto pasan sin que la vista se mueva
const TAPAN = /^(galpon|bovedas|modulo|edificio|pared|recinto|alero|techo|volumen|torre|ciudad|fila|tanque|pasarela|puente|monticulo|buque|control|caseta|anden|estanteria)$/;
// de eso, lo que no pasa de tres metros (una máquina, un tablero, un estante) no empuja: se mira por arriba, y si tapa al muñeco se le ve la silueta (gente.js). Solo importa que la cámara no quede metida adentro
const BAJO = 3.2, ENTERO = /^(galpon|edificio|pared|recinto|techo|alero)$/, bajito = (p, h) => h <= BAJO && !ENTERO.test(p.t);
const sw = (v, a, b) => Math.max(a, Math.min(b, v)), suave = (dt, r) => 1 - Math.exp(-dt * r);

// M: { motor, objs, recortadas(): ¿las paredes de adelante están bajas?, alVer(vista) } · R: dónde está el que recorre (recorrer.js)
export function camara(M, R) { const { motor, objs } = M, { C, cam } = motor, PI = {}, v = [0, 0, 0]; let antes = null, quieta = null, llega = 0, tarda = 1, falta = 0, gira = 0, D = 0, tope = LEJOS, espera = 0;   // llega: de 1 a 0, el viaje a la vista nueva · falta y gira: la inclinación y el giro que le quedan
  Object.assign(R, { modo: 'ojos', previa: 'ojos', lejos: sw(+motor.aj.lejos3 || 12, CERCA, LEJOS), rapidez: 1, fx: 0, fy: 0, fz: 0 }); Object.defineProperties(R, { ojos: { get: () => R.modo === 'ojos' }, vuelo: { get: () => R.modo === 'vuelo' } });
  // en una pantalla parada (un celular) la lente se abre, para que entre algo a los costados
  const lente = () => { const f = VISTA[R.modo].lente, a = cam.aspect; return a >= 1.2 ? f : Math.min(78, 2 * Math.atan(Math.tan(f * Math.PI / 360) * 1.2 / a) * 180 / Math.PI); };

  // ---------- qué hay en el medio, en tercera persona ----------
  const RAY = new THREE.Raycaster(), BX = new THREE.Box3(); let cercaT = -1e9, L3 = []; RAY.camera = cam;
  function grandes(t, r) { if (t - cercaT < 300) return L3; cercaT = t; L3 = []; for (const g of objs.values()) { const p = g.userData.pieza; if (!g.visible || !p || !TAPAN.test(p.t) || (p.t === 'pared' || p.t === 'recinto' || g === R.dentro && g.userData.muros) && M.recortadas()) continue; const e = g.matrixWorld.elements, k = e[12] + ',' + e[14] + ',' + g.children.length, u = g.userData; if (u._bbM !== k) { u._bbM = k; u._bb = new THREE.Box3().setFromObject(g); }
      const b = u._bb; if (!b.isEmpty() && b.max.y - b.min.y > 1.9 && !bajito(p, b.max.y - b.min.y) && Math.max(b.max.x - b.min.x, b.max.z - b.min.z) > 3 && BX.copy(b).expandByScalar(r).containsPoint(RAY.ray.origin)) L3.push(g); } return L3; }
  const seVe = o => { for (; o; o = o.parent) if (!o.visible) return false; return true; }, opaco = h => { const m = Array.isArray(h.object.material) ? h.object.material[h.face ? h.face.materialIndex : 0] : h.object.material; return !(m && (m.transparent && (m.opacity ?? 1) < 0.6 || m.visible === false)) && !h.object.userData.noTapa && !h.object.isSprite && !h.object.isLine; };
  // ¿ese punto del aire cae adentro de algo macizo? No cuenta lo que está escondido arriba del piso donde uno camina
  function macizo(x, y, z, todo) { const H = R.hash.get(Math.floor(x / 8) + ',' + Math.floor(z / 8));
    if (H) for (const { P, c, w } of H) { if (!c || y < w.y0 - 0.1 || y > w.y1 + 0.15 || x < w.x0 - 0.15 || x > w.x1 + 0.15 || z < w.z0 - 0.15 || z > w.z1 + 0.15 || w.y1 - w.y0 < 1.9 || Math.max(w.x1 - w.x0, w.z1 - w.z0) < 2 || P.g.userData.pieOculto || !TAPAN.test(P.g.userData.pieza.t) || !todo && bajito(P.g.userData.pieza, w.y1 - w.y0)) continue; const [lx, lz] = enMarco(P, x, z); if (enCaja(c, lx, lz, 0.15, y - P.oy, y - P.oy)) return true; }
    const baja = M.recortadas(); for (const Q of R.piezas) { if (Q.g.userData.pieOculto || x < Q.b.min.x || x > Q.b.max.x || z < Q.b.min.z || z > Q.b.max.z || baja && (/^(pared|recinto)$/.test(Q.g.userData.pieza.t) || Q.g === R.dentro && Q.g.userData.muros)) continue; const oculto = Q.g === R.dentro, [lx, lz] = enMarco(Q.P, x, z), yy = y - Q.P.oy;
      for (const s of Q.segs) if (!(oculto && (s[7] || 0) > R.piso) && s[4] >= 0.1 && (todo || !bajito(Q.g.userData.pieza, s[6] - s[5])) && yy > s[5] - 0.1 && yy < s[6] + 0.15 && aTramo(lx, lz, s) < s[4] + 0.15) return true; } return false; }
  // hasta dónde puede ir para atrás sin que algo tape al muñeco
  function despeja(t, x, y, z, hasta) { const cp = Math.cos(C.pitch), ux = cp * Math.sin(C.yaw), uy = Math.sin(C.pitch), uz = cp * Math.cos(C.yaw); let q = hasta; for (let s = 0.5; s <= hasta; s += s < 8 ? 0.25 : 0.5) if (macizo(x + ux * s, y + uy * s, z + uz * s)) { q = s - 0.35; break; }
    RAY.ray.origin.set(x, y, z); RAY.ray.direction.set(ux, uy, uz); RAY.near = 0.3; RAY.far = q + 0.3; for (const h of RAY.intersectObjects(grandes(t, hasta), true)) if (seVe(h.object) && opaco(h)) { q = Math.min(q, h.distance - 0.35); break; } while (q > CERCA && macizo(x + ux * q, y + uy * q, z + uz * q, true)) q -= 0.25; return Math.max(CERCA, q); }

  // ---------- elegir la vista ----------
  function limites() { const V = VISTA[R.modo]; C.pmin = V.pmin; C.pmax = V.pmax; motor.tercera = R.modo === 'tercera'; }
  function ver(m) { if (!VISTA[m] || m === R.modo) return; const de = R.modo; PI[de] = C.pitch;
    if (m === 'vuelo') { const f = 0.05, cp = Math.cos(C.pitch), p = cam.position; R.fx = p.x - Math.sin(C.yaw) * cp * f; R.fy = p.y - Math.sin(C.pitch) * f; R.fz = p.z - Math.cos(C.yaw) * cp * f; C.tx = R.fx; C.ty = R.fy; C.tz = R.fz; C.d = D = f; v.fill(0); falta = 0; }   // sale de donde está la cámara: nada salta
    else { if (de === 'vuelo') M.aterriza(R.fx, R.fy, R.fz); R.previa = m; llega = 1; tarda = 0.8; tope = LEJOS; falta = (PI[m] ?? VISTA[m].pitch) - C.pitch; }
    R.modo = m; limites(); M.alVer(m); motor.dirty = true; }
  // al empezar a recorrer la cámara viaja desde donde estaba; al dejar, todo vuelve a ser como antes
  function entra() { antes = { fov: motor.fovVista(), min: C.min, max: C.max, pmin: C.pmin, pmax: C.pmax, d: C.d, pitch: C.pitch }; motor.corta(); R.modo = R.previa = 'ojos'; R.rapidez = 1; D = C.d; llega = 1; tarda = 1.1; gira = 0; tope = LEJOS; for (const k in PI) delete PI[k]; falta = VISTA.ojos.pitch - C.pitch; C.min = 0.05; C.max = 1e4; limites(); motor.apie = { zoom }; M.alVer('ojos'); }
  function sale() { motor.apie = null; motor.tercera = false; motor.alcance = motor.desde = 0; cam.fov = antes.fov; cam.updateProjectionMatrix(); const { min, max, pmin, pmax } = antes; Object.assign(C, { min, max, pmin, pmax, ty: 0 }); C.pitch = sw(C.pitch, pmin, pmax); motor.ir({ tx: R.x, tz: R.z, d: Math.max(30, antes.d), pitch: Math.max(0.3, antes.pitch) }, 0.6); }
  // mientras se mira un rack en el inspector, la lente y los límites son los de él; al volver, la cámara viaja a donde estaba
  function pausa(on) { if (on) { motor.apie = null; motor.alcance = motor.desde = 0; quieta = [C.yaw, C.pitch]; cam.fov = antes.fov; cam.updateProjectionMatrix(); return; } motor.corta(); motor.apie = { zoom }; C.min = 0.05; C.max = 1e4; limites(); D = C.d; llega = 1; tarda = 1; const g = quieta[0] - C.yaw; gira = Math.atan2(Math.sin(g), Math.cos(g)); falta = quieta[1] - C.pitch; }
  let gT = 0; const zoom = k => { if (R.modo === 'tercera') { R.lejos = sw(R.lejos * k, CERCA, LEJOS); clearTimeout(gT); gT = setTimeout(() => { motor.aj.lejos3 = Math.round(R.lejos * 10) / 10; motor.guardarAj(); }, 1200); } else if (R.modo === 'vuelo') { R.rapidez = sw(R.rapidez / k ** 1.3, 0.25, 4); M.alVer('vuelo'); } motor.dirty = true; };

  // ---------- volar: f y l, para adelante y para el costado; sube, derecho para arriba ----------
  function vuela(dt, f, l, sube, corre) { const sy = Math.sin(C.yaw), cy = Math.cos(C.yaw), cp = Math.cos(C.pitch), sp = Math.sin(C.pitch), rap = Math.min(48, 3 + Math.max(0, R.fy - motor.piso - 0.5) * 0.9) * R.rapidez * (corre ? 3 : 1) / Math.max(1, Math.hypot(f, l, sube)), W = [(cy * l - sy * cp * f) * rap, (sube * 0.8 - sp * f) * rap, (-sy * l - cy * cp * f) * rap], k = suave(dt, f || l || sube ? 6 : 8);
    for (let i = 0; i < 3; i++) { v[i] += (W[i] - v[i]) * k; if (!W[i] && Math.abs(v[i]) < 0.005) v[i] = 0; } R.fx += v[0] * dt; R.fz += v[2] * dt; R.fy += v[1] * dt; const y0 = motor.piso + 0.35; if (R.fy < y0) { R.fy = y0; v[1] = Math.max(0, v[1]); } else if (R.fy > 400) { R.fy = 400; v[1] = 0; } }

  // ---------- cada cuadro, con el muñeco ya en su lugar ----------
  function sigue(dt, t) { const m = R.modo, f = lente(), firme = r => llega > 0 ? Math.min(r, 7 / (llega * llega)) : r; if (Math.abs(cam.fov - f) > 1e-3) { cam.fov = Math.abs(cam.fov - f) < 0.05 ? f : cam.fov + (f - cam.fov) * suave(dt, 8); cam.updateProjectionMatrix(); }
    if (falta) { const p = Math.abs(falta) < 0.003 ? falta : falta * suave(dt, 9); C.pitch += p; falta -= p; } if (gira) { const p = Math.abs(gira) < 0.003 ? gira : gira * suave(dt, 9); C.yaw += p; gira -= p; } C.pitch = sw(C.pitch, falta ? -1.45 : C.pmin, C.pmax); llega = Math.max(0, llega - dt / tarda);
    let x = R.fx, y = R.fy, z = R.fz, d = 0.05; if (m === 'ojos') { x = R.x; y = R.y + OJOS; z = R.z; }
    else if (m === 'tercera') { const l = motor.mirando ? 0.5 * sw((9 - D) / 4, 0, 1) : 0, a = Math.cos(C.yaw) * l, b = -Math.sin(C.yaw) * l, q = l && macizo(R.x + a, R.y + 1.5, R.z + b, true) ? 0 : 1; x = R.x + a * q; z = R.z + b * q; y = R.y + 1.5 + Math.max(0, Math.min(D, LEJOS) - 3) * 0.13;   // de cerca, por arriba del hombro; de lejos, el muñeco queda más abajo que la mira
      const s = despeja(t, R.x, R.y + 1.5, R.z, R.lejos), libre = s < R.lejos - 0.01 ? s : LEJOS;   // si algo se cruza la cámara se adelanta enseguida; cuando ya no está, espera un momento y vuelve de a poco
      if (libre < tope) { espera = 0.35; tope = Math.min(tope, Math.max(D, libre)); tope += (libre - tope) * suave(dt, 18); } else if (tope < LEJOS && (espera -= dt) <= 0) { tope += (Math.min(libre, R.lejos + 1) - tope) * suave(dt, 3.5); if (tope > R.lejos) tope = LEJOS; } d = Math.min(R.lejos, tope); }
    const kh = suave(dt, firme(m === 'tercera' ? 16 : 900)), kv = suave(dt, firme(m === 'ojos' ? 20 : m === 'vuelo' ? 900 : 12)); C.tx += (x - C.tx) * kh; C.tz += (z - C.tz) * kh; C.ty = (C.ty || 0) + (y - (C.ty || 0)) * kv; D += (d - D) * suave(dt, firme(14)); C.d = D;
    motor.desde = m === 'tercera' && motor.mirando ? Math.max(0, D - 0.7) : 0; motor.alcance = m === 'ojos' ? 14 : m === 'tercera' ? 18 + D * 1.5 : Math.max(16, (R.fy - motor.piso) * 7); }   // hasta dónde llega la mano (motor.enPiso)
  // girar la vista hacia algo
  const mira = yaw => { gira = Math.atan2(Math.sin(yaw - C.yaw), Math.cos(yaw - C.yaw)); falta = VISTA[R.modo].pitch - C.pitch; llega = 1; tarda = 0.8; };
  return { ver, entra, sale, pausa, vuela, sigue, mira, get distancia() { return D; } }; }
