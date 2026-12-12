#!/bin/bash
# Trae de Supabase (nube) los secretos de la bóveda a la base propia. No los muestra ni los guarda en ningún archivo:
# pasan directo de una base a la otra.
#   bash /srv/unitytech/base/boveda.sh     pide la clave de la base de Supabase (no se ve al escribir)
# Hoy hay uno: kliva_clave_firma, la clave privada que firma las licencias de Kliva. Si no se trae, la base propia
# inventa una clave nueva la primera vez que se pide una licencia, y los Kliva ya instalados no la reconocen.
# Se puede repetir: si el secreto ya está igual, no cambia nada.
set -uo pipefail
B=${UT_RAIZ:-/srv/unitytech}/base
REF=pgriavmcmscchxdnfglv; HOST=aws-1-sa-east-1.pooler.supabase.com; USR=postgres.$REF
PGP=$(grep -m1 '^POSTGRES_PASSWORD=' "$B/config/.env" | cut -d= -f2- | sed 's/^["\x27]//; s/["\x27]$//')
propia() { PGPASSWORD="$PGP" docker exec -i -e PGPASSWORD supabase-db psql -h 127.0.0.1 -U supabase_admin -d postgres -qAt -v ON_ERROR_STOP=1 "$@"; }
[ -n "${SB_CLAVE:-}" ] || { read -rsp "Clave de la base de Supabase (no se ve al escribir): " SB_CLAVE; echo; }
nube() { PGPASSWORD="$SB_CLAVE" PGSSLMODE=require docker exec -e PGPASSWORD -e PGSSLMODE supabase-db psql -h "$HOST" -p 5432 -U "$USR" -d postgres -qAt -v ON_ERROR_STOP=1 "$@"; }
HUELLA="select name||' '||left(encode(sha256(convert_to(decrypted_secret,'utf8')),'hex'),12) from vault.decrypted_secrets order by name"

r=$(nube -c "select 'conectado'" 2>&1 </dev/null)
[ "$r" = conectado ] || { unset SB_CLAVE; echo "No conecta con Supabase. Si dice «password authentication failed», la clave está mal o Supabase todavía no la tomó (esperá un minuto)."; echo "$r" | tail -1 | cut -c1-160; exit 1; }
en_nube=$(nube -c "$HUELLA" </dev/null) || { unset SB_CLAVE; echo "No pude leer la bóveda de Supabase."; exit 1; }
[ -n "$en_nube" ] || { unset SB_CLAVE; echo "La bóveda de Supabase está vacía: no hay nada para traer."; exit 0; }
echo "En Supabase: $(echo "$en_nube" | cut -d' ' -f1 | tr '\n' ' ')"
antes=$(propia -c "$HUELLA" </dev/null)

# cada secreto viaja como una sentencia que lo crea o lo reemplaza; va de psql a psql, nunca a la pantalla ni al disco
nube -c "select format('do \$ut\$ declare i uuid; begin select id into i from vault.secrets where name = %L; if i is null then perform vault.create_secret(%L, %L, %L); else perform vault.update_secret(i, %L); end if; end \$ut\$;', name, decrypted_secret, name, coalesce(description,''), decrypted_secret) from vault.decrypted_secrets" </dev/null | propia >/dev/null
ok=$?
unset SB_CLAVE
[ "$ok" = 0 ] || { echo "No se pudo guardar en la bóveda propia. No cambió nada."; exit 1; }

ahora=$(propia -c "$HUELLA" </dev/null)
f=0
while read -r n h; do [ -n "$n" ] || continue
  if echo "$ahora" | grep -qx "$n $h"; then
    if echo "$antes" | grep -qx "$n $h"; then echo "  bien   $n: ya estaba, igual que en Supabase"
    elif echo "$antes" | grep -q "^$n "; then echo "  bien   $n: había otra distinta (creada acá) y quedó la de Supabase"
    else echo "  bien   $n: traída, idéntica a la de Supabase"; fi
  else echo "  FALLA  $n: no quedó igual que en Supabase"; f=1; fi
done <<< "$en_nube"
[ "$f" = 0 ] && echo "Listo." || exit 1
