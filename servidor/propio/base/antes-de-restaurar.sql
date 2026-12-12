-- Lo que hay que hacerle a una base de Supabase recién creada ANTES de cargarle un respaldo (base.sql.gz).
-- Lo usa el ensayo (probar-respaldo.sh) y es el primer paso de una restauración de verdad. Probado el 12/12/2026.
--
-- 1. La imagen trae tablas viejas de cuentas (auth) y de archivos (storage). Con ellas puestas, los usuarios del respaldo
--    NO entran (les faltan columnas y la carga falla sin avisar fuerte). Se sacan los dos esquemas enteros y el respaldo
--    los crea como estaban. Por eso el respaldo se carga con SOLO la base prendida, antes de arrancar los demás servicios.
-- 2. La imagen da permisos «por defecto» a todo lo que se crea en public (al visitante, al usuario…). Con eso puesto,
--    todo lo restaurado queda abierto para el visitante. Se ponen en cero; el respaldo trae los suyos y los repone al final.
drop schema if exists auth cascade;
drop schema if exists storage cascade;
do $$ declare r record; begin
  for r in select pg_get_userbyid(d.defaclrole) rol, n.nspname esquema, d.defaclobjtype tipo, x.grantee g
           from pg_default_acl d join pg_namespace n on n.oid = d.defaclnamespace, aclexplode(d.defaclacl) x
           where x.grantee <> d.defaclrole loop
    execute format('alter default privileges for role %I in schema %I revoke all on %s from %s', r.rol, r.esquema,
      case r.tipo when 'r' then 'tables' when 'S' then 'sequences' when 'f' then 'functions' when 'T' then 'types' else 'schemas' end,
      case when r.g = 0 then 'public' else quote_ident(pg_get_userbyid(r.g)) end);
  end loop;
end $$;
