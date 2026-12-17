import Foundation

/// El resumen que la app le deja al widget en el grupo compartido (group.uy.unitytech.ondi).
/// Lo arma Ondi (nativo.js) cada vez que lee los datos, lo guarda OndiWidgetPlugin y lo lee el widget. Nunca sale del teléfono.
struct OndiResumen: Codable, Equatable {
    struct Sitio: Codable, Equatable, Hashable, Identifiable {
        var id: String
        var nombre: String
        var total: Int?
        var caidos: Int?
        var alertas: Int?
        var camaras: Int?
        var aviso: Bool?
    }

    /// Lo que muestra el widget: de un cliente o de todos sumados. nil = la app todavía no lo sabe.
    struct Cuenta: Equatable {
        var nombre: String
        var sitioId: String?
        var total: Int?
        var caidos: Int?
        var alertas: Int?
        var camaras: Int?
        var enLinea: Int? { total.map { max(0, $0 - (caidos ?? 0)) } }
        var enOrden: Bool { (caidos ?? 0) == 0 && (alertas ?? 0) == 0 && (camaras ?? 0) == 0 }
    }

    var v: Int
    var demo: Bool
    var empresa: String
    var leido: Double            // cuándo la app leyó los datos: milisegundos desde 1970
    var sitios: [Sitio]

    var fecha: Date { Date(timeIntervalSince1970: leido / 1000) }

    static let grupo = "group.uy.unitytech.ondi"
    static let clave = "resumen"
    static let todos = "*"

    static func leer() -> OndiResumen? {
        guard let d = UserDefaults(suiteName: grupo)?.data(forKey: clave) else { return nil }
        return try? JSONDecoder().decode(OndiResumen.self, from: d)
    }

    /// Guarda solo un resumen válido (así el widget nunca lee algo roto). Devuelve true si cambió.
    @discardableResult
    static func guardar(json: String) -> Bool {
        guard json.utf8.count < 200_000, let d = json.data(using: .utf8),
              (try? JSONDecoder().decode(OndiResumen.self, from: d)) != nil,
              let ud = UserDefaults(suiteName: grupo), ud.data(forKey: clave) != d else { return false }
        ud.set(d, forKey: clave)
        return true
    }

    static func borrar() { UserDefaults(suiteName: grupo)?.removeObject(forKey: clave) }

    func cuenta(_ id: String?) -> Cuenta {
        if let id, id != OndiResumen.todos, let s = sitios.first(where: { $0.id == id }) {
            return Cuenta(nombre: s.nombre, sitioId: s.id, total: s.total, caidos: s.caidos, alertas: s.alertas, camaras: s.camaras)
        }
        func suma(_ k: KeyPath<Sitio, Int?>) -> Int? {
            let v = sitios.compactMap { $0[keyPath: k] }
            return v.isEmpty ? nil : v.reduce(0, +)
        }
        let nombre = sitios.count == 1 ? sitios[0].nombre : (demo ? "Demostración" : "Todos los clientes")
        return Cuenta(nombre: nombre, sitioId: sitios.count == 1 ? sitios[0].id : nil,
                      total: suma(\.total), caidos: suma(\.caidos), alertas: suma(\.alertas), camaras: suma(\.camaras))
    }

    /// Datos inventados para la galería de widgets y las vistas previas: nunca datos de clientes reales.
    static let ejemplo = OndiResumen(v: 1, demo: true, empresa: "Instaladora de ejemplo", leido: Date().timeIntervalSince1970 * 1000, sitios: [
        Sitio(id: "ej-1", nombre: "Parque Logístico Norte", total: 106, caidos: 3, alertas: 1, camaras: 2, aviso: false),
        Sitio(id: "ej-2", nombre: "Frigorífico del Este", total: 28, caidos: 0, alertas: 0, camaras: 0, aviso: false),
        Sitio(id: "ej-3", nombre: "Barraca Central", total: 19, caidos: 1, alertas: 1, camaras: 1, aviso: false)
    ])
}
