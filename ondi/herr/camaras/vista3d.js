/* Ondi Cámaras · lo que ve cada cámara, en 3D.
   La escena sale del proyecto (paredes, estanterías, contenedores, personas reales con esqueleto y autos con su patente
   uruguaya del Mercosur de 40 × 13 cm). La foto se saca como la saca la cámara:
   1) se dibuja la escena sin deformar, con más resolución que la del sensor, abarcando lo que ve la lente;
   2) cada píxel del sensor junta la luz de su cuadradito (varias muestras por píxel) siguiendo la proyección de la lente
      (la misma de optica.js): así la cara o la patente quedan con los píxeles que tienen de verdad;
   3) la cámara ajusta la exposición (como su control automático), agrega ruido según la luz que le llega y, de noche con
      infrarrojo, queda en blanco y negro con la luz que cae con la distancia: en el alcance de la hoja la señal apenas
      se separa del ruido. */
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/GLTFLoader.js';
import { clone as clonar } from 'three/addons/SkeletonUtils.js';
import { RoomEnvironment } from 'three/addons/RoomEnvironment.js';
import { pose as poseDe, aCamara, ppmEn, nivelDe, RAD } from './optica.js?v=4';
import { PERSONAS, VEHICULOS, TIPOS_OBST } from './estado.js?v=4';

let R = null, AV = null, ENV = null, flota = false, maxTex = 4096, base = '';
const GLB = {}, TEX = {};
let escena = null, firma = '', S = null;   // S: lo armado (luces, personas, vehículos, sólidos)
const cam3 = new THREE.PerspectiveCamera(50, 1, 0.05, 2000);
let rtSrc = null, rtProbe = null, quad = null, matSensor = null, escenaQuad = null, camQuad = null;
let expoUlt = { dia: null, noche: null }, MPX = 0;

export async function preparar({ base: b, progreso = () => {} }) {
  if (R) return; base = b;
  const cv = document.createElement('canvas');
  R = new THREE.WebGLRenderer({ canvas: cv, antialias: false, preserveDrawingBuffer: true, alpha: false, powerPreference: 'high-performance' });
  R.toneMapping = THREE.NoToneMapping; R.outputColorSpace = THREE.LinearSRGBColorSpace; R.shadowMap.enabled = true; R.shadowMap.type = THREE.PCFSoftShadowMap;
  const gl = R.getContext(); flota = R.capabilities.isWebGL2 && !!gl.getExtension('EXT_color_buffer_float');
  maxTex = Math.min(R.capabilities.maxTextureSize || 4096, 8192, gl.getParameter(gl.MAX_RENDERBUFFER_SIZE) || 4096);
  rtSrc = new THREE.WebGLRenderTarget(16, 16, { type: flota ? THREE.HalfFloatType : THREE.UnsignedByteType, depthBuffer: true, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: false });
  rtProbe = new THREE.WebGLRenderTarget(128, 72, { type: flota ? THREE.FloatType : THREE.UnsignedByteType, depthBuffer: true });
  const pm = new THREE.PMREMGenerator(R); ENV = pm.fromScene(new RoomEnvironment(), 0.04).texture; pm.dispose();
  armarSensor();
  const todos = [...PERSONAS, ...VEHICULOS], loader = new GLTFLoader(); let n = 0;
  progreso(`Cargando personas y vehículos 3D (0 de ${todos.length})…`);
  await Promise.all(todos.map(async q => { try { const g = await loader.loadAsync(base + q.archivo); g.scene.traverse(o => { for (const m of [].concat(o.material || [])) for (const k in m) if (m[k] && m[k].isTexture) m[k].userData.glb = true; }); GLB[q.id] = g.scene; } catch (e) { GLB[q.id] = null; } n++; progreso(`Cargando personas y vehículos 3D (${n} de ${todos.length})…`); }));
  try { AV = await import('../../../motor/avatar.js?v=1'); } catch (e) { AV = null; }
  progreso('Armando la escena…');
}

/* ---------- texturas hechas acá (sin archivos) ---------- */
function ruido(g, w, h, base, amp, grano = 1, semilla = 1) { const id = g.getImageData(0, 0, w, h), d = id.data; let s = semilla * 9301 + 49297;
  const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < d.length; i += 4) { const n = (rnd() - 0.5) * amp; d[i] = Math.max(0, Math.min(255, d[i] + n)); d[i + 1] = Math.max(0, Math.min(255, d[i + 1] + n)); d[i + 2] = Math.max(0, Math.min(255, d[i + 2] + n * 0.95)); }
  g.putImageData(id, 0, 0); }
function textura(clave, w, h, pintar, rep = 1) { if (TEX[clave]) return TEX[clave]; const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); pintar(g, w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = R.capabilities.getMaxAnisotropy(); TEX[clave] = t; return t; }
function manchas(g, w, h, n, col, amp, tam) { for (let i = 0; i < n; i++) { const x = Math.random() * w, y = Math.random() * h, r = tam * (0.4 + Math.random()), gr = g.createRadialGradient(x, y, 0, x, y, r);
    gr.addColorStop(0, `rgba(${col},${amp * Math.random()})`); gr.addColorStop(1, `rgba(${col},0)`); g.fillStyle = gr; for (const dx of [-w, 0, w]) for (const dy of [-h, 0, h]) { g.save(); g.translate(dx, dy); g.fillRect(x - r, y - r, 2 * r, 2 * r); g.restore(); } } }
const PISO_T = {
  hormigon: (g, w, h) => { g.fillStyle = '#a7a39b'; g.fillRect(0, 0, w, h); manchas(g, w, h, 40, '80,76,70', 0.12, 220); manchas(g, w, h, 30, '215,211,203', 0.10, 180); ruido(g, w, h, 0, 26, 1, 3);
    g.strokeStyle = 'rgba(70,68,64,.5)'; g.lineWidth = 2.5; g.beginPath(); g.moveTo(0, 1); g.lineTo(w, 1); g.moveTo(1, 0); g.lineTo(1, h); g.stroke(); },
  asfalto: (g, w, h) => { g.fillStyle = '#4a4c4e'; g.fillRect(0, 0, w, h); manchas(g, w, h, 36, '28,29,30', 0.16, 240); manchas(g, w, h, 24, '120,120,118', 0.07, 200);
    for (let i = 0; i < 26000; i++) { const v = 55 + Math.random() * 110; g.fillStyle = `rgba(${v},${v},${v - 4},${0.25 + Math.random() * 0.35})`; const t = Math.random() < 0.85 ? 1 : 2; g.fillRect(Math.random() * w, Math.random() * h, t, t); } ruido(g, w, h, 0, 20, 1, 5); },
  pasto: (g, w, h) => { g.fillStyle = '#62743f'; g.fillRect(0, 0, w, h); manchas(g, w, h, 40, '70,90,40', 0.25, 160); manchas(g, w, h, 30, '140,150,90', 0.18, 140);
    for (let i = 0; i < 16000; i++) { g.strokeStyle = `rgba(${55 + Math.random() * 60},${80 + Math.random() * 60},${30 + Math.random() * 25},.55)`; const x = Math.random() * w, y = Math.random() * h; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.random() * 3 - 1.5, y - 3 - Math.random() * 5); g.stroke(); } ruido(g, w, h, 0, 16, 1, 7); },
  ceramica: (g, w, h) => { g.fillStyle = '#d6cfc2'; g.fillRect(0, 0, w, h); const n = 4, p = w / n; for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { const v = Math.random() * 10 - 5; g.fillStyle = `rgb(${214 + v},${207 + v},${194 + v})`; g.fillRect(i * p + 2, j * p + 2, p - 4, p - 4); }
    ruido(g, w, h, 0, 10, 1, 9); g.strokeStyle = '#a39b8e'; g.lineWidth = 4; for (let i = 0; i <= n; i++) { g.beginPath(); g.moveTo(i * p, 0); g.lineTo(i * p, h); g.moveTo(0, i * p); g.lineTo(w, i * p); g.stroke(); } }
};
const PISO_TAM = { hormigon: 4, asfalto: 4, pasto: 3, ceramica: 2.4 };
const texBloque = () => textura('bloque', 512, 512, (g, w, h) => { g.fillStyle = '#d9d5cc'; g.fillRect(0, 0, w, h); const bw = w / 4, bh = h / 8;
  for (let j = 0; j < 8; j++) for (let i = -1; i < 5; i++) { const x = i * bw + (j % 2 ? bw / 2 : 0), v = Math.random() * 12 - 6; g.fillStyle = `rgb(${217 + v},${213 + v},${204 + v})`; g.fillRect(x + 2, j * bh + 2, bw - 4, bh - 4); }
  ruido(g, w, h, 0, 14, 1, 11); });
