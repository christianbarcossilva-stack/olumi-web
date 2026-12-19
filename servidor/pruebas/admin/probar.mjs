// Prueba del panel de administración (/admin/) con la base de mentira: entrada y permisos, cada sección en 1440, 820 y 390 de día y de noche
// (capturas, errores de consola, CSP y scroll de costado), sin admin-1912.sql y con él, con y sin cobro-2.0, y las acciones (confirmar + anotar).
//   node srv.mjs &   y después   node probar.mjs [puerto=8790] [carpeta de capturas]
import { createRequire } from 'node:module';
import { mkdirSync } from 'node:fs';
const require = createRequire(process.env.PW || '/opt/npm-tools/node_modules/');
const { chromium } = require('playwright');
const P = process.argv[2] || 8790, B = `http://127.0.0.1:${P}/admin/`, FOTOS = process.argv[3] || '/tmp/admin-capturas/';
mkdirSync(FOTOS, { recursive: true });
const nav = await chromium.launch({ executablePath: process.env.CHROME || '/usr/bin/google-chrome', args: ['--no-sandbox'] });
let fallas = 0; const bien = t => console.log('  bien · ' + t), mal = t => { fallas++; console.log('  MAL  · ' + t); };
const O2 = '00000002-0000-4000-8000-000000000002', O4 = '00000004-0000-4000-8000-000000000004';
async function pagina({ ancho = 1440, alto = 900, tema = 'dark', ls = {} } = {}) {
  const ctx = await nav.newContext({ viewport: { width: ancho, height: alto }, deviceScaleFactor: 1, locale: 'es-UY', hasTouch: ancho < 800 });
  await ctx.addInitScript(([ls, tema]) => { if (sessionStorage.getItem('__ok')) return; sessionStorage.setItem('__ok', 1); localStorage.clear(); localStorage.setItem('admin.tema', tema); for (const k in ls) localStorage.setItem(k, ls[k]);
    addEventListener('securitypolicyviolation', e => console.error('CSP: ' + e.violatedDirective + ' ' + e.blockedURI)); }, [ls, tema]);
  const p = await ctx.newPage(); p.errores = [];
  p.on('console', m => { if (m.type() === 'error') p.errores.push(m.text()); }); p.on('pageerror', e => p.errores.push(e.message));
  p.cerrar = () => ctx.close(); return p;
}
const ir = async (p, h = '') => { await p.goto(B + h); await p.waitForTimeout(700); };
const rpcs = p => p.evaluate(() => (window.__rpcs || []).map(r => r[0]));
const costado = p => p.evaluate(() => document.documentElement.scrollWidth - innerWidth);

console.log('== Entrada y permisos');
{ const p = await pagina({ ls: { 'mock.sesion': 'no' } }); await ir(p);
  (await p.locator('#entrar input[type=email]').count()) ? bien('sin sesión pide entrar') : mal('sin sesión no pide entrar');
  const r = await rpcs(p); r.length === 0 ? bien('sin sesión no se pide ningún dato') : mal('sin sesión se pidió: ' + r.join(', '));
  await p.screenshot({ path: FOTOS + 'entrar-noche.png' }); await p.cerrar(); }
{ const p = await pagina({ ls: { 'mock.sesion': 'comun' } }); await ir(p);
  (await p.getByText('Tu cuenta no es de administración').count()) ? bien('una cuenta común ve «no es de administración»') : mal('la cuenta común no ve el aviso');
  const r = await rpcs(p); r.join() === 'is_platform_admin' ? bien('una cuenta común solo pregunta is_platform_admin') : mal('la cuenta común pidió: ' + r.join(', '));
  (await p.locator('#main').count()) ? mal('la cuenta común ve el panel') : bien('la cuenta común no ve el panel'); await p.cerrar(); }

