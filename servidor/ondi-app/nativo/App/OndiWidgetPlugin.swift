import Foundation
import UIKit
import Capacitor
import WidgetKit

/// Puente entre Ondi (la app web que viaja adentro de la app) y el widget de la pantalla de inicio.
/// Lo llama ondi/app/nativo.js con Capacitor.nativePromise('OndiWidget', …):
///   guardar { json }  → guarda el resumen en el grupo compartido y avisa al widget que se redibuje
///   borrar            → al salir de la cuenta
///   listo             → Ondi terminó de arrancar: devuelve el enlace ondi:// con el que se abrió la app, si hubo uno
///   imprimir { nombre } → «Imprimir o guardar PDF»: el WebView del iPhone no imprime (window.print no hace nada); arma un PDF A4
///                       con lo que la página muestra para imprimir y abre la hoja de compartir (Imprimir, Guardar en Archivos, Mail…)
/// Cuando la app ya está abierta y se toca el widget, avisa a Ondi con el evento «ondi:abrir».
@objc(OndiWidgetPlugin)
public class OndiWidgetPlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "OndiWidgetPlugin"
    public let jsName = "OndiWidget"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "guardar", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "borrar", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "listo", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "imprimir", returnType: CAPPluginReturnPromise)
    ]
    private var pendiente: String?
    private var webLista = false

    override public func load() {
        if let u = ApplicationDelegateProxy.shared.lastURL, u.scheme == "ondi" { pendiente = u.absoluteString }
        NotificationCenter.default.addObserver(self, selector: #selector(abrirEnlace(_:)), name: .capacitorOpenURL, object: nil)
    }

    @objc private func abrirEnlace(_ aviso: Notification) {
        guard let o = aviso.object as? [String: Any], let u = o["url"] as? URL, u.scheme == "ondi" else { return }
        DispatchQueue.main.async {
            guard self.webLista, let d = try? JSONSerialization.data(withJSONObject: [u.absoluteString]), let lista = String(data: d, encoding: .utf8) else {
                self.pendiente = u.absoluteString
                return
            }
            self.bridge?.webView?.evaluateJavaScript("window.dispatchEvent(new CustomEvent('ondi:abrir',{detail:\(lista)[0]}))")
        }
    }

    @objc func guardar(_ call: CAPPluginCall) {
        guard let json = call.getString("json") else { return call.reject("Falta el resumen") }
        if OndiResumen.guardar(json: json) { WidgetCenter.shared.reloadAllTimelines() }
        call.resolve()
    }

    @objc func borrar(_ call: CAPPluginCall) {
        OndiResumen.borrar()
        WidgetCenter.shared.reloadAllTimelines()
        call.resolve()
    }

    @objc func listo(_ call: CAPPluginCall) {
        DispatchQueue.main.async {
            self.webLista = true
            var r: [String: Any] = [:]
            if let p = self.pendiente { r["abrir"] = p }
            self.pendiente = nil
            call.resolve(r)
        }
    }

    @objc func imprimir(_ call: CAPPluginCall) {
        let nombre = String((call.getString("nombre") ?? "Informe de Ondi").map { "/:\\".contains($0) ? "-" : $0 }.prefix(80))
        DispatchQueue.main.async {
            guard let web = self.bridge?.webView, let vc = self.bridge?.viewController else { return call.reject("No hay pantalla para imprimir") }
            // el formateador del WebView usa la hoja de estilo de impresión (@media print): solo el informe, con sus cortes de página
            let hoja = HojaA4()
            hoja.addPrintFormatter(web.viewPrintFormatter(), startingAtPageAt: 0)
            let pdf = UIGraphicsPDFRenderer(bounds: hoja.paperRect).pdfData { ctx in
                hoja.prepare(forDrawingPages: NSRange(location: 0, length: hoja.numberOfPages))
                for i in 0..<hoja.numberOfPages {
                    ctx.beginPage()
                    hoja.drawPage(at: i, in: hoja.paperRect)
                }
            }
            let archivo = FileManager.default.temporaryDirectory.appendingPathComponent(nombre + ".pdf")
            do { try pdf.write(to: archivo, options: .atomic) } catch { return call.reject("No se pudo armar el PDF") }
            let compartir = UIActivityViewController(activityItems: [archivo], applicationActivities: nil)
            if let p = compartir.popoverPresentationController {   // en el iPad sale como globo, desde el centro
                p.sourceView = web
                p.sourceRect = CGRect(x: web.bounds.midX, y: web.bounds.midY, width: 1, height: 1)
                p.permittedArrowDirections = []
            }
            compartir.completionWithItemsHandler = { _, _, _, _ in
                try? FileManager.default.removeItem(at: archivo)
                call.resolve()
            }
            (vc.presentedViewController ?? vc).present(compartir, animated: true)
        }
    }
}

/// Hoja A4 (595 × 842 puntos) con márgenes de 1,4 cm, como el @page de Ondi
private final class HojaA4: UIPrintPageRenderer {
    override var paperRect: CGRect { CGRect(x: 0, y: 0, width: 595.2, height: 841.8) }
    override var printableRect: CGRect { paperRect.insetBy(dx: 40, dy: 40) }
}
