// Ondi Scanner para Mac: la ventana propia de la app (la misma para sus puertas, Ondi Cámaras y Ondi Wifi: el nombre
// sale de la app y el motor abre la herramienta según ese nombre, ver puerta() en src/main.go).
// Arranca el motor (ondi-motor, el mismo programa de Windows, en modo «--ventana»), muestra su pantalla
// en una ventana nativa y le lee el wifi con CoreWLAN cuando el motor lo pide (mapa de calor caminando).
// También: «Guardar como» para lo que se baja, el selector de archivos, avisos de la página y el informe en otra ventana
// con «Guardar como PDF o imprimir».

import Cocoa
import WebKit
import CoreWLAN
import CoreLocation

final class Delegado: NSObject, NSApplicationDelegate, NSWindowDelegate, WKNavigationDelegate, WKUIDelegate, WKScriptMessageHandler, CLLocationManagerDelegate {
    let nombre = Bundle.main.object(forInfoDictionaryKey: "CFBundleName") as? String ?? "Ondi Scanner"
    var ventana: NSWindow!
    var web: WKWebView!
    var otras: [NSWindow] = []          // las ventanas del informe
    var titulos: [NSKeyValueObservation] = []
    var cerrando = false
    let motor = Process()
    let entrada = Pipe()
    let salida = Pipe()
    var resto = Data()
    var urlMotor: URL?
    var ubicacion: CLLocationManager?
    let colaWifi = DispatchQueue(label: "uy.unitytech.ondiscanner.wifi")

    func applicationDidFinishLaunching(_ aviso: Notification) {
        armarMenu()
        if instalar() { return }
        armarVentana()
        arrancarMotor()
        NSApp.activate(ignoringOtherApps: true)
    }

    // ---------- instalar ----------
    // Abierta desde Descargas, ofrece pasar sola a Aplicaciones (como hacen muchas apps de Mac) y sigue desde ahí. Si en
    // Aplicaciones ya hay una igual o más nueva, abre esa: así nadie vuelve a una versión vieja por abrir una copia vieja.
    // «--instalar» lo hace sin preguntar y «--sin-instalar» no lo ofrece (los usan las pruebas).
    func instalar() -> Bool {
        let fm = FileManager.default, args = CommandLine.arguments, yo = Bundle.main.bundleURL
        let casa = fm.homeDirectoryForCurrentUser.appendingPathComponent("Applications")
        let general = URL(fileURLWithPath: "/Applications")
        if args.contains("--sin-instalar") || [general, casa].contains(where: { yo.path.hasPrefix($0.path + "/") }) { return false }
        func version(_ u: URL) -> String? { NSDictionary(contentsOf: u.appendingPathComponent("Contents/Info.plist"))?["CFBundleShortVersionString"] as? String }
        let carpeta = fm.isWritableFile(atPath: general.path) ? general : casa, destino = carpeta.appendingPathComponent(nombre + ".app")
        let mia = version(yo) ?? "0", puesta = version(destino)
        if let p = puesta, p.compare(mia, options: .numeric) != .orderedAscending {
            let andando = NSRunningApplication.runningApplications(withBundleIdentifier: Bundle.main.bundleIdentifier ?? "").contains { $0.bundleURL?.standardizedFileURL.path == destino.standardizedFileURL.path }
            return pasarA(destino, otra: !andando)
        }
        let i = ["en", "pt"].firstIndex(of: String((Locale.preferredLanguages.first ?? "es").prefix(2))).map { $0 + 1 } ?? 0
        if !args.contains("--instalar") {
            if UserDefaults.standard.bool(forKey: "sinInstalar") && puesta == nil { return false }
            let a = NSAlert()
            a.messageText = [puesta == nil ? "¿Instalar \(nombre) en esta Mac?" : "¿Actualizar \(nombre) a la \(mia)?",
                             puesta == nil ? "Install \(nombre) on this Mac?" : "Update \(nombre) to \(mia)?",
                             puesta == nil ? "Instalar o \(nombre) neste Mac?" : "Atualizar o \(nombre) para a \(mia)?"][i]
            a.informativeText = ["Queda en Aplicaciones y se abre desde ahí.", "It goes to Applications and opens from there.", "Fica em Aplicativos e abre de lá."][i]
            a.addButton(withTitle: [puesta == nil ? "Instalar" : "Actualizar", puesta == nil ? "Install" : "Update", puesta == nil ? "Instalar" : "Atualizar"][i])
            a.addButton(withTitle: ["Ahora no", "Not now", "Agora não"][i])
            NSApp.activate(ignoringOtherApps: true)
            if a.runModal() != .alertFirstButtonReturn {
                UserDefaults.standard.set(true, forKey: "sinInstalar")
                return false
            }
        }
        do { // primero la copia entera al lado; recién después sale la de antes, a la Papelera
            try fm.createDirectory(at: carpeta, withIntermediateDirectories: true)
            let nueva = carpeta.appendingPathComponent(".\(nombre)-\(ProcessInfo.processInfo.processIdentifier).app")
            defer { try? fm.removeItem(at: nueva) }
            try fm.copyItem(at: yo, to: nueva)
            // bajada del navegador, trae la marca de «descargada»: la persona ya la aprobó al abrirla, así que la copia va sin ella (si no, la Mac preguntaría dos veces)
            for u in [nueva] + (fm.enumerator(at: nueva, includingPropertiesForKeys: nil)?.compactMap { $0 as? URL } ?? []) { removexattr(u.path, "com.apple.quarantine", XATTR_NOFOLLOW) }
            if puesta != nil || fm.fileExists(atPath: destino.path) { try fm.trashItem(at: destino, resultingItemURL: nil) }
            try fm.moveItem(at: nueva, to: destino)
        } catch {
            let a = NSAlert(error: error)
            a.runModal()
            return false // no se pudo instalar: se usa desde donde está
        }
        return pasarA(destino, otra: true) // si la de antes está abierta, el motor nuevo le toma el lugar (src/relevo.go)
    }

