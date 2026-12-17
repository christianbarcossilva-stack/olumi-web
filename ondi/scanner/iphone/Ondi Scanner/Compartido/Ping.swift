// El ping de Ondi Scanner: lo que no depende de la red ni de la pantalla (se prueba con Swift para Linux, ver pruebas/).
// Lo usan la app y el widget: el resultado, sus textos, cuándo vence, quién gana la carrera ping o puerto, y el paquete ICMP.
import Foundation

// MARK: - direcciones

func texto(_ n: UInt32) -> String { "\(n >> 24 & 255).\(n >> 16 & 255).\(n >> 8 & 255).\(n & 255)" }

func numero(_ ip: String) -> UInt32? {
    let p = ip.split(separator: ".", omittingEmptySubsequences: false).map { UInt32($0) }
    guard p.count == 4, p.allSatisfy({ $0 != nil && $0! < 256 }) else { return nil }
    return p[0]! << 24 | p[1]! << 16 | p[2]! << 8 | p[3]!
}

/// Una red del teléfono: su IP y su máscara (las dos como número).
struct Interfaz: Equatable, Sendable { let ip: UInt32; let mascara: UInt32 }

/// ¿La IP está en alguna de las redes del teléfono? Solo ahí tiene sentido probarla: afuera daría «caído» sin estarlo.
func enLaRed(_ ip: String, _ redes: [Interfaz]) -> Bool {
    guard let n = numero(ip) else { return false }
    return redes.contains { $0.mascara != 0 && n & $0.mascara == $0.ip & $0.mascara }
}

// MARK: - el resultado

enum Via: Codable, Equatable, Sendable {
    case ping
    case puerto(Int)
    var texto: String { switch self { case .ping: return "ping"; case .puerto(let p): return "puerto \(p)" } }
}

enum Estado: String, Codable, Sendable {
    case enLinea      // respondió (ping o un puerto)
    case caido        // no respondió nada en 2 segundos
    case sinPermiso   // iOS no deja usar la red local: falta el permiso
    case otraRed      // el teléfono no está en la red del equipo
}

struct Resultado: Codable, Equatable, Sendable {
    var estado: Estado
    var ms: Double? = nil
    var via: Via? = nil
    var fecha: Date

    /// Pasados 30 minutos el resultado ya no dice cómo está el equipo ahora: se muestra apagado.
    static let vigencia: TimeInterval = 30 * 60
    func vencido(_ ahora: Date = Date()) -> Bool { ahora.timeIntervalSince(fecha) > Resultado.vigencia }
}

/// «12 ms», «<1 ms», «1,2 s»
func textoMs(_ ms: Double) -> String {
    if ms < 1 { return "<1 ms" }
    if ms < 999.5 { return "\(Int(ms.rounded())) ms" }
    return String(format: "%.1f s", ms / 1000).replacingOccurrences(of: ".", with: ",")
}

/// Lo que se lee al lado de cada equipo. nil = nunca se probó.
func textoEstado(_ r: Resultado?) -> String {
    guard let r else { return "Sin probar" }
    switch r.estado {
    case .enLinea: return r.ms.map(textoMs) ?? "Responde"
    case .caido: return "Sin respuesta"
    case .sinPermiso: return "Sin permiso"
    case .otraRed: return "Otra red"
    }
}

/// «12 ms · ping», «8 ms · puerto 80», «Sin respuesta»
func textoCompleto(_ r: Resultado?) -> String {
    guard let r, r.estado == .enLinea, let v = r.via else { return textoEstado(r) }
    return textoEstado(r) + " · " + v.texto
}

/// «05:40» (24 horas, como en Uruguay)
func horaCorta(_ d: Date, zona: TimeZone = .current) -> String {
    var c = Calendar(identifier: .gregorian)
    c.timeZone = zona
    let h = c.dateComponents([.hour, .minute], from: d)
    return String(format: "%02d:%02d", h.hour ?? 0, h.minute ?? 0)
}

/// «Probado 05:40»; si fue otro día, «Probado 16/12»
func textoProbado(_ d: Date, ahora: Date = Date(), zona: TimeZone = .current) -> String {
    var c = Calendar(identifier: .gregorian)
    c.timeZone = zona
    if c.isDate(d, inSameDayAs: ahora) { return "Probado " + horaCorta(d, zona: zona) }
    let f = c.dateComponents([.day, .month], from: d)
    return String(format: "Probado %02d/%02d", f.day ?? 0, f.month ?? 0)
}

