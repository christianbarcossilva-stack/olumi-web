// Motor común (beta) · lo que se ve a lo lejos (22/12): una línea de árboles y, atrás, lomas suaves metidas en la bruma, para que el horizonte no sea una raya.
// Son dos cintas alrededor del lugar, con la silueta dibujada en la placa: dos dibujos y nada de memoria. Mirando desde alto se desvanecen (de arriba no van).
import * as THREE from 'three';

const VS = 'varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }';
const FS = `uniform vec3 hor, col; uniform float ve, tipo, R, fu; varying vec3 vP; float h(float x){ return fract(sin(x * 127.1) * 43758.5453); } float n(float x){ float i = floor(x), f = x - i; f = f * f * (3.0 - 2.0 * f); return mix(h(i), h(i + 1.0), f); }
  void main(){ float a = atan(vP.z, vP.x) * R, y = vP.y, t, k;   // a: metros a lo largo de la cinta
    if (tipo < 0.5) { float m = smoothstep(0.34, 0.62, n(a / 260.0) * 0.6 + n(a / 90.0 + 7.0) * 0.4); t = m * (5.0 + 5.0 * n(a / 38.0) + 3.6 * n(a / 11.0) + 2.0 * n(a / 4.3) + 1.1 * n(a / 1.7)) + (1.0 - m) * (1.2 + 1.6 * n(a / 9.0)); k = 0.42 - 0.1 * n(a / 23.0) + 0.1 * smoothstep(0.0, t, y); }
    else { t = 22.0 + 62.0 * n(a / 1900.0) + 24.0 * n(a / 610.0 + 3.0) + 7.0 * n(a / 190.0); k = 0.74 + 0.1 * (1.0 - smoothstep(0.0, t, y)); }
    float an = max(fwidth(y), 0.02); gl_FragColor = vec4(mix(col, hor, k) * fu, (1.0 - smoothstep(t - an, t + an, y)) * ve); if (gl_FragColor.a < 0.004) discard;
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`;
export function lejania(motor) { const g = new THREE.Group(), hor = { value: new THREE.Color() }, ve = { value: 1 }, fu = { value: 1 }, cintas = [[0, 1500, 22, 0x4d5a3c], [1, 3900, 130, 0x66745f]].map(([tipo, R, alto, c]) => { const G = new THREE.CylinderGeometry(R, R, alto, 96, 1, true).translate(0, alto / 2 - 0.5, 0), m = new THREE.ShaderMaterial({ uniforms: { hor, ve, fu, tipo: { value: tipo }, R: { value: R }, col: { value: new THREE.Color(c) } }, vertexShader: VS, fragmentShader: FS, side: THREE.BackSide, transparent: true, depthWrite: false, fog: false }), k = new THREE.Mesh(G, m); k.renderOrder = -9 + (tipo ? 0 : 0.5); k.userData.noPica = k.userData.noChoca = true; k.raycast = () => {}; k.frustumCulled = false; g.add(k); return { m, dia: new THREE.Color(c) }; });
  motor.scene.add(g); motor.lejania = g; g.fu = fu;
  // de noche las siluetas quedan casi negras contra el cielo azul; el color de la bruma es el del horizonte
  g.pinta = (h, luz) => { hor.value.copy(h); for (const c of cintas) c.m.uniforms.col.value.copy(c.dia).multiplyScalar(luz); };
  motor.cada.push(() => { const y = motor.cam.position.y, v = motor.estilo === 'limpia' || motor.orbita ? 0 : 1 - Math.min(1, Math.max(0, (y - 30) / 70)); ve.value = v; g.visible = v > 0.003 && g.userData.va !== false; return false; }); return g; }
