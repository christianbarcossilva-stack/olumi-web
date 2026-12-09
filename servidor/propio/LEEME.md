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

## Reglas para que escale
1. **Un producto, una carpeta.** Nada de un producto se guarda en la carpeta de otro.
2. **Los servicios escuchan solo en 127.0.0.1.** A internet sale únicamente nginx (80 y 443). Puertos reservados: n8n 5678 · Girvo 5700 · juego 5800 · base 8000.
3. **Las claves viven en `config/`** de cada producto, escritas en el servidor por Christian.
4. **Cada producto se respalda por separado.** El que tiene base de datos lleva su `respaldar.sh` (saca la copia bien hecha, no los archivos en caliente).
5. **Las direcciones no cambian:** unitytech.uy/olumi/, /ondi/, /kliva/, /motor/. La web enlaza la carpeta de cada producto.
6. **Las herramientas (`comun/bin`) no se actualizan solas:** cambian solo cuando alguien vuelve a correr `preparar.sh`.

## Llevar un producto a otro servidor
1. En el servidor nuevo: `curl -fsSL https://raw.githubusercontent.com/christianbarcossilva-stack/olumi-web/main/servidor/propio/preparar.sh | bash`.
2. Copiar la carpeta del producto (`datos/`, `config/`, `compose.yml`) o restaurar su último respaldo.
3. Levantar su servicio y apuntar su dirección al servidor nuevo.

## Qué no está acá todavía
- El candado (https) de unitytech.uy: se saca con `ut candado` cuando el dominio apunte a este servidor. Hasta entonces hay una vista previa en el puerto 8088 (se saca creando el archivo `comun/nginx/sin-previa` y corriendo `comun/bin/ut-nginx`).
- Rutas de un producto dentro de unitytech.uy: un archivo por producto en `comun/nginx/rutas/`.
- n8n, Girvo, la base y el juego: se instalan de a uno, cada uno en su carpeta.
- La copia de los respaldos fuera del servidor.
