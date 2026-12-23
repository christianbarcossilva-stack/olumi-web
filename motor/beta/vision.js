// Motor común · lo que ve cada cámara, dibujado en el piso (22/12/2026). Se corta en las paredes, en las estibas y en lo que sea alto (campo.js), y se rehace
// solo cuando cambia algo: una pared nueva, una puerta que se abre, un camión que se corre. Con la cámara elegida se ven las distancias de la norma EN 62676-4.
// También el tamaño de cámaras y antenas: de lejos se agrandan para encontrarlas y de cerca quedan en su medida real.
import { THREE } from './nucleo.js?v=32';
import { campo, nitidez } from './campo.js?v=1';
const APERTURA = { bullet: 80, domo: 110, torreta: 100, ptz: 360, ojo: 360, multisensor: 180, lpr: 30, termica: 50, cubo: 110 }, VACIA = new THREE.BufferGeometry(), REAL = 0.4;
const BULTO = new Set(['mueble', 'fila', 'camion', 'chasis', 'rack', 'gabinete', 'ups', 'maquina', 'tanque', 'pallets', 'vehiculo']);
export const apertura = p => Math.min(360, +p.apertura || APERTURA[p.clase] || 90);
// en palabras, para la ficha
export function distingue(p) { const f = n => n.toFixed(n < 10 ? 1 : 0).replace('.', ',').replace(',0', ''), [a, b, , d] = nitidez(p, apertura(p)); return `Una cara se identifica hasta ${f(a)} m y se reconoce hasta ${f(b)} m; que hay alguien se nota hasta ${f(d)} m`; }
// la mancha: pareja y suave; con la cámara elegida, un tono por distancia y una línea donde cambia lo que se distingue
function mancha(color) { const u = { uN: { value: new THREE.Vector4() }, uA: { value: new THREE.Vector2() }, uSel: { value: 0 } }, m = new THREE.MeshBasicMaterial({ color, transparent: true, depthWrite: false, side: THREE.DoubleSide }); m.userData.u = u; m.customProgramCacheKey = () => 'campo';
  m.onBeforeCompile = s => { Object.assign(s.uniforms, u); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vC;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvC = position.xz;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vC; uniform vec4 uN; uniform vec2 uA; uniform float uSel;\nfloat raya(float d, float w) { return 1. - smoothstep(w * .5, w * 1.6, abs(d)); }').replace('#include <color_fragment>', `#include <color_fragment>
  float d = length(vC), w = max(fwidth(d), .003), s = uA.x - abs(atan(vC.x, vC.y)), borde = max(raya(uA.y - d, w), uA.x > 3.1 || s > 1.5 ? 0. : raya(d * sin(max(s, 0.)), w));
  float zona = d < uN.x ? .4 : d < uN.y ? .27 : d < uN.z ? .16 : .08, arco = max(raya(d - uN.x, w), max(raya(d - uN.y, w), raya(d - uN.z, w)));
  diffuseColor.a = mix(max(mix(.13, .05, smoothstep(0., uA.y, d)), borde * .3), max(zona, max(arco * .85, borde * .6)), uSel);`); }; return m; }
export function manchaCampo(cuerpo, p, color) { if (!(p.alcance ?? 25)) return; const k = new THREE.Mesh(VACIA, mancha(color)), g = cuerpo.parent; k.position.y = (+p.piso || 0) + 0.07; k.renderOrder = 1; k.userData.campo = true; g.add(k); g.userData.campoM = k; }

export function vision(M) { const { motor, objs } = M, TAPA = new WeakMap(), tapa = (p, g) => g.userData.segs || BULTO.has(p.t), P0 = new THREE.Vector3(); let firma = 0, tF = -1e9, sel = null;
  // los tramos que tapan de una pieza, en metros del mundo: lo macizo de sus paredes (sin vidrios) o, si es algo alto que ocupa lugar, sus cuatro costados
  function tramos(p, g) { const { x, y, z } = g.position, r = g.rotation.y, k = [x, y, z, r].join(), v = TAPA.get(g); if (v && v.k === k) return v; const c = Math.cos(r), s = Math.sin(r), T = { k, L: [], x0: 1e9, z0: 1e9, x1: -1e9, z1: -1e9 };
    const pon = (a, b, d, e, m, y0, y1) => { const q = [x + a * c + b * s, z - a * s + b * c, x + d * c + e * s, z - d * s + e * c, m, y + y0, y + y1]; T.L.push(q); T.x0 = Math.min(T.x0, q[0], q[2]); T.x1 = Math.max(T.x1, q[0], q[2]); T.z0 = Math.min(T.z0, q[1], q[3]); T.z1 = Math.max(T.z1, q[1], q[3]); };
    const SG = g.userData.segs; if (SG) { for (const q of SG) if (q[9] !== 'vidrio' && q[9] !== 'hoja' && !q[10]) pon(...q.slice(0, 7)); for (const q of SG.altos || []) pon(...q); }
    else { const H = M.huella(g); if (!H.vacia && H.y1 > 1.7 && Math.min(H.hx, H.hz) > 0.15) { const E = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, j]) => [H.cx + i * H.hx, H.cz + j * H.hz]); E.forEach((a, i) => pon(...a, ...E[(i + 1) % 4], 0, H.y0, H.y1)); } }
    TAPA.set(g, T); return T; }
  function hacer(p, g, k) { const piso = g.position.y + (+p.piso || 0), { x, z } = g.position, al = p.alcance ?? 25, ap = apertura(p), S = []; for (const q of M.E.piezas) { const o = q !== p && objs.get(q.id); if (!o || !tapa(q, o)) continue; const T = tramos(q, o); if (T.x0 > x + al || T.x1 < x - al || T.z0 > z + al || T.z1 < z - al) continue; for (const s of T.L) S.push([s[0], s[1], s[2], s[3], s[4], s[5] - piso, s[6] - piso]); }
    const t = campo(S, { x, z, r: g.rotation.y, h: Math.max(0.3, (p.y ?? 3) - (+p.piso || 0)), ap: ap * Math.PI / 180, al }), v = new Float32Array(t.length * 1.5); for (let i = 0; i < t.length; i += 2) { v[i * 1.5] = t[i]; v[i * 1.5 + 2] = t[i + 1]; }
    if (k.geometry !== VACIA) k.geometry.dispose(); k.geometry = new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(v, 3)); const u = k.material.userData.u; u.uN.value.fromArray(nitidez(p, ap)); u.uA.value.set(ap * Math.PI / 360, al); }
  motor.cada.push((dt, t) => { let cambio = false; const cp = motor.cam.position, ver = M.capas().campos !== false && !motor.caminando;
    if (ver && t - tF > 350) { tF = t; firma = 0; for (const p of M.E.piezas) { const g = objs.get(p.id); if (g && tapa(p, g)) firma = (firma * 31 + g.id + Math.round(g.position.x * 20) * 7 + Math.round(g.position.z * 20) * 13 + Math.round(g.position.y * 20) * 17 + Math.round(g.rotation.y * 100) * 19) | 0; } }
    const fin = performance.now() + 4; for (const p of M.E.piezas) { if (p.t !== 'camara' && p.t !== 'ap') continue; const g = objs.get(p.id); if (!g || !g.visible) continue; const c = g.userData.cuerpo, k = g.userData.campoM;
      if (c) { const e = Math.max(REAL, Math.min(1, P0.copy(g.position).setY(g.position.y + c.position.y).distanceTo(cp) / 24)); if (Math.abs(e - c.scale.x) > 0.02 || (e !== c.scale.x && (e === 1 || e === REAL))) { c.scale.setScalar(e); cambio = true; } }
      if (!k) continue; if (k.visible !== ver) { k.visible = ver; cambio = true; } if (!ver) continue; const s = +(M.sel === p), u = k.material.userData.u.uSel; if (u.value !== s) { u.value = s; cambio = true; }
      const cl = `${g.position.x},${g.position.z},${g.rotation.y},${firma}`; if (k.userData.clave !== cl && performance.now() < fin) { hacer(p, g, k); k.userData.clave = cl; cambio = true; } }
    return cambio; }); }
