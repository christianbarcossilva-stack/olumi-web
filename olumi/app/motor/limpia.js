// Motor común · estilo de presentación «maqueta limpia» (apagado de fábrica). Pensado para mostrar la maqueta en una reunión o en la web:
//   · lente casi isométrico (nucleo: motor.lente) y, al prenderlo, la vista pasa a un ángulo de maqueta (35° de alto, en diagonal);
//   · colores apagados, fondo del color del papel y luz suave (nucleo: motor.ponerEstilo);
//   · conexiones animadas: de cada equipo (cámara, Wi-Fi, sensor, switch…) al rack o gabinete más cercano sale un arco con trazos
//     que corren del rack al equipo, del color de su estado; y una puerta con control de acceso, a su controladora si la tiene puesta.
//     Debajo de cada equipo, un anillo punteado que late. Son solo para ver: no se tocan, no se guardan y no cambian nada de la maqueta.
// Se prende con Capas › «Maqueta limpia», con ?diseno=limpia en la dirección, o desde la app con M.diseno('limpia').
import { THREE } from './nucleo.js?v=4dcd46c0';

const ISO = { fov: 10, pitch: 0.6155 };   // 35,26°: el alto de la vista isométrica
const COL = { ok: '#3f8f86', warn: '#c9933f', crit: '#c0584f', off: '#7f8a96' };
// el grosor del arco crece con la distancia de la vista (gruesa = se ve de lejos; de cerca, fino): se infla a lo largo de la normal del tubo
const VS = 'uniform float ens; varying vec2 vUv; varying vec3 vP; void main(){ vUv = uv; vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position + normal * ens, 1.0); }';
// trazos que corren a lo largo del arco (uv.x va de 0 en el rack a 1 en el equipo); largo = metros del arco, así los trazos miden lo mismo en todos
const FS_ARCO = `uniform vec3 col; uniform float t, largo, op; varying vec2 vUv;
  void main(){ float k = fract(vUv.x * largo / 2.4 - t * 0.9); float a = smoothstep(0.0, 0.06, k) * (1.0 - smoothstep(0.38, 0.46, k));
    float punta = smoothstep(0.9, 1.0, vUv.x); gl_FragColor = vec4(col, op * (0.28 + 0.72 * max(a, punta)));
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`;
// anillo punteado en el piso: 24 trazos alrededor, que laten despacio
const FS_ANILLO = `uniform vec3 col; uniform float t, op; varying vec3 vP;
  void main(){ float ang = atan(vP.y, vP.x); float k = fract(ang / 6.2832 * 24.0 + t * 0.15); float a = step(0.45, k); float late = 0.55 + 0.45 * sin(t * 2.2);
    gl_FragColor = vec4(col, op * a * late);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`;

