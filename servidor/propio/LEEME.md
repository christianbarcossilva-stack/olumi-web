# Servidor propio de Unity Tech

Todo vive en `/srv/unitytech`. **Cada producto tiene su carpeta, con todo lo suyo adentro**, como si fuera un software aparte. Comparten solo dos cosas: la puerta de entrada (nginx) y el motor 3D.

```
/srv/unitytech/
  LEEME.md      este mapa
  comun/        lo compartido: herramientas (bin), puerta de entrada (nginx), llaves de solo lectura (config)
  web/          la web pública: portada, web de cada producto, ventas, legales
  olumi/        Olumi
  ondi/         Ondi
  kliva/        Kliva
  motor/        el motor 3D que usan las tres
  girvo/        Girvo: flujos y agentes (el reemplazo de n8n), sobre la base propia. Se instala con servidor/propio/girvo/instalar.sh
  n8n/          n8n y el WhatsApp de los asistentes, hasta que Girvo los reemplace
  juego/        el juego nuevo
  base/         la base de datos propia (cuentas, datos y archivos de las apps)
```

Adentro de cada producto, siempre lo mismo:

| Carpeta | Qué guarda |
|---|---|
| `sitio/` | Lo que se publica. Llega solo desde el repositorio. `sitio.anterior/` es la versión de antes. |
| `datos/` | Lo que el producto guarda en este servidor. |
| `config/` | Sus claves y ajustes. Solo root. Nunca van al repositorio ni a un chat. |
| `respaldos/` | Sus respaldos, los últimos 14. |
| `compose.yml` | Sus servicios, si los tiene. |

## El control: `ut`
| Comando | Qué hace |
|---|---|
| `ut estado` | Cómo está cada producto: sitio, datos, último respaldo y servicio. |
| `ut publicar` | Trae ya la última versión (sola, llega cada 10 minutos). |
| `ut volver olumi` | Vuelve ese producto a la versión de antes. |
| `ut respaldar` | Respaldo de todos ahora (solo, corre todas las noches a las 3:40). `ut respaldar ondi` hace uno. |
| `ut dns` | A dónde apunta hoy cada dirección de unitytech.uy. |
| `ut candado` | Saca el certificado (https) cuando el dominio ya apunta a este servidor. Se renueva solo. |
| `ut revisar` | Revisa que todo esté completo y sano, sin cambiar nada: una línea por punto (bien / OJO / FALTA). `ut revisar base`, `permisos`, `funciones`, `correo`, `pedidos`, `respaldos`, `red`, `sistema`, `web` o `viejo` revisa una sola parte. |
| `ut actualizar` | Trae las herramientas (`ut`, `ut-publicar`, `ut-nginx`, `ut-revisar`, `sitio.inc` y las de la base) de la última versión. |
| `ut salud` | Cuidados del sistema: memoria de reserva, tope a los registros, ssh solo con llave. Se puede repetir. |
| `ut vigia` | Mira cada 5 minutos que anden la web, las apps, las cuentas, los datos, las funciones, los servicios, el disco, el candado, los respaldos y las tareas de la base. Lo anota y, si se le carga un correo (`ut vigia avisar tu@correo.com`), avisa cuando algo falla 10 minutos seguidos, cuando vuelve y cada 6 horas mientras siga caído. `instalar` prende el reloj, `callar` apaga los correos, `historia` muestra lo último. Corre en este mismo servidor: si el servidor entero se apaga, no puede avisar. |
| `ut respaldo-fuera` | La copia de los respaldos **fuera del servidor**: cifrada, a un depósito privado de GitHub (sale sola después del respaldo de cada noche). `preparar` la instala, `probar` baja la última y la abre, `llave` muestra la llave que abre los respaldos para que el dueño la guarde. |
| `ut viejo` | Abre la conexión con el servidor viejo (HostGator) con su contraseña, una vez; dura 8 horas. |
| `ut admin-equipo` | Qué equipos pueden abrir el panel de administración (`unitytech.uy/admin/`). `nuevo "Mac de …"` da un enlace de un solo uso que vence en 10 minutos: abierto en ese equipo, queda habilitado 90 días. `lista` los muestra y `borrar <n>` saca uno. En un equipo que no está en la lista, el panel da 404. |
| `ut clave NOMBRE` | Carga una clave de las funciones sin mostrarla. `ut clave` dice cuáles faltan. `SMTP_PASS` prende también los correos de las cuentas. |

## Reglas para que escale
1. **Un producto, una carpeta.** Nada de un producto se guarda en la carpeta de otro.
2. **Los servicios escuchan solo en 127.0.0.1.** A internet sale únicamente nginx (80 y 443). Puertos reservados: n8n 5678 · Girvo 5700 · juego 5800 · base 8000.
3. **Las claves viven en `config/`** de cada producto, escritas en el servidor por Christian.
4. **Cada producto se respalda por separado.** El que tiene base de datos lleva su `respaldar.sh` (saca la copia bien hecha, no los archivos en caliente).
5. **Las direcciones no cambian:** unitytech.uy/olumi/, /ondi/, /kliva/, /motor/. La web enlaza la carpeta de cada producto.
6. **Las herramientas (`comun/bin`) no se actualizan solas** (corren como administrador: no tiene que alcanzar con subir un cambio al repositorio). Se ponen al día con `ut actualizar`.
7. **Después de tocar el servidor, `ut revisar`.** Tiene que dar 0 FALTA.

