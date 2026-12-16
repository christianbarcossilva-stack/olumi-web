-- =====================================================================
-- Olumi 1.60 (beta) · Presupuesto con opciones (Buena / Mejor / Óptima): el cliente elige una en el portal.
-- SIN APLICAR. NO CORRER sin el «sí» de Christian. Se puede correr más de una vez.
-- Dónde: en la base del servidor propio (psql … -f presupuesto-opciones-1.60.sql) o en Supabase → SQL Editor.
--
-- Qué hace: una sola función nueva, portal_quote_opcion(o, qid, opcion, nombre). No crea tablas ni columnas.
--   · la puede llamar solo una persona del cliente (rol «cliente») con permiso de presupuestos, y solo para un presupuesto
--     de SU cliente que esté «enviado» (las mismas reglas que portal_quote, la de Aceptar / Rechazar);
--   · deja el presupuesto «aceptado» con la opción elegida: opElegida, opPor = 'portal', opEn, y sus líneas pasan a ser las
--     de la elegida (así el total, los reportes, la factura y la obra salen de la elegida sin cambiar nada más);
--   · si el presupuesto es de una oportunidad abierta, la oportunidad toma el monto de la elegida (misma cuenta que la app:
--     líneas, descuento, IVA 22 %) y queda anotado en su historial. No la da por ganada: eso lo sigue haciendo el equipo
--     con «Crear la obra», como cuando el cliente acepta un presupuesto común desde el portal.
--   · devuelve {total, monto} para que el portal pueda decirlo.
-- Mientras no se aplique, la beta muestra las opciones al cliente y, si toca «Elegir», le dice que lo avise por WhatsApp.
--
-- Antes de aplicar, revisar una cosa que no está en el repositorio: la función portal_docs (lo que lee el portal) tiene que
-- devolver los campos «opciones», «opRec» y «opElegida» de cada presupuesto. Si devuelve el documento entero (como parece por
-- la app), no hay que tocarla. Si arma el documento campo por campo, hay que sumarle esos tres.
-- =====================================================================

create or replace function public.portal_quote_opcion(o uuid, qid text, opcion text, nombre text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare cid text; q jsonb; op jsonb; lin jsonb; sub numeric; des numeric; base numeric; iva numeric; total numeric;
  oid text; od jsonb; ahora bigint := (extract(epoch from now()) * 1000)::bigint; nom text := left(coalesce(nombre, ''), 120);
  num_ text; opnom text;
begin
  cid := public.my_client_id(o);
  if cid is null or not public.my_portal_perm(o, 'presupuestos') then raise exception 'sin_permiso'; end if;
  select data into q from docs where org_id = o and col = 'presupuestos' and id = qid for update;
  if q is null or q->>'clienteId' is distinct from cid or q->>'estado' is distinct from 'enviado' then raise exception 'no_disponible'; end if;
  if jsonb_typeof(q->'opciones') is distinct from 'array' or jsonb_array_length(q->'opciones') < 2 then raise exception 'sin_opciones'; end if;
  select e into op from jsonb_array_elements(q->'opciones') e where e->>'id' = opcion limit 1;
  if op is null then raise exception 'opcion_inexistente'; end if;
  lin := case when jsonb_typeof(op->'lineas') = 'array' then op->'lineas' else '[]'::jsonb end;
  opnom := coalesce(nullif(btrim(op->>'nombre'), ''), 'Opción');

  -- la misma cuenta que calcQ() de la app: cada línea redondeada a 2, descuento %, IVA 22 % si corresponde
  select coalesce(sum(round(
           (case when jsonb_typeof(l->'cant') = 'number' then (l->>'cant')::numeric when l->>'cant' ~ '^\s*-?[0-9]+(\.[0-9]+)?\s*$' then (l->>'cant')::numeric else 0 end) *
           (case when jsonb_typeof(l->'precio') = 'number' then (l->>'precio')::numeric when l->>'precio' ~ '^\s*-?[0-9]+(\.[0-9]+)?\s*$' then (l->>'precio')::numeric else 0 end), 2)), 0)
    into sub from jsonb_array_elements(lin) l;
  des := round(sub * (case when jsonb_typeof(q->'descuento') = 'number' then (q->>'descuento')::numeric when q->>'descuento' ~ '^\s*[0-9]+(\.[0-9]+)?\s*$' then (q->>'descuento')::numeric else 0 end) / 100, 2);
  base := round(sub - des, 2);
  iva := case when coalesce(q->>'iva', 'false') = 'true' then round(base * 0.22, 2) else 0 end;
  total := round(base + iva, 2);

  update docs set data = q || jsonb_build_object(
      'estado', 'aceptado', 'opElegida', opcion, 'opPor', 'portal', 'opEn', ahora, 'lineas', lin,
      'respuestaPortal', jsonb_build_object('nombre', nom, 'en', ahora, 'user', auth.uid(), 'opcion', opcion)),
    updated_at = now()
  where org_id = o and col = 'presupuestos' and id = qid;

  -- la oportunidad toma el monto de la elegida (solo si sigue abierta)
  oid := nullif(q->>'oportunidadId', '');
  if oid is not null then
    select data into od from docs where org_id = o and col = 'oportunidades' and id = oid for update;
    if od is not null and coalesce(od->>'etapa', 'nuevo') not in ('gan', 'per') then
      num_ := (case when q->>'moneda' = 'USD' then 'US$ ' else '$ ' end) || replace(to_char(round(total), 'FM999,999,999,990'), ',', '.');
      update docs set data = od || jsonb_build_object('monto', round(total), 'moneda', coalesce(q->>'moneda', od->>'moneda', 'UYU'), 'actualizado', ahora,
          'bitacora', (case when jsonb_typeof(od->'bitacora') = 'array' then od->'bitacora' else '[]'::jsonb end) || jsonb_build_array(jsonb_build_object(
            'id', 'p' || ahora::text, 'ts', ahora, 'by', '', 'tipo', 'sys',
            'text', format('%s eligió la opción «%s» del presupuesto %s en el portal: %s', coalesce(nullif(nom, ''), 'El cliente'), opnom, coalesce(q->>'numero', ''), num_)))),
        updated_at = now()
      where org_id = o and col = 'oportunidades' and id = oid;
    end if;
  end if;
  return jsonb_build_object('total', total, 'monto', round(total));
end $$;

-- Permisos: como portal_quote. Nadie de afuera; solo quien entró con su cuenta (adentro se fija que sea del cliente y tenga permiso).
revoke all on function public.portal_quote_opcion(uuid, text, text, text) from public, anon, authenticated;
grant execute on function public.portal_quote_opcion(uuid, text, text, text) to authenticated, service_role;
notify pgrst, 'reload schema';
