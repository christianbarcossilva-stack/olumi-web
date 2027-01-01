// Motor 3D común de Unity Tech (Ondi, Olumi y Kliva) · núcleo: dibujo, luz, cámara y controles (mouse, trackpad, dedos y teclado).
// La escena no vive acá: son piezas en datos (piezas.js) que se editan con maqueta.js y construir.js.
import * as THREE from 'three';
import { LUZ, Sol, PUNTO } from './sombreado.js?v=16';
import { crearImagen } from './imagen.js?v=5';
import { programas } from './programas.js?v=12';
import { lejania } from './lejania.js?v=4';
import { ruido } from './ruido.js?v=1';
import { ritmo } from './ritmo.js?v=3';
import { avisaHora } from './escena.js?v=1';
import { rayos } from './rayo.js?v=1';
export { THREE };

// día: sol fuerte y cielo con bruma; noche: cielo azul profundo, una luna que marca los volúmenes y las luces del lugar. Las cosas son del mismo color de día
// y de noche: lo que cambia es la luz.
const TEMAS = {
  claro: { ao: 0.9, sat: 1.08, bal: [1.02, 1.0, 0.975], alto: 0x5a9ae2, azul: 0x2f82e0, cielo: 0xdbe9f3, nubes: 0.52, niebla: 0xd6e2eb, sol: 0xffecd0, solI: 5, hemiA: 0xcadbea, hemiB: 0x84745f, hemiI: 0.32, env: 0.46, exp: 0.82, umbral: 1.6, brillo: 0.14, borde: 0.3, noche: 0, cerca: 700, lejos: 4200 },
  oscuro: { ao: 0.8, sat: 1.04, bal: [1, 1, 1], alto: 0x050c20, cielo: 0x1a3153, niebla: 0x172b49, sol: 0xc4d2ee, solI: 0.62, hemiA: 0x44608f, hemiB: 0x12151b, hemiI: 0.72, env: 0.6, exp: 1.65, umbral: 1.3, brillo: 0.45, borde: 0.45, noche: 1, cerca: 500, lejos: 2600 }
};
// horas del día: cinco momentos. Mañana, mediodía y atardecer usan las piezas de día; hora azul y noche, las de noche (luces prendidas).
// sold = desde dónde viene el sol o la luna (x, y, z): baja en la mañana y al atardecer, así las sombras se alargan.
const HORAS = {
  manana: { ...TEMAS.claro, bal: [1.06, 1.0, 0.92], base: 'claro', n: 'Mañana', sold: [1.5, 0.8, 0.9], alto: 0x6c9fd8, azul: 0x5593da, cielo: 0xf3dfc8, nubes: 0.5, niebla: 0xe9dccb, sol: 0xffd3a0, solI: 4.4, hemiA: 0xc7d6ea, hemiB: 0x7a6f60, env: 0.46, exp: 0.86, borde: 0.35 },
  dia: { ...TEMAS.claro, base: 'claro', n: 'Mediodía', sold: [-1.1, 2.2, 1.4] },
  tarde: { ...TEMAS.claro, bal: [1.05, 1.0, 0.93], base: 'claro', n: 'Atardecer', sold: [-1.8, 0.5, 0.75], alto: 0x5f86ba, azul: 0x4d7cbc, cielo: 0xf6cfa6, nubes: 0.49, niebla: 0xe6c3a0, sol: 0xffb070, solI: 4.3, hemiA: 0xc3c5da, hemiB: 0x7d6a58, env: 0.42, exp: 0.92, borde: 0.35 },
  azul: { ...TEMAS.oscuro, base: 'oscuro', n: 'Hora azul', sold: [-1.7, 0.55, 0.7], alto: 0x16264f, cielo: 0x9a6f9c, niebla: 0x4a4468, sol: 0x9fb0ff, solI: 0.95, hemiA: 0x6e84c8, hemiB: 0x191c2a, hemiI: 0.9, env: 0.7, exp: 1.05, umbral: 1.3, brillo: 0.4, borde: 0.4, noche: 0.3, cerca: 600, lejos: 3200 },
  noche: { ...TEMAS.oscuro, base: 'oscuro', n: 'Noche', sold: [-1.1, 2.2, 1.4] } };
// con el norte del plano (motor.norte) el sol va por donde corresponde en el hemisferio sur: sale por el este, a mediodía está al norte y se pone por el oeste.
// [rumbo desde el norte, en el sentido del reloj, y altura sobre el horizonte], en grados
const RUMBO = { manana: [74, 21], dia: [-16, 53], tarde: [-84, 14], azul: [-98, 15], noche: [-42, 48] };
// clima: cambia el cielo, la fuerza del sol y la bruma encima de la hora que sea. gris = cuánto se tapa el cielo; espesa = bruma [cerca, lejos, × distancia, × distancia]
const CLIMAS = { despejado: { n: 'Despejado' }, nublado: { n: 'Nublado', gris: 0.8, sol: 0.3, hemi: 1.4 }, lluvia: { n: 'Lluvia', gris: 0.92, sol: 0.14, hemi: 1.25, exp: 0.94, osc: 0.8, espesa: [70, 760, 1.15, 4.4] }, niebla: { n: 'Niebla', gris: 0.96, sol: 0.2, hemi: 1.5, espesa: [8, 230, 0.22, 2.2] } };
function conClima(T, c) { const K = CLIMAS[c]; if (!K || !K.gris) return T; const col = h => new THREE.Color(h), g = col(T.cielo), L = (g.r * 0.3 + g.g * 0.55 + g.b * 0.15) * (K.osc || 1), gr = new THREE.Color(L * 0.95, L * 0.98, L * 1.04), m = (h, k, f = 1) => col(h).lerp(gr.clone().multiplyScalar(f), k).getHex();
  return { ...T, alto: m(T.alto, K.gris, 0.8), cielo: m(T.cielo, K.gris), niebla: m(T.niebla, K.gris), sol: m(T.sol, 0.6, 1.6), solI: T.solI * K.sol, hemiI: T.hemiI * K.hemi, exp: T.exp * (K.exp || 1), noche: Math.min(T.noche, 0.5), disco: 0, nubes: 0, azul: null, espesa: K.espesa || null }; }
// estilo de presentación «maqueta limpia» (apagado de fábrica; Capas › Estilo, o ?diseno=limpia): como una maqueta de cartón para mostrar.
// Colores apagados, fondo liso del color del papel que se funde con el terreno lejano, sol alto (sombras cortas) y mucha luz de cielo (sombras suaves).
// Encima de la hora y el clima: de día papel claro; de noche pizarra azul con las luces prendidas.
const LIMPIA = { claro: { alto: 0xdfe2e3, cielo: 0xe9e7e2, niebla: 0xe9e7e2, sol: 0xfff3e2, solI: 2.3, hemiA: 0xf3f0ea, hemiB: 0x948f86, hemiI: 1.15, env: 0.85, exp: 0.95, ao: 0.55, sat: 0.7, bal: [1.01, 1, 0.98], borde: 0.06, brillo: 0.1, sold: [-0.75, 2.9, 1.05], noche: 0, pastel: 1 },
  oscuro: { alto: 0x131a22, cielo: 0x1b232d, niebla: 0x1b232d, sat: 0.78, borde: 0.18, hemiI: 1, noche: 0.4, pastel: 0.6 } };
function conEstilo(T, e, base) { if (e !== 'limpia') return T; return { ...T, ...LIMPIA[base === 'oscuro' ? 'oscuro' : 'claro'], disco: 0, nubes: 0, azul: null, espesa: null }; }
// cielo: degradé del horizonte al cenit, nubes sueltas de buen tiempo, resplandor del sol y estrellas de noche
// Las nubes son una capa alta vista en perspectiva: el ruido dice dónde hay, y leído otra vez un poco más hacia el sol dice qué cara está iluminada. Tres lecturas dobles, sin animar.
// nu: desde qué valor del ruido hay nube (0 = cielo limpio) y corrimiento · fu: cuánto se ve lo de afuera con la cámara adentro (sombreado.js, luFuera)
const CIELO_VS = 'varying vec3 vD; void main(){ vD = normalize(position); vec4 p = modelViewMatrix * vec4(position, 1.0); gl_Position = (projectionMatrix * p).xyww; }';
const CIELO_FS = `uniform vec3 alto, hor, solC; uniform vec3 solD; uniform float noche, fu; uniform sampler2D ru; uniform vec2 nu; varying vec3 vD;
  float h(vec3 p){ return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
  float nb(vec2 p){ return texture2D(ru, p).b * 0.6 + texture2D(ru, p * 2.9 + 0.37).b * 0.27 + texture2D(ru, p * 5.3 + 0.11).g * 0.13; }
  void main(){ vec3 d = normalize(vD); float y = max(d.y, 0.0); vec3 c = mix(hor, alto, pow(y, 0.45));
    if (nu.x > 0.0) { vec2 p = d.xz / (y + 0.14) * 0.11 + nu.y; float n = nb(p), m = smoothstep(nu.x, nu.x + 0.17, n) * smoothstep(0.02, 0.2, d.y) * 0.93, l = clamp(0.72 + (n - nb(p + normalize(solD.xz + 1e-4) * 0.02)) * 4.5 - (n - nu.x) * 0.9, 0.0, 1.0);
      vec3 b = mix(vec3(1.0), solC / max(max(solC.r, max(solC.g, solC.b)), 1e-3), 1.0 - smoothstep(0.15, 0.7, solD.y)) * 1.3 + solC * 0.16; c = mix(c, mix(hor * 1.02, mix(hor * 0.86 + 0.03, b, l), smoothstep(0.0, 0.3, y)), m); }
    if (d.y < 0.0) c = hor * 0.92;
    float s = max(dot(d, solD), 0.0); c += solC * (pow(s, 900.0) * 6.0 + pow(s, 24.0) * 0.18) * (1.0 - noche * 0.7);
    if (noche > 0.5) { vec3 q = floor(d * 520.0); float e = step(0.9986, h(q)) * smoothstep(0.02, 0.25, d.y); c += vec3(0.75, 0.85, 1.0) * e * (0.4 + 0.6 * h(q + 3.1)); c += vec3(0.86, 0.93, 1.0) * (smoothstep(0.99989, 0.99993, s) * 1.5 + pow(s, 140.0) * 0.035); }
    gl_FragColor = vec4(c * fu, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`;

