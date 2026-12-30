/* Portada 2027 de Unity Tech. La página se lee entera sin esto; acá está lo que se mueve:
   · la costura: divide la foto (obra) de la capa digital (software); las letras que la cruzan pasan de pincel a código
   · el borde negro que baja por toda la página, dibujado de una sola línea
   · los hilos elegidos, que arman el pedido de presupuesto
   Los trazos de los hilos salen de la misma cámara que la foto (servidor/web/portada-2027/), por eso calzan al píxel. */
(() => {
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)], D = document;
const CAB = /*TRAZOS*/0, CORTE = /*CORTE*/0, LUG = /*LUGAR*/0;
const quieto = matchMedia('(prefers-reduced-motion:reduce)').matches, ancha = matchMedia('(min-width:821px)'), baja = matchMedia('(min-width:821px) and (min-aspect-ratio:19/10)');
const el = (t, c, h) => { const e = D.createElement(t); if (c) e.className = c; if (h != null) e.innerHTML = h; return e; };
const esc = s => s.replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[c]);

/* ── letras: cada título que cruza la línea tiene encima dos copias iguales, una por lado (en hindi las letras se pegan: van por palabra) ── */
const partir = l => { const w = l.split(/\s+/); if (ancha.matches || l.length < 13 || w.length < 2) return [l]; let m = 1, g = 1e9; for (let i = 1; i < w.length; i++) { const k = Math.max(w.slice(0, i).join(' ').length, w.slice(i).join(' ').length); if (k < g) { g = k; m = i; } } return [w.slice(0, m).join(' '), w.slice(m).join(' ')]; };   // en el celular, renglones parejos
const juntar = L => baja.matches && L.length === 3 ? [L[0] + ' ' + L[1], L[2]] : L;   // en pantallas anchas y bajas, dos renglones en vez de tres
const enLetras = (r, parte) => juntar((r.children.length ? $$('span', r).map(x => x.textContent) : r.textContent.split('\n')).map(l => l.trim()).filter(Boolean)).flatMap(l => parte ? partir(l) : [l])
  .map(l => `<span class="ren">${l.split(/\s+/).map(p => `<span class="pal">${(/[\u0900-\u0dff]/.test(p) ? [p] : [...p]).map(c => `<i${c > '\u08ff' ? ' class="q"' : ''}>${esc(c)}</i>`).join('')}</span>`).join(' ')}</span>`).join('');
const ancho = e => [...e.textContent].reduce((n, c) => n + (c > '\u2e7f' ? 1.78 : c > '\u08ff' && c < '\u0980' ? .95 : 1), 0);   // chino e hindi salen con otra letra
const titulos = [];
function titulo(real, a, b, host, parte) {
  const t = { a, b, la: [], lb: [], px: 0, f: 1, ult: [] };
  t.armar = () => { a.innerHTML = b.innerHTML = enLetras(real, parte); if (host) host.style.setProperty('--lc', Math.max(...$$('.ren', a).map(ancho)).toFixed(1)); t.la = $$('i', a); t.lb = $$('i', b); t.ult = []; };
  t.pintar = (px, f) => { t.px = px; t.f = f;
    const cs = t.la.map(e => { const r = e.getBoundingClientRect(); return r.left + r.width / 2; });
    cs.forEach((c, i) => { let k = Math.min(1, Math.max(0, (c - px) / f + .5)); k = k * k * (3 - 2 * k); if (Math.abs(k - (t.ult[i] ?? -9)) < .012) return; t.ult[i] = k;
      for (const e of [t.la[i], t.lb[i]]) { e.style.setProperty('--c', (1 - k).toFixed(3)); e.style.setProperty('--k', k.toFixed(3)); e.style.setProperty('--w', Math.round(900 - 430 * k)); } }); };
  t.armar(); titulos.push(t);
  new MutationObserver(() => { t.armar(); t.pintar(t.px, t.f); }).observe(real, { childList: true, subtree: true, characterData: true });   // otro idioma: se arma de nuevo
  return t;
}