console.log('== Cada sección: 1440, 820 y 390, de noche y de día (con admin-1912.sql y el vigía)');
const VISTAS = ['inicio', 'empresas', 'cobros', 'reclamos', 'plataformas', 'registro'];
for (const [ancho, alto] of [[1440, 900], [820, 1180], [390, 844]]) for (const tema of ['dark', 'light']) {
  const p = await pagina({ ancho, alto, tema, ls: { 'mock.sql': '1', 'mock.vigia': 'bien' } }); let peor = 0;
  for (const v of VISTAS) { await ir(p, '#' + v); peor = Math.max(peor, await costado(p)); await p.screenshot({ path: `${FOTOS}${v}-${ancho}-${tema === 'dark' ? 'noche' : 'dia'}.png`, fullPage: ancho !== 1440 && v !== 'inicio' ? false : false }); }
  await ir(p, `#empresas/e/${O2}`); await p.waitForTimeout(500); peor = Math.max(peor, await costado(p)); await p.screenshot({ path: `${FOTOS}ficha-${ancho}-${tema === 'dark' ? 'noche' : 'dia'}.png` });
  if (ancho === 390) { await ir(p, '#reclamos'); await p.locator('[data-sel]').first().click(); await p.waitForTimeout(300); await p.screenshot({ path: `${FOTOS}reclamo-390-${tema === 'dark' ? 'noche' : 'dia'}.png` });
    (await p.locator('.det-caja').isVisible()) && !(await p.locator('.lista-caja').isVisible()) ? bien(`390 ${tema}: el reclamo se abre solo, con «Volver»`) : mal(`390 ${tema}: el detalle del reclamo no queda solo`);
    await ir(p, '#inicio'); await p.locator('.tope [data-a=menu]').click(); await p.waitForTimeout(400); await p.screenshot({ path: `${FOTOS}menu-390-${tema === 'dark' ? 'noche' : 'dia'}.png` });
    (await p.locator('.lado').isVisible()) ? bien(`390 ${tema}: el menú entra desde la izquierda`) : mal(`390 ${tema}: el menú no se ve`); }
  peor > 0 ? mal(`${ancho} ${tema}: scroll de costado (${peor} px)`) : bien(`${ancho} ${tema}: sin scroll de costado en las 6 secciones y la ficha`);
  p.errores.length ? mal(`${ancho} ${tema}: errores de consola: ${[...new Set(p.errores)].join(' | ')}`) : bien(`${ancho} ${tema}: sin errores de consola ni de CSP`);
  await p.cerrar();
}

console.log('== Sin admin-1912.sql (como hoy en la base)');
{ const p = await pagina({ ls: {} }); await ir(p, '#registro');
  (await p.getByText('falta activar').count()) ? bien('Registro dice «falta activar» admin-1912.sql') : mal('Registro no avisa que falta');
  await ir(p, '#cobros'); await p.waitForTimeout(500);
  (await p.getByText('Leídos empresa por empresa', { exact: false }).count()) ? bien('Facturación lee los cobros con admin_billing, empresa por empresa') : mal('sin admin_cobros no aparecen los cobros');
  (await p.getByText('14 días').count()) ? bien('Facturación muestra la gracia de 14 días y que lo pedido es más de 20') : mal('no se ve la gracia');
  await p.screenshot({ path: FOTOS + 'cobros-sin-sql.png', fullPage: true });
  await ir(p, '#empresas'); (await p.locator('[data-ficha]').count()) >= 10 ? bien('Empresas arma la lista con lo de cada app') : mal('Empresas vacía sin admin_empresas');
  await ir(p, `#empresas/e/${O4}`); await p.waitForTimeout(400); await p.locator('form[data-f=ondi-plan] select').selectOption('pro'); await p.locator('form[data-f=ondi-plan] button').click();
  (await p.getByText('no va a quedar anotado').count()) ? bien('la confirmación avisa que el registro falta activarlo') : mal('la confirmación no avisa del registro');
  await p.locator('.dlg [data-r="1"]').click(); await p.waitForTimeout(500);
  const r = await rpcs(p); r.includes('ondi_super_empresa') ? bien('cambiar el plan de Ondi llama a ondi_super_empresa') : mal('no se llamó ondi_super_empresa');
  p.errores.length ? mal('errores: ' + p.errores.join(' | ')) : bien('sin errores de consola'); await p.cerrar(); }
{ const p = await pagina({ ls: { 'mock.cobro2': 'no' } }); await ir(p, '#cobros');
  (await p.getByText('30 días').count()) && (await p.getByText('cobro-2.0.sql').count()) ? bien('sin cobro-2.0: 30 días de gracia (como antes) y lo dice') : mal('sin cobro-2.0 la gracia no se explica');
  p.errores.length ? mal('errores: ' + p.errores.join(' | ')) : bien('sin cobro-2.0, sin errores'); await p.cerrar(); }
{ const p = await pagina({ ls: { 'mock.ondi': 'no' } }); await ir(p, '#empresas');
  (await p.getByText('ondi_super').count()) ? bien('si la cuenta no está en ondi_super, lo dice y lo demás anda') : mal('no avisa lo de ondi_super');
  p.errores.length ? mal('errores: ' + p.errores.join(' | ')) : bien('sin errores'); await p.cerrar(); }
{ const p = await pagina({ ls: { 'mock.sql': '1', 'mock.vacio': '1' } }); await ir(p, '#inicio'); await p.screenshot({ path: FOTOS + 'inicio-vacio.png' });
  (await p.getByText('Nada pendiente').count()) ? bien('base vacía: «Nada pendiente»') : mal('base vacía sin mensaje');
  p.errores.length ? mal('errores con base vacía: ' + p.errores.join(' | ')) : bien('base vacía sin errores'); await p.cerrar(); }

