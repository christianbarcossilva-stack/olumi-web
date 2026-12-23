# Taller de muebles
Cada mueble del motor (`motor/beta/muebles3d.js`) se modela acá por guion, con medidas de verdad, y baja al navegador recién cuando se usa.

```
cd servidor/taller3d/muebles                                  # con el Python que tiene bpy (Blender como módulo)
python hacer.py silla-operativa escritorio                    # rehace esos      ·  todo: los rehace todos  ·  --lista: qué hay
python bosquejo.py silla-operativa /tmp/a.png "t,frente,ta"   # dibujo rápido, sin navegador (las pantallas y obras salen fucsia)
node visor/ver.cjs silla-operativa "t;frente;atras" /tmp/a.png 1400 1100      # como en el motor, con texturas
node visor/ver.cjs --catalogo /tmp/catalogo                   # todos, uno por casilla
```

- `taller.py`: el banco (tablas con canto, caños, barridos, tornos, almohadones, cáscaras). Ejes: x derecha, **y al fondo (el frente mira a −y)**, z arriba, en metros. `m.fino` y `m.medio` dicen con cuánto detalle se está armando: cada función se corre tres veces (cerca, media distancia, lejos).
- `modelos/*.py`: los muebles. `@mueble(id, nombre, grupo, zonas, palabras, estira, apoyo, …)`. **Zonas**: `tapa`, `pata`, `tela`…, cada una con su acabado de fábrica (`'=tapa'` copia a otra). **estira**: qué franja se alarga al cambiar la medida; lo de afuera solo se corre, así las patas no se deforman. `u`: dónde está el asiento, la tapa o la luz.
- `catalogo.py`: además, `JUEGOS` (equipos de escritorio que se ponen como uno solo) y los pedazos de la lámina de estampas.
- `texturas.py` y `estampas/`: las texturas, que se repiten y se comparten. Todo es propio.
- Sale a `motor/beta/3d/*.bin` y `motor/beta/muebles-datos.js`. Ninguno de los dos se edita a mano.

**Para sumar uno:** la función en `modelos/`, `hacer.py <id>`, mirarlo en el bosquejo y después en el visor. Entre 1.000 y 6.000 triángulos de cerca (una silla, hasta 9.000). Si reemplaza a uno viejo, va en `VIEJOS` de `muebles3d.js` con la medida que ocupaba el de antes. Si tiene que aparecer solo en un ambiente, en `motor/beta/ambientes.js`.
