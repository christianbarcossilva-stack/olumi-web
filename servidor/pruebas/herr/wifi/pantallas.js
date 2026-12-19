// Ondi Wifi en cada pantalla, tema e idioma: compu (1440 y 1024), tableta (768) y celular (390 y 360), claro y oscuro,
// en español, inglés y portugués. Revisa que no se salga nada de costado, que no haya errores, que lo nuevo esté traducido
// (y la marca no), y adentro de Ondi (?en=ondi) con el idioma de Ondi. Deja una captura de cada caso.
// Uso: node servidor/pruebas/herr/wifi/pantallas.js [carpeta para las capturas]
const H = require('./donde.js');
const { chromium } = require('playwright'); const fs = require('fs'), os = require('os'), path = require('path');
const servir = require('./servir.js');
const R = []; const ok = (n, c, d = '') => { R.push(!!c); console.log((c ? 'PASA ' : 'FALLA') + ' ' + n + (d ? ' · ' + d : '')); };
const SAL = process.argv[2] || path.join(os.tmpdir(), 'ondi-wifi-pantallas'); fs.mkdirSync(SAL, { recursive: true });
const ANCHOS = [[1440, 900, 'compu'], [1024, 768, 'compu'], [768, 1024, 'tableta'], [390, 844, 'celular'], [360, 740, 'celular']];
// lo que tiene que decir cada idioma (la vista nueva, la pestaña, el panel de capacidad) y lo que no puede quedar en español
const DICE = { es: ['Uso del aire (capacidad)', 'Detalles', 'Capacidad'], en: ['Airtime use (capacity)', 'Details', 'Capacity'], pt: ['Uso do ar (capacidade)', 'Detalhes', 'Capacidade'] };
const NO = { es: [], en: ['Detalles', 'Capas', 'Predicho', 'Equipos en esta banda', 'Lo predicho'], pt: ['Detalles', 'Capas', 'Predicho', 'Equipos en esta banda', 'Lo predicho'] };
(async () => {
  const web = await servir(8131), b = await chromium.launch(); let n = 0;
  for (const L of ['es', 'en', 'pt']) for (const tema of ['light', 'dark']) for (const [w, h, tipo] of ANCHOS) {
    if (L !== 'es' && tema === 'dark' && w !== 390 && w !== 1440) continue; // otros idiomas: oscuro en compu y celular alcanza
    const ctx = await b.newContext({ locale: 'es-UY', viewport: { width: w, height: h }, colorScheme: tema, reducedMotion: w === 360 ? 'reduce' : 'no-preference', hasTouch: tipo !== 'compu', isMobile: tipo === 'celular' });
    const p = await ctx.newPage(), errs = [];
    p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error' && !/ERR_CONNECTION_REFUSED|Failed to load resource/.test(m.text())) errs.push(m.text()); });
    await p.goto(`http://127.0.0.1:8131/ondi/${H}/wifi/?ejemplo&idioma=${L}`); await p.waitForFunction(() => window.OW && OW.calor && OW.calor.listo && OW.capac, null, { timeout: 20000 });
    await p.waitForTimeout(500);
    const r = await p.evaluate(([dice, no]) => {
      const opt = document.querySelector('#vistaSel option[value="cap"]').textContent, tab = document.querySelector('.pestanas [data-tab="detalles"]').textContent, sec = [...document.querySelectorAll('#panel h3')].map(x => x.textContent).join(' | ');
      const visible = document.body.innerText;
      return { opt, tab, cap: sec.includes(dice[2]), dice: opt === dice[0] && tab === dice[1], quedan: no.filter(t => new RegExp('(^|\\n|\\s)' + t + '(\\s|$|\\n)').test(visible)), marca: document.querySelector('.marca b').textContent,
        desborde: document.documentElement.scrollWidth > innerWidth + 1, tema: getComputedStyle(document.body).backgroundColor };
    }, [DICE[L], NO[L]]);
    const nom = `${L}-${tema === 'dark' ? 'oscuro' : 'claro'}-${w}.png`; await p.screenshot({ path: path.join(SAL, nom) }); n++;
    ok(`${L} · ${tema === 'dark' ? 'oscuro' : 'claro'} · ${w} × ${h}: traducido, la marca igual, sin desbordes ni errores`, r.dice && (w < 761 || r.cap) && !r.quedan.length && r.marca === 'Ondi Wifi' && !r.desborde && !errs.length,
      [r.opt, r.tab, r.quedan.join('/'), r.desborde ? 'DESBORDA' : '', errs[0] || ''].filter(Boolean).join(' · '));
    await ctx.close();
  }
  // adentro de Ondi: el idioma que eligió la persona en Ondi (misma clave «ondi.idioma»)
  { const ctx = await b.newContext({ locale: 'es-UY', viewport: { width: 1280, height: 800 } }); const p = await ctx.newPage(); await p.addInitScript(() => localStorage.setItem('ondi.idioma', 'en'));
    await p.goto(`http://127.0.0.1:8131/ondi/${H}/wifi/?en=ondi&ejemplo`); await p.waitForFunction(() => window.OW && OW.calor && OW.calor.listo, null, { timeout: 20000 }); await p.waitForTimeout(400);
    ok('adentro de Ondi sigue el idioma de Ondi y no ofrece elegir otro', await p.evaluate(() => document.querySelector('.pestanas [data-tab="detalles"]').textContent === 'Details' && !document.querySelector('.temas ut-tema')));
    await p.click('#proyBtn'); ok('…ni en el menú del proyecto', await p.evaluate(() => !document.querySelector('#menu [data-a="idioma"]'))); await ctx.close(); }
  // afuera: el menú del proyecto tiene el idioma y cambia en el momento
  { const ctx = await b.newContext({ locale: 'es-UY', viewport: { width: 1280, height: 800 } }); const p = await ctx.newPage();
    await p.goto(`http://127.0.0.1:8131/ondi/${H}/wifi/?ejemplo`); await p.waitForFunction(() => window.OW && OW.calor && OW.calor.listo, null, { timeout: 20000 });
    await p.click('#proyBtn'); await p.click('#menu [data-a="idioma"]'); await p.click('#dlg .idm-b'); await p.waitForSelector('#dlg [data-idioma="pt"]');
    await Promise.all([p.waitForEvent('load'), p.click('#dlg [data-idioma="pt"]')]); for (let i = 0; i < 3; i++) { try { await p.waitForFunction(() => window.OW && OW.E.p && document.querySelector('.pestanas [data-tab="detalles"]').textContent === 'Detalhes', null, { timeout: 8000 }); break; } catch (e) { await p.waitForTimeout(300); } }
    ok('el menú del proyecto cambia el idioma (y queda elegido)', await p.evaluate(() => document.querySelector('.pestanas [data-tab="detalles"]').textContent === 'Detalhes' && localStorage.getItem('ondi.idioma') === 'pt')); await ctx.close(); }
  await b.close(); web.close();
  console.log(n + ' capturas en ' + SAL); console.log(R.filter(x => x).length + ' de ' + R.length + ' pasan'); process.exit(R.every(x => x) ? 0 : 1);
})().catch(e => { console.error(e); process.exit(1); });
