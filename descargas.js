/* Descargas · componente común de unitytech.uy (11/12/2026).
   Christian: «hay que verificar que cuando se ejecuta una descarga de un programa sea compatible para Windows, sea compatible para Mac,
   que cada cosa tenga su botón». Este archivo es la única lista de lo que se baja (programa, sistema, archivo, tamaño, versión) y el que
   arma los botones en todas las páginas: primero el del sistema de la persona (Windows, Mac con chip Apple o Intel, Linux), al lado los
   demás, y en el celular explica que es para la compu y ofrece mandarse el enlace o abrir la versión web.

   Uso:  <div data-descargas="olumi" data-acento="#FF7A1A" data-tinta="#fff"></div>
         <script src="/descargas.js?v=1" defer></script>
   Programas: olumi, ondi, scanner, camaras, wifi, integrador, kliva. Opcionales: data-acento (color del botón principal), data-tinta (letra sobre él), data-radio (redondeo de los botones en px, para las páginas de esquinas rectas),
   data-titulo="no" (sin el nombre del programa arriba), data-pasos="no" (sin «Cómo se abre la primera vez», si la página ya lo explica), data-pedir="<enlace>" (Kliva: a dónde va «Pedir la instalación").
   data-placas: en la compu, una placa de vidrio por sistema (Windows, Mac, Linux), iguales, que se inclinan con el puntero; la de esta compu marcada
   con el acento. Si un sistema tiene más de un archivo (Mac Apple/Intel, Linux x86/ARM) la placa trae el selector arriba del botón. El vidrio se
   adapta solo a fondo claro u oscuro. Opcional: --dl-fd (letra del nombre del sistema, p. ej. la de los títulos de la página). Diseño de la web de
   Ondi Scanner (17/12), pasado acá para que lo use toda la familia.
   Aviso «utdl:descarga» (17/12): al tocar cualquier enlace de descarga, el bloque [data-descargas] dispara ese evento (burbujea) con
   detail = { programa, so, url, archivo, placa } para que cada página le ponga su toque (animación, pasos, lo que sea) sin tocar esto.
   data-despues (17/12): después de tocar Descargar, la placa (o el botón) se abre en una hoja de vidrio: «Se está bajando», «Bajarlo de nuevo»,
   los pasos de la primera vez para ese sistema y ese archivo, dibujados (los dibujos toman las palabras de cada paso, así quedan en el idioma de
   la persona), y la versión con su fecha y la huella SHA-256 para copiar. El valor es la espera en ms antes de abrirla (data-despues="600"), por si
   la página hace su toque antes. Si la página cancela el aviso (e.preventDefault() en «utdl:descarga»), la hoja no sale. La hoja se viste sola con
   la letra y el acento del bloque; para más: --dl-hoja-r (redondeo), --dl-hoja-fondo (fondo del vidrio), --dl-ft (letra del texto).
   La huella: campo sha256 del archivo, o «sumas» (un sha256.txt del sitio, como el que deja sha256sum al armar), o la que calcula GitHub para
   cada archivo de las releases (se pregunta a su API al abrir la hoja). Si no hay, no se muestra: nunca se inventa.
   Para probar otro sistema: ?so=win | mac | mac-intel | linux | movil en la dirección de la página.
   Un archivo nuevo = una línea en CAT (con su tamaño en MB). Un programa sin archivos muestra cómo pedirlo, sin botones de descarga. */
