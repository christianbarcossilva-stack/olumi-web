// Motor común · inspector de racks y gabinetes (3/12). Sirve para cualquier app que use el motor: entra a una pieza armada por dentro
// (rack o gabinete con userData.eqDoc) y la muestra como en un estudio: piso técnico, todo lo demás escondido, cámaras fijas, vista sólida,
// rayos X o contorno, puertas y chapas que se sacan, etiquetas con línea a cada equipo, el riel de U con la ficha del equipo, calor por consumo
// y el armado paso a paso. La app le pasa datos por host.eqVivo(cid, iid) (en vivo) y host.verDoc(cid, iid) (abrir la documentación).
import * as THREE from 'three';
import { svg } from './iconos.js?v=15';

const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const CUBO_ARISTAS = new THREE.EdgesGeometry(new THREE.BoxGeometry(1, 1, 1)), ARISTAS = new WeakMap();
const aristasDe = geo => { let e = ARISTAS.get(geo); if (!e) { e = new THREE.EdgesGeometry(geo, 28); ARISTAS.set(geo, e); } return e; };
// consumo estimado por familia cuando la app no dice cuánto (W)
const W_FAM = { sw: 30, srv: 260, ups: 70, nvr: 45, pdu: 0, ppc: 0, ppf: 0, org: 0, tapa: 0, band: 0, odf: 0 };
const wDe = q => q.info && q.info.w != null ? +q.info.w : W_FAM[q.fam] ?? 15;
const RAMPA = [[0, [47, 127, 214]], [40, [38, 178, 160]], [120, [242, 193, 78]], [320, [229, 83, 61]]];
const colorCalor = w => { let a = RAMPA[0], b = RAMPA[RAMPA.length - 1]; for (let i = 1; i < RAMPA.length; i++) if (w <= RAMPA[i][0]) { a = RAMPA[i - 1]; b = RAMPA[i]; break; } const t = b[0] === a[0] ? 1 : Math.max(0, Math.min(1, (w - a[0]) / (b[0] - a[0]))); return a[1].map((v, i) => Math.round(v + (b[1][i] - v) * t)); };
const rgb = c => `rgb(${c.join(',')})`;
// categorías con su color: etiquetas, riel y filtro («qué etiquetas prender»)
const CATS = [['red', 'Red', '#2f7fd6'], ['acceso', 'Control de acceso', '#8b5cf6'], ['energia', 'Energía', '#e09b12'], ['grab', 'Grabación y servidores', '#0ea5a4'], ['sens', 'Sensores y domótica', '#22a06b'], ['pasivo', 'Pasivos y canalización', '#8a96a3']];
const CATC = Object.fromEntries(CATS.map(c => [c[0], c[2]]));
const catDe = e => { if (e._cat) return e._cat; const f = e.fam, t = ((e.tipo || '') + ' ' + (e.nom || '')).toLowerCase();
  const k = f === 'sw' || /switch|router|gateway|\bont\b|conversor|inyector poe|access point|antena|udm|cloud gateway/.test(t) ? 'red' : ['ctrl', 'rele', 'pcb'].includes(f) || /zkteco|controladora|rel[eé]\b|inbio|cerradura|lector/.test(t) ? 'acceso'
    : ['ups', 'pdu', 'fte', 'ftedin', 'ftec'].includes(f) || /fuente|llave|térmica|disyuntor|toma|ups|regleta|bater|contactor|diferencial|medidor|piloto|guardamotor|sobretensi|tierra|telerruptor|pulsador|selector|reloj horario|portafusible|repartidor|peine/.test(t) ? 'energia'
    : ['nvr', 'srv'].includes(f) || /nvr|grabador|servidor|dvr|unvr/.test(t) ? 'grab' : /sonoff|sensor|alarma|sirena|termostato|ventilador|calefactor|luz led|sonda|tamper|comunicador/.test(t) ? 'sens' : 'pasivo'; e._cat = k; return k; };
const NOMFAM = { sw: 'Switch', ppc: 'Patchera de cobre', ppf: 'Patchera de fibra', org: 'Organizador de cables', tapa: 'Tapa ciega', band: 'Bandeja', odf: 'Bandeja de empalme', ups: 'UPS', pdu: 'Regleta', nvr: 'Grabador', srv: 'Servidor' };
const DESC = { sw: 'Reparte la red a los equipos del lugar; las bocas de cobre llegan por patch cords desde las patcheras.', ppc: 'Punto fijo donde termina el cableado horizontal: cada boca va a una toma del lugar y de acá sale un patch cord al switch.',
  ppf: 'Donde terminan los hilos de la fibra que llega; cada cupla une un hilo con su patch cord.', org: 'Ordena los patch cords: pasan por sus aros en mazo, sin colgar sobre los equipos.', ups: 'Mantiene la energía si se corta la luz y filtra la que llega.',
  pdu: 'Reparte la energía a los equipos del rack.', nvr: 'Graba las cámaras.', srv: 'Servidor del lugar.', tapa: 'Tapa un hueco del rack para que el aire frío no se escape.', band: 'Bandeja para equipos que no son de rack.', odf: 'Caja donde se empalman los hilos de la fibra.' };

