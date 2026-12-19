// Girvo como cartero de la Sincronía (decisión de Christian, 19/12): cada app deja anotado «lo que pasó» en el buzón común de la base
// (ut_eventos, servidor/supabase/sincro-1912.sql) y Girvo lo lleva a la app que tiene que enterarse con las recetas de fábrica.
//   · Una receta es una función de la base que hace todo en una transacción (abrir el ticket, juntar el corte, respetar el tope)
//     y deja la nota cerrada con lo que pasó. Si tiene que esperar (el ticket sale a la hora de caído), deja la nota para esa hora.
//   · Si la base no contesta, reintenta a los 30 s, 2 min y 10 min; después queda en error y avisa. La nota no se pierde aunque
//     Girvo o el servidor se reinicien (las tomadas hace más de 10 min se vuelven a tomar).
//   · Lo que salió bien despierta también los flujos propios de esa empresa que empiezan con «Pasa algo en una app» (disparo.evento).
//   · Sin sincro-1912.sql aplicado no hace nada (lo dice una sola vez en el registro).
export const RECETAS = { 'ondi.equipo.caido': 'ut_ondi_caido', 'ondi.equipo.volvio': 'ut_ondi_volvio' };
export const ESPERAS = [30e3, 120e3, 600e3];
const faltaBuzon = (m) => /\b404\b|PGRST202|Could not find the function|does not exist/.test(m);

export function crearCartero({ almacen, motor = null, ahora = Date.now, log = console.log, avisar = null } = {}) {
  let falta = false;
  async function entregar(ev) {
    const fn = RECETAS[ev.tipo];
    if (!fn) return almacen.eventoFin(ev.id, 'ignorado', { motivo: `no hay receta para «${String(ev.tipo).slice(0, 60)}»` });
    let r;
    try { r = await almacen.receta(fn, ev.id); }
    catch (e) {
      const msg = String(e?.message || e).slice(0, 300), espera = ESPERAS[(ev.intentos || 1) - 1];
      if (espera !== undefined) return almacen.eventoFin(ev.id, 'pendiente', { error: msg, intento: ev.intentos || 1 }, new Date(ahora() + espera).toISOString());
      await almacen.eventoFin(ev.id, 'error', { error: msg, intento: ev.intentos || 1 });
      log(`sincro: la nota ${ev.id} (${ev.tipo}) quedó en error: ${msg}`);
      try { await avisar?.(ev.org_id, `⚠️ Girvo · Sincronía: no se pudo entregar «${ev.tipo}» después de ${ESPERAS.length + 1} intentos.\n${msg.slice(0, 200)}`); } catch { /* queda en el registro */ }
      return { estado: 'error' };
    }
    if (r?.estado === 'hecho' && motor?.evento) {                     // los flujos propios no frenan la receta: si fallan, se anota y sigue
      try { await motor.evento({ ...ev, resultado: r }); } catch (e) { log(`sincro: flujos de «${ev.tipo}»: ${e.message}`); }
    }
    return r;
  }
  // una vuelta: toma lo que toca y lo entrega de a uno (las recetas ya se turnan por empresa adentro de la base)
  async function vuelta(n = 20) {
    let evs;
    try { evs = await almacen.eventosTomar(n); }
    catch (e) { if (faltaBuzon(String(e?.message))) { if (!falta) log('sincro: falta activar (sincro-1912.sql sin aplicar): no reparte nada'); falta = true; return 0; } throw e; }
    falta = false;
    for (const ev of evs || []) await entregar(ev);
    return (evs || []).length;
  }
  return { vuelta, entregar, get falta() { return falta; } };
}
