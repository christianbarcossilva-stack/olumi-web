import AppIntents
import SwiftUI
import WidgetKit

/// El botón «Ping» del widget y del Centro de control: prueba los equipos ya, sin abrir la app.
/// Corre dentro del widget (en segundo plano): tarda como mucho unos 2 segundos, aunque sean 6 equipos.
struct PingIntent: AppIntent {
    static let title: LocalizedStringResource = "Ping a los equipos"
    static let isDiscoverable = false

    @Parameter(title: "IP") var ip: String?

    init() {}
    init(ip: String?) { self.ip = ip }

    func perform() async throws -> some IntentResult {
        await Fijados.probar(solo: ip)
        WidgetCenter.shared.reloadAllTimelines()
        if #available(iOS 18.0, *) { ControlCenter.shared.reloadAllControls() }
        return .result()
    }
}

/// «Ping al router» en el Centro de control, la pantalla bloqueada o el botón de Acción: prueba el primer equipo del widget.
@available(iOS 18.0, *)
struct ControlPing: ControlWidget {
    static let kind = "uy.unitytech.ondiscanner.ping"

    var body: some ControlWidgetConfiguration {
        StaticControlConfiguration(kind: Self.kind, provider: ProveedorControl()) { v in
            ControlWidgetButton(v.titulo, action: PingIntent(ip: v.ip)) { activo in
                // el Centro de control solo muestra símbolos: este es el de la señal (los íconos propios son dibujos, no símbolos)
                Label(activo ? "Probando…" : v.texto, systemImage: "dot.radiowaves.left.and.right")
                    .controlWidgetStatus(LocalizedStringKey(v.titulo + ": " + v.texto))
            }
        }
        .displayName("Ping al router")
        .description("Prueba el primer equipo de tu widget de Ondi Scanner y muestra cómo respondió.")
    }

    struct Dato: Sendable {
        var titulo: String
        var texto: String
        var ip: String?
    }

    struct ProveedorControl: ControlValueProvider {
        var previewValue: Dato { Dato(titulo: "Router", texto: "2 ms · ping", ip: nil) }

        func currentValue() async throws -> Dato {
            guard let f = Fijados.lista().first else { return Dato(titulo: "Ondi Scanner", texto: "Fijá un equipo", ip: nil) }
            return Dato(titulo: f.titulo, texto: textoCompleto(Fijados.resultados()[f.ip]), ip: f.ip)
        }
    }
}
