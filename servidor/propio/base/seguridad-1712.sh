#!/bin/bash
# Seguridad del 17/12/2026 (OK de Christian). Uso:
#   bash seguridad-1712.sh ver       muestra lo que se va a tocar, sin cambiar nada
#   bash seguridad-1712.sh tablas    quita al visitante (anon) los permisos de tablas que ninguna regla le abre (con RLS prendido, igual no podía leerlas)
#   bash seguridad-1712.sh huella    las huellas para permisos.huella después de cambiar permisos
set -euo pipefail
B=${UT_RAIZ:-/srv/unitytech}/base
PGP=$(grep -m1 '^POSTGRES_PASSWORD=' "$B/config/.env" | cut -d= -f2- | sed 's/^["\x27]//; s/["\x27]$//')
sql() { PGPASSWORD="$PGP" docker exec -i -e PGPASSWORD supabase-db psql -h 127.0.0.1 -U supabase_admin -d postgres -v ON_ERROR_STOP=1 -qAt "$@"; }
# tablas de public con RLS prendido, algún permiso para anon y ninguna regla que valga para anon (roles anon o public)
SIN_REGLA="select c.relname from pg_class c join pg_namespace n on n.oid=c.relnamespace
  where n.nspname='public' and c.relkind in ('r','p') and c.relrowsecurity and c.relname not like 'auto\_%'
  and has_table_privilege('anon', c.oid, 'select,insert,update,delete')
  and not exists (select 1 from pg_policies p where p.schemaname='public' and p.tablename=c.relname and (p.roles && array['anon','public']::name[]))
  order by 1"
case ${1:-ver} in
ver)
  echo "== Tablas a las que se le quita el visitante (RLS prendido y ninguna regla para él):"; sql -c "$SIN_REGLA" | sed 's/^/   /'
  echo "== OJO: tablas SIN RLS que el visitante puede tocar (no se cambian solas):"
  sql -c "select c.relname from pg_class c join pg_namespace n on n.oid=c.relnamespace where n.nspname='public' and c.relkind in ('r','p') and not c.relrowsecurity and has_table_privilege('anon', c.oid, 'select,insert,update,delete') order by 1" | sed 's/^/   /'
  echo "== Funciones que dicen datos de cualquier empresa, y quién las usa:"
  for f in org_members org_storage_bytes org_max_users org_storage_ok org_plan org_has; do
    echo "-- $f"; sql -c "select pg_get_functiondef(p.oid) from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and p.proname='$f'"
    sql -c "select '   regla: '||tablename||'.'||policyname from pg_policies where schemaname in ('public','storage') and (qual ilike '%$f(%' or with_check ilike '%$f(%')
            union all select '   función: '||p.oid::regprocedure||case when p.prosecdef then ' (definer)' else '' end from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and p.proname<>'$f' and p.prosrc ilike '%$f(%'"
  done
  echo "== Puertos 2223 y 12820"; ss -ltnp | grep -E ':(2223|12820)\b' || echo "   nadie escucha"; ufw status numbered | grep -E '2223|12820' || echo "   ufw no los menciona";;
tablas)
  L=$(sql -c "$SIN_REGLA"); [ -n "$L" ] || { echo "Nada que quitar."; exit 0; }
  { echo 'begin;'; for t in $L; do echo "revoke all on table public.$t from anon;"; done; echo 'commit;'; } | sql
  sql -c "notify pgrst, 'reload schema'"; echo "Listo: al visitante se le quitaron $(echo "$L" | wc -l) tablas: $(echo $L)";;
huella)
  sql <<'SQL'
with f as (select p.oid::regprocedure::text nombre, has_function_privilege('anon',p.oid,'execute') a, has_function_privilege('authenticated',p.oid,'execute') u, has_function_privilege('service_role',p.oid,'execute') s, exists(select 1 from aclexplode(coalesce(p.proacl, acldefault('f',p.proowner))) x where x.grantee=0) pub from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public'),
t as (select c.relname,
  (select string_agg(x.privilege_type, ',' order by x.privilege_type) from aclexplode(coalesce(c.relacl, acldefault('r',c.relowner))) x join pg_roles r on r.oid=x.grantee where r.rolname='anon' and x.privilege_type<>'MAINTAIN') a,
  (select string_agg(x.privilege_type, ',' order by x.privilege_type) from aclexplode(coalesce(c.relacl, acldefault('r',c.relowner))) x join pg_roles r on r.oid=x.grantee where r.rolname='authenticated' and x.privilege_type<>'MAINTAIN') u,
  (select string_agg(a.attname||'>'||r.rolname||'>'||x.privilege_type, ',' order by a.attname, r.rolname, x.privilege_type) from pg_attribute a, aclexplode(a.attacl) x join pg_roles r on r.oid=x.grantee where a.attrelid=c.oid and a.attacl is not null and not a.attisdropped) col
  from pg_class c join pg_namespace n on n.oid=c.relnamespace where n.nspname='public' and c.relkind in ('r','p'))
select 'fn_huella='||md5(string_agg(nombre||':'||a||u||s||pub, '|' order by nombre)) from f where nombre not like 'auto\_%'
union all select 'tb_huella='||md5(string_agg(relname||':'||coalesce(a,'-')||':'||coalesce(u,'-')||':'||coalesce(col,'-'), '|' order by relname)) from t where relname not like 'auto\_%'
union all select 'fn_total='||count(*) from f where nombre not like 'auto\_%'
union all select 'tb_total='||count(*) from t where relname not like 'auto\_%';
SQL
;;
*) echo "Uso: bash $0 ver|tablas|huella"; exit 1;;
esac
