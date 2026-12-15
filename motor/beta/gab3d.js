// Gabinete en 3D: lo que se documentó en Ondi (la placa, los costados, el techo y el piso) armado a escala real, con la puerta que se abre y se cierra.
// Ondi lo abre en su ventana y deja en window.parent.__ondiGab3d = { datos, tema, cerrar(), elegir(iid) }. Los datos salen de OndiRed.gab3d:
// el dibujo desplegado del gabinete (SVG, con los estilos adentro) y, por cada cosa, su cara, posición y medidas en cm y lo que sobresale.
// Cada cosa es una caja con su dibujo de frente (el mismo que se ve en la documentación) y los costados del color de ese dibujo.
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/RoomEnvironment.js';

const $ = s => document.querySelector(s), msg = $('#gmsg');
let host = null; try { host = window.parent !== window ? window.parent.__ondiGab3d || null : null; } catch (e) {}
host = host || window.__ondiGab3d || null;
const D = host && host.datos, oscuro = host && host.tema ? host.tema === 'oscuro' : matchMedia('(prefers-color-scheme: dark)').matches;
document.documentElement.dataset.tema = oscuro ? 'oscuro' : 'claro';
if (!host || !host.cerrar) { $('#bcerrar').hidden = true; $('#sepx').hidden = true; } else $('#bcerrar').onclick = () => host.cerrar();
addEventListener('keydown', e => { if (e.key === 'Escape' && host && host.cerrar) host.cerrar(); });
if (!D) msg.innerHTML = '<span>No llegó el gabinete. Abrilo desde la documentación de Ondi, con «Ver en 3D».</span>';
else arrancar().catch(e => { console.error(e); msg.innerHTML = '<span>No se pudo armar el 3D en este equipo.</span>'; });

