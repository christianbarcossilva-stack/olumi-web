#!/bin/bash
# de las fotos (render/final, o la prueba en ref/ si todavía no está) a los tamaños de la página
cd /home/claude/p27; . bl/bin/activate; I=/home/claude/wt-camaras/nuevo/portada-2027/img
L=render/final/lugar4.png; M=render/final/lugar-m4.png
for a in "1280 suf=-m q=86" "1920 q=86" "2560 suf=-g q=84" "3600 suf=-x q=80" "1200 suf=-c corte=.36,.725 q=84"; do python3 render/capas.py "$L" "$M" "$I/lugar" $a hasta=.6; done
for a in "1280 suf=-m" "1920" "2560 suf=-g"; do python3 render/capas.py render/final/cable.png render/final/cable-m.png "$I/cable" $a hasta=.78 q=84; done
for q in camara lector escalera patchera corte; do F=render/final/$q.png; [ -f "$F" ] || F=ref/$q.png; echo "$F"; python3 - "$F" "$I/$q" <<'P'
import sys; from PIL import Image
F=Image.open(sys.argv[1]).convert('RGB')
for w,s in ((800,'-m'),(1500,'')): F.resize((w,w),Image.LANCZOS).save(sys.argv[2]+s+'.webp',quality=86,method=6)
P
done
