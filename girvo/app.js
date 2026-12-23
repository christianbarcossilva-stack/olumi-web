// Girvo · la página: entrar, moverse entre secciones, Inicio, Flujos y Ejecuciones. El editor está en editor.js; agentes, módulos y
// conexiones en agentes.js; la base en base.js; la empresa y sus tablas en empresa.js. Todo habla con la base propia por funciones que
// revisan qué puede hacer quien entró en esa empresa.
const I = { cerrar: '<path d="M18 6 6 18M6 6l12 12"/>', recargar: '<path d="M20 11a8 8 0 1 0-2.3 5.7M20 4v7h-7"/>', salir: '<path d="M15 4h3a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-3M10 17l5-5-5-5M15 12H3"/>',
  atras: '<path d="M15 18l-6-6 6-6"/>', sig: '<path d="M9 18l6-6-6-6"/>', ok: '<path d="M5 12.5l4.5 4.5L19 7.5"/>', x: '<path d="M18 6 6 18M6 6l12 12"/>', alerta: '<path d="M12 4l9 16H3z"/><path d="M12 10v4M12 17.5v.5"/>',
  probar: '<path d="M8 5v14l11-7z"/>', guardar: '<path d="M5 4h11l3 3v13H5z"/><path d="M8 4v5h7V4M8 20v-6h8v6"/>', mas: '<path d="M12 5v14M5 12h14"/>', menos: '<path d="M5 12h14"/>',
  mano: '<path d="M8 13V5.5a1.5 1.5 0 0 1 3 0V11m0-5.5a1.5 1.5 0 0 1 3 0V11m0-4a1.5 1.5 0 0 1 3 0v6.5a6.5 6.5 0 0 1-6.5 6.5H10a5 5 0 0 1-4-2l-2.6-3.6a1.5 1.5 0 0 1 2.3-1.9L8 15"/>',
  bajar: '<path d="M12 4v11M7 10l5 5 5-5M5 20h14"/>', subir: '<path d="M12 15V4M7 9l5-5 5 5M5 20h14"/>', reloj: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>',
  copiar: '<rect x="8" y="8" width="12" height="12" rx="2.5"/><path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2"/>', dibujo: '<rect x="3" y="4" width="7" height="6" rx="2"/><rect x="14" y="14" width="7" height="6" rx="2"/><path d="M10 7h3a2 2 0 0 1 2 2v5"/>',
  enchufe: '<path d="M9 3v5M15 3v5M6.5 8h11v3a5.5 5.5 0 0 1-11 0zM12 16.5V21"/>',
  base: '<ellipse cx="12" cy="6" rx="7" ry="2.8"/><path d="M5 6v12c0 1.5 3.1 2.8 7 2.8s7-1.3 7-2.8V6M5 12c0 1.5 3.1 2.8 7 2.8s7-1.3 7-2.8"/>', lupa: '<circle cx="11" cy="11" r="6.5"/><path d="M16 16l4.5 4.5"/>',
  puntos: '<path d="M5 12h.01M12 12h.01M19 12h.01" stroke-width="3"/>', deshacer: '<path d="M8 8h7a5 5 0 0 1 0 10H9"/><path d="M11.5 4.5 8 8l3.5 3.5"/>', rehacer: '<path d="M16 8H9a5 5 0 0 0 0 10h6"/><path d="M12.5 4.5 16 8l-3.5 3.5"/>',
  ordenar: '<rect x="3" y="9" width="6" height="6" rx="1.5"/><rect x="15" y="3.5" width="6" height="6" rx="1.5"/><rect x="15" y="14.5" width="6" height="6" rx="1.5"/><path d="M9 12h3M12 6.5v11M12 6.5h3M12 17.5h3"/>',
  nota: '<path d="M5 4h14v10l-5 6H5z"/><path d="M19 14h-5v6"/>', archivo: '<rect x="3" y="4" width="18" height="5" rx="1.5"/><path d="M5 9v9a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V9M10 13h4"/>',
  ajustes: '<path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2"/><circle cx="9" cy="17" r="2"/>', idea: '<path d="M9 18h6M10 21h4M8.5 14.5a6 6 0 1 1 7 0c-.6.5-1 1.2-1 2H9.5c0-.8-.4-1.5-1-2z"/>',
  agente: '<rect x="5" y="8" width="14" height="11" rx="3"/><path d="M12 4v4M9 13v1.5M15 13v1.5M3 13v2M21 13v2"/>' };
const icon = (n, p = I) => `<svg viewBox="0 0 24 24" aria-hidden="true">${p[n] || ''}</svg>`;
// Los dibujos: cada uno es una grilla de 12 cuadritos, de la misma familia que el sol y la luna del interruptor de día y noche (/tema.js).
// Se muestran en «pixel suave» (elegido por Christian el 20/12): el escalón del pixel con las puntas redondeadas y sin bordes duros, así
// se ven bien a cualquier tamaño. El relieve va en capas: el canto (el dibujo corrido hacia abajo, más oscuro), una luz arriba y la cara.
const PIX = {
  inicio: ['.....##.....', '....####....', '...######...', '..########..', '.##########.', '############', '..########..', '..###..###..', '..###..###..', '..###..###..', '..###..###..'],
  flujos: ['.........###', '.....#######', '.....#...###', '.....#......', '###..#......', '######......', '###..#......', '.....#......', '.....#...###', '.....#######', '.........###'],
  ejecuciones: ['......####..', '.....####...', '....####....', '...####.....', '..#########.', '.#########..', '.....####...', '....####....', '...####.....', '..####......', '.###........'],
  agentes: ['.....##.....', '.....##.....', '.##########.', '############', '###..##..###', '###..##..###', '############', '############', '###......###', '############', '.##########.'],
  modulos: ['....###.....', '....###.....', '.#########..', '.#########..', '.#########..', '.###########', '.###########', '.#########..', '.#########..', '.###...###..', '.###...###..'],
  conexiones: ['...##..##...', '...##..##...', '...##..##...', '.##########.', '.##########.', '.##########.', '..########..', '...######...', '.....##.....', '.....##.....', '.....##.....'],
  base: ['.##########.', '############', '.##########.', '............', '.##########.', '############', '.##########.', '............', '.##########.', '############', '.##########.'],
  mas: ['#####..#####', '#####..#####', '#####..#####', '#####..#####', '............', '............', '#####..#####', '#####..#####', '#####..#####', '#####..#####', '............'],
  salir: ['#######.....', '##..........', '##.....#....', '##.....##...', '##..#######.', '##..########', '##..#######.', '##.....##...', '##.....#....', '##..........', '#######.....'] ,
  // Los de adentro: bloques del editor, flujos, plantillas, conexiones y módulos (mismos nombres que «iconos» de catalogo.json).
  wa:       ['..#######...', '.#########..', '###########.', '###########.', '##.##.##.##.', '###########.', '###########.', '.#########..', '.########...', '##..........', '#...........'],
  charla:   ['.##########.', '############', '##.......###', '############', '##.....#####', '############', '.##########.', '..###.......', '..##........', '..#.........', '............'],
  filtro:   ['############', '############', '.##########.', '..########..', '...######...', '....####....', '....####....', '....####....', '....####....', '....###.....', '....##......'],
  mic:      ['....####....', '...######...', '...######...', '...######...', '.#.######.#.', '.#.######.#.', '.#..####..#.', '..#......#..', '...######...', '.....##.....', '...######...'],
  reloj:    ['...######...', '.##########.', '.#####.####.', '######.#####', '######.#####', '######...###', '############', '.##########.', '.##########.', '...######...', '............'],
  hora:     ['...######...', '............', '...######...', '.##########.', '.#####.####.', '######.#####', '######...###', '############', '.##########.', '.##########.', '...######...'],
  buscar:   ['..#####.....', '.#######....', '###...###...', '##.....##...', '##.....##...', '###...###...', '.########...', '..#########.', '.......####.', '........####', '.........##.'],
  ia:       ['.....##.....', '.....##.....', '....####....', '.##########.', '.##########.', '....####....', '.....##..#..', '.....##.###.', '.......#####', '........###.', '.........#..'],
  rama:     ['.##.........', '.##.........', '.##.........', '.##.....#...', '.##.....##..', '.##########.', '..#########.', '........##..', '........#...', '............', '............'],
  olumi:    ['.##########.', '############', '############', '##........##', '############', '##......####', '############', '############', '.##########.', '............', '............'],
  freno:    ['.....##.....', '...######...', '.##########.', '############', '############', '##........##', '############', '############', '.##########.', '...######...', '.....##.....'],
  enviar:   ['..........##', '........####', '......######', '....########', '..#########.', '##########..', '..#######...', '....####....', '....###.....', '....##......', '....#.......'],
  agente:   ['....####..#.', '...######.##', '...######...', '...######...', '....####....', '............', '..########..', '.##########.', '############', '############', '############'],
  aviso:    ['.......###..', '......###...', '.....###....', '....###.....', '...########.', '..########..', '.....###....', '....###.....', '...###......', '..###.......', '..#.........'],
  datos:    ['############', '............', '########....', '............', '#####...#...', '........##..', '#########...', '........##..', '........#...', '............', '............'],
  web:      ['...######...', '.###.##.###.', '.##..##..##.', '############', '##...##...##', '##...##...##', '############', '.##..##..##.', '.###.##.###.', '...######...', '............'],
  modulo:   ['....###.....', '....###.....', '.#########..', '.#########..', '.#########..', '.###########', '.###########', '.#########..', '.#########..', '.###...###..', '.###...###..'],
  bucle:    ['........#...', '........##..', '.##########.', '.##.....##..', '.##.....#...', '............', '...#.....##.', '..##.....##.', '.##########.', '..##........', '...#........'],
  memoria:  ['..########..', '.##########.', '############', '.##########.', '#..........#', '############', '.##########.', '#..........#', '############', '.##########.', '..########..'],
  alto:     ['...######...', '..########..', '.#####.####.', '######.#####', '######.#####', '######.#####', '############', '######.#####', '.##########.', '..########..', '...######...'],
  falla:    ['.....##.....', '....####....', '....####....', '...##..##...', '...##..##...', '..###..###..', '..###..###..', '.##########.', '.####..####.', '############', '############'],
  responder:['...#........', '..##........', '.#########..', '##########..', '.##########.', '..##....###.', '...#.....##.', '..........##', '..........##', '............', '............'],
  nuevo:    ['.....##.....', '.....##.....', '....####....', '############', '.##########.', '..########..', '...######...', '...######...', '..###..###..', '..##....##..', '.#........#.'],
  correo:   ['############', '##........##', '###......###', '#.##....##.#', '#..##..##..#', '#...####...#', '#..........#', '#..........#', '############', '............', '............'],
  cada:     ['...#######.#', '..##.....###', '.##......###', '.##.....####', '............', '............', '####.....##.', '###......##.', '###.....##..', '#.#######...', '............'],
  flujo:    ['#####.......', '#####.......', '#####.......', '..#.........', '..#.........', '..#....#####', '..######...#', '.......#####', '............', '............', '............'],
  llamada:  ['.......#####', '.......#####', '...#...##.##', '...##..##.##', '#######.#.##', '#######.#.##', '...##..##.##', '...#...##.##', '.......#####', '.......#####', '............'],
  nota:     ['##########..', '##########..', '##.......##.', '##########..', '##.....###..', '##########..', '##########..', '##....######', '#######..##.', '#######.##..', '#######.#...']
};
// El contorno de un dibujo: recorre los bordes de la grilla dejando lo lleno a la derecha; donde dos cuadritos se tocan por la punta dobla
// a la izquierda, así quedan unidos. Devuelve cada vuelta como una lista de esquinas.
function contornos(g) {
  const hay = (x, y) => g[y]?.[x] === '#', E = new Map(), k = (x, y) => x + ',' + y;
  const pon = (x1, y1, x2, y2) => { const a = E.get(k(x1, y1)) || []; a.push({ x: x2, y: y2, u: false }); E.set(k(x1, y1), a); };
  g.forEach((r, y) => { for (let x = 0; x < r.length; x++) if (hay(x, y)) {
    if (!hay(x, y - 1)) pon(x, y, x + 1, y); if (!hay(x + 1, y)) pon(x + 1, y, x + 1, y + 1);
    if (!hay(x, y + 1)) pon(x + 1, y + 1, x, y + 1); if (!hay(x - 1, y)) pon(x, y + 1, x, y); } });
  const L = [];
  for (const [ini, sal] of E) for (const e0 of sal) { if (e0.u) continue;
    let [x, y] = ini.split(',').map(Number), e = e0; const P = [];
    while (!e.u) { e.u = true; const dx = e.x - x, dy = e.y - y, a = P.at(-1), b = P.at(-2);
      if (a && b && (a[0] - b[0]) * dy === (a[1] - b[1]) * dx) P.pop();          // sigue derecho: la esquina anterior sobra
      P.push([x, y]); x = e.x; y = e.y;
      const c = E.get(k(x, y)); e = c.find(n => n.x - x === dy && n.y - y === -dx) || c[0]; }
    const n = P.length, a = P[n - 1], b = P[0], c = P[1]; if ((b[0] - a[0]) * (c[1] - b[1]) === (b[1] - a[1]) * (c[0] - b[0])) P.shift();
    L.push(P); }
  return L;
}
// De las esquinas al trazo: cada punta se redondea un tercio de cuadrito (o la mitad del tramo, si es más corto).
function trazo(g) {
  const f = v => +v.toFixed(2); let d = '';
  for (const P of contornos(g)) { const n = P.length, at = i => P[(i + n) % n];
    const len = P.map((p, i) => Math.abs(at(i + 1)[0] - p[0]) + Math.abs(at(i + 1)[1] - p[1])), corte = len.map(l => Math.min(.3, l / 2));
    for (let i = 0; i < n; i++) { const p = P[i], a = at(i - 1), b = at(i + 1), j = (i - 1 + n) % n;
      d += (i ? 'L' : 'M') + f(p[0] + (a[0] - p[0]) / len[j] * corte[j]) + ' ' + f(p[1] + (a[1] - p[1]) / len[j] * corte[j])
        + 'Q' + f(p[0]) + ' ' + f(p[1]) + ' ' + f(p[0] + (b[0] - p[0]) / len[i] * corte[i]) + ' ' + f(p[1] + (b[1] - p[1]) / len[i] * corte[i]); }
    d += 'Z'; }
  return d;
}
const pix = n => pix[n] ||= (() => { const d = trazo(PIX[n]);
  return `<svg class="pix" viewBox="0 0 12 12" aria-hidden="true"><path class="canto2" d="${d}" transform="translate(0 1.25)"/><path class="canto" d="${d}" transform="translate(0 1)"/><path class="canto" d="${d}" transform="translate(0 .7)"/><path class="luz" d="${d}"/><path class="cara" d="${d}" transform="translate(0 .35)"/></svg>`; })();
