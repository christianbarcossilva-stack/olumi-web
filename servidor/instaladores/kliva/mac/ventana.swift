// Kliva para Mac: su propia ventana (Christian, 17/12: «los programas que se descargan tienen que abrirse como programa, no en el navegador»).
// Kliva ya está andando como servicio de la Mac (uy.unitytech.kliva); esta app solo lo muestra. Cerrar la ventana no lo apaga.
// La compila mac.sh en cada armado. «--prueba archivo» escribe ahí lo que cargó y se cierra (lo usa probar-mac.sh).
import Cocoa
import WebKit

let direccion = URL(string: "http://localhost:8088/")!

/// Con «--prueba» cuenta paso a paso qué va cargando (el registro de la prueba automática).
let probando = CommandLine.arguments.contains("--prueba")
func anotar(_ t: String) { if probando { FileHandle.standardError.write((t + "\n").data(using: .utf8)!) } }

final class Kliva: NSObject, NSApplicationDelegate, WKNavigationDelegate, WKUIDelegate, WKDownloadDelegate {
    var ventana: NSWindow!
    var web: WKWebView!
    var intentos = 0

    func applicationDidFinishLaunching(_ aviso: Notification) {
        menu()
        let c = WKWebViewConfiguration()
        c.applicationNameForUserAgent = "Version/17.0 Safari/605.1.15 KlivaMac"
        if #available(macOS 12.3, *) { c.preferences.isElementFullscreenEnabled = true }   // el plano a pantalla completa
        web = WKWebView(frame: NSRect(x: 0, y: 0, width: 1280, height: 820), configuration: c)
        web.navigationDelegate = self
        web.uiDelegate = self
        ventana = NSWindow(contentRect: web.frame, styleMask: [.titled, .closable, .miniaturizable, .resizable], backing: .buffered, defer: false)
        ventana.title = "Kliva"
        ventana.minSize = NSSize(width: 420, height: 520)
        ventana.contentView = web
        ventana.center()
        ventana.setFrameAutosaveName("Kliva")
        ventana.makeKeyAndOrderFront(nil)
        web.loadHTMLString(Kliva.espera, baseURL: nil)
        abrir()
        NSApp.activate(ignoringOtherApps: true)
    }
    func applicationShouldTerminateAfterLastWindowClosed(_ a: NSApplication) -> Bool { true }

    static let espera = """
    <!doctype html><meta charset="utf-8"><style>:root{color-scheme:light dark;background:#eef0f4;color:#5b606b}
    @media (prefers-color-scheme:dark){:root{background:#0b0b0e;color:#9a9ea8}}
    body{margin:0;height:100vh;display:grid;place-content:center;font:15px -apple-system,sans-serif}</style><body>Abriendo Kliva…</body>
    """

    @objc func abrir() { anotar("abrir"); web.load(URLRequest(url: direccion, cachePolicy: .reloadRevalidatingCacheData, timeoutInterval: 15)) }

    // recién prendida la Mac el servicio puede tardar unos segundos: se insiste, y si no aparece se dice qué hacer
    func webView(_ w: WKWebView, didFailProvisionalNavigation n: WKNavigation!, withError e: Error) {
        anotar("no abrió: \(e)")
        guard (e as NSError).domain == NSURLErrorDomain, (e as NSError).code != NSURLErrorCancelled else { return }
        intentos += 1
        if intentos % 40 != 0 { DispatchQueue.main.asyncAfter(deadline: .now() + 0.7) { self.abrir() }; return }
        let a = NSAlert()
        a.messageText = "Kliva no está andando en esta Mac"
        a.informativeText = "Reiniciá la Mac y volvé a abrirlo. Si sigue igual, instalá Kliva de nuevo: los datos no se borran."
        a.addButton(withTitle: "Probar de nuevo")
        a.addButton(withTitle: "Cerrar")
        a.beginSheetModal(for: ventana) { r in r == .alertFirstButtonReturn ? self.abrir() : NSApp.terminate(nil) }
    }
    func webViewWebContentProcessDidTerminate(_ w: WKWebView) { anotar("se cayó la página"); abrir() }

    func webView(_ w: WKWebView, didFinish n: WKNavigation!) {
        anotar("cargó \(w.url?.absoluteString ?? "-")")
        guard w.url?.host == direccion.host else { return }
        intentos = 0
        let args = CommandLine.arguments
        guard let i = args.firstIndex(of: "--prueba"), i + 1 < args.count else { return }
        DispatchQueue.main.asyncAfter(deadline: .now() + 5) {
            w.evaluateJavaScript("JSON.stringify({ titulo: document.title, pantalla: !!document.querySelector('.gate-card'), texto: document.body.innerText.slice(0, 200) })") { r, e in
                try? (r as? String ?? "error: \(String(describing: e))").write(toFile: args[i + 1], atomically: true, encoding: .utf8)
                NSApp.terminate(nil)
            }
        }
    }

