/* Portada de Unity Tech · versión C «Gemelo» (vista previa, 17/12/2026).
   El motor 3D propio es la portada: se puede mover, cambiar de hora y leer en vivo (cuadros por segundo, triángulos, piezas).
   Después la cámara viaja por la misma escena, una tecnología por parada. La escena es la oficina de ejemplo de la web de Olumi
   más puertas con lector, cámaras, Wi-Fi y fibra (piezas que ya existen en el motor): escena.json, se le pasa al motor como anfitrión.
   En la compu el 3D se abre cuando la página terminó de cargar; en el teléfono, al tocar «Ver en 3D». Mientras, fotos de cada parada (img/). */
(function () {
  'use strict';
  var D = document, W = window, H = D.documentElement;
  var $ = function (s, r) { return (r || D).querySelector(s); }, $$ = function (s, r) { return [].slice.call((r || D).querySelectorAll(s)); };
  var reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  var celu = matchMedia('(max-width:860px) and (pointer:coarse)').matches, angosta = function () { return innerWidth <= 860; };
  var lento = matchMedia('(max-width:700px)').matches && (navigator.deviceMemory || 4) < 4;
  var esc = $('#esc'), f = null, caps = $$('.cap'), N = caps.length, barra = $('#barra');
  if (celu) $('#ayuda').textContent = 'Tocá «Ver en 3D» y movela con el dedo';
  var pad2 = function (n) { return (n < 10 ? '0' : '') + n; };
  var hhmmss = function () { var d = new Date(); return pad2(d.getHours()) + ':' + pad2(d.getMinutes()) + ':' + pad2(d.getSeconds()); };

  // ---- tomas de cada parada: [x, z, giro, inclinación, distancia, corrimiento en la compu] (metros de la maqueta) ----
  var Y0 = 0.62, ORB = [13, 10, Y0, 0.92, 62, 0.17];
  var TOMA = [ORB, [13, 12, Y0, 1.42, 62, 0], [9.5, 9, 0.55, 0.82, 28, 0.2], [20, 6, -0.35, 0.85, 26, 0.2], [13, 13, 0.62, 1.15, 50, 0.2], [3.5, 13, 0.6, 1.0, 17, 0.22]];
  var TOMA_M = [[13, 10, Y0, 1.0, 116], [13, 12, Y0, 1.42, 118], [9.5, 9, 0.55, 0.9, 50], [20.5, 6, -0.35, 0.9, 36], [13, 12, 0.62, 1.2, 86], [3.5, 13, 0.6, 1.05, 26]];
  // lugares que se señalan (x, y, z) y qué se ve en cada parada
  var A = {
    ap01: [[4.6, 2.7, 4.4], 'AP-01', '5 GHz'], ap02: [[14.8, 2.7, 14.2], 'AP-02', 'en línea'], rack: [[24.3, 2.3, 1.4], 'Rack · servidores', 'OK'],
    acc1: [[3.5, 2.4, 18], 'ACC-01 · entrada', 'cerrada'], acc2: [[24.45, 2.3, 8.5], 'ACC-02 · servidores', 'cerrada'], cam2: [[25.6, 3, 18.4], 'C-02', '8 MP'],
    wa: [[3.6, 0.4, 27], 'WhatsApp', 'entra'], rec: [[3, 1.7, 14], 'Recepción', 'pedido'], tec: [[14.8, 1.5, 12.4], 'Técnico', 'asignado'],
    dep: [[22, 1.2, 14], 'Depósito', 'materiales'], van: [[8.7, 1.8, 21.6], 'Camioneta', 'en camino']
  };
  var MARCAS = [['ap02', 'rack', 'acc1', 'cam2'], [], ['ap01', 'acc1', 'rack'], ['ap02', 'rack', 'acc2'], ['wa', 'rec', 'tec', 'dep', 'van'], ['rec']];
  var FLUJO = ['wa', 'rec', 'tec', 'dep', 'van'];
  var GIRVO = '#1FD1B2';

  var S = 0, act = -1, M = null, MQ = null, vivo = false, toco = false, gira = !reduce, hora = 'noche', K = null, Hu = null, raf = 0, tAnt = 0, visible = true, yawOrb = Y0;
  var FOTOS = null, cuadros = 0, tCuadros = performance.now();

  // ---- la barra y lo que aparece al entrar ----
  function barraUpd() { barra.classList.toggle('sc', scrollY > 30); }
  var AP = $$('[data-a]');
  AP.forEach(function (el) { [].forEach.call(el.children, function (c, i) { c.style.setProperty('--i', i); }); });
  if ('IntersectionObserver' in W && !reduce) {
    var io = new IntersectionObserver(function (es) { es.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add('vio'); io.unobserve(e.target); } }); }, { rootMargin: '0px 0px -8% 0px', threshold: 0.06 });
    AP.forEach(function (el) { io.observe(el); });
  } else AP.forEach(function (el) { el.classList.add('vio'); });

  if ('IntersectionObserver' in W) { var iv = new IntersectionObserver(function (es) { es.forEach(function (e) { e.target.classList.toggle('ve', e.isIntersecting); }); }); $$('.sec').forEach(function (el) { iv.observe(el); }); }
  // ---- lo nuevo: sale de novedades.json ----
  var MES = ['ene.', 'feb.', 'mar.', 'abr.', 'may.', 'jun.', 'jul.', 'ago.', 'sep.', 'oct.', 'nov.', 'dic.'];
  var escH = function (s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };
  fetch('novedades.json').then(function (r) { return r.json(); }).then(function (j) {
    var L = (j.hitos || []).slice().sort(function (a, b) { return a.fecha < b.fecha ? 1 : -1; }), ul = $('#linea'), VER = 8;
    var fe = function (s) { var p = s.split('-'); return +p[2] + ' ' + MES[+p[1] - 1] + ' ' + p[0]; };
    ul.innerHTML = L.map(function (h, i) {
      var t = h.enlace ? '<a href="' + escH(h.enlace) + '">' + escH(h.titulo) + '</a>' : escH(h.titulo);
      return '<li' + (i >= VER ? ' hidden' : '') + '><time class="mono" datetime="' + h.fecha + '">' + fe(h.fecha) + '</time><h3><span class="ar mono">' + escH(h.area) + '</span>' + t + '</h3><p>' + escH(h.texto) + '</p><span class="est mono' + (h.estado === 'listo' ? ' ok' : '') + '">' + (h.estado === 'listo' ? 'Listo' : 'En prueba') + '</span></li>';
    }).join('');
    if (L.length > VER) { var b = D.createElement('button'); b.type = 'button'; b.className = 'btn vermas'; b.textContent = 'Ver las ' + L.length + ' novedades'; ul.after(b);
      b.addEventListener('click', function () { $$('li[hidden]', ul).forEach(function (li) { li.hidden = false; }); b.remove(); }); }
    var m0 = L.length ? L[0].fecha.slice(0, 7) : '', ult = L.length ? L[L.length - 1].fecha : '';
    $('#cMes').textContent = L.filter(function (h) { return h.fecha.slice(0, 7) === m0; }).length;
    $('#cMesT').textContent = m0 ? 'en ' + MES[+m0.slice(5) - 1] : 'este mes';
    $('#cTot').textContent = L.length;
    if (ult) $('#cTot').nextElementSibling.textContent = 'desde ' + MES[+ult.slice(5, 7) - 1];
  }).catch(function () { $('#linea').innerHTML = '<li><h3>No se pudo leer la lista.</h3></li>'; });

  // ---- el viaje: por dónde va la historia según el scroll ----
  function anclas() { var z = innerHeight * 0.5; return caps.map(function (c, i) { var r = c.getBoundingClientRect(); return i ? scrollY + r.top + r.height / 2 - z : 0; }); }
  function upd() {
    var Y = anclas(), y = scrollY, i;
    if (y <= Y[0]) S = 0; else if (y >= Y[N - 1]) S = N - 1; else for (i = 0; i < N - 1; i++) if (y >= Y[i] && y < Y[i + 1]) { S = i + (y - Y[i]) / Math.max(1, Y[i + 1] - Y[i]); break; }
    var on = Math.round(S);
    esc.classList.toggle('cenital', S > 0.55 && S < 1.45);
    $('#lect').classList.toggle('fuera', S > 0.45); $('#ctrl').classList.toggle('fuera', S > 0.45);
    esc.classList.toggle('toca', vivo && S < 0.3);
    if (on !== act) { act = on; alCap(on); }
    barraUpd(); mover(); if (!vivo) ubicarFotoMarcas();
  }

  // ---- cámara ----
  function ease(x) { return x * x * (3 - 2 * x); }
  function correr(c) {   // en la compu la escena se corre al hueco de la derecha; en el teléfono, hacia arriba (abajo va el texto)
    var asp = innerWidth / innerHeight, o = { tx: c[0], tz: c[1], yaw: c[2], pitch: c[3], d: c[4] };
    if (!angosta()) { var sh = -(c[5] || 0) * 2 * c[4] * 0.3443 * asp; o.tx += Math.cos(c[2]) * sh; o.tz -= Math.sin(c[2]) * sh; }
    else { var sv = 0.16 * 2 * 0.3443 * c[4] / Math.sin(c[3]); o.tx += Math.sin(c[2]) * sv; o.tz += Math.cos(c[2]) * sv; }
    return o;
  }
  function tomaDe(i) {
    var T = (angosta() ? TOMA_M : TOMA)[i].slice();
    if (i === 0) { if (Hu) return Hu; T[2] = yawOrb; }
    return correr(T);
  }
  function cerca(a, b) { var d = b - a; return a + Math.atan2(Math.sin(d), Math.cos(d)); }
  function objetivo() {
    var i = Math.min(N - 2, Math.floor(S)), u = ease(Math.max(0, Math.min(1, S - i))), a = tomaDe(i), b = tomaDe(i + 1), o = {};
    if (u <= 0) return a;
    ['tx', 'tz', 'pitch', 'd'].forEach(function (k) { o[k] = a[k] + (b[k] - a[k]) * u; });
    o.yaw = a.yaw + (cerca(a.yaw, b.yaw) - a.yaw) * u; return o;
  }
  function mover() { if (vivo && visible && !raf) { tAnt = performance.now() - 16; raf = requestAnimationFrame(paso); } }
  function paso(t) {
    raf = 0; if (!vivo || !visible || !M) return;
    var dt = Math.min(0.1, (t - tAnt) / 1000), C = M.C, k, q = 0; tAnt = t;
    if (S < 0.02 && toco) { Hu = { tx: C.tx, tz: C.tz, yaw: C.yaw, pitch: C.pitch, d: C.d }; K = null; }   // en la portada, si la persona la movió, manda ella
    else {
      if (gira && !toco) yawOrb += dt * 0.05;
      var o = objetivo(), a = reduce ? 1 : 1 - Math.exp(-dt * 4.2);
      if (!K) K = { tx: C.tx, tz: C.tz, yaw: C.yaw, pitch: C.pitch, d: C.d };
      o.yaw = cerca(K.yaw, o.yaw);
      for (k in o) { var v = K[k] + (o[k] - K[k]) * a; q += Math.abs(o[k] - v); K[k] = v; C[k] = v; }
      M.dirty = true;
    }
    if (q > 1e-4 || S < 0.02 || gira && !toco && S < 1) raf = requestAnimationFrame(paso);
  }
  setInterval(function () { if (vivo && visible) lectura(performance.now()); }, 500);

  // ---- marcas sobre la escena (con el 3D: se proyectan con la cámara del motor; con foto: posiciones guardadas al sacarla) ----
  var capa = $('#marcas'), flu = $('#flujos'), MK = {}, v3 = null;
  Object.keys(A).forEach(function (id) {
    var e = D.createElement('div'); e.className = 'mk'; e.dataset.id = id; if (FLUJO.indexOf(id) >= 0) e.style.setProperty('--c', GIRVO);
    e.innerHTML = '<svg viewBox="0 0 30 22"><path d="M0 22L14 4H30"/></svg><i></i><b>' + A[id][1] + '<em>' + A[id][2] + '</em></b>';
    capa.appendChild(e); MK[id] = e;
  });
  flu.innerHTML = '<path class="base"/><path class="va"/>' + FLUJO.map(function () { return '<circle r="4"/>'; }).join('');
  var fB = flu.children[0], fV = flu.children[1], fC = [].slice.call(flu.querySelectorAll('circle'));
  function valor(id, txt, mal) { var e = MK[id]; if (!e) return; $('em', e).textContent = txt; e.classList.toggle('mal', !!mal); }
  function marcasOn(i) { Object.keys(MK).forEach(function (id) { MK[id].classList.toggle('on', MARCAS[i].indexOf(id) >= 0); }); flu.classList.toggle('on', i === 4); }
  function ponerMarcas(P) {   // P: id → [x, y] en píxeles de la escena
    var w = esc.clientWidth, h = esc.clientHeight, pts = [];
    var tr = act >= 0 ? $('.txt', caps[act]).getBoundingClientRect() : null, an = angosta(), tx = !an && act >= 0 && tr ? tr.right + 24 : -1, top = an ? 210 : 90, bot = an && tr ? Math.min(h * 0.6, tr.top - 12) : h - 70;
    var ya = [];   // una etiqueta que pisaría a otra no se muestra
    Object.keys(MK).forEach(function (id) { var p = P[id], e = MK[id], lw = e.lw || (e.lw = $('b', e).offsetWidth || 150), iz = p && p[0] > w - 230, x0, bx;
      if (p && (p[0] < tx || p[0] < 12 || p[0] > w - 12 || p[1] < top || p[1] > bot)) p = null;
      if (p) { x0 = iz ? p[0] - 30 - lw : p[0]; bx = [x0, p[1] - 30, x0 + lw + 30, p[1] + 6];
        if (e.classList.contains('on') && ya.some(function (o) { return bx[0] < o[2] && bx[2] > o[0] && bx[1] < o[3] && bx[3] > o[1]; })) p = null; else if (e.classList.contains('on')) ya.push(bx); }
      MK[id].classList.toggle('pos', !!p); if (!p) return; MK[id].classList.toggle('izq', iz); MK[id].style.transform = 'translate(' + (p[0] - (iz ? 30 : 0)).toFixed(1) + 'px,' + (p[1] - 22).toFixed(1) + 'px)'; });
    FLUJO.forEach(function (id, i) { var p = P[id]; if (p) pts.push(p); fC[i].style.display = p ? '' : 'none'; if (p) { fC[i].setAttribute('cx', p[0].toFixed(1)); fC[i].setAttribute('cy', p[1].toFixed(1)); } });
    var d = pts.length > 1 ? 'M' + pts.map(function (p) { return p[0].toFixed(1) + ' ' + p[1].toFixed(1); }).join('L') : '';
    flu.setAttribute('viewBox', '0 0 ' + w + ' ' + h); fB.setAttribute('d', d); fV.setAttribute('d', d);
  }
  function proyectar() {
    if (!M) return; var T = M.THREE, w = esc.clientWidth, h = esc.clientHeight, P = {}, ver = MARCAS[act < 0 ? 0 : act];
    v3 = v3 || new T.Vector3();
    Object.keys(A).forEach(function (id) { if (ver.indexOf(id) < 0) return; var p = A[id][0]; v3.set(p[0], p[1], p[2]).project(M.cam); if (v3.z < 1) P[id] = [(v3.x + 1) / 2 * w, (1 - v3.y) / 2 * h]; });
    ponerMarcas(P);
  }
  function ubicarFotoMarcas() {   // la foto está en «cover»: se pasa de la posición en la foto a la de la pantalla
    if (!FOTOS || act < 0) return; var m = angosta(), F = FOTOS[(m ? 'm' : 'c') + act]; if (!F) return;
    var w = esc.clientWidth, h = esc.clientHeight, s = Math.max(w / F.w, h / F.h), ox = (w - F.w * s) / 2, oy = (h - F.h * s) / 2, P = {};
    Object.keys(F.p).forEach(function (id) { P[id] = [ox + F.p[id][0] * F.w * s, oy + F.p[id][1] * F.h * s]; });
    ponerMarcas(P);
  }

  // ---- fotos de cada parada (mientras no hay 3D) ----
  function foto(i) {
    var im = $('.foto[data-i="' + i + '"]', esc);
    if (!im) { im = D.createElement('img'); im.className = 'foto'; im.dataset.i = i; im.alt = ''; im.decoding = 'async';
      im.src = 'img/t' + i + (angosta() ? '-m' : '') + '.webp?v=1'; $('#marcas').before(im); }
    return im;
  }
  function verFoto(i) {
    var im = foto(i), pon = function () { $$('.foto', esc).forEach(function (x) { x.classList.toggle('on', x === im); }); };
    if (im.complete) pon(); else im.addEventListener('load', pon, { once: true });
    if (i + 1 < N && D.readyState === 'complete') foto(i + 1);   // la siguiente, ya pedida (después de cargar la página)
  }

  // ---- lo que pasa en cada parada ----
  var tmr = [], reg = $('#reg');
  function luego(ms, fn) { var c = act; tmr.push(setTimeout(function () { if (act === c) fn(); }, ms)); }
  function log(cl, txt) { var d = D.createElement('div'); d.innerHTML = '<time>' + hhmmss() + '</time><span class="' + cl + '">' + txt + '</span>'; reg.appendChild(d); while (reg.children.length > 5) reg.firstChild.remove(); }
  function pieza(id, est) { if (!MQ) return; var p = MQ.E.piezas.filter(function (q) { return q.id === id; })[0]; if (p && p.estado !== est) { p.estado = est; try { MQ.rehacerId(id); } catch (e) {} } }
  function puerta(id, m) { try { MQ && MQ.vivo && MQ.vivo(Object.assign({ puerta: id }, m)); } catch (e) {} }
  function enVivo() {   // la red y la puerta, en ciclo mientras se lee esta parada (datos de ejemplo)
    log('r', 'AP-02 · sin señal · área técnica'); valor('ap02', 'sin señal', 1); pieza('ap02', 'crit');
    luego(1500, function () { log('', 'Aviso → Martín · WhatsApp + panel'); });
    luego(3000, function () { log('a', 'T-0154 · pedido abierto · urgencia alta'); });
    luego(5200, function () { log('v', 'AP-02 · en línea · 2,4 s sin servicio'); valor('ap02', 'en línea'); pieza('ap02', 'ok'); });
    luego(6800, function () { log('', 'ACC-02 · Martín · abre con tarjeta'); valor('acc2', 'abierta'); puerta('acc_srv', { ev: 'pasa', quien: 'Martín' }); puerta('acc_srv', { estado: 'abierta' }); });
    luego(9000, function () { valor('acc2', 'cerrada'); puerta('acc_srv', { estado: 'cerrada' }); });
    luego(11000, enVivo);
  }
  function alCap(i) {
    tmr.forEach(clearTimeout); tmr = []; marcasOn(i);
    if (i !== 3) { valor('ap02', 'en línea'); pieza('ap02', 'ok'); valor('acc2', 'cerrada'); }
    if (i === 3) { reg.innerHTML = ''; log('', 'Escuchando · 14 equipos · 2 puertas'); luego(reduce ? 200 : 900, enVivo); }
    if (!vivo) { verFoto(i); ubicarFotoMarcas(); }
    else proyectar();
  }

  // ---- lectura técnica: lo que mide el motor de verdad ----
  var LT = 0, tCuenta = -1e4, eFps = $('#vFps'), eTri = $('#vTri'), eDib = $('#vDib'), eRes = $('#vRes'), eMs = $('#vMs'), eCoord = $('#coord'), eEsc = $('#escala'), eEscT = $('#escalaT'), eN = $('#norte');
  function miles(n) { return n >= 1e6 ? (n / 1e6).toFixed(1).replace('.', ',') + ' M' : n >= 1e3 ? Math.round(n / 1e3) + ' k' : String(n); }
  function lectura(t) {
    if (t - LT < 500) return; var C = M.C, st = M.stats || {}, dur = (t - tCuadros) / 1000; LT = t;
    var fps = Math.round(cuadros / Math.max(0.25, dur)); cuadros = 0; tCuadros = t;
    eFps.textContent = fps ? fps : '0 · quieto';
    if (st.ms != null) eMs.textContent = String(st.ms).replace('.', ',') + ' ms';
    if (t - tCuenta > 3000) { tCuenta = t; var tri = 0, ma = 0; M.scene.traverse(function (o) { if (!o.isMesh || !o.visible || !o.geometry) return; var g = o.geometry, n = (g.index ? g.index.count : g.attributes.position ? g.attributes.position.count : 0) / 3; tri += n * (o.isInstancedMesh ? o.count : 1); ma++; });
      eTri.textContent = miles(Math.round(tri)); eDib.textContent = ma; }
    eRes.textContent = M.canvas.width + '×' + M.canvas.height;
    medidas(C);
  }
  function medidas(C) {
    eCoord.textContent = 'X ' + C.tx.toFixed(1) + ' · Z ' + C.tz.toFixed(1) + ' · Giro ' + Math.round(((C.yaw * 180 / Math.PI) % 360 + 360) % 360) + '° · Incl ' + Math.round(C.pitch * 180 / Math.PI) + '° · Dist ' + Math.round(C.d) + ' m';
    var ppm = esc.clientHeight / (2 * C.d * 0.3443), m = [5, 10, 20, 50].filter(function (x) { return x * ppm <= 150; }).pop() || 5;
    eEsc.style.width = Math.round(m * ppm) + 'px'; eEscT.textContent = m + ' m'; eN.style.transform = 'rotate(' + (C.yaw * 180 / Math.PI).toFixed(1) + 'deg)';
  }

  // ---- el motor: la escena se le pasa como anfitrión (no se toca nada de /motor/) ----
  var TIPO = { ap: 'Access point', camara: 'Cámara', rack: 'Rack', acceso: 'Puerta con lector', persona: 'Persona', mueble: 'Mueble', vehiculo: 'Vehículo', pared: 'Pared', recinto: 'Ambiente', fibra: 'Fibra óptica', galpon: 'Galpón', modulo: 'Edificio', calle: 'Calle', arbol: 'Árbol', luminaria: 'Luminaria', estacionamiento: 'Estacionamiento' };
  var EST = { ok: 'en línea', crit: 'sin señal', off: 'apagado' };
  function tocar(p) {
    var s = $('#sel'); if (!p) { s.innerHTML = 'Tocá una pieza para leerla.'; return true; }
    s.innerHTML = '<b>' + escH(p.nombre || TIPO[p.t] || p.t) + '</b>' + escH(TIPO[p.t] || p.t) + (p.x != null ? ' · x ' + (+p.x).toFixed(1) + ' z ' + (+p.z).toFixed(1) : '') + (p.estado ? ' · ' + (EST[p.estado] || p.estado) : '') + (p.modelo && p.t !== 'persona' && p.t !== 'vehiculo' ? ' · ' + escH(p.modelo) : '');
    return true;
  }
  var abierto = false;
  function abrir() {
    if (abierto) return; abierto = true; esc.classList.add('arma');
    fetch('escena.json').then(function (r) { return r.json(); }).then(function (E) {
      W.__maquetaHost = { state: { escena: E }, tema: 'oscuro', role: 'cli', paredes: 'corte', park: 'Instalaciones Demo', alTocar: tocar };
      // el iframe se crea recién ahora: uno vacío en la página demoraba el primer dibujo hasta 2 s (medido con CPU ×4)
      f = D.createElement('iframe'); f.id = 'm3d'; f.tabIndex = -1; f.title = 'Motor 3D de Unity Tech: maqueta de una empresa de ejemplo. Arrastrá para moverla.';
      f.addEventListener('load', alCargar); $('#marcas').before(f);
      f.src = '/motor/beta/index.html?app=olumi&embebida=1&tema=oscuro' + (/[?&]post=0/.test(location.search) ? '&post=0' : '');
    }).catch(function () { esc.classList.remove('arma'); });
    setTimeout(function () { if (!vivo) esc.classList.remove('arma'); }, 25000);
  }
  function alCargar() { var n = 0, tk = setInterval(function () { var q = null; try { q = f.contentWindow.__maqueta; } catch (e) {} if (q && q.motor) { clearInterval(tk); listo(q); } else if (++n > 240) clearInterval(tk); }, 250); }
  function listo(q) {
    MQ = q; M = q.motor; var w = f.contentWindow;
    try { var s = w.document.createElement('style'); s.textContent = 'body>*:not(#m3d){display:none!important}html,body{background:transparent!important}'; w.document.head.appendChild(s); } catch (e) {}
    try { q.XT && q.XT.presentar && q.XT.presentar(false); } catch (e) {}
    try { M.cada.forEach(function (g, i) { M.cada[i] = function (dt, t) { return visible ? g(dt, t) : false; }; }); } catch (e) {}   // fuera de la pantalla la gente de la maqueta no se mueve (ni gasta)
    M.despues.push(function () { cuadros++; try { proyectar(); } catch (e) {} });
    $('#vPie').textContent = q.E.piezas.length;
    try { var cp = w.document.querySelector('[data-capa="campos"]'); if (cp && cp.checked) cp.click(); } catch (e) {}   // sin los conos de las cámaras: ensucian la toma
    var c0 = objetivo(); K = c0; try { M.ir(c0, 0.001); } catch (e) {}
    // la persona toma el control en la portada: arrastrar, rueda con Ctrl o dos dedos
    var toma = function (e) { if (S < 0.3 && (e.type !== 'wheel' || e.ctrlKey || e.metaKey)) { toco = true; gira = false; $('#girar').setAttribute('aria-pressed', 'false'); mover(); } };
    w.addEventListener('pointerdown', toma, true); w.addEventListener('wheel', toma, { capture: true, passive: true });
    // antes de mostrarla pasa una vez por cada hora (sin eso, la primera vez que cambia se ve un cuadro gris)
    var hs = ['azul', 'dia', 'manana', hora], i = 0;
    (function sig() { if (i < hs.length) { try { M.ponerHora(hs[i++]); M.dirty = true; } catch (e) {} setTimeout(sig, 240); return; }
      vivo = true; esc.classList.remove('arma'); esc.classList.add('vivo'); $('#lectT').textContent = 'Motor 3D · en vivo';
      if (celu) $('#ayuda').textContent = 'Un dedo la mueve · dos dedos giran y acercan';
      alCap(act < 0 ? 0 : act); upd(); mover();
    })();
  }
  $$('[data-hora]').forEach(function (b) { b.addEventListener('click', function () { hora = b.dataset.hora; $$('[data-hora]').forEach(function (x) { x.setAttribute('aria-pressed', x === b); }); if (M) { M.ponerHora(hora); M.dirty = true; } }); });
  $$('[data-pared]').forEach(function (b) { b.addEventListener('click', function () { $$('[data-pared]').forEach(function (x) { x.setAttribute('aria-pressed', x === b); }); try { MQ && MQ.paredes(b.dataset.pared, false); } catch (e) {} }); });
  $('#girar').addEventListener('click', function () { gira = !gira; toco = false; Hu = null; if (M) yawOrb = M.C.yaw; this.setAttribute('aria-pressed', gira); mover(); });
  $('#ver3d').addEventListener('click', abrir);

  // en la compu, el 3D llega cuando la página ya cargó y el navegador está libre; en el teléfono, al tocar «Ver en 3D»
  function despues(fn) { var ya = 0, ir = function () { if (ya) return; ya = 1; var ric = W.requestIdleCallback || function (g) { setTimeout(g, 200); }; setTimeout(function () { ric(fn, { timeout: 2500 }); }, 400); };
    if (D.readyState === 'complete') ir(); else addEventListener('load', ir, { once: true }); setTimeout(ir, 6000); }
  if (!celu && !lento && !/[?&]sin3d=1/.test(location.search)) despues(abrir);
  else $('#lectT').textContent = 'Motor 3D · foto';
  // las posiciones de las marcas sobre las fotos (las anota la prueba que saca las fotos)
  fetch('img/fotos.json').then(function (r) { return r.json(); }).then(function (j) { FOTOS = j; if (!vivo) { ubicarFotoMarcas(); var c = (angosta() ? TOMA_M : TOMA)[0]; medidas({ tx: c[0], tz: c[1], yaw: c[2], pitch: c[3], d: c[4] }); } }).catch(function () {});

  if ('IntersectionObserver' in W) new IntersectionObserver(function (e) { visible = e[0].isIntersecting; if (visible) { mover(); if (M) M.dirty = true; } }).observe(esc);
  addEventListener('scroll', upd, { passive: true });
  addEventListener('resize', function () { upd(); if (vivo) proyectar(); else ubicarFotoMarcas(); });
  upd();
  W.__portadaC = { fijar: function () { if (!M) return; gira = false; yawOrb = Y0; var o = objetivo(); K = o; for (var k in o) M.C[k] = o[k]; M.dirty = true; }, get S() { return S; }, get vivo() { return vivo; }, get act() { return act; }, y: function (i) { return anclas()[i]; }, abrir: abrir, get M() { return M; }, get K() { return K; }, tomaDe: tomaDe, A: A, MARCAS: MARCAS };
})();