export function limpia(M) {
  const { motor, objs, TIPOS } = M, raizG = new THREE.Group(); raizG.name = 'conexiones'; raizG.visible = false; motor.scene.add(raizG);
  const L = { on: false, firma: '', t: 0, mats: [], antes: null, revisa: 0 };
  const caja = new THREE.Box3(), v = new THREE.Vector3();
  const esEquipo = p => { const T = TIPOS[p.t]; return T && T.equipo && !T.protegido && p.x != null; }, esCentro = p => p.t === 'rack' || p.t === 'gabinete';
  const visible = p => { const g = objs.get(p.id); return g && g.visible && !p._p; };
  function limpiar() { for (const o of [...raizG.children]) { raizG.remove(o); o.geometry.dispose(); } for (const m of L.mats) m.dispose(); L.mats = []; }
  const material = (fs, col) => { const m = new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: fs, uniforms: { col: { value: new THREE.Color(col) }, t: { value: 0 }, largo: { value: 1 }, op: { value: 1 }, ens: { value: 0 } }, transparent: true, depthWrite: false, fog: false, side: THREE.DoubleSide }); L.mats.push(m); return m; };
  // las parejas a unir: equipo → rack o gabinete más cercano (hasta 400 m); puerta con control de acceso → su controladora
  function parejas() { const E = M.E.piezas, centros = E.filter(p => esCentro(p) && visible(p)), out = [];
    for (const p of E) { if (!visible(p)) continue;
      if (p.t === 'acceso' && p.ctrl) { const c = E.find(q => q.id === p.ctrl); if (c && visible(c)) out.push([c, p]); continue; }
      if (!esEquipo(p) || !centros.length) continue; let mejor = null, dm = 400; for (const c of centros) { const d = Math.hypot((c.x || 0) - p.x, (c.z || 0) - p.z); if (d < dm) { dm = d; mejor = c; } } if (mejor) out.push([mejor, p]); }
    return out; }
  const arriba = p => { caja.setFromObject(objs.get(p.id)); caja.getCenter(v); return new THREE.Vector3(v.x, caja.max.y + 0.15, v.z); };
  const medio = p => { caja.setFromObject(objs.get(p.id)); caja.getCenter(v); return { c: v.clone(), piso: caja.min.y, r: Math.max(caja.max.x - caja.min.x, caja.max.z - caja.min.z) }; };
  function armar() { limpiar(); const P = parejas(), oscuro = motor.tema === 'oscuro', op = oscuro ? 0.95 : 0.85, hechos = new Set();
    for (const [c, p] of P) { const a = arriba(c), b = medio(p).c, d = a.distanceTo(b); if (d < 0.5) continue;
      const m = a.clone().add(b).multiplyScalar(0.5); m.y = Math.max(a.y, b.y) + Math.min(40, d * 0.22 + 1.5);
      const curva = new THREE.QuadraticBezierCurve3(a, m, b), largo = curva.getLength(), r = 0.06;
      const est = p.t === 'acceso' ? 'ok' : (M.estado(p) || 'off'), mat = material(FS_ARCO, COL[est] || COL.off); mat.uniforms.largo.value = largo; mat.uniforms.op.value = op; mat.userData.arco = true;
      const tubo = new THREE.Mesh(new THREE.TubeGeometry(curva, Math.max(16, Math.min(96, Math.round(largo / 1.5))), r, 6, false), mat); tubo.renderOrder = 20; tubo.raycast = () => {}; raizG.add(tubo);
      for (const q of [p, c]) { if (hechos.has(q.id)) continue; hechos.add(q.id); const k = medio(q), R = Math.max(1.1, Math.min(6, k.r * 0.75 + 0.6)), e = q === c ? 'ok' : est;
        const an = new THREE.Mesh(new THREE.RingGeometry(R * 0.86, R, 48), material(FS_ANILLO, COL[e] || COL.off)); an.material.uniforms.op.value = op; an.rotation.x = -Math.PI / 2; an.position.set(k.c.x, k.piso + 0.06, k.c.z); an.renderOrder = 19; an.raycast = () => {}; raizG.add(an); } }
    motor.dirty = true; }
  // se rearma solo si cambió algo de lo que se une (se mira una vez por segundo, es barato)
  const firma = () => M.E.piezas.filter(p => esEquipo(p) || esCentro(p) || p.t === 'acceso').map(p => [p.id, p.x, p.z, p.y, p.ctrl, M.estado(p), visible(p) ? 1 : 0].join(':')).join('|') + motor.tema;
  motor.cada.push(dt => { if (!L.on) return false; L.t += dt; const ens = Math.min(1.6, Math.max(0, motor.C.d * 0.0022 - 0.06)); for (const m of L.mats) { m.uniforms.t.value = L.t; m.uniforms.ens.value = m.userData.arco ? ens : 0; }
    if ((L.revisa -= dt) <= 0) { L.revisa = 1; const f = firma(); if (f !== L.firma) { L.firma = f; armar(); } } return raizG.children.length > 0; });
  // prender o apagar: la vista va a un ángulo de maqueta al prender y vuelve a la de antes al apagar
  function poner(on, sinViaje) { on = !!on; if (on === L.on) return; L.on = on; raizG.visible = on; const C = motor.C;
    motor.ponerEstilo(on ? 'limpia' : ''); motor.lente = on ? ISO.fov : 0; document.documentElement.classList.toggle('mlimpia', on);
    if (on) { L.antes = { yaw: C.yaw, pitch: C.pitch }; L.firma = ''; L.revisa = 0; if (!sinViaje && !motor.caminando && !motor.orbita) motor.ir({ pitch: ISO.pitch, yaw: Math.round((C.yaw - Math.PI / 4) / (Math.PI / 2)) * (Math.PI / 2) + Math.PI / 4 }, 0.7); }
    else { limpiar(); if (L.antes && !sinViaje && !motor.caminando && !motor.orbita) motor.ir({ pitch: L.antes.pitch, yaw: L.antes.yaw }, 0.6); }
    motor.dirty = true; M.alCambiar && M.alCambiar(on); }
  return { poner, get on() { return L.on; }, armar };
}
