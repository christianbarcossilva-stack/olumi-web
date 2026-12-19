# El símbolo de Unity Tech: el icosaedro

Christian, 18/12: «hacé solo el símbolo de Unity Tech, este es el Instagram que uso». Reemplaza a la U de cuatro hilos.

- Es un icosaedro de verdad (12 vértices, 20 caras): `simbolo.py` lo proyecta y pinta cada cara según su normal (luz arriba a la izquierda). La orientación (`q.npy`) es la que mejor calza con el logo del Instagram, con un vértice arriba y el contorno de seis lados.
- La cara de arriba a la derecha va en el naranja de «TECH» (`#E8813A`). Al lado, «UNITY TECH» en mayúsculas, TECH en naranja.
- En las páginas los grises salen de dos colores, `--ut-a` (claro) y `--ut-b` (oscuro), más `--ut-l` para las aristas: así el mismo dibujo sirve con tema claro y oscuro.
- Dónde está: `inicio/marca.svg` (ícono de la pestaña), `inicio/icono-180.png` (iPhone), `og.jpg` (imagen para compartir), la barra, el cierre y el pie de la portada, y la marca de `/seguridad/` y `/descargas/`.
- Para rehacerlo: `python3 -c "import sys;sys.path.insert(0,'servidor/web/marca');from simbolo import web;print(web()[0])"` da los trazos de la web (necesita numpy y scipy).
