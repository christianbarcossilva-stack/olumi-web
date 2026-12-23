// Ondi beta · la red viva adentro de la maqueta (22/12/2026). Se dibuja en la escena del motor (M.motor), así queda pegada a cada equipo al girar y acercar, y los galpones la
// tapan de verdad: lo que queda detrás o adentro se ve apenas, a rayitas, como en un plano. No toca las piezas ni se guarda.
//   hilos    cable o fibra de cada equipo a su rack y del rack al principal; en orden, la luz corre del principal hacia los equipos; sin red, el hilo se apaga
//   puntos   una luz por equipo y una boca (con sus dos luces) por rack. En orden son chicos: el color aparece cuando hay algo que mirar
//   zonas    el edificio que quedó sin red (ámbar), el alcance del Wi-Fi y hacia dónde mira cada cámara
//   velo     cuando se mira una caída o un equipo, lo demás se aclara (o se oscurece de noche) para que se lea solo eso
// Estados: 0 en orden · 1 atención o sin red por otra causa · 2 caído (la causa) · 3 sin dato · 4 elegido
const COMUN = `uniform vec2 res; uniform float t, noche, esc, dpr;
  const vec3 AZUL = vec3(.0033, .1144, 1.), VERDE = vec3(.013, .62, .16), AMBAR = vec3(1., .5, 0.), ROJO = vec3(1., .035, .05), GRIS = vec3(.2, .23, .26);`;
const FIN = `
    #include <tonemapping_fragment>
    #include <colorspace_fragment>`;
const HILO_VS = COMUN + `attribute vec3 a, b; attribute vec4 q; attribute float e; uniform float cerca, ppm; varying float vD, vS, vE, vF; varying float vT;
  void main(){ vE = e; vS = position.y; vF = q.z; vT = q.w; vD = 0.; gl_Position = vec4(2., 2., 2., 1.); if (e < -.5) return;
    vec4 A = modelViewMatrix * vec4(a, 1.), B = modelViewMatrix * vec4(b, 1.); float n = -cerca, da = q.x, db = q.y; if (A.z > n && B.z > n) return;
    if (A.z > n) { float k = (n - B.z) / (A.z - B.z); A = mix(B, A, k); da = mix(db, da, k); } else if (B.z > n) { float k = (n - A.z) / (B.z - A.z); B = mix(A, B, k); db = mix(da, db, k); }
    vec4 pa = projectionMatrix * A, pb = projectionMatrix * B; vec2 sa = pa.xy / pa.w * res * .5, sb = pb.xy / pb.w * res * .5, d = sb - sa; float L = length(d); d = L > .001 ? d / L : vec2(1., 0.);
    float g = (q.w > .5 ? clamp(ppm * .22, 2.5, 7.) : clamp(ppm * .07, 1.35, 3.5)) + (e > 3.5 ? 1.2 : 0.); g = (g + 1.) * dpr;
    bool ini = position.x < .5; vec4 p = ini ? pa : pb; vec2 o = vec2(-d.y, d.x) * position.y * g * .5 + d * (ini ? -1. : 1.) * g * .3; p.xy += o / res * 2. * p.w; gl_Position = p; vD = ini ? da : db; }`;
const HILO_FS = COMUN + `uniform float oculto; varying float vD, vS, vE, vF, vT;
  void main(){ float borde = 1. - smoothstep(.5, 1., abs(vS)), fib = step(.5, vT), paso = mix(26., 44., fib) * esc, k = fract((vD - t * mix(20., 34., fib) * esc) / paso + vF);
    float luz = smoothstep(mix(.62, .5, fib), .97, k) * (1. - smoothstep(.975, 1., k)) * (step(vE, .5) + step(3.5, vE)); vec3 c = AZUL; float al;
    if (vE > .5 && vE < 1.5) { c = mix(vec3(.3, .33, .36), vec3(.16, .18, .2), noche); al = .62 * step(fract(vD / (7. * esc)), .55); }
    else if (vE > 1.5 && vE < 2.5) { c = ROJO * mix(1., 2.2, noche); al = .9; }
    else if (vE > 4.5) { c = AMBAR * mix(1.1, 1.25, noche); al = .95; }
    else { float el = step(3.5, vE); c = mix(AZUL, mix(vec3(.02, .2, 1.25), mix(vec3(.17, .54, 1.9), vec3(.1, .34, 1.3), fib), noche), luz); al = mix(mix(.3, .42, fib) + .04 * noche + el * .35, 1., luz * mix(.85, .92, noche)); }
    if (oculto > .5) { al *= vE > 3.5 ? .55 : .34; if (vE < .5) al *= .45 + .55 * step(fract(vD / (3.2 * esc)), .6); }
    gl_FragColor = vec4(c, al * borde);` + FIN + '}';
