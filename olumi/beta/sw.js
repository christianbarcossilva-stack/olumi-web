// Olumi: guarda la app en el equipo para que abra aunque no haya señal. Siempre intenta la red primero.
const CACHE = 'olumi-beta-v156';
const SHELL = ['./', 'index.html', 'config.js', 'manifest.webmanifest', 'vendor/supabase.js', 'icono-192.png'];
self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL).catch(() => {})).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  // 1.58a: solo se borran las copias viejas de ESTA app. En el mismo dominio viven la Olumi oficial, Ondi y Kliva, cada una con la suya:
  // antes, cada actualización de la beta les borraba lo guardado y dejaban de abrir sin señal hasta volver a entrar con internet.
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k.startsWith('olumi-beta-') && k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', (e) => {
  const r = e.request, u = new URL(r.url);
  if (r.method !== 'GET' || u.origin !== self.location.origin) return;
  // 1.58a: desde la mudanza la base está en este mismo dominio (/base/…). Lo que contesta la base (datos, sesión, fotos) no pasa por acá:
  // nunca se guarda ni se devuelve una copia. Antes, si la base no contestaba, la app recibía la respuesta guardada de OTRA consulta
  // (incluso de otra empresa) como si fuera nueva, y trabajaba sobre datos viejos sin avisar «Sin señal». De eso se ocupa la app, con su copia por empresa.
  if (/^\/base\//.test(u.pathname) || r.headers.has('apikey') || r.headers.has('authorization')) return;
  // 1.52c: los modelos 3D y las librerías solo cambian con una versión nueva (y cada versión estrena su caché): se bajan una vez y después se usan del equipo
  if (/\/(3d|lib)\//.test(u.pathname)) { e.respondWith(caches.open(CACHE).then((c) => c.match(r).then((m) => m || fetch(r).then((res) => { if (res.ok) c.put(r, res.clone()); return res; })))); return; }
  e.respondWith(fetch(r).then((res) => {
    if (res.ok) { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(r, copy)).catch(() => {}); }
    return res;
  }).catch(() => caches.match(r, { ignoreSearch: true }).then((m) => m || (r.mode === 'navigate' ? caches.match('index.html') : Response.error()))));
});
