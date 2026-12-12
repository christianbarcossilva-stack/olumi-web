#!/bin/bash
# Cola de grabación: cada línea de cola.txt es «h escena» o «v escena»; se graban de a una, en orden, hasta vaciarla.
cd "$(dirname "$0")"; touch cola.txt
while true; do l=$(head -1 cola.txt); [ -z "$l" ] && break; sed -i 1d cola.txt; ./grabar.sh $l; done
