// Motor común · vehículos que se ven de verdad (17/12, Christian: «que se vean más reales, como hizo Tesla en la nueva versión del software»).
// El criterio es el de la vista nueva de Tesla: la forma de cada vehículo bien hecha, pintura con barniz que refleja el cielo, vidrios oscuros que espejan,
// llantas de metal, faros y stop que se prenden (y de noche alumbran el piso) y una sombra suave de apoyo que los deja «parados» en el suelo.
// Todo va en materiales compartidos: cien autos del mismo color son un solo material, y la hora cambia las luces de todos de una vez.
import { THREE } from './nucleo.js?v=4486656a';

let horaAnt = '';
const PINT = new Map(), M = {}, REF = new Set(), refl = m => { REF.add(m); if (ENV.tex) m.envMap = ENV.tex; return m; }, oscuro = () => document.documentElement.dataset.tema === 'oscuro';
// cuánto brillan las luces según la hora: [faros, stop, luz en el piso]. De día los faros son las luces diurnas; de noche pasan el umbral del resplandor.
const BRILLO = { dia: [2.1, 1.3, 0], manana: [2.2, 1.5, 0.22], tarde: [2.4, 1.6, 0.24], azul: [3.4, 2.2, 0.3], noche: [3.8, 2.4, 0.34] };
export const brilloDe = h => BRILLO[h] || BRILLO.dia;

// pintura de auto: metalizado con barniz encima (el reflejo fino del barniz es lo que hace que un auto se vea auto)
export function pintura(hex = '#c9ced2', o = {}) { const k = hex + (o.mate ? 'm' : ''); let m = PINT.get(k); if (m) return m;
  m = new THREE.MeshPhysicalMaterial({ color: hex, metalness: o.mate ? 0.05 : 0.22, roughness: o.mate ? 0.55 : 0.32, clearcoat: 1, clearcoatRoughness: 0.07, envMapIntensity: 1.15, vertexColors: !!o.vc });
  m.name = 'pintura'; PINT.set(k, m); return refl(m); }
// vidrio polarizado: casi negro, espeja el cielo y lo que tiene alrededor (más a medida que se lo mira de costado)
export function vidrio() { return M.vidrio || (M.vidrio = refl(Object.assign(new THREE.MeshPhysicalMaterial({ color: '#0b1016', metalness: 0, roughness: 0.03, specularIntensity: 1, envMapIntensity: 0.95 }), { name: 'vidrio' }))); }
export function llanta() { return M.llanta || (M.llanta = refl(Object.assign(new THREE.MeshStandardMaterial({ color: '#b9bec4', metalness: 0.92, roughness: 0.24, envMapIntensity: 1.2 }), { name: 'llanta' }))); }
export function goma() { return M.goma || (M.goma = Object.assign(new THREE.MeshStandardMaterial({ color: '#141516', metalness: 0, roughness: 0.86 }), { name: 'goma' })); }
export function cromo() { return M.cromo || (M.cromo = refl(Object.assign(new THREE.MeshStandardMaterial({ color: '#d6dadd', metalness: 1, roughness: 0.12, envMapIntensity: 1.3 }), { name: 'cromo' }))); }
export function plastico() { return M.negro || (M.negro = Object.assign(new THREE.MeshStandardMaterial({ color: '#16181a', metalness: 0.05, roughness: 0.55 }), { name: 'negro' })); }
// luces: sin sombra ni luz propia (se ven igual de prendidas con sol o de noche); la hora sube o baja su brillo. Apagadas, un plástico con reflejo.
// vc: toman el color de cada vértice (los camiones llevan faros blancos, giros ámbar y stop rojos en una sola malla)
function luz(k, hex, vc) { if (!M[k]) horaAnt = '';   // una luz nueva: el próximo cuadro le pone el brillo de la hora
  return M[k] || (M[k] = Object.assign(new THREE.MeshBasicMaterial({ color: hex, vertexColors: !!vc }), { name: k, userData: { base: new THREE.Color(hex) } })); }
export const faro = () => luz('faro', '#fff4e2'), stop = () => luz('stop', '#ff2416'), luces = () => luz('luces', '#ffffff', true);
export function lucesApagadas() { return M.lucesA || (M.lucesA = refl(Object.assign(new THREE.MeshStandardMaterial({ color: '#e2e2e2', vertexColors: true, metalness: 0.25, roughness: 0.16, envMapIntensity: 1.1 }), { name: 'lucesA' }))); }
export function faroApagado() { return M.faroA || (M.faroA = refl(Object.assign(new THREE.MeshStandardMaterial({ color: '#dfe3e6', metalness: 0.85, roughness: 0.12, envMapIntensity: 1.4 }), { name: 'faroA' }))); }
export function stopApagado() { return M.stopA || (M.stopA = refl(Object.assign(new THREE.MeshStandardMaterial({ color: '#6e0f0b', metalness: 0.1, roughness: 0.18, envMapIntensity: 1.2 }), { name: 'stopA' }))); }