console.log('== Acciones con admin-1912.sql: confirmación y registro');
{ const p = await pagina({ ls: { 'mock.sql': '1' } }); await ir(p, `#empresas/e/${O2}`); await p.waitForTimeout(400);
  await p.locator('[data-a=pago][data-m="1"]').click(); await p.waitForTimeout(200);
  (await p.locator('.dlg').count()) ? bien('«Pagó 1 mes» pide confirmación') : mal('«Pagó 1 mes» no confirma');
  await p.screenshot({ path: FOTOS + 'confirmar-pago.png' });
  await p.keyboard.press('Escape'); await p.waitForTimeout(150); (await p.locator('.dlg').count()) ? mal('Esc no cancela') : bien('Esc cancela sin hacer nada');
  !(await rpcs(p)).includes('admin_set_plan') ? bien('cancelar no cambia nada') : mal('cancelar cambió el plan');
  await p.locator('[data-a=pago][data-m="1"]').click(); await p.locator('.dlg [data-r="1"]').click(); await p.waitForTimeout(600);
  const r = await rpcs(p); r.includes('admin_set_plan') && r.includes('admin_anotar') ? bien('confirmar llama a admin_set_plan y lo anota') : mal('pago: ' + r.join(','));
  const ult = await p.evaluate(() => window.__rpcs.filter(x => x[0] === 'admin_anotar').pop()?.[1]);
  ult?.accion?.startsWith('Registró un pago') && ult.o === O2 ? bien('el registro dice qué y de qué empresa: ' + ult.accion) : mal('registro raro: ' + JSON.stringify(ult));
  await ir(p, '#cobros'); await p.locator('form[data-f=gracia] input').fill('25'); await p.locator('form[data-f=gracia] button').click(); await p.locator('.dlg [data-r="1"]').click(); await p.waitForTimeout(600);
  (await rpcs(p)).includes('admin_set_gracia') && (await p.getByText('25 días').count()) ? bien('la gracia se cambia desde Facturación (admin_set_gracia) y se ve 25') : mal('la gracia no cambió');
  await ir(p, '#reclamos'); await p.locator('[data-sel^="p"]').first().click(); await p.locator('form[data-f=pedido] textarea').fill('Lo miramos hoy.'); await p.locator('form[data-f=pedido] select').selectOption('en_curso');
  await p.locator('form[data-f=pedido] button').click(); await p.locator('.dlg [data-r="1"]').click(); await p.waitForTimeout(500);
  (await rpcs(p)).includes('ondi_super_responder') ? bien('responder un pedido de Ondi llama a ondi_super_responder') : mal('no se respondió el pedido');
  await p.keyboard.press(process.platform === 'darwin' ? 'Meta+k' : 'Control+k'); await p.keyboard.type('barraca'); await p.keyboard.press('Enter'); await p.waitForTimeout(500);
  (await p.locator('#ficha-t').textContent()) === 'Barraca Norte' ? bien('⌘K busca una empresa y abre su ficha') : mal('⌘K no abrió la ficha');
  await p.keyboard.press('Escape'); await p.waitForTimeout(300); (await p.locator('body.con-ficha').count()) ? mal('Esc no cierra la ficha') : bien('Esc cierra la ficha');
  await ir(p, '#registro'); await p.screenshot({ path: FOTOS + 'registro-con-acciones.png' });
  p.errores.length ? mal('errores: ' + p.errores.join(' | ')) : bien('sin errores de consola'); await p.cerrar(); }

await nav.close();
console.log(fallas ? `HAY ${fallas} FALLAS` : 'TODO BIEN'); process.exit(fallas ? 1 : 0);