export function crearMotor(canvas, o = {}) {
  const tactil = matchMedia('(pointer:coarse)').matches;
  const qp = new URLSearchParams(location.search).get('post'), alta = () => { try { return JSON.parse(localStorage.getItem('motor.ajustes')).calidad === 'alta'; } catch (e) { return false; } }, conPost = !(qp === '0' || o.captura) && (qp === '1' || !tactil || alta());
  // Sin placa de video lo dibujaría el procesador, y la página quedaba trabada más de diez segundos: con failIfMajorPerformanceCaveat el navegador contesta que no en el momento (y el nombre de la placa es por
  // si alguno no lo respeta). La página lo explica (index.html) y «Abrirla igual» agrega ?igual=1. De lo que la librería pide por las dudas, tres cosas no se usan, y cada pedido espera a la placa
  const igual = navigator.webdriver || /[?&]igual=1/.test(location.search), gl0 = canvas.getContext('webgl2', { alpha: true, antialias: !conPost, powerPreference: 'high-performance', preserveDrawingBuffer: !!o.captura, failIfMajorPerformanceCaveat: !igual }), pide = gl0 && gl0.getExtension.bind(gl0);
  if (!gl0 || (!igual && /swiftshader|basic render|llvmpipe|softpipe|software/i.test(gl0.getParameter((pide('WEBGL_debug_renderer_info') || { UNMASKED_RENDERER_WEBGL: gl0.RENDERER }).UNMASKED_RENDERER_WEBGL)))) throw Object.assign(new Error('Sin placa de video'), { lenta: true });
  gl0.getExtension = n => /clip_cull|shared_exponent|buffer_half/.test(n) ? null : pide(n); const renderer = new THREE.WebGLRenderer({ canvas, context: gl0 }); renderer.setClearAlpha(1);
  // Los pisos se apilan con un corrimiento de profundidad (polygonOffset). Por inclinación, a ras del piso, una capa se adelantaba varios puntos y lo que está
  // del otro lado de una pared aparecía delante de su pie: una línea clara. Acá pasa a escalones fijos (y una pizca por inclinación): mismo orden, sin línea.
  { const gl = renderer.getContext(), po = gl.polygonOffset.bind(gl); gl.polygonOffset = (f, u) => po(f * 0.02, f * 4 + u); }
  renderer.setPixelRatio(Math.min(devicePixelRatio, tactil ? 2 : 2)); renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.CustomToneMapping; renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(38, 1, 0.5, 6000); scene.matrixAutoUpdate = false;   // si no, en cada cuadro se vuelve a calcular dónde está cada cosa, aunque nada se haya movido
  // la imagen en dos pasos (contacto, resplandor, cuadros que se juntan) va en la compu; en el celular, solo con la calidad «Alta» (al volver a entrar). ?post=0 o ?post=1 lo fuerzan
  const post = conPost ? crearImagen(renderer, LUZ) : null; const PG = programas(renderer, scene), llega = []; PG.pinta = c => post ? post.estrena(scene, c) : renderer.render(scene, c); if (post) { post.corta = () => PG.falto; for (const p of post.pasadas) PG.antes(...p); }
  let pmrem = new THREE.PMREMGenerator(renderer), envCielo = null;
  const hemi = new THREE.HemisphereLight(), sol = new Sol(tactil ? 1024 : 2048); sol.shadow.R = renderer; scene.add(hemi, sol);
  scene.background = new THREE.Color(); scene.fog = new THREE.Fog(0, 900, 3200);
  const cieloU = { alto: { value: new THREE.Color() }, hor: { value: new THREE.Color() }, solC: { value: new THREE.Color() }, solD: { value: new THREE.Vector3(-1.1, 2.2, 1.4).normalize() }, noche: { value: 0 }, fu: { value: 1 }, ru: { value: ruido() }, nu: { value: new THREE.Vector2(0, 0.13) } }, luzC = new THREE.Color();   // luzC: el azul con que alumbra
  const cielo = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 16), new THREE.ShaderMaterial({ uniforms: cieloU, vertexShader: CIELO_VS, fragmentShader: CIELO_FS, side: THREE.BackSide, depthWrite: false, depthTest: false, fog: false }));
  cielo.renderOrder = -10; cielo.frustumCulled = false; cielo.onBeforeRender = (r, s, c) => { cielo.position.setFromMatrixPosition(c.matrixWorld); cielo.updateMatrixWorld(); };   // alrededor de quien mira: también en un reflejo
  scene.add(cielo);

  // cámara orbital: objetivo (tx, tz), giro, inclinación y distancia; viaja suave a donde se le pide
  const C = { tx: 0, tz: 0, yaw: 0.6, pitch: 0.62, d: 300, min: 4, max: 1800, pmin: 0.12, pmax: 1.45 }, HOME = { ...C };
  const incl = v => Math.min(C.pmax, Math.max(C.pmin, v));
  let viaje = null;
  const motor = { THREE, scene, cam, renderer, canvas, C, sol, hemi, tactil, post, rayos, cada: [], previas: [], despues: [], alTema: [], tema: 'claro', estan: (L, fondo) => PG.estan(L, !post, fondo) /* ¿se puede mostrar entero? (programas.js) */,
    get detras() { return o.detras ? o.detras() : 0; } /* la app la abre por detrás mientras muestra otra cosa: 1, trabaja de a ratitos; 2, espera */ };
  // motor.dirty = true pide un cuadro. Si lo pide algo de afuera del lazo de dibujo (un botón, un dato que llegó), además puede haber cambiado cualquier cosa de la maqueta: motor.tocaron, que mira lotes.js. Mover la cámara no cambia nada (gira)
  let sucio = true, enLazo = false; const gira = () => { sucio = true; }; motor.tocaron = true; Object.defineProperty(motor, 'dirty', { get: () => sucio, set: v => { sucio = !!v; if (v && !enLazo) motor.tocaron = true; }, enumerable: true });
  motor.cieloU = cieloU;   // los colores del cielo: los toma el agua (agua.js)
  const lejos = lejania(motor); motor.inicio = v => { Object.assign(HOME, v); Object.assign(C, v); };
  motor.ir = (v, t = 0.9) => { if (motor.apie) return;   /* recorriendo, la cámara la lleva camara.js */ if (v.yaw !== undefined) { let d = v.yaw - C.yaw; d = Math.atan2(Math.sin(d), Math.cos(d)); v = { ...v, yaw: C.yaw + d }; } viaje = { de: { ...C, ty: C.ty || 0 }, a: { ...C, ty: v.ty ?? 0, ...v }, t: 0, dur: matchMedia('(prefers-reduced-motion: reduce)').matches ? 0.01 : t }; };
  motor.casa = () => ({ tx: HOME.tx, tz: HOME.tz, yaw: HOME.yaw, pitch: HOME.pitch, d: HOME.d });
  motor.vista = () => motor.ir({ tx: HOME.tx, tz: HOME.tz, yaw: HOME.yaw, pitch: HOME.pitch, d: HOME.d });
  const SOLJ = new THREE.Vector3(), SD = new THREE.Vector3(-1.1, 2.2, 1.4).normalize(); // de dónde viene el sol (cambia con la hora)
  // plano cercano: de él depende que dos pisos casi a la misma altura (pasto y hormigón, a 2 cm) no se mezclen a lo lejos. Con 6 cm, a 200 m la
  // placa confunde la profundidad de a 4 a 8 cm; con 80 cm, de a milímetros (medido el 21/11 en la maqueta más grande). Va lo más lejos que se
  // pueda sin cortar lo que la cámara tiene al lado: a pie sigue en 6 cm (pasa junto a la gente y los muebles; con 50 cm se veían cortados) y
  // crece con la altura sobre el piso que se pisa (motor.piso, que lo avisa recorrer.js) al volar; mirando de arriba, con la altura de la cámara.
  const planoCercano = alto => motor.caminando ? Math.max(0.06, Math.min(1, (alto - (motor.piso || 0) - 1.5) * 0.04)) : C.d < 6 ? 0.06 : Math.max(0.5, Math.min(4, (alto - (C.ty || 0)) * 0.04));
    function ubicarCam() { const kL = lenteCuadro(), cp = Math.cos(C.pitch); const ty = C.ty || 0, camY = ty + C.d * kL * Math.sin(C.pitch), cerca = planoCercano(camY), lejos = Math.max(6000, C.d * kL * 5.5); if (Math.abs(cam.near - cerca) > cam.near * 0.04 || cam.far !== lejos) { cam.near = cerca; cam.far = lejos; cam.updateProjectionMatrix(); }
    if (motor.borde) { const B = motor.borde; C.tx = Math.min(B.x1, Math.max(B.x0, C.tx)); C.tz = Math.min(B.z1, Math.max(B.z0, C.tz)); }
    if (motor.bruma) { const e = motor.espesa, D = C.d * kL; if (motor.estilo === 'limpia' && !motor.caminando) { scene.fog.near = D * 0.97; scene.fog.far = D * 1.4; }   // la maqueta limpia se funde con el fondo un poco más allá de lo que se mira
      else { scene.fog.near = e ? Math.max(e[0], D * e[2]) : Math.max(motor.bruma[0], D * 1.6); scene.fog.far = e ? Math.max(e[1], D * e[3]) : Math.max(motor.bruma[1], D * 5); } }
    // recorriendo, la cámara puede bajar para mirar hacia arriba (una columna, un foco, un techo): si llega al piso se acerca al muñeco en vez de atravesarlo
    let dd = C.d * kL, yy = camY; if (motor.caminando && C.pitch < 0) { const suelo = (motor.piso || 0) + 0.25; if (yy < suelo) { dd = Math.max(0.3, (ty - suelo) / -Math.sin(C.pitch)); yy = ty + dd * Math.sin(C.pitch); } }
    cam.position.set(C.tx + dd * cp * Math.sin(C.yaw), yy, C.tz + dd * cp * Math.cos(C.yaw)); cam.lookAt(C.tx, ty, C.tz);
    // la sombra sigue a lo que se mira y se ajusta al zoom (sombreado.js: cuatro cajas, la más chica con puntos de milímetros). Va de a escalones, para que no tiemble al acercar.
    const r0 = Math.max(7, dd * (motor.caminando ? 1 : 0.62)), es = Math.pow(1.25, Math.ceil(Math.log(r0) / Math.log(1.25) - 1e-6)); if (motor.caminando || (motor.luz && motor.luz.camR)) sol.shadow.mira(cam.position.x, yy, cam.position.z, 0, 0, 0, es); /* a pie o adentro van alrededor de la cámara: girar la vista no rehace ninguna */ else sol.shadow.mira(C.tx, ty, C.tz, -Math.sin(C.yaw), -Math.cos(C.yaw), dd * cp, es); sol.position.copy(SOLJ).add(SD); }

  // estilo de presentación: 'limpia' o '' (el de siempre). Solo cambia la luz, el cielo y el color final; las piezas no se rearman.
  // Sin el dibujo en dos pasos (celular o calidad liviana) los colores se apagan con un filtro del lienzo.
  motor.estilo = ''; motor.ponerEstilo = e => { e = e === 'limpia' ? 'limpia' : ''; if (e === motor.estilo) return; motor.estilo = e; motor.ponerTema(motor.tema, true); };
  function filtroLienzo() { const sin = !post; canvas.style.filter = motor.estilo === 'limpia' && sin ? (motor.tema === 'oscuro' ? 'saturate(.8) contrast(.95)' : 'saturate(.72) contrast(.92) brightness(1.04)') : ''; }
  // lente casi isométrica: un ángulo muy cerrado visto desde lejos (como la planta 2D con T), así las cajas no se deforman en perspectiva.
  // C.d sigue siendo «a qué distancia se ve»: la cámara se aleja sola lo que hace falta para que todo se vea del mismo tamaño. Recorriendo,
  // en el inspector o cuando la maqueta lo pide (motor.sinLente: planta 2D, vista de una cámara) vuelve el lente de siempre.
  const FOV0 = cam.fov, LZ = { on: false, fov: 0 }; motor.lente = 0;
  motor.fovVista = () => LZ.on ? FOV0 : cam.fov;
  // el inspector (modo órbita) mide con el ángulo de la cámara al abrirse: el lente se suelta en ese mismo momento, no en el cuadro siguiente
  { let orb = null; Object.defineProperty(motor, 'orbita', { get: () => orb, set: v => { orb = v; if (v && LZ.on) lenteCuadro(); }, enumerable: true }); }
  function lenteCuadro() { const quiere = !!motor.lente && !motor.caminando && !motor.orbita && !(motor.sinLente && motor.sinLente());
    if (quiere && (!LZ.on || LZ.fov !== motor.lente)) { LZ.on = true; LZ.fov = motor.lente; cam.fov = motor.lente; cam.updateProjectionMatrix(); }
    else if (!quiere && LZ.on) { LZ.on = false; if (Math.abs(cam.fov - LZ.fov) < 1e-6) { cam.fov = FOV0; cam.updateProjectionMatrix(); } }
    else if (!quiere && !motor.lente && LZ.fov && Math.abs(cam.fov - LZ.fov) < 1e-6 && !(motor.sinLente && motor.sinLente())) { cam.fov = FOV0; cam.updateProjectionMatrix(); }   // alguien devolvió el lente cerrado después de apagarlo
    return LZ.on ? Math.tan(FOV0 * Math.PI / 360) / Math.tan(LZ.fov * Math.PI / 360) : 1; }
  motor.horas = Object.keys(HORAS).map(k => [k, HORAS[k].n]); motor.climas = Object.keys(CLIMAS).map(k => [k, CLIMAS[k].n]); motor.clima = 'despejado';
  // norte: grados en el sentido del reloj vistos de arriba (0 = el norte hacia −z, 90 = hacia +x), o null si no se sabe: ahí el sol queda donde estuvo siempre
  let NOR = null; motor.norte = g => { g = g == null || g === '' || !isFinite(+g) ? null : +g; if (g === NOR) return; NOR = g; motor.ponerTema(motor.tema, true); }; motor.rumbo = () => NOR;
  const delSol = T => { const q = RUMBO[motor.hora]; if (NOR == null || !q || motor.estilo) return T.sold; const [r, e] = q.map(v => v * Math.PI / 180), g = NOR * Math.PI / 180, c = Math.cos(e), a = Math.cos(r) * c, b = Math.sin(r) * c; return [Math.sin(g) * a + Math.cos(g) * b, Math.sin(e), -Math.cos(g) * a + Math.sin(g) * b]; };
  // cambiar el clima: solo se mueve la luz y el cielo (las piezas no se rearman)
  motor.ponerClima = c => { if (!CLIMAS[c] || c === motor.clima) return; motor.clima = c; motor.ponerTema(motor.tema, true); };
  // cambiar de hora: si no cambia de día a noche (o al revés) solo se mueve la luz; si cambia, además se rearman las piezas (luces prendidas o apagadas)
  motor.ponerHora = h => { if (!HORAS[h]) return; motor.hora = h; motor.ponerTema(HORAS[h].base, HORAS[h].base === motor.tema); };
  // lo que reflejan chapas y vidrios: el cielo de la maqueta y, de noche, unas luces cálidas en el horizonte para que un auto o un caño no queden negros. Se rehace cuando cambia la luz
  const EN = new THREE.Scene(), enU = { alto: { value: new THREE.Color() }, hor: cieloU.hor, solC: cieloU.solC, solD: cieloU.solD, noche: cieloU.noche, fu: { value: 1 }, ru: cieloU.ru, nu: { value: new THREE.Vector2() } }, enPiso = new THREE.Mesh(new THREE.CircleGeometry(90, 24).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial()), enLuces = new THREE.Group(); let enSucio = true;
  { const c = new THREE.Mesh(cielo.geometry, new THREE.ShaderMaterial({ uniforms: enU, vertexShader: CIELO_VS, fragmentShader: CIELO_FS, side: THREE.BackSide, depthWrite: false, depthTest: false, fog: false })), m = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }); c.scale.setScalar(60); c.renderOrder = -10; enPiso.position.y = -2; m.color.setRGB(9, 6.2, 3.4); EN.add(c, enPiso, enLuces);
    for (let i = 0; i < 9; i++) { const a = i * 0.7 + 0.3, k = new THREE.Mesh(enPiso.geometry, m); k.scale.setScalar(0.022 + 0.012 * (i % 3)); k.position.set(Math.cos(a) * 40, 2.5 + (i * 5 % 7), Math.sin(a) * 40); k.lookAt(0, 0, 0); k.rotateX(Math.PI / 2); enLuces.add(k); } }
  function entorno() { const sx = LUZ.s.x; let q = null; LUZ.s.x = 1;   /* con la cámara adentro lo de afuera va atenuado: el entorno se arma entero */ const ya = PG.completo(cam, () => { q = pmrem.fromScene(EN, 0.035, 0.1, 400); }); LUZ.s.x = sx; if (!ya) { q.dispose(); return false; } if (envCielo) envCielo.dispose(); envCielo = q; scene.environment = q.texture; enSucio = false; return true; }
  let expoT = 1, balT = [1, 1, 1]; motor.expo0 = motor.expoK = 1; motor.balK = [1, 1, 1];   // expoK y balK: cuánto abre la cámara y su balance de blancos según el lugar (los pone luz.js)
  motor.ponerTema = (t, soloLuz) => { motor.tema = t = t === 'oscuro' ? 'oscuro' : 'claro'; if (!HORAS[motor.hora] || HORAS[motor.hora].base !== t) motor.hora = t === 'oscuro' ? 'noche' : 'dia'; const T = conEstilo(conClima(HORAS[motor.hora], motor.clima), motor.estilo, t); motor.espesa = T.espesa || null; SD.fromArray(delSol(T)).normalize(); cieloU.solD.value.copy(SD); scene.background.set(T.cielo); scene.fog.color.set(T.niebla); scene.fog.near = T.cerca; scene.fog.far = T.lejos; motor.bruma = [T.cerca, T.lejos];
    cieloU.alto.value.set(T.azul ?? T.alto); luzC.set(T.alto); cieloU.nu.value.x = T.nubes || 0; cieloU.hor.value.set(T.cielo); cieloU.solC.value.set(T.sol).multiplyScalar(T.disco ?? 1); cieloU.noche.value = T.noche; lejos.pinta(cieloU.hor.value, t === 'oscuro' ? 0.05 : 0.85);
    sol.color.set(T.sol); sol.intensity = T.solI; hemi.color.set(T.hemiA); hemi.groundColor.set(T.hemiB); hemi.intensity = T.hemiI; scene.environmentIntensity = T.env; motor.expo0 = expoT = T.exp; balT = T.bal || [1, 1, 1]; if (post) { post.umbral = T.umbral; post.fuerza = T.brillo; post.borde = T.borde; post.ao = T.ao ?? 0.85; post.sat = T.sat ?? 1.06; post.pastel = T.pastel || 0; post.papel = T.cielo; } filtroLienzo();
    enU.alto.value.copy(luzC); if (t !== 'oscuro') enU.alto.value.lerp(cieloU.hor.value, 0.8);   /* cielo más pálido para alumbrar: si no, las sombras quedan azules */ enPiso.material.color.set(t === 'oscuro' ? 0x10161f : 0xa9a59b); enLuces.visible = t === 'oscuro'; enSucio = true; entorno();
    document.documentElement.dataset.tema = t; avisaHora(); motor.dirty = true; if (!soloLuz) motor.alTema.forEach(f => f(t)); };
  // lo que hay afuera, para el cálculo de la luz de adentro (luz.js): el cielo en una dirección, hacia dónde está el sol y cuánto da
  const CA = new THREE.Color();
  motor.afuera = () => { const a = luzC, h = cieloU.hor.value; return { cielo: (x, y, z, o) => { const k = Math.sqrt(Math.max(0, y)); o[0] = h.r + (a.r - h.r) * k; o[1] = h.g + (a.g - h.g) * k; o[2] = h.b + (a.b - h.b) * k; }, sol: SD.toArray(), solE: CA.copy(sol.color).multiplyScalar(sol.intensity).toArray() }; };
  // Si el navegador le saca el contexto WebGL a la pestaña y después se lo devuelve (pasa en celulares al cambiar de app, o con poca memoria), three vuelve a subir
  // solo las geometrías y las texturas, pero el reflejo del ambiente —que se había dibujado en la placa de video— queda vacío y las chapas y los vidrios se ven negros:
  // se arma de nuevo (con ponerTema) y se vuelve a dibujar.
  canvas.addEventListener('webglcontextrestored', () => { try { pmrem.dispose(); } catch (e) {}
    try { PG.olvida(); llega.push(...RI.olvida(true)); primero = true; pmrem = new THREE.PMREMGenerator(renderer); envCielo = null; sol.shadow.tira(); motor.ponerTema(motor.tema, true); } catch (e) { console.warn('[motor] no se pudo rearmar el reflejo del ambiente', e); }
    motor.dirty = true; });

  // rayos: punto del piso bajo el mouse y piezas tocadas
  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2(), piso = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  motor.rayo = (x, y) => { const r = canvas.getBoundingClientRect(); ndc.set((x - r.left) / r.width * 2 - 1, -((y - r.top) / r.height) * 2 + 1); ray.setFromCamera(ndc, cam); return ray; };
  // editando en una planta alta, el puntero cae sobre el piso de esa planta. A pie, lo que se apunta queda a mano (motor.alcance, en metros): mirando casi derecho, el punto se iba a cien metros y un grado lo corría diez
  motor.pisoY = motor.alcance = motor.desde = 0;
  motor.enPiso = (x, y, h = motor.pisoY) => { const r = motor.rayo(x, y).ray, o = r.origin, d = r.direction, R = motor.alcance, p = new THREE.Vector3(); piso.constant = -h; const da = r.intersectPlane(piso, p); if (!R) return da ? p : null;
    if (da && Math.hypot(p.x - o.x, p.z - o.z) <= R) return p; const l = Math.hypot(d.x, d.z) || 1; return p.set(o.x + d.x / l * R, h, o.z + d.z / l * R); };
  // lo escondido (el techo sacado con X, lo de la planta de arriba) no se toca: antes el techo invisible se quedaba con el clic del mueble de abajo
  const seVe = o => { for (; o; o = o.parent) if (!o.visible) return false; return true; };
  motor.tocar = (x, y, objs) => motor.rayo(x, y).intersectObjects(objs, true).filter(h => h.distance >= motor.desde && seVe(h.object) && !(motor.corte && motor.corte(h)));   // lo que sacó el corte (vistas.js) tampoco se toca, ni lo que en tercera persona queda entre la cámara y el muñeco (motor.desde)
  let marco = null; motor.aPantalla = v => { const p = v.clone().project(cam), r = marco ||= canvas.getBoundingClientRect(); return { x: (p.x + 1) / 2 * r.width, y: (1 - p.y) / 2 * r.height, z: p.z }; };

  // controles de Los Sims 4: rueda acerca hacia el mouse, clic derecho gira, arrastrar el piso desplaza. Las teclas y los botones de la vista, en mando.js
  // el editor puede quedarse con un arrastre devolviendo true en motor.agarrar(e)
  const dedos = new Map(); let arr = null, gesto = null, teclas = {}, largo = 0; const vuelta = a => { while (a > Math.PI) a -= Math.PI * 2; while (a < -Math.PI) a += Math.PI * 2; return a; };
  const vel = { yaw: 0, pitch: 0, tx: 0, tz: 0 }, rueda = { k: 0, x: 0, y: 0 }; let tMov = 0; const frena = () => { vel.yaw = vel.pitch = vel.tx = vel.tz = 0; };
  // modo órbita (el inspector de racks): se gira alrededor de un punto fijo, se desplaza en el plano de la pantalla y se acerca al centro, sin buscar el piso
  const panO = (dx, dy) => { const k = C.d * 2 * Math.tan(cam.fov * Math.PI / 360) / Math.max(200, canvas.clientHeight), sy = Math.sin(C.yaw), cy = Math.cos(C.yaw), sp = Math.sin(C.pitch), cp2 = Math.cos(C.pitch);
    C.tx -= dx * k * cy; C.tz += dx * k * sy; C.tx += dy * k * -sp * sy; C.ty = (C.ty || 0) + dy * k * cp2; C.tz += dy * k * -sp * cy;
    const O = motor.orbita; if (O && O.c) { const vx = C.tx - O.c.x, vy = (C.ty || 0) - O.c.y, vz = C.tz - O.c.z, L = Math.hypot(vx, vy, vz); if (L > O.r) { const f = O.r / L; C.tx = O.c.x + vx * f; C.ty = O.c.y + vy * f; C.tz = O.c.z + vz * f; } } gira(); };
  motor.panO = panO;
  // en órbita (inspector), la rueda y el pellizco acercan hacia lo que está bajo el puntero (orbita.punto lo busca): el punto queda quieto en la pantalla
  const zoomOrb = (k, x, y) => { const O = motor.orbita, P = x != null && O.punto ? O.punto(x, y) : null, d0 = C.d; C.d = Math.min(C.max, Math.max(C.min, C.d * k)); const f = C.d / d0;
    if (P && f !== 1) { C.tx = P.x + (C.tx - P.x) * f; C.ty = P.y + ((C.ty || 0) - P.y) * f; C.tz = P.z + (C.tz - P.z) * f; panO(0, 0); } gira(); };
  const zoomHacia = (k, x, y) => { if (motor.apie) return motor.apie.zoom(k); if (motor.orbita) return zoomOrb(k, x, y); const a = x != null && motor.enPiso(x, y); C.d = Math.min(C.max, Math.max(C.min, C.d * k)); if (a) { ubicarCam(); const b = motor.enPiso(x, y); if (b) { C.tx += a.x - b.x; C.tz += a.z - b.z; } } gira(); };
  motor.zoomHacia = zoomHacia; motor.corta = () => { viaje = null; frena(); rueda.k = 0; };   // lo que la cámara venía haciendo sola se corta
  canvas.addEventListener('contextmenu', e => e.preventDefault());
  canvas.addEventListener('pointerdown', e => { try { canvas.setPointerCapture(e.pointerId); } catch (er) {} dedos.set(e.pointerId, { x: e.clientX, y: e.clientY }); viaje = null; frena(); rueda.k = 0;
    if (dedos.size === 2) { arr = null; clearTimeout(largo); const [a, b] = [...dedos.values()]; gesto = { d: Math.hypot(a.x - b.x, a.y - b.y), ang: Math.atan2(b.y - a.y, b.x - a.x), mx: (a.x + b.x) / 2, my: (a.y + b.y) / 2, modo: null, giro: false }; Object.assign(gesto, { d0: gesto.d, ang0: gesto.ang, mx0: gesto.mx, my0: gesto.my }); motor.soltar && motor.soltar(e, true); return; }
    // con un material en la mano (piso, pincel de terreno) y el mouse, se pinta con Shift apretado; sin Shift el arrastre mueve la vista. En pantallas táctiles, el dedo pinta
    const conShift = e.pointerType === 'mouse' && motor.pintaConShift && motor.pintaConShift();
    if (e.button === 0 && (conShift ? e.shiftKey : !e.shiftKey) && motor.agarrar && motor.agarrar(e)) { arr = { editor: true }; return; }
    // gira: clic derecho, ruedita, Ctrl o Alt + arrastrar (en la Mac, Ctrl + clic es el clic derecho); caminando, cualquier arrastre mira alrededor
    // los mismos comandos en la maqueta y en el inspector: arrastrar mueve la vista; clic derecho, ruedita, Ctrl o Alt + arrastrar giran
    const orb = !!motor.orbita, girar = e.button === 2 || e.button === 1 || (e.button === 0 && (e.ctrlKey || (e.altKey && !motor.editando) || motor.caminando || motor.mirando));
    arr = { x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, girar, panO: orb && !girar, btn: e.button, p: girar || orb ? null : motor.enPiso(e.clientX, e.clientY), mov: 0, t: performance.now() }; canvas.classList.add('arrastra');
    // con el dedo, editando: mantener apretado sobre una pieza la agarra (un arrastre corto sobre algo sin elegir mueve la vista, no la pieza)
    clearTimeout(largo); if (e.pointerType === 'touch' && motor.editando && motor.agarrarLargo) { const a0 = arr; largo = setTimeout(() => { if (arr === a0 && a0.mov < 8 && dedos.size === 1 && motor.agarrarLargo(e)) { arr = { editor: true }; frena(); canvas.classList.remove('arrastra'); try { navigator.vibrate && navigator.vibrate(12); } catch (err) {} motor.dirty = true; } }, 380); } });
  canvas.addEventListener('pointermove', e => {
    if (dedos.has(e.pointerId)) dedos.set(e.pointerId, { x: e.clientX, y: e.clientY });
    // dos dedos: primero se mira qué gesto es y después se hace solo ese. Pellizco (los dedos se separan, se juntan o giran entre sí): acerca hacia
    // donde están los dedos y, si la torsión es clara (más de unos 11°), además gira. Los dos dedos juntos para el mismo lado: de costado gira la vista
    // y hacia arriba o abajo la inclina (igual que en el trackpad). Así un pellizco no inclina de rebote ni un giro acerca sin querer.
    // (cada dedo avisa por separado: se mira una vez por cuadro, con los dos ya en su lugar; si no, el primero que avisa parece un pellizco)
    if (dedos.size === 2 && gesto) { if (!gesto.pend) { gesto.pend = true; requestAnimationFrame(dosDedos); } return; }
    if (!arr) { motor.pasar && motor.pasar(e); return; }
    if (arr.editor) { motor.mover && motor.mover(e); return; }
    const dx = e.clientX - arr.x, dy = e.clientY - arr.y; arr.x = e.clientX; arr.y = e.clientY; arr.mov += Math.abs(dx) + Math.abs(dy);
    const ahora = performance.now(), dt = Math.max(8, ahora - tMov) / 1000, mz = (v, n) => v * 0.6 + n * 0.4; tMov = ahora;
    if (arr.girar) { const a = C.yaw, b = C.pitch, ko = motor.orbita ? 0.75 : 1, mi = motor.apie ? (e.pointerType === 'touch' ? 0.0055 : 0.0042) : 0; C.yaw -= dx * (mi || 0.006 * ko); C.pitch = incl(C.pitch + dy * (mi || 0.004 * ko)); vel.yaw = mz(vel.yaw, (C.yaw - a) / dt); vel.pitch = mz(vel.pitch, (C.pitch - b) / dt); }
    else if (arr.panO) panO(dx, dy);
    else if (arr.p) { ubicarCam(); const q = motor.enPiso(e.clientX, e.clientY); if (q) { const ax = arr.p.x - q.x, az = arr.p.z - q.z; C.tx += ax; C.tz += az; vel.tx = mz(vel.tx, ax / dt); vel.tz = mz(vel.tz, az / dt); } }
    gira(); });
  function dosDedos() { if (!gesto) return; gesto.pend = false; if (dedos.size !== 2) return; { const [a, b] = [...dedos.values()], d = Math.hypot(a.x - b.x, a.y - b.y), ang = Math.atan2(b.y - a.y, b.x - a.x), mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2;
      if (!gesto.modo) { const esc = Math.abs(d / gesto.d0 - 1), tor = Math.abs(vuelta(ang - gesto.ang0)), ax = Math.abs(mx - gesto.mx0), ay = Math.abs(my - gesto.my0);
        if (esc > 0.08 || tor > 0.16) gesto.modo = 'pellizco'; else if (Math.hypot(ax, ay) > 14) { gesto.modo = 'orbita'; gesto.eje = ax > ay * 1.6 ? 'x' : ay > ax * 1.6 ? 'y' : 'xy'; }
        Object.assign(gesto, { d, ang, mx, my }); return; }
      if (gesto.modo === 'pellizco') { const p0 = motor.caminando || motor.orbita ? null : motor.enPiso(gesto.mx, gesto.my); zoomHacia(gesto.d / d, motor.caminando ? null : mx, my); if (!gesto.giro && Math.abs(vuelta(ang - gesto.ang0)) > 0.2) gesto.giro = true;
        if (gesto.giro) C.yaw -= vuelta(ang - gesto.ang); ubicarCam(); const p1 = p0 && motor.enPiso(mx, my); if (p0 && p1) { C.tx += p0.x - p1.x; C.tz += p0.z - p1.z; } }
      else { if (gesto.eje !== 'y') C.yaw -= (mx - gesto.mx) * 0.006; if (gesto.eje !== 'x') C.pitch = incl(C.pitch + (my - gesto.my) * 0.004); }
      Object.assign(gesto, { d, ang, mx, my }); gira(); } }
  const fin = e => { const tenia = dedos.has(e.pointerId); dedos.delete(e.pointerId); if (dedos.size < 2) gesto = null; canvas.classList.remove('arrastra'); clearTimeout(largo);
    if (!tenia || !arr) return; const a = arr; arr = null; if (performance.now() - tMov > 90 || a.editor) frena();
    if (a.editor) { motor.soltar && motor.soltar(e); return; }
    if (e.type !== 'pointerup' || a.mov >= 6 || performance.now() - a.t > 600) return;
    if (a.btn === 2) motor.alMenu && motor.alMenu(e); else if (a.btn === 0) motor.alTocar && motor.alTocar(e); };
  canvas.addEventListener('dblclick', e => { if (motor.alDoble) motor.alDoble(e); });
  canvas.addEventListener('pointerup', fin); canvas.addEventListener('pointercancel', fin);
  // rueda y trackpad. Mouse: la rueda acerca hacia el puntero. Trackpad: dos dedos arriba/abajo acercan, dos dedos de costado giran, pellizco acerca
  // (el navegador lo manda como rueda con Ctrl), Shift + dos dedos inclina. Caminando, la rueda acerca o aleja la cámara del muñeco.
  const rg = { t: 0, eje: null, ax: 0, ay: 0 };
  canvas.addEventListener('wheel', e => { if (o.ruedaConCtrl && !motor.editando && !motor.caminando && !document.fullscreenElement && !(e.ctrlKey || e.metaKey)) return;
    e.preventDefault(); viaje = null; frena(); const k = e.deltaMode ? 30 : 1, dx = e.deltaX * k, dy = e.deltaY * k;
    if (motor.alRueda && motor.alRueda(e, dx, dy)) { motor.dirty = true; return; }
    // un mismo gesto de dos dedos en el trackpad (eventos seguidos) queda en lo que empezó: girar o acercar. Si no, un dedo que se desvía hace las dos cosas a la vez.
    const ya = performance.now(); if (ya - rg.t > 180) { rg.eje = null; rg.ax = rg.ay = 0; } rg.t = ya;
    if (!e.ctrlKey && !e.shiftKey && !rg.eje) { rg.ax += Math.abs(dx); rg.ay += Math.abs(dy); if (rg.ax + rg.ay >= 20 || Math.abs(dy) >= 40) rg.eje = rg.ax > rg.ay ? 'x' : 'y'; }
    if (e.shiftKey && !e.ctrlKey) C.pitch = incl(C.pitch + (dy || dx) * 0.003);
    else if (!e.ctrlKey && rg.eje === 'x') C.yaw -= dx * (motor.orbita ? 0.003 : 0.004);
    else if (e.ctrlKey || rg.eje === 'y') { rueda.k += dy * (e.ctrlKey && Math.abs(dy) < 50 ? (motor.orbita ? 0.006 : 0.009) : motor.orbita ? 0.0009 : 0.0011); rueda.x = motor.caminando ? null : e.clientX; rueda.y = e.clientY; }
    gira(); }, { passive: false });
  // Safari en la Mac: girar y pellizcar con dos dedos sobre el trackpad
  let gs = null; canvas.addEventListener('gesturestart', e => { e.preventDefault(); gs = { r: e.rotation, s: e.scale }; });
  canvas.addEventListener('gesturechange', e => { e.preventDefault(); if (!gs) return; C.yaw += (e.rotation - gs.r) * Math.PI / 180; zoomHacia(gs.s / e.scale, motor.caminando ? null : e.clientX, e.clientY); gs = { r: e.rotation, s: e.scale }; gira(); });
  canvas.addEventListener('gestureend', e => { e.preventDefault(); gs = null; });
  // ---------- mira: el mouse tomado, como en un juego ----------
  // Mover el mouse mira (sin arrastrar) y la mira del centro de la pantalla hace de puntero: todo lo que el editor hace con el mouse (elegir, agarrar,
  // ubicar, dibujar) lo hace igual, apuntando con la mira. Por eso los toques del mouse se vuelven a mandar como si salieran del centro de la pantalla.
  // Esc suelta el mouse (lo hace el navegador). motor.mira(true) lo toma (tiene que venir de un clic o una tecla); motor.mirando dice si está tomado.
  // ---------- ajustes del jugador (se guardan en el equipo): sensibilidad del mouse, eje invertido y una tecla por acción ----------
  // Las teclas se leen por acción: quien las usa (recorrer, el editor) pasa cada tecla por motor.canon(), que devuelve la tecla de fábrica de la acción
  // que el jugador puso en esa tecla. Una tecla de fábrica que quedó sin acción no hace nada. Mañana el mando y la VR entran por el mismo lugar.
  const ACC = { adelante: 'w', atras: 's', izq: 'a', der: 'd', saltar: ' ', correr: 'shift', subir: 'e', bajar: 'q', vista: 'v', editar: 'f', inventario: 'tab', girar: 'r' };
  const AJ = { sens: 1, invY: false, encimar: false, personaje: '', teclas: {} }; try { const g = JSON.parse(localStorage.getItem('motor.ajustes')); if (g && typeof g === 'object') Object.assign(AJ, g, { teclas: { ...(g.teclas || {}) } }); } catch (er) {}
  // lo guardado en la cuenta de la persona (o.ajustes, lo pasa la app) gana sobre lo de este equipo; la calidad de imagen queda por equipo
  if (o.ajustes && typeof o.ajustes === 'object') { const { calidad, ...c } = o.ajustes; Object.assign(AJ, c, { teclas: { ...(c.teclas || {}) } }); }
  let DE = {}; const teclaDe = a => AJ.teclas[a] || ACC[a];
  function mapear() { DE = {}; for (const a in ACC) DE[teclaDe(a)] = ACC[a]; for (const a in ACC) if (!(ACC[a] in DE)) DE[ACC[a]] = ''; AJ.sens = Math.max(0.2, Math.min(3, +AJ.sens || 1)); }
  mapear(); motor.aj = AJ; motor.ACC = ACC; motor.teclaDe = teclaDe; motor.canon = k => (k in DE ? DE[k] : k);
  motor.nomTecla = k => ({ ' ': 'Espacio', shift: 'Shift', tab: 'Tab', enter: 'Enter', control: 'Ctrl', alt: 'Alt', arrowup: '↑', arrowdown: '↓', arrowleft: '←', arrowright: '→', backspace: 'Retroceso', capslock: 'Bloq Mayús' }[k] || (k.length === 1 ? k.toUpperCase() : k.charAt(0).toUpperCase() + k.slice(1)));
  motor.guardarAj = () => { mapear(); try { localStorage.setItem('motor.ajustes', JSON.stringify(AJ)); } catch (er) {} motor.alAjustes && motor.alAjustes(); motor.alGuardarPrefs && motor.alGuardarPrefs(); };
  const MI = { x: 0, y: 0, f: NaN, t: -1e9, btn: 0, ok: false, falla: 0, s: 0.0021, prog: -1e9, tomo: -1e9, llena: -1e9, cua: 0, fs: false, solo: false, solas: 0 }, sint = new WeakSet(); motor.mirando = false; motor.safari = /^((?!chrome|chromium|android|crios|fxios|edg).)*safari/i.test(navigator.userAgent); motor.sinMira = !canvas.requestPointerLock || navigator.webdriver === true;   // un navegador manejado por un programa (las pruebas) no toma el mouse: el de pruebas se cae al apretar una tecla con el mouse tomado
  const enCentro = () => { const r = canvas.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; };
  function alCentro(tipo, e) { const [x, y] = enCentro(), ini = { bubbles: true, cancelable: true, clientX: x, clientY: y, button: e ? e.button : -1, buttons: e ? e.buttons : MI.btn, shiftKey: e ? e.shiftKey : !!teclas.shift, altKey: e ? e.altKey : !!teclas.alt, ctrlKey: !!(e && e.ctrlKey), metaKey: !!(e && e.metaKey) };
    const s = tipo === 'dblclick' ? new MouseEvent(tipo, ini) : new PointerEvent(tipo, { ...ini, pointerId: (e && e.pointerId) || 1, pointerType: 'mouse', isPrimary: true }); sint.add(s); canvas.dispatchEvent(s); }
  // si la maqueta (o la página que la contiene) entró recién a pantalla completa. Se mira y no se engancha un aviso a la página de afuera: eso dejaba en memoria cada maqueta cerrada. Salir no cuenta: es Esc
  const llenando = () => { let f = document.fullscreenElement || document.webkitFullscreenElement; try { f ||= parent.document.fullscreenElement || parent.document.webkitFullscreenElement; } catch (e) {} f = !!f; if (f !== MI.fs) { MI.fs = f; if (f) MI.llena = performance.now(); } };
  function ponMira(on) { if (motor.mirando === on) return; motor.mirando = on; MI.x = MI.y = 0; MI.f = NaN; MI.btn = 0; const ya = performance.now(); llenando(); if (on) { MI.ok = true; MI.solo = false; MI.tomo = ya; MI.cua = 0; frena(); } else MI.t = performance.now();
    document.documentElement.classList.toggle('mirando', on); canvas.classList.remove('sobre', 'arrastra'); const suelto = !on && ya - MI.prog > 500, pronto = suelto && motor.caminando && (ya - MI.tomo < 2000 || MI.cua < 30 || ya - MI.llena < 1500), solo = suelto && !pronto; if (suelto && !pronto) MI.solas = 0; if (pronto && ++MI.solas >= 2) motor.sinMira = true; motor.alMira && motor.alMira(on, solo); motor.dirty = true;
    // el mouse se soltó sin que el motor lo pidiera (Esc o se cambió de ventana): como en cualquier juego, eso es la pausa
    // salvo que lo suelte apenas lo tomó: eso lo hace el navegador solo (Safari, al cambiar de ventana para la pantalla completa) y abría la pausa en la cara. Se sigue caminando con el teclado y se vuelve a tomar una vez; si lo suelta de nuevo, se mira arrastrando
    if (pronto && !motor.sinMira) setTimeout(() => { if (motor.caminando && !motor.mirando && document.hasFocus() && !document.documentElement.classList.contains('mpausada')) { MI.solo = true; motor.mira(true); } }, 900);
    if (solo) motor.alPausa && motor.alPausa(); if (on) motor.alRetomar && motor.alRetomar(); }
  motor.mira = (on, porEsc) => { if (on === motor.mirando) return; if (!on) { MI.prog = porEsc ? -1e9 : performance.now(); if (document.pointerLockElement === canvas) document.exitPointerLock(); else ponMira(false); return; }
    if (motor.sinMira || tactil) return; try { const q = canvas.requestPointerLock(); if (q && q.catch) q.catch(() => {}); } catch (er) {} };
  motor.reapuntar = () => { MI.f = NaN; motor.dirty = true; };   // vuelve a mirar qué hay en la mira (cambió la herramienta o lo que se tiene en la mano)
  motor._mira = ponMira;   // para las pruebas (el navegador de pruebas no siempre deja tomar el mouse)
  document.addEventListener('pointerlockchange', () => ponMira(document.pointerLockElement === canvas));
  // si el navegador no deja tomar el mouse nunca (dos intentos y ninguno anduvo), se sigue como antes: mirar arrastrando
  document.addEventListener('pointerlockerror', () => { if (!MI.ok && ++MI.falla >= 2) { motor.sinMira = true; motor.alMira && motor.alMira(false); } else if (MI.solo) MI.solo = false; else motor.alMiraFalla && motor.alMiraFalla(); });   // el navegador no dejó tomar el mouse esta vez: se avisa cómo seguir
  const tope = v => Math.max(-120, Math.min(120, v || 0));
  for (const t of ['pointerdown', 'pointerup', 'pointercancel', 'pointermove', 'dblclick']) addEventListener(t, e => { if (!motor.mirando || sint.has(e) || e.target !== canvas || (e.pointerType && e.pointerType !== 'mouse')) return;
    e.stopImmediatePropagation(); if (t === 'pointermove') { MI.x += tope(e.movementX); MI.y += tope(e.movementY); return; } MI.btn = e.buttons || 0; alCentro(t, e); }, true);
  addEventListener('keydown', e => { if (e.key !== 'Escape') return; if (motor.mirando) { e.stopImmediatePropagation(); motor.mira(false, true); } else if (performance.now() - MI.t < 350) e.stopImmediatePropagation(); }, true);
  // dónde está el puntero, para medir cuánto se corrió. Con el mouse tomado siempre está en el medio de la pantalla: lo que se corre es la mira (en puntos de la pantalla) y uno mismo, al caminar (de costado: lo de arriba y abajo es la altura de una manija)
  motor.puntero = e => { if (!motor.mirando) return [e.clientX, e.clientY]; const k = canvas.clientHeight / (2 * Math.tan(cam.fov * Math.PI / 360)); return [(C.tx * 1.3 + C.tz * 1.7) * 300 - C.yaw * k, C.pitch * k]; };
  // cada cuadro: el giro del mouse entra apenas suavizado (sin saltos) y, si la cámara se movió, lo que se apunta se actualiza una vez.
  // Con una lente más cerrada (tercera persona) gira menos: el mismo movimiento corre siempre lo mismo en la pantalla
  function miraGira(dt) { MI.cua++; llenando(); if (!MI.x && !MI.y) return; const k = 1 - Math.exp(-dt * 60), dx = MI.x * k, dy = MI.y * k; MI.x -= dx; MI.y -= dy; if (Math.abs(MI.x) < 0.02) MI.x = 0; if (Math.abs(MI.y) < 0.02) MI.y = 0;
    const s = MI.s * AJ.sens * Math.tan(cam.fov * Math.PI / 360) / 0.577; C.yaw -= dx * s; C.pitch = incl(C.pitch + dy * s * (AJ.invY ? -1 : 1)); viaje = null; gira(); }
  function miraApunta() { const f = C.tx * 3.1 + C.tz * 5.3 + (C.ty || 0) * 7.7 + C.yaw * 11.9 + C.pitch * 13.3 + C.d * 17.1; if (Math.abs(f - MI.f) < 1e-5) return; MI.f = f; alCentro('pointermove'); }
  const escribe = e => /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName) || e.target.isContentEditable;
  addEventListener('keydown', e => { if (escribe(e) || e.metaKey || e.ctrlKey) return; teclas[e.key.toLowerCase()] = 1; });
  addEventListener('keyup', e => { teclas[e.key.toLowerCase()] = 0; }); addEventListener('blur', () => { teclas = {}; });

  // ---------- calidad de imagen (Ajustes › Imagen): automática (de fábrica), alta o liviana ----------
  // Automática: quieta, siempre entera; en movimiento, con los puntos que el equipo puede sin perder el paso (ritmo.js): la escena se dibuja más chica y la última pasada la estira (imagen.js), sin salto.
  // Alta: siempre nítida. Liviana: menos puntos, sombras más chicas y sin el resplandor ni las sombras de contacto (para equipos viejos).
  const gl = renderer.getContext(), RI = ritmo(gl), PR = { full: Math.min(devicePixelRatio || 1, 2), quieto: -1e9, pose: '', rapido: false, nuevo: false };   // nuevo: el cuadro que viene estrena programas
  if (!['auto', 'alta', 'liviana'].includes(AJ.calidad)) AJ.calidad = 'auto';
  function sombraCalidad() { const s = (tactil ? 1024 : 2048) >> (AJ.calidad === 'liviana' ? 1 : 0); if (sol.shadow.mapSize.x !== s) { sol.shadow.mapSize.set(s, s); sol.shadow.tira(); } }
  sombraCalidad();
  motor.calidades = [['auto', 'Automática'], ['alta', 'Alta'], ['liviana', 'Liviana']];
  motor.calidad = q => { if (q === undefined) return AJ.calidad; if (!['auto', 'alta', 'liviana'].includes(q)) return; AJ.calidad = q; RI.olvida(); sombraCalidad(); filtroLienzo(); motor.guardarAj(); motor.dirty = true; };
  function calidadCuadro(t) { const pose = [C.tx, C.tz, C.ty || 0, C.yaw, C.pitch, C.d].map(v => v.toFixed(3)).join(), mueve = pose !== PR.pose || !!(arr && !arr.editor) || !!gesto; PR.pose = pose; if (mueve) PR.quieto = t;
    const q = AJ.calidad, rapido = PR.rapido = mueve || t - PR.quieto < 180, esc = rapido && q === 'auto' ? post ? RI.mueve(t) : tactil ? RI.salta(t) : 1 : 1, quiere = q === 'liviana' ? Math.min(PR.full, 1) : post || esc === 1 ? PR.full : Math.max(0.75, Math.round(PR.full * esc * 8) / 8);
    if (post) { post.escala = esc; post.muestras = q === 'liviana' ? 2 : quiere < 1.5 || q === 'alta' || (RI.finos > 0 && !tactil) ? 4 : 2; post.pobre = esc < 0.6 && RI.ms > 26; post.fina = !tactil && esc === 1; }   // pobre: ni con la mitad de los puntos llega; al moverse va sin sombra de contacto. fina: la sombra de contacto de cada cuadro lleva el doble de muestras y dos pasadas de suavizado
    if (Math.abs(renderer.getPixelRatio() - quiere) > 0.01) { renderer.setPixelRatio(quiere); motor.dirty = true; } }

  // lazo de dibujo: solo dibuja cuando algo cambió o hay animación (ahorra batería en el celular)
  const SX = new THREE.Vector3(), SY = new THREE.Vector3(), hal = (i, b) => { let f = 1, r = 0; for (; i > 0; i = Math.floor(i / b)) { f /= b; r += f * (i % b); } return r; }; let AC = 0, tSuc = 0; renderer.info.autoReset = false;
  motor.enFoto = (t, ms = 1200) => t - PR.quieto > ms && (!motor.caminando || t - PR.quieto > ms + 2500);   // la vista lleva un rato quieta: la gente se queda como para la foto
  let prev = performance.now(), n = 0, t0 = prev, acc = 0; motor.stats = { fps: 0, ms: 0, dibujos: 0, triangulos: 0 };
  // un cuadro. k = 0: el de siempre; 1, 2, 3…: el número k de los que se juntan, con el sol en otro punto de su disco. Devuelve si quedaron sombras por rehacer
  function dibuja(t, k) { if (k > 1) { const r = 0.0085 * Math.sqrt(hal(k, 5)), a = 6.2832 * hal(k, 7); SX.set(SD.z, 0, -SD.x).normalize(); SY.crossVectors(SD, SX); SOLJ.copy(SX).multiplyScalar(Math.cos(a) * r).addScaledVector(SY, Math.sin(a) * r); } else SOLJ.set(0, 0, 0);
    const so = sol.shadow, LO = motor.lotes, suelto = f => LO ? LO.dibuja(f) : f(); PG.empieza(cam); scene.userData.cuadro = (scene.userData.cuadro || 0) + 1;   // suelto: la escena, sin recorrer lo que ya está en un lote (lotes.js)
    try { ubicarCam(); if (LO) LO.mirar(t, motor.cargando()); scene.updateMatrixWorld(); so.radius = k > 1 || PR.rapido ? 1 : 2; if (motor.espejo) suelto(() => motor.espejo(cam, k)); for (const f of motor.previas) f(cam);
      if (post) for (let i = 0; i < 3; i++) post.bal[i] = balT[i] * motor.balK[i]; renderer.toneMappingExposure = expoT * motor.expoK; LUZ.c0.w = motor.tema === 'oscuro' ? 0 : 0.55 / renderer.toneMappingExposure; LUZ.s.x = cieloU.fu.value = lejos.fu.value = Math.pow(Math.max(1, motor.expoK), -0.62);   // con la cámara adentro se abre para el ambiente: lo que se ve por la ventana acompaña a medias y no se quema
      PUNTO.ojo.setFromMatrixPosition(cam.matrixWorld); PUNTO.orto = !cam.isPerspectiveCamera; PUNTO.k = cam.projectionMatrix.elements[5] * canvas.height / 2;
      suelto(() => { so.revisa(scene, t); so.elige(sol.position, t, k); scene.userData.sombra = so.pasos.some(q => q[1] < 2 || so.tandas);   /* los muebles van completos cuando se rehace su sombra, también los que están atrás de la cámara */ scene.userData.foto = !!motor.sacando; scene.matrixWorldAutoUpdate = false; if (post) post.dibujar(scene, cam, k, AJ.calidad === 'liviana'); else renderer.render(scene, cam); });
    } finally { scene.matrixWorldAutoUpdate = true; PUNTO.k = 0; PG.termina(); }
    if (PG.sombra) { PG.sombra = false; so.todas = true; } return so.pendiente; }   // sombra: a una caja le faltó algo que no estaba compilado, se rehacen las cuatro
  // una foto grande (foto.js): se agranda el lienzo, se juntan n cuadros y se devuelve la imagen. Mientras tanto la pantalla no se dibuja
  motor.fotoGrande = (w, h, n, avance, corta) => new Promise((listo, mal) => { const pr = renderer.getPixelRatio(), mu = post && post.muestras, medida = (p, a, b) => { renderer.setPixelRatio(p); renderer.setSize(a, b, false); cam.aspect = a / b; cam.updateProjectionMatrix(); }; motor.sacando = true; if (!post) n = 1; else { post.muestras = 0; if (RI.ms > 90) n = Math.min(n, 24); } medida(1, w, h); let i = 0;
    const cierra = () => { if (post) post.muestras = mu; medida(pr, canvas.clientWidth, canvas.clientHeight); motor.sacando = false; motor.dirty = true; }, sigue = () => { try { if (corta && corta()) { cierra(); return listo(null); } if (PG.espera.length && !PG.paso(cam)) return requestAnimationFrame(sigue); dibuja(performance.now(), post ? i + 1 : 0); if (PG.espera.length) return requestAnimationFrame(sigue); if (++i >= n) return canvas.toBlob(b => { cierra(); listo(b); }, 'image/jpeg', 0.95); avance && avance(i / n); requestAnimationFrame(sigue); } catch (e) { cierra(); mal(e); } }; sigue(); });
  motor.lentitud = () => RI.ms; motor.puntosDe = () => post ? RI.esc : renderer.getPixelRatio() / PR.full;   // con qué parte de los puntos se está dibujando
  // cuánto hay que cuidar al dibujar reflejos (espejos.js): 0 nada (quieta, o llega bien) · 1 cuadro por medio · 3 ninguno mientras se mueve. Moverse parejo manda: si el equipo ya baja los puntos para llegar,
  // los reflejos esperan a que la vista quede quieta. Vuelven a probar a los cuatro segundos; si otra vez no alcanza, al doble, y así hasta dos minutos
  let cuido = 0, tCu = 0, aguanta = 4000; motor.lento = () => { if (!PR.rapido || motor.sacando) return 0; const t = performance.now(), n = RI.esc < 1 || RI.ms > 1.8 * RI.meta ? 3 : RI.ms > 1.25 * RI.meta ? 1 : 0;
    if (n > cuido) { if (n === 3) aguanta = Math.min(120000, aguanta * 2); cuido = n; tCu = t; } else if (n === cuido) { if (n) tCu = t; else if (t - tCu > 60000) aguanta = 4000; } else if (t - tCu > aguanta) { cuido = n; tCu = t; } return cuido; };
  // promesa del próximo cuadro entero, ya en la pantalla: la espera la pantalla de carga
  motor.placa = PG; motor.cargando = () => llega.length > 0; motor.completa = (ms = 20000) => new Promise(r => { llega.push(r); setTimeout(r, ms); motor.dirty = true; });
  // al cerrarse, la placa suelta todo en el momento. Si no, los cientos de megas de cada lugar abierto quedaban ocupados hasta que el navegador juntara la basura, en medio del que se abría después
  addEventListener('pagehide', e => { if (!e.persisted) renderer.forceContextLoss(); });
  // al tocar un botón, primero responde el botón: la maqueta le deja libre la placa por dos cuadros y, si estaba afinando la imagen quieta, espera medio segundo (en un equipo lento, cada
  // cuadro suyo demoraba al botón). Si además la placa viene lenta, primero termina lo que tenía pedido. La app que la tiene adentro lo pide con motor.cede()
  let cedo = 0, calma = 0; motor.cede = () => { cedo = 2; calma = performance.now() + 500; }; for (const k of ['pointerdown', 'pointerup']) addEventListener(k, e => { if (e.target !== canvas) motor.cede(); }, { capture: true, passive: true });
  const fallan = new WeakSet(); let primero = true, tAbre = 0, tVa = 0; function cuadro(t) { requestAnimationFrame(cuadro); if (motor.duerme) return;   /* la app la tiene guardada mientras muestra otra cosa */ enLazo = true; try { paso(t); } finally { enLazo = false; } }
  function paso(t) { marco = null; if (gl.isContextLost()) { prev = t; return; } RI.mira(t); const de = motor.detras, abre = llega.length > 0; if (de > 1) { prev = t; return; } PG.apuro = abre && !de; PG.suave = de > 0; if (motor.sacando) { prev = t; return; } if (cedo > 0) { if (RI.ms < 30 || !RI.espera || t > calma - 350) cedo--; if (!PG.apuro) { prev = t; return; } }
    // lo que la placa tiene que compilar, un poco por cuadro. Si al último cuadro le faltó algo, la imagen queda como estaba hasta tenerlo (sin la imagen en dos pasos, en el celular, no se puede: cada cosa aparece apenas está)
    if (PG.hay()) { const eran = PG.queda(), prisa = PG.prisa.length, ya = PG.paso(cam); if (prisa && !PG.prisa.length) motor.dirty = true; if (eran) { if (motor.alPreparar) motor.alPreparar(ya ? 1 : 1 - PG.queda() / PG.total, performance.now() - PG.desde); if (ya) motor.dirty = PR.nuevo = true; else if ((PG.falto || PG.apuro) && post) { if (motor.adelanta) motor.adelanta(t, true); prev = t; return; } } }
    if (motor.armando) { if (enSucio) entorno(); prev = t; return; }   // al abrir, mientras se arman las piezas (maqueta.js): no hay qué mostrar todavía
    // por detrás, o con la pantalla de carga puesta y modelos por llegar, solo se dibuja de vez en cuando, para ir pidiendo lo suyo: cada cuadro entero demora a los demás
    const viene = () => abre && t - (tAbre ||= t) < 2500 && !!motor.vienen && motor.vienen(); if (post && t - tVa < 160 && (de || viene())) { if (motor.adelanta) motor.adelanta(t, true); prev = t; return; }
    const dt = Math.max(0, Math.min(0.05, (t - prev) / 1000)); prev = t;   /* el primer cuadro puede traer una hora anterior a la de arranque */
    if (canvas.clientWidth && (canvas.width !== Math.floor(canvas.clientWidth * renderer.getPixelRatio()) || canvas.height !== Math.floor(canvas.clientHeight * renderer.getPixelRatio()))) {
      renderer.setSize(canvas.clientWidth, canvas.clientHeight, false); cam.aspect = canvas.clientWidth / canvas.clientHeight; cam.updateProjectionMatrix(); motor.dirty = true; }
    // la rueda acerca en varios cuadros y lo que se soltó en movimiento frena de a poco
    if (Math.abs(rueda.k) > 1e-4) { const p = rueda.k * (1 - Math.exp(-dt * 16)); rueda.k -= p; zoomHacia(Math.exp(p), rueda.x, rueda.y); } else rueda.k = 0;
    if (!arr && !gesto && (vel.yaw || vel.pitch || vel.tx || vel.tz)) { const f = Math.exp(-dt * 5.5); C.yaw += vel.yaw * dt; C.pitch = incl(C.pitch + vel.pitch * dt); C.tx += vel.tx * dt; C.tz += vel.tz * dt;
      for (const k in vel) { vel[k] *= f; if (Math.abs(vel[k]) < (k === 'tx' || k === 'tz' ? 0.05 : 0.002)) vel[k] = 0; } motor.dirty = true; }
    if (viaje) { viaje.t += dt / viaje.dur; const k = viaje.t >= 1 ? 1 : 1 - Math.pow(1 - viaje.t, 3); for (const q of ['tx', 'tz', 'yaw', 'pitch', 'd', 'ty']) C[q] = viaje.de[q] + (viaje.a[q] - viaje.de[q]) * k; if (viaje.t >= 1) viaje = null; motor.dirty = true; }
    if (motor.mirando) miraGira(dt);
    for (const f of motor.cada) try { if (f(dt, t)) motor.dirty = true; } catch (e) { if (!fallan.has(f)) { fallan.add(f); setTimeout(() => { throw e; }); } }   // si algo de lo que corre en cada cuadro falla, se avisa una vez y la maqueta se sigue dibujando
    if (rayos.hay()) rayos.paso(3);
    calidadCuadro(t);
    // cámara quieta y nada que cambie: se juntan cuadros hasta que la imagen queda como una foto (imagen.js); después no se dibuja más
    if (motor.nodibujar || !RI.cabe()) return;   // a la placa le sobra trabajo atrasado: el que sigue espera (ritmo.js)
    if (motor.dirty) { motor.dirty = false; tSuc = t; AC = 0; } else { if (!post || AJ.calidad === 'liviana' || t < calma || t - tSuc < 220 || AC >= post.tope * (post.siempre || RI.ms < 45 ? 1 : RI.ms < 90 ? 0.35 : 0)) return; AC++; }   // en un equipo lento no se junta: tendría la máquina a pleno un minuto por cada cambio
    if (enSucio && !entorno()) { motor.dirty = true; return; }
    renderer.info.reset(); const a = performance.now(); tVa = t; let entero = false, sigue = true; RI.abre(post ? post.escala : renderer.getPixelRatio());
    // avisa: la imagen entera, a quien la espera. Ni con algo por compilar o por llegar, ni sin la luz de adentro (falta, luz.js)
    try { sigue = dibuja(t, AC) || PG.sigue; entero = !PG.falto; } finally { RI.cierra(t, entero && !PR.nuevo, entero && llega.length && !PG.queda() && !PG.sigue && !viene() && !(motor.falta && motor.falta(t)) ? llega.splice(0) : null); }
    if (sigue || !entero || llega.length) motor.dirty = true; if (!entero && post) return; PR.nuevo = false; if (AC === 1 || primero) { primero = false; PG.barre(!post); } acc += performance.now() - a; if (AC) return; n++; for (const f of motor.despues) f(); if (motor.mirando) miraApunta();
    if (t - t0 > 600) { Object.assign(motor.stats, { fps: Math.round(n * 1000 / (t - t0)), ms: +(acc / Math.max(1, n)).toFixed(1), dibujos: renderer.info.render.calls, triangulos: renderer.info.render.triangles, pr: renderer.getPixelRatio(), esc: post ? post.escala : 1 }); n = 0; acc = 0; t0 = t; } }
  let guardado = null; try { guardado = localStorage.getItem('motor.tema'); } catch (e) {}
  { const t0 = o.tema || guardado || (matchMedia('(prefers-color-scheme: dark)').matches ? 'oscuro' : 'claro'); let h0 = null; try { h0 = localStorage.getItem('motor.hora'); } catch (e) {} if (!o.tema && HORAS[h0] && HORAS[h0].base === (t0 === 'oscuro' ? 'oscuro' : 'claro')) motor.hora = h0; motor.ponerTema(t0); }
  requestAnimationFrame(cuadro);
  return motor;
}