(() => {
  if (window.utDescargas) return;   // ojo: window.descargas no sirve, las páginas tienen <section id="descargas">
  const GH = 'https://github.com/christianbarcossilva-stack/olumi-web/releases/download/';   // con el repositorio privado: '/descargas/' (servidor/privado.sh)
  const INT = '/ondi/integrador/descargas/', SCN = '/ondi/scanner/descargas/';

  // so: win · mac (chip: apple | intel) · linux (arq: x64 | arm64). tipo: instalador | dmg | zip | exe | app | deb | tgz. alt: versión portátil, va aparte.
  // Opcionales por archivo: sha256 (la huella, si no sale de «sumas» ni de GitHub) y fecha (AAAA-MM-DD, si no hay version.json).
  const CAT = {
    olumi: {
      nombre: 'Olumi', icono: '/olumi/app/icono-180.png', version: '1.15.0', pagina: '/olumi/#descargas', web: '/olumi/app/',
      que: { es: 'Gestión para instaladores y servicio técnico', en: 'Management for installers and field service', pt: 'Gestão para instaladores e assistência técnica' },
      archivos: [
        { so: 'win', tipo: 'instalador', url: GH + 'escritorio/Olumi-Instalador-Windows.exe', mb: 84.1 },
        { so: 'mac', chip: 'apple', tipo: 'dmg', url: GH + 'escritorio/Olumi-Mac.dmg', mb: 109.9 },
        { so: 'mac', chip: 'intel', tipo: 'dmg', url: GH + 'escritorio/Olumi-Mac-Intel.dmg', mb: 117.6 },
        { so: 'win', alt: true, tipo: 'zip', url: GH + 'escritorio/Olumi-Windows.zip', mb: 114.0 },
        { so: 'mac', chip: 'apple', alt: true, tipo: 'zip', url: GH + 'escritorio/Olumi-Mac.zip', mb: 109.6 },
        { so: 'mac', chip: 'intel', alt: true, tipo: 'zip', url: GH + 'escritorio/Olumi-Mac-Intel.zip', mb: 114.8 },
        { so: 'linux', arq: 'x64', tipo: 'deb', url: GH + 'escritorio/Olumi-Linux.deb', mb: 76.1 },
        { so: 'linux', arq: 'arm64', tipo: 'deb', url: GH + 'escritorio/Olumi-Linux-ARM.deb', mb: 70.7 },
        { so: 'linux', arq: 'x64', alt: true, tipo: 'tgz', url: GH + 'escritorio/Olumi-Linux.tar.gz', mb: 104.1 },
        { so: 'linux', arq: 'arm64', alt: true, tipo: 'tgz', url: GH + 'escritorio/Olumi-Linux-ARM.tar.gz', mb: 104.3 },
      ],
      requisitos: { win: { es: 'Windows 10 y 11 · 64 bits', en: 'Windows 10 and 11 · 64-bit', pt: 'Windows 10 e 11 · 64 bits' }, mac: { es: 'macOS 12 o más nuevo', en: 'macOS 12 or newer', pt: 'macOS 12 ou mais novo' }, linux: { es: 'Ubuntu 22.04, Debian 12, Mint 21 o más nuevos (y sus parecidos) · 64 bits, x86 o ARM', en: 'Ubuntu 22.04, Debian 12, Mint 21 or newer (and similar) · 64-bit, x86 or ARM', pt: 'Ubuntu 22.04, Debian 12, Mint 21 ou mais novos (e parecidos) · 64 bits, x86 ou ARM' } },
      celular: { es: 'En el iPhone, Olumi está en el App Store. En Android, abrí la versión web y tocá «Instalar aplicación».', en: 'On iPhone, Olumi is on the App Store. On Android, open the web version and tap “Install app”.', pt: 'No iPhone, o Olumi está na App Store. No Android, abra a versão web e toque em “Instalar aplicativo”.' },
    },
    ondi: {
      nombre: 'Ondi', icono: '/ondi/icono.svg?v=2', version: '0.2.1', pagina: '/ondi/#descargas', web: '/ondi/app/',
      que: { es: 'Monitoreo de cámaras, switches y Wi-Fi', en: 'Monitoring for cameras, switches and Wi-Fi', pt: 'Monitoramento de câmeras, switches e Wi-Fi' },
      archivos: [
        { so: 'win', tipo: 'instalador', url: GH + 'ondi-escritorio/Ondi-Instalador-Windows.exe', mb: 84.2 },
        { so: 'mac', chip: 'apple', tipo: 'dmg', url: GH + 'ondi-escritorio/Ondi-Mac.dmg', mb: 110.8 },
        { so: 'mac', chip: 'intel', tipo: 'dmg', url: GH + 'ondi-escritorio/Ondi-Mac-Intel.dmg', mb: 118.6 },
        { so: 'win', alt: true, tipo: 'zip', url: GH + 'ondi-escritorio/Ondi-Windows.zip', mb: 114.1 },
        { so: 'mac', chip: 'apple', alt: true, tipo: 'zip', url: GH + 'ondi-escritorio/Ondi-Mac.zip', mb: 110.6 },
        { so: 'mac', chip: 'intel', alt: true, tipo: 'zip', url: GH + 'ondi-escritorio/Ondi-Mac-Intel.zip', mb: 115.8 },
        { so: 'linux', arq: 'x64', tipo: 'deb', url: GH + 'ondi-escritorio/Ondi-Linux.deb', mb: 76.3 },
        { so: 'linux', arq: 'arm64', tipo: 'deb', url: GH + 'ondi-escritorio/Ondi-Linux-ARM.deb', mb: 70.8 },
        { so: 'linux', arq: 'x64', alt: true, tipo: 'tgz', url: GH + 'ondi-escritorio/Ondi-Linux.tar.gz', mb: 104.2 },
        { so: 'linux', arq: 'arm64', alt: true, tipo: 'tgz', url: GH + 'ondi-escritorio/Ondi-Linux-ARM.tar.gz', mb: 104.3 },
      ],
      requisitos: { win: { es: 'Windows 10 y 11 · 64 bits', en: 'Windows 10 and 11 · 64-bit', pt: 'Windows 10 e 11 · 64 bits' }, mac: { es: 'macOS 12 o más nuevo', en: 'macOS 12 or newer', pt: 'macOS 12 ou mais novo' }, linux: { es: 'Ubuntu 22.04, Debian 12, Mint 21 o más nuevos (y sus parecidos) · 64 bits, x86 o ARM', en: 'Ubuntu 22.04, Debian 12, Mint 21 or newer (and similar) · 64-bit, x86 or ARM', pt: 'Ubuntu 22.04, Debian 12, Mint 21 ou mais novos (e parecidos) · 64 bits, x86 ou ARM' } },
      celular: { es: 'En el celular, Ondi se usa desde el navegador: abrilo y agregalo a la pantalla de inicio.', en: 'On your phone, use Ondi in the browser: open it and add it to your home screen.', pt: 'No celular, use o Ondi pelo navegador: abra e adicione à tela de início.' },
    },
    scanner: {
      nombre: 'Ondi Scanner', icono: '/ondi/scanner/icono.svg', version: '1.10.1', verJson: SCN + 'version.json', sumas: SCN + 'sha256.txt', pagina: '/ondi/scanner/',
      que: { es: 'Escáner de red gratis', en: 'Free network scanner', pt: 'Scanner de rede grátis' },
      archivos: [
        { so: 'win', tipo: 'exe', url: SCN + 'OndiScanner.exe', mb: 19.8 },
        { so: 'mac', chip: 'ambos', tipo: 'app', url: SCN + 'OndiScanner-Mac.zip', mb: 20.2 },
        { so: 'linux', arq: 'x64', tipo: 'tgz', url: SCN + 'OndiScanner-Linux.tar.gz', mb: 9.6 },
        { so: 'linux', arq: 'arm64', tipo: 'tgz', url: SCN + 'OndiScanner-Linux-ARM.tar.gz', mb: 9.2 },
      ],
      requisitos: { win: { es: 'Windows 10 y 11 · 64 bits', en: 'Windows 10 and 11 · 64-bit', pt: 'Windows 10 e 11 · 64 bits' }, mac: { es: 'macOS 11 o más nuevo · chip Apple e Intel', en: 'macOS 11 or newer · Apple chip and Intel', pt: 'macOS 11 ou mais novo · chip Apple e Intel' }, linux: { es: 'Linux de 64 bits (x86 o ARM) · para medir el wifi, NetworkManager', en: '64-bit Linux (x86 or ARM) · NetworkManager to measure Wi-Fi', pt: 'Linux de 64 bits (x86 ou ARM) · para medir o Wi-Fi, NetworkManager' } }, pasos: { linux: 'p_scn_linux' },
      celular: { es: 'Ondi Scanner corre en una compu de la red. Desde el teléfono lo manejás escaneando el QR que muestra la compu.', en: 'Ondi Scanner runs on a computer on the network. From your phone you control it by scanning the QR code the computer shows.', pt: 'O Ondi Scanner roda num computador da rede. Pelo celular você o controla escaneando o QR que o computador mostra.' },
      celularEnlace: '/ondi/scanner/#celular',
    },
    camaras: {
      nombre: 'Ondi Cámaras', icono: '/ondi/herr/camaras/icono.svg', version: '1.10.1', verJson: SCN + 'version.json', sumas: SCN + 'sha256.txt', pagina: '/ondi/camaras/', web: '/ondi/herr/camaras/',
      que: { es: 'Diseño de CCTV con cobertura DORI y vista 3D', en: 'CCTV design with DORI coverage and 3D view', pt: 'Projeto de CFTV com cobertura DORI e vista 3D' },
      archivos: [
        { so: 'win', tipo: 'exe', url: SCN + 'OndiCamaras.exe', mb: 19.8 },
        { so: 'mac', chip: 'ambos', tipo: 'app', url: SCN + 'OndiCamaras-Mac.zip', mb: 20.1 },
        { so: 'linux', arq: 'x64', tipo: 'tgz', url: SCN + 'OndiCamaras-Linux.tar.gz', mb: 9.6 },
        { so: 'linux', arq: 'arm64', tipo: 'tgz', url: SCN + 'OndiCamaras-Linux-ARM.tar.gz', mb: 9.2 },
      ],
      requisitos: { win: { es: 'Windows 10 y 11 · 64 bits', en: 'Windows 10 and 11 · 64-bit', pt: 'Windows 10 e 11 · 64 bits' }, mac: { es: 'macOS 11 o más nuevo · chip Apple e Intel', en: 'macOS 11 or newer · Apple chip and Intel', pt: 'macOS 11 ou mais novo · chip Apple e Intel' }, linux: { es: 'Linux de 64 bits (x86 o ARM)', en: '64-bit Linux (x86 or ARM)', pt: 'Linux de 64 bits (x86 ou ARM)' } },
      celular: { es: 'En el teléfono o la tablet, Ondi Cámaras se usa en el navegador: es la misma herramienta.', en: 'On a phone or tablet, use Ondi Cameras in the browser: it is the same tool.', pt: 'No celular ou tablet, use o Ondi Câmeras no navegador: é a mesma ferramenta.' },
    },
    wifi: {
      nombre: 'Ondi Wifi', icono: '/ondi/herr/wifi/icono.svg', version: '1.10.1', verJson: SCN + 'version.json', sumas: SCN + 'sha256.txt', pagina: '/ondi/wifi/', web: '/ondi/herr/wifi/',
      que: { es: 'Predecir y medir el wifi sobre el plano', en: 'Predict and measure Wi-Fi on the floor plan', pt: 'Prever e medir o Wi-Fi sobre a planta' },
      archivos: [
        { so: 'win', tipo: 'exe', url: SCN + 'OndiWifi.exe', mb: 19.8 },
        { so: 'mac', chip: 'ambos', tipo: 'app', url: SCN + 'OndiWifi-Mac.zip', mb: 20.1 },
        { so: 'linux', arq: 'x64', tipo: 'tgz', url: SCN + 'OndiWifi-Linux.tar.gz', mb: 9.6 },
        { so: 'linux', arq: 'arm64', tipo: 'tgz', url: SCN + 'OndiWifi-Linux-ARM.tar.gz', mb: 9.2 },
      ],
      requisitos: { win: { es: 'Windows 10 y 11 · 64 bits · para medir, Ubicación prendida', en: 'Windows 10 and 11 · 64-bit · Location on to measure', pt: 'Windows 10 e 11 · 64 bits · para medir, Localização ligada' }, mac: { es: 'macOS 11 o más nuevo · chip Apple e Intel', en: 'macOS 11 or newer · Apple chip and Intel', pt: 'macOS 11 ou mais novo · chip Apple e Intel' }, linux: { es: 'Linux de 64 bits (x86 o ARM) · para medir, NetworkManager', en: '64-bit Linux (x86 or ARM) · NetworkManager to measure', pt: 'Linux de 64 bits (x86 ou ARM) · para medir, NetworkManager' } },
      celular: { es: 'Para medir el wifi caminando hace falta la compu. En el teléfono o la tablet podés dibujar el plano y ver lo predicho en el navegador.', en: 'Measuring Wi-Fi while walking needs a computer. On a phone or tablet you can draw the plan and see the prediction in the browser.', pt: 'Para medir o Wi-Fi caminhando é preciso o computador. No celular ou tablet você pode desenhar a planta e ver a previsão no navegador.' },
    },
    integrador: {
      nombre: 'Ondi Integrador', icono: '/ondi/icono.svg?v=2', version: '1.3.0', verJson: INT + 'version.json', sumas: INT + 'sha256.txt', pagina: '/ondi/integrador/',
      que: { es: 'Revisa los equipos del cliente y reporta a Ondi', en: 'Checks the customer’s devices and reports to Ondi', pt: 'Verifica os equipamentos do cliente e reporta ao Ondi' },
      archivos: [
        { so: 'win', tipo: 'prog', url: INT + 'ondi-integrador.exe', mb: 6.6 },
        { so: 'linux', arq: 'x64', tipo: 'tgz', url: INT + 'ondi-integrador-linux-amd64.tar.gz', mb: 2.7 },
        { so: 'linux', arq: 'arm64', tipo: 'tgz', url: INT + 'ondi-integrador-linux-arm64.tar.gz', mb: 2.4 },
        { so: 'mac', chip: 'ambos', tipo: 'zip', url: INT + 'ondi-integrador-mac.zip', mb: 5.3 },
      ],
      requisitos: { win: { es: 'Windows 10, 11 o Server 2016 en adelante · 64 bits', en: 'Windows 10, 11 or Server 2016 and later · 64-bit', pt: 'Windows 10, 11 ou Server 2016 em diante · 64 bits' }, mac: { es: 'macOS 11 o más nuevo · chip Apple e Intel', en: 'macOS 11 or newer · Apple chip and Intel', pt: 'macOS 11 ou mais novo · chip Apple e Intel' }, linux: { es: 'Linux con systemd · 64 bits (x86 o ARM)', en: 'Linux with systemd · 64-bit (x86 or ARM)', pt: 'Linux com systemd · 64 bits (x86 ou ARM)' } }, pasos: { win: 'p_int_win', mac: 'p_int_mac', linux: 'p_int_linux' },
      celular: { es: 'El integrador se instala en una máquina (o máquina virtual) de la red del cliente, no en el teléfono.', en: 'The integrator is installed on a machine (or virtual machine) on the customer’s network, not on a phone.', pt: 'O integrador é instalado numa máquina (ou máquina virtual) da rede do cliente, não no celular.' },
    },
    kliva: {
      nombre: 'Kliva', icono: '/kliva/icono.svg', version: '0.8.0', pagina: '/kliva/', web: '/kliva/beta/', webTxt: 'demo',
      que: { es: 'Control de acceso multimarca', en: 'Multi-brand access control', pt: 'Controle de acesso multimarca' },
      // Kliva es un servidor: se instala en la compu o el servidor de la empresa que queda prendido, y queda como servicio.
      // Los arma y prueba GitHub Actions («Kliva · instaladores»); viven en la release «kliva».
      archivos: [
        { so: 'win', tipo: 'instalador', url: GH + 'kliva/Kliva-Instalador-Windows.exe', mb: 33.6 },
        { so: 'mac', chip: 'apple', tipo: 'pkg', url: GH + 'kliva/Kliva-Mac.pkg', mb: 42.0 },
        { so: 'mac', chip: 'intel', tipo: 'pkg', url: GH + 'kliva/Kliva-Mac-Intel.pkg', mb: 43.9 },
        { so: 'linux', arq: 'x64', tipo: 'tgz', url: GH + 'kliva/kliva-linux-x64.tar.gz', mb: 49.1 },
        { so: 'linux', arq: 'arm64', tipo: 'tgz', url: GH + 'kliva/kliva-linux-arm64.tar.gz', mb: 48.9 },
      ],
      requisitos: { win: { es: 'Windows 10, 11 o Server 2016 en adelante · 64 bits', en: 'Windows 10, 11 or Server 2016 and later · 64-bit', pt: 'Windows 10, 11 ou Server 2016 em diante · 64 bits' }, mac: { es: 'macOS 12 o más nuevo · chip Apple e Intel', en: 'macOS 12 or newer · Apple chip and Intel', pt: 'macOS 12 ou mais novo · chip Apple e Intel' }, linux: { es: 'Linux con systemd · 64 bits, x86 o ARM · también Raspberry Pi', en: 'Linux with systemd · 64-bit, x86 or ARM · Raspberry Pi too', pt: 'Linux com systemd · 64 bits, x86 ou ARM · também Raspberry Pi' } },
      pasos: { win: 'p_kl_win', mac: 'p_kl_mac', linux: 'p_kl_linux' },
      celular: { es: 'Kliva se instala en la compu o el servidor que queda prendido en la empresa. Desde el teléfono se entra con su dirección, o con la app de iPhone.', en: 'Kliva is installed on the computer or server that stays on at the company. From your phone you open it with its address, or with the iPhone app.', pt: 'O Kliva é instalado no computador ou servidor que fica ligado na empresa. Pelo celular você entra com o endereço dele, ou com o app de iPhone.' },
      pedir: 'mailto:hola@unitytech.uy?subject=' + encodeURIComponent('Instalación de Kliva') + '&body=' + encodeURIComponent('Hola, quiero que instalen Kliva.\nEmpresa:\nCuántas puertas o equipos:\nDónde lo instalamos (servidor de la empresa o una computadora, y su sistema):\n'),
    },
  };

  // ── textos (la página está en español; si la persona eligió inglés o portugués en el pie, el componente habla igual) ──
  const T = {
    es: {
      descargar: 'Descargar', paraEsta: 'Para esta compu', chip: 'Chip', procesador: 'Procesador', bajar: 'Descargar para {so}', otros: 'Otros sistemas', elegi: 'Elegí tu sistema', version: 'versión {v}', mb: '{n} MB', pronto: 'próximamente',
      win: 'Windows', mac: 'Mac', macApple: 'Mac con chip Apple', macIntel: 'Mac con Intel', macAmbos: 'Mac', linux: 'Linux', linuxArm: 'Linux ARM',
      t_instalador: 'Instalador', t_dmg: 'Imagen de disco (.dmg)', t_zip: 'ZIP', t_exe: 'Programa (.exe), sin instalar', t_prog: 'Programa (.exe)', t_app: 'App en .zip', t_tgz: '.tar.gz', t_deb: 'Paquete .deb',
      alt: 'Sin instalar (portátil: .zip en Windows y Mac, .tar.gz en Linux):', cualMac: '¿Cuál es tu Mac? Menú Apple → «Acerca de esta Mac»: si dice «Chip Apple M…» es la de chip Apple; si dice «Procesador Intel», la de Intel.',
      macDetectada: 'Elegimos la versión para chip Apple. Si tu Mac es Intel, usá la de al lado.',
      sinWebLinux: 'Todavía no hay versión de {p} para Linux.', prontoSO: '{p} para {so}: próximamente.', prontoSOp: 'Mientras tanto va en las otras opciones de abajo.', usaWeb: 'Abrir la versión web', usaWebKliva: 'Probar la demo en el navegador',
      movilT: '{p} se baja desde la computadora', movilP: 'Estás en un teléfono o una tablet: este programa es para {sis}.', o: ' o ',
      mandar: 'Mandarme el enlace', copiado: 'Enlace copiado', copiar: 'Copiar el enlace', whatsapp: 'Por WhatsApp', correo: 'Por correo', verTodo: 'Ver las descargas igual',
      mandarTxt: 'Para bajar {p} en la compu:', pasos: 'Cómo se abre la primera vez',
      p_win_inst: ['Abrí el archivo que bajaste. Si Windows avisa «Windows protegió su PC», tocá <b>Más información</b> → <b>Ejecutar de todas formas</b> (pasa porque todavía no tiene la firma de Microsoft).', 'Seguí el asistente: no pide ser administrador.', '{p} queda en el menú Inicio y en el escritorio. Se desinstala desde Configuración → Aplicaciones.'],
      p_win_zip: ['Clic derecho en el .zip → <b>Extraer todo</b>. No lo abras desde adentro del .zip: así no anda.', 'Entrá a la carpeta y abrí <b>{p}.exe</b>. Si Windows avisa «Windows protegió su PC», tocá <b>Más información</b> → <b>Ejecutar de todas formas</b>.'],
      p_win_exe: ['Abrí el archivo que bajaste. No se instala nada.', 'Si Windows avisa «Windows protegió su PC», tocá <b>Más información</b> → <b>Ejecutar de todas formas</b>.'],
      p_mac_dmg: ['Abrí el .dmg y arrastrá <b>{p}</b> a <b>Aplicaciones</b>.', 'La primera vez, si la Mac dice que no puede comprobar la app, tocá <b>Listo</b> (no la mandes a la papelera).', 'Configuración del Sistema → <b>Privacidad y seguridad</b>, abajo de todo, <b>Abrir igual</b>. Es una sola vez.'],
      p_mac_zip: ['Abrí el .zip y adentro, <b>Instalar {p}</b>: la pasa a Aplicaciones y la abre.', 'Si la Mac no deja abrir el instalador: clic derecho → <b>Abrir</b>, o Configuración del Sistema → <b>Privacidad y seguridad</b> → <b>Abrir igual</b>.'],
      p_mac_app: ['Abrí el .zip y pasá <b>{p}</b> a Aplicaciones.', 'Si la Mac dice «No se abrió», tocá <b>Listo</b> (no lo mandes a la papelera).', 'Configuración del Sistema → <b>Privacidad y seguridad</b>, abajo de todo, <b>Abrir igual</b>. Es una sola vez.'],
      p_int_win: ['Pedí el código en Ondi: en el cliente, <b>Conectar el integrador</b>.', 'Clic derecho en <b>ondi-integrador.exe</b> → <b>Ejecutar como administrador</b> y pegá el código. Queda corriendo siempre, también después de reiniciar.', 'Si Windows avisa «Windows protegió su PC», tocá <b>Más información</b> → <b>Ejecutar de todas formas</b>.'],
      t_pkg: 'Instalador (.pkg)', pedirAlt: '¿Preferís que lo instalemos nosotros?',
      p_kl_win: ['Abrí el instalador en la compu o el servidor que queda siempre prendido. Si Windows avisa «Windows protegió su PC», tocá <b>Más información</b> → <b>Ejecutar de todas formas</b>.', 'Aceptá el permiso de administrador: Kliva queda como servicio y arranca solo con la compu.', 'Al terminar se abre Kliva en su ventana para crear la cuenta de la instaladora. Desde otras compus de la red: <code>http://&lt;dirección de esa compu&gt;:8088</code>.'],
      p_kl_mac: ['Abrí el .pkg. Si la Mac dice que no puede comprobarlo, tocá <b>Listo</b> y andá a Configuración del Sistema → <b>Privacidad y seguridad</b> → <b>Abrir igual</b>.', 'Seguí el instalador y poné la contraseña de la Mac: Kliva queda como servicio y arranca solo.', 'Se abre Kliva en su ventana para crear la cuenta de la instaladora. También está en Aplicaciones → Kliva.'],
      p_kl_linux: ['En el servidor: <code>tar xzf {f}</code> y <code>cd kliva</code>.', '<code>sudo ./instalar.sh</code>: queda como servicio (systemd) y arranca solo.', 'Abrí <code>http://&lt;dirección del servidor&gt;:8088</code> y creá la cuenta de la instaladora.'],
      p_int_mac: ['Pedí el código en Ondi: en el cliente, <b>Conectar el integrador</b>.', 'Abrí el .zip y, adentro de la carpeta, doble clic en <b>Instalar Integrador</b>. Pide la contraseña de la Mac y el código, y queda corriendo siempre, también después de reiniciar.', 'La primera vez, si la Mac dice que no puede comprobarlo, tocá <b>Listo</b> y andá a Configuración del Sistema → <b>Privacidad y seguridad</b>, abajo de todo, <b>Abrir igual</b>.'],
      p_linux_deb: ['Abrí el .deb con doble clic y tocá <b>Instalar</b> (o en la terminal: <code>sudo apt install ./{f}</code>).', '{p} queda en el menú de aplicaciones. Se desinstala desde el centro de software.'],
      p_linux_tgz: ['Descomprimí el archivo (doble clic, o en la terminal <code>tar xzf {f}</code>).', 'Entrá a la carpeta y abrí el programa. Sin instalar nada.'],
      p_scn_linux: ['Descomprimí el archivo (doble clic, o en la terminal <code>tar xzf {f}</code>).', 'Entrá a la carpeta <b>OndiScanner</b> y abrí <b>OndiScanner</b>: se abre en su propia ventana si tenés Chrome o Chromium; si no, en el navegador.', 'Para tenerlo en el menú de aplicaciones: <code>./agregar-al-menu.sh</code> (sin administrador).'],
      p_int_linux: ['En la máquina: <code>tar xzf {f}</code>', '<code>sudo ./ondi-integrador enlazar CÓDIGO</code> y después <code>sudo ./ondi-integrador instalar</code> (el código lo da Ondi, en el predio → Integrador).'],
      pedirT: 'Hoy no hay un instalador para bajar', pedirP: '{p} se instala en un servidor de tu empresa o de tu instaladora, y la instalación la hacemos nosotros. Pedila y coordinamos.',
      h_baja: 'Se está bajando {p}', h_donde: 'Lo vas a ver en las descargas del navegador, arriba a la derecha.', h_no: '¿No arrancó?', h_otra: 'Bajarlo de nuevo', cerrar: 'Cerrar',
      h_ver: 'Versión {v}', h_verF: 'Versión {v}, del {d}', h_sha: 'Huella SHA-256', h_copiar: 'Copiar', h_copiada: 'Copiada', h_comp: 'Para comprobarla:', apps: 'Aplicaciones', h_prop: 'Propiedades', h_win: 'Windows protegió su PC',
      h_linux_tgz: ['Descomprimí el archivo con doble clic, o en la terminal: <code>tar xzf {f}</code>', 'Si el programa no arranca con doble clic, dale permiso una vez: clic derecho → <b>Propiedades</b> → <b>Permitir ejecutar el archivo como un programa</b>.', 'Abrilo. No se instala nada: para sacarlo, borrás la carpeta.'],
      pedir: 'Pedir la instalación', firma: 'Todavía sin firma digital de Microsoft ni de Apple: la primera vez piden confirmar.',
    },
    en: {
      descargar: 'Download', paraEsta: 'For this computer', chip: 'Chip', procesador: 'Processor', bajar: 'Download for {so}', otros: 'Other systems', elegi: 'Choose your system', version: 'version {v}', mb: '{n} MB', pronto: 'coming soon',
      win: 'Windows', mac: 'Mac', macApple: 'Mac with Apple chip', macIntel: 'Mac with Intel', macAmbos: 'Mac', linux: 'Linux', linuxArm: 'Linux ARM',
      t_instalador: 'Installer', t_dmg: 'Disk image (.dmg)', t_zip: 'ZIP', t_exe: 'Program (.exe), no install', t_prog: 'Program (.exe)', t_app: 'App in .zip', t_tgz: '.tar.gz', t_deb: '.deb package',
      alt: 'No install (portable: .zip on Windows and Mac, .tar.gz on Linux):', cualMac: 'Which Mac do you have? Apple menu → “About This Mac”: “Chip Apple M…” means Apple chip; “Processor Intel” means Intel.',
      macDetectada: 'We picked the Apple chip version. If your Mac is Intel, use the one next to it.',
      sinWebLinux: 'There is no {p} for Linux yet.', prontoSO: '{p} for {so}: coming soon.', prontoSOp: 'Meanwhile, use one of the options below.', usaWeb: 'Open the web version', usaWebKliva: 'Try the demo in the browser',
      movilT: '{p} is downloaded on a computer', movilP: 'You are on a phone or tablet: this program is for {sis}.', o: ' or ',
      mandar: 'Send me the link', copiado: 'Link copied', copiar: 'Copy the link', whatsapp: 'Via WhatsApp', correo: 'Via email', verTodo: 'Show the downloads anyway',
      mandarTxt: 'To download {p} on the computer:', pasos: 'How to open it the first time',
      p_win_inst: ['Open the file you downloaded. If Windows says “Windows protected your PC”, click <b>More info</b> → <b>Run anyway</b> (it is not signed by Microsoft yet).', 'Follow the wizard: no administrator needed.', '{p} goes to the Start menu and the desktop. Uninstall it from Settings → Apps.'],
      p_win_zip: ['Right-click the .zip → <b>Extract all</b>. Don’t open it from inside the .zip: it won’t work.', 'Open the folder and run <b>{p}.exe</b>. If Windows says “Windows protected your PC”, click <b>More info</b> → <b>Run anyway</b>.'],
      p_win_exe: ['Open the file you downloaded. Nothing gets installed.', 'If Windows says “Windows protected your PC”, click <b>More info</b> → <b>Run anyway</b>.'],
      p_mac_dmg: ['Open the .dmg and drag <b>{p}</b> to <b>Applications</b>.', 'The first time, if the Mac says it can’t verify the app, click <b>Done</b> (don’t move it to the Trash).', 'System Settings → <b>Privacy & Security</b>, at the bottom, <b>Open Anyway</b>. Only once.'],
      p_mac_zip: ['Open the .zip and, inside it, <b>Instalar {p}</b>: it moves the app to Applications and opens it.', 'If the Mac won’t open the installer: right-click → <b>Open</b>, or System Settings → <b>Privacy & Security</b> → <b>Open Anyway</b>.'],
      p_mac_app: ['Open the .zip and move <b>{p}</b> to Applications.', 'If the Mac says it was not opened, click <b>Done</b> (don’t move it to the Trash).', 'System Settings → <b>Privacy & Security</b>, at the bottom, <b>Open Anyway</b>. Only once.'],
      p_int_win: ['Get the code in Ondi: in the customer, <b>Conectar el integrador</b>.', 'Right-click <b>ondi-integrador.exe</b> → <b>Run as administrator</b> and paste the code. It keeps running, also after restarts.', 'If Windows says “Windows protected your PC”, click <b>More info</b> → <b>Run anyway</b>.'],
      t_pkg: 'Installer (.pkg)', pedirAlt: 'Would you rather we install it for you?',
      p_kl_win: ['Open the installer on the computer or server that is always on. If Windows says «Windows protected your PC», tap <b>More info</b> → <b>Run anyway</b>.', 'Accept the administrator prompt: Kliva runs as a service and starts with the computer.', 'When it finishes, Kliva opens in its own window to create the installer account. From other computers on the network: <code>http://&lt;that computer’s address&gt;:8088</code>.'],
      p_kl_mac: ['Open the .pkg. If the Mac says it can’t verify it, tap <b>Done</b> and go to System Settings → <b>Privacy & Security</b> → <b>Open Anyway</b>.', 'Follow the installer and enter the Mac password: Kliva runs as a service and starts on its own.', 'Kliva opens in its own window to create the installer account. It is also in Applications → Kliva.'],
      p_kl_linux: ['On the server: <code>tar xzf {f}</code> and <code>cd kliva</code>.', '<code>sudo ./instalar.sh</code>: it runs as a service (systemd) and starts on its own.', 'Open <code>http://&lt;server address&gt;:8088</code> and create the installer account.'],
      p_int_mac: ['Get the code in Ondi: in the customer, <b>Conectar el integrador</b>.', 'Open the .zip and, inside the folder, double-click <b>Instalar Integrador</b>. It asks for the Mac’s password and the code, and keeps running, also after restarts.', 'The first time, if the Mac says it can’t verify it, click <b>Done</b> and go to System Settings → <b>Privacy & Security</b>, at the bottom, <b>Open Anyway</b>.'],
      p_linux_deb: ['Open the .deb with a double click and click <b>Install</b> (or in a terminal: <code>sudo apt install ./{f}</code>).', '{p} goes to the applications menu. Uninstall it from the software center.'],
      p_linux_tgz: ['Extract the file (double click, or <code>tar xzf {f}</code> in a terminal).', 'Open the folder and run the program. Nothing gets installed.'],
      p_scn_linux: ['Extract the file (double click, or <code>tar xzf {f}</code> in a terminal).', 'Open the <b>OndiScanner</b> folder and run <b>OndiScanner</b>: it opens in its own window if you have Chrome or Chromium; otherwise, in your browser.', 'To add it to the applications menu: <code>./agregar-al-menu.sh</code> (no administrator needed).'],
      p_int_linux: ['On the machine: <code>tar xzf {f}</code>', '<code>sudo ./ondi-integrador enlazar CODE</code> and then <code>sudo ./ondi-integrador instalar</code> (Ondi gives you the code, in the site → Integrator).'],
      pedirT: 'There is no installer to download yet', pedirP: '{p} is installed on a server of your company or your installer, and we do the installation. Ask for it and we’ll set it up.',
      h_baja: 'Downloading {p}', h_donde: 'You’ll find it in your browser’s downloads, top right.', h_no: 'Didn’t start?', h_otra: 'Download it again', cerrar: 'Close',
      h_ver: 'Version {v}', h_verF: 'Version {v}, released {d}', h_sha: 'SHA-256 checksum', h_copiar: 'Copy', h_copiada: 'Copied', h_comp: 'To check it:', apps: 'Applications', h_prop: 'Properties', h_win: 'Windows protected your PC',
      h_linux_tgz: ['Extract the file with a double click, or in a terminal: <code>tar xzf {f}</code>', 'If the program doesn’t start with a double click, allow it once: right-click → <b>Properties</b> → <b>Allow executing file as program</b>.', 'Open it. Nothing gets installed: to remove it, delete the folder.'],
      pedir: 'Request the installation', firma: 'Not digitally signed by Microsoft or Apple yet: the first time they ask you to confirm.',
    },
    pt: {
      descargar: 'Baixar', paraEsta: 'Para este computador', chip: 'Chip', procesador: 'Processador', bajar: 'Baixar para {so}', otros: 'Outros sistemas', elegi: 'Escolha o seu sistema', version: 'versão {v}', mb: '{n} MB', pronto: 'em breve',
      win: 'Windows', mac: 'Mac', macApple: 'Mac com chip Apple', macIntel: 'Mac com Intel', macAmbos: 'Mac', linux: 'Linux', linuxArm: 'Linux ARM',
      t_instalador: 'Instalador', t_dmg: 'Imagem de disco (.dmg)', t_zip: 'ZIP', t_exe: 'Programa (.exe), sem instalar', t_prog: 'Programa (.exe)', t_app: 'App em .zip', t_tgz: '.tar.gz', t_deb: 'Pacote .deb',
      alt: 'Sem instalar (portátil: .zip no Windows e Mac, .tar.gz no Linux):', cualMac: 'Qual é o seu Mac? Menu Apple → “Sobre Este Mac”: “Chip Apple M…” é chip Apple; “Processador Intel” é Intel.',
      macDetectada: 'Escolhemos a versão para chip Apple. Se o seu Mac é Intel, use a do lado.',
      sinWebLinux: 'Ainda não há {p} para Linux.', prontoSO: '{p} para {so}: em breve.', prontoSOp: 'Enquanto isso, use uma das opções abaixo.', usaWeb: 'Abrir a versão web', usaWebKliva: 'Testar a demo no navegador',
      movilT: '{p} se baixa no computador', movilP: 'Você está num celular ou tablet: este programa é para {sis}.', o: ' ou ',
      mandar: 'Me mandar o link', copiado: 'Link copiado', copiar: 'Copiar o link', whatsapp: 'Pelo WhatsApp', correo: 'Por e-mail', verTodo: 'Ver os downloads mesmo assim',
      mandarTxt: 'Para baixar {p} no computador:', pasos: 'Como abrir na primeira vez',
      p_win_inst: ['Abra o arquivo baixado. Se o Windows avisar “O Windows protegeu o computador”, clique em <b>Mais informações</b> → <b>Executar assim mesmo</b> (ainda não tem a assinatura da Microsoft).', 'Siga o assistente: não precisa ser administrador.', '{p} fica no menu Iniciar e na área de trabalho. Desinstala-se em Configurações → Aplicativos.'],
      p_win_zip: ['Clique direito no .zip → <b>Extrair tudo</b>. Não abra de dentro do .zip: assim não funciona.', 'Abra a pasta e execute <b>{p}.exe</b>. Se o Windows avisar “O Windows protegeu o computador”, clique em <b>Mais informações</b> → <b>Executar assim mesmo</b>.'],
      p_win_exe: ['Abra o arquivo baixado. Nada é instalado.', 'Se o Windows avisar “O Windows protegeu o computador”, clique em <b>Mais informações</b> → <b>Executar assim mesmo</b>.'],
      p_mac_dmg: ['Abra o .dmg e arraste <b>{p}</b> para <b>Aplicativos</b>.', 'Na primeira vez, se o Mac disser que não pode verificar o app, clique em <b>OK</b> (não mande para o Lixo).', 'Ajustes do Sistema → <b>Privacidade e Segurança</b>, lá embaixo, <b>Abrir Mesmo Assim</b>. Só uma vez.'],
      p_mac_zip: ['Abra o .zip e, dentro, <b>Instalar {p}</b>: ele leva o app para Aplicativos e abre.', 'Se o Mac não deixar abrir o instalador: clique direito → <b>Abrir</b>, ou Ajustes do Sistema → <b>Privacidade e Segurança</b> → <b>Abrir Mesmo Assim</b>.'],
      p_mac_app: ['Abra o .zip e mova <b>{p}</b> para Aplicativos.', 'Se o Mac disser que não foi aberto, clique em <b>OK</b> (não mande para o Lixo).', 'Ajustes do Sistema → <b>Privacidade e Segurança</b>, lá embaixo, <b>Abrir Mesmo Assim</b>. Só uma vez.'],
      p_int_win: ['Pegue o código no Ondi: no cliente, <b>Conectar el integrador</b>.', 'Clique direito em <b>ondi-integrador.exe</b> → <b>Executar como administrador</b> e cole o código. Fica rodando sempre, também depois de reiniciar.', 'Se o Windows avisar “O Windows protegeu o computador”, clique em <b>Mais informações</b> → <b>Executar assim mesmo</b>.'],
      t_pkg: 'Instalador (.pkg)', pedirAlt: 'Prefere que a gente instale?',
      p_kl_win: ['Abra o instalador no computador ou servidor que fica sempre ligado. Se o Windows avisar «O Windows protegeu o computador», toque em <b>Mais informações</b> → <b>Executar assim mesmo</b>.', 'Aceite a permissão de administrador: o Kliva fica como serviço e inicia com o computador.', 'Ao terminar, o Kliva abre na sua janela para criar a conta da instaladora. De outros computadores da rede: <code>http://&lt;endereço desse computador&gt;:8088</code>.'],
      p_kl_mac: ['Abra o .pkg. Se o Mac disser que não pode verificá-lo, toque em <b>OK</b> e vá em Ajustes do Sistema → <b>Privacidade e Segurança</b> → <b>Abrir Mesmo Assim</b>.', 'Siga o instalador e digite a senha do Mac: o Kliva fica como serviço e inicia sozinho.', 'O Kliva abre na sua janela para criar a conta da instaladora. Também fica em Aplicativos → Kliva.'],
      p_kl_linux: ['No servidor: <code>tar xzf {f}</code> e <code>cd kliva</code>.', '<code>sudo ./instalar.sh</code>: fica como serviço (systemd) e inicia sozinho.', 'Abra <code>http://&lt;endereço do servidor&gt;:8088</code> e crie a conta da instaladora.'],
      p_int_mac: ['Pegue o código no Ondi: no cliente, <b>Conectar el integrador</b>.', 'Abra o .zip e, dentro da pasta, clique duas vezes em <b>Instalar Integrador</b>. Ele pede a senha do Mac e o código, e fica rodando sempre, também depois de reiniciar.', 'Na primeira vez, se o Mac disser que não pode verificar, clique em <b>OK</b> e vá em Ajustes do Sistema → <b>Privacidade e Segurança</b>, lá embaixo, <b>Abrir Mesmo Assim</b>.'],
      p_linux_deb: ['Abra o .deb com dois cliques e toque em <b>Instalar</b> (ou no terminal: <code>sudo apt install ./{f}</code>).', '{p} fica no menu de aplicativos. Desinstala-se pela central de programas.'],
      p_linux_tgz: ['Descompacte o arquivo (dois cliques, ou no terminal <code>tar xzf {f}</code>).', 'Entre na pasta e abra o programa. Nada é instalado.'],
      p_scn_linux: ['Descompacte o arquivo (dois cliques, ou no terminal <code>tar xzf {f}</code>).', 'Entre na pasta <b>OndiScanner</b> e abra <b>OndiScanner</b>: ele abre em sua própria janela se você tiver Chrome ou Chromium; se não, no navegador.', 'Para tê-lo no menu de aplicativos: <code>./agregar-al-menu.sh</code> (sem administrador).'],
      p_int_linux: ['Na máquina: <code>tar xzf {f}</code>', '<code>sudo ./ondi-integrador enlazar CÓDIGO</code> e depois <code>sudo ./ondi-integrador instalar</code> (o código está no Ondi, no local → Integrador).'],
      pedirT: 'Ainda não há instalador para baixar', pedirP: '{p} é instalado num servidor da sua empresa ou da sua instaladora, e a instalação fazemos nós. Peça e combinamos.',
      h_baja: 'Baixando {p}', h_donde: 'Ele aparece nos downloads do navegador, no canto superior direito.', h_no: 'Não começou?', h_otra: 'Baixar de novo', cerrar: 'Fechar',
      h_ver: 'Versão {v}', h_verF: 'Versão {v}, de {d}', h_sha: 'Hash SHA-256', h_copiar: 'Copiar', h_copiada: 'Copiado', h_comp: 'Para conferir:', apps: 'Aplicativos', h_prop: 'Propriedades', h_win: 'O Windows protegeu o computador',
      h_linux_tgz: ['Descompacte o arquivo com dois cliques, ou no terminal: <code>tar xzf {f}</code>', 'Se o programa não abrir com dois cliques, permita uma vez: clique direito → <b>Propriedades</b> → <b>Permitir execução do arquivo como programa</b>.', 'Abra. Nada é instalado: para remover, apague a pasta.'],
      pedir: 'Pedir a instalação', firma: 'Ainda sem assinatura digital da Microsoft ou da Apple: na primeira vez pedem confirmação.',
    },
  };
  const idioma = () => { let l = ''; try { l = window.idiomas && window.idiomas.actual && window.idiomas.actual(); } catch (e) {} l = (l || document.documentElement.lang || 'es').slice(0, 2).toLowerCase(); return T[l] ? l : 'es'; };
  const tx = (k, o) => { const L = T[idioma()], v = L[k] !== undefined ? L[k] : T.es[k]; return typeof v === 'string' ? fill(v, o) : v; };
  const fill = (s, o) => s.replace(/\{(\w+)\}/g, (m, k) => (o && o[k] !== undefined ? o[k] : m));
  const loc = o => (o && typeof o === 'object' ? o[idioma()] || o.es : o || '');
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const num = n => n.toLocaleString(idioma() === 'en' ? 'en-US' : idioma() === 'pt' ? 'pt-BR' : 'es-UY', { maximumFractionDigits: n < 10 ? 1 : 0 });

  // ── qué compu es ──
  // Chrome y Edge dicen la arquitectura (Mac con chip Apple o Intel). Safari y Firefox no: se mira la placa de video y, si no se sabe, chip Apple
  // (todas las Mac que se venden desde 2021) con la de Intel al lado.
  let SIS = null;
  function detectar() {
    if (SIS) return SIS;
    const q = (new URLSearchParams(location.search).get('so') || '').toLowerCase();
    const ua = navigator.userAgent || '', pl = (navigator.userAgentData && navigator.userAgentData.platform) || navigator.platform || '';
    const ipad = /Mac/.test(pl) && navigator.maxTouchPoints > 1;
    let s = { so: 'otro', chip: null, arq: null, movil: false, seguro: true };
    if (/Android/i.test(ua)) s = { so: 'android', movil: true };
    else if (/iPhone|iPad|iPod/.test(ua) || ipad) s = { so: 'ios', movil: true };
    else if (/CrOS/.test(ua)) s = { so: 'chromeos' };
    else if (/Win/i.test(pl) || /Windows/.test(ua)) s = { so: 'win' };
    else if (/Mac/i.test(pl) || /Mac OS X/.test(ua)) {
      s = { so: 'mac', chip: 'apple', seguro: false };
      try {
        const c = document.createElement('canvas').getContext('webgl'), d = c && c.getExtension('WEBGL_debug_renderer_info');
        const r = d ? String(c.getParameter(d.UNMASKED_RENDERER_WEBGL)) : '';
        if (/Apple M\d/.test(r)) s = { so: 'mac', chip: 'apple', seguro: true };
        else if (/Intel|AMD|Radeon|NVIDIA|GeForce/i.test(r)) s = { so: 'mac', chip: 'intel', seguro: true };
      } catch (e) {}
    } else if (/Linux/i.test(pl) || /Linux|X11/.test(ua)) s = { so: 'linux', arq: /aarch64|arm/i.test(pl + ua) ? 'arm64' : 'x64' };
    if (q) s = q === 'win' ? { so: 'win' } : q === 'mac' ? { so: 'mac', chip: 'apple', seguro: true } : q === 'mac-intel' ? { so: 'mac', chip: 'intel', seguro: true }
      : q === 'linux' ? { so: 'linux', arq: 'x64' } : q === 'movil' ? { so: 'ios', movil: true } : s;
    SIS = s;
    if (!q && navigator.userAgentData && navigator.userAgentData.getHighEntropyValues && (s.so === 'mac' || s.so === 'linux' || s.so === 'win'))
      navigator.userAgentData.getHighEntropyValues(['architecture']).then(h => {
        const arm = h.architecture === 'arm';
        if (s.so === 'mac') { s.chip = arm ? 'apple' : 'intel'; s.seguro = true; }
        else if (s.so === 'linux') s.arq = arm ? 'arm64' : 'x64';
        else s.arq = arm ? 'arm64' : 'x64';
        repintar();
      }).catch(() => {});
    return s;
  }

  // ── íconos ──
  const SVG = {
    win: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 5.5l7.5-1v7H3zM12 4.3L21 3v8.5h-9zM3 12.5h7.5v7L3 18.5zM12 12.5h9V21l-9-1.3z" fill="currentColor" stroke="none"/></svg>',
    mac: '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" stroke="none" d="M16.4 12.6c0-2.3 1.9-3.4 2-3.5-1.1-1.6-2.8-1.8-3.4-1.8-1.4-.1-2.8.9-3.5.9-.7 0-1.9-.8-3.1-.8-1.6 0-3 .9-3.8 2.3-1.6 2.8-.4 7 1.2 9.3.8 1.1 1.7 2.4 2.9 2.3 1.2 0 1.6-.7 3-.7s1.8.7 3 .7c1.3 0 2.1-1.1 2.8-2.3.9-1.3 1.3-2.6 1.3-2.6s-2.4-.9-2.4-3.8zM14.2 5.8c.6-.8 1.1-1.8 1-2.8-.9 0-2 .6-2.7 1.4-.6.7-1.1 1.7-1 2.7 1 .1 2-.5 2.7-1.3z"/></svg>',
    linux: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="4" width="18" height="16" rx="2.5"/><path d="M7 9.5l3 2.5-3 2.5M12.5 15H17"/></svg>',
    bajar: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 4v11M7 10.5l5 5 5-5M5 20h14"/></svg>',
    web: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="8.5"/><path d="M3.5 12h17M12 3.5c2.5 2.6 3.6 5.4 3.6 8.5s-1.1 5.9-3.6 8.5c-2.5-2.6-3.6-5.4-3.6-8.5S9.5 6.1 12 3.5z"/></svg>',
    mandar: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 15V4M8 8l4-4 4 4M5 13v5.5A1.5 1.5 0 0 0 6.5 20h11a1.5 1.5 0 0 0 1.5-1.5V13"/></svg>',
    // los de las placas: logos llenos
    pWin: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M0 0h11.4v11.4H0zm12.6 0H24v11.4H12.6zM0 12.6h11.4V24H0zm12.6 0H24V24H12.6z"/></svg>',
    pMac: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12.15 6.9c-.95 0-2.42-1.08-3.96-1.04-2.04.03-3.91 1.18-4.96 3.01-2.12 3.68-.55 9.1 1.52 12.09 1.01 1.45 2.21 3.09 3.79 3.04 1.52-.07 2.09-.99 3.94-.99 1.83 0 2.35.99 3.96.95 1.64-.03 2.68-1.48 3.68-2.95 1.16-1.69 1.64-3.33 1.66-3.42-.04-.01-3.18-1.22-3.22-4.86-.03-3.04 2.48-4.49 2.6-4.56-1.43-2.09-3.62-2.32-4.39-2.38-2-.16-3.68 1.09-4.61 1.09zm3.38-3.07c.84-1.01 1.4-2.43 1.25-3.83-1.21.05-2.66.81-3.53 1.82-.78.9-1.45 2.34-1.27 3.71 1.34.1 2.71-.69 3.55-1.7z"/></svg>',
    pLinux: '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill-rule="evenodd" d="M12 1.5c-2.9 0-4.6 2.3-4.6 5.4 0 1.3-.6 2.4-1.5 3.6C4.6 12.2 3.4 14.4 3.4 17c0 1.3.4 2.4 1.1 3.2l-1.4.9c-.6.4-.3 1.4.4 1.4h4.3c.7 0 1.2-.5 1.4-1.1.9.3 1.8.4 2.8.4s1.9-.1 2.8-.4c.2.6.7 1.1 1.4 1.1h4.3c.7 0 1-1 .4-1.4l-1.4-.9c.7-.8 1.1-1.9 1.1-3.2 0-2.6-1.2-4.8-2.5-6.5-.9-1.2-1.5-2.3-1.5-3.6 0-3.1-1.7-5.4-4.6-5.4zm0 9.4c-2.1 0-3.6 2.4-3.6 5.3 0 2.2 1.5 3.6 3.6 3.6s3.6-1.4 3.6-3.6c0-2.9-1.5-5.3-3.6-5.3zM10.2 5.6a.9.9 0 1 0 0 1.8.9.9 0 0 0 0-1.8zm3.6 0a.9.9 0 1 0 0 1.8.9.9 0 0 0 0-1.8zM12 8.4l-1.6.9 1.6 1 1.6-1z"/></svg>',
    mail: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="2"/><path d="M4 7l8 6 8-6"/></svg>',
  };

  const CSS = `
.utdl{--a:var(--dl-acc,#ff6a13);--ai:var(--dl-ink,#fff);--l:color-mix(in srgb,currentColor 16%,transparent);--l2:color-mix(in srgb,currentColor 30%,transparent);--f:color-mix(in srgb,currentColor 6%,transparent);--m:color-mix(in srgb,currentColor 66%,transparent);display:grid;grid-template-columns:minmax(0,1fr);gap:14px;text-align:left;font-size:15px;line-height:1.45;min-width:0;max-width:100%}
.utdl *{box-sizing:border-box}
.utdl svg{width:22px;height:22px;flex:none;fill:none;stroke:currentColor;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round}
.utdl .utdl-cab{display:flex;align-items:center;gap:12px}.utdl .utdl-cab img{width:44px;height:44px;border-radius:22%;flex:none}.utdl .utdl-cab b{display:block;font-size:19px;letter-spacing:-.02em;line-height:1.15}.utdl .utdl-cab span{color:var(--m);font-size:14px}
.utdl .utdl-fila{display:flex;flex-wrap:wrap;gap:10px;align-items:stretch}
.utdl .utdl-btn{display:inline-flex;align-items:center;gap:12px;min-height:56px;max-width:100%;padding:10px 18px 10px 14px;border-radius:var(--dl-r,14px);text-decoration:none;color:inherit;background:var(--f);box-shadow:inset 0 0 0 1px var(--l);font:inherit;cursor:pointer;border:0;text-align:left;transition:box-shadow .15s,background .15s,transform .15s;-webkit-tap-highlight-color:transparent}
.utdl .utdl-btn:hover{box-shadow:inset 0 0 0 1px var(--l2);background:color-mix(in srgb,currentColor 10%,transparent)}
.utdl .utdl-btn:active{transform:scale(.985)}
.utdl .utdl-btn:focus-visible{outline:2px solid var(--a);outline-offset:2px}
.utdl .utdl-btn>span{min-width:0}
.utdl .utdl-btn b{display:block;font:600 15.5px/1.2 inherit;font-family:inherit;letter-spacing:-.01em;color:inherit}
.utdl .utdl-btn small{display:block;color:var(--m);font-size:12.5px;margin-top:3px;line-height:1.3}
.utdl .utdl-btn.pri{background:var(--a);color:var(--ai);box-shadow:0 10px 28px -12px color-mix(in srgb,var(--a) 75%,transparent);padding:12px 26px 12px 18px;min-height:64px}
.utdl .utdl-btn.pri:hover{background:color-mix(in srgb,var(--a) 86%,#000)}
.utdl .utdl-btn.pri small{color:color-mix(in srgb,var(--ai) 76%,transparent)}
.utdl .utdl-btn.pri b{font-size:17.5px}
.utdl .utdl-btn.pri svg{width:26px;height:26px}
.utdl .utdl-btn.chico{min-height:48px;padding:8px 16px 8px 12px;border-radius:var(--dl-r,12px)}.utdl .utdl-btn.chico svg{width:19px;height:19px}.utdl .utdl-btn.chico b{font-size:14.5px}
.utdl .utdl-btn[aria-disabled="true"]{cursor:default;opacity:.6;background:transparent;box-shadow:inset 0 0 0 1px var(--l)}
.utdl .utdl-btn[aria-disabled="true"]:active{transform:none}
.utdl .utdl-et{display:block;font-size:12px;font-weight:600;letter-spacing:.06em;text-transform:uppercase;color:var(--m);margin:2px 0 8px}
.utdl p.utdl-nota{margin:0;color:var(--m);font-size:13.5px;line-height:1.5;max-width:64ch;flex:none}
.utdl a.utdl-link,.utdl .utdl-alt a,.utdl .utdl-nota a{color:inherit;text-decoration:underline;text-decoration-color:var(--l2);text-underline-offset:3px}
.utdl p.utdl-alt{margin:0;font-size:13.5px;color:var(--m);display:flex;flex-wrap:wrap;gap:4px 14px;align-items:baseline;flex:none}
.utdl .utdl-alt a{white-space:nowrap}
.utdl .utdl-pasos{border-top:1px solid var(--l);padding-top:10px}
.utdl .utdl-pasos summary{cursor:pointer;font-weight:600;font-size:14.5px;list-style:none;display:flex;align-items:center;gap:8px}
.utdl .utdl-pasos summary::-webkit-details-marker{display:none}
.utdl .utdl-pasos summary::before{content:"";width:7px;height:7px;flex:none;border-right:1.8px solid currentColor;border-bottom:1.8px solid currentColor;transform:rotate(-45deg);transition:transform .2s;margin:0 4px 0 2px}
.utdl .utdl-pasos[open] summary::before{transform:rotate(45deg)}
.utdl .utdl-pasos ol{margin:10px 0 2px;padding-left:22px;font-size:14px}.utdl .utdl-pasos li{margin:5px 0;color:var(--m)}.utdl .utdl-pasos b{font-weight:600;font-size:inherit;font-family:inherit;color:inherit}
.utdl code{font:500 12.5px ui-monospace,"SF Mono",Menlo,Consolas,monospace;background:var(--f);padding:1px 6px;border-radius:6px;overflow-wrap:anywhere;color:inherit}
.utdl .utdl-aviso{display:grid;gap:4px;padding:14px 16px;border-radius:min(var(--dl-r,14px),18px);background:var(--f);box-shadow:inset 0 0 0 1px var(--l)}.utdl .utdl-aviso b{font-size:16px;font-family:inherit;font-weight:600;color:inherit}.utdl .utdl-aviso p{margin:0;color:var(--m);font-size:14px;line-height:1.45}
.utdl .utdl-menu{display:flex;flex-wrap:wrap;gap:8px}
.utdl button.utdl-link{background:none;border:0;padding:4px 0;font:inherit;font-size:14px;cursor:pointer;color:var(--m);justify-self:start;text-decoration:underline;text-decoration-color:var(--l2);text-underline-offset:3px}
@media (max-width:560px){.utdl .utdl-fila>.utdl-btn{flex:1 1 100%}}
.utdl .utdl-placas{display:grid;grid-template-columns:repeat(var(--n,3),minmax(0,1fr));gap:14px;perspective:900px;margin-top:4px}
.utdl .utdl-placa{--rx:0deg;--ry:0deg;--mx:50%;--my:0%;--b:255,255,255;position:relative;display:flex;flex-direction:column;gap:14px;min-height:212px;padding:20px 18px 18px;border-radius:18px;
  background:linear-gradient(160deg,rgba(var(--b),.13),rgba(var(--b),.035) 55%,rgba(var(--b),.07));-webkit-backdrop-filter:blur(16px) saturate(1.5);backdrop-filter:blur(16px) saturate(1.5);
  box-shadow:inset 0 1px 0 rgba(255,255,255,.28),inset 0 0 0 1px rgba(255,255,255,.12),inset 0 -12px 24px -18px rgba(0,0,0,.6),0 26px 50px -26px rgba(0,0,0,.8);
  transform:rotateX(var(--rx)) rotateY(var(--ry));transform-style:preserve-3d;transition:transform .5s cubic-bezier(.2,1.3,.4,1),box-shadow .3s}
.utdl .utdl-placa::before{content:"";position:absolute;inset:0;border-radius:inherit;pointer-events:none;background:radial-gradient(240px circle at var(--mx) var(--my),rgba(255,255,255,.22),transparent 60%);opacity:.55;transition:opacity .3s}
.utdl .utdl-placa::after{content:"";position:absolute;inset:-1px;border-radius:inherit;pointer-events:none;padding:1px;background:linear-gradient(140deg,rgba(255,255,255,.5),transparent 35% 65%,rgba(255,255,255,.22));-webkit-mask:linear-gradient(#000 0 0) content-box,linear-gradient(#000 0 0);-webkit-mask-composite:xor;mask-composite:exclude}
.utdl .utdl-placa.mueve{transition:transform .08s linear,box-shadow .3s}.utdl .utdl-placa:hover::before{opacity:1}
.utdl .utdl-so{width:46px;height:46px;transform:translateZ(34px);filter:drop-shadow(0 10px 14px rgba(0,0,0,.45))}
.utdl .utdl-so svg{width:100%;height:100%;fill:currentColor;stroke:none}
.utdl .utdl-nom{transform:translateZ(22px)}.utdl .utdl-nom b{display:block;font:700 23px/1.05 var(--dl-fd,inherit);letter-spacing:-.02em}
.utdl .utdl-nom small{display:block;font-size:13.5px;color:var(--m);line-height:1.4}.utdl .utdl-nom b+small{margin-top:7px}
.utdl .utdl-acc{margin-top:auto;display:flex;flex-direction:column;gap:8px;transform:translateZ(18px)}
.utdl .utdl-acc a,.utdl .utdl-acc>span[aria-disabled]{min-width:0;display:inline-flex;justify-content:center;align-items:center;gap:7px;min-height:40px;padding:0 10px;border-radius:10px;font-weight:600;font-size:14.5px;color:inherit;text-decoration:none;background:rgba(255,255,255,.08);box-shadow:inset 0 0 0 1px rgba(255,255,255,.18);transition:background .2s}
.utdl .utdl-acc a:hover{background:rgba(255,255,255,.16)}.utdl .utdl-acc svg{width:16px;height:16px}.utdl .utdl-acc>span[aria-disabled]{opacity:.6}
.utdl .utdl-acc a:focus-visible,.utdl .utdl-proc button:focus-visible{outline:2px solid var(--a);outline-offset:1px}
.utdl .utdl-placa.esta{box-shadow:inset 0 1px 0 rgba(255,255,255,.35),inset 0 0 0 1px color-mix(in srgb,var(--a) 70%,transparent),0 0 0 1px color-mix(in srgb,var(--a) 35%,transparent),0 30px 60px -24px color-mix(in srgb,var(--a) 55%,transparent)}
.utdl .utdl-placa.esta .utdl-acc a{background:var(--a);color:var(--ai);box-shadow:0 8px 20px -8px color-mix(in srgb,var(--a) 80%,transparent)}.utdl .utdl-placa.esta .utdl-acc a:hover{background:color-mix(in srgb,var(--a) 86%,#000)}
.utdl .utdl-tuya{position:absolute;top:-11px;left:50%;white-space:nowrap;transform:translateX(-50%) translateZ(30px);font-weight:600;font-size:11.5px;color:var(--ai);background:var(--a);padding:4px 9px;border-radius:999px;box-shadow:0 6px 16px -6px color-mix(in srgb,var(--a) 90%,transparent)}
.utdl .utdl-proc{display:flex;padding:3px;border-radius:10px;background:rgba(255,255,255,.06);box-shadow:inset 0 0 0 1px rgba(255,255,255,.14)}
.utdl .utdl-proc button{flex:1;min-width:0;border:0;background:none;color:var(--m);font:600 13.5px/1 inherit;font-family:inherit;padding:7px 0;border-radius:7px;cursor:pointer;transition:background .2s,color .2s}
.utdl .utdl-proc button[aria-checked=true]{background:rgba(255,255,255,.18);color:inherit;box-shadow:inset 0 1px 0 rgba(255,255,255,.2)}
.utdl.utdl-claro .utdl-placa{background:linear-gradient(160deg,rgba(255,255,255,.82),rgba(255,255,255,.5) 55%,rgba(255,255,255,.66));box-shadow:inset 0 1px 0 #fff,inset 0 0 0 1px rgba(16,19,23,.08),0 26px 50px -28px rgba(16,19,23,.45)}
.utdl.utdl-claro .utdl-placa::before{background:radial-gradient(240px circle at var(--mx) var(--my),rgba(255,255,255,.9),transparent 60%)}
.utdl.utdl-claro .utdl-so{filter:drop-shadow(0 8px 10px rgba(16,19,23,.22))}
.utdl.utdl-claro .utdl-acc a,.utdl.utdl-claro .utdl-acc>span[aria-disabled]{background:rgba(16,19,23,.05);box-shadow:inset 0 0 0 1px rgba(16,19,23,.14)}.utdl.utdl-claro .utdl-acc a:hover{background:rgba(16,19,23,.09)}
.utdl.utdl-claro .utdl-placa.esta{box-shadow:inset 0 1px 0 #fff,inset 0 0 0 1.5px var(--a),0 30px 60px -26px color-mix(in srgb,var(--a) 55%,transparent)}
.utdl.utdl-claro .utdl-placa.esta .utdl-acc a{background:var(--a);color:var(--ai)}
.utdl.utdl-claro .utdl-proc{background:rgba(16,19,23,.05);box-shadow:inset 0 0 0 1px rgba(16,19,23,.12)}.utdl.utdl-claro .utdl-proc button[aria-checked=true]{background:#fff;box-shadow:0 1px 3px rgba(16,19,23,.18)}
@media (max-width:1100px) and (min-width:601px){.utdl .utdl-placas{gap:10px}.utdl .utdl-placa{padding:16px 14px 14px}}
@media (max-width:600px){.utdl .utdl-placas{grid-template-columns:1fr;gap:12px}.utdl .utdl-placa{min-height:0;flex-direction:row;flex-wrap:wrap;align-items:center}.utdl .utdl-nom{flex:1 1 0;min-width:0}.utdl .utdl-acc{width:100%}}
@media (prefers-reduced-motion:reduce){.utdl .utdl-placa{transform:translateZ(0)!important;transition:none}}   /* con none, Chrome deja el vidrio encima del botón */

`;

  const nombreSO = a => a.so === 'win' ? tx('win') : a.so === 'linux' ? (a.arq === 'arm64' ? tx('linuxArm') : tx('linux')) : a.chip === 'intel' ? tx('macIntel') : a.chip === 'apple' ? tx('macApple') : tx('macAmbos');
  const icono = a => SVG[a.so] || SVG.bajar;
  const nombreArchivo = u => decodeURIComponent(u.split('/').pop());
  function meta(p, a) {
    const x = [tx('t_' + a.tipo)];
    if (a.mb) x.push(tx('mb', { n: num(a.mb) }));
    if (p.version) x.push(tx('version', { v: esc(p.version) }));
    return x.join(' · ');
  }
  // el archivo que corresponde a esta compu
  function elegir(p, s) {
    const A = p.archivos.filter(a => !a.pronto && !a.alt);
    if (s.so === 'win') return A.find(a => a.so === 'win');
    if (s.so === 'mac') return A.find(a => a.so === 'mac' && a.chip === s.chip) || A.find(a => a.so === 'mac' && a.chip === 'ambos') || A.find(a => a.so === 'mac');
    if (s.so === 'linux') return A.find(a => a.so === 'linux' && a.arq === s.arq) || A.find(a => a.so === 'linux');
    return null;
  }
  function boton(p, a, pri) {
    const mismo = a.url && a.url.charAt(0) === '/';
    if (a.pronto) return `<span class="utdl-btn chico" aria-disabled="true">${icono(a)}<span><b>${esc(nombreSO(a))}</b><small>${esc(tx('pronto'))}</small></span></span>`;
    return `<a class="utdl-btn${pri ? ' pri' : ' chico'}" href="${esc(a.url)}"${mismo ? ` download="${esc(nombreArchivo(a.url))}"` : ''} data-dl-so="${a.so}${a.chip ? '-' + a.chip : ''}${a.arq ? '-' + a.arq : ''}">${icono(a)}<span><b>${esc(pri ? tx('bajar', { so: nombreSO(a) }) : nombreSO(a))}</b><small>${meta(p, a)}</small></span></a>`;
  }
  const clave = (p, a) => (p.pasos && p.pasos[a.so]) || (a.so === 'win' ? (a.tipo === 'instalador' ? 'p_win_inst' : a.tipo === 'zip' ? 'p_win_zip' : 'p_win_exe')
      : a.so === 'mac' ? (a.tipo === 'dmg' ? 'p_mac_dmg' : a.tipo === 'app' ? 'p_mac_app' : 'p_mac_zip') : a.so === 'linux' ? (a.tipo === 'deb' ? 'p_linux_deb' : 'p_linux_tgz') : '');
  function pasos(p, a) {
    const k = clave(p, a), L = k && tx(k); if (!L) return '';
    return `<details class="utdl-pasos"><summary>${esc(tx('pasos'))} · ${esc(nombreSO(a))}</summary><ol>${L.map(x => `<li>${fill(x, { p: esc(p.nombre), f: esc(nombreArchivo(a.url || '')) })}</li>`).join('')}</ol></details>`;
  }
  function cabecera(p, el) {
    if (el.dataset.titulo === 'no') return '';
    return `<div class="utdl-cab"><img src="${esc(p.icono)}" alt="" width="44" height="44"><div><b>${esc(p.nombre)}</b><span>${esc(loc(p.que))}</span></div></div>`;
  }

  // ── las placas (data-placas): una por sistema; si hay más de un archivo, el selector (chip de la Mac, procesador en Linux) ──
  const PSO = { win: ['Windows', 'pWin'], mac: ['Mac', 'pMac'], linux: ['Linux', 'pLinux'] };
  const variante = a => a.so === 'mac' ? (a.chip === 'intel' ? 'Intel' : 'Apple') : a.arq === 'arm64' ? 'ARM' : 'x86';
  const enlace = a => `href="${esc(a.url)}"${a.url.charAt(0) === '/' ? ` download="${esc(nombreArchivo(a.url))}"` : ''}`;
  function placas(p, s, pri) {
    const so = ['win', 'mac', 'linux'].filter(x => p.archivos.some(a => a.so === x && !a.alt));
    return `<div class="utdl-placas" style="--n:${so.length}">` + so.map(x => {
      const A = p.archivos.filter(a => a.so === x && !a.alt && !a.pronto), d = pri && pri.so === x ? pri : A[0], esta = pri && pri.so === x;
      const req = p.requisitos && p.requisitos[x] ? loc(p.requisitos[x]).split(' · ').filter(t => !/chip Apple|Apple chip/i.test(t) || A.length < 2).map(t => A.length > 1 ? t.replace(/,?\s*\(?(x86|ARM) (o|or|ou|y|and|e) (x86|ARM)\)?/i, '') : t) : [];
      const acc = !d ? `<span aria-disabled="true">${esc(tx('pronto'))}</span>`
        : (A.length > 1 ? `<span class="utdl-proc" role="radiogroup" aria-label="${esc(tx(x === 'mac' ? 'chip' : 'procesador'))}">${A.map(a => `<button type="button" role="radio" aria-checked="${a === d}" data-dl-var="${esc(a.url)}" data-mb="${a.mb ? esc(tx('mb', { n: num(a.mb) })) : ''}">${variante(a)}</button>`).join('')}</span>` : '')
          + `<a ${enlace(d)} data-dl-so="${x}">${SVG.bajar}${esc(tx('descargar'))}</a>`;
      return `<div class="utdl-placa${esta ? ' esta' : ''}" data-so="${x}">${esta ? `<span class="utdl-tuya">${esc(tx('paraEsta'))}</span>` : ''}<span class="utdl-so">${SVG[PSO[x][1]]}</span>`
        + `<span class="utdl-nom"><b>${PSO[x][0]}</b>${req.map(t => `<small>${esc(t.replace(/^[a-záéíóúñ]+(?=[\s,]|$)/, w => w[0].toUpperCase() + w.slice(1)))}</small>`).join('')}${d && d.mb ? `<small class="utdl-mb">${esc(tx('mb', { n: num(d.mb) }))}</small>` : ''}</span><span class="utdl-acc">${acc}</span></div>`;
    }).join('') + '</div>';
  }
  // inclinar con el puntero (solo mouse, y no con «reducir movimiento»)
  const MUEVE = matchMedia('(pointer:fine)').matches && !matchMedia('(prefers-reduced-motion: reduce)').matches;
  function inclinar(el) { if (!MUEVE) return; el.querySelectorAll('.utdl-placa').forEach(pl => {
    pl.addEventListener('pointermove', e => { const r = pl.getBoundingClientRect(), x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height; pl.classList.add('mueve');
      pl.style.setProperty('--ry', ((x - .5) * 14).toFixed(2) + 'deg'); pl.style.setProperty('--rx', ((.5 - y) * 12).toFixed(2) + 'deg'); pl.style.setProperty('--mx', (x * 100).toFixed(1) + '%'); pl.style.setProperty('--my', (y * 100).toFixed(1) + '%'); });
    pl.addEventListener('pointerleave', () => { pl.classList.remove('mueve'); pl.style.setProperty('--rx', '0deg'); pl.style.setProperty('--ry', '0deg'); pl.style.setProperty('--my', '0%'); }); }); }
  // el vidrio se arma distinto sobre fondo claro: se mira el color de la letra del bloque (oscura = página clara)
  function tono() { document.querySelectorAll('.utdl').forEach(el => { const m = getComputedStyle(el).color.match(/[\d.]+/g); if (m) el.classList.toggle('utdl-claro', (+m[0] * .3 + +m[1] * .59 + +m[2] * .11) < 128); }); }

  // ── armar el bloque ──
  function pintar(el, id) {
    id = id || el.dataset.descargas; const p = CAT[id]; if (!p) return;
    const s = detectar(), verTodo = el.dataset.dlTodo === '1';
    el.classList.add('utdl'); el.setAttribute('data-noi18n', '');
    if (el.dataset.acento) el.style.setProperty('--dl-acc', el.dataset.acento);
    if (el.dataset.tinta) el.style.setProperty('--dl-ink', el.dataset.tinta);
    if (el.dataset.radio) el.style.setProperty('--dl-r', el.dataset.radio + 'px');
    let h = cabecera(p, el);
    const hay = p.archivos.filter(a => !a.pronto);
    if (!hay.length) {                                                   // sin instalador (Kliva hoy): se pide, no se promete
      const pedir = el.dataset.pedir || p.pedir;
      h += `<div class="utdl-aviso"><b>${esc(tx('pedirT'))}</b><p>${esc(tx('pedirP', { p: p.nombre }))}</p></div><div class="utdl-fila">`
        + (pedir ? `<a class="utdl-btn pri" href="${esc(pedir)}">${SVG.mail}<span><b>${esc(tx('pedir'))}</b></span></a>` : '')
        + (p.web ? `<a class="utdl-btn chico" href="${esc(p.web)}">${SVG.web}<span><b>${esc(tx(p.webTxt === 'demo' ? 'usaWebKliva' : 'usaWeb'))}</b></span></a>` : '') + '</div>';
      el.innerHTML = h; return;
    }
    if (s.movil && !verTodo) {                                           // teléfono o tablet: es para la compu
      h += `<div class="utdl-aviso"><b>${esc(tx('movilT', { p: p.nombre }))}</b><p>${esc(tx('movilP', { sis: [...new Set(hay.map(a => a.so))].map(x => tx(x === 'mac' ? 'macAmbos' : x)).join(tx('o')) }))} ${esc(loc(p.celular))}${p.celularEnlace ? ` <a class="utdl-link" href="${esc(p.celularEnlace)}">→</a>` : ''}</p></div>`
        + `<div class="utdl-fila">${p.web ? `<a class="utdl-btn pri" href="${esc(p.web)}">${SVG.web}<span><b>${esc(tx(p.webTxt === 'demo' ? 'usaWebKliva' : 'usaWeb'))}</b></span></a>` : ''}`
        + `<button type="button" class="utdl-btn${p.web ? ' chico' : ' pri'}" data-dl-mandar>${SVG.mandar}<span><b>${esc(tx('mandar'))}</b></span></button></div>`
        + `<div class="utdl-menu" hidden></div><button type="button" class="utdl-link" data-dl-todo>${esc(tx('verTodo'))}</button>`;
      el.innerHTML = h; return;
    }
    const pri = elegir(p, s), resto = p.archivos.filter(a => a !== pri && !a.alt), conPlacas = el.hasAttribute('data-placas');
    if (conPlacas) h += placas(p, s, pri);
    else if (pri) h += `<div class="utdl-fila">${boton(p, pri, true)}</div>`;
    else if (p.archivos.some(a => a.pronto && a.so === s.so)) h += `<div class="utdl-aviso"><b>${esc(tx('prontoSO', { p: p.nombre, so: nombreSO(p.archivos.find(a => a.pronto && a.so === s.so)) }))}</b><p>${esc(tx('prontoSOp'))}</p></div>`;
    else if (s.so === 'linux') h += `<div class="utdl-aviso"><b>${esc(tx('sinWebLinux', { p: p.nombre }))}</b>${p.web ? `<p><a class="utdl-link" href="${esc(p.web)}">${esc(tx('usaWeb'))}</a></p>` : ''}</div>`;
    if (resto.length && !conPlacas) h += `<div><span class="utdl-et">${esc(pri ? tx('otros') : tx('elegi'))}</span><div class="utdl-fila">${resto.map(a => boton(p, a, false)).join('')}</div></div>`;
    const pedirOtra = el.dataset.pedir || p.pedir;
    if (pedirOtra) h += `<p class="utdl-alt">${esc(tx('pedirAlt'))} <a href="${esc(pedirOtra)}">${esc(tx('pedir'))}</a></p>`;
    const alt = p.archivos.filter(a => a.alt);
    if (alt.length) h += `<p class="utdl-alt">${esc(tx('alt'))}${alt.map(a => `<a href="${esc(a.url)}">${esc(nombreSO(a))} · ${tx('mb', { n: num(a.mb) })}</a>`).join('')}</p>`;
    const notas = [];
    if (pri && pri.so === 'mac' && pri.chip !== 'ambos' && p.archivos.some(a => a.so === 'mac' && a.chip === 'intel')) notas.push(esc(s.seguro ? tx('cualMac') : tx('macDetectada') + ' ' + tx('cualMac')));
    const req = !conPlacas && p.requisitos && (pri ? p.requisitos[pri.so] : null); if (req) notas.unshift(esc(loc(req)));
    if (pri && pri.so !== 'linux') notas.push(esc(tx('firma')));
    if (conPlacas && p.version) notas.unshift(esc(tx('version', { v: p.version }).replace(/^./, c => c.toUpperCase())));
    if (notas.length) h += `<p class="utdl-nota">${notas.map(x => /[.!?…]$/.test(x) ? x : x + '.').join(' ')}</p>`;
    if (pri && el.dataset.pasos !== 'no') h += pasos(p, pri);
    el.innerHTML = h; if (conPlacas) { inclinar(el); tono(); }
  }

  function mandar(el, b) {
    const p = CAT[el.dataset.descargas], url = new URL(p.pagina, location.origin).href, texto = tx('mandarTxt', { p: p.nombre });
    if (navigator.share) { navigator.share({ title: p.nombre, text: texto, url }).catch(() => {}); return; }
    const m = el.querySelector('.utdl-menu'); if (!m) return;
    m.innerHTML = `<a class="utdl-btn chico" href="https://wa.me/?text=${encodeURIComponent(texto + ' ' + url)}" target="_blank" rel="noopener"><span><b>${esc(tx('whatsapp'))}</b></span></a>`
      + `<a class="utdl-btn chico" href="mailto:?subject=${encodeURIComponent(p.nombre)}&body=${encodeURIComponent(texto + '\n' + url)}">${SVG.mail}<span><b>${esc(tx('correo'))}</b></span></a>`
      + `<button type="button" class="utdl-btn chico" data-dl-copiar="${esc(url)}"><span><b>${esc(tx('copiar'))}</b></span></button>`;
    m.hidden = false; b.setAttribute('aria-expanded', 'true');
  }
  document.addEventListener('click', e => {
    // con data-despues cuenta cualquier enlace a un archivo del catálogo (también los portátiles); si la página cancela el aviso, no sale la hoja
    const dl = e.target.closest && e.target.closest('[data-descargas] a[href]'), b = dl && dl.closest('[data-descargas]'), u = dl && dl.getAttribute('href');
    const arch = b && b.hasAttribute('data-despues') && CAT[b.dataset.descargas] && CAT[b.dataset.descargas].archivos.find(a => a.url === u);
    if (dl && (arch || dl.matches('[download], .utdl-acc a'))) {
      const ok = b.dispatchEvent(new CustomEvent('utdl:descarga', { bubbles: true, cancelable: true, detail: { programa: b.dataset.descargas, so: dl.dataset.dlSo || (dl.closest('.utdl-placa') || {}).dataset?.so || '', url: u, archivo: nombreArchivo(u), placa: dl.closest('.utdl-placa') } }));
      if (ok && arch) setTimeout(() => despues(b, CAT[b.dataset.descargas], arch, dl), parseInt(b.dataset.despues, 10) || 0); }
    const v = e.target.closest && e.target.closest('[data-dl-var]');
    if (v) { const pl = v.closest('.utdl-placa'), a = pl.querySelector('.utdl-acc a'), mb = pl.querySelector('.utdl-mb'), u = v.dataset.dlVar;
      v.parentNode.querySelectorAll('button').forEach(o => o.setAttribute('aria-checked', o === v)); a.href = u; if (a.hasAttribute('download')) a.download = nombreArchivo(u); if (mb && v.dataset.mb) mb.textContent = v.dataset.mb; return; }
    const t = e.target.closest && e.target.closest('[data-dl-mandar],button[data-dl-todo],[data-dl-copiar]'); if (!t) return;
    const el = t.closest('.utdl'); if (!el) return;
    if (t.hasAttribute('data-dl-mandar')) mandar(el, t);
    else if (t.hasAttribute('data-dl-todo')) { el.dataset.dlTodo = '1'; pintar(el); }
    else { const u = t.getAttribute('data-dl-copiar'); (navigator.clipboard ? navigator.clipboard.writeText(u) : Promise.reject()).then(() => { t.querySelector('b').textContent = tx('copiado'); }, () => { window.prompt(tx('copiar'), u); }); }
  });

  // ── después de tocar Descargar (data-despues): la placa se abre en una hoja de vidrio con lo que sigue ──
  // Los dibujos son esquemas propios (no capturas): cada uno marca con el acento lo que hay que tocar y lo rotula con las palabras en negrita del
  // paso (o su comando), así el dibujo y el texto dicen siempre lo mismo, en el idioma de la persona.
  const IL = { p_win_inst: ['smart', 'asist', 'listo'], p_win_zip: ['menu', 'smart'], p_win_exe: ['archivo', 'smart'], p_int_win: ['codigo', 'menu', 'smart'], p_kl_win: ['smart', 'asist', 'ventana'],
    p_mac_dmg: ['arrastrar', 'aviso', 'ajustes'], p_mac_app: ['arrastrar', 'aviso', 'ajustes'], p_mac_zip: ['instalar', 'abrir'], p_kl_mac: ['aviso', 'asist', 'ventana'], p_int_mac: ['codigo', 'instalar', 'ajustes'],
    p_linux_deb: ['paquete', 'listo'], h_linux_tgz: ['term', 'permiso', 'listo'], p_scn_linux: ['term', 'carpeta', 'term'], p_kl_linux: ['term', 'term', 'nav'], p_int_linux: ['term', 'term'] };
  const dec = s => { const t = document.createElement('textarea'); t.innerHTML = String(s).replace(/<[^>]+>/g, ''); return t.value; };
  const R = (x, y, w, h, r, c) => `<rect class="${c}" x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}"/>`;
  const ancho = (s, k) => s.length * (k || 4.7);
  const TX = (x, y, s, c, max, mid) => { s = dec(s); const w = ancho(s, /m/.test(c) ? 4.85 : /b/.test(c) ? 5.6 : 4.7);
    return `<text class="${c}" x="${x}" y="${y}"${mid ? ' text-anchor="middle"' : ''}${max && w > max ? ` textLength="${max}" lengthAdjust="spacingAndGlyphs"` : ''}>${esc(s)}</text>`; };
  const BTN = (x, y, h, s, c, min) => { const w = Math.max(min || 40, Math.min(ancho(dec(s)) + 18, 196)); return [w, R(x, y, w, h, 4.5, c) + TX(x + w / 2, y + h / 2 + 3, s, 't', w - 12, 1)]; };
  const CUR = (x, y) => `<path class="cur" d="M${x} ${y}v13.5l3.4-3.2 2.4 5.2 2.2-1-2.4-5h4.6z"/>`;
  const NB = (x, y, n) => `<circle class="nb" cx="${x}" cy="${y}" r="6.5"/><text class="nbt" x="${x}" y="${y + 2.9}" text-anchor="middle">${n}</text>`;
  const IMG = (c, x, y, s) => `<image href="${esc(c.icono)}" x="${x}" y="${y}" width="${s}" height="${s}"/>`;
  const DOC = (x, y, t) => `<path class="w2" d="M${x} ${y}h22l10 10v32H${x}z"/><path class="l" d="M${x + 22} ${y}v10h10"/>${t ? TX(x + 16, y + 34, t, 'ts m', 28, 1) : ''}`;
  const DIB = {
    archivo: c => R(8, 8, 224, 124, 9, 'w') + R(18, 14, 34, 8, 4, 'l') + R(64, 12, 120, 12, 6, 'l') + `<circle class="hl pul" cx="208" cy="18" r="8"/><path class="ac" d="M208 13.5v8m-3.2-3.2 3.2 3.2 3.2-3.2"/>`
      + R(90, 32, 136, 52, 8, 'w2') + R(96, 38, 124, 40, 6, 'hl') + `<path class="w2" d="M104 45h13l6 6v20h-19z"/>` + TX(130, 55, c.f, 'tb', 86) + TX(130, 68, c.mb, 'tm') + CUR(186, 64)
      + R(20, 98, 64, 6, 3, 'l') + R(20, 110, 110, 6, 3, 'l'),
    smart: c => { const [w, b] = BTN(0, 0, 18, c.b[c.b.length - 1] || '', 'hl pul'), x = 162 - w;
      return R(14, 10, 212, 120, 6, 'w2') + TX(26, 32, tx('h_win'), 'tb', 188) + R(26, 42, 168, 5, 2.5, 'l') + R(26, 52, 132, 5, 2.5, 'l')
        + R(22, 63, ancho(dec(c.b[c.b.length - 2] || '')) + 10, 15, 4, 'hl') + TX(27, 74, c.b[c.b.length - 2] || '', 't u', 150) + NB(ancho(dec(c.b[c.b.length - 2] || '')) + 40, 70, 1)
        + `<g transform="translate(${Math.max(20, x)} 104)">${b}</g>` + R(168, 104, 48, 18, 4.5, 'l') + NB(Math.max(20, x), 104, 2); },
    asist: c => R(20, 12, 200, 116, 8, 'w2') + IMG(c, 34, 26, 26) + TX(68, 38, c.p, 'tb', 130) + R(68, 45, 76, 5, 2.5, 'l')
      + R(34, 72, 172, 8, 4, 'l') + R(34, 72, 118, 8, 4, 'hf') + R(34, 90, 112, 5, 2.5, 'l') + R(152, 104, 54, 16, 4.5, 'hl pul'),
    listo: c => R(30, 8, 180, 124, 11, 'w2') + [0, 1, 2, 3].map(i => [0, 1].map(j => (i === 1 && j === 0) ? '' : R(50 + i * 38, 22 + j * 58, 26, 26, 7, 'l')).join('')).join('')
      + R(83, 17, 36, 36, 9, 'hl pul') + IMG(c, 88, 22, 26) + TX(101, 66, c.p, 'ts', 80, 1),
    menu: c => { const it = c.b[c.b.length - 1] || ''; return DOC(28, 40, /\.zip/i.test(c.f) ? '.zip' : '.exe') + CUR(52, 70) + R(92, 18, 134, 104, 7, 'w2')
      + R(104, 30, 70, 5, 2.5, 'l') + R(104, 44, 92, 5, 2.5, 'l') + R(97, 56, 124, 17, 4.5, 'hl pul') + TX(104, 67.5, it, 't', 110) + R(104, 84, 60, 5, 2.5, 'l') + R(104, 98, 84, 5, 2.5, 'l') + R(104, 110, 50, 5, 2.5, 'l'); },
    abrir: c => IMG(c, 30, 44, 40) + CUR(58, 74) + R(92, 22, 134, 92, 7, 'w2') + R(97, 30, 124, 17, 4.5, 'hl pul') + TX(104, 41.5, c.b[0] || '', 't', 110)
      + R(104, 58, 82, 5, 2.5, 'l') + R(104, 72, 64, 5, 2.5, 'l') + R(104, 86, 96, 5, 2.5, 'l') + R(104, 100, 54, 5, 2.5, 'l'),
    arrastrar: c => R(10, 12, 220, 116, 9, 'w2') + R(10, 12, 220, 20, 9, 'w') + IMG(c, 40, 46, 44) + TX(62, 108, c.p, 'ts', 90, 1)
      + `<path class="hl pul" d="M154 54q0-5 5-5h13l5 5h22q5 0 5 5v30q0 5-5 5h-40q-5 0-5-5z"/>` + TX(179, 108, tx('apps'), 'ts', 80, 1)
      + `<path class="fl" d="M92 66q28-18 52-2"/><path class="ac" d="M139 58.5l6 6.2-8.4 1.8"/>` + CUR(72, 78),
    aviso: c => R(58, 6, 124, 128, 13, 'w2') + IMG(c, 107, 16, 26) + R(80, 50, 80, 6, 3, 'l') + R(86, 62, 68, 4, 2, 'l') + R(92, 70, 56, 4, 2, 'l')
      + BTN(72, 86, 17, c.b[0] || '', 'hl pul', 96)[1] + R(72, 108, 96, 17, 5, 'l'),
    ajustes: c => { const [w, b] = BTN(0, 0, 17, c.b[c.b.length - 1] || '', 'hl pul'), x = Math.max(104, 222 - w);
      return R(8, 10, 224, 120, 9, 'w2') + R(8, 10, 88, 120, 9, 'w') + [24, 38, 52, 80, 94, 108].map(y => R(16, y, y % 3 ? 56 : 44, 5, 2.5, 'l')).join('')
        + R(12, 62, 80, 14, 4, 'hl') + TX(16, 72, c.b[c.b.length - 2] || '', 'ts', 72) + R(106, 24, 92, 7, 3.5, 'l') + R(106, 40, 112, 4, 2, 'l') + R(106, 50, 96, 4, 2, 'l')
        + R(106, 66, 112, 4, 2, 'l') + R(106, 76, 80, 4, 2, 'l') + `<g transform="translate(${x} 100)">${b}</g>` + NB(92, 62, 1) + NB(x, 100, 2); },
    term: c => R(8, 14, 224, 112, 9, 'tw') + `<circle class="tp" cx="20" cy="25" r="2.6"/><circle class="tp" cx="29" cy="25" r="2.6"/><circle class="tp" cx="38" cy="25" r="2.6"/>`
      + R(14, 42, 212, 19, 4.5, 'hl pul') + `<text class="tt m" x="20" y="55"><tspan class="tq">$ </tspan>${esc(dec(c.code || 'tar xzf ' + c.f))}</text>`.replace('<text', ancho(dec(c.code || 'tar xzf ' + c.f), 4.85) > 186 ? '<text textLength="198" lengthAdjust="spacingAndGlyphs"' : '<text')
      + R(20, 72, 120, 4, 2, 'tl') + R(20, 82, 92, 4, 2, 'tl') + R(20, 92, 136, 4, 2, 'tl') + `<text class="tt m" x="20" y="112"><tspan class="tq">$</tspan></text>` + R(30, 104, 5, 9, 1, 'hf'),
    paquete: c => R(20, 12, 200, 116, 8, 'w2') + `<path class="w" d="M36 40l22-10 22 10v26l-22 10-22-10z"/><path class="l" d="M36 40l22 10 22-10M58 50v26"/>`
      + TX(96, 42, c.f, 'tb', 112) + R(96, 50, 80, 5, 2.5, 'l') + R(96, 60, 60, 5, 2.5, 'l') + BTN(96, 86, 18, c.b[0] || '', 'hl pul', 64)[1],
    nav: c => { const u = /^https?:/.test(dec(c.code || '')) ? c.code : 'http://localhost:8088';
      return R(8, 10, 224, 120, 9, 'w2') + R(18, 18, 204, 17, 8.5, 'hl') + TX(28, 29.5, u, 't m', 186) + IMG(c, 107, 48, 26) + R(82, 82, 76, 6, 3, 'l') + R(92, 98, 56, 16, 5, 'hf'); },
    ventana: c => R(20, 8, 200, 124, 9, 'w2') + R(20, 8, 200, 19, 9, 'w') + [31, 40, 49].map(x => `<circle class="l" cx="${x}" cy="17.5" r="2.8"/>`).join('') + TX(120, 21, c.p, 'ts', 80, 1)
      + IMG(c, 107, 35, 26) + R(72, 70, 96, 11, 3.5, 'l') + R(72, 86, 96, 11, 3.5, 'l') + R(72, 105, 96, 16, 5, 'hf pul'),
    codigo: c => R(20, 12, 200, 116, 8, 'w2') + R(34, 24, 90, 6, 3, 'l') + BTN(34, 38, 18, c.b[0] || '', 'hl pul')[1] + NB(34, 38, 1)
      + [4, 8, 2, 7, 1, 9].map((n, i) => R(34 + i * 26, 74, 21, 28, 4.5, 'w') + TX(44.5 + i * 26, 93, String(n), 'tb', 0, 1)).join(''),
    instalar: c => R(10, 12, 220, 116, 9, 'w2') + R(10, 12, 220, 20, 9, 'w') + R(54, 44, 44, 44, 11, 'hl pul') + `<path class="ac" d="M76 54v18m-7-7 7 7 7-7M66 78h20"/>`
      + TX(76, 104, c.b[0] || '', 'ts', 110, 1) + DOC(150, 44, '') + R(146, 100, 44, 5, 2.5, 'l') + CUR(92, 76) + `<path class="ac" d="M106 70a8 8 0 0 1 4 6M110 66a13 13 0 0 1 6 10"/>`,
    carpeta: c => R(10, 12, 220, 116, 9, 'w2') + R(10, 12, 58, 116, 9, 'w') + [28, 42, 56, 70].map(y => R(18, y, 40, 5, 2.5, 'l')).join('')
      + R(84, 34, 52, 60, 9, 'hl pul') + IMG(c, 95, 42, 30) + TX(110, 87, c.b[c.b.length - 1] || c.p, 'ts', 48, 1) + DOC(156, 40, '.sh') + CUR(122, 72),
    permiso: c => R(24, 12, 192, 116, 9, 'w2') + TX(38, 33, c.b[0] || tx('h_prop'), 'tb', 160) + R(38, 42, 40, 5, 2.5, 'l') + R(86, 42, 40, 5, 2.5, 'hf') + R(134, 42, 40, 5, 2.5, 'l')
      + R(30, 64, 180, 30, 6, 'hl pul') + TX(38, 82, c.b[c.b.length - 1] || '', 'ts', 128) + R(176, 72, 26, 14, 7, 'hf') + `<circle class="kn" cx="195" cy="79" r="5"/>` + R(38, 106, 110, 5, 2.5, 'l'),
  };

  const HCSS = `
.utdl-hoja{--a:var(--dl-acc,#ff6a13);--ai:var(--dl-ink,#fff);--fg:#f3f5f7;--m:color-mix(in srgb,currentColor 66%,transparent);--l:color-mix(in srgb,currentColor 14%,transparent);
  box-sizing:border-box;position:fixed;inset:0;margin:auto;width:min(880px,calc(100vw - 32px));height:fit-content;max-height:calc(100dvh - 32px);overflow:auto;overscroll-behavior:contain;padding:0;border:0;
  border-radius:var(--dl-hoja-r,24px);color:#f3f5f7;font:400 15px/1.45 var(--dl-ft,system-ui,sans-serif);text-align:left;
  background:var(--dl-hoja-fondo,linear-gradient(160deg,rgba(44,48,54,.8),rgba(22,25,29,.86) 60%,rgba(30,33,38,.84)));-webkit-backdrop-filter:blur(30px) saturate(1.7);backdrop-filter:blur(30px) saturate(1.7);
  box-shadow:inset 0 1px 0 rgba(255,255,255,.24),inset 0 0 0 1px rgba(255,255,255,.1),0 50px 120px -30px rgba(0,0,0,.8)}
.utdl-hoja.claro{--fg:#14171a;color:#14171a;background:var(--dl-hoja-fondo,linear-gradient(160deg,rgba(255,255,255,.92),rgba(246,247,249,.84) 60%,rgba(255,255,255,.88)));box-shadow:inset 0 1px 0 #fff,inset 0 0 0 1px rgba(16,19,23,.08),0 50px 120px -34px rgba(16,19,23,.5)}
.utdl-hoja::backdrop{background:rgba(6,8,10,.46);-webkit-backdrop-filter:blur(5px);backdrop-filter:blur(5px)}.utdl-hoja.claro::backdrop{background:rgba(24,28,34,.24)}
.utdl-hoja::before{content:"";position:absolute;inset:0;border-radius:inherit;pointer-events:none;padding:1px;background:linear-gradient(140deg,rgba(255,255,255,.5),transparent 32% 68%,rgba(255,255,255,.2));-webkit-mask:linear-gradient(#000 0 0) content-box,linear-gradient(#000 0 0);-webkit-mask-composite:xor;mask-composite:exclude}
.utdl-hoja *{box-sizing:border-box}.utdl-hoja h2,.utdl-hoja h3,.utdl-hoja p{max-width:none;text-transform:none;letter-spacing:normal}.utdl-hoja li{margin:0;padding:0}
.utdl-h-in{display:grid;gap:22px;padding:26px 28px 22px}
.utdl-h-cab{display:grid;grid-template-columns:auto minmax(0,1fr) auto;gap:18px;align-items:start}
.utdl-h-so{position:relative;width:54px;height:54px;filter:drop-shadow(0 10px 14px rgba(0,0,0,.35))}.utdl-h-so>svg{width:100%;height:100%;fill:currentColor}
.utdl-h-so i{position:absolute;right:-7px;bottom:-5px;width:24px;height:24px;border-radius:50%;background:var(--a);color:var(--ai);display:grid;place-items:center;overflow:hidden;box-shadow:0 6px 14px -4px color-mix(in srgb,var(--a) 80%,transparent)}
.utdl-h-so i svg{width:14px;height:14px;fill:none;stroke:currentColor;stroke-width:2.4;stroke-linecap:round;stroke-linejoin:round;animation:utdl-baja 1.5s cubic-bezier(.5,0,.3,1) .5s 3}
@keyframes utdl-baja{0%{transform:none}45%{transform:translateY(130%)}46%{transform:translateY(-130%)}100%{transform:none}}
.utdl-hoja h2{margin:2px 0 0;font-weight:700;font-size:25px;line-height:1.12;font-family:var(--dl-fd,var(--dl-ft));letter-spacing:-.02em;outline:0;text-wrap:balance}
.utdl-h-sub{margin:6px 0 0;color:var(--m);font-size:14.5px;max-width:62ch}.utdl-h-sub a{color:inherit;font-weight:600;text-decoration:underline;text-decoration-color:var(--a);text-underline-offset:3px;text-decoration-thickness:1.5px;white-space:nowrap}
.utdl-h-x{width:38px;height:38px;border-radius:50%;border:0;display:grid;place-items:center;cursor:pointer;color:inherit;background:var(--l);transition:background .2s}.utdl-h-x:hover{background:color-mix(in srgb,currentColor 22%,transparent)}
.utdl-h-x svg{width:16px;height:16px;fill:none;stroke:currentColor;stroke-width:2;stroke-linecap:round}
.utdl-hoja :focus-visible{outline:2px solid var(--a);outline-offset:2px}
.utdl-h-pasos h3{margin:0;font-weight:600;font-size:15.5px;line-height:1.3;font-family:inherit}.utdl-h-pasos>p{margin:4px 0 0;color:var(--m);font-size:13.5px}
.utdl-h-pasos ol{list-style:none;margin:14px 0 0;padding:0;display:grid;grid-template-columns:repeat(var(--np,3),minmax(0,1fr));gap:16px}
.utdl-h-pasos li{display:grid;grid-template-rows:auto 1fr;gap:12px;min-width:0}
.utdl-h-pasos figure{margin:0;border-radius:min(var(--dl-r,14px),16px);background:color-mix(in srgb,currentColor 4%,transparent);box-shadow:inset 0 0 0 1px var(--l);padding:6px}
.utdl-h-pasos figure svg{display:block;width:100%;height:auto;font-family:inherit}
.utdl-h-pasos li>div{display:grid;grid-template-columns:24px minmax(0,1fr);gap:10px;font-size:14px;color:var(--m)}
.utdl-h-pasos li>div>span{width:24px;height:24px;border-radius:50%;display:grid;place-items:center;font-weight:700;font-size:12.5px;line-height:1;background:color-mix(in srgb,var(--a) 18%,transparent);color:inherit;box-shadow:inset 0 0 0 1.5px var(--a)}
.utdl-h-pasos b{color:var(--fg);font-weight:600}
.utdl-hoja code{font:500 12.5px ui-monospace,"SF Mono",Menlo,Consolas,monospace;background:var(--l);padding:1px 6px;border-radius:6px;overflow-wrap:anywhere}
.utdl-h-conf{display:flex;flex-wrap:wrap;align-items:center;gap:8px 22px;border-top:1px solid var(--l);padding-top:14px;font-size:13.5px;color:var(--m)}
.utdl-h-sha{display:flex;flex-wrap:wrap;align-items:center;gap:6px 10px}.utdl-h-sha[hidden]{display:none}.utdl-h-sha>code{letter-spacing:.02em}
.utdl-h-sha button{border:0;cursor:pointer;font-weight:600;font-size:13px;line-height:1;font-family:inherit;color:inherit;background:var(--l);padding:7px 11px;border-radius:999px}.utdl-h-sha button:hover{background:color-mix(in srgb,currentColor 22%,transparent)}
.utdl-h-sha small{flex-basis:100%;font-size:12.5px}
.utdl-hoja svg .w{fill:color-mix(in srgb,currentColor 5%,transparent);stroke:color-mix(in srgb,currentColor 18%,transparent)}
.utdl-hoja svg .w2{fill:color-mix(in srgb,currentColor 9%,transparent);stroke:color-mix(in srgb,currentColor 22%,transparent)}
.utdl-hoja svg .l{fill:color-mix(in srgb,currentColor 17%,transparent);stroke:none}.utdl-hoja svg path.l{fill:none;stroke:color-mix(in srgb,currentColor 25%,transparent)}
.utdl-hoja svg .hl{fill:color-mix(in srgb,var(--a) 17%,transparent);stroke:var(--a);stroke-width:1.5}.utdl-hoja svg .hf{fill:var(--a);stroke:none}
.utdl-hoja svg .ac,.utdl-hoja svg .fl{fill:none;stroke:var(--a);stroke-width:2;stroke-linecap:round;stroke-linejoin:round}.utdl-hoja svg .fl{stroke-dasharray:4 4}
.utdl-hoja svg text{fill:currentColor;font-size:8.2px;font-weight:600}.utdl-hoja svg .tb{font-size:9.6px;font-weight:700}.utdl-hoja svg .ts{font-size:7.6px}.utdl-hoja svg .tm{fill:var(--m);font-weight:500}
.utdl-hoja svg .u{text-decoration:underline}.utdl-hoja svg .m{font-family:ui-monospace,"SF Mono",Menlo,Consolas,monospace;font-weight:500}
.utdl-hoja svg .cur{fill:#fff;stroke:#15181b;stroke-width:1.1;stroke-linejoin:round}.utdl-hoja svg .kn{fill:#fff}
.utdl-hoja svg .nb{fill:var(--a)}.utdl-hoja svg .nbt{fill:var(--ai);font-size:8px;font-weight:700}
.utdl-hoja svg .tw{fill:#101316;stroke:rgba(255,255,255,.12)}.utdl-hoja svg .tp{fill:rgba(255,255,255,.22)}.utdl-hoja svg .tt{fill:#e8ebee}.utdl-hoja svg .tq{fill:var(--a)}.utdl-hoja svg .tl{fill:rgba(255,255,255,.14)}
.utdl-hoja svg .pul{animation:utdl-pul 1.4s ease-in-out calc(.55s + var(--i,0) * .45s) 2}
@keyframes utdl-pul{50%{stroke-width:4.5;stroke-opacity:.45}}
@media (max-width:640px){.utdl-hoja{width:calc(100vw - 20px);max-height:calc(100dvh - 20px)}.utdl-h-in{padding:20px 18px 18px;gap:18px}.utdl-h-cab{gap:14px}.utdl-h-so{width:42px;height:42px}.utdl-hoja h2{font-size:21px}
  .utdl-h-pasos ol{grid-template-columns:1fr;gap:20px}.utdl-h-pasos figure{max-width:320px}}
@media (prefers-reduced-motion:reduce){.utdl-hoja svg .pul,.utdl-h-so i svg{animation:none}}
`;

  const CMD = { win: 'certutil -hashfile {f} SHA256', mac: 'shasum -a 256 {f}', linux: 'sha256sum {f}' };
  const API = GH.replace('https://github.com/', 'https://api.github.com/repos/').replace(/download\/$/, 'tags/'), PEDIDO = {};
  // la huella y la fecha de un archivo: del catálogo, del sha256.txt del sitio o de lo que calcula GitHub para la release (nunca inventada)
  function huella(p, a) {
    const f = nombreArchivo(a.url), q = (u, j) => PEDIDO[u] || (PEDIDO[u] = fetch(u, { cache: 'no-store' }).then(r => r.ok ? (j ? r.json() : r.text()) : null).catch(() => null));
    if (a.sha256) return Promise.resolve({ sha: a.sha256 });
    if (p.sumas) return q(p.sumas).then(t => { const m = (t || '').split('\n').map(l => l.trim().split(/\s+\*?/)).find(x => x[1] === f); return { sha: m && m[0] }; });
    if (!a.url.indexOf(GH)) return q(API + a.url.slice(GH.length).split('/')[0], 1).then(j => { const x = j && (j.assets || []).find(s => s.name === f);
      return x ? { sha: String(x.digest || '').replace(/^sha256:/, ''), fecha: String(x.updated_at || '').slice(0, 10) } : {}; });
    return Promise.resolve({});
  }
  const fecha = d => { try { return new Date(d + 'T12:00:00').toLocaleDateString(idioma() === 'en' ? 'en-US' : idioma() === 'pt' ? 'pt-BR' : 'es-UY', { day: 'numeric', month: 'long', year: 'numeric' }); } catch (e) { return d; } };
  const QUIETO = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
  let HOJA = null, DESDE = null;

  function despues(b, p, a, link) {
    if (!document.getElementById('dl-css-hoja')) { const st = document.createElement('style'); st.id = 'dl-css-hoja'; st.textContent = HCSS; document.head.appendChild(st); }
    if (!HOJA) { HOJA = document.createElement('dialog'); HOJA.className = 'utdl-hoja'; HOJA.setAttribute('data-noi18n', ''); HOJA.setAttribute('aria-labelledby', 'utdl-h-t'); document.body.appendChild(HOJA);
      HOJA.addEventListener('cancel', e => { e.preventDefault(); cerrar(); });
      HOJA.addEventListener('click', e => { const r = HOJA.getBoundingClientRect();
        if (e.target === HOJA && (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom)) cerrar();
        else if (e.target.closest('.utdl-h-x')) cerrar();
        else if (e.target.closest('[data-h-copiar]')) { const t = e.target.closest('[data-h-copiar]'), s = t.dataset.hCopiar;
          (navigator.clipboard ? navigator.clipboard.writeText(s) : Promise.reject()).then(() => { t.textContent = tx('h_copiada'); setTimeout(() => { t.textContent = tx('h_copiar'); }, 2200); }, () => window.prompt(tx('h_sha'), s)); } }); }
    if (HOJA.open) HOJA.close(); HOJA.getAnimations({ subtree: true }).forEach(x => x.cancel());
    const so = a.so, f = nombreArchivo(a.url), k0 = clave(p, a), k = k0 === 'p_linux_tgz' ? 'h_linux_tgz' : k0, L = (k && tx(k)) || [], ils = IL[k] || [];
    const cs = getComputedStyle(b), claro = (m => m && (+m[0] * .3 + +m[1] * .59 + +m[2] * .11) < 128)(cs.color.match(/[\d.]+/g));
    HOJA.classList.toggle('claro', !!claro); HOJA.dataset.programa = b.dataset.descargas; HOJA.dataset.so = so;
    HOJA.style.cssText = ['--dl-acc', '--dl-ink', '--dl-r', '--dl-fd', '--dl-hoja-r', '--dl-hoja-fondo'].map(v => { const x = cs.getPropertyValue(v).trim(); return x ? `${v}:${x}` : ''; }).filter(Boolean)
      .concat(`--dl-ft:${cs.getPropertyValue('--dl-ft').trim() || cs.fontFamily}`).join(';');
    const ctx = { p: p.nombre, f, mb: a.mb ? tx('mb', { n: num(a.mb) }) : '', icono: p.icono };
    const li = L.map((t, i) => { t = fill(t, { p: esc(p.nombre), f: esc(f) }); const B = [...t.matchAll(/<b>(.*?)<\/b>/g)].map(m => m[1]), C = (t.match(/<code>(.*?)<\/code>/) || [])[1];
      const d = DIB[ils[i]]; return `<li style="--i:${i}">${d ? `<figure aria-hidden="true"><svg viewBox="0 0 240 140">${d(Object.assign({ b: B, code: C }, ctx))}</svg></figure>` : ''}<div><span>${i + 1}</span><p style="margin:0">${t}</p></div></li>`; }).join('');
    HOJA.innerHTML = `<div class="utdl-h-in"><div class="utdl-h-cab"><span class="utdl-h-so">${SVG[PSO[so] ? PSO[so][1] : 'bajar']}<i>${SVG.bajar}</i></span>`
      + `<div role="status" aria-live="polite"><h2 id="utdl-h-t" tabindex="-1"></h2><p class="utdl-h-sub"></p></div><button type="button" class="utdl-h-x" aria-label="${esc(tx('cerrar'))}"><svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18"/></svg></button></div>`
      + (li ? `<div class="utdl-h-pasos"><h3>${esc(tx('pasos'))}</h3>${so !== 'linux' ? `<p>${esc(tx('firma'))}</p>` : ''}<ol style="--np:${Math.min(L.length, 3)}">${li}</ol></div>` : '')
      + `<div class="utdl-h-conf"><span class="utdl-h-ver"></span><span class="utdl-h-sha" hidden></span></div></div>`;
    const ver = HOJA.querySelector('.utdl-h-ver'), pon = d => { ver.textContent = d ? tx('h_verF', { v: p.version, d: fecha(d) }) : tx('h_ver', { v: p.version }); };
    pon(a.fecha || p.fecha);
    huella(p, a).then(h => { if (HOJA.dataset.url !== a.url) return; if (h.fecha && !a.fecha && !p.verJson) pon(h.fecha);
      if (/^[a-f0-9]{64}$/i.test(h.sha || '')) { const s = HOJA.querySelector('.utdl-h-sha'); s.hidden = false;
        s.innerHTML = `${esc(tx('h_sha'))} <code title="${esc(h.sha)}">${h.sha.slice(0, 10)}…${h.sha.slice(-10)}</code><button type="button" data-h-copiar="${esc(h.sha)}">${esc(tx('h_copiar'))}</button><small>${esc(tx('h_comp'))} <code>${esc(fill(CMD[so] || CMD.linux, { f }))}</code></small>`; } });
    HOJA.dataset.url = a.url;
    DESDE = { b, so, url: a.url, link };
    HOJA.showModal();
    // el texto del aviso entra recién con la hoja abierta, así el lector de pantalla lo anuncia
    requestAnimationFrame(() => { HOJA.querySelector('h2').textContent = tx('h_baja', { p: p.nombre });
      HOJA.querySelector('.utdl-h-sub').innerHTML = `${esc(f)}${ctx.mb ? ', ' + esc(ctx.mb) : ''}. ${esc(tx('h_donde'))} ${esc(tx('h_no'))} <a ${enlace(a)}>${esc(tx('h_otra'))}</a>`; });
    HOJA.querySelector('h2').focus({ preventScroll: true });
    abrirDesde(origen());
  }
  // de dónde sale (y a dónde vuelve): la placa de ese sistema, o el enlace tocado; si la página volvió a pintar el bloque, se busca de nuevo
  function origen() { if (!DESDE) return null; const { b, so, url, link } = DESDE;
    const el = (link && link.isConnected && (link.closest('.utdl-placa') || link)) || b.querySelector(`.utdl-placa[data-so="${so}"]`) || [...b.querySelectorAll('a[href]')].find(x => x.getAttribute('href') === url);
    const r = el && el.getBoundingClientRect(); return r && r.width && r.bottom > 0 && r.top < innerHeight ? r : null; }
  function morfo(r0, ida) { const r1 = HOJA.getBoundingClientRect(), t = `translate(${r0.left - r1.left}px,${r0.top - r1.top}px) scale(${r0.width / r1.width},${r0.height / r1.height})`;
    return [{ transformOrigin: '0 0', transform: ida ? t : 'none', opacity: ida ? .5 : 1 }, { transformOrigin: '0 0', transform: ida ? 'none' : t, opacity: ida ? 1 : .3 }]; }
  function abrirDesde(r0) { const inn = HOJA.firstElementChild;
    if (!HOJA.animate) return;
    if (QUIETO() || !r0) { HOJA.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 180 }); return; }
    HOJA.animate(morfo(r0, 1), { duration: 560, easing: 'cubic-bezier(.2,.9,.22,1)' });
    inn.animate([{ opacity: 0, transform: 'translateY(8px)' }, { opacity: 0, offset: .4 }, { opacity: 1, transform: 'none' }], { duration: 620, easing: 'ease-out' });
    try { HOJA.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 400, pseudoElement: '::backdrop' }); } catch (e) {} }
  function cerrar() { if (!HOJA || !HOJA.open || HOJA.dataset.cierra) return; const r0 = origen(), fin = () => { delete HOJA.dataset.cierra; HOJA.close(); HOJA.getAnimations({ subtree: true }).forEach(x => x.cancel());
      const v = DESDE && DESDE.b.querySelector(`.utdl-placa[data-so="${DESDE.so}"] .utdl-acc a`) || (DESDE && DESDE.link && DESDE.link.isConnected && DESDE.link); if (v) v.focus({ preventScroll: true }); };
    if (!HOJA.animate || QUIETO() || !r0) { fin(); return; }
    HOJA.dataset.cierra = '1'; HOJA.firstElementChild.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 140, fill: 'forwards' });
    try { HOJA.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 380, pseudoElement: '::backdrop', fill: 'forwards' }); } catch (e) {}
    HOJA.animate(morfo(r0, 0), { duration: 380, delay: 90, easing: 'cubic-bezier(.4,0,.2,1)' }).finished.then(fin, fin); }

  function repintar() { document.querySelectorAll('[data-descargas]').forEach(el => pintar(el)); }
  // la versión publicada de los programas que viven en el sitio (Ondi Scanner, el integrador): la lee de su version.json
  function versiones() {
    Object.keys(CAT).forEach(k => { const p = CAT[k]; if (!p.verJson || !document.querySelector(`[data-descargas="${k}"]`)) return;
      fetch(p.verJson, { cache: 'no-store' }).then(r => r.ok ? r.json() : null).then(v => { if (v && v.fecha) p.fecha = v.fecha; if (v && v.version && v.version !== p.version) { p.version = v.version; repintar(); } }).catch(() => {});
      // el tamaño de lo que vive en este sitio se pregunta al servidor (si alguien vuelve a armar el programa, el número no queda viejo)
      p.archivos.forEach(a => { if (!a.url || a.url.charAt(0) !== '/') return;
        fetch(a.url, { method: 'HEAD', cache: 'no-store' }).then(r => { const n = r.ok && +r.headers.get('content-length'); if (n > 1e5) { const mb = Math.round(n / 1e5) / 10; if (mb !== a.mb) { a.mb = mb; repintar(); } } }).catch(() => {}); }); });
  }
  function iniciar() {
    if (!document.getElementById('dl-css')) { const st = document.createElement('style'); st.id = 'dl-css'; st.textContent = CSS; document.head.appendChild(st); }
    repintar(); versiones();
    // claro u oscuro: cuando la página cambia de tema (atributo o clase en <html>/<body>, o el del sistema)
    if (document.querySelector('[data-placas]')) { const mo = new MutationObserver(() => { tono(); setTimeout(tono, 450); });
      [document.documentElement, document.body].forEach(n => n && mo.observe(n, { attributes: true, attributeFilter: ['class', 'data-tema', 'data-theme', 'data-mode', 'style'] }));
      matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => setTimeout(tono, 50)); }
  }
  window.utDescargas = { catalogo: CAT, detectar, pintar, repintar, tono };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', iniciar); else iniciar();
  // si la persona cambia el idioma en el pie, idiomas.js recarga la página: no hace falta escuchar nada más
})();