const texChapa = () => textura('chapa', 256, 64, (g, w, h) => { for (let x = 0; x < w; x++) { const v = 0.75 + 0.25 * Math.sin(x / w * Math.PI * 2 * 12); g.fillStyle = `rgba(255,255,255,${v})`; g.fillRect(x, 0, 1, h); } });
const texCarton = () => textura('carton', 256, 256, (g, w, h) => { g.fillStyle = '#b58a57'; g.fillRect(0, 0, w, h); ruido(g, w, h, 0, 18, 1, 13); g.fillStyle = 'rgba(80,55,30,.35)'; g.fillRect(0, h * 0.46, w, h * 0.08); g.fillStyle = 'rgba(255,255,255,.5)'; g.fillRect(w * 0.12, h * 0.15, w * 0.3, h * 0.16); });

/* patente uruguaya del Mercosur: 400 × 130 mm, franja azul con «URUGUAY», bandera a la derecha, letras negras */
function texPatente(txt) { const k = 'pat:' + txt; if (TEX[k]) return TEX[k];
  const c = document.createElement('canvas'), mm = 2.5, w = 400 * mm, h = 130 * mm; c.width = w; c.height = h; const g = c.getContext('2d');
  g.fillStyle = '#f4f4f1'; g.beginPath(); g.roundRect(0, 0, w, h, 10 * mm); g.fill(); g.lineWidth = 2.2 * mm; g.strokeStyle = '#1a1a1a'; g.beginPath(); g.roundRect(1.4 * mm, 1.4 * mm, w - 2.8 * mm, h - 2.8 * mm, 8 * mm); g.stroke();
  g.fillStyle = '#1c3f94'; g.beginPath(); g.roundRect(2.6 * mm, 2.6 * mm, w - 5.2 * mm, 29 * mm, [7 * mm, 7 * mm, 0, 0]); g.fill();
  g.fillStyle = '#fff'; g.font = `700 ${17 * mm}px Arial, Helvetica, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('URUGUAY', w / 2, 17.5 * mm);
  // Mercosur: arco y estrellas a la izquierda
  g.strokeStyle = '#fff'; g.lineWidth = 1.6 * mm; g.beginPath(); g.arc(24 * mm, 24 * mm, 11 * mm, Math.PI * 1.1, Math.PI * 1.9); g.stroke(); g.fillStyle = '#fff'; for (const [x, y] of [[19, 15], [26, 12], [31, 17], [24, 20]]) { g.beginPath(); g.arc(x * mm, y * mm, 1.5 * mm, 0, 7); g.fill(); }
  // bandera de Uruguay a la derecha
  const bx = w - 44 * mm, by = 8 * mm, bw = 33 * mm, bh = 19 * mm; g.fillStyle = '#fff'; g.fillRect(bx, by, bw, bh); g.fillStyle = '#0038a8'; for (let i = 1; i < 9; i += 2) g.fillRect(bx, by + i * bh / 9, bw, bh / 9);
  g.fillStyle = '#fff'; g.fillRect(bx, by, bw * 0.42, bh * 5 / 9); g.fillStyle = '#fcd116'; g.beginPath(); g.arc(bx + bw * 0.21, by + bh * 5 / 18, bh * 0.17, 0, 7); g.fill();
  // código QR chico a la izquierda (inventado)
  let s = 0; for (const ch of txt) s = (s * 31 + ch.charCodeAt(0)) % 9973; const qx = 10 * mm, qy = 50 * mm, q = 2.2 * mm; g.fillStyle = '#111';
  for (let i = 0; i < 11; i++) for (let j = 0; j < 11; j++) { s = (s * 1103 + 12345) % 9973; const borde = (i < 3 && j < 3) || (i > 7 && j < 3) || (i < 3 && j > 7); if (borde ? (i % 2 === 0 || j % 2 === 0) : s % 3 === 0) g.fillRect(qx + i * q, qy + j * q, q, q); }
  // las letras: tipografía angosta de unos 65 mm de alto, negras
  g.fillStyle = '#111'; g.textBaseline = 'alphabetic'; g.font = `700 ${66 * mm}px "Arial Narrow", "Roboto Condensed", "Helvetica Neue", Arial, sans-serif`; g.save(); g.translate(w / 2 + 12 * mm, 112 * mm);
  const tw = g.measureText(txt).width, sx = Math.min(1, (300 * mm) / tw); g.scale(sx, 1); g.textAlign = 'center'; g.fillText(txt, 0, 0); g.restore();
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = R.capabilities.getMaxAnisotropy(); TEX[k] = t; return t; }

/* caja con las UV en metros (para que las texturas tengan su tamaño real) */
function caja(w, h, d, tile = 1) { const g = new THREE.BoxGeometry(w, h, d), uv = g.attributes.uv, dims = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]];
  for (let f = 0; f < 6; f++) for (let v = 0; v < 4; v++) { const i = f * 4 + v; uv.setXY(i, uv.getX(i) * dims[f][0] / tile, uv.getY(i) * dims[f][1] / tile); } return g; }
const sombra = o => { o.castShadow = true; o.receiveShadow = true; return o; };
const hash = s => { let h = 2166136261; for (const c of String(s)) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; };

/* ---------- la escena del proyecto ---------- */
function armar(P) {
  const f = JSON.stringify([P.plano.ancho, P.plano.alto, P.plano.lugar, P.plano.piso, P.paredes, P.obstaculos, P.personas, P.vehiculos]);
  if (f === firma && escena) return; firma = f;
  if (escena) { const fijas = new Set(Object.values(TEX)); escena.traverse(o => { if (o.geometry && !o.isSkinnedMesh) o.geometry.dispose();   // lo de la escena anterior se suelta de la placa de video
    for (const m of [].concat(o.material || [])) { for (const k of ['map', 'emissiveMap']) if (m[k] && !fijas.has(m[k]) && !(m[k].userData && m[k].userData.glb)) m[k].dispose(); if (m.userData && m.userData.propio) m.dispose(); } }); }
  escena = new THREE.Scene(); escena.environment = ENV; S = { solidos: [], personas: new Map(), vehiculos: new Map(), placas: [] };
  const pl = P.plano, adentro = pl.lugar === 'interior', A = pl.ancho, B = pl.alto;
  // piso del plano y terreno alrededor
  const piso = pl.piso || 'hormigon', tp = textura('piso:' + piso, 1024, 1024, PISO_T[piso] || PISO_T.hormigon).clone(); tp.needsUpdate = true; tp.repeat.set(A / PISO_TAM[piso], B / PISO_TAM[piso]);
  const mp = new THREE.MeshStandardMaterial({ map: tp, roughness: piso === 'ceramica' ? 0.55 : 0.92, metalness: 0, envMapIntensity: 0.4 });
  const suelo = new THREE.Mesh(new THREE.PlaneGeometry(A, B), mp); suelo.rotation.x = -Math.PI / 2; suelo.position.set(A / 2, 0, B / 2); suelo.receiveShadow = true; escena.add(suelo);
  const tt = textura('piso:pasto', 1024, 1024, PISO_T.pasto).clone(); tt.needsUpdate = true; tt.repeat.set(600 / 9, 600 / 9);
  const afuera = new THREE.Mesh(new THREE.PlaneGeometry(600, 600), new THREE.MeshStandardMaterial({ map: tt, color: '#aab49c', roughness: 1, envMapIntensity: 0.25 })); afuera.rotation.x = -Math.PI / 2; afuera.position.set(A / 2, -0.012, B / 2); afuera.receiveShadow = true; escena.add(afuera);
  // cielo
  const cielo = new THREE.Mesh(new THREE.SphereGeometry(1400, 32, 16), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, uniforms: { alto: { value: new THREE.Color() }, hor: { value: new THREE.Color() }, piso: { value: new THREE.Color() }, k: { value: 1 } },
    vertexShader: 'varying vec3 vD; void main(){ vD = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: 'uniform vec3 alto, hor, piso; uniform float k; varying vec3 vD; void main(){ float y = vD.y; vec3 c = y > 0.0 ? mix(hor, alto, pow(min(1.0, y * 1.6), 0.6)) : mix(hor, piso, min(1.0, -y * 8.0)); gl_FragColor = vec4(c * k, 1.0); }' }));
  cielo.position.set(A / 2, 0, B / 2); cielo.renderOrder = -1; escena.add(cielo); S.cielo = cielo;
  // paredes
  const mBloque = new THREE.MeshStandardMaterial({ map: texBloque(), roughness: 0.88, envMapIntensity: 0.35 }), mMuro = new THREE.MeshStandardMaterial({ map: textura('piso:hormigon', 1024, 1024, PISO_T.hormigon), color: '#d8d4cc', roughness: 0.9, envMapIntensity: 0.3 });
  let techo = 3;
  for (const w of P.paredes) { const L = Math.hypot(w.b[0] - w.a[0], w.b[1] - w.a[1]); if (L < 0.02) continue; const g = sombra(new THREE.Mesh(caja(L, w.alto, w.grosor || 0.2, 1.6), w.alto < 2.2 ? mMuro : mBloque));
    g.position.set((w.a[0] + w.b[0]) / 2, w.alto / 2, (w.a[1] + w.b[1]) / 2); g.rotation.y = -Math.atan2(w.b[1] - w.a[1], w.b[0] - w.a[0]); escena.add(g); S.solidos.push(g); techo = Math.max(techo, w.alto); }
  // obstáculos (y techos: una losa de chapa con luminarias, que hace sombra y deja adentro la luz de afuera)
  for (const o of P.obstaculos) { const g = o.tipo === 'techo' ? techoDe(o) : obstaculo(o); g.position.set(o.x, 0, o.y); g.rotation.y = -(o.rot || 0) * RAD; escena.add(g); if (o.tipo !== 'techo') S.solidos.push(g); }
  arboles(A, B);
  // techo (bajo techo)
  if (adentro) { const t = new THREE.Mesh(new THREE.PlaneGeometry(A, B), new THREE.MeshStandardMaterial({ color: '#d8d8d4', roughness: 0.95 })); t.rotation.x = Math.PI / 2; t.position.set(A / 2, techo, B / 2); t.receiveShadow = true; escena.add(t); S.techo = techo;
    const mPan = new THREE.MeshBasicMaterial({ color: '#fffdf5' }); for (let x = 3; x < A; x += 6) for (let z = 3; z < B; z += 6) { const p = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 0.3), mPan); p.rotation.x = Math.PI / 2; p.position.set(x, techo - 0.02, z); escena.add(p); } }
  // personas
  P.personas.forEach(h => { const g = persona(h); if (g) { escena.add(g.g); S.personas.set(h.id, g); } });
  // vehículos
  P.vehiculos.forEach(v => { const g = vehiculo(v); if (g) { escena.add(g.g); S.vehiculos.set(v.id, g); S.solidos.push(g.g); } });
  // luces
  const sol = new THREE.DirectionalLight('#fff1dc', 3); sol.castShadow = true; const mx = Math.max(A, B) / 2 + 20; Object.assign(sol.shadow.camera, { left: -mx, right: mx, top: mx, bottom: -mx, near: 1, far: 400 });
  sol.shadow.mapSize.set(Math.max(A, B) > 70 ? 4096 : 2048, Math.max(A, B) > 70 ? 4096 : 2048); sol.shadow.bias = -0.0004; sol.shadow.normalBias = 0.03; sol.position.set(A / 2 - 60, 110, B / 2 + 80); sol.target.position.set(A / 2, 0, B / 2); escena.add(sol, sol.target);
  const hemi = new THREE.HemisphereLight('#cfe0f5', '#8a7a62', 0.9); escena.add(hemi);
  const ir = new THREE.SpotLight('#ffffff', 1, 0, 1, 0.45, 2); ir.castShadow = true; ir.shadow.mapSize.set(1024, 1024); ir.shadow.bias = -0.0006; ir.shadow.camera.near = 0.2; escena.add(ir, ir.target);
  S.sol = sol; S.hemi = hemi; S.ir = ir; S.adentro = adentro;
}
function techoDe(o) { const g = new THREE.Group(), ch = texChapa().clone(), tp = textura('piso:hormigon', 1024, 1024, PISO_T.hormigon).clone(); tp.needsUpdate = true; tp.repeat.set(o.w / 4, o.l / 4);
  const piso = new THREE.Mesh(new THREE.PlaneGeometry(o.w, o.l), new THREE.MeshStandardMaterial({ map: tp, roughness: 0.75, envMapIntensity: 0.4 })); piso.rotation.x = -Math.PI / 2; piso.position.y = 0.003; piso.receiveShadow = true; g.add(piso); ch.needsUpdate = true; ch.repeat.set(o.w / 1.2, 1); ch.rotation = Math.PI / 2;
  const losa = sombra(new THREE.Mesh(new THREE.BoxGeometry(o.w, 0.25, o.l), new THREE.MeshStandardMaterial({ color: '#c9ccce', map: ch, roughness: 0.55, metalness: 0.35 }))); losa.position.y = o.alto + 0.125; g.add(losa);
  const mPan = new THREE.MeshBasicMaterial({ color: '#fffaf0' }), n = Math.max(1, Math.round(o.w / 6)), m = Math.max(1, Math.round(o.l / 6));
  const pan = new THREE.InstancedMesh(new THREE.BoxGeometry(1.4, 0.06, 0.32), mPan, n * m), M = new THREE.Matrix4(); let k = 0;
  for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) pan.setMatrixAt(k++, M.makeTranslation(-o.w / 2 + (i + 0.5) * o.w / n, o.alto - 0.04, -o.l / 2 + (j + 0.5) * o.l / m)); pan.instanceMatrix.needsUpdate = true; g.add(pan);
  // vigas
  const mV = new THREE.MeshStandardMaterial({ color: '#7f868c', roughness: 0.6, metalness: 0.4 }), nv = Math.max(2, Math.round(o.w / 5)), vig = new THREE.InstancedMesh(new THREE.BoxGeometry(0.18, 0.45, o.l), mV, nv + 1);
  for (let i = 0; i <= nv; i++) vig.setMatrixAt(i, M.makeTranslation(-o.w / 2 + i * o.w / nv, o.alto - 0.22, 0)); vig.instanceMatrix.needsUpdate = true; sombra(vig); g.add(vig);
  return g; }
// árboles alrededor del predio: solo para que el horizonte no sea un campo vacío (no son datos del lugar)
function arboles(A, B) { let s = 12345; const r = () => ((s = (s * 16807) % 2147483647) / 2147483647); const pts = [];
  for (let i = 0; i < 400 && pts.length < 150; i++) { const a = r() * Math.PI * 2, d = 28 + r() * 70, x = A / 2 + Math.cos(a) * (A / 2 + d), z = B / 2 + Math.sin(a) * (B / 2 + d); pts.push([x, z, 0.75 + r() * 0.7, r()]); }
  const tron = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.12, 0.2, 3, 6), new THREE.MeshStandardMaterial({ color: '#5b4632', roughness: 1 }), pts.length);
  const copa = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(2.4, 1), new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 1, flatShading: true }), pts.length), M = new THREE.Matrix4(), c = new THREE.Color();
  pts.forEach(([x, z, k, t], i) => { tron.setMatrixAt(i, new THREE.Matrix4().compose(new THREE.Vector3(x, 1.5 * k, z), new THREE.Quaternion(), new THREE.Vector3(k, k, k)));
    copa.setMatrixAt(i, new THREE.Matrix4().compose(new THREE.Vector3(x, (3 + 1.6) * k, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(t, t * 3, 0)), new THREE.Vector3(k * (1 + t * 0.3), k * (1.15 + t * 0.4), k)));
    copa.setColorAt(i, c.setHSL(0.24 + t * 0.06, 0.32, 0.2 + t * 0.08)); });
  tron.instanceMatrix.needsUpdate = copa.instanceMatrix.needsUpdate = true; copa.instanceColor.needsUpdate = true; copa.castShadow = true; escena.add(tron, copa); }
function obstaculo(o) { const g = new THREE.Group(), w = o.w, l = o.l, h = o.alto, t = o.tipo, s = hash(o.id);
  if (t === 'estanteria') { // estantería de pallets: parantes azules, largueros naranja y carga en cada nivel
    const bahia = Math.max(1, Math.round(w / 2.7)), bw = w / bahia, niveles = Math.max(1, Math.floor((h - 0.2) / 1.55)), ph = (h - 0.15) / niveles;
    const mPar = new THREE.MeshStandardMaterial({ color: '#1f4fa3', roughness: 0.5, metalness: 0.3 }), mLar = new THREE.MeshStandardMaterial({ color: '#e46a17', roughness: 0.5, metalness: 0.3 }), mCar = new THREE.MeshStandardMaterial({ map: texCarton(), roughness: 0.9 }), mPal = new THREE.MeshStandardMaterial({ color: '#9c7a4f', roughness: 0.95 });
    const par = new THREE.InstancedMesh(new THREE.BoxGeometry(0.09, h, 0.09), mPar, (bahia + 1) * 2), lar = new THREE.InstancedMesh(new THREE.BoxGeometry(bw - 0.09, 0.12, 0.06), mLar, bahia * (niveles + 1) * 2);
    const car = new THREE.InstancedMesh(caja(1, 1, 1, 1), mCar, bahia * niveles * 2), pal = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 0.14, 1), mPal, bahia * niveles * 2), M = new THREE.Matrix4(); let ip = 0, il = 0, ic = 0;
    for (let i = 0; i <= bahia; i++) for (const z of [-l / 2 + 0.05, l / 2 - 0.05]) par.setMatrixAt(ip++, M.makeTranslation(-w / 2 + i * bw, h / 2, z));
    for (let i = 0; i < bahia; i++) for (let k = 0; k <= niveles; k++) for (const z of [-l / 2 + 0.05, l / 2 - 0.05]) lar.setMatrixAt(il++, M.makeTranslation(-w / 2 + (i + 0.5) * bw, 0.15 + k * ph, z));
    let rnd = s; const r = () => ((rnd = (rnd * 1103515245 + 12345) >>> 0) % 1000) / 1000;
    for (let i = 0; i < bahia; i++) for (let k = 0; k < niveles; k++) for (let j = 0; j < 2; j++) { if (r() < 0.12) continue; const cx = -w / 2 + (i + 0.27 + j * 0.46) * bw, y = 0.21 + k * ph, cw = bw * 0.4, ch = (ph - 0.35) * (0.7 + r() * 0.3), cd = l - 0.15;
      pal.setMatrixAt(ic, new THREE.Matrix4().compose(new THREE.Vector3(cx, y + 0.07, 0), new THREE.Quaternion(), new THREE.Vector3(cw, 1, cd)));
      car.setMatrixAt(ic++, new THREE.Matrix4().compose(new THREE.Vector3(cx, y + 0.14 + ch / 2, 0), new THREE.Quaternion(), new THREE.Vector3(cw * 0.96, ch, cd * 0.96))); }
    car.count = pal.count = ic; for (const m of [par, lar, car, pal]) { sombra(m); m.instanceMatrix.needsUpdate = true; g.add(m); } return g; }
  if (t === 'contenedor') { const cols = ['#9a3324', '#1f5c99', '#2f6b4f', '#b07c25', '#6b6f75'], ch = texChapa().clone(); ch.needsUpdate = true; ch.repeat.set(w / 1.2, 1);
    const m = sombra(new THREE.Mesh(new THREE.BoxGeometry(w, h, l), new THREE.MeshStandardMaterial({ color: cols[s % cols.length], map: ch, roughness: 0.6, metalness: 0.25 }))); m.position.y = h / 2; g.add(m); return g; }
  if (t === 'caja') { const pal = sombra(new THREE.Mesh(new THREE.BoxGeometry(w, 0.15, l), new THREE.MeshStandardMaterial({ color: '#9c7a4f', roughness: 0.95 }))); pal.position.y = 0.075; g.add(pal);
    const c = sombra(new THREE.Mesh(caja(w * 0.97, h - 0.15, l * 0.97, 1), new THREE.MeshStandardMaterial({ map: texCarton(), roughness: 0.9 }))); c.position.y = 0.15 + (h - 0.15) / 2; g.add(c); return g; }
  const col = t === 'columna' ? '#a8a69f' : t === 'mueble' ? '#8a6a4a' : '#8d949b';
  const m = sombra(new THREE.Mesh(caja(w, h, l, 1.5), new THREE.MeshStandardMaterial({ color: col, roughness: 0.85 }))); m.position.y = h / 2; g.add(m); return g; }
function persona(h) {
  const M = PERSONAS.find(q => q.id === h.modelo) || PERSONAS[0], base = GLB[M.id]; if (!base) return null;
  const m = clonar(base); m.traverse(k => { if (k.isMesh) { k.castShadow = true; k.receiveShadow = true; if (k.isSkinnedMesh) k.frustumCulled = false; } });
  let ob = null, g = new THREE.Group();
  if (AV) { try { ob = AV.avatarGLB(m, M.alto); } catch (e) { ob = null; } }
  if (ob) { try { AV.variar(ob, h.id); } catch (e) {} ob.seed = (hash(h.id) % 997) / 97;
    if (h.pose === 'camina') { ob.gd = 0.29 * M.alto / 1.75 - 0.24; AV.avPose(ob, 'walk', 0.2, { t: ob.seed, v: 1.2 }); }
    else AV.avPose(ob, 'idle', 0.2, { t: ob.seed }); ob.sync(); g.add(ob.g); }
  else { const b = new THREE.Box3().setFromObject(m); m.scale.setScalar(M.alto / (b.max.y - b.min.y)); const w = new THREE.Group(); w.rotation.y = Math.PI / 2; w.add(m); g.add(w); }
  g.position.set(h.x, 0, h.y); g.rotation.y = -(h.rumbo || 0) * RAD; g.updateMatrixWorld(true);
  let cabeza = null; g.traverse(k => { if (k.isBone && /^(mixamorig:?)?head$/i.test(k.name)) cabeza = k; });
  return { g, cabeza, alto: M.alto, h };
}
function vehiculo(v) {
  const M = VEHICULOS.find(q => q.id === v.modelo) || VEHICULOS[0], base = GLB[M.id]; if (!base) return null;
  const m = clonar(base), g = new THREE.Group(); let pat = null;
  m.traverse(k => { if (!k.isMesh) return; k.castShadow = true; k.receiveShadow = true; const mats = [].concat(k.material).map(q => { if (q.name === 'pintura') { const c = q.clone(); c.color.set(v.color || '#c8ccd2'); return c; } return q; }); k.material = Array.isArray(k.material) ? mats : mats[0];
    if ([].concat(k.material).some(q => q && q.name === 'patente')) pat = k; });
  g.add(m);
  // la patente: 40 × 13 cm, adelante y atrás, en el centro del soporte que trae el modelo (que se esconde)
  const lados = { 1: [M.largo / 2 + 0.005, 0.55, 0], [-1]: [-M.largo / 2 - 0.005, 0.7, 0] };
  if (pat) { const pos = pat.geometry.attributes.position, acc = { 1: [0, 0, 0, 0, -9], [-1]: [0, 0, 0, 0, 9] }; pat.updateMatrixWorld(true); const v3 = new THREE.Vector3();
    for (let i = 0; i < pos.count; i++) { v3.fromBufferAttribute(pos, i).applyMatrix4(pat.matrixWorld); const sd = v3.x >= 0 ? 1 : -1, q = acc[sd]; q[0] += v3.y; q[1] += v3.z; q[2]++; q[4] = sd > 0 ? Math.max(q[4], v3.x) : Math.min(q[4], v3.x); }
    for (const sd of [1, -1]) { const q = acc[sd]; if (q[2]) lados[sd] = [q[4] + sd * 0.004, q[0] / q[2], q[1] / q[2]]; } pat.visible = false; }
  const mp = new THREE.MeshStandardMaterial({ map: texPatente(v.patente || 'SAA 0000'), roughness: 0.35, metalness: 0, emissive: '#ffffff', emissiveMap: texPatente(v.patente || 'SAA 0000'), emissiveIntensity: 0 });
  const marco = new THREE.MeshStandardMaterial({ color: '#15171a', roughness: 0.6 });
  const placas = []; for (const sd of [1, -1]) { const [x, y, z] = lados[sd], p = new THREE.Mesh(new THREE.PlaneGeometry(0.40, 0.13), mp); p.position.set(x, y, z); p.rotation.y = sd > 0 ? Math.PI / 2 : -Math.PI / 2; g.add(p); placas.push(p);
    const fondo = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.16, 0.43), marco); fondo.position.set(x - sd * 0.007, y, z); g.add(fondo); }
  g.position.set(v.x, 0, v.y); g.rotation.y = -(v.rumbo || 0) * RAD; g.updateMatrixWorld(true); S.placas.push(mp);
  return { g, placas, mat: mp, v, M };
}

/* ---------- el paso del sensor (GPU) ---------- */
function armarSensor() {
  matSensor = new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, uniforms: {
      tSrc: { value: null }, tb: { value: new THREE.Vector4() }, reg: { value: new THREE.Vector4() }, sal: { value: new THREE.Vector2() }, sen: { value: new THREE.Vector2() },
      fc: { value: 1 }, k: { value: 1 }, ue: { value: 1 }, ve: { value: 1 }, cxp: { value: new THREE.Vector3() }, cyp: { value: new THREE.Vector3() },
      expo: { value: 1 }, kfot: { value: 4000 }, leer: { value: 3 }, modo: { value: 0 }, semilla: { value: 1 }, vig: { value: 0.22 }, nm: { value: 3 }, borde: { value: 1.15 }, sat: { value: 0.92 } },
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
    fragmentShader: `precision highp float;
uniform sampler2D tSrc; uniform vec4 tb, reg; uniform vec2 sal, sen; uniform float fc, k, ue, ve, expo, kfot, leer, modo, semilla, vig, nm, borde, sat; uniform vec3 cxp, cyp; varying vec2 vUv;
float Si(vec3 P, float x){ if (P.x < 0.5) return x; if (P.x < 1.5) return tan(clamp(x / P.z * atan(P.y), -1.5707, 1.5707)) / P.y; return atan(x * tan(P.y) / P.z) / P.y; }
float Gi(float k, float t){ if (k > 1e-6) return atan(k * t) / k; if (k < -1e-6) return asin(min(1.0, -k * t)) / (-k); return t; }
vec2 tg(vec2 s){ float xd = s.x - sen.x * 0.5, yd = sen.y * 0.5 - s.y; float ux = ue * Si(cxp, xd / ue), uy = ve * Si(cyp, yd / ve), rho = length(vec2(ux, uy)); if (rho < 1e-6) return vec2(0.0); float th = Gi(k, rho / fc); return vec2(ux, uy) / rho * tan(min(th, 1.5605)); }
vec3 muestra(vec2 s){ vec2 t = tg(s); vec2 uv = vec2((t.x - tb.x) / (tb.y - tb.x), (t.y - tb.z) / (tb.w - tb.z)); return texture2D(tSrc, uv).rgb; }
float h12(vec2 p){ vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
vec3 aces(vec3 x){ return clamp((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14), 0.0, 1.0); }
vec3 srgb(vec3 c){ return mix(c * 12.92, 1.055 * pow(c, vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c)); }
void main(){
  vec2 o = vec2(vUv.x * sal.x, (1.0 - vUv.y) * sal.y);           // píxel de salida, desde arriba a la izquierda
  vec2 fw = reg.zw / sal;                                         // cuántos píxeles del sensor junta cada píxel de salida
  vec2 s0 = reg.xy + floor(o) * fw;                               // esquina del cuadradito en el sensor
  vec3 acc = vec3(0.0); float n = 0.0;
  for (int i = 0; i < 6; i++) { if (float(i) >= nm) break; for (int j = 0; j < 6; j++) { if (float(j) >= nm) break;
    vec2 f = (vec2(float(i), float(j)) + 0.5) / nm; vec2 s = s0 + fw * 0.5 + (f - 0.5) * fw * borde; acc += muestra(s); n += 1.0; } }
  vec3 c = acc / n * expo;
  vec2 sc = s0 + fw * 0.5; float r2 = dot((sc - sen * 0.5) / (sen * 0.5), (sc - sen * 0.5) / (sen * 0.5)) * 0.5; c *= 1.0 - vig * pow(r2, 1.25);
  if (modo > 0.5 && modo < 1.5) c = vec3(dot(c, vec3(0.30, 0.59, 0.11)));
  float L = max(dot(c, vec3(0.2126, 0.7152, 0.0722)), 0.0), area = max(1.0, fw.x * fw.y);
  float sigma = sqrt(L / kfot + (leer / kfot) * (leer / kfot)) / sqrt(area);
  vec2 sem = floor(sc) + semilla; float u1 = max(h12(sem), 1e-4), u2 = h12(sem + 17.3), g = sqrt(-2.0 * log(u1)) * cos(6.2831853 * u2);
  float u3 = max(h12(sem + 41.7), 1e-4), u4 = h12(sem + 7.9), g2 = sqrt(-2.0 * log(u3)) * cos(6.2831853 * u4);
  if (modo > 0.5 && modo < 1.5) c += vec3(g * sigma); else { c += vec3(g * sigma) + vec3(g2, -g2 * 0.5, -g2 * 0.5) * sigma * 0.35; float y = dot(c, vec3(0.2126, 0.7152, 0.0722)); c = mix(vec3(y), c, sat); }
  c = max(c, 0.0); gl_FragColor = vec4(srgb(aces(c * 1.15)), 1.0);
}` });
  quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), matSensor); escenaQuad = new THREE.Scene(); escenaQuad.add(quad); camQuad = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
}

/* ---------- la cámara virtual ---------- */
function ponerCamara(cam) { const p = poseDe(cam), C = new THREE.Vector3(...p.C), r = new THREE.Vector3(...p.r), u = new THREE.Vector3(...p.u), b = new THREE.Vector3(...p.f).negate();
  const M = new THREE.Matrix4().makeBasis(r, u, b).setPosition(C); cam3.matrixAutoUpdate = false; cam3.matrix.copy(M); cam3.matrixWorld.copy(M); cam3.matrixWorldInverse.copy(M).invert(); return p; }
function frustum(tl, tr, tb, tt, cerca = 0.05, lejos = 2000) { cam3.near = cerca; cam3.far = lejos; cam3.projectionMatrix.makePerspective(tl * cerca, tr * cerca, tt * cerca, tb * cerca, cerca, lejos); cam3.projectionMatrixInverse.copy(cam3.projectionMatrix).invert(); }
const tgJS = (L, sx, sy) => { const d = L.rayo(sx - L.W / 2, L.H / 2 - sy); return [d[0] / d[2], d[1] / d[2]]; };
// tangentes extremas y la densidad que hace falta para una región del sensor
function limites(L, reg, fwx, fwy) {
  let tl = Infinity, tr = -Infinity, tb = Infinity, tt = -Infinity, dmin = Infinity; const N = 24;
  const ver = (sx, sy) => { const t = tgJS(L, sx, sy); tl = Math.min(tl, t[0]); tr = Math.max(tr, t[0]); tb = Math.min(tb, t[1]); tt = Math.max(tt, t[1]); };
  for (let i = 0; i <= N; i++) { const a = reg.x + reg.w * i / N, b = reg.y + reg.h * i / N; ver(a, reg.y); ver(a, reg.y + reg.h); ver(reg.x, b); ver(reg.x + reg.w, b); }
  for (let i = 0; i <= 6; i++) for (let j = 0; j <= 6; j++) { const sx = reg.x + reg.w * i / 6, sy = reg.y + reg.h * j / 6, a = tgJS(L, sx, sy), bx = tgJS(L, sx + fwx, sy), by = tgJS(L, sx, sy + fwy);
    dmin = Math.min(dmin, Math.hypot(bx[0] - a[0], bx[1] - a[1]), Math.hypot(by[0] - a[0], by[1] - a[1])); }
  const m = (tr - tl) * 0.01 + 1e-4; return { tl: tl - m, tr: tr + m, tb: tb - m, tt: tt + m, dmin }; }

/* exposición automática: una foto chiquita sin deformar y la mediana de la luz, con más peso abajo y al centro
   (como el control automático de una cámara de seguridad: el cielo puede quemarse, el piso y la gente no) */
function medirLuz(L) { const b = limites(L, { x: 0, y: 0, w: L.W, h: L.H }, L.W / 8, L.H / 8); frustum(b.tl, b.tr, b.tb, b.tt); R.setRenderTarget(rtProbe); R.setClearColor(0x000000, 1); R.clear(); R.render(escena, cam3); R.setRenderTarget(null);
  const w = rtProbe.width, h = rtProbe.height, buf = flota ? new Float32Array(w * h * 4) : new Uint8Array(w * h * 4); R.readRenderTargetPixels(rtProbe, 0, 0, w, h, buf);
  const esc = flota ? 1 : 1 / 255, M = []; let tot = 0;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = (y * w + x) * 4, l = (0.2126 * buf[i] + 0.7152 * buf[i + 1] + 0.0722 * buf[i + 2]) * esc, alto = y / (h - 1), cx = Math.abs(x / (w - 1) - 0.5) * 2;
    const p = (alto > 0.66 ? 0.35 : 1) * (1 - 0.35 * cx); M.push([l, p]); tot += p; }
  M.sort((a, b) => a[0] - b[0]); let acc = 0; for (const [l, p] of M) { acc += p; if (acc >= tot * 0.5) return Math.max(l, 1e-7); } return 1e-3; }

/* luces según el momento y la cámara */
function luces(P, cam, L, datos, noche, k = 1) {
  const adentro = S.adentro, ir = S.ir, cu = S.cielo.material.uniforms;
  if (!noche) { S.sol.intensity = (adentro ? 0 : 3.6) * k; S.hemi.intensity = (adentro ? 2.2 : 0.7) * k; S.hemi.color.set(adentro ? '#fffaf0' : '#cfe0f5'); S.hemi.groundColor.set(adentro ? '#9a948a' : '#8a7a62');
    escena.environmentIntensity = (adentro ? 0.7 : 0.55) * k; cu.alto.value.set('#4a7fc8'); cu.hor.value.set('#cfdcea'); cu.piso.value.set('#6d6a60'); cu.k.value = 2.3 * k; ir.intensity = 0; S.sol.castShadow = !adentro;
    escena.fog = adentro ? null : new THREE.Fog(new THREE.Color('#cfdcea').multiplyScalar(2.3 * k * 0.3), 80, 900); }
  else { S.sol.intensity = 0; S.hemi.intensity = 0.012 * k; S.hemi.color.set('#6f86b3'); S.hemi.groundColor.set('#1a1c22'); escena.environmentIntensity = 0.004 * k; cu.alto.value.set('#03060d'); cu.hor.value.set('#0b1220'); cu.piso.value.set('#050505'); cu.k.value = 0.02 * k; escena.fog = null;
    const p = poseDe(cam); ir.position.set(...p.C); ir.target.position.set(p.C[0] + p.f[0] * 10, p.C[1] + p.f[1] * 10, p.C[2] + p.f[2] * 10); ir.target.updateMatrixWorld();
    ir.angle = Math.min(1.45, (L.dfov / 2) * RAD * 1.05); ir.penumbra = 0.45; ir.intensity = 1000 * k; ir.color.set(datos.luz === 'blanca' ? '#ffd9a8' : '#ffffff'); ir.shadow.camera.far = Math.max(60, datos.ir * 3); }
  // patentes retrorreflectivas: de noche devuelven la luz de la cámara hacia la cámara
  for (const [id, v] of S.vehiculos) { const d = Math.hypot(v.g.position.x - cam.x, v.g.position.z - cam.y, 0.6 - cam.alto); v.mat.emissiveIntensity = noche ? Math.min(40, 1000 * k * 0.55 / (Math.PI * d * d)) : 0; }
}

/* sacar una región del sensor a un tamaño de salida (canvas 2D) */
function sacar(L, reg, sw, sh, op) {
  const fwx = reg.w / sw, fwy = reg.h / sh, b = limites(L, reg, fwx, fwy), q = op.calidad || 1.6;
  let ww = Math.ceil((b.tr - b.tl) / b.dmin * q), hh = Math.ceil((b.tt - b.tb) / b.dmin * q); const tope = Math.min(maxTex, op.tope || 4096), esc = Math.min(1, tope / ww, tope / hh); ww = Math.max(8, Math.round(ww * esc)); hh = Math.max(8, Math.round(hh * esc));
  frustum(b.tl, b.tr, b.tb, b.tt); rtSrc.setSize(ww, hh); MPX += ww * hh + sw * sh; R.setRenderTarget(rtSrc); R.setClearColor(0x000000, 1); R.clear(); R.render(escena, cam3); R.setRenderTarget(null);
  const U = matSensor.uniforms; U.tSrc.value = rtSrc.texture; U.tb.value.set(b.tl, b.tr, b.tb, b.tt); U.reg.value.set(reg.x, reg.y, reg.w, reg.h); U.sal.value.set(sw, sh); U.sen.value.set(L.W, L.H);
  U.fc.value = L.fc; U.k.value = L.k; U.ue.value = L.ue; U.ve.value = L.ve; U.cxp.value.set(L.Px.m, L.Px.a || 1, L.Px.s || 1); U.cyp.value.set(L.Py.m, L.Py.a || 1, L.Py.s || 1);
  U.nm.value = Math.max(2, Math.min(6, Math.ceil(Math.max(fwx, fwy) * (op.mpp || 2)))); U.borde.value = fwx <= 1.01 ? 1.25 : 1.05;
  R.setSize(sw, sh, false); R.setRenderTarget(null); R.render(escenaQuad, camQuad);
  const out = document.createElement('canvas'); out.width = sw; out.height = sh; out.getContext('2d').drawImage(R.domElement, 0, 0, sw, sh, 0, 0, sw, sh); return out; }

/* ---------- la foto ---------- */
let cola = Promise.resolve();
export function foto(op) { const p = cola.then(() => fotoYa(op)); cola = p.catch(() => {}); return p; }
async function fotoYa({ P, cam, L, datos, ancho, noche, objetivo, cuerpo, rapido, osd = true }) {
  const t0 = performance.now(); MPX = 0; armar(P); const p = ponerCamara(cam), U = matSensor.uniforms;
  // 1) exposición (como la cámara): se mide con las luces a escala 1 y después se escalan las luces
  luces(P, cam, L, datos, noche, 1);
  const clave = noche ? 'noche' : 'dia', med = rapido && expoUlt[clave + cam.id] ? expoUlt[clave + cam.id] : medirLuz(L); expoUlt[clave + cam.id] = med;
  const objetivoL = noche ? 0.2 : 0.2, k = Math.min(noche ? 1e5 : 50, Math.max(1e-3, objetivoL / Math.max(1e-7, med)));
  luces(P, cam, L, datos, noche, k); U.expo.value = 1;
  // ruido: de día poco; de noche, en el alcance de la hoja un blanco del 40 % queda con señal y ruido 2,5 a 1
  if (noche) { const vIr = k * 0.4 * 1000 / (Math.PI * datos.ir * datos.ir); U.kfot.value = 11.25 / Math.max(1e-6, vIr); U.leer.value = 3; U.modo.value = datos.luz === 'blanca' ? 2 : 1; U.sat.value = 0.8; }
  else { U.kfot.value = 6000; U.leer.value = 4; U.modo.value = 0; U.sat.value = 0.92; }
  U.semilla.value = (hash(cam.id) % 1000) + (noche ? 500 : 0);
  // 2) la imagen entera, al ancho pedido
  const sw = Math.max(64, Math.min(ancho, L.W)), sh = Math.round(sw * L.H / L.W);
  const imagen = sacar(L, { x: 0, y: 0, w: L.W, h: L.H }, sw, sh, { calidad: rapido ? 1.1 : 1.6, mpp: rapido ? 1 : 2, tope: rapido ? 2048 : 4096 });
  if (osd) rotulo(imagen, cam, L, noche, datos);
  // 3) el recorte del objetivo, con los píxeles del sensor tal cual
  let zoom = null, recuadro = null, info = null;
  if (objetivo) { const t = objetivoDe(objetivo, cuerpo, P, cam); if (t) { info = { nombre: t.nombre, visible: false };
    const pc = pxDe(L, p, t.centro); if (!pc) info.motivo = 'Está fuera de la imagen de esta cámara.'; else if (t.sinPlaca) info.motivo = 'La patente no mira hacia esta cámara: se ve el costado del vehículo.';
    else { const dir = new THREE.Vector3(...t.centro).sub(new THREE.Vector3(...p.C)), dist = dir.length(), ray = new THREE.Raycaster(new THREE.Vector3(...p.C), dir.clone().normalize(), 0.1, dist - 0.25);
      const golpes = ray.intersectObjects(S.solidos.filter(o => o !== t.excluir), true).filter(h => !(h.object.material && h.object.material.name === 'vidrio'));
      if (golpes.length) info.motivo = 'Algo lo tapa desde esta cámara.'; else if (t.sinPlaca) info.motivo = 'La patente no mira hacia esta cámara: se ve el costado del vehículo.';
      // el recuadro: ancho y alto del objetivo, de frente a la cámara
      const e = new THREE.Vector3(-dir.z, 0, dir.x).normalize(), up = new THREE.Vector3(0, 1, 0), pts = [];
      for (const sx of [-1, 1]) for (const sy of [-1, 1]) { const q = new THREE.Vector3(...t.centro).addScaledVector(e, sx * t.w / 2).addScaledVector(up, sy * t.h / 2), px = pxDe(L, p, q.toArray(), true); if (px) pts.push(px); }
      if (pts.length >= 3) { let x0 = Math.min(...pts.map(q => q[0])), x1 = Math.max(...pts.map(q => q[0])), y0 = Math.min(...pts.map(q => q[1])), y1 = Math.max(...pts.map(q => q[1]));
        let w = x1 - x0, h = y1 - y0; const asp = t.apaisado ? 4 / 3 : 3 / 4; if (w / h < asp) { const nw = h * asp; x0 -= (nw - w) / 2; w = nw; } else { const nh = w / asp; y0 -= (nh - h) / 2; h = nh; }
        w = Math.max(4, Math.round(w)); h = Math.max(5, Math.round(h)); x0 = Math.round(x0); y0 = Math.round(y0); x0 = Math.max(0, Math.min(L.W - w, x0)); y0 = Math.max(0, Math.min(L.H - h, y0)); w = Math.min(w, L.W); h = Math.min(h, L.H);
        recuadro = { x: x0, y: y0, w, h };
        // a la resolución exacta del sensor: un píxel de salida = un píxel de la cámara (si el recorte es muy grande, se achica)
        const k2 = Math.min(1, 900 / Math.max(w, h)); zoom = sacar(L, recuadro, Math.max(2, Math.round(w * k2)), Math.max(2, Math.round(h * k2)), { calidad: 2.2, mpp: 4, tope: 2048 }); }
      const ppm = ppmEn(L, p, t.centro); Object.assign(info, { espaldas: !!t.espaldas, perfil: !!t.perfil, visible: !golpes.length && !t.sinPlaca, ppm, nivel: nivelDe(ppm), dist, px: recuadro ? [recuadro.w, recuadro.h] : [0, 0], oscuro: noche && dist > datos.ir });
      if (noche && dist > datos.ir && !golpes.length) info.motivo = null; } } }
  R.getContext().finish && R.getContext().finish();
  return { imagen, zoom, recuadro, info, W: L.W, H: L.H, ms: performance.now() - t0, mpx: MPX / 1e6 };
}
function pxDe(L, p, P, libre) { const c = aCamara(P, p); if (c[2] <= 1e-6) return null; const q = L.proyectar(c[0], c[1], c[2]); if (!q) return null; if (!libre && (Math.abs(q[0]) > L.W / 2 || Math.abs(q[1]) > L.H / 2)) return null; return [L.W / 2 + q[0], L.H / 2 - q[1]]; }
function objetivoDe(id, cuerpo, P, cam) {
  const h = S.personas.get(id);
  if (h) { if (cuerpo) return { nombre: h.h.nombre, centro: [h.h.x, h.alto / 2 + 0.05, h.h.y], w: 1.0, h: h.alto + 0.35 };
    let c = [h.h.x, h.alto - 0.12, h.h.y]; if (h.cabeza) { const v = new THREE.Vector3(); h.cabeza.getWorldPosition(v); c = [v.x, v.y + 0.09 * h.alto / 1.75, v.z]; }
    // ¿le ve la cara? si está de espaldas, los píxeles están pero la cara no
    const a = (h.h.rumbo || 0) * RAD, dx = cam.x - h.h.x, dy = cam.y - h.h.y, cos = (Math.cos(a) * dx + Math.sin(a) * dy) / (Math.hypot(dx, dy) || 1);
    return { nombre: 'Cara de ' + h.h.nombre, centro: c, w: 0.34, h: 0.44, espaldas: cos < -0.17, perfil: cos >= -0.17 && cos < 0.5 }; }
  const v = S.vehiculos.get(id);
  if (v) { if (cuerpo) return { nombre: v.v.nombre, centro: [v.v.x, 0.85, v.v.y], w: v.M.largo * 0.75, h: 2.0, excluir: v.g };
    // la patente que mira a la cámara (la de adelante o la de atrás); si ninguna la mira, no se puede leer
    const C = new THREE.Vector3(cam.x, cam.alto, cam.y); let mejor = null, dm = Infinity;
    for (const pl of v.placas) { const w = new THREE.Vector3(); pl.getWorldPosition(w); const n = new THREE.Vector3(0, 0, 1).applyQuaternion(pl.getWorldQuaternion(new THREE.Quaternion())), d = C.distanceTo(w);
      if (C.clone().sub(w).normalize().dot(n) > 0.08 && d < dm) { dm = d; mejor = w; } }
    if (!mejor) { const w = new THREE.Vector3(); v.placas[0].getWorldPosition(w); return { nombre: 'Patente ' + v.v.patente, centro: w.toArray(), w: 0.62, h: 0.28, excluir: v.g, sinPlaca: true }; }
    return { nombre: 'Patente ' + v.v.patente, centro: mejor.toArray(), w: 0.5, h: 0.2, apaisado: true, excluir: v.g }; }
  return null;
}
// el rótulo de la cámara sobre la imagen, como en un grabador
function rotulo(cv, cam, L, noche, d) { const g = cv.getContext('2d'), s = cv.width / 1280, f = Math.max(10, Math.round(22 * s));
  g.save(); g.font = `600 ${f}px ui-monospace, "SF Mono", Menlo, Consolas, monospace`; g.textBaseline = 'top'; g.lineJoin = 'round'; g.lineWidth = Math.max(1.5, 2 * s); g.strokeStyle = 'rgba(0,0,0,.75)'; g.fillStyle = '#fff';
  const t = (x, y, txt, al = 'left') => { g.textAlign = al; g.strokeText(txt, x, y); g.fillText(txt, x, y); };
  t(16 * s, 14 * s, cam.nombre.toUpperCase()); t(cv.width - 16 * s, 14 * s, noche ? '12-12-2026 Sáb 23:41:18' : '12-12-2026 Sáb 14:32:05', 'right');
  g.font = `600 ${Math.round(f * 0.8)}px ui-monospace, "SF Mono", Menlo, Consolas, monospace`; t(cv.width - 16 * s, cv.height - 16 * s - f * 0.8, `${L.W}×${L.H}${cam.f ? ' · ' + String(cam.f).replace('.', ',') + ' mm' : ''}${noche ? (d.luz === 'blanca' ? ' · LUZ' : ' · IR') : ''}`, 'right'); g.restore(); }