const PUNTO_VS = COMUN + `attribute vec3 p; attribute vec4 m; uniform float lejos; varying vec2 vU; varying float vE, vC, vF, vR;
  void main(){ vE = m.x; vC = m.y; vF = m.z; gl_Position = vec4(2., 2., 2., 1.); if (m.x < -.5) return; vec4 c = projectionMatrix * modelViewMatrix * vec4(p, 1.); if (c.w <= 0.) return;
    float r = vC > .5 ? mix(12.5, 9., lejos) : mix(6., 4.2, lejos); if (vE > .5 && vE < 1.5) r *= 1.3; if (vE > 3.5) r *= 1.55; if (vE > 1.5 && vE < 2.5) r = vC > .5 ? 30. : 26.; vR = r + 4.; float ch = vC > .5 && (vE < 1.5 || vE > 2.5) ? mix(1., 1.35, lejos) : 1.;   // de lejos, la boca del rack más chica
    vU = position.xy * vR * ch; c.xy += position.xy * vR * dpr / res * 2. * c.w; c.z = 0.; gl_Position = c; }`;
const PUNTO_FS = COMUN + `varying vec2 vU; varying float vE, vC, vF, vR;
  float caja(vec2 p, vec2 b, float r){ vec2 q = abs(p) - b + r; return length(max(q, 0.)) + min(max(q.x, q.y), 0.) - r; }
  void main(){ float r = length(vU), aa = 1.1 / dpr; vec3 col = vE < .5 ? VERDE : vE < 1.5 ? AMBAR : vE < 2.5 ? ROJO : vE < 3.5 ? GRIS : AZUL, aro = mix(vec3(1.), vec3(.006, .008, .01), noche); float gl = mix(1., 1.7, noche); vec4 o = vec4(0.);
    if (vE > 1.5 && vE < 2.5) { float w = fract(t * .55 + vF), R = mix(9., 28., w); o = vec4(ROJO * gl, (1. - smoothstep(.8, 2.4, abs(r - R))) * (1. - w) * .9 + .16 * (1. - smoothstep(6., 26., r))); }
    if (vC > .5) { float d = caja(vU, vec2(9., 6.6), 1.6); if (d < 1.6) { o = mix(o, vec4(aro, 1.), 1. - smoothstep(1.6 - aa, 1.6, d)); o = mix(o, vec4(vec3(.022, .028, .034), 1.), 1. - smoothstep(-aa, 0., d));
        float s = min(caja(vU + vec2(0., .4), vec2(5.6, 2.3), .3), caja(vU + vec2(0., 3.1), vec2(2.8, 1.4), .3)); o.rgb = mix(o.rgb, vec3(.001), 1. - smoothstep(-aa, 0., s)); o.rgb = mix(o.rgb, vec3(.35, .24, .06), (1. - smoothstep(0., .5, abs(vU.y - 1.1))) * step(abs(vU.x), 4.6) * step(.45, fract(vU.x * .62)));
        float l1 = caja(vU - vec2(-5.4, 4.5), vec2(2.1, .9), .2), l2 = caja(vU - vec2(5.4, 4.5), vec2(2.1, .9), .2), act = vE < .5 ? step(.35, fract(t * 1.7 + vF * 7.)) : 1.; vec3 der = vE > .5 && vE < 2.5 ? col : vE > 2.5 && vE < 3.5 ? GRIS : AMBAR * mix(.25, 1., act);
        o.rgb = mix(o.rgb, col * gl, 1. - smoothstep(-aa, aa, l1)); o.rgb = mix(o.rgb, der * gl, 1. - smoothstep(-aa, aa, l2)); } }
    else { float R = vE > 1.5 && vE < 2.5 ? 7. : vR - 4.; if (r < R + .6) { o = mix(o, vec4(aro, .96), 1. - smoothstep(R - aa, R, r)); o = mix(o, vec4(col * gl, 1.), 1. - smoothstep(R * .66 - aa, R * .66, r)); } }
    if (o.a < .01) discard; gl_FragColor = o;` + FIN + '}';