// el reflejo de los vehículos: un ambiente propio, como el de un estudio de autos pero con la luz de la hora. Arriba el cielo, una línea de horizonte
// clara y abajo el piso oscuro (esa línea que corre por la chapa y los vidrios es lo que hace que un auto se lea como auto), y unas franjas de luz
// que dejan brillos largos en el barniz. Uno por momento del día, armados una sola vez con la placa de video.
const ENV = { r: null, tex: null, por: {} }, AMB_H = {
  dia: { alto: [0.62, 0.78, 1.05], hor: [1.25, 1.24, 1.18], piso: [0.16, 0.16, 0.17], luz: 3.2, k: 1 },
  manana: { alto: [0.55, 0.68, 0.95], hor: [1.45, 1.08, 0.78], piso: [0.14, 0.12, 0.11], luz: 2.6, k: 0.95 }, tarde: { alto: [0.45, 0.56, 0.82], hor: [1.5, 0.98, 0.62], piso: [0.14, 0.11, 0.1], luz: 2.4, k: 0.95 },
  azul: { alto: [0.07, 0.1, 0.22], hor: [0.32, 0.24, 0.38], piso: [0.03, 0.03, 0.045], luz: 0.9, k: 0.8 },
  noche: { alto: [0.03, 0.034, 0.045], hor: [0.13, 0.125, 0.12], piso: [0.02, 0.02, 0.022], luz: 0.7, k: 0.75 } };
