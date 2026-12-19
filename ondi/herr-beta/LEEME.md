# ondi/herr-beta · las herramientas en prueba (desde el 18/12/2026)

Copia de `ondi/herr/` donde se trabaja lo nuevo de Ondi Cámaras, Ondi Wifi y el escaneo antes de que llegue a todos.
- La usa la app de Ondi en prueba (`ondi/beta/`, sus iframes apuntan a `../herr-beta/`). `servidor/ondi_pase.py` la vuelve a `../herr/` al pasar a la oficial.
- `ondi/herr/` sigue siendo lo publicado: lo sirven la app oficial, las páginas públicas y el programa Ondi Scanner.
- Pasar a publicado (solo con el «sí» de Christian): copiar `ondi/herr-beta/<herramienta>/` sobre `ondi/herr/<herramienta>/` (y `comun/` si cambió), y armar el programa.
- Pruebas: las de `servidor/pruebas/herr/<herramienta>/`, apuntando a `herr-beta`.
