// Motor común · recorrer a pie, como en un juego (hecho de nuevo el 23/12). Se puede editar mientras se recorre: el toque pone, agarra o elige.
// W A S D o ↑ ↓ caminan (← → giran), Shift corre, Espacio salta (se puede subir a lo bajo: un escritorio, un cantero). Se entra mirando por los ojos; V pasa a tercera persona y vuelve; dos veces Espacio vuela y baja (camara.js).
// En la compu se toma el mouse: moverlo mira y la mira del centro apunta. M lo suelta y lo retoma; al abrir algo para elegir con el puntero se suelta solo (maqueta.js). Esc abre el menú.
// E abre la puerta que queda a mano; si no hay, la ficha del equipo que se apunta. Con el mouse suelto, un clic en el piso camina hasta ahí y arrastrar mira. En el celular: palanca a la izquierda y arrastrar para mirar.
// Contra qué choca y por dónde se llega: cuerpo.js. La cámara: camara.js. Acá van entrar y salir, las teclas, los botones de abajo y el paso de cada cuadro.
import { THREE } from './nucleo.js?v=71';
import { cuerpo } from './cuerpo.js?v=7';
import { camara } from './camara.js?v=7';

const CAMINA = 3, CORRE = 6.5, SALTO = 6.2, PESO = 20, TECLAS = ['w', 'a', 's', 'd', 'q', 'e', ' ', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright', 'shift'], VISTAS = [['ojos', 'ojo', '1.ª persona', 'V'], ['tercera', 'persona', '3.ª persona', 'V'], ['vuelo', 'dron', 'Vuelo', 'Espacio ×2']];

export function recorrer(M) {
  const { motor, mundo, objs, TIPOS } = M, C = motor.C, $ = s => document.querySelector(s), R = { on: false, x: 0, z: 0, y: 0, rumbo: 0, vx: 0, vz: 0, vy: 0, k: {}, joy: { x: 0, y: 0 } };
  const { obstaculos, prepara, formas, choca, empujarSillas, salida, desliza, sobre, libre, enEdif, alturaEn, camino } = cuerpo(M, R), CA = camara({ motor, objs, recortadas: M.recortadas, alVer, aterriza }, R);
  const compu = () => !motor.tactil && matchMedia('(pointer: fine)').matches, puedeMira = () => !motor.sinMira && compu();

  // ---------- lo que se esconde: en tercera persona, adentro de un edificio, lo de arriba del piso donde uno camina (losas, paredes y techo). Por los ojos se ve todo, como en la realidad ----------
  function niveles(g, hasta) { const p = g.userData.pieza || {}, a = g.userData.abierto = hasta ?? (p.corte ? 0 : null), h = a ?? 99; for (const m of g.children) { const u = m.userData; if (u.nivel != null) m.visible = u.nivel + (u.cielo ? 1 : 0) <= h; } motor.abiertos = (motor.abiertos || 0) + 1; motor.dirty = true; }   // cielo: lo que cuelga del cielorraso (las luces) se va con él · abierto: hasta qué planta se ve desde arriba (vistas.js baja sus paredes)
  function adentro(g, piso) { const ver = g && R.modo === 'tercera' ? piso : null; if (R.dentro && R.dentro !== g) niveles(R.dentro, null); if (g && (R.dentro !== g || R.verN !== ver)) niveles(g, ver); R.dentro = g; R.piso = piso; R.verN = ver; }

  // algo se armó de nuevo mientras se camina (una puerta que se abrió, las paredes que se bajan): el edificio donde uno está se cambia en el acto; contra qué se choca, apenas deja de haber cambios
  let tObs = 0; function rehecha(v, g) { const i = R.edif ? R.edif.indexOf(v) : -1; if (i >= 0) R.edif[i] = g; if (v && R.dentro === v) { R.dentro = g; niveles(g, R.verN); } tObs = performance.now() + 200; }

  // ---------- ir hasta donde se tocó ----------
  const marca = new THREE.Mesh(new THREE.RingGeometry(0.22, 0.32, 28).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x1d9bf0, transparent: true, opacity: 0.9, depthWrite: false })); marca.visible = false; marca.renderOrder = 4; motor.scene.add(marca);
  const sinRuta = () => { R.ruta = null; marca.visible = false; };
  function irA(x, z) { if (!R.on) return; if (R.modo === 'vuelo') CA.ver(R.previa); let c = camino(R.x, R.z, x, z); if (!c || !c.length) c = [[x, z]]; /* tocar donde uno ya está parado da un camino vacío */ R.ruta = c; R.trabado = 0; const f = c[c.length - 1]; marca.position.set(f[0], R.y + 0.12, f[1]); marca.visible = true; motor.dirty = true; }
  // aparecer al lado de algo, mirándolo (el buscador, «Ir a…»)
  function hasta(x, z, r = 2.5) { if (!R.on) return; if (R.modo === 'vuelo') CA.ver(R.previa); const a = Math.atan2(R.x - x, R.z - z); [R.x, R.z] = libre(x + Math.sin(a) * r, z + Math.cos(a) * r); R.y = alturaEn(R.x, R.z, R.y); R.vx = R.vz = 0; sinRuta(); CA.mira(Math.atan2(R.x - x, R.z - z)); }

  // ---------- el muñeco ----------
  // Armarlo y estrenarlo en la placa llegaba a trabar la imagen dos segundos y medio, justo al apretar C. Ahora se hace una sola vez y de antemano, con la vista quieta después de abrir (en la compu, adentro de una app); si se entra antes, por los ojos
  // no hace falta: espera a que la vista descanse o a que se pida la tercera persona. Queda guardado, escondido, para la próxima
  const NADIE = new THREE.Group(); let YO = null, tYo = 0;
  function yo() { const k = M.quien ? M.quien() : ''; if (YO && YO.k === k) return YO; if (YO) mundo.remove(YO.g); const g = new THREE.Group(), y = YO = { g, k, ob: null, sil: null, listo: false }; g.visible = false; mundo.add(g); y.viene = M.avatar(g).then(ob => { y.ob = ob; if (!ob) { if (YO === y) YO = null; return; } y.sil = motor.silueta ? motor.silueta(g) : null; if (y.sil) y.sil.visible = false; if (R.g === g) toma(y); motor.dirty = true; }); return y; }
  const toma = y => { R.g = y.g; R.ob = y.ob; R.sil = y.sil; };
  motor.cada.push((dt, t) => { if (YO && YO.listo && !R.on || t - tYo < 400) return false; tYo = t; const y = YO; if (R.on) { if (R.g === NADIE && (R.modo !== 'ojos' || motor.enFoto(t, -900) && !motor.placa.hay())) toma(yo()); return false; }
    if (!y) { if (M.app && compu() && motor.enFoto(t, 1500) && !motor.cargando() && !motor.placa.hay()) yo(); return false; } if (!y.ob) return false; y.g.position.copy(motor.cam.position); y.listo = !!y.g._visto && (!y.sil || motor.estan([y.sil])); return !y.listo; });   // cerca de la cámara, para que gente.js lo pida entero aunque no se vea

  // ---------- entrar y salir ----------
  async function paseo(on, donde) { if (on === R.on) { if (on && donde) irA(donde[0], donde[1]); return; } if (on) M.antes && M.antes(); R.on = motor.caminando = on; R.viste = '';
    if (on) { if (puedeMira()) { motor.mira(true); R.llena = !!M.completa && !M.llena() && !motor.safari;   /* en Safari la pantalla completa suelta el mouse: ahí se camina en la ventana, y la pantalla completa se pide con su botón */ if (R.llena) M.completa(true); } } else { motor.mira(false); if (R.llena) { R.llena = false; M.completa(false); } } const b = $('#bpaseo'); if (b) b.setAttribute('aria-pressed', on);
    mundo.traverse(m => { if (m.userData.cableOculto) m.visible = !on; });   // a pie no se ven los cables del piso técnico ni los de arriba del cielorraso
    document.body.classList.toggle('paseando', on); document.body.classList.toggle('tactil', !!motor.tactil || matchMedia('(pointer: coarse)').matches); R.joy = { x: 0, y: 0 }; R.k = {}; sinRuta(); palanca(); $('#musar').hidden = $('#musarb').hidden = true; R.cerca = R.puerta = R.sube = R.txt = null;
    if (!on) { motor.muneco = null; if (R.g) R.g.visible = false; if (R.g !== NADIE && !R.ob) YO = null; R.g = R.ob = R.sil = null; R.pausa = false; document.body.classList.remove('paseo-pausa'); adentro(null); if (M.pieEn) { M.pieEn(0, 0, 0, true); M.casa(0, 0, 0, true); } CA.sale(); motor.piso = 0; M.alSalir && M.alSalir(); return; }
    const x = donde ? donde[0] : C.tx, z = donde ? donde[1] : C.tz; R.vx = R.vz = R.vy = R.y = 0; obstaculos(); R.y = alturaEn(x, z, 0); for (const Q of R.pis) for (const S of Q.S) if (S.plat) { const h = alturaEn(x, z, (S.y ?? 0) + Q.P.oy); R.y = Math.max(R.y, h); }   // arriba de un andén o de una nave con plataforma se arranca arriba, no al costado
    [R.x, R.z] = libre(x, z); R.rumbo = C.yaw + Math.PI; CA.entra(); ayudaTxt(); ayuda(true); R.g = NADIE; if (YO && YO.ob && YO === yo()) toma(YO); motor.dirty = true; }
  // al dejar de volar, el muñeco queda parado abajo de donde estaba la cámara
  function aterriza(x, y, z) { R.y = alturaEn(x, z, Math.max(0, y - 1.6)); [R.x, R.z] = libre(x, z); R.y = alturaEn(R.x, R.z, R.y); R.vx = R.vz = R.vy = 0; R.rumbo = C.yaw + Math.PI; }
  const vista = () => CA.ver(R.modo === 'vuelo' ? R.previa : R.modo === 'ojos' ? 'tercera' : 'ojos'), vuelo = () => CA.ver(R.modo === 'vuelo' ? R.previa : 'vuelo');
  function alVer(m) { sinRuta(); for (const b of document.querySelectorAll('#mpaseo [data-vista]')) { b.setAttribute('aria-pressed', b.dataset.vista === m); if (b.dataset.vista === 'vuelo') b.querySelector('span').textContent = m === 'vuelo' && Math.abs(R.rapidez - 1) > 0.06 ? 'Vuelo × ' + R.rapidez.toLocaleString('es-UY', { maximumFractionDigits: 1 }) : 'Vuelo'; } if (R.viste === m) return; R.viste = m; ayudaTxt(); ayuda(true); M.alVer && M.alVer(m); }

  // ---------- la barra de abajo, la palanca y la ayuda ----------
  document.body.insertAdjacentHTML('beforeend', `<div id="mmira" aria-hidden="true"></div><div id="mpaseo"><span class="tec" role="status"></span><div class="mvis" role="group" aria-label="Desde dónde se mira">${VISTAS.map(([k, i, n, t]) => `<button type="button" data-vista="${k}" data-tecla="${t}" aria-pressed="false" title="${n} (${t})" aria-label="${n}">${M.svg(i, 16)}<span>${n}</span></button>`).join('')}</div><button type="button" id="mpraton" aria-pressed="false"><span>Soltar el mouse</span><kbd>M</kbd></button><button type="button" id="mpsalir" title="Dejar de recorrer (C)">Salir<kbd>C</kbd></button></div><div id="mjoy" aria-hidden="true"><i></i></div><div id="musar" class="vidrio" hidden></div><button type="button" id="musarb" class="vidrio" hidden></button>`);
  // la ayuda: lo más importante primero; entra lo que da el ancho (la maqueta puede estar en un recuadro angosto dentro de la app)
  const PU = ' <i></i> ', largo = h => h.replace(/<[^>]+>/g, '').length + 3 + 1.5 * (h.match(/<kbd>/g) || []).length;
  function ayudaTxt() { const el = $('#mpaseo .tec'); if (!el) return; const N = a => motor.nomTecla(motor.teclaDe(a)), K = (a, t) => `<kbd>${a}</kbd> ${t}`, andar = `<kbd>${N('adelante')} ${N('izq')} ${N('atras')} ${N('der')}</kbd>`, esc = K('Esc', 'menú'), vu = R.modo === 'vuelo', te = R.modo === 'tercera';
    const its = !motor.mirando ? puedeMira() ? ['<kbd>M</kbd> o <b>clic en la maqueta</b> para volver a mirar', esc, `${andar} ${vu ? 'volar' : 'caminar'}`] : [`${andar} ${vu ? 'volar' : 'caminar'}`, K(N('correr'), vu ? 'rápido' : 'correr'), '<b>clic</b> ir ahí', '<b>arrastrar</b> mirar', K(N('vista'), 'vista'), esc]
      : motor.editando ? ['<b>Clic</b> agarra y otro clic deja', '<b>Clic derecho</b> lo devuelve', `<kbd>${N('girar')}</kbd> o <b>rueda</b> gira`, '<kbd>1</kbd> a <kbd>0</kbd> barra rápida', K(N('inventario'), 'inventario'), K('M', 'usar la ficha'), esc]
      : vu ? ['<b>Mouse</b> mirar', `${andar} volar hacia donde mirás`, `${K(N('saltar'), 'sube')} · ${K(N('bajar'), 'baja')}`, K(N('correr'), 'más rápido'), '<b>Rueda</b> velocidad', `<kbd>${N('saltar')}</kbd> dos veces, a pie`, esc]
      : ['<b>Mouse</b> mirar', `${andar} caminar`, K(N('vista'), te ? 'primera persona' : 'tercera persona'), ...(te ? ['<b>Rueda</b> acercar o alejar'] : []), K(N('editar'), 'editar'), `${K(N('saltar'), 'saltar')}, dos veces vuela`, K(N('correr'), 'correr'), K('M', 'soltar el mouse'), esc];
    let cabe = Math.max(20, (Math.min(980, innerWidth - 660)) / 7.5), out = []; for (const h of its) { if (out.length && largo(h) > cabe) break; out.push(h); cabe -= largo(h); } el.innerHTML = out.join(PU); }
  let ayT; function ayuda(ver) { const el = $('#mpaseo'); el.classList.toggle('corta', !ver); clearTimeout(ayT); if (ver) ayT = setTimeout(() => el.classList.add('corta'), 9000); }
  // con el mouse tomado no hay puntero para tocar los botones: el de soltarlo queda siempre a la vista, con su tecla
  const raton = () => { const b = $('#mpraton'); b.hidden = !puedeMira(); b.querySelector('span').textContent = motor.mirando ? 'Soltar el mouse' : 'Mirar con el mouse'; }; raton(); $('#mpraton').onclick = e => { e.currentTarget.blur(); motor.mira(!motor.mirando); };
  ayudaTxt(); motor.alAjustes = ayudaTxt; motor.alMira = () => { raton(); if (!R.on) return; if (!motor.mirando) R.k = {}; ayudaTxt(); ayuda(true); }; motor.alEditar = () => { if (R.on) { ayudaTxt(); ayuda(true); } };
  $('#mpsalir').onclick = () => paseo(false); $('#mpaseo').addEventListener('pointerenter', () => ayuda(true)); $('#mpaseo .mvis').addEventListener('click', e => { const b = e.target.closest('[data-vista]'); if (!b) return; CA.ver(b.dataset.vista); b.blur(); if (puedeMira() && !motor.mirando) motor.mira(true); });
  $('#musarb').addEventListener('click', e => { e.stopPropagation(); usar(); });
  const joy = $('#mjoy'); function palanca() { const j = R.joy; joy.firstChild.style.transform = `translate(${j.x * 36}px,${j.y * 36}px)`; }
  const mueve = e => { if (R.jp !== e.pointerId) return; const r = joy.getBoundingClientRect(); let x = (e.clientX - r.left - r.width / 2) / 40, y = (e.clientY - r.top - r.height / 2) / 40; const m = Math.hypot(x, y); if (m > 1) { x /= m; y /= m; } R.joy = { x, y }; sinRuta(); palanca(); }, suelta = () => { R.jp = null; R.joy = { x: 0, y: 0 }; palanca(); };
  joy.addEventListener('pointerdown', e => { joy.setPointerCapture(e.pointerId); R.jp = e.pointerId; mueve(e); e.stopPropagation(); }); joy.addEventListener('pointermove', mueve); joy.addEventListener('pointerup', suelta); joy.addEventListener('pointercancel', suelta);

  // ---------- teclas ----------
  // lo que hace E (y el botón del celular): la puerta manda sobre el equipo
  function usar() { if (R.modo === 'vuelo' || motor.editando) return false; if (R.puerta) { M.alternarPuerta(R.puerta, R.x, R.z); R.cerca = undefined; tCerca = 0; return true; } if (R.cerca) { M.elegir(R.cerca); motor.mira(false); return true; } if (!R.sube) return false; R.sube.poner(); R.sube = null; obstaculos(); tCerca = 0; R.txt = null; return true; }
  let tEsp = 0; addEventListener('keydown', e => { if (!R.on || R.pausa || document.documentElement.classList.contains('mpausada') || /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName) || e.metaKey || e.ctrlKey) return; const k = motor.canon(e.key.toLowerCase());   // cada tecla pasa por las que eligió el jugador (Ajustes)
    if (k === 'v') { if (!e.repeat) vista(); return; } if (k === 'e' && !e.repeat && usar()) { e.stopImmediatePropagation(); return; }
    if (k === ' ' && !e.repeat) { const ya = e.timeStamp || performance.now(); if (ya - tEsp < 300) { tEsp = 0; vuelo(); R.saltado = 1; R.k[' '] = 0; e.preventDefault(); return; } tEsp = ya; }
    if (TECLAS.includes(k)) { R.k[k] = 1; if (k !== 'shift') sinRuta(); if (k.startsWith('arrow') || k === ' ') e.preventDefault(); } }, true);
  addEventListener('keyup', e => { R.k[motor.canon(e.key.toLowerCase())] = 0; }); addEventListener('blur', () => { R.k = {}; }); addEventListener('resize', () => { if (R.on) ayudaTxt(); });

  // ---------- cada cuadro ----------
  // f y l: cuánto quiere ir para adelante y para el costado (de −1 a 1)
  function camina(dt, f, l, corre) { let tx = 0, tz = 0; if (f || l) { const fx = -Math.sin(C.yaw), fz = -Math.cos(C.yaw), m = Math.max(1, Math.hypot(f, l)); tx = (fx * f - fz * l) / m; tz = (fz * f + fx * l) / m; }
    else if (R.ruta) { const [px, pz] = R.ruta[0], d = Math.hypot(px - R.x, pz - R.z); if (d < 0.25) { R.ruta.shift(); if (!R.ruta.length) sinRuta(); } else { tx = (px - R.x) / d; tz = (pz - R.z) / d; let resto = d; for (let i = 1; i < R.ruta.length; i++) resto += Math.hypot(R.ruta[i][0] - R.ruta[i - 1][0], R.ruta[i][1] - R.ruta[i - 1][1]); corre = resto > 14; if (resto < 1.2) { tx *= 0.6; tz *= 0.6; } } }
    // por los ojos se camina para cualquier lado sin darse vuelta; de afuera, si el rumbo queda de costado o atrás, primero gira el cuerpo y después acelera (si no, parece que patina)
    let vel = corre ? CORRE : CAMINA; const anda = !!(tx || tz); if (anda && R.modo === 'tercera') { let dg = Math.atan2(tx, tz) - R.rumbo; dg = Math.atan2(Math.sin(dg), Math.cos(dg)); vel *= 0.35 + 0.65 * Math.max(0, Math.cos(dg)) ** 0.7; }
    const k = 1 - Math.exp(-dt * (anda ? 11 : 14)); R.vx += (tx * vel - R.vx) * k; R.vz += (tz * vel - R.vz) * k; const v = Math.hypot(R.vx, R.vz);
    if (v > 0.02) { const nx = R.x + R.vx * dt, nz = R.z + R.vz * dt, x0 = R.x, z0 = R.z, dentro = choca(R.x, R.z), sal = dentro ? salida(R.x, R.z) : null;
      if (sal) { R.x += (sal[0] - R.x) * Math.min(1, dt * 10); R.z += (sal[1] - R.z) * Math.min(1, dt * 10); }   // quedó adentro de algo (una puerta que se cerró, un mueble que llegó): sale para el lado libre más cercano, no lo atraviesa
      else if (dentro || !choca(nx, nz)) { R.x = nx; R.z = nz; }
      else if (desliza(v * dt)) {}   // contra una pared o un mueble: sigue a lo largo, como en los juegos
      else if (Math.abs(R.vx) > 0.05 && !choca(nx, R.z)) { R.x = nx; R.vz *= 0.3; }   // en una esquina: sigue por el eje que queda libre en vez de quedarse trabado
      else if (Math.abs(R.vz) > 0.05 && !choca(R.x, nz)) { R.z = nz; R.vx *= 0.3; }
      else { const pu = R.puerta && M.puertaAbierta(R.puerta) ? R.puerta : null, dd = pu ? Math.hypot(pu.x - R.x, pu.z - R.z) : 9;
        if (dd > 0.04 && dd < 1.4) { const sx = R.x + (pu.x - R.x) / dd * v * dt, sz = R.z + (pu.z - R.z) / dd * v * dt; if (!choca(sx, sz)) { R.x = sx; R.z = sz; } else R.vx = R.vz = 0; } else R.vx = R.vz = 0; }
      if (R.ruta) { R.trabado = Math.hypot(R.x - x0, R.z - z0) < vel * dt * 0.2 ? (R.trabado || 0) + dt : 0; if (R.trabado > 0.7) sinRuta(); }
      if (R.modo === 'tercera') { let d = Math.atan2(anda ? tx : R.vx, anda ? tz : R.vz) - R.rumbo; d = Math.atan2(Math.sin(d), Math.cos(d)); R.rumbo += Math.sign(d) * Math.min(Math.abs(d), Math.max(Math.abs(d) * dt * 8, dt * 2.2)); } } else R.vx = R.vz = 0;   // gira suave hacia donde quiere ir (de a poco, sin pasarse)
    if (R.modo === 'ojos') R.rumbo = C.yaw + Math.PI; empujarSillas();
    const yo = Math.max(alturaEn(R.x, R.z, R.y), sobre(R.x, R.z, R.y)); if (!R.k[' ']) R.saltado = 0; else if (!R.saltado && !R.vy && R.y - yo < 0.06) { R.vy = SALTO; R.saltado = 1; }
    if (R.vy || R.y > yo + 0.5) { R.vy -= PESO * dt; R.y += R.vy * dt; if (R.y <= yo) { R.y = yo; R.vy = 0; } }   // en el aire: sube y cae con su peso
    else { const dy = yo - R.y; if (dy > 0) R.y += Math.min(dy, Math.max(1.1, Math.min(3.2, dy * 9)) * dt); else R.y += dy * Math.min(1, dt * 11); if (Math.abs(yo - R.y) < 0.004) R.y = yo; }   // un escalón se sube en una rampa corta (0,1 a 0,2 s), no de golpe
    let g = null, piso = 0; for (const q of R.edif) { const [lx, lz] = enEdif(q, R.x, R.z), S = q.userData.suelos[0]; if (lx > S.x0 - 0.2 && lx < S.x1 + 0.2 && lz > S.z0 - 0.2 && lz < S.z1 + 0.2) { g = q; piso = Math.max(0, Math.floor((R.y + 0.9) / q.userData.altoPiso)); break; } }
    if (M.pieEn) { M.pieEn(R.x, R.y, R.z, !!g || R.modo !== 'tercera'); M.casa(R.x, R.y, R.z, R.modo !== 'tercera'); } adentro(g, piso); return v; }
  function muneco(dt, t, v) { const ve = !!R.ob && (R.modo === 'vuelo' || R.modo === 'tercera' && CA.distancia > 0.85); R.g.visible = ve; if (R.sil) R.sil.visible = R.modo === 'tercera'; R.g.position.set(R.x, R.y, R.z); R.g.rotation.y = R.rumbo; if (!ve || !R.ob) return; M.AVM().avPose(R.ob, v > 0.25 ? 'walk' : 'idle', dt * (v > 4.5 ? 2 : v > 2.4 ? 1.45 : 1), { x: R.x, y: R.z, t: t / 1000 }); R.ob.sync(); }
  // lo que queda a mano: una puerta, un equipo (a menos de 2,2 m, o el que se apunta aunque esté alto o lejos) o un lugar para poner una escalera
  let tCerca = 0; function aMano(t) { if (t - tCerca < 220) return; tCerca = t; let eq = null, md = 2.2; if (R.modo !== 'vuelo') for (const g of objs.values()) { const p = g.userData.pieza; if (!p || !g.visible || !TIPOS[p.t].equipo) continue; const d = Math.hypot((p.x || 0) - R.x, (p.z || 0) - R.z); if (d < md && Math.abs((+p.piso || 0) - R.y) < 2) { md = d; eq = p; } }
    if (!eq && M.apuntado) eq = M.apuntado(); const pu = R.modo !== 'vuelo' && M.puertaCerca ? M.puertaCerca(R.x, R.z, R.y) : null, su = R.sube = !pu && !eq && R.modo !== 'vuelo' && M.subida ? M.subida(R.x, R.z, R.y) : null, que = su ? 'Poner una escalera acá' : pu ? pu.txt || `${M.puertaAbierta(pu) ? 'Cerrar' : 'Abrir'} ${pu.porton ? 'el portón' : 'la puerta'}` : eq ? eq.nombre || TIPOS[eq.t].n : '';
    if (pu && pu.asc == null && R.ruta && !M.puertaAbierta(pu) && Math.hypot(pu.x - R.x, pu.z - R.z) < 1.4) M.alternarPuerta(pu, R.x, R.z);   // yendo a donde se hizo clic, la puerta del camino se abre sola
    if (eq === R.cerca && (pu && pu.k) === (R.puerta && R.puerta.k) && que === R.txt) { R.puerta = pu; return; } Object.assign(R, { cerca: eq, puerta: pu, txt: que }); const el = $('#musar'), bt = $('#musarb'); el.hidden = !que || motor.tactil || R.modo === 'vuelo'; if (que) el.innerHTML = `<kbd>${motor.nomTecla(motor.teclaDe('subir'))}</kbd> ${M.esc(que)}`;
    // en el celular no hay E: el mismo aviso es un botón grande abajo a la derecha, a mano del pulgar (la palanca está a la izquierda)
    bt.hidden = !que || !motor.tactil || R.modo === 'vuelo'; if (que) { const n = eq && !pu ? 'Ver ' + que : que; bt.innerHTML = `${M.svg(su ? 'escalera' : pu && pu.asc != null ? 'ascensor' : pu ? 'puerta' : 'ojo', 18)}<span>${M.esc(n)}</span>`; bt.setAttribute('aria-label', n); } }
  motor.cada.push((dt, t) => { if (!R.on || !R.g || R.pausa) return false; if (tObs && performance.now() > tObs) { tObs = 0; obstaculos(); } prepara(); const K = R.k, J = R.joy, f = (K.w || K.arrowup ? 1 : 0) - (K.s || K.arrowdown ? 1 : 0) - J.y, l = (K.d ? 1 : 0) - (K.a ? 1 : 0) + J.x, corre = K.shift || Math.hypot(J.x, J.y) > 0.92, giro = (K.arrowleft ? 1 : 0) - (K.arrowright ? 1 : 0); if (giro) C.yaw += giro * dt * 1.9; let v = 0;
    if (R.modo === 'vuelo') { motor.piso = alturaEn(R.fx, R.fz, R.fy); CA.vuela(dt, f, l, (K.e || K[' '] ? 1 : 0) - (K.q ? 1 : 0), corre); adentro(null); if (M.pieEn) { M.pieEn(0, 0, 0, true); M.casa(0, 0, 0, true); } } else { v = camina(dt, f, l, corre); motor.piso = R.y; }   // motor.piso: el que hay debajo; con él el núcleo sabe cuánto aire tiene la cámara (plano cercano y sombras)
    motor.muneco = R.modo === 'tercera' ? [R.x, R.y + 1, R.z] : null; CA.sigue(dt, t); muneco(dt, t, v); if (marca.visible) { marca.material.opacity = 0.55 + 0.35 * Math.sin(t * 0.008); marca.position.y = R.y + 0.12; } aMano(t); return true; });
  // en pausa (mientras se mira un rack en el inspector): el muñeco se queda donde estaba, escondido, y la cámara queda libre; al volver sigue desde ahí
  function pausa(on) { if (!R.on || !!R.pausa === !!on) return; R.pausa = !!on; R.k = {}; R.vx = R.vz = 0; sinRuta(); if (R.g) R.g.visible = !on && R.modo !== 'ojos'; document.body.classList.toggle('paseo-pausa', !!on); if (on && motor.mirando) motor.mira(false); CA.pausa(!!on); motor.dirty = true; }
  return { R, paseo, pausa, rehecha, irA, hasta, ver: CA.ver, vista, vuelo, obstaculos, prepara, formas, choca, alturaEn, sobre, puedeMira, ayudaTxt }; }