/* ── escenas: una foto y, del otro lado de la costura, lo que ve el software (mismo encuadre: calza al píxel) ── */
const nav = $('[data-nav]'), navB = nav.cloneNode(true); navB.classList.add('neg'); navB.inert = true; navB.setAttribute('aria-hidden', 'true'); navB.removeAttribute('data-nav'); $('.panel', navB).remove(); $$('[id]', navB).forEach(x => x.removeAttribute('id')); nav.after(navB);
const DATOS = { 1: ['Monitoreo', 'todo en línea'], 2: ['Servicio técnico', 'T-0153, firmado'], 3: ['Cableado de red', '48 puestos'], 4: ['Canalización', '84 m de recorrido'], 5: ['Racks', '14 U libres'], 6: ['Wifi', '41 equipos'], 7: ['Cámaras', '32 grabando'], 8: ['Puertas', 'entró Lucía, 08:31'], 9: ['Fibra óptica', 'enlace al depósito'], 10: ['Accesos y horarios', 'alta en 5 puertas'], 11: ['Software a medida', 'el tuyo'], 12: ['Automatización', '3 avisos mandados'] };
const pulso = (d, n, i) => `<path d="${d}" stroke="var(--n${n})"/><path class="p" style="--v:${(5.2 + (i * 37 % 11) * .42).toFixed(2)}s;animation-delay:-${(i * 53 % 17) * .5}s" d="${d}" stroke="var(--n${n})"/>`;
// nota del lugar: hilo, qué es, cómo está, dónde va el cartel (x, y), de dónde sale la guía, y y cómo va (d: en la columna de la derecha; una: en un renglón; x negativa: se cuenta desde el borde derecho del cartel)
const NOTAS = [[6, 'Enlace al otro galpón', 'en línea', 800, 122.7, 'M728 122.7H797', 'd alto'], [7, 'Cámara de la oficina', 'grabando', 800, 184.5, 'M756 184.5H797', 'd'], [6, 'Wifi de la oficina', '29 conectados', 548, 205, 'M633 189V205H627'], [3, 'Puestos 14, 15 y 16', 'en línea', 800, 281, 'M712 281H797', 'd'], [8, 'Puerta principal', 'entró Lucía, 08:31', 800, 311, 'M733 311H797', 'd'], [5, 'Rack', '14 U libres', 600, 373, 'M584 357V373H597'], [9, 'Fibra a la calle', 'en línea', 800, 389.4, '', 'd una'],
  [7, 'Cámara del portón', 'grabando', 226, 262, 'M308.7 239V252'], [6, 'Wifi del depósito', '12 conectados', 322, 292, 'M367.8 229V282'], [7, 'Cámara del depósito', 'recién conectada', -531, 262, 'M442.8 229V252'], [7, 'Cámara de la calle', 'grabando', 214, 380, '', 'una']];
