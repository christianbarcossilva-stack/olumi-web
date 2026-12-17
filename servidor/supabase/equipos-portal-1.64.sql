-- Olumi 1.64 · «Avisar una falla de este equipo» desde el portal: el ticket queda enganchado al equipo.
-- Aplicado el 17/12/2026 con el sí de Christian («instala si», 11:41).
-- Toma la función portal_new_ticket tal como está en la base y le suma un campo: 'equipoId', solo si el equipo
-- es de ese mismo cliente (si no, queda null). No cambia nada más. Se puede volver a correr (si ya está, no hace nada).
do $$
declare f text; n text;
begin
  f := pg_get_functiondef('public.portal_new_ticket(uuid,jsonb)'::regprocedure);
  if position('''equipoId''' in f) > 0 then raise notice 'ya tenía equipoId'; return; end if;
  if (length(f) - length(replace(f, '''obra'', left(', ''))) <> length('''obra'', left(') then
    raise exception 'no encontré una sola vez ''obra'', left( en portal_new_ticket: no toco nada';
  end if;
  n := replace(f, '''obra'', left(', '''equipoId'', (select e.id from docs e where e.org_id = o and e.col = ''equipos'' and e.id = d->>''equipoId'' and e.data->>''clienteId'' = cid),
    ''obra'', left(');
  execute n;
end $$;
select case when position('''equipoId''' in pg_get_functiondef('public.portal_new_ticket(uuid,jsonb)'::regprocedure)) > 0
  then 'listo' else 'NO QUEDÓ' end as equipo_en_portal;
