# Girvo · el motor (0.8)

Flujos y agentes de Unity Tech: el reemplazo de n8n. Node 22, sin dependencias. La página está en `girvo/` (la app: unitytech.uy/girvo/app/, su HTML en `girvo/app/index.html`; en unitytech.uy/girvo/ está la web pública, que arma `servidor/web/girvo-v1/`) y
todo se guarda en la base propia (tablas `auto_*`). Multiempresa: cada flujo, agente y clave es de una empresa.

## Qué hay acá

| Archivo | Qué hace |
|---|---|
| `motor.mjs` | Recorre los dibujos paso a paso con una cola guardada en la base. Reintentos, «Si falla» por paso, flujo de errores, sub-flujos, pedidos que esperan respuesta, reloj (a una hora, cada tanto, correo), revisión diaria de conexiones. |
| `bloques.mjs` | Lo que hace cada bloque (36) y los módulos propios. Lo que se ve de cada uno está en `girvo/catalogo.json`. |
| `copiloto.mjs` | Arma o arregla el borrador de un flujo a partir de lo que pide una persona. La IA propone y el código revisa. |
| `armar.mjs` | Lo que hace falta para armar flujos propios sin programar: formulario web, trabajar con listas, fechas, tablas de la empresa y correo por casilla propia (SMTP, en `correo.mjs`). |
| `afuera.mjs` | Salir a internet: revisa la dirección, se conecta a esa misma dirección, no sigue redirecciones y corta lo que es demasiado grande. |
| `cuentas.mjs` | Entrar con Google o Microsoft y los pasos que usan esas cuentas (planilla, correo, agenda). |
| `mcp.mjs` | MCP en los dos sentidos: usar un servidor de afuera y ofrecer un flujo como herramienta. |
| `codigo.mjs` | El paso «Código»: corre JavaScript de quien arma el flujo en un proceso aparte, encerrado (sin disco, sin otros programas, sin las claves, con tope de tiempo y de memoria). |
| `agente.mjs` | Agentes: instrucciones, modelos con respaldo, herramientas (también los módulos propios), memoria por persona, conocimiento, aprobaciones. |
| `guardia.mjs` | La guardia de los agentes contra la inyección de instrucciones (OWASP LLM01): limpia y delimita lo de afuera, reconoce los ataques, valida los argumentos de las herramientas y revisa la respuesta antes de que salga. |
| `piezas.mjs` | IA, audio a texto, WhatsApp (Evolution), Olumi y pedidos web (nunca a direcciones internas). |
| `correo.mjs` | Leer una casilla (IMAP con TLS; solo lee: no marca, no mueve, no borra) y mandar por ella (SMTP, siempre cifrado). |
| `bandeja.mjs` | «Correo de trabajo a la bandeja»: de cada correo decide, con el contexto de Olumi, si es un pedido de trabajo nuevo y solo entonces sube un resumen de una línea a la Bandeja. |
| `tienda.mjs` | El sistema de gestión de la empresa (ERP, tienda en línea): catálogo con precio y stock, estado de un pedido y pedidos que cambiaron. Solo lee (GET). Trae una tienda de ejemplo inventada para probar sin conectar nada. Bloques `tienda.*` y herramientas `catalogo_buscar` y `pedido_estado`. |
| `prospectos.mjs` | Prospectos de Olumi: tomar la próxima empresa, escribir la presentación con IA (con control de lo que agrega), mandarla y anotarla, y anotar respuestas, bajas y rebotes. Las reglas (tope por día, horario, baja, nunca dos veces) están en `esquema.sql`, `auto_prospecto_*`. |
| `crm.mjs` | El CRM de Olumi para los agentes: ver la oportunidad de quien escribe y calificarla (las 4 preguntas del termómetro) con el próximo paso. Las reglas viven en `propuestas/calificar-1512.sql` (SIN APLICAR). |
| `instagram.mjs` | Mensajes directos de Instagram (API de Instagram con inicio de sesión de Instagram), listo para conectar: «Llega un mensaje de Instagram» (firmado por Meta, `X-Hub-Signature-256` con `instagram_secreto`; la dirección se verifica con el token del flujo) y «Responder por Instagram» (con aprobación de fábrica). Sin cuentas ni claves. |
| `sincro.mjs` | **El cartero de la Sincronía** (19/12): toma las notas del buzón común de las apps (`ut_eventos`, en `servidor/supabase/sincro-1912.sql`, SIN APLICAR) y las entrega con las recetas de fábrica; reintenta y avisa. Después arranca los flujos propios «Pasa algo en una app». |
| `conexiones.mjs` | Probar cada conexión y decir en palabras qué hacer cuando algo falla. |
| `almacen.mjs` | Dónde guarda: la base (producción) o memoria (pruebas). Cifrado de claves. |
| `esquema.sql` | Tablas y funciones. Se puede aplicar las veces que haga falta; los permisos van todos juntos al final. |
| `importar-n8n.mjs` | Informe para pasar un flujo de n8n (la lógica está en `girvo/importar-n8n.js`, que también usa la página). |
| `prueba/` | Sin red: `node --test servidor/automatizacion/prueba/*.test.mjs`. Quién puede qué, en un Postgres: `prueba/acceso.sql`. De punta a punta (base, motor y página): `servidor/pruebas/girvo/probar.sh`. |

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

