#!/bin/bash
# Graba varias escenas una tras otra: ./grabar.sh h tecnico presupuesto …  (o v …). Deja el registro en cuadros/registro.txt
cd "$(dirname "$0")"; g=$1; shift
for e in "$@"; do echo "== $g-$e $(date +%T)" >> cuadros/registro.txt
  timeout 3000 node guion-$g.js $e 2>&1 | grep -v WebSocket >> cuadros/registro.txt; echo "   fin $g-$e $(date +%T) (código $?)" >> cuadros/registro.txt; done