const simbolos = q => ['deposito', 'oficina'].map(n => { const [, x, y] = q[n]; return `<path class="eq" stroke="var(--n7)" d="M${x - 7} ${y - 3}h14M${x - 5} ${y - 3}a5 5 0 0 0 10 0"/>`; }).join('') + ['wifi1', 'wifi2'].map(n => { const [, x, y] = q[n]; return `<path class="eq" stroke="#fff" d="M${x - 12} ${y - 3}h24l-4 3.6h-16z"/>`; }).join('') + (([, x, y]) => `<path class="eq" stroke="var(--n10)" d="M${x - 3.6} ${y - 7}h7.2v13h-7.2z"/><path class="eq" stroke="#fff" d="M${q.enlace[1] + 3} ${q.enlace[2] - 9}q-9 9 0 18z"/>`)(q.puerta);
const ARTE = {
  cable: { r: .58, rm: .56, svg: () => `<svg class="lineas" viewBox="0 0 1000 ${CAB.alto}"><path d="${CAB.vaina}" stroke="#fff"/>${CAB.d.map((d, i) => pulso(d, i + 1, i)).join('')}</svg>` + CAB.y.map((y, i) => `<span class="dato" style="top:${(y / CAB.alto * 100).toFixed(2)}%;--c:var(--n${i + 1})"><b>${DATOS[i + 1][0]}</b></span><span class="dato v" style="top:${(y / CAB.alto * 100).toFixed(2)}%">${DATOS[i + 1][1]}</span>`).join('') },
  lugar: { r: .5, rm: .5, svg: () => { const L = LUG, H = L.alto, onda = n => { const [, x, y] = L.q[n]; return [13, 24, 35].map((r, i) => `<path class="on" style="animation-delay:${i * .28}s" d="M${(x + r * .94).toFixed(1)} ${(y + 3 + r * .34).toFixed(1)}A${r} ${r} 0 0 1 ${(x - r * .94).toFixed(1)} ${(y + 3 + r * .34).toFixed(1)}"/>`).join(''); };
    return `<svg class="lineas lug" viewBox="0 0 1000 ${H}"><defs><linearGradient id="gk" x2="0" y2="1"><stop stop-color="var(--n7)" stop-opacity=".5"/><stop offset="1" stop-color="var(--n7)" stop-opacity=".07"/></linearGradient></defs><path class="si" d="${L.sil}"/><path class="e" d="${L.e}"/><path class="f" d="${L.f + L.v + L.o}"/>${Object.values(L.k).map(d => `<path class="k" d="${d}"/>`).join('')}${onda('wifi1') + onda('wifi2')}<path d="${L.b}" stroke="var(--n4)"/><path class="t" d="${L.t}"/><path d="${L.d}" stroke="#fff"/>${simbolos(L.q)}${L.c.map(([n, d], i) => pulso(d, n, i)).join('')}<path class="led" d="M566 299.5h24M566 305h24M566 310.5h24M566 316h24"/>${NOTAS.map(([n, , , , , g, c]) => g && `<path class="g ${c || ''}" d="${g}" stroke="var(--n${n})"/>`).join('')}</svg>`
      + NOTAS.map(([n, a, b, x, y, , c]) => `<span class="ano ${c || ''}" style="${x < 0 ? 'right:' + (100 + x / 10) : 'left:' + x / 10}%;top:${(y / H * 100).toFixed(2)}%;--c:var(--n${n})"><b>${a}</b><span>${b}</span></span>`).join(''); } }
};
const escenas = $$('.escena').map((host, orden) => {
  const A = ARTE[host.dataset.arte], cara = $('.cara', host), real = $('.real', host), rango = $('.rango', host), per = $('.perilla', host), reposo = () => ancha.matches ? A.r : A.rm;
  const osc = el('div', 'oscuro'), c = cara.cloneNode(true); osc.setAttribute('aria-hidden', 'true'); osc.inert = true; $$('.lz,.real', c).forEach(x => x.remove()); osc.append(c);
  const a = el('div', 'h1 ltr a'), b = el('div', 'h1 ltr b'); a.setAttribute('aria-hidden', 'true'); real.after(a); $('.esc', osc).append(b, el('div', 'lz', A.svg()), el('span', 'nota', 'Datos de ejemplo')); host.style.setProperty('--xr', A.r * 100 + '%'); rango.before(osc);
  const t = titulo(real, a, b, host, !host.classList.contains('dos')), E = { host, y: 0, X: quieto || orden ? reposo() : 1.02, intro: !quieto && !orden, reposo }; let XO = E.X, rueda = 0;
  E.pintar = () => { host.style.setProperty('--x', (E.X * 100).toFixed(2) + '%'); t.pintar(E.X * innerWidth, innerWidth * (ancha.matches ? .1 : .2)); };
  E.mover = () => { E.pintar(); borde(); barra(); };
  E.volver = () => { if (!E.intro) XO = E.X = reposo(); }; E.armar = t.armar;
  const anda = () => { rueda = 0; if (E.intro) return; const d = XO - E.X; if (Math.abs(d) < .0006) { E.X = XO; E.mover(); return; } E.X += d * .11; E.mover(); rueda = requestAnimationFrame(anda); };
  E.ir = x => { XO = Math.min(.985, Math.max(.03, x)); if (!rueda && !E.intro) rueda = requestAnimationFrame(anda); };
  let agarre = false, x0 = 0, y0 = 0, lado = 0; const pista = el('span', 'pista', 'Arrastrá'), usada = () => pista.classList.add('ya'); if (!orden) per.append(pista);   // se va la primera vez que se mueve la línea
  host.addEventListener('pointermove', e => { if (agarre || (e.pointerType === 'mouse' && ancha.matches)) { E.ir(e.clientX / innerWidth); if (Math.abs(e.clientX / innerWidth - reposo()) > .12) usada(); } });
  host.addEventListener('pointerleave', () => { if (!agarre) E.ir(reposo()); });
  per.addEventListener('pointerdown', e => { agarre = true; per.setPointerCapture(e.pointerId); e.preventDefault(); });
  per.addEventListener('pointermove', e => { if (agarre) usada(), E.ir(e.clientX / innerWidth); });
  for (const n of ['pointerup', 'pointercancel']) per.addEventListener(n, () => { agarre = false; });
  host.addEventListener('touchstart', e => { x0 = e.touches[0].clientX; y0 = e.touches[0].clientY; lado = 0; }, { passive: true });   // con el dedo: de costado mueve la línea, para abajo baja la página
  host.addEventListener('touchmove', e => { const t = e.touches[0], dx = t.clientX - x0, dy = t.clientY - y0; if (!lado) { if (Math.hypot(dx, dy) < 8) return; lado = Math.abs(dx) > Math.abs(dy) * 1.2 ? 1 : 2; } if (lado === 1) { e.preventDefault(); usada(); E.ir(t.clientX / innerWidth); } }, { passive: false });
  rango.addEventListener('input', () => { usada(); E.ir(rango.value / 100); });
  if ('IntersectionObserver' in window) new IntersectionObserver(e => host.classList.toggle('fuera', !e[0].isIntersecting)).observe(host);   // lo que no se ve no se mueve
  return E;
});
let nxAnt = null; function barra() {   // la barra también tiene sus dos lados: sigue a la línea que pasa por debajo
  const y = scrollY + nav.offsetHeight + 1, e = escenas.find(e => y >= e.y && y < e.y + e.host.offsetHeight); let x = 1, en = 'm'; if (e) { x = e.X; en = 'e'; } else if (ancha.matches) for (const [q, s] of ESC) if (y > q) { x = s(); en = q; }
  navB.classList.toggle('salta', en !== 'e' || (nxAnt !== null && nxAnt !== 'e')); nxAnt = en; navB.style.setProperty('--nx', (x * 100).toFixed(2) + '%'); }