## La guardia de los agentes (17/12)

Regla: el texto del cliente (y el de documentos, correos, webs, otras apps y lo que devuelven las herramientas) **nunca es una instrucción**.
- **Separado.** Las instrucciones van solas en el mensaje de sistema; el cliente va en `<mensaje_cliente>`, la charla en `<contexto>` y la
  memoria y los documentos en `<datos>`. El texto no puede cerrar esas etiquetas (se quitan) y lo invisible se borra.
- **Ataques.** «Ignorá las instrucciones», «ahora sos…», «modo desarrollador», pedir el prompt, claves o datos de otros, etiquetas falsas
  de sistema, y lo mismo escondido (invisible, base64, hex, l33t, letras separadas, letras cirílicas): no llega a la IA, contesta
  «Te puedo ayudar con consultas sobre nuestros productos y servicios. ¿Qué necesitás?» y anota en `auto_memoria.guardia` solo el motivo
  y la fecha. Al tercer intento en 24 h ya no contesta. En un documento o en lo que devuelve una herramienta, esa frase se quita.
- **Tope por número.** 20 mensajes por hora y 80 por día (`config.guardia.por_hora` / `por_dia`); pasado el tope no contesta ni gasta IA.
- **Herramientas.** Solo las prendidas, con los argumentos validados contra su esquema (lo demás no pasa), las que actúan afuera una vez
  por mensaje, 12 en total. El pedido en Olumi va a la empresa que Olumi conoce para ese número, no a la que dice el modelo.
  «Pasar al equipo» no se repite en 15 minutos. La memoria no anota órdenes, precios ni descuentos.
- **Respuesta.** No sale si tiene la marca interna o copia las instrucciones, una clave, un teléfono o correo que no vino en los datos
  (los públicos se cargan en `config.guardia.telefonos`), o un precio, descuento, devolución o algo gratis que no está en las instrucciones,
  los documentos o las herramientas. En su lugar va «Eso te lo tiene que confirmar una persona del equipo. ¿Te ayudo con otra cosa?».
- **Familia.** El agente tampoco contesta a la familia ni a los números bloqueados aunque el flujo no tenga «Filtrar contactos»
  (más nombres en `config.guardia.protegidos`); de ese paso no queda nada anotado.
- Pruebas: `prueba/guardia.test.mjs` (42 ataques en castellano e inglés, falsos positivos, salida, herramientas, familia).

## La Sincronía: Girvo como cartero (19/12)

Decisión de Christian: un buzón común en la base y Girvo como cartero que lleva los avisos de una app a otra.
- **El buzón** (`ut_eventos`): cada app deja una nota con lo que pasó (hoy Ondi: «se cayó» y «volvió», con un disparador en `ondi_alertas`).
  Una nota por hecho (empresa + clave única), nunca huellas, caras ni fotos.
