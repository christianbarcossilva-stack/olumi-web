// Motor común (beta) · lo que se ve a lo lejos (22 y 23/12): una línea de árboles, atrás lomas con potreros y más atrás cerros metidos en la bruma, para que el
// horizonte no sea una raya. Son tres cintas alrededor de la cámara, en un solo dibujo, con la silueta calculada en la placa: nada de memoria. Van con la
// cámara como el cielo (nunca se llega a ellas) y, mirando desde muy alto, se desvanecen. Los montes de más cerca son árboles de verdad (vegetacion.js).
import * as THREE from 'three';

const VS = 'attribute vec2 aT; varying vec3 vP; varying vec2 vT; void main(){ vP = position; vT = aT; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }';
const FS = `uniform vec3 hor; uniform float luz, ve, fu; varying vec3 vP; varying vec2 vT; float h(float x){ return fract(sin(x * 127.1) * 43758.5453); } float n(float x){ float i = floor(x), f = x - i; f = f * f * (3.0 - 2.0 * f); return mix(h(i), h(i + 1.0), f); }
  // la cinta da la vuelta entera: lo que dibuja la silueta entra una cantidad justa de veces, así donde se junta no queda un escalón. A: la vuelta, de 0 a 1; C: lo que mide
  float A, C; float v(float L, float s){ float N = floor(C / L + 0.5), x = A * N, i = floor(x), f = x - i; f = f * f * (3.0 - 2.0 * f); return mix(h(mod(i, N) + s), h(mod(i + 1.0, N) + s), f); }
  // el borde de arriba de una hilera de copas: cada árbol con su ancho y su alto
  float copas(float w, float s){ float N = floor(C / w + 0.5), x = A * N, i = floor(x), t = 0.0; for (int j = -1; j < 2; j ++) { float k = i + float(j), m = mod(k, N), d = (x - k - 0.5 - 0.6 * (h(m + s) - 0.5)) / (0.55 + 0.5 * h(m + s + 3.0)); t = max(t, (0.5 + 0.5 * h(m * 1.7 + s + 7.0)) * sqrt(max(0.0, 1.0 - d * d))); } return t; }
  void main(){ A = atan(vP.z, vP.x) / 6.2831853 + 0.5; C = 6.2831853 * vT.y; float a = A * C, y = vP.y, t, k; vec3 c;   // a: metros a lo largo de la cinta
    if (vT.x < 0.5) { float m = smoothstep(0.36, 0.56, v(270.0, 0.0) * 0.62 + v(90.0, 7.0) * 0.38), al = 0.7 + 0.8 * v(75.0, 3.0); t = m * (3.0 + 11.5 * copas(9.0, 1.0) * al) + (1.0 - m) * 3.4 * copas(6.0, 5.0) * smoothstep(0.35, 0.6, v(31.0, 11.0)); t = max(t, 1.8); float g = clamp(y / max(t, 0.1), 0.0, 1.0); c = mix(vec3(0.030, 0.042, 0.018), vec3(0.092, 0.112, 0.045), g * 0.75 + 0.35 * (n(a / 2.3 + floor(y / 1.9) * 13.7) - 0.4)) * (0.85 + 0.3 * n(a / 48.0 + 2.0)); c = mix(vec3(0.112, 0.138, 0.052), c, smoothstep(1.4, 2.6, t)); k = 0.22; }
    else if (vT.x < 1.5) { t = 9.0 + 25.0 * v(940.0, 0.0) + 9.0 * v(270.0, 5.0); float i = floor(a / 190.0 + 0.6 * n(y / 9.0 + a / 400.0)), j = floor(y / (6.0 + 5.0 * h(i))), u = h(i * 3.1 + j * 7.7); c = u < 0.5 ? vec3(0.112, 0.138, 0.052) : u < 0.8 ? vec3(0.150, 0.152, 0.066) : vec3(0.205, 0.172, 0.088); float ar = smoothstep(0.62, 0.74, n(a / 17.0 + j * 5.3) * 0.6 + n(a / 60.0 + 9.0) * 0.4) * (1.0 - smoothstep(1.5, 5.0, mod(y, 9.0))); c = mix(c, vec3(0.045, 0.062, 0.028), ar * 0.8); k = 0.47; }
    else { t = 20.0 + 60.0 * v(1900.0, 0.0) + 24.0 * v(610.0, 3.0) + 7.0 * v(190.0, 0.0); c = vec3(0.105, 0.135, 0.095); k = 0.74 + 0.1 * (1.0 - smoothstep(0.0, t, y)); }
    float an = max(fwidth(y), 0.02); gl_FragColor = vec4(mix(c * luz, hor, k) * fu, (1.0 - smoothstep(t - an, t + an, y)) * ve); if (gl_FragColor.a < 0.004) discard;
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`;
export function lejania(motor) { const g = new THREE.Group(), u = { hor: { value: new THREE.Color() }, luz: { value: 1 }, ve: { value: 1 }, fu: { value: 1 } }, P = [], T = [], I = [];
  for (const [tipo, R, alto] of [[2, 3900, 125], [1, 2500, 48], [0, 1400, 24]]) { const n0 = P.length / 3, n = 96; for (let i = 0; i <= n; i++) { const a = i / n * Math.PI * 2; for (const y of [-0.5, alto]) { P.push(Math.cos(a) * R, y, Math.sin(a) * R); T.push(tipo, R); } if (i) { const j = n0 + i * 2; I.push(j - 2, j, j - 1, j - 1, j, j + 1); } } }   // de atrás para adelante
  const G = new THREE.BufferGeometry(); G.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); G.setAttribute('aT', new THREE.Float32BufferAttribute(T, 2)); G.setIndex(I); const k = new THREE.Mesh(G, new THREE.ShaderMaterial({ uniforms: u, vertexShader: VS, fragmentShader: FS, side: THREE.DoubleSide, transparent: true, depthWrite: false, fog: false })); k.renderOrder = -9; k.userData.noPica = k.userData.noChoca = true; k.raycast = () => {}; k.frustumCulled = false; g.add(k);
  motor.scene.add(g); motor.lejania = g; g.fu = u.fu;
  // de noche las siluetas quedan casi negras contra el cielo azul; el color de la bruma es el del horizonte
  g.pinta = (h, luz) => { u.hor.value.copy(h); u.luz.value = luz * 1.5; };
  motor.cada.push(() => { const p = motor.cam.position, v = motor.estilo === 'limpia' || motor.orbita ? 0 : 1 - Math.min(1, Math.max(0, (p.y - 70) / 130)); u.ve.value = v; g.visible = v > 0.003 && g.userData.va !== false; g.position.set(p.x, 0, p.z); return false; }); return g; }
