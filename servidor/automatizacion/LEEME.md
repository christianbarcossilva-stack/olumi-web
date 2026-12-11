# Girvo · motor de automatización de Unity Tech

Reemplazo propio de n8n. Plan completo: doc del proyecto `claude/automatizacion-propia-plan-2711.md`.

## Cómo está hecho
- **Cada flujo es un dibujo de bloques** guardado en la base (`auto_flujos.definicion`: pasos con su posición y sus ajustes, y flechas entre ellos). Es solo datos: el motor nunca ejecuta texto que venga de ahí.
- **Bloques**: qué hace cada uno está en `bloques.mjs`; cómo se ve, su ayuda y qué ajustes tiene, en `girvo/catalogo.json` (lo leen el motor y la página, así no se desincronizan; una prueba lo controla).
  Entre `{{ }}` un ajuste puede usar datos de pasos anteriores (`{{charla}}`, `{{ia.respuesta}}`); solo se leen, nunca se ejecutan.
- **Sin dependencias** (Node 22): `motor.mjs` (servidor y cola), `piezas.mjs` (IA, audio, WhatsApp, Olumi), `almacen.mjs` (Supabase o memoria).
- **Cola durable** en Supabase (`auto_trabajos`): cada paso del dibujo es un trabajo; un reinicio en medio de una espera no pierde nada. Reintentos a los 30 s, 2 min y 10 min; lo que termina en error guarda sus datos 7 días para «Reintentar» desde la página.
- **Cada mensaje es una corrida** (`auto_ejecuciones.corrida`): un renglón por paso, con lo que hizo en palabras, lo que habría mandado y los datos que dejó.
- **Versiones** (`auto_versiones`): cada vez que se guarda el dibujo queda una; volver a una vieja la guarda como nueva.
- **Multiempresa**: cada flujo es de una `org` (la misma de las apps), con sus claves cifradas (`auto_claves`) y su tope de gasto de IA por mes (`auto_gasto`). Como mucho 3 trabajos a la vez por empresa.
- **Modo prueba** (sombra, el de arranque): hace todo menos mandar WhatsApp o registrar en Olumi, y anota qué habría hecho.
- **«Probar con un mensaje»**: corre el dibujo guardado con un mensaje inventado, sin esperas y sin mandar nada, aunque el flujo esté apagado. Su memoria (último aviso, «pidió parar») va aparte de la de los clientes.
- **Aviso de fallas**: si tres mensajes seguidos terminan en error, avisa por WhatsApp al chat propio de la instancia `christian` (variable `AVISO_INSTANCIA`).
- Webhooks: `POST /h/<token>`. Evolution entra por adentro (`http://motor:8080/h/<token>`); las apps, por `https://unitytech.uy/h/<token>`.

## Agentes (v0.3)
- **Un agente** (`auto_agentes`) es de una empresa: instrucciones, modelos en orden de respaldo (Claude, Gemini, Groq), herramientas, tope de gasto por mes y pruebas. Cada guardado es una versión (`auto_agente_versiones`).
- **El bucle** (`agente.mjs`): piensa, usa herramientas, vuelve a pensar (hasta N vueltas) y contesta. Herramientas: buscar en Olumi, crear o sumar un pedido, buscar en los documentos, anotar un dato de la persona y pasarle la charla al equipo. Las que actúan afuera pueden pedir aprobación: el flujo se pausa (`auto_aprobaciones`) y sigue con el OK desde la página.
- **Memoria**: por persona (`auto_memoria`: datos que anota y últimos mensajes) y conocimiento de la empresa (`auto_documentos` + `auto_conocimiento`, búsqueda en español sin acentos con índice GIN). Lo más parecido al mensaje entra solo; lo demás lo busca con la herramienta.
- **Seguridad**: un flujo solo puede usar agentes de su misma empresa; las pruebas tienen su memoria aparte; en modo prueba nada sale afuera.
- **En un flujo**: paso «Agente». Plantilla «WhatsApp con agente»: cada respuesta espera tu aprobación hasta que confíes en él.

## Disparadores y conexiones (v0.3)
- «Llega un WhatsApp», «Llega un aviso» (cualquier app manda JSON a `https://unitytech.uy/h/<token>`) y «A una hora» (días y horas de Uruguay; el reloj del motor revisa cada minuto).
- Claves desde la página: el navegador las cifra con la llave pública X25519 del motor (sale de `MOTOR_LLAVE`) y solo el motor las abre. Ni la base ni la página las pueden leer.

