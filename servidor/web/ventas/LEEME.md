# Presentaciones que se mandan por enlace

- Clientes nuevos: `/nuevo/presentacion/`. Empresas que tercerizan: `/nuevo/presentacion/tercerizar/`. Están en pruebas (noindex, sin enlace desde la portada).
- Se arman con `python3 servidor/web/ventas/presentacion.py` (textos ahí, estilo en `pres.css`, funciones en `pres.js`, plano en `plano.py`). No se edita lo generado.
- Con nombre: `…/presentacion/#para=Nombre%20de%20la%20empresa`. El nombre queda en el navegador, no llega al servidor.
- Formulario: `data-codigo=""` en `linea()`. Vacío, abre el correo. Con el código de Olumi (Ajustes, «Pedidos desde tu web») entra como pedido.
- En la de tercerizar no se nombra Olumi. Ningún cliente real, ningún precio.
- Video: `portada-2027/fotos/vuelo.py`, 144 cuadros, y `ffmpeg` a `img/cable.mp4`.
