# Ondi para iPhone y iPad · versión 1.0 (compilación 1)

Es el mismo camino que hiciste con Olumi, con dos cosas nuevas que **ya vienen hechas**: Ondi viaja **adentro** de la app (abre aunque no haya señal y la demostración anda siempre) y trae el **widget** para la pantalla de inicio y la bloqueada.

Lo marcado con ⏱ se hace una sola vez. Vos solo tocás Xcode para elegir el equipo y apretar ▶︎: el resto lo hace un comando.

**Qué hay en la carpeta**
- `www/` → Ondi (la app oficial de hoy, con el motor 3D y las herramientas). No se toca.
- `nativo/` → el widget y la conexión con él, en Swift. No se toca.
- `scripts/` → los comandos que arman el proyecto de Xcode. No se tocan.
- `tienda/` → **todo lo que se carga en App Store Connect**: `ficha.md` (textos, privacidad, notas para el revisor) y `capturas/`.

---

## 1. Herramientas en la Mac ⏱

Si ya compilaste Olumi, **Xcode** y **Node.js** ya están. Abrí Xcode una vez para que termine de instalar lo suyo.

## 2. Preparar la carpeta ⏱

1. Descomprimí el zip en **Descargas → Unity Tech → Ondi iPhone** (así queda ordenado con lo demás).
2. Abrí **Terminal**, escribí `cd ` (con un espacio al final), **arrastrá la carpeta `ondi-app`** a la ventana y tocá Enter.
3. Escribí `npm install` y Enter. Tarda uno o dos minutos.

## 3. Crear el proyecto de iPhone (con el widget) ⏱

En la misma Terminal:
```
npm run ios:crear
npm run ios
```
- El primero arma todo: el proyecto, los íconos, la pantalla de arranque, los permisos en castellano, el enlace `ondi://`, el widget y el grupo compartido entre la app y el widget. Al final dice **«Listo: app uy.unitytech.ondi y widget uy.unitytech.ondi.widget»**.
  - En el medio vas a ver un renglón rojo **«pod install - failed»**: es normal (Capacitor lo intenta aunque esta app no lo usa). Lo que importa es el **«Listo: …»** del final y que termine con **«Sync finished»**.
- El segundo abre **Xcode**. La primera vez tarda unos minutos bajando Capacitor (se ve abajo a la izquierda, «Fetching…»).

> Si `npm run ios:crear` dice que la carpeta `ios` ya existe: borrá la carpeta `ios` y corrélo de nuevo.
> Si algún día el widget no aparece en Xcode: `npm run ios:widget` lo vuelve a poner (se puede correr las veces que quieras).

## 4. En Xcode: el equipo de firma (lo único a mano) ⏱

```
┌──────────────┬────────────────────────────────────────────────────────────┐
│ ▼ 📘 App  ←1 │  PROJECT   App                                             │
│   ▸ App      │  TARGETS   ▶ App          ←2   (después ▶ OndiWidget)      │
│   ▸ Ondi...  │            ▶ OndiWidget                                    │
│              │  General  [Signing & Capabilities] ←3   Resource Tags ...  │
│              │  Team:  Christian Barcos (BK488K7F9V)  ←4                  │
│              │  + App Groups:  ☑ group.uy.unitytech.ondi  ←5              │
└──────────────┴────────────────────────────────────────────────────────────┘
```
1. En la columna de la izquierda tocá **App** (el ícono azul de arriba de todo).
2. En **TARGETS** elegí **App**.
3. Pestaña **Signing & Capabilities**.
4. **Team**: tu cuenta (**Christian Barcos**, la de Olumi). Ya debería estar elegida; si dice error, elegila de la lista.
5. Más abajo tiene que aparecer **App Groups** con **group.uy.unitytech.ondi** tildado. Si está en rojo, tocá el botoncito ↻ al lado: Xcode lo registra en tu cuenta.
6. Repetí 2 a 5 con **TARGETS → OndiWidget**.

Si Xcode muestra un cartel amarillo «Update to recommended settings», podés tocar **Perform Changes**: no rompe nada.

## 5. Probarla en tu iPhone

1. Conectá el iPhone con el cable. Arriba en Xcode, al lado de «App», elegí **tu iPhone**. Tocá **▶︎**.
   - La primera vez el iPhone pide activar el **Modo desarrollador** (Ajustes → Privacidad y seguridad → Modo desarrollador) y reiniciarse.
2. Probá:
   - **«Ver la demostración»** sin cuenta → «Probá una caída» → «Simular la caída»: tiene que mostrar la causa en rojo en la maqueta 3D.
   - **Poné el iPhone en modo avión** y abrí la app: tiene que abrir igual y decir **«Ondi no pudo conectarse»** con el botón **«Probar de nuevo»** (no queda en blanco). La demostración anda sin red.
   - En la demostración abrí **Informe del mes → «Imprimir o guardar PDF»**: se abre la **hoja de compartir** con el informe en PDF (hoja A4): **Imprimir**, **Guardar en Archivos**, Mail o WhatsApp. Si no aparece, avisame antes de mandarla a revisión (el revisor de Apple lo toca).
   - **Crear una cuenta** desde la app: el mail de confirmación lleva a una página de Ondi que dice que ya podés volver a la app (antes iba a parar a la app de Olumi). «Olvidé mi contraseña» lleva a Ondi en la web para poner la nueva, y después entrás en la app.
   - En la app no aparece «Continuar con Google»: Google no deja entrar desde adentro de una app así (en la web sigue igual).
   - **Entrá con tu cuenta.**