    // abre la de Aplicaciones y cierra esta; si la Mac no la deja abrir, sigue esta
    func pasarA(_ u: URL, otra: Bool) -> Bool {
        let c = NSWorkspace.OpenConfiguration()
        c.createsNewApplicationInstance = otra
        NSWorkspace.shared.openApplication(at: u, configuration: c) { _, mal in DispatchQueue.main.async {
            if mal == nil { NSApp.terminate(nil); return }
            self.armarVentana(); self.arrancarMotor(); NSApp.activate(ignoringOtherApps: true)
        } }
        return true
    }

    // cerrar la ventana cierra el programa, salvo que Ondi web o el celular lo estén usando (lo decide el motor):
    // ahí queda en el Dock sin ventana, y con un clic en el Dock vuelve
    func applicationShouldTerminateAfterLastWindowClosed(_ app: NSApplication) -> Bool { false }

    func windowShouldClose(_ w: NSWindow) -> Bool {
        guard w == ventana else { return true }
        guard motor.isRunning else { NSApp.terminate(nil); return false }
        cerrando = true
        escribirAlMotor("CERRAR\n")
        DispatchQueue.main.asyncAfter(deadline: .now() + 2) { [weak self] in
            if self?.cerrando == true { NSApp.terminate(nil) }
        }
        return false
    }

    func applicationShouldHandleReopen(_ app: NSApplication, hasVisibleWindows: Bool) -> Bool {
        guard ventana != nil else { return false }
        if !ventana.isVisible {
            ventana.makeKeyAndOrderFront(nil)
            escribirAlMotor("ABIERTA\n")
        }
        return true
    }

    func applicationWillTerminate(_ aviso: Notification) {
        if motor.isRunning { motor.terminate() }
    }

