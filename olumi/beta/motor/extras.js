// Motor común · presentación, vista desde una cámara, hora real y clima (beta)
//  · Recorrido de presentación: la cámara va sola de la vista general a los edificios más grandes y entra a los ambientes. Cualquier toque lo corta. ?recorrido=1 abre así.
//  · Ver desde una cámara: la vista se pone en el lugar de la cámara, mirando hacia donde apunta; de noche, con filtro de visión nocturna.
//  · Hora real: elige mañana, mediodía, atardecer, hora azul o noche según el reloj de quien mira, y se va corriendo sola.
//  · Clima: despejado, nublado, lluvia (con gotas y piso mojado) o niebla; «Real» pregunta el tiempo de la ciudad a Open-Meteo (servicio abierto, sin cuenta ni clave; solo viaja la ciudad).
import { porDentro, mejorVista } from './recorrido.js?v=9993f32b';

export function extras(M) { const { motor, objs, raiz } = M, THREE = motor.THREE, C = motor.C, doc = document.documentElement, X = { tour: null, cam: null, auto: 0 };
  const el = (h) => { const d = document.createElement('div'); d.innerHTML = h; return d.firstElementChild; };

  // ---------- recorrido de presentación ----------
  // primero desde arriba, después los edificios grandes y, donde hay ambientes, por adentro (recorrido.js), con un fundido entre uno y otro. Al dar la vuelta cambia el día por la noche
  function paradas() { const P = M.E.piezas.filter(p => ['galpon', 'edificio', 'modulo', 'fila', 'estacionamiento'].includes(p.t) && !p._p && p.x != null).map(p => { const d = { ...M.TIPOS[p.t].def, ...p }; return { p, tam: Math.max(d.ancho || (d.columnas || 0) * 2.6 || (d.largo || 20), d.fondo || 10) }; }).sort((a, b) => b.tam - a.tam).slice(0, 7);
    const out = [{ ...motor.casa(), t: 4, giro: 0.045, seg: 7 }];
    P.forEach(({ p, tam }, i) => out.push({ tx: p.x, tz: p.z, d: Math.min(240, Math.max(30, tam * 1.15)), yaw: (p.r || 0) + (i % 2 ? -0.6 : 0.6), pitch: 0.24 + (i % 3) * 0.07, t: 4.5, giro: i % 2 ? -0.06 : 0.06, seg: 6, nombre: p.nombre }));
    return [...out, ...porDentro(M)]; }
  const quieto = matchMedia('(prefers-reduced-motion: reduce)').matches, mezcla = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k), ancho = () => Math.min(0.85, Math.atan(Math.tan(motor.cam.fov * Math.PI / 360) * innerWidth / innerHeight));
  const pone = (o, a) => { const [x, y, z] = o.map((v, i) => v - a[i]), d = Math.hypot(x, y, z); Object.assign(C, { tx: a[0], ty: a[1], tz: a[2], d, pitch: Math.asin(y / d), yaw: Math.atan2(x, z) }); };
  const lente = f => { motor.cam.fov = f; motor.cam.updateProjectionMatrix(); }, cartel = t => { X.cartel.firstChild.textContent = t || M.E.nombre || ''; };
  function presentar(on) { if (!!X.tour === !!on) return;
    if (!on) { const T = X.tour; X.tour = null; if (T.en) { afuera(T); Object.assign(C, T.antes); } else motor.ir(T.antes, 1.2); if (T.hora !== motor.hora) motor.ponerHora(T.hora); if (T.real) horaReal(true); doc.classList.remove('presenta', 'pordentro'); X.cartel.hidden = true; X.velo.classList.remove('on'); motor.dirty = true; return; }
    if (X.cam) verCamara(null); const L = paradas(); if (L.length < 2) { M.toast('Para el recorrido hace falta al menos un edificio o un ambiente'); return; }
    if (!X.cartel) { X.cartel = el('<div id="mpres" class="vidrio" role="status"><b></b><small>Tocá o apretá una tecla para salir</small></div>'); X.velo = el('<div id="mvelo" aria-hidden="true"></div>'); raiz.append(X.velo, X.cartel); }
    X.tour = { L, i: 0, t: 0, fase: 'viaje', hora: motor.hora, real: !!X.real, antes: { tx: C.tx, tz: C.tz, ty: C.ty || 0, yaw: C.yaw, pitch: C.pitch, d: C.d } }; doc.classList.add('presenta'); X.cartel.hidden = false; cartel(); motor.ir(L[0], L[0].t); }
  // entrar y salir: con techo y paredes enteras, el lente de adentro y sin los topes de la cámara; al salir queda todo como estaba
  function adentro(T) { if (T.en) return; T.en = { lim: [C.min, C.pmin, C.pmax], fov: motor.cam.fov, techo: M.sinTecho() }; M.sinTecho([0, 'alta', false]); C.min = 0.1; C.pmin = -1.5; C.pmax = 1.55; lente(innerWidth > innerHeight ? 62 : 76); doc.classList.add('pordentro'); }
  function afuera(T) { const e = T.en; T.en = null; [C.min, C.pmin, C.pmax] = e.lim; lente(e.fov); M.sinTecho(e.techo); C.ty = 0; doc.classList.remove('pordentro'); }
  function llegar(T) { let q = T.L[T.i]; T.t = 0; if (!q.dentro) { if (T.en) afuera(T); Object.assign(C, { tx: q.tx, tz: q.tz, ty: 0, d: q.d, yaw: q.yaw, pitch: q.pitch }); cartel(q.nombre); T.fase = 'gira'; return; }
    adentro(T); const H = q.dentro.vistas = q.dentro.vistas || []; q.v = q.v || mejorVista(M, q.dentro, H.slice(0, q.i), ancho()); if (!q.v) { sigue(T); return; } H[q.i] = q.v; pone(q.v.ojo, q.v.mira); cartel(q.dentro.p.nombre); T.fase = 'anda'; }
  function sigue(T) { const a = T.L[T.i]; T.i = (T.i + 1) % T.L.length; T.t = 0; const q = T.L[T.i]; if (a.dentro || q.dentro) { T.fase = 'corta'; T.noche = !T.i; X.velo.classList.add('on'); return; } T.fase = 'viaje'; cartel(q.nombre); motor.ir(q, q.t); }
  motor.cada.push(dt => { const T = X.tour; if (!T) return false; const p = T.L[T.i]; T.t += Math.min(dt, 0.1);
    if (T.fase === 'viaje') { if (T.t >= p.t) { T.fase = 'gira'; T.t = 0; } return true; }
    if (T.fase === 'corta') { if (T.t < 0.42) return true; if (T.noche && !M.temaFijo) { clearInterval(X.auto); X.auto = 0; X.real = false; motor.ponerHora(motor.hora === 'noche' ? 'dia' : 'noche'); } llegar(T); if (T.fase !== 'corta') setTimeout(() => X.velo.classList.remove('on'), 180); return true; }   // el cambio (techos, luz, vista) queda abajo del fundido
    if (T.fase === 'anda') { const k = quieto ? 0 : Math.min(1, T.t / 6), e = k * k * (3 - 2 * k); pone(mezcla(p.v.ojo, p.v.ojo2, e), p.v.mira); if (T.t >= 5.6) sigue(T); return true; }
    if (!quieto) C.yaw += p.giro * dt; if (T.t >= p.seg) sigue(T); return true; });
  const vistas = () => { const L = porDentro(M), f = motor.cam.fov; motor.cam.fov = innerWidth > innerHeight ? 62 : 76; const an = ancho(); motor.cam.fov = f; for (const q of L) { const H = q.dentro.vistas = q.dentro.vistas || []; H[q.i] = mejorVista(M, q.dentro, H.slice(0, q.i), an); } return L.map(q => ({ nombre: q.dentro.p.nombre, id: q.dentro.p.id, v: q.dentro.vistas[q.i] })); };   // desde dónde se mira cada ambiente
  const corta = e => { if (X.tour && !(e.target.closest && e.target.closest('[data-pres]'))) presentar(false); };
  addEventListener('pointerdown', corta, true); addEventListener('wheel', corta, { capture: true, passive: true }); addEventListener('keydown', e => { if (X.tour) { e.preventDefault(); e.stopImmediatePropagation(); presentar(false); } else if (X.cam && e.key === 'Escape') verCamara(null); }, true);   // la tecla que lo corta no hace nada más (Esc abría la pausa)

  // ---------- ver desde una cámara ----------
  function verCamara(p) { const lz = motor.canvas;
    if (X.cam) { const v = X.cam; X.cam = null; Object.assign(C, v.antes); C.ty = v.antes.ty || 0; motor.cam.fov = v.fov; motor.cam.updateProjectionMatrix(); const g = objs.get(v.p.id); if (g) M.aplicarCapas(g); lz.style.filter = ''; X.hud.hidden = true; clearInterval(v.reloj); doc.classList.remove('vecamara'); motor.dirty = true; }
    if (!p) return; if (X.tour) presentar(false); const g = objs.get(p.id), d = { ...M.TIPOS[p.t].def, ...p }, y = Math.max(1.2, d.y ?? 3), r = p.r || 0, baja = d.clase === 'ptz' || d.clase === 'domo' ? 0.5 : 0.36, D = 14;
    const dx = Math.sin(r) * Math.cos(baja), dz = Math.cos(r) * Math.cos(baja), dy = -Math.sin(baja);
    X.cam = { p, antes: { tx: C.tx, tz: C.tz, yaw: C.yaw, pitch: C.pitch, d: C.d, ty: C.ty || 0 }, fov: motor.cam.fov };
    Object.assign(C, { tx: p.x + dx * D, tz: p.z + dz * D, ty: y + dy * D, d: D, yaw: Math.atan2(-dx, -dz), pitch: baja }); motor.cam.fov = Math.max(34, Math.min(86, (d.apertura || 90) * 0.62)); motor.cam.updateProjectionMatrix(); if (g) g.visible = false;
    const noche = motor.tema === 'oscuro'; lz.style.filter = noche ? 'grayscale(1) sepia(1) hue-rotate(58deg) saturate(2.4) brightness(1.55) contrast(1.12)' : 'saturate(.72) contrast(1.1) brightness(1.03)';
    if (!X.hud) { X.hud = el('<div id="mcamv" data-pres="1"><i></i><div class="mcv-a"><b></b><span class="mcv-rec">REC</span></div><div class="mcv-b"><span></span><button class="mbtn" data-salir="1">Salir de la cámara</button></div></div>'); raiz.appendChild(X.hud); X.hud.querySelector('[data-salir]').addEventListener('click', () => verCamara(null)); }
    X.hud.hidden = false; X.hud.classList.toggle('noche', noche); X.hud.querySelector('b').textContent = (d.nombre || p.id || 'Cámara') + (noche ? ' · visión nocturna' : ''); const hora = () => { X.hud.querySelector('.mcv-b span').textContent = new Date().toLocaleString('es-UY', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false }); }; hora(); X.cam.reloj = setInterval(hora, 1000);
    doc.classList.add('vecamara'); motor.dirty = true; }

  // ---------- hora real ----------
  const segunReloj = () => { const n = new Date(), h = n.getHours() + n.getMinutes() / 60; return h >= 6 && h < 10 ? 'manana' : h >= 10 && h < 17.5 ? 'dia' : h >= 17.5 && h < 19.5 ? 'tarde' : h >= 19.5 && h < 20.5 ? 'azul' : 'noche'; };
  function horaReal(on) { clearInterval(X.auto); X.auto = 0; X.real = !!on; if (!on) return; const pon = () => { const h = segunReloj(); if (h !== motor.hora) motor.ponerHora(h); }; pon(); X.auto = setInterval(pon, 5 * 60000); }
  // el botón de la hora recorre: mañana, mediodía, atardecer, hora azul, noche y «hora real»
  function siguienteHora() { const L = motor.horas.map(q => q[0]); let txt;
    if (X.real) { horaReal(false); motor.ponerHora(L[0]); txt = motor.horas[0][1]; }
    else { const i = L.indexOf(motor.hora); if (i === L.length - 1) { horaReal(true); txt = 'Hora real · ahora ' + motor.horas.find(q => q[0] === motor.hora)[1].toLowerCase(); } else { motor.ponerHora(L[i + 1]); txt = motor.horas[i + 1][1]; } }
    try { localStorage.setItem('motor.tema', motor.tema); localStorage.setItem('motor.hora', X.real ? 'auto' : motor.hora); } catch (e) {} M.toast(txt); }
  // en las apps que lo piden (Ondi), si nadie eligió otra cosa la maqueta arranca con la hora y el tiempo de verdad
  try { const h = localStorage.getItem('motor.hora'); if ((h === 'auto' || (h == null && M.real)) && !M.temaFijo) horaReal(true); } catch (e) {}

  // ---------- clima ----------
  // la lluvia son rayitas que caen dentro de una caja que sigue a lo que se mira (se dibujan todas juntas)
  let lluvia = null; const UL = { uT: { value: 0 }, uS: { value: 80 }, uC: { value: new THREE.Vector3() }, uO: { value: 0.3 } };
  function gotas() { if (lluvia) return lluvia; const N = motor.tactil ? 900 : 2600, pos = new Float32Array(N * 6), ext = new Float32Array(N * 2); for (let i = 0; i < N; i++) { const x = Math.random(), y = Math.random(), z = Math.random(); pos.set([x, y, z, x, y, z], i * 6); ext[i * 2 + 1] = 1; }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('ext', new THREE.BufferAttribute(ext, 1));
    lluvia = new THREE.LineSegments(g, new THREE.ShaderMaterial({ uniforms: UL, transparent: true, depthWrite: false, fog: false,
      vertexShader: 'uniform float uT, uS; uniform vec3 uC; attribute float ext; varying float vA; void main(){ vec3 p = position; float v = 0.6 + fract(p.x * 37.0) * 0.4; p.y = fract(p.y - uT * v); vec3 w = vec3((fract(p.x - uC.x / uS) - 0.5) * uS + uC.x, p.y * uS * 0.62 + ext * uS * 0.02, (fract(p.z - uC.z / uS) - 0.5) * uS + uC.z); w.x += ext * uS * 0.004; vA = 1.0 - ext * 0.85; gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.0); }',
      fragmentShader: 'uniform float uO; varying float vA; void main(){ gl_FragColor = vec4(0.86, 0.9, 0.95, uO * vA); }' }));
    lluvia.frustumCulled = false; lluvia.renderOrder = 6; lluvia.raycast = () => {}; lluvia.userData.noPica = lluvia.userData.noChoca = true; lluvia.visible = false; motor.scene.add(lluvia); return lluvia; }
  motor.cada.push((dt) => { if (!lluvia || !lluvia.visible) return false; UL.uT.value = (UL.uT.value + dt * 0.95) % 1000; UL.uS.value = Math.min(520, Math.max(42, C.d * 1.5)); UL.uC.value.set(C.tx, 0, C.tz); return true; });
  const mojar = on => { if (M.AMB) M.AMB.mojado = on; motor.scene.traverse(k => { const m = k.material; if (m && m.userData && m.userData.suelo) m.roughness = on ? Math.min(m.userData.r0, 0.6) : m.userData.r0; }); };
  function aplicarClima(c) { motor.ponerClima(c); const ll = c === 'lluvia'; if (ll || lluvia) { gotas().visible = ll; UL.uO.value = motor.tema === 'oscuro' ? 0.2 : 0.34; } mojar(ll); motor.dirty = true; }
  motor.alTema.push(() => { if (lluvia) UL.uO.value = motor.tema === 'oscuro' ? 0.2 : 0.34; });
  // tiempo real de la ciudad: código del tiempo de la OMM → uno de los cuatro climas. Se le pregunta a nuestro servidor (/clima, 22/12), que le
  // pregunta a Open-Meteo por todos y guarda la respuesta 30 min; un decimal (~10 km) alcanza y así la respuesta sirve para todos los del lugar.
  // Fuera de la web (la app de iPhone) va a unitytech.uy. Si /clima no contesta, el cielo queda como está.
  const LUGAR = M.lugar || [-34.9, -56.2];
  async function tiempoReal() { try { const r = await fetch(new URL('/clima?lat=' + (+LUGAR[0]).toFixed(1) + '&lon=' + (+LUGAR[1]).toFixed(1), /^https?:$/.test(location.protocol) ? location.href : 'https://unitytech.uy/')); if (!r.ok) return null; const w = (await r.json()).current.weather_code; return w <= 1 ? 'despejado' : w <= 3 ? 'nublado' : w === 45 || w === 48 ? 'niebla' : 'lluvia'; } catch (e) { return null; } }
  const nomClima = k => (motor.climas.find(q => q[0] === k) || [0, k])[1];
  async function ponerClima(k, callado) { clearInterval(X.tclima); X.tclima = 0; X.clima = k; try { localStorage.setItem('motor.clima', k); } catch (e) {} M.alClima && M.alClima(k);
    if (k !== 'real') { aplicarClima(k); if (!callado) M.toast(nomClima(k)); return; }
    const pon = async (avisa) => { const c = await tiempoReal(); if (X.clima !== 'real') return; if (!c) { if (avisa) M.toast('No se pudo consultar el tiempo; queda como estaba'); return; } aplicarClima(c); if (avisa) M.toast('Tiempo real · ahora ' + nomClima(c).toLowerCase()); };
    await pon(!callado); X.tclima = setInterval(() => pon(false), 20 * 60000); }
  X.clima = 'despejado'; try { const g = localStorage.getItem('motor.clima') || (M.real ? 'real' : null); if (g && g !== 'despejado' && (g === 'real' || motor.climas.some(q => q[0] === g)) && !M.temaFijo) ponerClima(g, true); } catch (e) {}
  return { presentar, vistas, verCamara, horaReal, siguienteHora, ponerClima, get clima() { return X.clima; }, get tour() { return !!X.tour; }, get camara() { return X.cam ? X.cam.p : null; } }; }