async function arrancar() {
  const { an, al, fo, sc } = D, plas = D.mat === 'plas', T0 = 0.25, t = plas ? 0.5 : 0.3;   // espesor de la placa y de la chapa (cm)
  $('#gtit').textContent = D.cid + (D.nombre && D.nombre !== D.cid ? ' · ' + D.nombre : '');
  $('#gsub').textContent = `${plas ? 'Gabinete plástico' : 'Gabinete metálico'} · ${an} × ${al} cm, ${fo} cm de fondo · placa ${D.placa === 'perf' ? 'perforada' : 'lisa'}`;
  $('#gcv').setAttribute('aria-label', `Gabinete ${D.cid} en 3D: ${an} × ${al} × ${fo} cm, con ${D.items.length} ${D.items.length === 1 ? 'cosa' : 'cosas'} adentro`);

  // ---------- el dibujo hecho imagen, y un recorte por cosa ----------
  const img = new Image(); img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(D.svg); await img.decode();
  const k = Math.min(4, 4200 / Math.max(D.W, D.HH)), big = document.createElement('canvas'); big.width = Math.round(D.W * k); big.height = Math.round(D.HH * k); big.getContext('2d').drawImage(img, 0, 0, big.width, big.height);
  const R = new THREE.WebGLRenderer({ canvas: $('#gcv'), antialias: true }), aniso = Math.min(8, R.capabilities.getMaxAnisotropy());
  const recorte = (x, y, w, h) => { const c = document.createElement('canvas'), W = Math.max(2, Math.round(w * k)), H = Math.max(2, Math.round(h * k)); c.width = W; c.height = H;
    c.getContext('2d').drawImage(big, x * k, y * k, w * k, h * k, 0, 0, W, H); const tx = new THREE.CanvasTexture(c); tx.colorSpace = THREE.SRGBColorSpace; tx.anisotropy = aniso; return { tx, c }; };
  const promedio = c => { const g = document.createElement('canvas'); g.width = g.height = 1; const x = g.getContext('2d', { willReadFrequently: true }); x.drawImage(c, 0, 0, 1, 1); const d = x.getImageData(0, 0, 1, 1).data; return new THREE.Color(`rgb(${d[0]},${d[1]},${d[2]})`); };

  // ---------- escena ----------
  R.setPixelRatio(Math.min(2, devicePixelRatio || 1)); R.outputColorSpace = THREE.SRGBColorSpace; R.toneMapping = THREE.NeutralToneMapping; R.toneMappingExposure = 0.95; R.shadowMap.enabled = true; R.shadowMap.type = THREE.PCFSoftShadowMap;
  const S = new THREE.Scene(); S.background = new THREE.Color(oscuro ? '#121820' : '#e6ebee');
  let pm = new THREE.PMREMGenerator(R); S.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture; if ('environmentIntensity' in S) S.environmentIntensity = 0.6;
  // si el navegador saca el contexto WebGL y lo devuelve (celulares al cambiar de app), three vuelve a subir geometrías y texturas, pero el reflejo
  // del ambiente se había dibujado en la placa de video y queda vacío: la chapa y la puerta se ven oscuras. Se arma de nuevo y se dibuja (igual que en nucleo.js).
  $('#gcv').addEventListener('webglcontextrestored', () => { try { pm.dispose(); } catch (e) {}
    try { const viejo = S.environment; pm = new THREE.PMREMGenerator(R); S.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture; if (viejo) viejo.dispose(); } catch (e) { console.warn('[gabinete 3D] no se pudo rearmar el reflejo', e); }
    pedir(); });
  S.add(new THREE.HemisphereLight('#ffffff', oscuro ? '#30363c' : '#9aa1a7', 0.55));
  const sol = new THREE.DirectionalLight('#ffffff', 1.15), tam = Math.max(an, al, fo) * 0.01; sol.position.set(-0.6 * tam, 1.6 * tam, 2.2 * tam); sol.castShadow = true; sol.shadow.mapSize.set(2048, 2048);
  Object.assign(sol.shadow.camera, { left: -tam, right: tam, top: tam, bottom: -tam, near: 0.01, far: tam * 6 }); sol.shadow.bias = -0.0004; sol.shadow.normalBias = 0.01; S.add(sol);
  const G = new THREE.Group(); G.scale.setScalar(0.01); S.add(G); const C = new THREE.Group(); C.position.set(-an / 2, -al / 2, -fo / 2); G.add(C);   // en cm, con el centro del gabinete en el origen

  // cada cara: dónde está su esquina de arriba a la izquierda (como se ve desplegada) y hacia dónde van su derecha, su arriba y su frente
  const V3 = a => new THREE.Vector3(...a), CARA = {
    placa: { o: [0, al, 0], R: [1, 0, 0], U: [0, 1, 0], N: [0, 0, 1] }, izq: { o: [0, al, fo], R: [0, 0, -1], U: [0, 1, 0], N: [1, 0, 0] },
    der: { o: [an, al, 0], R: [0, 0, 1], U: [0, 1, 0], N: [-1, 0, 0] }, techo: { o: [0, al, fo], R: [1, 0, 0], U: [0, 0, 1], N: [0, -1, 0] }, piso: { o: [0, 0, 0], R: [1, 0, 0], U: [0, 0, -1], N: [0, 1, 0] } };
  for (const f of Object.values(CARA)) { f.o = V3(f.o); f.R = V3(f.R); f.U = V3(f.U); f.N = V3(f.N); f.q = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(f.R, f.U, f.N)); }
  const punto = (f, x, y, n) => f.o.clone().addScaledVector(f.R, x).addScaledVector(f.U, -y).addScaledVector(f.N, n);
  const enCara = (f, x, y, w, h, d, mats, n0 = 0) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, Math.max(0.05, d)), mats); m.position.copy(punto(f, x + w / 2, y + h / 2, n0 + d / 2)); m.quaternion.copy(f.q); m.castShadow = m.receiveShadow = true; C.add(m); return m; };
  const caja = (x0, y0, z0, x1, y1, z1, mat) => { const m = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0), mat); m.position.set((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2); m.castShadow = m.receiveShadow = true; C.add(m); return m; };

  // ---------- el gabinete: fondo, paredes con su dibujo de adentro, placa y puerta ----------
  const colChapa = plas ? '#E3E4E5' : '#D9DAD5', chapa = () => new THREE.MeshStandardMaterial({ color: colChapa, roughness: plas ? 0.7 : 0.5, metalness: plas ? 0 : 0.25 });
  const PAREDES = [];
  const pared = (b, n, cara) => { const m = caja(...b, chapa()); m.userData.pared = { n: V3(n), c: m.position.clone() }; PAREDES.push(m);
    if (cara) { const F = D.F[cara], f = CARA[cara], { tx } = recorte(F.x, F.y, F.w * sc, F.h * sc), p = new THREE.Mesh(new THREE.PlaneGeometry(F.w, F.h), new THREE.MeshStandardMaterial({ map: tx, roughness: 0.6, metalness: plas ? 0 : 0.15 }));
      p.position.copy(punto(f, F.w / 2, F.h / 2, 0.02)); p.quaternion.copy(f.q); p.receiveShadow = true; C.add(p); m.userData.pared.cara = p; } };
  pared([-t, -t, -T0 - t, an + t, al + t, -T0], [0, 0, -1]);
  pared([-t, -t, -T0, 0, al + t, fo], [-1, 0, 0], 'izq'); pared([an, -t, -T0, an + t, al + t, fo], [1, 0, 0], 'der');
  pared([0, al, -T0, an, al + t, fo], [0, 1, 0], 'techo'); pared([0, -t, -T0, an, 0, fo], [0, -1, 0], 'piso');
  { const F = D.F.placa, { tx } = recorte(F.x, F.y, F.w * sc, F.h * sc), lado = new THREE.MeshStandardMaterial({ color: '#C9CBC7', roughness: 0.5, metalness: 0.3 });
    enCara(CARA.placa, 0, 0, an, al, T0, [lado, lado, lado, lado, new THREE.MeshStandardMaterial({ map: tx, roughness: 0.6, metalness: 0.15 }), lado], -T0); }
  // puerta con bisagras a la derecha (como en el dibujo) y dos cerraduras del lado de la manija
  const bis = new THREE.Group(); bis.position.set(an + t, al / 2, fo); C.add(bis);
  const dw = an + 2 * t, dh = al + 2 * t, pu = new THREE.Mesh(new THREE.BoxGeometry(dw, dh, plas ? 0.8 : 0.5), chapa()); pu.position.set(-dw / 2, 0, (plas ? 0.8 : 0.5) / 2); pu.castShadow = pu.receiveShadow = true; bis.add(pu);
  const oscuroM = new THREE.MeshStandardMaterial({ color: '#23272b', roughness: 0.5 }), gris = new THREE.MeshStandardMaterial({ color: '#9EA19C', roughness: 0.45, metalness: 0.5 });
  for (const yy of [dh * 0.32, -dh * 0.32]) { const c = new THREE.Mesh(new THREE.BoxGeometry(Math.max(1.6, dw * 0.03), Math.max(3, dh * 0.05), 0.8), oscuroM); c.position.set(-dw + Math.max(3, dw * 0.06), yy, 1); c.castShadow = true; bis.add(c);
    const b = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 0.6, Math.max(3, dh * 0.06), 12), gris); b.position.set(0.2, yy * 1.1, 0.3); bis.add(b); }
  if (plas) { const gm = new THREE.MeshStandardMaterial({ color: '#2b2f33', roughness: 0.85 }); for (const [x, y, w, h] of [[-dw / 2, dh / 2 - 2, dw - 3, 1], [-dw / 2, -dh / 2 + 2, dw - 3, 1], [-2, 0, 1, dh - 3], [-dw + 2, 0, 1, dh - 3]]) { const j = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.4), gm); j.position.set(x, y, -0.15); bis.add(j); } }   // burlete alrededor

  // ---------- lo de adentro ----------
  const PICK = [], CAJAS = new Map(), metalM = new THREE.MeshStandardMaterial({ color: '#B8BEC4', roughness: 0.4, metalness: 0.6 });
  for (const it of D.items) { const f = CARA[it.cara], F = D.F[it.cara]; if (!f || !F) continue;
    const px = F.x + it.x * sc, py = F.y + it.y * sc, mal = it.ho > 0 || it.fuera;
    const armar = (x, w, cx, cw) => { const { tx, c } = recorte(cx, py, cw, it.h * sc), lado = new THREE.MeshStandardMaterial({ color: promedio(c), roughness: 0.55, metalness: 0.15 });
      if (mal) { lado.emissive = new THREE.Color('#D2474B'); lado.emissiveIntensity = 0.35; }
      const fr = new THREE.MeshStandardMaterial({ map: tx, roughness: 0.5, metalness: 0.1 }), m = enCara(f, x, it.y, w, it.h, Math.max(0.2, it.d), [lado, lado, lado, lado, fr, lado]); m.userData.it = it; PICK.push(m); CAJAS.set(it.iid, (CAJAS.get(it.iid) || []).concat(m)); return m; };
    if (it.mens) { const mw = it.mw;   // en ménsulas: el equipo entre dos escuadras que salen de la placa
      armar(it.x + mw, it.w - 2 * mw, px + mw * sc, (it.w - 2 * mw) * sc);
      for (const xm of [it.x, it.x + it.w - mw]) { const e = enCara(f, xm + 0.2, it.y - 1.2, mw - 0.4, it.h + 1.2, it.d + 1, metalM); e.userData.it = it; PICK.push(e); } }
    else armar(it.x, it.w, px, it.w * sc); }

  // ---------- cámara y manejo ----------
  const cam = new THREE.PerspectiveCamera(32, 1, 0.005, 60), C0 = new THREE.Vector3(an * 0.26 * 0.01, 0, 0), T = C0.clone(), rad = 0.5 * Math.hypot(an * 1.55, al, fo + an * 0.4) * 0.01;   // con la puerta abierta a la derecha
  const VISTAS = { frente: [-0.38, 0.16], izq: [-1.25, 0.12], der: [1.2, 0.12], arriba: [-0.2, 1.15] };
  let th = VISTAS.frente[0], ph = VISTAS.frente[1], dist = 1, distFit = 1, puertaA = 1.95, puertaQ = 1.95;
  const encuadre = () => { const v = THREE.MathUtils.degToRad(cam.fov), h = 2 * Math.atan(Math.tan(v / 2) * cam.aspect); distFit = rad * 1.08 / Math.sin(Math.min(v, h) / 2); };
  const ubicar = () => { cam.position.set(T.x + dist * Math.sin(th) * Math.cos(ph), T.y + dist * Math.sin(ph), T.z + dist * Math.cos(th) * Math.cos(ph)); cam.lookAt(T); };
  let anim = null; const ir = (a, b, d, t2) => { const o = { th, ph, dist, T: T.clone() }, t0 = performance.now(), quieto = matchMedia('(prefers-reduced-motion: reduce)').matches;
    anim = s => { const q = quieto ? 1 : Math.min(1, (s - t0) / 520), e = q < 0.5 ? 2 * q * q : 1 - Math.pow(-2 * q + 2, 2) / 2; th = o.th + (a - o.th) * e; ph = o.ph + (b - o.ph) * e; dist = o.dist + (d - o.dist) * e; T.lerpVectors(o.T, t2 || C0, e); return q < 1; }; pedir(); };
  const tam0 = () => { const r = document.body.getBoundingClientRect(); R.setSize(r.width, r.height, false); cam.aspect = r.width / Math.max(1, r.height); cam.updateProjectionMatrix(); const f0 = distFit; encuadre(); if (dist === 1 || Math.abs(dist - f0) < 1e-6) dist = distFit; pedir(); };
  new ResizeObserver(tam0).observe(document.body);

  // las paredes que quedan entre la cámara y el interior se ven como vidrio: así se ve todo sin abrir nada
  const local = new THREE.Vector3(), rayos = () => { local.copy(cam.position); C.worldToLocal(local);
    for (const w of PAREDES) { const P = w.userData.pared, fuera = puertaA > 0.25 && local.clone().sub(P.c).dot(P.n) > 0, m = w.material, o = fuera ? 0.14 : 1;
      if (m.opacity !== o) { m.opacity = o; m.transparent = o < 1; m.depthWrite = o === 1; m.needsUpdate = true; } } };

  let raf = 0; const pedir = () => { if (!raf) raf = requestAnimationFrame(cuadro); };
  function cuadro(s) { raf = 0; let sigue = false;
    if (anim && !anim(s)) anim = null; else if (anim) sigue = true;
    if (Math.abs(puertaA - puertaQ) > 0.002) { puertaA += (puertaQ - puertaA) * (matchMedia('(prefers-reduced-motion: reduce)').matches ? 1 : 0.16); sigue = true; } else puertaA = puertaQ;
    bis.rotation.y = puertaA; ubicar(); rayos(); R.render(S, cam); if (sigue) pedir(); }

  // puerta y vistas
  const bp = $('#bpuerta'); bp.onclick = () => { puertaQ = puertaQ > 0 ? 0 : 1.95; bp.setAttribute('aria-pressed', String(puertaQ > 0)); bp.title = puertaQ > 0 ? 'Cerrar la puerta' : 'Abrir la puerta'; pedir(); };
  for (const b of document.querySelectorAll('[data-vista]')) b.onclick = () => { const [a, c] = VISTAS[b.dataset.vista]; ir(a, c, distFit); };

  // girar, acercar y mover (dos dedos o botón derecho), tocar una cosa para ver qué es
  const cv = $('#gcv'), P = new Map(); let drag = null, movio = 0, pin = null;
  cv.addEventListener('contextmenu', e => e.preventDefault());
  cv.addEventListener('pointerdown', e => { cv.setPointerCapture(e.pointerId); P.set(e.pointerId, [e.clientX, e.clientY]); movio = 0; anim = null;
    if (P.size === 2) { const [a, b] = [...P.values()]; pin = { d: Math.hypot(a[0] - b[0], a[1] - b[1]), dist, m: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2] }; drag = null; }
    else drag = { x: e.clientX, y: e.clientY, mover: e.button === 2 || e.shiftKey }; cv.classList.add('tira'); ocultarTip(); });
  cv.addEventListener('pointermove', e => { if (!P.has(e.pointerId)) { hover(e); return; } P.set(e.pointerId, [e.clientX, e.clientY]);
    if (pin && P.size === 2) { const [a, b] = [...P.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]), m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; dist = THREE.MathUtils.clamp(pin.dist * pin.d / Math.max(1, d), distFit * 0.12, distFit * 3); mover(m[0] - pin.m[0], m[1] - pin.m[1]); pin.m = m; movio += 10; pedir(); return; }
    if (!drag) return; const dx = e.clientX - drag.x, dy = e.clientY - drag.y; drag.x = e.clientX; drag.y = e.clientY; movio += Math.abs(dx) + Math.abs(dy);
    if (drag.mover) mover(dx, dy); else { th -= dx * 0.008; ph = THREE.MathUtils.clamp(ph + dy * 0.006, -1.2, 1.4); } pedir(); });
  const soltar = e => { P.delete(e.pointerId); if (P.size < 2) pin = null; if (!P.size) { cv.classList.remove('tira'); if (drag && movio < 6) tocar(e); drag = null; } };
  cv.addEventListener('pointerup', soltar); cv.addEventListener('pointercancel', soltar);
  cv.addEventListener('wheel', e => { e.preventDefault(); anim = null; dist = THREE.MathUtils.clamp(dist * Math.exp(e.deltaY * (e.deltaMode ? 0.05 : 0.0012)), distFit * 0.12, distFit * 3); pedir(); }, { passive: false });
  cv.addEventListener('dblclick', () => { const [a, c] = VISTAS.frente; ir(a, c, distFit); });
  cv.addEventListener('keydown', e => { const p = { ArrowLeft: [0.12, 0], ArrowRight: [-0.12, 0], ArrowUp: [0, 0.1], ArrowDown: [0, -0.1] }[e.key]; if (p) { e.preventDefault(); th += p[0]; ph = THREE.MathUtils.clamp(ph + p[1], -1.2, 1.4); pedir(); }
    if (e.key === '+' || e.key === '=') { dist = Math.max(distFit * 0.12, dist * 0.88); pedir(); } if (e.key === '-') { dist = Math.min(distFit * 3, dist * 1.14); pedir(); } });
  const mover = (dx, dy) => { const h = cv.clientHeight || 1, k2 = 2 * dist * Math.tan(THREE.MathUtils.degToRad(cam.fov) / 2) / h, x = new THREE.Vector3().setFromMatrixColumn(cam.matrix, 0), y = new THREE.Vector3().setFromMatrixColumn(cam.matrix, 1);
    T.addScaledVector(x, -dx * k2).addScaledVector(y, dy * k2); T.clampLength(0, rad * 1.5); };

  // qué hay bajo el puntero (las paredes hechas vidrio no tapan)
  const ray = new THREE.Raycaster(), ptr = new THREE.Vector2(), SOLIDOS = [...PAREDES, pu];
  const bajo = e => { const r = cv.getBoundingClientRect(); ptr.set((e.clientX - r.left) / r.width * 2 - 1, -(e.clientY - r.top) / r.height * 2 + 1); ray.setFromCamera(ptr, cam);
    const h = ray.intersectObjects([...PICK, ...SOLIDOS.filter(m => m.material.opacity === 1)], false)[0]; return h && h.object.userData.it || null; };
  const tip = $('#gtip'); let sobreIt = null;
  const marcar = (it, on) => { for (const m of CAJAS.get(it.iid) || []) { const l = m.material[0]; if (!l || !l.emissive) continue; if (on) { l.userData.e0 = l.userData.e0 || [l.emissive.clone(), l.emissiveIntensity]; l.emissive.set(oscuro ? '#3fc6ea' : '#0B5FFF'); l.emissiveIntensity = 0.35; } else if (l.userData.e0) { l.emissive.copy(l.userData.e0[0]); l.emissiveIntensity = l.userData.e0[1]; } } pedir(); };
  const ocultarTip = () => { tip.hidden = true; if (sobreIt && sobreIt !== elegido) marcar(sobreIt, false); sobreIt = null; cv.classList.remove('sobre'); };
  function hover(e) { if (e.pointerType === 'touch') return; const it = bajo(e); if (it !== sobreIt) { if (sobreIt && sobreIt !== elegido) marcar(sobreIt, false); sobreIt = it; if (it) marcar(it, true); }
    cv.classList.toggle('sobre', !!it); if (!it) { tip.hidden = true; return; } tip.textContent = it.nom; tip.hidden = false;
    const w = tip.offsetWidth, h = tip.offsetHeight; tip.style.left = Math.min(innerWidth - w - 8, e.clientX + 14) + 'px'; tip.style.top = Math.max(8, e.clientY - h - 10) + 'px'; }
  cv.addEventListener('pointerleave', ocultarTip);
  const info = $('#ginfo'), LUGAR = { placa: 'la placa', izq: 'el costado izquierdo', der: 'el costado derecho', techo: 'el techo', piso: 'el piso' }, dec = n => String(Math.round(n * 10) / 10).replace('.', ',');
  let elegido = null;
  function tocar(e) { const it = bajo(e); if (elegido && elegido !== it) marcar(elegido, false); elegido = it; if (!it) { info.hidden = true; return; } marcar(it, true);
    info.innerHTML = `<button class="x" aria-label="Cerrar">×</button><h2></h2><p></p><p></p>${it.ho > 0 || it.fuera ? '<p class="crit"></p>' : ''}${host && host.elegir ? '<button class="ir">Ver en la documentación</button>' : ''}`;
    const p = info.querySelectorAll('p'); info.querySelector('h2').textContent = it.nom; p[0].textContent = it.tipo + ' · en ' + LUGAR[it.cara] + (it.mens ? ', en ménsulas' : '');
    p[1].textContent = `${dec(it.w)} × ${dec(it.h)} cm, sobresale ${dec(it.d)} cm · a ${dec(it.x)} cm de la izquierda y ${dec(it.y)} cm de arriba`;
    if (p[2]) p[2].textContent = it.fuera ? 'No entra en esa cara: el gabinete es más chico que el equipo.' : `No entra de fondo: sobresale ${dec(it.ho)} cm.`;
    info.querySelector('.x').onclick = () => { info.hidden = true; marcar(it, false); elegido = null; }; const b = info.querySelector('.ir'); if (b) b.onclick = () => host.elegir(it.iid);
    info.hidden = false; }

  tam0(); dist = distFit; msg.innerHTML = ''; pedir(); cv.focus({ preventScroll: true });
  window.__gab3d = { listo: true, piezas: PICK.length, vista: (a, b) => { th = a; ph = b; pedir(); }, puerta: v => { puertaQ = puertaA = v; pedir(); } };
}