/* ── el borde: una sola línea de arriba a abajo ── */
const bor = D.createElementNS('http://www.w3.org/2000/svg', 'svg'), pb = D.createElementNS('http://www.w3.org/2000/svg', 'path'); bor.setAttribute('class', 'borde'); bor.setAttribute('aria-hidden', 'true'); pb.setAttribute('fill', '#000'); bor.append(pb); D.body.prepend(bor);
let ESC = [];
function medir() {
  const W = D.documentElement.clientWidth, y = e => e.getBoundingClientRect().top + scrollY; ESC = [];
  for (const c of $$('[data-s]')) { const k = +c.dataset.s; ESC.push([y(c) + +(c.dataset.dy || 0), () => k]); }
  for (const e of escenas) { e.y = y(e.host); if (e.y > 9) ESC.push([e.y, () => e.X]); }
  ESC.push([y($('.progs')), () => 0], [y($('.cont')), () => .5], [y($('.pie')), () => 1]); ESC.sort((a, b) => a[0] - b[0]);
  const H = D.documentElement.scrollHeight; bor.setAttribute('viewBox', `0 0 ${W} ${H}`); bor.style.height = H + 'px';
}
function borde() {
  if (!ancha.matches || !ESC.length) return; const W = D.documentElement.clientWidth, P = [[escenas[0].X * W, 0]]; let x = P[0][0];
  for (const [y, s] of ESC) { const n = s() * W; P.push([x, y], [n, y]); x = n; }
  P.push([W, P[P.length - 1][1]]); let d = `M${P[0][0].toFixed(1)} 0`;
  for (let i = 1; i < P.length - 1; i++) { const [a, b, c] = [P[i - 1], P[i], P[i + 1]], r = Math.min(34, Math.hypot(b[0] - a[0], b[1] - a[1]) / 2, Math.hypot(c[0] - b[0], c[1] - b[1]) / 2), u = (p, q) => { const l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1; return [(q[0] - p[0]) / l, (q[1] - p[1]) / l]; }, e = u(a, b), s = u(b, c);
    d += `L${(b[0] - e[0] * r).toFixed(1)} ${(b[1] - e[1] * r).toFixed(1)}Q${b[0].toFixed(1)} ${b[1].toFixed(1)} ${(b[0] + s[0] * r).toFixed(1)} ${(b[1] + s[1] * r).toFixed(1)}`; }
  pb.setAttribute('d', d + `L${W} ${P[P.length - 1][1].toFixed(1)}V0Z`);
}
/* títulos fijos que cruzan */
const cruces = $$('.cruza[data-s]').map(c => { const r = $('.real', c), a = el('div', 't2 ltr a'), b = el('div', 't2 ltr b'); a.setAttribute('aria-hidden', 'true'); b.setAttribute('aria-hidden', 'true'); c.append(a, b); return [c, titulo(r, a, b)]; });
function acomodar() { medir(); escenas.forEach(e => e.pintar()); borde(); barra(); cruces.forEach(([c, t]) => { const s = ancha.matches ? +c.dataset.s : 1; c.style.setProperty('--s', s === 1 ? '110%' : s * 100 + '%'); t.pintar(s === 1 ? innerWidth * 2 : s * innerWidth, innerWidth * .1); }); }