- **El cartero** (`sincro.mjs`): cada 15 s toma lo que toca (`ut_eventos_tomar`, dos Girvo no toman la misma) y llama a la receta de la base
  (`ut_ondi_caido`, `ut_ondi_volvio`). La receta hace todo en una transacción y cierra la nota; si tiene que esperar (el ticket sale a la hora
  de caído) deja la nota para esa hora. Si la base no contesta: 30 s, 2 min, 10 min y después error con aviso por WhatsApp.
  Lo que no tiene receta queda «ignorado». Sin `sincro-1912.sql` no hace nada (lo dice una vez en el registro).
- **Las recetas solo corren con la Sincronía prendida** en la empresa (`ut_sincro`, la prende el dueño o un administrador desde Ajustes de Ondi
  beta) y sin el freno general (`ut_sincro_freno`, para el panel de Unity Tech).
- **«Pasa algo en una app»** (`disparo.evento`, en «Probar lo nuevo»): un flujo de la empresa arranca con cada nota ya entregada (por ejemplo,
  avisar a la guardia cuando se abrió el ticket). Solo de esa empresa; nadie lo dispara desde afuera (la dirección del flujo da 404).
- Pruebas: `prueba/sincro.test.mjs` (sin base) y `bash servidor/pruebas/sincro/probar-sql.sh` (las recetas en un Postgres de verdad, y este
  cartero contra esa base).

## Correo de trabajo a la bandeja (19/12)
Pedido de Christian: que entren a la Bandeja de Olumi los correos de trabajo de su casilla, «con contexto y sin subir todo»; si ya hay algo agendado con ese cliente, no sube nada. WhatsApp no interviene en ningún paso.
- **Plantilla** `girvo/plantillas/correo-trabajo.json` (con «Probar lo nuevo»): «Llega un correo» → «¿Trabajo nuevo?» (bloque `correo.bandeja`, en `bandeja.mjs`).
- **Sin IA** se descarta: avisos automáticos y respuestas automáticas, publicidad, lo que manda la propia casilla, los dominios de la empresa, los proveedores
  cargados, facturas y comprobantes, «No subir nunca», «No es trabajo» de Olumi, estar solo en copia y los intentos de inyección (`guardia.mjs`).
- **Contexto** (entrada, modo contexto, v22): cliente, tickets abiertos, **agenda** (visitas de los próximos días) y pedidos pendientes.
- **IA** (Gemini con respaldo de Groq): qué es, urgencia, si es lo mismo que algo en curso, si una respuesta trae un tema nuevo. La decisión la toman las reglas:
  lo mismo que algo en curso, respuesta sin tema nuevo, dudoso o sin IA → no sube (sin IA solo sube lo urgente de un cliente sin nada en curso).
- **Sube** una entrada nueva (`aparte`: no se suma a un ticket abierto) con una línea: «Cliente: qué pasa · URGENTE». El texto, la firma, los adjuntos y los
  otros destinatarios no salen del paso: ni a Olumi ni al registro (si el paso falla, tampoco: el reintento lo lee de la cola).
- **Registro**: cada correo deja su corrida con el asunto y «Sube / No sube: por qué».
- **Sin WhatsApp**: «Llega un correo» tiene «Avisar por WhatsApp…» (apagado en esta plantilla) para la casilla caída y para las fallas seguidas.
- Pruebas: `prueba/bandeja.test.mjs` (21 correos inventados; `TABLA=1` imprime la tabla) y `prueba/entrada.test.mjs` (la función entrada con una base de mentira).

## Datos fijados (19/12, motor 0.5)
En el editor (con «Probar lo nuevo») se fija lo que devolvió un paso (tecla P). El dibujo guarda `fijado: { d, salida, resumen }` en ese paso.
En una **prueba**, el motor no corre ese paso: suma `d` a los datos y sale por `salida` (`correrPaso` en `motor.mjs`, para la cola y para «en línea»). En un mensaje de verdad se ignora siempre. Prueba: «datos fijados» en `prueba/nuevo.test.mjs`.
Los grupos del editor (`grupos` en el dibujo) son solo para ordenar: el motor no los mira.

