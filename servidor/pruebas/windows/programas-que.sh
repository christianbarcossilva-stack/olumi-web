# qué se mide en esta vuelta (lo corre programas-windows.yml, parado en servidor/pruebas/windows)
SOLO=variantes timeout 900 node programas.js programas.json.gz salida/variantes.json 2>&1 | tee salida/variantes.txt || echo "no terminó" >> salida/variantes.txt
: > salida/abre.txt; for sitio in sim:parque sim:frigorifico; do for sin in 1 ""; do echo "== $sitio sin dibujo: $sin" >> salida/abre.txt; SINDIBUJO=$sin timeout 420 node programas-abre.js ../../.. $sitio "" 2>&1 | tee -a salida/abre.txt || echo "no terminó" >> salida/abre.txt; done; done
