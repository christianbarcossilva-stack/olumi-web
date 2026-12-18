// Prueba de la web pública de Girvo: recorre la página en 1440, 820 y 390, de día y de noche, y en los seis idiomas.
// Junta errores de consola y de la CSP, textos sin traducir, contraste de cada texto (AA: 4,5 normal, 3 grande), desbordes a lo ancho,
// y los desvíos a la app (/girvo/#flujo=…, ?nuevo=1) y el botón del administrador. Deja capturas en SALIDA (por defecto /tmp/girvo-web/).
//   node srv.mjs &   y después   node web.mjs [puerto=8770]
import { createRequire } from 'node:module';
import { mkdirSync } from 'node:fs';
const require = createRequire(process.env.PW || '/opt/npm-tools/node_modules/');
const { chromium } = require('playwright');
const P = process.argv[2] || 8770, URL0 = `http://127.0.0.1:${P}/girvo/`, OUT = (process.env.SALIDA || '/tmp/girvo-web') + '/';
mkdirSync(OUT, { recursive: true });
const nav = await chromium.launch({ executablePath: process.env.CHROME || '/usr/bin/google-chrome', args: ['--no-sandbox'] });
const mal = [], bien = [];
const ok = (c, t) => (c ? bien : mal).push(t);
async function pagina({ ancho, alto, tema, idioma = 'es', ls = {}, url = URL0 }) {
  const ctx = await nav.newContext({ viewport: { width: ancho, height: alto }, deviceScaleFactor: ancho < 500 ? 2 : 1, locale: 'es-UY', colorScheme: tema === 'light' ? 'light' : 'dark' });
  await ctx.addInitScript(([ls, idioma]) => { if (sessionStorage.getItem('__ok')) return; sessionStorage.setItem('__ok', 1); localStorage.clear(); localStorage.setItem('girvo-web.idioma', idioma); for (const k in ls) localStorage.setItem(k, ls[k]); }, [ls, idioma]);
  const p = await ctx.newPage(), err = [];
  p.on('console', m => { if (m.type() === 'error' || /Refused to/.test(m.text())) err.push(m.text().slice(0, 200)); }); p.on('pageerror', e => err.push(e.message));
  await p.goto(url); await p.waitForTimeout(900);
  return { p, ctx, err };
}
// contraste: color del texto contra el fondo que tiene detrás (el primer fondo opaco hacia arriba; las fotos se saltean)
const CONTRASTE = () => {
  const rgb = s => { const m = s.match(/[\d.]+/g); if (!m) return [0, 0, 0, 0]; const v = m.map(Number); return /^color\(/.test(s) ? [v[0] * 255, v[1] * 255, v[2] * 255, v[3] ?? 1] : v; };   // color-mix() sale como color(srgb 0–1)
  const lum = ([r, g, b]) => { const f = c => (c /= 255) <= .03928 ? c / 12.92 : ((c + .055) / 1.055) ** 2.4; return .2126 * f(r) + .7152 * f(g) + .0722 * f(b); };
  const mezcla = (a, b) => { const al = a[3] ?? 1; return [0, 1, 2].map(i => a[i] * al + b[i] * (1 - al)); };
  const fondo = e => { const capas = []; for (let x = e; x; x = x.parentElement) { const c = rgb(getComputedStyle(x).backgroundColor); if ((c[3] ?? 1) > 0) { capas.push(c); if ((c[3] ?? 1) >= .98) break; } } let f = rgb(getComputedStyle(document.body).backgroundColor); for (const c of capas.reverse()) f = mezcla(c, f); return f; };
  const malos = [];
  const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT); let n;
  while ((n = w.nextNode())) {
    const e = n.parentElement, t = n.nodeValue.trim(); if (!t || !/[\p{L}\d]/u.test(t)) continue;
    const r = e.getBoundingClientRect(), cs = getComputedStyle(e);
    if (!r.width || cs.visibility === 'hidden' || r.bottom < 0 || r.top > innerHeight || e.closest('[aria-hidden=true] .nodo.apagado,.escribe')) continue;
    let o = 1; for (let x = e; x; x = x.parentElement) o *= +getComputedStyle(x).opacity; if (o < .9) continue;
    const c = rgb(cs.color), bg = fondo(e), fg = mezcla(c, bg), L1 = lum(fg), L2 = lum(bg), k = (Math.max(L1, L2) + .05) / (Math.min(L1, L2) + .05);
    const grande = parseFloat(cs.fontSize) >= 24 || parseFloat(cs.fontSize) >= 18.66 && +cs.fontWeight >= 700;
    if (k < (grande ? 3 : 4.5)) malos.push(`${k.toFixed(2)} «${t.slice(0, 40)}» (${cs.fontSize})`);
  }
  return malos;
};
async function recorrer({ ancho, alto, tema, idioma = 'es', fotos = true }) {
  const n = `${ancho}-${tema === 'light' ? 'dia' : 'noche'}${idioma === 'es' ? '' : '-' + idioma}`, { p, ctx, err } = await pagina({ ancho, alto, tema, idioma, ls: idioma === 'es' ? {} : { 'girvo-web.i18n.juntar': '1' } });
  if (fotos) await p.screenshot({ path: `${OUT}${n}-0-portada.png` });
  const contr = new Set(CONTRASTE.call ? await p.evaluate(CONTRASTE) : []);
  const ancho2 = await p.evaluate(() => document.documentElement.scrollWidth); ok(ancho2 <= ancho, `${n}: sin desborde a lo ancho (${ancho2})`);
  for (let c = 1; c <= 7; c++) {
    await p.evaluate(c => { const e = document.getElementById('c' + c), t = e.getBoundingClientRect().top + scrollY; scrollTo(0, t - (innerWidth >= 1100 ? innerHeight * .2 : innerHeight * .5)); }, c);
    await p.waitForTimeout(c === 4 ? 3300 : 1300);
    const cap = await p.evaluate(() => +document.getElementById('lienzo').dataset.c); ok(cap === c, `${n}: capítulo ${c} activo (${cap})`);
    (await p.evaluate(CONTRASTE)).forEach(x => contr.add(x));
    if (fotos) await p.screenshot({ path: `${OUT}${n}-c${c}.png` });
  }
  for (const s of ['bloques', 'ver', 'confianza', 'estado']) {
    await p.evaluate(s => { const e = document.getElementById(s); scrollTo(0, e.getBoundingClientRect().top + scrollY - 70); }, s); await p.waitForTimeout(900);
    (await p.evaluate(CONTRASTE)).forEach(x => contr.add(x));
    if (fotos) await p.screenshot({ path: `${OUT}${n}-${s}.png` });
    const vistos = await p.evaluate(() => [...document.querySelectorAll('a.btn,button.btn')].filter(b => { const r = b.getBoundingClientRect(), cs = getComputedStyle(b); return r.width && r.bottom > 0 && r.top < innerHeight && cs.visibility !== 'hidden' && +cs.opacity > .5; }).map(b => b.textContent.trim() + '→' + (b.getAttribute('href') || '')));
    ok(new Set(vistos).size === vistos.length, `${n}/${s}: sin botones repetidos a la vista (${vistos.join(' | ')})`);
  }
  await p.evaluate(() => scrollTo(0, document.body.scrollHeight)); await p.waitForTimeout(700);
  if (fotos) await p.screenshot({ path: `${OUT}${n}-pie.png` });
  ok(!contr.size, `${n}: contraste AA en todo texto${contr.size ? ':\n     ' + [...contr].slice(0, 12).join('\n     ') : ''}`);
  if (idioma !== 'es') { const f = await p.evaluate(() => window.idiomas.faltan()); ok(!f.length, `${n}: todo traducido${f.length ? ': ' + f.slice(0, 8).join(' | ') : ''}`); }
  ok(!err.length, `${n}: sin errores de consola ni de CSP${err.length ? ': ' + [...new Set(err)].join(' | ') : ''}`);
  await ctx.close();
}
const SOLO = process.env.SOLO;
for (const [ancho, alto] of [[1440, 900], [820, 1180], [390, 844]]) for (const tema of ['dark', 'light']) if (!SOLO || SOLO.includes(ancho)) await recorrer({ ancho, alto, tema });
for (const idioma of ['en', 'pt', 'fr', 'zh', 'hi']) await recorrer({ ancho: 1440, alto: 900, tema: 'dark', idioma, fotos: idioma === 'hi' || idioma === 'zh' });
for (const idioma of ['fr', 'hi']) await recorrer({ ancho: 390, alto: 844, tema: 'light', idioma, fotos: true });
// los desvíos a la app y el administrador
for (const [u, esperado] of [['#flujo=a1', '/girvo/app/#flujo=a1'], ['#conexiones', '/girvo/app/#conexiones'], ['?nuevo=1', '/girvo/app/?nuevo=1'], ['#estado', '/girvo/#estado'], ['?idioma=en', '/girvo/?idioma=en']]) {
  const { p, ctx } = await pagina({ ancho: 1440, alto: 900, tema: 'dark', url: URL0 + u }); await p.waitForTimeout(600);
  const fue = new URL(p.url()); ok(fue.pathname + fue.search + fue.hash === esperado, `${u} lleva a ${esperado} (${fue.pathname + fue.search + fue.hash})`); await ctx.close();
}
{ const { p, ctx } = await pagina({ ancho: 1440, alto: 900, tema: 'dark', ls: { 'girvo.admin': '1' } });
  const a = await p.evaluate(() => ({ linea: getComputedStyle(document.querySelector('.admin')).display, href: document.querySelector('.admin a').getAttribute('href'), entra: getComputedStyle(document.querySelector('.entra')).display }));
  ok(a.linea === 'block' && a.href === '/girvo/app/' && a.entra === 'none', `administrador: «Abrir tu Girvo» en la portada a un toque (${JSON.stringify(a)})`);
  await p.screenshot({ path: OUT + 'admin-1440.png' });
  await p.evaluate(() => scrollTo(0, 2000)); await p.waitForTimeout(600);
  const cta = await p.evaluate(() => [document.getElementById('cta').textContent, document.getElementById('cta').getAttribute('href')]);
  ok(cta[0] === 'Abrir tu Girvo' && cta[1] === '/girvo/app/', `administrador: el botón de la barra abre su Girvo (${cta})`); await ctx.close(); }
// reducir movimiento: todo quieto y sin errores
{ const ctx = await nav.newContext({ viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce', locale: 'es-UY' }); const p = await ctx.newPage(), err = []; p.on('pageerror', e => err.push(e.message));
  await p.goto(URL0); await p.waitForTimeout(800); await p.screenshot({ path: OUT + 'quieto-1440.png' }); ok(!err.length, 'reducir movimiento: sin errores ' + err.join(' | ')); await ctx.close(); }
await nav.close();
console.log(bien.length + ' bien');
console.log(mal.length ? 'MAL (' + mal.length + '):\n  ' + mal.join('\n  ') : 'nada mal');
