-- =====================================================================
-- Olumi 1.64 · Equipos del cliente — PROPUESTA, NO APLICADA. No correr sin el OK de Christian.
-- La beta anda sin esto: los equipos, sus notas internas («eqint») y el historial usan la tabla docs con las reglas de hoy,
-- y lo de Ondi se lee con las reglas que ya tiene Ondi (ondi_staff). Esto es solo para revisar dos funciones del portal
-- que no están en el repositorio, antes de pasar 1.64 a los clientes.
-- =====================================================================

-- 1) Lo que lee el portal (portal_docs): tiene que traer la colección 'equipos' del cliente (la pestaña «Equipos» ya existía)
--    y NO tiene que traer 'eqint' (notas internas y proveedor de cada equipo). Ver qué hace hoy:
select pg_get_functiondef('public.portal_docs(uuid)'::regprocedure);
--    Si trae todas las colecciones que no son de la lista de excluidas, sumar 'eqint' a esa lista (igual que 'tkint').
--    Si trabaja con una lista de permitidas, no hay que tocar nada.

-- 2) «Avisar una falla de este equipo» desde el portal manda el pedido con d->>'equipoId'.
--    Ver si portal_new_ticket lo guarda o lo descarta:
select pg_get_functiondef('public.portal_new_ticket(uuid,jsonb)'::regprocedure);
--    Si arma el ticket con una lista fija de campos, sumarle 'equipoId' SOLO si es un equipo de ese mismo cliente, por ejemplo:
--      'equipoId', (select e.id from docs e where e.org_id = o and e.col = 'equipos' and e.id = d->>'equipoId'
--                    and e.data->>'clienteId' = public.my_client_id(o))
--    Si no se cambia, el pedido igual llega con el equipo, la serie y el lugar escritos en el detalle,
--    y en la oficina se elige el equipo en el ticket.

-- 3) Comprobación después de usar la beta un tiempo: ningún equipo debería guardar notas internas ni proveedor
--    dentro del documento que lee el cliente (desde 1.64 van a 'eqint'; los viejos se mudan al editarlos).
select org_id, count(*) as equipos_con_datos_internos
from docs where col = 'equipos' and (data ? 'notas' or data ? 'proveedor')
group by org_id;
--    Para mudarlos todos de una vez (opcional, una sola vez):
-- insert into docs (org_id, col, id, data)
--   select d.org_id, 'eqint', d.id, jsonb_strip_nulls(jsonb_build_object('notas', d.data->'notas', 'proveedor', d.data->'proveedor', 'equipo', d.id))
--   from docs d where d.col = 'equipos' and (d.data ? 'notas' or d.data ? 'proveedor')
--   on conflict do nothing;
-- update docs set data = data - 'notas' - 'proveedor' where col = 'equipos' and (data ? 'notas' or data ? 'proveedor');
