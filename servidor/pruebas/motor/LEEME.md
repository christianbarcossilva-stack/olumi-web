# Prueba fija del motor común y de Ondi (beta)

Se corre **antes de subir** cualquier cambio a `/motor/beta/` o `/ondi/beta/`, desde la raíz del repositorio:

```
node servidor/pruebas/motor/correr.js                 # todo (unos 3 minutos)
node servidor/pruebas/motor/correr.js 2d inspector    # solo esas partes: 2d, inspector, paseo
```

- Usa Playwright con el Chromium que ya está instalado. No hace falta instalar nada.
- Corre con un WebGL de mentira (`sin-dibujo.js`): ni compila ni rasteriza, así anda igual con la máquina cargada. Las capturas salen vacías; con `DIBUJA=1` dibuja de verdad.
- Imprime una línea `PASA` o `FALLA` por chequeo y sale con código 1 si algo falla.
- Las capturas quedan en una carpeta temporal; la ruta se imprime al final.
- `servidor/` no se publica: `servidor/actualizar.sh` la borra antes de publicar.

## Datos
Todo es **inventado** (`datos.js`): el repositorio es público y ningún cliente real puede aparecer acá.
- Un edificio de dos plantas con hall, tabique de vidrio con puerta de aluminio, escalera de hierro abierta y fachada de vidrio.
- Una sala técnica con puerta corrediza.
- Un rack de 42 U adentro de la sala, con 23 equipos del catálogo apilados con su tamaño real y dos regletas verticales 0U atrás (rama A a confirmar y rama B).
- `host.html` hace de app de Ondi:
  - `#2d`: el frente del rack en Ondi 2D;
  - `#2d-ed`: el mismo frente, en edición;
  - sin hash: la maqueta del motor beta en un iframe. `?tema=oscuro` la abre en tema oscuro y `&abrir=1` abre el inspector del rack.

## Qué se comprueba
| Parte | Chequeos |
|---|---|
| `2d` | El riel va de 42 arriba a 01 abajo. La posición de un equipo se cuenta desde abajo. «Numerar bocas» usa la misma U. El buscador de componentes encuentra «organizador». Revisión de normas y energía (rama A/B, «Se alimenta de»). Regletas verticales 0U: atrás se ven con sus 24 tomas, una toma se asigna, la regleta abre su ficha, en edición se agrega otra. Sin errores. |
| `inspector` | Se corre en compu 1440 claro, tablet 1024 oscuro y celular 390 claro. Se abre el rack y hay una etiqueta por equipo. Todas entran en pantalla y no se pisan entre sí. El riel arranca en U42. **El rack se ve**: desde la cámara, lo primero que se toca camino al rack es el rack y no una pared. En compu: el piso del rack queda encima del piso del edificio y las dos regletas 0U están en el 3D. Sin errores. |
| `paseo` | El muñeco camina. Las puertas del plano quedan anotadas y la puerta cerrada de la sala no se atraviesa. Al abrir el rack caminando, la cámara queda quieta, el paseo queda en pausa con el muñeco escondido y el rack se ve. Al cerrar, se sigue caminando. Sin errores. |
| `autos` | Un furgón del catálogo sale con pintura con barniz y vidrio que espeja (materiales físicos) y con su sombra de apoyo; con las luces prendidas, de noche los faros brillan más que de día. Sin errores. |
| `transito` | Tránsito (`transito.js`, `rodada.js`): quince minutos en el parque de la demostración y treinta en un lugar con rotonda, mano única, una calle angosta y puestos de carga (`transito.json`), corridos a toda velocidad. Ningún camión toca a otro, ninguno queda trabado, todos llegan y se van; la barrera sube antes de cada uno; y si alguien camina por la calle, frenan |
| `afuera` | Camión, furgón, semirremolque y máquinas: dibujos y triángulos de cerca, a media distancia y de lejos, cada uno con su tope; misma medida y lugar que los de antes; doce camiones de colores distintos cuestan los mismos dibujos que uno; se tocan y se borran. Sin errores. |
| `construir` | Todo con el mouse, como lo haría una persona. Pintar: vista previa que no se guarda, un tramo de un solo lado, toda la fachada, un ambiente y no el de al lado, un solo Ctrl+Z, copiar material, pisos y terreno. Techos sobre un recinto y sobre paredes sueltas que cierran, pendiente con la flecha, claraboya, planta en L cubierta. Ctrl + arrastrar borra un tramo de pared o de cerco. Media pared, pared curva y plataforma. Medidas: estirar, escribir el número justo, alto y muebles. Grilla de 10 cm. «Mis construcciones»: guardar sin datos del cliente, poner girada y deshacer. En 820 de noche y 390 de día: los paneles entran y con el dedo se pinta. |
| `lector` | Lee los planos inventados de `../planos/archivos` (DXF, PDF e imágenes) y compara paredes, puertas, ventanas, lados, ambientes y escala con lo esperado. Dos se leen además en el navegador: corre aparte, avisa cómo va y no traba. |
| `plano` | La pantalla de repaso (`plano.html`, sin el motor 3D) en 1440, 820 de noche y 390: muestra lo leído, los paneles entran, tocar y cambiar de tipo, deshacer, dibujar una pared, ponerle nombre a un ambiente, corregir la escala, construir, dos plantas en una hoja, PDF de varias hojas y una captura de pantalla. |
| `colgado` | Lo que cuelga de una pared o del techo no queda en el aire: con las paredes cortadas se van los cuadros y el reloj; sin techo, los paneles de luz (vuelven al meterse adentro con la cámara). Los equipos y lo elegido quedan siempre a la vista. |
| `instala` | Lo que se tiende y se ordena, con el mouse: una bandeja que termina sola en el rack y baja, otra con el largo escrito que queda en T, el cablecanal sobre la cara de la pared y todo se deshace. Nicho que no pasa del otro lado y dintel a la vista. El ascensor sube con E. Repetir en fila, copia espejada, esconder y mostrar. Paredes recortadas: bajan las que tapan y cambian al dar la vuelta. |
| `deshacer` | 45 cambios al azar (mover, girar, estirar, abrir puertas, sacar, duplicar, sumar), todo para atrás, todo para adelante y a los saltos: los datos y lo dibujado quedan idénticos. |
| `lamina` | El plano para imprimir y para CAD: una hoja por planta a la escala pedida, superficies útiles exactas, largo de las bandejas, PDF que empieza y termina bien, DXF en metros con sus capas, sus acentos y cotas que miden justo. |
| `colgado` | Lo que cuelga de una pared o del techo no queda en el aire: con las paredes cortadas se van los cuadros y el reloj; sin techo, los paneles de luz (vuelven al meterse adentro con la cámara). Los equipos y lo elegido quedan siempre a la vista. |
| `pantalla` | La pantalla del editor en compu 1440, ventana baja 1366×680, 1024, tablet 820 (dedo) y celular 390 (dedo): las barras, el inventario y la ficha entran, no se pisan, no cortan textos y con el dedo nada mide menos de 44 px. Cada botón de arriba lleva su nombre. Las familias están y todo lo que se ve tiene su foto. El buscador entiende «tele», «enchufe» y errores de tipeo. Favoritos guarda y saca. Tab, flechas, Enter y arrastrar una tarjeta a la barra. El muestrario cambia un color. Ajustes › Apariencia cambia los íconos al momento. Sin errores. |