// La tecla: el dibujo apoyado en una pieza con relieve. --c es su color de noche y --cd el de día; sin color queda gris (Más, Salir).
// El símbolo de un bloque: en pixeles si tiene dibujo; si no (un ícono nuevo del catálogo), el de línea.
const glifo = n => PIX[n] ? pix(n) : icon(n, S.cat.iconos);
const tinta = v => v?.[3] ? `--c:${v[3]};--cd:${v[4]}` : '';
const tecla = (n, v, cl = '') => `<span class="tecla${cl ? ' ' + cl : ''}"${tinta(v) ? ` style="${tinta(v)}"` : ''}>${pix(n)}</span>`;
const MAC = /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent), ATAJO = (MAC ? '⌘' : 'Ctrl ') + 'K';
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const CFG = window.OLUMI_CONFIG, sb = window.supabase.createClient(CFG.supabaseUrl, CFG.supabaseAnonKey, { auth: { persistSession: true, autoRefreshToken: true } });
const S = { d: null, vista: 'inicio', filtro: 'todo', cat: null, f: null, def: null, pub: null, sel: null, corrida: null, tab: 'dibujo', zoom: 1, mover: false, siguiendo: null, fq: '', fe: '', farch: false };
const $ = s => document.querySelector(s);
const nuevo = () => (typeof Nuevo === 'object' ? Nuevo : null);   // lo nuevo detrás del interruptor (nuevo.js), si está cargado
const sinTildes = t => String(t || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
const CORR = { listo: ['Terminó', 'var(--pass)'], curso: ['En curso', 'var(--acc-ink)'], espera: ['Espera tu aprobación', 'var(--warn)'], reintenta: ['Reintentando', 'var(--warn)'], error: ['Error', 'var(--deny)'] };
const EFECTO = { whatsapp: 'Mandar un WhatsApp', 'whatsapp:aviso': 'Avisarle al equipo por WhatsApp', 'olumi:registrar': 'Crear o sumar el pedido en Olumi', web: 'Pedido web', flujo: 'Arrancar otro flujo' };

// Si lo que falló fue un permiso, se dice eso y no «no se pudo».
sb.rpc = (llamar => async (...a) => { const r = await llamar(...a); if (S.yo && r.error && /sin_permiso/.test(r.error.message)) { toast('Tu cuenta no puede hacer eso. Pedíselo a quien administra Girvo en tu empresa.'); toast.fijo = Date.now() + 1500; } return r; })(sb.rpc.bind(sb));
function toast(t) { if (Date.now() < toast.fijo && /^No se pud/.test(t)) return; const el = $('#toast'); el.textContent = t; el.classList.add('on'); clearTimeout(toast.t); toast.t = setTimeout(() => el.classList.remove('on'), 3400); }
const ahora = () => Date.parse(S.d?.ahora || new Date()) + (Date.now() - (S.reloj || Date.now()));
const hace = iso => { if (!iso) return 'nunca'; const s = Math.max(0, (ahora() - Date.parse(iso)) / 1000);
  return s < 60 ? `hace ${Math.round(s)} s` : s < 3600 ? `hace ${Math.round(s / 60)} min` : s < 86400 ? `hace ${Math.round(s / 3600)} h` : new Date(iso).toLocaleDateString('es-UY', { day: 'numeric', month: 'short' }); };
const hora = iso => new Date(iso).toLocaleTimeString('es-UY', { hour: '2-digit', minute: '2-digit', hour12: false });
const fecha = iso => new Date(iso).toLocaleString('es-UY', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', hour12: false });
const cuando = iso => (new Date(iso).toDateString() === new Date(ahora()).toDateString() ? hora(iso) : new Date(iso).toLocaleDateString('es-UY', { day: 'numeric', month: 'short' }));
const usd = n => 'US$ ' + Number(n || 0).toLocaleString('es-UY', { minimumFractionDigits: 2, maximumFractionDigits: Number(n) && Number(n) < 0.01 ? 4 : 2 });
const dur = ms => ms < 1000 ? `${ms} ms` : ms < 60e3 ? `${(ms / 1000).toFixed(1).replace('.', ',')} s` : `${Math.round(ms / 60e3)} min`;
const peso = b => b < 1024 ? b + ' B' : b < 1048576 ? (b / 1024).toFixed(0) + ' KB' : b < 1073741824 ? (b / 1048576).toFixed(1).replace('.', ',') + ' MB' : (b / 1073741824).toFixed(2).replace('.', ',') + ' GB';
const vivo = () => S.d?.motor && ahora() - Date.parse(S.d.motor.visto) < 120e3;
const bloque = k => S.cat.bloques[k] || { titulo: k, categoria: 'hacer', grupo: 'conectar', icono: '', campos: [], salidas: ['sigue'], ayuda: 'Bloque que esta versión de la página no conoce.' };
const colorDe = k => S.cat.grupos[bloque(k).grupo]?.c || 'var(--acc)';
const ajustesDe = n => Object.assign(Object.fromEntries(bloque(n.bloque).campos.map(c => [c.k, structuredClone(c.d)])), structuredClone(n.ajustes || {}));
const igual = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const teja = (k, ch) => `<span class="teja${ch ? ' ch' : ''}" style="--g:${colorDe(k)}">${glifo(bloque(k).icono)}</span>`;
const disparoDe = bs => (bs || []).find(k => S.cat.bloques[k]?.categoria === 'cuando') || 'disparo.aviso';

// Las corridas: todos los pasos que dio un mismo mensaje, de principio a fin.
function corridas(pasos) {
  const m = new Map();
  for (const p of pasos) { const k = p.corrida || 'x' + p.id; if (!m.has(k)) m.set(k, { id: k, pasos: [] }); m.get(k).pasos.push(p); }
  return [...m.values()].map(c => {
    c.pasos.sort((a, b) => Date.parse(a.creado) - Date.parse(b.creado) || a.id - b.id);
    const u = c.pasos.at(-1), d = u.detalle || {};
    c.inicio = c.pasos[0].creado; c.fin = u.creado; c.prueba = c.pasos.some(p => p.detalle?.prueba); c.sombra = c.pasos.some(p => p.detalle?.sombra);
    c.gasto = c.pasos.reduce((a, p) => a + Number(p.gasto ?? p.gasto_usd ?? 0), 0);
    c.estado = u.estado === 'error' ? (d.final || u.reintentable ? 'error' : 'reintenta') : u.estado === 'ok' ? 'curso' : u.estado === 'espera' ? 'espera' : 'listo';
    c.flujo = u.flujo; c.empresa = u.empresa; c.flujo_id = u.flujo_id;
    return c;
  }).sort((a, b) => Date.parse(b.fin) - Date.parse(a.fin));
}
const nombrePaso = (p, def) => def?.nodos.find(n => n.id === p.nodo)?.nombre || (p.paso === 'agente' ? 'Agente' : bloque(p.paso || p.bloque).titulo);

function gate(msg = '', codigo) {
  document.body.className = 'fuera';
  $('#app').innerHTML = `<form class="gate" id="login"><img src="/girvo/icono.svg" alt="" width="44" height="44" style="border-radius:12px">
    <h1>Girvo</h1>${codigo ? `<p>Escribí el código de 6 números de tu aplicación de verificación.</p>
    <label>Código<input name="codigo" inputmode="numeric" autocomplete="one-time-code" pattern="[0-9 ]{6,7}" maxlength="7" required autofocus></label>` : `<p>Flujos y agentes de tu empresa. Entrá con tu cuenta de Olumi.</p>
    <label>Email<input type="email" name="email" autocomplete="username" required></label>
    <label>Contraseña<input type="password" name="password" autocomplete="current-password" required></label>`}
    <p class="err" role="alert">${esc(msg)}</p><button class="btn pri" type="submit">Entrar</button>${codigo ? '<button class="btn" type="button" data-act="salir">Usar otra cuenta</button>' : ''}</form>`;
}

// La web pública (/girvo/) muestra «Abrir tu Girvo» a quien ya entró en este navegador.
const marca = v => { try { v ? localStorage.setItem('girvo.admin', '1') : localStorage.removeItem('girvo.admin'); } catch {} };
// Quién entró y en qué empresas. Con el motor de antes (sin auto_yo) solo entra Unity Tech.
async function quienSoy() {
  const { data, error } = await sb.rpc('auto_yo'); if (!error) return { ...data, nueva: true };
  const { data: u } = await sb.rpc('is_platform_admin'); return { unity: !!u, nivel: u ? 4 : 0 };
}
const leerCatalogo = () => fetch('/girvo/catalogo.json?v=5').then(r => r.json()).then(c => nuevo()?.on ? Nuevo.catalogo(c) : c).catch(() => null);
async function start() {
  const { data: { session } } = await sb.auth.getSession();
  if (!session) { marca(0); return gate(); }
  const [yo, cat, panel] = await Promise.all([quienSoy(), leerCatalogo(), sb.rpc('auto_panel')]);      // todo junto: la página abre en un solo viaje
  marca(yo.nivel);
  if (yo.codigo) return gate('', true);
  if (!yo.nivel) return gate('Tu cuenta todavía no tiene Girvo. Pedíselo a quien administra Olumi en tu empresa.');
  if (!cat) return gate('No se pudo leer el catálogo de bloques. Recargá la página.');
  S.yo = yo; S.cat = cat; if (nuevo()?.on) Nuevo.montar();   // lo nuevo, solo con el interruptor (nuevo.js)
  if (yo.nivel < 4 && !Emp.on) { const i = VISTAS.findIndex(v => v[0] === 'base'); if (i > 0) VISTAS.splice(i, 1); }     // la base del servidor es de Unity Tech
  document.body.classList.remove('fuera'); if (!Barra.listo) { Barra.listo = true; Barra.iniciar(); }
  recibir(panel);
  if (!S.d) return gate('No se pudo leer Girvo en la base. Probá de nuevo en un momento.');
  await ruta(); if (Con.on) Con.volver();
  clearInterval(start.reloj); start.reloj = setInterval(() => { if (document.visibilityState !== 'visible' || document.body.classList.contains('open') || S.siguiendo) return;
    S.f ? cargarFlujo(true) : Ag.abierto() ? Ag.refrescar() : S.vista === 'ejecuciones' ? (Ej.quieto() && Ej.cargar()) : ['base', 'tablero', 'empresa'].includes(S.vista) ? null : cargar(true, true); }, 15000);
}

// Rutas: #flujos, #ejecuciones, #agentes, #modulos, #conexiones, #base, #flujo=<id>, #agente=<id|nuevo>, #empresa=<id>. Sin nada: Inicio.
// Cada sección: ruta, nombre, dibujo y su color (de noche y de día). Los colores son los de los grupos de bloques del editor, más el ámbar del sol.
const VISTAS = [['inicio', 'Inicio', 'inicio', '#F0BE62', '#F59E0B'], ['flujos', 'Flujos', 'flujos', '#1FD1B2', '#0CB096'], ['ejecuciones', 'Ejecuciones', 'ejecuciones', '#FF8A3D', '#F2701D'], ['agentes', 'Agentes', 'agentes', '#A78BFA', '#8463EE'],
  ['modulos', 'Módulos', 'modulos', '#F28DB2', '#E25C93'], ['conexiones', 'Conexiones', 'conexiones', '#4ADE80', '#1FAE5B'], ['base', 'Base', 'base', '#6AA8FF', '#3B82F0']];
async function ruta() {
  const h = location.hash, id = (h.match(/flujo=([0-9a-f-]{36})/) || [])[1], ag = (h.match(/agente=([0-9a-f-]{36}|nuevo)/) || [])[1], em = Emp.on && (h.match(/empresa=([0-9a-f-]{36})/) || [])[1];
  document.body.classList.remove('open');
  if (ag) { S.f = S.def = null; S.vista = 'agentes'; document.body.classList.remove('flujo'); pintarRiel(); return Ag.abrir(ag); }
  Ag.cerrar();
  if (em) { S.f = S.def = null; S.vista = 'empresa'; document.body.classList.remove('flujo'); return Emp.abrir(em); }
  if (!id) {
    S.f = S.def = null; S.vista = (h.match(new RegExp('^#(' + VISTAS.slice(1).map(v => v[0]).join('|') + ')')) || [, 'inicio'])[1]; document.body.classList.remove('flujo');
    const solo = (h.match(/solo=(\w+)/) || [])[1]; if (solo && S.vista === 'ejecuciones') Ej.filtro({ solo });
    dibujar();
    if (S.vista === 'conexiones') { await Cx.cargar(); dibujar(); }
    if (Con.on && ['conexiones', 'modulos', 'agentes'].includes(S.vista)) { await Con.cargar(); dibujar(); }
    if (S.vista === 'ejecuciones') Ej.cargar();
    if (S.vista === 'base') Emp.on ? Emp.entrar() : Base.cargar();
    nuevo()?.alEntrar(S.vista);
    return;
  }
  S.vista = 'flujos'; pintarRiel();
  if (S.f?.id !== id) { S.f = null; S.sel = null; S.corrida = S.ir || null; S.tab = 'dibujo'; S.zoom = 0; }
  S.ir = null;
  await cargarFlujo();
}

async function cargar(callado, seguir) {
  const b = $('[data-act=recargar]'); b?.classList.add('gira');
  // El refresco de cada 15 segundos pide solo los pasos que no tiene; lo demás son números chicos.
  const tengo = seguir && S.yo?.nueva && S.d?.ejecuciones?.length ? S.d.ejecuciones : null, r = await sb.rpc('auto_panel', tengo ? { desde: Math.max(...tengo.map(e => e.id)) } : undefined);
  b?.classList.remove('gira');
  if (r.error) { if (!callado) toast('No se pudo leer el motor'); return; }
  recibir(r, tengo);
  if (!S.f && !Ag.abierto() && !['ejecuciones', 'base', 'tablero'].includes(S.vista) && !document.querySelector('.menu-pop') && !document.activeElement?.closest('.filtros')) dibujar(); else pintarRiel();
}

function recibir({ data }, tengo) {
  if (!data) return;
  S.d = { empresas: [], agentes: [], aprobaciones: [], modulos: [], serie: [], ...data }; if (tengo) S.d.ejecuciones = [...data.ejecuciones, ...tengo].slice(0, 200); S.reloj = Date.now(); Md.alCatalogo();
}

// La barra se puede poner a la izquierda, a la derecha, arriba o abajo (estas dos, flotante, como un dock), como la barra de tareas de Windows:
// se arrastra hasta el borde que uno quiera, o se elige con clic derecho o desde el buscador («barra»). Se acuerda en este navegador. En el teléfono va siempre abajo.
const Barra = (() => {
  const LUGARES = [['izq', 'a la izquierda'], ['der', 'a la derecha'], ['arriba', 'arriba'], ['abajo', 'abajo']], CL = ['riel-der', 'riel-arriba', 'riel-abajo'];
  let lugar = 'izq';
  try { const g = localStorage.getItem('girvo.riel'); if (LUGARES.some(([p]) => p === g)) lugar = g; } catch {}
  const telefono = () => matchMedia('(max-width:860px)').matches;
  function poner(p, guardar) {
    lugar = p; document.body.classList.remove(...CL); if (p !== 'izq') document.body.classList.add('riel-' + p);
    if (guardar) { try { localStorage.setItem('girvo.riel', p); } catch {} toast('Barra ' + LUGARES.find(l => l[0] === p)[1] + '. Arrastrala a otro borde cuando quieras.'); }
  }
  const borde = (x, y) => { const d = { izq: x, der: innerWidth - x, arriba: y, abajo: innerHeight - y }; return Object.keys(d).reduce((a, b) => d[b] < d[a] ? b : a); };
  function iniciar() {
    poner(lugar);
    const r = $('#riel');
    r.addEventListener('dragstart', e => e.preventDefault());
    r.addEventListener('contextmenu', e => { if (telefono()) return; e.preventDefault();
      menu(e.target.closest('a,button') || r.querySelector('.marca-a'), LUGARES.map(([p, n]) => ({ t: 'Barra ' + n, icono: p === lugar ? 'ok' : 'nada', f: () => poner(p, true) }))); });
    r.addEventListener('pointerdown', e => {
      if (e.button !== 0 || telefono() || e.target.closest('ut-tema')) return;
      const x0 = e.clientX, y0 = e.clientY; let fantasma = null;
      const mover = ev => {
        if (!fantasma) { if (Math.hypot(ev.clientX - x0, ev.clientY - y0) < 24) return;
          fantasma = document.createElement('div'); fantasma.className = 'riel-fantasma'; fantasma.setAttribute('aria-hidden', 'true'); document.body.append(fantasma); document.body.classList.add('moviendo-riel'); }
        fantasma.dataset.p = borde(ev.clientX, ev.clientY);
      };
      const soltar = ev => {
        removeEventListener('pointermove', mover); removeEventListener('pointerup', soltar); removeEventListener('pointercancel', soltar);
        if (!fantasma) return;
        const p = fantasma.dataset.p; fantasma.remove(); document.body.classList.remove('moviendo-riel');
        if (ev.type === 'pointerup') { if (p !== lugar) poner(p, true);
          const tragar = c => { c.preventDefault(); c.stopPropagation(); };   // lo que se soltó no cuenta como clic
          addEventListener('click', tragar, { capture: true, once: true }); setTimeout(() => removeEventListener('click', tragar, { capture: true }), 80); }
      };
      addEventListener('pointermove', mover); addEventListener('pointerup', soltar); addEventListener('pointercancel', soltar);
    });
  }
  return { LUGARES, poner, iniciar, lugar: () => lugar };
})();

// El riel de la izquierda (abajo en el teléfono): las secciones como teclas, la señal del motor, día o noche y salir. Buscar va arriba, en cada pantalla.
function pintarRiel() {
  const n = S.d?.aprobaciones?.length || 0, on = vivo(), rotas = S.d?.conexiones_rotas || 0;
  $('#riel').innerHTML = `<a href="#" draggable="false" aria-label="Girvo, inicio" class="marca-a solo-compu" title="Arrastrá la barra a cualquier borde, o clic derecho para elegir dónde va"><img class="marca" src="/girvo/icono.svg" alt="" draggable="false"></a>
    ${VISTAS.map((v, i) => `<a draggable="false" href="#${v[0] === 'inicio' ? '' : v[0]}" ${S.vista === v[0] ? 'aria-current="page"' : ''} class="${i > 3 ? 'solo-compu' : ''}" style="${tinta(v)}">${tecla(v[2])}${v[1]}${v[0] === 'inicio' && n ? `<i class="globo">${n}</i>` : v[0] === 'conexiones' && rotas ? `<i class="globo rojo">${rotas}</i>` : ''}</a>`).join('')}
    <button class="item-riel solo-tel" data-act="mas-menu" aria-haspopup="menu">${tecla('mas')}Más</button>
    <div class="abajo"><span class="senal" title="${S.d?.motor ? 'Motor ' + esc(S.d.motor.version) + ' · ' + hace(S.d.motor.visto) : 'El motor no está instalado'}"><i class="luz${on ? ' late' : ''}" style="--c:${on ? 'var(--pass)' : 'var(--deny)'}"></i>${on ? 'Motor en línea' : 'Motor sin señal'}</span>
      <ut-tema clave="girvo.tema" auto chico></ut-tema>
      <button class="item-riel" data-act="salir">${tecla('salir', null, 'ch')}Salir</button></div>`;
}
// El buscador de arriba: la misma pieza que en Olumi (pastilla al centro con su atajo; en el teléfono, la lupa sola). Abre el buscador general.
const buscador = () => `<button type="button" class="buscador" data-act="buscar-todo" aria-label="Buscar en Girvo" title="Buscar (${ATAJO} o /)">${icon('lupa')}<span>Buscar flujos, agentes, secciones…</span><kbd>${ATAJO}</kbd></button>`;
const titulo = (t, sub, der = '') => `<header class="cab"><h1>${t}</h1>${buscador()}<div class="der">${der}</div>${sub ? `<p>${sub}</p>` : ''}</header>`;
const estadoFlujo = f => `<span class="state" style="--c:${f.archivado ? 'var(--muted)' : !f.prendido ? 'var(--muted)' : f.modo === 'real' ? 'var(--pass)' : 'var(--warn)'}">${f.archivado ? 'Archivado' : !f.prendido ? 'Apagado' : f.modo === 'real' ? 'Funcionando' : 'En prueba'}</span>`;
const avisoMotor = () => { const d = S.d; return vivo() ? '' : `<div class="aviso" style="margin-bottom:18px">${icon('alerta')}<div><b>${d.motor ? 'El motor no da señal' : 'El motor todavía no está instalado en el servidor'}</b><br><span class="note">${d.motor ? `La última vez fue ${hace(d.motor.visto)}. Lo que llega queda esperando en la cola y sigue cuando vuelva.` : 'Los flujos y los agentes ya se pueden ver, armar y cambiar. Cuando se instale, empiezan a correr y lo que hagan aparece acá.'}</span></div></div>`; };

function dibujar() {
  if (!S.d) return;
  document.body.classList.remove('flujo'); pintarRiel();
  const cuerpo = { inicio: vistaInicio, flujos: vistaFlujos, ejecuciones: Ej.vista, agentes: Ag.lista, modulos: Md.lista, conexiones: Cx.vista, base: Emp.on ? Emp.vista : Base.vista, empresa: Emp.empresa, ...nuevo()?.vistas }[S.vista] || vistaInicio;
  const foco = document.activeElement?.id, pos = document.activeElement?.selectionStart;
  $('#app').innerHTML = avisoMotor() + cuerpo();
  if (foco && $('#' + foco)) { $('#' + foco).focus(); try { $('#' + foco).setSelectionRange(pos, pos); } catch { /* no es de texto */ } }
}

// Barras de los últimos 7 días: mensajes que pasaron y, arriba en rojo, los que terminaron con error.
function grafico(serie) {
  const W = 700, H = 150, base = 122, max = Math.max(1, ...serie.map(s => s.corridas)), an = 46, paso = W / serie.length;
  return `<svg class="grafico" viewBox="0 0 ${W} ${H}" role="img" aria-label="Mensajes por día en los últimos 7 días"><line x1="0" x2="${W}" y1="${base}" y2="${base}"/>${serie.map((s, i) => {
    const x = i * paso + (paso - an) / 2, h = Math.round(s.corridas / max * 96), he = Math.min(h, Math.round(s.errores / max * 96)), d = new Date(s.dia + 'T12:00:00');
    return `${h ? `<rect class="c" x="${x}" y="${base - h}" width="${an}" height="${h}" rx="6"/>` : `<rect class="c" x="${x}" y="${base - 2}" width="${an}" height="2" rx="1" style="opacity:.35"/>`}${he ? `<rect class="e" x="${x}" y="${base - h}" width="${an}" height="${Math.max(3, he)}" rx="6"/>` : ''}
      <text x="${x + an / 2}" y="${base - h - 7}" text-anchor="middle" style="${s.corridas ? 'fill:var(--fg);font-weight:600' : ''}">${s.corridas}</text><text x="${x + an / 2}" y="${H - 8}" text-anchor="middle">${i === serie.length - 1 ? 'hoy' : d.toLocaleDateString('es-UY', { weekday: 'short' }).replace('.', '')}</text>`; }).join('')}</svg>`;
}

function vistaInicio() {
  const d = S.d, err24 = d.flujos.reduce((a, f) => a + f.errores, 0), gastoTot = d.gasto.reduce((a, g) => a + Number(g.usd), 0), cola = d.cola || {};
  const cs = corridas(d.ejecuciones).slice(0, 8), andando = d.flujos.filter(f => f.prendido && !f.archivado).length;
  return titulo('Inicio', '', `<button class="round sm" data-act="recargar" aria-label="Actualizar" title="Actualizar">${icon('recargar')}</button>`) + `<div class="tira">
      <div><b><i class="luz${vivo() ? ' late' : ''}" style="--c:${vivo() ? 'var(--pass)' : 'var(--deny)'}"></i>${vivo() ? 'En línea' : d.motor ? 'Sin señal' : 'Sin instalar'}</b><span>Motor${d.motor ? ` ${esc(d.motor.version)}, ${hace(d.motor.visto)}` : ''} · ${andando} flujo${andando === 1 ? '' : 's'} prendido${andando === 1 ? '' : 's'}</span></div>
      <a href="#"><b style="${d.aprobaciones.length ? 'color:var(--warn)' : ''}">${d.aprobaciones.length}</b><span>Esperan tu aprobación</span></a>
      <a href="#ejecuciones&solo=error"><b style="${err24 ? 'color:var(--deny)' : ''}">${err24}</b><span>Errores en 24 h</span></a>
      <a href="#ejecuciones"><b>${cola.esperando || 0}</b><span>En la cola${cola.trabados ? ` · ${cola.trabados} trabado${cola.trabados > 1 ? 's' : ''}` : ''}</span></a>
      <div><b>${usd(gastoTot)}</b><span>IA este mes</span></div></div>
    ${d.conexiones_rotas ? `<a class="aviso" href="#conexiones" style="--c:var(--deny);margin-bottom:18px;text-decoration:none;color:inherit">${icon('enchufe')}<div><b>${d.conexiones_rotas === 1 ? 'Hay una conexión que dejó de andar' : `Hay ${d.conexiones_rotas} conexiones que dejaron de andar`}</b><br><span class="note">Lo que las use va a fallar hasta que se arreglen. Tocá para verlas.</span></div></a>` : ''}
    ${d.aprobaciones.length ? `<h2 class="sec">Esperan tu aprobación</h2><div class="list">${d.aprobaciones.map(a => `<div class="item">
      <div><h3>${esc(a.resumen)}</h3><div class="meta"><span>${esc(a.empresa)}</span>${a.flujo ? `<span>${esc(a.flujo)}</span>` : ''}<span>${hace(a.creado)}</span></div>
        ${a.detalle?.texto ? `<div class="burbuja" style="margin-top:10px">${esc(a.detalle.texto)}</div>` : ''}
        ${a.detalle?.args ? `<dl class="facts" style="margin-top:10px">${Object.entries(a.detalle.args).map(([k, v]) => `<dt>${esc({ titulo: 'Título', resumen: 'Resumen', tipo: 'Tipo', urgente: 'Urgente', empresa: 'Empresa', motivo: 'Motivo' }[k] || k)}</dt><dd>${esc(typeof v === 'object' ? JSON.stringify(v) : v === true ? 'sí' : v === false ? 'no' : v)}</dd>`).join('')}</dl>` : ''}
        ${a.detalle?.mensaje ? `<p class="note" style="margin-top:8px">Lo que escribió: «${esc(a.detalle.mensaje)}»</p>` : ''}</div>
      <div class="acts"><button class="btn pri" data-act="decidir" data-id="${a.id}" data-si="1">${icon('ok')}Aprobar</button><button class="btn" data-act="decidir" data-id="${a.id}">Rechazar</button></div></div>`).join('')}</div>` : ''}
    <div class="dos"><div class="cuadro"><h2 class="sec">Los últimos 7 días</h2>${grafico(d.serie?.length ? d.serie : Array.from({ length: 7 }, (_, i) => ({ dia: new Date(Date.now() - (6 - i) * 864e5).toISOString().slice(0, 10), corridas: 0, errores: 0 })))}
        <div class="leyenda"><span><i style="--c:color-mix(in srgb,var(--acc) 70%,transparent)"></i>Mensajes que pasaron</span><span><i style="--c:var(--deny)"></i>Con error</span></div></div>
      <div class="cuadro"><h2 class="sec">IA por empresa <small>este mes</small></h2>${d.gasto.length ? d.gasto.map(g => { const p = Math.min(100, g.usd / g.tope * 100);
        return `<div style="display:grid;gap:6px;margin-bottom:12px"><div class="meta" style="justify-content:space-between"><b style="color:var(--fg)">${esc(g.empresa)}</b><span>${usd(g.usd)} de ${usd(g.tope)}</span></div>
          <div class="barra"><i style="width:${p}%;--c:${p >= 100 ? 'var(--deny)' : p >= 75 ? 'var(--warn)' : 'var(--acc)'}"></i></div></div>`; }).join('') + '<p class="note">Al llegar al tope el motor sigue sin IA; nunca se pasa.</p>'
        : '<p class="note">Todavía no se usó IA este mes. Cada empresa tiene su tope: al llegar, el motor sigue sin IA y nunca se pasa.</p>'}</div></div>
    <h2 class="sec">Lo último que pasó <a class="enlace der" href="#ejecuciones">Ver todas las ejecuciones</a></h2>
    <div class="log">${cs.length ? cs.map(c => filaCorrida(c, true)).join('') : `<div class="empty">Sin actividad todavía. Cuando entre un mensaje, acá se ve cada uno con todos sus pasos.</div>`}</div>`;
}

const chispa = sem => { const m = Math.max(1, ...(sem || [])); return `<svg class="chispa" viewBox="0 0 84 30" aria-hidden="true">${(sem || [0, 0, 0, 0, 0, 0, 0]).map((n, i) => { const h = n ? Math.max(3, Math.round(n / m * 26)) : 2; return `<rect class="${n ? '' : 'cero'}" x="${i * 12 + 1}" y="${28 - h}" width="9" height="${h}" rx="2.5"/>`; }).join('')}</svg>`; };
function vistaFlujos() {
  const d = S.d, q = sinTildes(S.fq), L = d.flujos.filter(f => (S.farch ? f.archivado : !f.archivado) && (!S.fe || f.org === S.fe) && (!q || sinTildes(f.nombre + ' ' + f.descripcion + ' ' + f.empresa).includes(q)));
  const arch = d.flujos.filter(f => f.archivado).length;
  return titulo('Flujos', 'Cada flujo es un dibujo de pasos: arranca con un disparador y sigue por las flechas. Nacen apagados y en prueba.', Emp.mias(2).length ? `<button class="btn pri" data-act="flujo-nuevo">${icon('mas')}Nuevo flujo</button>` : '')
    + `<div class="filtros"><span class="busca">${icon('lupa')}<input class="inp" id="fq" placeholder="Buscar un flujo" value="${esc(S.fq)}" aria-label="Buscar un flujo"></span>
      ${d.empresas.length > 1 ? `<select class="inp chico" id="fe" aria-label="Empresa"><option value="">Todas las empresas</option>${d.empresas.map(e => `<option value="${e.id}" ${S.fe === e.id ? 'selected' : ''}>${esc(e.nombre)}</option>`).join('')}</select>` : ''}
      ${arch ? `<span class="seg"><button data-farch="0" aria-pressed="${!S.farch}">En uso</button><button data-farch="1" aria-pressed="${S.farch}">Archivados (${arch})</button></span>` : ''}</div>
    <div class="log">${L.length ? L.map(f => `<div class="fl${f.prendido ? '' : ' apagado'}">${teja(disparoDe(f.bloques))}
        <div><h3><a href="#flujo=${f.id}">${esc(f.nombre || f.receta)}</a>${estadoFlujo(f)}${f.borrador ? '<span class="state" style="--c:var(--acc-ink)">Borrador sin publicar</span>' : ''}${f.fallas >= 3 ? `<span class="state" style="--c:var(--deny)">Falló ${f.fallas} veces seguidas</span>` : ''}</h3>
          <div class="meta"><span>${esc(f.empresa)}</span><span>${bloque(disparoDe(f.bloques)).titulo}</span><span>${f.pasos} pasos</span><span>${f.hoy} mensaje${f.hoy === 1 ? '' : 's'} en 24 h</span>${f.errores ? `<span style="color:var(--deny)">${f.errores} con error</span>` : ''}<span>Último: ${hace(f.ultima)}</span></div>
          ${f.descripcion ? `<p class="note" style="margin-top:4px">${esc(f.descripcion)}</p>` : ''}</div>
        <span title="Mensajes por día, últimos 7 días">${chispa(f.semana)}</span>
        <div class="acts"><button class="round sm" data-act="menu-flujo" data-id="${f.id}" aria-label="Más opciones de ${esc(f.nombre)}" aria-haspopup="menu">${icon('puntos')}</button></div></div>`).join('')
      : `<div class="empty">${d.flujos.length ? 'Ningún flujo coincide con lo que buscás.' : 'Todavía no hay flujos. Tocá «Nuevo flujo» para armar el primero desde una plantilla, en blanco o trayéndolo de n8n.'}</div>`}</div>`;
}

// Menú flotante al lado de un botón. Se cierra al tocar afuera.
function menu(boton, items) {
  document.querySelector('.menu-pop')?.remove();
  const m = document.createElement('div'); m.className = 'menu-pop'; m.setAttribute('role', 'menu');
  m.innerHTML = items.filter(Boolean).map(x => x === '-' ? '<hr>' : `<button role="menuitem" class="${x.peligro ? 'peligro' : ''}" data-i="${items.indexOf(x)}">${x.tecla || icon(x.icono || 'sig')}${esc(x.t)}</button>`).join('');
  document.body.append(m);
  const r = boton.getBoundingClientRect(), abajo = r.bottom + 6 + m.offsetHeight <= innerHeight - 10;   // si abajo no entra, se abre hacia arriba (no tapa la barra del teléfono)
  m.style.top = Math.max(10, abajo ? r.bottom + 6 : r.top - m.offsetHeight - 8) + scrollY + 'px'; m.style.left = Math.max(10, Math.min(innerWidth - m.offsetWidth - 10, r.right - m.offsetWidth)) + scrollX + 'px';
  m.onclick = ev => { const b = ev.target.closest('[data-i]'); if (!b) return; m.remove(); items[Number(b.dataset.i)].f(); };
  setTimeout(() => addEventListener('pointerdown', function f(ev) { if (!m.contains(ev.target)) { m.remove(); removeEventListener('pointerdown', f, true); } }, true), 0);
}
function menuFlujo(boton, f) {
  const n = Emp.nivel(f.org);
  menu(boton, [{ t: 'Abrir', icono: 'dibujo', f: () => (location.hash = 'flujo=' + f.id) },
    n >= 3 && !f.archivado && { t: f.prendido ? 'Apagar' : 'Prender', icono: f.prendido ? 'x' : 'probar', f: () => prender(f) },
    n >= 3 && f.prendido && { t: f.modo === 'real' ? 'Volver a prueba' : 'Pasar a funcionando', icono: 'ok', f: () => modo(f) },
    n >= 2 && { t: Emp.mias(2).length > 1 ? 'Copiar (a esta u otra empresa)' : 'Hacer una copia', icono: 'copiar', f: () => flujoNuevo(f) }, n >= 3 && '-',
    n >= 3 && { t: f.archivado ? 'Sacar del archivo' : 'Archivar', icono: 'archivo', peligro: !f.archivado, f: () => archivar(f) }]);
}
const prender = f => f.prendido
  ? confirmar('Apagar el flujo', `<b>${esc(f.nombre)}</b> de ${esc(f.empresa)} deja de atender mensajes nuevos. Lo que estaba esperando en la cola tampoco sigue.`, 'Apagar', () => cambiar(f.id, { prender: false }, 'Flujo apagado'))
  : cambiar(f.id, { prender: true }, 'Flujo prendido');
const modo = f => f.modo === 'real'
  ? cambiar(f.id, { nuevo_modo: 'sombra' }, 'Vuelve a prueba: no manda nada')
  : confirmar('Pasar a funcionando', `Desde ahora <b>${esc(f.nombre)}</b> de ${esc(f.empresa)} va a mandar mensajes y crear pedidos de verdad. Antes conviene haber mirado en «Ejecuciones» qué habría hecho.`, 'Pasar a funcionando', () => cambiar(f.id, { nuevo_modo: 'real' }, 'Funcionando'));
const archivar = f => f.archivado
  ? sb.rpc('auto_flujo_archivar', { flujo: f.id, archivar: false }).then(async ({ error }) => { toast(error ? 'No se pudo' : 'Volvió a la lista, apagado'); await cargar(true); if (S.f) cargarFlujo(true); })
  : confirmar('Archivar el flujo', `<b>${esc(f.nombre)}</b> se apaga y sale de la lista. No se borra nada: sus versiones y su registro quedan, y lo podés volver a traer desde «Archivados».`, 'Archivar', async () => {
    const { error } = await sb.rpc('auto_flujo_archivar', { flujo: f.id, archivar: true }); if (error) { toast('No se pudo archivar'); return false; }
    toast('Archivado'); await cargar(true); if (S.f) { S.def = S.pub = null; location.hash = 'flujos'; } });

// Flujo nuevo: empresa, nombre y de dónde arranca (plantilla, en blanco o un archivo de n8n). Nace apagado y en prueba.
function flujoNuevo(copiar) {
  const emp = Emp.mias(2), pl = [...(Con.on ? [{ id: 'copiloto', nombre: 'Contárselo al copiloto', descripcion: 'Escribís lo que querés que haga, con tus palabras, y el copiloto arma el borrador.', b: 'ia.escribir' }] : []), ...(S.cat.plantillas || []), { id: 'blanco', nombre: 'En blanco', descripcion: 'Solo el disparador «Llega un aviso». Sumale los pasos que quieras.', b: 'disparo.aviso' },
    { id: 'n8n', nombre: 'Traer un flujo de n8n', descripcion: 'Elegís el archivo que se baja de n8n y Girvo arma el dibujo con sus bloques. Las claves no se copian.', b: 'flujo.llamar' }];
  confirmar(copiar ? 'Copiar el flujo' : 'Nuevo flujo', copiar ? `Se copia el dibujo publicado de «${esc(copiar.nombre)}». Nace apagado y en prueba; el paso «Agente» queda sin elegir si la empresa es otra.` : 'Elegí la empresa y de dónde arrancar. Nace apagado y en prueba: no hace nada hasta que lo prendas.', copiar ? 'Copiar' : 'Crear', async () => {
    const org = $('#n-org').value, nombre = $('#n-nombre').value.trim();
    if (!nombre) { toast('Ponele un nombre'); return false; }
    let r, informe = null;
    if (copiar) r = await sb.rpc('auto_flujo_copiar', { flujo: copiar.id, org, nombre });
    else {
      const id = document.querySelector('[name=pl]:checked').value;
      let dibujo;
      try {
        if (id === 'n8n') { const f = $('#n-archivo').files[0]; if (!f) { toast('Elegí el archivo de n8n'); return false; } const x = await deN8n(JSON.parse(await f.text())); if (!x) return false; dibujo = x.dibujo; informe = x; }
        else dibujo = ['blanco', 'copiloto'].includes(id) ? { v: 1, nodos: [{ id: 'aviso', bloque: 'disparo.aviso', nombre: 'Llega un aviso', x: 0, y: 0, ajustes: {} }], enlaces: [] } : await (await fetch(`/girvo/plantillas/${id}.json?v=2`)).json();
      } catch { toast(id === 'n8n' ? 'Ese archivo no es un flujo de n8n' : 'No se pudo leer la plantilla'); return false; }
      r = await sb.rpc('auto_flujo_crear', { org, nombre, dibujo: { ...dibujo, plantilla: id } });
    }
    if (r.error) { toast(/dibujo_invalido/.test(r.error.message) ? r.error.message.replace(/.*dibujo_invalido:\s*/, '') : 'No se pudo crear'); return false; }
    if (!copiar && document.querySelector('[name=pl]:checked')?.value === 'copiloto') sessionStorage.setItem('girvo.cop', r.data);
    if (informe) sessionStorage.setItem('girvo.informe', JSON.stringify({ id: r.data, filas: informe.filas }));
    toast(copiar ? 'Copiado: está apagado y en prueba' : 'Flujo creado: está apagado y en prueba'); await cargar(true); location.hash = 'flujo=' + r.data;
  }, `<label>Empresa<select class="inp" id="n-org">${emp.map(e => `<option value="${e.id}" ${e.id === (copiar?.org || S.fe || emp[0]?.id) ? 'selected' : ''}>${esc(e.nombre)}</option>`).join('')}</select></label>
    <label>Nombre<input class="inp" id="n-nombre" maxlength="80" value="${esc(copiar ? copiar.nombre + ' (copia)' : '')}" placeholder="Ej. Christian · WhatsApp"></label>
    ${copiar ? '' : `<div class="campo"><span>Arranca desde</span><div class="opciones">${pl.map((p, i) => `<label class="opcion"><input type="radio" name="pl" value="${p.id}" ${i ? '' : 'checked'}>${teja(p.b || 'disparo.aviso', true)}<span><b>${esc(p.nombre)}</b><small>${esc(p.descripcion)}</small>${p.id === 'n8n' ? '<input type="file" id="n-archivo" accept=".json,application/json" style="margin-top:8px;font-size:13px">' : ''}</span></label>`).join('')}</div></div>`}`);
}
// Un archivo de n8n → dibujo de Girvo (solo con bloques que esta página conoce) y el informe paso por paso.
async function deN8n(j) {
  if (!Array.isArray(j?.nodes)) { toast('Ese archivo no es un flujo de n8n'); return null; }
  const { importar } = await import('./importar-n8n.js?v=4'), r = importar(j);
  r.dibujo.nodos = r.dibujo.nodos.filter(n => S.cat.bloques[n.bloque]).map(n => ({ ...n, nombre: String(n.nombre || bloque(n.bloque).titulo).slice(0, 60) }));
  const ids = new Set(r.dibujo.nodos.map(n => n.id)); r.dibujo.enlaces = r.dibujo.enlaces.filter(e => ids.has(e.de) && ids.has(e.a));
  if (!r.dibujo.nodos.length) { toast('No se encontró ningún paso que Girvo pueda traer'); return null; }
  return r;
}
function verInforme(filas) {
  const E = { hay: ['Listo', 'var(--pass)'], revisar: ['Revisar a mano', 'var(--warn)'], falta: ['Falta en Girvo', 'var(--deny)'], sobra: ['No hace falta', 'var(--muted)'] };
  $('#sheet').innerHTML = `<div class="sheet-head"><h2>Lo que se trajo de n8n</h2><button class="round" data-act="cerrar" aria-label="Cerrar">${icon('cerrar')}</button></div>
    <div class="sheet-body"><p class="note">Cada nodo de n8n y el paso de Girvo que lo reemplaza. Las claves no se copian: se cargan en Conexiones. Lo que dice «Revisar a mano» era código: se arma con «Poner datos», «Calcular», «Si» o «Elegir camino».</p>
      <div class="log">${filas.map(x => `<div class="fila" style="cursor:default;grid-template-columns:1fr auto"><span class="q"><b>${esc(x.nodo)}</b><span style="white-space:normal">${x.bloque && x.bloque !== 'revisar' ? '→ ' + esc(bloque(x.bloque).titulo) : ''}${x.nota ? (x.bloque && x.bloque !== 'revisar' ? ' · ' : '') + esc(x.nota) : ''}</span></span><span class="state" style="--c:${(E[x.estado] || E.hay)[1]}">${(E[x.estado] || E.hay)[0]}</span></div>`).join('')}</div>
      <button class="btn" data-act="cerrar">Entendido</button></div>`;
  document.body.classList.add('open');
}

function filaCorrida(c, conFlujo, def) {
  const [t, col] = CORR[c.estado], u = c.pasos.at(-1);
  const que = c.estado === 'error' || c.estado === 'reintenta' ? `${nombrePaso(u, def)}: ${u.detalle?.error || 'error'}` : u.detalle?.resumen || nombrePaso(u, def);
  return `<button class="fila" data-act="corrida" data-id="${esc(c.id)}"><time>${cuando(c.inicio)}</time>
    <span class="q"><b>${esc(que)}</b><span>${conFlujo ? esc(c.empresa) + ' · ' + esc(c.flujo) + ' · ' : ''}${c.pasos.length} paso${c.pasos.length > 1 ? 's' : ''}${c.prueba ? ' · prueba' : c.sombra ? ' · en prueba' : ''}</span></span>
    <span class="state" style="--c:${col}">${t}</span></button>`;
}

// Una corrida paso por paso: qué hizo cada uno, qué habría mandado, y si falló, por qué y qué hacer.
function verCorrida(c, def) {
  if (!c) return toast('Esa ejecución ya no está en el registro');
  const [t, col] = CORR[c.estado], trabados = c.pasos.filter(p => p.reintentable && p.detalle?.final).length;
  $('#sheet').innerHTML = `<div class="sheet-head"><h2>${c.prueba ? 'Prueba' : 'Mensaje'} de las ${hora(c.inicio)}</h2><button class="round" data-act="cerrar" aria-label="Cerrar">${icon('cerrar')}</button></div>
    <div class="sheet-body"><dl class="facts"><dt>Estado</dt><dd><span class="state" style="--c:${col}">${t}</span></dd>${c.empresa ? `<dt>Flujo</dt><dd>${esc(c.empresa)} · ${esc(c.flujo)}</dd>` : ''}
      <dt>Cuándo</dt><dd>${fecha(c.inicio)}${hora(c.fin) !== hora(c.inicio) ? ` → ${hora(c.fin)}` : ''}</dd>${c.gasto ? `<dt>IA</dt><dd>${usd(c.gasto)}</dd>` : ''}
      ${c.sombra || c.prueba ? '<dt>Modo</dt><dd>En prueba: no mandó nada ni creó nada</dd>' : ''}</dl>
      <div style="display:flex;gap:8px;flex-wrap:wrap">${c.flujo_id && !(S.f && S.tab === 'dibujo') ? `<button class="btn" data-act="en-dibujo" data-id="${esc(c.id)}" data-flujo="${c.flujo_id || ''}">${icon('dibujo')}Ver en el dibujo</button>` : ''}
        ${trabados > 1 ? `<button class="btn" data-act="reintentar-corrida" data-id="${esc(c.id)}">${icon('recargar')}Reintentar los ${trabados} que fallaron</button>` : ''}</div>
      <ol class="linea">${c.pasos.map(p => pasoLinea(p, def)).join('')}</ol></div>`;
  document.body.classList.add('open');
}
const pistaHTML = d => (d?.pista ? `<p class="pista">${icon('idea')}<span>${esc(d.pista)}${/Conexiones/.test(d.pista) ? ' <a href="#conexiones">Ir a Conexiones</a>' : ''}</span></p>` : '');
function pasoLinea(p, def) {
  const d = p.detalle || {}, err = p.estado === 'error', esp = p.estado === 'espera', col = err ? (d.final || p.reintentable ? 'var(--deny)' : 'var(--warn)') : esp || d.fallo ? 'var(--warn)' : 'var(--pass)';
  const efectos = (d.efectos || []).map(x => typeof x === 'string' ? { nombre: x } : x), sal = d.salida && d.salida !== 'sigue' && S.cat.salidas[d.salida];
  return `<li><span class="ic" style="--c:${col}">${icon(err || d.fallo ? 'alerta' : esp ? 'reloj' : 'ok')}</span><div><b>${esc(nombrePaso(p, def))}</b> <span class="note">${hora(p.creado)}${p.ms ? ' · ' + dur(p.ms) : ''}</span>
    ${d.mensaje ? `<div class="burbuja" style="margin-top:6px">${esc(d.mensaje)}</div>` : ''}${d.resumen ? `<p>${esc(d.resumen)}</p>` : ''}${sal ? `<p class="note">Salió por «${esc(sal)}»</p>` : ''}
    ${err ? `<p class="err">${esc(d.error)}</p>${pistaHTML(d)}<p class="note" style="margin-top:6px">${d.final ? (p.reintentable ? 'No lo vuelve a probar solo: tocá «Reintentar» cuando esté arreglado.' : 'Ya no está en la cola.') : `Intento ${d.intento} de ${d.de || 4}: lo vuelve a probar solo.`}</p>` : ''}
    ${d.respuesta ? `<div class="burbuja" style="margin-top:6px">${esc(d.respuesta)}</div>` : ''}${(d.usadas || []).map(u => `<span class="uso">${esc(u.resumen)}</span>`).join('')}
    <div class="det">${efectos.map(x => `<div><p class="note">${d.sombra ? 'Habría hecho: ' : ''}${esc(EFECTO[x.nombre] || x.nombre)}${x.a ? ' · a ' + esc(x.a) : ''}</p>${x.texto ? `<div class="burbuja">${esc(x.texto)}</div>` : ''}</div>`).join('')}
    <div style="display:flex;gap:10px;flex-wrap:wrap;align-items:center">${p.reintentable && d.final ? `<button class="btn chico pri" data-act="reintentar" data-id="${p.trabajo}">Reintentar</button>` : ''}
    <button class="enlace" data-act="datos" data-id="${p.id}">Ver datos</button></div><div id="datos-${p.id}"></div></div></div></li>`;
}
async function verDatos(id) {
  const box = $('#datos-' + id); if (!box) return;
  if (box.innerHTML) { box.innerHTML = ''; return; }
  const { data, error } = await sb.rpc('auto_paso', { ejecucion: Number(id) });
  if (error || !data) return toast('No se pudieron leer los datos');
  const datos = data.detalle?.datos;
  box.innerHTML = datos ? `<p class="note">Lo que había después de este paso (lo pueden usar los siguientes con {{nombre}}):</p><pre class="datos">${esc(JSON.stringify(datos, null, 2))}</pre>` : '<p class="note">Este paso no guardó datos.</p>';
}

function confirmar(titulo, texto, si, accion, extra = '') {
  $('#sheet').innerHTML = `<div class="sheet-head"><h2>${esc(titulo)}</h2><button class="round" data-act="cerrar" aria-label="Cerrar">${icon('cerrar')}</button></div>
    <div class="sheet-body"><p style="margin:0">${texto}</p>${extra}<div style="display:flex;gap:8px;flex-wrap:wrap"><button class="btn pri" id="si">${esc(si)}</button><button class="btn" data-act="cerrar">Cancelar</button></div></div>`;
  document.body.classList.add('open');
  $('#si').onclick = async () => { $('#si').disabled = true; if (await accion() !== false) { document.body.classList.remove('open'); if (document.activeElement?.closest('#sheet')) document.activeElement.blur(); } else if ($('#si')) $('#si').disabled = false; };
}
async function cambiar(id, cambios, ok) {
  const { error } = await sb.rpc('auto_cambiar', { flujo: id, ...cambios });
  if (error) return toast(/tope_flujos/.test(error.message) ? `Tu plan permite ${error.message.replace(/\D+/g, '')} flujos prendidos a la vez: apagá uno o pedile más a Unity Tech` : 'No se pudo cambiar');
  toast(ok); await cargar(true); if (S.f) await cargarFlujo(true);
}

// ── Ejecuciones: todo lo que pasó, con búsqueda y filtros; reintentar varias de una vez ──
const Ej = (() => {
  const E = { q: '', solo: 'todo', flujo: '', empresa: '', filas: null, sel: new Set(), fin: false, t: null };
  const SOLO = [['todo', 'Todo'], ['error', 'Con error'], ['espera', 'En curso'], ['real', 'De verdad'], ['prueba', 'Pruebas']];
  async function cargar(mas) {
    const antes = mas ? E.filas?.at(-1)?.fin : null;
    const { data, error } = await sb.rpc('auto_corridas', { buscar: E.q, solo: E.solo, flujo: E.flujo || null, empresa: E.empresa || null, antes: antes || null, limite: 50 });
    if (error) { if (!E.filas) E.filas = []; toast('No se pudieron leer las ejecuciones'); return pintar(); }
    E.filas = mas ? [...E.filas, ...data] : data; E.fin = data.length < 50;
    for (const id of [...E.sel]) if (!E.filas.some(f => f.id === id && f.trabados)) E.sel.delete(id);
    pintar();
  }
  const fila = f => { const [t, col] = CORR[f.estado] || CORR.listo, que = f.error ? `${f.bloque === 'agente' ? 'Agente' : bloque(f.bloque).titulo}: ${f.error}` : f.resumen || bloque(f.bloque).titulo;
    return `<div class="fila con-tilde" data-act="corrida-abrir" data-id="${f.id}" role="button" tabindex="0">${f.trabados ? `<input type="checkbox" class="tilde" data-ej="${f.id}" ${E.sel.has(f.id) ? 'checked' : ''} aria-label="Elegir para reintentar">` : '<span></span>'}<time>${cuando(f.inicio)}</time>
      <span class="q"><b>${esc(que)}</b><span>${esc(f.empresa)} · ${esc(f.flujo)} · ${f.pasos} paso${f.pasos > 1 ? 's' : ''}${f.prueba ? ' · prueba' : f.sombra ? ' · en prueba' : ''}${Number(f.gasto) ? ' · IA ' + usd(f.gasto) : ''}</span></span>
      <span class="state" style="--c:${col}">${t}</span></div>`; };
  function pintar() {
    const box = $('#ej-lista'); if (!box) return;
    box.innerHTML = !E.filas ? '<div class="empty">Cargando…</div>' : E.filas.length ? E.filas.map(fila).join('') : `<div class="empty">${E.q || E.solo !== 'todo' || E.flujo || E.empresa ? 'Nada coincide con lo que buscás.' : 'Sin ejecuciones todavía. Cada mensaje que pase por un flujo queda acá 30 días, con todos sus pasos.'}</div>`;
    $('#ej-pie').innerHTML = E.filas?.length && !E.fin ? '<button class="btn" data-act="ej-mas">Ver más</button>' : '';
    $('#ej-sel').innerHTML = E.sel.size ? `<button class="btn pri" data-act="ej-reintentar">${icon('recargar')}Reintentar ${E.sel.size === 1 ? 'la elegida' : 'las ' + E.sel.size + ' elegidas'}</button>` : '';
  }
  function vista() {
    const d = S.d;
    return titulo('Ejecuciones', 'Cada mensaje que pasó por un flujo, paso por paso. Se guardan 30 días.', '<span id="ej-sel"></span>')
      + `<div class="filtros"><span class="busca">${icon('lupa')}<input class="inp" id="ej-q" placeholder="Buscar en lo que hizo cada paso" value="${esc(E.q)}" aria-label="Buscar"></span>
        <span class="seg" role="group" aria-label="Filtrar por estado">${SOLO.map(([k, t]) => `<button data-ej-solo="${k}" aria-pressed="${E.solo === k}">${t}</button>`).join('')}</span>
        <select class="inp chico" id="ej-flujo" aria-label="Flujo"><option value="">Todos los flujos</option>${d.flujos.map(f => `<option value="${f.id}" ${E.flujo === f.id ? 'selected' : ''}>${esc(f.nombre)}</option>`).join('')}</select>
        ${d.empresas.length > 1 ? `<select class="inp chico" id="ej-emp" aria-label="Empresa"><option value="">Todas las empresas</option>${d.empresas.map(e => `<option value="${e.id}" ${E.empresa === e.id ? 'selected' : ''}>${esc(e.nombre)}</option>`).join('')}</select>` : ''}</div>
      <div class="log" id="ej-lista"><div class="empty">Cargando…</div></div><div id="ej-pie" style="display:flex;justify-content:center;margin-top:14px"></div>`;
  }
  async function abrir(id) {
    const { data, error } = await sb.rpc('auto_corrida', { corrida: id });
    if (error || !data?.length) return toast('No se pudo abrir esa ejecución');
    verCorrida(corridas(data)[0], null);
  }
  document.addEventListener('input', ev => { if (ev.target.id === 'ej-q') { E.q = ev.target.value; clearTimeout(E.t); E.t = setTimeout(() => cargar(), 350); } });
  document.addEventListener('change', ev => {
    if (ev.target.id === 'ej-flujo') { E.flujo = ev.target.value; cargar(); }
    if (ev.target.id === 'ej-emp') { E.empresa = ev.target.value; cargar(); }
    if (ev.target.dataset?.ej) { ev.target.checked ? E.sel.add(ev.target.dataset.ej) : E.sel.delete(ev.target.dataset.ej); pintar(); }
  });
  document.addEventListener('click', async ev => {
    const s = ev.target.closest('[data-ej-solo]'); if (s) { E.solo = s.dataset.ejSolo; document.querySelectorAll('[data-ej-solo]').forEach(b => b.setAttribute('aria-pressed', b === s)); return cargar(); }
    if (ev.target.closest('.tilde')) return;
    const t = ev.target.closest('[data-act]'); if (!t) return;
    if (t.dataset.act === 'corrida-abrir') abrir(t.dataset.id);
    if (t.dataset.act === 'ej-mas') cargar(true);
    if (t.dataset.act === 'ej-reintentar') { t.disabled = true; const { data, error } = await sb.rpc('auto_reintentar_corridas', { corridas: [...E.sel] }); toast(error ? 'No se pudo' : `${data} paso${data === 1 ? '' : 's'} de vuelta en la cola: el motor los intenta enseguida`); E.sel.clear(); cargar(); }
  });
  return { vista, cargar, abrir, quieto: () => !E.sel.size && document.activeElement?.id !== 'ej-q' && (E.filas?.length || 0) <= 50, filtro: o => Object.assign(E, o) };
})();

// ── Buscador general: Ctrl o ⌘ + K. Secciones, flujos, agentes y acciones ──
const Cmd = (() => {
  const cosas = () => [...VISTAS.map(v => ({ t: v[1], tecla: tecla(v[2], v, 'mini'), s: 'Sección', f: () => (location.hash = v[0] === 'inicio' ? '' : v[0]) })),
    ...(Emp.mias(2).length ? [{ t: 'Nuevo flujo', ic: 'mas', s: 'Acción', f: () => { location.hash = 'flujos'; setTimeout(() => flujoNuevo(), 60); } }, { t: 'Nuevo agente', ic: 'mas', s: 'Acción', f: () => (location.hash = 'agente=nuevo') }] : []),
    ...(Emp.on ? S.d.empresas.map(e => ({ t: e.nombre, ic: 'ajustes', s: 'Equipo, variables y topes', f: () => (location.hash = 'empresa=' + e.id) })) : []),
    ...(S.d?.flujos || []).filter(f => !f.archivado).map(f => ({ t: f.nombre, tecla: teja(disparoDe(f.bloques), true), s: 'Flujo · ' + f.empresa, f: () => (location.hash = 'flujo=' + f.id) })),
    ...(S.d?.agentes || []).map(a => ({ t: a.nombre, tecla: `<span class="teja ch" style="--g:#A78BFA">${glifo('agente')}</span>`, s: 'Agente · ' + a.empresa, f: () => (location.hash = 'agente=' + a.id) })),
    ...(matchMedia('(max-width:860px)').matches ? [] : Barra.LUGARES.filter(([p]) => p !== Barra.lugar()).map(([p, nombre]) => ({ t: 'Poner la barra ' + nombre, ic: 'sig', s: 'Barra', f: () => Barra.poner(p, true) })))];
  function pintar() { const q = sinTildes($('#cmd-q').value); L = cosas().filter(x => { const h = sinTildes(x.t + ' ' + x.s); return q.split(/\s+/).every(w => h.includes(w)); }).slice(0, 40); i = Math.min(i, Math.max(0, L.length - 1));
    $('#cmd-l').innerHTML = L.map((x, k) => `<li role="option" data-k="${k}" aria-selected="${k === i}">${x.tecla || icon(x.ic)}<span>${esc(x.t)}</span><small>${esc(x.s)}</small></li>`).join('') || '<li class="vacio">Nada con ese nombre</li>';
    $('#cmd-l [aria-selected=true]')?.scrollIntoView({ block: 'nearest' }); }
  let L = [], i = 0, antes = null;   // antes: dónde estaba el foco, para devolverlo al cerrar
  const cerrar = () => { $('#cmd').classList.remove('on'); if (antes?.isConnected) antes.focus({ preventScroll: true }); else $('#cmd-q').blur(); antes = null; };
  function abrir() { if (!S.d) return; antes = document.activeElement; $('#cmd').classList.add('on'); $('#cmd-q').value = ''; i = 0; pintar(); $('#cmd-q').focus(); }
  const ir = k => { const x = L[k]; if (!x) return; cerrar(); x.f(); };
  addEventListener('DOMContentLoaded', () => {
    $('#cmd-q').addEventListener('input', () => { i = 0; pintar(); });
    $('#cmd-q').addEventListener('keydown', ev => { if (ev.key === 'ArrowDown') { ev.preventDefault(); i = Math.min(L.length - 1, i + 1); pintar(); } if (ev.key === 'ArrowUp') { ev.preventDefault(); i = Math.max(0, i - 1); pintar(); } if (ev.key === 'Enter') { ev.preventDefault(); ir(i); } });
    $('#cmd').addEventListener('click', ev => { const li = ev.target.closest('[data-k]'); if (li) ir(Number(li.dataset.k)); else if (ev.target.id === 'cmd') cerrar(); });
  });
  return { abrir, cerrar, abierto: () => $('#cmd').classList.contains('on') };
})();

document.addEventListener('submit', async ev => {
  if (ev.target.id !== 'login') return; ev.preventDefault();
  const f = new FormData(ev.target), btn = ev.target.querySelector('button'); btn.disabled = true;
  if (f.has('codigo')) {                                            // la doble verificación de su cuenta de Olumi
    const { data } = await sb.auth.mfa.listFactors(), fa = data?.totp?.[0], r = fa ? await sb.auth.mfa.challengeAndVerify({ factorId: fa.id, code: String(f.get('codigo')).replace(/\D/g, '') }) : { error: true };
    return r.error ? gate('Ese código no es válido o ya venció. Probá con el que se ve ahora.', true) : start();
  }
  const { error } = await sb.auth.signInWithPassword({ email: f.get('email'), password: f.get('password') });
  btn.disabled = false;
  if (error) return gate('El email o la contraseña no coinciden.');
  start();
});
document.addEventListener('input', ev => { if (ev.target.id === 'fq') { S.fq = ev.target.value; dibujar(); } });
document.addEventListener('change', ev => { if (ev.target.id === 'fe') { S.fe = ev.target.value; dibujar(); } });
document.addEventListener('click', async ev => {
  const fa = ev.target.closest('[data-farch]'); if (fa) { S.farch = fa.dataset.farch === '1'; return dibujar(); }
  const t = ev.target.closest('[data-act]'); if (!t) return;
  const f = S.d?.flujos.find(x => x.id === t.dataset.id) || (S.f?.id === t.dataset.id ? S.f : null), a = t.dataset.act;
  if (a === 'cerrar') { document.body.classList.remove('open'); if (document.activeElement?.closest('#sheet')) document.activeElement.blur(); }
  if (a === 'recargar') cargar();
  if (a === 'salir') sb.auth.signOut().then(() => marca(0)).then(() => { S.d = null; gate(); });
  if (a === 'buscar-todo') Cmd.abrir();
  if (a === 'mas-menu') menu(t, [...VISTAS.slice(4).map(v => ({ t: v[1], tecla: tecla(v[2], v, 'mini'), f: () => (location.hash = v[0]) })), '-',
    { t: document.documentElement.dataset.theme === 'light' ? 'Pasar a noche' : 'Pasar a día', icono: 'reloj', f: () => { const m = document.documentElement.dataset.theme === 'light' ? 'dark' : 'light'; try { localStorage.setItem('girvo.tema', m); } catch { /* sin permiso */ } document.documentElement.dataset.theme = m; } },
    { t: 'Salir', icono: 'salir', f: () => sb.auth.signOut().then(() => marca(0)).then(() => gate()) }]);
  if (a === 'menu-flujo' && f) menuFlujo(t, f);
  if (a === 'corrida') { const lista = S.f ? S.f.pasos : S.d.ejecuciones; verCorrida(corridas(lista).find(c => c.id === t.dataset.id), S.f ? S.def : null); }
  if (a === 'en-dibujo') { document.body.classList.remove('open'); S.corrida = S.ir = t.dataset.id; S.tab = 'dibujo'; if (S.f?.id !== t.dataset.flujo && t.dataset.flujo) location.hash = 'flujo=' + t.dataset.flujo; else { S.ir = null; pintarCuerpo(); } }
  if (a === 'datos') verDatos(t.dataset.id);
  if (a === 'reintentar') { t.disabled = true; const { data, error } = await sb.rpc('auto_reintentar', { trabajo: Number(t.dataset.id) }); toast(error || !data ? 'No se pudo: ya no estaba en error' : 'Vuelve a la cola: el motor lo intenta enseguida'); S.f ? cargarFlujo(true) : cargar(true); }
  if (a === 'reintentar-corrida') { t.disabled = true; const { data, error } = await sb.rpc('auto_reintentar_corridas', { corridas: [t.dataset.id] }); toast(error ? 'No se pudo' : `${data} paso${data === 1 ? '' : 's'} de vuelta en la cola`); document.body.classList.remove('open'); S.f ? cargarFlujo(true) : S.vista === 'ejecuciones' ? Ej.cargar() : cargar(true); }
  if (a === 'flujo-nuevo') flujoNuevo();
  if (a === 'copiar') navigator.clipboard?.writeText(t.dataset.txt).then(() => toast('Copiado'), () => toast('No se pudo copiar'));
  if (a === 'decidir') { t.disabled = true; const si = !!t.dataset.si, { data, error } = await sb.rpc('auto_decidir', { aprobacion: Number(t.dataset.id), aprobar: si });
    toast(error || !data ? 'No se pudo: ya estaba decidido' : si ? 'Aprobado: sigue enseguida' : 'Rechazado: no se hace'); cargar(true); }
});
document.addEventListener('keydown', ev => {
  if ((ev.metaKey || ev.ctrlKey) && ev.key.toLowerCase() === 'k') { ev.preventDefault(); Cmd.abierto() ? Cmd.cerrar() : Cmd.abrir(); }
  if (ev.key === 'Escape' && Cmd.abierto()) { ev.stopImmediatePropagation(); Cmd.cerrar(); }
  if (ev.key === '/' && !ev.metaKey && !ev.ctrlKey && !ev.altKey && !Cmd.abierto() && !ev.target.closest?.('input,textarea,select,[contenteditable]') && !document.body.classList.contains('open')) { ev.preventDefault(); Cmd.abrir(); }
  if (ev.key === 'Enter' && ev.target.matches?.('[data-act=corrida-abrir]')) Ej.abrir(ev.target.dataset.id);
}, true);
addEventListener('hashchange', () => { if (S.f && typeof hayCambiosSinGuardar === 'function' && hayCambiosSinGuardar() && !location.hash.includes(S.f.id)) { /* el borrador ya está guardado o se guarda al salir */ guardarBorrador(true); } ruta(); });
