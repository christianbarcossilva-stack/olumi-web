// Los equipos fijados en el widget y su último resultado, guardados en el grupo compartido de la app y el widget.
// Nunca salen del teléfono.
import Foundation

/// Un equipo elegido en la app («Fijar en el widget»). Lleva lo necesario para dibujarlo y para abrir su ficha.
struct EquipoFijo: Codable, Hashable, Identifiable, Sendable {
    var id: String { ip }
    var ip: String
    var titulo: String          // lo que se lee en el widget: «Router .1», «Cámara .64» o el nombre que le pusiste
    var tipo: String = "otro"
    var nombre: String = ""     // el que le da el router (DNS)
    var web: String = ""        // el título de su página
    var puertos: [Int] = []

    /// el enlace que abre su ficha en la app
    var enlace: URL { URL(string: "ondiscanner://equipo/" + ip)! }

    /// un título corto que entra en el widget chico
    static func tituloCorto(ip: String, tipo: String, nombre: String) -> String {
        if !nombre.isEmpty { return nombre }
        let corto = ["camara": "Cámara", "router": "Router", "ap": "Access point", "switch": "Switch", "impresora": "Impresora",
                     "pc": "Compu", "nas": "NAS", "iot": "IoT", "movil": "Celular"][tipo] ?? "Equipo"
        return corto + " ." + (ip.split(separator: ".").last.map(String.init) ?? ip)
    }
}

enum Fijados {
    static let grupo = "group.uy.unitytech.ondiscanner"
    static let maximo = 6            // el widget mediano muestra 6; el chico, los 3 primeros
    static let enChico = 3
    private static let claveLista = "fijados", claveResultados = "resultados"

    /// En la app y en el widget es el grupo compartido. Si falta (por ejemplo, en las pruebas), el de la app.
    static var datos: UserDefaults { UserDefaults(suiteName: grupo) ?? .standard }

    static func lista(_ d: UserDefaults = datos) -> [EquipoFijo] {
        guard let b = d.data(forKey: claveLista), let l = try? JSONDecoder().decode([EquipoFijo].self, from: b) else { return [] }
        return Array(l.prefix(maximo))
    }

    static func guardar(_ l: [EquipoFijo], _ d: UserDefaults = datos) {
        let l = Array(l.prefix(maximo))
        if let b = try? JSONEncoder().encode(l) { d.set(b, forKey: claveLista) }
        // los resultados de los que ya no están, afuera
        let ips = Set(l.map(\.ip))
        guardar(resultados(d).filter { ips.contains($0.key) }, d)
    }

    static func resultados(_ d: UserDefaults = datos) -> [String: Resultado] {
        guard let b = d.data(forKey: claveResultados), let r = try? JSONDecoder().decode([String: Resultado].self, from: b) else { return [:] }
        return r
    }

    static func guardar(_ r: [String: Resultado], _ d: UserDefaults = datos) {
        if let b = try? JSONEncoder().encode(r) { d.set(b, forKey: claveResultados) }
    }

    /// suma resultados nuevos a los guardados (solo de equipos fijados)
    static func anotar(_ nuevos: [String: Resultado], _ d: UserDefaults = datos) {
        let ips = Set(lista(d).map(\.ip))
        var r = resultados(d)
        for (ip, x) in nuevos where ips.contains(ip) { r[ip] = x }
        guardar(r, d)
    }

    /// ¿Hace falta probar de nuevo? Sí si alguno nunca se probó o pasó más de un minuto.
    /// (Después del botón «Ping», iOS vuelve a pedir el widget: así no se prueba dos veces seguidas.)
    static func hayQueProbar(_ l: [EquipoFijo], _ r: [String: Resultado], ahora: Date = Date()) -> Bool {
        l.contains { e in r[e.ip].map { ahora.timeIntervalSince($0.fecha) > 60 } ?? true }
    }

    /// la última prueba de los equipos que se muestran (para «Probado 05:40»)
    static func ultimaPrueba(_ l: [EquipoFijo], _ r: [String: Resultado]) -> Date? {
        l.compactMap { r[$0.ip]?.fecha }.max()
    }
}
