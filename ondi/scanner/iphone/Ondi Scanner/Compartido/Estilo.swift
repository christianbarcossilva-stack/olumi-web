// Identidad de Ondi Scanner (la misma del ícono): grafito, con el punto aguamarina de Ondi.
// Verde en línea, rojo sin respuesta, gris sin probar. La forma también dice el estado (lleno, aro, aro cortado),
// así se entiende en el modo tintado de iOS 18 y sin distinguir colores.
import SwiftUI
import UIKit

enum EstiloScanner {
    static func dinamico(_ dia: UInt32, _ noche: UInt32) -> Color {
        Color(UIColor { $0.userInterfaceStyle == .dark ? UIColor(hex: noche) : UIColor(hex: dia) })
    }
    static let fondo = dinamico(0xF3F4F6, 0x16191D)
    static let tinta = dinamico(0x1F2429, 0xE6EAEE)
    static let tenue = dinamico(0x5C6670, 0x98A2AC)
    static let agua = dinamico(0x0A7FA3, 0x3FC6EA)          // el AccentColor de la app
    static let sobreAgua = dinamico(0xFFFFFF, 0x072029)     // texto sobre el botón aguamarina
    static let verde = dinamico(0x1E9E52, 0x3CCB74)
    static let rojo = dinamico(0xD83A3A, 0xFF5F5F)
    static let gris = dinamico(0x8A949E, 0x6E7882)
}

extension UIColor {
    convenience init(hex: UInt32) {
        self.init(red: CGFloat(hex >> 16 & 0xFF) / 255, green: CGFloat(hex >> 8 & 0xFF) / 255, blue: CGFloat(hex & 0xFF) / 255, alpha: 1)
    }
}

/// Íconos propios (los de Ondi Scanner de la compu, trazo 1,8 sobre grilla de 24), como PDF de plantilla en el catálogo.
struct Icono: View {
    let nombre: String
    var tam: CGFloat = 20
    var body: some View { Image(nombre).renderingMode(.template).resizable().scaledToFit().frame(width: tam, height: tam) }
}

func icono(tipo t: String) -> String {
    ["camara", "router", "ap", "switch", "impresora", "pc", "nas", "iot", "movil"].contains(t) ? "t-" + t : "t-otro"
}

/// El estado de un equipo: lleno verde si responde, aro rojo si no, aro cortado gris si no se probó, falta el permiso o es otra red.
/// Apagado si el resultado tiene más de 30 minutos.
struct Punto: View {
    let r: Resultado?
    var ahora = Date()
    var tam: CGFloat = 9
    var body: some View {
        Group {
            switch r?.estado {
            case .enLinea?: Circle().fill(EstiloScanner.verde)
            case .caido?: Circle().strokeBorder(EstiloScanner.rojo, lineWidth: tam * 0.28)
            default: Circle().strokeBorder(EstiloScanner.gris, style: StrokeStyle(lineWidth: tam * 0.22, dash: [tam * 0.3, tam * 0.22]))
            }
        }
        .frame(width: tam, height: tam)
        .opacity(r?.vencido(ahora) == true ? 0.45 : 1)
        .accessibilityHidden(true)
    }
}