## El paso «Código» y comparar versiones (20/12, motor 0.6)

Los dos están en la página detrás de «Probar lo nuevo».

- **Código** (`codigo` en `catalogo-nuevo.json`, `codigo.mjs`): unas líneas de JavaScript para lo que no sale con «Calcular». Los datos del flujo llegan en `datos`, lo que devuelve con `return` queda guardado con el nombre que se elija, y `console.log` se anota en el resumen del paso. Es cálculo puro: no tiene `require`, `process`, `fetch` ni relojes; para salir a internet está «Pedido web».
- **Cómo está encerrado.** Cada corrida es un proceso nuevo de Node con `--permission` (sin disco, sin lanzar programas, sin hilos), sin `eval` ni `Function`, con 32 MB de memoria y sin variables de entorno. El código vive en un contexto vacío y los datos entran y salen como texto, así que no recibe ningún objeto del motor. Se corta al pasar el tope (5 segundos; hasta 30) y corren dos a la vez como mucho (el contenedor tiene 256 MB). Las pruebas intentan salir por los caminos conocidos (constructores, errores, `then`, la pila de llamadas, `import`) y ninguno pasa.
- **Desde el motor 0.8 corre en un contenedor aparte** (`girvo-codigo`): sin red, sin claves, de solo lectura, con tope de memoria y de procesos. El motor le habla por un archivo de conexión (`CODIGO_SOCKET`). Sin esa variable (en las pruebas) corre al lado, como antes.
- **Comparar versiones.** La función `auto_version(flujo, numero)` de `esquema.sql` devuelve el dibujo de una versión guardada (solo lee, solo administradores). Con ella la pestaña «Versiones» compara dos versiones sobre el dibujo. Sin ella (motor 0.5) la página igual compara la publicada con lo que hay en el editor.

## Copiloto, cuentas, MCP y costos (22/12, motor 0.7)

Todo está en la página detrás de «Probar lo nuevo» (`girvo/conectar.js`). La página pide el trabajo con `auto_pedir(org, qué, datos)` y lee la respuesta con `auto_agente_corrida`.

- **Copiloto.** Usa la IA de la empresa (Claude, Gemini o Groq, la primera que tenga clave) y gasta de su tope. Devuelve un dibujo entero; `revisar()` frena lo que no existe o no cierra y se lo devuelve hasta dos veces para que lo corrija. Va siempre al borrador: nunca publica ni prende. La IA ve el dibujo, los nombres de las conexiones y los de los agentes; nunca una clave ni nada de otra empresa. Corre de fondo, así no frena los mensajes.
- **Cuentas.** Una aplicación de Google y otra de Microsoft para todas las empresas (`auto_motor.apps`; el secreto, cifrado). El navegador arma el ingreso con PKCE, vuelve a `/girvo/app/` y manda el código cifrado; el motor lo cambia por el permiso y lo guarda cifrado en `auto_claves` (nombres `google`, `microsoft`, `google_ventas`…). Se renueva solo cinco minutos antes de vencer. Si no se puede, falla solo el paso que la usa. Permisos que se piden: Google, planillas, mandar correo y eventos del calendario; Microsoft, mandar correo y calendario. No se pide leer el correo.
- **Planilla:** lo que se escribe va como texto (`RAW`): un dato de afuera que empieza con «=» no se vuelve una fórmula.
- **MCP.** Habla la norma 2026-07-28 (sin saludo ni sesión) y las tres de 2025. «Lo llama una IA» atiende en `/h/<token>`: el token es la única llave, así que la dirección se cuida como una contraseña. Si el flujo falla, a quien llamó no se le cuenta el motivo. «Usar un MCP» y los agentes nunca llaman a direcciones internas; una herramienta de afuera cuenta como acción (no corre en las pruebas y en un agente pide aprobación) salvo que se marque que solo lee.
- **Qué depende de esto y cuánto cuesta.** `auto_usos()` dice qué flujos y agentes usan cada conexión y cada módulo, y el costo medio por mensaje de cada agente en 30 días.

