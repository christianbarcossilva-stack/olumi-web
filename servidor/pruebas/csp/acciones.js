// Acciones para recorrer.js: «/ruta acción» en paginas.txt. Tocan el menú de la app pantalla por pantalla para que cargue lo de cada una.
const menu = async (p, extra = '') => {
  const els = await p.$$(`nav a[href^="#"], nav button, aside a[href^="#"], aside button, [data-nav]${extra}`);
  const vistos = new Set();
  for (const e of els) {
    const t = ((await e.innerText().catch(() => '')) || '').trim().split('\n')[0];
    if (!t || vistos.has(t) || /salir|cerrar sesi|borrar|eliminar|modo noche|tema/i.test(t) || !(await e.isVisible().catch(() => false))) continue;
    vistos.add(t); await e.click({ timeout: 3000 }).catch(() => {}); await p.waitForTimeout(1800);
  }
  return vistos.size;
};
module.exports = {
  menu: p => menu(p),
  // Ondi: la demostración, un cliente abierto (con su maqueta 3D) y el resto del menú
  ondi: async p => { await p.getByText('Ver la demostración').click(); await p.waitForTimeout(4000);
    const c = await p.$('[data-sim], .card[data-site], .card'); if (c) { await c.click().catch(() => {}); await p.waitForTimeout(8000); }
    await menu(p); },
};
