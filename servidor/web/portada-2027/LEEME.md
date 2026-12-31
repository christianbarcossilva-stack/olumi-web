# Portada de unitytech.uy (oficial desde el 30/12/2026)

Christian, 29/12 22:34: «La página principal de Unity Tech la tenemos que rearmar. Somos empresa instaladora y de software, en un formato que la gente entre, impacte lo que ve y nos quiera contratar… tiene que sentirse eso híbrido de humano y AI».

Christian, 30/12: «ME QUEDO CON LA B» (la que abre con el cable) y «pasala al oficial».

- **Oficial:** `/index.html` con `/inicio/2027/` (imágenes y `p27.js`). Se arma con `armar.py oficial`, solo con su sí: no se edita a mano.
- **Prueba:** `/nuevo/portada-2027/`, con las dos versiones. `armar.py` sin nada más toca solo esto. Las imágenes son las mismas de `/inicio/2027/`.

## Volver a la portada anterior (un minuto)
Desde la raíz del repositorio, en main al día. `inicio/` conserva todo lo que usaba (`portada.js`, `vivo.js`, `barra.js`, `escena.json`, `novedades.json`, `img/`): no borrarlo.
```
git show 26d360f9:index.html > index.html && git commit -am "Webs: vuelve la portada anterior" && git push origin HEAD:main
```

## La idea
Una línea divide todo en dos. De un lado está la obra: el gris RAL 7035 de los racks, luz de día, letra de pincel, formas redondas. Del otro, el software: negro, letra de código, esquinas rectas. La letra es una sola (Recursive) y cambia de pincel a código al cruzar la línea.
La portada es una maqueta de estudio cortada al medio. La línea se arrastra: la foto se vuelve el dibujo que ve el software, con el mismo encuadre. En el dibujo no hay personas, escalera ni autoelevador: eso se hace a mano.
Los doce colores son los de la norma de la fibra óptica, en su orden, y cada uno es un servicio.

## Dos versiones para comparar
- `index.html` abre con la maqueta («Instalamos. Programamos.»); el cable encabeza «Doce hilos».
- `cable.html` abre con el cable («Pasamos el cable. Programamos lo que pasa por él.»); la maqueta encabeza «Cada cosa que instalamos tiene su pantalla».
El cartelito «Prueba. Abre con…» es solo de la prueba: al pasarla se saca (está marcado en la plantilla).

## Dónde se toca
- `plantilla.html` (marcado y CSS) y `guion.js`. Después: `python3 servidor/web/portada-2027/armar.py`, que escribe `nuevo/portada-2027/index.html`, `cable.html` y `p27.js`. **Esos tres no se editan a mano.**
- `idiomas.py`: los textos en los seis idiomas. Texto nuevo = un renglón `t(...)`, correrlo y subir `data-v` en la plantilla.
- `trazos/`: lo que dibuja la capa del software (`lugar.json`, `cable.json`) y dónde está cada hilo en el corte (`corte.json`). Salen de `fotos/`.
- «Lo último» son cuatro renglones escritos en la plantilla: al sumar novedades se cambian ahí.

## Las fotos (`fotos/`)
Todo está armado por código: ni modelos ni fotos ajenas, y nada que pagar. Se calculan con Cycles, el motor de Blender, usado como módulo de Python:
```
python3.13 -m venv bl && . bl/bin/activate && pip install bpy==5.3.1 pillow scipy fonttools
```
Se trabaja en una carpeta con `render/` adentro (ahí van estos archivos, `rec-mono.ttf` con la letra Recursive, y salen las imágenes).
- `lugar.py`: la maqueta. `foto` normal, `json=…` deja las aristas a la vista y los cables proyectados, `mascara=…` lo que va delante de las letras. `lugar_svg.py` pasa ese json a trazos livianos (10 KB).
- `hilos.py 6` + `cable.py`: el cable abierto. `trazos.py` pasa sus hilos a trazos.
- `pares.py cual=camara|lector|patchera|escalera|corte`: las otras cinco.
- `capas.py`: saca cada tamaño y la capa con transparencia. `base.py`: materiales, tubos y luz.
La luz de la maqueta: `sol=2.7 cielo=1.65 fondo=C3C9C5 vh=9.6 vw=34 vz=8.5 v1=-8.9 v2=5 exp=.12`, 3600×1462, 72 muestras (22 minutos en dos núcleos).

## Qué cambia respecto de la portada de hoy
Hoy la portada muestra el motor 3D en vivo, el tablero con señales del servidor y «Lo nuevo». Acá eso no está: el motor queda en `/ondi/`, las novedades son cuatro y las señales del servidor no van. Si Christian las quiere, se suman.

## El pedido de presupuesto
El formulario manda el pedido a Olumi con `public_lead` (servidor/supabase/publico-1.57.sql), la misma puerta que «Tu página para clientes»: entra como oportunidad, con el seguimiento «Responder la consulta de …». Hace falta el código público de la empresa en `data-codigo` del `<form>` (Olumi, Ajustes, «Pedidos desde tu web»). Con `data-codigo` vacío, o si el envío falla, sale por correo como antes.

## En el celular
Los cuatro ejemplos pasan de costado (`.pares`), con una marca por ejemplo abajo. «Pedir presupuesto» va derecho al formulario; tocar «Necesito» sube al cable para elegir. «Arrastrá» se va la primera vez que se mueve la línea.
