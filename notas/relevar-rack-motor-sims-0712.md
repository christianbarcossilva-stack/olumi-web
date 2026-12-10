# Relevar racks rápido y motor para armar maquetas (7/12)

## El pedido
Christian, 7/12 a las 00:39:
- «tenemos menos de 1 mes de suscripción»;
- «hay muchas cosas del motor 3D que resolver para que la gente pueda hacer sus maquetas»;
- «si la parte de mapeo de racks con todas las conexiones no se puede hacer rápido estamos en horno».

Prioridad: el mapeo de racks primero, después el motor. El Scanner 1.4 quedó para después.

Antes, el agente de ventas pasó a mandar «Ondi Scanner gratis» en la firma de todos los correos, en es, pt y en (función `ventas-enviar` versión 6, commit edb2402).

## Relevar un rack ya armado (Ondi beta, red.js v53)
Resuelve la propuesta «Relevar un rack» del 4/12 (`motor-comandos-relevar-0412.md`). No pone cables solos (pedido del 21/11): cada patch cord lo confirma quien está frente al rack.

### Conexiones, en el 2D (Documentación, en edición; commits 8b52b1f y b941cb2)
- **Por dónde se entra:**
  - el botón **«Relevar»** arriba del dibujo, junto a Frente y Atrás: arranca en la primera boca sin patch cord;
  - el bloque «Relevar las conexiones»: se elige la patchera y la boca;
  - el botón «Relevar desde esta boca», en la ficha de una boca de patchera.
- **La barra de abajo del dibujo:**
  - muestra la boca que toca y cuántas van, y el puerto que propone Ondi;
  - tiene «Sin patch cord», «Atrás», «Terminar» y el campo opcional «Del otro lado» (enlaza al equipo si coincide; si no, queda como texto);
  - en el celular queda abajo, compacta.
- **El dibujo:**
  - la boca titila en ámbar y el puerto propuesto se marca en azul;
  - la vista se corre sola para que se vean los dos arriba de la barra.
- **Cómo se avanza:**
  - un toque o Enter acepta lo propuesto;
  - si es otro puerto, se toca ese puerto y después propone el siguiente de ese switch;
  - una boca que ya tenía patch cord ofrece «Dejarla así»;
  - tocar una boca de otra patchera salta a esa boca;
  - al terminar una patchera, ofrece seguir con la próxima.
- **Teclas:** Enter (lo propuesto), N (sin patch cord), Retroceso (atrás) y Esc (terminar).
- **Pegar las conexiones desde Excel:**
  - se pega una fila por boca, con el número de boca y el puerto (por ejemplo «SFP 1»);
  - avisa lo que no entra: un puerto que no existe, o cobre contra fibra.

### Energía (commit 464ad83)
Botón «Relevar la energía (equipo por equipo)». Recorre los equipos activos de arriba a abajo, empezando por el primero sin toma.
- **El dibujo:** titila el equipo y se marca la toma libre que sigue.
- **Cómo se avanza:**
  - un toque acepta la toma propuesta, o se toca la que sea;
  - «Tiene dos fuentes»: se tocan las dos tomas (quedan como Fuente 1 y Fuente 2) y después «Listo, siguiente»;
  - «Dejarlo así», si el equipo ya tenía toma;
  - «No va a una regleta» saca la toma que tenía;
  - también «Atrás» y «Terminar», con las mismas teclas.
- **Regletas verticales 0U:** se ven en «Atrás». Si el rack solo tiene esas, arranca en esa vista.

### En el 3D (inspector, botón Conectar)
- Empezando por una boca de patchera, al conectar queda elegida la boca siguiente y se propone el puerto siguiente, en ámbar.
- Botones: el puerto propuesto, «Sin cable» o «Dejarla así», y «Listo».
- `rack3d` manda `pp` (si es patchera).