// el velo se pinta en toda la pantalla antes que la red (renderOrder), para que lo de atrás se lea menos y esto más
const VELO_VS = 'void main(){ gl_Position = vec4(position.xy, 0., 1.); }', VELO_FS = 'uniform vec3 c; uniform float a; void main(){ gl_FragColor = vec4(c, a);' + FIN + '}';
const ZONA_VS = COMUN + 'varying float vY; void main(){ vY = position.y; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }';
const ZONA_FS = COMUN + 'uniform float alto, op; varying float vY; void main(){ float k = clamp(vY / alto, 0., 1.); gl_FragColor = vec4(AMBAR * mix(1.05, .62, noche), op * mix(1., 1.2, noche) * (.55 + .45 * k) * (.86 + .14 * sin(t * 2.2)));' + FIN + '}';

export function redViva(M) {
  const { motor } = M, T = motor.THREE, G = new T.Group(); G.name = 'ondi-red'; motor.scene.add(G);
  const U = { res: { value: new T.Vector2(1, 1) }, t: { value: 0 }, noche: { value: 0 }, esc: { value: 1 }, dpr: { value: 1 }, cerca: { value: 0.5 }, ppm: { value: 1 }, lejos: { value: 1 } };
  const mat = (vs, fs, u, o) => new T.ShaderMaterial({ vertexShader: vs, fragmentShader: fs, uniforms: { ...U, ...u }, transparent: true, depthWrite: false, fog: false, side: T.DoubleSide, ...o });
  const inst = (attrs, n) => { const g = new T.InstancedBufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute([0, -1, 0, 1, -1, 0, 1, 1, 0, 0, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); g.instanceCount = n;
    for (const [k, d, w] of attrs) g.setAttribute(k, new T.InstancedBufferAttribute(new T.Float32BufferAttribute(d, w).array, w)); return g; };
  const malla = (g, m, orden) => { const k = new T.Mesh(g, m); k.frustumCulled = false; k.renderOrder = orden; k.raycast = () => {}; return k; };
  const mV = mat(HILO_VS, HILO_FS, { oculto: { value: 0 } }, { depthFunc: T.LessEqualDepth, polygonOffset: true, polygonOffsetFactor: -14, polygonOffsetUnits: -14 }), mO = mat(HILO_VS, HILO_FS, { oculto: { value: 1 } }, { depthFunc: T.GreaterDepth }), mP = mat(PUNTO_VS, PUNTO_FS, {}, { depthTest: false });
  const velo = malla(new T.PlaneGeometry(2, 2), new T.ShaderMaterial({ vertexShader: VELO_VS, fragmentShader: VELO_FS, uniforms: { c: { value: new T.Color() }, a: { value: 0 } }, transparent: true, depthTest: false, depthWrite: false, fog: false }), 60); velo.visible = false; G.add(velo);
  const R = { grupo: G, capas: { estado: true, cables: true, wifi: false, camaras: false, racks: true }, foco: 0, H: null, P: null, quieto: matchMedia('(prefers-reduced-motion: reduce)').matches, ver: true };
  const zonas = new T.Group(), wifi = new T.Group(), campos = new T.Group(); G.add(zonas, wifi, campos);
  const vacia = g => { for (const o of [...g.children]) { g.remove(o); o.geometry.dispose(); if (o.material.map) o.material.map.dispose(); o.material.dispose(); } };
  const saca = k => { for (const o of k ? [].concat(k) : []) { G.remove(o); o.geometry.dispose(); } };

  // hilos: [{ id, pts: [[x, y, z]…], fibra, fase }]
  R.hilos = L => { saca(R.H && R.H.m); const a = [], b = [], q = [], de = []; L.forEach((h, i) => { let d = 0; for (let k = 1; k < h.pts.length; k++) { const p = h.pts[k - 1], r = h.pts[k], s = Math.hypot(r[0] - p[0], r[1] - p[1], r[2] - p[2]); if (s < 0.01) continue; a.push(...p); b.push(...r); q.push(d, d + s, h.fase ?? (i * 0.137) % 1, h.fibra ? 1 : 0); de.push(i); d += s; } h.largo = d; });
    const g = inst([['a', a, 3], ['b', b, 3], ['q', q, 4], ['e', de.map(() => 0), 1]], de.length), m = [malla(g, mO, 64), malla(g, mV, 65)]; R.H = { L, de, g, m }; if (de.length) G.add(...m); motor.dirty = true; };
  // puntos: [{ id, p: [x, y, z], rack }]
  R.puntos = L => { saca(R.P && R.P.m); const p = [], m = []; L.forEach((x, i) => { p.push(...x.p); m.push(0, x.rack ? 1 : 0, (i * 0.377) % 1, 0); });
    const g = new T.InstancedBufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); g.instanceCount = L.length; g.setAttribute('p', new T.InstancedBufferAttribute(new T.Float32BufferAttribute(p, 3).array, 3)); g.setAttribute('m', new T.InstancedBufferAttribute(new T.Float32BufferAttribute(m, 4).array, 4));
    const k = malla(g, mP, 70); R.P = { L, g, m: k }; if (L.length) G.add(k); motor.dirty = true; };
  // el estado de cada cosa: estH(id) y estP(id) devuelven el número de arriba, o -1 para no dibujarla. Es barato: se llama al mover la línea de tiempo
  R.estados = (estH, estP) => { if (R.H) { const A = R.H.g.getAttribute('e'); R.H.de.forEach((i, k) => { A.array[k] = estH(R.H.L[i]); }); A.needsUpdate = true; } if (R.P) { const A = R.P.g.getAttribute('m'); R.P.L.forEach((x, k) => { A.array[k * 4] = estP(x); }); A.needsUpdate = true; } motor.dirty = true; };
  // un prisma sobre el contorno (esquinas en metros), del piso al techo
  const prisma = (C, y0, y1, m, orden) => { const v = [], n = C.length, sh = C.map(c => new T.Vector2(c[0], c[1])), tri = T.ShapeUtils.triangulateShape(sh, []); for (const f of tri) for (const i of f) v.push(C[i][0], y1, C[i][1]); for (let i = 0; i < n; i++) { const c = C[i], d = C[(i + 1) % n]; v.push(c[0], y0, c[1], d[0], y0, d[1], d[0], y1, d[1], c[0], y0, c[1], d[0], y1, d[1], c[0], y1, c[1]); }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(v, 3)); return malla(g, m, orden); };
  // edificios sin red: [{ C, y0, y1 }]
  R.zonas = L => { vacia(zonas); const a = [], b = [], q = []; for (const z of L) { zonas.add(prisma(z.C, z.y0, z.y1, mat(ZONA_VS, ZONA_FS, { alto: { value: Math.max(1, z.y1) }, op: { value: 0.13 } }), 62)); z.C.forEach((c, i) => { const d = z.C[(i + 1) % z.C.length]; for (const [m, n] of [[[c[0], z.y1, c[1]], [d[0], z.y1, d[1]]], [[c[0], z.y0, c[1]], [c[0], z.y1, c[1]]], [[c[0], z.y0, c[1]], [d[0], z.y0, d[1]]]]) { a.push(...m); b.push(...n); q.push(0, 1, 0, 0); } }); }
    if (a.length) zonas.add(malla(inst([['a', a, 3], ['b', b, 3], ['q', q, 4], ['e', Array(a.length / 3).fill(5), 1]], a.length / 3), mat(HILO_VS, HILO_FS, { oculto: { value: 0 } }), 63)); motor.dirty = true; };
  // alcance del Wi-Fi: una hoja por edificio, apoyada en su techo (o en el piso si está a la vista por dentro), con la mancha de todos sus puntos junta. [{ C, y, aps: [[x, z, r]] }]
  R.wifi = L => { vacia(wifi); for (const z of L) { const xs = z.C.map(c => c[0]), zs = z.C.map(c => c[1]), x0 = Math.min(...xs), x1 = Math.max(...xs), z0 = Math.min(...zs), z1 = Math.max(...zs), k = Math.min(6, 1400 / Math.max(x1 - x0, z1 - z0, 1)), c = document.createElement('canvas'), W = c.width = Math.max(4, Math.round((x1 - x0) * k)), H = c.height = Math.max(4, Math.round((z1 - z0) * k)), g = c.getContext('2d');
      g.beginPath(); z.C.forEach((q, i) => g[i ? 'lineTo' : 'moveTo']((q[0] - x0) * k, (q[1] - z0) * k)); g.closePath(); g.clip(); g.globalCompositeOperation = 'lighten';
      for (const [x, y, r] of z.aps) { const X = (x - x0) * k, Y = (y - z0) * k, gr = g.createRadialGradient(X, Y, 0, X, Y, r * k); gr.addColorStop(0, 'rgba(25,198,193,.95)'); gr.addColorStop(0.55, 'rgba(25,198,193,.5)'); gr.addColorStop(0.97, 'rgba(25,198,193,.2)'); gr.addColorStop(1, 'rgba(25,198,193,0)'); g.fillStyle = gr; g.beginPath(); g.arc(X, Y, r * k, 0, 7); g.fill(); }
      const tx = new T.CanvasTexture(c); tx.colorSpace = T.SRGBColorSpace; tx.anisotropy = 4; const h = new T.Mesh(new T.PlaneGeometry(x1 - x0, z1 - z0).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ map: tx, transparent: true, depthWrite: false, fog: false, opacity: motor.tema === 'oscuro' ? 0.8 : 0.7, polygonOffset: true, polygonOffsetFactor: -8, polygonOffsetUnits: -8 })); h.position.set((x0 + x1) / 2, z.y, (z0 + z1) / 2); h.renderOrder = 61; h.raycast = () => {}; wifi.add(h); } motor.dirty = true; };
  // hacia dónde mira cada cámara: [{ x, z, y, r, ap (radianes), al }]
  R.campos = L => { vacia(campos); for (const c of L) { const todo = c.ap >= 6.28, v = [], n = todo ? 48 : Math.max(8, Math.round(c.ap * 14)), pt = i => { const a = c.r - c.ap / 2 + c.ap * i / n; return [c.x + Math.sin(a) * c.al, c.y, c.z + Math.cos(a) * c.al]; }; for (let i = 0; i < n; i++) v.push(c.x, c.y, c.z, ...pt(i), ...pt(i + 1)); const g = new T.BufferGeometry(), col = []; g.setAttribute('position', new T.Float32BufferAttribute(v, 3)); for (let i = 0; i < n; i++) col.push(0.478, 0.31, 0.878, 0.62, 0.478, 0.31, 0.878, 0.1, 0.478, 0.31, 0.878, 0.1); g.setAttribute('color', new T.Float32BufferAttribute(col, 4));
      for (const oc of [0, 1]) { const m = new T.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, fog: false, side: T.DoubleSide, opacity: oc ? 0.3 : 1, depthFunc: oc ? T.GreaterDepth : T.LessEqualDepth, polygonOffset: !oc, polygonOffsetFactor: -10, polygonOffsetUnits: -10 }), k = malla(oc ? g.clone() : g, m, 61); campos.add(k); } } motor.dirty = true; };
  R.velo = v => { R.foco = v; motor.dirty = true; };
  R.pintarCapas = () => { const c = R.capas; if (R.H) for (const m of R.H.m) m.visible = !!(c.cables || c.camino); wifi.visible = !!c.wifi; campos.visible = !!c.camaras; motor.dirty = true; };
  R.quitar = () => { motor.scene.remove(G); R.muerta = true; };

  // en cada cuadro: el reloj de la luz (a 24 por segundo, para no gastar) y las medidas de pantalla. Quieta la maqueta y sin hilos a la vista, no se redibuja nada
  // La luz corre mientras hay alguien mirando. Si en 45 s nadie toca nada y está todo en orden, o si el equipo es lento, se frena de a poco: la maqueta queda quieta, el motor la afina como una foto y la placa descansa.
  let acum = 0, anda = 1; const tam = new T.Vector2(); R.ult = performance.now(); R.toca = () => { R.ult = performance.now(); };
  motor.cada.push(dt => { if (R.muerta) return false; G.visible = R.ver; if (!R.ver) return false; const o = velo.material.uniforms; let mueve = false;
    if (Math.abs(o.a.value - R.foco) > 0.004) { o.a.value += (R.foco - o.a.value) * Math.min(1, dt * 7); mueve = true; } else o.a.value = R.foco; velo.visible = o.a.value > 0.004; o.c.value.set(motor.tema === 'oscuro' ? 0x05070a : 0xdfe3e6);
    if (R.quieto) return mueve; const lento = motor.lentitud && motor.lentitud() > 70; acum += dt; if (acum < (lento ? 0.4 : 1 / 24)) return mueve; const q = R.sigue || !lento && performance.now() - R.ult < 45000 ? 1 : 0; anda += Math.max(-acum / 2, Math.min(acum * 2, q - anda)); U.t.value += acum * anda; acum = 0; return anda > 0.01 && !document.hidden && (R.capas.cables || R.hayAlgo) ? true : mueve; });
  const antes = motor.scene.onBeforeRender; motor.scene.onBeforeRender = function (r, s, cam, rt) { if (antes) antes.apply(this, arguments); r.getDrawingBufferSize(tam); U.res.value.copy(tam); U.dpr.value = r.getPixelRatio(); U.noche.value = motor.tema === 'oscuro' ? 1 : 0; U.cerca.value = cam.near * 1.02; const d = motor.C.d; U.ppm.value = motor.canvas.clientHeight / (2 * d * Math.tan((motor.fovVista ? motor.fovVista() : cam.fov) * Math.PI / 360)); U.esc.value = Math.pow(2, Math.round(Math.log2(Math.max(0.06, Math.min(2, d / 380))))); U.lejos.value = Math.min(1, Math.max(0, (d - 90) / 160)); };
  return R;
}
