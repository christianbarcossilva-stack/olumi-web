/* Barra de Unity Tech (vista previa B, 17/12/2026): menú de productos, menú del celular y cierre con Esc o tocando afuera.
   Sin on…= en el HTML (CSP del sitio). El interruptor de día y noche es el común de la familia (/tema.js, <ut-tema clave="ut.theme">). */
(() => {
  const b = document.querySelector('[data-barra]'); if (!b) return;
  const drop = b.querySelector('.barra-drop'), db = drop && drop.querySelector('button'), mb = b.querySelector('.barra-menu');
  const pon = (el, btn, on) => { el.classList.toggle(el === b ? 'abierta' : 'abierto', on); btn.setAttribute('aria-expanded', on); };
  const cerrar = () => { if (drop) pon(drop, db, false); if (mb) pon(b, mb, false); };
  db && db.addEventListener('click', e => { e.stopPropagation(); pon(drop, db, !drop.classList.contains('abierto')); });
  mb && mb.addEventListener('click', e => { e.stopPropagation(); const on = !b.classList.contains('abierta'); pon(b, mb, on); if (!on && drop) pon(drop, db, false); });
  drop && matchMedia('(hover:hover) and (min-width:821px)').matches && (drop.addEventListener('mouseenter', () => pon(drop, db, true)), drop.addEventListener('mouseleave', () => pon(drop, db, false)));
  document.addEventListener('click', e => { if (!b.contains(e.target) || e.target.closest('a')) cerrar(); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && (b.classList.contains('abierta') || (drop && drop.classList.contains('abierto')))) { cerrar(); (mb && getComputedStyle(mb).display !== 'none' ? mb : db).focus(); } });
})();