function armarAmbiente(r, h) { const A = AMB_H[h], s = new THREE.Scene(), v = q => new THREE.Vector3(...q);
  s.add(new THREE.Mesh(new THREE.SphereGeometry(40, 48, 24), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, uniforms: { alto: { value: v(A.alto) }, hor: { value: v(A.hor) }, piso: { value: v(A.piso) } },
    vertexShader: 'varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: 'uniform vec3 alto, hor, piso; varying vec3 vP; void main(){ float y = normalize(vP).y; vec3 c = y > 0.0 ? mix(hor, alto, pow(y, 0.55)) : mix(hor * 0.5, piso, smoothstep(0.0, 0.1, -y)); gl_FragColor = vec4(c, 1.0); }' })));
  // franjas de luz arriba (de noche, faroles cálidos)
  const L = new THREE.MeshBasicMaterial({ color: h === 'noche' || h === 'azul' ? new THREE.Color(1, 0.78, 0.5).multiplyScalar(A.luz) : new THREE.Color(1, 1, 1).multiplyScalar(A.luz), side: THREE.DoubleSide });
  for (const [x, z, w, d] of [[0, -6, 26, 2.2], [-9, 8, 3, 20], [11, 5, 2.4, 16]]) { const k = new THREE.Mesh(new THREE.PlaneGeometry(w, d).rotateX(Math.PI / 2), L); k.position.set(x, 18, z); s.add(k); }
  const pm = new THREE.PMREMGenerator(r), t = pm.fromScene(s, 0.015, 0.1, 100).texture; pm.dispose(); s.traverse(k => { if (k.geometry) k.geometry.dispose(); if (k.material) k.material.dispose(); }); return t; }
// se llama una vez con el renderer del motor (y de nuevo si el navegador devuelve el contexto de la placa de video)
export function reflejo(renderer) { ENV.r = renderer; ENV.por = {}; ENV.tex = null; horaAnt = '';
  if (!ENV.escucha) { ENV.escucha = true; renderer.domElement.addEventListener('webglcontextrestored', () => reflejo(renderer)); } }
function ambienteDe(h) { if (!ENV.r || !AMB_H[h]) return null; try { return ENV.por[h] || (ENV.por[h] = armarAmbiente(ENV.r, h)); } catch (e) { return null; } }

// los vehículos del catálogo (modelos .glb hechos por nosotros) con los materiales de acá: color de la pieza en la pintura, luces prendidas o no
export const reflejar = refl;   // para materiales de otros archivos (la cabina de los camiones, los metales del estacionamiento)
export function realzar(m, color, prendido) { const cambia = { vidrio: vidrio, llanta: llanta, goma: goma, cromo: cromo, negro: plastico, faro: prendido ? faro : faroApagado, stop: prendido ? stop : stopApagado };
  m.traverse(k => { if (!k.isMesh) return; const L = [].concat(k.material).map(q => { if (!q) return q; if (q.name === 'pintura') return pintura(color || '#' + q.color.getHexString()); const f = cambia[q.name]; return f ? f() : q; }); k.material = Array.isArray(k.material) ? L : L[0]; }); return m; }

// sombra de apoyo: un rectángulo redondeado y difuso, más oscuro justo debajo (donde no llega ni la luz del cielo). Una sola textura para todos.
let texSom = null;
function texSombra() { if (texSom) return texSom; const c = document.createElement('canvas'); c.width = 128; c.height = 64; const x = c.getContext('2d');
  const capa = (pad, rad, blur, a) => { x.filter = `blur(${blur}px)`; x.fillStyle = `rgba(0,0,0,${a})`; x.beginPath(); x.roundRect ? x.roundRect(pad, pad * 0.5, 128 - pad * 2, 64 - pad, rad) : x.rect(pad, pad * 0.5, 128 - pad * 2, 64 - pad); x.fill(); };
  capa(16, 18, 7, 0.55); capa(24, 12, 4, 0.5); x.filter = 'none'; texSom = new THREE.CanvasTexture(c); texSom.colorSpace = THREE.SRGBColorSpace; return texSom; }
export function matSombra() { return M.sombra || (M.sombra = new THREE.MeshBasicMaterial({ map: texSombra(), color: 0x000000, transparent: true, opacity: 0.62, depthWrite: false, toneMapped: false, fog: false, polygonOffset: true, polygonOffsetFactor: -10, polygonOffsetUnits: -10 })); }
// la geometría de la sombra para un vehículo de largo × ancho (metros, largo sobre x), un poco más grande que la carrocería
const GEO = new Map(), geo = (k, f) => GEO.get(k) || GEO.set(k, f()).get(k);   // una geometría por medida, compartida (y nunca se tira)
export function geoSombra(largo, ancho, x = 0) { return geo(['s', largo, ancho, x].join(), () => new THREE.PlaneGeometry(largo * 1.16, ancho * 1.5).rotateX(-Math.PI / 2).translate(x, 0.035, 0)); }
export function sombraAuto(largo, ancho, x = 0) { const k = new THREE.Mesh(geoSombra(largo, ancho, x), matSombra()); k.renderOrder = 1; k.raycast = () => {}; k.userData.noChoca = k.userData.noPica = true; return k; }

// la luz de los faros en el piso, adelante del vehículo (de madrugada y de noche): un abanico que se apaga hacia la punta
let texHaz = null;
export function matHaz() { if (M.haz) return M.haz; horaAnt = ''; if (!texHaz) { const c = document.createElement('canvas'); c.width = 128; c.height = 64; const x = c.getContext('2d'), g = x.createLinearGradient(0, 0, 128, 0);
    g.addColorStop(0, 'rgba(255,255,255,0.95)'); g.addColorStop(0.35, 'rgba(255,255,255,0.5)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.filter = 'blur(5px)'; x.beginPath(); x.moveTo(6, 26); x.lineTo(122, 4); x.lineTo(122, 60); x.lineTo(6, 38); x.closePath(); x.fill(); texHaz = new THREE.CanvasTexture(c); }
  return (M.haz = new THREE.MeshBasicMaterial({ map: texHaz, color: '#ffe9c4', transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -12, polygonOffsetUnits: -12 })); }
// x0 = dónde están los faros (metros desde el centro, hacia +x)
export function hazFaros(x0, ancho) { const k = new THREE.Mesh(geo(['h', x0, ancho].join(), () => new THREE.PlaneGeometry(14, ancho * 3.4).rotateX(-Math.PI / 2).translate(x0 + 6.6, 0.05, 0)), matHaz()); k.renderOrder = 2; k.raycast = () => {}; k.userData.noChoca = k.userData.noPica = true; return k; }

// la hora prende y apaga las luces de todos los vehículos: se llama cada cuadro y solo trabaja cuando cambió la hora (o el tema)
export function ponerLuces(hora) { const k = hora + (oscuro() ? 'o' : 'c'); if (k === horaAnt) return false; horaAnt = k; const [f, s, h] = brilloDe(hora);
  if (M.faro) M.faro.color.copy(M.faro.userData.base).multiplyScalar(f); if (M.stop) M.stop.color.copy(M.stop.userData.base).multiplyScalar(s); if (M.luces) M.luces.color.setScalar(Math.max(1, f * 0.85));
  if (M.haz) { M.haz.opacity = h; M.haz.visible = h > 0; }
  const t = ambienteDe(AMB_H[hora] ? hora : oscuro() ? 'noche' : 'dia'); if (t && t !== ENV.tex) { ENV.tex = t; for (const m of REF) { m.envMap = t; m.needsUpdate = true; } } return true; }
// para las piezas que se arman después del primer cuadro: que salgan ya con la hora puesta
export function lucesAlDia(hora) { horaAnt = ''; ponerLuces(hora); }
