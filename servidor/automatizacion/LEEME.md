# Girvo · el motor (0.4)

Flujos y agentes de Unity Tech: el reemplazo de n8n. Node 22, sin dependencias. La página está en `girvo/` (unitytech.uy/girvo) y
todo se guarda en la base propia (tablas `auto_*`). Multiempresa: cada flujo, agente y clave es de una empresa.

## Qué hay acá

| Archivo | Qué hace |
|---|---|
| `motor.mjs` | Recorre los dibujos paso a paso con una cola guardada en la base. Reintentos, «Si falla» por paso, flujo de errores, sub-flujos, pedidos que esperan respuesta, reloj (a una hora, cada tanto, correo), revisión diaria de conexiones. |
| `bloques.mjs` | Lo que hace cada bloque (36) y los módulos propios. Lo que se ve de cada uno está en `girvo/catalogo.json`. |
| `agente.mjs` | Agentes: instrucciones, modelos con respaldo, herramientas (también los módulos propios), memoria por persona, conocimiento, aprobaciones. |
| `piezas.mjs` | IA, audio a texto, WhatsApp (Evolution), Olumi y pedidos web (nunca a direcciones internas). |
| `correo.mjs` | Leer una casilla (IMAP con TLS). Solo lee: no marca, no mueve, no borra. |
| `tienda.mjs` | El sistema de gestión de la empresa (ERP, tienda en línea): catálogo con precio y stock, estado de un pedido y pedidos que cambiaron. Solo lee (GET). Trae una tienda de ejemplo inventada para probar sin conectar nada. Bloques `tienda.*` y herramientas `catalogo_buscar` y `pedido_estado`. |
| `crm.mjs` | El CRM de Olumi para los agentes: ver la oportunidad de quien escribe y calificarla (las 4 preguntas del termómetro) con el próximo paso. Las reglas viven en `propuestas/calificar-1512.sql` (SIN APLICAR). |
| `instagram.mjs` | Mensajes directos de Instagram (API de Instagram con inicio de sesión de Instagram), listo para conectar: «Llega un mensaje de Instagram» (firmado por Meta, `X-Hub-Signature-256` con `instagram_secreto`; la dirección se verifica con el token del flujo) y «Responder por Instagram» (con aprobación de fábrica). Sin cuentas ni claves. |
| `conexiones.mjs` | Probar cada conexión y decir en palabras qué hacer cuando algo falla. |
| `almacen.mjs` | Dónde guarda: la base (producción) o memoria (pruebas). Cifrado de claves. |
| `esquema.sql` | Tablas y funciones. Se puede aplicar las veces que haga falta; los permisos van todos juntos al final. |
| `importar-n8n.mjs` | Informe para pasar un flujo de n8n (la lógica está en `girvo/importar-n8n.js`, que también usa la página). |
| `prueba/` | Pruebas sin red: `node --test servidor/automatizacion/prueba/*.test.mjs` |

## Cómo funciona

- **Borrador y publicado.** La página edita un borrador que se guarda solo (`auto_flujos.borrador`). Los mensajes de verdad usan siempre
  lo publicado (`definicion`). «Probar» puede correr el borrador sin publicarlo. Cada publicación es una versión, sin límite.
- **Sombra.** Un flujo «en prueba» hace todo menos lo que sale afuera (mandar, crear): queda anotado qué habría hecho.
- **Cola.** Cada paso es un trabajo (`auto_trabajos`). Un reinicio en medio de una espera no pierde nada. Tres por empresa a la vez.
  Un webhook despierta la cola: el mensaje se toma enseguida.
- **Errores.** Reintenta a los 30 s, 2 min y 10 min (o lo que diga el paso). Cada error lleva una pista de qué hacer. A las tres
  ejecuciones seguidas con error avisa por WhatsApp. Un flujo puede tener su flujo de errores.
- **Claves.** Se cargan desde la página, cifradas en el navegador con la llave pública del motor (X25519). Solo el motor las abre,
  con `MOTOR_LLAVE`. Al cargarlas y una vez por día (9:00) se prueban; si una deja de andar, avisa.
- **Webhooks.** `https://unitytech.uy/h/<token del flujo>`.

## Instalar o actualizar (servidor propio)

```
curl -fsSL https://raw.githubusercontent.com/christianbarcossilva-stack/olumi-web/main/servidor/propio/girvo/instalar.sh -o /tmp/girvo.sh && bash /tmp/girvo.sh
```

Aplica el esquema (todo o nada), baja el código, arranca el contenedor `girvo` en 127.0.0.1:5700 y deja el respaldo de cada noche.
No pisa claves ni datos. Hay que volver a correrlo cuando cambian el motor o los bloques.

## Lo nuevo (15/12), detrás de «Probar lo nuevo»

Lo que suma `girvo/catalogo-nuevo.json` (bloques del sistema de gestión, herramientas de catálogo y pedidos, plantillas «Atención con catálogo»,
«Avisar cuando sale el pedido» y el agente «Atención y ventas») el motor lo conoce siempre; la página lo muestra solo con `?nuevo=1`.
No cambia nada de lo que ya funciona hasta que un flujo o un agente lo usa.

## Juntar los caminos después de «Para cada uno» (16/12)

El bloque **«Juntar»** (en la página, con «Probar lo nuevo») va después de un «Para cada uno»: espera a que terminen todos los elementos y sigue
**una sola vez** con lo de cada uno en `{{juntos}}` (en el orden de la lista original), `{{juntos_cuantos}}` y `{{juntos_faltaron}}`.
- Cómo: al repartir, si más adelante hay un «Juntar», cada elemento lleva su marca (`datos.lotes`, una por nivel: se pueden anidar) y en
  `auto_estado` quedan `j:<lote>:base`, `j:<lote>:e:<i>` (lo que trajo cada uno), `j:<lote>:x:<i>` (uno que se cortó en el camino) y
  `j:<lote>:listo`. Cuando llegados + cortados = total, uno solo reclama `listo` (insert sin pisar: si llegan dos a la vez, gana uno) y sigue.
- Si alguno tarda más que «Esperar como mucho» (15 min de fábrica), un trabajo `__juntar` sigue con los que llegaron; el que llega tarde no
  arranca nada. En línea (pedido que espera respuesta) hace lo mismo en memoria.
- **Un flujo sin «Juntar» no cambia en nada**: no se marca ni se guarda nada de más (hay una prueba que lo controla).
- Si un elemento se abre en dos caminos y los dos llegan al «Juntar», cuenta uno (el primero que termina).

## Lo que todavía no hace

- Entrar con Google o Microsoft (OAuth) desde la página: hoy las conexiones son por clave.
- Acceso por cliente: la página la ven solo los administradores de Unity Tech.
