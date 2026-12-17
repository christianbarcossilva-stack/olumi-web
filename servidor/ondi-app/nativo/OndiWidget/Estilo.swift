import SwiftUI
import UIKit

/// Identidad de Ondi (aprobada el 13/11): los doce hilos de la fibra. Azul hilo 1 es el color de Ondi; verde en línea, amarillo atención, rojo sin señal.
/// Fondo de día blanco de etiqueta, de noche grafito del rack. Esquinas rectas de 4.
enum Estilo {
    static func dinamico(_ dia: UInt32, _ noche: UInt32) -> Color {
        Color(UIColor { $0.userInterfaceStyle == .dark ? UIColor(hex: noche) : UIColor(hex: dia) })
    }
    static let fondo = dinamico(0xF4F5F2, 0x14171A)
    static let tarjeta = dinamico(0xFFFFFF, 0x1B1F23)
    static let linea = dinamico(0xDCDFD9, 0x2A2F35)
    static let tinta = dinamico(0x14171A, 0xEEF1F3)
    static let tenue = dinamico(0x58626A, 0x9AA4AC)
    static let azul = dinamico(0x0B5FFF, 0x8DB2FF)
    static let verde = Color(UIColor(hex: 0x18A957))
    static let rojo = Color(UIColor(hex: 0xE5383B))
    static let amarillo = Color(UIColor(hex: 0xF7C600))
    /// la cinta de los doce hilos, en su orden: la firma de Ondi
    static let hilos: [UInt32] = [0x0B5FFF, 0xFF7A1A, 0x18A957, 0x8A5A3C, 0x8D979F, 0xF4F5F2, 0xE5383B, 0x3B4148, 0xF7C600, 0x7A4FE0, 0xF58FB6, 0x19C6C1]
    static func numero(_ tam: CGFloat) -> Font { .system(size: tam, weight: .semibold).width(.condensed).monospacedDigit() }
}

extension UIColor {
    convenience init(hex: UInt32) {
        self.init(red: CGFloat(hex >> 16 & 0xFF) / 255, green: CGFloat(hex >> 8 & 0xFF) / 255, blue: CGFloat(hex & 0xFF) / 255, alpha: 1)
    }
}

struct Cinta: View {
    var body: some View {
        HStack(spacing: 0) { ForEach(Estilo.hilos, id: \.self) { Color(UIColor(hex: $0)) } }
    }
}

/// Íconos propios (grilla de 24, trazo 1,8): campana, cctv, red y radar, los mismos de motor/beta/iconos.js, como PDF de plantilla.
struct Icono: View {
    let nombre: String
    var tam: CGFloat = 14
    var body: some View {
        Image(nombre).renderingMode(.template).resizable().scaledToFit().frame(width: tam, height: tam)
    }
}

/// La boca RJ45 con sus dos luces: el estado de Ondi. Verde si todo responde, rojo si hay algo caído.
struct Boca: View {
    let color: Color
    var tam: CGFloat = 16
    var body: some View {
        Canvas { c, s in
            let k = s.width / 24
            var p = Path()
            p.move(to: CGPoint(x: 3 * k, y: 6 * k)); p.addLine(to: CGPoint(x: 21 * k, y: 6 * k)); p.addLine(to: CGPoint(x: 21 * k, y: 16 * k))
            p.addLine(to: CGPoint(x: 16.5 * k, y: 16 * k)); p.addLine(to: CGPoint(x: 16.5 * k, y: 19 * k)); p.addLine(to: CGPoint(x: 7.5 * k, y: 19 * k))
            p.addLine(to: CGPoint(x: 7.5 * k, y: 16 * k)); p.addLine(to: CGPoint(x: 3 * k, y: 16 * k)); p.closeSubpath()
            c.stroke(p, with: .foreground, style: StrokeStyle(lineWidth: 1.8 * k, lineCap: .round, lineJoin: .round))
            for x in [7.0, 17.0] { c.fill(Path(ellipseIn: CGRect(x: (x - 1.7) * k, y: 8.3 * k, width: 3.4 * k, height: 3.4 * k)), with: .color(color)) }
        }
        .frame(width: tam, height: tam)
    }
}