## Dónde se ve y se cambia
**https://unitytech.uy/girvo/** (`girvo/index.html`), con la cuenta de Olumi, solo administradores de Unity Tech:
- Panel: motor en línea o no, flujos de cada empresa (prender, apagar, pasar de prueba a funcionando), gasto de IA del mes y cada mensaje con sus pasos.
- «Ver y cambiar» abre el flujo: el **dibujo** (tocar un paso muestra su ayuda y sus ajustes; los pasos se arrastran), por dónde pasó cada mensaje pintado encima, **Guardar** con resumen de cambios, **Mensajes**, **Versiones** (volver atrás), **Bajar** y **Cargar** el dibujo como archivo, y **Probar con un mensaje**.
- Funciones (todas solo para `is_platform_admin()`): `auto_panel`, `auto_flujo`, `auto_paso`, `auto_guardar`, `auto_volver`, `auto_probar`, `auto_reintentar`, `auto_cambiar`, `auto_poner_tope`.

## Flujos
| Flujo | Plantilla | Viene de | Estado |
|---|---|---|---|
| Tickets · WhatsApp de soporte (Phitel) | `plantillas/tickets.json` | `servidor/n8n/tickets.py` | Dibujado y probado (34 pruebas del motor en total). Falta el número de WhatsApp de tickets para usarlo de verdad. |
| Prueba del motor (Phitel) | `plantillas/tickets.json` | — | Para probar con el WhatsApp de Christian, en modo prueba. |

## Beta 0.4 (`beta/`, no está en producción)
Lo que falta para apagar n8n, armado aparte: el motor publicado no importa esta carpeta.
- `beta/bloques.mjs` + `beta/catalogo-extra.json`: Elegir camino (varias salidas), Para cada uno, Solo lo nuevo, Calcular (fórmulas sin código), Leer y guardar en la memoria, Avisarme por WhatsApp, Comandos del chat propio, Leer RSS o JSON, Escribir con IA (Claude, Gemini o Groq), Llega un pedido y espera respuesta, Responder al pedido, Cuando un flujo falla y Detener con error. «Llega un WhatsApp» puede tomar lo que escribe el propio número y «Filtrar contactos» protege también por nombre (la familia nunca se anota ni se contesta).
- `beta/motor.mjs`: «Si falla» paso por paso (reintentar, seguir o salida propia), flujo de errores, pedidos que esperan respuesta (en línea, hasta 25 s) y probar desde un paso con datos fijados. Pasa también las pruebas de comportamiento del motor 0.3.
- `beta/importar-n8n.mjs`: dice, nodo por nodo, con qué bloque se hace cada flujo de n8n y arma un borrador del dibujo (`node servidor/automatizacion/beta/importar-n8n.mjs servidor/n8n/*.json`).
- `beta/propuesta.sql`: lo que necesita la base (salidas nuevas en `auto_validar`, `auto_probar_desde`, `auto_flujo_errores`). **Sin aplicar**: revisarlo primero.

## Probar
```
node --test servidor/automatizacion/prueba/*.test.mjs
```

## Instalar en el servidor propio (Hostinger)
Después de la base propia y su copia (`servidor/propio/base`), como root:
```
curl -fsSL https://raw.githubusercontent.com/christianbarcossilva-stack/olumi-web/main/servidor/propio/girvo/instalar.sh | bash
```
Deja el motor en `/srv/unitytech/girvo` (127.0.0.1:5700, sobre la base propia), las tablas en la base, el respaldo nocturno con la llave del motor y las rutas `/h/` y `/girvo/config.js` en nginx. La página queda en https://unitytech.uy/girvo/.

## Instalar o actualizar en el VPS viejo (HostGator)
1. `esquema.sql` ya está aplicado en Supabase (migraciones `automatizacion_motor`, `girvo_dibujos`, `girvo_tickets_a_dibujo`, `girvo_volver_y_posiciones`).
2. En el servidor, como root: `curl -fsSL https://raw.githubusercontent.com/christianbarcossilva-stack/olumi-web/main/servidor/automatizacion/instalar.sh | bash` (sirve también para actualizar). La primera vez pide una sola cosa, la clave secreta de Supabase, y carga solo las claves de Phitel que ya están en el servidor (Evolution, Olumi y Groq).
3. Apuntar el webhook de la instancia de Evolution a `http://motor:8080/h/<token>` del flujo.