    // ---------- menú ----------
    func armarMenu() {
        let barra = NSMenu()
        func menu(_ titulo: String, _ items: [NSMenuItem]) {
            let it = NSMenuItem()
            let m = NSMenu(title: titulo)
            items.forEach { m.addItem($0) }
            it.submenu = m
            barra.addItem(it)
        }
        func item(_ t: String, _ a: Selector?, _ k: String, _ destino: AnyObject? = nil) -> NSMenuItem {
            let i = NSMenuItem(title: t, action: a, keyEquivalent: k)
            if let d = destino { i.target = d }
            return i
        }
        let ocultarOtras = item("Ocultar otros", #selector(NSApplication.hideOtherApplications(_:)), "h")
        ocultarOtras.keyEquivalentModifierMask = [.command, .option]
        menu(nombre, [
            item("Acerca de \(nombre)", #selector(NSApplication.orderFrontStandardAboutPanel(_:)), ""),
            .separator(),
            item("Ocultar \(nombre)", #selector(NSApplication.hide(_:)), "h"),
            ocultarOtras,
            .separator(),
            item("Salir de \(nombre)", #selector(NSApplication.terminate(_:)), "q"),
        ])
        let rehacer = item("Rehacer", Selector(("redo:")), "z")
        rehacer.keyEquivalentModifierMask = [.command, .shift]
        menu("Edición", [
            item("Deshacer", Selector(("undo:")), "z"),
            rehacer,
            .separator(),
            item("Cortar", #selector(NSText.cut(_:)), "x"),
            item("Copiar", #selector(NSText.copy(_:)), "c"),
            item("Pegar", #selector(NSText.paste(_:)), "v"),
            item("Seleccionar todo", #selector(NSText.selectAll(_:)), "a"),
        ])
        menu("Visualización", [
            item("Volver a cargar", #selector(recargar), "r", self),
        ])
        menu("Ventana", [
            item("Minimizar", #selector(NSWindow.performMiniaturize(_:)), "m"),
            item("Cerrar", #selector(NSWindow.performClose(_:)), "w"),
        ])
        NSApp.mainMenu = barra
    }

    @objc func recargar() {
        if let u = urlMotor { web.load(URLRequest(url: u)) }
    }

    // ---------- ventana ----------
    // la página y lo que necesita de la app: «ondi» (copiar, guardar, imprimir) y window.print() → imprimir de la Mac
    func nuevaWeb() -> WKWebView {
        let conf = WKWebViewConfiguration()
        conf.userContentController.add(self, name: "ondi")
        conf.userContentController.addUserScript(WKUserScript(
            source: "window.print = () => window.webkit.messageHandlers.ondi.postMessage({ imprimir: true });",
            injectionTime: .atDocumentStart, forMainFrameOnly: true))
        let w = WKWebView(frame: NSRect(x: 0, y: 0, width: 1180, height: 760), configuration: conf)
        w.navigationDelegate = self
        w.uiDelegate = self
        return w
    }

    func nuevaVentana(_ w: WKWebView, _ titulo: String, _ guardar: String) -> NSWindow {
        let v = NSWindow(contentRect: NSRect(x: 0, y: 0, width: 1180, height: 760),
                         styleMask: [.titled, .closable, .miniaturizable, .resizable],
                         backing: .buffered, defer: false)
        v.title = titulo
        v.minSize = NSSize(width: 720, height: 480)
        v.contentView = w
        v.delegate = self
        v.center()
        v.setFrameAutosaveName(guardar)
        v.isReleasedWhenClosed = false
        v.makeKeyAndOrderFront(nil)
        return v
    }

    func armarVentana() {
        web = nuevaWeb()
        ventana = nuevaVentana(web, nombre, nombre)
        web.loadHTMLString(Delegado.espera.replacingOccurrences(of: "Ondi Scanner", with: nombre), baseURL: nil)
    }

    // el informe: otra ventana, con el título de la página
    func abrirOtra(_ u: URL) {
        let w = nuevaWeb()
        let v = nuevaVentana(w, nombre, nombre + " · informe")
        titulos.append(w.observe(\.title) { [weak v] w, _ in
            if let t = w.title, !t.isEmpty { v?.title = t }
        })
        otras.append(v)
        w.load(URLRequest(url: u))
    }

    // la ventana donde va un diálogo (la de esa página, o la principal)
    func hoja(_ w: WKWebView?) -> NSWindow { w?.window ?? ventana }

    func windowWillClose(_ aviso: Notification) {
        if let v = aviso.object as? NSWindow, v != ventana { otras.removeAll { $0 == v } }
    }

    static let espera = """
    <!doctype html><meta charset="utf-8"><style>
    :root{color-scheme:light dark;background:#eef1f4;color:#5a6573}
    @media (prefers-color-scheme:dark){:root{background:#101419;color:#93a0ae}}
    body{margin:0;height:100vh;display:grid;place-content:center;font:14px -apple-system,system-ui,sans-serif}
    </style><body>Arrancando Ondi Scanner…</body>
    """

    func mostrarError(_ texto: String) {
        let a = NSAlert()
        a.messageText = "\(nombre) no pudo arrancar"
        a.informativeText = texto
        a.runModal()
        NSApp.terminate(nil)
    }

    // ---------- el motor ----------
    func arrancarMotor() {
        guard let ruta = Bundle.main.url(forAuxiliaryExecutable: "ondi-motor") else {
            mostrarError("Falta una parte del programa. Bajalo de nuevo desde unitytech.uy/ondi/scanner.")
            return
        }
        motor.executableURL = ruta
        motor.arguments = ["--ventana"]
        motor.standardInput = entrada
        motor.standardOutput = salida
        motor.standardError = FileHandle.nullDevice
        motor.terminationHandler = { _ in
            DispatchQueue.main.async { NSApp.terminate(nil) }
        }
        salida.fileHandleForReading.readabilityHandler = { [weak self] h in
            let d = h.availableData
            if d.isEmpty {
                h.readabilityHandler = nil
                return
            }
            DispatchQueue.main.async { self?.recibir(d) }
        }
        do {
            try motor.run()
        } catch {
            mostrarError(error.localizedDescription)
        }
    }

    func recibir(_ d: Data) {
        resto.append(d)
        while let i = resto.firstIndex(of: 0x0A) {
            let linea = String(decoding: resto[resto.startIndex..<i], as: UTF8.self)
            resto.removeSubrange(resto.startIndex...i)
            if linea.hasPrefix("URL ") {
                let texto = String(linea.dropFirst(4)).trimmingCharacters(in: .whitespaces)
                if let u = URL(string: texto) {
                    urlMotor = u
                    web.load(URLRequest(url: u))
                }
            } else if linea == "WIFI" {
                pedirWifi()
            } else if linea == "SEGUIR" { // Ondi web o el celular lo usan: queda en el Dock sin ventana
                cerrando = false
                ventana.orderOut(nil)
            } else if linea.hasPrefix("VENTANA "), let u = URL(string: String(linea.dropFirst(8))) {
                abrirOtra(u)
            }
        }
    }

    nonisolated func escribirAlMotor(_ s: String) {
        guard let d = s.data(using: .utf8) else { return }
        do {
            try entrada.fileHandleForWriting.write(contentsOf: d)
        } catch {}
    }

    // ---------- wifi (CoreWLAN) ----------
    // La Mac solo muestra el nombre y la MAC de las redes a las apps con permiso de Localización.
    func pedirWifi() {
        if ubicacion == nil {
            let u = CLLocationManager()
            u.delegate = self
            ubicacion = u
            if u.authorizationStatus == .notDetermined {
                u.requestWhenInUseAuthorization()
            }
        }
        let estado = ubicacion?.authorizationStatus.rawValue ?? 0
        let permitido = estado == 3 || estado == 4 // autorizada siempre / al usarla
        colaWifi.async { [weak self] in
            guard let self = self else { return }
            let json = self.lecturaWifi(permitido: permitido)
            self.escribirAlMotor("WIFI " + json + "\n")
        }
    }

    nonisolated func locationManagerDidChangeAuthorization(_ manager: CLLocationManager) {}

    nonisolated func banda(_ b: CWChannelBand?) -> String {
        guard let b = b else { return "" }
        switch b.rawValue {
        case 1: return "2.4"
        case 2: return "5"
        case 3: return "6"
        default: return ""
        }
    }

    // ancho del canal en MHz (CWChannelWidth: 1 = 20, 2 = 40, 3 = 80, 4 = 160)
    nonisolated func ancho(_ w: CWChannelWidth?) -> Int {
        guard let w = w else { return 0 }
        switch w.rawValue {
        case 1: return 20
        case 2: return 40
        case 3: return 80
        case 4: return 160
        default: return 0
        }
    }

    // generación de wifi de la conexión (CWPHYMode: 4 = n, 5 = ac, 6 = ax, 7 = be)
    nonisolated func generacion(_ m: CWPHYMode) -> Int {
        let v = m.rawValue
        return v >= 4 && v <= 7 ? v : 0
    }

    // Una lectura: la red conectada (señal, ruido y velocidad del enlace al momento) y un escaneo de todas las
    // redes, también las ocultas, con canal, ancho y los elementos del beacon en base64 (el motor saca de ahí la
    // generación de wifi, la carga del canal y los clientes; ver wifi_ies.go).
    // «edad»: hace cuántos ms se oyó cada red. El escaneo recorre los canales durante un rato: se toma la mitad.
    nonisolated func lecturaWifi(permitido: Bool) -> String {
        var redes: [[String: Any]] = []
        var actual: [String: Any]? = nil
        var adaptador = ""
        if let i = CWWiFiClient.shared().interface() {
            adaptador = i.interfaceName ?? ""
            let t0 = Date()
            var lista: Set<CWNetwork>? = try? i.scanForNetworks(withName: nil, includeHidden: true)
            var edad = Int(Date().timeIntervalSince(t0) * 500)
            if lista == nil {
                // la Mac estaba ocupada (otro escaneo en curso): lo último que escaneó, que puede tener unos segundos
                lista = i.cachedScanResults()
                edad = 3000
            }
            if let ch = i.wlanChannel(), i.rssiValue() != 0 {
                var a: [String: Any] = [
                    "ssid": i.ssid() ?? "",
                    "bssid": (i.bssid() ?? "").uppercased(),
                    "rssi": i.rssiValue(),
                    "canal": ch.channelNumber,
                    "banda": banda(ch.channelBand),
                    "edad": 0,
                ]
                let w = ancho(ch.channelWidth)
                if w > 0 { a["ancho"] = w }
                if i.noiseMeasurement() != 0 { a["ruido"] = i.noiseMeasurement() }
                let tasa = Int(i.transmitRate().rounded())
                if tasa > 0 { a["tasa"] = tasa }
                let g = generacion(i.activePHYMode())
                if g > 0 { a["gen"] = g }
                actual = a
            }
            for n in lista ?? [] {
                var x: [String: Any] = [
                    "ssid": n.ssid ?? "",
                    "bssid": (n.bssid ?? "").uppercased(),
                    "rssi": n.rssiValue,
                    "canal": n.wlanChannel?.channelNumber ?? 0,
                    "banda": banda(n.wlanChannel?.channelBand),
                    "edad": edad,
                ]
                let w = ancho(n.wlanChannel?.channelWidth)
                if w > 0 { x["ancho"] = w }
                if n.noiseMeasurement != 0 { x["ruido"] = n.noiseMeasurement }
                if let ie = n.informationElementData, !ie.isEmpty { x["ies"] = ie.base64EncodedString() }
                redes.append(x)
            }
            // la red conectada también va en la lista, aunque el escaneo no la haya traído
            if let a = actual {
                let b = a["bssid"] as? String ?? ""
                let ya = redes.contains { ($0["bssid"] as? String ?? "") == b && !b.isEmpty }
                if !ya { redes.append(a) }
            }
        }
        var l: [String: Any] = ["fuente": "Mac", "exacto": true, "redes": redes]
        if !adaptador.isEmpty { l["adaptador"] = adaptador }
        if let a = actual { l["actual"] = a }
        // sin Localización la Mac no da nombres ni MAC. Con permiso, macOS 15.1 o más nuevo a veces igual los
        // esconde: se avisa distinto, porque se arregla de otra forma (ver la herramienta Ondi Wifi)
        let sinNombres = !redes.isEmpty && redes.allSatisfy { ($0["ssid"] as? String ?? "").isEmpty && ($0["bssid"] as? String ?? "").isEmpty }
        if !permitido { l["permiso"] = "ubicacion" } else if sinNombres { l["permiso"] = "oculto" }
        guard let d = try? JSONSerialization.data(withJSONObject: l),
              let s = String(data: d, encoding: .utf8) else { return "{\"redes\":[]}" }
        return s
    }

    // ---------- la página ----------
    // copiar y «Bajar lista» llegan desde la pantalla por window.webkit.messageHandlers.ondi
    func userContentController(_ uc: WKUserContentController, didReceive m: WKScriptMessage) {
        guard let d = m.body as? [String: Any] else { return }
        if d["imprimir"] != nil, let w = m.webView, let v = w.window {
            let op = w.printOperation(with: NSPrintInfo.shared)
            op.view?.frame = w.bounds
            op.runModal(for: v, delegate: nil, didRun: nil, contextInfo: nil)
        } else if let t = d["copiar"] as? String {
            NSPasteboard.general.clearContents()
            NSPasteboard.general.setString(t, forType: .string)
        } else if let nombre = d["guardar"] as? String, let texto = d["texto"] as? String {
            let p = NSSavePanel()
            p.nameFieldStringValue = nombre
            p.beginSheetModal(for: hoja(m.webView)) { r in
                if r == .OK, let u = p.url {
                    try? texto.data(using: .utf8)?.write(to: u)
                }
            }
        }
    }

    // lo que no es la pantalla del motor (páginas de equipos, Ondi) se abre en el navegador
    func webView(_ w: WKWebView, decidePolicyFor a: WKNavigationAction, decisionHandler h: @escaping (WKNavigationActionPolicy) -> Void) {
        if #available(macOS 11.3, *), a.shouldPerformDownload { // <a download>: el plano en PNG, el informe en PDF, el proyecto
            h(.download)
            return
        }
        if let u = a.request.url, let host = u.host, host != "127.0.0.1", u.scheme == "http" || u.scheme == "https" {
            NSWorkspace.shared.open(u)
            h(.cancel)
            return
        }
        h(.allow)
    }

    func webView(_ w: WKWebView, createWebViewWith c: WKWebViewConfiguration, for a: WKNavigationAction, windowFeatures f: WKWindowFeatures) -> WKWebView? {
        if let u = a.request.url { NSWorkspace.shared.open(u) }
        return nil
    }

    func webView(_ w: WKWebView, decidePolicyFor r: WKNavigationResponse, decisionHandler h: @escaping (WKNavigationResponsePolicy) -> Void) {
        if #available(macOS 11.3, *), !r.canShowMIMEType {
            h(.download)
            return
        }
        h(.allow)
    }

    // el selector de archivos de la página (abrir un plano, un proyecto, una lista)
    func webView(_ w: WKWebView, runOpenPanelWith p: WKOpenPanelParameters, initiatedByFrame f: WKFrameInfo, completionHandler h: @escaping ([URL]?) -> Void) {
        let o = NSOpenPanel()
        o.allowsMultipleSelection = p.allowsMultipleSelection
        o.canChooseDirectories = false
        o.beginSheetModal(for: hoja(w)) { r in h(r == .OK ? o.urls : nil) }
    }

    func webView(_ w: WKWebView, runJavaScriptAlertPanelWithMessage m: String, initiatedByFrame f: WKFrameInfo, completionHandler h: @escaping () -> Void) {
        let a = NSAlert()
        a.messageText = m
        a.beginSheetModal(for: hoja(w)) { _ in h() }
    }

    func webView(_ w: WKWebView, runJavaScriptConfirmPanelWithMessage m: String, initiatedByFrame f: WKFrameInfo, completionHandler h: @escaping (Bool) -> Void) {
        let a = NSAlert()
        a.messageText = m
        a.addButton(withTitle: "Aceptar")
        a.addButton(withTitle: "Cancelar")
        a.beginSheetModal(for: hoja(w)) { r in h(r == .alertFirstButtonReturn) }
    }

    // si el motor todavía no atendía, se reintenta
    func webView(_ w: WKWebView, didFailProvisionalNavigation n: WKNavigation!, withError e: Error) {
        let x = e as NSError // solo si no se pudo conectar (no si se canceló, por ejemplo un enlace que se abrió afuera)
        guard w == web, x.domain == NSURLErrorDomain, [-1001, -1004, -1005].contains(x.code) else { return }
        DispatchQueue.main.asyncAfter(deadline: .now() + 0.6) { [weak self] in self?.recargar() }
    }

    func webViewWebContentProcessDidTerminate(_ w: WKWebView) {
        if w == web { recargar() } else { w.reload() }
    }
}

// lo que se baja desde la página va a donde la persona elige («Guardar como»)
@available(macOS 11.3, *)
extension Delegado: WKDownloadDelegate {
    func webView(_ w: WKWebView, navigationAction a: WKNavigationAction, didBecome d: WKDownload) { d.delegate = self }
    func webView(_ w: WKWebView, navigationResponse r: WKNavigationResponse, didBecome d: WKDownload) { d.delegate = self }

    func download(_ d: WKDownload, decideDestinationUsing r: URLResponse, suggestedFilename nombre: String, completionHandler h: @escaping (URL?) -> Void) {
        let p = NSSavePanel()
        p.nameFieldStringValue = nombre
        p.beginSheetModal(for: hoja(d.webView)) { r in
            guard r == .OK, let u = p.url else { h(nil); return }
            try? FileManager.default.removeItem(at: u) // ya confirmó reemplazarlo
            h(u)
        }
    }
}

signal(SIGPIPE, SIG_IGN) // si el motor se cerró, escribirle no tiene que tirar la app
let app = NSApplication.shared
let delegado = Delegado()
app.delegate = delegado
app.setActivationPolicy(.regular)
app.run()