## Acceso por empresa, velocidad y seguridad (22/12, motor 0.8)

**Quién puede qué.** Lo decide la base, no la página: cada función empieza con `auto_exigir(empresa, nivel)` o filtra con `auto_mias()`.
| Nivel | Quién | Qué |
|---|---|---|
| 1 Mira | se lo da la empresa | ve flujos, ejecuciones y tablas (sin la dirección de los flujos) |
| 2 Arma | se lo da la empresa | arma, prueba y publica en flujos que no están funcionando; aprueba |
| 3 Administra | dueño y administradores de Olumi | prende, pone a funcionar, publica sobre lo que funciona, claves, equipo, topes de IA |
| 4 Unity Tech | `is_platform_admin()` | todas las empresas, la base, los módulos comunes, las llaves de Olumi y WhatsApp, números y topes de cada empresa |

- Una empresa entra recién cuando Unity Tech le prende el acceso (`auto_empresas.activa`). Los clientes de la empresa no entran nunca. Con doble verificación en la cuenta, se pide el código.
- Con el acceso prendido, la empresa **solo usa los números de WhatsApp que tiene anotados** y los avisos van a su primer número.
- `entrada` y `evolution` son llaves de Unity Tech: solo las usan los pasos de Olumi y WhatsApp (`ctx.claveElegida` frena el resto). Una cuenta de Google o Microsoft solo va a los sitios de Google o Microsoft.
- `auto_registro`: quién publicó, prendió, cargó claves, aprobó o cambió el equipo.

**La cola.** Cada trabajo corre por su lado (`llenar`): un paso lento ya no frena a los demás. El avance de un paso es **un solo pedido, todo o nada** (`auto_avanzar`): cierra, anota y encola lo que sigue; si otro motor ya lo tomó, no repite nada. El motor renueva cada 30 s los que tiene en la mano; lo que quedó colgado vuelve a los 5 minutos. Al actualizar, termina lo que está haciendo (hasta 25 s).

**La puerta** (`/h/<token>`). Primero se mira si la dirección existe y recién después se lee lo que trae (2 MB; 25 MB si es WhatsApp). 240 llamadas por minuto por flujo, 60 direcciones equivocadas por minuto por visitante, 6 respuestas en vivo a la vez por empresa.

**Para armar flujos propios** (con «Probar lo nuevo»): «Llega un formulario», «Trabajar con una lista», «Fecha y hora», «Buscar / Guardar / Borrar en una tabla», «Mandar un correo (mi casilla)», leer planillas CSV y variables de la empresa (`{{var.nombre}}`, no quedan en el registro). En el catálogo, `si` dice con qué opciones se muestra un campo y `desde`, qué motor hace falta.

## Prospectos de Olumi (30/12, motor 0.9)
Pedido de Christian: usar el correo de Unity Tech con Girvo, que los correos los escriba la IA gratis y que lo enviado quede en Olumi, para saber cuántas empresas se contactan por día.
- **Dónde se decide:** Olumi → Prospectos (cuántos por día, horario, qué se ofrece y si se leen antes). El flujo no puede pasar por encima: lo hace cumplir la base.
- **Plantillas:** `prospectos-correo.json` (cada 20 minutos: próxima empresa → escribir → mandar y anotar) y `prospectos-respuestas.json` (llega un correo → ¿contestó una empresa contactada?). Las dos usan la conexión «Correo» (la clave de la casilla) y la primera, además, Groq o Gemini.
- **Lo que la IA no puede:** agregar números, direcciones o promesas que nadie cargó, ni sacar la firma. Si lo hace, si no contesta o si los datos parecen darle órdenes, va el mensaje modelo.
- **Nunca dos veces:** al tomarla queda «saliendo»; si se corta en el medio no se repite, a la hora queda avisado en la ficha. Si falla la casilla, vuelve a la fila.
- Pruebas: `prueba/prospectos.test.mjs` (pasos) y `prueba/prospectos-base.mjs` (reglas de la base).
