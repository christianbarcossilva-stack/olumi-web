// Motor común (beta) · los programas de la placa (23/12). Cada clase de material necesita uno y compilarlo tarda: medio segundo en una Mac nueva. La librería los pide de a uno, en el
// momento de usarlos, y espera con la página trabada: abrir un parque eran más de diez segundos sin que respondiera un botón. Acá no se espera nunca:
//   · se piden todos juntos y la placa los compila aparte; mientras falte alguno queda en pantalla la última imagen entera. Vale para la escena, sus sombras y las pasadas de la imagen final;
//   · lo que hay que preguntarle a la placa de cada uno se pregunta antes de dibujar con él. Una pregunta espera a que termine todo lo que ya se le pidió: hecha en el medio, frena;
//   · al abrir, cada cosa se estrena aparte y de a poco: ahí suben sus dibujos y la placa termina de armar su programa. Todo junto en el primer cuadro la tenía dos segundos sin atender a nadie;
//   · después de abrir se hace lo mismo, sin apuro, con lo que quedó fuera de cámara: así al girar o acercarse no hay tirones;
//   · algo nuevo que aparece después (una capa, un equipo, lo de adentro al sacar el techo, la sombra de un camión) no detiene lo demás: se ve en cuanto está, y si trae mucho entra en unos cuadros.
import * as THREE from 'three';

