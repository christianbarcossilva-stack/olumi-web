// Olumi: guarda la app en el equipo para que abra aunque no haya señal. Siempre intenta la red primero.
const CACHE = 'olumi-app-v56';
const SHELL = ['./', 'index.html', 'config.js', 'manifest.webmanifest', 'vendor/supabase.js', 'icono-192.png'];
self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL).catch(() => {})).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  // 12/12: solo se borran las copias viejas de ESTA app. En el mismo dominio viven Ondi, Kliva y la beta, cada una con la suya:
  // antes, cada actualización de Olumi les borraba lo guardado y dejaban de abrir sin señal hasta volver a entrar con internet.
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k.startsWith('olumi-app-') && k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', (e) => {
  const r = e.request, u = new URL(r.url);
  if (r.method !== 'GET' || u.origin !== self.location.origin) return;
  // 12/12: desde la mudanza la base está en este mismo dominio (/base/…). Lo que contesta la base (datos, sesión, fotos) no pasa por acá:
  // nunca se guarda ni se devuelve una copia. Antes, si la red fallaba, la app recibía la respuesta guardada de otra consulta como si fuera nueva.
  if (/^\/base\//.test(u.pathname) || r.headers.has('apikey') || r.headers.has('authorization')) return;
  // 1.52c: los modelos 3D y las librerías solo cambian con una versión nueva (y cada versión estrena su caché): se bajan una vez y después se usan del equipo
  if (/\/(3d|lib)\//.test(u.pathname)) { e.respondWith(caches.open(CACHE).then((c) => c.match(r).then((m) => m || fetch(r).then((res) => { if (res.ok) c.put(r, res.clone()); return res; })))); return; }
  e.respondWith(fetch(r).then((res) => {
    if (res.ok) { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(r, copy)).catch(() => {}); }
    return res;
  }).catch(() => caches.match(r, { ignoreSearch: true }).then((m) => m || (r.mode === 'navigate' ? caches.match('index.html') : Response.error()))));
});