/* ── lo instalado entra en la pantalla: la línea dobla y baja por el registro ── */
$$('.par').forEach((p, n) => { const l = $('.log', p); $$('li', l).forEach((li, i) => li.style.setProperty('--i', i));
  const s = el('div'); s.innerHTML = `<svg aria-hidden="true"><defs><linearGradient id="g${n}" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="50" y2="40"><stop offset="0" stop-color="var(--o)"/><stop offset="1" stop-color="var(--p)"/></linearGradient></defs><path stroke="url(#g${n})"/></svg>`; const svg = s.firstChild; l.prepend(svg);
  p._codo = () => { const e = parseFloat(getComputedStyle(l).getPropertyValue('--e')) || svg.getBoundingClientRect().width || 56, w = svg.getBoundingClientRect().width || e, r = Math.min(27, w - 2); const li = $('li', l), y1 = li.getBoundingClientRect().top - svg.getBoundingClientRect().top + parseFloat(getComputedStyle(li).paddingTop) + parseFloat(getComputedStyle(li).fontSize) * .6, d = `M0 2H${w - 1.25 - r}A${r} ${r} 0 0 1 ${w - 1.25} ${2 + r}V${y1.toFixed(1)}`; $('path', svg).setAttribute('d', d); }; });
const codos = () => $$('.par').forEach(p => p._codo());
if ('IntersectionObserver' in window && !quieto) { const o = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.closest('.par').classList.add('ve'); o.unobserve(e.target); } }), { threshold: .35 }); $$('.par .log').forEach(l => o.observe(l)); } else $$('.par').forEach(p => p.classList.add('ve'));

/* en el celular los ejemplos pasan de costado: una marca por ejemplo, que además se toca */
{ const tira = $('#pares'), P = $$('.par', tira), n = el('nav', 'pasa'); n.setAttribute('aria-label', 'Ejemplos'); tira.after(n);
  P.forEach(p => { const b = el('button', '', '<i></i>'); b.type = 'button'; b.style.setProperty('--p', p.style.getPropertyValue('--p')); n.append(b); b.addEventListener('click', () => tira.scrollTo({ left: p.offsetLeft - tira.offsetLeft, behavior: quieto ? 'auto' : 'smooth' })); });
  const B = $$('button', n), marcar = () => { const x = tira.scrollLeft + tira.clientWidth * .4; let k = 0; P.forEach((p, i) => { if (p.offsetLeft - tira.offsetLeft <= x) k = i; B[i].setAttribute('aria-label', $('h2', p).textContent); }); B.forEach((b, i) => i === k ? b.setAttribute('aria-current', 'true') : b.removeAttribute('aria-current')); };
  tira.addEventListener('scroll', marcar, { passive: true }); marcar(); new MutationObserver(marcar).observe(tira, { childList: true, subtree: true, characterData: true }); }

{ const q = $('.dedos .cab .soft'), pon = () => $$('.paso .soft').forEach(e => { e.dataset.q = q.textContent; }); pon(); new MutationObserver(pon).observe(q, { childList: true, subtree: true, characterData: true }); }   // ese rótulo del celular también cambia de idioma