## La base propia (`base/`)
| Archivo | Para qué |
|---|---|
| `instalar.sh` | Instala la base (Supabase en Docker) y genera sus claves. |
| `copiar.sh` | Trae los datos de Supabase (nube). Al terminar corre `ajustar.sh` y `permisos.sh`. |
| `ajustar.sh` + `extras.sql` + `correo.yml` | Lo que una copia no trae: permisos de los archivos subidos, tiempo real, limpieza, ajustes iguales a Supabase y correos en castellano. |
| `permisos.sh` + `permisos.sql` + `permisos.huella` | Los permisos de tablas y funciones, idénticos a los de Supabase. **Una copia deja todo abierto por defecto: sin este paso un visitante puede llamar a todas las funciones.** |
| `boveda.sh` | Trae los secretos de la bóveda de Supabase (la clave que firma las licencias de Kliva), sin mostrarlos. |
| `endurecer.sh` | La puerta de entrada (`/base`): panel cerrado, topes por IP, archivos subidos sin ejecutar código. |
| `funciones.sh` + `funciones/` | Las funciones del servidor y las tareas programadas. |
| `archivos.sh` | Trae los archivos subidos que quedaron en Supabase (cuando se destrabe, el 3/1). |
| `respaldar.sh` | El respaldo de cada noche: base, archivos, claves, la llave de la bóveda y cuántas filas tenía cada tabla. |
| `probar-respaldo.sh` | **Ensayo de restauración**: carga un respaldo en una base de prueba aparte, compara tabla por tabla y permisos, y la borra. Correrlo cada tanto. |
| `antes-de-restaurar.sql` | Los dos pasos previos sin los que una restauración sale mal (ver abajo). |

## Restaurar la base desde un respaldo (ensayado el 12/12/2026 con `probar-respaldo.sh`)
El respaldo (`base/respaldos/FECHA/`) trae `base.sql.gz`, `archivos.tar.gz`, `config.tar.gz`, `llave-boveda.tar.gz` y `filas.txt`.
1. Servidor con `preparar.sh` corrido y los archivos de la base bajados (`base/instalar.sh` los baja), **sin arrancar los servicios**.
2. Poner las claves del respaldo: `tar xzf config.tar.gz -C /srv/unitytech/base` (son las de siempre: las apps no cambian).
3. Poner la llave de la bóveda en `/etc/postgresql-custom` de la base (`llave-boveda.tar.gz`) **antes** del primer arranque.
4. Arrancar **solo la base** (`docker compose up -d db`).
5. Correrle `antes-de-restaurar.sql`. Sin esto: los usuarios no se restauran y todo queda abierto para el visitante.
6. Cargar `base.sql.gz` (los «ya existe» son esperables) y comparar con `filas.txt`.
7. Descomprimir `archivos.tar.gz` en `stack/volumes/`.
8. Arrancar todo, y correr `endurecer.sh`, `funciones.sh` y `ajustar.sh`. Terminar con `ut revisar` (0 FALTA).
Lo que el ensayo comprueba: pasos 5 y 6 (datos, usuarios, permisos, tareas programadas). Los demás pasos **no se ensayaron en otro servidor**.

## Llevar un producto a otro servidor
1. En el servidor nuevo: `curl -fsSL https://raw.githubusercontent.com/christianbarcossilva-stack/olumi-web/main/servidor/propio/preparar.sh | bash`.
2. Copiar la carpeta del producto (`datos/`, `config/`, `compose.yml`) o restaurar su último respaldo.
3. Levantar su servicio y apuntar su dirección al servidor nuevo.

## Lo de afuera, servido desde acá (22/12)
- Letras: `/letras/` (licencia OFL, `letras/LICENCIA.txt`), un año en caché y sin volver a preguntar. Cada página declara sus `@font-face` con los mismos pesos que pedía a Google.
- Mapa (Leaflet 1.9.4) y lector de códigos (ZXing 0.21.3): en `olumi/<beta|app>/lib/<nombre>-<versión>/` con su licencia; una versión nueva va en otra carpeta.
- Tiempo de la maqueta: `/clima?lat=…&lon=…` (sitio.inc). nginx le pregunta a Open-Meteo con un decimal y sin nada del usuario, y guarda 30 min por lugar
  (`/var/cache/nginx/ut-clima`, la declara `ut-nginx`). Probar: `curl -s 'https://unitytech.uy/clima?lat=-34.9&lon=-56.2'`.

## Qué no está acá todavía
- El candado (https) de unitytech.uy: se saca con `ut candado` cuando el dominio apunte a este servidor. Hasta entonces hay una vista previa en el puerto 8088 (se saca creando el archivo `comun/nginx/sin-previa` y corriendo `comun/bin/ut-nginx`).
- Rutas de un producto dentro de unitytech.uy: un archivo por producto en `comun/nginx/rutas/`.
- n8n, Girvo, la base y el juego: se instalan de a uno, cada uno en su carpeta.
- La copia de los respaldos fuera del servidor.