// MARK: - la carrera: ping contra puertos

/// Ping (ICMP) y conexión a puertos salen juntos. Gana el ping si contesta; si contesta primero un puerto,
/// se le da al ping un cuarto de segundo más (en la red local suele llegar antes). Nunca pasa del límite.
struct Arbitro {
    static let gracia: Double = 0.25
    var puertosPendientes: Int
    private(set) var icmpTerminado = false
    private(set) var mejor: (puerto: Int, ms: Double)? = nil
    private(set) var denegado = false
    private(set) var final: Medicion? = nil

    enum Medicion: Equatable { case responde(Double, Via), caido, sinPermiso }
    enum Pedido: Equatable { case nada, esperarGracia }

    init(puertos: Int) { puertosPendientes = puertos }

    private mutating func cerrar(_ m: Medicion) { if final == nil { final = m } }
    private mutating func siTodoTermino() {
        guard icmpTerminado else { return }
        if let b = mejor { cerrar(.responde(b.ms, .puerto(b.puerto))) }
        else if puertosPendientes <= 0 { cerrar(denegado ? .sinPermiso : .caido) }
    }

    /// el ping terminó: con su tiempo o sin respuesta (nil, también si el teléfono no deja abrir el socket)
    mutating func ping(_ ms: Double?) {
        if let ms { cerrar(.responde(ms, .ping)); return }
        icmpTerminado = true
        siTodoTermino()
    }

    /// un puerto terminó: con su tiempo (atendió o rechazó: el equipo está) o sin respuesta
    @discardableResult
    mutating func puerto(_ p: Int, _ ms: Double?, denegado d: Bool = false) -> Pedido {
        puertosPendientes -= 1
        if d { denegado = true }
        if let ms, mejor == nil {
            mejor = (p, ms)
            if !icmpTerminado && final == nil { return .esperarGracia }
        }
        siTodoTermino()
        return .nada
    }

    mutating func finGracia() { if let b = mejor { cerrar(.responde(b.ms, .puerto(b.puerto))) } }

    mutating func limite() {
        if let b = mejor { cerrar(.responde(b.ms, .puerto(b.puerto))) } else { cerrar(denegado ? .sinPermiso : .caido) }
    }

    static func resultado(_ m: Medicion, _ fecha: Date) -> Resultado {
        switch m {
        case .responde(let ms, let v): return Resultado(estado: .enLinea, ms: ms, via: v, fecha: fecha)
        case .caido: return Resultado(estado: .caido, fecha: fecha)
        case .sinPermiso: return Resultado(estado: .sinPermiso, fecha: fecha)
        }
    }
}

// MARK: - el paquete ICMP (eco)

enum Icmp {
    /// suma de control de Internet (RFC 1071)
    static func suma(_ b: [UInt8]) -> UInt16 {
        var s: UInt32 = 0, i = 0
        while i + 1 < b.count { s += UInt32(b[i]) << 8 | UInt32(b[i + 1]); i += 2 }
        if i < b.count { s += UInt32(b[i]) << 8 }
        while s >> 16 != 0 { s = (s & 0xFFFF) + (s >> 16) }
        return ~UInt16(s)
    }

    /// pedido de eco: tipo 8, código 0, suma, identificador, secuencia y la marca propia
    static func eco(id: UInt16, sec: UInt16, marca: [UInt8]) -> [UInt8] {
        var p: [UInt8] = [8, 0, 0, 0, UInt8(id >> 8), UInt8(id & 255), UInt8(sec >> 8), UInt8(sec & 255)] + marca
        let s = suma(p)
        p[2] = UInt8(s >> 8); p[3] = UInt8(s & 255)
        return p
    }

    /// ¿Es la respuesta a nuestro pedido? En iPhone y Mac el paquete llega con la cabecera IP adelante; en Linux, sin ella.
    /// El identificador no se compara: algunos sistemas lo cambian. Se compara la secuencia y la marca.
    static func esRespuesta(_ b: [UInt8], sec: UInt16, marca: [UInt8]) -> Bool {
        var i = 0
        if let v = b.first, v >> 4 == 4 { i = Int(v & 0x0F) * 4 }
        guard b.count >= i + 8 + marca.count, b[i] == 0, b[i + 1] == 0 else { return false }
        guard UInt16(b[i + 6]) << 8 | UInt16(b[i + 7]) == sec else { return false }
        return Array(b[(i + 8)..<(i + 8 + marca.count)]) == marca
    }
}
