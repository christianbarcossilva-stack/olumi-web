/* viejos.js · para navegadores de antes de 2023 (Windows 7 y 8 quedaron en Chrome y Edge 109; también Safari 15 y 16.0). Cada página lo pide
   SOLO si hace falta, con el renglón de abajo en el <head>; en un navegador al día no se baja. Está escrito para que lo entienda cualquiera.
   Qué hace: esos navegadores no conocen color-mix() y tiran la regla entera (el botón «Entrar» quedaba negro sobre negro). Acá cada mezcla se
   calcula y se deja como un color común en una variable (--mz1, --mz2…), y se rehace cuando cambia el tema o el color de la empresa.
   Y si el navegador es demasiado viejo para la app (anterior a 2021), lo dice claro en vez de dejar la pantalla en blanco.
     <script>(function(c,s){if(c&&c.supports&&c.supports('color','color-mix(in srgb,red,red)'))return;s=document.createElement('script');s.src='/viejos.js?v=1';document.head.appendChild(s)})(window.CSS)</script> */
(function () {
  var D = document, R = D.documentElement, W = window, noAlcanza = !W.Promise || !Array.prototype.at || !W.CSS || !CSS.supports('inset', '0') || !CSS.supports('selector(:is(a))');
  if (noAlcanza) { var aviso = function () { if (!D.body) return setTimeout(aviso, 60); var a = D.createElement('div'); a.setAttribute('role', 'alert');
    a.style.cssText = 'position:fixed;left:0;right:0;top:0;z-index:2147483647;padding:16px 20px;background:#1c1c1f;color:#fff;font:500 16px/1.5 system-ui,Segoe UI,Arial,sans-serif;text-align:center;border-bottom:2px solid #ff7a1a';
    a.appendChild(D.createTextNode('Este navegador es muy viejo y la página no se va a ver bien. Actualizalo, o entrá con Chrome, Edge o Firefox al día.')); D.body.appendChild(a); }; aviso(); return; }

  var mezclas = [], porTexto = {}, declaran = {}, grande = '', pronto = 0, leidos = {}, tinta = D.createElement('canvas').getContext('2d'), raices = D.createElement('style');   // mezclas: {n, a, pa, b, pb, usa:[variables]}
  // parte «a, b, c» sin romper lo que va entre paréntesis
  function partes(t) { var o = [], d = 0, i0 = 0, i; for (i = 0; i < t.length; i++) { var c = t.charAt(i); if (c === '(') d++; else if (c === ')') d--; else if (c === ',' && !d) { o.push(t.slice(i0, i).trim()); i0 = i + 1; } } o.push(t.slice(i0).trim()); return o; }
  function color(t) { var m = t.match(/\s(-?[\d.]+)%\s*$/) || t.match(/^(-?[\d.]+)%\s/); return { c: m ? t.replace(m[0], ' ').trim() : t, p: m ? +m[1] : null }; }
  // cada color-mix(…) del texto pasa a var(--mzN); los de adentro primero
  function cambia(t) { var i; while ((i = t.lastIndexOf('color-mix(')) >= 0) { var d = 0, j = i + 9; for (; j < t.length; j++) { var c = t.charAt(j); if (c === '(') d++; else if (c === ')' && !--d) break; }
      var ex = t.slice(i + 10, j), k = ex.replace(/\s+/g, ' ').replace(/ ?, ?/g, ','), m = porTexto[k];
      if (!m) { var ps = partes(ex), a = color(ps[1] || 'transparent'), b = color(ps[2] || 'transparent'), pa = a.p == null ? (b.p == null ? 50 : 100 - b.p) : a.p, pb = b.p == null ? 100 - pa : b.p, usa = {}, v, re = /var\(\s*(--[\w-]+)/g;
        while ((v = re.exec(ex))) { usa[v[1]] = 1; var h = porTexto['#' + v[1]]; if (h) for (var u in h.usa) usa[u] = 1; }
        m = porTexto[k] = { n: '--mz' + (mezclas.length + 1), a: a.c, pa: pa, b: b.c, pb: pb, usa: usa }; porTexto['#' + m.n] = m; mezclas.push(m); }
      t = t.slice(0, i) + 'var(' + m.n + ')' + t.slice(j + 1); } return t; }

  // el valor de una mezcla visto desde un elemento: primero sus variables, después el color (lo lee un lienzo suelto: no toca la página)
  function vale(t, lee) { var i, n = 0; while (n++ < 40 && (i = t.lastIndexOf('var(')) >= 0) { var d = 0, j = i + 3; for (; j < t.length; j++) { var c = t.charAt(j); if (c === '(') d++; else if (c === ')' && !--d) break; }
      var ps = partes(t.slice(i + 4, j)); t = t.slice(0, i) + (lee(ps[0]) || ps.slice(1).join(',') || 'nada') + t.slice(j + 1); } return t.replace(/currentColor/gi, lee('color')).trim(); }
  function rgba(c) { if (c in leidos) return leidos[c]; var r = null, h; tinta.fillStyle = '#010203'; tinta.fillStyle = c; h = tinta.fillStyle; if (h !== '#010203' || c === '#010203') { if (h.charAt(0) === '#') { h = parseInt(h.slice(1), 16); r = [h >> 16, h >> 8 & 255, h & 255, 1]; } else { r = h.match(/[\d.]+/g).map(Number); if (r.length < 4) r[3] = 1; } } return leidos[c] = r; }
  // todas las mezclas pedidas para un elemento, en un renglón de estilo: primero se lee todo y recién después se escribe (si no, el navegador rehace la página en cada paso)
  function calcula(el, cuales) { var cs = getComputedStyle(el), ya = {}, o = [], lee = function (v) { return ya[v] || (ya[v] = v === 'color' ? cs.color : cs.getPropertyValue(v).trim()); };
    for (var q = 0; q < cuales.length; q++) { var m = cuales[q], a = rgba(vale(m.a, lee)), b = rgba(vale(m.b, lee)); if (!a || !b) continue; var t = m.pa + m.pb || 1, x = m.pa / t, y = m.pb / t, al = a[3] * x + b[3] * y, f = function (i) { return al ? Math.round((a[i] * a[3] * x + b[i] * b[3] * y) / al) : 0; };
      o.push([m.n, ya[m.n] = 'rgba(' + f(0) + ',' + f(1) + ',' + f(2) + ',' + +(al * Math.min(1, t / 100)).toFixed(4) + ')']); } return o; }
  // un elemento que trae su propio valor de una variable (style="--c:…" o una regla) lleva sus propias mezclas
  function cuales(el) { var q = {}, l = [], k, i, st = el.getAttribute('style') || '', re = /(--[\w-]+)\s*:/g, m; if (/color-mix\(/.test(st)) { el.setAttribute('style', cambia(st)); hoja(); } while ((m = re.exec(st))) if (m[1].slice(0, 4) !== '--mz') q[m[1]] = 1;
    for (k in declaran) try { if (el.matches(k)) for (i in declaran[k]) q[i] = 1; } catch (e) {}
    for (i = 0; i < mezclas.length; i++) for (k in q) if (mezclas[i].usa[k]) { l.push(mezclas[i]); break; } return l; }
  function propias(els) { var h = [], i, j; for (i = 0; i < els.length; i++) { var l = cuales(els[i]); if (l.length) h.push([els[i], calcula(els[i], l)]); } for (i = 0; i < h.length; i++) for (j = 0; j < h[i][1].length; j++) h[i][0].style.setProperty(h[i][1][j][0], h[i][1][j][1]); }
  function rama(n) { if (n.nodeType !== 1) return; var s = '[style*="--"],[style*="color-mix"]' + grande, l = []; try { l = [].slice.call(n.querySelectorAll(s)); if (n.matches(s)) l.unshift(n); } catch (e) {} if (l.length) propias(l); }

  // qué reglas le cambian el valor a una variable que alguna mezcla usa (las de la página entera ya salen de la raíz)
  function mira(rs) { for (var i = 0; i < rs.length; i++) { var r = rs[i]; if (r.cssRules && r.cssRules.length) { try { mira(r.cssRules); } catch (e) {} } if (!r.style || !r.selectorText) continue;
      for (var j = 0; j < r.style.length; j++) { var p = r.style[j]; if (p.slice(0, 2) !== '--' || p.slice(0, 4) === '--mz') continue; var usa = 0; for (var k = 0; k < mezclas.length; k++) if (mezclas[k].usa[p]) { usa = 1; break; } if (!usa) continue;
        var ss = partes(r.selectorText); for (k = 0; k < ss.length; k++) { var q = ss[k].replace(/::?(before|after|placeholder|marker|selection|hover|active|focus|focus-visible|focus-within|disabled|checked)\b/g, ''); if (!q || /^(:root|html)[^\s>+~]*$/.test(q)) continue; (declaran[q] = declaran[q] || {})[p] = 1; } } } }
  function todo() { pronto = 0; raices.textContent = ':root{' + calcula(R, mezclas).map(function (x) { return x.join(':'); }).join(';') + '}'; if (D.body) rama(D.body); }
  function hoja() { if (!pronto) pronto = setTimeout(function () { declaran = {}; for (var i = 0; i < D.styleSheets.length; i++) try { mira(D.styleSheets[i].cssRules); } catch (e) {} grande = Object.keys(declaran).map(function (s) { return ',' + s; }).join(''); todo(); }, 0); }
  function estilo(s) { if (s.__mz) return; if (/color-mix\(/.test(s.textContent)) { s.__mz = 1; s.textContent = cambia(s.textContent); } hoja(); }
  function enlace(l) { if (l.__mz || l.rel !== 'stylesheet' || l.href.indexOf(location.origin) !== 0) return; l.__mz = 1; var x = new XMLHttpRequest(); x.open('GET', l.href); x.onload = function () { if (x.status !== 200 || x.responseText.indexOf('color-mix(') < 0) return hoja();
      var s = D.createElement('style'); s.textContent = x.responseText.replace(/url\(\s*(['"]?)(?!data:|#|[a-z]+:|\/)/gi, function (m, q) { return 'url(' + q + l.href.replace(/[^\/]*(\?.*)?$/, ''); }); if (l.media) s.media = l.media; l.parentNode.insertBefore(s, l.nextSibling); estilo(s); l.disabled = true; }; x.send(); }
  function nodo(n) { if (n.nodeType !== 1 || n === raices) return; if (n.tagName === 'STYLE') return estilo(n); if (n.tagName === 'LINK') return enlace(n); var i, l = n.querySelectorAll ? n.querySelectorAll('style,link[rel=stylesheet]') : []; for (i = 0; i < l.length; i++) l[i].tagName === 'STYLE' ? estilo(l[i]) : enlace(l[i]); if (mezclas.length) rama(n); }

  raices.__mz = 1; D.head.appendChild(raices);
  nodo(R);
  new MutationObserver(function (ms) { var tocados = []; for (var i = 0; i < ms.length; i++) { var m = ms[i]; if (m.type === 'attributes') { if (m.target === R || m.target === D.body) { if (m.attributeName !== 'style') hoja(); } else if (m.attributeName === 'class' && grande) { try { if (m.target.matches(grande.slice(1))) tocados.push(m.target); } catch (e) {} } }
      else for (var j = 0; j < m.addedNodes.length; j++) nodo(m.addedNodes[j]); } if (tocados.length) propias(tocados); }).observe(R, { childList: true, subtree: true, attributes: true, attributeFilter: ['class', 'data-mode', 'data-theme', 'data-tema', 'data-paleta', 'data-acento', 'data-estilo', 'style'] });
  if (D.readyState === 'loading') D.addEventListener('DOMContentLoaded', function () { hoja(); });
  W.__viejos = { mezclas: mezclas, rehacer: hoja };   // para las pruebas
})();
