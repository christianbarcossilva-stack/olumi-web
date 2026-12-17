// Ping de verdad sin privilegios: socket ICMP de datagramas (SOCK_DGRAM + IPPROTO_ICMP), como el ejemplo SimplePing de Apple.
// iOS lo deja a cualquier app sin permisos especiales. Si el socket no se puede abrir, devuelve nil y gana la prueba por puertos.
// También: las redes del teléfono (getifaddrs), para probar solo los equipos de la misma red.
import Foundation
#if canImport(Glibc)
import Glibc                                        // Linux: solo para las pruebas (pruebas/probar.sh)
private let DATAGRAMA = Int32(SOCK_DGRAM.rawValue)
#else
import Darwin
private let DATAGRAMA = SOCK_DGRAM
#endif

/// Bandera para cortar una espera desde otro hilo.
final class Corte: @unchecked Sendable {
    private var hecho = false
    private let l = NSLock()
    /// true solo la primera vez
    func cortar() -> Bool { l.lock(); defer { l.unlock() }; if hecho { return false }; hecho = true; return true }
    var cortado: Bool { l.lock(); defer { l.unlock() }; return hecho }
}

/// Un ping a la IP. Devuelve los milisegundos, o nil si no contestó en `espera` segundos o si no se pudo mandar.
/// Bloquea el hilo: llamarla fuera del hilo principal.
func pingICMP(_ ip: String, espera: Double, corte: Corte? = nil) -> Double? {
    var destino = sockaddr_in()
    destino.sin_family = sa_family_t(AF_INET)
    guard inet_pton(AF_INET, ip, &destino.sin_addr) == 1 else { return nil }
    let s = socket(AF_INET, DATAGRAMA, Int32(IPPROTO_ICMP))
    guard s >= 0 else { return nil }
    defer { close(s) }

    let sec = UInt16.random(in: 1...0xFFFF)
    let marca = (0..<8).map { _ in UInt8.random(in: 0...255) }
    let pedido = Icmp.eco(id: UInt16(truncatingIfNeeded: getpid()), sec: sec, marca: marca)
    let t0 = Date()
    let enviado = pedido.withUnsafeBytes { b in
        withUnsafePointer(to: &destino) { d in
            d.withMemoryRebound(to: sockaddr.self, capacity: 1) { sendto(s, b.baseAddress, b.count, 0, $0, socklen_t(MemoryLayout<sockaddr_in>.size)) }
        }
    }
    guard enviado == pedido.count else { return nil }

    var buf = [UInt8](repeating: 0, count: 1500)
    while true {
        let resta = espera - Date().timeIntervalSince(t0)
        if resta <= 0 || corte?.cortado == true { return nil }
        var pf = pollfd(fd: s, events: Int16(POLLIN), revents: 0)
        let listo = poll(&pf, 1, Int32(min(resta, 0.1) * 1000) + 1)
        if listo < 0 && errno != EINTR { return nil }
        guard listo > 0 else { continue }
        var desde = sockaddr_in(), largo = socklen_t(MemoryLayout<sockaddr_in>.size)
        let n = buf.withUnsafeMutableBytes { b in
            withUnsafeMutablePointer(to: &desde) { p in
                p.withMemoryRebound(to: sockaddr.self, capacity: 1) { recvfrom(s, b.baseAddress, b.count, 0, $0, &largo) }
            }
        }
        if n <= 0 { continue }
        if desde.sin_addr.s_addr == destino.sin_addr.s_addr && Icmp.esRespuesta(Array(buf[0..<n]), sec: sec, marca: marca) {
            return Date().timeIntervalSince(t0) * 1000
        }
    }
}

/// Las redes IPv4 del teléfono en placas con difusión (wifi o cable), sin suponer que el wifi es en0.
func redesDelTelefono() -> [Interfaz] {
    var lista: UnsafeMutablePointer<ifaddrs>?
    guard getifaddrs(&lista) == 0, let primero = lista else { return [] }
    defer { freeifaddrs(lista) }
    var r: [Interfaz] = []
    var p: UnsafeMutablePointer<ifaddrs>? = primero
    while let a = p {
        defer { p = a.pointee.ifa_next }
        let f = Int32(bitPattern: a.pointee.ifa_flags)
        guard f & Int32(IFF_UP) != 0, f & Int32(IFF_BROADCAST) != 0, f & Int32(IFF_LOOPBACK) == 0,
              let sa = a.pointee.ifa_addr, sa.pointee.sa_family == sa_family_t(AF_INET), let mk = a.pointee.ifa_netmask else { continue }
        let ip = sa.withMemoryRebound(to: sockaddr_in.self, capacity: 1) { UInt32(bigEndian: $0.pointee.sin_addr.s_addr) }
        let m = mk.withMemoryRebound(to: sockaddr_in.self, capacity: 1) { UInt32(bigEndian: $0.pointee.sin_addr.s_addr) }
        if ip >> 16 != 0xA9FE { r.append(Interfaz(ip: ip, mascara: m)) }   // 169.254: sin red de verdad
    }
    return r
}