3. El **widget**:
   - En la pantalla de inicio, mantené apretado un lugar vacío → **Editar** (arriba a la izquierda) → **Añadir widget** → buscá **Ondi** → elegí **chico** o **mediano** → **Añadir widget**.
   - Muestra lo último que leyó la app: equipos en línea y caídos, alertas abiertas, cámaras sin señal y la hora («Leído 14:32»). Si pasó más de una hora, dice «Desactualizado» con un puntito amarillo: abrí la app y se pone al día.
   - Para elegir el cliente: mantené apretado el widget → **Editar widget** → **Cliente**.
   - Tocalo: abre la app en ese cliente. En el mediano, el cuadro de **Alertas** abre el panel.
   - **Pantalla bloqueada**: mantené apretada la pantalla bloqueada → **Personalizar** → **Pantalla bloqueada** → el recuadro de widgets → **Ondi**.
   - Al **salir de la cuenta** el widget se vacía y dice «Abrí Ondi…».

## 6. Crear la ficha en App Store Connect ⏱

Es una ficha nueva, separada de la de Olumi. Esto lo hacés vos con tu cuenta.

1. **appstoreconnect.apple.com → Apps → «+» azul (arriba a la izquierda) → Nueva app.**
   - Plataforma: **iOS** · Nombre: **Ondi** (si está ocupado, **Ondi Monitor**) · Idioma principal: **Español (México)**
   - ID del paquete: **uy.unitytech.ondi** (aparece en la lista después de que Xcode probó la app en el paso 5)
   - SKU: **ONDI-001** · Acceso: **Acceso total** → **Crear**.
2. Copiá los textos de **`tienda/ficha.md`**: información de la app, descripción, palabras clave, URLs, y las respuestas de **Privacidad de la app** (sección 3, tal cual).
   - En **Precios y disponibilidad** (columna de la izquierda): precio **0 (Gratis)** y todos los países.
3. **Cuenta para el revisor de Apple** (la pide porque la app tiene cuentas): en la app, **Crear una cuenta** con un mail que puedas abrir (por ejemplo uno nuevo de Unity Tech), confirmala, creá una empresa de prueba («Instaladora de prueba») y dos clientes inventados con la base **«Parque de ejemplo»**. **Nada de clientes reales.** Ese mail y su contraseña van en «Información de la revisión», con las notas de la sección 4 de la ficha.

## 7. Subirla

1. En Xcode, arriba, elegí **Any iOS Device (arm64)** como destino.
2. Menú **Product → Archive**. Cuando termina se abre el **Organizer**.
3. **Distribute App → App Store Connect → Distribute**. Dejá todo en automático.
4. En App Store Connect → **Ondi → TestFlight**: la compilación aparece en 15 a 30 minutos. **No pregunta por cifrado** (la app ya lo declara).
5. Probala desde TestFlight en tu iPhone. Si está bien: pestaña de la versión **1.0** → **Compilación → +** → elegí la 1 → subí las capturas de `tienda/capturas/` (iPhone 6,9": de la 2 a la 5, la de entrar no; iPad 13": las 4) → **Añadir para revisión → Enviar**.

## 8. Cuando cambie algo en Ondi

1. Bajá el **`ondi-app.zip`** nuevo (GitHub lo arma solo cada vez que cambia Ondi, en la publicación «Ondi para Windows y Mac» del repositorio) y copiá su carpeta **`www`** encima de la tuya.
2. En la Terminal, dentro de la carpeta: `npm run ios:numero -- 2` (el número que sigue: 2, 3, 4…; cambia la app y el widget juntos, Apple lo exige).
3. `npm run ios` → **Product → Archive → Distribute App**.

---

## Para saber

- **Qué carga la app:** la app oficial (`unitytech.uy/ondi/app`) del día en que se armó el zip, **adentro del teléfono**. Los datos siguen viniendo de la base de Unity Tech. Un cambio de Ondi llega al iPhone cuando subís una compilación nueva (paso 8).
- **El widget no se conecta a internet:** muestra lo que la app guardó en el teléfono la última vez que leyó los datos. Así nunca puede cerrarte la sesión ni gastar batería, y anda igual en la demostración.
- **Necesita iOS 17 o más nuevo** (iPhone XS / XR en adelante), igual que el widget.
- **Permisos:** solo la cámara, y solo si al subir un plano elegís «Sacar foto».
- **Íconos:** el radar que usa Ondi hoy. Si se elige un logo nuevo, pedímelo: te paso la carpeta `nativo` nueva, la copiás encima de la tuya y corrés `npm run ios:widget`.
- **Android:** `npm run android:crear` y `npm run android` (Android Studio), como antes. El widget es solo de iPhone por ahora.