// Al día (29/12, Christian vio la 0.6.1 en una pestaña abierta de antes con la 0.7.0 ya publicada): al volver a una pestaña que quedó un rato atrás,
// si la página publicada pide otra versión de este archivo, se recarga sola. No lo hace con algo a medio escribir ni con la hoja de la descarga abierta.
(() => {
  const V = /descargas\.js\?v=(\d+)/, esta = (V.exec((document.currentScript || {}).src || '') || [])[1]; if (!esta) return;
  let fue = 0;
  const ocupada = () => document.querySelector('dialog[open]') || [...document.querySelectorAll('input:not([type=radio]):not([type=checkbox]),textarea')].some(i => i.offsetParent && i.value !== i.defaultValue);
  const mirar = async () => {
    try {
      const hay = (V.exec(await (await fetch(location.pathname, { cache: 'no-store' })).text()) || [])[1];
      if (!hay || hay === esta || ocupada() || sessionStorage.getItem('utdl.aldia') === hay) return;
      sessionStorage.setItem('utdl.aldia', hay); location.reload();   // una vez por versión: nunca da vueltas
    } catch (e) { /* sin red o sin guardado: queda como está */ }
  };
  document.addEventListener('visibilitychange', () => { if (document.hidden) fue = Date.now(); else if (fue && Date.now() - fue > 60000) mirar(); });
  addEventListener('pageshow', e => { if (e.persisted) mirar(); });
})();
