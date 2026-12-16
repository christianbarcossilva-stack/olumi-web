#!/usr/bin/env python3
"""Achica las fotos de la maqueta que las webs muestran mientras llega el 3D (y en su lugar, si no hay 3D): olumi/img/oficina-*, ondi/img/parque-*, kliva/img/planta-*.
16/12 (Christian: «las web noto que cargan un poco lento»): desde hoy la foto se ve apenas abre la página, así que tiene que ser liviana.
Las de teléfono (-m) quedan de 820 px de ancho como mucho (la ventana de la maqueta en el celular mide 390 px: alcanza para pantallas de 2×) y todas en WebP calidad 55.
Correr después de volver a sacar las fotos (prueba/fotos.js de cada web, que las escribe pesadas). uso: python3 servidor/web/aliviar-fotos.py"""
import glob, io, os
from PIL import Image
RAIZ = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..'))
for pat in ('olumi/img/oficina-noche*.webp', 'olumi/img/oficina-dia*.webp', 'ondi/img/parque-*.webp', 'kliva/img/planta-*.webp'):
    for f in sorted(glob.glob(os.path.join(RAIZ, pat))):
        im = Image.open(f).convert('RGB'); antes = os.path.getsize(f)
        tope = 820 if f.endswith('-m.webp') else 1440
        if im.width > tope: im = im.resize((tope, round(im.height * tope / im.width)), Image.LANCZOS)
        b = io.BytesIO(); im.save(b, 'WEBP', quality=55, method=6)
        if len(b.getvalue()) < antes * .92: open(f, 'wb').write(b.getvalue())
        print(os.path.relpath(f, RAIZ), im.size, antes // 1024, '→', os.path.getsize(f) // 1024, 'KB')
