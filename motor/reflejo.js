// Motor común (beta) · lo que se refleja de verdad (24/12). Acá está el lado del material: los vidrios y los pisos con brillo muestran, en su lugar, el dibujo del
// lugar visto desde el otro lado (lo hace espejos.js antes de cada cuadro). A: espejos y vidrios · A2: un segundo vidrio espejado (la otra cara de una esquina vidriada) · B: el piso del ambiente donde está la cámara. Mientras un
// vidrio o un piso no es el elegido, sigue con el reflejo del cielo o del ambiente de siempre.
import * as THREE from 'three';
const hueco = () => ({ t: { value: null }, m: { value: new THREE.Matrix4() }, p: { value: new THREE.Vector4() }, k: { value: 0 } });   // t: el dibujo · m: del mundo al dibujo · p: el plano · k: cuánto pesa (entra y sale de a poco)
export const A = hueco(), A2 = hueco(), B = { ...hueco(), z: { value: new THREE.Vector4() } };   // z: puntos del dibujo que entran en un metro visto a un metro, y su último nivel
export const PLANO = 0.22;   // una puerta de vidrio va unos centímetros más adentro que los paños de al lado: usa el mismo dibujo
export const AMIGO = 'vec3 reP = ( ( vec4( - vViewPosition, 1.0 ) - viewMatrix[ 3 ] ) * viewMatrix ).xyz;';
export const CAB_A = 'uniform sampler2D tEs, tE2; uniform mat4 mEs, mE2; uniform vec4 pEs, pE2; uniform float kEs, kE2;';
export const pone = s => Object.assign(s.uniforms, { tEs: A.t, mEs: A.m, pEs: A.p, kEs: A.k, tE2: A2.t, mE2: A2.m, pE2: A2.p, kE2: A2.k });
// el vidrio, después de calcular su color de siempre. F: cuánto refleja de frente · T: su tinte. Un vidrio nunca es del todo plano: la imagen ondula apenas
export const VIDRIO = (F, T, si) => muestra(F, T, si) + (F > 0.4 ? muestra(F, T, si).replace(/\b([tmpk])Es\b/g, '$1E2') : '');
const muestra = (F, T, si = 'true') => `
if ( ${si} && kEs > 0.0 ) { ${AMIGO} if ( abs( dot( pEs.xyz, reP ) + pEs.w ) < ${PLANO} && abs( dot( normalize( ( vec4( normal, 0.0 ) * viewMatrix ).xyz ), pEs.xyz ) ) > 0.98 ) { vec4 q = mEs * vec4( reP, 1.0 ); vec2 o = vec2( sin( reP.y * 3.1 + reP.x * 1.7 + reP.z * 2.3 ), sin( reP.y * 2.3 + ( reP.x - reP.z ) * 1.9 ) ) * 0.0016;
  vec3 r = min( texture2D( tEs, q.xy / q.w + o ).rgb, vec3( 12.0 ) ) * vec3( ${T} ); float cv = 1.0 - clamp( abs( dot( normal, normalize( vViewPosition ) ) ), 0.0, 1.0 ), f = ${F.toFixed(3)} + ${(1 - F).toFixed(3)} * pow5( cv );
#ifdef OPAQUE
  vec3 d = outgoingLight - reflectedLight.indirectSpecular; gl_FragColor = mix( gl_FragColor, vec4( d * luFuera * ( 1.0 - f ) + r * f, mix( gl_FragColor.a, 1.0 - uLuz.m.w, f ) ), kEs );
#else
  float a = clamp( diffuseColor.a + ( 1.0 - diffuseColor.a ) * f, 0.02, 1.0 ); vec3 d = ( outgoingLight - totalSpecular ) * diffuseColor.a * 0.25 + reflectedLight.directSpecular; gl_FragColor = mix( gl_FragColor, vec4( ( d * luFuera * ( 1.0 - f ) + r * f ) / a, a ), kEs );
#endif
} }`;
const cuelga = (m, clave, f) => { const antes = m.onBeforeCompile, k = m.customProgramCacheKey(); m.customProgramCacheKey = () => k + clave; m.onBeforeCompile = (s, r) => { antes.call(m, s, r); f(s); }; return m; };
// un material de vidrio que refleja lo que tiene enfrente. F de fábrica: un vidrio doble común; uno espejado pasa de la mitad
export const vidrioReal = (m, F = 0.12, T = '0.94, 0.98, 0.97') => { if (!m || m.userData.refleja) return m; m.userData.refleja = F; return cuelga(m, 'v' + F, s => { pone(s); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\n' + CAB_A).replace('#include <opaque_fragment>', '#include <opaque_fragment>' + VIDRIO(F, T)); }); };
// un piso con brillo: lo que tiene enfrente entra como luz del reflejo, así la aspereza, el desgaste y el ángulo mandan igual que siempre. Cuanto más áspero, más borroso
export const pisoReal = m => { if (!m || m.userData.brilla) return m; m.userData.brilla = true; return cuelga(m, 'b', s => { Object.assign(s.uniforms, { tPi: B.t, mPi: B.m, pPi: B.p, kPi: B.k, zPi: B.z });
  s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D tPi; uniform mat4 mPi; uniform vec4 pPi; uniform float kPi; uniform vec4 zPi;').replace('#include <lights_fragment_maps>', `#include <lights_fragment_maps>
if ( kPi > 0.0 ) { ${AMIGO} float ru = material.roughness, k = kPi * smoothstep( 0.62, 0.42, ru ); if ( k > 0.0 && abs( reP.y + pPi.w ) < 0.05 ) { vec4 q = mPi * vec4( reP, 1.0 ); vec3 n = ( vec4( normal, 0.0 ) * viewMatrix ).xyz; vec2 u = q.xy / q.w + n.xz * vec2( 0.03, 0.05 ); float d = length( vViewPosition ), an = ru * ru * 0.9 * zPi.x / ( d + 1.0 ), l = clamp( log2( max( an, 1.0 ) ), 0.0, zPi.y ); vec2 e = an * zPi.zw; float w = 0.0;
  vec3 r = vec3( 0.0 ); for ( int i = - 3; i < 4; i ++ ) { float a = float( i ), p = exp( - a * a * 0.22 ); r += p * min( textureLod( tPi, u + vec2( mod( a, 2.0 ) * 0.35 - 0.17, a * 0.62 ) * e, l ).rgb, vec3( 4.0 ) ); w += p; }   // a ras del piso, lo que brilla se estira para abajo
  radiance = mix( radiance, r / w, k ); } }`); }); };