export function programas(renderer, scene) { const gl = renderer.getContext(), dibuja = renderer.renderBufferDirect, P = { espera: [], fondo: [], estreno: [], luego: [], total: 0, desde: 0, falto: false, sombra: false, activo: false, apuro: false /* con la pantalla de carga puesta: se trabaja más por cuadro */ }; let VI = new WeakMap(), abierta = false, quiso = false, papel = null, luces = null, cam = null, gasto = 0, vez = 0, faltaron = 0;
  const prueba = q => new RegExp(`[?&]${q}=1`).test(location.search); renderer.debug.checkShaderErrors = prueba('errores');   // mirar si cada programa salió bien también es preguntar: eso, en las pruebas
  // ?frio=1, para las pruebas: hace de cuenta que es la primera visita (la placa guarda lo compilado y desde la segunda no se nota)
  if (prueba('frio')) { const gl = renderer.getContext(), s = gl.shaderSource, sal = (1 + Math.random()).toFixed(7) + 'e-9'; gl.shaderSource = (x, t) => { const i = t.lastIndexOf('}'); s.call(gl, x, t.slice(0, i) + (/gl_Position/.test(t) ? ` gl_Position.x += ${sal};\n` : /pc_fragColor/.test(t) ? ` pc_fragColor.rgb += vec3( ${sal} );\n` : '') + t.slice(i)); }; }
  // la misma pintura pide otro programa según la malla (repetida, con color por copia, con huesos, con tangentes), los cortes que la atraviesan y adónde va (a la pantalla lleva la curva de color; a una sombra, solo la profundidad)
  const propios = (m, s) => renderer.localClippingEnabled && m.clippingPlanes && (s !== null || m.clipShadows) ? m.clippingPlanes : null, planos = (m, s) => [...(s === null ? [] : renderer.clippingPlanes), ...(propios(m, s) || [])];
  const sello = (m, s) => { const p = propios(m, s), n = p === null ? 0 : p.length; return s === scene ? n + renderer.clippingPlanes.length | (scene.fog ? 32 : 0) | (scene.environment ? 64 : 0) | (renderer.getRenderTarget() === null ? 256 : 0) : s === null ? n | 128 : n + renderer.clippingPlanes.length | (renderer.getRenderTarget() === null ? 256 : 0); };
  const clase = (o, g, m, k) => (o.isInstancedMesh ? 1 : 0) | (o.instanceColor ? 2 : 0) | (o.isSkinnedMesh ? 4 : 0) | (g.attributes.tangent ? 8 : 0) | (g.attributes.color ? g.attributes.color.itemSize === 4 ? 32 : 16 : 0) | (g.attributes.uv1 ? 64 : 0) | (g.morphAttributes.position ? 128 : 0) | m.side << 8 | k << 10;
  const ficha = m => { const v = m.transparent ? 0 : m.version; let e = VI.get(m); if (!e || e.v !== v) VI.set(m, e = { v, k: new Map(), n: (e ? e.n : 0) + 1 }); return e; };   // las transparentes de dos caras cambian de versión en cada cuadro; a una que cambia a cada rato (e.n) no se la espera, así nunca queda la imagen retenida

  // para pedir un programa la librería mira las luces de la escena: se buscan una vez por cuadro. La sombra se dibuja sin niebla
  function manda(q) { const t = performance.now(), antes = renderer.getRenderTarget(), pl = renderer.clippingPlanes, niebla = scene.fog, o = Object.create(q.o, { material: { value: q.m } }); if (!luces) { luces = []; scene.traverseVisible(l => { if (l.isLight) luces.push(l); }); }
    if (!P.activo) renderer.setRenderTarget(q.k & 256 ? null : papel ||= new THREE.WebGLRenderTarget(1, 1)); renderer.clippingPlanes = planos(q.m, q.s); scene.traverseVisible = f => luces.forEach(f); if (q.s === null) scene.fog = null; const so = luces.filter(l => l.shadow && l.shadow.needsUpdate); for (const l of so) l.shadow.needsUpdate = false;   // en medio de una sombra, la luz cuenta los pasos que le faltan y no sus cajas
    try { renderer.compile({ traverse: f => f(o), traverseVisible() {} }, cam, q.s || scene); } finally { for (const l of so) l.shadow.needsUpdate = true; delete scene.traverseVisible; scene.fog = niebla; renderer.clippingPlanes = pl; if (!P.activo) renderer.setRenderTarget(antes); }
    q.e.v = q.m.transparent ? 0 : q.m.version; q.ps = [...(renderer.properties.get(q.m).programs || new Map()).values()]; q.t = performance.now(); gasto += q.t - t; }
  const pide = (o, g, m, s, k, esp) => { const e = ficha(m), c = clase(o, g, m, k); let q = e.k.get(c); if (!q) { e.k.set(c, q = { o, m, e, s, k, esp: false, ps: null, t: 0, ok: false }); if (!esp) P.fondo.push(q); } else if (q.ok || q.esp || !esp) return q; else P.fondo.splice(P.fondo.indexOf(q), 1); if (esp) { q.esp = true; if (!P.queda()) { P.total = 0; P.desde = performance.now(); } P.espera.push(q); P.total++; } return q; };
  // ¿falta el programa? Si otro material ya usa uno igual, alcanza con pedirlo: se tiene en el momento
  const falta = (o, g, m, s, k) => { if (ficha(m).n > 6) return false; const q = pide(o, g, m, s, k & 511, true); if (q.ok) return false; if (!q.ps && !(k & 31) && gasto < (abierta && !P.apuro ? 6 : 24)) { manda(q); if (q.ps.every(p => p._ya)) { q.ok = true; P.espera.splice(P.espera.indexOf(q), 1); P.total--; return false; } } faltaron++; return true; };
  renderer.renderBufferDirect = (c, s, g, m, o, gr) => { if (P.activo) { const k = sello(m, s) | vez << 9;
      if (s === null) { if (o._sm !== m || o._sv !== m.version || o._sk !== k) { if (falta(o, g, m, s, k)) { P.sombra = true; if (!abierta) P.falto = true; return; } o._sm = m; o._sv = m.version; o._sk = k; } }
      else if (o._pm !== m || o._pv !== m.version || o._pk !== k) { const no = falta(o, g, m, s, k), nueva = !abierta && s === scene && !SALIO.has(o); if (nueva && !P.estreno.includes(o)) { P.estreno.push(o); P.total++; } if (no || nueva) { if (!abierta || o._pm || s !== scene) P.falto = true; return; } if (s === scene && !SALIO.has(o)) { if (nuevo > (P.apuro ? 32e6 : 6e6)) { P.sigue = true; return; } nuevo += pesoM(o); SALIO.add(o); } o._pm = m; o._pv = m.version; o._pk = k; } }
    dibuja.call(renderer, c, s, g, m, o, gr); };

  // ---------- el estreno ----------
  // de a tandas de unos megas: la que sigue sale cuando la placa terminó la anterior. Si le sobró tiempo, la próxima es más grande. Q: de qué lista (la que se espera o la que va sin apuro); devuelve lo que queda
  const SALIO = new WeakSet(), SUBIO = new WeakSet(), NADA = []; let valla = null, tope = 16e6, vueltas = 0, nuevo = 0;
  const pesoM = o => { let n = 0; const suma = (x, b) => { if (x && !SUBIO.has(x)) { SUBIO.add(x); n += b(); } };
    for (const m of [].concat(o.material)) { const p = renderer.properties.get(m), U = p.uniforms || {}; suma(p.currentProgram, () => 2e6); for (const k in U) { const t = U[k] && U[k].value; if (t && t.isTexture && t.image) suma(t.source, () => (t.image.width || 1) * (t.image.height || 1) * (t.image.depth || 1) * (t.type === THREE.FloatType ? 16 : t.type === THREE.HalfFloatType ? 8 : 4)); } } return n; };
  const peso = o => { let n = 1e5 + pesoM(o); for (const a of [...Object.values(o.geometry.attributes), o.geometry.index, o.instanceMatrix, o.instanceColor]) if (a) { const x = a.data || a; if (!SUBIO.has(x)) { SUBIO.add(x); n += x.array.byteLength; } } return n; };
  const lista = o => [].concat(o.material).every(m => { const e = m && VI.get(m); return !e || [...e.k.values()].every(q => q.ok || !q.esp); });
  function estrena(Q, max) { if (valla) { if (gl.clientWaitSync(valla, 0, 0) === gl.TIMEOUT_EXPIRED) { vueltas++; return Q; } gl.deleteSync(valla); valla = null; tope = Math.max(4e6, Math.min(32e6, vueltas ? tope / Math.min(4, vueltas) : tope * 2)); vueltas = 0; }
    const L = [], hasta = Math.min(tope, max); let n = 0; Q = Q.filter(o => { if (!o.parent || SALIO.has(o)) return false; if (n >= hasta || !lista(o)) return true; n += peso(o); SALIO.add(o); L.push([o, o.children, o.frustumCulled]); return false; }); if (!L.length) return Q;
    if (!luces) { luces = []; scene.traverseVisible(l => { if (l.isLight) luces.push(l); }); } const H = scene.children, so = luces.filter(l => l.shadow && l.shadow.needsUpdate); for (const l of so) l.shadow.needsUpdate = false; for (const [o] of L) { o.children = NADA; o.frustumCulled = false; } scene.children = [...luces, ...L.map(q => q[0])];
    try { P.pinta(cam); } finally { scene.children = H; for (const [o, h, c] of L) { o.children = h; o.frustumCulled = c; } for (const l of so) l.shadow.needsUpdate = true; } valla = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0); gl.flush(); return Q; }

  // cada cuadro arranca de cero
  P.empieza = c => { cam = c; luces = null; gasto = nuevo = 0; P.sigue = false; P.falto = false; P.activo = true; };
  // la primera imagen espera lo que había la primera vez que se la quiso dibujar; lo que llega después entra solo
  P.termina = () => { P.activo = false; if (P.falto) quiso = true; else abierta = true; };
  // un paso por cuadro: se mandan a compilar los que quedaron y, a los que terminaron, se les pregunta lo suyo. Trabaja un rato corto y sigue en el cuadro que viene. Devuelve si están todos los que se esperan
  P.paso = c => { const t0 = performance.now(), tope = abierta && !P.apuro ? 5 : 24, L = P.espera.length ? P.espera : P.fondo, va = x => performance.now() - t0 < tope * x; cam = c; luces = null; for (const q of L) if (!q.ps) { manda(q); if (!va(1)) break; }
    const queda = L.filter(q => { if (!q.ps || !va(1.5)) return true; const V = q.ps.filter(p => p.program); if (q.t + 20000 > t0 && !V.every(p => p.isReady())) return true; for (const p of V) { p.getUniforms(); p._ya = true; } q.ok = true; return false; }); if (L === P.espera) P.espera = queda; else P.fondo = queda; if (P.estreno.length) { P.estreno = estrena(P.estreno, 32e6); P.falto = true; } else if (abierta && P.luego.length && !P.fondo.length && P.pinta) P.luego = estrena(P.luego, 4e6); const ya = !P.queda(); if (ya && quiso) abierta = true; return ya; };
  P.queda = () => P.espera.length + P.estreno.length;
  // con la vista quieta: lo que todavía no entró en cámara se va compilando de fondo, así al girar ya está; y lo que está a la vista del que gire se estrena. pan: la escena va derecho a la pantalla
  P.barre = pan => { const va = (o, ve) => { const g = o.geometry; ve = ve && o.visible; for (const h of o.children) va(h, ve); if (!g || !o.material || !g.attributes || !(o.layers.mask & 1)) return;   /* lo que dibuja un lote no se dibuja solo */
      for (const m of Array.isArray(o.material) ? o.material : [o.material]) if (m && m.visible !== false) pide(o, g, m, scene, sello(m, scene) & 255 | (pan ? 256 : 0), false); if (ve && !pan && !SALIO.has(o)) nuevos.add(o); }, nuevos = new Set(P.luego); va(scene, true); P.luego = [...nuevos]; };
  // se perdió la placa y volvió: todo de nuevo
  P.olvida = () => { vez++; VI = new WeakMap(); P.espera = []; P.fondo = []; P.estreno = []; P.luego = []; valla = null; abierta = quiso = false; };
  // una pasada que se sabe de antemano (las de la imagen final)
  P.antes = (o, m, s, pan) => pide(o, o.geometry, m, s, pan ? 256 : 0, true);
  // algo que se dibuja aparte y una sola vez (el reflejo de un ambiente). Devuelve si salió entero; si no, lo que faltó queda pedido y hay que probar de nuevo
  P.completo = (c, f) => { const a = P.falto, n = faltaron; P.empieza(c); try { f(); } finally { P.activo = false; P.falto = a; } return faltaron === n; };
  return P; }
