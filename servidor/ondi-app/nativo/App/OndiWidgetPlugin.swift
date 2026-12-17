import Foundation
import Capacitor
import WidgetKit

/// Puente entre Ondi (la app web que viaja adentro de la app) y el widget de la pantalla de inicio.
/// Lo llama ondi/app/nativo.js con Capacitor.nativePromise('OndiWidget', …):
///   guardar { json }  → guarda el resumen en el grupo compartido y avisa al widget que se redibuje
///   borrar            → al salir de la cuenta
///   listo             → Ondi terminó de arrancar: devuelve el enlace ondi:// con el que se abrió la app, si hubo uno
/// Cuando la app ya está abierta y se toca el widget, avisa a Ondi con el evento «ondi:abrir».
@objc(OndiWidgetPlugin)
public class OndiWidgetPlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "OndiWidgetPlugin"
    public let jsName = "OndiWidget"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "guardar", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "borrar", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "listo", returnType: CAPPluginReturnPromise)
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
}
