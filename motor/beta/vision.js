// Motor común · lo que ve cada cámara, dibujado en el piso (22/12/2026). Se corta en las paredes, en las estibas y en lo que sea alto (campo.js), y se rehace
// solo cuando cambia algo: una pared nueva, una puerta que se abre, un camión que se corre. Con la cámara elegida se ven las distancias de la norma EN 62676-4.
// También el tamaño de cámaras y antenas: de lejos se agrandan para encontrarlas y de cerca quedan en su medida real.
import { THREE } from './nucleo.js?v=51';
import { campo, nitidez, REAL, LEJOS, CAMBIAN } from './campo.js?v=3';
const APERTURA = { bullet: 80, domo: 110, torreta: 100, ptz: 360, ojo: 360, multisensor: 180, lpr: 30, termica: 50, cubo: 110 }, VACIA = new THREE.BufferGeometry();
const BULTO = new Set(['mueble', 'fila', 'camion', 'chasis', 'rack', 'gabinete', 'ups', 'maquina', 'tanque', 'pallets', 'vehiculo']);
const AZUL = '#38a9e8', NIVEL = ['Cara nítida', 'Se reconoce', 'Se ve qué hace'];
export const apertura = p => Math.min(360, +p.apertura || APERTURA[p.clase] || 90);
// en palabras, para la ficha
const metros = n => n.toFixed(n < 10 ? 1 : 0).replace('.', ',').replace(',0', '');
export function distingue(p) { const [a, b, , d] = nitidez(p, apertura(p)).map(metros); return `Una cara se identifica hasta ${a} m y se reconoce hasta ${b} m; que hay alguien se nota hasta ${d} m`; }
// la mancha: pareja y suave; con la cámara elegida, un tono por distancia y una línea donde cambia lo que se distingue. De noche va más tenue: el ojo abre y, con varias cámaras encimadas, tapaba el lugar
const NOCHE = { value: 1 };
function mancha(color) { const u = { uNo: NOCHE, uN: { value: new THREE.Vector4() }, uA: { value: new THREE.Vector2() }, uSel: { value: 0 } }, m = new THREE.MeshBasicMaterial({ color, transparent: true, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true, polygonOffset: true }); m.userData.u = u; m.customProgramCacheKey = () => 'campo';
  m.onBeforeCompile = s => { Object.assign(s.uniforms, u); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vC;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvC = position.xz;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vC; uniform vec4 uN; uniform vec2 uA; uniform float uSel, uNo;\nfloat raya(float d, float w) { return 1. - smoothstep(w * .5, w * 1.6, abs(d)); }').replace('#include <color_fragment>', `#include <color_fragment>
  float d = length(vC), w = max(fwidth(d), .003), s = uA.x - abs(atan(vC.x, vC.y)), borde = max(raya(uA.y - d, w), uA.x > 3.1 || s > 1.5 ? 0. : raya(d * sin(max(s, 0.)), w));
  float zona = d < uN.x ? .55 : d < uN.y ? .4 : d < uN.z ? .27 : .15, arco = max(raya(d - uN.x, w), max(raya(d - uN.y, w), raya(d - uN.z, w)));
  diffuseColor.a = mix(max(mix(.13, .05, smoothstep(0., uA.y, d)), borde * .3) * uNo, max(zona, max(arco, borde * .8)) * sqrt(uNo), uSel);`); }; return m; }
export function manchaCampo(cuerpo, p, color, sin) { if (!(p.alcance ?? 25)) return; const k = new THREE.Mesh(VACIA, mancha(sin ? AZUL : color)), g = cuerpo.parent; k.position.y = (+p.piso || 0) + 0.07; k.renderOrder = 1; k.userData.campo = true; g.add(k); g.userData.campoM = k; }

// cambió el estado: la mancha toma el color nuevo (con la cámara elegida, recién al soltarla)
export function pintaCampo(k, color, sin) { const m = k.material, c = new THREE.Color(sin ? AZUL : color); if (m.userData.c) m.userData.c.copy(c); if (!m.userData.u.uSel.value) m.color.copy(c); }

const adentro = (x, z, P) => { let d = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) if ((P[i][1] > z) !== (P[j][1] > z) && x < (P[j][0] - P[i][0]) * (z - P[i][1]) / (P[j][1] - P[i][1]) + P[i][0]) d = !d; return d; };
export function vision(M) { const { motor, objs } = M, TAPA = new WeakMap(), tapa = (p, g) => g.userData.segs || g.userData.tapa || BULTO.has(p.t), P0 = new THREE.Vector3(); let firma = 0, tF = -1e9, puesta = '';
  const cj = document.createElement('div'); cj.id = 'mvis'; M.raiz.appendChild(cj); const rot = NIVEL.map(() => { const e = document.createElement('span'); e.className = 'metq'; e.hidden = true; cj.appendChild(e); return { e, v: null }; });
  // los tramos que tapan de una pieza, en metros del mundo: lo macizo de sus paredes (sin vidrios) o, si es algo alto que ocupa lugar, sus cuatro costados
  function tramos(p, g) { const { x, y, z } = g.position, r = g.rotation.y, k = [x, y, z, r].join(), v = TAPA.get(g); if (v && v.k === k) return v; const c = Math.cos(r), s = Math.sin(r), T = { k, L: [], x0: 1e9, z0: 1e9, x1: -1e9, z1: -1e9 };
    const pon = (a, b, d, e, m, y0, y1) => { const q = [x + a * c + b * s, z - a * s + b * c, x + d * c + e * s, z - d * s + e * c, m, y + y0, y + y1]; T.L.push(q); T.x0 = Math.min(T.x0, q[0], q[2]); T.x1 = Math.max(T.x1, q[0], q[2]); T.z0 = Math.min(T.z0, q[1], q[3]); T.z1 = Math.max(T.z1, q[1], q[3]); };
    const SG = g.userData.segs; if (SG) { for (const q of SG) if (q[9] !== 'vidrio' && q[9] !== 'hoja' && !q[10]) pon(...q.slice(0, 7)); for (const q of SG.altos || []) pon(...q); }
    else { const H = M.huella(g); if (!H.vacia && H.y1 > 1.7 && Math.min(H.hx, H.hz) > 0.15) { const E = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, j]) => [H.cx + i * H.hx, H.cz + j * H.hz]); E.forEach((a, i) => pon(...a, ...E[(i + 1) % 4], 0, H.y0, H.y1)); } }
    TAPA.set(g, T); return T; }
  // lo que tapa alrededor de un punto, con las alturas medidas desde ese piso (también lo usa el recorrido por adentro)
  const tapan = (x, z, al, piso, menos) => { const S = []; for (const q of M.E.piezas) { const o = q !== menos && objs.get(q.id); if (!o || !tapa(q, o)) continue; const T = tramos(q, o); if (T.x0 > x + al || T.x1 < x - al || T.z0 > z + al || T.z1 < z - al) continue; for (const s of T.L) S.push([s[0], s[1], s[2], s[3], s[4], s[5] - piso, s[6] - piso]); } return S; };
  // los triángulos que ve una cámara, en metros desde ella y sin girar
  function corte(p, g, al, ap) { const { x, z } = g.position, t = campo(tapan(x, z, al, g.position.y + (+p.piso || 0), p), { x, z, r: g.rotation.y, h: Math.max(0.3, (p.y ?? 3) - (+p.piso || 0)), ap: ap * Math.PI / 180, al }), v = new Float32Array(t.length * 1.5); for (let i = 0; i < t.length; i += 2) { v[i * 1.5] = t[i]; v[i * 1.5 + 2] = t[i + 1]; } return v; }
  // para la app (la capa de cámaras de Ondi): lo mismo en metros de la maqueta, listo para dibujar
  const campoDe = p => { const g = objs.get(p.id), al = p.alcance ?? 25; if (!g || p.t !== 'camara' || !al) return null; const v = corte(p, g, al, apertura(p)), c = Math.cos(g.rotation.y), s = Math.sin(g.rotation.y); for (let i = 0; i < v.length; i += 3) { const a = v[i], b = v[i + 2]; v[i] = g.position.x + a * c + b * s; v[i + 1] = g.position.y + (+p.piso || 0) + 0.07; v[i + 2] = g.position.z - a * s + b * c; } return v; };
  function hacer(p, g, k) { const { x, z } = g.position, al = p.alcance ?? 25, ap = apertura(p), v = corte(p, g, al, ap);
    if (k.geometry !== VACIA) k.geometry.dispose(); k.geometry = new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(v, 3)); const u = k.material.userData.u; u.uN.value.fromArray(nitidez(p, ap)); u.uA.value.set(ap * Math.PI / 360, al);
    // calles, playas y patios se dibujan adelantados para no pelearse con el terreno: afuera, el campo va por delante de todos ellos; adentro alcanza con poco (si no, tiñe las patas de los muebles)
    k.material.polygonOffsetFactor = k.material.polygonOffsetUnits = M.E.piezas.some(q => q.t === 'recinto' && q.pts && adentro(x, z, q.pts)) ? -4 : -18; }
  motor.cada.push((dt, t) => { let cambio = false; const no = document.documentElement.dataset.tema === 'oscuro' ? 0.4 : 1; if (NOCHE.value !== no) { NOCHE.value = no; cambio = true; } if (document.documentElement.classList.contains('inspector')) return false; const cp = motor.cam.position, hay = M.capas().campos !== false && !motor.caminando, alto = cp.y - (motor.C.ty || 0) > 3;   // mirando a la altura de los ojos, el piso queda como es: solo se pinta el de la cámara elegida (ese se ve aunque la capa esté apagada)
    if ((hay || (M.sel && M.sel.t === 'camara')) && t - tF > 350) { tF = t; firma = 0; for (const p of M.E.piezas) { const g = objs.get(p.id); if (g && tapa(p, g)) firma = (firma * 31 + g.id + Math.round(g.position.x * 20) * 7 + Math.round(g.position.z * 20) * 13 + Math.round(g.position.y * 20) * 17 + Math.round(g.rotation.y * 100) * 19) | 0; } }
    const fin = performance.now() + 4; for (const p of M.E.piezas) { const g = objs.get(p.id), aro = g && g.userData.aro; if (!aro || !g.visible) continue;
      { const e = g.userData.estado, v = M.sel === p || (M.edita && alto) || (motor.caminando ? e === 'crit' : e !== 'off'); if (aro.visible !== v) { aro.visible = v; cambio = true; } }   // el aro del piso avisa el estado: sin dato, o recorriendo sin nada caído, no se dibuja
      if (!CAMBIAN.test(p.t)) continue; const c = g.userData.cuerpo, k = g.userData.campoM;
      if (c) { const e = Math.max(REAL, Math.min(1, P0.copy(g.position).setY(g.position.y + c.position.y).distanceTo(cp) / LEJOS)); if (Math.abs(e - c.scale.x) > 0.02 || (e !== c.scale.x && (e === 1 || e === REAL))) { c.scale.setScalar(e); cambio = true; } }
      if (!k) continue; const ver = M.sel === p ? !motor.caminando : hay && alto; if (k.visible !== ver) { k.visible = ver; cambio = true; } if (!ver) continue; const s = +(M.sel === p), u = k.material.userData.u.uSel; if (u.value !== s) { u.value = s; const m = k.material; m.userData.c = m.userData.c || m.color.clone(); m.color.copy(s ? m.color.set(getComputedStyle(document.documentElement).getPropertyValue('--acc').trim() || AZUL) : m.userData.c); cambio = true; }
      const cl = `${g.position.x},${g.position.z},${g.rotation.y},${firma}`; if (k.userData.clave !== cl && performance.now() < fin) { hacer(p, g, k); k.userData.clave = cl; cambio = true; } }
    return cambio; });
  // con la cámara elegida, cada línea del piso dice qué se distingue y a cuántos metros (en el primer lugar de esa línea que la cámara ve)
  function rotular(p, g, k) { const n = nitidez(p, apertura(p)), A = k.geometry.attributes.position, m = Math.min(180, apertura(p) / 2 - 4) * Math.PI / 180, ve = (u, v) => { const q = (i, j) => (A.getX(j) - A.getX(i)) * (v - A.getZ(i)) - (A.getZ(j) - A.getZ(i)) * (u - A.getX(i)); for (let i = 0; i < A.count; i += 3) { const a = q(i, i + 1), b = q(i + 1, i + 2), c = q(i + 2, i); if ((a >= 0 && b >= 0 && c >= 0) || (a <= 0 && b <= 0 && c <= 0)) return true; } return false; };
    rot.forEach((r, i) => { r.v = null; const d = n[i]; if (d < (p.alcance ?? 25)) for (let j = 0; j < 17 && !r.v; j++) { const a = m * Math.ceil(j / 2) / 8 * (j % 2 ? 1 : -1), u = Math.sin(a) * d, v = Math.cos(a) * d; if (ve(u, v)) { r.v = g.localToWorld(new THREE.Vector3(u, k.position.y, v)); r.e.textContent = `${NIVEL[i]} · ${metros(d)} m`; } } }); }
  motor.despues.push(() => { const p = M.sel, g = p && p.t === 'camara' && objs.get(p.id), k = g && g.userData.campoM, si = k && k.visible && k.userData.clave && !document.documentElement.classList.contains('vecamara'), cl = si ? p.id + k.userData.clave + p.mp + p.apertura : ''; if (cl !== puesta) { puesta = cl; if (si) rotular(p, g, k); }
    for (const r of rot) { const s = si && r.v ? motor.aPantalla(r.v) : null, ver = !!s && s.z < 1; if (r.e.hidden === ver) r.e.hidden = !ver; if (ver) r.e.style.transform = `translate(-50%,-50%) translate(${s.x.toFixed(1)}px,${s.y.toFixed(1)}px)`; } });
  return { campoDe, tapan }; }
