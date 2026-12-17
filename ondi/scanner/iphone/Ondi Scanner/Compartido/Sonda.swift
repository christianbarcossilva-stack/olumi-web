// Probar un equipo ya: ping (ICMP) y, a la vez, conexión a puertos comunes. Lo usan la app y el widget.
// Todo dentro de 2 segundos por equipo y todos los equipos en paralelo (el botón del widget tiene poco tiempo).
import Foundation
import Network

enum Sonda {
    /// los puertos que atiende casi cualquier equipo de red: web, web segura, video RTSP, Hikvision, SSH
    static let puertos = [80, 443, 554, 8000, 22]
    static let limite: Double = 2

    /// Prueba una IP. Si el teléfono no está en la red del equipo, ni lo intenta: devuelve «Otra red».
    static func probar(_ ip: String, limite: Double = Sonda.limite) async -> Resultado {
        guard enLaRed(ip, redesDelTelefono()) else { return Resultado(estado: .otraRed, fecha: Date()) }
        let fecha = Date()
        let m = await withCheckedContinuation { (k: CheckedContinuation<Arbitro.Medicion, Never>) in
            Carrera(ip: ip, limite: limite, k: k).largar()
        }
        return Arbitro.resultado(m, fecha)
    }

    /// Prueba varias IP a la vez y devuelve cada resultado con su IP.
    static func probar(_ ips: [String]) async -> [String: Resultado] {
        await withTaskGroup(of: (String, Resultado).self) { g in
            for ip in Set(ips) { g.addTask { (ip, await Sonda.probar(ip)) } }
            var r: [String: Resultado] = [:]
            for await (ip, x) in g { r[ip] = x }
            return r
        }
    }
}

extension Fijados {
    /// Prueba los equipos fijados (todos, o uno solo) y guarda los resultados. Lo usan el botón del widget, el control y la app.
    @discardableResult
    static func probar(solo: String? = nil) async -> [String: Resultado] {
        let ips = lista().map(\.ip).filter { solo == nil || $0 == solo }
        let r = await Sonda.probar(ips)
        anotar(r)
        return r
    }
}

/// Una carrera: el ping en su hilo y una conexión por puerto. El árbitro decide; la primera decisión cierra todo.
private final class Carrera: @unchecked Sendable {
    private let ip: String, limite: Double
    private var k: CheckedContinuation<Arbitro.Medicion, Never>?
    private var arbitro = Arbitro(puertos: Sonda.puertos.count)
    private var conexiones: [NWConnection] = []
    private let l = NSLock(), corte = Corte()
    private let cola = DispatchQueue(label: "uy.unitytech.ondiscanner.sonda", qos: .userInitiated, attributes: .concurrent)

    init(ip: String, limite: Double, k: CheckedContinuation<Arbitro.Medicion, Never>) { self.ip = ip; self.limite = limite; self.k = k }

    func largar() {
        let t0 = Date()
        let cs = Sonda.puertos.map { p -> NWConnection in
            let op = NWProtocolTCP.Options()
            op.connectionTimeout = Int(ceil(limite))
            op.noDelay = true
            let par = NWParameters(tls: nil, tcp: op)
            par.prohibitedInterfaceTypes = [.cellular]
            let c = NWConnection(host: NWEndpoint.Host(ip), port: NWEndpoint.Port(rawValue: UInt16(p))!, using: par)
            let una = Corte()
            c.stateUpdateHandler = { [weak c] e in
                let ms = Date().timeIntervalSince(t0) * 1000
                switch e {
                case .ready:
                    if una.cortar() { self.anotar { $0.puerto(p, ms) } }
                case .waiting(let err), .failed(let err):
                    guard una.cortar() else { return }
                    if case .posix(let cod) = err, cod == .ECONNREFUSED { self.anotar { $0.puerto(p, ms) }; return }   // rechazó: el equipo está
                    var negado = false
                    if case .localNetworkDenied? = c?.currentPath?.unsatisfiedReason { negado = true }                 // falta el permiso de red local
                    self.anotar { $0.puerto(p, nil, denegado: negado) }
                case .cancelled:
                    if una.cortar() { self.anotar { $0.puerto(p, nil) } }
                default: break
                }
            }
            return c
        }
        l.lock(); conexiones = cs; l.unlock()
        cs.forEach { $0.start(queue: cola) }
        cola.async { let ms = pingICMP(self.ip, espera: self.limite, corte: self.corte); self.anotar { $0.ping(ms); return .nada } }
        cola.asyncAfter(deadline: .now() + limite) { self.anotar { $0.limite(); return .nada } }
    }

    /// Aplica un hecho al árbitro. Si pide gracia, la agenda; si hay veredicto, responde una sola vez y corta todo.
    private func anotar(_ hecho: (inout Arbitro) -> Arbitro.Pedido) {
        l.lock()
        let pedido = hecho(&arbitro), fin = arbitro.final
        let kk = fin == nil ? nil : k
        var cs: [NWConnection] = []
        if fin != nil { k = nil; cs = conexiones; conexiones = [] }
        l.unlock()
        if pedido == .esperarGracia { cola.asyncAfter(deadline: .now() + Arbitro.gracia) { self.anotar { $0.finGracia(); return .nada } } }
        guard let fin, let kk else { return }
        _ = corte.cortar()
        cs.forEach { $0.cancel() }
        kk.resume(returning: fin)
    }
}
