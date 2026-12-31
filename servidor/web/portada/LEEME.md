# Portada anterior de unitytech.uy (oficial del 18/12 al 30/12/2026)

**Ya no es la que se ve:** la de ahora está en `servidor/web/portada-2027/`, y ahí dice cómo volver a esta. `inicio/marca.svg` e `inicio/icono-180.png` los siguen usando todas las webs.

Christian, 18/12 21:08: «pasa todo a unitytech.uy». Es la versión C elegida el 17/12, más sobria, con la identidad de la A y la barra de la B.

## Dónde está cada cosa
- `index.html` en la raíz: la página. El CSS va adentro.
- `inicio/`: sus archivos.
  - `portada.js`: el guion, con las tomas de la cámara en `TOMA` y `TOMA_M` y la dirección de Girvo en `GIRVO_WEB`.
  - `barra.js`: el menú «Productos».
  - `escena.json`: la escena del motor.
  - `novedades.json`: «Lo nuevo». Para sumar un hito, se agrega un renglón arriba de todo.
  - `img/`: fotos de cada parada y `fotos.json`, con dónde cae cada etiqueta.
  - `marca.svg` e `icono-180.png`: el símbolo (el icosaedro, ver `servidor/web/marca/LEEME.md`).
- `servidor/web/portada/idiomas.py`: textos en los seis idiomas. Texto nuevo = un renglón `t(...)`, correr el script y subir `data-v` en `index.html`.
- `inicio/vivo.js` (19/12): lo «tecnológico» que pidió Christian el 18/12 22:19 («quedó muy formal, le falta algo tecnológico»), tomado de las vistas previas T1, T2 y T3:
  - el título se decodifica una vez por visita (T1). Las letras al azar van en una capa encima del título de verdad (que no se toca: la capa de idiomas lo sigue traduciendo) y cada palabra de la capa mide lo mismo que la real, así los renglones quedan iguales en castellano, inglés, portugués, francés y chino. En hindi aparece sin efecto. Mientras llega, el título está escondido (clase `dec0`, la pone el guion del `<head>` y se va sola a los 2,5 s si algo falla);
  - la red de la maqueta en vivo sobre la escena (T2): la fibra de la calle al rack y el cableado a los dos access points, las dos cámaras y las dos puertas, con pulsos de luz y el cartel «Red de la maqueta · datos de ejemplo». La etiqueta del equipo sale al pasar el mouse; en el teléfono y la tablet, al tocarlo (y se va tocando afuera). Con el 3D usa la cámara del motor; con la foto, las posiciones de `FOT` (calzan al píxel con `img/fotos.json`: si se vuelven a sacar las fotos con otra toma, se vuelven a anotar);
  - los contadores de «Lo nuevo» suben desde cero cuando se ven (T3);
  - el icosaedro vivo del cierre (T1): se arma de alambre a sólido, gira, se inclina hacia el mouse o el dedo y una luz naranja recorre las aristas.
  Arranca después de cargar, se frena fuera de la pantalla y con «reducir movimiento» queda quieto. Los textos están en los seis idiomas (en `idiomas.py`).
- «Herramientas gratis de Ondi» (Ondi Scanner, Cámaras y Wifi) en «Lo que ya construimos» (pedido de Christian del 18/12 20:56, pública desde el 19/12): el marcado, su estilo (al final del `<style>`) y su guion (el `<script>` antes de `</body>`, que pide `/descargas.js` cuando la parte está cerca).
- `/nuevo/portada/`, `/nuevo/portada-a/`, `-b/`, `-c/`, `-t1/`, `-t2/`, `-t3/`, `/nuevo/portada-herramientas/` y `/nuevo/portada-anterior/` llevan a `/` (las vistas previas se borraron el 19/12; quedan en git).

## Volver a la portada anterior (un minuto)
Desde la raíz del repositorio, en main al día:
```
git show cee00f2d:index.html > index.html && git commit -am "Webs: vuelve la portada anterior" && git push origin HEAD:main
```
`cee00f2d` es la última versión de la portada anterior. Usa tres archivos que se borraron el 19/12: devolverlos en el mismo commit con `git checkout cee00f2d -- og.png img/portada-oficina.webp img/portada-oficina-m.webp`. El servidor publica `main` cada 10 minutos. `inicio/` puede quedar: la portada anterior no lo usa.

## Volver a la portada de antes de lo vivo (la del 18/12 noche, sin `vivo.js` ni las herramientas)
```
git show 672eb643:index.html > index.html && git commit -am "Webs: vuelve la portada sin lo vivo" && git push origin HEAD:main
```
`inicio/vivo.js` puede quedar (nadie lo pide).

## Reglas que cumple
- Sin Phitel en lo público.
- Bajo el título, un eslogan de dos renglones como máximo. Probado en los seis idiomas, de 1920 a 360 de ancho.
- «Uruguay» va solo en el pie, como dirección.