    // ---------- enlaces, descargas y archivos ----------
    // Kliva se queda en la ventana; correos, teléfonos y otras páginas se abren con el programa que corresponda
    func webView(_ w: WKWebView, decidePolicyFor a: WKNavigationAction, decisionHandler h: @escaping (WKNavigationActionPolicy) -> Void) {
        guard let u = a.request.url else { return h(.cancel) }
        if a.shouldPerformDownload { return h(.download) }
        if u.host == direccion.host || ["about", "blob", "data"].contains(u.scheme ?? "") { return h(.allow) }
        NSWorkspace.shared.open(u)
        h(.cancel)
    }
    func webView(_ w: WKWebView, decidePolicyFor r: WKNavigationResponse, decisionHandler h: @escaping (WKNavigationResponsePolicy) -> Void) { h(r.canShowMIMEType ? .allow : .download) }
    func webView(_ w: WKWebView, createWebViewWith c: WKWebViewConfiguration, for a: WKNavigationAction, windowFeatures f: WKWindowFeatures) -> WKWebView? {
        if let u = a.request.url { NSWorkspace.shared.open(u) }
        return nil
    }
    func webView(_ w: WKWebView, navigationAction a: WKNavigationAction, didBecome d: WKDownload) { d.delegate = self }
    func webView(_ w: WKWebView, navigationResponse r: WKNavigationResponse, didBecome d: WKDownload) { d.delegate = self }
    func download(_ d: WKDownload, decideDestinationUsing r: URLResponse, suggestedFilename nombre: String, completionHandler h: @escaping (URL?) -> Void) {
        let p = NSSavePanel()
        p.nameFieldStringValue = nombre
        p.beginSheetModal(for: ventana) { r in
            guard r == .OK, let u = p.url else { return h(nil) }
            try? FileManager.default.removeItem(at: u)   // ya confirmó reemplazarlo
            h(u)
        }
    }
    func webView(_ w: WKWebView, runOpenPanelWith p: WKOpenPanelParameters, initiatedByFrame f: WKFrameInfo, completionHandler h: @escaping ([URL]?) -> Void) {
        let o = NSOpenPanel()
        o.allowsMultipleSelection = p.allowsMultipleSelection
        o.beginSheetModal(for: ventana) { r in h(r == .OK ? o.urls : nil) }
    }
    func webView(_ w: WKWebView, runJavaScriptAlertPanelWithMessage m: String, initiatedByFrame f: WKFrameInfo, completionHandler h: @escaping () -> Void) {
        let a = NSAlert(); a.messageText = m
        a.beginSheetModal(for: ventana) { _ in h() }
    }
    func webView(_ w: WKWebView, runJavaScriptConfirmPanelWithMessage m: String, initiatedByFrame f: WKFrameInfo, completionHandler h: @escaping (Bool) -> Void) {
        let a = NSAlert(); a.messageText = m
        a.addButton(withTitle: "Aceptar"); a.addButton(withTitle: "Cancelar")
        a.beginSheetModal(for: ventana) { r in h(r == .alertFirstButtonReturn) }
    }

    // ---------- menú ----------
    @objc func imprimir() {
        let op = web.printOperation(with: NSPrintInfo.shared)
        op.view?.frame = web.bounds
        op.runModal(for: ventana, delegate: nil, didRun: nil, contextInfo: nil)
    }
    @objc func agrandar() { web.pageZoom = min(2, web.pageZoom + 0.1) }
    @objc func achicar() { web.pageZoom = max(0.6, web.pageZoom - 0.1) }
    @objc func normal() { web.pageZoom = 1 }
    @objc func navegador() { NSWorkspace.shared.open(direccion) }

    func menu() {
        let barra = NSMenu()
        func sub(_ titulo: String, _ items: [(String, Selector?, String, AnyObject?)]) {
            let it = NSMenuItem(), m = NSMenu(title: titulo)
            for (t, a, k, destino) in items {
                if t == "-" { m.addItem(.separator()); continue }
                let i = NSMenuItem(title: t, action: a, keyEquivalent: k)
                i.target = destino
                m.addItem(i)
            }
            it.submenu = m
            barra.addItem(it)
        }
        sub("Kliva", [("Acerca de Kliva", #selector(NSApplication.orderFrontStandardAboutPanel(_:)), "", nil), ("-", nil, "", nil), ("Ocultar Kliva", #selector(NSApplication.hide(_:)), "h", nil), ("-", nil, "", nil), ("Salir de Kliva", #selector(NSApplication.terminate(_:)), "q", nil)])
        sub("Archivo", [("Abrir en el navegador", #selector(navegador), "", self), ("Imprimir…", #selector(imprimir), "p", self), ("-", nil, "", nil), ("Cerrar", #selector(NSWindow.performClose(_:)), "w", nil)])
        sub("Edición", [("Deshacer", Selector(("undo:")), "z", nil), ("Rehacer", Selector(("redo:")), "Z", nil), ("-", nil, "", nil), ("Cortar", #selector(NSText.cut(_:)), "x", nil), ("Copiar", #selector(NSText.copy(_:)), "c", nil), ("Pegar", #selector(NSText.paste(_:)), "v", nil), ("Seleccionar todo", #selector(NSText.selectAll(_:)), "a", nil)])
        sub("Visualización", [("Volver a cargar", #selector(abrir), "r", self), ("-", nil, "", nil), ("Tamaño real", #selector(normal), "0", self), ("Agrandar", #selector(agrandar), "+", self), ("Achicar", #selector(achicar), "-", self), ("-", nil, "", nil), ("Pantalla completa", #selector(NSWindow.toggleFullScreen(_:)), "", nil)])
        sub("Ventana", [("Minimizar", #selector(NSWindow.performMiniaturize(_:)), "m", nil), ("Zoom", #selector(NSWindow.performZoom(_:)), "", nil)])
        NSApp.mainMenu = barra
    }
}

let app = NSApplication.shared
let kliva = Kliva()
app.delegate = kliva
app.setActivationPolicy(.regular)
app.run()
