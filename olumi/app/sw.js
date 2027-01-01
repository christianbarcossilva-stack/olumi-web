// Olumi: guarda la app en el equipo para que abra aunque no haya señal. Siempre intenta la red primero.
const CACHE = 'olumi-app-v66';
// 1.62: también los colores (tema.js, fuera de la carpeta). De a uno: antes, si faltaba uno solo no se guardaba ninguno y la app no abría sin señal
const SHELL = ['estilo1-ed4a4025.css?v=1', 'estilo2-d55971f3.css?v=1', 'estilo3-a4fccf25.css?v=1', 'app-dd783a7c.js?v=1', './', 'index.html', 'config.js', 'manifest.webmanifest', 'vendor/supabase.js', 'icono-192.png', '../../tema.js?v=2', '../../seguridad.js?v=1', '../../idiomas.js?v=4',
  // 1.68: los relevamientos andan sin señal desde el primer día (el 3D se baja la primera vez que se abre)
  ...['relevar.js', 'lugar.js', 'armar.js', 'plano.js', 'equipos.js', 'paneles.js', 'empezar.js', 'relevar.css'].map((f) => 'relevar/' + f + '?v=3')];
self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => Promise.all(SHELL.map((u) => c.add(u).catch(() => {})))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  // 1.58a: solo se borran las copias viejas de ESTA app. En el mismo dominio viven la beta, Ondi y Kliva, cada una con la suya:
  // antes, cada actualización de Olumi les borraba lo guardado y dejaban de abrir sin señal hasta volver a entrar con internet.
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k.startsWith('olumi-app-') && k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
let malo = 0;
self.addEventListener('fetch', (e) => {
  const r = e.request, u = new URL(r.url);
  if (r.method !== 'GET' || u.origin !== self.location.origin) return;
  // 1.58a: desde la mudanza la base está en este mismo dominio (/base/…). Lo que contesta la base (datos, sesión, fotos) no pasa por acá:
  // nunca se guarda ni se devuelve una copia. Antes, si la base no contestaba, la app recibía la respuesta guardada de OTRA consulta
  // (incluso de otra empresa) como si fuera nueva, y trabajaba sobre datos viejos sin avisar «Sin señal». De eso se ocupa la app, con su copia por empresa.
  if (/^\/base\//.test(u.pathname) || r.headers.has('apikey') || r.headers.has('authorization')) return;
  // 1.52c: los modelos 3D y las librerías solo cambian con una versión nueva (y cada versión estrena su caché): se bajan una vez y después se usan del equipo
  if (/^\/olumi\/app\/((3d|lib)\/|(app|estilo)\d?-[0-9a-f]{8}\.(js|css)$)/.test(u.pathname)) { e.respondWith(caches.open(CACHE).then((c) => c.match(r).then((m) => m || fetch(r).then((res) => { if (res.ok) c.put(r, res.clone()); return res; })))); return; }
  // 1.62: con señal mala (hay red pero no contesta) se esperaba minutos con la pantalla en blanco. Si en 4 s no contestó, abre con lo guardado
  // y lo nuevo se sigue bajando atrás (queda para la próxima vez que se abra)
  const guardado = () => caches.match(r, { ignoreSearch: true }).then((m) => m || (r.mode === 'navigate' ? caches.match('index.html') : undefined));
  const red = fetch(r).then((res) => {
    if (res.ok) { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(r, copy)).catch(() => {}); }
    return res;
  });
  e.respondWith(new Promise((ok) => {
    let ya = false; const dar = (x) => { if (!ya && x) { ya = true; ok(x); } };
    const t = setTimeout(() => { malo = Date.now(); guardado().then(dar); }, Date.now() - malo < 30000 ? 1500 : 4000);   // ya se vio que la red no contesta: lo demás no espera tanto
    red.then((res) => { clearTimeout(t); dar(res); }).catch(() => { clearTimeout(t); guardado().then((m) => { dar(m); dar(Response.error()); }); });
  }));
});