## Motor común (beta)
| Qué | Cómo se usa | Commit |
|---|---|---|
| Copiar una planta | Editando, clic derecho en el piso: «Copiar esta planta arriba» o «Copiar acá la planta de abajo». Copia paredes, recintos con sus puertas, escaleras de interior, luces, apliques, pilares y muebles. No copia equipos, racks, puertas con control de acceso ni el plano. Solo copia a una planta vacía. | 24a14dd |
| Muebles contra la pared | Escritorios, sofá, estanterías, cajonera, televisor, mueble de cocina, heladera, inodoro y lavatorio se apoyan de espaldas a una pared que esté a menos de ~1 m, al ponerlos o arrastrarlos. No se salen del tramo ni se meten en la esquina. Alt los deja sueltos. | 723c8cc |
| Ambientes armados | Clic derecho en un recinto → «Amueblar…»: oficina, sala de reunión, cocina, baño o recepción. | 7f5b403 |
| Techos a dos aguas y a una agua | Ficha del recinto → «Techo»: a dos aguas de tejas o de chapa, o a una agua. Tienen «Pendiente», alero, cumbrera y los triángulos de pared de las puntas. En un recinto que no es rectangular, el techo cubre su rectángulo. | 134f8f8 |
| Planta 2D recta | Tecla T: mira derecho para abajo con un lente muy cerrado, así las paredes no se abren en perspectiva. Vuelve sola al inclinar, caminar o abrir un rack. | c889032 |
| Plano en PDF | El plano del lugar se puede subir en PDF, con el botón o arrastrándolo. Usa la primera página, con el pdf.js de Olumi. Avisa si el PDF tiene más páginas o contraseña. | 688c98c |

Todo se deshace con Ctrl+Z.

Para quien siga:
- Los campos de una ficha aceptan `si: p => …` para mostrarse solo cuando corresponde.
- `piezas.js` exporta `muebleCaja`, `MUEBLE_PARED` y `mueblesListos`.
- Los muebles tienen el frente hacia +z.

## Pruebas
La prueba fija (`servidor/pruebas/motor/correr.js`) tiene partes nuevas:
- `relevar`: conexiones en compu y celular, el botón «Relevar» y la energía;
- en `conectar`: el relevamiento en 3D;
- `copiar`, `muebles`, `ambientes`, `techos`, `pdf` y `planta2d`.

Última corrida completa: **118 de 118**. Después, `relevar` y `2d` pasaron 47 de 47.

**No probado:**
- con un rack de verdad;
- en la Mac de Christian;
- en un teléfono real;
- con un PDF de plano real.

## Lo que sigue
1. Motor: el personaje guardado en la cuenta.
2. Motor: lo que los clientes perdieron el 19/11: pedir servicio, varios conectados a la vez y el plano con IA, que necesita la clave de Christian.
3. Ondi:
   - «Seguir el camino» (tarea 3);
   - exportar el PDF del rack (tarea 6).
4. **Pase a oficial hecho el 7/12** con el «pasa a oficial si» de Christian (09:12): Ondi oficial caché v10 y motor oficial igual a la beta (commit 8a7402a). Publicado en la web a las 09:33; antes del pase la prueba fija dio 125 de 125.

## 9/12 · Borrar, arrastrar y planilla (commit 0062ff6)
Christian (9/12 14:25): «cómo borro cables, dónde toco? por qué no me deja agarrar y arrastrar? … cómo subo una planilla y hace las conexiones?».
- **En el 3D (botón del cable, tecla C):**
  - **Arrastrar** de una boca a otra tira el patch cord. Una línea punteada muestra a dónde va.
  - Arrastrar una punta verde la lleva a otra boca; el otro extremo queda donde estaba.
  - Soltar afuera no cambia nada.
  - **Borrar:** tocar una boca verde la elige, aunque haya otra elegida, y aparece «Sacar el cable». Antes, durante el relevamiento, tocar una verde conectaba encima.
  - No une dos bocas de la misma patchera. El relevamiento tampoco propone una boca de la misma patchera; ese era el error de la captura, con cables de la bandeja de fibra a sí misma.
- **Planilla de conexiones (Planilla o Documentación, con Editar prendido):**
  - «Bajar la planilla de conexiones» da un CSV con una fila por boca: Patchera, Boca, Switch, Puerto y Del otro lado.
  - «Subir la planilla» acepta .xlsx o .csv y conecta por nombre de patchera y switch, sin importar mayúsculas ni tildes.
  - En la planilla, «—» deja la boca sin patch cord y un puerto vacío no se toca.
  - Avisa lo que no entra.
- **Video:** «ondi-editor-3d-como-se-usa.mp4», de 2:30, con el rack de prueba inventado. Lo arma `grabar.js` (en el scratchpad de la sesión).
- **Prueba fija:** 132 de 132.