| `ambientes` | Cinco recintos se amueblan solos y todo queda adentro; un solo Ctrl+Z; por el menú, como lo usa la gente. «Otra propuesta» cambia el reparto y respeta lo puesto a mano; otro estilo cambia los materiales y no el reparto; el botón está en la ficha. |
| `equipos` | Cámaras, Wi-Fi y sensores: los dieciocho tipos en poste, pared y techo miden lo que tienen que medir y quedan a su altura, la inclinación se ve, quinientos de distinto estado salen en un dibujo por modelo, de lejos no hacen sombra, la cámara y su soporte cambian de detalle juntos y, si uno se cae, cambia de color al instante sin rearmar la pieza. |
| `redes` | Switches, router, equipos del proveedor, grabador y UPS: cada switch lleva las bocas que dice su dato (y las de fibra), cada equipo mide lo que tiene que medir en poste, pared y techo, se posa en la tapa del mueble (también lo guardado antes con la altura redondeada), trescientos entran en pocos dibujos, el que se cae cambia de color sin rearmarse y se toca donde se lo ve. También los racks sin ficha (lo de adentro entra en sus U, de 6 a 42), los accesos (se arman todos, el molinete gira, la barrera sube, la luz cambia de color sin rearmar) y lo de energía: cajas, tableros, medidores y semáforos a la medida de la pieza, y una boca por jack en cada plaqueta. |

**Ambientes sin navegador:** `node servidor/pruebas/motor/ambientes.mjs 440 1` arma 440 recintos al azar (tamaño, giro, en L, puertas, ventanas, columnas; el segundo número es la semilla), los amuebla y controla con cuentas propias que nada quede afuera ni encimado, que las puertas abran, que nada alto tape una ventana y que se llegue caminando a cada silla y a cada artefacto. Tarda un par de minutos.

## Al azar (`mono.cjs`)
Usa el editor y el recorrido como alguien que toca todo, y anota cada error con lo último que hizo. Encuentra lo que la prueba fija no pregunta.

```
node servidor/pruebas/motor/mono.cjs deposito oscuro 1280x800 120 1        # escena, tema, medida, segundos, semilla
node servidor/pruebas/motor/mono.cjs "/ondi/beta/#demo" claro 390x844 120 2  # también sirve para las apps
```

El 23/12, sobre una versión de esa mañana, encontró en dos minutos que la imagen se congelaba al caminar de noche al lado de una luz.

## Probado que avisa
El 6/12 se rompió el código a propósito dos veces y la prueba lo marcó:
- **Sin la pausa del paseo:** marcó que la cámara se movió 1,36 m y que el muñeco no estaba escondido.
- **Sin el corte de lo que tapa el rack:** marcó en los tres tamaños que una pared tapaba el rack.

## Para sumar un chequeo
- Cada chequeo es una llamada a `ok(nombre, condición, detalle)` dentro de su parte, en `correr.js`.
- Lo que necesite datos nuevos se suma en `datos.js`, siempre inventado.
- Si un cambio del motor cambia a propósito algo que esta prueba mira (una tecla, un `id`, el contrato con `host`), se actualiza la prueba en el mismo commit y se anota en `motor-unico.md`.