export function inspector(K) {
  const { motor, objs } = K, { scene, cam, canvas } = motor; let I = null;
  const $ = s => I && I.el.querySelector(s);
  // ---------- pantalla ----------
  function armarDom() { const el = document.createElement('div'); el.className = 'minsp'; el.setAttribute('role', 'region'); el.setAttribute('aria-label', 'Inspector del rack');
    const cam6 = [['iso', 'Iso'], ['frente', 'Frente'], ['atras', 'Atrás'], ['arriba', 'Arriba'], ['costado', 'Costado'], ['equipo', 'Equipo']];
    el.innerHTML = `<svg class="ins-lin" aria-hidden="true"></svg><div class="ins-etqs" aria-hidden="true"></div>
      <header class="ins-bar ins-p"><button class="ins-ic ins-volver" data-a="cerrar" aria-label="Volver a la maqueta" title="Volver a la maqueta (Esc)">${svg('atras', 18)}</button>
        <div class="ins-tit"><b id="insNom"></b><span id="insSub"></span></div><span class="ins-pill" id="insPill"></span>

        <div class="ins-bar-d"><button class="ins-ic" data-a="deshacer" hidden aria-label="Deshacer" title="Deshacer (Ctrl+Z)">${svg('deshacer', 18)}</button><button class="ins-ic" data-a="rehacer" hidden aria-label="Rehacer" title="Rehacer (Ctrl+Shift+Z)">${svg('rehacer', 18)}</button><button class="ins-editar ins-mover" data-a="mover" aria-pressed="false" hidden title="Editar (F): arrastrá los equipos a otra U, en el 3D o en la lista">${svg('editar', 16)}<span>Editar</span></button><button class="ins-ic" data-a="conectar" aria-pressed="false" hidden aria-label="Conectar cables" title="Conectar cables (C): tocá una boca y después la otra">${svg('cable', 18)}</button><i class="ins-sep ins-sepm" hidden></i><button class="ins-ic" data-a="tema" aria-label="Claro u oscuro" title="Claro u oscuro">${svg('tema', 18)}</button><button class="ins-ic" data-a="foto" aria-label="Bajar una imagen del 3D" title="Bajar una imagen del 3D">${svg('foto', 18)}</button><button class="ins-ic ins-full" data-a="full" aria-label="Pantalla completa" title="Pantalla completa">${svg('full', 18)}</button><i class="ins-sep"></i><button class="ins-ic" data-a="paneles" aria-pressed="true" aria-label="Mostrar u ocultar los paneles" title="Paneles">${svg('panel', 18)}</button><button class="ins-ic" data-a="cerrar" aria-label="Cerrar el inspector" title="Cerrar (Esc)">${svg('cerrar', 18)}</button></div></header>
<nav class="ins-tabs" role="tablist" aria-label="Qué mirar">${[['equipos', 'Equipos'], K.host && K.host.verDoc ? ['planilla', 'Planilla'] : null, ['topologia', 'Topología'], ['cableado', 'Cableado'], ['energia', 'Energía'], K.host && K.host.eqVivo ? ['vivo', 'En vivo'] : null, K.host && K.host.revision ? ['revision', 'Revisión'] : null, ['materiales', 'Materiales'], ['ayuda', 'Ayuda']].filter(Boolean).map(([k, n]) => k === 'planilla' ? `<button data-a="doc" class="ins-tabdoc" title="Abrir la planilla de este armado encima del 3D">${n}</button>` : `<button role="tab" data-tab="${k}" aria-selected="${k === 'equipos'}">${n}</button>`).join('')}<button class="ins-mas" data-a="tabmas" aria-haspopup="menu" aria-expanded="false" hidden>Más${svg('abajo', 14)}</button></nav><div class="ins-tabmenu ins-p" role="menu" hidden></div>
      <nav class="ins-rail ins-p" aria-label="Vista rápida"><button class="ins-ic" data-a="izq" aria-label="Abrir el panel de vista" title="Abrir el panel">${svg('panel', 18)}</button><i></i>
        <button class="ins-ic" data-cam="iso" title="Cámara iso" aria-label="Cámara iso">${svg('camara3d', 18)}</button><button class="ins-ic" data-cam="frente" title="De frente" aria-label="De frente">${svg('rack', 18)}</button>
        <button class="ins-ic" data-a="modo" title="Sólido, rayos X o contorno" aria-label="Cambiar la vista">${svg('rayos', 18)}</button><button class="ins-ic" data-a="calor" aria-pressed="false" title="Calor por consumo" aria-label="Calor por consumo">${svg('calor', 18)}</button>
        <button class="ins-ic ins-railplay" data-a="armar" title="Ver el armado" aria-label="Ver el armado">${svg('play', 18)}</button></nav>
      <aside class="ins-izq ins-p" aria-label="Vista"><button class="ins-ic ins-min" data-a="izq" aria-label="Achicar el panel" title="Achicar el panel">${svg('atras', 16)}</button>
        <section class="ins-arm"><div class="ins-h"><span>Armado y cableado</span><small id="insPct">100%</small></div>
          <div class="ins-arm-f"><button class="ins-play" data-a="armar" aria-label="Ver el armado paso a paso">${svg('play', 16)}<span>Ver el armado</span></button><button class="ins-ic" data-a="armado-fin" aria-label="Dejarlo armado" title="Dejarlo armado">${svg('restaurar', 16)}</button></div>
          <input type="range" id="insT" min="0" max="1000" value="1000" aria-label="Avance del armado"></section>
        <section><div class="ins-h"><span>Cámara</span></div><div class="ins-cams">${cam6.map(([k, n]) => `<button data-cam="${k}">${n}</button>`).join('')}</div></section>
        <section><div class="ins-h"><span>Vista</span></div><div class="ins-seg" role="group" aria-label="Cómo se ve">${[['solido', 'Sólido'], ['rayos', 'Rayos X'], ['aristas', 'Contorno']].map(([k, n]) => `<button data-modo="${k}" aria-pressed="${k === 'solido'}">${svg(k, 16)}<span>${n}</span></button>`).join('')}</div></section>
        <section id="insCerr"><div class="ins-h"><span>Puertas y chapas</span></div><div class="ins-sws"></div></section>
        <section><div class="ins-h"><span>Capas</span></div><div class="ins-sws">${[['etq', 'Etiquetas', 'etiqueta'], ['cables', 'Cables', 'cable'], ['calor', 'Calor por consumo', 'calor'], ['piso', 'Piso técnico', 'capas'], ['bandeja', 'Bandeja portacables', 'cable'], ['aislar', 'Solo la sala del rack', 'rack']].map(([k, n, ic]) => `<label class="ins-sw">${svg(ic, 16)}<span>${n}</span><input type="checkbox" data-capa="${k}"><i aria-hidden="true"></i></label>`).join('')}${window.UTsonido ? `<label class="ins-sw">${svg('sonido', 16)}<span>Sonidos al editar</span><input type="checkbox" data-snd${window.UTsonido.on() ? ' checked' : ''}><i aria-hidden="true"></i></label>` : ''}</div>
          <div class="ins-h ins-h3"><span>Etiquetas que se ven</span></div><div class="ins-cats" id="insCats" role="group" aria-label="Etiquetas por tipo"></div></section></aside>
      <aside class="ins-der ins-p" aria-label="Equipos"><div class="ins-pest" data-p="equipos"><div class="ins-h"><span id="insEqT">Equipos</span><small id="insOc"></small></div><div class="ins-riel" id="insRiel" role="listbox" aria-label="Equipos"></div><div class="ins-ficha" id="insFicha"></div></div><div class="ins-pest ins-tabc" id="insTabC" hidden></div></aside>
      <div class="ins-ley ins-p" id="insLey" hidden><span>Frío</span><i></i><span>Caliente</span><small>estimado por consumo de cada equipo</small></div>
      <nav class="ins-dock ins-p" aria-label="Inspector"><button data-hoja="vista">${svg('camara3d', 18)}<span>Vista</span></button><button data-hoja="equipo">${svg('rack', 18)}<span>Equipo</span></button><button data-a="armar">${svg('play', 18)}<span>Armado</span></button></nav>`;
    document.body.appendChild(el); return el; }

  // ---------- estudio: piso técnico, sombra de contacto y luces ----------
  function lienzoPiso(oscuro) { const c = document.createElement('canvas'), n = 512; c.width = c.height = n; const x = c.getContext('2d');
    x.fillStyle = oscuro ? '#182026' : '#e9edf0'; x.fillRect(0, 0, n, n); for (let i = 0; i < 900; i++) { x.fillStyle = `rgba(${oscuro ? '255,255,255' : '0,0,0'},${0.015 + Math.random() * 0.025})`; x.fillRect(Math.random() * n, Math.random() * n, 2, 2); } x.strokeStyle = oscuro ? '#2c363e' : '#b8c1c8'; x.lineWidth = 8; x.strokeRect(0, 0, n, n);
    x.strokeStyle = oscuro ? 'rgba(255,255,255,.04)' : 'rgba(255,255,255,.9)'; x.lineWidth = 2; x.strokeRect(8, 8, n - 16, n - 16);
    const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; }
  function lienzoPerf(oscuro) { const c = document.createElement('canvas'), n = 512; c.width = c.height = n; const x = c.getContext('2d'); x.fillStyle = oscuro ? '#1d262d' : '#e3e8ec'; x.fillRect(0, 0, n, n);
    x.fillStyle = oscuro ? '#0c1014' : '#9aa6af'; for (let i = 24; i < n - 16; i += 22) for (let j = 24; j < n - 16; j += 22) { x.beginPath(); x.arc(i, j, 5.5, 0, 7); x.fill(); }
    x.strokeStyle = oscuro ? '#28323a' : '#cfd6dc'; x.lineWidth = 6; x.strokeRect(0, 0, n, n); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; }
  function lienzoSombra() { const c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d'), g = x.createRadialGradient(128, 128, 10, 128, 128, 128);
    g.addColorStop(0, 'rgba(0,0,0,.42)'); g.addColorStop(0.55, 'rgba(0,0,0,.16)'); g.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = g; x.fillRect(0, 0, 256, 256); return new THREE.CanvasTexture(c); }
  // bandeja portacables de escalera arriba del rack, con los cables que bajan por la entrada del techo
  function bandeja(B, piso, fr) { const G = new THREE.Group(), c = new THREE.Vector3(); B.getCenter(c); const top = B.max.y, techo = I.salaB ? Math.min(I.salaB.max.y - 0.15, top + 0.55) : top + 0.42, y = Math.max(top + 0.22, techo);
    G.position.set(c.x, y, c.z); G.rotation.y = Math.atan2(fr.x, fr.z); const gal = new THREE.MeshStandardMaterial({ color: '#b7bec5', roughness: 0.32, metalness: 0.85 }), L = I.salaB ? Math.min(6, Math.max(2.4, (I.salaB.max.x - I.salaB.min.x) * 0.8)) : 3.2, A = 0.3;
    const caja = (w, h, d, x, yy, z, m = gal) => { const k = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); k.position.set(x, yy, z); k.castShadow = true; G.add(k); return k; };
    for (const z of [-A / 2, A / 2]) caja(L, 0.06, 0.004, 0, 0, z - 0.1); for (let x = -L / 2 + 0.1; x < L / 2; x += 0.25) caja(0.02, 0.008, A, x, -0.026, -0.1);
    // bajada: dos rieles hasta el techo del rack
    const baja = y - top; for (const x of [-0.12, 0.12]) caja(0.02, baja, 0.006, x, -baja / 2, -0.24);
    const cols = ['#2f6fd6', '#2f6fd6', '#2f6fd6', '#9aa3ab', '#e0b320', '#2f6fd6', '#d5483f'], fin = top - y - 0.05;
    cols.forEach((col, i) => { const zz = -0.1 + (i - 3) * 0.014, xx = -0.06 + (i % 4) * 0.018, P = [new THREE.Vector3(-L / 2 + 0.05, -0.016 + (i % 2) * 0.008, zz), new THREE.Vector3(-0.3, -0.016 + (i % 2) * 0.008, zz), new THREE.Vector3(xx, -0.03, -0.2), new THREE.Vector3(xx, fin * 0.5, -0.235), new THREE.Vector3(xx, fin, -0.24)];
      const m = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(P), 48, col === '#e0b320' ? 0.0028 : 0.0034, 6), new THREE.MeshStandardMaterial({ color: col, roughness: 0.55 })); m.castShadow = true; G.add(m); });
    return G; }
  function armarEstudio() { const E = new THREE.Group(); E.name = 'estudio'; const B = I.caja, piso = I.piso, cx = (B.min.x + B.max.x) / 2, cz = (B.min.z + B.max.z) / 2, osc = motor.tema === 'oscuro';
    const T = lienzoPiso(osc); T.repeat.set(24 / 0.6, 24 / 0.6); const pl = new THREE.Mesh(new THREE.PlaneGeometry(24, 24), new THREE.MeshStandardMaterial({ map: T, roughness: 0.85, metalness: 0.05 }));
    pl.rotation.x = -Math.PI / 2; pl.position.set(cx, piso + 0.003, cz); pl.receiveShadow = true; E.add(pl); const PISO = [pl]; E.userData.piso = PISO;
    if (I.salaB) { const sw = Math.min(14, I.salaB.max.x - I.salaB.min.x), sd = Math.min(14, I.salaB.max.z - I.salaB.min.z); pl.geometry.dispose(); pl.geometry = new THREE.PlaneGeometry(sw, sd); T.repeat.set(sw / 0.6, sd / 0.6); pl.position.set((I.salaB.min.x + I.salaB.max.x) / 2, piso + 0.003, (I.salaB.min.z + I.salaB.max.z) / 2); }
    // fila de baldosas perforadas adelante del rack (el pasillo frío)
    const fr = I.frente, PT = lienzoPerf(osc), pm = new THREE.MeshStandardMaterial({ map: PT, roughness: 0.7, metalness: 0.1 });
    for (let k = -1; k <= 1; k++) { const b = new THREE.Mesh(new THREE.PlaneGeometry(0.6, 0.6), pm); b.rotation.x = -Math.PI / 2; const d = Math.max(B.max.x - B.min.x, B.max.z - B.min.z) / 2 + 0.45;
      b.position.set(cx + fr.x * d + fr.z * k * 0.6, piso + 0.004, cz + fr.z * d - fr.x * k * 0.6); b.rotation.z = Math.atan2(fr.x, fr.z); E.add(b); PISO.push(b); }
    if (I.p.t === 'rack') E.add(E.userData.bandeja = bandeja(B, piso, fr));
    const so = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: lienzoSombra(), transparent: true, depthWrite: false })); so.rotation.x = -Math.PI / 2;
    const pie = Math.min(1.3, Math.max(B.max.x - B.min.x, B.max.z - B.min.z)); so.material.opacity = 0.7; so.scale.set(pie * 1.25 + 0.3, pie * 1.25 + 0.3, 1); so.position.set(cx, piso + 0.0005, cz); E.add(so);
    // luz de estudio: una principal desde adelante y arriba y un contraluz atrás (sin sombra, para no ensuciar)
    const lf = new THREE.DirectionalLight('#ffffff', osc ? 1.2 : 1.05); lf.position.set(cx + fr.x * 4, piso + 1.4, cz + fr.z * 4); lf.target.position.set(cx, piso + 0.9, cz); E.add(lf, lf.target);   // de frente, para ver los equipos
    const lk = new THREE.DirectionalLight('#ffffff', osc ? 0.9 : 0.75); lk.position.set(cx + fr.x * 3 + fr.z * 1.5, piso + 3.2, cz + fr.z * 3 - fr.x * 1.5); lk.target.position.set(cx, piso + 1, cz); E.add(lk, lk.target);
    const lr = new THREE.DirectionalLight(osc ? '#8fd8ff' : '#dff4ff', osc ? 0.7 : 0.45); lr.position.set(cx - fr.x * 3, piso + 2.5, cz - fr.z * 3); lr.target.position.set(cx, piso + 1, cz); E.add(lr, lr.target);
    scene.add(E); return E; }

  // ---------- la pieza: medidas, equipos, chapas y cables ----------
  function atar(g) { I.g = g; const D = g.userData; I.eqs = (D.eqDoc || []).slice().sort((a, b) => (a.userData.eqDoc.u || 0) - (b.userData.eqDoc.u || 0)); I.EG = D.eqG || null; I.rackU = D.rackU || null;
    atarBase(g); I.yaw0 = Math.atan2(I.frente.x, I.frente.z);
    const aro = g.userData.aro; if (aro) aro.visible = false; I.aro = aro;   // el aro de estado de la maqueta no va en el estudio
    I.malla = []; I.cerr = []; I.cables = []; g.traverse(o => { if (o === aro) return; if (o.userData.cerr) I.cerr.push(o); if (o.isMesh) { if (o.userData.cable) I.cables.push(o); else I.malla.push(o); } });
    I.orig = new Map(); I.pos = new Map(); for (const m of I.eqs) I.pos.set(m, m.position.clone()); if (I.EG) for (const [, ge] of I.EG) I.pos.set(ge, ge.position.clone());
    I.num = new Map(I.eqs.map((m, k) => [m.userData.eqDoc.iid, k + 1]));
    if (!I.sel || !I.eqs.some(m => m.userData.eqDoc.iid === I.sel)) I.sel = I.eqs.length ? I.eqs[0].userData.eqDoc.iid : null;
    { const pm = !!(K.host && K.host.moverEq && I.rackU), b = $('.ins-mover'); if (b) b.hidden = !pm; const sp = $('.ins-sepm'); if (sp) sp.hidden = !pm; if (!pm) I.mover = false; const pc = !!(K.host && K.host.conectar && g.userData.bocas), bc = $('[data-a="conectar"]'); if (bc) bc.hidden = !pc; I.con = I.con || { on: false, A: null, keys: [] }; if (I.con.on) { if (pc) marcas(); else conectarModo(false); } }
    aplicarTodo(); riel(); ficha(); titulo(); requestAnimationFrame(acomodarTabs); }
  const doc = m => m.userData.eqDoc;
  function titulo() { const p = I.p, q = I.rackU, n = I.eqs.length, us = I.eqs.reduce((s, m) => s + (doc(m).U || 0), 0), CL = { piso: 'Rack de piso', pared: 'Rack de pared', abierto: 'Rack abierto' };
    $('#insNom').textContent = p.nombre || (p.t === 'rack' ? 'Rack' : 'Gabinete'); $('#insSub').textContent = [p.t === 'rack' ? (CL[p.clase || 'piso'] || 'Rack') + (q ? ' · ' + q.cap + 'U' : '') : 'Gabinete', n ? n + (n === 1 ? ' equipo' : ' equipos') : 'Sin equipos documentados'].join(' · ');
    const pill = $('#insPill'); pill.hidden = !q; if (q) { pill.innerHTML = `<b>${us}</b> de ${q.cap} U ocupadas`; pill.style.setProperty('--oc', Math.min(100, us / q.cap * 100) + '%'); }
    $('#insEqT').textContent = 'Equipos'; $('#insOc').textContent = q ? us + ' de ' + q.cap + ' U ocupadas' : n ? String(n) : '';
    // puertas y chapas que tiene esta pieza
    const K = new Set(I.cerr.map(o => o.userData.cerr)), L = [['puerta', 'Puerta', 'abrir'], ['lado', 'Costados', 'pared'], ['techo', 'Techo', 'capas'], ['fondo', I.p.t === 'rack' ? 'Tapa de atrás' : 'Fondo', 'rayos']].filter(([k]) => K.has(k));
    $('#insCerr').hidden = !L.length; $('#insCerr .ins-sws').innerHTML = L.map(([k, n, ic]) => `<label class="ins-sw">${svg(ic, 16)}<span>${n}</span><input type="checkbox" data-cerr="${k}"${I.ver[k] ? ' checked' : ''}><i aria-hidden="true"></i><em>${k === 'puerta' ? (I.ver.puerta ? 'Cerrada' : 'Abierta') : I.ver[k] ? 'Puesto' : 'Sacado'}</em></label>`).join('');
    for (const [k, v] of Object.entries(I.capas)) { const c = $(`[data-capa="${k}"]`); if (c) c.checked = v; } chipsCat(); if (I.tab && I.tab !== 'equipos') pestana(I.tab); }

  // ---------- cómo se ve: sólido, rayos X o contorno; chapas, cables y calor ----------
  function guardar(m) { if (!I.orig.has(m)) I.orig.set(m, m.material); }
  function restaurarMat() { for (const [m, mat] of I.orig) m.material = mat; I.orig.clear(); for (const l of I.lineas || []) { l.parent && l.parent.remove(l); } I.lineas = []; for (const m of I.malla) m.visible = true; }
  const fantasma = (op, col) => { const k = op + col; I.fm = I.fm || new Map(); if (!I.fm.has(k)) { const m = new THREE.MeshStandardMaterial({ color: col, roughness: 0.3, metalness: 0.1, transparent: true, opacity: op, depthWrite: false }); I.fm.set(k, m); } return I.fm.get(k); };
  function modo() { restaurarMat(); const M = I.modo, osc = motor.tema === 'oscuro', acc = osc ? '#3fc6ea' : '#0a7fa3', frentes = new Set(I.eqs);
    if (M === 'rayos') for (const m of I.malla) { if (frentes.has(m)) { guardar(m); m.material = [].concat(m.material).map(x => { const c = x.clone(); c.transparent = true; c.opacity = 0.62; c.depthWrite = false; return c; }); continue; }
      guardar(m); const enc = !!(m.userData.cerr || (m.parent && m.parent.userData.cerr) || (m.parent && m.parent.parent && m.parent.parent.userData.cerr)); m.material = fantasma(enc ? 0.07 : 0.2, enc ? (osc ? '#9fd8ee' : '#7f97a8') : (osc ? '#7fb6cc' : '#5d7383')); }
    if (M === 'aristas') { I.lm = I.lm || new THREE.LineBasicMaterial({ transparent: true, opacity: 0.75 }); I.lm.color.set(acc); I.lm2 = I.lm2 || new THREE.LineBasicMaterial({ transparent: true, opacity: 0.32 }); I.lm2.color.set(acc);
      for (const m of I.malla) { if (!m.parent) continue; const enc = !!(m.userData.cerr || (m.parent.userData && m.parent.userData.cerr)), l = new THREE.LineSegments(aristasDe(m.geometry), enc ? I.lm2 : I.lm); l.position.copy(m.position); l.quaternion.copy(m.quaternion); l.scale.copy(m.scale); l.userData.linea = 1; m.parent.add(l); I.lineas.push(l); m.visible = false; } }
    motor.dirty = true; }
  function cerramiento() { for (const o of I.cerr) { const k = o.userData.cerr; if (k === 'puerta') continue; if (k === 'led') { o.visible = false; continue; } if (k in I.ver) o.visible = !!I.ver[k]; }
    if (K.puerta) K.puerta(I.p, !I.ver.puerta); motor.dirty = true; }
  function capas() { const E = I.estudio && I.estudio.userData; if (E) { for (const m of E.piso || []) m.visible = I.capas.piso; if (E.bandeja) E.bandeja.visible = I.capas.bandeja; } const ver = I.capas.cables; for (const m of I.cables) m.visible = ver && m.userData._arm !== false; calor(); I.el.classList.toggle('sin-etq', !I.capas.etq); aislar(I.capas.aislar); motor.dirty = true; }
  function calor() { for (const m of I.calorM || []) m.parent && m.parent.remove(m); I.calorM = []; $('#insLey').hidden = !I.capas.calor; I.el.classList.toggle('calor-on', I.capas.calor); if (!I.capas.calor) return;
    for (const pan of I.eqs) { const q = doc(pan), w = wDe(q), c = colorCalor(w), mat = new THREE.MeshBasicMaterial({ color: rgb(c), transparent: true, opacity: 0.18 + Math.min(0.32, w / 900), depthWrite: false, blending: THREE.AdditiveBlending });
      const par = I.EG && I.EG.get(q.iid), m = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), mat); if (par) { const b = cajaLocal(par); m.position.copy(b.c); m.scale.copy(b.s).multiplyScalar(1.03); par.parent.add(m); } else { m.position.copy(pan.position); m.quaternion.copy(pan.quaternion); m.scale.copy(pan.scale).multiplyScalar(1.06); pan.parent.add(m); }
      m.userData.calor = 1; I.calorM.push(m); } }
  // caja del equipo en el sistema del rack (las cajas de la familia CUBO: panel y cuerpo)
  function cajaLocal(ge) { const b = new THREE.Box3(); for (const m of ge.children) if (m.isMesh && m.geometry.type === 'BoxGeometry') { const h = m.scale.clone().multiplyScalar(0.5); b.expandByPoint(m.position.clone().sub(h)); b.expandByPoint(m.position.clone().add(h)); }
    const c = new THREE.Vector3(), s = new THREE.Vector3(); b.getCenter(c); b.getSize(s); c.add(ge.position); return { c, s }; }
  // la bruma y el cielo los maneja el clima en cada cuadro: mientras está aislado se los pisa (y al salir vuelven solos)
  function sinBruma() { const f = scene.fog; if (!f || !I.capas.aislar) return; if (!I.fogV) I.fogV = 'near' in f ? [f.near, f.far] : [f.density]; if ('near' in f) { f.near = 400; f.far = 900; } else f.density = 0; if (I.bgEst && scene.background !== I.bgEst) scene.background = I.bgEst; }
  function conBruma() { const f = scene.fog; if (f && I.fogV) { if ('near' in f) { f.near = I.fogV[0]; f.far = I.fogV[1]; } else f.density = I.fogV[0]; } I.fogV = null; I.bgEst = null; scene.background = I.bg0; }
  // lo que está alrededor del rack en la maqueta (la sala donde está instalado) se queda; lo demás se esconde. La caja de la sala se usa para el piso y la bandeja
  const bb = new THREE.Box3(), sz3 = new THREE.Vector3(), AYUDA = new Set(['accesos', 'conexiones', 'campo', 'cesped', 'arboleda', 'transito']);
  // El de pared va solo, con el fondo del estudio: la sala, con las paredes bajadas y sin lo que tapa, quedaba en pedazos. Los lotes (lotes.js) y afuera (afuera.js: un rack sin documentar) dibujan lo que está quieto, este rack incluido, y se arreglan solos con lo que se esconde: apagarlos lo hacía desaparecer en los lugares grandes
  function enSala(s) { if (s.name === 'lotes' || s.name === 'afuera') return true; if (I.alto || AYUDA.has(s.name)) return false; if (I.decide.has(s)) return I.decide.get(s); bb.setFromObject(s); bb.getSize(sz3); const B = I.caja.clone().expandByVector(new THREE.Vector3(3.2, 0, 3.2)); B.min.y = I.piso - 0.4; B.max.y = I.piso + 3.6;
    const si = (!K.esSala || K.esSala(s)) && !bb.isEmpty() && bb.intersectsBox(B) && Math.max(sz3.x, sz3.z) < 45 && sz3.y < 14 && bb.min.y < I.piso + 2.6; I.decide.set(s, si); if (si) { I.salaB = I.salaB || I.caja.clone(); if (sz3.y > 1.6) I.salaB.union(bb); } return si; }
  function repasar() { let n = I.g; while (n && n.parent) { for (const s of n.parent.children) if (s !== n && s !== I.estudio && s.visible && !s.isLight && !s.isCamera && !enSala(s)) { s.visible = false; I.ocultos.push(s); } if (n.parent === scene) break; n = n.parent; } }
  function aislar(on) { for (const o of I.ocultos || []) o.visible = true; I.ocultos = []; I.decide = new Map(); if (!on) { conBruma(); return; }
    repasar();
    I.bgEst = new THREE.Color(motor.tema === 'oscuro' ? '#0d1317' : '#e2e8ec'); scene.background = I.bgEst; sinBruma(); I.estudio.visible = true; }
  function marco() { if (I.marco) { I.marco.parent && I.marco.parent.remove(I.marco); I.marco = null; } const pan = I.eqs.find(m => doc(m).iid === I.sel); if (!pan) return;
    const mat = new THREE.LineBasicMaterial({ color: motor.tema === 'oscuro' ? '#3fc6ea' : '#0a7fa3', transparent: true, opacity: 0.95, depthTest: false }), l = new THREE.LineSegments(CUBO_ARISTAS, mat); l.renderOrder = 10;
    const ge = I.EG && I.EG.get(doc(pan).iid); if (ge) { const b = cajaLocal(ge), sg = doc(pan).sgn || 1, fz = b.c.z + sg * b.s.z / 2; l.position.set(b.c.x, b.c.y, fz - sg * 0.02); l.scale.set(b.s.x + 0.012, b.s.y + 0.006, 0.05); ge.parent.add(l); } else { l.position.copy(pan.position); l.quaternion.copy(pan.quaternion); l.scale.copy(pan.scale).multiplyScalar(1.05); pan.parent.add(l); }
    I.marco = l; motor.dirty = true; }
  function aplicarTodo() { modo(); cerramiento(); capas(); marco(); armadoEn(I.t); }

  // ---------- armado paso a paso: los equipos entran de abajo para arriba y después se tiran los cables ----------
  function armadoEn(t) { I.t = t; const L = I.eqs.slice().sort((a, b) => (doc(b).u || 0) - (doc(a).u || 0)), N = Math.max(1, L.length), ease = x => 1 - Math.pow(1 - x, 3);
    L.forEach((pan, k) => { const q = doc(pan), s0 = (k / N) * 0.68, k1 = Math.max(0, Math.min(1, (t - s0) / Math.max(0.06, 0.68 / N * 2.2))), ge = I.EG && I.EG.get(q.iid), o = ge || pan, base = I.pos.get(o) || new THREE.Vector3();
      o.visible = k1 > 0; o.position.copy(base); if (k1 < 1) o.position.z += (q.sgn || 1) * (1 - ease(k1)) * 0.55;
      const S = I.armS || (I.armS = new Set()); if (k1 < 1) S.delete(q.iid); else if (!S.has(q.iid)) { S.add(q.iid); if (I.anim) snd('equipo', (q.U || 1) > 2 ? 0.8 : 0.95 + (k % 3) * 0.06); } });
    const C = I.cables, nC = C.length; C.forEach((m, i) => { const on = t >= 0.7 + 0.3 * (i / Math.max(1, nC)); if (on && !m.userData._arm && I.anim && i % 2 === 0) snd('cable'); m.userData._arm = on; m.visible = on && I.capas.cables; });
    if (I.marco) I.marco.visible = t >= 0.999; for (const m of I.calorM || []) m.visible = t >= 0.999;
    const r = $('#insT'); if (r && document.activeElement !== r) r.value = Math.round(t * 1000); $('#insPct').textContent = Math.round(t * 100) + '%'; motor.dirty = true; }
  function armar() { if (I.anim) { I.anim = null; botonArmar(); return; } const dur = Math.min(16, Math.max(5, I.eqs.length * 0.55 + 3)); I.anim = { t0: performance.now(), de: I.t >= 0.999 ? 0 : I.t, dur }; if (I.anim.de === 0) armadoEn(0); camara('iso'); botonArmar(); }
  function botonArmar() { const on = !!I.anim; for (const b of I.el.querySelectorAll('[data-a="armar"]')) { b.innerHTML = b.closest('.ins-rail') ? svg(on ? 'pausa' : 'play', 18) : b.classList.contains('ins-play') ? `${svg(on ? 'pausa' : 'play', 16)}<span>${on ? 'Pausar' : 'Ver el armado'}</span>` : `${svg(on ? 'pausa' : 'play', 18)}<span>${on ? 'Pausa' : 'Armado'}</span>`; b.setAttribute('aria-pressed', on); } }

  // ---------- cámara ----------
  function vistaLibre() { const W = innerWidth, H = innerHeight, chico = W < 760 || !I.paneles, bar = I.el.querySelector('.ins-bar').getBoundingClientRect(), dock = W < 760 ? I.el.querySelector('.ins-dock').getBoundingClientRect() : null, arriba = W < 760 ? Math.max(bar.bottom, I.el.querySelector('.ins-tabs').getBoundingClientRect().bottom) : bar.bottom, abajo = dock ? H - dock.top : 0; if (chico) return { izq: 0, der: W, arriba, abajo }; const a = $(I.izqMin ? '.ins-rail' : '.ins-izq').getBoundingClientRect(), b = $('.ins-der').getBoundingClientRect(); return { izq: a.right, der: b.left, arriba, abajo }; }
  function corrimiento() { const W = innerWidth, H = innerHeight, v = vistaLibre(), s = Math.round((v.izq - (W - v.der)) / 2), y = Math.round((v.arriba - v.abajo) / 2); if (s || y) cam.setViewOffset(W, H, -s, -y, W, H); else cam.clearViewOffset(); cam.updateProjectionMatrix(); motor.dirty = true; }
  function camara(k) { const B = I.caja, c = new THREE.Vector3(); B.getCenter(c); const s = new THREE.Vector3(); B.getSize(s); const tg = Math.tan(cam.fov * Math.PI / 360), v = vistaLibre(), libreH = Math.max(200, innerHeight - v.arriba - v.abajo - 16), kH = innerHeight / libreH, asp = Math.max(0.35, (v.der - v.izq) / innerHeight);
    const ancho = Math.min(Math.max(s.x, s.z), Math.max(0.7, s.y * 0.75)), fit = Math.max(s.y / 2 / tg * kH, ancho / 2 / (tg * asp)) * (I.alto ? 1.6 : 1.1); let o;
    if (k === 'equipo') { const pan = I.eqs.find(m => doc(m).iid === I.sel); if (pan) { const p = pan.getWorldPosition(new THREE.Vector3()), at = (doc(pan).sgn || 1) < 0; o = { tx: p.x, ty: p.y, tz: p.z, yaw: I.yaw0 + (at ? Math.PI : 0) + 0.32, pitch: 0.16, d: Math.max(0.55, 0.62 / (tg * asp) * 1.1) }; } else k = 'iso'; }
    const Y = { iso: [0.46, 0.26, 1.05], frente: [0, 0.05, 1], atras: [Math.PI, 0.05, 1], arriba: [0.001, 1.38, 0.95], costado: [Math.PI / 2, 0.08, 1] }[k];
    if (!o) o = { tx: c.x, ty: c.y, tz: c.z, yaw: I.yaw0 + Y[0], pitch: Y[1], d: fit * Y[2] * (innerWidth < 760 ? 1.15 : 1) };
    const sacar = { atras: 'fondo', costado: 'lado' }[k]; // mirando de atrás o de costado se saca esa tapa (se vuelve a poner en Capas)
    if (sacar && I.cerr.some(m => m.userData.cerr === sacar) && I.ver[sacar] !== false) { I.ver[sacar] = false; const ch = I.el.querySelector(`[data-cerr="${sacar}"]`); if (ch) { ch.checked = false; const em = ch.parentElement.querySelector('em'); if (em) em.textContent = 'Sacado'; } cerramiento(); }
    motor.C.min = Math.min(motor.C.min, 0.3); motor.ir(o, 0.9); I.cam = k; for (const b of I.el.querySelectorAll('[data-cam]')) b.setAttribute('aria-pressed', b.dataset.cam === k); }

  // ---------- riel de U y ficha ----------
  const uAb = u => I && I.rackU ? I.rackU.cap - u + 1 : u;   // en pantalla: 42 arriba, 01 abajo (el dato sigue contando desde arriba)
  const uTx = (u, n = 1) => 'U' + (n > 1 ? uAb(u + n - 1) + '–' + uAb(u) : uAb(u));
  function riel() { const R = $('#insRiel'), q = I.rackU; if (!I.eqs.length) { R.innerHTML = '<p class="ins-vacio">Este armado no tiene equipos documentados todavía.</p>'; return; }
    if (q) { const fil = []; const occ = new Map(); for (const m of I.eqs) { const d = doc(m); for (let u = d.u; u < d.u + (d.U || 1); u++) { const L = occ.get(u) || []; L.push(m); occ.set(u, L); } }
      for (let u = 1; u <= q.cap;) { const L = occ.get(u); if (!L) { let n = 0; while (u + n <= q.cap && !occ.get(u + n)) n++; fil.push(`<div class="ins-u libre" data-u="${u}" style="--n:${n}"><span>${uTx(u, n)}</span><em>${n} U ${n === 1 ? 'libre' : 'libres'}</em></div>`); u += n; continue; }
        const m = L[0], d = doc(m), n = d.U || 1; fil.push(L.map(x => { const e = doc(x), w = wDe(e); return `<button class="ins-u" role="option" data-eq="${esc(e.iid)}" data-u="${e.u}" aria-selected="${e.iid === I.sel}" style="--n:${n};--cal:${rgb(colorCalor(w))};--cat:${CATC[catDe(e)]}"><span>${uTx(e.u, n)}</span><b>${esc(e.nom)}</b><i class="f-${esc(e.fam || 'x')}"></i>${(e.sgn || 1) < 0 ? '<small>atrás</small>' : ''}</button>`; }).join('')); u += n; }
      R.innerHTML = fil.join(''); }
    else R.innerHTML = I.eqs.map((m, k) => { const e = doc(m); return `<button class="ins-u" role="option" data-eq="${esc(e.iid)}" aria-selected="${e.iid === I.sel}" style="--n:1;--cal:${rgb(colorCalor(wDe(e)))};--cat:${CATC[catDe(e)]}"><span>${k + 1}</span><b>${esc(e.nom)}</b><i class="f-${esc(e.fam || 'x')}"></i></button>`; }).join('');
    const s = R.querySelector('[aria-selected="true"]'); if (s) s.scrollIntoView({ block: 'nearest' }); }
  function ficha() { const F = $('#insFicha'), pan = I.eqs.find(m => doc(m).iid === I.sel); if (!pan) { F.innerHTML = ''; return; } const e = doc(pan), inf = e.info || {}, w = wDe(e);
    const mod = [e.marca, e.modelo].filter(Boolean).join(' ') || (e.tipo !== e.nom ? e.tipo : ''), desc = inf.desc || DESC[e.fam] || '', T = [];
    if (inf.bocas) T.push(['Bocas en uso', `${inf.usadas || 0}<small> / ${inf.bocas}</small>`, inf.bocas ? Math.round((inf.usadas || 0) / inf.bocas * 100) : null]);
    if (inf.poe) T.push(['PoE', `${inf.poe}<small> bocas${inf.poeW ? ' · ' + inf.poeW + ' W' : ''}</small>`]);
    if (w > 0) T.push(['Consumo', `~${Math.round(w)}<small> W</small>`, null, rgb(colorCalor(w))]); if (inf.ip) T.push(['IP de gestión', `<span class="ins-mono">${esc(inf.ip)}</span>`]);
    if (e.u) T.push(['Lugar', `${uTx(e.u, e.U || 1)}<small>${(e.sgn || 1) < 0 ? ' · atrás' : ''}</small>`]); else if (e.medida) T.push(['Medida', `<small>${esc(e.medida)}</small>`]);
    F.innerHTML = `<div class="ins-fcab" style="--cat:${CATC[catDe(e)]}"><span class="ins-badge">${e.u ? 'U' + uAb(e.u + (e.U || 1) - 1) : I.num.get(e.iid) || '·'}</span><div><b>${esc(e.nom)}</b><span>${esc(mod || NOMFAM[e.fam] || e.tipo || '')}</span><em class="ins-catchip"><i></i>${(CATS.find(c => c[0] === catDe(e)) || [])[1] || ''}</em></div></div>
      ${e.mal ? `<p class="ins-mal">${esc(e.mal)}</p>` : ''}${desc ? `<p class="ins-desc">${esc(desc)}</p>` : ''}
      <div class="ins-h ins-h2"><span>Datos</span><small id="insFuente">Documentado</small></div><div class="ins-tiles">${T.map(([k, v, pc, col]) => `<div class="ins-tile"${col ? ` style="--cal:${col}"` : ''}><span>${k}</span><b>${v}</b>${pc != null ? `<i style="--pc:${pc}%"></i>` : ''}</div>`).join('')}</div><div class="ins-vivo" id="insVivo"></div>
      ${e.u && I.rackU && K.host && K.host.moverEq ? `<div class="ins-acc ins-mov"><button class="ins-b" data-a="subir" aria-label="Subir una U">${svg('subir', 16)}Subir</button><button class="ins-b" data-a="bajar" aria-label="Bajar una U">${svg('abajo', 16)}Bajar</button></div>` : ''}<div class="ins-acc"><button class="ins-b" data-cam="equipo">${svg('enfocar', 16)}Acercar</button>${K.host && K.host.verDoc ? `<button class="ins-b pri" data-a="doc">${svg('doc', 16)}Documentación</button>` : ''}</div>`;
    vivo(e); }
  async function vivo(e) { const H = K.host; if (!H || !H.eqVivo) return; let v = null; try { v = await H.eqVivo(e.cid, e.iid); } catch (er) { v = null; } if (!I || I.sel !== e.iid) return; const el = $('#insVivo'), fu = $('#insFuente'); if (!el) return;
    if (!v) { el.innerHTML = ''; return; } if (fu) { fu.textContent = v.ok ? 'En vivo · ' + (v.hace || 'recién') : 'Sin lectura en vivo'; fu.className = v.ok ? 'ok' : ''; }
    const T = []; if (v.arriba != null) T.push(['Enlaces arriba', `${v.arriba}<small> / ${v.total}</small>`, v.total ? Math.round(v.arriba / v.total * 100) : null]);
    if (v.entra != null) T.push(['Tráfico', `<small>↓</small> ${esc(v.entra)} <small>↑</small> ${esc(v.sale)}`]); if (v.poeOn != null) T.push(['Dando PoE', `${v.poeOn}<small> bocas</small>`]); if (v.errores) T.push(['Errores', `<span class="t-warn">${v.errores}</span>`]);
    el.innerHTML = v.ok && T.length ? `<div class="ins-tiles vivo">${T.map(([k, val, pc]) => `<div class="ins-tile"><span>${k}</span><b>${val}</b>${pc != null ? `<i style="--pc:${pc}%"></i>` : ''}</div>`).join('')}</div>` : v.msg ? `<p class="ins-desc">${esc(v.msg)}</p>` : ''; }
  function elegir(iid, mover) { if (!iid) return; I.sel = iid; for (const b of I.el.querySelectorAll('.ins-u[data-eq]')) b.setAttribute('aria-selected', b.dataset.eq === iid); const s = I.el.querySelector(`.ins-u[aria-selected="true"]`); if (s) s.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    ficha(); marco(); if (mover) camara('equipo'); if (innerWidth < 760 && I.hoja !== 'equipo') hoja('equipo'); motor.dirty = true; }

  // ---------- filtro de etiquetas por tipo (puntos de color) ----------
  function chipsCat() { const n = {}; for (const m of I.eqs) { const k = catDe(doc(m)); n[k] = (n[k] || 0) + 1; }
    $('#insCats').innerHTML = CATS.filter(c => n[c[0]]).map(([k, t, col]) => `<button data-cat="${k}" aria-pressed="${!I.sinCat.has(k)}" style="--c:${col}"><i></i><span>${t}</span><b>${n[k]}</b></button>`).join(''); }

  // ---------- pestañas de arriba: equipos, cableado, energía y materiales ----------
  const nomEq = iid => { const m = I.eqs.find(x => doc(x).iid === iid); return m ? doc(m).nom : iid; }, boca = pid => pid ? String(pid).replace(/^[a-z]+/i, '').replace('.', '·') : '';
  function pestana(k) { I.tab = k; for (const b of I.el.querySelectorAll('[data-tab]')) b.setAttribute('aria-selected', b.dataset.tab === k); const P = $('[data-p="equipos"]'), T = $('#insTabC'); P.hidden = k !== 'equipos'; T.hidden = k === 'equipos';
    resaltar(null); if (k === 'energia' && !I.capas.calor) { I.calorPor = true; I.capas.calor = true; capas(); } else if (k !== 'energia' && I.calorPor) { I.calorPor = false; I.capas.calor = false; capas(); }
    const c = I.el.querySelector('[data-capa="calor"]'); if (c) c.checked = I.capas.calor; I.etqK = ''; if (k === 'cableado') cableado(); if (k === 'energia') energia(); if (k === 'materiales') materiales(); if (k === 'topologia') topologia(); if (k === 'vivo') enVivo(); if (k === 'revision') revision(); if (k === 'ayuda') ayuda(); I.el.classList.toggle('der-ancho', k === 'topologia'); setTimeout(() => { corrimiento(); I.etqK = ''; motor.dirty = true; }, 290); if (innerWidth < 760 && I.hoja !== 'equipo') hoja('equipo'); motor.dirty = true; }
  function cablesDoc() { return (I.g && I.g.userData.docCables) || []; }
  function cableado() { const L = cablesDoc(), G = [['pc', 'Patch cords', c => c.b && c.b[1] && !c.fo && !c.pw], ['fo', 'Fibra', c => c.fo], ['pw', 'Energía', c => c.pw], ['sale', 'Salen del armado', c => c.sale]];
    $('#insTabC').innerHTML = `<div class="ins-h"><span>Cableado</span><small>${L.length} ${L.length === 1 ? 'cable' : 'cables'}</small></div><p class="ins-desc ins-ayuda">Tocá un cable para verlo solo en el 3D.</p>` + (L.length ? G.map(([k, t, f]) => { const R = L.filter(f); if (!R.length) return '';
      return `<div class="ins-grupo"><div class="ins-h ins-h2"><span>${t}</span><small>${R.length}</small></div>${R.map(c => `<button class="ins-fila" data-cable="${c._i}" aria-pressed="${I.cableSel === c._i}"><i class="ins-sw2" style="background:${esc(c.col || '#888')}"></i><span><b>${esc(nomEq(c.a[0]))}</b>${boca(c.a[1]) ? ' · ' + esc(boca(c.a[1])) : ''}</span><em>${c.b ? '→' : '↓'}</em><span>${c.b ? `<b>${esc(nomEq(c.b[0]))}</b>${boca(c.b[1]) ? ' · ' + esc(boca(c.b[1])) : ''}` : 'Sale del armado'}</span></button>`).join('')}</div>`; }).join('') : '<p class="ins-vacio">Este armado no tiene cables documentados.</p>'); }
  function resaltar(i) { I.cableSel = i; for (const [m, mat] of I.cabOrig || []) m.material = mat; I.cabOrig = new Map(); if (i == null) { motor.dirty = true; return; }
    I.cabGhost = I.cabGhost || new THREE.MeshStandardMaterial({ color: '#9aa6b0', transparent: true, opacity: 0.12, depthWrite: false });
    for (const m of I.cables) { I.cabOrig.set(m, m.material); if (m.userData.cableI === i) { const c = [].concat(m.material)[0].clone(); c.emissive = c.color.clone(); c.emissiveIntensity = 0.55; m.material = c; } else m.material = I.cabGhost; } motor.dirty = true; }
  function energia() { const L = I.eqs.map(m => doc(m)).map(e => ({ e, w: wDe(e) })).filter(q => q.w > 0).sort((a, b) => b.w - a.w), tot = L.reduce((t, q) => t + q.w, 0), max = Math.max(1, ...L.map(q => q.w));
    const ups = I.eqs.map(m => doc(m)).find(e => /ups/i.test((e.tipo || '') + ' ' + (e.nom || ''))), kva = ups && /([\d.,]+)\s*kVA/i.exec((ups.nom || '') + ' ' + (ups.tipo || '') + ' ' + (ups.modelo || '')), cap = kva ? parseFloat(kva[1].replace(',', '.')) * 1000 * 0.9 : 0;
    $('#insTabC').innerHTML = `<div class="ins-h"><span>Energía</span><small>estimada</small></div><div class="ins-tiles"><div class="ins-tile" style="--cal:${rgb(colorCalor(tot / Math.max(1, L.length)))}"><span>Consumo total</span><b>~${Math.round(tot)}<small> W</small></b></div>
      ${cap ? `<div class="ins-tile"><span>Carga de la UPS</span><b>${Math.round(tot / cap * 100)}<small> %</small></b><i style="--pc:${Math.min(100, Math.round(tot / cap * 100))}%"></i></div>` : `<div class="ins-tile"><span>Equipos que consumen</span><b>${L.length}</b></div>`}</div>
      <p class="ins-desc ins-ayuda">Estimado por tipo de equipo y por el PoE que reparte; no es una medición. El 3D muestra el calor.</p>
      <div class="ins-barras">${L.map(q => `<button class="ins-barra" data-eq="${esc(q.e.iid)}" style="--w:${Math.max(4, q.w / max * 100)}%;--cal:${rgb(colorCalor(q.w))}"><span>${esc(q.e.nom)}</span><b>~${Math.round(q.w)} W</b><i></i></button>`).join('')}</div>`; }
  function materiales() { const M = new Map(); for (const m of I.eqs) { const e = doc(m), k = [e.marca, e.modelo].filter(Boolean).join(' ') || e.tipo || e.nom; const q = M.get(k) || { n: 0, cat: catDe(e) }; q.n++; M.set(k, q); }
    const C = cablesDoc(), pc = C.filter(c => c.b && c.b[1] && !c.fo && !c.pw).length, fo = C.filter(c => c.fo).length, pw = C.filter(c => c.pw).length, us = I.rackU ? I.eqs.reduce((t, m) => t + (doc(m).U || 0), 0) : 0;
    const filas = [...M].sort((a, b) => CATS.findIndex(c => c[0] === a[1].cat) - CATS.findIndex(c => c[0] === b[1].cat) || a[0].localeCompare(b[0]));
    I.lista = [I.p.nombre || 'Armado', ...filas.map(([k, q]) => q.n + ' × ' + k), pc ? pc + ' × patch cord' : '', fo ? fo + ' × patch cord de fibra' : '', pw ? pw + ' × cable de energía' : ''].filter(Boolean).join('\n');
    $('#insTabC').innerHTML = `<div class="ins-h"><span>Materiales</span><small>${I.eqs.length} equipos${us ? ' · ' + us + ' U' : ''}</small></div><div class="ins-mat">${filas.map(([k, q]) => `<div class="ins-matf" style="--cat:${CATC[q.cat]}"><i></i><span>${esc(k)}</span><b>${q.n}</b></div>`).join('')}
      ${pc ? `<div class="ins-matf" style="--cat:#2f7fd6"><i></i><span>Patch cords de cobre</span><b>${pc}</b></div>` : ''}${fo ? `<div class="ins-matf" style="--cat:#2E9E5B"><i></i><span>Patch cords de fibra</span><b>${fo}</b></div>` : ''}${pw ? `<div class="ins-matf" style="--cat:#e09b12"><i></i><span>Cables de energía</span><b>${pw}</b></div>` : ''}</div>
      <div class="ins-acc"><button class="ins-b pri" data-a="copiar">${svg('duplicar', 16)}Copiar la lista</button></div>`; }
  // topología: los equipos del armado y cómo se conectan (las líneas suman los cables entre dos equipos)
  function topologia() { const L = I.eqs.map(m => doc(m)), C = cablesDoc(), par = new Map(), usa = new Set();
    for (const c of C) { if (!c.b || !c.b[0] || c.b[0] === c.a[0]) continue; const k = [c.a[0], c.b[0]].sort().join('~'), q = par.get(k) || { a: c.a[0], b: c.b[0], n: 0, fo: 0, pw: 0, col: c.col }; q.n++; if (c.fo) q.fo++; if (c.pw) q.pw++; par.set(k, q); usa.add(c.a[0]); usa.add(c.b[0]); }
    const N = L.filter(e => usa.has(e.iid)), sale = C.filter(c => c.sale).length; if (!N.length) { $('#insTabC').innerHTML = '<div class="ins-h"><span>Topología</span></div><p class="ins-vacio">Todavía no hay cables entre los equipos de este armado.</p>'; return; }
    const ORD = ['pasivo', 'red', 'grab', 'acceso', 'sens', 'energia'], col = {}; for (const e of N) { const k = catDe(e), i = ORD.indexOf(k); (col[i] = col[i] || []).push(e); } const cols = Object.keys(col).map(Number).sort((a, b) => a - b);
    const W = 520, Hh = Math.max(260, Math.max(...cols.map(i => col[i].length)) * 54 + 30), P = {}; cols.forEach((ci, j) => { const lst = col[ci].sort((a, b) => (a.u || 0) - (b.u || 0)); lst.forEach((e, k) => { P[e.iid] = { x: 70 + j * ((W - 140) / Math.max(1, cols.length - 1)), y: (Hh / (lst.length + 1)) * (k + 1), e }; }); });
    const ls = [...par.values()].filter(q => P[q.a] && P[q.b]).map(q => { const a = P[q.a], b = P[q.b], mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2, cl = q.pw ? '#e09b12' : q.fo ? '#2E9E5B' : '#2f7fd6';
      return `<path d="M${a.x} ${a.y}C${mx} ${a.y} ${mx} ${b.y} ${b.x} ${b.y}" stroke="${cl}" stroke-width="${Math.min(6, 1.4 + q.n * 0.35)}" fill="none" opacity=".7"/>${q.n > 1 ? `<text x="${mx}" y="${my - 5}" class="ins-tn">×${q.n}</text>` : ''}`; }).join('');
    const ns = Object.values(P).map(({ x, y, e }) => `<g class="ins-tnodo${e.iid === I.sel ? ' sel' : ''}" data-eq="${esc(e.iid)}" style="--cat:${CATC[catDe(e)]}" tabindex="0" role="button" aria-label="${esc(e.nom)}"><rect x="${x - 58}" y="${y - 17}" width="116" height="34" rx="10"/><circle cx="${x - 44}" cy="${y}" r="5"/><text x="${x - 34}" y="${y + 4}">${esc(e.nom.length > 14 ? e.nom.slice(0, 13) + '…' : e.nom)}</text></g>`).join('');
    $('#insTabC').innerHTML = `<div class="ins-h"><span>Topología</span><small>${N.length} equipos · ${[...par.values()].reduce((t, q) => t + q.n, 0)} cables${sale ? ' · ' + sale + ' salen' : ''}</small></div><p class="ins-desc ins-ayuda">De izquierda a derecha: pasivos, red, grabación, acceso, sensores y energía. El grosor de la línea es la cantidad de cables.</p>
      <div class="ins-topo"><svg viewBox="0 0 ${W} ${Hh}" role="img" aria-label="Topología del armado">${ls}${ns}</svg></div><div class="ins-ley2"><span><i style="--c:#2f7fd6"></i>Cobre</span><span><i style="--c:#2E9E5B"></i>Fibra</span><span><i style="--c:#e09b12"></i>Energía</span></div>`; }
  async function enVivo() { const T = $('#insTabC'), L = I.eqs.map(m => doc(m)); T.innerHTML = '<div class="ins-h"><span>En vivo</span><small>leyendo…</small></div>';
    const R = await Promise.all(L.map(async e => { let v = null; try { v = await K.host.eqVivo(e.cid, e.iid); } catch (er) {} return { e, v }; })); if (!I || I.tab !== 'vivo') return;
    const con = R.filter(q => q.v), ok = con.filter(q => q.v.ok).length;
    T.innerHTML = `<div class="ins-h"><span>En vivo</span><small>${con.length ? ok + ' de ' + con.length + ' responden' : 'sin equipos leídos'}</small></div>${con.length ? '' : '<p class="ins-desc ins-ayuda">Ningún equipo de este armado está unido a lo que lee el integrador. Se une poniéndole su IP o eligiendo el equipo real en la planilla.</p>'}
      <div class="ins-vivos">${R.map(({ e, v }) => `<button class="ins-vfila" data-eq="${esc(e.iid)}" style="--cat:${CATC[catDe(e)]}"><i class="ins-est ${!v ? 'sin' : v.ok ? 'ok' : 'mal'}"></i><span><b>${esc(e.nom)}</b><small>${!v ? 'Sin lectura' : v.ok ? (v.arriba != null ? v.arriba + ' de ' + v.total + ' bocas arriba' : 'Responde') + (v.entra ? ' · ↓ ' + esc(v.entra) + ' ↑ ' + esc(v.sale) : '') : esc(v.msg || 'No responde')}</small></span><em>${v && v.ok ? esc(v.hace || '') : ''}</em></button>`).join('')}</div>`; }
  function revision() { const T = $('#insTabC'); let R = null; try { R = K.host.revision(I.p.id); } catch (er) {} if (!R) { T.innerHTML = '<div class="ins-h"><span>Revisión</span></div><p class="ins-vacio">No se pudo revisar este armado.</p>'; return; }
    const NV = { crit: ['Grave', '#d5483f'], warn: ['Atención', '#e09b12'], falta: ['Falta completar', '#8a96a3'] };
    T.innerHTML = `<div class="ins-h"><span>Revisión</span><small>${R.pct != null ? R.pct + ' % completo' : ''}</small></div>${R.pct != null ? `<div class="ins-tile ins-pct"><span>Documentación completa</span><b>${R.pct}<small> %</small></b><i style="--pc:${R.pct}%"></i></div>` : ''}
      ${R.items.length ? `<div class="ins-revs">${R.items.map(x => `<div class="ins-rev" style="--c:${(NV[x.nivel] || NV.falta)[1]}"><i></i><span><b>${esc(x.titulo)}</b><small>${esc(x.texto)}</small></span><em>${(NV[x.nivel] || NV.falta)[0]}</em></div>`).join('')}</div>` : '<p class="ins-desc">No hay nada para corregir en este armado.</p>'}`; }
  function ayuda() { $('#insTabC').innerHTML = `<div class="ins-h"><span>Cómo se usa</span></div><div class="ins-ayudas">
      <div><b>Mover la vista</b><span>Arrastrá con el mouse o un dedo, igual que en la maqueta.</span></div><div><b>Girar</b><span>Clic derecho, ruedita, Ctrl o Alt + arrastrar; dos dedos juntos en la pantalla; en el trackpad, dos dedos de costado.</span></div>
      <div><b>Acercar</b><span>Ruedita, pellizco o dos dedos arriba y abajo en el trackpad.</span></div><div><b>Elegir</b><span>Tocá un equipo o un cable; doble clic acerca. Flechas arriba y abajo cambian de equipo.</span></div>
      <div><b>Editar (F)</b><span>Arrastrá un equipo a otra U. Ctrl+Z deshace y Ctrl+Shift+Z rehace.</span></div><div><b>Teclas</b><span>U vista general, T desde arriba, X saca puerta, costados y techo (Shift + X los pone), J paneles, L claro u oscuro, O pantalla completa, Esc sale.</span></div></div>
      <div class="ins-h ins-h2"><span>Colores</span></div><div class="ins-cats ins-cats2">${CATS.map(([k, t, c]) => `<span style="--c:${c}"><i></i>${t}</span>`).join('')}</div>`; }
  function foto() { const f = () => { motor.despues.splice(motor.despues.indexOf(f) >>> 0, 1); try { const a = document.createElement('a'); a.href = canvas.toDataURL('image/png'); a.download = (I.p.nombre || 'armado').replace(/[^\w\- áéíóúñ]/gi, '') + ' 3D.png'; document.body.appendChild(a); a.click(); a.remove(); } catch (e) {} };
    motor.despues.push(f); motor.dirty = true; }

  // ---------- etiquetas con línea (las dibuja cada vez que la cámara se mueve) ----------
  const v3 = new THREE.Vector3(), dirC = new THREE.Vector3();
  function etiquetas() { if (!I || !I.g) return; const box = I.el.querySelector('.ins-etqs'), sv = I.el.querySelector('.ins-lin'), W = innerWidth, H = innerHeight, chico = W < 760, on = I.capas.etq && I.t >= 0.999;
    if (!on || !I.eqs.length) { box.innerHTML = ''; sv.innerHTML = ''; I.etqK = ''; return; }
    cam.getWorldDirection(dirC); const P = [], B = I.caja; let x0 = Infinity, x1 = -Infinity;
    for (const xx of [B.min.x, B.max.x]) for (const yy of [B.min.y, B.max.y]) for (const zz of [B.min.z, B.max.z]) { v3.set(xx, yy, zz).project(cam); const sx = (v3.x + 1) / 2 * W; x0 = Math.min(x0, sx); x1 = Math.max(x1, sx); }
    for (const pan of I.eqs) { if (!pan.visible && !(I.EG && I.EG.get(doc(pan).iid))) continue; const e = doc(pan), sg = e.sgn || 1; if (I.sinCat.has(catDe(e)) && e.iid !== I.sel) continue; pan.updateWorldMatrix(true, false); v3.set(0.5, 0, sg * 0.5); pan.localToWorld(v3);
      const n = new THREE.Vector3(0, 0, sg).transformDirection(pan.matrixWorld), mira = n.dot(dirC) < 0.15; v3.project(cam); if (v3.z > 1) continue; const q = { e, x: (v3.x + 1) / 2 * W, y: (1 - v3.y) / 2 * H, mira };
      v3.set(-0.5, 0, sg * 0.5); pan.localToWorld(v3); v3.project(cam); q.xi = (v3.x + 1) / 2 * W; q.yi = (1 - v3.y) / 2 * H; if (q.xi > q.x) { [q.xi, q.x] = [q.x, q.xi]; [q.yi, q.y] = [q.y, q.yi]; } P.push(q); }
    const ax1 = Math.max(...P.map(q => q.x)), ax0 = Math.min(...P.map(q => q.xi)), v = vistaLibre(), der = ax1 + 230 < v.der - 12, izq = !der && ax0 - 230 > v.izq + 12, lado = chico ? 'punto' : der ? 'der' : izq ? 'izq' : 'punto';
    const colX = lado === 'der' ? Math.min(v.der - 230, Math.max(ax1 + 40, Math.min(x1 + 24, ax1 + 120))) : Math.max(v.izq + 236, Math.min(ax0 - 40, Math.max(x0 - 24, ax0 - 120)));
    if (lado === 'izq') for (const q of P) { q.x = q.xi; q.y = q.yi; }
    // que entren todas: se achica el paso, después se apretan y, si igual no entran, van en dos columnas
    const L = P.slice().sort((a, b) => a.y - b.y), top = Math.max(84, v.arriba + 20), bot = H - Math.max(24, v.abajo + 18), esp = Math.max(60, bot - top), nL = L.length;
    let paso = nL > 1 ? Math.min(34, esp / (nL - 1)) : 34; const dos = lado !== 'punto' && paso < 20 && (lado === 'der' ? colX + 300 < v.der : colX - 300 > v.izq), apret = lado !== 'punto' && paso < 31, dosP = lado === 'punto' && paso < 27; const alto = apret ? 22 : 30;   // en el celular (solo la U): si no entran en fila, van en zigzag
    let y = -Infinity; for (const q of L) { q.ly = Math.max(q.y, y + paso, top); y = q.ly; } if (y > bot) { let lim = bot; for (let i = nL - 1; i >= 0; i--) { L[i].ly = Math.min(L[i].ly, lim); lim = L[i].ly - paso; } }
    L.forEach((q, i) => { q.col = dos && i % 2 ? 1 : 0; });
    const clave = [...I.sinCat].join() + L.map(q => q.e.iid + (q.e.iid === I.sel ? '*' : '') + (I.capas.calor ? 'c' : '')).join('|') + lado + (apret ? 'a' : '') + (dos ? 'd' : ''); if (clave !== I.etqK) { I.etqK = clave;
      box.innerHTML = L.map(q => { const e = q.e, w = wDe(e); return `<button class="ins-etq${e.iid === I.sel ? ' sel' : ''}${lado === 'punto' ? ' punto' : ''}${lado === 'izq' ? ' izq' : ''}${apret ? ' apret' : ''}${dos ? ' dos' : ''}" data-eq="${esc(e.iid)}" tabindex="-1" style="--cat:${CATC[catDe(e)]}"><span class="ins-badge">${e.u ? 'U' + uAb(e.u + (e.U || 1) - 1) : I.num.get(e.iid) || '·'}</span>${lado === 'punto' ? '' : `<i class="ins-cdot"></i><b>${esc(e.nom)}</b>${I.capas.calor && w > 0 && lado === 'der' ? `<em style="--cal:${rgb(colorCalor(w))}">~${Math.round(w)} W</em>` : ''}`}</button>`; }).join(''); }
    const els = box.children; let paths = ''; L.forEach((q, i) => { const d = els[i]; if (!d) return; d.classList.toggle('lejos', !q.mira);
      if (lado === 'punto') { const tx = q.x + 10 + (dosP && i % 2 ? 42 : 0), cc = CATC[catDe(q.e)], cl = (q.e.iid === I.sel ? 'sel' : '') + (q.mira ? '' : ' lejos'); d.style.transform = `translate(${Math.round(tx)}px,${Math.round(q.ly - 13)}px)`;
        paths += `<path d="M${q.x.toFixed(1)} ${q.y.toFixed(1)}L${(tx + 2).toFixed(1)} ${q.ly.toFixed(1)}" style="stroke:${cc}" class="${cl}"/><circle cx="${q.x.toFixed(1)}" cy="${q.y.toFixed(1)}" r="3" style="stroke:${cc}" class="${cl}"/>`; return; }
      const w = d.offsetWidth, cx = colX + (q.col ? (lado === 'der' ? 150 : -150) : 0), lx = lado === 'der' ? cx : cx - w; d.style.transform = `translate(${Math.round(lx)}px,${Math.round(q.ly - alto / 2)}px)`;
      const ex = lado === 'der' ? colX - 10 : colX + 10, dy = q.ly - q.y, mx = lado === 'der' ? Math.min(ex - 6, q.x + Math.abs(dy)) : Math.max(ex + 6, q.x - Math.abs(dy));
      const cc = CATC[catDe(q.e)]; paths += `<path d="M${q.x.toFixed(1)} ${q.y.toFixed(1)}L${mx.toFixed(1)} ${q.ly.toFixed(1)}L${(colX + (q.col ? (lado === 'der' ? 150 : -150) : 0)).toFixed(1)} ${q.ly.toFixed(1)}" style="stroke:${cc}" class="${q.e.iid === I.sel ? 'sel' : ''}${q.mira ? '' : ' lejos'}"/><circle cx="${q.x.toFixed(1)}" cy="${q.y.toFixed(1)}" r="4" style="stroke:${cc}${q.e.iid === I.sel ? ';fill:' + cc : ''}" class="${q.e.iid === I.sel ? 'sel' : ''}${q.mira ? '' : ' lejos'}"/>`; });
    sv.setAttribute('viewBox', `0 0 ${W} ${H}`); sv.innerHTML = paths; }

  // ---------- paneles en el celular: hojas de abajo ----------
  function hoja(k) { I.hoja = I.hoja === k ? null : k; I.el.dataset.hoja = I.hoja || ''; for (const b of I.el.querySelectorAll('[data-hoja]')) b.setAttribute('aria-pressed', b.dataset.hoja === I.hoja); setTimeout(corrimiento, 0); }

  function acomodarTabs() { if (!I || !I.el) return; const nav = $('.ins-tabs'), tit = $('.ins-tit'), der = $('.ins-bar-d'), mas = $('.ins-mas'); if (!nav || !tit || !der) return;
    const T = [...nav.querySelectorAll('[data-tab], [data-a="doc"]')]; for (const b of T) b.hidden = false; if (mas) mas.hidden = true; nav.classList.remove('apretado', 'corre'); nav.style.left = nav.style.maxWidth = ''; menuTabs(false);
    if (innerWidth < 760) return;
    const B = I.el.getBoundingClientRect(), pill = $('.ins-pill'), pr = pill && pill.offsetWidth ? pill.getBoundingClientRect().right : 0, L = Math.max(tit.getBoundingClientRect().right, pr) + 14, R = der.getBoundingClientRect().left - 14, hueco = R - L;
    let w = nav.scrollWidth; if (w > hueco) { nav.classList.add('apretado'); w = nav.scrollWidth; }
    // lo que no entra pasa a «Más», de atrás para adelante; la pestaña elegida queda siempre a la vista
    if (w > hueco && mas) { mas.hidden = false; for (let k = T.length - 1; k >= 1 && nav.scrollWidth > hueco; k--) if (T[k].getAttribute('aria-selected') !== 'true') T[k].hidden = true; w = nav.scrollWidth; }
    if (w > hueco) { nav.classList.add('corre'); nav.style.maxWidth = Math.max(140, hueco) + 'px'; w = Math.max(140, hueco); }
    const c = B.left + B.width / 2, x = Math.min(Math.max(c - w / 2, L), R - w); nav.style.left = (x - B.left) + 'px'; }
  function menuTabs(on) { const m = $('.ins-tabmenu'), mas = $('.ins-mas'); if (!m || !mas) return; if (!on) { m.hidden = true; mas.setAttribute('aria-expanded', 'false'); return; }
    const ocultas = [...I.el.querySelectorAll('.ins-tabs [data-tab][hidden], .ins-tabs [data-a="doc"][hidden]')]; if (!ocultas.length) return;
    m.innerHTML = ocultas.map(b => `<button role="menuitem" data-ir="${b.dataset.tab || b.dataset.a}">${esc(b.textContent.trim())}</button>`).join(''); m.hidden = false; mas.setAttribute('aria-expanded', 'true');
    const r = mas.getBoundingClientRect(), B = I.el.getBoundingClientRect(); m.style.top = (r.bottom - B.top + 8) + 'px'; m.style.left = Math.max(8, Math.min(r.right - B.left - m.offsetWidth, B.width - m.offsetWidth - 8)) + 'px'; }
  // ---------- mover equipos de U (en el 3D o en la lista) ----------
  // La app guarda el cambio (host.moverEq) y la maqueta rearma el rack (K.rehacerDoc); acá se valida que entre y se puede deshacer.
  const snd = (n, k) => { try { if (window.UTsonido) window.UTsonido.tocar(n, k); } catch (er) {} };
  function aviso(t) { let d = $('.ins-aviso'); if (!t) { if (d) d.remove(); return; } if (!d) { d = document.createElement('div'); d.className = 'ins-aviso ins-p'; d.setAttribute('role', 'status'); I.el.appendChild(d); } d.textContent = t; clearTimeout(I.avT); I.avT = setTimeout(() => { if (d.isConnected && !I.mover) d.remove(); }, 4200); }
  function choque(e, u) { const q = I.rackU, n = e.U || 1; if (!q) return 'No es un rack'; if (u < 1) return `Más arriba no hay lugar: está en la U${q.cap}`; if (u + n - 1 > q.cap) return `No entra: el rack tiene ${q.cap} U`;
    for (const m of I.eqs) { const d = doc(m); if (d.iid === e.iid || !d.u) continue; const dn = d.U || 1; if (u <= d.u + dn - 1 && d.u <= u + n - 1 && (d.comp || e.comp || (d.sgn || 1) === (e.sgn || 1))) return `Ahí está ${d.nom} (${uTx(d.u, dn)})`; } return ''; }
  function moverA(iid, u, sinHecho) { const m = I.eqs.find(x => doc(x).iid === iid); if (!m) return false; const e = doc(m); if (u === e.u) return false; const no = choque(e, u); if (no) { snd('no'); aviso(no); return false; }
    let r = null; try { r = K.host.moverEq(e.cid, iid, u); } catch (er) { r = (er && er.message) || 'No se pudo mover'; } if (r !== true) { snd('no'); aviso(typeof r === 'string' ? r : 'No se pudo mover'); return false; } snd('equipo', (e.U || 1) > 2 ? 0.8 : 1);
    if (!sinHecho) { (I.hecho = I.hecho || []).push({ iid, de: e.u, a: u }); I.rehecho = []; } pilas();
    I.sel = iid; if (K.rehacerDoc) K.rehacerDoc(I.p.id); aviso(`${e.nom}: de ${uTx(e.u, e.U || 1)} a ${uTx(u, e.U || 1)}`); return true; }

  // ---------- conectar y sacar patch cords tocando las bocas (con Editar prendido; la app valida y guarda: host.conectar / host.desconectar) ----------
  // Las bocas se marcan con un cuadradito sobre el frente de cada equipo: gris si está libre, verde si tiene cable, color de acento la elegida.
  const nomBoca = pid => /^p\d/.test(pid) ? 'boca ' + pid.slice(1) : /^s\d/.test(pid) ? 'SFP ' + pid.slice(1) : /^f/.test(pid) ? 'fibra ' + pid.slice(1) : pid;
  const cidIns = () => { const m = I.eqs[0]; return (m && doc(m).cid) || I.p.id; };
  function usadas() { const U = new Map(); for (const c of cablesDoc()) if (c.a && c.b && c.b[1] && !c.pw) { U.set(c.a[0] + ':' + c.a[1], c.b[0] + ':' + c.b[1]); U.set(c.b[0] + ':' + c.b[1], c.a[0] + ':' + c.a[1]); } return U; }
  const MCON = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.62, depthWrite: false }), GCON = new THREE.PlaneGeometry(1, 1), C_LIBRE = new THREE.Color('#c9d3dc'), C_USADA = new THREE.Color('#2E9E5B'), C_ELEGIDA = new THREE.Color('#1F6FEB'), C_SUG = new THREE.Color('#FFB000'), M4 = new THREE.Matrix4();
  function marcas() { const C = I.con; if (C.mk) { C.mk.parent && C.mk.parent.remove(C.mk); C.mk.dispose(); C.mk = null; } C.keys = []; if (!C.on) { motor.dirty = true; return; }
    const B = I.g.userData.bocas; if (!B || !B.PT) return; const L = [...B.PT.entries()].filter(([k, e]) => !/:t/.test(k) && e.b && e.b.k !== 'tom'); if (!L.length) return; C.U = usadas();
    const mk = new THREE.InstancedMesh(GCON, MCON, L.length); mk.userData.conMarcas = true; mk.renderOrder = 5;
    L.forEach(([k, e], i) => { const fo = e.b.k === 'fo', w = fo ? 0.0075 : e.b.k === 'sfp' ? 0.013 : 0.0115, h = fo ? 0.0095 : 0.0095; M4.compose(e.p.clone().addScaledVector(e.N, 0.0045), e.q, new THREE.Vector3(w, h, 1)); mk.setMatrixAt(i, M4); C.keys.push(k); });
    B.g.add(mk); C.mk = mk; pintarMarcas(); }
  function pintarMarcas() { const C = I.con; if (!C.mk) return; C.keys.forEach((k, i) => C.mk.setColorAt(i, k === C.A ? C_ELEGIDA : k === C.sug ? C_SUG : C.U.has(k) ? C_USADA : C_LIBRE)); if (C.mk.instanceColor) C.mk.instanceColor.needsUpdate = true; motor.dirty = true; }
  function panelCon() { let d = $('.ins-con'); const C = I.con; if (!C.on) { if (d) d.remove(); return; } if (!d) { d = document.createElement('div'); d.className = 'ins-con ins-p'; d.setAttribute('role', 'status'); I.el.appendChild(d); }
    if (!C.A) { d.innerHTML = `<span>${svg('cable', 16)}Tocá una boca y después la otra, o arrastrá de una a la otra. Las verdes ya tienen cable: tocá una para sacarlo, o arrastrala para llevar esa punta a otra boca.</span><button class="ins-b" data-a="con-fin">Listo</button>`; return; }
    const [i, p] = C.A.split(':'), o = C.U.get(C.A), oi = o && o.split(':'), sg = C.sug && !o ? C.sug.split(':') : null;
    d.innerHTML = `<span><b>${esc(nomEq(i))} · ${esc(nomBoca(p))}</b>${o ? ` va a ${esc(nomEq(oi[0]))} · ${esc(nomBoca(oi[1]))}.` : '.'} Tocá la otra punta.</span>${sg ? `<button class="ins-b pri" data-a="con-sug">${esc(nomEq(sg[0]))} · ${esc(nomBoca(sg[1]))}</button>` : ''}${C.seguir ? `<button class="ins-b" data-a="con-salta">${o ? 'Dejarla así' : 'Sin cable'}</button>` : ''}${o ? `<button class="ins-b" data-a="con-sacar">${svg('borrar', 16)}Sacar el cable</button>` : ''}<button class="ins-b" data-a="${C.seguir ? 'con-fin' : 'con-no'}">${C.seguir ? 'Listo' : 'Cancelar'}</button>`; }
  function conectarModo(on) { if (!I || !I.con) return; if (on && !I.mover) editarIns(true); I.con.on = on; I.con.A = null; I.con.sug = null; I.con.seguir = false; const b = $('[data-a="conectar"]'); if (b) b.setAttribute('aria-pressed', on); I.el.classList.toggle('conectando', on); if (on) aviso(''); marcas(); panelCon(); }
  // relevar de corrido (Christian, 7/12): después de un patch cord que empieza en una boca de patchera queda elegida la boca siguiente
  // y se propone el puerto siguiente del otro equipo (en ámbar): un toque al botón o al puerto que sea, y sigue.
  const esPatch = iid => { const m = I.eqs.find(x => doc(x).iid === iid); return !!(m && doc(m).pp); };
  const sigK = k => { const [i, p] = k.split(':'), m = /^([a-z]+)(\d+)$/.exec(p || ''), B = I.g.userData.bocas; if (!m || !B || !B.PT) return null; const n = i + ':' + m[1] + (+m[2] + 1); return B.PT.has(n) ? n : null; };
  const sigLibre = k => { let s = k && sigK(k), n = 0; while (s && I.con.U.has(s) && n++ < 96) s = sigK(s); return s; };
  // solo cuando se empezó por la boca de la patchera (empezando por el switch queda como antes: se elige de nuevo)
  function seguirDe(a, b) { const C = I.con, [pa, pb] = esPatch(a.split(':')[0]) ? [a, b] : [null, null]; C.sug = null; C.seguir = false; if (!pa) return; C.U = usadas(); const nA = sigK(pa); if (!nA) return;
    if (pb.split(':')[0] === pa.split(':')[0]) return; C.A = nA; C.sug = sigLibre(pb); C.seguir = true; }
  // tocar una boca verde (con cable) la elige, aunque haya otra elegida: así se ve a dónde va y se puede sacar (Christian, 9/12: «cómo borro cables»)
  function tocarBoca(k) { const C = I.con; C.U = usadas(); if (!C.A || (C.U.has(k) && C.A !== k)) { C.A = k; C.sug = null; C.seguir = false; pintarMarcas(); panelCon(); return; } if (C.A === k) { C.A = null; C.sug = null; C.seguir = false; pintarMarcas(); panelCon(); return; }
    if (k.split(':')[0] === C.A.split(':')[0] && esPatch(k.split(':')[0])) { snd('no'); aviso('Las dos puntas son de la misma patchera: tocá un puerto del switch o de otra patchera'); return; }
    const a = C.A.split(':'), b = k.split(':'), cid = cidIns(), antes = K.host.enlaces ? K.host.enlaces(cid) : null; let r = null; try { r = K.host.conectar(cid, a, b); } catch (er) { r = (er && er.message) || 'No se pudo conectar'; }
    if (r !== true) { snd('no'); aviso(typeof r === 'string' ? r : 'No se pudo conectar'); return; } snd('cable'); hechoEnl(cid, antes); C.A = null; seguirDe(a.join(':'), k); panelCon(); if (K.rehacerDoc) K.rehacerDoc(I.p.id); pintarMarcas();
    aviso(`Patch cord: ${nomEq(a[0])} ${nomBoca(a[1])} ↔ ${nomEq(b[0])} ${nomBoca(b[1])}`); }
  function sacarCable() { const C = I.con; if (!C.A) return; const [iid, pid] = C.A.split(':'), cid = cidIns(), antes = K.host.enlaces ? K.host.enlaces(cid) : null; let r = null; try { r = K.host.desconectar(cid, iid, pid); } catch (er) { r = (er && er.message) || 'No se pudo sacar'; }
    if (r !== true) { snd('no'); aviso(typeof r === 'string' ? r : 'No se pudo sacar'); return; } snd('saca'); hechoEnl(cid, antes); C.A = null; panelCon(); if (K.rehacerDoc) K.rehacerDoc(I.p.id); aviso(`Cable sacado de ${nomEq(iid)} ${nomBoca(pid)}`); }
  function hechoEnl(cid, antes) { if (!antes || !K.host.ponerEnlaces) return; (I.hecho = I.hecho || []).push({ tipo: 'enl', cid, antes, despues: K.host.enlaces(cid) }); I.rehecho = []; pilas(); }
  function enlacesA(h, L) { let r = null; try { r = K.host.ponerEnlaces(h.cid, L); } catch (er) { r = false; } if (r !== true) { aviso('No se pudo deshacer'); return false; } if (K.rehacerDoc) K.rehacerDoc(I.p.id); aviso(L === h.antes ? 'Cables como estaban antes' : 'Cables otra vez como quedaron'); return true; }
  function pilas() { const bd = $('[data-a="deshacer"]'), br = $('[data-a="rehacer"]'); if (bd) bd.hidden = !(I.hecho && I.hecho.length); if (br) br.hidden = !(I.rehecho && I.rehecho.length); }
  function deshacer() { const h = I.hecho && I.hecho.pop(); if (!h) return; if (h.tipo === 'enl' ? enlacesA(h, h.antes) : moverA(h.iid, h.de, true)) (I.rehecho = I.rehecho || []).push(h); else I.hecho.push(h); pilas(); }
  function rehacer() { const h = I.rehecho && I.rehecho.pop(); if (!h) return; if (h.tipo === 'enl' ? enlacesA(h, h.despues) : moverA(h.iid, h.a, true)) I.hecho.push(h); else I.rehecho.push(h); pilas(); }
  // Editar (F), igual que en la maqueta: con Editar prendido, arrastrar un equipo lo cambia de U; arrastrar en otro lado sigue moviendo la vista
  function editarIns(on) { const b = $('.ins-mover'); if (!b || b.hidden) return; if (!on && I.con && I.con.on) conectarModo(false); I.mover = on; b.setAttribute('aria-pressed', on); b.querySelector('span').textContent = on ? 'Listo' : 'Editar'; I.el.classList.toggle('moviendo', on); aviso(on ? 'Arrastrá un equipo, en el 3D o en la lista, hasta otra U. Listo (F) termina.' : ''); }
  // X saca la siguiente chapa (puerta, costados, techo, tapa de atrás) y Shift + X la vuelve a poner, como en la maqueta
  function pelarIns(atras) { const L = ['puerta', 'lado', 'techo', 'fondo'].map(k => I.el.querySelector(`[data-cerr="${k}"]`)).filter(Boolean), ch = atras ? L.filter(c => !c.checked).pop() : L.find(c => c.checked); if (!ch) return;
    ch.checked = !ch.checked; ch.dispatchEvent(new Event('change', { bubbles: true })); }
  // en el 3D: con la mano prendida, el equipo se agarra y se corre de a una U siguiendo el puntero sobre el frente del rack
  const RAY = new THREE.Raycaster();
  function enPlano(ev, pl) { const r = canvas.getBoundingClientRect(); RAY.setFromCamera(new THREE.Vector2((ev.clientX - r.left) / r.width * 2 - 1, -((ev.clientY - r.top) / r.height) * 2 + 1), cam); const v = new THREE.Vector3(); return RAY.ray.intersectPlane(pl, v) ? v : null; }
  function agarre(ev) { if (I && I.con && I.con.on) return agarreCable(ev); if (!I || !I.mover || ev.button > 0) return; const h = motor.tocar(ev.clientX, ev.clientY, I.eqs.concat(I.EG ? [...I.EG.values()] : []))[0]; if (!h) return;
    let o = h.object; while (o && !o.userData.eqDoc && !o.userData.eqIid) o = o.parent; const iid = o && (o.userData.eqDoc ? o.userData.eqDoc.iid : o.userData.eqIid), m = iid && I.eqs.find(x => doc(x).iid === iid); if (!m || !doc(m).u) return;
    ev.stopImmediatePropagation(); ev.preventDefault(); elegir(iid); const ge = (I.EG && I.EG.get(iid)) || m, c = I.caja.getCenter(new THREE.Vector3()), pl = new THREE.Plane().setFromNormalAndCoplanarPoint(I.frente, c), p0 = enPlano(ev, pl); if (!p0) return;
    const A = { iid, ge, y0: ge.position.y, p0, du: 0, e: doc(m) }; I.arr = A; try { canvas.setPointerCapture(ev.pointerId); } catch (er) {} canvas.classList.add('lleva');
    const mov = e2 => { const p = enPlano(e2, pl); if (!p) return; const U = I.rackU.U || 0.04445, du = Math.round(-(p.y - A.p0.y) / U); if (du === A.du) return; A.du = du; ge.position.y = A.y0 - du * U; motor.dirty = true; const u = A.e.u + du, no = du ? choque(A.e, u) : ''; aviso(du ? (no ? no : `Soltalo para dejarlo en la ${uTx(u, A.e.U || 1)}`) : 'Arrastralo hacia arriba o hacia abajo'); I.el.classList.toggle('arr-mal', !!no); };
    const fin = () => { canvas.removeEventListener('pointermove', mov, true); canvas.removeEventListener('pointerup', fin, true); canvas.removeEventListener('pointercancel', fin, true); canvas.classList.remove('lleva'); I.el.classList.remove('arr-mal'); I.arr = null;
      if (!A.du || !moverA(A.iid, A.e.u + A.du)) { ge.position.y = A.y0; motor.dirty = true; } };
    canvas.addEventListener('pointermove', mov, true); canvas.addEventListener('pointerup', fin, true); canvas.addEventListener('pointercancel', fin, true); }
  // Conectando: se agarra una boca y se suelta en otra. Desde una boca libre tira un patch cord nuevo; desde una verde lleva esa punta del cable a la otra boca.
  // Soltar afuera no cambia nada. Sin arrastrar es un toque común (elegir la boca). La línea punteada muestra a dónde va.
  function bocaEn(e) { const C = I.con; if (!C.mk) return null; const h = motor.tocar(e.clientX, e.clientY, [C.mk])[0]; return h && h.instanceId != null ? C.keys[h.instanceId] : null; }
  function agarreCable(ev) { const C = I.con; if (ev.button > 0) return; const k0 = bocaEn(ev); if (!k0) return; ev.stopImmediatePropagation(); ev.preventDefault();
    const B = I.g.userData.bocas, w0 = B.g.localToWorld(B.PT.get(k0).p.clone()), c = I.caja.getCenter(new THREE.Vector3()), pl = new THREE.Plane().setFromNormalAndCoplanarPoint(I.frente, c), x0 = ev.clientX, y0 = ev.clientY; let ln = null, k1 = null, va = false;
    try { canvas.setPointerCapture(ev.pointerId); } catch (er) {}
    const mov = e2 => { if (!va && Math.hypot(e2.clientX - x0, e2.clientY - y0) < 7) return; if (!va) { va = true; canvas.classList.add('lleva'); C.U = usadas(); const o = C.U.get(k0); aviso(o ? `Llevá esta punta a otra boca (ahora va a ${nomEq(o.split(':')[0])} · ${nomBoca(o.split(':')[1])})` : 'Soltalo en la otra boca para tirar el patch cord'); }
      const p = enPlano(e2, pl); k1 = bocaEn(e2); const w1 = k1 ? B.g.localToWorld(B.PT.get(k1).p.clone()) : p; if (!w1) return;
      if (!ln) { ln = new THREE.Line(new THREE.BufferGeometry().setFromPoints([w0, w1]), new THREE.LineDashedMaterial({ color: 0x1F6FEB, dashSize: 0.01, gapSize: 0.006, depthTest: false })); ln.renderOrder = 9; motor.scene.add(ln); }
      ln.geometry.setFromPoints([w0, w1]); ln.computeLineDistances(); C.sug = k1 && k1 !== k0 ? k1 : null; C.A = k0; pintarMarcas(); motor.dirty = true; };
    const fin = () => { canvas.removeEventListener('pointermove', mov, true); canvas.removeEventListener('pointerup', fin, true); canvas.removeEventListener('pointercancel', fin, true); canvas.classList.remove('lleva');
      if (ln) { motor.scene.remove(ln); ln.geometry.dispose(); ln.material.dispose(); motor.dirty = true; } C.sug = null;
      if (!va) { C.A = C.A === k0 ? C.A : C.A; tocarBoca(k0); return; } if (!k1 || k1 === k0) { C.A = null; pintarMarcas(); panelCon(); aviso('No se cambió nada'); return; }
      const cid = cidIns(), antes = K.host.enlaces ? K.host.enlaces(cid) : null, o = usadas().get(k0), b = k1.split(':');
      if (k1.split(':')[0] === k0.split(':')[0] && esPatch(b[0]) && !o) { snd('no'); C.A = null; pintarMarcas(); panelCon(); aviso('Las dos puntas son de la misma patchera: soltalo en un puerto del switch o de otra patchera'); return; }
      let r = null; try { if (o) { const [i0, p0] = k0.split(':'); r = K.host.desconectar(cid, i0, p0); if (r === true) r = K.host.conectar(cid, o.split(':'), b); } else r = K.host.conectar(cid, k0.split(':'), b); } catch (er) { r = (er && er.message) || 'No se pudo'; }
      if (r !== true) { snd('no'); if (antes && K.host.ponerEnlaces) try { K.host.ponerEnlaces(cid, antes); } catch (er) {} C.A = null; pintarMarcas(); panelCon(); aviso(typeof r === 'string' ? r : 'No se pudo conectar'); if (K.rehacerDoc) K.rehacerDoc(I.p.id); return; }
      snd('cable'); hechoEnl(cid, antes); C.A = null; C.seguir = false; panelCon(); if (K.rehacerDoc) K.rehacerDoc(I.p.id); pintarMarcas();
      aviso(o ? `Cable movido: ${nomEq(o.split(':')[0])} ${nomBoca(o.split(':')[1])} ↔ ${nomEq(b[0])} ${nomBoca(b[1])}` : `Patch cord: ${nomEq(k0.split(':')[0])} ${nomBoca(k0.split(':')[1])} ↔ ${nomEq(b[0])} ${nomBoca(b[1])}`); };
    canvas.addEventListener('pointermove', mov, true); canvas.addEventListener('pointerup', fin, true); canvas.addEventListener('pointercancel', fin, true); }
  // en la lista: el renglón del equipo se arrastra hasta otro renglón (lugar libre u ocupado) y queda en la U donde se suelta
  function rielArr(ev) { if (!I || !I.mover) return; const b = ev.target.closest('.ins-u[data-eq]'); if (!b || !b.dataset.u) return; ev.preventDefault(); const iid = b.dataset.eq, m = I.eqs.find(x => doc(x).iid === iid); if (!m) return; const e = doc(m), y0 = ev.clientY; let dest = null;
    b.classList.add('arr'); try { b.setPointerCapture(ev.pointerId); } catch (er) {}
    const mov = e2 => { const el = document.elementFromPoint(e2.clientX, e2.clientY), r = el && el.closest('.ins-u[data-u]'); for (const x of I.el.querySelectorAll('.ins-u.dest')) x.classList.remove('dest'); if (!r || Math.abs(e2.clientY - y0) < 6) { dest = null; return; }
      const rr = r.getBoundingClientRect(), n = +getComputedStyle(r).getPropertyValue('--n') || 1, u = +r.dataset.u + Math.max(0, Math.min(n - 1, Math.floor((e2.clientY - rr.top) / rr.height * n))); dest = u; r.classList.add('dest'); const no = choque(e, u); aviso(no || `Soltalo para dejarlo en la ${uTx(u, e.U || 1)}`); };
    const fin = () => { b.removeEventListener('pointermove', mov); b.removeEventListener('pointerup', fin); b.removeEventListener('pointercancel', fin); b.classList.remove('arr'); for (const x of I.el.querySelectorAll('.ins-u.dest')) x.classList.remove('dest'); if (dest != null) moverA(iid, dest); };
    b.addEventListener('pointermove', mov); b.addEventListener('pointerup', fin); b.addEventListener('pointercancel', fin); }
  // ---------- entrar y salir ----------
  function abrir(p, op = {}) { if (I) cerrar(true); const g = objs.get(p.id); if (!g) return false; if (K.alAbrir) K.alAbrir(p);   /* antes de mover la cámara: si se venía caminando, hay que soltarla */
    I = { p, el: armarDom(), modo: 'solido', ver: { puerta: false, lado: true, techo: true, fondo: true }, capas: { etq: true, cables: true, calor: false, aislar: true, piso: true, bandeja: true }, t: 1, sel: op.sel || null, paneles: true, sinCat: new Set(), tab: 'equipos', cableSel: null, C0: { ...motor.C }, bg0: scene.background, fog0: scene.fog, lineas: [], ocultos: [] };
    if (innerWidth >= 760 && innerWidth < 1280) { I.izqMin = true; I.el.classList.add('izq-min'); }
    document.documentElement.classList.add('inspector'); I.g = g; atarBase(g);
    if (K.pelar) I.pel0 = K.pelar(3); I.decide = new Map(); repasarSala0(); I.estudio = armarEstudio(); atar(g);
    { const c0 = new THREE.Vector3(); I.caja.getCenter(c0); motor.orbita = { c: c0, r: Math.max(1.4, I.caja.getSize(new THREE.Vector3()).length()), punto: (x, y) => { if (!I) return null; const L = [I.g]; if (I.con && I.con.mk) L.push(I.con.mk); const h = motor.tocar(x, y, L).find(q => { for (let o = q.object; o; o = o.parent) if (!o.visible) return false; return true; }); return h ? h.point : null; } }; motor.C.pmin = -0.15; motor.C.max = 14; motor.C.min = 0.16; }   // de cerca se llega a unas pocas bocas (16 cm)
    eventos(); corrimiento(); camara(op.cam || 'iso');
    // si la maqueta todavía está llegando (su vuelo de entrada), se vuelve a poner la cámara, salvo que ya se haya tocado algo
    I.toco = false; const toque = () => { if (I) I.toco = true; }; canvas.addEventListener('pointerdown', toque, { once: true }); canvas.addEventListener('wheel', toque, { once: true, passive: true });
    for (const ms of [700, 1600, 3000]) setTimeout(() => { if (I && !I.toco && !I.anim) { corrimiento(); camara(I.cam || op.cam || 'iso'); } }, ms); motor.despues.push(etiquetas); I.cada = dt => { if (!I) return false; const gg = objs.get(I.p.id); if (gg && gg !== I.g) { restaurarMat(); atarBase(gg); atar(gg); }
      for (const o of I.ocultos) if (o.visible) o.visible = false; corte(); if (I.capas.aislar) { sinBruma(); if ((I.rep = (I.rep || 0) + 1) % 30 === 0) repasar(); }
      if (I.anim) { const k = Math.min(1, I.anim.de + (performance.now() - I.anim.t0) / 1000 / I.anim.dur); armadoEn(k); if (k >= 1) { I.anim = null; botonArmar(); etiquetas(); snd('listo'); } return true; } return false; };
    motor.cada.push(I.cada); I.tema = t => { if (!I) return; aislar(false); scene.remove(I.estudio); I.estudio = armarEstudio(); aplicarTodo(); I.etqK = ''; }; motor.alTema.push(I.tema);
    setTimeout(() => { const b = I && I.el.querySelector('.ins-volver'); if (b) b.focus({ preventScroll: true }); }, 60); return true; }
  // la caja de la sala, antes de armar el estudio (para el piso técnico y la altura de la bandeja)
  // lo que tapa el rack desde la cámara (paredes de la sala, de un edificio, un mueble) se esconde mientras tape; vuelve a aparecer cuando se gira la cámara
  const rayo = new THREE.Raycaster(), pRayo = new THREE.Vector3(), dRayo = new THREE.Vector3();
  function candCorte() { const L = []; let n = I.g; while (n && n.parent) { for (const s of n.parent.children) if (s !== n && s !== I.estudio && s.visible && !s.isLight && !s.isCamera) s.traverseVisible(m => { if (m.isMesh) L.push(m); }); if (n.parent === scene) break; n = n.parent; } return L; }
  function corte() { const c = cam.position, k = c.x.toFixed(2) + ',' + c.y.toFixed(2) + ',' + c.z.toFixed(2); if (k === I.corteK) return; I.corteK = k; I.corteL = I.corteL || candCorte(); I.corte = I.corte || new Set();
    const vis = I.corteL.filter(m => (m.visible || I.corte.has(m)) && !I.ocultos.includes(m)), ant = I.corte; for (const m of ant) m.visible = true; const nuevo = new Set(), B = I.caja, ce = B.getCenter(new THREE.Vector3()), sz = B.getSize(new THREE.Vector3()).multiplyScalar(0.42);
    rayo.camera = cam; for (const [sx, sy, sz2] of [[0, 0, 0], [1, 1, 1], [-1, 1, 1], [1, -1, 1], [-1, -1, 1], [1, 1, -1], [-1, 1, -1], [1, -1, -1], [-1, -1, -1], [0, 1, 0], [0, -1, 0]]) { pRayo.set(ce.x + sx * sz.x, ce.y + sy * sz.y, ce.z + sz2 * sz.z); dRayo.copy(pRayo).sub(c); const L = dRayo.length(); dRayo.normalize(); rayo.set(c, dRayo); rayo.far = Math.max(0, L - 0.05);
      for (const h of rayo.intersectObjects(vis, false)) nuevo.add(h.object); }
    for (const m of ant) if (!nuevo.has(m)) m.visible = true; for (const m of nuevo) m.visible = false; I.corte = nuevo; if (nuevo.size || ant.size) motor.dirty = true; }
  function sinCorte() { if (I && I.corte) { for (const m of I.corte) m.visible = true; I.corte = null; I.corteK = ''; } }
  function repasarSala0() { I.salaB = null; let n = I.g; while (n && n.parent) { for (const s of n.parent.children) if (s !== n && s.visible && !s.isLight && !s.isCamera) enSala(s); if (n.parent === scene) break; n = n.parent; } I.decide = new Map(); }
  // la caja es la del rack que se ve: sin el aro de estado, que va en el piso, ni el caño que baja hasta él. Con ellos, un rack de pared quedaba chico y arriba de la pantalla
  const cuerpo = g => { const B = new THREE.Box3(), b = new THREE.Box3(), D = g.userData, L = D.eqG || (D.eqDoc || []).length ? g.children.filter(o => o !== D.aro && o.visible && !o.userData.equipo) : []; g.updateMatrixWorld(true); for (const o of L) B.union(b.setFromObject(o)); return B.isEmpty() ? B.setFromObject(g) : B; };
  function atarBase(g) { const B = I.caja = cuerpo(g); const q = new THREE.Quaternion(); g.getWorldQuaternion(q); I.frente = new THREE.Vector3(0, 0, 1).applyQuaternion(q); I.frente.y = 0; I.frente.normalize(); const wp = new THREE.Vector3(); g.getWorldPosition(wp); I.piso = Math.min(wp.y, B.min.y); I.alto = B.min.y - wp.y > 0.5; }   // alto: uno de pared, lejos del piso
  function cerrar(sinVolver) { if (!I) return; sinCorte(); if (I.con && I.con.on) conectarModo(false); const J = I; motor.orbita = null; motor.C.min = J.C0.min; motor.C.max = J.C0.max; motor.C.pmin = J.C0.pmin; if (K.pelar && J.pel0 != null) K.pelar(J.pel0); I.anim = null; restaurarMat(); armadoEn(1); for (const m of J.calorM || []) m.parent && m.parent.remove(m); if (J.marco) J.marco.parent && J.marco.parent.remove(J.marco);
    for (const o of J.cerr) o.visible = true; for (const m of J.cables) m.visible = true; for (const o of J.ocultos) o.visible = true; if (J.aro) J.aro.visible = true; conBruma(); scene.remove(J.estudio);
    J.estudio.traverse(o => { if (o.geometry) o.geometry.dispose(); if (o.material) { if (o.material.map) o.material.map.dispose(); o.material.dispose(); } });
    motor.despues.splice(motor.despues.indexOf(etiquetas) >>> 0, 1); motor.cada.splice(motor.cada.indexOf(J.cada) >>> 0, 1); motor.alTema.splice(motor.alTema.indexOf(J.tema) >>> 0, 1);
    cam.clearViewOffset(); cam.updateProjectionMatrix(); removeEventListener('keydown', J.tecla, true); if (J.ro) J.ro.disconnect(); if (J.cierraMenu) canvas.removeEventListener('pointerdown', J.cierraMenu); if (J.agarre) canvas.removeEventListener('pointerdown', J.agarre, true); removeEventListener('resize', J.rs); J.el.remove(); document.documentElement.classList.remove('inspector'); I = null;
    if (!sinVolver) { motor.ir({ tx: J.C0.tx, tz: J.C0.tz, ty: J.C0.ty || 0, yaw: J.C0.yaw, pitch: J.C0.pitch, d: J.C0.d }, 0.8); if (K.alCerrar) K.alCerrar(J.p); } motor.dirty = true; }

  function eventos() { const el = I.el;
    canvas.addEventListener('pointerdown', I.cierraMenu = () => menuTabs(false));
    el.addEventListener('click', e => { const b = e.target.closest('button'); if (!b || !I) return; const a = b.dataset.a; if (!b.closest('.ins-tabmenu') && a !== 'tabmas') menuTabs(false);
      if (b.dataset.ir) { menuTabs(false); const o = I.el.querySelector(`.ins-tabs [data-tab="${b.dataset.ir}"], .ins-tabs [data-a="${b.dataset.ir}"]`); if (o) o.click(); return; }
      if (a === 'tabmas') { menuTabs(b.getAttribute('aria-expanded') !== 'true'); return; }
      if (b.dataset.tab) { pestana(b.dataset.tab); acomodarTabs(); return; } if (b.dataset.cat) { const k = b.dataset.cat; if (I.sinCat.has(k)) I.sinCat.delete(k); else I.sinCat.add(k); b.setAttribute('aria-pressed', !I.sinCat.has(k)); I.etqK = ''; motor.dirty = true; return; }
      if (b.dataset.cable != null) { const i = +b.dataset.cable; resaltar(I.cableSel === i ? null : i); for (const x of el.querySelectorAll('[data-cable]')) x.setAttribute('aria-pressed', +x.dataset.cable === I.cableSel); return; }
      if (a === 'tema' && motor.ponerTema) { motor.ponerTema(motor.tema === 'oscuro' ? 'claro' : 'oscuro'); return; } if (a === 'foto') { foto(); return; }
      if (a === 'full') { try { if (document.fullscreenElement) document.exitFullscreen(); else document.documentElement.requestFullscreen(); } catch (e) {} return; }
      if (a === 'copiar') { const t = I.lista || ''; const ok = () => { b.innerHTML = svg('check', 16) + 'Copiada'; setTimeout(() => { if (b.isConnected) b.innerHTML = svg('duplicar', 16) + 'Copiar la lista'; }, 1600); }; try { navigator.clipboard.writeText(t).then(ok, () => {}); } catch (e) {} return; }
      if (b.dataset.cam) { camara(b.dataset.cam); return; } if (b.dataset.modo) { I.modo = b.dataset.modo; for (const x of el.querySelectorAll('[data-modo]')) x.setAttribute('aria-pressed', x === b); modo(); if (I.capas.calor) calor(); marco(); return; }
      if (b.dataset.eq) { elegir(b.dataset.eq, b.classList.contains('ins-etq')); return; } if (b.dataset.hoja) { hoja(b.dataset.hoja); return; }
      if (a === 'cerrar') cerrar(); else if (a === 'armar') armar(); else if (a === 'armado-fin') { I.anim = null; botonArmar(); armadoEn(1); I.etqK = ''; }
      else if (a === 'izq') { I.izqMin = !I.izqMin; el.classList.toggle('izq-min', I.izqMin); setTimeout(() => { corrimiento(); camara(I.cam || 'iso'); }, 280); }
      else if (a === 'modo') { const L = ['solido', 'rayos', 'aristas']; I.modo = L[(L.indexOf(I.modo) + 1) % 3]; for (const x of el.querySelectorAll('[data-modo]')) x.setAttribute('aria-pressed', x.dataset.modo === I.modo); modo(); if (I.capas.calor) calor(); marco(); b.innerHTML = svg(I.modo, 18); }
      else if (a === 'calor') { I.capas.calor = !I.capas.calor; const c = el.querySelector('[data-capa="calor"]'); if (c) c.checked = I.capas.calor; b.setAttribute('aria-pressed', I.capas.calor); capas(); I.etqK = ''; riel(); }
      else if (a === 'paneles') { I.paneles = !I.paneles; el.classList.toggle('sin-paneles', !I.paneles); b.setAttribute('aria-pressed', I.paneles); setTimeout(() => { corrimiento(); camara(I.cam || 'iso'); }, 260); }
      else if (a === 'mover') editarIns(!I.mover); else if (a === 'conectar') conectarModo(!(I.con && I.con.on)); else if (a === 'con-fin') conectarModo(false); else if (a === 'con-no') { I.con.A = null; I.con.sug = null; I.con.seguir = false; pintarMarcas(); panelCon(); } else if (a === 'con-sug' && I.con.sug) tocarBoca(I.con.sug); else if (a === 'con-salta' && I.con.A) { const C = I.con, o = C.U.get(C.A); if (o) C.sug = sigLibre(o); C.A = sigK(C.A); if (!C.A) { C.sug = null; C.seguir = false; } pintarMarcas(); panelCon(); } else if (a === 'con-sacar') sacarCable();
      else if (a === 'deshacer') deshacer(); else if (a === 'rehacer') rehacer();
      else if (a === 'subir' || a === 'bajar') { const m = I.eqs.find(x => doc(x).iid === I.sel); if (m) moverA(I.sel, doc(m).u + (a === 'subir' ? -1 : 1)); }
      else if (a === 'doc') { const e2 = I.eqs.find(m => doc(m).iid === I.sel); if (K.host && K.host.verDoc) K.host.verDoc(e2 ? doc(e2).cid : I.p.id, e2 ? doc(e2).iid : null); } });
    el.addEventListener('click', e => { const g = e.target.closest && e.target.closest('.ins-tnodo'); if (g && I) { elegir(g.dataset.eq); topologia(); } });
    el.addEventListener('change', e => { const t = e.target; if (!I) return; if ('snd' in t.dataset && window.UTsonido) { window.UTsonido.poner(t.checked); return; } if (t.dataset.capa) { I.capas[t.dataset.capa] = t.checked; capas(); I.etqK = ''; motor.dirty = true; }
      if (t.dataset.cerr) { const k = t.dataset.cerr; I.ver[k] = k === 'puerta' ? !t.checked : t.checked; if (k === 'puerta') I.ver.puerta = t.checked; cerramiento(); const em = t.parentElement.querySelector('em'); if (em) em.textContent = k === 'puerta' ? (t.checked ? 'Cerrada' : 'Abierta') : t.checked ? 'Puesto' : 'Sacado'; } });
    el.querySelector('#insT').addEventListener('input', e => { I.anim = null; botonArmar(); armadoEn(+e.target.value / 1000); I.etqK = ''; });
    // las mismas teclas que en la maqueta: F edita, Ctrl+Z deshace (Shift o Ctrl+Y rehace), U vista general, T desde arriba, X saca chapas, J paneles, L tema, O pantalla completa, Esc sale
    I.tecla = e => { if (!I || (e.target.closest && e.target.closest('input,textarea,select'))) return; e.stopPropagation(); const L = I.eqs.map(m => doc(m).iid), k = L.indexOf(I.sel), t = e.key.toLowerCase(), mod = e.ctrlKey || e.metaKey, bot = a => { const b = I.el.querySelector(`[data-a="${a}"]`); if (b) b.click(); };
      if (t === 'escape') { e.preventDefault(); if (I.con && I.con.on && I.con.A) { I.con.A = null; I.con.sug = null; I.con.seguir = false; pintarMarcas(); panelCon(); } else if (I.con && I.con.on) conectarModo(false); else if (I.mover) editarIns(false); else cerrar(); return; }
      if (t === 'arrowdown' && k < L.length - 1) { e.preventDefault(); elegir(L[k + 1]); return; } if (t === 'arrowup' && k > 0) { e.preventDefault(); elegir(L[k - 1]); return; }
      if (mod && (t === 'z' || t === 'y')) { e.preventDefault(); if (t === 'y' || e.shiftKey) rehacer(); else deshacer(); return; } if (mod || e.repeat) return;
      if (t === 'f') editarIns(!I.mover); else if (t === 'c' && !$('[data-a="conectar"]').hidden) conectarModo(!(I.con && I.con.on)); else if (t === 'u') camara('iso'); else if (t === 't') camara('arriba'); else if (t === 'x') pelarIns(e.shiftKey); else if (t === 'j') bot('paneles'); else if (t === 'l') bot('tema'); else if (t === 'o') bot('full'); };
    // arrastrar empezando sobre una etiqueta mueve la vista igual (antes la etiqueta se comía el gesto); tocarla sin arrastrar sigue eligiendo el equipo
    el.addEventListener('pointerdown', e => { const lb = e.target.closest && e.target.closest('.ins-etq'); if (!lb || !I) return; const id = e.pointerId, x0 = e.clientX, y0 = e.clientY; let paso = false;
      const op = (k, extra) => ({ bubbles: true, cancelable: true, clientX: k.clientX, clientY: k.clientY, button: e.button, buttons: e.buttons || 1, pointerId: id, pointerType: e.pointerType, isPrimary: true, ctrlKey: e.ctrlKey, shiftKey: e.shiftKey, altKey: e.altKey, metaKey: e.metaKey, ...extra });
      const mv = ev => { if (ev.pointerId !== id || paso || Math.hypot(ev.clientX - x0, ev.clientY - y0) < 6) return; paso = true; I.sinClic = true; canvas.dispatchEvent(new PointerEvent('pointerdown', op(e))); canvas.dispatchEvent(new PointerEvent('pointermove', op(ev))); };
      const up = ev => { if (ev.pointerId !== id) return; removeEventListener('pointermove', mv, true); removeEventListener('pointerup', up, true); removeEventListener('pointercancel', up, true); if (paso && !canvas.hasPointerCapture(id)) canvas.dispatchEvent(new PointerEvent('pointerup', op(ev, { buttons: 0 }))); setTimeout(() => { if (I) I.sinClic = false; }, 0); };
      addEventListener('pointermove', mv, true); addEventListener('pointerup', up, true); addEventListener('pointercancel', up, true); });
    el.addEventListener('click', e => { if (I && I.sinClic) { e.stopPropagation(); e.preventDefault(); I.sinClic = false; } }, true);
    I.agarre = agarre; canvas.addEventListener('pointerdown', agarre, true); el.querySelector('#insRiel').addEventListener('pointerdown', rielArr);
    // las pestañas van en el hueco entre el título y los botones de la derecha: centradas si entran, más apretadas si no, y si igual no entran se corren de costado
    I.ro = new ResizeObserver(() => acomodarTabs()); for (const x of [el.querySelector('.ins-tit'), el.querySelector('.ins-bar-d'), el]) if (x) I.ro.observe(x);
    addEventListener('keydown', I.tecla, true); I.rs = () => { if (I) { corrimiento(); I.etqK = ''; acomodarTabs(); } }; addEventListener('resize', I.rs); botonArmar(); }

  // un toque en la maqueta mientras está abierto: elige el equipo que se toca (y no deja que la maqueta haga otra cosa)
  function tocar(e) { if (!I) return false; if (I.con && I.con.on && I.con.mk) { const hb = motor.tocar(e.clientX, e.clientY, [I.con.mk])[0]; if (hb && hb.instanceId != null) { tocarBoca(I.con.keys[hb.instanceId]); return true; } }
    const hc = I.capas.cables && motor.tocar(e.clientX, e.clientY, I.cables.filter(m => m.visible && m.userData.cableI != null))[0], he = motor.tocar(e.clientX, e.clientY, I.eqs.concat(I.EG ? [...I.EG.values()] : []))[0];
    if (hc && (!he || hc.distance <= he.distance + 0.02)) { const i = hc.object.userData.cableI; if (I.tab !== 'cableado') pestana('cableado'); resaltar(i); for (const x of I.el.querySelectorAll('[data-cable]')) x.setAttribute('aria-pressed', +x.dataset.cable === i); const r = I.el.querySelector(`[data-cable="${i}"]`); if (r) r.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); return true; }
    const h = he; if (h) { let o = h.object; while (o && !o.userData.eqDoc && !o.userData.eqIid) o = o.parent; const iid = o && (o.userData.eqDoc ? o.userData.eqDoc.iid : o.userData.eqIid); if (iid) elegir(iid); } return true; }
  function doble(e) { if (!I) return false; if (I.con && I.con.on && I.con.mk) { const hb = motor.tocar(e.clientX, e.clientY, [I.con.mk])[0]; if (hb && hb.instanceId != null) { enfocarBoca(I.con.keys[hb.instanceId]); return true; } } tocar(e); camara('equipo'); return true; }
  // doble toque en una boca: la cámara queda de frente a esa boca, a unos 30 cm (para conectar de cerca, como en la planilla)
  function enfocarBoca(k) { const B = I.g.userData.bocas, e = B && B.PT.get(k); if (!e) return; const p = B.g.localToWorld(e.p.clone()), n = e.N.clone().transformDirection(B.g.matrixWorld); motor.ir({ tx: p.x, ty: p.y, tz: p.z, yaw: Math.atan2(n.x, n.z), pitch: 0.12, d: 0.32 }, 0.6); }
  return { abrir, cerrar: () => cerrar(), on: () => !!I, tocar, doble, pieza: () => I && I.p, _estado: () => I };
}