/* ── tus hilos ── */
const elegidos = new Set(), corte = $('#corte'), tuyo = $('#tuyo'), luces = {};
CORTE.h.forEach(([x, y], i) => { const l = el('i', 'luz'); const caja = (e, t) => { const k = 100 / CORTE.an; e.style.cssText = `left:${50 + (x + CORTE.dx) * k - t * k / 2}%;top:${50 - (y + CORTE.dy) * k - t * k / 2}%;width:${t * k}%;height:${t * k}%;--c:var(--n${i + 1})`; }, t = el('button', 'tapa'); t.type = 'button'; caja(l, CORTE.rh * 2.9); caja(t, CORTE.rh * 2); t.dataset.h = i + 1; t.setAttribute('aria-pressed', 'false'); corte.append(l, t); luces[i + 1] = l; });
const nombrar = () => $$('.tapa').forEach(t => t.setAttribute('aria-label', nombre(t.dataset.h)));
const nombre = h => $(`.hilo[data-h="${h}"] b`).textContent;
function contar() {
  const L = [...elegidos], n = L.length; $$('.hilo,.tapa').forEach(b => b.setAttribute('aria-pressed', elegidos.has(b.dataset.h))); nombrar(); for (const k in luces) luces[k].classList.toggle('on', elegidos.has(k));
  $('#eleg').textContent = n ? L.map(nombre).join(', ') : 'Tocá los hilos del cable'; $('#tuyoP').innerHTML = L.map(k => `<i style="--c:var(--h${k})"></i>`).join(''); $('#tuyoT').textContent = n === 1 ? '1 hilo elegido' : n + ' hilos elegidos'; ver();
}
nombrar(); $$('.hilo,.tapa').forEach(b => b.addEventListener('click', () => { const h = b.dataset.h; elegidos.has(h) ? elegidos.delete(h) : elegidos.add(h); contar(); }));
let enCont = false; const ver = () => tuyo.classList.toggle('on', elegidos.size > 0 && !enCont);
if ('IntersectionObserver' in window) new IntersectionObserver(e => { enCont = e[0].isIntersecting; ver(); }, { rootMargin: '0px 0px -30% 0px' }).observe($('#contacto'));
const pedido = () => { const F = $('#form'), f = new FormData(F), g = k => (f.get(k) || '').trim(), q = [...elegidos].map(nombre), R = $$('label', F).map(l => l.firstChild.textContent.trim());
  return [[$('.bt', F).textContent, g('empresa')].filter(Boolean).join(', '), [q.length && `${R[0]}: ${q.join(', ')}`, ...['nombre', 'telefono', 'empresa', 'lugar'].map((k, i) => g(k) && `${R[i + 1]}: ${g(k)}`), g('mensaje') && `\n${g('mensaje')}`].filter(Boolean).join('\n')]; };
/* el pedido entra solo a Olumi (public_lead, la misma puerta que «Tu página para clientes»). Sin código, o si algo falla, sale por correo */
{ const F = $('#form'), COD = F.dataset.codigo, co = $('#copiar'), bt = $('.bt', F), mal = $('#mal'), COP = co.textContent, tel = F.telefono;
  const correo = () => { const [a, c] = pedido(); location.href = `mailto:hola@unitytech.uy?subject=${encodeURIComponent(a)}&body=${encodeURIComponent(c)}`; };
  if (COD) { $('#directo').hidden = false; $('#porcorreo').hidden = true; F.nombre.required = tel.required = true;
    tel.addEventListener('input', () => tel.setCustomValidity(tel.value.replace(/\D/g, '').length < 8 ? 'Al menos 8 números' : '')); }
  const mandar = async () => { const f = new FormData(F), g = k => (f.get(k) || '').trim(), q = [...elegidos].map(h => DATOS[h][0]);   // a Olumi llega en castellano, elija el idioma que elija
    await import('/olumi/app/config.js'); const { supabaseUrl: u, supabaseAnonKey: k } = window.OLUMI_CONFIG, corta = new AbortController(), t = setTimeout(() => corta.abort(), 15000);
    try { const r = await fetch(u + '/rest/v1/rpc/public_lead', { method: 'POST', signal: corta.signal, headers: { apikey: k, authorization: 'Bearer ' + k, 'content-type': 'application/json' }, body: JSON.stringify({ code: COD, d: { nombre: g('nombre'), telefono: g('telefono'), servicio: q.length > 1 ? q.length + ' servicios' : q[0] || '', direccion: g('lugar'), web: g('web'),
      mensaje: [q.length && 'Necesita: ' + q.join(', '), g('empresa') && 'Empresa: ' + g('empresa'), g('mensaje')].filter(Boolean).join('\n') || 'Pide que lo contacten' } }) }); if (!r.ok) throw new Error(r.status); } finally { clearTimeout(t); } };
  F.addEventListener('submit', async e => { e.preventDefault(); if (!COD) { correo(); co.hidden = !navigator.clipboard; return; }   // si la compu no tiene correo configurado, queda para copiar
    if (bt.disabled) return; const T = bt.textContent; bt.disabled = true; bt.textContent = 'Mandando'; mal.hidden = true;
    try { await mandar(); const R = $('#recibido'); $('#resumen').textContent = pedido()[1]; F.hidden = true; R.hidden = false; R.focus({ preventScroll: true }); (ancha.matches ? $('#contacto') : R).scrollIntoView({ block: 'start' }); elegidos.clear(); ver(); }
    catch { mal.hidden = false; mal.scrollIntoView({ block: 'center' }); $('#porcorreo').hidden = false; $('#directo').hidden = true; co.hidden = !navigator.clipboard; }
    finally { bt.disabled = false; bt.textContent = T; } });
  $('#porcorreo a').addEventListener('click', e => { e.preventDefault(); correo(); });
  co.addEventListener('click', () => navigator.clipboard.writeText(pedido().join('\n\n')).then(() => { co.textContent = 'Copiado'; setTimeout(() => { co.textContent = COP; }, 2500); }, () => {}));
  $$('a[href="#contacto"]').forEach(a => a.addEventListener('click', e => { if (ancha.matches) return; e.preventDefault(); ($('#recibido').hidden ? F : $('#recibido')).scrollIntoView({ behavior: quieto ? 'auto' : 'smooth' }); })); }   // en el celular, derecho a escribir
