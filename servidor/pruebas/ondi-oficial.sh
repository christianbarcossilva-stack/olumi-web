#!/bin/bash
# Corre las pruebas de Ondi beta contra la app oficial (ondi/app + motor), antes de subir un pase (ondi_pase.py y motor_pase.py): bash servidor/pruebas/ondi-oficial.sh
# Usa una copia de las pruebas con las rutas cambiadas; la borra al terminar.
cd "$(dirname "$0")/../.." || exit 1; C=servidor/pruebas-oficial; rm -rf $C; cp -r servidor/pruebas $C; trap 'rm -rf $C' EXIT
grep -rlE 'ondi.{1,2}beta|motor.{1,2}beta|ondi-beta' $C | xargs sed -i -E 's#ondi\\/beta#ondi\\/app#g; s#ondi/beta#ondi/app#g; s#motor/beta#motor#g; s#motor\\/beta#motor#g; s#ondi-beta#ondi#g'
# la beta de Olumi lleva a la beta de Ondi: esos renglones quedan como estaban
sed -i -E "/uta-m a\[data-uta=ondi\]|a\[href\*=|href === /s#ondi(\\\\?)/app#ondi\1/beta#g; s#includes\('/ondi/app/'\)\) sessionStorage#includes('/ondi/')) sessionStorage#" $C/sincro/pantallas.js
mal=0; for t in seguridad/ondi.js documentacion/relevar-red.js documentacion/toda-la-red.js errores/errores.js ondi-estilo.js ondi-lugar/probar.cjs sincro/pantallas.js; do
  if PUERTO=$((9100 + RANDOM % 800)) node $C/$t > /tmp/ondi-oficial.txt 2>&1; then echo "bien   $t"; else mal=1; echo "FALLA  $t"; grep -iE 'falla|mal |error' /tmp/ondi-oficial.txt | head -5; fi; done; exit $mal
