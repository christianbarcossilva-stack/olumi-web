/* Puente entre las herramientas de Ondi (Ondi Cámaras, Ondi Wifi…) y Ondi Scanner, el programa de la compu.
   La misma herramienta corre en dos lugares y este archivo esconde la diferencia:
   - escritorio: la página la sirve el propio programa (http://127.0.0.1:47800/ondi/herr/<herramienta>/, o 47802 a 47809
     si ya había abierto un Ondi Scanner de antes, sin esta herramienta) y trae su clave
     en window.__ondiUI. Habla con /api/... sin emparejar.
   - web: la página está en unitytech.uy y habla con el programa abierto en la misma compu (127.0.0.1:47800) con el código
     de 6 números de su botón «Ondi web». Safari no deja: hace falta Chrome, Edge o Firefox.
   API: OndiPuente.modo · estado() · emparejar(codigo) · olvidar() · wifi() · bajar(so) · so */
(() => {
  if (window.OndiPuente) return;
  const URL0 = 'http://127.0.0.1:47800', LS = 'ondi.tec.cod';
  const ls = { get: k => { try { return localStorage.getItem(k); } catch (e) { return null; } }, set: (k, v) => { try { v == null ? localStorage.removeItem(k) : localStorage.setItem(k, v); } catch (e) {} } };
  const esc = !!window.__ondiUI && /^(127\.0\.0\.1|localhost)$/.test(location.hostname);   // el puerto suele ser 47800; si hay un Ondi Scanner viejo abierto, otro
  const ua = navigator.userAgent, movil = /iPhone|iPad|iPod|Android/i.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const so = movil ? 'movil' : /Win/i.test(navigator.platform || ua) ? 'win' : /Mac/i.test(navigator.platform || ua) ? 'mac' : 'otro';
  const safari = /Safari/.test(ua) && !/Chrome|Chromium|Edg|Firefox/.test(ua);
  const tiempo = ms => (AbortSignal.timeout ? AbortSignal.timeout(ms) : undefined);
  let cod = ls.get(LS) || '', est;

  // el programa explica lo que no le gustó (por ejemplo, una red mal escrita): se muestra eso y no solo el número
  async function textoError(r) { let t = ''; try { t = (await r.text()).trim(); const j = JSON.parse(t); t = j.error || j.texto || j.mensaje || t; } catch (e) {}
    return t && t.length < 300 && !/^</.test(t) ? t : 'Ondi Scanner contestó con un error (' + r.status + ').'; }

  async function pedir(ruta, op = {}) {
    const h = Object.assign({}, op.headers || {}); let url;
    if (esc) { url = ruta.replace(/^\//, '/api/'); h['X-Ondi-UI'] = window.__ondiUI; }
    else { url = URL0 + ruta; if (cod) h['X-Ondi-Codigo'] = cod; }
    const r = await fetch(url, Object.assign({}, op, { headers: h, signal: op.signal || tiempo(op.ms || 4000) }));
    if (r.status === 401 || r.status === 403) { const e = new Error(esc ? 'El programa no reconoció esta pantalla: cerrala y abrila de nuevo.' : 'El código de Ondi Scanner cambió: ponelo de nuevo.'); e.codigo = true; if (!esc) est = Object.assign({}, est, { emparejado: false }); throw e; }
    if (!r.ok) throw new Error(await textoError(r));
    return r.json();
  }

  // pedidos que contestan de a una línea JSON por vez (el escaneo): llama alLinea(objeto) con cada una, sin tiempo límite
  async function flujo(ruta, cuerpo, alLinea, signal) {
    const h = { 'Content-Type': 'application/json' }; let url;
    if (esc) { url = ruta.replace(/^\//, '/api/'); h['X-Ondi-UI'] = window.__ondiUI; } else { url = URL0 + ruta; if (cod) h['X-Ondi-Codigo'] = cod; }
    const r = await fetch(url, { method: 'POST', headers: h, body: JSON.stringify(cuerpo || {}), signal });
    if (r.status === 401 || r.status === 403) { const e = new Error(esc ? 'El programa no reconoció esta pantalla: cerrala y abrila de nuevo.' : 'El código de Ondi Scanner cambió: ponelo de nuevo.'); e.codigo = true; if (!esc) est = Object.assign({}, est, { emparejado: false }); throw e; }
    if (!r.ok || !r.body) throw new Error(await textoError(r));
    const lec = r.body.getReader(), dec = new TextDecoder(); let buf = '';
    for (;;) { const { value, done } = await lec.read(); if (done) break; buf += dec.decode(value, { stream: true }); let i;
      while ((i = buf.indexOf('\n')) >= 0) { const ln = buf.slice(0, i).trim(); buf = buf.slice(i + 1); if (ln) alLinea(JSON.parse(ln)); } }
    if (buf.trim()) alLinea(JSON.parse(buf.trim()));
  }

  // ¿está abierto el programa y se puede usar? → { abierto, emparejado, version, so, equipo, redes, safari }
  async function estado() {
    try {
      if (esc) { const e = await pedir('/estado'); est = Object.assign({ abierto: true, emparejado: true }, e); }
      else { const r = await fetch(URL0 + '/hola', { headers: cod ? { 'X-Ondi-Codigo': cod } : {}, signal: tiempo(2500) }); const e = await r.json(); est = Object.assign({ abierto: !!e.ok }, e, { emparejado: !!e.emparejado }); }
    } catch (e) { est = { abierto: false, emparejado: false }; }
    est.safari = !esc && safari; return est;
  }
  async function emparejar(c) { cod = String(c || '').replace(/\D/g, '').slice(0, 6); ls.set(LS, cod || null); return estado(); }
  function olvidar() { cod = ''; ls.set(LS, null); est = { abierto: est && est.abierto, emparejado: false }; }

  // la lectura del wifi de esta compu, por cada access point que se oye:
  // { fuente, exacto, actual: {ssid,bssid,rssi,canal,banda,ruido}, redes: [...], seq, t, permiso }
  // permiso: 'ubicacion' si el sistema esconde las redes (Mac con Localización apagada, Windows 11 24H2 con Ubicación apagada).
  async function wifi() {
    const w = await pedir('/wifi', { ms: 6000 });
    return w && !w.actual && (w.rssi != null || w.ssid) ? { actual: w, redes: [], seq: Date.now(), exacto: false } : w;
  }

  // dónde se baja Ondi Scanner para este sistema
  const DESC = '/ondi/scanner/descargas/';
  const bajar = s => (s || so) === 'mac' ? DESC + 'OndiScanner-Mac.zip' : DESC + 'OndiScanner.exe';

  // adentro del programa la página avisa que sigue abierta (si no, el programa se cierra solo a los 3 minutos)
  if (esc) { const latir = () => fetch('/api/estado', { headers: { 'X-Ondi-UI': window.__ondiUI } }).catch(() => {}); latir(); setInterval(latir, 5000); }

  window.OndiPuente = { get modo() { return esc ? 'escritorio' : 'web'; }, so, safari, movil, estado, emparejar, olvidar, wifi, bajar, pedir, flujo, get ultimo() { return est; } };
})();