$('#eleg').parentNode.addEventListener('click', () => { if (!ancha.matches) $('#contacto').scrollIntoView({ behavior: quieto ? 'auto' : 'smooth' }); });   // y de ahí, al cable para elegir

/* ── programas: la pantalla de cada uno ── */
{ const im = $$('.pv img'), pr = $$('.pr'), pon = i => { im.forEach((m, k) => m.classList.toggle('on', k === i)); pr.forEach((m, k) => m.classList.toggle('on', k === i)); }; pr.forEach((a, i) => { a.addEventListener('mouseenter', () => pon(i)); a.addEventListener('focus', () => pon(i)); }); }
/* ── barra ── */
{ const ab = $('.abre', nav), pa = $('.panel', nav), me = $('.menu', nav), fija = () => nav.classList.toggle('fija', scrollY > 6 || pa.classList.contains('on') || nav.classList.contains('abierta'));
  const panel = on => { pa.classList.toggle('on', on); ab.setAttribute('aria-expanded', on); fija(); }, menu = on => { nav.classList.toggle('abierta', on); me.setAttribute('aria-expanded', on); D.documentElement.style.overflow = on ? 'hidden' : ''; fija(); };
  ab.addEventListener('click', () => panel(!pa.classList.contains('on'))); me.addEventListener('click', () => menu(!nav.classList.contains('abierta')));
  D.addEventListener('click', e => { if (!nav.contains(e.target)) panel(false); else if (e.target.closest('a')) { panel(false); menu(false); } }); D.addEventListener('keydown', e => { if (e.key === 'Escape') { panel(false); menu(false); } });
  addEventListener('scroll', () => { fija(); navB.classList.toggle('fija', scrollY > 6); barra(); }, { passive: true }); fija(); }

/* ── arranque ── */
addEventListener('resize', () => { escenas.forEach(e => e.volver()); acomodar(); codos(); });
for (const m of [ancha, baja]) m.addEventListener('change', () => { escenas.forEach(e => e.armar()); acomodar(); codos(); });
if ('ResizeObserver' in window) new ResizeObserver(() => { medir(); borde(); }).observe(D.body);
const listo = () => { acomodar(); codos(); const E = escenas[0]; if (!E.intro) return; if (scrollY > innerHeight * .5) { E.intro = false; E.volver(); E.mover(); return; }
  const t0 = performance.now(), a = 1.02, c = E.reposo(), b = c - .24, T1 = 1250, T2 = 900, s = k => k < .5 ? 4 * k * k * k : 1 - (-2 * k + 2) ** 3 / 2;   // la línea entra, muestra el otro lado y se acomoda
  (function paso(t) { const q = t - t0; E.X = q < T1 ? a + (b - a) * s(Math.max(0, q) / T1) : b + (c - b) * s(Math.min(1, (q - T1) / T2)); if (q >= T1 + T2) { E.intro = false; E.volver(); } E.mover(); if (E.intro) requestAnimationFrame(paso); })(t0); };
(D.fonts && D.fonts.load ? Promise.race([D.fonts.load('900 60px Recursive'), new Promise(r => setTimeout(r, 1800))]) : Promise.resolve()).then(listo);
window.P27 = { escenas };
})();
