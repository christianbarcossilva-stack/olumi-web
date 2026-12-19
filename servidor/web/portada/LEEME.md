# Portada de unitytech.uy (oficial desde el 18/12/2026)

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
- `/nuevo/portada/`: lleva a `/`.
- `/nuevo/portada-t1/`, `-t2/` y `-t3/` (18/12, vista previa «le falta algo tecnológico»): la portada de hoy con un toque distinto cada una (T1 el icosaedro vivo y el título que se decodifica, T2 la red de la maqueta en vivo sobre la escena, T3 plano técnico: registro de la visita, grilla, barrido y contadores). Se arman con `python3 servidor/web/portada/tecno.py` desde `index.html`; lo propio de cada una está en `tN.css` y `tN.js` de su carpeta. Si cambia la portada, se vuelve a correr.
- `/nuevo/portada-anterior/`: la portada de antes, sin indexar, para mirarla. `/nuevo/portada-a/`, `-b/` y `-c/` quedan de referencia.

## Volver a la portada anterior (un minuto)
Desde la raíz del repositorio, en main al día:
```
git show cee00f2d:index.html > index.html && git commit -am "Webs: vuelve la portada anterior" && git push origin HEAD:main
```
`cee00f2d` es la última versión de la portada anterior. El servidor publica `main` cada 10 minutos. `inicio/` puede quedar: la portada anterior no lo usa.

## Reglas que cumple
- Sin Phitel en lo público.
- Bajo el título, un eslogan de dos renglones como máximo. Probado en los seis idiomas, de 1920 a 360 de ancho.
- «Uruguay» va solo en el pie, como dirección.
